// MUELLE 9: every table and every sum of the game. No page, no clock, no network: the page, the simulator, the tests and the server use this same file.
// A thing is { i: number of its own, k: kind 0-7, c: colour 0-7, n: size 1-9, f: finish 0-3, b: seconds it has been waiting }.
export const SAVE_VERSION = 1;
export const COLORS = [
  { name: 'Rojo', hex: '#b5372d', mark: 'circle' }, { name: 'Naranja', hex: '#cf6f22', mark: 'triangle' }, { name: 'Amarillo', hex: '#d9ac2c', mark: 'square' }, { name: 'Verde', hex: '#4b8a45', mark: 'diamond' },
  { name: 'Turquesa', hex: '#23948f', mark: 'plus' }, { name: 'Azul', hex: '#2f5fa8', mark: 'star' }, { name: 'Violeta', hex: '#71489c', mark: 'hexagon' }, { name: 'Rosa', hex: '#c4648a', mark: 'drop' },
];
export const FINISH = [{ name: 'Normal', x: 1 }, { name: 'Pulido', x: 3, p: 0.05 }, { name: 'Dorado', x: 15, p: 0.007 }, { name: 'Prismático', x: 100, p: 0.0008 }];

// ---------------- The rooms ----------------
// b: what a thing is worth. cost: to open it. u: how dear its improvements are next to what it earns. rule: what only happens there.
export const ROOMS = [
  { id: 'muelle', name: 'Muelle de carga', b: 1, cost: 0, u: 1, tone: '#d99a4a', kinds: ['Caja', 'Bidón', 'Garrafa', 'Herramientas', 'Bombona', 'Taladro', 'Cesta', 'Extintor'], rule: 'Sin reglas raras: el sitio para aprender a ordenar.', open: 'Aquí empieza todo: una cinta, tres baldas y tus manos.' },
  { id: 'biblioteca', name: 'Biblioteca', b: 14, cost: 25000, u: 4, tone: '#c98a54', kinds: ['Tomo', 'Cuaderno', 'Enciclopedia', 'Grimorio', 'Partitura', 'Novela', 'Atlas', 'Códice'], esp: { name: 'Colección', x: 2.5 }, rule: 'Colección: una balda del mismo tipo de libro y con los tomos en orden vale ×2,5 más.', open: 'Los libros de una colonia entera, sin catalogar.' },
  { id: 'frio', name: 'Cámara fría', b: 230, cost: 4.5e7, u: 20, tone: '#8fc6d8', kinds: ['Botiquín', 'Leche', 'Termo', 'Reactivo', 'Suero', 'Conserva', 'Disolvente', 'Nitrógeno'], esp: { name: 'Frescura', x: 3 }, rule: 'Frescura: cuanto menos esperen las cosas, más valen. Una balda recién llegada vale hasta ×3.', open: 'Todo lo que se estropea. Date prisa.' },
  { id: 'terrario', name: 'Terrario', b: 4400, cost: 1.1e11, u: 100, tone: '#8fb468', kinds: ['Aloe', 'Helecho', 'Seta', 'Calatea', 'Cactus', 'Anturio', 'Caracol', 'Medusa'], esp: { name: 'Convivencia', x: 4 }, tag: true, rule: 'Convivencia: cada especie se come a la siguiente de la lista. Una balda con tres especies o más y nadie en peligro vale ×4. Cada vecino comido la baja a la mitad.', open: 'Están vivos, y algunos tienen hambre.' },
  { id: 'boveda', name: 'Bóveda', b: 96000, cost: 2.7e14, u: 500, tone: '#d3b052', kinds: ['Lingote', 'Gema', 'Copa', 'Corona', 'Cofre', 'Ánfora', 'Marmita', 'Ídolo'], esp: { name: 'Equilibrio', x: 4 }, tag: true, rule: 'Equilibrio: el número es el peso. Si las dos mitades de la balda pesan igual, vale ×4.', open: 'Aquí todo pesa. Literalmente.' },
  { id: 'reactor', name: 'Reactor', b: 2.5e6, cost: 1.1e18, u: 2500, tone: '#7fd08a', kinds: ['Barra', 'Medidor', 'Placa', 'Toroide', 'Osciloscopio', 'Prisma', 'Generador', 'Esfera'], esp: { name: 'Cadena crítica', x: 8 }, tag: true, rule: 'Cadena: dos vecinos que suman 10 exactos dan +×1. Toda la balda así vale ×8. Si alguna pareja pasa de 10, se recalienta y vale la mitad.', open: 'Zumba, brilla y no conviene equivocarse.' },
  { id: 'galeria', name: 'Galería', b: 7.2e7, cost: 5.4e21, u: 12000, tone: '#d9cfc0', kinds: ['Jarrón', 'Busto', 'Caballo', 'Ballena', 'Gato', 'León', 'Florero', 'Corcel'], esp: { name: 'Exposición', x: 5 }, tag: true, rule: 'Exposición: aquí un Espejo (igual desde los dos lados) vale ×5 más.', open: 'Arte de doce mundos. Que quede bonito.' },
  { id: 'tiempo', name: 'Archivo del Tiempo', b: 2.7e9, cost: 5e25, u: 60000, tone: '#9a8bd0', kinds: ['Reloj de mesa', 'Despertador', 'Televisor', 'Teléfono', 'Radio', 'Grabadora', 'Portátil', 'Reloj de bolsillo'], esp: { name: 'Eco', x: 6 }, rule: 'Eco: repetir la misma combinación que la balda anterior suma +×0,5, hasta ×6. Y las cosas cambian de color cada 12 segundos mientras esperan en el suelo.', open: 'Nada de aquí dentro se está quieto.' },
];
export const roomOf = id => ROOMS.find(r => r.id === id);

// ---------------- Combinations ----------------
// Each one belongs to an axis: of each axis only the best counts, and the axes multiply.
export const PATTERNS = {
  mono: { name: 'Monocromo', x: 3, axis: 'c', text: 'Todo del mismo color.' },
  rain: { name: 'Arcoíris', x: 7, axis: 'c', text: 'Colores distintos y seguidos, en el orden del arcoíris.' },
  half: { name: 'Dos mitades', x: 1.7, axis: 'c', text: 'Un color a la izquierda y otro a la derecha.' },
  fam: { name: 'Familia', x: 3, axis: 'k', text: 'Todo del mismo tipo.' },
  sort: { name: 'Surtido', x: 2.2, axis: 'k', text: 'Ningún tipo repetido.' },
  asc: { name: 'En orden', x: 1.6, axis: 'n', text: 'Los números suben (o bajan) sin volver atrás.' },
  run: { name: 'Escalera', x: 6, axis: 'n', text: 'Números seguidos: 1, 2, 3, 4, 5…' },
  twin: { name: 'Gemelos', x: 7, axis: 'n', text: 'Todos con el mismo número.' },
  chess: { name: 'Damero', x: 2.4, axis: 'f', text: 'Dos colores que se alternan.' },
  mirror: { name: 'Espejo', x: 4, axis: 'f', text: 'Igual desde los dos lados: mismo color y tipo.' },
  esp: { name: 'Regla de la sala', x: 1, axis: 'e', text: 'Lo que pide cada sala.' },
  obra: { name: 'Obra maestra', x: 4, axis: 'o', text: 'Color, tipo y número a la vez, con combinaciones completas.' },
};
export const patX = (id, lv = 0, base = PATTERNS[id].x) => 1 + (base - 1) * (1 + 0.22 * lv);
export const patCost = lv => Math.ceil(3 * 1.42 ** lv);
const every = (l, f) => { for (let i = 0; i < l.length; i++) if (!f(l[i], i)) return false; return true; };
export const preys = (a, b) => (a.k + 1) % 8 === b.k;
export const eaten = l => { let n = 0; for (let i = 1; i < l.length; i++) if (preys(l[i - 1], l[i]) || preys(l[i], l[i - 1])) n++; return n; };

