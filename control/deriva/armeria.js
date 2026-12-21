// DERIVA: the armoury. Your rifle in pieces (M.RIFLE_PARTS): a 3D model built from the four parts you have on (the panel shows it turning,
// and the first-person view holds the same one), and the panel to swap them. The numbers live in the model (M.rifle), not here.
//   rifleModel(build, opts)  a THREE.Group: receiver, then the barrel, the magazine, the sight and the ammo's glow, each part its own shape
//   rifleHtml(g)             the «Tu rifle» block of the Equipo panel: the turning model, what it does, and the four slots
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GEO = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 12), TORUS = new THREE.TorusGeometry(1, 0.22, 6, 16);
const matCache = new Map();
const mat = (color, lit = false) => { const k = `${color}|${lit}`; if (!matCache.has(k)) matCache.set(k, lit ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color, flatShading: true })); return matCache.get(k); };
// What each kind of ammunition glows with.
export const AMMO_GLOW = Object.freeze({ estandar: 0x63fff4, explosiva: 0xff8a3a, perforante: 0xd8e8ff, criogenica: 0x9fe8ff, incendiaria: 0xff5a1a, fragmentacion: 0xffe066 });

// The rifle points along +z (muzzle forward), 1 unit ≈ 1 metre. `opts.bevel` gives the first-person view its rounded block; `opts.bare`
// leaves out the receiver and the parts of series (the first-person gun is the receiver: it only wears what you changed).
export function rifleModel(build = M.RIFLE_DEFAULT, opts = {}) {
  const g = new THREE.Group(), parts = {}, geo = opts.bevel || GEO, steel = 0x6a7a8e, dark = 0x2a323e, bone = 0xb8c2c6, glow = AMMO_GLOW[build.m] || AMMO_GLOW.estandar;
  const block = (par, x, y, z, w, h, d, color, lit = false) => { const m = new THREE.Mesh(geo, mat(color, lit)); m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = !lit; par.add(m); return m; };
  const tube = (par, x, y, z, r, L, color, lit = false) => { const m = new THREE.Mesh(CYL, mat(color, lit)); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.scale.set(r, L, r); par.add(m); return m; };
  // The receiver: always the same body, so you recognise it whatever you put on it.
  const bare = Boolean(opts.bare), skip = sl => bare && build[sl] === M.RIFLE_DEFAULT[sl];
  if (!bare) {
  block(g, 0, 0, 0, 0.135, 0.15, 0.58, dark); block(g, 0, 0.042, 0.02, 0.15, 0.08, 0.36, steel);
  block(g, 0, -0.091, -0.21, 0.16, 0.104, 0.2, dark); const grip = block(g, 0, -0.17, -0.08, 0.08, 0.2, 0.1, dark); grip.rotation.x = 0.3;
  for (const s of [-1, 1]) { block(g, s * 0.073, 0.014, 0.087, 0.018, 0.104, 0.222, bone); block(g, s * 0.083, 0.024, 0.083, 0.005, 0.018, 0.125, glow, true); }
  block(g, 0, 0.058, 0.212, 0.076, 0.012, 0.01, glow, true);
  }
  // Barrel.
  const B = parts.barrel = new THREE.Group(); B.position.z = 0.29; if (!skip('b')) g.add(B);
  if (build.b === 'largo') { tube(B, 0, 0.02, 0.3, 0.032, 0.6, steel); block(B, 0, 0.02, 0.05, 0.1, 0.09, 0.14, dark); for (let i = 0; i < 4; i++) block(B, 0, 0.055, 0.14 + i * 0.1, 0.03, 0.014, 0.05, dark); block(B, 0, 0.02, 0.61, 0.06, 0.06, 0.05, dark); }
  else if (build.b === 'corto') { tube(B, 0, 0.02, 0.09, 0.04, 0.18, steel); block(B, 0, 0.02, 0.2, 0.09, 0.09, 0.06, dark); for (const s of [-1, 1]) block(B, s * 0.05, 0.02, 0.2, 0.012, 0.05, 0.03, glow, true); }
  else if (build.b === 'doble') { for (const s of [-1, 1]) tube(B, s * 0.036, 0.02, 0.2, 0.027, 0.4, steel); block(B, 0, 0.02, 0.06, 0.13, 0.08, 0.1, dark); block(B, 0, 0.02, 0.36, 0.12, 0.05, 0.03, dark); }
  else if (build.b === 'gauss') { block(B, 0, 0.02, 0.24, 0.05, 0.05, 0.48, dark); for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(TORUS, mat(glow, true)); r.scale.setScalar(0.055); r.position.set(0, 0.02, 0.06 + i * 0.1); B.add(r); (parts.coils ||= []).push(r); } for (const s of [-1, 1]) block(B, s * 0.045, 0.02, 0.24, 0.012, 0.08, 0.46, steel); }
  else { tube(B, 0, 0.02, 0.19, 0.035, 0.38, steel); block(B, 0, 0.02, 0.38, 0.07, 0.07, 0.04, dark); }
  parts.muzzle = block(B, 0, 0.02, build.b === 'largo' ? 0.66 : build.b === 'corto' ? 0.25 : build.b === 'gauss' ? 0.5 : 0.41, 0.035, 0.035, 0.01, glow, true);
  // Magazine (under the receiver, in front of the grip).
  const C = new THREE.Group(); C.position.set(0, -0.12, 0.08); if (!skip('c')) g.add(C);
  if (build.c === 'tambor') { const d = new THREE.Mesh(CYL, mat(steel)); d.rotation.z = Math.PI / 2; d.scale.set(0.11, 0.09, 0.11); C.add(d); block(C, 0, 0, 0, 0.1, 0.03, 0.03, glow, true); }
  else if (build.c === 'estabilizador') { block(C, 0, -0.02, 0, 0.07, 0.16, 0.09, dark); const st = block(g, 0, -0.02, -0.42, 0.09, 0.14, 0.22, steel); st.rotation.x = -0.1; block(g, 0, -0.04, -0.54, 0.1, 0.2, 0.05, dark); }
  else if (build.c === 'condensador') { block(C, 0, -0.02, 0, 0.08, 0.15, 0.1, dark); for (let i = 0; i < 3; i++) block(C, 0.045, -0.06 + i * 0.05, 0, 0.012, 0.03, 0.08, glow, true); parts.cap = tube(g, 0, 0.12, -0.05, 0.03, 0.22, glow, true); }
  else if (build.c === 'refrigerado') { block(C, 0, -0.02, 0, 0.07, 0.15, 0.09, dark); for (const s of [-1, 1]) tube(g, s * 0.085, 0.0, 0.18, 0.015, 0.4, 0x5ab0ff, true); }
  else { const m = block(C, 0, -0.03, 0, 0.065, 0.17, 0.09, dark); m.rotation.x = 0.15; }
  // Sight.
  const S = new THREE.Group(); S.position.set(0, 0.1, 0.02); if (!skip('s')) g.add(S);
  if (build.s === 'holo') { block(S, 0, 0.02, 0, 0.08, 0.03, 0.12, dark); for (const s of [-1, 1]) block(S, s * 0.04, 0.07, 0.04, 0.008, 0.07, 0.008, steel); const q = new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.35, depthWrite: false })); q.position.set(0, 0.07, 0.04); q.scale.set(0.07, 0.06, 0.004); S.add(q); parts.holo = q; }
  else if (build.s === 'telescopica') { tube(S, 0, 0.06, 0.02, 0.03, 0.3, dark); tube(S, 0, 0.06, 0.18, 0.038, 0.04, steel); tube(S, 0, 0.06, -0.14, 0.036, 0.04, steel); block(S, 0, 0.02, 0.02, 0.03, 0.04, 0.06, steel); block(S, 0, 0.06, 0.2, 0.05, 0.05, 0.004, glow, true); }
  else if (build.s === 'termica') { block(S, 0, 0.05, 0, 0.09, 0.08, 0.16, dark); block(S, 0, 0.05, 0.085, 0.07, 0.06, 0.006, 0xff7a3a, true); parts.eye = block(S, 0, 0.05, -0.085, 0.05, 0.04, 0.006, 0xff7a3a, true); }
  else if (build.s === 'tactica') { block(S, 0, 0.04, 0, 0.08, 0.05, 0.14, dark); tube(S, 0.055, 0.05, 0.02, 0.016, 0.12, steel); block(S, 0.055, 0.05, 0.085, 0.012, 0.012, 0.004, 0xff3a3a, true); parts.laser = block(g, 0.055, 0.15, 0.9, 0.004, 0.004, 1.6, 0xff3a3a, true); parts.laser.material = new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.35, depthWrite: false }); }
  else { block(S, 0, 0.02, -0.06, 0.02, 0.04, 0.02, steel); block(S, 0, 0.02, 0.16, 0.012, 0.04, 0.012, steel); }
  // Ammo: a glowing strip along the receiver in its colour, and for some a mark of their own.
  if (!skip('m')) block(g, 0, -0.01, 0.0, 0.14, 0.012, 0.3, glow, true);
  if (build.m === 'explosiva') block(g, 0, 0.09, -0.2, 0.05, 0.05, 0.05, glow, true);
  if (build.m === 'criogenica') for (const s of [-1, 1]) tube(g, s * 0.09, 0.03, -0.05, 0.018, 0.16, glow, true);
  if (build.m === 'incendiaria') { const t = tube(g, 0, -0.05, 0.33, 0.02, 0.12, glow, true); t.rotation.x = Math.PI / 2 + 0.3; }
  if (build.m === 'fragmentacion') for (let i = 0; i < 3; i++) block(g, -0.06 + i * 0.06, 0.095, -0.12, 0.03, 0.03, 0.03, glow, true);
  g.userData.parts = parts; return g;
}
export function animateRifle(g, t) {
  const p = g.userData.parts || {}; if (p.coils) p.coils.forEach((c, i) => { c.scale.setScalar(0.055 * (1 + 0.25 * Math.max(0, Math.sin(t * 6 - i)))); });
  if (p.cap) p.cap.scale.y = 0.22 * (0.8 + 0.2 * Math.sin(t * 4)); if (p.holo) p.holo.material.opacity = 0.25 + 0.15 * Math.sin(t * 3); if (p.eye) p.eye.visible = Math.sin(t * 2) > -0.7;
}

