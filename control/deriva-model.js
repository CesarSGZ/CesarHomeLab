// DERIVA: the tower defense of Mission Control. Everything the game, the API and the tests share lives here:
// the station map, enemies, structures, research, waves, story, achievements and the save format.

export const SAVE_VERSION = 1;
export const CHAPTER_WAVES = 10;
export const GRID = 20; // the map goes from -GRID to +GRID on both axes
export const START = Object.freeze({ scrap: 160, shards: 0 });
export const CORE_HP = 600;
export const MACHINE_HP = 260;

// Floor areas of the station. Base areas exist from the start; modules are docked later.
export const AREAS = Object.freeze({
  core: { name: 'Núcleo', x0: -3, x1: 3, z0: -3, z1: 3 },
  cw: { name: 'Pasillo oeste', x0: -9, x1: -4, z0: -1, z1: 1 },
  ce: { name: 'Pasillo este', x0: 4, x1: 9, z0: -1, z1: 1 },
  cn: { name: 'Pasillo norte', x0: -1, x1: 1, z0: -9, z1: -4 },
  cs: { name: 'Pasillo sur', x0: -1, x1: 1, z0: 4, z1: 9 },
  taller: { name: 'Taller', x0: -15, x1: -10, z0: -3, z1: 3 },
  lab: { name: 'Laboratorio', x0: 10, x1: 15, z0: -3, z1: 3 },
  refineria: { name: 'Refinería', x0: -3, x1: 3, z0: -15, z1: -10 },
  antena: { name: 'Antena', x0: -3, x1: 3, z0: 10, z1: 15 },
});
export const BASE_AREAS = Object.freeze(['core', 'cw', 'ce', 'cn', 'cs']);

export const MODULES = Object.freeze({
  taller: { name: 'Taller', unlock: 1, cost: { scrap: 120, shards: 0 }, machine: [-13, 0], text: 'Fabrica drones que luchan y reparan por ti.' },
  lab: { name: 'Laboratorio', unlock: 2, cost: { scrap: 150, shards: 0 }, machine: [13, 0], text: 'Estudia las esquirlas de Vítreo para investigar mejoras.' },
  refineria: { name: 'Refinería', unlock: 3, cost: { scrap: 180, shards: 0 }, machine: [0, -13], text: 'Funde los restos: +35 de chatarra al terminar cada oleada.' },
  antena: { name: 'Antena', unlock: 7, cost: { scrap: 260, shards: 4 }, machine: [0, 13], text: 'Emite más allá de Tántalo. Sin ella no hay oleada 10.' },
});

// Windows are wall tiles with glass. [x, z, normal x, normal z]; `tip` windows disappear when that module docks there.
export const WINDOWS = Object.freeze([
  { id: 'cw-n', area: 'cw', x: -7, z: -2, nx: 0, nz: -1 }, { id: 'cw-s', area: 'cw', x: -7, z: 2, nx: 0, nz: 1 },
  { id: 'cw-t', area: 'cw', x: -10, z: 0, nx: -1, nz: 0, tip: 'taller' },
  { id: 'ce-n', area: 'ce', x: 7, z: -2, nx: 0, nz: -1 }, { id: 'ce-s', area: 'ce', x: 7, z: 2, nx: 0, nz: 1 },
  { id: 'ce-t', area: 'ce', x: 10, z: 0, nx: 1, nz: 0, tip: 'lab' },
  { id: 'cn-w', area: 'cn', x: -2, z: -7, nx: -1, nz: 0 }, { id: 'cn-e', area: 'cn', x: 2, z: -7, nx: 1, nz: 0 },
  { id: 'cn-t', area: 'cn', x: 0, z: -10, nx: 0, nz: -1, tip: 'refineria' },
  { id: 'cs-w', area: 'cs', x: -2, z: 7, nx: -1, nz: 0 }, { id: 'cs-e', area: 'cs', x: 2, z: 7, nx: 1, nz: 0 },
  { id: 'cs-t', area: 'cs', x: 0, z: 10, nx: 0, nz: 1, tip: 'antena' },
  { id: 'ta-1', area: 'taller', x: -16, z: -2, nx: -1, nz: 0 }, { id: 'ta-2', area: 'taller', x: -16, z: 2, nx: -1, nz: 0 },
  { id: 'ta-3', area: 'taller', x: -13, z: -4, nx: 0, nz: -1 }, { id: 'ta-4', area: 'taller', x: -13, z: 4, nx: 0, nz: 1 },
  { id: 'la-1', area: 'lab', x: 16, z: -2, nx: 1, nz: 0 }, { id: 'la-2', area: 'lab', x: 16, z: 2, nx: 1, nz: 0 },
  { id: 'la-3', area: 'lab', x: 13, z: -4, nx: 0, nz: -1 }, { id: 'la-4', area: 'lab', x: 13, z: 4, nx: 0, nz: 1 },
  { id: 're-1', area: 'refineria', x: -2, z: -16, nx: 0, nz: -1 }, { id: 're-2', area: 'refineria', x: 2, z: -16, nx: 0, nz: -1 },
  { id: 're-3', area: 'refineria', x: -4, z: -13, nx: -1, nz: 0 }, { id: 're-4', area: 'refineria', x: 4, z: -13, nx: 1, nz: 0 },
  { id: 'an-1', area: 'antena', x: -2, z: 16, nx: 0, nz: 1 }, { id: 'an-2', area: 'antena', x: 2, z: 16, nx: 0, nz: 1 },
  { id: 'an-3', area: 'antena', x: -4, z: 13, nx: -1, nz: 0 }, { id: 'an-4', area: 'antena', x: 4, z: 13, nx: 1, nz: 0 },
]);

