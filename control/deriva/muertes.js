// DERIVA: how each kind of Vítreo dies. It is what is seen most in the whole game, so each family has its own way: the small ones fly off, the ones of the
// air fall spinning, the big ones topple over, the swollen ones burst, the ghosts go up in a thread and the crystal ones crack and sink.
// Only the body that is already there is moved: no new materials, lights or meshes.
const { min, max, sin, PI } = Math, ease = k => k * k * (3 - 2 * k);
export const SECS = { salta: 0.62, cae: 0.7, vuelca: 0.95, revienta: 0.34, humo: 0.8, quiebra: 0.42 };
export function wayOf(def, r = Math.random()) {
  if (def.ghost || def.stalker) return 'humo'; if (def.bloat || def.sapper || def.bomber || def.kamikaze) return 'revienta'; if (def.air) return 'cae'; if ((def.radius || 0) >= 0.5) return 'vuelca'; if ((def.radius || 0) < 0.36) return 'salta'; return r < 0.5 ? 'quiebra' : 'salta';
}
// d: { m, t, way, s0, y0, x0, z0, yaw, ax, az: where it is thrown, rz: a turn of its own }. True when it is over.
export function die(d) {
  const m = d.m, k = min(1, d.t / SECS[d.way]), s = d.s0, set = (x, y, z) => m.scale.set(s * x, s * max(0.02, y), s * z);
  switch (d.way) {
    case 'salta': { const q = k * (2 - k), low = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; m.position.set(d.x0 + d.ax * 1.5 * q, d.y0 + 4 * 0.75 * k * (1 - k), d.z0 + d.az * 1.5 * q); m.rotation.x = d.rz * 5 * q; m.rotation.z = d.rz * 3.4 * q; set(low, low, low); break; }
    case 'cae': { const f = min(1, k / 0.62); m.position.set(d.x0 + d.ax * f, d.y0 - (d.y0 + 0.9) * f * f, d.z0 + d.az * f); m.rotation.y = d.yaw + d.rz * 9 * f; m.rotation.z = d.rz * 1.2 * f; const g = k > 0.62 ? (k - 0.62) / 0.38 : 0; set(1 + 0.35 * g, 1 - g, 1 + 0.35 * g); if (f >= 1 && !d.hit) { d.hit = true; d.land = true; } break; }
    case 'vuelca': { const f = min(1, k / 0.45), b = f < 1 ? f * f : 1 + sin(min(1, (k - 0.45) / 0.2) * PI) * -0.07; m.rotation.x = d.side * b * 1.35; m.position.y = d.y0 + 0.12 * s * b - (k > 0.65 ? (k - 0.65) / 0.35 * 0.9 * s : 0); if (f >= 1 && !d.hit) { d.hit = true; d.land = true; } const g = k > 0.65 ? (k - 0.65) / 0.35 : 0; set(1, 1 - 0.5 * g, 1); break; }
    case 'revienta': { const f = k < 0.7 ? 1 + 0.55 * ease(k / 0.7) : 1.55 * (1 - (k - 0.7) / 0.3), j = sin(d.t * 70) * 0.05 * (1 - k); set(f + j, f - j, f + j); if (k >= 0.7 && !d.hit) { d.hit = true; d.pop = true; } break; }
    case 'humo': { const q = ease(k), n = max(0.02, 1 - q); set(n * (1 + 0.25 * sin(d.t * 26)), 1 + 1.7 * q, n); m.position.y = d.y0 + 1.1 * q; m.rotation.y = d.yaw + q * 2.5; break; }
    default: { set(1 + 0.3 * k, 1 - k, 1 + 0.3 * k); m.rotation.z = d.rz * k; m.position.y = d.y0 - 0.15 * k; }
  }
  return k >= 1;
}
