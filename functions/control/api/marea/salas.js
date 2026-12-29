import { userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';
import { cleanName, DIFFS } from '../../../../control/marea-model.js';

// ÚLTIMA SEÑAL: the islands that are open to friends. Like the rooms of Aniquilación Planetaria: the server only says who is in and passes the letters they
// need to reach each other; the game goes from browser to browser. People come and go while it is open.
const schemas = new WeakMap();
async function ensureSchema(db) {
  if (!schemas.has(db)) {
    const make = (async () => {
      await db.prepare('CREATE TABLE IF NOT EXISTS marea_rooms (id TEXT PRIMARY KEY, host_id TEXT NOT NULL, setup TEXT NOT NULL, state TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL)').bind().run();
      await db.prepare('CREATE TABLE IF NOT EXISTS marea_room_msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, to_id TEXT NOT NULL, from_id TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)').bind().run();
      await db.prepare('CREATE INDEX IF NOT EXISTS marea_room_msgs_to ON marea_room_msgs (room, to_id, id)').bind().run();
    })(); schemas.set(db, make); make.catch(() => schemas.delete(db));
  }
  await schemas.get(db);
}
export const ROOM_STALE = 45000, MAX_PEOPLE = 8;
const code = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ', r = crypto.getRandomValues(new Uint8Array(4)); return [...r].map(x => a[x % a.length]).join(''); };
const int = (v, a, b, d) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : d);
const about = (i, old = {}) => ({ name: cleanName(i?.name) || old.name || 'La base', n: int(i?.n, 0, 1e6, old.n || 0), faro: int(i?.faro, 1, 99, old.faro || 1), diff: DIFFS.some(d => d.id === i?.diff) ? i.diff : old.diff || 'normal' });