// Los Vítreos: crystal fauna from the rings of Tántalo. `air` ones fly over structures.
export const ENEMIES = Object.freeze({
  moth: { name: 'Polilla de vacío', hp: 10, speed: 3.0, dmg: 4, rate: 1.1, range: 0.75, radius: 0.3, air: true, scrap: 2, hunts: 7,
    text: 'Rápida y en enjambre. Le atrae tu linterna: va a por ti si te ve.' },
  roller: { name: 'Rodador', hp: 34, speed: 2.4, dmg: 9, rate: 0.8, range: 0.95, radius: 0.38, scrap: 4, breaker: true,
    text: 'Rueda hecho una bola y se abre para morder torretas y máquinas.' },
  jelly: { name: 'Medusa estática', hp: 26, speed: 1.3, dmg: 3, rate: 1, range: 0.9, radius: 0.4, air: true, scrap: 5, shard: 0.15, emp: true,
    text: 'Flota hacia el núcleo y suelta pulsos que apagan torretas y drones.' },
  glutton: { name: 'Glotón', hp: 140, speed: 0.85, dmg: 22, rate: 0.6, range: 1.1, radius: 0.55, scrap: 12, shard: 1, breaker: true,
    text: 'Lento y enorme. Se come el metal: torretas, barricadas y máquinas.' },
  brood: { name: 'Cría', hp: 5, speed: 3.6, dmg: 2, rate: 1.2, range: 0.6, radius: 0.2, air: true, scrap: 0, hunts: 9,
    text: 'Nacen de los huevos de la Tejedora.' },
  weaver: { name: 'La Tejedora', hp: 700, speed: 0.9, dmg: 30, rate: 0.7, range: 1.6, radius: 0.9, scrap: 60, shard: 5, breaker: true, boss: true,
    text: 'Una reina de patas de cristal. Pone huevos mientras avanza.' },
  herald: { name: 'El Heraldo', hp: 1800, speed: 0.6, dmg: 40, rate: 0.6, range: 1.8, radius: 1.1, air: true, scrap: 150, shard: 10, boss: true,
    text: 'Lo que canta en el cristal. Dispara orbes y llama a los rodadores.' },
});

export const STRUCTURES = Object.freeze({
  pulse: { name: 'Torreta de pulso', key: '1', cost: 50, hp: 90, range: 5.5, dmg: 7, rate: 2.2, text: 'Dispara rápido a un solo objetivo.' },
  arc: { name: 'Bobina de arco', key: '2', cost: 95, hp: 80, range: 4.6, dmg: 13, rate: 0.9, chain: 3, research: 'arc', text: 'Un rayo que salta entre tres enemigos.' },
  cryo: { name: 'Proyector crio', key: '3', cost: 70, hp: 80, range: 3.4, dmg: 3, rate: 1.6, slow: 0.5, research: 'cryo', text: 'Congela la zona: frena a todos a su alrededor.' },
  wall: { name: 'Barricada', key: '4', cost: 15, hp: 170, text: 'Bloquea el paso. Obliga a los Vítreos a rodear o a romperla.' },
});

