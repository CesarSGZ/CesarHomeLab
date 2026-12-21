// GUERRA ORBITAL: the strategy mode of DERIVA (César, 21-12-2026). All the rules and numbers, without a screen: what the page draws
// (deriva/orbital.js), what the bots play and what the tests check.
//
// DETERMINISTIC ON PURPOSE. In a live game nobody sends positions: every player runs this same simulation and only the orders travel, so
// the same orders on the same tick must give the same game in every browser. Rules of the file:
//   · only + − × ÷ and Math.sqrt/floor/min/max/abs/imul. Never sin, cos, pow, hypot, atan2 or Math.random (engines round them differently);
//   · chance comes from rnd(S), whose state is in the game; nothing depends on the clock or on what somebody is looking at;
//   · the state S is plain data (JSON), so it can be sent whole to whoever comes back or falls out of step. What is derived (terrain, paths)
//     hangs from W and is made again from S.
//
// The world: round bodies. A position is a unit vector (x, y, z) on body `b`; distances are chords times its radius R.
export const TICK = 0.1, FRAME_TICKS = 2, MAX_SIDES = 6, UNIT_CAP = 150, CRYSTAL = 31;

// ---------------- Pieces ----------------
// layer: land, sea, sub, air, orb. hit: what a weapon reaches (g land and buildings, n ships, s submarines, a air, o orbit). dmg per shot, cd
// seconds between shots, rng in tiles, spl radius of splash. cost in mineral; the energy goes with it (ENERGY_PER). br: how much it builds per second.
const w = (dmg, cd, rng, hit = 'gn', spl = 0, fx = 'ray') => ({ dmg, cd, rng, hit, spl, fx });
export const UNITS = Object.freeze({
  capitana: { name: 'Capitana', layer: 'land', cost: 5000, hp: 7000, spd: 2.6, vis: 16, br: 22, builds: 'base', w: [w(90, 0.6, 9, 'gna', 0, 'plasma')], big: 1.7, text: 'Tu mando. Construye, pelea y repara. Si cae, tu bando cae con ella.' },
  // Robots: fast and cheap.
  obrero: { name: 'Obrero', layer: 'land', at: 'taller', cost: 130, hp: 120, spd: 4, vis: 9, br: 10, builds: 'base', text: 'Robot constructor.' },
  soldado: { name: 'Soldado', layer: 'land', at: 'taller', cost: 48, hp: 130, spd: 4.4, vis: 11, w: [w(12, 0.5, 6.5, 'gn', 0, 'ray')], text: 'Barato y rápido. En grupo, temible.' },
  enjambre: { name: 'Enjambre', layer: 'land', at: 'taller', cost: 75, hp: 90, spd: 6.4, vis: 14, w: [w(7, 0.25, 4.5, 'gna', 0, 'ray')], text: 'El más rápido: asalta extractores y también tira a lo que vuela.' },
  bastion: { name: 'Bastión', layer: 'land', at: 'taller2', cost: 340, hp: 1900, spd: 2.7, vis: 10, w: [w(70, 1, 3.5, 'gn', 1.2, 'boom')], big: 1.25, text: 'Un muro que anda y aplasta.' },
  tirador: { name: 'Tirador', layer: 'land', at: 'taller2', cost: 260, hp: 220, spd: 3.6, vis: 16, w: [w(230, 3, 15, 'gn', 0, 'rail')], text: 'Un disparo desde muy lejos.' },
  mecanico: { name: 'Mecánico', layer: 'land', at: 'taller2', cost: 180, hp: 320, spd: 4, vis: 10, heal: 28, br: 14, builds: 'adv', text: 'Repara a los que lucha a su lado y levanta los edificios avanzados.' },
  titan: { name: 'Titán', layer: 'land', at: 'taller2', cost: 3200, hp: 14000, spd: 1.8, vis: 14, w: [w(420, 1.4, 6, 'gn', 2.6, 'boom'), w(60, 0.4, 10, 'gna', 0, 'plasma')], big: 2.6, text: 'Un mecha gigante. Lento, carísimo y casi imparable en tierra.' },
  // Armour: slower, tougher.
  zapa: { name: 'Zapa', layer: 'land', at: 'blindados', cost: 160, hp: 260, spd: 3, vis: 9, br: 13, builds: 'base', text: 'Oruga constructora: más lenta que el obrero, construye más.' },
  rodador: { name: 'Rodador', layer: 'land', at: 'blindados', cost: 100, hp: 420, spd: 3, vis: 10, w: [w(34, 1, 7, 'gn', 0, 'shell')], text: 'El tanque de siempre.' },
  erizo: { name: 'Erizo', layer: 'land', at: 'blindados', cost: 90, hp: 240, spd: 3.4, vis: 14, w: [w(40, 0.9, 11, 'a', 1, 'missile')], text: 'Antiaéreo sobre orugas.' },
  ascua: { name: 'Ascua', layer: 'land', at: 'blindados', cost: 120, hp: 620, spd: 3.6, vis: 8, w: [w(16, 0.2, 2.6, 'gn', 1, 'flame')], text: 'Lanzallamas: devastador si llega.' },
  coloso: { name: 'Coloso', layer: 'land', at: 'blindados2', cost: 420, hp: 2300, spd: 2.3, vis: 11, w: [w(180, 1.6, 8.5, 'gn', 0.8, 'shell')], big: 1.4, text: 'Tanque pesado.' },
  trueno: { name: 'Trueno', layer: 'land', at: 'blindados2', cost: 460, hp: 420, spd: 2, vis: 9, w: [w(260, 5, 24, 'gn', 2.2, 'arc')], big: 1.2, text: 'Artillería móvil: bombardea lo que ven los demás.' },
  // Air.
  colibri: { name: 'Colibrí', layer: 'air', at: 'aerodromo', cost: 110, hp: 80, spd: 9, vis: 20, br: 7, builds: 'base', text: 'Constructor volador: llega a cualquier isla.' },
  halcon: { name: 'Halcón', layer: 'air', at: 'aerodromo', cost: 110, hp: 150, spd: 12, vis: 14, w: [w(30, 0.7, 6, 'a', 0, 'missile')], text: 'Caza: solo dispara a lo que vuela.' },
  moscardon: { name: 'Moscardón', layer: 'air', at: 'aerodromo', cost: 150, hp: 240, spd: 9, vis: 12, w: [w(130, 3.4, 2.5, 'gn', 2, 'bomb')], text: 'Bombardero ligero.' },
  condor: { name: 'Cóndor', layer: 'air', at: 'aerodromo2', cost: 420, hp: 1100, spd: 6, vis: 13, w: [w(26, 0.3, 6, 'gn', 0, 'plasma')], big: 1.4, text: 'Cañonera: se queda encima y no para.' },
  albatros: { name: 'Albatros', layer: 'air', at: 'aerodromo2', cost: 620, hp: 900, spd: 8, vis: 14, w: [w(620, 6, 3, 'gn', 3.4, 'bomb')], big: 1.5, text: 'Bombardero pesado.' },
  // Sea.
  barcaza: { name: 'Barcaza', layer: 'sea', at: 'astillero', cost: 170, hp: 400, spd: 3.6, vis: 10, br: 13, builds: 'naval', text: 'Constructora de mar.' },
  delfin: { name: 'Delfín', layer: 'sea', at: 'astillero', cost: 220, hp: 900, spd: 4.4, vis: 13, w: [w(40, 0.8, 9, 'gna', 0, 'shell')], big: 1.2, text: 'Fragata para todo.' },
  anguila: { name: 'Anguila', layer: 'sub', at: 'astillero', cost: 200, hp: 380, spd: 4, vis: 11, w: [w(120, 2, 9, 'ns', 0, 'missile')], text: 'Submarino: solo lo ven y lo alcanzan los torpedos.' },
  narval: { name: 'Narval', layer: 'sea', at: 'astillero2', cost: 900, hp: 3600, spd: 2.8, vis: 14, w: [w(200, 1.6, 17, 'gn', 1.4, 'arc'), w(30, 0.5, 10, 'a', 0, 'missile')], big: 1.9, text: 'Acorazado: manda en la costa.' },
  // Orbit.
  sonda: { name: 'Sonda', layer: 'orb', at: 'cosmodromo', cost: 180, hp: 120, spd: 5, vis: 26, radar: 40, text: 'Ojo en órbita: ve desde arriba y salta a otros mundos.' },
  avispa: { name: 'Avispa', layer: 'orb', at: 'cosmodromo', cost: 260, hp: 420, spd: 6, vis: 14, w: [w(45, 0.7, 8, 'o', 0, 'ray')], text: 'Caza orbital.' },
  lanzadera: { name: 'Lanzadera', layer: 'orb', at: 'cosmodromo', cost: 260, hp: 600, spd: 5, vis: 12, hold: 10, big: 1.3, text: 'Lleva hasta diez unidades de tierra a otro mundo.' },
  arquitecta: { name: 'Arquitecta', layer: 'orb', at: 'cosmodromo', cost: 420, hp: 300, spd: 4, vis: 12, br: 16, builds: 'orbit', text: 'Constructora orbital: baja módulos a cualquier mundo.' },
  lanza: { name: 'Lanza solar', layer: 'orb', at: 'cosmodromo2', cost: 1500, hp: 1300, spd: 2.6, vis: 16, w: [w(520, 3, 7, 'gn', 1.4, 'beam')], big: 1.6, text: 'Un rayo que cae desde la órbita.' },
  cosechadora: { name: 'Cosechadora', layer: 'orb', at: 'cosmodromo2', cost: 900, hp: 900, spd: 2.4, vis: 10, gas: 900, big: 1.6, text: 'En la órbita de un gigante gaseoso da muchísima energía.' },
  // The Vítreos: nobody's side.
  roedor: { name: 'Vítreo', layer: 'land', cost: 40, hp: 150, spd: 3.6, vis: 9, w: [w(14, 0.7, 1.8, 'gn', 0, 'bite')], wild: true },
  quebrador: { name: 'Quebrador', layer: 'land', cost: 260, hp: 1300, spd: 2.6, vis: 10, w: [w(80, 1.2, 2.4, 'gn', 1.2, 'bite')], big: 1.5, wild: true },
});
// group: where it shows in the menu. on: land (default), sea, spot (a vein), any (orbital drop). r: how much floor it takes.
export const BUILDS = Object.freeze({
  extractor: { name: 'Extractor', cost: 150, hp: 500, r: 1, on: 'spot', m: 7, vis: 6, by: ['base', 'naval', 'orbit', 'adv'], group: 'eco', text: '+7 de mineral por segundo. Solo sobre una veta.' },
  extractor2: { name: 'Extractor profundo', cost: 900, hp: 1600, r: 1.2, on: 'spot', m: 24, vis: 6, by: ['adv'], tier: 2, group: 'eco', text: '+24 de mineral por segundo. Sustituye al extractor.' },
  generador: { name: 'Generador', cost: 220, hp: 500, r: 1.4, e: 90, vis: 6, by: ['base', 'naval', 'orbit', 'adv'], group: 'eco', text: '+90 de energía por segundo.' },
  fusion: { name: 'Reactor de fusión', cost: 1500, hp: 2200, r: 2, e: 900, vis: 6, by: ['adv'], tier: 2, group: 'eco', blast: [700, 5], text: '+900 de energía por segundo. Si lo revientan, arrasa lo de alrededor.' },
  almacen: { name: 'Almacén', cost: 260, hp: 900, r: 1.4, store: [1200, 6000], vis: 6, by: ['base', 'adv'], group: 'eco', text: 'Guarda 1.200 de mineral y 6.000 de energía más.' },
  taller: { name: 'Taller de robots', cost: 420, hp: 2200, r: 2, br: 16, vis: 9, by: ['base', 'orbit'], group: 'fab', text: 'Obreros, soldados y enjambres.' },
  blindados: { name: 'Fábrica de blindados', cost: 520, hp: 2800, r: 2, br: 18, vis: 9, by: ['base', 'orbit'], group: 'fab', text: 'Zapas, rodadores, erizos y ascuas.' },
  aerodromo: { name: 'Aeródromo', cost: 480, hp: 2000, r: 2, br: 16, vis: 9, by: ['base', 'orbit'], group: 'fab', text: 'Colibríes, halcones y moscardones.' },
  astillero: { name: 'Astillero', cost: 480, hp: 2600, r: 2.2, br: 18, on: 'sea', vis: 9, by: ['base', 'naval'], group: 'fab', text: 'Barcos y submarinos. En el agua.' },
  taller2: { name: 'Taller avanzado', cost: 1700, hp: 4200, r: 2.2, br: 36, vis: 9, by: ['base'], tier: 2, need: 'taller', group: 'fab', text: 'Bastiones, tiradores, mecánicos y titanes. Los mecánicos abren lo avanzado.' },
  blindados2: { name: 'Fábrica pesada', cost: 1900, hp: 5200, r: 2.2, br: 40, vis: 9, by: ['base', 'adv'], tier: 2, need: 'blindados', group: 'fab', text: 'Colosos y truenos.' },
  aerodromo2: { name: 'Aeródromo avanzado', cost: 1700, hp: 3800, r: 2.2, br: 36, vis: 9, by: ['base', 'adv'], tier: 2, need: 'aerodromo', group: 'fab', text: 'Cóndores y albatros.' },
  astillero2: { name: 'Astillero avanzado', cost: 1900, hp: 4800, r: 2.4, br: 40, on: 'sea', vis: 9, by: ['naval'], tier: 2, need: 'astillero', group: 'fab', text: 'Narvales.' },
  cosmodromo: { name: 'Cosmódromo', cost: 900, hp: 2600, r: 2.2, br: 22, vis: 9, by: ['base', 'orbit'], group: 'fab', text: 'Lo que vuela en órbita: sondas, avispas, lanzaderas y arquitectas.' },
  cosmodromo2: { name: 'Cosmódromo avanzado', cost: 2600, hp: 4200, r: 2.4, br: 40, vis: 9, by: ['adv', 'orbit'], tier: 2, need: 'cosmodromo', group: 'fab', text: 'Lanzas solares y cosechadoras.' },
  pulso: { name: 'Torreta de pulso', cost: 160, hp: 900, r: 0.8, vis: 12, by: ['base', 'naval', 'orbit', 'adv'], group: 'def', w: [w(26, 0.5, 9, 'gn', 0, 'ray')], text: 'Defensa barata contra tierra y mar.' },
  laser: { name: 'Torre láser', cost: 720, hp: 3000, r: 1.1, vis: 14, by: ['adv'], tier: 2, group: 'def', w: [w(150, 0.8, 13, 'gn', 0, 'beam')], text: 'Defensa pesada.' },
  espino: { name: 'Espino', cost: 180, hp: 800, r: 0.8, vis: 15, by: ['base', 'naval', 'orbit', 'adv'], group: 'def', w: [w(55, 0.8, 14, 'a', 1, 'missile')], text: 'Antiaéreo fijo.' },
  torpedos: { name: 'Lanzatorpedos', cost: 200, hp: 900, r: 0.9, on: 'sea', vis: 13, by: ['base', 'naval'], group: 'def', w: [w(110, 1.6, 12, 'ns', 0, 'missile')], text: 'Contra barcos y submarinos.' },
  aguja: { name: 'Aguja', cost: 650, hp: 1500, r: 1, vis: 14, by: ['base', 'adv', 'orbit'], group: 'def', w: [w(190, 1.6, 20, 'o', 0, 'beam')], text: 'Dispara a lo que hay en órbita.' },
  obus: { name: 'Gran obús', cost: 2400, hp: 2600, r: 1.8, vis: 8, by: ['adv'], tier: 2, group: 'def', w: [w(620, 6, 44, 'gn', 3, 'arc')], text: 'Alcanza medio planeta, si algo tuyo ve el objetivo.' },
  radar: { name: 'Radar', cost: 180, hp: 500, r: 0.8, vis: 12, radar: 30, up: 20, by: ['base', 'naval', 'orbit', 'adv'], group: 'def', text: 'Detecta a treinta casillas. Sin energía se apaga.' },
  radar2: { name: 'Gran radar', cost: 900, hp: 900, r: 1.2, vis: 16, radar: 64, up: 90, by: ['adv'], tier: 2, group: 'def', text: 'Detecta casi todo un hemisferio.' },
  portal: { name: 'Portal', cost: 600, hp: 1400, r: 1.6, vis: 8, up: 40, by: ['base', 'adv', 'orbit'], group: 'esp', text: 'Con otro tuyo en otro mundo, tus tropas cruzan de uno a otro. Gasta energía.' },
  catapulta: { name: 'Catapulta', cost: 1600, hp: 2600, r: 2, vis: 8, by: ['adv', 'base'], tier: 2, need: 'taller2', group: 'esp', text: 'Lanza a tus tropas de tierra a cualquier punto de cualquier mundo.' },
  silo: { name: 'Silo Supernova', cost: 4200, hp: 3200, r: 2, vis: 8, by: ['adv'], tier: 2, group: 'esp', ammo: ['nova', 5200, 45], text: 'Fabrica misiles que borran una región entera, en este mundo o en otro.' },
  paraguas: { name: 'Paraguas', cost: 2200, hp: 2600, r: 1.8, vis: 8, by: ['adv'], tier: 2, group: 'esp', ammo: ['anti', 1300, 40], shield: 26, text: 'Fabrica interceptores: derriba las supernovas que caigan a menos de 26 casillas.' },
  propulsor: { name: 'Propulsor de luna', cost: 2600, hp: 4200, r: 2.4, vis: 8, by: ['adv', 'orbit'], tier: 2, group: 'esp', moon: true, text: 'Con tres en una luna, puedes lanzarla contra otro mundo.' },
  resonador: { name: 'Resonador', cost: 3600, hp: 4200, r: 2.4, vis: 8, by: ['adv', 'orbit'], tier: 2, group: 'esp', crystal: true, text: 'En los tres polos de un mundo de cristal: juntos disparan un rayo que parte un mundo entero.' },
  nido: { name: 'Nido', cost: 600, hp: 1600, r: 1.4, vis: 9, by: [], wild: true, text: 'Los Vítreos salen de aquí.' },
});
export const DEFS = Object.freeze({ ...UNITS, ...BUILDS });
export const isB = k => k in BUILDS;
export const ENERGY_PER = 4; // energy each unit of mineral takes when it is spent building
export const THRUSTERS = 3, POLES = 3, TRANSIT = 26, POD = 14, NOVA_SECS = 24, SMASH_SECS = 50, BEAM_SECS = 20, PORTAL_COST = 60, CATAPULT_COST = 240;
export const NOVA = { dmg: 12000, r: 11 };
export const madeAt = f => Object.keys(UNITS).filter(k => UNITS[k].at === f);
export const canBuild = k => { const g = DEFS[k]?.builds; return g ? Object.keys(BUILDS).filter(b => BUILDS[b].by.includes(g)) : []; };

