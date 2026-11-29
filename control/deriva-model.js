// DERIVA: the tower defense of Mission Control. Everything the game, the API and the tests share lives here:
// the station map, hatches, enemies, structures, robots, research, endless waves, achievements and the save format.

export const SAVE_VERSION = 2;
export const GRID = 26; // the map goes from -GRID to +GRID on both axes
export const START = Object.freeze({ scrap: 220, shards: 0 });
export const CORE_HP = 800;
export const MACHINE_HP = 320;
export const MAX_ROBOTS_PER_LEVEL = 2;

// Floor areas. Base areas exist from the start; each module docks its own areas.
export const AREAS = Object.freeze({
  core: { name: 'Reactor', x0: -4, x1: 4, z0: -4, z1: 4 },
  wcor: { name: 'Pasillo del hangar', x0: -9, x1: -5, z0: -2, z1: 2 },
  hangar: { name: 'Hangar', x0: -24, x1: -10, z0: -8, z1: 8 },
  ecor: { name: 'Conducto', x0: 5, x1: 20, z0: -1, z1: 1 },
  ncor: { name: 'Acceso al taller', x0: -2, x1: 2, z0: -8, z1: -5 },
  taller: { name: 'Taller', x0: -6, x1: 6, z0: -18, z1: -9 },
  scor: { name: 'Acceso al laboratorio', x0: -2, x1: 2, z0: 5, z1: 8 },
  lab: { name: 'Laboratorio', x0: -6, x1: 6, z0: 9, z1: 18 },
  rcor: { name: 'Acceso a la refinería', x0: 11, x1: 13, z0: -5, z1: -2 },
  refineria: { name: 'Refinería', x0: 8, x1: 18, z0: -14, z1: -6 },
});
export const BASE_AREAS = Object.freeze(['core', 'wcor', 'hangar', 'ecor']);

export const MODULES = Object.freeze({
  taller: { name: 'Taller', areas: ['ncor', 'taller'], machine: [0, -14], cost: 220, unlock: 2, text: 'Fabrica robots. Cada nivel permite 2 robots más.' },
  lab: { name: 'Laboratorio', areas: ['scor', 'lab'], machine: [0, 14], cost: 260, unlock: 3, text: 'Investiga con esquirlas. Cada nivel sube el tope de investigación.' },
  refineria: { name: 'Refinería', areas: ['rcor', 'refineria'], machine: [13, -10], cost: 320, unlock: 5, text: 'Funde restos: +50 de chatarra por nivel al acabar cada oleada.' },
});
export const MODULE_MAX = 5;
export const REACTOR_MAX = 12;

// Hatches: reinforced doors in the hull. Enemies must break them to get in; they stay broken until you repair them.
export const HATCHES = Object.freeze([
  { id: 'hangar-door', area: 'hangar', name: 'Portón del hangar', tiles: [[-25, -2], [-25, -1], [-25, 0], [-25, 1], [-25, 2]], nx: -1, nz: 0 },
  { id: 'hangar-n', area: 'hangar', name: 'Hangar norte', tiles: [[-20, -9], [-19, -9], [-18, -9]], nx: 0, nz: -1 },
  { id: 'hangar-s', area: 'hangar', name: 'Hangar sur', tiles: [[-16, 9], [-15, 9], [-14, 9]], nx: 0, nz: 1 },
  { id: 'airlock', area: 'ecor', name: 'Esclusa del conducto', tiles: [[21, -1], [21, 0], [21, 1]], nx: 1, nz: 0 },
  { id: 'taller-n', area: 'taller', name: 'Taller norte', tiles: [[-1, -19], [0, -19], [1, -19]], nx: 0, nz: -1 },
  { id: 'taller-w', area: 'taller', name: 'Taller oeste', tiles: [[-7, -16], [-7, -15], [-7, -14]], nx: -1, nz: 0 },
  { id: 'lab-s', area: 'lab', name: 'Laboratorio sur', tiles: [[-1, 19], [0, 19], [1, 19]], nx: 0, nz: 1 },
  { id: 'lab-e', area: 'lab', name: 'Laboratorio este', tiles: [[7, 14], [7, 15], [7, 16]], nx: 1, nz: 0 },
  { id: 'ref-n', area: 'refineria', name: 'Refinería norte', tiles: [[12, -15], [13, -15], [14, -15]], nx: 0, nz: -1 },
  { id: 'ref-e', area: 'refineria', name: 'Refinería este', tiles: [[19, -11], [19, -10], [19, -9]], nx: 1, nz: 0 },
]);
export const hatchHp = (lvl, research = {}) => Math.round([0, 450, 900, 1600, 2600][lvl] * (1 + 0.15 * (research.blindaje || 0)));
export const hatchUpgradeCost = lvl => [0, 120, 300, 650][lvl] || 0;
export const HOLE_WELD = 45;