// What a full shelf says. room: its id ('' for the daily order). lv: levels of each combination. o.eco: how many times in a row; o.fresh: seconds a thing keeps.
export function judge(l, room = '', lv = {}, o = {}) {
  const W = l.length, hits = [], put = (id, name = PATTERNS[id].name, base = PATTERNS[id].x) => { const x = patX(id, lv[id] || 0, base); hits.push({ id, name, x }); return id; };
  const same = k => every(l, q => q[k] === l[0][k]), step = (k, s) => every(l, (q, i) => q[k] === l[0][k] + s * i); let c = '', k = '', n = '', f = '';
  if (!o.gray) { if (same('c')) c = put('mono'); else if (step('c', 1) || step('c', -1)) c = put('rain'); else { let cut = 1; while (cut < W && l[cut].c === l[0].c) cut++; if (cut >= 2 && W - cut >= 2 && every(l.slice(cut), q => q.c === l[cut].c)) c = put('half'); } }
  if (same('k')) k = put('fam'); else if (new Set(l.map(q => q.k)).size === W) k = put('sort');
  if (same('n')) n = put('twin'); else if (step('n', 1) || step('n', -1)) n = put('run'); else if (every(l, (q, i) => !i || q.n >= l[i - 1].n) || every(l, (q, i) => !i || q.n <= l[i - 1].n)) n = put('asc');
  if (c !== 'mono' || k !== 'fam') { if (every(l, (q, i) => q.c === l[W - 1 - i].c && q.k === l[W - 1 - i].k)) f = put('mirror'); else if (!o.gray && c !== 'mono' && W > 3 && every(l, (q, i) => q.c === l[i % 2].c)) f = put('chess'); }
  const R = room && roomOf(room), esp = x => put('esp', R.esp.name, x);
  if (room === 'biblioteca' && k === 'fam' && (n === 'asc' || n === 'run')) esp(2.5);
  else if (room === 'frio') { const a = l.reduce((s, q) => s + Math.max(0, 1 - (q.b || 0) / (o.fresh || 75)), 0) / W; if (a > 0.05) esp(1 + 2 * a); }
  else if (room === 'terrario') { const e = eaten(l); if (e) hits.push({ id: 'bad', name: e > 1 ? `${e} comidos` : 'Uno comido', x: 0.5 ** e }); else if (new Set(l.map(q => q.k)).size >= 3) esp(4); }
  else if (room === 'boveda') { const h = Math.floor(W / 2); let a = 0, b = 0; for (let i = 0; i < h; i++) { a += l[i].n; b += l[W - 1 - i].n; } if (a === b) esp(4); }
  else if (room === 'reactor') { let t = 0, hot = false; for (let i = 1; i < W; i++) { const s = l[i].n + l[i - 1].n; if (s === 10) t++; if (s > 10) hot = true; } if (hot) hits.push({ id: 'bad', name: 'Recalentada', x: 0.5 }); else if (t === W - 1) esp(8); else if (t) esp(1 + t); }
  else if (room === 'galeria' && f === 'mirror') esp(5);
  else if (room === 'tiempo' && o.eco > 0) esp(1 + Math.min(o.ecoMax || 10, o.eco) * 0.5);
  if (c && c !== 'half' && k && (n === 'run' || n === 'twin')) put('obra');
  let mult = 1; for (const h of hits) mult *= h.x; return { hits, mult, sign: hits.filter(h => h.id !== 'esp' && h.id !== 'bad').map(h => h.id).join('+') };
}

// ---------------- Labels: what a robot may put on a shelf ----------------
// { c: '' | 'mono' | 'rain' | 0-7, k: '' | 'fam' | 'sort' | 0-7, n: '' | 'asc' | 'run' | 'twin', e: 1 the rule of the room }. A shelf without a label is only for hands.
export const tagSize = t => (t ? (t.c !== '' ? 1 : 0) + (t.k !== '' ? 1 : 0) + (t.n !== '' ? 1 : 0) + (t.e ? 1 : 0) : 0);
// pool: how many kinds (k), colours (c) and sizes (n) there are.
export function fits(s, t, at, q, pool, room) {
  if (s[at] || !t) return false; const W = s.length;
  if (t.c === 'mono') { for (const o of s) if (o && o.c !== q.c) return false; } else if (t.c === 'rain') { const z = q.c - at; if (z < 0 || z > pool.c - W) return false; for (let i = 0; i < W; i++) if (s[i] && s[i].c - i !== z) return false; } else if (t.c !== '' && q.c !== t.c) return false;
  if (t.k === 'fam') { for (const o of s) if (o && o.k !== q.k) return false; } else if (t.k === 'sort') { for (const o of s) if (o && o.k === q.k) return false; } else if (t.k !== '' && q.k !== t.k) return false;
  if (t.n === 'asc') { for (let i = 0; i < W; i++) if (s[i] && (i < at ? s[i].n > q.n : s[i].n < q.n)) return false; if (Math.abs(at - (q.n - 1) / Math.max(1, pool.n - 1) * (W - 1)) > 1.01) return false; }
  else if (t.n === 'run') { const z = q.n - at; if (z < 1 || z > pool.n - W + 1) return false; for (let i = 0; i < W; i++) if (s[i] && s[i].n - i !== z) return false; } else if (t.n === 'twin') { for (const o of s) if (o && o.n !== q.n) return false; }
  if (t.e) {
    if (room === 'terrario') { const a = s[at - 1], b = s[at + 1]; if ((a && (preys(a, q) || preys(q, a))) || (b && (preys(b, q) || preys(q, b)))) return false; }
    else if (room === 'boveda') { const o = s[W - 1 - at]; if (o && at * 2 !== W - 1 && o.n !== q.n) return false; }
    else if (room === 'reactor') { for (let i = 0; i < W; i++) if (s[i] && s[i].n !== ((i - at) % 2 ? 10 - q.n : q.n)) return false; if (10 - q.n > pool.n) return false; }
    else if (room === 'galeria') { const o = s[W - 1 - at]; if (o && (o.c !== q.c || o.k !== q.k)) return false; }
  } return true;
}
// Whether a label can ever be met with what comes in that room.
export function tagProblem(t, W, pool, room) {
  if (t.c === 'rain' && pool.c < W) return `Hacen falta ${W} colores; llegan ${pool.c}.`; if (t.k === 'sort' && pool.k < W) return `Hacen falta ${W} tipos; llegan ${pool.k}.`; if (t.n === 'run' && pool.n < W) return `Hacen falta números hasta el ${W}; llegan hasta el ${pool.n}.`;
  if (typeof t.c === 'number' && t.c >= pool.c) return 'Ese color aún no llega.'; if (typeof t.k === 'number' && t.k >= pool.k) return 'Ese tipo aún no llega.';
  if (t.e && room === 'boveda' && t.n === 'run') return 'Una escalera nunca pesa igual por los dos lados.'; if (t.e && room === 'boveda' && t.n === 'asc') return 'Con los números en orden no hay equilibrio.'; if (t.e && room === 'reactor' && (t.n === 'run' || t.n === 'asc')) return 'La cadena alterna los números: no pueden ir en orden.';
  if (t.e && room === 'terrario' && t.k !== '' && t.k !== 'sort') return 'Con una sola especie no hay convivencia que premiar.'; if (t.e && room === 'galeria' && (t.c === 'rain' || t.k === 'sort')) return 'Un espejo repite por los dos lados.'; return '';
}

// ---------------- What is bought with credits, in each room ----------------
export const UPS = {
  val: { name: 'Tarifa', text: 'Lo que pagan por cada cosa de esta sala. Cada 25 niveles, el doble.', max: Infinity, c0: 9, g: 1.155 },
  belt: { name: 'Cinta de entrada', text: 'Caen cosas más deprisa.', max: 16, c0: 30, g: 2.7 },
  hold: { name: 'Zona de descarga', text: 'Caben más cosas esperando en el suelo.', max: 8, c0: 90, g: 3.45 },
  rows: { name: 'Baldas', text: 'Una balda más que llenar a la vez.', max: 5, c0: 140, g: 6.9 },
  arms: { name: 'Robots', text: 'Recogen del suelo y colocan solos en las baldas que tengan etiqueta.', max: 6, c0: 260, g: 8.05 },
  quick: { name: 'Motores', text: 'Los robots van más rápido. Desde el nivel 9 vuelan.', max: 16, c0: 320, g: 2.64 },
  bin: { name: 'Triturador', text: 'Si el suelo se llena, deshace solo lo que no sirve y te paga algo.', max: 1, c0: 900, g: 1 },
  pool: { name: 'Catálogo', text: 'Llegan un tipo, un color y un tamaño más, y todo vale un 70 % más.', max: 5, c0: 1500, g: 19.55 },
  brain: { name: 'Lógica', text: 'Una condición más en cada etiqueta.', max: 3, c0: 2600, g: 29.9 },
  wide: { name: 'Balda larga', text: 'Un hueco más en todas las baldas de la sala. Las largas pagan mucho más.', max: 3, c0: 9000, g: 46.0 },
};
export const upCost = (id, room, lv, m = {}) => roomOf(room).b * roomOf(room).u * UPS[id].c0 * UPS[id].g ** lv * (m.cheap || 1) * (m.infl ? 1.03 ** lv * 3 : 1);
export const valX = lv => (1 + 0.3 * lv) * 2 ** Math.floor(lv / 25);
export const shapeOf = r => ({ rows: 3 + r.up.rows, W: 5 + r.up.wide, hold: 6 + r.up.hold, arms: r.up.arms, axes: 1 + r.up.brain });
export const poolOf = r => ({ k: 3 + r.up.pool, c: 3 + r.up.pool, n: Math.min(9, 5 + r.up.pool) });

