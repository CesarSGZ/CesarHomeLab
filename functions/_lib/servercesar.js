// ServerCesar (the PC at César's parents' house): Wake-on-LAN and power status.
//
// Cloudflare Functions cannot send UDP, so the magic packet is relayed through
// depicus.com, the same public service César used manually. Status combines two
// signals: a recent heartbeat from the Mission Control agent (if it runs on that
// PC) and a TCP probe to the ports César chooses to expose.
//
// The MAC address, the DDNS host and the ports never live in the repository (it is
// public). Defaults come from encrypted Cloudflare Pages secrets (SERVERCESAR_MAC,
// SERVERCESAR_HOST, SERVERCESAR_WOL_PORT, SERVERCESAR_PROBE_PORTS), copied from
// GitHub secrets by .github/workflows/servercesar-secrets.yml; the owner can
// override them from Mission Control, which stores the override in D1.

export const WAKE_COOLDOWN_MS = 60_000;
export const REPORT_FRESH_MS = 300_000;
export const REBOOT_COOLDOWN_MS = 180_000;
export const REBOOT_STALE_MS = 15 * 60_000;
export const APPS = ["claude", "chatgpt", "parsec", "tailscale"];
const DEPICUS_URL = "https://www.depicus.com/wake-on-lan/woli-ajax.php";

const MAC = /^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$/i;
const HOST = /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$|^(\d{1,3}\.){3}\d{1,3}$/i;

// Each CREATE TABLE IF NOT EXISTS scans the whole D1 schema, so running this on every heartbeat and
// status poll burned millions of D1 rows_read a day. A Pages Functions isolate is reused across many
// requests, so this module-level flag makes the schema setup run about once per warm isolate instead.
let schemaReady = false;

export async function ensureTables(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS servercesar_config (id INTEGER PRIMARY KEY CHECK (id = 1), mac TEXT NOT NULL, host TEXT NOT NULL, wol_port INTEGER NOT NULL, probe_ports TEXT NOT NULL DEFAULT '', updated_by TEXT, updated_at INTEGER)"),
    db.prepare("CREATE TABLE IF NOT EXISTS servercesar_events (id TEXT PRIMARY KEY, kind TEXT NOT NULL, by_user TEXT, at INTEGER NOT NULL, ok INTEGER NOT NULL, detail TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS servercesar_report (id INTEGER PRIMARY KEY CHECK (id = 1), report TEXT NOT NULL, received_at INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS servercesar_commands (id TEXT PRIMARY KEY, type TEXT NOT NULL, status TEXT NOT NULL, requested_by TEXT, requested_at INTEGER NOT NULL, claimed_at INTEGER, completed_at INTEGER, result TEXT)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_servercesar_commands ON servercesar_commands(type, requested_at)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_servercesar_commands_status ON servercesar_commands(status, requested_at)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_servercesar_events ON servercesar_events(kind, at)"),
    db.prepare("CREATE TABLE IF NOT EXISTS servercesar_plug (id INTEGER PRIMARY KEY CHECK (id = 1), output INTEGER, apower REAL, received_at INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS servercesar_shelly_cloud (id INTEGER PRIMARY KEY CHECK (id = 1), server TEXT NOT NULL, auth_key TEXT NOT NULL, device_id TEXT, updated_by TEXT, updated_at INTEGER)"),
    db.prepare("CREATE TABLE IF NOT EXISTS servercesar_energy (slot INTEGER PRIMARY KEY, at INTEGER NOT NULL, wh REAL NOT NULL, volts REAL, temp REAL)"),
  ]);
  schemaReady = true;
}

// ---- ServerCesar agent (server-agent/servercesar/): app health report and reboot queue ----

