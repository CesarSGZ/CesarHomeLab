// DERIVA: the tower defense of Mission Control. Everything the game, the API and the tests share lives here:
// the station map, zones, hatches, enemies, structures, robots, abilities, research, endless waves, legacy perks,
// achievements and the save format.

export const SAVE_VERSION = 3;
export const GRID = 44; // the map goes from -GRID to +GRID on both axes
export const START = Object.freeze({ scrap: 500, shards: 4 });
export const CORE_HP = 900;
export const MACHINE_HP = 400;
export const MAX_ALIVE = 320;

// Floor areas. The reactor room has no hatches; creatures only come in through the wide zones.
// Base: reactor, the hangar (wide) and the long service conduit that runs out of it.
// Each module docks a room joined to the reactor plus its own wide zone, which is where its hatches are.
export const AREAS = Object.freeze({
  core: { name: 'Sala del reactor', x0: -5, x1: 5, z0: -5, z1: 5, tint: 0x2c3446, trim: 0x3ff0d0 },
  wcor: { name: 'Acceso al hangar', x0: -9, x1: -6, z0: -2, z1: 2, tint: 0x2a3142, trim: 0x55f0ff, grate: true },
  hangar: { name: 'Hangar', x0: -27, x1: -10, z0: -10, z1: 10, tint: 0x2b2f38, trim: 0xf2c14e, wide: true },
  conduit: { name: 'Conducto de servicio', x0: -42, x1: -28, z0: -1, z1: 1, tint: 0x2a2630, trim: 0xff4a4a, grate: true },
  ncor: { name: 'Acceso al taller', x0: -2, x1: 2, z0: -9, z1: -6, tint: 0x2a3142, trim: 0x55f0ff, grate: true },
  taller: { name: 'Taller', x0: -7, x1: 7, z0: -18, z1: -10, tint: 0x33302c, trim: 0xff9a3c },
  scrapyard: { name: 'Desguace', x0: -11, x1: 11, z0: -33, z1: -19, tint: 0x2f2a26, trim: 0xff9a3c, wide: true },
  scor: { name: 'Acceso al laboratorio', x0: -2, x1: 2, z0: 6, z1: 9, tint: 0x2a3142, trim: 0x55f0ff, grate: true },
  lab: { name: 'Laboratorio', x0: -7, x1: 7, z0: 10, z1: 18, tint: 0x2a3438, trim: 0x6dff9c },
  garden: { name: 'Invernadero', x0: -11, x1: 11, z0: 19, z1: 33, tint: 0x263329, trim: 0x6dff9c, wide: true },
  ecor: { name: 'Acceso a la refinería', x0: 6, x1: 9, z0: -2, z1: 2, tint: 0x2a3142, trim: 0x55f0ff, grate: true },
  refineria: { name: 'Refinería', x0: 10, x1: 18, z0: -7, z1: 7, tint: 0x342c2a, trim: 0xff6a2a },
  dock: { name: 'Muelle minero', x0: 19, x1: 35, z0: -11, z1: 11, tint: 0x2e2a33, trim: 0xb07aff, wide: true },
});
export const BASE_AREAS = Object.freeze(['core', 'wcor', 'hangar', 'conduit']);

export const MODULES = Object.freeze({
  taller: { name: 'Taller', areas: ['ncor', 'taller', 'scrapyard'], machine: [0, -14], cost: 300, unlock: 1, text: 'Fabrica robots (2 más por nivel). Trae el Desguace, una zona amplia con sus propias compuertas.' },
  lab: { name: 'Laboratorio', areas: ['scor', 'lab', 'garden'], machine: [0, 14], cost: 350, unlock: 2, text: 'Investiga con esquirlas; cada nivel sube el tope. Trae el Invernadero, con sus propias compuertas.' },
  refineria: { name: 'Refinería', areas: ['ecor', 'refineria', 'dock'], machine: [14, 0], cost: 450, unlock: 4, text: 'Más chatarra al acabar cada oleada. Trae el Muelle minero, con sus propias compuertas.' },
});
export const MODULE_MAX = 8;
export const REACTOR_MAX = 25;

// Hatches: reinforced doors in the hull of the wide zones. `from` = wave from which the hull gives way there.
export const HATCHES = Object.freeze([
  { id: 'conduit-end', area: 'conduit', name: 'Esclusa del conducto', tiles: [[-43, -1], [-43, 0], [-43, 1]], nx: -1, nz: 0 },
  { id: 'hangar-n', area: 'hangar', name: 'Hangar norte', tiles: [[-22, -11], [-21, -11], [-20, -11]], nx: 0, nz: -1 },
  { id: 'hangar-s', area: 'hangar', name: 'Portón sur del hangar', tiles: [[-18, 11], [-17, 11], [-16, 11], [-15, 11], [-14, 11]], nx: 0, nz: 1 },
  { id: 'hangar-w', area: 'hangar', name: 'Hangar oeste', tiles: [[-28, -8], [-28, -7], [-28, -6]], nx: -1, nz: 0, from: 25 },
  { id: 'yard-n', area: 'scrapyard', name: 'Desguace norte', tiles: [[-2, -34], [-1, -34], [0, -34], [1, -34], [2, -34]], nx: 0, nz: -1 },
  { id: 'yard-w', area: 'scrapyard', name: 'Desguace oeste', tiles: [[-12, -28], [-12, -27], [-12, -26]], nx: -1, nz: 0 },
  { id: 'yard-e', area: 'scrapyard', name: 'Desguace este', tiles: [[12, -24], [12, -23], [12, -22]], nx: 1, nz: 0, from: 25 },
  { id: 'garden-s', area: 'garden', name: 'Invernadero sur', tiles: [[-2, 34], [-1, 34], [0, 34], [1, 34], [2, 34]], nx: 0, nz: 1 },
  { id: 'garden-e', area: 'garden', name: 'Invernadero este', tiles: [[12, 28], [12, 29], [12, 30]], nx: 1, nz: 0 },
  { id: 'garden-w', area: 'garden', name: 'Invernadero oeste', tiles: [[-12, 23], [-12, 24], [-12, 25]], nx: -1, nz: 0, from: 50 },
  { id: 'dock-e', area: 'dock', name: 'Muelle de atraque', tiles: [[36, -2], [36, -1], [36, 0], [36, 1], [36, 2]], nx: 1, nz: 0 },
  { id: 'dock-n', area: 'dock', name: 'Muelle norte', tiles: [[26, -12], [27, -12], [28, -12]], nx: 0, nz: -1 },
  { id: 'dock-s', area: 'dock', name: 'Muelle sur', tiles: [[30, 12], [31, 12], [32, 12]], nx: 0, nz: 1, from: 50 },
]);

