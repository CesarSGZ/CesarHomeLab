// DERIVA: the marine's abilities (levels and forks: ../deriva-raids.js), the crystal monoliths only the marine can break, and the two
// panels that go with them (Equipo and Planeta).
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import * as W from './wow.js';
import { ABILITY_ICON, icon } from './icons.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), hex = c => `#${c.toString(16).padStart(6, '0')}`;
const addM = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const DISC = new THREE.CircleGeometry(1, 40), RING = new THREE.RingGeometry(0.9, 1, 56), BALL = new THREE.SphereGeometry(1, 12, 8), OCTA = new THREE.OctahedronGeometry(1, 0), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const live = e => e.state !== 'approach' && e.hp > 0, near = (e, x, z, r) => Math.hypot(e.pos.x - x, e.pos.z - z) < r;

// ---------------- Using them ----------------
// The damage of an ability on a creature: a share of its life, never less than what the rifle's research used to give.
const strike = (g, e, share, boss, old, source) => g.hitEnemy(e, Math.max(old, g.pw.dmgOf(e, Math.min(0.98, share), boss)), source);
const blow = (g, x, z, r, share, boss, old, source) => {
  const l = g.enemies.filter(e => live(e) && near(e, x, z, r + (e.def.radius || 0) * 0.5)), t = M.thinned(g.save.wave + 1), k = 1 - t * (1 - Math.min(1, 10 / Math.max(1, l.length))); let n = 0; // from 350, where each one weighs like eight, a blast is for ten: past that it is shared out
  for (const e of l) { strike(g, e, share * k, boss, old, source); if (e.hp <= 0) n++; } g.mono?.blast(x, z, r, source === 'grenade' ? 9 : 22); return n;
};
export function use(g, id) {
  const p = g.player.pos, s = M.gearStats(g.save, id), f = M.gearFork(g.save, id), n = g.save.wave + 1, base = n > 60 ? 0 : M.playerDamage(g.save) * Math.pow(M.MULT.explosivos, g.save.research.explosivos || 0) * Math.pow(1.065, g.save.wave); // the old damage only counts early on: at 312 one orbital strike was 3.800 times the life of an ordinary Vítreo
  if (id === 'grenade') {
    const at = g.abilityTarget(8); if (!at) { g.toast('No hay a quién lanzarla.'); return false; } const m = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0xb8ff80 })), o = { x: p.x, z: p.z }; m.scale.setScalar(0.17); g.scene.add(m);
    g.hz.custom(h => {
      const k = Math.min(1, h.t / 0.5); m.position.set(o.x + (at.x - o.x) * k, 0.9 + Math.sin(k * Math.PI) * 1.9 - 0.6 * k, o.z + (at.z - o.z) * k); if (Math.random() < 0.6) g.burst(m.position.x, m.position.y, m.position.z, 0x9fe86a, 1, 0.4); if (k < 1) return; h.done = true; if (g.phase !== 'wave') return;
      if (f === 'iman') { W.implode(g, at.x, at.z, { color: 0x9fe86a, secs: 0.35, radius: 5, n: 60 }); for (const e of g.enemies) if (live(e) && !e.def.boss && !e.def.static && near(e, at.x, at.z, 5)) { const nx = e.pos.x + (at.x - e.pos.x) * 0.7, nz = e.pos.z + (at.z - e.pos.z) * 0.7; if (g.enemyOk(e.def, nx, nz)) { e.pos.x = nx; e.pos.z = nz; } e.holdT = Math.max(e.holdT || 0, 1.5); } }
      g.explosionFx(at.x, at.z, 2 + M.gearLevel(g.save, id) * 0.12, 0x9fe86a, 0.4); g.sound.boom(); const n = blow(g, at.x, at.z, s.radius, s.share, s.boss, base * 5, 'grenade'); if (n >= 8) g.unlock('granadero');
      if (f === 'racimo') for (let i = 0; i < 6; i++) g.after(0.14 + i * 0.05, () => { if (g.phase !== 'wave') return; const a = i * 1.047, x = at.x + Math.sin(a) * 2.5, z = at.z + Math.cos(a) * 2.5; g.explosionFx(x, z, 1.1, 0xd0ff80, 0.3); blow(g, x, z, s.radius * 0.7, s.share * 0.5, s.boss * 0.4, base * 2.5, 'grenade'); });
    }, [m]);
  } else if (id === 'flare') {
    const pool = V.lightPool(0xff7a3a, s.radius, 0.6); pool.position.set(p.x, 0.03, p.z); g.scene.add(pool); const obj = V.box(new THREE.Group(), 0.15, 0.15, 0.15, 0, 0.2, 0, 0xffb060, 0xff7a3a); obj.parent.position.set(p.x, 0, p.z); g.scene.add(obj.parent);
    const fl = { x: p.x, z: p.z, t: s.time, r: s.radius, pool, obj: obj.parent, lure: f === 'reclamo' }; g.flares.push(fl); g.sound.blip(300, 0.4, 0.05, 'triangle', 2);
    if (f === 'napalm') { let tick = 0; g.hz.custom((h, dt) => { if (fl.t <= 0 || g.phase !== 'wave') { h.done = true; return; } if (Math.random() < dt * 40) g.burst(fl.x + (Math.random() - 0.5) * s.radius * 1.6, 0.2, fl.z + (Math.random() - 0.5) * s.radius * 1.6, Math.random() < 0.5 ? 0xffc040 : 0xff5a10, 1, 2.6); if ((tick -= dt) <= 0) { tick = 0.5; for (const e of [...g.enemies]) if (live(e) && near(e, fl.x, fl.z, s.radius)) strike(g, e, 0.025, 0.0002, 0, 'player'); } }); }
  } else if (id === 'orbital') {
    const at = g.abilityTarget(14); if (!at) { g.toast('No hay a quién apuntar.'); return false; } g.sound.alarm(); const shots = [];
    if (f === 'barrido') { const a = Math.atan2(at.x - p.x, at.z - p.z); for (let i = 0; i < 5; i++) shots.push([at.x + Math.sin(a) * i * 2.5, at.z + Math.cos(a) * i * 2.5, 0.8 + i * 0.16, 0.6]); } else if (f === 'triple') { shots.push([at.x, at.z, 0.8, 0.65]); for (let i = 1; i < 3; i++) { const l = g.enemies.filter(e => live(e) && near(e, at.x, at.z, 12) && !shots.some(q => near(e, q[0], q[1], 3.5))); let b = null, bc = 0; for (const e of l.slice(0, 60)) { const c = l.filter(o => near(o, e.pos.x, e.pos.z, 2.6)).length; if (c > bc) { bc = c; b = e; } } if (b) shots.push([b.pos.x, b.pos.z, 0.8 + i * 0.35, 0.65]); } } else shots.push([at.x, at.z, 1, 1]);
    for (const [x, z, t, k] of shots) { const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.05, z); ring.scale.setScalar(s.radius); g.scene.add(ring); g.strikes.push({ x, z, t, obj: ring, dmg: base * 80 * k, radius: s.radius, share: s.share * k, boss: s.boss * k }); }
  } else if (id === 'barrier') {
    g.barrier = g.barrierMax = s.time; g.absorb = g.absorbMax = s.absorb * g.playerMax(); g.absorbed = 0; g.ringFx(p.x, 0.6, p.z, 0x55c8ff, 2.5, 0.6); g.sound.blip(500, 0.5, 0.06, 'triangle', 2);
  } else if (id === 'voidbomb') {
    const at = g.abilityTarget(10); if (!at) { g.toast('No hay a quién apuntar.'); return false; } const R = s.radius * (f === 'horizonte' ? 1.4 : 1), obj = V.rift(); obj.position.set(at.x, 0, at.z); obj.scale.setScalar(2.5 * (f === 'horizonte' ? 1.3 : 1)); g.scene.add(obj); (g.voids ||= []).push({ x: at.x, z: at.z, t: s.time, total: s.time, obj, dmg: base * 25, radius: R, share: s.share / s.time, boss: s.boss / s.time, hold: f === 'horizonte', burst: f === 'colapso' }); g.sound.boss();
  } else return null;
  return true;
}
// Its personal shield is no longer «nothing can touch me»: it takes a number of blows and breaks. What the fork does when it ends.
export function barrierHit(g, dmg) { if (!(g.barrier > 0)) return false; g.absorb -= dmg; g.absorbed = (g.absorbed || 0) + dmg; g.domeFlash = 0.15; if (g.absorb <= 0) { g.barrier = 0; barrierEnd(g, true); } return true; }
export function barrierEnd(g, broken) {
  const p = g.player.pos, f = M.gearFork(g.save, 'barrier'); g.burst(p.x, 0.8, p.z, 0x55c8ff, broken ? 30 : 12, broken ? 5 : 2); g.ringFx(p.x, 0.6, p.z, 0x55c8ff, 2.5, 0.4); if (broken) { g.addShake(0.35); g.sound.blip(240, 0.3, 0.08, 'sawtooth', 0.4); }
  if (f === 'espejo' && g.phase === 'wave' && g.absorbMax) { const k = Math.min(1, (g.absorbed || 0) / g.absorbMax); if (k > 0.05) { W.shockwave(g, p.x, p.z, { color: 0x55c8ff, radius: 6, secs: 0.6, push: 1, tilt: false }); blow(g, p.x, p.z, 6, 0.6 * k, 0.004 * k, 0, 'player'); } }
}
export function barrierVisual(g, dt) {
  const on = g.barrier > 0, f = M.gearFork(g.save, 'barrier'); if (!on && !g.dome) return; if (!g.dome) { g.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, 6.29, 0, 1.7), addM(0x55c8ff, 0.3)); g.scene.add(g.dome); } if (g.dome.parent !== g.scene) g.scene.add(g.dome); const d = g.dome; d.visible = on; if (!on) return; g.domeFlash = Math.max(0, (g.domeFlash || 0) - dt); d.position.set(g.player.pos.x, 0, g.player.pos.z); d.scale.setScalar(f === 'cupula' ? 4 : 1.1); d.material.opacity = (f === 'cupula' ? 0.1 : 0.16) + 0.18 * Math.max(0, g.absorb / g.absorbMax) + g.domeFlash * 2;
}
// «Cúpula»: what it covers takes half.
export const domed = (g, x, z) => (g.barrier > 0 && M.gearFork(g.save, 'barrier') === 'cupula' && Math.hypot(x - g.player.pos.x, z - g.player.pos.z) < 4 ? 0.5 : 1);