// ---------------- Worlds ----------------
export const KINDS = Object.freeze({
  templado: { name: 'Mundo templado', sea: 0.42, peak: 0.7, low: 0x3f8f4a, high: 0x8a7a55, wet: 0x1f5fa8, rock: 0x6a6258 },
  desierto: { name: 'Desierto', sea: 0.12, peak: 0.66, low: 0xc99a55, high: 0x9a5f38, wet: 0x3a8a8a, rock: 0x7a4a34 },
  hielo: { name: 'Mundo helado', sea: 0.3, peak: 0.68, low: 0xdfeaf4, high: 0xa9c4da, wet: 0x2a5f8f, rock: 0x7f98ae },
  volcan: { name: 'Mundo volcánico', sea: 0.26, peak: 0.64, low: 0x3a3034, high: 0x5a4640, wet: 0xff5a1a, rock: 0x231c20, dry: true },
  luna: { name: 'Luna', sea: 0, peak: 0.74, low: 0x9a9aa4, high: 0x6f6f7a, wet: 0, rock: 0x565660, moon: true },
  cristal: { name: 'Mundo de cristal', sea: 0, peak: 0.72, low: 0x3a3f6a, high: 0x7a5ad0, wet: 0, rock: 0x9fe8ff, crystal: true },
  gigante: { name: 'Gigante gaseoso', gas: true, low: 0xd8a870, high: 0xb0764a, wet: 0, rock: 0 },
});
// Systems to play in: bodies [kind, radius, name, orbits, orbit distance], and how many sides fit.
export const MAPS = Object.freeze({
  tantalo: { name: 'Tántalo y su luna', sides: 4, text: 'Un mundo con mar y una luna que se puede lanzar. Para empezar.', bodies: [['templado', 42, 'Tántalo', null, 0], ['luna', 22, 'Lázaro', 0, 120]] },
  duelo: { name: 'Duelo en el desierto', sides: 2, text: 'Un solo mundo pequeño. Partidas cortas.', bodies: [['desierto', 32, 'Kepler', null, 0]] },
  gemelos: { name: 'Mundos gemelos', sides: 6, text: 'Dos mundos y una luna para cada uno. Toca cruzar el espacio.', bodies: [['templado', 38, 'Vega', null, 0], ['hielo', 38, 'Boreal', null, 260], ['luna', 20, 'Orfeo', 0, 105], ['luna', 20, 'Umbra', 1, 105]] },
  corona: { name: 'La Corona', sides: 6, text: 'Un mundo volcánico, uno de cristal con su arma dormida, un gigante gaseoso y dos lunas.', bodies: [['volcan', 40, 'Brasa', null, 0], ['cristal', 26, 'El Origen', null, 210], ['gigante', 60, 'Coloso', null, 430], ['luna', 20, 'Ceniza', 0, 108], ['templado', 28, 'Zarza', 2, 170]] },
});
export const COLORS = Object.freeze([0x4db8ff, 0xff5a5a, 0x6dff8c, 0xffc640, 0xc77aff, 0xff8a3a]);
export const LEVELS = Object.freeze([
  { name: 'Fácil', eco: 0.7, think: 60, army: 22, text: 'Aprende a la vez que tú.' },
  { name: 'Normal', eco: 1, think: 35, army: 26, text: 'Se expande y ataca.' },
  { name: 'Difícil', eco: 1.15, think: 18, army: 32, text: 'Presiona pronto, sube de nivel y usa el espacio.' },
  { name: 'Brutal', eco: 1.5, think: 10, army: 38, text: 'Con ventaja de recursos. No perdona.' },
]);

