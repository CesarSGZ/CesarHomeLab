// ANIQUILACIÓN PLANETARIA: the strategy mode of DERIVA (César, 21-12-2026). All the rules and numbers, without a screen: what the page draws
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
export const TICK = 0.1, FRAME_TICKS = 2, MAX_SIDES = 8, UNIT_CAP = 200, CRYSTAL = 31;

// ---------------- Pieces ----------------
// layer: land, sea, sub, air, orb. hit: what a weapon reaches (g land and buildings, n ships, s submarines, a air, o orbit). dmg per shot, cd
// seconds between shots, rng in tiles, spl radius of splash. cost in mineral; the energy goes with it (drain; ep when it is not the usual). br: how much it builds per second.
const w = (dmg, cd, rng, hit = 'gn', spl = 0, fx = 'ray') => ({ dmg, cd, rng, hit, spl, fx });
// amph: also walks through the sea. plane: never stops in the air, it flies past and comes round. turn: how fast it turns (radians a second, about).
// tier: 1 from the start, 2 needs an advanced factory, 3 the titans.
export const UNITS = Object.freeze({
  capitana: { name: 'Capitana', layer: 'land', amph: true, cost: 5000, hp: 13000, regen: 14, spd: 3.9, turn: 6.2, vis: 16, br: 24, ep: 6, builds: 'cmd', blast: [2600, 7], w: [w(90, 0.6, 9, 'gna', 0, 'plasma')], big: 1.7, text: 'Tu mando. Construye, pelea, repara y cruza el agua andando. Si cae, tu bando cae con ella. Su descarga (B) revienta lo que haga falta a cambio de energía.' },
  // Robots: fast and cheap.
  obrero: { name: 'Obrero', layer: 'land', at: 'taller', cost: 140, hp: 140, spd: 5.6, vis: 9, br: 8, builds: 'base', text: 'Robot constructor.' },
  soldado: { name: 'Soldado', layer: 'land', at: 'taller', cost: 60, hp: 140, spd: 6, vis: 11, w: [w(12, 0.5, 6.5, 'gn', 0, 'ray')], text: 'Barato y rápido. En grupo, temible.' },
  enjambre: { name: 'Enjambre', layer: 'land', at: 'taller', cost: 90, hp: 100, spd: 8.6, vis: 14, w: [w(7, 0.25, 4.5, 'gna', 0, 'ray')], text: 'El más rápido: asalta extractores y también tira a lo que vuela.' },
  chispa: { name: 'Chispa', layer: 'land', at: 'taller', cost: 70, hp: 90, spd: 9.2, vis: 9, boom: 1.6, blast: [420, 2.4], text: 'Corre hacia el enemigo y estalla. Terrible contra defensas y tanques juntos.' },
  bastion: { name: 'Bastión', layer: 'land', at: 'taller2', tier: 2, cost: 650, hp: 2600, spd: 3.8, turn: 5, vis: 10, w: [w(190, 1, 3.5, 'gn', 1.2, 'boom')], big: 1.25, text: 'Un muro que anda y aplasta.' },
  tirador: { name: 'Tirador', layer: 'land', at: 'taller2', tier: 2, cost: 390, hp: 260, spd: 5, vis: 16, w: [w(380, 3, 15, 'gn', 0, 'rail')], text: 'Un disparo desde muy lejos.' },
  mecanico: { name: 'Mecánico', layer: 'land', at: 'taller2', tier: 2, cost: 420, hp: 380, spd: 5.4, vis: 10, heal: 28, br: 22, builds: 'adv', text: 'Constructor avanzado y sanitario: repara a los que luchan a su lado.' },
  // Armour: slower, tougher.
  batidor: { name: 'Batidor', layer: 'land', at: 'blindados', cost: 45, hp: 90, spd: 9.9, vis: 19, text: 'Explorador sin armas. Verlo venir vale más que un cañón.' },
  zapa: { name: 'Zapa', layer: 'land', at: 'blindados', cost: 180, hp: 300, spd: 4.4, turn: 4.4, vis: 9, br: 11, ep: 7, builds: 'base', text: 'Oruga constructora: más lenta que el obrero, construye más.' },
  rodador: { name: 'Rodador', layer: 'land', at: 'blindados', cost: 130, hp: 460, spd: 4.5, turn: 4, vis: 10, w: [w(34, 1, 7, 'gn', 0, 'shell')], text: 'El tanque de siempre.' },
  erizo: { name: 'Erizo', layer: 'land', at: 'blindados', cost: 110, hp: 260, spd: 4.8, turn: 4.4, vis: 14, w: [w(40, 0.9, 11, 'a', 1, 'missile')], text: 'Antiaéreo sobre orugas.' },
  ascua: { name: 'Ascua', layer: 'land', at: 'blindados', cost: 160, hp: 610, spd: 5.2, turn: 4.4, vis: 8, w: [w(20, 0.2, 2.6, 'gn', 1, 'flame')], text: 'Lanzallamas: devastador si llega.' },
  topadora: { name: 'Topadora', layer: 'land', at: 'blindados2', tier: 2, cost: 520, hp: 900, spd: 3.8, turn: 3.5, vis: 9, br: 30, builds: 'adv', big: 1.2, text: 'Oruga constructora avanzada: la que más construye.' },
  coloso: { name: 'Coloso', layer: 'land', at: 'blindados2', tier: 2, cost: 800, hp: 3000, spd: 3.3, turn: 2.8, vis: 11, w: [w(360, 1.6, 8.5, 'gn', 0.8, 'shell')], big: 1.4, text: 'Tanque pesado.' },
  coronel: { name: 'Coronel', layer: 'land', at: 'taller2', tier: 2, cost: 1700, hp: 5200, spd: 3.9, turn: 5, vis: 13, regen: 8, br: 16, ep: 6, builds: 'base', w: [w(230, 0.9, 8, 'gn', 0.8, 'plasma')], big: 1.5, text: 'Segundo al mando: pelea como un tanque pesado y levanta lo básico en el frente.' },
  trueno: { name: 'Trueno', layer: 'land', at: 'blindados2', tier: 2, cost: 820, hp: 480, spd: 3, turn: 2.5, vis: 9, w: [w(420, 5, 24, 'gn', 2.2, 'arc')], big: 1.2, text: 'Artillería móvil: bombardea lo que ven los demás.' },
  // Air.
  colibri: { name: 'Colibrí', layer: 'air', at: 'aerodromo', cost: 150, hp: 90, spd: 8.9, turn: 4.8, vis: 16, br: 6, ep: 11, builds: 'base', text: 'Constructor volador: llega a cualquier isla.' },
  halcon: { name: 'Halcón', layer: 'air', at: 'aerodromo', cost: 130, hp: 170, spd: 12.3, turn: 3.1, plane: true, vis: 14, w: [w(30, 0.7, 6, 'a', 0, 'missile')], text: 'Caza: solo dispara a lo que vuela.' },
  moscardon: { name: 'Moscardón', layer: 'air', at: 'aerodromo', cost: 190, hp: 260, spd: 9.5, turn: 2.3, plane: true, vis: 12, w: [w(140, 3.4, 2.5, 'gn', 2, 'bomb')], text: 'Bombardero ligero: suelta y da la vuelta para otra pasada.' },
  pelicano: { name: 'Pelícano', layer: 'air', at: 'aerodromo', cost: 220, hp: 520, spd: 8.2, turn: 3.6, vis: 11, hold: 6, big: 1.3, text: 'Transporte: lleva hasta seis unidades de tierra por encima del mar.' },
  ibis: { name: 'Ibis', layer: 'air', at: 'aerodromo2', tier: 2, cost: 560, hp: 260, spd: 7.6, turn: 4.2, vis: 14, br: 18, ep: 7, builds: 'adv', big: 1.2, text: 'Constructor volador avanzado.' },
  gavilan: { name: 'Gavilán', layer: 'air', at: 'aerodromo2', tier: 2, cost: 420, hp: 520, spd: 13.7, turn: 3.6, plane: true, vis: 18, w: [w(120, 0.6, 7.5, 'a', 0, 'missile')], big: 1.15, text: 'Caza avanzado: limpia el cielo.' },
  condor: { name: 'Cóndor', layer: 'air', at: 'aerodromo2', tier: 2, cost: 820, hp: 1300, spd: 6.6, turn: 3.1, vis: 13, w: [w(44, 0.3, 6, 'gn', 0, 'plasma')], big: 1.4, text: 'Cañonera: se queda encima y no para.' },
  albatros: { name: 'Albatros', layer: 'air', at: 'aerodromo2', tier: 2, cost: 1150, hp: 1100, spd: 8.4, turn: 1.6, plane: true, vis: 14, w: [w(700, 6, 3, 'gn', 3.4, 'bomb')], big: 1.5, text: 'Bombardero pesado.' },
  // Sea.
  barcaza: { name: 'Barcaza', layer: 'sea', at: 'astillero', cost: 200, hp: 450, spd: 5.2, turn: 2.5, vis: 10, br: 11, builds: 'naval', text: 'Constructora de mar.' },
  pirana: { name: 'Piraña', layer: 'sea', at: 'astillero', cost: 120, hp: 260, spd: 9.2, turn: 4.2, vis: 14, w: [w(15, 0.4, 7, 'gn', 0, 'ray')], text: 'Lancha rápida para explorar y molestar.' },
  delfin: { name: 'Delfín', layer: 'sea', at: 'astillero', cost: 280, hp: 1000, spd: 6, turn: 2.4, vis: 13, w: [w(40, 0.8, 9, 'gn', 0, 'shell'), w(24, 0.5, 11, 'a', 0.9, 'missile'), w(70, 1.6, 8, 's', 1, 'missile')], big: 1.2, text: 'Fragata para todo: cañón, antiaéreos y cargas contra submarinos.' },
  anguila: { name: 'Anguila', layer: 'sub', at: 'astillero', cost: 260, hp: 420, spd: 5.6, turn: 2.5, vis: 11, w: [w(120, 2, 9, 'ns', 0, 'missile')], text: 'Submarino: solo se ve de cerca y solo lo alcanzan los torpedos.' },
  remolcador: { name: 'Remolcador', layer: 'sea', at: 'astillero2', tier: 2, cost: 620, hp: 1100, spd: 4.5, turn: 2.1, vis: 11, br: 28, builds: 'adv', big: 1.3, text: 'Constructor naval avanzado.' },
  narval: { name: 'Narval', layer: 'sea', at: 'astillero2', tier: 2, cost: 2100, hp: 6200, spd: 3.9, turn: 1.3, vis: 14, w: [w(340, 1.6, 17, 'gn', 1.4, 'arc'), w(60, 0.5, 12, 'a', 1.4, 'flak')], big: 1.9, text: 'Acorazado: manda en la costa.' },
  mantarraya: { name: 'Mantarraya', layer: 'sea', at: 'astillero2', tier: 2, cost: 1700, hp: 1900, spd: 4.2, turn: 1.5, vis: 12, w: [w(420, 5, 30, 'gn', 2, 'cruise'), w(80, 0.7, 13, 'a', 1.4, 'missile')], big: 1.7, text: 'Lanzamisiles: castiga tierra adentro desde muy lejos.' },
  // Orbit.
  sonda: { name: 'Sonda', layer: 'orb', at: 'cosmodromo', cost: 320, hp: 140, spd: 5.6, vis: 26, radar: 40, text: 'Ojo en órbita: ve desde arriba y salta a otros mundos.' },
  avispa: { name: 'Avispa', layer: 'orb', at: 'cosmodromo', cost: 420, hp: 480, spd: 7, turn: 3.6, vis: 14, w: [w(45, 0.7, 8, 'o', 0, 'ray')], text: 'Caza orbital.' },
  lanzadera: { name: 'Lanzadera', layer: 'orb', at: 'cosmodromo', cost: 480, hp: 700, spd: 5.6, turn: 2.4, vis: 12, hold: 10, big: 1.3, text: 'Lleva hasta diez unidades de tierra a otro mundo.' },
  ancla: { name: 'Ancla', layer: 'orb', at: 'cosmodromo', cost: 1100, hp: 2600, spd: 1.6, turn: 1.2, vis: 16, w: [w(70, 0.8, 10, 'gnao', 0, 'plasma')], big: 1.4, text: 'Plataforma armada: guarda un trozo de cielo y de suelo. Muy lenta.' },
  arquitecta: { name: 'Arquitecta', layer: 'orb', at: 'cosmodromo', cost: 850, hp: 340, spd: 4.5, turn: 2.4, vis: 12, br: 18, builds: 'orbit', text: 'Constructora orbital: baja módulos a cualquier mundo.' },
  espejo: { name: 'Espejo solar', layer: 'orb', at: 'cosmodromo', cost: 1300, hp: 260, spd: 3.4, turn: 1.8, vis: 8, e: 700, big: 1.3, text: '+700 de energía por segundo desde la órbita. Frágil.' },
  lanza: { name: 'Lanza solar', layer: 'orb', at: 'cosmodromo2', tier: 2, cost: 3400, hp: 1700, spd: 3.1, turn: 1.4, vis: 16, w: [w(560, 3, 7, 'gn', 1.4, 'beam')], big: 1.6, text: 'Un rayo que cae desde la órbita.' },
  cosechadora: { name: 'Cosechadora', layer: 'orb', at: 'cosmodromo2', tier: 2, cost: 2400, hp: 1400, spd: 2.8, turn: 1.2, vis: 10, gas: 3200, gasm: 45, blast: [900, 6], big: 1.8, text: 'En la órbita de un gigante gaseoso da 3.200 de energía y 45 de mineral por segundo. Caben cinco a pleno rendimiento por gigante, de quien sean: con más, se reparten el gas.' },
  // Titans: one decides a front. They take a whole economy.
  titan: { name: 'Titán', layer: 'land', at: 'forja', tier: 3, cost: 14000, hp: 42000, spd: 2.9, turn: 2, vis: 14, blast: [1800, 5], w: [w(900, 1.6, 6, 'gn', 3, 'boom'), w(80, 0.4, 10, 'gna', 0, 'plasma')], big: 3.1, text: 'Titán de tierra: un mecha gigante. Lo que pisa deja de estar.' },
  behemot: { name: 'Behemot', layer: 'land', at: 'forja', tier: 3, cost: 15000, hp: 52000, spd: 2.3, turn: 1.1, vis: 13, blast: [2200, 6], w: [w(700, 2, 13, 'gn', 1.6, 'shell'), w(60, 0.3, 9, 'gna', 0, 'plasma')], big: 3.2, text: 'Titán de tierra: una fortaleza sobre orugas.' },
  tormenta: { name: 'Tormenta', layer: 'air', at: 'forja', tier: 3, cost: 15000, hp: 19000, spd: 4.1, turn: 1.1, vis: 15, blast: [1500, 5], w: [w(430, 0.9, 7, 'gna', 1.8, 'chain')], big: 3, text: 'Titán del aire: un nubarrón blindado que descarga rayos.' },
  eclipse: { name: 'Eclipse', layer: 'orb', at: 'forja', tier: 3, cost: 18000, hp: 26000, spd: 2.5, turn: 1, vis: 18, w: [w(2600, 4, 8, 'gn', 3, 'beam'), w(120, 0.6, 9, 'o', 0, 'ray')], big: 3, text: 'Titán orbital: borra una base desde arriba y cruza de mundo en mundo.' },
  leviatan: { name: 'Leviatán', layer: 'sea', at: 'astillero2', need: 'forja', tier: 3, cost: 15000, hp: 46000, spd: 3.1, turn: 0.8, vis: 15, blast: [1800, 6], w: [w(1100, 3, 26, 'gn', 3, 'arc'), w(90, 0.4, 11, 'gnas', 0, 'plasma')], big: 3.2, text: 'Titán del mar. Se fabrica en el astillero avanzado, con una forja en pie.' },
  // The Vítreos: nobody's side.
  roedor: { name: 'Vítreo', layer: 'land', cost: 40, hp: 150, spd: 5.3, vis: 9, w: [w(14, 0.7, 1.8, 'gn', 0, 'bite')], wild: true },
  quebrador: { name: 'Quebrador', layer: 'land', cost: 260, hp: 1300, spd: 3.8, vis: 10, w: [w(80, 1.2, 2.4, 'gn', 1.2, 'bite')], big: 1.5, wild: true },
});
// group: where it shows in the menu. on: land (default), sea, spot (a vein), any (orbital drop). r: how much floor it takes.
// by: who can raise it: cmd the Capitana, base the first builders, naval and orbit theirs, adv the advanced ones. That is the ladder of the game.
const T1 = ['cmd', 'base', 'orbit', 'adv'], T2 = ['adv'];
export const BUILDS = Object.freeze({
  extractor: { name: 'Extractor', cost: 150, hp: 500, r: 1, on: 'spot', m: 7, vis: 6, by: [...T1, 'naval'], group: 'eco', text: '+7 de mineral por segundo. Solo sobre una veta. Arrastra por encima de varias para cubrirlas.' },
  extractor2: { name: 'Extractor profundo', cost: 1900, hp: 1800, r: 1.2, on: 'spot', m: 28, vis: 6, by: T2, tier: 2, group: 'eco', text: '+28 de mineral por segundo. Sustituye al extractor.' },
  generador: { name: 'Generador', cost: 240, hp: 500, r: 1.4, e: 90, vis: 6, by: [...T1, 'naval'], group: 'eco', text: '+90 de energía por segundo.' },
  fusion: { name: 'Reactor de fusión', cost: 4200, hp: 2600, r: 2, e: 1800, vis: 6, by: T2, tier: 2, group: 'eco', blast: [900, 5.5], text: '+1.800 de energía por segundo. Si lo revientan, arrasa lo de alrededor.' },
  laboratorio: { name: 'Laboratorio', cost: 1100, hp: 1400, r: 1.6, lab: 24, vis: 7, by: ['cmd', 'base', 'adv'], group: 'eco', text: 'Investiga mejoras para todo tu bando: armas, blindaje, motores, extracción… Varios laboratorios investigan cosas distintas a la vez.' },
  almacen: { name: 'Almacén', cost: 300, hp: 900, r: 1.4, store: [2000, 9000], vis: 6, by: ['cmd', 'base', 'adv'], group: 'eco', text: 'Guarda 2.000 de mineral y 9.000 de energía más.' },
  taller: { name: 'Taller de robots', cost: 600, hp: 2400, r: 2, br: 14, vis: 9, by: ['cmd', 'base', 'orbit'], group: 'fab', text: 'Obreros, soldados, enjambres y chispas.' },
  blindados: { name: 'Fábrica de blindados', cost: 720, hp: 3000, r: 2, br: 16, vis: 9, by: ['cmd', 'base', 'orbit'], group: 'fab', text: 'Batidores, zapas, rodadores, erizos y ascuas.' },
  aerodromo: { name: 'Aeródromo', cost: 680, hp: 2200, r: 2, br: 14, vis: 9, by: ['cmd', 'base', 'orbit'], group: 'fab', text: 'Colibríes, halcones, moscardones y pelícanos.' },
  astillero: { name: 'Astillero', cost: 680, hp: 2800, r: 2.2, br: 16, on: 'sea', vis: 9, by: ['cmd', 'base', 'naval'], group: 'fab', text: 'Barcos y submarinos. En el agua.' },
  cosmodromo: { name: 'Cosmódromo', cost: 3000, hp: 2800, r: 2.2, br: 24, vis: 9, by: ['base', 'orbit', 'adv'], group: 'fab', text: 'Lo que vuela en órbita: sondas, avispas, lanzaderas, arquitectas y espejos.' },
  taller2: { name: 'Taller avanzado', cost: 4800, hp: 5200, r: 2.2, br: 40, vis: 9, by: ['base', 'adv'], tier: 2, need: 'taller', group: 'fab', text: 'Mecánicos, bastiones y tiradores. Los mecánicos abren todo lo avanzado.' },
  blindados2: { name: 'Fábrica pesada', cost: 5400, hp: 6200, r: 2.2, br: 44, vis: 9, by: ['base', 'adv'], tier: 2, need: 'blindados', group: 'fab', text: 'Topadoras, colosos y truenos.' },
  aerodromo2: { name: 'Aeródromo avanzado', cost: 5000, hp: 4600, r: 2.2, br: 40, vis: 9, by: ['base', 'adv'], tier: 2, need: 'aerodromo', group: 'fab', text: 'Ibis, gavilanes, cóndores y albatros.' },
  astillero2: { name: 'Astillero avanzado', cost: 5400, hp: 5800, r: 2.4, br: 44, on: 'sea', vis: 9, by: ['naval', 'adv'], tier: 2, need: 'astillero', group: 'fab', text: 'Remolcadores, narvales y mantarrayas.' },
  cosmodromo2: { name: 'Cosmódromo avanzado', cost: 6200, hp: 5000, r: 2.4, br: 48, vis: 9, by: T2, tier: 2, need: 'cosmodromo', group: 'fab', text: 'Lanzas solares y cosechadoras.' },
  forja: { name: 'Forja de titanes', cost: 12000, hp: 9000, r: 3, br: 90, vis: 10, by: T2, tier: 3, need: 'fusion', group: 'fab', text: 'Donde nacen los titanes de tierra, aire y órbita.' },
  muro: { name: 'Muro', cost: 25, hp: 2600, r: 0.6, vis: 3, by: [...T1, 'naval'], wall: true, group: 'def', text: 'Frena a los de tierra. Arrastra para levantar una línea.' },
  mina: { name: 'Mina', cost: 45, hp: 60, r: 0.4, vis: 4, by: ['base', 'adv'], mine: 1.7, blast: [380, 2.6], group: 'def', text: 'Casi invisible. Estalla cuando la pisan.' },
  pulso: { name: 'Torreta de pulso', cost: 180, hp: 950, r: 0.8, vis: 12, by: [...T1, 'naval'], group: 'def', w: [w(26, 0.5, 9, 'gn', 0, 'ray')], text: 'Defensa barata contra tierra y mar.' },
  laser: { name: 'Torre láser', cost: 1300, hp: 3800, r: 1.1, vis: 14, by: T2, tier: 2, group: 'def', w: [w(160, 0.8, 13, 'gn', 0, 'beam')], text: 'Defensa pesada.' },
  espino: { name: 'Espino', cost: 200, hp: 800, r: 0.8, vis: 15, by: [...T1, 'naval'], group: 'def', w: [w(55, 0.8, 14, 'a', 1, 'missile')], text: 'Antiaéreo fijo.' },
  metralla: { name: 'Metralla', cost: 900, hp: 1800, r: 1, vis: 16, by: T2, tier: 2, group: 'def', w: [w(110, 0.4, 13, 'a', 2.6, 'flak')], text: 'Antiaéreo pesado: llena el cielo de fragmentos.' },
  torpedos: { name: 'Lanzatorpedos', cost: 240, hp: 900, r: 0.9, on: 'sea', vis: 13, by: ['cmd', 'base', 'naval', 'adv'], group: 'def', w: [w(110, 1.6, 12, 'ns', 0, 'missile')], text: 'Contra barcos y submarinos.' },
  bateria: { name: 'Batería', cost: 620, hp: 1000, r: 1.1, vis: 9, by: ['base', 'adv'], group: 'def', w: [w(130, 3.4, 22, 'gn', 2, 'arc')], text: 'Artillería fija de largo alcance.' },
  aguja: { name: 'Aguja', cost: 900, hp: 1600, r: 1, vis: 14, by: ['base', 'adv', 'orbit'], group: 'def', w: [w(190, 1.6, 20, 'o', 0, 'beam')], text: 'Dispara a lo que hay en órbita.' },
  misil: { name: 'Lanzacruceros', cost: 2300, hp: 1800, r: 1.4, vis: 9, by: T2, tier: 2, group: 'def', w: [w(900, 9, 36, 'gn', 1.6, 'cruise')], text: 'Misiles de crucero que no fallan a un edificio.' },
  obus: { name: 'Gran obús', cost: 5200, hp: 3200, r: 1.8, vis: 8, by: T2, tier: 2, group: 'def', w: [w(640, 6, 46, 'gn', 3, 'arc')], text: 'Alcanza medio planeta, si algo tuyo ve el objetivo.' },
  radar: { name: 'Radar', cost: 200, hp: 500, r: 0.8, vis: 12, radar: 30, up: 20, by: [...T1, 'naval'], group: 'def', text: 'Detecta a treinta casillas. Sin energía se apaga.' },
  radar2: { name: 'Gran radar', cost: 1600, hp: 1000, r: 1.2, vis: 16, radar: 64, up: 90, by: T2, tier: 2, group: 'def', text: 'Detecta casi todo un hemisferio.' },
  portal: { name: 'Portal', cost: 950, hp: 1500, r: 1.6, vis: 8, up: 40, by: ['base', 'adv', 'orbit'], group: 'esp', text: 'Con otro tuyo en otro mundo, tus tropas cruzan de uno a otro. Gasta energía.' },
  catapulta: { name: 'Catapulta', cost: 5200, hp: 3400, r: 2, vis: 8, by: T2, tier: 2, group: 'esp', text: 'Lanza a tus tropas de tierra a cualquier punto de cualquier mundo.' },
  silo: { name: 'Silo Supernova', cost: 9500, hp: 4200, r: 2, vis: 8, by: T2, tier: 3, group: 'esp', ammo: ['nova', 13000, 65], text: 'Fabrica misiles que borran una región entera, en este mundo o en otro.' },
  paraguas: { name: 'Paraguas', cost: 5000, hp: 3200, r: 1.8, vis: 8, by: T2, tier: 2, group: 'esp', ammo: ['anti', 4200, 45], shield: 28, text: 'Fabrica interceptores: derriba las supernovas que caigan a menos de 28 casillas.' },
  propulsor: { name: 'Propulsor de luna', cost: 7500, hp: 5200, r: 2.4, vis: 8, by: ['adv', 'orbit'], tier: 3, group: 'esp', moon: true, text: 'Cada luna pide los suyos según su tamaño. Con todos en marcha puedes lanzarla contra otro mundo o cambiarla de órbita. Si cae uno por el camino, vuelve a su sitio.' },
  resonador: { name: 'Resonador', cost: 6500, hp: 5200, r: 2.4, on: 'pole', vis: 8, by: ['adv', 'orbit'], tier: 3, group: 'esp', crystal: true, text: 'Va en los cinco puntos marcados de un mundo de cristal. Con los cinco, disparan un rayo que parte un mundo entero.' },
  perforador: { name: 'Perforador', cost: 26000, hp: 24000, r: 2.8, vis: 10, by: T2, tier: 3, need: 'fusion', group: 'esp', drill: 75, text: 'Titán fijo: al activarlo taladra hasta el núcleo y en 75 segundos parte el mundo en el que está. Sal antes.' },
  nido: { name: 'Nido', cost: 600, hp: 1600, r: 1.4, vis: 9, by: [], wild: true, text: 'Los Vítreos salen de aquí.' },
});
export const DEFS = Object.freeze({ ...UNITS, ...BUILDS });
export const isB = k => k in BUILDS;
// Energy each unit of mineral takes when it is spent building. It depends on whose hands build: a factory wastes little, a robot plenty, a flyer the most.
export const ENERGY_PER = 5;
export const drain = k => DEFS[k].ep || (UNITS[k] ? DEFS[k].builds === 'adv' ? 5 : 8 : BUILDS[k].tier > 1 ? 4 : ENERGY_PER);
// What the whole of something takes in energy: a unit, in its factory; a building, raised by the first builders (or by the advanced ones if only they can).
export const energyOf = k => Math.round(DEFS[k].cost * (BUILDS[k] ? BUILDS[k].tier > 1 ? 5 : 8 : BUILDS[UNITS[k].at] ? drain(UNITS[k].at) : 5));
export const POLES = 5, TRANSIT = 26, POD = 14, NOVA_SECS = 24, SMASH_SECS = 50, BEAM_SECS = 20, PORTAL_COST = 60, CATAPULT_COST = 240, BURST = { e: 4000, rng: 13, dmg: 1500, r: 3, cd: 80 }, WRECK = 0.35, WRECK_SECS = 240;
export const CRATER = 1.4, GAS_ROOM = 5;
export const NOVA = { dmg: 22000, r: 11 };
export const madeAt = f => Object.keys(UNITS).filter(k => UNITS[k].at === f);
export const canBuild = k => { const g = DEFS[k]?.builds; return g ? Object.keys(BUILDS).filter(b => BUILDS[b].by.includes(g)) : []; };