// ---------------- Monoliths ----------------
export class Monoliths {
  constructor(g) { this.g = g; this.list = []; }
  clear() { for (const m of this.list) this.drop(m); this.list = []; }
  drop(m) { this.g.scene.remove(m.mesh); this.g.scene.remove(m.floor); m.el.remove(); }
  start(n) { this.clear(); const g = this.g, k = g.mission || M.encounterFor(n) ? 0 : M.monoliths(n); for (let i = 0; i < k; i++) g.after(14 + i * 24 + Math.random() * 14, () => this.fall()); }
  fall() {
    const g = this.g; if (g.phase !== 'wave') return; const zones = g.bigZones().filter(z => !g.detach?.areas.includes(z) && !this.list.some(m => m.zone === z)), zone = zones[Math.floor(Math.random() * zones.length)], l = (zone ? g.zoneTiles(zone) : []).filter(t => !g.structAt?.has(M.tileKey(t.x, t.z)) && g.walkable(t.x, t.z) && !g.eaten?.has(M.tileKey(t.x, t.z))), t = l[Math.floor(Math.random() * l.length)]; if (!t) return;
    const m = new THREE.Group(), core = V.shape(m, OCTA, [0.62, 2.1, 0.62], 0, 1.7, 0, 0xff4ab0, 0xc01070); for (let i = 0; i < 5; i++) { const a = i * 1.257, s = V.shape(m, OCTA, [0.22, 0.75 + (i % 2) * 0.3, 0.22], Math.sin(a) * 0.6, 0.45, Math.cos(a) * 0.6, i % 2 ? 0x5a1a48 : 0xff8ad0, i % 2 ? 0x300820 : 0xb02070); s.rotation.set(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4); }
    g.ringFx(t.x, 0.1, t.z, 0xff4ab0, 3, 1.1); g.sound.alarm(); g.ping(t.x, t.z, 'Monolito', '#ff4ab0'); g.whisper(`VERA: Cae un monolito en ${g.zoneName(zone)}. Las torretas no le hacen nada. Déjalo todo y ve a romperlo.`); g.banner('¡MONOLITO!', `En ${g.zoneName(zone)}. Tienes ${M.MONO_FIRST} segundos antes del primer latido.`, 'bad'); g.vignette('255,74,176', 0.7);
    const carrier = new THREE.Group(); carrier.add(m); g.hz.fall(t.x, t.z, 1.3, carrier, () => {
      if (g.phase !== 'wave') return; carrier.remove(m); m.rotation.set(0, 0, 0); m.position.set(t.x, 0, t.z); g.scene.add(m); g.explosionFx(t.x, t.z, 2.6, 0xff4ab0, 0.4); W.cracks(g, t.x, t.z, { color: 0xff4ab0, n: 6, len: 4, secs: 4 }); g.addShake(0.6);
      const floor = new THREE.Mesh(RING, addM(0xff4ab0, 0.7)); floor.rotation.x = -Math.PI / 2; floor.position.set(t.x, 0.1, t.z); g.scene.add(floor); const el = document.createElement('div'); el.className = 'dv-mono'; el.innerHTML = '<b>MONOLITO</b><span>acércate y rómpelo</span><i><u></u></i>'; g.worldLayer.append(el); this.list.push({ mesh: m, core, floor, el, bar: el.querySelector('u'), x: t.x, z: t.z, zone, hits: M.MONO_HITS, beat: M.MONO_FIRST, span: M.MONO_FIRST, beats: 0, cool: 0 });
    }, 0xff4ab0);
  }
  // Grenades and the rest of the abilities.
  blast(x, z, r, hits) { for (const m of [...this.list]) if (Math.hypot(m.x - x, m.z - z) < r + 0.9) this.hit(m, hits); }
  hit(m, n) { m.hits -= n; m.flash = 0.12; if (m.hits > 0) return; const g = this.g; this.drop(m); this.list = this.list.filter(q => q !== m); g.explosionFx(m.x, m.z, 3, 0xff4ab0, 1); g.debris(m.x, 1.2, m.z, 0xff8ad0, 26, 6); W.shockwave(g, m.x, m.z, { color: 0xff4ab0, radius: 6, secs: 0.6, push: 1.5, stun: 1.5 }); g.slowmo(0.4, 0.4); g.floatText('¡ROTO!', m.x, 2.4, m.z, 'evolve'); g.sound.stinger?.('era'); const s = M.waveReward(g.save.wave + 1, g.save).shards * 3; g.save.shards += s; g.floatText(`+${g.fmt(s)}`, m.x + 0.4, 1.6, m.z, 'shard'); g.save.stats.monos = (g.save.stats.monos || 0) + 1; if (g.save.stats.monos >= 10) g.unlock('picapedrero'); }
  tick(dt) {
    const g = this.g, p = g.player; if (g.phase !== 'wave') { if (this.list.length) this.clear(); return; }
    for (const m of [...this.list]) {
      const d = Math.hypot(p.pos.x - m.x, p.pos.z - m.z); m.cool -= dt; m.flash = Math.max(0, (m.flash || 0) - dt); if (!p.dead && d < 4.6 && m.cool <= 0) { m.cool = 0.15; g.lightning([v3(p.pos.x, 0.8, p.pos.z), v3(m.x, 1.2 + Math.random(), m.z)], 0x9ff6ff); g.burst(m.x, 1 + Math.random(), m.z, 0xff8ad0, 3, 3); g.sound.hit(); this.hit(m, 1); if (m.hits <= 0) continue; }
      if ((m.beat -= dt) <= 0) {
        m.beat = m.span = M.MONO_BEAT; const bite = M.monoBite(m.beats++); W.shockwave(g, m.x, m.z, { color: 0xff4ab0, radius: 22, secs: 1.1, tilt: true }); W.impact(g, '#ffb0e0'); g.lightning([v3(m.x, 3.4, m.z), v3(0, 2.6, 0)], 0xff4ab0); g.lightning([v3(m.x, 3, m.z), v3(0, 2.2, 0)], 0xffffff); g.sound.boom(); g.addShake(0.8 + 0.2 * m.beats); g.vignette('255,74,176', 0.8);
        g.coreHp -= g.godFlag('invincible') ? 0 : g.coreMax * bite; g.coreBlame = 'sp_pylon'; g.hurtCore(g.coreMax * 1e-6); g.floatText(`−${Math.round(bite * 100)} % reactor`, 0, 2.8, 0, 'count'); for (const e of g.enemies) if (live(e) && !e.def.boss) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * M.MONO_HEAL); e.sung = 5; } for (const s of g.structures) if (!s.dead && near({ pos: s }, m.x, m.z, M.MONO_OFF)) { s.off = Math.max(s.off || 0, 5); g.burst(s.x, 1, s.z, 0xff4ab0, 3, 1.5); }
        g.banner(`EL MONOLITO LATE · −${Math.round(bite * 100)} % DE REACTOR`, `El siguiente quitará un ${Math.round(M.monoBite(m.beats) * 100)} %. Ve a romperlo.`, 'bad'); g.note('Late un monolito: muerde el reactor', 'bad');
      }
      { const s = Math.ceil(m.beat); if (s !== m.sec) { m.sec = s; m.el.classList.toggle('hot', s <= 5); m.el.querySelector('span').textContent = `late en ${s} s · acércate y rómpelo`; } }
      const k = 1 - m.beat / m.span; m.core.rotation.y += dt * (1 + k * 4); m.core.scale.set(0.62 * (1 + Math.sin(g.animT * (3 + k * 9)) * 0.05 * (1 + k)) + m.flash, 2.1, 0.62 + m.flash); m.floor.scale.setScalar(0.8 + 3.8 * k); m.floor.material.opacity = 0.35 + 0.5 * k;
    }
  }
  visuals() { const g = this.g, v = this._v ||= v3(0, 0, 0); for (const m of this.list) { const [x, y] = g.project(v.set(m.x, 4.1, m.z)); m.el.style.transform = `translate(${x}px, ${y}px)`; m.bar.style.width = `${Math.max(0, m.hits / M.MONO_HITS) * 100}%`; } }
}