// Scenery that takes up a tile (nobody walks or builds there). [x, z, kind]
export const DECOR = Object.freeze({
  core: [[-4, -4, 'console'], [4, -4, 'console'], [-4, 4, 'console'], [4, 4, 'console']],
  hangar: [[-20, -6, 'shuttle'], [-19, -6, 'shuttle'], [-18, -6, 'shuttle'], [-17, -6, 'shuttle'], [-20, -5, 'shuttle'], [-19, -5, 'shuttle'], [-18, -5, 'shuttle'], [-17, -5, 'shuttle'],
    [-27, -10, 'crates'], [-26, -10, 'crates'], [-27, -9, 'crate'], [-11, -10, 'crates'], [-10, -10, 'crate'], [-27, 10, 'barrels'], [-26, 10, 'barrels'], [-11, 10, 'crates'], [-10, 9, 'crate']],
  taller: [[-7, -18, 'bench'], [7, -18, 'bench'], [-7, -10, 'parts'], [7, -10, 'parts']],
  scrapyard: [[-11, -33, 'junk'], [-10, -33, 'junk'], [-11, -32, 'junk'], [11, -33, 'junk'], [10, -33, 'junk'], [-11, -19, 'junk'], [11, -19, 'junk'], [10, -19, 'wreck'],
    [-5, -27, 'wreck'], [6, -29, 'wreck'], [-7, -22, 'tires']],
  lab: [[-7, 10, 'tube'], [7, 10, 'tube'], [-7, 18, 'tube'], [7, 18, 'tube']],
  garden: [[-8, 22, 'bed'], [-7, 22, 'bed'], [-6, 22, 'bed'], [6, 22, 'bed'], [7, 22, 'bed'], [8, 22, 'bed'], [-8, 30, 'bed'], [-7, 30, 'bed'], [-6, 30, 'bed'],
    [6, 30, 'bed'], [7, 30, 'bed'], [8, 30, 'bed'], [-11, 33, 'pod'], [11, 19, 'pod'], [11, 33, 'pod']],
  refineria: [[10, -7, 'vat'], [18, -7, 'vat'], [10, 7, 'vat'], [18, 7, 'vat']],
  dock: [[19, -11, 'ore'], [20, -11, 'ore'], [35, 11, 'ore'], [34, 11, 'ore'], [35, -11, 'ore'], [19, 11, 'ore'], [26, -1, 'rig'], [27, -1, 'rig'], [26, 0, 'rig'], [27, 0, 'rig'], [22, 6, 'conveyor'], [23, 6, 'conveyor'], [24, 6, 'conveyor']],
});
export const hatchHp = (lvl, research = {}, perks = {}) => Math.round(500 * Math.pow(1.9, lvl - 1) * Math.pow(1.12, research.blindaje || 0) * (1 + 0.06 * (perks.casco || 0)));
export const HATCH_MAX = 8;
export const hatchUpgradeCost = lvl => Math.round(120 * Math.pow(2.1, lvl - 1));
export const HOLE_WELD = 40;