// ---------------- Blueprints: what stays when moving to another station ----------------
export const TECH = [
  { id: 'precio', name: 'Contratos mejores', text: 'Todo vale un 25 % más por nivel.', max: 40, c: 2, g: 1.33 },
  { id: 'mano', name: 'Buen ojo', text: 'Lo que ordenas a mano vale un 40 % más por nivel.', max: 25, c: 2, g: 1.4 },
  { id: 'racha', name: 'En racha', text: 'La racha a mano puede subir cinco baldas más.', max: 10, c: 4, g: 1.7 },
  { id: 'suerte', name: 'Taller de pulido', text: 'Llegan más cosas pulidas, doradas y prismáticas: un 25 % más por nivel.', max: 20, c: 4, g: 1.5 },
  { id: 'brazos', name: 'Aceite nuevo', text: 'Todos los robots, un 8 % más rápidos por nivel.', max: 12, c: 5, g: 1.6 },
  { id: 'bolsa', name: 'Bandeja grande', text: 'Llevas una cosa más en las manos.', max: 3, c: 4, g: 2.6 },
  { id: 'patines', name: 'Suelas de carrera', text: 'Andas un 8 % más rápido por nivel.', max: 5, c: 3, g: 1.9 },
  { id: 'cinta', name: 'Rodillos finos', text: 'Todas las cintas, un 6 % más rápidas por nivel.', max: 12, c: 5, g: 1.6 },
  { id: 'filtro', name: 'Manifiesto', text: 'Puedes vetar un tipo y un color más en cada sala: dejan de llegar.', max: 4, c: 12, g: 3 },
  { id: 'noche', name: 'Turno de noche', text: 'Con el juego cerrado, dos horas más de trabajo por nivel.', max: 10, c: 5, g: 1.6 },
  { id: 'vigia', name: 'Encargado de noche', text: 'Con el juego cerrado se rinde un 5 % más por nivel.', max: 10, c: 6, g: 1.7 },
  { id: 'tablon', name: 'Tablón grande', text: 'Un pedido más a la vez.', max: 3, c: 20, g: 4 },
  { id: 'propina', name: 'Clientes contentos', text: 'Los pedidos dan un 20 % más de planos por nivel.', max: 10, c: 8, g: 1.7 },
  { id: 'grua', name: 'Grúa de cajas', text: 'Aparecen cajas precintadas un 15 % más a menudo por nivel.', max: 10, c: 8, g: 1.6 },
  { id: 'naves', name: 'Torre de control', text: 'Las naves especiales vienen un 10 % antes y se quedan 8 segundos más por nivel.', max: 8, c: 10, g: 1.7 },
  { id: 'hielo', name: 'Doble aislante', text: 'En la Cámara fría todo aguanta 15 segundos más por nivel.', max: 8, c: 8, g: 1.6 },
  { id: 'eco', name: 'Memoria larga', text: 'El Eco del Archivo puede subir dos escalones más por nivel.', max: 8, c: 30, g: 1.7 },
  { id: 'maestro', name: 'Firma de la casa', text: 'Las Obras maestras valen un 30 % más por nivel.', max: 15, c: 15, g: 1.55 },
];
export const techCost = (t, lv) => Math.ceil(t.c * t.g ** lv);
// Seals: from moving to another station.
export const PERKS = [
  { id: 'fama', name: 'Fama', text: 'Todo vale el doble por nivel.', max: 20, c: 1, g: 2.1 },
  { id: 'fondo', name: 'Fondo de mudanza', text: 'Empiezas cada estación con mucho más dinero.', max: 8, c: 1, g: 2.2 },
  { id: 'equipo', name: 'Equipo fijo', text: 'Cada sala nueva abre ya con un robot más.', max: 3, c: 3, g: 4 },
  { id: 'obra', name: 'Obra ligera', text: 'Todo cuesta un 10 % menos por nivel.', max: 8, c: 3, g: 2 },
  { id: 'plantilla', name: 'Etiquetas guardadas', text: 'Las etiquetas de cada sala se conservan al mudarte.', max: 1, c: 2, g: 1 },
  { id: 'compra', name: 'Encargada de compras', text: 'Compra sola la Tarifa de cada sala. Con el nivel 2, también lo demás.', max: 2, c: 5, g: 6 },
  { id: 'licencia', name: 'Licencias', text: 'Las salas cuestan cinco veces menos por nivel.', max: 5, c: 4, g: 2.4 },
  { id: 'delineante', name: 'Delineantes', text: 'Ganas un 25 % más de planos por nivel.', max: 8, c: 4, g: 2 },
  { id: 'arqueologa', name: 'Olfato', text: 'Las cajas traen reliquias un 20 % más a menudo por nivel.', max: 6, c: 6, g: 2 },
  { id: 'oro', name: 'Manos de oro', text: 'Lo hecho a mano vale el doble por nivel.', max: 8, c: 3, g: 2.2 },
  { id: 'jefa', name: 'Jefatura de pista', text: 'Las naves especiales se aprovechan solas, y duran la mitad más.', max: 1, c: 25, g: 1 },
  { id: 'sello', name: 'Notaría', text: 'Consigues un 15 % más de sellos por nivel.', max: 10, c: 10, g: 2 },
];
export const perkCost = (t, lv) => Math.ceil(t.c * t.g ** lv);
// Stars: from raising the category of the whole company.
export const STARS = [
  { id: 'imperio', name: 'Imperio', text: 'Todo vale el triple por nivel.', max: 40, c: 1, g: 1.6 },
  { id: 'legado', name: 'Legado', text: 'Consigues un 50 % más de sellos por nivel.', max: 12, c: 1, g: 1.8 },
  { id: 'archivo', name: 'Archivo central', text: 'Conservas un 15 % de los planos gastados por nivel al subir de categoría.', max: 5, c: 2, g: 2 },
  { id: 'academia', name: 'Academia', text: 'Cada combinación empieza con dos niveles más.', max: 10, c: 2, g: 1.7 },
  { id: 'lanzadera', name: 'Lanzadera propia', text: 'Empiezas cada estación con una sala más ya abierta.', max: 7, c: 2, g: 1.8 },
  { id: 'enjambre', name: 'Enjambre', text: 'Todos los robots, un 20 % más rápidos por nivel.', max: 6, c: 3, g: 1.9 },
];
export const starCost = (t, lv) => Math.ceil(t.c * t.g ** lv);

// ---------------- Odd stations: a law while one is there, a prize for ever ----------------
export const LAWS = [
  { id: 'manos', name: 'Huelga de robots', text: 'No hay robots: todo a mano.', prize: 'Lo hecho a mano, ×1,6', goal: 2e6 },
  { id: 'gris', name: 'Estación gris', text: 'Los colores no puntúan.', prize: 'Familia, Surtido y números, ×1,3', goal: 5e8 },
  { id: 'chica', name: 'Techo bajo', text: 'Tres baldas por sala, ni una más.', prize: 'Baldas largas, ×1,4', goal: 5e8 },
  { id: 'caos', name: 'Aduana abierta', text: 'Llega todo el catálogo desde el primer día.', prize: 'Todo, ×1,35', goal: 1e9 },
  { id: 'lenta', name: 'Gravedad alta', text: 'Las cintas van a la mitad.', prize: 'Las cintas, un 6 % más rápidas', goal: 1e9 },
  { id: 'corta', name: 'Tres salas', text: 'Solo se pueden abrir tres salas.', prize: 'Las tres primeras salas, ×2,5', goal: 3e8 },
  { id: 'cara', name: 'Inflación', text: 'Todo cuesta el triple y sube más rápido.', prize: 'Todo cuesta un 6 % menos', goal: 1e9 },
];
export const SEAL_POW = 0.12, LAW_TIERS = 5; export const lawGoal = (l, tier) => l.goal * 300 ** tier;