const pct = k => `${k >= 1 ? '+' : '−'}${Math.round(Math.abs(k - 1) * 100)} %`;
// The lines that say what the rifle does now (or would do with `build`).
export function rifleLines(save, build = null) {
  const s = build ? { ...save, rifle: { ...(save.rifle || {}), on: build } } : save, r = M.rifle(s), P = M.rifleParts(s), out = [];
  out.push(['Daño por bala', P.dmg === 1 ? 'normal' : pct(P.dmg)], ['Cadencia', P.rate === 1 ? 'normal' : pct(P.rate)], ['Precisión', P.spread === 1 ? 'normal' : pct(1 / P.spread)], ['Alcance', P.range ? `${P.range > 0 ? '+' : '−'}${Math.abs(P.range)} casillas` : 'normal']);
  const extra = []; if (P.twin) extra.push('doble bala'); if (r.splashK) extra.push(`explota (${r.splash.toFixed(1)} casillas)`); if (r.pierce) extra.push(`atraviesa ${r.pierce}`); if (P.chill) extra.push('congela'); if (P.burn) extra.push('quema'); if (P.frag) extra.push('esquirlas al matar'); if (P.sees) extra.push('ve lo invisible'); if (P.crit) extra.push(`${Math.round(P.crit * 100)} % críticos ×${P.critK}`); if (r.chargeEvery) extra.push(`cargado cada ${r.chargeEvery}`);
  out.push(['Además', extra.join(', ') || 'nada']); out.push(['Valor', `×${M.rifleK(s).toFixed(2)} frente a una multitud`]);
  return out;
}
export function rifleHtml(g) {
  const s = g.save, on = M.rifleBuild(s), pick = g.rifleView || null, view = pick ? { ...on, [pick.slot]: pick.id } : on, fmt = g.fmt, n = s.wave + 1;
  const lines = rifleLines(s, view), now = rifleLines(s);
  const slot = ([sl, name]) => `<div class="dv-rslot"><h5>${esc(name)}</h5><div class="dv-rparts">${Object.entries(M.RIFLE_PARTS[sl]).map(([id, p]) => {
    const owned = M.partOwned(s, sl, id), open = M.partOpen(s, sl, id), cur = on[sl] === id, look = view[sl] === id, cost = M.partCost(s, sl, id);
    return `<button type="button" class="dv-rpart ${cur ? 'on' : ''} ${look && !cur ? 'look' : ''} ${owned ? '' : open ? 'buy' : 'locked'}" data-act="rpart" data-arg="${sl}:${id}" ${open || owned ? '' : 'disabled'} title="${esc(p.text)}"><b>${esc(p.name)}</b><small>${cur ? 'Puesto' : owned ? 'Tuya' : open ? `${fmt(cost)} chatarra` : `Oleada ${p.wave}`}</small></button>`; }).join('')}</div></div>`;
  const pv = `rifle:${view.b},${view.m},${view.s},${view.c}`, part = pick && M.RIFLE_PARTS[pick.slot][pick.id], cost = pick ? M.partCost(s, pick.slot, pick.id) : 0, owned = pick && M.partOwned(s, pick.slot, pick.id);
  return `<div class="dv-armeria"><h4>Tu rifle</h4><div class="dv-rtop"><div class="dv-rview" data-portrait="panel" data-pv="${pv}"></div>
    <dl class="dv-rstats">${lines.map(([k, v], i) => `<dt>${k}</dt><dd class="${v !== now[i][1] ? 'chg' : ''}">${esc(v)}</dd>`).join('')}</dl></div>
    ${pick ? `<div class="dv-rpick"><p><b>${esc(part.name)}</b>: ${esc(part.text)}</p><div class="dv-actions">${owned ? `<button type="button" class="dv-btn small primary" data-act="rwear" data-arg="${pick.slot}:${pick.id}" ${g.phase === 'wave' ? 'disabled' : ''}>Ponérsela</button>` : `<button type="button" class="dv-btn small primary" data-act="rbuy" data-arg="${pick.slot}:${pick.id}" ${s.scrap >= cost && g.phase !== 'wave' ? '' : 'disabled'}>Comprar y poner · ${fmt(cost)}</button>`}<button type="button" class="dv-btn small" data-act="rpart" data-arg="">Volver a la mía</button></div></div>` : `<p class="dv-meta">Toca una pieza para verla puesta en el modelo antes de decidir. Se cambian entre oleadas, gratis una vez compradas.${n < 10 ? ' Las primeras piezas se abren en la oleada 10.' : ''}</p>`}
    ${M.RIFLE_SLOTS.map(slot).join('')}</div>`;
}