export const DRONES = Object.freeze({
  sentinel: { name: 'Dron centinela', cost: 70, hp: 45, dmg: 4, rate: 3, range: 5, text: 'Te sigue y dispara a lo que se acerque.' },
  medic: { name: 'Dron reparador', cost: 60, hp: 40, heal: 14, research: 'medic', text: 'Repara torretas, máquinas y el núcleo durante la oleada.' },
});

export const RESEARCH = Object.freeze({
  rifle: { name: 'Rifle sobrecargado', cost: 2, text: '+40 % de daño con tu rifle.' },
  arc: { name: 'Bobina de arco', cost: 3, text: 'Desbloquea la torreta de rayos en cadena.' },
  cryo: { name: 'Proyector crio', cost: 3, text: 'Desbloquea la torreta que congela.' },
  armor: { name: 'Blindaje del núcleo', cost: 2, text: '+50 % de vida del núcleo.' },
  magnet: { name: 'Imán de restos', cost: 2, text: '+25 % de chatarra por cada baja.' },
  medic: { name: 'Dron reparador', cost: 3, text: 'El taller puede fabricar drones que reparan.' },
  mk3: { name: 'Torretas Mk III', cost: 4, text: 'Las torretas pueden subir al nivel 3.' },
  swarm: { name: 'Enjambre', cost: 4, text: '+2 drones como máximo.' },
});

export const ACHIEVEMENTS = Object.freeze([
  { id: 'primer', name: 'Primer contacto', text: 'Elimina a tu primer Vítreo.' },
  { id: 'cien', name: 'Cien esquirlas', text: 'Elimina a 100 Vítreos.' },
  { id: 'quinientos', name: 'Exterminador', text: 'Elimina a 500 Vítreos.' },
  { id: 'ingeniero', name: 'Ingeniería de guerra', text: 'Ten 6 torretas a la vez.' },
  { id: 'flota', name: 'Mi pequeña flota', text: 'Ten 3 drones a la vez.' },
  { id: 'arquitecto', name: 'Arquitecto orbital', text: 'Acopla los cuatro módulos.' },
  { id: 'cientifico', name: 'Mente científica', text: 'Completa 4 investigaciones.' },
  { id: 'intacto', name: 'Ni un rasguño', text: 'Supera una oleada (de la 3 en adelante) sin daño en el núcleo.' },
  { id: 'rambo', name: 'Marine de primera', text: 'Elimina 40 Vítreos con tu rifle en una sola oleada.' },
  { id: 'tejedora', name: 'Tela de araña', text: 'Derrota a la Tejedora.' },
  { id: 'heraldo', name: 'Silencio', text: 'Derrota al Heraldo.' },
  { id: 'capitulo1', name: 'Lo que canta en el cristal', text: 'Completa el capítulo 1.' },
]);

// Chapter 1. `breaches` is how many windows the wave comes through.
export const WAVES = Object.freeze([
  null,
  { groups: [['moth', 8]], breaches: 1 },
  { groups: [['moth', 12], ['roller', 3]], breaches: 2 },
  { groups: [['moth', 14], ['roller', 6]], breaches: 2 },
  { groups: [['moth', 12], ['roller', 6], ['jelly', 3]], breaches: 3 },
  { groups: [['weaver', 1], ['moth', 10], ['roller', 4]], breaches: 2, boss: 'weaver' },
  { groups: [['moth', 16], ['roller', 8], ['jelly', 3], ['glutton', 1]], breaches: 3 },
  { groups: [['moth', 18], ['roller', 10], ['jelly', 4], ['glutton', 2]], breaches: 3 },
  { groups: [['moth', 22], ['roller', 12], ['jelly', 5], ['glutton', 2]], breaches: 4 },
  { groups: [['moth', 26], ['roller', 14], ['jelly', 6], ['glutton', 3]], breaches: 4 },
  { groups: [['herald', 1], ['moth', 16], ['roller', 10], ['jelly', 4], ['glutton', 1]], breaches: 4, boss: 'herald' },
]);

