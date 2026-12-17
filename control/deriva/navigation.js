import { AREAS, tileKey } from '../deriva-model.js';

// Just above turrets and barricades (1.1 to 1.5), so the fight is seen over them.
export const EYE_HEIGHT = 1.8;
const cyan = '#64ffe0', orange = '#ffc465', red = '#ff6255', own = '#7ab8ff', bot = '#6dffa8', RADIUS = 17;
const color = a => '#'+a.trim.toString(16).padStart(6,'0');
const areaAt = (g,p) => AREAS[g.floor.get(tileKey(Math.round(p.x),Math.round(p.z)))?.area];
const dirs = [[1,0],[0,1],[-1,0],[0,-1]];

// The target can be outside the hull or inside a machine. Stop at the nearest reachable tile.
export function route(g,p,target) {
  const x = Math.round(p.x), z = Math.round(p.z);
  const queue = [{x,z}], seen = new Set([tileKey(x,z)]);
  let best = queue[0], min = Infinity;
  for (let i=0;i<queue.length;i++) {
    const cell = queue[i], d = (cell.x-target.x)**2+(cell.z-target.z)**2;
    if (d<min) { best=cell; min=d; if (d<0.5) break; }
    for (const [dx,dz] of dirs) {
      const nx = cell.x+dx, nz = cell.z+dz, key = tileKey(nx,nz);
      if (seen.has(key) || !g.floor.has(key)) continue;
      seen.add(key);
      if (g.walkable(nx,nz)) queue.push({x:nx,z:nz,prev:cell});
    }
  }
  const path = [];
  for (let n=best;n.prev;n=n.prev) path.push(n);
  return path.reverse();
}

