import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';
import { MAPS, MAX_SIDES, LEVELS, CLASSES, cleanSystem, cleanOpts, systemOf, takeSeat } from '../../../../control/deriva-orbital.js';

// ANIQUILACIÓN PLANETARIA: the rooms. The server only introduces the players: who is in, what they chose, and the letters they need to connect with each
// other (WebRTC). The game itself travels from browser to browser; only when two cannot reach each other do their orders pass through here.
const schemas = new WeakMap();
async function ensureSchema(db) {
  if (!schemas.has(db)) {
    const make = (async () => {
      await db.prepare('CREATE TABLE IF NOT EXISTS deriva_rooms (id TEXT PRIMARY KEY, host_id TEXT NOT NULL, setup TEXT NOT NULL, state TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL)').bind().run();
      await db.prepare('CREATE TABLE IF NOT EXISTS deriva_room_msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, to_id TEXT NOT NULL, from_id TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)').bind().run();
      await db.prepare('CREATE INDEX IF NOT EXISTS deriva_room_msgs_to ON deriva_room_msgs (room, to_id, id)').bind().run();
    })(); schemas.set(db, make); make.catch(() => schemas.delete(db));
  }
  await schemas.get(db);
}
export const ROOM_STALE = 45000;
const code = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ', r = crypto.getRandomValues(new Uint8Array(4)); return [...r].map(x => a[x % a.length]).join(''); };
const int = (v, a, b, d) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : d);
// What each one chooses for themselves: the world they start on and who leads them.
const mine = (s, sys) => ({ at: sys.bodies[s?.at]?.start ? s.at : null, seat: sys.seats?.[s?.seat] ? s.seat : null, cls: int(s?.cls, 0, CLASSES.length - 1, 0) });
// What a host may choose. People only get in by joining: a setup sent by the host never adds or renames anybody.
function cleanSetup(input, old) {
  const own = input?.map === 'propio' ? cleanSystem(input.sys) : null, map = own ? 'propio' : MAPS[input?.map] ? input.map : MAPS[old?.map] ? old.map : 'tantalo', sys = systemOf({ map, sys: own, seats: input?.seats }), max = sys.sides, before = new Map((old?.sides || []).filter(s => s.uid).map(s => [s.uid, s]));
  const sides = (Array.isArray(input?.sides) ? input.sides : []).slice(0, MAX_SIDES).map((s, i) => { const who = typeof s?.uid === 'string' ? before.get(s.uid) : null; if (who) before.delete(s.uid); return { kind: who ? 'human' : s?.kind === 'bot' ? 'bot' : 'open', uid: who ? who.uid : null, name: who ? who.name : '', bot: int(s?.bot, 0, LEVELS.length - 1, 1), team: int(s?.team, 0, MAX_SIDES - 1, i), color: int(s?.color, 0, MAX_SIDES - 1, i), ...mine(s, sys) }; });
  // Nobody who was in is thrown out by leaving them off the list: they take an open place, or a new one.
  for (const who of before.values()) { const free = sides.find(s => s.kind === 'open'); if (free) Object.assign(free, { kind: 'human', uid: who.uid, name: who.name }); else sides.push({ ...who }); }
  return { map, ...(own ? { sys: own } : sys.seats ? { seats: sys.seats } : {}), opt: cleanOpts(input?.opt ?? old?.opt), seed: int(input?.seed, 1, 2 ** 30, old?.seed || 1 + Math.floor(Math.random() * 1e6)), wild: int(input?.wild, 0, 2, old?.wild ?? 1), sides: sides.slice(0, Math.max(max, sides.filter(s => s.kind === 'human').length)) };
}