// Los Vítreos. `from` is the first wave they appear in; `cost` is what they spend of the wave budget.
export const ENEMIES = Object.freeze({
  moth: { name: 'Polilla de vacío', hp: 12, speed: 3.2, dmg: 5, rate: 1.2, range: 0.75, radius: 0.3, air: true, scrap: 2, hunts: 8, cost: 1, from: 1, weight: 5,
    text: 'Le atrae la luz de tu linterna. Llegan en nubes y van directas a ti.' },
  roller: { name: 'Rodador', hp: 40, speed: 2.6, dmg: 10, rate: 0.9, range: 0.95, radius: 0.38, scrap: 4, breaker: true, cost: 3, from: 2, weight: 4,
    text: 'Rueda hecho una bola y se abre para morder torretas, barricadas y compuertas.' },
  jelly: { name: 'Medusa estática', hp: 34, speed: 1.3, dmg: 4, rate: 1, range: 0.9, radius: 0.4, air: true, scrap: 6, shard: 0.12, emp: true, cost: 5, from: 4, weight: 2,
    text: 'Atraviesa el casco flotando y suelta pulsos que apagan torretas y robots.' },
  drill: { name: 'Perforador', hp: 90, speed: 1.5, dmg: 14, rate: 0.8, range: 1, radius: 0.45, scrap: 9, drill: true, breaker: true, cost: 8, from: 5, weight: 1.3,
    text: 'No usa las compuertas: taladra el casco y abre un agujero nuevo que se queda abierto hasta que lo soldes.' },
  stalker: { name: 'Acechador', hp: 70, speed: 2.9, dmg: 20, rate: 0.9, range: 0.9, radius: 0.35, air: true, scrap: 8, hunts: 99, stalker: true, cost: 7, from: 6, weight: 1.5,
    text: 'Casi invisible en la oscuridad. Solo se le ve de cerca o bajo tu linterna, y siempre viene a por ti.' },
  glutton: { name: 'Glotón', hp: 190, speed: 0.85, dmg: 26, rate: 0.6, range: 1.1, radius: 0.55, scrap: 14, shard: 1, breaker: true, grows: true, cost: 12, from: 7, weight: 1.2,
    text: 'Se come el metal. Cada cosa que destruye lo hace más grande y más duro.' },
  brood: { name: 'Cría', hp: 6, speed: 3.8, dmg: 3, rate: 1.2, range: 0.6, radius: 0.2, air: true, scrap: 0, hunts: 10,
    text: 'Salen de los huevos de la Tejedora.' },
  weaver: { name: 'La Tejedora', hp: 1100, speed: 0.9, dmg: 30, rate: 0.7, range: 1.6, radius: 0.9, scrap: 70, shard: 5, breaker: true, boss: true,
    text: 'Una reina de patas de cristal. Pone huevos mientras avanza.' },
  herald: { name: 'El Heraldo', hp: 2600, speed: 0.6, dmg: 40, rate: 0.6, range: 1.8, radius: 1.1, air: true, scrap: 160, shard: 10, boss: true,
    text: 'Lo que canta en el cristal. Dispara orbes y llama a los rodadores.' },
});