// Los Vítreos. `from` = first wave; `cost` = share of the wave budget; `weight` = how often it is picked.
export const ENEMIES = Object.freeze({
  moth: { name: 'Polilla de vacío', hp: 14, speed: 3.3, dmg: 5, rate: 1.2, range: 0.75, radius: 0.3, air: true, scrap: 3, hunts: 8, cost: 1, from: 1, weight: 6,
    text: 'Le atrae la luz. Llegan en nubes y van directas a ti o a tus focos.' },
  roller: { name: 'Rodador', hp: 45, speed: 2.7, dmg: 10, rate: 0.9, range: 0.95, radius: 0.38, scrap: 6, breaker: true, cost: 3, from: 2, weight: 4,
    text: 'Rueda hecho una bola y se abre para morder torretas, barricadas y compuertas.' },
  jelly: { name: 'Medusa estática', hp: 38, speed: 1.4, dmg: 4, rate: 1, range: 0.9, radius: 0.4, air: true, ghost: true, scrap: 8, shard: 0.15, emp: true, cost: 5, from: 4, weight: 2,
    text: 'Se cuela por las compuertas cerradas y suelta pulsos que apagan torretas y robots.' },
  drill: { name: 'Perforador', hp: 110, speed: 1.6, dmg: 14, rate: 0.8, range: 1, radius: 0.45, scrap: 12, drill: true, breaker: true, cost: 8, from: 6, weight: 1.3,
    text: 'No usa las compuertas: taladra el casco y deja un agujero abierto hasta que lo soldes.' },
  glutton: { name: 'Glotón', hp: 230, speed: 0.9, dmg: 26, rate: 0.6, range: 1.1, radius: 0.55, scrap: 18, shard: 1, breaker: true, grows: true, cost: 12, from: 7, weight: 1.2,
    text: 'Se come el metal. Cada cosa que destruye lo hace más grande y más duro.' },
  bloater: { name: 'Hinchado', hp: 90, speed: 1.2, dmg: 60, rate: 1, range: 0.9, radius: 0.5, scrap: 10, bloat: true, cost: 6, from: 8, weight: 1.4,
    text: 'Un saco de gas. Revienta al morir o al tocar algo y destroza todo lo que tiene alrededor.' },
  stalker: { name: 'Acechador', hp: 80, speed: 3.0, dmg: 22, rate: 0.9, range: 0.9, radius: 0.35, air: true, ghost: true, scrap: 12, hunts: 99, stalker: true, cost: 7, from: 10, weight: 1.4,
    text: 'Casi invisible en la oscuridad. Solo se le ve de cerca, bajo tu linterna o junto a un foco. Siempre viene a por ti.' },
  leaper: { name: 'Saltador', hp: 60, speed: 3.6, dmg: 16, rate: 1.1, range: 0.85, radius: 0.35, scrap: 10, leaper: true, hunts: 6, cost: 5, from: 12, weight: 1.6,
    text: 'Salta por encima de barricadas y torretas en cuanto te ve cerca.' },
  webber: { name: 'Tejedor', hp: 75, speed: 1.8, dmg: 6, rate: 0.5, range: 4.5, radius: 0.4, scrap: 12, shard: 0.2, webber: true, cost: 7, from: 16, weight: 1.1,
    text: 'Se queda a distancia y escupe telarañas que dejan inútiles torretas y robots.' },
  brood: { name: 'Cría', hp: 8, speed: 3.9, dmg: 3, rate: 1.2, range: 0.6, radius: 0.2, air: true, scrap: 1, hunts: 10, text: 'Salen de los huevos de la Tejedora.' },
  weaver: { name: 'La Tejedora', hp: 1400, speed: 0.95, dmg: 30, rate: 0.7, range: 1.6, radius: 0.9, scrap: 120, shard: 6, breaker: true, boss: true,
    text: 'Una reina de patas de cristal. Pone huevos mientras avanza.' },
  herald: { name: 'El Heraldo', hp: 3200, speed: 0.65, dmg: 40, rate: 0.6, range: 1.8, radius: 1.1, air: true, ghost: true, scrap: 250, shard: 10, boss: true,
    text: 'Lo que canta en el cristal. Dispara orbes y llama a los rodadores.' },
  colossus: { name: 'El Coloso', hp: 6000, speed: 0.55, dmg: 70, rate: 0.5, range: 2, radius: 1.3, scrap: 400, shard: 15, breaker: true, boss: true, armor: 0.4,
    text: 'Un cangrejo de cristal del tamaño de un módulo. Aplasta todo a su alrededor y aguanta muchísimo.' },
});
export const BOSS_ROTATION = Object.freeze(['weaver', 'herald', 'colossus']);
// Mutations make every creature tougher from certain waves on.
export const MUTATIONS = Object.freeze([
  { id: 'armored', from: 25, name: 'Caparazón', text: 'Algunos Vítreos llegan acorazados: −30 % de daño recibido.' },
  { id: 'fast', from: 50, name: 'Frenesí', text: 'Algunos Vítreos corren un 40 % más.' },
  { id: 'regen', from: 100, name: 'Regeneración', text: 'Algunos Vítreos se curan solos.' },
]);

// Placeables. `free` ones do not take the tile: you can walk on them and build next to them.
export const STRUCTURES = Object.freeze({
  pulse: { name: 'Torreta de pulso', key: '1', cost: 50, power: 1, hp: 120, range: 5, dmg: 10, rate: 2.5, text: 'Barata y fiable. Dispara a un objetivo.' },
  flame: { name: 'Lanzallamas', key: '2', cost: 80, power: 2, hp: 160, range: 2.7, dmg: 5, rate: 8, cone: 0.6, research: 'lanzallamas', text: 'Quema todo lo que tiene delante. Brutal en pasillos estrechos.' },
  arc: { name: 'Bobina de arco', key: '3', cost: 120, power: 2, hp: 110, range: 4.6, dmg: 18, rate: 0.9, chain: 4, research: 'arco', text: 'Un rayo que salta entre cuatro enemigos.' },
  cryo: { name: 'Proyector crio', key: '4', cost: 90, power: 2, hp: 110, range: 3.4, dmg: 3, rate: 1.5, slow: 0.45, research: 'crio', text: 'Congela la zona y frena a todo lo que pasa.' },
  mortar: { name: 'Mortero', key: '5', cost: 150, power: 3, hp: 130, range: 9, minRange: 2.2, dmg: 40, splash: 1.6, rate: 0.35, research: 'mortero', text: 'Largo alcance y daño en área. No dispara a lo que tiene encima.' },
  rail: { name: 'Cañón de riel', key: '6', cost: 400, power: 4, hp: 150, range: 12, dmg: 140, rate: 0.4, pierce: true, research: 'riel', text: 'Atraviesa una fila entera de Vítreos. Disponible desde la oleada 25.' },
  shield: { name: 'Escudo', key: '7', cost: 600, power: 5, hp: 220, range: 3.5, research: 'escudo', text: 'Todo lo que tiene cerca recibe la mitad de daño. Desde la oleada 50.' },
  singularity: { name: 'Singularidad', key: '8', cost: 2500, power: 10, hp: 300, range: 5.5, dmg: 30, rate: 4, research: 'singularidad', text: 'Un agujero negro que arrastra y tritura. Desde la oleada 100.' },
  wall: { name: 'Barricada', key: '9', cost: 15, power: 0, hp: 300, text: 'Cierra el paso a los Vítreos; tú y tus robots la atravesáis.' },
  lamp: { name: 'Foco', key: '0', cost: 8, power: 0, free: true, range: 4.2, text: 'Ilumina y deja ver a los acechadores. No ocupa sitio: puedes andar por encima.' },
  mine: { name: 'Mina', key: '-', cost: 12, power: 0, free: true, dmg: 90, splash: 1.8, research: 'minas', text: 'Explota cuando pasa algo por encima. Se gasta. Desde la oleada 10.' },
});
export const BUILD_TIME = 2;
export const UPGRADE_TIME = 3;