// ---------------- Numbers that never differ ----------------
export function rnd(S) { S.rng = (S.rng + 0x6d2b79f5) | 0; let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const fade = t => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k;
function noise(x, y, z, s) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), q = fade(z - Z), c = (i, j, k) => hash(X + i, Y + j, Z + k, s); return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), q); }
export const heightAt = (x, y, z, s) => 0.56 * noise(x * 2.1 + 9, y * 2.1 + 9, z * 2.1 + 9, s) + 0.29 * noise(x * 4.7 + 9, y * 4.7 + 9, z * 4.7 + 9, s + 7) + 0.15 * noise(x * 10 + 19, y * 10 + 19, z * 10 + 19, s + 13);
const norm = v => { const l = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1; v.x /= l; v.y /= l; v.z /= l; return v; };
export const chord = (a, b) => { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return Math.sqrt(x * x + y * y + z * z); };
// A step of `d` (in radii) from `p` towards `to` along the ground.
export function slide(p, to, d) { const k = p.x * to.x + p.y * to.y + p.z * to.z; let x = to.x - k * p.x, y = to.y - k * p.y, z = to.z - k * p.z; const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-9) return p; const q = Math.min(d, l) / l; p.x += x * q; p.y += y * q; p.z += z * q; return norm(p); }
// Two directions along the ground at p (for offsets).
export function tangents(p) { const a = Math.abs(p.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, u = norm({ x: a.y * p.z - a.z * p.y, y: a.z * p.x - a.x * p.z, z: a.x * p.y - a.y * p.x }); return [u, { x: p.y * u.z - p.z * u.y, y: p.z * u.x - p.x * u.z, z: p.x * u.y - p.y * u.x }]; }
export const offset = (p, a, b, R) => { const [u, v] = tangents(p); return norm({ x: p.x + (u.x * a + v.x * b) / R, y: p.y + (u.y * a + v.y * b) / R, z: p.z + (u.z * a + v.z * b) / R }); };

// ---------------- Terrain (made from the body's seed) ----------------
// Each body is a cube blown up into a sphere: six faces of N × N cells. pass: 0 nobody, 1 land, 2 sea.
const terrains = new Map(), NB = 14; // neighbours a cell can have: eight, and a few more where two faces of the cube meet
export function terrain(body) {
  const key = `${body.kind}|${body.R}|${body.seed}`; if (terrains.has(key)) return terrains.get(key);
  const K = KINDS[body.kind], N = Math.max(8, Math.round(body.R / 2)), n = 6 * N * N, T = { N, n, key, x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n), h: new Float64Array(n), pass: new Uint8Array(n), nb: new Int32Array(n * NB).fill(-1), spots: [], fields: new Map() };
  T.cell = p => { const ax = Math.abs(p.x), ay = Math.abs(p.y), az = Math.abs(p.z); let f, u, v; if (ax >= ay && ax >= az) { f = p.x > 0 ? 0 : 1; u = p.y / ax; v = p.z / ax; } else if (ay >= az) { f = p.y > 0 ? 2 : 3; u = p.x / ay; v = p.z / ay; } else { f = p.z > 0 ? 4 : 5; u = p.x / az; v = p.y / az; } const i = Math.min(N - 1, Math.max(0, Math.floor((u + 1) / 2 * N))), j = Math.min(N - 1, Math.max(0, Math.floor((v + 1) / 2 * N))); return f * N * N + i * N + j; };
  for (let c = 0; c < n; c++) { const f = Math.floor(c / (N * N)), i = Math.floor((c % (N * N)) / N), j = c % N, u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1, s = f % 2 ? -1 : 1, p = norm(f < 2 ? { x: s, y: u, z: v } : f < 4 ? { x: u, y: s, z: v } : { x: u, y: v, z: s }); T.x[c] = p.x; T.y[c] = p.y; T.z[c] = p.z; }
  if (!K.gas) {
    for (let c = 0; c < n; c++) T.h[c] = heightAt(T.x[c], T.y[c], T.z[c], body.seed);
    // Sea and peaks by share of the surface, so every seed gives a fair world.
    const sorted = [...T.h].sort((a, b) => a - b); T.sea = K.sea ? sorted[Math.floor(n * K.sea)] : -1; T.peak = Math.max(sorted[Math.floor(n * 0.9)], 0.5);
    for (let c = 0; c < n; c++) T.pass[c] = T.h[c] < T.sea ? (K.dry ? 0 : 2) : T.h[c] > T.peak ? 0 : 1;
  }
  const at = c => ({ x: T.x[c], y: T.y[c], z: T.z[c] }); T.at = at; const step = 2 / N;
  for (let c = 0; c < n; c++) { const p = at(c), [u, v] = tangents(p), seen = new Set([c]); let q = 0; for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) for (const m of [0.8, 1.05]) { const t = T.cell(norm({ x: p.x + (u.x * a + v.x * b) * step * m, y: p.y + (u.y * a + v.y * b) * step * m, z: p.z + (u.z * a + v.z * b) * step * m })); if (seen.has(t) || q >= 8) continue; seen.add(t); T.nb[c * NB + q++] = t; } }
  // Neighbours both ways, or a path could go somewhere it cannot come back from.
  for (let c = 0; c < n; c++) for (let i = 0; i < NB; i++) { const t = T.nb[c * NB + i]; if (t < 0) continue; let has = false, hole = -1; for (let j = 0; j < NB; j++) { if (T.nb[t * NB + j] === c) has = true; else if (T.nb[t * NB + j] < 0 && hole < 0) hole = j; } if (!has && hole >= 0) T.nb[t * NB + hole] = c; }
  if (!K.gas) {
    // The biggest stretch of land is where people start; veins are spread all over (a few under the sea).
    const land = new Int32Array(n).fill(-1), sizes = []; for (let c = 0; c < n; c++) { if (T.pass[c] !== 1 || land[c] >= 0) continue; const id = sizes.length, q = [c]; land[c] = id; for (let i = 0; i < q.length; i++) for (let k = 0; k < NB; k++) { const t = T.nb[q[i] * NB + k]; if (t >= 0 && T.pass[t] === 1 && land[t] < 0) { land[t] = id; q.push(t); } } sizes.push(q.length); }
    T.land = land; T.sizes = sizes; T.main = sizes.indexOf(Math.max(...sizes));
    const s = { rng: body.seed * 7 + 3 }, want = Math.round(body.R * body.R / 34) + 5, gap = 6.5 / body.R; for (let k = 0; k < want * 30 && T.spots.length < want; k++) { const c = Math.floor(rnd(s) * n); if (!T.pass[c]) continue; if (T.pass[c] === 2 && rnd(s) < 0.6) continue; const p = at(c); if (T.spots.every(q => chord(p, q) > gap)) T.spots.push(p); }
  }
  terrains.set(key, T); return T;
}
const DOM = { land: 1, sea: 2, sub: 2 };
export const passable = (T, c, layer) => { const d = DOM[layer]; return !d || T.pass[c] === d; };
// Steps to a cell for whoever moves in that layer (a wave from the goal). Kept: the same goal always gives the same field.
function field(T, goal, layer) {
  const d = DOM[layer], key = goal * 3 + d; let f = T.fields.get(key); if (f) return f; if (T.fields.size > 160) T.fields.clear();
  f = new Int16Array(T.n).fill(32000); const q = [goal]; f[goal] = 0; for (let i = 0; i < q.length; i++) { const c = q[i]; for (let k = 0; k < NB; k++) { const t = T.nb[c * NB + k]; if (t >= 0 && f[t] === 32000 && T.pass[t] === d) { f[t] = f[c] + 1; q.push(t); } } }
  T.fields.set(key, f); return f;
}
export function nearestPass(T, p, layer) { const c0 = T.cell(p); if (passable(T, c0, layer)) return p; const q = [c0], seen = new Set(q); for (let i = 0; i < q.length && i < 900; i++) { for (let k = 0; k < NB; k++) { const t = T.nb[q[i] * NB + k]; if (t < 0 || seen.has(t)) continue; if (passable(T, t, layer)) return T.at(t); seen.add(t); q.push(t); } } return p; }

