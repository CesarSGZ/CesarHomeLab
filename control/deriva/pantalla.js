// The whole screen and the Escape key, for the three games. In fullscreen the browser keeps Escape for itself unless the page asks for it (Keyboard Lock:
// Chrome and Edge; holding it down still leaves, and that nobody can take away). Brave has it switched off by its shields, and Firefox and Safari do not have it.
// There, what works is the browser's own fullscreen (F11): Escape belongs to the page, and the game only has to fill the window.
export const canKeep = () => typeof navigator.keyboard?.lock === 'function';
export const keep = () => { try { navigator.keyboard?.lock?.(['Escape'])?.catch(() => {}); } catch {} };
export const drop = () => { try { navigator.keyboard?.unlock?.(); } catch {} };
export const byBrowser = () => !document.fullscreenElement && matchMedia('(display-mode: fullscreen)').matches;
// F11 pressed (or left): f(true) when the browser itself fills the screen. What the page asked for does not count. Returns how to stop listening.
export function onBrowser(f) { const q = matchMedia('(display-mode: fullscreen)'); let was = byBrowser(); const see = () => setTimeout(() => { const now = byBrowser(); if (now !== was) { was = now; f(now); } }, 60); q.addEventListener('change', see); return () => q.removeEventListener('change', see); }
// Said once per visit, where Escape cannot be kept: how to have it.
let told = false;
export function tellEscape(box) {
  if (told || canKeep() || matchMedia('(pointer: coarse)').matches) return; told = true; const brave = Boolean(navigator.brave), c = document.createElement('div'); c.setAttribute('role', 'status');
  c.style.cssText = 'position:absolute;z-index:9999;left:50%;top:18px;transform:translateX(-50%);width:min(520px,calc(100% - 32px));padding:14px 16px;border-radius:12px;background:rgba(10,14,28,.96);border:1px solid rgba(160,180,255,.35);color:#e8edff;font:14px/1.45 B612,system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.5);pointer-events:auto;text-align:left';
  c.innerHTML = `<b style="display:block;font-size:15px;margin-bottom:4px">${brave ? 'Brave' : 'Tu navegador'} usa Esc para salir de la pantalla completa</b>${brave ? 'Para que Esc sea solo del juego: pulsa el león, junto a la dirección, y apaga los escudos en esta página. Solo hace falta una vez.<br>Otra forma: ' : 'Para que Esc sea solo del juego: '}sal de la pantalla completa y pulsa <b>F11</b>. Para salir, F11 otra vez.<div style="margin-top:10px;text-align:right"><button type="button" style="min-height:36px;padding:6px 16px;border:0;border-radius:8px;background:#dfe6ff;color:#10162c;font:inherit;font-weight:700;cursor:pointer">Entendido</button></div>`;
  for (const k of ['pointerdown', 'mousedown', 'click']) c.addEventListener(k, e => e.stopPropagation()); c.querySelector('button').addEventListener('click', () => c.remove()); box.append(c); setTimeout(() => c.remove(), 25000);
}