// ---------------- Relics ----------------
export const SETS = [
  { id: 'colonos', name: 'Los primeros colonos', items: ['Bota de la llegada', 'Bandera rota', 'Radio de cuerda', 'Taza de la capitana', 'Mapa equivocado', 'Primera llave inglesa'] },
  { id: 'letras', name: 'Biblioteca perdida', items: ['Libro sin título', 'Pluma de fénix mecánico', 'Tintero infinito', 'Carta que nunca llegó', 'Gafas de la archivera', 'Marcapáginas de oro'] },
  { id: 'hielo', name: 'Lo que guardaba el hielo', items: ['Colmillo de glaciar', 'Flor congelada', 'Huevo dormido', 'Farol azul', 'Copo eterno', 'Trineo diminuto'] },
  { id: 'bichos', name: 'Zoo imposible', items: ['Caparazón estelar', 'Pluma sin pájaro', 'Crisálida de cristal', 'Coral que canta', 'Ojo de ámbar', 'Semilla que late'] },
  { id: 'tesoro', name: 'Botín del corsario', items: ['Moneda de dos caras', 'Corona abollada', 'Copa del motín', 'Brújula mentirosa', 'Diamante negro', 'Llave maestra'] },
  { id: 'atomo', name: 'Laboratorio 6', items: ['Átomo de bolsillo', 'Bombilla perpetua', 'Imán solitario', 'Gota de sol', 'Matraz sellado', 'Tornillo cuántico'] },
  { id: 'arte', name: 'Colección Umbra', items: ['Máscara que sonríe', 'Lienzo en blanco', 'Escultura inacabada', 'Bailarina de hierro', 'Espejo sin reflejo', 'Marco vacío'] },
  { id: 'horas', name: 'Fuera del tiempo', items: ['Reloj que va hacia atrás', 'Arena de mañana', 'Calendario de 13 meses', 'Vela apagada mañana', 'Cometa atrapado', 'Fotografía de tu futuro'] },
];
export const RELICS = SETS.flatMap((s, i) => s.items.map((name, j) => ({ id: i * 6 + j, set: i, j, name })));
export const CRATES = [{ name: 'Caja de cartón', relic: 0.1, mins: 4, plans: 2 }, { name: 'Caja de acero', relic: 0.3, mins: 12, plans: 6 }, { name: 'Caja fuerte', relic: 0.7, mins: 40, plans: 18 }, { name: 'Caja de otro mundo', relic: 1, mins: 150, plans: 60 }];

// ---------------- Medals ----------------
const ONE = [['Obras maestras', 'Obra maestra'], ['Espejos', 'Espejo'], ['reliquias distintas', 'reliquia'], ['veces', 'vez'], ['almacenes abandonados', 'almacén abandonado'], ['pedidos del', 'pedido del'], ['almacenes', 'almacén'], ['naves especiales', 'nave especial'], ['cosas prismáticas', 'cosa prismática'], ['estaciones raras', 'estación rara']];
const track = (id, name, text, goals, get) => goals.map((g, i) => ({ id: `${id}${i}`, name: `${name} ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i]}`, text: g === 1 ? ONE.reduce((t, [a, b]) => t.replace(a, b), text.replace('#', '1')) : text.replace('#', fmt(g)), goal: g, get }));
export function fmt(v) { if (!Number.isFinite(v)) return '∞'; const s = v < 0 ? '−' : '', a = Math.abs(v); if (a < 1000) return s + (a < 10 && a % 1 > 0.049 ? a.toFixed(1).replace('.', ',') : String(Math.floor(a + 1e-9))); let e = Math.floor(Math.log10(a) / 3 + 1e-12), m = a / 1000 ** e; if (m >= 999.5) { m /= 1000; e++; } const U = ['', 'K', 'M', 'B', 'T'], u = e < 5 ? U[e] : String.fromCharCode(97 + Math.floor((e - 5) / 26) % 26, 97 + (e - 5) % 26); return `${s}${(m < 10 ? m.toFixed(2) : m < 100 ? m.toFixed(1) : m.toFixed(0)).replace('.', ',')} ${u}`; }
const st = k => S => S.st[k] || 0;
export const MEDALS = [
  ...track('bal', 'Todo en su sitio', 'Completa # baldas.', [10, 100, 1000, 1e4, 1e5, 1e6], st('ship')), ...track('man', 'A mano', 'Completa # baldas a mano.', [10, 50, 250, 1000, 4000, 15000], st('hand')),
  ...track('din', 'Caja fuerte', 'Gana # créditos en total.', [1e4, 1e7, 1e11, 1e16, 1e24, 1e36, 1e52, 1e75], S => S.all), ...track('obr', 'Artista', 'Consigue # Obras maestras.', [1, 25, 250, 2500, 25000, 250000], S => S.pat.obra || 0),
  ...track('rai', 'Arcoíris', 'Completa # Arcoíris.', [1, 50, 1000, 20000], S => S.pat.rain || 0), ...track('run', 'Peldaño a peldaño', 'Completa # Escaleras.', [5, 100, 2000, 40000], S => S.pat.run || 0), ...track('mir', 'Simetría', 'Completa # Espejos.', [1, 40, 600, 8000], S => S.pat.mirror || 0),
  ...track('ped', 'Buen servicio', 'Entrega # pedidos.', [3, 25, 100, 400, 1500], st('orders')), ...track('caj', 'Desprecintar', 'Abre # cajas.', [3, 30, 150, 700, 3000], st('crates')), ...track('rel', 'Museo', 'Encuentra # reliquias distintas.', [1, 6, 16, 32, 48], S => Object.keys(S.rel).length),
  ...track('cat', 'Catálogo', 'Descubre # fichas del catálogo.', [12, 40, 90, 150, 220, 256], S => catCount(S)), ...track('tra', 'Mudanza', 'Múdate # veces.', [1, 3, 8, 20, 50], st('moves')), ...track('cat2', 'Categoría', 'Sube # veces de categoría.', [1, 3, 7, 15], st('rises')),
  ...track('res', 'Rescate', 'Ordena # almacenes abandonados.', [1, 10, 40, 100, 200, 400], S => S.resc.n), ...track('rac', 'En racha', 'Llega a una racha de #.', [5, 15, 30, 50], st('racha')), ...track('dia', 'Pedido del día', 'Juega # pedidos del día.', [1, 7, 30, 100], st('daily')),
  ...track('vis', 'Buena vecindad', 'Visita # almacenes.', [1, 10, 50], st('visits')), ...track('nav', 'Pista libre', 'Aprovecha # naves especiales.', [1, 20, 100, 400], st('ships')), ...track('pri', 'Prisma', 'Coloca # cosas prismáticas.', [1, 20, 200, 2000], st('prism')), ...track('ley', 'Forastero', 'Supera # estaciones raras.', [1, 5, 12, 22, 35], S => Object.values(S.laws).reduce((a, b) => a + b, 0)),
];