export const ROBOTS = Object.freeze({
  soldier: { name: 'Soldado', cost: 120, power: 1, hp: 140, dmg: 8, rate: 3, range: 5, speed: 3.4, text: 'Dispara a lo que se acerque a su puesto.' },
  mechanic: { name: 'Mecánico', cost: 100, power: 1, hp: 100, heal: 24, range: 1.4, speed: 3.6, text: 'Repara lo que esté más cerca de ti hasta dejarlo como nuevo.' },
  bastion: { name: 'Bastión', cost: 220, power: 2, hp: 520, dmg: 16, rate: 1.2, range: 1.7, speed: 2.6, taunt: 3.5, research: 'bastion', text: 'Un muro con patas. Atrae a los Vítreos cercanos y los aplasta.' },
  sniper: { name: 'Tirador', cost: 380, power: 2, hp: 120, dmg: 70, rate: 0.6, range: 11, speed: 3.2, research: 'tirador', text: 'Dispara desde muy lejos y prioriza a los más duros. Desde la oleada 25.' },
  swarm: { name: 'Enjambre', cost: 700, power: 3, hp: 200, dmg: 6, rate: 8, range: 4, speed: 5, research: 'enjambre', text: 'Una nube de microdrones que vuela contigo y lo acribilla todo. Desde la oleada 50.' },
  titan: { name: 'Titán', cost: 3000, power: 6, hp: 3000, dmg: 120, rate: 1, range: 2.2, speed: 2.2, taunt: 5, splash: 1.8, research: 'titan', text: 'Un mecha gigante. Aplasta grupos enteros. Desde la oleada 100.' },
});

export const ABILITIES = Object.freeze({
  grenade: { name: 'Granada', key: 'Q', cool: 7, dmg: 45, radius: 2.3, text: 'La lanzas donde apuntas con el ratón.' },
  flare: { name: 'Bengala', key: 'E', cool: 14, radius: 5, time: 9, text: 'Ilumina la zona, revela acechadores y atrae a las polillas.' },
  orbital: { name: 'Ataque orbital', key: 'R', cool: 40, dmg: 600, radius: 3.5, research: 'orbital', text: 'Un rayo desde el cielo donde apuntas. Desde la oleada 25.' },
});

// Research: levels cost more and more shards. `wave` = first wave it can be researched; the lab level caps leveled lines.
export const RESEARCH = Object.freeze({
  calibre: { name: 'Calibre', base: 2, max: 40, text: '+15 % de daño de tu rifle por nivel (se multiplica).' },
  balistica: { name: 'Balística', base: 2, max: 40, text: '+12 % de daño de todas las torretas por nivel (se multiplica).' },
  servos: { name: 'Servomotores', base: 3, max: 15, text: '+6 % de cadencia de las torretas por nivel.' },
  blindaje: { name: 'Blindaje', base: 2, max: 30, text: '+12 % de vida de torretas, robots y compuertas por nivel.' },
  nucleo: { name: 'Escudo del reactor', base: 2, max: 30, text: '+20 % de vida del reactor por nivel.' },
  reciclaje: { name: 'Reciclaje', base: 2, max: 20, text: '+10 % de chatarra por baja por nivel.' },
  robotica: { name: 'Robótica', base: 3, max: 30, text: '+15 % de vida y daño de tus robots por nivel.' },
  explosivos: { name: 'Explosivos', base: 2, max: 25, text: '+25 % de daño de granadas, minas y morteros por nivel.' },
  reflejos: { name: 'Reflejos', base: 3, max: 8, text: '−7 % de recarga de tus habilidades por nivel.' },
  optica: { name: 'Óptica', base: 1, max: 5, text: '+20 % de alcance de focos y linterna por nivel.' },
  ingenieria: { name: 'Ingeniería', base: 5, max: 5, wave: 10, text: 'Las torretas pueden subir un nivel más (de 5 hasta 10).' },
  lanzallamas: { name: 'Lanzallamas', base: 1, max: 1, text: 'Desbloquea el lanzallamas.' },
  arco: { name: 'Bobina de arco', base: 2, max: 1, text: 'Desbloquea la bobina de arco.' },
  crio: { name: 'Proyector crio', base: 2, max: 1, text: 'Desbloquea el proyector crio.' },
  mortero: { name: 'Mortero', base: 3, max: 1, text: 'Desbloquea el mortero.' },
  bastion: { name: 'Robot bastión', base: 3, max: 1, text: 'El taller puede fabricar bastiones.' },
  minas: { name: 'Minas', base: 4, max: 1, wave: 10, text: 'Desbloquea las minas.' },
  riel: { name: 'Cañón de riel', base: 8, max: 1, wave: 25, text: 'Desbloquea el cañón de riel.' },
  tirador: { name: 'Robot tirador', base: 8, max: 1, wave: 25, text: 'El taller puede fabricar tiradores.' },
  orbital: { name: 'Ataque orbital', base: 10, max: 1, wave: 25, text: 'Desbloquea la habilidad R.' },
  sobrecarga: { name: 'Sobrecarga', base: 12, max: 20, wave: 25, text: '+10 % de todo el daño por nivel (se multiplica).' },
  escudo: { name: 'Escudo', base: 15, max: 1, wave: 50, text: 'Desbloquea el escudo.' },
  enjambre: { name: 'Enjambre', base: 15, max: 1, wave: 50, text: 'El taller puede fabricar enjambres de drones.' },
  singularidad: { name: 'Singularidad', base: 40, max: 1, wave: 100, text: 'Desbloquea la singularidad.' },
  titan: { name: 'Titán', base: 40, max: 1, wave: 100, text: 'El taller puede fabricar titanes.' },
  trascendencia: { name: 'Trascendencia', base: 50, max: 20, wave: 100, text: '+25 % de todo el daño y la vida por nivel (se multiplica).' },
});
export const researchCost = (id, level) => Math.ceil(RESEARCH[id].base * Math.pow(1.45, level));
export const researchCap = (id, labLevel, wave = Infinity) => {
  const r = RESEARCH[id];
  if (r.wave && wave < r.wave) return 0;
  if (!labLevel) return 0;
  return r.max === 1 ? 1 : Math.min(r.max, labLevel * 4);
};

