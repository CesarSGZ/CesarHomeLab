// DERIVA: the Strange Merchant on the station (his deals and rules: ../deriva-merchant.js).
//   Trader       he comes out of a hole in the air near the reactor, opens his shop and stays until the next wave starts; and the box he leaves,
//                that shakes more and more as its day comes.
//   dealHtml     his counter: three deals, one or none.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { icon } from './icons.js';
import { th } from './thumbs.js';

const AMBER = 0xffb35a, CY = 0x55f0ff, hex = c => `#${c.toString(16).padStart(6, '0')}`, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const HELLO = ['Tengo prisa y no tengo sitio. Elige.', 'No cojo chatarra. Cojo otras cosas.', 'Estuve en la LÁZARO antes que tú. Y después.', 'Lo que se compra aquí no se devuelve. Casi nunca.', 'No mires la mochila. Le molesta.', 'La última vez había más gente en esta sala.'];

// A tall thing under a cloak: a mask with one lamp for an eye, four arms and a load twice its size.
export function trader() {
  const g = new THREE.Group(), p = {}, b = p.body = V.pivot(g, 0, 0, 0), cloth = 0x3a2c44, dark = 0x1d1726, rag = 0x7a3a34;
  V.shape(b, V.geom('CylinderGeometry', 0.2, 0.44, 1.1, 7), 1, 0, 0.6, 0, cloth); V.shape(b, V.geom('CylinderGeometry', 0.44, 0.5, 0.12, 7), 1, 0, 0.1, 0, rag); V.shape(b, V.geom('CylinderGeometry', 0.27, 0.34, 0.2, 7), 1, 0, 1.12, 0, rag);
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4, m = V.box(b, 0.14, 0.32, 0.03, Math.sin(a) * 0.43, 0.24, Math.cos(a) * 0.43, i % 2 ? 0x54405f : dark); m.rotation.y = a; }
  const h = p.head = V.pivot(b, 0, 1.24, 0.06); V.shape(h, V.geom('ConeGeometry', 0.27, 0.62, 7), 1, 0, 0.3, -0.05, cloth).rotation.x = -0.22; V.box(h, 0.27, 0.34, 0.08, 0, 0.12, 0.15, 0xd8cdb8); V.box(h, 0.03, 0.34, 0.09, 0.07, 0.12, 0.152, 0x8a7d6a); V.box(h, 0.16, 0.025, 0.02, -0.02, 0.0, 0.2, dark);
  p.eye = V.shape(h, V.geom('IcosahedronGeometry', 0.065, 0), 1, -0.05, 0.16, 0.2, AMBER, AMBER);
  p.arms = [[-0.27, 0.98, 1], [0.27, 0.98, 1], [-0.31, 0.7, 0.8], [0.31, 0.7, 0.8]].map(([x, y, s], i) => { const a = V.pivot(b, x, y, 0.08); V.box(a, 0.08 * s, 0.08 * s, 0.42 * s, 0, 0, 0.2 * s, i < 2 ? cloth : dark); V.box(a, 0.11 * s, 0.05, 0.13 * s, 0, 0, 0.45 * s, 0xb9a88c); return a; });
  const pack = p.pack = V.pivot(b, 0, 0.55, -0.42); V.box(pack, 0.86, 1.1, 0.5, 0, 0.42, -0.06, 0x5b4632); V.box(pack, 0.94, 0.1, 0.56, 0, 0.98, -0.06, 0x3a2c20); V.box(pack, 0.7, 0.34, 0.42, 0.05, 1.18, -0.06, 0x2f4a52); V.box(pack, 0.4, 0.3, 0.34, -0.12, 1.5, -0.06, rag);
  for (const [x, y, c] of [[-0.3, 0.6, CY], [0.02, 0.26, 0xff6fd8], [0.3, 0.7, 0xb8ff60]]) { V.box(pack, 0.17, 0.2, 0.05, x, y, 0.21 * -1 - 0.12, c, c); }
  const pole = p.pole = V.pivot(pack, 0.52, 1.1, 0.1); V.box(pole, 0.05, 1, 0.05, 0, 0.35, 0, dark); V.box(pole, 0.05, 0.05, 0.6, 0, 0.84, 0.28, dark); p.lamp = V.pivot(pole, 0, 0.82, 0.55); V.box(p.lamp, 0.02, 0.16, 0.02, 0, -0.08, 0, dark); V.box(p.lamp, 0.2, 0.05, 0.2, 0, -0.17, 0, 0x3a2c20); V.shape(p.lamp, V.geom('IcosahedronGeometry', 0.12, 0), 1, 0, -0.29, 0, 0xffd27a, 0xffb35a); V.box(p.lamp, 0.2, 0.05, 0.2, 0, -0.42, 0, 0x3a2c20);
  g.userData.parts = p; return g;
}
export function animateTrader(g, t, talk = 0) {
  const p = g.userData.parts; p.body.position.y = Math.abs(Math.sin(t * 1.1)) * 0.03; p.body.rotation.z = Math.sin(t * 0.8) * 0.03; p.head.rotation.set(0.1 + Math.sin(t * 0.7) * 0.08, Math.sin(t * 0.43) * 0.5, Math.sin(t * 0.9) * 0.16); p.lamp.rotation.set(Math.sin(t * 1.7) * 0.16, 0, Math.cos(t * 1.3) * 0.16); p.pack.rotation.z = Math.sin(t * 5.3) * (Math.sin(t * 0.6) > 0.8 ? 0.05 : 0.008);
  p.arms.forEach((a, i) => { a.rotation.x = -0.25 + (i < 2 ? -0.35 : 0.25) + Math.sin(t * (1.3 + i * 0.37) + i * 2) * (0.16 + 0.3 * talk); a.rotation.y = (i % 2 ? -1 : 1) * (0.28 + Math.sin(t * 0.9 + i) * 0.16); }); p.eye.scale.setScalar(Math.sin(t * 2.3) > 0.985 ? 0.15 : 1);
}
export function crate() {
  const g = new THREE.Group(), b = V.pivot(g, 0, 0, 0); V.box(b, 0.6, 0.5, 0.6, 0, 0.27, 0, 0x5b4632); for (const s of [-1, 1]) { V.box(b, 0.66, 0.08, 0.08, 0, 0.08, 0.29 * s, 0x2b2230); V.box(b, 0.66, 0.08, 0.08, 0, 0.46, 0.29 * s, 0x2b2230); V.box(b, 0.08, 0.5, 0.64, 0.29 * s, 0.27, 0, 0x2b2230); }
  const l = V.pivot(b, 0, 0.54, -0.3); V.box(l, 0.64, 0.08, 0.64, 0, 0.03, 0.3, 0x3a2c44); V.box(b, 0.12, 0.14, 0.04, 0, 0.4, 0.33, AMBER, AMBER); V.box(b, 0.5, 0.015, 0.02, 0, 0.53, 0.31, CY, CY); g.userData.parts = { body: b, lid: l }; return g;
}

