import { hashPassword, newPasswordSalt, normaliseUsername, userCan, validCsrf } from '../../../_lib/auth.js';
import { json, readJson, methodNotAllowed } from '../../../_lib/http.js';

// Owner-only account admin: list accounts, create a guest account, or set/reset a password.
// The owner can choose the password or let the server generate one. While the person has not changed it yet,
// the temporary password stays visible to the owner (table admin_temp_passwords); once they choose their own,
// only its hash exists and nobody can read it.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const USERNAME = /^[A-Za-z0-9_.-]{3,32}$/;
export function temporaryPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  const chars = [...bytes].map(b => ALPHABET[b % ALPHABET.length]).join('');
  return `${chars.slice(0, 5)}-${chars.slice(5, 10)}-${chars.slice(10, 15)}-${chars.slice(15, 20)}`;
}
const schemas = new WeakMap();
export async function ensureTempTable(db) {
  if (!schemas.has(db)) {
    const p = db.prepare('CREATE TABLE IF NOT EXISTS admin_temp_passwords (user_id TEXT PRIMARY KEY, password TEXT NOT NULL, created_at INTEGER NOT NULL)').bind().run();
    schemas.set(db, p); p.catch(() => schemas.delete(db));
  }
  await schemas.get(db);
}

export async function onRequest({ request, env, data }) {
  const session = data.session;
  if (!session) return json({ ok: false, error: 'not_authenticated' }, { status: 401 });
  if (!userCan(session.user, 'users:admin')) return json({ ok: false, error: 'forbidden' }, { status: 403 });
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed(['GET', 'POST']);
  const db = env.CONTROL_DB;
  await ensureTempTable(db);
  if (request.method === 'GET') {
    const { results } = await db.prepare(`SELECT u.username, u.role, u.must_change_password, u.locked_until, u.created_at,
        (SELECT MAX(last_seen) FROM sessions s WHERE s.user_id = u.id) AS last_seen,
        (SELECT password FROM admin_temp_passwords t WHERE t.user_id = u.id) AS temp_password
      FROM users u ORDER BY u.created_at`).bind().all();
    const waves = new Map();
    try { const r = await db.prepare('SELECT username, wave FROM deriva_saves').bind().all(); for (const x of r.results) waves.set(x.username, x.wave); } catch {}
    return json({ ok: true, users: results.map(u => ({ username: u.username, role: u.role, mustChangePassword: Boolean(u.must_change_password),
      temporaryPassword: u.must_change_password ? u.temp_password || null : null, locked: Boolean(u.locked_until && Number(u.locked_until) > Date.now()),
      createdAt: u.created_at, lastSeen: u.last_seen || null, derivaWave: waves.has(u.username) ? waves.get(u.username) : null })) });
  }
  if (!validCsrf(request, session)) return json({ ok: false, error: 'invalid_csrf' }, { status: 403 });
  let input;
  try { input = await readJson(request); } catch { return json({ ok: false, error: 'invalid_request' }, { status: 400 }); }
  const username = String(input.username || '').trim(), normalized = normaliseUsername(username);
  if (!USERNAME.test(username)) return json({ ok: false, error: 'Nombre de usuario no válido (3-32 letras, números, punto, guion o guion bajo).' }, { status: 400 });
  const chosen = typeof input.password === 'string' ? input.password.trim() : '';
  if (chosen && (chosen.length < 8 || chosen.length > 128)) return json({ ok: false, error: 'La contraseña debe tener entre 8 y 128 caracteres.' }, { status: 400 });
  const existing = await db.prepare('SELECT id, role FROM users WHERE username_normalized = ?').bind(normalized).first();
  const password = chosen || temporaryPassword(), salt = newPasswordSalt(), now = Date.now();
  let hash;
  try { hash = await hashPassword(password, salt, env.AUTH_PEPPER); } catch { return json({ ok: false, error: 'authentication_unavailable' }, { status: 503 }); }
  if (input.action === 'create') {
    if (existing) return json({ ok: false, error: 'Ya existe una cuenta con ese nombre.' }, { status: 409 });
    const id = crypto.randomUUID();
    await db.batch([
      db.prepare(`INSERT INTO users (id, username, username_normalized, password_salt, password_hash, role, must_change_password, failed_attempts, locked_until, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'operator', 1, 0, NULL, ?, ?)`).bind(id, username, normalized, salt, hash, now, now),
      db.prepare('INSERT OR REPLACE INTO admin_temp_passwords (user_id, password, created_at) VALUES (?, ?, ?)').bind(id, password, now),
    ]);
    return json({ ok: true, username, temporaryPassword: password }, { status: 201 });
  }
  if (input.action === 'reset') {
    if (!existing) return json({ ok: false, error: 'No existe esa cuenta.' }, { status: 404 });
    if (existing.id === session.user.id) return json({ ok: false, error: 'Tu propia contraseña se cambia desde el login.' }, { status: 400 });
    await db.batch([
      db.prepare('UPDATE users SET password_salt = ?, password_hash = ?, must_change_password = 1, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').bind(salt, hash, now, existing.id),
      db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(existing.id),
      db.prepare('INSERT OR REPLACE INTO admin_temp_passwords (user_id, password, created_at) VALUES (?, ?, ?)').bind(existing.id, password, now),
    ]);
    return json({ ok: true, username, temporaryPassword: password });
  }
  return json({ ok: false, error: 'invalid_action' }, { status: 400 });
}