export const STRUCTURES = Object.freeze({
  pulse: { name: 'Torreta de pulso', key: '1', cost: 60, power: 1, hp: 110, range: 5, dmg: 9, rate: 2.4, text: 'Barata y fiable. Dispara a un objetivo.' },
  flame: { name: 'Lanzallamas', key: '2', cost: 90, power: 2, hp: 150, range: 2.6, dmg: 4, rate: 8, cone: 0.55, research: 'lanzallamas', text: 'Corto alcance, quema todo lo que tiene delante. Ideal en pasillos estrechos.' },
  arc: { name: 'Bobina de arco', key: '3', cost: 130, power: 2, hp: 100, range: 4.5, dmg: 16, rate: 0.9, chain: 4, research: 'arco', text: 'Un rayo que salta entre cuatro enemigos.' },
  cryo: { name: 'Proyector crio', key: '4', cost: 100, power: 2, hp: 100, range: 3.4, dmg: 3, rate: 1.5, slow: 0.45, research: 'crio', text: 'Congela la zona y frena a todo lo que pasa.' },
  mortar: { name: 'Mortero', key: '5', cost: 180, power: 3, hp: 120, range: 9, minRange: 2.2, dmg: 34, splash: 1.5, rate: 0.35, research: 'mortero', text: 'Largo alcance y daño en área, pero no dispara a lo que tiene encima.' },
  wall: { name: 'Barricada', key: '6', cost: 20, power: 0, hp: 280, text: 'Cierra el paso. Tú y tus robots la atravesáis; los Vítreos tienen que romperla.' },
});
export const BUILD_TIME = 3;
export const UPGRADE_TIME = 4;
const UPGRADE_FACTOR = [0, 1.4, 2.2, 3.5, 5.5, 8];

export const ROBOTS = Object.freeze({
  soldier: { name: 'Soldado', cost: 130, power: 1, hp: 130, dmg: 7, rate: 3, range: 5, speed: 3.2, text: 'Dispara a lo que se acerque a su puesto.' },
  mechanic: { name: 'Mecánico', cost: 110, power: 1, hp: 90, heal: 20, range: 1.4, speed: 3.4, text: 'Repara lo que esté más cerca de ti hasta dejarlo como nuevo.' },
  bastion: { name: 'Bastión', cost: 230, power: 2, hp: 460, dmg: 14, rate: 1.2, range: 1.7, speed: 2.4, taunt: 3.5, research: 'bastion', text: 'Un muro con patas. Atrae a los Vítreos cercanos y los aplasta.' },
});

// Research has levels; each level costs more shards. The lab level sets how far you can go.
export const RESEARCH = Object.freeze({
  calibre: { name: 'Calibre', base: 2, max: 12, text: '+15 % de daño de tu rifle por nivel.' },
  balistica: { name: 'Balística', base: 2, max: 15, text: '+10 % de daño de las torretas por nivel.' },
  servos: { name: 'Servomotores', base: 3, max: 10, text: '+6 % de cadencia de las torretas por nivel.' },
  blindaje: { name: 'Blindaje', base: 2, max: 12, text: '+15 % de vida de torretas, robots y compuertas por nivel.' },
  nucleo: { name: 'Escudo del reactor', base: 2, max: 12, text: '+20 % de vida del reactor por nivel.' },
  reciclaje: { name: 'Reciclaje', base: 2, max: 12, text: '+10 % de chatarra por baja por nivel.' },
  robotica: { name: 'Robótica', base: 3, max: 12, text: '+15 % de vida y daño de tus robots por nivel.' },
  ingenieria: { name: 'Ingeniería', base: 5, max: 3, text: 'Las torretas pueden subir un nivel más (de 3 hasta 6).' },
  lanzallamas: { name: 'Lanzallamas', base: 2, max: 1, text: 'Desbloquea el lanzallamas.' },
  arco: { name: 'Bobina de arco', base: 3, max: 1, text: 'Desbloquea la bobina de arco.' },
  crio: { name: 'Proyector crio', base: 3, max: 1, text: 'Desbloquea el proyector crio.' },
  mortero: { name: 'Mortero', base: 5, max: 1, text: 'Desbloquea el mortero.' },
  bastion: { name: 'Robot bastión', base: 4, max: 1, text: 'El taller puede fabricar bastiones.' },
});
export const researchCost = (id, level) => Math.ceil(RESEARCH[id].base * Math.pow(1.55, level));
export const researchCap = (id, labLevel) => Math.min(RESEARCH[id].max, RESEARCH[id].max === 1 ? (labLevel >= 1 ? 1 : 0) : labLevel * 3);

