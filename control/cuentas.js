// Cuentas: the owner creates guest accounts (game only) and sets or resets passwords.
// A temporary password stays visible here until the person changes it; after that only its hash exists.
(() => {
  let csrf = '', root = null, users = [], error = '', notice = '', busy = false, editing = null;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = ms => (ms ? new Date(Number(ms)).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
  async function api(body) {
    const response = await fetch('/control/api/admin/users', { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
      headers: body ? { 'content-type': 'application/json', 'x-csrf-token': csrf } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'No se pudo completar.');
    return data;
  }
  async function refresh() { try { users = (await api()).users; error = ''; } catch (e) { error = e.message; } paint(); }
  async function act(action, username, password = '') {
    if (busy) return;
    busy = true; error = ''; notice = '';
    try { const r = await api({ action, username, password }); notice = `${r.username}: contraseña temporal ${r.temporaryPassword}`; editing = null; await refresh(); }
    catch (e) { error = e.message; paint(); }
    finally { busy = false; }
  }
  function paint() {
    root.innerHTML = `<div class="view-heading simple-heading"><div><h1>Quién entra</h1></div>
      <p>Las cuentas de invitado solo ven el juego. Puedes poner tú la contraseña o dejar que se genere una. Verás la contraseña temporal aquí hasta que la persona la cambie al entrar; la que elija después solo se guarda cifrada, así que nadie puede leerla.</p></div>
      <form class="cuentas-new" data-new><label>Nueva cuenta de invitado <input name="username" autocomplete="off" placeholder="Nombre de usuario" maxlength="32" required></label>
        <label>Contraseña (opcional) <input name="password" autocomplete="new-password" placeholder="Vacío = se genera sola" maxlength="128"></label><button type="submit">Crear cuenta</button></form>
      ${notice ? `<p class="cuentas-ok">${esc(notice)}</p>` : ''}${error ? `<p class="cuentas-error">${esc(error)}</p>` : ''}
      <div class="cuentas-list">${users.map(u => `<div class="cuentas-row"><i class="cuentas-av" aria-hidden="true">${esc(u.username.slice(0, 1).toUpperCase())}</i><div><b>${esc(u.username)}</b><small>${u.role === 'owner' ? 'Propietario · acceso total' : 'Invitado · solo el juego'}${u.locked ? ' · bloqueada 15 min por fallos' : ''}</small></div>
        <div class="cuentas-pass">${u.temporaryPassword ? `<small>Contraseña temporal</small><code>${esc(u.temporaryPassword)}</code><button type="button" data-copy="${esc(u.temporaryPassword)}">Copiar</button>`
          : `<small>${u.role === 'owner' ? 'Tu contraseña' : u.mustChangePassword ? 'Pendiente de cambio' : 'Contraseña elegida por la persona (cifrada)'}</small>`}</div>
        <span>Última vez: ${day(u.lastSeen)}<br>DERIVA: ${u.derivaWave == null ? '—' : `oleada ${u.derivaWave}`}</span>
        ${u.role === 'owner' ? '<span></span>' : editing === u.username
          ? `<form class="cuentas-set" data-set="${esc(u.username)}"><input name="password" autocomplete="new-password" placeholder="Nueva (vacío = generar)" maxlength="128"><button type="submit">Guardar</button><button type="button" data-cancel>✕</button></form>`
          : `<button type="button" data-edit="${esc(u.username)}">Cambiar contraseña</button>`}</div>`).join('')}</div>`;
    root.querySelector('[data-new]').onsubmit = e => { e.preventDefault(); act('create', e.target.elements.username.value.trim(), e.target.elements.password.value); };
    root.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => { editing = b.dataset.edit; paint(); }; });
    root.querySelectorAll('[data-set]').forEach(f => { f.onsubmit = e => { e.preventDefault(); act('reset', f.dataset.set, f.elements.password.value); }; });
    root.querySelector('[data-cancel]')?.addEventListener('click', () => { editing = null; paint(); });
    root.querySelectorAll('[data-copy]').forEach(b => { b.onclick = () => navigator.clipboard?.writeText(b.dataset.copy); });
  }
  window.CuentasAdmin = { initialise(token) { csrf = token; root = document.getElementById('cuentas-app'); if (root) refresh(); } };
})();