// ---------------- Worlds ----------------
export const KINDS = Object.freeze({
  templado: { name: 'Mundo templado', sea: 0.42, peak: 0.7, low: 0x3f8f4a, high: 0x8a7a55, wet: 0x1f5fa8, rock: 0x6a6258 },
  sabana: { name: 'Sabana', sea: 0, peak: 0.68, low: 0xa89a4a, high: 0x8a5a3a, wet: 0x5f7a3a, rock: 0x7a4f3a },
  desierto: { name: 'Desierto', sea: 0.12, peak: 0.66, low: 0xc99a55, high: 0x9a5f38, wet: 0x3a8a8a, rock: 0x7a4a34 },
  hielo: { name: 'Mundo helado', sea: 0.3, peak: 0.68, low: 0xdfeaf4, high: 0xa9c4da, wet: 0x2a5f8f, rock: 0x7f98ae },
  volcan: { name: 'Mundo volcánico', sea: 0.26, peak: 0.64, low: 0x3a3034, high: 0x5a4640, wet: 0xff5a1a, rock: 0x231c20, dry: true },
  selva: { name: 'Selva', sea: 0.34, peak: 0.7, low: 0x2f7a3a, high: 0x5a6a3a, wet: 0x1f8a90, rock: 0x4a5044 },
  toxico: { name: 'Mundo tóxico', sea: 0.28, peak: 0.68, low: 0x7a7a3a, high: 0x5a4a5a, wet: 0x8fc81f, rock: 0x4a3f4a },
  asteroide: { name: 'Asteroide', sea: 0, peak: 0.72, low: 0x8a7a6a, high: 0x5f5348, wet: 0, rock: 0x4a4038, moon: true },
  luna: { name: 'Luna', sea: 0, peak: 0.74, low: 0x9a9aa4, high: 0x6f6f7a, wet: 0, rock: 0x565660, moon: true },
  cristal: { name: 'Mundo de cristal', sea: 0, peak: 0.72, low: 0x3a3f6a, high: 0x7a5ad0, wet: 0, rock: 0x9fe8ff, crystal: true },
  gigante: { name: 'Gigante gaseoso', gas: true, low: 0xd8a870, high: 0xb0764a, wet: 0, rock: 0 },
});
// Systems to play in. A body: kind, R (its size), name, orbit (which body it goes round, null the star), start (whether people may land there) and, if they
// differ from its kind, sea and hills (share of its surface), metal (how rich, 1 is normal), eng (how many thrusters move it, 0 none) and seed (its shape).
const bd = (kind, R, name, orbit = null, more = {}) => ({ kind, R, name, orbit, ...more });
// In order: each one brings something new to learn. tag: what it is for. apart: every team starts on its own world. old: no longer offered, but whoever has it
// saved (and the tutorial) can still open it.
export const MAPS = Object.freeze({
  llanura: { name: 'Tierra Firme', tag: 'Para empezar', sides: 8, text: 'Un planeta inmenso sin una gota de mar y una luna muy pequeña. Todo se decide en tierra: robots, tanques, artillería y aviones.', bodies: [bd('sabana', 145, 'Magna', null, { sea: 0, hills: 0.13, metal: 1.1 }), bd('luna', 20, 'Grillo', 0)] },
  gemelas: { name: 'Las Gemelas', tag: 'Cruzar el espacio', sides: 6, apart: true, text: 'Dos mundos iguales sin mar y una luna para cada uno. Cada equipo empieza en el suyo: hay que cruzar con portales, lanzaderas o catapultas, o tirarle una luna al otro.', bodies: [bd('templado', 72, 'Cástor', null, { sea: 0, hills: 0.11 }), bd('desierto', 72, 'Pólux', null, { sea: 0, hills: 0.11 }), bd('luna', 24, 'Leda', 0), bd('luna', 24, 'Helena', 1)] },
  islotes: { name: 'Mil Millas', tag: 'Guerra naval', sides: 8, text: 'Todo es océano. Cada uno tiene su islote, y hay otros diminutos donde plantar una torreta o un radar. Manda la flota; el mineral está bajo el agua.', bodies: [bd('selva', 100, 'Talasa', null, { isles: 8, metal: 1.15 })] },
  pangea: { name: 'Pangea', tag: 'Tierra, mar y aire', sides: 8, text: 'Continentes, mares y una luna que deja un buen agujero donde cae. Aquí hace falta un poco de todo.', bodies: [bd('templado', 118, 'Pangea', null, { sea: 0.4, metal: 1.1 }), bd('luna', 28, 'Vigía', 0)] },
  cinturon: { name: 'Cielo de Piedra', tag: 'Tirar rocas', sides: 5, text: 'Un mundo helado con cuatro asteroides encima. Cada uno se mueve con un solo motor: el que suba primero elige dónde caen.', bodies: [bd('hielo', 72, 'Níobe', null, { sea: 0.2 }), bd('asteroide', 18, 'Yunque', 0), bd('asteroide', 16, 'Clavo', 0), bd('asteroide', 20, 'Mazo', 0), bd('asteroide', 17, 'Esquirla', 0)] },
  corona: { name: 'La Corona', tag: 'Armas de otro mundo', sides: 6, text: 'Un mundo volcánico y otro templado para empezar, un gigante gaseoso que da energía sin fin y un cristal con un arma dormida que parte planetas.', bodies: [bd('volcan', 58, 'Brasa'), bd('cristal', 40, 'El Origen'), bd('gigante', 76, 'Coloso'), bd('luna', 24, 'Ceniza', 0), bd('templado', 56, 'Zarza', 2, { start: true, sea: 0.26 })] },
  siete: { name: 'Los Siete', tag: 'Todo a la vez', sides: 8, text: 'Cuatro mundos habitables, un gigante, uno de cristal y una luna. Para guerras largas con todo lo que hay.', bodies: [bd('templado', 58, 'Alba'), bd('desierto', 54, 'Duna'), bd('hielo', 54, 'Escarcha'), bd('toxico', 52, 'Hiel'), bd('gigante', 78, 'Padre'), bd('cristal', 36, 'Prisma', 4), bd('luna', 26, 'Nácar', 0)] },
  duelo: { name: 'Duelo en Kepler', tag: 'Partida rápida', sides: 2, text: 'Uno contra uno en un desierto pequeño. Partidas cortas y a la cara.', bodies: [bd('desierto', 42, 'Kepler')] },
  tantalo: { name: 'Tántalo y su luna', old: true, sides: 4, text: 'Un mundo con mar y una luna que se puede lanzar. Para empezar.', bodies: [bd('templado', 60, 'Tántalo'), bd('luna', 26, 'Lázaro', 0)] },
  gemelos: { name: 'Mundos gemelos', old: true, sides: 6, text: 'Dos mundos y una luna para cada uno. Toca cruzar el espacio.', bodies: [bd('templado', 56, 'Vega'), bd('hielo', 56, 'Boreal'), bd('luna', 24, 'Orfeo', 0), bd('luna', 24, 'Umbra', 1)] },
  archipielago: { name: 'Archipiélago', old: true, sides: 5, text: 'Casi todo es mar. Manda quien tenga barcos y aviones.', bodies: [bd('selva', 84, 'Coral', null, { sea: 0.64 }), bd('luna', 28, 'Marea', 0)] },
  granmundo: { name: 'El Gran Mundo', old: true, sides: 8, text: 'Un planeta enorme con dos lunas. Guerra larga y varios frentes.', bodies: [bd('templado', 112, 'Titania'), bd('luna', 30, 'Oberón', 0), bd('luna', 24, 'Puck', 0)] },
  pontos: { name: 'Mar sin orillas', old: true, sides: 8, text: 'Un solo planeta colosal, casi todo océano: islas, astilleros, acorazados y submarinos. Sin lunas: se decide en el mar.', bodies: [bd('selva', 140, 'Pontos', null, { sea: 0.66, metal: 1.25 })] },
});
export const SIZES = Object.freeze([[16, 'Minúsculo'], [28, 'Diminuto'], [42, 'Pequeño'], [60, 'Mediano'], [84, 'Grande'], [112, 'Enorme'], [145, 'Colosal']]);
export const MAX_BODIES = 10, MAX_AREA = 62000;
const START = ['templado', 'sabana', 'desierto', 'hielo', 'volcan', 'selva', 'toxico'];
const num = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
export const engines = (kind, R) => (KINDS[kind].moon ? (R <= 20 ? 1 : R <= 30 ? 3 : R <= 45 ? 4 : 5) : 0);
// Whatever anybody writes as a system comes out of here playable, or as null.
export function cleanSystem(x) {
  if (!x || !Array.isArray(x.bodies) || !x.bodies.length) return null; let area = 0; const bodies = [];
  for (const q of x.bodies.slice(0, MAX_BODIES)) {
    const kind = Object.hasOwn(KINDS, q?.kind) ? q.kind : 'templado', K = KINDS[kind], R = Math.round(num(q?.R, K.gas ? 40 : 16, 145, 50)); if (area + R * R > MAX_AREA) break; area += R * R;
    const o = Number.isInteger(q.orbit) && q.orbit >= 0 && q.orbit < bodies.length ? q.orbit : null, r2 = v => Math.round(v * 100) / 100, b = { kind, R, name: String(q.name || K.name).replace(/[<>&"]/g, '').slice(0, 18) || K.name, orbit: o };
    if (!K.gas) { b.sea = r2(num(q.sea, 0, 0.8, K.sea)); if (K.moon || K.crystal) b.sea = 0; else if (Number.isInteger(q.isles) && q.isles > 0) b.isles = Math.min(MAX_SIDES, q.isles); b.hills = r2(num(q.hills, 0, 0.35, 0.1)); b.metal = r2(num(q.metal, 0.25, 3, 1)); b.eng = Math.round(num(q.eng, 0, 6, engines(kind, R))); b.start = R >= 24 && (typeof q.start === 'boolean' ? q.start : START.includes(kind) && (o === null || KINDS[bodies[o].kind].gas)); if (Number.isInteger(q.seed) && q.seed > 0) b.seed = q.seed & 0xffff; }
    bodies.push(b);
  }
  if (!bodies.some(b => b.start)) { const f = bodies.filter(b => !KINDS[b.kind].gas && b.R >= 24).sort((p, q) => q.R - p.R)[0]; if (!f) return null; f.start = true; }
  const room = bodies.reduce((n, b) => n + (b.start ? b.R * b.R / 620 : 0), 0); return { name: String(x.name || 'Mi sistema').replace(/[<>&"]/g, '').slice(0, 28) || 'Mi sistema', sides: Math.max(2, Math.min(MAX_SIDES, Math.floor(room))), bodies };
}
export const systemOf = setup => (setup?.map === 'propio' && cleanSystem(setup.sys)) || { ...cleanSystem(MAPS[setup?.map] || MAPS.tantalo), sides: (MAPS[setup?.map] || MAPS.tantalo).sides, apart: !!MAPS[setup?.map]?.apart };
// How far each one goes round: nobody bumps into anybody, with room for its own moons.
function orbits(bodies) {
  const out = i => { let d = bodies[i].R * (KINDS[bodies[i].kind].gas ? 2.2 : 1.6); bodies.forEach((b, j) => { if (b.orbit === i) d = Math.max(d, b.dist + out(j)); }); return d; };
  for (let i = bodies.length - 1; i >= 0; i--) { let d = bodies[i].R * (KINDS[bodies[i].kind].gas ? 2.2 : 1.5) + 24; bodies.forEach((b, j) => { if (b.orbit !== i) return; const w = out(j); b.dist = d + w; d += w * 2 + 8; }); }
  let d = 0, first = true; bodies.forEach((b, j) => { if (b.orbit !== null) return; const w = out(j); if (first) { b.dist = 0; d = w; first = false; } else { b.dist = d + w + 40; d += w * 2 + 40; } });
}

// ---------------- Choices of a game ----------------
export const OPTS = Object.freeze({
  land: { name: 'Aterrizaje', def: 'zonas', list: [['zonas', 'Zonas a elegir'], ['libre', 'Donde quieras'], ['auto', 'Automático']] },
  win: { name: 'Se pierde al caer', def: 'cap', list: [['cap', 'Tu Capitana'], ['subita', 'Una Capitana del equipo'], ['todo', 'Todo lo que tienes']] },
  eco: { name: 'Economía', def: 1, list: [[0.5, 'Escasa ×0,5'], [1, 'Normal'], [1.5, 'Rica ×1,5'], [2, 'Doble ×2'], [4, 'Desatada ×4']] },
  tech: { name: 'Mejoras', def: 1, list: [[1, 'Con laboratorio'], [0, 'Sin investigación']] },
  cap: { name: 'Unidades por bando', def: 200, list: [[100, '100'], [200, '200'], [300, '300']] },
  bounty: { name: 'Recompensa', def: 0, list: [[0, 'Ninguna'], [1, '+20 % de economía por Capitana']] },
});
export const cleanOpts = o => Object.fromEntries(Object.entries(OPTS).map(([k, q]) => [k, q.list.some(([v]) => v === o?.[k]) ? o[k] : q.def]));
// Who leads: each Capitana is good at something. fam: what of hers hits and stands 8 % more; fac: which factories of hers work 25 % faster.
export const CLASSES = Object.freeze([
  { name: 'Equilibrada', text: 'Empieza con más mineral y energía.', m: 500, e: 3000 },
  { name: 'Mecanizada', text: 'Blindados: fábricas un 25 % más rápidas y tropa de tierra un 8 % mejor.', fam: 'tierra', fac: ['blindados', 'blindados2'] },
  { name: 'De asalto', text: 'Robots: talleres un 25 % más rápidos y tropa de tierra un 8 % mejor.', fam: 'tierra', fac: ['taller', 'taller2'] },
  { name: 'Aérea', text: 'Aviones: aeródromos un 25 % más rápidos y aparatos un 8 % mejores.', fam: 'aire', fac: ['aerodromo', 'aerodromo2'] },
  { name: 'Naval', text: 'Barcos: astilleros un 25 % más rápidos y barcos un 8 % mejores.', fam: 'mar', fac: ['astillero', 'astillero2'] },
  { name: 'Orbital', text: 'Espacio: cosmódromos un 25 % más rápidos y naves un 8 % mejores.', fam: 'orbita', fac: ['cosmodromo', 'cosmodromo2'] },
  { name: 'Industrial', text: 'Economía: un 8 % más de mineral y energía.', eco: 0.08 },
]);
// What a laboratory finds out: three steps each. The first six make a family hit and stand 10 % more.
export const TECH = Object.freeze({
  tierra: { name: 'Blindaje de tierra', text: '+10 % de daño y aguante a robots y blindados.' }, aire: { name: 'Aviónica', text: '+10 % de daño y aguante a lo que vuela.' }, mar: { name: 'Cascos navales', text: '+10 % de daño y aguante a barcos y submarinos.' },
  orbita: { name: 'Escudos orbitales', text: '+10 % de daño y aguante a lo que está en órbita.' }, def: { name: 'Fortificación', text: '+10 % de daño y aguante a edificios y torres.' }, cap: { name: 'Armadura de mando', text: '+10 % de daño y aguante a tu Capitana.' },
  motores: { name: 'Motores', text: '+8 % de velocidad a todas las unidades.' }, mina: { name: 'Extracción', text: '+8 % de mineral.' }, energia: { name: 'Generación', text: '+10 % de energía.' }, obras: { name: 'Nanobots', text: '+12 % de velocidad al construir y fabricar.' }, optica: { name: 'Óptica', text: '+12 % de alcance de vista y radar.' },
});
export const TECH_COST = Object.freeze([1200, 3000, 6500]);
const lv = (s, k) => s.tech?.[k] || 0;
export const family = k => (k === 'capitana' ? 'cap' : isB(k) ? 'def' : { land: 'tierra', sea: 'mar', sub: 'mar', air: 'aire', orb: 'orbita' }[UNITS[k].layer]);
const boost = (s, k) => { const f = family(k); return 1 + 0.1 * lv(s, f) + (s.cls && CLASSES[s.cls].fam === f ? 0.08 : 0); };
export const eyesight = (S, e, r) => r * (1 + 0.12 * lv(side(S, e.s), 'optica'));
export const COLORS = Object.freeze([0x4db8ff, 0xff5a5a, 0x6dff8c, 0xffc640, 0xc77aff, 0xff8a3a, 0x3fe0c8, 0xff8ad0]);
export const LEVELS = Object.freeze([
  { name: 'Fácil', eco: 0.7, think: 60, army: 34, text: 'Aprende a la vez que tú.' },
  { name: 'Normal', eco: 1, think: 35, army: 40, text: 'Se expande y ataca.' },
  { name: 'Difícil', eco: 1.45, think: 16, army: 44, text: 'Presiona pronto, sube de nivel y usa el espacio.' },
  { name: 'Brutal', eco: 1.9, think: 10, army: 48, text: 'Con ventaja de recursos. No perdona.' },
]);

// ---------------- Numbers that never differ ----------------
export function rnd(S) { S.rng = (S.rng + 0x6d2b79f5) | 0; let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const fade = t => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k;
function noise(x, y, z, s) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), q = fade(z - Z), c = (i, j, k) => hash(X + i, Y + j, Z + k, s); return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), q); }
export const heightAt = (x, y, z, s) => 0.56 * noise(x * 2.1 + 9, y * 2.1 + 9, z * 2.1 + 9, s) + 0.29 * noise(x * 4.7 + 9, y * 4.7 + 9, z * 4.7 + 9, s + 7) + 0.15 * noise(x * 10 + 19, y * 10 + 19, z * 10 + 19, s + 13);
// The ground of a body: big worlds have more seas and ranges, not the same ones stretched.
// An ocean with islands (body.isles: one big enough to live on for each side, and three small ones for each of those). Their places come from the seed.
const isleSets = new Map(), ISLE = 15, SHORE = 0.5;
export function islesOf(b) {
  const key = `${b.seed}|${b.R}|${b.isles}`; let l = isleSets.get(key); if (l) return l; l = []; const s = { rng: b.seed * 11 + 5 }, any = () => { for (;;) { const p = { x: rnd(s) * 2 - 1, y: rnd(s) * 2 - 1, z: rnd(s) * 2 - 1 }, q = p.x * p.x + p.y * p.y + p.z * p.z; if (q > 0.05 && q < 1) return norm(p); } };
  for (let i = 0; i < b.isles; i++) { let best = null, bd = -1; for (let k = 0; k < 160; k++) { const p = any(), d = l.length ? Math.min(...l.map(q => chord(p, q))) : 1; if (d > bd) { bd = d; best = p; } } l.push({ ...best, r: ISLE / b.R, home: 1 }); }
  for (let k = 0, n = 0; k < 600 && n < b.isles * 3; k++) { const p = any(), r = (4 + rnd(s) * 3.4) / b.R; if (l.some(q => chord(p, q) < q.r + r + 10 / b.R)) continue; l.push({ ...p, r }); n++; } if (isleSets.size > 40) isleSets.clear(); isleSets.set(key, l); return l;
}
function isleAt(b, x, y, z) { let up = -1; for (const q of islesOf(b)) { const dx = x - q.x, m = q.r * 2; if (dx > m || dx < -m) continue; const dy = y - q.y, dz = z - q.z, k = 1 - Math.sqrt(dx * dx + dy * dy + dz * dz) / q.r; if (k > up) up = k; } return SHORE + 0.3 * Math.min(0.6, up) + 0.15 * (heightAt(x * 2.4, y * 2.4, z * 2.4, b.seed) - 0.5); }
export const relief = (b, x, y, z) => { if (b.isles) return isleAt(b, x, y, z); const f = Math.max(0.85, Math.min(1.8, Math.sqrt(b.R / 48))); return heightAt(x * f, y * f, z * f, b.seed); };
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
  const key = `${body.kind}|${body.R}|${body.seed}|${body.sea}|${body.hills}|${body.metal}|${body.isles || 0}`; if (terrains.has(key)) return terrains.get(key);
  const K = KINDS[body.kind], N = Math.max(8, Math.min(96, Math.round(body.R / 1.5))), sea = body.sea ?? K.sea, n = 6 * N * N, T = { N, seaPart: sea, poles: [], near: new Map(), n, key, x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n), h: new Float64Array(n), pass: new Uint8Array(n), nb: new Int32Array(n * NB).fill(-1), spots: [], fields: new Map() };
  T.cell = p => { const ax = Math.abs(p.x), ay = Math.abs(p.y), az = Math.abs(p.z); let f, u, v; if (ax >= ay && ax >= az) { f = p.x > 0 ? 0 : 1; u = p.y / ax; v = p.z / ax; } else if (ay >= az) { f = p.y > 0 ? 2 : 3; u = p.x / ay; v = p.z / ay; } else { f = p.z > 0 ? 4 : 5; u = p.x / az; v = p.y / az; } const i = Math.min(N - 1, Math.max(0, Math.floor((u + 1) / 2 * N))), j = Math.min(N - 1, Math.max(0, Math.floor((v + 1) / 2 * N))); return f * N * N + i * N + j; };
  for (let c = 0; c < n; c++) { const f = Math.floor(c / (N * N)), i = Math.floor((c % (N * N)) / N), j = c % N, u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1, s = f % 2 ? -1 : 1, p = norm(f < 2 ? { x: s, y: u, z: v } : f < 4 ? { x: u, y: s, z: v } : { x: u, y: v, z: s }); T.x[c] = p.x; T.y[c] = p.y; T.z[c] = p.z; }
  if (!K.gas) {
    for (let c = 0; c < n; c++) T.h[c] = relief(body, T.x[c], T.y[c], T.z[c]);
    // Sea and peaks by share of the surface, so every seed gives a fair world.
    const sorted = [...T.h].sort((a, b) => a - b); T.sea = sea ? sorted[Math.floor(n * sea)] : -1; T.peak = Math.max(sorted[Math.min(n - 1, Math.floor(n * (1 - (body.hills ?? 0.1))))], 0.5);
    if (body.isles) { T.sea = SHORE; T.peak = 0.9; let m = 0; for (let c = 0; c < n; c++) if (T.h[c] < SHORE) m++; T.seaPart = m / n; }
    for (let c = 0; c < n; c++) T.pass[c] = T.h[c] < T.sea ? (K.dry ? 0 : 2) : T.h[c] > T.peak ? 0 : 1;
  }
  const at = c => ({ x: T.x[c], y: T.y[c], z: T.z[c] }); T.at = at; const step = 2 / N;
  for (let c = 0; c < n; c++) { const p = at(c), [u, v] = tangents(p), seen = new Set([c]); let q = 0; for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) for (const m of [0.8, 1.05]) { const t = T.cell(norm({ x: p.x + (u.x * a + v.x * b) * step * m, y: p.y + (u.y * a + v.y * b) * step * m, z: p.z + (u.z * a + v.z * b) * step * m })); if (seen.has(t) || q >= 8) continue; seen.add(t); T.nb[c * NB + q++] = t; } }
  // Neighbours both ways, or a path could go somewhere it cannot come back from.
  for (let c = 0; c < n; c++) for (let i = 0; i < NB; i++) { const t = T.nb[c * NB + i]; if (t < 0) continue; let has = false, hole = -1; for (let j = 0; j < NB; j++) { if (T.nb[t * NB + j] === c) has = true; else if (T.nb[t * NB + j] < 0 && hole < 0) hole = j; } if (!has && hole >= 0) T.nb[t * NB + hole] = c; }
  if (!K.gas) {
    // The biggest stretch of land is where people start; veins are spread all over (a few under the sea).
    const land = new Int32Array(n).fill(-1), sizes = []; for (let c = 0; c < n; c++) { if (T.pass[c] !== 1 || land[c] >= 0) continue; const id = sizes.length, q = [c]; land[c] = id; for (let i = 0; i < q.length; i++) for (let k = 0; k < NB; k++) { const t = T.nb[q[i] * NB + k]; if (t >= 0 && T.pass[t] === 1 && land[t] < 0) { land[t] = id; q.push(t); } } sizes.push(q.length); }
    T.land = land; T.sizes = sizes; T.main = sizes.indexOf(Math.max(...sizes)); T.homely = body.isles ? 45 : sizes[T.main] * 0.3;
    const s = { rng: body.seed * 7 + 3 }, want = Math.round((body.R * body.R / (46 + body.R * 0.2) + 6) * (body.metal ?? 1)), gap = ((body.metal ?? 1) > 1.4 ? 5.6 : 7.5) / body.R;
    // Where the resonators of a world of crystal go: five places round its pole.
    if (K.crystal) { const q = Math.max(7.5, body.R * 0.26) / body.R; for (const [a, b] of [[1, 0], [0.309, 0.951], [-0.809, 0.588], [-0.809, -0.588], [0.309, -0.951]]) T.poles.push(nearestPass(T, norm({ x: a * q, y: 1, z: b * q }), 'land')); }
    // Every island has something to live on: five deposits where one starts, one on the small ones.
    if (body.isles) for (const q of islesOf(body)) for (let k = 0, m = 0; k < 90 && m < (q.home ? 5 : 1); k++) { const p = offset(q, (rnd(s) * 2 - 1) * q.r * body.R * 0.8, (rnd(s) * 2 - 1) * q.r * body.R * 0.8, body.R), c = T.cell(p); if (T.pass[c] === 1 && T.spots.every(o => chord(p, o) * body.R > 6)) { T.spots.push(at(c)); m++; } }
    for (let k = 0; k < want * 30 && T.spots.length < want; k++) { const c = Math.floor(rnd(s) * n); if (!T.pass[c]) continue; if (T.pass[c] === 2 && rnd(s) < 0.6) continue; const p = at(c); if (T.spots.every(q => chord(p, q) > gap) && T.poles.every(q => chord(p, q) * body.R > 5)) T.spots.push(p); }
    // Which cells can reach which, for each way of moving: an order to the other side of the sea goes to the nearest shore instead of nowhere.
    T.reg = [null]; for (const d of [1, 2, 3]) { const g = new Int32Array(n).fill(-1); let id = 0; for (let c = 0; c < n; c++) { if (g[c] >= 0 || !fits(T, c, d)) continue; const q = [c]; g[c] = id; for (let i = 0; i < q.length; i++) for (let k = 0; k < NB; k++) { const t = T.nb[q[i] * NB + k]; if (t >= 0 && g[t] < 0 && fits(T, t, d)) { g[t] = id; q.push(t); } } id++; } T.reg[d] = g; }
  }
  terrains.set(key, T); return T;
}
const DOM = { land: 1, sea: 2, sub: 2, amph: 3 };
function fits(T, c, d) { return d === 3 ? T.pass[c] !== 0 : T.pass[c] === d; }
export const passable = (T, c, layer) => { const d = DOM[layer]; return !d || fits(T, c, d); };
const ways = U => (U.amph ? 'amph' : U.layer);
// The cell nearest to p that somebody at e can get to, or -1 when p itself is fine.
function reach(T, e, p, layer) {
  const d = DOM[layer]; if (!d || !T.reg) return -1; const g = T.reg[d], goal = T.cell(p), c = T.cell(e); let r = g[c]; for (let k = 0; r < 0 && k < NB; k++) { const t = T.nb[c * NB + k]; if (t >= 0) r = g[t]; } if (r < 0 || g[goal] === r) return -1;
  const key = -1 - (goal * 4096 + r * 4 + d); let hit = T.fields.get(key); if (hit !== undefined) return hit; hit = -1; const q = [goal], seen = new Uint8Array(T.n); seen[goal] = 1; for (let i = 0; i < q.length && hit < 0; i++) for (let k = 0; k < NB; k++) { const t = T.nb[q[i] * NB + k]; if (t < 0 || seen[t]) continue; if (g[t] === r) { hit = t; break; } seen[t] = 1; q.push(t); } T.fields.set(key, hit); return hit;
}
// Steps to a cell for whoever moves in that layer (a wave from the goal). Kept: the same goal always gives the same field.
// Steps to a cell from every other one, up to a limit. The queue is one for all: a big world has fifty thousand cells.
let wave = new Int32Array(1);
function flood(T, goal, d, far) {
  const n = T.n, nb = T.nb, f = new Int16Array(n).fill(32000), open = (T.open ||= [])[d] ||= Uint8Array.from({ length: n }, (_, c) => (fits(T, c, d) ? 1 : 0)); if (wave.length < n) wave = new Int32Array(n); const q = wave; let end = 1; q[0] = goal; f[goal] = 0;
  for (let i = 0; i < end; i++) { const c = q[i], w = f[c] + 1; if (w > far) break; for (let k = c * NB, z = k + NB; k < z; k++) { const t = nb[k]; if (t >= 0 && f[t] === 32000 && open[t]) { f[t] = w; q[end++] = t; } } } return f;
}
function field(T, goal, layer) {
  const d = DOM[layer], key = goal * 4 + d; let f = T.fields.get(key); if (f) { if (T.fields.size > 150) { T.fields.delete(key); T.fields.set(key, f); } return f; } if (T.fields.size > Math.max(220, 3.2e7 / T.n)) for (const k of T.fields.keys()) { T.fields.delete(k); break; }
  f = flood(T, goal, d, 31999); T.fields.set(key, f); return f;
}
// Eighty people sent to eighty spots of the same field share one long way there: up to the block of cells their spot is in. The last steps are found on
// their own small field.
function block(T, goal, d, far) { const N = T.N, B = far ? 16 : N > 34 ? 8 : 4, f = goal - goal % (N * N), i = Math.floor(goal % (N * N) / N), j = goal % N, g = T.reg[d], r = g[goal]; for (let a = i - i % B; a < Math.min(N, i - i % B + B); a++) for (let b = j - j % B; b < Math.min(N, j - j % B + B); b++) if (g[f + a * N + b] === r) return f + a * N + b; return goal; }
function close(T, goal, layer) {
  const d = DOM[layer], key = goal * 4 + d; let f = T.near.get(key); if (f) return f; if (T.near.size > 400) for (const k of T.near.keys()) { T.near.delete(k); break; }
  f = flood(T, goal, d, 22); T.near.set(key, f); return f;
}
export function nearestPass(T, p, layer) { const c0 = T.cell(p); if (passable(T, c0, layer)) return p; const q = [c0], seen = new Set(q); for (let i = 0; i < q.length && i < 3000; i++) { for (let k = 0; k < NB; k++) { const t = T.nb[q[i] * NB + k]; if (t < 0 || seen.has(t)) continue; if (passable(T, t, layer)) return T.at(t); seen.add(t); q.push(t); } } return p; }