export async function onRequest({ request, env, data }) {
  const session = data.session; if (!session) return json({ ok: false, error: 'Inicia sesión para jugar.' }, { status: 401 });
  if (!userCan(session.user, 'deriva:play')) return json({ ok: false, error: 'Acceso no autorizado.' }, { status: 403 });
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  const db = env.CONTROL_DB, me = session.user.id, my = session.user.username, now = Date.now(), bad = (error, status) => json({ ok: false, error }, { status }); await ensureSchema(db);
  const get = id => db.prepare('SELECT * FROM marea_rooms WHERE id = ?').bind(String(id || '').toUpperCase().slice(0, 8)).first(), view = r => ({ id: r.id, host: r.host_id, state: r.state, rev: r.rev, setup: JSON.parse(r.setup), alive: now - r.seen_at < ROOM_STALE });
  if (request.method === 'GET') {
    const q = new URL(request.url).searchParams, id = q.get('room');
    if (!id) { const rows = (await db.prepare("SELECT * FROM marea_rooms WHERE seen_at > ? AND state != 'done' AND host_id != ? ORDER BY created_at DESC LIMIT 20").bind(now - ROOM_STALE, me).all()).results || []; return json({ ok: true, me, rooms: rows.map(view).map(r => ({ id: r.id, name: r.setup.name, n: r.setup.n, faro: r.setup.faro, diff: r.setup.diff, people: r.setup.people.map(p => p.name), full: r.setup.people.length >= MAX_PEOPLE })) }); }
    const r = await get(id); if (!r) return bad('Esa base ya no está abierta.', 404); if (!JSON.parse(r.setup).people.some(p => p.uid === me)) return bad('Ya no estás en esa base.', 403);
    if (r.host_id === me && now - r.seen_at > 12000) await db.prepare('UPDATE marea_rooms SET seen_at = ? WHERE id = ?').bind(now, r.id).run();
    const msgs = (await db.prepare('SELECT id, from_id, body FROM marea_room_msgs WHERE room = ? AND to_id = ? AND id > ? ORDER BY id LIMIT 60').bind(r.id, me, Math.max(0, Number(q.get('since')) || 0)).all()).results || [];
    return json({ ok: true, me, room: view(r), msgs: msgs.map(m => ({ id: m.id, from: m.from_id, body: JSON.parse(m.body) })) });
  }
  if (!validCsrf(request, session)) return bad('Sesión de seguridad caducada. Recarga la página.', 403);
  let input; try { input = await readJson(request, 900 * 1024); } catch { return bad('Petición demasiado grande.', 413); }
  // Writes of a room go one after another: whoever arrives with an old copy tries again on the new one.
  const change = async (id, fn) => { for (let i = 0; i < 6; i++) { const r = await get(id); if (!r) return null; const v = view(r), out = fn(v); if (!out) return v; const res = await db.prepare('UPDATE marea_rooms SET setup = ?, state = ?, rev = rev + 1 WHERE id = ? AND rev = ?').bind(JSON.stringify(out.setup || v.setup), out.state || v.state, r.id, r.rev).run(); if (res.meta?.changes) return { ...v, ...out, rev: r.rev + 1 }; } return null; };
  if (input.a === 'create') {
    await db.prepare('DELETE FROM marea_room_msgs WHERE created_at < ?').bind(now - 3600000).run(); await db.prepare('DELETE FROM marea_rooms WHERE seen_at < ?').bind(now - 6 * 3600000).run(); await db.prepare("UPDATE marea_rooms SET state = 'done' WHERE host_id = ? AND state != 'done'").bind(me).run();
    const setup = { ...about(input.setup), people: [{ uid: me, name: my }], out: [] };
    for (let i = 0; i < 5; i++) { const id = code(); try { await db.prepare("INSERT INTO marea_rooms (id, host_id, setup, state, created_at, seen_at) VALUES (?, ?, ?, 'open', ?, ?)").bind(id, me, JSON.stringify(setup), now, now).run(); return json({ ok: true, me, room: { id, host: me, state: 'open', rev: 1, setup, alive: true } }); } catch { /* taken: another code */ } }
    return bad('No se pudo abrir la base.', 500);
  }
  if (input.a === 'join') {
    let why = ''; const r = await change(input.room, v => { why = ''; if (v.state === 'done' || !v.alive) { why = 'Esa base ya no está abierta.'; return null; } if (v.setup.out.includes(me)) { why = 'Quien abrió esa base te ha sacado.'; return null; } if (v.setup.people.some(p => p.uid === me)) return null; if (v.setup.people.length >= MAX_PEOPLE) { why = 'La base está llena.'; return null; } v.setup.people.push({ uid: me, name: my }); return { setup: v.setup }; });
    if (!r) return bad('Esa base no existe.', 404); if (why) return bad(why, 409); if (r.host === me) return bad('Esa base es la tuya.', 409);
    // Whoever comes back does not want the letters of before.
    const last = await db.prepare('SELECT MAX(id) AS n FROM marea_room_msgs WHERE room = ? AND to_id = ?').bind(r.id, me).first(); return json({ ok: true, me, room: r, since: last?.n || 0 });
  }
  if (input.a === 'leave') { await change(input.room, v => (v.host === me ? { state: 'done' } : { setup: { ...v.setup, people: v.setup.people.filter(p => p.uid !== me) } })); return json({ ok: true }); }
  const r = await get(input.room); if (!r) return bad('Esa base ya no está abierta.', 404); const inside = JSON.parse(r.setup).people; if (!inside.some(p => p.uid === me)) return bad('Ya no estás en esa base.', 403);
  if (['about', 'end', 'kick'].includes(input.a)) {
    if (r.host_id !== me) return bad('Solo quien abrió la base puede hacer eso.', 403);
    const out = await change(r.id, v => (input.a === 'end' ? { state: 'done' } : input.a === 'kick' ? (input.uid === me ? null : { setup: { ...v.setup, people: v.setup.people.filter(p => p.uid !== input.uid), out: [...v.setup.out, String(input.uid).slice(0, 80)].slice(-20) } }) : { setup: { ...v.setup, ...about(input.setup, v.setup) } }));
    return out ? json({ ok: true, me, room: out }) : bad('Inténtalo otra vez.', 409);
  }
  if (input.a === 'say') {
    const body = JSON.stringify(input.body ?? null); if (input.to === me || !inside.some(p => p.uid === input.to) || body.length > 880000) return bad('Mensaje no válido.', 400);
    await db.prepare('INSERT INTO marea_room_msgs (room, to_id, from_id, body, created_at) VALUES (?, ?, ?, ?, ?)').bind(r.id, input.to, me, body, now).run(); return json({ ok: true });
  }
  return bad('Acción desconocida.', 400);
}