// The story of chapter 1: «Lo que canta en el cristal». {name} is the player's username.
export const STORY = Object.freeze({
  intro: [
    ['RADIO', '…Halcón-2 a Halcón-Líder… acoplando con la Lázaro… hay algo en el casco… ¡no abráis la escot—'],
    ['VERA', 'Constantes vitales estables. Sigue respirando, cabo {name}. Es buena señal.'],
    ['VERA', 'Soy VERA, la inteligencia de mantenimiento de la estación Lázaro. Llevas once días en la cápsula de emergencia.'],
    ['TÚ', '¿Dónde está mi escuadra?'],
    ['VERA', 'Sin contacto. La antena principal está destrozada. Y tenemos visita: algo está arañando el cristal del pasillo oeste.'],
    ['VERA', 'Elige la torreta de pulso (tecla 1) y haz clic en el suelo para construirla. Con el rifle apuntas con el ratón y disparas con el clic.'],
  ],
  before: {
    1: [['VERA', 'Muévete con WASD y esquiva con Espacio. Cuando estés listo, pulsa «Siguiente oleada».']],
    5: [['VERA', 'Firma enorme pegada al casco. Las polillas la siguen como a una reina.'], ['TÚ', 'Que venga.']],
    10: [['VERA', 'Antena encendida. Emitiendo en todas las frecuencias…'], ['VERA', 'Algo gigantesco ha cambiado de rumbo en el anillo. Viene directo al núcleo.']],
  },
  after: {
    1: [['VERA', 'Los llamo Vítreos. Viven en los anillos de Tántalo y les atrae el calor del núcleo.'],
      ['VERA', 'El taller del ala oeste está desacoplado, flotando a unos metros. Si lo reacoplas, fabricaré drones para ti.']],
    2: [['RADIO', '…Halcón-Líder… seguimos vivos… estamos en la sala de…'], ['TÚ', '¡Es la teniente Okoye!'],
      ['VERA', 'Señal muy débil. En el laboratorio del ala este hay muestras de Vítreo: estudiarlas nos dará ventaja.']],
    3: [['VERA', 'Las esquirlas que sueltan los grandes son cristal vivo. Llévalas al laboratorio.'],
      ['VERA', 'La refinería del ala norte puede fundir sus restos y darnos chatarra en cada oleada.']],
    4: [['VERA', 'Las medusas apagan los circuitos con sus pulsos. No pongas todas las torretas juntas.']],
    5: [['VERA', 'La Tejedora ha caído. Dentro llevaba restos de una armadura… con el emblema de la Escuadra Halcón.'], ['TÚ', '…']],
    6: [['RADIO', '…{name}… ¿me recibes? Estamos en el muelle… no dejes que entren…'],
      ['VERA', 'Curioso. Esa señal no viene de fuera de la estación. Viene de dentro del casco.']],
    7: [['VERA', 'Si reconstruimos la antena del ala sur podremos emitir de verdad, más allá del anillo.'],
      ['VERA', 'Pero una señal así se oirá en todo Tántalo. Lo que sea que manda a estas cosas, la oirá también.']],
    8: [['RADIO', '…{name}… ven al muelle… ven al muelle… ven al muelle…'],
      ['VERA', 'La voz se repite igual. Mismo tono, misma respiración, mismo ruido de fondo. Eso no es una persona.']],
    9: [['VERA', 'Todo listo. Cuando encienda la antena, lo que canta en el cristal sabrá exactamente dónde estamos.'], ['TÚ', 'Hazlo.']],
  },
  ending: [
    ['VERA', 'El Heraldo se ha deshecho en polvo. La antena tiene línea limpia.'],
    ['RADIO', 'Aquí Mando de Flota. Estación Lázaro, identifíquese.'],
    ['TÚ', 'Cabo {name}, Escuadra Halcón. Pido evacuación y noticias de mi escuadra.'],
    ['RADIO', '…Cabo, la Escuadra Halcón se perdió con todos sus miembros. Hace tres años. La Lázaro lleva tres años en silencio.'],
    ['VERA', '{name}… según mis registros, la cápsula de la que saliste estaba vacía cuando llegó vuestra nave.'],
    ['VERA', 'FIN DEL CAPÍTULO 1.'],
  ],
});