// ---------------- A new game ----------------
// setup: { map, sys, seed, wild (0-2: how many Vítreos), opt, land (whether people choose where they fall), sides: [{ name, uid, team, bot: null | 0-3, at: body or null, cls }] }
export function newGame(setup) {
  const map = systemOf(setup), seed = (setup.seed | 0) || 1, opt = cleanOpts(setup.opt), S = { v: 2, t: 0, rng: seed ^ 0x5bd1e995, seed, map: map.name, opt, wild: setup.wild ?? 1, next: 1, bodies: [], sides: [], ents: [], trans: [], wrecks: [], over: null, t0: 0 };
  map.bodies.forEach((b, i) => S.bodies.push({ sea: 0, hills: 0.1, metal: 1, start: false, ...b, i, need: b.eng || 0, seed: b.seed || (Math.imul(seed, 31) + i * 7919) & 0xffff, dead: false, smash: null })); orbits(S.bodies);
  const list = setup.sides.slice(0, MAX_SIDES); S.sides = list.map((s, i) => { const cls = CLASSES[s.cls] ? s.cls : 0, C = CLASSES[cls]; return { i, name: String(s.name || `Bando ${i + 1}`).slice(0, 24), uid: s.uid || null, team: Number.isInteger(s.team) ? s.team : i, color: s.color ?? i, bot: s.bot ?? null, at: S.bodies[s.at]?.start ? s.at : null, cls, tech: {}, alive: true, m: 800 + (C.m || 0), e: 3000 + (C.e || 0), mMax: 1500, eMax: 9000, mi: 0, ei: 0, mo: 0, eo: 0, eff: 1, ai: null, kills: 0, lost: 0, made: 0 }; });
  S.sides.push({ i: CRYSTAL, name: 'Vítreos', team: CRYSTAL, color: -1, bot: null, alive: true, wild: true, m: 0, e: 0, mMax: 0, eMax: 0, mi: 0, ei: 0, mo: 0, eo: 0, eff: 1, kills: 0, lost: 0, made: 0 });
  // Every team on a world of its own, as long as there are enough: whoever chose one has it.
  if (map.apart) { const homes = S.bodies.filter(b => b.start).map(b => [b.i, 0]), teams = [...new Set(S.sides.filter(s => !s.wild).map(s => s.team))].map(t => S.sides.filter(s => !s.wild && s.team === t)); for (const set of [true, false]) for (const l of teams) { const w = l.find(s => s.at !== null); if (Boolean(w) !== set) continue; const h = w ? homes.find(q => q[0] === w.at) : homes.reduce((a, q) => (q[1] < a[1] ? q : a)); h[1]++; for (const s of l) if (s.at === null) s.at = h[0]; } }
  if (setup.land && opt.land !== 'auto' && S.sides.some(s => !s.wild && s.bot === null)) { S.land = { t: LAND_SECS / TICK, zones: zones(S), pick: {}, ok: {} }; return S; }
  settle(S); return S;
}
export const LAND_SECS = 120;
const veins = (T, b, p) => T.spots.filter(q => chord(p, q) * b.R < 17 && T.pass[T.cell(q)] === 1).length;
// Good places to land, far from each other, dealt among those who play: each one has its own to choose from.
function zones(S) {
  const who = S.sides.filter(s => !s.wild), out = [];
  for (const b of S.bodies) { if (!b.start) continue; const T = terrain(b), can = who.filter(s => s.at === null || s.at === b.i), on = []; if (!can.length) continue; const l = T.spots.filter(p => { const c = T.cell(p); return T.pass[c] === 1 && T.sizes[T.land[c]] > T.homely; }).map(p => [p, veins(T, b, p)]), most = l.reduce((m, q) => Math.max(m, q[1]), 0);
    let low = Math.min(4, most), gap = 24; while (on.length < can.length * 3) { let best = null, bv = -1; for (const [p, n] of l) { if (n < low) continue; const far = on.length ? Math.min(...on.map(q => chord(p, q))) : 1; if (far * b.R < gap) continue; const v = Math.min(1.6, far) * 3 + Math.min(7, n) * 0.35 + rnd(S) * 0.2; if (v > bv) { bv = v; best = p; } } if (!best) { if (low > 2) { low--; continue; } if (on.length < can.length && gap > 12) { gap = 12; continue; } break; } const at = nearestPass(T, offset(best, 3, 2, b.R), 'land'); on.push(at); out.push({ s: can[(on.length - 1 + b.i) % can.length].i, b: b.i, x: at.x, y: at.y, z: at.z, n: veins(T, b, at) }); } }
  return out;
}
// Everybody lands: where they chose, or as far from the rest as there is (team-mates share a world when there are several).
function settle(S) {
  const homes = S.bodies.filter(b => b.start), who = S.sides.filter(s => !s.wild && s.alive), teams = [...new Set(who.map(s => s.team))], used = S.bodies.map(() => []), L = S.land; delete S.land; S.t0 = S.t;
  const down = (s, b, at) => { used[b.i].push(at); add(S, s.i, 'capitana', b.i, at); s.home = { b: b.i, x: at.x, y: at.y, z: at.z }; note(S, { k: 'land', b: b.i, x: at.x, y: at.y, z: at.z, cap: 1 }); };
  for (const s of who) { const q = L?.pick[s.i]; if (q) down(s, S.bodies[q.b], nearestPass(terrain(S.bodies[q.b]), q, 'land')); }
  for (const s of who) {
    if (s.home) continue; const b = S.bodies[s.at ?? homes[homes.length > 1 ? teams.indexOf(s.team) % homes.length : 0].i], T = terrain(b), l = T.spots.filter(p => { const c = T.cell(p); return T.pass[c] === 1 && T.sizes[T.land[c]] > T.homely; }).map(p => [p, veins(T, b, p)]), most = l.reduce((m, q) => Math.max(m, q[1]), 0); let best = null, bv = -1, gap = 0;
    // Few places with a lot of mineral: a poorer one before landing on top of somebody.
    for (let low = Math.min(4, most); low >= 0 && gap < Math.min(1, 40 / b.R); low--) { best = null; bv = -1; for (const [p, n] of l) { if (n < low) continue; const far = Math.min(1.6, ...used[b.i].map(q => chord(p, q))), v = far * 3 + Math.min(6, n) * 0.35 + rnd(S) * 0.05; if (v > bv) { bv = v; best = p; gap = far; } } }
    down(s, b, nearestPass(T, best ? offset(best, 3, 2, b.R) : T.at(T.land.indexOf(T.main)), 'land'));
  }
  if (S.wild) for (const b of S.bodies) { const T = terrain(b); if (KINDS[b.kind].gas) continue; let n = 0; for (const p of T.spots) { if (T.pass[T.cell(p)] !== 1 || S.sides.some(s => s.home?.b === b.i && chord(s.home, p) * b.R < 26)) continue; if (rnd(S) > 0.12 * S.wild) continue; add(S, CRYSTAL, 'nido', b.i, nearestPass(T, offset(p, 2.4, 0, b.R), 'land')); for (let k = 0; k < 3; k++) add(S, CRYSTAL, 'roedor', b.i, nearestPass(T, offset(p, rnd(S) * 6 - 3, rnd(S) * 6 - 3, b.R), 'land')); if (++n >= 7) break; } }
  lists(S); sight(S);
}
// Choosing the place: one's own zone or, if anywhere goes, any solid ground that is not next to somebody of another team.
function choose(S, s, c) {
  const L = S.land; if (c.k === 'go') { if (L.pick[s.i]) L.ok[s.i] = 1; return; } if (c.k !== 'lz') return; let q = null;
  if (S.opt.land === 'libre') { const b = S.bodies[c.p?.b | 0]; if (b?.start && (s.at === null || s.at === b.i)) { const p = pt(c.p), T = terrain(b), k = T.cell(p); if (T.pass[k] === 1 && T.sizes[T.land[k]] > 60 && !Object.entries(L.pick).some(([i, o]) => Number(i) !== s.i && o.b === b.i && chord(o, p) * b.R < (S.sides[i].team === s.team ? 5 : 22))) q = { b: b.i, ...p }; } }
  else { const z = L.zones[c.z | 0]; if (z && z.s === s.i) q = { b: z.b, x: z.x, y: z.y, z: z.z }; }
  if (q) { L.pick[s.i] = q; delete L.ok[s.i]; } else note(S, { k: 'nozone', s: s.i });
}
export function add(S, s, k, b, p, prog = 1) { const D = DEFS[k], e = { i: S.next++, s, k, b, x: p.x, y: p.y, z: p.z, hp: D.hp * (prog < 1 ? 0.1 : 1), q: [], cd: (D.w || []).map(() => 0), tg: 0, vis: 0 }; if (prog < 1) e.pg = prog; if (isB(k)) { if (BUILDS[k].br) e.pq = []; if (BUILDS[k].lab) e.rq = []; if (BUILDS[k].ammo) { e.am = 0; e.ap = 0; } } if (D.hold) e.in = []; S.ents.push(e); return e; }
export const byId = (S, i) => { const l = S.ents; let a = 0, z = l.length - 1; while (a <= z) { const m = (a + z) >> 1, v = l[m].i; if (v === i) return l[m]; if (v < i) a = m + 1; else z = m - 1; } return null; };
const side = (S, i) => (i === CRYSTAL ? S.sides[S.sides.length - 1] : S.sides[i]);
export const sideOf = side;
const team = (S, e) => side(S, e.s).team;
export const live = e => e && e.hp > 0 && !(e.pg < 1);
export const enemies = (S, a, b) => side(S, a).team !== side(S, b).team;

