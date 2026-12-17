// The inside of the Lázaro, only for first person. From above the walls are knee-high so everything can be seen; at eye height that was a terrace,
// not a station (César: «se supone que estás en una estación»). This puts the rest round the same floor: tall walls with windows on to space, closed
// corridors, beams, door frames and the name of each room. It is only scenery: nobody collides with it and it decides nothing.
import * as T from '../vendor/three.module.min.js';
import { AREAS, tileKey } from '../deriva-model.js';

const BOX = new T.BoxGeometry(), UP = new T.Vector3(0, 1, 0), LOW = 1.2, DOOR = 2.5, HALL = 4.4, CORRIDOR = 3.2, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const hall = a => !a || a.wide || a === AREAS.core, tall = a => (hall(a) ? HALL : CORRIDOR);
const STEEL = 0x56647c, DARK = 0x1c2434, RIB = 0x59677f, AMBER = 0xffa03c;

// Plates with seams, bolts and a little wear, drawn once.
function plates() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#cfd6df'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#b9c2ce'; x.fillRect(0, 66, 128, 62);
  x.strokeStyle = '#78849a'; x.lineWidth = 3; x.strokeRect(1, 1, 126, 126); x.beginPath(); x.moveTo(0, 66); x.lineTo(128, 66); x.stroke(); x.strokeStyle = '#eef3f8'; x.lineWidth = 1; x.strokeRect(5, 5, 118, 57);
  x.fillStyle = '#6a758a'; for (const [a, b] of [[10, 10], [118, 10], [10, 56], [118, 56], [10, 76], [118, 76], [10, 118], [118, 118]]) { x.beginPath(); x.arc(a, b, 2.6, 0, 7); x.fill(); } for (let i = 0; i < 5; i++) x.fillRect(44 + i * 9, 92, 4, 16);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function signFace(text, sub, ink) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d'); x.fillStyle = '#0a1220'; x.fillRect(0, 0, 512, 112); x.fillStyle = ink; x.fillRect(0, 0, 512, 6); x.fillRect(0, 106, 512, 6); x.fillRect(0, 0, 14, 112);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 50px "Chakra Petch",system-ui,sans-serif'; x.fillText(text.toUpperCase(), 262, sub ? 60 : 74, 470); if (sub) { x.fillStyle = ink; x.font = '600 24px "Chakra Petch",system-ui,sans-serif'; x.fillText(sub, 262, 92, 470); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
class Pool {
  constructor(root, mat) { this.root = root; this.mat = mat; this.list = []; this.mesh = null; }
  add(x, y, z, w, h, d, color) { this.list.push([x, y, z, w, h, d, color]); }
  flush(m4, q, p, s, ink) {
    const n = this.list.length; if (!this.mesh || this.mesh.instanceMatrix.count < n) { if (this.mesh) { this.root.remove(this.mesh); this.mesh.dispose(); } this.mesh = new T.InstancedMesh(BOX, this.mat, Math.max(16, Math.ceil(n * 1.2))); this.mesh.frustumCulled = false; this.root.add(this.mesh); }
    const m = this.mesh; m.count = n; this.list.forEach(([x, y, z, w, h, d, c], i) => { m.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s.set(w, h, d))); m.setColorAt(i, ink.set(c)); }); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.list = [];
  }
}

// What the shell is made of, as plain data (the tests read it): walls, gates, arches between rooms and roof tiles.
export function outline(floor, gates, gone = () => false) {
  const walls = [], doors = [], arches = [], roof = [];
  for (const { x, z, area } of floor.values()) {
    if (!Number.isFinite(x + z) || gone(tileKey(x, z))) continue; roof.push([x, z, area]);
    for (const [dx, dz] of DIRS) {
      const k = tileKey(x + dx, z + dz), other = floor.get(k);
      if (other) { if (other.area !== area && (dx > 0 || dz > 0)) arches.push([x, z, dx, dz, area, other.area]); } else (gates.has(k) ? doors : walls).push([x, z, dx, dz, area]);
    }
  }
  return { walls, doors, arches, roof };
}
// Is there only floor (or an open gate) between two points? Nobody is marked or aimed at through a wall.
export function clearView(floor, pass, ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.45); for (let i = 1; i < n; i++) { const k = tileKey(Math.round(ax + (bx - ax) * i / n), Math.round(az + (bz - az) * i / n)); if (!floor.has(k) && !pass.has(k)) return false; } return true;
}