export const ACHIEVEMENTS = Object.freeze([
  { id: 'primer', name: 'Primer contacto', text: 'Elimina a tu primer Vítreo.' },
  { id: 'oleada5', name: 'Superviviente', text: 'Supera la oleada 5.' },
  { id: 'oleada10', name: 'Veterano del casco', text: 'Supera la oleada 10.' },
  { id: 'oleada20', name: 'Nadie viene a buscarte', text: 'Supera la oleada 20.' },
  { id: 'oleada30', name: 'Lo que queda de la Lázaro', text: 'Supera la oleada 30.' },
  { id: 'oleada50', name: 'Eres parte del cristal', text: 'Supera la oleada 50.' },
  { id: 'mil', name: 'Mil esquirlas', text: 'Elimina a 1.000 Vítreos.' },
  { id: 'diezmil', name: 'Exterminio', text: 'Elimina a 10.000 Vítreos.' },
  { id: 'tejedora', name: 'Tela de araña', text: 'Derrota a la Tejedora.' },
  { id: 'heraldo', name: 'Silencio', text: 'Derrota al Heraldo.' },
  { id: 'ingeniero', name: 'Ingeniería de guerra', text: 'Ten 10 torretas a la vez.' },
  { id: 'ejercito', name: 'Mi pequeño ejército', text: 'Ten 6 robots a la vez.' },
  { id: 'muralla', name: 'Muralla', text: 'Supera una oleada (de la 5 en adelante) sin que caiga ninguna compuerta.' },
  { id: 'intacto', name: 'Ni un rasguño', text: 'Supera una oleada (de la 5 en adelante) sin daño en el reactor.' },
  { id: 'arquitecto', name: 'Arquitecto orbital', text: 'Acopla los tres módulos.' },
  { id: 'cientifico', name: 'Mente científica', text: 'Suma 20 niveles de investigación.' },
]);

// Short lines from VERA and the radio. Shown as subtitles, never as a blocking dialogue.
export const WHISPERS = Object.freeze({
  first: 'VERA: Algo rasca el portón del hangar. Constrúyete una defensa antes de que entre.',
  newEnemy: {
    roller: 'VERA: Esos ruedan. Y muerden el metal.', jelly: 'VERA: Lecturas eléctricas. Aléjalas de las torretas.',
    drill: 'VERA: Oigo un taladro en el casco. No viene por ninguna puerta.', stalker: 'VERA: Hay algo que no consigo ver. Pero tú sí, con la linterna.',
    glutton: 'VERA: Uno grande. Se está comiendo la estación.', weaver: 'VERA: Firma enorme. Las polillas la siguen como a una reina.',
    herald: 'VERA: Lo que canta en el cristal… ya está aquí.',
  },
  radio: ['RADIO: …¿hay alguien en la Lázaro?…', 'RADIO: …no abráis la escotilla… no abráis…', 'RADIO: …ven al muelle… ven al muelle…',
    'RADIO: …Halcón-2… seguimos aquí dentro…', 'VERA: El casco cruje. No es el frío.', 'VERA: Cuento más latidos que tripulantes.'],
});

// ---------- Map helpers ----------
export const tileKey = (x, z) => (x + GRID) * (GRID * 2 + 1) + (z + GRID);
export const moduleLevel = (save, id) => save.modules[id] || 0;
export const builtAreas = save => [...BASE_AREAS, ...Object.entries(MODULES).filter(([id]) => moduleLevel(save, id) > 0).flatMap(([, m]) => m.areas)];
export function floorTiles(areas) {
  const tiles = new Map();
  for (const id of areas) {
    const a = AREAS[id];
    for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) tiles.set(tileKey(x, z), { x, z, area: id });
  }
  return tiles;
}
export const activeHatches = save => { const areas = builtAreas(save); return HATCHES.filter(h => areas.includes(h.area)); };
export const isCoreTile = (x, z) => Math.abs(x) <= 1 && Math.abs(z) <= 1;
export const machineTiles = save => Object.entries(MODULES).filter(([id]) => moduleLevel(save, id) > 0).map(([id, m]) => ({ id, x: m.machine[0], z: m.machine[1] }));
export function entryTiles(save) {
  const out = new Set();
  for (const h of activeHatches(save)) for (const [x, z] of h.tiles) out.add(tileKey(x - h.nx, z - h.nz));
  for (const [x, z, nx, nz] of save.holes || []) out.add(tileKey(x - nx, z - nz));
  return out;
}