// What this side has already asked for in that world and nobody has started: it takes its floor too. skip(e, o) leaves an order out.
export function planned(S, sd, b, skip = null) { const l = []; for (const e of S.ents) if (e.s === sd && e.hp > 0) for (const o of e.q) if (o.o === 'bd' && o.b === b && !o.t && !skip?.(e, o)) l.push(o); return l; }
const tooNear = (k, o, A, B, d) => d < A.r + B.r + (B.wall ? (A.wall ? -0.15 : 0.1) : 0.3);
// The nearest place where it does fit, or null. Works already asked for (plan) count as if they stood there.
const NEARBY = []; { const g = 0.45, n = 20; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const d = Math.sqrt(i * i + j * j) * g; if (d > 0 && d <= 9) NEARBY.push([d, i * g, j * g]); } NEARBY.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]); }
export function fitPlace(S, sd, k, b, p, plan = [], far = 9) {
  if (!placeProblem(S, sd, k, b, p, plan)) return p; const B = BUILDS[k], body = S.bodies[b]; if (!B || !body || B.wall || B.on === 'spot' || B.on === 'pole' || cannot(S, sd, k, b)) return null;
  const T = terrain(body), Rb = body.R, want = B.on === 'sea' ? 2 : 1, c0 = T.cell(p), isle = T.pass[c0] === 1 && want === 1 ? T.land[c0] : -1, l = []; for (const e of [...S.ents, ...plan]) if ((e.b === b || e.o) && !(e.hp <= 0) && isB(e.k) && chord(e, p) * Rb < far + B.r + BUILDS[e.k].r + 1) l.push([e, BUILDS[e.k]]); const vs = B.mine ? [] : T.spots.filter(q => chord(q, p) * Rb < far + B.r + 1);
  for (const [d, x, y] of NEARBY) { if (d > far) return null; const q = offset(p, x, y, Rb), c = T.cell(q); if (T.pass[c] !== want || (isle >= 0 && T.land[c] !== isle)) continue; if (l.some(([e, A]) => tooNear(k, e, A, B, chord(e, q) * Rb)) || vs.some(v => chord(v, q) * Rb < B.r + 0.8)) continue; return q; } return null;
}
// Why it can never go up in that world, wherever it is put.
function cannot(S, sd, k, b) {
  const B = BUILDS[k], body = S.bodies[b]; if (!B || !body || body.dead || body.smash) return 'Ahí no se puede'; const K = KINDS[body.kind]; if (K.gas) return 'Aquí no hay suelo'; if (B.moon && !body.need) return 'A este mundo no se le pueden poner motores'; if (B.crystal && !K.crystal) return 'Solo en un mundo de cristal'; if (B.lab && !S.opt.tech) return 'En esta partida no hay investigación';
  if (B.need && !S.ents.some(e => e.s === sd && live(e) && (e.k === B.need || e.k === k))) return `Antes necesitas: ${BUILDS[B.need].name}`; return '';
}
// Whether a building fits there. Returns '' or why not.
export function placeProblem(S, sd, k, b, p, plan = null) {
  const no = cannot(S, sd, k, b); if (no) return no; const B = BUILDS[k], body = S.bodies[b], T = terrain(body), c = T.cell(p), sp = B.on === 'spot' ? spotAt(S, b, p) : null;
  if (B.on === 'spot') { if (!sp) return 'Solo sobre una veta'; } else if (B.on === 'sea') { if (T.pass[c] !== 2) return 'Solo en el agua'; } else if (T.pass[c] !== 1) return 'El terreno no aguanta';
  if (B.on === 'pole' && !poleAt(S, b, p)) return 'Solo en los puntos marcados';
  for (const e of S.ents) { if (e.b !== b || e.hp <= 0 || !isB(e.k)) continue; if (k === 'extractor2' && e.k === 'extractor' && e.s === sd) continue; if (tooNear(k, e, BUILDS[e.k], B, chord(e, p) * body.R)) return 'No cabe: hay algo al lado'; }
  if (plan) for (const o of plan) if (tooNear(k, o, BUILDS[o.k], B, chord(o, p) * body.R)) return 'Ya hay una obra en la cola ahí';
  if (B.on !== 'spot' && !B.wall && !B.mine && T.spots.some(q => chord(q, p) * body.R < B.r + 0.8)) return 'Taparía una veta'; return '';
}
export function poleAt(S, b, p) { const r = S.bodies[b].R; return terrain(S.bodies[b]).poles.find(q => chord(q, p) * r < 2.5) || null; }
export function spotAt(S, b, p) { const T = terrain(S.bodies[b]); let best = null, bd = 2 / S.bodies[b].R; for (const q of T.spots) { const d = chord(q, p); if (d < bd) { bd = d; best = q; } } return best; }