// ---------------- A new game ----------------
// setup: { map, seed, wild (0-2: how many Vítreos), sides: [{ name, uid, team, bot: null | 0-3 }] }
export function newGame(setup) {
  const map = MAPS[setup.map] || MAPS.tantalo, seed = (setup.seed | 0) || 1, S = { v: 1, t: 0, rng: seed ^ 0x5bd1e995, seed, map: MAPS[setup.map] ? setup.map : 'tantalo', wild: setup.wild ?? 1, next: 1, bodies: [], sides: [], ents: [], trans: [], over: null };
  map.bodies.forEach(([kind, R, name, orbit, dist], i) => S.bodies.push({ i, kind, R, name, orbit, dist, seed: (Math.imul(seed, 31) + i * 7919) & 0xffff, dead: false, smash: null }));
  const list = setup.sides.slice(0, MAX_SIDES); S.sides = list.map((s, i) => ({ i, name: String(s.name || `Bando ${i + 1}`).slice(0, 24), uid: s.uid || null, team: Number.isInteger(s.team) ? s.team : i, color: s.color ?? i, bot: s.bot ?? null, alive: true, m: 900, e: 3000, mMax: 1500, eMax: 9000, mi: 0, ei: 0, mo: 0, eo: 0, eff: 1, ai: null, kills: 0, lost: 0, made: 0 }));
  S.sides.push({ i: CRYSTAL, name: 'Vítreos', team: CRYSTAL, color: -1, bot: null, alive: true, wild: true, m: 0, e: 0, mMax: 0, eMax: 0, mi: 0, ei: 0, mo: 0, eo: 0, eff: 1, kills: 0, lost: 0, made: 0 });
  // Everybody starts on the solid worlds that are not moons, spread as far apart as they can be (team-mates share a world when there are several).
  const homes = S.bodies.filter(b => ['templado', 'desierto', 'hielo', 'volcan'].includes(b.kind)), teams = [...new Set(list.map((s, i) => S.sides[i].team))], used = homes.map(() => []);
  S.sides.forEach(s => {
    if (s.wild) return; const h = homes.length > 1 ? teams.indexOf(s.team) % homes.length : 0, b = homes[h], T = terrain(b); let best = null, bv = -1;
    for (const p of T.spots) { const c = T.cell(p); if (T.pass[c] !== 1 || T.land[c] !== T.main) continue; const far = Math.min(1.6, ...used[h].map(q => chord(p, q))), rich = T.spots.filter(q => chord(p, q) * b.R < 17 && T.pass[T.cell(q)] === 1).length, v = far * 3 + Math.min(6, rich) * 0.35 + rnd(S) * 0.05; if (v > bv) { bv = v; best = p; } }
    used[h].push(best); const at = nearestPass(T, offset(best, 3, 2, b.R), 'land'); add(S, s.i, 'capitana', b.i, at); s.home = { b: b.i, x: at.x, y: at.y, z: at.z };
  });
  if (S.wild) for (const b of S.bodies) { const T = terrain(b); if (KINDS[b.kind].gas) continue; let n = 0; for (const p of T.spots) { if (T.pass[T.cell(p)] !== 1 || S.sides.some(s => s.home?.b === b.i && chord(s.home, p) * b.R < 26)) continue; if (rnd(S) > 0.12 * S.wild) continue; add(S, CRYSTAL, 'nido', b.i, nearestPass(T, offset(p, 2.4, 0, b.R), 'land')); for (let k = 0; k < 3; k++) add(S, CRYSTAL, 'roedor', b.i, nearestPass(T, offset(p, rnd(S) * 6 - 3, rnd(S) * 6 - 3, b.R), 'land')); if (++n >= 7) break; } }
  sight(S); return S;
}
export function add(S, s, k, b, p, prog = 1) { const D = DEFS[k], e = { i: S.next++, s, k, b, x: p.x, y: p.y, z: p.z, hp: D.hp * (prog < 1 ? 0.1 : 1), q: [], cd: (D.w || []).map(() => 0), tg: 0, vis: 0 }; if (prog < 1) e.pg = prog; if (isB(k)) { if (BUILDS[k].br) e.pq = []; if (BUILDS[k].ammo) { e.am = 0; e.ap = 0; } } if (D.hold) e.in = []; S.ents.push(e); return e; }
export const byId = (S, i) => { const l = S.ents; let a = 0, z = l.length - 1; while (a <= z) { const m = (a + z) >> 1, v = l[m].i; if (v === i) return l[m]; if (v < i) a = m + 1; else z = m - 1; } return null; };
const side = (S, i) => (i === CRYSTAL ? S.sides[S.sides.length - 1] : S.sides[i]);
export const sideOf = side;
const team = (S, e) => side(S, e.s).team;
export const live = e => e && e.hp > 0 && !(e.pg < 1);
export const enemies = (S, a, b) => side(S, a).team !== side(S, b).team;

// Whether a building fits there. Returns '' or why not.
export function placeProblem(S, sd, k, b, p) {
  const B = BUILDS[k], body = S.bodies[b]; if (!B || !body || body.dead || body.smash) return 'Ahí no se puede'; const K = KINDS[body.kind], T = terrain(body); if (K.gas) return 'Aquí no hay suelo'; const c = T.cell(p), sp = B.on === 'spot' ? spotAt(S, b, p) : null;
  if (B.on === 'spot') { if (!sp) return 'Solo sobre una veta'; } else if (B.on === 'sea') { if (T.pass[c] !== 2) return 'Solo en el agua'; } else if (T.pass[c] !== 1) return 'El terreno no aguanta';
  if (B.moon && !K.moon) return 'Solo en una luna'; if (B.crystal && !K.crystal) return 'Solo en un mundo de cristal';
  if (B.need && !S.ents.some(e => e.s === sd && live(e) && (e.k === B.need || e.k === k))) return `Antes necesitas: ${BUILDS[B.need].name}`;
  for (const e of S.ents) { if (e.b !== b || e.hp <= 0 || !isB(e.k)) continue; if (k === 'extractor2' && e.k === 'extractor' && e.s === sd) continue; if (chord(e, p) * body.R < BUILDS[e.k].r + B.r + 0.3) return 'No cabe: hay algo al lado'; }
  if (B.on !== 'spot' && T.spots.some(q => chord(q, p) * body.R < B.r + 0.8)) return 'Taparía una veta'; return '';
}
export function spotAt(S, b, p) { const T = terrain(S.bodies[b]); let best = null, bd = 2 / S.bodies[b].R; for (const q of T.spots) { const d = chord(q, p); if (d < bd) { bd = d; best = q; } } return best; }

// ---------------- Orders ----------------
// Everything a player can do. u: ids; p: { b, x, y, z }; q: add to what they were doing. What does not belong to the side is ignored.
const pt = p => { const v = { x: Number(p?.x) || 0, y: Number(p?.y) || 0, z: Number(p?.z) || 0 }; if (!v.x && !v.y && !v.z) v.y = 1; return norm(v); };
export function order(S, sd, c) {
  const s = side(S, sd); if (!s || S.over || !c) return; if (c.k === 'bot') { s.bot = c.v === null ? null : Math.max(0, Math.min(3, c.v | 0)); return; } if (!s.alive) return;
  if (c.k === 'out') { fall(S, s); return; }
  const mine = (Array.isArray(c.u) ? c.u.slice(0, 400) : []).map(i => byId(S, i)).filter(e => e && e.s === sd && e.hp > 0), give = (e, o) => { if (!c.q) { e.q = []; e.bj = 0; } if (e.q.length < 40) e.q.push(o); };
  const b = c.p && S.bodies[c.p.b | 0] ? c.p.b | 0 : null;
  if ((c.k === 'mv' || c.k === 'am') && b !== null) {
    const at = pt(c.p), body = S.bodies[b], movers = mine.filter(e => !isB(e.k)), n = movers.length, ring = []; for (let r = 0; ring.length < n; r++) for (let a = -r; a <= r; a++) for (let z = -r; z <= r; z++) if (Math.max(Math.abs(a), Math.abs(z)) === r) ring.push([a, z]);
    movers.forEach((e, i) => { const g = 1.5 * (UNITS[e.k].big || 1), p = n > 1 ? offset(at, ring[i][0] * g, ring[i][1] * g, body.R) : at; give(e, { o: c.k, b, x: p.x, y: p.y, z: p.z }); }); for (const e of mine) if (isB(e.k) && e.pq) e.rl = { b, x: at.x, y: at.y, z: at.z };
  } else if (c.k === 'at') { const t = byId(S, c.t); if (t) for (const e of mine) if (!isB(e.k)) give(e, { o: 'at', t: t.i }); else e.tg = t.i; }
  else if (c.k === 'st') for (const e of mine) { e.q = []; e.tg = 0; e.bj = 0; }
  else if (c.k === 'bd' && b !== null && BUILDS[c.b]) { const p0 = pt(c.p), p = BUILDS[c.b].on === 'spot' ? spotAt(S, b, p0) || p0 : p0; for (const e of mine) if (canBuild(e.k).includes(c.b)) give(e, { o: 'bd', k: c.b, b, x: p.x, y: p.y, z: p.z }); }
  else if (c.k === 'as') { const t = byId(S, c.t); if (t && !enemies(S, sd, t.s)) for (const e of mine) if (DEFS[e.k].br && !isB(e.k) && e !== t) give(e, { o: 'as', t: t.i }); }
  else if (c.k === 'rc') { const t = byId(S, c.t); if (t && t.s === sd && isB(t.k)) t.hp = 0; }
  else if (c.k === 'ld') { const t = byId(S, c.t); if (t && t.s === sd && UNITS[t.k]?.hold) for (const e of mine) if (UNITS[e.k]?.layer === 'land') give(e, { o: 'ld', t: t.i }); }
  else if (c.k === 'pr') { const f = byId(S, c.f); if (f && f.s === sd && f.pq && UNITS[c.t]?.at === f.k) { if (c.n < 0) { for (let i = 0; i < -c.n; i++) { const j = f.pq.lastIndexOf(c.t); if (j < 0) break; if (j === 0) f.pp = 0; f.pq.splice(j, 1); } } else for (let i = 0; i < Math.min(20, c.n | 0 || 1) && f.pq.length < 60; i++) f.pq.push(c.t); } }
  else if (c.k === 'rp') { const f = byId(S, c.f); if (f && f.s === sd && f.pq) f.rp = !f.rp; }
  else if (c.k === 'nk' && b !== null) { const f = byId(S, c.f), at = pt(c.p); if (live(f) && f.s === sd && f.k === 'silo' && f.am > 0 && !S.bodies[b].dead) { f.am--; const near = f.b === b; S.trans.push({ k: 'nova', s: sd, b, from: f.b, fx: f.x, fy: f.y, fz: f.z, x: at.x, y: at.y, z: at.z, t: near ? NOVA_SECS * 0.7 : NOVA_SECS, T: near ? NOVA_SECS * 0.7 : NOVA_SECS }); note(S, { k: 'nova', b, x: at.x, y: at.y, z: at.z, s: sd }); } }
  else if (c.k === 'sm') { const m = S.bodies[c.m | 0], t = S.bodies[c.t | 0]; if (m && t && m !== t && !m.dead && !t.dead && !m.smash && KINDS[m.kind].moon && thrusters(S, sd, m.i) >= THRUSTERS) { m.smash = { t: t.i, s: sd, left: SMASH_SECS }; note(S, { k: 'smash', b: m.i, to: t.i, s: sd }); } }
  else if (c.k === 'bm') { const m = S.bodies[c.m | 0], t = S.bodies[c.t | 0]; if (m && t && m !== t && !m.dead && !t.dead && KINDS[m.kind].crystal && poles(S, sd, m.i) >= POLES && !(m.cool > 0)) { m.cool = 240; S.trans.push({ k: 'beam', s: sd, b: t.i, from: m.i, x: 0, y: 1, z: 0, t: BEAM_SECS, T: BEAM_SECS }); note(S, { k: 'beam', b: m.i, to: t.i, s: sd }); } }
}
const count = (S, sd, b, k) => { const tm = side(S, sd).team; let n = 0; for (const e of S.ents) if (e.k === k && e.b === b && live(e) && side(S, e.s).team === tm) n++; return n; };
export const thrusters = (S, sd, b) => count(S, sd, b, 'propulsor'), poles = (S, sd, b) => count(S, sd, b, 'resonador');
// What happened this step, for the page (light, sound, notices). Not part of the game.
const note = (S, e) => { (S.ev ||= []).push(e); };

