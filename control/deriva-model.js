// DERIVA: the tower defense of Mission Control. Everything the game, the API and the tests share lives here:
// map and its eras, hatches, scenery, enemies, bosses, structures, robots, allies, abilities, research, legacy,
// radio and rescue missions, endless waves, achievements and the save format (with migrations: progress is never wiped).

import { TROPHIES, PACTS, SEAL_MAX, pactGoal, freeSeals } from './deriva-powers.js';
import { powK, powAdd, pactFlag, cleanBack } from './deriva-powers.js';
export * from './deriva-powers.js';
// The marine's gear, the raids, the mercenaries, the alert and the monoliths (also a leaf).
import { COOL_FLOOR, alertLoot, cleanRaidFields } from './deriva-raids.js';
export * from './deriva-raids.js';
import { ENCOUNTERS, ENCOUNTER_ENEMIES, ENCOUNTER_HORDE, FREAK_TRAITS, GOLD_FROM, encounterFor, goldFor } from './deriva-encounters.js';
export * from './deriva-encounters.js';
import { cleanPets } from './deriva-tamer.js';
export * from './deriva-tamer.js';
import { cleanTrader, traderBoss, traderSpeed } from './deriva-merchant.js';
export * from './deriva-merchant.js';

export const SAVE_VERSION = 5;
// The map goes from -GRID to +GRID on both axes. It was 50 until the modules of the Eclipse (21-12-2026) needed room further out; the only
// thing saved by tile key (`eaten`) is turned over from the old numbering when the save has no `gk` (normaliseSave).
export const GRID = 80, OLD_GRID = 50;
export const START = Object.freeze({ scrap: 500, shards: 4 });
export const CORE_HP = 900;
export const MACHINE_HP = 400;
// Module machines and area facilities grow tougher with the wave (they used to fall to a single late hit): ~30 average hits.
export const machineHp = n => Math.round(Math.max(MACHINE_HP, 30 * 25 * (typeof dmgScale === 'function' ? dmgScale(n) : 1)));
// How many Vítreos can be alive at once (the rest wait their turn). 520 since December 2026: what is off camera is not animated
// nor drawn (engine.js, visuals), so it costs about what 320 did.
export const MAX_ALIVE = 520;

// ---------- Eras: what the station and the creatures become as waves go by ----------
export const ERAS = Object.freeze([
  { from: 1, name: 'La Lázaro', text: 'La estación, sola sobre Tántalo.' },
  { from: 25, name: 'El casco cede', text: 'Se abren brechas nuevas y los Vítreos llegan acorazados.' },
  { from: 100, name: 'El Anillo', text: 'La flota responde. Torre de comunicaciones, la Madre del Enjambre y un casco que no deja de abrirse.' },
  { from: 200, name: 'La Escarcha', text: 'Durante las oleadas el cristal crece dentro de la estación y cambia los caminos.' },
  { from: 400, name: 'El Eclipse', text: 'Oleadas a oscuras. Sin focos no ves nada.' },
  { from: 500, name: 'El Abismo', text: 'Se abren grietas dentro de la base: ya no todo entra por las compuertas.' },
  { from: 700, name: 'El Coro', text: 'Los Vítreos cantan, y lo que canta se cura.' },
  { from: 1000, name: 'Más allá', text: 'Cada cien oleadas, la corrupción sube un nivel. Para siempre.' },
  { from: 1250, name: 'La Marea', text: 'El cristal tira de todo: llamamareas, gigantes de escarcha y Vítreos que entran en fase.' },
  { from: 1500, name: 'El Vacío', text: 'Lo que se apaga no vuelve a encenderse solo. Devoraluces, imparables y el Vacío.' },
  { from: 1750, name: 'El Juicio', text: 'El cristal juzga la estación: herejes, baluartes y Vítreos que revientan al morir.' },
  { from: 2000, name: 'El Cristal eterno', text: 'El Dios de Cristal despierta. Desde aquí, todo lo anterior a la vez.' },
  { from: 2500, name: 'El Origen', text: 'El principio de todo el cristal. Y después, nada más que oleadas.' },
]);
export const eraOf = n => ERAS.reduce((e, x) => (n >= x.from ? x : e), ERAS[0]);
export const corruption = n => (n < 1000 ? 0 : 1 + Math.floor((n - 1000) / 100));

// ---------- Map ----------
// Reactor room in the middle (no hatches). The hangar is wide and the long service conduit runs out of it.
// Each module docks a room joined to the reactor (or the hangar, for the radio tower) plus its own wide zone.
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
  rdcor: { name: 'Acceso a la torre', x0: -17, x1: -15, z0: -14, z1: -11, tint: 0x2a3142, trim: 0x55f0ff, grate: true },
  radio: { name: 'Torre de comunicaciones', x0: -21, x1: -13, z0: -22, z1: -15, tint: 0x2a2f3e, trim: 0x55c8ff },
  pad: { name: 'Plataforma de aterrizaje', x0: -30, x1: -14, z0: -36, z1: -23, tint: 0x2c2f36, trim: 0x55c8ff, wide: true },
  // Late wrecks that dock by themselves (MODULES with `auto`): each one a room and a wide zone more to defend.
  arcor: { name: 'Pasarela del arsenal', x0: 20, x1: 24, z0: -15, z1: -12, tint: 0x2a3142, trim: 0xff5a5a, grate: true },
  arsenal: { name: 'Arsenal a la deriva', x0: 17, x1: 27, z0: -24, z1: -16, tint: 0x35292c, trim: 0xff5a5a },
  patio: { name: 'Patio de armas', x0: 28, x1: 45, z0: -34, z1: -15, tint: 0x2f2629, trim: 0xff5a5a, wide: true },
  clcor: { name: 'Pasarela de la capilla', x0: 29, x1: 33, z0: 12, z1: 15, tint: 0x2a3142, trim: 0xffe066, grate: true },
  capilla: { name: 'Capilla del Cristal', x0: 26, x1: 36, z0: 16, z1: 24, tint: 0x35302a, trim: 0xffe066 },
  claustro: { name: 'Claustro', x0: 22, x1: 43, z0: 25, z1: 39, tint: 0x2e2b26, trim: 0xffe066, wide: true },
  crcor: { name: 'Pasarela de las criptas', x0: -25, x1: -21, z0: 11, z1: 14, tint: 0x2a3142, trim: 0x9fe8ff, grate: true },
  cripta: { name: 'Criptas criogénicas', x0: -32, x1: -21, z0: 15, z1: 23, tint: 0x273340, trim: 0x9fe8ff },
  glaciar: { name: 'Galería helada', x0: -42, x1: -20, z0: 24, z1: 38, tint: 0x24303c, trim: 0x9fe8ff, wide: true },
  pucor: { name: 'Pasarela del puente', x0: -2, x1: 2, z0: -37, z1: -34, tint: 0x2a3142, trim: 0xb07aff, grate: true },
  puente: { name: 'Puente de mando', x0: -7, x1: 7, z0: -46, z1: -38, tint: 0x2d2a3a, trim: 0xb07aff },
  mirador: { name: 'Mirador', x0: 8, x1: 26, z0: -46, z1: -36, tint: 0x28263a, trim: 0xb07aff, wide: true },
  // The modules of the Eclipse (21-12-2026): the assault dock (bought from 375), the mass driver (420) and the drone hive (470).
  ascor: { name: 'Pasarela del muelle de asalto', x0: 36, x1: 40, z0: -2, z1: 2, tint: 0x2a3142, trim: 0x55c8ff, grate: true },
  asalto: { name: 'Muelle de asalto', x0: 41, x1: 49, z0: -6, z1: 6, tint: 0x283444, trim: 0x55c8ff },
  bahia: { name: 'Bahía de asalto', x0: 50, x1: 64, z0: -12, z1: 12, tint: 0x262d38, trim: 0x55c8ff, wide: true },
  cncor: { name: 'Pasarela del cañón', x0: -2, x1: 2, z0: 34, z1: 38, tint: 0x2a3142, trim: 0xff9a3c, grate: true },
  canon: { name: 'Cañón de masa', x0: -6, x1: 6, z0: 39, z1: 47, tint: 0x342c26, trim: 0xff9a3c },
  tiro: { name: 'Galería de tiro', x0: -16, x1: 16, z0: 48, z1: 60, tint: 0x2e2924, trim: 0xff9a3c, wide: true },
  cmcor: { name: 'Pasarela de la colmena', x0: -47, x1: -43, z0: -1, z1: 1, tint: 0x2a3142, trim: 0xb0ff5a, grate: true },
  colmena: { name: 'Colmena de drones', x0: -56, x1: -48, z0: -6, z1: 6, tint: 0x2a3326, trim: 0xb0ff5a },
  panal: { name: 'Panal', x0: -72, x1: -57, z0: -12, z1: 12, tint: 0x283024, trim: 0xb0ff5a, wide: true },
  // Rescue-mission stations (only loaded during a mission).
  vega_core: { name: 'Reactor de Vega', x0: -4, x1: 4, z0: -4, z1: 4, tint: 0x2c3446, trim: 0x55c8ff },
  vega_w: { name: 'Pasillo oeste', x0: -14, x1: -5, z0: -1, z1: 1, tint: 0x2a3142, trim: 0x55c8ff, grate: true },
  vega_e: { name: 'Pasillo este', x0: 5, x1: 14, z0: -1, z1: 1, tint: 0x2a3142, trim: 0x55c8ff, grate: true },
  vega_wz: { name: 'Bahía oeste', x0: -24, x1: -15, z0: -7, z1: 7, tint: 0x2b2f38, trim: 0x55c8ff, wide: true },
  vega_ez: { name: 'Bahía este', x0: 15, x1: 24, z0: -7, z1: 7, tint: 0x2b2f38, trim: 0x55c8ff, wide: true },
  kep_core: { name: 'Reactor de Kepler', x0: -4, x1: 4, z0: -4, z1: 4, tint: 0x342c2a, trim: 0xff9a3c },
  kep_n: { name: 'Pozo norte', x0: -1, x1: 1, z0: -16, z1: -5, tint: 0x2a2630, trim: 0xff9a3c, grate: true },
  kep_s: { name: 'Pozo sur', x0: -1, x1: 1, z0: 5, z1: 16, tint: 0x2a2630, trim: 0xff9a3c, grate: true },
  kep_nz: { name: 'Galería norte', x0: -9, x1: 9, z0: -26, z1: -17, tint: 0x2f2a26, trim: 0xff9a3c, wide: true },
  kep_sz: { name: 'Galería sur', x0: -9, x1: 9, z0: 17, z1: 26, tint: 0x2f2a26, trim: 0xff9a3c, wide: true },
  orf_core: { name: 'Reactor de Orfeo', x0: -3, x1: 3, z0: -3, z1: 3, tint: 0x2a2f3e, trim: 0xb07aff },
  orf_cn: { name: 'Radio norte', x0: -1, x1: 1, z0: -8, z1: -4, tint: 0x2a3142, trim: 0xb07aff, grate: true },
  orf_cs: { name: 'Radio sur', x0: -1, x1: 1, z0: 4, z1: 8, tint: 0x2a3142, trim: 0xb07aff, grate: true },
  orf_n: { name: 'Anillo norte', x0: -12, x1: 12, z0: -12, z1: -9, tint: 0x2e2a33, trim: 0xb07aff, wide: true },
  orf_s: { name: 'Anillo sur', x0: -12, x1: 12, z0: 9, z1: 12, tint: 0x2e2a33, trim: 0xb07aff, wide: true },
  orf_w: { name: 'Anillo oeste', x0: -12, x1: -9, z0: -8, z1: 8, tint: 0x2e2a33, trim: 0xb07aff, wide: true },
  orf_e: { name: 'Anillo este', x0: 9, x1: 12, z0: -8, z1: 8, tint: 0x2e2a33, trim: 0xb07aff, wide: true },
  hal_core: { name: 'Reactor del astillero', x0: -4, x1: 4, z0: -4, z1: 4, tint: 0x2c3446, trim: 0xf2c14e },
  hal_w: { name: 'Grada', x0: -10, x1: -5, z0: -2, z1: 2, tint: 0x2a3142, trim: 0xf2c14e, grate: true },
  hal_big: { name: 'Dique seco', x0: -32, x1: -11, z0: -12, z1: 12, tint: 0x2b2f38, trim: 0xf2c14e, wide: true },
});
export const BASE_AREAS = Object.freeze(['core', 'wcor', 'hangar', 'conduit']);

export const MODULES = Object.freeze({
  taller: { name: 'Taller', areas: ['ncor', 'taller', 'scrapyard'], machine: [0, -14], cost: 300, unlock: 1, text: 'Fabrica robots (2 más por nivel). Trae el Desguace, una zona amplia con sus propias compuertas.' },
  lab: { name: 'Laboratorio', areas: ['scor', 'lab', 'garden'], machine: [0, 14], cost: 350, unlock: 2, text: 'Investiga con esquirlas; cada nivel sube el tope. Trae el Invernadero, con sus propias compuertas.' },
  refineria: { name: 'Refinería', areas: ['ecor', 'refineria', 'dock'], machine: [14, 0], cost: 450, unlock: 4, text: 'Más chatarra al acabar cada oleada. Trae el Muelle minero, con sus propias compuertas.' },
  radio: { name: 'Torre de comunicaciones', areas: ['rdcor', 'radio', 'pad'], machine: [-17, -18], cost: 150000, unlock: 100, text: 'Abre la pista de la flota: durante las oleadas aterrizan escuadrones de marines fuertes cada poco (más grandes y duros con niveles, con Escuadrones y con cada misión de socorro que cumplas). También más favor por oleada y llamadas más baratas. Su zona amplia trae compuertas propias.' },
  // Wrecks the drift brings: nobody asks you. They dock by themselves once you clear the wave before `unlock`, with their own
  // breaches (and they seal the ones they cover). Each has a machine that helps while it stands and can be upgraded.
  arsenal: { name: 'Arsenal a la deriva', auto: true, needs: 'refineria', areas: ['arcor', 'arsenal', 'patio'], machine: [22, -20], cost: 5e5, unlock: 520, color: 0xff5a5a, text: 'Un pecio militar se engancha al muelle. Su fragua refuerza todas tus torretas (hasta +30 % de daño con niveles) mientras siga en pie. Trae el Patio de armas, con tres brechas nuevas.' },
  capilla: { name: 'Capilla del Cristal', auto: true, needs: 'refineria', areas: ['clcor', 'capilla', 'claustro'], machine: [31, 20], cost: 5e5, unlock: 620, color: 0xffe066, text: 'La nave abandonada de la Iglesia del Cristal. Su altar convierte las bajas en esquirlas (hasta +80 % por oleada con niveles) y cura el reactor muy despacio. Trae el Claustro, con tres brechas nuevas.' },
  cripta: { name: 'Criptas criogénicas', auto: true, areas: ['crcor', 'cripta', 'glaciar'], machine: [-27, 19], cost: 5e5, unlock: 720, color: 0x9fe8ff, text: 'Un carguero de hibernación. Su compresor enfría la estación entera: los Vítreos van hasta un 22 % más lentos mientras funcione. Trae la Galería helada, con tres brechas nuevas.' },
  asalto: { name: 'Muelle de asalto', needs: 'refineria', areas: ['ascor', 'asalto', 'bahia'], machine: [45, 0], cost: 2e6, unlock: 375, color: 0x55c8ff, text: 'Una lanzadera que se acopla a las estaciones de tus amigos: desde ella mandas a tus mercenarias, marines y robots contra sus defensas (panel Fragatas, tecla J). En casa, cada oleada deja un pelotón de la flota en su bahía. Trae +40 de energía y la Bahía de asalto, con tres compuertas nuevas.' },
  canon: { name: 'Cañón de masa', auto: true, needs: 'lab', areas: ['cncor', 'canon', 'tiro'], machine: [0, 43], cost: 5e5, unlock: 420, color: 0xff9a3c, text: 'Un acorazado partido en dos se queda enganchado al invernadero: su cañón sigue vivo. Cada pocos segundos gira hacia la fila con más Vítreos y la atraviesa entera: les arranca vida y los lanza hacia atrás (más daño y más seguido con niveles). Trae +45 de energía y la Galería de tiro, con tres brechas nuevas.' },
  colmena: { name: 'Colmena de drones', auto: true, areas: ['cmcor', 'colmena', 'panal'], machine: [-52, 0], cost: 5e5, unlock: 470, color: 0xb0ff5a, text: 'Una colmena de drones de una flota perdida se pega al conducto. Al empezar cada oleada, y cada medio minuto, suelta un enjambre que caza Vítreos (primero los del reactor) hasta quemarse (más drones y más fuertes con niveles). Trae +45 de energía y el Panal, con tres brechas nuevas.' },
  puente: { name: 'Puente de mando', auto: true, needs: 'taller', areas: ['pucor', 'puente', 'mirador'], machine: [0, -42], cost: 5e5, unlock: 820, color: 0xb07aff, text: 'La proa de la nave gemela de la Lázaro. Su ordenador acelera tus habilidades (hasta −35 % de recarga) y afina a tus robots (hasta +30 % de daño). Trae el Mirador, con tres brechas nuevas.' },
});
export const AUTO_MODULES = Object.freeze(Object.keys(MODULES).filter(id => MODULES[id].auto));
// The wrecks that should be docked by now and are not yet (after clearing a wave, or when an old save is loaded).
export const autoDocks = save => (save.mission ? [] : AUTO_MODULES.filter(id => !(save.modules?.[id] > 0) && (save.wave || 0) + 1 >= MODULES[id].unlock && (!MODULES[id].needs || save.modules?.[MODULES[id].needs] > 0)));
const working = (save, id) => (save?.mission || save?.machines?.[id] === 0 ? 0 : save?.modules?.[id] || 0);
export const chapelK = save => { const l = working(save, 'capilla'); return l ? 1 + 0.8 * (1 - Math.pow(0.93, l)) : 1; };
export const cryptK = save => { const l = working(save, 'cripta'); return l ? 1 - 0.22 * (1 - Math.pow(0.9, l)) : 1; };
// The cannon: every `every` s a slug down the fullest line (`reach` tiles long, `width` either side), `share` of each life (boss a twentieth).
export const canonShot = save => { const l = working(save, 'canon'); return { every: Math.max(8, 18 - 0.5 * (l - 1)), share: 0.45 + 0.35 * (1 - Math.pow(0.93, l - 1)), reach: 70, width: 0.8 }; };
// How many squads the assault dock can send to a friend's station (asalto.js).
export const ASSAULT_COOLDOWN = 5;
export const assaultWait = (save, name) => Math.max(0, (save?.asl?.[name] ?? -1e9) + ASSAULT_COOLDOWN - ((save?.wave || 0) + 1));
export const assaultSlots = lvl => Math.min(6, 2 + Math.floor((lvl || 1) / 4));
// The hive: `n` drones every `every` s, each `life` s, shooting every `fire` s for `share` of a life.
export const hiveSwarm = save => { const l = working(save, 'colmena'); return { n: Math.min(16, 4 + Math.floor(l / 2)), every: 30, life: 18, fire: 0.6, share: 0.035 + 0.03 * (1 - Math.pow(0.93, l - 1)) }; };
// Facilities in the wide area of each module: researched in the lab, much later, and stronger with each level of research.
export const FACILITIES = Object.freeze({
  oxigeno: { name: 'Purificador de oxígeno', module: 'lab', area: 'garden', at: [0, 28], research: null, text: 'Da aire a la estación desde que acoplas el laboratorio. Si lo rompen, el aire dura 75 s; después no puedes disparar ni usar habilidades, tus robots se apagan y los marines aliados se ahogan poco a poco hasta que lo repares. Los mecánicos cercanos lo reparan antes que nada y entre oleadas el aire se rellena. Con Hidroponía, su jardín da esquirlas al acabar cada oleada.' },
  minero: { name: 'Láser minero', module: 'refineria', area: 'dock', at: [31, 0], research: 'mineria', text: 'Mina los asteroides de alrededor: chatarra extra al acabar cada oleada.' },
  prensa: { name: 'Prensa de desguace', module: 'taller', area: 'scrapyard', at: [0, -29], research: 'prensa', text: 'Al acabar cada oleada recupera en chatarra parte de lo que te han destruido.' },
  pista: { name: 'Pista de la flota', module: 'radio', area: 'pad', at: [-22, -30], research: null, text: 'Aterrizan escuadrones de marines de la flota durante las oleadas.' },
});
export const machineName = id => (MODULES[id] || FACILITIES[id])?.name || id;
export const facilityOn = (save, id) => { const f = FACILITIES[id]; return Boolean(f && (save?.modules?.[f.module] || 0) > 0 && (!f.research || (save?.research?.[f.research] || 0) > 0)); };
const facL = (save, r) => save?.research?.[r] || 0;
// Both pay in proportion to what the wave itself pays, so they stay worth it at any wave without breaking the economy.
export const gardenShards = (n, save) => { const L = facL(save, 'hidroponia'); return L ? Math.round(0.4 * Math.sqrt(L) * waveReward(n, save).shards) : 0; };
export const miningScrap = (n, save) => { const L = facL(save, 'mineria'); return L ? Math.round(0.25 * Math.sqrt(L) * waveReward(n, save).scrap) : 0; };
export const salvageK = save => { const L = facL(save, 'prensa'); return L ? Math.min(0.7, 0.2 + 0.05 * (L - 1)) : 0; };
export const OXYGEN_SECS = 75, SUFFOCATE = 0.015; // without air: no weapons, robots off, allied marines choke (you do not die)
// The fleet tower: squads land on the pad every so often during a wave. Bigger and tougher with the tower level and Escuadrones.
export const squadEvery = save => Math.max(25, 40 - (save?.modules?.radio || 0));
// Favours count: every rescue mission you complete makes the fleet send bigger, stronger squads.
export const fleetThanks = save => Math.min(50, save?.stats?.missions || 0);
export const squadSize = save => 4 + Math.min(4, Math.floor(fleetThanks(save) / 10)) + Math.min(4, Math.floor((save?.modules?.radio || 0) / 2)) + Math.min(6, Math.floor(facL(save, 'escuadrones') / 3));
export const squadK = save => 2.2 * (1 + 0.04 * fleetThanks(save)) * (1 + 0.25 * Math.pow(facL(save, 'escuadrones'), 0.6)) * Math.pow(1.06, Math.min(20, Math.max(0, (save?.modules?.radio || 0) - 1)));
// Docking the tower costs what three waves of your income are worth (it was a flat 150 000: nothing at wave 100+).
export const dockCost = (id, save, n = (save?.wave || 0) + 1) => (id === 'asalto' ? Math.max(MODULES.asalto.cost, Math.round(4 * (70 + 60 * (save?.modules?.refineria || 0)) * Math.pow(1.075, n - 1))) : id === 'radio' ? Math.max(MODULES.radio.cost, Math.round(3 * (70 + 60 * (save?.modules?.refineria || 0)) * Math.pow(1.075, n - 1))) : MODULES[id].cost);

// No absolute ceilings: prices grow exponentially, so the economy is what limits you. These are only overflow guards.
export const MODULE_MAX = 1e6;
// How much of each thing a save keeps (far more than the station's floor holds); whatever is over goes back as scrap.
export const SAVE_CAPS = Object.freeze({ structures: 5000, points: 2000 });
export const FALLEN_MAX = 200; // fallen robots remembered for putting back
export const REACTOR_MAX = 1e6;

// Hatches: reinforced doors in the hull. `from` = wave where the hull gives way there; `blockedBy` = closed when that module docks.
export const HATCHES = Object.freeze([
  { id: 'conduit-end', area: 'conduit', name: 'Esclusa del conducto', tiles: [[-43, -1], [-43, 0], [-43, 1]], nx: -1, nz: 0, blockedBy: 'colmena' },
  { id: 'hangar-n', area: 'hangar', name: 'Hangar norte', tiles: [[-22, -11], [-21, -11], [-20, -11]], nx: 0, nz: -1, blockedBy: 'radio' },
  { id: 'hangar-s', area: 'hangar', name: 'Portón sur del hangar', tiles: [[-18, 11], [-17, 11], [-16, 11], [-15, 11], [-14, 11]], nx: 0, nz: 1 },
  { id: 'hangar-w', area: 'hangar', name: 'Hangar oeste', tiles: [[-28, -8], [-28, -7], [-28, -6]], nx: -1, nz: 0, from: 25 },
  { id: 'conduit-n', area: 'conduit', name: 'Conducto norte', tiles: [[-37, -2], [-36, -2], [-35, -2]], nx: 0, nz: -1, from: 100 },
  { id: 'hangar-s2', area: 'hangar', name: 'Hangar suroeste', tiles: [[-24, 11], [-23, 11], [-22, 11]], nx: 0, nz: 1, from: 400, blockedBy: 'cripta' },
  { id: 'conduit-s', area: 'conduit', name: 'Conducto sur', tiles: [[-40, 2], [-39, 2], [-38, 2]], nx: 0, nz: 1, from: 800 },
  { id: 'yard-n', area: 'scrapyard', name: 'Desguace norte', tiles: [[-2, -34], [-1, -34], [0, -34], [1, -34], [2, -34]], nx: 0, nz: -1, blockedBy: 'puente' },
  { id: 'yard-w', area: 'scrapyard', name: 'Desguace oeste', tiles: [[-12, -28], [-12, -27], [-12, -26]], nx: -1, nz: 0, blockedBy: 'radio' },
  { id: 'yard-e', area: 'scrapyard', name: 'Desguace este', tiles: [[12, -24], [12, -23], [12, -22]], nx: 1, nz: 0, from: 25, blockedBy: 'arsenal' },
  { id: 'yard-n2', area: 'scrapyard', name: 'Desguace noreste', tiles: [[7, -34], [8, -34], [9, -34]], nx: 0, nz: -1, from: 600, blockedBy: 'puente' },
  { id: 'garden-s', area: 'garden', name: 'Invernadero sur', tiles: [[-2, 34], [-1, 34], [0, 34], [1, 34], [2, 34]], nx: 0, nz: 1, blockedBy: 'canon' },
  { id: 'garden-e', area: 'garden', name: 'Invernadero este', tiles: [[12, 28], [12, 29], [12, 30]], nx: 1, nz: 0 },
  { id: 'garden-w', area: 'garden', name: 'Invernadero oeste', tiles: [[-12, 23], [-12, 24], [-12, 25]], nx: -1, nz: 0, from: 50 },
  { id: 'garden-e2', area: 'garden', name: 'Invernadero noreste', tiles: [[12, 21], [12, 22], [12, 23]], nx: 1, nz: 0, from: 200 },
  { id: 'garden-s2', area: 'garden', name: 'Invernadero sureste', tiles: [[7, 34], [8, 34], [9, 34]], nx: 0, nz: 1, from: 700 },
  { id: 'dock-e', area: 'dock', name: 'Muelle de atraque', tiles: [[36, -2], [36, -1], [36, 0], [36, 1], [36, 2]], nx: 1, nz: 0, blockedBy: 'asalto' },
  { id: 'dock-n', area: 'dock', name: 'Muelle norte', tiles: [[26, -12], [27, -12], [28, -12]], nx: 0, nz: -1, blockedBy: 'arsenal' },
  { id: 'dock-s', area: 'dock', name: 'Muelle sur', tiles: [[30, 12], [31, 12], [32, 12]], nx: 0, nz: 1, from: 50, blockedBy: 'capilla' },
  { id: 'dock-n2', area: 'dock', name: 'Muelle noreste', tiles: [[32, -12], [33, -12], [34, -12]], nx: 0, nz: -1, from: 150, blockedBy: 'arsenal' },
  { id: 'dock-e2', area: 'dock', name: 'Muelle sureste', tiles: [[36, 7], [36, 8], [36, 9]], nx: 1, nz: 0, from: 500 },
  { id: 'pad-w', area: 'pad', name: 'Plataforma oeste', tiles: [[-31, -31], [-31, -30], [-31, -29]], nx: -1, nz: 0 },
  { id: 'pad-n', area: 'pad', name: 'Plataforma norte', tiles: [[-24, -37], [-23, -37], [-22, -37], [-21, -37], [-20, -37]], nx: 0, nz: -1 },
  { id: 'pad-w2', area: 'pad', name: 'Plataforma suroeste', tiles: [[-31, -26], [-31, -25], [-31, -24]], nx: -1, nz: 0, from: 300 },
  { id: 'patio-n', area: 'patio', name: 'Patio norte', tiles: [[34, -35], [35, -35], [36, -35], [37, -35], [38, -35]], nx: 0, nz: -1 },
  { id: 'patio-e', area: 'patio', name: 'Patio este', tiles: [[46, -27], [46, -26], [46, -25]], nx: 1, nz: 0 },
  { id: 'patio-e2', area: 'patio', name: 'Patio sureste', tiles: [[46, -20], [46, -19], [46, -18]], nx: 1, nz: 0 },
  { id: 'claustro-s', area: 'claustro', name: 'Claustro sur', tiles: [[30, 40], [31, 40], [32, 40], [33, 40], [34, 40]], nx: 0, nz: 1 },
  { id: 'claustro-e', area: 'claustro', name: 'Claustro este', tiles: [[44, 30], [44, 31], [44, 32]], nx: 1, nz: 0 },
  { id: 'claustro-w', area: 'claustro', name: 'Claustro oeste', tiles: [[21, 34], [21, 35], [21, 36]], nx: -1, nz: 0 },
  { id: 'glaciar-s', area: 'glaciar', name: 'Galería sur', tiles: [[-33, 39], [-32, 39], [-31, 39], [-30, 39], [-29, 39]], nx: 0, nz: 1 },
  { id: 'glaciar-w', area: 'glaciar', name: 'Galería oeste', tiles: [[-43, 30], [-43, 31], [-43, 32]], nx: -1, nz: 0 },
  { id: 'glaciar-e', area: 'glaciar', name: 'Galería este', tiles: [[-19, 33], [-19, 34], [-19, 35]], nx: 1, nz: 0 },
  { id: 'mirador-n', area: 'mirador', name: 'Mirador norte', tiles: [[14, -47], [15, -47], [16, -47], [17, -47], [18, -47]], nx: 0, nz: -1 },
  { id: 'mirador-e', area: 'mirador', name: 'Mirador este', tiles: [[27, -43], [27, -42], [27, -41]], nx: 1, nz: 0 },
  { id: 'mirador-s', area: 'mirador', name: 'Mirador sur', tiles: [[18, -35], [19, -35], [20, -35]], nx: 0, nz: 1 },
  { id: 'bahia-e', area: 'bahia', name: 'Bahía este', tiles: [[65, -2], [65, -1], [65, 0], [65, 1], [65, 2]], nx: 1, nz: 0 },
  { id: 'bahia-n', area: 'bahia', name: 'Bahía norte', tiles: [[56, -13], [57, -13], [58, -13]], nx: 0, nz: -1 },
  { id: 'bahia-s', area: 'bahia', name: 'Bahía sur', tiles: [[56, 13], [57, 13], [58, 13]], nx: 0, nz: 1 },
  { id: 'tiro-s', area: 'tiro', name: 'Tiro sur', tiles: [[-2, 61], [-1, 61], [0, 61], [1, 61], [2, 61]], nx: 0, nz: 1 },
  { id: 'tiro-w', area: 'tiro', name: 'Tiro oeste', tiles: [[-17, 52], [-17, 53], [-17, 54]], nx: -1, nz: 0 },
  { id: 'tiro-e', area: 'tiro', name: 'Tiro este', tiles: [[17, 55], [17, 56], [17, 57]], nx: 1, nz: 0 },
  { id: 'panal-w', area: 'panal', name: 'Panal oeste', tiles: [[-73, -2], [-73, -1], [-73, 0], [-73, 1], [-73, 2]], nx: -1, nz: 0 },
  { id: 'panal-n', area: 'panal', name: 'Panal norte', tiles: [[-66, -13], [-65, -13], [-64, -13]], nx: 0, nz: -1 },
  { id: 'panal-s', area: 'panal', name: 'Panal sur', tiles: [[-66, 13], [-65, 13], [-64, 13]], nx: 0, nz: 1 },
]);
// Mission stations: smaller bases of the allied fleet that you go to defend.
export const MISSIONS = Object.freeze({
  vega: { name: 'Estación Vega', from: 30, areas: ['vega_core', 'vega_w', 'vega_e', 'vega_wz', 'vega_ez'], text: 'Una estación de repostaje con dos bahías. La atacan por los dos lados.',
    hatches: [{ id: 'vw', area: 'vega_wz', name: 'Bahía oeste', tiles: [[-25, -2], [-25, -1], [-25, 0], [-25, 1], [-25, 2]], nx: -1, nz: 0 }, { id: 'vwn', area: 'vega_wz', name: 'Bahía oeste norte', tiles: [[-21, -8], [-20, -8], [-19, -8]], nx: 0, nz: -1 },
      { id: 've', area: 'vega_ez', name: 'Bahía este', tiles: [[25, -2], [25, -1], [25, 0], [25, 1], [25, 2]], nx: 1, nz: 0 }, { id: 'ves', area: 'vega_ez', name: 'Bahía este sur', tiles: [[18, 8], [19, 8], [20, 8]], nx: 0, nz: 1 }] },
  kepler: { name: 'Mina Kepler', from: 60, areas: ['kep_core', 'kep_n', 'kep_s', 'kep_nz', 'kep_sz'], text: 'Una mina con dos pozos estrechos. Perfecta para lanzallamas.',
    hatches: [{ id: 'kn', area: 'kep_nz', name: 'Galería norte', tiles: [[-2, -27], [-1, -27], [0, -27], [1, -27], [2, -27]], nx: 0, nz: -1 }, { id: 'knw', area: 'kep_nz', name: 'Galería noroeste', tiles: [[-10, -22], [-10, -21], [-10, -20]], nx: -1, nz: 0 },
      { id: 'ks', area: 'kep_sz', name: 'Galería sur', tiles: [[-2, 27], [-1, 27], [0, 27], [1, 27], [2, 27]], nx: 0, nz: 1 }, { id: 'kse', area: 'kep_sz', name: 'Galería sureste', tiles: [[10, 20], [10, 21], [10, 22]], nx: 1, nz: 0 }] },
  orfeo: { name: 'Relé Orfeo', from: 150, areas: ['orf_core', 'orf_cn', 'orf_cs', 'orf_n', 'orf_s', 'orf_w', 'orf_e'], text: 'Un relé en forma de anillo. Entran por los cuatro puntos cardinales.',
    hatches: [{ id: 'on', area: 'orf_n', name: 'Norte', tiles: [[-2, -13], [-1, -13], [0, -13], [1, -13], [2, -13]], nx: 0, nz: -1 }, { id: 'os', area: 'orf_s', name: 'Sur', tiles: [[-2, 13], [-1, 13], [0, 13], [1, 13], [2, 13]], nx: 0, nz: 1 },
      { id: 'ow', area: 'orf_w', name: 'Oeste', tiles: [[-13, -2], [-13, -1], [-13, 0], [-13, 1], [-13, 2]], nx: -1, nz: 0 }, { id: 'oe', area: 'orf_e', name: 'Este', tiles: [[13, -2], [13, -1], [13, 0], [13, 1], [13, 2]], nx: 1, nz: 0 }] },
  halcon: { name: 'Astillero Halcón', from: 400, areas: ['hal_core', 'hal_w', 'hal_big'], text: 'El dique donde se construyó tu nave. Un solo espacio enorme y tres brechas.',
    hatches: [{ id: 'hw', area: 'hal_big', name: 'Dique oeste', tiles: [[-33, -2], [-33, -1], [-33, 0], [-33, 1], [-33, 2]], nx: -1, nz: 0 }, { id: 'hn', area: 'hal_big', name: 'Dique norte', tiles: [[-22, -13], [-21, -13], [-20, -13]], nx: 0, nz: -1 },
      { id: 'hs', area: 'hal_big', name: 'Dique sur', tiles: [[-16, 13], [-15, 13], [-14, 13]], nx: 0, nz: 1 }] },
});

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
  radio: [[-21, -22, 'console'], [-13, -22, 'console'], [-21, -15, 'antenna'], [-13, -15, 'antenna']],
  pad: [[-30, -36, 'crates'], [-14, -36, 'crate'], [-30, -23, 'barrels'], [-14, -23, 'beacon'], [-14, -30, 'beacon']],
  arsenal: [[17, -24, 'crates'], [27, -24, 'crates'], [17, -16, 'barrels'], [27, -16, 'crate']], patio: [[28, -34, 'wreck'], [45, -34, 'junk'], [45, -15, 'crates'], [28, -28, 'barrels'], [33, -22, 'wreck'], [41, -29, 'crates']],
  capilla: [[26, 16, 'beacon'], [36, 16, 'beacon'], [26, 24, 'beacon'], [36, 24, 'beacon']], claustro: [[22, 25, 'pod'], [43, 25, 'pod'], [22, 39, 'pod'], [43, 39, 'pod'], [27, 32, 'bed'], [38, 32, 'bed'], [27, 33, 'bed'], [38, 33, 'bed']],
  cripta: [[-32, 15, 'tube'], [-21, 15, 'tube'], [-32, 23, 'tube'], [-21, 23, 'tube']], glaciar: [[-42, 24, 'tube'], [-42, 26, 'tube'], [-42, 38, 'tube'], [-20, 38, 'tube'], [-36, 31, 'pod'], [-26, 31, 'pod']],
  asalto: [[41, -6, 'crates'], [49, -6, 'console'], [41, 6, 'barrels'], [49, 6, 'console']], bahia: [[50, -12, 'crates'], [64, -12, 'antenna'], [50, 12, 'barrels'], [64, 12, 'crates'], [57, -8, 'wreck']],
  canon: [[-6, 39, 'crates'], [6, 39, 'crates'], [-6, 47, 'barrels'], [6, 47, 'barrels']], tiro: [[-16, 48, 'junk'], [16, 48, 'crates'], [-16, 60, 'antenna'], [16, 60, 'junk'], [-8, 54, 'wreck']],
  colmena: [[-56, -6, 'pod'], [-48, -6, 'pod'], [-56, 6, 'pod'], [-48, 6, 'pod']], panal: [[-72, -12, 'pod'], [-57, -12, 'crates'], [-72, 12, 'pod'], [-57, 12, 'barrels'], [-66, 6, 'tube']],
  puente: [[-7, -46, 'console'], [7, -46, 'console'], [-3, -46, 'console'], [3, -46, 'console']], mirador: [[8, -46, 'antenna'], [26, -46, 'antenna'], [26, -36, 'crates'], [12, -38, 'bench']],
  vega_core: [[-4, -4, 'console'], [4, 4, 'console']], vega_wz: [[-24, -7, 'crates'], [-24, 7, 'barrels'], [-16, -7, 'crate']], vega_ez: [[24, -7, 'crates'], [24, 7, 'barrels'], [16, 7, 'crate']],
  kep_core: [[-4, -4, 'vat'], [4, 4, 'vat']], kep_nz: [[-9, -26, 'ore'], [9, -26, 'ore'], [-9, -17, 'junk'], [5, -22, 'rig']], kep_sz: [[-9, 26, 'ore'], [9, 26, 'ore'], [9, 17, 'junk'], [-5, 22, 'rig']],
  orf_core: [[-3, -3, 'antenna'], [3, 3, 'antenna']], orf_n: [[-12, -12, 'beacon'], [12, -12, 'beacon']], orf_s: [[-12, 12, 'beacon'], [12, 12, 'beacon']],
  hal_core: [[-4, -4, 'console'], [4, -4, 'console']], hal_big: [[-26, -3, 'shuttle'], [-25, -3, 'shuttle'], [-24, -3, 'shuttle'], [-23, -3, 'shuttle'], [-22, -3, 'shuttle'], [-26, -2, 'shuttle'], [-25, -2, 'shuttle'], [-24, -2, 'shuttle'], [-23, -2, 'shuttle'], [-22, -2, 'shuttle'], [-32, -12, 'crates'], [-32, 12, 'barrels'], [-11, -12, 'crate']],
});
// The frost: from wave 200 crystal grows inside the wide zones in tiers, reshaping paths (but never sealing an entrance).
export const FROST_TIERS = Object.freeze([200, 300, 450, 600, 800, 1000]);
export const frostTier = n => FROST_TIERS.filter(w => n >= w).length;

// Each level ×1.6 life for ×1.75 price: kept up with the waves they hold well, but they are no longer a free wall (at ×1.9 a hatch
// reinforced a dozen times plus a few mechanics never fell).
export const hatchHp = (lvl, research = {}, perks = {}, save = null) => Math.round(500 * Math.pow(1.6, lvl - 1) * Math.pow(1.1, research.blindaje || 0) * legacyK('casco', perks.casco || 0) * powK(save, 'hatchHp'));
// No absolute ceiling: how far hatches can be reinforced grows with the wave and with Ingeniería (like turrets and robots).
// A hatch under attack tires: blows ×1 at first, ×5 after 30 s of siege in the same wave, ×17 after a minute, ×65 after two.
export const hatchFatigue = (secs = 0) => 1 + (Math.max(0, secs) / 15) ** 2;
export const hatchMax = save => 20 + Math.floor((save?.wave || 0) / 5) + 2 * (save?.research?.ingenieria || 0);
export const hatchInvested = lvl => { let t = 0; for (let l = 1; l < lvl; l++) t += hatchUpgradeCost(l); return t; };
export const hatchUpgradeCost = lvl => Math.round(120 * Math.pow(1.75, lvl - 1));
export const HOLE_WELD = 40;

// ---------- Los Vítreos ----------
// `from` = first wave; `cost` = share of the wave budget; `weight` = how often it is picked.
export const ENEMIES = Object.freeze({
  moth: { name: 'Polilla de vacío', hp: 14, speed: 3.3, dmg: 5, rate: 1.2, range: 0.75, radius: 0.3, air: true, scrap: 3, hunts: 8, cost: 1, from: 1, weight: 6,
    text: 'Le atrae la luz. Llegan en nubes y van directas a ti, a tus focos o a las bengalas.' },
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
  hunter: { name: 'Cazarrobots', hp: 85, speed: 4.4, dmg: 26, rate: 1.4, range: 0.85, radius: 0.36, scrap: 12, shard: 0.2, robothunter: true, cost: 6, from: 14, weight: 1.5,
    text: 'Huele el aceite: va directo a por tus robots y los marines aliados, y les hace el triple de daño.' },
  sapper: { name: 'Zapador', hp: 140, speed: 2.4, dmg: 70, rate: 1, range: 0.8, radius: 0.4, scrap: 14, shard: 0.25, sapper: true, bloat: true, cost: 7, from: 18, weight: 1.3,
    text: 'Corre hacia tus torretas con una carga de cristal y revienta pegado a ellas. Tumba torretas enteras.' },
  lancer: { name: 'Lancero', hp: 110, speed: 1.7, dmg: 20, rate: 0.55, range: 8.5, radius: 0.42, scrap: 16, shard: 0.3, lancer: true, cost: 8, from: 22, weight: 1.2,
    text: 'Dispara espinas desde más lejos de lo que alcanzan tus torretas básicas. Ve a por él o sube el alcance.' },
  pirate: { name: 'Pirata', hp: 380, speed: 2.8, dmg: 26, rate: 1.1, range: 6, radius: 0.34, human: true, faction: 'pirates', gunner: true, scrap: 40, shard: 1, cost: 0, from: 150, weight: 0,
    text: 'Saqueadores con rifles. Entran por un boquete y disparan a todo: a ti, a tus robots y a tus torretas.' },
  raider: { name: 'Saqueador', hp: 1100, speed: 2.3, dmg: 70, rate: 0.8, range: 1.1, radius: 0.4, human: true, faction: 'pirates', breaker: true, armor: 0.3, scrap: 70, shard: 2, cost: 0, from: 150, weight: 0,
    text: 'Un pirata con armadura y una sierra. Desmonta torretas a golpes.' },
  captain: { name: 'Capitán pirata', hp: 6000, speed: 1.6, dmg: 45, rate: 1.4, range: 7, radius: 0.5, human: true, faction: 'pirates', gunner: true, volley: true, armor: 0.3, scrap: 600, shard: 15, cost: 0, from: 150, weight: 0,
    text: 'Dirige el abordaje. Dispara ráfagas en abanico y no se rinde.' },
  zealot: { name: 'Fanático', hp: 240, speed: 4, dmg: 220, rate: 1, range: 0.8, radius: 0.34, human: true, faction: 'church', sapper: true, bloat: true, scrap: 40, shard: 1, cost: 0, from: 300, weight: 0,
    text: 'Un creyente de la Iglesia del Cristal cargado de explosivos. Corre a por tus torretas y se inmola.' },
  acolyte: { name: 'Acólito', hp: 650, speed: 2, dmg: 22, rate: 0.8, range: 5.5, radius: 0.36, human: true, faction: 'church', gunner: true, singer: true, converts: true, scrap: 60, shard: 2, cost: 0, from: 300, weight: 0,
    text: 'Canta al cristal: cura a los suyos y a los Vítreos cercanos, y con su sermón convierte a tus robots unos segundos para que ataquen tus torretas. Mátalo primero.' },
  inquisitor: { name: 'Inquisidor', hp: 9000, speed: 1.4, dmg: 160, rate: 0.6, range: 1.4, radius: 0.55, human: true, faction: 'church', breaker: true, slam: true, armor: 0.45, noslow: true, excommunicates: true, scrap: 900, shard: 25, cost: 0, from: 300, weight: 0,
    text: 'El brazo armado de la Iglesia. Blindado, golpea el suelo y te excomulga: durante unos segundos tus controles van al revés.' },
  frigate: { name: 'Fragata enemiga', hp: 2500, speed: 0, dmg: 0, rate: 0, range: 0, radius: 1.1, air: true, static: true, frigate: true, scrap: 200, shard: 6, cost: 0, from: 1, weight: 0,
    text: 'Una fragata que manda otro jugador. Derríbala antes de que suelte la carga.' },
  sentry: { name: 'Robot torreta', hp: 600, speed: 0, dmg: 30, rate: 1.4, range: 7, radius: 0.45, static: true, sentry: true, scrap: 50, shard: 1, cost: 0, from: 1, weight: 0,
    text: 'Una torreta que ha desplegado la fragata de otro jugador. Dispara a todo lo tuyo.' },
  stormcaller: { name: 'Invocatormentas', hp: 1100, speed: 1.4, dmg: 30, rate: 0.4, range: 9, radius: 0.5, air: true, disruptor: true, scrap: 50, shard: 1.5, cost: 18, from: 450, weight: 0.7,
    text: 'Flota lejos y lanza rayos que apagan torretas en área. Ve a por él.' },
  leech: { name: 'Sanguijuela del núcleo', hp: 1800, speed: 2.2, dmg: 70, rate: 1, range: 1, radius: 0.5, corerunner: true, armor: 0.3, scrap: 70, shard: 2, cost: 30, from: 500, weight: 0.6,
    text: 'Blindada y sin prisa: solo quiere pegarse al reactor y chuparlo.' },
  carapace: { name: 'Caparazón errante', hp: 3500, speed: 0.9, dmg: 90, rate: 0.6, range: 1.3, radius: 0.75, breaker: true, armor: 0.6, noslow: true, scrap: 120, shard: 3, cost: 58, from: 550, weight: 0.5,
    text: 'Casi todo rebota en su concha. Hace falta mucho daño de golpe.' },
  swarmqueen: { name: 'Reina del enjambre', hp: 2500, speed: 1.2, dmg: 40, rate: 0.6, range: 1.2, radius: 0.65, air: true, spawns: 'swarmer', scrap: 100, shard: 3, cost: 42, from: 600, weight: 0.5,
    text: 'No es un jefe, pero suelta enjambrillos sin parar mientras viva.' },
  voidling: { name: 'Ser del vacío', hp: 1500, speed: 3, dmg: 110, rate: 1, range: 0.9, radius: 0.45, air: true, ghost: true, blink: true, corerunner: true, scrap: 70, shard: 2, cost: 25, from: 650, weight: 0.6,
    text: 'Salta a través de todo directo al reactor.' },
  siren: { name: 'Sirena de cristal', hp: 2200, speed: 1.6, dmg: 35, rate: 0.7, range: 6, radius: 0.5, gunner: true, singer: true, converts: true, scrap: 90, shard: 3, cost: 37, from: 700, weight: 0.5,
    text: 'Su canto cura a los Vítreos y pone a tus robots en tu contra.' },
  ram: { name: 'Ariete', hp: 5000, speed: 1.1, dmg: 160, rate: 0.6, range: 1.4, radius: 0.7, breaker: true, charge: true, armor: 0.3, noslow: true, scrap: 160, shard: 4, cost: 83, from: 750, weight: 0.45,
    text: 'Embiste en línea recta y se lleva por delante barricadas y torretas.' },
  necro: { name: 'Nigromante', hp: 3500, speed: 1.3, dmg: 50, rate: 0.6, range: 1.2, radius: 0.55, air: true, ghost: true, spawns: 'wraith', singer: true, scrap: 130, shard: 4, cost: 58, from: 800, weight: 0.45,
    text: 'Levanta espectros y cura a los que tiene cerca.' },
  prism: { name: 'Prisma', hp: 2800, speed: 1.8, dmg: 60, rate: 0.8, range: 1, radius: 0.5, air: true, ghost: true, mirror: true, scrap: 110, shard: 3, cost: 47, from: 900, weight: 0.5,
    text: 'Un espejo volador: devuelve la mitad del daño de torretas y robots.' },
  abyssal: { name: 'Abisal', hp: 9000, speed: 1.1, dmg: 220, rate: 0.6, range: 1.6, radius: 0.85, breaker: true, shredder: true, slam: true, armor: 0.45, noslow: true, scrap: 300, shard: 8, cost: 150, from: 1000, weight: 0.4,
    text: 'Lo que sube del fondo del cristal. Tritura todo lo que es tuyo.' },
  // After 1000: one new creature every hundred waves, each one asking for a different answer.
  tidecaller: { name: 'Llamamareas', hp: 7000, speed: 1, dmg: 90, rate: 0.6, range: 1.4, radius: 0.7, air: true, ghost: true, pull: true, spawns: 'wraith', scrap: 260, shard: 7, cost: 120, from: 1100, weight: 0.35,
    text: 'Tira de ti y de tus robots hacia la marea de cristal, y suelta espectros.' },
  frostgiant: { name: 'Gigante de escarcha', hp: 16000, speed: 0.8, dmg: 260, rate: 0.5, range: 1.8, radius: 1, breaker: true, freezer: true, slam: true, armor: 0.5, noslow: true, scrap: 420, shard: 10, cost: 210, from: 1200, weight: 0.3,
    text: 'Congela las torretas que tiene cerca y revienta el suelo a su paso.' },
  shardstorm: { name: 'Tormenta de esquirlas', hp: 6000, speed: 1.6, dmg: 80, rate: 0.8, range: 6, radius: 0.6, air: true, ghost: true, volley: true, emp: true, scrap: 240, shard: 7, cost: 110, from: 1300, weight: 0.4,
    text: 'Una nube de cristal que dispara ráfagas y apaga las torretas con pulsos.' },
  lightmaw: { name: 'Devoraluz', hp: 8000, speed: 1.5, dmg: 300, rate: 0.6, range: 1.2, radius: 0.7, stalker: true, lighteater: true, corerunner: true, scrap: 300, shard: 8, cost: 130, from: 1400, weight: 0.35,
    text: 'Invisible hasta que está cerca. Se come los focos y va derecho al reactor.' },
  voidsinger: { name: 'Cantor del vacío', hp: 9000, speed: 1.2, dmg: 70, rate: 0.6, range: 1.2, radius: 0.65, air: true, ghost: true, singer: true, blink: true, scrap: 320, shard: 8, cost: 140, from: 1600, weight: 0.35,
    text: 'Salta de sombra en sombra y cura a todo lo que tiene alrededor. Hay que cazarlo.' },
  bulwark: { name: 'Baluarte', hp: 30000, speed: 0.9, dmg: 280, rate: 0.5, range: 1.6, radius: 1.1, breaker: true, charge: true, mirror: true, armor: 0.55, noslow: true, scrap: 700, shard: 14, cost: 300, from: 1700, weight: 0.25,
    text: 'Un muro que embiste y devuelve la mitad del daño de torretas y robots. Mejor con tu rifle o con habilidades.' },
  hivelord: { name: 'Señor de la colmena', hp: 14000, speed: 0.9, dmg: 90, rate: 0.6, range: 1.4, radius: 0.9, air: true, spawns: ['swarmer', 'devourer'], grows: true, scrap: 480, shard: 11, cost: 220, from: 1800, weight: 0.3,
    text: 'Suelta enjambres y devoradores de núcleos, y crece con lo que come.' },
  heretic: { name: 'Hereje', hp: 11000, speed: 1.4, dmg: 120, rate: 0.7, range: 1.2, radius: 0.6, air: true, ghost: true, blink: true, converts: true, scrap: 420, shard: 10, cost: 190, from: 1900, weight: 0.3,
    text: 'Un Vítreo que aprendió los sermones de la Iglesia: pone tus robots en tu contra.' },
  hydrahead: { name: 'Cabeza de la Hidra', hp: 20000, speed: 1.2, dmg: 120, rate: 1, range: 7, radius: 0.7, gunner: true, scrap: 400, shard: 8, cost: 0, from: 600, weight: 0,
    text: 'Le sale a la Hidra cada pocos segundos. Escupe cristal desde lejos.' },
  swarmer: { name: 'Enjambrillo', hp: 22, speed: 4.6, dmg: 9, rate: 1.6, range: 0.6, radius: 0.22, air: true, scrap: 3, hunts: 7, cost: 1, from: 40, weight: 4,
    text: 'Diminutos y rapidísimos. Llegan a cientos y se te tiran encima.' },
  brute: { name: 'Bruto', hp: 700, speed: 1.0, dmg: 55, rate: 0.6, range: 1.1, radius: 0.6, scrap: 30, shard: 1, breaker: true, armor: 0.3, cost: 14, from: 55, weight: 1.1,
    text: 'Una mole acorazada que tira barricadas y torretas a puñetazos.' },
  spitter: { name: 'Escupidor ácido', hp: 140, speed: 1.9, dmg: 26, rate: 0.6, range: 6.5, radius: 0.4, scrap: 16, shard: 0.3, lancer: true, cost: 8, from: 65, weight: 1.2,
    text: 'Escupe ácido a torretas y robots desde media distancia.' },
  shade: { name: 'Sombra', hp: 260, speed: 3.6, dmg: 45, rate: 1, range: 0.9, radius: 0.36, air: true, ghost: true, stalker: true, hunts: 99, scrap: 24, shard: 0.6, cost: 10, from: 90, weight: 1,
    text: 'Invisible hasta que la tienes encima. Viene a por ti y pega fuerte.' },
  bomber: { name: 'Bombardero', hp: 200, speed: 3.2, dmg: 160, rate: 1, range: 0.8, radius: 0.42, air: true, sapper: true, bloat: true, scrap: 22, shard: 0.5, cost: 10, from: 110, weight: 1,
    text: 'Vuela por encima de todo hasta una torreta y se estrella contra ella.' },
  warden: { name: 'Guardián de cristal', hp: 1100, speed: 0.9, dmg: 40, rate: 0.6, range: 1.1, radius: 0.6, singer: true, armor: 0.35, scrap: 50, shard: 2, cost: 18, from: 180, weight: 0.7,
    text: 'Cura a todos los Vítreos que tiene cerca. Mátalo primero.' },
  colossling: { name: 'Coloso menor', hp: 5000, speed: 0.7, dmg: 120, rate: 0.5, range: 1.6, radius: 0.9, breaker: true, slam: true, armor: 0.35, noslow: true, scrap: 150, shard: 5, cost: 45, from: 300, weight: 0.4,
    text: 'Un coloso joven. Aún no es un jefe, pero llega en manada.' },
  phantom: { name: 'Fantasma', hp: 900, speed: 2.6, dmg: 70, rate: 0.9, range: 1, radius: 0.45, air: true, ghost: true, blink: true, scrap: 45, shard: 1.5, cost: 16, from: 400, weight: 0.8,
    text: 'Aparece y desaparece. Las compuertas y las barricadas no existen para él.' },
  parasite: { name: 'Parásito', hp: 160, speed: 4.8, dmg: 22, rate: 2, range: 0.7, radius: 0.3, scrap: 16, shard: 0.3, robothunter: true, latch: true, cost: 7, from: 60, weight: 1.2,
    text: 'Se engancha a un robot o a un marine y le chupa la vida sin soltarse. Ráscatelo con tu rifle.' },
  disruptor: { name: 'Disruptor', hp: 220, speed: 1.6, dmg: 14, rate: 0.35, range: 8, radius: 0.45, scrap: 22, shard: 0.5, disruptor: true, cost: 10, from: 80, weight: 1,
    text: 'Desde lejos lanza pulsos que apagan todas las torretas de una zona durante unos segundos.' },
  devourer: { name: 'Devorador de núcleos', hp: 300, speed: 3.4, dmg: 90, rate: 1, range: 0.9, radius: 0.45, air: true, ghost: true, scrap: 30, shard: 1, corerunner: true, cost: 12, from: 120, weight: 0.9,
    text: 'No se para por nada: atraviesa compuertas y va directo al reactor, donde hace un daño brutal.' },
  mirror: { name: 'Espejo', hp: 420, speed: 1.5, dmg: 30, rate: 0.7, range: 1, radius: 0.5, scrap: 34, shard: 1, mirror: true, cost: 13, from: 150, weight: 0.9,
    text: 'Devuelve la mitad del daño de torretas y robots a quien le dispara. Mejor acabarlo con tu rifle o en área.' },
  scavenger: { name: 'Carroñero', hp: 300, speed: 3.6, dmg: 60, rate: 1.3, range: 0.9, radius: 0.42, scrap: 16, shard: 0.4, mechhunter: true, ghost: true, armor: 0.1, cost: 7, from: 120, weight: 1.1,
    text: 'Huele el aceite de los mecánicos y va directo a por ellos (y a por las torres de reparación): triple daño contra los que reparan. Atraviesa las compuertas.' },
  jammer: { name: 'Interferidor', hp: 1600, speed: 1.2, dmg: 20, rate: 0.5, range: 1, radius: 0.55, air: true, jammer: true, scrap: 26, shard: 1, armor: 0.2, cost: 12, from: 170, weight: 0.55,
    text: 'Emite una interferencia: mientras siga vivo, los mecánicos no arreglan nada a menos de 6 casillas de él. Las torres de reparación están blindadas y siguen funcionando.' },
  saboteur: { name: 'Saboteador', hp: 900, speed: 2.9, dmg: 160, rate: 1, range: 1, radius: 0.45, scrap: 50, shard: 2, saboteur: true, ghost: true, armor: 0.2, cost: 24, from: 115, weight: 0.6,
    text: 'Se cuela por los conductos y va a por tus máquinas: el purificador de oxígeno, la mina, la prensa y la pista. Deja torretas cerca de ellas.' },
  shredder: { name: 'Desguazador', hp: 1400, speed: 1.3, dmg: 80, rate: 0.7, range: 1.2, radius: 0.6, scrap: 60, shard: 2, breaker: true, shredder: true, armor: 0.4, cost: 22, from: 250, weight: 0.7,
    text: 'Una trituradora blindada: hace el triple de daño a torretas y robots y casi nada la frena.' },
  webber: { name: 'Tejedor', hp: 75, speed: 1.8, dmg: 6, rate: 0.5, range: 4.5, radius: 0.4, scrap: 12, shard: 0.2, webber: true, cost: 7, from: 16, weight: 1.1,
    text: 'Se queda a distancia y escupe telarañas que dejan inútiles torretas y robots.' },
  wasp: { name: 'Aguijón', hp: 30, speed: 5, dmg: 45, rate: 1, range: 0.7, radius: 0.28, air: true, bloat: true, scrap: 8, cost: 3, from: 35, weight: 2.2,
    text: 'Un dardo de cristal que se lanza contra torretas y robots y revienta al tocarlos.' },
  wraith: { name: 'Espectro', hp: 160, speed: 2.2, dmg: 30, rate: 0.8, range: 0.9, radius: 0.4, air: true, ghost: true, blink: true, scrap: 18, shard: 0.3, cost: 9, from: 75, weight: 1.1,
    text: 'Parpadea: desaparece y reaparece unos metros más adelante. Las compuertas no le paran.' },
  juggernaut: { name: 'Acorazado', hp: 900, speed: 0.75, dmg: 60, rate: 0.5, range: 1.2, radius: 0.65, scrap: 40, shard: 2, breaker: true, armor: 0.5, noslow: true, cost: 25, from: 120, weight: 0.7,
    text: 'Un escarabajo blindado. Ignora el frío y se come la mitad del daño.' },
  // Pieces of the milestone encounters (SETPIECES): never in a normal wave.
  sp_egg: { name: 'Huevo de la colmena', hp: 900, speed: 0, dmg: 0, rate: 0, range: 0, radius: 0.55, static: true, spRole: 'egg', scrap: 30, shard: 1, cost: 0, from: 0, weight: 0,
    text: 'Late y crece. Si no lo rompes a tiempo, eclosiona y suelta un enjambre entero.' },
  sp_pylon: { name: 'Pilar de cristal', hp: 1400, speed: 0, dmg: 0, rate: 0, range: 0, radius: 0.6, static: true, spRole: 'pylon', scrap: 40, shard: 2, cost: 0, from: 0, weight: 0,
    text: 'Mientras quede uno en pie, el jefe es invulnerable. Están repartidos por la estación: hay que ir a por ellos.' },
  sp_cocoon: { name: 'Capullo de seda', hp: 900, speed: 0, dmg: 0, rate: 0, range: 0, radius: 0.6, static: true, spRole: 'cocoon', scrap: 30, shard: 1, cost: 0, from: 0, weight: 0,
    text: 'Envuelve una de tus torretas. Rómpelo antes de que reviente en crías y la torreta vuelve a disparar.' },
  sp_heir: { name: 'Vientre de la Madre', hp: 5000, speed: 0, dmg: 0, rate: 0, range: 0, radius: 1.5, static: true, spRole: 'heir', scrap: 200, shard: 6, cost: 0, from: 0, weight: 0,
    text: 'Se lo ha arrancado para correr más. Dentro late la heredera: rómpelo antes de que nazca.' },
  sp_tentacle: { name: 'Tentáculo del abismo', hp: 5000, speed: 0, dmg: 0, rate: 0, range: 0, radius: 0.8, static: true, spRole: 'tentacle', scrap: 200, shard: 6, cost: 0, from: 0, weight: 0,
    text: 'Sale del suelo, azota y hunde torretas. Mientras quede uno en pie, el ojo del Guardián sigue cerrado.' },
  sp_draft: { name: 'Cañón dibujado', hp: 1400, speed: 0, dmg: 40, rate: 0.5, range: 9, radius: 0.7, static: true, spRole: 'piece', scrap: 30, shard: 1, cost: 0, from: 0, weight: 0,
    text: 'Lo dibujó la Arquitecta y ahora es de verdad: dispara a la torreta que tenga más cerca hasta que lo rompes.' },
  sp_crystal: { name: 'Cristal maligno', hp: 1100, speed: 0, dmg: 40, rate: 0.5, range: 2.4, radius: 0.55, static: true, spRole: 'crystal', scrap: 30, shard: 1, cost: 0, from: 0, weight: 0,
    text: 'Brota del suelo y va pudriendo todo lo que tiene alrededor hasta que lo rompes.' },
  // ---- From 200 to 1000: a new creature every few dozen waves (December 2026). Models in models.js (beastSpec). ----
  kamikaze: { name: 'Kamikaze de cristal', hp: 260, speed: 3.8, dmg: 220, rate: 1, range: 0.9, radius: 0.4, air: true, bloat: true, sapper: true, scrap: 14, shard: 0.3, cost: 6, from: 210, weight: 1,
    text: 'Vuela directo a tus torretas y revienta contra ellas. Mátalo antes de que llegue.' },
  quartz: { name: 'Tortuga de cuarzo', hp: 9000, speed: 0.6, dmg: 140, rate: 0.5, range: 1.3, radius: 0.85, armor: 0.55, noslow: true, slam: true, breaker: true, scrap: 160, shard: 5, cost: 48, from: 230, weight: 0.4,
    text: 'Un caparazón casi impenetrable. Lenta, pero lo que pisa se rompe: daño concentrado (raíl, láser, tiradores).' },
  mimic: { name: 'Mimético', hp: 700, speed: 2.4, dmg: 90, rate: 1, range: 0.9, radius: 0.45, stalker: true, blink: true, scrap: 28, shard: 1, cost: 12, from: 260, weight: 0.7,
    text: 'Invisible y salta de un sitio a otro. Solo lo ves con luz, y nunca está donde lo esperas.' },
  splitter: { name: 'Escindido', hp: 1800, speed: 1.3, dmg: 70, rate: 0.8, range: 1, radius: 0.6, splits: 'swarmer', scrap: 40, shard: 1, cost: 16, from: 280, weight: 0.8,
    text: 'Al morir se parte en un puñado de crías. Daño en área para limpiar lo que deja.' },
  harpooner: { name: 'Arponero', hp: 1200, speed: 1.4, dmg: 60, rate: 0.6, range: 7, radius: 0.5, lancer: true, pull: true, scrap: 36, shard: 1, cost: 15, from: 320, weight: 0.6,
    text: 'Te lanza un arpón desde lejos y te arrastra hacia la horda. No te quedes a su alcance.' },
  shieldbearer: { name: 'Escudero', hp: 2600, speed: 1.1, dmg: 50, rate: 0.7, range: 1.1, radius: 0.65, shieldaura: true, armor: 0.3, scrap: 60, shard: 2, cost: 22, from: 340, weight: 0.5,
    text: 'Proyecta un escudo: los Vítreos a su alrededor reciben la mitad de daño. Mátalo el primero.' },
  voidhopper: { name: 'Saltavacío', hp: 900, speed: 3.4, dmg: 160, rate: 1, range: 0.9, radius: 0.45, blink: true, corerunner: true, ghost: true, scrap: 30, shard: 1, cost: 14, from: 380, weight: 0.6,
    text: 'Salta a través del vacío directo al reactor. Necesitas fuego cerca del núcleo.' },
  frostwing: { name: 'Ala gélida', hp: 1400, speed: 2.2, dmg: 60, rate: 0.7, range: 1, radius: 0.55, air: true, freezer: true, scrap: 40, shard: 1, cost: 18, from: 420, weight: 0.5,
    text: 'Vuela sobre tus torretas y las deja congeladas un rato.' },
  crystaltitan: { name: 'Titán de cristal', hp: 22000, speed: 0.55, dmg: 260, rate: 0.45, range: 1.8, radius: 1.05, armor: 0.4, slam: true, spawns: 'swarmer', noslow: true, breaker: true, scrap: 400, shard: 12, cost: 90, from: 460, weight: 0.25,
    text: 'Un gigante que va soltando crías mientras camina. Lento, enorme y muy duro.' },
  blacksiren: { name: 'Sirena negra', hp: 1600, speed: 1.5, dmg: 50, rate: 0.6, range: 1, radius: 0.5, air: true, singer: true, converts: true, scrap: 45, shard: 2, cost: 20, from: 520, weight: 0.45,
    text: 'Su canto cura a los suyos y pone a tus robots de su parte.' },
  hullworm: { name: 'Gusano de casco', hp: 6000, speed: 2.2, dmg: 200, rate: 0.8, range: 1.2, radius: 0.7, drill: true, charge: true, shredder: true, breaker: true, scrap: 140, shard: 4, cost: 40, from: 560, weight: 0.35,
    text: 'Taladra el casco y embiste en línea recta destrozando todo lo que pilla.' },
  lesserhydra: { name: 'Hidra menor', hp: 4500, speed: 1, dmg: 110, rate: 0.7, range: 1.3, radius: 0.75, splits: 'hydrahead', slam: true, scrap: 110, shard: 3, cost: 36, from: 620, weight: 0.35,
    text: 'Cuando cae, le salen cabezas que siguen peleando.' },
  plasmaghost: { name: 'Espectro de plasma', hp: 1300, speed: 2.8, dmg: 120, rate: 0.9, range: 0.9, radius: 0.45, air: true, ghost: true, blink: true, bloat: true, scrap: 36, shard: 1, cost: 16, from: 680, weight: 0.5,
    text: 'Atraviesa paredes, salta y revienta en una bola de plasma.' },
  voidcolossus: { name: 'Coloso del vacío', hp: 26000, speed: 0.6, dmg: 300, rate: 0.45, range: 1.8, radius: 1.1, pull: true, slam: true, armor: 0.45, noslow: true, breaker: true, scrap: 450, shard: 14, cost: 95, from: 740, weight: 0.22,
    text: 'Tira de todo hacia él y lo aplasta. Mantén las distancias y concentra el fuego.' },
  crystalangel: { name: 'Ángel de cristal', hp: 2400, speed: 2, dmg: 70, rate: 0.7, range: 1, radius: 0.55, air: true, singer: true, mirror: true, shieldaura: true, scrap: 60, shard: 2, cost: 24, from: 800, weight: 0.4,
    text: 'Protege y cura a los suyos y devuelve parte del daño. Rifle y robots, no solo torretas.' },
  starcaller: { name: 'Llamaestrellas', hp: 3600, speed: 1.2, dmg: 80, rate: 0.6, range: 1.2, radius: 0.6, air: true, meteorcall: true, scrap: 90, shard: 3, cost: 32, from: 860, weight: 0.3,
    text: 'Hace caer meteoritos sobre tu defensa mientras siga vivo.' },
  nullmaw: { name: 'Fauces nulas', hp: 5200, speed: 1.6, dmg: 180, rate: 0.8, range: 1.2, radius: 0.7, lighteater: true, corerunner: true, blackout: true, scrap: 130, shard: 4, cost: 42, from: 920, weight: 0.3,
    text: 'Apaga la luz a su paso y va a por el reactor. La estación entera se queda a oscuras cuando llega.' },
  anomaly: { name: 'Anomalía', hp: 3000, speed: 1.8, dmg: 120, rate: 0.8, range: 1, radius: 0.6, anomaly: true, scrap: 80, shard: 3, cost: 30, from: 980, weight: 0.35,
    text: 'Cada una es distinta: al aparecer toma tres habilidades al azar de otros Vítreos.' },
  nest: { name: 'Nido', hp: 1500, speed: 0, dmg: 0, rate: 0.25, range: 0, radius: 0.8, scrap: 60, shard: 3, static: true, cost: 0, from: 150, weight: 0,
    text: 'Crece dentro de la estación al empezar la oleada y no para de soltar crías hasta que lo destruyes.' },
  crystallizer: { name: 'Cristalizador', hp: 400, speed: 1.1, dmg: 20, rate: 0.6, range: 1, radius: 0.55, scrap: 30, shard: 1, breaker: true, freezer: true, cost: 14, from: 200, weight: 0.9,
    text: 'Encierra en cristal todo lo que tiene cerca: torretas y robots se quedan congelados un rato.' },
  eclipse: { name: 'Devorador de luz', hp: 300, speed: 2.4, dmg: 28, rate: 0.9, range: 0.9, radius: 0.45, air: true, ghost: true, lighteater: true, stalker: true, hunts: 99, scrap: 30, shard: 1, cost: 12, from: 350, weight: 0.9,
    text: 'Apaga los focos que tiene cerca y caza en la oscuridad que deja.' },
  chorister: { name: 'Cantor', hp: 500, speed: 1.2, dmg: 10, rate: 0.5, range: 5, radius: 0.5, scrap: 40, shard: 2, singer: true, cost: 18, from: 600, weight: 0.8,
    text: 'Se queda atrás y canta: cura y acelera a todos los Vítreos que lo oyen. Mátalo primero.' },
  brood: { name: 'Cría', hp: 8, speed: 3.9, dmg: 3, rate: 1.2, range: 0.6, radius: 0.2, air: true, scrap: 1, hunts: 10, text: 'Salen de los huevos de la Tejedora y de los nidos.' },
  weaver: { name: 'La Tejedora', hp: 1400, speed: 0.95, dmg: 30, rate: 0.7, range: 1.6, radius: 0.9, scrap: 120, shard: 6, breaker: true, boss: true, from: 5, spawns: 'brood',
    text: 'Una reina de patas de cristal. Pone huevos mientras avanza.' },
  herald: { name: 'El Heraldo', hp: 2200, speed: 0.65, dmg: 40, rate: 0.6, range: 1.8, radius: 1.1, air: true, ghost: true, scrap: 250, shard: 10, boss: true, from: 10, volley: true,
    text: 'Lo que canta en el cristal. Dispara orbes y llama a los rodadores.' },
  colossus: { name: 'El Coloso', hp: 2600, speed: 0.55, dmg: 70, rate: 0.5, range: 2, radius: 1.3, scrap: 400, shard: 15, breaker: true, boss: true, armor: 0.4, noslow: true, from: 15, slam: true,
    text: 'Un cangrejo de cristal del tamaño de un módulo. Aplasta todo a su alrededor y aguanta muchísimo.' },
  mother: { name: 'Matrona del enjambre', hp: 9000, speed: 0.5, dmg: 40, rate: 0.5, range: 1.8, radius: 1.3, air: true, ghost: true, scrap: 700, shard: 25, boss: true, from: 100, spawns: 'wasp',
    text: 'Una colmena viva que vuela. Escupe aguijones sin parar.' },
  // The solo boss (SOLO, soloBossFor): alone in its wave, it walks straight to the reactor, flinging and blowing up what is round
  // it. Fast; only chill stops it (each slowing hit adds chill, `soloSpeedK`): Escarcha swarms and arc coils, as many as you can.
  pilgrim: { name: 'El Peregrino', hp: 30000, speed: 2.1, dmg: 300, rate: 0.6, range: 2.4, radius: 1.5, scrap: 0, shard: 0, boss: true, solo: true, breaker: true, from: 280, weight: 0,
    text: 'Viene solo, en línea recta hacia el reactor, y aparta y revienta todo lo que tiene alrededor. Es rápido: frénalo con todo (enjambres con Escarcha, bobinas de arco) o llegará al corazón.' },
  // Milestone bosses with a body of their own (control/deriva/bosses.js). Never in a normal wave.
  worldeater: { name: 'El Tragamundos', hp: 26000, speed: 0, dmg: 150, rate: 0.5, range: 3, radius: 2.3, scrap: 1800, shard: 45, boss: true, noslow: true, armor: 0.25, eater: true, from: 240, weight: 0,
    text: 'No entra en la estación: se la come. Se agarra al casco por fuera de una zona y la arranca a mordiscos, con todo lo que hayas construido encima.' },
  // The other milestone bosses with a body of their own (deriva/titans.js): the numbers are those of the creature each was built on.
  kingcolossus: { name: 'El Coloso Rey', hp: 2600, speed: 0.55, dmg: 70, rate: 0.5, range: 2, scrap: 400, shard: 15, breaker: true, boss: true, armor: 0.4, noslow: true, slam: true, radius: 1.4, from: 50, weight: 0,
    text: 'Una montaña con corona. Lanza sus propios puños, se clavan donde más tienes y vuelven a él arrastrando lo que pillan.' },
  garraking: { name: 'Capitán Garra', hp: 6000, speed: 1.6, dmg: 45, rate: 1.4, range: 7, human: true, faction: 'pirates', gunner: true, volley: true, armor: 0.3, scrap: 600, shard: 15, boss: true, noslow: true, radius: 0.95, from: 150, weight: 0,
    text: 'El capitán ha vuelto dentro de una armadura de desguace: garfio, sable y cañón al hombro. Y su nave dispara desde fuera.' },
  tyrantking: { name: 'El Tirano', hp: 30000, speed: 0.6, dmg: 150, rate: 0.5, range: 2.2, scrap: 2500, shard: 60, breaker: true, boss: true, armor: 0.5, noslow: true, slam: true, spawns: ['hunter', 'sapper'], radius: 1.6, from: 200, weight: 0,
    text: 'Medio lagarto, medio taladro. Nada por debajo del suelo y abre socavones bajo tus torretas: hazle daño y lo dejará.' },
  hivemother: { name: 'La Colmena Madre', hp: 2500, speed: 1.2, dmg: 40, rate: 0.6, range: 1.2, air: true, spawns: 'swarmer', scrap: 100, shard: 3, boss: true, noslow: true, radius: 1.5, from: 550, weight: 0,
    text: 'Una colmena que vuela con su reina cosida delante. Suelta nubes de langostas que van de torreta en torreta: acércate y tu rifle las dispersa.' },
  hydraqueen: { name: 'La Hidra', hp: 400000, speed: 0.5, dmg: 250, rate: 0.5, range: 2.4, breaker: true, boss: true, armor: 0.35, noslow: true, slam: true, spawns: 'hydrahead', scrap: 30000, shard: 500, radius: 1.9, from: 600, weight: 0,
    text: 'Tres cabezas al llegar, siete antes de morir. Cada una elige algo tuyo y lo muerde.' },
  firstborn: { name: 'El Ser Primigenio', hp: 1500, speed: 3, dmg: 110, rate: 1, range: 0.9, air: true, ghost: true, blink: true, corerunner: true, scrap: 70, shard: 2, boss: true, noslow: true, radius: 1.3, from: 650, weight: 0,
    text: 'Estaba aquí antes de que hubiera un aquí. Borra franjas enteras de la estación: lo de dentro deja de existir unos segundos.' },
  choirmaster: { name: 'El Coro', hp: 45000, speed: 0.45, dmg: 60, rate: 0.5, range: 2, air: true, ghost: true, scrap: 3000, shard: 80, boss: true, singer: true, volley: true, noslow: true, radius: 1.5, from: 700, weight: 0,
    text: 'Tres voces en una sola túnica y un órgano a la espalda. Su himno golpea por anillos, al compás: muévete con la música.' },
  greatram: { name: 'El Gran Ariete', hp: 5000, speed: 1.1, dmg: 160, rate: 0.6, range: 1.4, breaker: true, charge: true, armor: 0.3, noslow: true, scrap: 160, shard: 4, boss: true, radius: 1.6, from: 750, weight: 0,
    text: 'Una bestia criada para abrir puertas, con motores en las ancas. Nunca viene sola: la manada entera cruza la estación.' },
  gravelord: { name: 'El Nigromante', hp: 3500, speed: 1.3, dmg: 50, rate: 0.6, range: 1.2, air: true, ghost: true, spawns: 'wraith', singer: true, scrap: 130, shard: 4, boss: true, noslow: true, radius: 1.1, from: 800, weight: 0,
    text: 'Lleva un ataúd a la espalda y no está vacío. Siega en redondo, y lo roto que tiene cerca se levanta de su lado.' },
  skyherald: { name: 'El Heraldo de las Estrellas', hp: 2200, speed: 0.65, dmg: 40, rate: 0.6, range: 1.8, air: true, ghost: true, scrap: 250, shard: 10, boss: true, volley: true, noslow: true, radius: 1.3, from: 850, weight: 0,
    text: 'Seis alas, ninguna cara. Clava estrellas en el suelo, las une con líneas y las enciende a la vez.' },
  greatmaw: { name: 'Las Fauces Estelares', hp: 900000, speed: 0.45, dmg: 300, rate: 0.5, range: 2.6, air: true, ghost: true, boss: true, armor: 0.3, pull: true, volley: true, blackout: true, scrap: 60000, shard: 900, noslow: true, radius: 2, from: 900, weight: 0,
    text: 'Una boca con otra dentro, y otra más. Aspira lo que tiene delante y la cierra: con cada robot que se traga, se cura.' },
  shatterprism: { name: 'El Prisma Roto', hp: 2800, speed: 1.8, dmg: 60, rate: 0.8, range: 1, air: true, ghost: true, mirror: true, scrap: 110, shard: 3, boss: true, noslow: true, radius: 1.1, from: 950, weight: 0,
    text: 'Luz rota con forma de persona. Dispara en estrella, gira un poco y repite: vive en los huecos.' },
  echoking: { name: 'El Eco', hp: 90000, speed: 0.7, dmg: 120, rate: 0.6, range: 2, air: true, ghost: true, scrap: 6000, shard: 150, boss: true, volley: true, slam: true, spawns: 'wraith', blink: true, noslow: true, radius: 1.5, from: 1000, weight: 0,
    text: 'Todos los que has vencido, mal recordados, en un solo cuerpo. Lanza a la vez golpes de dos de ellos.' },
  stormeye: { name: 'El Ojo de la Tormenta', hp: 90000, speed: 0.8, dmg: 110, rate: 0.6, range: 2.2, air: true, ghost: true, armor: 0.1, radius: 1.6, scrap: 6300, shard: 160, boss: true, noslow: true, from: 1050, weight: 0,
    text: 'Un huracán hecho de trozos de estaciones, con un ojo en medio que te mira. Dentro del ojo no cae nada; fuera, los rayos apagan tus torretas.' },
  archon: { name: 'La Arquitecta', hp: 90000, speed: 0.7, dmg: 105, rate: 0.6, range: 2, air: true, ghost: true, armor: 0.1, radius: 1.3, scrap: 6600, shard: 170, boss: true, noslow: true, from: 1100, weight: 0,
    text: 'Cuatro brazos que no paran de dibujar. Lo que traza en tu suelo se hace real y dispara: bórralo pisándolo antes de que lo termine.' },
  hermit: { name: 'El Ermitaño', hp: 90000, speed: 0.9, dmg: 150, rate: 0.6, range: 2, breaker: true, armor: 0.3, radius: 1.8, scrap: 6900, shard: 180, boss: true, noslow: true, from: 1150, weight: 0,
    text: 'Un cangrejo del tamaño de una sala que vive en un módulo ajeno. Se pone tus mejores torretas a la espalda y te disparan a ti; si le haces daño, las suelta enteras.' },
  greytide: { name: 'La Marea Gris', hp: 90000, speed: 1, dmg: 120, rate: 0.7, range: 2, air: true, ghost: true, radius: 1.7, scrap: 7200, shard: 190, boss: true, noslow: true, from: 1200, weight: 0,
    text: 'No es una criatura: son cientos de cubos que toman la forma que les conviene. Se come tus barricadas y te las tira hechas un bloque.' },
  dealer: { name: 'El Tahúr', hp: 90000, speed: 0.7, dmg: 110, rate: 0.6, range: 2, air: true, ghost: true, blink: true, armor: 0.1, radius: 1.3, scrap: 7500, shard: 200, boss: true, noslow: true, from: 1250, weight: 0,
    text: 'Una túnica sin nadie dentro. Deja caer tres cartas a tu alrededor: ponte en la que quieras y se cumple. Si no eliges, elige él.' },
  cetus: { name: 'Cetus', hp: 90000, speed: 1.1, dmg: 150, rate: 0.5, range: 2.4, air: true, ghost: true, armor: 0.2, radius: 1.9, scrap: 7800, shard: 210, boss: true, noslow: true, from: 1300, weight: 0,
    text: 'Una ballena negra que nada en el vacío. Se mete por debajo de la estación y salta por encima: su sombra te dice dónde va a caer.' },
  vault: { name: 'El Recaudador', hp: 90000, speed: 0.9, dmg: 150, rate: 0.6, range: 2.2, breaker: true, armor: 0.35, radius: 1.8, scrap: 8100, shard: 220, boss: true, noslow: true, from: 1350, weight: 0,
    text: 'Una caja fuerte con patas que viene a cobrar. Abre la puerta y se lleva tu chatarra, pero la guarda dentro: al caer te la devuelve con intereses.' },
  pendulum: { name: 'El Péndulo', hp: 90000, speed: 0, dmg: 160, rate: 0.6, range: 2, air: true, ghost: true, driven: true, armor: 0.2, radius: 1.5, scrap: 8400, shard: 230, boss: true, noslow: true, from: 1400, weight: 0,
    text: 'Una cuchilla que cuelga de ninguna parte y no deja de oscilar. La línea del suelo te dice por dónde va a pasar.' },
  player2: { name: 'El Otro Jugador', hp: 90000, speed: 1.1, dmg: 140, rate: 0.6, range: 2, air: true, ghost: true, armor: 0.1, radius: 1.6, scrap: 8700, shard: 240, boss: true, noslow: true, from: 1450, weight: 0,
    text: 'Una mano enorme con un cursor. Selecciona trozos de tu base y los vende, y coge tus torretas para estamparlas.' },
  lazarus: { name: 'LÁZARO, la primera', hp: 90000, speed: 0.6, dmg: 190, rate: 0.5, range: 2.6, breaker: true, slam: true, armor: 0.3, radius: 2, scrap: 9000, shard: 250, boss: true, noslow: true, from: 1500, weight: 0,
    text: 'La primera estación Lázaro, perdida con toda su gente dentro, que se ha levantado con lo que encontró. Pega con salas enteras y se arregla con tus piezas rotas.' },
  broodqueen: { name: 'La Madre del Enjambre', hp: 14000, speed: 0.7, dmg: 60, rate: 0.6, range: 2.2, radius: 1.6, air: true, ghost: true, scrap: 900, shard: 30, boss: true, noslow: true, armor: 0.15, spawns: 'wasp', from: 100, weight: 0,
    text: 'La reina de todas las alas. Envuelve tus torretas en capullos, se eleva y cae en picado sobre lo que más tengas junto, y cuando se ve perdida se arranca el vientre: ella corre más y lo que dejó atrás está a punto de nacer.' },
  abysseye: { name: 'El Guardián del Abismo', hp: 26000, speed: 0, dmg: 160, rate: 0.5, range: 3, radius: 2.2, scrap: 2600, shard: 70, boss: true, noslow: true, armor: 0.25, rooted: true, from: 500, weight: 0,
    text: 'No entra: sube. Abre un pozo en una de tus zonas, asoma un ojo del tamaño de un hangar y saca un tentáculo en cada una de las demás. Con los tentáculos en pie el ojo está cerrado y casi no recibe daño: córtalos todos y se abre.' },
  nightmaw: { name: 'El Devorador de Luz', hp: 22000, speed: 0.75, dmg: 130, rate: 0.6, range: 2.4, radius: 1.7, air: true, ghost: true, scrap: 2000, shard: 50, boss: true, noslow: true, armor: 0.25, lighteater: true, from: 350, weight: 0,
    text: 'Un pez de las profundidades del vacío con un sol robado en la garganta. Se bebe tus focos y, cuando está lleno, lo suelta todo de golpe.' },
  blacksun: { name: 'El Eclipse', hp: 24000, speed: 0.55, dmg: 140, rate: 0.5, range: 2.6, radius: 1.8, air: true, ghost: true, scrap: 2400, shard: 60, boss: true, noslow: true, armor: 0.25, from: 400, weight: 0,
    text: 'Un sol negro con un ojo dentro. Cuando el ojo se cierra, solo se salva lo que está iluminado.' },
  leviathan: { name: 'El Leviatán', hp: 20000, speed: 0.9, dmg: 120, rate: 0.6, range: 2, radius: 1.3, scrap: 1500, shard: 40, breaker: true, boss: true, armor: 0.3, noslow: true, from: 300, charge: true, slam: true,
    text: 'Una serpiente de cristal que embiste en línea recta y lo arrasa todo a su paso.' },
  choir: { name: 'El Coro', hp: 45000, speed: 0.45, dmg: 60, rate: 0.5, range: 2, radius: 1.4, air: true, ghost: true, scrap: 3000, shard: 80, boss: true, from: 700, singer: true, volley: true,
    text: 'Tres voces de cristal en una. Cura a todo el enjambre mientras te dispara.' },
  tyrant: { name: 'El Tirano', hp: 30000, speed: 0.6, dmg: 150, rate: 0.5, range: 2.2, radius: 1.5, scrap: 2500, shard: 60, breaker: true, boss: true, armor: 0.5, noslow: true, from: 200, slam: true, spawns: ['hunter', 'sapper'],
    text: 'Un rey de cristal blindado. Golpea el suelo y suelta cazarrobots y zapadores sin parar.' },
  architect: { name: 'La Arquitecta', hp: 60000, speed: 0.5, dmg: 90, rate: 0.5, range: 2, radius: 1.4, air: true, ghost: true, scrap: 4500, shard: 100, boss: true, from: 450, meteorcall: true, volley: true, spawns: 'lancer',
    text: 'Llama a los meteoritos: mientras viva, caen sobre tus pasillos uno detrás de otro.' },
  void: { name: 'El Vacío', hp: 250000, speed: 0.6, dmg: 200, rate: 0.6, range: 2.2, radius: 1.6, air: true, ghost: true, scrap: 15000, shard: 300, boss: true, from: 1500, blackout: true, blink: true, spawns: 'devourer', armor: 0.3,
    text: 'Donde pasa se apaga todo: deja a oscuras y sin energía las torretas de alrededor y suelta devoradores de núcleos.' },
  hydra: { name: 'La Hidra', hp: 400000, speed: 0.5, dmg: 250, rate: 0.5, range: 2.4, radius: 1.8, breaker: true, boss: true, armor: 0.35, noslow: true, slam: true, spawns: 'hydrahead', scrap: 30000, shard: 500, from: 600,
    text: 'Le crecen cabezas que escupen desde lejos. Mientras viva, no dejan de salir.' },
  starmaw: { name: 'Las Fauces Estelares', hp: 900000, speed: 0.45, dmg: 300, rate: 0.5, range: 2.6, radius: 2, air: true, ghost: true, boss: true, armor: 0.3, pull: true, volley: true, blackout: true, scrap: 60000, shard: 900, from: 900,
    text: 'Una boca que traga luz: te arrastra a ti y a tus robots hacia ella y apaga todo a su paso.' },
  crystalgod: { name: 'El Dios de Cristal', hp: 4000000, speed: 0.4, dmg: 500, rate: 0.5, range: 3, radius: 2.4, air: true, ghost: true, boss: true, armor: 0.4, noslow: true, summonboss: true, meteorcall: true, blackout: true, volley: true, scrap: 250000, shard: 3000, from: 2000,
    text: 'Lo que adoran los de la Iglesia. Llama a los demás jefes, a los meteoritos y a la oscuridad.' },
  echo: { name: 'El Eco', hp: 90000, speed: 0.7, dmg: 120, rate: 0.6, range: 2, radius: 1.4, air: true, ghost: true, scrap: 6000, shard: 150, boss: true, from: 1000, volley: true, slam: true, spawns: 'wraith', blink: true,
    text: 'Todo lo que has matado, devuelto a la vez. Usa las armas de todos los jefes.' },
  tide: { name: 'La Marea', hp: 150000, speed: 0.55, dmg: 220, rate: 0.5, range: 2.4, radius: 1.8, air: true, ghost: true, boss: true, armor: 0.3, pull: true, slam: true, volley: true, spawns: 'tidecaller', scrap: 20000, shard: 400, from: 1250,
    text: 'Un océano de cristal con forma. Te arrastra, golpea el suelo y trae llamamareas.' },
  judge: { name: 'El Juez', hp: 300000, speed: 0.5, dmg: 260, rate: 0.5, range: 2.6, radius: 1.7, air: true, ghost: true, boss: true, armor: 0.4, noslow: true, converts: true, excommunicates: true, blackout: true, volley: true, spawns: 'heretic', scrap: 45000, shard: 700, from: 1750,
    text: 'Dicta sentencia: tus robots cambian de bando, tus controles se invierten y la luz se va.' },
  origin: { name: 'El Origen', hp: 8000000, speed: 0.35, dmg: 600, rate: 0.5, range: 3.2, radius: 2.6, air: true, ghost: true, boss: true, armor: 0.45, noslow: true, summonboss: true, pull: true, meteorcall: true, blackout: true, slam: true, scrap: 600000, shard: 6000, from: 2500,
    text: 'De donde salió todo el cristal. Arrastra, apaga, llama a los jefes y a los meteoritos a la vez.' },
  // The great encounters and the creatures with a trick of their own (deriva-encounters.js).
  ...ENCOUNTER_ENEMIES,
});
// Mirrors hand back half of each hit, but never more than this share of the shooter's life per hit: a turret that keeps
// shooting a mirror breaks in a few seconds (unless it is repaired or shielded), it is not erased by a single shot.
export const MIRROR_BACK = 0.02;
export const BOSS_ORDER = Object.freeze(['weaver', 'herald', 'colossus', 'mother', 'tyrant', 'leviathan', 'architect', 'hydra', 'choir', 'starmaw', 'echo', 'tide', 'void', 'judge', 'crystalgod', 'origin']);
// Bosses grow with the wave on top of the normal scaling: the later, the more they hurt.
export const bossK = n => 1 + n / 500;
// Life of a boss: the giants (Hidra, Fauces, Dios de Cristal…) are compressed towards a common budget, so a big boss coming
// back in the rotation is a hard fight but not a wall ten times taller than its neighbours. Damage still uses bossK.
export const BOSS_REF = 20000;
// Bosses evolve every time they come back: new abilities by tier (the first one 40 waves after their debut, then every 80).
export const BOSS_EVO = Object.freeze([
  { tier: 1, id: 'furia', name: 'Furia', text: 'por debajo de la mitad de vida corre y pega un 60 % más' },
  { tier: 2, id: 'coraza', name: 'Coraza de cristal', text: 'cada 15 s se vuelve invulnerable 3 s' },
  { tier: 3, id: 'prole', name: 'Prole', text: 'cada 10 s suelta Vítreos menores a su alrededor' },
  { tier: 4, id: 'onda', name: 'Onda de choque', text: 'cada 12 s apaga 3 s las torretas que tiene cerca' },
]);
export const bossTier = (type, n) => { const f = ENEMIES[type]?.from || 1, d = n - f; return d < 40 ? 0 : Math.min(4, 1 + Math.floor((d - 40) / 80)); };
export const bossEvoK = (type, n) => 1 + 0.12 * bossTier(type, n);
export const bossTitle = (type, n) => { const t = bossTier(type, n); return `${ENEMIES[type]?.name || type}${t ? ` ${['', 'II', 'III', 'IV', 'V'][t]}` : ''}`; };
// Breakaways: from wave DETACH_WAVE, in waves ending in 5 of every other ten, one docked module tears off the station mid-wave.
// Its corridor is gone until the wave ends: only portals take you (and your robots) across. The fight goes on inside; if the
// Vítreos clear it, they float through space straight for the reactor.
export const DETACH_WAVE = 200;
export function detachFor(n, save) {
  if (n < DETACH_WAVE || n % 20 !== 15 || save?.mission || encounterFor(n)) return null;
  const on = Object.keys(MODULES).filter(id => moduleLevel(save, id) > 0), mods = on.filter(id => !on.some(o => MODULES[o].needs === id)); if (!mods.length) return null; // never one that another hangs from
  const id = mods[Math.floor(rng(n * 977 + 3)() * mods.length)], a = MODULES[id].areas;
  return { module: id, cut: a[0], areas: [a[1], a[2]] };
}
export const bossHpK = (n, type) => bossK(n) * Math.min(1, Math.pow(BOSS_REF / (ENEMIES[type]?.hp || BOSS_REF), 0.85));
// Mutations make creatures tougher from certain waves on.
export const MUTATIONS = Object.freeze([
  { id: 'turretproof', from: 35, name: 'Reflectante', color: 0xe8f1ff, forced: true, text: 'Algunos Vítreos reflejan los disparos de las torretas (solo les hacen un 20 %). Hacen falta robots, marines o tu rifle.' },
  { id: 'botproof', from: 45, name: 'Antirrobot', color: 0xff9a3c, forced: true, text: 'Algunos Vítreos apenas notan a los robots (solo les hacen un 20 %). Hacen falta torretas o tu rifle.' },
  { id: 'armored', from: 25, name: 'Caparazón', color: 0x9aa6b4, text: 'Algunos Vítreos llegan acorazados: −30 % de daño recibido.' },
  { id: 'fast', from: 50, name: 'Frenesí', color: 0xf2c14e, text: 'Algunos Vítreos corren un 40 % más.' },
  { id: 'regen', from: 100, name: 'Regeneración', color: 0x6dff9c, text: 'Algunos Vítreos se curan solos.' },
  { id: 'shielded', from: 200, name: 'Escudo de cristal', color: 0x55c8ff, text: 'Algunos Vítreos llegan con un 60 % más de vida.' },
  { id: 'splitter', from: 400, name: 'Escisión', color: 0xff6fd8, text: 'Algunos Vítreos se parten en dos al morir.' },
  { id: 'vampire', from: 600, name: 'Vampirismo', color: 0xff3a3a, text: 'Algunos Vítreos se curan con el daño que hacen.' },
  { id: 'phasing', from: 1150, name: 'Fase', color: 0xb0a0ff, text: 'Algunos Vítreos se vuelven intangibles un rato cada pocos segundos: nada les hace daño mientras parpadean.' },
  { id: 'unstoppable', from: 1350, name: 'Imparable', color: 0xffa040, text: 'Algunos Vítreos no se dejan frenar ni aturdir, y corren un 20 % más.' },
  { id: 'chained', from: 1285, name: 'Encadenados', color: 0xd08a4a, text: 'Algunos Vítreos van encadenados de dos en dos: casi la mitad de lo que le haces a uno se lo lleva el otro. Mejor daño en área que ir a por uno solo.' },
  { id: 'volatile', from: 1650, name: 'Volátil', color: 0xff5030, text: 'Algunos Vítreos revientan al morir y dañan lo que tienen cerca: no los mates encima de tus torretas.' },
]);
// Events that change how a wave plays (shown in the next-wave card).
export const EVENTS = Object.freeze({
  allies: { from: 20, name: 'La flota', text: 'Naves aliadas aterrizan a veces y sueltan marines que luchan contigo.' },
  missions: { from: 30, name: 'Llamadas de socorro', text: 'Otras estaciones piden ayuda por radio. Ve a defenderlas a cambio de recompensas.' },
  pirates: { from: 150, name: 'Piratas', text: 'Naves piratas se pegan al casco, abren un boquete y mandan asaltantes armados que van a por todo.' },
  church: { from: 300, name: 'La Iglesia del Cristal', text: 'Los fieles del cristal llegan en naves: fanáticos que se inmolan contra tus torretas, acólitos que curan a los Vítreos e inquisidores blindados.' },
  meteors: { from: 30, name: 'Meteoritos', text: 'Cada pocas oleadas cae un meteorito en un pasillo y lo corta: ni tú ni tus robots podéis pasar hasta que despejes los escombros (o pongas portales). Los Vítreos sí trepan por encima.' },
  nests: { from: 150, name: 'Nidos', text: 'Al empezar la oleada brotan nidos dentro de las zonas amplias.' },
  frost: { from: 200, name: 'La Escarcha', text: 'En cada oleada el cristal crece en el suelo libre de las zonas amplias y cambia los caminos; al acabar se deshace.' },
  storms: { from: 250, name: 'Tormentas iónicas', text: 'Durante la oleada, rayos de iones apagan las torretas de una zona entera.' },
  eclipse: { from: 400, name: 'Eclipse', text: 'Una de cada cuatro oleadas es a oscuras: solo ves con focos, bengalas y tu linterna.' },
  rifts: { from: 500, name: 'Grietas', text: 'Se abren grietas dentro de las zonas amplias y salen Vítreos de ellas.' },
  corruption: { from: 1000, name: 'Corrupción', text: 'Cada cien oleadas, un nivel más: más rápidos, más élites, más mutaciones.' },
});

// ---------- Placeables ----------
// `free` ones do not take the tile. `key` = keyboard shortcut (the rest are in the bar).
export const STRUCTURES = Object.freeze({
  pulse: { name: 'Torreta de pulso', key: '1', cost: 50, power: 1, hp: 120, range: 5, dmg: 10, rate: 2.5, text: 'Barata y fiable. Dispara a un objetivo.' },
  flame: { name: 'Lanzallamas', key: '2', cost: 80, power: 2, hp: 160, range: 2.7, dmg: 5, rate: 8, cone: 0.6, research: 'lanzallamas', text: 'Quema todo lo que tiene delante. Brutal en pasillos estrechos.' },
  arc: { name: 'Bobina de arco', key: '3', cost: 120, power: 2, hp: 110, range: 4.6, dmg: 18, rate: 0.9, chain: 4, slows: true, research: 'arco', text: 'Un rayo que salta entre cuatro enemigos y los deja a media velocidad un momento. Es la torreta que frena.' },
  mortar: { name: 'Mortero', key: '4', cost: 120, power: 3, hp: 130, range: 9, minRange: 2.2, dmg: 450, splash: 2, rate: 0.45, research: 'mortero', text: 'Largo alcance y daño en área. No dispara a lo que tiene encima.' },
  laser: { name: 'Láser', key: '5', cost: 260, power: 3, hp: 140, range: 6, dmg: 22, rate: 5, ramp: 4, research: 'laser', text: 'Un rayo continuo que quema más cuanto más tiempo sigue al mismo objetivo. Cazatanques: apunta primero a los tanques (blindados, colosos y jefes normales) y les hace el triple; los jefes de hito no. Contra enjambres, flojo. Desde la oleada 40.' },
  rail: { name: 'Cañón de riel', key: '6', cost: 400, power: 4, hp: 150, range: 12, dmg: 140, rate: 0.4, pierce: true, research: 'riel', text: 'Atraviesa una fila entera de Vítreos. Desde la oleada 25.' },
  rocket: { name: 'Lanzacohetes', key: '7', cost: 1500, power: 5, hp: 200, range: 10, dmg: 220, rate: 0.5, missiles: 4, splash: 1.2, research: 'cohetes', text: 'Cuatro misiles que buscan objetivos distintos. Desde la oleada 175.' },
  medbay: { name: 'Torre de reparación', key: '', cost: 650, power: 1, hp: 240, range: 5, research: 'nanoreparacion', text: 'Repara poco a poco todo lo que tiene alrededor: torretas, barricadas, robots, compuertas y módulos (un 4,5 % de su vida por segundo, hasta un 7 % con niveles). Está blindada: la interferencia no la para. Durante la oleada levanta lo destruido que tenga cerca (uno cada 6 s, pagando la reparación). Dos en el mismo sitio apenas suman: entre torres y mecánicos, nada se cura más de un 5 % por segundo.' },
  beacon: { name: 'Baliza táctica', key: '8', cost: 1400, power: 3, hp: 240, range: 3, research: 'balizas', text: 'Las torretas y los robots a su alrededor disparan un 20 % más rápido y llegan un poco más lejos (más con cada nivel). Y su radar ve a los invisibles que pasan cerca, sin necesidad de focos. Dos balizas no se suman: a cada torreta solo le cuenta la mejor que le llega, así que ponlas separadas.' },
  portal: { name: 'Portal', key: '', cost: 250, power: 1, hp: 260, range: 0, research: 'portales', text: 'Se colocan por parejas (el 1.º con el 2.º, el 3.º con el 4.º…): entras por uno y sales por el otro. Tú, tus robots y los marines los usáis para cruzar zonas cortadas.' },
  shield: { name: 'Escudo', key: '', cost: 450, power: 3, hp: 220, range: 4.5, research: 'escudo', text: 'Todo lo que tiene cerca recibe la mitad de daño, y aguanta las irrupciones: lo que cubre queda tocado en vez de destrozado. Dos escudos en el mismo sitio no se suman: solo cuenta el mejor. Desde la oleada 50.' },
  amplifier: { name: 'Amplificador', key: '', cost: 5000, power: 6, hp: 250, range: 2.5, research: 'amplificador', text: 'Las torretas a su alrededor hacen un 40 % más de daño (más con cada nivel). Los amplificadores sí se suman: a una torreta le cuentan todos los que le llegan. Desde la oleada 500.' },
  // Four pieces that do what no gun does (piezas.js). `max`: how many you can have, [at first, one more every so many waves]; `flat`: trodden on.
  belt: { name: 'Cinta', key: '', cost: 90, power: 0, hp: 260, flat: true, open: 'belt', max: [8, 25], text: 'Una cinta en el suelo que corre hacia fuera: los Vítreos que la pisan avanzan a la mitad. Tú y tus robots vais más deprisa a favor. No cierra el paso.' },
  trap: { name: 'Escotilla al vacío', key: '', cost: 700, power: 2, hp: 500, flat: true, rate: 1 / 18, open: 'trap', max: [1, 90], text: 'Espera a tener Vítreos encima, se abre y los tira al espacio. No puede con jefes ni gigantes, y lo que cae se lleva su botín.' },
  crane: { name: 'Grúa', key: '', cost: 2600, power: 4, hp: 380, range: 6.5, dmg: 620, splash: 2.4, rate: 1 / 10, open: 'crane', max: [1, 120], text: 'Agarra al Vítreo más duro que alcanza, lo levanta y lo estampa donde más hay. A los jefes no los levanta.' },
  speaker: { name: 'Altavoz', key: '', cost: 1900, power: 3, hp: 300, range: 4.6, dmg: 26, rate: 1, open: 'speaker', max: [1, 150], text: 'Golpea al ritmo de la música: cada medio compás lanza una onda que daña, empuja y frena. Si dos tocan a la vez en el mismo sitio, pega un 60 % más.' },
  wall: { name: 'Barricada', key: '9', cost: 15, power: 0, hp: 300, text: 'Cierra el paso a los Vítreos; tú y tus robots la atravesáis.' },
  lamp: { name: 'Foco', key: '0', cost: 8, power: 0, free: true, range: 4.2, text: 'Ilumina y deja ver a los acechadores. No ocupa sitio: puedes andar por encima.' },
  mine: { name: 'Mina', key: '-', cost: 12, power: 0, free: true, dmg: 90, splash: 1.8, research: 'minas', text: 'Explota cuando pasa algo por encima. Se gasta. Desde la oleada 10.' },
});
// The second life of the turrets that were left behind (research `evo…`). Each one makes the others better (`vuln`: what everything else
// does on top to what it touches; never to its own kind), so a defence with a bit of everything beats one with more of the same.
export const EVOLUTIONS = Object.freeze({
  pulse: { research: 'evopulso', name: 'Pulso en cadena', dmg: 2.2, range: 1.2, chain: 4, vuln: 0.15, flag: 'markT' },
  arc: { research: 'evoarco', name: 'Valla de rayos', dmg: 2.4, range: 1.3, link: 8, vuln: 0.2, flag: 'brittleT' },
});
// Turrets that are no longer in the game (César, December 2026: «mejor tener menos cosas y que sean más distinguibles y útiles»). What was spent on
// them and on their research comes back in full the first time the save is read (normaliseSave), broken or not.
export const RETIRED = Object.freeze({ cryo: { name: 'Proyector crio', cost: 90 }, carrier: { name: 'Hangar de drones', cost: 400 }, singularity: { name: 'Singularidad', cost: 2500 } });
export const RETIRED_RESEARCH = Object.freeze({ crio: 2, hangar: 25, singularidad: 40, evocrio: 60000, evodrones: 160000, evosingular: 300000 });
export const evolved = (type, research) => (EVOLUTIONS[type] && research?.[EVOLUTIONS[type].research] ? EVOLUTIONS[type] : null);
// Your masterpieces (research «Obra maestra»): as many as its level, only turrets that shoot.
export const MASTER = Object.freeze({ dmg: 3, range: 2, types: ['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket'] });
export const masterSlots = save => save?.research?.obramaestra || 0;
export const pieceMax = (save, type) => { const m = STRUCTURES[type]?.max; return m ? m[0] + Math.floor((save?.wave || 0) / m[1]) : Infinity; };
export const beltPush = lvl => Math.min(0.62, 0.42 + 0.004 * lvl), trapRoom = lvl => 3 + Math.min(5, Math.floor((lvl || 1) / 12));
// Fusion (piezas.js): four equal turrets that touch become one that does what the four did (and FUSE_K more), uses the energy of the four and costs four times as much
// to upgrade: the balance is the same, with a quarter of the pieces on the floor and in the frame. `fu`: 0 as built, 1 Mk II, 2 Mk III, 3 Mk IV.
export const FUSABLE = Object.freeze(['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket', 'medbay', 'beacon', 'shield', 'amplifier']);
export const MK = Object.freeze(['', 'Mk II', 'Mk III', 'Mk IV']), FUSE_AT = Object.freeze([0, 260, 500]);
export const fuseN = fu => 4 ** (fu || 0);
export const fuseMax = save => (save && !save.mission && isOpen(save, 'fusion') ? FUSE_AT.filter(w => Math.max(save.best || 0, (save.wave || 0) + 1) >= w).length : 0);
// What a fused one gives over the four it is made of (César, 29-12-2026: «debería hacer falta fusionar torretas»): guns hit FUSE_K harder; what helps
// the others covers as much floor as the four did and also helps more. The beacon and the shield do not add up with another of their kind.
export const FUSE_K = 1.6, FUSE_HP = 1.5, shieldK = fu => 0.5 * 0.8 ** (fu || 0);
export const fuseGain = fu => `pega como las cuatro y un ${Math.round((FUSE_K ** (fu || 1) - 1) * 100)} % más. Ya puedes moverla.`;
export const pieceName = s => `${STRUCTURES[s.type]?.name || s.type}${s.fu ? ` ${MK[s.fu]}` : ''}`;
function fuseStats(st, type, fu) {
  if (!fu) return st; const n = fuseN(fu); st.hp = Math.round(st.hp * n * FUSE_HP ** fu); st.dmg *= n * FUSE_K ** fu;
  // What helps the pieces around it reaches as much floor as the four did; a gun reaches a bit further and shares its fire between several.
  if (['medbay', 'beacon', 'shield', 'amplifier'].includes(type)) { st.range *= 2 ** fu; if (st.rateBoost) { st.rateBoost = Math.min(0.9, st.rateBoost * 1.25 ** fu); st.rangeBoost *= 1.25 ** fu; } if (st.boost) st.boost *= 1.5 ** fu; if (st.heal) st.heal *= 1.25 ** fu; } else st.range += fu;
  if (type === 'pulse' || type === 'laser') { st.multi = 1 + fu; st.dmg /= st.multi; } if (type === 'arc') { st.dmg *= st.chain / (st.chain + 2 * fu); st.chain += 2 * fu; } if (type === 'rocket') { st.dmg *= st.missiles / (st.missiles + 2 * fu); st.missiles += 2 * fu; } if (st.splash) st.splash *= 1 + 0.15 * fu;
  return st;
}
export const BUILD_TIME = 2;
export const UPGRADE_TIME = 3;

export const ROBOTS = Object.freeze({
  soldier: { name: 'Soldado', cost: 160, power: 1, hp: 160, dmg: 10, rate: 3.5, range: 6.5, speed: 6.5, text: 'Corre a por lo que entra en su zona y lo acribilla.' },
  mechanic: { name: 'Mecánico', cost: 140, power: 1, hp: 120, heal: 40, range: 1.4, speed: 7, text: 'Repara lo de su zona (o lo que tengas cerca si te sigue), también a los demás robots. Desde el nivel 3 levanta torretas destruidas, compuertas rotas, agujeros y escombros (pagando).' },
  bastion: { name: 'Bastión', cost: 260, power: 2, hp: 1200, dmg: 24, rate: 1.2, range: 1.7, speed: 5, taunt: 5, research: 'bastion', text: 'Un muro con patas. Atrae a los Vítreos cercanos (también a los que cazan mecánicos) y los aplasta.' },
  sniper: { name: 'Tirador', cost: 380, power: 2, hp: 120, dmg: 70, rate: 0.7, range: 12, speed: 6, research: 'tirador', text: 'Dispara desde muy lejos y prioriza a los más duros. Desde la oleada 25.' },
  swarm: { name: 'Enjambre', cost: 450, power: 3, hp: 200, dmg: 9, rate: 8, range: 4.5, speed: 8, research: 'enjambre', text: 'Una nube de microdrones que vuela contigo y lo acribilla todo. Desde la oleada 50.' },
  aegis: { name: 'Guardián', cost: 1800, power: 3, hp: 600, range: 0, speed: 8, guard: true, research: 'guardian', text: 'Un dron escudo que va pegado a ti y se come la mitad del daño que recibes. Desde la oleada 250.' },
  titan: { name: 'Titán', cost: 3000, power: 6, hp: 3000, dmg: 120, rate: 1, range: 2.2, speed: 4.2, taunt: 5, splash: 1.8, research: 'titan', text: 'Un mecha gigante. Aplasta grupos enteros. Desde la oleada 100.' },
  halcon: { name: 'Mecha Halcón', cost: 25000, power: 10, hp: 9000, dmg: 260, rate: 1.4, range: 8, speed: 5, missiles: 3, splash: 1.5, research: 'halcon', text: 'El mecha de la Escuadra Halcón, recuperado del astillero. Misiles y blindaje. Desde la oleada 450.' },
});
// From level 5 a robot can specialise in one of two directions (once, for good).
export const ROBOT_SPECS = Object.freeze({
  soldier: { asalto: { name: 'Asalto', text: 'Doble cadencia y un 30 % más rápido.', rate: 2, speed: 1.3 }, pesado: { name: 'Pesado', text: 'Balas explosivas: más del doble de daño en área, algo más lento disparando.', dmg: 2.2, rate: 0.75, splash: 1.1 } },
  sniper: { perforante: { name: 'Perforante', text: 'Cada disparo atraviesa a todos los que hay en la línea.', dmg: 1.5, pierce: true }, rafaga: { name: 'Ráfaga', text: 'Dispara el triple de rápido, con algo menos de daño.', rate: 3, dmg: 0.7 } },
  bastion: { muralla: { name: 'Muralla', text: 'El triple de vida y atrae a todo lo que tiene cerca.', hp: 3, taunt: 2 }, trituradora: { name: 'Trituradora', text: 'Golpes en área con el doble de daño.', dmg: 2, splash: 1.5 } },
  swarm: { avispero: { name: 'Avispero', text: 'Más drones: +70 % de cadencia y más alcance.', rate: 1.7, range: 1.3 }, helado: { name: 'Escarcha', text: 'Sus balas frenan a lo que tocan.', slow: true, dmg: 1.2 } },
  titan: { coloso: { name: 'Coloso', text: 'El doble de vida y un área de golpe enorme.', hp: 2, splash: 1.6 }, tormenta: { name: 'Tormenta', text: 'Golpea casi el doble de rápido.', rate: 1.9 } },
  mechanic: { veloz: { name: 'Veloz', text: 'Corre un 50 % más y repara el doble de rápido.', speed: 1.5, heal: 2 }, soldador: { name: 'Soldador', text: 'Levanta torretas, compuertas y agujeros a mitad de precio y cura a los robots cercanos.', heal: 1.4, half: true } },
});
export const ROBOT_SPEC_LEVEL = 5;
export const robotUpgradeCost = (type, lvl) => Math.round(ROBOTS[type].cost * 0.9 * Math.pow(1.65, lvl - 1));
export const robotSpecCost = type => ROBOTS[type].cost * 6;
export const robotInvested = (type, lvl, spec = null) => { let t = ROBOTS[type].cost; for (let l = 1; l < lvl; l++) t += robotUpgradeCost(type, l); return t + (spec ? robotSpecCost(type) : 0); };
// Allied marines dropped by the fleet. They fight until they fall or the wave ends.
export const ALLY = Object.freeze({ name: 'Marine aliado', hp: 160, dmg: 9, rate: 3, range: 5.5, speed: 3.2 });

export const ABILITIES = Object.freeze({
  grenade: { name: 'Granada', key: 'Q', cool: 7, radius: 2.3, text: 'La lanzas donde apuntas con el ratón. Arranca parte de la vida de lo que pilla. Se mejora en Equipo.' },
  flare: { name: 'Bengala', key: 'E', cool: 14, radius: 5, time: 9, text: 'Ilumina la zona, revela acechadores y atrae a las polillas.' },
  orbital: { name: 'Ataque orbital', key: 'R', cool: 40, radius: 3.5, research: 'orbital', text: 'Un rayo desde el cielo donde apuntas. Desde la oleada 25.' },
  barrier: { name: 'Escudo personal', key: 'Z', cool: 30, time: 4, research: 'escudopersonal', text: 'Una burbuja que para los golpes unos segundos, hasta que se rompe, y quema a lo que te rodea. Se mejora en Equipo. Desde la oleada 60.' },
  voidbomb: { name: 'Bomba de vacío', key: 'V', cool: 50, radius: 5, research: 'vacio', text: 'Abre un pozo que arrastra a todo hacia el centro y lo aplasta. Desde la oleada 300.' },
  timestop: { name: 'Tiempo muerto', key: '<', cool: 70, time: 4, research: 'cronos', text: 'Se para el tiempo para todos los Vítreos menos para ti, tus torretas y tus robots. Los jefes solo aguantan parados la mitad. Desde la oleada 455.' },
  mecha: { name: 'Exotitán', key: '.', cool: 120, time: 16, research: 'exotitan', text: 'Cae del cielo una armadura de diez metros y te subes: pisas, disparas cohetes y nada te tumba mientras dura. Al acabar, estalla. Desde la oleada 690.' },
  cage: { name: 'Jaula', key: '+', cool: 8, open: 'tamer', text: 'La lanzas donde apuntas y se queda con el Vítreo más raro que muera dentro: sale una cría que lucha contigo. Una por oleada. Los tuyos, en el panel Corral.' },
  supernova: { name: 'Supernova', key: 'N', cool: 180, research: 'supernova', text: 'Arrasa a todo lo que hay en pantalla. Desde la oleada 900.' },
});

// ---------- Research ----------
// Leveled lines have (almost) no ceiling: the lab level and the wave set how far you can go. `wave` = first wave it shows up.
const INF = 1e9;
// Late family lines (one opens every few dozen waves from 160): +6 % damage per level for one family of turrets or robots
// (heavy robots also get life). Something new to chase all the way from 150 to 500.
export const FAMILY = Object.freeze({
  fotonica: { name: 'Fotónica', wave: 160, lab: 9, types: ['laser', 'rail'], text: 'Láseres y cañones de riel: más daño (hasta +60 %, cada nivel un poco menos).' },
  pirotecnia: { name: 'Pirotecnia', wave: 190, lab: 10, types: ['flame', 'mortar', 'rocket'], text: 'Lanzallamas, morteros y cohetes: más daño (hasta +60 %, cada nivel un poco menos).' },
  tormentaf: { name: 'Física de tormenta', wave: 230, lab: 11, types: ['arc'], text: 'Bobinas de arco: más daño (hasta +60 %, cada nivel un poco menos).' },
  colmena: { name: 'Colmena', wave: 270, lab: 12, types: ['swarm'], text: 'Robots enjambre: más daño (hasta +60 %, cada nivel un poco menos).' },
  cuantico: { name: 'Pulso cuántico', wave: 310, lab: 13, types: ['pulse'], text: 'Torretas de pulso: más daño (hasta +60 %, cada nivel un poco menos) (la de siempre vuelve a contar).' },
  pesado: { name: 'Blindaje pesado', wave: 350, lab: 14, types: ['bastion', 'titan', 'halcon'], hp: true, text: 'Bastiones, titanes y Halcones: más daño y vida (hasta +60 %, cada nivel un poco menos).' },
  elite: { name: 'Puntería de élite', wave: 400, lab: 15, types: ['soldier', 'sniper'], text: 'Soldados y tiradores: más daño (hasta +60 %, cada nivel un poco menos).' },
});
export const RESEARCH = Object.freeze({
  calibre: { name: 'Calibre', base: 2, max: INF, text: '+12 % de daño de tu rifle por nivel (se multiplica).' },
  // The marine's rifle: new ways to shoot, opened along the run (RIFLE / rifle()).
  ...Object.fromEntries(Object.entries(FAMILY).map(([id, f]) => [id, { name: f.name, lab: f.lab, base: 2000 * Math.pow(1.6, (f.wave - 160) / 40), max: INF, wave: f.wave, text: f.text }])),
  muralla: { name: 'Muralla', lab: 2, base: 60, max: 5, wave: 25, text: 'Las barricadas pueden subir 4 niveles más que las torretas por cada nivel.' },
  espinas: { name: 'Púas de cristal', lab: 4, base: 400, max: INF, wave: 40, text: 'Quien golpea una barricada se lleva un disparo de vuelta (más fuerte con el nivel de la barricada y de esta línea).' },
  electrica: { name: 'Barricada electrificada', lab: 6, base: 3000, max: INF, wave: 80, text: 'Cada golpe que recibe suelta una descarga que daña y frena a los Vítreos de alrededor.' },
  trampa: { name: 'Barricada trampa', lab: 8, base: 30000, max: 5, wave: 150, text: 'Cuando cae, explota y daña a todo lo que tiene cerca.' },
  coraza: { name: 'Coraza de cristal', lab: 3, base: 120, max: INF, wave: 30, text: 'Recibes menos daño (cada nivel un poco menos, hasta −60 %).' },
  sifon: { name: 'Sifón vital', lab: 5, base: 900, max: 8, wave: 60, text: 'Cada Vítreo que matas con tu rifle te cura un poco (+0,4 % de tu vida por nivel).' },
  gatillo: { name: 'Gatillo rápido', lab: 2, base: 150, max: INF, wave: 12, text: 'Tu rifle dispara más deprisa (cada nivel un poco menos, hasta +40 %).' },
  abanico: { name: 'Disparo en abanico', lab: 3, base: 1500, max: 3, wave: 20, text: 'Tu rifle dispara 3 balas en abanico; 5 y 7 con más niveles (las de los lados hacen el 25 %).' },
  explosiva: { name: 'Balas de cristal explosivo', lab: 4, base: 3000, max: INF, wave: 35, text: 'Cada bala revienta y daña lo que hay alrededor (más radio y daño por nivel).' },
  perforante: { name: 'Punta de diamante', lab: 5, base: 8000, max: 3, wave: 50, text: 'Tus balas atraviesan a un Vítreo más por nivel.' },
  rebote: { name: 'Rebote de esquirla', lab: 6, base: 25000, max: 2, wave: 70, text: 'Cuando una bala mata, rebota hacia otro Vítreo cercano (un rebote más por nivel, 70 % del daño).' },
  cargado: { name: 'Disparo de supernova', lab: 7, base: 80000, max: 4, wave: 90, text: 'Cada 8 disparos sale uno cargado que atraviesa una fila entera y explota al final (más fuerte por nivel).' },
  balistica: { name: 'Balística', base: 2, max: INF, text: '+10 % de daño de todas las torretas por nivel (se multiplica).' },
  servos: { name: 'Servomotores', lab: 2, base: 3, max: INF, text: '+6 % de cadencia de las torretas por nivel.' },
  blindaje: { name: 'Blindaje', base: 2, max: INF, text: '+10 % de vida de torretas, robots y compuertas por nivel (se multiplica).' },
  nucleo: { name: 'Escudo del reactor', base: 2, max: INF, text: '+15 % de vida del reactor por nivel (se multiplica).' },
  reciclaje: { name: 'Reciclaje', lab: 2, base: 2, max: INF, text: '+10 % de chatarra por baja por nivel.' },
  robotica: { name: 'Robótica', lab: 2, base: 3, max: INF, text: '+12 % de vida y daño de tus robots por nivel (se multiplica).' },
  explosivos: { name: 'Explosivos', lab: 3, base: 2, max: INF, text: '+10 % de daño de granadas, minas, morteros y cohetes por nivel (se multiplica). En morteros, minas y cohetes ocupa el lugar de Balística.' },
  reflejos: { name: 'Reflejos', lab: 3, base: 3, max: INF, text: '−7 % de recarga de tus habilidades por nivel, hasta un 60 % menos (el escudo personal, un 40 %).' },
  zancada: { name: 'Zancada', lab: 1, base: 2, max: INF, text: 'Más velocidad para tu marine: +9 % el primer nivel y un poco menos cada uno, sin límite.' },
  exoesqueleto: { name: 'Exoesqueleto', lab: 2, base: 3, max: INF, text: 'Más vida para tu marine: +15 % el primer nivel y un poco menos cada uno, hasta ×5. Y se cura más rápido.' },
  optica: { name: 'Óptica', lab: 2, base: 1, max: INF, text: 'Más alcance de focos y linterna: +24 % el primer nivel y un poco menos cada uno.' },
  ingenieria: { name: 'Ingeniería', lab: 3, base: 5, max: INF, wave: 10, text: 'Las torretas y los robots pueden subir dos niveles más por nivel.' },
  lanzallamas: { name: 'Lanzallamas', base: 1, max: 1, text: 'Desbloquea el lanzallamas.' },
  arco: { name: 'Bobina de arco', base: 2, max: 1, text: 'Desbloquea la bobina de arco.' },
  mortero: { name: 'Mortero', lab: 2, base: 3, max: 1, text: 'Desbloquea el mortero.' },
  bastion: { name: 'Robot bastión', lab: 2, base: 3, max: 1, text: 'El taller puede fabricar bastiones.' },
  minas: { name: 'Minas', lab: 3, base: 4, max: 1, wave: 10, text: 'Desbloquea las minas.' },
  aliados: { name: 'Mando aliado', lab: 3, base: 4, max: INF, wave: 20, text: '+15 % de vida y daño de los marines aliados por nivel y un marine más cada 5 niveles.' },
  riel: { name: 'Cañón de riel', lab: 3, base: 8, max: 1, wave: 25, text: 'Desbloquea el cañón de riel.' },
  tirador: { name: 'Robot tirador', lab: 3, base: 8, max: 1, wave: 25, text: 'El taller puede fabricar tiradores.' },
  orbital: { name: 'Ataque orbital', lab: 3, base: 10, max: 1, wave: 25, text: 'Desbloquea la habilidad R.' },
  sobrecarga: { name: 'Sobrecarga', lab: 3, base: 12, max: INF, wave: 25, text: '+6 % de todo el daño por nivel (se multiplica).' },
  diplomacia: { name: 'Diplomacia', lab: 3, base: 8, max: INF, wave: 30, text: '+1 de favor por oleada y misiones un 1 % mejor pagadas (hasta un 50 %), por nivel.' },
  laser: { name: 'Láser', lab: 4, base: 10, max: 1, wave: 40, text: 'Desbloquea el láser.' },
  escudo: { name: 'Escudo', lab: 4, base: 15, max: 1, wave: 50, text: 'Desbloquea el escudo.' },
  enjambre: { name: 'Enjambre', lab: 4, base: 15, max: 1, wave: 50, text: 'El taller puede fabricar enjambres de drones.' },
  escudopersonal: { name: 'Escudo personal', lab: 4, base: 18, max: 1, wave: 60, text: 'Desbloquea la habilidad Z.' },
  titan: { name: 'Titán', lab: 5, base: 40, max: 1, wave: 100, text: 'El taller puede fabricar titanes.' },
  trascendencia: { name: 'Trascendencia', lab: 5, base: 50, max: INF, wave: 100, text: '+10 % de todo el daño y la vida por nivel (se multiplica).' },
  cohetes: { name: 'Lanzacohetes', lab: 6, base: 80, max: 1, wave: 175, text: 'Desbloquea el lanzacohetes.' },
  resonancia: { name: 'Resonancia', lab: 7, base: 120, max: INF, wave: 200, text: '+8 % de daño de las torretas por nivel (se multiplica).' },
  guardian: { name: 'Robot guardián', lab: 7, base: 150, max: 1, wave: 250, text: 'El taller puede fabricar guardianes.' },
  nanoreparacion: { name: 'Nanorreparación', lab: 4, base: 14, max: 1, wave: 45, text: 'Desbloquea la torre de reparación: cura en área a torretas, robots y compuertas.' },
  balizas: { name: 'Balizas tácticas', lab: 5, base: 22, max: 1, wave: 70, text: 'Desbloquea la baliza táctica: más cadencia y alcance para lo que tiene cerca.' },
  antiabordaje: { name: 'Protocolo antiabordaje', lab: 6, base: 40, max: INF, wave: 150, text: '+25 % de daño contra piratas y miembros de la Iglesia por nivel.' },
  fe: { name: 'Firmware sin fe', lab: 7, base: 80, max: INF, wave: 300, text: 'Tus robots resisten los sermones de la Iglesia: cada nivel acorta un 20 % lo que dura una conversión.' },
  mamparos: { name: 'Mamparos', lab: 6, base: 60, max: INF, wave: 150, text: 'Cada nivel deja entrar un asaltante menos por cada nave de abordaje (nunca menos de 2).' },
  actuadores: { name: 'Actuadores', lab: 5, base: 40, max: INF, wave: 100, text: '+6 % de cadencia de todos los robots por nivel (como Servos para las torretas).' },
  sincronia: { name: 'Sincronía', lab: 7, base: 120, max: INF, wave: 200, text: '+8 % de daño de todos los robots por nivel (se multiplica, como Resonancia para las torretas).' },
  hidroponia: { name: 'Hidroponía', lab: 9, base: 400, max: INF, wave: 110, text: 'Jardín de cristal junto al purificador de oxígeno: muchas esquirlas al acabar cada oleada (más por nivel).' },
  mineria: { name: 'Minería de asteroides', lab: 10, base: 500, max: INF, wave: 130, text: 'Láser minero en el muelle: chatarra extra al acabar cada oleada (más por nivel).' },
  prensa: { name: 'Prensa de desguace', lab: 11, base: 600, max: INF, wave: 150, text: 'En el desguace: recupera en chatarra parte de lo que te destruyan (20 % y +5 % por nivel, hasta un 70 %).' },
  escuadrones: { name: 'Escuadrones de la flota', lab: 8, base: 300, max: INF, wave: 100, text: 'Con la torre de comunicaciones: escuadrones más grandes y más duros (+1 marine cada 3 niveles, hasta +6; más daño y vida con cada nivel, cada vez menos).' },
  autorreparacion: { name: 'Autorreparación', lab: 3, base: 8, max: INF, wave: 30, text: 'Los robots se curan solos durante la oleada: cada nivel algo más, acercándose a un 4 % de su vida por segundo.' },
  reconstruccion: { name: 'Reconstrucción', lab: 4, base: 12, max: INF, wave: 30, text: 'Al acabar cada oleada el taller levanta solo a los robots caídos (mismo nivel y nombre) pagando una parte: 60 % con el nivel 1 y un 15 % menos con cada nivel. También vuelve a dejarte pagar sus reparaciones, más baratas.' },
  hangarrobots: { name: 'Hangar de robots', lab: 3, base: 10, max: INF, wave: 30, text: '+2 robots a la vez por nivel (además de los que da el taller).' },
  portales: { name: 'Portales', lab: 3, base: 6, max: 1, wave: 30, text: 'Desbloquea los portales: cruzan la estación aunque un meteorito corte un pasillo.' },
  evoarco: { name: 'Valla de rayos', lab: 13, base: 160000, max: 1, wave: 344, text: 'Las bobinas de arco evolucionan: cada una se une a la más cercana (hasta 8 casillas) con una valla de rayos. Todo lo que la cruza recibe descargas, se frena y queda ELECTRIZADO: lo demás le hace un 20 % más. Piensa dónde las pones.' },
  evopulso: { name: 'Pulso en cadena', lab: 12, base: 90000, max: 1, wave: 336, text: 'La torreta de pulso evoluciona: su disparo salta a cuatro Vítreos más y los deja MARCADOS: las demás armas les hacen un 15 % más. Sigue gastando solo 1 de energía.' },
  vacio: { name: 'Bomba de vacío', lab: 8, base: 250, max: 1, wave: 300, text: 'Desbloquea la habilidad V.' },
  cronos: { name: 'Tiempo muerto', lab: 14, base: 2.5e6, max: 1, wave: 455, text: 'Desbloquea la habilidad < (junto a la Z): para el tiempo de los Vítreos cuatro segundos.' },
  obramaestra: { name: 'Obra maestra', lab: 15, base: 4e7, max: 5, wave: 610, text: 'Elige una torreta tuya y conviértela en tu obra maestra: hace el triple de daño, llega dos casillas más lejos y se ve desde cualquier sitio. Una por nivel, y puedes cambiarla de una a otra entre oleadas.' },
  exotitan: { name: 'Exotitán', lab: 16, base: 1.5e8, max: 1, wave: 690, text: 'Desbloquea la habilidad . (el punto): una armadura gigante cae del cielo y te subes a ella dieciséis segundos.' },
  latido: { name: 'Último latido', lab: 17, base: 6e8, max: 1, wave: 760, text: 'Una vez por oleada, cuando el reactor baja del 30 %, revienta hacia fuera: lanza lejos a todo lo que tiene encima, le arranca media vida y recupera un 15 %.' },
  armonia: { name: 'Armonía', lab: 14, base: 5e6, max: INF, wave: 400, text: 'Desde la oleada 400 todas las torretas gastan 1 de energía. Armonía las iguala por arriba: cada nivel acerca el daño de las pequeñas al de las grandes del mismo nivel (el pulso hasta ×5, el lanzallamas ×3,5, el arco ×2,6, mortero y láser ×1,6, riel ×1,3).' },
  amplificador: { name: 'Amplificador', lab: 12, base: 900, max: 1, wave: 500, text: 'Desbloquea el amplificador.' },
  omega: { name: 'Protocolo Omega', lab: 12, base: 8000, max: INF, wave: 500, text: '+5 % de todo el daño y la vida por nivel (se multiplica).' },
  halcon: { name: 'Mecha Halcón', lab: 12, base: 4000, max: 1, wave: 450, text: 'El taller puede fabricar el Mecha Halcón.' },
  supernova: { name: 'Supernova', lab: 18, base: 9000, max: 1, wave: 900, text: 'Desbloquea la habilidad N.' },
  eco: { name: 'Eco del cristal', lab: 20, base: 400000, max: INF, wave: 1000, text: '+5 % de todo el daño y la vida por nivel. Carísimo, pero no tiene techo.' },
});
// How much each leveled line multiplies per level, and how fast its cost grows. Tuned with a simulation so an efficient
// player stays ahead early, feels each era bite, and sits right at the edge around wave 1000.
// Bounded: up to +60 % per family (each level a little less), so they add new goals without breaking the curve.
export const FAMILY_MAX = 0.6;
export const familyLevelK = l => 1 + FAMILY_MAX * (1 - Math.pow(0.92, l || 0));
export const familyK = (type, research = {}) => { let k = 1; for (const [id, f] of Object.entries(FAMILY)) if (research[id] && f.types.includes(type)) k *= familyLevelK(research[id]); return k; };
export const familyHpK = (type, research = {}) => { let k = 1; for (const [id, f] of Object.entries(FAMILY)) if (f.hp && research[id] && f.types.includes(type)) k *= familyLevelK(research[id]); return k; };
export const MULT = Object.freeze({ sincronia: 1.08, calibre: 1.12, balistica: 1.1, resonancia: 1.08, sobrecarga: 1.06, trascendencia: 1.1, omega: 1.05, eco: 1.05, robotica: 1.12, explosivos: 1.1, blindaje: 1.1, nucleo: 1.15, aliados: 1.15 });
const GLOBAL_LINES = new Set(['resonancia', 'sincronia', 'sobrecarga', 'trascendencia', 'omega', 'eco']);
export const researchCost = (id, level) => Math.ceil(RESEARCH[id].base * Math.pow(GLOBAL_LINES.has(id) ? 1.7 : 1.45, level));
// Each lab level opens new lines (`lab`) and lets every leveled line go 6 levels higher.
export const researchLab = id => RESEARCH[id].lab || 1;
export const labUnlocks = level => Object.entries(RESEARCH).filter(([, r]) => (r.lab || 1) === level).map(([id]) => id);
export const researchCap = (id, labLevel, wave = Infinity) => {
  const r = RESEARCH[id];
  if (r.wave && wave < r.wave) return 0;
  if (!labLevel || labLevel < (r.lab || 1)) return 0;
  // The lab sets how far you can go, but never far ahead of the wave you are in: no absolute ceiling, and no snowball either.
  // Lines that unlock late count from their unlock wave, so a pile of saved shards cannot buy fifty levels at once.
  const since = Number.isFinite(wave) ? wave - (r.wave || 0) : Infinity;
  return r.max === 1 ? 1 : Math.min(r.max, Math.min(labLevel * 6, 12 + Math.floor(since * 0.5)) + (Number.isFinite(since) ? Math.floor(since / 4) : 0));
};

// Legacy: memories you keep when you start over. Earned by clearing waves.
// What each level of the main legacy perks multiplies. Small on purpose: the legacy carries each run a bit further, not to infinity.
// Diminishing returns: the first levels are felt at once (that is what lifts weaker players), later ones keep adding without a
// ceiling, but slowly (that is what stops the best ones from flying off to infinity).
export const LEGACY_K = Object.freeze({ casco: 0.1, chatarrero: 0.2 });
export const legacyK = (id, level) => 1 + (LEGACY_K[id] || 0) * Math.log1p(Math.max(0, level || 0) / 4);
// Veterano is counted in waves: with N waves of veterancy the Vítreos (life, damage, what they break) and the loot are those
// of N waves earlier. Whatever your level of play, that is about N waves further. No ceiling: it keeps growing, slowly
// (16 waves at level 10, 27 at level 30, 36 at level 60…). Not in missions (other stations do not know you).
export const VET_WAVES = 13, VET_FADE = 0.5;
// It is for getting back to your record. Past it (save.legacy, the record of earlier runs) it wears off, one wave of it every two new
// waves. It was twice as strong and wore off twice as fast until falling stopped sending you a hundred waves back: wave 303 was a walk
// with a record of 300 and by 330 everything fell at once (measured with César's save: 2 pieces lost, then 331).
export const veteranFull = save => (save && !save.mission ? Math.floor(VET_WAVES * Math.log1p(P(save, 'veterano') / 4)) : 0);
export const veteranWaves = (save, n = (save?.wave || 0) + 1) => Math.max(0, Math.floor(veteranFull(save) - (save?.legacy ? VET_FADE * Math.max(0, n - save.legacy) : 0)));
// The legacy applies itself: everything comes from your record in previous runs (save.legacy), nothing to buy. The record of
// the run you are playing does not count, so a first run is never made easier by itself. Anything bought before with
// memories is kept: each perk is the higher of the two.
export function legacyPerks(record = 0) {
  const r = Math.max(0, Math.floor(record || 0));
  return { veterano: Math.floor(r / 6), casco: Math.floor(r / 20), chatarrero: Math.floor(r / 20), herencia: Math.floor(r / 10), archivista: Math.floor(r / 10), contactos: Math.floor(r / 50), escolta: r >= 20 ? 1 : 0, arsenal: r >= 30 ? 1 : 0 };
}
export const mergePerks = (bought = {}, record = 0) => { const auto = legacyPerks(record), out = {}; for (const id of Object.keys(PERKS)) { const l = Math.max(bought?.[id] || 0, auto[id] || 0); if (l) out[id] = l; } return out; };
export const effWave = (save, n = (save?.wave || 0) + 1) => Math.max(1, n - veteranWaves(save, n));
export const PERKS = Object.freeze({
  herencia: { name: 'Herencia', max: INF, text: '+250 de chatarra al empezar, por nivel.' },
  veterano: { name: 'Veteranía', max: INF, text: 'Los Vítreos (vida, daño y destrozos) y el botín son los de varias oleadas antes: 21 con un récord de 100, 33 con 300, 54 con 1500. Sin techo. Es para volver a tu récord: al pasarlo se gasta, una cada dos oleadas nuevas.' },
  casco: { name: 'Casco reforzado', max: INF, text: 'Más vida para todo lo tuyo (torretas, robots, reactor y compuertas): +7 % al nivel 4, +20 % al 25, y sin techo.' },
  chatarrero: { name: 'Chatarrero', max: INF, text: 'Más chatarra: +14 % al nivel 4, +40 % al 25, y sin techo.' },
  archivista: { name: 'Archivista', max: INF, text: '+3 esquirlas al empezar, por nivel.' },
  escolta: { name: 'Escolta', max: 1, text: 'Empiezas con un soldado robot.' },
  arsenal: { name: 'Arsenal', max: 1, text: 'Empiezas con lanzallamas, arco y mortero investigados.' },
  contactos: { name: 'Contactos en la flota', max: INF, text: '+2 de favor al empezar y +5 % de favor ganado, por nivel.' },
});
// ---------- Record momentum (part of the legacy) ----------
// Your record carries you: below it, everything you own hits, lasts and earns far more, so getting back is quick.
// It is huge at the start of a new run and fades out between 80 % and 95 % of the record, where the real fight starts again.
const NO_MOMENTUM = Object.freeze({ dmg: 1, hp: 1, loot: 1, f: 0 });
let momentumMemo = { key: '', value: NO_MOMENTUM };
export function momentum(save) {
  const best = save?.best || 0, n = (save?.wave || 0) + 1;
  if (!save || save.mission || best < 10 || n >= best) return NO_MOMENTUM;
  const key = `${best}:${n}`; if (momentumMemo.key === key) return momentumMemo.value;
  const f = Math.max(0, Math.min(1, (best * 0.95 - n) / (best * 0.15)));
  // Damage and life follow how much tougher the record was; loot is a bounded boost (up to ×3), so a run can never snowball.
  const ratio = hpScale(best) / hpScale(n);
  const value = f ? { dmg: Math.pow(ratio, 0.5 * f), hp: Math.pow(ratio, 0.4 * f), loot: 1 + 0.3 * f, f } : NO_MOMENTUM;
  momentumMemo = { key, value }; return value;
}
// ---------- Falling (what used to be the rebirth) ----------
// Losing a wave twice no longer means starting again a hundred waves back (César: «el renacer es insuficiente y aburrido», «que sea
// divertido, rápido y te ayude a progresar»). You fall back to the last boss you beat, or FALL_BACK waves if that is nearer, with the
// whole station as it was, repaired; the fleet's insurance pays RESCUE_WAVES waves of income; for FREE_SELL_WAVES waves selling gives
// back everything and moving is free; your record becomes your legacy (veterancy starts again from it), you may change one trophy,
// and you choose a pact that changes the rules on the way back.
export const FALL_BACK = 25, RESCUE_WAVES = 3, FREE_SELL_WAVES = 5;
export const lastBoss = wave => Math.floor(Math.max(0, wave) / 50) * 50;
export const fallWave = wave => Math.max(0, lastBoss(wave), Math.floor(wave) - FALL_BACK);
export const rescueScrap = save => Math.round(RESCUE_WAVES * waveIncome((save.wave || 0) + 1, save));
export const freeSell = save => Boolean(save && !save.mission && save.freeSell && (save.wave || 0) < save.freeSell);
export const freeSellLeft = save => (freeSell(save) ? save.freeSell - (save.wave || 0) : 0);
// The save after falling (a new object). Nothing built, researched or earned is ever lost.
export function fallSave(save, pactId = null) {
  const s = JSON.parse(JSON.stringify(save)), wave = fallWave(s.wave || 0), full = o => ({ ...o, hp: 1 }); const beaten = save.lost === true;
  if (beaten) { s.scrap = Math.round((s.scrap || 0) + rescueScrap(save)); s.reforge = (s.reforge || 0) + 1; } // only when you really lost: going back on purpose pays nothing
  s.legacy = Math.max(s.legacy || 0, s.best || 0, s.wave || 0); s.perks = mergePerks(s.perks, s.legacy); s.wave = wave;
  s.structures = (s.structures || []).map(full); s.robots = (s.robots || []).map(x => full(x)); s.hatches = Object.fromEntries(Object.entries(s.hatches || {}).map(([id, h]) => [id, full(h)]));
  s.machines = Object.fromEntries(Object.keys(s.machines || {}).map(id => [id, 1])); s.holes = []; s.rubble = []; delete s.eaten; s.core = 1; s.freeSell = wave + FREE_SELL_WAVES;
  for (const k of ['debt', 'lost', 'tries', 'adapt', 'calls', 'pact', 'pactLock']) delete s[k];
  s.stats = { ...s.stats, runs: (s.stats?.runs || 0) + 1 };
  if (beaten && (save.wave || 0) + 1 > wave + 1) s.back = { to: (save.wave || 0) + 1, boons: [] }; else delete s.back;
  if (pactId) signPact(s, pactId);
  return s;
}
// What a save is worth: scrap plus what everything built cost (the simulator's careers and the tests use it).
export function saveWorth(save) {
  let worth = save.scrap || 0;
  for (const st of save.structures || []) if (STRUCTURES[st.type]) worth += invested(st.type, st.lvl || 1);
  for (const rb of save.robots || []) if (ROBOTS[rb.type]) worth += robotInvested(rb.type, rb.lvl || 1, rb.spec);
  for (const h of Object.values(save.hatches || {})) worth += hatchInvested(h.lvl || 1);
  return worth;
}
// ---------- Trophies ----------
// One choice for every milestone your record has gone past: whoever was already further picks theirs the next time they enter.
// After MILESTONE_CYCLE the same boss comes back and gives a second one of its three.
export function trophySlots(save) {
  const out = []; for (let w = 50; w <= (save.best || 0); w += 50) { const b = soloBossFor(w) || setPieceFor(w); if (b && TROPHIES[b.id]) out.push({ wave: w, boss: b.id, name: b.name, base: b.base, color: b.color }); } return out;
}
export function trophiesPending(save) {
  const left = {}; for (const [b, l] of Object.entries(save.trophies || {})) left[b] = l.length;
  return trophySlots(save).filter(x => { if (left[x.boss] > 0) { left[x.boss]--; return false; } return (save.trophies?.[x.boss]?.length || 0) < 3; });
}
export function takeTrophy(save, boss, id) {
  if (!TROPHIES[boss]?.some(t => t.id === id) || save.trophies?.[boss]?.includes(id) || !trophiesPending(save).some(x => x.boss === boss)) return false;
  save.trophies = { ...save.trophies, [boss]: [...(save.trophies?.[boss] || []), id] }; return true;
}
// Changing one costs a «fragua»: you get one each time you fall and one for each boss beaten for the first time.
export function swapTrophy(save, boss, from, to) {
  const l = save.trophies?.[boss]; if (!(save.reforge > 0) || !l?.includes(from) || l.includes(to) || !TROPHIES[boss].some(t => t.id === to)) return false;
  save.trophies = { ...save.trophies, [boss]: l.map(x => (x === from ? to : x)) }; save.reforge--; return true;
}
export const hasPower = (save, id) => { const [b, k] = id.split(':'); return Boolean(!save?.mission && save?.trophies?.[b]?.includes(k)); };
// Every trophy also counts against the next bosses: more damage to milestone bosses and less from them.
export const TROPHY_EDGE = 0.1, TROPHY_GUARD = 0.06;
export const trophyCount = save => (save?.mission ? 0 : Object.values(save?.trophies || {}).reduce((t, l) => t + l.length, 0));
export const powerList = save => Object.entries(save?.trophies || {}).flatMap(([b, l]) => l.map(k => `${b}:${k}`));
// ---------- Pacts ----------
export const PACT_FROM = 50; // you need to have beaten a boss
// Why you cannot sign one now ('' if you can). Near your record only: an old wave would be a free seal.
export function pactBlock(save) {
  if (save.mission) return 'En una misión no se firman pactos.';
  if ((save.best || 0) < PACT_FROM) return 'Necesitas haber vencido a tu primer jefe (oleada 50).';
  if (save.pact) return 'Ya tienes un pacto firmado.';
  if (save.pactLock && (save.wave || 0) < save.pactLock) return `Rompiste el último: podrás firmar otro al superar la oleada ${save.pactLock}.`;
  if (pactGoal(save.wave || 0) < lastBoss(save.best || 0)) return `Estás muy por debajo de tu récord: vuelve a acercarte a la oleada ${lastBoss(save.best) - 49} para firmar uno.`;
  return '';
}
// Three to choose from, one of each hardness, the same until you sign (they change with the goal and each time you fall).
export function pactOffers(save) {
  const rr = rng(pactGoal(save.wave || 0) * 7001 + (save.stats?.runs || 0) * 131 + Object.values(save.seals || {}).reduce((t, l) => t + l, 0) * 17 + 5);
  return [1, 2, 3].map(sk => { const pool = Object.keys(PACTS).filter(id => PACTS[id].skulls === sk), fresh = pool.filter(id => (save.seals?.[id] || 0) < SEAL_MAX), from = fresh.length ? fresh : pool; return from[Math.floor(rr() * from.length)]; });
}
export function signPact(save, id) {
  if (!PACTS[id] || pactBlock(save)) return false;
  save.pact = { id, at: save.wave || 0, goal: pactGoal(save.wave || 0) }; return true;
}
export function breakPact(save) { if (!save.pact) return false; save.pactLock = save.pact.goal; delete save.pact; return true; }
export const pactPay = save => Math.round(4 * waveIncome(Math.max(1, save.wave || 1), save));
// After clearing a wave: the pact kept to its goal leaves its seal (and four waves of income). Returns what was won, or null.
export function settlePact(save) {
  const p = save.pact; if (!p || (save.wave || 0) < p.goal) return null;
  const pay = pactPay(save); delete save.pact; const had = save.seals?.[p.id] || 0; if (had < SEAL_MAX) save.seals = { ...save.seals, [p.id]: had + 1 };
  save.scrap += pay; return { id: p.id, pay, level: Math.min(SEAL_MAX, had + 1), full: had >= SEAL_MAX };
}
// A free seal (for those who were already far along when pacts arrived).
export function takeSeal(save, id) { if (!(save.sealFree > 0) || !PACTS[id] || (save.seals?.[id] || 0) >= SEAL_MAX) return false; save.seals = { ...save.seals, [id]: (save.seals?.[id] || 0) + 1 }; save.sealFree--; return true; }
export const perkCost = (id, level) => Math.ceil(3 * Math.pow(1.45, level));
// Memories grow exponentially with the wave: a deeper run buys much more legacy, and the legacy is what gets you further next time.
export const memoryFor = n => 1 + Math.floor(n / 5) + Math.floor((n * n) / 4000);

// ---------- Radio: favour, calls and rescue missions ----------
export const CALLS = Object.freeze({
  reinforce: { name: 'Refuerzos', key: 'V', favor: 3, from: 20, wave: true, text: 'Una nave aterriza y suelta marines que luchan contigo hasta caer.' },
  supplies: { name: 'Suministros', favor: 2, from: 45, text: 'Una cápsula con chatarra (el 60 % de lo que da una oleada) y esquirlas cae en el hangar. Una por oleada.' },
  barrage: { name: 'Bombardeo', favor: 6, from: 100, wave: true, text: 'La flota bombardea los tres grupos más grandes de Vítreos. Cada bombardeo en la misma oleada cuesta el doble que el anterior.' },
  cruiser: { name: 'Crucero Halcón', favor: 12, from: 450, wave: true, text: 'Un crucero se pone encima de la estación y dispara a todo durante 15 segundos.' },
});
export const favorPerWave = (n, save) => (n < 20 ? 0 : Math.round((1 + Math.floor(n / 100) + (save.research.diplomacia || 0) + moduleLevel(save, 'radio')) * (1 + 0.05 * ((save.perks || {}).contactos || 0))));
// Calls made since the last wave was cleared (`save.calls`). Supplies come once per wave and every bombardment of the same wave
// costs twice the last one: favour piles up in the thousands, and without this it would buy the scrap of thousands of waves.
export const callsUsed = (id, save) => (save.calls?.wave === save.wave + 1 ? save.calls[id] || 0 : 0);
export const callSpent = (id, save) => id === 'supplies' && callsUsed(id, save) > 0;
export const callCost = (id, save) => Math.max(1, CALLS[id].favor - (moduleLevel(save, 'radio') > 0 ? 1 : 0)) * (id === 'barrage' ? 2 ** Math.min(40, callsUsed(id, save)) : 1);
export const noteCall = (id, save) => { if (save.calls?.wave !== save.wave + 1) save.calls = { wave: save.wave + 1 }; save.calls[id] = (save.calls[id] || 0) + 1; };
export const missionFor = n => {
  if (n < 30 || n % 6 !== 0) return null;
  const open = Object.entries(MISSIONS).filter(([, m]) => n >= m.from);
  const [id] = open[Math.floor(n / 6) % open.length];
  return { id, wave: n };
};
export const missionReward = (n, save, k = 1) => {
  // What a whole wave of yours gives, kills included (they are nearly everything: 20 times the prize for clearing it late on).
  const w = waveReward(n, save), loot = killLoot(n, save), d = 0.6 * (1 + 0.01 * Math.min(50, save.research.diplomacia || 0));
  return { scrap: Math.round((w.scrap + loot.scrap) * d * k), shards: Math.round((w.shards + loot.shards) * d * k), favor: Math.round(Math.max(5 + Math.floor(n / 50), 3 * favorPerWave(n, save)) * Math.min(1, k)), memory: Math.round((2 + Math.floor(n / 50)) * Math.min(1, k)) };
};
// Each station is its own mini-game. It comes with its own defence already in place (the garrison) and a budget of the
// station to reinforce it: your scrap stays safe on the Lázaro, and what you build there stays there. Your robots come along
// and go back home intact.
//   guarnicion: defend their reactor; you are paid more the less it gets hurt (60 % … 130 % of the base reward).
//   aguante: hold the position against non-stop waves for a while; you are paid by the seconds you hold (+30 % if you make it to the end).
export const MISSION_KINDS = Object.freeze({
  guarnicion: { name: 'Guarnición', text: 'Su defensa ya está montada. Refuérzala con el presupuesto de la estación y que su reactor sufra lo mínimo.' },
  aguante: { name: 'Aguantar', text: 'Oleadas sin parar durante un tiempo. Cobras por cada segundo que aguantes, y una prima si llegas al final.' },
});
const GARRISON = { vega: [['pulse', 6], ['arc', 2]], kepler: [['flame', 6], ['pulse', 2]], orfeo: [['rail', 4], ['laser', 4], ['arc', 2]], halcon: [['rocket', 4], ['laser', 3], ['beacon', 1]] };
const KIND_OF = { vega: 'guarnicion', kepler: 'aguante', orfeo: 'guarnicion', halcon: 'aguante' };
// How many of your own waves a reward is worth, in scrap, kills included (what makes a mission worth the trip).
export const missionWaves = (scrap, n, save) => scrap / Math.max(1, waveReward(n, save).scrap + killLoot(n, save).scrap);
export function missionPlan(id, n, save) {
  const kind = KIND_OF[id] || 'guarnicion', lvl = Math.max(1, Math.min(maxLevel({ ...save, wave: n - 1 }), 1 + Math.floor(n / 5)));
  const base = missionReward(n, save), secs = kind === 'aguante' ? Math.min(120, 60 + Math.floor(n / 10)) : 0;
  // Out there neither your veterancy nor your momentum count (the Vítreos are those of wave n), and so it is paid: announce that.
  const there = { ...save, mission: id }, lo = kind === 'aguante' ? 0.3 : 0.6, hi = 1.3;
  return { id, kind, n, secs, lvl, garrison: (GARRISON[id] || GARRISON.vega).map(([type, count]) => ({ type, count, lvl })), budget: Math.round(waveReward(n, save).scrap * 2.5),
    base, min: missionReward(n, there, lo), max: missionReward(n, there, hi) };
}
// What you are paid: guarnicion by how much of their reactor is left; aguante by the share of the time held (nothing under 30 %).
export const missionPay = (plan, { won, coreFrac = 0, held = 0 }) => (plan.kind === 'aguante'
  ? (held >= 1 ? 1.3 : held >= 0.3 ? held : 0)
  : (won ? 0.6 + 0.7 * Math.max(0, Math.min(1, coreFrac)) : 0));

// ---------- Achievements ----------
const WAVE_MARKS = [5, 10, 15, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000];
const WAVE_NAMES = { 5: 'Superviviente', 10: 'Veterano del casco', 15: 'Sigues aquí', 25: 'Nadie viene a buscarte', 50: 'Lo que queda de la Lázaro', 75: 'Inmune al miedo',
  100: 'Eres parte del cristal', 150: 'Más allá de Tántalo', 200: 'Bajo la escarcha', 250: 'Ojo de la tormenta', 300: 'Domador de serpientes', 400: 'Sin luz',
  500: 'Al borde del abismo', 600: 'La canción no te alcanza', 700: 'El Coro calla', 800: 'Fractura', 900: 'Estrella moribunda', 1000: 'Mil oleadas' };
// One achievement per milestone (ids `hito_<id>`, never renamed): the names are written here because ACHIEVEMENTS is built
// before SETPIECES is defined.
const SETPIECE_ACH = [['colosorey', 'El Coloso Rey'], ['madre', 'La Madre del Enjambre'], ['garra', 'Capitán Garra'], ['tirano', 'El Tirano'],   ['leviatan', 'El Leviatán'], ['devoraluz', 'El Devorador de Luz'], ['eclipse', 'El Eclipse'], ['abismo', 'El Guardián del Abismo'], ['plaga', 'La Colmena Madre'],
  ['hidra', 'La Hidra'], ['primigenio', 'El Ser Primigenio'], ['coro', 'El Coro'], ['ariete', 'El Gran Ariete'], ['nigromante', 'El Nigromante'], ['heraldo', 'El Heraldo de las Estrellas'],
  ['fauces', 'Las Fauces Estelares'], ['prisma', 'El Prisma Roto'], ['eco', 'El Eco'], ['tormenta', 'El Ojo de la Tormenta'], ['arquitecta', 'La Arquitecta'],
  ['ermitano', 'El Ermitaño'], ['gris', 'La Marea Gris'], ['tahur', 'El Tahúr'], ['cetus', 'Cetus'], ['recaudador', 'El Recaudador'], ['pendulo', 'El Péndulo'], ['jugador', 'El Otro Jugador'], ['lazaro', 'LÁZARO, la primera']].map(([id, name]) => ({ id: `hito_${id}`, name: `Hito: ${name}`, text: `Derrota a ${name}.` }))
  .concat([{ id: 'incursion', name: 'Pies en tierra', text: 'Gana una incursión al planeta.' }, { id: 'incursion_limpia', name: 'Sin un rasguño', text: 'Gana una incursión sin gastar ninguna reanimación.' }, { id: 'compania', name: 'La compañía', text: 'Ten a las cinco mercenarias en la estación.' }, { id: 'picapedrero', name: 'Picapedrero', text: 'Rompe 25 monolitos.' }])
  .concat([['tren', 'Fin del trayecto', 'Descarrila el Tren de Cristal.'], ['cazadora', 'Presa difícil', 'Derrota a la Cazadora.'], ['gemelas', 'A la vez', 'Apaga a las dos Gemelas.'], ['titiritera', 'Sin ataduras', 'Derrota a la Titiritera.'], ['relojero', 'Fuera de hora', 'Derrota al Relojero.'], ['acorazado', 'Hundido', 'Derriba el Acorazado.'], ['reflejo', 'El original', 'Derrota a tu Reflejo.']].map(([id, name, text]) => ({ id: `caza_${id}`, name, text })))
  .concat([{ id: 'dorado', name: 'Oro', text: 'Atrapa al Dorado antes de que se vaya.' }, { id: 'mudanzas', name: 'Eso es mío', text: 'Recupera una torreta que se estaban llevando.' }])
  .concat([{ id: 'hito_tragamundos', name: 'Indigestión', text: 'Derrota al Tragamundos antes de que se coma la estación.' }, { id: 'hito_peregrino', name: 'El último paso', text: 'Detén al Peregrino, que viene solo a por el corazón de la estación.' }, { id: 'peregrino_lejos', name: 'Ni un paso más', text: 'Mata al Peregrino sin que llegue a tocar el reactor.' }]);
export const ACHIEVEMENTS = Object.freeze([
  { id: 'primer', name: 'Primer contacto', text: 'Elimina a tu primer Vítreo.' },
  ...WAVE_MARKS.map(n => ({ id: `oleada${n}`, name: WAVE_NAMES[n], text: `Supera la oleada ${n}.` })),
  { id: 'cien', name: 'Cien esquirlas', text: 'Elimina a 100 Vítreos.' },
  { id: 'mil', name: 'Mil esquirlas', text: 'Elimina a 1.000 Vítreos.' },
  { id: 'diezmil', name: 'Exterminio', text: 'Elimina a 10.000 Vítreos.' },
  { id: 'cienmil', name: 'Extinción', text: 'Elimina a 100.000 Vítreos.' },
  { id: 'tejedora', name: 'Tela de araña', text: 'Derrota a la Tejedora.' },
  { id: 'heraldo', name: 'Silencio', text: 'Derrota al Heraldo.' },
  { id: 'coloso', name: 'Más grande será la caída', text: 'Derrota al Coloso.' },
  { id: 'madre', name: 'Colmena vacía', text: 'Derrota a la Madre del Enjambre.' },
  { id: 'leviatan', name: 'Matadragones', text: 'Derrota al Leviatán.' },
  { id: 'coro', name: 'Fin de la canción', text: 'Derrota al Coro.' },
  { id: 'eco', name: 'Sin eco', text: 'Derrota al Eco.' },
  { id: 'elites', name: 'Cazador de élites', text: 'Elimina a 100 Vítreos de élite.' },
  { id: 'elites2', name: 'Élite de élites', text: 'Elimina a 5.000 Vítreos de élite.' },
  { id: 'nidos', name: 'Desratización', text: 'Destruye 25 nidos.' },
  { id: 'ingeniero', name: 'Ingeniería de guerra', text: 'Ten 15 torretas a la vez.' },
  { id: 'fortaleza', name: 'Fortaleza', text: 'Ten 30 torretas a la vez.' },
  { id: 'maestro', name: 'Obra maestra', text: 'Sube una torreta al nivel 8.' },
  { id: 'gran-maestro', name: 'Leyenda de la ingeniería', text: 'Sube una torreta al nivel 50.' },
  { id: 'ejercito', name: 'Mi pequeño ejército', text: 'Ten 6 robots a la vez.' },
  { id: 'legion', name: 'Legión', text: 'Ten 12 robots a la vez.' },
  { id: 'arquitecto', name: 'Arquitecto orbital', text: 'Acopla el taller, el laboratorio y la refinería.' },
  { id: 'antena', name: 'Al habla la Lázaro', text: 'Acopla la torre de comunicaciones.' },
  { id: 'cientifico', name: 'Mente científica', text: 'Suma 25 niveles de investigación.' },
  { id: 'erudito', name: 'Erudito del cristal', text: 'Suma 100 niveles de investigación.' },
  { id: 'sabio', name: 'Archivo infinito', text: 'Suma 1.000 niveles de investigación.' },
  { id: 'iluminado', name: 'Que se haga la luz', text: 'Coloca 20 focos.' },
  { id: 'soldador', name: 'Soldador', text: 'Suelda 10 agujeros del casco.' },
  { id: 'portales', name: 'Puentes de luz', text: 'Construye una pareja de portales.' },
  { id: 'escombros', name: 'Pico y pala', text: 'Despeja 5 escombros de meteorito.' },
  { id: 'cazacazadores', name: 'Cazador de cazadores', text: 'Elimina 50 Cazarrobots.' },
  { id: 'desactivador', name: 'Desactivador', text: 'Elimina 50 Zapadores antes de que revienten.' },
  { id: 'lanceros', name: 'Más largo que tú', text: 'Elimina 50 Lanceros.' },
  { id: 'escuadron', name: 'Escuadrón', text: 'Ten 6 robots a la vez.' },
  { id: 'especialista', name: 'Especialista', text: 'Especializa un robot.' },
  { id: 'muro', name: 'Por encima del muro', text: 'Supera el cuarto salto de amenaza (oleada 100).' },
  { id: 'herencia', name: 'Herencia pesada', text: 'Ten 25 niveles de legado en total.' },
  { id: 'almando', name: 'Al mando', text: 'Usa el puesto de mando para mejorar en masa.' },
  { id: 'renacer', name: 'En pie otra vez', text: 'Cae y vuelve a levantarte con toda tu estación.' },
  { id: 'ultimointento', name: 'Al límite', text: 'Supera una oleada en su último intento.' },
  { id: 'sinrobots', name: 'A la antigua', text: 'Supera una oleada de la 50 en adelante sin ningún robot.' },
  { id: 'tirano', name: 'Regicida', text: 'Derrota al Tirano.' },
  { id: 'hidra', name: 'Sin cabezas', text: 'Derrota a la Hidra.' },
  { id: 'fauces', name: 'Contra la corriente', text: 'Derrota a las Fauces Estelares.' },
  { id: 'diosdecristal', name: 'Deicida', text: 'Derrota al Dios de Cristal.' },
  { id: 'marea', name: 'Rompeolas', text: 'Derrota a la Marea.' },
  { id: 'juez', name: 'Sin sentencia', text: 'Derrota al Juez.' },
  { id: 'origen', name: 'Antes del principio', text: 'Derrota al Origen.' },
  ...SETPIECE_ACH,
  { id: 'antiaerea', name: 'Antiaérea', text: 'Derriba la fragata de otro jugador antes de que suelte la carga.' },
  { id: 'corsario', name: 'Corsario', text: 'Manda tu primera fragata contra otro jugador.' },
  { id: 'saqueo', name: 'Saqueo', text: 'Haz que otro jugador pierda una oleada con tu fragata.' },
  { id: 'arquitecta', name: 'Cielo despejado', text: 'Derrota a la Arquitecta.' },
  { id: 'vacio', name: 'Luz en el vacío', text: 'Derrota al Vacío.' },
  { id: 'jefes100', name: 'Matajefes', text: 'Derrota a 100 jefes.' },
  { id: 'jefes1000', name: 'Leyenda de la Lázaro', text: 'Derrota a 1000 jefes.' },
  { id: 'intocable200', name: 'Intocable', text: 'Supera una oleada de la 200 en adelante sin que el reactor reciba un golpe.' },
  { id: 'puro', name: 'Sin ayuda', text: 'Llega a la oleada 150 sin ningún nivel de legado.' },
  { id: 'espejos', name: 'Rompeespejos', text: 'Elimina 100 Espejos.' },
  { id: 'devoradores', name: 'Guardián del núcleo', text: 'Elimina 100 Devoradores de núcleos antes de que lleguen al reactor.' },
  { id: 'diezmillones', name: 'Diez millones', text: 'Elimina a 10.000.000 de Vítreos.' },
  { id: 'salto20', name: 'Veinte muros', text: 'Supera el salto de amenaza 20 (oleada 500).' },
  { id: 'salto40', name: 'Cuarenta muros', text: 'Supera el salto de amenaza 40 (oleada 1000).' },
  { id: 'oleada2000', name: 'Más allá del borde', text: 'Supera la oleada 2000.' },
  { id: 'oleada5000', name: 'El cristal te teme', text: 'Supera la oleada 5000.' },
  { id: 'mandos1', name: 'Artillero', text: 'Ponte a los mandos de una torreta.' },
  { id: 'reto1', name: 'Reto aceptado', text: 'Cumple el reto de una oleada.' },
  { id: 'reto10', name: 'En racha', text: 'Cumple diez retos seguidos.' },
  { id: 'reto25', name: 'Imparable', text: 'Cumple veinticinco retos seguidos.' },
  { id: 'gigante', name: 'Me he venido arriba', text: 'Tómate el suero gigante.' },
  { id: 'bucle5', name: 'Yo, yo y yo', text: 'Llega a tener cinco ecos tuyos en el Bucle temporal.' },
  { id: 'fusion', name: 'Cuatro en uno', text: 'Funde cuatro torretas iguales en una Mk II.' },
  { id: 'fusion_mk4', name: 'Sesenta y cuatro en uno', text: 'Crea una torreta Mk IV.' },
  { id: 'sintorretas', name: 'Solo máquinas', text: 'Supera una oleada de la 50 en adelante sin ninguna torreta (las barricadas no cuentan).' },
  { id: 'domador', name: 'Buen chico', text: 'Atrapa a un Vítreo con la jaula.' }, { id: 'domador_arca', name: 'El arca', text: 'Atrapa a 25 especies distintas de Vítreo.' }, { id: 'domador_hibrido', name: 'Quimera', text: 'Funde a dos Vítreos del corral en uno.' }, { id: 'domador_oro', name: 'Oro vivo', text: 'Atrapa a El Dorado antes de que se escape.' }, { id: 'mercader', name: 'Trato hecho', text: 'Cierra un trato con el Mercader extraño.' }, { id: 'mercader_caja', name: 'No la agites', text: 'Gana diez oleadas con la caja al lado y descubre qué había dentro.' },
  { id: 'granadero', name: 'Granadero', text: 'Elimina a 8 Vítreos con una sola granada.' },
  { id: 'orbital', name: 'Desde el cielo', text: 'Elimina a 20 Vítreos con un solo ataque orbital.' },
  { id: 'nova', name: 'Supernova', text: 'Elimina a 100 Vítreos con una sola supernova.' },
  { id: 'muralla', name: 'Muralla', text: 'Supera una oleada (de la 10 en adelante) sin que caiga ninguna compuerta.' },
  { id: 'intacto', name: 'Ni un rasguño', text: 'Supera una oleada (de la 10 en adelante) sin daño en el reactor.' },
  { id: 'porlospelos', name: 'Por los pelos', text: 'Supera una oleada con el reactor por debajo del 10 %.' },
  { id: 'recuerdos', name: 'Memoria de la Lázaro', text: 'Compra 10 niveles de legado.' },
  { id: 'recuerdos2', name: 'Memoria eterna', text: 'Compra 200 niveles de legado.' },
  { id: 'aliados', name: 'No estás solo', text: 'Recibe tu primera nave de refuerzos.' },
  { id: 'hermanos', name: 'Hermanos de armas', text: 'Recibe 50 naves de refuerzos.' },
  { id: 'rescate', name: 'Socorrista', text: 'Completa tu primera misión de rescate.' },
  { id: 'rescate10', name: 'Héroe de la flota', text: 'Completa 10 misiones de rescate.' },
  { id: 'rescate50', name: 'Leyenda de la flota', text: 'Completa 50 misiones de rescate.' },
  { id: 'orfeo', name: 'El anillo resiste', text: 'Defiende el Relé Orfeo.' },
  { id: 'astillero', name: 'Vuelta a casa', text: 'Defiende el Astillero Halcón.' },
  { id: 'eclipse', name: 'Ojos en la oscuridad', text: 'Supera una oleada de eclipse.' },
  { id: 'corrupcion', name: 'Corrupto', text: 'Llega al nivel 5 de corrupción.' },
]);
// Past wave 1000 there is one more achievement every hundred waves, forever.
export const infiniteAchievement = n => (n > 1000 && n % 100 === 0 ? { id: `infinito-${n}`, name: `Oleada ${n.toLocaleString('es-ES')}`, text: `Supera la oleada ${n} en Más allá.` } : null);
export const isAchievementId = id => ACHIEVEMENTS.some(a => a.id === id) || /^infinito-\d{4,}$/.test(id);
export const achievementInfo = id => ACHIEVEMENTS.find(a => a.id === id) || infiniteAchievement(Number(String(id).split('-')[1]));

export const WHISPERS = Object.freeze({
  first: 'VERA: Algo rasca las compuertas del hangar. Constrúyete una defensa antes de que entren.',
  newEnemy: {
    roller: 'VERA: Esos ruedan. Y muerden el metal.', jelly: 'VERA: Lecturas eléctricas. Atraviesan las puertas cerradas.',
    drill: 'VERA: Oigo un taladro en el casco. No viene por ninguna puerta.', glutton: 'VERA: Uno grande. Se está comiendo la estación.',
    bloater: 'VERA: Esa cosa está llena de gas. No dejes que llegue a nada.', stalker: 'VERA: Hay algo que no consigo ver. Pon focos.',
    leaper: 'VERA: Esos saltan. Las barricadas no los paran.', hunter: 'VERA: Esos van a por los robots. Protégelos o perderás la escolta.',
    parasite: 'VERA: Algo se engancha a los robots. Quítaselo de encima.', disruptor: 'VERA: Pulsos. Las torretas se apagan a su paso.',
    devourer: 'VERA: ¡Van directos al reactor! ¡No los dejes llegar!', mirror: 'VERA: Esa cosa devuelve los disparos. Cuidado con las torretas.',
    shredder: 'VERA: Una trituradora con patas. Va a por el metal.', tyrant: 'VERA: Un rey. Y trae su ejército.', architect: 'VERA: Ella mueve las rocas del cielo.', void: 'VERA: Todo se apaga. No queda nada.',
    hydra: 'VERA: Le crecen cabezas. Hay que darle a la grande.', starmaw: 'VERA: Nos arrastra. ¡Agárrate a algo!', crystalgod: 'VERA: Es el cristal entero. Es… un dios.',
    stormcaller: 'VERA: Tormenta dentro de la estación.', siren: 'VERA: Ese canto… los robots lo oyen.', abyssal: 'VERA: Algo sube desde muy abajo.',
    tidecaller: 'VERA: Nos arrastra hacia la marea. Agárrate.', frostgiant: 'VERA: Hielo. Las torretas a su lado se congelan.', shardstorm: 'VERA: Una tormenta con forma. Pulsos y cristal.',
    lightmaw: 'VERA: Los focos se apagan solos… algo se los come.', voidsinger: 'VERA: Canta y salta. Mientras cante, todo se cura.', bulwark: 'VERA: Un muro que devuelve los golpes. Usa el rifle.',
    hivelord: 'VERA: Una colmena entera andando.', heretic: 'VERA: Habla como la Iglesia… y los robots le escuchan.',
    tide: 'VERA: El mar de cristal se levanta.', judge: 'VERA: Nos están juzgando.', origin: 'VERA: De ahí salió todo. Todo.',
    sapper: 'VERA: Llevan cargas. Si llegan a una torreta, adiós torreta.', lancer: 'VERA: Disparan desde muy lejos. Más alcance o sal a por ellos.', webber: 'VERA: Telarañas en los sensores. Busca al que las escupe.',
    wasp: 'VERA: Algo muy rápido viene directo a las torretas.', wraith: 'VERA: Lo he visto… y ya no está. Ahora está más cerca.',
    juggernaut: 'VERA: Blindaje pesado. Necesitarás más que balas.', nest: 'VERA: Algo está creciendo DENTRO de la estación.',
    crystallizer: 'VERA: El cristal se extiende por las torretas. Mata al que lo esparce.', eclipse: 'VERA: Los focos se apagan solos. No es una avería.',
    chorister: 'VERA: ¿Lo oyes? Están cantando. Y los heridos se levantan.',
    weaver: 'VERA: Firma enorme. Las polillas la siguen como a una reina.', herald: 'VERA: Lo que canta en el cristal… ya está aquí.',
    colossus: 'VERA: El suelo tiembla. Eso no es un Vítreo cualquiera.', mother: 'VERA: Una colmena entera, volando. Viene a por nosotros.',
    leviathan: 'VERA: Algo muy largo se mueve por el casco.', choir: 'VERA: Tres voces. Una sola cosa.', echo: 'VERA: Reconozco esa forma. Las reconozco todas.',
  },
  radio: ['RADIO: …¿hay alguien en la Lázaro?…', 'RADIO: …no abráis la escotilla… no abráis…', 'RADIO: …no dejéis que se apague el reactor…',
    'RADIO: …Halcón-2… seguimos aquí dentro…', 'VERA: El casco cruje. No es el frío.', 'VERA: Cuento más latidos que tripulantes.',
    'RADIO: …las luces… mantened las luces encendidas…', 'VERA: Algo ha tocado el cristal desde fuera. Tres veces.'],
  fleet: ['FLOTA: Lázaro, aquí el transporte Vega-3. Bajamos tropas, aguantad.', 'FLOTA: Marines en tierra. Cubridnos.', 'FLOTA: Os vemos desde arriba. Buena suerte, Lázaro.'],
});

// ---------- Map helpers ----------
export const tileKey = (x, z) => (x + GRID) * (GRID * 2 + 1) + (z + GRID);
export const moduleLevel = (save, id) => save.modules[id] || 0;
export const builtAreas = save => (save.mission ? MISSIONS[save.mission].areas : [...BASE_AREAS, ...Object.entries(MODULES).filter(([id]) => moduleLevel(save, id) > 0).flatMap(([, m]) => m.areas)]);
export function floorTiles(areas) {
  const tiles = new Map();
  for (const id of areas) {
    const a = AREAS[id];
    for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) tiles.set(tileKey(x, z), { x, z, area: id });
  }
  return tiles;
}
export function activeHatches(save) {
  if (save.mission) return MISSIONS[save.mission].hatches;
  const areas = builtAreas(save);
  return HATCHES.filter(h => areas.includes(h.area) && save.wave + 1 >= (h.from || 0) && !(h.blockedBy && moduleLevel(save, h.blockedBy) > 0));
}
export const isCoreTile = (x, z) => Math.abs(x) <= 1 && Math.abs(z) <= 1;
// What the big machines cover on the floor (3×3 round each one, modules and facilities): nothing can be built there.
export const machineFootprint = save => {
  if (save.mission) return new Set();
  const at = [...Object.entries(MODULES).filter(([id]) => moduleLevel(save, id) > 0).map(([, m]) => m.machine), ...Object.keys(FACILITIES).filter(id => facilityOn(save, id)).map(id => FACILITIES[id].at)], out = new Set();
  for (const [x, z] of at) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) out.add(tileKey(x + dx, z + dz));
  return out;
};
// Where a structure under a new machine goes: the nearest free tile (never lost; if there is none it is paid back).
export function freeTileNear(save, x, z, taken = new Set(save.structures.map(s => tileKey(s.x, s.z)))) {
  const areas = builtAreas(save), floor = floorTiles(areas), deco = decorTiles(areas), foot = machineFootprint(save), entry = entryTiles(save);
  const rubble = new Set((save.rubble || []).flatMap(id => rubbleTiles(id).map(([a, b]) => tileKey(a, b))).concat(save.eaten || []));
  let best = null, bd = Infinity;
  for (const [k, t] of floor) { const d = Math.hypot(t.x - x, t.z - z); if (d >= bd || d > 12) continue; if (isCoreTile(t.x, t.z) || deco.has(k) || foot.has(k) || entry.has(k) || rubble.has(k) || taken.has(k)) continue; best = { x: t.x, z: t.z }; bd = d; }
  return best;
}
export const machineTiles = save => (save.mission ? [] : Object.entries(MODULES).filter(([id]) => moduleLevel(save, id) > 0).map(([id, m]) => ({ id, x: m.machine[0], z: m.machine[1] })));
// Frost crystals: a fixed pseudo-random layout per zone and tier, kept only where they do not cut any entrance off.
const frostCache = new Map();
function frostTiles(areas, tier, hatches) {
  if (!tier) return [];
  const key = `${areas.join(',')}|${tier}|${hatches.map(h => h.id).join(',')}`;
  if (frostCache.has(key)) return frostCache.get(key);
  const floor = floorTiles(areas), blocked = new Map();
  for (const id of areas) for (const [x, z] of DECOR[id] || []) blocked.set(tileKey(x, z), Infinity);
  for (const [id] of Object.entries(MODULES)) { const m = MODULES[id]; if (areas.includes(m.areas[1])) blocked.set(tileKey(m.machine[0], m.machine[1]), Infinity); }
  const entries = hatches.flatMap(h => h.tiles.map(([x, z]) => tileKey(x - h.nx, z - h.nz)));
  const near = new Set(hatches.flatMap(h => h.tiles.flatMap(([x, z]) => { const out = []; for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) out.push(tileKey(x - h.nx + dx, z - h.nz + dz)); return out; })));
  const out = [];
  for (let t = 1; t <= tier; t++) for (const id of areas) {
    const a = AREAS[id]; if (!a.wide) continue;
    const random = rng(t * 7717 + id.length * 131 + a.x0 * 17 + a.z0 * 3);
    for (let c = 0; c < 2; c++) {
      const cx = Math.round(a.x0 + 2 + random() * (a.x1 - a.x0 - 4)), cz = Math.round(a.z0 + 2 + random() * (a.z1 - a.z0 - 4));
      const cluster = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].slice(0, 2 + Math.floor(random() * 4)).map(([dx, dz]) => [cx + dx, cz + dz]);
      if (cluster.some(([x, z]) => !floor.has(tileKey(x, z)) || near.has(tileKey(x, z)) || blocked.has(tileKey(x, z)) || isCoreTile(x, z))) continue;
      for (const [x, z] of cluster) blocked.set(tileKey(x, z), Infinity);
      const field = costField(floor, blocked);
      if (entries.every(k => field.has(k))) out.push(...cluster.map(([x, z]) => [x, z, 'crystal']));
      else for (const [x, z] of cluster) blocked.delete(tileKey(x, z));
    }
  }
  frostCache.set(key, out);
  return out;
}
// Fixed scenery. The frost is not here: it only grows during the waves (`frostLayout`), so it never takes a tile from you.
export function decorTiles(areas) {
  const list = areas.flatMap(a => (DECOR[a] || []).map(([x, z, kind]) => [x, z, kind, a]));
  return new Map(list.map(([x, z, kind, area]) => [tileKey(x, z), { x, z, kind, area }]));
}
// Where the Escarcha grows while wave `save.wave + 1` lasts: never on what you have built, on machines nor on rubble.
export function frostLayout(save) {
  const tier = save.mission ? 0 : frostTier(save.wave + 1); if (!tier) return [];
  const areas = builtAreas(save), foot = machineFootprint(save), taken = new Set([...(save.structures || []).map(s => [s.x, s.z]), ...(save.lamps || []), ...(save.mines || []), ...(save.rubble || []).flatMap(id => rubbleTiles(id))].map(([x, z]) => tileKey(x, z)).concat(save.eaten || []));
  return frostTiles(areas, tier, activeHatches(save)).filter(([x, z]) => !taken.has(tileKey(x, z)) && !foot.has(tileKey(x, z))).map(([x, z]) => [x, z]);
}
export function entryTiles(save) {
  const out = new Set();
  for (const h of activeHatches(save)) for (const [x, z] of h.tiles) out.add(tileKey(x - h.nx, z - h.nz));
  for (const [x, z, nx, nz] of save.holes || []) out.add(tileKey(x - nx, z - nz));
  return out;
}
// Dijkstra from the ring round the reactor. `extra` maps tile keys to an added cost (Infinity = impassable).
// Maps over the floor in one flat list each (a number per tile). They read like a Map (get, has), but with thousands of tiles the real Maps were a good
// part of what a wave cost on a modest computer.
export const SIDE = GRID * 2 + 1, CELLS = SIDE * SIDE;
export class Field {
  constructor() { this.a = new Int16Array(CELLS).fill(-1); }
  get(k) { const v = this.a[k]; return v >= 0 ? v : undefined; }
  has(k) { return this.a[k] >= 0; }
}
const GRIDS = new WeakMap(), HARD = new Int16Array(CELLS), RINGS = [];
// 1 where there is floor.
export function floorGrid(floor) {
  let g = GRIDS.get(floor); if (g?.n === floor.size) return g.a;
  g = { n: floor.size, a: new Uint8Array(CELLS) }; for (const k of floor.keys()) g.a[k] = 1; GRIDS.set(floor, g); return g.a;
}
// The way to the reactor from every tile. extra: what each tile costs on top of the step (Infinity, it cannot be crossed).
export function costField(floor, extra = null) {
  const field = new Field(), a = field.a, g = floorGrid(floor); let left = 0;
  HARD.fill(0); if (extra) for (const [k, v] of extra) HARD[k] = v === Infinity ? -1 : v;
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) HARD[tileKey(x, z)] = -1;
  for (const r of RINGS) r.length = 0;
  const put = (k, d) => { a[k] = d; while (RINGS.length <= d) RINGS.push([]); RINGS[d].push(k); left++; };
  for (let i = -2; i <= 2; i++) for (const k of [tileKey(i, -2), tileKey(i, 2), tileKey(-2, i), tileKey(2, i)]) if (g[k] && HARD[k] >= 0 && a[k] < 0) put(k, 0);
  for (let d = 0; left > 0; d++) {
    const r = RINGS[d];
    for (let i = 0; i < r.length; i++) {
      const k = r[i]; left--; if (a[k] !== d) continue;
      for (let j = 0; j < 4; j++) { const n = j === 0 ? k + SIDE : j === 1 ? k - SIDE : j === 2 ? k + 1 : k - 1; if (!g[n] || HARD[n] < 0) continue; const nd = d + 1 + HARD[n]; if (a[n] < 0 || nd < a[n]) put(n, nd); }
    }
  }
  return field;
}
export function canPlace(save, x, z, type = 'pulse') {
  const areas = builtAreas(save), floor = floorTiles(areas), key = tileKey(x, z);
  if (!floor.has(key) || isCoreTile(x, z) || decorTiles(areas).has(key)) return false;
  if (machineFootprint(save).has(key)) return false;
  if ((save.rubble || []).some(id => rubbleTiles(id).some(([rx, rz]) => rx === x && rz === z))) return false;
  if (save.eaten?.includes(key)) return false;
  if (type === 'lamp') return !(save.lamps || []).some(([lx, lz]) => lx === x && lz === z);
  if (type === 'mine') return !(save.mines || []).some(([lx, lz]) => lx === x && lz === z) && !save.structures.some(s => s.x === x && s.z === z);
  if (save.structures.some(s => s.x === x && s.z === z)) return false;
  return !entryTiles(save).has(key);
}

// ---------- Economy and scaling ----------
// Both sides grow exponentially: creatures by ~7 % per wave, loot by ~7.5 %. The player's power grows with what they invest.
const P = (save, id) => (save.perks || {})[id] || 0;
export const maxLevel = save => 5 + 2 * (save.research.ingenieria || 0) + Math.floor(save.wave / 8);
// Barricades have their own lines: a higher level cap (Muralla), thorns, an electric shock that slows, and a blast when they fall.
export const wallMaxLevel = save => maxLevel(save) + 4 * Math.min(5, save.research?.muralla || 0);
export function wallPerks(save) {
  const R = id => save?.research?.[id] || 0;
  return { thorns: R('espinas') ? Math.min(0.6, 0.1 + 0.025 * R('espinas')) : 0, zap: R('electrica') ? Math.min(0.8, 0.15 + 0.03 * R('electrica')) : 0, boom: Math.min(1.25, 0.25 * R('trampa')) };
}
export function wallAbilities(save) {
  const p = wallPerks(save), out = [];
  if (save.research?.muralla) out.push({ name: 'Muralla', text: `las barricadas suben ${4 * save.research.muralla} niveles más que las torretas` });
  if (p.thorns) out.push({ name: 'Púas de cristal', text: `quien la golpea recibe ${Math.round(p.thorns * 100)} % del disparo de una torreta de su nivel` });
  if (p.zap) out.push({ name: 'Electrificada', text: `cada golpe suelta una descarga en área (${Math.round(p.zap * 100)} % de un disparo) que frena a los Vítreos` });
  if (p.boom) out.push({ name: 'Barricada trampa', text: `al caer explota con el ${Math.round(p.boom * 100)} % de su vida` });
  return out;
}
export const upgradeCost = (type, level, fu = 0) => fuseN(fu) * Math.round(STRUCTURES[type].cost * 1.2 * Math.pow(1.7, level - 1));
export const retiredWorth = (type, level) => { let t = RETIRED[type].cost; for (let l = 1; l < level; l++) t += Math.round(RETIRED[type].cost * 1.2 * Math.pow(1.7, l - 1)); return t; };
export const invested = (type, level, fu = 0) => { let t = STRUCTURES[type].cost; for (let l = 1; l < level; l++) t += upgradeCost(type, l); return t * fuseN(fu); };
// Selling or moving never loses money: you get everything back, minus whatever is still broken.
// Moving costs a little (8 % of what it is worth), so rearranging is a choice and not a free trick.
export const moveCost = (type, level, save = null, fu = 0) => (STRUCTURES[type].free || freeSell(save) ? 0 : Math.max(5, Math.round(invested(type, level, fu) * 0.08)));
// Building straight at a level costs exactly what building it and upgrading would.
export const buyCost = (type, level, fu = 0) => invested(type, level, fu);
// During the free-sell window after a rebirth (freeSell) selling gives back everything, broken or not, and moving is free.
export const sellValue = (s, save = null) => Math.floor(invested(s.type, s.lvl, s.fu) * (freeSell(save) ? 1 : Math.max(0, Math.min(1, s.hp))));
// Repairing costs 40 % of what the piece is worth, but never more than `cap` (REPAIR_CAP of what a wave of yours gives): levels cost
// ×1.7 each, so one rocket launcher of level 45 asked for 14 billion (Spanish billions) while a barricade asked for 6, and after a
// rebirth with the station kept that single launcher was worth 600 waves of income.
export const repairCost = (s, cap = Infinity) => Math.ceil(fuseN(s.fu) * Math.min(invested(s.type, s.lvl) * 0.4, cap) * (1 - Math.max(0, Math.min(1, s.hp))));
export const REPAIR_CAP = 0.04;
export const waveIncome = (n, save) => waveReward(n, save).scrap + killLoot(n, save).scrap;
// And all together never more than REPAIR_ALL of a wave's income, even with everything in ruins: each piece costs its share of that. With the
// cap per piece alone, 430 broken pieces at wave 327 were 17 waves of income (César: «tiene sentido que tengas la base más o menos bien para
// cada oleada»). repairK: what every price is multiplied by; `full` = what it would cost to put everything back from nothing.
export const REPAIR_ALL = 0.35;
export const repairK = (full, save) => Math.min(1, REPAIR_ALL * waveIncome(save.wave + 1, save) / Math.max(1, full));
export const repairCap = save => Math.max(50, REPAIR_CAP * waveIncome(save.wave + 1, save));
// Putting the eaten floor back: about a third of a wave's income for a hundred tiles.
export const floorRepairCost = (save, tiles) => Math.ceil(tiles * Math.max(5, 0.003 * waveIncome(save.wave + 1, save)));
const R = (save, id) => Math.pow(MULT[id], save.research[id] || 0);
export const globalDamage = save => R(save, 'sobrecarga') * R(save, 'trascendencia') * R(save, 'omega') * R(save, 'eco');
export const globalHp = save => R(save, 'trascendencia') * R(save, 'omega') * R(save, 'eco') * legacyK('casco', P(save, 'casco'));
export const opticsK = research => 1 + 2 * (1 - Math.pow(0.88, research.optica || 0)); // ever closer to ×3
export function structureStats(type, level = 1, research = {}, save = null, fu = 0) {
  const s = STRUCTURES[type], l = level - 1, g = (save ? globalDamage(save) : 1) * (evolved(type, research)?.dmg || 1), far = evolved(type, research)?.range || 1;
  const explosive = ['mortar', 'mine', 'rocket', 'crane'].includes(type) ? Math.pow(MULT.explosivos, research.explosivos || 0) : 1;
  return fuseStats({ ...s, hp: Math.round(s.hp * Math.pow(1.4, l) * Math.pow(MULT.blindaje, research.blindaje || 0) * (save ? globalHp(save) : 1) * relicK(save, 'turretHp') * momentum(save).hp * powK(save, type === 'wall' ? 'wallHp' : 'turretHp')),
    dmg: (s.dmg || 0) * Math.pow(1.45, l) * (!['mortar', 'mine', 'rocket'].includes(type) ? Math.pow(MULT.balistica, research.balistica || 0) : 1) * Math.pow(MULT.resonancia, research.resonancia || 0) * familyK(type, research) * harmonyK(type, research) * g * explosive * relicK(save, 'turretDmg') * momentum(save).dmg * powK(save, 'turretDmg'),
    range: ((s.range || 0) * far * (type === 'lamp' ? opticsK(research) : 1) + (['lamp', 'mine', 'shield', 'amplifier'].includes(type) ? 0 : Math.min(4, 0.25 * l))) * (['lamp', 'mine', 'shield', 'amplifier', 'medbay', 'beacon'].includes(type) ? 1 : powK(save, 'turretRange')),
    rate: (s.rate || 0) * (1 + Math.min(1, 0.05 * l)) * (1 + 0.06 * (research.servos || 0)) * powK(save, 'turretRate'), boost: type === 'amplifier' ? 0.4 + 0.05 * l : 0,
    heal: type === 'medbay' ? Math.min(0.07, 0.045 * (1 + 0.08 * l)) : 0, rateBoost: type === 'beacon' ? Math.min(0.6, 0.2 + 0.02 * l) : 0, rangeBoost: type === 'beacon' ? Math.min(2, 0.5 + 0.05 * l) : 0 }, type, fu);
}
// Robots that pull their weight (César, 21-12-2026: «en la 365 [...] apenas hacen daño y tengo un montón»). Measured on his game at wave 366:
// they were fighting 87 % of the time, but a level-62 soldier did a third of the real damage of a level-60 pulse turret: robots grew
// ×1.4 a level against ×1.45 for turrets, so the further you went the further behind they fell. Now damage grows ×ROBOT_GROW.dmg and
// life ×ROBOT_GROW.hp a level, and robots that live through waves rank up (robotRank): one star at 3 waves, up to five at 40, each
// RANK_K more damage and life. A robot that falls comes back as a recruit.
export const ROBOT_GROW = Object.freeze({ dmg: 1.43, hp: 1.345 }), RANK_AT = Object.freeze([3, 8, 15, 25, 40]), RANK_K = 0.08;
export const robotRank = age => RANK_AT.filter(a => (age || 0) >= a).length;
export const RANK_NAMES = Object.freeze(['Recluta', 'Curtido', 'Veterano', 'Élite', 'Héroe', 'Leyenda']);
export function robotStats(type, research = {}, save = null, lvl = 1, spec = null, age = 0) {
  // Robots no longer grow on their own with the waves: like turrets, they only get stronger with levels and research.
  // A little armour per wave keeps an old robot from being one-shot, nothing more.
  const r = ROBOTS[type], k = Math.pow(MULT.robotica, research.robotica || 0) * familyK(type, research), kh = familyHpK(type, research), g = save ? globalDamage(save) : 1, wh = 1;
  const sp = (spec && ROBOT_SPECS[type]?.[spec]) || {}, L = Math.max(1, lvl) - 1, rank = robotRank(age), vet = 1 + RANK_K * rank;
  return { ...r, spec: sp, lvl: Math.max(1, lvl), rank,
    hp: Math.round(r.hp * (k / familyK(type, research)) * kh * Math.pow(MULT.blindaje, research.blindaje || 0) * (save ? globalHp(save) : 1) * wh * Math.pow(ROBOT_GROW.hp, L) * vet * (sp.hp || 1) * relicK(save, 'robot') * momentum(save).hp * powK(save, 'robotHp')),
    dmg: (r.dmg || 0) * k * g * Math.pow(MULT.sincronia, research.sincronia || 0) * Math.pow(ROBOT_GROW.dmg, L) * vet * (sp.dmg || 1) * relicK(save, 'robot') * momentum(save).dmg * powK(save, 'robotDmg'), heal: r.heal ? Math.round(mechanicRate(L + 1, spec) * 1000) / 10 : 0, // % of the target's life per second
    rate: (r.rate || 0) * (1 + 0.04 * L) * (1 + 0.06 * (research.actuadores || 0)) * (sp.rate || 1), speed: r.speed * Math.min(1.6, 1 + 0.06 * L) * (sp.speed || 1) * relicK(save, 'speed') * powK(save, 'robotSpeed'), range: (r.range || 0) * (sp.range || 1),
    splash: sp.splash || r.splash || 0, taunt: (r.taunt || 0) * (sp.taunt || 1), pierce: Boolean(sp.pierce), slows: Boolean(sp.slow), half: Boolean(sp.half) };
}
// The whole life of a wave (what bench and simulator call `life`).
export const waveLife = (schedule, n) => schedule.reduce((t, e) => t + (e.extra ? 0 : 1) * (ENEMIES[e.type]?.hp || 0) * hpScale(n) * (e.hk || 1) * (e.elite ? 2.5 : 1) * (ENEMIES[e.type]?.boss ? bossHpK(n, e.type) : 1), 0);
// A squad marine is measured against the wave, not against a fixed curve: a whole squad chews a share of the wave's life every
// 90 s (squadShare: 10 % at first, towards SQUAD_SHARE with Escuadrones and favours), so the tower stays useful at any wave and never wins on its own.
export const SQUAD_SHARE = 0.3;
export const squadShare = save => { const rel = squadK(save) / 2.2; return (SQUAD_SHARE * rel) / (rel + 2); };
export function squadMarine(save, n, life) {
  const st = allyStats(save, n), k = squadK(save), rel = k / 2.2;
  return { dmg: Math.max(st.dmg * k, (squadShare(save) * (1 - 0.5 * thinned(n)) * life) / 90 / (squadSize(save) * st.rate)), hp: Math.max(st.hp * k, 500 * dmgScale(n) * rel) };
}
export function allyStats(save, wave) {
  const k = Math.pow(MULT.aliados, save.research.aliados || 0) * Math.pow(1.06, wave);
  const rk = relicK(save, 'ally'), mo = momentum(save);
  return { ...ALLY, hp: ALLY.hp * k * rk * mo.hp, dmg: ALLY.dmg * k * globalDamage(save) * rk * mo.dmg, count: 3 + Math.floor((save.research.aliados || 0) / 5) + (moduleLevel(save, 'radio') ? 1 : 0) };
}
// What the rifle can do with its research (the engine fires it, the simulator values it with rifleK).
// The armoury (César, 21-12-2026: «en equipo permitas modificar el arma a mano [...] que sea más precisa, o que tenga más cadencia, o que sus
// balas sean explosivas [...] que puedas ver un modelo 3D del arma e ir modificándolo»). Four slots, one part in each; every part trades
// something for something (none is simply better), opens at a wave and is bought once (half a wave of income); swapping is free between
// waves. Multipliers over the plain rifle: dmg, rate, spread (the shot's scatter), range (+tiles), speed (of the bullet); plus what it adds.
export const RIFLE_SLOTS = Object.freeze([['b', 'Cañón'], ['m', 'Munición'], ['s', 'Mira'], ['c', 'Cargador']]);
export const RIFLE_PARTS = Object.freeze({
  b: {
    estandar: { name: 'Cañón de serie', wave: 0, text: 'Equilibrado.' },
    largo: { name: 'Cañón largo', wave: 10, dmg: 1.25, rate: 0.85, spread: 0.5, range: 1.5, speed: 1.15, text: 'Más daño, más lejos y más preciso; dispara algo más despacio.' },
    corto: { name: 'Cañón recortado', wave: 20, dmg: 0.85, rate: 1.35, spread: 1.6, range: -1, text: 'Mucha más cadencia, a cambio de daño, precisión y alcance.' },
    doble: { name: 'Doble cañón', wave: 60, dmg: 0.7, twin: 1, text: 'Dos balas paralelas en cada disparo, cada una con algo menos de daño.' },
    gauss: { name: 'Riel Gauss', wave: 150, dmg: 1.15, rate: 0.7, pierce: 2, speed: 1.7, range: 1, text: 'Balas magnéticas que atraviesan a dos más; disparo lento.' },
  },
  m: {
    estandar: { name: 'Munición de serie', wave: 0, text: 'Balas normales.' },
    explosiva: { name: 'Balas explosivas', wave: 30, dmg: 0.8, splash: 1.2, splashK: 0.35, text: 'Cada bala revienta y daña alrededor; un poco menos de daño directo.' },
    perforante: { name: 'Balas perforantes', wave: 40, dmg: 0.95, pierce: 1, text: 'Atraviesan a un Vítreo más.' },
    criogenica: { name: 'Balas criogénicas', wave: 80, dmg: 0.9, chill: 1.4, text: 'Congelan: lo que tocan va a media velocidad un momento.' },
    incendiaria: { name: 'Balas incendiarias', wave: 120, dmg: 0.85, burn: 0.7, text: 'Prenden fuego: tres segundos más de daño (un 70 % de la bala) después del golpe.' },
    fragmentacion: { name: 'Fragmentación', wave: 200, dmg: 0.9, frag: 3, text: 'Si la bala mata, salen tres esquirlas hacia los de al lado.' },
  },
  s: {
    hierro: { name: 'Mira de hierro', wave: 0, text: 'La de siempre.' },
    holo: { name: 'Mira holográfica', wave: 15, spread: 0.4, range: 0.5, text: 'Mucha más precisión.' },
    telescopica: { name: 'Mira telescópica', wave: 50, range: 3, rate: 0.9, speed: 1.2, text: 'Apuntas mucho más lejos; algo menos de cadencia.' },
    termica: { name: 'Mira térmica', wave: 90, rate: 0.95, sees: true, hidden: 1.3, text: 'Ves y apuntas a acechadores y sombras, y les haces un 30 % más.' },
    tactica: { name: 'Mira táctica', wave: 250, rate: 0.92, crit: 0.12, critK: 3, text: 'Un 12 % de los disparos son críticos (×3).' },
  },
  c: {
    estandar: { name: 'Cargador de serie', wave: 0, text: 'El de siempre.' },
    tambor: { name: 'Cargador de tambor', wave: 25, rate: 1.25, spread: 1.3, text: 'Un 25 % más de cadencia, algo menos preciso.' },
    estabilizador: { name: 'Culata estabilizada', wave: 45, dmg: 1.05, spread: 0.6, rate: 0.95, text: 'Más precisión y un poco más de daño.' },
    condensador: { name: 'Condensador', wave: 100, rate: 0.95, charge: 6, text: 'Cada seis disparos, uno cargado que atraviesa la fila entera y revienta al final.' },
    refrigerado: { name: 'Refrigeración líquida', wave: 300, rate: 1.15, dmg: 1.05, text: 'Más cadencia y algo más de daño: lo mejor que hay, y lo más caro.' },
  },
});
export const RIFLE_DEFAULT = Object.freeze({ b: 'estandar', m: 'estandar', s: 'hierro', c: 'estandar' });
export const rifleBuild = save => ({ ...RIFLE_DEFAULT, ...(save?.rifle?.on || {}) });
export const partOwned = (save, slot, id) => RIFLE_PARTS[slot]?.[id] && (RIFLE_PARTS[slot][id].wave === 0 || (save?.rifle?.own || []).includes(`${slot}:${id}`));
export const partOpen = (save, slot, id) => (RIFLE_PARTS[slot]?.[id]?.wave || 0) <= Math.max(save?.best || 0, save?.wave || 0) + 1;
export const partCost = (save, slot, id) => (RIFLE_PARTS[slot]?.[id]?.wave ? Math.max(300, Math.round((id === 'refrigerado' ? 2 : 0.5) * waveIncome(Math.max(RIFLE_PARTS[slot][id].wave, (save?.wave || 0) + 1), save))) : 0);
// What the four parts do together.
export function rifleParts(save) {
  const b = rifleBuild(save), out = { dmg: 1, rate: 1, spread: 1, range: 0, speed: 1, pierce: 0, twin: 0, splash: 0, splashK: 0, chill: 0, burn: 0, frag: 0, sees: false, hidden: 1, crit: 0, critK: 1, charge: 0 };
  for (const [slot] of RIFLE_SLOTS) { const p = RIFLE_PARTS[slot][b[slot]] || {}; for (const k of ['dmg', 'rate', 'spread', 'speed']) if (p[k]) out[k] *= p[k]; for (const k of ['range', 'pierce', 'twin', 'chill', 'burn', 'frag']) if (p[k]) out[k] += p[k];
    if (p.splash) { out.splash = Math.max(out.splash, p.splash); out.splashK = Math.max(out.splashK, p.splashK); } if (p.sees) out.sees = true; if (p.hidden) out.hidden = p.hidden; if (p.crit) { out.crit = p.crit; out.critK = p.critK; } if (p.charge) out.charge = p.charge; }
  return out;
}
export function cleanRifle(input) {
  const on = {}, own = [...new Set((Array.isArray(input?.own) ? input.own : []).filter(k => typeof k === 'string' && (([sl, id]) => RIFLE_PARTS[sl]?.[id])(k.split(':'))))].slice(0, 40);
  for (const [slot] of RIFLE_SLOTS) { const id = input?.on?.[slot]; if (typeof id === 'string' && RIFLE_PARTS[slot][id] && (RIFLE_PARTS[slot][id].wave === 0 || own.includes(`${slot}:${id}`)) && id !== RIFLE_DEFAULT[slot]) on[slot] = id; }
  return own.length || Object.keys(on).length ? { on, own } : null;
}
export function rifle(save) {
  const R = id => save?.research?.[id] || 0, ab = Math.min(3, R('abanico')), ex = R('explosiva'), cg = Math.min(4, R('cargado')), P = rifleParts(save);
  return { rate: (1 + 0.4 * (1 - Math.pow(0.9, R('gatillo')))) * P.rate, spread: ab, sideK: 0.25, splash: Math.max(ex ? Math.min(1.6, 0.8 + 0.08 * ex) : 0, P.splash), splashK: Math.max(ex ? Math.min(0.3, 0.15 + 0.015 * ex) : 0, P.splashK),
    pierce: Math.min(3, R('perforante')) + P.pierce, bounce: Math.min(2, R('rebote')), chargeEvery: P.charge || (cg ? 8 : 0), chargeK: cg ? 3 * (1 + 0.1 * (cg - 1)) : P.charge ? 3 : 1,
    dmgK: P.dmg, scatter: P.spread, range: P.range, speed: P.speed, twin: P.twin, chill: P.chill, burn: P.burn, frag: P.frag, sees: P.sees, hidden: P.hidden, crit: P.crit, critK: P.critK };
}
// The rifle's damage against a crowd, against one shot of the plain rifle (for the simulator).
export function rifleK(save) {
  const r = rifle(save);
  return r.rate * r.dmgK * (1 + r.twin) * (1 + 0.1 * (1 / r.scatter - 1)) * (1 + r.spread * 2 * r.sideK * 0.45) * (1 + r.splashK * 2) * (1 + 0.25 * r.pierce) * (1 + 0.3 * r.bounce) * (1 + r.burn * 0.8) * (1 + r.crit * (r.critK - 1)) * (r.chargeEvery ? 1 + (r.chargeK * 2 - 1) / r.chargeEvery : 1);
}
export const playerDamage = save => 8 * R(save, 'calibre') * globalDamage(save) * relicK(save, 'player') * momentum(save).dmg; // (powK player is only for the rifle: the engine applies it to its bullets)
// Robots: 2 with the workshop, one more every 2 workshop levels, and 2 more per level of the "Hangar de robots" research.
export const robotCap = save => (moduleLevel(save, 'taller') ? 2 + Math.floor(moduleLevel(save, 'taller') / 2) + 2 * (save.research?.hangarrobots || 0) : 0);
// The command post (Mando): turret and robot statistics and mass upgrades.
export const MANDO_WAVE = 5;
// From this wave on you cannot pay to repair robots: only mechanics fix them (soldiers and each other). A destroyed robot is gone for good.
export const ROBOT_NO_REPAIR_WAVE = 30;
// Mechanics repair a share of the life of what they fix per second (not a fixed amount that grew without control and made
// anything they touched immortal): ~1.2 %/s at level 1 towards ~4 %/s, ×2 with Veloz. However many work on the same thing,
// it never gets more than MECH_CAP per second.
export const MECH_CAP = 0.05;
export const mechanicRate = (lvl = 1, spec = null) => 0.012 * (1 + 2.3 * (1 - Math.pow(0.94, Math.max(0, lvl - 1)))) * (ROBOT_SPECS.mechanic?.[spec]?.heal || 1);
// Robots that look after themselves: regeneration per second (share of their life) and the share paid to rebuild the fallen.
export const robotRegen = research => 0.04 * (1 - Math.pow(0.9, research?.autorreparacion || 0));
export const rebuildK = research => ((research?.reconstruccion || 0) ? 0.6 * Math.pow(0.85, research.reconstruccion - 1) : 1);
export const MAX_TRIES = 2; // first attempt + one retry
// The marine: faster and tougher with research.
export const playerSpeedK = save => (1 + 1.5 * (1 - Math.pow(0.94, save.research.zancada || 0))) * traderSpeed(save); // ever closer to +150 %
// The marine's life grows with the Vítreos' damage (a plain hit stays a slice of it), and with Exoesqueleto.
// Exoesqueleto used to multiply without end (×1.15 a level: ×820 at level 48), so nothing could ever bring the marine down.
export const EXO_MAX = 5, exoK = l => 1 + (EXO_MAX - 1) * (1 - Math.pow(0.9625, Math.max(0, l || 0)));
export const playerHpK = save => exoK(save.research.exoesqueleto) * Math.max(1, dmgScale((save.wave || 0) + 1) / 2);
// What a blow of a horde takes from the marine: the copies are 1/horde of the damage, and a crowd round you was a tickle.
// What you feel of it (the same idea as coreShare): Exoesqueleto and Coraza made a blow of wave 328 take 0.2-0.7 % of your life, so César went whole waves
// without dropping under 94 % and never raised the shield. From 60 (fully by 200) small blows are compressed upwards. And all the ordinary ones
// together never take more than YOU_PER_SEC a second: surrounded and still, you last about three seconds.
export const YOU_PER_SEC = 0.3, YOU_FEEL = 0.25, YOU_FEEL_EXP = 0.45, LEECH_PER_SEC = 0.04;
const lateK = n => Math.max(0, Math.min(1, (n - 60) / 140));
export const youFeel = (share, n) => (share <= 0 || share >= YOU_FEEL ? share : YOU_FEEL * Math.pow(share / YOU_FEEL, 1 + (YOU_FEEL_EXP - 1) * lateK(n)));
// Healing by itself after 4 s without a scratch: it was up to 26 % a second.
export const youRegen = save => 0.06 + 0.002 * Math.min(20, save.research?.exoesqueleto || 0);
// The shots that look for you (engine, aimAtYou): from AIM_FROM, every 11 s at first and every 7 from 400; three in a row of AIM_SHARE of your life each.
export const AIM_FROM = 100, AIM_SHARE = 0.26, aimEvery = n => 11 - 4 * Math.max(0, Math.min(1, (n - 100) / 300));
// How many of those that pass near you leave what they were doing and come for you.
export const youHunted = n => 0.35 * lateK(n);
// Down for longer each time in the same wave: 6, 9, 12… 20 s.
export const youDown = deaths => Math.min(20, 3 + 3 * Math.max(1, deaths));
export const youK = e => Math.pow(1 / Math.min(1, e?.hk || 1), 0.6);
// The reload of an ability with everything you have, never under its floor (COOL_FLOOR).
export const coolK = (save, id) => Math.max(COOL_FLOOR[id] || 0.4, Math.pow(0.93, save.research?.reflejos || 0) * relicK(save, 'cool') * powK(save, 'cool'));
// Coraza: less damage taken (up to 60 %). Sifón vital: each of your kills heals you a little (up to 3 % of your life).
export const marineArmor = save => 1 - 0.6 * (1 - Math.pow(0.9, save.research?.coraza || 0));
export const marineLeech = save => Math.min(0.03, 0.004 * (save.research?.sifon || 0));
// Built-in defences: every docked module from level 2, and the reactor from level 3, carry a gun that grows with them.
export const MODULE_GUN_LEVEL = 2, REACTOR_GUN_LEVEL = 3;
export function moduleGun(save, id) {
  const lvl = id === 'reactor' ? save.reactor - REACTOR_GUN_LEVEL + 1 : moduleLevel(save, id) - MODULE_GUN_LEVEL + 1;
  if (lvl < 1 || (id !== 'reactor' && !MODULES[id])) return null;
  // Half a pulse level per module level (it was two, plus ×1.5–2 damage: a level-28 reactor gun was a level-54 pulse that did
  // 99.9 % of the damage from wave ~100 on, measured on the engine; and since the reactor levels up cheaper than turrets, one
  // concentrated gun ended up beating a whole spread-out defence). Now it is one decent turret more, not an army.
  const st = structureStats('pulse', Math.min(500, Math.max(1, Math.floor(lvl / 2))), save.research, save);
  return { lvl, dmg: st.dmg * (id === 'reactor' ? 1.2 : 1), rate: 2 + Math.min(3, lvl * 0.15), range: 7 + Math.min(4, lvl * 0.2) };
}
// The workshop sets how far robots can level up, and Ingeniería adds to it as it does for turrets (otherwise late in the game
// robots fall hopelessly behind turrets).
export const robotMaxLevel = (tallerLvl, research = {}) => 3 + 2 * tallerLvl + 2 * (research?.ingenieria || 0);
// Energy: the reactor's, plus what the station learns to draw by itself as your record grows: one every four waves from 100 and, from 350,
// three more every five. Reactor levels cost ×1.6 each, so late on five more units were several waves of income and nothing new ever fitted.
export const wavePower = best => Math.floor(Math.max(0, best - 100) / 4) + Math.floor(0.6 * Math.max(0, best - 350));
// Energy jumps (César, 21-12-2026: «saltos de energía para poner nuevas torretas y demás que tengan sentido con respecto a los monstruos»).
// Each milestone you beat (every 50 waves from 100) the reactor takes in what is coming: 6 + 2 per kind of new creature in the following
// 50 waves (between 8 and 24), announced with the names of those creatures. Counted by record: nobody loses it by going back.
export const JUMP_FROM = 100, JUMP_EVERY = 50;
export const comingFoes = m => Object.keys(ENEMIES).filter(id => !ENEMIES[id].boss && !ENEMIES[id].frigate && !id.startsWith('sp_') && ENEMIES[id].from > m && ENEMIES[id].from <= m + JUMP_EVERY);
const jumpMemo = new Map();
export const jumpSize = m => { if (m > 2600) return 8; if (!jumpMemo.has(m)) jumpMemo.set(m, Math.max(8, Math.min(24, 6 + 2 * comingFoes(m).length))); return jumpMemo.get(m); };
export const energyJumps = best => { let t = 0, m = JUMP_FROM; for (; m <= Math.min(best, 2600); m += JUMP_EVERY) t += jumpSize(m); if (best > 2600) t += 8 * Math.floor((Math.min(best, 1e7) - m) / JUMP_EVERY + 1); return t; };
// Every module that docks brings its own power (César: «los nuevos acoples [...] deben venir con mucha energía extra ya que si no no hay
// forma de defenderlos»): what it gives at level 1, and 2 more per level (up to +60).
export const MODULE_POWER = Object.freeze({ asalto: 40, canon: 45, colmena: 45, arsenal: 45, capilla: 45, cripta: 45, puente: 45 });
export const moduleEnergy = save => { let t = 0; for (const [id, p] of Object.entries(MODULE_POWER)) { const l = save?.modules?.[id] || 0; if (l > 0) t += p + Math.min(60, 2 * (l - 1)); } return t; };
// From wave 400 (César: «a partir de la oleada 400 todas las torretas deben costar 1 de energía, y deberían estar todas igual de chetadas»)
// every structure that used energy uses 1, and the lab's Armonía brings each turret's damage up to what the biggest ones do at the same
// level (PARITY_FULL at full Armonía; a pulse turret was a fifth of a rocket launcher, which cost five).
export const PARITY_WAVE = 400;
export const parityOn = save => Boolean(save && !save.mission && (save.wave || 0) + 1 >= PARITY_WAVE);
export const structPower = (type, save, fu = 0) => { const p = STRUCTURES[type]?.power || 0; return (p > 0 && parityOn(save) ? 1 : p) * fuseN(fu); };
export const PARITY_FULL = Object.freeze({ pulse: 5, flame: 3.5, arc: 2.6, mortar: 1.6, laser: 1.6, rail: 1.3, rocket: 1 });
export const harmonyK = (type, research) => { const L = research?.armonia || 0, f = PARITY_FULL[type]; return L && f ? 1 + (f - 1) * (1 - Math.pow(0.86, L)) : 1; };
export const powerParts = save => save.mission ? { reactor: 10 + 5 * (save.reactor - 1), record: 0, jumps: 0, modules: 0 } : { reactor: 10 + 5 * (save.reactor - 1), record: wavePower(Math.max(save.best || 0, save.wave || 0)), jumps: energyJumps(Math.max(save.best || 0, save.wave || 0)), modules: moduleEnergy(save) };
export const powerCap = save => { const p = powerParts(save); return p.reactor + p.record + p.jumps + p.modules; };
export const powerUsed = save => save.structures.reduce((t, s) => t + structPower(s.type, save, s.fu), 0) + save.robots.reduce((t, r) => t + ROBOTS[r.type].power, 0);
export const coreMaxHp = save => Math.round(CORE_HP * Math.pow(1.3, save.reactor - 1) * R(save, 'nucleo') * globalHp(save) * relicK(save, 'core') * momentum(save).hp * powK(save, 'core'));
export const reactorCost = lvl => ({ scrap: Math.round(200 * Math.pow(1.6, lvl - 1)), shards: lvl >= 4 ? Math.ceil(Math.pow(1.35, lvl - 3)) : 0 });
export const moduleCost = (id, lvl) => ({ scrap: Math.round(MODULES[id].cost * Math.pow(1.7, lvl)), shards: lvl >= 2 ? Math.ceil(Math.pow(1.45, lvl)) : 0 });
export const coreRepairCost = (save, hpFrac) => Math.ceil(80 * lootScale(save.wave + 1) * (1 - hpFrac));
export const machineRepairCost = (hpFrac, wave = 1) => Math.ceil(100 * lootScale(wave) * (1 - hpFrac));
export const hatchRepairCost = (lvl, hpFrac, cap = Infinity) => Math.ceil(Math.min(hatchUpgradeCost(lvl) * 0.5, cap) * (1 - hpFrac));
// Growth of creature life per wave, by stretches of 100 waves. Fitted with tools/deriva-sim/sim.mjs so that every kind of player
// sees its margin shrink at the same steady pace (no flat stretches where a small boost skips hundreds of waves).
const HP_STEPS = [[1, 1.07], [15, 1.1], [50, 1.0917], [100, 1.1109], [150, 1.094], [200, 1.1206], [250, 1.0817], [300, 1.102], [350, 1.0906], [400, 1.0979], [450, 1.0895], [500, 1.1415], [550, 1.0957], [600, 1.0969], [650, 1.1046], [700, 1.0959], [750, 1.0979], [800, 1.0954], [850, 1.0948], [900, 1.1036], [950, 1.0965], [1000, 1.1491], [1050, 1.1344], [1100, 1.0998], [1150, 1.1002], [1200, 1.0987], [1250, 1.1026], [1300, 1.1009], [1350, 1.1005], [1400, 1.1028], [1450, 1.1028], [1500, 1.1071], [1550, 1.091], [1600, 1.1079], [1650, 1.0881], [1700, 1.1023], [1750, 1.105], [1800, 1.1011], [1850, 1.1016], [1900, 1.102], [1950, 1.0896], [2000, 1.1168], [2100, 1.0891]];
// Threat jumps: every 25 waves from wave 50 the Vítreos jump up at once. Between jumps the curve is flatter, so what you
// feel is a wall every 25 waves that you have to prepare for.
export const THREAT_STEP = 25;
// Optional extra climb per wave from LEGACY_FROM (kept at 1: the fitted HP_STEPS already do that job).
const LEGACY_WALL = 1.0, LEGACY_FROM = 100;
export const threatLevel = n => Math.floor((n - 1) / THREAT_STEP);
export const isThreatJump = n => n > 2 * THREAT_STEP && n % THREAT_STEP === 1;
// The first jump comes at wave 50: the first fifty waves are for learning.
// They come on the wave after (51, 76, 101… 301): on a boss's wave the wall is the boss, and once it falls everything goes up a step.
const threatK = (n, base, jump) => { const m = n - 1; return m < 2 * THREAT_STEP ? 1 : base * Math.pow(jump, 1 + Math.floor(m / THREAT_STEP) - m / THREAT_STEP); };
// The squeeze (December 2026). Sepress reached wave 262 in one run with a defence that the real engine showed untouchable:
// 40× the creatures' life and nothing broke, because a wall of barricades, level-35 hatches and an army of mechanics
// repaired everything faster than the Vítreos could hit. What decides a fight late on is their damage against your repairs,
// so from wave 80 both climb on top of the fitted curve. Measured on the engine with his save at 262: life ×3 / damage ×20
// costs him 25 pieces, ×4 / ×40 he holds by a hair (199 pieces and 35 robots lost), ×6 / ×60 he loses.
// Knots [wave, life ×, damage ×], log-linear between them, and after the last one an exponential climb that never stops
// (+0,8 % life and damage per wave, ×2,2 every 100 waves on top of the curve). Until December 2026 the curve went flat
// between 300 and 600: past the Leviatán a good player was never in danger again until ~750. Now a player like Sepress
// (skill ≈ 0,93) walls around 300 and each rebirth takes him ~50 waves further (fitted with simulateCareer); the optimal
// player without legacy walls around 350.
// December 2026: 262-299 up to ×1.4 tougher. The two players who got to 283 had the reactor untouched for 15-25 waves in a row.
// And all of it up again from wave 20 (César: «que cada ronda haya que currársela»): in 9 of every 10 waves played without god mode
// the reactor was never touched, and Sepress, standing still, held 292 with everything ×1.4.
export const RAMP = [[20, 1, 1], [80, 1.15, 1.25], [262, 5.5, 55], [284, 9.8, 97], [300, 10.6, 102]];
// After the last point it goes on growing by a rate per wave: [from, life, blows]. Until December 2026 it was 1.7 % for ever, and that ran away:
// the life of a wave grew 11.5 % per wave while what a wave pays buys 7.7 % more damage, so nobody could ever get past 450-480 however
// many times they fell, and at 1000 the gap was ×10¹¹. Now it presses hard up to 380, gives ground while the veterancy of earlier runs wears off,
// and from 500 on it stays a hair over what you can buy: every wave as tight as the last (tools/deriva-sim, careers of the best players).
export const RAMP_AFTER = Object.freeze([[300, 1.017, 1.017], [380, 0.985, 1.005], [495, 1.035, 1.02], [560, 0.998, 1.002]]);
const rampTail = (n, k) => { let v = 1; for (let i = 0; i < RAMP_AFTER.length; i++) { const from = RAMP_AFTER[i][0], to = Math.min(n, RAMP_AFTER[i + 1]?.[0] ?? n); if (to > from) v *= Math.pow(RAMP_AFTER[i][k], to - from); } return v; };
const rampMemo = new Map();
// On top of the squeeze, since 29-12-2026 (César: «que la dificultad sea bien alta, debería hacer falta renacer, fusionar torretas y ser un tío listo pensando
// cómo poner las cosas»): in three days 67 waves of 67 were won, most with the reactor untouched. [wave, life, blows], measured in the real engine with the games of
// that day: whoever neither fuses nor falls stops, whoever does goes on. Bosses are left out (setpieces.js, soloLife): they were a wall already.
export const EDGE = Object.freeze([[30, 1, 1], [70, 2.5, 2], [110, 6, 3.6], [240, 7, 4], [300, 12, 6.5], [340, 12, 6.5], [370, 7, 4.5], [400, 12, 6.5]]);
export function edge(n) {
  if (n <= EDGE[0][0]) return { hp: 1, dmg: 1 }; for (let i = 0; i < EDGE.length - 1; i++) { const [a, ha, da] = EDGE[i], [b, hb, db] = EDGE[i + 1]; if (n <= b) { const t = (n - a) / (b - a); return { hp: ha * (hb / ha) ** t, dmg: da * (db / da) ** t }; } }
  const l = EDGE[EDGE.length - 1]; return { hp: l[1], dmg: l[2] };
}
export function ramp(n) {
  if (n <= RAMP[0][0]) return { hp: 1, dmg: 1 };
  if (rampMemo.has(n)) return rampMemo.get(n);
  let out;
  const last = RAMP[RAMP.length - 1];
  if (n >= last[0]) out = { hp: last[1] * rampTail(n, 1), dmg: last[2] * rampTail(n, 2) };
  else for (let i = 0; i < RAMP.length - 1; i++) {
    const [a, ha, da] = RAMP[i], [b, hb, db] = RAMP[i + 1];
    if (n <= b) { const t = (n - a) / (b - a); out = { hp: Math.exp(Math.log(ha) + t * Math.log(hb / ha)), dmg: Math.exp(Math.log(da) + t * Math.log(db / da)) }; break; }
  }
  if (rampMemo.size > 6000) rampMemo.clear(); rampMemo.set(n, out); return out;
}
// From 400 every turret costs 1 and Armonía levels them up: with ninety turrets more César's game had ×1.6 to spare where it had none before
// (field-bench, 21-12-2026). The Vítreos catch up little by little while the station fills: ×1.6 of life at 460.
const parityHp = n => 1 + 0.6 * Math.max(0, Math.min(1, (n - 400) / 60));
export const hpScale = n => ramp(n).hp * edge(n).hp * hpScaleBase(n) * parityHp(n);
// The reactor feels only the square root of the squeeze: losing should come from a defence that breaks, not from one leak.
export const coreRampK = n => Math.sqrt(ramp(n).dmg * edge(n).dmg);
// What a blow takes from the reactor, as a share of its life. Reactor levels multiply its life ×1.3 and Escudo del reactor ×1.15, with no
// end: at wave 328 an ordinary hit took 0,00008 % (a million and a half hits to bring it down), so a horde could live on top of it. From
// wave 60 (fully by 200) what is under CORE_FEEL is compressed: a tougher reactor still lasts longer, but a crowd on it is felt.
export const CORE_FEEL = 0.002, CORE_FEEL_EXP = 0.36;
// The reactor under attack (César, 21-12-2026: «20 bichos pegándole al reactor, que apenas les baje la vida a ellos ni al reactor y nos
// quedemos ahí como lelos»). At wave 366 his ten mechanics healed it faster than twenty Vítreos hurt it, and nothing near it could hurt them.
// While somebody is at it: it heals at most CORE_HEAL_CAP a second from everything together, a crowd bites harder (coreCrowdK, up to ×3 with
// 27 of them) and it discharges on whoever is at it (corePulse: a share of their life, more often the more there are, a little more with
// reactor levels). Everybody in the station goes for them first (engine: coreIn, and the pickers of robots, marines and mercenaries).
// Every cure a Vítreo gets (singers, regeneration, corruption, blood moon, monoliths, healers, bites) comes out of the same purse, because each
// singer healed 4 % of a life a second to everybody around, other singers too: ten together were 40 % a second and the wave never ended
// (César, 23-12-2026: «se curan tanto que se vuelve una oleada infinita»). rate: share of its life a second; life: share in its whole life.
export const MEND = Object.freeze({ rate: 0.025, life: 0.5, bossRate: 0.004, bossLife: 0.25 });
// The end of a wave: measured on his 372, five tough Vítreos and four turrets left went on for ten minutes without either side winning. `after`
// seconds since the last one came in (an ordinary wave is over by then) those left stop healing, everything bites them deeper each second,
// they crumble by themselves and they bite the reactor harder. Bosses crumble much later and only by being hit.
export const WEAR = Object.freeze({ after: 110, rush: 26, boss: 170 });
export const wearK = t => (t > 0 ? 1 + (t / 12) ** 1.5 : 1), wearShare = t => Math.max(0, t) * 0.0004, wearBite = t => 1 + Math.min(2, Math.max(0, t) / 35);
export const CORE_HEAL_CAP = 0.006, SIEGE_SECS = 1.5;
export const coreCrowdK = n => 1 + Math.min(2, 0.08 * Math.max(0, n - 2));
export const corePulse = (lvl, n) => ({ every: Math.max(1.4, 3.6 - 0.12 * n), share: 0.06 + 0.04 * (1 - Math.pow(0.96, Math.max(0, (lvl || 1) - 1))), radius: 6.5 });
export const coreShare = (share, n) => { if (share <= 0 || share >= CORE_FEEL) return share; const k = Math.max(0, Math.min(1, (n - 60) / 140)), x = 1 + (CORE_FEEL_EXP - 1) * k; return CORE_FEEL * Math.pow(share / CORE_FEEL, x); };
const hpScaleBase = n => { let log = 0; for (let i = 0; i < HP_STEPS.length; i++) { const [from, g] = HP_STEPS[i], to = HP_STEPS[i + 1]?.[0] ?? Infinity; if (n > from) log += (Math.min(n, to) - from) * Math.log(g); } return Math.exp(log) * (1 + n / 150) * (1 + 1.2 * Math.min(1, (n - 1) / 80)) * threatK(n, n < 100 ? 1.1 : 1.25, n < 100 ? 1.3 : 1.35) * Math.pow(LEGACY_WALL, Math.max(0, n - LEGACY_FROM)); }; // tougher from wave 1 to 30, then twice as tough, plus the threat jumps
// How much harder the Vítreos hit your turrets and robots (not you, the reactor or the hatches). Research, levels and
// legacy make a good player's turrets grow much faster than the Vítreos' damage; without this, from wave ~300 nothing
// ever broke. Fitted with tools/deriva-sim/sim.mjs so that a well-kept turret of a top player takes ~40 average hits.
const BREAK_STEPS = [[60, 1.014], [300, 1.0152], [400, 1.0199], [500, 1.0337], [600, 1.0191], [700, 1.0223], [800, 1.0212], [900, 1.0141], [1000, 1.0551], [1100, 1.0279], [1200, 1.0167], [1300, 1.0097], [1400, 1.0391], [1500, 1.0642], [1600, 1.0208]];
const breakMemo = new Map();
export const breakK = n => {
  if (n <= BREAK_STEPS[0][0]) return 1;
  if (breakMemo.has(n)) return breakMemo.get(n);
  let log = 0;
  for (let i = 0; i < BREAK_STEPS.length; i++) { const [from, g] = BREAK_STEPS[i], to = BREAK_STEPS[i + 1]?.[0] ?? Infinity; if (n <= from) break; log += (Math.min(n, to) - from) * Math.log(g); }
  const v = Math.exp(log); if (breakMemo.size > 5000) breakMemo.clear(); breakMemo.set(n, v); return v;
};
export const dmgScale = n => ramp(n).dmg * edge(n).dmg * Math.pow(1.057, n - 1) * (1 + Math.min(1, (n - 1) / 25)) * threatK(n, 1.15, 1.5);
export const lootScale = n => Math.pow(1.075, n - 1) * (n <= 8 ? 2 : 1);
export const shardScale = n => Math.pow(1.05, n - 1);
export const eliteChance = n => (n < 10 ? 0 : Math.min(0.35, (n - 9) * 0.015 + corruption(n) * 0.02));
export const killScrap = (type, wave, save, elite = false) => Math.max(1, Math.round(ENEMIES[type].scrap * lootScale(effWave(save, wave)) * (!save.mission && waveTheme(wave)?.id === 'chatarra' ? 2 : 1) * (1 + 0.1 * (save.research.reciclaje || 0)) * legacyK('chatarrero', P(save, 'chatarrero')) * (elite ? 3 : 1) * relicK(save, 'scrap') * momentum(save).loot * powK(save, 'loot') * alertLoot(save)));
export const killShards = (type, wave, elite = false) => { const d = ENEMIES[type]; const base = (d.shard || 0) + (elite ? 1 : 0); return base ? base * shardScale(wave) : 0; };
export const waveReward = (n, save) => ({
  scrap: Math.round((70 * lootScale(effWave(save, n)) + 60 * moduleLevel(save, 'refineria') * lootScale(effWave(save, n))) * legacyK('chatarrero', P(save, 'chatarrero')) * momentum(save).loot * powK(save, 'loot')),
  shards: Math.round(((2 + (n <= 8 ? 2 : 0)) * shardScale(effWave(save, n)) + effWave(save, n) / 4) * relicK(save, 'shards') * momentum(save).loot * powK(save, 'shards') * chapelK(save)),
  memory: memoryFor(n),
});
// How far ahead the game shows what is coming: a little at first, more as you go (wave 25 sees the radio at 100).
export const horizon = n => Math.max(n + 10, n * 4);
export const moduleVisible = (save, id) => moduleLevel(save, id) > 0 || (!MODULES[id].auto && save.wave + 1 >= Math.floor(MODULES[id].unlock / 4));
// First run only (no record, no legacy): a few steps over the first waves that you must do to go on, so you learn by doing.
export const TUTORIAL = Object.freeze([
  { id: 'build', wave: 1, text: 'Construye una torreta de pulso: pulsa el botón 1 de la barra de abajo y haz clic en el suelo, cerca de la entrada del hangar (el círculo azul).', hl: '[data-act="tool"][data-arg="pulse"]', done: s => s.structures.some(x => x.type !== 'wall'), cost: () => STRUCTURES.pulse.cost },
  { id: 'two', wave: 1, text: 'Pon una segunda torreta. Cuantas más cubran la entrada, mejor.', hl: '[data-act="tool"][data-arg="pulse"]', done: s => s.structures.filter(x => x.type !== 'wall').length >= 2, cost: () => STRUCTURES.pulse.cost },
  { id: 'go', wave: 1, text: '¡Listo! Pulsa «Siguiente oleada». Tu marine dispara solo: muévete con WASD (o el joystick) para ayudar.', hl: '[data-act="next"]', done: s => s.wave >= 1 },
  { id: 'upgrade', wave: 2, text: 'Mejora una torreta: haz clic en ella y pulsa «Mejorar». Más nivel = más daño y más vida.', hl: '', done: s => s.structures.some(x => x.lvl >= 2), cost: () => 60 },
  { id: 'dock', wave: 2, text: 'Acopla el taller: abre «Estación» (tecla M) y pulsa «Acoplar». Trae robots y una zona nueva.', hl: '[data-act="panel"][data-arg="station"]', done: s => moduleLevel(s, 'taller') > 0, cost: () => MODULES.taller.cost },
  { id: 'robot', wave: 3, text: 'Fabrica un robot en el taller (tecla T). Te sigue y pelea a tu lado.', hl: '[data-act="panel"][data-arg="taller"]', done: s => s.robots.length > 0, cost: () => ROBOTS.soldier.cost },
  { id: 'wall', wave: 4, text: 'Pon barricadas delante de tus torretas (botón de la barricada; arrastra para hacer una línea). Los Vítreos se paran a romperlas.', hl: '[data-act="tool"][data-arg="wall"]', done: s => s.structures.some(x => x.type === 'wall'), cost: () => STRUCTURES.wall.cost },
  { id: 'lab', wave: 5, text: 'Acopla el laboratorio (Estación, M) e investiga algo con esquirlas (Laboratorio, L).', hl: '[data-act="panel"][data-arg="station"]', done: s => Object.keys(s.research || {}).length > 0, cost: () => MODULES.lab.cost },
]);
export const tutorialOn = save => !save.tutOff && !save.mission && (save.best || 0) <= 6 && !save.legacy && !Object.keys(save.perks || {}).length;
// The step you are on (null when there is nothing to do now), and whether you can already afford it.
export function tutorialStep(save) {
  if (!tutorialOn(save)) return null;
  const n = save.wave + 1, i = TUTORIAL.findIndex(t => t.wave <= n && !t.done(save));
  if (i < 0) return TUTORIAL.every(t => t.done(save)) ? null : null;
  const t = TUTORIAL[i]; return { ...t, index: i, total: TUTORIAL.length, affordable: !t.cost || save.scrap >= t.cost() };
}
export function moduleState(save, id) {
  if (moduleLevel(save, id) > 0) return 'built';
  return !MODULES[id].auto && save.wave >= MODULES[id].unlock && (!MODULES[id].needs || moduleLevel(save, MODULES[id].needs) > 0) ? 'available' : 'locked';
}
// Everything that opens at a given wave (banners, the progress timeline and the tests use it).
// ---------- Relics ----------
// Something new every 10 waves, forever: a relic with a small bonus that stacks. They count from your record,
// so starting over never takes them away. Every 100 waves the list starts again one tier higher.
export const RELICS = Object.freeze([
  { id: 'filo', name: 'Filo de cristal', key: 'turretDmg', k: 0.03, text: '+3 % de daño de las torretas' },
  { id: 'coraza', name: 'Coraza de casco', key: 'turretHp', k: 0.04, text: '+4 % de vida de las torretas' },
  { id: 'chip', name: 'Chip de mando', key: 'robot', k: 0.04, text: '+4 % de daño y vida de los robots' },
  { id: 'latido', name: 'Latido del reactor', key: 'core', k: 0.05, text: '+5 % de vida del reactor' },
  { id: 'botin', name: 'Garfio de chatarrero', key: 'scrap', k: 0.03, text: '+3 % de chatarra por baja' },
  { id: 'prisma', name: 'Prisma roto', key: 'shards', k: 0.04, text: '+4 % de esquirlas por oleada' },
  { id: 'gatillo', name: 'Gatillo de Vera', key: 'player', k: 0.05, text: '+5 % de daño de tu rifle' },
  { id: 'insignia', name: 'Insignia Halcón', key: 'ally', k: 0.05, text: '+5 % de daño y vida de los marines aliados' },
  { id: 'reloj', name: 'Reloj parado', key: 'cool', k: 0.02, text: '−2 % de recarga de tus habilidades' },
  { id: 'rueda', name: 'Rueda de inercia', key: 'speed', k: 0.02, text: '+2 % de velocidad de los robots' },
]);
export function relicAt(n) {
  if (n < 10 || n % 10) return null;
  const i = n / 10 - 1, r = RELICS[i % RELICS.length], tier = Math.floor(i / RELICS.length) + 1;
  return { ...r, tier, name: tier > 1 ? `${r.name} ${tier}` : r.name };
}
// Relics you hold: one for every 10 waves of your record (you have relic 10k once your next wave would be 10k).
export const relicCount = save => Math.floor(((save?.best || 0) + 1) / 10);
export function relicK(save, key) {
  if (!save) return 1;
  const n = relicCount(save), L = RELICS.length, i = RELICS.findIndex(r => r.key === key);
  if (i < 0 || !n) return 1;
  const times = Math.floor(n / L) + (i < n % L ? 1 : 0);
  return key === 'cool' ? Math.max(0.5, 1 - RELICS[i].k * times) : 1 + RELICS[i].k * times;
}
export function unlocksAt(n) {
  const out = [];
  const relic = relicAt(n); if (relic) out.push(`Reliquia: ${relic.name} (${relic.text})`);
  for (const [, r] of Object.entries(RESEARCH)) if (r.wave === n) out.push(r.name);
  for (const [, e] of Object.entries(ENEMIES)) if (e.from === n && !e.boss && !e.spRole && !e.encounter) out.push(`Enemigo: ${e.name}`);
  for (const [, e] of Object.entries(ENEMIES)) if (e.boss && e.from === n && !e.encounter) out.push(`Jefe: ${e.name}`);
  for (const m of MUTATIONS) if (m.from === n) out.push(`Mutación: ${m.name}`);
  for (const h of HATCHES) if (h.from === n) out.push(`Brecha nueva: ${h.name}`);
  for (const [, e] of Object.entries(EVENTS)) if (e.from === n) out.push(e.name);
  for (const [, c] of Object.entries(CALLS)) if (c.from === n) out.push(`Radio: ${c.name}`);
  for (const [, m] of Object.entries(MISSIONS)) if (m.from === n) out.push(`Misión: ${m.name}`);
  for (const [, m] of Object.entries(MODULES)) if (m.unlock === n && n > 5) out.push(`Módulo: ${m.name}`);
  for (const e of ERAS) if (e.from === n && n > 1) out.push(`Era: ${e.name}`);
  if (FROST_TIERS.includes(n) && n > 200) out.push('La escarcha avanza');
  for (const e of STATION_EVENTS) if (e.from === n) out.push(`Suceso: ${e.name}`);
  for (const [, t] of Object.entries(THEMES)) if (t.from === n) out.push(`Oleada temática: ${t.name}`);
  if (n === DETACH_WAVE + 15) out.push('Desacoples de módulos');
  if (n === IRRUPT_FROM) out.push('Irrupciones');
  const sp = setPieceFor(n); if (sp) out.push(`Hito: ${sp.name}`);
  const en = encounterFor(n); if (en) out.push(`Encuentro: ${en.name}`);
  const sb = soloBossFor(n); if (sb) out.push(`Solo él: ${sb.name}`);
  const va = variantFor(n); if (va) out.push(`Variante: ${va.name}`);
  return out;
}
export const milestones = () => [...new Set([...Object.values(RESEARCH).map(r => r.wave), ...Object.values(ENEMIES).map(e => e.from), ...MUTATIONS.map(m => m.from), ...HATCHES.map(h => h.from),
  ...Object.values(EVENTS).map(e => e.from), ...Object.values(CALLS).map(c => c.from), ...Object.values(MISSIONS).map(m => m.from), ...ERAS.map(e => e.from), ...FROST_TIERS, ...Array.from({ length: 200 }, (_, i) => (i + 1) * 10)].filter(n => n > 1))].sort((a, b) => a - b);

// ---------- Endless waves ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// On a boss's wave the horde is this share of a normal one: the wall is the boss (wave 300 is also a threat jump, and the horde
// alone wiped out Sepress's robots before he could shoot at the Leviathan). What the missing ones would have left, the boss drops.
export const MILESTONE_HORDE = 0.4;
// Bosses come only every 50 waves (César, December 2026: «jefes solo cada 50 rondas, pero que sean muros de verdad»). On those waves
// the milestone brings one of the ordinary ones as its escort (the newest, on its debut); El Peregrino nobody.
export const bossesFor = n => {
  if (!n || n % 50 || soloBossFor(n)) return [];
  const sp = setPieceFor(n), lead = sp?.base, open = BOSS_ORDER.filter(b => ENEMIES[b].from <= n && b !== lead && b !== sp?.kin), i = n / 50 - 1, debut = open.find(b => ENEMIES[b].from === n), escort = debut || open[i % open.length];
  return escort ? [escort] : [];
};
// ---------- Meteors ----------
// A meteor cuts a corridor with a line of rubble across it. Rubble blocks you and your robots (not the crawling Vítreos) until you clear it.
export const CORRIDORS = Object.freeze({ wcor: 'x', ncor: 'z', scor: 'z', ecor: 'x', rdcor: 'z' });
export function rubbleTiles(id) {
  const a = AREAS[id], axis = CORRIDORS[id], out = []; if (!a || !axis) return out;
  if (axis === 'x') { const x = Math.round((a.x0 + a.x1) / 2); for (let z = a.z0; z <= a.z1; z++) out.push([x, z]); }
  else { const z = Math.round((a.z0 + a.z1) / 2); for (let x = a.x0; x <= a.x1; x++) out.push([x, z]); }
  return out;
}
// ---------- Boardings ----------
// Pirates (from 150) and the Church of the Crystal (from 300) dock against the hull, blow a hole and send a squad in.
export function boardingsFor(n, save = null) {
  if (soloBossFor(n)) return [];
  const out = [], walls = Math.min(3, (save?.research?.mamparos || 0)), grow = Math.floor(n / 150);
  if (n >= 150 && n % 10 === 3) for (let i = 0; i < 1 + Math.floor((n - 150) / 250); i++) out.push({ faction: 'pirates', squad: [...Array(Math.max(2, 4 + grow - walls)).fill('pirate'), 'raider', ...(n % 40 === 3 && i === 0 ? ['captain'] : [])] });
  if (n >= 300 && n % 15 === 8) for (let i = 0; i < 1 + Math.floor((n - 300) / 300); i++) out.push({ faction: 'church', squad: [...Array(Math.max(2, 3 + grow - walls)).fill('zealot'), 'acolyte', 'acolyte', ...(n % 45 === 8 && i === 0 ? ['inquisitor'] : [])] });
  return out;
}
// ---------- Frigates (attacks between players) ----------
// From a record of FRIGATE_WAVE you can send frigates to other players, timed to one of their next waves. You choose the cargo and
// its level; the price grows with your own economy, the punch with the target's wave, so it is fair whoever sends it to whom.
export const FRIGATE_WAVE = 40;
export const CARGO = Object.freeze({
  hull: { name: 'Blindaje', icon: '🛡️', max: 100, base: 0.8, text: 'Más vida para la fragata: aguanta más antes de soltar la carga.' },
  bombs: { name: 'Bombas de racimo', icon: '💣', max: 100, base: 1.4, text: 'Al llegar bombardea las torretas del rival: más bombas y más fuertes por nivel.' },
  raiders: { name: 'Saqueadores', icon: '🏴‍☠️', max: 100, base: 1.8, text: 'Suelta piratas dentro de su estación: más y más duros por nivel.' },
  sentries: { name: 'Robots torreta', icon: '🤖', max: 100, base: 2.2, text: 'Despliega torretas que disparan a todo lo suyo desde dentro.' },
  frenzy: { name: 'Emisor de furia', icon: '🔥', max: 100, base: 1.8, text: 'Los Vítreos cerca de la fragata corren y pegan más durante toda la oleada.' },
  emp: { name: 'Pulso EMP', icon: '⚡', max: 100, base: 1.1, text: 'Apaga sus torretas en una zona durante unos segundos al llegar.' },
});
const sum16 = l => (Math.pow(1.6, l) - 1) / 0.6;
// The price follows the economy of the wave it hits (the target's), so a player further ahead (and richer) can send much heavier
// frigates to players behind. What it does follows the target's wave too, scaled by the levels you pay for.
export const cargoCost = (id, lvl, targetWave) => (lvl > 0 ? Math.round(CARGO[id].base * 150 * lootScale(Math.max(1, targetWave)) * sum16(lvl)) : 0);
export function normaliseFrigate(input) {
  const f = {}; for (const [id, c] of Object.entries(CARGO)) { const l = int(input?.[id], 0, c.max, 0); if (l) f[id] = l; }
  return Object.keys(f).some(id => id !== 'hull') ? f : null;
}
export const frigateCost = (frigate, targetWave) => Object.entries(frigate || {}).reduce((t, [id, l]) => t + (CARGO[id] ? cargoCost(id, l, targetWave) : 0), 0);
export function frigateEffects(frigate, targetWave) {
  const L = id => frigate?.[id] || 0, hp = hpScale(targetWave), dm = dmgScale(targetWave);
  return {
    hp: Math.round(2500 * hp * Math.pow(1.25, L('hull'))),
    bombs: L('bombs') ? { count: 3 + 2 * L('bombs'), dmg: 80 * dm * Math.pow(1.45, L('bombs')) } : null,
    raiders: L('raiders') ? { count: 2 + L('raiders'), k: Math.pow(1.3, L('raiders')) } : null,
    sentries: L('sentries') ? { count: 1 + Math.floor(L('sentries') / 2), k: Math.pow(1.35, L('sentries')) } : null,
    frenzy: L('frenzy') ? { k: 1 + 0.2 * L('frenzy'), radius: 8 + 0.5 * L('frenzy') } : null,
    emp: L('emp') ? { secs: 3 + 1.5 * L('emp'), radius: 5 + 0.4 * L('emp') } : null,
  };
}
export const raidWindow = targetWave => ({ min: targetWave + 2, max: targetWave + 30 });
// What the sender gets back: nothing if it was shot down, more the more it broke; up to 1.5× the price if the target lost the wave.
export function raidReward(cost, result) {
  if (!result || result.shotDown) return 0;
  const score = Math.min(1.5, (result.lost ? 1 : 0) + 0.06 * (result.destroyed || 0) + 0.12 * (result.robots || 0) + 0.2 * (result.hatches || 0));
  return Math.round(cost * score + (result.lost ? Math.max(0, Math.min(3 * cost, result.stolen || 0)) : 0));
}
// If the target loses the wave with the frigate on board, the sender also steals part of what they had (never more than 3× the price).
export const raidLoot = (cost, scrap, shards) => ({ scrap: Math.max(0, Math.min(Math.floor(0.2 * scrap), Math.round(3 * cost))), shards: Math.max(0, Math.floor(0.15 * shards)) });
// One frigate per wave of a player, and only on the first attempt: the retry is always frigate-free.
export const RAID_PER_WAVE = 1;
export const frigateArrives = (save, n) => !save.mission && !soloBossFor(n) && (save.tries?.wave !== n || save.tries.count <= 1);
// ---------- Adaptation ----------
// From wave 30, if one kind of defence did more than 70 % of the damage in a wave, the next wave resists it (−40 %).
export const ADAPT_WAVE = 30, ADAPT_SHARE = 0.7, ADAPT_K = 0.6;
// The Vítreos learn (from wave 60, fully by 150): they remember which kinds of turret and robot hurt them most over the
// last waves (a moving average, so swapping weapons every wave does not fool them) and resist whatever goes past 25 % of
// the damage. A defence of one single kind ends up doing 30 % of its damage; four kinds at a quarter each lose nothing.
export const LEARN_WAVE = 60, LEARN_FULL = 150, LEARN_FREE = 0.25, LEARN_MAX = 0.7;
export const learnK = n => (n < LEARN_WAVE ? 0 : LEARN_MAX * Math.min(1, (n - LEARN_WAVE) / (LEARN_FULL - LEARN_WAVE)));
export function learnUpdate(mix = {}, dmgByType = {}) {
  const total = Object.values(dmgByType).reduce((t, v) => t + Math.max(0, v || 0), 0), out = {};
  for (const k of new Set([...Object.keys(mix || {}), ...Object.keys(dmgByType)])) {
    if (!STRUCTURES[k] && !ROBOTS[k]) continue;
    const v = 0.6 * (Number(mix?.[k]) || 0) + 0.4 * (total > 0 ? Math.max(0, dmgByType[k] || 0) / total : 0);
    if (v >= 0.01) out[k] = Math.round(v * 1000) / 1000;
  }
  return out;
}
// Trophies and seals that make them forget (powK learn) weaken it; the pact «Memoria de elefante» does the opposite, but what you
// hardly use (under a fifth of your damage) hits harder while it lasts.
export const learnResist = (save, type, n = (save?.wave || 0) + 1) => {
  if (!type || !save || save.mission) return 1;
  const share = save.learn?.[type] || 0, elephant = pactFlag(save, 'memory'), k = Math.min(0.92, learnK(n) * powK(save, 'learn') * (elephant ? 1.3 : 1));
  return (1 - k * Math.max(0, share - LEARN_FREE) / (1 - LEARN_FREE)) * (elephant && share < 0.2 ? 1.35 : 1);
};
// Themed waves: from wave 35, one wave in four comes with a theme that asks for a different answer (plus a good surprise now and then).
export const THEMES = Object.freeze({
  chatarra: { from: 35, name: 'Lluvia de chatarra', text: 'Pecios de la flota caen con los Vítreos: esta oleada da el doble de chatarra.', good: true },
  enjambre: { from: 40, name: 'Marea de enjambre', text: 'Casi todo son enjambres pequeños y rápidos: hace falta daño en área (lanzallamas, arco, morteros).', types: ['moth', 'roller', 'swarmer'], share: 0.6 },
  acorazada: { from: 45, name: 'Columna acorazada', text: 'Casi todos llegan acorazados: láser, raíl y tiradores, o no los tumbas.', armored: 0.7 },
  fantasma: { from: 60, name: 'Oleada fantasma', text: 'Acechadores invisibles por todas partes: sin focos no los ves.', types: ['stalker', 'shade', 'lightmaw'], share: 0.35 },
  cazadores: { from: 70, name: 'Cacería', text: 'Vienen a por tus robots: cazarrobots y parásitos. Torretas y bastiones que los protejan.', types: ['hunter', 'parasite'], share: 0.3 },
  asedio: { from: 80, name: 'Asedio', text: 'Zapadores y rompemuros a por tus torretas: escudos, reparación y robots delante.', types: ['sapper', 'brute', 'bomber', 'shredder'], share: 0.3 },
  relampago: { from: 100, name: 'Relámpago', text: 'Todo llega a la vez y corriendo: bobinas de arco, barricadas y daño en área.', fast: 0.6, rush: true },
  tormenta: { from: 120, name: 'Tormenta magnética', text: 'Un tipo de torreta se queda sin energía toda la oleada (lo dice la tarjeta). Que no sea todo lo que tienes.', storm: true },
  sabotaje: { from: 125, name: 'Sabotaje', text: 'Saboteadores por los conductos a por tus máquinas: el purificador, la mina, la prensa y la pista. Defiéndelas o te quedas sin aire.', types: ['saboteur', 'sapper'], share: 0.15 },
  aereo: { from: 175, name: 'Asalto aéreo', text: 'Casi todo vuela: las compuertas no los paran. Torretas y robots que disparen al aire, repartidos.', types: ['wasp', 'moth', 'devourer', 'voidling'], share: 0.3 },
  colosos: { from: 220, name: 'Pisada de colosos', text: 'Bichos enormes y acorazados: daño concentrado (láser, raíl, tiradores).', types: ['colossling', 'brute', 'shredder'], share: 0.25 },
  plaga: { from: 250, name: 'Plaga', text: 'Parásitos y sanguijuelas que se pegan a tus robots y al reactor. Área y mecánicos.', types: ['parasite', 'leech', 'brood'], share: 0.25 },
  nocheeterna: { from: 350, name: 'Noche eterna', text: 'Acechadores y fantasmas por todas partes: focos, bengalas y balizas tácticas.', types: ['stalker', 'shade', 'phantom', 'lightmaw'], share: 0.3 },
  catedral: { from: 450, name: 'Catedral de cristal', text: 'Espejos, prismas y guardianes: devuelven el daño. Reparte el fuego y usa tu rifle.', types: ['mirror', 'prism', 'warden'], share: 0.2 },
  espejos: { from: 150, name: 'Noche de espejos', text: 'Muchos espejos: devuelven el daño. Usa tu rifle y reparte el fuego.', types: ['mirror', 'prism', 'bulwark'], share: 0.15 },
});
export const STORM_TYPES = Object.freeze(['pulse', 'flame', 'arc', 'mortar', 'laser', 'rail', 'rocket']);
export function waveTheme(n) {
  if (n < 35 || n % 4 !== 3 || encounterFor(n)) return null;
  const r = rng(n * 131 + 7); r();
  const hard = Object.entries(THEMES).filter(([, t]) => t.from <= n && !t.good), good = Object.entries(THEMES).filter(([, t]) => t.from <= n && t.good);
  const open = !hard.length || r() < 0.15 ? good : hard;
  const [id, t] = open[Math.floor(r() * open.length)];
  return { id, ...t, ...(t.storm ? { family: STORM_TYPES[Math.floor(r() * STORM_TYPES.length)] } : {}) };
}
export function adaptation(n, turretDmg, robotDmg) {
  const total = turretDmg + robotDmg; if (n < ADAPT_WAVE || total <= 0) return null;
  if (turretDmg / total > ADAPT_SHARE) return { wave: n + 1, turret: ADAPT_K };
  if (robotDmg / total > ADAPT_SHARE) return { wave: n + 1, robot: ADAPT_K };
  return null;
}
export const meteorsFor = n => (n >= 30 && n % 5 === 0 ? 1 + Math.floor((n - 30) / 150) : 0);
export const rubbleCost = save => Math.ceil(90 * lootScale(save.wave + 1));
export function waveEvents(n) {
  if (encounterFor(n)) return { boardings: 0, meteors: 0, nests: 0, storms: false, eclipse: false, rifts: n >= EVENTS.rifts.from, allies: n % 10 === 0, corruption: corruption(n) };
  if (soloBossFor(n)) return { boardings: 0, meteors: 0, nests: 0, storms: false, eclipse: false, rifts: false, allies: n % 10 === 0, corruption: corruption(n), solo: true };
  return { boardings: boardingsFor(n).length, meteors: meteorsFor(n), nests: n >= 150 ? Math.min(8, 1 + Math.floor((n - 150) / 120)) : 0, storms: n >= 250, eclipse: n >= 400 && n % 4 === 0, rifts: n >= 500, allies: n >= 20 && n % 10 === 0, corruption: corruption(n) };
}
export function waveBreaches(n, save) {
  const open = activeHatches({ ...save, wave: n - 1 }).slice().sort((a, b) => a.id.localeCompare(b.id));
  if (!save.mission && n <= 2) return open.filter(h => h.id === 'hangar-s');
  const random = rng(n * 977 + Object.values(save.modules).reduce((t, l) => t + l, 0) * 31 + (save.mission ? 7 : 0));
  for (let i = open.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [open[i], open[j]] = [open[j], open[i]]; }
  return open.slice(0, Math.min(open.length, save.mission ? open.length : 1 + Math.floor((n - 1) / 3)));
}
// [{type, t, breach, elite, mutation}] sorted by time. Drills get no breach (they make their own); rift ones come from inside.
// Hordes: there is no cap on how many come. From wave 60 every wave brings HORDE(n) times the ~400 it used to (≈ 1000 at
// 120, ≈ 4000 at 300, ≈ 40 000 at 1500). Each creature of a horde carries `hk` = 1/HORDE of the life, damage and loot, so
// the wave weighs the same in total, but it takes many more shots: area damage and piercing matter more and more.
// Leaders (December 2026, César: «hay tantos que los efectos de los que vienen apenas se notan porque los destrozo»): from LEAD_FROM,
// up to three kinds of the wave with something of their own send two leaders each. A leader is many of its kind in one body: it
// carries LEAD_SHARE of the wave's life (taken from the horde, so the wave weighs the same), is bigger, wears a crown of light
// and its name with what it does, and lasts long enough for you to see it do it.
export const LEAD_FROM = 40, LEAD_SHARE = 0.03;
// [trait, what it does in three words (over its head)] in order of how much it matters that you know.
export const LEAD_TAGS = Object.freeze([['freakThief', 'Se lleva torretas'], ['freakBell', 'Los hace inmortales'], ['freakGolem', 'Se hace de ruinas'], ['freakComet', 'Rebota'], ['freakLighthouse', 'Apaga con la luz'], ['freakDoll', 'Cuatro capas'], ['jammer', 'Corta a tus mecánicos'], ['shieldaura', 'Protege a los suyos'], ['converts', 'Roba robots'], ['mechhunter', 'Caza mecánicos'], ['freezer', 'Congela torretas'], ['disruptor', 'Apaga torretas'], ['emp', 'Apaga torretas'], ['singer', 'Cura a los suyos'], ['mirror', 'Devuelve el daño'], ['sapper', 'Revienta torretas'], ['robothunter', 'Caza robots'], ['lighteater', 'Se come los focos'], ['corerunner', 'Va al reactor'], ['lancer', 'Dispara de lejos'], ['shredder', 'Destroza torretas'], ['splits', 'Se parte al morir'], ['blink', 'Se teletransporta'], ['pull', 'Arrastra todo'], ['spawns', 'Suelta crías'], ['latch', 'Se pega a tus robots'], ['charge', 'Embiste'], ['slam', 'Aplasta en área'], ['bloat', 'Revienta al llegar'], ['grows', 'Crece al destruir'], ['volley', 'Dispara en ráfagas'], ['webber', 'Teje redes'], ['saboteur', 'Va a por tus máquinas'], ['stalker', 'Invisible sin luz'], ['drill', 'Abre brechas'], ['leaper', 'Salta sobre ti'], ['breaker', 'Rompe compuertas']]);
export const leadTag = def => LEAD_TAGS.find(([k]) => def?.[k])?.[1] || '';
// Gifted ones (César, 21-12-2026: «sube un poco la dificultad añadiendo a cada oleada más criaturas con habilidades»): on top of every wave from
// GIFT_FROM, a few ordinary creatures carry one gift each (engine: dones.js). Together they are GIFT_SHARE of the wave's life; the wave's own life
// (what bosses are measured by) does not count them (`extra`).
export const GIFT_FROM = 12, GIFT_SHARE = 0.09, giftShare = n => GIFT_SHARE * Math.min(1, 0.15 + n / 170);
export const GIFTS = Object.freeze({
  artillera: { name: 'Artillera', from: 12, color: 0xff8a3a, text: 'Lanza un cristal explosivo contra una torreta, un robot o tú: el círculo del suelo dice dónde cae.' },
  curandera: { name: 'Curandera', from: 20, color: 0x6dff9c, text: 'Cada pocos segundos cura a los heridos que tiene cerca. Mátala primero.' },
  saltadora: { name: 'Saltadora', from: 30, color: 0xffe066, text: 'Salta por encima de tus barricadas y aturde a los robots donde cae.' },
  rencorosa: { name: 'Rencorosa', from: 45, color: 0xff3a5a, text: 'Al morir revienta un segundo después: que caiga lejos de tus torretas.' },
  escarcha: { name: 'Escarcha', from: 60, color: 0x9fe8ff, text: 'Congela una torreta cercana unos segundos.' },
  garfio: { name: 'Garfio', from: 90, color: 0xb07aff, text: 'Engancha a un robot (o a ti), lo arrastra hasta ella y lo aturde.' },
  cargada: { name: 'Cargada', from: 130, color: 0x55c8ff, text: 'Se para, apunta y suelta un rayo recto que atraviesa todo lo que hay en la línea.' },
  tambor: { name: 'Tambor', from: 180, color: 0xff6fd8, text: 'Toca, y todos los que la rodean corren y pegan más durante cuatro segundos.' },
  doble: { name: 'Doble', from: 220, color: 0xffffff, text: 'Al morir se parte en dos más pequeñas.' },
});
export const giftCount = n => (n < GIFT_FROM ? 0 : Math.min(20, 1 + Math.floor(n / 18)));
function addGifts(n, list, breaches) {
  const r = rng(n * 1637 + 71), ids = Object.keys(GIFTS).filter(id => GIFTS[id].from <= n), count = giftCount(n), life = list.reduce((t, e) => t + (e.extra ? 0 : (ENEMIES[e.type]?.hp || 0) * (e.hk || 1)), 0);
  const kinds = [...new Set(list.map(e => e.type))].filter(t => { const d = ENEMIES[t]; return d && !d.boss && !d.static && !d.drill && !d.freak && !d.bloat && d.hp >= 30 && d.radius <= 0.75; }); if (!ids.length || !kinds.length || !life) return;
  const last = Math.max(10, ...list.map(e => e.t)) * 0.85;
  for (let i = 0; i < count; i++) { const type = kinds[Math.floor(r() * kinds.length)], gift = i === 0 ? ids[ids.length - 1] : ids[Math.floor(r() * ids.length)]; list.push({ type, gift, extra: true, hk: Math.max(0.6, Math.round(life * giftShare(n) / count / ENEMIES[type].hp * 100) / 100), t: Math.round((4 + last * (i + r()) / count) * 100) / 100, breach: breaches[Math.floor(r() * breaches.length)].id, elite: false, mutation: null }); }
}
// From 450 an ordinary wave ended with the reactor untouched, and more life or damage for everybody did not change that: it only made the bosses
// impossible. What was missing is somebody who goes for it. A slice of the wave (it weighs the same) comes as two packs, each through one gate, that
// ignore your defence and run to the reactor: one with the wave well under way and another near the end. The wave before 450 is the one of always.
export const PACK_FROM = 450, PACK_KINDS = ['devourer', 'voidhopper', 'leech', 'voidling', 'nullmaw', 'lightmaw'];
// Its shell: turrets, robots and allies together take at most a share of its life per second (`packSecs` to open it, whatever they are worth; more as the station grows); what you do
// with your own hands goes through, up to `blow` of its life each time (a grenade does not wipe out the pack). A stronger defence is not enough by itself: they have to be slowed down, or met by you.
// `packBite`: the share of the reactor that each of their blows takes, at least.
export const PACK = Object.freeze({ burst: 0.1, speed: 1.3, blow: 0.3, mine: ['player', 'grenade', 'orbital', 'nova', 'giant', 'ball', 'god', 'self'] });
export const packSecs = n => 18 + 22 * Math.max(0, Math.min(1, (n - 500) / 700)),
  packBite = (n, took = 0) => (0.006 + 0.004 * Math.max(0, Math.min(1, (n - 500) / 700))) * (took < 0.25 ? 1 : 0.2); // `took`: what they have already taken in this wave; past a quarter they hardly bite, so a pack alone never brings the reactor down
export const packShare = n => (n < PACK_FROM ? 0 : n < 850 ? 0.12 : 0.18);
function addPacks(n, list, breaches) {
  const sr = rng(n * 1471 + 13), worth = e => (e.lead || e.gift ? 0 : (ENEMIES[e.type]?.cost || 0) * (e.hk || 1)), total = list.reduce((t, e) => t + worth(e), 0), last = Math.max(...list.map(e => e.t)), kinds = PACK_KINDS.filter(t => ENEMIES[t].from <= n); if (!total) return;
  let take = total * packShare(n); const each = take / 2; for (let i = list.length - 1; i >= 0 && take > 0; i--) if (!list[i].lead && !list[i].gift && sr() < 0.4) { take -= worth(list[i]); list.splice(i, 1); }
  let before = null;
  for (const at of [0.35, 0.7]) {
    const pool = kinds.filter(t => t !== before), type = before = pool[Math.floor(sr() * pool.length)], cost = ENEMIES[type].cost, count = Math.max(3, Math.min(14, Math.round(each / cost / 2))), hk = Math.round(Math.max(0.6, Math.min(5, each / cost / count)) * 100) / 100, breach = breaches[Math.floor(sr() * breaches.length)].id;
    for (let k = 0; k < count; k++) list.push({ type, pack: true, hk, t: Math.round((last * at + k * 0.22) * 100) / 100, breach, elite: false, mutation: null });
  }
}
function addLeads(n, list, breaches) {
  const lr = rng(n * 1291 + 31), life = list.reduce((t, e) => t + (ENEMIES[e.type]?.hp || 0) * (e.hk || 1), 0), kinds = [...new Set(list.map(e => e.type))].filter(t => leadTag(ENEMIES[t]) && !ENEMIES[t].boss && !ENEMIES[t].static);
  if (!kinds.length || !life) return;
  // The newest one always (that is the one to learn), the others by lot; never two with the same ability.
  const lot = kinds.map(t => [t, lr()]).sort((a, b) => a[1] - b[1]).map(x => x[0]), newest = kinds.reduce((a, b) => (ENEMIES[b].from > ENEMIES[a].from ? b : a)), picks = [], tags = new Set();
  for (const t of [newest, ...lot]) { const tag = leadTag(ENEMIES[t]); if (picks.length < (n < 100 ? 2 : 3) && !tags.has(tag)) { picks.push(t); tags.add(tag); } }
  const each = n < 100 ? 1 : 2; let take = life * LEAD_SHARE * picks.length * each;
  for (let i = list.length - 1; i >= 0 && take > 0; i--) if (lr() < 0.5) { take -= (ENEMIES[list[i].type]?.hp || 0) * (list[i].hk || 1); list.splice(i, 1); }
  picks.forEach((type, i) => { for (let k = 0; k < each; k++) list.push({ type, lead: true, hk: Math.max(1, Math.round((life * LEAD_SHARE / ENEMIES[type].hp) * 100) / 100), t: 3 + i * 5 + k * 18, breach: ENEMIES[type].drill ? null : breaches[Math.floor(lr() * breaches.length)].id, elite: false, mutation: null }); });
}
export const HORDE_FROM = 60, HORDE_EXP = 1.43;
// And from HORDE_PEAK it turns round (César, December 2026: «que vengan menos vítreos pero más difíciles y duros, y que se vea mejor lo que hace
// cada uno»): in HORDE_THIN waves the copies go from 12 of each to HORDE_LATE, each with all the life and the bite they had between them.
// The wave weighs the same on paper; what changes is that every one of them lives long enough to use what it knows.
export const HORDE_PEAK = 350, HORDE_THIN = 15, HORDE_LATE = 1.6;
const hordeUp = n => Math.pow(n / HORDE_FROM, HORDE_EXP);
export const thinned = n => Math.max(0, Math.min(1, (n - HORDE_PEAK) / HORDE_THIN));
export const horde = n => (n <= HORDE_FROM ? 1 : n <= HORDE_PEAK ? hordeUp(n) : Math.exp(Math.log(hordeUp(HORDE_PEAK)) * (1 - thinned(n)) + Math.log(HORDE_LATE) * thinned(n)));
// What one kill is worth for the powers that count kills, so they do not get weaker with fewer, bigger creatures.
export const killWeight = n => (n > HORDE_PEAK ? hordeUp(HORDE_PEAK) / horde(n) : 1);
// And what a blow that takes a share of a creature's life (abilities, mercenaries, powers of trophies) keeps of it: with eight times fewer creatures,
// each eight times heavier, a grenade that took 45 % of each did seven times more. Measured with somebody at the controls: the marine alone did
// 14 % of the damage at 351 and 52-61 % from 358 on, and no wave touched the reactor. Never less on bosses nor leaders (they did not change).
export const shareK = n => Math.pow(killWeight(n), -0.85);
const schedCache = new Map();
export function waveSchedule(n, save) {
  const key = `${n}|${save.mission || ''}|${save.noSolo ? 1 : 0}|${pactFlag(save, 'horde') ? 'h' : ''}|${traderBoss(save, n) || ''}|${waveBreaches(n, save).map(b => b.id).join(',')}`;
  if (schedCache.has(key)) return schedCache.get(key).map(e => ({ ...e }));
  const out = buildSchedule(n, save);
  if (schedCache.size > 40) schedCache.delete(schedCache.keys().next().value);
  schedCache.set(key, out); return out.map(e => ({ ...e }));
}
function buildSchedule(n, save) {
  const breaches = waveBreaches(n, save), random = rng(n * 7919 + 17 + (save.mission ? 3 : 0)), list = [];
  if (!breaches.length || (!save.mission && !save.noSolo && soloBossFor(n))) return [];
  const bosses = bossesFor(n), ev = waveEvents(n);
  let budget = (10 + 7 * n + 0.4 * n * Math.min(n, 300)) * (n >= 6 ? 1.25 : 1) * (bosses.length ? MILESTONE_HORDE : !save.mission && encounterFor(n) ? ENCOUNTER_HORDE : 1) * (save.mission ? 0.8 : 1);
  const pool = Object.entries(ENEMIES).filter(([, e]) => e.from && e.from <= n && e.weight);
  const total = pool.reduce((t, [, e]) => t + e.weight, 0);
  const most = !save.mission && encounterFor(n) ? Math.round(400 * ENCOUNTER_HORDE) : 400; // past a few hundred waves the budget never runs out: the list is what limits
  while (budget > 0 && list.length < most) {
    let r = random() * total, pick = pool[0];
    for (const p of pool) { r -= p[1].weight; if (r <= 0) { pick = p; break; } }
    if (pick[1].cost > budget + 1) pick = pool[0];
    const n2 = pick[0] === 'moth' ? 3 : pick[0] === 'wasp' ? 2 : 1;
    for (let k = 0; k < n2; k++) list.push({ type: pick[0] });
    budget -= pick[1].cost * n2;
  }
  const muts = MUTATIONS.filter(m => n >= m.from && !m.forced), mutChance = 0.25 + corruption(n) * 0.05, duration = Math.min(75, 14 + n * 1.3), bursts = Math.max(2, Math.round(duration / 8));
  list.forEach((e, i) => {
    const burst = Math.floor((i / list.length) * bursts);
    e.t = Math.round((2 + (duration * burst) / bursts + random() * 4) * 100) / 100;
    e.breach = ENEMIES[e.type].drill ? null : ev.rifts && !save.mission && random() < 0.12 ? 'rift' : breaches[Math.floor(random() * breaches.length)].id;
    e.elite = random() < eliteChance(n);
    e.mutation = muts.length && random() < Math.min(0.9, mutChance) ? muts[Math.floor(random() * muts.length)].id : null;
    // From some waves on a slice of every wave resists turrets or robots: one kind of defence alone is not enough.
    if (!e.mutation && !save.mission) { const tp = n >= 35 ? Math.min(0.25, 0.08 + (n - 35) * 0.004) : 0, bp = n >= 40 ? Math.min(0.35, 0.1 + (n - 40) * 0.006) : 0, roll = random(); e.mutation = roll < tp ? 'turretproof' : roll < tp + bp ? 'botproof' : null; }
  });
  const th = save.mission ? null : waveTheme(n);
  if (th?.types) {
    // Swap a share of the wave for the theme's creatures, keeping the budget (one costly Vítreo becomes several cheap ones).
    const kinds = th.types.filter(k => ENEMIES[k]?.from <= n); const tr = rng(n * 433 + 1);
    if (kinds.length) for (let i = list.length - 1; i >= 0; i--) {
      if (tr() >= th.share) continue;
      const e = list[i], k = kinds[Math.floor(tr() * kinds.length)], copies = Math.max(1, Math.min(6, Math.round(ENEMIES[e.type].cost / ENEMIES[k].cost)));
      list.splice(i, 1, ...Array.from({ length: copies }, (_, c) => ({ ...e, type: k, t: e.t + c * 0.3 })));
    }
  }
  if (th?.armored || th?.fast) { const tr = rng(n * 577 + 3); for (const e of list) { if (th.armored && tr() < th.armored) e.mutation = 'armored'; if (th.fast && tr() < th.fast) e.mutation = 'fast'; } }
  if (th?.rush) for (const e of list) e.t = Math.round((2 + (e.t - 2) * 0.4) * 100) / 100;
  // The horde: each creature becomes H weaker copies spread round it (bosses stay whole).
  const H = save.mission ? 1 : horde(n);
  if (H > 1) {
    const hr = rng(n * 911 + 5), big = [];
    for (const e of list) { const c = Math.floor(H) + (hr() < H - Math.floor(H) ? 1 : 0); for (let k = 0; k < c; k++) big.push({ ...e, hk: 1 / H, t: Math.round((e.t + hr() * 6) * 100) / 100 }); }
    list.length = 0; for (const e of big) list.push(e);
  }
  if (!save.mission && n >= LEAD_FROM && !bosses.length && !encounterFor(n)) addLeads(n, list, breaches);
  if (!save.mission) addGifts(n, list, breaches);
  if (!save.mission && n >= PACK_FROM && !bosses.length && !encounterFor(n)) addPacks(n, list, breaches);
  // The pact «La marea negra»: 60 % more of them (not counted in the wave's life, which is what bosses are measured by).
  if (pactFlag(save, 'horde')) { const pr = rng(n * 613 + 9); for (const e of list.filter(x => !x.lead && !x.gift && pr() < 0.6)) list.push({ ...e, extra: true, t: Math.round((e.t + 3 + pr() * 6) * 100) / 100 }); }
  bosses.forEach((type, i) => list.push({ type, t: 5 + i * 10, breach: breaches[i % breaches.length].id, elite: false, mutation: null, escort: true }));
  { const type = traderBoss(save, n); if (type) list.push({ type, t: 8, breach: breaches[0].id, elite: false, mutation: null, escort: true, caged: true }); }
  return list.sort((a, b) => a.t - b.t);
}
export const newEnemiesIn = (n, save) => [...new Set([...waveSchedule(n, save).map(e => e.type), ...(waveEvents(n).nests && !save.mission ? ['nest'] : [])])].filter(t => !(save.seen || []).includes(t));

// ---------- Saves ----------
export function newSave(perks = {}) {
  const save = { v: SAVE_VERSION, gk: 1, wave: 0, best: 0, scrap: START.scrap + 250 * (perks.herencia || 0), shards: START.shards + 3 * (perks.archivista || 0), core: 1, reactor: 1,
    modules: {}, machines: {}, rubble: [], structures: [], robots: [], lamps: [], mines: [], research: {}, hatches: {}, holes: [], achievements: {}, seen: [],
    stats: { kills: 0, bosses: 0, built: 0, fails: 0, runs: 1, playMs: 0, elites: 0, welded: 0, lamps: 0, nests: 0, ships: 0, missions: 0, god: 0, hunters: 0, sappers: 0, lancers: 0, rubble: 0, mass: 0, mirrors: 0, devourers: 0, raids: 0, monos: 0, assaults: 0, assaultsWon: 0 }, memory: 0, perks: { ...perks },
    favor: 2 * (perks.contactos || 0), radio: { done: 0, last: 0 }, trophies: {}, seals: {}, powV: 1, drip: 0, drip2: 0, drip3: 0, updatedAt: 0 };
  if (perks.escolta) save.robots.push({ type: 'soldier', x: 0, z: 3, mode: 'follow', hp: 1 });
  if (perks.arsenal) Object.assign(save.research, { lanzallamas: 1, arco: 1, mortero: 1 });
  return save;
}
const int = (v, min, max, fallback = min) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.floor(Number(v)))) : fallback);
const num = (v, min, max, fallback = min) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.floor(Number(v)))) : fallback);
const frac = (v, fallback = 1) => (Number.isFinite(Number(v)) ? Math.min(1, Math.max(0, Number(v))) : fallback);
const BIG = 1e300;
// Lifetime damage and kills of a turret or robot; only stored once there is something to store.
function record(s) {
  const out = {}, dmg = num(s.dmg, 0, BIG, 0), kills = int(s.kills, 0, 1e12, 0), wdmg = num(s.wdmg, 0, BIG, 0), age = int(s.age, 0, 1e6, 0);
  if (dmg > 0) out.dmg = dmg; if (kills > 0) out.kills = kills; if (wdmg > 0) out.wdmg = wdmg; if (age > 0) out.age = age;
  // What it repaired and how much it slowed (for the Mando's analysis): totals and last wave.
  for (const k of ['rep', 'wrep', 'slw', 'wslow']) { const v = num(s[k], 0, BIG, 0); if (v > 0) out[k] = v; }
  return out;
}
export const cleanName = v => (typeof v === 'string' ? v.replace(/[<>&"'` -]/g, '').trim().slice(0, 18) : '');
const points = (list, floor, max) => (Array.isArray(list) ? list : []).filter(p => Array.isArray(p) && floor.has(tileKey(int(p[0], -GRID, GRID), int(p[1], -GRID, GRID))))
  .map(p => [int(p[0], -GRID, GRID), int(p[1], -GRID, GRID)]).filter((p, i, a) => a.findIndex(q => q[0] === p[0] && q[1] === p[1]) === i).slice(0, max);
export function normaliseSave(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Partida no válida.');
  const v = Number(input.v) || 1;
  const perks = {};
  for (const id of Object.keys(PERKS)) { const l = int(input.perks?.[id], 0, PERKS[id].max, 0); if (l) perks[id] = l; }
  const save = newSave(v >= 3 ? perks : {});
  const achievements = input.achievements && typeof input.achievements === 'object' ? input.achievements : {};
  for (const [id, at] of Object.entries(achievements)) if (isAchievementId(id) && at) save.achievements[id] = int(at, 1, 9e15, 1);
  const stats = input.stats && typeof input.stats === 'object' ? input.stats : {};
  for (const k of Object.keys(save.stats)) save.stats[k] = num(stats[k], 0, BIG, save.stats[k]);
  save.best = int(input.best, 0, 1e7); save.legacy = int(input.legacy, 0, 1e7);

  save.updatedAt = int(input.updatedAt, 0, 9e15);
  // Whether the energy jumps already earned have been told (energyJump).
  if (input.jv) save.jv = 1;
  // The wave of the last assault on each friend (asalto.js: one every ASSAULT_COOLDOWN waves).
  if (input.asl && typeof input.asl === 'object') { const l = Object.entries(input.asl).filter(([k]) => k.length <= 60 && k !== '__proto__').slice(0, 50).map(([k, w]) => [k, int(w, 0, 1e7)]); if (l.length) save.asl = Object.fromEntries(l); }
  // The rifle's parts (the armoury): what is equipped and what was bought.
  { const rf = cleanRifle(input.rifle); if (rf) save.rifle = rf; }
  // The DERIVA version this game was last saved with (the ranking shows who plays an old one).
  if (typeof input.ver === 'string' && /^[0-9a-z]{6,16}$/.test(input.ver)) save.ver = input.ver;
  // Trophies, seals and pacts. Whoever had none of this yet (powV) and was already far along gets free seals for their record.
  for (const [b, list] of Object.entries(TROPHIES)) { const l = (Array.isArray(input.trophies?.[b]) ? input.trophies[b] : []).filter((x, i, a) => list.some(t => t.id === x) && a.indexOf(x) === i); if (l.length) save.trophies[b] = l; }
  for (const id of Object.keys(PACTS)) { const l = int(input.seals?.[id], 0, SEAL_MAX, 0); if (l) save.seals[id] = l; }
  { const free = input.powV ? int(input.sealFree, 0, 3, 0) : freeSeals(Math.max(save.best, int(input.wave, 0, 1e7))); if (free) save.sealFree = free; const rf = int(input.reforge, 0, 99, 0); if (rf) save.reforge = rf; }
  if (v < 3) return migrate(input, save);
  // v3 and v4 share the same shape; v4 only adds favour, radio and new content.
  save.perks = mergePerks(perks, save.legacy); save.memory = num(input.memory, 0, BIG);
  save.wave = int(input.wave, 0, 1e7); save.best = Math.max(save.best, save.wave);
  { const fs = int(input.freeSell, 0, 1e7, 0); if (fs > save.wave) save.freeSell = fs; } // the free-sell window after a fall
  if (input.pact && PACTS[input.pact.id]) { const goal = int(input.pact.goal, 50, 1e7, 50); if (goal % 50 === 0 && goal > save.wave) save.pact = { id: input.pact.id, at: int(input.pact.at, 0, save.wave, 0), goal }; }
  { const b = cleanBack(input, save.wave); if (b) save.back = b; }
  { const pl = int(input.pactLock, 0, 1e7, 0); if (pl > save.wave) save.pactLock = pl; }
  // Trophies only for bosses your record has gone past (never more than its milestones allow).
  { const can = {}; for (const x of trophySlots(save)) can[x.boss] = (can[x.boss] || 0) + 1; for (const b of Object.keys(save.trophies)) { save.trophies[b] = save.trophies[b].slice(0, can[b] || 0); if (!save.trophies[b].length) delete save.trophies[b]; } }
  // Each wave can be tried twice (the first go and one retry); losing the second time ends the run.
  const calls = input.calls && typeof input.calls === 'object' ? input.calls : null;
  if (calls && int(calls.wave, 1, 1e9, 0) === save.wave + 1) { save.calls = { wave: save.wave + 1 }; for (const id of Object.keys(CALLS)) { const c = int(calls[id], 0, 1e6, 0); if (c) save.calls[id] = c; } }
  const tries = input.tries && typeof input.tries === 'object' ? input.tries : null;
  if (tries && int(tries.wave, 1, 1e9, 0) === save.wave + 1) save.tries = { wave: save.wave + 1, count: int(tries.count, 0, MAX_TRIES, 0) };
  if (input.lost === true) save.lost = true;
  if (input.learn && typeof input.learn === 'object') { const l = {}; for (const [k, v] of Object.entries(input.learn)) if ((STRUCTURES[k] || ROBOTS[k]) && Number(v) > 0) l[k] = frac(v, 0); if (Object.keys(l).length) save.learn = l; }
  const ad = input.adapt; if (ad && typeof ad === 'object' && int(ad.wave, 0, 1e9, -1) === save.wave + 1) { const k = v => Math.max(0.1, Math.min(1, Number(v) || 1)); save.adapt = { wave: save.wave + 1, ...(ad.turret ? { turret: k(ad.turret) } : {}), ...(ad.robot ? { robot: k(ad.robot) } : {}) }; }
  save.scrap = num(num(input.scrap, 0, BIG) + num(input.vault, 0, BIG), 0, BIG); save.shards = num(input.shards, 0, BIG); save.favor = num(input.favor, 0, 1e9, save.favor);
  save.radio = { done: int(input.radio?.done, 0, 1e9), last: int(input.radio?.last, 0, 1e7) };
  save.core = frac(input.core); save.reactor = int(input.reactor, 1, REACTOR_MAX, 1);
  save.modules = {}; save.machines = {}; save.research = {};
  for (const id of Object.keys(MODULES)) { const l = int(input.modules?.[id], 0, MODULE_MAX, 0); if (l) { save.modules[id] = l; save.machines[id] = frac(input.machines?.[id]); } }
  for (const id of autoDocks(save)) { save.modules[id] = 1; save.machines[id] = 1; } // the wrecks that should be docked by this wave
  for (const id of Object.keys(FACILITIES)) if (input.machines?.[id] != null) save.machines[id] = frac(input.machines[id]);
  for (const id of Object.keys(RESEARCH)) { const l = int(input.research?.[id], 0, RESEARCH[id].max, 0); if (l) save.research[id] = l; }
  save.hatches = {};
  for (const h of activeHatches(save)) { const s = input.hatches?.[h.id]; if (s) save.hatches[h.id] = { lvl: int(s.lvl, 1, 1e6, 1), hp: frac(s.hp) }; }
  const areas = builtAreas(save), floor = floorTiles(areas), deco = decorTiles(areas), taken = new Set(machineTiles(save).map(m => tileKey(m.x, m.z))), foot = machineFootprint(save), moved = [];
  save.rubble = [...new Set((Array.isArray(input.rubble) ? input.rubble : []).filter(id => CORRIDORS[id] && areas.includes(id)))];
  const rubbleKeys = new Set(save.rubble.flatMap(id => rubbleTiles(id).map(([x, z]) => tileKey(x, z))));
  save.structures = [];
  let refund = 0;
  // What is no longer in the game (RETIRED): everything it cost comes back, and a card says so once.
  { let n = 0, scrap = 0, shards = 0; for (const s of Array.isArray(input.structures) ? input.structures : []) if (s && RETIRED[s.type]) { n++; scrap += retiredWorth(s.type, int(s.lvl, 1, 1e6, 1)); }
    for (const [id, base] of Object.entries(RETIRED_RESEARCH)) if (Number(input.research?.[id]) > 0) shards += base;
    const gb = input.giveback; save.scrap += scrap; save.shards += shards;
    if (n || shards) save.giveback = { n, scrap, shards }; else if (gb && typeof gb === 'object') save.giveback = { n: int(gb.n, 0, 1e6, 0), scrap: num(gb.scrap, 0, BIG, 0), shards: num(gb.shards, 0, BIG, 0) }; }
  // Valid, distinct focos and mines are kept up to the cap; only valid ones over it are paid back (forged or duplicated ones are not).
  const pts = (list, cost) => { const valid = points(list, open, 1e6); refund += Math.max(0, valid.length - SAVE_CAPS.points) * cost; return valid.slice(0, SAVE_CAPS.points); };
  const open = new Map([...floor].filter(([k, t]) => !deco.has(k) && !isCoreTile(t.x, t.z)));
  // Nothing a player built is ever dropped: over SAVE_CAPS (far more than fits in the station) it goes back as scrap. Until
  // December 2026 only the first 400 were kept and the rest vanished on reload (Sepress had 400).
  const inStructs = Array.isArray(input.structures) ? input.structures : [];
  for (const s of inStructs.slice(SAVE_CAPS.structures)) if (s && STRUCTURES[s.type] && !STRUCTURES[s.type].free) refund += invested(s.type, int(s.lvl, 1, 1e6, 1), FUSABLE.includes(s.type) ? int(s.fu, 0, 3, 0) : 0) * frac(s.hp);
  for (const s of inStructs.slice(0, SAVE_CAPS.structures)) {
    if (!s || !STRUCTURES[s.type] || STRUCTURES[s.type].free) continue;
    const x = int(s.x, -GRID, GRID), z = int(s.z, -GRID, GRID), key = tileKey(x, z), lvl = int(s.lvl, 1, 1e6, 1), hp = frac(s.hp), fu = FUSABLE.includes(s.type) ? int(s.fu, 0, 3, 0) : 0, d = STRUCTURES[s.type].flat ? int(s.d, 0, 3, 0) : 0, own = { ...(fu ? { fu } : {}), ...(d ? { d } : {}), ...record(s) };
    // On top of scenery (only in very old saves): it goes back as scrap, nothing is ever lost.
    if (!floor.has(key) || isCoreTile(x, z)) continue;
    if (deco.has(key)) { refund += invested(s.type, lvl, fu) * hp; continue; }
    if (foot.has(key)) { moved.push({ type: s.type, lvl, hp, rec: own, x, z }); continue; }
    if (taken.has(key)) continue;
    // Under the rubble of a meteor it stays, broken: clear the rubble and repair it (until December 2026 it was lost for half its price).
    taken.add(key);
    const star = s.star === true && MASTER.types.includes(s.type) && save.structures.filter(o => o.star).length < masterSlots(save);
    save.structures.push({ type: s.type, x, z, lvl, hp: rubbleKeys.has(key) ? 0 : hp, ...(star ? { star } : {}), ...own });
  }
  // Under a machine (a facility that came later): moved to the nearest free tile, or paid back in full.
  for (const m of moved) { const t = freeTileNear(save, m.x, m.z, taken); if (t) { taken.add(tileKey(t.x, t.z)); save.structures.push({ type: m.type, x: t.x, z: t.z, lvl: m.lvl, hp: m.hp, ...m.rec }); } else refund += invested(m.type, m.lvl, m.rec.fu); }
  save.lamps = pts(input.lamps, STRUCTURES.lamp.cost);
  { const taken2 = new Set(save.structures.map(s => tileKey(s.x, s.z))); save.mines = pts(input.mines, STRUCTURES.mine.cost).filter(([x, z]) => !taken2.has(tileKey(x, z))); }
  save.scrap += Math.floor(refund);
  save.robots = [];
  // Robots over the cap (old saves had up to 2 per workshop level) go back as scrap: the strongest ones stay.
  const allRobots = (Array.isArray(input.robots) ? input.robots : []).filter(r => r && ROBOTS[r.type]);
  const worth = r => robotInvested(r.type, Math.max(1, Math.floor(Number(r.lvl) || 1)), ROBOT_SPECS[r.type]?.[r.spec] ? r.spec : null);
  const keepN = Math.max(robotCap(save), perks.escolta ? 1 : 0), ranked = allRobots.map((r, i) => [r, i]).sort((a, b) => worth(b[0]) - worth(a[0]));
  const kept = new Set(ranked.slice(0, keepN).map(([, i]) => i));
  for (const [r, i] of ranked) if (!kept.has(i)) save.scrap += Math.floor(worth(r) * frac(r.hp));
  for (const r of allRobots.filter((_, i) => kept.has(i))) {
    const x = Number(r.x), z = Number(r.z);
    const want = Math.max(1, Math.floor(Number(r.lvl) || 1)), lvl = Math.max(1, Math.min(robotMaxLevel(moduleLevel(save, 'taller'), save.research || input.research), want)), spec = lvl >= ROBOT_SPEC_LEVEL && ROBOT_SPECS[r.type]?.[r.spec] ? r.spec : null;
    if (want > lvl && want < 1e5) save.scrap += Math.floor(robotInvested(r.type, want) - robotInvested(r.type, lvl)); // levels over the workshop's cap come back as scrap
    const zone = typeof r.zone === 'string' && AREAS[r.zone] ? r.zone : null, mode = r.mode === 'guard' ? 'guard' : r.mode === 'patrol' && zone ? 'patrol' : 'follow';
    const name = cleanName(r.name);
    save.robots.push({ type: r.type, x: Number.isFinite(x) ? Math.round(x * 10) / 10 : 0, z: Number.isFinite(z) ? Math.round(z * 10) / 10 : 3, mode, hp: frac(r.hp), lvl, spec, zone: mode === 'patrol' ? zone : null, ...(name ? { name } : {}), ...record(r) });
  }
  // Robots that fell in combat and can be put back from the workshop (same level, speciality, name and post). Until December 2026
  // this list lived only in the page and kept the last 10: reloading, or losing more than 10 in a wave, lost them for good.
  const fallen = (Array.isArray(input.fallen) ? input.fallen : []).filter(f => f && ROBOTS[f.type]).slice(0, FALLEN_MAX).map(f => {
    const lvl = int(f.lvl, 1, 1e5, 1), zone = typeof f.zone === 'string' && AREAS[f.zone] ? f.zone : null, mode = f.mode === 'guard' ? 'guard' : f.mode === 'patrol' && zone ? 'patrol' : 'follow', name = cleanName(f.name);
    return { type: f.type, lvl, spec: lvl >= ROBOT_SPEC_LEVEL && ROBOT_SPECS[f.type]?.[f.spec] ? f.spec : null, mode, zone: mode === 'patrol' ? zone : null, x: Math.round((Number(f.x) || 0) * 10) / 10, z: Math.round((Number(f.z) || 0) * 10) / 10, ...(name ? { name } : {}) };
  });
  if (fallen.length) save.fallen = fallen;
  const doors = new Set(HATCHES.flatMap(h => h.tiles.map(([x, z]) => tileKey(x, z))));
  save.holes = [];
  for (const h of (Array.isArray(input.holes) ? input.holes : []).slice(0, 80)) {
    if (!Array.isArray(h)) continue;
    const [x, z, nx, nz] = h.map(v2 => int(v2, -GRID, GRID));
    if (Math.abs(nx) + Math.abs(nz) !== 1 || floor.has(tileKey(x, z)) || doors.has(tileKey(x, z)) || !floor.has(tileKey(x - nx, z - nz)) || !AREAS[floor.get(tileKey(x - nx, z - nz)).area].wide) continue;
    save.holes.push([x, z, nx, nz]);
  }
  save.seen = (Array.isArray(input.seen) ? input.seen : []).filter(t => ENEMIES[t]);
  // Floor the Tragamundos tore off and nobody has paid to put back yet.
  const rekey = k => (input.gk || !Number.isInteger(k) ? k : tileKey(Math.floor(k / (OLD_GRID * 2 + 1)) - OLD_GRID, (k % (OLD_GRID * 2 + 1)) - OLD_GRID));
  const eaten = [...new Set((Array.isArray(input.eaten) ? input.eaten : []).map(rekey).filter(k => Number.isInteger(k) && floor.has(k) && AREAS[floor.get(k).area].wide))].slice(0, 600); if (eaten.length) save.eaten = eaten;
  Object.assign(save, cleanRaidFields(input));
  { const owe = num(input.debt, 0, BIG, 0); if (owe > 0) save.debt = owe; }
  { const d = input.drip === undefined ? (save.wave >= 12 ? save.wave + 1 : 0) : int(input.drip, 0, 1e7, 0); save.drip = d; }
  { const d = input.drip3 === undefined ? (save.wave >= 12 ? save.wave + 1 : 0) : int(input.drip3, 0, 1e7, 0); save.drip3 = d; const c = cleanPets(input, ENEMIES); if (c) save.pets = c; const t = cleanTrader(input, save.wave); if (t) save.trader = t; }
  { const d = input.drip2 === undefined ? (save.wave >= 12 ? save.wave + 1 : 0) : int(input.drip2, 0, 1e7, 0); save.drip2 = d; }
  if (input.reto && typeof input.reto === 'object') save.reto = { s: int(input.reto.s, 0, 1e6, 0), best: int(input.reto.best, 0, 1e6, 0), won: int(input.reto.won, 0, 1e7, 0) };
  if (input.rules && typeof input.rules === 'object') { save.rules = {}; for (const id of [...RULE_IDS, 'score']) if (input.rules[id] > 0) save.rules[id] = int(input.rules[id], 0, 1e12, 0); }
  if (input.tutOff) save.tutOff = true;
  if (Array.isArray(input.bread)) save.bread = [...new Set(input.bread.filter(t => ENEMIES[t]))];
  if (Array.isArray(input.logSeen)) save.logSeen = [...new Set(input.logSeen.filter(x => typeof x === 'string' && x.length < 60))].slice(-6000);
  if (Array.isArray(input.known)) save.known = [...new Set(input.known.filter(x => typeof x === 'string' && x.length < 60))].slice(-1500);
  // The last wave's damage taken and kills by zone (Mando → Análisis survives a reload).
  const zmap = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => AREAS[k]).map(([k, v]) => [k, num(v, 0, BIG, 0)]).filter(([, v]) => v > 0));
  const zh = zmap(input.zlast?.hurt), zk = zmap(input.zlast?.kills); if (Object.keys(zh).length || Object.keys(zk).length) save.zlast = { hurt: zh, kills: zk };
  const lb = input.lastbb;
  if (lb && typeof lb === 'object' && int(lb.n, 0, 1e7, 0) > 0) save.lastbb = { n: int(lb.n, 1, 1e7, 1), won: Boolean(lb.won), secs: int(lb.secs, 0, 1e5, 0), core: frac(lb.core), lost: int(lb.lost, 0, 1e6, 0), robots: int(lb.robots, 0, 1e6, 0), hatches: int(lb.hatches, 0, 1e4, 0),
    dmg: Object.fromEntries(['turret', 'robot', 'player', 'ally'].map(k => [k, num(lb.dmg?.[k], 0, BIG, 0)])), coreBy: (Array.isArray(lb.coreBy) ? lb.coreBy : []).filter(x => Array.isArray(x) && ENEMIES[x[0]]).slice(0, 4).map(([t, v]) => [t, frac(v)]) };
  return save;
}
// Older saves are carried forward, never wiped: when the map changes, what was spent on turrets comes back as scrap.
// Every future change to the save must add its step here (or in normaliseSave) so nobody loses their progress.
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
    save.robots = (Array.isArray(input.robots) ? input.robots : []).filter(r => r && ROBOTS[r.type]).slice(0, robotCap(save)).map(r => ({ type: r.type, x: 0, z: 3, mode: 'follow', hp: 1, lvl: 1, spec: null, zone: null }));
    save.seen = (Array.isArray(input.seen) ? input.seen : []).filter(t => ENEMIES[t]);
  } else {
    // Story mode (v1): its waves were a 10-wave chapter; keep the record and give a head start.
    save.scrap += 50 * int(input.wave, 0, 10); save.shards += int(input.shards, 0, 1e6);
  }
  for (let n = 1; n <= save.best; n++) save.memory += memoryFor(n);
  return save;
}
export const fillName = (text, name) => String(text).replaceAll('{name}', name || 'desconocido');

// ---------- What is new (cards that explain each new thing when it arrives) ----------
// Each trait of a creature, with how to deal with it, for the «new enemy» card.
const TRAITS = [
  ...FREAK_TRAITS,
  ['solo', 'Solo él, a por el corazón', 'Camina en línea recta al reactor a través de lo que hayas construido. Solo el frío lo frena: enjambres con Escarcha y bobinas de arco, cuantos más mejor. Si lo toca, el reactor no se puede reparar.'],
  ['boss', 'Jefe', 'Mucha vida y habilidades propias. Concentra el fuego: láser, raíl y tiradores.'],
  ['air', 'Vuela', 'Pasa por encima de barricadas y compuertas: pon torretas a lo largo de su camino.'],
  ['ghost', 'Atraviesa compuertas', 'Las compuertas cerradas no lo paran: cubre también lo que hay detrás.'],
  ['stalker', 'Invisible', 'Solo se ve con focos, bengalas o cerca de una baliza táctica. Sin luz, tus torretas no le disparan.'],
  ['emp', 'Apaga torretas', 'Suelta pulsos que apagan torretas y robots: reparte la defensa.'],
  ['disruptor', 'Apaga torretas en área', 'Sus disparos dejan sin energía todo lo que pillan: no lo dejes acercarse.'],
  ['drill', 'Taladra el casco', 'Abre agujeros nuevos en el casco: suéldalos entre oleadas.'],
  ['breaker', 'Rompe estructuras', 'Se para a morder barricadas, torretas y compuertas: ponle fuego delante de ellas.'],
  ['grows', 'Crece', 'Cada cosa que destruye lo hace más grande y más duro: mátalo pronto.'],
  ['bloat', 'Explota', 'Revienta al llegar o al morir: mátalo de lejos (mortero, raíl, tiradores).'],
  ['sapper', 'Revienta torretas', 'Va a por tus torretas: barricadas delante y fuego que llegue lejos.'],
  ['robothunter', 'Caza robots', 'Hace triple daño a robots y marines: que tus torretas lo reciban primero.'],
  ['lancer', 'Dispara de lejos', 'Tiene más alcance que una torreta básica: mortero, raíl o tu rifle.'],
  ['gunner', 'Dispara', 'Te dispara a ti y a lo tuyo desde lejos.'],
  ['volley', 'Ráfagas', 'Lanza varias balas a la vez: los escudos ayudan.'],
  ['singer', 'Cura a los suyos', 'Cura a los Vítreos de alrededor: mátalo el primero.'],
  ['converts', 'Convierte robots', 'Puede poner tus robots de su parte: que no se le acerquen.'],
  ['excommunicates', 'Invierte los controles', 'Si te alcanza, te mueves al revés unos segundos.'],
  ['slam', 'Golpe en área', 'Machaca todo lo que tiene alrededor: no amontones defensas.'],
  ['noslow', 'No se frena', 'Nada lo frena: daño directo.'],
  ['corerunner', 'Va al reactor', 'Ignora tu defensa y corre al núcleo: deja fuego cerca del reactor.'],
  ['spawns', 'Invoca', 'Suelta crías sin parar: mátalo pronto y usa daño en área.'],
  ['blink', 'Se teletransporta', 'Aparece donde no lo esperas: reparte torretas, no las juntes todas en una entrada.'],
  ['charge', 'Embiste', 'Carga en línea recta: barricadas para pararlo.'],
  ['mirror', 'Devuelve el daño', 'Devuelve parte de lo que recibe: robots y rifle mejor que torretas.'],
  ['shredder', 'Destroza defensas', 'Desguaza torretas y robots rápido: que no llegue a ellos.'],
  ['pull', 'Arrastra', 'Te arrastra hacia él (y a tus robots): mantén la distancia.'],
  ['freezer', 'Congela torretas', 'Deja tus torretas heladas un rato: ten de sobra.'],
  ['lighteater', 'Se come la luz', 'Apaga los focos: lleva bengalas y pon balizas tácticas.'],
  ['latch', 'Se engancha', 'Se pega a tus robots y los va comiendo: los mecánicos ayudan.'],
  ['webber', 'Teje redes', 'Frena a los tuyos: torretas fijas y alcance.'],
  ['mechhunter', 'Caza mecánicos', 'Va directo a por los que reparan: protégelos con torretas o con bastiones, que lo atraen.'],
  ['jammer', 'Interferencia', 'Tus mecánicos no reparan cerca de él (las torres de reparación sí): mátalo primero o ten torres de reparación.'],
  ['saboteur', 'Va a por tus máquinas', 'Va a por tus máquinas (oxígeno, taller…): protégelas.'],
  ['meteorcall', 'Llama meteoritos', 'Hace caer rocas sobre tu estación.'],
  ['blackout', 'Apagón', 'Deja la estación a oscuras: focos y bengalas.'],
  ['summonboss', 'Invoca jefes', 'Trae a otros jefes a la pelea.'],
  ['splits', 'Se parte', 'Al morir suelta más criaturas: daño en área para limpiar.'],
  ['shieldaura', 'Escudo de grupo', 'Los Vítreos a su alrededor reciben la mitad de daño: mátalo el primero.'],
  ['anomaly', 'Anomalía', 'Cada una tiene tres habilidades al azar de otros Vítreos: mírala bien antes de decidir.'],
  ['human', 'Humano', 'Entra por un boquete en el casco, no por las compuertas.'],
];
// The creatures you have met but not marked as read in the bestiary (save.bread: the ones you have read). Everything starts unread
// (César asked that players who already have progress see it all as unread and mark it themselves).
export const unreadBeasts = save => (save.seen || []).filter(t => ENEMIES[t] && !ENEMIES[t].spRole && !ENEMIES[t].frigate && !(save.bread || []).includes(t));
export const enemyTraits = def => TRAITS.filter(([k]) => def?.[k]).map(([, label, tip]) => ({ label, tip }));
// The research you can start right now (wave reached and lab high enough).
export function researchReady(save) {
  const n = save.wave + 1, lab = moduleLevel(save, 'lab');
  if (!lab) return [];
  return Object.entries(RESEARCH).filter(([id, r]) => !(save.research || {})[id] && (r.wave || 0) <= n && (r.lab || 1) <= lab).map(([id]) => id);
}
// On the first load of an old save, everything that is already there counts as known (no flood of old news).
export const seedKnown = save => researchReady(save).map(id => `res:${id}`);
// The cards for what is new in the coming wave: creatures never seen, research that just became possible, and everything that
// starts with this wave (mutations, breaches, events, radio calls, missions, modules, themes, eras, relics).
const eaterText = (n, save, sp) => { const at = eaterSide(n, save); return `${sp.intro} Se agarrará por el norte de ${at ? AREAS[at.zone].name : 'una de tus zonas'} y la irá arrancando a mordiscos: el suelo y lo que haya encima. Cada mordisco sacude el reactor más que el anterior y, mientras siga agarrado, el reactor no se puede reparar. Lleva allí tus torretas más fuertes (mover es barato), a tiro del borde pero no pegadas: todas las que lo alcancen le disparan a él primero. Lo que se coma se queda comido hasta que pagues la reparación.`; };
export function newsFor(save) {
  const n = save.wave + 1, known = new Set(save.known || []), out = [], add = (id, card) => { if (!known.has(id)) out.push({ id, ...card }); };
  if (save.mission) return out;
  for (const t of newEnemiesIn(n, save)) { const d = ENEMIES[t]; if (!d || d.frigate) continue; add(`enemy:${t}`, { kind: d.boss ? 'boss' : 'enemy', type: t, title: d.name, text: d.text || '', traits: enemyTraits(d), count: waveSchedule(n, save).filter(e => e.type === t).length }); }
  const fresh = researchReady(save).filter(id => !known.has(`res:${id}`));
  if (fresh.length) out.push({ id: `res:${fresh.join(',')}`, ids: fresh.map(id => `res:${id}`), kind: 'research', title: fresh.length > 1 ? `${fresh.length} investigaciones nuevas` : RESEARCH[fresh[0]].name, items: fresh.map(id => ({ id, name: RESEARCH[id].name, text: RESEARCH[id].text || '' })) });
  for (const m of MUTATIONS) if (m.from === n) add(`mut:${m.id}`, { kind: 'mutation', title: `Mutación: ${m.name}`, text: m.text || '' });
  for (const h of HATCHES) if (h.from === n && h.from > 1) add(`hatch:${h.id}`, { kind: 'hatch', title: `Brecha nueva: ${h.name}`, text: 'Los Vítreos también entrarán por aquí desde esta oleada. Cúbrela con torretas o barricadas.' });
  for (const [id, e] of Object.entries(EVENTS)) if (e.from === n) add(`event:${id}`, { kind: 'event', title: e.name, text: e.text || '' });
  for (const [id, c] of Object.entries(CALLS)) if (c.from === n) add(`call:${id}`, { kind: 'call', title: `Radio: ${c.name}`, text: `${c.text || ''} Se pide desde la radio (tecla C) con favor de la flota.` });
  for (const [id, m] of Object.entries(MISSIONS)) if (m.from === n) add(`mission:${id}`, { kind: 'mission', title: `Misión: ${m.name}`, text: `${m.text || ''} Llegará como llamada de socorro por la radio.` });
  for (const [id, m] of Object.entries(MODULES)) if (m.unlock === n && n > 1) add(`module:${id}`, { kind: 'module', title: `Módulo: ${m.name}`, text: m.auto ? `${m.text} Se ha acoplado solo: ya está aquí.` : `${m.text || ''} Acóplalo desde la Estación (tecla M).` });
  for (const id of AUTO_MODULES) { const m = MODULES[id]; if (m.unlock - 15 === n) add(`wreck:${id}`, { kind: 'module', title: `Un pecio se acerca: ${m.name}`, text: `Se acoplará solo al superar la oleada ${m.unlock - 1}, te guste o no. ${m.text} Ahorra para defenderlo.` }); }
  for (const [id, t] of Object.entries(THEMES)) if (t.from === n) add(`theme:${id}`, { kind: 'theme', title: `Oleada temática: ${t.name}`, text: `${t.text || ''} Desde ahora puede tocar alguna oleada así.` });
  for (const e of ERAS) if (e.from === n && n > 1) add(`era:${e.from}`, { kind: 'era', title: `Era: ${e.name}`, text: e.text || '' });
  for (const e of stationEventsFor(n)) if (e.from === n) add(`ev:${e.id}`, { kind: 'event', title: `Suceso nuevo: ${e.name}`, text: `${e.text} Pasa en esta oleada y, desde ahora, volverá de vez en cuando.` });
  if (n === DETACH_WAVE + 15) add('detach', { kind: 'event', title: 'Desacoples de módulos', text: 'Desde esta oleada, cada 20, a mitad de oleada uno de tus módulos se suelta de la estación: su pasillo se abre al vacío y solo llegas con portales. Lo de dentro tiene que aguantar solo; si cae, los Vítreos cruzan flotando hacia el reactor. Al acabar se vuelve a acoplar.' });
  if (n === IRRUPT_FROM) add('irrupciones', { kind: 'event', title: 'Irrupciones', text: 'Desde ahora, cada 20 oleadas algo enorme revienta el casco de una de tus zonas y arrasa lo que hay. Los escudos protegen.' });
  const va = variantFor(n); if (va) add(`var:${n}`, { kind: 'enemy', type: va.base, title: va.name, text: `Una variante nueva de ${ENEMIES[va.base].name}, más dura y con habilidades que no tenía.`, traits: enemyTraits(Object.fromEntries(va.flags.map(f => [f, true]))), count: 0 });
  const ir = irruptionFor(n); if (ir?.kind === 'event') add(`irr:${n}`, { kind: 'event', title: '¡Irrupción!', text: `En esta oleada algo enorme (${ENEMIES[ir.creature]?.name || 'un bruto'}) atravesará el casco de una de tus zonas y arrasará todo lo que tengas construido ahí. Te avisará 5 s antes: saca a tus robots. Nunca toca el reactor ni la zona del purificador.` });
  const sb = soloBossFor(n); if (sb) add(`solo:${n}`, { kind: 'hito', type: sb.base, title: sb.name, sub: sb.title, text: `${sb.intro} En esta oleada no viene nada más: solo él. Es rápido y camina en línea recta hacia el reactor, apartando y reventando lo que tenga cerca (robots incluidos: que disparen desde lejos). Cada golpe que lo frena le cuesta: con enjambres con Escarcha y proyectores crio a tope irá a paso de tortuga; sin frío llegará al corazón.`, attacks: ['Onda de choque', 'Paso del Peregrino', 'Derrumbe', 'Lluvia de meteoritos', 'Golpe al corazón'] });
  const en = encounterFor(n); if (en) add(`enc:${n}`, { kind: 'hito', type: en.base, title: en.name, sub: en.title, text: `${en.intro} ${en.text} Qué hacer: ${en.todo}` });
  if (n === GOLD_FROM) add('gold', { kind: 'enemy', type: 'goldling', maybe: true, title: 'Se habla de un Vítreo de oro', text: 'Dicen que a veces, sin avisar, cruza la estación uno que no ataca a nadie. Si lo ves, suelta todo y ve a por él.' });
  if (save.giveback) add('giveback', { kind: 'event', title: 'Torretas retiradas', text: `El proyector crio, el hangar de drones y la singularidad ya no están: aportaban poco. Te hemos devuelto enteras ${save.giveback.n ? `${save.giveback.n} torreta${save.giveback.n > 1 ? 's' : ''} (${Math.round(save.giveback.scrap).toLocaleString('es-ES')} de chatarra)` : 'sus investigaciones'}${save.giveback.shards ? ` y ${Math.round(save.giveback.shards).toLocaleString('es-ES')} esquirlas` : ''}. Ahora frenan las bobinas de arco, y las balizas tácticas ven a los invisibles.` });
  const sp = setPieceFor(n); if (sp) add(`hito:${n}`, { kind: 'hito', title: sp.name, sub: sp.title, text: sp.eater ? eaterText(n, save, sp) : `${sp.intro} Llega en esta oleada${sp.irrupt ? ' reventando el casco de una de tus zonas (lo de esa zona salta por los aires)' : ''}. Te enseña cada ataque en el suelo antes de darlo: un círculo o una línea roja que se llena. Sal de ahí (y tus robots) o mátalo antes.`, attacks: [...new Set(sp.phases.flat().map(spAttackName))] });
  { const sc = sectorFor(n); if (sc.from === n && n > 1) add(`sector:${n}`, { kind: 'sector', title: `Rumbo: ${sc.name}`, text: `${sc.text} La Lázaro llega aquí en esta oleada.` }); }
  for (const m of MECHANICS) if ((DRIP_BY[m.id] ? opensAt(save, m.id) : m.from) === n) add(`mech:${m.id}`, { kind: 'event', title: m.name, text: m.text });
  for (const d of DRIP) if (d.name && opensAt(save, d.id) === n) add(`gear:${d.id}`, { kind: 'event', title: d.name, text: d.text });
  const relic = relicAt(n); if (relic) add(`relic:${n}`, { kind: 'relic', title: `Reliquia: ${relic.name}`, text: `${relic.text}. Es tuya para siempre, también en partidas nuevas.` });
  return out;
}

// New systems come one at a time (César: «no quiero que sea todo de golpe»). `from` is when each one opens in a new run; a game that was
// already past that when they arrived (save.drip = its wave that day) gets them every few waves, in the order of `after`.
export const DRIP = Object.freeze([
  { id: 'gear', from: 12, after: 0 }, { id: 'grenade', from: 12, after: 0 },
  { id: 'alert', from: 100, after: 3 }, { id: 'barrier', from: 62, after: 5, name: 'Equipo: el escudo personal', text: 'El escudo ya no te hace invulnerable: aguanta una parte de tu vida y se rompe. Súbelo en Equipo; desde el nivel 5, espejo o cúpula.' },
  { id: 'monolith', from: 120, after: 1 },
  { id: 'orbital', from: 30, after: 9, name: 'Equipo: el ataque orbital', text: 'El orbital también se mejora en Equipo. Desde el nivel 5, barrido (recorre una línea) o salva triple.' },
  { id: 'flare', from: 22, after: 14, name: 'Equipo: la bengala', text: 'La bengala se mejora en Equipo. Desde el nivel 5, napalm (quema) o reclamo (atrae a todos los que la ven).' },
  { id: 'voidbomb', from: 305, after: 19, name: 'Equipo: la bomba de vacío', text: 'La bomba de vacío se mejora en Equipo. Desde el nivel 5, horizonte (más grande) o colapso (explota al cerrarse).' },
  // Christmas of 2026 (`gen` 2 counts from save.drip2, the wave a game had when they arrived).
  { id: 'mandos', gen: 2, from: 18, after: 0, name: 'A los mandos de una torreta', text: 'En plena oleada, pon el ratón encima de una torreta y pulsa Intro (o su botón «Manejar»): te metes dentro y la disparas tú, desde arriba o en primera persona. Cada una se maneja a su manera y pega con tu fuerza y la suya. Intro otra vez para salir.' },
  { id: 'carga', gen: 2, from: 22, after: 0, name: 'La última carga', text: 'Cuando ya no entra nadie y quedan pocos, se acabó buscarlos por la estación: los que quedan se lanzan todos a la vez a por el reactor. Corren más, pero les duele más todo.' },
  { id: 'retos', gen: 2, from: 25, after: 1, name: 'Un reto por oleada', text: 'Cada oleada sin jefe trae un reto pequeño: lo ves en «Próxima oleada» y arriba mientras juegas. Cumplirlo da esquirlas, y seguir la racha, más. Cada cinco seguidos cae una cápsula con regalo. Fallar solo te cuesta la racha.' },
  { id: 'r_concierto', gen: 2, from: 61, after: 2, name: 'Oleadas con regla: Concierto', text: 'Alguna oleada cambia las reglas durante un rato; te avisa antes en «Próxima oleada». En el Concierto todos se mueven al ritmo de la música, y lo que dispares justo en el golpe pega el triple.' },
  { id: 'r_suero', gen: 2, from: 77, after: 10, name: 'Oleadas con regla: Suero gigante', text: 'Caen cápsulas de suero: cógelas y crece como una casa durante veinte segundos. Pisa todo lo que encuentres.' },
  { id: 'r_bola', gen: 2, from: 93, after: 16, name: 'Oleadas con regla: La bola', text: 'Una bola de demolición en mitad de la estación. Dispárale, empújala o embístela con la esquiva.' },
  { id: 'r_bucle', gen: 2, from: 117, after: 24, name: 'Oleadas con regla: Bucle temporal', text: 'Cada dieciséis segundos queda un eco tuyo que repite lo que hiciste, disparos incluidos.' },
  { id: 'r_arcade', gen: 2, from: 141, after: 32, name: 'Oleadas con regla: Fallo de simulación', text: 'La estación se rompe a ocho bits. Coge las monedas que sueltan: los puntos se pagan.' },
  { id: 'belt', gen: 2, from: 36, after: 1, name: 'Pieza nueva: la cinta', text: 'Una cinta en el suelo que corre hacia fuera: los Vítreos que la pisan avanzan a la mitad. Ponla donde más disparan tus torretas. Arrastra para poner varias; en su panel la giras.' },
  { id: 'trap', gen: 2, from: 72, after: 7, name: 'Pieza nueva: la escotilla al vacío', text: 'Espera a tener Vítreos encima, se abre y los tira al espacio. Lo que cae se lleva su botín.' },
  { id: 'crane', gen: 2, from: 95, after: 12, name: 'Pieza nueva: la grúa', text: 'Agarra al Vítreo más duro que alcanza y lo estampa donde más hay. Puedes tener pocas: elige bien el sitio.' },
  { id: 'fusion', gen: 2, from: 110, after: 4, name: 'Fusión de torretas', text: 'Pon cuatro torretas iguales pegadas, en fila o en cuadrado de 2×2, y toca una: se unen en una Mk II que pega como las cuatro y un 60 % más, aguanta un 50 % más, ocupa una casilla y gasta la misma energía. Luego puedes moverla o separarla. Balizas, escudos, amplificadores y torres de reparación también.' },
  { id: 'speaker', gen: 2, from: 130, after: 18, name: 'Pieza nueva: el altavoz', text: 'Golpea al ritmo de la música: cada medio compás, una onda que daña, empuja y frena. Dos que tocan a la vez en el mismo sitio pegan un 60 % más.' },
  // The nights before 2027 (`gen` 3 counts from save.drip3).
  { id: 'merchant', gen: 3, from: 52, after: 4, name: 'El Mercader extraño', text: 'Cada cuarenta oleadas atraca alguien que no debería estar ahí. Trae tres tratos y coges uno, o ninguno. No cobra en chatarra: se lleva niveles, tu música o tu sombra. Se va cuando empiezas la oleada siguiente.' },
  { id: 'tamer', gen: 3, from: 40, after: 1, name: 'El Domador', text: 'Tienes una jaula por oleada (tecla «+»). Lánzala donde estén cayendo Vítreos y se queda con el más raro que muera dentro: sale una cría que lucha contigo con su propio instinto y crece en cada oleada que ganas. Están en el panel Corral: elige quién sale, y más adelante funde a dos en uno.' },
]);
const DRIP_BY = Object.fromEntries(DRIP.map(d => [d.id, d]));
export const opensAt = (save, id) => { const d = DRIP_BY[id]; const at = d?.gen === 3 ? save?.drip3 : d?.gen === 2 ? save?.drip2 : save?.drip; return !d ? 0 : Math.max(d.from, at ? at + d.after : 0); };
export const isOpen = (save, id, n = (save?.wave || 0) + 1) => Math.max(n, 0) >= opensAt(save, id);

// Things that change how the game works and had no card of their own (now they get one, and they stay in the logbook).
export const MECHANICS = Object.freeze([
  { id: 'robotfix', from: ROBOT_NO_REPAIR_WAVE, name: 'Robots: solo los mecánicos', text: 'Desde esta oleada los robots ya no se reparan pagando: solo los arreglan los mecánicos (a los soldados y entre ellos). Ten alguno.' },
  { id: 'adapt', from: ADAPT_WAVE, name: 'Adaptación', text: 'Si un solo tipo de defensa (torretas o robots) hace más del 70 % del daño en una oleada, la siguiente le resiste un 40 %. Mezcla.' },
  { id: 'frigates', from: FRIGATE_WAVE, name: 'Fragatas entre jugadores', text: 'Con este récord puedes mandar fragatas a la estación de otro jugador (tecla J) y él a la tuya. Si la derribas, te quedas con lo que costó.' },
  { id: 'bossrace', from: 49, name: 'Jefes: uno cada 50 oleadas', text: 'Solo hay jefe en la 50, la 100, la 150… y cada uno es un muro. Mientras vive, el reactor no se puede reparar y cada poco carga contra él: cada golpe duele más. Quítale un 3 % de vida mientras carga y lo pierde. Las torretas que lo tengan a tiro le disparan a él primero.' },
  { id: 'leads', from: LEAD_FROM, name: 'Cabecillas', text: 'En cada oleada vienen unos pocos cabecillas: más grandes, con corona de luz y un letrero que dice qué hacen. Cada uno vale por muchos de los suyos y aguanta lo bastante para usar lo que sabe. Míralos: son lo que más daño hace de cada oleada.' },
  { id: 'trophies', from: 51, name: 'Trofeos de jefe', text: 'Cada jefe vencido te da a elegir uno de tres poderes, para siempre. Van cambiando cómo juega tu estación. Se ven girando alrededor del reactor y en la sala de trofeos (panel Trofeos).' },
  { id: 'pacts', from: 51, name: 'Pactos', text: 'Firma un pacto y cambia una regla hasta vencer al siguiente jefe: algo se complica, algo se dispara. Si lo cumples te quedas su sello para siempre y cuatro oleadas de chatarra. Solo uno a la vez; romperlo te deja sin pactos hasta ese jefe.' },
  { id: 'falls', from: 50, name: 'Caer ya no es empezar de nuevo', text: `Si pierdes una oleada dos veces vuelves al último jefe que venciste (o ${FALL_BACK} oleadas atrás, si queda más cerca) con toda tu estación reparada, ${RESCUE_WAVES} oleadas de chatarra del seguro y, en la vuelta, cada oleada que ganas despeja hasta cinco de golpe (cobras todas) y te da a elegir una mejora hasta el siguiente jefe. Además, tu récord convertido en legado, un trofeo que puedes cambiar y un pacto por elegir.` },
  { id: 'threat', from: 2 * THREAT_STEP + 1, name: 'Saltos de amenaza', text: 'Cada 25 oleadas (51, 76, 101…) la vida y el daño de los Vítreos suben de golpe. Entre salto y salto la curva es más suave: aprovecha para prepararte.' },
  { id: 'learn', from: LEARN_WAVE, name: 'Los Vítreos aprenden', text: 'Recuerdan qué tipos de torreta y robot les hacen más daño y resisten lo que pase del 25 % del total (del todo hacia la 150). Cambiar de arma cada oleada no cuela: mezcla de verdad.' },
  { id: 'horde', from: HORDE_FROM, name: 'Hordas', text: 'Desde aquí cada criatura llega como varias copias más débiles: muchos más Vítreos, cada uno con menos vida. El daño en área rinde más.' },
  { id: 'aimed', from: AIM_FROM, name: 'Te tienen fichado', text: 'Los Vítreos también van a por ti: cada pocos segundos uno te apunta y caen tres disparos seguidos donde estés. Andando no te dan; parado, a la segunda ráfaga caes. Y los que pasan cerca te persiguen. Cada vez que te derriban en la misma oleada tardas más en volver.' },
  { id: 'encounters', from: ENCOUNTERS[0].n - 1, name: 'Grandes encuentros', text: 'Entre jefe y jefe, unas pocas oleadas son distintas a todas: un tren, una cazadora que solo te quiere a ti, dos gemelas, una nave entera… No son muros como los jefes (no cargan contra el reactor), pero cada uno tiene su manera de ganarse y pagan bien. La tarjeta te dice cuál viene y qué hacer.' },
  { id: 'thin', from: HORDE_PEAK + 1, name: 'Menos, pero de verdad', text: 'Se acabaron las hordas de relleno. Desde aquí vienen cada vez menos Vítreos (en quince oleadas pasan de unos cinco mil a seiscientos), y cada uno lleva la vida y el daño de todos los que faltan. Son más grandes, aguantan lo bastante para usar sus habilidades y encima de ellos sale qué están haciendo.' },
  { id: 'bossevo', from: 45, name: 'Jefes que evolucionan', text: 'Cada jefe que vuelve 40 oleadas después de su debut (y luego cada 80) gana algo nuevo: Furia, Coraza de cristal, Prole y Onda de choque.' },
  { id: 'gear', from: 12, name: 'Equipo', text: 'Tus habilidades suben de nivel con chatarra en el panel Equipo. Arrancan una parte de la vida de lo que tocan (valen igual en cualquier oleada) y desde el nivel 5 cada una se bifurca en dos formas de usarla. Empiezas con la granada: de racimo o imán. Las demás se irán abriendo.' },
  { id: 'alert', from: 100, name: 'La alerta del Cristal', text: 'Cada oleada que ganas con el reactor casi intacto (90 % o más) sube la alerta un nivel: los Vítreos vienen algo más duros y pegan más, y dejan algo más de chatarra. Si el reactor baja del 60 %, la alerta baja; si pierdes, baja mucho. El nivel sale en la tarjeta de la próxima oleada.' },
  { id: 'monolith', from: 120, name: 'Monolitos', text: 'De vez en cuando (una oleada de cada ocho, más o menos) cae un pilar de cristal rosa dentro de la estación. Torretas y robots no le hacen nada: tienes que ir tú. Si lo dejas, late cada 12 s y cada latido es peor: muerde el reactor (8 %, 13 %, 18 %…), cura un tercio a todos los Vítreos y apaga las torretas de alrededor. Romperlo da las esquirlas de tres oleadas.' },
  { id: 'raids', from: 375, name: 'Incursiones al planeta', text: 'Desde la 375, y cada 150 oleadas, puedes bajar a una fortaleza del planeta con todos tus robots (panel Planeta). Cinco salas y una mercenaria al final: si la vences, se viene a defender la estación. Si pierdes, vuelves a intentarlo 25 oleadas después.' },
  ...FROST_TIERS.slice(1).map((w, i) => ({ id: `frost${i + 2}`, from: w, name: `La Escarcha crece (nivel ${i + 2})`, text: 'Durante las oleadas el cristal cubre más suelo libre de las zonas amplias y cambia los caminos. Nunca cierra una entrada ni crece sobre lo que has construido, y al acabar se deshace.' })),
]);
// Where the Lázaro is drifting: the sky behind the station changes with the wave (control/deriva/space.js paints each one).
// After the last one, a new unknown sector every 100 waves, each with its own colours (seeded by the wave).
export const SECTORS = Object.freeze([
  { from: 1, id: 'tantalo', name: 'Órbita de Tántalo', text: 'La Lázaro gira alrededor de Tántalo, un gigante gaseoso violeta con sus lunas, satélites viejos y alguna roca suelta.' },
  { from: 25, id: 'cinturon', name: 'El Cinturón Roto', text: 'La estación deriva hacia un cinturón de asteroides. Rocas por todas partes, polvo y luces de minas abandonadas.' },
  { from: 60, id: 'carmesi', name: 'Nebulosa Carmesí', text: 'Columnas de gas rojo y naranja, una enana roja al fondo y cometas que cruzan.' },
  { from: 100, id: 'anillo', name: 'El Anillo', text: 'Un gigante azul con anillos enormes. La flota patrulla por aquí y a lo lejos se ven batallas.' },
  { from: 150, id: 'kepler', name: 'Ruinas de Kepler', text: 'Los restos de una estación como la tuya, partida en pedazos. Naves piratas se mueven entre los escombros.' },
  { from: 200, id: 'escarcha', name: 'Nebulosa de Escarcha', text: 'Una nebulosa helada, llena de cristales que flotan y cometas de hielo. De aquí viene la Escarcha.' },
  { from: 250, id: 'tormentas', name: 'Mar de Tormentas', text: 'Nubes de iones que se iluminan con rayos. Durante las oleadas, la tormenta se enciende.' },
  { from: 300, id: 'cementerio', name: 'El Cementerio de Naves', text: 'Cascos muertos a la deriva bajo un gigante rojo. Algo enorme pasa a veces por debajo.' },
  { from: 400, id: 'solnegro', name: 'El Sol Negro', text: 'Un sol eclipsado: solo se ve su corona. Todo es más oscuro aquí.' },
  { from: 500, id: 'abismo', name: 'El Abismo', text: 'Un agujero negro que dobla la luz de las estrellas a su alrededor. La estación gira en su borde.' },
  { from: 600, id: 'jardin', name: 'El Jardín de Cristal', text: 'Bosques de cristal verde flotando en el vacío y esporas que brillan.' },
  { from: 700, id: 'coro', name: 'La Catedral del Coro', text: 'Auroras que se mueven como si cantaran y agujas de cristal del tamaño de montañas.' },
  { from: 850, id: 'lluvia', name: 'La Lluvia de Estrellas', text: 'Aquí el cielo no para de caer: estrellas fugaces a cientos y una estrella dorada que lo vigila todo.' },
  { from: 1000, id: 'masalla', name: 'Más allá', text: 'Fuera de la galaxia. Se ve el núcleo entero, otras galaxias lejanas y restos de supernovas.' },
]);
export function sectorFor(n) {
  n = Math.max(1, n || 1);
  if (n < 1100) return [...SECTORS].reverse().find(sc => n >= sc.from);
  const k = Math.floor(n / 100), base = SECTORS[1 + (k * 7) % (SECTORS.length - 2)];
  return { ...base, from: k * 100, id: base.id, seed: k, name: `Sector ${k * 100}: ${base.name.replace(/^(El|La|Los|Las) /, '')} lejano`, text: `Nadie ha llegado tan lejos. ${base.text}` };
}

// Tanks: what the laser is for (César, December 2026: «que el láser sea muy potente contra los súper tanques»). Bosses, the
// armoured ones and the big ones — the same «heavy» class the simulator uses. The laser aims at them first and does LASER_TANK_K.
export const isTank = def => Boolean(def && (def.boss || (def.armor || 0) >= 0.3 || (def.hp || 0) >= 800));
export const LASER_TANK_K = 3;

// The logbook (Bitácora): every card the game has shown you, and everything that has arrived up to the wave you have reached,
// to read again whenever you want. Each entry: id, wave, cat (mechanic, event, enemy, milestone, research, radio, station),
// kind (as the news cards), title, text and, depending on the kind, traits, items or type.
export function logbook(save) {
  const reach = Math.max(save.best || 0, (save.wave || 0) + 1), known = new Set(save.known || []), lab = moduleLevel(save, 'lab'), out = [];
  const add = (wave, cat, e) => { if (wave <= reach) out.push({ wave, cat, ...e }); };
  const foes = new Set([...(save.seen || []), ...[...known].filter(id => id.startsWith('enemy:')).map(id => id.slice(6))]);
  for (const t of foes) { const d = ENEMIES[t]; if (!d || d.frigate || d.spRole || d.encounter) continue; out.push({ wave: d.from || 1, cat: 'enemy', id: `enemy:${t}`, kind: d.boss ? 'boss' : 'enemy', type: t, title: d.name, text: d.text || '', traits: enemyTraits(d) }); }
  const res = {};
  for (const [id, r] of Object.entries(RESEARCH)) if ((r.wave || 0) <= reach && ((r.lab || 1) <= lab || (save.research || {})[id])) (res[r.wave || 1] ||= []).push({ id, name: r.name, text: r.text || '' });
  for (const [w, items] of Object.entries(res)) add(Number(w), 'research', { id: `res@${w}`, kind: 'research', title: items.length > 1 ? `${items.length} investigaciones` : items[0].name, items });
  for (const m of MUTATIONS) add(m.from, 'mechanic', { id: `mut:${m.id}`, kind: 'mutation', title: `Mutación: ${m.name}`, text: m.text || '' });
  for (const h of HATCHES) if (h.from > 1) add(h.from, 'mechanic', { id: `hatch:${h.id}`, kind: 'hatch', title: `Brecha nueva: ${h.name}`, text: 'Los Vítreos también entran por aquí. Cúbrela con torretas o barricadas.' });
  for (const [id, e] of Object.entries(EVENTS)) add(e.from, 'mechanic', { id: `event:${id}`, kind: 'event', title: e.name, text: e.text || '' });
  for (let w = 2; w <= reach;) { const sc = sectorFor(w); if (sc.from === w) add(w, 'station', { id: `sector:${w}`, kind: 'sector', title: `Rumbo: ${sc.name}`, text: sc.text }); w = w < 1100 ? (SECTORS.find(x => x.from > w)?.from ?? 1100) : w + 100; }
  for (const m of MECHANICS) add(DRIP_BY[m.id] ? opensAt(save, m.id) : m.from, 'mechanic', { id: `mech:${m.id}`, kind: 'event', title: m.name, text: m.text });
  for (const d of DRIP) if (d.name) add(opensAt(save, d.id), 'mechanic', { id: `gear:${d.id}`, kind: 'event', title: d.name, text: d.text });
  for (const [id, c] of Object.entries(CALLS)) add(c.from, 'radio', { id: `call:${id}`, kind: 'call', title: `Radio: ${c.name}`, text: `${c.text || ''} Se pide desde la radio (tecla C) con favor de la flota.` });
  for (const [id, m] of Object.entries(MISSIONS)) add(m.from, 'radio', { id: `mission:${id}`, kind: 'mission', title: `Misión: ${m.name}`, text: `${m.text || ''} Llega como llamada de socorro por la radio.` });
  for (const [id, m] of Object.entries(MODULES)) if (m.unlock > 1) add(m.unlock, 'station', { id: `module:${id}`, kind: 'module', title: `Módulo: ${m.name}`, text: `${m.text || ''} ${m.auto ? 'Se acopla solo.' : 'Se acopla desde la Estación (tecla M).'}` });
  for (const [id, t] of Object.entries(THEMES)) add(t.from, 'mechanic', { id: `theme:${id}`, kind: 'theme', title: `Oleada temática: ${t.name}`, text: t.text || '' });
  for (const e of ERAS) if (e.from > 1) add(e.from, 'mechanic', { id: `era:${e.from}`, kind: 'era', title: `Era: ${e.name}`, text: e.text || '' });
  for (const e of STATION_EVENTS) add(e.from, 'event', { id: `ev:${e.id}`, kind: 'event', title: `Suceso: ${e.name}`, text: `${e.text} Desde que aparece, vuelve de vez en cuando.` });
  add(DETACH_WAVE + 15, 'event', { id: 'detach', kind: 'event', title: 'Desacoples de módulos', text: 'Cada 20 oleadas, a mitad de oleada uno de tus módulos se suelta: su pasillo se abre al vacío y solo llegas con portales. Lo de dentro aguanta solo; si cae, los Vítreos cruzan flotando hacia el reactor. Al acabar se vuelve a acoplar.' });
  add(IRRUPT_FROM, 'event', { id: 'irrupciones', kind: 'event', title: 'Irrupciones', text: 'Cada 20 oleadas entre hitos algo enorme revienta el casco de una zona (nunca la del reactor ni la del purificador) y arrasa lo construido ahí. Avisa 5 s antes: saca a tus robots. Lo que cubre un escudo queda tocado en vez de roto.' });
  for (let w = ENCOUNTERS[0].n; w <= reach; w++) { const en = encounterFor(w); if (en) out.push({ wave: w, cat: 'milestone', id: `enc:${w}`, kind: 'hito', type: en.base, title: en.name, sub: en.title, text: `${en.text} Qué hacer: ${en.todo}`, attacks: [], beaten: (save.best || 0) >= w }); }
  for (let w = 50; w <= reach; w += 50) {
    const beaten = (save.best || 0) >= w, sb = soloBossFor(w), sp = setPieceFor(w);
    if (sb) out.push({ wave: w, cat: 'milestone', id: `solo:${w}`, kind: 'hito', type: sb.base, title: sb.name, sub: sb.title, text: `${sb.intro} Viene solo, en línea recta al reactor, apartando y reventando lo que tiene cerca. Solo el frío lo frena (enjambres con Escarcha, bobinas de arco, barricadas eléctricas). Si toca el reactor, no se puede reparar mientras siga ahí.`, attacks: [], beaten });
    if (sp) out.push({ wave: w, cat: 'milestone', id: `hito:${w}`, kind: 'hito', type: sp.base, title: sp.name, sub: sp.title, text: sp.eater ? `${sp.intro} Se agarra por fuera a una de tus zonas y la arranca a mordiscos. El suelo comido se repara pagando.` : sp.intro, attacks: [...new Set(sp.phases.flat().map(spAttackName))], beaten: beaten || (save.achievements || {})[`hito_${sp.id}`] != null });
  }
  for (let w = VARIANT_FROM; w <= reach; w += 10) { const va = variantFor(w); if (va) out.push({ wave: w, cat: 'enemy', id: `var:${w}`, kind: 'enemy', type: va.base, title: va.name, text: `Variante de ${ENEMIES[va.base]?.name || va.base}, más dura y con habilidades que no tenía.`, traits: enemyTraits(Object.fromEntries(va.flags.map(f => [f, true]))) }); }
  for (let w = 10; w <= (save.best || 0); w += 10) { const r = relicAt(w); if (r) out.push({ wave: w, cat: 'station', id: `relic:${w}`, kind: 'relic', title: `Reliquia: ${r.name}`, text: `${r.text}. Tuya para siempre, también en partidas nuevas.` }); }
  const KIND_ORDER = ['sector', 'era', 'hito', 'boss', 'enemy', 'event', 'mutation', 'hatch', 'theme', 'module', 'call', 'mission', 'research', 'relic'];
  return out.sort((a, b) => b.wave - a.wave || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

// ---------- Milestones: a set piece every 50 waves ----------
// Each one is an encounter with a name, an entrance, three phases (by the boss's life) with attacks you see coming on the
// ground, and an ending. The engine plays them (control/deriva/setpieces.js); here is what they are and what they weigh.
// base: the creature they are built on; scale/color: how they look; life: extra life, as a share of the whole wave's life;
// press: how much harder the wave presses while it lasts (the simulator counts both). Attacks: slam, quake, charge, beam,
// meteors, eggs, pylons, hack, blackout, drain, burrow, split, shield, summon:<type>, pull, crystal, storm.
export const SETPIECES = Object.freeze([
  { n: 50, id: 'colosorey', name: 'El Coloso Rey', title: 'El que abrió el casco', base: 'kingcolossus', kin: 'colossus', scale: 1.15, color: 0xf2c14e, life: 0.7, press: 0.6,
    irrupt: true, intro: 'El casco tiembla bajo algo enorme. VERA: «Eso no es un Coloso… es el que los manda».', phases: [['fists', 'slam', 'quake'], ['fists', 'charge', 'quake', 'summon:roller'], ['charge', 'slam', 'fists', 'quake']], enrage: 110 },
  { n: 100, id: 'madre', name: 'La Madre del Enjambre', title: 'Reina de la colmena', base: 'broodqueen', kin: 'mother', scale: 1, color: 0xff6fd8, life: 0.6, press: 0.7,
    intro: 'Algo enorme cuelga del techo del hangar. Y está tejiendo.', phases: [['cocoon', 'eggs', 'summon:moth'], ['nuptial', 'cocoon', 'gale'], ['nuptial', 'cocoon', 'eggs', 'nuptial']], enrage: 120 },
  { n: 150, id: 'garra', name: 'Capitán Garra', title: 'El pirata que no muere', base: 'garraking', kin: 'captain', scale: 1.15, color: 0xff4a4a, life: 0.8, press: 0.8,
    intro: 'RADIO: «Lázaro, aquí el Capitán Garra. Vuestras torretas ahora son mías». Se ríe.', phases: [['broadside', 'hack', 'quake'], ['broadside', 'shield', 'summon:pirate', 'hack'], ['hack', 'charge', 'broadside', 'quake']], enrage: 120 },
  { n: 200, id: 'tirano', name: 'El Tirano', title: 'Bajo tus pies', base: 'tyrantking', kin: 'tyrant', scale: 1.15, color: 0xd0a040, life: 0.9, press: 0.9,
    irrupt: true, intro: 'No viene por las compuertas. Viene por debajo del suelo.', phases: [['sinkhole', 'burrow', 'slam'], ['sinkhole', 'charge', 'burrow', 'quake'], ['pylons', 'burrow', 'sinkhole', 'slam']], enrage: 130 },
  // El Tragamundos grabs the hull from outside and eats a zone (see isEaterWave below).
  { n: 250, id: 'tragamundos', name: 'El Tragamundos', title: 'Se come la estación', base: 'worldeater', scale: 1, color: 0xff5a2a, life: 0.25, press: 1, eater: true,
    intro: 'VERA: «Algo se ha agarrado al casco. Por fuera. Y… ¿eso que se oye es… masticar?».', phases: [['bite', 'lash'], ['bite', 'spew', 'bite', 'lash'], ['bite', 'pull', 'bite', 'spew']], enrage: 110 },
  { n: 300, id: 'leviatan', name: 'El Leviatán', title: 'Devorador de estaciones', base: 'leviathan', scale: 1.9, color: 0x3a6aff, life: 0.133, press: 1.9,
    irrupt: true, intro: 'VERA: «Hay algo del tamaño de la estación ahí fuera. Y se ha dado la vuelta hacia nosotros».', phases: [['charge', 'beam'], ['drain', 'quake', 'charge'], ['drain', 'beam', 'charge', 'slam']], enrage: 140 },
  { n: 350, id: 'devoraluz', name: 'El Devorador de Luz', title: 'La noche sin fin', base: 'nightmaw', scale: 1, color: 0xffb060, life: 1, press: 1.4, dark: true,
    intro: 'Las luces se apagan una a una. Algo se las está comiendo. Mientras viva, el reactor no se puede reparar, y cada banquete de luz que termine le arranca un trozo.', phases: [['feast', 'shadows'], ['feast', 'blackout', 'shadows', 'summon:stalker'], ['feast', 'shadows', 'drain', 'split']], enrage: 130 },
  { n: 400, id: 'eclipse', name: 'El Eclipse', title: 'Cuando se apaga el sol', base: 'blacksun', scale: 1, color: 0x9a5cff, life: 1.1, press: 1.4, dark: true,
    intro: 'El sol se apaga detrás de un ojo de cristal negro. Te ha encontrado. Mientras viva, el reactor no se puede reparar, y cada totalidad lo quema más que la anterior.', phases: [['moons', 'corona'], ['totality', 'corona', 'pull'], ['totality', 'moons', 'corona', 'shield']], enrage: 130 },
  { n: 500, id: 'abismo', name: 'El Guardián del Abismo', title: 'Lo que hay debajo', base: 'abysseye', scale: 1, color: 0x2ad0ff, life: 1, press: 1.2, rooted: true,
    intro: 'VERA: «El sónar marca fondo… debajo de la estación no hay fondo. ¿Entonces qué es eso que sube?».', phases: [['tentacles', 'grasp', 'ink'], ['tentacles', 'maelstrom', 'grasp', 'summon:voidling'], ['tentacles', 'gaze', 'maelstrom', 'grasp', 'ink']], enrage: 150 },
  { n: 550, id: 'plaga', name: 'La Colmena Madre', title: 'La plaga', base: 'hivemother', kin: 'swarmqueen', scale: 1.15, color: 0xb0ff40, life: 1.1, press: 1.2,
    intro: 'Huevos por todas partes y algo verde que se come las máquinas. Es una plaga.', phases: [['locusts', 'eggs', 'summon:parasite'], ['locusts', 'eggs', 'crystal'], ['eggs', 'hack', 'locusts', 'crystal']], enrage: 150 },
  { n: 600, id: 'hidra', name: 'La Hidra', title: 'Corta una, salen dos', base: 'hydraqueen', kin: 'hydra', scale: 1.1, color: 0x6dffb0, life: 1.2, press: 1.2,
    irrupt: true, intro: 'Tres cabezas. Luego cinco. Luego no las cuentes.', phases: [['heads', 'summon:hydrahead', 'slam'], ['heads', 'beam', 'summon:hydrahead', 'slam'], ['split', 'beam', 'heads', 'slam']], enrage: 150 },
  { n: 650, id: 'primigenio', name: 'El Ser Primigenio', title: 'Del otro lado', base: 'firstborn', kin: 'voidling', scale: 1.2, color: 0x7a40ff, life: 1.2, press: 1.2,
    intro: 'Aparece, desaparece, aparece dos veces. No sabes cuál es el de verdad.', phases: [['erase', 'split', 'pull'], ['erase', 'blackout', 'split', 'drain'], ['burrow', 'beam', 'erase', 'split']], enrage: 150 },
  { n: 700, id: 'coro', name: 'El Coro', title: 'La canción que rompe', base: 'choirmaster', kin: 'choir', scale: 1.1, color: 0xd070ff, life: 1.3, press: 1.3,
    intro: 'Primero oyes la música. Luego tus torretas empiezan a fallar al ritmo.', phases: [['hymn', 'pylons', 'storm'], ['hymn', 'shield', 'summon:acolyte', 'storm'], ['pylons', 'beam', 'hymn', 'storm']], enrage: 160 },
  { n: 750, id: 'ariete', name: 'El Gran Ariete', title: 'Asedio', base: 'greatram', kin: 'ram', scale: 1.15, color: 0xff7a2a, life: 1.3, press: 1.4,
    irrupt: true, intro: 'No busca tus torretas. Busca el reactor, en línea recta, y lo que haya en medio le da igual.', phases: [['stampede', 'charge', 'charge'], ['stampede', 'summon:ram', 'quake', 'charge'], ['charge', 'meteors', 'stampede', 'slam', 'charge']], enrage: 160 },
  { n: 800, id: 'nigromante', name: 'El Nigromante', title: 'El que no deja morir', base: 'gravelord', kin: 'necro', scale: 1.15, color: 0x6dff9c, life: 1.3, press: 1.3,
    intro: 'Lo que matas se vuelve a levantar. Y él se alimenta de tu reactor.', phases: [['reap', 'summon:wraith', 'drain'], ['reap', 'hack', 'crystal', 'summon:wraith'], ['split', 'drain', 'reap', 'hack']], enrage: 160 },
  { n: 850, id: 'heraldo', name: 'El Heraldo de las Estrellas', title: 'El cielo cae', base: 'skyherald', kin: 'herald', scale: 1.05, color: 0xffe066, life: 1.49, press: 1.61,
    intro: 'VERA: «Lluvia de meteoritos… no, espera. Los está llamando él».', phases: [['constellation', 'meteors', 'storm'], ['constellation', 'meteors', 'beam', 'storm'], ['meteors', 'meteors', 'constellation', 'pull', 'beam']], enrage: 160 },
  { n: 900, id: 'fauces', name: 'Las Fauces Estelares', title: 'El hambre', base: 'greatmaw', kin: 'starmaw', scale: 1.15, color: 0x7a40ff, life: 1.54, press: 1.54,
    irrupt: true, intro: 'Una boca del tamaño de un hangar. Lo que se acerca, se lo come.', phases: [['devour', 'pull', 'beam'], ['devour', 'pull', 'drain', 'meteors'], ['pull', 'meteors', 'devour', 'split', 'drain']], enrage: 170 },
  { n: 950, id: 'prisma', name: 'El Prisma Roto', title: 'Mil reflejos', base: 'shatterprism', kin: 'prism', scale: 1.15, color: 0xe8f1ff, life: 1.61, press: 1.61,
    intro: 'Cada disparo que le das vuelve multiplicado. Y hay tres como él… o eso parece.', phases: [['refract', 'beam', 'beam'], ['refract', 'split', 'shield', 'beam'], ['beam', 'hack', 'refract', 'crystal', 'split']], enrage: 170 },
  { n: 1000, id: 'eco', name: 'El Eco', title: 'Todos vuelven', base: 'echoking', kin: 'echo', scale: 1.15, color: 0xffffff, life: 1.76, press: 1.65,
    irrupt: true, intro: 'Mil oleadas. Todo lo que has vencido vuelve a la vez, dentro de una sola cosa.', phases: [['memory', 'slam', 'eggs', 'hack'], ['memory', 'burrow', 'beam', 'pylons'], ['drain', 'meteors', 'memory', 'split', 'pull']], enrage: 180 },
  { n: 1050, id: 'tormenta', name: 'El Ojo de la Tormenta', title: 'Huracán de chatarra', base: 'stormeye', kin: 'stormcaller', scale: 1.6, color: 0x7fd0ff, life: 1.76, press: 1.54,
    intro: 'VERA: «Viene un huracán. En el vacío, sí. En su centro estarás a salvo… mientras el centro no se mueva».', phases: [['eyewall', 'storm', 'gale'], ['eyewall', 'storm', 'pull', 'gale'], ['eyewall', 'gale', 'storm', 'blackout', 'pull']], enrage: 180 },
  { n: 1100, id: 'arquitecta', name: 'La Arquitecta', title: 'Lo que dibuja, existe', base: 'archon', kin: 'architect', scale: 1.6, color: 0x9fe8ff, life: 1.76, press: 1.54,
    intro: 'No rompe nada. Dibuja encima de lo tuyo lo que ella quiere que haya.', phases: [['blueprint', 'crystal', 'beam'], ['blueprint', 'pylons', 'crystal', 'erase'], ['blueprint', 'erase', 'constellation', 'crystal', 'beam']], enrage: 180 },
  { n: 1150, id: 'ermitano', name: 'El Ermitaño', title: 'Busca casa', base: 'hermit', kin: 'carapace', scale: 1.6, color: 0xff9a50, life: 1.95, press: 1.61,
    irrupt: true, intro: 'Perdió su concha hace mil años y desde entonces se prueba las de los demás. Le ha gustado la tuya.', phases: [['borrow', 'slam', 'burrow'], ['borrow', 'charge', 'quake', 'slam'], ['borrow', 'burrow', 'slam', 'charge', 'quake']], enrage: 180 },
  { n: 1200, id: 'gris', name: 'La Marea Gris', title: 'Todo es material', base: 'greytide', kin: 'shardstorm', scale: 1.55, color: 0xff6a4a, life: 1.95, press: 1.61,
    intro: 'VERA: «No detecto un enemigo. Detecto trescientos sesenta… no, uno. No, trescientos sesenta».', phases: [['assimilate', 'slam', 'locusts'], ['assimilate', 'sinkhole', 'slam', 'split'], ['assimilate', 'locusts', 'slam', 'sinkhole', 'split']], enrage: 180 },
  { n: 1250, id: 'tahur', name: 'El Tahúr', title: 'La banca siempre gana', base: 'dealer', kin: 'phantom', scale: 1.6, color: 0xffd060, life: 1.95, press: 1.61,
    intro: '«Tres cartas. Una para ti. Las otras dos, para la próxima vez.»', phases: [['deal', 'split', 'storm'], ['deal', 'hack', 'pull', 'split'], ['deal', 'hymn', 'split', 'hack', 'storm']], enrage: 180 },
  { n: 1300, id: 'cetus', name: 'Cetus', title: 'La ballena negra', base: 'cetus', kin: 'tidecaller', scale: 1.65, color: 0x6fe8ff, life: 2.07, press: 1.61,
    intro: 'Primero se oye el canto, por debajo del suelo. Luego el suelo deja de estar.', phases: [['breach', 'gale', 'pull'], ['breach', 'storm', 'pull', 'quake'], ['breach', 'gale', 'breach', 'pull', 'quake']], enrage: 180 },
  { n: 1350, id: 'recaudador', name: 'El Recaudador', title: 'Vengo por lo mío', base: 'vault', kin: 'bulwark', scale: 1.5, color: 0xffc040, life: 2.16, press: 1.8,
    intro: '«Mil trescientas cincuenta oleadas y ni un solo pago. Abra la puerta, por favor.»', phases: [['toll', 'slam', 'charge'], ['toll', 'broadside', 'quake', 'charge'], ['toll', 'broadside', 'slam', 'charge', 'meteors']], enrage: 180 },
  { n: 1400, id: 'pendulo', name: 'El Péndulo', title: 'Cuenta atrás', base: 'pendulum', kin: 'ram', scale: 1.55, color: 0xff8a40, life: 1.6, press: 1.5,
    intro: 'Lleva bajando desde antes de que hubiera estación. Hoy ha llegado al suelo.', phases: [['swing', 'quake', 'meteors'], ['swing', 'constellation', 'quake', 'crystal'], ['swing', 'meteors', 'constellation', 'quake', 'hack']], enrage: 180 },
  { n: 1450, id: 'jugador', name: 'El Otro Jugador', title: 'Partida a dos', base: 'player2', kin: 'mimic', scale: 1.6, color: 0x9fffc8, life: 2.28, press: 1.8, secs: 80, cut: 0.042,
    intro: 'Alguien ha abierto esta misma partida en otra pantalla. Y juega con los de fuera.', phases: [['select', 'grab', 'summon:brute'], ['select', 'grab', 'erase', 'meteors'], ['select', 'grab', 'erase', 'summon:brute', 'pylons']], enrage: 180 },
  { n: 1500, id: 'lazaro', name: 'LÁZARO, la primera', title: 'Vuestra estación, antes que vosotros', base: 'lazarus', kin: 'colossling', scale: 1.75, color: 0x5af0e0, life: 2.6, press: 2, secs: 100, cut: 0.037,
    irrupt: true, intro: 'RADIO: «Aquí estación Lázaro. Somos ciento doce. Abrid las compuertas». La señal tiene doscientos años. La vuestra es la segunda que se llama así.', phases: [['roomfist', 'slam', 'salvage'], ['roomfist', 'broadside', 'salvage', 'quake'], ['roomfist', 'beam', 'salvage', 'roomfist', 'meteors']], enrage: 200 },
]);
// Which set piece (if any) a wave brings: the twenty, and after 1000 they come back stronger («Retorno»), each with one
// attack of the next one added to every phase.
// What each bite, each finished feast (Devorador de Luz) and each totality (Eclipse; half the first part if the reactor is lit)
// takes from the reactor: [share of its life the first time, how much more each time]. While one of them lives nobody can repair
// it, so they are a race: some twelve bites, seven feasts or six totalities finish it.
export const BITE_CORE = [0.04, 0.008], FEAST_CORE = [0.07, 0.025], TOTAL_CORE = [0.1, 0.03];
// After the last one they all come back, MILESTONE_CYCLE waves later.
export const MILESTONE_CYCLE = 1500;
const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const slotOf = n => ((n - 50) % MILESTONE_CYCLE) + 50, SP_AT = new Map(SETPIECES.map(x => [x.n, x]));
export function setPieceFor(n) {
  if (!n || n % 50 || n < 50 || soloBossFor(n)) return null;
  const base = SP_AT.get(slotOf(n)), tier = 1 + Math.floor((n - 50) / MILESTONE_CYCLE);
  if (tier === 1) return scaleSp({ ...base, tier });
  const next = SP_AT.get(slotOf(n + 50)) || SP_AT.get(slotOf(n + 100)), extra = next.eater ? 'quake' : next.phases[1][0];
  return scaleSp({ ...base, n, tier, name: `${base.name} · Retorno ${tier > 2 ? tier - 1 : ''}`.trim(), title: `${base.title}, otra vez`, life: base.life * (1 + 0.15 * (tier - 1)), press: base.press + 0.1 * (tier - 1),
    phases: base.phases.map(ph => [...ph, extra]), intro: `Vuelve ${base.name}. Más fuerte, y ha aprendido algo nuevo.` });
}
// ---------- El Tragamundos' wave ----------
// He never walks in: he grabs the hull of one zone from outside (eaterSide: the same one for everybody on that wave, announced in
// the preparation) and tears the floor off in bites, with whatever you built on it. The eaten floor stays eaten until you pay
// for it (save.eaten, floorRepairCost).
export const EATER_AT = 250;
export const isEaterWave = n => n >= EATER_AT && (n - EATER_AT) % MILESTONE_CYCLE === 0;
// The zone it eats: always from the north side (the camera looks north: you see its face), where there is open space behind.
const EATER_ZONES = [['mirador', 'puente'], ['patio', 'arsenal'], ['scrapyard', 'taller'], ['dock', 'refineria'], ['pad', 'radio'], ['hangar', null]];
// The tiles it can tear off in a zone: not the ones round a machine nor in front of a hatch.
export function eatable(save, zone) {
  const a = AREAS[zone], foot = machineFootprint(save), doors = activeHatches(save).flatMap(h => h.tiles), out = [];
  for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) {
    let no = isCoreTile(x, z) || doors.some(([hx, hz]) => Math.abs(hx - x) <= 1 && Math.abs(hz - z) <= 1);
    for (let dx = -1; dx <= 1 && !no; dx++) for (let dz = -1; dz <= 1 && !no; dz++) if (foot.has(tileKey(x + dx, z + dz))) no = true;
    if (!no) out.push({ x, z });
  }
  return out;
}
export function eaterSide(n, save) {
  if (save?.mission) return null;
  const covered = { scrapyard: 'puente', dock: 'arsenal' }, open = EATER_ZONES.filter(([zone]) => !moduleLevel(save, covered[zone])).filter(([zone, mod]) => (mod ? moduleLevel(save, mod) > 0 : !moduleLevel(save, 'radio'))), pool = open.length > 1 ? open.filter(([z]) => z !== 'hangar') : open;
  if (!pool.length) return null;
  const r = rng(n * 1543 + 11), zone = pool[Math.max(0, Math.round((n - EATER_AT) / MILESTONE_CYCLE)) % pool.length][0], a = AREAS[zone], tiles = eatable(save, zone);
  let best = null, bs = -1; for (let x = a.x0 + 5; x <= a.x1 - 5; x++) { const c = tiles.filter(t => Math.abs(t.x - x) <= 5 && t.z - a.z0 < 8).length + r() * 2; if (c > bs) { bs = c; best = x; } }
  return { zone, x: best ?? Math.round((a.x0 + a.x1) / 2), z: a.z0 };
}
// The listed life/press are relative weights; SP_K turns them into the real share (fitted with the simulator).
export const SP_K = 0.35;
// (the lives were measured against a wave at 0.7 of its horde, hence the 0.7)
const scaleSp = sp => ({ ...sp, life: sp.life * SP_K * 0.7 / MILESTONE_HORDE, press: sp.press * SP_K });
// ---------- The solo boss: one creature, the whole wave ----------
// El Peregrino is the milestone of wave SOLO_AT (and again every MILESTONE_CYCLE waves): he comes alone. Nothing else in the
// wave (no events, variants, meteors, nests, frigates). His life is `life` × what the wave would have been (soloLife); he walks
// straight to the reactor (through what you built), and only chill slows him. The engine plays it (setpieces.js, SoloRun).
export const SOLO_AT = 450;
export const SOLO = Object.freeze({ id: 'peregrino', base: 'pilgrim', name: 'El Peregrino', title: 'Solo viene a por el corazón', color: 0xffc860, scale: 2.2, life: 0.5, press: 1.7,
  intro: 'Los sensores solo marcan una firma. Una. No viene a por tus torretas: viene a por el reactor.',
  phases: [['stride'], ['stride', 'quake'], ['stride', 'quake', 'meteors']] });
export function soloBossFor(n) {
  if (!n || n < SOLO_AT || (n - SOLO_AT) % MILESTONE_CYCLE) return null;
  const tier = 1 + (n - SOLO_AT) / MILESTONE_CYCLE;
  return { ...SOLO, solo: true, n, tier, life: SOLO.life * (1 + 0.1 * (tier - 1)), name: tier > 1 ? `${SOLO.name} · ${ROMAN[tier] || tier}` : SOLO.name };
}
// Chill: every slowing hit adds 1 (arc coils, Escarcha bullets, electrified walls), it fades by itself, and the more there is the slower.
// min: how slow the coldest cold leaves him, in each of his phases: wounded, he breaks the ice. Until December 2026 it was 0.1 for the whole fight
// and he died forty tiles from the reactor, without touching it, whatever his life was.
export const SOLO_CHILL = { fade: 0.8, k: 0.15, min: [0.34, 0.6, 0.9], max: 400 };
export const soloSpeedK = (chill, phase = 0) => Math.max(SOLO_CHILL.min[Math.max(0, Math.min(2, phase))], 1 / (1 + SOLO_CHILL.k * Math.max(0, chill || 0)));
// What it leaves when it falls: the kill loot of the wave it replaces.
export const soloLoot = (n, save) => killLoot(n, save);
export const killLoot = (n, save) => { let scrap = 0, shards = 0; for (const e of waveSchedule(n, { ...save, noSolo: true })) { const k = e.hk || 1; scrap += killScrap(e.type, n, save, e.elite) * k; shards += killShards(e.type, n, e.elite) * k; } return { scrap, shards }; };
// What the boss is worth: `life` × the life of the wave it replaces. Small, because a single target gets none of what area weapons
// do against a horde. It used to be 0.046, measured with a save from wave 261 that nobody had repaired: the two real players killed
// it in 22 and 26 s without losing a piece. Now it is measured with tools/deriva-sim/field-bench.js on their saves of the day they
// got there (repaired, robots back, the player standing still): they stood up to 5-9 times that life.

export const soloLife = (n, save) => { const sb = soloBossFor(n); return sb ? sb.life * waveLife(waveSchedule(n, { ...save, noSolo: true }), effWave(save, n)) / edge(effWave(save, n)).hp : 0; };
// Irruptions: something smashes through the hull of one zone and wrecks everything built in it (never the reactor's room nor the
// zone of the air purifier), then comes out of the crater. Some milestone bosses enter like this, and from wave 110 there is one
// every 20 waves between milestones (110, 130, 170, 190…) with a big creature that fits the wave.
export const IRRUPT_FROM = 110;
export function irruptionFor(n) {
  if (soloBossFor(n)) return null;
  const sp = setPieceFor(n); if (sp) return sp.irrupt ? { kind: 'boss', setpiece: sp.id } : null;
  if (n < IRRUPT_FROM || n % 20 !== 10) return null;
  const pool = ['brute', 'colossling', 'juggernaut', 'shredder', 'ram', 'carapace', 'abyssal'].filter(t => ENEMIES[t] && (ENEMIES[t].from || 1) <= n);
  return { kind: 'event', creature: pool[Math.floor(n / 20) % pool.length] || 'brute' };
}
export const nextSetPiece = n => { const k = Math.ceil(Math.max(1, n) / 50) * 50; return soloBossFor(k) || setPieceFor(k); };
// The names of the attacks, for the cards and the boss bar.
export const SP_ATTACKS = Object.freeze({
  slam: 'Pisotón', quake: 'Derrumbe', charge: 'Embestida', beam: 'Rayo barredor', meteors: 'Lluvia de meteoritos', eggs: 'Puesta de huevos',
  pylons: 'Pilares de cristal', hack: 'Pirateo', blackout: 'Apagón', drain: 'Drenaje del reactor', burrow: 'Bajo tierra', split: 'Reflejos',
  shield: 'Cúpula', summon: 'Llamada', pull: 'Pozo de gravedad', crystal: 'Cristales malignos', storm: 'Tormenta',
  bite: 'Mordisco', lash: 'Latigazo', spew: 'Escupitajo', feast: 'Banquete de luz', shadows: 'Manos de sombra', moons: 'Caída de lunas', corona: 'Llamaradas', totality: 'Totalidad',
  cocoon: 'Capullos de seda', nuptial: 'Vuelo nupcial', gale: 'Vendaval', tentacles: 'Tentáculos', grasp: 'Al fondo', fists: 'Puños del Rey', broadside: 'Andanada', sinkhole: 'Socavones', locusts: 'Langostas', heads: 'Todas las cabezas', erase: 'Borrado', hymn: 'El himno', stampede: 'Estampida', reap: 'La siega', constellation: 'Constelación', devour: 'Engullir', refract: 'Refracción', memory: 'Memoria', maelstrom: 'Remolino', ink: 'Tinta', gaze: 'La mirada',
  eyewall: 'El ojo', blueprint: 'Planos', borrow: 'Mudanza', assimilate: 'Asimilar', deal: 'Elige carta', breach: 'Salto', toll: 'Recaudación', swing: 'Tres pasadas', select: 'Selecciona y vende', grab: 'La coge y la estampa', roomfist: 'Puño de hangar', salvage: 'Se reconstruye',
});
// Every other milestone boss goes for the reactor itself every HEART_EVERY seconds (less in each phase): it charges for a moment
// and hits it, harder each time (HEART_CORE). Take HEART_CUT of its life (or `cut`, if the boss has its own) while it charges and the
// blow is lost. With the 2 s it may have saved up, it can lose at most 4.6 / GREAT_SECS
// in that time (7.6 %; 4.6 % with `secs: 100`): a `cut` over that could not be stopped by anybody.
export const HEART_CORE = [0.05, 0.02], HEART_EVERY = 14, HEART_CUT = 0.03, HEART_CHARGE = 2.6;
// No milestone boss falls in less than GREAT_SECS, however strong you are: each second it can
// only lose 1/GREAT_SECS of its life. A player back from a rebirth killed El Tragamundos in 8 s, before its first bite.
// GREAT: the ones that already have their own way of hurting the reactor.
export const GREAT_SECS = 60, GREAT = Object.freeze(['worldeater', 'nightmaw', 'blacksun', 'broodqueen', 'abysseye']);
export const spAttackName = id => SP_ATTACKS[id.split(':')[0]] || id;

// ---------- Wave log (what each player did on each wave, for tuning) ----------
// The page sends one record when a wave ends; the server keeps only these numbers, clamped.
export function normaliseWaveLog(input = {}) {
  const num = (v, lo, hi, d = 0) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d);
  const counts = (o, keys) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => keys(k)).slice(0, 40).map(([k, v]) => [k, Math.round(num(v, 0, 1e6))]));
  if (!(Number(input.n) >= 1)) throw new Error('Oleada no válida.');
  const n = Math.round(num(input.n, 1, 1e7));
  const share = o => Object.fromEntries(['turret', 'robot', 'player', 'ally'].map(k => [k, Math.round(num(o?.[k], 0, 1) * 1000) / 1000]));
  return {
    n, won: Boolean(input.won), secs: Math.round(num(input.secs, 0, 3600)), core: Math.round(num(input.core, 0, 1) * 1000) / 1000,
    lost: Math.round(num(input.lost, 0, 1e5)), robots: Math.round(num(input.robots, 0, 1e4)), hatches: Math.round(num(input.hatches, 0, 1e3)),
    attempt: Math.round(num(input.attempt, 1, 9, 1)), ver: String(input.ver || '').slice(0, 20), sp: input.sp && (SETPIECES.some(s => s.id === input.sp) || input.sp === SOLO.id) ? input.sp : null,
    irr: Boolean(input.irr), god: Boolean(input.god), alert: Math.round(num(input.alert, 0, 99)), dmg: share(input.dmg),
    coreBy: (Array.isArray(input.coreBy) ? input.coreBy : []).filter(x => Array.isArray(x) && ENEMIES[x[0]]).slice(0, 4).map(([t, v]) => [t, Math.round(num(v, 0, 1) * 100) / 100]),
    build: {
      turrets: counts(input.build?.turrets, k => STRUCTURES[k] && k !== 'wall'), robots: counts(input.build?.robots, k => ROBOTS[k]),
      walls: Math.round(num(input.build?.walls, 0, 1e5)), lvl: Math.round(num(input.build?.lvl, 0, 1e5) * 10) / 10,
      hatchLvl: Math.round(num(input.build?.hatchLvl, 0, 1e5) * 10) / 10, reactor: Math.round(num(input.build?.reactor, 0, 1e5)),
    },
    eco: { scrap: num(input.eco?.scrap, 0, 1e300), shards: num(input.eco?.shards, 0, 1e300), research: Math.round(num(input.eco?.research, 0, 1e7)) },
    units: normaliseUnits(input.units || {}, num),
    research: Object.fromEntries(Object.entries(input.research || {}).filter(([k]) => RESEARCH[k]).map(([k, v]) => [k, Math.round(num(v, 0, 1e6))])),
    modules: Object.fromEntries(Object.entries(input.modules || {}).filter(([k]) => MODULES[k]).map(([k, v]) => [k, Math.round(num(v, 0, 1e6))])),
  };
}

// ---------- Station events (sucesos), from wave 205 ----------
// Something happens in the station during the wave: each one debuts on its wave (it is announced the wave before) and then comes
// back now and then, mixed with the others. Never on a milestone wave. After 1000, two at a time. `sim` is what the simulator
// adds: extra pressure on your defence, share of your fire lost, and losses.
// One blow of a station event (a shard of the crystal rain, a flare, the orbital ray…) takes at most this share of what it hits.
// Turrets cannot step out of the circle, and breakK (×12 at wave 244) was multiplying it: each shard killed a turret outright.
export const EVENT_HIT_CAP = 0.22;
export const STATION_EVENTS = Object.freeze([
  { id: 'cristales', from: 205, name: 'Lluvia de cristal', text: 'Del techo caen esquirlas gigantes. Mira el suelo: donde sale un círculo, cae una.', sim: { press: 0.15 } },
  { id: 'gravedad', from: 225, name: 'Fallo de gravedad', text: 'La gravedad falla un rato: tú, tus robots y los Vítreos os movéis a cámara lenta, y los escombros flotan.', sim: { off: 0.05 } },
  { id: 'plasma', from: 245, name: 'Fuga de plasma', text: 'Una zona se inunda de plasma: quema lo tuyo y lo suyo. Saca a tus robots en cuanto se ponga naranja.', sim: { press: 0.2, loss: 0.03 } },
  { id: 'nube', from: 265, name: 'Nube negra', text: 'Una nube de enjambre cruza la estación: la oscurece por donde pasa y va soltando crías.', sim: { press: 0.15, off: 0.04 } },
  { id: 'sobrecarga', from: 285, name: 'Sobrecarga', text: 'Unas cuantas torretas se sobrecargan: echan chispas y revientan. Las de alrededor salen tocadas.', sim: { loss: 0.06 } },
  { id: 'grietas', from: 305, name: 'Grietas vítreas', text: 'Se abren grietas en tus zonas y salen Vítreos de ellas hasta que las cierras a tiros.', sim: { press: 0.25 } },
  { id: 'acido', from: 325, name: 'Marea ácida', text: 'El ácido sube en una zona: frena a todos y corroe tus torretas mientras dura.', sim: { loss: 0.05, off: 0.03 } },
  { id: 'solar', from: 345, name: 'Tormenta solar', text: 'Fogonazos que ciegan, escudos sin energía y llamaradas que caen sobre la estación.', sim: { press: 0.15, off: 0.06 } },
  { id: 'reactor', from: 365, name: 'Reactor inestable', text: 'El reactor late y suelta ondas: fríe a los Vítreos cercanos… y también lo tuyo que esté cerca.', sim: { loss: 0.03 } },
  { id: 'ecos', from: 385, name: 'Ecos', text: 'Algunos Vítreos muertos vuelven como espectros durante la oleada.', sim: { press: 0.2 } },
  { id: 'apagon', from: 445, name: 'Apagón general', text: 'Se va la luz en toda la estación un rato: solo ves lo que alumbres.', sim: { off: 0.06 } },
  { id: 'meteoro', from: 505, name: 'Meteoro gigante', text: 'Un meteoro enorme viene directo a tu defensa. El círculo avisa seis segundos antes: lo que quede dentro, se rompe.', sim: { loss: 0.08 } },
  { id: 'interferencia', from: 545, name: 'Interferencia total', text: 'Una tormenta de estática: ningún mecánico repara durante un rato (las torres de reparación sí).', sim: { loss: 0.05 } },
  { id: 'cielo', from: 595, name: 'Cielo abierto', text: 'Se abre el techo: un enjambre de voladores cae sobre la estación.', sim: { press: 0.25 } },
  { id: 'sangre', from: 645, name: 'Sed de sangre', text: 'Los Vítreos se curan solos mientras dura. Hay que matarlos rápido.', sim: { press: 0.25 } },
  { id: 'temblor', from: 695, name: 'Terremoto', text: 'La estación tiembla: cada pocos segundos se resienten piezas por todas partes.', sim: { loss: 0.06 } },
  { id: 'chatarra', from: 425, name: 'Lluvia de chatarra', text: 'Caen pecios de la flota: hacen daño donde caen, pero cada uno trae chatarra. Arriesga o aparta.', sim: { press: 0.05 } },
  { id: 'magnetico', from: 465, name: 'Campo magnético', text: 'Las torretas disparan más lentas y los robots más rápidos. Mezclar paga.', sim: { off: 0.1 } },
  { id: 'hambre', from: 525, name: 'Hambre del cristal', text: 'Brotan cristales malignos junto a tus torretas por toda la estación.', sim: { loss: 0.05 } },
  { id: 'eclipserojo', from: 575, name: 'Eclipse rojo', text: 'Todo se tiñe de rojo y los Vítreos entran en frenesí: más rápidos y más fuertes.', sim: { press: 0.3 } },
  { id: 'pozos', from: 625, name: 'Pozos del vacío', text: 'Se abren pozos de gravedad por la estación que lo arrastran todo.', sim: { off: 0.06, loss: 0.03 } },
  { id: 'corrupto', from: 675, name: 'Suelo corrupto', text: 'El suelo se corrompe en manchas moradas: los Vítreos que pisan ahí se curan.', sim: { press: 0.2 } },
  { id: 'orbital', from: 725, name: 'Láser orbital', text: 'Algo desde órbita barre la estación con un rayo. La línea roja avisa por dónde pasará.', sim: { loss: 0.06 } },
  { id: 'paso', from: 815, name: 'Algo pasa por debajo', text: 'Una criatura más grande que la estación cruza el vacío por debajo. Se ve su lomo por las rejillas. Donde roza con una aleta, se lo lleva todo por delante.', sim: { loss: 0.08, press: 0.1 } },
  { id: 'horizonte', from: 865, name: 'Horizonte', text: 'Un agujero negro pasa cerca: todo resbala hacia un lado de la estación, tú también. Los Vítreos corren más si van a favor y menos si van en contra.', sim: { press: 0.15, off: 0.06 } },
  { id: 'silencio', from: 915, name: 'Silencio', text: 'Se calla todo. La música, las alarmas, VERA. No se ve a nadie hasta que lo tienes encima. Y cada poco, alguien grita.', sim: { off: 0.12, press: 0.1 } },
  { id: 'gemela', from: 965, name: 'La otra Lázaro', text: 'Un trozo de otra estación como esta choca contra la tuya. Trae chatarra, trae robots de otro… y trae lo que los mató.', sim: { press: 0.3, loss: 0.05 } },
  { id: 'avalancha', from: 775, name: 'Avalancha', text: 'Todas las brechas se abren a la vez y entra un torrente de enjambres.', sim: { press: 0.35 } },
  // Past 1000 (control/deriva/lejos.js): each changes what you do with your hands for half a minute.
  { id: 'estatuas', from: 1015, name: 'No parpadees', text: 'Los Vítreos que miras se quedan de piedra. Los que no miras corren casi el doble.', sim: { press: 0.15 } },
  { id: 'publico', from: 1035, name: 'El Público', text: 'Un montón de ojos gigantes ha venido a verte. Te piden cosas: si se las das, pagan y tus torretas disparan más rápido; si no, te tiran de todo.', sim: { press: 0.05 } },
  { id: 'quema', from: 1065, name: 'El suelo quema', text: 'Tres veces seguidas se pone al rojo el suelo entero, menos unas pocas casillas azules. Quema a todo el que lo pisa, también a ellos.', sim: { off: 0.02 } },
  { id: 'flor', from: 1085, name: 'La flor', text: 'Brota una flor enorme que cura a quien controla el suelo de alrededor: a tu base si estás tú, a los Vítreos si están ellos.', sim: { press: 0.12 } },
  { id: 'frente', from: 1125, name: 'Frente de tiempo', text: 'Un muro de relojes cruza la base. En el lado dorado todo va más rápido, tus torretas y ellos; en el azul, todo se arrastra.', sim: { press: 0.1 } },
  { id: 'mentira', from: 1165, name: 'Reactores de mentira', text: 'VERA proyecta tres reactores falsos. Los Vítreos pican, y cada mordisco les da calambre. Aguantan veintiocho cada uno.', sim: { press: -0.05 } },
  { id: 'tregua', from: 1215, name: 'Tregua', text: 'Los Vítreos se sientan y cantan, y todo deja de disparar. Si los dejas acabar, uno de cada tres se va a casa y te arreglan la base. Si usas una habilidad, la rompes: cuatro segundos de ventaja… y después corren enfadados.', sim: { press: 0.05 } },
  { id: 'huida', from: 1315, name: 'Los que quedaban', text: 'Seis supervivientes entran por una brecha y corren hacia tu reactor. Cada uno que llega paga; si llegan cuatro, se ponen a tus cañones.', sim: { press: 0.05 } },
  { id: 'trilero', from: 1365, name: 'El trilero', text: 'Algo cambia tus torretas de sitio, de dos en dos, cada vez más rápido. Al acabar, todas vuelven a donde las pusiste.', sim: { off: 0.08 } },
  { id: 'cable', from: 1385, name: 'Cable suelto', text: 'Del techo cuelga un cable de alta tensión dando latigazos. Agárralo por la base y úsalo como una manguera de rayos.', sim: { press: -0.05 } },
  { id: 'guardado', from: 1435, name: 'Punto de guardado', text: 'Alguien guarda la partida y, veinte segundos después, la carga: vuelve todo como estaba, lo tuyo y lo suyo. Lo que hayas cobrado te lo quedas.', sim: { press: 0.1 } },
  { id: 'creditos', from: 1465, name: 'Títulos de crédito', text: 'Empiezan los créditos en mitad del combate, y las letras pesan: aplastan a los Vítreos y te arrastran a ti.', sim: { press: -0.05 } },
]);
// Which station events a wave brings: the one that debuts on it, or (from 205) one of the unlocked ones three waves out of
// five; after 1000, two. Never on a milestone wave (those are the boss's).
export function stationEventsFor(n) {
  if (n < 205 || n % 50 === 0 || encounterFor(n)) return [];
  const open = STATION_EVENTS.filter(e => e.from <= n); if (!open.length) return [];
  const debut = open.find(e => e.from === n); if (debut) return [debut];
  const r = rng(n * 7919 + 13), out = [];
  if (n > 1000 && n % RULE_EVERY === RULE_SLOT) return out; // kept free for a wave that breaks the rules (ruleFor)
  if (n > 1000) { const a = Math.floor(r() * open.length); out.push(open[a], open[(a + 1 + Math.floor(r() * (open.length - 1))) % open.length]); }
  else if (r() < 0.6) out.push(open[Math.floor(r() * open.length)]);
  return out;
}
// From VARIANT_FROM (310), a new variant every 10 waves (not on milestones): an existing creature with a new name, colour and three borrowed
// abilities, generated from the wave number (the same for everyone).
const VARIANT_FLAGS = ['air', 'ghost', 'blink', 'bloat', 'breaker', 'noslow', 'slam', 'charge', 'mirror', 'singer', 'pull', 'freezer', 'corerunner', 'shieldaura', 'splits', 'robothunter', 'mechhunter', 'sapper', 'stalker'];
const VARIANT_WORDS = [['Abisal', 0x3a6aff], ['de Fuego', 0xff6a2a], ['Espectral', 0x9ff6ff], ['Carmesí', 0xff2a4a], ['de Oro', 0xffd060], ['de Sombra', 0x7a40ff], ['de Ácido', 0xb0ff40], ['Glacial', 0xd0faff], ['Estelar', 0xff6fd8], ['de Hierro', 0x9aa6b4]];
export const VARIANT_FROM = 310;
export function variantFor(n) {
  if (n < VARIANT_FROM || n % 10 || n % 50 === 0 || soloBossFor(n)) return null;
  const r = rng(n * 104729 + 7), pool = Object.entries(ENEMIES).filter(([, e]) => e.from && e.from <= n && e.weight && !e.boss && !e.static && !e.human && !e.anomaly);
  const [base, def] = pool[Math.floor(r() * pool.length)], [word, color] = VARIANT_WORDS[Math.floor(r() * VARIANT_WORDS.length)];
  const flags = []; while (flags.length < 3) { const f = VARIANT_FLAGS[Math.floor(r() * VARIANT_FLAGS.length)]; if (!flags.includes(f) && !def[f]) flags.push(f); }
  return { n, base, name: `${def.name} ${word}`, color, flags, hp: 1.6 + r(), share: 0.5 };
}
// The abilities an «Anomalía» (or a variant) takes, as def fields.
export const anomalyFlags = (seed, count = 3) => { const r = rng(seed), out = {}; while (Object.keys(out).length < count) { const f = VARIANT_FLAGS[Math.floor(r() * VARIANT_FLAGS.length)]; out[f] = f === 'splits' ? 'swarmer' : true; } return out; };

// The unit-by-unit part of a wave record: positions, levels and what each piece did. Clamped and capped (a big station is still
// a few tens of kilobytes).
function normaliseUnits(u, num) {
  const arr = (a, max) => (Array.isArray(a) ? a.slice(0, max) : []), str = (v, n = 24) => String(v ?? '').slice(0, n), int = (v, hi = 1e15) => Math.round(num(v, -1e6, hi));
  return {
    turrets: arr(u.turrets, 600).filter(t => Array.isArray(t) && STRUCTURES[t[0]]).map(t => [t[0], int(t[1], 999), int(t[2], 999), int(t[3], 1e5), int(t[4]), int(t[5], 1e9), t[6] ? 1 : 0, str(t[7])]),
    walls: arr(u.walls, 1500).filter(Array.isArray).map(t => [int(t[0], 999), int(t[1], 999), int(t[2], 1e5), t[3] ? 1 : 0]),
    robots: arr(u.robots, 80).filter(t => Array.isArray(t) && ROBOTS[t[0]]).map(t => [t[0], int(t[1], 1e5), str(t[2]), str(t[3]), int(t[4]), int(t[5], 1e9), int(t[6])]),
    fallen: arr(u.fallen, 80).map(x => str(x, 40)),
    hatches: arr(u.hatches, 60).filter(Array.isArray).map(t => [str(t[0]), int(t[1], 1e5), t[2] ? 1 : 0]),
    machines: arr(u.machines, 20).filter(Array.isArray).map(t => [str(t[0]), Math.round(num(t[1], 0, 1) * 100) / 100]),
    allies: { landed: int(u.allies?.landed, 1e6), squads: int(u.allies?.squads, 1e6), dmg: int(u.allies?.dmg) },
    player: { dmg: int(u.player?.dmg), dead: u.player?.dead ? 1 : 0 },
  };
}

// ---------- Between bosses: challenges, the last charge and waves with a rule of their own (retos.js, reglas.js) ----------
export const CHALLENGES = Object.freeze({
  limpio: { name: 'Ni un rasguño', text: () => 'Que nadie toque el reactor.' },
  mano: { name: 'A mano', text: k => `Mata tú a ${k}: con tu arma, una habilidad o a los mandos.` },
  rapido: { name: 'A contrarreloj', text: k => `Acaba en menos de ${k} segundos.` },
  lejos: { name: 'Ni acercarse', text: () => 'Que ninguno llegue junto al reactor.' },
  racha: { name: 'Carnicería', text: k => `Que caigan ${k} en cinco segundos.` },
  entero: { name: 'Sin roturas', text: k => `Pierde como mucho ${k} piezas.` },
  pie: { name: 'En pie', text: () => 'No caigas ni una vez.' },
  compuertas: { name: 'Puertas enteras', text: () => 'Que no caiga ninguna compuerta.' },
  manos: { name: 'Manos limpias', text: () => 'Gana sin usar habilidades.' },
});
const CH_IDS = Object.keys(CHALLENGES);
export const plainWave = n => !(bossesFor(n).length || setPieceFor(n) || soloBossFor(n) || encounterFor(n) || isEaterWave(n));
export function challengeFor(n, save, sched = null) {
  if (!save || save.mission || !isOpen(save, 'retos', n) || !plainWave(n)) return null;
  const id = CH_IDS[(n * 5 + Math.floor(n / 9)) % CH_IDS.length], l = sched || waveSchedule(n, save), c = l.length, lim = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
  const k = id === 'rapido' ? Math.ceil(((l[c - 1]?.t || 60) + 38) / 5) * 5 : id === 'entero' ? lim(save.structures.length * 0.02, 2, 40) : id === 'mano' ? lim(c * 0.08, 5, 40) : id === 'racha' ? lim(c * 0.1, 8, 40) : 0;
  return { id, k, name: CHALLENGES[id].name, text: CHALLENGES[id].text(k) };
}
export const challengeK = streak => Math.min(2.5, 0.75 + 0.25 * Math.max(1, streak));
export const challengePay = (n, save, streak) => Math.max(3, Math.round(waveReward(n, save).shards * 0.45 * challengeK(streak)));
export const CAPSULE_EVERY = 5;
// What is inside a capsule: three of your turrets up a level (if any has room), everything repaired, or the loot of a whole wave.
export function openCapsule(save, structures, rnd = Math.random) {
  const cap = maxLevel(save), room = structures.filter(s => !s.dead && !(s.build > 0) && !STRUCTURES[s.type].free && s.type !== 'wall' && s.lvl < cap).sort((a, b) => b.lvl - a.lvl), r = rnd();
  if (room.length && r < 0.4) { const ups = room.slice(0, 3); return { ups, text: `${ups.length === 1 ? 'una torreta sube' : `${ups.length} torretas suben`} un nivel, gratis.` }; }
  if (r > 0.75 && structures.some(s => !s.dead && s.hp < s.maxHp * 0.7)) return { fix: true, text: 'todo lo que tienes en pie queda como nuevo.' };
  const w = waveReward(save.wave, save), k = killLoot(save.wave, save), scrap = w.scrap + k.scrap, shards = w.shards + k.shards; save.scrap += scrap; save.shards += shards; return { scrap, shards, text: 'el botín de una oleada entera.' };
}
// The last charge: how few are left (a share of the wave and never more than `cap`; after `late` seconds without anybody new, however many), how long
// nobody has come in, how fast they run (at least `speed` times as fast, at most `top` tiles a second, enough to be there in `secs`) how much more
// everything hurts them and how hard they bite (running, they do not aim).
export const CHARGE = Object.freeze({ wait: 4, late: 38, share: 0.25, cap: 90, speed: 1.55, top: 4.2, secs: 18, hurt: 2, bite: 0.55 });
export const RULES = Object.freeze({
  concierto: { name: 'Concierto', text: 'Toda la oleada se mueve al ritmo de la música: avanzan en cada golpe y se paran entre medias. Lo que dispares justo en el golpe pega el triple.', todo: 'Dispara justo en el golpe: pega el triple' },
  suero: { name: 'Suero gigante', text: 'Caen tres cápsulas de suero. Quien las coge crece como una casa durante veinte segundos y pisa todo lo que encuentra.', todo: 'Coge el suero y písalos' },
  bola: { name: 'La bola', text: 'Cae una bola de demolición en el centro. Dispárale, empújala o embístela con la esquiva: aplasta a quien pilla y rebota en paredes y torretas.', todo: 'Empújala, dispárale o embístela' },
  bucle: { name: 'Bucle temporal', text: 'Cada dieciséis segundos queda un eco tuyo que repite para siempre lo que acabas de hacer, disparos incluidos. Hasta cinco.', todo: 'Lo que hagas ahora se repetirá hasta el final' },
  arcade: { name: 'Fallo de simulación', text: 'La simulación se rompe a ocho bits. Los Vítreos sueltan monedas: cógelas seguidas para multiplicar. Los puntos se pagan en esquirlas.', todo: 'Coge monedas seguidas: multiplican' },
});
const RULE_IDS = Object.keys(RULES);
export const RULE_EVERY = 8, RULE_SLOT = 5; // 5: never on a wave that already has a theme (n % 4 === 3)
export function ruleFor(n, save) {
  if (!save || save.mission || n % RULE_EVERY !== RULE_SLOT || waveTheme(n) || !plainWave(n) || stationEventsFor(n).length || detachFor(n, save) || irruptionFor(n)) return null; const open = RULE_IDS.filter(id => isOpen(save, `r_${id}`, n)); if (!open.length) return null;
  const id = open.find(x => !save.rules?.[x]) || open[Math.floor(n / RULE_EVERY) % open.length]; return { id, ...RULES[id] };
}