// ---------------- Orders ----------------
// Everything a player can do. u: ids; p: { b, x, y, z }; q: add to what they were doing. What does not belong to the side is ignored.
const pt = p => { const v = { x: Number(p?.x) || 0, y: Number(p?.y) || 0, z: Number(p?.z) || 0 }; if (!v.x && !v.y && !v.z) v.y = 1; return norm(v); };
export function order(S, sd, c) {
  const s = side(S, sd); if (!s || S.over || !c) return; if (c.k === 'bot') { s.bot = c.v === null ? null : Math.max(0, Math.min(3, c.v | 0)); return; } if (!s.alive) return;
  if (c.k === 'out') { fall(S, s); return; } if (S.land) { choose(S, s, c); return; }
  const mine = (Array.isArray(c.u) ? c.u.slice(0, 400) : []).map(i => byId(S, i)).filter(e => e && e.s === sd && e.hp > 0), give = (e, o) => { if (!c.q) { e.q = []; e.bj = 0; e.tg = 0; e.via = 0; } delete e.hx; e.no = 0; if (e.q.length < 60) e.q.push(o); };
  const b = c.p && S.bodies[c.p.b | 0] ? c.p.b | 0 : null;
  if ((c.k === 'mv' || c.k === 'am' || c.k === 'pa') && b !== null) {
    const at = pt(c.p), body = S.bodies[b], movers = mine.filter(e => !isB(e.k)), T = terrain(body);
    line(movers, at, c.p2 ? pt(c.p2) : null, body).forEach(([e, p]) => {
      if (c.k === 'pa') { if (!c.q || !e.q.some(o => o.o === 'pa')) { const x = { o: 'pa', b: e.b, x: e.x, y: e.y, z: e.z }; give(e, { o: 'pa', b, ...p }); e.q.push(x); } else e.q.push({ o: 'pa', b, ...p }); return; }
      give(e, { o: c.k, b, ...p });
    });
    // Told to go where nobody can walk: they will wait on the nearest shore, and whoever sent them should know.
    if (s.bot === null && movers.length && movers.every(e => e.b === b && UNITS[e.k].layer !== 'air' && reach(T, e, at, ways(UNITS[e.k])) >= 0)) note(S, { k: 'far', s: sd, b, x: at.x, y: at.y, z: at.z });
    for (const e of mine) if (isB(e.k) && e.pq) e.rl = { b, x: at.x, y: at.y, z: at.z, pa: c.k === 'pa' ? 1 : 0 };
  } else if (c.k === 'at') { const t = byId(S, c.t); if (t) for (const e of mine) if (!isB(e.k)) give(e, { o: 'at', t: t.i }); else e.tg = t.i; }
  else if (c.k === 'st') for (const e of mine) { e.q = []; e.tg = 0; e.bj = 0; delete e.hx; }
  else if (c.k === 'md') { const v = Math.max(0, Math.min(2, c.v | 0)); for (const e of mine) if (DEFS[e.k].w) { e.st = v; if (v) { e.tg = 0; delete e.hx; } } }
  else if (c.k === 'uc' && b !== null) { for (const e of mine) if (e.k === 'capitana') give(e, { o: 'uc', b, ...pt(c.p) }); }
  else if (c.k === 'rm' && b !== null) { const r = Math.max(2, Math.min(20, Number(c.r) || 6)); for (const e of mine) if (DEFS[e.k].br && !isB(e.k)) give(e, { o: 'rm', b, ...pt(c.p), r }); }
  else if (c.k === 'pg' && b !== null) note(S, { k: 'ping', s: sd, b, ...pt(c.p) });
  else if (c.k === 'bd' && b !== null && BUILDS[c.b]) { const p0 = pt(c.p), on = BUILDS[c.b].on, own = c.q ? null : new Set(mine), p = on === 'spot' ? spotAt(S, b, p0) || p0 : on === 'pole' ? poleAt(S, b, p0) || p0 : s.bot === null ? fitPlace(S, sd, c.b, b, p0, planned(S, sd, b, e => own?.has(e))) || p0 : p0; for (const e of mine) if (canBuild(e.k).includes(c.b)) give(e, { o: 'bd', k: c.b, b, x: p.x, y: p.y, z: p.z }); }
  else if (c.k === 'as') { const t = byId(S, c.t); if (t && !enemies(S, sd, t.s)) for (const e of mine) if (DEFS[e.k].br && !isB(e.k) && e !== t) give(e, { o: 'as', t: t.i }); }
  else if (c.k === 'rc') { const t = byId(S, c.t); if (t && t.s === sd && t.k !== 'capitana') { t.hp = 0; if (isB(t.k)) t.scrap = 1; } }
  else if (c.k === 'ld') { const t = byId(S, c.t); if (t && t.s === sd && UNITS[t.k]?.hold) for (const e of mine) if (UNITS[e.k]?.layer === 'land') give(e, { o: 'ld', t: t.i }); }
  else if (c.k === 'pr') { const f = byId(S, c.f); if (f && f.s === sd && f.pq && UNITS[c.t]?.at === f.k && (c.n < 0 || unlocked(S, sd, c.t))) { if (c.n < 0) { for (let i = 0; i < -c.n; i++) { const j = f.pq.lastIndexOf(c.t); if (j < 0) break; if (j === 0) f.pp = 0; f.pq.splice(j, 1); } } else for (let i = 0; i < Math.min(20, c.n | 0 || 1) && f.pq.length < 60; i++) f.pq.push(c.t); } }
  else if (c.k === 'rp') { const f = byId(S, c.f); if (f && f.s === sd && f.pq) f.rp = !f.rp; }
  else if (c.k === 'nk' && b !== null) { const f = byId(S, c.f), at = pt(c.p); if (live(f) && f.s === sd && f.k === 'silo' && f.am > 0 && !S.bodies[b].dead) { f.am--; const near = f.b === b; S.trans.push({ k: 'nova', s: sd, b, from: f.b, fx: f.x, fy: f.y, fz: f.z, x: at.x, y: at.y, z: at.z, t: near ? NOVA_SECS * 0.7 : NOVA_SECS, T: near ? NOVA_SECS * 0.7 : NOVA_SECS }); note(S, { k: 'nova', b, x: at.x, y: at.y, z: at.z, s: sd }); } }
  // Thrusters on: against another world (o: 0) or to go round it from now on (o: 1).
  else if (c.k === 'sm') { const m = S.bodies[c.m | 0], t = S.bodies[c.t | 0]; if (m && t && m !== t && !m.dead && !t.dead && !m.smash && m.need && thrusters(S, sd, m.i) >= m.need && !(c.o && (m.orbit === t.i || inside(S, t.i, m.i)))) { const at = c.p ? pt(c.p) : { x: 0, y: 1, z: 0 }; m.smash = { t: t.i, s: sd, left: SMASH_SECS, x: at.x, y: at.y, z: at.z }; if (c.o) { m.smash.o = 1; m.smash.d = ring(S, t.i, m); } note(S, { k: c.o ? 'orbit' : 'smash', b: m.i, to: t.i, s: sd }); } }
  else if (c.k === 'dr') { const f = byId(S, c.f); if (live(f) && f.s === sd && BUILDS[f.k]?.drill && !(f.dr > 0)) { f.dr = BUILDS[f.k].drill; note(S, { k: 'drill', b: f.b, s: sd, x: f.x, y: f.y, z: f.z }); } }
  else if (c.k === 'rs') { const f = byId(S, c.f); if (f && f.s === sd && f.rq && Object.hasOwn(TECH, c.t)) { if (c.n < 0) { const j = f.rq.lastIndexOf(c.t); if (j === 0) f.rv = 0; if (j >= 0) f.rq.splice(j, 1); } else if (f.rq.length < 8 && !techProblem(S, sd, c.t)) f.rq.push(c.t); } }
  else if (c.k === 'bm') { const m = S.bodies[c.m | 0], t = S.bodies[c.t | 0]; if (m && t && m !== t && !m.dead && !t.dead && KINDS[m.kind].crystal && poles(S, sd, m.i) >= POLES && !(m.cool > 0)) { m.cool = 240; S.trans.push({ k: 'beam', s: sd, b: t.i, from: m.i, x: 0, y: 1, z: 0, t: BEAM_SECS, T: BEAM_SECS }); note(S, { k: 'beam', b: m.i, to: t.i, s: sd }); } }
}
// Why something cannot be researched now, or ''. Steps already waiting in a laboratory count.
export const techLevel = (S, sd, t) => { let n = lv(side(S, sd), t); for (const e of S.ents) if (e.s === sd && e.rq && e.hp > 0) for (const q of e.rq) if (q === t) n++; return n; };
export function techProblem(S, sd, t) { const n = techLevel(S, sd, t); if (n >= TECH_COST.length) return 'Al máximo'; if (n >= 1 && !S.ents.some(e => e.s === sd && live(e) && isB(e.k) && BUILDS[e.k].br && BUILDS[e.k].tier >= 2)) return 'Antes: una fábrica avanzada'; return ''; }
const inside = (S, i, m) => { for (let k = i, n = 0; k !== null && k !== undefined && n < 12; k = S.bodies[k].orbit, n++) if (k === m) return true; return false; };
const ring = (S, t, m) => { const T = S.bodies[t]; let d = T.R * (KINDS[T.kind].gas ? 2.2 : 1.5) + 24; for (const b of S.bodies) if (b.orbit === t && b !== m && !b.dead) d = Math.max(d, b.dist + b.R * 1.6 + 8); return d + m.R * 1.6; };
export const unlocked = (S, sd, k) => { const n = DEFS[k].need; return !n || S.ents.some(e => e.s === sd && (e.k === n || e.k === k) && live(e)); };
// Where each one of a group stands: rows across the way they come, short arms in front, and everybody to the place on their own side so that
// nobody crosses in front of anybody. With a second point, a line from one to the other.
function line(movers, at, to, body) {
  const n = movers.length; if (!n) return []; if (n === 1 && !to) return [[movers[0], at]]; const R = body.R, [u, v] = tangents(at); let k = 0; for (const e of movers) if (e.b === body.i) k++;
  let a = 0, b = 1; if (to) { a = -((to.x - at.x) * v.x + (to.y - at.y) * v.y + (to.z - at.z) * v.z); b = (to.x - at.x) * u.x + (to.y - at.y) * u.y + (to.z - at.z) * u.z; } else if (k) { let x = 0, y = 0, z = 0; for (const e of movers) if (e.b === body.i) { x += e.x / k; y += e.y / k; z += e.z / k; } a = (at.x - x) * u.x + (at.y - y) * u.y + (at.z - z) * u.z; b = (at.x - x) * v.x + (at.y - y) * v.y + (at.z - z) * v.z; }
  const l = Math.sqrt(a * a + b * b) || 1; a /= l; b /= l; const across = e => ((e.x - at.x) * u.x + (e.y - at.y) * u.y + (e.z - at.z) * u.z) * -b + ((e.x - at.x) * v.x + (e.y - at.y) * v.y + (e.z - at.z) * v.z) * a, big = Math.max(...movers.map(e => UNITS[e.k].big || 1)), gap = 1.35 * (big > 2 ? 1.9 : big), len = to ? chord(at, to) * R : 0;
  const W = to ? Math.max(1, Math.min(n, Math.floor(len / gap) + 1)) : Math.max(1, Math.ceil(Math.sqrt(n * 1.7))), rng = e => DEFS[e.k].w?.[0].rng ?? 12, order1 = [...movers].sort((p, q) => rng(p) - rng(q) || p.i - q.i), out = [], rows = Math.ceil(n / W);
  for (let r = 0; r < rows; r++) { const row = order1.slice(r * W, (r + 1) * W).sort((p, q) => across(p) - across(q) || p.i - q.i), w0 = to ? len / Math.max(1, row.length - 1) : gap; row.forEach((e, i) => { const x = to ? (row.length > 1 ? i * w0 - len / 2 : 0) : (i - (row.length - 1) / 2) * gap, y = -(r - (to ? 0 : (rows - 1) / 2)) * gap, c = to ? norm({ x: (at.x + to.x) / 2, y: (at.y + to.y) / 2, z: (at.z + to.z) / 2 }) : at, p = offset(c, 0, 0, R), da = -b * x + a * y, db = a * x + b * y; out.push([e, norm({ x: p.x + (u.x * da + v.x * db) / R, y: p.y + (u.y * da + v.y * db) / R, z: p.z + (u.z * da + v.z * db) / R })]); }); }
  return out;
}
const count = (S, sd, b, k) => { const tm = side(S, sd).team; let n = 0; for (const e of S.ents) if (e.k === k && e.b === b && live(e) && side(S, e.s).team === tm) n++; return n; };
export const thrusters = (S, sd, b) => count(S, sd, b, 'propulsor'), poles = (S, sd, b) => count(S, sd, b, 'resonador');
// What happened this step, for the page (light, sound, notices). Not part of the game.
const note = (S, e) => { (S.ev ||= []).push(e); };

