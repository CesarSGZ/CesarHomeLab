import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';
import { normaliseSave, normaliseFrigate, frigateCost, raidWindow, raidReward, FRIGATE_WAVE, RAID_PER_WAVE } from '../../../../control/deriva-model.js';
import { ensureSchema as ensureSaves } from './save.js';

// Frigates between players: who sends what to whom and in which of their waves it arrives. The table creates itself.
const schemas = new WeakMap();
async function ensureSchema(db) {
  await ensureSaves(db);
  if (!schemas.has(db)) {
    const pending = db.prepare(`CREATE TABLE IF NOT EXISTS deriva_raids (
      id INTEGER PRIMARY KEY AUTOINCREMENT, from_id TEXT NOT NULL, from_name TEXT NOT NULL, to_id TEXT NOT NULL, to_name TEXT NOT NULL,
      wave INTEGER NOT NULL, frigate TEXT NOT NULL, cost REAL NOT NULL, status TEXT NOT NULL DEFAULT 'pending', result TEXT,
      reward REAL NOT NULL DEFAULT 0, claimed INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, resolved_at INTEGER
    )`).bind().run();
    schemas.set(db, pending); pending.catch(() => schemas.delete(db));
    // Assaults from the Muelle de asalto: only the news of what happened (nothing of the target's game is touched).
    await db.prepare(`CREATE TABLE IF NOT EXISTS deriva_assaults (
      id INTEGER PRIMARY KEY AUTOINCREMENT, from_id TEXT NOT NULL, from_name TEXT NOT NULL, to_id TEXT NOT NULL, to_name TEXT NOT NULL,
      result TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
    )`).bind().run();
  }
  await schemas.get(db);
}
const MAX_OUT = 5, MAX_PER_WAVE = RAID_PER_WAVE;
const view = r => ({ id: r.id, from: r.from_name, to: r.to_name, wave: r.wave, frigate: JSON.parse(r.frigate), cost: r.cost, status: r.status, result: r.result ? JSON.parse(r.result) : null, reward: r.reward, claimed: Boolean(r.claimed) });