// Legacy: memories you keep when you start over. Earned by clearing waves.
export const PERKS = Object.freeze({
  herencia: { name: 'Herencia', max: 10, text: '+250 de chatarra al empezar, por nivel.' },
  veterano: { name: 'Veterano', max: 25, text: '+6 % de todo tu daño, por nivel.' },
  casco: { name: 'Casco reforzado', max: 15, text: '+6 % de vida del reactor y las compuertas, por nivel.' },
  chatarrero: { name: 'Chatarrero', max: 15, text: '+6 % de chatarra, por nivel.' },
  archivista: { name: 'Archivista', max: 10, text: '+3 esquirlas al empezar, por nivel.' },
  escolta: { name: 'Escolta', max: 1, text: 'Empiezas con un soldado robot.' },
  arsenal: { name: 'Arsenal', max: 1, text: 'Empiezas con lanzallamas, arco y crio investigados.' },
});
export const perkCost = (id, level) => Math.ceil(3 * Math.pow(1.6, level));
export const memoryFor = n => 1 + Math.floor(n / 5);

export const ACHIEVEMENTS = Object.freeze([
  { id: 'primer', name: 'Primer contacto', text: 'Elimina a tu primer Vítreo.' },
  { id: 'oleada5', name: 'Superviviente', text: 'Supera la oleada 5.' },
  { id: 'oleada10', name: 'Veterano del casco', text: 'Supera la oleada 10.' },
  { id: 'oleada15', name: 'Sigues aquí', text: 'Supera la oleada 15.' },
  { id: 'oleada25', name: 'Nadie viene a buscarte', text: 'Supera la oleada 25.' },
  { id: 'oleada50', name: 'Lo que queda de la Lázaro', text: 'Supera la oleada 50.' },
  { id: 'oleada75', name: 'Inmune al miedo', text: 'Supera la oleada 75.' },
  { id: 'oleada100', name: 'Eres parte del cristal', text: 'Supera la oleada 100.' },
  { id: 'oleada150', name: 'Más allá de Tántalo', text: 'Supera la oleada 150.' },
  { id: 'cien', name: 'Cien esquirlas', text: 'Elimina a 100 Vítreos.' },
  { id: 'mil', name: 'Mil esquirlas', text: 'Elimina a 1.000 Vítreos.' },
  { id: 'diezmil', name: 'Exterminio', text: 'Elimina a 10.000 Vítreos.' },
  { id: 'cienmil', name: 'Extinción', text: 'Elimina a 100.000 Vítreos.' },
  { id: 'tejedora', name: 'Tela de araña', text: 'Derrota a la Tejedora.' },
  { id: 'heraldo', name: 'Silencio', text: 'Derrota al Heraldo.' },
  { id: 'coloso', name: 'Más grande será la caída', text: 'Derrota al Coloso.' },
  { id: 'elites', name: 'Cazador de élites', text: 'Elimina a 100 Vítreos de élite.' },
  { id: 'ingeniero', name: 'Ingeniería de guerra', text: 'Ten 15 torretas a la vez.' },
  { id: 'fortaleza', name: 'Fortaleza', text: 'Ten 30 torretas a la vez.' },
  { id: 'maestro', name: 'Obra maestra', text: 'Sube una torreta al nivel 8.' },
  { id: 'ejercito', name: 'Mi pequeño ejército', text: 'Ten 6 robots a la vez.' },
  { id: 'legion', name: 'Legión', text: 'Ten 12 robots a la vez.' },
  { id: 'arquitecto', name: 'Arquitecto orbital', text: 'Acopla los tres módulos.' },
  { id: 'cientifico', name: 'Mente científica', text: 'Suma 25 niveles de investigación.' },
  { id: 'erudito', name: 'Erudito del cristal', text: 'Suma 100 niveles de investigación.' },
  { id: 'iluminado', name: 'Que se haga la luz', text: 'Coloca 20 focos.' },
  { id: 'soldador', name: 'Soldador', text: 'Suelda 10 agujeros del casco.' },
  { id: 'granadero', name: 'Granadero', text: 'Elimina a 8 Vítreos con una sola granada.' },
  { id: 'orbital', name: 'Desde el cielo', text: 'Elimina a 20 Vítreos con un solo ataque orbital.' },
  { id: 'muralla', name: 'Muralla', text: 'Supera una oleada (de la 10 en adelante) sin que caiga ninguna compuerta.' },
  { id: 'intacto', name: 'Ni un rasguño', text: 'Supera una oleada (de la 10 en adelante) sin daño en el reactor.' },
  { id: 'porlospelos', name: 'Por los pelos', text: 'Supera una oleada con el reactor por debajo del 10 %.' },
  { id: 'recuerdos', name: 'Memoria de la Lázaro', text: 'Compra 10 niveles de legado.' },
]);