// ---------------- Panels ----------------
const pct = v => `${Math.round(v * 100)} %`, one = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
const one2 = s => s * M.shareK(shown); let shown = 1; // what it takes on the wave you are in (fewer and heavier creatures from 350)
const ROWS = {
  grenade: s => [['Radio', one(s.radius)], ['Arranca', `${pct(one2(s.share))} de vida`]], flare: s => [['Radio', one(s.radius)], ['Dura', `${one(s.time)} s`]], orbital: s => [['Radio', one(s.radius)], ['Arranca', `${pct(one2(s.share))} de vida`]],
  barrier: s => [['Dura', `${one(s.time)} s`], ['Aguanta', `${pct(s.absorb)} de tu vida`]], voidbomb: s => [['Radio', one(s.radius)], ['Arranca', `${pct(one2(s.share))} de vida`]],
};
export function gearHtml(g, me) {
  shown = g.save.wave + 1;
  const s = g.save, inc = M.waveIncome(s.wave + 1, s), next = me.tiers[me.tier + 1], k = next ? Math.max(0, Math.min(1, (me.level - me.tiers[me.tier][1]) / (next[1] - me.tiers[me.tier][1]))) : 1;
  return `<section class="dv-me"><div data-portrait="hall" data-pv="marine:${me.tier}:spin"></div><div><small>TU MARINE</small><h4>${esc(me.tiers[me.tier][0])}</h4><div class="dv-wbar"><i style="width:${k * 100}%"></i></div><p>${next ? `Siguiente armadura: <b>${esc(next[0])}</b>, al llegar al nivel ${next[1]} de media en Calibre, Gatillo, Coraza, Exoesqueleto y Zancada (vas por ${one(me.level)}).` : 'Llevas la última armadura.'}</p><p class="dv-meta">Vida ${g.fmt(g.playerMax())} · rifle ${g.fmt(M.playerDamage(s) * M.rifleK(s) * Math.pow(1.06, s.wave) * 6.5)}/s</p></div></section><h4>Habilidades</h4><p class="dv-meta">Tus habilidades suben de nivel con chatarra. Arrancan una <b>parte de la vida</b> de lo que tocan, así que valen en cualquier oleada. Desde el nivel ${M.GEAR_FORK} eliges una de dos formas de usarlas (gratis, y puedes cambiar entre oleadas).</p>` + Object.entries(M.GEAR).map(([id, d]) => {
    if (!g.abilityVisible(id) || !M.isOpen(s, id)) return ''; const a = M.ABILITIES[id], l = M.gearLevel(s, id), on = g.abilityReady(id), [ic, c] = ABILITY_ICON[id], st = M.gearStats(s, id), nx = l < M.GEAR_MAX ? M.gearStats({ gear: { [id]: { l: l + 1 } } }, id) : null, cost = M.gearCost(l, inc), fk = M.gearFork(s, id), A = ROWS[id](st), B = nx && ROWS[id](nx);
    return `<section class="dv-gear ${on ? '' : 'locked'}" style="--c:${c}"><header><i>${icon(ic, c)}</i><div><b>${esc(a.name)} <kbd>${a.key}</kbd></b><span class="dv-pips">${Array.from({ length: M.GEAR_MAX }, (_, i) => `<u class="${i < l ? 'on' : ''} ${i === M.GEAR_FORK - 1 ? 'fork' : ''}"></u>`).join('')}</span></div><em>${l}/${M.GEAR_MAX}</em></header>
      <dl>${A.map(([k, v], i) => `<dt>${k}</dt><dd>${v}${B && B[i][1] !== v ? ` <b>→ ${B[i][1]}</b>` : ''}</dd>`).join('')}<dt>Recarga</dt><dd>${one(g.abilityCool(id))} s</dd></dl>
      ${on ? (nx ? `<button type="button" class="dv-btn small ${s.scrap >= cost ? 'primary' : ''}" data-act="gearup" data-arg="${id}" ${s.scrap >= cost ? '' : 'disabled'}>Mejorar · ${g.fmt(cost)} de chatarra</button>` : '<p class="dv-ok">Al máximo</p>') : '<p class="dv-meta">Investígala antes en el laboratorio.</p>'}
      <div class="dv-forks">${Object.entries(d.forks).map(([k, f]) => `<button type="button" class="${fk === k ? 'on' : ''}" data-act="gearfork" data-arg="${id}:${k}" ${l >= M.GEAR_FORK && g.phase === 'build' ? '' : 'disabled'}>${icon(f.icon, fk === k ? c : '#7a86a6')}<span><b>${esc(f.name)}</b>${esc(f.text)}</span></button>`).join('')}</div></section>`;
  }).join('') + (n => (n ? `<p class="dv-meta">Próxima pieza de Equipo: ${esc(M.ABILITIES[n.id].name.toLowerCase())}, en la oleada ${M.opensAt(s, n.id)}.</p>` : ''))(M.DRIP.filter(d => M.GEAR[d.id] && !M.isOpen(s, d.id)).sort((a, b) => M.opensAt(s, a.id) - M.opensAt(s, b.id))[0]);
}
export function planetHtml(g) {
  const s = g.save, st = M.raidState(s), d = st.dungeon, m = M.MERCS[st.merc], c = hex(d.glow), inc = M.waveIncome(st.n, s), ok = st.open && g.phase === 'build' && !g.mission, had = s.mercs?.[st.merc], list = M.mercList(s);
  let h = `<section class="dv-planet" style="--c:${c};--d:${hex(d.deep)};--f:${hex(d.floor2)}"><div class="dv-globe"></div><div><small>${esc(d.planet.toUpperCase())}${st.open ? ' · AL ALCANCE' : ` · OLEADA ${st.from}`}</small><h4>${esc(st.name)}</h4><p>${esc(d.text)}</p></div></section>`;
  h += `<ul class="dv-raidinfo"><li>${icon('robot', '#ff9a3c')}<span>Bajas tú con <b>todos tus robots</b> (${g.robots.length}). Pase lo que pase, al volver están todos como los dejaste.</span></li><li>${icon('map', c)}<span>Cinco salas y, al final, <b>${st.tries || had ? esc(m.name) : 'quien manda ahí'}</b>. Entre sala y sala eliges una ayuda.</span></li><li>${icon('heart', '#ff6fd8')}<span>${M.RAID_LIVES} reanimaciones. Si se acaban, pierdes y puedes volver a intentarlo ${M.RAID_RETRY} oleadas después.</span></li><li>${icon('sword', hex(m.color))}<span>Si ganas, <b>${had ? `${esc(m.name)} gana una estrella` : 'se viene a defender la estación'}</b>: no gasta energía y no muere. Más ${g.fmt(inc * M.raidPay(5, true))} de chatarra.</span></li></ul>`;
  h += st.open ? `<button type="button" class="dv-btn primary dv-godown" data-act="raidgo" ${ok ? '' : 'disabled'}>${g.raidSure ? 'Sí, bajar ahora' : `Bajar a ${esc(d.planet)}`}</button><p class="dv-meta">${g.raidSure ? 'El intento cuenta desde que despegas, aunque cierres la página.' : 'Son unos 5 o 6 minutos. Tu estación te espera parada.'}</p>` : `<p class="dv-meta">${st.tries ? `Intentos: ${st.tries}. ` : ''}Podrás bajar en la oleada ${st.from}${st.left ? ` (${st.left === 1 ? 'falta una' : `faltan ${st.left}`})` : ''}.</p>`;
  h += `<h4>${icon('sword', '#f2c14e')} Mercenarias · ${list.length} de ${Object.keys(M.MERCS).length}</h4>${list.length ? '' : '<p class="dv-meta">Todavía ninguna. Cada fortaleza tiene la suya.</p>'}`;
  for (const u of list) { const x = M.MERCS[u.id], cc = hex(x.color), cost = M.mercCost(u.l, inc), full = u.l >= M.MERC_MAX, unit = g.mercs.units.find(q => q.id === u.id); h += `<section class="dv-merc" style="--c:${cc}"><header><span class="dv-th big" data-th="merc:${u.id}"></span><div><b>${esc(x.name)}${'★'.repeat(Math.min(5, u.s - 1))}</b><small>${esc(x.title)} · nivel ${u.l} · daño ×${one(M.mercK(u))}${unit?.kills ? ` · ${g.fmt(unit.kills)} bajas en la última oleada` : ''}</small></div></header><ul class="dv-skills">${x.skills.map(k => `<li>${icon(k.icon, cc)}<span><b>${esc(k.name)} <em>cada ${k.every} s</em></b>${esc(k.text)}</span></li>`).join('')}</ul><div class="dv-actions"><button type="button" class="dv-btn small ${s.scrap >= cost && !full ? 'primary' : ''}" data-act="mercup" data-arg="${u.id}" ${!full && s.scrap >= cost ? '' : 'disabled'}>${full ? 'Nivel máximo' : `Entrenar · ${g.fmt(cost)}`}</button><button type="button" class="dv-btn small" data-act="mercmode" data-arg="${u.id}">${u.m === 'follow' ? 'Va contigo · mandarla por libre' : 'Por libre · que vaya contigo'}</button></div></section>`; }
  return h;
}