// ---------------- Feats: played in an odd way on purpose ----------------
// Each one is worth 4 % of everything, for ever. `run` is what has been done since the last move. hide: nobody says how until it is done.
const quickRoom = (room, mins) => ({ id: `veloz-${room}`, set: 'reloj', name: `${ROOMS.find(r => r.id === room).name} contrarreloj`, text: `Abre ${ROOMS.find(r => r.id === room).name} antes de ${mins < 60 ? `${mins} minutos` : `${String(mins / 60).replace('.', ',')} ${mins === 60 ? 'hora' : 'horas'}`} desde que llegas a la estación.`, room, mins });
export const FEAT_SETS = { reloj: 'Contrarreloj', pelo: 'A pelo', mal: 'Todo mal', fino: 'Pulso de cirujano', raro: 'Cosas que pasan' };
export const FEATS = [
  quickRoom('biblioteca', 8), quickRoom('frio', 25), quickRoom('terrario', 60), quickRoom('boveda', 90), quickRoom('reactor', 120), quickRoom('galeria', 150), quickRoom('tiempo', 180),
  { id: 'expres', set: 'reloj', name: 'Ni deshago las maletas', text: 'Múdate antes de 15 minutos en una estación.' }, { id: 'cinco', set: 'reloj', name: 'Manos rápidas', text: 'Completa 5 baldas a mano, todas con combinación, en 60 segundos.' }, { id: 'diez', set: 'reloj', name: 'Pulpo', text: 'Completa 10 baldas a mano, todas con combinación, en 90 segundos.' },
  { id: 'pelo1', set: 'pelo', name: 'Con lo puesto', text: 'Abre la Biblioteca sin comprar ni una mejora en esa estación.' }, { id: 'pelo2', set: 'pelo', name: 'Ascetismo', text: 'Abre la Cámara fría sin comprar ni una mejora en esa estación.' }, { id: 'pelo3', set: 'pelo', name: 'No necesito nada', text: 'Abre el Terrario sin comprar ni una mejora en esa estación.' },
  { id: 'sinbrazos', set: 'pelo', name: 'Todo a mano', text: 'Abre el Terrario sin que un robot coloque una sola cosa en esa estación.' }, { id: 'sintarifa', set: 'pelo', name: 'Precio de amigo', text: 'Abre la Cámara fría sin subir nunca la Tarifa.' }, { id: 'sintirar', set: 'pelo', name: 'Aquí no se tira nada', text: 'Completa 100 baldas en una estación sin triturar ni una cosa.' }, { id: 'sinpedidos', set: 'pelo', name: 'Persiana bajada', text: 'Abre el Terrario sin entregar ningún pedido en esa estación.' },
  { id: 'mal10', set: 'mal', name: 'Qué desastre', text: 'Completa 10 baldas seguidas a mano sin ninguna combinación.' }, { id: 'mal40', set: 'mal', name: 'Ni queriendo', text: 'Completa 40 baldas seguidas a mano sin ninguna combinación.' }, { id: 'malsala', set: 'mal', name: 'El peor almacén de la galaxia', text: 'Abre la Biblioteca sin haber hecho ni una sola combinación en esa estación.' }, { id: 'malsala2', set: 'mal', name: 'Clausurado por Sanidad', text: 'Abre la Cámara fría sin haber hecho ni una sola combinación en esa estación.' },
  { id: 'banquete', set: 'mal', name: 'Banquete', text: 'Consigue cuatro comidos en una sola balda del Terrario.' }, { id: 'fusion', set: 'mal', name: 'Eso no debería brillar', text: 'Recalienta 25 baldas del Reactor a mano.' }, { id: 'caducado', set: 'mal', name: 'Huele raro', text: 'Envía una balda de la Cámara fría con todo caducado hace más de cinco minutos.' }, { id: 'tirar', set: 'mal', name: 'Síndrome contrario a Diógenes', text: 'Tritura a mano 300 cosas en una estación.' }, { id: 'tiraroro', set: 'mal', name: 'Me duele a mí más que a ti', text: 'Tritura a mano una cosa prismática.' },
  { id: 'x100', set: 'fino', name: 'Por cien', text: 'Una balda a mano con un multiplicador de ×100.' }, { id: 'x1000', set: 'fino', name: 'Por mil', text: 'Una balda a mano con un multiplicador de ×1000.' }, { id: 'x10000', set: 'fino', name: 'Por diez mil', text: 'Una balda a mano con un multiplicador de ×10 000.' }, { id: 'clones', set: 'fino', name: 'Clones', text: 'A mano: mismo color, mismo tipo y mismo número en toda la balda.' }, { id: 'clones8', set: 'fino', name: 'El ejército de clones', text: 'Lo mismo, en una balda de ocho.' }, { id: 'obras5', set: 'fino', name: 'En estado de gracia', text: 'Cinco Obras maestras seguidas a mano.' }, { id: 'manias', set: 'fino', name: 'Manías', text: 'Quince baldas seguidas a mano, todas del mismo color.' }, { id: 'racha50', set: 'fino', name: 'Imparable', text: 'Haz 60 baldas seguidas a mano con combinación, sin dejar que se enfríe la racha.' }, { id: 'arco8', set: 'fino', name: 'El arcoíris entero', text: 'A mano: los ocho colores en orden en una balda de ocho.' }, { id: 'rescatefino', set: 'fino', name: 'Ni un movimiento de más', text: 'Ordena un almacén abandonado con los movimientos justos.' }, { id: 'rescateya', set: 'fino', name: 'Visto y no visto', text: 'Ordena un almacén abandonado de 4 baldas o más en 45 segundos.' }, { id: 'diaria', set: 'fino', name: 'Buen día', text: 'Llega a 1500 puntos en el pedido del día.' },
  { id: 'dorada', set: 'raro', name: 'Todo lo que brilla', text: 'Una balda entera de cosas doradas.' }, { id: 'prisma', set: 'raro', name: 'Luz blanca', text: 'Una balda entera de cosas prismáticas.' }, { id: 'casi', set: 'raro', name: 'A falta de una', text: 'Ten a la vez cuatro baldas o más a falta de una sola cosa.', hide: true }, { id: 'siesta', set: 'raro', name: 'Buenos días', text: 'Vuelve después de ocho horas cerrado.' }, { id: 'escoba', set: 'raro', name: 'Como una patena', text: 'Deja el suelo y todas las baldas vacías, con 50 baldas ya enviadas.', hide: true }, { id: 'curioso', set: 'raro', name: '¿Y esto qué hace?', text: 'Lleva la misma cosa de un sitio a otro veinte veces.', hide: true }, { id: 'treces', set: 'raro', name: 'Martes', text: 'Envía a mano una balda cuyos números sumen 13.', hide: true }, { id: 'paciencia', set: 'raro', name: 'Paciencia infinita', text: 'Deja una cosa esperando en el suelo una hora entera de juego.', hide: true },
];