export async function onRequest({ request, env, data }) {
  const session = data.session; if (!session) return json({ ok: false, error: 'Inicia sesión para jugar.' }, { status: 401 });
  if (!userCan(session.user, 'deriva:play')) return json({ ok: false, error: 'Acceso no autorizado.' }, { status: 403 });
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  const db = env.CONTROL_DB, me = session.user.id, my = session.user.username, now = Date.now(); await ensureSchema(db);
  const get = id => db.prepare('SELECT * FROM deriva_rooms WHERE id = ?').bind(String(id || '').toUpperCase().slice(0, 8)).first();
  const view = r => ({ id: r.id, host: r.host_id, state: r.state, rev: r.rev, setup: JSON.parse(r.setup), alive: now - r.seen_at < ROOM_STALE });
  // What the page gets: each side as it is, and the mark (g) of an account that may do more. Worked out every time, never kept.
  const tell = r => ({ ...r, setup: { ...r.setup, sides: r.setup.sides.map(({ g, ...s }) => (s.uid && userCan({ username: s.name }, 'deriva:god') ? { ...s, g: 1 } : s)) } });
  if (request.method === 'GET') {
    const q = new URL(request.url).searchParams, id = q.get('room');
    if (!id) {
      const rows = (await db.prepare("SELECT * FROM deriva_rooms WHERE seen_at > ? AND state != 'done' ORDER BY created_at DESC LIMIT 20").bind(now - ROOM_STALE).all()).results || [];
      return json({ ok: true, me, rooms: rows.map(view).map(r => ({ id: r.id, state: r.state, map: r.setup.map, name: systemOf(r.setup).name, host: r.setup.sides.find(s => s.uid === r.host)?.name || '', people: r.setup.sides.filter(s => s.kind === 'human').map(s => s.name), bots: r.setup.sides.filter(s => s.kind === 'bot').length, open: Math.max(0, systemOf(r.setup).sides - r.setup.sides.filter(s => s.kind !== 'open').length), mine: r.setup.sides.some(s => s.uid === me) })) });
    }
    const r = await get(id); if (!r) return json({ ok: false, error: 'Esa sala ya no existe.' }, { status: 404 });
    if (!JSON.parse(r.setup).sides.some(s => s.uid === me)) return json({ ok: false, error: 'No estás en esa sala.' }, { status: 403 });
    if (r.host_id === me && now - r.seen_at > 12000) { await db.prepare('UPDATE deriva_rooms SET seen_at = ? WHERE id = ?').bind(now, r.id).run(); r.seen_at = now; }
    const since = Math.max(0, Number(q.get('since')) || 0), msgs = (await db.prepare('SELECT id, from_id, body FROM deriva_room_msgs WHERE room = ? AND to_id = ? AND id > ? ORDER BY id LIMIT 60').bind(r.id, me, since).all()).results || [];
    return json({ ok: true, me, room: tell(view(r)), msgs: msgs.map(m => ({ id: m.id, from: m.from_id, body: JSON.parse(m.body) })) });
  }
  if (!validCsrf(request, session)) return json({ ok: false, error: 'Sesión de seguridad caducada. Recarga la página.' }, { status: 403 });
  let input; try { input = await readJson(request, 900 * 1024); } catch { return json({ ok: false, error: 'Petición demasiado grande.' }, { status: 413 }); }
  // Writes of a room go one after another: whoever arrives with an old copy waits a moment and tries again on the new one (eight friends press «enter» at once).
  const change = async (id, fn) => { for (let i = 0; i < 25; i++) { if (i) await new Promise(ok => setTimeout(ok, 5 + Math.random() * Math.min(120, 20 * i))); const r = await get(id); if (!r) return null; const v = view(r), out = fn(v); if (!out) return v; const res = await db.prepare('UPDATE deriva_rooms SET setup = ?, state = ?, rev = rev + 1 WHERE id = ? AND rev = ?').bind(JSON.stringify(out.setup || v.setup), out.state || v.state, r.id, r.rev).run(); if (res.meta?.changes) return { ...v, ...out, rev: r.rev + 1 }; } return false; };
  if (input.a === 'create') {
    await db.prepare('DELETE FROM deriva_room_msgs WHERE created_at < ?').bind(now - 3600000).run(); await db.prepare('DELETE FROM deriva_rooms WHERE seen_at < ?').bind(now - 6 * 3600000).run();
    await db.prepare("UPDATE deriva_rooms SET state = 'done' WHERE host_id = ? AND state != 'done'").bind(me).run();
    const setup = cleanSetup({ map: input.setup?.map, sys: input.setup?.sys, opt: input.setup?.opt, wild: input.setup?.wild, seats: input.setup?.seats, sides: Array.isArray(input.setup?.sides) && input.setup.sides.length > 1 ? [{ ...input.setup.sides[0], uid: me }, ...input.setup.sides.slice(1)] : [{ uid: me }, { kind: 'open' }] }, { sides: [{ uid: me, name: my }] });
    for (let i = 0; i < 5; i++) { const id = code(); try { await db.prepare("INSERT INTO deriva_rooms (id, host_id, setup, state, created_at, seen_at) VALUES (?, ?, ?, 'open', ?, ?)").bind(id, me, JSON.stringify(setup), now, now).run(); return json({ ok: true, me, room: tell({ id, host: me, state: 'open', rev: 1, setup, alive: true }) }); } catch { /* taken: another code */ } }
    return json({ ok: false, error: 'No se pudo crear la sala.' }, { status: 500 });
  }
  if (input.a === 'join') {
    let why = ''; const r = await change(input.room, v => { why = ''; if (v.setup.sides.some(s => s.uid === me)) return null; if (v.state !== 'open') { why = 'Esa partida ya ha empezado.'; return null; } const free = v.setup.sides.find(s => s.kind === 'open') || (v.setup.sides.length < systemOf(v.setup).sides ? (v.setup.sides.push({ kind: 'open', uid: null, name: '', bot: 1, team: systemOf(v.setup).seats?.[v.setup.sides.length]?.team ?? v.setup.sides.length, color: [0, 1, 2, 3, 4, 5, 6, 7].find(c => !v.setup.sides.some(s => s.color === c)) ?? 0, at: null, cls: 0 }), v.setup.sides[v.setup.sides.length - 1]) : null); if (!free) { why = `La sala está llena: en este sistema caben ${systemOf(v.setup).sides}.`; return null; } Object.assign(free, { kind: 'human', uid: me, name: my }); return { setup: v.setup }; });
    if (r === false) return json({ ok: false, error: 'Está entrando mucha gente a la vez. Prueba otra vez.' }, { status: 409 }); if (!r) return json({ ok: false, error: 'Esa sala no existe.' }, { status: 404 }); if (why) return json({ ok: false, error: why }, { status: 409 });
    // Whoever comes back to a game that is on does not want the letters of before.
    const last = r.state === 'play' ? await db.prepare('SELECT MAX(id) AS n FROM deriva_room_msgs WHERE room = ? AND to_id = ?').bind(r.id, me).first() : null; return json({ ok: true, me, room: tell(r), since: last?.n || 0 });
  }
  if (input.a === 'leave') { await change(input.room, v => (v.host === me ? { state: 'done' } : v.state === 'open' ? { setup: { ...v.setup, sides: v.setup.sides.map(s => (s.uid === me ? { ...s, kind: 'open', uid: null, name: '' } : s)) } } : null)); return json({ ok: true }); }
  const r = await get(input.room); if (!r) return json({ ok: false, error: 'Esa sala ya no existe.' }, { status: 404 }); const inside = JSON.parse(r.setup).sides; if (!inside.some(s => s.uid === me)) return json({ ok: false, error: 'No estás en esa sala.' }, { status: 403 });
  // One's own things. A place somebody else has cannot be taken; an open one can.
  const seated = st => { const sys = systemOf(st), i = st.sides.findIndex(s => s.uid === me), s = st.sides[i], sides = st.sides.map(q => ({ ...q })); sides[i] = { ...s, team: int(input.side?.team, 0, MAX_SIDES - 1, s.team), color: int(input.side?.color, 0, MAX_SIDES - 1, s.color), ...mine(input.side, sys), seat: s.seat ?? null }; if (Number.isInteger(input.side?.seat)) takeSeat(sys, sides, i, input.side.seat, false); return sides; };
  if (input.a === 'me') { const out = await change(r.id, v => (v.state !== 'open' ? null : { setup: { ...v.setup, sides: seated(v.setup) } })); return out ? json({ ok: true, me, room: tell(out) }) : json({ ok: false, error: 'Inténtalo otra vez.' }, { status: 409 }); }
  if (input.a === 'setup' || input.a === 'start' || input.a === 'end' || input.a === 'kick') {
    if (r.host_id !== me) return json({ ok: false, error: 'Solo quien creó la sala puede hacer eso.' }, { status: 403 });
    const out = await change(r.id, v => input.a === 'end' ? { state: 'done' } : v.state !== 'open' ? null : input.a === 'start' ? { state: 'play' } : input.a === 'kick' ? { setup: { ...v.setup, sides: v.setup.sides.map(s => (s.uid === input.uid && s.uid !== me ? { ...s, kind: 'open', uid: null, name: '' } : s)) } } : { setup: cleanSetup(input.setup, v.setup) });
    return out ? json({ ok: true, me, room: tell(out) }) : json({ ok: false, error: 'Inténtalo otra vez.' }, { status: 409 });
  }
  if (input.a === 'say') {
    const list = (Array.isArray(input.to) ? input.to : [input.to]).filter(t => inside.some(s => s.uid === t) && t !== me).slice(0, MAX_SIDES), body = JSON.stringify(input.body ?? null); if (!list.length || body.length > 880000) return json({ ok: false, error: 'Mensaje no válido.' }, { status: 400 });
    for (const t of list) await db.prepare('INSERT INTO deriva_room_msgs (room, to_id, from_id, body, created_at) VALUES (?, ?, ?, ?, ?)').bind(r.id, t, me, body, now).run(); return json({ ok: true });
  }
  return json({ ok: false, error: 'Acción desconocida.' }, { status: 400 });
}