export class Shell {
  constructor() {
    const root = this.root = new T.Group(); root.userData.plain = true; const map = plates();
    this.panel = new Pool(root, new T.MeshLambertMaterial({ color: 0xffffff, map })); this.frame = new Pool(root, new T.MeshLambertMaterial({ color: 0xffffff })); this.glow = new Pool(root, new T.MeshBasicMaterial({ color: 0xffffff }));
    this.glass = new Pool(root, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, depthWrite: false })); this.signs = new Map(); this.shown = new T.Group(); root.add(this.shown);
  }
  stamp(g) { return `${g.holes.size}|${g.eaten?.size || 0}|${g.detachKeys?.size || 0}|${g.passKeys.size}`; }
  update(g, t) {
    const key = this.stamp(g); if (g.floor !== this.floor || key !== this.key) { this.floor = g.floor; this.key = key; this.build(g); }
    // The lamps beat red when the reactor is about to fall.
    const bad = g.phase === 'wave' && g.coreHp < g.coreMax * 0.3, k = bad ? 0.55 + 0.45 * Math.sin(t * 6) : 1; this.glow.mat.color.setRGB(1, bad ? 0.35 * k : 1, bad ? 0.3 * k : 1);
  }
  sign(id, text, sub, color, x, y, z, dx, dz) {
    const key = `${id}|${text}|${sub}`; let m = this.signs.get(key);
    if (!m) { m = new T.Mesh(new T.PlaneGeometry(2.3, 0.5), new T.MeshBasicMaterial({ map: signFace(text, sub, `#${color.toString(16).padStart(6, '0')}`) })); this.signs.set(key, m); }
    m.position.set(x, y, z); m.rotation.y = Math.atan2(dx, dz); this.shown.add(m); m.matrixAutoUpdate = true;
  }
  build(g) {
    const gone = k => Boolean(g.eaten?.has(k) || g.detachKeys?.has(k)), { walls, doors, arches, roof } = outline(g.floor, g.passKeys, gone), { panel, frame, glow, glass } = this; this.shown.clear();
    // side: along the wall; depth: from the middle of the tile outwards.
    const put = (pool, [x, z, dx, dz], side, y, depth, w, h, d, color) => { const ax = Math.abs(dz), az = Math.abs(dx); pool.add(x + dx * depth + ax * side, y, z + dz * depth + az * side, ax ? w : d, h, ax ? d : w, color); };
    const tint = (id, k = 1) => new T.Color(AREAS[id]?.tint ?? 0x8a94a8).lerp(new T.Color(0xffffff), 0.35).multiplyScalar(k).getHex();
    for (const w of walls) {
      const [x, z, dx, , id] = w, a = AREAS[id], H = tall(a), trim = a?.trim || 0x7ef0ff, along = dx ? z : x, i = ((along % 4) + 4) % 4, body = tint(id, 0.8);
      put(frame, w, 0, H - 0.06, 0.42, 1, 0.14, 0.24, DARK);
      if (hall(a) && i) { // three panes between two columns
        put(panel, w, 0, 1.38, 0.6, 1.01, 0.36, 0.18, body); put(glass, w, 0, 2.5, 0.6, 1, 1.88, 0.03, 0x9fc8ff); put(panel, w, 0, (3.44 + H) / 2, 0.6, 1.01, H - 3.44, 0.18, body); put(frame, w, 0, 1.58, 0.54, 1.01, 0.07, 0.16, RIB); put(frame, w, 0, 3.42, 0.54, 1.01, 0.07, 0.16, RIB);
        if (i !== 2) put(frame, w, i === 1 ? 0.5 : -0.5, 2.5, 0.58, 0.06, 1.86, 0.1, RIB); put(glow, w, 0, 3.52, 0.5, 0.9, 0.05, 0.02, trim);
      } else {
        put(panel, w, 0, (LOW + H) / 2, 0.6, 1.01, H - LOW, 0.18, body); put(glow, w, 0, hall(a) ? 3.52 : 2.72, 0.5, 0.96, 0.05, 0.02, trim);
        if (hall(a)) { put(frame, w, 0, H / 2, 0.47, 0.34, H, 0.14, RIB); put(frame, w, 0, H / 2 + 0.3, 0.39, 0.14, H - 1.4, 0.06, DARK); put(glow, w, 0, 2.3, 0.355, 0.05, 1.1, 0.02, 0xdcefff); }
        else { put(frame, w, 0, 2.95, 0.44, 1.01, 0.12, 0.16, 0x8a5a3a); if (i === 1) { put(frame, w, 0, 1.95, 0.49, 0.62, 0.5, 0.05, DARK); put(glow, w, 0, 1.95, 0.46, 0.5, 0.04, 0.02, 0xdcefff); } if (i === 3) put(frame, w, 0, H / 2, 0.47, 0.2, H, 0.12, RIB); }
      }
    }
    const done = new Set();
    for (const w of doors) { // over each gate: lintel, amber bar and its name inside
      const [x, z, dx, dz, id] = w, H = tall(AREAS[id]); put(panel, w, 0, (DOOR + H) / 2, 0.6, 1.01, H - DOOR, 0.22, tint(id, 0.7)); put(frame, w, 0, DOOR, 0.52, 1.02, 0.16, 0.34, DARK); put(glow, w, 0, DOOR - 0.1, 0.4, 0.94, 0.05, 0.06, AMBER); put(frame, w, 0, H - 0.06, 0.42, 1, 0.14, 0.24, DARK);
      for (const s of [-1, 1]) if (!doors.some(o => o[0] === x + s * Math.abs(dz) && o[1] === z + s * Math.abs(dx) && o[2] === dx && o[3] === dz)) { put(frame, w, s * 0.52, DOOR / 2, 0.5, 0.2, DOOR, 0.36, RIB); put(glow, w, s * 0.41, 1.5, 0.36, 0.03, 1.5, 0.05, AMBER); }
      const h = [...g.hatches.values()].find(q => q.def.tiles.some(([a, b]) => a === x + dx && b === z + dz)); if (h && !done.has(h.def.id)) { done.add(h.def.id); this.sign(h.def.id, h.def.name, '', 0xffa03c, h.cx - dx * 0.72, DOOR + 0.42, h.cz - dz * 0.72, -dx, -dz); }
    }
    const groups = new Map();
    for (const a of arches) { const [x, z, dx, dz, from, to] = a, H = Math.max(tall(AREAS[from]), tall(AREAS[to])); put(panel, a, 0, (DOOR + 0.2 + H) / 2, 0.5, 1.01, H - DOOR - 0.2, 0.3, tint(from, 0.7)); put(frame, a, 0, DOOR + 0.16, 0.5, 1.02, 0.14, 0.5, DARK); put(glow, a, 0, DOOR + 0.07, 0.5, 0.96, 0.04, 0.1, 0xdcefff); const k = `${from}>${to}|${dx}${dz}`, q = groups.get(k) || { n: 0, x: 0, z: 0, a }; q.n++; q.x += x; q.z += z; groups.set(k, q); }
    for (const [k, { n, x, z, a }] of groups) { // on each side, the name of the room you are about to walk into
      const [, , dx, dz, from, to] = a, cx = x / n + dx * 0.5, cz = z / n + dz * 0.5; for (const s of [-1, 1]) put(frame, [x / n, z / n, dx, dz], s * (n / 2), (DOOR + 0.2) / 2, 0.5, 0.18, DOOR + 0.2, 0.44, RIB);
      const A = AREAS[from], B = AREAS[to]; if (B) this.sign(`${k}b`, B.name, '', B.trim || 0x7ef0ff, cx - dx * 0.2, DOOR + 0.5, cz - dz * 0.2, -dx, -dz); if (A) this.sign(`${k}a`, A.name, '', A.trim || 0x7ef0ff, cx + dx * 0.2, DOOR + 0.5, cz + dz * 0.2, dx, dz);
    }
    for (const [x, z, id] of roof) {
      const a = AREAS[id], H = tall(a), mx = ((x % 4) + 4) % 4, mz = ((z % 4) + 4) % 4;
      if (!hall(a)) { panel.add(x, H + 0.06, z, 1.01, 0.12, 1.01, tint(id, 0.55)); if ((x + z) % 2 === 0) glow.add(x, H - 0.01, z, 0.5, 0.03, 0.5, 0xe4f2ff); continue; }
      // Halls have a glass roof between beams: space is seen, and so are the bosses that do not fit under it.
      if (!mx) frame.add(x, H, z, 0.2, 0.34, 1.01, STEEL); if (!mz) frame.add(x, H, z, 1.01, 0.34, 0.2, STEEL); if (!mx && !mz) { frame.add(x, H - 0.24, z, 0.5, 0.16, 0.5, DARK); glow.add(x, H - 0.33, z, 0.34, 0.03, 0.34, 0xf0f7ff); } else if (mx === 2 || mz === 2) if (!mx || !mz) glow.add(x, H - 0.18, z, mx ? 0.8 : 0.06, 0.03, mz ? 0.8 : 0.06, a?.trim || 0x7ef0ff);
    }
    const m4 = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(UP, 0), p = new T.Vector3(), s = new T.Vector3(), ink = new T.Color(); for (const pool of [panel, frame, glow, glass]) pool.flush(m4, q, p, s, ink);
  }
}