/** Bearer token of the ServerCesar agent (SERVERCESAR_AGENT_TOKEN). */
export function requireServerAgent(request, env, constantTimeEqual) {
  const configured = String(env.SERVERCESAR_AGENT_TOKEN || "");
  const supplied = String(request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return configured.length >= 32 && constantTimeEqual(configured, supplied);
}

const bool = (v) => (typeof v === "boolean" ? v : null);
const num = (v, min, max) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 10) / 10 : null);
const str = (v, max = 60) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Keeps only the known fields of the agent report: it ends up rendered in the portal. */
export function sanitiseReport(raw = {}) {
  const apps = {};
  for (const name of APPS) {
    const a = raw.apps?.[name];
    if (!a || typeof a !== "object") continue;
    apps[name] = {
      running: bool(a.running),
      signedIn: bool(a.signedIn),
      responding: bool(a.responding),
      service: str(a.service, 20),
      online: bool(a.online),
      version: str(a.version, 40),
      restarts: num(a.restarts, 0, 100000),
      detail: str(a.detail, 120),
    };
  }
  return {
    bootTime: num(raw.bootTime, 0, 1e14),
    resumeTime: num(raw.resumeTime, 0, 1e14),
    lastResume: raw.lastResume && typeof raw.lastResume === "object" ? {
      at: num(raw.lastResume.at, 0, 1e14),
      kind: ["network", "timer", "other", "unknown"].includes(raw.lastResume.kind) ? raw.lastResume.kind : "unknown",
      from: ["S3", "S4"].includes(raw.lastResume.from) ? raw.lastResume.from : null,
    } : null,
    wolPath: raw.wolPath && typeof raw.wolPath === "object"
      ? { ok: bool(raw.wolPath.ok), at: num(raw.wolPath.at, 0, 1e14), detail: str(raw.wolPath.detail, 120) }
      : null,
    cpu: num(raw.cpu, 0, 100),
    ram: num(raw.ram, 0, 100),
    diskFreeGb: num(raw.diskFreeGb, 0, 1e6),
    diskTotalGb: num(raw.diskTotalGb, 0, 1e6),
    userSession: bool(raw.userSession),
    guardianAt: num(raw.guardianAt, 0, 1e14),
    agentVersion: str(raw.agentVersion, 20),
    apps,
  };
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

/** Public IPv4 the agent's request came from (Cloudflare's CF-Connecting-IP), or null. */
export function agentPublicIp(request) {
  const ip = String(request.headers.get("cf-connecting-ip") || "").trim();
  return IPV4.test(ip) ? ip : null;
}

/**
 * Where to send the magic packet: the configured DDNS host and, when the agent has reported
 * from a different public IP, that IP too. Nothing on the PC updates DuckDNS, so a changed
 * home IP would otherwise leave Wake-on-LAN aiming at the old address.
 */
export function wakeTargets(config, report) {
  return [...new Set([config?.host, report?.publicIp].filter(Boolean))];
}

/** "ok" | "warn" | "down" for one app, as the agent sees it. */
export function appHealth(app) {
  if (!app || app.running === false || app.service === "stopped") return "down";
  if (app.signedIn === false || app.responding === false || app.online === false) return "warn";
  return app.running === true && app.signedIn === true ? "ok" : "warn";
}

export async function saveReport(db, report, now = Date.now()) {
  await db.prepare("INSERT INTO servercesar_report (id, report, received_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET report = excluded.report, received_at = excluded.received_at")
    .bind(JSON.stringify(report), now).run();
}

/** Bare heartbeat: one row written, with the live CPU, RAM and disk figures if the agent sends them. Returns false when there is no report yet. */
export async function touchReport(db, body, now = Date.now()) {
  const { cpu, ram, diskFreeGb } = sanitiseReport(body);
  const live = Object.fromEntries(Object.entries({ cpu, ram, diskFreeGb }).filter(([, v]) => v != null));
  const touched = await db.prepare("UPDATE servercesar_report SET received_at = ?, report = json_patch(report, ?) WHERE id = 1").bind(now, JSON.stringify(live)).run();
  return Boolean(touched.meta?.changes);
}

export async function readReport(db) {
  const row = await db.prepare("SELECT report, received_at FROM servercesar_report WHERE id = 1").first().catch(() => null);
  if (!row) return null;
  try { return { ...JSON.parse(row.report), receivedAt: row.received_at }; } catch { return null; }
}

export const POWER_ACTIONS = ["reboot", "shutdown"];
export const SHUTDOWN_ENABLED = true;

// A later boot/resume alone does not prove the magic packet woke the PC.
// In particular a safety wake timer must never be counted as a successful WoL test.
export function wakeResult(report, wake, now = Date.now()) {
  if (!wake) return null;
  if (!wake.ok) return "send_failed";
  const up = Math.max(report?.bootTime || 0, report?.resumeTime || 0);
  if (up > wake.at && up - wake.at < 10 * 60_000) {
    const resume = report?.lastResume;
    if (resume?.at === up) {
      if (resume.kind === "timer") return "timer";
      if (resume.kind === "network") return "network";
    }
    return "returned_unconfirmed";
  }
  return now - wake.at > 5 * 60_000 ? "no_confirmation" : "pending";
}

export async function lastPowerCommand(db) {
  return db.prepare("SELECT id, type, status, requested_by, requested_at, claimed_at, completed_at, result FROM servercesar_commands WHERE type IN ('reboot', 'shutdown') ORDER BY requested_at DESC LIMIT 1").first();
}

/** Queues a reboot or shutdown for the agent. Returns {ok, id, agentOffline} or {ok: false, error}. */
export async function queuePowerCommand(db, action, username, now = Date.now()) {
  if (!POWER_ACTIONS.includes(action)) return { ok: false, error: "invalid_action" };
  // Owner's decision (31/10/2026): never refuse because the agent is silent (e.g. a LaLiga IP block);
  // the order waits in the queue and expires after REBOOT_STALE_MS if the agent does not pick it up.
  const report = await readReport(db);
  const agentOffline = !report || now - report.receivedAt > REPORT_FRESH_MS;
  // Shutdown is allowed even when remote power-on is not guaranteed: the owner chose this on
  // 27/10/2026 (the current router cannot keep the PC reachable while it is off). The panel warns.
  // A packet that reaches the PC while it is on did not wake it from sleep or hibernation
  // S5 recovery was tested on 18/10/2026. Keep this switch available to disable power-off if recovery regresses.
  if (action === "shutdown" && !SHUTDOWN_ENABLED) return { ok: false, error: "shutdown_disabled" };
  const previous = await lastPowerCommand(db);
  if (previous && now - previous.requested_at < REBOOT_COOLDOWN_MS) return { ok: false, error: "cooldown", retryAt: previous.requested_at + REBOOT_COOLDOWN_MS };
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO servercesar_commands (id, type, status, requested_by, requested_at) VALUES (?, ?, 'queued', ?, ?)").bind(id, action, username, now).run();
  return { ok: true, id, agentOffline };
}

/** Records the result the agent sends back, expires forgotten commands and hands over the oldest queued one. */
export async function agentExchange(db, done, now = Date.now()) {
  if (done?.id) {
    await db.prepare("UPDATE servercesar_commands SET status = ?, completed_at = ?, result = ? WHERE id = ? AND status = 'claimed'")
      .bind(done.ok === true ? "succeeded" : "failed", now, String(done.detail || "").slice(0, 300), String(done.id)).run();
  }
  await db.prepare("UPDATE servercesar_commands SET status = 'expired' WHERE status = 'queued' AND requested_at < ?").bind(now - REBOOT_STALE_MS).run();
  const command = await db.prepare("SELECT id, type FROM servercesar_commands WHERE status = 'queued' AND type IN ('reboot', 'shutdown') ORDER BY requested_at ASC LIMIT 1").first();
  if (!command) return null;
  const claim = await db.prepare("UPDATE servercesar_commands SET status = 'claimed', claimed_at = ? WHERE id = ? AND status = 'queued'").bind(now, command.id).run();
  return claim.meta?.changes ? { id: command.id, type: command.type } : null;
}

/** Validates and normalises a configuration coming from the owner. */
export function checkConfig(raw = {}) {
  const mac = String(raw.mac || "").trim().toUpperCase().replace(/:/g, "-");
  const host = String(raw.host || "").trim().toLowerCase();
  const wolPort = Number(raw.wolPort);
  const probePorts = [...new Set(String(raw.probePorts || "").split(/[\s,;]+/).filter(Boolean).map(Number))];
  if (!MAC.test(mac)) return { ok: false, error: "invalid_mac" };
  if (!HOST.test(host)) return { ok: false, error: "invalid_host" };
  if (!Number.isInteger(wolPort) || wolPort < 1 || wolPort > 65535) return { ok: false, error: "invalid_wol_port" };
  if (probePorts.length > 4 || probePorts.some((p) => !Number.isInteger(p) || p < 1 || p > 65535 || p === 25)) return { ok: false, error: "invalid_probe_ports" };
  return { ok: true, config: { mac, host, wolPort, probePorts } };
}

export function envConfig(env = {}) {
  if (!env.SERVERCESAR_MAC || !env.SERVERCESAR_HOST) return null;
  const check = checkConfig({ mac: env.SERVERCESAR_MAC, host: env.SERVERCESAR_HOST, wolPort: Number(env.SERVERCESAR_WOL_PORT || 9), probePorts: env.SERVERCESAR_PROBE_PORTS || "" });
  return check.ok ? { ...check.config, source: "secrets" } : null;
}

export async function readConfig(db, env) {
  const row = await db.prepare("SELECT mac, host, wol_port, probe_ports, updated_at FROM servercesar_config WHERE id = 1").first();
  if (!row) return envConfig(env);
  return { mac: row.mac, host: row.host, wolPort: row.wol_port, probePorts: String(row.probe_ports || "").split(",").filter(Boolean).map(Number), updatedAt: row.updated_at, source: "mission-control" };
}

export async function saveConfig(db, config, username) {
  await db.prepare("INSERT INTO servercesar_config (id, mac, host, wol_port, probe_ports, updated_by, updated_at) VALUES (1, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET mac = excluded.mac, host = excluded.host, wol_port = excluded.wol_port, probe_ports = excluded.probe_ports, updated_by = excluded.updated_by, updated_at = excluded.updated_at")
    .bind(config.mac, config.host, config.wolPort, config.probePorts.join(","), username, Date.now()).run();
}

export async function lastWake(db) {
  return db.prepare("SELECT by_user, at, ok, detail FROM servercesar_events WHERE kind = 'wake' ORDER BY at DESC LIMIT 1").first();
}

export async function recordEvent(db, kind, username, ok, detail) {
  await db.prepare("INSERT INTO servercesar_events (id, kind, by_user, at, ok, detail) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), kind, username, Date.now(), ok ? 1 : 0, String(detail || "").slice(0, 300)).run();
}

/** Relays the magic packet through depicus.com. Returns {ok, message}. */
export async function sendMagicPacket(config, fetchImpl = fetch) {
  const body = new URLSearchParams({ macaddress: config.mac, ip: config.host, subnet: "255.255.255.255", port: String(config.wolPort), secureon: "" });
  const response = await fetchImpl(DEPICUS_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8", "x-requested-with": "XMLHttpRequest", referer: "https://www.depicus.com/wake-on-lan/woli" },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  const text = await response.text();
  if (!response.ok) return { ok: false, message: `depicus respondió ${response.status}` };
  let message = text.trim();
  try { message = String(JSON.parse(text).line0 || message); } catch { /* plain text answer */ }
  message = message.replace(/<[^>]*>/g, "").slice(0, 200);
  return { ok: !/error|invalid|fail/i.test(message), message: message || "Paquete enviado" };
}

/** TCP probe: resolves to the first port that accepts a connection, or null. */
export async function probe(host, ports, connectImpl, timeoutMs = 2500) {
  if (!ports?.length || !connectImpl) return null;
  const attempt = (port) => new Promise((resolve) => {
    let socket;
    const done = (value) => { clearTimeout(timer); try { socket?.close(); } catch { /* already closed */ } resolve(value); };
    const timer = setTimeout(() => done(null), timeoutMs);
    try {
      socket = connectImpl({ hostname: host, port });
      socket.opened.then(() => done(port), () => done(null));
    } catch { done(null); }
  });
  const results = await Promise.all(ports.map(attempt));
  return results.find((p) => p != null) ?? null;
}

export async function loadConnect() {
  try { return (await import("cloudflare:sockets")).connect; } catch { return null; }
}

/** The plug, read after the agent's last word, says the PC draws next to nothing: it is off (or asleep). */
export function plugSaysOff(plug, reportAt, now = Date.now()) {
  return Boolean(plug && now - plug.receivedAt < PLUG_FRESH_MS && plug.receivedAt > (reportAt || 0) && (plug.output === false || (plug.apower != null && plug.apower <= 20)));
}

/** Power status from the ServerCesar agent's last report, the plug and the TCP probe. */
export async function powerStatus(db, config, connectImpl, now = Date.now(), reportAt = null, plug = null) {
  if (plugSaysOff(plug, reportAt, now)) return { state: "off", via: "plug", agentLastSeen: reportAt || null, probed: config?.probePorts || [] };
  const agentFresh = Boolean(reportAt && now - reportAt < REPORT_FRESH_MS);
  const openPort = config && !agentFresh ? await probe(config.host, config.probePorts, connectImpl) : null;
  const online = agentFresh || openPort != null;
  return {
    state: online ? "online" : !config ? "unconfigured" : "no-response",
    via: agentFresh ? "agent" : openPort != null ? `port ${openPort}` : null,
    agentLastSeen: reportAt || null,
    probed: config?.probePorts || [],
  };
}

// ---- Shelly Plug S Gen3 in front of ServerCesar: remote power-on by cutting power for a few seconds ----
//
// The BIOS powers the PC on when AC comes back, so a short power cut boots it from a full shutdown.
// A script on the plug (server-agent/servercesar/shelly-plug.js) polls this API every minute, reports
// the relay state and power draw, and runs a queued "poweron". The plug itself refuses to cut power
// while the PC draws more than 20 W, so a running PC is never switched off from here.
// Its token is derived from SERVERCESAR_AGENT_TOKEN, so no extra secret is needed and a leaked plug
// token cannot impersonate the PC agent.

export const PLUG_FRESH_MS = 180_000;
export const POWERON_COOLDOWN_MS = 180_000;

export async function plugToken(env) {
  const secret = String(env.SERVERCESAR_AGENT_TOKEN || "");
  if (secret.length < 32) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("servercesar-plug"));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function requirePlug(request, env, constantTimeEqual) {
  const expected = await plugToken(env);
  const supplied = String(request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return Boolean(expected) && constantTimeEqual(expected, supplied);
}

export async function readPlug(db) {
  const row = await db.prepare("SELECT output, apower, received_at FROM servercesar_plug WHERE id = 1").first();
  return row ? { output: row.output == null ? null : Boolean(row.output), apower: row.apower, receivedAt: row.received_at } : null;
}

export async function lastPowerOn(db) {
  return db.prepare("SELECT id, status, requested_by, requested_at, completed_at, result FROM servercesar_commands WHERE type = 'poweron' ORDER BY requested_at DESC LIMIT 1").first();
}

// ---- Consumption history ----
//
// The plug's energy counter never stops, so one reading per quarter of an hour is enough: the difference
// between two readings is exactly what was used, even across an Internet outage. The plug adds the counter to
// its poll once per quarter. After two days only one reading per hour is kept, and nothing after 32 days.
// Cost: about 200 rows written and 1,000 read a day, plus some 930 read each time the panel loads the history.
export const SLOT_MS = 15 * 60_000;

async function saveEnergy(db, body, now) {
  const wh = num(body.energy, 0, 1e9);
  if (wh == null) return;
  const slot = Math.round(now / SLOT_MS);
  await db.prepare("INSERT INTO servercesar_energy (slot, at, wh, volts, temp) VALUES (?, ?, ?, ?, ?) ON CONFLICT(slot) DO NOTHING")
    .bind(slot, now, wh, num(body.volts, 0, 500), num(body.temp, -50, 150)).run();
  if (slot % 96 === 0) await db.prepare("DELETE FROM servercesar_energy WHERE slot < ? OR (slot < ? AND slot % 4 <> 0)").bind(slot - 32 * 96, slot - 2 * 96).run();
}

/** Readings of the last 32 days as [time, Wh counter, volts, plug °C], oldest first. */
export async function readEnergy(db, now = Date.now()) {
  const { results } = await db.prepare("SELECT at, wh, volts, temp FROM servercesar_energy WHERE slot >= ? ORDER BY slot").bind(Math.round(now / SLOT_MS) - 32 * 96).all();
  return results.map((r) => [r.at, r.wh, r.volts, r.temp]);
}

/** Plug poll: stores its readings, records the result of its last command and hands over a queued power-on. */
export async function plugExchange(db, body = {}, now = Date.now()) {
  const output = typeof body.output === "boolean" ? (body.output ? 1 : 0) : null;
  const apower = num(body.apower, 0, 4000);
  await db.prepare("INSERT INTO servercesar_plug (id, output, apower, received_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET output = excluded.output, apower = excluded.apower, received_at = excluded.received_at")
    .bind(output, apower, now).run();
  await saveEnergy(db, body, now);
  // The plug reports its own id (shellyplugsg3-<mac>): the Shelly Cloud fallback needs it and it stays out of the repo.
  const device = cloudDeviceId(body.device);
  if (device) await db.prepare("UPDATE servercesar_shelly_cloud SET device_id = ? WHERE id = 1 AND (device_id IS NULL OR device_id <> ?)").bind(device, device).run();
  const done = body.done;
  if (done?.id) {
    await db.prepare("UPDATE servercesar_commands SET status = ?, completed_at = ?, result = ? WHERE id = ? AND type = 'poweron' AND status = 'claimed'")
      .bind(done.ok === true ? "succeeded" : "failed", now, String(done.detail || "").slice(0, 300), String(done.id)).run();
  }
  const command = await db.prepare("SELECT id FROM servercesar_commands WHERE status = 'queued' AND type = 'poweron' AND requested_at > ? ORDER BY requested_at ASC LIMIT 1").bind(now - REBOOT_STALE_MS).first();
  if (!command) return null;
  const claim = await db.prepare("UPDATE servercesar_commands SET status = 'claimed', claimed_at = ? WHERE id = ? AND status = 'queued'").bind(now, command.id).run();
  return claim.meta?.changes ? { id: command.id, type: "poweron" } : null;
}

/** Queues a power-on for the plug when it is online and the PC agent is not reporting. */
export async function queuePowerOn(db, username, now = Date.now()) {
  const plug = await readPlug(db);
  if (!plug || now - plug.receivedAt > PLUG_FRESH_MS) return { ok: false, error: "plug_offline" };
  const report = await readReport(db);
  if (report && now - report.receivedAt < REPORT_FRESH_MS && !plugSaysOff(plug, report.receivedAt, now)) return { ok: false, error: "already_on" };
  const previous = await lastPowerOn(db);
  if (previous && now - previous.requested_at < POWERON_COOLDOWN_MS) return { ok: false, error: "cooldown", retryAt: previous.requested_at + POWERON_COOLDOWN_MS };
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO servercesar_commands (id, type, status, requested_by, requested_at) VALUES (?, 'poweron', 'queued', ?, ?)").bind(id, username, now).run();
  return { ok: true, id };
}

// ---- Shelly Cloud fallback: power-on while the plug cannot reach this site ----
//
// On LaLiga match days Spanish ISPs block the Cloudflare IPs that serve this site, so neither the
// agent nor the plug script can reach it. The plug stays connected to Shelly Cloud, which this
// function can call from Cloudflare. The owner pastes the cloud server and authorisation key in
// Mission Control (stored in D1, never returned to the browser). The 20 W check is done here
// before switching off; toggle_after turns the power back on after 10 s.

const CLOUD_SERVER = /^shelly-\d+-[a-z]+\.shelly\.cloud$/;

export function cloudDeviceId(value) {
  const match = /^shelly[a-z0-9]*-([0-9a-f]{12})$/i.exec(String(value || ""));
  return match ? match[1].toLowerCase() : null;
}

export function checkCloudConfig(raw = {}) {
  const server = String(raw.server || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[:/].*$/, "");
  const key = String(raw.key || "").trim();
  if (!CLOUD_SERVER.test(server)) return { ok: false, error: "invalid_cloud_server" };
  if (!/^[A-Za-z0-9+/=_-]{20,200}$/.test(key)) return { ok: false, error: "invalid_cloud_key" };
  return { ok: true, config: { server, key } };
}

export async function saveCloudConfig(db, config, username, now = Date.now()) {
  await db.prepare("INSERT INTO servercesar_shelly_cloud (id, server, auth_key, updated_by, updated_at) VALUES (1, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET server = excluded.server, auth_key = excluded.auth_key, updated_by = excluded.updated_by, updated_at = excluded.updated_at")
    .bind(config.server, config.key, username, now).run();
}

export async function readCloudConfig(db) {
  const row = await db.prepare("SELECT server, auth_key, device_id, updated_at FROM servercesar_shelly_cloud WHERE id = 1").first();
  return row ? { server: row.server, key: row.auth_key, deviceId: row.device_id, updatedAt: row.updated_at } : null;
}

async function cloudCall(cloud, path, body, fetchImpl) {
  const response = await fetchImpl(`https://${cloud.server}/v2/devices/api/${path}?auth_key=${encodeURIComponent(cloud.key)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Shelly Cloud respondió ${response.status}`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/**
 * Brings the hourly consumption Shelly Cloud kept from before our own history (up to 32 days), one day per call at its
 * limit of one call a second. The counter is worked out backwards from our first reading on the hour. An hour Shelly
 * has no data for gets no row, so the panel shows it as a gap. Returns the number of readings added.
 */
export async function importCloudEnergy(db, cloud, now = Date.now(), fetchImpl = fetch, pauseMs = 1100) {
  const HOUR = 4 * SLOT_MS, oldest = now - 32 * 24 * HOUR;
  const anchor = await db.prepare("SELECT slot, wh FROM servercesar_energy WHERE slot % 4 = 0 ORDER BY slot LIMIT 1").first();
  if (!anchor) throw new Error("Aún no hay una lectura propia en punto: prueba dentro de una hora");
  const day = async (from, to) => {
    const query = new URLSearchParams({ id: cloud.deviceId, channel: "0", date_range: "custom", date_from: from, date_to: to, auth_key: cloud.key });
    const response = await fetchImpl(`https://${cloud.server}/v2/statistics/power-consumption?${query}`, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`Shelly Cloud respondió ${response.status}`);
    const body = await response.json();
    if (body.interval !== "hour" || !Array.isArray(body.history)) throw new Error("Shelly Cloud no devolvió datos por horas");
    return body;
  };
  // Shelly speaks in the account's own time zone, which only its answers tell.
  const text = (t, timeZone) => new Date(t).toLocaleString("sv-SE", { timeZone });
  const { timezone } = await day(text(now - 26 * HOUR, "UTC"), text(now - 3 * HOUR, "UTC"));
  const rows = [];
  let wh = anchor.wh;
  for (let end = anchor.slot * SLOT_MS; end > oldest; end -= 24 * HOUR) {
    await new Promise((resolve) => setTimeout(resolve, pauseMs));
    const { history } = await day(text(end - 24 * HOUR, timezone), text(end - 1000, timezone));
    const hours = new Map(history.map((h) => [h.datetime, h]));
    for (let t = end - HOUR; t >= end - 24 * HOUR; t -= HOUR) {
      const hour = hours.get(text(t, timezone)), used = hour?.missing ? null : num(hour?.consumption, 0, 4000);
      if (used == null) continue;
      wh -= used;
      rows.push(db.prepare("INSERT INTO servercesar_energy (slot, at, wh, volts, temp) VALUES (?, ?, ?, ?, NULL) ON CONFLICT(slot) DO NOTHING").bind(t / SLOT_MS, t, Math.round(wh * 10) / 10, num(hour.voltage, 0, 500)));
    }
  }
  if (rows.length) await db.batch(rows);
  return rows.length;
}

/** Plug state as Shelly Cloud sees it: {online, output, apower}. */
export async function cloudPlugStatus(cloud, fetchImpl = fetch) {
  const devices = await cloudCall(cloud, "get", { ids: [cloud.deviceId], select: ["status"] }, fetchImpl);
  const device = Array.isArray(devices) ? devices.find((d) => d.id === cloud.deviceId) : null;
  const sw = device?.status?.["switch:0"];
  return { online: Boolean(device?.online), output: typeof sw?.output === "boolean" ? sw.output : null, apower: num(sw?.apower, 0, 4000) };
}

/** Cuts the plug's power for 10 s through Shelly Cloud, only if the PC draws under 20 W. Returns {ok, message}. */
export async function cloudPowerOn(cloud, fetchImpl = fetch) {
  if (!cloud?.deviceId) return { ok: false, message: "Nube de Shelly: el enchufe aún no ha dicho su ID" };
  const state = await cloudPlugStatus(cloud, fetchImpl);
  if (!state.online) return { ok: false, message: "Nube de Shelly: el enchufe no está conectado" };
  if (state.output && (state.apower == null || state.apower > 20)) return { ok: false, message: `Nube de Shelly: el PC ya consume ${state.apower ?? "?"} W, no se corta la corriente` };
  await cloudCall(cloud, "set/switch", state.output ? { id: cloud.deviceId, channel: 0, on: false, toggle_after: 10 } : { id: cloud.deviceId, channel: 0, on: true }, fetchImpl);
  return { ok: true, message: state.output ? `Nube de Shelly: corriente cortada 10 s (${state.apower} W antes)` : "Nube de Shelly: corriente restablecida" };
}