// ---------------- One tick ----------------
export function step(S) {
  S.t++; if (S.over) return; const dt = TICK;
  economy(S, dt); for (const e of S.ents) if (e.hp > 0) act(S, e, dt);
  crowd(S); travel(S, dt); worlds(S, dt);
  if (S.t % 5 === 0) sight(S); if (S.wild && S.t % 50 === 0) crystals(S);
  for (const s of S.sides) if (s.bot !== null && s.alive && S.t % LEVELS[s.bot].think === s.i % 5) think(S, s);
  bury(S);
}
// Mineral and energy come and go by the second. Everybody who builds asks at once, and if there is not enough for all, all go slower.
function economy(S, dt) {
  const need = S.sides.map(() => [0, 0]), jobs = [];
  for (const s of S.sides) { s.mi = s.wild ? 0 : 8; s.ei = s.wild ? 0 : 70; s.mMax = 1500; s.eMax = 9000; s.up = 0; }
  for (const e of S.ents) {
    if (e.hp <= 0) continue; const D = DEFS[e.k], s = side(S, e.s), eco = s.bot !== null ? LEVELS[s.bot].eco : 1;
    if (!(e.pg < 1)) { if (D.m) s.mi += D.m * eco; if (D.e) s.ei += D.e * eco; if (D.gas && KINDS[S.bodies[e.b].kind].gas && !e.tr) s.ei += D.gas * eco; if (D.store) { s.mMax += D.store[0]; s.eMax += D.store[1]; } if (D.up) s.up += D.up; }
    const j = job(S, e); if (j) { jobs.push([e, j]); const n = need[S.sides.indexOf(s)]; n[0] += j.rate; n[1] += j.rate * ENERGY_PER; }
  }
  S.sides.forEach((s, i) => { const [m, en] = need[i], tot = en + s.up, fm = m > 0 ? Math.min(1, (s.m / dt + s.mi) / m) : 1, fe = tot > 0 ? Math.min(1, (s.e / dt + s.ei) / tot) : 1; s.eff = Math.min(fm, fe); s.dark = fe < 0.5; s.mo = m * s.eff; s.eo = en * s.eff + s.up * fe; s.m = Math.max(0, Math.min(s.mMax, s.m + (s.mi - s.mo) * dt)); s.e = Math.max(0, Math.min(s.eMax, s.e + (s.ei - s.eo) * dt)); });
  for (const [e, j] of jobs) { const v = j.rate * side(S, e.s).eff * dt; if (v > 0) j.go(v); }
}
// What it is spending on right now: a building it raises, a unit it makes, a missile, a repair.
function job(S, e) {
  const D = DEFS[e.k]; if (e.pg < 1) return null;
  if (e.pq) {
    if (!e.pq.length) return null; const k = e.pq[0], U = UNITS[k]; if (S.sides[e.s].n >= UNIT_CAP) return null;
    return { rate: D.br, go: v => { e.pp = (e.pp || 0) + v; if (e.pp >= U.cost) { e.pp = 0; e.pq.shift(); if (e.rp) e.pq.push(k); leave(S, e, k); } } };
  }
  if (D.ammo) { if (e.am >= (e.k === 'silo' ? 2 : 4)) return null; return { rate: D.ammo[2], go: v => { e.ap += v; if (e.ap >= D.ammo[1]) { e.ap = 0; e.am++; note(S, { k: 'ammo', s: e.s, t: e.k }); } } }; }
  if (!D.br || !e.bj) return null; const t = byId(S, e.bj); if (!t || t.hp <= 0) { e.bj = 0; return null; }
  if (t.pq && !(t.pg < 1) && t.hp >= DEFS[t.k].hp) { if (!t.pq.length) return null; const U = UNITS[t.pq[0]]; return { rate: D.br, go: v => { t.pp = Math.min(U.cost - 0.01, (t.pp || 0) + v); } }; }
  const T = DEFS[t.k], done = !(t.pg < 1); if (done && t.hp >= T.hp) { e.bj = 0; return null; }
  return { rate: done ? D.br * 0.3 : D.br, go: v => { if (!(t.pg < 1)) { t.hp = Math.min(T.hp, t.hp + v / 0.3 / T.cost * T.hp); return; } t.pg += v / T.cost; t.hp = Math.min(T.hp, t.hp + v / T.cost * T.hp * 0.9); if (t.pg >= 1) { delete t.pg; t.hp = Math.min(T.hp, t.hp); note(S, { k: 'built', s: t.s, t: t.k, b: t.b, x: t.x, y: t.y, z: t.z }); } } };
}
function leave(S, f, k) {
  const body = S.bodies[f.b], T = terrain(body), U = UNITS[k], a = rnd(S) * 2 - 1, b = rnd(S) * 2 - 1, p = nearestPass(T, offset(f, a * 2.5, b * 2.5, body.R), U.layer), u = add(S, f.s, k, f.b, p); side(S, f.s).made++; side(S, f.s).n = (side(S, f.s).n || 0) + 1;
  if (f.rl) u.q.push({ o: U.w ? 'am' : 'mv', ...f.rl }); note(S, { k: 'made', s: f.s, t: k, b: f.b, x: p.x, y: p.y, z: p.z });
}
const R = (S, e) => S.bodies[e.b].R;
// Move towards a point of its own body. True when it is there.
function go(S, e, p, dt, near = 0.35) {
  const U = UNITS[e.k], body = S.bodies[e.b], T = terrain(body), d = chord(e, p) * body.R; if (d <= near) return true; const st = U.spd * dt / body.R; e.mv = 1;
  if (!DOM[U.layer]) { slide(e, p, st); return d <= near + U.spd * dt; }
  const gc = T.cell(p), c = T.cell(e), goal = passable(T, gc, U.layer) ? gc : T.cell(nearestPass(T, p, U.layer)), f = field(T, goal, U.layer); let to = p;
  if (f[c] >= 32000) { // over a corner of cliff or shore: on to the side that leads there, never back
    if (passable(T, c, U.layer)) return true; let b = -1, bd = 32000; for (let i = 0; i < NB; i++) { const t = T.nb[c * NB + i]; if (t >= 0 && f[t] < bd) { bd = f[t]; b = t; } } to = b >= 0 ? T.at(b) : nearestPass(T, e, U.layer);
  }
  else if (c !== goal) {
    // Two cells ahead if the ground between is good, else the next one: cutting a corner over a cliff left builders against it for ever.
    const down = q => { let b = q, bd = f[q]; for (let i = 0; i < NB; i++) { const t = T.nb[q * NB + i]; if (t >= 0 && f[t] < bd) { bd = f[t]; b = t; } } return b; }, one = down(c), two = one === goal ? goal : down(one), end = q => (q === goal && gc === goal ? p : T.at(q)), far = end(two);
    const clear = two !== one && [0.3, 0.55, 0.8].every(k => passable(T, T.cell(norm({ x: mix(e.x, far.x, k), y: mix(e.y, far.y, k), z: mix(e.z, far.z, k) })), U.layer)); to = clear ? far : end(one);
  }
  else if (gc !== goal) to = T.at(goal);
  slide(e, to, st); return gc !== goal && c === goal && chord(e, to) * body.R < 0.6;
}
const LAYER_HIT = { land: 'g', sea: 'n', sub: 's', air: 'a', orb: 'o' };
const letter = k => (isB(k) ? 'g' : LAYER_HIT[UNITS[k].layer]);
export const canHit = (k, t) => (DEFS[k].w || []).some(q => q.hit.includes(letter(t)));
const seen = (S, tm, e) => tm === CRYSTAL || (e.vis >> tm) & 1;
// The nearest enemy this weapon reaches; people before buildings.
function prey(S, e, W, reach) {
  const tm = team(S, e), Rb = R(S, e), lim = (reach || W.rng) / Rb; let best = null, bd = 1e9;
  for (const o of S.ents) { if (o.b !== e.b || o.hp <= 0 || o.tr || o.s === e.s) continue; const l = letter(o.k); if (!W.hit.includes(l)) continue; const dx = o.x - e.x; if (dx > lim || dx < -lim) continue; const d = chord(o, e); if (d > lim + (isB(o.k) ? BUILDS[o.k].r / Rb : 0) || d >= bd * (isB(o.k) ? 0.6 : 1)) continue; if (side(S, o.s).team === tm || !seen(S, tm, o)) continue; best = o; bd = isB(o.k) ? d / 0.6 : d; }
  return best;
}
function act(S, e, dt) {
  const D = DEFS[e.k], s = side(S, e.s), walked = e.mv; e.mv = 0; if (e.pg < 1) { if (S.t - (e.bt || S.t) > 600) e.hp -= D.hp * 0.01 * dt; return; } if (e.tr) return;
  // Weapons fire on their own at whatever they reach (what they were told first).
  if (D.w) D.w.forEach((W, i) => {
    if (e.cd[i] > 0) { e.cd[i] -= dt; return; } if (D.up && s.dark) return; const Rb = R(S, e); let t = e.tg ? byId(S, e.tg) : null;
    if (t && (t.hp <= 0 || t.b !== e.b || t.tr || !W.hit.includes(letter(t.k)) || chord(t, e) * Rb > W.rng + (isB(t.k) ? BUILDS[t.k].r : 0))) t = null;
    if (!t) { if ((S.t + e.i) % 3) return; t = prey(S, e, W); } if (!t) return; e.cd[i] = W.cd; e.at = t.i; shoot(S, e, W, t);
  });
  if (D.heal && (S.t + e.i) % 10 === 0) { let b = null, bf = 0.98; for (const o of S.ents) { if (o.b !== e.b || o === e || o.hp <= 0 || o.pg < 1 || isB(o.k) || side(S, o.s).team !== s.team || chord(o, e) * R(S, e) > 7) continue; const f = o.hp / DEFS[o.k].hp; if (f < bf) { bf = f; b = o; } } if (b) { b.hp = Math.min(DEFS[b.k].hp, b.hp + D.heal); note(S, { k: 'heal', b: e.b, x: e.x, y: e.y, z: e.z, tx: b.x, ty: b.y, tz: b.z }); } }
  if (isB(e.k)) { if (e.k === 'nido') return; return; }
  const o = e.q[0]; if (!o) { idle(S, e, D, dt); return; } const next = () => { e.q.shift(); e.tg = 0; e.no = 0; };
  // Walking and getting nowhere (a crowd in the way, a spot it cannot reach): near enough is there; far away, it gives that order up.
  if ((S.t + e.i) % 30 === 0) { const Rb = R(S, e); if (walked && e.px !== undefined && e.pb === e.b && chord(e, { x: e.px, y: e.py, z: e.pz }) * Rb < 1) e.no = (e.no || 0) + 1; else e.no = 0; e.px = e.x; e.py = e.y; e.pz = e.z; e.pb = e.b; if (e.no >= 2 && (o.o === 'mv' || o.o === 'am') && o.b === e.b && chord(e, o) * Rb < 9) { next(); return; } if (e.no >= 5) { e.via = 0; next(); return; } }
  // Another world: whoever flies in orbit jumps; the rest needs a portal at both ends or a catapult.
  if (o.b !== undefined && o.b !== e.b && o.o !== 'at') { if (S.bodies[o.b].dead) { next(); return; } cross(S, e, o, dt, next); return; }
  if (o.o === 'mv') { e.tg = 0; if (go(S, e, o, dt)) { if (D.hold && e.in.length) unload(S, e); next(); } }
  else if (o.o === 'am') { const W = D.w?.[0]; if (!W) { if (go(S, e, o, dt)) next(); return; } if ((S.t + e.i) % 4 === 0 || !e.tg) { const t = prey(S, e, W, Math.max(W.rng, D.vis)); e.tg = t ? t.i : 0; } const t = e.tg && byId(S, e.tg); if (t && t.hp > 0) { if (chord(t, e) * R(S, e) > W.rng * 0.9 + (isB(t.k) ? BUILDS[t.k].r : 0)) go(S, e, t, dt); } else { e.tg = 0; if (go(S, e, o, dt)) next(); } }
  else if (o.o === 'at') { const t = byId(S, o.t); if (!t || t.hp <= 0 || !enemies(S, e.s, t.s) || !canHit(e.k, t.k)) { next(); return; } if (t.b !== e.b) { cross(S, e, { b: t.b, x: t.x, y: t.y, z: t.z }, dt, next); return; } e.tg = t.i; const W = D.w.find(q => q.hit.includes(letter(t.k))); if (chord(t, e) * R(S, e) > W.rng * 0.92 + (isB(t.k) ? BUILDS[t.k].r : 0)) go(S, e, t, dt); }
  else if (o.o === 'bd') build(S, e, o, dt, next);
  else if (o.o === 'as') { const t = byId(S, o.t); if (!t || t.hp <= 0 || t.b !== e.b) { next(); return; } const reach = 2.6 + (isB(t.k) ? BUILDS[t.k].r : 0); if (chord(t, e) * R(S, e) > reach) { e.bj = 0; go(S, e, t, dt); } else { e.bj = !isB(t.k) && t.bj ? t.bj : t.i; if (isB(t.k) && !(t.pg < 1) && t.hp >= DEFS[t.k].hp && (!t.pq || (s.bot !== null && (!t.pq.length || s.n >= UNIT_CAP || S.t % 600 === e.i % 600)))) { e.bj = 0; next(); } } }
  else if (o.o === 'ld') { const t = byId(S, o.t); if (!t || t.hp <= 0 || t.b !== e.b || t.tr || t.in.length >= UNITS[t.k].hold) { next(); return; } if (go(S, e, t, dt, 1.6) || chord(t, e) * R(S, e) < 2.2) { t.in.push([e.k, e.hp]); e.hp = 0; e.gone = 1; } }
  else next();
}
function idle(S, e, D, dt) {
  // Builders with nothing to do mend or help what is next to them; fighters go for whoever comes close, and come back.
  if (D.br) { const j = e.bj && byId(S, e.bj); if (!j || j.hp <= 0 || (!(j.pg < 1) && j.hp >= DEFS[j.k].hp)) { e.bj = 0; if ((S.t + e.i) % 10 === 0) { let b = null, bd = 9; for (const o of S.ents) { if (o.b !== e.b || o === e || o.s !== e.s || o.hp <= 0 || !(o.pg < 1 || (isB(o.k) && o.hp < DEFS[o.k].hp))) continue; const d = chord(o, e) * R(S, e); if (d < bd) { bd = d; b = o; } } if (b) e.q.push({ o: 'as', t: b.i }); } } return; }
  const W = D.w?.[0]; if (!W || e.k === 'capitana') return;
  if (e.tg) { const t = byId(S, e.tg); if (!t || t.hp <= 0 || t.b !== e.b || (e.hx !== undefined && chord(e, { x: e.hx, y: e.hy, z: e.hz }) * R(S, e) > 11)) { e.tg = 0; } else { if (chord(t, e) * R(S, e) > W.rng * 0.9) go(S, e, t, dt); return; } }
  if ((S.t + e.i) % 8 === 0 && !(e.back > 0)) { const t = prey(S, e, W, Math.min(D.vis, W.rng + 4)); if (t) { if (e.hx === undefined) { e.hx = e.x; e.hy = e.y; e.hz = e.z; } e.tg = t.i; return; } }
  if (e.hx !== undefined && go(S, e, { x: e.hx, y: e.hy, z: e.hz }, dt, 1)) { delete e.hx; delete e.hy; delete e.hz; }
}
function build(S, e, o, dt, next) {
  if (o.t) { const t = byId(S, o.t); if (!t || t.hp <= 0 || !(t.pg < 1)) { e.bj = 0; next(); return; } e.bj = t.i; return; }
  const B = BUILDS[o.k], reach = 2.4 + B.r + (UNITS[e.k].layer === 'orb' ? 3 : 0), d = chord(e, o) * R(S, e); if (d > reach) { if (go(S, e, o, dt, reach - 0.2) && chord(e, o) * R(S, e) > reach + 1.5) next(); return; }
  // Somebody else already started it: help.
  const same = S.ents.find(q => q.b === e.b && q.k === o.k && q.s === e.s && q.hp > 0 && q.pg < 1 && chord(q, o) * R(S, e) < 0.6); if (same) { o.t = same.i; return; }
  if (placeProblem(S, e.s, o.k, e.b, o)) { if (e.s < MAX_SIDES) note(S, { k: 'noplace', s: e.s, t: o.k }); next(); return; }
  if (o.k === 'extractor2') { const old = S.ents.find(q => q.b === e.b && q.k === 'extractor' && q.s === e.s && q.hp > 0 && chord(q, o) * R(S, e) < 1); if (old) { old.hp = 0; old.gone = 1; } }
  const t = add(S, e.s, o.k, e.b, o, 0.001); t.bt = S.t; o.t = t.i; e.bj = t.i;
}
function cross(S, e, o, dt, next) {
  const U = UNITS[e.k], s = side(S, e.s);
  if (U.layer === 'orb') { e.tr = { to: o.b, t: TRANSIT, from: e.b, x: o.x, y: o.y, z: o.z }; return; }
  if (U.layer !== 'land') { next(); return; }
  if (!e.via || !live(byId(S, e.via)) || byId(S, e.via).b !== e.b) { let best = null, bd = 1e9; for (const q of S.ents) { if (q.b !== e.b || !live(q) || side(S, q.s).team !== s.team || (q.k !== 'portal' && q.k !== 'catapulta')) continue; if (q.k === 'portal' && !S.ents.some(z => z.k === 'portal' && z.b === o.b && live(z) && side(S, z.s).team === s.team)) continue; const d = chord(q, e) * (q.k === 'portal' ? 0.5 : 1); if (d < bd) { bd = d; best = q; } } if (!best) { if (e.s < MAX_SIDES && s.bot === null) note(S, { k: 'noway', s: e.s }); e.via = 0; next(); return; } e.via = best.i; }
  const v = byId(S, e.via); if (chord(v, e) * R(S, e) > 2.4) { go(S, e, v, dt, 2); return; } if (s.dark) return;
  if (v.k === 'portal') { if (s.e < PORTAL_COST) return; let z = null, bd = 1e9; for (const q of S.ents) if (q.k === 'portal' && q.b === o.b && live(q) && side(S, q.s).team === s.team) { const d = chord(q, o); if (d < bd) { bd = d; z = q; } } if (!z) { e.via = 0; return; } s.e -= PORTAL_COST; note(S, { k: 'warp', b: e.b, x: e.x, y: e.y, z: e.z }); const T = terrain(S.bodies[z.b]), p = nearestPass(T, offset(z, rnd(S) * 4 - 2, rnd(S) * 4 - 2, S.bodies[z.b].R), 'land'); e.b = z.b; e.x = p.x; e.y = p.y; e.z = p.z; e.via = 0; note(S, { k: 'warp', b: e.b, x: p.x, y: p.y, z: p.z }); return; }
  if (s.e < CATAPULT_COST || (v.fire || 0) > S.t) return; v.fire = S.t + 6; s.e -= CATAPULT_COST; const T = terrain(S.bodies[o.b]), p = nearestPass(T, o, 'land'); e.tr = { to: o.b, t: POD, from: e.b, pod: 1, x: p.x, y: p.y, z: p.z }; e.via = 0; note(S, { k: 'launch', b: e.b, x: v.x, y: v.y, z: v.z });
}
function unload(S, e) { const T = terrain(S.bodies[e.b]); e.in.forEach(([k, hp], i) => { const p = nearestPass(T, offset(e, (i % 4) * 1.4 - 2, Math.floor(i / 4) * 1.4 - 1, R(S, e)), 'land'), u = add(S, e.s, k, e.b, p); u.hp = hp; }); e.in = []; note(S, { k: 'land', b: e.b, x: e.x, y: e.y, z: e.z }); }
function shoot(S, e, W, t) {
  note(S, { k: 'shot', fx: W.fx, b: e.b, s: e.s, i: e.i, x: e.x, y: e.y, z: e.z, tx: t.x, ty: t.y, tz: t.z, big: W.spl, up: letter(t.k), from: letter(e.k), dmg: W.dmg });
  // Artillery and bombs take a while to fall and hit the place, not the target.
  if (W.fx === 'arc' || W.fx === 'bomb') { S.trans.push({ k: 'shell', s: e.s, b: e.b, x: t.x, y: t.y, z: t.z, t: W.fx === 'arc' ? 1.8 : 0.6, dmg: W.dmg, r: W.spl, hit: W.hit }); return; }
  if (W.spl) splash(S, e.s, e.b, t, W.spl, W.dmg, W.hit); else hurt(S, t, W.dmg, e.s);
}
function splash(S, s, b, p, r, dmg, hit) { const Rb = S.bodies[b].R, tm = side(S, s).team; for (const o of S.ents) { if (o.b !== b || o.hp <= 0 || o.tr || side(S, o.s).team === tm || !hit.includes(letter(o.k))) continue; const d = chord(o, p) * Rb - (isB(o.k) ? BUILDS[o.k].r : 0); if (d < r) hurt(S, o, dmg * (d < r * 0.4 ? 1 : 0.55), s); } }
function hurt(S, o, dmg, s) { if (o.hp <= 0) return; o.hp -= dmg * (o.pg < 1 ? 1.4 : 1); if (o.hp <= 0) { const k = side(S, s); if (k) k.kills++; side(S, o.s).lost++; o.by = s; } else if (!isB(o.k) && !o.q.length && !o.tg && DEFS[o.k].w && o.k !== 'capitana') { /* idle fighters answer on their own next time they look */ } }
// Nobody stands on top of anybody (within a layer and a cell or its neighbours).
function crowd(S) {
  const grid = new Map(); for (const e of S.ents) { if (e.hp <= 0 || isB(e.k) || e.tr) continue; const T = terrain(S.bodies[e.b]), k = e.b * 1e6 + T.cell(e); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(e); }
  for (const e of S.ents) {
    if (e.hp <= 0 || isB(e.k) || e.tr || (S.t + e.i) % 2) continue; const body = S.bodies[e.b], T = terrain(body), c = T.cell(e), U = UNITS[e.k], L = U.layer, r = 0.55 * (U.big || 1); let px = 0, py = 0, pz = 0;
    for (let i = -1; i < NB; i++) { const q = i < 0 ? c : T.nb[c * NB + i]; if (q < 0) continue; const l = grid.get(e.b * 1e6 + q); if (l) for (const o of l) { if (o === e || UNITS[o.k].layer !== L) continue; const m = (r + 0.55 * (UNITS[o.k].big || 1)) / body.R, d = chord(o, e); if (d >= m) continue; if (d < 1e-7) { px += (e.i % 3 - 1) * 1e-4; py += 1e-4; continue; } const f = (m - d) / d * 0.3; px += (e.x - o.x) * f; py += (e.y - o.y) * f; pz += (e.z - o.z) * f; } }
    if (px || py || pz) { const x = e.x, y = e.y, z = e.z; e.x += px; e.y += py; e.z += pz; norm(e); if (!passable(T, T.cell(e), L)) { e.x = x; e.y = y; e.z = z; } }
  }
}
function travel(S, dt) {
  for (const e of S.ents) if (e.tr && e.hp > 0) { const q = e.tr; if (S.bodies[q.to].dead) { if (S.bodies[q.from].dead) e.hp = 0; else { e.b = q.from; delete e.tr; e.q = []; } continue; } if ((q.t -= dt) <= 0) { e.b = q.to; if (q.pod) { e.x = q.x; e.y = q.y; e.z = q.z; note(S, { k: 'land', b: e.b, x: e.x, y: e.y, z: e.z }); } else { e.x = q.x; e.y = q.y; e.z = q.z; } delete e.tr; } }
  for (const m of S.trans) {
    m.t -= dt; if (S.bodies[m.b].dead) { m.done = 1; continue; } if (m.t > 0) continue; m.done = 1;
    if (m.k === 'shell') { splash(S, m.s, m.b, m, m.r, m.dmg, m.hit); note(S, { k: 'boom', b: m.b, x: m.x, y: m.y, z: m.z, r: m.r }); }
    else if (m.k === 'beam') shatter(S, m.b, 'beam');
    else if (m.k === 'nova') {
      const Rb = S.bodies[m.b].R, tm = side(S, m.s).team, g = S.ents.find(e => e.k === 'paraguas' && e.b === m.b && live(e) && e.am > 0 && side(S, e.s).team !== tm && chord(e, m) * Rb < BUILDS.paraguas.shield); if (g) { g.am--; note(S, { k: 'saved', b: m.b, x: m.x, y: m.y, z: m.z, s: g.s, gx: g.x, gy: g.y, gz: g.z }); continue; }
      note(S, { k: 'blast', b: m.b, x: m.x, y: m.y, z: m.z, r: NOVA.r }); for (const o of S.ents) { if (o.b !== m.b || o.hp <= 0 || o.tr) continue; const d = chord(o, m) * Rb; if (d < NOVA.r) hurt(S, o, NOVA.dmg * (d < NOVA.r * 0.55 ? 1 : 0.4), m.s); }
    }
  }
  S.trans = S.trans.filter(m => !m.done);
}
// Moons on their way, crystals that recharge, worlds that end.
function worlds(S, dt) {
  for (const b of S.bodies) { if (b.cool > 0) b.cool -= dt; if (!b.smash || b.dead) continue; if (S.bodies[b.smash.t].dead) { b.smash = null; continue; } if ((b.smash.left -= dt) <= 0) { const t = b.smash.t; shatter(S, b.i, 'smash'); shatter(S, t, 'smash'); } }
}
function shatter(S, i, how) { const b = S.bodies[i]; if (b.dead) return; b.dead = true; b.smash = null; note(S, { k: 'shatter', b: i, how }); for (const e of S.ents) if (e.b === i && !e.tr && e.hp > 0) { e.hp = 0; side(S, e.s).lost++; } for (const o of S.bodies) if (o.smash?.t === i) o.smash = null; }
function sight(S) {
  // Each team sees what is within sight of any of its own; radars feel further. Submarines only show up close.
  const teams = [...new Set(S.sides.filter(s => !s.wild && s.alive).map(s => s.team))], eyes = new Map(); for (const e of S.ents) { if (e.hp <= 0) continue; e.vis = 0; if (e.tr || e.pg < 1) continue; const s = side(S, e.s); if (s.wild) continue; const D = DEFS[e.k], k = s.team * 100 + e.b; let l = eyes.get(k); if (!l) eyes.set(k, l = []); l.push([e, Math.max(D.vis || 6, D.radar && !(D.up && s.dark) ? D.radar : 0), D.vis || 6]); }
  for (const tm of teams) for (const b of S.bodies) { const l = eyes.get(tm * 100 + b.i); if (!l) continue; const bit = 1 << tm; for (const o of S.ents) { if (o.b !== b.i || o.hp <= 0) continue; if (side(S, o.s).team === tm) { o.vis |= bit; continue; } const sub = !isB(o.k) && UNITS[o.k].layer === 'sub', cap = sub ? 9 : 1e9; for (const [e, r] of l) if (chord(e, o) * b.R < Math.min(r, cap)) { o.vis |= bit; break; } } }
}
function crystals(S) {
  // Each nest keeps a few by its side and, more and more as time goes by, sends them at the nearest thing built.
  const mins = S.t * TICK / 60, wild = S.ents.filter(e => e.s === CRYSTAL && e.hp > 0); for (const n of wild) { if (n.k !== 'nido' || (S.t + n.i * 50) % 300) continue; const own = wild.filter(e => e.b === n.b && !isB(e.k) && chord(e, n) * R(S, n) < 12); if (own.length < 4 + Math.min(8, Math.floor(mins * 0.5 * S.wild)) && wild.length < 160) { const k = mins > 8 && rnd(S) < 0.25 ? 'quebrador' : 'roedor', T = terrain(S.bodies[n.b]); add(S, CRYSTAL, k, n.b, nearestPass(T, offset(n, rnd(S) * 4 - 2, rnd(S) * 4 - 2, R(S, n)), 'land')); }
    if (mins > 4 && rnd(S) < 0.12 * S.wild) { let t = null, bd = 1e9; for (const o of S.ents) { if (o.b !== n.b || o.s === CRYSTAL || o.hp <= 0 || !isB(o.k)) continue; const d = chord(o, n); if (d < bd) { bd = d; t = o; } } if (t && bd * R(S, n) < 60) for (const e of own) if (!e.q.length) e.q.push({ o: 'am', b: n.b, x: t.x, y: t.y, z: t.z }); } }
}
// A side without its Capitana is out, and everything of it goes with her.
function fall(S, s) { if (!s.alive) return; s.alive = false; s.out = S.t; for (const e of S.ents) if (e.s === s.i && e.hp > 0) e.hp = 0; note(S, { k: 'out', s: s.i }); }
function bury(S) {
  const caps = new Set(); for (const s of S.sides) s.n = 0; let dead = false; for (const e of S.ents) { if (e.hp <= 0) { dead = true; continue; } if (e.k === 'capitana') caps.add(e.s); else if (e.in) { for (const [k] of e.in) if (k === 'capitana') caps.add(e.s); } if (!isB(e.k)) side(S, e.s).n++; }
  for (const s of S.sides) if (!s.wild && s.alive && !caps.has(s.i)) fall(S, s);
  if (dead || S.ents.some(e => e.hp <= 0)) { for (const e of S.ents) if (e.hp <= 0 && !e.gone) { note(S, { k: 'die', t: e.k, s: e.s, b: e.b, x: e.x, y: e.y, z: e.z, tr: e.tr ? 1 : 0 }); const B = BUILDS[e.k]?.blast; if (B && !(e.pg < 1) && !S.bodies[e.b].dead) S.trans.push({ k: 'shell', s: CRYSTAL, b: e.b, x: e.x, y: e.y, z: e.z, t: 0.2, dmg: B[0], r: B[1], hit: 'gn' }); } S.ents = S.ents.filter(e => e.hp > 0); }
  const left = [...new Set(S.sides.filter(s => !s.wild && s.alive).map(s => s.team))]; if (left.length <= 1 && S.sides.length > 2 && !S.over) { S.over = { team: left.length ? left[0] : -1, t: S.t }; note(S, { k: 'over', team: S.over.team }); }
}