// Dijkstra from the ring round the reactor. `extra` maps tile keys to an added cost (Infinity = impassable).
export function costField(floor, extra = new Map()) {
  const dist = new Map(), heap = [];
  const push = (k, d) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (const [key, t] of floor) {
    if (isCoreTile(t.x, t.z) || extra.get(key) === Infinity) continue;
    if (Math.max(Math.abs(t.x), Math.abs(t.z)) === 2) { dist.set(key, 0); push(key, 0); }
  }
  while (heap.length) {
    const [d, k] = pop();
    if (d > dist.get(k)) continue;
    const t = floor.get(k);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nk = tileKey(t.x + dx, t.z + dz), n = floor.get(nk);
      if (!n || isCoreTile(n.x, n.z)) continue;
      const e = extra.get(nk) || 0; if (e === Infinity) continue;
      const nd = d + 1 + e;
      if (!dist.has(nk) || nd < dist.get(nk)) { dist.set(nk, nd); push(nk, nd); }
    }
  }
  return dist;
}
export function canPlace(save, x, z) {
  const floor = floorTiles(builtAreas(save)), key = tileKey(x, z);
  if (!floor.has(key) || isCoreTile(x, z)) return false;
  if (save.structures.some(s => s.x === x && s.z === z)) return false;
  if (machineTiles(save).some(m => m.x === x && m.z === z)) return false;
  return !entryTiles(save).has(key);
}

// ---------- Economy ----------
export const maxLevel = save => 3 + (save.research.ingenieria || 0);
export const upgradeCost = (type, level) => Math.round(STRUCTURES[type].cost * UPGRADE_FACTOR[level]);
export const invested = (type, level) => { let t = STRUCTURES[type].cost; for (let l = 1; l < level; l++) t += upgradeCost(type, l); return t; };
// Selling or moving never loses money: you get everything back, minus whatever is still broken.
export const sellValue = s => Math.floor(invested(s.type, s.lvl) * Math.max(0, Math.min(1, s.hp)));
export const repairCost = s => Math.ceil(invested(s.type, s.lvl) * 0.45 * (1 - Math.max(0, Math.min(1, s.hp))));
export function structureStats(type, level = 1, research = {}) {
  const s = STRUCTURES[type], l = level - 1;
  return { ...s, hp: Math.round(s.hp * (1 + 0.35 * l) * (1 + 0.15 * (research.blindaje || 0))), dmg: (s.dmg || 0) * (1 + 0.45 * l) * (1 + 0.1 * (research.balistica || 0)),
    range: (s.range || 0) + 0.3 * l, rate: (s.rate || 0) * (1 + 0.06 * l) * (1 + 0.06 * (research.servos || 0)) };
}
export function robotStats(type, research = {}) {
  const r = ROBOTS[type], k = 1 + 0.15 * (research.robotica || 0);
  return { ...r, hp: Math.round(r.hp * k * (1 + 0.15 * (research.blindaje || 0))), dmg: (r.dmg || 0) * k, heal: (r.heal || 0) * k };
}
export const robotCap = save => MAX_ROBOTS_PER_LEVEL * moduleLevel(save, 'taller');
export const powerCap = save => 6 + 3 * (save.reactor - 1);
export const powerUsed = save => save.structures.reduce((t, s) => t + STRUCTURES[s.type].power, 0) + save.robots.reduce((t, r) => t + ROBOTS[r.type].power, 0);
export const coreMaxHp = save => Math.round(CORE_HP * (1 + 0.25 * (save.reactor - 1)) * (1 + 0.2 * (save.research.nucleo || 0)));
export const reactorCost = lvl => ({ scrap: Math.round(260 * Math.pow(1.65, lvl - 1)), shards: Math.max(0, lvl - 2) });
export const moduleCost = (id, lvl) => ({ scrap: Math.round(MODULES[id].cost * Math.pow(1.7, lvl)), shards: lvl >= 2 ? lvl : 0 });
export const coreRepairCost = (save, hpFrac) => Math.ceil(coreMaxHp(save) * (1 - hpFrac) / 4);
export const machineRepairCost = hpFrac => Math.ceil(MACHINE_HP * (1 - hpFrac) / 3);
export const hatchRepairCost = (lvl, hpFrac) => Math.ceil((60 + hatchUpgradeCost(lvl)) * (1 - hpFrac) * 0.8);
export const killScrap = (type, wave, save, elite = false) => Math.round(ENEMIES[type].scrap * (1 + 0.04 * wave) * (1 + 0.1 * (save.research.reciclaje || 0)) * (elite ? 3 : 1));
export const waveReward = (n, save) => ({ scrap: 30 + 10 * n + 50 * moduleLevel(save, 'refineria'), shards: 1 + Math.floor(n / 4) });
export function moduleState(save, id) {
  if (moduleLevel(save, id) > 0) return 'built';
  return save.wave >= MODULES[id].unlock ? 'available' : 'locked';
}