// ---------------- The foreman's list: one thing after another, from the first minute ----------------
const R = (S, i) => S.rooms[ROOMS[i].id], ups = (S, k) => Math.max(0, ...Object.values(S.rooms).map(r => r.up[k]));
export const STEPS = [
  { t: 'Completa una balda', d: 'Coge cosas del suelo, llévalas a la estantería y déjalas en los huecos.', get: S => S.st.ship, goal: 1, cr: 30 },
  { t: 'Una balda de un solo color', d: 'Monocromo: cinco cosas del mismo color pagan el triple.', get: S => S.pat.mono || 0, goal: 1, cr: 60 },
  { t: 'Una balda con números en orden', d: 'De menor a mayor, o al revés. Fíjate en el número de la chapa.', get: S => (S.pat.asc || 0) + (S.pat.run || 0), goal: 1, cr: 80 },
  { t: 'Sube la Tarifa a nivel 5', d: 'En el mostrador de mejoras, o con «Mejorar», sube la Tarifa del muelle.', get: S => R(S, 0).up.val, goal: 5, cr: 100 },
  { t: 'Una Familia', d: 'Cinco cosas del mismo tipo. Si además son del mismo color, se multiplican las dos.', get: S => S.pat.fam || 0, goal: 1, cr: 150 },
  { t: 'Compra una balda más', d: 'Más baldas, más combinaciones a medias a la vez.', get: S => ups(S, 'rows'), goal: 1, cr: 200 },
  { t: 'Compra un robot', d: 'Ordenará por ti en cuanto le digas cómo.', get: S => ups(S, 'arms'), goal: 1, cr: 300 },
  { t: 'Pon una etiqueta en una balda', d: 'Apunta a la pantalla que hay sobre una balda y elige, por ejemplo, un color. Los robots solo tocan baldas con etiqueta.', get: S => Object.values(S.rooms).some(r => r.tags.some(Boolean)) ? 1 : 0, goal: 1, cr: 300 },
  { t: 'Compra el triturador', d: 'Sin él, el suelo se llena cuando nada sirve.', get: S => ups(S, 'bin'), goal: 1, cr: 500, pl: 2 },
  { t: 'Entrega un pedido', d: 'Los clientes piden baldas concretas y pagan con planos.', get: S => S.st.orders, goal: 1, pl: 4 },
  { t: 'Mejora una combinación', d: 'Los clientes pagan con planos. Gástalos en «Planos»: esa clase de balda pagará más para siempre.', get: S => Object.keys(S.plv).length + Object.keys(S.tech).length, goal: 1, box: 0 },
  { t: 'Abre la Biblioteca', d: 'Cada sala tiene su regla y vale mucho más que la anterior.', get: S => (R(S, 1) ? 1 : 0), goal: 1, box: 1 },
  { t: 'Una Escalera', d: 'Cinco números seguidos, en su sitio.', get: S => S.pat.run || 0, goal: 1, pl: 5 },
  { t: 'Aprovecha una nave especial', d: 'De vez en cuando atraca una con carga a elegir. Avisa arriba.', get: S => S.st.ships || 0, goal: 1, pl: 5 },
  { t: 'Rescata un almacén abandonado', d: 'Está en «Retos»: ordénalo sin prisa, cambiando cosas de sitio.', get: S => S.resc.n, goal: 1, box: 1 },
  { t: 'Amplía el catálogo de una sala', d: 'Más tipos, colores y tamaños: más difícil y mejor pagado.', get: S => ups(S, 'pool'), goal: 1, pl: 6 },
  { t: 'Una Obra maestra', d: 'Color, tipo y número a la vez. La más rara y la mejor pagada.', get: S => S.pat.obra || 0, goal: 1, box: 2 },
  { t: 'Abre la Cámara fría', d: 'Aquí la prisa paga.', get: S => (R(S, 2) ? 1 : 0), goal: 1, box: 1 },
  { t: 'Enseña una reliquia', d: 'Salen de las cajas. Dan ventajas para siempre y puedes exponerlas en la nave.', get: S => Object.keys(S.rel).length, goal: 1, pl: 8 },
  { t: 'Juega el pedido del día', d: 'La misma carga para todos. ¿Quién la ordena mejor?', get: S => S.st.daily || 0, goal: 1, box: 1 },
  { t: 'Múdate a otra estación', d: 'Empiezas de cero, pero con sellos: valen para siempre y todo irá mucho más deprisa.', get: S => S.st.moves || 0, goal: 1, box: 2 },
  { t: 'Abre el Terrario', d: 'Cuidado con quién pones al lado de quién.', get: S => (R(S, 3) ? 1 : 0), goal: 1, box: 2 },
  { t: 'Abre la Bóveda', d: 'El peso, repartido.', get: S => (R(S, 4) ? 1 : 0), goal: 1, box: 2 },
  { t: 'Supera una estación rara', d: 'Al mudarte puedes elegir una con una ley extraña. El premio es para siempre.', get: S => Object.values(S.laws).reduce((a, b) => a + b, 0), goal: 1, box: 2 },
  { t: 'Abre el Reactor', d: 'Vecinos que suman diez.', get: S => (R(S, 5) ? 1 : 0), goal: 1, box: 2 },
  { t: 'Completa una colección de reliquias', d: 'Seis de la misma vitrina.', get: S => setsDone(S), goal: 1, box: 3 },
  { t: 'Abre la Galería', d: 'Simetría o nada.', get: S => (R(S, 6) ? 1 : 0), goal: 1, box: 3 },
  { t: 'Abre el Archivo del Tiempo', d: 'La última puerta de la estación.', get: S => (R(S, 7) ? 1 : 0), goal: 1, box: 3 },
  { t: 'Sube de categoría', d: 'Cambia tus sellos por estrellas. Empieza la segunda vida del almacén.', get: S => S.st.rises || 0, goal: 1, box: 3 },
];

// ---------------- Clients ----------------
export const CLIENTS = [['Orla', 'capitana de la Garza'], ['Bruno Sal', 'cocinero de la cubierta 4'], ['La doctora Ngai', 'enfermería'], ['Tío Volta', 'chatarrero'], ['Irune', 'archivera'], ['Los gemelos Kade', 'contrabando legal'], ['Madame Ruis', 'coleccionista'], ['Unidad 77', 'robot de aduanas']];
export const SHIPS = [
  { id: 'color', name: 'Carga de un color', text: 'Todo llega del mismo color.' }, { id: 'tipo', name: 'Carga de un tipo', text: 'Todo llega del mismo tipo.' }, { id: 'brillo', name: 'Carga pulida', text: 'Lo pulido, dorado y prismático sale quince veces más.' },
  { id: 'prisa', name: 'Descarga urgente', text: 'La cinta y los robots van al doble.' }, { id: 'pago', name: 'Cliente rico', text: 'Todo lo que envíes vale el triple.' }, { id: 'escalera', name: 'Carga numerada', text: 'Los números llegan seguidos, uno detrás de otro.' },
];

// ---------------- A saved game ----------------
export const catCount = S => Object.values(S.cat).reduce((a, m) => a + (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1), 0);
export const newRun = () => ({ t: 0, buys: 0, val: 0, combo: 0, robot: 0, bin: 0, orders: 0, ship: 0, bad: 0, badRow: 0, hot: 0, obra: 0, tone: -1, toneRow: 0, good: 0, toss: 0 });
export const setsDone = S => SETS.filter((_, i) => SETS[i].items.every((__, j) => S.rel[i * 6 + j])).length;
// What the collection makes everything worth, part by part: the pages show it and the game multiplies by it.
export const bonusOf = S => { const rel = (1 + 0.04 * Object.values(S.rel).reduce((a, n) => a + n, 0)) * 1.5 ** setsDone(S), cat = 1 + 0.01 * catCount(S), med = (1 + 0.02 * S.med.length) * (1 + 0.04 * S.feats.length); return { rel, cat, med, all: rel * cat * med }; };
// What is worth buying first with blueprints: what each one adds to the income for what it costs. Among what can be paid; without money for anything, the cheapest good one.
export function bestPlan(S, plv = {}) {
  const n = Object.values(S.pat).reduce((a, k) => a + k, 0), l = [{ tab: 1, id: 'precio', name: TECH[0].name, cost: techCost(TECH[0], S.tech.precio || 0), up: 0.25 }];
  if ((S.tech.precio || 0) >= TECH[0].max) l.pop(); if (n) for (const id in PATTERNS) if (id !== 'esp' && S.pat[id]) { const L = plv[id] ?? (S.plv[id] || 0); l.push({ tab: 0, id, name: PATTERNS[id].name, cost: patCost(S.plv[id] || 0), up: S.pat[id] / n * (patX(id, L + 1) / patX(id, L) - 1) }); }
  const can = l.filter(q => q.cost <= S.pl), b = (can.length ? can : l).sort((a, b) => b.up / b.cost - a.up / a.cost)[0]; return b ? { ...b, can: can.length > 0 } : null;
}
export const newRoom = (arms = 0) => ({ up: { val: 0, belt: 0, hold: 0, rows: 0, arms, quick: 0, bin: 0, pool: 0, brain: 0, wide: 0 }, sh: [], tags: [], hand: [], q: [], off: { k: [], c: [] }, t: -12, rate: 0, age: 0, eco: 0, sign: '' });
export const LOOKS = { floor: ['El de la sala', 'Hormigón', 'Mármol negro', 'Terrazo', 'Acero', 'Roble'], light: ['Cálida', 'Blanca', 'Atardecer', 'Azul noche', 'Verde agua'], wall: ['La de la sala', 'Ladrillo', 'Madera oscura', 'Panel de nave', 'Azulejo', 'Yeso'] };
// What sometimes goes by outside and nobody will believe. Seen when one points at it and presses.
export const EGGS = [
  { id: 'pato', name: 'El patito perdido', text: 'Se cayó de un carguero de juguetes hace treinta años. Sigue flotando.', hint: 'Amarillo. Muy grande.' }, { id: 'coche', name: 'Un descapotable', text: 'Lleva el intermitente puesto desde Marte.', hint: 'Alguien va conduciendo por donde no hay carretera.' },
  { id: 'gato', name: 'Gato astronauta', text: 'Tiene casco, mochila y ninguna prisa.', hint: 'Dicen que se oye maullar al vacío.' }, { id: 'tetera', name: 'La tetera', text: 'Un filósofo dijo que estaba ahí y que nadie podría demostrar lo contrario. Tú sí.', hint: 'Hora de merendar.' },
  { id: 'ovni', name: 'Ellos', text: 'Se quedaron mirando tus estanterías. Parecían impresionados.', hint: 'Vienen, miran y se van muy deprisa.' }, { id: 'ballena', name: 'La ballena', text: 'Cruza el sistema una vez al año. Nadie sabe adónde va.', hint: 'Nada donde no hay agua.' },
  { id: 'monolito', name: 'El monolito', text: 'Mide exactamente uno por cuatro por nueve. No es casualidad.', hint: 'Negro, liso y callado.' }, { id: 'busto', name: 'Una cabeza de mármol', text: 'El resto de la estatua debe de andar cerca.', hint: 'Te mira. Y no tiene cuerpo.' },
];
export const newSave = (seed = 1) => ({ v: SAVE_VERSION, rng: seed | 0, next: 1, name: 'Muelle 9', cr: 0, tot: 0, all: 0, pl: 0, plUsed: 0, seals: 0, sealsAll: 0, stars: 0, starsAll: 0, rooms: { muelle: newRoom() }, kept: {}, pat: {}, plv: {}, tech: {}, perk: {}, star: {}, rel: {}, cat: {}, laws: {}, law: '', box: [0, 0, 0, 0], luck: 0, med: [], feats: [], run: newRun(), step: 0, orders: [], orderT: 0, ship: null, shipT: 240, resc: { n: 0, stars: 0 }, look: { floor: 0, light: 0, wall: 0, top: [] }, auto: { val: 1, all: 1 }, day: { d: '', best: 0, tries: 0, paid: '' }, gift: '', eggs: [], st: { ship: 0, hand: 0, orders: 0, crates: 0 }, played: 0, at: 0 });