// ---------- Map helpers ----------
export const tileKey = (x, z) => (x + GRID) * (GRID * 2 + 1) + (z + GRID);
export const builtAreas = save => [...BASE_AREAS, ...Object.keys(MODULES).filter(m => save.modules.includes(m))];
export function floorTiles(areas) {
  const tiles = new Map();
  for (const id of areas) {
    const a = AREAS[id];
    for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) tiles.set(tileKey(x, z), { x, z, area: id });
  }
  return tiles;
}
export function activeWindows(areas) {
  return WINDOWS.filter(w => areas.includes(w.area) && !(w.tip && areas.includes(w.tip)));
}
export const isCoreTile = (x, z) => Math.abs(x) <= 1 && Math.abs(z) <= 1;
export const machineTiles = save => Object.entries(MODULES).filter(([id]) => save.modules.includes(id)).map(([id, m]) => ({ id, x: m.machine[0], z: m.machine[1] }));

// Breadth-first distance to the core over walkable tiles. `blocked` is a Set of tile keys.
export function flowField(floor, blocked) {
  const dist = new Map();
  const queue = [];
  for (const [key, t] of floor) {
    if (blocked.has(key) || isCoreTile(t.x, t.z)) continue;
    if (Math.max(Math.abs(t.x), Math.abs(t.z)) === 2) { dist.set(key, 0); queue.push(t); }
  }
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i], d = dist.get(tileKey(t.x, t.z));
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = tileKey(t.x + dx, t.z + dz), n = floor.get(k);
      if (!n || blocked.has(k) || isCoreTile(n.x, n.z) || dist.has(k)) continue;
      dist.set(k, d + 1); queue.push(n);
    }
  }
  return dist;
}
// A structure may be placed only if every open window can still walk to the core.
export function canPlace(save, x, z, extraBlocked = []) {
  const areas = builtAreas(save), floor = floorTiles(areas), key = tileKey(x, z);
  if (!floor.has(key) || isCoreTile(x, z)) return false;
  const blocked = new Set([...save.structures.map(s => tileKey(s.x, s.z)), ...machineTiles(save).map(m => tileKey(m.x, m.z)), ...extraBlocked]);
  if (blocked.has(key)) return false;
  const entries = activeWindows(areas).map(w => tileKey(w.x - w.nx, w.z - w.nz));
  if (entries.includes(key)) return false;
  blocked.add(key);
  const dist = flowField(floor, blocked);
  return entries.every(k => dist.has(k));
}

// ---------- Economy ----------
export const maxLevel = save => (save.research.includes('mk3') ? 3 : 2);
export const upgradeCost = (type, level) => Math.round(STRUCTURES[type].cost * (level === 1 ? 1.2 : 2));
export function structureStats(type, level = 1) {
  const s = STRUCTURES[type], l = level - 1;
  return { ...s, hp: Math.round(s.hp * (1 + 0.4 * l)), dmg: (s.dmg || 0) * (1 + 0.6 * l), range: (s.range || 0) + 0.4 * l, rate: (s.rate || 0) * (1 + 0.1 * l) };
}
export const sellValue = s => Math.round((STRUCTURES[s.type].cost + (s.lvl >= 2 ? upgradeCost(s.type, 1) : 0) + (s.lvl >= 3 ? upgradeCost(s.type, 2) : 0)) * 0.6);
export const droneCap = save => 2 + (save.research.includes('swarm') ? 2 : 0);
export const coreMaxHp = save => Math.round(CORE_HP * (save.research.includes('armor') ? 1.5 : 1));
export const waveReward = (n, save) => ({ scrap: 25 + 8 * n + (save.modules.includes('refineria') ? 35 : 0), shards: WAVES[n]?.boss ? 0 : 1 });
export const killScrap = (type, save) => Math.round(ENEMIES[type].scrap * (save.research.includes('magnet') ? 1.25 : 1));
export function moduleState(save, id) {
  if (save.modules.includes(id)) return 'built';
  return save.wave >= MODULES[id].unlock ? 'available' : 'locked';
}
export function canStartWave(save) {
  const next = save.wave + 1;
  if (next > CHAPTER_WAVES) return { ok: false, reason: 'Capítulo completado.' };
  if (next === CHAPTER_WAVES && !save.modules.includes('antena')) return { ok: false, reason: 'Acopla la antena para emitir la llamada.' };
  return { ok: true };
}