export class Trader {
  constructor(g) { this.g = g; this.box = null; this.fig = null; this.t = 0; }
  clear() { this.leave(true); this.dropBox(); }
  // A free tile by the reactor, on the side the player looks at.
  spot(x, z) { const g = this.g, t = M.freeTileNear?.(g.saveLike(null), x, z); return t && Math.hypot(t.x, t.z) < 12 ? { x: t.x, z: t.z } : { x, z }; }
  dropBox() { if (!this.box) return; this.g.scene.remove(this.box); this.box = null; }
  // What the save says about him, on the station: the box, the silence and the shadow.
  sync() {
    const g = this.g, t = g.save.trader; g.sound.silence?.(!g.mission && M.traderHush(g.save)); this.shade();
    if (t?.box > 0 && !g.mission) { if (!this.box) { const p = this.spot(-2, 3); this.box = V.bake(crate()); this.box.position.set(p.x, 0, p.z); g.scene.add(this.box); } } else this.dropBox();
  }
  shade() { const sold = Boolean(this.g.save.trader?.shadow), m = this.g.player?.mesh; if (!m || m.userData.noShade === sold) return; m.userData.noShade = sold; m.traverse(o => { if (o.isMesh) o.castShadow = !sold; }); }
  arrive() {
    if (this.fig) return; const g = this.g, p = this.spot(2, 4); this.fig = V.bake(trader()); this.fig.position.set(p.x, 0, p.z); this.fig.scale.setScalar(0.01); this.t = 0; this.going = 0; g.scene.add(this.fig); W.shockwave(g, p.x, p.z, { color: AMBER, radius: 4, secs: 0.8, tilt: false }); g.ringFx(p.x, 1, p.z, 0x1a1020, 2.2, 0.9); g.burst(p.x, 1, p.z, AMBER, 34, 3); g.autoFocus?.(p.x, p.z, 2.4);
    [196, 233, 185, 147].forEach((f, i) => g.after(i * 0.24, () => g.sound.blip?.(f, 0.5, 0.05, 'triangle', 0.97)));
  }
  leave(now = false) { if (!this.fig) return; if (!now) { const { x, z } = this.fig.position; this.g.burst(x, 0.8, z, AMBER, 26, 3); this.g.ringFx(x, 0.8, z, AMBER, 1.8, 0.5); this.g.sound.blip?.(320, 0.4, 0.04, 'triangle', 0.4); this.going = 0.45; return; } this.g.scene.remove(this.fig); this.fig = null; this.going = 0; }
  waveStart() { this.leave(); this.sync(); }
  // A wave won: what was pending with him.
  won(n) {
    const g = this.g, r = M.traderWon(g.save, n); if (r.boss) { g.after(2.4, () => { g.sound.stinger?.('victory'); g.toast(`${M.ENEMIES[r.boss].name}, vencido otra vez. El Mercader cumple: +${g.fmt(r.scrap)} de chatarra.`); }); }
    if (r.box) this.unbox(r.box); this.sync(); return r;
  }
  unbox(b) {
    const g = this.g, at = this.box ? this.box.position.clone() : new THREE.Vector3(-2, 0, 3), name = b.pet && M.petName(b.pet), sub = b.kind === 'pet' ? `${name}, un ${M.ENEMIES[b.pet.t].name} brillante. Está en tu corral, nivel ${b.pet.l}.` : `+${g.fmt(b.v)} de ${b.kind === 'scrap' ? 'chatarra' : 'esquirlas'}.`, c = b.kind === 'pet' ? 0xffdf70 : b.kind === 'scrap' ? 0xf2c14e : 0xff6fd8;
    g.after(1.8, () => { g.autoFocus?.(at.x, at.z, 2.4); g.explosionFx(at.x, at.z, 1.6, c, 1); g.burst(at.x, 0.7, at.z, c, 60, 6); W.shockwave(g, at.x, at.z, { color: c, radius: 5, secs: 0.8, tilt: false }); g.debris(at.x, 0.4, at.z, 0x5b4632, 16, 5); g.sound.stinger?.('victory'); g.cinematic({ eyebrow: 'LA CAJA SE HA ABIERTO', title: b.kind === 'pet' ? name.toUpperCase() : b.kind === 'scrap' ? 'CHATARRA' : 'ESQUIRLAS', sub, kind: 'win hito', secs: 3.4 }); g.tamer.sync(); });
    g.unlock('mercader_caja');
  }
  // One of the three deals, closed: told, drawn and put on what is already standing.
  close(r) {
    const g = this.g, d = M.DEALS[r.id], c = d.color, list = g.structures; let msg = '';
    const lvl = (st, k) => { const f = st.hp / st.maxHp; st.lvl = Math.max(1, st.lvl + k); const s = M.structureStats(st.type, st.lvl, g.save.research, g.save, st.fu); st.maxHp = s.hp; st.hp = s.hp * f; V.setLevel(st.mesh, st.lvl); };
    if (r.id === 'shuffle') { const top = list[r.from]; if (top) { lvl(top, g.save.structures[r.from].lvl - top.lvl); g.burst(top.x, 1, top.z, 0xff5a4a, 30, 4); g.floatText(`−${M.SHUFFLE_TAKE} niveles`, top.x, 2, top.z, 'say'); } let i = 0; for (const [k, n] of r.to) { const st = list[k]; if (!st) continue; lvl(st, n); g.after(0.35 + 0.16 * i++, () => { g.turretLevelFx(st); g.floatText(`+${n}`, st.x, 2, st.z, 'shard'); g.sound.blip?.(420 + i * 40, 0.12, 0.05, 'triangle', 1.3); }); } msg = `Barajado: ${r.to.size} torretas más fuertes y una enfadada.`; }
    else if (r.id === 'boss') msg = `${M.ENEMIES[r.type].name} vendrá en la oleada ${g.save.wave + 1}. Prepárate antes de empezar.`;
    else if (r.id === 'hush') msg = `+${g.fmt(r.shards)} esquirlas. Se ha llevado la música hasta la oleada ${g.save.trader.hush}.`;
    else if (r.id === 'shadow') { msg = 'Ya no tienes sombra. Corres un 6 % más.'; g.burst(g.player.pos.x, 0.1, g.player.pos.z, 0x2a1a44, 40, 3); } else if (r.id === 'shadowback') msg = `Tu sombra ha vuelto. +${g.fmt(r.scrap)} de chatarra por las molestias.`;
    else if (r.id === 'box') msg = `La caja está junto al reactor. Se abrirá cuando ganes ${M.BOX_WAVES} oleadas.`;
    else if (r.id === 'swap') { msg = `Se lleva a ${M.petName(r.gone)}. ${M.petName(r.pet)}, ${M.ENEMIES[r.pet.t].name.toLowerCase()}, se queda contigo.`; g.tamer.sync(); }
    this.sync(); if (this.fig) { const { x, z } = this.fig.position; g.burst(x, 1.2, z, c, 40, 4); g.ringFx(x, 0.2, z, c, 3, 0.7); } g.sound.build(); g.toast(msg); g.unlock('mercader');
  }
  visuals(dt) {
    const g = this.g, t = g.animT; if (this.fig) { this.t += dt; const f = this.fig, p = g.player.pos; if (this.going > 0) { this.going -= dt; if (this.going <= 0) { this.leave(true); return; } } const k = this.going > 0 ? this.going / 0.45 : smooth(this.t / 0.6); f.scale.set(1.15 * k, 1.15 * (2 - k) * Math.min(1, k * 2), 1.15 * k); const a = Math.atan2(p.x - f.position.x, p.z - f.position.z), d = Math.atan2(Math.sin(a - f.rotation.y), Math.cos(a - f.rotation.y)); f.rotation.y += d * Math.min(1, dt * 2); animateTrader(f, t, g.choosing ? 1 : 0); }
    if (this.box) { const left = g.save.trader?.box || M.BOX_WAVES, b = this.box.userData.parts, mad = 1 - left / (M.BOX_WAVES + 1), on = Math.sin(t * (0.5 + mad * 1.4)) > 0.85 - mad * 0.6; b.body.rotation.z = on ? Math.sin(t * 38) * 0.05 * (0.4 + mad) : 0; b.body.position.y = on ? Math.abs(Math.sin(t * 19)) * 0.06 * mad : 0; b.lid.rotation.x = on ? -Math.abs(Math.sin(t * 13)) * 0.16 * mad : 0; }
  }
}