// ---------- Endless waves ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hpScale = n => 1 + 0.1 * (n - 1) + 0.006 * (n - 1) * (n - 1);
export const dmgScale = n => 1 + 0.03 * (n - 1);
export const eliteChance = n => (n < 10 ? 0 : Math.min(0.25, (n - 9) * 0.02));
export const bossesFor = n => (n % 5 ? [] : n >= 20 ? ['weaver', 'herald'] : [n % 10 === 5 ? 'weaver' : 'herald']);
export function waveBreaches(n, save) {
  const open = activeHatches(save).sort((a, b) => a.id.localeCompare(b.id));
  if (n <= 2) return open.filter(h => h.id === 'hangar-door');
  const random = rng(n * 977 + Object.values(save.modules).reduce((t, l) => t + l, 0) * 31);
  for (let i = open.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [open[i], open[j]] = [open[j], open[i]]; }
  return open.slice(0, Math.min(open.length, 1 + Math.floor((n - 1) / 3)));
}
// [{type, t, breach, elite}] sorted by time. Drills get no breach: they make their own.
export function waveSchedule(n, save) {
  const breaches = waveBreaches(n, save), random = rng(n * 7919 + 17), list = [];
  if (!breaches.length) return [];
  const bosses = bossesFor(n);
  let budget = (8 + 8 * n + 0.5 * n * n) * (bosses.length ? 0.6 : 1);
  const pool = Object.entries(ENEMIES).filter(([, e]) => e.from && e.from <= n);
  const total = pool.reduce((t, [, e]) => t + e.weight, 0);
  while (budget > 0 && list.length < 260) {
    let r = random() * total, pick = pool[0];
    for (const p of pool) { r -= p[1].weight; if (r <= 0) { pick = p; break; } }
    if (pick[1].cost > budget + 1) pick = pool[0];
    list.push({ type: pick[0] }); budget -= pick[1].cost;
  }
  const duration = Math.min(70, 16 + n * 1.6), bursts = Math.max(2, Math.round(duration / 9));
  list.forEach((e, i) => {
    const burst = Math.floor((i / list.length) * bursts);
    e.t = Math.round((3 + (duration * burst) / bursts + random() * 4) * 100) / 100;
    e.breach = ENEMIES[e.type].drill ? null : breaches[Math.floor(random() * breaches.length)].id;
    e.elite = random() < eliteChance(n);
  });
  bosses.forEach((type, i) => list.push({ type, t: 6 + i * 12, breach: breaches[i % breaches.length].id, elite: false }));
  return list.sort((a, b) => a.t - b.t);
}
export const newEnemiesIn = (n, save) => [...new Set(waveSchedule(n, save).map(e => e.type))].filter(t => !(save.seen || []).includes(t));