const num = (v, a, b, d = a) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), int = (v, a, b, d = a) => Math.floor(num(v, a, b, d)), BIG = 1e300;
const thing = q => (q && typeof q === 'object' && Number.isInteger(q.k) && Number.isInteger(q.c) ? { i: int(q.i, 0, 1e15), k: int(q.k, 0, 7), c: int(q.c, 0, 7), n: int(q.n, 1, 9, 1), f: int(q.f, 0, 3), b: num(q.b, 0, 1e6, 0) } : null);
const pickOf = (v, names) => (names.includes(v) ? v : Number.isInteger(v) && v >= 0 && v < 8 ? v : ''), tagOf = t => { if (!t || typeof t !== 'object') return null; const o = { c: pickOf(t.c, ['mono', 'rain']), k: pickOf(t.k, ['fam', 'sort']), n: ['asc', 'run', 'twin'].includes(t.n) ? t.n : '', e: t.e ? 1 : 0 }; return tagSize(o) ? o : null; };
const levels = (o, list) => { const r = {}; for (const t of list) { const v = int(o?.[t.id], 0, t.max === Infinity ? 1e5 : t.max); if (v) r[t.id] = v; } return r; };
export const cleanText = (v, n = 24) => String(v ?? '').replace(/[^\p{L}\p{N} .,'’\-!¡?¿&ºª#]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
function cleanRoom(r) {
  const o = newRoom(); for (const k in UPS) o.up[k] = int(r?.up?.[k], 0, UPS[k].max === Infinity ? 1e5 : UPS[k].max); const { rows, W, hold } = shapeOf(o);
  for (let s = 0; s < rows; s++) { const l = Array.isArray(r?.sh?.[s]) ? r.sh[s] : []; o.sh.push(Array.from({ length: W }, (_, i) => thing(l[i]))); if (o.sh[s].every(Boolean)) o.sh[s] = Array(W).fill(null); o.tags.push(tagOf(r?.tags?.[s])); o.hand.push(int(r?.hand?.[s], 0, W)); }
  o.q = (Array.isArray(r?.q) ? r.q : []).map(thing).filter(Boolean).slice(0, hold + 8); for (const k of ['k', 'c']) o.off[k] = [...new Set((Array.isArray(r?.off?.[k]) ? r.off[k] : []).filter(v => Number.isInteger(v) && v >= 0 && v < 8))].slice(0, 4);
  o.rate = num(r?.rate, 0, BIG); o.age = num(r?.age, 0, 1e9); o.eco = int(r?.eco, 0, 99); o.sign = String(r?.sign || '').slice(0, 60); o.t = num(r?.t, 0, 60); return o;
}
// Whatever comes from outside is put right; what is not a game at all is null.
export function cleanSave(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x) || !Number.isInteger(x.v) || x.v < 1 || x.v > SAVE_VERSION || !x.rooms || typeof x.rooms !== 'object' || !x.st || typeof x.st !== 'object') return null; const S = newSave(int(x.rng, -2147483648, 2147483647, 1));
  S.next = int(x.next, 1, 1e15, 1); S.name = cleanText(x.name) || 'Muelle 9'; for (const k of ['cr', 'tot', 'all', 'pl', 'plUsed', 'seals', 'sealsAll', 'stars', 'starsAll', 'luck', 'played', 'at']) S[k] = num(x[k], 0, BIG); S.rooms = {}; for (const r of ROOMS) if (x.rooms[r.id] || r.id === 'muelle') S.rooms[r.id] = cleanRoom(x.rooms[r.id]);
  for (const r of ROOMS) if (Array.isArray(x.kept?.[r.id])) S.kept[r.id] = x.kept[r.id].slice(0, 8).map(tagOf); for (const p in PATTERNS) { const n = int(x.pat?.[p], 0, 1e15), l = int(x.plv?.[p], 0, 500); if (n) S.pat[p] = n; if (l) S.plv[p] = l; }
  S.tech = levels(x.tech, TECH); S.perk = levels(x.perk, PERKS); S.star = levels(x.star, STARS); for (const r of RELICS) { const n = int(x.rel?.[r.id], 0, 5); if (n) S.rel[r.id] = n; } for (const r of ROOMS) for (let k = 0; k < 8; k++) { const id = `${r.id}${k}`, m = int(x.cat?.[id], 0, 15); if (m) S.cat[id] = m; }
  for (const l of LAWS) { const n = int(x.laws?.[l.id], 0, LAW_TIERS); if (n) S.laws[l.id] = n; } S.law = LAWS.some(l => l.id === x.law) ? x.law : ''; S.box = [0, 1, 2, 3].map(i => int(x.box?.[i], 0, 1e6)); S.med = MEDALS.map(m => m.id).filter(id => Array.isArray(x.med) && x.med.includes(id)); S.feats = FEATS.map(f => f.id).filter(id => Array.isArray(x.feats) && x.feats.includes(id)); for (const k in S.run) S.run[k] = num(x.run?.[k], k === 'tone' ? -1 : 0, BIG, S.run[k]); S.step = int(x.step, 0, STEPS.length);
  S.orders = (Array.isArray(x.orders) ? x.orders : []).filter(o => o && S.rooms[o.r] && PATTERNS[o.p]).slice(0, 6).map(o => ({ who: int(o.who, 0, CLIENTS.length - 1), r: o.r, p: o.p, n: int(o.n, 1, 99, 1), got: int(o.got, 0, 99), pl: int(o.pl, 0, 1e9), mins: num(o.mins, 0, 999), box: int(o.box, -1, 3, -1) })); S.orderT = num(x.orderT, 0, 600);
  if (x.ship && SHIPS.some(s => s.id === x.ship.id)) S.ship = { id: x.ship.id, left: num(x.ship.left, 0, 600), v: int(x.ship.v, 0, 7) }; S.shipT = num(x.shipT, 0, 3600, 240); S.resc = { n: int(x.resc?.n, 0, 1e5), stars: int(x.resc?.stars, 0, 3e5) };
  for (const k in LOOKS) S.look[k] = int(x.look?.[k], 0, LOOKS[k].length - 1); S.look.top = (Array.isArray(x.look?.top) ? x.look.top : []).filter(id => S.rel[id]).slice(0, 6); S.auto = { val: x.auto?.val ? 1 : 0, all: x.auto?.all ? 1 : 0 };
  S.day = { d: String(x.day?.d || '').slice(0, 10), best: int(x.day?.best, 0, 1e12), tries: int(x.day?.tries, 0, 99), paid: String(x.day?.paid || '').slice(0, 10) }; S.gift = String(x.gift || '').slice(0, 10); S.eggs = EGGS.map(e => e.id).filter(id => Array.isArray(x.eggs) && x.eggs.includes(id)); for (const k of ['ship', 'hand', 'orders', 'crates', 'moves', 'rises', 'racha', 'daily', 'visits', 'ships', 'prism', 'best', 'secs']) { const n = num(x.st[k], 0, BIG); if (n) S.st[k] = n; } for (const k of ['ship', 'hand', 'orders', 'crates']) S.st[k] ||= 0; return S;
}
// How far somebody is, for the list of neighbours: stars count most, then seals, then what they have earned.
export const rankOf = S => S.starsAll * 1e6 + Math.min(9e5, Math.log10(1 + S.sealsAll) * 1e5) + Math.min(9e4, Math.log10(1 + S.all) * 900);

