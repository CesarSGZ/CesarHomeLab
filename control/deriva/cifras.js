// DERIVA: how a big number is written: 1,42 B, 379 Qa… and on. Past wave 700 the money goes over 10^21, and it used to come out as «1,47e34» or with all its digits.
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qd', 'Qn', 'Se', 'St', 'Od', 'Nd', 'Vg'];
export function fmt(n) {
  n = Math.floor(n); if (!Number.isFinite(n)) return '∞'; if (n < 0) return `−${fmt(-n)}`; if (n < 1e6) return n.toLocaleString('es-ES');
  let i = 0; while (n >= 999.5 && i < UNITS.length - 1) { n /= 1000; i++; }
  return n >= 1e6 ? '∞' : `${n.toFixed(n < 9.995 ? 2 : n < 99.95 ? 1 : 0).replace('.', ',')}${UNITS[i]}`;
}