// ---------------- Bots ----------------
// A bot plays with the same orders as a person. It thinks every so often (LEVELS.think): put idle builders to work, keep the factories
// busy, and send the army when it is big enough. If the enemy is on another world it goes for them with a catapult, and the hard ones use the
// heavy things: supernovas, umbrellas and moons.
const RAMP = ['obrero', 'soldado', 'soldado', 'obrero', 'soldado', 'enjambre', 'soldado', 'obrero', 'soldado', 'soldado'];
export function think(S, s) {
  const A = s.ai ||= { n: 0, wave: 0, i: 0 }, L = LEVELS[s.bot], mine = S.ents.filter(e => e.s === s.i && e.hp > 0), of = k => mine.filter(e => e.k === k), done = k => mine.filter(e => e.k === k && !(e.pg < 1)); A.n++;
  const cap = of('capitana')[0]; if (!cap || cap.tr) return; const body = S.bodies[cap.b], T = terrain(body), foes = S.sides.filter(o => !o.wild && o.alive && o.team !== s.team);
  const going = k => mine.reduce((n, e) => n + (e.k === k ? 1 : 0) + e.q.filter(o => o.o === 'bd' && o.k === k && !o.t).length, 0), has = k => done(k).length;
  const spotFree = (at, b) => { const TT = terrain(S.bodies[b]); let best = null, bd = 1e9; for (const p of TT.spots) { if (TT.pass[TT.cell(p)] !== 1 || TT.land[TT.cell(p)] !== TT.land[TT.cell(at)]) continue; const d = chord(p, at); if (d >= bd) continue; if (S.ents.some(e => e.b === b && e.hp > 0 && isB(e.k) && chord(e, p) * S.bodies[b].R < 1.6)) continue; if (mine.some(e => e.q.some(o => o.o === 'bd' && o.b === b && chord(o, p) * S.bodies[b].R < 1))) continue; if (S.ents.some(e => e.b === b && e.hp > 0 && enemies(S, s.i, e.s) && DEFS[e.k].w && seen(S, s.team, e) && chord(e, p) * S.bodies[b].R < 9)) continue; bd = d; best = p; } return best; };
  const site = (k, at, b, r0 = 4) => { for (let n = 0; n < 26; n++) { const r = r0 + n * 0.6, p = offset(at, (rnd(S) * 2 - 1) * r, (rnd(S) * 2 - 1) * r, S.bodies[b].R); if (!placeProblem(S, s.i, k, b, p)) return p; } return null; };
  const put = (e, k, p) => { if (!p) return false; order(S, s.i, { k: 'bd', u: [e.i], b: k, p: { b: e.b, x: p.x, y: p.y, z: p.z } }); return true; };
  const eRich = s.ei > s.eo * 1.15 + 40, mRich = s.m > 400, inc = s.mi, home = s.home || cap;
  // --- Builders
  const idle = mine.filter(e => UNITS[e.k]?.br && !e.tr && !e.q.length && !(e.bj && byId(S, e.bj)?.pg < 1));
  for (const e of idle) {
    const can = canBuild(e.k), local = mine.filter(q => q.b === e.b), adv = can.includes('fusion'), lone = local.filter(q => isB(q.k)).length < 3; let k = null, p = null;
    const try1 = (kk, at = home.b === e.b ? home : e, r0 = 4) => { if (k || !can.includes(kk)) return; const q = BUILDS[kk].on === 'spot' ? null : site(kk, at, e.b, r0); if (q) { k = kk; p = q; } };
    if (e.k === 'capitana') { const near = S.ents.some(o => o.b === e.b && o.hp > 0 && enemies(S, s.i, o.s) && !isB(o.k) && chord(o, e) * body.R < 12); if (near && of('pulso').length < 3) try1('pulso', e, 2); }
    if (adv && !k) { const old = local.find(q => q.k === 'extractor' && !(q.pg < 1) && !mine.some(m => m.q.some(o => o.k === 'extractor2' && chord(o, q) * S.bodies[e.b].R < 1))); if (going('fusion') < 1 + Math.floor(S.t / 4500)) try1('fusion'); if (!k && old && eRich) { k = 'extractor2'; p = old; } }
    if (!k && going('generador') < 1) try1('generador'); if (!k && !of('taller').length && going('taller') < 1) try1('taller');
    if (!k && !eRich && s.ei < 1500 && going('generador') < 3 + inc / 9) try1('generador');
    if (!k && can.includes('extractor')) { const q = spotFree(e, e.b); if (q && (chord(q, e) * S.bodies[e.b].R < (e.k === 'capitana' ? 22 : 60))) { k = 'extractor'; p = q; } }
    const away = foes.every(o => o.home && (o.home.b !== e.b || S.bodies[o.home.b].dead) && !S.ents.some(q => q.s === o.i && q.b === e.b && q.hp > 0)); if (!k && away && inc > 42) { if (going('taller2') < 1) try1('taller2'); else if (has('taller2') && going('catapulta') < 1 + (inc > 150 ? 1 : 0)) try1('catapulta', home, 6); }
    if (!k && inc > 45 && going('blindados') < 1) try1('blindados'); if (!k && inc > 60 && s.bot > 0 && going('taller2') < 1) try1('taller2'); if (!k && inc > 70 && going('aerodromo') < 1) try1('aerodromo'); if (!k && going('radar') < 1 && inc > 40) try1('radar', home, 6);
    if (!k && inc > 60 && going('pulso') < 2 + s.bot * 2) try1('pulso', home, 9); if (!k && inc > 60 && going('espino') < 1 + s.bot) try1('espino', home, 6);
    if (!k && inc > 90 && mRich && going('taller') < 2 + s.bot) try1('taller'); if (!k && inc > 110 && s.bot > 0 && going('blindados2') < 1) try1('blindados2');
    if (!k && s.bot > 1 && inc > 130 && going('cosmodromo') < 1) try1('cosmodromo');
    if (!k && s.bot > 1 && inc > 160 && going('paraguas') < 1) try1('paraguas'); if (!k && s.bot > 1 && inc > 200 && going('silo') < 1) try1('silo'); if (!k && s.bot > 0 && inc > 120 && going('aguja') < 1) try1('aguja'); if (!k && adv && inc > 120 && going('laser') < 2 + s.bot) try1('laser', home, 9);
    if (!k && KINDS[S.bodies[e.b].kind].moon && going('propulsor') < THRUSTERS && s.bot > 1) try1('propulsor', e, 5); if (!k && !eRich) try1('generador'); void lone;
    if (k) put(e, k, p); else { const f = mine.find(q => q.b === e.b && q.pq?.length && !(q.pg < 1)); if (f) order(S, s.i, { k: 'as', u: [e.i], t: f.i }); }
  }
  // --- Factories
  const units = mine.filter(e => !isB(e.k)), workers = units.filter(e => UNITS[e.k].br && e.k !== 'capitana').length, wantW = Math.min(3 + Math.floor(inc / 28) + s.bot, 12), airFoe = S.ents.some(o => o.hp > 0 && enemies(S, s.i, o.s) && !isB(o.k) && UNITS[o.k].layer === 'air' && seen(S, s.team, o));
  if (units.length < UNIT_CAP - 5) for (const f of mine) { if (!f.pq || f.pg < 1 || f.pq.length >= 2) continue; const r = rnd(S); let u = null;
    if (f.k === 'taller') { u = workers < wantW ? 'obrero' : RAMP[A.i++ % RAMP.length]; if (u === 'obrero' && workers >= wantW) u = 'soldado'; } else if (f.k === 'blindados') u = workers < wantW && r < 0.3 ? 'zapa' : airFoe && r < 0.35 ? 'erizo' : r < 0.8 ? 'rodador' : 'ascua';
    else if (f.k === 'taller2') u = units.filter(e => e.k === 'mecanico').length < 2 + s.bot ? 'mecanico' : inc > 260 && s.bot > 1 && r < 0.2 ? 'titan' : r < 0.55 ? 'bastion' : 'tirador'; else if (f.k === 'blindados2') u = r < 0.7 ? 'coloso' : 'trueno';
    else if (f.k === 'aerodromo') u = units.filter(e => e.k === 'halcon').length < (airFoe ? 9 : 3) ? 'halcon' : units.filter(e => e.k === 'moscardon').length < 6 + s.bot * 3 ? 'moscardon' : null; else if (f.k === 'aerodromo2') u = r < 0.5 ? 'condor' : 'albatros'; else if (f.k === 'cosmodromo') u = units.filter(e => e.k === 'avispa').length < 2 ? 'avispa' : units.filter(e => e.k === 'arquitecta').length < 1 && S.bodies.some(b => KINDS[b.kind].moon && !b.dead) ? 'arquitecta' : units.filter(e => e.k === 'sonda').length < 1 ? 'sonda' : null;
    if (u && UNITS[u].at === f.k) order(S, s.i, { k: 'pr', f: f.i, t: u, n: 1 }); }
  // --- The orbital builder takes the first free moon.
  for (const e of units) if (e.k === 'arquitecta' && !e.tr && KINDS[S.bodies[e.b].kind].gas !== true) { const m = S.bodies.find(b => KINDS[b.kind].moon && !b.dead && !b.smash); if (m && e.b !== m.i && s.bot > 1 && !e.q.some(o => o.b === m.i)) { const t = terrain(m); order(S, s.i, { k: 'mv', u: [e.i], p: { b: m.i, ...t.at(t.land.indexOf(t.main)) } }); } }
  // --- Heavy weapons
  const target = () => { let best = null, bv = -1; for (const o of S.ents) { if (o.hp <= 0 || !foes.some(f => f.i === o.s) || o.tr) continue; const known = seen(S, s.team, o), v = (o.k === 'capitana' ? 6 : isB(o.k) ? BUILDS[o.k].cost / 900 : 0) * (known ? 1 : 0); if (v > bv) { bv = v; best = o; } } if (best && bv > 0) return best; const h = foes[0]?.home; return h && !S.bodies[h.b].dead ? { b: h.b, x: h.x, y: h.y, z: h.z } : null; };
  if (s.bot > 1) { for (const f of done('silo')) if (f.am > 0) { const t = target(); if (t && !(t.b === cap.b && chord(t, cap) * body.R < NOVA.r * 1.6)) order(S, s.i, { k: 'nk', f: f.i, p: { b: t.b, x: t.x, y: t.y, z: t.z } }); } for (const m of S.bodies) if (KINDS[m.kind].moon && !m.dead && !m.smash && thrusters(S, s.i, m.i) >= THRUSTERS) { const t = target(); if (t && t.b !== cap.b && t.b !== m.i) order(S, s.i, { k: 'sm', m: m.i, t: t.b }); } }
  // --- The army: gathers at home, goes together, and comes back if somebody is hitting the base.
  const army = units.filter(e => UNITS[e.k].w && e.k !== 'capitana' && UNITS[e.k].layer !== 'orb' && UNITS[e.k].layer !== 'sub' && !e.tr && e.k !== 'halcon'), raid = S.ents.find(o => o.b === cap.b && o.hp > 0 && enemies(S, s.i, o.s) && !isB(o.k) && seen(S, s.team, o) && mine.some(m => isB(m.k) && m.b === o.b && chord(m, o) * body.R < 12)), free = army.filter(e => !e.q.length);
  if (raid) { const def = free.filter(e => e.b === raid.b); if (def.length) order(S, s.i, { k: 'am', u: def.map(e => e.i), p: { b: raid.b, x: raid.x, y: raid.y, z: raid.z } }); return; }
  const size = L.army * (0.35 + Math.min(2.2, A.wave * 0.22)); if (free.length >= Math.min(size, UNIT_CAP * 0.6)) { const t = target(); if (!t) return; A.wave++; const wing = free.filter(e => UNITS[e.k].layer !== 'air' || t.b === e.b); order(S, s.i, { k: 'am', u: wing.map(e => e.i), p: { b: t.b, x: t.x, y: t.y, z: t.z } }); }
}

// ---------------- Keeping everybody together ----------------
// A number that says whether two games are the same (every few seconds the host sends its own).
export function check(S) { let h = S.t | 0; const f = v => { h = (Math.imul(h ^ Math.floor(v * 1e6), 16777619) + 1) | 0; }; f(S.rng); for (const s of S.sides) { f(s.m); f(s.e); } for (const e of S.ents) { f(e.i); f(e.x); f(e.y); f(e.z); f(e.hp); } return h >>> 0; }
export const pack = S => JSON.stringify({ ...S, ev: undefined });
export const unpack = t => JSON.parse(t);