export function dealHtml(g) {
  const s = g.save, ids = M.traderOffer(s), now = id => { if (id === 'boss' || id === 'shadowback') return `+${g.fmt(Math.round(M.waveScrap(s) * (id === 'boss' ? 1.5 : 1)))} de chatarra`; if (id === 'hush') return `+${g.fmt(Math.round(M.waveShards(s) * 1.5))} esquirlas`; if (id === 'swap') { const p = M.swapPet(s); return `Quiere a ${esc(M.petName(p))} (nivel ${p.l})`; } if (id === 'box') return `${M.BOX_WAVES} oleadas`; return id === 'shuffle' ? '+3 niveles en total' : 'Para siempre, en esta partida'; };
  return `<div class="dv-card dv-hall dv-trader" style="--c:${hex(AMBER)}"><small>HA ATRACADO ALGUIEN · DESPUÉS DE LA OLEADA ${s.wave}</small>
    <div class="dv-hallboss"><div>${th('npc:mercader', 'dv-traderpic')}</div><div><h2>El Mercader extraño</h2><p class="dv-quote">«${HELLO[visitLine(s)]}»</p><p>Coge <b>un trato</b> o ninguno. Se va cuando empiece la oleada.</p></div></div>
    <div class="dv-trocards">${ids.map((id, i) => { const d = M.DEALS[id], c = hex(d.color); return `<button type="button" class="dv-trocard" data-act="deal" data-arg="${id}" style="--n:${i};--c:${c}"><i>${icon(d.icon, c)}</i><b>${esc(d.name)}</b><p>${esc(d.text)}</p><p>${esc(d.small)}</p><em>${now(id)}</em></button>`; }).join('')}</div>
    <div class="dv-actions"><button type="button" class="dv-btn small" data-act="nodeal">No quiero nada</button></div></div>`;
}
const visitLine = s => Math.max(0, s.trader?.i || 0) % HELLO.length;