// ---------- Waves ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function waveBreaches(n, save) {
  const def = WAVES[n];
  if (!def) return [];
  const open = activeWindows(builtAreas(save));
  if (n === 1) return open.filter(w => w.id === 'cw-n');
  const random = rng(n * 977 + save.modules.length * 31);
  const pool = [...open].sort((a, b) => a.id.localeCompare(b.id));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, Math.min(def.breaches, pool.length));
}
// Returns [{type, t, window}] sorted by spawn time.
export function waveSchedule(n, save) {
  const def = WAVES[n], breaches = waveBreaches(n, save);
  if (!def || !breaches.length) return [];
  const random = rng(n * 7919 + 13), duration = 14 + n * 2.5, list = [];
  let w = 0;
  for (const [type, count] of def.groups) {
    for (let i = 0; i < count; i++) {
      const boss = ENEMIES[type].boss;
      const t = boss ? 5 : 2 + (duration * (i + random() * 0.8)) / count;
      list.push({ type, t: Math.round(t * 100) / 100, window: breaches[(w++) % breaches.length].id });
    }
  }
  return list.sort((a, b) => a.t - b.t);
}

// ---------- Saves ----------
export function newSave() {
  return { v: SAVE_VERSION, chapter: 1, wave: 0, scrap: START.scrap, shards: START.shards, modules: [], structures: [], drones: [],
    research: [], achievements: {}, stats: { kills: 0, rifleKills: 0, bosses: 0, built: 0, fails: 0, playMs: 0 }, story: 0, done: false, updatedAt: 0 };
}
const int = (v, min, max, fallback = min) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.floor(Number(v)))) : fallback);
export function normaliseSave(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Partida no válida.');
  const save = newSave();
  save.wave = int(input.wave, 0, CHAPTER_WAVES);
  save.chapter = 1;
  save.scrap = int(input.scrap, 0, 1_000_000);
  save.shards = int(input.shards, 0, 10_000);
  save.modules = [...new Set((Array.isArray(input.modules) ? input.modules : []).filter(m => MODULES[m]))];
  save.research = [...new Set((Array.isArray(input.research) ? input.research : []).filter(r => RESEARCH[r]))];
  const floor = floorTiles(builtAreas(save)), taken = new Set(machineTiles(save).map(m => tileKey(m.x, m.z)));
  for (const s of (Array.isArray(input.structures) ? input.structures : []).slice(0, 150)) {
    if (!s || !STRUCTURES[s.type]) continue;
    const x = int(s.x, -GRID, GRID), z = int(s.z, -GRID, GRID), key = tileKey(x, z);
    if (!floor.has(key) || isCoreTile(x, z) || taken.has(key)) continue;
    taken.add(key);
    save.structures.push({ type: s.type, x, z, lvl: int(s.lvl, 1, 3, 1), hp: Math.min(1, Math.max(0, Number(s.hp) || 0)) });
  }
  save.drones = (Array.isArray(input.drones) ? input.drones : []).filter(d => DRONES[d]).slice(0, 4);
  const achievements = input.achievements && typeof input.achievements === 'object' ? input.achievements : {};
  for (const a of ACHIEVEMENTS) if (achievements[a.id]) save.achievements[a.id] = int(achievements[a.id], 1, 9e15, 1);
  const stats = input.stats && typeof input.stats === 'object' ? input.stats : {};
  for (const k of Object.keys(save.stats)) save.stats[k] = int(stats[k], 0, 1e12);
  save.story = int(input.story, 0, CHAPTER_WAVES + 1);
  save.done = Boolean(input.done);
  save.updatedAt = int(input.updatedAt, 0, 9e15);
  return save;
}
export const fillName = (text, name) => String(text).replaceAll('{name}', name || 'desconocido');