export async function onRequest({ request, env, data }) {
  const session = data.session;
  if (!session) return json({ ok: false, error: 'Inicia sesión para jugar.' }, { status: 401 });
  if (!userCan(session.user, 'deriva:play')) return json({ ok: false, error: 'Acceso no autorizado.' }, { status: 403 });
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  const db = env.CONTROL_DB, me = session.user.id;
  await ensureSchema(db);
  const saves = (await db.prepare('SELECT user_id, username, state_json FROM deriva_saves').bind().all()).results || [];
  const players = new Map();
  for (const r of saves) { try { const s = normaliseSave(JSON.parse(r.state_json)); players.set(r.user_id, { id: r.user_id, name: r.username, wave: s.wave, best: s.best, dock: s.modules?.asalto || 0, turrets: s.structures.filter(x => x.type !== 'wall' && x.type !== 'portal').length, reactor: s.reactor, save: s }); } catch {} }
  // A frigate whose wave the target already left behind (a new run, say) comes back: 80 % of its price.
  const now = Date.now();
  for (const r of (await db.prepare("SELECT id, to_id, wave, cost FROM deriva_raids WHERE status = 'pending'").bind().all()).results || []) {
    const p = players.get(r.to_id); if (p && p.wave + 1 > r.wave) await db.prepare("UPDATE deriva_raids SET status = 'expired', reward = ?, resolved_at = ? WHERE id = ? AND status = 'pending'").bind(Math.round(r.cost * 0.8), now, r.id).run();
  }
  if (request.method === 'GET') {
    // The station of a friend as they left it, for an assault: only what the fight needs.
    const name = new URL(request.url).searchParams.get('base');
    if (name) {
      if (!players.get(me)?.dock) return json({ ok: false, error: 'Necesitas el Muelle de asalto.' }, { status: 400 });
      const t = [...players.values()].find(p => p.name === name && p.id !== me); if (!t) return json({ ok: false, error: 'Ese jugador no existe o eres tú.' }, { status: 404 });
      const s = t.save; return json({ ok: true, base: { name: t.name, wave: s.wave, best: s.best, reactor: s.reactor, modules: s.modules, structures: s.structures.map(x => [x.type, x.x, x.z, x.lvl]), robots: s.robots.map(r => [r.type, r.lvl]) } });
    }
    const incoming = ((await db.prepare("SELECT * FROM deriva_raids WHERE to_id = ? AND status = 'pending' ORDER BY wave").bind(me).all()).results || []).map(view);
    const outgoing = ((await db.prepare('SELECT * FROM deriva_raids WHERE from_id = ? ORDER BY id DESC LIMIT 20').bind(me).all()).results || []).map(view);
    const received = ((await db.prepare("SELECT * FROM deriva_raids WHERE to_id = ? AND status = 'done' ORDER BY id DESC LIMIT 10").bind(me).all()).results || []).map(view);
    const targets = [...players.values()].filter(p => p.id !== me).map(p => ({ name: p.name, wave: p.wave, best: p.best, turrets: p.turrets, reactor: p.reactor, window: raidWindow(p.wave + 1) })).sort((a, b) => b.best - a.best);
    const assaulted = ((await db.prepare('SELECT id, from_name, result, created_at FROM deriva_assaults WHERE to_id = ? AND seen = 0 ORDER BY id DESC LIMIT 5').bind(me).all()).results || []).map(r => ({ id: r.id, from: r.from_name, at: r.created_at, ...JSON.parse(r.result) }));
    return json({ ok: true, incoming, outgoing, received, targets, assaulted });
  }
  if (!validCsrf(request, session)) return json({ ok: false, error: 'Sesión de seguridad caducada. Recarga la página.' }, { status: 403 });
  let input; try { input = await readJson(request, 8 * 1024); } catch { return json({ ok: false, error: 'Petición demasiado grande.' }, { status: 413 }); }
  const mine = players.get(me);
  if (input.action === 'send') {
    if (!mine || mine.best < FRIGATE_WAVE) return json({ ok: false, error: `Necesitas un récord de oleada ${FRIGATE_WAVE} para mandar fragatas.` }, { status: 400 });
    const target = [...players.values()].find(p => p.name === input.to && p.id !== me);
    if (!target) return json({ ok: false, error: 'Ese jugador no existe o eres tú.' }, { status: 400 });
    const frigate = normaliseFrigate(input.frigate), wave = Math.floor(Number(input.wave)), win = raidWindow(target.wave + 1);
    if (!frigate) return json({ ok: false, error: 'La fragata no lleva nada.' }, { status: 400 });
    if (!(wave >= win.min && wave <= win.max)) return json({ ok: false, error: `Elige una oleada entre la ${win.min} y la ${win.max}.` }, { status: 400 });
    const out = (await db.prepare("SELECT COUNT(*) AS n FROM deriva_raids WHERE from_id = ? AND status = 'pending'").bind(me).first()).n;
    if (out >= MAX_OUT) return json({ ok: false, error: `Ya tienes ${MAX_OUT} fragatas en camino.` }, { status: 400 });
    const same = (await db.prepare("SELECT COUNT(*) AS n FROM deriva_raids WHERE to_id = ? AND wave = ? AND status = 'pending'").bind(target.id, wave).first()).n;
    if (same >= MAX_PER_WAVE) return json({ ok: false, error: 'Esa oleada ya tiene una fragata encima: elige otra.' }, { status: 400 });
    const cost = frigateCost(frigate, wave);
    await db.prepare('INSERT INTO deriva_raids (from_id, from_name, to_id, to_name, wave, frigate, cost, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(me, session.user.username, target.id, target.name, wave, JSON.stringify(frigate), cost, now).run();
    return json({ ok: true, cost });
  }
  if (input.action === 'assault') {
    const target = [...players.values()].find(p => p.name === input.to && p.id !== me); if (!target || !mine?.dock) return json({ ok: false, error: 'No puedes asaltar esa estación.' }, { status: 400 });
    const last = await db.prepare('SELECT created_at FROM deriva_assaults WHERE from_id = ? AND to_id = ? ORDER BY id DESC LIMIT 1').bind(me, target.id).first();
    if (last && now - last.created_at < 20000) return json({ ok: false, error: 'Demasiado seguido.' }, { status: 429 });
    const pc = v => Math.max(0, Math.min(100, Math.round(Number(v) || 0))), result = { won: input.result?.won === true, broke: pc(input.result?.broke), core: pc(input.result?.core) };
    await db.prepare('INSERT INTO deriva_assaults (from_id, from_name, to_id, to_name, result, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(me, session.user.username, target.id, target.name, JSON.stringify(result), now).run();
    return json({ ok: true });
  }
  if (input.action === 'seen') { await db.prepare('UPDATE deriva_assaults SET seen = 1 WHERE to_id = ?').bind(me).run(); return json({ ok: true }); }
  if (input.action === 'resolve') {
    const r = await db.prepare("SELECT * FROM deriva_raids WHERE id = ? AND to_id = ? AND status = 'pending'").bind(Number(input.id), me).first();
    if (!r) return json({ ok: false, error: 'Esa fragata no está pendiente.' }, { status: 404 });
    const n = v => Math.max(0, Math.min(1e4, Math.floor(Number(v) || 0)));
    const big = v => Math.max(0, Math.min(1e300, Math.floor(Number(v) || 0)));
    const result = { shotDown: input.result?.shotDown === true, lost: input.result?.lost === true, destroyed: n(input.result?.destroyed), robots: n(input.result?.robots), hatches: n(input.result?.hatches) };
    if (result.lost && !result.shotDown) { result.stolen = Math.min(big(input.result?.stolen), Math.round(3 * r.cost)); result.stolenShards = big(input.result?.stolenShards); }
    await db.prepare("UPDATE deriva_raids SET status = 'done', result = ?, reward = ?, resolved_at = ? WHERE id = ? AND status = 'pending'").bind(JSON.stringify(result), raidReward(r.cost, result), now, r.id).run();
    return json({ ok: true });
  }
  if (input.action === 'claim') {
    const r = await db.prepare("SELECT * FROM deriva_raids WHERE id = ? AND from_id = ? AND status IN ('done', 'expired') AND claimed = 0").bind(Number(input.id), me).first();
    if (!r) return json({ ok: false, error: 'No hay nada que cobrar ahí.' }, { status: 404 });
    // Only the request that flips it gets paid (two quick clicks used to collect twice).
    const flip = await db.prepare('UPDATE deriva_raids SET claimed = 1 WHERE id = ? AND claimed = 0').bind(r.id).run();
    if (!flip.meta?.changes) return json({ ok: false, error: 'Ya lo habías cobrado.' }, { status: 409 });
    let shards = 0; try { shards = JSON.parse(r.result || '{}').stolenShards || 0; } catch {}
    return json({ ok: true, reward: r.reward, shards });
  }
  return json({ ok: false, error: 'Acción desconocida.' }, { status: 400 });
}