// ---------- Saves ----------
export function newSave() {
  return { v: SAVE_VERSION, wave: 0, best: 0, scrap: START.scrap, shards: START.shards, core: 1, reactor: 1, modules: {}, machines: {}, structures: [], robots: [],
    research: {}, hatches: {}, holes: [], achievements: {}, seen: [], stats: { kills: 0, bosses: 0, built: 0, fails: 0, runs: 1, playMs: 0 }, updatedAt: 0 };
}
const int = (v, min, max, fallback = min) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.floor(Number(v)))) : fallback);
const frac = (v, fallback = 1) => (Number.isFinite(Number(v)) ? Math.min(1, Math.max(0, Number(v))) : fallback);
export function normaliseSave(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Partida no válida.');
  const save = newSave();
  const achievements = input.achievements && typeof input.achievements === 'object' ? input.achievements : {};
  for (const a of ACHIEVEMENTS) if (achievements[a.id]) save.achievements[a.id] = int(achievements[a.id], 1, 9e15, 1);
  const stats = input.stats && typeof input.stats === 'object' ? input.stats : {};
  for (const k of Object.keys(save.stats)) save.stats[k] = int(stats[k], 0, 1e12, save.stats[k]);
  save.best = int(input.best, 0, 100000);
  save.updatedAt = int(input.updatedAt, 0, 9e15);
  if (input.v !== SAVE_VERSION) return save; // the story-mode save of version 1 starts over; stats and best stay
  save.wave = int(input.wave, 0, 100000); save.best = Math.max(save.best, save.wave);
  save.scrap = int(input.scrap, 0, 1e9); save.shards = int(input.shards, 0, 1e7);
  save.core = frac(input.core); save.reactor = int(input.reactor, 1, REACTOR_MAX, 1);
  for (const id of Object.keys(MODULES)) { const l = int(input.modules?.[id], 0, MODULE_MAX, 0); if (l) { save.modules[id] = l; save.machines[id] = frac(input.machines?.[id]); } }
  for (const id of Object.keys(RESEARCH)) { const l = int(input.research?.[id], 0, RESEARCH[id].max, 0); if (l) save.research[id] = l; }
  for (const h of activeHatches(save)) { const s = input.hatches?.[h.id]; if (s) save.hatches[h.id] = { lvl: int(s.lvl, 1, 4, 1), hp: frac(s.hp) }; }
  const floor = floorTiles(builtAreas(save)), taken = new Set(machineTiles(save).map(m => tileKey(m.x, m.z)));
  for (const s of (Array.isArray(input.structures) ? input.structures : []).slice(0, 200)) {
    if (!s || !STRUCTURES[s.type]) continue;
    const x = int(s.x, -GRID, GRID), z = int(s.z, -GRID, GRID), key = tileKey(x, z);
    if (!floor.has(key) || isCoreTile(x, z) || taken.has(key)) continue;
    taken.add(key);
    save.structures.push({ type: s.type, x, z, lvl: int(s.lvl, 1, 6, 1), hp: frac(s.hp) });
  }
  for (const r of (Array.isArray(input.robots) ? input.robots : []).filter(r => r && ROBOTS[r.type]).slice(0, robotCap(save))) {
    const x = Number(r.x), z = Number(r.z);
    save.robots.push({ type: r.type, x: Number.isFinite(x) ? Math.round(x * 10) / 10 : 0, z: Number.isFinite(z) ? Math.round(z * 10) / 10 : 3, mode: r.mode === 'guard' ? 'guard' : 'follow', hp: frac(r.hp) });
  }
  const walls = new Set(HATCHES.flatMap(h => h.tiles.map(([x, z]) => tileKey(x, z))));
  for (const h of (Array.isArray(input.holes) ? input.holes : []).slice(0, 40)) {
    if (!Array.isArray(h)) continue;
    const [x, z, nx, nz] = h.map(v => int(v, -GRID, GRID));
    if (Math.abs(nx) + Math.abs(nz) !== 1 || floor.has(tileKey(x, z)) || walls.has(tileKey(x, z)) || !floor.has(tileKey(x - nx, z - nz))) continue;
    save.holes.push([x, z, nx, nz]);
  }
  save.seen = (Array.isArray(input.seen) ? input.seen : []).filter(t => ENEMIES[t]);
  return save;
}