// ---------------- Chance ----------------
export function chance(o) { o.rng = (o.rng + 0x6d2b79f5) | 0; let t = Math.imul(o.rng ^ (o.rng >>> 15), 1 | o.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const seedOf = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h | 0; };
const shuffle = (l, o) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(chance(o) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// ---------------- The order of the day: the same things, in the same order, for everybody ----------------
export const DAY = { rows: 6, W: 5, show: 7, things: 44, tries: 3 };
export const dayOf = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(t);
export function dayCargo(day) { const o = { rng: seedOf(`muelle9:${day}`) }, room = ROOMS[Math.floor(chance(o) * ROOMS.length)].id, kinds = shuffle([0, 1, 2, 3, 4, 5, 6, 7], o).slice(0, 5); return { room, list: Array.from({ length: DAY.things }, (_, i) => ({ i: i + 1, k: kinds[Math.floor(chance(o) * 5)], c: Math.floor(chance(o) * 5), n: 1 + Math.floor(chance(o) * 6), f: 0, b: 0 })) }; }
// moves: [position in the belt, shelf, slot]; shelf -1 throws it away. Null if something in it cannot be.
export function dayPlay(day, moves) {
  if (!Array.isArray(moves) || moves.length > DAY.things) return null; const { list } = dayCargo(day), sh = Array.from({ length: DAY.rows }, () => Array(DAY.W).fill(null)); let next = DAY.show; const q = list.slice(0, next);
  for (const m of moves) { if (!Array.isArray(m)) return null; const [a, s, x] = m; if (!Number.isInteger(a) || !q[a]) return null; const it = q.splice(a, 1)[0]; if (next < list.length) q.push(list[next++]); if (s === -1) continue; if (!Number.isInteger(s) || !Number.isInteger(x) || !sh[s] || x < 0 || x >= DAY.W || sh[s][x]) return null; sh[s][x] = it; }
  const res = sh.map(l => (l.every(Boolean) ? judge(l) : null)); return { q, sh, res, left: list.length - next, score: res.reduce((a, r, i) => a + (r ? Math.round(10 * r.mult * (1 + sh[i].reduce((t, q1) => t + q1.n, 0) / 60)) : 0), 0) };
}

// ---------------- Abandoned stores: a jumbled piece of furniture that has an answer ----------------
export function rescue(n) {
  const o = { rng: seedOf(`rescate:${n}`) }, room = ROOMS[n % ROOMS.length].id, rows = Math.min(7, 2 + Math.floor(Math.sqrt(n + 1) * 0.55)), W = Math.min(8, 4 + Math.floor(Math.sqrt(n) / 3.2)), hard = Math.min(1, n / 60), goal = [], tags = [], used = new Set();
  for (let s = 0; s < rows; s++) {
    let t = null, l = null; for (let tries = 0; tries < 60 && !l; tries++) {
      const r = chance(o), c = Math.floor(chance(o) * 8), k = Math.floor(chance(o) * 8), two = chance(o) < hard; t = { c: '', k: '', n: '', e: 0 }; if (r < 0.4) t.c = c; else if (r < 0.7) t.k = k; else if (r < 0.85) t.n = W <= 7 ? 'run' : 'asc'; else t.c = 'rain'; if (two) { if (t.n === '') t.n = W <= 7 && chance(o) < 0.5 ? 'run' : 'asc'; else t.k = k; } const id = JSON.stringify(t); if (used.has(id)) continue; used.add(id);
      const z = Math.floor(chance(o) * (10 - W)), c0 = Math.floor(chance(o) * (9 - W)), ns = Array.from({ length: W }, () => 1 + Math.floor(chance(o) * 9)).sort((a, b) => a - b); l = ns.map((v, i) => ({ i: 0, k: t.k !== '' ? t.k : Math.floor(chance(o) * 8), c: t.c === 'rain' ? c0 + i : t.c !== '' ? t.c : Math.floor(chance(o) * 8), n: t.n === 'run' ? 1 + z + i : t.n === 'asc' ? v : 1 + Math.floor(chance(o) * 9), f: 0, b: 0 }));
    } goal.push(l); tags.push(t);
  } const flat = goal.flat(); flat.forEach((q, i) => { q.i = i + 1; }); const mess = shuffle([...flat], o), seen = new Set(); let par = 0; for (let i = 0; i < flat.length; i++) { let j = i, len = 0; while (!seen.has(j)) { seen.add(j); j = flat.indexOf(mess[j]); len++; } if (len > 1) par += len; }
  return { room, rows, W, tags, par, sh: goal.map((_, s) => mess.slice(s * W, s * W + W)) };
}
// Whether a full shelf does what its label says (in a rescue the numbers may also go down).
export function meets(l, t) { const W = l.length, every1 = f => l.every(f); if (l.some(q => !q)) return false; if (typeof t.c === 'number' && !every1(q => q.c === t.c)) return false; if (t.c === 'rain' && !every1((q, i) => q.c === l[0].c + i) && !every1((q, i) => q.c === l[0].c - i)) return false; if (typeof t.k === 'number' && !every1(q => q.k === t.k)) return false; if (t.n === 'run' && !every1((q, i) => q.n === l[0].n + i) && !every1((q, i) => q.n === l[0].n - i)) return false; if (t.n === 'asc' && !every1((q, i) => !i || q.n >= l[i - 1].n) && !every1((q, i) => !i || q.n <= l[i - 1].n)) return false; return W > 0; }
export function tagText(t, room) { if (!t) return 'A mano'; const R1 = roomOf(room), a = []; if (t.c !== '') a.push(t.c === 'mono' ? 'Un color' : t.c === 'rain' ? 'Arcoíris' : COLORS[t.c].name); if (t.k !== '') a.push(t.k === 'fam' ? 'Un tipo' : t.k === 'sort' ? 'Surtido' : R1.kinds[t.k]); if (t.n) a.push({ asc: 'En orden', run: 'Escalera', twin: 'Gemelos' }[t.n]); if (t.e) a.push(R1.esp.name); return a.join(' · '); }
// What a shelf that is not full yet could still be: the names, best first. Only what does not depend on the room.
export function could(l, W = l.length) {
  const a = l.map((q, i) => q && { q, i }).filter(Boolean); if (!a.length) return []; const f = a[0], all = t => a.every(t), out = [], each = t => a.every((x, i) => a.every((y, j) => i >= j || t(x, y)));
  if (a.length > 1 || W < 3) { if (all(x => x.q.c === f.q.c)) out.push('mono'); if (all(x => x.q.k === f.q.k)) out.push('fam'); }
  if (a.length > 1) { const up = x => x.q.c - x.i === f.q.c - f.i, dn = x => x.q.c + x.i === f.q.c + f.i, zu = f.q.c - f.i, zd = f.q.c + f.i; if ((all(up) && zu >= 0 && zu + W <= 8) || (all(dn) && zd < 8 && zd - W + 1 >= 0)) out.push('rain'); if (each((x, y) => x.q.k !== y.q.k)) out.push('sort'); if (all(x => x.q.n === f.q.n)) out.push('twin'); const nu = f.q.n - f.i, nd = f.q.n + f.i; if ((all(x => x.q.n - x.i === nu) && nu >= 1 && nu + W - 1 <= 9) || (all(x => x.q.n + x.i === nd) && nd <= 9 && nd - W + 1 >= 1)) out.push('run'); else if (each((x, y) => x.q.n <= y.q.n) || each((x, y) => x.q.n >= y.q.n)) out.push('asc'); }
  return out.sort((x, y) => PATTERNS[y].x - PATTERNS[x].x);
}