export const WHISPERS = Object.freeze({
  first: 'VERA: Algo rasca las compuertas del hangar. Constrúyete una defensa antes de que entren.',
  newEnemy: {
    roller: 'VERA: Esos ruedan. Y muerden el metal.', jelly: 'VERA: Lecturas eléctricas. Atraviesan las puertas cerradas.',
    drill: 'VERA: Oigo un taladro en el casco. No viene por ninguna puerta.', glutton: 'VERA: Uno grande. Se está comiendo la estación.',
    bloater: 'VERA: Esa cosa está llena de gas. No dejes que llegue a nada.', stalker: 'VERA: Hay algo que no consigo ver. Pon focos.',
    leaper: 'VERA: Esos saltan. Las barricadas no los paran.', webber: 'VERA: Telarañas en los sensores. Busca al que las escupe.',
    weaver: 'VERA: Firma enorme. Las polillas la siguen como a una reina.', herald: 'VERA: Lo que canta en el cristal… ya está aquí.',
    colossus: 'VERA: El suelo tiembla. Eso no es un Vítreo cualquiera.',
  },
  radio: ['RADIO: …¿hay alguien en la Lázaro?…', 'RADIO: …no abráis la escotilla… no abráis…', 'RADIO: …ven al muelle… ven al muelle…',
    'RADIO: …Halcón-2… seguimos aquí dentro…', 'VERA: El casco cruje. No es el frío.', 'VERA: Cuento más latidos que tripulantes.',
    'RADIO: …las luces… mantened las luces encendidas…', 'VERA: Algo ha tocado el cristal desde fuera. Tres veces.'],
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
export const decorTiles = areas => new Map(areas.flatMap(a => (DECOR[a] || []).map(([x, z, kind]) => [tileKey(x, z), { x, z, kind, area: a }])));
export const activeHatches = save => { const areas = builtAreas(save); return HATCHES.filter(h => areas.includes(h.area) && save.wave + 1 >= (h.from || 0)); };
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
export function canPlace(save, x, z, type = 'pulse') {
  const areas = builtAreas(save), floor = floorTiles(areas), key = tileKey(x, z);
  if (!floor.has(key) || isCoreTile(x, z) || decorTiles(areas).has(key)) return false;
  if (machineTiles(save).some(m => m.x === x && m.z === z)) return false;
  if (type === 'lamp') return !(save.lamps || []).some(([lx, lz]) => lx === x && lz === z);
  if (type === 'mine') return !(save.mines || []).some(([lx, lz]) => lx === x && lz === z) && !save.structures.some(s => s.x === x && s.z === z);
  if (save.structures.some(s => s.x === x && s.z === z)) return false;
  return !entryTiles(save).has(key);
}

// ---------- Economy and scaling ----------
const P = (save, id) => (save.perks || {})[id] || 0;
export const maxLevel = save => 5 + (save.research.ingenieria || 0);
export const upgradeCost = (type, level) => Math.round(STRUCTURES[type].cost * 1.2 * Math.pow(1.75, level - 1));
export const invested = (type, level) => { let t = STRUCTURES[type].cost; for (let l = 1; l < level; l++) t += upgradeCost(type, l); return t; };
// Selling or moving never loses money: you get everything back, minus whatever is still broken.
export const sellValue = s => Math.floor(invested(s.type, s.lvl) * Math.max(0, Math.min(1, s.hp)));
export const repairCost = s => Math.ceil(invested(s.type, s.lvl) * 0.4 * (1 - Math.max(0, Math.min(1, s.hp))));
export const globalDamage = save => Math.pow(1.1, save.research.sobrecarga || 0) * Math.pow(1.25, save.research.trascendencia || 0) * (1 + 0.06 * P(save, 'veterano'));
export const globalHp = save => Math.pow(1.25, save.research.trascendencia || 0);
export function structureStats(type, level = 1, research = {}, save = null) {
  const s = STRUCTURES[type], l = level - 1, g = save ? globalDamage(save) : 1, explosive = type === 'mortar' || type === 'mine' ? Math.pow(1.25, research.explosivos || 0) : 1;
  return { ...s, hp: Math.round(s.hp * Math.pow(1.4, l) * Math.pow(1.12, research.blindaje || 0) * (save ? globalHp(save) : 1)),
    dmg: (s.dmg || 0) * Math.pow(1.55, l) * Math.pow(1.12, research.balistica || 0) * g * explosive,
    range: (s.range || 0) * (type === 'lamp' ? 1 + 0.2 * (research.optica || 0) : 1) + (type === 'lamp' || type === 'mine' ? 0 : 0.25 * l),
    rate: (s.rate || 0) * (1 + 0.05 * l) * (1 + 0.06 * (research.servos || 0)) };
}
export function robotStats(type, research = {}, save = null) {
  const r = ROBOTS[type], k = Math.pow(1.15, research.robotica || 0), g = save ? globalDamage(save) : 1;
  return { ...r, hp: Math.round(r.hp * k * Math.pow(1.12, research.blindaje || 0) * (save ? globalHp(save) : 1)), dmg: (r.dmg || 0) * k * g, heal: (r.heal || 0) * k };
}
export const playerDamage = save => 8 * Math.pow(1.15, save.research.calibre || 0) * globalDamage(save);
export const robotCap = save => 2 * moduleLevel(save, 'taller');
export const powerCap = save => 8 + 4 * (save.reactor - 1);
export const powerUsed = save => save.structures.reduce((t, s) => t + STRUCTURES[s.type].power, 0) + save.robots.reduce((t, r) => t + ROBOTS[r.type].power, 0);
export const coreMaxHp = save => Math.round(CORE_HP * Math.pow(1.3, save.reactor - 1) * Math.pow(1.2, save.research.nucleo || 0) * (1 + 0.06 * P(save, 'casco')) * globalHp(save));
export const reactorCost = lvl => ({ scrap: Math.round(200 * Math.pow(1.6, lvl - 1)), shards: lvl >= 4 ? Math.ceil(Math.pow(1.4, lvl - 3)) : 0 });
export const moduleCost = (id, lvl) => ({ scrap: Math.round(MODULES[id].cost * Math.pow(1.7, lvl)), shards: lvl >= 2 ? Math.ceil(Math.pow(1.5, lvl)) : 0 });
export const coreRepairCost = (save, hpFrac) => Math.ceil(coreMaxHp(save) * (1 - hpFrac) / 6);
export const machineRepairCost = hpFrac => Math.ceil(MACHINE_HP * (1 - hpFrac) / 4);
export const hatchRepairCost = (lvl, hpFrac) => Math.ceil(hatchUpgradeCost(lvl) * 0.5 * (1 - hpFrac));
// Exponential on both sides: creatures grow fast, and so does what they drop.
export const hpScale = n => Math.pow(1.11, n - 1);
export const dmgScale = n => Math.pow(1.045, n - 1);
export const lootScale = n => Math.pow(1.075, n - 1) * (n <= 8 ? 2 : 1);
export const eliteChance = n => (n < 10 ? 0 : Math.min(0.3, (n - 9) * 0.015));
export const killScrap = (type, wave, save, elite = false) => Math.max(1, Math.round(ENEMIES[type].scrap * lootScale(wave) * (1 + 0.1 * (save.research.reciclaje || 0)) * (1 + 0.06 * P(save, 'chatarrero')) * (elite ? 3 : 1)));
export const waveReward = (n, save) => ({
  scrap: Math.round((70 * Math.pow(1.09, n - 1) * (n <= 8 ? 2 : 1) + 60 * moduleLevel(save, 'refineria') * Math.pow(1.08, n - 1)) * (1 + 0.06 * P(save, 'chatarrero'))),
  shards: 2 + Math.floor(n / 3) + (n <= 8 ? 2 : 0),
  memory: memoryFor(n),
});
export function moduleState(save, id) {
  if (moduleLevel(save, id) > 0) return 'built';
  return save.wave >= MODULES[id].unlock ? 'available' : 'locked';
}
// What opens at each milestone wave (for the "new" banners and the tests).
export function unlocksAt(n) {
  return [...Object.entries(RESEARCH).filter(([, r]) => r.wave === n).map(([, r]) => r.name),
    ...MUTATIONS.filter(m => m.from === n).map(m => `Mutación: ${m.name}`), ...HATCHES.filter(h => h.from === n).map(h => `Brecha nueva: ${h.name}`)];
}

// ---------- Endless waves ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const bossesFor = n => {
  if (n % 5) return [];
  const i = n / 5 - 1, count = n >= 60 ? 3 : n >= 30 ? 2 : 1;
  return Array.from({ length: count }, (_, k) => BOSS_ROTATION[(i + k) % BOSS_ROTATION.length]);
};
export function waveBreaches(n, save) {
  const open = activeHatches({ ...save, wave: n - 1 }).sort((a, b) => a.id.localeCompare(b.id));
  if (n <= 2) return open.filter(h => h.id === 'hangar-s');
  const random = rng(n * 977 + Object.values(save.modules).reduce((t, l) => t + l, 0) * 31);
  for (let i = open.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [open[i], open[j]] = [open[j], open[i]]; }
  return open.slice(0, Math.min(open.length, 1 + Math.floor((n - 1) / 3)));
}
// [{type, t, breach, elite, mutation}] sorted by time. Drills get no breach: they make their own.
export function waveSchedule(n, save) {
  const breaches = waveBreaches(n, save), random = rng(n * 7919 + 17), list = [];
  if (!breaches.length) return [];
  const bosses = bossesFor(n);
  let budget = (10 + 7 * n + 0.4 * n * n) * (bosses.length ? 0.7 : 1);
  const pool = Object.entries(ENEMIES).filter(([, e]) => e.from && e.from <= n);
  const total = pool.reduce((t, [, e]) => t + e.weight, 0);
  while (budget > 0 && list.length < 400) {
    let r = random() * total, pick = pool[0];
    for (const p of pool) { r -= p[1].weight; if (r <= 0) { pick = p; break; } }
    if (pick[1].cost > budget + 1) pick = pool[0];
    // Moths come in clouds of three.
    const n2 = pick[0] === 'moth' ? 3 : 1;
    for (let k = 0; k < n2; k++) list.push({ type: pick[0] });
    budget -= pick[1].cost * n2;
  }
  const muts = MUTATIONS.filter(m => n >= m.from), duration = Math.min(75, 14 + n * 1.3), bursts = Math.max(2, Math.round(duration / 8));
  list.forEach((e, i) => {
    const burst = Math.floor((i / list.length) * bursts);
    e.t = Math.round((2 + (duration * burst) / bursts + random() * 4) * 100) / 100;
    e.breach = ENEMIES[e.type].drill ? null : breaches[Math.floor(random() * breaches.length)].id;
    e.elite = random() < eliteChance(n);
    e.mutation = muts.length && random() < 0.25 ? muts[Math.floor(random() * muts.length)].id : null;
  });
  bosses.forEach((type, i) => list.push({ type, t: 5 + i * 10, breach: breaches[i % breaches.length].id, elite: false, mutation: null }));
  return list.sort((a, b) => a.t - b.t);
}
export const newEnemiesIn = (n, save) => [...new Set(waveSchedule(n, save).map(e => e.type))].filter(t => !(save.seen || []).includes(t));

// ---------- Saves ----------
export function newSave(perks = {}) {
  const save = { v: SAVE_VERSION, wave: 0, best: 0, scrap: START.scrap + 250 * (perks.herencia || 0), shards: START.shards + 3 * (perks.archivista || 0), core: 1, reactor: 1,
    modules: {}, machines: {}, structures: [], robots: [], lamps: [], mines: [], research: {}, hatches: {}, holes: [], achievements: {}, seen: [],
    stats: { kills: 0, bosses: 0, built: 0, fails: 0, runs: 1, playMs: 0, elites: 0, welded: 0, lamps: 0 }, memory: 0, perks: { ...perks }, updatedAt: 0 };
  if (perks.escolta) save.robots.push({ type: 'soldier', x: 0, z: 3, mode: 'follow', hp: 1 });
  if (perks.arsenal) Object.assign(save.research, { lanzallamas: 1, arco: 1, crio: 1 });
  return save;
}
const int = (v, min, max, fallback = min) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.floor(Number(v)))) : fallback);
const frac = (v, fallback = 1) => (Number.isFinite(Number(v)) ? Math.min(1, Math.max(0, Number(v))) : fallback);
const points = (list, floor, max) => (Array.isArray(list) ? list : []).filter(p => Array.isArray(p) && floor.has(tileKey(int(p[0], -GRID, GRID), int(p[1], -GRID, GRID))))
  .map(p => [int(p[0], -GRID, GRID), int(p[1], -GRID, GRID)]).filter((p, i, a) => a.findIndex(q => q[0] === p[0] && q[1] === p[1]) === i).slice(0, max);
