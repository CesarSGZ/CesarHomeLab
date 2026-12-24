// PDF: Stirling PDF, which runs on ServerCesar, inside Mission Control. Documents go straight from this device to that PC over
// Tailscale; Cloudflare only keeps the address. It is not loaded until the section is opened.
(() => {
  const API = '/control/api/pdf', app = document.getElementById('pdf-app');
  let csrf = '', url = null, state = '';
  const note = (title, text, extra = '') => { app.innerHTML = `<div class="pdf-note"><svg class="mc-i" aria-hidden="true"><use href="#i-pdf"/></svg><h3>${title}</h3><p>${text}</p>${extra}</div>`; };
  const visible = () => document.getElementById('pdf').classList.contains('active');

  async function open() {
    if (state === 'busy' || state === 'open') return;
    state = 'busy'; note('Conectando con ServerCesar…', 'Si el navegador pregunta por la red local, dale a Permitir. Solo lo pide una vez.');
    try {
      if (!url) url = (await (await fetch(API, { credentials: 'same-origin' })).json()).url;
      if (!url) { state = ''; return setup(); }
      document.getElementById('pdf-apart').href = url; document.getElementById('pdf-apart').hidden = false;
      // The browser asks before a public page may reach a private address: time enough to answer it.
      await fetch(url + '/api/v1/info/status', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(30_000) });
      app.innerHTML = `<iframe title="Herramientas PDF" src="${url}/" allow="fullscreen; clipboard-read; clipboard-write; local-network-access"></iframe>`;
      state = 'open';
    } catch {
      state = '';
      note('No llego a ServerCesar', 'Activa Tailscale en este dispositivo y comprueba en Servers que el PC está encendido. Si bloqueaste el permiso de red local, usa «Abrir en otra pestaña».', '<button type="button" class="module-action" data-pdf="retry">Reintentar</button>');
    }
  }
  function setup() {
    note('Falta la dirección', 'Pega la dirección de Tailscale donde responde Stirling PDF. Se guarda en privado.', '<form><input name="url" type="url" required placeholder="https://equipo.red.ts.net" aria-label="Dirección"><button type="submit" class="module-action">Guardar</button></form>');
  }
  app.addEventListener('click', event => { if (event.target.closest('[data-pdf=retry]')) open(); });
  app.addEventListener('submit', async event => {
    event.preventDefault();
    const response = await fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify({ url: new FormData(event.target).get('url') }) }).catch(() => null);
    if (response?.ok) { url = (await response.json()).url; open(); } else note('No se ha guardado', 'La dirección tiene que empezar por https:// y acabar en .ts.net.', '<button type="button" class="module-action" data-pdf="retry">Volver</button>');
  });
  addEventListener('homelab:view', event => { if (event.detail === 'pdf' && csrf) open(); });
  window.PdfTools = { initialise(token) { csrf = token; if (visible()) open(); } };
})();
