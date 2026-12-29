// DERIVA — endless mode engine (v3). Three.js voxel world, HTML HUD on top, keyboard + mouse or touch.
import * as THREE from '../vendor/three.module.min.js';
import * as M from '../deriva-model.js';
import * as V from './models.js';
import { LaserBank, TacticalFx, approachChart } from './tactical.js';
import { EYE_HEIGHT } from './navigation.js';
import { Piece, Foe, Bot, Shot } from './fichas.js';
import { Luz, lit, luzOn, stationLights } from './luz.js';
import { Destellos } from './destellos.js';
import { fmt } from './cifras.js';
import * as PZ from './piezas.js';
import { Retos } from './retos.js';
import { Gunner, KINDS as MANNED } from './mandos.js';
import { Reglas } from './reglas.js';
import { Helmet, advanceRound } from './helmet.js';
import { Sound } from './audio.js';
import * as SP from './setpieces.js';
import * as GR from './grand.js';
import { EncounterRun } from './encounters.js';
import * as FR from './freaks.js';
import * as LE from './lejos.js';
import { SpaceFx } from './space.js';
import * as W from './wow.js';
import { animateEvo, evolve } from './turrets.js';
import * as GL from './glossary.js';
import { Powers, POWER_CLOCKS } from './powers.js';
import { runEvent } from './events.js';
import * as HL from './hall.js';
import { Thumbs, th as thumb } from './thumbs.js';
import { ABILITY_ICON, EVENT_ICON, KIND_ICON, PANEL_ICON, RES_COLOR, entryIcon, fromEmoji, icon } from './icons.js';
import { deepDown } from './deep.js';
import { Raid } from './raid.js';
import { Mercs, hero, poseHero } from './mercs.js';
import * as FS from './pantalla.js';
import { Brillo } from './brillo.js';
import { die, wayOf } from './muertes.js';
import { Trader, dealHtml } from './mercader.js';
import { Tamer, corralHtml } from './domador.js';
import { Marines, TRADES, dress } from './marines.js';
import * as GE from './gear.js';
import { LateModules } from './modulos.js';
import { Assault } from './asalto.js';
import * as DN from './dones.js';
import { rifleHtml, rifleModel, animateRifle } from './armeria.js';
import { Bars, Batcher } from './batch.js';
import { detailLimit, GUARDS, IDS, Nucleo, PRESETS, SYSTEMS, TARGETS } from './fluidez.js';
import { TIERS, marineBody, marineExtras, marineLevel, marineTier } from './hero.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3);
const LOG_CATS = [['all', 'Todo'], ['new', 'Sin leer'], ['mechanic', 'Mecánicas'], ['event', 'Sucesos'], ['enemy', 'Enemigos'], ['milestone', 'Hitos'], ['research', 'Investigación'], ['radio', 'Radio y misiones'], ['station', 'Estación y reliquias']];
const LOG_LABEL = { sector: 'RUMBO', hito: 'HITO', enemy: 'ENEMIGO', boss: 'JEFE', research: 'INVESTIGACIÓN', mutation: 'MUTACIÓN', hatch: 'BRECHA', event: 'MECÁNICA', call: 'RADIO', mission: 'MISIÓN', module: 'MÓDULO', theme: 'OLEADA TEMÁTICA', era: 'ERA', relic: 'RELIQUIA' };
const ICON = Object.fromEntries(Object.entries(RES_COLOR).map(([k, c]) => [k, icon(k, c, 'ico')]));
const cost = (scrap, shards = 0, power = 0) => [scrap ? `<span class="cost">${ICON.scrap}${fmt(scrap)}</span>` : '', shards ? `<span class="cost">${ICON.shard}${fmt(shards)}</span>` : '', power ? `<span class="cost">${ICON.power}${power}</span>` : ''].join('');
const ENEMY_COLOR = { stormeye: 0x7fd0ff, archon: 0x9fe8ff, hermit: 0xff9a50, greytide: 0xff6a4a, dealer: 0xffd060, cetus: 0x6fe8ff, vault: 0xffc040, pendulum: 0xff8a40, player2: 0x9fffc8, lazarus: 0x5af0e0, sp_draft: 0x9fe8ff, crystaltrain: 0x55e0ff, huntress: 0xff3a6a, twinsun: 0xffb04a, twinmoon: 0x9fdcff, puppeteer: 0xd06aff, clockmaker: 0xe8c060, dreadnought: 0xff6a3a, otheryou: 0x9fd8ff, sp_wagon: 0x55e0ff, sp_knot: 0xd06aff, sp_cannon: 0xff6a3a, sp_mirror: 0x9fe0ff, goldling: 0xffd84a, turretthief: 0x4fd0c0, bellringer: 0xffe08a, scrapgolem: 0xff9a4a, cometball: 0xff7a2a, darklighthouse: 0x9a4aff, matryoshka: 0xff5a8a, kingcolossus: 0xffb040, garraking: 0xff5a3a, tyrantking: 0xffb020, hivemother: 0xb0ff40, hydraqueen: 0x6dffb0, firstborn: 0x8a50ff, choirmaster: 0xff70d0, greatram: 0xff7a2a, gravelord: 0x40ff8a, skyherald: 0xffe066, greatmaw: 0x8a50ff, shatterprism: 0xe8f1ff, echoking: 0xb8c4ff, pilgrim: 0xffc860, kamikaze: 0xffb030, quartz: 0x9ff6ff, mimic: 0xff3b3b, splitter: 0xff9aff, harpooner: 0x55c8ff, shieldbearer: 0x9fe8ff, voidhopper: 0x7a40ff, frostwing: 0xd0faff, crystaltitan: 0x9ff6ff, blacksiren: 0xd070ff, hullworm: 0xffb020, lesserhydra: 0x6dffb0, plasmaghost: 0x9ff6ff, voidcolossus: 0x7a40ff, crystalangel: 0xffffff, starcaller: 0xffe066, nullmaw: 0xffb060, anomaly: 0xff6fd8, scavenger: 0xb0ff40, jammer: 0xb07aff, sp_egg: 0xff6fd8, sp_pylon: 0x9ff6ff, sp_crystal: 0xb0ff40, tidecaller: 0x40c8ff, frostgiant: 0xd0faff, shardstorm: 0x9ff6ff, lightmaw: 0xffb060, voidsinger: 0xb07aff, bulwark: 0xc8d8e8, hivelord: 0xff9aff, heretic: 0xfff0c0, tide: 0x40c8ff, judge: 0xffe066, origin: 0xffffff, stormcaller: 0x9fe8ff, leech: 0xff2060, carapace: 0x9aa6b4, swarmqueen: 0xff9aff, voidling: 0x7a40ff, siren: 0xd070ff, ram: 0xff7a2a, necro: 0x6dff9c, prism: 0xe8f1ff, abyssal: 0x3a6aff, hydrahead: 0x6dffb0, hydra: 0x6dffb0, starmaw: 0x7a40ff, crystalgod: 0xffffff, frigate: 0xff4a4a, sentry: 0xff4a4a, pirate: 0xff4a4a, raider: 0xff6a3a, captain: 0xff2a2a, zealot: 0xfff0c0, acolyte: 0xffe066, inquisitor: 0xd0a040, swarmer: 0xff9aff, brute: 0xff5a5a, spitter: 0xd0ff40, shade: 0xff3b3b, bomber: 0xffe066, warden: 0x6dff9c, colossling: 0xb07aff, phantom: 0x9fe8ff, parasite: 0xb0ff40, disruptor: 0x7a40ff, devourer: 0xff2060, mirror: 0xe8f1ff, shredder: 0xff7a2a, saboteur: 0x9fffd0, tyrant: 0xd0a040, architect: 0x9fe8ff, void: 0x7a40ff, hunter: 0xff4040, sapper: 0xffd040, lancer: 0x55c8ff, moth: 0xb07aff, brood: 0xff7ad6, roller: 0x6ff3ff, jelly: 0x49e0d0, glutton: 0xff9a3c, weaver: 0xff4fd8, herald: 0x9ff6ff, drill: 0xffb020, stalker: 0xff3b3b, bloater: 0xd7ff5a, leaper: 0x9ff6c8, webber: 0xf0eaff, colossus: 0xb07aff,
  wasp: 0xf2a020, wraith: 0x9ff6ff, juggernaut: 0xc9d3e6, nest: 0xff6fd8, crystallizer: 0xd0faff, eclipse: 0xffb060, worldeater: 0xff5a2a, nightmaw: 0xffb060, blacksun: 0x9a5cff, chorister: 0xd070ff, mother: 0xf2a020, leviathan: 0x3f8aa0, choir: 0xd070ff, echo: 0xff80ff };
const MUT_COLOR = Object.fromEntries(M.MUTATIONS.map(m => [m.id, m.color]));
const OWN_MATS = new Set(['stalker', 'eclipse', 'greytide']);
const PLAYER = { hp: 140, speed: 6.5, rate: 6.5, range: 7.5, dashSpeed: 14, dashTime: 0.18, dashCool: 1.8, respawn: 5 };
const TYPE_COLOR = { medbay: '#6dff9c', beacon: '#f2c14e', portal: '#c98bff', pulse: '#55f0ff', flame: '#ff8a2a', arc: '#b7a6ff', mortar: '#d0a060', laser: '#ff6a9a', rail: '#8fdfff', rocket: '#ff5a5a', shield: '#7fa8ff', amplifier: '#f2c14e', robot: '#ff9a3c' };
// How each research line shows in the lab: category, icon, what it improves and its total effect at a level.
const robotPic = t => thumb(`robot:${t}`);
const ZONE_COLORS = ['#55f0ff', '#ff9a3c', '#6dff9c', '#c98bff', '#f2c14e', '#ff6a9a', '#7fa8ff', '#d0a060', '#9ff6c8', '#ff5a5a', '#b7a6ff', '#aee9ff'];
const LAB_CATS = [['turret', 'Torretas', '🔫', '#55f0ff'], ['global', 'Global', '✨', '#c98bff'], ['defense', 'Defensa', '🛡️', '#6dff9c'], ['marine', 'Marine', '🧑‍🚀', '#f2c14e'], ['robot', 'Robots y flota', '🤖', '#ff9a3c'], ['eco', 'Economía', '⚙️', '#d0a060'], ['unlock', 'Desbloqueos', '🔓', '#ff6fd8']].map(([c, label, ic, color]) => [c, label, fromEmoji(ic, color), color]);
const pctUp = k => `+${fmt(Math.round((k - 1) * 100))} %`;
const mult = id => l => pctUp(Math.pow(M.MULT[id], l));
const LAB_UI = {
  balistica: ['turret', '💥', 'Daño de torretas', mult('balistica')], servos: ['turret', '⚡', 'Cadencia de torretas', l => `+${6 * l} %`],
  resonancia: ['turret', '🔊', 'Daño de torretas', mult('resonancia')], explosivos: ['turret', '🧨', 'Daño explosivo', mult('explosivos')],
  ingenieria: ['turret', '📐', 'Nivel máximo de torretas', l => `+${2 * l} niveles`],
  sobrecarga: ['global', '🔥', 'Todo el daño', mult('sobrecarga')], trascendencia: ['global', '🌌', 'Todo el daño y la vida', mult('trascendencia')],
  omega: ['global', 'Ω', 'Todo el daño y la vida', mult('omega')], eco: ['global', '💎', 'Todo el daño y la vida', mult('eco')],
  blindaje: ['defense', '🧱', 'Vida de torretas, robots y compuertas', mult('blindaje')], nucleo: ['defense', '☢️', 'Vida del reactor', mult('nucleo')],
  calibre: ['marine', '🎯', 'Daño de tu rifle', mult('calibre')], zancada: ['marine', '👟', 'Velocidad del marine', l => `+${8 * Math.min(15, l)} %`],
  exoesqueleto: ['marine', '🦾', 'Vida del marine', l => pctUp(M.exoK(l))], reflejos: ['marine', '⏱️', 'Recarga de habilidades', l => `−${Math.min(60, Math.round((1 - Math.pow(0.93, l)) * 100))} %`],
  optica: ['marine', '🔦', 'Alcance de focos y linterna', l => `+${20 * l} %`],
  coraza: ['marine', '🛡️', 'Daño que recibes', l => `−${Math.round((1 - M.marineArmor({ research: { coraza: l } })) * 100)} %`],
  sifon: ['marine', '🩸', 'Te curas al matar', l => `+${(M.marineLeech({ research: { sifon: l } }) * 100).toFixed(1)} % por baja`],
  gatillo: ['marine', '🔫', 'Cadencia del rifle', l => `+${Math.round(40 * (1 - Math.pow(0.9, l)))} %`],
  abanico: ['marine', '🔱', 'Balas por disparo', l => `${1 + 2 * Math.min(3, l)}`],
  explosiva: ['marine', '💥', 'Explosión de cada bala', l => { const r = M.rifle({ research: { explosiva: l } }); return `${r.splash.toFixed(1)} casillas · ${Math.round(r.splashK * 100)} %`; }],
  perforante: ['marine', '💎', 'Vítreos que atraviesa', l => `+${Math.min(3, l)}`],
  rebote: ['marine', '↪️', 'Rebotes al matar', l => `${Math.min(2, l)}`],
  cargado: ['marine', '🌟', 'Disparo cargado (cada 8)', l => `×${M.rifle({ research: { cargado: l } }).chargeK.toFixed(1)}`],
  robotica: ['robot', '🤖', 'Daño y vida de robots', mult('robotica')], aliados: ['robot', '🚀', 'Marines aliados', mult('aliados')], diplomacia: ['robot', '📡', 'Favor por oleada', l => `+${l}`],
  reciclaje: ['eco', '♻️', 'Chatarra por baja', l => `+${10 * l} %`],
  hangarrobots: ['robot', '🏭', 'Robots a la vez', l => `+${2 * l}`],
  actuadores: ['robot', '⚙️', 'Cadencia de robots', l => `+${6 * l} %`], sincronia: ['robot', '🔗', 'Daño de robots', mult('sincronia')],
  autorreparacion: ['robot', '🩹', 'Los robots se curan solos', l => `${(M.robotRegen({ autorreparacion: l }) * 100).toFixed(1)} %/s`],
  ...Object.fromEntries(Object.entries(M.FAMILY).map(([id, f]) => [id, [f.types.some(t => M.ROBOTS[t]) ? 'robot' : 'turret', '🧬', f.name, l => pctUp(M.familyLevelK(l))]])),
  muralla: ['defense', '🧱', 'Tope de nivel de barricadas', l => `+${4 * l}`],
  espinas: ['defense', '🌵', 'Púas de las barricadas', l => `${Math.round(M.wallPerks({ research: { espinas: l } }).thorns * 100)} % de un disparo`],
  electrica: ['defense', '⚡', 'Descarga de las barricadas', l => `${Math.round(M.wallPerks({ research: { electrica: l } }).zap * 100)} % de un disparo`],
  trampa: ['defense', '💣', 'Explosión al caer', l => `${Math.round(Math.min(1.25, 0.25 * l) * 100)} % de su vida`],
  hidroponia: ['eco', '🌱', 'Esquirlas del jardín', l => `${(0.4 * Math.sqrt(l)).toFixed(1)}× la oleada`],
  mineria: ['eco', '⛏️', 'Chatarra minada', l => `${(0.25 * Math.sqrt(l)).toFixed(2)}× la oleada`],
  prensa: ['eco', '🗜️', 'Recupera lo destruido', l => `${Math.round(M.salvageK({ research: { prensa: l } }) * 100)} %`],
  escuadrones: ['robot', '🪖', 'Escuadrones de la flota', l => `${M.squadSize({ modules: { radio: 1 }, research: { escuadrones: l } })} marines`],
  reconstruccion: ['robot', '🔁', 'Reponer robots caídos', l => `paga el ${Math.round(M.rebuildK({ reconstruccion: l }) * 100)} %`],
};
const UNLOCK_ICON = { nanoreparacion: '💚', balizas: '📡', portales: '🌀', lanzallamas: '🔥', arco: '⚡', mortero: '💣', laser: '🔴', riel: '➖', cohetes: '🚀', escudo: '🛡️', amplificador: '📶', minas: '💥', bastion: '🦏', tirador: '🎯', enjambre: '🐝', titan: '🗿', guardian: '🛡️', halcon: '🦅', orbital: '☄️', escudopersonal: '🔰', vacio: '🌀', supernova: '🌟' };
// Research that opens a turret or a robot shows the real thing; the rest, their icon in the colour of their branch.
const OPENS = Object.fromEntries([...Object.entries(M.STRUCTURES).filter(([, d]) => d.research).map(([t, d]) => [d.research, `turret:${t}`]), ...Object.entries(M.ROBOTS).filter(([, d]) => d.research).map(([t, d]) => [d.research, `robot:${t}`])]);
function labUi(id) {
  const r = M.RESEARCH[id], x = LAB_UI[id], color = c => LAB_CATS.find(k => k[0] === c)?.[3] || '#ff6fd8';
  if (x) return { cat: x[0], icon: fromEmoji(x[1], color(x[0])), what: x[2], fx: x[3] };
  return { cat: 'unlock', icon: OPENS[id] ? thumb(OPENS[id]) : fromEmoji(UNLOCK_ICON[id] || '🔓', color('unlock')), what: r.text.replace(/\.$/, '').replace(/ Desde la oleada \d+$/, ''), fx: () => '' };
}
const SEC_ICON = { crystal: ['snow', '#9fe8ff'], event: ['warn', '#f2c14e'], theme: ['flag', '#ffe066'], threat: ['skull', '#ff5a5a'], mutation: ['dna', '#b0ff40'], attack: ['fist', '#ff9a3c'], station: ['station', '#9fb4ff'], build: ['wrench', '#55f0ff'], pet: ['paw', '#7fe9ff'], fall: ['flag', '#6dff9c'] };
const pieceOf = id => { const k = id.startsWith('gear:') && id.slice(5); return M.STRUCTURES[k] ? k : null; }; // the new pieces show themselves
const glossIcon = e => { const k = entryIcon({ id: e.id, kind: '' }); return k[0] !== 'warn' ? k : SEC_ICON[e.sec] || k; };
const MANDO_TILE = [-4, -4]; // one of the reactor room consoles
// The breakaway film: how long the meteor falls and how far the module drifts (tiles). Only what you see moves.
const DETACH_FALL = 2.6, DETACH_DIST = 1.8;
const isFix = m => typeof m === 'string' && m.startsWith('fix');
const PANEL_KEYS = { i: 'bestiario', j: 'fragatas', y: 'ranking', u: 'mando', t: 'taller', l: 'lab', m: 'station', k: 'legado', o: 'logros', c: 'radio', p: 'progreso' };
const TOOL_KEYS = Object.fromEntries(Object.entries(M.STRUCTURES).map(([t, d]) => [d.key, t]));
const QUEUE = new Int32Array(M.CELLS), TMP = new THREE.Vector3(); // scratch paper: the tiles still to visit, and a vector
const dist2d = (x, z) => Math.sqrt(x * x + z * z); // Math.hypot is several times slower, and there are thousands of these in every frame
// How far round its tile each piece is drawn (those with domes or rings reach further): out of the view by more than this, it is skipped.
const REACH = { wall: 1.6, shield: 9, medbay: 7, beacon: 7, amplifier: 5, portal: 3 };
const RED_SPOTS = [[-18, 0], [-35, 0], [0, -26], [0, 26], [27, 0]];
const CONTROLS = [['WASD', 'moverte (disparas solo)'], ['Espacio', 'esquivar'], ['Q · E · R', 'granada · bengala · ataque orbital'], ['1-9 · 0 · -', 'construir (0 foco, - mina)'],
  ['Clic', 'construir / seleccionar (arrastra para barricadas)'], ['Clic dcho.', 'cancelar · mandar robot a un sitio'], ['G · H', 'robots: seguidme · repartir por las salas grandes'], ['U · T · L · M', 'mando, robots, laboratorio, estación'],
  ['C · coma · P', 'radio · pedir refuerzos · hitos'], ['K · O · Y', 'legado · logros · ranking'], ['[ ]', 'nivel al construir'], ['Z · V · N', 'escudo · vacío · supernova (cuando se desbloquean)'], ['B · Supr', 'reparar · demoler en masa'],
  ['Enter', 'siguiente oleada'], ['X', 'velocidad'], ['F', 'pantalla completa'], ['Esc', 'cerrar todos los menús']];

export function mount(root, options) { return new Game(root, options); }
// A small 3D view of its own (new enemy cards, the frigate you are loading): one renderer, mounted wherever a
// [data-portrait="name"] element is, rebuilt when its data-pv spec changes.
class Portrait {
  constructor(name, build) {
    this.name = name; this.build = build; this.canvas = document.createElement('canvas'); this.canvas.className = 'dv-pvcanvas';
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    this.scene.add(new THREE.HemisphereLight(0xb8c8ff, 0x2a1830, 1.6)); const sun = new THREE.DirectionalLight(0xffe2c4, 2.2); sun.position.set(4, 8, 6); this.scene.add(sun);
    this.key = ''; this.obj = null; this.last = 0;
  }
  tick(stage, now) {
    const host = stage.querySelector(`[data-portrait="${this.name}"]`); if (!host) return;
    if (now - this.last < 33) return; this.last = now;
    if (!host.contains(this.canvas)) host.append(this.canvas);
    const w = Math.max(40, host.clientWidth), h = Math.max(40, host.clientHeight);
    try {
      if (!this.r) { this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true }); this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); }
      if (w !== this.w || h !== this.h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.w = w; this.h = h; this.fit = null; }
      const spec = host.dataset.pv || '';
      if (spec !== this.key) { if (this.obj) this.scene.remove(this.obj); const made = this.build(spec); this.obj = made.obj; this.anim = made.anim; this.view = made.view || {}; this.scene.add(this.obj); this.key = spec; this.fit = null; }
      if (!this.fit && this.obj) {
        const box = new THREE.Box3().setFromObject(this.obj), c = box.getCenter(new THREE.Vector3()), r = Math.max(0.6, box.getSize(new THREE.Vector3()).length() / 2) * (this.view.zoom || 1);
        const dir = new THREE.Vector3(...(this.view.dir || [1, 0.75, 1.25])).normalize(), dist = r / Math.sin((this.cam.fov / 2) * Math.PI / 180) / Math.min(1, this.cam.aspect) * 0.9;
        this.cam.position.copy(c).addScaledVector(dir, dist); this.cam.lookAt(c); this.fit = true;
      }
      this.anim?.(this.obj, now / 1000);
      this.r.render(this.scene, this.cam);
    } catch { /* a portrait is decoration: never let it break the game */ }
  }
}

class Game {
  enemyDef(type) { return M.ENEMIES[type] || {}; }
  constructor(root, { api, user, home = null, start = 'station', ready = null }) {
    this.root = root; this.api = api; this.user = user; this.home = home; this.first = start; this.onReady = ready; this.name = user?.username || 'Marine';
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.version = 0; this.save = M.newSave(); this.phase = 'loading'; this.paused = false; this.active = true;
    this.time = 0; this.animT = 0; this.speed = 1; this.zoom = this.touch ? 15 : 19; this.px = this.touch ? 2 : 1; this.tool = null; this.moving = null; this.selected = null; this.panel = null;
    this.keys = new Set(); this.mouse = { x: 0, y: 0, inside: false }; this.aim = new THREE.Vector3(); this.stick = { x: 0, z: 0, id: null };
    this.enemies = []; this.bullets = []; this.structures = []; this.machines = []; this.robots = []; this.effects = []; this.floaters = []; this.lamps = []; this.mines = []; this.flares = []; this.strikes = [];
    this.hatches = new Map(); this.holes = new Map(); this.labels = []; this.shake = 0; this.saveTimer = 0; this.lastSaved = Date.now(); this.dark = 0;
    this.sound = new Sound(); this.robotPaths = new Map(); this.nextWhisper = 40; this.schedule = []; this.spawnIdx = 0; this.templates = new Map(); this.cool = Object.fromEntries(Object.keys(M.ABILITIES).map(k => [k, 0]));
    this.allies = []; this.ships = []; this.pods = []; this.rifts = []; this.frigates = []; this.fxs = []; this.newsQ = []; this.mission = null; this.missionOffer = null; this.barrier = 0; this.slowT = 0; this.slowScale = 1; this.timers = []; this.camFocus = null; this.kick = 0; this.vig = 0; this.vigColor = '255,40,40'; this.lastKill = null;
    this.eclipse = false; this.stormT = 20; this.storm = null;
    try { const v = Number(localStorage.getItem('deriva:px3')); if ([1, 2, 3].includes(v)) this.px = v; } catch {}
    this.camMode = 'importante'; try { const c = localStorage.getItem('deriva:cam'); if (['siempre', 'importante', 'nunca'].includes(c)) this.camMode = c; } catch {}
    { let c = null; try { c = JSON.parse(localStorage.getItem('deriva:nucleo')); } catch {} this.nucleo = new Nucleo(c, { onChange: id => { this.applyNucleo(id); this.saveNucleo(); } }); }
    this.fmt = fmt; this.raid = null; this.coreFoes = []; this.coreSet = new Set(); this.coreHealLeft = Infinity; this.buildDom(); this.setupThree(); this.pw = new Powers(this); this.mercs = new Mercs(this); this.tamer = new Tamer(this); this.trader = new Trader(this); this.marines = new Marines(this); this.mono = new GE.Monoliths(this); this.helmet = new Helmet(this); this.late = new LateModules(this); this.bindInput();
    this.verTimer = setInterval(() => { if (this.active) this.checkVersion(); }, 60000);
    this.last = performance.now(); this.frame = this.frame.bind(this); requestAnimationFrame(this.frame);
    this.load();
  }

  // ---------------- DOM ----------------
  buildDom() {
    this.root.innerHTML = `<div class="dv-stage ${this.touch ? 'is-touch' : ''}" tabindex="0">
      <canvas class="dv-canvas"></canvas>
      <div class="dv-world"></div>
      <div class="dv-hud">
        <div class="dv-tl"><strong data-wave>OLEADA 0</strong><small data-best></small><span data-status></span><div class="dv-wave-track" hidden><i></i></div><em class="dv-pay" data-pay hidden></em><div class="dv-pows" data-pows data-act="panel" data-arg="trofeos"></div></div>
        <div class="dv-tr"><span class="dv-res" title="Chatarra: para construir, mejorar y reparar">${ICON.scrap}<b data-scrap>0</b></span><span class="dv-res" title="Esquirlas: para investigar">${ICON.shard}<b data-shards>0</b></span>
          <span class="dv-res dv-fav" data-act="panel" data-arg="radio" role="button" tabindex="0" title="Favor de la flota: para pedir refuerzos, suministros o un bombardeo por la radio (C)" hidden>${ICON.favor}<b data-favor>0</b></span>
          <span class="dv-res" title="Energía usada / disponible. Mejora el reactor para tener más.">${ICON.power}<b data-power>0/0</b></span>
          <button type="button" class="dv-newver" data-act="version" title="Hay una versión nueva" hidden>Actualizar</button><button type="button" class="dv-god" data-act="panel" data-arg="god" title="God mode" hidden>GOD</button><button type="button" data-clean title="Ocultar construcción y menús durante el combate (F3)" aria-pressed="false" hidden>F3</button><button type="button" data-helmet title="Primera persona (F2): la misma partida desde los ojos de tu marine. Con teclado y ratón">1.ª persona</button><button type="button" data-act="speed" title="Velocidad (X)">x1</button><button type="button" data-act="fullscreen" title="Pantalla completa (F)">${icon('expand')}</button><button type="button" data-act="menu" title="Pausa">${icon('pause')}</button></div>
        <div class="dv-boss" data-boss hidden><label></label><div><i></i></div></div><div class="dv-siege" data-siege hidden></div>
        <div class="dv-bars"><div class="dv-bar dv-hp"><label>${esc(this.name)}</label><div><i data-hp></i></div></div>
          <div class="dv-bar dv-core"><label>REACTOR</label><div><i data-core></i></div></div>
          <div class="dv-bar dv-oxy" data-oxybar hidden><label>OXÍGENO</label><div><i data-oxy></i></div></div></div>
        <div class="dv-abilities" data-abilities></div>
        <div class="dv-tools" data-tools></div><div class="dv-rail" data-rail></div>
        <div class="dv-next" data-next></div>
        <aside class="dv-panel" data-panel hidden></aside>
        <div class="dv-tip" data-tip hidden></div>
        <div class="dv-sub" data-sub hidden></div>
        <div class="dv-toasts" data-toasts></div>
        <div class="dv-banner" data-banner></div>
        <div class="dv-down" data-down hidden></div>
        <div class="dv-stick" data-stick><i></i></div>
        <div class="dv-zoom"><button type="button" data-act="zoomin">+</button><button type="button" data-act="zoomout">−</button></div>
        <button type="button" class="dv-fps" data-act="nucleo" data-fps title="Núcleo gráfico" hidden></button>
        <div class="dv-fx"><div class="dv-vignette" data-vig></div><div class="dv-letterbox" data-bars><i></i><i></i></div><div class="dv-flash" data-flash></div><div class="dv-cine" data-cine></div><div class="dv-pings" data-pings></div><div class="dv-achpop" data-achpop></div></div>
        <div class="dv-overlay" data-overlay></div>
      </div></div>`;
    const q = s => this.root.querySelector(s);
    this.stage = q('.dv-stage'); this.canvas = q('.dv-canvas'); this.worldLayer = q('.dv-world');
    this.el = { fps: q('[data-fps]'), wave: q('[data-wave]'), best: q('[data-best]'), status: q('[data-status]'), scrap: q('[data-scrap]'), shards: q('[data-shards]'), favor: q('[data-favor]'), pay: q('[data-pay]'), power: q('[data-power]'),
      hp: q('[data-hp]'), core: q('[data-core]'), oxy: q('[data-oxy]'), oxyBar: q('[data-oxybar]'), abilities: q('[data-abilities]'), tools: q('[data-tools]'), rail: q('[data-rail]'), next: q('[data-next]'), panel: q('[data-panel]'), tip: q('[data-tip]'),
      sub: q('[data-sub]'), pows: q('[data-pows]'), pings: q('[data-pings]'), toasts: q('[data-toasts]'), banner: q('[data-banner]'), overlay: q('[data-overlay]'), boss: q('[data-boss]'), down: q('[data-down]'), speed: q('[data-act="speed"]'), stick: q('[data-stick]'), vig: q('[data-vig]'), bars: q('[data-bars]'), flash: q('[data-flash]'), cine: q('[data-cine]'), achpop: q('[data-achpop]'), siege: q('[data-siege]'), verBtn: q('[data-act="version"]') };
    this.stage.addEventListener('click', e => { if (e.target.closest?.('[data-wave]')) this.godTap(); this.onClick(e); });
    this.cleanButton=q('[data-clean]');
    this.cleanButton.onclick=()=>this.combatView(!this.clean);
    this.waveTrack=q('.dv-wave-track');
    this.el.overlay.addEventListener('click', e => this.overlayBackdrop(e));
    // Robots board (Mando → Robots → Por zona): drag a robot chip onto another zone.
    this.stage.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-rdrag]'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.rdrag); e.dataTransfer.effectAllowed = 'move'; c.classList.add('drag'); });
    this.stage.addEventListener('dragend', e => { e.target.closest?.('[data-rdrag]')?.classList.remove('drag'); for (const el of this.stage.querySelectorAll('[data-rdrop].over')) el.classList.remove('over'); });
    this.stage.addEventListener('dragover', e => { const z = e.target.closest?.('[data-rdrop]'); if (!z) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; for (const el of this.stage.querySelectorAll('[data-rdrop].over')) if (el !== z) el.classList.remove('over'); z.classList.add('over'); });
    this.stage.addEventListener('drop', e => { const z = e.target.closest?.('[data-rdrop]'); if (!z) return; e.preventDefault(); const i = Number(e.dataTransfer.getData('text/plain')), r = this.robots[i]; z.classList.remove('over'); if (!r) return;
      // Dropped where it already is: nothing changes (re-sending it used to move it round its post).
      const now = r.mode === 'follow' ? 'follow' : r.mode === 'guard' ? 'guard' : r.zone; if (now === z.dataset.rdrop) return;
      this.moveRobotTo(i, z.dataset.rdrop); });
    // «Más detalles» stays open while the card refreshes.
    // Drop-downs in the panels (where each robot goes).
    this.stage.addEventListener('change', e => {
      const el = e.target.closest?.('[data-change]'); if (!el) return;
      if (el.dataset.change === 'rzone') { const r = this.robots[Number(el.dataset.arg)], v = el.value; if (!r) return;
        if (v === 'follow') this.order(r, 'follow'); else if (v === 'guard') this.order(r, 'guard', { x: r.pos.x, z: r.pos.z }); else this.order(r, 'patrol', v);
        this.toast(`${this.robotLabel(r)}: ${v === 'follow' ? 'contigo' : v === 'guard' ? 'quieto donde está' : `a ${this.zoneName(v)}`}.`); this.sound.ui(); if (this.panel === 'mando') this.openPanel('mando'); }
    });
    this.el.next.addEventListener('toggle', e => { if (e.target.matches?.('details.dv-more')) this.nextMore = e.target.open; }, true);
    window.addEventListener('pagehide', () => this.persist(true));
    this.stage.addEventListener('pointerdown', () => { this.pointerDown = true; });
    window.addEventListener('pointerup', () => { this.pointerDown = false; });
    this.stage.addEventListener('input', e => {
      if (e.target.matches?.('[data-glfind]')) { this.filterGlossary(e.target.value); return; }
      if (!e.target.closest('[data-vol]')) return;
      this.sound.setVolumes(Number(this.root.querySelector('[data-vol="music"]').value) / 100, Number(this.root.querySelector('[data-vol="sfx"]').value) / 100);
    });
    this.overlay('<div class="dv-card"><h1>DERIVA</h1><p>Conectando con la estación…</p></div>');
  }
  overlay(html) { this.el.overlay.innerHTML = html || ''; this.el.overlay.hidden = !html; }
  // A click on the dark backdrop round the welcome card also closes it.
  overlayBackdrop(e) { if (e.target === this.el.overlay && this.phase === 'title' && this.el.overlay.querySelector('.dv-welcome')) this.enterGame(); }

  // ---------------- Three.js ----------------
  setupThree() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.thumbs = new Thumbs(this); this.portraits = ['panel', 'news', 'mid', 'hall'].map(n => new Portrait(n, spec => this.buildPortrait(spec)));
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02030a);
    this.camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 400);
    this.camTarget = new THREE.Vector3(0, 0, 3);
    this.hemi = new THREE.HemisphereLight(0x9fb4ff, 0x20142a, 1.2); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffe2c4, 1.9);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 });
    sun.shadow.bias = -0.0015; scene.add(sun, sun.target);
    this.coreLight = new THREE.PointLight(0x3ff0d0, 30, 12, 1.6); this.coreLight.position.set(0, 2.2, 0); this.mainScene = scene; this.luz = new Luz(); this.redSpots = RED_SPOTS; // only the sky, the sun and the torch are real lights: the rest goes through luz.js
    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 12, 0.5, 0.45, 1.2); scene.add(this.flashlight, this.flashlight.target);
    this.playerLight = new THREE.PointLight(0xa8e6ff, 4, 3.5, 1.8);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 6, 1.8);
    this.buildSpace(); this.spaceFx.root.userData.plain = this.spaceFx.dust.userData.plain = true;
    this.batcher = new Batcher(this.camera); this.lifeBars = new Bars(scene); r.shadowMap.autoUpdate = false;
    this.raycaster = new THREE.Raycaster(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const N = this.pN = 1600;
    this.pData = Array.from({ length: N }, () => ({ life: 0, max: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.1, g: 1, c: 0xffffff, k: 0 }));
    this.pNext = 0; this.dummy = new THREE.Object3D(); this.tmpColor = new THREE.Color(); this.bank = new Destellos();
    const D = this.dN = 400;
    this.chunks = new THREE.InstancedMesh(V.BOX, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), D); this.chunks.castShadow = true; lit(this.chunks.material);
    this.chunks.frustumCulled = false; this.dData = Array.from({ length: D }, () => ({ life: 0, max: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.1, rx: 0, rz: 0, sp: 0 })); this.dNext = 0;
    for (let i = 0; i < D; i++) { this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.chunks.setMatrixAt(i, this.dummy.matrix); this.chunks.setColorAt(i, this.tmpColor.set(0xffffff)); }
    scene.add(this.chunks);
    this.player = { pos: new THREE.Vector3(0, 0, 3), hp: PLAYER.hp, dead: 0, dashT: 0, dashCool: 0, dashDir: new THREE.Vector3(), fireCool: 0, hurt: 0, mesh: V.bake(marineBody(0)), moving: false, firing: false, flashT: 0, yaw: 0, target: null, muzzleT: 0, webbed: 0 };
    scene.add(this.player.mesh);
    this.tacticalFx = new TacticalFx(scene);
    this.lasers = new LaserBank(scene); this.retos = new Retos(this); this.gunner = new Gunner(this); this.rules = new Reglas(this); this.beatSpeed = 1; this.hopY = 0; this.giant = null; this.pixel = 1;
    this.reactor = V.reactor(); scene.add(this.reactor);
    this.ghost = new THREE.Group(); scene.add(this.ghost); this.ghost.visible = false;
    this.ghostBox = V.box(this.ghost, 0.9, 0.1, 0.9, 0, 0.06, 0, 0x55f0ff, 0x2fb8d8, 0.5);
    this.ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    this.ghostRing.rotation.x = -Math.PI / 2; this.ghostRing.position.y = 0.03; this.ghost.add(this.ghostRing);
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.65, 24), new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    this.selRing.rotation.x = -Math.PI / 2; this.selRing.position.y = 0.04; this.selRing.visible = false; scene.add(this.selRing);
    // Range of whatever turret (or robot) is selected: a soft disc with a bright edge.
    this.selRange = new THREE.Group(); this.selRange.visible = false; scene.add(this.selRange);
    { const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.07, depthWrite: false })); fill.rotation.x = -Math.PI / 2;
      const edge = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 96), new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })); edge.rotation.x = -Math.PI / 2;
      this.selRange.add(fill, edge); this.selRange.position.y = 0.04; }
    this.postMark = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.35, 4), new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    this.postMark.rotation.x = -Math.PI / 2; this.postMark.position.y = 0.05; this.postMark.visible = false; scene.add(this.postMark);
    new ResizeObserver(() => this.resize()).observe(this.stage);
    // The height of the toolbar and of the corner with the wave go to the CSS, so what sits next to them never overlaps (they change with the wave, the pact, the trophies…).
    { const tl = this.stage.querySelector('.dv-tl'), ro = new ResizeObserver(() => { this.toolsH = this.el.tools.offsetHeight; this.stage.style.setProperty('--tools', `${this.toolsH || 96}px`); this.stage.style.setProperty('--tl', `${tl.offsetHeight || 80}px`); this.stage.style.setProperty('--abil', `${this.el.abilities.offsetHeight || 64}px`); }); for (const el of [this.el.tools, tl, this.el.abilities]) ro.observe(el); }
    this.resize(); for (const id of IDS) this.applyNucleo(id);
  }
  // The sky behind the station: its own module (space.js). It changes with the sector the Lázaro drifts into (M.sectorFor).
  buildSpace() {
    this.spaceFx = new SpaceFx(this.scene, this.camera, { renderer: this.renderer, arrive: sc => this.sectorArrive(sc), sound: k => this.sound.space?.(k) });
  }
  sectorArrive(sc) { this.whisper(`VERA: Hemos llegado a ${sc.name}. ${sc.text}`); }
  // A click on empty space (not on the station's floor): the sky answers.
  spaceClick() {
    const t = this.hoverTile(); if (!t || this.floor.has(M.tileKey(t.x, t.z)) || !this.spaceFx) return;
    const r = this.spaceFx.click(this.raycaster, new THREE.Vector2(this.mouse.x, this.mouse.y));
    if (r?.name && performance.now() - (this.skyToastT || 0) > 1500) { this.skyToastT = performance.now(); this.toast(`${r.name}: ${r.blurb}`); }
  }
  resize() {
    const w = Math.max(1, this.stage.clientWidth), h = Math.max(1, this.stage.clientHeight);
    // The «Núcleo gráfico» can draw fewer dots and let the screen stretch them (never on top of the retro look, which is already small).
    const px = this.helmet?.on ? 1 : this.px;
    const k = (px > 1 ? 1 : this.nucleo.value('nitidez')) / px / (this.pixel || 1);
    this.renderer.setSize(Math.ceil(w * k), Math.ceil(h * k), false); this.canvas.style.imageRendering = this.pixel > 1 ? 'pixelated' : px === 1 && k < 1 ? 'auto' : '';
    this.aspect = w / h; this.viewW = w; this.viewH = h; this.updateCamera();
  }
  // ---------------- Núcleo gráfico (fluidez.js): what each system's level means here ----------------
  applyNucleo(id) {
    if (id === 'brillo') return; const v = this.nucleo.value(id);
    if (id === 'nitidez') { if (this.renderer) this.resize(); }
    else if (id === 'luces') this.luz.level(v);
    else if (id === 'sombras') { const sh = this.sun.shadow; this.sun.castShadow = v.on; if (sh.mapSize.x !== v.size) { sh.mapSize.set(v.size, v.size); sh.map?.dispose(); sh.map = null; } }
    else if (id === 'efectos') this.fxK = v;
    else if (id === 'multitud') this.detail = v;
  }
  saveNucleo() { try { localStorage.setItem('deriva:nucleo', JSON.stringify(this.nucleo)); } catch {} }
  drawFrame() {
    const sh = this.nucleo.value('sombras'); if (sh.on) this.renderer.shadowMap.needsUpdate = !this.sun.shadow.map || !(this.shadowN = ((this.shadowN || 0) + 1) % sh.every);
    this.shine();
    if (this.helmet?.on) this.helmet.render(this.helmetDt); else this.batcher.render(this.renderer, this.scene);
    if (this.nucleo.shines && !(this.pixel > 1)) (this.brillo ||= new Brillo()).draw(this.renderer, this.helmet?.on ? 0.36 : 0.5); else if (this.brillo?.w) this.brillo.free();
  }
  // What lights the floor in this frame (luz.js), over the piece of station in view. Raids and the assaults on other bases bring their own lights.
  shine() {
    if (this.scene !== this.mainScene || !this.floor) { luzOn(0); return; } const L = this.luz, visor = this.helmet?.on, c = visor ? this.player.pos : this.camTarget;
    if (visor) L.begin(c.x, c.z, 34, 34); else L.begin(c.x, c.z, this.camera.right + 3, this.camera.top / 0.73 + 4);
    L.walls(this.floor); stationLights(this, L, this.animT, ENEMY_COLOR); L.paint(this.renderer); luzOn(1);
  }
  // The little counter of the corner (if you want it) and, with the card open, its live numbers.
  fpsMeter(real) {
    if ((this.fpsT = (this.fpsT || 0) - real) > 0) return; this.fpsT = 0.5; const n = this.nucleo, f = Math.round(n.fps), el = this.el.fps;
    if (el.hidden === n.meter) el.hidden = !n.meter; if (n.meter) { el.textContent = `${f} fps${n.auto && n.note ? ` · ${n.note}` : ''}`; el.classList.toggle('low', n.fps < n.target * 0.8); }
  }
  coreCard() {
    const n = this.nucleo, chip = (act, arg, on, t, tip = '') => `<button type="button" class="dv-chip wide ${on ? 'on' : ''}" data-act="${act}" data-arg="${arg}"${tip ? ` title="${tip}"` : ''}>${t}</button>`, now = n.presetNow();
    this.overlay(`<div class="dv-card dv-nuc"><h2>Núcleo gráfico</h2>
      <p>Cada sistema gasta energía de tu ordenador. ${n.auto ? 'VERA la reparte sola: si el juego va justo, quita de lo que menos se nota y lo devuelve cuando sobra.' : 'La repartes tú: menos energía, más fluido.'} Solo cambia la imagen, nunca la dificultad.</p>
      <div class="dv-settings"><label>Quién reparte ${chip('nucauto', 1, n.auto, 'VERA')}${chip('nucauto', 0, !n.auto, 'Yo')}</label>
      ${n.auto ? `<label>Imágenes por segundo ${TARGETS.map(t => chip('nucfps', t, n.target === t, t === 30 ? '30 · ahorra batería' : t)).join('')}</label>
      <label>Lo último que se toca ${Object.entries(GUARDS).map(([k, t]) => chip('nucguard', k, n.guard === k, t)).join('')}</label>`
      : `<label>Repartos hechos ${Object.entries(PRESETS).map(([k, p]) => chip('nucset', k, now === k, p.name)).join('')}</label>`}
      <label>Contador en pantalla ${chip('nucmeter', 1, n.meter, 'Sí')}${chip('nucmeter', 0, !n.meter, 'No')}</label></div>
      <div class="dv-nucs">${IDS.map(id => { const y = SYSTEMS[id], v = n.levels[id]; return `<div class="dv-nuc-row" title="${esc(y.text)}"><b>${y.name}</b><span class="dv-nuc-cells">${[0, 1, 2, 3].map(i => `<button type="button" class="${i <= v ? 'on' : ''}" data-act="nuclv" data-arg="${id}:${i}" aria-label="${y.name}: ${y.levels[i]}"></button>`).join('')}</span><em>${y.levels[v]}</em></div>`; }).join('')}</div>
      <p class="dv-meta">${n.auto ? `Última oleada: ${Math.round(n.fps)} imágenes por segundo${n.note ? ` · ${n.note}` : ''}. Si tocas una barra, pasas a repartir tú.` : 'Los cambios se ven al momento y se guardan en este aparato.'}</p>
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-act="resume">Seguir</button><button type="button" class="dv-btn" data-act="pausecard">Volver</button></div></div>`);
  }
  updateCamera() { const hh = this.zoom / 2, c = this.camera; c.left = -hh * this.aspect; c.right = hh * this.aspect; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix(); }

  // ---------------- Input ----------------
  bindInput() {
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
    window.addEventListener('keydown', e => {
      if (this.war) return;
      this.lastInput = performance.now();
      if (!this.active || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k==='f3' && !this.raid && !this.touch) {
        e.preventDefault();
        if (!e.repeat && this.phase==='wave' && !this.paused && !this.helmet.on) this.combatView(!this.clean);
        return;
      }
      if (k === 'f2' && !this.raid) { e.preventDefault(); if (!e.repeat) { this.helmet.resume = false; this.helmet.toggle(); } return; }
      if (this.helmet.on && k === 'escape') {
        e.preventDefault(); if (this.tool) { this.setTool(null); return; }
        this.helmet.exit(); if (this.phase === 'wave') this.togglePause(true);
        return;
      }
      if (k === 'enter' && this.phase === 'wave' && !this.raid && this.playing()) { e.preventDefault(); if (!e.repeat) this.gunner.toggle(); return; }
      if (this.helmet.on) {
        if (this.helmet.key(k, e.repeat)) return; if (TOOL_KEYS[k]) { this.setTool(this.tool === TOOL_KEYS[k] ? null : TOOL_KEYS[k]); return; }
        if (PANEL_KEYS[k] || ['delete', 'backspace'].includes(k)) { e.preventDefault(); return; }
      }
      if (k === 'f9' && this.god) { e.preventDefault(); this.showGod(); return; }
      if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab', 'escape'].includes(k)) e.preventDefault();
      this.keys.add(k);
      if (this.raid) { this.raid.key(k); return; }
      if (k === 'escape') { this.escape(); return; }
      if (!this.playing()) return;
      if ((k === '[' || k === ']') && this.tool && this.levelable(this.tool)) { this.setBuildLevel(this.toolLevel() + (k === ']' ? 1 : -1)); return; }
      if (TOOL_KEYS[k]) this.setTool(this.tool === TOOL_KEYS[k] ? null : TOOL_KEYS[k]);
      if (k === 'delete' || k === 'backspace') { e.preventDefault(); this.setDozer(this.dozer && !isFix(this.dozer) ? null : this.dozerPick || 'walls'); }
      if (k === 'b') this.setDozer(isFix(this.dozer) ? null : this.fixPick || 'fix-all');
      if (PANEL_KEYS[k]) this.openPanel(this.panel === PANEL_KEYS[k] ? null : PANEL_KEYS[k]);
      if (k === 'enter' && this.phase === 'build') this.startWave();
      if (k === 'x') this.toggleSpeed();
      if (k === 'f') this.toggleFullscreen();
      if (k === ' ') this.dash();
      if (k === 'g') this.orderAll('follow');
      if (k === 'h') this.spreadRobots();
      if (k === 'q') this.useAbility('grenade');
      if (k === 'e') this.useAbility('flare');
      if (k === 'r') this.useAbility('orbital');
      if (k === 'z') this.useAbility('barrier');
      if (k === 'v') this.useAbility('voidbomb');
      if (k === 'n') this.useAbility('supernova');
      if (k === '<') this.useAbility('timestop');
      if (k === '.') this.useAbility('mecha');
      if (k === '+') this.useAbility('cage');
      if (k === ',') this.call('reinforce');
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); if (this.raid) this.raid.pause(); if (this.phase === 'wave' && this.active) this.togglePause(true); });
    const move = e => { const r = this.canvas.getBoundingClientRect(); this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; this.mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1; this.mouse.cx = e.clientX - r.left; this.mouse.cy = e.clientY - r.top; };
    // Free camera: drag with the wheel pressed (or Alt + left button) to look around; a tap on the wheel brings it back.
    const groundAt = (cx, cy) => { const r = this.canvas.getBoundingClientRect(); this.raycaster.setFromCamera(new THREE.Vector2((cx / r.width) * 2 - 1, -(cy / r.height) * 2 + 1), this.camera); const p = new THREE.Vector3(); return this.raycaster.ray.intersectPlane(this.ground, p) ? p : null; };
    this.canvas.addEventListener('pointermove', e => {
      if (this.helmet.on) return this.helmet.look(e);
      if (this.gunner.on) { move(e); this.mouse.inside = true; return; }
      if (e.pointerType === 'touch') { if (this.dragBuild?.id === e.pointerId && this.tool && this.playing()) { move(e); const t = this.hoverTile(); if (t) this.dragTo(t); } return; } move(e); this.lastInput = performance.now(); this.spaceFx?.pointer(this.mouse.x, this.mouse.y);
      if (this.pan) { const a = groundAt(this.pan.cx, this.pan.cy), b = groundAt(this.mouse.cx, this.mouse.cy); if (a && b) { const c = this.camFree || { x: this.camTarget.x, z: this.camTarget.z }; this.camFree = { x: c.x - (b.x - a.x), z: c.z - (b.z - a.z) }; this.camTarget.set(this.camFree.x, 0, this.camFree.z); } if (dist2d(this.mouse.cx - this.pan.x0, this.mouse.cy - this.pan.y0) > 5) this.pan.moved = true; this.pan.cx = this.mouse.cx; this.pan.cy = this.mouse.cy; return; }
      // Dozer: drag and everything you sweep over is taken down (a line between samples, so fast drags skip nothing).
      if (this.dozing && (e.buttons & 1) && this.dozer && this.playing()) { const t = this.hoverTile(); if (t) this.dozeTo(t); return; }
      // Drag with any building tool to lay a whole line of them.
      if (this.dragBuild && (e.buttons & 1) && this.tool && this.playing()) { const t = this.hoverTile(); if (t) this.dragTo(t); }
    });
    this.canvas.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') this.mouse.inside = true; });
    this.canvas.addEventListener('pointerleave', () => { this.mouse.inside = false; this.el.tip.hidden = true; });
    let longPress = null;
    this.canvas.addEventListener('pointerdown', e => {
      if (this.gunner.on && e.button === 2) { e.preventDefault(); this.gunner.exit(); return; }
      if (this.helmet.on) { e.preventDefault(); this.helmet.press(e); return; }
      if (this.gunner.on && e.button === 0) { e.preventDefault(); move(e); this.mouse.inside = true; this.gunner.down = true; return; }
      move(e); this.mouse.inside = e.pointerType !== 'touch'; this.stage.focus({ preventScroll: true });
      this.lastInput = performance.now();
      if (e.button === 1 || (e.button === 0 && e.altKey)) { e.preventDefault(); this.pan = { x0: this.mouse.cx, y0: this.mouse.cy, cx: this.mouse.cx, cy: this.mouse.cy, moved: false }; return; }
      if (!this.playing()) return;
      if (e.button === 2) { this.rightClick(); return; }
      if (e.button !== 0) return;
      if (e.pointerType === 'touch' && this.selected?.kind === 'robot' && !this.tool && !this.moving) { clearTimeout(longPress); longPress = setTimeout(() => { longPress = 'fired'; this.rightClick(); }, 450); }
      if (this.dozer) { const t = this.hoverTile(); this.dozing = { n: 0, value: 0, last: null }; if (t) this.dozeTo(t); return; }
      if (this.tool) { const t = this.hoverTile(); this.dragBuild = t ? { id: e.pointerId, seen: new Set([M.tileKey(t.x, t.z)]), last: t, n: 0, spent: 0, stop: '' } : null; }
      if (!this.tool && !this.moving) this.spaceClick();
      this.tap();
    });
    window.addEventListener('pointercancel', e => { if (this.dragBuild?.id === e.pointerId) this.endDrag(false); });
    window.addEventListener('pointerup', e => {
      if (this.gunner.on) this.gunner.down = false;
      if (this.pan) { if (!this.pan.moved) this.recenter(); this.pan = null; }
      if (longPress && longPress !== 'fired') clearTimeout(longPress); longPress = null;
      if (this.dozing) this.endDoze();
      if (this.dragBuild?.id === e.pointerId) this.endDrag(this.keys.has('shift'));
    });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.canvas.addEventListener('wheel', e => { e.preventDefault(); if (this.helmet.on) { this.helmet.wheel(e); return; } if ((e.ctrlKey || e.shiftKey) && this.tool && this.levelable(this.tool)) { this.setBuildLevel(this.toolLevel() - Math.sign(e.deltaY)); return; } this.setZoom(this.zoom + Math.sign(e.deltaY) * 1.6); }, { passive: false });
    // Touch joystick: drag anywhere on the stick area.
    const stick = this.el.stick, knob = stick.querySelector('i');
    const stickMove = e => {
      const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const len = dist2d(dx, dy); if (len > max) { dx *= max / len; dy *= max / len; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`; const k = len > 8 ? 1 / max : 0; this.stick.x = dx * k; this.stick.z = dy * k;
    };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); this.stick.id = e.pointerId; stick.setPointerCapture(e.pointerId); stickMove(e); this.sound.start(); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === this.stick.id) stickMove(e); });
    const release = e => { if (e.pointerId !== this.stick.id) return; this.stick = { x: 0, z: 0, id: null }; knob.style.transform = ''; };
    stick.addEventListener('pointerup', release); stick.addEventListener('pointercancel', release);
    document.addEventListener('fullscreenchange', () => {
      const full = document.fullscreenElement === this.stage;
      this.stage.classList.toggle('is-full', full);
      if (full) { this.stage.classList.remove('is-max'); this.maxed = false; FS.keep(); FS.tellEscape(this.stage); }
      else {
        FS.drop();
        // The browser left fullscreen on its own (Escape where it cannot be captured): keep the game filling the window,
        // close the menus like Escape should, and go back to real fullscreen with your next click or key.
        if (!this.wantWindow && this.active) { this.fill(true); if (performance.now() - (this.escAt ?? -9e9) < 3000) this.escAt = null; else if (this.war) this.war.key({ key: 'Escape', code: 'Escape', target: {}, preventDefault() {} }); else this.escape(); }
        else this.stage.classList.remove('is-max');
      }
      this.wantWindow = false;
      // The new size settles over a few frames: resize more than once so the picture is never stretched.
      for (const ms of [30, 150, 400]) setTimeout(() => this.resize(), ms);
    });
    // F11: the browser fills the screen, the game fills the browser, and nothing takes Escape away.
    FS.onBrowser(on => { if (this.active) this.fill(on); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && document.fullscreenElement) this.escAt = performance.now(); }, true);
    const refull = () => { if (this.maxed && !document.fullscreenElement && !FS.byBrowser() && this.active) this.enterFullscreen(); };
    this.stage.addEventListener('pointerdown', refull);
    window.addEventListener('keydown', e => { if (e.key !== 'Escape' && e.key.toLowerCase() !== 'f') refull(); });
  }
  setZoom(z) { this.zoom = clamp(z, 9, 34); this.updateCamera(); }
  tap() {
    if (this.retos.cap) { const t = this.hoverTile(); if (t && this.retos.tapped(t.point.x, t.point.z)) return; }
    if (this.moving) { this.dropMoving(); return; }
    if (this.dozer) { if (!this.dozing) { const t = this.hoverTile(); this.dozing = { n: 0, value: 0, last: null }; if (t) this.dozeTo(t); this.endDoze(); } return; }
    if (this.tool) {
      const t = this.hoverTile(), hit = this.thingAt(t);
      const small = t && (this.tool === 'lamp' ? this.lamps : this.tool === 'mine' ? this.mines : []).find(l => l.x === t.x && l.z === t.z);
      if (small) { this.dragBuild = null; this.removeSmall({ kind: this.tool, ref: small }); return; }
      if (hit && !this.placeable(t)) { this.dragBuild = null; this.setTool(null); if (hit.kind === 'mando') this.openPanel('mando'); else this.select(hit); return; }
      this.place(); return;
    }
    const t = this.hoverTile(), hit = this.thingAt(t);
    if (t && this.tamer.tapped(t.point.x, t.point.z)) return;
    if (hit?.kind === 'mando') { this.openPanel(this.panel === 'mando' ? null : 'mando'); return; }
    if (hit) { this.select(hit); return; }
    if (this.holoAt(t)) { this.openPanel('station'); return; }
    if (this.selected) { this.selected = null; if (this.panel === 'select') this.openPanel(null); }
  }
  // Escape closes every menu at once and nothing else: it never leaves fullscreen (use F or the button for that).
  escape() {
    // The welcome card: Escape goes into the station (it could only be closed with its button, out of sight in a small window).
    if (this.phase === 'title' && this.el.overlay.querySelector('.dv-welcome')) { this.enterGame(); return; }
    if (this.moving) this.cancelMove();
    if (this.dozer) this.setDozer(null);
    if (this.tool) this.setTool(null);
    if (this.panel || this.selected) { this.selected = null; this.openPanel(null); }
    if (this.paused) this.togglePause(false);
  }
  playing() { return (this.phase === 'build' || this.phase === 'wave') && !this.paused; }
  machineLabel(id) { return M.machineName?.(id) || 'Máquina'; }
  hoverTile() {
    if (this.helmet?.on) return this.helmet.tile();
    this.raycaster.setFromCamera(new THREE.Vector2(this.mouse.x, this.mouse.y), this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.ground, p)) return null;
    if (this.dv) this.unwarpVec(p);
    return { x: Math.round(p.x), z: Math.round(p.z), point: p };
  }
  thingAt(t) {
    if (!t) return null;
    if (!this.mission && t.x === MANDO_TILE[0] && t.z === MANDO_TILE[1] && this.save.wave + 1 > M.MANDO_WAVE) return { kind: 'mando' };
    if (this.eaten?.has(M.tileKey(t.x, t.z))) return this.floorRepair();
    if (this.rubbleKeys?.has(M.tileKey(t.x, t.z))) { for (const r of this.rubble.values()) if (r.keys.has(M.tileKey(t.x, t.z))) return { kind: 'rubble', ref: r }; }
    let best = null, bd = 1;
    for (const r of this.robots) { const d = dist2d(r.pos.x - t.point.x, r.pos.z - t.point.z); if (d < bd) { bd = d; best = r; } }
    if (best) return { kind: 'robot', ref: best };
    const s = this.structures.find(s => s.x === t.x && s.z === t.z); if (s) return { kind: 'structure', ref: s };
    const m = this.machines.find(m => m.x === t.x && m.z === t.z); if (m) return { kind: 'machine', ref: m };
    if (M.isCoreTile(t.x, t.z)) return { kind: 'reactor', ref: { x: 0, z: 0 } };
    const lamp = this.lamps.find(l => l.x === t.x && l.z === t.z); if (lamp) return { kind: 'lamp', ref: lamp };
    const mine = this.mines.find(l => l.x === t.x && l.z === t.z); if (mine) return { kind: 'mine', ref: mine };
    for (const h of this.hatches.values()) if (h.def.tiles.some(([x, z]) => Math.abs(x - t.point.x) < 0.8 && Math.abs(z - t.point.z) < 0.8)) return { kind: 'hatch', ref: h };
    for (const h of this.holes.values()) if (Math.abs(h.x - t.point.x) < 0.8 && Math.abs(h.z - t.point.z) < 0.8) return { kind: 'hole', ref: h };
    return null;
  }
  // Only the ones you can see (this.holos): the wrecks that dock by themselves later also have their place marked in the void, and a click
  // there opened the Station for no reason.
  holoAt(t) { return t && (this.holos || []).map(h => h.id).find(id => !M.moduleLevel(this.save, id) && M.MODULES[id].areas.some(a => (r => t.x >= r.x0 && t.x <= r.x1 && t.z >= r.z0 && t.z <= r.z1)(M.AREAS[a]))); }
  rightClick() {
    if (this.moving) { this.cancelMove(); return; }
    if (this.dozer) { this.setDozer(null); return; }
    if (this.tool) { this.setTool(null); return; }
    const t = this.hoverTile();
    if (this.selected?.kind === 'robot' && t && this.walkable(t.x, t.z)) {
      const r = this.selected.ref, zone = this.zoneOf(t.x, t.z);
      if (r.type === 'aegis' || !zone) { this.order(r, 'guard', t.point); this.toast('Robot enviado a vigilar ahí.'); }
      else { this.order(r, 'patrol', t.point); this.toast(`${this.robotLabel(r)}: se queda ahí y defiende ${this.zoneName(zone)}.`); }
      this.sound.ui(); return;
    }
    this.selected = null; if (this.panel === 'select') this.openPanel(null);
  }
  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act, arg = b.dataset.arg, sel = this.selected?.ref;
    this.sound.ui();
    const actions = {
      fullscreen: () => this.toggleFullscreen(), menu: () => this.togglePause(), speed: () => this.toggleSpeed(), zoomin: () => this.setZoom(this.zoom - 2), zoomout: () => this.setZoom(this.zoom + 2),
      version: () => this.updateGame(), orbital: () => this.openWar(), learnwar: () => this.openWar(true), modes: () => (this.home ? this.home() : this.toTitle()), station: () => this.titleStation(), resume: () => this.togglePause(false), continue: () => this.enterGame(), newgame: () => this.confirmNew(), reallynew: () => { if (b.dataset.sure) this.newRun(); else { b.dataset.sure = '1'; b.textContent = 'Seguro: empezar de cero'; } }, fallgo: () => this.fall(arg || null),
      tropick: () => this.pickTrophy(arg), deal: () => this.pickDeal(arg), nodeal: () => this.pickDeal(null), backpick: () => this.pickBack(arg), trolater: () => { this.endChoosing(); this.toast('Los tienes esperando en el panel Trofeos.'); }, trochoose: () => this.chooseTrophy(),
      troswap: () => { const [boss, to] = arg.split(':'), from = this.save.trophies?.[boss]?.at(-1); if (from && M.swapTrophy(this.save, boss, from, to)) { this.powersChanged(); this.sound.build(); this.toast(`Ahora llevas «${M.powerDef(arg).name}».`); this.openPanel('trofeos'); } },
      pactsign: () => this.signPact(arg), pactbreak: () => this.breakPact(), sealpick: () => { if (M.takeSeal(this.save, arg)) { this.powersChanged(); this.sound.stinger?.('victory'); this.burst(0, 2, 0, M.PACTS[arg].color, 40, 5); this.toast(`Sello de «${M.PACTS[arg].name}»: ${M.PACTS[arg].seal.text}.`); this.openPanel('trofeos'); } },
      title: () => this.toTitle(), tool: () => this.setTool(this.tool === arg ? null : arg), panel: () => this.openPanel(this.panel === arg ? null : arg),
      nextmin: () => { this.nextMin = !this.nextMin; try { localStorage.setItem('deriva:nextmin', this.nextMin ? '1' : '0'); } catch {} this.renderNext(); },
      close: () => { if (this.panel === 'dozer') this.setDozer(null); this.openPanel(null); this.selected = null; }, next: () => this.startWave(), repairall: () => this.repairAll(), rchip: () => { const i = Number(arg), r = this.robots[i]; if (!r) return; this.lookAt(r.pos.x, r.pos.z); this.ringFx(r.pos.x, 0.2, r.pos.z, 0x55f0ff, 1.4, 0.8); this.rpick = this.rpick === i ? null : i; this.openPanel('mando'); },
      rmove: () => { if (this.rpick != null) this.moveRobotTo(this.rpick, arg); },
      wbest: () => { this.enterGame(); this.openPanel('bestiario'); },
      bread: () => { this.save.bread = [...new Set([...(this.save.bread || []), ...this.save.seen])]; this.persist(); this.openPanel('bestiario'); this.renderTools(); },
      bunread: () => { this.save.bread = []; this.persist(); this.openPanel('bestiario'); this.renderTools(); },
      bmark: () => { this.markBeast(arg, !(this.save.bread || []).includes(arg)); this.openPanel('bestiario'); },
      logmark: () => { this.markLog([arg], !(this.save.logSeen || []).includes(arg)); this.openPanel('bitacora'); },
      logall: () => { this.markLog(this.logEntries().map(e => e.id), arg !== 'unread'); this.openPanel('bitacora'); },
      wlog: () => { this.enterGame(); this.openPanel('bitacora'); },
      logcat: () => { this.logCat = arg || 'all'; this.openPanel('bitacora'); this.el.panel.scrollTo({ top: 0 }); },
      bpick: () => { if (arg && M.ENEMIES[arg]) { this.bestPick = arg; this.markBeast(arg, true); } this.openPanel('bestiario'); this.el.panel.scrollTo({ top: 0, behavior: 'smooth' }); },
      man: () => this.gunner.enter(this.selected?.ref),
      fuse: () => PZ.fuse(this, this.selected?.ref), unfuse: () => PZ.split(this, this.selected?.ref), fuseall: () => PZ.fuseAll(this), turn: () => { const r = this.selected?.ref; if (r?.type !== 'belt') return; r.dir = (r.dir + 1) % 4; r.mesh.rotation.y = r.dir * Math.PI / 2; this.sound.build(); this.persist(); },
      upgrade: () => this.upgradeSelected(), repair: () => this.repairSelected(), sell: () => this.sellSelected(), dup: () => this.duplicate(), star: () => this.toggleStar(), move: () => this.startMove(),
      dock: () => this.dock(arg), modup: () => this.upgradeModule(arg), reactor: () => this.upgradeReactor(), research: () => this.research(arg),
      hatchup: () => this.hatchUpgrade(sel), robot: () => this.buildRobot(arg), robotlvl: () => { const [t, l] = arg.split(':'); this.buildRobot(t, Number(l)); }, rebuy: () => this.rebuyFallen(), follow: () => this.order(sel, 'follow'), guard: () => this.order(sel, 'guard', sel?.pos),
      allfollow: () => this.orderAll('follow'), allguard: () => this.orderAll('guard'), spread: () => this.spreadRobots(), pickrobot: () => { const r = this.robots[Number(arg)]; if (r) this.select({ kind: 'robot', ref: r }); },
      assault: () => this.assaultGo(arg), raid: () => this.raid?.act(arg), raidgo: () => this.raidGo(),
      rpart: () => this.rifleLook(arg), rwear: () => this.rifleWear(arg), rbuy: () => this.rifleBuy(arg),
      gearup: () => this.gearUp(arg), gearfork: () => { const [id, f] = arg.split(':'); if (this.phase !== 'build' || M.gearLevel(this.save, id) < M.GEAR_FORK) return; this.save.gear[id].f = f; this.toast(`${M.ABILITIES[id].name}: ${M.GEAR[id].forks[f].name.toLowerCase()}.`); this.persist(); this.openPanel('equipo'); },
      peton: () => { if (this.phase !== 'build' || !M.togglePet(this.save, Number(arg))) return; this.petsChanged(); }, petmode: () => { const p = M.petsOf(this.save).list.find(x => x.id === Number(arg)); if (!p) return; if (p.m === 'follow') delete p.m; else p.m = 'follow'; this.petsChanged(); },
      petfree: () => { if (this.phase !== 'build') return; const id = Number(arg), T = this.tamer; if (T.sure !== id) { T.sure = id; this.openPanel('corral'); setTimeout(() => { if (T.sure === id) { T.sure = 0; if (this.panel === 'corral') this.openPanel('corral'); } }, 5000); return; } T.sure = 0; M.freePet(this.save, id); this.petsChanged(); },
      petfuse: () => { this.tamer.mate = this.phase === 'build' ? Number(arg) || 0 : 0; this.openPanel('corral'); }, petmelt: () => { if (this.phase !== 'build') return; const [a, b] = arg.split(':').map(Number), p = M.fusePets(this.save, a, b); this.tamer.mate = 0; if (!p) return; this.petsChanged(); this.tamer.melted(p); },
      mercup: () => this.mercUp(arg), mercmode: () => { const m = this.save.mercs?.[arg]; if (!m) return; if (m.m === 'follow') delete m.m; else m.m = 'follow'; this.mercs.sync(); this.persist(); this.openPanel('planeta'); },
      godt: () => this.godToggle(arg), goda: () => this.godAction(arg),
      frtab: () => { this.fr.tab = arg; this.openPanel('fragatas'); }, frtarget: () => { this.fr.target = arg; this.fr.wave = null; this.openPanel('fragatas'); },
      frwave: () => { const t = this.frTarget(); if (!t) return; const w = this.fr.wave ?? t.window.min; this.fr.wave = clamp(arg === 'min' ? t.window.min : arg === 'max' ? t.window.max : w + Number(arg), t.window.min, t.window.max); this.openPanel('fragatas'); },
      frcargo: () => { const [id, d] = arg.split(':'); this.fr.cargo[id] = clamp((this.fr.cargo[id] || 0) + Number(d), 0, M.CARGO[id].max); this.openPanel('fragatas'); },
      frsend: () => this.sendFrigate(), frclaim: () => this.claimRaid(Number(arg)), frrefresh: () => this.loadRaids(),
      mtab: () => { this.mandoTab = arg; (this.panelScroll ||= {}).mando = 0; this.el.panel.scrollTop = 0; this.saveMando(); this.openPanel('mando'); }, mhatch: () => this.massHatch(arg), mhrep: () => this.repairHatches(), mwall: () => this.massWall(arg),
      mview: () => { this.mandoView = arg; this.saveMando(); this.openPanel('mando'); }, mall: () => this.massUpgrade('all', arg || null), mlow: () => this.massUpgrade('low', arg), mrobot: () => this.massRobotUpgrade(), mrtop: () => this.levelRobotsToBest(arg || null), mtop: () => this.levelUpToBest(arg || null), mrup: () => { const r = this.robots[Number(arg)]; if (r) { const sel = this.selected; this.selected = { kind: 'robot', ref: r }; this.upgradeRobot(); this.selected = sel; this.openPanel('mando'); } },
      dozer: () => this.setDozer(arg === 'off' || (this.dozer && isFix(this.dozer) === isFix(arg) && b.closest('.dv-tools')) ? null : arg),
      newsok: () => this.newsDone(1), newsall: () => this.newsDone(this.newsQ.length), newsclose: () => this.hideMid(),
      tutoff: () => { this.save.tutOff = true; this.renderTutorial(true); this.persist(); this.toast('Tutorial desactivado.'); },
      mtup: () => { const u = this.mandoUnits?.[Number(arg)]; if (u && this.upgradeStructure(u.ref)) { this.checkAchievements(); this.updateHud(true); this.persist(); } else this.toast('Te falta chatarra.'); this.openPanel('mando'); },
      mrall: () => this.massRobotUp(arg || null), mrlow: () => this.robotLowUp(arg),
      mrup: () => { const r = this.robots[Number(arg)]; if (r) this.withRobot(r, () => this.upgradeRobot()); },
      mrspec: () => { const [i, sp] = arg.split(':'); const r = this.robots[Number(i)]; if (r) this.withRobot(r, () => this.specRobot(sp)); },
      mrsee: () => { const r = this.robots[Number(arg)]; if (r) { this.lookAt(r.pos.x, r.pos.z); this.ringFx(r.pos.x, 0.2, r.pos.z, 0x55f0ff, 1.4, 0.8); } },
      mwup: () => { const x = this.mandoWalls?.[Number(arg)]; if (x && this.upgradeStructure(x)) { this.updateHud(true); this.persist(); } else this.toast('Te falta chatarra.'); this.openPanel('mando'); },
      mwsee: () => { const x = this.mandoWalls?.[Number(arg)]; if (x) { this.lookAt(x.x, x.z); this.ringFx(x.x, 0.2, x.z, 0xf2c14e, 1.2, 0.8); } },
      mhup: () => { const h = this.mandoHatches?.[Number(arg)]; if (h) { this.hatchUpgrade(h); this.openPanel('mando'); } },
      mhsee: () => { const h = this.mandoHatches?.[Number(arg)]; if (h) { this.lookAt(h.cx, h.cz); this.ringFx(h.cx, 0.2, h.cz, 0xf2c14e, 1.6, 0.8); } },
      mres: () => { this.research(arg); if (this.panel !== 'mando') this.openPanel('mando'); },
      mzone: () => { const a = M.AREAS[arg]; if (a) this.lookAt((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2); }, mfocus: () => this.focusUnit(arg),
      rupto: () => { if (this.selected?.kind === 'robot') this.robotUpgradeTo(this.selected.ref, Number(arg)); },
      upto: () => { if (this.selected?.kind === 'structure') this.upgradeTo(this.selected.ref, Number(arg)); },
      rup: () => this.upgradeRobot(), rname: () => this.renameRobot(), rspec: () => this.specRobot(arg), patrol: () => { if (sel) { this.order(sel, 'patrol', arg); this.toast(`${this.robotLabel(sel)}: defiende ${this.zoneName(arg)}.`); } }, dismantle: () => this.dismantleRobot(), retry: () => this.retry(), abandon: () => this.abandonMission(),
      labcat: () => { this.labCat = arg; this.openPanel('lab'); },
      blvl: () => this.setBuildLevel(arg === 'best' ? 'best' : Number(arg)),
      ability: () => this.useAbility(arg), perk: () => this.buyPerk(arg), dash: () => this.dash(), call: () => this.call(arg), mission: () => this.acceptMission(),
      cam: () => { this.camMode = arg; try { localStorage.setItem('deriva:cam', arg); } catch {} this.togglePause(true); },
      song: () => { this.toast(`♪ ${this.sound.skipSong()}`); this.togglePause(true); },
      logview: () => { this.logView = arg; try { localStorage.setItem('deriva:logview', arg); } catch {} this.openPanel('bitacora'); this.el.panel.scrollTo({ top: 0 }); },
      gloss: () => { this.logView = 'glos'; this.glossAt = arg || null; this.openPanel('bitacora'); },
      glsec: () => { const at = this.el.panel.querySelector(`[data-glsec="${arg}"]`); at?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
      nucleo: () => { if (!this.paused) this.togglePause(true); if (this.paused) this.coreCard(); }, pausecard: () => this.togglePause(true),
      nucauto: () => { this.nucleo.setAuto(arg === '1'); this.saveNucleo(); this.coreCard(); }, nucfps: () => { this.nucleo.target = Number(arg); this.nucleo.restart(); this.saveNucleo(); this.coreCard(); }, nucguard: () => { this.nucleo.guard = arg; this.nucleo.restart(); this.saveNucleo(); this.coreCard(); },
      nucset: () => { this.nucleo.preset(arg); this.saveNucleo(); this.coreCard(); }, nucmeter: () => { this.nucleo.meter = arg === '1'; this.fpsT = 0; this.saveNucleo(); this.coreCard(); },
      nuclv: () => { const [id, v] = arg.split(':'); this.nucleo.setAuto(false); this.nucleo.set(id, Number(v)); this.saveNucleo(); this.coreCard(); },
      flashes: () => { try { localStorage.setItem('deriva:flash', arg === 'soft' ? 'soft' : 'strong'); } catch {} this.togglePause(true); },
      pixel: () => { this.px = Number(arg); try { localStorage.setItem('deriva:px3', String(this.px)); } catch {} this.resize(); this.togglePause(true); },
    };
    actions[act]?.();
  }
  fill(on) { this.maxed = on; this.stage.classList.toggle('is-max', on); for (const ms of [30, 150, 400]) setTimeout(() => this.resize(), ms); }
  toggleFullscreen() {
    if (this.maxed) { this.fill(false); return; } if (FS.byBrowser()) { this.fill(true); return; }
    if (document.fullscreenElement) { this.wantWindow = true; FS.drop(); document.exitFullscreen?.(); }
    else this.enterFullscreen(true);
  }
  // Fullscreen on the game itself, with the keyboard lock asked for first so Chrome and Edge leave Escape to the page.
  // Elsewhere the fallback above keeps the game filling the window.
  enterFullscreen(loud = false) {
    const el = this.stage;
    FS.keep();
    (el.requestFullscreen?.({ navigationUI: 'hide' }) || Promise.reject())
      .then(() => FS.keep())
      .catch(() => { if (loud) this.toast('Tu navegador no deja usar la pantalla completa aquí.'); });
  }
  // ---------------- God mode (only the owner's account; the server says who) ----------------
  godFlag(id) { return Boolean(this.god && this.godOn?.[id]); }
  godToggle(id) {
    if (!this.god) return;
    this.godOn[id] = !this.godOn[id];
    // Infinite money keeps what you had aside and gives it back when you switch it off.
    if (id === 'money') {
      const s = this.save;
      if (this.godOn.money) this.godOn.bank = { scrap: s.scrap, shards: s.shards, favor: s.favor, memory: s.memory }; // the real amounts
      else if (this.godOn.bank) { Object.assign(s, this.godOn.bank); delete this.godOn.bank; this.toast('Dinero infinito apagado: tu dinero vuelve a ser el de antes.'); this.persist(true); }
    }
    try { localStorage.setItem(`deriva:god:${this.user?.id}`, JSON.stringify(this.godOn)); } catch {}
    if (id === 'turbo') this.setSpeed(this.godOn.turbo ? 10 : 1);
    this.openPanel('god'); this.updateHud(true);
  }
  godAction(id) {
    if (!this.god) return;

    const s = this.save;
    if (id === 'wave') {
      if (this.phase !== 'build' || this.mission) { this.toast('Cambia de oleada entre oleadas (y fuera de una misión).'); return; }
      const n = Math.max(1, Math.min(100000, Math.floor(Number(this.el.panel.querySelector('[data-godwave]')?.value) || 1)));
      s.wave = n - 1; s.best = Math.max(s.best, s.wave); this.buildStation(); this.toast(`Siguiente oleada: ${n}.`);
    } else if (id === 'kill') { for (const e of [...this.enemies]) this.killEnemy(e, 'god'); }
    else if (id === 'win') { if (this.phase === 'wave') { this.spawnIdx = this.schedule.length; for (const e of [...this.enemies]) this.killEnemy(e, 'god'); } }
    else if (id === 'boss') { if (this.phase !== 'wave') { this.toast('Los jefes solo salen durante una oleada.'); return; } const type = M.BOSS_ORDER[Math.floor(Math.random() * M.BOSS_ORDER.length)]; this.spawn({ type, breach: [...this.hatches.keys()][0] }); }
    else if (id === 'research') { for (const [rid, r] of Object.entries(M.RESEARCH)) s.research[rid] = r.max === 1 ? 1 : Math.max(s.research[rid] || 0, Math.min(r.max, M.researchCap(rid, Math.max(1, M.moduleLevel(s, 'lab')), Infinity) || 6)); for (const l of this.lamps) l.range = M.structureStats('lamp', 1, s.research).range; this.toast('Todo investigado.'); }
    else if (id === 'modules') { for (const mid of Object.keys(M.MODULES)) s.modules[mid] = (s.modules[mid] || 0) + 10; s.reactor += 10; this.serialise(); this.applySave(); this.toast('Módulos y reactor al máximo.'); }
    else if (id === 'max') {
      const max = this.maxLvl(); for (const x of this.structures) if (x.type !== 'wall' && !x.dead && x.lvl < max) { x.lvl = max; const st = M.structureStats(x.type, x.lvl, s.research, s, x.fu); x.maxHp = st.hp; x.hp = st.hp; V.setLevel(x.mesh, x.lvl); }
      const rmax = this.robotMax(); for (const r of this.robots) { r.lvl = Math.max(r.lvl, rmax); this.robotRing(r); V.robotLook(r.mesh, r.type, r.lvl, r.spec); }
      this.toast('Torretas y robots al nivel máximo.');
    } else if (id === 'repair') { for (const x of this.allRepairs()) this.fix(x); }
    else if (id === 'spawn') {
      if (this.phase !== 'wave') { this.toast('Los monstruos solo se invocan durante una oleada.'); return; }
      const type = this.el.panel.querySelector('[data-godtype]')?.value, n = clamp(Number(this.el.panel.querySelector('[data-godcount]')?.value) || 1, 1, 50);
      const hatch = [...this.hatches.values()][0], h = this.hull[0];
      for (let i = 0; i < n && M.ENEMIES[type]; i++) { const at = M.ENEMIES[type].static ? new THREE.Vector3(this.player.pos.x + 3 + Math.random() * 2, 0, this.player.pos.z + (Math.random() - 0.5) * 3) : null; const e = this.spawn({ type, breach: hatch?.def.id }, at); if (at) e.state = 'inside'; }
      void h; this.toast(`${n}× ${M.ENEMIES[type]?.name || type}.`);
    } else if (id === 'pirates' || id === 'church') {
      if (this.phase !== 'wave') { this.toast('Solo durante una oleada.'); return; }
      this.boardingShip(id === 'pirates' ? { faction: 'pirates', squad: ['pirate', 'pirate', 'pirate', 'raider', 'captain'] } : { faction: 'church', squad: ['zealot', 'zealot', 'acolyte', 'acolyte', 'inquisitor'] });
    } else if (id === 'meteor') {
      if (this.phase !== 'wave') { this.toast('Solo durante una oleada.'); return; }
      const free = Object.keys(M.CORRIDORS).filter(c => M.builtAreas(s).includes(c) && !this.rubble.has(c)); if (free.length) this.meteorStrike(free[Math.floor(Math.random() * free.length)]); else this.toast('No quedan pasillos sin escombros.');
    } else if (id === 'frigate') {
      if (this.phase !== 'wave') { this.toast('Solo durante una oleada.'); return; }
      this.frigateArrive({ id: -1, from: 'God mode', frigate: { bombs: 3, raiders: 3, sentries: 2, emp: 2, frenzy: 2, hull: 2 } });
    } else if (id === 'rubble') { for (const r of [...this.rubble.keys()]) this.clearRubble(r); }
    else if (id === 'memory') { s.memory += 1e6; this.toast('+1.000.000 recuerdos.'); }
    else if (id === 'adapt') { delete s.adapt; this.toast('Los Vítreos olvidan su adaptación.'); }
    else if (id === 'tries') { delete s.tries; delete s.lost; this.toast('Intentos de esta oleada restablecidos.'); }
    else if (id === 'record') { s.best = Math.max(s.best, s.wave); this.toast(`Récord igualado a la oleada ${s.best}.`); }
    this.renderTools(); this.renderNext(); this.updateHud(true); this.openPanel('god'); this.persist();
  }
  // God mode stays out of sight: no button until F9 (on a phone, five quick taps on the wave number); the same hides it again.
  showGod() {
    const b = this.root.querySelector('.dv-god'), open = b.hidden; b.hidden = !open;
    if (this.phase === 'build' || this.phase === 'wave') this.openPanel(open ? 'god' : this.panel === 'god' ? null : this.panel);
  }
  godTap() { if (!this.god) return; const now = performance.now(); this.godTaps = (this.godTaps || []).filter(t => now - t < 2500).concat(now); if (this.godTaps.length >= 5) { this.godTaps = []; this.showGod(); } }
  godHtml() {
    const s = this.save, on = id => this.godOn?.[id], t = (id, label, text) => `<div class="dv-item"><div><b>${label}</b><p>${text}</p></div><button type="button" class="dv-btn small ${on(id) ? 'primary' : ''}" data-act="godt" data-arg="${id}">${on(id) ? 'Activado' : 'Desactivado'}</button></div>`;
    const a = (id, label) => `<button type="button" class="dv-btn small" data-act="goda" data-arg="${id}">${label}</button>`;
    return `<p class="dv-meta">Solo lo ves tú y nadie más sabe que existe.</p>
      <h4>Interruptores</h4>
      ${t('power', 'Energía infinita', 'Construye y fabrica robots sin mirar la energía.')}
      ${t('nocap', 'Sin topes de nivel', 'Torretas y robots pueden subir sin límite de nivel.')}
      ${t('flash', 'Marine relámpago', 'Corres dos veces y media más y el impulso casi no recarga.')}
      ${t('rifle', 'Rifle devastador', 'Tu rifle hace cincuenta veces más daño.')}
      ${t('daylight', 'Luz de día', 'Las oleadas no se oscurecen.')}
      ${t('money', 'Dinero infinito', 'Mientras está activado todo es gratis. Tu dinero de verdad no se toca: es el que se guarda y el que vuelves a tener al quitarlo.')}
      ${t('oneshot', 'Un golpe', 'Todo lo que pegas mata de un golpe: tú, torretas, robots y marines.')}
      ${t('freeze', 'Congelar Vítreos', 'Los monstruos se quedan quietos donde están.')}
      ${t('nospawn', 'Sin oleada', 'No sale nadie más en la oleada (los que ya están siguen).')}
      ${t('instabuild', 'Obras al instante', 'Construir, mejorar y levantar lo destruido no tarda nada.')}
      ${t('robotgod', 'Robots inmortales', 'Tus robots no reciben daño.')}
      ${t('reveal', 'Ver lo invisible', 'Acechadores, sombras y devoradores de luz siempre visibles.')}${t('invincible', 'Invencible', 'Ni tú ni el reactor recibís daño.')}${t('cool', 'Sin recargas', 'Las habilidades están siempre listas.')}${t('turbo', 'Turbo x10', 'La oleada va diez veces más rápido. Con esto activado, el botón de velocidad (X) también llega a x10.')}
      <h4>Ir a una oleada</h4><div class="dv-rename"><input data-godwave type="number" min="1" max="100000" value="${s.wave + 1}">${a('wave', 'Ir')}</div>
      <h4>Invocar</h4><div class="dv-rename"><select data-godtype>${Object.entries(M.ENEMIES).filter(([id]) => id !== 'frigate').map(([id, e]) => `<option value="${id}">${esc(e.name)}${e.boss ? ' (jefe)' : ''}</option>`).join('')}</select><input data-godcount type="number" min="1" max="50" value="5">${a('spawn', 'Invocar')}</div>
      <div class="dv-actions">${a('pirates', 'Abordaje pirata')}${a('church', 'Llega la Iglesia')}${a('meteor', 'Meteorito')}${a('frigate', 'Fragata de prueba')}</div>
      <h4>Partida</h4><div class="dv-actions">${a('rubble', 'Quitar escombros')}${a('memory', '+1M recuerdos')}${a('adapt', 'Quitar adaptación')}${a('tries', 'Restablecer intentos')}${a('record', 'Récord = oleada actual')}</div>
      <h4>Acciones</h4><div class="dv-actions">${a('kill', 'Matar a todos')}${a('win', 'Ganar la oleada')}${a('boss', 'Invocar un jefe')}${a('repair', 'Reparar todo gratis')}${a('max', 'Todo al nivel máximo')}${a('research', 'Investigarlo todo')}${a('modules', 'Módulos y reactor +10')}</div>`;
  }
  async rankingHtml() {
    if (!this.api.ranking) return '<p>El ranking solo está disponible en la web.</p>';
    if (!this.rankCache || Date.now() - this.rankCache.at > 20000) { try { this.rankCache = { at: Date.now(), data: await this.api.ranking() }; } catch { return '<p>No se pudo cargar el ranking.</p>'; } }
    const list = this.rankCache.data.players || [], top = Math.max(1, ...list.map(p => p.best)), hours = ms => { const h = ms / 3600000; return h >= 1 ? `${h.toFixed(1)} h` : `${Math.round(ms / 60000)} min`; };
    return `<div class="dv-rank">${list.map((p, i) => `<div class="dv-rankrow ${p.you ? 'you' : ''}"><span class="pos">${i + 1}</span><div class="who"><b>${esc(p.name)}</b>
      <div class="bar"><i style="width:${(p.best / top) * 100}%"></i></div><small>Récord ${fmt(p.best)} · ahora en la ${fmt(p.wave + 1)} · ${fmt(p.kills)} bajas · ${p.bosses} jefes · ${p.achievements} logros · ${hours(p.playMs)} jugadas</small>
      <small>${p.turrets} torretas · ${p.walls ?? 0} barricadas · ${p.robots} robots · reactor ${p.reactor} · ${p.missions} misiones · ${p.runs} partida${p.runs === 1 ? '' : 's'}${p.ver ? ` · <span class="${p.ver === this.api.version ? 'dv-vok' : 'dv-vold'}">versión ${esc(p.ver)}${p.ver === this.api.version ? '' : ' (antigua)'}</span>` : ''}</small></div></div>`).join('') || '<p>Nadie ha jugado todavía.</p>'}</div>`;
  }
  // x10 only with the god mode's turbo on.
  toggleSpeed() { const list = this.godFlag('turbo') ? [1, 2, 3, 5, 10] : [1, 2, 3, 5]; this.setSpeed(list[(list.indexOf(this.speed) + 1) % list.length]); }
  setSpeed(v) { this.speed = v; this.el.speed.textContent = `x${v}`; this.el.speed.classList.toggle('on', v > 1); }
  setActive(active) {
    if (!active) this.helmet.exit();
    this.active = active; this.sound.suspend(!active);
    if (!active) { this.keys.clear(); if (this.raid) this.raid.pause(); if (this.phase === 'wave') this.togglePause(true); this.persist(true); }
    else { this.last = performance.now(); setTimeout(() => this.resize(), 30); }
  }

  // ---------------- Save / load ----------------
  async load() {
    let loaded = null;
    try { const r = await this.api.load(); loaded = r.save; this.version = r.version || 0; this.god = r.god === true; }
    catch {
      try { loaded = JSON.parse(localStorage.getItem(`deriva:backup:${this.user?.id}`) || 'null'); } catch {}
      this.toast('Sin conexión con el servidor: se usará la copia de este navegador.');
    }
    // One-off rescue (December 2026): the server used to keep only the first 400 pieces. If this browser's copy is of the same wave
    // and has more, what was cut is taken from it (the next save keeps everything now).
    let rescued = 0;
    try {
      const local = JSON.parse(localStorage.getItem(`deriva:backup:${this.user?.id}`) || 'null');
      if (loaded && local && (loaded.structures?.length || 0) === 400 && local.wave === loaded.wave && (local.structures?.length || 0) > 400) { rescued = local.structures.length - 400; loaded = { ...loaded, structures: local.structures }; }
    } catch {}
    if (loaded) { try { this.migrated = loaded.v !== M.SAVE_VERSION; this.save = M.normaliseSave(loaded); } catch { this.save = M.newSave(); } }
    if (rescued > 0) setTimeout(() => { this.toast(`Recuperadas ${rescued} construcciones que no se habían guardado.`); this.persist(true); }, 2500);
    const gone = (loaded?.robots?.length || 0) - this.save.robots.length;
    if (loaded && gone > 0) setTimeout(() => this.toast(`Ahora hay un tope de ${M.robotCap(this.save)} robots: ${gone} se han desmontado y te devuelvo lo que costaron en chatarra.`), 2500);
    if (this.god) { try { this.godOn = JSON.parse(localStorage.getItem(`deriva:god:${this.user?.id}`) || '{}'); } catch { this.godOn = {}; }  }
    this.applySave(); this.toTitle(); this.play(this.first); this.onReady?.();
    if (!this.war && !this.warLoading && (this.save.wave > 0 || this.save.best > 0) && !this.save.lost) this.showWelcome();
    if (this.migrated && loaded) { this.phase = 'build'; this.persist(true); this.phase = 'title'; }
  }
  serialise() {
    const s = this.save;
    const rec = x => ({ ...(x.dmg > 0 ? { dmg: Math.floor(x.dmg) } : {}), ...(x.kills > 0 ? { kills: x.kills } : {}), ...(x.wdmg > 0 ? { wdmg: Math.floor(x.wdmg) } : {}),
      ...((x.rep || x.repaired) > 0 ? { rep: Math.floor(x.rep || x.repaired) } : {}), ...(x.wrep > 0 ? { wrep: Math.floor(x.wrep) } : {}), ...(x.slw > 0 ? { slw: Math.round(x.slw) } : {}), ...(x.wslow > 0 ? { wslow: Math.round(x.wslow) } : {}), ...(x.age > 0 ? { age: x.age } : {}) });
    s.zlast = { hurt: this.lastZoneHurt || {}, kills: this.lastZoneKills || {} }; if (this.lastbbMem) s.lastbb = this.lastbbMem;
    s.structures = this.structures.map(x => ({ type: x.type, x: x.x, z: x.z, lvl: x.lvl, hp: x.dead ? 0 : Math.round((x.hp / x.maxHp) * 1000) / 1000, ...(x.star ? { star: true } : {}), ...(x.fu ? { fu: x.fu } : {}), ...(x.dir ? { d: x.dir } : {}), ...rec(x) }));
    s.robots = this.robots.map(r => ({ type: r.type, x: Math.round(r.post.x * 10) / 10, z: Math.round(r.post.z * 10) / 10, mode: r.mode, hp: Math.round((r.hp / r.maxHp) * 1000) / 1000, lvl: r.lvl, spec: r.spec, zone: r.mode === 'patrol' ? r.zone : null, ...(r.name ? { name: r.name } : {}), ...rec(r) }));
    s.lamps = this.lamps.map(l => [l.x, l.z]); s.mines = this.mines.map(l => [l.x, l.z]);
    // The fallen robots go in the save too (they used to vanish on reload).
    if (!this.mission) { if (this.fallen?.length) s.fallen = this.fallen.map(f => ({ type: f.type, lvl: f.lvl, spec: f.spec, mode: f.mode, zone: f.zone, x: f.post?.x ?? 0, z: f.post?.z ?? 0, ...(f.name ? { name: f.name } : {}) })); else delete s.fallen; }
    s.core = Math.max(0, Math.round((this.coreHp / this.coreMax) * 1000) / 1000);
    for (const m of this.machines) s.machines[m.id] = Math.round((m.hp / m.maxHp) * 1000) / 1000;
    for (const h of this.hatches.values()) s.hatches[h.def.id] = { lvl: h.lvl, hp: h.broken ? 0 : Math.round((h.hp / h.maxHp) * 1000) / 1000 };
    s.holes = [...this.holes.values()].map(h => [h.x, h.z, h.nx, h.nz]);
    return s;
  }
  persist(now = false) {
    if (this.phase === 'wave' || this.phase === 'loading' || this.phase === 'failed' || this.mission) return;
    if (!now) { this.saveTimer = 1.2; return; }
    this.saveTimer = 0;
    this.serialise();
    this.save.stats.playMs += Math.max(0, Date.now() - this.lastSaved); this.lastSaved = Date.now();
    const copy = JSON.parse(JSON.stringify(this.save));
    if (this.api.version) copy.ver = this.api.version;
    // While infinite money is on, the server (and so the ranking) only ever sees your real money.
    if (this.godFlag('money') && this.godOn.bank) Object.assign(copy, this.godOn.bank);
    try { localStorage.setItem(`deriva:backup:${this.user?.id}`, JSON.stringify(copy)); } catch {}
    const attempt = async retry => {
      try {
        const r = await this.api.store(copy, this.version); this.version = r.version;
        // The server keeps the normalised save: if it had to leave something out (a tile that frost took, a machine on top…), say
        // so now instead of letting it vanish at the next reload.
        if (r.kept && r.kept.structures < r.kept.sent && !this.keptWarned) { this.keptWarned = true; this.toast(`${r.kept.sent - r.kept.structures} construcciones no caben donde están: al recargar se te devuelven en chatarra.`); }
      }
      catch (e) {
        // Someone else saved this game in between (another tab, the phone…). Never overwrite more progress with less: if the
        // server's copy has played more (kills only go up), load it; if ours has, save ours over it.
        if (e.status === 409 && retry && Number.isInteger(e.version)) {
          let srv = null; try { srv = await this.api.load(); } catch {}
          if (srv?.save && (srv.save.stats?.kills || 0) > (copy.stats?.kills || 0)) { this.adoptServer(srv); return; }
          this.version = Number.isInteger(srv?.version) ? srv.version : e.version; return attempt(false);
        }
        if (e.status !== 409) this.toast('No se pudo guardar en el servidor. Lo reintento en la próxima.');
      }
    };
    this.saving = (this.saving || Promise.resolve()).then(() => attempt(true));
  }
  // The server's copy is ahead of this tab: take it (only between waves) and say so.
  adoptServer(srv) {
    if (this.phase === 'wave' || this.mission || this.raid) return;
    this.version = srv.version || this.version;
    try { this.save = M.normaliseSave(srv.save); } catch { return; }
    this.openPanel(null); this.applySave(); this.updateHud(true); this.renderTools(); if (this.phase === 'build') this.renderNext();
    this.toast('Tu partida ha avanzado en otra pestaña u otro dispositivo: he cargado la versión más reciente.');
  }
  clearWorld() {
    this.meltFrost(true);
    for (const list of [this.structures, this.machines, this.robots, this.enemies, this.lamps, this.mines]) for (const o of list) { this.scene.remove(o.mesh); if (o.pool) this.scene.remove(o.pool); if (o.scaf) this.scene.remove(o.scaf); }
    if (this.cruiser) { this.scene.remove(this.cruiser.mesh); this.cruiser = null; }
    for (const v of this.voids || []) this.scene.remove(v.obj); this.voids = [];
    for (const fx of [...this.effects, ...this.flares, ...this.strikes]) if (fx.obj) this.scene.remove(fx.obj);
    this.mercs?.clear(); this.tamer?.clear(); this.trader?.clear(); this.marines?.clear(); this.mono?.clear();
    for (const a of [...this.allies, ...this.ships, ...this.pods, ...this.rifts]) this.scene.remove(a.mesh);
    this.allies = []; this.ships = []; this.pods = []; this.rifts = [];
    this._hz?.clear(); this.spRun = null; for (const d of this.dying || []) this.scene.remove(d.m); this.dying = [];
    for (const fr of this.frigates || []) this.dropFrigate(fr); this.frigates = []; for (const f of this.fxs || []) for (const o of f.objs) this.scene.remove(o); this.fxs = [];
    this.enemies = []; this.bullets = []; this.effects = []; this.structures = []; this.machines = []; this.robots = []; this.lamps = []; this.mines = []; this.flares = []; this.strikes = []; this.hatches.clear();
  }
  applySave() {
    this.pw.waveEnd(); this.clearWorld();
    const s = this.save;
    if (!this.mission) this.fallen = (s.fallen || []).map(f => ({ ...f, post: { x: f.x, z: f.z } }));
    for (const [id, m] of Object.entries(M.MODULES)) if (M.moduleLevel(s, id)) this.addMachine(id, m.machine, s.machines[id] ?? 1);
    if (!this.mission) for (const [id, f] of Object.entries(M.FACILITIES)) if (M.facilityOn(s, id)) this.addMachine(id, f.at, s.machines[id] ?? 1);
    this.buildStation();
    for (const x of s.structures) { const st = this.addStructure(x.type, x.x, x.z, x.lvl, x.hp, true, { fu: x.fu, d: x.d || 0 }); st.dmg = x.dmg || 0; st.kills = x.kills || 0; st.wdmg = x.wdmg || 0; st.rep = x.rep || 0; st.wrep = x.wrep || 0; st.slw = x.slw || 0; st.wslow = x.wslow || 0; }
    this.lastZoneHurt = { ...(s.zlast?.hurt || {}) }; this.lastZoneKills = { ...(s.zlast?.kills || {}) }; this.lastbbMem = s.lastbb || null;
    for (const [x, z] of s.lamps) this.addLamp(x, z);
    for (const [x, z] of s.mines) this.addMine(x, z);
    for (const r of s.robots) this.addRobot(r.type, new THREE.Vector3(r.x, 0, r.z), r.mode, r.hp, r);
    this.coreMax = M.coreMaxHp(s); this.coreHp = this.coreMax * s.core;
    const p = this.player; p.pos.set(0, 0, 3); p.hp = this.playerMax(); p.dead = 0; p.mesh.visible = true; this.camTarget.copy(p.pos);
    this.pw.reset(); this.pw.refresh(); this.mercs.sync(); this.tamer.sync(); this.dressMarine(false); this.trader.sync();
    this.fieldsDirty = true; this.selected = null;
    this.renderTools(); this.renderAbilities(); this.renderNext(); this.updateHud(true);
  }
  // What was chosen in Click Noiz: the station, the war or its tutorial.
  // From the door of the games. The station may be half way through its own game: it is put away (saved) before the war opens on top of it.
  play(what) { const war = what === 'war' || what === 'tutor'; if (!war) { if (this.war) this.war.leave(true); if (this.phase === 'title') this.titleStation(); return; } if (this.war) return; if (this.phase !== 'title') { this.persist(true); this.toTitle(); } this.openWar(what === 'tutor'); }
  toTitle() {
    if ((this.phase === 'wave' || this.phase === 'failed') && this.snapshot) this.restoreSnapshot();
    this.phase = 'title'; this.paused = false; this.openPanel(null); this.sound.setTension(0);
    this.titleStation();
  }
  // The station's own page: its story, starting again, the numbers and the controls.
  titleStation() {
    const s = this.save, started = s.wave > 0 || s.structures.length > 0, got = Object.keys(s.achievements).length;
    try { const v = JSON.parse(localStorage.getItem('clicknoiz:visto')) || {}; v.deriva = s.best ? `Tu récord: oleada ${s.best}` : ''; localStorage.setItem('clicknoiz:visto', JSON.stringify(v)); } catch { /* only a note for the door */ }
    this.overlay(`<div class="dv-card dv-title"><small>MISSION CONTROL PRESENTA</small><h1>DERIVA</h1><p class="dv-sub">Oleadas · modo infinito</p>
      <p>Estación Lázaro, a la deriva sobre Tántalo. La tripulación ya no está. Algo vive en el cristal del anillo, y ha olido el calor de tu reactor.</p>
      ${this.newVer ? `<p class="dv-ok">Hay una versión nueva de DERIVA (${esc(this.newVer)}). Al continuar se carga sola; tu partida queda guardada.</p>` : ''}
      ${this.migrated && started ? '<p class="dv-ok">La estación ha cambiado de forma, pero tu avance sigue aquí: oleada, investigación, módulos y robots. Lo que tenías en torretas te lo devolvemos en chatarra.</p>' : ''}
      <div class="dv-actions">${s.lost ? `<button type="button" class="dv-btn primary" data-act="newgame">La Lázaro cayó · levantarla</button>` : started ? `<button type="button" class="dv-btn primary" data-act="continue">Continuar · oleada ${s.wave + 1}${this.triesLeft() < M.MAX_TRIES ? ' (último intento)' : ''}</button><button type="button" class="dv-btn" data-act="newgame">Volver atrás o empezar de cero</button>`
        : '<button type="button" class="dv-btn primary" data-act="continue">Empezar</button>'}
        <button type="button" class="dv-btn" data-act="modes">← Elegir otro juego</button></div>
      <p class="dv-meta">Récord: oleada ${s.best} · ${got}/${M.ACHIEVEMENTS.length} logros · ${fmt(s.stats.kills)} Vítreos · ${ICON.memory} ${fmt(s.memory)} recuerdos · guardado en tu cuenta (${esc(this.name)})${this.api.version ? ` · versión ${esc(this.api.version)}` : ''}</p>
      ${this.touch ? '<p class="dv-meta">En el móvil: mueve con el joystick, dispara solo, toca para construir y seleccionar, mantén pulsado para enviar un robot.</p>' : `<ul class="dv-controls">${CONTROLS.map(([k, t]) => `<li><kbd>${k}</kbd>${t}</li>`).join('')}</ul>`}</div>`);
  }
  // ANIQUILACIÓN PLANETARIA, the strategy mode: downloaded the first time it is opened.
  async openWar(learn = false) { if (this.phase !== 'title' || this.war || this.warLoading) return; this.warLoading = true; try { const { OrbitalWar } = await import('./orbital.js'); this.openPanel(null); const w = new OrbitalWar(this); w.open(); if (learn === true) w.learn(); } catch (e) { console.error(e); this.toast('No se pudo cargar Aniquilación Planetaria. Prueba a recargar la página.'); } this.warLoading = false; }
  // A newer DERIVA has been published while this tab was open: whoever plays on an old version does not see the changes (César saw
  // players still on versions of several days before). Looked at every few minutes; a button in the top bar puts it on at once
  // (never in the middle of a wave), and going in from the title or the welcome card updates it by itself. The game is saved first.
  async checkVersion(force = false) {
    if (!this.api.latest || this.newVer || this.updating || (!force && Date.now() - (this.verAt || 0) < 240000)) return;
    this.verAt = Date.now(); const v = await this.api.latest();
    if (!v || v === this.api.version || !/^[0-9a-z]{6,16}$/.test(v)) return;
    this.newVer = v; this.el.verBtn.hidden = false; this.el.verBtn.title = `Versión ${v} (estás en la ${this.api.version})`;
    if (this.phase === 'title') { this.toTitle(); return; }
    this.toast(this.phase === 'wave' ? 'Hay una versión nueva de DERIVA: al acabar la oleada, pulsa «Actualizar» arriba (tu partida se guarda).' : 'Hay una versión nueva de DERIVA con cambios: pulsa «Actualizar» arriba. Tu partida se guarda antes.');
  }
  async updateGame() {
    if (this.updating || this.phase === 'wave' || this.phase === 'failed' || this.mission || this.raid) { if (this.phase === 'wave') this.toast('Se actualiza al acabar la oleada.'); return; }
    this.updating = true; this.overlay(`<div class="dv-card"><h2>Actualizando DERIVA</h2><p>Guardando tu partida y cargando la versión ${esc(this.newVer || '')}…</p></div>`);
    if (this.phase !== 'title') this.persist(true); else { this.phase = 'build'; this.persist(true); this.phase = 'title'; }
    try { await this.saving; } catch {}
    location.reload();
  }
  // «Bienvenido de nuevo a la estación»: every time the game opens, how it is going, a few jokes depending on how it is
  // going, the rivals on the ranking and what is waiting (the next milestone, bosses still to meet).
  showWelcome() {
    this.welcomed = true; this.overlay(this.welcomeHtml(null));
    this.api.ranking?.().then(r => { this.rankCache = { at: Date.now(), data: r }; const el = this.el.overlay.querySelector('[data-rivals]'); if (el && this.phase === 'title') el.outerHTML = this.rivalsHtml(r); }).catch(() => {});
  }
  welcomeLines() {
    const s = this.save, n = s.wave + 1, bb = s.lastbb, out = [], add = (cond, text) => { if (cond) out.push(text); };
    const away = s.updatedAt ? (Date.now() - s.updatedAt) / 864e5 : 0, turrets = s.structures.filter(x => x.type !== 'wall').length, walls = s.structures.filter(x => x.type === 'wall').length;
    const mechs = s.robots.filter(r => r.type === 'mechanic').length, fighters = s.robots.length - mechs, open = M.researchReady(s).filter(id => M.researchCost(id, s.research[id] || 0) <= s.shards).length;
    add(away >= 3, `Llevas ${Math.floor(away)} días fuera. Los Vítreos no se han tomado vacaciones.`);
    add(away >= 1 && away < 3, 'Un día sin pasarte. VERA ya estaba redactando tu esquela.');
    add(bb && !bb.won, 'La última oleada te pasó por encima. VERA ha hecho café. Mucho café.');
    add(bb?.won && bb.core < 0.15, `La última la ganaste con el reactor al ${Math.round((bb?.core || 0) * 100)} %. Por un pelo de Vítreo.`);
    add(bb?.won && bb.core >= 0.999 && n > 60, 'Ganaste la última sin un rasguño en el reactor. Sospechoso. Los Vítreos están tomando nota.');
    add(open >= 5, `Tienes ${fmt(s.shards)} esquirlas y ${open} investigaciones esperando. El laboratorio está criando polvo.`);
    add(s.scrap > M.waveReward(n, s).scrap * 15, `${fmt(s.scrap)} de chatarra en el bolsillo. ¿Ahorras para la jubilación?`);
    add(mechs > fighters && mechs >= 6, `${mechs} mecánicos y ${fighters} robots de combate. ¿Esto es una estación o un taller de chapa y pintura?`);
    add(walls >= 150, `${walls} barricadas. En el anillo ya te llaman «el del muro».`);
    add(turrets > 0 && turrets < 8 && n > 40, `Solo ${turrets} torretas a estas alturas. Valiente. O inconsciente.`);
    add(s.stats.fails === 0 && n > 30, 'Ni una derrota todavía. Disfrútalo mientras dure.');
    add(s.stats.fails >= 10, `${s.stats.fails} derrotas. Lo importante es participar (no lo es).`);
    if (!out.length) out.push(n < 20 ? 'La estación sigue en pie. De momento.' : 'Todo en orden. Que es justo lo que piensa alguien antes de que se rompa todo.');
    return out.slice(0, 3);
  }
  rivalsHtml(r) {
    const list = (r?.players || []).filter(p => !p.god || p.you).sort((a, b) => b.wave - a.wave), me = list.findIndex(p => p.you);
    if (me < 0 || list.length < 2) return '<div class="dv-wrivals" data-rivals><p class="dv-meta">El ranking se está cargando… o estás solo en el anillo.</p></div>';
    const you = list[me], up = list[me - 1], down = list[me + 1], top = list[0].wave || 1;
    const quip = up ? (up.wave - you.wave > 50 ? `${esc(up.name)} te saca ${up.wave - you.wave} oleadas. Te está tomando el pelo.` : `${esc(up.name)} está a ${up.wave - you.wave} oleadas. Se le oye respirar.`) : down ? `Vas primero. ${esc(down.name)} está a ${you.wave - down.wave} oleadas, mirándote la nuca.` : '';
    return `<div class="dv-wrivals" data-rivals><small>EL PIQUE · vas ${me + 1}.º de ${list.length}</small>${list.slice(0, 6).map(p => `<div class="dv-wrival ${p.you ? 'you' : ''}"><b>${esc(p.name)}</b><div><i style="width:${Math.max(3, (p.wave / top) * 100)}%"></i></div><span>${fmt(p.wave)}</span></div>`).join('')}${quip ? `<p>${quip}</p>` : ''}</div>`;
  }
  welcomeHtml(rank) {
    const s = this.save, n = s.wave + 1, sp = M.nextSetPiece(n), beaten = sp && s.achievements[`hito_${sp.id}`], hitos = Object.keys(s.achievements).filter(k => k.startsWith('hito_')).length;
    const bosses = Object.entries(M.ENEMIES).filter(([, e]) => e.boss), unseen = bosses.filter(([t]) => !s.seen.includes(t)), nextBoss = unseen.map(([, e]) => e.from).filter(f => f > s.wave).sort((a, b) => a - b)[0];
    const last = Math.floor(s.wave / 50) * 50, prog = sp ? Math.min(1, (n - last) / Math.max(1, sp.n - last)) : 0, bb = s.lastbb;
    let fresh = false; try { fresh = localStorage.getItem('deriva:news:202612-trofeos') !== '1'; localStorage.setItem('deriva:news:202612-trofeos', '1'); } catch {} let smooth = false; try { smooth = localStorage.getItem('deriva:news:202612-fluidez') !== '1'; localStorage.setItem('deriva:news:202612-fluidez', '1'); } catch {}
    return `<div class="dv-card dv-welcome"><button type="button" class="dv-x dv-wclose" data-act="continue" aria-label="Cerrar y entrar a la estación" title="Cerrar (Esc)">✕</button><small class="dv-wkick">ESTACIÓN LÁZARO · REGISTRO DE VERA</small><h2>Bienvenido de nuevo a la estación</h2><p class="dv-wname">${esc(this.name)}</p>
      <div class="dv-wbig"><div><b>${fmt(n)}</b><span>Próxima oleada</span></div><div><b>${fmt(s.best)}</b><span>Récord</span></div><div><b>${fmt(s.stats.kills)}</b><span>Vítreos caídos</span></div><div><b>${hitos}/${M.SETPIECES.length + 1}</b><span>Hitos vencidos</span></div></div>
      ${bb ? `<div class="dv-wlast ${bb.won ? 'ok' : 'bad'}"><small>LA ÚLTIMA (OLEADA ${bb.n})</small><b>${bb.won ? 'Superada' : 'Perdida'}</b><span>reactor al ${Math.round((bb.core || 0) * 100)} % · ${fmt(bb.lost || 0)} piezas perdidas · ${fmt(bb.robots || 0)} robots caídos · ${bb.secs || 0} s</span></div>` : ''}
      <ul class="dv-wquips">${this.welcomeLines().map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${sp ? `<div class="dv-whito"><small>PRÓXIMO HITO · OLEADA ${sp.n}</small><b>${beaten ? esc(sp.name) : '? ? ?'}</b><span>«${esc(sp.title)}»${sp.n - n > 0 ? ` · faltan ${sp.n - n} oleadas` : ' · ¡es la próxima!'}</span><div class="dv-wbar"><i style="width:${Math.round(prog * 100)}%"></i></div></div>` : ''}
      <div class="dv-wchips">${unseen.length ? `<span>👁 ${unseen.length} jefes por descubrir${nextBoss ? ` · el siguiente en la ${nextBoss}` : ''}</span>` : '<span>👁 Has visto a todos los jefes</span>'}<span>☠ ${s.stats.bosses || 0} jefes vencidos</span><span>⏱ ${Math.round((s.stats.playMs || 0) / 3.6e6)} h en la estación</span></div>
      ${smooth ? `<div class="dv-wnews"><small>NUEVO</small><ul><li>${icon('bolt', '#55f0ff')} <b>Mucho más fluido:</b> y si tu ordenador va justo, VERA baja sola lo que menos se nota. Tú mandas en Pausa → Fluidez → Núcleo gráfico.</li></ul></div>` : ''}
      ${fresh ? `<div class="dv-wnews"><small>LA ESTACIÓN HA CAMBIADO</small><ul><li>${icon('trophy', '#f2c14e')} <b>Trofeos de jefe:</b> cada jefe que has vencido te deja elegir uno de tres poderes, para siempre. Los que ya venciste también cuentan.</li><li>${icon('pact', '#ff6fd8')} <b>Pactos:</b> cambia una regla hasta el siguiente jefe y quédate su sello. Si caes ya no vuelves 100 oleadas atrás: 25 como mucho, con toda tu estación.</li><li>${icon('crown', '#ffd24a')} <b>Cabecillas:</b> unos pocos Vítreos grandes en cada oleada, con un letrero que dice qué hacen.</li><li>${icon('warn', '#ff9a3c')} <b>Los sucesos se ven:</b> aviso, cuenta atrás y la estación entera cambiando de color.</li><li>${icon('module', '#b07aff')} <b>Desde la 520</b> se te enganchan pecios con sus propias brechas. Más sitio que defender.</li></ul></div>` : ''}
      ${rank ? this.rivalsHtml(rank) : '<div class="dv-wrivals" data-rivals><p class="dv-meta">Cargando el pique…</p></div>'}
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-act="continue">A la estación · oleada ${n}</button><button type="button" class="dv-btn" data-act="wbest">${icon('skull', '#ff6fd8')} Bestiario</button><button type="button" class="dv-btn" data-act="wlog">${icon('book', '#d0a878')} Bitácora</button><button type="button" class="dv-btn" data-act="title">Menú</button></div></div>`;
  }
  confirmNew() { this.overlay(HL.fallHtml(this.realSave(), fmt, { lost: Boolean(this.save.lost) })); }
  // The save with your real money (never God mode's).
  realSave() { if (this.phase !== 'failed') this.serialise(); return this.godFlag('money') && this.godOn.bank ? { ...this.save, ...this.godOn.bank } : this.save; }
  // Falling (M.fallSave): the last boss you beat, or a few waves back, with everything you had and a pact if you want one.
  fall(pactId = null) {
    const before = this.realSave(), from = before.wave, next = M.fallSave(before, pactId); if (this.godOn?.bank) delete this.godOn.bank;
    this.save = M.normaliseSave(next); this.unlock('renacer'); this.snapshot = null; this.phase = 'build'; this.applySave(); this.persist(true); this.enterGame();
    const pact = this.save.pact && M.PACTS[this.save.pact.id], c = pact ? pact.color : 0x3ff0d0;
    setTimeout(() => {
      this.flashScreen('#e8fbff', 0.9); this.addShake(0.8); this.sound.stinger?.('era'); this.letterbox(3);
      for (let i = 0; i < 7; i++) this.after(i * 0.16, () => this.ringFx(0, 0.3, 0, i % 2 ? 0xffffff : c, 2 + i * 2.4, 0.9));
      this.burst(0, 1.5, 0, c, 70, 7); this.explosionFx(0, 0, 3.4, c, 1); W.sunburst(this, 0, 0, { color: c, size: 20, secs: 1.8 }); for (const st of this.structures) if (!st.dead) st.levelFx = 0.5 + dist2d(st.x, st.z) * 0.02;
      this.cinematic({ eyebrow: pact ? `PACTO FIRMADO · ${pact.name.toUpperCase()}` : 'LA LÁZARO SE LEVANTA', title: `OLEADA ${this.save.wave + 1}`, sub: pact ? pact.curse : `De la ${from + 1} a la ${this.save.wave + 1}, con todo lo que tenías${before.lost ? ` y +${fmt(M.rescueScrap(before))} de chatarra` : ''}.`, kind: 'era', secs: 3.8, slow: 0.3 });
    }, 700);
  }
  // Starting from nothing: achievements, record, trophies and seals stay.
  newRun() {
    this.fallen = []; const s = this.save, legacy = Math.max(s.legacy || 0, s.best), keep = { achievements: s.achievements, stats: { ...s.stats, runs: s.stats.runs + 1 }, best: s.best, seen: s.seen, bread: s.bread, known: s.known, logSeen: s.logSeen, memory: s.memory, legacy, trophies: s.trophies, seals: s.seals, ...(s.gear ? { gear: s.gear } : {}), ...(s.mercs ? { mercs: s.mercs } : {}), ...(s.pets ? { pets: s.pets } : {}), ...(s.raid ? { raid: { won: s.raid.won || 0, tries: 0 } } : {}), ...(s.sealFree ? { sealFree: s.sealFree } : {}), ...(s.reforge ? { reforge: s.reforge } : {}) };
    this.save = Object.assign(M.newSave(M.mergePerks(s.perks, legacy)), keep); if (this.godOn?.bank) delete this.godOn.bank;
    this.snapshot = null; this.phase = 'build'; this.applySave(); this.persist(true); this.enterGame();
  }
  // ---------------- Trophies and pacts ----------------
  chooseTrophy() {
    if (this.phase !== 'build' || this.mission || !M.trophiesPending(this.save).length) return false;
    this.choosing = true; this.openPanel(null); this.overlay(HL.chooseHtml(this.save, POWER_CLOCKS)); return true;
  }
  endChoosing() { this.choosing = false; this.overlay(''); this.renderTools(); this.renderNext(); this.stage.focus({ preventScroll: true }); }
  powersChanged() { this.pw.refresh(); this.refreshStats(); this.renderTools(); this.renderNext(); this.updateHud(true); this.persist(); }
  pickTrophy(id) {
    const [boss, key] = id.split(':'); if (!M.takeTrophy(this.save, boss, key)) return; const d = M.powerDef(id), c = M.SETPIECES.find(x => x.id === boss)?.color || M.SOLO.color;
    this.powersChanged(); this.sound.stinger?.('victory'); this.flashScreen(`#${c.toString(16).padStart(6, '0')}`, 0.4);
    if (!this.chooseTrophy()) { this.endChoosing(); this.pw.flare(id); this.lookAt(0, 0); this.explosionFx(0, 0, 2.4, c, 2); this.burst(0, 2.4, 0, c, 50, 5); this.cinematic({ eyebrow: 'TROFEO DE JEFE', title: d.name.toUpperCase(), sub: d.text, kind: 'win hito', secs: 3 }); }
  }
  signPact(id) {
    if (this.phase !== 'build' || this.mission) { this.toast('Los pactos se firman entre oleadas.'); return; } const why = M.pactBlock(this.save); if (why || !M.signPact(this.save, id)) { this.toast(why || 'No se puede firmar ahora.'); return; }
    const p = M.PACTS[id]; this.powersChanged(); this.openPanel(null); this.sound.boss(); this.addShake(0.6); this.burst(0, 2, 0, p.color, 50, 6); for (let i = 0; i < 4; i++) this.after(i * 0.15, () => this.ringFx(0, 0.3, 0, p.color, 3 + i * 3, 0.8));
    this.cinematic({ eyebrow: `PACTO FIRMADO · HASTA LA ${this.save.pact.goal}`, title: p.name.toUpperCase(), sub: `${p.curse} ${p.boon}`, kind: 'era', secs: 4 });
  }
  breakPact() {
    if (this.phase !== 'build' || this.mission || !this.save.pact) return; if (!this.pactSure) { this.pactSure = true; setTimeout(() => { this.pactSure = false; if (this.panel === 'trofeos') this.openPanel('trofeos'); }, 4000); this.openPanel('trofeos'); return; }
    const p = M.PACTS[this.save.pact.id]; this.pactSure = false; M.breakPact(this.save); this.powersChanged(); this.toast(`Has roto «${p.name}». Podrás firmar otro al superar la oleada ${this.save.pactLock}.`); this.openPanel('trofeos');
  }
  // After each wave: the pact kept to its goal, the wrecks that dock, the trophy of a boss beaten.
  // Every robot that lives through a wave is a wave older; ranks are announced.
  ageRobots() {
    const up = [];
    for (const r of this.robots) { if (r.garrison) continue; const before = M.robotRank(r.age); r.age = (r.age || 0) + 1; const now = M.robotRank(r.age); if (now > before) { up.push([r, now]); this.robotRing(r); const st = this.robotStatsOf(r); r.hp = Math.min(st.hp, r.hp * st.hp / Math.max(1, r.maxHp)); r.maxHp = st.hp; } }
    up.slice(0, 6).forEach(([r, k], i) => this.after(1.2 + i * 0.25, () => { this.ringFx(r.pos.x, 0.2, r.pos.z, 0xffd24a, 1.6, 0.6); this.burst(r.pos.x, 1.2, r.pos.z, 0xffd24a, 14, 2.4); this.floatText(`${'★'.repeat(k)} ${M.RANK_NAMES[k].toUpperCase()}`, r.pos.x, 2.2, r.pos.z, 'shard'); }));
    if (up.length) this.after(1.4, () => this.toast(up.length === 1 ? `${this.robotLabel(up[0][0])} sube a ${M.RANK_NAMES[up[0][1]].toLowerCase()} (${'★'.repeat(up[0][1])}): +${Math.round(M.RANK_K * 100)} % de daño y vida.` : `${up.length} robots suben de rango por seguir vivos: +${Math.round(M.RANK_K * 100)} % de daño y vida por estrella.`));
  }
  petsChanged() { this.tamer.sync(); this.persist(); if (this.panel === 'corral') this.openPanel('corral'); }
  afterWave(n, best0) {
    const s = this.save; let wait = 0; this.ageRobots(); this.tamer.won(); this.trader.won(n);
    if (n % 50 === 0 && n > best0) s.reforge = (s.reforge || 0) + 1;
    const won = M.settlePact(s); if (won) { const p = M.PACTS[won.id]; wait = 3.6; this.after(2.6, () => { this.sound.stinger?.('victory'); this.flashScreen('#fff4d0', 0.5); this.burst(0, 2, 0, p.color, 70, 7); this.cinematic({ eyebrow: 'PACTO CUMPLIDO', title: p.name.toUpperCase(), sub: `${won.full ? 'Su sello ya estaba al máximo' : `Sello ${'I'.repeat(won.level)}: ${p.seal.text}, para siempre`}. +${fmt(won.pay)} de chatarra.`, kind: 'win hito', secs: 3.6 }); }); }
    if (n >= M.JUMP_FROM && n % M.JUMP_EVERY === 0 && n > best0) { const at = 2.6 + wait; wait += 4.2; this.after(at, () => this.energyJump(n)); }
    if (n + 1 === M.PARITY_WAVE && n >= best0) { const at = 2.6 + wait; wait += 5; this.after(at, () => this.parityProtocol()); }
    const docks = M.autoDocks(s); docks.forEach((id, i) => this.after(2.8 + wait + i * 4.4, () => this.autoDock(id))); wait += docks.length * 4.4;
    if (M.trophiesPending(s).length) this.after(3 + wait, () => { if (this.phase === 'build') this.chooseTrophy(); });
    if (won) this.pw.refresh();
    if (M.traderDue(s)) { this.serialise(); if (M.openTrader(s).length) this.after(3 + wait, () => this.chooseDeal()); }
  }
  // The Strange Merchant and his three deals (mercader.js). Trophies and the way back go first; he waits.
  chooseDeal() {
    if (this.phase !== 'build' || this.mission || this.raid || !this.save.trader?.offer) return false; if (this.choosing) { this.after(2, () => this.chooseDeal()); return false; }
    this.serialise(); if (!M.traderOffer(this.save).length) { M.refuseDeal(this.save); return false; } this.helmet?.exit(); this.trader.arrive(); this.choosing = true; this.openPanel(null); this.after(1.1, () => { if (this.choosing && this.phase === 'build' && this.save.trader?.offer) this.overlay(dealHtml(this)); }); return true;
  }
  pickDeal(id) {
    if (this.phase !== 'build' || !this.save.trader?.offer) return; this.serialise(); const r = id ? M.takeDeal(this.save, id) : null; if (id && !r) return; if (!r) M.refuseDeal(this.save); this.endChoosing();
    if (r) { this.trader.close(r); this.powersChanged(); this.checkAchievements(); } else { this.toast('«Volveré. Siempre vuelvo.»'); this.trader.leave(); } this.persist(true);
  }
  // A milestone beaten: the reactor drinks in the crystal of what is coming and gives more energy (M.energyJumps).
  energyJump(n) {
    if (this.phase !== 'build' || this.mission) return; const j = M.jumpSize(n), foes = M.comingFoes(n).map(id => M.ENEMIES[id].name);
    this.sound.stinger?.('victory'); this.flashScreen('#9ffff0', 0.35); this.wideT = 3; this.focusOn(0, 0, 3.4);
    for (let i = 0; i < 5; i++) this.after(0.16 * i, () => { this.ringFx(0, 0.3 + i * 0.4, 0, i % 2 ? 0xffffff : 0x3ff0d0, 2 + i * 2.6, 0.9); this.burst(0, 2.6, 0, 0x3ff0d0, 30, 6); });
    W.sunburst?.(this, 0, 0, { color: 0x3ff0d0, size: 14 }); V.flash(this.reactor, true); this.reactorFlash = 0.3;
    this.cinematic({ eyebrow: 'SALTO DE ENERGÍA', title: `+${j} DE ENERGÍA`, sub: foes.length ? `El reactor se prepara para lo que viene: ${foes.slice(0, 5).join(', ')}${foes.length > 5 ? '…' : ''}.` : 'El reactor absorbe el cristal del hito.', kind: 'win hito', secs: 4 });
    this.updateHud(true); this.renderTools();
  }
  // Wave 400: every turret costs 1 of energy from now on, and the lab opens Armonía.
  parityProtocol() {
    if (this.phase !== 'build' || this.mission) return; this.sound.stinger?.('victory'); this.flashScreen('#ffe7a0', 0.45); this.wideT = 4.5; this.letterbox(4.2);
    for (const st of this.structures) if (!st.dead && M.STRUCTURES[st.type].power > 1) { this.after(Math.random() * 1.6, () => { this.ringFx(st.x, 0.2, st.z, 0xffe066, 1.4, 0.6); this.burst(st.x, 1.1, st.z, 0xffe066, 6, 2); }); }
    this.cinematic({ eyebrow: 'PROTOCOLO ECLIPSE', title: 'TODAS LAS TORRETAS: 1 DE ENERGÍA', sub: 'La red de la estación se rehace para lo que viene. En el laboratorio se abre Armonía: iguala por arriba el daño de todas tus torretas.', kind: 'era', secs: 5.2 });
    this.after(5.4, () => this.toast(`Energía libre: ${this.powerFree()}. Llena la estación de torretas e investiga Armonía en el laboratorio.`)); this.updateHud(true); this.renderTools();
  }
  // A wreck docks by itself: the siren, its shadow coming out of the dark and the blow that shakes the station.
  autoDock(id) {
    const s = this.save, mod = M.MODULES[id]; if (this.phase !== 'build' || this.mission || s.modules[id]) return; this.serialise(); s.modules[id] = 1; s.machines[id] = 1; const a = M.AREAS[mod.areas[2]], x = (a.x0 + a.x1) / 2, z = (a.z0 + a.z1) / 2, hex = `#${mod.color.toString(16).padStart(6, '0')}`;
    this.sound.alarm(); this.vignette('255,90,60', 0.8); this.wideT = 5; this.focusOn(x * 0.8, z * 0.8, 4.6); this.letterbox(4.4); this.addMachine(id, mod.machine); this.buildStation(id); this.dockAnim.from.multiplyScalar(2.4); this.dockAnim.slow = 2.6; for (const aid of this.dockAnim.ids) this.areaGroups[aid].position.copy(this.dockAnim.from);
    this.after(2.5, () => { this.addShake(1.6); this.sound.boom(); const c = M.AREAS[mod.areas[0]], cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2; W.shockwave(this, cx, cz, { color: mod.color, radius: 14, secs: 1.2 }); W.sunburst(this, cx, cz, { color: mod.color, size: 18 }); this.explosionFx(cx, cz, 4, 0xffb060, 0.6); this.debris(cx, 0.6, cz, 0x6d7d91, 50, 9); this.flashScreen(hex, 0.4); });
    this.cinematic({ eyebrow: 'SE HA ENGANCHADO A LA ESTACIÓN', title: mod.name.toUpperCase(), sub: mod.text, kind: 'era', secs: 5 }); this.note(`${mod.name} acoplado`, ''); this.powersChanged(); this.after(5, () => this.toast(`${mod.name}: tres brechas nuevas que defender. Mejóralo desde la Estación (M).`));
  }
  // ---------------- The planet, the mercenaries and the gear ----------------
  raidGo() {
    if (this.phase !== 'build' || this.mission || this.choosing || this.raid) return; const st = M.raidState(this.save); if (!st.open) return; if (this.save.lost) { this.gameOver(); return; }
    if (!this.raidSure) { this.raidSure = true; this.openPanel('planeta'); setTimeout(() => { this.raidSure = false; if (this.panel === 'planeta' && !this.raid) this.openPanel('planeta'); }, 6000); return; }
    this.raidSure = false; this.setTool(null); this.cancelMove(); this.selected = null; this.openPanel(null); M.raidStart(this.save); this.persist(true); this.hideMid(); new Raid(this, st).start();
  }
  // The armoury (armeria.js): look at a part on the model, buy it, put it on. Only between waves.
  rifleLook(arg) { if (!arg) { this.rifleView = null; this.openPanel('equipo'); return; } const [slot, id] = arg.split(':'); if (!M.RIFLE_PARTS[slot]?.[id]) return; const on = M.rifleBuild(this.save); this.rifleView = on[slot] === id ? null : { slot, id }; this.openPanel('equipo'); }
  rifleWear(arg) {
    const [slot, id] = arg.split(':'); if (this.phase === 'wave' || !M.partOwned(this.save, slot, id)) return; const r = this.save.rifle ||= { on: {}, own: [] }; r.on = { ...r.on, [slot]: id };
    this.rifleView = null; this.sound.build(); this.helmet?.dressGun?.(); this.persist(); this.openPanel('equipo'); this.toast(`${M.RIFLE_PARTS[slot][id].name}: puesto en tu rifle.`);
  }
  rifleBuy(arg) {
    const [slot, id] = arg.split(':'), s = this.save; if (this.phase === 'wave' || !M.RIFLE_PARTS[slot]?.[id] || !M.partOpen(s, slot, id) || M.partOwned(s, slot, id)) return; const c = M.partCost(s, slot, id); if (s.scrap < c) { this.toast('Te falta chatarra.'); return; }
    s.scrap -= c; const r = s.rifle ||= { on: {}, own: [] }; r.own = [...new Set([...(r.own || []), `${slot}:${id}`])]; this.updateHud(true); this.rifleWear(arg); this.burst(this.player.pos.x, 1.2, this.player.pos.z, 0x63fff4, 18, 3);
  }
  gearUp(id) {
    const s = this.save, l = M.gearLevel(s, id), cost = M.gearCost(l, M.waveIncome(s.wave + 1, s)); if (!M.GEAR[id] || !M.isOpen(s, id) || l >= M.GEAR_MAX || !this.abilityReady(id)) return; if (s.scrap < cost) { this.toast('Te falta chatarra.'); return; }
    s.scrap -= cost; (s.gear ||= {})[id] = { ...s.gear[id], l: l + 1 }; this.sound.build(); if (l + 1 === M.GEAR_FORK) this.toast(`${M.ABILITIES[id].name}: ya puedes elegir una de sus dos formas.`); this.renderAbilities(); this.updateHud(true); this.persist(); this.openPanel('equipo');
  }
  mercUp(id) {
    const s = this.save, m = M.mercList(s).find(x => x.id === id); if (!m || m.l >= M.MERC_MAX) return; const cost = M.mercCost(m.l, M.waveIncome(s.wave + 1, s)); if (s.scrap < cost) { this.toast('Te falta chatarra.'); return; }
    s.scrap -= cost; s.mercs[id] = { ...s.mercs[id], l: m.l + 1 }; this.mercs.sync(); const u = this.mercs.units.find(x => x.id === id); if (u) { this.ringFx(u.pos.x, 0.2, u.pos.z, u.def.color, 2.4, 0.6); this.burst(u.pos.x, 1, u.pos.z, u.def.color, 24, 4); } this.sound.build(); this.updateHud(true); this.persist(); this.openPanel('planeta');
  }
  enterGame() {
    if (this.newVer) { this.updateGame(); return; }
    if (!this.mission && !this.save.jv && M.energyJumps(this.save.best || 0) > 0) { this.save.jv = 1; const j = M.energyJumps(this.save.best || 0); setTimeout(() => this.toast(`Saltos de energía: por los hitos que ya venciste, tu reactor da +${j} de energía. Cada hito nuevo (cada 50 oleadas) trae otro salto.`), 3500); }
    this.loadRaids();
    this.overlay(''); this.phase = 'build'; this.paused = false; this.stage.focus({ preventScroll: true });
    this.sound.start(); this.sound.setTension(0);
    this.renderTools(); this.renderAbilities(); this.renderNext(); this.updateHud(true); this.choosing = false;
    if (this.save.back?.pick) setTimeout(() => this.chooseBack(), 900); else if (M.trophiesPending(this.save).length) setTimeout(() => this.chooseTrophy(), 900); else if (this.save.trader?.offer) setTimeout(() => this.chooseDeal(), 900); else if (this.save.sealFree) setTimeout(() => this.toast(`Tienes ${this.save.sealFree} sello${this.save.sealFree > 1 ? 's' : ''} gratis por elegir en el panel Trofeos.`), 2500);
    if (this.save.wave === 0 && this.save.structures.length === 0) {
      this.whisper(M.WHISPERS.first);
      setTimeout(() => !this.helmet?.on && this.toast(this.touch ? 'Toca una torreta abajo y luego el suelo del hangar para construirla.' : 'Pulsa 1 y haz clic en el hangar para poner tu primera torreta. Tú disparas solo a lo que se acerque.'), 2500);
    }
  }
  togglePause(force) {
    if (!['build', 'wave'].includes(this.phase)) return;
    this.helmet.exit();
    this.paused = force ?? !this.paused;
    if (this.paused) {
      const vol = (id, v) => `<input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-vol="${id}">`;
      this.overlay(`<div class="dv-card"><h2>Pausa</h2><div class="dv-actions"><button type="button" class="dv-btn primary" data-act="resume">Seguir</button>
        <button type="button" class="dv-btn" data-act="fullscreen">Pantalla completa</button><button type="button" class="dv-btn" data-act="title">Menú principal</button></div>
        <div class="dv-settings"><label>Música ${vol('music', this.sound.music)}</label><label>Efectos ${vol('sfx', this.sound.sfx)}</label>
        <label>Cámara automática ${[['siempre', 'Siempre'], ['importante', 'Solo lo importante'], ['nunca', 'Nunca']].map(([id, t]) => `<button type="button" class="dv-chip wide ${this.camMode === id ? 'on' : ''}" data-act="cam" data-arg="${id}">${t}</button>`).join('')}</label>
        <label>Imagen ${[[1, 'Nítida'], [2, 'Retro'], [3, 'Muy retro']].map(([n, t]) => `<button type="button" class="dv-chip wide ${this.px === n ? 'on' : ''}" data-act="pixel" data-arg="${n}">${t}</button>`).join('')}</label>
        <label>Fluidez <button type="button" class="dv-chip wide" data-act="nucleo" title="Menos tirones: reparte la energía de tu ordenador">${icon('bolt')} Núcleo gráfico · ${this.nucleo.auto ? 'automático' : PRESETS[this.nucleo.presetNow()]?.name || 'a mano'}</button></label>
        <label>Canción <button type="button" class="dv-chip wide" data-act="song" title="Poner otra canción">♪ ${esc(this.sound.songName())} · otra ⏭</button></label>
        <label>Destellos ${[['strong', 'Fuertes'], ['soft', 'Suaves']].map(([k, t]) => `<button type="button" class="dv-chip wide ${(W.strongFlashes() ? 'strong' : 'soft') === k ? 'on' : ''}" data-act="flashes" data-arg="${k}">${t}</button>`).join('')}</label></div>
        ${this.touch ? '' : `<ul class="dv-controls">${CONTROLS.map(([k, t]) => `<li><kbd>${k}</kbd>${t}</li>`).join('')}</ul>`}
        <p class="dv-meta">${this.phase === 'wave' ? 'Si sales a mitad de oleada, la repetirás desde el principio.' : 'La partida se guarda sola en tu cuenta.'}</p></div>`);
    } else { this.overlay(''); this.last = performance.now(); }
  }

  // ---------------- Station ----------------
  buildStation(dockId) {
    if (this.station) { this.scene.remove(this.station); this.station.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
    for (const l of this.labels) l.el.remove();
    this.labels = [];
    const keepHatch = new Map([...this.hatches].map(([id, h]) => [id, { hp: h.hp, lvl: h.lvl, broken: h.broken }]));
    this.hatches.clear(); this.holes.clear();
    this.station = new THREE.Group(); this.station.userData.parted = true; this.scene.add(this.station);
    const s = this.save, areas = M.builtAreas(s); this.floor = M.floorTiles(areas); this.decor = M.decorTiles(areas); for (const k of this.frost?.keys() || []) this.decor.set(k, { area: 'frost' }); this.areaGroups = {}; this.areaBase = {}; this.tileInst = new Map(); this.tileProps = new Map(); // what each tile is made of (grand.js takes tiles away)
    const prop = (x, z, o) => { const k = M.tileKey(x, z); if (!this.tileProps.has(k)) this.tileProps.set(k, []); this.tileProps.get(k).push(o); };
    const hatchKeys = new Map(); for (const h of M.activeHatches(s)) for (const [x, z] of h.tiles) hatchKeys.set(M.tileKey(x, z), h);
    const holeEdges = new Set(s.holes.map(([x, z, nx, nz]) => `${x},${z},${nx},${nz}`));
    const d = this.dummy, c = this.tmpColor, trim = new THREE.Color(); this.wallIndex = new Map(); this.hull = [];
    const floorMats = Object.fromEntries(['plate', 'grate', 'hazard'].map(k => [k, new THREE.MeshLambertMaterial({ color: 0xffffff, map: V.floorTexture(k) })]));
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xffffff }), trimMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const id of areas) {
      const a = M.AREAS[id], g = new THREE.Group(); this.station.add(g); this.areaGroups[id] = g;
      const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, W = a.x1 - a.x0 + 1, D = a.z1 - a.z0 + 1;
      const base = this.areaBase[id] = { boxes: [V.box(g, W + 0.5, 0.7, D + 0.5, cx, -0.42, cz, 0x151a24), V.box(g, W + 0.9, 0.18, D + 0.9, cx, -0.86, cz, 0x0c1018)] }; for (const b of base.boxes) b.castShadow = false;
      // Floor, three looks: plates, grates (corridors) and hazard stripes on the edges of wide zones.
      const buckets = { plate: [], grate: [], hazard: [] };
      for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) {
        const edge = a.wide && (x === a.x0 || x === a.x1 || z === a.z0 || z === a.z1);
        buckets[a.grate ? 'grate' : edge ? 'hazard' : 'plate'].push([x, z]);
      }
      for (const [kind, tiles] of Object.entries(buckets)) {
        if (!tiles.length) continue;
        const fl = new THREE.InstancedMesh(V.BOX, floorMats[kind], tiles.length); fl.receiveShadow = true;
        tiles.forEach(([x, z], i) => {
          d.position.set(x, -0.06, z); d.scale.set(1, 0.12, 1); d.rotation.set(0, kind === 'hazard' ? (x === a.x0 ? -Math.PI / 2 : x === a.x1 ? Math.PI / 2 : z === a.z0 ? Math.PI : 0) : 0, 0); d.updateMatrix(); fl.setMatrixAt(i, d.matrix); this.tileInst.set(M.tileKey(x, z), { im: fl, i, m: d.matrix.clone() });
          const h = ((x * 73856093) ^ (z * 19349663)) >>> 0, ring = id === 'core' && Math.max(Math.abs(x), Math.abs(z)) === 2;
          const rim = x===a.x0 || x===a.x1 || z===a.z0 || z===a.z1;
          c.set(a.tint).multiplyScalar(ring ? 1.35 : rim ? 0.76 : 0.92 + (h % 5) * 0.05);
          if (a.grate || (rim && kind!=='hazard')) c.lerp(trim.set(a.trim),a.grate?0.048:0.018); fl.setColorAt(i, c);
        });
        d.rotation.set(0, 0, 0); fl.userData.join = true; g.add(fl);
      }
      // Thin walls on every edge that faces the outside (hatches leave a gap for their door).
      const walls = [];
      for (let x = a.x0; x <= a.x1; x++) for (let z = a.z0; z <= a.z1; z++) for (const [dx, dz] of DIRS) {
        const ox = x + dx, oz = z + dz, k = M.tileKey(ox, oz);
        if (this.floor.has(k) || hatchKeys.has(k)) continue;
        walls.push([x, z, dx, dz, ox, oz]);
      }
      if (walls.length) {
        const wb = new THREE.InstancedMesh(V.BOX, wallMat, walls.length), wt = new THREE.InstancedMesh(V.BOX, trimMat, walls.length), wp = new THREE.InstancedMesh(V.BOX, wallMat, walls.length);
        wb.castShadow = wb.receiveShadow = true; wp.castShadow = true;
        walls.forEach(([x, z, dx, dz, ox, oz], i) => {
          const gone = holeEdges.has(`${ox},${oz},${dx},${dz}`), along = dx !== 0 ? 'z' : 'x', mx = x + dx * 0.5, mz = z + dz * 0.5;
          d.position.set(mx + dx * 0.08, gone ? -50 : 0.6, mz + dz * 0.08); d.scale.set(along === 'x' ? 1.02 : 0.16, gone ? 0 : 1.2, along === 'x' ? 0.16 : 1.02); d.updateMatrix(); wb.setMatrixAt(i, d.matrix);
          wb.setColorAt(i, c.set(a.tint).multiplyScalar(1.45));
          d.position.set(mx + dx * 0.02, gone ? -50 : 1.0, mz + dz * 0.02); d.scale.set(along === 'x' ? 1.0 : 0.04, gone ? 0 : 0.06, along === 'x' ? 0.04 : 1.0); d.updateMatrix(); wt.setMatrixAt(i, d.matrix);
          wt.setColorAt(i, c.set((x + z) % 3 === 0 ? a.trim : 0x1c2230));
          d.position.set(mx + dx * 0.08 + (along === 'x' ? 0.5 : 0), gone ? -50 : 0.62, mz + dz * 0.08 + (along === 'x' ? 0 : 0.5)); d.scale.set(0.22, gone ? 0 : 1.26, 0.22); d.updateMatrix(); wp.setMatrixAt(i, d.matrix);
          wp.setColorAt(i, c.set(0x1c2230));
          this.wallIndex.set(`${ox},${oz},${dx},${dz}`, { wb, wt, wp, i });
          // Drills only bore where there is open space outside (so they never seem to walk through the base) and free floor inside.
          if (a.wide && !this.floor.has(M.tileKey(ox + dx, oz + dz)) && this.clearRay(ox, oz, dx, dz) >= 12 && !this.decor.has(M.tileKey(ox, oz)) && !this.decor.has(M.tileKey(ox - dx, oz - dz)) && this.floor.has(M.tileKey(ox - dx, oz - dz))
            && ![...hatchKeys.values()].some(h => h.tiles.some(([hx, hz]) => Math.abs(hx - ox) + Math.abs(hz - oz) <= 2))) this.hull.push({ x: ox, z: oz, nx: dx, nz: dz });
          if (!gone && (x * 3 + z * 7) % 5 === 0) { const det = V.wallDetail(id === 'conduit' ? 'pipe' : (x + z) % 2 ? 'vent' : 'light', a.trim); det.position.set(mx - dx * 0.02, 0, mz - dz * 0.02); det.rotation.y = dx !== 0 ? Math.PI / 2 : 0; g.add(det); prop(x, z, det); }
        });
        for (const w of [wb, wt, wp]) w.userData.join = true; g.add(wb, wt, wp);
      }
      // Scenery: multi-tile pieces are built once over their footprint.
      const bigs = {};
      for (const [x, z, kind] of M.DECOR[id] || []) {
        if (['shuttle', 'rig', 'conveyor'].includes(kind)) { const b = bigs[kind] || (bigs[kind] = { x0: x, x1: x, z0: z, z1: z }); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); continue; }
        const m = V.decor(kind); m.position.set(x, 0, z); m.rotation.y = ((x * 13 + z * 7) % 4) * Math.PI / 2; g.add(m); prop(x, z, m);
      }
      for (const [kind, b] of Object.entries(bigs)) { const m = V.decor(kind, b.x1 - b.x0 + 1, b.z1 - b.z0 + 1); m.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2); g.add(m); for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) prop(x, z, m); }
      if (a.wide) { const pool = V.lightPool(a.trim, Math.min(W, D) * 0.45, 0.12); pool.position.set(cx, 0.015, cz); g.add(pool); base.pool = pool; }
    }
    for (const h of M.activeHatches(s)) {
      const [x0, z0] = h.tiles[0], [x1, z1] = h.tiles[h.tiles.length - 1], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const mesh = V.hatch(h.tiles.length, h.nx); mesh.position.set(cx - h.nx * 0.42, 0, cz - h.nz * 0.42); this.areaGroups[h.area].add(mesh);
      const kept = keepHatch.get(h.id), saved = s.hatches[h.id] || { lvl: this.mission ? Math.min(M.hatchMax(this.save), 1 + Math.floor(this.mission.n / 12)) : 1, hp: 1 }, lvl = kept?.lvl || saved.lvl || 1, maxHp = M.hatchHp(lvl, s.research, s.perks, s);
      const hp = kept ? kept.hp : maxHp * (saved.hp ?? 1);
      this.hatches.set(h.id, { def: h, mesh, lvl, maxHp, hp, broken: kept ? kept.broken : hp <= 0, cx, cz, flashT: 0, warn: false });
      const hazard = V.lightPool(0xff4a4a, 1.4 + h.tiles.length * 0.3, 0.18); hazard.position.set(cx - h.nx * 1.3, 0.016, cz - h.nz * 1.3); this.areaGroups[h.area].add(hazard);
    }
    this.passKeys = new Set([...hatchKeys.keys()]);
    GR.applyEaten(this);
    for (const [x, z, nx, nz] of s.holes) this.addHole(x, z, nx, nz, false);
    this.rubble = new Map(); this.rubbleKeys = new Set();
    if (!this.mission) for (const id of s.rubble || []) this.addRubble(id, false);
    this.stationSig = this.stationSignature();
    this.holos = [];
    for (const [id, mod] of Object.entries(M.MODULES)) {
      if (M.moduleLevel(s, id) || this.mission || !M.moduleVisible(s, id)) continue;
      const state = M.moduleState(s, id), color = state === 'available' ? 0x55f0ff : 0x55607a;
      for (const aid of mod.areas) {
        const a = M.AREAS[aid], w = a.x1 - a.x0 + 1, dd = a.z1 - a.z0 + 1, g = new THREE.Group();
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.06, depthWrite: false }));
        plane.rotation.x = -Math.PI / 2; g.add(plane);
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.6, dd)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 }));
        edges.position.y = 0.3; g.add(edges); g.position.set((a.x0 + a.x1) / 2, -0.02, (a.z0 + a.z1) / 2); this.station.add(g);
        this.holos.push({ id, plane, edges, state });
      }
      const a = M.AREAS[mod.areas[1]];
      const label = state === 'available' ? `${mod.name.toUpperCase()}<span>${cost(M.dockCost(id, this.save))}</span><small>${this.touch ? 'Toca' : 'Clic'} para acoplar</small>` : `${mod.name.toUpperCase()}<small>Tras la oleada ${mod.unlock}</small>`;
      this.addLabel(`<span class="dv-holo ${state}">${label}</span>`, new THREE.Vector3((a.x0 + a.x1) / 2, 0.8, (a.z0 + a.z1) / 2));
    }
    // Where the Tragamundos will grab this wave, marked while you prepare.
    if (!this.mission && M.isEaterWave(s.wave + 1)) { const at = M.eaterSide(s.wave + 1, s); if (at) this.addLabel('<span class="dv-holo available" style="--c:#ff5a2a;color:#ffb090;border-color:#ff5a2a">SE AGARRARÁ AQUÍ<small>El Tragamundos, en esta oleada</small></span>', new THREE.Vector3(at.x, 1.4, at.z - 1)); }
    for (const m of this.machines) m.mesh.visible = true;
    if (!this.mission && s.wave + 1 > M.MANDO_WAVE) this.addLabel(`<span class="dv-holo available mando">PUESTO DE MANDO<small>${this.touch ? 'Toca' : 'Clic'} o tecla U</small></span>`, new THREE.Vector3(MANDO_TILE[0], 1.5, MANDO_TILE[1]));
    if (dockId) {
      const a = M.AREAS[M.MODULES[dockId].areas[1]], cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, len = dist2d(cx, cz) || 1;
      this.dockAnim = { ids: M.MODULES[dockId].areas, mod: dockId, t: 0, from: new THREE.Vector3((cx / len) * 12, -3, (cz / len) * 12) };
      for (const aid of this.dockAnim.ids) this.areaGroups[aid].position.copy(this.dockAnim.from);
      const m = this.machines.find(m => m.id === dockId); if (m) m.mesh.visible = false;
    }
    this.fieldsDirty = true;
  }
  setWall(key, visible) {
    const w = this.wallIndex.get(key); if (!w || Boolean(w.hidden) === !visible) return; w.hidden = !visible;
    for (const im of [w.wb, w.wt, w.wp]) { const mtx = new THREE.Matrix4(); im.getMatrixAt(w.i, mtx); const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); mtx.decompose(p, q, sc);
      if (!visible) { w.saved = w.saved || {}; w.saved[im.uuid] = mtx.clone(); this.dummy.position.set(0, -50, 0); this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); im.setMatrixAt(w.i, this.dummy.matrix); }
      else if (w.saved?.[im.uuid]) im.setMatrixAt(w.i, w.saved[im.uuid]);
      im.instanceMatrix.needsUpdate = true; }
  }
  addHole(x, z, nx, nz, fresh) {
    const key = `${x},${z},${nx},${nz}`;
    this.setWall(key, false);
    const mesh = V.hole(); mesh.position.set(x - nx * 0.5, 0, z - nz * 0.5); this.station.add(mesh);
    this.holes.set(key, { x, z, nx, nz, mesh });
    this.passKeys.add(M.tileKey(x, z));
    if (fresh) this.note('Un perforador abre un agujero en el casco', 'warn');
    if (fresh) { this.save.holes = [...this.holes.values()].map(h => [h.x, h.z, h.nx, h.nz]); this.burst(x, 0.6, z, 0xff7a2a, 40, 4); this.shake = 0.5; this.sound.boom(); this.whisper('VERA: Han perforado el casco. Ese agujero se queda abierto hasta que lo soldes.'); }
  }
  addRubble(id, fresh) {
    if (this.rubble.has(id)) return;
    const tiles = M.rubbleTiles(id), g = new THREE.Group();
    for (const [x, z] of tiles) for (let i = 0; i < 4; i++) { const m = V.box(g, 0.3 + Math.random() * 0.35, 0.2 + Math.random() * 0.5, 0.3 + Math.random() * 0.35, x + (Math.random() - 0.5) * 0.6, 0.15, z + (Math.random() - 0.5) * 0.6, i % 3 ? 0x4a3a34 : 0xff6a2a, i % 3 ? 0 : 0xb03000); m.rotation.set(Math.random(), Math.random() * 3, Math.random()); }
    const cx = tiles.reduce((t, a) => t + a[0], 0) / tiles.length, cz = tiles.reduce((t, a) => t + a[1], 0) / tiles.length;
    this.station.add(g); const r = { id, tiles, keys: new Set(tiles.map(([x, z]) => M.tileKey(x, z))), mesh: g, x: cx, z: cz };
    this.rubble.set(id, r); for (const k of r.keys) this.rubbleKeys.add(k);
    if (!this.save.rubble.includes(id)) this.save.rubble.push(id);
    if (fresh) {
      // What stood there is crushed, not gone: it stays broken under the rubble until you clear it and repair it.
      for (const st of this.structures) if (!st.dead && r.keys.has(M.tileKey(st.x, st.z))) { st.build = 0; this.killStructure(st); }
      const p = this.player; if (!p.dead && dist2d(p.pos.x - cx, p.pos.z - cz) < 3) this.hurtPlayer(this.playerMax() * 0.4);
      for (const rb of this.robots) if (r.keys.has(M.tileKey(Math.round(rb.pos.x), Math.round(rb.pos.z)))) { rb.pos.x += M.CORRIDORS[id] === 'x' ? 1 : 0; rb.pos.z += M.CORRIDORS[id] === 'z' ? 1 : 0; }
      if (r.keys.has(M.tileKey(Math.round(p.pos.x), Math.round(p.pos.z)))) { p.pos.x += M.CORRIDORS[id] === 'x' ? 1.2 : 0; p.pos.z += M.CORRIDORS[id] === 'z' ? 1.2 : 0; }
    }
    this.fieldsDirty = true;
  }
  clearRubble(id) {
    const r = this.rubble.get(id); if (!r) return;
    this.station.remove(r.mesh); this.rubble.delete(id); for (const k of r.keys) this.rubbleKeys.delete(k);
    this.save.rubble = this.save.rubble.filter(x => x !== id); this.save.stats.rubble++; this.checkAchievements(); this.burst(r.x, 0.5, r.z, 0x8796a8, 24, 3); this.fieldsDirty = true;
    this.toast(`${this.zoneName(id)}: despejado.`);
  }
  // A meteor falls on a corridor: a warning ring, the rock coming down, a big impact and a line of rubble.
  meteorStrike(id) {
    this.note(`Meteorito sobre ${this.zoneName(id)}`, 'warn');
    const tiles = M.rubbleTiles(id), cx = tiles.reduce((t, a) => t + a[0], 0) / tiles.length, cz = tiles.reduce((t, a) => t + a[1], 0) / tiles.length;
    this.ringFx(cx, 0.1, cz, 0xff5a2a, 3, 1.4); this.whisper(`VERA: ¡Algo viene del cielo hacia el ${this.zoneName(id).toLowerCase()}!`); this.sound.alarm();
    const rock = new THREE.Group(); V.box(rock, 1.2, 1.2, 1.2, 0, 0, 0, 0x3a2a24, 0xff4a00); rock.position.set(cx + 14, 30, cz - 14); this.scene.add(rock);
    (this.falling ||= []).push({ mesh: rock, t: 0, dur: 1.4, from: rock.position.clone(), to: new THREE.Vector3(cx, 0.5, cz), done: () => {
      this.scene.remove(rock); this.explosionFx(cx, cz, 3.2, 0xff6a2a, 0.5); this.flashScreen('#ffb070', 0.5); this.punch(0.3); this.debris(cx, 1, cz, 0x4a3a34, 30, 7);
      this.addRubble(id, true); this.toast(`Meteorito: el ${this.zoneName(id).toLowerCase()} está cortado. Despeja los escombros o usa portales.`); this.renderNext();
    } });
  }
  updateFalling(dt) {
    if (!this.falling?.length) return;
    for (const f of [...this.falling]) { f.t += dt; const k = Math.min(1, f.t / f.dur); f.mesh.position.lerpVectors(f.from, f.to, k * k); f.mesh.rotation.x += dt * 6; f.mesh.rotation.z += dt * 4; if (Math.random() < 0.6) this.burst(f.mesh.position.x, f.mesh.position.y, f.mesh.position.z, 0xff8a3a, 2, 1.5); if (k >= 1) { this.falling = this.falling.filter(x => x !== f); f.done(); } }
  }
  // Portals work in pairs, in the order they were built (1st with 2nd, 3rd with 4th...).
  portalPairs() {
    const list = this.structures.filter(s => s.type === 'portal' && !s.dead), map = new Map();
    for (let i = 0; i + 1 < list.length; i += 2) { map.set(M.tileKey(list[i].x, list[i].z), list[i + 1]); map.set(M.tileKey(list[i + 1].x, list[i + 1].z), list[i]); }
    return map;
  }
  // Called for the player, robots and marines: stepping on a portal sends you to its pair (once; step off to use it again).
  usePortal(who, pos) {
    const pairs = this.portals; if (!pairs?.size) { who.portalLock = null; return false; }
    const k = M.tileKey(Math.round(pos.x), Math.round(pos.z)), to = pairs.get(k);
    if (!to) { who.portalLock = null; return false; }
    if (who.portalLock === k) return false;
    this.burst(pos.x, 0.8, pos.z, 0xc98bff, 10, 2); pos.x = to.x; pos.z = to.z; who.portalLock = M.tileKey(to.x, to.z); this.burst(to.x, 0.8, to.z, 0xc98bff, 14, 2.5);
    if (who === this.player) this.sound.blip(660, 0.2, 0.05, 'sine', 2);
    return true;
  }
  // How many tiles of empty space there are straight out from a wall tile (1 tile either side too).
  clearRay(x, z, nx, nz, max = 18) {
    for (let d = 1; d <= max; d++) for (let w = -1; w <= 1; w++) if (this.floor.has(M.tileKey(x + nx * d + nz * w, z + nz * d + nx * w))) return d - 1;
    return max;
  }
  approachFrom(e, side = 0) {
    const en = e.entry, L = clamp(this.clearRay(en.x, en.z, en.nx, en.nz), 3, 18), sd = Math.min(Math.abs(side), L / 6) * Math.sign(side);
    e.pos.set(en.x + en.nx * L + (en.nz ? sd : 0), 0, en.z + en.nz * L + (en.nx ? sd : 0));
    e.goal = new THREE.Vector3(en.x + en.nx * 0.9, 0, en.z + en.nz * 0.9); e.state = 'approach'; e.through = false;
  }
  // Send an enemy that was heading for a hole (now welded) to a hatch instead.
  reroute(e) {
    const open = [...this.hatches.values()], h = open.filter(x => x.warn)[Math.floor(Math.random() * open.filter(x => x.warn).length)] || open[Math.floor(Math.random() * open.length)];
    if (!h) return;
    const [tx, tz] = h.def.tiles[Math.floor(Math.random() * h.def.tiles.length)];
    e.entry = { x: tx, z: tz, nx: h.def.nx, nz: h.def.nz }; e.hatch = h; this.approachFrom(e, (Math.random() - 0.5) * 4);
    e.mesh.position.copy(e.pos);
  }
  weldHole(h) {
    const key = `${h.x},${h.z},${h.nx},${h.nz}`;
    if (!this.eatenWalls?.has(key)) this.setWall(key, true); this.station.remove(h.mesh); this.holes.delete(key); this.passKeys.delete(M.tileKey(h.x, h.z));
    for (const e of this.enemies) if (e.entry && e.entry.x === h.x && e.entry.z === h.z && e.entry.nx === h.nx && e.entry.nz === h.nz && (e.state === 'approach' || (e.state === 'entering' && !e.through)) && !(e.hull && e.state === 'approach')) this.reroute(e);
    this.save.stats.welded++; this.checkAchievements();
  }
  addLabel(html, pos) { const el = document.createElement('div'); el.className = 'dv-label'; el.innerHTML = html; this.worldLayer.append(el); this.labels.push({ el, pos }); }
  addMachine(id, [x, z], hpFrac = 1) {
    const mesh = V.bake(V.machine(id)); mesh.position.set(x, 0, z); this.scene.add(mesh);
    const max = M.machineHp(this.save.wave + 1), m = { id, x, z, hp: max * hpFrac, maxHp: max, mesh, dead: hpFrac <= 0, flashT: 0, facility: Boolean(M.FACILITIES[id]) };
    if (m.dead) mesh.rotation.z = 0.2;
    this.machines.push(m); this.showGarden();
  }
  pieceMesh(type, lvl, fu = 0, dir = 0) { const mesh = V.bake(V.structure(type, lvl, fu)); V.setLevel(mesh, lvl); mesh.userData.cull = (REACH[type] || 2.5) * (1 + (fu || 0) * 0.4); mesh.userData.still = type === 'wall'; mesh.rotation.y = dir * Math.PI / 2; return mesh; }
  // The same piece with another body (fused, split, turned).
  refit(s, hpFrac = s.hp / s.maxHp) { this.scene.remove(s.mesh); const st = M.structureStats(s.type, s.lvl, this.save.research, this.save, s.fu); s.maxHp = st.hp; s.hp = st.hp * hpFrac; s.stc = null; s.mesh = this.pieceMesh(s.type, s.lvl, s.fu, s.dir); s.mesh.position.set(s.x, 0, s.z); this.scene.add(s.mesh); this.boostSig = null; }
  addStructure(type, x, z, lvl = 1, hpFrac = 1, instant = false, opt = {}) {
    const fu = opt.fu || 0, flat = M.STRUCTURES[type].flat, dir = opt.d ?? (type === 'belt' ? PZ.aimBelt(this, x, z) : 0), st = M.structureStats(type, lvl, this.save.research, this.save, fu), mesh = this.pieceMesh(type, lvl, fu, flat ? dir : 0); mesh.position.set(x, 0, z); this.scene.add(mesh);
    const s = Object.assign(new Piece(), { type, x, z, lvl, fu, dir, maxHp: st.hp, hp: st.hp * hpFrac, mesh, cool: Math.random() * 0.5 });
    this.structures.push(s);
    if (hpFrac <= 0) this.killStructure(s, true);
    else if (!instant) this.startBuild(s, type === 'wall' ? 1 : M.BUILD_TIME);
    return s;
  }
  addLamp(x, z) {
    const mesh = V.bake(V.structure('lamp')); mesh.userData.cull = 2; mesh.userData.still = true; mesh.position.set(x, 0, z); this.scene.add(mesh);
    const range = M.structureStats('lamp', 1, this.save.research).range, pool = V.lightPool(0xfff1c0, range, 0.32, true); pool.userData.cull = range + 1; pool.userData.still = true; pool.position.set(x, 0.02, z); this.scene.add(pool);
    const l = { x, z, mesh, pool, range }; this.lamps.push(l); return l;
  }
  addMine(x, z) { const mesh = V.bake(V.structure('mine')); mesh.userData.cull = 2; mesh.userData.still = true; mesh.position.set(x, 0, z); this.scene.add(mesh); const m = { x, z, mesh }; this.mines.push(m); return m; }
  startBuild(s, secs) {
    if (this.godFlag('instabuild')) secs = 0.05;
    s.build = secs; s.buildMax = secs;
    if (!s.scaf) { s.scaf = V.scaffold(); this.scene.add(s.scaf); }
    s.scaf.position.set(s.x, 0, s.z);
  }
  addRobot(type, at, mode = 'follow', hpFrac = 1, extra = {}) {
    const lvl = extra.lvl || 1, spec = extra.spec || null, st = M.robotStats(type, this.save.research, this.save, lvl, spec), mesh = V.robot(type);
    const r = Object.assign(new Bot(), { type, lvl, spec, zone: extra.zone || null, pos: at.clone(), post: { x: at.x, z: at.z }, mode: mode === 'patrol' && !extra.zone ? 'follow' : mode, hp: st.hp * hpFrac, maxHp: st.hp, mesh, cool: 0, seed: Math.random(), off: 0, flashT: 0,
      moving: false, working: false, attacking: false, muzzleT: 0, repair: null, dir: new THREE.Vector3(0, 0, 1), selected: false, wp: null, wpT: 0, stuckT: 0,
      name: extra.name || '', age: extra.age || 0, dmg: extra.dmg || 0, kills: extra.kills || 0, wdmg: extra.wdmg || 0, repaired: extra.rep || 0, rep: extra.rep || 0, wrep: extra.wrep || 0, slw: extra.slw || 0, wslow: extra.wslow || 0 });
    mesh.userData.cull = 4; mesh.position.copy(r.pos); this.scene.add(mesh); this.robots.push(r); this.robotRing(r); V.robotLook?.(mesh, type, lvl, spec); return r;
  }
  robotStatsOf(r) { return M.robotStats(r.type, this.save.research, this.save, r.lvl, r.spec, r.age); }
  // The same, worked out twice a second (see statsNow): a copy to multiply.
  robotNow(r) { let c = r.stc; if (!c || c.lvl !== r.lvl || c.spec !== r.spec || --c.n <= 0) c = r.stc = { lvl: r.lvl, spec: r.spec, n: 10, st: this.robotStatsOf(r), now: r.stc?.now || {} }; return Object.assign(c.now, c.st); }
  // A coloured ring under upgraded robots: cyan from level 3, gold once specialised, pink from level 10.
  robotRing(r) {
    if (r.ring) { r.mesh.remove(r.ring); r.ring = null; }
    const color = r.lvl >= 10 ? 0xff6fd8 : r.spec ? 0xf2c14e : r.lvl >= 3 ? 0x55f0ff : 0, rank = M.robotRank(r.age);
    if (!color && !rank) return;
    r.ring = new THREE.Mesh(V.geom('TorusGeometry', 0.42, 0.04, 4, 20), V.glowMat(color || 0x55f0ff)); r.ring.rotation.x = Math.PI / 2; r.ring.position.y = 0.04; r.ring.userData.noFlash = true; r.mesh.add(r.ring);
    // Rank: small gold chevrons standing on the ring, one per star (veterans read at a glance).
    for (let i = 0; i < rank; i++) { const a = (i - (rank - 1) / 2) * 0.42 + Math.PI, c = new THREE.Mesh(V.geom('OctahedronGeometry', 0.075, 0), V.glowMat(0xffd24a)); c.position.set(Math.sin(a) * 0.42, Math.cos(a) * 0.42, -0.06); c.scale.set(1, 1, 1.8); c.userData.noFlash = true; r.ring.add(c); }
  }
  zoneOf(x, z) { return this.floor.get(M.tileKey(Math.round(x), Math.round(z)))?.area || null; }
  // Areas that touch each other (a tile of one next to a tile of the other), for robots that help next door before going far.
  zoneNbrs(zone) {
    if (!this.nbrCache) {
      const m = new Map(), add = (a, b) => { if (!a || !b || a === b) return; if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); };
      for (const t of this.floor.values()) for (const [dx, dz] of [[1, 0], [0, 1]]) { const o = this.floor.get(M.tileKey(t.x + dx, t.z + dz)); if (o) { add(t.area, o.area); add(o.area, t.area); } }
      this.nbrCache = m;
    }
    return this.nbrCache.get(zone) || new Set();
  }
  // How far something is from a posted robot's job: 0 its own zone (or right by its post), 1 a zone next to it, 2 within
  // 18 tiles of its post, 3 anywhere else. A posted robot always takes the lowest tier that has something to do.
  zoneTier(r, x, z) {
    const a = this.zoneOf(x, z), d = dist2d(x - r.post.x, z - r.post.z);
    return a === r.zone || d <= 4 ? 0 : this.zoneNbrs(r.zone).has(a) ? 1 : d <= 18 ? 2 : 3;
  }
  zoneTiles(zone) {
    this.zoneCache ||= new Map();
    if (!this.zoneCache.has(zone)) this.zoneCache.set(zone, [...this.floor.values()].filter(t => t.area === zone && this.walkable(t.x, t.z)));
    return this.zoneCache.get(zone);
  }
  // A zone's name with where it lies from the reactor («Invernadero sur», «Hangar oeste»), unless the name already says it.
  zoneName(zone) {
    const a = M.AREAS[zone]; if (!a) return zone || '';
    if (/(norte|sur|este|oeste|reactor|centro)/i.test(a.name)) return a.name;
    const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, ns = cz < -3 ? 'norte' : cz > 3 ? 'sur' : '', ew = cx < -3 ? 'oeste' : cx > 3 ? 'este' : '';
    const dir = ns && ew ? (ns === 'norte' ? 'nor' : 'sur') + ew : ns || ew || 'centro';
    return `${a.name} ${dir}`;
  }
  computeFields() {
    const extra = new Map();
    for (const s of this.structures) if (!s.dead) if (!M.STRUCTURES[s.type].flat) extra.set(M.tileKey(s.x, s.z), s.type === 'wall' ? 6 : 10);
    for (const m of this.machines) extra.set(M.tileKey(m.x, m.z), Infinity);
    for (const k of this.decor.keys()) extra.set(k, Infinity);
    for (const k of this.rubbleKeys || []) extra.set(k, (extra.get(k) || 0) + 6); // the Vítreos crawl over rubble, slowly
    for (const k of this.eaten || []) extra.set(k, (extra.get(k) || 0) + 3); // they climb over the bare beams, slowly
    for (const k of this.detachKeys || []) extra.set(k, Infinity); // a torn-off corridor is open space
    const at = this.structAt = new Map(); for (const s of this.structures) if (!s.dead && !M.STRUCTURES[s.type].flat) at.set(M.tileKey(s.x, s.z), s);
    this.groundField = M.costField(this.floor, extra);
    // The way for those who fly, and the ones of your robots, only change with the station itself (not every time a turret falls).
    const walk = this.walkMap(), portals = this.portalPairs(), doors = [...portals.keys()].join();
    if (this.airOf !== walk || !this.airField) { this.airOf = walk; this.airField = M.costField(this.floor, new Map([...this.machines.map(m => [M.tileKey(m.x, m.z), Infinity]), ...[...(this.detachKeys || [])].map(k => [k, Infinity])])); this.robotPaths.clear(); }
    if (doors !== this.doorsOf) { this.doorsOf = doors; this.robotPaths.clear(); }
    this.portals = portals; this.zoneCache = null; this.nbrCache = null; this.fieldsDirty = false;
  }
  // The station in flat lists, made again when something they depend on changes: free (you and the robots can walk it), open (floor without scenery),
  // whole (the same without what has been torn off).
  walkMap() {
    const w = this._walk, r = this.rubbleKeys?.size || 0, e = this.eaten?.size || 0, d = this.detachKeys?.size || 0;
    if (w && w.floor === this.floor && w.n === this.floor.size && w.decor === this.decor && w.c === this.decor.size && w.r === r && w.e === e && w.d === d && w.m === this.machines.length && w.ms === this.machines) return w;
    const free = new Uint8Array(M.CELLS), open = new Uint8Array(M.CELLS), whole = new Uint8Array(M.CELLS), core = new Uint8Array(M.CELLS);
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) core[M.tileKey(x, z)] = 1;
    for (const k of this.floor.keys()) { if (this.decor.has(k)) continue; open[k] = 1; if (this.detachKeys?.has(k)) continue; whole[k] = 1; if (!core[k] && !this.rubbleKeys?.has(k) && !this.eaten?.has(k)) free[k] = 1; }
    for (const m of this.machines) free[M.tileKey(m.x, m.z)] = 0;
    return (this._walk = { floor: this.floor, n: this.floor.size, decor: this.decor, c: this.decor.size, r, e, d, m: this.machines.length, ms: this.machines, free, open, whole });
  }
  // You and your robots walk through turrets and barricades; walls, scenery, machines and the reactor block.
  walkable(x, z) { return this.walkMap().free[M.tileKey(x, z)] === 1; }
  solid(x, z) { return !this.walkable(Math.round(x), Math.round(z)); }
  solidAround(x, z, r) { return this.solid(x - r, z - r) || this.solid(x + r, z - r) || this.solid(x - r, z + r) || this.solid(x + r, z + r); }

  // ---------------- Building ----------------
  // Amplifiers boost the turrets around them.
  boostMap() {
    const amps = this._amps ||= [], beacons = this._bcns ||= []; amps.length = beacons.length = 0; let sig = this.structures.length;
    for (let i = 0; i < this.structures.length; i++) { const s = this.structures[i]; if ((s.type !== 'amplifier' && s.type !== 'beacon') || s.dead || s.build || s.off > 0) continue; (s.type === 'amplifier' ? amps : beacons).push(s); sig = (sig * 31 + i * 7 + s.lvl * 131 + (s.fu || 0) * 997 + s.x * 17 + s.z) % 1e9; }
    const beaconAt = (o, x, z) => { let rate = 1, range = 0; for (const b of beacons) { if (b === o) continue; const st = b.bst; if (dist2d(b.x - x, b.z - z) <= st.range) { rate = Math.max(rate, 1 + st.rateBoost); range = Math.max(range, st.rangeBoost); } } o.rateK = rate; o.rangeAdd = range; };
    // The turrets do not move: their share is worked out again only when an amplifier or a beacon comes, goes, stops or grows.
    if (sig !== this.boostSig || this.boostOf !== this.structures) {
      this.boostSig = sig; this.boostOf = this.structures; for (const b of beacons) b.bst = M.structureStats('beacon', b.lvl, {}, null, b.fu); for (const a of amps) a.amp = M.structureStats('amplifier', a.lvl, {}, null, a.fu).boost;
      for (const s of this.structures) { s.boostK = 1; for (const a of amps) if (a !== s && dist2d(a.x - s.x, a.z - s.z) <= M.STRUCTURES.amplifier.range * 2 ** (a.fu || 0)) s.boostK += a.amp; beaconAt(s, s.x, s.z); }
    }
    const turn = this.boostN = ((this.boostN || 0) + 1) % 4; for (let i = 0; i < this.robots.length; i++) { const r = this.robots[i]; if (!beacons.length) { r.rateK = 1; r.rangeAdd = 0; } else if (r.rateK === undefined || i % 4 === turn) beaconAt(r, r.pos.x, r.pos.z); }
  }
  // Repair towers heal everything around them a little every second (they never bring back what is destroyed).
  updateSupport(dt) {
    for (const m of this.structures) {
      if (m.type !== 'medbay' || m.dead || m.build || m.off > 0) continue; // shielded against jammers
      const st = M.structureStats('medbay', m.lvl, {}, null, m.fu), r = st.range, k = st.heal * M.powK(this.save, 'heal') * dt, near = (x, z) => dist2d(x - m.x, z - m.z) <= r;
      let healed = false; const hk = M.powK(this.save, 'heal'), cap = M.MECH_CAP * hk * dt;
      const heal = (o, share) => { const used = this.healUsed?.get(o) || 0, f = Math.min(share, cap - used); if (f <= 0) return; const amount = Math.min(o.maxHp - o.hp, o.maxHp * f); o.hp += amount; this.healUsed?.set(o, used + f); healed = true; if (this.phase === 'wave') { m.rep = (m.rep || 0) + amount; m.wrep = (m.wrep || 0) + amount; } };
      for (const s of this.structures) if (s !== m && !s.dead && s.hp < s.maxHp && near(s.x, s.z)) heal(s, k);
      for (const o of this.robots) if (o.hp < o.maxHp && near(o.pos.x, o.pos.z)) heal(o, k);
      for (const h of this.hatches.values()) if (!h.broken && h.hp < h.maxHp && near(h.cx - h.def.nx, h.cz - h.def.nz)) heal(h, k * 0.5);
      for (const mc of this.machines) if (!mc.dead && mc.hp < mc.maxHp && near(mc.x, mc.z)) heal(mc, k);
      if (healed && Math.random() < dt * 6) this.burst(m.x + (Math.random() - 0.5) * r, 0.6, m.z + (Math.random() - 0.5) * r, 0x6dff9c, 2, 1);
      // It also raises what was destroyed near it, one piece every 6 s, paying the repair like a mechanic would.
      if (this.phase === 'wave' && (m.raiseT = (m.raiseT || 0) + dt) >= 6) { const w = this.structures.find(s => s.dead && near(s.x, s.z) && !this.eaten?.has(M.tileKey(s.x, s.z))); if (w) { m.raiseT = 0; const c = Math.ceil(this.repairCostOf({ kind: 'structure', ref: w })); if (this.save.scrap >= c) { this.save.scrap -= c; this.fix({ kind: 'structure', ref: w }); this.floatText(`-${fmt(c)}`, w.x, 1.2, w.z, 'scrap'); this.ringFx(w.x, 0.2, w.z, 0x6dff9c, 1.2, 0.5); this.lightning([new THREE.Vector3(m.x, 1.6, m.z), new THREE.Vector3(w.x, 0.6, w.z)], 0x6dff9c); } } else m.raiseT = 5; }
    }
  }
  powerUsed() { return this.structures.reduce((t, s) => t + M.structPower(s.type, this.save, s.fu), 0) + this.robots.reduce((t, r) => t + M.ROBOTS[r.type].power, 0); }
  powerFree() { return this.godFlag('power') ? 1e9 : M.powerCap(this.save) - this.powerUsed(); }
  maxLvl() { return this.godFlag('nocap') ? 9999 : M.maxLevel(this.save); }
  robotMax() { return this.godFlag('nocap') ? 9999 : M.robotMaxLevel(M.moduleLevel(this.save, 'taller'), this.save.research); }
  locked(type) { const o = M.STRUCTURES[type].open; if (o && !M.isOpen(this.save, o)) return true; const r = M.STRUCTURES[type].research; return Boolean(r && !this.save.research[r]); }
  levelable(type) { const d = M.STRUCTURES[type]; return Boolean(d) && !d.free; }
  toolLevel() { return this.tool && this.levelable(this.tool) ? clamp(this.buildLvl || 1, 1, this.maxLvl()) : 1; }
  toolCost() { return this.tool ? M.buyCost(this.tool, this.toolLevel()) : 0; }
  setBuildLevel(v) {
    const max = this.maxLvl();
    if (v === 'best') { let l = 1; while (l < max && M.buyCost(this.tool, l + 1) <= this.save.scrap) l++; v = l; }
    this.buildLvl = clamp(Number(v) || 1, 1, max); this.openPanel('build');
  }
  combatView(on) {
    if (on && (this.dragBuild || this.dozing || this.moving)) return;
    if (on) {
      this.setTool(null);
      this.setDozer(null);
      this.openPanel(null);
    }
    this.clean=on;
    this.cleanButton.setAttribute('aria-pressed',String(on));
    this.cleanButton.title=on?'Volver a mostrar construcción y menús (F3)':'Ocultar construcción y menús durante el combate (F3)';
    this.stage.classList.toggle('dv-clean',on);
  }
  setTool(type) {
    if (type && this.clean) this.combatView(false);
    if (type && this.locked(type)) { if (M.STRUCTURES[type].open) { this.toast(`${M.STRUCTURES[type].name}: se abre en la oleada ${M.opensAt(this.save, M.STRUCTURES[type].open)}.`); return; } const r = M.RESEARCH[M.STRUCTURES[type].research]; this.toast(r.wave && this.save.wave + 1 < r.wave ? `${M.STRUCTURES[type].name}: se desbloquea en la oleada ${r.wave}.` : (r.lab || 1) > M.moduleLevel(this.save, 'lab') ? `${M.STRUCTURES[type].name}: necesita el laboratorio a nivel ${r.lab || 1}.` : `Investiga «${r.name}» en el laboratorio.`); type = null; }
    if (type !== this.tool) this.buildLvl = 1;
    if (type && this.dozer) { this.dozer = null; if (this.panel === 'dozer') this.openPanel(null); }
    this.tool = type; this.moving = null;
    if (type) { this.selected = null; if (this.levelable(type)) this.openPanel('build'); else if (this.panel === 'select' || this.panel === 'build') this.openPanel(null); }
    else if (this.panel === 'build') this.openPanel(null);
    this.updateGhostRange(type ? M.structureStats(type, 1, this.save.research).range : 0);
    this.renderTools();
  }
  updateGhostRange(range) { this.ghostRing.visible = range > 0; this.ghostRing.scale.setScalar(range || 1); }
  saveLike(ignore) { return { modules: this.save.modules, research: this.save.research, wave: this.save.wave, mission: this.save.mission, structures: this.structures.filter(s => s !== ignore), lamps: this.lamps.map(l => [l.x, l.z]), mines: this.mines.map(l => [l.x, l.z]), holes: [...this.holes.values()].map(h => [h.x, h.z, h.nx, h.nz]), rubble: this.save.rubble, eaten: this.save.eaten }; }
  placeable(t, ignore, type = this.tool) { return Boolean(t) && M.canPlace(this.saveLike(ignore), t.x, t.z, type); }
  placeProblem(t) {
    const d = M.STRUCTURES[this.tool];
    if (!this.placeable(t)) return 'Aquí no se puede';
    if (d.power > 0 && M.structPower(this.tool, this.save) > this.powerFree()) return 'Sin energía: mejora el reactor'; // what uses no energy can always be built
    const top = M.pieceMax(this.save, this.tool); if (top < Infinity && this.structures.filter(x => x.type === this.tool).length >= top) return `${d.name}: ya tienes ${top}, el máximo por ahora`;
    if (this.save.scrap < this.toolCost()) return 'Te falta chatarra';
    return '';
  }
  // Dragging a building tool: one more on every free tile the pointer crosses (a line between samples, so fast drags skip none).
  dragTo(t) {
    const d = this.dragBuild, a = d.last, steps = Math.max(Math.abs(t.x - a.x), Math.abs(t.z - a.z));
    for (let i = 1; i <= steps && this.tool; i++) {
      const x = Math.round(a.x + ((t.x - a.x) * i) / steps), z = Math.round(a.z + ((t.z - a.z) * i) / steps), k = M.tileKey(x, z);
      if (d.seen.has(k)) continue; d.seen.add(k);
      if (!this.placeable({ x, z })) continue;
      const problem = this.placeProblem({ x, z }); if (problem) { d.stop = problem; break; }
      this.place(true, { x, z });
    }
    d.last = { x: t.x, z: t.z };
  }
  endDrag(keep) {
    const d = this.dragBuild, type = this.tool; this.dragBuild = null; if (!type) return;
    if (d.n > 1) this.toast(`${d.n} × ${M.STRUCTURES[type].name.toLowerCase()}: ${fmt(d.spent)} de chatarra.${d.stop ? ` ${d.stop}.` : ''}`); else if (d.n && d.stop) this.toast(`${d.stop}.`);
    if (d.n && !keep && !this.touch && !M.STRUCTURES[type].free) this.setTool(null); else if (d.n && this.panel === 'build') this.openPanel('build');
  }
  // Duplicate: the same thing again, at the same level (robots too: same level, speciality and orders). The button says the full price.
  // Your masterpieces (research «Obra maestra»): free to change between waves; over the limit, the oldest one steps down.
  toggleStar() {
    const x = this.selected?.ref, n = M.masterSlots(this.save); if (!x || !n || this.mission || !M.MASTER.types.includes(x.type)) return; if (this.phase !== 'build') { this.toast('Entre oleadas.'); return; }
    if (x.star) x.star = false; else { const on = this.structures.filter(s => s.star); if (on.length >= n) on[0].star = false; x.star = true; W.sunburst(this, x.x, x.z, { color: 0xffd84a, size: 10 }); this.ringFx(x.x, 0.2, x.z, 0xffd84a, 3, 0.8); this.sound.stinger?.('victory'); }
    this.persist(true); this.openPanel('select');
  }
  duplicate() {
    const sel = this.selected; if (!sel) return; const { kind, ref } = sel;
    if (kind === 'robot') { this.buildRobot(ref.type, ref.lvl, ref); return; }
    const type = kind === 'structure' ? ref.type : kind; if (!M.STRUCTURES[type]) return;
    this.setTool(type); if (this.tool !== type) return;
    if (this.levelable(type)) this.setBuildLevel(ref.lvl);
    this.toast(`${this.touch ? 'Toca' : 'Haz clic'} donde quieras la copia${this.levelable(type) ? ` (nivel ${this.toolLevel()}, ${fmt(this.toolCost())} de chatarra)` : ''}. Arrastra para poner varias.`);
  }
  // The Escarcha: crystal that grows on free floor while a wave lasts (M.frostLayout) and melts when it ends. Building on one breaks it.
  growFrost() {
    this.meltFrost(true); if (this.mission) return;
    const near = [this.player.pos, ...this.robots.flatMap(r => [r.pos, r.post])].filter(Boolean);
    this.frost = new Map();
    for (const [x, z] of M.frostLayout(this.saveLike())) {
      if (this.decor.has(M.tileKey(x, z)) || near.some(p => dist2d(p.x - x, p.z - z) < 1.3)) continue;
      const mesh = V.frost(); mesh.userData.still = true; mesh.position.set(x, 0, z); mesh.rotation.y = ((x * 13 + z * 7) % 4) * Math.PI / 2; mesh.scale.set(1, 0.01, 1); this.scene.add(mesh);
      this.frost.set(M.tileKey(x, z), { x, z, mesh, t: -Math.random() * 1.2 }); this.decor.set(M.tileKey(x, z), { x, z, kind: 'crystal', area: 'frost' });
    }
    this.fieldsDirty = true;
  }
  breakFrost(k, quiet = false) {
    const f = this.frost?.get(k); if (!f) return;
    this.scene.remove(f.mesh); this.frost.delete(k); if (this.decor?.get(k)?.area === 'frost') this.decor.delete(k); this.fieldsDirty = true;
    if (!quiet) this.burst(f.x, 0.5, f.z, 0x9ff6ff, 8, 2.5);
  }
  meltFrost(quiet = false) { for (const k of [...(this.frost?.keys() || [])]) this.breakFrost(k, quiet); }
  updateFrost(dt) { for (const f of this.frost?.values() || []) if (f.t < 1) { f.t = Math.min(1, f.t + dt * 2); const k = Math.max(0.01, f.t), b = k < 1 ? k * (1 + 0.35 * Math.sin(k * Math.PI)) : 1; f.mesh.scale.set(1, b, 1); f.mesh.userData.stamp = b; } }
  place(quiet = false, t = this.hoverTile()) {
    const type = this.tool, d = M.STRUCTURES[type], problem = this.placeProblem(t);
    if (problem) { if (!quiet) this.toast(`${problem}.`); return; }
    if (this.dragBuild) { this.dragBuild.n++; this.dragBuild.spent += this.toolCost(); }
    this.breakFrost(M.tileKey(t.x, t.z));
    const lvl = this.toolLevel();
    this.save.scrap -= this.toolCost(); this.save.stats.built++;
    if (type === 'lamp') { this.addLamp(t.x, t.z); this.save.stats.lamps++; }
    else if (type === 'mine') this.addMine(t.x, t.z);
    else { const s = this.addStructure(type, t.x, t.z, lvl, 1); if (lvl > 1) this.startBuild(s, M.BUILD_TIME + Math.min(8, (lvl - 1) * 0.5)); this.fieldsDirty = true; }
    this.sound.build(); this.burst(t.x, 0.3, t.z, 0x55f0ff, 10, 2);
    this.checkAchievements(); this.updateHud(true); this.persist();
    if (this.dragBuild) return; // the tool stays while you drag; endDrag puts it away
    if (this.helmet?.on) { if (this.save.scrap < this.toolCost()) this.setTool(null); return; }
    if (!this.keys.has('shift') && !this.touch && !d.free) this.setTool(null);
    else if (this.panel === 'build') this.openPanel('build');
  }
  removeSmall(hit) {
    const list = hit.kind === 'lamp' ? this.lamps : this.mines, ref = hit.ref;
    this.save.scrap += M.STRUCTURES[hit.kind].cost; this.scene.remove(ref.mesh); if (ref.pool) this.scene.remove(ref.pool);
    if (hit.kind === 'lamp') this.lamps = list.filter(l => l !== ref); else this.mines = list.filter(l => l !== ref);
    this.floatText(`+${fmt(M.STRUCTURES[hit.kind].cost)}`, ref.x, 1, ref.z, 'scrap'); this.burst(ref.x, 0.3, ref.z, 0x8796a8, 6, 1.5);
    if (this.selected?.ref === ref) { this.selected = null; this.openPanel(null); }
    this.updateHud(true); this.persist();
  }
  select(hit) {
    for (const r of this.robots) r.selected = false;
    if (hit.kind === 'robot') hit.ref.selected = true;
    this.selected = hit; this.tool = null; this.moving = null; this.openPanel('select');
  }
  startMove() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure' || s.dead) return;
    const c = M.moveCost(s.type, s.lvl, this.save, s.fu); if (this.save.scrap < c) { this.toast('Te falta chatarra para moverla.'); return; }
    this.moving = s; this.tool = null; this.selected = null; this.openPanel(null); this.updateGhostRange(M.structureStats(s.type, s.lvl, this.save.research, undefined, s.fu).range);
    this.toast(this.touch ? `Toca donde quieras moverla (${fmt(c)} de chatarra).` : `Haz clic donde quieras moverla (${fmt(c)} de chatarra). Clic derecho o Esc para cancelar.`);
  }
  cancelMove() { this.moving = null; this.ghost.visible = false; }
  dropMoving() {
    const s = this.moving, t = this.hoverTile();
    if (!this.placeable(t, s, s.type)) { this.toast('Ahí no se puede colocar.'); return; }
    if (t.x === s.x && t.z === s.z) { this.cancelMove(); this.select({ kind: 'structure', ref: s }); return; }
    const c = M.moveCost(s.type, s.lvl, this.save, s.fu); if (this.save.scrap < c) { this.toast('Te falta chatarra para moverla.'); this.cancelMove(); return; }
    this.save.scrap -= c; this.updateHud(true);
    this.breakFrost(M.tileKey(t.x, t.z)); s.x = t.x; s.z = t.z; s.mesh.position.set(t.x, 0, t.z);
    this.startBuild(s, 1); this.moving = null; this.fieldsDirty = true; this.sound.build(); this.persist();
    this.select({ kind: 'structure', ref: s });
  }
  // Jump a turret several levels at once: to your best of that kind, or as high as the scrap allows.
  upgradeTo(s, lvl) {
    if (!this.canUpgrade(s)) return false;
    lvl = Math.min(this.maxLvl(), lvl); if (lvl <= s.lvl) return false;
    const c = M.invested(s.type, lvl, s.fu) - M.invested(s.type, s.lvl, s.fu); if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return false; }
    const before = M.structureStats(s.type, s.lvl, this.save.research, this.save, s.fu);
    this.save.scrap -= c; s.lvl = lvl; const st = M.structureStats(s.type, s.lvl, this.save.research, this.save, s.fu), f = s.hp / s.maxHp; s.maxHp = st.hp; s.hp = st.hp * f;
    V.setLevel(s.mesh, s.lvl); this.startBuild(s, M.UPGRADE_TIME); this.sound.build(); this.turretLevelFx(s); this.upgradeNote(M.STRUCTURES[s.type].name, s.lvl, before, st, this.turretRows());
    this.checkAchievements(); this.updateHud(true); this.persist(); if (this.selected?.ref === s) this.openPanel('select');
    return true;
  }
  affordableLevel(s) { let l = s.lvl; const max = this.maxLvl(); while (l < max && M.invested(s.type, l + 1, s.fu) - M.invested(s.type, s.lvl, s.fu) <= this.save.scrap) l++; return l; }
  jumpButtons(ref, btn) {
    if (ref.dead || !this.canUpgrade(ref)) return ''; const stepBtn = (label, l, c, ok) => `<button type="button" class="dv-step" data-act="upto" data-arg="${l}" ${ok ? '' : 'disabled'}><b>${label}</b><small>nivel ${l}</small><span>${c}</span></button>`;
    const step = k => { const l = Math.min(this.maxLvl(), ref.lvl + k), c = M.invested(ref.type, l, ref.fu) - M.invested(ref.type, ref.lvl, ref.fu); return l > ref.lvl + 1 ? stepBtn(`+${l - ref.lvl}`, l, cost(c), c <= this.save.scrap) : ''; };
    const steps = `<div class="dv-upsteps">${[...new Set([5, 10, 25].map(k => Math.min(this.maxLvl(), ref.lvl + k)))].map(l => step(l - ref.lvl)).join('')}</div>`;
    const best = Math.min(this.maxLvl(), Math.max(0, ...this.structures.filter(x => x.type === ref.type && !x.dead).map(x => x.lvl))), afford = this.affordableLevel(ref), price = l => cost(M.invested(ref.type, l, ref.fu) - M.invested(ref.type, ref.lvl, ref.fu));
    return steps + (best > ref.lvl + 1 ? btn('upto', `Subir a nivel ${best} (tu mejor)`, price(best), M.invested(ref.type, best, ref.fu) - M.invested(ref.type, ref.lvl, ref.fu) <= this.save.scrap, '', String(best)) : '')
      + (afford > ref.lvl + 1 && afford !== best ? btn('upto', `Subir a nivel ${afford} (lo que puedes pagar)`, price(afford), true, '', String(afford)) : '');
  }
  robotPriceTo(r, l) { let t = 0; for (let x = r.lvl; x < l; x++) t += M.robotUpgradeCost(r.type, x); return t; }
  robotJumpButtons(r, btn) {
    const max = this.robotMax(), best = Math.min(max, Math.max(0, ...this.robots.map(o => o.lvl))); let afford = r.lvl; while (afford < max && this.robotPriceTo(r, afford + 1) <= this.save.scrap) afford++;
    return (best > r.lvl + 1 ? btn('rupto', `Subir a nivel ${best} (tu mejor robot)`, cost(this.robotPriceTo(r, best)), this.robotPriceTo(r, best) <= this.save.scrap, '', String(best)) : '')
      + (afford > r.lvl + 1 && afford !== best ? btn('rupto', `Subir a nivel ${afford} (lo que puedes pagar)`, cost(this.robotPriceTo(r, afford)), true, '', String(afford)) : '');
  }
  robotUpgradeTo(r, lvl) {
    lvl = Math.min(this.robotMax(), lvl); if (lvl <= r.lvl) return;
    const c = this.robotPriceTo(r, lvl); if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    const before = this.robotStatsOf(r); this.save.scrap -= c; const f = r.hp / r.maxHp; r.lvl = lvl; const st = this.robotStatsOf(r); r.maxHp = st.hp; r.hp = st.hp * f;
    this.robotRing(r); V.robotLook(r.mesh, r.type, r.lvl, r.spec); this.upgradeNote(this.robotLabel(r), r.lvl, before, st, this.robotRows()); this.sound.build();
    this.openPanel('select'); this.updateHud(true); this.persist();
  }
  canUpgrade(s) { return s && !s.dead && s.lvl < (s.type === 'wall' ? this.wallMax() : this.maxLvl()); }
  wallMax() { return this.godFlag('nocap') ? 9999 : M.wallMaxLevel(this.save); }
  upgradeStructure(s, quiet = false) {
    if (!this.canUpgrade(s)) return false;
    const c = M.upgradeCost(s.type, s.lvl, s.fu); if (this.save.scrap < c) return false;
    const before = M.structureStats(s.type, s.lvl, this.save.research, this.save, s.fu);
    this.save.scrap -= c; s.lvl++;
    const st = M.structureStats(s.type, s.lvl, this.save.research, this.save, s.fu), f = s.hp / s.maxHp; s.maxHp = st.hp; s.hp = st.hp * f;
    V.setLevel(s.mesh, s.lvl); this.startBuild(s, M.UPGRADE_TIME); if (!quiet) { this.sound.build(); this.turretLevelFx(s); this.upgradeNote(M.STRUCTURES[s.type].name, s.lvl, before, st, this.turretRows()); }
    return true;
  }
  upgradeSelected() {
    const s = this.selected?.ref; if (!s || this.selected.kind !== 'structure') return;
    if (!this.canUpgrade(s)) return;
    if (this.save.scrap < M.upgradeCost(s.type, s.lvl, s.fu)) { this.toast('Te falta chatarra.'); return; }
    this.upgradeStructure(s); this.checkAchievements();
    this.openPanel('select'); this.updateHud(true); this.persist();
  }
  // Mass upgrades from the command post. Always the cheapest first, so the neglected ones catch up.
  massUpgrade(mode, type) {
    let list = this.structures.filter(s => this.canUpgrade(s) && (!type || s.type === type));
    if (mode === 'low') list = list.sort((a, b) => a.lvl - b.lvl).slice(0, 1);
    list.sort((a, b) => M.upgradeCost(a.type, a.lvl, a.fu) - M.upgradeCost(b.type, b.lvl, b.fu));
    let n = 0, spent = 0;
    for (const s of list) { const c = M.upgradeCost(s.type, s.lvl, s.fu); if (this.save.scrap < c) break; if (this.upgradeStructure(s, n > 6)) { n++; spent += c; } }
    if (n) { this.save.stats.mass++; this.sound.build(); this.toast(`${n} mejora${n > 1 ? 's' : ''} en marcha · ${fmt(spent)} de chatarra.`); this.checkAchievements(); this.updateHud(true); this.persist(); }
    else this.toast(list.length ? 'Te falta chatarra.' : 'No hay nada que se pueda mejorar ahora (en obras o al máximo).');
    this.openPanel('mando');
  }
  // Bring every turret (of one type, or all) up to the level of the best one, cheapest first, as far as the scrap goes.
  levelUpToBest(type) {
    const max = this.maxLvl(), pool = this.structures.filter(x => !x.dead && x.type !== 'wall' && (!type || x.type === type));
    const target = Math.min(max, Math.max(0, ...pool.map(x => x.lvl))); let n = 0, spent = 0;
    for (const x of pool.filter(x => x.lvl < target).sort((a, b) => M.invested(a.type, target, a.fu) - M.invested(a.type, a.lvl, a.fu) - (M.invested(b.type, target, b.fu) - M.invested(b.type, b.lvl, b.fu)))) {
      let to = target; while (to > x.lvl && M.invested(x.type, to, x.fu) - M.invested(x.type, x.lvl, x.fu) > this.save.scrap) to--;
      if (to <= x.lvl) continue;
      const c = M.invested(x.type, to, x.fu) - M.invested(x.type, x.lvl, x.fu); this.save.scrap -= c; spent += c; n++;
      x.lvl = to; const st = M.structureStats(x.type, x.lvl, this.save.research, this.save, x.fu), f = x.hp / x.maxHp; x.maxHp = st.hp; x.hp = st.hp * f; V.setLevel(x.mesh, x.lvl); this.startBuild(x, M.UPGRADE_TIME);
    }
    if (n) { this.save.stats.mass++; this.sound.build(); this.toast(`${n} torreta${n > 1 ? 's' : ''} subida${n > 1 ? 's' : ''} hacia el nivel ${target} · ${fmt(spent)} de chatarra.`); this.checkAchievements(); this.updateHud(true); this.persist(); }
    else this.toast(pool.some(x => x.lvl < target) ? 'Te falta chatarra.' : `Todas están ya en el nivel ${target}.`);
    this.openPanel('mando');
  }
  // What the mass buttons would cost in full (so every button says its price).
  topCost(type) {
    const max = this.maxLvl(), pool = this.structures.filter(x => !x.dead && x.type !== 'wall' && (!type || x.type === type)), target = Math.min(max, Math.max(0, ...pool.map(x => x.lvl)));
    return pool.reduce((t, x) => t + (x.lvl < target ? M.invested(x.type, target, x.fu) - M.invested(x.type, x.lvl, x.fu) : 0), 0);
  }
  lowCost(type) { const x = this.structures.filter(s => this.canUpgrade(s) && s.type === type).sort((a, b) => a.lvl - b.lvl)[0]; return x ? M.upgradeCost(x.type, x.lvl, x.fu) : 0; }
  robotTarget(type) { const rmax = this.robotMax(), pool = this.robots.filter(r => !type || r.type === type); return { pool, target: Math.min(rmax, Math.max(0, ...pool.map(r => r.lvl))) }; }
  robotTopCost(type) { const { pool, target } = this.robotTarget(type); let t = 0; for (const r of pool) for (let l = r.lvl; l < target; l++) t += M.robotUpgradeCost(r.type, l); return t; }
  // Every robot (of one type, or all) up to the level of the best one, cheapest first.
  levelRobotsToBest(type) {
    const { pool, target } = this.robotTarget(type); let n = 0, spent = 0;
    for (;;) {
      const r = pool.filter(x => x.lvl < target).sort((a, b) => M.robotUpgradeCost(a.type, a.lvl) - M.robotUpgradeCost(b.type, b.lvl))[0]; if (!r) break;
      const c = M.robotUpgradeCost(r.type, r.lvl); if (this.save.scrap < c) break;
      this.save.scrap -= c; spent += c; n++; const f = r.hp / r.maxHp; r.lvl++; const st = this.robotStatsOf(r); r.maxHp = st.hp; r.hp = st.hp * f; this.robotRing(r); V.robotLook(r.mesh, r.type, r.lvl, r.spec);
    }
    if (n) { this.save.stats.mass++; this.checkAchievements(); this.sound.build(); this.toast(`${n} mejora${n > 1 ? 's' : ''} de robot · ${fmt(spent)} de chatarra.`); this.updateHud(true); this.persist(); }
    else this.toast(pool.some(r => r.lvl < target) ? 'Te falta chatarra.' : `Todos están ya en el nivel ${target}.`);
    this.openPanel('mando');
  }
  // Run a robot action from the command post as if it were selected, and stay in the command post.
  withRobot(r, fn) { const sel = this.selected, panel = this.panel; this.selected = { kind: 'robot', ref: r }; fn(); this.selected = sel; if (panel === 'mando') this.openPanel('mando'); }
  massRobotUp(type) {
    const max = this.robotMax(), list = this.robots.filter(r => r.lvl < max && (!type || r.type === type)).sort((a, b) => M.robotUpgradeCost(a.type, a.lvl) - M.robotUpgradeCost(b.type, b.lvl)); let n = 0, spent = 0;
    for (const r of list) { const c = M.robotUpgradeCost(r.type, r.lvl); if (this.save.scrap < c) break; this.save.scrap -= c; spent += c; n++; const f = r.hp / r.maxHp; r.lvl++; const st = this.robotStatsOf(r); r.maxHp = st.hp; r.hp = st.hp * f; this.robotRing(r); V.robotLook(r.mesh, r.type, r.lvl, r.spec); }
    if (n) { this.save.stats.mass++; this.checkAchievements(); this.sound.build(); this.toast(`${n} robot${n > 1 ? 's' : ''} +1 · ${fmt(spent)} de chatarra.`); this.updateHud(true); this.persist(); } else this.toast(list.length ? 'Te falta chatarra.' : 'Ya están al máximo que deja el taller.');
    this.openPanel('mando');
  }
  robotLowUp(type) { const r = this.robots.filter(x => x.type === type && x.lvl < this.robotMax()).sort((a, b) => a.lvl - b.lvl)[0]; if (r) this.withRobot(r, () => this.upgradeRobot()); }
  massRobotUpgrade() {
    const max = this.robotMax(), r = this.robots.filter(r => r.lvl < max).sort((a, b) => a.lvl - b.lvl)[0];
    if (!r) { this.toast('Tus robots están al máximo que deja el taller.'); return; }
    const sel = this.selected; this.selected = { kind: 'robot', ref: r }; this.upgradeRobot(); this.selected = sel; this.openPanel('mando');
  }
  focusUnit(i) {
    const u = this.mandoUnits?.[Number(i)]; if (!u) return;
    const at = u.kind === 'robot' ? u.ref.pos : u.ref; this.lookAt(at.x, at.z);
    this.ringFx(at.x, 0.2, at.z, 0x55f0ff, 1.4, 0.8);
  }
  repairSelected() {
    const sel = this.selected; if (!sel) return;
    const c = this.repairCostOf(sel); if (!c) return;
    if (sel.kind === 'floor' && this.spRun?.sp?.eater && !this.spRun.done) { this.toast('No mientras siga agarrado.'); return; } if (this.onVoid(sel)) { this.toast('Primero hay que reponer el suelo.'); return; }
    if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= c; this.fix(sel); this.sound.build();
    if (this.selected) this.openPanel('select'); else this.openPanel(null);
    this.renderNext(); this.updateHud(true); this.persist();
  }
  // What one piece may cost at most (M.repairCap), worked out once per wave and refinery level: it walks the whole wave.
  repairCap() { const s = this.save, k = `${s.wave}|${s.modules?.refineria || 0}|${this.mission ? 1 : 0}`; if (this._cap?.k !== k || performance.now() - this._cap.t > 20000) this._cap = { k, t: performance.now(), v: M.repairCap(s) }; return this._cap.v; }
  // Where the money of «Reparar todo» goes, so a big number explains itself.
  repairNote(list) {
    const g = {}, name = x => (x.kind === 'structure' ? (x.ref.type === 'wall' ? 'barricadas' : 'torretas') : { machine: 'máquinas', hatch: 'compuertas', hole: 'agujeros', rubble: 'escombros', robot: 'robots', reactor: 'reactor', floor: 'suelo devorado' }[x.kind]);
    for (const x of list) { const q = g[name(x)] ||= { n: 0, c: 0 }; q.n++; q.c += x.cost; }
    const top = [...list].sort((a, b) => b.cost - a.cost)[0], total = list.reduce((t, x) => t + x.cost, 0); if (!top) return '';
    return `${Object.entries(g).sort((a, b) => b[1].c - a[1].c).slice(0, 3).map(([k, q]) => `${k}${q.n > 1 ? ` (${q.n})` : ''} ${fmt(q.c)}`).join(' · ')}${top.kind === 'structure' && top.cost > total * 0.2 && list.length > 1 ? ` · lo más caro: ${M.STRUCTURES[top.ref.type].name} nivel ${top.ref.lvl}, ${fmt(top.cost)}` : ''}`;
  }
  repairCostOf(x) { return Math.ceil(this.repairBase(x) * (this.mission ? 1 : M.powK(this.save, 'repair') * (x.kind === 'structure' || x.kind === 'hatch' ? this.repairK() : 1))); }
  // Everything in ruins never costs more than M.REPAIR_ALL of a wave: every piece pays its share (worked out again now and then).
  repairK() {
    const k = `${this.save.wave}|${this.structures.length}`; if (this._rk?.k === k && performance.now() - this._rk.t < 8000) return this._rk.v; const cap = this.repairCap(); let full = 0;
    for (const s of this.structures) full += M.repairCost({ type: s.type, lvl: s.lvl, fu: s.fu, hp: 0 }, cap); for (const h of this.hatches.values()) full += M.hatchRepairCost(h.lvl, 0, cap); this._rk = { k, t: performance.now(), v: M.repairK(full, this.save) }; return this._rk.v;
  }
  repairBase({ kind, ref }) {
    if (kind === 'structure') return M.repairCost({ type: ref.type, lvl: ref.lvl, fu: ref.fu, hp: ref.dead ? 0 : ref.hp / ref.maxHp }, this.repairCap());
    if (kind === 'floor') return this.eaten?.size ? M.floorRepairCost(this.save, this.eaten.size) : 0;
    if (kind === 'machine') { return M.machineRepairCost(ref.dead ? 0 : ref.hp / ref.maxHp, this.save.wave + 1) * (ref.id === 'oxigeno' ? 1.5 : 1); }
    if (kind === 'reactor') return M.coreRepairCost(this.save, this.coreHp / this.coreMax);
    if (kind === 'hatch') return M.hatchRepairCost(ref.lvl, ref.broken ? 0 : ref.hp / ref.maxHp, this.repairCap());
    if (kind === 'hole') return M.HOLE_WELD;
    if (kind === 'rubble') return M.rubbleCost(this.save);
    if (kind === 'robot' && this.save.wave + 1 >= M.ROBOT_NO_REPAIR_WAVE && !this.save.research.reconstruccion) return 0;
    if (kind === 'robot') return Math.ceil(M.robotInvested(ref.type, ref.lvl, ref.spec) * 0.25 * M.rebuildK(this.save.research) * (1 - ref.hp / ref.maxHp));
    return 0;
  }
  fix({ kind, ref }) {
    let at = ref;
    if (kind === 'structure') { if (ref.dead) { this.scene.remove(ref.mesh); ref.mesh = this.pieceMesh(ref.type, ref.lvl, ref.fu, M.STRUCTURES[ref.type].flat ? ref.dir : 0); ref.mesh.position.set(ref.x, 0, ref.z); this.scene.add(ref.mesh); ref.dead = false; this.fieldsDirty = true; this.startBuild(ref, M.BUILD_TIME); } ref.hp = ref.maxHp; }
    if (kind === 'machine') { ref.hp = ref.maxHp; ref.dead = false; ref.mesh.rotation.set(0, 0, 0); if (!this.mission && M.MODULES[ref.id]) this.save.machines[ref.id] = 1; }
    if (kind === 'reactor') { this.coreHp = this.coreMax; at = { x: 0, z: 0 }; }
    if (kind === 'hatch') { ref.hp = ref.maxHp; ref.broken = false; at = { x: ref.cx, z: ref.cz }; }
    if (kind === 'rubble') { this.clearRubble(ref.id); if (this.selected?.ref === ref) this.selected = null; at = ref; }
    if (kind === 'hole') { this.weldHole(ref); if (this.selected?.ref === ref) this.selected = null; }
    if (kind === 'robot') { ref.hp = ref.maxHp; at = ref.pos; }
    if (kind === 'floor') { GR.mendFloor(this); if (this.selected?.kind === 'floor') this.selected = null; }
    this.burst(at.x, 0.5, at.z, 0x6dff9c, 14, 2);
  }
  // The floor the Tragamundos ate, as one repair (placed in the middle of the hole).
  floorRepair() { if (!this.eaten?.size) return null; let x = 0, z = 0; for (const k of this.eaten) { const t = this.floor.get(k); x += t.x; z += t.z; } return { kind: 'floor', ref: { x: x / this.eaten.size, z: z / this.eaten.size } }; }
  onVoid(x) { return x.kind === 'structure' && Boolean(this.eaten?.has(M.tileKey(x.ref.x, x.ref.z)) || this.rubbleKeys?.has(M.tileKey(x.ref.x, x.ref.z))); }
  allRepairs() {
    const list = [], hole = this.floorRepair(); if (hole) list.push(hole); // the floor first: what stood on it needs it
    for (const s of this.structures) list.push({ kind: 'structure', ref: s });
    for (const m of this.machines) list.push({ kind: 'machine', ref: m });
    for (const h of this.hatches.values()) list.push({ kind: 'hatch', ref: h });
    for (const h of this.holes.values()) list.push({ kind: 'hole', ref: h });
    for (const r of this.rubble?.values() || []) list.push({ kind: 'rubble', ref: r });
    for (const r of this.robots) list.push({ kind: 'robot', ref: r });
    list.push({ kind: 'reactor', ref: {} });
    return list.map(x => ({ ...x, cost: this.repairCostOf(x) })).filter(x => x.cost > 0);
  }
  // Repairs as much as the scrap allows: what is broken first (it lets enemies in), then the most damaged; the rest gets patched part of the way.
  repairAll() {
    const list = this.allRepairs(); if (!list.length) { this.toast('No hay nada que reparar.'); this.renderNext(); return; }
    // Short of scrap between waves: the fleet puts the rest (save.debt) and takes it back when the next wave is won.
    { const all = list.filter(x => !this.onVoid(x)).reduce((t, x) => t + x.cost, 0), s = this.save, gap = Math.ceil(all - s.scrap); if (gap > 0 && this.phase === 'build' && !this.mission && !s.debt) { s.debt = gap; s.scrap += gap; this.toast(`La flota te fía ${fmt(gap)} de chatarra para repararlo todo. Se cobra al superar la oleada.`); } }
    const frac = ({ kind, ref }) => kind === 'structure' ? (ref.dead ? 0 : ref.hp / ref.maxHp) : kind === 'machine' ? (ref.dead ? 0 : ref.hp / ref.maxHp) : kind === 'reactor' ? this.coreHp / this.coreMax : kind === 'hatch' ? (ref.broken ? 0 : ref.hp / ref.maxHp) : kind === 'robot' ? ref.hp / ref.maxHp : 0;
    const whole = x => (x.kind === 'structure' && x.ref.dead) || (x.kind === 'hatch' && x.ref.broken) || x.kind === 'hole' || x.kind === 'floor' || x.kind === 'rubble' || (x.kind === 'machine' && x.ref.dead);
    list.sort((a, b) => (b.kind === 'floor') - (a.kind === 'floor') || whole(b) - whole(a) || (a.kind === 'reactor' ? -1 : 0) - (b.kind === 'reactor' ? -1 : 0) || frac(a) - frac(b));
    let fixed = 0, patched = 0, spent = 0;
    for (const x of list) {
      if (this.save.scrap <= 0) break; if (this.onVoid(x)) continue;
      if (this.save.scrap >= x.cost) { this.save.scrap -= x.cost; spent += x.cost; this.fix(x); fixed++; continue; }
      if (whole(x)) continue;
      // Partial: the cost is linear in the missing health, so spend what is left on part of it.
      const f = frac(x), k = this.save.scrap / x.cost, nf = Math.min(1, f + (1 - f) * k); spent += this.save.scrap; this.save.scrap = 0; patched++;
      if (x.kind === 'reactor') this.coreHp = this.coreMax * nf; else x.ref.hp = x.ref.maxHp * nf;
    }
    if (!fixed && !patched) { this.toast('No tienes chatarra para reparar nada todavía.'); return; }
    this.sound.build();
    this.toast(patched || fixed < list.length ? `Reparado lo que alcanzaba (${fmt(spent)} de chatarra). Falta chatarra para el resto.` : `Todo reparado · ${fmt(spent)} de chatarra.`);
    this.renderNext(); this.updateHud(true); this.renderTools(); this.persist(); if (this.panel === 'dozer') this.openPanel('dozer');
  }
  // Dozer («Desmontar», Supr): a mode in which clicking or dragging takes down whatever you pass over and gives back what
  // selling would. What it touches: only barricades, also lamps and mines, or everything you built (never modules or machines).
  setDozer(mode) {
    if (mode && this.clean) this.combatView(false);
    if (mode && this.tool) this.setTool(null);
    if (mode) { this.moving = null; this.selected = null; if (isFix(mode)) this.fixPick = mode; else this.dozerPick = mode; }
    this.dozer = mode || null; this.dozing = null;
    if (mode) this.openPanel('dozer'); else if (this.panel === 'dozer') this.openPanel(null);
    this.renderTools();
  }
  // Repairer («Reparar», B): the same, but whatever you pass over that is damaged or destroyed is repaired, paying what it costs
  // (all, only turrets, or only barricades; with «all», hatches too). Mass repair without hunting for each piece.
  dozeTarget(t) {
    if (!t || !this.dozer) return null;
    if (isFix(this.dozer)) {
      if (this.eaten?.has(M.tileKey(t.x, t.z))) return this.dozer === 'fix-all' ? this.floorRepair() : null;
      const s = this.structures.find(x => x.x === t.x && x.z === t.z);
      if (s && (this.dozer === 'fix-all' || (this.dozer === 'fix-walls') === (s.type === 'wall'))) { const hit = { kind: 'structure', ref: s }; return this.repairCostOf(hit) > 0 ? hit : null; }
      if (this.dozer === 'fix-all') for (const h of this.hatches.values()) if (h.def.tiles.some(([x, z]) => Math.abs(x - t.x) + Math.abs(z - t.z) <= 1)) { const hit = { kind: 'hatch', ref: h }; if (this.repairCostOf(hit) > 0) return hit; }
      return null;
    }
    const s = this.structures.find(x => x.x === t.x && x.z === t.z && !x.garrison);
    if (s && (s.type === 'wall' || this.dozer === 'all')) return { kind: 'structure', ref: s };
    if (this.dozer === 'walls') return null;
    const lamp = this.lamps.find(l => l.x === t.x && l.z === t.z); if (lamp) return { kind: 'lamp', ref: lamp };
    const mine = this.mines.find(l => l.x === t.x && l.z === t.z); if (mine) return { kind: 'mine', ref: mine };
    return null;
  }
  dozeTo(t) {
    const d = this.dozing || (this.dozing = { n: 0, value: 0, last: null }), a = d.last || t, steps = Math.max(Math.abs(t.x - a.x), Math.abs(t.z - a.z));
    for (let i = d.last ? 1 : 0; i <= steps; i++) {
      const x = Math.round(a.x + (t.x - a.x) * (steps ? i / steps : 0)), z = Math.round(a.z + (t.z - a.z) * (steps ? i / steps : 0)), hit = this.dozeTarget({ x, z });
      if (hit && isFix(this.dozer)) { const c = this.repairCostOf(hit); if (this.save.scrap >= c) { this.save.scrap -= c; this.fix(hit); d.value += c; d.n++; } else d.short = (d.short || 0) + 1; }
      else if (hit) { d.value += this.sellThing(hit, true); d.n++; }
    }
    d.last = { x: t.x, z: t.z };
  }
  endDoze() {
    const d = this.dozing; this.dozing = null;
    if (d?.short && !d.n) { this.toast('Te falta chatarra para repararlo.'); return; }
    if (!d?.n) return;
    this.sound.build(); this.fieldsDirty = true; this.updateHud(true); this.renderTools(); this.persist();
    this.toast(isFix(this.dozer) ? `Reparado: ${d.n} pieza${d.n > 1 ? 's' : ''} · −${fmt(d.value)} de chatarra.${d.short ? ` No alcanzó para ${d.short} más.` : ''}` : `Desmontado: ${d.n} pieza${d.n > 1 ? 's' : ''} · +${fmt(d.value)} de chatarra.`);
    if (this.panel === 'dozer') this.openPanel('dozer');
  }
  // Takes a structure, lamp or mine down and returns the scrap it gave back (what selling gives: all of it, minus what was broken).
  sellThing(sel, quiet = false) {
    if (sel.kind === 'lamp' || sel.kind === 'mine') {
      const list = sel.kind === 'lamp' ? this.lamps : this.mines, ref = sel.ref, value = M.STRUCTURES[sel.kind].cost;
      this.save.scrap += value; this.scene.remove(ref.mesh); if (ref.pool) this.scene.remove(ref.pool);
      if (sel.kind === 'lamp') this.lamps = list.filter(l => l !== ref); else this.mines = list.filter(l => l !== ref);
      if (quiet) { this.burst(ref.x, 0.3, ref.z, 0x8796a8, 4, 1.2); this.floatText(`+${fmt(value)}`, ref.x, 1, ref.z, 'scrap'); }
      if (this.selected?.ref === ref) this.selected = null;
      return value;
    }
    const s = sel.ref; if (sel.kind !== 'structure') return 0;
    const value = s.garrison ? 0 : M.sellValue({ type: s.type, lvl: s.lvl, fu: s.fu, hp: s.dead ? 0 : s.hp / s.maxHp }, this.save);
    this.save.scrap += value; this.scene.remove(s.mesh); if (s.scaf) this.scene.remove(s.scaf); this.structures = this.structures.filter(x => x !== s);
    this.burst(s.x, 0.3, s.z, 0x8796a8, quiet ? 6 : 12, 2); if (value) this.floatText(`+${fmt(value)}`, s.x, 1, s.z, 'scrap');
    if (this.selected?.ref === s) this.selected = null;
    if (quiet) { this.fieldsDirty = true; if (Math.random() < 0.4) this.addShake(0.08); }
    return value;
  }
  sellSelected() {
    const sel = this.selected; if (!sel) return;
    if (sel.kind === 'lamp' || sel.kind === 'mine' || sel.kind === 'structure') { this.sellThing(sel); this.selected = null; this.openPanel(null); this.fieldsDirty = true; this.updateHud(true); this.persist(); }
  }

  // Hatches and barricades in bulk (Mando → Muros): +1 to all, or all up to the best one, lowest first, as far as the scrap goes.
  massHatch(mode) {
    const max = M.hatchMax(this.save), list = [...this.hatches.values()]; if (!list.length) return;
    const target = Math.min(max, Math.max(...list.map(h => h.lvl)));
    let n = 0, spent = 0;
    for (const h of list.slice().sort((a, b) => a.lvl - b.lvl)) {
      let to = mode === 'top' ? target : Math.min(max, h.lvl + 1);
      while (to > h.lvl && M.hatchInvested(to) - M.hatchInvested(h.lvl) > this.save.scrap) to--;
      if (to <= h.lvl) continue;
      const c = M.hatchInvested(to) - M.hatchInvested(h.lvl), f = h.broken ? 1 : h.hp / h.maxHp; this.save.scrap -= c; spent += c; n++;
      h.lvl = to; h.maxHp = M.hatchHp(h.lvl, this.save.research, this.save.perks, this.save); h.hp = h.maxHp * f; h.broken = false; this.burst(h.cx, 0.8, h.cz, 0xf2c14e, 12, 2);
    }
    if (n) { this.save.stats.mass++; this.sound.build(); this.toast(`${n} compuerta${n > 1 ? 's' : ''} reforzada${n > 1 ? 's' : ''} · ${fmt(spent)} de chatarra.`); this.renderNext(); this.updateHud(true); this.persist(); }
    else this.toast(list.every(h => h.lvl >= max) ? `Todas al máximo de ahora (nivel ${max}): sube con las oleadas e Ingeniería.` : 'Te falta chatarra.');
    this.openPanel('mando');
  }
  repairHatches() {
    let n = 0, spent = 0;
    for (const h of [...this.hatches.values()].filter(h => h.broken || h.hp < h.maxHp).sort((a, b) => (b.broken ? 1 : 0) - (a.broken ? 1 : 0))) {
      const c = this.repairCostOf({ kind: 'hatch', ref: h }); if (!c || this.save.scrap < c) continue;
      this.save.scrap -= c; spent += c; this.fix({ kind: 'hatch', ref: h }); n++;
    }
    this.toast(n ? `${n} compuerta${n > 1 ? 's' : ''} reparada${n > 1 ? 's' : ''} · ${fmt(spent)} de chatarra.` : 'Nada que reparar (o te falta chatarra).'); if (n) { this.updateHud(true); this.persist(); }
    this.openPanel('mando');
  }
  massWall(mode) {
    const max = this.wallMax(), list = this.structures.filter(x => x.type === 'wall' && !x.dead); if (!list.length) return;
    const target = Math.min(max, Math.max(...list.map(x => x.lvl)));
    let n = 0, spent = 0;
    for (const x of list.slice().sort((a, b) => a.lvl - b.lvl)) {
      if (mode === 'low' && n) break;
      let to = mode === 'top' ? target : Math.min(max, x.lvl + 1);
      while (to > x.lvl && M.invested('wall', to) - M.invested('wall', x.lvl) > this.save.scrap) to--;
      if (to <= x.lvl) continue;
      const c = M.invested('wall', to) - M.invested('wall', x.lvl); this.save.scrap -= c; spent += c; n++;
      const st = M.structureStats('wall', to, this.save.research, this.save), f = x.hp / x.maxHp; x.lvl = to; x.maxHp = st.hp; x.hp = st.hp * f; V.setLevel(x.mesh, x.lvl);
    }
    if (n) { this.save.stats.mass++; this.sound.build(); this.toast(`${n} barricada${n > 1 ? 's' : ''} reforzada${n > 1 ? 's' : ''} · ${fmt(spent)} de chatarra.`); this.updateHud(true); this.persist(); }
    else this.toast(list.every(x => x.lvl >= max) ? 'Todas al máximo de ahora.' : 'Te falta chatarra.');
    this.openPanel('mando');
  }
  wallsHtml(btn) {
    const s = this.save, hs = [...this.hatches.values()], hmax = M.hatchMax(s), walls = this.structures.filter(x => x.type === 'wall');
    const hTop = hs.length ? Math.min(hmax, Math.max(...hs.map(h => h.lvl))) : 0, hMin = hs.length ? Math.min(...hs.map(h => h.lvl)) : 0;
    const hUp = hs.filter(h => h.lvl < hmax).reduce((t, h) => t + M.hatchUpgradeCost(h.lvl), 0), hTo = hs.reduce((t, h) => t + Math.max(0, M.hatchInvested(hTop) - M.hatchInvested(h.lvl)), 0);
    const hRep = hs.reduce((t, h) => t + (h.broken || h.hp < h.maxHp ? this.repairCostOf({ kind: 'hatch', ref: h }) : 0), 0), broken = hs.filter(h => h.broken).length;
    const wmax = this.maxLvl(), live = walls.filter(x => !x.dead), wTop = live.length ? Math.min(wmax, Math.max(...live.map(x => x.lvl))) : 0, wMin = live.length ? Math.min(...live.map(x => x.lvl)) : 0;
    const wUp = live.filter(x => x.lvl < wmax).reduce((t, x) => t + M.upgradeCost('wall', x.lvl), 0), wTo = live.reduce((t, x) => t + Math.max(0, M.invested('wall', wTop) - M.invested('wall', x.lvl)), 0);
    const hRows = hs.slice().sort((a, b) => a.lvl - b.lvl).map(h => `<div class="dv-unit ${h.broken ? 'dead' : h.hp < h.maxHp * 0.5 ? 'hurt' : ''}"><span class="dot" style="background:#f2c14e"></span><div class="who"><b>${esc(h.def.name)}</b><small>niv. ${h.lvl} / ${hmax}${h.broken ? ' · <em>rota</em>' : ` · ${Math.round((h.hp / h.maxHp) * 100)} %`}</small></div>
      <span class="val">${fmt(h.maxHp)}<small>de vida</small></span></div>`).join('');
    return `<p class="dv-meta">Los Vítreos que entran andando tienen que romper compuertas y barricadas: mientras lo hacen están quietos delante de tus torretas y no les pegan a ellas. Las compuertas no sufren el desgaste de los Vítreos tardíos; las barricadas sí (son estructuras).</p>
      <h4>Compuertas · ${hs.length} · niveles ${hMin === hTop ? hTop : `${hMin}–${hTop}`}${broken ? ` · ${broken} rotas` : ''}</h4>
      <div class="dv-bigacts">${btn('mhatch', 'Todas +1', hUp ? cost(hUp) : '', hUp > 0 && s.scrap >= Math.min(...hs.filter(h => h.lvl < hmax).map(h => M.hatchUpgradeCost(h.lvl)), Infinity), 'primary', 'up')}
        ${hMin < hTop ? btn('mhatch', `Todas al nivel ${hTop}`, cost(hTo), s.scrap >= Math.min(...hs.filter(h => h.lvl < hTop).map(h => M.hatchUpgradeCost(h.lvl))), '', 'top') : ''}
        ${hRep ? btn('mhrep', 'Reparar compuertas', cost(hRep), s.scrap > 0) : ''}</div>
      <p class="dv-meta">Tope ahora: nivel ${hmax} (sube cada 5 oleadas y con Ingeniería).</p>${hRows}
      <h4>Barricadas · ${live.length}${live.length ? ` · niveles ${wMin === wTop ? wTop : `${wMin}–${wTop}`}` : ''}</h4>
      ${live.length ? `<div class="dv-bigacts">${btn('mwall', 'Todas +1', wUp ? cost(wUp) : '', wUp > 0 && s.scrap >= Math.min(...live.filter(x => x.lvl < wmax).map(x => M.upgradeCost('wall', x.lvl)), Infinity), 'primary', 'up')}
        ${wMin < wTop ? btn('mwall', `Todas al nivel ${wTop}`, cost(wTo), s.scrap >= Math.min(...live.filter(x => x.lvl < wTop).map(x => M.upgradeCost('wall', x.lvl))), '', 'top') : ''}</div>` : '<p class="dv-meta">No tienes barricadas. Se ponen con la tecla 9 (arrastra para hacer una línea).</p>'}`;
  }
  hatchUpgrade(h) {
    if (!h || h.lvl >= M.hatchMax(this.save)) return;
    const c = M.hatchUpgradeCost(h.lvl);
    if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= c; const f = h.broken ? 1 : h.hp / h.maxHp; h.lvl++; h.maxHp = M.hatchHp(h.lvl, this.save.research, this.save.perks, this.save); h.hp = h.maxHp * f; h.broken = false;
    this.burst(h.cx, 0.8, h.cz, 0xf2c14e, 20, 2); this.sound.build(); this.openPanel('select'); this.renderNext(); this.updateHud(true); this.persist();
  }
  dock(id) {
    if (this.mission) { this.toast('Eso se hace en la Lázaro, no en una misión.'); return; }
    const mod = M.MODULES[id]; if (!mod || M.moduleState(this.save, id) !== 'available') return;
    if (this.phase !== 'build') { this.toast('Los módulos se acoplan entre oleadas.'); return; }
    const dc = M.dockCost(id, this.save); if (this.save.scrap < dc) { this.toast('Te falta chatarra.'); return; }
    this.serialise();
    this.save.scrap -= dc; this.save.modules[id] = 1; this.save.machines[id] = 1;
    this.addMachine(id, mod.machine); this.buildStation(id); this.syncFacilities(); this.sound.boom(); this.focusOn(mod.machine[0], mod.machine[1], 2.2); this.letterbox(2.2);
    this.banner(`${mod.name.toUpperCase()} ACOPLADO`, mod.text);
    this.checkAchievements(); this.openPanel('station'); this.renderTools(); this.renderNext(); this.updateHud(true); this.persist();
  }
  upgradeModule(id) {
    if (this.mission) { this.toast('Eso se hace en la Lázaro, no en una misión.'); return; }
    const lvl = M.moduleLevel(this.save, id); if (!lvl || lvl >= M.MODULE_MAX) return;
    const c = M.moduleCost(id, lvl);
    if (this.save.scrap < c.scrap || this.save.shards < c.shards) { this.toast('No te llega para mejorar el módulo.'); return; }
    this.save.scrap -= c.scrap; this.save.shards -= c.shards; this.save.modules[id] = lvl + 1;
    const m = this.machines.find(m => m.id === id); if (m) this.burst(m.x, 1, m.z, 0xf2c14e, 30, 3);
    this.sound.build(); this.banner(`${M.MODULES[id].name.toUpperCase()} · NIVEL ${lvl + 1}`, ''); this.openPanel(this.panel); this.renderTools(); this.updateHud(true); this.persist();
  }
  upgradeReactor() {
    if (this.mission) { this.toast('Eso se hace en la Lázaro, no en una misión.'); return; }
    const lvl = this.save.reactor; if (lvl >= M.REACTOR_MAX) return;
    const c = M.reactorCost(lvl);
    if (this.save.scrap < c.scrap || this.save.shards < c.shards) { this.toast('No te llega para mejorar el reactor.'); return; }
    this.save.scrap -= c.scrap; this.save.shards -= c.shards; this.save.reactor++;
    const f = this.coreHp / this.coreMax; this.coreMax = M.coreMaxHp(this.save); this.coreHp = this.coreMax * f;
    this.explosionFx(0, 0, 2, 0x3ff0d0, 1.5); this.focusOn(0, 0, 1.2); this.reactorPulse = 1; this.sound.build(); this.banner(`REACTOR · NIVEL ${this.save.reactor}`, '+5 de energía y +30 % de vida');
    this.openPanel(this.panel); this.renderTools(); this.updateHud(true); this.persist();
  }
  refreshStats() {
    const s = this.save, rs = s.research;
    for (const x of this.structures) { const st = M.structureStats(x.type, x.lvl, rs, s, x.fu), f = x.hp / x.maxHp; x.maxHp = st.hp; x.hp = st.hp * f; }
    for (const h of this.hatches.values()) { const f = h.hp / h.maxHp; h.maxHp = M.hatchHp(h.lvl, rs, s.perks, s); h.hp = h.maxHp * f; }
    for (const r of this.robots) { const st = M.robotStats(r.type, rs, s), f = r.hp / r.maxHp; r.maxHp = st.hp; r.hp = st.hp * f; }
    const f = this.coreHp / this.coreMax; this.coreMax = M.coreMaxHp(s); this.coreHp = this.coreMax * f;
    for (const l of this.lamps) { l.range = M.structureStats('lamp', 1, rs).range; this.scene.remove(l.pool); l.pool = V.lightPool(0xfff1c0, l.range, 0.32, true); l.pool.userData.cull = l.range + 1; l.pool.userData.still = true; l.pool.position.set(l.x, 0.02, l.z); this.scene.add(l.pool); }
  }
  research(id) {
    setTimeout(() => this.dressMarine(), 60);
    const s = this.save, lvl = s.research[id] || 0, lab = M.moduleLevel(s, 'lab'), r = M.RESEARCH[id];
    if (!this.machineOk('lab')) { this.toast('Necesitas el laboratorio acoplado y en marcha.'); return; }
    if (r.wave && s.wave + 1 < r.wave) { this.toast(`Se desbloquea en la oleada ${r.wave}.`); return; }
    if (lvl >= M.researchCap(id, lab, s.wave + 1)) { this.toast('Mejora el laboratorio para seguir investigando esto.'); return; }
    const c = M.researchCost(id, lvl); if (s.shards < c) { this.toast('Te faltan esquirlas.'); return; }
    s.shards -= c; s.research[id] = lvl + 1; this.syncFacilities();
    this.refreshStats(); this.sound.build(); this.checkAchievements(); this.openPanel(this.panel === 'mando' ? 'mando' : 'lab'); this.renderTools(); this.renderAbilities(); this.updateHud(true); this.persist();
  }
  buyPerk(id) {
    this.toast('El legado ya se aplica solo con tu récord.'); return;
    const s = this.save, lvl = s.perks[id] || 0, p = M.PERKS[id]; if (!p || lvl >= p.max) return;
    const c = M.perkCost(id, lvl); if (s.memory < c) { this.toast('Te faltan recuerdos.'); return; }
    s.memory -= c; s.perks[id] = lvl + 1;
    if (id === 'herencia') s.scrap += 250; if (id === 'archivista') s.shards += 3; if (id === 'contactos') s.favor += 2;
    if (id === 'arsenal') Object.assign(s.research, { lanzallamas: 1, arco: 1, mortero: 1 });
    if (id === 'escolta' && this.robots.length < Math.max(1, M.robotCap(s))) this.addRobot('soldier', this.player.pos, 'follow');
    this.refreshStats(); this.sound.build(); this.checkAchievements(); this.openPanel('legado'); this.renderTools(); this.updateHud(true); this.persist();
  }
  // Levels offered when buying a robot: 1, the level of your best robot of that kind (or of any kind), and the top the workshop allows.
  robotBuyLevels(type) {
    const max = this.robotMax(), same = Math.max(0, ...this.robots.filter(r => r.type === type).map(r => r.lvl), ...(this.fallen || []).filter(r => r.type === type).map(r => r.lvl)), any = Math.max(0, ...this.robots.map(r => r.lvl));
    return [...new Set([1, Math.min(max, same || any), Math.min(max, Math.max(same, any, 1))].filter(l => l >= 1))].sort((a, b) => a - b).slice(0, 3);
  }
  fallenCost() { return Math.ceil((this.fallen || []).reduce((t, r) => t + M.robotInvested(r.type, r.lvl, r.spec), 0) * M.rebuildK(this.save.research)); }
  rebuyFallen(auto = false) {
    if (this.mission) { if (!auto) this.toast('Los robots se reponen en la Lázaro, no en una misión.'); return; }
    const cap = M.robotCap(this.save); let n = 0, why = '';
    for (const f of [...(this.fallen || [])]) {
      const c = Math.ceil(M.robotInvested(f.type, f.lvl, f.spec) * M.rebuildK(this.save.research));
      if (this.robots.length >= cap) { why = `el taller ya tiene ${cap} robots (súbelo para tener más)`; break; }
      // Putting back a fallen robot never needs free energy (César, December 2026): you may go over the reactor for a while;
      // only new robots and new buildings wait until the reactor catches up.
      if (this.save.scrap < c) { why = `falta chatarra (${fmt(c)} para ${M.ROBOTS[f.type].name.toLowerCase()})`; continue; }
      this.save.scrap -= c; const m = this.machines.find(m => m.id === 'taller'), at = m ? new THREE.Vector3(m.x, 0, m.z + 1.2) : this.player.pos.clone(), r = this.addRobot(f.type, at, f.mode, 1, f);
      if (f.mode === 'patrol' || f.mode === 'guard') r.post = { ...f.post }; this.fallen = this.fallen.filter(x => x !== f); n++;
    }
    if (n) { this.sound.build(); this.toast(`${auto ? 'Reconstrucción: ' : ''}${n} robot${n > 1 ? 's' : ''} de vuelta.${why ? ` El resto no: ${why}.` : ''}${this.powerFree() < 0 ? ' Vas por encima de la energía del reactor: no podrás construir ni fabricar nada nuevo hasta mejorarlo.' : ''}`); this.updateHud(true); this.persist(); } else if (!auto) this.toast(why ? `No se puede: ${why}.` : 'No hay robots caídos que reponer.');
    if (auto) return;
    if (this.panel) this.openPanel(this.panel);
  }
  buildRobot(type, lvl = 1, like = null) { // like: the robot it copies (speciality and orders too)
    const def = M.ROBOTS[type];
    if (like && this.mission) { this.toast('Los robots se fabrican en la Lázaro, no en una misión.'); return; }
    if (!this.machineOk('taller')) { this.toast('Necesitas el taller acoplado y en marcha.'); return; }
    if (def.research && !this.save.research[def.research]) { this.toast('Primero investígalo en el laboratorio.'); return; }
    if (this.robots.length >= M.robotCap(this.save)) { this.toast(`Tope de ${M.robotCap(this.save)} robots: sube el taller (uno más cada 2 niveles) o investiga Hangar de robots (+2 por nivel).`); return; }
    if (def.power > this.powerFree()) { this.toast('Sin energía: mejora el reactor.'); return; }
    lvl = clamp(Math.floor(lvl) || 1, 1, this.robotMax());
    const spec = like && lvl >= M.ROBOT_SPEC_LEVEL ? like.spec : null, price = M.robotInvested(type, lvl, spec);
    if (this.save.scrap < price) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= price;
    const m = this.machines.find(m => m.id === 'taller'), r = this.addRobot(type, new THREE.Vector3(m.x, 0, m.z + 1.2), like?.mode || 'follow', 1, { lvl, spec, zone: like?.zone || null });
    if (like) { if (like.post) r.post = { ...like.post }; this.toast(`${M.ROBOTS[type].name} nivel ${lvl} fabricado: sale del taller con las mismas órdenes.`); }
    this.burst(r.pos.x, 0.8, r.pos.z, 0xff9a3c, 16, 2); this.sound.build(); this.checkAchievements(); this.openPanel(this.panel === 'mando' ? 'mando' : like ? 'select' : 'taller'); this.updateHud(true); this.persist();
  }
  robotLabel(r) { return r.name || `${M.ROBOTS[r.type].name} ${this.robots.filter(x => x.type === r.type).indexOf(r) + 1}`; }
  renameRobot() {
    const r = this.selected?.ref; if (!r || this.selected.kind !== 'robot') return;
    const input = this.el.panel.querySelector('[data-rname]'); r.name = M.cleanName(input?.value || '');
    this.toast(r.name ? `Ahora se llama ${r.name}.` : 'Nombre borrado.'); this.openPanel('select'); this.persist();
  }
  upgradeRobot() {
    const r = this.selected?.ref; if (!r || this.selected.kind !== 'robot') return;
    if (r.lvl >= this.robotMax()) { this.toast('Mejora el taller para subir más a tus robots.'); return; }
    const c = M.robotUpgradeCost(r.type, r.lvl); if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    const before = this.robotStatsOf(r);
    this.save.scrap -= c; const f = r.hp / r.maxHp; r.lvl++; const st = this.robotStatsOf(r); r.maxHp = st.hp; r.hp = st.hp * f;
    this.upgradeNote(this.robotLabel(r), r.lvl, before, st, this.robotRows()); V.robotLook?.(r.mesh, r.type, r.lvl, r.spec);
    this.robotRing(r); this.ringFx(r.pos.x, 0.2, r.pos.z, 0x55f0ff, 1.4, 0.4); this.burst(r.pos.x, 0.8, r.pos.z, 0x55f0ff, 16, 2.5); this.sound.build();
    if (r.lvl === M.ROBOT_SPEC_LEVEL && M.ROBOT_SPECS[r.type]) this.toast(`${M.ROBOTS[r.type].name}: ya puede especializarse.`);
    this.openPanel('select'); this.updateHud(true); this.persist();
  }
  specRobot(spec) {
    const r = this.selected?.ref; if (!r || this.selected.kind !== 'robot' || r.spec || r.lvl < M.ROBOT_SPEC_LEVEL || !M.ROBOT_SPECS[r.type]?.[spec]) return;
    const c = M.robotSpecCost(r.type); if (this.save.scrap < c) { this.toast('Te falta chatarra.'); return; }
    this.save.scrap -= c; const f = r.hp / r.maxHp; r.spec = spec; const st = this.robotStatsOf(r); r.maxHp = st.hp; r.hp = st.hp * f; V.robotLook?.(r.mesh, r.type, r.lvl, r.spec);
    this.robotRing(r); this.explosionFx(r.pos.x, r.pos.z, 0.6, 0xf2c14e, 0.8); this.sound.build(); this.unlock('especialista');
    this.toast(`${M.ROBOTS[r.type].name} ${M.ROBOT_SPECS[r.type][spec].name.toLowerCase()} listo.`);
    this.openPanel('select'); this.updateHud(true); this.persist();
  }
  // Share the robots out over the big rooms (never corridors or small ones): as many of each kind in every room as there are to go round, the strongest
  // first, and what is left over goes on where the kind before stopped, so no room ends up with two more than another. The bodyguard stays with you.
  spreadRobots() {
    const list = this.robots.filter(r => r.type !== 'aegis'); if (!list.length) return;
    const hot = new Set([...this.hatches.values()].filter(h => h.warn).map(h => h.def.area)), touched = a => [...this.hatches.values()].some(h => h.warn && dist2d(h.cx - clamp(h.cx, M.AREAS[a].x0, M.AREAS[a].x1), h.cz - clamp(h.cz, M.AREAS[a].z0, M.AREAS[a].z1)) < 8);
    let zones = this.bigZones().filter(a => this.zoneTiles(a).length); if (!zones.length) zones = ['reactor']; zones.sort((a, b) => (hot.has(b) || touched(b)) - (hot.has(a) || touched(a)));
    const kinds = new Map(); for (const r of list) { const k = r.type; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(r); }
    let i = 0; const seat = {}; for (const l of kinds.values()) for (const r of l.sort((a, b) => (a.spec || '').localeCompare(b.spec || '') || b.lvl - a.lvl)) { const z = zones[i++ % zones.length]; (seat[z] ||= []).push(r); }
    for (const [z, l] of Object.entries(seat)) { // each one keeps a different corner of its room
      const a = M.AREAS[z], cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, tiles = this.zoneTiles(z), used = new Set();
      l.forEach((r, k) => { const t = k * 2.4, q = Math.sqrt((k + 0.5) / l.length) * 0.7, x = cx + Math.cos(t) * q * (a.x1 - a.x0) / 2, y = cz + Math.sin(t) * q * (a.z1 - a.z0) / 2; let best = null, bd = 1e9; for (const o of tiles) { const d = dist2d(o.x - x, o.z - y) + (used.has(o) ? 4 : 0); if (d < bd) { bd = d; best = o; } } used.add(best); r.mode = 'patrol'; r.zone = z; r.post = { x: best.x, z: best.z }; });
    }
    this.toast(zones.length > 1 ? `${list.length} robots repartidos por igual en ${zones.length} salas grandes: ${zones.map(z => this.zoneName(z)).join(', ')}.` : `Robots en ${this.zoneName(zones[0])}.`); this.persist();
    if (this.panel) this.openPanel(this.panel);
  }
  dismantleRobot() {
    const r = this.selected?.ref; if (!r || this.selected.kind !== 'robot') return;
    const value = Math.floor(M.robotInvested(r.type, r.lvl, r.spec) * (M.freeSell(this.save) ? 1 : r.hp / r.maxHp));
    this.save.scrap += value; this.scene.remove(r.mesh); this.robots = this.robots.filter(x => x !== r);
    this.floatText(`+${fmt(value)}`, r.pos.x, 1, r.pos.z, 'scrap'); this.selected = null; this.openPanel(null); this.updateHud(true); this.persist();
  }
  order(r, mode, at) {
    if (!r) return;
    if (mode === 'patrol') {
      const zone = typeof at === 'string' ? at : this.zoneOf(at.x, at.z); if (!zone) return;
      let post = typeof at === 'string' ? null : { x: at.x, z: at.z };
      if (!post) { const a = M.AREAS[zone], cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, t = this.zoneTiles(zone).slice().sort((p, q) => dist2d(p.x - cx, p.z - cz) - dist2d(q.x - cx, q.z - cz))[0]; post = t ? { x: t.x, z: t.z } : { x: r.pos.x, z: r.pos.z }; }
      r.zone = zone; r.post = post;
    }
    r.mode = mode; if (mode === 'guard') r.post = { x: at.x, z: at.z };
    if (this.selected?.ref === r) this.openPanel('select');
    this.persist();
  }
  orderAll(mode) {
    if (!this.robots.length) return;
    for (const r of this.robots) { r.mode = mode; if (mode === 'guard') r.post = { x: r.pos.x, z: r.pos.z }; }
    if (this.panel) this.openPanel(this.panel);
    this.toast(mode === 'follow' ? 'Robots: seguidme.' : 'Robots: quietos y vigilad donde estáis.'); this.persist();
  }
  playerMax() { return PLAYER.hp * M.playerHpK(this.save); }
  // Modules and the reactor shoot at whatever comes close once they are upgraded enough.
  updateBuiltInGuns(dt) {
    const guns = [...this.machines.filter(m => !m.dead).map(m => ({ ref: m, id: m.id, x: m.x, z: m.z, y: 1.4 })), { ref: this.reactorGun ||= { dmg: 0, kills: 0 }, id: 'reactor', x: 0, z: 0, y: 2.4 }];
    for (const g of guns) {
      const gun = M.moduleGun(this.save, g.id); if (!gun) continue;
      const r = g.ref; if ((r.gunCool = (r.gunCool || 0) - dt) > 0) continue;
      const e = this.coreIn({ x: g.x, z: g.z }, gun.range) || this.nearestEnemy({ x: g.x, z: g.z }, gun.range); if (!e) continue;
      r.gunCool = 1 / gun.rate; this.by = r;
      const d = new THREE.Vector3(e.pos.x - g.x, 0, e.pos.z - g.z).normalize();
      this.shoot(new THREE.Vector3(g.x + d.x * 0.8, g.y, g.z + d.z * 0.8), d.multiplyScalar(30), gun.dmg, 'turret', g.id === 'reactor' ? 0x3ff0d0 : 0xffd060, 0.4);
    }
    this.by = null;
  }
  // During a wave: the air (purifier) and the fleet squads from the tower.
  updateStationLife(dt) {
    const ox = this.machines.find(m => m.id === 'oxigeno');
    if (ox) {
      this.oxygen = ox.dead ? Math.max(0, (this.oxygen ?? 1) - dt / M.OXYGEN_SECS) : Math.min(1, (this.oxygen ?? 1) + dt / 5);
      if (this.oxygen <= 0) {
        const k = M.SUFFOCATE * dt;
        for (const a of [...this.allies]) this.damageAlly(a, a.maxHp * k);
        if ((this.oxyWarnT = (this.oxyWarnT || 0) - dt) <= 0) { this.oxyWarnT = 4; this.vignette('120,200,255', 0.45); this.toast('Sin oxígeno: no puedes disparar, tus robots se apagan y los marines se ahogan. Repara el purificador del invernadero.'); }
      }
    } else this.oxygen = 1;
    if (M.chapelK(this.save) > 1 && this.coreHp < this.coreMax) this.healCore(this.coreMax * 0.0012 * dt); // the chapel's altar
    if (this.detachPlan && !this.detach && !this.dv && this.waveT >= this.detachAt - DETACH_FALL) this.detachMeteor();
    if (this.detachPlan && !this.detach && this.waveT >= this.detachAt) this.doDetach();
    this.noAir = (this.oxygen ?? 1) <= 0;
    const tower = this.machines.find(m => m.id === 'radio');
    if (tower && !tower.dead && M.moduleLevel(this.save, 'radio')) {
      this.squadT = (this.squadT ?? 12) - dt;
      if (this.squadT <= 0) { this.squadT = M.squadEvery(this.save) * (0.8 + Math.random() * 0.4); this.sendShip(false, true); }
    }
  }
  // Facilities appear in their area as soon as their module is docked and their research done.
  // The crystal garden round the purifier only grows once Hidroponía is researched.
  showGarden() { const m = this.machines.find(x => x.id === 'oxigeno'); for (const pl of m?.mesh.userData.parts?.plants || []) pl.visible = (this.save.research.hidroponia || 0) > 0; }
  syncFacilities() {
    this.showGarden();
    if (this.mission) return;
    for (const [id, f] of Object.entries(M.FACILITIES)) if (M.facilityOn(this.save, id) && !this.machines.some(m => m.id === id)) {
      this.addMachine(id, f.at, 1); this.explosionFx(f.at[0], f.at[1], 1.5, 0x6dff9c, 0.6); this.banner(f.name.toUpperCase(), f.text, 'ok'); this.focusOn(f.at[0], f.at[1], 1.6);
      this.clearFootprint();
    }
  }
  // Whatever stood where a new machine goes is moved to the nearest free tile (or paid back): nothing is lost.
  clearFootprint() {
    const foot = M.machineFootprint(this.save); let moved = 0;
    for (const st of this.structures) {
      if (!foot.has(M.tileKey(st.x, st.z))) continue;
      const t = M.freeTileNear(this.saveLike(st), st.x, st.z);
      if (t) { st.x = t.x; st.z = t.z; st.mesh.position.set(t.x, 0, t.z); if (st.scaf) st.scaf.position.set(t.x, 0, t.z); moved++; }
      else { this.save.scrap += M.invested(st.type, st.lvl, st.fu); this.scene.remove(st.mesh); if (st.scaf) this.scene.remove(st.scaf); this.structures = this.structures.filter(x => x !== st); }
    }
    if (moved) { this.fieldsDirty = true; this.toast(`${moved} estructura${moved > 1 ? 's' : ''} apartada${moved > 1 ? 's' : ''} para dejar sitio a la máquina.`); }
    this.persist();
  }
  machineOk(id) { const m = this.machines.find(m => m.id === id); return Boolean(m && !m.dead); }

  // ---------------- Abilities ----------------
  abilityReady(id) { const a = M.ABILITIES[id]; if (a.open) return !this.raid && !this.mission && M.isOpen(this.save, a.open); return !(a.research && !this.save.research[a.research]); }
  abilityVisible(id) { const a = M.ABILITIES[id]; if (a.open) return this.abilityReady(id); if (!a.research) return true; const r = M.RESEARCH[a.research]; return Boolean(this.save.research[a.research]) || !r.wave || this.save.wave + 1 >= r.wave; }
  abilityCool(id) { return M.ABILITIES[id].cool * M.coolK(this.save, id); }
  abilityTarget(range) {
    if (this.helmet?.on) return this.helmet.point(range);
    if (!this.touch && this.mouse.inside) { const t = this.hoverTile(); if (t) { const p = this.player.pos, v = new THREE.Vector3(t.point.x - p.x, 0, t.point.z - p.z); if (v.length() > range) v.setLength(range); return p.clone().add(v); } }
    // On touch, aim at the biggest crowd near you.
    let best = null, bc = 0;
    for (const e of this.enemies) { if (!this.targetable(e, this.player.pos, range)) continue; const c = this.enemies.reduce((n, o) => n + (dist2d(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 2.5 ? 1 : 0), 0); if (c > bc) { bc = c; best = e; } }
    return best ? best.pos.clone() : null;
  }
  useAbility(id) {
    if (M.ABILITIES[id].open && !this.abilityReady(id)) return;
    if (this.raid) { this.raid.ability(id); return; }
    if (this.helmet?.on && this.phase==='build') { this.helmet.exit(); }
    if (this.phase === 'build' && M.GEAR[id] && this.abilityReady(id)) { this.gearPick = id; this.openPanel('equipo'); return; } // between waves: its card in Equipo
    if (!this.playing() || this.player.dead || this.phase !== 'wave') { if (this.phase === 'build') this.toast('Las habilidades se usan durante las oleadas.'); return; }
    if (!this.abilityReady(id)) { const r = M.RESEARCH[M.ABILITIES[id].research]; this.toast(`${M.ABILITIES[id].name}: investígalo en el laboratorio${r.wave ? ` (desde la oleada ${r.wave})` : ''}.`); return; }
    if (this.cool[id] > 0) return;
    if (this.noAir) { this.toast('Sin oxígeno no hay habilidades: repara el purificador.'); return; }
    if (M.pactFlag(this.save, 'mute')) { this.toast('Voto de silencio: el pacto no te deja usar habilidades.'); return; }
    const p = this.player.pos, dmgBase = M.playerDamage(this.save) * Math.pow(M.MULT.explosivos, this.save.research.explosivos || 0) * Math.pow(1.065, this.save.wave);
    const used = id === 'timestop' ? FR.timestop(this) : id === 'mecha' ? FR.mecha(this) : id === 'cage' ? this.tamer.throwCage() : GE.use(this, id); if (used === false) return; if (this.helmet?.on) this.helmet.hands.gesture('cast');
    if (id === 'supernova') {
      this.novaKills = 0; this.addShake(1.6); this.punch(0.4); this.slowmo(0.3, 1.2); this.flashScreen('#ffffff', 1); this.sound.boom(); this.ringFx(p.x, 0.5, p.z, 0xffffff, 18, 1.2); this.debris(p.x, 1, p.z, 0xffffff, 40, 10); this.flashLight.position.set(p.x, 3, p.z); this.flashLight.intensity = 80; this.flashLight.color.set(0xfff0d0);
      for (const e of [...this.enemies]) if (e.state !== 'approach' && dist2d(e.pos.x - p.x, e.pos.z - p.z) < 18) this.hitEnemy(e, dmgBase * 400, 'nova');
      if (this.novaKills >= 100) this.unlock('nova');
    }
    this.cool[id] = this.abilityCool(id); this.retos.used1(); this.renderAbilities();
  }
  // ---------------- Fleet, radio and missions ----------------
  landingPoint() {
    if (this.mission) { const a = M.AREAS[M.MISSIONS[this.mission.id].areas.find(x => M.AREAS[x].wide)]; return { x: Math.round((a.x0 + a.x1) / 2), z: Math.round((a.z0 + a.z1) / 2) + 2 }; }
    return M.moduleLevel(this.save, 'radio') ? { x: -22, z: -29 } : { x: -13, z: 5 };
  }
  // A hostile ship docks against the hull, blows a hole and lets its squad in.
  boardingShip(b) {
    const h = this.hull[Math.floor(Math.random() * this.hull.length)]; if (!h) return;
    const at = { x: h.x + h.nx * 2.6, z: h.z + h.nz * 2.6 }, mesh = V.dropship(); mesh.scale.setScalar(1.15);
    mesh.traverse(o => { if (o.isMesh && o.material?.color && !o.material.vertexColors) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(b.faction === 'pirates' ? 0xff7a6a : 0xfff0c0)); } });
    mesh.position.set(at.x + 30, 9, at.z - 30); mesh.rotation.y = Math.atan2(-30, 30); this.scene.add(mesh);
    this.ships.push({ mesh, at, t: 0, phase: 'in', dropped: false, hostile: b, hull: h });
    this.sound.alarm(); this.whisper(b.faction === 'pirates' ? 'VERA: Firma de nave sin identificar… ¡Piratas! Van a abordarnos.' : 'RADIO: …el cristal os reclama… abrid las puertas, hermanos… — VERA: Es la Iglesia. Vienen a por nosotros.');
    this.ringFx(h.x, 0.2, h.z, b.faction === 'pirates' ? 0xff4a4a : 0xffe8a0, 2.5, 1.2);
  }
  boardSquad(sh) {
    this.note(sh.hostile.faction === 'pirates' ? 'Abordaje pirata' : sh.hostile.faction === 'church' ? 'Entra la Iglesia del Cristal' : `Llega la fragata de ${sh.hostile.from || 'otro jugador'}`, 'warn');
    const h = sh.hull, b = sh.hostile;
    if (!this.holes.has(`${h.x},${h.z},${h.nx},${h.nz}`)) this.addHole(h.x, h.z, h.nx, h.nz, true);
    this.explosionFx(h.x, h.z, 1.6, b.faction === 'pirates' ? 0xff6a3a : 0xfff0c0, 0.8);
    b.squad.forEach((type, i) => { const e = this.spawn({ type }, new THREE.Vector3(h.x - h.nx * (1 + (i % 3) * 0.4) + h.nz * ((i % 3) - 1) * 0.5, 0, h.z - h.nz * (1 + (i % 3) * 0.4) + h.nx * ((i % 3) - 1) * 0.5)); e.state = 'inside'; });
    this.toast(b.faction === 'pirates' ? `¡Abordaje pirata! ${b.squad.length} asaltantes dentro.` : `¡La Iglesia del Cristal ha entrado! ${b.squad.length} fieles dentro.`);
  }
  sendShip(paid, squad = false) {
    const at = this.landingPoint(), mesh = V.dropship(); mesh.position.set(at.x + 30, 9, at.z - 30); mesh.rotation.y = Math.atan2(-30, 30); this.scene.add(mesh);
    this.ships.push({ mesh, at, t: 0, phase: 'in', dropped: false, paid, squad });
    this.save.stats.ships++; this.unlock('aliados'); if (this.save.stats.ships >= 50) this.unlock('hermanos');
    this.whisper(M.WHISPERS.fleet[Math.floor(Math.random() * M.WHISPERS.fleet.length)]);
  }
  spawnAlly(x, z, k = 1, kind = 'fusilero') {
    // k: 1 for an ordinary fleet marine, or a squad marine's own stats ({ dmg, hp }).
    const sq = typeof k === 'object' ? k : null; if (sq) k = 2;
    const st = M.allyStats(this.save, this.save.wave + 1), t = TRADES[kind] || TRADES.fusilero, mesh = V.bake(dress(V.marine(t.armor, t.accent), kind)); mesh.userData.cull = 4; mesh.position.set(x, 0, z); this.scene.add(mesh); mesh.scale.setScalar(k > 1 ? 1.15 : 1);
    const a = { pos: new THREE.Vector3(x, 0, z), home: { x, z }, kind, hp: (sq ? sq.hp : st.hp * k) * t.hp, maxHp: (sq ? sq.hp : st.hp * k) * t.hp, dmg: (sq ? sq.dmg : st.dmg * k) * t.dmg, rate: st.rate * t.rate, range: t.range, speed: t.speed, cool: Math.random(), mesh, dir: new THREE.Vector3(0, 0, 1), seed: Math.random(), moving: false, firing: false, flashT: 0 };
    this.allies.push(a); if (this.allyStats) { this.allyStats.landed++; if (sq) this.allyStats.squads++; } return a;
  }
  damageAlly(a, dmg) {
    if (a.merc) { (a.pet ? this.tamer : this.mercs).hurt(a, dmg); return; } if (a.hop) return;
    a.hp -= dmg; a.flashT = 0.07; V.flash(a.mesh, true);
    if (a.hp <= 0 && this.allies.includes(a)) { this.scene.remove(a.mesh); this.allies = this.allies.filter(x => x !== a); this.burst(a.pos.x, 0.6, a.pos.z, 0x55c8ff, 18, 3); }
  }
  updateFleet(dt) {
    for (const sh of this.ships) {
      sh.t += dt; const m = sh.mesh, at = sh.at;
      if (sh.phase === 'in') { const k = Math.min(1, sh.t / 2.5); m.position.set(lerp(at.x + 30, at.x, ease(k)), lerp(9, 3, ease(k)), lerp(at.z - 30, at.z, ease(k))); if (k >= 1) { sh.phase = 'hover'; sh.t = 0; } }
      else if (sh.phase === 'hover') {
        m.position.y = 3 + Math.sin(sh.t * 3) * 0.1;
        if (sh.hostile && !sh.dropped && sh.t > 1.2) { sh.dropped = true; this.boardSquad(sh); }
        else if (!sh.hostile && !sh.dropped && sh.t > 0.6) { sh.dropped = true; const n = sh.squad ? M.squadSize(this.save) : M.allyStats(this.save, this.save.wave + 1).count; this.marines.drop(n, sh.squad ? M.squadMarine(this.save, this.save.wave + 1, this.waveLife || 0) : 1, sh.squad); this.burst(at.x, 0.4, at.z, sh.squad ? 0xf2c14e : 0x9ff6ff, 30, 3); }
        if (sh.t > 2.2) { sh.phase = 'out'; sh.t = 0; }
      } else { m.position.y += dt * 6; m.position.x -= dt * 14; if (sh.t > 3) { this.scene.remove(m); sh.done = true; } }
      m.userData.parts?.engines?.forEach(e => e.scale.setScalar(0.8 + Math.random() * 0.5));
    }
    this.ships = this.ships.filter(s => !s.done);
    for (const pod of this.pods) {
      pod.t += dt; pod.mesh.position.y = Math.max(0, 18 - pod.t * 15);
      if (!pod.landed && pod.mesh.position.y <= 0) { pod.landed = true; this.burst(pod.x, 0.3, pod.z, 0xf2c14e, 30, 4); this.shake = 0.3; this.sound.boom(); this.save.scrap += pod.scrap; this.save.shards += pod.shards; this.floatText(`+${fmt(pod.scrap)}`, pod.x, 1.5, pod.z, 'scrap'); this.floatText(`+${fmt(pod.shards)}`, pod.x + 0.4, 2, pod.z, 'shard'); this.updateHud(true); }
      if (pod.t > 4) { this.scene.remove(pod.mesh); pod.done = true; }
    }
    this.pods = this.pods.filter(x => !x.done);
    if (this.cruiser) {
      const c = this.cruiser; c.t -= dt; c.mesh.position.set(this.player.pos.x + Math.sin(c.t * 0.3) * 4, 10, this.player.pos.z - 4 + (15 - c.t) * 0.3);
      if ((c.fire -= dt) <= 0) { c.fire = 0.25; const targets = this.enemies.filter(e => e.state !== 'approach'); const e = targets[Math.floor(Math.random() * targets.length)]; if (e) { this.lightning([c.mesh.position.clone(), new THREE.Vector3(e.pos.x, 0.5, e.pos.z)], 0x9ff6ff); this.hitEnemy(e, c.dmg, 'ally'); this.burst(e.pos.x, 0.5, e.pos.z, 0x9ff6ff, 6, 2); } }
      if (c.t <= 0) { this.scene.remove(c.mesh); this.cruiser = null; }
    }
  }
  call(id) {
    const c = M.CALLS[id], s = this.save, n = s.wave + 1, costFavor = M.callCost(id, s);
    if (!this.playing()) return;
    if (M.pactFlag(s, 'mute')) { this.toast('Voto de silencio: el pacto no te deja llamar por radio.'); return; }
    if (n < c.from) { this.toast(`${c.name}: la flota no contesta hasta la oleada ${c.from}.`); return; }
    if (c.wave && this.phase !== 'wave') { this.toast(`${c.name} se pide durante una oleada.`); return; }
    if (M.callSpent(id, s)) { this.toast(`${c.name}: ya ha llegado la de esta oleada. La siguiente, cuando la superes.`); return; }
    if (s.favor < costFavor) { this.toast(`Te falta favor de la flota (${costFavor}).`); return; }
    if (id === 'reinforce' && this.ships.length) { this.toast('Ya hay una nave en camino.'); return; }
    if (id === 'cruiser' && this.cruiser) return;
    s.favor -= costFavor; M.noteCall(id, s);
    if (id === 'reinforce') this.sendShip(true);
    else if (id === 'supplies') { const at = this.landingPoint(), w = M.waveReward(n, s), mesh = V.supplyPod(); mesh.position.set(at.x, 18, at.z + 1); this.scene.add(mesh); this.pods.push({ mesh, x: at.x, z: at.z + 1, t: 0, scrap: Math.round(w.scrap * 0.6), shards: Math.max(1, Math.round(w.shards * 0.5)) }); this.whisper('FLOTA: Cápsula de suministros en camino. Cuidado con la cabeza.'); }
    else if (id === 'barrage') {
      const dmg = M.playerDamage(s) * 120 * Math.pow(1.065, s.wave), picks = [];
      for (const e of [...this.enemies].sort((a, b) => this.enemies.filter(o => dist2d(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < 3).length - this.enemies.filter(o => dist2d(o.pos.x - a.pos.x, o.pos.z - a.pos.z) < 3).length)) { if (e.state === 'approach' || picks.some(q => dist2d(q.x - e.pos.x, q.z - e.pos.z) < 5)) continue; picks.push({ x: e.pos.x, z: e.pos.z }); if (picks.length >= 3) break; }
      picks.forEach((q, i) => { const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(q.x, 0.05, q.z); ring.scale.setScalar(3); this.scene.add(ring); this.strikes.push({ x: q.x, z: q.z, t: 1 + i * 0.4, obj: ring, dmg, radius: 3 }); });
      this.whisper('FLOTA: Bombardeo en camino. Cabeza abajo, Lázaro.');
    } else if (id === 'cruiser') {
      const mesh = V.cruiser(); this.scene.add(mesh); this.cruiser = { mesh, t: 15, fire: 0, dmg: M.playerDamage(s) * 30 * Math.pow(1.065, s.wave) }; this.whisper('FLOTA: El crucero Halcón sobre vuestra posición. Abrimos fuego.'); this.shake = 0.6;
    }
    this.sound.blip(700, 0.2, 0.05, 'triangle', 1.5); this.updateHud(true); if (this.panel === 'radio') this.openPanel('radio');
  }
  acceptMission() {
    const offer = this.missionOffer, s = this.save;
    if (!offer || this.phase !== 'build' || this.mission) return;
    this.serialise(); this.persist(true);
    this.serialise(); this.homeSnapshot = JSON.parse(JSON.stringify(s)); s.radio.last = offer.wave; // up to date (fallen robots included)
    const plan = M.missionPlan(offer.id, s.wave + 1, s);
    this.mission = { id: offer.id, n: s.wave + 1, plan, t: 0, extra: 0 }; s.mission = offer.id; this.missionOffer = null;
    s.scrap = plan.budget; // your own scrap waits safe at home; here you spend the station's budget
    this.clearWorld(); this.machines.forEach(m => this.scene.remove(m.mesh)); this.machines = [];
    for (const l of this.labels) l.el.remove(); this.labels = [];
    this.buildStation(); this.pw.refresh(); // no trophies nor pacts in other stations
    // Your robots stay home (they are back, as they were, when you return). The station has its own.
    this.homeFallen = this.fallen || []; this.fallen = [];
    for (const [i, rt] of ['soldier', 'soldier', 'mechanic'].entries()) { const r = this.addRobot(rt, new THREE.Vector3(Math.cos(i * 2.1) * 2.5, 0, Math.sin(i * 2.1) * 2.5 + 3), 'follow', 1, { lvl: Math.max(1, Math.min(this.robotMax(), Math.floor((s.wave + 1) / 6))) }); r.garrison = true; }
    this.coreMax = Math.round(M.coreMaxHp(s) * 0.8); this.coreHp = this.coreMax;
    this.player.pos.set(0, 0, 3); this.camTarget.copy(this.player.pos); this.fieldsDirty = true;
    for (let i = 0; i < 4; i++) this.spawnAlly(Math.cos(i * 1.57) * 3, Math.sin(i * 1.57) * 3 + (i === 1 ? 0.5 : 0));
    const m = M.MISSIONS[offer.id];
    // Their garrison: already built, around their reactor and accesses. It belongs to them (selling it gives nothing).
    const tiles = [...this.floor.values()].map(t => ({ ...t, d: dist2d(t.x, t.z) })).filter(t => t.d >= 2.5).sort((a, b) => a.d - b.d);
    for (const gsp of plan.garrison) { let placed = 0; for (const t of tiles) { if (placed >= gsp.count) break; if (!M.canPlace(this.saveLike(), t.x, t.z, gsp.type)) continue; const st = this.addStructure(gsp.type, t.x, t.z, gsp.lvl, 1, true); if (st) st.garrison = true; placed++; } }
    const kind = M.MISSION_KINDS[plan.kind];
    this.banner(`MISIÓN: ${m.name.toUpperCase()} · ${kind.name.toUpperCase()}`, plan.kind === 'aguante' ? `Aguanta ${plan.secs} s de oleadas sin parar.` : 'Su defensa ya está montada: refuérzala.', 'boss');
    this.whisper(`RADIO: Lázaro, aquí ${m.name}. Tenéis ${fmt(plan.budget)} de chatarra nuestra para reforzar. Lo que pongáis aquí se queda aquí.`);
    this.openPanel(null); this.renderTools(); this.renderNext(); this.updateHud(true);
  }
  endMission(won) {
    const s = this.save, m = M.MISSIONS[this.mission.id], n = this.mission.n, plan = this.mission.plan || M.missionPlan(this.mission.id, n, s);
    // What was built there stays there; your own scrap was never touched.
    const pay = M.missionPay(plan, { won, coreFrac: this.coreHp / (this.coreMax || 1), held: plan.secs ? Math.min(1, (this.mission.t || 0) / plan.secs) : 0 });
    const keep = { scrap: this.homeSnapshot.scrap, shards: s.shards, favor: s.favor, memory: s.memory, stats: s.stats, achievements: s.achievements, seen: s.seen, bread: s.bread, logSeen: s.logSeen, radio: s.radio, perks: s.perks };
    const reward = pay > 0 ? M.missionReward(n, s, pay) : null, coreEnd = won || plan.secs ? clamp(this.coreHp / (this.coreMax || 1), 0, 1) : 0, heldEnd = plan.secs ? Math.min(1, (this.mission.t || 0) / plan.secs) : 0, left = this.phase === 'build'; won = won || pay > 0;
    this.cleanupWave(); this.clearWorld();
    this.save = M.normaliseSave(this.homeSnapshot); Object.assign(this.save, keep); this.fallen = this.homeFallen || []; this.homeFallen = null;
    if (reward) { this.save.scrap += reward.scrap; this.save.shards += reward.shards; this.save.favor += reward.favor; this.save.memory += reward.memory; this.save.stats.missions++; this.save.radio.done++; }
    this.mission = null; this.phase = 'build'; this.snapshot = null; this.applySave(); this.persist(true);
    if (won) {
      this.banner('MISIÓN CUMPLIDA', `${m.name}: +${fmt(reward.scrap)} chatarra · +${fmt(reward.shards)} esquirlas · +${reward.favor} favor (${Math.round(pay * 100)} % de la recompensa)`);
      this.unlock('rescate'); if (this.save.stats.missions >= 10) this.unlock('rescate10'); if (this.save.stats.missions >= 50) this.unlock('rescate50');
      if (m === M.MISSIONS.orfeo) this.unlock('orfeo'); if (m === M.MISSIONS.halcon) this.unlock('astillero');
    } else this.banner('MISIÓN FALLIDA', `${m.name} ha caído. Volvemos a la Lázaro.`, 'boss');
    if (!left) this.missionReport(m, plan, n, pay, reward, coreEnd, heldEnd);
  }
  // What you would be paid if the mission ended like this, always in sight.
  missionPayLine() {
    const ms = this.mission, pl = ms.plan, held = pl.secs ? Math.min(1, ms.t / pl.secs) : 0, pay = M.missionPay(pl, { won: true, coreFrac: this.coreHp / (this.coreMax || 1), held }), at = k => k / 1.3, r = { scrap: pl.max.scrap * at(pay), shards: pl.max.shards * at(pay), favor: pl.max.favor * Math.min(1, pay) }; // not recalculated: this runs on every frame
    if (this.phase !== 'wave') return pl.kind === 'aguante' ? `Aguanta ${pl.secs} s y te llevas ${fmt(pl.max.scrap)} de chatarra` : `Que su reactor acabe intacto: ${fmt(pl.max.scrap)} de chatarra`;
    if (!pay) return `Aún no cobras: aguanta al menos ${Math.ceil(pl.secs * 0.3)} s`;
    return `${pl.kind === 'aguante' ? 'Llevas ganado' : 'Si acabara así'}: ${fmt(r.scrap)} de chatarra · ${fmt(r.shards)} esquirlas · ${fmt(r.favor)} favor`;
  }
  // Why bother: the three things a mission leaves you.
  missionWhy(pl, n) {
    const s = this.save, w = x => { const v = M.missionWaves(x, n, s); return v >= 10 ? fmt(Math.round(v)) : String(Math.round(v * 10) / 10).replace('.', ','); }, th = M.fleetThanks(s);
    return `<ul class="dv-why"><li>${ICON.scrap}<span><b>Chatarra y esquirlas de golpe</b>: hasta ${fmt(pl.max.scrap)} y ${fmt(pl.max.shards)}. En chatarra, entre ${w(pl.min.scrap)} y ${w(pl.max.scrap)} veces lo que ganas en una oleada entera, bajas incluidas.</span></li>
      <li>${ICON.favor}<span><b>Favor de la flota</b>: hasta ${fmt(pl.max.favor)}, para pedir refuerzos, suministros o un bombardeo por la radio.</span></li>
      <li>${ICON.memory}<span><b>Aliados más fuertes para siempre</b>: cada misión cumplida da +4 % de fuerza a los escuadrones que aterrizan en tu torre de comunicaciones, y cada 10, un marine más por escuadrón. Llevas ${th} de 50.${M.moduleLevel(s, 'radio') ? '' : ' (La torre se acopla desde la oleada 100; las misiones de ahora ya cuentan.)'}</span></li></ul>`;
  }
  missionReport(m, plan, n, pay, reward, core, held) {
    const s = this.save, th = M.fleetThanks(s), best = M.missionReward(n, { ...s, mission: plan.id }, 1.3), w = reward ? M.missionWaves(reward.scrap, n, s) : 0, k = (l, v, x = '') => `<div class="dv-kpi"><small>${l}</small><b>${v}</b>${x ? `<span>${x}</span>` : ''}</div>`;
    const why = plan.kind === 'aguante' ? `Aguantaste ${Math.round(held * plan.secs)} de ${plan.secs} s.` : core > 0 ? `Su reactor acabó al ${Math.round(core * 100)} %.` : 'Su reactor cayó.';
    this.paused = true;
    this.overlay(`<div class="dv-card wide"><small>${esc(m.name.toUpperCase())} · ${esc(M.MISSION_KINDS[plan.kind].name.toUpperCase())}</small><h2>${reward ? 'Misión cumplida' : 'Misión sin recompensa'}</h2><p>${why} ${reward ? `Te pagan el ${Math.round(pay * 100)} %${pay < 1.3 ? ` (lo máximo es el 130 %: ${fmt(best.scrap)} de chatarra)` : ', lo máximo'}.` : 'No has perdido nada: tu estación, tu chatarra y tus robots están como los dejaste.'}</p>
      ${reward ? `<div class="dv-kpis">${k('Chatarra', `+${fmt(reward.scrap)}`, `como ${w < 0.95 ? `${Math.round(w * 100)} % de una oleada tuya` : `${w >= 10 ? fmt(Math.round(w)) : String(Math.round(w * 10) / 10).replace('.', ',')} oleadas tuyas`}`)}${k('Esquirlas', `+${fmt(reward.shards)}`)}${k('Favor', `+${fmt(reward.favor)}`, `tienes ${fmt(s.favor)}`)}${k('Gratitud de la flota', `+${4 * th} %`, `${th} de 50 misiones · para siempre`)}</div><p class="dv-meta">La gratitud hace más fuertes a los escuadrones que aterrizan en tu torre de comunicaciones. El favor se gasta en la radio (C). Lo que construiste allí se queda allí.</p>` : ''}
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-act="resume">Seguir en la Lázaro</button></div></div>`);
  }
  missionComplete() { this.sound.setTension(0); this.endMission(true); }
  missionFailed() { this.sound.boom(); this.sound.setTension(0); this.endMission(false); }
  abandonMission() { if (this.mission && this.phase === 'build') this.endMission(false); }
  openRift(x, z) {
    const mesh = V.rift(); mesh.position.set(x, 0, z); this.scene.add(mesh); this.rifts.push({ mesh, t: 3 }); this.burst(x, 0.5, z, 0xff3aff, 20, 3);
  }
  updateEvents(dt) {
    for (const r of this.rifts) { r.t -= dt; r.mesh.rotation.y += dt * 3; r.mesh.scale.setScalar(Math.min(1, r.t)); if (r.t <= 0) this.scene.remove(r.mesh); }
    this.rifts = this.rifts.filter(r => r.t > 0);
    for (const v of this.voids || []) {
      v.t -= dt; v.obj.rotation.y += dt * 4;
      for (const e of [...this.enemies]) { if (e.state === 'approach' || e.def.static) continue; const dx = v.x - e.pos.x, dz = v.z - e.pos.z, d = dist2d(dx, dz); if (d < v.radius && d > 0.3 && !e.def.boss && this.enemyOk(e.def, e.pos.x + (dx / d) * 3 * dt, e.pos.z + (dz / d) * 3 * dt)) { e.pos.x += (dx / d) * 3 * dt; e.pos.z += (dz / d) * 3 * dt; } if (d < v.radius) { if (v.hold) e.holdT = Math.max(e.holdT || 0, 0.25); this.hitEnemy(e, Math.max(v.dmg, this.pw.dmgOf(e, v.share || 0, v.boss || 0)) * dt, 'player'); } }
      if (v.t <= 0) { this.mono.blast(v.x, v.z, v.radius, 16); if (v.burst) { this.explosionFx(v.x, v.z, 3.4, 0xc98bff, 0.6); for (const e of [...this.enemies]) if (e.state !== 'approach' && dist2d(e.pos.x - v.x, e.pos.z - v.z) < 6) this.hitEnemy(e, this.pw.dmgOf(e, 0.4, 0.003), 'player'); } this.scene.remove(v.obj); this.ringFx(v.x, 0.4, v.z, 0xff3aff, v.radius, 0.5); this.burst(v.x, 0.5, v.z, 0xff3aff, 40, 5); }
    }
    this.voids = (this.voids || []).filter(v => v.t > 0);
    if (this.barrier > 0 && (this.barrierTick = (this.barrierTick || 0) + dt) >= 0.5) { this.barrierTick = 0; const p = this.player.pos; for (const e of [...this.enemies]) if (e.state !== 'approach' && dist2d(e.pos.x - p.x, e.pos.z - p.z) < 2.5) this.hitEnemy(e, M.playerDamage(this.save) * 4 * Math.pow(1.065, this.save.wave), 'player'); this.ringFx(p.x, 0.6, p.z, 0x55c8ff, 2.5, 0.3); }
    if (this.phase !== 'wave' || this.mission || this.save.wave + 1 < M.EVENTS.storms.from) return;
    if (this.storm) {
      this.storm.t -= dt; const a = M.AREAS[this.storm.area];
      if (Math.random() < dt * 8) this.burst(a.x0 + Math.random() * (a.x1 - a.x0), 2 + Math.random() * 2, a.z0 + Math.random() * (a.z1 - a.z0), 0x9fb4ff, 3, 2);
      if (this.storm.t <= 0) {
        for (const x of this.structures) if (!x.dead && x.x >= a.x0 && x.x <= a.x1 && x.z >= a.z0 && x.z <= a.z1) { x.off = 5; this.lightning([new THREE.Vector3(x.x, 8, x.z), new THREE.Vector3(x.x, 0.6, x.z)], 0x9fb4ff); }
        this.shake = 0.5; this.sound.boom(); this.storm = null; this.stormT = 18 + Math.random() * 14;
      }
    } else if ((this.stormT -= dt) <= 0) {
      const wide = M.builtAreas(this.save).filter(id => M.AREAS[id].wide);
      this.storm = { area: wide[Math.floor(Math.random() * wide.length)], t: 2.5 };
      this.whisper(`VERA: Tormenta iónica sobre ${M.AREAS[this.storm.area].name}. Sus torretas se van a apagar.`);
    }
  }
  renderAbilities() {
    this.el.abilities.innerHTML = Object.entries(M.ABILITIES).filter(([id]) => this.abilityVisible(id)).map(([id, a]) => `<button type="button" class="dv-ability ${this.abilityReady(id) ? '' : 'locked'}" data-act="ability" data-arg="${id}" title="${esc(a.text)}">
      <kbd>${a.key}</kbd>${icon(...(ABILITY_ICON[id] || ['star', '#fff']))}<span>${esc(a.name)}</span><i data-cool="${id}"></i></button>`).join('') + (this.touch ? `<button type="button" class="dv-ability" data-act="dash">${icon(...ABILITY_ICON.dash)}<span>Esquiva</span><i data-cool="dash"></i></button>` : '');
  }
  updateAbilityCooldowns() {
    for (const [id, a] of Object.entries(M.ABILITIES)) { const el = this.el.abilities.querySelector(`[data-cool="${id}"]`); if (el) el.style.height = `${clamp(this.cool[id] / (this.raid ? this.raid.coolOf(id) : this.abilityCool(id)), 0, 1) * 100}%`; }
    const d = this.el.abilities.querySelector('[data-cool="dash"]'); if (d) d.style.height = `${clamp(this.player.dashCool / PLAYER.dashCool, 0, 1) * 100}%`;
  }

  // ---------------- Waves ----------------
  // The station events of a wave; the pact «Rumbo a la tempestad» brings one more to every wave (never on a boss's).
  eventsFor(n) {
    const out = M.stationEventsFor(n); if (this.mission || !M.pactFlag(this.save, 'tempest') || n % 50 === 0) return out;
    const open = M.STATION_EVENTS.filter(e => (e.from <= Math.max(n, 285)) && !out.includes(e)), r = M.rng(n * 4421 + 3); return [...out, open[Math.floor(r() * open.length)]].filter(Boolean);
  }
  triesLeft() { const s = this.save, t = s.tries?.wave === s.wave + 1 ? s.tries.count : 0; return M.MAX_TRIES - t; }
  startWave() {
    if (this.phase !== 'build' || this.choosing) return;
    if (this.save.lost) { this.gameOver(); return; }
    { const t = M.tutorialOn(this.save) && !this.mission ? M.tutorialStep(this.serialise()) : null; if (t && t.id !== 'go' && t.affordable) { this.helmet?.exit(); this.toast(`Primero: ${t.text}`); this.renderTutorial(true); return; } }
    this.setTool(null); this.cancelMove(); this.selected = null; this.openPanel(null);
    // The attempt counts as soon as it starts (reloading mid-wave does not give a free try).
    if (!this.mission) { const n = this.save.wave + 1; this.save.tries = { wave: n, count: (this.save.tries?.wave === n ? this.save.tries.count : 0) + 1 }; }
    this.persist(true);
    this.snapshot = JSON.parse(JSON.stringify(this.save));
    const n = this.save.wave + 1, ev = M.waveEvents(n);
    if (!this.mission && this.stationSignature() !== this.stationSig) this.buildStation();
    this.missionOffer = null; this.growFrost();
    this.eclipse = !this.mission && ev.eclipse; this.stormT = 15 + Math.random() * 10; this.storm = null;
    for (const l of this.lamps) { l.off = false; l.pool.visible = true; }
    this.packAt = -99; this.packTook = 0; this.packSecs = M.packSecs(n); this.schedule = M.waveSchedule(n, this.save); this.waveLife = M.waveLife(this.schedule, n); this.spawnIdx = 0; this.waveT = 0;
    for (const x of [...this.structures, ...this.robots]) { x.wdmg = 0; x.wrep = 0; x.wkills = 0; x.wslow = 0; }
    this.allyStats = { landed: 0, squads: 0 };
    if (!this.mission && M.frigateArrives(this.save, n)) this.incomingFor(n).forEach((raid, i) => this.after(12 + i * 10 + Math.random() * 4, () => { if (this.phase === 'wave') this.frigateArrive(raid); }));
    if (!this.mission) M.boardingsFor(n, this.save).forEach((b, i) => this.after(9 + i * 11 + Math.random() * 4, () => { if (this.phase === 'wave') this.boardingShip(b); }));
    if (!this.mission) { const free = Object.keys(M.CORRIDORS).filter(id => M.builtAreas(this.save).includes(id) && !this.rubble.has(id)).sort(() => Math.random() - 0.5); free.slice(0, ev.meteors).forEach((id, i) => this.after(6 + i * 9 + Math.random() * 6, () => { if (this.phase === 'wave') this.meteorStrike(id); })); }
    this._hz?.clear(); this.spRun = this.mission ? null : M.soloBossFor(n) ? new SP.SoloRun(this, M.soloBossFor(n)) : M.encounterFor(n) ? new EncounterRun(this, M.encounterFor(n)) : (sp => (sp ? new (sp.eater ? GR.EaterRun : SP.SetPieceRun)(this, sp) : null))(M.setPieceFor(n));
    this.variant = this.mission ? null : M.variantFor(n);
    if (!this.mission) this.eventsFor(n).forEach((ev, i) => this.after(9 + i * 34 + Math.random() * 5, () => runEvent(this, ev)));
    { const ir = this.mission ? null : M.irruptionFor(n); if (ir?.kind === 'event') this.after(14 + Math.random() * 10, () => { if (this.phase === 'wave') SP.irruptEvent(this, ir.creature); }); }
    this.beatWave = 0; this.aimT = 10; if (!this.mission && M.goldFor(n)) this.after(14 + Math.random() * 12, () => FR.golden(this));
    for (const h of this.hatches.values()) { h.siege = 0; h.hitAt = -99; }
    this.zoneHurt = {}; this.zoneKills = {}; this.squadT = 12 + Math.random() * 8; this.waveLostValue = 0; this.oxygen = 1; this.detachPlan = this.mission ? null : M.detachFor(n, this.save); this.detachAt = 20 + Math.random() * 15;
    for (const x of this.structures) if (!x.dead) { const st = M.structureStats(x.type, x.lvl, this.save.research, this.save, x.fu), f = x.hp / x.maxHp; x.maxHp = st.hp; x.hp = st.hp * f; }
    if (!this.mission) { const f = this.coreHp / this.coreMax; this.coreMax = M.coreMaxHp(this.save); this.coreHp = this.coreMax * f; }
    this.waveStats = { coreHit: false, hatchLost: false, n, minCore: 1 };
    // VERA's black box: everything needed to explain a defeat afterwards.
    this.bb = { n, coreBy: {}, events: [], lost: {}, robots: [], hatches: [], dmg: { turret: 0, robot: 0, player: 0, ally: 0 }, curve: [], maxAlive: 0, deaths: 0, spawned: {}, sampleT: 0 };
    this.newsDone(this.newsQ.length); const fresh = M.newEnemiesIn(n, this.save);
    if (!this.mission) { const ls = [...new Set(this.schedule.filter(x => x.lead).map(x => x.type))]; if (ls.length) this.after(2.4, () => this.whisper(`VERA: Cabecillas: ${ls.map(t => `${M.ENEMIES[t].name} (${M.leadTag(M.ENEMIES[t]).toLowerCase()})`).join(', ')}.`)); }
    fresh.forEach((t, i) => { this.save.seen.push(t); if (M.WHISPERS.newEnemy[t]) setTimeout(() => this.whisper(M.WHISPERS.newEnemy[t]), 1500 + i * 6500); });
    this.phase = 'wave'; this.nucleo.waveStart(); this.pw.waveStart(); this.retos.start(n); this.rules.start(n); if (!this.mission) { this.mercs.waveStart(); this.trader.waveStart(); this.tamer.waveStart(); this.late.waveStart(); if (M.isOpen(this.save, 'monolith', n)) this.mono.start(n); else this.mono.clear(); } this.sound.alarm(); this.sound.setTension(0.6); this.letterbox(1.6); this.vignette('255,40,40', 0.5); this.stage.classList.remove('sweep'); void this.stage.offsetWidth; this.stage.classList.add('sweep');
    if (!this.mission) {
      for (let i = 0; i < ev.nests; i++) { const tiles = [...this.floor.values()].filter(t => M.AREAS[t.area]?.wide && !this.decor.has(M.tileKey(t.x, t.z)) && !this.structAt?.has(M.tileKey(t.x, t.z))); const t = tiles[Math.floor(Math.random() * tiles.length)]; if (t) { this.spawn({ type: 'nest' }, new THREE.Vector3(t.x, 0, t.z)); this.burst(t.x, 0.5, t.z, 0xff6fd8, 30, 3); } }
      if (ev.allies) setTimeout(() => { if (this.phase === 'wave') this.sendShip(false); }, 12000);
      if (M.isThreatJump(M.effWave(this.save, n)) && !this.mission) this.after(0.2, () => this.cinematic({ title: 'SALTO DE AMENAZA', sub: `Nivel ${M.threatLevel(M.effWave(this.save, n))}: desde ahora los Vítreos son mucho más duros`, kind: 'boss', secs: 3, slow: 0.3 }));
      const era = M.ERAS.find(e => e.from === n); if (era && n > 1) this.sound.stinger?.('era'); if (era && n > 1) this.cinematic({ title: era.name.toUpperCase(), sub: era.text, kind: 'era', secs: 3.6, slow: 0.25 });
      const th = M.waveTheme(n);
      if (th) {
        this.after(era ? 3.8 : 0.4, () => this.banner(th.name.toUpperCase(), th.storm ? `${M.STRUCTURES[th.family].name}: sin energía toda la oleada` : th.text, th.good ? 'ok' : 'boss'));
        if (th.storm) for (const st of this.structures) if (st.type === th.family && !st.dead) { st.stormed = true; this.burst(st.x, 1, st.z, 0x9fe8ff, 10, 2); }
      }
      if (this.eclipse) setTimeout(() => this.whisper('VERA: Eclipse. Solo verás lo que alumbres.'), 1200);
    }
    const bosses = M.bossesFor(n), great = this.mission ? null : M.setPieceFor(n);
    this.banner(`OLEADA ${n}`, bosses.length ? (great ? `${great.name}, con ${bosses.map(b => M.ENEMIES[b].name).join(', ')} de escolta` : `Jefe: ${bosses.map(b => M.ENEMIES[b].name).join(', ')}`) : `${this.schedule.length} Vítreos en camino`, bosses.length ? 'boss' : '');
    this.renderNext(); this.updateHud(true);
  }
  template(type) {
    if (!this.templates.has(type)) this.templates.set(type, V.bake(V.enemy(type)));
    return V.cloneModel(this.templates.get(type));
  }
  spawn(item, at) {
    const type = item.type, def = M.ENEMIES[type], n = this.save.wave + 1, ne = M.effWave(this.save, n), elite = Boolean(item.elite), mut = item.mutation || null;
    const mesh = OWN_MATS.has(type) ? V.enemy(type) : this.template(type), hp = def.hp * M.hpScale(ne) * (elite ? 2.5 : 1) * (mut === 'shielded' ? 1.6 : 1) * (item.split ? 0.4 : 1) * (item.hk || 1) * (1 + 0.1 * M.corruption(n));
    const e = Object.assign(new Foe(), { type, def, hp, maxHp: hp, dmg: def.dmg * M.dmgScale(ne) * (elite ? 1.4 : 1) * (item.hk || 1), hk: item.hk || 1, elite, mut, mesh, pos: new THREE.Vector3(), state: 'inside', cool: 0.5, slow: 0, seed: Math.random(),
      roll: 0, unfold: 0, flashT: 0, attacking: false, drilling: false, special: 3 + Math.random() * 2, dir: new THREE.Vector3(0, 0, 1), think: 0, target: null, summoned: false,
      vis: def.stalker ? 0 : 1, hitT: 0, scale: elite ? 1.25 : 1, eaten: 0, through: false, leapT: 0, leapCool: 2, jumpY: 0, speedK: (mut === 'fast' ? 1.4 : mut === 'unstoppable' ? 1.2 : 1) * (1 + Math.min(1, 0.05 * M.corruption(n))), armor: (def.armor || 0) + (mut === 'armored' ? 0.3 : 0) });
    if (!this.mission && !def.frigate && !item.sp) { const kh = M.alertHp(this.save); e.hp *= kh; e.maxHp *= kh; e.dmg *= M.alertDmg(this.save); }
    if (def.boss) { const k = M.bossK(ne), kh = M.bossHpK(ne, type); e.hp *= kh; e.maxHp *= kh; e.dmg *= k; e.evo = this.mission ? 0 : M.bossTier(type, n); e.shT = 8; e.prT = 6; e.onT = 9; }
    if (item.lead) { e.lead = true; e.dmg *= Math.min(3, Math.sqrt(e.hk)) / e.hk; e.scale = 1.75; e.tag = M.leadTag(def); V.eliteAura(mesh, def.radius + 0.3, 0xffd24a); V.bossCrown(mesh, 0xffd24a, (def.radius || 0.4) * 1.5); }
    if (elite) V.eliteAura(mesh, def.radius + 0.2); else if (mut) V.eliteAura(mesh, def.radius + 0.15, MUT_COLOR[mut]); if (mut === 'chained') this.chained = true;
    mesh.scale.setScalar(e.scale * (type === 'colossus' ? 1.3 : type === 'weaver' ? 1.25 : type === 'captain' ? 1.3 : type === 'inquisitor' ? 1.4 : type === 'raider' ? 1.15 : 1));
    if (!def.boss && !item.lead && !item.sp && !this.mission) { const t = 1 + 0.22 * M.thinned(n); e.scale *= t; mesh.scale.multiplyScalar(t); }
    e.meshScale = mesh.scale.x; e.popT = item.sp || def.static ? 0 : 0.35;
    // An «Anomalía» takes three abilities of other Vítreos; the wave's variant (after 1000) takes its borrowed ones and a colour.
    if (def.anomaly) { e.def = { ...def, ...M.anomalyFlags(Math.floor(e.seed * 1e9)) }; V.eliteAura(mesh, def.radius + 0.2, 0xff6fd8); }
    const va = this.variant; if (va && !item.sp && type === va.base && Math.random() < va.share) { e.def = { ...def, name: va.name, ...Object.fromEntries(va.flags.map(f => [f, f === 'splits' ? 'swarmer' : true])) }; e.hp *= va.hp; e.maxHp *= va.hp; e.variant = true; V.eliteAura(mesh, def.radius + 0.25, va.color); }
    if (item.gift && M.GIFTS[item.gift]) { e.gift = item.gift; e.dmg *= Math.min(1.6, Math.sqrt(Math.max(1, e.hk))) / Math.max(1, e.hk); DN.dress(e); }
    if (item.pack && !this.mission) this.packIn(e, mesh);
    if (item.escort) { e.escort = true; e.caged = item.caged; e.tag = item.caged ? 'SUELTO POR EL MERCADER' : `ESCOLTA DE ${M.setPieceFor(n)?.name.toUpperCase() || 'JEFE'}`; V.escortLook(mesh, (def.radius || 0.8) * 1.7); }
    if (def.boss) { if (!e.escort) V.bossCrown(mesh, ENEMY_COLOR[type] || 0xffffff, (def.radius || 0.8) * 2.2); if (!item.sp && this.phase === 'wave') this.after(0.05, () => { if (this.enemies.includes(e) && this.floor.has(M.tileKey(Math.round(e.pos.x), Math.round(e.pos.z)))) { const c = ENEMY_COLOR[type] || 0xffffff; W.shockwave(this, e.pos.x, e.pos.z, { color: c, radius: 5, secs: 0.7, tilt: false }); W.cracks(this, e.pos.x, e.pos.z, { color: c, n: 5, len: 4, secs: 3 }); } }); }
    // Only big creatures cast shadows: it halves the draw calls when hundreds are on screen.
    // In a crowd (over 200 alive) no ordinary one does: the shadow pass was half of the draw calls.
    if (!def.boss && (def.radius < 0.5 || this.enemies.length > 200)) mesh.traverse(o => { if (o.isMesh) o.castShadow = false; });
    const hatchList = [...this.hatches.values()];
    if (at) e.pos.copy(at);
    else if (item.breach === 'rift') {
      const tiles = [...this.floor.values()].filter(t => M.AREAS[t.area]?.wide && !this.decor.has(M.tileKey(t.x, t.z)));
      const t = tiles[Math.floor(Math.random() * tiles.length)];
      e.pos.set(t.x, 0, t.z); this.openRift(t.x, t.z);
    } else if (def.drill) {
      const h = this.hull[Math.floor(Math.random() * this.hull.length)];
      if (h) { e.hull = h; e.entry = { x: h.x, z: h.z, nx: h.nx, nz: h.nz }; this.approachFrom(e); }
      else { const hh = this.hatches.get(item.breach) || hatchList[0], [tx, tz] = hh.def.tiles[0]; e.entry = { x: tx, z: tz, nx: hh.def.nx, nz: hh.def.nz }; e.hatch = hh; this.approachFrom(e); }
    } else {
      // Everyone comes straight in along the outside of a hatch (or a hole), never across the station.
      const h = this.hatches.get(item.breach) || hatchList[0], hole = !def.ghost && this.pickHole();
      if (hole) e.entry = { x: hole.x, z: hole.z, nx: hole.nx, nz: hole.nz };
      else { const [tx, tz] = h.def.tiles[Math.floor(Math.random() * h.def.tiles.length)]; e.entry = { x: tx, z: tz, nx: h.def.nx, nz: h.def.nz }; e.hatch = h; }
      this.approachFrom(e, (Math.random() - 0.5) * 4);
    }
    if (item.split) mesh.scale.multiplyScalar(0.7);
    mesh.position.copy(e.pos); this.scene.add(mesh); this.enemies.push(e);
    if (this.phase === 'wave' && !this.mission && !def.frigate && !this.save.seen.includes(type)) { this.save.seen.push(type); if (!def.spRole && !def.encounter) this.newsMid(type); }
    e.baseScale = mesh.scale.x;
    if (def.boss && !item.sp) { this.bossIntro(e); this.sound.setTension(1); if (this.phase === 'wave') this.sound.setBoss(true); }
    if (type === 'nest') { e.rise = 1; this.explosionFx(e.pos.x, e.pos.z, 1.2, 0xff6fd8, 0.2); this.debris(e.pos.x, 0.2, e.pos.z, 0x3a3f4a, 14, 4); }
    return e;
  }
  pickHole() { const holes = [...this.holes.values()]; return holes.length && Math.random() < 0.35 ? holes[Math.floor(Math.random() * holes.length)] : null; }
  waveCleared() {
    this.spaceFx?.celebrate();
    if (this.lastKill) { this.slowmo(0.3, 0.9); this.punch(0.25); this.autoFocus(this.lastKill.x, this.lastKill.z, 1, true); this.burst(this.lastKill.x, 1, this.lastKill.z, 0xf2c14e, 40, 4); this.flashScreen('#fff4d0', 0.35); }
    const n = this.save.wave + 1, reward = M.waveReward(n, this.save), s = this.save;
    if (s.tries?.wave === n && s.tries.count >= M.MAX_TRIES) this.unlock('ultimointento');
    if (n >= 50 && !this.robots.length) this.unlock('sinrobots');
    if (n >= 50 && !this.structures.some(x => x.type !== 'wall' && !x.dead)) this.unlock('sintorretas');
    if (n >= 100) this.unlock('muro'); if (n >= 500) this.unlock('salto20'); if (n >= 1000) this.unlock('salto40'); if (n >= 2000) this.unlock('oleada2000'); if (n >= 5000) this.unlock('oleada5000');
    if (n >= 200 && !this.waveStats.coreHit) this.unlock('intocable200');
    if (n >= 150 && !Object.values(s.perks || {}).some(l => l > 0)) this.unlock('puro');
    if (!this.mission) this.resolveRaids(false);
    if (!this.mission && this.save.research.reconstruccion && this.fallen?.length) this.after(2.5, () => this.rebuyFallen(true));
    if (!this.mission) { const by = {}; for (const x of [...this.structures, ...this.robots]) if (x.wdmg > 0) by[x.type] = (by[x.type] || 0) + x.wdmg; s.learn = M.learnUpdate(s.learn, by); for (const st of this.structures) st.stormed = false; }
    if (!this.mission) { const tur = this.structures.reduce((t, x) => t + (x.wdmg || 0), 0), rob = this.robots.reduce((t, x) => t + (x.wdmg || 0), 0), ad = M.adaptation(n, tur, rob); if (ad) { s.adapt = ad; this.after(3.2, () => this.toast(ad.turret ? 'Los Vítreos se han adaptado a tus torretas: la próxima oleada les hacen un 40 % menos. Mezcla con robots y tu rifle.' : 'Los Vítreos se han adaptado a tus robots: la próxima oleada les hacen un 40 % menos. Mezcla con torretas.')); } else delete s.adapt; }
    if (!this.mission) {
      const ok = id => this.machines.some(m => m.id === id && !m.dead), gs = ok('oxigeno') ? M.gardenShards(n, s) : 0, ms = ok('minero') ? M.miningScrap(n, s) : 0, sv = ok('prensa') ? Math.round((this.waveLostValue || 0) * M.salvageK(s)) : 0;
      s.shards += gs; s.scrap += ms + sv; this.lastSalvage = sv;
      const parts = [gs && `+${fmt(gs)} esquirlas del jardín`, ms && `+${fmt(ms)} chatarra minada`, sv && `+${fmt(sv)} recuperada por la prensa`].filter(Boolean);
      if (parts.length) this.after(2, () => this.toast(parts.join(' · ')));
    }
    const best0 = s.best, quick = M.pactFlag(s, 'clock') && this.waveT < 90; if (quick) { reward.scrap *= 2; reward.shards *= 2; }
    delete s.tries; s.wave = n; s.best = Math.max(s.best, n); s.scrap += reward.scrap; if (s.debt > 0 && !this.mission) { const d = Math.min(s.debt, s.scrap); s.scrap -= d; s.debt -= d; if (s.debt < 1) delete s.debt; this.after(5.4, () => this.toast(`Pagado lo que te fió la flota: −${fmt(d)}.`)); } s.shards += reward.shards; s.memory += reward.memory; s.favor += M.favorPerWave(n, s);
    // The way back after a fall: a win clears several waves, with the loot of all of them.
    let leap = 0, leapPay = 0; if (!this.mission && M.backOn(s, n)) { leap = M.backSkip(s, n, this.waveStats.minCore); for (let k = 1; k <= leap; k++) { const r = M.waveReward(n + k, s), l = M.killLoot(n + k, s); leapPay += r.scrap + l.scrap; s.shards += r.shards + l.shards; s.favor += M.favorPerWave(n + k, s); } s.scrap += leapPay; s.wave = n + leap; s.best = Math.max(s.best, s.wave); s.back = { ...s.back, pick: true }; }
    if (s.back && n >= Math.ceil(s.back.to / 50) * 50) delete s.back;
    const inf = M.infiniteAchievement(n); if (inf) this.unlock(inf.id);
    if (M.corruption(n) >= 5) this.unlock('corrupcion');
    if (this.eclipse) this.unlock('eclipse');
    this.cleanupWave();
    this.missionOffer = M.missionFor(n);
    if (this.missionOffer && s.radio.last !== n) setTimeout(() => { this.whisper(`RADIO: …${M.MISSIONS[this.missionOffer?.id]?.name || 'una estación'} pide ayuda… cambio…`); const o = this.missionOffer; if (o) this.toast(`Llamada de socorro: hasta ${fmt(M.missionPlan(o.id, n + 1, s).max.scrap)} de chatarra si ayudas. Abre la radio (C).`); }, 4200);
    for (const a of M.ACHIEVEMENTS) if (a.id.startsWith('oleada') && n >= Number(a.id.slice(6))) this.unlock(a.id);
    if (n >= 10 && !this.waveStats.coreHit) this.unlock('intacto');
    if (n >= 10 && !this.waveStats.hatchLost) this.unlock('muralla');
    if (this.waveStats.minCore < 0.1) this.unlock('porlospelos');
    const p = this.player; p.hp = this.playerMax(); if (p.dead) { p.dead = 0; p.pos.set(0, 0, 3); p.mesh.visible = true; }
    this.bullets = [];
    for (const f of this.flares) { this.scene.remove(f.pool); this.scene.remove(f.obj); } this.flares = [];
    for (const k of Object.keys(this.cool)) this.cool[k] = 0;
    if (!this.mission) { const a0 = M.alertLevel(s), a1 = M.isOpen(s, 'alert', n) ? M.alertAfter(s, n, { won: true, minCore: this.waveStats.minCore }) : a0; if (a1) s.alert = a1; else delete s.alert; if (a1 > a0) this.after(4.4, () => this.toast(`Alerta ${a1}: lo has ganado sin despeinarte. Vendrán algo más fuertes (+${Math.round((M.alertHp(s) - 1) * 100)} % de vida, +${Math.round((M.alertDmg(s) - 1) * 100)} % de daño) y dejarán más.`)); else if (a1 < a0) this.after(4.4, () => this.toast(`La alerta baja a ${a1}: el Cristal te ve tocado.`)); }
    this.recordWave(true); this.undoDetach(); this.phase = 'build'; if (!this.mission) { this.retos.won(n); this.rules.end(true); } if (!this.mission) this.afterWave(n, best0); this.sound.setTension(0); this.lastZoneHurt = this.zoneHurt || {}; this.lastZoneKills = this.zoneKills || {}; this.persist(true);
    for (let i = 0; i < 4; i++) this.after(0.18 * i, () => { this.ringFx(0, 0.3, 0, i % 2 ? 0xffffff : 0x3ff0d0, 3 + i * 3, 0.9); this.burst(0, 2.4, 0, 0x3ff0d0, 24, 5); });
    this.flashLight.position.set(0, 3, 0); this.flashLight.color.set(0x3ff0d0); this.flashLight.intensity = 40;
    this.banner(`OLEADA ${n} SUPERADA`, `+${fmt(reward.scrap)} chatarra · +${fmt(reward.shards)} esquirlas${quick ? ' · CONTRARRELOJ: EL DOBLE' : ''}`);
    const unlocked = Object.entries(M.MODULES).find(([, m]) => m.unlock === n && !m.auto);
    if (!this.mission && this.stationSignature() !== this.stationSig) this.buildStation();
    if (unlocked) { setTimeout(() => this.toast(`${unlocked[1].name}: ya puedes acoplarlo. Pulsa M o ${this.touch ? 'toca' : 'haz clic en'} el holograma.`), 2000); }
    const next = M.unlocksAt(n + 1);
    if (next.length) setTimeout(() => this.queueNews(), 2600);
    if (this.allRepairs().length) setTimeout(() => this.toast('Nada se repara solo: revisa compuertas, torretas y el reactor.'), 3600);
    if (leap) this.after(0.9, () => { this.sound.stinger?.('victory'); this.warp?.(); W.sunburst(this, 0, 0, { color: 0x55f0ff, size: 24, secs: 1.4 }); this.cinematic({ eyebrow: 'LA VUELTA', title: `AVANZAS ${leap + 1} OLEADAS`, sub: `De la ${n} a la ${n + leap}, cobradas todas: +${fmt(leapPay)} de chatarra. Caíste en la ${s.back?.to ?? n + leap + 1}.`, kind: 'win hito', secs: 2.6 }); });
    if (s.back?.pick) this.after(leap ? 3.4 : 1.6, () => this.chooseBack());
    this.renderTools(); this.renderNext(); this.updateHud(true);
  }
  // One of three improvements for the rest of the way back (BACK_BOONS).
  chooseBack() { if (this.phase !== 'build' || this.mission || this.choosing || !this.save.back?.pick) return false; this.choosing = true; this.openPanel(null); this.overlay(HL.backHtml(this.save)); return true; }
  pickBack(id) { if (!M.takeBack(this.save, id)) return; const b = M.BACK_BOONS[id]; this.powersChanged(); this.endChoosing(); this.persist(true); this.sound.build(); this.burst(0, 2.2, 0, b.color, 50, 5); for (let i = 0; i < 3; i++) this.after(i * 0.14, () => this.ringFx(0, 0.3, 0, b.color, 3 + i * 3, 0.7)); }
  cleanupWave() {
    this.gunner.exit(); if (this.phase !== 'wave' || this.coreHp <= 0) this.rules.end(false);
    FR.cleanup(this); this.meltFrost(); this.pw?.waveEnd(); this.evNow = [];
    this.sound.setBoss(false); // the boss theme lasts until the wave is over
    LE.unchain(this); this.truce = false; this.wideT = 0; this.gravK = 1; this.magnet = false; this.solarOff = false; this.echoes = false; this.corrupt = null; this.variant = null; this.jamAll = false; this.bloodK = 0;
    this.frenzy = null; this._hz?.clear(); this.spRun?.refund?.(); this.spRun = null;
    for (const fr of this.frigates) this.dropFrigate(fr); this.frigates = []; for (const f of this.fxs) for (const o of f.objs) this.scene.remove(o); this.fxs = [];
    for (const a of this.allies) if (!a.merc) { this.scene.remove(a.mesh); this.burst(a.pos.x, 0.6, a.pos.z, 0x55c8ff, 8, 2); }
    this.allies = []; this.mercs?.waveEnd(); this.tamer?.waveEnd(); this.late?.clear(); this.marines?.clear(); this.mono?.clear(); this.barrier = 0;
    for (const r of this.rifts) this.scene.remove(r.mesh); this.rifts = [];
    for (const l of this.lamps) { l.off = false; l.pool.visible = true; }
    this.eclipse = false; this.storm = null;
  }
  stationSignature() { const s = this.save; return JSON.stringify([M.activeHatches(s).map(h => h.id), Object.keys(M.MODULES).filter(id => M.moduleVisible(s, id)), M.builtAreas(s), s.wave + 1 > M.MANDO_WAVE, !this.mission && M.isEaterWave(s.wave + 1)]); }
  // Bosses that come back evolved (M.BOSS_EVO): fury below half life, invulnerable bursts, spawn of lesser Vítreos, shock waves.
  bossEvo(e, dt) {
    if (e.inv > 0) { e.inv -= dt; if (Math.random() < dt * 10) this.burst(e.pos.x, 1.4, e.pos.z, 0x9ff6ff, 1, 1.2); }
    if (e.evo >= 1 && !e.furious && e.hp < e.maxHp / 2) { e.furious = true; e.speedK = (e.speedK || 1) * 1.6; e.dmg *= 1.6; this.explosionFx(e.pos.x, e.pos.z, 2, 0xff3b3b, 0.6); this.whisper(`VERA: ${e.def.name} ha entrado en furia.`); }
    if (e.evo >= 2 && (e.shT -= dt) <= 0) { e.shT = 15; e.inv = 3; this.ringFx(e.pos.x, 0.5, e.pos.z, 0x9ff6ff, 2.4, 0.5); }
    if (e.evo >= 3 && (e.prT -= dt) <= 0) { e.prT = 10; const kind = M.ENEMIES.swarmer ? 'swarmer' : 'moth'; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; this.spawn({ type: kind, elite: false, mutation: null, hk: 0.5 }, new THREE.Vector3(e.pos.x + Math.cos(a) * 1.2, 0, e.pos.z + Math.sin(a) * 1.2)); } this.burst(e.pos.x, 1, e.pos.z, 0xff9aff, 14, 3); }
    if (e.evo >= 4 && (e.onT -= dt) <= 0) { e.onT = 12; for (const s of this.structures) if (!s.dead && dist2d(s.x - e.pos.x, s.z - e.pos.z) < 6) s.off = Math.max(s.off || 0, 3); this.ringFx(e.pos.x, 0.3, e.pos.z, 0x7a40ff, 6, 0.6); this.shake = Math.max(this.shake, 0.4); }
  }
  // Breakaway (M.detachFor): the module's corridor tears off; only portals cross it until the wave ends.
  doDetach() {
    const d = this.detachPlan; if (!d || this.detach) return;
    const tiles = this.zoneTiles(d.cut); if (!tiles.length) return;
    this.detach = { ...d }; this.detachKeys = new Set(tiles.map(t => M.tileKey(t.x, t.z)));
    const g = new THREE.Group();
    for (const t of tiles) { const v = V.box(g, 1, 0.06, 1, t.x, 0.04, t.z, 0x02030a, 0x000000); v.userData.noFlash = true; if (Math.random() < 0.4) V.box(g, 0.08, 0.08, 0.08, t.x + (Math.random() - 0.5), 0.2, t.z + (Math.random() - 0.5), 0x9fe8ff, 0x55c8ff); }
    g.visible = false; this.scene.add(g); this.detach.mesh = g;
    this.detachImpact(d, tiles);
    // Whoever stood in the corridor is pushed back inside.
    const p = this.player; if (this.detachKeys.has(M.tileKey(Math.round(p.pos.x), Math.round(p.pos.z)))) { const t = this.zoneTiles(d.areas[0])[0] || { x: 0, z: 3 }; p.pos.set(t.x, 0, t.z); }
    for (const r of this.robots) if (this.detachKeys.has(M.tileKey(Math.round(r.pos.x), Math.round(r.pos.z)))) { const t = this.zoneTiles(d.areas[0])[0]; if (t) r.pos.set(t.x, 0, t.z); }
    this.banner('¡DESACOPLE!', `${M.machineName(d.module)} se ha soltado de la estación. Solo llegas con portales: lo de dentro tiene que aguantar solo.`, 'bad');
    this.fieldsDirty = true; this.robotPaths.clear();
  }
  undoDetach() {
    if (!this.detach) return;
    if (this.detach.mesh) this.scene.remove(this.detach.mesh);
    const mod = this.detach.module; this.detach = null; this.detachKeys = null; this.fieldsDirty = true;
    for (const e of this.enemies) e.float = false;
    if (this.dv) { this.dv.phase = 'back'; this.dv.t = 0; this.dv.from = this.dv.amt; }
    if (this.phase !== 'wave') this.toast(`Los ingenieros han vuelto a acoplar ${M.machineName(mod)}.`);
  }
  // ---------------- Breakaway, the film ----------------
  // A meteor falls on the module's corridor, it blows up, the corridor breaks into slabs that tumble into the void and the whole
  // module (its zones, with everything in them) drifts away DETACH_DIST tiles. Only what you SEE moves: the game keeps every
  // position where it was (the corridor is cut, as before); the render shifts what lies in the module (warpBegin / warpEnd,
  // particles, beams, labels) and clicks are shifted back (unwarpVec), so nothing collides, jumps or vanishes. When the wave
  // ends the module drifts back and the corridor is welded again.
  detachGeo(d) {
    const rect = id => { const a = M.AREAS[id]; return { x0: a.x0 - 0.5, x1: a.x1 + 0.5, z0: a.z0 - 0.5, z1: a.z1 + 0.5 }; };
    const cut = rect(d.cut), mods = d.areas.filter(id => M.AREAS[id]).map(rect), cx = (cut.x0 + cut.x1) / 2, cz = (cut.z0 + cut.z1) / 2;
    let mx = 0, mz = 0; for (const r of mods) { mx += (r.x0 + r.x1) / 2 / mods.length; mz += (r.z0 + r.z1) / 2 / mods.length; }
    const alongX = Math.abs(mx - cx) > Math.abs(mz - cz), sx = alongX ? Math.sign(mx - cx) || 1 : 0, sz = alongX ? 0 : Math.sign(mz - cz) || 1;
    // u runs along the corridor from the station's end (0) to the module's end (1).
    const u0 = alongX ? (sx > 0 ? cut.x0 : cut.x1) : (sz > 0 ? cut.z0 : cut.z1), u1 = alongX ? (sx > 0 ? cut.x1 : cut.x0) : (sz > 0 ? cut.z1 : cut.z0);
    return { cut, mods, sx, sz, alongX, u0, u1, cx, cz };
  }
  // How much of the drift a point gets (0 = stays with the station, 1 = goes with the module).
  detachF(x, z) {
    const g = this.dv?.geo; if (!g) return 0;
    for (const r of g.mods) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return 1;
    const c = g.cut, across = g.alongX ? z >= c.z0 - 0.6 && z <= c.z1 + 0.6 : x >= c.x0 - 0.6 && x <= c.x1 + 0.6;
    if (across) { const u = g.alongX ? x : z, t = (u - g.u0) / (g.u1 - g.u0); if (t >= 0 && t <= 1) return t * t * (3 - 2 * t); }
    // Outside the hull near the module (creatures coming from space, drillers): fades out over 3 tiles, never on the station's floor.
    if (this.floor.has(M.tileKey(Math.round(x), Math.round(z)))) return 0;
    let best = 0; for (const r of g.mods) { const dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1), dd = dist2d(dx, dz); if (dd < 3) best = Math.max(best, 1 - dd / 3); }
    return best;
  }
  warpVec(v) { const dv = this.dv; if (!dv || dv.amt <= 0.001) return v; const f = this.detachF(v.x, v.z); if (f) { const k = f * dv.amt * DETACH_DIST; v.x += dv.geo.sx * k; v.z += dv.geo.sz * k; } return v; }
  unwarpVec(v) { const dv = this.dv; if (!dv || dv.amt <= 0.001) return v; const x = v.x, z = v.z; for (let i = 0; i < 4; i++) { const k = this.detachF(v.x, v.z) * dv.amt * DETACH_DIST; v.x = x - dv.geo.sx * k; v.z = z - dv.geo.sz * k; } return v; }
  // Just for the render: what stands in the module is drawn where the module is now, then put back.
  warpBegin() {
    const dv = this.dv; if (!dv || dv.amt <= 0.001) return null;
    const skip = this._warpSkip || (this._warpSkip = new Set());
    skip.clear(); for (const o of [this.station, this.spaceFx?.root, this.spaceFx?.dust, this.camera, this.hemi, this.sun, this.sun.target, this.bank.mesh, this.chunks, this.impostors, dv.fx]) if (o) skip.add(o);
    const list = this._warpList || (this._warpList = []); list.length = 0;
    for (const o of this.scene.children) {
      if (skip.has(o) || o.isLine) continue;
      const f = this.detachF(o.position.x, o.position.z); if (!f) continue;
      const k = f * dv.amt * DETACH_DIST, ox = dv.geo.sx * k, oz = dv.geo.sz * k; o.position.x += ox; o.position.z += oz; list.push(o, ox, oz);
    }
    return list;
  }
  warpEnd(list) { for (let i = 0; i < list.length; i += 3) { const o = list[i]; o.position.x -= list[i + 1]; o.position.z -= list[i + 2]; } }
  detachMeteor() {
    const d = this.detachPlan; if (!d || this.dv) return;
    const geo = this.detachGeo(d), fx = new THREE.Group(); this.scene.add(fx);
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), new THREE.MeshLambertMaterial({ color: 0x3a2418, emissive: 0xff4a10, emissiveIntensity: 0.9, flatShading: true }));
    fx.add(rock); // no light of its own: adding one rebuilt every shader of the game, a freeze of half a second
    // Where it will hit: a red circle on the corridor that fills up.
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.2, 2.2, 48), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    mark.rotation.x = -Math.PI / 2; mark.position.set(geo.cx, 0.06, geo.cz); fx.add(mark);
    const from = new THREE.Vector3(geo.cx + 12, 26, geo.cz - 14); rock.position.copy(from);
    this.dv = { plan: d, geo, fx, rock, mark, from, to: new THREE.Vector3(geo.cx, 0.4, geo.cz), phase: 'meteor', t: 0, amt: 0, pieces: [], edges: [] };
    this.whisper(`VERA: ¡Meteorito! Va directo al pasillo de ${M.machineName(d.module)}. Sal de ahí.`); this.sound.alarm();
    this.autoFocus(geo.cx, geo.cz, DETACH_FALL + 1.5, true);
  }
  detachImpact(d, tiles) {
    if (!this.dv) this.detachMeteor();
    const dv = this.dv, g = dv.geo; dv.phase = 'out'; dv.t = 0;
    if (dv.rock) { dv.fx.remove(dv.rock); dv.rock = null; } if (dv.mark) { dv.fx.remove(dv.mark); dv.mark = null; }
    // The blast: a big one in the middle, a chain along the corridor, shock rings and the screen goes orange.
    this.explosionFx(g.cx, g.cz, 3.2, 0xff7a2a, 0.6); this.ringFx(g.cx, 0.2, g.cz, 0xffd0a0, 9, 0.9); this.ringFx(g.cx, 0.25, g.cz, 0xff5a1a, 6, 1.2);
    this.flashScreen('#ffb070', 0.55); this.vignette('255,120,40', 0.8); this.addShake(1.6); this.punch(0.35); this.sound.boom(); this.after(0.25, () => this.sound.boom());
    W.impact(this, '#ffb070'); W.shockwave(this, g.cx, g.cz, { color: 0xff7a2a, radius: 9, secs: 1, push: 2, stun: 0.8 }); W.blackout(this, { secs: 1.4, depth: 0.45 }); W.sky(this);
    tiles.forEach((t, i) => this.after(0.05 + i * 0.035 + Math.random() * 0.1, () => { if (i % 2 === 0) this.explosionFx(t.x, t.z, 1.3, i % 4 ? 0xff9a3c : 0xffe0a0, 0.5); this.debris(t.x, 0.6, t.z, 0x6d7d91, 4, 5); }));
    // The corridor breaks into its slabs and wall plates, which tumble out into the void and fall away.
    const a = M.AREAS[d.cut], slabGeo = new THREE.BoxGeometry(0.96, 0.14, 0.96), slabMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(a.tint).multiplyScalar(0.8), transparent: true }), wallMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(a.tint).multiplyScalar(1.3), transparent: true });
    for (const t of tiles) {
      const side = Math.random() < 0.5 ? -1 : 1, u = g.alongX ? (t.x - g.u0) / (g.u1 - g.u0) : (t.z - g.u0) / (g.u1 - g.u0);
      const m = new THREE.Mesh(slabGeo, slabMat); m.position.set(t.x, -0.06, t.z); dv.fx.add(m);
      const lat = (1.2 + Math.random() * 2.2) * side, push = (u - 0.5) * 2.2 + (Math.random() - 0.5);
      dv.pieces.push({ m, vx: g.alongX ? g.sx * push : lat, vz: g.alongX ? lat : g.sz * push, vy: 2 + Math.random() * 2.5, sx: (Math.random() - 0.5) * 3, sz: (Math.random() - 0.5) * 3, life: 6 + Math.random() * 2 });
      if (Math.random() < 0.5) {
        const w = new THREE.Mesh(slabGeo, wallMat); w.scale.set(0.95, 6 + Math.random() * 3, 0.16); w.position.set(t.x + (g.alongX ? 0 : 0.5 * side), 0.6, t.z + (g.alongX ? 0.5 * side : 0)); w.rotation.y = g.alongX ? 0 : Math.PI / 2; dv.fx.add(w);
        dv.pieces.push({ m: w, vx: g.alongX ? (Math.random() - 0.5) : side * (2 + Math.random() * 2), vz: g.alongX ? side * (2 + Math.random() * 2) : (Math.random() - 0.5), vy: 3 + Math.random() * 2, sx: (Math.random() - 0.5) * 4, sz: (Math.random() - 0.5) * 4, life: 6 + Math.random() * 2 });
      }
    }
    // Torn edges, red hot and cooling: one stays with the station, the other leaves with the module.
    const w = g.alongX ? g.cut.z1 - g.cut.z0 : g.cut.x1 - g.cut.x0, edgeGeo = new THREE.BoxGeometry(g.alongX ? 0.14 : w, 0.22, g.alongX ? w : 0.14);
    dv.edges = [g.u0, g.u1].map((u, i) => { const m = new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({ color: 0xffb060 })); m.position.set(g.alongX ? u : g.cx, 0.02, g.alongX ? g.cz : u); m.userData.base = m.position.clone(); m.userData.module = i === 1; dv.fx.add(m); return m; });
    dv.sparkT = 0;
  }
  updateDetachVis(dt) {
    const dv = this.dv, g = dv.geo;
    // Something else took over (a retry, the title screen, a mission): put everything back as it was.
    if (dv.phase === 'meteor' && !this.detachPlan) { this.clearDetachVis(); return; }
    if (dv.phase === 'out' && !this.detach) { dv.phase = 'back'; dv.t = 0; dv.from = dv.amt; }
    dv.t += dt;
    if (dv.phase === 'meteor' && dv.rock) {
      const k = Math.max(0, Math.min(1, 1 - ((this.detachAt ?? 0) - (this.waveT ?? 0)) / DETACH_FALL)), e = k * k;
      // In step with the wave clock: it lands exactly when the corridor breaks.
      dv.rock.position.lerpVectors(dv.from, dv.to, e); dv.rock.rotation.x += dt * 6; dv.rock.rotation.z += dt * 4; dv.rock.scale.setScalar(0.8 + k * 0.6);
      const p = dv.rock.position; if (dt > 0) this.burst(p.x, p.y, p.z, Math.random() < 0.5 ? 0xff7a2a : 0xffd070, 3, 1.2);
      dv.mark.material.opacity = 0.15 + 0.5 * k + 0.2 * Math.sin(dv.t * 18); dv.mark.scale.setScalar(0.6 + 0.6 * k);
      if (k > 0.7) this.addShake(0.15 + (k - 0.7));
    } else if (dv.phase === 'out') {
      const k = Math.min(1, dv.t / 3.2); dv.amt = k < 1 ? 1 + 0.08 * Math.sin(k * Math.PI) - Math.pow(1 - k, 3) : 1 + Math.sin((dv.t - 3.2) * 0.6) * 0.03; // eases out, then bobs adrift
      if ((dv.sparkT -= dt) <= 0) { dv.sparkT = 0.12 + Math.random() * 0.25; const e = dv.edges[Math.random() < 0.5 ? 0 : 1]; if (e && dv.t < 8) { const along = (Math.random() - 0.5) * (g.alongX ? g.cut.z1 - g.cut.z0 : g.cut.x1 - g.cut.x0); this.burst(e.userData.base.x + (g.alongX ? 0 : along), 0.15, e.userData.base.z + (g.alongX ? along : 0), 0xffc070, 3, 1.6); } }
    } else if (dv.phase === 'back') {
      const k = Math.min(1, dv.t / 2.4); dv.amt = (dv.from ?? 1) * (1 - k * k * (3 - 2 * k));
      if (k >= 1) { this.weldDetach(); return; }
    }
    // The module's zones (floor, walls, hatches, scenery) go with it; the corridor is gone while it is out.
    for (const id of dv.plan.areas) this.areaGroups?.[id]?.position.set(g.sx * dv.amt * DETACH_DIST, 0, g.sz * dv.amt * DETACH_DIST);
    const cutGrp = this.areaGroups?.[dv.plan.cut]; if (cutGrp) cutGrp.visible = dv.phase === 'meteor';
    for (const e of dv.edges) { const b = e.userData.base, m = e.userData.module ? dv.amt * DETACH_DIST : 0, heat = Math.max(0.12, 1 - (dv.phase === 'out' ? dv.t : 8) / 7); e.position.set(b.x + g.sx * m, b.y, b.z + g.sz * m); e.material.color.setRGB(0.35 + 0.65 * heat, 0.12 + 0.5 * heat, 0.06 + 0.2 * heat); }
    for (let i = dv.pieces.length - 1; i >= 0; i--) {
      const q = dv.pieces[i]; q.life -= dt; q.vy -= dt * 3.2;
      q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt; q.m.rotation.x += q.sx * dt; q.m.rotation.z += q.sz * dt;
      if (q.life < 1.5) q.m.material.opacity = Math.max(0, q.life / 1.5);
      if (q.life <= 0) { dv.fx.remove(q.m); dv.pieces.splice(i, 1); }
    }
  }
  // Back in its place: the corridor is welded (a line of sparks) and everything is where the game always had it.
  weldDetach() {
    const dv = this.dv; if (!dv) return;
    for (const t of this.zoneTiles(dv.plan.cut).filter((_, i) => i % 2 === 0)) { this.burst(t.x, 0.2, t.z, 0x9fe8ff, 6, 2); this.burst(t.x, 0.2, t.z, 0xffffff, 3, 1.5); }
    this.ringFx(dv.geo.cx, 0.2, dv.geo.cz, 0x9fe8ff, 4, 0.6); this.sound.build();
    this.clearDetachVis();
  }
  clearDetachVis() {
    const dv = this.dv; if (!dv) return;
    for (const id of dv.plan.areas) this.areaGroups?.[id]?.position.set(0, 0, 0);
    if (this.areaGroups?.[dv.plan.cut]) this.areaGroups[dv.plan.cut].visible = true;
    this.scene.remove(dv.fx); dv.fx.traverse(o => { if (o.isMesh) { o.geometry?.dispose?.(); o.material?.dispose?.(); } });
    this.dv = null;
  }
  // A compact record of the wave just played (Mando → Resumen/Análisis), kept in the save.
  recordWave(won) {
    const b = this.bb; if (!b || this.mission) return;
    const coreTot = Object.values(b.coreBy || {}).reduce((t, v) => t + v, 0) || 1;
    this.lastbbMem = { n: b.n, won, secs: Math.round(this.waveT || 0), core: Math.max(0, Math.min(1, this.coreHp / (this.coreMax || 1))), dmg: { ...b.dmg },
      coreBy: Object.entries(b.coreBy || {}).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([t, v]) => [t, Math.round((v / coreTot) * 100) / 100]),
      lost: Object.values(b.lost || {}).reduce((t, v) => t + v, 0), robots: (b.robots || []).length, hatches: (b.hatches || []).length };
    this.save.lastbb = this.lastbbMem;
    // The wave log (server side, for tuning): the result, who did the damage, and what the defence looked like.
    try {
      const tot = Object.values(b.dmg || {}).reduce((t, v) => t + v, 0) || 1, live = this.structures.filter(s => s.type !== 'wall'), tur = {}, rob = {};
      for (const s of live) tur[s.type] = (tur[s.type] || 0) + 1; for (const r of this.robots) rob[r.type] = (rob[r.type] || 0) + 1;
      const hs = [...this.hatches.values()];
      this.api.log?.({ ...this.lastbbMem, dmg: Object.fromEntries(Object.entries(b.dmg || {}).map(([k, v]) => [k, v / tot])), attempt: this.save.tries?.wave === b.n ? this.save.tries.count : 1,
        ver: this.api.version || '', rf: Object.values(M.rifleBuild(this.save)).join('/'), sp: M.encounterFor(b.n)?.id || M.setPieceFor(b.n)?.id || (M.soloBossFor(b.n) ? M.SOLO.id : null), irr: Boolean(M.irruptionFor(b.n)), alert: M.alertLevel(this.save), god: Boolean(this.god && Object.values(this.godOn || {}).some(Boolean)),
        build: { turrets: tur, robots: rob, walls: this.structures.length - live.length, lvl: live.length ? live.reduce((t, s) => t + s.lvl, 0) / live.length : 0, hatchLvl: hs.length ? hs.reduce((t, h) => t + h.lvl, 0) / hs.length : 0, reactor: this.save.reactor },
        eco: { scrap: this.save.scrap, shards: this.save.shards, research: Object.values(this.save.research).reduce((t, v) => t + v, 0) },
        // Unit by unit: where everything stood, its level, what it did this wave, and whether it ended the wave alive.
        units: {
          turrets: live.map(s => [s.type, s.x, s.z, s.lvl, Math.round(s.wdmg || 0), s.wkills || 0, s.dead ? 0 : 1, this.zoneOf(s.x, s.z) || '']),
          walls: this.structures.filter(s => s.type === 'wall').map(s => [s.x, s.z, s.lvl, s.dead ? 0 : 1]),
          robots: this.robots.map(r => [r.type, r.lvl, r.spec || '', r.mode === 'patrol' ? r.zone || '' : r.mode, Math.round(r.wdmg || 0), r.wkills || 0, Math.round(r.wrep || 0)]),
          fallen: (b.robots || []).slice(0, 60),
          hatches: hs.map(h => [h.def.id, h.lvl, h.broken ? 0 : 1]),
          machines: this.machines.map(m => [m.id, m.dead ? 0 : Math.round((m.hp / m.maxHp) * 100) / 100]),
          allies: { ...(this.allyStats || {}), dmg: Math.round(b.dmg?.ally || 0) },
          player: { dmg: Math.round(b.dmg?.player || 0), dead: this.player.dead ? 1 : 0 },
        },
        research: { ...this.save.research }, modules: { ...this.save.modules } });
    } catch {}
  }
  // Tutorial (first run only): a card with the step, the buttons to press glowing, and a ring where to build first.
  renderTutorial(force = false) {
    const t = (this.phase === 'build' || this.phase === 'wave') && !this.mission && M.tutorialOn(this.save) ? M.tutorialStep(this.serialise()) : null, key = t ? `${t.id}:${t.affordable}:${this.phase}` : '';
    for (const el of this.stage.querySelectorAll('.dv-hl')) if (!t || !t.hl || !el.matches(t.hl)) el.classList.remove('dv-hl');
    if (t?.hl && this.phase === 'build') for (const el of this.stage.querySelectorAll(t.hl)) el.classList.add('dv-hl');
    if (t && (t.id === 'build' || t.id === 'two') && this.phase === 'build' && (this.tutRing = (this.tutRing || 0) - 0.5) <= 0) {
      this.tutRing = 1.5; const h = M.waveBreaches(this.save.wave + 1, this.save)[0]; if (h) { const [x, z] = h.tiles[1] || h.tiles[0]; this.ringFx(x - h.nx * 3, 0.1, z - h.nz * 3, 0x55f0ff, 1.2, 1.2); }
    }
    if (!force && key === this.tutKey) return; this.tutKey = key;
    let el = this.stage.querySelector('.dv-tut');
    if (!t || this.phase === 'wave') { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.className = 'dv-tut'; this.stage.querySelector('.dv-hud').append(el); }
    el.innerHTML = `<small>PRIMEROS PASOS · ${t.index + 1} / ${t.total}</small><p>${esc(t.text)}</p>${t.affordable ? '' : `<p class="dv-meta">Junta ${fmt(t.cost())} de chatarra para hacerlo (o sigue jugando y vuelve luego).</p>`}<button type="button" class="dv-btn small" data-act="tutoff">Saltar el tutorial</button>`;
  }
  unlockBanner(n, list) {
    const t = document.createElement('div'); t.className = 'dv-toast ach unlock';
    t.innerHTML = `<small>NUEVO DESDE LA OLEADA ${n}</small>${list.map(x => `<b>${esc(x)}</b>`).join('')}`;
    this.el.toasts.append(t); setTimeout(() => t.classList.add('out'), 7000); setTimeout(() => t.remove(), 7600);
  }
  fail() {
    this.recordWave(false); this.undoDetach(); this.resolveRaids(true); this._hz?.clear(); // the wave's effects end with it (and put back what they had tilted)
    this.retos.failed(); this.rules.end(false); this.phase = 'failed'; this.save.stats.fails++; this.shake = 1; this.sound.boom(); this.sound.setTension(0); this.sound.setBoss(false);
    this.burst(0, 1.5, 0, 0x3ff0d0, 120, 6);
    if (this.triesLeft() <= 0) { this.restoreSnapshot(); this.save.alert = M.alertAfter(this.save, this.save.wave + 1, { won: false }); this.save.lost = true; this.phase = 'build'; this.persist(true); this.phase = 'failed'; this.gameOver(); return; }
    this.overlay(`<div class="dv-card"><small>OLEADA ${this.save.wave + 1}</small><h2>El reactor ha caído</h2><p>VERA guardó una copia de la estación de antes de la oleada. Puedes repetirla <b>una sola vez</b>: si vuelves a perderla, retrocedes a la oleada ${M.fallWave(this.save.wave) + 1} con toda tu estación y eliges un pacto.</p>
      <div class="dv-actions"><button type="button" class="dv-btn primary" data-act="retry">Repetir la oleada (último intento)</button><button type="button" class="dv-btn" data-act="newgame">Volver atrás con un pacto</button><button type="button" class="dv-btn" data-act="title">Menú</button></div>
      <p class="dv-meta">Récord: oleada ${this.save.best}</p>${this.reportHtml()}</div>`);
    this.root.querySelector('.dv-card')?.classList.add('wide');
  }
  // VERA's black box: why the reactor fell, told with a chart, a timeline and concrete advice.
  reportHtml() {
    const b = this.bb; if (!b) return '';
    const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, name = k => M.ENEMIES[k]?.name || (k === 'disparos' ? 'Disparos' : k);
    const core = Object.entries(b.coreBy).sort((x, y) => y[1] - x[1]), coreTotal = core.reduce((t, [, v]) => t + v, 0) || 1, top = core[0];
    const dmgTotal = Object.values(b.dmg).reduce((t, v) => t + v, 0) || 1, pc = v => Math.round((v / dmgTotal) * 100);
    const lostN = Object.values(b.lost).reduce((t, v) => t + v, 0), end = b.curve.at(-1)?.[0] || this.waveT || 1;
    // Reactor life over time, with the events as ticks.
    const W = 520, H = 90, pts = b.curve.map(([t, hp]) => `${((t / end) * W).toFixed(1)},${(H - hp * (H - 6) - 3).toFixed(1)}`).join(' ');
    const ticks = b.events.map(ev => `<line x1="${((ev.t / end) * W).toFixed(1)}" x2="${((ev.t / end) * W).toFixed(1)}" y1="0" y2="${H}" class="${ev.tone}"><title>${mmss(ev.t)} · ${esc(ev.text)}</title></line>`).join('');
    const chart = b.curve.length > 1 ? `<svg class="dv-bbchart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${ticks}<polyline points="${pts}"/></svg><div class="dv-bbaxis"><span>0:00</span><span>Vida del reactor durante la oleada</span><span>${mmss(end)}</span></div>` : '';
    // Advice from what actually happened.
    const tips = [], def = top && M.ENEMIES[top[0]];
    if (def?.corerunner || def?.ghost) tips.push(`${name(top[0])} atraviesa las compuertas: pon torretas y robots dentro de la sala del reactor, no solo en las entradas.`);
    if (def?.bloat || def?.sapper) tips.push(`${name(top[0])} revienta al llegar: frénalo lejos con bobinas de arco o morteros y no dejes que toque nada.`);
    if (def?.air && !def?.ghost) tips.push(`${name(top[0])} vuela: las barricadas no le paran; necesitas daño en área (arco, láser) en el camino.`);
    if (b.hatches.length >= 2) tips.push(`Cayeron ${b.hatches.length} compuertas (${b.hatches.slice(0, 3).join(', ')}): refuérzalas y pon una torre de reparación cerca.`);
    if ((b.lost.pulse || 0) + (b.lost.flame || 0) >= 3) tips.push('Perdiste muchas torretas básicas: súbelas de nivel en el mando o protégelas con escudos y barricadas delante.');
    const ad = this.save.adapt && this.save.adapt.wave === this.save.wave + 1 ? this.save.adapt : null;
    if (ad) tips.push(`Los Vítreos estaban adaptados a tus ${ad.turret ? 'torretas' : 'robots'}: mezcla más ${ad.turret ? 'robots y tu rifle' : 'torretas'}.`);
    else if (b.dmg.turret / dmgTotal > 0.8) tips.push('Casi todo el daño lo hicieron las torretas: la próxima oleada se adaptarán. Mete robots.');
    else if (b.dmg.robot / dmgTotal > 0.8) tips.push('Casi todo el daño lo hicieron los robots: la próxima oleada se adaptarán. Mete torretas.');
    if (b.robots.length >= 2) tips.push(`Cayeron ${b.robots.length} robots: repón los caídos desde el taller (mismo nivel) y pon un mecánico detrás.`);
    if (b.deaths >= 2) tips.push(`Te derribaron ${b.deaths} veces: investiga Exoesqueleto y no te quedes en primera línea.`);
    if (M.isThreatJump(M.effWave(this.save, b.n))) tips.push('Era un salto de amenaza: ahorra la oleada anterior y mejora todo de golpe justo antes.');
    if (b.n >= 60 && !this.save.legacy) tips.push('El legado se aplica solo: cuanto más lejos llegues en esta partida, más te ayudará la siguiente (veteranía, casco, chatarra inicial…).');
    if (!tips.length) tips.push('Te faltó potencia en general: sube el reactor para tener más energía y mejora en masa desde el mando.');
    const verdict = top ? `${esc(name(top[0]))} hizo el ${Math.round((top[1] / coreTotal) * 100)} % del daño al reactor` : 'El reactor cayó';
    return `<div class="dv-bb"><small>CAJA NEGRA DE VERA · OLEADA ${b.n}</small><h3>${verdict}${b.firstCore !== undefined ? ` · primer golpe a los ${mmss(b.firstCore)}` : ''}</h3>${chart}
      <div class="dv-bbgrid">
        <div><h4>Quién dañó el reactor</h4>${core.slice(0, 5).map(([k, v]) => `<div class="dv-bbbar"><span>${esc(name(k))}</span><i style="width:${Math.max(3, (v / coreTotal) * 100)}%"></i><b>${Math.round((v / coreTotal) * 100)} %</b></div>`).join('') || '<p class="dv-meta">—</p>'}</div>
        <div><h4>Tu defensa</h4>${[['turret', 'Torretas'], ['robot', 'Robots'], ['player', 'Tú'], ['ally', 'Marines']].map(([k, l]) => `<div class="dv-bbbar mine"><span>${l}</span><i style="width:${Math.max(2, pc(b.dmg[k]))}%"></i><b>${pc(b.dmg[k])} %</b></div>`).join('')}</div>
        <div><h4>Lo que perdiste</h4><p>${lostN ? Object.entries(b.lost).map(([t, n]) => `${n}× ${esc(M.STRUCTURES[t].name)}`).join(', ') : 'Ninguna torreta'}</p><p>${b.robots.length ? `Robots: ${b.robots.map(esc).join(', ')}` : 'Ningún robot'}</p><p>${b.hatches.length ? `Compuertas: ${b.hatches.map(esc).join(', ')}` : 'Ninguna compuerta'}</p><p class="dv-meta">Hasta ${b.maxAlive} Vítreos a la vez</p></div>
        <div><h4>Lo que pasó</h4><ol class="dv-bbtime">${b.events.slice(0, 12).map(ev => `<li class="${ev.tone}"><b>${mmss(ev.t)}</b> ${esc(ev.text)}</li>`).join('') || '<li>Sin incidentes: simplemente eran demasiados.</li>'}</ol></div>
      </div>
      <h4>Qué haría VERA</h4><ul class="dv-bbtips">${tips.slice(0, 4).map(t => `<li>${t}</li>`).join('')}</ul></div>`;
  }
  // Second loss of the same wave: the run is over, only a new one (helped by the record) is left.
  gameOver() {
    const s = this.save; this.phase = 'failed';
    this.overlay(HL.fallHtml(this.realSave(), fmt, { lost: true, report: this.reportHtml() }));
  }
  restoreSnapshot() {
    const keep = { fails: this.save.stats.fails, achievements: this.save.achievements, seen: this.save.seen, bread: this.save.bread, logSeen: this.save.logSeen, kills: this.save.stats.kills, lost: this.save.lost };
    // What you caught in a lost wave stays: it would hurt more than the defeat.
    const pets = this.save.pets;
    this.save = M.normaliseSave(this.snapshot); if (pets) this.save.pets = pets; if (this.save.trader?.boss) { delete this.save.trader.boss; this.after(1, () => this.toast('El Mercader ha recogido a su jefe. No te cobra nada.')); } Object.assign(this.save.stats, { fails: keep.fails, kills: Math.max(this.save.stats.kills, keep.kills) }); this.save.achievements = keep.achievements; this.save.seen = keep.seen; if (keep.bread) this.save.bread = keep.bread; if (keep.logSeen) this.save.logSeen = keep.logSeen;
    if (keep.lost) this.save.lost = true;
    this.abortWave();
    this.applySave();
  }
  // A wave left halfway (menu, retry, the last defeat): nothing of it may carry on into the next one — its timers (events,
  // milestone warnings), its flags (gravity, solar storm, interference…), the breakaway, the slow motion and the effects.
  abortWave() {
    this.timers = []; this.rules.end(false); this.retos.stop(); this.cleanupWave(); this.detachPlan = null; this.detach = null; this.detachKeys = null; this.clearDetachVis?.();
    for (const e of this.enemies) e.float = false;
    this.slowT = 0; this.canvas.style.filter = ''; this.sound.setTension(0); this.sound.setBoss(false); this.fieldsDirty = true;
  }
  retry() { this.restoreSnapshot(); this.save.alert = M.alertAfter(this.save, this.save.wave + 1, { won: false }); this.overlay(''); this.phase = 'build'; this.persist(true); this.updateHud(true); }

  // ---------------- HUD ----------------
  whisper(text) {
    const el = this.el.sub; el.textContent = text; el.hidden = false; el.className = `dv-sub${text.startsWith('RADIO') ? ' radio' : text.startsWith('PEREGRINO') ? ' pilgrim' : ''}`;
    clearTimeout(this.subTimer); this.subTimer = setTimeout(() => { el.hidden = true; }, 6000);
  }
  // The toolbar only shows what you can build, what you can research now and the next thing that is coming.
  toolsShown() {
    const s = this.save, n = s.wave + 1, lab = M.moduleLevel(s, 'lab');
    const all = Object.entries(M.STRUCTURES).filter(([, d]) => !d.open || M.isOpen(this.save, d.open)), resOf = d => d.research && M.RESEARCH[d.research];
    const ready = all.filter(([, d]) => { const r = resOf(d); return !r || s.research[d.research]; });
    const now = [...ready, ...all.filter(([, d]) => { const r = resOf(d); return r && !s.research[d.research] && (r.wave || 0) <= n && (r.lab || 1) <= lab + 1; }).slice(0, 1)];
    const soon = all.filter(([, d]) => { const r = resOf(d); return r && !s.research[d.research] && !now.some(([, x]) => x === d) && (r.wave || 0) <= M.horizon(n); })
      .sort((a, b) => ((resOf(a[1]).wave || 0) - (resOf(b[1]).wave || 0)) || (resOf(a[1]).lab || 1) - (resOf(b[1]).lab || 1)).slice(0, 1);
    return now.length > ready.length ? now : [...now, ...soon];
  }
  renderTools() {
    const s = this.save, n = s.wave + 1;
    const panels = [['mando', 'U', 'Mando', n > M.MANDO_WAVE], ['taller', 'T', 'Robots', n >= M.MODULES.taller.unlock], ['lab', 'L', 'Laboratorio', n >= M.MODULES.lab.unlock], ['station', 'M', 'Estación', true], ['radio', 'C', 'Radio', n >= 15 || M.moduleLevel(s, 'radio') > 0],
      ['fragatas', 'J', 'Fragatas', s.best >= M.FRIGATE_WAVE || M.moduleLevel(s, 'asalto') > 0 || (this.raids?.incoming || []).length > 0], ['equipo', '', 'Equipo', n >= 8], ['trofeos', '', 'Trofeos', s.best >= 45], ['planeta', '', 'Planeta', Math.max(s.best, n) >= M.RAID_FROM - 30 || Object.keys(s.mercs || {}).length > 0], ['corral', '', 'Corral', !this.raid && (M.isOpen(s, 'tamer') || Boolean(s.pets?.list?.length))], ['progreso', 'P', 'Hitos', true], ['bestiario', 'I', 'Bestiario', true], ['bitacora', '', 'Bitácora', true], ['ranking', 'Y', 'Ranking', true], ['legado', 'K', 'Legado', s.memory > 0 || s.best >= 5 || Object.keys(s.perks || {}).length > 0], ['logros', 'O', 'Logros', true]].filter(x => x[3] || this.panel === x[0]);
    const fixOn = isFix(this.dozer), dozeOn = this.dozer && !fixOn, broken = this.allRepairs().filter(x => x.kind === 'structure' || x.kind === 'hatch').length;
    // The two mass tools go first and stand out: demolish (red) and repair (green), each «hold and drag».
    const mass = `<button type="button" class="dv-tool mass dozer ${dozeOn ? 'on' : ''}" data-act="dozer" data-arg="${this.dozerPick || 'walls'}" title="Demoler en masa (Supr): mantén pulsado y arrastra por encima de lo que quieras quitar; te devuelve la chatarra"><kbd>Supr</kbd>${icon('dozer', '#ff8a6a', 'dv-ti')}<span>Demoler</span><b>${dozeOn ? 'Activo · Esc' : 'Mantén y arrastra'}</b></button>`
      + `<button type="button" class="dv-tool mass fixer ${fixOn ? 'on' : ''}" data-act="dozer" data-arg="${this.fixPick || 'fix-all'}" title="Reparar en masa (B): mantén pulsado y arrastra por encima de lo dañado; pagas lo que cueste"><kbd>B</kbd>${icon('fixer', '#6dff9c', 'dv-ti')}<span>Reparar</span><b>${fixOn ? 'Activo · Esc' : broken ? `${broken} dañadas` : 'Mantén y arrastra'}</b></button><span class="dv-toolsep"></span>`;
    const shown = this.toolsShown(), have = {}; for (const x of this.structures) if (M.STRUCTURES[x.type].max) have[x.type] = (have[x.type] || 0) + 1; this.el.tools.classList.toggle('many', shown.length > 15);
    this.el.tools.innerHTML = mass + shown.map(([t, d]) => {
      const lock = this.locked(t), r = d.research && M.RESEARCH[d.research], soon = lock && r?.wave && n < r.wave, needLab = lock && !soon && (r.lab || 1) > M.moduleLevel(s, 'lab');
      return `<button type="button" class="dv-tool ${this.tool === t ? 'on' : ''} ${lock ? 'locked' : ''} ${s.scrap < d.cost ? 'poor' : ''}" data-act="tool" data-arg="${t}" title="${esc(d.name)}: ${esc(d.text)}">
        <kbd${d.max ? ' class="n"' : ''}>${d.max ? `${have[t] || 0}/${M.pieceMax(s, t)}` : d.key}</kbd>${thumb(`turret:${t}`, 'dv-ti')}<span>${esc(d.name)}</span><b>${soon ? `Oleada ${r.wave}` : needLab ? `Lab. ${r.lab || 1}` : lock ? 'Investigar' : cost(d.cost, 0, M.structPower(t, s))}</b></button>`;
    }).join('');
    // Panels live in their own column on the left, so the bottom bar is only for building.
    this.el.rail.innerHTML = panels.map(([p, k, name]) =>
      `<button type="button" class="dv-railbtn ${this.panel === p ? 'on' : ''} ${((p === 'taller' || p === 'lab') && !M.moduleLevel(s, p)) || (p === 'radio' && n < 20) ? 'locked' : ''}" data-act="panel" data-arg="${p}" title="${name}${k ? ` (${k})` : ''}${p === 'bitacora' ? ': todo lo que ha ido apareciendo, para releerlo' : ''}">${k ? `<kbd>${k}</kbd>` : ''}<i class="dv-glyph">${icon(...(PANEL_ICON[p] || ['warn', '#fff']))}</i><span>${name}</span>${(b => b ? `<em class="dv-railnew" title="${b} pendiente${b > 1 ? 's' : ''}">${b}</em>` : '')(p === 'bitacora' ? this.logUnread() : p === 'bestiario' ? M.unreadBeasts(s).length : p === 'trofeos' ? M.trophiesPending(s).length + (s.sealFree || 0) : p === 'planeta' ? Number(M.raidState(s).open) : 0)}</button>`).join('');
  }
  // A stats table that shows every number that changes with the next level, and by how much.
  deltaHtml(cur, nxt, rows) {
    return `<dl class="dv-delta">${rows.map(([label, get, digits = 0]) => {
      const a = get(cur), b = nxt ? get(nxt) : a; if (!a && !b) return '';
      const f = v => (digits ? v.toFixed(digits) : fmt(v)), up = nxt && b > a * 1.0005;
      return `<dt>${label}</dt><dd>${f(a)}${up ? ` → <b class="up">${f(b)}</b> <small class="up">+${Math.round((b / a - 1) * 100)} %</small>` : ''}</dd>`;
    }).join('')}</dl>`;
  }
  turretRows() { return [['Daño', x => x.dmg], ['Disparos/s', x => x.rate, 1], ['Daño por segundo', x => x.dmg * (x.rate || 0)], ['Alcance', x => x.range, 1], ['Vida', x => x.hp], ['Daño que da a las de alrededor (%)', x => (x.boost || 0) * 100], ['Cadencia que da (%)', x => (x.rateBoost || 0) * 100], ['Alcance que da', x => x.rangeBoost || 0, 1], ['Cura por segundo (% de la vida)', x => (x.heal || 0) * 100, 1]]; }
  robotRows() { return [['Daño', x => x.dmg], ['Disparos/s', x => x.rate, 1], ['Daño por segundo', x => x.dmg * (x.rate || 0)], ['Repara (% de vida por s)', x => x.heal, 1], ['Alcance', x => x.range, 1], ['Velocidad', x => x.speed, 1], ['Vida', x => x.hp]]; }
  upgradeNote(name, lvl, a, b, rows) {
    const parts = rows.map(([label, get]) => { const x = get(a), y = get(b); return x && y > x * 1.0005 ? `${label.toLowerCase()} +${Math.round((y / x - 1) * 100)} %` : ''; }).filter(Boolean);
    if (parts.length) this.toast(`${name} nivel ${lvl}: ${parts.slice(0, 4).join(', ')}.`);
  }
  // Mando → Análisis: a tactical map plus what each thing gives back for what it cost, where the fire is and where the damage
  // lands, and concrete suggestions with a button each. Value = share of the damage ÷ share of the scrap invested (1 = fair).
  analysisHtml(units, btn) {
    const s = this.save, view = this.mandoView || 'wave', hurt = (this.phase === 'wave' ? this.zoneHurt : this.lastZoneHurt) || {}, kills = (this.phase === 'wave' ? this.zoneKills : this.lastZoneKills) || {};
    const inv = u => (u.kind === 'robot' ? M.robotInvested(u.ref.type, u.ref.lvl, u.ref.spec) : M.invested(u.ref.type, u.ref.lvl, u.ref.fu));
    // What each piece brings: its share of the damage, plus its share of what was repaired and of the slowing (each 0,6 of a
    // damage share). Support that cannot be measured that way (beacons, amplifiers, shields) is left out of the score.
    const measured = u => u.kind === 'robot' || Boolean(M.STRUCTURES[u.ref.type]?.dmg) || u.ref.type === 'medbay' || u.h > 0 || u.sl > 0;
    const attackers = units.filter(measured);
    const dTot = attackers.reduce((t, u) => t + u.d, 0), rTot = attackers.reduce((t, u) => t + u.h, 0), sTot = attackers.reduce((t, u) => t + u.sl, 0), iTot = attackers.reduce((t, u) => t + inv(u), 0) || 1;
    const W_HEAL = 0.6, W_SLOW = 0.6, parts = u => [dTot ? u.d / dTot : 0, rTot ? (W_HEAL * u.h) / rTot : 0, sTot ? (W_SLOW * u.sl) / sTot : 0];
    const contrib = u => parts(u).reduce((t, v) => t + v, 0), cTot = attackers.reduce((t, u) => t + contrib(u), 0);
    const value = u => (cTot > 0 ? (contrib(u) / cTot) / (inv(u) / iTot) : 0);
    const said = u => [u.d ? `${fmt(u.d)} de daño` : '', u.h ? `${fmt(u.h)} reparado` : '', u.sl ? `${fmt(u.sl)} s de frenado` : ''].filter(Boolean).join(' · ') || 'nada todavía';
    const tone = v => (v >= 1.3 ? '#6dff9c' : v >= 0.8 ? '#f2c14e' : v > 0 ? '#ff5a5a' : '#5a6478');
    const idx = new Map(units.map((u, i) => [u, i]));
    // --- map
    const areas = M.builtAreas(s).map(id => [id, M.AREAS[id]]).filter(([, a]) => a);
    const X0 = Math.min(...areas.map(([, a]) => a.x0)) - 1, X1 = Math.max(...areas.map(([, a]) => a.x1)) + 1, Z0 = Math.min(...areas.map(([, a]) => a.z0)) - 1, Z1 = Math.max(...areas.map(([, a]) => a.z1)) + 1;
    const hMax = Math.max(0.001, ...Object.values(hurt)), dMax = Math.max(1e-9, ...attackers.map(contrib));
    const fireBy = {}; for (const u of attackers) fireBy[u.zone] = (fireBy[u.zone] || 0) + u.d;
    const rects = areas.map(([id, a]) => { const h = (hurt[id] || 0) / hMax; return `<g><rect x="${a.x0 - 0.5}" y="${a.z0 - 0.5}" width="${a.x1 - a.x0 + 1}" height="${a.z1 - a.z0 + 1}" fill="${h > 0.05 ? `rgba(255,70,60,${(0.12 + 0.55 * h).toFixed(2)})` : 'rgba(80,110,150,.14)'}" stroke="rgba(150,180,220,.35)" stroke-width=".12"/>${a.x1 - a.x0 >= 6 ? `<text x="${(a.x0 + a.x1) / 2}" y="${a.z0 + 0.9}" text-anchor="middle" class="lbl">${esc(a.name)}${kills[id] ? ` · ${kills[id]} bajas` : ''}</text>` : ''}<title>${esc(a.name)} · recibe ${Math.round(((hurt[id] || 0) / (Object.values(hurt).reduce((t, v) => t + v, 0) || 1)) * 100)} % del daño · ${kills[id] || 0} bajas</title></g>`; }).join('');
    const hatches = [...this.hatches.values()].map(h => `<rect x="${h.cx - 0.7}" y="${h.cz - 0.7}" width="1.4" height="1.4" rx=".2" fill="${h.broken ? '#ff3b3b' : h.lvl >= 10 ? '#6dff9c' : h.lvl >= 4 ? '#f2c14e' : '#8a94a8'}" stroke="#000" stroke-width=".1"><title>${esc(h.def.name)} · nivel ${h.lvl}${h.broken ? ' · ROTA' : ''}</title></rect>`).join('');
    const dots = units.map(u => { const p = u.kind === 'robot' ? u.ref.pos : u.ref, m = measured(u), v = m ? value(u) : 0, r = 0.45 + 0.85 * Math.sqrt((m ? contrib(u) : 0) / dMax), dead = u.state === 'dead';
      const shape = u.kind === 'robot' ? `<rect x="${p.x - r}" y="${p.z - r}" width="${2 * r}" height="${2 * r}" rx=".1"` : `<circle cx="${p.x}" cy="${p.z}" r="${r}"`;
      return `<g class="pt" data-act="mfocus" data-arg="${idx.get(u)}">${shape} fill="${dead ? '#1a1e28' : m ? tone(v) : '#7a8aa6'}" stroke="${dead ? '#ff3b3b' : '#000'}" stroke-width=".12" opacity="${(m && contrib(u)) || dead || !m ? 1 : 0.55}"/><title>${esc(u.name)} · niv. ${u.lvl} · ${said(u)}${m ? ` · rinde ${v.toFixed(1)}× lo que cuesta` : ' · apoyo (no se mide)'}${dead ? ' · DESTRUIDA' : ''}</title></g>`; }).join('');
    const map = `<svg class="dv-tmap" viewBox="${X0} ${Z0} ${X1 - X0} ${Z1 - Z0}" preserveAspectRatio="xMidYMid meet">${rects}${hatches}<circle cx="0" cy="0" r="1.6" fill="none" stroke="#3ff0d0" stroke-width=".2"/>${dots}</svg>
      <div class="dv-legend"><span><i style="background:#6dff9c"></i>rinde más de lo que cuesta</span><span><i style="background:#f2c14e"></i>lo justo</span><span><i style="background:#ff5a5a"></i>rinde poco</span><span><i style="background:#5a6478"></i>no ha disparado</span><span><i style="background:rgba(255,70,60,.6)"></i>zona castigada</span><span>■ robot · ● torreta · tamaño = daño</span></div>`;
    // --- value by type
    const groups = {}; for (const u of attackers) { const k = u.kind === 'robot' ? `robot:${u.ref.type}${u.ref.spec ? `:${u.ref.spec}` : ''}` : u.ref.type, g = groups[k] ||= { name: u.kind === 'robot' ? `${M.ROBOTS[u.ref.type].name}${u.ref.spec ? ` (${M.ROBOT_SPECS[u.ref.type][u.ref.spec].name})` : ''}` : u.name, p: [0, 0, 0], i: 0, n: 0, d: 0, h: 0, sl: 0, color: u.color }; parts(u).forEach((v, j) => { g.p[j] += v; }); g.i += inv(u); g.n++; g.d += u.d; g.h += u.h; g.sl += u.sl; }
    const gl = Object.values(groups).sort((a, b) => b.p.reduce((t, v) => t + v, 0) - a.p.reduce((t, v) => t + v, 0)), share = g => (cTot ? g.p.reduce((t, v) => t + v, 0) / cTot : 0), maxShare = Math.max(0.01, ...gl.map(g => Math.max(share(g), g.i / iTot)));
    const typeRows = gl.map(g => { const v = cTot ? share(g) / (g.i / iTot) : 0, seg = (x, c, t) => (x > 0 ? `<i style="width:${((x / (cTot || 1)) / maxShare) * 100}%;background:${c}" title="${t}"></i>` : '');
      return `<div class="dv-vrow"><b>${esc(g.name)} ×${g.n}<small>${[g.d ? `${fmt(g.d)} daño` : '', g.h ? `${fmt(g.h)} reparado` : '', g.sl ? `${fmt(g.sl)} s frenado` : ''].filter(Boolean).join(' · ')}</small></b>
      <div class="bars"><span class="mix">${seg(g.p[0], g.color, 'daño')}${seg(g.p[1], '#6dff9c', 'reparación')}${seg(g.p[2], '#aee9ff', 'frenado')}</span><i class="cost" style="width:${((g.i / iTot) / maxShare) * 100}%"></i></div>
      <span style="color:${tone(v)}">${cTot ? `${v.toFixed(1)}×` : '—'}</span></div>`; }).join('');
    const support = units.filter(u => !measured(u) && u.state !== 'dead'), supRow = support.length ? `<p class="dv-meta">Apoyo que no se mide así: ${[...new Set(support.map(u => u.name))].map(n => `${esc(n)} ×${support.filter(u => u.name === n).length}`).join(', ')} (potencian, protegen o iluminan a los demás).</p>` : '';
    // --- fire vs damage taken per zone
    const hTot = Object.values(hurt).reduce((t, v) => t + v, 0), zones = [...new Set([...Object.keys(hurt), ...Object.keys(fireBy)])].filter(z => z && M.AREAS[z]);
    const zoneRows = zones.map(z => ({ z, h: hTot ? (hurt[z] || 0) / hTot : 0, f: dTot ? (fireBy[z] || 0) / dTot : 0 })).sort((a, b) => b.h - a.h).slice(0, 7).map(r => `<div class="dv-vrow"><b>${esc(this.zoneName(r.z))}</b>
      <div class="bars"><i class="dmg" style="width:${r.f * 100}%;background:#55f0ff"></i><i class="cost hurt" style="width:${r.h * 100}%"></i></div><span>${r.h > r.f * 2 && r.h > 0.15 ? '<em class="bad">falta fuego</em>' : ''}</span></div>`).join('');
    // --- decisions
    const tips = [];
    const weak = attackers.filter(u => u.state !== 'dead' && u.d > 0 && dTot > 0 && inv(u) > iTot / Math.max(8, attackers.length * 2)).sort((a, b) => value(a) - value(b)).slice(0, 2).filter(u => value(u) < 0.6);
    const hot = zones.map(z => ({ z, h: hTot ? (hurt[z] || 0) / hTot : 0, f: dTot ? (fireBy[z] || 0) / dTot : 0 })).filter(r => r.h > 0.15 && r.h > r.f * 2).sort((a, b) => b.h - a.h)[0];
    for (const u of weak) tips.push(['bad', `${esc(u.name)} (niv. ${u.lvl}, ${esc(this.zoneName(u.zone) || '—')}) rinde ${value(u).toFixed(1)}× lo que costó.${hot && hot.z !== u.zone ? ` Múdala a ${esc(this.zoneName(hot.z))}, donde falta fuego,` : hot ? ' Está donde hace falta: súbela de nivel o cámbiala por otro tipo,' : ' Prueba otro sitio'} o véndela (recuperas lo invertido).`, btn('mfocus', 'Ver', '', true, '', String(idx.get(u)))]);
    if (hot) tips.push(['bad', `Falta defensa en ${esc(this.zoneName(hot.z))}: recibe el ${Math.round(hot.h * 100)} % del daño y tiene el ${Math.round(hot.f * 100)} % de tu fuego.`, btn('mzone', 'Ir', '', true, '', hot.z)]);
    const bestG = gl.filter(g => g.i / iTot > 0.03).map(g => [g, (g.d / (dTot || 1)) / (g.i / iTot)]).sort((a, b) => b[1] - a[1])[0];
    if (bestG && bestG[1] > 1.4 && dTot) tips.push(['ok', `Lo que mejor rinde por chatarra: ${esc(bestG[0].name)} (${bestG[1].toFixed(1)}×). Más de eso… sin pasarte, que los Vítreos aprenden lo que más usas.`, '']);
    const learned = Object.keys(s.learn || {}).map(t => [t, M.learnResist(s, t)]).filter(([, r]) => r < 0.85).sort((a, b) => a[1] - b[1]);
    if (learned.length) tips.push(['bad', `Los Vítreos ya resisten ${learned.slice(0, 3).map(([t, r]) => `${esc((M.STRUCTURES[t] || M.ROBOTS[t]).name)} (−${Math.round((1 - r) * 100)} %)`).join(', ')}: reparte el daño entre más tipos.`, '']);
    const brokenH = [...this.hatches.values()].filter(h => h.broken).length, lowH = [...this.hatches.values()].filter(h => h.lvl < Math.max(3, Math.floor((s.wave + 1) / 10))).length;
    if (brokenH || lowH) tips.push(['warn', `${brokenH ? `${brokenH} compuerta${brokenH > 1 ? 's' : ''} rota${brokenH > 1 ? 's' : ''}. ` : ''}${lowH ? `${lowH} compuerta${lowH > 1 ? 's' : ''} con poco nivel: retienen a los Vítreos delante de tus torretas.` : ''}`, btn('mtab', 'Muros', '', true, '', 'muros')]);
    const dead = this.structures.filter(x => x.dead).length; if (dead) tips.push(['warn', `${dead} estructura${dead > 1 ? 's' : ''} destruida${dead > 1 ? 's' : ''}.`, btn('repairall', 'Reparar todo', '', true)]);
    const idle = attackers.filter(u => !contrib(u) && u.state !== 'dead' && view === 'wave').length; if (idle && dTot) tips.push(['warn', `${idle} no dispararon en la última oleada: quizá estén donde no pasa nadie.`, '']);
    const lost = (this.phase === 'wave' ? null : s.lastbb?.lost) || 0;
    if (!rTot && (lost > 5 || dead > 3)) tips.push(['warn', 'Nadie ha reparado nada en esta oleada y has perdido piezas: mecánicos o torres de reparación cerca de donde más castigan.', btn('mtab', 'Robots', '', true, '', 'robots')]);
    else if (rTot) { const top = attackers.filter(u => u.h > 0).sort((a, b) => b.h - a.h)[0]; tips.push(['ok', `Se han reparado ${fmt(rTot)} de vida${top ? `; quien más, ${esc(top.name)} (${Math.round((top.h / rTot) * 100)} %)` : ''}.`, '']); }
    if (sTot) { const zs = {}; for (const u of attackers) if (u.sl) zs[u.zone] = (zs[u.zone] || 0) + u.sl; const coldHot = hot && !zs[hot.z]; tips.push([coldHot ? 'warn' : 'ok', `El frío ha frenado ${fmt(sTot)} s de Vítreos${coldHot ? `, pero nada frena en ${esc(this.zoneName(hot.z))}, que es donde más castigan: una bobina de arco o enjambres con Escarcha ahí.` : '.'}`, '']); }
    if (!tips.length) tips.push(['ok', 'Todo en orden: tu defensa rinde parejo y no hay zonas desatendidas.', '']);
    return `<div class="dv-analysis"><div class="map"><h4>Mapa táctico ${view === 'wave' ? '(última oleada)' : '(desde siempre)'}</h4>${map}</div>
      <div class="side"><h4>Qué hacer</h4>${tips.map(([t, txt, b]) => `<div class="dv-advice ${t}"><p>${txt}</p>${b}</div>`).join('')}</div></div>
      <h4>Aporte frente a coste</h4><p class="dv-meta">El aporte suma su parte del daño (color de su tipo), de lo reparado (<b style="color:#6dff9c">verde</b>) y del frenado (<b style="color:#aee9ff">celeste</b>); reparar y frenar cuentan algo menos que el daño. Barra gris: su parte de la chatarra invertida. A la derecha, cuántas veces rinde lo que cuesta.</p>${typeRows || '<p class="dv-meta">Juega una oleada para ver datos.</p>'}${supRow}
      <h4>Fuego frente a castigo por zona</h4><p class="dv-meta">Azul: tu daño hecho desde la zona. Rojo: daño que reciben tus cosas allí.</p>${zoneRows || '<p class="dv-meta">Sin datos todavía.</p>'}`;
  }
  zonesHtml() {
    const hurt = this.phase === 'wave' ? this.zoneHurt || {} : this.lastZoneHurt || {}, list = Object.entries(hurt).filter(([, v]) => v > 0.05).sort((a, b) => b[1] - a[1]);
    const broken = new Map(); for (const h of this.hatches.values()) if (h.broken) broken.set(h.def.area, (broken.get(h.def.area) || 0) + 1);
    for (const x of this.structures) if (x.dead) { const z = this.zoneOf(x.x, x.z); broken.set(z, (broken.get(z) || 0) + 1); }
    for (const z of broken.keys()) if (z && !hurt[z]) list.push([z, 0]);
    if (!list.length) return `<h4>Zonas que más sufren</h4><p class="dv-meta">${this.phase === 'wave' ? 'De momento nada ha recibido daño.' : 'En la última oleada nada recibió daño serio.'}</p>`;
    const top = Math.max(1, ...list.map(x => x[1]));
    return `<h4>Zonas que más sufren ${this.phase === 'wave' ? '(ahora)' : '(última oleada)'}</h4>${list.slice(0, 8).map(([z, v]) => `<div class="dv-unit ${v / top > 0.6 ? 'dead' : v / top > 0.25 ? 'hurt' : ''}"><span class="dot" style="background:${v / top > 0.6 ? '#ff5a5a' : v / top > 0.25 ? '#f2c14e' : '#6dff9c'}"></span><div class="who"><b>${esc(this.zoneName(z))}</b><small>${broken.get(z) ? `${broken.get(z)} cosa${broken.get(z) > 1 ? 's' : ''} rota${broken.get(z) > 1 ? 's' : ''} ahora` : 'nada roto ahora'}</small></div>
      <div class="bar"><i style="width:${Math.max(3, (v / top) * 100)}%;background:${v / top > 0.6 ? '#ff5a5a' : '#f2c14e'}"></i></div><span class="val">${Math.round((v / top) * 100)} %<small>del daño</small></span><button type="button" class="dv-btn small" data-act="mzone" data-arg="${z}">Ver</button></div>`).join('')}`;
  }
  // ---------- Mando: everything you can do machine by machine, in one place, with numbers ----------
  zoneColor(z) { const i = Object.keys(M.AREAS).indexOf(z); return ZONE_COLORS[(i < 0 ? 0 : i) % ZONE_COLORS.length]; }
  zoneChip(z) { return z ? `<span class="dv-zchip" style="--z:${this.zoneColor(z)}">${esc(this.zoneName(z))}</span>` : '<span class="dv-zchip">—</span>'; }
  mandoHtml() {
    const s = this.save, view = this.mandoView || 'wave', key = view === 'wave' ? 'wdmg' : 'dmg', max = this.maxLvl(), rmax = this.robotMax();
    const btn = (act, label, c, ok, cls = '', arg = '', tip = '') => `<button type="button" class="dv-btn small ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${arg}"` : ''} ${tip ? `title="${esc(tip)}"` : ''} ${ok ? '' : 'disabled'}>${label}${c ? ` · ${c}` : ''}</button>`;
    const units = [
      ...this.structures.filter(x => x.type !== 'wall').map(x => ({ kind: 'structure', ref: x, group: x.type, name: M.STRUCTURES[x.type].name, lvl: x.lvl, d: x[key] || 0, h: (view === 'wave' ? x.wrep : x.rep) || 0, sl: (view === 'wave' ? x.wslow : x.slw) || 0, kills: x.kills || 0, zone: this.zoneOf(x.x, x.z), color: TYPE_COLOR[x.type] || '#93a0bd', state: x.dead ? 'dead' : x.build ? 'build' : x.hp < x.maxHp * 0.5 ? 'hurt' : '' })),
      ...this.robots.map(r => ({ kind: 'robot', ref: r, group: `robot:${r.type}`, name: this.robotLabel(r), lvl: r.lvl, d: r[key] || 0, h: (view === 'wave' ? r.wrep : r.rep || r.repaired) || 0, sl: (view === 'wave' ? r.wslow : r.slw) || 0, kills: r.kills || 0, zone: this.zoneOf(r.pos.x, r.pos.z), color: TYPE_COLOR.robot, state: r.hp < r.maxHp * 0.5 ? 'hurt' : '', rep: r.repaired || 0 })),
    ];
    this.mandoUnits = units;
    const idx = new Map(units.map((u, i) => [u, i])), total = units.reduce((t, u) => t + u.d, 0), pct = v => (total ? Math.round((v / total) * 100) : 0);
    const tab = this.mandoTab || 'resumen';
    const TABS = [['resumen', 'Resumen'], ['analisis', 'Análisis'], ['torretas', 'Torretas'], ['robots', 'Robots'], ['barricadas', 'Barricadas'], ['compuertas', 'Compuertas'], ['investigacion', 'Investigación'], ['marines', 'Marines'], ['zonas', 'Zonas']];
    const head = `<div class="dv-mtabs">${TABS.map(([id, label]) => `<button type="button" class="${tab === id ? 'on' : ''}" data-act="mtab" data-arg="${id}">${label}</button>`).join('')}</div>
      ${['analisis', 'torretas', 'robots'].includes(tab) ? `<div class="dv-tabs">${[['wave', 'Última oleada'], ['all', 'Desde siempre']].map(([id, label]) => `<button type="button" class="dv-zone ${view === id ? 'on' : ''}" data-act="mview" data-arg="${id}">${label}</button>`).join('')}</div>` : ''}`;
    const tile = (label, value, sub = '', tone = '') => `<div class="dv-kpi ${tone}"><small>${label}</small><b>${value}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
    const row = u => `<div class="dv-unit ${u.state}"><span class="dot" style="background:${u.color}"></span><div class="who"><b>${esc(u.name)}</b><small>niv. ${u.lvl}${u.kind === 'structure' ? ` / ${max}` : ` / ${rmax}`} · ${this.zoneChip(u.zone)}${u.state === 'dead' ? ' · <em>destruida</em>' : u.state === 'build' ? ' · en obras' : u.state === 'hurt' ? ' · <em>dañada</em>' : ''}</small></div>
      <div class="bar"><i style="width:${total ? Math.max(2, (u.d / Math.max(...units.map(x => x.d), 1)) * 100) : 0}%;background:${u.color}"></i></div><span class="val">${fmt(u.d)}<small>${fmt(u.kills)} bajas</small></span>
      ${u.kind === 'structure' ? btn('mtup', '+1', this.canUpgrade(u.ref) ? cost(M.upgradeCost(u.ref.type, u.ref.lvl, u.ref.fu)) : '', this.canUpgrade(u.ref) && s.scrap >= M.upgradeCost(u.ref.type, u.ref.lvl, u.ref.fu), '', idx.get(u)) : ''}${btn('mfocus', 'Ver', '', true, '', idx.get(u))}</div>`;
    const T = this.structures.filter(x => x.type !== 'wall' && !x.dead), W = this.structures.filter(x => x.type === 'wall' && !x.dead), H = [...this.hatches.values()], R = this.robots, hmax = M.hatchMax(s);
    const spread = (list, f = x => x.lvl) => list.length ? [Math.min(...list.map(f)), Math.max(...list.map(f))] : [0, 0];
    const tUp = T.filter(x => this.canUpgrade(x)).reduce((t, x) => t + M.upgradeCost(x.type, x.lvl, x.fu), 0), rUp = R.filter(r => r.lvl < rmax).reduce((t, r) => t + M.robotUpgradeCost(r.type, r.lvl), 0);
    const wUp = W.filter(x => x.lvl < this.wallMax()).reduce((t, x) => t + M.upgradeCost('wall', x.lvl), 0), hUp = H.filter(h => h.lvl < hmax).reduce((t, h) => t + M.hatchUpgradeCost(h.lvl), 0);
    const wTop = Math.min(this.wallMax(), spread(W)[1]), hTop = Math.min(hmax, spread(H)[1]);
    const wTo = W.reduce((t, x) => t + Math.max(0, M.invested('wall', wTop) - M.invested('wall', x.lvl)), 0), hTo = H.reduce((t, h) => t + Math.max(0, M.hatchInvested(hTop) - M.hatchInvested(h.lvl)), 0);
    const groupsBox = `<div class="dv-actgroups">
      <div><h5>Igualar al nivel más alto</h5><p class="dv-meta">Sube a los rezagados hasta el mejor de su grupo, del más barato al más caro.</p>
        ${btn('mtop', `Torretas → ${Math.min(max, spread(T)[1])}`, this.topCost(null) ? cost(this.topCost(null)) : '', this.topCost(null) > 0)}
        ${btn('mrtop', `Robots → ${this.robotTarget(null).target}`, this.robotTopCost(null) ? cost(this.robotTopCost(null)) : '', this.robotTopCost(null) > 0)}
        ${btn('mwall', `Barricadas → ${wTop}`, wTo ? cost(wTo) : '', wTo > 0, '', 'top')}
        ${btn('mhatch', `Compuertas → ${hTop}`, hTo ? cost(hTo) : '', hTo > 0, '', 'top')}</div>
      <div><h5>+1 a todo el grupo</h5><p class="dv-meta">Un nivel más para cada uno, mientras llegue la chatarra.</p>
        ${btn('mall', 'Torretas +1', tUp ? cost(tUp) : '', tUp > 0)}
        ${btn('mrall', 'Robots +1', rUp ? cost(rUp) : '', rUp > 0)}
        ${btn('mwall', 'Barricadas +1', wUp ? cost(wUp) : '', wUp > 0, '', 'up')}
        ${btn('mhatch', 'Compuertas +1', hUp ? cost(hUp) : '', hUp > 0, '', 'up')}</div></div>`;
    const lb = s.lastbb, dead = this.structures.filter(x => x.dead).length, ad = s.adapt && s.adapt.wave === s.wave + 1 ? s.adapt : null;
    if (tab === 'resumen') {
      const mvp = units.filter(u => u.d > 0).sort((x, y) => y.d - x.d)[0], hurt = this.lastZoneHurt || {}, worstZone = Object.entries(hurt).sort((x, y) => y[1] - x[1])[0];
      const rep = this.allRepairs().reduce((t, x) => t + x.cost, 0);
      return `${head}<div class="dv-kpis">
        ${tile('Última oleada', lb ? `${lb.won ? 'Superada' : 'Perdida'} · ${lb.n}` : '—', lb ? `${lb.secs} s · reactor ${Math.round(lb.core * 100)} %` : 'juega una oleada', lb && !lb.won ? 'bad' : '')}
        ${tile('Lo que más rinde', mvp ? esc(mvp.name) : '—', mvp ? `${pct(mvp.d)} % del daño` : '')}
        ${tile('Torretas', `${T.length}`, dead ? `${dead} destruidas` : `niveles ${spread(T)[0]}–${spread(T)[1]}`, dead ? 'bad' : '')}
        ${tile('Robots', `${R.length}/${M.robotCap(s)}`, this.fallen?.length ? `${this.fallen.length} caídos` : `niveles ${spread(R)[0]}–${spread(R)[1]}`, this.fallen?.length ? 'bad' : '')}
        ${tile('Muros', `${W.length} barricadas`, `${H.length} compuertas${H.some(h => h.broken) ? ' · alguna rota' : ''}`, H.some(h => h.broken) ? 'warn' : '')}
        ${tile('Zona más castigada', worstZone ? this.zoneChip(worstZone[0]) : 'ninguna', ad ? `Adaptados a tus ${ad.turret ? 'torretas' : 'robots'}` : '', worstZone ? 'warn' : '')}</div>
        ${groupsBox}
        <div class="dv-bigacts">${this.fallen?.length ? btn('rebuy', `Reponer ${this.fallen.length} robot${this.fallen.length > 1 ? 's' : ''} caído${this.fallen.length > 1 ? 's' : ''}`, cost(this.fallenCost()), s.scrap >= this.fallenCost(), 'primary') : ''}
          ${rep ? btn('repairall', 'Reparar todo', cost(rep), s.scrap > 0, 'primary') : ''}</div>`;
    }
    if (tab === 'analisis') return `${head}${this.lastWaveHtml()}${units.length ? this.analysisHtml(units, btn) : ''}`;
    if (tab === 'torretas') return `${head}${this.turretTabHtml(units, btn, row, pct)}`;
    if (tab === 'robots') return `${head}${this.robotTabHtml(btn, pct)}`;
    if (tab === 'barricadas') return `${head}${this.wallTabHtml(btn)}`;
    if (tab === 'compuertas') return `${head}${this.hatchTabHtml(btn)}`;
    if (tab === 'investigacion') return `${head}${this.researchTabHtml(btn)}`;
    if (tab === 'marines') return `${head}${this.marinesTabHtml(btn)}`;
    return `${head}${this.zonesHtml()}${this.zoneMapHtml()}`;
  }
  // The last wave in a few numbers (kept in the save, so it is there after a reload).
  lastWaveHtml() {
    const b = this.save.lastbb; if (!b) return '<p class="dv-meta">Todavía no hay datos de una oleada: juega una y aquí verás qué pasó.</p>';
    const dt = Object.values(b.dmg || {}).reduce((t, v) => t + v, 0) || 1, src = [['turret', 'Torretas', '#55f0ff'], ['robot', 'Robots', '#ff9a3c'], ['player', 'Tu rifle', '#f2c14e'], ['ally', 'Marines aliados', '#6dff9c']];
    return `<h4>Oleada ${b.n}: ${b.won ? '<span class="dv-ok">superada</span>' : '<span class="warn">perdida</span>'} en ${b.secs} s</h4>
      <div class="dv-kpis">${[['Reactor al final', `${Math.round(b.core * 100)} %`], ['Torretas perdidas', b.lost], ['Robots caídos', b.robots], ['Compuertas rotas', b.hatches]].map(([l, v]) => `<div class="dv-kpi"><small>${l}</small><b>${v}</b></div>`).join('')}</div>
      <div class="dv-share">${src.map(([k, l, c]) => (b.dmg?.[k] ? `<i style="width:${(b.dmg[k] / dt) * 100}%;background:${c}" title="${l}"></i>` : '')).join('')}</div>
      <div class="dv-legend">${src.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} <b>${Math.round(((b.dmg?.[k] || 0) / dt) * 100)} %</b></span>`).join('')}</div>
      ${b.coreBy?.length ? `<p class="dv-meta">Lo que más daño hizo al reactor: ${b.coreBy.map(([t, v]) => `${esc(M.ENEMIES[t]?.name || t)} (${Math.round(v * 100)} %)`).join(', ')}.</p>` : '<p class="dv-meta">Nada llegó al reactor.</p>'}`;
  }
  turretTabHtml(units, btn, row, pct) {
    const s = this.save, list = units.filter(u => u.kind === 'structure'), types = [...new Set(list.map(u => u.ref.type))];
    if (!list.length) return '<p class="dv-meta">Aún no tienes torretas. Construye con la barra de abajo.</p>';
    const inv = u => M.invested(u.ref.type, u.ref.lvl, u.ref.fu), dTot = list.reduce((t, u) => t + u.d, 0), iTot = list.reduce((t, u) => t + inv(u), 0) || 1;
    const cards = types.map(t => {
      const g = list.filter(u => u.ref.type === t), lv = g.map(u => u.lvl), d = g.reduce((a, u) => a + u.d, 0), i = g.reduce((a, u) => a + inv(u), 0), v = dTot ? (d / dTot) / (i / iTot) : 0;
      const up = g.filter(u => this.canUpgrade(u.ref)).reduce((a, u) => a + M.upgradeCost(t, u.ref.lvl), 0), res = M.learnResist(s, t, s.wave + 1);
      return `<div class="dv-group"><span class="dot" style="background:${TYPE_COLOR[t] || '#93a0bd'}"></span><div class="who"><b>${esc(M.STRUCTURES[t].name)} ×${g.length}</b>
        <small>niveles ${Math.min(...lv)}–${Math.max(...lv)} · ${pct(d)} % del daño · rinde ${dTot ? `${v.toFixed(1)}×` : '—'} lo que cuesta${res < 0.95 ? ` · <em>resisten −${Math.round((1 - res) * 100)} %</em>` : ''}</small></div>
        <div class="acts">${btn('mall', '+1 a todas', up ? cost(up) : '', up > 0, '', t)}${btn('mtop', 'Igualar', this.topCost(t) ? cost(this.topCost(t)) : '', this.topCost(t) > 0, '', t)}${btn('mlow', 'Subir la más baja', this.lowCost(t) ? cost(this.lowCost(t)) : '', this.lowCost(t) > 0 && s.scrap >= this.lowCost(t), '', t)}</div></div>`;
    }).join('');
    const idle = list.filter(u => !u.d && u.state !== 'dead'), deadL = list.filter(u => u.state === 'dead');
    const best = list.filter(u => u.d > 0).sort((a, b) => b.d - a.d)[0], worst = list.filter(u => u.state !== 'dead').sort((a, b) => a.d / Math.max(1, inv(a)) - b.d / Math.max(1, inv(b)))[0];
    const tips = [best && `La que más hace: ${esc(best.name)} en ${this.zoneChip(best.zone)} (${pct(best.d)} % del daño).`, idle.length && `${idle.length} no dispararon: quizá estén donde no pasa nadie.`, deadL.length && `${deadL.length} destruidas: repáralas antes de la oleada.`,
      worst && dTot && worst !== best && `La que menos rinde por lo que costó: ${esc(worst.name)} (${this.zoneChip(worst.zone)}). Muévela o súbela.`].filter(Boolean);
    return `<div class="dv-advice ok"><p>${tips.join('<br>') || 'Juega una oleada para ver el análisis.'}</p></div>
      <h4>Por tipo</h4><div class="dv-groups">${cards}</div>
      <h4>Todas (${list.length})</h4>${list.slice().sort((x, y) => (x.group > y.group ? 1 : x.group < y.group ? -1 : y.lvl - x.lvl)).map(u => row(u)).join('')}`;
  }
  robotTabHtml(btn, pct) {
    const s = this.save, rmax = this.robotMax(), cap = M.robotCap(s), R = this.robots, n = s.wave + 1, dk = this.mandoView === 'all' ? 'dmg' : 'wdmg';
    const icon = t => `<span class="dv-ricon" title="${esc(M.ROBOTS[t].name)}">${robotPic(t)}</span>`;
    const buyable = Object.entries(M.ROBOTS).filter(([, d]) => !d.research || s.research[d.research]);
    const shop = !M.moduleLevel(s, 'taller') ? '<p class="dv-meta">Acopla el taller para fabricar robots.</p>' : `<div class="dv-shop">${buyable.map(([t, d]) => btn('robot', `${robotPic(t)} ${esc(d.name)}`, cost(d.cost, 0, d.power), R.length < cap && d.power <= this.powerFree() && s.scrap >= d.cost && this.machineOk('taller'), '', t, d.text || '')).join('')}</div>`;
    const where = r => (r.mode === 'patrol' ? r.zone : this.zoneOf(r.pos.x, r.pos.z));
    const breachZones = M.waveBreaches(n, s).map(h => h.area);
    const zones = [...new Set([...R.map(where).filter(Boolean), ...breachZones])].filter(z => M.AREAS[z]);
    const opts = r => `<option value="follow" ${r.mode === 'follow' ? 'selected' : ''}>🧍 Conmigo</option><option value="guard" ${r.mode === 'guard' ? 'selected' : ''}>📍 Quieto ahí</option>${this.bigZones().map(a => `<option value="${a}" ${r.mode === 'patrol' && r.zone === a ? 'selected' : ''}>${esc(this.zoneName(a))}</option>`).join('')}`;
    const types = [...new Set(R.map(r => r.type))];
    const cards = types.map(t => { const g = R.filter(r => r.type === t), lv = g.map(r => r.lvl), d = g.reduce((a, r) => a + (r[dk] || 0), 0), up = g.filter(r => r.lvl < rmax).reduce((a, r) => a + M.robotUpgradeCost(t, r.lvl), 0);
      const low = g.filter(r => r.lvl < rmax).sort((a, b) => a.lvl - b.lvl)[0];
      return `<div class="dv-group">${icon(t)}<div class="who"><b>${esc(M.ROBOTS[t].name)} ×${g.length}</b><small>niveles ${Math.min(...lv)}–${Math.max(...lv)} / ${rmax}${t === 'mechanic' ? ` · ${fmt(g.reduce((a, r) => a + (r.repaired || 0), 0))} reparado` : ` · ${pct(d)} % del daño`}</small></div>
        <div class="acts">${btn('mrall', '+1 a todos', up ? cost(up) : '', up > 0, '', t)}${btn('mrtop', 'Igualar', this.robotTopCost(t) ? cost(this.robotTopCost(t)) : '', this.robotTopCost(t) > 0, '', t)}${btn('mrlow', 'Subir el más bajo', low ? cost(M.robotUpgradeCost(t, low.lvl)) : '', Boolean(low) && s.scrap >= M.robotUpgradeCost(t, low.lvl), '', t)}</div></div>`; }).join('');
    const rows = R.map((r, i) => { const c = M.robotUpgradeCost(r.type, r.lvl), specs = M.ROBOT_SPECS[r.type], canSpec = !r.spec && specs && r.lvl >= M.ROBOT_SPEC_LEVEL, sc = M.robotSpecCost(r.type);
      return `<div class="dv-unit ${r.hp < r.maxHp * 0.5 ? 'hurt' : ''}">${icon(r.type)}<div class="who"><b>${esc(this.robotLabel(r))}</b><small>niv. ${r.lvl}/${rmax}${r.spec ? ` · ${esc(specs[r.spec].name)}` : ''} · ${Math.round((r.hp / r.maxHp) * 100)} % vida</small>
        ${canSpec ? `<div class="spec">${Object.entries(specs).map(([id, sp]) => btn('mrspec', esc(sp.name), cost(sc), s.scrap >= sc, '', `${i}:${id}`, sp.text || '')).join('')}</div>` : ''}</div>
        <select class="dv-sel" data-change="rzone" data-arg="${i}" title="Dónde está">${opts(r)}</select>
        <span class="val">${fmt(r.type === 'mechanic' ? r.repaired || 0 : r[dk] || 0)}<small>${r.type === 'mechanic' ? 'reparado' : 'daño'}</small></span>
        ${btn('mrup', '+1', r.lvl < rmax ? cost(c) : '', r.lvl < rmax && s.scrap >= c, '', String(i))}${btn('mrsee', 'Ver', '', true, '', String(i))}</div>`; }).join('');
    return `<div class="dv-kpis">${[['Robots', `${R.length}/${cap}`], ['Nivel máximo', rmax], ['Caídos', this.fallen?.length || 0], ['Energía libre', this.powerFree()]].map(([l, v]) => `<div class="dv-kpi"><small>${l}</small><b>${v}</b></div>`).join('')}</div>
      <h4>Fabricar</h4>${shop}
      ${this.fallen?.length ? `<div class="dv-bigacts">${btn('rebuy', `Reponer ${this.fallen.length} caído${this.fallen.length > 1 ? 's' : ''}`, cost(this.fallenCost()), s.scrap >= this.fallenCost(), 'primary')}</div>` : ''}
      <h4>Por zona</h4><p class="dv-meta">El mapa de la estación: cada ficha es un robot (tipo, especialidad y nivel) en la zona grande donde está destinado, y cada punto, dónde está ahora mismo. Pulsa una ficha o una zona y la cámara va allí sin cerrar el panel. Para mandarlo a otra zona, ${this.touch ? 'toca la ficha y luego «Mover aquí» en la zona' : 'arrastra la ficha hasta ella'}.</p>${this.robotBoardHtml(breachZones)}
      <div class="dv-bigacts">${btn('allfollow', '🧍 Todos conmigo', '', R.length > 0)}${btn('spread', 'Repartir por las salas grandes (H)', '', R.length > 0)}${btn('allguard', '📍 Todos quietos', '', R.length > 0)}</div>
      ${cards ? `<h4>Por tipo</h4><div class="dv-groups">${cards}</div>` : ''}
      ${rows ? `<h4>En servicio</h4>${rows}` : '<p class="dv-meta">No tienes robots.</p>'}`;
  }
  wallTabHtml(btn) {
    const s = this.save, max = this.wallMax(), W = this.structures.filter(x => x.type === 'wall'), live = W.filter(x => !x.dead);
    this.mandoWalls = W;
    const lv = live.map(x => x.lvl), top = live.length ? Math.min(max, Math.max(...lv)) : 0, up = live.filter(x => x.lvl < max).reduce((t, x) => t + M.upgradeCost('wall', x.lvl), 0), to = live.reduce((t, x) => t + Math.max(0, M.invested('wall', top) - M.invested('wall', x.lvl)), 0);
    const abil = M.wallAbilities ? M.wallAbilities(s) : [];
    return `<p class="dv-meta">Las barricadas cortan el paso: los Vítreos de tierra se paran a romperlas delante de tus torretas. Tú y tus robots las atravesáis.</p>
      <div class="dv-kpis">${[['Barricadas', live.length], ['Niveles', live.length ? `${Math.min(...lv)}–${Math.max(...lv)}` : '—'], ['Destruidas', W.length - live.length], ['Vida total', fmt(live.reduce((t, x) => t + x.maxHp, 0))]].map(([l, v]) => `<div class="dv-kpi"><small>${l}</small><b>${v}</b></div>`).join('')}</div>
      ${abil.length ? `<div class="dv-advice ok"><p>${abil.map(a => `<b>${esc(a.name)}</b>: ${esc(a.text)}`).join('<br>')}</p></div>` : ''}
      <div class="dv-bigacts">${btn('mwall', 'Todas +1', up ? cost(up) : '', up > 0, 'primary', 'up')}${btn('mwall', `Igualar al nivel ${top}`, to ? cost(to) : '', to > 0, '', 'top')}${btn('mwall', 'Subir la más baja', '', live.some(x => x.lvl < max), '', 'low')}</div>
      ${W.length ? W.map((x, i) => `<div class="dv-unit ${x.dead ? 'dead' : x.hp < x.maxHp * 0.5 ? 'hurt' : ''}"><span class="dot" style="background:${x.dead ? '#ff3b3b' : x.lvl >= top ? '#6dff9c' : '#f2c14e'}"></span><div class="who"><b>Barricada ${i + 1}</b><small>niv. ${x.lvl} / ${max} · ${this.zoneChip(this.zoneOf(x.x, x.z))}${x.dead ? ' · <em>destruida</em>' : ` · ${Math.round((x.hp / x.maxHp) * 100)} %`}</small></div>
        <span class="val">${fmt(x.maxHp)}<small>de vida</small></span>${btn('mwup', '+1', this.canUpgrade(x) ? cost(M.upgradeCost('wall', x.lvl)) : '', this.canUpgrade(x) && s.scrap >= M.upgradeCost('wall', x.lvl), '', i)}${btn('mwsee', 'Ver', '', true, '', i)}</div>`).join('') : '<p class="dv-meta">No tienes barricadas: se ponen con la tecla 9 (arrastra para hacer una línea).</p>'}`;
  }
  hatchTabHtml(btn) {
    const s = this.save, hmax = M.hatchMax(s), H = [...this.hatches.values()].sort((a, b) => a.lvl - b.lvl), n = s.wave + 1, next = new Set(M.waveBreaches(n, s).map(h => h.id));
    this.mandoHatches = H;
    const top = H.length ? Math.min(hmax, Math.max(...H.map(h => h.lvl))) : 0, up = H.filter(h => h.lvl < hmax).reduce((t, h) => t + M.hatchUpgradeCost(h.lvl), 0), to = H.reduce((t, h) => t + Math.max(0, M.hatchInvested(top) - M.hatchInvested(h.lvl)), 0);
    const rep = H.reduce((t, h) => t + (h.broken || h.hp < h.maxHp ? this.repairCostOf({ kind: 'hatch', ref: h }) : 0), 0);
    return `<p class="dv-meta">Las compuertas aguantan a los Vítreos fuera mientras tus torretas les disparan. No sufren el desgaste tardío. Tope ahora: nivel ${hmax} (sube cada 5 oleadas y con Ingeniería).</p>
      <div class="dv-bigacts">${btn('mhatch', 'Todas +1', up ? cost(up) : '', up > 0, 'primary', 'up')}${btn('mhatch', `Igualar al nivel ${top}`, to ? cost(to) : '', to > 0, '', 'top')}${btn('mhrep', 'Reparar todas', rep ? cost(rep) : '', rep > 0)}</div>
      ${H.map((h, i) => `<div class="dv-unit ${h.broken ? 'dead' : h.hp < h.maxHp * 0.5 ? 'hurt' : ''}"><span class="dot" style="background:${h.broken ? '#ff3b3b' : h.lvl >= top ? '#6dff9c' : '#f2c14e'}"></span><div class="who"><b>${esc(h.def.name)}</b><small>niv. ${h.lvl} / ${hmax} · ${this.zoneChip(h.def.area)}${h.broken ? ' · <em>rota</em>' : ` · ${Math.round((h.hp / h.maxHp) * 100)} %`}${next.has(h.def.id) ? ' · <em>entran por aquí</em>' : ''}</small></div>
        <span class="val">${fmt(h.maxHp)}<small>de vida</small></span>${btn('mhup', '+1', h.lvl < hmax ? cost(M.hatchUpgradeCost(h.lvl)) : '', h.lvl < hmax && s.scrap >= M.hatchUpgradeCost(h.lvl), '', i)}${btn('mhsee', 'Ver', '', true, '', i)}</div>`).join('') || '<p class="dv-meta">Sin compuertas todavía.</p>'}`;
  }
  researchTabHtml(btn) {
    const s = this.save, n = s.wave + 1, lab = M.moduleLevel(s, 'lab');
    if (!lab) return '<p class="dv-meta">Acopla el laboratorio para investigar.</p>';
    const lines = Object.entries(M.RESEARCH).filter(([, r]) => !r.wave || r.wave <= M.horizon(n)), spent = id => { let t = 0; for (let l = 0; l < (s.research[id] || 0); l++) t += M.researchCost(id, l); return t; };
    const cats = LAB_CATS.map(([c, label, icon, color]) => { const ids = lines.filter(([id]) => labUi(id).cat === c); return { c, label, icon, color, ids, lv: ids.reduce((t, [id]) => t + (s.research[id] || 0), 0), spent: ids.reduce((t, [id]) => t + spent(id), 0) }; }).filter(x => x.ids.length);
    const allSpent = cats.reduce((t, c) => t + c.spent, 0) || 1;
    const ready = lines.filter(([id, r]) => (!r.wave || n >= r.wave) && (r.lab || 1) <= lab && (s.research[id] || 0) < M.researchCap(id, lab, n) && (s.research[id] || 0) < r.max).map(([id, r]) => ({ id, r, c: M.researchCost(id, s.research[id] || 0) })).sort((a, b) => a.c - b.c);
    const capped = lines.filter(([id, r]) => (s.research[id] || 0) > 0 && (s.research[id] || 0) >= M.researchCap(id, lab, n) && (s.research[id] || 0) < r.max).length;
    return `<div class="dv-kpis">${[['Esquirlas', fmt(s.shards)], ['Invertidas', fmt(allSpent)], ['Laboratorio', `nivel ${lab}`], ['En el tope del lab.', capped]].map(([l, v]) => `<div class="dv-kpi"><small>${l}</small><b>${v}</b></div>`).join('')}</div>
      <h4>En qué has invertido</h4><div class="dv-share">${cats.map(c => `<i style="width:${(c.spent / allSpent) * 100}%;background:${c.color}" title="${esc(c.label)}"></i>`).join('')}</div>
      <div class="dv-legend">${cats.map(c => `<span><i style="background:${c.color}"></i>${c.icon} ${esc(c.label)} <b>${Math.round((c.spent / allSpent) * 100)} %</b> · ${c.lv} niveles</span>`).join('')}</div>
      ${capped ? `<div class="dv-advice warn"><p>${capped} investigaciones están en el tope del laboratorio: súbelo (o espera, +1 cada 4 oleadas) para seguir.</p></div>` : ''}
      <h4>Puedes investigar ya (de más barata a más cara)</h4>${ready.slice(0, 10).map(x => `<div class="dv-unit"><span class="dv-ricon">${labUi(x.id).icon}</span><div class="who"><b>${esc(x.r.name)}</b><small>nivel ${s.research[x.id] || 0}${x.r.max < 1e9 ? ` / ${x.r.max}` : ''} · ${esc(labUi(x.id).what)}</small></div>${btn('mres', 'Investigar', cost(0, x.c), s.shards >= x.c, s.shards >= x.c ? 'primary' : '', x.id)}</div>`).join('') || '<p class="dv-meta">Nada disponible ahora mismo.</p>'}
      <div class="dv-actions">${btn('panel', 'Abrir el laboratorio', '', true, '', 'lab')}</div>`;
  }
  marinesTabHtml(btn) {
    const s = this.save, n = s.wave + 1, ally = M.allyStats(s, n), b = s.lastbb, dt = b ? Object.values(b.dmg || {}).reduce((t, v) => t + v, 0) : 0;
    const calls = Object.entries(M.CALLS).filter(([, c]) => n >= c.from - 10);
    return `<div class="dv-kpis">${[['Favor', fmt(s.favor)], ['Favor por oleada', M.favorPerWave(Math.max(20, n), s)], ['Misiones cumplidas', s.stats?.missions || 0], ['Diplomacia', `nivel ${s.research.diplomacia || 0}`]].map(([l, v]) => `<div class="dv-kpi"><small>${l}</small><b>${v}</b></div>`).join('')}</div>
      <h4>Tus marines aliados</h4><dl><dt>Vida</dt><dd>${fmt(ally.hp)}</dd><dt>Daño por disparo</dt><dd>${fmt(ally.dmg)}</dd><dt>Por nave de refuerzo</dt><dd>${ally.count} marines</dd>
      ${M.moduleLevel(s, 'radio') ? `<dt>Escuadrones de la pista</dt><dd>${M.squadSize(s)} marines cada ${M.squadEvery(s)} s, ×${M.squadK(s).toFixed(1)} de fuerza</dd>` : '<dt>Escuadrones</dt><dd>con la torre de comunicaciones (oleada 100)</dd>'}
      <dt>Gratitud de la flota</dt><dd>+${Math.round(4 * M.fleetThanks(s))} % de fuerza y +${Math.min(4, Math.floor(M.fleetThanks(s) / 10))} marines por escuadrón</dd>
      ${b ? `<dt>Su parte del daño</dt><dd>${dt ? Math.round(((b.dmg?.ally || 0) / dt) * 100) : 0} % en la oleada ${b.n}</dd>` : ''}</dl>
      <div class="dv-advice ok"><p>Cuanto más ayudas a la flota (misiones de socorro), más fuertes y numerosos llegan sus escuadrones y sus refuerzos. Diplomacia y la torre dan más favor por oleada.</p></div>
      <h4>Llamadas de la radio</h4>${calls.map(([id, c]) => { const k = M.callCost(id, s), open = n >= c.from; return `<div class="dv-unit"><span class="dv-ricon">📡</span><div class="who"><b>${esc(c.name)}</b><small>${esc(c.text)}${open ? '' : ` · desde la oleada ${c.from}`}${c.wave ? ' · durante la oleada' : ''}</small></div>${btn('call', 'Pedir', `${k} favor`, open && !M.callSpent(id, s) && s.favor >= k && (!c.wave || this.phase === 'wave'), '', id)}</div>`; }).join('')}
      ${this.missionOffer && !this.mission ? `<div class="dv-actions">${btn('panel', '📡 Responder a la llamada de socorro', '', true, 'dv-sos', 'radio')}</div>` : ''}`;
  }
  // The five big zones of the station (the wide ones where the Vítreos come in): the only places robots are sent to from the Mando.
  bigZones() { return M.builtAreas(this.save).filter(a => M.AREAS[a]?.wide); }
  // Mando → Robots → Por zona: a minimap of the station to scale. The big zones hold a chip per robot posted there (type,
  // speciality, level); every robot is also a dot where it really is. Click a chip: the camera goes to that robot; click a zone:
  // the camera goes there (the panel stays open). A robot only moves when you drag its chip onto another zone (or, on touch,
  // pick it and press «Mover aquí»): a stray click never moves anything.
  robotBoardHtml(breachZones = []) {
    const s = this.save, R = this.robots; if (!R.length) return '<p class="dv-meta">Sin robots.</p>';
    const big = this.bigZones(), col = r => (r.mode === 'follow' ? 'follow' : r.mode === 'guard' ? 'guard' : big.includes(r.zone) ? r.zone : 'other');
    const areas = M.builtAreas(s).map(id => [id, M.AREAS[id]]).filter(([, a]) => a), X0 = Math.min(...areas.map(([, a]) => a.x0)) - 1, X1 = Math.max(...areas.map(([, a]) => a.x1)) + 2, Z0 = Math.min(...areas.map(([, a]) => a.z0)) - 1, Z1 = Math.max(...areas.map(([, a]) => a.z1)) + 2;
    const px = x => ((x - X0) / (X1 - X0)) * 100, pz = z => ((z - Z0) / (Z1 - Z0)) * 100, picked = this.rpick != null ? this.robots[this.rpick] : null;
    const chip = (r, i) => { const sp = r.spec ? M.ROBOT_SPECS[r.type]?.[r.spec]?.name : '';
      return `<div class="dv-rchip ${this.rpick === i ? 'on' : ''} ${r.hp < r.maxHp * 0.5 ? 'hurt' : ''}" draggable="true" data-rdrag="${i}" data-act="rchip" data-arg="${i}" title="${esc(this.robotLabel(r))}: ${esc(M.ROBOTS[r.type].name)}${sp ? ` · ${esc(sp)}` : ''} · nivel ${r.lvl} · ${Math.round((r.hp / r.maxHp) * 100)} % vida. Clic: ver dónde está. Arrástralo a otra zona para mandarlo allí."><span>${robotPic(r.type)}</span><b>${esc(sp || M.ROBOTS[r.type].name)}</b><small>nv ${r.lvl}</small></div>`; };
    const list = id => R.map((r, i) => [r, i]).filter(([r]) => col(r) === id);
    const kinds = l => { const k = {}; for (const [r] of l) { const n = `${M.ROBOTS[r.type].name}${r.spec ? ` ${M.ROBOT_SPECS[r.type]?.[r.spec]?.name || ''}` : ''}`; k[n] = (k[n] || 0) + 1; } return Object.entries(k).map(([n, c]) => `${esc(n)} ×${c}`).join(' · '); };
    const moveBtn = id => (picked && col(picked) !== id ? `<button type="button" class="dv-btn small primary dv-rmove" data-act="rmove" data-arg="${id}">Mover aquí a ${esc(this.robotLabel(picked))}</button>` : '');
    const bg = areas.filter(([id]) => !big.includes(id)).map(([, a]) => `<i class="dv-rmap-floor" style="left:${px(a.x0 - 0.5)}%;top:${pz(a.z0 - 0.5)}%;width:${px(a.x1 + 0.5) - px(a.x0 - 0.5)}%;height:${pz(a.z1 + 0.5) - pz(a.z0 - 0.5)}%"></i>`).join('');
    const zones = big.map(id => { const a = M.AREAS[id], l = list(id);
      return `<div class="dv-rzone" style="--z:${this.zoneColor(id)};left:${px(a.x0 - 0.5)}%;top:${pz(a.z0 - 0.5)}%;width:${px(a.x1 + 0.5) - px(a.x0 - 0.5)}%;height:${pz(a.z1 + 0.5) - pz(a.z0 - 0.5)}%" data-rdrop="${id}" data-act="mzone" data-arg="${id}" title="${esc(this.zoneName(id))}: clic para ver la zona; suelta aquí un robot para mandarlo">
        <header><b>${esc(this.zoneName(id))}</b><span>${l.length}</span>${breachZones.includes(id) ? '<em>entran</em>' : ''}</header>${moveBtn(id)}<div class="dv-rzone-list">${l.map(([r, i]) => chip(r, i)).join('')}</div></div>`; }).join('');
    const dots = R.map((r, i) => `<i class="dv-rdot ${this.rpick === i ? 'on' : ''}" style="left:${px(r.pos.x)}%;top:${pz(r.pos.z)}%;background:${TYPE_COLOR.robot}" title="${esc(this.robotLabel(r))}"></i>`).join('');
    const core = `<i class="dv-rmap-core" style="left:${px(0)}%;top:${pz(0)}%"></i>`, me = this.player.dead ? '' : `<i class="dv-rmap-me" style="left:${px(this.player.pos.x)}%;top:${pz(this.player.pos.z)}%" title="Tú"></i>`;
    const side = (id, title, l, note) => `<div class="dv-rcol" data-rdrop="${id}"><header><b>${title}</b><span>${l.length}</span></header><div class="dv-rcol-sum">${kinds(l) || `<small>${note}</small>`}</div>${moveBtn(id)}<div class="dv-rcol-list">${l.map(([r, i]) => chip(r, i)).join('')}</div></div>`;
    const other = list('other');
    return `<div class="dv-rmap" style="aspect-ratio:${(X1 - X0) / (Z1 - Z0)}">${bg}${core}${zones}${dots}${me}</div>
      <div class="dv-rboard">${side('follow', '🧍 Conmigo', list('follow'), 'suelta aquí para que te sigan')}${R.some(r => r.mode === 'guard') ? side('guard', '📍 Quietos donde están', list('guard'), '') : ''}${other.length ? side('other', '⚠ En pasillos: mándalos a una zona', other, '') : ''}</div>`;
  }
  moveRobotTo(i, where) {
    const r = this.robots[i]; if (!r || !where || where === 'other') return;
    if (where !== 'follow' && where !== 'guard' && !this.bigZones().includes(where)) return; // only the five big zones
    if (where === 'follow') this.order(r, 'follow'); else if (where === 'guard') this.order(r, 'guard', { x: r.pos.x, z: r.pos.z }); else this.order(r, 'patrol', where);
    this.rpick = null; this.sound.ui(); this.toast(`${this.robotLabel(r)}: ${where === 'follow' ? 'contigo' : where === 'guard' ? 'quieto donde está' : `a ${this.zoneName(where)}`}.`);
    if (this.panel === 'mando') this.openPanel('mando');
  }
  zoneMapHtml() {
    const areas = M.builtAreas(this.save).filter(a => M.AREAS[a]);
    return `<h4>Todas las zonas</h4><div class="dv-zgrid">${areas.map(z => { const tur = this.structures.filter(x => !x.dead && x.type !== 'wall' && this.zoneOf(x.x, x.z) === z).length, rob = this.robots.filter(r => (r.mode === 'patrol' ? r.zone : this.zoneOf(r.pos.x, r.pos.z)) === z).length;
      return `<div class="dv-zcard" style="--z:${this.zoneColor(z)}"><button type="button" class="dv-zname" data-act="mzone" data-arg="${z}">${esc(this.zoneName(z))}</button><div><small>${tur} torretas · ${rob} robots</small></div></div>`; }).join('')}</div>`;
  }
  // One line per module level: what it does now and what the next level adds.
  moduleLine(id, lvl) { const base = this.moduleBaseLine(id, lvl), g = M.moduleGun({ ...this.save, modules: { ...this.save.modules, [id]: lvl } }, id), ng = M.moduleGun({ ...this.save, modules: { ...this.save.modules, [id]: lvl + 1 } }, id);
    return `${base} ${g ? `Defensa integrada: ${fmt(g.dmg)} de daño, ${g.rate.toFixed(1)} disparos/s.` : ng ? `Desde el nivel ${M.MODULE_GUN_LEVEL} lleva una torreta integrada.` : ''}`.trim(); }
  moduleBaseLine(id, lvl) {
    const s = this.save, n = s.wave + 1, L = M.lootScale(n);
    if (id === 'taller') { const cap = l => M.robotCap({ modules: { taller: l }, research: s.research }); return lvl ? `Ahora: hasta ${cap(lvl)} robots, que suben hasta el nivel ${M.robotMaxLevel(lvl, s.research)}. Siguiente nivel: +2 niveles de robot${cap(lvl + 1) > cap(lvl) ? ' y un robot más' : ''}. Más robots: un nivel de taller cada 2, y la investigación Hangar de robots (+2 por nivel).` : 'Fabrica robots.'; }
    if (id === 'lab') { const next = M.labUnlocks(lvl + 1).map(x => M.RESEARCH[x].name); return `${lvl ? `Ahora: cada investigación llega hasta el nivel ${lvl * 6 + Math.floor(n / 4)}. ` : ''}Siguiente nivel: +6 a ese tope${next.length ? ` y abre ${next.join(', ')}` : ''}.`; }
    if (id === 'refineria') return `${lvl ? `Ahora: +${fmt(60 * lvl * L)} de chatarra al acabar cada oleada. ` : ''}Cada nivel: +${fmt(60 * L)} más por oleada (crece con las oleadas).`;
    const pc = k => `${Math.round(Math.abs(k - 1) * 100)} %`, at = (mid, l) => ({ ...s, modules: { ...s.modules, [mid]: l }, machines: { ...s.machines, [mid]: 1 }, trophies: {}, seals: {}, pact: null });
    if (id === 'asalto') return `Pelotón de ${2 + Math.min(6, Math.floor(lvl / 3))} marines en la bahía cada oleada; asaltos con ${M.assaultSlots(lvl)} escuadras. Siguiente nivel: ${2 + Math.min(6, Math.floor((lvl + 1) / 3))} marines, ${M.assaultSlots(lvl + 1)} escuadras. +${M.MODULE_POWER.asalto + Math.min(60, 2 * (lvl - 1))} de energía.`;
    if (id === 'canon') { const a = M.canonShot(at(id, lvl)), b = M.canonShot(at(id, lvl + 1)); return `Ahora: un disparo cada ${a.every.toFixed(1)} s que quita un ${pc(1 + a.share)} de vida a lo que cruza. Siguiente nivel: cada ${b.every.toFixed(1)} s, ${pc(1 + b.share)}. +${M.MODULE_POWER.canon + Math.min(60, 2 * (lvl - 1))} de energía.`; }
    if (id === 'colmena') { const a = M.hiveSwarm(at(id, lvl)), b = M.hiveSwarm(at(id, lvl + 1)); return `Ahora: ${a.n} drones cada ${a.every} s. Siguiente nivel: ${b.n} drones, más fuertes. +${M.MODULE_POWER.colmena + Math.min(60, 2 * (lvl - 1))} de energía.`; }
    if (id === 'arsenal') return `Ahora: +${pc(M.powK({ ...at(id, lvl), modules: { arsenal: lvl } }, 'turretDmg'))} de daño de todas las torretas. Siguiente nivel: +${pc(M.powK({ ...at(id, lvl), modules: { arsenal: lvl + 1 } }, 'turretDmg'))}.`;
    if (id === 'capilla') return `Ahora: +${pc(M.chapelK(at(id, lvl)))} de esquirlas por oleada. Siguiente nivel: +${pc(M.chapelK(at(id, lvl + 1)))}.`;
    if (id === 'cripta') return `Ahora: los Vítreos van un ${pc(M.cryptK(at(id, lvl)))} más lentos. Siguiente nivel: ${pc(M.cryptK(at(id, lvl + 1)))}.`;
    if (id === 'puente') return `Ahora: −${pc(M.powK({ ...at(id, lvl), modules: { puente: lvl } }, 'cool'))} de recarga y +${pc(M.powK({ ...at(id, lvl), modules: { puente: lvl } }, 'robotDmg'))} de daño de los robots. Siguiente nivel: −${pc(M.powK({ ...at(id, lvl), modules: { puente: lvl + 1 } }, 'cool'))} y +${pc(M.powK({ ...at(id, lvl), modules: { puente: lvl + 1 } }, 'robotDmg'))}.`;
    if (id === 'radio') return `${lvl ? `Ahora: +${lvl} de favor por oleada y llamadas 1 punto más baratas. ` : ''}Cada nivel: +1 de favor por oleada.`;
    return '';
  }
  nextEventsLine(n) {
    const ev = M.waveEvents(n), parts = [];
    for (const r of this.mission ? [] : this.incomingFor(n)) parts.push(`fragata de ${esc(r.from)} (${this.cargoIcons(r.frigate)})`);
    for (const b of this.mission ? [] : M.boardingsFor(n, this.save)) parts.push(b.faction === 'pirates' ? `abordaje pirata (${b.squad.length})` : `la Iglesia del Cristal (${b.squad.length})`);
    if (ev.meteors && !this.mission) parts.push(`${ev.meteors > 1 ? `${ev.meteors} meteoritos` : 'un meteorito'} sobre los pasillos`);
    if (ev.nests && !this.mission) parts.push(`${ev.nests} nido${ev.nests > 1 ? 's' : ''}`);
    if (ev.eclipse && !this.mission) parts.push('eclipse');
    if (ev.storms && !this.mission) parts.push('tormentas');
    if (ev.corruption) parts.push(`corrupción ${ev.corruption}`);
    const next = M.milestones().find(w => w > n - 1 && w >= n);
    const items = next ? M.unlocksAt(next) : [];
    return `${parts.length ? `<p class="warn">${parts.join(' · ')}</p>` : ''}${next ? `<p class="dv-hito">Próximo hito · oleada ${next}: ${esc(items.slice(0, 2).join(', '))}${items.length > 2 ? '…' : ''}</p>` : ''}`;
  }
  renderNext() {
    const s = this.save, n = s.wave + 1;
    if (this.phase === 'build') this.queueNews();
    this.sound.setWave(this.mission ? Math.max(1, n) : n);
    if (this.phase === 'wave') { this.el.next.innerHTML = ''; this.el.next.hidden = true; return; }
    this.el.next.hidden = false;
    const sched = M.waveSchedule(n, s), counts = {}; sched.forEach(e => { counts[e.type] = (counts[e.type] || 0) + 1; });
    const fresh = M.newEnemiesIn(n, s), breaches = M.waveBreaches(n, s), repair = this.allRepairs().reduce((t, x) => t + x.cost, 0), elites = sched.filter(e => e.elite).length, gifted = sched.filter(e => e.gift), muts = sched.filter(e => e.mutation).length;
    this.lastRepairSig = Math.round(repair);
    const min = this.nextMin ??= (() => { try { const v = localStorage.getItem('deriva:nextmin'); if (v != null) return v === '1'; } catch {} return this.stage.classList.contains('is-touch'); })();
    // Short alert chips (the full explanation is in the tooltip and in «Más detalles»).
    const ne = M.effWave(s, n), th = this.mission ? null : M.waveTheme(n), tp = sched.filter(e => e.mutation === 'turretproof').length, bp = sched.filter(e => e.mutation === 'botproof').length;
    const learned = Object.keys(s.learn || {}).filter(t => M.learnResist(s, t, n) < 0.85);
    const ruled = this.mission ? null : M.ruleFor(n, s), dare = this.mission ? null : M.challengeFor(n, s, sched);
    const chips = [
      !this.mission && M.setPieceFor(n) && !M.isEaterWave(n) && ['bad', M.setPieceFor(n).name, `El jefe grande de esta oleada. ${M.setPieceFor(n).title || ''}`],
      M.bossesFor(n).length && ['bad', M.setPieceFor(n) && !this.mission ? `Escolta: ${M.bossesFor(n).map(b => M.ENEMIES[b].name).join(', ')}` : M.bossesFor(n).some(b => M.bossTier(b, n)) ? 'Jefe evolucionado' : 'Jefe', `${M.setPieceFor(n) && !this.mission ? 'Un jefe normal que entra antes que el grande. Lo reconocerás por el color azul acero y los escudos que giran a su alrededor. ' : ''}${M.bossesFor(n).map(b => `${M.bossTitle(b, n)}${M.bossTier(b, n) ? `: ${M.BOSS_EVO.filter(x => x.tier <= M.bossTier(b, n)).map(x => x.name).join(', ')}` : ''}`).join(' · ')}`],
      ruled && ['ok', `${icon('sparkle', '#ffd24a')}${esc(ruled.name)}`, ruled.text, `rule:${ruled.id}`, true],
      !this.mission && M.detachFor(n, s) && ['bad', 'Desacople', `A mitad de oleada ${M.machineName(M.detachFor(n, s).module)} se suelta de la estación: solo llegarás con portales. Defiéndelo desde dentro.`, 'detach'],
      !this.mission && s.debt > 0 && ['warn', `Debes ${fmt(s.debt)}`, 'La flota te fió la reparación. Se cobra sola al superar la oleada.'],
      !this.mission && M.alertLevel(s) > 0 && ['warn', `Alerta ${M.alertLevel(s)}`, `Llevas varias oleadas ganando sin que toquen el reactor: los Vítreos vienen con un ${Math.round((M.alertHp(s) - 1) * 100)} % más de vida y un ${Math.round((M.alertDmg(s) - 1) * 100)} % más de daño, y dejan un ${Math.round((M.alertLoot(s) - 1) * 100)} % más de chatarra.`, 'mech:alert'],
      !this.mission && M.isOpen(s, 'monolith', n) && !M.encounterFor(n) && M.monoliths(n) > 0 && ['bad', 'Monolito', 'En esta oleada cae un monolito. Solo tú puedes romperlo, y tienes que ir: cada latido muerde más el reactor, cura a los Vítreos y apaga torretas.', 'mech:monolith'],
      !this.mission && M.isThreatJump(ne) && ['bad', 'Salto de amenaza', 'Esta oleada los Vítreos son de golpe mucho más duros.', 'mech:threat'],
      !this.mission && M.encounterFor(n) && ['bad', M.encounterFor(n).name, `${M.encounterFor(n).text} ${M.encounterFor(n).todo}`, 'mech:encounters'],
      !this.mission && M.isEaterWave(n) && ['bad', M.setPieceFor(n).name, `Se agarrará por el norte de ${this.zoneName(M.eaterSide(n, s).zone)} y la arrancará a mordiscos. Lleva allí tus torretas más fuertes, a tiro del borde pero no pegadas: todas las que lo alcancen le disparan a él primero.`, 'eater'],
      ...(this.mission ? [] : this.eventsFor(n).map(e => ['bad', `${icon(...(EVENT_ICON[e.id] || ['warn', '#fff']))}${esc(e.name)}`, e.text, `ev:${e.id}`, true])),
      !this.mission && s.pact && ['warn', `${icon('pact', '#ff6fd8')}${esc(M.PACTS[s.pact.id].name)}`, `${M.PACTS[s.pact.id].curse} ${M.PACTS[s.pact.id].boon}`, 'mech:pacts', true],
      th && [th.good ? 'ok' : 'bad', th.name, th.storm ? `Las torretas de tipo ${M.STRUCTURES[th.family].name} se quedan sin energía toda la oleada.` : th.text, `theme:${th.id}`],
      gifted.length && ['bad', `${gifted.length} con don`, `Criaturas con una habilidad (anillo y corona de color): ${[...new Set(gifted.map(e => M.GIFTS[e.gift].name))].join(', ')}.`, `gift:${gifted[0].gift}`],
      elites && ['warn', `${elites} élite`, 'Más vida y más daño.', 'elite'],
      (tp || bp) && ['warn', `${tp + bp} resistentes`, `${tp} reflectantes (las torretas casi no les hacen nada), ${bp} antirrobot (los robots casi no les hacen nada).`, tp ? 'mut:turretproof' : 'mut:botproof'],
      learned.length && ['warn', 'Aprendido', `Resisten: ${learned.map(t => (M.STRUCTURES[t] || M.ROBOTS[t]).name).join(', ')}. Reparte el daño.`, 'mech:learn'],
      fresh.length && ['ok', `${fresh.length} nuevo${fresh.length > 1 ? 's' : ''}`, fresh.map(t => M.ENEMIES[t].name).join(', ')],
      this.missionOffer && !this.mission && ['ok', 'Socorro', 'Otra estación pide ayuda: pulsa «Responder a la llamada de socorro».'],
    ].filter(Boolean);
    const chipHtml = chips.map(([tone, label, tip, gl, html]) => (gl ? `<button type="button" class="dv-chipx ${tone}" data-act="gloss" data-arg="${gl}" title="${esc(tip)} (pulsa para ver qué es y qué hacer)">${html ? label : esc(label)} ⓘ</button>` : `<span class="dv-chipx ${tone}" title="${esc(tip)}">${esc(label)}</span>`)).join('');
    const foes = Object.entries(counts).sort((x, y) => y[1] - x[1]), shown = foes.slice(0, 8);
    const buttons = `${this.missionOffer && !this.mission ? `<button type="button" class="dv-btn dv-sos" data-act="panel" data-arg="radio">${icon('sos', '#fff')} Responder a la llamada de socorro</button>` : ''}${repair ? `<button type="button" class="dv-btn small" data-act="repairall" title="${esc(this.repairNote(this.allRepairs()))}">Reparar todo · ${cost(repair)}${s.scrap < repair && !s.debt && !this.mission ? '<small class="dv-owe">lo que falte te lo fía la flota</small>' : ''}</button>` : ''}<button type="button" class="dv-btn primary" data-act="next">${this.mission ? 'Empezar la misión ▶' : 'Siguiente oleada ▶'}</button>`, brief = this.mission ? (pl => `<ol class="dv-brief"><li>Su defensa ya está montada. Refuérzala con los <b>${fmt(s.scrap)}</b> de chatarra de la estación: gástalos todos, no te los llevas.</li><li>${pl.kind === 'aguante' ? `Aguanta <b>${pl.secs} s</b> de Vítreos sin parar: cobras por cada segundo.` : 'Supera <b>una oleada</b>: cuanto más entero quede su reactor, más cobras.'}</li><li>Vuelves a la Lázaro con hasta <b>${fmt(pl.max.scrap)}</b> de chatarra, ${fmt(pl.max.shards)} esquirlas y ${fmt(pl.max.favor)} favor.</li></ol>`)(this.mission.plan) : '';
    this.el.next.innerHTML = min
      ? `<div class="dv-next-card mini"><div class="dv-next-head"><b>OLEADA ${n}</b><span class="dv-chips">${chipHtml}</span><button type="button" class="dv-x" data-act="nextmin" title="Desplegar">▴</button></div>${buttons}</div>`
      : `<div class="dv-next-card"><div class="dv-next-head"><div><small>${this.mission ? 'MISIÓN' : 'PRÓXIMA'}</small><b>${this.mission ? esc(M.MISSIONS[this.mission.id].name.toUpperCase()) : `OLEADA ${n}`}</b></div><button type="button" class="dv-x" data-act="nextmin" title="Plegar">▾</button></div>
      ${this.touch?'':approachChart(sched)}
      ${brief}
      ${chipHtml ? `<div class="dv-chips">${chipHtml}</div>` : ''}
      ${dare ? `<div class="dv-dare"><small>RETO${s.reto?.s ? ` · racha ${s.reto.s}` : ''}</small><b>${esc(dare.name)}</b><span>${esc(dare.text)}</span><em>+${fmt(M.challengePay(n, s, (s.reto?.s || 0) + 1))} ${icon('shard', '#ff6fd8')}</em></div>` : ''}
      <div class="dv-foes">${shown.map(([t, c]) => `<span class="dv-foe" title="${esc(M.ENEMIES[t].text || '')}">${thumb(`enemy:${t}`)}${c}× ${esc(M.ENEMIES[t].name)}${fresh.includes(t) ? ' <em>NUEVO</em>' : ''}</span>`).join('')}${foes.length > shown.length ? `<span class="dv-foe more">+${foes.length - shown.length} tipos</span>` : ''}</div>
      ${(ls => (ls.length ? `<div class="dv-leads"><small>CABECILLAS</small>${ls.map(t => `<button type="button" data-act="bpick" data-arg="${t}" title="${esc(M.ENEMIES[t].text || '')}">${thumb(`enemy:${t}`)}<span><b>${esc(M.ENEMIES[t].name)}</b>${esc(M.leadTag(M.ENEMIES[t]))}</span></button>`).join('')}</div>` : ''))([...new Set(sched.filter(x => x.lead).map(x => x.type))])}
      <details class="dv-more" ${this.nextMore ? 'open' : ''}><summary>Más detalles</summary>
      ${(k => (k ? `<p class="warn">⚠ ${k} manadas irán directas al reactor. Su coraza aguanta a torretas y robots; tus disparos y habilidades la atraviesan.</p>` : ''))(new Set(sched.filter(e => e.pack).map(e => e.type)).size)}
      ${elites || muts ? `<p class="warn">${elites ? `${elites} de élite` : ''}${elites && muts ? ' · ' : ''}${muts ? `${muts} mutados` : ''}</p>` : ''}
      ${(ad => (ad && ad.wave === n && !this.mission ? `<p class="warn">Adaptados: ${ad.turret ? 'tus torretas les hacen un 40 % menos esta oleada' : 'tus robots les hacen un 40 % menos esta oleada'}. Mezcla defensas.</p>` : ''))(s.adapt)}
      ${(tp => (tp.t || tp.b ? `<p class="warn">${tp.t ? `${tp.t} reflectantes (las torretas casi no les hacen nada)` : ''}${tp.t && tp.b ? ' · ' : ''}${tp.b ? `${tp.b} antirrobot (los robots casi no les hacen nada)` : ''}</p>` : ''))({ t: sched.filter(e => e.mutation === 'turretproof').length, b: sched.filter(e => e.mutation === 'botproof').length })}
      <p>Entran por: ${breaches.slice(0, 4).map(h => esc(h.name)).join(', ')}${breaches.length > 4 ? ` y ${breaches.length - 4} más` : ''}${counts.drill ? ' · y por donde taladren' : ''}${sched.some(e => e.breach === 'rift') ? ' · y por grietas' : ''}</p>
      ${(mo => (mo.f ? `<p class="dv-ok">Ímpetu del récord: daño ×${fmt(mo.dmg)} · botín ×${fmt(mo.loot)}</p>` : ''))(M.momentum({ ...s, wave: n - 1 }))}
      ${!this.mission && n > M.effWave(s, n) ? `<p class="dv-ok">Veteranía: los Vítreos y el botín son los de la oleada ${M.effWave(s, n)}</p>` : ''}
      ${(th => (th && !this.mission ? `<p class="${th.good ? 'dv-ok' : 'warn'}">${th.good ? '✦' : '⚠'} ${esc(th.name)}: ${esc(th.storm ? `las torretas de tipo ${M.STRUCTURES[th.family].name} se quedan sin energía toda la oleada.` : th.text)}</p>` : ''))(M.waveTheme(n))}
      ${(() => { const k = M.learnK(n); if (this.mission || !k) return n >= 45 && n < 60 && !this.mission ? '<p class="dv-hito">Desde la oleada 60 los Vítreos aprenden: lo que más daño les haga, menos les hará. Mezcla.</p>' : ''; const list = Object.keys(s.learn || {}).map(t => [t, M.learnResist(s, t, n)]).filter(([, r]) => r < 0.95).sort((a, b) => a[1] - b[1]); return list.length ? `<p class="warn">Los Vítreos han aprendido: ${list.slice(0, 4).map(([t, r]) => `${esc((M.STRUCTURES[t] || M.ROBOTS[t]).name)} −${Math.round((1 - r) * 100)} %`).join(' · ')}. Reparte el daño entre más tipos.</p>` : '<p class="dv-ok">Los Vítreos no se han adaptado a nada: tu defensa está bien repartida.</p>'; })()}
      ${!this.mission ? (ne => (M.isThreatJump(ne) ? `<p class="warn">⚠ SALTO DE AMENAZA ${M.threatLevel(ne)}: esta oleada los Vítreos son de golpe mucho más duros. Prepárate.</p>` : n >= 10 ? `<p class="dv-hito">Próximo salto de amenaza: oleada ${(M.threatLevel(ne) + 1) * M.THREAT_STEP + 1 + n - ne}</p>` : ''))(M.effWave(s, n)) : ''}
      ${!this.mission && !this.missionOffer && n >= 22 && n < 30 ? '<p class="dv-hito">Desde la oleada 30: misiones de rescate en la radio (C)</p>' : ''}
      ${this.nextEventsLine(n)}
      ${this.mission ? `<p class="dv-ok">Misión: ${esc(M.MISSIONS[this.mission.id].name)} · ${esc(M.MISSION_KINDS[this.mission.plan?.kind || 'guarnicion'].name)}${this.mission.plan?.kind === 'aguante' ? ` (aguanta ${this.mission.plan.secs} s)` : ''}</p>` : this.missionOffer ? `<button type="button" class="dv-btn small" data-act="panel" data-arg="radio">${icon('sos', '#ff6a6a')} Llamada de socorro</button>` : ''}
      </details>
      ${this.touch?buttons:`<div class="dv-sortie">${buttons}</div>`}</div>`;
    for (const h of this.hatches.values()) h.warn = breaches.some(b => b.id === h.def.id);
  }
  openPanel(name) {
    if (this.helmet?.on && ['build', 'select', 'dozer'].includes(name)) return; // in first person these are drawn on the visor
    if (name && this.clean) this.combatView(false);
    // Every panel reopens where you left it (scroll per panel; the Mando also remembers its tab and view across reloads).
    if (this.panel) (this.panelScroll ||= {})[this.panel] = this.el.panel.scrollTop;
    const keepScroll = name ? (name === this.panel ? this.el.panel.scrollTop : this.panelScroll?.[name] || 0) : 0;
    if (name === 'mando' && !this.mandoTab) { try { const m = JSON.parse(localStorage.getItem('deriva:mando') || '{}'); this.mandoTab = m.tab; this.mandoView = m.view; } catch {} }
    if (name === 'mando') this.saveMando();
    if (this.fuseMark) PZ.mark(this, null);
    this.panel = name; const el = this.el.panel, s = this.save; this.panelAt = performance.now();
    this.stage.classList.toggle('has-panel', Boolean(name)); this.el.panel.dataset.name = name || ''; this.stage.classList.toggle('has-sheet', ['build', 'dozer', 'select'].includes(name)); if (name !== this.panel) this.el.panel.scrollTop = 0; this.el.panel.classList.toggle('wide', name === 'mando' || name === 'trofeos' || name === 'planeta' || name === 'equipo' || name === 'lab' || name === 'fragatas' || name === 'station' || name === 'taller' || name === 'radio');
    if (name !== 'select') for (const r of this.robots) r.selected = false;
    if (!name) { el.hidden = true; el.innerHTML = ''; this.renderTools(); return; }
    el.hidden = false;
    const head = (title, sub) => `<header><div><small>${sub}</small><h3>${title}</h3></div><button type="button" class="dv-x" data-act="close">✕</button></header>`;
    const btn = (act, label, c, ok, cls = '', arg = '') => `<button type="button" class="dv-btn small ${cls}" data-act="${act}" ${arg ? `data-arg="${arg}"` : ''} ${ok ? '' : 'disabled'}>${c ? `<span class="lbl">${label}</span><span class="amt">${c}</span>` : label}</button>`;
    const hpRow = (hp, max) => `<div class="dv-hpline"><i style="width:${clamp(hp / max, 0, 1) * 100}%"></i><span>${fmt(Math.max(0, hp))} / ${fmt(max)}</span></div>`;
    if (name === 'select' && this.selected) {
      const { kind, ref } = this.selected, rc = this.repairCostOf(this.selected);
      const repairBtn = rc ? btn('repair', kind === 'hole' ? 'Soldar' : 'Reparar', cost(rc), s.scrap >= rc) : '';
      if (kind === 'structure') {
        const d = M.STRUCTURES[ref.type], st = M.structureStats(ref.type, ref.lvl, s.research, s, ref.fu), max = this.maxLvl(), uc = M.upgradeCost(ref.type, ref.lvl, ref.fu), nx = M.structureStats(ref.type, ref.lvl + 1, s.research, s, ref.fu);
        const value = M.sellValue({ type: ref.type, lvl: ref.lvl, fu: ref.fu, hp: ref.dead ? 0 : ref.hp / ref.maxHp }, this.save), inv = M.invested(ref.type, ref.lvl, ref.fu);
        const up = ref.dead ? '' : ref.lvl < max ? btn('upgrade', `Mejorar a nivel ${ref.lvl + 1}`, cost(uc), s.scrap >= uc, 'primary') : `<p class="dv-meta">Nivel máximo.${(s.research.ingenieria || 0) < 5 ? ' Ingeniería (desde la oleada 10) sube el tope.' : ''}</p>`;
        el.innerHTML = head(M.pieceName(ref), ref.type === 'wall' ? `BARRICADA · NIVEL ${ref.lvl} DE ${max}` : `NIVEL ${ref.lvl} DE ${max}`) + `<p>${esc(d.text)}</p>${ref.dead ? '<p class="warn">Destruida. Repárala o retira los restos.</p>' : hpRow(ref.hp, ref.maxHp)}
          ${ref.type === 'wall' ? '' : this.deltaHtml(st, ref.lvl < max ? nx : null, this.turretRows())}${PZ.helpHtml(this, ref)}
          <p class="dv-meta">Energía ${M.structPower(ref.type, s, ref.fu)} · ${fmt(ref.dmg || 0)} de daño y ${fmt(ref.kills || 0)} bajas desde que la pusiste${ref.wdmg ? ` · ${fmt(ref.wdmg)} en la última oleada` : ''}.</p>
          <div class="dv-actions col">${up}${this.jumpButtons(ref, btn)}${PZ.fuseHtml(this, ref, btn, cost)}${MANNED[ref.type] && this.phase === 'wave' && this.gunner.can(ref) ? btn('man', 'Manejar (Intro)', '', true, 'primary') : ''}${ref.type === 'belt' && !ref.dead ? btn('turn', 'Girar', '', true) : ''}${repairBtn}${!ref.dead ? btn('move', 'Mover', cost(M.moveCost(ref.type, ref.lvl, this.save, ref.fu)), s.scrap >= M.moveCost(ref.type, ref.lvl, this.save, ref.fu)) : ''}
          ${!this.mission && M.masterSlots(s) && M.MASTER.types.includes(ref.type) ? btn('star', ref.star ? 'Deja de ser tu obra maestra' : `Hacerla tu obra maestra · ${this.structures.filter(x => x.star).length} de ${M.masterSlots(s)}`, ref.star ? '' : 'daño ×3, +2 de alcance', true, ref.star ? '' : 'primary') : ''}
          ${(l => btn('dup', `Duplicar (nivel ${l})`, cost(M.buyCost(ref.type, l, ref.fu), 0, M.structPower(ref.type, s, ref.fu)), s.scrap >= M.buyCost(ref.type, l, ref.fu) && (!d.power || M.structPower(ref.type, s, ref.fu) <= this.powerFree())))(Math.min(ref.lvl, max))}
          ${btn('sell', ref.dead ? 'Retirar los restos' : 'Vender', value ? `+${cost(value)}` : '', true, 'danger')}</div>
          <p class="dv-meta">Invertido: ${fmt(inv)}. Al venderla entera recuperas todo; si está dañada, la parte que le queda. Moverla cuesta el 8 % de lo invertido.</p>`;
      } else if (kind === 'lamp' || kind === 'mine') {
        const d = M.STRUCTURES[kind];
        el.innerHTML = head(d.name, kind === 'lamp' ? 'FOCO' : 'MINA') + `<p>${esc(d.text)}</p><div class="dv-actions col">${btn('dup', 'Duplicar', cost(d.cost), s.scrap >= d.cost)}${btn('sell', 'Quitar', `+${cost(d.cost)}`, true, 'danger')}</div>`;
      } else if (kind === 'robot') {
        const d = M.ROBOTS[ref.type], st = this.robotStatsOf(ref), max = this.robotMax(), uc = M.robotUpgradeCost(ref.type, ref.lvl);
        const nx = ref.lvl < max ? M.robotStats(ref.type, s.research, s, ref.lvl + 1, ref.spec) : null, specs = M.ROBOT_SPECS[ref.type], fighter = ref.type !== 'mechanic' && ref.type !== 'aegis';
        const modeText = ref.mode === 'follow' ? 'TE SIGUE' : ref.mode === 'patrol' ? `DEFIENDE ${this.zoneName(ref.zone).toUpperCase()}` : 'VIGILANDO';
        const zones = ref.type !== 'aegis' ? [...new Set([...this.floor.values()].map(t => t.area))].filter(a => M.AREAS[a] && this.zoneTiles(a).length) : [];
        const hot = new Set([...this.hatches.values()].filter(h => h.warn).map(h => h.def.area));
        el.innerHTML = head(esc(ref.name || `${d.name}${ref.spec ? ` ${specs[ref.spec].name.toLowerCase()}` : ''}`), `${ref.name ? `${d.name.toUpperCase()}${ref.spec ? ` ${specs[ref.spec].name.toUpperCase()}` : ''} · ` : ''}NIVEL ${ref.lvl} DE ${max} · ${modeText}`) + `<p>${esc(d.text)}</p>${hpRow(ref.hp, ref.maxHp)}
          ${this.deltaHtml(st, nx, this.robotRows())}
          <p class="dv-meta">${(() => { const k = M.robotRank(ref.age), nx = M.RANK_AT[k]; return `<b class="dv-rank-st">${k ? '★'.repeat(k) : '☆'}</b> ${M.RANK_NAMES[k]} · ${ref.age || 0} oleada${ref.age === 1 ? '' : 's'} con vida${k ? ` · +${Math.round(k * M.RANK_K * 100)} % daño y vida` : ''}${nx ? ` · siguiente estrella a las ${nx}` : ''}`; })()}</p>
          <p class="dv-meta">${ref.type === 'mechanic' ? `${fmt(ref.repaired || 0)} de vida reparada en total.` : `${fmt(ref.dmg || 0)} de daño y ${fmt(ref.kills || 0)} bajas en total${ref.wdmg ? ` · ${fmt(ref.wdmg)} en la última oleada` : ''}.`}</p>
          <div class="dv-rename"><input data-rname maxlength="18" placeholder="Ponle nombre" value="${esc(ref.name || '')}"><button type="button" class="dv-btn small" data-act="rname">Renombrar</button></div>
          <div class="dv-actions col">${ref.lvl < max ? btn('rup', `Mejorar a nivel ${ref.lvl + 1}`, cost(uc), s.scrap >= uc, 'primary') + this.robotJumpButtons(ref, btn) : `<p class="dv-meta">Nivel máximo con este taller. Cada nivel del taller deja subir 2 más.</p>`}</div>
          ${specs && !ref.spec ? `<h4>Especialidad ${ref.lvl < M.ROBOT_SPEC_LEVEL ? `(desde el nivel ${M.ROBOT_SPEC_LEVEL})` : ''}</h4>${Object.entries(specs).map(([id, x]) => `<div class="dv-item ${ref.lvl < M.ROBOT_SPEC_LEVEL ? 'locked' : ''}"><div><b>${esc(x.name)}</b><p>${esc(x.text)}</p></div><button type="button" class="dv-btn small" data-act="rspec" data-arg="${id}" ${ref.lvl >= M.ROBOT_SPEC_LEVEL && s.scrap >= M.robotSpecCost(ref.type) ? '' : 'disabled'}>${cost(M.robotSpecCost(ref.type))}</button></div>`).join('')}` : ''}
          <h4>Órdenes</h4><div class="dv-actions">${btn('follow', 'Seguirme', '', ref.mode !== 'follow')}${btn('guard', 'Quieto aquí', '', ref.mode !== 'guard')}</div>
          ${zones.length ? `<div class="dv-zones">${zones.map(z => `<button type="button" class="dv-zone ${ref.mode === 'patrol' && ref.zone === z ? 'on' : ''} ${hot.has(z) ? 'hot' : ''}" data-act="patrol" data-arg="${z}">${esc(this.zoneName(z))}</button>`).join('')}</div>` : ''}
          <div class="dv-actions col">${repairBtn}${this.mission ? '' : (l => btn('dup', `Duplicar (nivel ${l}${ref.spec && l >= M.ROBOT_SPEC_LEVEL ? `, ${specs[ref.spec].name.toLowerCase()}` : ''})`, cost(M.robotInvested(ref.type, l, l >= M.ROBOT_SPEC_LEVEL ? ref.spec : null), 0, d.power), s.scrap >= M.robotInvested(ref.type, l, l >= M.ROBOT_SPEC_LEVEL ? ref.spec : null) && d.power <= this.powerFree() && this.robots.length < M.robotCap(s) && this.machineOk('taller')))(Math.min(ref.lvl, max))}${btn('dismantle', 'Desmontar', `+${cost(Math.floor(M.robotInvested(ref.type, ref.lvl, ref.spec) * ref.hp / ref.maxHp))}`, true, 'danger')}</div>
          ${s.wave + 1 >= M.ROBOT_NO_REPAIR_WAVE && !s.research.reconstruccion ? '<p class="warn">Desde la oleada 30 solo los mecánicos reparan robots (también entre ellos); tú ya no puedes pagar su reparación. Si caen, no vuelven… salvo que investigues Autorreparación (se curan solos) y Reconstrucción (el taller los levanta al acabar la oleada).</p>' : `<p class="dv-meta">Desde la oleada ${M.ROBOT_NO_REPAIR_WAVE} solo los mecánicos podrán reparar robots.</p>`}<p class="dv-meta">${fighter ? `Elige una zona y se queda en ella: ataca primero a lo que entra ahí y, si está tranquila, ayuda en otras. Las zonas en rojo son por donde entra la próxima oleada. ${this.touch ? 'También puedes mantener pulsado el suelo donde quieras que se quede' : 'También vale el clic derecho en el suelo donde quieras que se quede'}.` : ref.type === 'mechanic' ? `Si te sigue, repara lo que hay a tu alrededor; si patrulla una zona o vigila un sitio, solo lo de allí, de lo más cercano a lo más lejano.${ref.lvl < 3 ? ' Desde el nivel 3 levanta también torretas destruidas, compuertas rotas y agujeros.' : ''}` : ''}</p>`;
      } else if (kind === 'machine' && M.FACILITIES[ref.id]) {
        el.innerHTML = head(M.machineName(ref.id), 'INSTALACIÓN') + this.facilityInfo(ref) + `${hpRow(ref.hp, ref.maxHp)}${ref.dead ? '<p class="warn">Averiada: no funciona hasta que la repares.</p>' : ''}<div class="dv-actions col">${repairBtn}</div>`;
      } else if (kind === 'machine') {
        const mod = M.MODULES[ref.id], lvl = M.moduleLevel(s, ref.id), c = M.moduleCost(ref.id, lvl);
        el.innerHTML = head(mod.name, `MÓDULO · NIVEL ${lvl}`) + `<p>${esc(mod.text)}</p><p class="dv-meta">${esc(this.moduleLine(ref.id, lvl))}</p>${hpRow(ref.hp, ref.maxHp)}${ref.dead ? '<p class="warn">Averiado: no funciona hasta que lo repares.</p>' : ''}
          <div class="dv-actions col">${lvl < M.MODULE_MAX ? btn('modup', `Mejorar a nivel ${lvl + 1}`, cost(c.scrap, c.shards), s.scrap >= c.scrap && s.shards >= c.shards, 'primary', ref.id) : ''}${repairBtn}
          ${ref.id === 'taller' || ref.id === 'lab' ? btn('panel', 'Abrir', '', true, '', ref.id) : ''}</div>`;
      } else if (kind === 'reactor') {
        const c = M.reactorCost(s.reactor);
        el.innerHTML = head('Reactor', `NIVEL ${s.reactor}`) + `<p>El corazón de la estación. Si cae, pierdes la oleada. Cada nivel da +5 de energía y +30 % de vida.</p><p class="dv-meta">${(g => g ? `Cañón integrado: ${fmt(g.dmg)} de daño, ${g.rate.toFixed(1)} disparos/s. Sube con el reactor.` : `Desde el nivel ${M.REACTOR_GUN_LEVEL} lleva un cañón integrado.`)(M.moduleGun(s, 'reactor'))}</p>${hpRow(this.coreHp, this.coreMax)}
          <dl><dt>Energía</dt><dd>${this.powerUsed()} / ${M.powerCap(s)}</dd></dl>
          <div class="dv-actions col">${s.reactor < M.REACTOR_MAX ? btn('reactor', `Mejorar a nivel ${s.reactor + 1}`, cost(c.scrap, c.shards), s.scrap >= c.scrap && s.shards >= c.shards, 'primary') : ''}${repairBtn}</div>`;
      } else if (kind === 'hatch') {
        const uc = M.hatchUpgradeCost(ref.lvl);
        el.innerHTML = head(ref.def.name, `COMPUERTA · NIVEL ${ref.lvl}`) + `<p>Los Vítreos tienen que romperla para entrar (menos las medusas, los acechadores y el Heraldo, que la atraviesan). Mientras aguanta, se amontonan fuera al alcance de tus torretas.</p>
          ${ref.broken ? '<p class="warn">Rota: entran sin parar hasta que la arregles.</p>' : hpRow(ref.hp, ref.maxHp)}
          <div class="dv-actions col">${ref.lvl < M.hatchMax(s) ? btn('hatchup', `Reforzar a nivel ${ref.lvl + 1}`, cost(uc), s.scrap >= uc, 'primary') : ''}${repairBtn}</div>`;
      } else if (kind === 'rubble') {
        el.innerHTML = head('Escombros', `METEORITO · ${esc(this.zoneName(ref.id).toUpperCase())}`) + `<p>Un meteorito ha cortado este pasillo. Ni tú ni tus robots podéis pasar hasta que lo despejes; los Vítreos sí trepan por encima, despacio.</p><p class="dv-meta">Mientras tanto, unos portales (desde la oleada 30) os dejan cruzar. Los mecánicos de nivel 3 también lo despejan.</p><div class="dv-actions col">${repairBtn}</div>`;
      } else if (kind === 'floor') {
        el.innerHTML = head('Suelo devorado', `${this.eaten.size} CASILLAS`) + `<p>Se lo comió el Tragamundos. Ni tú ni tus robots podéis pasar y no se puede construir; los Vítreos trepan por las vigas.</p><p class="dv-meta">Al reponerlo vuelven a estar disponibles los restos de lo que había encima, para que los repares.</p><div class="dv-actions col">${repairBtn}</div>`;
      } else if (kind === 'hole') {
        el.innerHTML = head('Agujero en el casco', 'PERFORADO') + `<p>Lo abrió un perforador. Por aquí pueden entrar más Vítreos hasta que lo soldes.</p><div class="dv-actions col">${repairBtn}</div>`;
      }
    } else if (name === 'god' && this.god) {
      el.innerHTML = head('God mode', 'SOLO CESARVAPOR') + this.godHtml();
    } else if (name === 'ranking') {
      el.innerHTML = head('Ranking', 'TODOS LOS JUGADORES') + '<p class="dv-meta">Cargando…</p>';
      this.rankingHtml().then(html => { if (this.panel === 'ranking') { el.innerHTML = head('Ranking', 'TODOS LOS JUGADORES') + html; } });
    } else if (name === 'fragatas') {
      el.innerHTML = head('Hangar de asalto', 'FRAGATAS CONTRA OTROS JUGADORES') + this.frigateHtml();
    } else if (name === 'mando') {
      el.innerHTML = head('Puesto de mando', `${this.structures.length} TORRETAS · ${this.robots.length} ROBOTS`) + this.mandoHtml();
    } else if (name === 'dozer' && isFix(this.dozer)) {
      const all = this.allRepairs(), part = f => all.filter(f), sum = l => l.reduce((t, x) => t + x.cost, 0);
      const T = part(x => x.kind === 'structure' && x.ref.type !== 'wall'), Wl = part(x => x.kind === 'structure' && x.ref.type === 'wall'), H = part(x => x.kind === 'hatch');
      const opt = (m, label, l) => `<button type="button" class="dv-btn ${this.dozer === m ? 'primary' : ''}" data-act="dozer" data-arg="${m}">${label}<small>${l.length ? `${l.length} · ${fmt(sum(l))}` : 'nada dañado'}</small></button>`;
      el.innerHTML = head('Reparar', 'REPARACIÓN EN MASA') + `<p>${this.touch ? 'Toca o arrastra' : 'Mantén pulsado y arrastra'} por encima de lo dañado o destruido: se repara al pasar y pagas lo que cueste (verde = se puede reparar).</p>
        <div class="dv-actions dv-dozeropts">${opt('fix-all', 'Todo', [...T, ...Wl, ...H])}${opt('fix-turrets', 'Solo torretas', T)}${opt('fix-walls', 'Solo barricadas', Wl)}</div>
        <div class="dv-actions">${btn('repairall', `Reparar todo de una vez (también reactor, máquinas y robots)`, cost(sum(all)), all.length > 0 && s.scrap > 0, 'primary')}${btn('dozer', 'Salir del modo (Esc o clic derecho)', '', true, '', 'off')}</div>
        ${all.length ? `<p class="dv-meta">En qué se va: ${esc(this.repairNote(all))}. Cuesta más cuanto más nivel tiene lo roto; una sola pieza nunca pasa del ${Math.round(M.REPAIR_CAP * 100)} % de lo que ganas en una oleada.</p>` : ''}
        <p class="dv-meta">B entra y sale del modo. Si no te llega para todo, «Reparar todo» empieza por lo destruido y lo más dañado.</p>`;
    } else if (name === 'dozer') {
      const W = this.structures.filter(x => x.type === 'wall' && !x.garrison), opt = (m, label, note) => `<button type="button" class="dv-btn ${this.dozer === m ? 'primary' : ''}" data-act="dozer" data-arg="${m}">${label}<small>${note}</small></button>`;
      el.innerHTML = head('Demoler', 'DEMOLICIÓN EN MASA') + `<p>${this.touch ? 'Toca o arrastra' : 'Mantén pulsado y arrastra'} por encima de lo que quieras quitar: se desmonta al pasar y te devuelve lo invertido (menos lo que esté roto).</p>
        <div class="dv-actions dv-dozeropts">${opt('walls', 'Solo barricadas', `${W.length} puestas`)}${opt('small', 'Barricadas, focos y minas', `${W.length + this.lamps.length + this.mines.length} en total`)}${opt('all', 'Todo lo construido', 'torretas incluidas')}</div>
        <div class="dv-actions">${btn('dozer', 'Salir del modo (Esc o clic derecho)', '', true, '', 'off')}</div>
        <p class="dv-meta">Los módulos, las máquinas y la defensa de las misiones nunca se tocan. Supr (o Retroceso) entra y sale del modo; B cambia a reparar.</p>`;
    } else if (name === 'build' && this.tool && this.levelable(this.tool)) {
      const t = this.tool, d = M.STRUCTURES[t], lvl = this.toolLevel(), max = this.maxLvl(), c = M.buyCost(t, lvl), st = M.structureStats(t, lvl, s.research, s);
      el.innerHTML = head(d.name, 'CONSTRUIR') + `<p>${esc(d.text)}</p>
        <div class="dv-lvlpick"><button type="button" class="dv-btn small" data-act="blvl" data-arg="${lvl - 1}" ${lvl > 1 ? '' : 'disabled'}>−</button><b>Nivel ${lvl}</b><button type="button" class="dv-btn small" data-act="blvl" data-arg="${lvl + 1}" ${lvl < max ? '' : 'disabled'}>+</button></div>
        <div class="dv-actions">${(b => (b > 1 && b !== lvl ? btn('blvl', `Como tu mejor ${d.name.toLowerCase()} (nivel ${b})`, cost(M.buyCost(t, b)), true, '', String(b)) : ''))(Math.min(max, Math.max(0, ...this.structures.filter(x => x.type === t && !x.dead).map(x => x.lvl))))}${btn('blvl', 'Nivel 1', '', lvl !== 1, '', '1')}${btn('blvl', 'El mejor que pueda pagar', '', true, 'primary', 'best')}</div>
        <dl><dt>Precio</dt><dd class="${s.scrap < c ? 'warn' : ''}">${fmt(c)}</dd>${st.dmg ? `<dt>Daño</dt><dd>${fmt(st.dmg)}</dd><dt>Alcance</dt><dd>${st.range.toFixed(1)}</dd><dt>Disparos/s</dt><dd>${st.rate.toFixed(1)}</dd>` : ''}<dt>Energía</dt><dd>${M.structPower(t, s)}</dd></dl>
        <p class="dv-meta">Comprarla a un nivel alto cuesta lo mismo que construirla y mejorarla, pero te ahorras las esperas. Tope ahora: nivel ${max}. ${this.touch ? 'Toca el suelo para colocarla; arrastra para poner varias en fila.' : 'Clic en el suelo para colocarla; mantén y arrastra para poner varias en fila. Rueda + Ctrl o [ ] cambian el nivel.'}</p>`;
    } else if (name === 'taller') {
      const ok = this.machineOk('taller'), cap = M.robotCap(s);
      el.innerHTML = head('Robots', `${this.robots.length}/${cap} · ENERGÍA LIBRE ${this.powerFree()}`) + (M.moduleLevel(s, 'taller') ? `<p>${this.touch ? 'Toca' : 'Haz clic en'} un robot para mejorarlo, especializarlo o mandarlo a defender una zona.</p>` : `<p>Acopla el taller (tras la oleada ${M.MODULES.taller.unlock}) para fabricar robots.</p>`) +
        `<p class="dv-meta">${esc(this.moduleLine('taller', M.moduleLevel(s, 'taller')))}</p>` +
        Object.entries(M.ROBOTS).filter(([, d]) => { const r = d.research && M.RESEARCH[d.research]; return !r || s.research[d.research] || (r.wave || 0) <= M.horizon(s.wave + 1); }).map(([t, d]) => { const r = d.research && M.RESEARCH[d.research], lock = r && !s.research[d.research], soon = lock && r.wave && s.wave + 1 < r.wave;
          return `<div class="dv-item ${lock ? 'locked' : ''}"><div><b>${esc(d.name)}</b><p>${esc(d.text)}</p><small>${this.robots.filter(x => x.type === t).length} en servicio · ${d.power} de energía${M.ROBOT_SPECS[t] ? ' · se especializa en el nivel 5' : ''}</small></div>
          <div class="dv-buylvls">${soon || lock ? `<button type="button" class="dv-btn small" disabled>${soon ? `Oleada ${r.wave}` : 'Investigar'}</button>` : this.robotBuyLevels(t).map(l => { const c = M.robotInvested(t, l); return `<button type="button" class="dv-btn small ${l > 1 ? 'primary' : ''}" data-act="robotlvl" data-arg="${t}:${l}" ${!ok || s.scrap < c || this.robots.length >= cap || d.power > this.powerFree() ? 'disabled' : ''}>Nv ${l} · ${cost(c)}</button>`; }).join('')}</div></div>`; }).join('') +
        (this.fallen?.length ? `<div class="dv-actions">${btn('rebuy', `Reponer ${this.fallen.length} robot${this.fallen.length > 1 ? 's' : ''} caído${this.fallen.length > 1 ? 's' : ''} (mismo nivel y nombre)`, cost(this.fallenCost()), ok && s.scrap >= this.fallenCost() && this.robots.length < cap, 'primary')}</div>` : '') +
        (this.robots.length ? `<div class="dv-actions">${btn('spread', 'Repartir por las salas grandes (H)', '', true, 'primary')}${btn('allfollow', 'Todos: seguidme (G)', '', true)}${btn('allguard', 'Todos: quietos', '', true)}</div>
          <h4>En servicio</h4>${this.robots.map((r, i) => `<div class="dv-item"><div><b>${esc(M.ROBOTS[r.type].name)} · nivel ${r.lvl}${r.spec ? ` · ${esc(M.ROBOT_SPECS[r.type][r.spec].name)}` : ''}</b><small>${r.mode === 'follow' ? 'Te sigue' : r.mode === 'patrol' ? `Defiende ${esc(this.zoneName(r.zone))}` : 'Quieto'}</small></div><button type="button" class="dv-btn small" data-act="pickrobot" data-arg="${i}">Abrir</button></div>`).join('')}` : '');
    } else if (name === 'lab') {
      const ok = this.machineOk('lab'), lab = M.moduleLevel(s, 'lab'), n = s.wave + 1, filter = this.labCat || 'all';
      const hz = M.horizon(n), need = id => M.researchLab(id), shut = ([id, r]) => Number(need(id) > lab || (r.wave || 0) > n);
      const visible = Object.entries(M.RESEARCH).filter(([id, r]) => s.research[id] || ((r.wave || 0) <= hz && need(id) <= lab + 2));
      const rows = visible.filter(([id]) => filter === 'all' || labUi(id).cat === filter)
        .sort((a, b) => (shut(a) - shut(b)) || (a[1].wave || 0) - (b[1].wave || 0) || need(a[0]) - need(b[0]));
      const hidden = Object.keys(M.RESEARCH).length - visible.length, cats = [...new Set(visible.map(([id]) => labUi(id).cat))];
      el.innerHTML = head('Laboratorio', `NIVEL ${lab} · ${fmt(s.shards)} ESQUIRLAS`) + (lab ? `<p class="dv-meta">${esc(this.moduleLine('lab', lab))}</p>` : `<p>Acopla el laboratorio (tras la oleada ${M.MODULES.lab.unlock}) para investigar.</p>`) +
        `<div class="dv-tabs wrap">${[['all', 'Todo', icon('flask', '#9fb4ff')], ...LAB_CATS.filter(([c]) => cats.includes(c))].map(([c, label, icon]) => `<button type="button" class="dv-zone ${filter === c ? 'on' : ''}" data-act="labcat" data-arg="${c}">${icon} ${label}</button>`).join('')}</div>` +
        `<div class="dv-labgrid">${rows.map(([id, r]) => {
          const ui = labUi(id), cat = LAB_CATS.find(c => c[0] === ui.cat), lvl = s.research[id] || 0, cap = M.researchCap(id, lab, n), done = lvl >= r.max, c = M.researchCost(id, lvl), soon = r.wave && n < r.wave, labLock = !soon && need(id) > lab;
          const top = r.max === 1 ? null : Math.min(r.max, cap || 0), unlock = r.max === 1;
          const now = unlock ? '' : lvl ? ui.fx(lvl) : '—', next = unlock || done ? '' : ui.fx(lvl + 1);
          const state = done ? (unlock ? '<span class="dv-ok">Desbloqueado</span>' : '<span class="dv-ok">Máximo</span>') : soon ? `<span class="dv-lock">Oleada ${r.wave}</span>` : labLock ? `<span class="dv-lock">Lab. ${need(id)}</span>`
            : `<button type="button" class="dv-btn small ${ok && s.shards >= c && lvl < cap ? 'primary' : ''}" data-act="research" data-arg="${id}" ${!ok || s.shards < c || lvl >= cap ? 'disabled' : ''}>${cost(0, c)}</button>`;
          return `<div class="dv-rcard ${done ? 'done' : ''} ${soon || labLock ? 'locked' : ''}" style="--cat:${cat[3]}" title="${esc(r.text)}">
            <div class="rico">${ui.icon}</div><div class="body"><div class="top"><b>${esc(r.name)}</b><span class="pill">${esc(ui.what)}</span></div>
            ${unlock ? '' : `<div class="val">${now}${next ? ` <small>→ ${next}</small>` : ''}</div>`}
            ${top !== null ? `<div class="lv"><i style="width:${top ? Math.min(100, (lvl / top) * 100) : 0}%"></i><span>Nivel ${lvl}${top ? ` / ${top}` : ''}</span></div>` : ''}
            ${soon ? `<small>Desde la oleada ${r.wave}${need(id) > lab ? ` · laboratorio ${need(id)}` : ''}</small>` : labLock ? `<small>Necesita el laboratorio a nivel ${need(id)}</small>` : !done && lvl >= cap && lab ? '<small>Tope: sube el laboratorio (+6) o espera (+1 cada 4 oleadas)</small>' : ''}</div>
            <div class="act">${state}</div></div>`;
        }).join('')}</div>` + (hidden ? `<p class="dv-meta">Hay ${hidden} investigaciones más que irán apareciendo según avances.</p>` : '');
    } else if (name === 'station') {
      const rc = M.reactorCost(s.reactor);
      el.innerHTML = head('Estación', `ENERGÍA ${this.powerUsed()}/${M.powerCap(s)}`) +
        `<div class="dv-item"><div><b>Reactor · nivel ${s.reactor}</b><p>+5 de energía y +30 % de vida por nivel.</p></div>${s.reactor < M.REACTOR_MAX ? `<button type="button" class="dv-btn small primary" data-act="reactor" ${s.scrap >= rc.scrap && s.shards >= rc.shards ? '' : 'disabled'}>${cost(rc.scrap, rc.shards)}</button>` : '<span class="dv-ok">Máx.</span>'}</div>` + PZ.fuseAllHtml(this, btn) +
        M.AUTO_MODULES.filter(id => !s.modules[id] && M.MODULES[id].unlock - 60 <= s.wave).slice(0, 1).map(id => `<div class="dv-item locked"><div><b>Un pecio a la deriva: ${esc(M.MODULES[id].name)}</b><p>${esc(M.MODULES[id].text)}</p><small>Se acoplará solo al superar la oleada ${M.MODULES[id].unlock - 1}.</small></div></div>`).join('') +
        Object.entries(M.MODULES).filter(([id]) => M.moduleVisible(s, id)).map(([id, m]) => {
          const st = M.moduleState(s, id), lvl = M.moduleLevel(s, id), c = M.moduleCost(id, lvl);
          const action = st === 'available' ? `<button type="button" class="dv-btn small primary" data-act="dock" data-arg="${id}" ${s.scrap < M.dockCost(id, s) || this.phase !== 'build' ? 'disabled' : ''}>Acoplar · ${cost(M.dockCost(id, s))}</button>`
            : st === 'built' ? (lvl < M.MODULE_MAX ? `<button type="button" class="dv-btn small" data-act="modup" data-arg="${id}" ${s.scrap >= c.scrap && s.shards >= c.shards ? '' : 'disabled'}>Nivel ${lvl + 1} · ${cost(c.scrap, c.shards)}</button>` : '<span class="dv-ok">Máx.</span>') : '<span class="dv-lock">Bloqueado</span>';
          return `<div class="dv-item ${st}"><div><b>${esc(m.name)}${lvl ? ` · nivel ${lvl}` : ''}</b><p>${esc(m.text)}</p><small>${st === 'locked' ? `Tras la oleada ${m.unlock}` : esc(this.moduleLine(id, lvl))}</small></div>${action}</div>`;
        }).join('') + `<p class="dv-meta">${this.touch ? 'Toca' : 'Haz clic en'} compuertas, reactor, módulos y torretas para repararlos o mejorarlos. Con las oleadas el casco cede y se abren brechas nuevas.</p>`;
    } else if (name === 'radio') {
      const n = s.wave + 1, offer = this.missionOffer;
      el.innerHTML = head('Radio', `FAVOR DE LA FLOTA · ${fmt(s.favor)}`) + (n < 20 ? '<p>Nadie contesta todavía. La flota llegará hacia la oleada 20.</p>' : '<p>El favor se gana superando oleadas y ayudando a otras estaciones. Gástalo en pedir ayuda.</p>') +
        (this.mission ? `<h4>Misión en curso</h4><p>Defiendes ${esc(M.MISSIONS[this.mission.id].name)} (${esc(M.MISSION_KINDS[this.mission.plan?.kind || 'guarnicion'].name)}). Lo que construyas aquí se queda aquí; tu chatarra te espera en la Lázaro.</p>${this.phase === 'build' ? '<div class="dv-actions"><button type="button" class="dv-btn small danger" data-act="abandon">Volver a la Lázaro sin recompensa</button></div>' : ''}`
          : offer ? (pl => `<h4>Llamada de socorro</h4><div class="dv-item"><div><b>${esc(M.MISSIONS[offer.id].name)} · ${esc(M.MISSION_KINDS[pl.kind].name)}</b><p>${esc(M.MISSIONS[offer.id].text)} ${esc(M.MISSION_KINDS[pl.kind].text)}</p>
              ${this.missionWhy(pl, n)}<p>Ya montado: ${pl.garrison.map(gs => `${gs.count}× ${esc(M.STRUCTURES[gs.type].name.toLowerCase())}`).join(', ')} (nivel ${pl.lvl}). Presupuesto de la estación: ${fmt(pl.budget)} de chatarra.${pl.kind === 'aguante' ? ` Hay que aguantar ${pl.secs} s.` : ''}</p>
              <p><b>Cobras entre ${fmt(pl.min.scrap)} y ${fmt(pl.max.scrap)} de chatarra</b> ${pl.kind === 'aguante' ? 'según los segundos que aguantes: menos del 30 % no cobra, llegar al final paga el máximo.' : 'según cuánto quede de su reactor: intacto paga el máximo; si cae, nada.'}</p>
              <small>No arriesgas tu chatarra ni tu estación. Caduca si empiezas tu siguiente oleada.</small></div>
              <button type="button" class="dv-btn small primary" data-act="mission">Ir a ayudar</button></div>`)(M.missionPlan(offer.id, n, s)) : n >= 30 ? '<p class="dv-meta">Sin llamadas de socorro ahora. Suelen llegar cada pocas oleadas.</p>' : '') +
        `<div class="dv-item"><div><b>Misiones de rescate</b><p>Desde la oleada 30, cada 6 oleadas otra estación pide ayuda. Cada una es un minijuego: su defensa ya está montada y te dan un presupuesto suyo para reforzarla (tu chatarra se queda a salvo en la Lázaro y lo que construyas allí se queda allí). Tus robots vienen contigo y vuelven intactos. Tu partida no corre ningún riesgo, y ganas más o menos la chatarra de otra oleada entera, favor y escuadrones aliados más fuertes para siempre.</p><small>${(nx => nx ? `Próxima llamada: al superar la oleada ${nx}` : '')(Array.from({ length: 12 }, (_, i) => Math.max(30, Math.ceil(n / 6) * 6) + i * 6).find(w => M.missionFor(w)))}</small></div></div>` +
        '<h4>Pedir ayuda con favor</h4>' + Object.entries(M.CALLS).filter(([, c]) => c.from <= M.horizon(n)).map(([id, c]) => { const open = n >= c.from, k = M.callCost(id, s);
          return `<div class="dv-item ${open ? '' : 'locked'}"><div><b>${esc(c.name)}${c.key ? ` <kbd>${c.key}</kbd>` : ''}</b><p>${esc(c.text)}</p><small>${open ? `${M.callSpent(id, s) ? 'Ya pedida: otra al superar la oleada' : id === 'reinforce' || id === 'cruiser' ? `Te da para ${fmt(Math.floor(s.favor / k))}` : id === 'supplies' ? 'Una por oleada' : `Cuesta el doble cada vez en la misma oleada`} · ${c.wave ? 'durante una oleada' : 'cuando quieras'}` : `Desde la oleada ${c.from}`}</small></div>
            <button type="button" class="dv-btn small" data-act="call" data-arg="${id}" ${!open || M.callSpent(id, s) || s.favor < k || (c.wave && this.phase !== 'wave') ? 'disabled' : ''}>${k} favor</button></div>`; }).join('') +
        `<dl><dt>Misiones cumplidas</dt><dd>${s.radio.done}</dd><dt>Naves recibidas</dt><dd>${s.stats.ships}</dd><dt>Favor por oleada</dt><dd>${M.favorPerWave(Math.max(20, n), s)}</dd></dl>`;
    } else if (name === 'bestiario') {
      // The bestiary: every Vítreo you have met, big and in 3D, with what it does and how to stop it.
      const seen = Object.entries(M.ENEMIES).filter(([t, e]) => s.seen.includes(t) && !e.spRole && !e.frigate), total = Object.values(M.ENEMIES).filter(e => !e.spRole && !e.frigate).length;
      if (!seen.length) el.innerHTML = head('Bestiario', '0 DESCUBIERTOS') + '<p>Todavía no has visto a ningún Vítreo. Cada uno que aparezca se queda aquí.</p>';
      else {
        // What you have met but not read yet comes first, marked NUEVO. Picking one marks it read; each can go back to unread.
        const unread = M.unreadBeasts(s);
        const pick = seen.find(([k]) => k === this.bestPick) || seen.find(([k]) => k === unread[0]) || seen.filter(([, e]) => e.boss).sort((a, b) => b[1].from - a[1].from)[0] || seen[seen.length - 1], [t, e] = pick; this.bestPick = t;
        const wasNew = unread.includes(t), left = unread;
        const traits = M.enemyTraits(e), kind = e.solo ? 'Jefe solitario' : e.boss ? 'Jefe' : e.human ? 'Humano' : 'Vítreo';
        const order = seen.slice().sort((a, b) => (b[1].boss ? 1 : 0) - (a[1].boss ? 1 : 0) || (a[1].from || 0) - (b[1].from || 0));
        const chip = ([k, d]) => `<button type="button" class="dv-beast-chip ${k === t ? 'on' : ''} ${d.boss ? 'boss' : ''} ${left.includes(k) ? 'new' : ''}" data-act="bpick" data-arg="${k}" title="${esc(d.name)}${left.includes(k) ? ' · sin leer' : ''}">${thumb(`enemy:${k}`)}<b>${esc(d.name)}</b>${left.includes(k) ? '<em>sin leer</em>' : ''}</button>`;
        el.innerHTML = head('Bestiario', `${seen.length} DE ${total} DESCUBIERTOS${left.length ? ` · ${left.length} SIN LEER` : ''}`) +
          (left.length ? `<div class="dv-beast-unread"><b>${left.length === 1 ? '1 Vítreo nuevo sin leer' : `${left.length} Vítreos nuevos sin leer`}</b><span>Pulsa cada uno para leerlo (se marca como leído).</span><button type="button" class="dv-btn small" data-act="bread">Marcar todos como leídos</button><div class="dv-beast-grid">${order.filter(([k]) => left.includes(k)).map(chip).join('')}</div></div>` : '') + `
          <div class="dv-beast"><div class="dv-beast-view" data-portrait="panel" data-pv="enemy:${t}:spin"></div>
            <div class="dv-beast-info"><small>${wasNew ? '<b class="dv-newtag">NUEVO</b> · ' : ''}${kind}${e.from ? ` · desde la oleada ${e.from}` : ''}</small><h3>${esc(e.name)}</h3><p>${esc(e.text || '')}</p>
            ${traits.length ? `<ul class="dv-traits">${traits.map(x => `<li><b>${esc(x.label)}</b><span>${esc(x.tip)}</span></li>`).join('')}</ul>` : ''}
            <div class="dv-actions"><button type="button" class="dv-btn small" data-act="bmark" data-arg="${t}">${wasNew ? '✓ Marcar como leído' : '↺ Marcar como no leído'}</button></div></div></div>
          <div class="dv-beast-grid">${order.map(chip).join('')}</div>
          ${left.length ? '' : '<div class="dv-actions"><button type="button" class="dv-btn small" data-act="bunread">Marcar todos como no leídos</button></div>'}
          <p class="dv-meta">Quedan ${total - seen.length} por descubrir. Tecla I para abrirlo y cerrarlo.</p>`;
      }
    } else if (name === 'bitacora' && this.logViewNow() === 'glos') {
      this.renderGlossary(el, head);
    } else if (name === 'bitacora') {
      // The logbook: every card the game has shown (and everything that has arrived up to your wave), to read again.
      const all = this.logEntries(), readSet = new Set(s.logSeen || []), isNew = e => !readSet.has(e.id), cat = LOG_CATS.some(([k]) => k === this.logCat) ? this.logCat : 'all';
      const list = all.filter(e => cat === 'all' || (cat === 'new' ? isNew(e) : e.cat === cat)), fresh = all.filter(isNew).length;
      const byWave = []; for (const e of list.slice(0, 400)) { const g = byWave[byWave.length - 1]; if (g && g.wave === e.wave) g.items.push(e); else byWave.push({ wave: e.wave, items: [e] }); }
      const entry = e => {
        const foe = e.kind === 'enemy' || e.kind === 'boss';
        const extra = e.traits?.length ? `<ul class="dv-traits">${e.traits.map(t => `<li><b>${esc(t.label)}</b><span>${esc(t.tip)}</span></li>`).join('')}</ul>`
          : e.items ? `<ul class="dv-newsres pics">${e.items.map(r => `<li><i>${labUi(r.id).icon}</i><b>${esc(r.name)}${s.research[r.id] ? ` · nv ${s.research[r.id]}` : ''}</b><span>${esc(r.text)}</span></li>`).join('')}</ul>`
          : e.attacks?.length ? `<ul class="dv-traits">${e.attacks.map(a => `<li><b>${esc(a)}</b></li>`).join('')}</ul>` : '';
        const act = foe && s.seen.includes(e.type) && !e.id.startsWith('var:') ? `<button type="button" class="dv-btn small" data-act="bpick" data-arg="${e.type}">${icon('skull', '#ff6fd8')} En el bestiario</button>` : e.kind === 'research' ? `<button type="button" class="dv-btn small" data-act="panel" data-arg="lab">${icon('flask', '#6dff9c')} Laboratorio</button>` : '';
        const mark = `<button type="button" class="dv-btn small dv-logmark" data-act="logmark" data-arg="${esc(e.id)}">${isNew(e) ? '✓ Marcar como leída' : '↺ Marcar como no leída'}</button>`;
        // A picture for everything: the creature itself, the machine of a module, or the icon of what it is about.
        const mod = e.id.startsWith('module:') || e.id.startsWith('wreck:') ? e.id.split(':')[1] : null, [pic, color] = entryIcon(e), pict = (foe || e.kind === 'hito') && M.ENEMIES[e.type] ? thumb(`enemy:${e.type}`) : mod && M.MODULES[mod] ? thumb(`machine:${mod}`) : pieceOf(e.id) ? thumb(`turret:${pieceOf(e.id)}`) : icon(pic, color);
        return `<article class="dv-log k-${e.kind} ${isNew(e) ? 'new' : ''}"><div class="dv-log-head"><span class="dv-logpic" style="--c:${color}">${pict}</span><div><small>${e.cat === 'event' ? 'SUCESO' : LOG_LABEL[e.kind] || 'NOVEDAD'}${isNew(e) ? ' · <b>SIN LEER</b>' : ''}${e.beaten ? ' · VENCIDO' : ''}</small><h4>${esc(e.title)}</h4>${e.sub ? `<p class="dv-hsub">«${esc(e.sub)}»</p>` : ''}</div></div>${e.text ? `<p>${esc(e.text)}</p>` : ''}${extra}<div class="dv-actions">${act}${mark}</div></article>`;
      };
      el.innerHTML = head('Bitácora', `${all.length} ENTRADAS${fresh ? ` · ${fresh} SIN LEER` : ''}`) + this.logTabs(fresh) +
        `<p class="dv-meta">Todo lo que se ha ido anunciando: mecánicas, sucesos, enemigos, hitos, investigaciones, radio y la estación. Lo nuevo se añade solo cuando aparece; lo que está por venir lo ves en Hitos (P). Cada entrada se marca como leída o no leída con su botón.</p>
        <div class="dv-actions">${fresh ? '<button type="button" class="dv-btn small primary" data-act="logall">✓ Marcar todo como leído</button>' : ''}${fresh < all.length ? '<button type="button" class="dv-btn small" data-act="logall" data-arg="unread">↺ Marcar todo como no leído</button>' : ''}</div>` +
        `<div class="dv-logcats">${LOG_CATS.map(([k, label]) => { const c = k === 'all' ? all.length : k === 'new' ? fresh : all.filter(e => e.cat === k).length; return c || k === 'all' ? `<button type="button" class="${k === cat ? 'on' : ''}" data-act="logcat" data-arg="${k}">${label} <b>${c}</b></button>` : ''; }).join('')}</div>` +
        (byWave.length ? byWave.map(g => `<section class="dv-logwave"><h5>Oleada ${g.wave}</h5>${g.items.map(entry).join('')}</section>`).join('') : '<p>Aquí no hay nada todavía.</p>') +
        (list.length > 400 ? `<p class="dv-meta">Y ${list.length - 400} más: elige una categoría para verlas.</p>` : '');
    } else if (name === 'progreso') {
      const n = s.wave + 1, era = M.eraOf(n), marks = M.milestones();
      const held = M.relicCount(s), relics = M.RELICS.map((r, i) => ({ r, times: Math.floor(held / M.RELICS.length) + (i < held % M.RELICS.length ? 1 : 0) })).filter(x => x.times);
      const nextRelic = (Math.floor((s.best + 1) / 10) + 1) * 10;
      el.innerHTML = head('Hitos', `ERA: ${era.name.toUpperCase()}`) + `<p>${esc(era.text)}</p>` +
        `<h4>Reliquias · ${held}</h4><p class="dv-meta">Una nueva cada 10 oleadas de tu récord, para siempre. La siguiente al llegar a la oleada ${nextRelic}: ${esc(M.relicAt(nextRelic).name)}.</p>${relics.length ? `<div class="dv-relics">${relics.map(({ r, times }) => `<span title="${esc(r.text)}"><b>${esc(r.name)}${times > 1 ? ` ×${times}` : ''}</b><small>${esc(r.text.replace(/\d+ %/, m => `${Math.round(parseInt(m, 10) * times)} %`))}</small></span>`).join('')}</div>` : ''}` +
        marks.filter((w, i, all) => w >= n && (w <= M.horizon(n) || w === all.find(x => x >= n))).slice(0, 14).map(w => `<div class="dv-item"><div><b>Oleada ${w}</b><p>${esc(M.unlocksAt(w).join(' · '))}</p></div></div>`).join('') +
        (marks.filter(w => w < n).length ? `<h4>Ya conseguido</h4>${marks.filter(w => w < n).slice(-6).reverse().map(w => `<div class="dv-item done"><div><b>Oleada ${w}</b><p>${esc(M.unlocksAt(w).join(' · '))}</p></div></div>`).join('')}` : '') +
        `<p class="dv-meta">${n >= 250 ? 'Después de la oleada 1000, cada cien oleadas sube la corrupción y hay un logro nuevo. No tiene final.' : 'Lo que viene más adelante irá apareciendo aquí según avances.'}</p>`;
    } else if (name === 'equipo') {
      el.innerHTML = head('Equipo', 'TU RIFLE Y TUS HABILIDADES') + rifleHtml(this) + GE.gearHtml(this, { tier: marineTier(this.save), level: marineLevel(this.save), tiers: TIERS }); const at = this.gearPick && el.querySelector(`[data-arg="${this.gearPick}"]`); this.gearPick = null; if (at) requestAnimationFrame(() => at.closest('.dv-gear')?.scrollIntoView({ block: 'nearest' }));
    } else if (name === 'corral') {
      el.innerHTML = head('Corral', 'TUS VÍTREOS') + corralHtml(this);
    } else if (name === 'planeta') {
      el.innerHTML = head('Planeta', 'INCURSIONES Y MERCENARIAS') + GE.planetHtml(this);
    } else if (name === 'trofeos') {
      el.innerHTML = head('Trofeos y pactos', `${M.powerList(s).length} PODERES · ${Object.values(s.seals || {}).reduce((t, l) => t + l, 0)} SELLOS`) + HL.panelHtml(s, fmt, POWER_CLOCKS, { sure: this.pactSure });
    } else if (name === 'legado') {
      const mo = M.momentum(s);
      el.innerHTML = head('Legado', `${fmt(s.memory)} RECUERDOS`) + '<p>Los recuerdos se ganan al superar oleadas y no se pierden nunca. Cada nivel te hace más fuerte en todas tus partidas.</p>' +
        `<div class="dv-item ${mo.f ? '' : 'done'}"><div><b>Ímpetu del récord</b><p>Tu récord (oleada ${fmt(s.best)}) te empuja: por debajo de él, tus torretas, robots, marines y tu rifle pegan y aguantan mucho más, y ganas mucha más chatarra y esquirlas. Se apaga entre el 80 y el 95 % del récord.</p>
          <small>${mo.f ? `Ahora: daño ×${fmt(mo.dmg)} · vida ×${fmt(mo.hp)} · botín ×${fmt(mo.loot)}` : s.best >= 10 ? 'Ahora no: estás cerca de tu récord o por encima.' : 'Se activa cuando tu récord pasa de la oleada 10.'}</small></div></div>` +
        `<p class="dv-meta">El legado se aplica solo: sale de tu récord en partidas anteriores (${s.legacy ? `oleada ${fmt(s.legacy)}` : 'todavía ninguno'}). Cuanto más lejos llegaste, más te ayuda la próxima vez. Tu récord ahora es la oleada ${fmt(s.best)}: cuenta para la siguiente partida.</p>` +
        (s.legacy ? `<div class="dv-item"><div><b>Veteranía · ${M.veteranWaves(s)} oleadas</b><p>Los Vítreos y el botín de cada oleada son los de ${M.veteranWaves(s)} oleadas antes. Te lleva hasta tu récord (${s.legacy}); desde ahí se gasta, una cada dos oleadas nuevas.</p></div></div>` : '') +
        Object.entries(M.PERKS).filter(([id]) => id !== 'veterano').map(([id, p]) => { const lvl = s.perks[id] || 0;
          return `<div class="dv-item ${lvl ? '' : 'done'}"><div><b>${esc(p.name)}${p.max > 1 ? ` <em>nivel ${lvl}</em>` : lvl ? ' <em>activo</em>' : ''}</b><p>${esc(p.text)}</p></div></div>`; }).join('');
    } else if (name === 'logros') {
      const st = s.stats;
      el.innerHTML = head('Logros', `${Object.keys(s.achievements).length}/${M.ACHIEVEMENTS.length}`) + `<div class="dv-ach">${M.ACHIEVEMENTS.map(a => `<div class="${s.achievements[a.id] ? 'got' : ''}"><i></i><b>${esc(a.name)}</b><p>${esc(a.text)}</p></div>`).join('')}</div>
        ${Object.keys(s.achievements).filter(id => id.startsWith('infinito-')).map(id => `<div class="dv-item done"><div><b>${esc(M.achievementInfo(id).name)}</b><p>${esc(M.achievementInfo(id).text)}</p></div></div>`).join('')}
        <dl><dt>Récord</dt><dd>Oleada ${s.best}</dd><dt>Misiones</dt><dd>${s.stats.missions}</dd><dt>Nidos destruidos</dt><dd>${fmt(s.stats.nests)}</dd><dt>Vítreos eliminados</dt><dd>${fmt(st.kills)}</dd><dt>Élites</dt><dd>${fmt(st.elites)}</dd><dt>Jefes</dt><dd>${st.bosses}</dd><dt>Construcciones</dt><dd>${fmt(st.built)}</dd><dt>Reactores perdidos</dt><dd>${st.fails}</dd><dt>Partidas</dt><dd>${st.runs}</dd></dl>
        <h4>Bestiario</h4><div class="dv-actions">${btn('panel', `☠ Abrir el bestiario (${Object.keys(M.ENEMIES).filter(t => s.seen.includes(t)).length} Vítreos vistos, en 3D)`, '', true, 'primary', 'bestiario')}</div>`;
    }
    if (keepScroll) el.scrollTop = keepScroll;
    this.renderTools();
  }
  updateHud(force) {
    const s = this.save, p = this.player;
    const set = (el, v) => { if (el.textContent !== String(v)) el.textContent = v; };
    set(this.el.scrap, fmt(s.scrap)); set(this.el.shards, fmt(s.shards)); set(this.el.favor, fmt(s.favor));
    { const chip = this.el.favor.parentNode, off = s.wave + 1 < 20 && !s.favor; if (chip.hidden !== off) chip.hidden = off; }
    { const line = this.mission ? this.missionPayLine() : ''; if (this.el.pay.hidden === Boolean(line)) this.el.pay.hidden = !line; set(this.el.pay, line); }
    const used = this.powerUsed(), cap = M.powerCap(s); set(this.el.power, this.godFlag('power') ? `${used}/∞` : `${used}/${cap}`); this.el.power.classList.toggle('full', !this.godFlag('power') && used >= cap);
    set(this.el.wave, this.phase === 'wave' ? `OLEADA ${s.wave + 1}` : `OLEADA ${s.wave}`);
    set(this.el.best, `RÉCORD ${s.best}`);
    const left = this.phase === 'wave' ? this.enemies.length + (this.schedule.length - this.spawnIdx) : 0;
    const inWave=this.phase==='wave';
    const canClean=inWave && !this.touch && !this.raid;
    if (this.cleanButton.hidden===canClean) this.cleanButton.hidden=!canClean;
    if (!canClean && this.clean) this.combatView(false);
    if (this.waveTrack.hidden===inWave) this.waveTrack.hidden=!inWave;
    if (inWave) {
      const percent=Math.round(100*clamp(1-left/Math.max(1,this.schedule.length),0,1));
      if (this.trackPercent!==percent) {
        this.trackPercent=percent;
        this.waveTrack.firstElementChild.style.transform='scaleX('+percent/100+')';
      }
    }
    set(this.el.status, this.phase === 'wave' ? (this.mission?.plan?.kind === 'aguante' ? `Aguanta: ${Math.max(0, Math.ceil(this.mission.plan.secs - this.mission.t))} s` : `${left} Vítreos por eliminar`) : this.mission ? `Misión: refuerza con el presupuesto de la estación (${fmt(this.save.scrap)})` : M.freeSell(this.save) ? `Venta al 100 % y mover gratis: ${M.freeSellLeft(this.save) > 1 ? `${M.freeSellLeft(this.save)} oleadas más` : 'última oleada'}` : 'Preparación: construye, mejora y repara');
    if (!this.touch) {
      const life=Math.ceil(clamp(p.hp/this.playerMax(),0,1)*100);
      const power=Math.ceil(clamp(this.coreHp/this.coreMax,0,1)*100);
      if (life!==this.lastLife || power!==this.lastPower) {
        this.el.hp.closest('.dv-bar').dataset.level=life+'%';
        this.el.core.closest('.dv-bar').dataset.level=power+'%';
        this.lastLife=life;this.lastPower=power;
      }
    }
    this.el.hp.style.width = `${clamp(p.hp / this.playerMax(), 0, 1) * 100}%`;
    this.el.core.style.width = `${clamp(this.coreHp / this.coreMax, 0, 1) * 100}%`;
    { const o = this.oxygen ?? 1, show = this.phase === 'wave' && o < 1; if (this.el.oxyBar.hidden === show) this.el.oxyBar.hidden = !show; if (show) { this.el.oxy.style.width = `${o * 100}%`; this.el.oxyBar.classList.toggle('empty', o <= 0); } }
    const boss = this.enemies.find(e => e.spBoss) || this.enemies.find(e => e.def.boss && !e.decoy);
    this.el.boss.hidden = !boss; this.el.boss.classList.toggle('hito', Boolean(boss?.spBoss)); this.el.boss.classList.toggle('escort', Boolean(boss?.escort));
    if (boss?.spBoss) { const r = boss.sp; set(this.el.boss.querySelector('label'), `${r.sp.name.toUpperCase()} · ${['FASE 1', 'FASE 2', 'FASE FINAL'][r.phase]}${boss.shielded ? ' · INVULNERABLE: ROMPE LOS PILARES' : boss.guard ? ' · OJO CERRADO: CORTA LOS TENTÁCULOS' : boss.fly > 0 ? ' · EN EL AIRE' : boss.domeT > 0 ? ' · CÚPULA' : boss.under ? ' · BAJO TIERRA' : r.charging ? ' · CARGANDO CONTRA EL REACTOR: HAZLE DAÑO' : boss.drinking ? ' · BEBIENDO LUZ: HAZLE DAÑO' : boss.lid ? ' · TOTALIDAD: A LA LUZ' : boss.draining ? ' · DRENANDO EL REACTOR' : boss.vuln > 0 ? ' · ATURDIDO' : r.fury ? ' · FURIA FINAL' : ''}${r.note ? ` · ${r.note}` : ''}${boss.solo ? ` · VELOCIDAD ${Math.round((boss.speedNow ?? 1) * 100)} %` : ''}`); this.el.boss.querySelector('i').style.width = `${(boss.hp / boss.maxHp) * 100}%`; }
    else if (boss) { set(this.el.boss.querySelector('label'), `${boss.escort ? 'ESCOLTA · ' : ''}${M.bossTitle(boss.type, this.save.wave + 1).toUpperCase()}${boss.inv > 0 ? ' · INVULNERABLE' : boss.enraged ? ' · SEGUNDA FASE' : ''}`); this.el.boss.querySelector('i').style.width = `${(boss.hp / boss.maxHp) * 100}%`; }
    const sig = Object.values(M.STRUCTURES).map(d => (s.scrap >= d.cost ? 1 : 0)).join('');
    if (force || sig !== this.poorSig) { this.poorSig = sig; this.renderTools(); }
    // Keep the open panel's buttons in step with what you can afford (throttled, never mid-click).
    const ps = `${s.scrap}|${s.shards}|${s.favor}|${this.phase}`, now = performance.now();
    if (ps !== this.panelSig && ['select', 'build', 'lab', 'taller', 'station', 'radio', 'legado'].includes(this.panel) && !this.pointerDown && now - (this.panelAt || 0) > 700) { this.panelSig = ps; this.openPanel(this.panel); }
    this.el.down.hidden = !p.dead;
    if (p.dead) set(this.el.down, `Te han derribado · vuelves en ${Math.ceil(p.dead)}…`);
    this.updateAbilityCooldowns(); this.updatePows();
  }
  // The powers you carry, under the wave number: each fills up with its clock and lights up when it goes off.
  updatePows() {
    const now = performance.now(); if (now - (this.powsAt || 0) < 120) return; this.powsAt = now; const l = this.mission ? [] : this.pw.strip(), pact = !this.mission && this.save.pact && M.PACTS[this.save.pact.id], sig = l.map(x => x.id).join() + (this.save.pact?.id || '');
    if (sig !== this.powsSig) { this.powsSig = sig; this.el.pows.innerHTML = (pact ? `<span class="pact" style="--c:#${pact.color.toString(16).padStart(6, '0')}" title="Pacto: ${esc(pact.name)}. ${esc(pact.curse)} ${esc(pact.boon)}">${icon(pact.icon, `#${pact.color.toString(16).padStart(6, '0')}`)}</span>` : '') + l.map(x => `<span data-pow="${x.id}" class="${x.extra ? 'extra' : ''}" style="--c:${x.color}" title="${esc(x.def.name)}: ${esc(x.def.text)}">${icon(x.def.icon, x.color)}</span>`).join(''); this.powEls = new Map([...this.el.pows.querySelectorAll('[data-pow]')].map(el => [el.dataset.pow, el])); }
    for (const x of l) { const el = this.powEls?.get(x.id); if (!el) continue; el.style.setProperty('--k', x.k === null || this.phase !== 'wave' ? 1 : x.k.toFixed(2)); if (el.classList.contains('lit') !== x.lit) el.classList.toggle('lit', x.lit); }
  }
  toast(text) {
    const t = document.createElement('div'); t.className = 'dv-toast'; t.textContent = text; this.el.toasts.append(t);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4800);
  }
  banner(title, sub, kind = '') {
    this.el.banner.innerHTML = `<div class="dv-banner-in ${kind}"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
    clearTimeout(this.bannerTimer); this.bannerTimer = setTimeout(() => { this.el.banner.innerHTML = ''; }, 2800);
  }
  unlock(id) {
    if (this.save.achievements[id]) return;
    this.save.achievements[id] = Date.now();
    const a = M.achievementInfo(id); if (!a) return;
    // One achievement at a time, so a burst of them does not bury the screen.
    this.achQueue = this.achQueue || []; this.achQueue.push(a);
    if (this.achQueue.length === 1) this.showNextAchievement();
  }
  // A big gold card at the top of the screen, one achievement at a time.
  showNextAchievement() {
    const a = this.achQueue?.[0]; if (!a) return;
    const el = this.el.achpop, got = Object.keys(this.save.achievements).length;
    el.innerHTML = `<i>${icon('trophy', '#f2c14e')}</i><div><small>LOGRO DESBLOQUEADO · ${got}/${M.ACHIEVEMENTS.length}</small><b>${esc(a.name)}</b><span>${esc(a.text)}</span></div>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    this.sound.blip(784, 0.18, 0.05, 'triangle', 1); setTimeout(() => this.sound.blip(1175, 0.35, 0.05, 'triangle', 1.2), 140);
    clearTimeout(this.achTimer); this.achTimer = setTimeout(() => { el.classList.remove('on'); setTimeout(() => { this.achQueue.shift(); this.showNextAchievement(); }, 450); }, 3600);
  }
  checkAchievements() {
    const s = this.save, turrets = this.structures.filter(x => !x.dead && x.type !== 'wall').length, research = Object.values(s.research).reduce((t, l) => t + l, 0);
    for (const [n, id] of [[1, 'primer'], [100, 'cien'], [1000, 'mil'], [10000, 'diezmil'], [100000, 'cienmil']]) if (s.stats.kills >= n) this.unlock(id);
    if (s.stats.elites >= 100) this.unlock('elites');
    if (this.structures.filter(x => x.type === 'portal' && !x.dead).length >= 2) this.unlock('portales');
    if (s.stats.rubble >= 5) this.unlock('escombros'); if (s.stats.hunters >= 50) this.unlock('cazacazadores'); if (s.stats.sappers >= 50) this.unlock('desactivador'); if (s.stats.lancers >= 50) this.unlock('lanceros');
    if (this.robots.length >= 6) this.unlock('escuadron'); if (Object.values(s.perks || {}).reduce((t, l) => t + l, 0) >= 25) this.unlock('herencia'); if (s.stats.mass >= 1) this.unlock('almando');
    if (turrets >= 15) this.unlock('ingeniero'); if (turrets >= 30) this.unlock('fortaleza');
    if (this.structures.some(x => x.lvl >= 8)) this.unlock('maestro');
    if (this.robots.length >= 6) this.unlock('ejercito'); if (this.robots.length >= 12) this.unlock('legion');
    if (['taller', 'lab', 'refineria'].every(m => M.moduleLevel(s, m))) this.unlock('arquitecto');
    if (research >= 25) this.unlock('cientifico'); if (research >= 100) this.unlock('erudito');
    if (s.stats.lamps >= 20) this.unlock('iluminado'); if (s.stats.welded >= 10) this.unlock('soldador');
    const perks = Object.values(s.perks).reduce((t, l) => t + l, 0);
    if (perks >= 10) this.unlock('recuerdos'); if (perks >= 200) this.unlock('recuerdos2');
    if (s.stats.kills >= 1e6) this.unlock('millon'); if (s.stats.kills >= 1e7) this.unlock('diezmillones');
    if (s.stats.bosses >= 100) this.unlock('jefes100'); if (s.stats.bosses >= 1000) this.unlock('jefes1000'); if (s.stats.mirrors >= 100) this.unlock('espejos'); if (s.stats.devourers >= 100) this.unlock('devoradores');
    if (s.stats.elites >= 5000) this.unlock('elites2'); if (s.stats.nests >= 25) this.unlock('nidos');
    if (this.structures.some(x => x.lvl >= 50)) this.unlock('gran-maestro');
    if (research >= 1000) this.unlock('sabio');
    if (M.moduleLevel(s, 'radio')) this.unlock('antena');
  }

  // ---------------- Simulation ----------------
  frame(now) {
    requestAnimationFrame(this.frame);
    if (!this.active) { this.last = now; return; }
    // The strategy mode is on (orbital.js): the station sleeps under it.
    if (this.war) { const real = Math.min(0.25, (now - this.last) / 1000); this.last = now; this.sound.setMood?.(); this.war.frame(real); return; }
    const gap = (now - this.last) / 1000, nuc = this.nucleo;
    if (nuc.auto && nuc.target === 30 && gap < 0.03) return; // battery saver: every other frame of the screen
    if (!this.paused && (this.phase === 'wave' || this.phase === 'build')) nuc.frame(gap, this.workT || 0, this.phase === 'build'); else nuc.resetWindow(); this.fpsMeter(gap);
    const real = Math.min(0.05, gap), t0 = performance.now(); this.last = now;
    if (this.raid) { this.raid.frame(real); this.updatePings(real); this.renderer.shadowMap.needsUpdate = true; this.renderer.render(this.scene, this.camera); return; } // down on the planet: a world of its own (raid.js)
    // Slow motion for the big moments: everything in the world slows down, the HUD does not.
    if (this.slowT > 0) this.slowT -= real;
    const scale = this.slowT > 0 ? this.slowScale : 1, dt = real * scale;
    // Timers follow the game's speed during a wave (at x5 a «2 s later» is 2 s of game), never the slow motion.
    const tk = this.paused ? 0 : this.phase === 'wave' ? real * this.speed : real; // and they wait while paused
    for (const t of this.timers) { t.t -= tk; if (t.t <= 0) { t.done = true; t.fn(); } }
    this.timers = this.timers.filter(t => !t.done);
    this.updatePings(real);
    this.animT += dt;
    if (this.playing()) { const k = this.phase === 'wave' ? this.speed : 1, n = k > 5 ? Math.max(5, Math.ceil((dt * k) / 0.05)) : k; // x10: fewer, longer steps (never over 0.05 s), so it really goes faster. Up to x5, never fewer than k: with longer steps the same wave broke some 15 % less (measured), and speed must not change the difficulty
      for (let i = 0; i < n && this.playing(); i++) { this.midStep = i < n - 1; this.update((dt * k) / n); } this.midStep = false; }
    this.helmetDt = real;
    // A choice, a panel or being down take you out of first person; you go back in by yourself when that is over.
    if (this.helmet?.on) { if (!this.playing() || !this.el.overlay.hidden || this.panel || this.player.dead) this.helmet.exit(!this.paused && !this.panel); }
    else if (this.helmet?.resume && this.helmet.canEnter() && !this.panel && !this.choosing) this.helmet.toggle();
    this.visuals(dt, real);
    if (this.saveTimer > 0 && (this.saveTimer -= dt) <= 0) this.persist(true);
    const warped = this.warpBegin();
    this.drawFrame();
    if (warped) this.warpEnd(warped);
    this.workT = (performance.now() - t0) / 1000;
  }
  update(dt) {
    if ((this.tutT = (this.tutT || 0) - dt) <= 0) { this.tutT = 0.5; this.renderTutorial(); }
    if (this.phase === 'wave' && !this.mission) this.updateStationLife(dt);
    if (this.phase === 'build' && !this.paused && (this.nextCheckT = (this.nextCheckT || 0) - dt) <= 0) { this.nextCheckT = 1.5; const r = Math.round(this.allRepairs().reduce((t, x) => t + x.cost, 0)); if (r !== this.lastRepairSig) this.renderNext(); }
    this.healUsed = new Map(); // repairs per target this frame (share of its life): medbays and mechanics share one cap
    this.time += dt;
    // Regular autosave between waves (the server copy and this browser's backup), on top of the save after every wave and action.
    if (this.phase === 'build' && (this.autoT = (this.autoT || 0) + dt) > 45) { this.autoT = 0; this.persist(true); }
    if (this.fieldsDirty) this.computeFields();
    this.updatePlayer(dt);
    for (const id of Object.keys(this.cool)) this.cool[id] = this.godFlag('cool') ? 0 : Math.max(0, this.cool[id] - dt);
    if (this.godFlag('money')) { const s = this.save, B = 1e15; if (s.scrap < B) s.scrap = B; if (s.shards < B) s.shards = B; if (s.favor < 1e6) s.favor = 1e6; if (s.memory < 1e6) s.memory = 1e6; }
    if (this.phase === 'wave') {
      this.waveT += dt;
      while (!this.godFlag('nospawn') && this.spawnIdx < this.schedule.length && this.schedule[this.spawnIdx].t <= this.waveT && this.enemies.length < M.MAX_ALIVE) this.spawn(this.schedule[this.spawnIdx++]);
      if ((this.nextWhisper -= dt) <= 0) { this.nextWhisper = 50 + Math.random() * 70; this.whisper(M.WHISPERS.radio[Math.floor(Math.random() * M.WHISPERS.radio.length)]); }
    }
    this.shields = this.structures.filter(s => s.type === 'shield' && !s.dead && !s.build && s.off <= 0);
    this.boostMap();
    this.beacons = this.structures.filter(s => s.type === 'beacon');
    this.buildGrid();
    this.rules.tick(dt); this.updateEnemies(dt); if (this.chained) LE.chains(this);
    this.updateCoreSiege(dt);
    this.tickBurn(dt);
    this.updateStructures(dt); this.by = null;
    this.updateRobots(dt); this.by = null;
    this.marines.update(dt);
    this.mercs.tick(dt); this.tamer.tick(dt);
    this.late.tick(dt);
    this.mono.tick(dt);
    this.updateFleet(dt);
    this.updateFrigates(dt);
    this.updateFx(dt);
    this.hz.update(dt);
    if (!(this.stopT > 0 && this.spRun?.boss && FR.stopped(this, this.spRun.boss))) this.spRun?.update(dt);
    if (this.stopT > 0) this.stopT = Math.max(0, this.stopT - dt);
    FR.updateMecha(this, dt);
    this.pw.tick(dt); this.retos.tick(dt);
    this.sound.setBoss(Boolean(this.spRun?.boss && this.enemies.includes(this.spRun.boss)));
    this.updateBuiltInGuns(dt);
    this.updateFalling(dt);
    this.updateSupport(dt);
    this.updateBullets(dt); this.by = null;
    this.updateTraps(dt);
    this.updateEvents(dt);
    this.aimAtYou(dt);
    if (this.barrier > 0) { this.barrier = Math.max(0, this.barrier - dt); if (this.barrier <= 0) GE.barrierEnd(this, false); }
    if (this.phase === 'wave') this.waveStats.minCore = Math.min(this.waveStats.minCore, this.coreHp / this.coreMax);
    if (this.phase === 'wave' && this.bb && (this.bb.sampleT -= dt) <= 0) { this.bb.sampleT = 0.5; if (this.bb.curve.length < 600) this.bb.curve.push([this.waveT, Math.max(0, this.coreHp / this.coreMax), this.enemies.length]); this.bb.maxAlive = Math.max(this.bb.maxAlive, this.enemies.length); }
    // A boss's death plays out before the wave ends.
    if (this.phase === 'wave' && this.mission?.plan?.kind === 'aguante') {
      const ms = this.mission; ms.t += dt;
      if (this.spawnIdx >= this.schedule.length && this.enemies.length < M.MAX_ALIVE * 0.6) { ms.extra++; const more = M.waveSchedule(ms.n + Math.floor(ms.extra / 2), this.save).map(e => ({ ...e, t: e.t * 0.6 + this.waveT })); this.schedule.push(...more); }
      if (ms.t >= ms.plan.secs) { for (const e of [...this.enemies]) this.killEnemy(e, 'god'); this.missionComplete(); return; }
    }
    if (this.phase === 'wave' && this.spawnIdx >= this.schedule.length && this.enemies.length === 0 && !this.timers.length && !this.frigates.some(f => f.phase === 'approach') && !(this.spRun && !this.spRun.boss && !this.spRun.done)) { if (this.mission) this.missionComplete(); else this.waveCleared(); }
    if (this.phase === 'wave' && this.coreHp <= 0 && !this.pw.saveCore()) { if (this.mission) this.missionFailed(); else this.fail(); }
    if (!this.midStep) this.updateHud();
  }
  dash() {
    if (this.raid) { this.raid.dash(); return; }
    if (this.gunner.on) this.gunner.exit();
    const p = this.player; if (p.dead || p.dashCool > 0 || !this.playing()) return;
    const dir = this.moveDir(); if (dir.lengthSq() === 0) dir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    p.dashDir.copy(dir); p.dashT = PLAYER.dashTime; p.dashCool = this.godFlag('flash') ? 0.15 : PLAYER.dashCool;
    this.burst(p.pos.x, 0.3, p.pos.z, 0x55f0ff, 10, 2);
  }
  moveDir() {
    const k = this.keys;
    const d = new THREE.Vector3((k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0) + this.stick.x, 0, (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0) + this.stick.z);
    if (this.helmet?.on) this.helmet.move(d);
    if (d.lengthSq() > 1) d.normalize();
    if (d.lengthSq() > 0.01) this.lastMoveInput = performance.now();
    if (this.player.confused > 0) d.multiplyScalar(-1); // excommunicated: controls reversed
    return d;
  }
  // A grid of the Vítreos inside the station, rebuilt once a frame (cells of 2 tiles): pushing apart and bullet hits only look at
  // the cells round them. Big ones (radius over 0.9) are always checked too.
  buildGrid() {
    const g = this.egrid || (this.egrid = new Map()), used = this._cells ||= []; for (let i = 0; i < used.length; i++) used[i].length = 0; used.length = 0; const big = this.ebig || (this.ebig = []); big.length = 0; const n = this.gridN = (this.gridN || 0) + 1;
    for (const e of this.enemies) { e.gridN = n; e.rad = e.def.radius * (e.scale || 1); if (e.rad > 0.9) { big.push(e); continue; } const k = ((Math.floor(e.pos.x / 2) + 512) << 10) | (Math.floor(e.pos.z / 2) + 512); let c = g.get(k); if (!c) g.set(k, c = []); if (!c.length) used.push(c); c.push(e); }
  }
  // Those inside the station (or at its door) within r of a point, in a list of their own: whoever asks can hurt them while going through it.
  foesIn(x, z, r) {
    const pool = this._foes ||= Array.from({ length: 16 }, () => []), out = pool[this._foeN = ((this._foeN || 0) + 1) & 15]; out.length = 0; const g = this.egrid, r2 = r * r;
    const add = l => { for (let i = 0; i < l.length; i++) { const e = l[i], dx = e.pos.x - x, dz = e.pos.z - z; if (dx * dx + dz * dz < r2 && e.state !== 'approach' && e.hp > 0) out.push(e); } };
    if (!g || r > 7) { add(this.enemies); return out; }
    const x1 = Math.floor((x + r) / 2) + 512, z1 = Math.floor((z + r) / 2) + 512, z0 = Math.floor((z - r) / 2) + 512;
    for (let a = Math.floor((x - r) / 2) + 512; a <= x1; a++) for (let b = z0; b <= z1; b++) { const c = g.get((a << 10) | b); if (c?.length) add(c); }
    add(this.ebig); return out;
  }
  // The Vítreos a shot is touching.
  touched(b) {
    const out = this._hits ||= []; out.length = 0; const g = this.egrid, x = b.pos.x, z = b.pos.z, more = b.homing ? 0.35 : 0.15;
    const add = l => { for (let i = 0; i < l.length; i++) { const e = l[i], dx = e.pos.x - x, dz = e.pos.z - z, r = e.rad + more; if (dx * dx + dz * dz < r * r && e.state !== 'approach' && !(e.leapT > 0) && e.hp > 0) out.push(e); } };
    if (!g) return out;
    const x1 = Math.floor((x + 1.3) / 2) + 512, z1 = Math.floor((z + 1.3) / 2) + 512, z0 = Math.floor((z - 1.3) / 2) + 512;
    for (let a = Math.floor((x - 1.3) / 2) + 512; a <= x1; a++) for (let q = z0; q <= z1; q++) { const c = g.get((a << 10) | q); if (c?.length) add(c); }
    if (this.ebig.length) add(this.ebig); return out;
  }
  near(x, z, out = [], reach = 2) {
    out.length = 0; const g = this.egrid; if (!g) return this.enemies; const x1 = Math.floor((x + reach) / 2) + 512, z1 = Math.floor((z + reach) / 2) + 512, z0 = Math.floor((z - reach) / 2) + 512;
    for (let a = Math.floor((x - reach) / 2) + 512; a <= x1; a++) for (let b = z0; b <= z1; b++) { const c = g.get((a << 10) | b); if (c) for (let i = 0; i < c.length; i++) out.push(c[i]); }
    for (let i = 0; i < this.ebig.length; i++) out.push(this.ebig[i]);
    return out;
  }
  // Still in the fight (the list of the living is looked at once a step, not on every question).
  alive(e) { return Boolean(e) && e.hp > 0 && e.gridN === this.gridN; }
  targetable(e, from, range, sees = false) {
    if ((e.vis < 0.5 && !sees) || e.state === 'approach' || e.leapT > 0) return false;
    return dist2d(e.pos.x - from.x, e.pos.z - from.z) < (e.def.freakLighthouse ? range * 2 : range);
  }
  // Incendiary rounds: whoever is burning loses its damage over three seconds, in half-second bites.
  tickBurn(dt) {
    const b = this.burning; if (!b?.size) return;
    for (const e of b) { if (e.hp <= 0 || !this.enemies.includes(e) || !(e.burnT > 0)) { b.delete(e); continue; } e.burnT -= dt; e.burnAcc = (e.burnAcc || 0) + dt; if (Math.random() < dt * 6) this.burst(e.pos.x, 0.7, e.pos.z, 0xff7a3a, 1, 1.4); if (e.burnAcc >= 0.5) { this.hitEnemy(e, e.burnDps * e.burnAcc, 'player'); e.burnAcc = 0; } }
  }
  // The nearest of those at the reactor that this can shoot from here (turrets, module guns, you).
  coreIn(from, range) { const l = this.coreFoes; if (!l.length) return null; let best = null, bd = range; for (const e of l) { const d = dist2d(e.pos.x - from.x, e.pos.z - from.z); if (d < bd && this.targetable(e, from, range)) { bd = d; best = e; } } return best; }
  nearestOf(list, at) { let best = null, bd = Infinity; for (const e of list) { if (e.hp <= 0 || !this.targetable(e, at, 999)) continue; const d = dist2d(e.pos.x - at.x, e.pos.z - at.z); if (d < bd) { bd = d; best = e; } } return best; }
  // Every heal of the reactor passes through here: while Vítreos are at it, everything together heals at most CORE_HEAL_CAP a second.
  healCore(a) { if (this.spRun?.atCore > 0 || !(a > 0)) return 0; const h = Math.min(a, this.coreHealLeft, this.coreMax - this.coreHp); if (h <= 0) return 0; if (this.coreHealLeft !== Infinity) this.coreHealLeft -= h; this.coreHp += h; return h; }
  // The reactor under attack (M.CORE_HEAL_CAP explains why): who is at it, the warning, and its discharge on them.
  updateCoreSiege(dt) {
    const l = this.coreFoes, set = this.coreSet; l.length = 0; set.clear();
    if (this.phase === 'wave') for (const e of this.enemies) if (e.coreT !== undefined && this.waveT - e.coreT < M.SIEGE_SECS && e.hp > 0 && this.coreDistance(e.pos) < 4.5) { l.push(e); set.add(e); }
    const n = l.length; this.coreHealLeft = n ? M.CORE_HEAL_CAP * this.coreMax * dt : Infinity; this.siegeT = n ? (this.siegeT || 0) + dt : Math.max(0, (this.siegeT || 0) - dt * 2);
    const ring = this.siegeRing;
    if (!n) { this.pulseT = 0; if (ring) ring.visible = false; if (this.siegeOn && this.siegeT <= 0) { this.siegeOn = false; this.el.siege.hidden = true; } return; }
    if (!this.siegeOn && this.siegeT > 0.8) {
      this.siegeOn = true; this.el.siege.hidden = false; this.note(`${n} Vítreos en el reactor`, 'bad');
      if ((this.siegeSaid ?? -99) < this.waveT - 25) { this.siegeSaid = this.waveT; this.whisper('VERA: ¡Están en el reactor! Todo el que pueda, a defenderlo.'); this.sound.alarm(); }
    }
    if (this.siegeOn) { const t = `⚠ REACTOR BAJO ATAQUE · ${n} Vítreo${n > 1 ? 's' : ''} · ${Math.round((this.coreHp / (this.coreMax || 1)) * 100)} %`; if (this.el.siege.textContent !== t) this.el.siege.textContent = t; }
    const P = M.corePulse(this.save.reactor, n); this.pulseT = (this.pulseT || 0) + dt; const k = Math.min(1, this.pulseT / P.every);
    if (!ring) { const m = this.siegeRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color: 0x3ff0d0, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.renderOrder = 3; this.scene.add(m); }
    const m = this.siegeRing; m.visible = true; m.scale.setScalar(1.2 + (P.radius - 1.2) * (1 - k)); m.material.opacity = 0.15 + 0.55 * k; m.material.color.setHex(k > 0.8 ? 0xffffff : 0x3ff0d0);
    this.reactorFlash = Math.max(this.reactorFlash || 0, k > 0.85 ? 0.04 : 0);
    if (this.pulseT >= P.every) { this.pulseT = 0; this.corePulseFire(P); }
  }
  corePulseFire(P) {
    const hit = []; this.by = this.reactorGun ||= { dmg: 0, kills: 0 };
    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.state === 'approach' || e.spBoss || this.coreDistance(e.pos) > P.radius) continue;
      const share = P.share * (e.elite ? 0.6 : 1) * (M.isTank(e.def) ? 0.6 : 1), d = this.pw.dmgOf(e, share, P.share * 0.06); if (d > 0) { this.hitEnemy(e, d, 'turret'); hit.push(e); }
      if (e.hp > 0 && !e.def.boss && !e.def.static) { const dx = e.pos.x, dz = e.pos.z, l = Math.hypot(dx, dz) || 1, nx = e.pos.x + (dx / l) * 0.9, nz = e.pos.z + (dz / l) * 0.9; if (this.walkable(Math.round(nx), Math.round(nz))) { e.pos.x = nx; e.pos.z = nz; } e.slow = Math.max(e.slow || 0, 1.2); }
    }
    this.by = null;
    this.ringFx(0, 0.3, 0, 0x3ff0d0, P.radius, 0.55); this.ringFx(0, 1.2, 0, 0xffffff, P.radius * 0.7, 0.35); this.explosionFx(0, 0, 1.6, 0x3ff0d0, 1.8);
    for (const e of hit.slice(0, 10)) this.lightning([new THREE.Vector3(0, 2.4, 0), new THREE.Vector3(e.pos.x, e.def.air ? 0.9 : 0.5, e.pos.z)], 0x9ffff0);
    this.flashLight.position.set(0, 3, 0); this.flashLight.color.set(0x3ff0d0); this.flashLight.intensity = 30; this.addShake(0.22); V.flash(this.reactor, true); this.reactorFlash = 0.12;
    this.sound.blip(90, 0.5, 0.12, 'sine', 0.9); this.sound.noise?.(0.35, 0.08, 600);
    if (hit.length && Math.random() < 0.5) this.floatText('DESCARGA DEL NÚCLEO', 0, 3.2, 0, 'count');
  }
  // The milestone boss, if this can reach it and can hurt it: turrets and you shoot at it first (the horde used to soak up every shot).
  bossIn(from, range) { const b = this.spRun?.boss; return b && b.hp > 0 && this.enemies.includes(b) && !(b.intro > 0 || b.inv > 0 || b.under || b.shielded || b.domeT > 0) && b.vis > 0.5 && dist2d(b.pos.x - from.x, b.pos.z - from.z) < range ? b : null; }
  nearestEnemy(from, range, filter, sees = false) {
    let best = null, bd = range; const l = this.enemies, fx = from.x, fz = from.z;
    // The distance first (it discards nearly all of them), then the same questions as targetable().
    for (let i = 0; i < l.length; i++) { const e = l[i], dx = e.pos.x - fx, dz = e.pos.z - fz, lim = e.def.freakLighthouse ? bd * 2 : bd, q = dx * dx + dz * dz; if (q >= lim * lim || (e.vis < 0.5 && !sees) || e.state === 'approach' || e.leapT > 0 || (filter && !filter(e))) continue; bd = Math.sqrt(q); best = e; }
    return best;
  }
  // Your marine's look follows its research (hero.js): a new body at each tier, announced.
  dressMarine(loud = true) {
    const p = this.player, t = marineTier(this.save); if (p.mesh.userData.tier === t) return; const old = p.mesh, up = t > (old.userData.tier ?? -1); p.mesh = V.bake(marineBody(t)); p.mesh.position.copy(old.position); p.mesh.rotation.y = p.yaw; p.mesh.visible = old.visible; old.parent?.add(p.mesh); old.parent?.remove(old); this.trader?.shade();
    if (loud && up && this.phase === 'build' && !this.raid) { this.ringFx(p.pos.x, 0.2, p.pos.z, 0xffe066, 3, 0.8); this.burst(p.pos.x, 0.8, p.pos.z, 0xffe066, 40, 4); this.sound.stinger?.('victory'); this.cinematic({ eyebrow: 'TU MARINE ASCIENDE', title: TIERS[t][0].toUpperCase(), sub: 'Armadura nueva. Sigue subiendo con la investigación de Marine.', kind: 'win hito', secs: 3 }); }
  }
  // Damage per second of your weapon, one barrel, without luck: what a turret at your controls, a giant's step or the wrecking ball are measured by.
  rifleDps() { const rf = M.rifle(this.save); return M.playerDamage(this.save) * M.powK(this.save, 'player') * Math.pow(1.06, this.save.wave) * rf.dmgK * PLAYER.rate * rf.rate; }
  // A free tile that they walk through, about `d` from a point: for what falls from the sky.
  flowTileNear(x, z, d = 3) { let best = null, bs = Infinity; for (const [k, t] of this.floor) { if (M.isCoreTile(t.x, t.z) || this.structAt?.has(k) || this.decor?.has(k) || !this.groundField?.has(k) || this.solidAround(t.x, t.z, 0.28)) continue; const q = Math.abs(dist2d(t.x - x, t.z - z) - d) + Math.random() * 0.8; if (q < bs) { bs = q; best = { x: t.x, z: t.z }; } } return best; }
  updatePlayer(dt) {
    const p = this.player; if (this.gunner.on) { this.gunner.tick(dt); return; }
    p.dashCool = Math.max(0, p.dashCool - dt); p.hurt += dt; p.webbed = Math.max(0, p.webbed - dt); p.confused = Math.max(0, (p.confused || 0) - dt);
    if (p.dead) {
      p.dead -= dt; p.mesh.visible = false;
      if (p.dead <= 0) { p.dead = 0; p.hp = this.playerMax(); p.pos.set(0, 0, 3); p.mesh.visible = true; this.burst(0, 0.5, 3, 0x55f0ff, 20, 3); }
      return;
    }
    const dir = p.dashT > 0 ? p.dashDir : this.moveDir(), speed = (this.gravK || 1) * (p.dashT > 0 ? PLAYER.dashSpeed : PLAYER.speed) * M.playerSpeedK(this.save) * (this.godFlag('flash') ? 2.5 : 1) * (p.webbed > 0 ? 0.5 : 1) * (this.giant ? 1.2 : 1);
    p.dashT = Math.max(0, p.dashT - dt);
    const nx = p.pos.x + dir.x * speed * dt, nz = p.pos.z + dir.z * speed * dt;
    if (!this.solidAround(nx, p.pos.z, 0.28)) p.pos.x = nx;
    if (!this.solidAround(p.pos.x, nz, 0.28)) p.pos.z = nz;
    this.usePortal(p, p.pos);
    p.moving = dir.lengthSq() > 0.01;
    if (p.hurt > 4 && p.hp < this.playerMax()) p.hp = Math.min(this.playerMax(), p.hp + dt * this.playerMax() * M.youRegen(this.save));
    const visor = this.helmet?.on ? this.helmet : null;
    if (visor) { p.target = null; p.yaw = visor.yaw + Math.PI; }
    else if (!p.target || !this.enemies.includes(p.target) || !this.targetable(p.target, p.pos, PLAYER.range + (this.rifleNow?.range || 0) + 0.5, this.rifleNow?.sees)) p.target = this.bossIn(p.pos, PLAYER.range + (this.rifleNow?.range || 0)) || this.coreIn(p.pos, PLAYER.range + (this.rifleNow?.range || 0)) || this.nearestEnemy(p.pos, PLAYER.range + (this.rifleNow?.range || 0), null, this.rifleNow?.sees);
    const target = p.target;
    let want = p.yaw;
    if (target) want = Math.atan2(target.pos.x - p.pos.x, target.pos.z - p.pos.z); else if (!visor && p.moving) want = Math.atan2(dir.x, dir.z);
    let diff = want - p.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); p.yaw += diff * Math.min(1, dt * 14);
    p.mesh.rotation.y = p.yaw; p.mesh.position.copy(p.pos);
    p.fireCool -= dt; p.firing = visor ? visor.think() : Boolean(target) && Math.abs(diff) < 0.5 && !this.truce;
    if (p.firing && p.fireCool <= 0 && !this.noAir) {
      const rf = this.rifleNow = M.rifle(this.save); p.fireCool = 1 / (PLAYER.rate * rf.rate); p.shots = (p.shots || 0) + 1;
      const line = visor?.shotAt(), a = (line ? line.yaw : p.yaw) + (Math.random() - 0.5) * (visor?.focus ? 0.006 : 0.05) * rf.scatter, dmg = M.playerDamage(this.save) * M.powK(this.save, 'player') * Math.pow(1.06, this.save.wave) * (this.godFlag('rifle') ? 50 : 1) * rf.dmgK * (this.giant ? 2.5 : 1);
      const from = new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 0.6 + Math.cos(p.yaw) * 0.06, 0.66, p.pos.z + Math.cos(p.yaw) * 0.6 - Math.sin(p.yaw) * 0.06);
      // Charged shot every few: pierces a whole row and blows up at the end. Otherwise a fan of bullets with the rifle's mods.
      const charged = rf.chargeEvery && p.shots % rf.chargeEvery === 0, mods = { pierceLeft: rf.pierce, boom: rf.splash ? { r: rf.splash, k: rf.splashK } : null, bounce: rf.bounce, rf: true, chill: rf.chill, burn: rf.burn, frag: rf.frag, crit: rf.crit, critK: rf.critK, hidden: rf.hidden }, sp = 26 * rf.speed, life = 0.45 * (PLAYER.range + rf.range) / PLAYER.range / rf.speed;
      if (visor) {
        visor.shot(charged);
        from.set(p.pos.x,visor.eyeY,p.pos.z); visor.slope = line.slope;
      }
      if (charged) { this.shoot(from, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(30), dmg * rf.chargeK, 'player', 0xffe066, 0.6, { pierceLeft: 999, nova: true, boom: { r: 2.5, k: 1 } }); this.flashLight.intensity = 14; }
      else for (let i = -rf.spread; i <= rf.spread; i++) for (let t = 0; t <= rf.twin; t++) { const off = rf.twin ? (t ? 0.09 : -0.09) : 0, o = from.clone(); o.x += Math.cos(a) * off; o.z -= Math.sin(a) * off; this.shoot(o, new THREE.Vector3(Math.sin(a + i * 0.11), 0, Math.cos(a + i * 0.11)).multiplyScalar(sp), dmg * (i ? rf.sideK : 1), 'player', rf.splash ? 0xffb06a : rf.chill ? 0x9fe8ff : rf.burn ? 0xff7a3a : 0x9ff6ff, life, { ...mods }); }
      p.mesh.userData.parts.muzzle.visible = true; p.muzzleT = 0.04; this.sound.shot();
      this.flashLight.position.copy(from); this.flashLight.intensity = 6; this.flashLight.color.set(0x9ff6ff);
    }
    if ((p.muzzleT -= dt) <= 0) p.mesh.userData.parts.muzzle.visible = false;
  }
  hurtPlayer(dmg, e = null) {
    if (this.godFlag('invincible')) return;
    const p = this.player; if (p.dead || p.dashT > 0 || this.mech) return; if (this.gunner.on) { this.damageStructure(this.gunner.s, dmg * 0.12); return; } if (this.giant) dmg *= 0.3; if (e) dmg *= M.youK(e); const n = this.save.wave + 1, max = this.playerMax();
    const aegis = this.robots.find(r => r.type === 'aegis' && r.off <= 0 && dist2d(r.pos.x - p.pos.x, r.pos.z - p.pos.z) < 3);
    if (aegis) { dmg *= 0.5; aegis.absorbT = 0.2; this.damageRobot(aegis, dmg, true); }
    dmg *= M.marineArmor(this.save);
    // A blow or a shot is felt whatever your Exoesqueleto, and a crowd kills in about three seconds, not in one (M.youFeel, YOU_PER_SEC).
    if (e) { const t = this.time; p.took = Math.max(0, (p.took || 0) - (t - (p.tookAt ?? t)) * M.YOU_PER_SEC); p.tookAt = t; const s = Math.min(M.youFeel(dmg / max, n), Math.max(0, M.YOU_PER_SEC - p.took)); p.took += s; dmg = s * max; }
    if (GE.barrierHit(this, dmg)) return;
    if (this.helmet?.on && e?.pos && dmg>0) this.helmet.struck(Math.atan2(p.pos.x-e.pos.x,p.pos.z-e.pos.z));
    p.hp -= dmg; p.hurt = 0; p.flashT = 0.08; this.shake = Math.max(this.shake, 0.15); this.sound.hurt();
    if (p.hp <= 0) { if (this.bb) { this.bb.deaths++; this.note('Te derriban', 'bad'); } p.dead = p.downFor = M.youDown(this.bb?.deaths || 1); p.hp = 0; p.target = null; this.pw.playerDown(); this.explosionFx(p.pos.x, p.pos.z, 1.4, 0xe0782f, 0.6); this.debris(p.pos.x, 0.6, p.pos.z, 0x6d7d91, 12, 4); this.slowmo(0.35, 1.2); this.vignette('255,20,20', 0.8); this.stage.classList.add('is-dead'); this.after(p.downFor, () => this.stage.classList.remove('is-dead')); }
    else this.vignette('255,40,40', Math.min(0.4, dmg / this.playerMax() * 2));
  }
  coreDistance(pos) { return dist2d(Math.max(0, Math.abs(pos.x) - 1.5), Math.max(0, Math.abs(pos.z) - 1.5)); }
  enemyOk(def, x, z) { const rx = Math.round(x), rz = Math.round(z), k = M.tileKey(rx, rz); if (M.isCoreTile(rx, rz)) return false; return def.air ? this.floor.has(k) : this.walkMap().open[k] === 1 && !this.structAt.has(k); }
  backToFloor(e) {
    const field = e.def.air ? this.airField : this.groundField; let best = null, bd = Infinity;
    for (const [k, t] of this.floor) { const d = (t.x - e.pos.x) ** 2 + (t.z - e.pos.z) ** 2; if (d < bd && field.has(k) && this.enemyOk(e.def, t.x, t.z)) { bd = d; best = t; } }
    if (best) { e.pos.x = best.x; e.pos.z = best.z; e.target = null; this.burst(best.x, 0.4, best.z, 0x9ff6ff, 6, 2); }
  }
  unstick(e, goal) {
    const field = e.def.air ? this.airField : this.groundField, here = { x: Math.round(e.pos.x), z: Math.round(e.pos.z) };
    const step = this.stepAlong(e, field), cands = [step, { x: Math.round(goal.x), z: Math.round(goal.z) }, here].filter(Boolean);
    for (let r = 1; r <= 3 && cands.length < 12; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r) cands.push({ x: here.x + dx, z: here.z + dz });
    const best = cands.filter(c => this.enemyOk(e.def, c.x, c.z) && field.has(M.tileKey(c.x, c.z))).sort((a, b) => field.get(M.tileKey(a.x, a.z)) - field.get(M.tileKey(b.x, b.z)) + 0.3 * (dist2d(a.x - e.pos.x, a.z - e.pos.z) - dist2d(b.x - e.pos.x, b.z - e.pos.z)))[0];
    if (best) { e.pos.x = best.x; e.pos.z = best.z; }
  }
  stepAlong(e, field) {
    const tx = Math.round(e.pos.x) | 0, tz = Math.round(e.pos.z) | 0, here = field.get(M.tileKey(tx, tz));
    if (here === undefined) return null;
    if (here === 0) return { x: 0, z: 0 };
    const ground = field === this.groundField;
    let best = null, bd = here;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue;
      const k = M.tileKey(tx + dx, tz + dz), d = field.get(k); if (d === undefined) continue;
      if (dx && dz) {
        const a = M.tileKey(tx + dx, tz), b = M.tileKey(tx, tz + dz);
        if (field.get(a) === undefined || field.get(b) === undefined || (ground && (this.structAt.has(a) || this.structAt.has(b) || this.structAt.has(k)))) continue;
      }
      const score = d + (dx && dz ? 0.4 : 0);
      if (score < bd) { bd = score; best = { x: tx + dx, z: tz + dz, k }; }
    }
    return best;
  }
  lured(e) {
    for (const f of this.flares) if (f.lure && !e.def.boss && !e.def.static && dist2d(f.x - e.pos.x, f.z - e.pos.z) < f.r + 3) return { x: f.x, z: f.z };
    // Moths go for flares and lamps before anything else.
    if (e.type !== 'moth' && e.type !== 'brood') return null;
    let best = null, bd = 9;
    for (const f of this.flares) { const d = dist2d(f.x - e.pos.x, f.z - e.pos.z); if (d < bd) { bd = d; best = { x: f.x, z: f.z }; } }
    return best;
  }
  // Chasing something specific (a robot, a turret, a machine): straight at it when the way is clear, otherwise along the real
  // corridors (a distance map from the target's tile, shared and kept 1.5 s), so nobody presses itself against a wall.
  clearLine(a, b) {
    const d = dist2d(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.4);
    const open = this.walkMap().open; for (let i = 1; i < n; i++) if (open[M.tileKey(Math.round(a.x + ((b.x - a.x) * i) / n), Math.round(a.z + ((b.z - a.z) * i) / n))] !== 1) return false;
    return true;
  }
  chaseStep(e, pos) {
    const tx = Math.round(pos.x), tz = Math.round(pos.z), key = M.tileKey(tx, tz); this.chaseFields ||= new Map();
    let f = this.chaseFields.get(key);
    if (!f || this.time - f.t > 1.5) {
      const d = new M.Field(), a = d.a, w = this.walkMap().whole, S = M.SIDE; let n = 1; QUEUE[0] = key; a[key] = 0;
      if (this.floor.has(key)) for (let i = 0; i < n; i++) { const k = QUEUE[i], far = a[k] + 1; if (far > 71) break; for (let j = 0; j < 4; j++) { const o = j === 0 ? k + S : j === 1 ? k - S : j === 2 ? k + 1 : k - 1; if (w[o] === 1 && a[o] < 0) { a[o] = far; QUEUE[n++] = o; } } }
      f = { t: this.time, d }; this.chaseFields.set(key, f); if (this.chaseFields.size > 80) this.chaseFields.delete(this.chaseFields.keys().next().value);
    }
    const ex = Math.round(e.pos.x) | 0, ez = Math.round(e.pos.z) | 0, here = f.d.get(M.tileKey(ex, ez)); // | 0: no -0, which is a decimal to the browser and made it throw away its fast version
    if (here === undefined) return null;
    let best = null, bd = here;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue; const v = f.d.get(M.tileKey(ex + dx, ez + dz)); if (v === undefined || v >= bd) continue;
      if (dx && dz && (!f.d.has(M.tileKey(ex + dx, ez)) || !f.d.has(M.tileKey(ex, ez + dz)))) continue; // no corner cutting
      bd = v; best = { x: ex + dx, z: ez + dz };
    }
    return best || pos;
  }
  pickTarget(e) {
    if (e.noChase > 0) return null;
    const p = this.player, def = e.def, reach = def.range + def.radius * e.scale;
    if (e.rush) return this.coreDistance(e.pos) < reach ? { kind: 'core' } : null; // the last charge: nothing else matters to it
    if (!def.boss && !e.pack) for (const r of this.robots) { const taunt = M.ROBOTS[r.type].taunt && (r.stc?.st || this.robotStatsOf(r)).taunt; if (taunt && dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < taunt) return { kind: 'robot', ref: r, chase: true }; }
    const lure = !e.pack && this.lured(e); if (lure) return { kind: 'lure', at: lure };
    if (def.corerunner) return this.coreDistance(e.pos) < reach ? { kind: 'core' } : null;
    if (def.disruptor) {
      let best = null, bd = def.range;
      for (const st of this.structures) { if (st.dead || st.off > 0 || st.type === 'wall') continue; const d = dist2d(st.x - e.pos.x, st.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: st, ranged: true }; } }
      if (best) return best;
    }
    // Mechanic hunters: whoever is repairing (mechanics first, then repair towers), from far away.
    if (def.mechhunter) {
      let best = null, bd = 40;
      for (const r of this.robots) { if (r.type !== 'mechanic') continue; const d = dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z) * (r.working ? 0.6 : 1); if (d < bd) { bd = d; best = { kind: 'robot', ref: r, chase: true }; } }
      if (!best) for (const s of this.structures) { if (s.dead || s.type !== 'medbay') continue; const d = dist2d(s.x - e.pos.x, s.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: s, chase: true, pos: s }; } }
      if (best) return best;
    }
    // Counter-enemies: some hunt your robots and marines, some go for your turrets.
    if (def.robothunter) {
      let best = null, bd = 16;
      for (const r of this.robots) { const d = dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'robot', ref: r, chase: true }; } }
      for (const a of this.allies) { const d = dist2d(a.pos.x - e.pos.x, a.pos.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'ally', ref: a, chase: true }; } }
      if (best) return best;
    }
    if (this.detach && this.detach.areas.includes(this.zoneOf(e.pos.x, e.pos.z)) && !e.float) {
      let best = null, bd = 1e9; const inside = (x, z) => this.detach.areas.includes(this.zoneOf(x, z));
      for (const s of this.structures) { if (s.dead || !inside(s.x, s.z)) continue; const d = dist2d(s.x - e.pos.x, s.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: s, chase: true, pos: s }; } }
      for (const r of this.robots) { if (!inside(r.pos.x, r.pos.z)) continue; const d = dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'robot', ref: r, chase: true }; } }
      for (const m of this.machines) { if (m.dead || !inside(m.x, m.z)) continue; const d = dist2d(m.x - e.pos.x, m.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'machine', ref: m, chase: true, pos: m }; } }
      if (best) return best;
      e.float = true; e.jumpY = 0.5; if (!this.detach.lostSaid) { this.detach.lostSaid = true; this.whisper(`VERA: ${M.machineName(this.detach.module)} ha caído. Los Vítreos cruzan el vacío hacia el reactor.`); }
    }
    if (def.saboteur) {
      let best = null, bd = 1e9;
      for (const m of this.machines) { if (m.dead) continue; const d = dist2d(m.x - e.pos.x, m.z - e.pos.z) * (m.facility ? 0.5 : 1); if (d < bd) { bd = d; best = { kind: 'machine', ref: m, chase: true, pos: m }; } }
      if (best) return best;
    }
    if (def.sapper) {
      let best = null, bd = 16;
      for (const s of this.structures) { if (s.dead || s.type === 'wall') continue; const d = dist2d(s.x - e.pos.x, s.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: s, chase: true, pos: s }; } }
      if (best) return best;
    }
    if (e.type === 'wasp') {
      let best = null, bd = 9;
      for (const s of this.structures) { if (s.dead) continue; const d = dist2d(s.x - e.pos.x, s.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: s, chase: true, pos: s }; } }
      for (const r of this.robots) { const d = dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'robot', ref: r, chase: true }; } }
      if (best) return best;
    }
    for (const a of this.allies) if (dist2d(a.pos.x - e.pos.x, a.pos.z - e.pos.z) < reach + 0.35) return { kind: 'ally', ref: a };
    if (def.webber || def.lancer || def.gunner) {
      let best = null, bd = def.range;
      const consider = (kind, ref, x, z) => { const d = dist2d(x - e.pos.x, z - e.pos.z); if (d < bd) { bd = d; best = { kind, ref, ranged: true }; } };
      if (!p.dead && (!def.lancer || this.save.wave + 1 >= M.AIM_FROM)) consider('player', null, p.pos.x, p.pos.z);
      for (const s of this.structures) if (!s.dead && s.off <= 0) consider('structure', s, s.x, s.z);
      for (const r of this.robots) if (r.off <= 0) consider('robot', r, r.pos.x, r.pos.z);
      if (best) return best;
    }
    if (!p.dead) { const d = dist2d(p.pos.x - e.pos.x, p.pos.z - e.pos.z); if (d < reach + 0.3) return { kind: 'player' }; if (def.hunts && d < def.hunts) return { kind: 'hunt' }; if (e.seed < M.youHunted(this.save.wave + 1) && d < 6.5 && !def.static && !def.human) return { kind: 'hunt' }; }
    for (const r of this.robots) if (dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < reach + 0.35) return { kind: 'robot', ref: r };
    if (def.breaker || def.bloat) {
      let best = null, bd = reach + 0.55;
      for (const s of this.structures) { if (s.dead) continue; const d = dist2d(s.x - e.pos.x, s.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'structure', ref: s }; } }
      for (const m of this.machines) { if (m.dead) continue; const d = dist2d(m.x - e.pos.x, m.z - e.pos.z); if (d < bd) { bd = d; best = { kind: 'machine', ref: m }; } }
      if (best) return best;
    }
    if (this.coreDistance(e.pos) < reach) return { kind: 'core' };
    return null;
  }
  seenByLight(x, z) {
    for (const l of this.lamps) if (!l.off && dist2d(l.x - x, l.z - z) < l.range) return true;
    for (const f of this.flares) if (dist2d(f.x - x, f.z - z) < (f.r || M.ABILITIES.flare.radius)) return true;
    for (const b of this.beacons || []) if (!b.dead && !(b.build > 0) && !(b.off > 0) && dist2d(b.x - x, b.z - z) < 6) return true; // the radar of a tactical beacon
    return false;
  }
  // Nobody else is coming and it drags on: those left fall apart (M.WEAR).
  wearOut(dt) {
    if (this.phase !== 'wave' || this.spawnIdx < this.schedule.length) { this.outT = null; this.wearT = 0; return; } this.outT ??= this.waveT; const was = this.wearT || 0, r = this.retos.rush, t = this.wearT = Math.max(0, this.waveT - (r ? Math.min(this.outT + M.WEAR.after, r.at + M.WEAR.rush) : this.outT + M.WEAR.after)); if (!t || !this.enemies.length) return;
    if (!was) { this.note('Los que quedan se desgastan'); this.whisper('VERA: Sin más refuerzos, el cristal se les agrieta. Ya no se curan y les entra todo.'); }
    if ((this.wearCd = (this.wearCd || 0) - dt) > 0) return; this.wearCd = 0.5; for (const e of [...this.enemies]) if (!e.def.boss && !e.def.spRole && e.hp > 0) { this.hitEnemy(e, e.maxHp * M.wearShare(t) * 0.5 / M.wearK(t) / (1 - Math.min(0.8, e.armor || 0)), 'wear'); if (Math.random() < 0.3) this.burst(e.pos.x, 0.8, e.pos.z, 0x9ff6ff, 3, 1.6); }
  }
  // Jammers (def.jammer): no repairs within 6 tiles of a live one.
  // The only way a Vítreo gets life back (M.MEND). once: a single big cure, which skips the pace but not the total.
  cureFoe(e, share, once = false) {
    if (!(e.hp > 0) || e.hp >= e.maxHp || this.wearT > 0) return 0; const B = !!e.def.boss, rate = B ? M.MEND.bossRate : M.MEND.rate, now = this.waveT || 0; e.mendB = Math.min(rate * 2, (e.mendB ?? rate) + Math.max(0, now - (e.mendAt ?? now)) * rate); e.mendAt = now;
    const f = Math.min(share, once ? 1 : e.mendB, (B ? M.MEND.bossLife : M.MEND.life) - (e.mended || 0)); if (!(f > 0)) return 0; if (!once) e.mendB -= f; e.mended = (e.mended || 0) + f; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * f); return f;
  }
  jammed(x, z) { if (this.jamAll) return true; for (const j of this.jammers || []) if (dist2d(j.pos.x - x, j.pos.z - z) < 6) return j; return null; }
  updateEnemies(dt) {
    this.wearOut(dt);
    this.jammers = this.enemies.filter(e => e.def.jammer && e.hp > 0); this.auras = this.enemies.filter(e => e.def.shieldaura && e.hp > 0); for (const a of this.auras) if (Math.random() < dt * 1.2) { this.shout(a, 'Protege a los suyos', '#9fe8ff'); this.ringFx(a.pos.x, 0.4, a.pos.z, 0x9fe8ff, 3, 0.5); }
    if (this.bloodK) for (const e of this.enemies) this.cureFoe(e, this.bloodK * dt);
    if (this.corrupt) for (const e of this.enemies) if (e.hp < e.maxHp && this.corrupt.some(c => dist2d(c.x - e.pos.x, c.z - e.pos.z) < 2.5)) this.cureFoe(e, 0.03 * dt); for (const j of this.jammers) if (Math.random() < dt * 1.5) this.ringFx(j.pos.x, 0.3, j.pos.z, 0xb07aff, 6, 0.5);
    const list = this.enemies, p = this.player, optics = M.opticsK(this.save.research); this.cryptNow = this.mission ? 1 : M.cryptK(this.save);
    const frozen = this.godFlag('freeze');
    for (const e of list) {
      if (frozen || FR.stopped(this, e)) { if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false); continue; }
      const def = e.def; e.slow = Math.max(0, e.slow - dt); e.hitT = Math.max(0, e.hitT - dt); if (e.pack) e.give = Math.min(M.PACK.burst, e.give + dt / this.packSecs);
      if (def.spRole) { SP.spStatic(this, e, dt); continue; }
      if (def.frigate) { this.updateFrigate(e, dt); continue; }
      if (def.sentry) { this.updateSentry(e, dt); continue; }
      if (def.static) { this.updateNest(e, dt); continue; }
      if (def.eater || def.rooted || def.driven) { if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false); continue; } // EaterRun moves it; the Guardian never leaves its pit
      // A boss bracing for (or in the middle of) one of its attacks stands still.
      if (e.brittleT > 0) e.brittleT -= dt; if (e.markT > 0) e.markT -= dt;
      if (e.holdT > 0) { e.holdT -= dt; if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false); continue; }
      const fz = this.frenzy && dist2d(e.pos.x - this.frenzy.x, e.pos.z - this.frenzy.z) < this.frenzy.radius ? this.frenzy.k : 1;
      let speed = (this.gravK || 1) * this.beatSpeed * this.cryptNow * fz * def.speed * e.speedK * (def.solo ? e.speedNow ?? 1 : e.slow > 0 && !def.noslow && e.mut !== 'unstoppable' ? 0.5 : 1) * (e.sung > 0 ? 1.3 : 1), goal = null; e.attacking = false; e.drilling = false; e.sung = Math.max(0, (e.sung || 0) - dt);
      if (e.blinkT > 0) e.blinkT -= dt;
      if (e.mut === 'regen') this.cureFoe(e, 0.02 * dt);
      if (e.mut === 'phasing') { e.phaseT = ((e.phaseT ?? e.seed * 4) + dt) % 4; if (!def.stalker && !e.offscreen) e.mesh.visible = e.phaseT >= 1.2 || Math.floor(e.phaseT * 16) % 2 === 0; }
      if (def.stalker) {
        let seen = this.godFlag('reveal') || e.hitT > 0 || (!p.dead && dist2d(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < 2.6) || this.robots.some(r => dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < 2.2) || this.seenByLight(e.pos.x, e.pos.z);
        if (!seen && !p.dead && this.dark > 0.3) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z; if (dist2d(dx, dz) < 9 * optics) { const a = Math.atan2(dx, dz) - p.yaw; seen = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45; } }
        e.vis = lerp(e.vis, seen ? 1 : 0.06, dt * 6);
      }
      if (e.leapT > 0) {
        e.leapT -= dt; const k = 1 - e.leapT / 0.6;
        e.pos.lerpVectors(e.leapFrom, e.leapTo, k); e.jumpY = Math.sin(k * Math.PI) * 1.6;
        if (e.leapT <= 0) { e.jumpY = 0; this.burst(e.pos.x, 0.2, e.pos.z, ENEMY_COLOR.leaper, 8, 2); }
        e.unfold = 0; continue;
      }
      if (e.state === 'approach') {
        speed = Math.max(speed, 2.6); goal = e.goal;
        if (e.pos.distanceTo(e.goal) < 0.3) e.state = def.drill && e.hull ? 'drilling' : e.hatch && !e.hatch.broken && !def.ghost ? 'door' : 'entering';
      } else if (e.state === 'door') {
        const h = e.hatch; e.attacking = true;
        if (h.broken) e.state = 'entering';
        else if ((e.cool -= dt) <= 0) { e.cool = 1 / def.rate; if (def.bloat) { this.explode(e); continue; } this.damageHatch(h, e.dmg); }
      } else if (e.state === 'drilling') {
        e.drilling = true; e.attacking = true; e.special -= dt;
        if (Math.random() < dt * 14) this.burst(e.hull.x - e.hull.nx * 0.4, 0.5, e.hull.z - e.hull.nz * 0.4, 0xffb020, 2, 2);
        if (Math.random() < dt * 6) this.sound.drill();
        if (e.special <= -1.5) {
          if (!this.holes.has(`${e.hull.x},${e.hull.z},${e.hull.nx},${e.hull.nz}`)) this.addHole(e.hull.x, e.hull.z, e.hull.nx, e.hull.nz, true);
          e.entry = { x: e.hull.x, z: e.hull.z, nx: e.hull.nx, nz: e.hull.nz }; e.state = 'entering';
        }
      }
      if (e.state === 'entering') {
        const en = e.entry, mid = new THREE.Vector3(en.x - en.nx * 0.5, 0, en.z - en.nz * 0.5), inPos = new THREE.Vector3(en.x - en.nx, 0, en.z - en.nz);
        if (!e.through && e.pos.distanceTo(mid) < 0.3) { e.through = true; if (def.radius >= 0.6) this.barge(en, def); }
        goal = e.through ? inPos : mid;
        if (e.through && e.pos.distanceTo(inPos) < 0.25) e.state = 'inside';
      }
      if (e.gift && e.state === 'inside') DN.act(this, e, dt);
      if (e.state === 'inside' && def.solo) {
        if (this.coreDistance(e.pos) < def.range + def.radius * (e.baseScale || 1) * 0.6) { if (this.spRun?.coreHit) this.spRun.coreHit(e, dt); else this.enemyAttack(e, { kind: 'core' }, dt); }
        else goal = this.stepAlong(e, this.groundField) || { x: 0, z: 0 };
      } else if (e.state === 'inside' && def.freak && (goal = FR.act(this, e, dt)) !== undefined) {
        // its trick decides (freaks.js): null stays, a point is walked to
      } else if (e.state === 'inside') {
        if ((e.think -= dt) <= 0) { e.target = this.pickTarget(e); e.think = 0.2 + Math.random() * 0.15; }
        const t = e.target;
        e.leapCool -= dt;
        if (def.leaper && e.leapCool <= 0 && !p.dead) {
          const d = dist2d(p.pos.x - e.pos.x, p.pos.z - e.pos.z);
          if (d < 7 && d > 1.5) { const to = p.pos.clone().add(new THREE.Vector3(e.pos.x - p.pos.x, 0, e.pos.z - p.pos.z).setLength(0.8)); if (this.floor.has(M.tileKey(Math.round(to.x), Math.round(to.z)))) { e.leapFrom = e.pos.clone(); e.leapTo = to; e.leapT = 0.6; e.leapCool = 3.5; continue; } }
        }
        if (t && t.kind === 'lure') goal = t.at;
        else if (t && t.ranged) {
          const pos = t.kind === 'player' ? p.pos : t.kind === 'robot' ? t.ref.pos : t.ref, alive = t.kind === 'player' ? !p.dead : t.kind === 'robot' ? this.robots.includes(t.ref) : !t.ref.dead;
          if (!alive) e.target = null;
          else { e.attacking = true; e.dir.lerp(new THREE.Vector3(pos.x - e.pos.x, 0, pos.z - e.pos.z).normalize(), 0.2); if ((e.cool -= dt) <= 0) { e.cool = 1 / def.rate; const v = new THREE.Vector3(pos.x - e.pos.x, 0, pos.z - e.pos.z).normalize().multiplyScalar(def.lancer ? 13 : 9); this.shoot(new THREE.Vector3(e.pos.x, def.lancer || def.gunner ? 0.9 : 0.5, e.pos.z), v, e.dmg, def.disruptor ? 'emp' : def.lancer || def.gunner ? 'enemy' : 'web', def.disruptor ? 0x7a40ff : def.lancer ? 0x9fe8ff : 0xf0eaff, def.lancer ? 0.9 : 1); } }
        } else if (t && (t.kind === 'hunt' || t.chase)) {
          const pos = t.kind === 'hunt' ? p.pos : t.ref.pos || t.ref, d = dist2d(pos.x - e.pos.x, pos.z - e.pos.z);
          if ((p.dead && t.kind === 'hunt') || (t.chase && (t.kind === 'robot' ? !this.robots.includes(t.ref) : t.ref.dead))) e.target = null;
          else if (d < def.range + def.radius * e.scale + 0.3) { if (def.latch && (t.kind === 'robot' || t.kind === 'ally')) { e.pos.x = pos.x + Math.sin(e.seed * 9) * 0.25; e.pos.z = pos.z + Math.cos(e.seed * 9) * 0.25; e.jumpY = 0.5; } this.enemyAttack(e, t.kind === 'hunt' ? { kind: 'player' } : t, dt); }
          else {
            goal = e.float ? pos : this.clearLine(e.pos, pos) ? pos : (this.chaseStep(e, pos) || this.stepAlong(e, this.airField) || pos);
          }
        } else if (t) this.enemyAttack(e, t, dt);
        else {
          const step = this.stepAlong(e, def.air ? this.airField : this.groundField) || this.stepAlong(e, this.airField);
          const blocker = !def.air && step?.k !== undefined && this.structAt.get(step.k);
          if (blocker && dist2d(blocker.x - e.pos.x, blocker.z - e.pos.z) < 1.2 + def.radius) { e.target = { kind: 'structure', ref: blocker }; this.enemyAttack(e, e.target, dt); }
          else if (this.coreDistance(e.pos) < def.range + def.radius * e.scale) this.enemyAttack(e, { kind: 'core' }, dt);
          else goal = step || { x: 0, z: 0 };
        }
        if (def.emp && (e.special -= dt) <= 0) { e.special = 5; this.emp(e); }
        if (e.evo && !e.sp) this.bossEvo(e, dt);
        if (def.boss && !e.sp) SP.bossSkill(this, e, dt);
        this.specials(e, dt);
      }
      const bx = e.pos.x, bz = e.pos.z;
      if (goal) {
        const v = new THREE.Vector3(goal.x - e.pos.x, 0, goal.z - e.pos.z), len = v.length();
        if (len > 0.001) {
          v.multiplyScalar(Math.min(len, speed * dt) / len);
          if (e.state === 'inside') {
            for (const o of this.near(e.pos.x, e.pos.z, this._sepBuf || (this._sepBuf = []))) { if (o === e || o.state !== 'inside') continue; const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue; const d2 = dx * dx + dz * dz, r = def.radius + o.def.radius; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); v.x += (dx / d) * (r - d) * 0.3; v.z += (dz / d) * (r - d) * 0.3; } }
            const ok = (x, z) => e.float || (def.solo ? this.floor.has(M.tileKey(Math.round(x), Math.round(z))) : this.enemyOk(def, x, z));
            const nx = e.pos.x + v.x, nz = e.pos.z + v.z;
            if (ok(nx, e.pos.z)) e.pos.x = nx; if (ok(e.pos.x, nz)) e.pos.z = nz;
          } else e.pos.add(v);
          if (v.lengthSq() > 1e-8) e.dir.lerp(v.normalize(), 0.25);
          if (e.type === 'roller') e.roll += (speed * dt) / 0.3;
        }
      }
      // Out in the void (pushed, summoned or split over the edge) nobody can reach it and the wave never ended: back to the nearest floor.
      if (e.state === 'inside' && !e.float && !e.under && !this.floor.has(M.tileKey(Math.round(e.pos.x), Math.round(e.pos.z)))) {
        if ((e.offT = (e.offT || 0) + dt) > 1.5) { e.offT = 0; this.backToFloor(e); }
      } else if (e.offT) e.offT = 0;
      // Nobody stays wedged against a corner or a crate: after a moment of no progress, hop to the next free tile.
      if (e.state === 'inside' && goal && !e.attacking) {
        if (dist2d(e.pos.x - bx, e.pos.z - bz) < speed * dt * 0.2) { if ((e.stuckT = (e.stuckT || 0) + dt) > 1.2) { e.stuckT = 0; this.unstick(e, goal); } }
        else e.stuckT = Math.max(0, (e.stuckT || 0) - dt);
        // Last resort: 4 s without really getting anywhere, it drops what it was after and follows the way to the reactor for a while.
        const anc = e.anchor ||= { x: e.pos.x, z: e.pos.z, t: 0 };
        if (dist2d(e.pos.x - anc.x, e.pos.z - anc.z) > 0.6) { anc.x = e.pos.x; anc.z = e.pos.z; anc.t = 0; }
        else if ((anc.t += dt) > 4) { anc.t = 0; e.target = null; e.noChase = 4; this.unstick(e, { x: 0, z: 0 }); }
      }
      if (e.noChase > 0) e.noChase -= dt;
      e.unfold = lerp(e.unfold, e.attacking ? 1 : 0, dt * 8);
      if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false);
    }
  }
  enemyAttack(e, t, dt) {
    e.attacking = true;
    let tx = 0, tz = 0;
    if (t.kind === 'player') { tx = this.player.pos.x; tz = this.player.pos.z; if (this.player.dead || dist2d(tx - e.pos.x, tz - e.pos.z) > e.def.range + e.def.radius * e.scale + 0.6) { e.target = null; return; } }
    else if (t.kind === 'structure' || t.kind === 'machine') { if (t.ref.dead) { e.target = null; return; } tx = t.ref.x; tz = t.ref.z; }
    else if (t.kind === 'robot') { if (!this.robots.includes(t.ref)) { e.target = null; return; } tx = t.ref.pos.x; tz = t.ref.pos.z; }
    else if (t.kind === 'ally') { if (!this.allies.includes(t.ref)) { e.target = null; return; } tx = t.ref.pos.x; tz = t.ref.pos.z; }
    const v = new THREE.Vector3(tx - e.pos.x, 0, tz - e.pos.z); if (v.lengthSq() > 1e-6) e.dir.lerp(v.normalize(), 0.2);
    if ((e.cool -= dt) > 0) return;
    e.cool = 1 / e.def.rate;
    if (e.def.bloat) { this.explode(e); return; }
    const dmg = (this.frenzy && dist2d(e.pos.x - this.frenzy.x, e.pos.z - this.frenzy.z) < this.frenzy.radius ? this.frenzy.k : 1) * (e.rush ? M.CHARGE.bite : 1) * e.dmg * (e.def.robothunter && (t.kind === 'robot' || t.kind === 'ally') ? 3 : 1) * (e.def.mechhunter && ((t.kind === 'robot' && t.ref.type === 'mechanic') || (t.kind === 'structure' && t.ref.type === 'medbay')) ? 3 : 1) * (e.def.shredder && (t.kind === 'structure' || t.kind === 'robot') ? 3 : 1) * (e.def.corerunner && t.kind === 'core' ? 4 : 1);
    if (t.kind === 'player') this.hurtPlayer(dmg, e);
    else if (t.kind === 'core') { const was = this.coreHp; e.coreT = this.waveT; this.coreBlame = e.type; this.hurtCore(dmg * M.coreCrowdK(this.coreFoes.length) * M.wearBite(this.wearT), e.pos, e.pack ? M.packBite(this.save.wave + 1, this.packTook) : 0); if (e.pack) this.packTook += Math.max(0, was - this.coreHp) / (this.coreMax || 1); }
    else if (t.kind === 'structure') { const w = t.ref.type === 'wall' && !t.ref.dead ? t.ref : null; if (this.damageStructure(t.ref, dmg)) this.feed(e); if (w) this.wallStrikeBack(w, e); }
    else if (t.kind === 'machine') { if (this.damageMachine(t.ref, dmg)) this.feed(e); }
    else if (t.kind === 'robot') { if (this.damageRobot(t.ref, dmg)) this.feed(e); }
    else if (t.kind === 'ally') this.damageAlly(t.ref, dmg);
    if (e.mut === 'vampire') this.cureFoe(e, 0.04);
  }
  note(text, tone = '') { if (this.bb && this.phase === 'wave' && this.bb.events.length < 60) this.bb.events.push({ t: this.waveT, text, tone }); }
  // (A milestone boss is not compressed: its blows are already a share, strikeHeart.)
  hurtCore(dmg, from, least = 0) { if (this.godFlag('invincible')) return; if (!this.mission) { const ne = M.effWave(this.save, this.save.wave + 1); const raw = dmg / M.coreRampK(ne); dmg = this.spRun?.boss && this.coreBlame === this.spRun.boss.type ? raw : Math.max(this.coreMax * least, this.coreMax * M.coreShare(raw / (this.coreMax || 1), ne)); } if (this.bb) { const who = this.coreBlame || 'disparos'; this.bb.coreBy[who] = (this.bb.coreBy[who] || 0) + dmg; if (!this.bb.firstCore) { this.bb.firstCore = this.waveT; this.note(`Primer golpe al reactor (${who === 'disparos' ? 'un disparo' : M.ENEMIES[who]?.name || who})`, 'bad'); } } this.coreBlame = null; this.noteHurt(0, 2, dmg, this.coreMax / 3); this.vignette('255,30,30', Math.min(0.55, 0.15 + (dmg / (this.coreMax || 1)) * 25)); this.coreHp -= dmg; this.waveStats.coreHit = true; this.shake = Math.max(this.shake, 0.12); if (from) this.burst(from.x * 0.6, 1, from.z * 0.6, 0x3ff0d0, 6, 2); V.flash(this.reactor, true); this.reactorFlash = 0.06; if (this.coreHp < this.coreMax * 0.3) FR.lastBeat(this); }
  areaDamage(x, z, radius, dmg, opts = {}) {
    // opts.cap: at most this share of the life of each piece per blow (station events), wear multiplier included.
    const cap = opts.cap, wear = cap ? M.breakK(M.effWave(this.save)) : 1, hit = (max, k) => Math.min(dmg * k, max * cap);
    for (const s of this.structures) if (!s.dead && dist2d(s.x - x, s.z - z) < radius) { if (cap) this.damageStructure(s, hit(s.maxHp, wear), true); else this.damageStructure(s, dmg); }
    for (const r of [...this.robots]) if (dist2d(r.pos.x - x, r.pos.z - z) < radius) { if (cap) this.damageRobot(r, hit(r.maxHp, wear), true); else this.damageRobot(r, dmg); }
    for (const a of [...this.allies]) if (dist2d(a.pos.x - x, a.pos.z - z) < radius) this.damageAlly(a, dmg);
    for (const m of this.machines) if (!m.dead && dist2d(m.x - x, m.z - z) < radius) this.damageMachine(m, cap ? hit(m.maxHp, 1) : dmg);
    if (!this.player.dead && dist2d(this.player.pos.x - x, this.player.pos.z - z) < radius) this.hurtPlayer(opts.playerDmg ?? dmg * 0.4);
    if (!opts.noCore && this.coreDistance({ x, z }) < radius) { this.coreBlame = opts.by || this.coreBlame; this.hurtCore(dmg); }
    for (const h of this.hatches.values()) if (!h.broken && dist2d(h.cx - x, h.cz - z) < radius + 0.8) this.damageHatch(h, dmg);
  }
  explode(e) {
    // The bloater pops: everything round it gets hit hard. It still counts as a kill.
    this.explosionFx(e.pos.x, e.pos.z, 2, 0xd7ff5a, 0.6); this.sound.boom();
    this.areaDamage(e.pos.x, e.pos.z, 2.2, e.dmg, { by: e.type });
    e.hp = 0; this.killEnemy(e, 'self');
  }
  slam(e) {
    this.ringFx(e.pos.x, 0.2, e.pos.z, 0xb07aff, 2.8, 0.5); this.shake = Math.max(this.shake, 0.5); this.sound.boom();
    this.areaDamage(e.pos.x, e.pos.z, 2.8, e.dmg * 1.5);
  }
  // Abilities of creatures and bosses, driven by the flags in the model.
  // What a creature is doing, over its head (leaders, and everybody once there are few enough to look at: M.HORDE_PEAK). One sign of each
  // kind every second or so, and only on screen.
  shout(e, text, color = '#ffd24a') {
    if (!(e.lead || this.save.wave + 1 > M.HORDE_PEAK) || this.mission || Math.abs(e.pos.x - this.camTarget.x) > 18 || Math.abs(e.pos.z - this.camTarget.z) > 11) return; const now = this.time, m = this.shouts ||= {}; e.pulseT = Math.max(e.pulseT || 0, 0.6); if (now - (m[text] ?? -9) < 1.1 || this.floaters.length > 26) return; m[text] = now;
    this.floatText(text, e.pos.x, (e.def.air ? 1.9 : 1.4) + (e.def.radius || 0.4), e.pos.z, 'cast'); const f = this.floaters.at(-1); if (f) f.el.style.setProperty('--c', color); this.ringFx(e.pos.x, 0.15, e.pos.z, Number.parseInt(color.slice(1), 16), 1.6, 0.45);
  }
  // They have you in their sights (M.AIM_FROM): every few seconds one of them marks you and three shots fall where you are, one after another. Walk
  // and they miss; stand still and the second volley puts you down. The shield stops them, Coraza does not.
  aimAtYou(dt) {
    const p = this.player, n = this.save.wave + 1; if (this.phase !== 'wave' || this.mission || n < M.AIM_FROM || p.dead || this.mech || this.stopT > 0) return; if ((this.aimT = (this.aimT ?? 9) - dt) > 0) return; this.aimT = M.aimEvery(n) * (0.85 + Math.random() * 0.3);
    let e = null, bd = 22; for (const x of this.enemies) { if (x.state !== 'inside' || x.def.static || x.vis < 0.5 || x.under) continue; const d = dist2d(x.pos.x - p.pos.x, x.pos.z - p.pos.z) - (x.lead ? 6 : 0); if (d < bd) { bd = d; e = x; } } if (!e) { this.aimT = 2; return; }
    this.shout(e, 'Te apunta', '#ff5a5a'); this.ringFx(p.pos.x, 0.15, p.pos.z, 0xff3a3a, 2.2, 0.4); this.sound.blip?.(880, 0.12, 0.07, 'square', 1); const r = 1.45;
    for (let i = 0; i < 3; i++) this.after(i * 0.5, () => { if (this.phase !== 'wave' || p.dead) return; const x = p.pos.x, z = p.pos.z; if (i === 0 && this.enemies.includes(e)) this.lightning([new THREE.Vector3(e.pos.x, 1, e.pos.z), new THREE.Vector3(x, 0.8, z)], 0xff5a5a); this.hz.circle(x, z, r, 0.85, () => {}, 0xff3a3a); this.after(0.55, () => { if (this.phase !== 'wave') return; const m = new THREE.Mesh(V.BOX, V.mat(0xff8a6a, 0xff3010)); m.scale.set(0.16, 0.16, 1.1); this.hz.fall(x, z, 0.3, m, () => { if (this.phase !== 'wave') return; this.explosionFx(x, z, 1.2, 0xff5a3a, 0.5); this.burst(x, 0.4, z, 0xffb060, 10, 3); if (!p.dead && dist2d(p.pos.x - x, p.pos.z - z) < r) { this.hurtPlayer(this.playerMax() * M.AIM_SHARE / M.marineArmor(this.save)); this.addShake(0.4); } }, 0xff5a3a); }); });
  }
  // Something drags you (or a robot) towards it: a rope you can see, half a second of pull, and a roll cuts it. Until December 2026 it moved you
  // a third of the way in one frame, several creatures one after another: it looked like teleporting. Never twice in three seconds.
  tug(who, e) {
    const d = dist2d(who.pos.x - e.pos.x, who.pos.z - e.pos.z); if (d < 2.5 || d > 12 || this.time - (who.tugAt ?? -9) < 3 || who.dashT > 0 || this.mech) return; who.tugAt = this.time; const you = who === this.player; if (you) { this.floatText('¡TE ARRASTRA! ESQUIVA', who.pos.x, 2, who.pos.z, 'count'); this.sound.alarm?.(); }
    this.hz.custom((h, dt) => { if (h.t > 0.55 || !this.enemies.includes(e) || who.dead || who.dashT > 0 || (!you && !this.robots.includes(who))) { h.done = true; return; } const dx = e.pos.x - who.pos.x, dz = e.pos.z - who.pos.z, l = dist2d(dx, dz); if (l < 1.6) { h.done = true; return; } const v = Math.min(7.5, d * 0.7) * dt / l, nx = who.pos.x + dx * v, nz = who.pos.z + dz * v; if (!this.solidAround(nx, who.pos.z, 0.28)) who.pos.x = nx; if (!this.solidAround(who.pos.x, nz, 0.28)) who.pos.z = nz; if ((h.n = (h.n || 0) + 1) % 3 === 0) this.lightning([new THREE.Vector3(who.pos.x, 0.8, who.pos.z), new THREE.Vector3(e.pos.x, 0.9, e.pos.z)], 0xb07aff); });
  }
  specials(e, dt) {
    const def = e.def, p = this.player;
    e.t2 = (e.t2 || 0) + dt;
    if (def.slam && e.t2 % 4 < dt) { this.slam(e); this.shout(e, 'Aplasta', '#ff9a3c'); }
    if (def.volley && (e.t3 = (e.t3 || 0) + dt) >= 3) { e.t3 = 0; this.heraldVolley(e); this.shout(e, 'Ráfaga', '#ff6fd8'); }
    if (def.spawns && (e.t4 = (e.t4 || 0) + dt) >= (def.boss ? 6 : 8)) {
      e.t4 = 0; const kind = Array.isArray(def.spawns) ? def.spawns[Math.floor(Math.random() * def.spawns.length)] : def.spawns, n = kind === 'wraith' || kind === 'devourer' ? 2 : kind === 'lancer' ? 3 : 5;
      for (let i = 0; i < n && this.enemies.length < M.MAX_ALIVE; i++) this.spawn({ type: kind }, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)));
      this.burst(e.pos.x, 0.8, e.pos.z, ENEMY_COLOR[e.type], 20, 3); this.shout(e, 'Suelta crías', '#ff9aff');
    }
    if (e.type === 'herald' && !e.summoned && e.hp < e.maxHp / 2) { e.summoned = true; for (let i = 0; i < 8; i++) this.spawn({ type: 'roller' }, e.pos.clone().add(new THREE.Vector3(Math.cos(i * 0.8) * 1.5, 0, Math.sin(i * 0.8) * 1.5))); this.banner('EL HERALDO LLAMA AL ENJAMBRE', ''); }
    // The new giants: pulling everything in, and summoning the other bosses.
    if (def.pull && (e.t13 = (e.t13 || 0) + dt) >= 6) {
      e.t13 = 0; this.shout(e, 'Arrastra', '#b07aff'); this.ringFx(e.pos.x, 0.5, e.pos.z, 0x7a40ff, 12, 1); this.addShake(0.4);
if (!p.dead) this.tug(p, e, dt); for (const r of this.robots) this.tug(r, e, dt);
    }
    if (def.summonboss && (e.t14 = (e.t14 || 0) + dt) >= 20 && this.enemies.length < M.MAX_ALIVE) {
      e.t14 = 0; const pool = M.BOSS_ORDER.filter(b => b !== e.type && M.ENEMIES[b].from < def.from), b = pool[Math.floor(Math.random() * pool.length)];
      if (b) { const c = this.spawn({ type: b }, e.pos.clone().add(new THREE.Vector3(2, 0, 2))); c.state = 'inside'; }
    }
    if (def.meteorcall && !this.mission && (e.t9 = (e.t9 || 0) + dt) >= 14) {
      e.t9 = 0; const free = Object.keys(M.CORRIDORS).filter(id => M.builtAreas(this.save).includes(id) && !this.rubble.has(id));
      if (free.length) this.meteorStrike(free[Math.floor(Math.random() * free.length)]);
    }
    if (def.blackout && (e.t10 = (e.t10 || 0) + dt) >= 8) {
      e.t10 = 0; this.shout(e, 'Apagón', '#7a9aff'); this.ringFx(e.pos.x, 0.6, e.pos.z, 0x7a40ff, 9, 0.8); this.flashScreen('#200040', 0.4); this.addShake(0.3);
      for (const st of this.structures) if (!st.dead && dist2d(st.x - e.pos.x, st.z - e.pos.z) < 9) st.off = 3.5;
      for (const r of this.robots) if (dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < 9) r.off = 2.5;
    }
    // The Church: sermons turn a robot against you for a while; the inquisitor scrambles your controls.
    if (def.converts && (e.t11 = (e.t11 || 0) + dt) >= 9) {
      const r = this.robots.filter(o => !(o.converted > 0) && dist2d(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 6).sort((a, b) => dist2d(a.pos.x - e.pos.x, a.pos.z - e.pos.z) - dist2d(b.pos.x - e.pos.x, b.pos.z - e.pos.z))[0];
      if (r) { e.t11 = 0; this.shout(e, 'Convierte un robot', '#ffe066'); r.converted = 6 * Math.pow(0.8, this.save.research.fe || 0); this.ringFx(r.pos.x, 0.8, r.pos.z, 0xffe066, 1.6, 0.6); this.toast(`${this.robotLabel(r)} ha escuchado el sermón: ¡ataca tus torretas!`); }
    }
    if (def.excommunicates && (e.t12 = (e.t12 || 0) + dt) >= 11 && !p.dead && dist2d(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < 9) {
      e.t12 = 0; p.confused = 3; this.vignette('255,230,120', 0.5); this.ringFx(p.pos.x, 1, p.pos.z, 0xffe066, 1.4, 0.5); this.whisper('INQUISIDOR: …arrodíllate ante el cristal…');
    }
    if (def.singer && (e.t5 = (e.t5 || 0) + dt) >= 1) {
      e.t5 = 0; const r = def.boss ? 30 : 5; if (Math.random() < 0.3) this.shout(e, 'Cura a los suyos', '#6dff9c');
      for (const o of this.enemies) if (o !== e && !o.def.boss && dist2d(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < r) { this.cureFoe(o, 0.04); o.sung = 1.5; }
      if (Math.random() < 0.5) this.ringFx(e.pos.x, 1.2, e.pos.z, 0xd070ff, Math.min(r, 6), 0.6);
    }
    if (def.freezer && (e.t6 = (e.t6 || 0) + dt) >= 5) {
      e.t6 = 0; this.shout(e, 'Congela torretas', '#bff4ff'); this.ringFx(e.pos.x, 0.3, e.pos.z, 0xd0faff, 2.6, 0.5);
      for (const s of this.structures) if (!s.dead && dist2d(s.x - e.pos.x, s.z - e.pos.z) < 2.6) { s.off = 4; this.burst(s.x, 0.6, s.z, 0xd0faff, 6, 1.5); }
      for (const r of this.robots) if (dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < 2.6) r.off = 4;
    }
    if (def.lighteater) for (const l of this.lamps) if (!l.off && dist2d(l.x - e.pos.x, l.z - e.pos.z) < 4) { this.shout(e, 'Se come la luz', '#ffb060'); l.off = true; l.pool.visible = false; this.burst(l.x, 0.8, l.z, 0xffb060, 10, 2); }
    if (def.blink && (e.t7 = (e.t7 || 0) + dt) >= 3.2) {
      e.t7 = 0; this.shout(e, 'Se teletransporta', '#9ff6ff'); const step = this.stepAlong(e, this.airField); if (step) {
        let to = { x: step.x, z: step.z }; for (let i = 0; i < 3; i++) { const fake = { pos: new THREE.Vector3(to.x, 0, to.z) }; const nxt = this.stepAlong(fake, this.airField); if (!nxt) break; to = nxt; }
        this.burst(e.pos.x, 0.9, e.pos.z, 0x9ff6ff, 12, 2); e.pos.set(to.x, 0, to.z); e.blinkT = 0.25; this.burst(e.pos.x, 0.9, e.pos.z, 0x9ff6ff, 12, 2);
      }
    }
    if (def.charge && (e.t8 = (e.t8 || 0) + dt) >= 7 && !p.dead) {
      e.t8 = 0; e.charging = 1.2; e.chargeDir = new THREE.Vector3(p.pos.x - e.pos.x, 0, p.pos.z - e.pos.z).normalize(); this.banner(`${def.name.toUpperCase()} EMBISTE`, '', 'boss');
    }
    if (e.charging > 0) {
      e.charging -= dt; const nx = e.pos.x + e.chargeDir.x * 8 * dt, nz = e.pos.z + e.chargeDir.z * 8 * dt;
      if (this.floor.has(M.tileKey(Math.round(nx), Math.round(nz))) && !M.isCoreTile(Math.round(nx), Math.round(nz))) { e.pos.x = nx; e.pos.z = nz; } else e.charging = 0;
      e.dir.copy(e.chargeDir); if (Math.random() < dt * 20) this.areaDamage(e.pos.x, e.pos.z, 1.6, e.dmg * 0.4);
    }
  }
  // ---------------- Frigates from other players ----------------
  get fr() { return this.frState ||= { tab: 'enviar', target: null, wave: null, cargo: { bombs: 1 } }; }
  frTarget() { return (this.raids?.targets || []).find(t => t.name === this.fr.target) || null; }
  async sendFrigate() {
    const t = this.frTarget(), frigate = M.normaliseFrigate(this.fr.cargo), price = frigate ? M.frigateCost(frigate, clamp(this.fr.wave ?? t?.window.min ?? 1, t?.window.min ?? 1, t?.window.max ?? 1)) : 0;
    if (this.mission || this.phase !== 'build') { this.toast('Las fragatas se mandan entre oleadas, desde tu estación.'); return; } // in a mission the scrap is not yours (it is put back on return)
    if (!t || !frigate) { this.toast('Elige a quién y carga la fragata.'); return; }
    if (this.save.scrap < price) { this.toast('Te falta chatarra para esa fragata.'); return; }
    const wave = clamp(this.fr.wave ?? t.window.min, t.window.min, t.window.max);
    try {
      const r = await this.api.raids({ action: 'send', to: t.name, wave, frigate });
      this.save.scrap -= r.cost ?? price; this.unlock('corsario'); this.sound.build(); this.toast(`Fragata en camino: llegará a ${t.name} en su oleada ${wave}.`);
      this.fr.launchT = performance.now(); this.fr.sent = { ...this.fr.cargo }; this.updateHud(true); this.persist(true); if (this.panel === 'fragatas') this.openPanel('fragatas');
      setTimeout(() => { this.fr.launchT = 0; this.fr.sent = null; this.fr.tab = 'enviadas'; this.loadRaids(); }, 1900);
    } catch (e) { this.toast(e.message || 'No se pudo mandar la fragata.'); }
  }
  async claimRaid(id) {
    if (this.mission || this.phase !== 'build') { this.toast('El botín se cobra entre oleadas, en tu estación.'); return; }
    if (this.claiming?.has(id)) return; (this.claiming ||= new Set()).add(id);
    try { const r = await this.api.raids({ action: 'claim', id }); const raid = (this.raids?.outgoing || []).find(x => x.id === id); this.save.scrap += r.reward || 0; this.save.shards += r.shards || 0; if (raid?.result?.lost) this.unlock('saqueo'); this.floatText(`+${fmt(r.reward || 0)}`, this.player.pos.x, 1.4, this.player.pos.z, 'scrap'); this.updateHud(true); this.persist(true); this.loadRaids(); }
    catch (e) { this.claiming.delete(id); this.toast(e.message || 'No se pudo cobrar.'); }
  }
  cargoIcons(f) { return Object.entries(f || {}).map(([id, l]) => `<span title="${esc(M.CARGO[id]?.name || id)}">${fromEmoji(M.CARGO[id]?.icon || '?', '#ff9a6a')}${l}</span>`).join(' '); }
  // The assault dock: whose station, how developed it is against yours, and what you bring.
  assaultHtml() {
    const s = this.save, slots = M.assaultSlots(M.moduleLevel(s, 'asalto'));
    return `<p>Tu lanzadera se acopla a la estación de un amigo, tal y como la tiene ahora, y mandas a tus escuadras contra ella: ${slots} escuadras y dos tandas de refuerzos. Tienes cuatro minutos para tumbar su reactor. A él no le pasa nada: solo le llega el aviso.</p>` +
      (this.raids.targets.map(t => { const k = t.best / Math.max(1, s.best), wait = M.assaultWait(s, t.name), few = t.best < 10;
        return `<div class="dv-raid"><div><b>${esc(t.name)}</b><small>Récord ${fmt(t.best)} · ${t.turrets ?? '?'} torretas · reactor ${t.reactor ?? '?'}</small><p>${k > 1.15 ? 'Más desarrollada que la tuya: difícil, paga más.' : k > 0.7 ? 'Parecida a la tuya.' : 'Menos desarrollada: más fácil, paga menos.'}</p></div>${few ? '<span class="dv-meta">Muy nueva</span>' : wait ? `<span class="dv-meta">En ${wait} oleada${wait > 1 ? 's' : ''}</span>` : `<button type="button" class="dv-btn small primary" data-act="assault" data-arg="${esc(t.name)}" ${this.phase === 'build' ? '' : 'disabled'}>Asaltar</button>`}</div>`; }).join('') || '<p class="dv-meta">No hay más jugadores todavía.</p>');
  }
  async assaultGo(name) {
    if (this.phase !== 'build' || this.mission || this.raid || this.assaulting || !M.moduleLevel(this.save, 'asalto') || M.assaultWait(this.save, name)) return;
    this.assaulting = true; let base = null;
    try { this.persist(true); await this.saving; base = await this.api.base(name); } catch (e) { this.toast(e.message || 'No se pudo llegar a esa estación.'); }
    this.assaulting = false; if (!base || this.phase !== 'build' || this.raid) return;
    this.setTool(null); this.cancelMove(); this.selected = null; this.openPanel(null); this.hideMid(); new Assault(this, base).start();
  }
  // A friend came while you were away: told once.
  assaultNews() {
    const l = this.raids?.assaulted || []; if (!l.length) return; this.raids.assaulted = [];
    for (const a of l.slice(0, 3)) this.toast(`${a.from} asaltó tu estación: rompió el ${a.broke} % de tu defensa${a.won ? ' y tumbó tu reactor' : ` y dejó tu reactor al ${a.core} %`}. No has perdido nada.`);
    this.api.raids({ action: 'seen' }).catch(() => {});
  }
  frigateHtml() {
    const s = this.save, R = this.raids;
    if (!this.api.raids) return '<p>Las fragatas solo funcionan en la web.</p>';
    if (!R) { this.loadRaids(); return '<p class="dv-meta">Cargando el hangar…</p>'; }
    const btn = (act, label, c, ok, cls = '', arg = '') => `<button type="button" class="dv-btn small ${cls}" data-act="${act}" ${arg !== '' ? `data-arg="${arg}"` : ''} ${ok ? '' : 'disabled'}>${label}${c ? ` · ${c}` : ''}</button>`;
    const tab = this.fr.tab, tabs = `<div class="dv-mtabs three">${[...(M.moduleLevel(s, 'asalto') ? [['asalto', 'Asaltar']] : []), ['enviar', 'Mandar'], ['enviadas', `Mis fragatas (${R.outgoing.length})`], ['contra', `Contra ti (${R.incoming.length})`]].map(([id, l]) => `<button type="button" class="${tab === id ? 'on' : ''}" data-act="frtab" data-arg="${id}">${l}</button>`).join('')}</div>`;
    const status = r => r.status === 'pending' ? `<em class="warn">en camino a su oleada ${r.wave}</em>` : r.status === 'expired' ? 'no llegó a tiempo (te devuelven el 80 %)' : r.result?.shotDown ? '<em class="bad">la derribaron antes de soltar la carga</em>' : `${r.result?.lost ? '<b class="ok">¡le hizo perder la oleada!</b> ' : ''}destruyó ${r.result?.destroyed || 0} torretas, ${r.result?.robots || 0} robots y ${r.result?.hatches || 0} compuertas`;
    if (tab === 'asalto' && M.moduleLevel(s, 'asalto')) return tabs + this.assaultHtml();
    if (tab === 'enviadas') return tabs + (R.outgoing.map(r => `<div class="dv-raid"><div><b>→ ${esc(r.to)} · oleada ${r.wave}</b><small>${this.cargoIcons(r.frigate)} · costó ${fmt(r.cost)}</small><p>${status(r)}</p></div>${r.status !== 'pending' && !r.claimed && r.reward > 0 ? btn('frclaim', 'Cobrar', cost(r.reward), true, 'primary', String(r.id)) : r.claimed ? '<span class="dv-ok">Cobrado</span>' : ''}</div>`).join('') || '<p class="dv-meta">Aún no has mandado ninguna.</p>') + `<div class="dv-actions">${btn('frrefresh', 'Actualizar', '', true)}</div>`;
    if (tab === 'contra') return tabs + '<p class="dv-meta">Sabes lo que viene: prepárate. Si la derribas antes de 8 segundos, su carga no hace nada (y te llevas un logro).</p>' +
      (R.incoming.map(r => `<div class="dv-raid in"><div><b>← ${esc(r.from)} · llega en tu oleada ${r.wave}</b><small>${this.cargoIcons(r.frigate)}</small><p>${Object.keys(r.frigate).map(id => esc(M.CARGO[id].name)).join(', ')}</p></div></div>`).join('') || '<p>No viene nada contra ti. De momento.</p>') +
      (R.received?.length ? `<h4>Las que ya pasaron</h4>${R.received.map(r => `<div class="dv-raid"><div><b>${esc(r.from)} · oleada ${r.wave}</b><small>${this.cargoIcons(r.frigate)}</small><p>${status(r)}</p></div></div>`).join('')}` : '');
    if (s.best < M.FRIGATE_WAVE) return tabs + `<p>Podrás mandar fragatas cuando tu récord llegue a la oleada ${M.FRIGATE_WAVE}.</p>`;
    const t = this.frTarget(), wave = t ? clamp(this.fr.wave ?? t.window.min, t.window.min, t.window.max) : null, frigate = M.normaliseFrigate(this.fr.cargo), price = frigate && wave ? M.frigateCost(frigate, wave) : 0, eff = t ? M.frigateEffects(this.fr.cargo, wave) : null;
    const preview = { hull: () => `${fmt(eff.hp)} de vida`, bombs: () => eff.bombs ? `${eff.bombs.count} bombas de ${fmt(eff.bombs.dmg)}` : '', raiders: () => eff.raiders ? `${eff.raiders.count} piratas ×${eff.raiders.k.toFixed(1)}` : '', sentries: () => eff.sentries ? `${eff.sentries.count} torretas ×${eff.sentries.k.toFixed(1)}` : '', frenzy: () => eff.frenzy ? `Vítreos ×${eff.frenzy.k.toFixed(1)} en ${eff.frenzy.radius.toFixed(0)} casillas` : '', emp: () => eff.emp ? `${eff.emp.secs} s sin torretas en ${eff.emp.radius.toFixed(0)} casillas` : '' };
    return tabs + `<h4>1 · A quién</h4><div class="dv-zones">${R.targets.map(p => `<button type="button" class="dv-zone ${this.fr.target === p.name ? 'on' : ''}" data-act="frtarget" data-arg="${esc(p.name)}">${esc(p.name)} · va por la ${fmt(p.wave + 1)} · récord ${fmt(p.best)}</button>`).join('') || '<p class="dv-meta">No hay más jugadores todavía.</p>'}</div>
      ${t ? `<h4>2 · En qué oleada suya llega</h4><div class="dv-lvlpick">${btn('frwave', '−5', '', wave > t.window.min, '', '-5')}${btn('frwave', '−1', '', wave > t.window.min, '', '-1')}<b>Oleada ${wave}</b>${btn('frwave', '+1', '', wave < t.window.max, '', '1')}${btn('frwave', '+5', '', wave < t.window.max, '', '5')}</div><p class="dv-meta">Entre la ${t.window.min} y la ${t.window.max}. Cuanto más lejos, más fuerte llega (su oleada pesa más) y más tiempo tiene para verla venir.${M.isThreatJump(wave) ? ' <b>Es un salto de amenaza: momento perfecto.</b>' : ''}</p>
      ${this.frigatePreviewHtml(t, wave, eff)}<h4>3 · Qué lleva</h4><div class="dv-cargo">${Object.entries(M.CARGO).map(([id, c]) => { const l = this.fr.cargo[id] || 0; return `<div class="dv-cargorow ${l ? 'on' : ''}"><span class="ic">${fromEmoji(c.icon, '#ff9a6a')}</span><div class="who"><b>${esc(c.name)}</b><small>${esc(c.text)}</small>${l ? `<small class="fx">${preview[id]()}</small>` : ''}</div><div class="lv">${btn('frcargo', '−', '', l > 0, '', `${id}:-1`)}<b>${l}</b>${btn('frcargo', '+', '', l < c.max, '', `${id}:1`)}</div><span class="val">${l && wave ? cost(M.cargoCost(id, l, wave)) : '—'}</span></div>`; }).join('')}</div>
      <div class="dv-launch"><div><small>PRECIO TOTAL</small><b>${cost(price)}</b><span>Si pierde la oleada: recuperas 1,5× y le robas hasta un 20 % de su chatarra y un 15 % de sus esquirlas. Si la derriba, se queda él con lo que pagaste. Una fragata por oleada y solo en su primer intento.</span></div>${btn('frsend', 'Lanzar fragata', '', Boolean(frigate) && s.scrap >= price, 'primary')}</div>` : '<p class="dv-meta">Elige primero a quién atacar.</p>'}`;
  }
  // What the frigate will do, with the ship itself (its cargo on board) turning in a small 3D view.
  frigatePreviewHtml(t, wave, eff) {
    const cargo = this.fr.sent || this.fr.cargo, seq = [];
    if (eff.bombs) seq.push(`💣 ${eff.bombs.count} bombas de ${fmt(eff.bombs.dmg)} contra sus torretas`);
    if (eff.raiders) seq.push(`🏴‍☠️ ${eff.raiders.count} piratas bajan por la rampa (×${eff.raiders.k.toFixed(1)})`);
    if (eff.sentries) seq.push(`🤖 ${eff.sentries.count} cápsulas de torreta (×${eff.sentries.k.toFixed(1)})`);
    if (eff.frenzy) seq.push(`🔥 furia: sus Vítreos ×${eff.frenzy.k.toFixed(1)} en ${eff.frenzy.radius.toFixed(0)} casillas`);
    if (eff.emp) seq.push(`⚡ EMP: ${eff.emp.secs} s sin torretas en ${eff.emp.radius.toFixed(0)} casillas`);
    const spec = `frigate:${JSON.stringify(Object.fromEntries(Object.entries(cargo).map(([k, v]) => [k, Math.min(4, v)])))}`;
    return `<div class="dv-frpv ${this.fr.launchT ? 'launch' : ''}"><div class="dv-frpv-view" data-portrait="panel" data-pv="${esc(spec)}">${this.fr.launchT ? '<b class="dv-frpv-go">¡EN CAMINO!</b>' : ''}</div>
      <div class="dv-frpv-info"><small>VISTA PREVIA · ASÍ LLEGA</small><b>${esc(t.name)} · su oleada ${wave}</b><ol>
      <li>Sale del espacio y se acopla sobre uno de sus hangares. Él la ve venir (una diana roja).</li>
      <li>Tiene <b>${fmt(eff.hp)}</b> de vida y 8 s antes de abrir la bodega: si la derriba, se estrella y se queda lo que pagaste.</li>
      <li>Si aguanta, baja y aborda: ${seq.length ? seq.join(' · ') : 'sin carga todavía'}.</li><li>Después despega y vuelve.</li></ol></div></div>`;
  }
  buildPortrait(spec) {
    const [kind, ...rest] = spec.split(':'), arg = rest.join(':');
    if (kind === 'frigate') {
      let cargo = {}; try { cargo = JSON.parse(arg); } catch {}
      const obj = V.frigateShip(cargo); obj.userData.parts.b.position.y = 0;
      return { obj, view: { dir: [1, 1.15, 1.3], zoom: 0.8 }, anim: (o, t) => {
        const P = o.userData.parts, k = this.fr.launchT ? Math.min(1, (performance.now() - this.fr.launchT) / 1500) : 0;
        o.rotation.y = k ? o.rotation.y : t * 0.45; V.animateFrigate(o, t, k ? 0 : (Math.sin(t * 0.9) + 1) * 0.35);
        P.b.position.set(0, Math.sin(t * 2) * 0.08 + k * k * 3, k * k * 26); P.b.rotation.x = -k * 0.3; if (k) P.engines.forEach(e => e.scale.setScalar(1.6 + Math.random()));
      } };
    }
    if (kind === 'rifle') { const [b, m, sc, c] = arg.split(','), obj = rifleModel({ b, m, s: sc, c }); return { obj, view: { dir: [1, 0.42, 0.28], zoom: 0.62 }, anim: (o, t) => { o.rotation.y = Math.sin(t * 0.45) * 0.9; o.rotation.x = Math.sin(t * 0.3) * 0.08; animateRifle(o, t); } }; }
    if (kind === 'marine') { const obj = marineBody(Number(arg.split(':')[0]) || 0); return { obj, view: { dir: [0.55, 0.3, 1.35], zoom: 0.74 }, anim: (o, t) => { o.rotation.y = Math.sin(t * 0.6) * 0.8; V.animateMarine(o, t, false, false); marineExtras(o, t, false); } }; }
    if (kind === 'merc') { const id = arg.split(':')[0], obj = hero(id); return { obj, view: { dir: [0.5, 0.35, 1.4], zoom: 0.72 }, anim: (o, t) => { o.rotation.y = Math.sin(t * 0.5) * 0.7; const c = t % 5; poseHero(o, t, { act: c > 3.8 ? ['smash', 'slash', 'cast', 'shoot', 'stab'][Object.keys(M.MERCS).indexOf(id)] : null, k: (c - 3.8) / 1.2 }); } }; }
    const [type, how] = arg.split(':'), spin = how === 'spin', obj = OWN_MATS.has(type) ? V.enemy(type) : this.template(type), def = M.ENEMIES[type] || {};
    const fake = { seed: 0.4, vis: 1, unfold: 1, roll: 0, attacking: false, drilling: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), hp: 1, maxHp: 1, def, type };
    return { obj, view: { dir: [0.9, 0.55, 1.3], zoom: spin ? 0.85 : 1 }, anim: (o, t) => { o.rotation.y = spin ? t * 0.55 : Math.sin(t * 0.6) * 0.6; fake.attacking = Math.sin(t * 0.8) > 0.6; try { V.animateEnemy(o, type, t, fake); } catch {} } };
  }
  // ---------------- What is new ----------------
  // A card for each new thing (a creature, research you can start, a mechanic): it stays until you read it, one at a time.
  queueNews() {
    if (this.mission || this.phase !== 'build' || !this.save) return;
    if (!Array.isArray(this.save.known)) this.save.known = M.seedKnown(this.save);
    const have = new Set(this.newsQ.map(c => c.id));
    for (const c of M.newsFor(this.save)) if (!have.has(c.id)) this.newsQ.push(c);
    this.renderNews();
  }
  newsDone(count) {
    const done = this.newsQ.splice(0, count); if (!done.length) return;
    const known = new Set(this.save.known || []); for (const c of done) for (const id of c.ids || [c.id]) known.add(id);
    this.save.known = [...known]; this.persist(); this.renderNews();
  }
  newsHtml(c, i, total, mini = false) {
    const LABEL = { sector: 'RUMBO NUEVO', hito: 'HITO EN ESTA OLEADA', enemy: 'NUEVO ENEMIGO', boss: 'NUEVO JEFE', research: 'INVESTIGACIÓN DISPONIBLE', mutation: 'MUTACIÓN NUEVA', hatch: 'BRECHA NUEVA', event: 'NOVEDAD', call: 'RADIO', mission: 'MISIÓN NUEVA', module: 'MÓDULO NUEVO', theme: 'OLEADA TEMÁTICA', era: 'ERA NUEVA', relic: 'RELIQUIA' };
    const foe = c.kind === 'enemy' || c.kind === 'boss';
    const body = foe ? `<div class="dv-news-main"><div class="dv-news-pv" data-portrait="${mini ? 'mid' : 'news'}" data-pv="enemy:${c.type}"></div><div><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div></div>
        ${c.traits?.length ? `<ul class="dv-traits">${c.traits.slice(0, mini ? 2 : 5).map(t => `<li><b>${esc(t.label)}</b><span>${esc(t.tip)}</span></li>`).join('')}</ul>` : ''}
        ${mini ? `<p class="dv-meta">Acaba de aparecer.</p><button type="button" class="dv-btn small" data-act="bpick" data-arg="${c.type}">${icon('skull', '#ff6fd8')} Verlo en el bestiario (I)</button>` : `<p class="dv-meta">${c.count ? `En la próxima oleada vienen ${fmt(c.count)}.` : c.maybe ? 'Nadie sabe cuándo saldrá.' : 'Llega en la próxima oleada.'} Se queda en el bestiario (tecla I) y en la Bitácora.</p>`}`
      : c.kind === 'hito' ? `<div class="dv-news-main"><div class="dv-news-pv" data-portrait="news" data-pv="enemy:${c.type || M.setPieceFor(this.save.wave + 1)?.base || 'colossus'}"></div><div><h3>${esc(c.title)}</h3><p class="dv-hsub">«${esc(c.sub)}»</p></div></div><p>${esc(c.text)}</p>${c.attacks?.length ? `<ul class="dv-traits">${c.attacks.map(a => `<li><b>${esc(a)}</b></li>`).join('')}</ul>` : ''}`
      : c.kind === 'research' ? `<h3>${esc(c.title)}</h3><ul class="dv-newsres pics">${c.items.slice(0, 6).map(r => `<li><i>${labUi(r.id).icon}</i><b>${esc(r.name)}</b><span>${esc(r.text)}</span></li>`).join('')}</ul>${c.items.length > 6 ? `<p class="dv-meta">y ${c.items.length - 6} más en el laboratorio.</p>` : ''}`
      : `<div class="dv-news-main"><span class="dv-logpic big">${c.kind === 'module' && M.MODULES[c.id.split(':')[1]] ? thumb(`machine:${c.id.split(':')[1]}`) : pieceOf(c.id) ? thumb(`turret:${pieceOf(c.id)}`) : icon(...entryIcon(c))}</span><div><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div></div>`;
    const acts = mini ? '<button type="button" class="dv-btn small primary" data-act="newsclose">Entendido</button>'
      : `<button type="button" class="dv-btn small primary" data-act="newsok">${i + 1 < total ? 'Siguiente' : 'Entendido'}</button>${c.kind === 'research' ? '<button type="button" class="dv-btn small" data-act="panel" data-arg="lab">Abrir el laboratorio (L)</button>' : ''}${total > 1 ? `<button type="button" class="dv-btn small" data-act="newsall">Cerrar todo (${total})</button>` : ''}`;
    return `<header><small>${LABEL[c.kind] || 'NOVEDAD'}</small>${total > 1 ? `<span>${i + 1} / ${total}</span>` : ''}</header>${body}${!mini && !foe ? '<p class="dv-meta">Se guarda en la Bitácora (en la columna de la izquierda).</p>' : ''}<div class="dv-actions">${acts}</div>`;
  }
  renderNews() {
    let el = this.stage.querySelector('.dv-news:not(.mini)'); const c = this.phase === 'build' ? this.newsQ[0] : null;
    if (!c) { el?.remove(); return; }
    const key = `${c.id}|${this.newsQ.length}`; if (el?.dataset.key === key) return;
    // A card that cannot be drawn is skipped: it must never stop the game.
    let html = ''; try { html = this.newsHtml(c, 0, this.newsQ.length); } catch (e) { console.error(e); this.newsDone(1); return; }
    if (!el) { el = document.createElement('div'); el.className = 'dv-news'; this.stage.querySelector('.dv-hud').append(el); }
    el.dataset.key = key; el.className = `dv-news k-${c.kind}`; el.innerHTML = html;
    if (c.kind === 'boss' || c.kind === 'enemy') this.sound.ui();
  }
  // A creature that shows up in the middle of a wave without warning (boardings, frigate cargo, summons): a smaller card that
  // stays a good while so you can read it, without stopping the game.
  newsMid(type) {
    const d = M.ENEMIES[type]; if (!d) return;
    this.save.known = [...new Set([...(this.save.known || []), `enemy:${type}`])];
    let el = this.stage.querySelector('.dv-news.mini'); if (!el) { el = document.createElement('div'); this.stage.querySelector('.dv-hud').append(el); }
    el.className = `dv-news mini k-${d.boss ? 'boss' : 'enemy'}`; el.innerHTML = this.newsHtml({ kind: d.boss ? 'boss' : 'enemy', type, title: d.name, text: d.text || '', traits: M.enemyTraits(d) }, 0, 1, true);
    clearTimeout(this.midT); this.midT = setTimeout(() => this.hideMid(), 16000);
  }
  hideMid() { clearTimeout(this.midT); this.stage.querySelector('.dv-news.mini')?.remove(); }
  async loadRaids() { if (!this.api.raids) return; try { this.raids = await this.api.raids(); } catch { this.raids = this.raids || null; } this.assaultNews(); if (this.panel === 'fragatas') this.openPanel('fragatas'); this.renderTools(); if (this.phase === 'build') this.renderNext(); }
  incomingFor(n) { return (this.raids?.incoming || []).filter(r => r.wave === n); }
  // An enemy frigate: a red reticle where it will dock, then it comes in from space, docks over a hangar with its claws out and
  // counts down 8 s with the bay opening. If it survives, it drops lower and boards: bombs fly to your turrets, pirates run
  // down the ramp, turret pods fall, the EMP and the frenzy go off; then it leaves. Shot down, it crashes in flames.
  frigateArrive(raid) {
    const tiles = [...this.floor.values()].filter(t => M.AREAS[t.area]?.wide && !this.decor.has(M.tileKey(t.x, t.z)) && !this.structAt?.has(M.tileKey(t.x, t.z)));
    const t = tiles[Math.floor(Math.random() * tiles.length)]; if (!t) return;
    const eff = M.frigateEffects(raid.frigate, this.save.wave + 1), d = dist2d(t.x, t.z) || 1, ux = t.x / d, uz = t.z / d;
    const mesh = V.frigateShip(raid.frigate), from = { x: t.x + ux * 46, z: t.z + uz * 46 };
    mesh.position.set(from.x, 0, from.z); mesh.rotation.y = Math.atan2(-ux, -uz); mesh.userData.parts.b.position.y = 20; this.scene.add(mesh);
    const flat = (geo, color, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(t.x, 0.05, t.z); this.scene.add(m); return m; };
    const fr = { raid, eff, x: t.x, z: t.z, ux, uz, from, mesh, t: 0, phase: 'approach', open: 0, claw: 1, reticle: flat(new THREE.RingGeometry(1.7, 1.95, 40), 0xff3030, 0.9), shadow: flat(new THREE.CircleGeometry(2.3, 28), 0x000000, 0) };
    const run = { raid, start: this.lossCount(), shotDown: false, deployed: false }; (this.raidRuns ||= []).push(run); fr.run = run;
    this.frigates.push(fr);
    const load = Object.entries(raid.frigate || {}).filter(([id, l]) => l > 0 && M.CARGO[id]).map(([id, l]) => `${M.CARGO[id].name} ${l}`).join(' · ');
    this.sound.alarm(); this.autoFocus(t.x, t.z, 6, true); this.vignette('255,40,40', 0.5);
    this.cinematic({ title: 'FRAGATA ENEMIGA', sub: `${raid.from} te manda una fragata. Derríbala antes de que abra la bodega (8 s).`, kind: 'boss', secs: 3 });
    this.whisper(`VERA: Fragata de ${raid.from} en aproximación. Lleva: ${load || 'nada a la vista'}.`);
    this.note(`Llega la fragata de ${raid.from}`, 'warn');
  }
  frigateDock(fr) {
    fr.phase = 'hover'; fr.t = 0; this.scene.remove(fr.reticle); fr.reticle = null;
    this.addShake(0.5); this.sound.boom(); this.ringFx(fr.x, 0.1, fr.z, 0xff4a4a, 3.6, 0.8); this.burst(fr.x, 0.2, fr.z, 0x8796a8, 30, 4);
    if (this.phase !== 'wave') return;
    const e = this.spawn({ type: 'frigate' }, new THREE.Vector3(fr.x, 0, fr.z));
    this.scene.remove(e.mesh); e.mesh = fr.mesh; e.dir.set(-fr.ux, 0, -fr.uz);
    e.state = 'inside'; e.hp = e.maxHp = fr.eff.hp; e.raid = fr.raid; e.eff = fr.eff; e.deployT = 8; e.fr = fr; e.run = fr.run; fr.e = e;
  }
  get hz() { return this._hz ||= new SP.Hazards(this); }
  fxRun(dur, step, end, objs = []) { this.fxs.push({ t: 0, dur, step, end, objs }); }
  updateFx(dt) {
    for (const f of this.fxs) { f.t += dt; const k = Math.min(1, f.t / f.dur); f.step?.(k, dt); if (k >= 1) { f.done = true; for (const o of f.objs) this.scene.remove(o); f.end?.(); } }
    if (this.fxs.length) this.fxs = this.fxs.filter(f => !f.done);
  }
  updateFrigates(dt) {
    const now = performance.now() / 1000;
    for (const fr of this.frigates) {
      fr.t += dt; const m = fr.mesh, P = m.userData.parts, b = P.b, engines = () => { if (Math.random() < dt * 40) this.burst(m.position.x + fr.ux * 2.7, b.position.y, m.position.z + fr.uz * 2.7, 0xff7a3a, 2, 1); };
      if (fr.reticle) { fr.reticle.scale.setScalar((1.5 - Math.min(1, fr.t / 3.2) * 0.5) * (1 + Math.sin(fr.t * 10) * 0.06)); fr.reticle.rotation.z += dt * 1.5; fr.reticle.material.opacity = 0.55 + Math.sin(fr.t * 12) * 0.35; }
      if (fr.phase === 'approach') {
        const k = Math.min(1, fr.t / 3.2), e = ease(k);
        m.position.set(lerp(fr.from.x, fr.x, e), 0, lerp(fr.from.z, fr.z, e)); b.position.y = lerp(20, 3, e); b.rotation.z = Math.sin(k * Math.PI) * 0.35; b.rotation.x = -0.25 * (1 - k);
        fr.shadow.material.opacity = 0.45 * k; fr.shadow.scale.setScalar(0.4 + 0.6 * k); engines();
        if (k >= 1) this.frigateDock(fr);
      } else if (fr.phase === 'hover') {
        const e = fr.e; b.position.y = 3 + Math.sin(fr.t * 2.4) * 0.12; b.rotation.z *= 0.9; b.rotation.x *= 0.9;
        if (e) { fr.open = clamp(1 - e.deployT / 8, 0, 1) * 0.45; const c = Math.ceil(e.deployT); if (e.deployT > 0 && c !== fr.count && c <= 5) { fr.count = c; this.floatText(`Bodega en ${c}`, fr.x, 5, fr.z, 'count'); } }
        if (Math.random() < dt * 2) this.ringFx(fr.x, 0.2, fr.z, 0xff4a4a, 1.2 + fr.open * 4, 0.5);
      } else if (fr.phase === 'deploy') {
        b.position.y = lerp(b.position.y, 1.6, Math.min(1, dt * 4)); fr.open = Math.min(1, fr.open + dt * 2); P.ramp.rotation.x = -Math.min(1, fr.t * 2) * 0.85;
        if (Math.random() < dt * 8) this.burst(fr.x + (Math.random() - 0.5) * 3, 0.1, fr.z + (Math.random() - 0.5) * 3, 0x8796a8, 2, 2);
        if (fr.t > 3.4) { fr.phase = 'leave'; fr.t = 0; }
      } else if (fr.phase === 'leave') {
        const k = Math.min(1, fr.t / 2.8); fr.open = Math.max(0, fr.open - dt * 2); P.ramp.rotation.x *= 0.9;
        b.position.y += dt * (1.5 + k * 16); m.position.x += fr.ux * dt * k * 34; m.position.z += fr.uz * dt * k * 34; b.rotation.x = lerp(b.rotation.x, 0.3, dt * 2);
        const want = Math.atan2(fr.ux, fr.uz); let diff = want - m.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); m.rotation.y += diff * Math.min(1, dt * 3);
        fr.shadow.material.opacity = Math.max(0, 0.45 - k * 0.7); engines(); if (k >= 1) fr.done = true;
      } else if (fr.phase === 'crash') {
        const k = Math.min(1, fr.t / 1.5); b.position.y = Math.max(0.3, b.position.y - dt * (1 + k * 7)); b.rotation.z += dt * 2.4; b.rotation.x += dt * 0.7; fr.open = 0.3;
        if (Math.random() < dt * 30) this.burst(m.position.x + (Math.random() - 0.5) * 2, b.position.y + 0.5, m.position.z + (Math.random() - 0.5) * 2, Math.random() < 0.5 ? 0x2b2b30 : 0xff7a3a, 2, 1.2);
        if (Math.random() < dt * 5) this.explosionFx(m.position.x + (Math.random() - 0.5) * 2.5, m.position.z + (Math.random() - 0.5) * 2.5, 0.6, 0xff6a3a, b.position.y);
        if (k >= 1) { this.explosionFx(fr.x, fr.z, 2.6, 0xff4a4a, 0.6); this.burst(fr.x, 0.6, fr.z, 0x5a1e24, 60, 6); this.burst(fr.x, 0.8, fr.z, 0xffb060, 40, 5); this.addShake(1); this.sound.boom(); this.flashScreen('#ffb080', 0.4); fr.done = true; }
      }
      fr.claw = lerp(fr.claw, fr.phase === 'approach' || fr.phase === 'leave' ? 1 : 0, Math.min(1, dt * 5)); P.claws.forEach(c => { c.rotation.z = c.userData.side * fr.claw * 1.3; });
      V.animateFrigate(m, now, fr.open);
      if (fr.done) this.dropFrigate(fr);
    }
    if (this.frigates.some(f => f.done)) this.frigates = this.frigates.filter(f => !f.done);
  }
  dropFrigate(fr) { fr.done = true; for (const o of [fr.mesh, fr.reticle, fr.shadow]) if (o) this.scene.remove(o); }
  // The boarding itself: every piece of the cargo leaves the ship where you can see it.
  frigateBoard(e) {
    const eff = e.eff, fr = e.fr, x = e.pos.x, z = e.pos.z, P = fr.mesh.userData.parts; e.run.deployed = true;
    this.enemies = this.enemies.filter(o => o !== e); fr.phase = 'deploy'; fr.t = 0; fr.e = null;
    this.cinematic({ title: 'ABORDAJE', sub: `La fragata de ${e.raid.from} abre la bodega y suelta la carga.`, kind: 'boss', secs: 2.2 }); this.addShake(0.5); this.sound.alarm();
    this.toast(`La fragata de ${e.raid.from} ha soltado su carga.`); this.note(`La fragata de ${e.raid.from} suelta su carga`, 'bad');
    const bay = () => new THREE.Vector3(fr.mesh.position.x, P.b.position.y - 0.3, fr.mesh.position.z), live = () => this.phase === 'wave';
    if (eff.bombs) this.structures.filter(s => !s.dead && s.type !== 'wall').sort(() => Math.random() - 0.5).slice(0, eff.bombs.count).forEach((s, i) => this.after(0.35 + 0.14 * i, () => {
      if (!live()) return; const prop = P.bombs[i % Math.max(1, P.bombs.length)]; if (prop) prop.visible = false;
      const from = bay(), to = new THREE.Vector3(s.x, 0.3, s.z), m = new THREE.Mesh(V.BOX, V.mat(0x2b3038)); m.scale.set(0.24, 0.24, 0.6); this.scene.add(m);
      this.fxRun(0.45 + from.distanceTo(to) * 0.05, k => { m.position.lerpVectors(from, to, k); m.position.y += Math.sin(k * Math.PI) * 2; m.rotation.x = k * 4; if (Math.random() < 0.6) this.burst(m.position.x, m.position.y, m.position.z, 0xff7a3a, 1, 0.4); },
        () => { if (live() && !s.dead) { this.explosionFx(s.x, s.z, 1.2, 0xff6a3a, 0.6); this.damageStructure(s, eff.bombs.dmg, true); } }, [m]);
    }));
    if (eff.raiders) for (let i = 0; i < eff.raiders.count; i++) this.after(0.8 + 0.2 * i, () => {
      if (!live()) return; let rx = fr.x + fr.ux * 3 + (Math.random() - 0.5) * 1.4, rz = fr.z + fr.uz * 3 + (Math.random() - 0.5) * 1.4;
      if (!this.floor.has(M.tileKey(Math.round(rx), Math.round(rz)))) { rx = fr.x + Math.cos(i) * 1.2; rz = fr.z + Math.sin(i) * 1.2; }
      const r = this.spawn({ type: i % 4 === 3 ? 'raider' : 'pirate' }, new THREE.Vector3(rx, 0, rz)); r.state = 'inside'; r.hp *= eff.raiders.k; r.maxHp *= eff.raiders.k; r.dmg *= eff.raiders.k;
      this.burst(rx, 0.4, rz, 0xff6a3a, 8, 2); this.ringFx(rx, 0.1, rz, 0xff4a4a, 0.8, 0.3);
    });
    if (eff.sentries) for (let i = 0; i < eff.sentries.count; i++) {
      const a = (i / eff.sentries.count) * Math.PI * 2, px = Math.round(x + Math.cos(a) * 2), pz = Math.round(z + Math.sin(a) * 2); if (!this.floor.has(M.tileKey(px, pz))) continue;
      this.after(0.5 + 0.3 * i, () => {
        if (!live()) return; const q = P.pods[i]; if (q) q.visible = false;
        const pod = new THREE.Group(); V.box(pod, 0.7, 0.7, 0.7, 0, 0.35, 0, 0x5a1e24); V.box(pod, 0.76, 0.1, 0.76, 0, 0.72, 0, 0xff4a4a, 0x801010); this.scene.add(pod); const from = bay();
        this.fxRun(0.55, k => { pod.position.set(lerp(from.x, px, k), lerp(from.y, 0, k * k), lerp(from.z, pz, k)); pod.rotation.y = k * 6; },
          () => { if (!live()) return; this.burst(px, 0.3, pz, 0xff4a4a, 16, 3); this.ringFx(px, 0.1, pz, 0xff4a4a, 1.2, 0.4); this.addShake(0.2); const r = this.spawn({ type: 'sentry' }, new THREE.Vector3(px, 0, pz)); r.state = 'inside'; r.hp *= eff.sentries.k; r.maxHp *= eff.sentries.k; r.dmg *= eff.sentries.k; }, [pod]);
      });
    }
    const sphere = (color, radius, dur) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false })); m.position.set(x, 0.5, z); this.scene.add(m); this.fxRun(dur, k => { m.scale.setScalar(Math.max(0.01, radius * ease(k))); m.material.opacity = 0.5 * (1 - k); }, null, [m]); };
    if (eff.frenzy) this.after(1.1, () => { if (!live()) return; this.frenzy = { x, z, ...eff.frenzy }; sphere(0xff2040, eff.frenzy.radius, 0.9); this.ringFx(x, 0.3, z, 0xff3a3a, eff.frenzy.radius, 1); this.vignette('255,30,60', 0.4); for (const t of P.tanks) t.visible = false; });
    if (eff.emp) this.after(1.5, () => { if (!live()) return; sphere(0xb07aff, eff.emp.radius, 0.7); this.ringFx(x, 0.5, z, 0x7a40ff, eff.emp.radius, 0.8); this.flashScreen('#b07aff', 0.3); this.sound.boom(); for (const s of this.structures) if (!s.dead && dist2d(s.x - x, s.z - z) < eff.emp.radius) s.off = eff.emp.secs; });
  }
  lossCount() { const b = this.bb; return b ? { lost: Object.values(b.lost).reduce((t, v) => t + v, 0), robots: b.robots.length, hatches: b.hatches.length } : { lost: 0, robots: 0, hatches: 0 }; }
  updateFrigate(e, dt) {
    if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false);
    if ((e.deployT -= dt) > 0) return;
    if (e.fr) { this.frigateBoard(e); return; }
    this.enemies = this.enemies.filter(o => o !== e); this.scene.remove(e.mesh);
  }
  updateSentry(e, dt) {
    if (e.host && SP.sentryTick(this, e, dt)) return;
    if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false);
    if ((e.cool -= dt) > 0) return;
    const p = this.player, cands = [...this.structures.filter(s => !s.dead).map(s => ({ x: s.x, z: s.z })), ...this.robots.map(r => r.pos), ...(p.dead ? [] : [p.pos])];
    let best = null, bd = e.def.range; for (const c of cands) { const d = dist2d(c.x - e.pos.x, c.z - e.pos.z); if (d < bd) { bd = d; best = c; } }
    if (!best) return; e.cool = 1 / e.def.rate; e.attacking = true;
    const v = new THREE.Vector3(best.x - e.pos.x, 0, best.z - e.pos.z).normalize(); e.dir.copy(v);
    this.shoot(new THREE.Vector3(e.pos.x, 0.7, e.pos.z), v.multiplyScalar(14), e.dmg, 'enemy', 0xff4a4a, 0.7);
  }
  // Tell the server how each frigate of this wave went (the sender sees it and gets their loot).
  resolveRaids(lost) {
    // Called before the wave counter moves on, so the wave being played is save.wave + 1.
    for (const raid of this.incomingFor(this.save.wave + 1)) {
      const run = (this.raidRuns || []).find(r => r.raid.id === raid.id), now = this.lossCount(), st = run?.start || { lost: 0, robots: 0, hatches: 0 };
      const result = { shotDown: Boolean(run?.shotDown), lost, destroyed: Math.max(0, now.lost - st.lost), robots: Math.max(0, now.robots - st.robots), hatches: Math.max(0, now.hatches - st.hatches) };
      // Lost with the frigate on board: the sender loots part of your scrap and shards (also gone from the copy you retry from).
      if (lost && run && !run.shotDown) {
        const loot = M.raidLoot(raid.cost || 0, this.save.scrap, this.save.shards); result.stolen = loot.scrap; result.stolenShards = loot.shards;
        for (const sv of [this.save, this.snapshot].filter(Boolean)) { sv.scrap = Math.max(0, sv.scrap - loot.scrap); sv.shards = Math.max(0, sv.shards - loot.shards); }
        if (loot.scrap || loot.shards) setTimeout(() => this.toast(`${raid.from} te ha saqueado ${fmt(loot.scrap)} de chatarra y ${fmt(loot.shards)} esquirlas.`), 1200);
      }
      this.api.raids?.({ action: 'resolve', id: raid.id, result }).catch(() => {});
    }
    this.raidRuns = []; this.frenzy = null;
    setTimeout(() => this.loadRaids(), 1500);
  }
  updateNest(e, dt) {
    e.t4 = (e.t4 || 0) + dt;
    if (e.t4 >= 4 && this.enemies.length < M.MAX_ALIVE) { e.t4 = 0; for (let i = 0; i < 3; i++) this.spawn({ type: Math.random() < 0.3 ? 'wasp' : 'brood' }, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2))); }
    if (e.flashT > 0 && (e.flashT -= dt) <= 0) V.flash(e.mesh, false);
  }
  feed(e) {
    if (!e.def.grows || e.eaten >= 6) return;
    e.eaten++; e.maxHp *= 1.15; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25); e.dmg *= 1.1; e.scale *= 1.1; e.baseScale = (e.baseScale || 1) * 1.1; e.pulseT = 0.7;
    this.ringFx(e.pos.x, 0.3, e.pos.z, 0xff9a3c, 1.6, 0.4); this.floatText('¡CRECE!', e.pos.x, 1.6, e.pos.z, 'evolve');
    this.burst(e.pos.x, 0.8, e.pos.z, 0xff9a3c, 16, 2);
  }
  shielded(x, z) { let k = 1; if (!this.solarOff && this.shields) for (const s of this.shields) { const q = M.shieldK(s.fu); if (q < k && dist2d(s.x - x, s.z - z) < M.STRUCTURES.shield.range * 2 ** (s.fu || 0)) k = q; } return k; }
  // Damage taken per zone this wave, as a share of what was hit (so a scratched turret and a scratched hatch weigh the same).
  noteHurt(x, z, dmg, max) { if (this.phase !== 'wave' || !(max > 0)) return; const zone = this.zoneOf(x, z) || this.zoneOf(x - Math.sign(x) * 0.6, z - Math.sign(z) * 0.6); if (!zone) return; this.zoneHurt ||= {}; this.zoneHurt[zone] = (this.zoneHurt[zone] || 0) + Math.min(1, dmg / max); }
  damageHatch(h, dmg) {
    // Metal fatigue: the longer they hammer at a hatch in the same wave, the more each blow hurts. Without it, mechanics healed a
    // good hatch faster than a whole wave broke it and the Vítreos stayed outside for ever (waves of eight minutes, reactor intact).
    const now = this.waveT || 0, gap = now - (h.hitAt ?? -99); if (gap < 0) h.siege = 0; else if (gap < 2) h.siege = (h.siege || 0) + gap * (this.pw.has('ariete:asedio') ? 0.5 : 1); h.hitAt = now; dmg *= M.hatchFatigue(h.siege);
    this.noteHurt(h.cx - h.def.nx, h.cz - h.def.nz, dmg, h.maxHp);
    h.hp -= dmg * this.shielded(h.cx, h.cz); h.flashT = 0.06; V.flash(h.mesh, true);
    if (Math.random() < 0.3) this.burst(h.cx + h.def.nx * 0.4, 0.6, h.cz + h.def.nz * 0.4, 0xffe27a, 3, 2);
    if (h.hp <= 0 && !h.broken) {
      h.broken = true; h.hp = 0; this.after(0.05, () => this.pw.hatchDown(h)); if (this.waveStats) this.waveStats.hatchLost = true; if (this.bb) { this.bb.hatches.push(h.def.name); this.note(`Cae la compuerta: ${h.def.name}`, 'bad'); } this.shake = 0.5; this.sound.boom();
      this.explosionFx(h.cx, h.cz, 2.2, 0xffb060, 0.7); this.debris(h.cx - h.def.nx * 0.3, 0.8, h.cz - h.def.nz * 0.3, 0x6a7484, 28, 7); this.vignette('255,120,40', 0.45); this.autoFocus(h.cx, h.cz, 0.8); this.ping(h.cx, h.cz, h.def.name);
      this.whisper(`VERA: Ha caído la compuerta: ${h.def.name}.`);
    }
  }
  emp(e) {
    this.shout(e, 'Apaga torretas', '#49e0d0');
    this.ringFx(e.pos.x, 0.5, e.pos.z, 0x49e0d0, 2.8, 0.5);
    for (const s of this.structures) if (!s.dead && dist2d(s.x - e.pos.x, s.z - e.pos.z) < 2.8) s.off = 2.5;
    for (const r of this.robots) if (dist2d(r.pos.x - e.pos.x, r.pos.z - e.pos.z) < 2.8) r.off = 2.5;
    if (!this.player.dead && dist2d(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z) < 2.8) this.hurtPlayer(e.dmg);
  }
  heraldVolley(e) {
    const target = this.player.dead ? new THREE.Vector3(0, 0, 0) : this.player.pos, base = Math.atan2(target.x - e.pos.x, target.z - e.pos.z);
    for (let i = -5; i <= 5; i++) { const a = base + i * 0.18; this.shoot(new THREE.Vector3(e.pos.x, 1.2, e.pos.z), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(5.5), e.dmg * 0.4, 'enemy', 0xff6fd8, 4); }
    this.ringFx(e.pos.x, 2.2, e.pos.z, 0xff6fd8, 1.6, 0.3);
  }
  damageStructure(s, dmg, raw = false) { if (s.safeT > this.time) return false; if (!raw) dmg *= M.breakK(M.effWave(this.save)); if (!this.pw.blow(s, dmg)) return false; this.noteHurt(s.x, s.z, dmg, s.maxHp); s.hp -= dmg * this.shielded(s.x, s.z); if (this.time - (s.blinkAt ?? -9) > 0.33) { s.blinkAt = this.time; s.flashT = 0.07; V.flash(s.mesh, true); } if (s.hp <= 0 && !s.dead) { this.killStructure(s); return true; } return false; }
  // Barricade abilities (wallPerks): thorns on whoever hits it, an electric shock round it, and a blast when it falls.
  wallStrikeBack(w, e) {
    const p = M.wallPerks(this.save); if (!p.thorns && !p.zap) return;
    if ((w.zapT = (w.zapT || 0) - 1) > 0) return; w.zapT = 0; // at most once per hit
    const shot = M.structureStats('pulse', w.lvl, this.save.research, this.save).dmg;
    if (p.thorns && this.enemies.includes(e)) this.hitEnemy(e, shot * p.thorns, 'turret');
    if (p.zap) { for (const o of [...this.enemies]) if (o.state !== 'approach' && dist2d(o.pos.x - w.x, o.pos.z - w.z) < 1.8) { this.hitEnemy(o, shot * p.zap, 'turret'); o.slow = Math.max(o.slow || 0, 0.8); this.slowCredit(o, 0.8, w); if (o.solo) o.chill = Math.min(M.SOLO_CHILL.max, (o.chill || 0) + 0.5); } if (Math.random() < 0.3) this.ringFx(w.x, 0.4, w.z, 0x9fe8ff, 1.8, 0.15); }
  }
  killStructure(s, silent) {
    if (!silent && s.type === 'wall' && this.phase === 'wave') { const b = M.wallPerks(this.save).boom; if (b) { for (const o of [...this.enemies]) if (o.state !== 'approach' && dist2d(o.pos.x - s.x, o.pos.z - s.z) < 2.5) this.hitEnemy(o, s.maxHp * b * 30, 'turret'); this.explosionFx(s.x, s.z, 2.5, 0xff9a3c, 0.6); } }
    if (!silent && this.phase === 'wave' && M.STRUCTURES[s.type]) this.waveLostValue = (this.waveLostValue || 0) + M.invested(s.type, s.lvl, s.fu);
    if (!silent && this.phase === 'wave' && s.type !== 'wall') this.ping(s.x, s.z, '', '#ff5a5a');
    if (!silent) this.after(0.05, () => { if (s.dead) this.pw.lost(s); });
    s.dead = true; s.hp = 0; s.build = 0; this.scene.remove(s.mesh); if (s.scaf) { this.scene.remove(s.scaf); s.scaf = null; }
    const g = s.mesh = V.wreck(); g.position.set(s.x, 0, s.z); g.userData.cull = 2.5; g.userData.still = true; this.scene.add(g); this.fieldsDirty = true;
    if (!silent && this.bb) { this.bb.lost[s.type] = (this.bb.lost[s.type] || 0) + 1; if (Object.values(this.bb.lost).reduce((t, v) => t + v, 0) <= 3) this.note(`Destruida: ${M.STRUCTURES[s.type].name} (nivel ${s.lvl}) en ${this.zoneName(this.zoneOf(s.x, s.z)) || 'la estación'}`, 'bad'); }
    if (!silent) { this.explosionFx(s.x, s.z, 1.3, 0xff9a3c); this.debris(s.x, 0.6, s.z, 0x5a6474, 10, 5); this.sound.boom(); if (this.selected?.ref === s) this.openPanel('select'); }
  }
  damageMachine(m, dmg) {
    this.noteHurt(m.x, m.z, dmg, m.maxHp); m.hp -= dmg * this.shielded(m.x, m.z); m.flashT = 0.07; V.flash(m.mesh, true);
    if (m.hp <= 0 && !m.dead) { m.dead = true; m.hp = 0; m.mesh.rotation.z = 0.2; this.explosionFx(m.x, m.z, 2.4, 0xff9a3c, 0.8); this.vignette('255,120,40', 0.5); this.sound.boom(); this.ping(m.x, m.z, M.machineName(m.id), '#ff5a5a');
      if (!this.mission && M.MODULES[m.id]) this.save.machines[m.id] = 0;
      this.toast(m.id === 'oxigeno' ? `¡El purificador de oxígeno ha caído! Te quedan ${M.OXYGEN_SECS} s de aire: repáralo (tus mecánicos van ya).` : `¡${M.machineName(m.id)} averiado! No funcionará hasta que lo repares.`); if (m.id === 'oxigeno') this.whisper('VERA: Purificador caído. El aire se acaba. Repáralo en cuanto no haya Vítreos cerca.'); return true; }
    return false;
  }
  damageRobot(r, dmg, raw = false) {
    if (this.godFlag('robotgod')) return false;
    if (!raw) dmg *= M.breakK(M.effWave(this.save)); dmg *= GE.domed(this, r.pos.x, r.pos.z); if (!this.pw.blow(r, dmg)) return false;
    this.noteHurt(r.pos.x, r.pos.z, dmg, r.maxHp); r.hp -= dmg * this.shielded(r.pos.x, r.pos.z); r.flashT = 0.07; V.flash(r.mesh, true);
    if (r.hp <= 0 && this.robots.includes(r) && this.pw.robotDown(r)) return false;
    if (r.hp <= 0 && this.robots.includes(r)) { if (this.bb) { this.bb.robots.push(this.robotLabel(r)); this.note(`Cae ${this.robotLabel(r)}`, 'bad'); } if (!this.mission && !r.garrison) { if (this.phase === 'wave') this.waveLostValue = (this.waveLostValue || 0) + M.robotInvested(r.type, r.lvl, r.spec); (this.fallen ||= []).push({ type: r.type, lvl: r.lvl, spec: r.spec, name: r.name, age: 0, mode: r.mode, zone: r.zone, post: { ...r.post } }); if (this.fallen.length > M.FALLEN_MAX) this.fallen.shift(); } r.absorbing = false; this.scene.remove(r.mesh); this.robots = this.robots.filter(x => x !== r); this.explosionFx(r.pos.x, r.pos.z, 1.2, 0xd5dde6); this.debris(r.pos.x, 0.6, r.pos.z, 0x8796a8, 10, 4); this.sound.boom(); this.toast(`Has perdido un robot (${M.ROBOTS[r.type].name}).`); if (this.selected?.ref === r) { this.selected = null; this.openPanel(null); } return true; }
    return false;
  }
  // Slowing counts in the analysis like damage does: seconds of slow put on Vítreos (a horde copy counts as its share, a boss ×4).
  slowCredit(e, secs, by = this.by) { if (!by || this.mission || this.phase !== 'wave') return; const v = secs * (e.hk || 1) * (e.def.boss ? 4 : 1); by.wslow = (by.wslow || 0) + v; by.slw = (by.slw || 0) + v; }
  // One of a pack that goes for the reactor (deriva-model.js, addPacks): its shell, its mark on the floor and, with the first of each pack, the warning.
  packIn(e, mesh) {
    e.pack = true; e.give = M.PACK.burst; e.speedK *= M.PACK.speed; V.eliteAura(mesh, e.def.radius + 0.25, 0xff7a2a); if (this.waveT - (this.packAt ?? -99) < 6 && this.waveT >= this.packAt) return;
    this.packAt = this.waveT; const h = e.hatch?.def, at = e.entry || e.pos; this.ping(at.x, at.z, 'Manada', '#ff7a2a'); this.note(`Una manada va al reactor${h ? ` por ${h.name}` : ''}`, 'warn'); this.sound.blip(150, 0.5, 0.12, 'sawtooth', 0.6);
    this.whisper(`VERA: «Manada directa al reactor${h ? ` por ${h.name}` : ''}. Las torretas apenas le abren la coraza: ${this.save.wave < 460 ? 'frénala con frío o páralos tú, tus disparos y habilidades sí la atraviesan' : 'páralos tú'}.»`);
  }
  hitEnemy(e, dmg, source) {
    if (e.hp <= 0) return;
    if (e.inv > 0 && source !== 'god') { if (Math.random() < 0.1) this.burst(e.pos.x, 1.2, e.pos.z, 0x9ff6ff, 2, 1.5); return; }
    // Phasing Vítreos are out of reach while they flicker (except for the god one-shot).
    if (e.mut === 'phasing' && e.phaseT < 1.2 && source !== 'god') { if (Math.random() < 0.05) this.burst(e.pos.x, 0.8, e.pos.z, MUT_COLOR.phasing, 2, 1.5); return; }
    if (this.godFlag('oneshot') && source !== 'self' && source !== 'god') dmg = e.hp * 10 / (1 - Math.min(0.8, e.armor));
    if (this.wearT > 0) dmg *= M.wearK(this.wearT - (e.def.boss ? M.WEAR.boss : 0));
    if (e.rush) dmg *= M.CHARGE.hurt; if (this.rules.run) dmg *= this.rules.hit(source);
    if (e.def.human || e.def.frigate) dmg *= 1 + 0.25 * (this.save.research.antiabordaje || 0);
    if (this.bb) { const k = source === 'turret' ? 'turret' : source === 'robot' ? 'robot' : source === 'ally' ? 'ally' : ['player', 'grenade', 'orbital', 'nova', 'giant', 'ball'].includes(source) ? 'player' : null; if (k) this.bb.dmg[k] += Math.min(dmg, e.hp); }
    dmg *= this.pw.hit(e, source, this.by) * (e.def.freak ? FR.hitK(e) : 1);
    const ad = this.save.adapt; if (ad && ad.wave === this.save.wave + 1 && !this.mission) { if (source === 'turret' && ad.turret) dmg *= ad.turret; if (source === 'robot' && ad.robot) dmg *= ad.robot; }
    if ((source === 'turret' || source === 'robot') && this.by?.type && !this.mission) dmg *= M.learnResist(this.save, this.by.type);
    // Electrified (arco), marked (pulso): everything else bites deeper. Never to what their own kind does.
    if (e.brittleT > 0 && this.by?.type !== 'arc') dmg *= 1 + M.EVOLUTIONS.arc.vuln; if (e.markT > 0 && this.by?.type !== 'pulse') dmg *= 1.15;
    if (!e.def.shieldaura && this.auras?.length && this.auras.some(a => a !== e && dist2d(a.pos.x - e.pos.x, a.pos.z - e.pos.z) < 3)) { dmg *= 0.5; if (Math.random() < 0.04) this.burst(e.pos.x, 0.9, e.pos.z, 0x9fe8ff, 2, 1.2); }
    if (e.mut === 'chained' && source !== 'chain' && source !== 'god' && source !== 'self') { const o = LE.bondOf(this, e); if (o) { this.hitEnemy(o, dmg * 0.45, 'chain'); dmg *= 0.55; if (e.hp <= 0) return; } }
    if ((e.mut === 'turretproof' && source === 'turret') || (e.mut === 'botproof' && source === 'robot')) { dmg *= 0.2; if (Math.random() < 0.08) this.burst(e.pos.x, 0.8, e.pos.z, MUT_COLOR[e.mut], 2, 1.5); }
    // What a milestone boss is protected by (pillars, dome), weak to (stunned) or counting (drain, feast). Until December 2026
    // nobody called this: pillars and domes did nothing and the drain could not be broken.
    if (e.spBoss && e.sp?.adjustHit && source !== 'god' && source !== 'self') { dmg = e.sp.adjustHit(e, dmg, source); if (!(dmg > 0)) return; }
    if (e.pack && !M.PACK.mine.includes(source)) { const k = 1 - Math.min(0.8, e.armor), room = e.give * e.maxHp; if (dmg * k > room) { dmg = room / k; if (Math.random() < 0.05) this.burst(e.pos.x, 0.8, e.pos.z, 0xff9a4a, 2, 1.6); } e.give -= dmg * k / e.maxHp; if (!(dmg > 0)) return; }
    else if (e.pack && source !== 'god') dmg = Math.min(dmg, M.PACK.blow * e.maxHp / (1 - Math.min(0.8, e.armor)));
    const dealt = dmg * (1 - Math.min(0.8, e.armor)), by = (source === 'turret' || source === 'robot') ? this.by : null;
    if (by && e.def.mirror) { const back = Math.min(dealt * 0.5, (by.maxHp || 0) * M.MIRROR_BACK); if (this.structures.includes(by) && !by.dead) this.damageStructure(by, back, true); else if (this.robots.includes(by)) this.damageRobot(by, back, true); if (Math.random() < 0.2) this.burst(e.pos.x, 0.8, e.pos.z, 0xe8f1ff, 3, 2); }
    if (by) { const real = Math.min(dealt, e.hp); by.dmg = (by.dmg || 0) + real; by.wdmg = (by.wdmg || 0) + real; if (e.hp - dealt <= 0) { by.kills = (by.kills || 0) + 1; by.wkills = (by.wkills || 0) + 1; } }
    if (e.def.freak === 'gold') FR.hurt(this, e, dealt);
    e.hp -= dealt;
    if (source === 'player' && dealt > 0 && this.helmet?.on) { this.helmet.hit = 0.14; this.helmet.kill = e.hp <= 0;
    }
    this.pw.after(e, dealt, source, this.by); e.hitT = 0.8;
    // Whoever a dozen turrets hit at once would be a white shape all the time: it blinks at most three times a second.
    if (this.time - (e.blinkAt ?? -9) > 0.33) { e.blinkAt = this.time; e.flashT = 0.05; V.flash(e.mesh, true); } if (!(e.squash > 0)) e.squash = 0.14;
    if (e.def.boss && !e.sp && !e.enraged && e.hp > 0 && e.hp < e.maxHp / 2) this.enrage(e);
    if (e.hp <= 0) { if (this.zoneKills && this.phase === 'wave') { const z = this.zoneOf(e.pos.x, e.pos.z); if (z) this.zoneKills[z] = (this.zoneKills[z] || 0) + 1; } this.killEnemy(e, source); }
  }
  killEnemy(e, source) {
    if (!this.enemies.includes(e)) return;
    if (this.phase === 'wave' && source !== 'god' && source !== 'self') this.streakAdd(e.def.boss ? 10 : 1);
    this.enemies = this.enemies.filter(x => x !== e); this.dieFx(e); if (this.tamer.cage && source !== 'self') this.tamer.fell(e); if (this.phase === 'wave' && source !== 'self' && source !== 'god') { this.retos.killed(e, source); this.rules.killed(e, source); } this.pw.kill(e, source); deepDown(this, e); if (e.def.freak) FR.down(this, e, source); if (e.gift && source !== 'self') DN.die(this, e);
    const s = this.save, def = e.def, n = s.wave + 1, scrap = e.noLoot ? 0 : e.hk < 1 ? Math.round(M.killScrap(e.type, n, s, e.elite) * e.hk) : M.killScrap(e.type, n, s, e.elite);
    if (e.type === 'mirror') s.stats.mirrors++; if (e.type === 'devourer' && source !== 'self') s.stats.devourers++;
    if (def.frigate && e.run) { e.run.shotDown = true; const bounty = Math.round(e.raid.cost || 0); if (bounty) { s.scrap += bounty; this.floatText(`+${fmt(bounty)}`, e.pos.x, 1.6, e.pos.z, 'scrap'); this.toast(`Te quedas con la carga de la fragata: +${fmt(bounty)} de chatarra.`); } this.cinematic({ title: 'FRAGATA DERRIBADA', sub: `La carga de ${e.raid.from} no llega a tocar tu estación.`, kind: 'win', secs: 2.2 }); this.note(`Derribas la fragata de ${e.raid.from}`, ''); this.unlock('antiaerea'); if (e.fr) { this.scene.add(e.mesh); e.fr.phase = 'crash'; e.fr.t = 0; e.fr.e = null; } }
    if (def.boss && !e.spBoss && source !== 'self' && this.phase === 'wave') W.bossDeath(this, e.pos.x, e.pos.z, ENEMY_COLOR[e.type] || 0xffffff, false);
    if (def.boss) { const id = { tyrant: 'tirano', architect: 'arquitecta', void: 'vacio', hydra: 'hidra', starmaw: 'fauces', tyrantking: 'tirano', hydraqueen: 'hidra', greatmaw: 'fauces', crystalgod: 'diosdecristal', tide: 'marea', judge: 'juez', origin: 'origen' }[e.type]; if (id) this.unlock(id); }
    if (e.type === 'hunter') s.stats.hunters++; if (e.type === 'lancer') s.stats.lancers++; if (e.type === 'sapper' && source !== 'self') s.stats.sappers++;
    s.scrap += scrap; s.stats.kills++; if (e.elite) s.stats.elites++;
    if (source === 'player' && !this.player.dead && M.marineLeech(s)) { const p = this.player, t = this.time; p.leech = Math.min(M.LEECH_PER_SEC, (p.leech ?? M.LEECH_PER_SEC) + (t - (p.leechAt ?? t)) * M.LEECH_PER_SEC); p.leechAt = t; const k = Math.min(p.leech, M.marineLeech(s)); p.leech -= k; p.hp = Math.min(this.playerMax(), p.hp + this.playerMax() * k); }
    if (scrap && this.floaters.length < 14) this.floatText(`+${fmt(scrap)}`, e.pos.x, 1, e.pos.z, 'scrap');
    const shardRaw = ((def.shard >= 1 ? def.shard : (Math.random() < (def.shard || 0) ? 1 : 0)) + (e.elite ? 1 : 0)) * M.shardScale(M.effWave(s, n)) * (e.hk || 1), shards = Math.floor(shardRaw) + (Math.random() < shardRaw % 1 ? 1 : 0);
    if (shards) { s.shards += shards; this.floatText(`+${fmt(shards)}`, e.pos.x + 0.3, 1.4, e.pos.z, 'shard'); }
    const big = def.boss ? 4 : def.radius > 0.5 ? 2 : 1;
    this.burst(e.pos.x, def.air ? 0.9 : 0.4, e.pos.z, ENEMY_COLOR[e.type] || 0xffffff, 10 * big, 2.5 * big);
    this.burst(e.pos.x, def.air ? 0.9 : 0.4, e.pos.z, 0xffffff, 2 * big, 2 * big);
    this.sound.kill();
    if (source === 'grenade') this.blastKills = (this.blastKills || 0) + 1;
    if (source === 'orbital') this.strikeKills = (this.strikeKills || 0) + 1;
    if (source === 'nova') this.novaKills = (this.novaKills || 0) + 1;
    if (def.bloat && source !== 'self') { this.explode({ ...e, hp: 1 }); }
    if (e.type === 'nest') s.stats.nests++;
    if (e.mut === 'volatile' && source !== 'self') { this.explosionFx(e.pos.x, e.pos.z, 1.4, MUT_COLOR.volatile, 0.5); this.areaDamage(e.pos.x, e.pos.z, 2, e.dmg * 1.2, { by: e.type }); }
    if (e.mut === 'splitter' && !e.def.boss && !e.split) for (let i = 0; i < 2; i++) { const c = this.spawn({ type: e.type, split: true }, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5), 0, (Math.random() - 0.5)))); c.split = true; }
    this.lastKill = { x: e.pos.x, z: e.pos.z };
    if (!def.boss && (def.radius >= 0.5 || e.elite)) this.explosionFx(e.pos.x, e.pos.z, e.elite ? 1.4 : 1, ENEMY_COLOR[e.type] || 0xffffff, def.air ? 0.9 : 0.5);
    if (e.spBoss) { s.stats.bosses++; this.spRun?.bossDown(e); } else if (def.spRole === 'piece' && source !== 'self') this.spRun?.pieceDown?.(e);
    if (e.def.splits && source !== 'self' && this.phase === 'wave' && this.enemies.length < M.MAX_ALIVE + 60) { const t = M.ENEMIES[e.def.splits] ? e.def.splits : 'swarmer', k = M.ENEMIES[t].hp > 1000 ? 2 : 5; for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2, m = this.spawn({ type: t, sp: true, hk: (e.hk || 1) * (k > 2 ? 0.5 : 0.7) }, new THREE.Vector3(e.pos.x + Math.cos(a) * 0.6, 0, e.pos.z + Math.sin(a) * 0.6)); m.state = 'inside'; m.popT = 0.35; } this.burst(e.pos.x, 0.6, e.pos.z, ENEMY_COLOR[e.type] || 0xff9aff, 20, 3); }
    if (this.echoes && source !== 'self' && !e.def.boss && !e.def.static && Math.random() < 0.2 && this.enemies.length < M.MAX_ALIVE) { const w = this.spawn({ type: 'wraith', sp: true, hk: 0.5 }, e.pos.clone()); w.state = 'inside'; w.popT = 0.35; this.burst(e.pos.x, 0.8, e.pos.z, 0x9ff6ff, 6, 1.5); }
    if (e.decoy && source !== 'self') { this.explosionFx(e.pos.x, e.pos.z, 1.8, 0xffffff, 0.8); this.areaDamage(e.pos.x, e.pos.z, 2.2, e.dmg * 2, { by: e.type }); this.floatText('¡ERA UN REFLEJO!', e.pos.x, 2.2, e.pos.z, 'count'); }
    if (def.boss && !e.spBoss) { s.stats.bosses++; this.unlock({ weaver: 'tejedora', herald: 'heraldo', colossus: 'coloso', mother: 'madre', leviathan: 'leviatan', choir: 'coro', echo: 'eco' }[e.type]); this.bossDeath(e, scrap, shards); }
    if (this.player.target === e) this.player.target = null;
    this.checkAchievements();
  }
  shoot(from, vel, dmg, source, color, life, extra = {}) {
    if ((source === 'enemy' || source === 'web' || source === 'emp') && this.pw.swallow()) { this.burst(from.x, from.y, from.z, 0x7a40ff, 2, 1); return; }
    if (source === 'player' && this.helmet?.on && !extra.ricochet) {
      vel.y = Math.hypot(vel.x, vel.z) * (this.helmet.slope || 0); extra.manual = true; extra.muzzle = this.helmet.muzzle();
    }
    const big = source === 'enemy' || source === 'web' || source === 'emp' || Boolean(extra.shell);
    this.bullets.push(Object.assign(new Shot(), { big, at: from.clone(), pos: from.clone(), vel, dmg, source, life, max: life, color, by: (source === 'turret' || source === 'robot') ? this.by : null }, extra));
  }
  updateBullets(dt) {
    const keep = [];
    for (const b of this.bullets) {
      this.by = b.by || null;
      if (b.homing) {
        if (this.alive(b.homing)) b.vel.lerp(TMP.set(b.homing.pos.x - b.pos.x, 0.6 - b.pos.y, b.homing.pos.z - b.pos.z).normalize().multiplyScalar(14), Math.min(1, dt * 4));
        if (Math.random() < dt * 30) this.burst(b.pos.x, b.pos.y, b.pos.z, 0xffb060, 1, 0.4);
      }
      if (this.stopT > 0 && (b.source === 'enemy' || b.source === 'web' || b.source === 'emp')) { keep.push(b); continue; } // time stopped: their shots hang in the air
      if (b.manual) {
        if (advanceRound(this,b,dt)) keep.push(b);
        continue;
      }
      b.pos.addScaledVector(b.vel, dt); b.life -= dt;
      if (b.shell) { const k = 1 - b.life / b.max; b.pos.y = 0.6 + Math.sin(k * Math.PI) * (b.arc || 3); }
      b.at.copy(b.pos);
      let hit = false;
      if (b.shell) {
        if (b.life <= 0) {
          hit = true; this.explosionFx(b.pos.x, b.pos.z, b.source === 'grenade' ? 1.6 : 0.8, b.color, 0.3);
          if (b.source === 'grenade') { this.blastKills = 0; this.sound.boom(); }
          for (const e of this.foesIn(b.pos.x, b.pos.z, b.splash)) this.hitEnemy(e, b.dmg, ['grenade', 'ally', 'player'].includes(b.source) ? b.source : 'turret');
          if (b.source === 'grenade' && this.blastKills >= 8) this.unlock('granadero');
        }
      } else {
        const k = M.tileKey(Math.round(b.pos.x), Math.round(b.pos.z)), wall = !this.floor.has(k) && !this.passKeys.has(k);
        if (b.source === 'enemy' || b.source === 'web' || b.source === 'emp') {
          const p = this.player, web = b.source === 'web';
          if (b.source === 'emp' && (this.structAt.has(k) || b.life <= 0.05)) {
            this.ringFx(b.pos.x, 0.4, b.pos.z, 0x7a40ff, 2.4, 0.5);
            for (const s of this.structures) if (!s.dead && dist2d(s.x - b.pos.x, s.z - b.pos.z) < 2.4) { s.off = 3; this.damageStructure(s, b.dmg); }
            hit = true;
          }
          if (!p.dead && dist2d(p.pos.x - b.pos.x, p.pos.z - b.pos.z) < 0.45) { if (web) p.webbed = 2; this.hurtPlayer(b.dmg, {pos:b.pos}); hit = true; }
          for (const r of this.robots) if (!hit && dist2d(r.pos.x - b.pos.x, r.pos.z - b.pos.z) < 0.45) { if (web) r.off = 3; this.damageRobot(r, b.dmg); hit = true; }
          for (const a of this.allies) if (!hit && dist2d(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 0.45) { this.damageAlly(a, b.dmg); hit = true; }
          { const s = hit ? null : this.structAt.get(k); if (s && !s.dead) { if (web) s.off = 3; this.damageStructure(s, b.dmg); hit = true; } }
          if (!hit && M.isCoreTile(Math.round(b.pos.x), Math.round(b.pos.z))) { this.hurtCore(b.dmg); hit = true; }
          if (!hit && wall && b.life < b.max - 0.4) hit = true;
        } else {
          for (const e of this.touched(b)) { { if (b.slows) { e.slow = Math.max(e.slow, 1.5); this.slowCredit(e, 1.5, b.by); if (e.solo) e.chill = Math.min(M.SOLO_CHILL.max, (e.chill || 0) + 1); } if (b.source === 'player' && (b.pierceLeft || b.boom || b.bounce || b.rf)) { if ((b.hitSet ||= new Set()).has(e)) continue; b.hitSet.add(e); if (this.rifleHit(b, e)) continue; hit = true; break; } if (b.pierce) { if (!(b.hitSet ||= new Set()).has(e)) { b.hitSet.add(e); this.hitEnemy(e, b.dmg, b.source); } continue; } if (b.splash) { for (const o of this.foesIn(b.pos.x, b.pos.z, b.splash)) this.hitEnemy(o, b.dmg, b.source); this.ringFx(b.pos.x, 0.3, b.pos.z, 0xffb060, b.splash, 0.25); } else this.hitEnemy(e, b.dmg, b.source); hit = true; break; } }
          // Your shots carry a little past the hull, so whoever is breaking a hatch or drilling the wall can be hit from inside.
          if (!hit && wall && (b.out = (b.out || 0) + b.vel.length() * dt) > 1.6) hit = true;
        }
      }
      if (hit || b.life <= 0) { if (hit && !b.shell) { this.burst(b.pos.x, b.pos.y, b.pos.z, b.color, 3, 1.6); this.burst(b.pos.x, b.pos.y, b.pos.z, 0xffffff, 1, 2.2); } }
      else keep.push(b);
    }
    this.bullets = keep;
  }
  // A rifle bullet with mods hits: explodes, bounces off a kill, and keeps flying while it can pierce. True = it flies on.
  rifleHit(b, e) {
    const wasAlive = this.enemies.includes(e), crit = b.crit && Math.random() < b.crit, d = b.dmg * (crit ? b.critK : 1) * (b.hidden > 1 && (e.def.stalker || e.def.ghost) ? b.hidden : 1);
    this.hitEnemy(e, d, 'player'); if (crit) this.floatText('¡CRÍTICO!', e.pos.x, 1.6, e.pos.z, 'count');
    if (b.chill && e.hp > 0) { e.slow = Math.max(e.slow || 0, b.chill); if (Math.random() < 0.3) this.burst(e.pos.x, 0.8, e.pos.z, 0x9fe8ff, 3, 1.4); }
    if (b.burn && e.hp > 0) { e.burnT = 3; e.burnDps = Math.max(e.burnDps && e.burnT > 0 ? e.burnDps : 0, d * b.burn / 3); (this.burning ||= new Set()).add(e); }
    if (b.frag && wasAlive && !this.enemies.includes(e)) { let k = 0; for (const o of this.near(b.pos.x, b.pos.z, [])) { if (o === e || o.state === 'approach' || k >= b.frag) continue; k++; const v = new THREE.Vector3(o.pos.x - b.pos.x, 0, o.pos.z - b.pos.z).normalize().multiplyScalar(22); this.shoot(b.pos.clone(), v, b.dmg * 0.5, 'player', 0xffe066, 0.25, { ricochet: true }); } }
    if (b.boom) { for (const o of this.foesIn(b.pos.x, b.pos.z, b.boom.r)) if (o !== e) this.hitEnemy(o, b.dmg * b.boom.k, 'player'); if (Math.random() < 0.5 || b.nova) this.ringFx(b.pos.x, 0.3, b.pos.z, b.nova ? 0xffe066 : 0xffb06a, b.boom.r, 0.2); }
    if (b.bounce > 0 && wasAlive && !this.enemies.includes(e)) {
      let next = null, bd = 4.5; for (const o of this.enemies) { if (o === e || o.state === 'approach' || b.hitSet.has(o)) continue; const d = dist2d(o.pos.x - b.pos.x, o.pos.z - b.pos.z); if (d < bd) { bd = d; next = o; } }
      if (next) { const v = new THREE.Vector3(next.pos.x - b.pos.x, 0, next.pos.z - b.pos.z).normalize().multiplyScalar(26); this.shoot(b.pos.clone(), v, b.dmg * 0.7, 'player', 0xff6fd8, 0.3, { ricochet: true, bounce: b.bounce - 1, boom: b.boom, hitSet: new Set(b.hitSet) }); }
    }
    if (b.pierceLeft > 0) { b.pierceLeft--; return true; }
    return false;
  }
  updateTraps(dt) {
    // Mines go off under anything that walks over them.
    for (const m of [...this.mines]) {
      const victim = this.foesIn(m.x, m.z, 0.6).find(e => e.state === 'inside' && !e.def.air && e.leapT <= 0);
      if (!victim) continue;
      const st = M.structureStats('mine', 1, this.save.research, this.save);
      this.explosionFx(m.x, m.z, 1.6, 0xffb060, 0.3); this.sound.boom();
      for (const e of [...this.enemies]) if (e.state === 'inside' && dist2d(e.pos.x - m.x, e.pos.z - m.z) < st.splash) this.hitEnemy(e, st.dmg * Math.pow(1.06, this.save.wave), 'turret');
      this.scene.remove(m.mesh); this.mines = this.mines.filter(x => x !== m);
    }
    for (const f of this.flares) { f.t -= dt; f.pool.material.opacity = 0.6 * Math.min(1, f.t) * (0.85 + Math.random() * 0.15); if (Math.random() < dt * 20) this.burst(f.x, 0.3, f.z, 0xff9a3c, 1, 1); }
    for (const f of this.flares.filter(f => f.t <= 0)) { this.scene.remove(f.pool); this.scene.remove(f.obj); }
    this.flares = this.flares.filter(f => f.t > 0);
    for (const s of this.strikes) {
      s.t -= dt; s.obj.scale.setScalar(s.radius * (0.6 + 0.4 * Math.abs(Math.sin(s.t * 20))));
      if (s.t <= 0) {
        this.strikeKills = 0; this.scene.remove(s.obj);
        const beam = V.box(new THREE.Group(), 0.6, 30, 0.6, 0, 15, 0, 0xffffff, 0xff8080, 0.85); beam.parent.position.set(s.x, 0, s.z); this.scene.add(beam.parent);
        this.effects.push({ obj: beam.parent, life: 0.35, max: 0.35, kind: 'beam' });
        this.explosionFx(s.x, s.z, 3.5, 0xffd0a0, 0.5); this.ringFx(s.x, 0.2, s.z, 0xff6a6a, s.radius * 1.3, 0.6); this.flashScreen('#ffe8d0', 0.35); this.sound.boom();
        for (const e of [...this.enemies]) if (e.state !== 'approach' && dist2d(e.pos.x - s.x, e.pos.z - s.z) < s.radius) this.hitEnemy(e, Math.max(s.dmg, s.share ? this.pw.dmgOf(e, s.share, s.boss) : 0), 'orbital'); if (s.share) this.mono.blast(s.x, s.z, s.radius, 22);
        if (this.strikeKills >= 20) this.unlock('orbital');
      }
    }
    this.strikes = this.strikes.filter(s => s.t > 0);
  }
  updateStructures(dt) {
    for (const s of this.structures) {
      this.by = s;
      if (s.dead) continue;
      if (s.flashT > 0 && (s.flashT -= dt) <= 0) V.flash(s.mesh, false);
      if (s.build > 0) {
        s.build -= dt;
        if (s.build <= 0) { s.build = 0; if (s.scaf) { this.scene.remove(s.scaf); s.scaf = null; } this.burst(s.x, 0.6, s.z, 0x55f0ff, 10, 2); if (this.selected?.ref === s && this.panel === 'select') this.openPanel('select'); }
        continue;
      }
      s.fired = Math.max(0, s.fired - dt);
      if (s.type === 'wall' || s.type === 'shield' || s.type === 'amplifier' || s.type === 'portal' || s.type === 'medbay' || s.type === 'beacon') continue;
      if (s.off > 0) { s.off -= dt; if (Math.random() < dt * 8) this.burst(s.x, 0.9, s.z, 0xf0eaff, 1, 1); continue; }
      if (s.stormed) { if (this.phase !== 'wave') s.stormed = false; else { if (Math.random() < dt * 3) this.burst(s.x, 1.1, s.z, 0x9fe8ff, 1, 1.2); continue; } }
      const act = PZ.ACT[s.type]; if (act) { act(this, s, dt); continue; }
      if (s === this.gunner.s) continue;
      const st = this.statsNow(s), from = s;
      if (s.star) { st.dmg *= M.MASTER.dmg; st.range += M.MASTER.range; }
      st.dmg *= s.boostK || 1; st.rate *= s.rateK || 1; st.range += s.rangeAdd || 0; this.pw.struct(s, st); if (s.volt > 0) { s.volt -= dt; st.rate *= 1.4; } if (s.gustT > 0) { s.gustT -= dt; st.rate *= 0.45; }
      const evo = s.stc.evo;
      // Its fence may kill one that blows up and takes the turret with it.
      if (s.type === 'arc' && evo) { this.fence(s, st, evo, dt); if (s.dead) continue; }
      // The laser hunts tanks: the one it already burns if it still can, then any tank in range, then the nearest of the rest.
      // Whom it shoots at is chosen again just before every shot, when the last one is gone, and a few times a second in between (not every step).
      const held = s.tgt, laser = s.type === 'laser'; let target = held && this.alive(held) && this.targetable(held, from, st.range) ? held : null;
      if ((s.tgtT = (s.tgtT || 0) - dt) <= 0 || (held && !target) || (target && !laser && s.cool - dt <= 0)) {
        const tankIn = laser ? (s.beam && M.isTank(s.beam.def) && !s.beam.spBoss && this.alive(s.beam) && this.targetable(s.beam, from, st.range) ? s.beam : this.nearestEnemy(from, st.range, e => M.isTank(e.def) && !e.spBoss, false)) : null;
        target = this.bossIn(from, st.range) || this.coreIn(from, st.range) || tankIn || this.nearestEnemy(from, st.range, st.minRange ? e => dist2d(e.pos.x - s.x, e.pos.z - s.z) > st.minRange : null, false);
        s.tgt = target; s.tgtT = target ? 0.2 : 0.1;
      }
      const head = s.mesh.userData.parts.head;
      if (target && head) { const want = Math.atan2(target.pos.x - s.x, target.pos.z - s.z); let diff = want - s.aim; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); s.aim += diff * Math.min(1, dt * 12); head.rotation.y = s.aim; }
      if (s.type === 'laser') { if (target !== s.beam) { s.beam = target; s.rampK = 1; } else s.rampK = Math.min(st.ramp, (s.rampK || 1) + dt * 0.8); }
      if (!target) s.beam = s.beams = null;
      if ((s.cool -= dt) > 0 || !target) continue;
      s.cool = 1 / (st.rate * (this.magnet ? 0.7 : 1)); this.pw.fired(s); s.fired = 0.08; if (Math.random() < 0.6) this.burst(s.x + Math.sin(s.aim || 0) * 0.5, 0.95, s.z + Math.cos(s.aim || 0) * 0.5, 0xfff0c0, 2, 1.2);
      // Milestone bosses and El Peregrino have their own fight: no tank bonus against them.
      if (s.type === 'laser') { const tank = M.isTank(target.def) && !target.spBoss; this.hitEnemy(target, st.dmg * s.rampK * (tank ? M.LASER_TANK_K : 1) * this.share(s, target, st, s.rampK), 'turret'); if (tank && Math.random() < 0.5) this.burst(target.pos.x, 0.8, target.pos.z, 0xff6a9a, 2, 1.6); continue; }
      if (s.type === 'rocket') {
        const targets = this.enemies.filter(e => this.targetable(e, from, st.range)).sort((a, b) => (this.coreSet.has(b) - this.coreSet.has(a)) || b.hp - a.hp).slice(0, st.missiles);
        targets.forEach((t, i) => this.shoot(new THREE.Vector3(s.x, 1, s.z), new THREE.Vector3(Math.sin(s.aim + (i - 1.5) * 0.4), 0.6, Math.cos(s.aim + (i - 1.5) * 0.4)).multiplyScalar(7), st.dmg, 'turret', 0xff8a3a, 3, { homing: t, splash: st.splash }));
        this.burst(s.x, 1, s.z, 0x9aa6b4, 8, 1.5); continue;
      }
      if (s.type === 'pulse' && evo) {
        const l = [target]; let cur = target; while (l.length <= evo.chain) { let nx = null, nd = 3.2; for (const x of this.near(cur.pos.x, cur.pos.z, this._evoBuf ||= [])) { if (l.includes(x) || !this.targetable(x, cur.pos, nd)) continue; nd = dist2d(cur.pos.x - x.pos.x, cur.pos.z - x.pos.z); nx = x; } if (!nx) break; l.push(nx); cur = nx; }
        this.lightning([new THREE.Vector3(s.x + Math.sin(s.aim) * 0.5, 0.7, s.z + Math.cos(s.aim) * 0.5), ...l.map(x => new THREE.Vector3(x.pos.x, x.def.air ? 0.9 : 0.5, x.pos.z))], 0x55f0ff); l.forEach((x, i) => { x.markT = 3; this.hitEnemy(x, st.dmg * (i ? 0.6 : 1), 'turret'); });
      } else if (s.type === 'pulse') {
        const f = new THREE.Vector3(s.x + Math.sin(s.aim) * 0.5, 0.6, s.z + Math.cos(s.aim) * 0.5), v = new THREE.Vector3(target.pos.x - f.x, 0, target.pos.z - f.z).normalize().multiplyScalar(20);
        this.shoot(f, v, st.dmg, 'turret', 0x55f0ff, 0.45); if (st.multi > 1) for (const t of this.others(s, target, st)) this.shoot(f.clone(), new THREE.Vector3(t.pos.x - f.x, 0, t.pos.z - f.z).normalize().multiplyScalar(20), st.dmg, 'turret', 0x55f0ff, 0.45);
      } else if (s.type === 'flame') {
        for (const e of this.foesIn(s.x, s.z, st.range + 0.01)) { if (!this.targetable(e, from, st.range)) continue; const a = Math.atan2(e.pos.x - s.x, e.pos.z - s.z) - s.aim; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < st.cone) this.hitEnemy(e, st.dmg, 'turret'); }
        for (let i = 0; i < 3; i++) { const id = this.pNext = (this.pNext + 1) % this.pN, q = this.pData[id], a = s.aim + (Math.random() - 0.5) * st.cone * 1.6, sp = 4 + Math.random() * 2; Object.assign(q, { x: s.x + Math.sin(s.aim) * 0.5, y: 0.55, z: s.z + Math.cos(s.aim) * 0.5, vx: Math.sin(a) * sp, vy: 0.4, vz: Math.cos(a) * sp, life: st.range / sp, s: 0.14, g: 0, k: 1, c: Math.random() < 0.5 ? 0xff7a1a : 0xffc040 }); q.max = q.life; }
      } else if (s.type === 'arc') {
        const hitList = [target]; let cur = target;
        while (hitList.length < st.chain) { let next = null, nd = 2.6; for (const e of this.enemies) { if (hitList.includes(e) || !this.targetable(e, cur.pos, nd)) continue; nd = cur.pos.distanceTo(e.pos); next = e; } if (!next) break; hitList.push(next); cur = next; }
        this.lightning([new THREE.Vector3(s.x, 1.0, s.z), ...hitList.map(e => new THREE.Vector3(e.pos.x, e.def.air ? 0.9 : 0.4, e.pos.z))], 0xd9ccff);
        for (const e of hitList) { this.chillHit(e, 1.1, s, 0.6); this.hitEnemy(e, st.dmg, 'turret'); }
        this.flashLight.position.set(s.x, 1.2, s.z); this.flashLight.intensity = 8; this.flashLight.color.set(0xb7a6ff);
      } else if (s.type === 'mortar') {
        const dx = target.pos.x - s.x, dz = target.pos.z - s.z, flight = 1.1;
        this.shoot(new THREE.Vector3(s.x, 0.8, s.z), new THREE.Vector3(dx / flight, 0, dz / flight), st.dmg, 'turret', 0xffb060, flight, { shell: true, splash: st.splash });
        this.burst(s.x, 1, s.z, 0x8a96a6, 6, 1.5);
      } else if (s.type === 'rail') {
        const far = this.pw.has('leviatan:canon'), reach = far ? 90 : st.range, dir = new THREE.Vector3(target.pos.x - s.x, 0, target.pos.z - s.z).normalize(), end = new THREE.Vector3(s.x + dir.x * reach, 0.6, s.z + dir.z * reach);
        for (const e of [...this.enemies]) { if (!this.targetable(e, from, reach)) continue; const rx = e.pos.x - s.x, rz = e.pos.z - s.z, along = rx * dir.x + rz * dir.z; if (along < 0) continue; if (Math.abs(rx * dir.z - rz * dir.x) < (far ? 0.9 : 0.45) + e.def.radius) this.hitEnemy(e, st.dmg, 'turret'); }
        this.lightning([new THREE.Vector3(s.x, 0.6, s.z), end], 0x8fdfff); this.burst(s.x + dir.x, 0.6, s.z + dir.z, 0x8fdfff, 8, 3); this.sound.blip(1400, 0.15, 0.06, 'sawtooth', 0.3);
      }
    }
    for (const m of this.machines) if (m.flashT > 0 && (m.flashT -= dt) <= 0) V.flash(m.mesh, false);
    for (const h of this.hatches.values()) if (h.flashT > 0 && (h.flashT -= dt) <= 0) V.flash(h.mesh, false);
  }
  // What a turret can do with its level and your research. It is asked every step by hundreds of them and it hardly ever changes: worked out twice a
  // second each (or when it goes up a level). The copy is theirs to multiply.
  // A fused gun fires at several at once (`multi`): the others it can reach, or the same one again when there is nobody else.
  others(s, target, st) { const l = this._oth ||= []; l.length = 0; for (const e of this.foesIn(s.x, s.z, st.range)) { if (l.length >= st.multi - 1) break; if (e !== target && this.targetable(e, s, st.range)) l.push(e); } while (l.length < st.multi - 1) l.push(target); return l; }
  share(s, target, st, ramp) { if (!(st.multi > 1)) return 1; let same = 1; s.beams = []; for (const e of this.others(s, target, st)) if (e === target) same++; else { s.beams.push(e); this.hitEnemy(e, st.dmg * Math.min(ramp, 2), 'turret'); } return same; }
  statsNow(s) {
    let c = s.stc; if (!c || c.lvl !== s.lvl || --c.n <= 0) c = s.stc = { lvl: s.lvl, n: 8 + ((s.x * 7 + s.z * 3) & 3), st: M.structureStats(s.type, s.lvl, this.save.research, this.save, s.fu), evo: M.evolved(s.type, this.save.research), now: s.stc?.now || {} };
    return Object.assign(c.now, c.st);
  }
  // A slowing hit: half speed for a moment, credited to who did it, and chill for the one who only fears the cold.
  chillHit(e, secs, s, chill) { e.slow = Math.max(e.slow, secs); this.slowCredit(e, secs, s); if (e.solo) e.chill = Math.min(M.SOLO_CHILL.max, (e.chill || 0) + chill); }
  // The evolved arc coils (M.EVOLUTIONS.arc): each one joins the nearest other within `link` tiles (pairs, found again every second) with a fence
  // of lightning: what crosses it is hit four times a second, slowed and electrified. Only the first of the pair draws it and strikes.
  fence(s, st, evo, dt) {
    if ((s.linkT = (s.linkT ?? 0) - dt) <= 0 || s.link?.dead || s.link?.off > 0) { s.linkT = 1; let best = null, bd = evo.link; for (const o of this.structures) if (o !== s && o.type === 'arc' && !o.dead && !(o.build > 0) && !(o.off > 0)) { const d = dist2d(o.x - s.x, o.z - s.z); if (d > 1.5 && d < bd) { bd = d; best = o; } } s.link = best; }
    const o = s.link; if (!o || (o.link === s && (o.x - s.x || o.z - s.z) < 0)) return; if ((s.fenceT = (s.fenceT ?? 0) - dt) > 0) return; s.fenceT = 0.25;
    const dx = o.x - s.x, dz = o.z - s.z, L = dist2d(dx, dz), ux = dx / L, uz = dz / L; let hit = 0;
    for (const e of [...this.enemies]) { if (e.state !== 'inside' || e.hp <= 0) continue; const rx = e.pos.x - s.x, rz = e.pos.z - s.z, f = rx * ux + rz * uz; if (f < 0.2 || f > L - 0.2 || Math.abs(rx * uz - rz * ux) > 0.45 + (e.def.radius || 0.4)) continue; hit++; e.brittleT = 3; this.by = s; this.chillHit(e, 1.2, s, 0.25); this.hitEnemy(e, st.dmg * 0.5, 'turret'); if (Math.random() < 0.4) this.burst(e.pos.x, 0.7, e.pos.z, 0xd9ccff, 2, 2); }
    if (hit || this.phase !== 'wave' || Math.random() < 0.6) { const p = [0, 0.33, 0.66, 1].map((k, i) => new THREE.Vector3(s.x + dx * k + (i % 3 ? (Math.random() - 0.5) * 0.5 : 0), i % 3 ? 0.4 + Math.random() * 0.8 : 1, s.z + dz * k + (i % 3 ? (Math.random() - 0.5) * 0.5 : 0))); this.lightning(p, hit ? 0xffffff : 0xb79aff); }
  }
  robotGoalStep(r, goal) {
    const gx = Math.round(goal.x), gz = Math.round(goal.z), key = M.tileKey(gx, gz);
    let field = this.robotPaths.get(key);
    if (!field) {
      field = new M.Field(); const a = field.a, w = this.walkMap().free, S = M.SIDE; let n = 0; const put = (k, d) => { if (a[k] < 0) { a[k] = d; QUEUE[n++] = k; } };
      if (w[key] === 1) put(key, 0);
      else for (let rr = 1; rr <= 3 && !n; rr++) for (let dx = -rr; dx <= rr; dx++) for (let dz = -rr; dz <= rr; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === rr && this.walkable(gx + dx, gz + dz)) put(M.tileKey(gx + dx, gz + dz), 0);
      for (let i = 0; i < n; i++) {
        const k = QUEUE[i], d = a[k] + 1; if (w[k + S] === 1) put(k + S, d); if (w[k - S] === 1) put(k - S, d); if (w[k + 1] === 1) put(k + 1, d); if (w[k - 1] === 1) put(k - 1, d);
        const pair = this.portals?.size && this.portals.get(k); if (pair) put(M.tileKey(pair.x, pair.z), d);
      }
      if (this.robotPaths.size > 200) this.robotPaths.delete(this.robotPaths.keys().next().value);
      this.robotPaths.set(key, field);
    }
    const tx = Math.round(r.pos.x) | 0, tz = Math.round(r.pos.z) | 0, here = field.get(M.tileKey(tx, tz));
    if (here === undefined) { // off the map of walkable tiles: step back onto the nearest one
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (field.has(M.tileKey(tx + dx, tz + dz))) return { x: tx + dx, z: tz + dz };
      return goal;
    }
    if (here <= 1) return goal;
    // Standing on a portal whose other end is closer to the goal: take it.
    const pair = this.portals?.get(M.tileKey(tx, tz)); if (pair && (field.get(M.tileKey(pair.x, pair.z)) ?? Infinity) < here) return { x: pair.x, z: pair.z, tp: true };
    let best = null, bd = here;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const d = field.get(M.tileKey(tx + dx, tz + dz)); if (d === undefined) continue;
      if (dx && dz && (field.get(M.tileKey(tx + dx, tz)) === undefined || field.get(M.tileKey(tx, tz + dz)) === undefined)) continue;
      if (d < bd) { bd = d; best = { x: tx + dx, z: tz + dz }; }
    }
    return best || goal;
  }
  repairTargets() {
    // Each thing keeps its own card for good (they were made again for hundreds of pieces every step).
    const out = this._fixes ||= []; out.length = 0; this.fixUrgent = false; const card = (o, x, z, heal, wreck) => { const f = wreck ? (o.wreckIt ||= { ref: o, wreck: { kind: wreck, ref: o } }) : (o.fixIt ||= { ref: o, heal }); f.x = x; f.z = z; out.push(f); return f; };
    for (const s of this.structures) if (!s.dead && !s.build && s.hp < s.maxHp) card(s, s.x, s.z, a => { s.hp = Math.min(s.maxHp, s.hp + a); });
    // The air purifier comes first for every mechanic nearby, damaged or destroyed (any level can raise it).
    for (const m of this.machines) if (!m.dead && m.hp < m.maxHp) { const f = card(m, m.x, m.z, a => { m.hp = Math.min(m.maxHp, m.hp + a); }); if ((f.urgent = m.id === 'oxigeno')) this.fixUrgent = true; }
    for (const m of this.machines) if (m.dead && m.id === 'oxigeno') { card(m, m.x, m.z, null, 'machine').urgent = true; this.fixUrgent = true; }
    for (const h of this.hatches.values()) if (!h.broken && h.hp < h.maxHp) card(h, h.cx - h.def.nx, h.cz - h.def.nz, a => { h.hp = Math.min(h.maxHp, h.hp + a); });
    for (const r of this.robots) if (r.hp < r.maxHp) card(r, r.pos.x, r.pos.z, a => { r.hp = Math.min(r.maxHp, r.hp + a); });
    if (this.coreHp < this.coreMax) out.push(this._fixCore ||= { x: 0, z: 2.3, ref: this.reactor, heal: a => { this.healCore(a); } });
    // Wrecks: only mechanics from level 3 rebuild them, and they cost the normal repair (half with the welder speciality).
    for (const s of this.structures) if (s.dead && !this.eaten?.has(M.tileKey(s.x, s.z))) card(s, s.x, s.z, null, 'structure');
    for (const h of this.hatches.values()) if (h.broken) card(h, h.cx - h.def.nx, h.cz - h.def.nz, null, 'hatch');
    for (const h of this.holes.values()) card(h, h.x - h.nx, h.z - h.nz, null, 'hole');
    for (const r of this.rubble?.values() || []) card(r, r.x, r.z, null, 'rubble');
    const n = this.fixN = (this.fixN || 0) + 1; for (let i = 0; i < out.length; i++) out[i].n = n;
    return out;
  }
  updateRobots(dt) {
    const p = this.player, list = this.robots, followers = list.filter(r => r.mode === 'follow');
    const repairs = list.some(r => r.type === 'mechanic') ? this.repairTargets() : [];
    const claimed = new Set(list.filter(r => r.type === 'mechanic' && r.repair).map(r => r.repair.ref));
    for (const r of [...list]) {
      if (!this.robots.includes(r)) continue;
      this.by = r;
      if (this.phase === 'wave' && r.hp < r.maxHp && this.save.research.autorreparacion) r.hp = Math.min(r.maxHp, r.hp + r.maxHp * M.robotRegen(this.save.research) * dt);
      if (r.flashT > 0 && (r.flashT -= dt) <= 0) V.flash(r.mesh, false);
      const def = M.ROBOTS[r.type], st = this.robotNow(r); st.rate *= (r.rateK || 1) * (this.magnet ? 1.3 : 1); st.range += st.range ? r.rangeAdd || 0 : 0; this.pw.robot(r, st, dt); const flying = r.type === 'swarm' || r.type === 'aegis';
      if (r.maxHp !== st.hp) { const f = r.hp / r.maxHp; r.maxHp = st.hp; r.hp = st.hp * f; }
      r.muzzleT -= dt; r.working = false; r.attacking = false;
      // Knocked out by a shock wave: it lies there a moment, sparking.
      if (r.stunT > 0) { r.stunT -= dt; if (Math.random() < dt * 8) this.burst(r.pos.x, 1.1, r.pos.z, 0xffe6a0, 1, 1.2); r.mesh.rotation.z = Math.sin(r.stunT * 20) * 0.15 * Math.min(1, r.stunT); r.rotZ = 1; continue; }
      if (r.rotZ) { r.mesh.rotation.z = 0; r.rotZ = 0; }
      if (r.converted > 0) {
        r.converted -= dt; if (Math.random() < dt * 6) this.burst(r.pos.x, 1, r.pos.z, 0xffe066, 1, 1);
        const tgt = this.structures.filter(x => !x.dead && x.type !== 'wall').sort((a, b) => dist2d(a.x - r.pos.x, a.z - r.pos.z) - dist2d(b.x - r.pos.x, b.z - r.pos.z))[0];
        if (tgt) { const d = dist2d(tgt.x - r.pos.x, tgt.z - r.pos.z); if (d > Math.max(1.2, st.range * 0.8)) this.moveRobot(r, { x: tgt.x, z: tgt.z }, st.speed, false, dt); else if ((r.cool -= dt) <= 0) { r.cool = 1 / (st.rate || 1); this.damageStructure(tgt, (st.dmg || st.heal) * 0.5, true); r.attacking = true; this.burst(tgt.x, 0.6, tgt.z, 0xffe066, 3, 1.5); } }
        continue;
      }
      if (this.noAir && this.phase === 'wave' && r.type !== 'mechanic') { r.moving = false; if (Math.random() < dt * 2) this.burst(r.pos.x, 0.9, r.pos.z, 0x9fd8ff, 1, 0.6); continue; }
      if (r.off > 0) { r.off -= dt; r.moving = false; if (Math.random() < dt * 8) this.burst(r.pos.x, 0.8, r.pos.z, 0xf0eaff, 1, 1); continue; }
      if (r.mode === 'follow') {
        if (p.dead) r.post = { x: r.pos.x, z: r.pos.z };
        else {
          const i = followers.indexOf(r), a = p.yaw + Math.PI + (i - (followers.length - 1) / 2) * 0.6;
          r.post = { x: p.pos.x + Math.sin(a) * 1.5, z: p.pos.z + Math.cos(a) * 1.5 };
        }
      }
      if (r.type === 'aegis') { r.mode = 'follow'; r.post = { x: p.pos.x + Math.sin(p.yaw + Math.PI) * 0.9, z: p.pos.z + Math.cos(p.yaw + Math.PI) * 0.9 }; r.absorbT = Math.max(0, (r.absorbT || 0) - dt); r.absorbing = r.absorbT > 0; }
      // Patrol: wander between random spots of its zone.
      // Posted robots stand on their spot; they leave it only to fight (or fix) something, and come back.
      if (r.mode === 'patrol' && !this.zoneTiles(r.zone).length) { r.mode = 'guard'; r.post = { x: r.pos.x, z: r.pos.z }; }
      let goal = r.post, speed = st.speed;
      if (r.type === 'aegis') { /* only follows and absorbs */ }
      else if (r.type === 'mechanic') goal = this.mechanicWork(r, st, repairs, claimed, dt) ?? null;
      else {
        const melee = r.type === 'bastion' || r.type === 'titan', home = r.post;
        // 1) what is in its zone (or within reach of its post), nearest to the post first; 2) if the zone is quiet, the nearest fight anywhere.
        const pick = ok => { let best = null, bd = Infinity; for (const e of this.enemies) { if (!ok(e)) continue; const d = dist2d(e.pos.x - home.x, e.pos.z - home.z), score = e.spBoss ? -Infinity : r.type === 'sniper' ? -e.hp + d * 1e-6 : d; if (score < bd) { bd = score; best = e; } } return best; };
        // The choice is remade every 0.2-0.3 s (not every frame): with hundreds of Vítreos alive it was the costliest thing robots did.
        let enemy = (r.pickT = (r.pickT || 0) - dt) > 0 && r.lastE && r.lastE.hp > 0 && this.targetable(r.lastE, r.pos, 999) ? r.lastE : undefined;
        if (enemy === undefined) { r.pickT = 0.2 + Math.random() * 0.1;
        if (r.mode === 'patrol') {
          // Its zone first (or whatever its gun reaches from the post), then the zones next door, then close by, and only
          // when all of that is quiet, the nearest fight anywhere. Checked every frame, so it comes back as soon as its zone needs it.
          let tier = 4, cands = [];
          for (const e of this.enemies) {
            if (!this.targetable(e, r.pos, 999) || !this.floor.has(M.tileKey(Math.round(e.pos.x), Math.round(e.pos.z)))) continue;
            const k = dist2d(e.pos.x - home.x, e.pos.z - home.z) <= st.range + 2 || (e.spBoss && this.coreDistance(e.pos) < 4) ? 0 : this.zoneTier(r, e.pos.x, e.pos.z); // a milestone boss at the reactor: everybody comes
            if (k < tier) { tier = k; cands = [e]; } else if (k === tier) cands.push(e);
          }
          if (cands.length) { const set = new Set(cands); enemy = pick(e => set.has(e)); }
        }
        else enemy = pick(e => this.targetable(e, r.pos, r.mode === 'guard' ? st.range + 4 : st.range + 2));
        if (this.coreFoes.length && r.mode !== 'follow' && (!enemy || dist2d(enemy.pos.x - r.pos.x, enemy.pos.z - r.pos.z) > st.range + 1)) enemy = this.nearestOf(this.coreFoes, r.pos) || enemy;
        r.lastE = enemy || null; }
        // A bite is coming down on it: out of the circle first.
        const bite = this.spRun?.danger, out = bite ? dist2d(r.pos.x - bite.x, r.pos.z - bite.z) : 99;
        if (bite && out < bite.r + 0.8) { const k = (bite.r + 1.6) / Math.max(0.2, out), x = bite.x + (r.pos.x - bite.x) * k, z = Math.max(r.pos.z, bite.z + (r.pos.z - bite.z) * k) + 0.6; goal = this.walkable(Math.round(x), Math.round(z)) ? { x, z } : { x: r.pos.x, z: r.pos.z + 3 }; speed *= 1.5; }
        else if (enemy) {
          const d = Math.max(0, dist2d(enemy.pos.x - r.pos.x, enemy.pos.z - r.pos.z) - (enemy.def.eater ? enemy.def.radius : 0)); // its snout is as wide as a room
          r.dir = new THREE.Vector3(enemy.pos.x - r.pos.x, 0, enemy.pos.z - r.pos.z).normalize();
          if (d > st.range * (melee ? 1 : 0.85)) goal = enemy.pos; // run at it
          else {
            goal = null; r.attacking = true;
            if (melee) {
              if ((r.cool -= dt) <= 0) { r.cool = 1 / st.rate; if (st.splash) { for (const e of [...this.enemies]) if (this.targetable(e, enemy.pos, st.splash)) this.hitEnemy(e, st.dmg, 'robot'); this.ringFx(enemy.pos.x, 0.3, enemy.pos.z, 0xff9a3c, st.splash, 0.25); this.addShake(0.15); } else { this.hitEnemy(enemy, st.dmg, 'robot'); this.ringFx(enemy.pos.x, 0.3, enemy.pos.z, 0xff9a3c, 0.8, 0.2); } }
            } else if (r.type === 'halcon') {
              if ((r.cool -= dt) <= 0) {
                r.cool = 1 / st.rate;
                const targets = this.enemies.filter(e => this.targetable(e, r.pos, st.range)).sort((a, b) => b.hp - a.hp).slice(0, def.missiles);
                targets.forEach((t, i) => this.shoot(new THREE.Vector3(r.pos.x, 2.2, r.pos.z), new THREE.Vector3((i - 1) * 2, 4, 0), st.dmg, 'robot', 0xff8a3a, 3, { homing: t, splash: st.splash }));
              }
            } else if ((r.cool -= dt) <= 0) {
              // Lead the target so fast runners are actually hit.
              r.cool = 1 / st.rate; r.muzzleT = 0.05;
              const y = flying ? 1.2 : 0.55, v = r.type === 'sniper' ? 55 : 32, es = enemy.def.speed * enemy.speedK * (enemy.slow > 0 ? 0.5 : 1), tt = d / v;
              const aim = new THREE.Vector3(enemy.pos.x + enemy.dir.x * es * tt - r.pos.x, 0, enemy.pos.z + enemy.dir.z * es * tt - r.pos.z).normalize();
              this.shoot(new THREE.Vector3(r.pos.x + aim.x * 0.4, y, r.pos.z + aim.z * 0.4), aim.multiplyScalar(v), st.dmg, 'robot', r.type === 'sniper' ? 0x8fdfff : st.slows ? 0xaee9ff : 0xffd060, r.type === 'sniper' ? 0.5 : 0.4, { pierce: st.pierce, slows: st.slows, splash: r.type === 'soldier' ? st.splash : 0 });
            }
          }
        }
      }
      this.moveRobot(r, goal, speed, flying, dt);
    }
  }
  // Mechanics fix whatever is nearest to you; they stick to a job until it is done.
  mechanicWork(r, st, repairs, claimed, dt) {
    // Each mechanic works its own patch: its patrol zone, the spot it guards or the area around you if it follows you.
    const p = this.player, anchor = r.mode === 'patrol' ? r.post : r.mode === 'guard' ? r.post : p.dead ? r.pos : p.pos, dist = t => dist2d(t.x - anchor.x, t.z - anchor.z);
    // Posted mechanics: their zone first, then the zones next door, then nearby, and only if all of that is fine, anywhere.
    // Halfway through a job it does not look at the whole list again: only a few times a second.
    const going = r.repair && r.repair.n === this.fixN && !this.fixUrgent && !(r.lvl < 3 && r.repair.wreck) && (r.jobT = (r.jobT || 0) - dt) > 0; if (!going) r.jobT = 0.25;
    let tierMax = 3;
    if (!going && r.mode === 'patrol') { tierMax = 4; for (const t of repairs) if (t.ref !== r && (!t.wreck || r.lvl >= 3) && t.ref !== r.skip?.ref) tierMax = Math.min(tierMax, this.zoneTier(r, t.x, t.z)); }
    const inScope = t => r.mode === 'patrol' ? this.zoneTier(r, t.x, t.z) <= tierMax : r.mode === 'guard' ? dist2d(t.x - r.post.x, t.z - r.post.z) <= 7 : dist(t) <= 10;
    if (r.skip && (r.skip.t -= dt) <= 0) r.skip = null;
    const canWreck = r.lvl >= 3, pick = t => (!t.wreck || canWreck) && t.ref !== r.skip?.ref && inScope(t);
    const urgent = this.fixUrgent && repairs.find(t => t.urgent && t.ref !== r.skip?.ref && dist2d(t.x - r.pos.x, t.z - r.pos.z) < 30);
    let best = going ? r.repair : urgent || (r.repair && repairs.find(t => t.ref === r.repair.ref && pick(t)));
    if (!going && !urgent && (!best || (r.lvl < 3 && best.wreck))) {
      best = null;
      for (const t of repairs) { if (t.ref === r || !pick(t) || (claimed.has(t.ref) && r.repair?.ref !== t.ref)) continue; if (!best || dist(t) < dist(best)) best = t; }
    }
    r.repair = best || null;
    if (!best) return r.post;
    if (dist2d(best.x - r.pos.x, best.z - r.pos.z) < 1.4 + (best.ref === this.reactor ? 1.2 : 0.6)) {
      const jam = this.jammed(r.pos.x, r.pos.z) || this.jammed(best.x, best.z);
      if (jam) { r.working = false; if (Math.random() < dt * 3) { this.burst(r.pos.x, 1, r.pos.z, 0xb07aff, 2, 1.2); if (Math.random() < 0.1) this.floatText('INTERFERENCIA', r.pos.x, 1.6, r.pos.z, 'count'); } return null; }
      r.working = true; r.dir = new THREE.Vector3(best.x - r.pos.x, 0, best.z - r.pos.z).normalize();
      if (Math.random() < dt * 14) this.burst(lerp(r.pos.x, best.x, 0.7), 0.6, lerp(r.pos.z, best.z, 0.7), 0x6dff9c, 1, 0.8);
      if (best.wreck) {
        r.wreckT = (r.wreckT || 0) + dt * (best.wreck.kind === 'machine' ? 0.25 : M.mechanicRate(r.lvl, r.spec) / 0.02);
        if (r.wreckT >= 2.5) {
          r.wreckT = 0; const c = Math.ceil(this.repairCostOf(best.wreck) * (st.half ? 0.5 : 1));
          if (this.save.scrap >= c) { this.save.scrap -= c; this.fix(best.wreck); this.floatText(`-${fmt(c)}`, best.x, 1.2, best.z, 'scrap'); this.updateHud(true); }
          else { if (!r.skip) this.toast('Mecánico: no hay chatarra para levantar eso.'); r.skip = { ref: best.ref, t: 8 }; r.repair = null; }
        }
      } else {
        // A share of the target's life, and never more than MECH_CAP per second on one target however many mechanics work on it.
        const max = best.ref === this.reactor ? this.coreMax : best.ref.maxHp || 0, rate = M.mechanicRate(r.lvl, r.spec) * M.powK(this.save, 'heal'), used = this.healUsed.get(best.ref) || 0;
        const amount = Math.max(0, Math.min(rate * dt, M.MECH_CAP * M.powK(this.save, 'heal') * dt - used)) * max;
        if (amount > 0) { best.heal(amount); this.healUsed.set(best.ref, used + amount / Math.max(1e-9, max)); r.repaired = (r.repaired || 0) + amount; r.rep = r.repaired; r.wrep = (r.wrep || 0) + amount; }
      }
      if (st.half) for (const o of this.robots) if (o !== r && o.hp < o.maxHp && dist2d(o.pos.x - r.pos.x, o.pos.z - r.pos.z) < 2.5) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * M.mechanicRate(r.lvl, r.spec) * 0.3 * dt);
      return null;
    }
    return { x: best.x, z: best.z };
  }
  moveRobot(r, goal, speed, flying, dt) {
    speed *= this.gravK || 1;
    r.moving = false;
    if (!goal || dist2d(goal.x - r.pos.x, goal.z - r.pos.z) <= 0.25) { r.stuckT = 0; return; }
    const step = flying ? goal : this.robotGoalStep(r, goal);
    if (step.tp) { const k = M.tileKey(Math.round(r.pos.x), Math.round(r.pos.z)); r.portalLock = null; if (dist2d(Math.round(r.pos.x) - r.pos.x, Math.round(r.pos.z) - r.pos.z) < 0.3) { this.usePortal(r, r.pos); return; } step.x = Math.round(r.pos.x); step.z = Math.round(r.pos.z); void k; }
    const v = new THREE.Vector3(step.x - r.pos.x, 0, step.z - r.pos.z), len = v.length();
    if (len <= 0.01) return;
    v.multiplyScalar(Math.min(len, speed * dt) / len);
    for (const o of this.robots) { if (o === r) continue; const dx = r.pos.x - o.pos.x, dz = r.pos.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.36 && d2 > 1e-6) { const d = Math.sqrt(d2); v.x += (dx / d) * (0.6 - d) * 0.2; v.z += (dz / d) * (0.6 - d) * 0.2; } }
    const bx = r.pos.x, bz = r.pos.z, nx = r.pos.x + v.x, nz = r.pos.z + v.z;
    if (flying || !this.solidAround(nx, r.pos.z, 0.2)) r.pos.x = nx; if (flying || !this.solidAround(r.pos.x, nz, 0.2)) r.pos.z = nz;
    r.moving = true;
    if (!r.attacking) r.dir = v.clone().normalize();
    // Wedged against a corner: hop to the centre of the next tile on the path.
    if (!flying && dist2d(r.pos.x - bx, r.pos.z - bz) < speed * dt * 0.2) { if ((r.stuckT += dt) > 0.8) { r.stuckT = 0; if (this.walkable(Math.round(step.x), Math.round(step.z))) { r.pos.x = Math.round(step.x); r.pos.z = Math.round(step.z); } else { r.pos.x = Math.round(r.pos.x); r.pos.z = Math.round(r.pos.z); } } }
    else r.stuckT = 0;
  }

  // ---------------- Cinematic effects ----------------
  after(secs, fn) { this.timers.push({ t: secs, fn }); }
  slowmo(scale, secs) { if (this.slowT > 0 && this.slowScale < scale) return; this.slowScale = scale; this.slowT = secs; }
  focusOn(x, z, secs) { this.camFocus = { x, z, t: secs }; }
  // What a facility does right now, in numbers.
  facilityInfo(ref) {
    const s = this.save, n = s.wave + 1, f = M.FACILITIES[ref.id], L = id => s.research[id] || 0, out = [`<p>${esc(f.text)}</p>`];
    if (ref.id === 'oxigeno') out.push(`<dl><dt>Aire</dt><dd>${ref.dead ? `${Math.round((this.oxygen ?? 1) * 100)} % · se acaba` : '100 % · todo en orden'}</dd><dt>Sin aire</dt><dd>no puedes disparar ni usar habilidades, los robots se apagan y los marines aliados se ahogan</dd>${L('hidroponia') ? `<dt>Jardín</dt><dd>+${fmt(M.gardenShards(n, s))} esquirlas al acabar la oleada (Hidroponía ${L('hidroponia')})</dd>` : '<dt>Jardín</dt><dd>investiga Hidroponía (oleada 110) para que dé esquirlas</dd>'}</dl>`);
    if (ref.id === 'minero') out.push(`<dl><dt>Minería</dt><dd>+${fmt(M.miningScrap(n, s))} de chatarra al acabar la oleada (nivel ${L('mineria')})</dd></dl>`);
    if (ref.id === 'prensa') out.push(`<dl><dt>Recupera</dt><dd>el ${Math.round(M.salvageK(s) * 100)} % de lo que te destruyan en cada oleada</dd><dt>Última oleada</dt><dd>${fmt(this.lastSalvage || 0)} de chatarra</dd></dl>`);
    if (ref.id === 'pista') out.push(`<dl><dt>Escuadrón</dt><dd>${M.squadSize(s)} marines cada ${M.squadEvery(s)} s durante la oleada</dd><dt>Gratitud de la flota</dt><dd>${M.fleetThanks(s)} misiones cumplidas (+${Math.round(4 * M.fleetThanks(s))} % de fuerza)</dd></dl>`);
    return out.join('');
  }
  // Park the camera somewhere (menus stay open); it comes back by itself like the free camera.
  lookAt(x, z) { this.camFree = { x, z }; this.lastInput = performance.now(); }
  // The logbook entries (cached: they only change with the wave, the record, what you have seen and the lab).
  logEntries() {
    const s = this.save, key = `${s.wave}|${s.best}|${(s.known || []).length}|${s.seen.length}|${M.moduleLevel(s, 'lab')}|${Object.keys(s.research || {}).length}|${Object.keys(s.achievements || {}).length}`;
    if (this.logCache?.key !== key) this.logCache = { key, list: M.logbook(s) };
    return this.logCache.list;
  }
  logUnread() { const r = new Set(this.save.logSeen || []); return this.logEntries().filter(e => !r.has(e.id)).length; }
  // ---- The Bitácora's glossary (glossary.js): what each thing is, what it does and what to do; what comes next wave goes first.
  logViewNow() { if (!this.logView) { try { this.logView = localStorage.getItem('deriva:logview'); } catch {} } return this.logView === 'log' ? 'log' : 'glos'; }
  logTabs(fresh) { const v = this.logViewNow(); return `<div class="dv-mtabs"><button type="button" class="${v === 'glos' ? 'on' : ''}" data-act="logview" data-arg="glos">¿Qué es cada cosa?</button><button type="button" class="${v === 'log' ? 'on' : ''}" data-act="logview" data-arg="log">Novedades por oleada${fresh ? ` (${fresh})` : ''}</button></div>`; }
  renderGlossary(el, head) {
    const s = this.save, g = GL.glossary(s), by = new Map(g.entries.map(e => [e.id, e])), next = this.phase === 'wave' || this.phase === 'build' ? GL.inWave(s.wave + 1, s).map(id => by.get(id)).filter(Boolean) : [];
    const card = (e, top) => `<article class="dv-gl" ${top ? '' : `data-gl="${esc(e.id)}"`} data-text="${esc(`${e.name} ${e.what} ${e.todo || ''} ${e.keys || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))}">
      <h4><span class="dv-logpic">${e.foe && s.seen.includes(e.foe) ? thumb(`enemy:${e.foe}`) : e.color ? icon('dna', `#${e.color.toString(16).padStart(6, '0')}`) : icon(...glossIcon(e))}</span>${esc(e.name)}<small>desde la ${e.from}</small></h4>
      <p>${esc(e.what)}</p>${e.list ? `<ul>${e.list.map(([a, b]) => `<li><b>${esc(a)}</b> ${esc(b)}</li>`).join('')}</ul>` : ''}${e.todo ? `<p class="todo"><b>Qué hacer:</b> ${esc(e.todo)}</p>` : ''}
      ${e.foe && s.seen.includes(e.foe) ? `<button type="button" class="dv-btn small" data-act="bpick" data-arg="${e.foe}">${icon('skull', '#ff6fd8')} Verlo en el bestiario</button>` : ''}${e.panel ? `<button type="button" class="dv-btn small" data-act="panel" data-arg="${e.panel[0]}">${e.panel[1]}</button>` : ''}</article>`;
    const secs = GL.GLOSSARY_SECTIONS.map(([id, icon, label]) => [id, icon, label, g.entries.filter(e => e.sec === id)]).filter(x => x[3].length);
    el.innerHTML = head('Bitácora', `${g.entries.length} COSAS EXPLICADAS${g.hidden ? ` · ${g.hidden} POR DESCUBRIR` : ''}`) + this.logTabs(this.logUnread()) +
      `<input type="search" class="dv-glfind" data-glfind placeholder="Busca: fusionar, baliza, mascota, caer…" aria-label="Buscar en el glosario">
      <div class="dv-glhot">${GL.HOT.filter(([, id]) => by.has(id)).map(([label, id]) => `<button type="button" class="dv-chipx" data-act="gloss" data-arg="${id}">${label}</button>`).join('')}</div>
      <div class="dv-logcats">${secs.map(([id, icon, label, list]) => `<button type="button" data-act="glsec" data-arg="${id}">${icon} ${label} <b>${list.length}</b></button>`).join('')}</div>` +
      (next.length ? `<section class="dv-glsec next"><h5>▶ En la oleada ${s.wave + 1}${this.phase === 'wave' ? ', ahora mismo' : ''}</h5>${next.map(e => card(e, true)).join('')}</section>` : '') +
      secs.map(([id, icon, label, list]) => `<section class="dv-glsec" data-glsec="${id}"><h5>${icon} ${label}</h5>${list.map(e => card(e)).join('')}</section>`).join('') +
      '<p class="dv-meta" data-glnone hidden>Nada con ese nombre. Puede que todavía no haya salido en tu partida.</p>';
    const at = this.glossAt; this.glossAt = null;
    if (at) requestAnimationFrame(() => { const c = el.querySelector(`[data-gl="${CSS.escape(at)}"]`); if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('hit'); } });
  }
  filterGlossary(q) {
    const t = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); let n = 0;
    for (const c of this.el.panel.querySelectorAll('.dv-gl')) { const ok = !t || t.split(/\s+/).every(w => c.dataset.text.includes(w)); c.hidden = !ok; if (ok) n++; }
    for (const x of this.el.panel.querySelectorAll('.dv-glsec')) x.hidden = ![...x.querySelectorAll('.dv-gl')].some(c => !c.hidden);
    this.el.panel.querySelector('[data-glnone]').hidden = n > 0;
  }
  // Read / unread, one by one or all at once (Bitácora and bestiary).
  markLog(ids, read) { const set = new Set(this.save.logSeen || []); for (const id of ids) { if (read) set.add(id); else set.delete(id); } this.save.logSeen = [...set]; this.persist(); this.renderTools(); }
  markBeast(type, read) { const set = new Set(this.save.bread || []); if (read) set.add(type); else set.delete(type); this.save.bread = [...set]; this.persist(); this.renderTools(); }
  saveMando() { try { localStorage.setItem('deriva:mando', JSON.stringify({ tab: this.mandoTab, view: this.mandoView })); } catch {} }
  recenter() { this.camFree = null; this.camFocus = null; }
  // The camera only moves on its own for what really matters (bosses, enemy frigates, the end of a wave), never while you are
  // moving or more often than every 10 s. Everything else (a hatch falling, a turret destroyed…) is a ping on the edge of the
  // screen that you can click to look. Pause menu → Cámara automática: siempre, solo lo importante, nunca.
  autoFocus(x, z, secs, important = false) {
    const now = performance.now(), mode = this.camMode || 'importante';
    if (mode === 'nunca' || (mode === 'importante' && !important)) { this.ping(x, z); return; }
    if (mode === 'importante' && (now - (this.lastAutoCam || -1e9) < 10000 || now - (this.lastMoveInput || -1e9) < 1500)) { this.ping(x, z); return; }
    this.lastAutoCam = now; this.focusOn(x, z, secs);
  }
  ping(x, z, label = '', color = '#ffb060') {
    const box = this.el.pings; if (!box) return;
    if (box.childElementCount > 6) box.firstElementChild?.remove();
    const el = document.createElement('button'); el.type = 'button'; el.className = 'dv-ping'; el.style.setProperty('--c', color);
    el.innerHTML = `<i></i>${label ? `<span>${esc(label)}</span>` : ''}`; el.title = 'Ver'; el.onclick = ev => { ev.stopPropagation(); this.focusOn(x, z, 1.6); el.remove(); };
    box.append(el); (this.pings ||= []).push({ x, z, el, t: 5 });
  }
  updatePings(real) {
    if (!this.pings?.length) return;
    const W = this.viewW, H = this.viewH, m = 28;
    for (const p of this.pings) {
      p.t -= real; if (p.t <= 0) { p.el.remove(); continue; }
      let [sx, sy] = this.project(new THREE.Vector3(p.x, 0, p.z)); const off = sx < m || sy < m || sx > W - m || sy > H - m;
      const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy, k = off ? Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (H / 2 - m) / Math.abs(dy || 1e-6)) : 1;
      if (off) { sx = cx + dx * k; sy = cy + dy * k; }
      p.el.style.transform = `translate(${sx}px, ${sy}px)`; p.el.classList.toggle('edge', off); p.el.style.setProperty('--a', `${Math.atan2(dy, dx)}rad`); p.el.style.opacity = String(Math.min(1, p.t));
    }
    this.pings = this.pings.filter(p => p.t > 0);
  }
  punch(amount) { this.kick = Math.max(this.kick, amount); }
  addShake(v) { this.shake = Math.min(1.6, Math.max(this.shake, v)); }
  flashScreen(color = '#ffffff', amount = 0.8) { const f = this.el.flash; f.style.background = color; f.style.transition = 'none'; f.style.opacity = amount; void f.offsetWidth; f.style.transition = 'opacity .6s ease-out'; f.style.opacity = 0; }
  vignette(rgb, amount) { this.vigColor = rgb; this.vig = Math.min(1, Math.max(this.vig, amount)); }
  letterbox(secs) { this.el.bars.classList.add('on'); clearTimeout(this.barsTimer); this.barsTimer = setTimeout(() => this.el.bars.classList.remove('on'), secs * 1000); }
  // A title card in the middle of the screen with cinematic bars.
  cinematic({ title, sub = '', kind = '', secs = 2.6, slow = 0, focus = null, eyebrow = '' }) {
    const c = this.el.cine;
    c.className = `dv-cine ${kind}`; c.innerHTML = `${eyebrow ? `<small>${esc(eyebrow)}</small>` : kind === 'boss' ? '<small>AMENAZA DETECTADA</small>' : kind === 'era' ? '<small>NUEVA ERA</small>' : ''}<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    void c.offsetWidth; c.classList.add('on'); clearTimeout(this.cineTimer); this.cineTimer = setTimeout(() => c.classList.remove('on'), secs * 1000);
    this.letterbox(secs + 0.3);
    if (slow) this.slowmo(slow, secs * 0.8);
    if (focus) this.autoFocus(focus.x, focus.z, secs * 0.9, kind === 'boss' || kind === 'boss escort');
  }
  // One call for every explosion: light, shockwave, sparks, debris and shake scaled by size.
  explosionFx(x, z, size = 1, color = 0xffb060, y = 0.5) {
    this.tacticalFx?.impact(this,x,z,size,color); this.luz.flash(x, 1.2, z, 3 + size * 2.4, color, 9 + size * 9, 0.3 + size * 0.08);
    this.flashLight.position.set(x, 1.5, z); this.flashLight.color.set(color); this.flashLight.intensity = Math.max(this.flashLight.intensity, 10 + size * 12);
    this.ringFx(x, 0.15, z, 0xffffff, 1.2 * size + 0.8, 0.35); this.ringFx(x, 0.2, z, color, 1.8 * size + 1, 0.55); this.glowFx(x, 0.5, z, color, 1.1 + size * 1.2, 0.3);
    this.burst(x, y, z, color, Math.round(14 * size), 2.5 + size); this.burst(x, y, z, 0xffffff, Math.round(5 * size), 2 + size);
    this.debris(x, y, z, size > 1.5 ? 0x4a5566 : color, Math.round(5 * size), 3 + size * 1.5);
    this.addShake(0.12 + size * 0.18);
    if (size >= 2) this.punch(Math.min(0.35, size * 0.06));
  }
  // Kill streaks: kills close together build a counter on screen that grows and changes name; it fades a moment after the last.
  streakAdd(k) {
    const st = this.streak ||= { n: 0, t: 0, best: 0, shown: 0 }; st.n += k; st.t = 1.6;
    if (st.n < 10) return;
    let el = this.stage.querySelector('.dv-streak'); if (!el) { el = document.createElement('div'); el.className = 'dv-streak'; this.stage.querySelector('.dv-hud').append(el); }
    const name = st.n >= 500 ? 'APOCALIPSIS' : st.n >= 200 ? 'EXTERMINIO' : st.n >= 100 ? 'MASACRE' : st.n >= 40 ? 'CARNICERÍA' : 'RACHA';
    if (name !== st.name) { st.name = name; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); if (st.n >= 40) { this.punch(0.12); this.sound.ui(); } }
    el.dataset.tier = name; el.innerHTML = `<small>${name}</small><b>×${st.n.toLocaleString('es-ES')}</b>`; el.style.opacity = 1;
  }
  updateStreak(real) {
    const st = this.streak; if (!st || st.t <= 0) return;
    if ((st.t -= real) <= 0) { st.n = 0; st.name = null; const el = this.stage.querySelector('.dv-streak'); if (el) el.style.opacity = 0; }
  }
  // A death you can see: a white flash, it swells, collapses and sinks (fliers drop), with shards of its colour.
  // Light that drips off its back, dust where the body leaves the floor, and the ground trembling as it crawls.
  wormFx(e, dt) {
    const segs = e.mesh.userData.parts.segs, v = this._wormV || (this._wormV = new THREE.Vector3()), hue = e.mesh.userData.hue?.getHex() || 0x36b4ff;
    if (Math.random() < dt * 14) { segs[Math.floor(Math.random() * segs.length)].getWorldPosition(v); if (v.y > 0.2) this.burst(v.x + (Math.random() - 0.5), v.y + 0.9, v.z + (Math.random() - 0.5), hue, 1, 0.9); }
    const hole = e.trail?.[e.trail.length - 1]; if (hole && segs[segs.length - 1].position.y < 0.2 && Math.random() < dt * 16) { this.burst(hole.x + (Math.random() - 0.5) * 2.4, 0.15, hole.z + (Math.random() - 0.5) * 2.4, 0x6a7484, 2, 2.4); if (Math.random() < 0.3) this.debris(hole.x, 0.2, hole.z, 0x3a4452, 1, 4); }
    const mv = dist2d(e.pos.x - (e.lx ?? e.pos.x), e.pos.z - (e.lz ?? e.pos.z)); e.lx = e.pos.x; e.lz = e.pos.z; if (mv > 0.004 && !this.paused) this.addShake(0.03);
    if (e.enraged && Math.random() < dt * 10) this.burst(e.pos.x, 2 + Math.random(), e.pos.z, 0xff3030, 1, 1.5);
  }
  // Its death runs along the body: ring after ring bursts from the tail to the head, and the head goes last.
  wormDeath(e) {
    const m = e.mesh, p = m.userData.parts, n = p.segs.length, v = new THREE.Vector3(), hue = m.userData.hue?.getHex() || 0x36b4ff; e.sp = { phase: 2 }; e.castT = 0; e.attacking = true; e.intro = 0;
    this.dying.push({ m, t: 0, worm: e }); const gone = o => { o.getWorldPosition(v); o.visible = false; if (v.y < 0) return; this.explosionFx(v.x, v.z, 1.5, hue, 0.8); this.burst(v.x, v.y + 0.4, v.z, hue, 16, 5); this.debris(v.x, 0.6, v.z, 0x1c3766, 5, 6); };
    for (let i = 0; i < n; i++) this.after(0.1 + (i / n) * 1.5, () => gone(p.segs[n - 1 - i]));
    this.after(1.72, () => { gone(p.skull); this.scene.remove(m); this.dying = this.dying.filter(d => d.m !== m); });
  }
  dieFx(e) {
    const m = e.mesh; this.dying ||= [];
    if (m.userData.parts?.worm) { this.wormDeath(e); return; }
    if (m.userData.parts?.grand) { e.eat = null; e.drinking = e.pulling = false; e.lid = undefined; e.intro = 0; this.dying.push({ m, t: 0, grand: e, secs: e.def.eater ? 3.3 : 2.5 }); return; } // each one dies its own way (bosses.js, deadT)
    if (this.dying.length > 50 || e.def.frigate || e.def.static) { this.scene.remove(m); return; }
    { const l = Math.hypot(e.dir.x, e.dir.z) || 1; V.flash(m, true); this.dying.push({ m, t: 0, way: wayOf(e.def), s0: m.scale.x, x0: m.position.x, y0: m.position.y, z0: m.position.z, yaw: m.rotation.y, ax: -e.dir.x / l + (Math.random() - 0.5), az: -e.dir.z / l + (Math.random() - 0.5), rz: (Math.random() - 0.5) * 1.6, side: Math.random() < 0.7 ? -1 : 1, r: e.def.radius || 0.4, c: ENEMY_COLOR[e.type] || 0x9ff6ff }); }
    if ((e.def.radius || 0) >= 0.4 || e.elite) this.debris(e.pos.x, e.def.air ? 0.9 : 0.4, e.pos.z, ENEMY_COLOR[e.type] || 0x9ff6ff, e.def.boss ? 30 : 5, e.def.boss ? 7 : 3);
  }
  // A big one gets in: the doorway shakes, and dust and splinters fly inwards.
  barge(en, def) {
    const x = en.x - en.nx * 0.6, z = en.z - en.nz * 0.6, big = Math.min(1.6, def.radius); this.burst(x, 0.2, z, 0x9aa4b4, Math.round(8 * big), 2.6); this.burst(x, 1.1, z, 0xffc070, Math.round(5 * big), 3.4); if (this.time - (this.bargeT || 0) < 0.35) return; this.bargeT = this.time;
    this.debris(x, 0.5, z, 0x5a6678, 4, 4); if (this.inView(x, z)) { this.ringFx(x, 0.12, z, 0xffb070, 1.2 + big, 0.4); this.addShake(0.08 * big); }
  }
  updateDying(dt) {
    if (!this.dying?.length) return;
    for (const d of this.dying) {
      d.t += dt; if (d.grand) { d.grand.deadT = d.t; V.animateEnemy(d.m, d.grand.type, this.animT, d.grand); if (d.t > d.secs) { this.scene.remove(d.m); d.done = true; } continue; }
      if (d.worm) { V.animateEnemy(d.m, d.worm.type, this.animT * 2.5, d.worm); if (d.t > 8) { this.scene.remove(d.m); d.done = true; } continue; }
      if (d.t > 0.08 && !d.unflashed) { d.unflashed = true; V.flash(d.m, false); }
      const over = die(d); if (d.land) { d.land = false; this.burst(d.m.position.x, 0.15, d.m.position.z, 0x9aa4b4, d.r >= 0.5 ? 9 : 4, 2.2); if (d.r >= 0.7) this.addShake(0.06); } if (d.pop) { d.pop = false; this.burst(d.x0, 0.6, d.z0, d.c, 16, 4.5); }
      if (over) { this.scene.remove(d.m); d.done = true; }
    }
    this.dying = this.dying.filter(d => !d.done);
  }
  bossIntro(e) {
    { const at = e.goal || e.pos; for (let i = 0; i < 4; i++) this.after(0.15 * i, () => { this.ringFx(at.x, 0.2, at.z, i % 2 ? 0xffffff : ENEMY_COLOR[e.type] || 0xff4a4a, 2 + i * 1.6, 0.6); this.debris(at.x, 0.4, at.z, 0x4a5566, 8, 5); }); this.explosionFx(at.x, at.z, 2.4, ENEMY_COLOR[e.type] || 0xff4a4a, 0.5); this.flashScreen('#ffffff', 0.45); }
    const big = e.escort ? M.setPieceFor(this.save.wave + 1)?.name : null;
    this.note(big ? `Llega ${e.def.name}, escolta de ${big}` : `Llega ${e.def.name}`, 'warn');
    const entry = e.goal || e.pos;
    this.cinematic({ ...(big ? { eyebrow: 'LLEGA EL ESCOLTA' } : {}), title: e.def.name.toUpperCase(), sub: big ? `Abre camino a ${big}, que viene justo detrás.` : e.def.text, kind: big ? 'boss escort' : 'boss', secs: 2.8, slow: 0.35, focus: { x: entry.x, z: entry.z } });
    this.vignette('255,60,200', 0.7); this.addShake(0.9); this.punch(0.3); this.sound.boss();
  }
  enrage(e) {
    e.enraged = true; e.speedK *= 1.35; e.dmg *= 1.3; e.pulseT = 1.2;
    V.eliteAura(e.mesh, e.def.radius * 1.6 + 0.4, 0xff2020);
    this.cinematic({ eyebrow: e.def.name.toUpperCase(), title: 'SEGUNDA FASE', sub: this.save.wave + 1 >= 20 && !this.mission ? `Más rápido, más fuerte y con un ataque nuevo: ${SP.bossKit(e.def).map(M.spAttackName).join(' · ')}.` : 'Más rápido y más fuerte.', kind: 'boss', secs: 2, slow: 0.4, focus: { x: e.pos.x, z: e.pos.z } });
    this.burst(e.pos.x, 1.2, e.pos.z, 0xff3030, 60, 5); this.ringFx(e.pos.x, 0.3, e.pos.z, 0xff2020, 5, 0.8); this.addShake(1.1); this.vignette('255,30,30', 0.6); this.sound.boss();
  }
  bossDeath(e, scrap, shards) {
    const x = e.pos.x, z = e.pos.z, color = ENEMY_COLOR[e.type] || 0xffffff;
    this.slowmo(0.25, 1.8); this.autoFocus(x, z, 2.4, true); this.letterbox(2.6); this.punch(0.35);
    for (let i = 0; i < 7; i++) this.after(0.12 + i * 0.16, () => this.explosionFx(x + (Math.random() - 0.5) * 3, z + (Math.random() - 0.5) * 3, 1.5 + Math.random(), i % 2 ? color : 0xffb060, 1 + Math.random()));
    this.after(1.3, () => {
      this.explosionFx(x, z, 4, color, 1.2); this.flashScreen('#ffffff', 0.9); this.addShake(1.6); this.sound.boom();
      this.debris(x, 1.2, z, color, 40, 9); this.ringFx(x, 0.2, z, 0xffffff, 9, 0.9);
      this.cinematic({ title: `${e.def.name.toUpperCase()} HA CAÍDO`, sub: `+${fmt(scrap)} chatarra · +${fmt(shards)} esquirlas`, kind: 'win', secs: 2.4 });
    });
  }
  turretLevelFx(s) {
    s.levelFx = 1;
    const evolve = s.lvl % 5 === 0;
    this.ringFx(s.x, 0.1, s.z, evolve ? 0xff6fd8 : 0xf2c14e, evolve ? 2.4 : 1.4, 0.6);
    this.burst(s.x, 0.8, s.z, evolve ? 0xff6fd8 : 0xf2c14e, evolve ? 40 : 18, evolve ? 4 : 2.5);
    if (evolve) { this.floatText('EVOLUCIONA', s.x, 1.8, s.z, 'evolve'); this.flashLight.position.set(s.x, 1.5, s.z); this.flashLight.color.set(0xff6fd8); this.flashLight.intensity = 30; this.addShake(0.3); this.sound.boss(); }
  }

  // ---------------- Effects ----------------
  // Would anybody see something small here? (What is out of view is not drawn: no sparks for it.)
  inView(x, z, r = 0) { const visor = this.helmet?.on, c = visor ? this.player.pos : this.camTarget; return this.scene !== this.mainScene || (Math.abs(x - c.x) < (visor ? 34 : this.camera.right + 4) + r && Math.abs(z - c.z) < (visor ? 34 : this.camera.top / 0.73 + 5) + r); }
  burst(x, y, z, color, n, speed = 2) {
    if (!this.inView(x, z)) return;
    if (this.fxK < 1) { n *= this.fxK; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); if (!n) return; }
    for (let i = 0; i < n; i++) {
      const id = this.pNext = (this.pNext + 1) % this.pN, p = this.pData[id];
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = speed * (0.3 + Math.random() * 0.7);
      const w = Math.sqrt(1 - u * u) * s; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * w; p.vy = Math.abs(u) * s * 0.8 + 0.5; p.vz = Math.sin(a) * w; p.life = p.max = 0.4 + Math.random() * 0.5; p.s = 0.05 + Math.random() * 0.08; p.g = 1; p.c = color; p.k = 0;
    }
  }
  debris(x, y, z, color, n, speed = 4) {
    if (this.fxK < 1) n = Math.ceil(n * this.fxK);
    const c = this.tmpColor.set(color);
    for (let i = 0; i < n; i++) {
      const id = this.dNext = (this.dNext + 1) % this.dN, q = this.dData[id], a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      Object.assign(q, { x, y, z, vx: Math.cos(a) * s, vy: 2 + Math.random() * speed, vz: Math.sin(a) * s, life: 1.6 + Math.random() * 1.2, s: 0.08 + Math.random() * 0.16, rx: Math.random() * 6, rz: Math.random() * 6, sp: (Math.random() - 0.5) * 14 });
      q.max = q.life; this.chunks.setColorAt(id, c.clone().multiplyScalar(0.6 + Math.random() * 0.5));
    }
    this.chunks.instanceColor.needsUpdate = true;
  }
  // Is there already one like it, just born and in the same place? With two hundred turrets on one spot they piled up into a white stain.
  sameFx(kind, x, z, radius) {
    const l = this.effects; let n = 0; for (let i = l.length - 1; i >= 0 && n < 40; i--, n++) { const f = l[i]; if (f.kind === kind && f.life > f.max * 0.6 && Math.abs(f.x - x) + Math.abs(f.z - z) < 0.25 + radius * 0.3 && f.radius > radius * 0.6) return true; }
    return false;
  }
  ringFx(x, y, z, color, radius, life) {
    if (this.effects.length > 260 || !this.inView(x, z, radius) || this.sameFx('ring', x, z, radius)) return;
    this.effects.push({ obj: null, life, max: life, kind: 'ring', radius, color, x, y, z, pts: null });
  }
  // A ball of light that fades: the heart of a blast, a muzzle, a hit.
  glowFx(x, y, z, color, radius, life) {
    if (this.effects.length > 260 || !this.inView(x, z, radius) || this.sameFx('glow', x, z, radius)) return;
    this.effects.push({ obj: null, life, max: life, kind: 'glow', radius, color, x, y, z, pts: null });
  }
  lightning(points, color, wide = 1) {
    const a = points[0], b = points[points.length - 1]; if (this.effects.length > 260 || !(this.inView(a.x, a.z) || this.inView(b.x, b.z))) return;
    // A handful of bolts on the same target tell it all: with four hundred coils on one boss there was only white.
    { const l = this.effects; let n = 0, all = 0; for (let i = l.length - 1; i >= 0; i--) { const f = l[i]; if (f.kind !== 'line') continue; all++; if (Math.abs(f.x - b.x) + Math.abs(f.z - b.z) < 1.2) n++; } if (n > 7 || all > 60) return; }
    const pts = [];
    for (let i = 0; i < points.length - 1; i++) { const u = points[i], v = points[i + 1], n = Math.max(3, Math.min(9, Math.round(u.distanceTo(v) * 1.6))), amp = 0.12 + Math.min(0.3, u.distanceTo(v) * 0.05); for (let k = 0; k < n; k++) { const f = k / n, j = k ? amp : 0; pts.push(u.x + (v.x - u.x) * f + (Math.random() * 2 - 1) * j, u.y + (v.y - u.y) * f + (Math.random() * 2 - 1) * j, u.z + (v.z - u.z) * f + (Math.random() * 2 - 1) * j); } }
    pts.push(b.x, b.y, b.z);
    if (this.dv) for (let i = 0; i < pts.length; i += 3) { this.warpVec(TMP.set(pts[i], pts[i + 1], pts[i + 2])); pts[i] = TMP.x; pts[i + 2] = TMP.z; }
    this.luz.flash(a.x, 1, a.z, 2.6, color, 4, 0.16); this.luz.flash(b.x, 0.9, b.z, 3, color, 5, 0.18);
    this.effects.push({ obj: null, life: 0.17, max: 0.17, kind: 'line', radius: 0.075 * wide, color, x: b.x, y: b.y, z: b.z, pts });
  }
  floatText(text, x, y, z, kind) {
    if (this.floaters.length > 60 * this.fxK) return;
    const el = document.createElement('div'); el.className = `dv-float ${kind}`; el.innerHTML = `${esc(text)}${kind === 'shard' ? ICON.shard : kind === 'scrap' ? ICON.scrap : ''}`; this.worldLayer.append(el);
    this.floaters.push({ el, pos: new THREE.Vector3(x, y, z), life: 1 });
  }
  project(pos) {
    const v = pos.clone(); if (this.dv) this.warpVec(v); if (this.helmet?.on) { const q = Math.abs(v.x - this.player.pos.x) + Math.abs(v.z - this.player.pos.z) < 16 && this.helmet.project(v.x, v.y, v.z); return q ? [q[0] + this.viewW / 2, q[1] + this.viewH / 2] : [-9999, -9999]; }
    v.project(this.camera); return [(v.x + 1) / 2 * this.viewW, (1 - v.y) / 2 * this.viewH]; }
  visuals(dt, real = dt) {
    if (this.dv) this.updateDetachVis(this.paused ? 0 : real);
    GR.tickEaten(this, this.paused ? 0 : real);
    W.tickImpact(this);
    this.updateDying(dt); this.updateStreak(real);
    this.pw?.visuals(this.paused ? 0 : dt); this.thumbs?.tick(this.stage, this.phase === 'wave' ? 1 : 2);
    if (this.portraits) { const now = performance.now(); for (const p of this.portraits) p.tick(this.stage, now); }
    const t = this.animT, p = this.player, wave = this.phase === 'wave';
    this.dark = lerp(this.dark, wave && !this.godFlag('daylight') ? 1 : 0, dt * 1.5);
    const flicker = wave && Math.random() < 0.03 ? 0.4 : 1;
    const night = this.eclipse && wave ? 0.12 : 1;
    this.hemi.intensity = lerp(1.2, 0.28, this.dark) * flicker * night; this.sun.intensity = lerp(1.9, 0.4, this.dark) * night;
    const optics = M.opticsK(this.save.research);
    this.flashlight.intensity = p.dead ? 0 : lerp(4, 80, this.dark); this.flashlight.distance = 12 * optics;
    this.flashlight.position.set(p.pos.x, 1.2, p.pos.z); this.flashlight.target.position.set(p.pos.x + Math.sin(p.yaw) * 5, 0, p.pos.z + Math.cos(p.yaw) * 5);
    this.luz.tick(real);
    if (this.camFocus && (this.camFocus.t -= real) <= 0) this.camFocus = null;
    // A free camera goes back to the marine when you walk, tap the wheel or leave everything alone for a few seconds.
    if (this.camFree && !this.pan && (p.moving || performance.now() - (this.lastInput || 0) > 8000)) this.camFree = null;
    if (this.helmet?.on) this.camFocus = this.camFree = null;
    const focus = this.camFocus || this.camFree || p.pos;
    this.camTarget.lerp(new THREE.Vector3(focus.x, 0, focus.z), Math.min(1, real * (this.camFocus ? 3 : 5)));
    this.kick = Math.max(0, this.kick - real * 1.8);
    this.wideT = Math.max(0, (this.wideT || 0) - real); this.wide = lerp(this.wide || 0, this.wideT > 0 && this.camMode !== 'nunca' ? 1 : 0, Math.min(1, real * 2.2)); const zoomNow = this.zoom * (1 - this.kick * 0.25 + (this.wide > 0.004 ? this.wide * 0.38 : 0)); if (Math.abs(zoomNow - (this.lastZoom || 0)) > 0.001) { this.lastZoom = zoomNow; const hh = zoomNow / 2, c = this.camera; c.left = -hh * this.aspect; c.right = hh * this.aspect; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix(); }
    const trauma = Math.min(1.6, this.shake), amp = trauma * trauma * 0.9, tt = this.animT * 38;
    const sx = (Math.sin(tt * 1.1) + Math.sin(tt * 2.3) * 0.5) * amp * 0.5, sz = (Math.cos(tt * 1.7) + Math.sin(tt * 3.1) * 0.5) * amp * 0.5; this.shake = Math.max(0, this.shake - real * 1.6);
    // Screen-space effects: vignette and the heartbeat when the reactor is low.
    this.vig = Math.max(0, this.vig - real * 1.2);
    const coreLow = wave && !this.mission && this.coreHp / (this.coreMax || 1) < 0.3 ? 0.25 + Math.max(0, Math.sin(this.animT * 7)) * 0.25 : 0;
    const vig = Math.max(this.vig, coreLow); this.el.vig.style.opacity = vig.toFixed(3); if (coreLow > this.vig) this.el.vig.style.setProperty('--vig', '255,30,30'); else this.el.vig.style.setProperty('--vig', this.vigColor);
    this.camera.position.set(this.camTarget.x + sx, 17, this.camTarget.z + 16 + sz); this.camera.lookAt(this.camTarget.x + sx, 0, this.camTarget.z + sz);
    this.sun.position.set(this.camTarget.x - 9, 20, this.camTarget.z + 6); this.sun.target.position.set(this.camTarget.x, 0, this.camTarget.z);
    { // The sky: its sector follows the wave (a jump with a warp when you reach a new one), and it reacts to the fight.
      const sn = this.mission ? this.spaceN || 1 : (this.save?.wave || 0) + 1;
      if (sn !== this.spaceN) { this.spaceFx.setWave(sn, this.spaceN != null && sn === this.spaceN + 1 && this.phase !== 'title'); this.spaceN = sn; }
      if ((this.moodT = (this.moodT || 0) - real) <= 0) { this.moodT = 0.4; this.spaceMood = { wave: this.phase === 'wave', boss: this.phase === 'wave' && this.enemies.some(e => e.def?.boss && !e.dead), danger: Boolean(wave && !this.mission && this.coreHp / (this.coreMax || 1) < 0.3) };
        // The music burns with the fight: how many are alive, a boss, the reactor in danger.
        if (this.phase === 'wave') this.sound.setTension(Math.min(1, Math.max(this.spaceMood.boss ? 0.85 : 0, 0.45 + 0.4 * Math.min(1, this.enemies.length / 250)) + (this.spaceMood.danger ? 0.15 : 0))); }
      const c = this.camera; this.spaceFx.update(real, this.animT, this.camTarget, c, { w: c.right - c.left, h: c.top - c.bottom }, this.spaceMood);
    }
    this.playerLight.position.set(p.pos.x, 1.6, p.pos.z);
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 60);
    const coreFrac = clamp(this.coreHp / (this.coreMax || 1), 0, 1);
    this.coreLight.intensity = 22 + Math.sin(t * 4) * 6 * (2 - coreFrac);
    if (this.lamps.length) this.lamps[0].pool.material.opacity=Math.max(0.095,0.32/Math.sqrt(Math.max(1,this.lamps.length/12)));
    V.animateMarine(p.mesh, t, p.moving, p.firing); marineExtras(p.mesh, t, p.moving);
    if (p.flashT > 0) { V.flash(p.mesh, true); if ((p.flashT -= dt) <= 0) V.flash(p.mesh, false); }
    this.tacticalFx.tick(this,t,coreFrac);
    V.animateReactor(this.reactor, t, coreFrac);
    if (this.reactorPulse > 0) { this.reactorPulse = Math.max(0, this.reactorPulse - dt); this.reactor.scale.setScalar(1 + Math.sin((1 - this.reactorPulse) * 12) * 0.08 * this.reactorPulse); }
    if (this.reactorFlash > 0 && (this.reactorFlash -= dt) <= 0) V.flash(this.reactor, false);
    // Crowds: what is off camera is neither animated nor updated (nor drawn), and with a big crowd on screen the far half of it
    // is animated every other frame. That is what lets MAX_ALIVE be 520 at the cost of the old 320.
    // In a crowd, the ones far from the centre of the view become glowing crystal shapes of their colour, all drawn at once
    // (one instanced mesh): far away they look «blurred», and hundreds cost what one does.
    const visor = this.helmet?.on;
    const cx = visor ? p.pos.x : this.camTarget.x, cz = visor ? p.pos.z : this.camTarget.z, crowd = this.enemies.length > this.detail + 80, seeX = visor ? 32 : this.camera.right + 4, seeZ = visor ? 32 : this.camera.top / 0.73 + 4, odd = (this.frameN = (this.frameN || 0) + 1) & 1;
    const imp = this.impostors || (this.impostors = (() => { const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }), M.MAX_ALIVE + 200); m.frustumCulled = false; m.count = 0; m.renderOrder = 3; this.scene.add(m); return m; })());
    // At most `detail` (Núcleo gráfico: Multitud) in full: in a crowd the cut is the distance of the detail-th nearest (never closer than 6).
    let cut = visor ? 24 : 12; if (crowd) { const ds = this._dBuf || (this._dBuf = []); ds.length = 0; for (const e of this.enemies) if (!e.def.boss && (!visor || this.helmet.sees(e.pos.x, 0.8, e.pos.z, 1.5))) ds.push((e.pos.x-cx)**2+(e.pos.z-cz)**2); if (ds.length > this.detail) { cut = Math.max(this.detail < 100 ? 3 : 6, Math.min(visor ? 24 : 12, Math.sqrt(detailLimit(ds,this.detail)))); } }
    let nImp = 0; const mtx = this._impM || (this._impM = new THREE.Matrix4()), q = this._impQ || (this._impQ = new THREE.Quaternion()), sc = this._impS || (this._impS = new THREE.Vector3()), ps = this._impP || (this._impP = new THREE.Vector3()), col = this._impC || (this._impC = new THREE.Color()), up = this._impU || (this._impU = new THREE.Vector3(0, 1, 0));
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i], dist = dist2d(e.pos.x - cx, e.pos.z - cz), off = !e.def.boss && (Math.abs(e.pos.x - cx) > seeX || Math.abs(e.pos.z - cz) > seeZ || Boolean(visor && !this.helmet.sees(e.pos.x, 0.8, e.pos.z, 1.8)));
      const lod = off ? 0 : crowd && !e.def.boss && !e.gift && !e.lead && !e.def.static && dist > cut && e.vis > 0.5 && !e.under ? 1 : 2;
      if (lod < 2) {
        if (!e.offscreen) { e.offscreen = true; e.mesh.visible = false; e.mesh.matrixWorldAutoUpdate = false; } e.lx = e.pos.x; e.lz = e.pos.z;
        if (lod === 1 && nImp < imp.instanceMatrix.count) { const r = (e.def.radius || 0.4) * (e.scale || 1), bob = Math.sin(t * 3 + e.seed * 9) * 0.08; ps.set(e.pos.x, (e.def.air ? 1.1 : 0.45) + bob + r * 0.6, e.pos.z); if (this.dv) this.warpVec(ps); q.setFromAxisAngle(up, t * 1.5 + e.seed * 6); sc.set(r * 0.75, r * 1.5, r * 0.75); mtx.compose(ps, q, sc); imp.setMatrixAt(nImp, mtx); col.setHex(ENEMY_COLOR[e.type] || 0x9ff6ff); if (e.hitT > 0) col.setHex(0xffffff); imp.setColorAt(nImp, col); nImp++; }
        continue;
      }
      if (e.offscreen) { e.offscreen = false; e.mesh.visible = !e.under; e.mesh.matrixWorldAutoUpdate = true; }
      e.mesh.position.set(e.pos.x, 0, e.pos.z);
      if (crowd && !e.def.boss && (i & 1) === odd && dist > 9) continue;
      if (e.dir.lengthSq() > 0.0001) { const want = Math.atan2(e.dir.x, e.dir.z); let diff = want - e.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); e.mesh.rotation.y += diff * Math.min(1, dt * 10); }
      if (e.type === 'herald') e.mesh.userData.parts.pupil.position.x = clamp((p.pos.x - e.pos.x) * 0.03, -0.18, 0.18);
      // The Leviathan's body lies along its path: no squash, lean or pop (they would swing twenty tiles of tail).
      if (e.mesh.userData.parts?.worm) {
        const want = e.baseScale || e.def.meshScale || 1.4, s1 = e.mesh.scale.x; e.mesh.scale.setScalar(s1 + (want - s1) * Math.min(1, dt * 3)); e.mesh.rotation.x = e.mesh.rotation.z = 0; if (e.pulseT > 0) e.pulseT -= dt; e.popT = e.squash = e.rise = 0;
        V.animateEnemy(e.mesh, e.type, t, e); this.wormFx(e, dt); continue;
      }
      // The great bosses: their size changes slowly, nothing squashes or leans them; the one outside the hull stays where it grabbed.
      if (e.mesh.userData.parts?.grand) {
        const want = e.baseScale || 1, s1 = e.mesh.scale.x; e.mesh.scale.setScalar(s1 + (want - s1) * Math.min(1, dt * 3)); e.mesh.rotation.x = e.mesh.rotation.z = 0; if (e.pulseT > 0) e.pulseT -= dt; e.popT = e.squash = e.rise = 0;
        if ((e.def.eater || e.def.driven) && e.bx !== undefined) { e.mesh.position.set(e.bx, 0, e.bz); e.mesh.rotation.y = 0; } else if (e.mesh.userData.parts.still) e.mesh.rotation.y = 0;
        V.animateEnemy(e.mesh, e.type, t, e); if (e.enraged && Math.random() < dt * 10) this.burst(e.pos.x, 2 + Math.random(), e.pos.z, 0xff3030, 1, 1.5); continue;
      }
      V.animateEnemy(e.mesh, e.type, t, e);
      if (e.pulseT > 0) { e.pulseT -= dt; const k = 1 + Math.sin((1 - e.pulseT) * 18) * 0.18 * e.pulseT; e.mesh.scale.setScalar((e.baseScale || 1) * k); } else if (e.baseScale && e.mesh.scale.x !== e.baseScale) e.mesh.scale.setScalar(e.baseScale);
      // Life: a pop when it arrives, a squash when hit, a bob and a lean when it walks.
      { const s0 = e.baseScale || e.meshScale || 1;
        if (e.popT > 0) { e.popT = Math.max(0, e.popT - dt); const k = 1 - e.popT / 0.35; e.mesh.scale.setScalar(s0 * (k < 0.7 ? 0.3 + k : 1 + Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.12)); }
        else if (e.squash > 0 && !(e.pulseT > 0)) { e.squash = Math.max(0, e.squash - dt); const q = e.squash / 0.14; e.mesh.scale.set(s0 * (1 + 0.14 * q), s0 * (1 - 0.18 * q), s0 * (1 + 0.14 * q)); }
        const mv = dist2d(e.pos.x - (e.lx ?? e.pos.x), e.pos.z - (e.lz ?? e.pos.z)); e.lx = e.pos.x; e.lz = e.pos.z;
        if (!e.rise && !e.def.air && !e.def.static && mv > 0.002) e.mesh.position.y = Math.abs(Math.sin(t * 11 + e.seed * 7)) * 0.05 * s0; if (this.hopY && !e.rise && !e.def.static) e.mesh.position.y += this.hopY;
        // The blow (21-12-2026: most of them hit without moving): it leans back while it winds up and lunges at the hit, from the clock of its attack.
        const left = e.attacking && !e.def.static && !e.jumpY ? clamp(e.cool * (e.def.rate || 1), 0, 1) : -1, wind = left >= 0 && left < 0.45 ? 1 - left / 0.45 : 0, hitK = left > 0.75 ? (left - 0.75) / 0.25 : 0;
        if (!e.def.static) e.mesh.rotation.x += ((hitK ? 0.34 * hitK : wind ? -0.2 * wind : e.attacking ? 0.1 : mv > 0.002 && !e.def.air ? 0.07 : 0) - e.mesh.rotation.x) * Math.min(1, dt * (hitK ? 22 : 9));
        if (left >= 0) { const L = (hitK * 0.5 - wind * 0.16) * Math.min(1.4, 0.4 + (e.def.radius || 0.4)) * (e.def.gunner || e.def.lancer || e.def.webber ? -0.35 : 1); e.mesh.position.x += Math.sin(e.mesh.rotation.y) * L; e.mesh.position.z += Math.cos(e.mesh.rotation.y) * L; } }
      if (e.rise > 0) { e.rise = Math.max(0, e.rise - dt * 1.2); e.mesh.position.y = -1.4 * ease(e.rise); if (Math.random() < dt * 30) this.burst(e.pos.x + (Math.random() - 0.5) * 1.5, 0.1, e.pos.z + (Math.random() - 0.5) * 1.5, 0x3a3f4a, 1, 2); }
      if (e.enraged && Math.random() < dt * 10) this.burst(e.pos.x, 1 + Math.random(), e.pos.z, 0xff3030, 1, 1.5);
      if (e.slow > 0 && Math.random() < dt * 4) this.burst(e.pos.x, 0.6, e.pos.z, 0xaee9ff, 1, 0.5);
    }
    imp.count = nImp; if (nImp) { imp.instanceMatrix.needsUpdate = true; if (imp.instanceColor) imp.instanceColor.needsUpdate = true; }
    for (const s of this.structures) {
      if (s.star || s.starObj) FR.starFx(this, s, t);
      if (s.dead || ((Math.abs(s.x - cx) > seeX || Math.abs(s.z - cz) > seeZ) && !(s.levelFx > 0) && !(s.build > 0))) continue; // out of sight it stays still
      V.animateStructure(s.mesh, s.type, t, s); if (M.evolved(s.type, this.save.research)) { if (!s.mesh.userData.parts.evo) { evolve(s.mesh, s.type); this.burst(s.x, 1, s.z, 0xffffff, 8, 3); } animateEvo(s.mesh, t); }
      if (s.levelFx > 0) { s.levelFx = Math.max(0, s.levelFx - dt * 1.4); const head = s.mesh.userData.parts.head; if (head) head.rotation.y = s.aim + ease(1 - s.levelFx) * Math.PI * 2; s.mesh.position.y = Math.sin((1 - s.levelFx) * Math.PI) * 0.35; if (Math.random() < dt * 25) this.burst(s.x + (Math.random() - 0.5) * 0.8, 0.2 + Math.random(), s.z + (Math.random() - 0.5) * 0.8, s.lvl % 5 === 0 ? 0xff6fd8 : 0xf2c14e, 1, 1); } else if (s.mesh.position.y !== (s.sinkY || 0)) s.mesh.position.y = s.sinkY || 0;
      const k0 = s.mesh.userData.k0 || 1; if (s.build > 0) { const k = 1 - s.build / s.buildMax; s.mesh.scale.setScalar((0.35 + 0.65 * ease(k)) * k0); if (Math.random() < dt * 10) this.burst(s.x + (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 0.8, s.z + (Math.random() - 0.5) * 0.8, 0xffe27a, 1, 1); }
      else if (s.mesh.scale.x !== k0) s.mesh.scale.setScalar(k0);
    }
    for (const m of this.mines) V.animateStructure(m.mesh, 'mine', t, m);
    for (const m of this.machines) V.animateMachine(m.mesh, m.id, t, m.dead);
    for (const a of this.allies) {
      if (a.merc) continue; a.mesh.position.set(a.pos.x, 0, a.pos.z); const want = Math.atan2(a.dir.x, a.dir.z); let diff = want - a.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); a.mesh.rotation.y += diff * Math.min(1, dt * 10);
      V.animateMarine(a.mesh, t + a.seed * 3, a.moving, a.firing);
    }
    this.lasers.begin(t);
    for (const s of this.structures) if (s.type==='laser' && s.beam) { this.lasers.add(this,s); if (s.beams) for (const e of s.beams) this.lasers.add(this,s,e); }
    if (this.gunner.beam) { const b = this.gunner.beam; this.lasers.targets.add(b); this.lasers.add(this, this.gunner.s, b); }
    this.lasers.end(); this.gunner.draw();
    for (const r of this.robots) {
      r.mesh.position.set(r.pos.x, 0, r.pos.z);
      const want = Math.atan2(r.dir.x, r.dir.z); let diff = want - r.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); r.mesh.rotation.y += diff * Math.min(1, dt * 10);
      V.animateRobot(r.mesh, r.type, t, r);
    }
    for (const h of this.hatches.values()) {
      V.setHatchState(h.mesh, h.hp / h.maxHp, h.broken, t);
      const alarm = (this.phase === 'build' && h.warn) || (wave && (h.broken || h.hp < h.maxHp));
      h.mesh.userData.parts.light.material = alarm && Math.sin(t * 8) > 0 ? V.ALARM_ON : V.ALARM_OFF;
      if (h.broken && wave && Math.random() < dt * 6) this.burst(h.cx, 0.8, h.cz, 0xffe27a, 1, 1.5);
    }
    for (const h of this.holos || []) { h.edges.material.opacity = h.state === 'available' ? 0.5 + Math.sin(t * 3) * 0.25 : 0.18; h.plane.material.opacity = h.state === 'available' ? 0.05 + Math.sin(t * 3) * 0.03 : 0.02; }
    this.updateFrost(dt);
    if (this.dockAnim) {
      const da = this.dockAnim; da.t = Math.min(1, da.t + dt / (da.slow || 1.6));
      for (const id of da.ids) this.areaGroups[id]?.position.copy(da.from).multiplyScalar(1 - ease(da.t));
      if (da.t >= 1) { const m = this.machines.find(m => m.id === da.mod); if (m) { m.mesh.visible = true; this.explosionFx(m.x, m.z, 2, 0xffe27a, 0.4); this.flashScreen('#e0faff', 0.3); } this.addShake(0.8); this.dockAnim = null; }
    }
    if (this.dozer && this.mouse.inside && this.playing()) {
      const tile = this.hoverTile(), hit = this.dozeTarget(tile);
      if (tile) {
        this.ghost.visible = true; this.ghost.position.set(tile.x, 0, tile.z); this.ghostRing.visible = false;
        const fixing = isFix(this.dozer), col = hit ? (fixing ? 0x6dff9c : 0xff4a4a) : 0x8796a8; this.ghostBox.material = V.mat(col, col, 0.5);
        const r = hit?.ref, v = !hit ? 0 : fixing ? this.repairCostOf(hit) : hit.kind === 'structure' ? M.sellValue({ type: r.type, lvl: r.lvl, fu: r.fu, hp: r.dead ? 0 : r.hp / r.maxHp }, this.save) : M.STRUCTURES[hit.kind].cost;
        const tip = fixing ? `<b>Reparar</b>${hit ? `<span>${hit.kind === 'hatch' ? 'Compuerta' : esc(M.STRUCTURES[r.type].name)}${r.dead || r.broken ? ' (destruida)' : ` · ${Math.round((r.hp / r.maxHp) * 100)} %`} · −${fmt(v)}${this.save.scrap < v ? ' · falta chatarra' : ''}</span>` : '<span>Mantén pulsado y arrastra por encima de lo dañado</span>'}` : `<b>Desmontar</b>${hit ? `<span>${esc(M.STRUCTURES[hit.kind === 'structure' ? r.type : hit.kind].name)}${hit.kind === 'structure' ? ` · nivel ${r.lvl}` : ''} · +${fmt(v)}</span>` : '<span>Arrastra por encima de lo que quieras quitar</span>'}`;
        if (this.el.tip.innerHTML !== tip) this.el.tip.innerHTML = tip;
        this.el.tip.hidden = false; this.el.tip.style.transform = `translate(${this.mouse.cx + 18}px, ${this.mouse.cy + 14}px)`;
      }
    } else if ((this.tool || this.moving) && this.mouse.inside && this.playing()) {
      const tile = this.hoverTile();
      if (tile) {
        this.ghost.visible = true; this.ghost.position.set(tile.x, 0, tile.z);
        const problem = this.moving ? (this.placeable(tile, this.moving, this.moving.type) ? '' : 'Aquí no se puede') : this.placeProblem(tile), col = problem ? 0xff4a4a : 0x55f0ff;
        this.ghostBox.material = V.mat(col, col, 0.5); this.ghostRing.material.color.set(col);
        const d = M.STRUCTURES[this.moving ? this.moving.type : this.tool];
        const tip = `<b>${esc(d.name)}${!this.moving && this.toolLevel() > 1 ? ` · nivel ${this.toolLevel()}` : ''}</b>${this.moving ? `<span>Mover: ${cost(M.moveCost(this.moving.type, this.moving.lvl, this.save, this.moving.fu))}</span>` : `<span>${cost(this.toolCost(), 0, M.structPower(this.tool, this.save))}</span>${this.dragBuild?.n > 1 ? `<span>${this.dragBuild.n} puestas · ${fmt(this.dragBuild.spent)}</span>` : ''}`}${problem ? `<em>${problem}</em>` : ''}`;
        if (this.el.tip.innerHTML !== tip) this.el.tip.innerHTML = tip;
        this.el.tip.hidden = false; this.el.tip.style.transform = `translate(${this.mouse.cx + 18}px, ${this.mouse.cy + 14}px)`;
      }
    } else { this.ghost.visible = false; this.el.tip.hidden = true; }
    const sel = this.selected; let sp = null;
    if (['structure', 'machine', 'hole', 'lamp', 'mine'].includes(sel?.kind)) sp = sel.ref; else if (sel?.kind === 'hatch') sp = { x: sel.ref.cx - sel.ref.def.nx, z: sel.ref.cz - sel.ref.def.nz }; else if (sel?.kind === 'reactor') sp = { x: 0, z: 0 };
    this.selRing.visible = Boolean(sp); if (sp) { this.selRing.position.set(sp.x, 0.04, sp.z); this.selRing.rotation.z = t; this.selRing.scale.setScalar(sel.kind === 'reactor' ? 3 : 1); }
    {
      const ref = sel?.ref, k = sel?.kind; let range = 0, at = null;
      if (k === 'structure' && !ref.dead) { const st = M.structureStats(ref.type, ref.lvl, this.save.research, this.save, ref.fu); range = st.range; at = ref; }
      else if (k === 'robot') { range = this.robotStatsOf(ref).range; at = ref.pos; }
      else if (k === 'machine' || k === 'reactor') { const g = M.moduleGun(this.save, k === 'reactor' ? 'reactor' : ref.id); if (g) { range = g.range; at = k === 'reactor' ? { x: 0, z: 0 } : ref; } }
      this.selRange.visible = range > 0.5; if (this.selRange.visible) { this.selRange.position.set(at.x, 0.04, at.z); this.selRange.scale.set(range, 1, range); }
    }
    const rob = sel?.kind === 'robot' ? sel.ref : null; this.postMark.visible = Boolean(rob && rob.mode === 'guard'); if (this.postMark.visible) { this.postMark.position.set(rob.post.x, 0.05, rob.post.z); this.postMark.rotation.z = t * 2; }
    this.mercs.visuals(dt); this.tamer.visuals(dt); this.trader.visuals(dt); this.marines.visuals(t); this.mono.visuals(); GE.barrierVisual(this, dt); this.tickFx(dt);
    if (visor) return;
    for (const l of this.labels) { const [x, y] = this.project(l.pos); l.el.style.transform = `translate(${x}px, ${y}px)`; }
    this.drawBars();
    this.drawMarkers(real);
  }
  // Sparks, debris, rings, beams and the words that float up (the raids use them too).
  tickFx(dt) {
    const dm = this.dummy, B = this.bank, size = this.helmet?.on ? 0.55 : 1; let live = 0; B.begin(this.scene); // at eye height a spark two steps away is as big as a creature
    for (let i = 0; i < this.pN; i++) {
      const q = this.pData[i]; if (q.life <= 0) continue;
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy -= dt * 3 * q.g; q.vx *= 0.97; q.vz *= 0.97; if (q.y < 0.03) { q.y = 0.03; q.vy *= -0.3; } if (q.life <= 0) continue;
      let x = q.x, z = q.z; if (this.dv) { this.warpVec(TMP.set(x, q.y, z)); x = TMP.x; z = TMP.z; }
      const k = q.life / q.max; if (q.k === 1) { B.ball(x, q.y + (1 - k) * 0.25, z, size * (0.16 + 0.5 * (1 - k)), k > 0.45 ? q.c : 0xe0401a, Math.min(1, k * 1.6) * 0.85, k > 0.6 ? 0.3 : 0, 0.25); continue; } // fire: a ball that grows, reddens and goes out
      const w = size * q.s * (0.35 + 0.65 * k), t = 0.05; B.trail(x - q.vx * t, q.y - q.vy * t, z - q.vz * t, x, q.y, z, w, q.c, Math.min(1, k * 2.2), 0.55);
    }
    for (let i = 0; i < this.dN; i++) {
      const q = this.dData[i]; if (q.life <= 0) { if (q.max) { q.max = 0; dm.scale.setScalar(0); dm.position.set(0, -50, 0); dm.updateMatrix(); this.chunks.setMatrixAt(i, dm.matrix); } continue; }
      live++; q.life -= dt; q.vy -= dt * 14; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.sp * dt; q.rz += q.sp * 0.7 * dt;
      if (q.y < q.s / 2) { q.y = q.s / 2; q.vy *= -0.35; q.vx *= 0.6; q.vz *= 0.6; q.sp *= 0.6; }
      dm.position.set(q.x, q.y, q.z); if (this.dv) this.warpVec(dm.position); dm.rotation.set(q.rx, 0, q.rz); dm.scale.setScalar(size * q.s * Math.min(1, q.life / 0.4)); dm.updateMatrix(); this.chunks.setMatrixAt(i, dm.matrix);
    }
    if (live || this.chunksLive) this.chunks.instanceMatrix.needsUpdate = true; this.chunks.visible = live > 0; this.chunksLive = live;
    for (const fx of this.effects) {
      fx.life -= dt; const k = 1 - fx.life / fx.max, f = 1 - k; if (fx.life <= 0) { if (fx.obj) this.scene.remove(fx.obj); continue; }
      if (fx.kind === 'beam') { fx.obj.scale.set(f, 1, f); continue; }
      let { x, z } = fx; if (this.dv && fx.kind !== 'line') { this.warpVec(TMP.set(x, fx.y, z)); x = TMP.x; z = TMP.z; }
      if (fx.kind === 'ring') { const r = 0.2 + (1 - f * f) * fx.radius; B.ring(x, fx.y, z, r, fx.color, 0.8 * f, Math.min(0.45, (0.09 + 0.22 * f) / r)); } else if (fx.kind === 'glow') B.ball(x, fx.y, z, fx.radius * (0.7 + 0.5 * k), fx.color, f * f, 0.22 * f, 0.7);
      else { const p = fx.pts, n = p.length - 3; for (let i = 0; i < n; i += 3) B.bolt(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5], fx.radius * (0.55 + f), fx.color, f); B.ball(p[n], p[n + 1], p[n + 2], fx.radius * 5, fx.color, f * 0.9, 0.2, 0.6); }
    }
    this.drawShots(B); B.end();
    this.effects = this.effects.filter(fx => fx.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.pos.y += dt * 0.9; const [x, y] = this.project(f.pos); f.el.style.transform = `translate(${x}px, ${y}px)`; f.el.style.opacity = Math.min(1, f.life * 2); if (f.life <= 0) f.el.remove(); }
    this.floaters = this.floaters.filter(f => f.life > 0);
  }
  // The shots in the air: a tracer for the fast ones, a ball for what the Vítreos spit and for shells; and the flash of every gun that has just fired.
  drawShots(B) {
    if (this.raid && this.scene !== this.mainScene) return; const visor = this.helmet?.on;
    for (const b of this.bullets) {
      if (b.unseen || !this.inView(b.pos.x, b.pos.z)) continue; const p = b.at; let { x, z } = p; if (this.dv) { this.warpVec(TMP.set(x, p.y, z)); x = TMP.x; z = TMP.z; }
      if (b.big) { B.ball(x, p.y, z, b.shell ? 0.42 : 0.5, b.color, 0.95, 0.42, 0.75); const v = b.vel, l = 0.5 / Math.max(1, Math.hypot(v.x, v.y, v.z)); B.trail(x - v.x * l * 1.6, p.y - v.y * l * 1.6, z - v.z * l * 1.6, x, p.y, z, 0.16, b.color, 0.7, 0.2); continue; }
      const v = b.vel, l = Math.hypot(v.x, v.y, v.z) || 1, h = (b.manual ? 0.75 : b.homing ? 0.5 : 0.62) / l, w = b.manual ? 0.05 : 0.105; B.trail(x - v.x * h, p.y - v.y * h, z - v.z * h, x + v.x * h * 0.25, p.y + v.y * h * 0.25, z + v.z * h * 0.25, w, b.color, 1, 0.6);
    }
    for (const s of this.structures) if (s.fired > 0 && !s.dead && s.aim !== undefined && this.inView(s.x, s.z)) { let x = s.x + Math.sin(s.aim) * 0.62, z = s.z + Math.cos(s.aim) * 0.62; if (this.dv) { this.warpVec(TMP.set(x, 0.7, z)); x = TMP.x; z = TMP.z; } B.ball(x, 0.7, z, 0.34, 0xffe2a8, Math.min(1, s.fired / 0.08) * 0.8, 0.2, 0.6); }
    const p = this.player; if (!visor && p.muzzleT > 0) B.ball(p.pos.x + Math.sin(p.yaw) * 0.7, 0.62, p.pos.z + Math.cos(p.yaw) * 0.7, 0.36, 0x9ff6ff, 0.9, 0.24, 0.5);
  }
  // Red arrows at the screen edge point at enemies you cannot see; wrenches mark whatever needs repairing.
  drawMarkers(dt) {
    if (!this.markPool) this.markPool = [];
    { const b = performance.now() % 900 < 450; if (b !== this.markBlink) this.worldLayer.classList.toggle('blink', this.markBlink = b); } // the pulse of wrenches and arrows: two colours, no animation
    if ((this.markT = (this.markT || 0) - dt) <= 0) {
      this.markT = 0.2; const marks = [], W = this.viewW, H = this.viewH, v = new THREE.Vector3();
      const left = this.enemies.length, buckets = new Map();
      if (this.phase === 'wave') for (const e of this.enemies) {
        if (e.def.static && e.rise) continue;
        if (e.def.stalker && e.vis < 0.3 && left > 5) continue;
        const [x, y] = this.project(v.set(e.pos.x, 0.6, e.pos.z));
        if (x > 8 && x < W - 8 && y > 8 && y < H - 8) continue;
        const a = Math.atan2(y - H / 2, x - W / 2), b = Math.round(a / (Math.PI / 12));
        const g = buckets.get(b) || { n: 0, x: 0, y: 0, boss: false }; g.n++; g.x += x; g.y += y; g.boss ||= Boolean(e.def.boss); buckets.set(b, g);
      }
      for (const g of buckets.values()) marks.push({ kind: g.boss ? 'foe boss' : 'foe', x: g.x / g.n, y: g.y / g.n, n: g.n });
      // Wrenches: never on top of an open panel or card, and at most a dozen (urgent ones first), so menus stay readable.
      const covers = [this.el.panel, this.el.next, ...this.stage.querySelectorAll('.dv-news, .dv-tl, .dv-tr, .dv-rail, .dv-bars, .dv-abilities, .dv-tools')].filter(el => el && !el.hidden && el.offsetParent).map(el => el.getBoundingClientRect()), sr = this.stage.getBoundingClientRect();
      const under = (x, y) => covers.some(c => x + sr.left > c.left - 12 && x + sr.left < c.right + 12 && y + sr.top > c.top - 12 && y + sr.top < c.bottom + 12);
      const fixes = this.allRepairs().filter(r => r.kind !== 'robot' && !this.onVoid(r)); let shown = 0;
      fixes.sort((a, b) => ((b.kind === 'structure' && b.ref.dead) || (b.kind === 'hatch' && b.ref.broken) ? 1 : 0) - ((a.kind === 'structure' && a.ref.dead) || (a.kind === 'hatch' && a.ref.broken) ? 1 : 0));
      for (const r of fixes) {
        if (shown >= 12) break;
        const ref = r.ref, at = r.kind === 'rubble' ? ref : r.kind === 'reactor' ? { x: 0, z: 0 } : r.kind === 'hatch' ? { x: ref.cx, z: ref.cz } : r.kind === 'hole' ? { x: ref.x - ref.nx * 0.5, z: ref.z - ref.nz * 0.5 } : ref;
        const urgent = (r.kind === 'structure' && ref.dead) || (r.kind === 'hatch' && ref.broken) || r.kind === 'hole' || r.kind === 'floor' || r.kind === 'rubble' || (r.kind === 'machine' && ref.dead) || (r.kind === 'reactor' && this.coreHp < this.coreMax * 0.5);
        if (this.phase === 'wave' && !urgent) continue;
        const [x, y] = this.project(v.set(at.x, r.kind === 'reactor' ? 2.6 : 1.8, at.z));
        // Off screen it is drawn on the edge: look at where it will really be.
        const ex = clamp(x, 26, W - 26), ey = clamp(y, 64, H - (this.toolsH || 80) - 34); if (under(ex, ey)) continue;
        const twin = marks.find(m => m.world && dist2d(clamp(m.x, 26, W - 26) - ex, clamp(m.y, 64, H - 110) - ey) < 34); if (twin) { twin.n = (twin.n || 1) + 1; if (urgent) twin.kind = 'fix urgent'; continue; }
        marks.push({ kind: urgent ? 'fix urgent' : 'fix', x, y, n: 0, world: true }); shown++;
      }
      this.marks = marks;
    }
    const marks = this.marks || [], W = this.viewW, H = this.viewH, top = 64, bottom = (this.toolsH || 80) + 34, side = 26;
    while (this.markPool.length < marks.length) { const el = document.createElement('div'); el.className = 'dv-mark'; el.innerHTML = '<i></i><b></b>'; this.worldLayer.append(el); this.markPool.push(el); }
    this.markPool.forEach((el, i) => {
      const m = marks[i]; if (!m) { if (!el.hidden) el.hidden = true; return; }
      let { x, y } = m, rot = 0, edge = false;
      if (x < side || x > W - side || y < top || y > H - bottom) {
        edge = true; const cx = W / 2, cy = (top + H - bottom) / 2, dx = x - cx, dy = y - cy;
        const k = Math.min(Math.abs((W / 2 - side) / (dx || 1e-6)), Math.abs(((H - bottom - top) / 2) / (dy || 1e-6)));
        x = cx + dx * k; y = cy + dy * k; rot = Math.atan2(dy, dx);
      } else if (m.kind.startsWith('foe')) { el.hidden = true; return; }
      el.hidden = false;
      const cls = `dv-mark ${m.kind}${edge ? ' edge' : ''}`; if (el.className !== cls) el.className = cls;
      el.style.transform = `translate(${x}px, ${y}px)`; el.firstChild.style.transform = `rotate(${rot}rad)`;
      const label = m.n > 1 ? String(m.n) : ''; if (el.lastChild.textContent !== label) el.lastChild.textContent = label;
    });
  }
  // Who the leaders are and what they do, over their heads (and the champion of the pact, with its name).
  drawLeads() {
    const l = this.enemies.filter(e => (e.lead || e.escort) && e.hp > 0 && (e.vis ?? 1) > 0.3).slice(0, 8), pool = this.leadPool ||= [], v = this._leadV ||= new THREE.Vector3();
    while (pool.length < l.length) { const el = document.createElement('div'); el.className = 'dv-lead'; this.worldLayer.append(el); pool.push(el); }
    pool.forEach((el, i) => { const e = l[i]; if (!e) { if (!el.hidden) el.hidden = true; return; } el.hidden = false; if (el.lead !== e) { el.lead = e; el.className = `dv-lead ${e.champ ? 'champ' : e.escort ? 'escort' : ''}`; el.innerHTML = `<b>${esc(e.champ || e.def.name)}</b><span>${esc(e.tag || '')}</span><i><u></u></i>`; el.bar = el.querySelector('u'); } const [x, y] = this.project(v.set(e.pos.x, (e.def.air ? 2 : 1.5) + (e.def.radius || 0.4) * 1.4, e.pos.z)); el.style.transform = `translate(${x}px, ${y}px)`; el.bar.style.width = `${Math.max(0, e.hp / e.maxHp) * 100}%`; });
  }
  drawBars() {
    this.drawLeads();
    const B = this.lifeBars, v = this._barV ||= new THREE.Vector3();
    B.begin(this.camera, (this.camera.top - this.camera.bottom) / this.viewH);
    const add = (x,y,z,health,kind) => {
      v.set(x,y,z);
      if (this.dv) this.warpVec(v);
      if (this.batcher.sees(v.x,v.y,v.z,1)) B.add(v.x,v.y,v.z,health,kind);
    };
    let n=0;
    for (const e of this.enemies) {
      if (e.def.boss || e.lead || !(e.hp<e.maxHp && e.vis>0.5) || e.offscreen) continue;
      add(e.pos.x,e.def.air?1.5:1.1,e.pos.z,e.hp/e.maxHp,e.elite?'foe elite':'foe');
      if (++n===160) break;
    }
    for (const s of this.structures) {
      if (s.dead) continue;
      if (s.build>0) add(s.x,1.3,s.z,1-s.build/s.buildMax,'build');
      else if (s.hp<s.maxHp) add(s.x,1.2,s.z,s.hp/s.maxHp,s.off>0?'off':'own');
    }
    for (const m of this.machines) if (!m.dead && m.hp<m.maxHp) add(m.x,1.6,m.z,m.hp/m.maxHp,'own');
    for (const r of this.robots) if (r.hp<r.maxHp) add(r.pos.x,1.3,r.pos.z,r.hp/r.maxHp,'own');
    for (const a of this.allies) if (a.hp<a.maxHp) add(a.pos.x,1.3,a.pos.z,a.hp/a.maxHp,'ally');
    for (const h of this.hatches.values()) if (!h.broken && h.hp<h.maxHp) add(h.cx,1.6,h.cz,h.hp/h.maxHp,'door');
    B.end();
  }
}