export function normaliseSave(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Partida no válida.');
  const perks = {};
  for (const id of Object.keys(PERKS)) { const l = int(input.perks?.[id], 0, PERKS[id].max, 0); if (l) perks[id] = l; }
  const fresh = input.v !== SAVE_VERSION;
  const save = newSave(fresh ? {} : perks);
  const achievements = input.achievements && typeof input.achievements === 'object' ? input.achievements : {};
  for (const a of ACHIEVEMENTS) if (achievements[a.id]) save.achievements[a.id] = int(achievements[a.id], 1, 9e15, 1);
  const stats = input.stats && typeof input.stats === 'object' ? input.stats : {};
  for (const k of Object.keys(save.stats)) save.stats[k] = int(stats[k], 0, 1e12, save.stats[k]);
  save.best = int(input.best, 0, 1e6);
  save.updatedAt = int(input.updatedAt, 0, 9e15);
  if (fresh) return migrate(input, save);
  save.perks = perks; save.memory = int(input.memory, 0, 1e9);
  save.wave = int(input.wave, 0, 1e6); save.best = Math.max(save.best, save.wave);
  save.scrap = int(input.scrap, 0, 1e15); save.shards = int(input.shards, 0, 1e12);
  save.core = frac(input.core); save.reactor = int(input.reactor, 1, REACTOR_MAX, 1);
  save.modules = {}; save.machines = {}; save.research = {};
  for (const id of Object.keys(MODULES)) { const l = int(input.modules?.[id], 0, MODULE_MAX, 0); if (l) { save.modules[id] = l; save.machines[id] = frac(input.machines?.[id]); } }
  for (const id of Object.keys(RESEARCH)) { const l = int(input.research?.[id], 0, RESEARCH[id].max, 0); if (l) save.research[id] = l; }
  save.hatches = {};
  for (const h of activeHatches(save)) { const s = input.hatches?.[h.id]; if (s) save.hatches[h.id] = { lvl: int(s.lvl, 1, HATCH_MAX, 1), hp: frac(s.hp) }; }
  const areas = builtAreas(save), floor = floorTiles(areas), deco = decorTiles(areas), taken = new Set(machineTiles(save).map(m => tileKey(m.x, m.z)));
  save.structures = [];
  for (const s of (Array.isArray(input.structures) ? input.structures : []).slice(0, 300)) {
    if (!s || !STRUCTURES[s.type] || STRUCTURES[s.type].free) continue;
    const x = int(s.x, -GRID, GRID), z = int(s.z, -GRID, GRID), key = tileKey(x, z);
    if (!floor.has(key) || isCoreTile(x, z) || taken.has(key) || deco.has(key)) continue;
    taken.add(key);
    save.structures.push({ type: s.type, x, z, lvl: int(s.lvl, 1, 10, 1), hp: frac(s.hp) });
  }
  const open = new Map([...floor].filter(([k, t]) => !deco.has(k) && !isCoreTile(t.x, t.z)));
  save.lamps = points(input.lamps, open, 120);
  save.mines = points(input.mines, open, 120).filter(([x, z]) => !save.structures.some(s => s.x === x && s.z === z));
  save.robots = [];
  for (const r of (Array.isArray(input.robots) ? input.robots : []).filter(r => r && ROBOTS[r.type]).slice(0, Math.max(robotCap(save), perks.escolta ? 1 : 0))) {
    const x = Number(r.x), z = Number(r.z);
    save.robots.push({ type: r.type, x: Number.isFinite(x) ? Math.round(x * 10) / 10 : 0, z: Number.isFinite(z) ? Math.round(z * 10) / 10 : 3, mode: r.mode === 'guard' ? 'guard' : 'follow', hp: frac(r.hp) });
  }
  const doors = new Set(HATCHES.flatMap(h => h.tiles.map(([x, z]) => tileKey(x, z))));
  save.holes = [];
  for (const h of (Array.isArray(input.holes) ? input.holes : []).slice(0, 60)) {
    if (!Array.isArray(h)) continue;
    const [x, z, nx, nz] = h.map(v => int(v, -GRID, GRID));
    if (Math.abs(nx) + Math.abs(nz) !== 1 || floor.has(tileKey(x, z)) || doors.has(tileKey(x, z)) || !floor.has(tileKey(x - nx, z - nz)) || !AREAS[floor.get(tileKey(x - nx, z - nz)).area].wide) continue;
    save.holes.push([x, z, nx, nz]);
  }
  save.seen = (Array.isArray(input.seen) ? input.seen : []).filter(t => ENEMIES[t]);
  return save;
}
// Older saves are carried forward, never wiped: when the map changes, what was spent on turrets comes back as scrap.
// Every future change to the save must add its step here so nobody loses their progress.
export function migrate(input, save) {
  const v = Number(input.v) || 1;
  if (v >= 2) {
    save.wave = int(input.wave, 0, 1e6); save.best = Math.max(save.best, save.wave);
    let refund = 0;
    for (const s of Array.isArray(input.structures) ? input.structures : []) if (s && STRUCTURES[s.type] && !STRUCTURES[s.type].free) refund += invested(s.type, int(s.lvl, 1, 10, 1)) * frac(s.hp);
    save.scrap = int(input.scrap, 0, 1e15) + Math.floor(refund);
    save.shards = int(input.shards, 0, 1e12) + save.shards;
    save.reactor = int(input.reactor, 1, REACTOR_MAX, 1);
    for (const id of Object.keys(MODULES)) { const l = int(input.modules?.[id], 0, MODULE_MAX, 0); if (l) { save.modules[id] = l; save.machines[id] = 1; } }
    for (const id of Object.keys(RESEARCH)) { const l = int(input.research?.[id], 0, RESEARCH[id].max, 0); if (l) save.research[id] = l; }
    save.robots = (Array.isArray(input.robots) ? input.robots : []).filter(r => r && ROBOTS[r.type]).slice(0, robotCap(save)).map(r => ({ type: r.type, x: 0, z: 3, mode: 'follow', hp: 1 }));
    save.seen = (Array.isArray(input.seen) ? input.seen : []).filter(t => ENEMIES[t]);
  } else {
    // Story mode (v1): its waves were a 10-wave chapter; keep the record and give a head start.
    save.scrap += 50 * int(input.wave, 0, 10); save.shards += int(input.shards, 0, 1e6);
  }
  // Memories for the waves already survived, so the legacy starts with something.
  for (let n = 1; n <= save.best; n++) save.memory += memoryFor(n);
  return save;
}
export const fillName = (text, name) => String(text).replaceAll('{name}', name || 'desconocido');