// The radar (what is in front of you is up) and the whole plan (Tab, north up). Both with the same colours: red Vítreos, blue turrets, green robots.
export class Navigator {
  constructor() { this.map = document.createElement('canvas'); this.next = 0; this.path = []; }
  rebuild(g) {
    this.floor = g.floor; this.count = g.structures.length; const cells = [...g.floor.values()].filter(c => Number.isFinite(c.x + c.z)); this.rooms = [...new Set(cells.map(c => AREAS[c.area]).filter(Boolean))];
    this.rx = Math.max(12, ...cells.map(c => Math.abs(c.x) + 2)); this.rz = Math.max(9, ...cells.map(c => Math.abs(c.z) + 2)); const m = this.map; m.width = this.rx * 16; m.height = this.rz * 16; const c = m.getContext('2d'); c.translate(m.width / 2, m.height / 2);
    for (const { x, z, area } of cells) {
      c.fillStyle = AREAS[area] ? color(AREAS[area]) : cyan; c.globalAlpha = 0.2; c.fillRect(x * 8 - 4, z * 8 - 4, 8, 8); c.globalAlpha = 0.85;
      for (const [dx, dz] of dirs) if (!g.floor.has(tileKey(x + dx, z + dz))) c.fillRect(x * 8 + dx * 4 - (dx ? 1 : 4), z * 8 + dz * 4 - (dz ? 1 : 4), dx ? 2 : 8, dz ? 2 : 8);
    }
    for (const s of g.structures) { const wall = s.type === 'wall', k = wall ? 4 : 6; c.globalAlpha = wall ? 0.5 : 1; c.fillStyle = s.dead ? '#8a3a3a' : wall ? '#8494ac' : own; c.fillRect(s.x * 8 - k / 2, s.z * 8 - k / 2, k, k); }
  }
  // What moves, in whatever frame the canvas is in. k: pixels per tile.
  dots(hud, c, k, small) {
    const g = hud.g, p = g.player.pos, blink = hud.elapsed % 0.6 < 0.3, put = (x, z, r, ink, round) => { c.fillStyle = ink; if (round) { c.beginPath(); c.arc(x * k, z * k, r, 0, 7); c.fill(); } else c.fillRect(x * k - r, z * k - r, r * 2, r * 2); };
    c.fillStyle = g.coreHp < g.coreMax * 0.5 && blink ? red : cyan; c.beginPath(); c.moveTo(0, -k * 1.6); c.lineTo(k * 1.6, 0); c.lineTo(0, k * 1.6); c.lineTo(-k * 1.6, 0); c.closePath(); c.fill();
    for (const h of g.hatches.values()) put(h.cx, h.cz, small ? 3.5 : 5, h.broken ? red : h.hp < h.maxHp && g.phase === 'wave' ? (blink ? orange : '#fff') : '#cfd8e6');
    for (const r of g.robots) put(r.pos.x, r.pos.z, small ? 2 : 3, bot, true);
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.under || (e.vis ?? 1) < 0.5 || (small && !e.def.boss && (e.pos.x - p.x) ** 2 + (e.pos.z - p.z) ** 2 > RADIUS * RADIUS)) continue;
      const b = e.def.boss || e.lead; put(e.pos.x, e.pos.z, b ? (small ? 5 : 7) : small ? 2.2 : 2.6, b ? orange : red, true);
    }
    for (const m of g.mono.list) put(m.x, m.z, small ? 4 : 6, blink ? '#ff8fd1' : '#fff');
  }
  fresh(hud) { const g = hud.g; if (g.floor === this.floor && this.count === g.structures.length && hud.elapsed < this.redo && hud.elapsed > this.redo - 3) return; this.redo = hud.elapsed + 2; this.rebuild(g); }
  // Only two things are worth a path on the floor: a monolith that beats, and the reactor while Shift is held.
  guide(hud) {
    const g = hud.g, p = g.player.pos, mono = g.mono.list.reduce((a, b) => (!a || b.beat < a.beat ? b : a), null);
    const goal = g.keys.has('shift') ? { x: 0, z: 0, ink: cyan, id: 'core', name: 'Reactor' } : mono ? { x: mono.x, z: mono.z, ink: '#ff8fd1', id: 'mono', name: `Monolito · late en ${Math.ceil(mono.beat)} s` } : null; if (!goal) { this.path = []; this.to = null; return null; }
    if (hud.elapsed >= this.next || hud.elapsed < this.next - 0.5 || this.to !== goal.id) { this.next = hud.elapsed + 0.36; this.to = goal.id; this.path = route(g, p, goal); } return goal;
  }
  radar(hud, w, h) {
    this.fresh(hud); const g = hud.g, p = g.player.pos, c = hud.ctx, u = hud.u, R = Math.min(92 * u, w * 0.13), k = R / RADIUS, goal = this.guide(hud);
    if (goal) {
      for (let i = 0; i < Math.min(this.path.length, 12); i++) { const n = this.path[i], q = hud.project(n.x, 0.08, n.z); if (!q) continue; c.globalAlpha = 0.45 + 0.55 * (((hud.elapsed * 2 - i / 5) % 1 + 1) % 1); hud.text('◆', q[0], q[1], goal.ink, Math.max(8, 20 - i)); }
      c.globalAlpha = 1; hud.text(goal.name, 0, -h * 0.21, goal.ink, 13);
    }
    c.save(); c.translate(w / 2 - R - 16 * u, -h / 2 + R + 14 * u); c.fillStyle = 'rgba(5,11,24,.84)'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.save(); c.clip(); c.rotate(hud.yaw); c.translate(-p.x * k, -p.z * k); c.drawImage(this.map, -this.rx * k, -this.rz * k, this.rx * 2 * k, this.rz * 2 * k);
    if (goal && this.path.length) { c.strokeStyle = goal.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x * k, p.z * k); for (const n of this.path) c.lineTo(n.x * k, n.z * k); c.stroke(); }
    this.dots(hud, c, k, true); c.restore();
    c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, -Math.PI / 2 - 0.72, -Math.PI / 2 + 0.72); c.fill(); c.strokeStyle = '#4a6a92'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -7 * u); c.lineTo(5 * u, 5 * u); c.lineTo(0, 2 * u); c.lineTo(-5 * u, 5 * u); c.closePath(); c.fill(); const zone = areaAt(g, p); hud.text(zone?.name || 'Cubierta', 0, R + 18 * u, zone ? color(zone) : '#9fe5ff', 13, R * 2.3); c.restore();
  }
  full(hud, w, h) {
    this.fresh(hud); const c = hud.ctx, p = hud.g.player.pos, u = hud.u, k = Math.min(w * 0.92 / (2 * this.rx), (h - 90 * u) / (2 * this.rz)), short = { 'Sala del reactor': 'Reactor', 'Plataforma de aterrizaje': 'Plataforma', 'Torre de comunicaciones': 'Antena', 'Muelle minero': 'Muelle' };
    c.fillStyle = 'rgba(3,8,18,.86)'; c.fillRect(-w / 2, -h / 2, w, h); c.save(); c.translate(0, -8 * u); c.drawImage(this.map, -this.rx * k, -this.rz * k, this.rx * 2 * k, this.rz * 2 * k); this.dots(hud, c, k, false);
    for (const a of this.rooms) if (!a.grate) hud.text(short[a.name] || a.name, (a.x0 + a.x1) * k / 2, a.z0 * k + 6 * u, '#fff', 12, Math.max(40, (a.x1 - a.x0 + 1) * k));
    c.translate(p.x * k, p.z * k); c.rotate(-hud.yaw); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 46 * u, -2.2, -0.94); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = '#03111f'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -12 * u); c.lineTo(8 * u, 8 * u); c.lineTo(0, 4 * u); c.lineTo(-8 * u, 8 * u); c.closePath(); c.fill(); c.stroke(); c.restore();
    const key = [['Tú', '#fff'], ['Reactor', cyan], ['Torretas', own], ['Robots', bot], ['Vítreos', red], ['Jefes y cabecillas', orange], ['Compuertas', '#cfd8e6']], gap = Math.min(150 * u, w / (key.length + 0.5)); key.forEach(([s, ink], n) => hud.text(`■ ${s}`, (n - (key.length - 1) / 2) * gap, h / 2 - 18 * u, ink, 12, gap - 6));
  }
}
