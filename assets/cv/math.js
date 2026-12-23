// Small maths kit for the live 3D career: easing, timed paths, quaternions and matrices.
// Matrices are column-major Float32Array(16), the way WebGL wants them.
const { sin, cos, tan, min, max, abs, pow, hypot, sqrt, acos } = Math;

export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ss = (a, b, x) => { const t = seg(x, a, b); return t * t * (3 - 2 * t); };
export const io = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2);
export const outB = (t, s = 1.4) => { t = clamp(t) - 1; return 1 + (s + 1) * t * t * t + s * t * t; };

// Smooth path through keys [[t, value], ...]. Speed never jumps at a key.
export function path(t, K) {
  const n = K.length;
  if (t <= K[0][0]) return K[0][1];
  if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (t > K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, A = [].concat(a), B = [].concat(b);
  const slope = (j, k) => { if (j <= 0 || j >= n - 1) return 0; const p = [].concat(K[j - 1][1])[k], q = [].concat(K[j + 1][1])[k]; return (q - p) / (K[j + 1][0] - K[j - 1][0]); };
  const u2 = u * u, u3 = u2 * u;
  const r = A.map((v, k) => v * (2 * u3 - 3 * u2 + 1) + slope(i, k) * h * (u3 - 2 * u2 + u) + B[k] * (3 * u2 - 2 * u3) + slope(i + 1, k) * h * (u3 - u2));
  return Array.isArray(a) ? r : r[0];
}

export const Q = {
  id: [0, 0, 0, 1],
  axis(x, y, z, a) { const s = sin(a / 2); return [x * s, y * s, z * s, cos(a / 2)]; },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  rot(q, v) { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; },
  slerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = abs(d);
    let u = 1 - t, v = t; if (d < .9995) { const o = acos(d), n = sin(o); u = sin(u * o) / n; v = sin(v * o) / n; } v *= s;
    const r = [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v], l = hypot(r[0], r[1], r[2], r[3]); return [r[0] / l, r[1] / l, r[2] / l, r[3] / l];
  },
  // Rotation whose axes are x, y and z.
  basis([a, b, c], [d, e, f], [g, h, i]) {
    const t = a + e + i;
    if (t > 0) { const s = .5 / sqrt(t + 1); return [(f - h) * s, (g - c) * s, (b - d) * s, .25 / s]; }
    if (a > e && a > i) { const s = 2 * sqrt(1 + a - e - i); return [.25 * s, (d + b) / s, (g + c) / s, (f - h) / s]; }
    if (e > i) { const s = 2 * sqrt(1 + e - a - i); return [(d + b) / s, .25 * s, (h + f) / s, (g - c) / s]; }
    const s = 2 * sqrt(1 + i - a - e); return [(g + c) / s, (h + f) / s, .25 * s, (b - d) / s];
  }
};

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};

export const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  // Position, rotation (quaternion) and uniform scale.
  trs(p, [x, y, z, w], s = 1) {
    return new Float32Array([(1 - 2 * (y * y + z * z)) * s, 2 * (x * y + z * w) * s, 2 * (x * z - y * w) * s, 0, 2 * (x * y - z * w) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z + x * w) * s, 0, 2 * (x * z + y * w) * s, 2 * (y * z - x * w) * s, (1 - 2 * (x * x + y * y)) * s, 0, p[0], p[1], p[2], 1]);
  },
  // Camera at eye with right, up and back axes.
  view: (e, r, u, d) => new Float32Array([r[0], u[0], d[0], 0, r[1], u[1], d[1], 0, r[2], u[2], d[2], 0, -V.dot(r, e), -V.dot(u, e), -V.dot(d, e), 1]),
  // Perspective whose centre is moved on the screen by (sx, sy), in half screens.
  persp(fov, aspect, near, far, sx = 0, sy = 0) { const f = 1 / tan(fov / 2); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]); },
  ortho: (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]),
  point: (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; }
};