// ---------------- One tick ----------------
// Who is on each world, and its buildings: made again every tick, never part of the game.
let onB = [], blocks = [];
function lists(S) { onB = S.bodies.map(() => []); blocks = S.bodies.map(() => []); for (const e of S.ents) { if (e.hp <= 0 || e.tr) continue; onB[e.b].push(e); if (isB(e.k) && !BUILDS[e.k].mine) blocks[e.b].push(e); } }
export function step(S) {
  S.t++; if (S.over) return; const dt = TICK; if (S.land) { const w = S.sides.filter(s => !s.wild && s.alive && s.bot === null); if (--S.land.t <= 0 || w.every(s => S.land.ok[s.i])) settle(S); return; } lists(S);
  economy(S, dt); for (const e of S.ents) if (e.hp > 0) act(S, e, dt);
  crowd(S); travel(S, dt); worlds(S, dt);
  if (S.t % 50 === 0) S.wrecks = S.wrecks.filter(q => S.t - q.t < WRECK_SECS / TICK && !S.bodies[q.b].dead).slice(-180);
  if (S.t % 5 === 0) sight(S); if (S.wild && S.t % 50 === 0) crystals(S);
  for (const s of S.sides) if (s.bot !== null && s.alive && S.t % LEVELS[s.bot].think === s.i % 5) think(S, s);
  bury(S);
}
// Mineral and energy come and go by the second. Everybody who builds asks at once, and if there is not enough for all, all go slower.
function economy(S, dt) {
  const need = S.sides.map(() => [0, 0]), jobs = [];
  for (const s of S.sides) { const k = S.opt.eco * (1 + (CLASSES[s.cls]?.eco || 0) + 0.2 * (s.prize || 0)) * (s.bot !== null ? LEVELS[s.bot].eco : 1); s.km = k * (1 + 0.08 * lv(s, 'mina')); s.ke = k * (1 + 0.1 * lv(s, 'energia')); s.mi = s.wild ? 0 : 10 * S.opt.eco; s.ei = s.wild ? 0 : 200 * S.opt.eco; s.mMax = 1500; s.eMax = 9000; s.up = 0; }
  const gas = new Map(); for (const e of S.ents) if (e.k === 'cosechadora' && e.hp > 0 && !e.tr) gas.set(e.b, (gas.get(e.b) || 0) + 1);
  for (const e of S.ents) {
    if (e.hp <= 0) continue; const D = DEFS[e.k], s = side(S, e.s);
    if (!(e.pg < 1)) { if (D.m) s.mi += D.m * s.km; if (D.e) s.ei += D.e * s.ke; if (D.gas && KINDS[S.bodies[e.b].kind].gas && !e.tr) { const f = Math.min(1, GAS_ROOM / gas.get(e.b)); s.ei += D.gas * s.ke * f; s.mi += D.gasm * s.km * f; } if (D.store) { s.mMax += D.store[0]; s.eMax += D.store[1]; } if (D.up) s.up += D.up; }
    const j = job(S, e); if (j) { jobs.push([e, j]); const n = need[S.sides.indexOf(s)]; n[0] += j.rate; n[1] += j.rate * drain(e.k); }
  }
  S.sides.forEach((s, i) => { const [m, en] = need[i], tot = en + s.up, fm = m > 0 ? Math.min(1, (s.m / dt + s.mi) / m) : 1, fe = tot > 0 ? Math.min(1, (s.e / dt + s.ei) / tot) : 1; s.eff = Math.min(fm, fe); s.dark = fe < 0.5; s.mo = m * s.eff; s.eo = (en + s.up) * fe; s.m = Math.max(0, Math.min(s.mMax, s.m + (s.mi - s.mo) * dt)); s.e = Math.max(0, Math.min(s.eMax, s.e + (s.ei - s.eo) * dt)); });
  for (const [e, j] of jobs) { const v = j.rate * side(S, e.s).eff * dt; if (v > 0) j.go(v); }
}
// What it is spending on right now: a building it raises, a unit it makes, a missile, a repair.
function job(S, e) {
  const D = DEFS[e.k]; if (e.pg < 1) return null; const sd = side(S, e.s), hand = 1 + 0.12 * lv(sd, 'obras');
  if (e.rq) { if (!e.rq.length) return null; const t = e.rq[0], cost = TECH_COST[Math.min(2, lv(sd, t))]; return { rate: D.lab * hand, go: v => { e.rv = (e.rv || 0) + v; if (e.rv >= cost) { e.rv = 0; e.rq.shift(); sd.tech[t] = lv(sd, t) + 1; note(S, { k: 'tech', s: e.s, t, n: sd.tech[t] }); } } }; }
  if (e.pq) {
    if (!e.pq.length) return null; const k = e.pq[0], U = UNITS[k]; if (S.sides[e.s].n >= S.opt.cap) return null;
    return { rate: D.br * hand * (CLASSES[sd.cls].fac?.includes(e.k) ? 1.25 : 1), go: v => { e.pp = (e.pp || 0) + v; if (e.pp >= U.cost) { e.pp = 0; e.pq.shift(); if (e.rp) e.pq.push(k); leave(S, e, k); } } };
  }
  if (D.ammo) { if (e.am >= (e.k === 'silo' ? 2 : 4)) return null; return { rate: D.ammo[2], go: v => { e.ap += v; if (e.ap >= D.ammo[1]) { e.ap = 0; e.am++; note(S, { k: 'ammo', s: e.s, t: e.k }); } } }; }
  if (e.rw) { const q = S.wrecks.find(z => z.i === e.rw); if (!q) { e.rw = 0; return null; } side(S, e.s).m = Math.min(side(S, e.s).mMax, side(S, e.s).m + Math.min(q.m, D.br * 1.6 * TICK)); q.m -= D.br * 1.6 * TICK; q.by = 1; if (q.m <= 0) { S.wrecks = S.wrecks.filter(z => z !== q); e.rw = 0; } return null; }
  if (!D.br || !e.bj) return null; const t = byId(S, e.bj); if (!t || t.hp <= 0) { e.bj = 0; return null; }
  if (t.pq && !(t.pg < 1) && t.hp >= DEFS[t.k].hp) { if (!t.pq.length) return null; const U = UNITS[t.pq[0]]; return { rate: D.br * hand, go: v => { t.pp = Math.min(U.cost - 0.01, (t.pp || 0) + v); } }; }
  if (t.rq?.length && !(t.pg < 1) && t.hp >= DEFS[t.k].hp) return { rate: D.br * hand, go: v => { t.rv = Math.min(TECH_COST[Math.min(2, lv(sd, t.rq[0]))] - 0.01, (t.rv || 0) + v); } };
  const T = DEFS[t.k], done = !(t.pg < 1); if (done && t.hp >= T.hp) { e.bj = 0; return null; }
  return { rate: (done ? D.br * 0.3 : D.br) * hand, go: v => { if (!(t.pg < 1)) { t.hp = Math.min(T.hp, t.hp + v / 0.3 / T.cost * T.hp); return; } t.pg += v / T.cost; t.hp = Math.min(T.hp, t.hp + v / T.cost * T.hp * 0.9); if (t.pg >= 1) { delete t.pg; t.hp = Math.min(T.hp, t.hp); note(S, { k: 'built', s: t.s, t: t.k, b: t.b, x: t.x, y: t.y, z: t.z }); } } };
}
function leave(S, f, k) {
  const body = S.bodies[f.b], T = terrain(body), U = UNITS[k], a = rnd(S) * 2 - 1, b = rnd(S) * 2 - 1, p = nearestPass(T, offset(f, a * 2.5, b * 2.5, body.R), U.layer), u = add(S, f.s, k, f.b, p); side(S, f.s).made++; side(S, f.s).n = (side(S, f.s).n || 0) + 1;
  if (f.rl) { const { pa, ...to } = f.rl; if (pa) u.q.push({ o: 'pa', ...to }, { o: 'pa', b: f.b, x: p.x, y: p.y, z: p.z }); else u.q.push({ o: U.w ? 'am' : 'mv', ...to }); } else if (U.w) u.q.push({ o: 'mv', b: f.b, ...nearestPass(T, offset(f, a * 5, b * 5, body.R), U.layer) }); note(S, { k: 'made', s: f.s, t: k, b: f.b, x: p.x, y: p.y, z: p.z });
}
const R = (S, e) => S.bodies[e.b].R;
// Turns towards a direction along the ground and moves the way it is facing: it speeds up, slows to turn and brakes. (fx, fy, fz) is its nose, v its speed.
function steer(S, e, x, y, z, want, dt) {
  const U = UNITS[e.k], Rb = R(S, e), n = Math.sqrt(x * x + y * y + z * z); if (n < 1e-9) return; x /= n; y /= n; z /= n; let a = e.fx, b = e.fy, c = e.fz;
  if (a === undefined) { a = x; b = y; c = z; } else { const q = a * e.x + b * e.y + c * e.z; a -= q * e.x; b -= q * e.y; c -= q * e.z; const l = Math.sqrt(a * a + b * b + c * c); if (l < 1e-6) { a = x; b = y; c = z; } else { a /= l; b /= l; c /= l; } }
  let k = a * x + b * y + c * z; if (k < -0.9) { const s = e.i % 2 ? 0.5 : -0.5; x += (e.y * c - e.z * b) * s; y += (e.z * a - e.x * c) * s; z += (e.x * b - e.y * a) * s; }
  const t = Math.min(1, (U.turn || 7) * dt * (U.plane ? 1 : 1.3)); a += (x - a) * t; b += (y - b) * t; c += (z - c) * t; const l = Math.sqrt(a * a + b * b + c * c) || 1; a /= l; b /= l; c /= l; k = a * x + b * y + c * z;
  const top = U.plane && want >= U.spd ? U.spd * (0.72 + 0.28 * Math.max(0, k)) : want * Math.max(0.08, k), acc = U.spd * 2.4 * dt, v0 = e.v || 0; e.v = v0 < top ? Math.min(top, v0 + acc) : Math.max(top, v0 - acc * 2); const st = e.v * dt / Rb * (1 + 0.08 * lv(side(S, e.s), 'motores')); e.x += a * st; e.y += b * st; e.z += c * st; norm(e); e.fx = a; e.fy = b; e.fz = c; e.mv = 1;
}
// Move towards a point of its own body. True when it is there, or as near as it can ever get.
// The way to a cell and the cell it really leads to: near, its own small field; far, the one of its block, which many share.
function route(T, c, goal, L, near, far) {
  if (T.reg[DOM[L]][goal] < 0) return [field(T, goal, L), goal]; if (near) { const q = close(T, goal, L); if (q[c] < 32000) return [q, goal]; }
  const g = block(T, goal, DOM[L], far), q = field(T, g, L); if (q[c] < 32000 && q[c] > (far ? 18 : T.N > 34 ? 8 : 5)) return [q, g]; const k = close(T, goal, L); return k[c] < 32000 ? [k, goal] : [field(T, goal, L), goal];
}
function go(S, e, p, dt, near = 0.35) {
  const U = UNITS[e.k], body = S.bodies[e.b], T = terrain(body), Rb = body.R, L = ways(U); let d = chord(e, p) * Rb; if (d <= near) return true;
  if (U.plane) { steer(S, e, p.x - e.x, p.y - e.y, p.z - e.z, U.spd, dt); return chord(e, p) * Rb < 2.2; }
  if (!DOM[L]) { steer(S, e, p.x - e.x, p.y - e.y, p.z - e.z, Math.min(U.spd, 0.4 + d * 2.2), dt); return chord(e, p) * Rb <= near + e.v * dt; }
  const shore = reach(T, e, p, L); let end = p, last = false; if (shore >= 0) { end = T.at(shore); d = chord(e, end) * Rb; if (d < 1) return true; last = true; }
  const c = T.cell(e), cell = Rb * 1.57 / T.N, sees = g => { const n = Math.ceil(chord(e, g) * Rb / cell * 2.5); for (let k = 1; k < n; k++) { const h = k / n; if (!passable(T, T.cell(norm({ x: mix(e.x, g.x, h), y: mix(e.y, g.y, h), z: mix(e.z, g.z, h) })), L)) return false; } return true; };
  // Open ground up to there: straight on, without asking for the way.
  let goal = T.cell(end), f = null, to = end, open = c === goal; if (!open && d < cell * 14 && !(e.no > 0)) { open = e.dg === goal && e.dw > S.t; if (!open && sees(end)) { open = true; e.dg = goal; e.dw = S.t + 4 + e.i % 3; } }
  if (!open || T.pass[c] === 0) [f, goal] = route(T, c, goal, L, d < cell * 13, d > cell * 36);
  if (f && f[c] >= 32000) { let b = -1, bd = 32000; for (let i = 0; i < NB; i++) { const t = T.nb[c * NB + i]; if (t >= 0 && f[t] < bd) { bd = f[t]; b = t; } } to = b >= 0 ? T.at(b) : nearestPass(T, e, L); slide(e, to, U.spd * dt / Rb); e.mv = 1; return false; }
  if (f && c !== goal) {
    // As far down the way as it can see in a straight line, thought again every few steps: people cut across a plain, they do not follow squares.
    if (e.wg !== goal || !(e.wt > S.t) || chord(e, { x: e.wx, y: e.wy, z: e.wz }) * Rb < 1.2) {
      const down = q => { let b = q, bd = f[q]; for (let i = 0; i < NB; i++) { const t = T.nb[q * NB + i]; if (t >= 0 && f[t] < bd) { bd = f[t]; b = t; } } return b; }; let q = c, best = null;
      for (let i = 0; i < 9 && q !== goal; i++) { q = down(q); const g = q === goal ? end : T.at(q); if (i === 0) { best = g; continue; } if (!sees(g)) break; best = g; }
      e.wx = best.x; e.wy = best.y; e.wz = best.z; e.wg = goal; e.wt = S.t + 9 + e.i % 4;
    }
    to = { x: e.wx, y: e.wy, z: e.wz };
  }
  // Round the buildings in the way, by the side that is shorter; not when it is trying to squeeze out of a jam.
  let x = to.x - e.x, y = to.y - e.y, z = to.z - e.z; const n = Math.sqrt(x * x + y * y + z * z) || 1; x /= n; y /= n; z /= n;
  if (!(e.no > 0)) { let bk = 2.6 / Rb; const mr = 0.5 * (U.big || 1); for (const o of blocks[e.b]) { const rr = (BUILDS[o.k].r + mr) / Rb, ox = o.x - e.x, oy = o.y - e.y, oz = o.z - e.z, a = ox * x + oy * y + oz * z; if (a < 0 || a > bk + rr) continue; const q = ox * ox + oy * oy + oz * oz - a * a; if (q > rr * rr || chord(o, p) < rr + 0.7 / Rb) continue; const cx = e.y * z - e.z * y, cy = e.z * x - e.x * z, cz = e.x * y - e.y * x, sd = ox * cx + oy * cy + oz * cz > 0 ? -1 : 1, w = 0.9 * (1 - Math.max(0, a - rr) / bk) + 0.25; x += cx * sd * w; y += cy * sd * w; z += cz * sd * w; bk = Math.max(0.4 / Rb, a); } }
  const px = e.x, py = e.y, pz = e.z; steer(S, e, x, y, z, c === goal || d < 4 ? Math.min(U.spd, 0.5 + d * 2.4) : U.spd, dt);
  if (!passable(T, T.cell(e), L)) { e.x = px; e.y = py; e.z = pz; e.dg = -1; f ||= route(T, c, goal, L, true)[0]; let b = c, bd = f[c]; for (let i = 0; i < NB; i++) { const t = T.nb[c * NB + i]; if (t >= 0 && f[t] < bd) { bd = f[t]; b = t; } } const g = b === c ? to : T.at(b); e.fx = g.x - e.x; e.fy = g.y - e.y; e.fz = g.z - e.z; const l = Math.sqrt(e.fx * e.fx + e.fy * e.fy + e.fz * e.fz) || 1; e.fx /= l; e.fy /= l; e.fz /= l; slide(e, g, U.spd * 0.7 * dt / Rb); e.wt = 0; }
  return last ? chord(e, end) * Rb < 1 : false;
}
// A plane over its target: straight past it, away, and round again.
function pass(S, e, t, rng, dt) { if (e.out > S.t) { steer(S, e, e.fx, e.fy, e.fz, UNITS[e.k].spd, dt); return; } if (chord(e, t) * R(S, e) < Math.min(1.4, rng * 0.5)) { e.out = S.t + 14 + e.i % 6; } steer(S, e, t.x - e.x, t.y - e.y, t.z - e.z, UNITS[e.k].spd, dt); }
const LAYER_HIT = { land: 'g', sea: 'n', sub: 's', air: 'a', orb: 'o' };
const letter = k => (isB(k) ? 'g' : LAYER_HIT[UNITS[k].layer]);
export const canHit = (k, t) => (DEFS[k].w || []).some(q => q.hit.includes(letter(t)));
const seen = (S, tm, e) => tm === CRYSTAL || (e.vis >> tm) & 1;
// The nearest enemy this weapon reaches; people before buildings.
// Whoever is within r (tiles) of e, roughly: worlds are cut into cubes of ten tiles once per tick, so a big war does not look at everybody for each shot.
const boxes = new Map(); let boxed = null, boxT = -1;
function around(S, e, r) {
  const all = onB[e.b] || S.ents; if (r > 26 || all.length < 90) return all; if (boxed !== S || boxT !== S.t) { boxes.clear(); boxed = S; boxT = S.t; }
  const k = R(S, e) / 10, at = v => Math.floor((v + 1.2) * k); let g = boxes.get(e.b); if (!g) { g = new Map(); for (const o of all) { const q = (at(o.x) * 64 + at(o.y)) * 64 + at(o.z), l = g.get(q); if (l) l.push(o); else g.set(q, [o]); } boxes.set(e.b, g); }
  const w = r / 10, out = [], a = v => Math.floor((v + 1.2) * k - w), b = v => Math.floor((v + 1.2) * k + w); for (let x = a(e.x); x <= b(e.x); x++) for (let y = a(e.y); y <= b(e.y); y++) for (let z = a(e.z); z <= b(e.z); z++) { const l = g.get((x * 64 + y) * 64 + z); if (l) for (const o of l) out.push(o); } return out;
}
function prey(S, e, W, reach) {
  const tm = team(S, e), Rb = R(S, e), lim = (reach || W.rng) / Rb; let best = null, bd = 1e9;
  const U = UNITS[e.k], L = U && ways(U), dom = DOM[L], T = dom && reach ? terrain(S.bodies[e.b]) : null, fire = W.rng / Rb;
  const near = around(S, e, lim * Rb + 3); for (const o of near) { if (o.b !== e.b || o.hp <= 0 || o.tr || o.s === e.s) continue; const l = letter(o.k); if (!W.hit.includes(l)) continue; const dx = o.x - e.x; if (dx > lim || dx < -lim) continue; const d = chord(o, e); if (d > lim + (isB(o.k) ? BUILDS[o.k].r / Rb : 0) || d >= bd * (isB(o.k) ? 0.6 : 1)) continue; if (side(S, o.s).team === tm || !seen(S, tm, o) || o.k === 'muro') continue; if (T && d > fire && T.reg && T.reg[dom][T.cell(o)] !== T.reg[dom][T.cell(e)]) continue; best = o; bd = isB(o.k) ? d / 0.6 : d; }
  return best;
}
function act(S, e, dt) {
  const D = DEFS[e.k], s = side(S, e.s), walked = e.mv; e.mv = 0; if (e.pg < 1) { if (S.t - (e.bt || S.t) > 600) e.hp -= D.hp * 0.01 * dt; return; } if (e.tr) return;
  if (D.mine || D.boom) { if ((S.t + e.i) % 2 === 0) { const rr = (D.mine || D.boom) / R(S, e), tm = s.team; for (const o of onB[e.b]) if (o.hp > 0 && side(S, o.s).team !== tm && 'gn'.includes(letter(o.k)) && !BUILDS[o.k]?.mine && chord(o, e) < rr + (isB(o.k) ? BUILDS[o.k].r / R(S, e) : 0)) { e.hp = 0; return; } } if (D.mine) return; }
  if (e.bc > 0) e.bc--; if (D.regen && e.hp < D.hp) e.hp = Math.min(D.hp, e.hp + D.regen * dt);
  // Weapons fire on their own at whatever they reach (what they were told first).
  if (D.w && e.st !== 2) D.w.forEach((W, i) => {
    if (e.cd[i] > 0) { e.cd[i] -= dt; return; } if (D.up && s.dark) return; const Rb = R(S, e); let t = e.tg ? byId(S, e.tg) : null;
    if (t && (t.hp <= 0 || t.b !== e.b || t.tr || !W.hit.includes(letter(t.k)) || chord(t, e) * Rb > W.rng + (isB(t.k) ? BUILDS[t.k].r : 0))) t = null;
    if (!t) { if ((S.t + e.i) % 3) return; t = prey(S, e, W); } if (!t) return; e.cd[i] = W.cd; e.at = t.i; shoot(S, e, W, t);
  });
  if (D.heal && (S.t + e.i) % 10 === 0) { let b = null, bf = 0.98; for (const o of onB[e.b]) { if (o === e || o.hp <= 0 || o.pg < 1 || isB(o.k) || side(S, o.s).team !== s.team || chord(o, e) * R(S, e) > 7) continue; const f = o.hp / DEFS[o.k].hp; if (f < bf) { bf = f; b = o; } } if (b) { b.hp = Math.min(DEFS[b.k].hp, b.hp + D.heal); note(S, { k: 'heal', b: e.b, x: e.x, y: e.y, z: e.z, tx: b.x, ty: b.y, tz: b.z }); } }
  if (isB(e.k)) { if (e.k === 'nido') return; return; }
  const o = e.q[0]; if (!o) { idle(S, e, D, dt); if (!e.mv) e.v = 0; return; } const next = () => { e.q.shift(); e.tg = 0; e.no = 0; e.rw = 0; if (D.plane || D.layer === 'air') { const w = o.b === e.b && o.o !== 'at' && chord(e, o) * R(S, e) < 5 ? o : e; e.ax = w.x; e.ay = w.y; e.az = w.z; e.rest = 0; } };
  // Walking and getting nowhere: first it squeezes through (no > 0: neither friends nor buildings hold it), near enough is there, and only after a long
  // while it gives that order up.
  if (!D.plane && (S.t + e.i) % 15 === 0) { const Rb = R(S, e); if (walked && e.px !== undefined && e.pb === e.b && chord(e, { x: e.px, y: e.py, z: e.pz }) * Rb < D.spd * 0.3) e.no = (e.no || 0) + 1; else e.no = Math.max(0, (e.no || 0) - 1); e.px = e.x; e.py = e.y; e.pz = e.z; e.pb = e.b; if (e.no >= 2 && (o.o === 'mv' || o.o === 'am' || o.o === 'pa') && o.b === e.b && chord(e, o) * Rb < 5) { arrive(S, e, o, next); return; } if (e.no >= 14) { e.via = 0; next(); return; } }
  // Another world: whoever flies in orbit jumps; the rest needs a portal at both ends or a catapult.
  if (o.b !== undefined && o.b !== e.b && o.o !== 'at') { if (S.bodies[o.b].dead) { next(); return; } cross(S, e, o, dt, next); return; }
  if (o.o === 'mv') { e.tg = 0; if (go(S, e, o, dt)) { if (D.hold && e.in.length) unload(S, e); next(); } }
  else if (o.o === 'uc') { if (e.k !== 'capitana') { next(); return; } if (chord(e, o) * R(S, e) > BURST.rng) { if (go(S, e, o, dt, BURST.rng - 0.5)) next(); return; } if (e.bc > 0) return; if (s.e < BURST.e) { if (s.bot === null) note(S, { k: 'noburst', s: e.s }); next(); return; } s.e -= BURST.e; e.bc = BURST.cd; e.fx = o.x - e.x; e.fy = o.y - e.y; e.fz = o.z - e.z; note(S, { k: 'shot', fx: 'burst', b: e.b, s: e.s, i: e.i, x: e.x, y: e.y, z: e.z, tx: o.x, ty: o.y, tz: o.z, big: BURST.r, up: 'g' }); S.trans.push({ k: 'shell', s: e.s, b: e.b, x: o.x, y: o.y, z: o.z, t: 0.7, dmg: BURST.dmg * boost(s, 'capitana'), r: BURST.r, hit: 'gn' }); next(); }
  else if (o.o === 'rm') { const q = e.rw ? S.wrecks.find(z => z.i === e.rw) : null; if (q) return; let w = null, bd = 1e9; for (const z of S.wrecks) { if (z.b !== e.b || chord(z, o) * R(S, e) > o.r) continue; const d = chord(z, e); if (d < bd) { bd = d; w = z; } } if (!w) { next(); return; } if (bd * R(S, e) > 3) { if (go(S, e, w, dt, 2.6) && chord(w, e) * R(S, e) > 4) w.m = Math.min(w.m, 0.01); return; } e.rw = w.i; }
  else if (o.o === 'pa' && D.br) { if ((S.t + e.i) % 10 === 0 && chores(S, e)) return; if (go(S, e, o, dt)) arrive(S, e, o, next); }
  else if (o.o === 'am' || o.o === 'pa') { const W = D.w?.[0]; if (!W) { if (go(S, e, o, dt)) arrive(S, e, o, next); return; } if ((S.t + e.i) % 4 === 0 || !e.tg) { const t = prey(S, e, W, Math.max(W.rng, D.vis)); e.tg = t ? t.i : 0; } const t = e.tg && byId(S, e.tg); if (t && t.hp > 0) fight(S, e, t, W, dt); else { e.tg = 0; if (go(S, e, o, dt)) arrive(S, e, o, next); } }
  else if (o.o === 'at') { const t = byId(S, o.t); if (!t || t.hp <= 0 || !enemies(S, e.s, t.s) || (!D.boom && !canHit(e.k, t.k))) { next(); return; } if (t.b !== e.b) { cross(S, e, { b: t.b, x: t.x, y: t.y, z: t.z }, dt, next); return; } e.tg = t.i; const W = D.w?.find(q => q.hit.includes(letter(t.k))) || D.w?.[0]; if (D.boom) { go(S, e, t, dt, 0.2); return; } if (!W) { next(); return; } if (D.plane) pass(S, e, t, W.rng, dt); else if (chord(t, e) * R(S, e) > W.rng * 0.92 + (isB(t.k) ? BUILDS[t.k].r : 0) && go(S, e, t, dt)) { if (s.bot === null) note(S, { k: 'far', s: e.s, b: t.b, x: t.x, y: t.y, z: t.z }); next(); } }
  else if (o.o === 'bd') build(S, e, o, dt, next);
  else if (o.o === 'as') { const t = byId(S, o.t); if (!t || t.hp <= 0 || t.b !== e.b) { next(); return; } const reach = 2.6 + (isB(t.k) ? BUILDS[t.k].r : 0); if (chord(t, e) * R(S, e) > reach) { e.bj = 0; go(S, e, t, dt); } else { e.bj = !isB(t.k) && t.bj ? t.bj : t.i; if (isB(t.k) && !(t.pg < 1) && t.hp >= DEFS[t.k].hp && !t.rq?.length && (!t.pq || (s.bot !== null && (!t.pq.length || s.n >= S.opt.cap || S.t % 600 === e.i % 600)))) { e.bj = 0; next(); } else if (s.bot !== null && !isB(t.k) && !t.bj && t.hp >= DEFS[t.k].hp) { e.bj = 0; next(); } } }
  else if (o.o === 'ld') { const t = byId(S, o.t); if (!t || t.hp <= 0 || t.b !== e.b || t.tr || t.in.length >= UNITS[t.k].hold) { next(); return; } if (go(S, e, t, dt, 1.6) || chord(t, e) * R(S, e) < 2.2) { t.in.push([e.k, e.hp]); e.hp = 0; e.gone = 1; } }
  else next();
}
function arrive(S, e, o, next) { next(); if (o.o === 'pa') e.q.push(o); }
// Closing in on somebody while fighting: up to its range and there it stands, a little to one side of the rest.
function fight(S, e, t, W, dt) { if (UNITS[e.k].plane) { pass(S, e, t, W.rng, dt); return; } if (e.st === 1) return; const d = chord(t, e) * R(S, e), far = W.rng * 0.88 + (isB(t.k) ? BUILDS[t.k].r : 0); if (d > far) go(S, e, t, dt); }
// Something useful within reach for a builder: finish it, mend it, or pick up a wreck.
function chores(S, e) {
  const Rb = R(S, e); let b = null, bd = 9; for (const o of onB[e.b]) { if (o === e || o.s !== e.s || o.hp <= 0 || !(o.pg < 1 || o.hp < DEFS[o.k].hp * 0.98) || (!isB(o.k) && o.mv)) continue; const d = chord(o, e) * Rb; if (d < bd && (isB(o.k) || d < 6)) { bd = d; b = o; } } if (b) { e.q.unshift({ o: 'as', t: b.i }); return true; }
  const s = side(S, e.s); if (s.m < s.mMax * 0.85) for (const z of S.wrecks) if (z.b === e.b && chord(z, e) * Rb < 8) { e.q.unshift({ o: 'rm', b: z.b, x: z.x, y: z.y, z: z.z, r: 2 }); return true; } return false;
}
function idle(S, e, D, dt) {
  // Builders with nothing to do mend or help what is next to them; fighters go for whoever comes close, and come back.
  if (D.plane) { if (e.ax === undefined) { e.ax = e.x; e.ay = e.y; e.az = e.z; } }
  if (D.br) { const j = e.bj && byId(S, e.bj); if (!j || j.hp <= 0 || (!(j.pg < 1) && j.hp >= DEFS[j.k].hp)) { e.bj = 0; if ((S.t + e.i) % 10 === 0) chores(S, e); } return; }
  const W = D.w?.[0];
  if (D.plane) { // still in the air over its post (only a patrol keeps it flying), so that one can click on it
    if (W && (S.t + e.i) % 8 === 0 && !e.tg && e.st !== 1 && e.st !== 2) { const t = prey(S, e, W, D.vis); if (t) e.tg = t.i; } const t = e.tg && byId(S, e.tg), post = { x: e.ax, y: e.ay, z: e.az }; if (t && t.hp > 0 && t.b === e.b && chord(e, post) * R(S, e) < 22) { e.rest = 0; pass(S, e, t, W.rng, dt); return; } e.tg = 0;
    const d = chord(e, post) * R(S, e); if (d < (e.rest ? 3 : 0.7)) { e.rest = 1; return; } e.rest = 0; steer(S, e, post.x - e.x, post.y - e.y, post.z - e.z, d > 9 ? D.spd : Math.min(D.spd * 0.98, 0.8 + d * 1.1), dt); return; }
  if (!W || e.k === 'capitana' || e.st) return;
  if (e.tg) { const t = byId(S, e.tg); if (!t || t.hp <= 0 || t.b !== e.b || (e.hx !== undefined && chord(e, { x: e.hx, y: e.hy, z: e.hz }) * R(S, e) > 11)) { e.tg = 0; } else { fight(S, e, t, W, dt); return; } }
  if ((S.t + e.i) % 8 === 0) { const t = prey(S, e, W, Math.min(D.vis, W.rng + 4)); if (t) { if (e.hx === undefined) { e.hx = e.x; e.hy = e.y; e.hz = e.z; } e.tg = t.i; return; } }
  if (e.hx !== undefined && go(S, e, { x: e.hx, y: e.hy, z: e.hz }, dt, 1)) { delete e.hx; delete e.hy; delete e.hz; }
}
function build(S, e, o, dt, next) {
  if (o.t) { const t = byId(S, o.t); if (!t || t.hp <= 0 || !(t.pg < 1)) { e.bj = 0; next(); return; } e.bj = t.i; return; }
  const B = BUILDS[o.k], reach = 2.4 + B.r + (UNITS[e.k].layer === 'orb' ? 3 : 0), d = chord(e, o) * R(S, e); if (d > reach) { if (go(S, e, o, dt, reach - 0.2) && chord(e, o) * R(S, e) > reach + 1.5) { if (e.s < MAX_SIDES && side(S, e.s).bot === null) note(S, { k: 'far', s: e.s, b: e.b, x: o.x, y: o.y, z: o.z }); next(); } return; }
  // Somebody else already started it: help.
  const same = S.ents.find(q => q.b === e.b && q.k === o.k && q.s === e.s && q.hp > 0 && q.pg < 1 && chord(q, o) * R(S, e) < 0.6); if (same) { o.t = same.i; return; }
  if (placeProblem(S, e.s, o.k, e.b, o)) {
    // Somebody took the place while it was coming: the nearest one that is still free, once.
    if (e.s < MAX_SIDES && side(S, e.s).bot === null && !o.alt) { const q = fitPlace(S, e.s, o.k, e.b, o, planned(S, e.s, e.b, (_, z) => z === o || (z.k === o.k && z.x === o.x && z.y === o.y)), 5); if (q) { o.x = q.x; o.y = q.y; o.z = q.z; o.alt = 1; return; } }
    if (e.s < MAX_SIDES) note(S, { k: 'noplace', s: e.s, t: o.k }); next(); return; }
  if (o.k === 'extractor2') { const old = S.ents.find(q => q.b === e.b && q.k === 'extractor' && q.s === e.s && q.hp > 0 && chord(q, o) * R(S, e) < 1); if (old) { old.hp = 0; old.gone = 1; } }
  const t = add(S, e.s, o.k, e.b, o, 0.001); t.bt = S.t; o.t = t.i; e.bj = t.i;
}
// Next door is near: a moon and its world, or two moons of the same one.
export const trip = (S, a, b) => { const p = S.bodies[a], q = S.bodies[b]; return p.orbit === b || q.orbit === a || (p.orbit !== null && p.orbit === q.orbit) ? 14 : TRANSIT; };
function cross(S, e, o, dt, next) {
  const U = UNITS[e.k], s = side(S, e.s);
  if (U.layer === 'orb') { const T1 = trip(S, e.b, o.b); e.tr = { to: o.b, t: T1, T: T1, from: e.b, x: o.x, y: o.y, z: o.z }; return; }
  if (U.layer !== 'land') { next(); return; }
  if (!e.via || !live(byId(S, e.via)) || byId(S, e.via).b !== e.b) { let best = null, bd = 1e9; for (const q of S.ents) { if (q.b !== e.b || !live(q) || side(S, q.s).team !== s.team || (q.k !== 'portal' && q.k !== 'catapulta')) continue; if (q.k === 'portal' && !S.ents.some(z => z.k === 'portal' && z.b === o.b && live(z) && side(S, z.s).team === s.team)) continue; const d = chord(q, e) * (q.k === 'portal' ? 0.5 : 1); if (d < bd) { bd = d; best = q; } } if (!best) { if (e.s < MAX_SIDES && s.bot === null) note(S, { k: 'noway', s: e.s }); e.via = 0; next(); return; } e.via = best.i; }
  const v = byId(S, e.via); if (chord(v, e) * R(S, e) > 2.4) { go(S, e, v, dt, 2); return; } if (s.dark) return;
  if (v.k === 'portal') { if (s.e < PORTAL_COST) return; let z = null, bd = 1e9; for (const q of S.ents) if (q.k === 'portal' && q.b === o.b && live(q) && side(S, q.s).team === s.team) { const d = chord(q, o); if (d < bd) { bd = d; z = q; } } if (!z) { e.via = 0; return; } s.e -= PORTAL_COST; note(S, { k: 'warp', b: e.b, x: e.x, y: e.y, z: e.z }); const T = terrain(S.bodies[z.b]), p = nearestPass(T, offset(z, rnd(S) * 4 - 2, rnd(S) * 4 - 2, S.bodies[z.b].R), 'land'); e.b = z.b; e.x = p.x; e.y = p.y; e.z = p.z; e.via = 0; note(S, { k: 'warp', b: e.b, x: p.x, y: p.y, z: p.z }); return; }
  if (s.e < CATAPULT_COST || (v.fire || 0) > S.t) return; v.fire = S.t + 6; s.e -= CATAPULT_COST; const T = terrain(S.bodies[o.b]), p = nearestPass(T, o, 'land'); e.tr = { to: o.b, t: POD, from: e.b, pod: 1, x: p.x, y: p.y, z: p.z }; e.via = 0; note(S, { k: 'launch', b: e.b, x: v.x, y: v.y, z: v.z });
}
function unload(S, e) { const T = terrain(S.bodies[e.b]); e.in.forEach(([k, hp], i) => { const p = nearestPass(T, offset(e, (i % 4) * 1.4 - 2, Math.floor(i / 4) * 1.4 - 1, R(S, e)), 'land'), u = add(S, e.s, k, e.b, p); u.hp = hp; }); e.in = []; note(S, { k: 'land', b: e.b, x: e.x, y: e.y, z: e.z }); }
function shoot(S, e, W, t) {
  const dmg = W.dmg * boost(side(S, e.s), e.k);
  note(S, { k: 'shot', fx: W.fx, b: e.b, s: e.s, i: e.i, x: e.x, y: e.y, z: e.z, tx: t.x, ty: t.y, tz: t.z, big: W.spl, up: letter(t.k), from: letter(e.k), dmg: W.dmg });
  // Artillery and bombs take a while to fall and hit the place, not the target.
  if (W.fx === 'arc' || W.fx === 'bomb' || W.fx === 'cruise') { S.trans.push({ k: 'shell', s: e.s, b: e.b, x: t.x, y: t.y, z: t.z, t: W.fx === 'arc' ? 1.8 : W.fx === 'cruise' ? 2.6 : 0.6, dmg, r: W.spl, hit: W.hit }); return; }
  if (W.spl) splash(S, e.s, e.b, t, W.spl, dmg, W.hit); else hurt(S, t, dmg, e.s);
}
function splash(S, s, b, p, r, dmg, hit) { const Rb = S.bodies[b].R, tm = side(S, s).team; for (const o of onB[b] || S.ents) { if (o.b !== b || o.hp <= 0 || o.tr || side(S, o.s).team === tm || !hit.includes(letter(o.k))) continue; const d = chord(o, p) * Rb - (isB(o.k) ? BUILDS[o.k].r : 0); if (d < r) hurt(S, o, dmg * (d < r * 0.4 ? 1 : 0.55), s); } }
function hurt(S, o, dmg, s) { if (o.hp <= 0) return; o.hp -= dmg * (o.pg < 1 ? 1.4 : 1) / boost(side(S, o.s), o.k); if (o.hp <= 0) { const k = side(S, s); if (k) k.kills++; side(S, o.s).lost++; o.by = s; } }
// Nobody stands on top of anybody (within a layer and a cell or its neighbours), nor inside a building. Who is squeezing out of a jam is let through.
function crowd(S) {
  const grid = new Map(); for (const e of S.ents) { if (e.hp <= 0 || isB(e.k) || e.tr) continue; const T = terrain(S.bodies[e.b]), k = e.b * 1e6 + T.cell(e); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(e); }
  for (const e of S.ents) {
    if (e.hp <= 0 || isB(e.k) || e.tr || (S.t + e.i) % 2) continue; const body = S.bodies[e.b], T = terrain(body), c = T.cell(e), U = UNITS[e.k], L = U.layer, W = ways(U), r = 0.5 * (U.big || 1), soft = e.no > 0 ? 0.12 : 1; let px = 0, py = 0, pz = 0;
    for (let i = -1; i < NB; i++) { const q = i < 0 ? c : T.nb[c * NB + i]; if (q < 0) continue; const l = grid.get(e.b * 1e6 + q); if (l) for (const o of l) { if (o === e || UNITS[o.k].layer !== L) continue; const m = (r + 0.5 * (UNITS[o.k].big || 1)) / body.R, d = chord(o, e); if (d >= m) continue; if (d < 1e-7) { px += (e.i % 3 - 1) * 1e-4; py += 1e-4; continue; }
      // Whoever stands still makes way for whoever walks.
      const f = (m - d) / d * (e.mv && !o.mv ? 0.12 : !e.mv && o.mv ? 0.42 : 0.28) * soft; px += (e.x - o.x) * f; py += (e.y - o.y) * f; pz += (e.z - o.z) * f; } }
    if (DOM[W]) { const tm = side(S, e.s).team; for (const o of blocks[e.b]) { const B = BUILDS[o.k], m = (B.r * 0.92 + r * 0.7) / body.R, dx = e.x - o.x; if (dx > m || dx < -m) continue; const d = chord(o, e); if (d >= m || d < 1e-7) continue; const wall = side(S, o.s).team !== tm && B.wall, f = (m - d) / d * (wall ? 0.9 : e.no > 0 ? 0.03 : 0.3); if (wall && e.no > 1 && DEFS[e.k].w) e.tg = o.i; px += dx * f; py += (e.y - o.y) * f; pz += (e.z - o.z) * f; } }
    if (px || py || pz) { const x = e.x, y = e.y, z = e.z; e.x += px; e.y += py; e.z += pz; norm(e); if (!passable(T, T.cell(e), W)) { e.x = x; e.y = y; e.z = z; } }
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
  for (const b of S.bodies) {
    if (b.cool > 0) b.cool -= dt; const m = b.smash; if (!m || b.dead) continue; const t = S.bodies[m.t]; if (t.dead) { b.smash = null; continue; }
    if (S.t % 5 === 0 && thrusters(S, m.s, b.i) < b.need) { b.smash = null; note(S, { k: 'stray', b: b.i, to: m.t }); continue; }
    if ((m.left -= dt) > 0) continue; if (m.o) { b.orbit = m.t; b.dist = m.d; b.smash = null; note(S, { k: 'inorbit', b: b.i, to: m.t }); continue; }
    // A rock much smaller than the world it hits does not break it: it leaves a hole where a country was.
    shatter(S, b.i, 'smash'); if (b.R >= t.R * 0.34) { shatter(S, t.i, 'smash'); continue; } const r = b.R * CRATER; (t.scars ||= []).push([m.x, m.y, m.z, r / t.R]); note(S, { k: 'crater', b: t.i, x: m.x, y: m.y, z: m.z, r });
    for (const e of S.ents) if (e.b === t.i && !e.tr && e.hp > 0) { const d = chord(e, m) * t.R; if (d < r) e.hp = 0; else if (d < r * 1.8) hurt(S, e, 1500, m.s); }
  }
  for (const e of S.ents) if (e.dr > 0 && e.hp > 0 && !S.bodies[e.b].dead && (e.dr -= dt) <= 0) shatter(S, e.b, 'drill');
}
function shatter(S, i, how) { const b = S.bodies[i]; if (b.dead) return; b.dead = true; b.smash = null; note(S, { k: 'shatter', b: i, how }); for (const e of S.ents) if (e.b === i && !e.tr && e.hp > 0) { e.hp = 0; side(S, e.s).lost++; } for (const o of S.bodies) if (o.smash?.t === i) o.smash = null; }
function sight(S) {
  // Each team sees what is within sight of any of its own; radars feel further. Submarines only show up close.
  const teams = [...new Set(S.sides.filter(s => !s.wild && s.alive).map(s => s.team))], eyes = new Map(); for (const e of S.ents) { if (e.hp <= 0) continue; e.vis = 0; if (e.tr || e.pg < 1) continue; const s = side(S, e.s); if (s.wild) continue; const D = DEFS[e.k], k = s.team * 100 + e.b; let l = eyes.get(k); if (!l) eyes.set(k, l = []); l.push([e, eyesight(S, e, Math.max(D.vis || 6, D.radar && !(D.up && s.dark) ? D.radar : 0)), D.vis || 6]); }
  for (const tm of teams) for (const b of S.bodies) { const l = eyes.get(tm * 100 + b.i); if (!l) continue; const bit = 1 << tm; for (const o of onB[b.i] || S.ents) { if (o.b !== b.i || o.hp <= 0) continue; if (side(S, o.s).team === tm) { o.vis |= bit; continue; } const cap = isB(o.k) ? (BUILDS[o.k].mine ? 4 : 1e9) : UNITS[o.k].layer === 'sub' ? 9 : 1e9; for (const [e, r] of l) if (chord(e, o) * b.R < Math.min(r, cap)) { o.vis |= bit; break; } } }
}
function crystals(S) {
  // Each nest keeps a few by its side and, more and more as time goes by, sends them at the nearest thing built.
  const mins = (S.t - S.t0) * TICK / 60, wild = S.ents.filter(e => e.s === CRYSTAL && e.hp > 0); for (const n of wild) { if (n.k !== 'nido' || (S.t + n.i * 50) % 300) continue; const own = wild.filter(e => e.b === n.b && !isB(e.k) && chord(e, n) * R(S, n) < 12); if (own.length < 4 + Math.min(8, Math.floor(mins * 0.5 * S.wild)) && wild.length < 160) { const k = mins > 8 && rnd(S) < 0.25 ? 'quebrador' : 'roedor', T = terrain(S.bodies[n.b]); add(S, CRYSTAL, k, n.b, nearestPass(T, offset(n, rnd(S) * 4 - 2, rnd(S) * 4 - 2, R(S, n)), 'land')); }
    if (mins > 4 && rnd(S) < 0.12 * S.wild) { let t = null, bd = 1e9; for (const o of S.ents) { if (o.b !== n.b || o.s === CRYSTAL || o.hp <= 0 || !isB(o.k)) continue; const d = chord(o, n); if (d < bd) { bd = d; t = o; } } if (t && bd * R(S, n) < 60) for (const e of own) if (!e.q.length) e.q.push({ o: 'am', b: n.b, x: t.x, y: t.y, z: t.z }); } }
}
// A side without its Capitana is out, and everything of it goes with her.
function fall(S, s) { if (!s.alive) return; s.alive = false; s.out = S.t; for (const e of S.ents) if (e.s === s.i && e.hp > 0) e.hp = 0; note(S, { k: 'out', s: s.i }); }
function bury(S) {
  const caps = new Set(), all = S.opt.win === 'todo'; for (const s of S.sides) s.n = 0; let dead = false; for (const e of S.ents) { if (e.hp <= 0) { dead = true; continue; } if (e.k === 'capitana' || (all && (isB(e.k) ? !BUILDS[e.k].mine && !BUILDS[e.k].wall : UNITS[e.k].br))) caps.add(e.s); else if (all && e.in) caps.add(e.s); else if (e.in) { for (const [k] of e.in) if (k === 'capitana') caps.add(e.s); } if (!isB(e.k)) side(S, e.s).n++; }
  for (const e of S.ents) if (e.k === 'capitana' && e.hp <= 0 && !e.gone && S.opt.bounty && e.by !== undefined && e.by !== CRYSTAL && enemies(S, e.by, e.s)) { side(S, e.by).prize = (side(S, e.by).prize || 0) + 1; note(S, { k: 'prize', s: e.by }); }
  for (const s of S.sides) if (!s.wild && s.alive && !caps.has(s.i)) { fall(S, s); if (S.opt.win === 'subita') for (const o of S.sides) if (!o.wild && o.team === s.team) fall(S, o); }
  if (dead || S.ents.some(e => e.hp <= 0)) { for (const e of S.ents) if (e.hp <= 0 && !e.gone) { note(S, { k: 'die', i: e.i, t: e.k, s: e.s, b: e.b, x: e.x, y: e.y, z: e.z, tr: e.tr ? 1 : 0 }); const D = DEFS[e.k], B = D.blast, body = S.bodies[e.b], left = D.cost * (e.scrap ? 0.6 : WRECK) * (e.pg < 1 ? e.pg : 1); if (!e.tr && !body.dead && !KINDS[body.kind].gas && !D.boom && !D.mine && !D.wild && left >= 14 && e.k !== 'capitana') S.wrecks.push({ i: S.next++, b: e.b, x: e.x, y: e.y, z: e.z, fx: e.fx, fy: e.fy, fz: e.fz, m: left, k: e.k, t: S.t, s: e.s }); if (B && !(e.pg < 1) && !S.bodies[e.b].dead) S.trans.push({ k: 'shell', s: isB(e.k) && !D.mine ? CRYSTAL : e.s, b: e.b, x: e.x, y: e.y, z: e.z, t: 0.2, dmg: B[0], r: B[1], hit: 'gn' }); } S.ents = S.ents.filter(e => e.hp > 0); }
  const left = [...new Set(S.sides.filter(s => !s.wild && s.alive).map(s => s.team))]; if (left.length <= 1 && S.sides.length > 2 && !S.over) { S.over = { team: left.length ? left[0] : -1, t: S.t }; note(S, { k: 'over', team: S.over.team }); }
}

// ---------------- Bots ----------------
// A bot plays with the same orders as a person. It thinks every so often (LEVELS.think): put idle builders to work, keep the factories
// busy, and send the army when it is big enough. If the enemy is on another world it goes for them with a catapult, and the hard ones use the
// heavy things: supernovas, umbrellas and moons.
const RAMP = ['obrero', 'soldado', 'soldado', 'obrero', 'soldado', 'enjambre', 'soldado', 'obrero', 'soldado', 'soldado'];
export function think(S, s) {
  const A = s.ai ||= { n: 0, wave: 0, i: 0 }, L = LEVELS[s.bot], mine = S.ents.filter(e => e.s === s.i && e.hp > 0), of = k => mine.filter(e => e.k === k), done = k => mine.filter(e => e.k === k && !(e.pg < 1)); A.n++;
  const cap = of('capitana')[0] || mine.find(e => isB(e.k) && !(e.pg < 1)); if (!cap || cap.tr) return; const body = S.bodies[cap.b], T = terrain(body), foes = S.sides.filter(o => !o.wild && o.alive && o.team !== s.team);
  const going = k => mine.reduce((n, e) => n + (e.k === k ? 1 : 0) + e.q.filter(o => o.o === 'bd' && o.k === k && !o.t).length, 0), has = k => done(k).length;
  // The sea next to home, if there is one worth a fleet, and whether everybody else is across it.
  if (A.sea === undefined) { A.sea = 0; const g = T.reg?.[2], hm = s.home || cap; if (g && (T.seaPart || 0) > 0.15) { const size = new Map(); for (let c = 0; c < T.n; c++) if (g[c] >= 0) size.set(g[c], (size.get(g[c]) || 0) + 1); let bd = 34 / body.R; for (let c = 0; c < T.n; c++) { if (g[c] < 0 || size.get(g[c]) < Math.max(300, T.n * 0.1)) continue; const d = chord(T.at(c), hm); if (d >= bd) continue; let ok = true; for (let k = 0; k < NB && ok; k++) { const t = T.nb[c * NB + k]; if (t >= 0 && g[t] < 0) ok = false; } if (ok) { bd = d; A.sea = T.at(c); } } } }
  const across = o => o.home && o.home.b === cap.b && T.land && T.land[T.cell(o.home)] !== T.land[T.cell(s.home || cap)], cut = foes.length > 0 && foes.every(across), sea = A.sea && !body.dead ? A.sea : null;
  const spotFree = (at, b, how = 'land') => { const TT = terrain(S.bodies[b]); let best = null, bd = 1e9; for (const p of TT.spots) { if (how === 'sea' ? TT.pass[TT.cell(p)] !== 2 || TT.reg[2][TT.cell(p)] !== TT.reg[2][TT.cell(at)] : TT.pass[TT.cell(p)] !== 1 || (how === 'land' && TT.land[TT.cell(p)] !== TT.land[TT.cell(at)])) continue; const d = chord(p, at); if (d >= bd) continue; if (S.ents.some(e => e.b === b && e.hp > 0 && isB(e.k) && chord(e, p) * S.bodies[b].R < 1.6)) continue; if (mine.some(e => e.q.some(o => o.o === 'bd' && o.b === b && chord(o, p) * S.bodies[b].R < 1))) continue; if (S.ents.some(e => e.b === b && e.hp > 0 && enemies(S, s.i, e.s) && DEFS[e.k].w && seen(S, s.team, e) && chord(e, p) * S.bodies[b].R < 9)) continue; if (placeProblem(S, s.i, 'extractor', b, p)) continue; bd = d; best = p; } return best; };
  const site = (k, at, b, r0 = 4) => { for (let n = 0; n < 26; n++) { const r = r0 + n * 0.6, p = offset(at, (rnd(S) * 2 - 1) * r, (rnd(S) * 2 - 1) * r, S.bodies[b].R); if (!placeProblem(S, s.i, k, b, p)) return p; } return null; };
  const put = (e, k, p) => { if (!p) return false; order(S, s.i, { k: 'bd', u: [e.i], b: k, p: { b: e.b, x: p.x, y: p.y, z: p.z } }); return true; };
  const eRich = s.ei > s.eo * 1.15 + 40, mRich = s.m > 400, inc = s.mi, home = s.home || cap;
  const airFoe = S.ents.some(o => o.hp > 0 && enemies(S, s.i, o.s) && !isB(o.k) && UNITS[o.k].layer === 'air' && seen(S, s.team, o));
  // Everybody else lives on another world: until there is a way across, a big army is only in the way.
  const apart = foes.length > 0 && foes.every(o => o.home && o.home.b !== cap.b && !S.bodies[o.home.b].dead) && !S.ents.some(q => q.b === cap.b && q.hp > 0 && foes.some(o => o.i === q.s)), stuck = apart && !has('catapulta');
  // The Capitana does not wander: she stays by her base, and hurt or against several she goes back to it (or away, if the trouble is at home).
  if (cap.k === 'capitana' && s.bot > 0) {
    const bad = S.ents.filter(o => o.b === cap.b && o.hp > 0 && !isB(o.k) && DEFS[o.k].w && enemies(S, s.i, o.s) && seen(S, s.team, o) && chord(o, cap) * body.R < 15), h = home === cap ? cap : home, d = chord(cap, h) * body.R, boss = bad.find(o => o.k === 'capitana'), f = boss || bad[0], weak = cap.hp < DEFS.capitana.hp * (0.35 + s.bot * 0.1);
    if (f && (weak || boss || bad.length > 5)) { if (d > 7) { order(S, s.i, { k: 'mv', u: [cap.i], p: { b: cap.b, x: h.x, y: h.y, z: h.z } }); cap.run = S.t + 60; } else if (weak && !(cap.run > S.t)) { const q = nearestPass(T, norm({ x: cap.x + (cap.x - f.x) * 1.6, y: cap.y + (cap.y - f.y) * 1.6, z: cap.z + (cap.z - f.z) * 1.6 }), 'land'); order(S, s.i, { k: 'mv', u: [cap.i], p: { b: cap.b, ...q } }); cap.run = S.t + 40; } }
  }
  // --- Builders
  const idle = mine.filter(e => UNITS[e.k]?.br && !e.tr && !e.q.length && !(e.bj && byId(S, e.bj)?.pg < 1));
  for (const e of idle) {
    const can = canBuild(e.k), local = mine.filter(q => q.b === e.b), adv = can.includes('fusion'); let k = null, p = null;
    const try1 = (kk, at = home.b === e.b ? home : e, r0 = 4) => { if (k || !can.includes(kk)) return; const q = BUILDS[kk].on === 'spot' ? null : site(kk, at, e.b, r0); if (q) { k = kk; p = q; } };
    if (UNITS[e.k].layer === 'sea') { const q = spotFree(e, e.b, 'sea'), yard = local.find(o => o.k.startsWith('astillero') && o.pq?.length && !(o.pg < 1)); if (q && chord(q, e) * S.bodies[e.b].R < 70) put(e, 'extractor', q); else if (sea && inc > 90 && going('astillero2') < 1 && has('astillero')) put(e, 'astillero2', site('astillero2', sea, e.b, 3)); else if (yard) order(S, s.i, { k: 'as', u: [e.i], t: yard.i }); continue; }
    if (e.k === 'capitana') { const near = S.ents.some(o => o.b === e.b && o.hp > 0 && enemies(S, s.i, o.s) && !isB(o.k) && chord(o, e) * body.R < 12); if (near && of('pulso').length < 3) try1('pulso', e, 2); }
    // Something big half built comes first: a crowd raises it, one alone would take all day.
    const big = mine.find(q => q.b === e.b && q.pg < 1 && BUILDS[q.k]?.cost >= 900 && mine.filter(m => m.bj === q.i || m.q[0]?.t === q.i).length < Math.min(8, 2 + BUILDS[q.k].cost / 900)); if (big && e.k !== 'capitana') { order(S, s.i, { k: 'as', u: [e.i], t: big.i }); continue; }
    if (adv && apart && e.b === cap.b && going('catapulta') < 1) try1('catapulta', home, 6);
    if (adv && !k) { const old = local.find(q => q.k === 'extractor' && !(q.pg < 1) && !mine.some(m => m.q.some(o => o.k === 'extractor2' && chord(o, q) * S.bodies[e.b].R < 1)) && !placeProblem(S, s.i, 'extractor2', e.b, q)); if (!eRich && going('fusion') < 1 + Math.floor(inc / 160)) try1('fusion'); if (!k && old) { k = 'extractor2'; p = old; } }
    if (!k && going('generador') < 1) try1('generador'); if (!k && !of('taller').length && going('taller') < 1) try1('taller');
    if (!k && sea && of('taller').length && inc > (cut ? 24 : 55) && going('astillero') < (cut && inc > 110 ? 2 : 1)) try1('astillero', sea, 2); if (!k && cut && inc > 40 && going('aerodromo') < 1) try1('aerodromo');
    if (!k && !eRich && s.ei < 2600 && going('generador') < 3 + inc / 7) try1('generador');
    if (!k && can.includes('extractor')) { const q = spotFree(e, e.b, UNITS[e.k].layer === 'air' ? 'any' : 'land'); if (q && (chord(q, e) * S.bodies[e.b].R < (e.k === 'capitana' ? 22 : UNITS[e.k].layer === 'air' ? 90 : 60)) && (e.k !== 'capitana' || !s.bot || chord(q, home) * S.bodies[e.b].R < 20)) { k = 'extractor'; p = q; } }
    const away = foes.every(o => o.home && (o.home.b !== e.b || S.bodies[o.home.b].dead) && !S.ents.some(q => q.s === o.i && q.b === e.b && q.hp > 0)); if (!k && adv && away && going('catapulta') < 1 + (inc > 300 ? 1 : 0)) try1('catapulta', home, 6);
    const T2ok = inc > (away ? 60 : 95), n2 = going('taller2') + going('blindados2') + going('aerodromo2');
    if (!k && inc > 45 && going('blindados') < 1) try1('blindados'); if (!k && going('radar') < 1 && inc > 40) try1('radar', home, 6);
    if (!k && inc > 45 && going('pulso') < 2 + s.bot * 2) try1('pulso', home, 9); if (!k && inc > 60 && going('espino') < 1 + s.bot) try1('espino', home, 6);
    if (!k && cut && adv && T2ok && going('astillero2') < 1 && has('astillero')) try1('astillero2', sea || home, 3);
    if (!k && T2ok && (s.bot > 0 || S.t - S.t0 > 7200) && going('taller2') < 1) try1('taller2');
    if (!k && inc > 75 && going('aerodromo') < 1) try1('aerodromo'); if (!k && inc > 90 && mRich && going('taller') + going('blindados') < 3 + s.bot) try1(going('taller') > going('blindados') ? 'blindados' : 'taller');
    if (!k && inc > 170 && s.bot > 0 && n2 < 2 && has('taller2')) try1('blindados2'); if (!k && s.bot > 1 && inc > 240 && n2 < 3 && has('blindados2')) try1('aerodromo2');
    if (!k && s.bot > 1 && inc > 190 && has('taller2') && going('cosmodromo') < 1) try1('cosmodromo'); if (!k && inc > 110 && s.bot > 0 && going('bateria') < s.bot) try1('bateria', home, 8);
    if (!k && s.bot > 1 && inc > 260 && going('paraguas') < 1) try1('paraguas'); if (!k && s.bot > 1 && inc > 330 && going('silo') < 1 + Math.floor(inc / (s.bot > 2 ? 380 : 550))) try1('silo'); if (!k && s.bot > 0 && inc > 200 && going('aguja') < 1) try1('aguja'); if (!k && adv && inc > 200 && going('laser') < 2 + s.bot) try1('laser', home, 9); if (!k && adv && inc > 260 && airFoe && going('metralla') < s.bot) try1('metralla', home, 6);
    if (!k && adv && s.bot > 0 && inc > 420 && going('forja') < (inc > 1000 ? 2 : 1)) try1('forja', home, 7);
    if (!k && S.opt.tech && inc > 80 && going('laboratorio') < (inc > 260 ? 2 : 1)) try1('laboratorio', home, 6);
    if (!k && S.bodies[e.b].need && mine.filter(q => q.k === 'propulsor' && q.b === e.b).length < S.bodies[e.b].need && s.bot > 1) try1('propulsor', e, 5); if (!k && !eRich) try1('generador');
    if (k) put(e, k, p); else { const f = mine.find(q => q.b === e.b && q.pq?.length && !(q.pg < 1) && q.k !== 'taller') || mine.find(q => q.b === e.b && q.pq?.length && !(q.pg < 1)); if (f) order(S, s.i, { k: 'as', u: [e.i], t: f.i }); }
  }
  // --- Factories
  const units = mine.filter(e => !isB(e.k)), workers = units.filter(e => UNITS[e.k].br && e.k !== 'capitana').length, wantW = Math.min(3 + Math.floor(inc / 22) + s.bot, 14), footmen = cut ? units.filter(e => UNITS[e.k].w && UNITS[e.k].layer === 'land' && e.k !== 'capitana').length : 0, room = units.length < (stuck ? 60 : S.opt.cap - 14);
  if (units.length < S.opt.cap - 5) for (const f of mine) { if (!f.pq || f.pg < 1 || f.pq.length >= 2) continue; const r = rnd(S); let u = null;
    if (f.k === 'taller') { u = workers < wantW ? 'obrero' : RAMP[A.i++ % RAMP.length]; if (u === 'obrero' && workers >= wantW) u = 'soldado'; if (cut && u !== 'obrero' && footmen > 14) u = null; } else if (f.k === 'blindados') u = cut && footmen > 14 ? null : workers < wantW && r < 0.3 ? 'zapa' : airFoe && r < 0.35 ? 'erizo' : r < 0.8 ? 'rodador' : 'ascua';
    else if (f.k === 'astillero') u = units.filter(e => e.k === 'barcaza').length < 1 + (cut ? 1 : 0) ? 'barcaza' : !cut && units.filter(e => UNITS[e.k].layer === 'sea').length > 12 ? null : r < 0.3 ? 'pirana' : r < 0.85 ? 'delfin' : 'anguila'; else if (f.k === 'astillero2') u = !cut && units.filter(e => UNITS[e.k].layer === 'sea').length > 18 ? null : inc > 450 && has('forja') && !of('leviatan').length ? 'leviatan' : units.filter(e => e.k === 'remolcador').length < 1 ? 'remolcador' : r < 0.6 ? 'narval' : 'mantarraya';
    else if (f.k === 'forja') u = units.filter(e => UNITS[e.k].tier === 3).length < 2 + Math.floor(inc / 450) ? (cut ? 'tormenta' : r < 0.4 ? 'titan' : r < 0.75 ? 'behemot' : 'tormenta') : null;
    else if (f.k === 'taller2') u = units.filter(e => e.k === 'mecanico').length < 2 + s.bot ? 'mecanico' : cut && footmen > 20 ? null : r < 0.55 ? 'bastion' : 'tirador'; else if (f.k === 'blindados2') u = units.filter(e => e.k === 'topadora').length < 1 + s.bot ? 'topadora' : cut && footmen > 20 ? null : r < 0.7 ? 'coloso' : 'trueno';
    else if (f.k === 'aerodromo') u = cut && units.filter(e => e.k === 'colibri').length < 2 + s.bot ? 'colibri' : units.filter(e => e.k === 'halcon').length < (airFoe ? 9 : 3) ? 'halcon' : units.filter(e => e.k === 'moscardon').length < (6 + s.bot * 3) * (cut ? 2 : 1) ? 'moscardon' : null; else if (f.k === 'aerodromo2') u = airFoe && r < 0.35 ? 'gavilan' : r < 0.6 ? 'condor' : 'albatros'; else if (f.k === 'cosmodromo') u = units.filter(e => e.k === 'avispa').length < 2 ? 'avispa' : units.filter(e => e.k === 'arquitecta').length < 1 + (inc > 260 ? 1 : 0) + (inc > 600 ? 1 : 0) && S.bodies.some(b => b.need > 0 && !b.start && !b.dead) ? 'arquitecta' : units.filter(e => e.k === 'sonda').length < 1 ? 'sonda' : units.filter(e => e.k === 'espejo').length < s.bot ? 'espejo' : null;
    if (u && !room && !UNITS[u].br) continue; if (u && UNITS[u].at === f.k) order(S, s.i, { k: 'pr', f: f.i, t: u, n: 1 }); }
  for (const f of mine) if (f.rq && !(f.pg < 1) && !f.rq.length && inc > 70) { const l = ['mina', 'tierra', 'energia', 'def', 'obras', 'aire', 'motores', 'orbita', 'cap', 'optica'].filter(t => !techProblem(S, s.i, t)); if (l.length) { let b = l[0], bn = 9; for (const t of l) { const n = techLevel(S, s.i, t); if (n < bn) { bn = n; b = t; } } order(S, s.i, { k: 'rs', f: f.i, t: b }); } }
  // --- The orbital builder takes the first free moon.
  for (const e of units) if (e.k === 'arquitecta' && !e.tr && KINDS[S.bodies[e.b].kind].gas !== true) { const ok = b => b.need > 0 && !b.start && !b.dead && !b.smash, m = S.bodies.find(b => ok(b) && b.orbit === home.b) || S.bodies.find(ok); if (m && e.b !== m.i && s.bot > 1 && !e.q.some(o => o.b === m.i)) { const t = terrain(m); order(S, s.i, { k: 'mv', u: [e.i], p: { b: m.i, ...t.at(t.land.indexOf(t.main)) } }); } }
  // --- Heavy weapons
  // march: a target for the army. While somebody can be reached on foot, nothing on another world counts: sent there without a way across, it stood still for ever.
  // After 25 minutes everybody knows where everybody lives: straight to the nearest base, instead of pecking at extractors.
  const hood = foes.filter(o => o.home && o.home.b === cap.b && !body.dead).sort((a, b) => chord(a.home, cap) - chord(b.home, cap) || a.i - b.i), late = S.t - S.t0 > 15000;
  const target = (march = false) => { if (late && hood.length) { const c = S.ents.find(o => o.k === 'capitana' && o.s === hood[0].i && o.hp > 0 && !o.tr && seen(S, s.team, o)); if (!c || c.b === cap.b) { const h = c || hood[0].home; return { b: cap.b, x: h.x, y: h.y, z: h.z }; } } let best = null, bv = -1; for (const o of S.ents) { if (o.hp <= 0 || !foes.some(f => f.i === o.s) || o.tr || (march && hood.length && o.b !== cap.b)) continue; const known = seen(S, s.team, o), v = (o.k === 'capitana' ? 6 : isB(o.k) ? BUILDS[o.k].cost / 900 : 0) * (known ? 1 : 0); if (v > bv) { bv = v; best = o; } } if (best && bv > 0) return best; const h = (march && hood.length ? hood[0] : foes[0])?.home; return h && !S.bodies[h.b].dead ? { b: h.b, x: h.x, y: h.y, z: h.z } : null; };
  if (s.bot > 1) { const silos = done('silo'), full = silos.filter(f => f.am > 0); if (full.length >= Math.min(3, silos.length)) for (const f of full) { const t = target(); if (t && !(t.b === cap.b && chord(t, cap) * body.R < NOVA.r * 1.6)) order(S, s.i, { k: 'nk', f: f.i, p: { b: t.b, x: t.x, y: t.y, z: t.z } }); } for (const m of S.bodies) if (m.need && !m.dead && !m.smash && thrusters(S, s.i, m.i) >= m.need) { const t = target(); if (t && t.b !== cap.b && t.b !== m.i) order(S, s.i, { k: 'sm', m: m.i, t: t.b, p: t }); } }
  // --- The army: gathers at home, goes together, and comes back if somebody is hitting the base.
  const army = units.filter(e => UNITS[e.k].w && e.k !== 'capitana' && UNITS[e.k].layer !== 'orb' && !e.tr && e.k !== 'halcon'), raid = S.ents.find(o => o.b === cap.b && o.hp > 0 && enemies(S, s.i, o.s) && !isB(o.k) && seen(S, s.team, o) && mine.some(m => isB(m.k) && m.b === o.b && chord(m, o) * body.R < 12)), free = army.filter(e => !e.q.length), able = cut ? free.filter(e => UNITS[e.k].layer !== 'land') : free;
  if (raid) { const def = free.filter(e => e.b === raid.b && canHit(e.k, raid.k)); if (def.length) order(S, s.i, { k: 'am', u: def.map(e => e.i), p: { b: raid.b, x: raid.x, y: raid.y, z: raid.z } }); if (!cut || def.length) return; }
  const size = L.army * (cut ? 0.4 : 1) * (0.55 + Math.min(2, A.wave * 0.2)); if (able.length >= Math.min(size, S.opt.cap * 0.6)) { const t = target(true); if (!t || (t.b !== cap.b && stuck)) return; A.wave++; const wing = able.filter(e => UNITS[e.k].layer !== 'air' || t.b === e.b); order(S, s.i, { k: 'am', u: wing.map(e => e.i), p: { b: t.b, x: t.x, y: t.y, z: t.z } }); }
}

// ---------------- Keeping everybody together ----------------
// A number that says whether two games are the same (every few seconds the host sends its own).
export function check(S) { let h = S.t | 0; const f = v => { h = (Math.imul(h ^ Math.floor(v * 1e6), 16777619) + 1) | 0; }; f(S.rng); for (const s of S.sides) { f(s.m); f(s.e); } for (const e of S.ents) { f(e.i); f(e.x); f(e.y); f(e.z); f(e.hp); } return h >>> 0; }
export const pack = S => JSON.stringify({ ...S, ev: undefined });
export const unpack = t => JSON.parse(t);
