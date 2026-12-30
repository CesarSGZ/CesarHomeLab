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
// How many orders one unit or one factory keeps waiting: more than anybody asks for, and whoever gets there is told.
export const QUEUE = 400;
export const TICK = 0.1, FRAME_TICKS = 2, MAX_SIDES = 8, UNIT_CAP = 200, CRYSTAL = 31;

// ---------------- Pieces ----------------
// layer: land, sea, sub, air, orb. hit: what a weapon reaches (g land and buildings, n ships, s submarines, a air, o orbit). dmg per shot, cd
// seconds between shots, rng in tiles, spl radius of splash. cost in mineral; the energy goes with it (drain; ep when it is not the usual). br: how much it builds per second.
const w = (dmg, cd, rng, hit = 'gn', spl = 0, fx = 'ray') => ({ dmg, cd, rng, hit, spl, fx });
// amph: also walks through the sea. plane: never stops in the air, it flies past and comes round. turn: how fast it turns (radians a second, about).
// tier: 1 from the start, 2 needs an advanced factory, 3 the titans.
export const UNITS = Object.freeze({
  capitana: { name: 'Comandante', layer: 'land', amph: true, cost: 5000, hp: 13000, regen: 14, spd: 3.9, turn: 6.2, vis: 16, br: 24, ep: 6, builds: 'cmd', blast: [2600, 7], w: [w(90, 0.6, 9, 'gna', 0, 'plasma')], big: 1.7, text: 'Tu mando. Construye, pelea, repara y cruza el agua andando. Si cae, tu bando cae con él. Su coraza frena los disparos muy grandes, salvo los de un titán. Su descarga (B) revienta lo que haga falta a cambio de energía.' },
  // Robots: fast and cheap.
  obrero: { name: 'Robot constructor', layer: 'land', at: 'taller', cost: 140, hp: 140, spd: 5.6, vis: 9, br: 8, builds: 'base', text: 'Construye y repara lo básico. Barato y rápido de hacer.' },
  soldado: { name: 'Soldado', layer: 'land', at: 'taller', cost: 60, hp: 150, spd: 6, vis: 11, w: [w(12, 0.5, 6.5, 'gn', 0, 'ray')], text: 'El más barato: en grupo tapa huecos y se come a francotiradores y artillería. El lanzallamas lo funde.' },
  enjambre: { name: 'Robot rápido', layer: 'land', at: 'taller', cost: 90, hp: 100, spd: 8.6, vis: 14, w: [w(7, 0.25, 4.5, 'gna', 0, 'ray')], text: 'El más rápido con armas: asalta extractores y también tira a lo que vuela.' },
  chispa: { name: 'Araña explosiva', layer: 'land', at: 'taller', cost: 70, hp: 90, spd: 9.2, vis: 9, boom: 1.6, blast: [420, 2.4], text: 'Corre hacia el enemigo y estalla. Si le señalas un objetivo, no revienta hasta llegar a él: muchas juntas tumban a un Comandante.' },
  bastion: { name: 'Robot pesado', layer: 'land', at: 'taller2', tier: 2, cost: 650, hp: 2600, spd: 3.8, turn: 5, vis: 10, w: [w(190, 1, 3.5, 'gn', 1.2, 'boom')], big: 1.25, text: 'Va delante y aguanta. Barre a todo lo barato, pero solo pega de cerca: de lejos lo cazan los francotiradores.' },
  tirador: { name: 'Francotirador', layer: 'land', at: 'taller2', tier: 2, cost: 390, hp: 350, spd: 5, vis: 17, w: [w(650, 2.6, 16, 'gn', 0, 'rail')], text: 'Un disparo enorme desde muy lejos cada pocos segundos: caza robots pesados y tumba torretas. Le ganan los tanques pesados, los aviones y cualquier grupo que le llegue cerca.' },
  mecanico: { name: 'Robot constructor avanzado', layer: 'land', at: 'taller2', tier: 2, cost: 420, hp: 380, spd: 5.4, vis: 10, heal: 28, br: 22, builds: 'adv', text: 'Construye todo lo avanzado y cura a los que luchan a su lado.' },
  // Armour: slower, tougher.
  batidor: { name: 'Explorador', layer: 'land', at: 'blindados', cost: 45, hp: 90, spd: 9.9, vis: 19, text: 'Rapidísimo y sin armas: para ver lo que hace el rival.' },
  zapa: { name: 'Constructor blindado', layer: 'land', at: 'blindados', cost: 180, hp: 300, spd: 4.4, turn: 4.4, vis: 9, br: 11, ep: 7, builds: 'base', text: 'Construye lo básico más deprisa que el robot y aguanta más, pero va más lento.' },
  rodador: { name: 'Tanque', layer: 'land', at: 'blindados', cost: 130, hp: 460, spd: 4.5, turn: 4, vis: 10, w: [w(38, 1, 7.5, 'gn', 0, 'shell')], text: 'El que vale para todo al principio: aguanta, llega más lejos que el soldado y para a los lanzallamas.' },
  erizo: { name: 'Antiaéreo', layer: 'land', at: 'blindados', cost: 110, hp: 260, spd: 4.8, turn: 4.4, vis: 14, w: [w(40, 0.9, 11, 'a', 1, 'missile')], text: 'Vehículo que solo dispara a lo que vuela. Llévalo con tu ejército.' },
  ascua: { name: 'Tanque lanzallamas', layer: 'land', at: 'blindados', cost: 160, hp: 420, spd: 5, turn: 4.4, vis: 8, w: [w(15, 0.2, 2.6, 'gn', 1, 'flame')], text: 'Quema a todos los que tiene pegados: el terror de los soldados. Los tanques lo paran antes de que llegue.' },
  topadora: { name: 'Constructor blindado avanzado', layer: 'land', at: 'blindados2', tier: 2, cost: 520, hp: 900, spd: 3.8, turn: 3.5, vis: 9, br: 30, builds: 'adv', big: 1.2, text: 'Construye todo lo avanzado: nadie levanta las obras más deprisa.' },
  coloso: { name: 'Tanque pesado', layer: 'land', at: 'blindados2', tier: 2, cost: 800, hp: 3300, spd: 3.3, turn: 2.8, vis: 11, w: [w(360, 1.6, 8.5, 'gn', 0.8, 'shell')], big: 1.4, text: 'Un cañón enorme y mucha coraza: gana de frente a casi todo. Es lento y caro, y no toca a los aviones.' },
  coronel: { name: 'Subcomandante', layer: 'land', at: 'taller2', tier: 2, cost: 1700, hp: 5600, spd: 3.9, turn: 5, vis: 13, regen: 8, br: 16, ep: 6, builds: 'base', w: [w(230, 0.9, 8, 'gn', 0.8, 'plasma')], big: 1.5, text: 'Segundo al mando: pelea como un tanque pesado y levanta lo básico en el frente.' },
  trueno: { name: 'Artillería móvil', layer: 'land', at: 'blindados2', tier: 2, cost: 820, hp: 480, spd: 3, turn: 2.5, vis: 9, w: [w(420, 5, 24, 'gn', 2.2, 'arc')], big: 1.2, text: 'La que rompe defensas: llega más lejos que cualquier torreta. Llévala detrás de los demás; si la alcanzan, cae sola.' },
  // Air.
  colibri: { name: 'Avión constructor', layer: 'air', at: 'aerodromo', cost: 150, hp: 90, spd: 8.9, turn: 4.8, vis: 16, br: 6, ep: 11, builds: 'base', text: 'Construye lo básico y llega a cualquier isla.' },
  halcon: { name: 'Caza', layer: 'air', at: 'aerodromo', cost: 130, hp: 170, spd: 12.3, turn: 3.1, plane: true, vis: 14, w: [w(30, 0.7, 6, 'a', 0, 'missile')], text: 'Avión que solo dispara a lo que vuela.' },
  moscardon: { name: 'Bombardero', layer: 'air', at: 'aerodromo', cost: 190, hp: 260, spd: 9.5, turn: 2.3, plane: true, vis: 12, w: [w(140, 3.4, 2.5, 'gn', 2, 'bomb')], text: 'Bombardero ligero: suelta y da la vuelta para otra pasada.' },
  pelicano: { name: 'Avión de transporte', layer: 'air', at: 'aerodromo', cost: 220, hp: 520, spd: 8.2, turn: 3.6, vis: 11, hold: 6, big: 1.3, text: 'Lleva hasta seis unidades de tierra por encima del mar.' },
  ibis: { name: 'Avión constructor avanzado', layer: 'air', at: 'aerodromo2', tier: 2, cost: 560, hp: 260, spd: 7.6, turn: 4.2, vis: 14, br: 18, ep: 7, builds: 'adv', big: 1.2, text: 'Construye todo lo avanzado y llega a cualquier isla.' },
  gavilan: { name: 'Caza avanzado', layer: 'air', at: 'aerodromo2', tier: 2, cost: 420, hp: 520, spd: 13.7, turn: 3.6, plane: true, vis: 18, w: [w(120, 0.6, 7.5, 'a', 0, 'missile')], big: 1.15, text: 'Limpia el cielo.' },
  condor: { name: 'Avión de ataque', layer: 'air', at: 'aerodromo2', tier: 2, cost: 820, hp: 1500, spd: 6.6, turn: 3.1, vis: 13, w: [w(44, 0.3, 6, 'gn', 0, 'plasma')], big: 1.4, text: 'Se queda encima de lo que ataca y no para de disparar.' },
  albatros: { name: 'Bombardero pesado', layer: 'air', at: 'aerodromo2', tier: 2, cost: 1150, hp: 1100, spd: 8.4, turn: 1.6, plane: true, vis: 14, w: [w(700, 6, 3, 'gn', 3.4, 'bomb')], big: 1.5, text: 'Una bomba enorme por pasada. Recarga en 6 segundos.' },
  // Sea.
  barcaza: { name: 'Barco constructor', layer: 'sea', at: 'astillero', cost: 200, hp: 450, spd: 5.2, turn: 2.5, vis: 10, br: 11, builds: 'naval', text: 'Construye en el agua y en la costa.' },
  pirana: { name: 'Lancha rápida', layer: 'sea', at: 'astillero', cost: 120, hp: 260, spd: 9.2, turn: 4.2, vis: 14, w: [w(15, 0.4, 7, 'gn', 0, 'ray')], text: 'Para explorar y molestar.' },
  delfin: { name: 'Fragata', layer: 'sea', at: 'astillero', cost: 280, hp: 1000, spd: 6, turn: 2.4, vis: 13, w: [w(40, 0.8, 9, 'gn', 0, 'shell'), w(24, 0.5, 11, 'a', 0.9, 'missile'), w(70, 1.6, 8, 's', 1, 'missile')], big: 1.2, text: 'Para todo: cañón, antiaéreos y cargas contra submarinos.' },
  anguila: { name: 'Submarino', layer: 'sub', at: 'astillero', cost: 260, hp: 420, spd: 5.6, turn: 2.5, vis: 11, w: [w(120, 2, 9, 'ns', 0, 'missile')], text: 'Solo se ve de cerca y solo lo alcanzan los torpedos.' },
  remolcador: { name: 'Barco constructor avanzado', layer: 'sea', at: 'astillero2', tier: 2, cost: 620, hp: 1100, spd: 4.5, turn: 2.1, vis: 11, br: 28, builds: 'adv', big: 1.3, text: 'Construye todo lo avanzado desde el agua.' },
  narval: { name: 'Acorazado', layer: 'sea', at: 'astillero2', tier: 2, cost: 2100, hp: 6200, spd: 3.9, turn: 1.3, vis: 14, w: [w(340, 1.6, 17, 'gn', 1.4, 'arc'), w(60, 0.5, 12, 'a', 1.4, 'flak')], big: 1.9, text: 'Cañones enormes: manda en la costa.' },
  mantarraya: { name: 'Barco lanzamisiles', layer: 'sea', at: 'astillero2', tier: 2, cost: 1700, hp: 2500, spd: 4.2, turn: 1.5, vis: 12, w: [w(420, 5, 30, 'gn', 2, 'cruise'), w(80, 0.7, 13, 'a', 1.4, 'missile')], big: 1.7, text: 'Castiga tierra adentro desde muy lejos. Dispara cada 5 segundos.' },
  // Orbit.
  sonda: { name: 'Satélite espía', layer: 'orb', at: 'cosmodromo', cost: 320, hp: 140, spd: 5.6, vis: 26, radar: 40, text: 'Ve desde arriba y salta a otros mundos.' },
  avispa: { name: 'Caza orbital', layer: 'orb', at: 'cosmodromo', cost: 420, hp: 540, spd: 7, turn: 3.6, vis: 14, w: [w(62, 0.7, 8, 'o', 0, 'ray')], text: 'Destruye lo que hay en órbita.' },
  lanzadera: { name: 'Nave de transporte', layer: 'orb', at: 'cosmodromo', cost: 480, hp: 700, spd: 5.6, turn: 2.4, vis: 12, hold: 10, big: 1.3, text: 'Lleva hasta diez unidades de tierra a otro mundo.' },
  ancla: { name: 'Plataforma de defensa orbital', layer: 'orb', at: 'cosmodromo', cost: 1300, hp: 2500, spd: 1.6, turn: 1.2, vis: 21, w: [w(135, 0.8, 18, 'gnao', 0, 'plasma')], big: 1.4, text: 'Guarda un trozo de cielo y de suelo. Dispara a todo, pero es muy lenta.' },
  arquitecta: { name: 'Constructor orbital', layer: 'orb', at: 'cosmodromo', cost: 850, hp: 340, spd: 4.5, turn: 2.4, vis: 12, br: 18, builds: 'orbit', text: 'Construye desde la órbita en cualquier mundo.' },
  espejo: { name: 'Satélite solar', layer: 'orb', at: 'cosmodromo', cost: 1300, hp: 260, spd: 3.4, turn: 1.8, vis: 8, e: 700, big: 1.3, text: '+700 de energía por segundo desde la órbita. Frágil.' },
  lanza: { name: 'Satélite láser', layer: 'orb', at: 'cosmodromo2', tier: 2, cost: 3400, hp: 1700, spd: 3.1, turn: 1.4, vis: 16, w: [w(560, 3, 7, 'gn', 1.4, 'beam')], big: 1.6, text: 'Un rayo que cae desde la órbita. Dispara cada 3 segundos.' },
  cosechadora: { name: 'Extractor de gas', layer: 'orb', at: 'cosmodromo2', tier: 2, cost: 2400, hp: 1400, spd: 2.8, turn: 1.2, vis: 10, gas: 3200, gasm: 45, blast: [900, 6], big: 1.8, text: 'En la órbita de un gigante gaseoso da 3.200 de energía y 45 de mineral por segundo. Caben cinco a pleno rendimiento por gigante, de quien sean: con más, se reparten el gas.' },
  // Titans: one decides a front. They take a whole economy.
  titan: { name: 'Titán robot', layer: 'land', at: 'forja', tier: 3, cost: 14000, hp: 42000, spd: 2.9, turn: 2, vis: 14, blast: [1800, 5], w: [w(900, 1.6, 6, 'gn', 3, 'boom'), w(80, 0.4, 10, 'gna', 0, 'plasma')], big: 3.1, text: 'Un robot gigante. Lo que pisa deja de estar.' },
  behemot: { name: 'Titán tanque', layer: 'land', at: 'forja', tier: 3, cost: 15000, hp: 52000, spd: 2.3, turn: 1.1, vis: 13, blast: [2200, 6], w: [w(700, 2, 13, 'gn', 1.6, 'shell'), w(60, 0.3, 9, 'gna', 0, 'plasma')], big: 3.2, text: 'Una fortaleza sobre orugas.' },
  tormenta: { name: 'Titán aéreo', layer: 'air', at: 'forja', tier: 3, cost: 15000, hp: 19000, spd: 4.1, turn: 1.1, vis: 15, blast: [1500, 5], w: [w(430, 0.9, 7, 'gna', 1.8, 'chain')], big: 3, text: 'Un nubarrón blindado que descarga rayos.' },
  eclipse: { name: 'Titán orbital', layer: 'orb', at: 'forja', tier: 3, cost: 18000, hp: 26000, spd: 2.5, turn: 1, vis: 18, w: [w(2600, 4, 8, 'gn', 3, 'beam'), w(120, 0.6, 9, 'o', 0, 'ray')], big: 3, text: 'Borra una base desde arriba y cruza de mundo en mundo.' },
  leviatan: { name: 'Titán naval', layer: 'sea', at: 'astillero2', need: 'forja', tier: 3, cost: 15000, hp: 46000, spd: 3.1, turn: 0.8, vis: 15, blast: [1800, 6], w: [w(1100, 3, 26, 'gn', 3, 'arc'), w(90, 0.4, 11, 'gnas', 0, 'plasma')], big: 3.2, text: 'Se fabrica en el astillero avanzado, con una fábrica de titanes en pie.' },
  // The Vítreos: nobody's side.
  roedor: { name: 'Vítreo', layer: 'land', cost: 40, hp: 150, spd: 5.3, vis: 9, w: [w(14, 0.7, 1.8, 'gn', 0, 'bite')], wild: true },
  quebrador: { name: 'Quebrador', layer: 'land', cost: 260, hp: 1300, spd: 3.8, vis: 10, w: [w(80, 1.2, 2.4, 'gn', 1.2, 'bite')], big: 1.5, wild: true },
});
// group: where it shows in the menu. on: land (default), sea, spot (a vein), any (orbital drop). r: how much floor it takes.
// by: who can raise it: cmd the Comandante, base the first builders, naval and orbit theirs, adv the advanced ones. That is the ladder of the game.
const T1 = ['cmd', 'base', 'orbit', 'adv'], T2 = ['adv'];
export const BUILDS = Object.freeze({
  extractor: { name: 'Extractor de mineral', cost: 150, hp: 500, r: 1, on: 'spot', m: 7, vis: 6, by: [...T1, 'naval'], group: 'eco', text: '+7 de mineral por segundo. Solo sobre una veta. Arrastra para coger todas las de un círculo.' },
  extractor2: { name: 'Extractor avanzado', cost: 1900, hp: 1800, r: 1.2, on: 'spot', m: 28, vis: 6, by: T2, tier: 2, group: 'eco', text: '+28 de mineral por segundo. Se pone encima de un extractor normal.' },
  generador: { name: 'Generador de energía', cost: 240, hp: 500, r: 1.4, e: 90, vis: 6, by: [...T1, 'naval'], group: 'eco', text: '+90 de energía por segundo.' },
  fusion: { name: 'Reactor de fusión', cost: 4200, hp: 2600, r: 2, e: 1800, vis: 6, by: T2, tier: 2, group: 'eco', blast: [900, 5.5], text: '+1.800 de energía por segundo. Si lo revientan, arrasa lo de alrededor.' },
  laboratorio: { name: 'Laboratorio', cost: 1100, hp: 1400, r: 1.6, lab: 24, vis: 7, by: ['cmd', 'base', 'adv'], group: 'eco', text: 'Investiga mejoras para todo tu bando: armas, blindaje, motores, extracción… Varios laboratorios investigan cosas distintas a la vez.' },
  almacen: { name: 'Almacén', cost: 300, hp: 900, r: 1.4, store: [2000, 9000], vis: 6, by: ['cmd', 'base', 'adv'], group: 'eco', text: 'Guarda 2.000 de mineral y 9.000 de energía más.' },
  taller: { name: 'Fábrica de robots', cost: 600, hp: 2400, r: 2, br: 14, vis: 9, by: ['cmd', 'base', 'orbit'], group: 'fab', text: 'Robots constructores, soldados, robots rápidos y arañas explosivas.' },
  blindados: { name: 'Fábrica de tanques', cost: 720, hp: 3000, r: 2, br: 16, vis: 9, by: ['cmd', 'base', 'orbit'], group: 'fab', text: 'Exploradores, constructores blindados, tanques, antiaéreos y lanzallamas.' },
  aerodromo: { name: 'Fábrica de aviones', cost: 680, hp: 2200, r: 2, br: 14, vis: 9, by: ['cmd', 'base', 'orbit'], group: 'fab', text: 'Aviones constructores, cazas, bombarderos y aviones de transporte.' },
  astillero: { name: 'Astillero', cost: 680, hp: 2800, r: 2.2, br: 16, on: 'sea', vis: 9, by: ['cmd', 'base', 'naval'], group: 'fab', text: 'Barcos y submarinos. En el agua.' },
  cosmodromo: { name: 'Fábrica orbital', cost: 3000, hp: 2800, r: 2.2, br: 24, vis: 9, by: ['base', 'orbit', 'adv'], group: 'fab', text: 'Satélites, cazas orbitales, naves de transporte y constructores orbitales.' },
  taller2: { name: 'Fábrica de robots avanzada', cost: 4800, hp: 5200, r: 2.2, br: 40, vis: 9, by: ['base', 'adv'], tier: 2, need: 'taller', group: 'fab', text: 'Robots constructores avanzados, robots pesados, francotiradores y subcomandantes. El constructor avanzado abre todo lo demás.' },
  blindados2: { name: 'Fábrica de tanques avanzada', cost: 5400, hp: 6200, r: 2.2, br: 44, vis: 9, by: ['base', 'adv'], tier: 2, need: 'blindados', group: 'fab', text: 'Constructores avanzados, tanques pesados y artillería móvil.' },
  aerodromo2: { name: 'Fábrica de aviones avanzada', cost: 5000, hp: 4600, r: 2.2, br: 40, vis: 9, by: ['base', 'adv'], tier: 2, need: 'aerodromo', group: 'fab', text: 'Constructores avanzados, cazas avanzados, aviones de ataque y bombarderos pesados.' },
  astillero2: { name: 'Astillero avanzado', cost: 5400, hp: 5800, r: 2.4, br: 44, on: 'sea', vis: 9, by: ['naval', 'adv'], tier: 2, need: 'astillero', group: 'fab', text: 'Constructores avanzados, acorazados y barcos lanzamisiles.' },
  cosmodromo2: { name: 'Fábrica orbital avanzada', cost: 6200, hp: 5000, r: 2.4, br: 48, vis: 9, by: T2, tier: 2, need: 'cosmodromo', group: 'fab', text: 'Satélites láser y extractores de gas.' },
  forja: { name: 'Fábrica de titanes', cost: 12000, hp: 9000, r: 3, br: 90, vis: 10, by: T2, tier: 3, need: 'fusion', group: 'fab', text: 'Donde nacen los titanes de tierra, aire y órbita.' },
  muro: { name: 'Muro', cost: 25, hp: 2600, r: 0.6, vis: 3, by: [...T1, 'naval'], wall: true, group: 'def', text: 'Frena a los de tierra. Arrastra para levantar una línea.' },
  mina: { name: 'Mina', cost: 45, hp: 60, r: 0.4, vis: 4, by: ['base', 'adv'], mine: 1.7, blast: [380, 2.6], group: 'def', text: 'Casi invisible. Estalla cuando la pisan.' },
  pulso: { name: 'Torreta', cost: 180, hp: 1600, r: 0.8, vis: 12, by: [...T1, 'naval'], group: 'def', w: [w(32, 0.5, 9.5, 'gn', 0, 'ray')], text: 'La defensa de siempre, barata y desde el primer minuto: para soldados, robots rápidos y tanques. La artillería y el francotirador le ganan de lejos.' },
  laser: { name: 'Torreta avanzada', cost: 1300, hp: 9000, r: 1.1, vis: 16, by: T2, tier: 2, group: 'def', w: [w(330, 0.8, 14, 'gn', 0, 'beam')], text: 'Un láser que funde lo grande: robots pesados, tanques pesados y titanes, antes de que lleguen. Contra muchos pequeños rinden más las torretas normales.' },
  espino: { name: 'Torre antiaérea', cost: 200, hp: 800, r: 0.8, vis: 15, by: [...T1, 'naval'], group: 'def', w: [w(55, 0.8, 14, 'a', 1, 'missile')], text: 'Barata y con mucho alcance: para los primeros cazas y bombarderos. Contra una nube de aviones, la avanzada.' },
  metralla: { name: 'Torre antiaérea avanzada', cost: 900, hp: 3800, r: 1, vis: 18, by: T2, tier: 2, group: 'def', w: [w(130, 0.4, 16, 'a', 3, 'flak')], text: 'Llena el cielo de metralla y da a todos los que van juntos: para nubes de bombarderos y para el titán aéreo.' },
  torpedos: { name: 'Lanzatorpedos', cost: 240, hp: 900, r: 0.9, on: 'sea', vis: 13, by: ['cmd', 'base', 'naval', 'adv'], group: 'def', w: [w(120, 1.6, 14, 'ns', 0, 'missile')], text: 'En el agua. La única torre que da a los submarinos, y la mejor contra lanchas y fragatas.' },
  bateria: { name: 'Artillería', cost: 620, hp: 1500, r: 1.1, vis: 9, by: ['base', 'adv'], group: 'def', w: [w(210, 3.4, 23, 'gn', 2.2, 'arc')], text: 'Cañón fijo que llega al doble que una torreta y da a varios a la vez. Ponla detrás de las torretas: sola, cae enseguida. Necesita que algo tuyo vea el objetivo.' },
  aguja: { name: 'Torre antiorbital', cost: 900, hp: 2600, r: 1, vis: 20, by: ['base', 'adv', 'orbit'], group: 'def', w: [w(260, 1.6, 20, 'o', 0, 'beam')], text: 'La única torre que llega a la órbita: satélites láser, plataformas y el titán orbital.' },
  misil: { old: true, name: 'Lanzamisiles de crucero', cost: 2300, hp: 1800, r: 1.4, vis: 9, by: T2, tier: 2, group: 'def', w: [w(900, 9, 36, 'gn', 1.6, 'cruise')], text: 'No falla a un edificio. Recarga en 9 segundos.' },
  obus: { name: 'Artillería avanzada', cost: 5200, hp: 3200, r: 1.8, vis: 8, by: T2, tier: 2, group: 'def', w: [w(640, 6, 46, 'gn', 3, 'arc')], text: 'La artillería a lo grande: bombardea la base del vecino sin salir de la tuya, si algo tuyo ve el objetivo (un radar avanzado, una sonda). De cerca está indefensa.' },
  radar: { name: 'Radar', cost: 200, hp: 500, r: 0.8, vis: 12, radar: 30, up: 20, by: [...T1, 'naval'], group: 'def', text: 'Detecta a treinta casillas. Sin energía se apaga.' },
  radar2: { name: 'Radar avanzado', cost: 1600, hp: 1000, r: 1.2, vis: 16, radar: 64, up: 90, by: T2, tier: 2, group: 'def', text: 'Detecta casi todo un hemisferio.' },
  portal: { name: 'Portal', cost: 950, hp: 1500, r: 1.6, vis: 8, up: 40, by: ['base', 'adv', 'orbit'], group: 'esp', text: 'Con otro tuyo en otro mundo, tus tropas cruzan de uno a otro. Gasta energía.' },
  catapulta: { name: 'Catapulta de tropas', cost: 5200, hp: 3400, r: 2, vis: 8, by: T2, tier: 2, group: 'esp', text: 'Lanza a tus tropas de tierra a cualquier punto de cualquier mundo.' },
  silo: { name: 'Silo de misiles nucleares', cost: 9500, hp: 4200, r: 2, vis: 8, by: T2, tier: 3, group: 'esp', ammo: ['nova', 13000, 65], text: 'Fabrica misiles nucleares: tú decides cuántos y puedes parar cuando quieras. Caen en este mundo o en otro, y en el centro de la explosión no queda nada, ni un Comandante.' },
  paraguas: { name: 'Escudo antimisiles', cost: 5000, hp: 3200, r: 1.8, vis: 8, by: T2, tier: 2, group: 'esp', ammo: ['anti', 4200, 45], shield: 28, text: 'Fabrica antimisiles: derriba los misiles nucleares que caigan a menos de 28 casillas. Uno por misil.' },
  propulsor: { name: 'Propulsor de luna', cost: 7500, hp: 5200, r: 2.4, vis: 8, by: ['adv', 'orbit'], tier: 3, group: 'esp', moon: true, text: 'Cada luna pide los suyos según su tamaño. Con todos en marcha puedes lanzarla contra otro mundo o cambiarla de órbita. Si cae uno por el camino, vuelve a su sitio.' },
  resonador: { name: 'Cañón de cristal', cost: 6500, hp: 5200, r: 2.4, on: 'pole', vis: 8, by: ['adv', 'orbit'], tier: 3, group: 'esp', crystal: true, text: 'Va en los cinco puntos marcados de un mundo de cristal. Con los cinco, disparan un rayo que parte un mundo entero.' },
  perforador: { name: 'Taladro destructor', cost: 26000, hp: 24000, r: 2.8, vis: 10, by: T2, tier: 3, need: 'fusion', group: 'esp', drill: 75, text: 'Al activarlo taladra hasta el núcleo y en 75 segundos parte el mundo en el que está. Sal antes.' },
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
// A moon that falls breaks both worlds. Only the tiny ones, those that one engine moves, leave just a hole, and only where the world is much bigger.
export const breaks = (m, t) => m.need > 1 || m.R >= t.R * 0.34;
export const CRATER = 1.4, GAS_ROOM = 5;
// The nuclear missile: within core nothing is left, the Comandante least of all (only a titan may stand it); from there to r it burns less and less.
export const NOVA = { dmg: 22000, r: 22, core: 10, wave: 26 }, STOCK = 5, BOT_STOCK = { silo: 2, paraguas: 4 };
// How many missiles are still wanted: aq says it; without it, they are made for ever (bots, and wars from before).
export const wants = (S, e) => { const bot = side(S, e.s).bot !== null; return e.am < (bot ? BOT_STOCK[e.k] : STOCK) && !(e.aq <= 0); };
export const madeAt = f => Object.keys(UNITS).filter(k => UNITS[k].at === f);
export const canBuild = k => { const g = DEFS[k]?.builds; return g ? Object.keys(BUILDS).filter(b => !BUILDS[b].old && BUILDS[b].by.includes(g)) : []; };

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
  gemelas: { name: 'Las Gemelas', tag: 'Cruzar el espacio', sides: 6, apart: true, text: 'Dos mundos iguales sin mar y una luna para cada uno. Cada equipo empieza en el suyo: hay que cruzar con portales, naves de transporte o catapultas, o tirarle una luna al otro.', bodies: [bd('templado', 72, 'Cástor', null, { sea: 0, hills: 0.11 }), bd('desierto', 72, 'Pólux', null, { sea: 0, hills: 0.11 }), bd('luna', 24, 'Leda', 0), bd('luna', 24, 'Helena', 1)] },
  islotes: { name: 'Mil Millas', tag: 'Guerra naval', sides: 8, text: 'Todo es océano. Cada uno tiene su islote, y hay otros diminutos donde plantar una torreta o un radar. Manda la flota; el mineral está bajo el agua.', bodies: [bd('selva', 100, 'Talasa', null, { isles: 8, metal: 1.15 })] },
  pangea: { name: 'Pangea', tag: 'Tierra, mar y aire', sides: 8, text: 'Continentes, mares y una luna capaz de partir el planeta entero. Aquí hace falta un poco de todo.', bodies: [bd('templado', 118, 'Pangea', null, { sea: 0.4, metal: 1.1 }), bd('luna', 28, 'Vigía', 0)] },
  cinturon: { name: 'Cielo de Piedra', tag: 'Tirar rocas', sides: 5, text: 'Un mundo helado con cuatro asteroides encima. Cada uno se mueve con un solo motor: el que suba primero elige dónde caen.', bodies: [bd('hielo', 72, 'Níobe', null, { sea: 0.2 }), bd('asteroide', 18, 'Yunque', 0), bd('asteroide', 16, 'Clavo', 0), bd('asteroide', 20, 'Mazo', 0), bd('asteroide', 17, 'Esquirla', 0)] },
  corona: { name: 'La Corona', tag: 'Armas de otro mundo', sides: 6, text: 'Un mundo volcánico y otro templado para empezar, un gigante gaseoso que da energía sin fin y un cristal con un arma dormida que parte planetas.', bodies: [bd('volcan', 58, 'Brasa'), bd('cristal', 40, 'El Origen'), bd('gigante', 76, 'Goliat'), bd('luna', 24, 'Ceniza', 0), bd('templado', 56, 'Zarza', 2, { start: true, sea: 0.26 })] },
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
// The ground of these worlds is always the same one from now on.
export function fixGround(bodies) { bodies.forEach((b, i) => { if (!KINDS[b.kind].gas) b.seed ||= 1 + (Math.imul(b.R, 7919) + i * 31 & 0x7fff); }); }
export function cleanSystem(x) {
  if (!x || !Array.isArray(x.bodies) || !x.bodies.length) return null; let area = 0; const bodies = [];
  for (const q of x.bodies.slice(0, MAX_BODIES)) {
    const kind = Object.hasOwn(KINDS, q?.kind) ? q.kind : 'templado', K = KINDS[kind], R = Math.round(num(q?.R, K.gas ? 40 : 16, 145, 50)); if (area + R * R > MAX_AREA) break; area += R * R;
    const o = Number.isInteger(q.orbit) && q.orbit >= 0 && q.orbit < bodies.length ? q.orbit : null, r2 = v => Math.round(v * 100) / 100, b = { kind, R, name: String(q.name || K.name).replace(/[<>&"]/g, '').slice(0, 18) || K.name, orbit: o };
    if (!K.gas) { b.sea = r2(num(q.sea, 0, 0.8, K.sea)); if (K.moon || K.crystal) b.sea = 0; else if (Number.isInteger(q.isles) && q.isles > 0) b.isles = Math.min(MAX_SIDES, q.isles); b.hills = r2(num(q.hills, 0, 0.35, 0.1)); b.metal = r2(num(q.metal, 0.25, 3, 1)); b.eng = Math.round(num(q.eng, 0, 6, engines(kind, R))); b.start = R >= 24 && (typeof q.start === 'boolean' ? q.start : START.includes(kind) && (o === null || KINDS[bodies[o].kind].gas)); if (Number.isInteger(q.seed) && q.seed > 0) b.seed = q.seed & 0xffff; }
    bodies.push(b);
  }
  if (!bodies.some(b => b.start)) { const f = bodies.filter(b => !KINDS[b.kind].gas && b.R >= 24).sort((p, q) => q.R - p.R)[0]; if (!f) return null; f.start = true; }
  // Where each player comes down, when whoever made the system says so. Their worlds keep their shape: a place is no good on other ground.
  const r4 = v => Math.round(num(v, -1, 1, 0) * 1e4) / 1e4, seats = (Array.isArray(x.seats) ? x.seats : []).slice(0, MAX_SIDES).filter(q => bodies[q?.b] && !KINDS[bodies[q.b].kind].gas && bodies[q.b].R >= 24).map((q, i) => { const s = { b: q.b, x: r4(q.x), y: r4(q.y), z: r4(q.z), team: Number.isInteger(q.team) && q.team >= 0 && q.team < MAX_SIDES ? q.team : i }; if (!s.x && !s.y && !s.z) s.y = 1; return s; });
  if (seats.length) fixGround(bodies); for (const q of seats) bodies[q.b].start = true;
  const room = bodies.reduce((n, b) => n + (b.start ? b.R * b.R / 620 : 0), 0); return { ...(seats.length ? { seats } : {}), name: String(x.name || 'Mi sistema').replace(/[<>&"]/g, '').slice(0, 28) || 'Mi sistema', sides: Math.max(2, seats.length, Math.min(MAX_SIDES, Math.floor(room))), bodies };
}
// Which place each side has: the one they chose and, for the rest, their own number or the first one left. null: none for them.
export function seating(sys, sides) {
  const n = sys.seats?.length || 0, out = sides.map(() => null), used = new Set(), take = (i, k) => { out[i] = k; used.add(k); };
  sides.forEach((s, i) => { if (Number.isInteger(s.seat) && s.seat >= 0 && s.seat < n && !used.has(s.seat)) take(i, s.seat); });
  sides.forEach((s, i) => { if (out[i] !== null) return; for (const k of [i, ...Array(n).keys()]) if (k < n && !used.has(k)) { take(i, k); return; } }); return out;
}
// Somebody goes to another place, and to its team. force: whoever was there goes to theirs; without it, only if nobody is in it.
export function takeSeat(sys, sides, i, k, force) {
  const out = seating(sys, sides), j = out.indexOf(k); if (!sys.seats?.[k] || j === i || (j >= 0 && !force && sides[j].kind !== 'open')) return; if (j >= 0) out[j] = out[i]; out[i] = k;
  out.forEach((q, n) => { sides[n].seat = q; if ((n === i || n === j) && q !== null) sides[n].team = sys.seats[q].team; });
}
// The places of a system of one's own go in it; those of a ready-made one, beside its name (setup.seats).
export const systemOf = setup => (setup?.map === 'propio' && cleanSystem(setup.sys)) || { ...cleanSystem({ ...(MAPS[setup?.map] || MAPS.tantalo), seats: setup?.seats }), sides: (MAPS[setup?.map] || MAPS.tantalo).sides, apart: !!MAPS[setup?.map]?.apart };
// How far each one goes round: nobody bumps into anybody, with room for its own moons.
function orbits(bodies) {
  const out = i => { let d = bodies[i].R * (KINDS[bodies[i].kind].gas ? 2.2 : 1.6); bodies.forEach((b, j) => { if (b.orbit === i) d = Math.max(d, b.dist + out(j)); }); return d; };
  for (let i = bodies.length - 1; i >= 0; i--) { let d = bodies[i].R * (KINDS[bodies[i].kind].gas ? 2.2 : 1.5) + 24; bodies.forEach((b, j) => { if (b.orbit !== i) return; const w = out(j); b.dist = d + w; d += w * 2 + 8; }); }
  // Several round the star: it is in the middle and each one has its ring. One alone is the middle itself.
  const l = bodies.filter(b => b.orbit === null), star = l.length > 1 ? Math.round(Math.max(44, Math.min(110, Math.max(...l.map(b => b.R)) * 0.9))) : 0; if (!star) { l[0].dist = 0; return 0; }
  let d = star * 1.5; bodies.forEach((b, j) => { if (b.orbit !== null) return; const w = out(j); b.dist = d + w; d += w * 2 + 30; }); return star;
}

// ---------------- Choices of a game ----------------
export const OPTS = Object.freeze({
  land: { name: 'Aterrizaje', def: 'zonas', list: [['zonas', 'Zonas a elegir'], ['libre', 'Donde quieras'], ['auto', 'Automático']] },
  win: { name: 'Se pierde al caer', def: 'cap', list: [['cap', 'Tu Comandante'], ['subita', 'Un Comandante del equipo'], ['todo', 'Todo lo que tienes']] },
  eco: { name: 'Economía', def: 1, list: [[0.5, 'Escasa ×0,5'], [1, 'Normal'], [1.5, 'Rica ×1,5'], [2, 'Doble ×2'], [4, 'Desatada ×4']] },
  tech: { name: 'Mejoras', def: 1, list: [[1, 'Con laboratorio'], [0, 'Sin investigación']] },
  cap: { name: 'Unidades por bando', def: 200, list: [[100, '100'], [200, '200'], [300, '300']] },
  bounty: { name: 'Recompensa', def: 0, list: [[0, 'Ninguna'], [1, '+20 % de economía por Comandante']] },
});
export const cleanOpts = o => Object.fromEntries(Object.entries(OPTS).map(([k, q]) => [k, q.list.some(([v]) => v === o?.[k]) ? o[k] : q.def]));
// Who leads: each Comandante is good at something. fam: what of hers hits and stands 8 % more; fac: which factories of hers work 25 % faster.
export const CLASSES = Object.freeze([
  { name: 'Equilibrado', text: 'Empieza con más mineral y energía.', m: 500, e: 3000 },
  { name: 'Mecanizado', text: 'Tanques: fábricas un 25 % más rápidas y tropa de tierra un 8 % mejor.', fam: 'tierra', fac: ['blindados', 'blindados2'] },
  { name: 'De asalto', text: 'Robots: fábricas un 25 % más rápidos y tropa de tierra un 8 % mejor.', fam: 'tierra', fac: ['taller', 'taller2'] },
  { name: 'Aéreo', text: 'Aviones: fábricas un 25 % más rápidos y aparatos un 8 % mejores.', fam: 'aire', fac: ['aerodromo', 'aerodromo2'] },
  { name: 'Naval', text: 'Barcos: astilleros un 25 % más rápidos y barcos un 8 % mejores.', fam: 'mar', fac: ['astillero', 'astillero2'] },
  { name: 'Orbital', text: 'Espacio: fábricas orbitales un 25 % más rápidos y naves un 8 % mejores.', fam: 'orbita', fac: ['cosmodromo', 'cosmodromo2'] },
  { name: 'Industrial', text: 'Economía: un 8 % más de mineral y energía.', eco: 0.08 },
]);
// What a laboratory finds out: three steps each. The first six make a family hit and stand 10 % more.
export const TECH = Object.freeze({
  tierra: { name: 'Blindaje de tierra', text: '+10 % de daño y aguante a robots y tanques.' }, aire: { name: 'Aviónica', text: '+10 % de daño y aguante a lo que vuela.' }, mar: { name: 'Cascos navales', text: '+10 % de daño y aguante a barcos y submarinos.' },
  orbita: { name: 'Escudos orbitales', text: '+10 % de daño y aguante a lo que está en órbita.' }, def: { name: 'Fortificación', text: '+10 % de daño y aguante a edificios y torres.' }, cap: { name: 'Armadura de mando', text: '+10 % de daño y aguante a tu Comandante.' },
  motores: { name: 'Motores', text: '+8 % de velocidad a todas las unidades.' }, mina: { name: 'Extracción', text: '+8 % de mineral.' }, energia: { name: 'Generación', text: '+10 % de energía.' }, obras: { name: 'Nanobots', text: '+12 % de velocidad al construir y fabricar.' }, optica: { name: 'Óptica', text: '+12 % de alcance de vista y radar.' },
});
export const TECH_COST = Object.freeze([1200, 3000, 6500]);
const lv = (s, k) => s.tech?.[k] || 0;
export const family = k => (k === 'capitana' ? 'cap' : isB(k) ? 'def' : { land: 'tierra', sea: 'mar', sub: 'mar', air: 'aire', orb: 'orbita' }[UNITS[k].layer]);
const boost = (s, k) => { const f = family(k); return 1 + 0.1 * lv(s, f) + (s.cls && CLASSES[s.cls].fam === f ? 0.08 : 0); };
export const eyesight = (S, e, r) => r * (1 + 0.12 * lv(side(S, e.s), 'optica'));
export const COLORS = Object.freeze([0x4db8ff, 0xff5a5a, 0x6dff8c, 0xffc640, 0xc77aff, 0xff8a3a, 0x3fe0c8, 0xff8ad0]);
// All of them play with what a person has: the same mineral, the same energy, the same hands and the same room. Only the head changes. slack: how often a robot or a factory with nothing to do is left standing there.
export const LEVELS = Object.freeze([
  { name: 'Fácil', think: 45, army: 900, nerve: 1.35, hold: 2, wit: 0.45, slack: 0.74, memory: 90, raids: 90, dare: 0.3, text: 'Ya te obliga a jugar bien: explora, defiende y contraataca.' },
  { name: 'Normal', think: 26, army: 850, nerve: 1.2, hold: 1.9, wit: 0.7, slack: 0.65, memory: 150, raids: 60, burst: true, dare: 0.35, text: 'Fabrica lo que gana a lo tuyo y no te deja crecer tranquilo.' },
  { name: 'Difícil', think: 13, army: 800, nerve: 1.05, hold: 1.8, wit: 0.88, slack: 0.45, memory: 220, raids: 40, burst: true, focus: true, dare: 0.4, text: 'Te espía, te asalta por donde flojeas y usa todo el arsenal.' },
  { name: 'Brutal', think: 4, army: 750, nerve: 0.95, hold: 1.7, wit: 1, memory: 300, raids: 25, burst: true, focus: true, dare: 0.5, tricks: true, mind: true, text: 'No para ni un segundo y tiene una respuesta para cada cosa que hagas. Si mueves una luna o lanzas un misil nuclear, adivina adónde va.' },
  // The last one of the list, so that the others keep their number: the easiest. calm: minutes before it attacks anybody. cap: how many units it ever has.
  { name: 'Principiante', think: 80, army: 700, nerve: 1.7, hold: 1.4, wit: 0.3, slack: 0.85, memory: 60, dare: 0.2, calm: 12, cap: 40, text: 'Para aprender con calma: va despacio, no te ataca hasta el minuto 12 y nunca usa titanes, misiles nucleares ni lunas.' },
  // Above everybody: six of the best together do not bring it down (tools/orbital-sim/siete.mjs). genius: it reads the war and picks a way to end it, see ark(), victim() and gambit(). sees: nothing is hidden from it.
  { name: 'Dios de la Aniquilación Planetaria', short: 'Dios', think: 3, army: 700, nerve: 0.85, hold: 2, wit: 1, memory: 900, raids: 15, burst: true, focus: true, dare: 0.6, tricks: true, mind: true, genius: true, sees: true, text: 'Empieza con lo mismo que tú y gana pensando. Mira cuántos sois, dónde estáis y qué mundos hay, y elige: se muda a otro mundo y os tira la luna, caza a los Comandantes desde la órbita, os inunda de arañas o se atrinchera. Si algo falla, cambia de plan. Tumba él solo a seis Brutales juntos.' },
]);
// How they are offered, from the easiest to the hardest, and how good each one is (0 to 3).
export const LEVEL_ORDER = Object.freeze([4, 0, 1, 2, 3, 5]);
const rank = b => (LEVELS[b].calm ? 0 : Math.min(3, b)), roomOf = S => S.opt.cap;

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
  map.bodies.forEach((b, i) => S.bodies.push({ sea: 0, hills: 0.1, metal: 1, start: false, ...b, i, need: b.eng || 0, seed: b.seed || (Math.imul(seed, 31) + i * 7919) & 0xffff, dead: false, smash: null })); S.star = orbits(S.bodies);
  const list = setup.sides.slice(0, MAX_SIDES); S.sides = list.map((s, i) => { const cls = CLASSES[s.cls] ? s.cls : 0, C = CLASSES[cls]; return { i, name: String(s.name || `Bando ${i + 1}`).slice(0, 24), uid: s.uid || null, team: Number.isInteger(s.team) ? s.team : i, color: s.color ?? i, bot: s.bot ?? null, ...(s.g ? { g: 1 } : {}), ...(map.seats?.[s.seat] ? { seat: { b: map.seats[s.seat].b, ...pt(map.seats[s.seat]) } } : {}), at: map.seats?.[s.seat] ? map.seats[s.seat].b : S.bodies[s.at]?.start ? s.at : null, cls, tech: {}, alive: true, m: 800 + (C.m || 0), e: 3000 + (C.e || 0), mMax: 1500, eMax: 9000, mi: 0, ei: 0, mo: 0, eo: 0, eff: 1, ai: null, kills: 0, lost: 0, made: 0 }; });
  S.sides.push({ i: CRYSTAL, name: 'Vítreos', team: CRYSTAL, color: -1, bot: null, alive: true, wild: true, m: 0, e: 0, mMax: 0, eMax: 0, mi: 0, ei: 0, mo: 0, eo: 0, eff: 1, kills: 0, lost: 0, made: 0 });
  // Every team on a world of its own, as long as there are enough: whoever chose one has it.
  if (map.apart) { const homes = S.bodies.filter(b => b.start).map(b => [b.i, 0]), teams = [...new Set(S.sides.filter(s => !s.wild).map(s => s.team))].map(t => S.sides.filter(s => !s.wild && s.team === t)); for (const set of [true, false]) for (const l of teams) { const w = l.find(s => s.at !== null); if (Boolean(w) !== set) continue; const h = w ? homes.find(q => q[0] === w.at) : homes.reduce((a, q) => (q[1] < a[1] ? q : a)); h[1]++; for (const s of l) if (s.at === null) s.at = h[0]; } }
  if (setup.land && opt.land !== 'auto' && S.sides.some(s => !s.wild && s.bot === null && !s.seat)) { S.land = { t: LAND_SECS / TICK, zones: zones(S), pick: {}, ok: {} }; for (const s of S.sides) if (s.seat) { S.land.pick[s.i] = s.seat; S.land.ok[s.i] = 1; } return S; }
  settle(S); return S;
}
export const LAND_SECS = 120;
const veins = (T, b, p) => T.spots.filter(q => chord(p, q) * b.R < 17 && T.pass[T.cell(q)] === 1).length;
// Good places to land, far from each other, dealt among those who play: each one has its own to choose from.
function zones(S) {
  const who = S.sides.filter(s => !s.wild && !s.seat), out = [];
  for (const b of S.bodies) { if (!b.start) continue; const T = terrain(b), can = who.filter(s => s.at === null || s.at === b.i), on = [], busy = S.sides.filter(s => s.seat?.b === b.i).map(s => s.seat); if (!can.length) continue; const l = T.spots.filter(p => { const c = T.cell(p); return T.pass[c] === 1 && T.sizes[T.land[c]] > T.homely; }).map(p => [p, veins(T, b, p)]), most = l.reduce((m, q) => Math.max(m, q[1]), 0);
    let low = Math.min(4, most), gap = 24; while (on.length < can.length * 3) { let best = null, bv = -1; for (const [p, n] of l) { if (n < low) continue; const far = on.length + busy.length ? Math.min(...on.map(q => chord(p, q)), ...busy.map(q => chord(p, q))) : 1; if (far * b.R < gap) continue; const v = Math.min(1.6, far) * 3 + Math.min(7, n) * 0.35 + rnd(S) * 0.2; if (v > bv) { bv = v; best = p; } } if (!best) { if (low > 2) { low--; continue; } if (on.length < can.length && gap > 12) { gap = 12; continue; } break; } const at = nearestPass(T, offset(best, 3, 2, b.R), 'land'); on.push(at); out.push({ s: can[(on.length - 1 + b.i) % can.length].i, b: b.i, x: at.x, y: at.y, z: at.z, n: veins(T, b, at) }); } }
  return out;
}
// Everybody lands: where they chose, or as far from the rest as there is (team-mates share a world when there are several).
function settle(S) {
  const homes = S.bodies.filter(b => b.start), who = S.sides.filter(s => !s.wild && s.alive), teams = [...new Set(who.map(s => s.team))], used = S.bodies.map(() => []), L = S.land; delete S.land; S.t0 = S.t;
  const down = (s, b, at) => { used[b.i].push(at); add(S, s.i, 'capitana', b.i, at); s.home = { b: b.i, x: at.x, y: at.y, z: at.z }; note(S, { k: 'land', b: b.i, x: at.x, y: at.y, z: at.z, cap: 1 }); };
  for (const s of who) { const q = s.seat || L?.pick[s.i]; if (q) down(s, S.bodies[q.b], nearestPass(terrain(S.bodies[q.b]), q, 'land')); }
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
  const L = S.land; if (s.seat) return; if (c.k === 'go') { if (L.pick[s.i]) L.ok[s.i] = 1; return; } if (c.k !== 'lz') return; let q = null;
  if (S.opt.land === 'libre') { const b = S.bodies[c.p?.b | 0]; if (b?.start && (s.at === null || s.at === b.i)) { const p = pt(c.p), T = terrain(b), k = T.cell(p); if (T.pass[k] === 1 && T.sizes[T.land[k]] > 60 && !Object.entries(L.pick).some(([i, o]) => Number(i) !== s.i && o.b === b.i && chord(o, p) * b.R < (S.sides[i].team === s.team ? 5 : 22))) q = { b: b.i, ...p }; } }
  else { const z = L.zones[c.z | 0]; if (z && z.s === s.i) q = { b: z.b, x: z.x, y: z.y, z: z.z }; }
  if (q) { L.pick[s.i] = q; delete L.ok[s.i]; } else note(S, { k: 'nozone', s: s.i });
}
export function add(S, s, k, b, p, prog = 1) { const D = DEFS[k], e = { i: S.next++, s, k, b, x: p.x, y: p.y, z: p.z, hp: D.hp * (prog < 1 ? 0.1 : 1), q: [], cd: (D.w || []).map(() => 0), tg: 0, vis: 0 }; if (prog < 1) e.pg = prog; if (isB(k)) { if (BUILDS[k].br) e.pq = []; if (BUILDS[k].lab) e.rq = []; if (BUILDS[k].ammo) { e.am = 0; e.ap = 0; if (S.sides[s] && S.sides[s].bot === null) e.aq = k === 'silo' ? 1 : 2; } } if (D.hold) e.in = []; S.ents.push(e); return e; }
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
  const s = side(S, sd); if (!s || S.over || !c) return; if (c.k === 'bot') { s.bot = c.v === null ? null : Math.max(0, Math.min(LEVELS.length - 1, c.v | 0)); return; } if (c.k === 'gd') { if (s.g && !S.land) wish(S, s, c); return; } if (!s.alive) return;
  if (c.k === 'out') { fall(S, s); return; } if (S.land) { choose(S, s, c); return; }
  let full = 0; const mine = (Array.isArray(c.u) ? c.u.slice(0, 400) : []).map(i => byId(S, i)).filter(e => e && e.s === sd && e.hp > 0), give = (e, o) => { if (!c.q) { e.q = []; e.bj = 0; e.tg = 0; e.via = 0; } delete e.hx; delete e.hd; e.no = 0; if (e.q.length < QUEUE) e.q.push(o); else full = 1; };
  const b = c.p && S.bodies[c.p.b | 0] ? c.p.b | 0 : null;
  if ((c.k === 'mv' || c.k === 'am' || c.k === 'pa') && b !== null) {
    const at = pt(c.p), body = S.bodies[b], r0 = Math.min(body.R * 2, Number(c.r) || 0), area = r0 >= 2 ? r0 : 0, movers = mine.filter(e => !isB(e.k)), T = terrain(body);
    line(movers, at, c.p2 ? pt(c.p2) : null, body).forEach(([e, p]) => {
      if (c.k === 'pa' && area) { const o = { o: 'pa', b, r: area, cx: at.x, cy: at.y, cz: at.z, ...at }; give(e, Object.assign(o, roam(S, e, o))); return; }
      if (c.k === 'pa') { if (!c.q || !e.q.some(o => o.o === 'pa')) { const x = { o: 'pa', b: e.b, x: e.x, y: e.y, z: e.z }; give(e, { o: 'pa', b, ...p }); e.q.push(x); } else e.q.push({ o: 'pa', b, ...p }); return; }
      give(e, { o: c.k, b, ...p });
    });
    // Told to go where nobody can walk: they will wait on the nearest shore, and whoever sent them should know.
    if (s.bot === null && !(c.k === 'pa' && area) && movers.length && movers.every(e => e.b === b && UNITS[e.k].layer !== 'air' && reach(T, e, at, ways(UNITS[e.k])) >= 0)) note(S, { k: 'far', s: sd, b, x: at.x, y: at.y, z: at.z });
    for (const e of mine) if (isB(e.k) && e.pq) e.rl = { b, x: at.x, y: at.y, z: at.z, pa: c.k === 'pa' ? 1 : 0, ...(c.k === 'pa' && area ? { r: area } : {}) };
  } else if (c.k === 'at') { const t = byId(S, c.t); if (t) for (const e of mine) if (!isB(e.k)) give(e, { o: 'at', t: t.i }); else e.tg = t.i; }
  else if (c.k === 'st') for (const e of mine) { e.q = []; e.tg = 0; e.bj = 0; delete e.hx; if (!isB(e.k) && DEFS[e.k].w) { e.hd = 1; if (UNITS[e.k].layer === 'air') { e.ax = e.x; e.ay = e.y; e.az = e.z; } } }
  else if (c.k === 'md') { const v = Math.max(0, Math.min(2, c.v | 0)); for (const e of mine) if (DEFS[e.k].w) { e.st = v; if (v) { e.tg = 0; delete e.hx; } } }
  else if (c.k === 'uc' && b !== null) { for (const e of mine) if (e.k === 'capitana') give(e, { o: 'uc', b, ...pt(c.p) }); }
  else if (c.k === 'rm' && b !== null) { const r = Math.max(2, Math.min(S.bodies[b].R * 2, Number(c.r) || 6)); for (const e of mine) if (DEFS[e.k].br && !isB(e.k)) give(e, { o: 'rm', b, ...pt(c.p), r }); }
  else if (c.k === 'pg' && b !== null) note(S, { k: 'ping', s: sd, b, ...pt(c.p) });
  // l: a whole list of deposits (their numbers) in one order, so that a planet full of extractors travels as one.
  else if (c.k === 'bd' && b !== null && Array.isArray(c.l)) { const T = terrain(S.bodies[b]); c.l.slice(0, QUEUE).forEach((n, i) => { const p = T.spots[n | 0]; if (p) order(S, sd, { k: 'bd', u: c.u, b: c.b, p: { b, x: p.x, y: p.y, z: p.z }, q: c.q || i ? 1 : 0 }); }); }
  else if (c.k === 'bd' && b !== null && BUILDS[c.b]) { const p0 = pt(c.p), on = BUILDS[c.b].on, own = c.q ? null : new Set(mine), p = on === 'spot' ? spotAt(S, b, p0) || p0 : on === 'pole' ? poleAt(S, b, p0) || p0 : s.bot === null ? fitPlace(S, sd, c.b, b, p0, planned(S, sd, b, e => own?.has(e))) || p0 : p0; for (const e of mine) if (canBuild(e.k).includes(c.b)) give(e, { o: 'bd', k: c.b, b, x: p.x, y: p.y, z: p.z }); }
  else if (c.k === 'as') { const t = byId(S, c.t); if (t && !enemies(S, sd, t.s)) for (const e of mine) if (DEFS[e.k].br && !isB(e.k) && e !== t) give(e, { o: 'as', t: t.i }); }
  else if (c.k === 'rc') { const t = byId(S, c.t); if (t && t.s === sd && t.k !== 'capitana') { t.hp = 0; if (isB(t.k)) t.scrap = 1; } }
  else if (c.k === 'ld') { const t = byId(S, c.t); if (t && t.s === sd && UNITS[t.k]?.hold) pickUp(S, [t], mine, give); }
  // The transports go for them: each one takes those it has room for, the nearest first.
  else if (c.k === 'pk') pickUp(S, mine.filter(e => UNITS[e.k]?.hold), (Array.isArray(c.t) ? c.t.slice(0, 400) : []).map(i => byId(S, i)).filter(e => e && e.s === sd && e.hp > 0), give);
  // Missiles: how many more to make (n), or for ever (n: 'inf'). And anything that makes something can be held (v: 1) and go on later: held, it spends nothing.
  else if (c.k === 'aq') { for (const f of mine) if (BUILDS[f.k]?.ammo) { if (c.n === 'inf') delete f.aq; else { const v = Math.max(-STOCK, Math.min(STOCK, c.n | 0)); f.aq = Math.max(0, Math.min(STOCK - f.am, (f.aq === undefined ? v > 0 ? 0 : 1 : f.aq) + v)); if (v > 0) delete f.hl; } } }
  else if (c.k === 'pz') { for (const f of mine) if (f.pq || f.rq || BUILDS[f.k]?.ammo) { if (c.v) f.hl = 1; else delete f.hl; } }
  else if (c.k === 'sd') { for (const e of mine) { e.hp = 0; e.q.length = 0; } }
  else if (c.k === 'pr') { const f = byId(S, c.f); if (f && f.s === sd && f.pq && UNITS[c.t]?.at === f.k && (c.n < 0 || unlocked(S, sd, c.t))) { if (c.n < 0) { for (let i = 0; i < -c.n; i++) { const j = f.pq.lastIndexOf(c.t); if (j < 0) break; if (j === 0) f.pp = 0; f.pq.splice(j, 1); } } else for (let i = 0; i < Math.min(20, c.n | 0 || 1); i++) if (f.pq.length < QUEUE) f.pq.push(c.t); else full = 1; } }
  else if (c.k === 'rp') { const f = byId(S, c.f); if (f && f.s === sd && f.pq) f.rp = !f.rp; }
  else if (c.k === 'nk' && b !== null) { const f = byId(S, c.f), at = pt(c.p); if (live(f) && f.s === sd && f.k === 'silo' && f.am > 0 && !S.bodies[b].dead) { f.am--; const T = novaTime(S, f, b, at); S.trans.push({ k: 'nova', i: S.next++, f: f.i, s: sd, b, from: f.b, fx: f.x, fy: f.y, fz: f.z, x: at.x, y: at.y, z: at.z, t: T, T }); note(S, { k: 'nova', b, x: at.x, y: at.y, z: at.z, s: sd }); } }
  // Thrusters on: against another world (o: 0) or to go round it from now on (o: 1).
  else if (c.k === 'sm') { const m = S.bodies[c.m | 0], t = S.bodies[c.t | 0]; if (m && t && m !== t && !m.dead && !t.dead && !m.smash && m.need && thrusters(S, sd, m.i) >= m.need && !(c.o && (m.orbit === t.i || inside(S, t.i, m.i)))) { const at = c.p ? pt(c.p) : { x: 0, y: 1, z: 0 }; const T = smashTime(S, m.i, t.i); m.smash = { t: t.i, s: sd, left: T, T, x: at.x, y: at.y, z: at.z }; if (c.o) { m.smash.o = 1; m.smash.d = ring(S, t.i, m); } note(S, { k: c.o ? 'orbit' : 'smash', b: m.i, to: t.i, s: sd }); } }
  else if (c.k === 'dr') { const f = byId(S, c.f); if (live(f) && f.s === sd && BUILDS[f.k]?.drill && !(f.dr > 0)) { f.dr = BUILDS[f.k].drill; note(S, { k: 'drill', b: f.b, s: sd, x: f.x, y: f.y, z: f.z }); } }
  else if (c.k === 'rs') { const f = byId(S, c.f); if (f && f.s === sd && f.rq && Object.hasOwn(TECH, c.t)) { if (c.n < 0) { const j = f.rq.lastIndexOf(c.t); if (j === 0) f.rv = 0; if (j >= 0) f.rq.splice(j, 1); } else if (f.rq.length < 8 && !techProblem(S, sd, c.t)) f.rq.push(c.t); } }
  else if (c.k === 'bm') { const m = S.bodies[c.m | 0], t = S.bodies[c.t | 0]; if (m && t && m !== t && !m.dead && !t.dead && KINDS[m.kind].crystal && poles(S, sd, m.i) >= POLES && !(m.cool > 0)) { m.cool = 240; S.trans.push({ k: 'beam', s: sd, b: t.i, from: m.i, x: 0, y: 1, z: 0, t: BEAM_SECS, T: BEAM_SECS }); note(S, { k: 'beam', b: m.i, to: t.i, s: sd }); } }
  if (full && s.bot === null) note(S, { k: 'full', s: sd });
}
// Titans do not fit in anything.
export const boards = k => UNITS[k]?.layer === 'land' && (UNITS[k].big || 1) < 2.5;
function pickUp(S, ships, l, give) {
  const room = new Map(ships.map(t => [t, UNITS[t.k].hold - t.in.length])), took = new Map(); for (const e of l) if (boards(e.k)) { let best = null, bd = 1e9; for (const t of ships) { if (room.get(t) <= 0 || (t.b !== e.b && UNITS[t.k].layer !== 'orb')) continue; const d = t.b === e.b ? chord(t, e) : 9; if (d < bd) { bd = d; best = t; } } if (!best) continue; room.set(best, room.get(best) - 1); give(e, { o: 'ld', t: best.i }); if (!took.has(best)) took.set(best, e); }
  for (const [t, e] of took) give(t, { o: 'pk', b: e.b, x: e.x, y: e.y, z: e.z });
}
// The workshop: only for the side the server marks. They are orders like any other, so everybody's war stays the same one.
function wish(S, s, c) {
  const b = c.p && S.bodies[c.p.b | 0] ? S.bodies[c.p.b | 0] : null;
  if (c.v === 'on') { if (c.x === 'freeze') S.still = c.on ? 1 : 0; else if (['money', 'fast', 'tough', 'firm'].includes(c.x)) (s.gd ||= {})[c.x] = c.on ? 1 : 0; }
  else if (c.v === 'tech') for (const t of Object.keys(TECH)) s.tech[t] = TECH_COST.length;
  else if (c.v === 'kill') { for (const i of (Array.isArray(c.u) ? c.u.slice(0, 400) : [])) { const e = byId(S, i); if (e) e.hp = 0; } }
  else if (c.v === 'out') { for (const e of S.ents) if (e.s === c.s && e.k === 'capitana') e.hp = 0; }
  else if (c.v === 'push') { const q = S.bodies[c.b | 0], T = terrain(q); if (q.dead || !q.need || !T.land) return; let n = thrusters(S, s.i, q.i); for (let k = Math.max(0, T.land.indexOf(T.main)); k < T.n && n < q.need; k += 7) if (T.land[k] === T.main && !/cabe|terreno|veta/.test(placeProblem(S, s.i, 'propulsor', q.i, T.at(k)))) { add(S, s.i, 'propulsor', q.i, T.at(k)); n++; } }
  else if (!b || b.dead) return;
  else if (c.v === 'nova') { const p = pt(c.p); S.trans.push({ k: 'nova', s: s.i, b: b.i, from: b.i, fx: p.x, fy: p.y, fz: p.z, x: p.x, y: p.y, z: p.z, t: 3, T: 3 }); }
  else if (c.v === 'add' && Object.hasOwn(DEFS, c.t) && S.sides[c.s] && !S.sides[c.s].wild) {
    const p = pt(c.p), D = DEFS[c.t], T = terrain(b); if (isB(c.t)) { add(S, c.s, c.t, b.i, D.on === 'spot' ? spotAt(S, b.i, p) || p : p); return; } if (KINDS[b.kind].gas && D.layer !== 'orb') return;
    const n = Math.max(1, Math.min(50, c.n | 0)), w = Math.ceil(Math.sqrt(n)), gap = 1.3 * (D.big || 1); for (let i = 0; i < n; i++) add(S, c.s, c.t, b.i, nearestPass(T, offset(p, (i % w - (w - 1) / 2) * gap, (Math.floor(i / w) - (w - 1) / 2) * gap, b.R), D.layer));
  }
}
function gift(S, s) {
  if (s.gd.money) { s.m = s.mMax; s.e = s.eMax; } if (!s.gd.fast) return;
  for (const e of S.ents) if (e.s === s.i && e.hp > 0) { if (e.pg < 1) { delete e.pg; e.hp = DEFS[e.k].hp; note(S, { k: 'built', s: e.s, t: e.k, b: e.b, x: e.x, y: e.y, z: e.z }); } if (e.pq?.length) e.pp = Math.max(e.pp || 0, UNITS[e.pq[0]].cost - 0.01); if (e.rq?.length) e.rv = TECH_COST[Math.min(2, s.tech[e.rq[0]] || 0)] - 0.01; if (e.ap !== undefined) e.ap = BUILDS[e.k].ammo[1] - 0.01; }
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
  for (const s of S.sides) if (s.gd && s.alive) gift(S, s);
  economy(S, dt); for (const e of S.ents) if (e.hp > 0) act(S, e, dt);
  crowd(S); travel(S, dt); worlds(S, dt);
  if (S.t % 50 === 0) S.wrecks = S.wrecks.filter(q => S.t - q.t < WRECK_SECS / TICK && !S.bodies[q.b].dead).slice(-180);
  if (S.t % 5 === 0) sight(S); if (S.wild && S.t % 50 === 0) crystals(S);
  if (!S.still) for (const s of S.sides) if (s.bot !== null && s.alive && S.t % LEVELS[s.bot].think === s.i % Math.min(5, LEVELS[s.bot].think)) think(S, s);
  bury(S);
}
// Mineral and energy come and go by the second. Everybody who builds asks at once, and if there is not enough for all, all go slower.
function economy(S, dt) {
  const need = S.sides.map(() => [0, 0]), jobs = [];
  for (const s of S.sides) { const k = S.opt.eco * (1 + (CLASSES[s.cls]?.eco || 0) + 0.2 * (s.prize || 0)); s.km = k * (1 + 0.08 * lv(s, 'mina')); s.ke = k * (1 + 0.1 * lv(s, 'energia')); s.mi = s.wild ? 0 : 10 * S.opt.eco; s.ei = s.wild ? 0 : 200 * S.opt.eco; s.mMax = 1500; s.eMax = 9000; s.up = 0; }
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
  const D = DEFS[e.k]; if (e.pg < 1 || e.hl) return null; const sd = side(S, e.s), hand = (1 + 0.12 * lv(sd, 'obras'));
  if (e.rq) { if (!e.rq.length) return null; const t = e.rq[0], cost = TECH_COST[Math.min(2, lv(sd, t))]; return { rate: D.lab * hand, go: v => { e.rv = (e.rv || 0) + v; if (e.rv >= cost) { e.rv = 0; e.rq.shift(); sd.tech[t] = lv(sd, t) + 1; note(S, { k: 'tech', s: e.s, t, n: sd.tech[t] }); } } }; }
  if (e.pq) {
    if (!e.pq.length) return null; const k = e.pq[0], U = UNITS[k]; if (S.sides[e.s].n >= roomOf(S)) return null;
    return { rate: D.br * hand * (CLASSES[sd.cls].fac?.includes(e.k) ? 1.25 : 1), go: v => { e.pp = (e.pp || 0) + v; if (e.pp >= U.cost) { e.pp = 0; e.pq.shift(); if (e.rp) e.pq.push(k); leave(S, e, k); } } };
  }
  if (D.ammo) { if (!wants(S, e)) return null; return { rate: D.ammo[2], go: v => { e.ap += v; if (e.ap >= D.ammo[1]) { e.ap = 0; e.am++; if (e.aq > 0) e.aq--; note(S, { k: 'ammo', s: e.s, t: e.k, i: e.i }); } } }; }
  if (e.rw) { const q = S.wrecks.find(z => z.i === e.rw); if (!q) { e.rw = 0; return null; } side(S, e.s).m = Math.min(side(S, e.s).mMax, side(S, e.s).m + Math.min(q.m, D.br * 1.6 * TICK)); q.m -= D.br * 1.6 * TICK; q.by = 1; if (q.m <= 0) { S.wrecks = S.wrecks.filter(z => z !== q); e.rw = 0; } return null; }
  if (!D.br || !e.bj) return null; const t = byId(S, e.bj); if (!t || t.hp <= 0) { e.bj = 0; return null; }
  if (t.pq && !(t.pg < 1) && t.hp >= DEFS[t.k].hp) { if (!t.pq.length) return null; const U = UNITS[t.pq[0]]; return { rate: D.br * hand, go: v => { t.pp = Math.min(U.cost - 0.01, (t.pp || 0) + v); } }; }
  if (BUILDS[t.k]?.ammo && !(t.pg < 1) && t.hp >= DEFS[t.k].hp) return t.hl || !wants(S, t) ? null : { rate: D.br * hand, go: v => { t.ap = Math.min(BUILDS[t.k].ammo[1] - 0.01, t.ap + v); } };
  if (t.hl && !(t.pg < 1) && t.hp >= DEFS[t.k].hp) return null;
  if (t.rq?.length && !(t.pg < 1) && t.hp >= DEFS[t.k].hp) return { rate: D.br * hand, go: v => { t.rv = Math.min(TECH_COST[Math.min(2, lv(sd, t.rq[0]))] - 0.01, (t.rv || 0) + v); } };
  const T = DEFS[t.k], done = !(t.pg < 1); if (done && t.hp >= T.hp) { e.bj = 0; return null; }
  return { rate: (done ? D.br * 0.3 : D.br) * hand, go: v => { if (!(t.pg < 1)) { t.hp = Math.min(T.hp, t.hp + v / 0.3 / T.cost * T.hp); return; } t.pg += v / T.cost; t.hp = Math.min(T.hp, t.hp + v / T.cost * T.hp * 0.9); if (t.pg >= 1) { delete t.pg; t.hp = Math.min(T.hp, t.hp); note(S, { k: 'built', s: t.s, t: t.k, b: t.b, x: t.x, y: t.y, z: t.z }); } } };
}
function leave(S, f, k) {
  const body = S.bodies[f.b], T = terrain(body), U = UNITS[k], a = rnd(S) * 2 - 1, b = rnd(S) * 2 - 1, p = nearestPass(T, offset(f, a * 2.5, b * 2.5, body.R), U.layer), u = add(S, f.s, k, f.b, p); side(S, f.s).made++; side(S, f.s).n = (side(S, f.s).n || 0) + 1;
  if (f.rl) { const { pa, ...to } = f.rl; if (pa && to.r) { const o = { o: 'pa', ...to, cx: to.x, cy: to.y, cz: to.z }; u.q.push(Object.assign(o, roam(S, u, o))); } else if (pa) u.q.push({ o: 'pa', ...to }, { o: 'pa', b: f.b, x: p.x, y: p.y, z: p.z }); else u.q.push({ o: U.w ? 'am' : 'mv', ...to }); } else if (U.w) u.q.push({ o: 'mv', b: f.b, ...nearestPass(T, offset(f, a * 5, b * 5, body.R), U.layer) }); note(S, { k: 'made', s: f.s, t: k, b: f.b, x: p.x, y: p.y, z: p.z });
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
  if (!(e.no > 0)) { let bk = 2.6 / Rb; const mr = 0.5 * (U.big || 1), far = (2.7 + (WIDEST + mr) * 2) / Rb; for (const o of blocks[e.b]) { const ox = o.x - e.x, oy = o.y - e.y; if (ox > far || ox < -far || oy > far || oy < -far) continue; const rr = (BUILDS[o.k].r + mr) / Rb, oz = o.z - e.z, a = ox * x + oy * y + oz * z; if (a < 0 || a > bk + rr) continue; const q = ox * ox + oy * oy + oz * oz - a * a; if (q > rr * rr || chord(o, p) < rr + 0.7 / Rb) continue; const cx = e.y * z - e.z * y, cy = e.z * x - e.x * z, cz = e.x * y - e.y * x, sd = ox * cx + oy * cy + oz * cz > 0 ? -1 : 1, w = 0.9 * (1 - Math.max(0, a - rr) / bk) + 0.25; x += cx * sd * w; y += cy * sd * w; z += cz * sd * w; bk = Math.max(0.4 / Rb, a); } }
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
  if (D.mine || D.boom) { if ((S.t + e.i) % 2 === 0) { const rr = (D.mine || D.boom) / R(S, e), tm = s.team, aim = e.q[0]?.o === 'at' ? e.q[0].t : 0; for (const o of onB[e.b]) if (o.hp > 0 && (!aim || o.i === aim) && side(S, o.s).team !== tm && 'gn'.includes(letter(o.k)) && !BUILDS[o.k]?.mine && chord(o, e) < rr + (isB(o.k) ? BUILDS[o.k].r / R(S, e) : 0)) { e.hp = 0; return; } } if (D.mine) return; }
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
  if (!D.plane && (S.t + e.i) % 15 === 0) { const Rb = R(S, e); if (walked && e.px !== undefined && e.pb === e.b && chord(e, { x: e.px, y: e.py, z: e.pz }) * Rb < D.spd * 0.3) e.no = (e.no || 0) + 1; else e.no = Math.max(0, (e.no || 0) - 1); e.px = e.x; e.py = e.y; e.pz = e.z; e.pb = e.b; if (e.no >= 2 && (o.o === 'mv' || o.o === 'am' || o.o === 'pa') && o.b === e.b && chord(e, o) * Rb < 5) { arrive(S, e, o, next); return; } if (e.no >= 14) { e.via = 0; if (o.r && o.o === 'pa') arrive(S, e, o, next); else next(); return; } }
  // Another world: whoever flies in orbit jumps; the rest needs a portal at both ends or a catapult.
  if (o.b !== undefined && o.b !== e.b && o.o !== 'at') { if (S.bodies[o.b].dead) { next(); return; } cross(S, e, o, dt, next); return; }
  if (o.o === 'mv') { e.tg = 0; if (go(S, e, o, dt)) { if (D.hold && e.in.length) unload(S, e); next(); if (s.bot === null && !e.q.length) e.hd = 1; } }
  else if (o.o === 'pk') { let w = null, bd = 1e9; for (const z of onB[e.b]) if (z.hp > 0 && z.s === e.s && z.q[0]?.o === 'ld' && z.q[0].t === e.i) { const d = chord(z, e); if (d < bd) { bd = d; w = z; } } if (!w || e.in.length >= D.hold) { next(); return; } if (bd * R(S, e) > 1.8) go(S, e, w, dt, 1.2); }
  else if (o.o === 'uc') { if (e.k !== 'capitana') { next(); return; } if (chord(e, o) * R(S, e) > BURST.rng) { if (go(S, e, o, dt, BURST.rng - 0.5)) next(); return; } if (e.bc > 0) return; if (s.e < BURST.e) { if (s.bot === null) note(S, { k: 'noburst', s: e.s }); next(); return; } s.e -= BURST.e; e.bc = BURST.cd; e.fx = o.x - e.x; e.fy = o.y - e.y; e.fz = o.z - e.z; note(S, { k: 'shot', fx: 'burst', b: e.b, s: e.s, i: e.i, x: e.x, y: e.y, z: e.z, tx: o.x, ty: o.y, tz: o.z, big: BURST.r, up: 'g' }); S.trans.push({ k: 'shell', s: e.s, b: e.b, x: o.x, y: o.y, z: o.z, t: 0.7, dmg: BURST.dmg * boost(s, 'capitana'), r: BURST.r, hit: 'gn' }); next(); }
  else if (o.o === 'rm') { const q = e.rw ? S.wrecks.find(z => z.i === e.rw) : null; if (q) return; let w = null, bd = 1e9; for (const z of S.wrecks) { if (z.b !== e.b || chord(z, o) * R(S, e) > o.r) continue; const d = chord(z, e); if (d < bd) { bd = d; w = z; } } if (!w) { next(); return; } if (bd * R(S, e) > 3) { if (go(S, e, w, dt, 2.6) && chord(w, e) * R(S, e) > 4) w.m = Math.min(w.m, 0.01); return; } e.rw = w.i; }
  else if (o.o === 'pa' && D.br) { if ((S.t + e.i) % 10 === 0 && chores(S, e)) return; if (go(S, e, o, dt)) arrive(S, e, o, next); }
  else if (o.o === 'am' || o.o === 'pa') { const W = D.w?.[0]; if (!W) { if (go(S, e, o, dt)) arrive(S, e, o, next); return; } if ((S.t + e.i) % 4 === 0 || !e.tg) { const t = prey(S, e, W, Math.max(W.rng, D.vis)); e.tg = t ? t.i : 0; } const t = e.tg && byId(S, e.tg); if (t && t.hp > 0 && !(o.cx !== undefined && chord(t, { x: o.cx, y: o.cy, z: o.cz }) * R(S, e) > o.r + W.rng + 4)) fight(S, e, t, W, dt); else { e.tg = 0; if (go(S, e, o, dt)) arrive(S, e, o, next); } }
  else if (o.o === 'at') { const t = byId(S, o.t); if (!t || t.hp <= 0 || !enemies(S, e.s, t.s) || (!D.boom && !canHit(e.k, t.k))) { next(); return; } if (t.b !== e.b) { cross(S, e, { b: t.b, x: t.x, y: t.y, z: t.z }, dt, next); return; } e.tg = t.i; const W = D.w?.find(q => q.hit.includes(letter(t.k))) || D.w?.[0]; if (D.boom) { go(S, e, t, dt, 0.2); return; } if (!W) { next(); return; } if (D.plane) pass(S, e, t, W.rng, dt); else if (chord(t, e) * R(S, e) > W.rng * 0.92 + (isB(t.k) ? BUILDS[t.k].r : 0) && go(S, e, t, dt)) { if (s.bot === null) note(S, { k: 'far', s: e.s, b: t.b, x: t.x, y: t.y, z: t.z }); next(); } }
  else if (o.o === 'bd') build(S, e, o, dt, next);
  else if (o.o === 'as') { const t = byId(S, o.t); if (!t || t.hp <= 0 || t.b !== e.b) { next(); return; } const reach = 2.6 + (isB(t.k) ? BUILDS[t.k].r : 0); if (chord(t, e) * R(S, e) > reach) { e.bj = 0; go(S, e, t, dt); } else { e.bj = !isB(t.k) && t.bj ? t.bj : t.i; if (isB(t.k) && !(t.pg < 1) && t.hp >= DEFS[t.k].hp && (s.bot !== null || !(t.rq || BUILDS[t.k].ammo)) && !t.rq?.length && !(BUILDS[t.k].ammo && wants(S, t)) && (!t.pq || (s.bot !== null && (!t.pq.length || s.n >= roomOf(S) || S.t % 600 === e.i % 600)))) { e.bj = 0; next(); } else if (s.bot !== null && !isB(t.k) && !t.bj && t.hp >= DEFS[t.k].hp) { e.bj = 0; next(); } } }
  else if (o.o === 'ld') { const t = byId(S, o.t); if (!t || t.hp <= 0 || t.in.length >= UNITS[t.k].hold) { next(); return; } if (t.tr || t.b !== e.b) { if (t.q[0]?.o !== 'pk' || t.q[0].b !== e.b) next(); return; } if (go(S, e, t, dt, 1.6) || chord(t, e) * R(S, e) < 2.2) { t.in.push([e.k, e.hp]); note(S, { k: 'aboard', i: e.i, t: e.k, s: e.s, b: e.b, to: t.i }); e.hp = 0; e.gone = 1; } }
  else next();
}
function arrive(S, e, o, next) { next(); if (o.o === 'pa') e.q.push(o.cx === undefined ? o : Object.assign(o, roam(S, e, o))); }
// Where to go next when guarding a whole area (o: its centre cx, cy, cz and its radius r; twice the world's is all of it). The places are always the same
// few for that area, so that a hundred walkers share their ways.
function roam(S, e, o) {
  const body = S.bodies[o.b], T = terrain(body), Rb = body.R, way = ways(UNITS[e.k]), c = { x: o.cx, y: o.cy, z: o.cz }, n = Math.max(6, Math.min(48, Math.floor(o.r * o.r / 40))), here = e.b === o.b;
  for (let i = 0; i < 12; i++) {
    let h = Math.imul(Math.floor(rnd(S) * n) + 1, 0x9e3779b1), p = null; const u = () => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((h ^ (h >>> 13)) >>> 0) / 2147483648 - 1; };
    for (let j = 0; j < 40 && !p; j++) { const x = u(), y = u(), z = o.r > Rb * 0.8 ? u() : 0, l = x * x + y * y + z * z; if (l > 1 || l < 0.01) continue; const q = z ? norm({ x, y, z }) : offset(c, x * o.r, y * o.r, Rb); if (chord(q, c) * Rb <= o.r) p = q; }
    if (!p) continue; const a = rnd(S) * 6 - 3, b = rnd(S) * 6 - 3; p = nearestPass(T, offset(p, a, b, Rb), way); const shore = here ? reach(T, e, p, way) : -1; if (shore >= 0) p = { x: T.x[shore], y: T.y[shore], z: T.z[shore] }; if (here && i < 11 && chord(p, e) * Rb < Math.min(8, o.r * 0.6)) continue; return { x: p.x, y: p.y, z: p.z };
  }
  return here ? { x: e.x, y: e.y, z: e.z } : c;
}
// Whether a builder can get near enough to raise something there (another island, or water for one on foot, is out of reach). One that is in another world will see.
export function gets(S, e, b, p, k) { if (e.b !== b) return true; const T = terrain(S.bodies[b]), h = reach(T, e, p, ways(UNITS[e.k])); return h < 0 || chord({ x: T.x[h], y: T.y[h], z: T.z[h] }, p) * S.bodies[b].R < 2 + BUILDS[k].r; }
// Builders that are putting their hands to something, and how much it goes forward a second with them.
export function helped(S, t) { const sd = side(S, t.s), hand = 1 + 0.12 * lv(sd, 'obras'); let n = 0, rate = 0; for (const e of S.ents) if (e.bj === t.i && e.hp > 0 && DEFS[e.k].br && !isB(e.k)) { n++; rate += DEFS[e.k].br * hand; } return { n, rate }; }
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
    if (W && (S.t + e.i) % 8 === 0 && !e.tg && e.st !== 1 && e.st !== 2 && !(e.hd && !FIGHTERS.includes(e.k))) { const t = prey(S, e, W, e.hd ? 12 : D.vis); if (t) e.tg = t.i; } const t = e.tg && byId(S, e.tg), post = { x: e.ax, y: e.ay, z: e.az }; if (t && t.hp > 0 && t.b === e.b && chord(e, post) * R(S, e) < (e.hd ? 12 : 22)) { e.rest = 0; pass(S, e, t, W.rng, dt); return; } e.tg = 0;
    const d = chord(e, post) * R(S, e); if (d < (e.rest ? 3 : 0.7)) { e.rest = 1; return; } e.rest = 0; steer(S, e, post.x - e.x, post.y - e.y, post.z - e.z, d > 9 ? D.spd : Math.min(D.spd * 0.98, 0.8 + d * 1.1), dt); return; }
  if (!W || e.k === 'capitana' || e.st) return;
  if (e.tg) { const t = byId(S, e.tg); if (!t || t.hp <= 0 || t.b !== e.b || (e.hx !== undefined && chord(e, { x: e.hx, y: e.hy, z: e.hz }) * R(S, e) > (e.hd ? 3.5 : 11))) { e.tg = 0; } else { fight(S, e, t, W, dt); return; } }
  if ((S.t + e.i) % 8 === 0) { const t = prey(S, e, W, Math.min(D.vis, W.rng + (e.hd ? 1.5 : 4))); if (t) { if (e.hx === undefined) { e.hx = e.x; e.hy = e.y; e.hz = e.z; } e.tg = t.i; return; } }
  if (e.hx !== undefined && go(S, e, { x: e.hx, y: e.hy, z: e.hz }, dt, 1)) { delete e.hx; delete e.hy; delete e.hz; }
}
function build(S, e, o, dt, next) {
  if (o.t) { const t = byId(S, o.t); if (!t || t.hp <= 0 || !(t.pg < 1)) { e.bj = 0; next(); return; } e.bj = t.i; return; }
  const B = BUILDS[o.k], reach = 2.4 + B.r + (UNITS[e.k].layer === 'orb' ? 3 : 0), d = chord(e, o) * R(S, e); if (d > reach) { if (go(S, e, o, dt, reach - 0.2) && chord(e, o) * R(S, e) > reach + 1.5) { if (e.s < MAX_SIDES && side(S, e.s).bot === null) note(S, { k: 'far', s: e.s, b: e.b, x: o.x, y: o.y, z: o.z }); next(); } return; }
  // Somebody else already started it: help.
  const same = S.ents.find(q => q.b === e.b && q.k === o.k && q.s === e.s && q.hp > 0 && q.pg < 1 && chord(q, o) * R(S, e) < 0.6); if (same) { o.t = same.i; return; }
  // A friend finished it while this one was coming: nothing left to do here.
  if (S.ents.some(q => q.b === e.b && q.k === o.k && q.s === e.s && q.hp > 0 && chord(q, o) * R(S, e) < 0.6)) { next(); return; }
  if (placeProblem(S, e.s, o.k, e.b, o)) {
    // Somebody took the place while it was coming: the nearest one that is still free, once.
    if (e.s < MAX_SIDES && side(S, e.s).bot === null && !o.alt) { const q = fitPlace(S, e.s, o.k, e.b, o, planned(S, e.s, e.b, (_, z) => z === o || (z.k === o.k && z.x === o.x && z.y === o.y)), 5); if (q) { const { x, y, z } = o; for (const w of S.ents) if (w.s === e.s && w.b === e.b) for (const m of w.q) if (m.o === 'bd' && m.k === o.k && m.x === x && m.y === y && m.z === z) { m.x = q.x; m.y = q.y; m.z = q.z; m.alt = 1; } return; } }
    if (e.s < MAX_SIDES) note(S, { k: 'noplace', s: e.s, t: o.k }); next(); return; }
  if (o.k === 'extractor2') { const old = S.ents.find(q => q.b === e.b && q.k === 'extractor' && q.s === e.s && q.hp > 0 && chord(q, o) * R(S, e) < 1); if (old) { old.hp = 0; old.gone = 1; } }
  const t = add(S, e.s, o.k, e.b, o, 0.001); t.bt = S.t; o.t = t.i; e.bj = t.i;
}
// Where each world is right now: the same circles the page draws (orbital-world.js, round), with a sine of our own so that it comes out the same everywhere.
const TAU = 6.283185307179586, sine = a => { a -= TAU * Math.floor((a + TAU / 2) / TAU); const q = a * a; return a * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156)))))); };
export function bodyAt(S, i) { const b = S.bodies[i], d = b.dist || 0, a = i * 2.17 + S.t * TICK * 0.35 / Math.sqrt(Math.max(60, d)), p = b.orbit === null || b.orbit === undefined ? { x: 0, y: 0, z: 0 } : bodyAt(S, b.orbit); return { x: p.x + sine(a + TAU / 4) * d, y: p.y + sine(a + i) * d * 0.12, z: p.z + sine(a) * d }; }
// From surface to surface, and how many things are in the way: the star and the worlds one has to go round.
function span(S, a, b) {
  const p = bodyAt(S, a), q = bodyAt(S, b), D = chord(p, q), ux = (q.x - p.x) / (D || 1), uy = (q.y - p.y) / (D || 1), uz = (q.z - p.z) / (D || 1); let turns = 0; const inWay = (c, r) => { const k = (c.x - p.x) * ux + (c.y - p.y) * uy + (c.z - p.z) * uz; if (k > 0 && k < D && chord(c, { x: p.x + ux * k, y: p.y + uy * k, z: p.z + uz * k }) < r) turns++; };
  if (S.star) inWay({ x: 0, y: 0, z: 0 }, S.star * 1.2); for (const o of S.bodies) if (o.i !== a && o.i !== b && !o.dead) inWay(bodyAt(S, o.i), o.R * 1.2); return { d: Math.max(10, D - S.bodies[a].R - S.bodies[b].R), turns };
}
// Seconds from one world to another: half the way pushing and half braking, going up and coming down, and a longer way round when something is in between.
// The quick ships (k) get there before the heavy ones.
export function trip(S, a, b, k = 'lanzadera') { const { d, turns } = span(S, a, b), v = Math.max(0.75, Math.min(1.5, Math.sqrt(5.6 / (UNITS[k]?.spd || 5.6)))); return Math.round(Math.max(9, Math.min(60, 4 + 2 * Math.sqrt(d / 3.4) * v * (1 + 0.18 * Math.min(2, turns)))) * 10) / 10; }
export function novaTime(S, f, b, at) { if (f.b === b) return Math.round((9 + Math.min(16, chord(f, at) * S.bodies[b].R * 0.09)) * 10) / 10; const { d, turns } = span(S, f.b, b); return Math.round(Math.max(16, Math.min(45, 7 + 2 * Math.sqrt(d / 4.2) * (1 + 0.18 * Math.min(2, turns)))) * 10) / 10; }
// A moon first turns, until its engines push the right way, and then it falls: the further and the bigger, the longer.
export const TURN_SECS = 9;
export function smashTime(S, m, t) { const { d } = span(S, m, t); return Math.round(Math.max(40, Math.min(90, TURN_SECS + 14 + 2 * Math.sqrt(d / 0.9) + S.bodies[m].R * 0.2)) * 10) / 10; }
function cross(S, e, o, dt, next) {
  const U = UNITS[e.k], s = side(S, e.s);
  if (U.layer === 'orb') { const T1 = trip(S, e.b, o.b, e.k); e.tr = { to: o.b, t: T1, T: T1, from: e.b, x: o.x, y: o.y, z: o.z }; return; }
  if (U.layer !== 'land') { next(); return; }
  if (!e.via || !live(byId(S, e.via)) || byId(S, e.via).b !== e.b) { let best = null, bd = 1e9; for (const q of S.ents) { if (q.b !== e.b || !live(q) || side(S, q.s).team !== s.team || (q.k !== 'portal' && q.k !== 'catapulta')) continue; if (q.k === 'portal' && !S.ents.some(z => z.k === 'portal' && z.b === o.b && live(z) && side(S, z.s).team === s.team)) continue; const d = chord(q, e) * (q.k === 'portal' ? 0.5 : 1); if (d < bd) { bd = d; best = q; } } if (!best) { if (e.s < MAX_SIDES && s.bot === null) note(S, { k: 'noway', s: e.s }); e.via = 0; next(); return; } e.via = best.i; }
  const v = byId(S, e.via); if (chord(v, e) * R(S, e) > 2.4) { go(S, e, v, dt, 2); return; } if (s.dark) return;
  if (v.k === 'portal') { if (s.e < PORTAL_COST) return; let z = null, bd = 1e9; for (const q of S.ents) if (q.k === 'portal' && q.b === o.b && live(q) && side(S, q.s).team === s.team) { const d = chord(q, o); if (d < bd) { bd = d; z = q; } } if (!z) { e.via = 0; return; } s.e -= PORTAL_COST; note(S, { k: 'warp', b: e.b, x: e.x, y: e.y, z: e.z }); const T = terrain(S.bodies[z.b]), p = nearestPass(T, offset(z, rnd(S) * 4 - 2, rnd(S) * 4 - 2, S.bodies[z.b].R), 'land'); e.b = z.b; e.x = p.x; e.y = p.y; e.z = p.z; e.via = 0; note(S, { k: 'warp', b: e.b, x: p.x, y: p.y, z: p.z }); return; }
  if (s.e < CATAPULT_COST || (v.fire || 0) > S.t) return; v.fire = S.t + 6; s.e -= CATAPULT_COST; const T = terrain(S.bodies[o.b]), p = nearestPass(T, o, 'land'), T1 = Math.max(9, trip(S, e.b, o.b) * 0.7); e.tr = { to: o.b, t: T1, T: T1, from: e.b, pod: 1, x: p.x, y: p.y, z: p.z }; e.via = 0; note(S, { k: 'launch', b: e.b, x: v.x, y: v.y, z: v.z });
}
function unload(S, e) { const T = terrain(S.bodies[e.b]); e.in.forEach(([k, hp], i) => { const p = nearestPass(T, offset(e, (i % 4) * 1.4 - 2, Math.floor(i / 4) * 1.4 - 1, R(S, e)), 'land'), u = add(S, e.s, k, e.b, p); u.hp = hp; note(S, { k: 'ashore', i: u.i, from: e.i, b: e.b, n: i }); }); e.in = []; note(S, { k: 'land', b: e.b, x: e.x, y: e.y, z: e.z }); }
// What each kind of unit takes from the others and what it costs to lose: only kept for a bot that learns from it (A.did, A.by, A.gone).
function tally(S, s, k, o, v) { const a = side(S, s)?.ai, b = side(S, o.s)?.ai; if (!a?.did && !b?.did) return; v *= (o.k === 'capitana' ? 9000 : DEFS[o.k].cost) / DEFS[o.k].hp; if (a?.did) { a.did[k] = (a.did[k] || 0) + v; a.dt += v; } if (b?.did) b.by[k] = (b.by[k] || 0) + v; }
function shoot(S, e, W, t) {
  const dmg = W.dmg * boost(side(S, e.s), e.k);
  note(S, { k: 'shot', fx: W.fx, b: e.b, s: e.s, i: e.i, x: e.x, y: e.y, z: e.z, tx: t.x, ty: t.y, tz: t.z, big: W.spl, up: letter(t.k), from: letter(e.k), dmg: W.dmg });
  // Artillery and bombs take a while to fall and hit the place, not the target.
  if (W.fx === 'arc' || W.fx === 'bomb' || W.fx === 'cruise') { S.trans.push({ k: 'shell', s: e.s, b: e.b, x: t.x, y: t.y, z: t.z, t: W.fx === 'arc' ? 1.8 : W.fx === 'cruise' ? 2.6 : 0.6, dmg, r: W.spl, hit: W.hit, from: e.k }); return; }
  if (W.spl) splash(S, e.s, e.b, t, W.spl, dmg, W.hit, e.k); else hurt(S, t, dmg, e.s, e.k);
}
function splash(S, s, b, p, r, dmg, hit, k) { const Rb = S.bodies[b].R, tm = side(S, s).team; for (const o of onB[b] || S.ents) { if (o.b !== b || o.hp <= 0 || o.tr || side(S, o.s).team === tm || !hit.includes(letter(o.k))) continue; const d = chord(o, p) * Rb - (isB(o.k) ? BUILDS[o.k].r : 0); if (d < r) hurt(S, o, dmg * (d < r * 0.4 ? 1 : 0.55), s, k); } }
// A Comandante has thick plates: one big shot does not go in whole, so twenty five snipers do not end a war with one volley. Titans go through.
const PLATE = 220;
function hurt(S, o, dmg, s, k) { if (o.hp <= 0) return; const gd = side(S, o.s).gd; if (gd) { if (gd.tough) return; if (gd.firm) dmg *= 0.35; } if (o.k === 'capitana' && k && dmg > PLATE && UNITS[k]?.tier !== 3) dmg = PLATE + (dmg - PLATE) * 0.3; dmg *= (o.pg < 1 ? 1.4 : 1) / boost(side(S, o.s), o.k); if (k && o.s !== CRYSTAL) tally(S, s, k, o, Math.min(dmg, o.hp)); o.hp -= dmg; if (o.hp <= 0) { const k = side(S, s); if (k) k.kills++; side(S, o.s).lost++; o.by = s; } }
// Nobody stands on top of anybody (within a layer and a cell or its neighbours), nor inside a building. Who is squeezing out of a jam is let through.
// The widest building there is: what is further than that needs no closer look.
const WIDEST = Math.max(...Object.values(BUILDS).map(B => B.r || 0));
function crowd(S) {
  const grid = new Map(); for (const e of S.ents) { if (e.hp <= 0 || isB(e.k) || e.tr) continue; const T = terrain(S.bodies[e.b]), k = e.b * 1e6 + T.cell(e); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(e); }
  for (const e of S.ents) {
    if (e.hp <= 0 || isB(e.k) || e.tr || (S.t + e.i) % 2) continue; const body = S.bodies[e.b], T = terrain(body), c = T.cell(e), U = UNITS[e.k], L = U.layer, W = ways(U), r = 0.5 * (U.big || 1), soft = e.no > 0 ? 0.12 : 1; let px = 0, py = 0, pz = 0;
    for (let i = -1; i < NB; i++) { const q = i < 0 ? c : T.nb[c * NB + i]; if (q < 0) continue; const l = grid.get(e.b * 1e6 + q); if (l) for (const o of l) { if (o === e || UNITS[o.k].layer !== L) continue; const m = (r + 0.5 * (UNITS[o.k].big || 1)) / body.R, d = chord(o, e); if (d >= m) continue; if (d < 1e-7) { px += (e.i % 3 - 1) * 1e-4; py += 1e-4; continue; }
      // Whoever stands still makes way for whoever walks.
      const f = (m - d) / d * (e.mv && !o.mv ? 0.12 : !e.mv && o.mv ? 0.42 : 0.28) * soft; px += (e.x - o.x) * f; py += (e.y - o.y) * f; pz += (e.z - o.z) * f; } }
    if (DOM[W]) { const tm = side(S, e.s).team; const far = (WIDEST * 0.92 + r * 0.7) / body.R; for (const o of blocks[e.b]) { const dx = e.x - o.x, dy = e.y - o.y; if (dx > far || dx < -far || dy > far || dy < -far) continue; const B = BUILDS[o.k], m = (B.r * 0.92 + r * 0.7) / body.R; const d = chord(o, e); if (d >= m || d < 1e-7) continue; const wall = side(S, o.s).team !== tm && B.wall, f = (m - d) / d * (wall ? 0.9 : e.no > 0 ? 0.03 : 0.3); if (wall && e.no > 1 && DEFS[e.k].w) e.tg = o.i; px += dx * f; py += (e.y - o.y) * f; pz += (e.z - o.z) * f; } }
    if (px || py || pz) { const x = e.x, y = e.y, z = e.z; e.x += px; e.y += py; e.z += pz; norm(e); if (!passable(T, T.cell(e), W)) { e.x = x; e.y = y; e.z = z; } }
  }
}
function travel(S, dt) {
  for (const e of S.ents) if (e.tr && e.hp > 0) { const q = e.tr; if (S.bodies[q.to].dead) { if (S.bodies[q.from].dead) e.hp = 0; else { e.b = q.from; delete e.tr; e.q = []; } continue; } if ((q.t -= dt) <= 0) { e.b = q.to; if (q.pod) { e.x = q.x; e.y = q.y; e.z = q.z; note(S, { k: 'land', b: e.b, x: e.x, y: e.y, z: e.z }); } else { e.x = q.x; e.y = q.y; e.z = q.z; } delete e.tr; } }
  for (const m of S.trans) {
    m.t -= dt; if (S.bodies[m.b].dead) { m.done = 1; continue; } if (m.t > 0) continue; m.done = 1;
    if (m.k === 'shell') { splash(S, m.s, m.b, m, m.r, m.dmg, m.hit, m.from); note(S, { k: 'boom', b: m.b, x: m.x, y: m.y, z: m.z, r: m.r }); }
    // The wall of air of a nuclear missile: it runs over the ground and strikes each one when it gets there, less the further it goes.
    else if (m.k === 'shock') { const Rb = S.bodies[m.b].R, to = Math.min(NOVA.r, m.d + NOVA.wave * TICK); for (const o of S.ents) { if (o.b !== m.b || o.hp <= 0 || o.tr) continue; const d = chord(o, m) * Rb; if (d >= m.d && d < to) { const k = 1 - (d - NOVA.core) / (NOVA.r - NOVA.core); hurt(S, o, NOVA.dmg * (0.04 + 0.42 * k * k), m.s); } } m.d = to; if (to < NOVA.r) { m.t = TICK; m.done = 0; } }
    else if (m.k === 'beam') shatter(S, m.b, 'beam');
    else if (m.k === 'nova') {
      const Rb = S.bodies[m.b].R, tm = side(S, m.s).team, g = S.ents.find(e => e.k === 'paraguas' && e.b === m.b && live(e) && e.am > 0 && side(S, e.s).team !== tm && chord(e, m) * Rb < BUILDS.paraguas.shield); if (g) { g.am--; note(S, { k: 'saved', b: m.b, x: m.x, y: m.y, z: m.z, s: g.s, gx: g.x, gy: g.y, gz: g.z }); continue; }
      note(S, { k: 'blast', b: m.b, x: m.x, y: m.y, z: m.z, r: NOVA.r, core: NOVA.core }); S.trans.push({ k: 'shock', s: m.s, b: m.b, x: m.x, y: m.y, z: m.z, t: TICK, d: NOVA.core }); (S.bodies[m.b].nukes ||= []).push([m.x, m.y, m.z, S.t]); if (S.bodies[m.b].nukes.length > 8) S.bodies[m.b].nukes.shift(); for (const o of S.ents) { if (o.b !== m.b || o.hp <= 0 || o.tr) continue; const d = chord(o, m) * Rb; if (d < NOVA.core) { hurt(S, o, NOVA.dmg, m.s); o.vap = 1; if (o.hp > 0 && !(UNITS[o.k]?.tier === 3) && !side(S, o.s).gd?.tough) { o.hp = 0; o.by = m.s; side(S, m.s).kills++; side(S, o.s).lost++; } } }
      for (const q of S.wrecks) if (q.b === m.b && chord(q, m) * Rb < NOVA.core) q.m = 0; S.wrecks = S.wrecks.filter(q => q.m > 0);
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
    b.fell = [m.t, m.x, m.y, m.z]; shatter(S, b.i, 'smash'); if (breaks(b, t)) { shatter(S, t.i, 'smash'); continue; } const r = b.R * CRATER; (t.scars ||= []).push([m.x, m.y, m.z, r / t.R]); note(S, { k: 'crater', b: t.i, x: m.x, y: m.y, z: m.z, r });
    // Nobody under it lives; around, the wall of fire takes nearly everything; and the ground shakes in the whole world.
    for (const e of S.ents) if (e.b === t.i && !e.tr && e.hp > 0) { const d = chord(e, m) * t.R, orb = UNITS[e.k]?.layer === 'orb'; if (d < r * 1.5) { e.hp = 0; side(S, e.s).lost++; } else if (orb) continue; else if (d < r * 3) hurt(S, e, 7000 * (1 - (d - r * 1.5) / (r * 1.5)) + 400, m.s); else if (!isB(e.k)) hurt(S, e, 90, m.s); }
    S.wrecks = S.wrecks.filter(q => q.b !== t.i || chord(q, m) * t.R > r * 1.5);
  }
  for (const e of S.ents) if (e.dr > 0 && e.hp > 0 && !S.bodies[e.b].dead && (e.dr -= dt) <= 0) shatter(S, e.b, 'drill');
}
function shatter(S, i, how) { const b = S.bodies[i]; if (b.dead) return; b.dead = true; b.smash = null; note(S, { k: 'shatter', b: i, how }); for (const e of S.ents) if (e.b === i && !e.tr && e.hp > 0) { e.hp = 0; side(S, e.s).lost++; } for (const o of S.bodies) if (o.smash?.t === i) o.smash = null; S.wrecks = S.wrecks.filter(q => q.b !== i); }
function sight(S) {
  // Each team sees what is within sight of any of its own; radars feel further. Submarines only show up close.
  const teams = [...new Set(S.sides.filter(s => !s.wild && s.alive).map(s => s.team))], eyes = new Map(); for (const e of S.ents) { if (e.hp <= 0) continue; e.vis = 0; if (e.tr || e.pg < 1) continue; const s = side(S, e.s); if (s.wild) continue; const D = DEFS[e.k], k = s.team * 100 + e.b; let l = eyes.get(k); if (!l) eyes.set(k, l = []); l.push([e, eyesight(S, e, Math.max(D.vis || 6, D.radar && !(D.up && s.dark) ? D.radar : 0)), D.vis || 6]); }
  for (const tm of teams) for (const b of S.bodies) { const l = eyes.get(tm * 100 + b.i); if (!l) continue; const bit = 1 << tm; for (const o of onB[b.i] || S.ents) { if (o.b !== b.i || o.hp <= 0) continue; if (side(S, o.s).team === tm) { o.vis |= bit; continue; } const cap = isB(o.k) ? (BUILDS[o.k].mine ? 4 : 1e9) : UNITS[o.k].layer === 'sub' ? 9 : 1e9; for (let i = 0; i < l.length; i++) { const q = l[i], e = q[0], m = (q[1] < cap ? q[1] : cap) / b.R + 1e-6, x = e.x - o.x, y = e.y - o.y; if (x > m || x < -m || y > m || y < -m) continue; if (chord(e, o) * b.R < Math.min(q[1], cap)) { o.vis |= bit; break; } } } }
}
function crystals(S) {
  // Each nest keeps a few by its side and, more and more as time goes by, sends them at the nearest thing built.
  const mins = (S.t - S.t0) * TICK / 60, wild = S.ents.filter(e => e.s === CRYSTAL && e.hp > 0); for (const n of wild) { if (n.k !== 'nido' || (S.t + n.i * 50) % 300) continue; const own = wild.filter(e => e.b === n.b && !isB(e.k) && chord(e, n) * R(S, n) < 12); if (own.length < 4 + Math.min(8, Math.floor(mins * 0.5 * S.wild)) && wild.length < 160) { const k = mins > 8 && rnd(S) < 0.25 ? 'quebrador' : 'roedor', T = terrain(S.bodies[n.b]); add(S, CRYSTAL, k, n.b, nearestPass(T, offset(n, rnd(S) * 4 - 2, rnd(S) * 4 - 2, R(S, n)), 'land')); }
    if (mins > 4 && rnd(S) < 0.12 * S.wild) { let t = null, bd = 1e9; for (const o of S.ents) { if (o.b !== n.b || o.s === CRYSTAL || o.hp <= 0 || !isB(o.k)) continue; const d = chord(o, n); if (d < bd) { bd = d; t = o; } } if (t && bd * R(S, n) < 60) for (const e of own) if (!e.q.length) e.q.push({ o: 'am', b: n.b, x: t.x, y: t.y, z: t.z }); } }
}
// A side without its Comandante is out, and everything of it goes with her.
function fall(S, s) { if (!s.alive) return; s.alive = false; s.out = S.t; for (const e of S.ents) if (e.s === s.i && e.hp > 0) e.hp = 0; note(S, { k: 'out', s: s.i }); }
function bury(S) {
  const caps = new Set(), all = S.opt.win === 'todo'; for (const s of S.sides) s.n = 0; let dead = false; for (const e of S.ents) { if (e.hp <= 0) { dead = true; continue; } if (e.k === 'capitana' || (all && (isB(e.k) ? !BUILDS[e.k].mine && !BUILDS[e.k].wall : UNITS[e.k].br))) caps.add(e.s); else if (all && e.in) caps.add(e.s); else if (e.in) { for (const [k] of e.in) if (k === 'capitana') caps.add(e.s); } if (!isB(e.k)) side(S, e.s).n++; }
  for (const e of S.ents) if (e.k === 'capitana' && e.hp <= 0 && !e.gone && S.opt.bounty && e.by !== undefined && e.by !== CRYSTAL && enemies(S, e.by, e.s)) { side(S, e.by).prize = (side(S, e.by).prize || 0) + 1; note(S, { k: 'prize', s: e.by }); }
  for (const s of S.sides) if (!s.wild && s.alive && !caps.has(s.i)) { fall(S, s); if (S.opt.win === 'subita') for (const o of S.sides) if (!o.wild && o.team === s.team) fall(S, o); }
  if (dead || S.ents.some(e => e.hp <= 0)) { for (const e of S.ents) if (e.hp <= 0 && !e.gone) { note(S, { k: 'die', i: e.i, t: e.k, s: e.s, b: e.b, x: e.x, y: e.y, z: e.z, tr: e.tr ? 1 : 0 }); const D = DEFS[e.k], B = D.blast, ai = side(S, e.s)?.ai; if (ai?.did) { ai.gone[e.k] = (ai.gone[e.k] || 0) + D.cost; ai.gt += D.cost; } const body = S.bodies[e.b], left = D.cost * (e.scrap ? 0.6 : WRECK) * (e.pg < 1 ? e.pg : 1); if (!e.tr && !e.vap && !body.dead && !KINDS[body.kind].gas && !D.boom && !D.mine && !D.wild && left >= 14 && e.k !== 'capitana') S.wrecks.push({ i: S.next++, b: e.b, x: e.x, y: e.y, z: e.z, fx: e.fx, fy: e.fy, fz: e.fz, m: left, k: e.k, t: S.t, s: e.s }); if (B && !(e.pg < 1) && !S.bodies[e.b].dead) S.trans.push({ k: 'shell', s: isB(e.k) && !D.mine ? CRYSTAL : e.s, b: e.b, x: e.x, y: e.y, z: e.z, t: 0.2, dmg: B[0], r: B[1], hit: 'gn', from: e.k }); } S.ents = S.ents.filter(e => e.hp > 0); }
  const left = [...new Set(S.sides.filter(s => !s.wild && s.alive).map(s => s.team))]; if (left.length <= 1 && S.sides.length > 2 && !S.over) { S.over = { team: left.length ? left[0] : -1, t: S.t }; note(S, { k: 'over', team: S.over.team }); }
}

// ---------------- Bots ----------------
// A bot plays with the same orders as a person and only knows what its side has seen (A.mem). Every so often (LEVELS.think) it looks, spends, makes and
// fights. The four levels share the head; what changes is how often it thinks, how much it gets out of the ground, how many of its ideas it uses and how
// bold it is. Nothing here may depend on the machine: ties go by number and chance comes from rnd(S).
// What is left of the winner when both spend the same, from -9 to 9 (node tools/orbital-sim/duelos.mjs tabla: make it again when a unit changes).
export const COUNTER = Object.freeze({soldado:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,enjambre:6,bastion:-8,rodador:-7,ascua:-7,coloso:-7,coronel:-5,trueno:5,titan:-9,behemot:-8},enjambre:{erizo:9,halcon:9,gavilan:9,ancla:-9,lanza:-9,eclipse:-9,soldado:-6,bastion:-9,tirador:-1,rodador:-8,ascua:-8,coloso:-8,coronel:-7,trueno:5,moscardon:-7,condor:-6,albatros:-7,titan:-9,behemot:-9,tormenta:-8},bastion:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,soldado:8,enjambre:9,tirador:-3,rodador:7,ascua:7,coloso:-3,coronel:5,trueno:9,titan:-6,behemot:-4},tirador:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,enjambre:1,bastion:3,rodador:5,ascua:7,coloso:-4,coronel:6,trueno:9,titan:-4,behemot:-3},rodador:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,soldado:7,enjambre:8,bastion:-7,tirador:-5,ascua:-3,coloso:-5,coronel:-2,trueno:5,titan:-8,behemot:-5},erizo:{soldado:-9,enjambre:-9,bastion:-9,tirador:-9,rodador:-9,ascua:-9,coloso:-9,coronel:-9,trueno:-9,halcon:9,gavilan:9,pirana:-9,delfin:-9,narval:-9,mantarraya:-9,ancla:-9,lanza:-9,titan:-9,behemot:-9,eclipse:-9,leviatan:-9,condor:3,albatros:-2},ascua:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,soldado:7,enjambre:8,bastion:-7,tirador:-7,rodador:3,coloso:-6,coronel:-4,trueno:9,titan:-9,behemot:-8},coloso:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,soldado:7,enjambre:8,bastion:3,tirador:4,rodador:5,ascua:6,coronel:6,trueno:8,titan:-3,behemot:-1},coronel:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,soldado:5,enjambre:7,bastion:-5,tirador:-6,rodador:2,ascua:4,coloso:-6,trueno:6,titan:-5,behemot:-3},trueno:{erizo:9,moscardon:-9,condor:-9,albatros:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,soldado:-5,enjambre:-5,bastion:-9,tirador:-9,rodador:-5,ascua:-9,coloso:-8,coronel:-6,titan:-9,behemot:-8},halcon:{enjambre:-9,erizo:-9,moscardon:9,condor:9,albatros:9,delfin:-9,narval:-9,mantarraya:-9,ancla:-9,titan:-9,behemot:-9,leviatan:-9,gavilan:-4,tormenta:-8},moscardon:{soldado:9,bastion:9,tirador:9,rodador:9,ascua:9,coloso:9,coronel:9,trueno:9,halcon:-9,gavilan:-9,pirana:9,ancla:-9,tormenta:-9,enjambre:7,delfin:4,narval:4,mantarraya:4,titan:-1},gavilan:{enjambre:-9,erizo:-9,moscardon:9,condor:9,albatros:9,delfin:-9,narval:-9,mantarraya:-9,ancla:-9,titan:-9,behemot:-9,leviatan:-9,halcon:4,tormenta:-2},condor:{soldado:9,bastion:9,tirador:9,rodador:9,ascua:9,coloso:9,coronel:9,trueno:9,halcon:-9,gavilan:-9,pirana:9,ancla:-9,tormenta:-9,enjambre:6,erizo:-3,delfin:-3,narval:4,mantarraya:4,leviatan:-1},albatros:{soldado:9,bastion:9,tirador:9,rodador:9,ascua:9,coloso:9,coronel:9,trueno:9,halcon:-9,gavilan:-9,pirana:9,ancla:-9,tormenta:-9,enjambre:7,erizo:2,delfin:5,narval:5,mantarraya:7,leviatan:-3},pirana:{erizo:9,moscardon:-9,condor:-9,albatros:-9,anguila:-9,ancla:-9,lanza:-9,tormenta:-9,eclipse:-9,delfin:-5,narval:-2,mantarraya:2,leviatan:-8},delfin:{erizo:9,halcon:9,gavilan:9,ancla:-9,lanza:-9,eclipse:-9,moscardon:-4,condor:3,albatros:-5,pirana:5,anguila:5,narval:-1,mantarraya:5,tormenta:-2,leviatan:-7},anguila:{pirana:9,narval:9,mantarraya:9,delfin:-5,leviatan:2},narval:{erizo:9,halcon:9,gavilan:9,anguila:-9,ancla:-9,lanza:-9,eclipse:-9,moscardon:-4,condor:-4,albatros:-5,pirana:2,delfin:1,mantarraya:4,tormenta:-6,leviatan:-4},mantarraya:{erizo:9,halcon:9,gavilan:9,anguila:-9,ancla:-9,lanza:-9,eclipse:-9,moscardon:-4,condor:-4,albatros:-7,pirana:-2,delfin:-5,narval:-4,tormenta:-6,leviatan:-7},avispa:{lanza:9,ancla:-4,eclipse:2},ancla:{soldado:9,enjambre:9,bastion:9,tirador:9,rodador:9,erizo:9,ascua:9,coloso:9,coronel:9,trueno:9,halcon:9,moscardon:9,gavilan:9,condor:9,albatros:9,pirana:9,delfin:9,narval:9,mantarraya:9,lanza:9,titan:9,behemot:9,tormenta:9,leviatan:9,avispa:4,eclipse:3},lanza:{soldado:9,enjambre:9,bastion:9,tirador:9,rodador:9,erizo:9,ascua:9,coloso:9,coronel:9,trueno:9,pirana:9,delfin:9,narval:9,mantarraya:9,avispa:-9,ancla:-9,titan:9,behemot:9,eclipse:-9,leviatan:9},titan:{erizo:9,halcon:9,gavilan:9,ancla:-9,lanza:-9,eclipse:-9,soldado:9,enjambre:9,bastion:6,tirador:4,rodador:8,ascua:9,coloso:3,coronel:5,trueno:9,moscardon:1,tormenta:-2},behemot:{erizo:9,halcon:9,gavilan:9,ancla:-9,lanza:-9,eclipse:-9,soldado:8,enjambre:9,bastion:4,tirador:3,rodador:5,ascua:8,coloso:1,coronel:3,trueno:8,tormenta:-3},tormenta:{soldado:9,bastion:9,tirador:9,rodador:9,ascua:9,coloso:9,coronel:9,trueno:9,moscardon:9,condor:9,albatros:9,pirana:9,ancla:-9,enjambre:8,halcon:8,gavilan:2,delfin:2,narval:6,mantarraya:6,titan:2,behemot:3,leviatan:1},eclipse:{soldado:9,enjambre:9,bastion:9,tirador:9,rodador:9,erizo:9,ascua:9,coloso:9,coronel:9,trueno:9,pirana:9,delfin:9,narval:9,mantarraya:9,lanza:9,titan:9,behemot:9,leviatan:9,avispa:-2,ancla:-3},leviatan:{erizo:9,halcon:9,gavilan:9,ancla:-9,lanza:-9,eclipse:-9,condor:1,albatros:3,pirana:8,delfin:7,anguila:-2,narval:4,mantarraya:7,tormenta:-1}});
const RAMP = ['obrero', 'soldado', 'soldado', 'obrero', 'soldado', 'enjambre', 'soldado', 'obrero', 'soldado', 'soldado'];
const FACS = ['taller', 'blindados', 'aerodromo', 'astillero', 'taller2', 'blindados2', 'aerodromo2', 'astillero2'], BOMBERS = ['moscardon', 'condor', 'albatros'], FIGHTERS = ['halcon', 'gavilan'];
const ARMY = Object.fromEntries([...FACS, 'forja'].map(f => [f, Object.keys(UNITS).filter(k => UNITS[k].at === f && UNITS[k].w && k !== 'eclipse')]));
const LIKES = { rodador: 0.12, soldado: 0.02, enjambre: -0.1, ascua: 0.05, bastion: 0.1, coloso: 0.2, tirador: 0.05, coronel: 0.05, trueno: -0.05, delfin: 0.15, narval: 0.15, halcon: -0.5, gavilan: -0.4, erizo: -0.6, moscardon: 0.05, albatros: 0.1, condor: 0.05, titan: 0.1, behemot: 0.05 };
const hitsAir = k => (DEFS[k].w || []).some(w => w.hit.includes('a')), worth = e => DEFS[e.k].cost * (0.35 + 0.65 * Math.max(0, e.hp) / DEFS[e.k].hp), arm = k => (k === 'capitana' ? 3000 : DEFS[k].w ? DEFS[k].cost : 0);
// What this side knows of the others: who it saw, where and when. A building stays until it falls; somebody who walks is forgotten after a while.
function look(S, s, A, L, foes) {
  const M = A.mem ||= {}, F = { land: 0, air: 0, sea: 0, orb: 0, tur: 0, aa: 0, aaT: 0, silo: 0, umb: 0, k: {}, l: [] }, ids = new Set(foes.map(o => o.i)), keep = L.memory * 10;
  for (const e of S.ents) { if (e.hp <= 0 || !ids.has(e.s) || e.tr || !(L.sees || seen(S, s.team, e))) continue; M[e.i] = [e.k, e.s, e.b, e.x, e.y, e.z, S.t]; }
  for (const i of Object.keys(M)) {
    const m = M[i], e = byId(S, Number(i)), D = DEFS[m[0]]; if (!e || e.hp <= 0 || !ids.has(m[1]) || S.bodies[m[2]].dead || (!isB(m[0]) && S.t - m[6] > keep)) { delete M[i]; continue; } if (D.mine || D.wall) continue; const o = { i: Number(i), k: m[0], s: m[1], b: m[2], x: m[3], y: m[4], z: m[5], t: m[6], c: D.cost }; F.l.push(o);
    if (isB(o.k)) { if (D.w) { if (hitsAir(o.k)) F.aaT += D.cost; else F.tur += D.cost; } if (o.k === 'silo') F.silo++; if (o.k === 'paraguas') F.umb++; continue; }
    if (!D.w && !D.boom) continue; const a = arm(o.k), y = UNITS[o.k].layer; F[y === 'sub' ? 'sea' : y] += a; if (hitsAir(o.k)) F.aa += a; F.k[o.k] = (F.k[o.k] || 0) + a;
  } return F;
}
// How good a unit is against what they have, and against repeating oneself.
function rate(F, own, all, k, A) {
  const C = COUNTER[k] || {}, y = UNITS[k].layer; let v = 0, n = 1500; for (const t of Object.keys(F.k)) { const q = F.k[t] * (F.w?.[t] || 1); v += q * (C[t] || 0) / 9; n += q; } v = v / n + (LIKES[k] || 0) - 0.45 * (own[k] || 0) / (all + 1500);
  const w = Math.min(1, F.tur / 4000), far = DEFS[k].w[0].rng >= 13; if (y === 'air') { if (!FIGHTERS.includes(k)) v += F.aa + F.aaT < 700 ? 0.25 : -Math.min(1, F.aaT / 3500); } else v += far ? 0.45 * w : -0.15 * w; if (k === 'erizo') v += Math.min(0.8, F.air / 2500); if (FIGHTERS.includes(k)) v += Math.min(0.7, F.air / 3000); return A?.did && !A.off?.lesson ? v + lesson(A, k) : v;
}
// ---------------- The one that learns (LEVELS.mind) ----------------
// What a kind of unit has given for what it has cost, lately: more of what works, less of what dies for nothing. What hurts it most it wants for itself too,
// and when nothing works it bets for a while on something it has hardly used (A.bet).
const PLANS = ['recto', 'pinza', 'cebo', 'masa'];
function lesson(A, k) {
  const r = ((A.did[k] || 0) + 900) / ((A.gone[k] || 0) + 900), all = Object.keys(A.by).reduce((n, q) => n + A.by[q], 0); let v = r > 1 ? Math.min(0.3, (r - 1) * 0.2) : -Math.min(0.35, (1 - r) * 0.5); v += Math.min(0.15, (A.by[k] || 0) / (all + 3000) * 0.5);
  if (A.bet === k) v += 0.5; if (A.siege && (DEFS[k].w[0].rng >= 13 || UNITS[k].tier === 3 || UNITS[k].layer === 'air')) v += 0.25; return v;
}
function learn(S, s, A, F) {
  if (!A.did) { A.did = {}; A.gone = {}; A.by = {}; A.dt = A.gt = 0; A.peak = {}; A.arms = {}; A.bad = 0; A.lt = S.t; A.op = 'recto'; }
  // The most it has seen of each thing does not go out of its head at once, and what hurts it most weighs more.
  let all = 0; for (const k of Object.keys(A.by)) all += A.by[k]; F.w = {}; for (const k of Object.keys(F.k)) A.peak[k] = Math.max(A.peak[k] || 0, F.k[k]); for (const k of Object.keys(A.peak)) { if (A.peak[k] * 0.6 > (F.k[k] || 0)) F.k[k] = A.peak[k] * 0.6; F.w[k] = 1 + 1.5 * (A.by[k] || 0) / (all + 2000); }
  if (S.t - A.lt < 200) return; A.lt = S.t; let d = 0, g = 0; for (const l of [A.did, A.gone, A.by]) for (const k of Object.keys(l)) { l[k] = l[k] < 30 ? 0 : l[k] * 0.9; if (l === A.did) d += l[k]; else if (l === A.gone) g += l[k]; } for (const k of Object.keys(A.peak)) A.peak[k] *= 0.94;
  if (A.bet && S.t > A.bt) A.bet = null; if (!A.bet && g > 3000 && d < g * 0.8) { const l = Object.keys(UNITS).filter(k => UNITS[k].w && UNITS[k].at && UNITS[k].layer !== 'orb' && !FIGHTERS.includes(k) && k !== 'erizo' && (A.did[k] || 0) + (A.gone[k] || 0) < 500 && unlocked(S, s.i, k) && S.ents.some(e => e.s === s.i && e.k === UNITS[k].at && live(e))); if (l.length) { A.bet = l[Math.floor(rnd(S) * l.length)]; A.bt = S.t + 1200; } }
}
// How an attack went, by what it broke and what it lost; and the next one: the plan that gives most, trying now and then those it knows least.
function verdict(S, A, G) {
  if (!G.op) return; const v = Math.max(-1, Math.min(1.5, ((A.dt - G.d0) - (A.gt - G.g0)) / (G.v0 + 1000))), q = A.arms[G.op] ||= { n: 0, v: 0 }; q.v = q.n ? q.v * 0.5 + v * 0.5 : v; q.n++; A.bad = v < -0.15 ? A.bad + 1 : 0; if (A.bad >= 3) { A.siege = S.t + 2400; A.bad = 0; } G.op = null;
  let b = 'recto', bv = -9; for (const k of PLANS) { const a = A.arms[k], w = (a ? a.v : 0) + 0.6 / (1 + (a ? a.n : 0)) + rnd(S) * 0.25 + (k === 'masa' && A.siege > S.t ? 0.4 : 0); if (w > bv) { bv = w; b = k; } } A.op = b;
}
// ---------------- The one above all (LEVELS.genius) ----------------
// It does not see "the enemy": it sees each of them. Who is alone, who is weak today, who is on the way to whom. One of them is the prey, and everything goes for that head
// until it falls: killing a Comandante takes a whole army off the board, so seven against one is seven small wars, one after another.
function census(S, s, A, F, foes, cap) {
  const P = A.foes = []; for (const f of foes) { const c = S.ents.find(e => e.s === f.i && e.k === 'capitana' && e.hp > 0 && !e.tr); if (!c) continue; const Rb = S.bodies[c.b].R; P.push({ i: f.i, c, b: c.b, d: c.b === cap.b ? chord(c, cap) * Rb : 1e3, near: 0, tur: 0, aa: 0, all: 0, umb: 0 }); }
  for (const o of F.l) { if (!DEFS[o.k].w && o.k !== 'paraguas') continue; const a = isB(o.k) ? DEFS[o.k].cost : o.k === 'capitana' ? 0 : arm(o.k); for (const q of P) { if (o.s === q.i && !isB(o.k)) q.all += a; if (o.b !== q.b) continue; const d = chord(o, q.c) * S.bodies[q.b].R; if (o.k === 'paraguas') { if (d < BUILDS.paraguas.shield) q.umb++; continue; } if (d > 26) continue; if (hitsAir(o.k)) q.aa += a; if (isB(o.k)) q.tur += canHit(o.k, 'rodador') ? a : 0; else if (o.k !== 'halcon' && o.k !== 'gavilan') q.near += a; } }
  return P;
}
// Whom to go for: the one that costs least to kill for how near it is. Once chosen it is not changed for a whim.
function victim(S, A, P, V, ok) {
  const cost = q => (q.near + q.tur * 0.7 + 1500 + (1 - q.c.hp / DEFS.capitana.hp) * -900) * (1 + q.d / 90), old = P.find(q => q.i === A.prey && ok(q)); let b = null, bv = 1e9; for (const q of P) { if (!ok(q)) continue; const v = cost(q); if (v < bv) { bv = v; b = q; } } if (old && b && cost(old) < bv * 1.6 && !(S.t - A.pt > 900)) b = old; if (b && b.i !== A.prey) { A.prey = b.i; A.pt = S.t; } return b;
}
// The first minutes are the war. A vein pays for itself in seconds, so whoever opens without wasting one of them has twice as much at the second minute; and a Comandante
// with six robots around her falls to fifty spiders, which cost less than a big tank. It grows with everything, then sends a swarm to each of them, one after another.
const BLITZ = Object.freeze({ zs: 'EGTGE', zn: 1, zf: 12, zt: 50, zg: 2, zh: 15, zd: 3, zq: 15, zo: 3, zfar: 130, zgo: 110, zmax: 420, zcrew: 0.6, zguard: 100, zshop: 45, zrich: 500, ztur: 2, zbad: 14, zhome: 34, zall: 1, zend: 3.2, ztop: 200 });
function blitz(o) {
  const { S, s, A, L, F, P, mine, of, has, going, cap, home, body, T, spotFree, site, put, mins } = o, Z = k => L[k] ?? BLITZ[k], Rb = body.R, land = c => !T.land || T.land[T.cell(c)] === T.land[T.cell(cap)];
  if (A.bz === 0) return false; const l = P.filter(q => q.b === cap.b && land(q.c)); if (!l.length || mins > Z('zend') || s.mi > Z('ztop') || cap.k !== 'capitana') { A.bz = 0; return false; }
  const inc = s.mi, crew = of('obrero'), shops = of('taller').filter(e => !(e.pg < 1)), fresh = k => going(k) - has(k), hands = 24 + crew.length * 8 + shops.length * 14, free = e => !e.q.length && !(e.bj && byId(S, e.bj)?.pg < 1);
  const need = Math.min(hands, inc * Z('zn') + s.m / Z('zf')) * 8, short = s.ei + fresh('generador') * 90 * s.ke + s.e / Z('zt') < need;
  // Mineral in the store kills nobody: when it piles up, more workshops and more hands at them before one more vein.
  const flush = s.m > Z('zrich'), close = F.l.some(e => e.b === cap.b && !isB(e.k) && DEFS[e.k].w && chord(e, home) * Rb < 45);
  // The Comandante: the workshop first, then her hands on whatever comes out of it.
  if (free(cap)) { const c = Z('zs')[A.op1 = A.op1 || 0], k = c === 'G' ? 'generador' : c === 'T' ? 'taller' : 'extractor'; if (c) { A.op1++; put(cap, k, k === 'extractor' ? spotFree(cap, cap.b) : site(k, home, cap.b, 3)); } else if (!going('taller')) put(cap, 'taller', site('taller', home, cap.b, 3)); else if (short && fresh('generador') < 1) put(cap, 'generador', site('generador', home, cap.b, 3)); else if (flush && fresh('taller') < 1 && going('taller') < 1 + inc / Z('zshop')) put(cap, 'taller', site('taller', home, cap.b, 4)); else if (flush && close && going('pulso') < Z('ztur') + mins) put(cap, 'pulso', site('pulso', home, cap.b, 3)); else { const f = of('taller').find(e => e.pg < 1) || shops.find(e => e.pq.length); if (f) order(S, s.i, { k: 'as', u: [cap.i], t: f.i }); } }
  const busy = cap.q[0]?.o === 'as' ? 24 : 0; let push = shops.length * 14 + busy; for (const e of crew) if (e.q[0]?.o === 'as' && byId(S, e.q[0].t)?.k === 'taller') push += 8;
  // Who is touching what is hers, and who is about to. The spiders that wait go for them one by one: each one that dies saves a builder.
  const own = mine.filter(e => e.b === cap.b && (isB(e.k) || UNITS[e.k].br)), bad = []; for (const e of F.l) { if (e.b !== cap.b || isB(e.k) || !DEFS[e.k].w || e.k === 'capitana' || UNITS[e.k].layer === 'orb') continue; if (chord(e, home) * Rb < Z('zhome') || (Z('zall') && own.some(m => chord(m, e) * Rb < 13))) bad.push(e); }
  const war = inc >= Z('zgo') || mins > 3.2 || bad.length > 0, dig = Z('zd') + Math.floor(inc / Z('zq'));
  for (const e of crew) { if (!free(e) || e.tr) continue;
    if (short && fresh('generador') < Z('zg') + Math.floor(inc / Z('zh'))) { const p = site('generador', home, e.b, 3); if (p) { put(e, 'generador', p); continue; } }
    // While at war it keeps growing, but what is left over goes to the swarm.
    const near = chord(e, home) * Rb < 30; if (flush && near && close && going('pulso') < Z('ztur') + mins * 2 && fresh('pulso') < 3) { const p = site('pulso', home, e.b, 4); if (p) { put(e, 'pulso', p); continue; } }
    if (flush && near && fresh('taller') < 2 && going('taller') < 1 + inc / Z('zshop')) { const p = site('taller', home, e.b, 4); if (p) { put(e, 'taller', p); continue; } }
    if (!(flush && war && near) && inc < Z('zmax') && going('extractor') - has('extractor') < dig) { const q = spotFree(e, e.b); if (q && chord(q, e) * Rb < Z('zfar')) { put(e, 'extractor', q); continue; } }
    const f = of('taller').find(q => q.pg < 1) || shops.filter(q => q.pq.length).sort((a, b) => crew.filter(c => c.q[0]?.t === a.i).length - crew.filter(c => c.q[0]?.t === b.i).length || a.i - b.i)[0]; if (f) order(S, s.i, { k: 'as', u: [e.i], t: f.i }); }
  const chis = of('chispa').filter(e => !e.tr), wait = chis.filter(e => !e.q.length), want = Math.min(70, Math.max(Z('zo') + Math.ceil(inc * Z('zcrew') / 8), flush && hands < inc * 2 + 80 ? crew.length + 4 : 0)); let made = crew.length; for (const f of shops) for (const k of f.pq) if (k === 'obrero') made++;
  for (const f of shops) while (f.pq.length < 2) { const u = made < want && !(close && made > 5 && wait.length < bad.length && A.n % 2) ? 'obrero' : war ? RAMP[A.i++ % RAMP.length] : null; if (!u) break; if (u === 'obrero') made++; order(S, s.i, { k: 'pr', f: f.i, t: u, n: 1 }); if (f.pq.length > 3) break; }
  // Whoever comes too near meets the spiders that wait.
  for (const e of bad.filter(e => UNITS[e.k].layer === 'land').sort((a, b) => chord(a, home) - chord(b, home) || a.i - b.i).slice(0, Z('zbad'))) { const q = byId(S, e.i); if (!q || !wait.length) break; let n = Math.ceil(q.hp / 400) - chis.filter(c => c.q[0]?.o === 'at' && c.q[0].t === q.i).length; if (n > 6) n = 6; if (n > 0) order(S, s.i, { k: 'at', u: wait.sort((x, y) => chord(x, q) - chord(y, q) || x.i - y.i).splice(0, n).map(c => c.i), t: q.i }); }
  // One after another: how many it takes, counting those already on their way, and the nearest first.
  const going1 = i => chis.filter(e => e.q[0]?.o === 'at' && e.q[0].t === i).length, cost = q => Math.ceil(q.c.hp / 280 + (q.near + q.tur) / Z('zguard') + 6), aim = l.map(q => ({ q, n: cost(q), g: going1(q.c.i) })).sort((a, b) => a.n * (1 + a.q.d / 250) - b.n * (1 + b.q.d / 250) || a.q.i - b.q.i);
  let w = wait.length; for (const t of aim) { const miss = t.n - t.g; if (miss <= 0) continue; if (w >= (t.g ? Math.max(8, miss) : miss)) { order(S, s.i, { k: 'at', u: wait.splice(0, miss + 2).map(e => e.i), t: t.q.c.i }); w = wait.length; } else break; }
  return true;
}
// Six against one is lost by whoever stays to be counted. With the same as everybody else, what wins is not being where they look: it opens for a ship, takes its Comandante and ten
// robots to a world nobody has set foot on, grows there in peace and brings the end of theirs: its own moon thrown at them, or a drill where nobody is looking.
//  X.st: 0 at home, opening for the ship · 1 settled in X.h, growing and preparing the end · X.w: the world that is going to die · X.k: how ('moon' with X.m, or 'drill').
const ARK = Object.freeze({ xs: 'EGTEE', xrich: 1.7, xloc: 12, xe: 5000, xidle: 900, xmore: 4, xtal: 2, xn: 6, xt: 20, xg: 3, xh: 15, xd: 3, xq: 25, xo: 3, xcrew: 0.8, xcos: 55, xgen: 4, xboat: 10, xm: 22, xship: 2, xspit: 180, xshop: 60, xpack: 5, xup: 9, xlate: 3900, xcosi: 80, xisle: 20, xdock: 45, xboats: 5 });
function ark(o) {
  const { S, s, A, L, F, P, mine, of, has, going, cap, home, spotFree, site, put, mins, cut, sea } = o, Z = k => L[k] ?? ARK[k]; if (A.ark === 0) return false; const count = b => P.filter(q => q.b === b).length, ok = b => !b.dead && !b.smash && !KINDS[b.kind].gas, veinsIn = b => { const T = terrain(b); return T.spots.filter(q => T.pass[T.cell(q)] === 1).length; };
  const worlds = () => S.bodies.filter(b => !b.dead && count(b.i)).sort((a, b) => count(b.i) - count(a.i) || a.i - b.i), moonFor = w => S.bodies.filter(m => m.i !== w.i && ok(m) && m.need && breaks(m, w)).sort((a, b) => count(a.i) - count(b.i) || a.need - b.need || a.i - b.i)[0];
  let X = A.ark; if (!X) {
    let h = null; if (!count(cap.b) || (P.length === 1 && LEVELS[side(S, P[0].i).bot]?.genius)) h = S.bodies[cap.b]; else { const w = S.bodies[cap.b]; let bv = -1e9; for (const b of S.bodies) { if (!ok(b) || b === w || count(b.i)) continue; const v = Math.min(40, veinsIn(b)) + (b.need && breaks(b, w) ? 60 - b.need * 8 : 0); if (v > bv) { bv = v; h = b; } } }
    if (!h && !(cut && sea) && !S.sides.some(f => !f.wild && f.alive && f.team !== s.team && LEVELS[f.bot]?.genius)) { A.ark = 0; return false; } if (!h) h = S.bodies[cap.b]; X = A.ark = { h: h.i, st: h.i === cap.b ? 1 : 0, op: 0 };
  }
  const go1 = (u, k, p, more = {}) => order(S, s.i, { k, u: u.map(e => e.i), p, ...more }), free = e => !e.tr && !e.q.length && !(e.bj && byId(S, e.bj)?.pg < 1), done = k => of(k).filter(e => !(e.pg < 1)), fresh = k => going(k) - has(k), inc = s.mi, flush = s.m > s.mMax * 0.8, real = cap.k === 'capitana', ships = of('lanzadera'), ark1 = ships.find(e => e.in.some(q => q[0] === 'capitana'));
  const crew = mine.filter(e => UNITS[e.k]?.br && UNITS[e.k].layer === 'land' && e.k !== 'capitana' && !e.tr), shops = done('taller'), hands = (real ? 24 : 0) + crew.reduce((n, e) => n + UNITS[e.k].br, 0) + shops.length * 14, grown = inc + fresh('extractor') * 7 * s.km, power = s.ei + fresh('generador') * 90 * s.ke + fresh('fusion') * 1800 * s.ke, short = power < grown * Z('xn') * (flush && X.st ? Z('xrich') : 1) * (s.e > Z('xe') ? 0.6 : 1) || (s.e < 900 && s.m > 250) || (X.st === 0 && inc >= Z('xcos') * 0.6 && going('generador') < Z('xgen'));
  // Which world, and with what.
  const list = worlds(); if (!list.length) return false; const w = list[0], spare = S.bodies.filter(ok).length, dove = P.length === 1 && S.ents.some(e => e.k === 'lanzadera' && e.hp > 0 && e.b === w.i && enemies(S, s.i, e.s)), m0 = moonFor(w), m = m0 && dove && spare < 3 ? null : m0; X.w = w.i; X.k = m ? 'moon' : 'fleet'; X.m = m ? m.i : -1; const nest = S.bodies[X.h].dead ? cap.b : X.h, yard = done('cosmodromo')[0], flying = (() => { const own = S.bodies.find(b => b.smash && b.smash.s === s.i && !b.smash.o); if (own) return { i: own.i, t: own.smash.t, left: own.smash.left }; const at = ark1 ? ark1.b : cap.b, his = S.bodies.find(b => b.smash && !b.smash.o && !b.dead && side(S, b.smash.s).team !== s.team && (b.i === at || breaks(b, S.bodies[at]))); if (his) return { i: his.i, t: at, left: his.smash.left, his: 1 }; const spit = S.ents.find(e => e.dr > 0 && e.b === at && e.hp > 0); return spit ? { i: at, t: at, left: spit.dr, his: 1 } : null; })();
  duck(S, s, A, L, cap); const ducking = (A.duck || 0) > S.t && cap.q[0]?.o === 'mv';
  // What waits in each world: the armies that stayed there, even without their Comandante, and whoever is.
  const peril = b => F.l.reduce((n, e) => n + (e.b === b && DEFS[e.k].w && e.k !== 'capitana' && UNITS[e.k]?.layer !== 'orb' ? arm(e.k) : 0), 0) + count(b) * 1500;
  // The way out: when the blow is about to fall where she stands, she is between two worlds.
  if (flying) { const left = flying.left, doomed = b => b === flying.i || b === flying.t, to = S.bodies.filter(b => ok(b) && !doomed(b.i)).sort((a, b) => peril(a.i) - peril(b.i) || a.i - b.i)[0] || S.bodies.find(b => b.i !== (ark1 || cap).b && !KINDS[b.kind].gas && !b.dead) || S.bodies[flying.t]; if (ark1 && !ark1.tr) { if (left < 7) go1([ark1], 'mv', { b: to.i, x: 0, y: 1, z: 0 }); return true; } if (real && doomed(cap.b)) { const sh = ships.find(e => !e.tr && e.b === cap.b); if (sh && left < 24 && cap.q[0]?.o !== 'ld') { order(S, s.i, { k: 'pk', u: [sh.i], t: [cap.i] }); } if (left < 24) return true; } }
  if (ark1 && !flying && X.st === 1) { X.st = 0; X.h = ark1.tr ? ark1.tr.to : ark1.b; X.at = null; X.op = Z('xs').length; X.late = 0; }
  const landing = b => { if (X.at?.b === b) return X.at; const T = terrain(S.bodies[b]), Rb = S.bodies[b].R; let best = null, bv = -1e9; for (const q of T.spots) { if (T.pass[T.cell(q)] !== 1 || T.land[T.cell(q)] !== T.main) continue; let v = 0; for (const z of T.spots) if (T.pass[T.cell(z)] === 1 && chord(z, q) * Rb < 14) v++; for (const e of S.ents) if (e.b === b && e.hp > 0 && DEFS[e.k].w && enemies(S, s.i, e.s) && chord(e, q) * Rb < 14) v -= 3; if (v > bv) { bv = v; best = q; } } const q = best || T.at(Math.max(0, T.land.indexOf(T.main))); return X.at = { b, x: q.x, y: q.y, z: q.z }; };
  // Where nothing bites: as far as there is from the nests of that world.
  const calm = b => { if (X.arm?.b === b) return X.arm; const T = terrain(S.bodies[b]), bad = S.ents.filter(e => e.b === b && e.hp > 0 && enemies(S, s.i, e.s)); let best = T.at(Math.max(0, T.land.indexOf(T.main))), bv = -1; for (const q of T.spots) { if (T.pass[T.cell(q)] !== 1 || T.land[T.cell(q)] !== T.main) continue; let v = 9; for (const e of bad) v = Math.min(v, chord(e, q)); if (v > bv) { bv = v; best = q; } } return X.arm = { b, x: best.x, y: best.y, z: best.z }; };
  const posts = b => mine.filter(q => q.b === b && q.k === 'pulso' && !(q.pg < 1)).length, wild1 = b => S.ents.some(e => e.b === b && e.s === CRYSTAL && e.hp > 0);
  const base = X.st ? (X.at && X.at.b === nest ? X.at : home.b === nest ? home : landing(nest)) : home;
  // --- The ship: she first, with nine robots; then as many trips as there are robots left behind.
  if (X.st === 0 && real && cap.b === X.h) { X.st = 1; X.t1 = S.t; }
  const near1 = X.st === 0 && F.l.some(e => e.b === cap.b && !isB(e.k) && DEFS[e.k].w && chord(e, home) * S.bodies[cap.b].R < 40);
  if (X.st === 0 && ships.length && (ark1 || near1 || !real || (ships.length >= Z('xship') && of('arquitecta').length))) {
    const sh = ships.find(e => !e.tr && e.b === cap.b) || ships[0]; if (ark1) { if (!ark1.tr && ark1.b !== nest && (ark1.in.length >= Z('xboat') || S.t - X.t > 120 || !crew.some(e => e.q[0]?.o === 'ld'))) { if (ark1.q[0]?.b !== nest) go1([ark1], 'mv', landing(nest)); } else if (!ark1.tr && ark1.b === nest && !ark1.q.length) go1([ark1], 'mv', landing(nest)); }
    else if (real && sh.b === cap.b && cap.q[0]?.o !== 'ld') { X.t = S.t; const here = ships.filter(e => !e.tr && e.b === cap.b), l = crew.filter(e => e.b === cap.b && e.k === 'obrero').sort((a, b) => chord(a, sh) - chord(b, sh) || a.i - b.i); order(S, s.i, { k: 'pk', u: [sh.i], t: [cap.i, ...l.slice(0, 9).map(e => e.i)] }); for (let i = 1; i < here.length; i++) { const q = here[i === ships.indexOf(sh) ? 0 : i]; if (q !== sh) order(S, s.i, { k: 'pk', u: [q.i], t: l.slice(i * 9, i * 9 + 9).map(e => e.i) }); } }
  }
  const local = X.h === s.home.b ? 99 : mine.filter(q => q.k === 'extractor' && q.b === nest && !(q.pg < 1)).length, settled = X.st === 1 && (local >= Z('xloc') || (inc > 60 && !crew.some(e => e.b === nest && spotFree(e, nest))));
  // Years go by and nobody falls: from here on the whole arsenal, with the general head at the economy and these ones still at what they know.
  if (X.n !== P.length) { X.n = P.length; X.last = S.t; } if (X.st === 1 && !X.late && S.t - Math.max(X.last || 0, X.t1 || 0) > Z('xlate') && mins > 9 && S.sides.some(f => !f.wild && f.alive && f.team !== s.team && LEVELS[f.bot]?.genius)) X.late = 1; const late = !!X.late;
  // --- Builders, each in its own world
  const prow = X.k === 'fleet', isle = prow && X.h === cap.b && count(cap.b) > 0 && !!sea, fleet = Math.max(prow ? 24 : X.hit ? Math.min(16, 4 + P.length * 2) : 0, S.ents.some(e => e.k === 'propulsor' && e.hp > 0 && enemies(S, s.i, e.s) && breaks(S.bodies[e.b], S.bodies[cap.b])) ? 4 : 0), prowT = F.l.reduce((n, e) => n + (UNITS[e.k]?.layer === 'orb' && UNITS[e.k].w && e.k !== 'avispa' ? e.c : 0), 0), peer = S.sides.some(f => !f.wild && f.alive && f.team !== s.team && LEVELS[f.bot]?.genius), needles = prowT || (peer && mins > 4) ? Math.min(peer ? 24 : 14, (peer ? Math.floor(mins * 1.2) : 1) + Math.ceil(prowT / (peer ? 700 : 1100))) : 0, adept = mine.filter(e => UNITS[e.k]?.builds === 'adv' && UNITS[e.k].layer === 'land' && !e.tr);
  // The drill: advanced hands, a reactor for it to be possible, and a party that lands where nobody looks.
  const drillAt = () => {
    const t2 = done('taller2'), idle = l => l.find(e => free(e) || e.q[0]?.o === 'as'), at = base, mech = adept.filter(e => e.b === nest);
    if (!going('taller2') && done('taller').some(f => f.b === nest)) { const e = idle(crew.filter(q => q.b === nest && q.k === 'obrero')); if (e) put(e, 'taller2', site('taller2', at, nest, 4)); }
    for (const f of t2) if (f.pq.length < 1 && adept.length < (X.party ? 8 : 4)) order(S, s.i, { k: 'pr', f: f.i, t: 'mecanico', n: 1 });
    if (mech.length && !going('fusion')) { const e = idle(mech); if (e) put(e, 'fusion', site('fusion', at, nest, 5)); }
    const spit = mine.find(q => q.k === 'perforador' && q.b === w.i); if (spit && !(spit.pg < 1) && !(spit.dr > 0)) order(S, s.i, { k: 'dr', f: spit.i });
    // Upgraded veins first: they pay for the drill twice over before it is needed.
    for (const e of mech) { if (!free(e)) continue; const old = mine.find(q => q.k === 'extractor' && q.b === nest && !(q.pg < 1) && !mine.some(z => z.q.some(o => o.k === 'extractor2' && chord(o, q) * S.bodies[nest].R < 1)) && !placeProblem(S, s.i, 'extractor2', nest, q)); if (old && has('fusion') && fresh('extractor2') < 1 + Math.floor(inc / 150)) put(e, 'extractor2', old); else if (has('fusion') && cap.b === nest && (F.silo || mins > 13) && fresh('paraguas') < 1 && going('paraguas') < Math.min(3, 1 + F.silo)) put(e, 'paraguas', site('paraguas', cap, nest, 4)); else { const b = works(nest)[0]; if (b) as(e, b); } }
    if (X.k !== 'drill' || !has('fusion') || inc < Z('xspit')) return;
    if (!X.den || X.den.b !== w.i || S.t > X.den.t) { const T = terrain(w), foe = S.ents.filter(e => e.b === w.i && e.hp > 0 && enemies(S, s.i, e.s) && (isB(e.k) || e.k === 'capitana' || DEFS[e.k].w)); let best = null, bv = -1; for (const q of T.spots) { if (T.pass[T.cell(q)] !== 1 || T.land[T.cell(q)] !== T.main) continue; let v = 9; for (const e of foe) v = Math.min(v, chord(e, q)); if (v > bv) { bv = v; best = q; } } if (!best) return; X.den = { b: w.i, x: best.x, y: best.y, z: best.z, t: S.t + 3000 }; }
    const there = [...adept, ...crew].filter((e, i, l) => e.b === w.i && l.indexOf(e) === i && chord(e, X.den) * w.R < 20), chief = there.find(e => UNITS[e.k].builds === 'adv'); if (chief) { if (spit) { for (const e of there) if (free(e) || e.q[0]?.t !== spit.i) as(e, spit); } else if (free(chief)) put(chief, 'perforador', site('perforador', X.den, w.i, 1)); for (const e of there) if (e !== chief && !spit && e.q.length) order(S, s.i, { k: 'st', u: [e.i] }); }
    X.party = 1; const aboard = ships.reduce((n, e) => n + (e.in.length && (e.tr || e.q.some(o => o.b === w.i)) ? e.in.length : 0), 0);
    for (const sh of ships) { if (sh.tr) continue; const has2 = sh.in.some(z => z[0] === 'mecanico'); if (sh.b === w.i) { if (sh.in.length) { if (!sh.q.length) go1([sh], 'mv', X.den); } else if (!sh.q.length) go1([sh], 'mv', { b: nest, x: base.x, y: base.y, z: base.z }); } else if (sh.b === nest) { if (sh.in.length >= 9 && has2) { if (sh.q[0]?.b !== w.i) go1([sh], 'mv', X.den); } else if (!sh.q.length && there.length + aboard < 18 && mech.length > 1) { const near2 = (a, b) => chord(a, sh) - chord(b, sh) || a.i - b.i, l = [...(has2 ? [] : mech.filter(e => e.q[0]?.o !== 'ld').sort(near2).slice(0, 2)), ...crew.filter(e => e.b === nest && e.k === 'obrero' && e.q[0]?.o !== 'ld').sort(near2)].slice(0, 10 - sh.in.length); if (l.length + sh.in.length >= 9) order(S, s.i, { k: 'pk', u: [sh.i], t: l.map(e => e.i) }); } } }
  };
  const slipway = mine.find(q => q.k === 'astillero' && (q.pg < 1 || q.pq.length)), cosmos = going('cosmodromo'), wantYard = prow && X.st && cosmos && has('cosmodromo') ? flush && fresh('cosmodromo') < 1 && cosmos < Math.min(10, 1 + inc / Z('xdock')) : !cosmos && (isle ? inc >= Z('xcosi') && going('generador') > 2 : X.st === 0 ? inc >= Z('xcos') : settled && (!of('arquitecta').length || flush)), as = (e, t) => { if (e.q[0]?.t !== t.i) order(S, s.i, { k: 'as', u: [e.i], t: t.i }); };
  const works = b => mine.filter(q => q.b === b && q.pg < 1 && ['cosmodromo', 'propulsor', 'perforador', 'taller2', 'fusion', 'extractor2', 'paraguas'].includes(q.k)).sort((a, z) => z.pg - a.pg || a.i - z.i);
  const slip = (b, i = 0) => { const l = mine.filter(q => q.b === b && q.k === 'cosmodromo' && !(q.pg < 1) && q.pq.length); return l[i % (l.length || 1)]; }, at0 = b => b === base.b ? base : b === home.b ? home : landing(b);
  // What crawls near what is hers, nests or strays, is her own work: nobody else has a gun yet.
  const Rc = S.bodies[cap.b].R, vermin = real && X.st && cap.b === nest && X.op >= Z('xs').length && !(nest === s.home.b && mins < 1.6) ? S.ents.filter(e => e.s === CRYSTAL && e.b === nest && e.hp > 0 && (nest !== s.home.b || chord(e, base) * Rc < (isB(e.k) ? 40 : 26))).sort((a, b) => chord(a, cap) - chord(b, cap) || a.i - b.i)[0] : null;
  // Company: who has come to her world, what she has to meet them, and the way out if it is not enough.
  const come = F.l.filter(e => e.b === cap.b && !isB(e.k) && DEFS[e.k].w && UNITS[e.k].layer !== 'orb' && chord(e, cap) * Rc < 60), host = come.reduce((n, e) => n + (e.k === 'capitana' ? 2500 : arm(e.k)), 0), wall = mine.reduce((n, e) => n + (e.b === cap.b && isB(e.k) && DEFS[e.k].w && !(e.pg < 1) && chord(e, cap) * Rc < 16 ? DEFS[e.k].cost * 2.2 : 0), 0) + 1200, sky = come.filter(e => UNITS[e.k].layer === 'air').length, over1 = F.l.reduce((n, e) => n + (e.b === cap.b && UNITS[e.k]?.layer === 'orb' && UNITS[e.k].w && chord(e, cap) * Rc < 30 ? e.c : 0), 0);
  if (X.st === 1 && real && !ark1 && (host > wall * 1.2 || (host > 700 && cap.hp < DEFS.capitana.hp * 0.8) || (over1 > 1500 && cap.hp < DEFS.capitana.hp * 0.75)) && S.t > (X.fled || 0) + 300 && ships.some(e => !e.tr && e.b === cap.b)) { const to = S.bodies.filter(b => ok(b) && b.i !== cap.b && !(flying && b.i === flying.t) && peril(b.i) < Math.max(host, over1) * 0.6).sort((a, b) => Math.floor(peril(a.i) / 1500) - Math.floor(peril(b.i) / 1500) || (b === m) - (a === m) || veinsIn(b) - veinsIn(a) || a.i - b.i)[0]; if (to) { X.h = to.i; X.st = 0; X.at = null; X.fled = S.t; X.t = 0; return true; } }
  // One ship always waits next to her: with company, or with a blow on its way, the ones that are out come back.
  if (real && X.st === 1 && (flying || host > 500)) { const l = ships.filter(e => !e.tr && e.b !== cap.b && !e.q.length && !e.in.length); if (l.length && !ships.some(e => e.tr ? e.tr.to === cap.b : e.b === cap.b)) go1(l.slice(0, 1), 'mv', { b: cap.b, x: cap.x, y: cap.y, z: cap.z }); }
  const guns = X.st === 1 ? Math.min(16, Math.max(0, Math.floor((mins - 4.5) * (inc > 150 ? 2.2 : 1))) + Math.ceil(host / 500) + (flush && mins > 6 ? 5 : 0)) : 0;
  // Left without light with a dozen generators half done none of them ever ends: all hands on the one that is closest to it, and then the next.
  const dark = X.st === 1 ? mine.filter(q => q.b === nest && q.k === 'generador' && q.pg < 1).sort((a, b) => b.pg - a.pg || a.i - b.i) : []; if (s.e < 120 && s.ei < 700 && dark.length > 2) X.dim = 1; else if (s.e > 1200 || !dark.length) X.dim = 0;
  if (X.dim) { const l = [...crew, ...(real && !ducking ? [cap] : [])].filter(e => e.b === nest && UNITS[e.k].builds !== 'adv' && e.q[0]?.o !== 'ld' && !(e.q[0]?.o === 'as' && e.q[0].t === dark[0].i)); if (l.length) order(S, s.i, { k: 'as', u: l.map(e => e.i), t: dark[0].i }); }
  if (late) {} else if (vermin) { if (free(cap) || cap.q[0]?.o === 'as' || cap.q[0]?.o === 'bd') go1([cap], 'am', { b: nest, x: vermin.x, y: vermin.y, z: vermin.z }); }
  else if (real && free(cap)) { const e = cap, c = X.st === 0 || X.h === home.b ? Z('xs')[X.op] : null, k = c === 'G' ? 'generador' : c === 'T' ? 'taller' : 'extractor', big = works(e.b)[0], b1 = X.st ? spotFree(e, e.b) : null; if (c) { X.op++; put(e, k, k === 'extractor' ? spotFree(e, e.b) : site(k, at0(e.b), e.b, 3)); } else if (X.st && !crew.length && !mine.some(q => q.k === 'taller' && q.b === e.b)) put(e, 'taller', site('taller', at0(e.b), e.b, 3)); else if (big) as(e, big); else if (X.st && b1 && s.e > 2500 && inc < 90) put(e, 'extractor', b1); else if (short && fresh('generador') < 2) put(e, 'generador', site('generador', at0(e.b), e.b, 3)); else if (!mine.some(q => q.k === 'taller' && q.b === e.b)) put(e, 'taller', site('taller', at0(e.b), e.b, 3)); else { const f = slip(e.b) || mine.find(q => q.k === 'taller' && q.b === e.b && (q.pg < 1 || q.pq.length)); if (f) as(e, f); } }
  const dig = Math.max(Z('xd') + Math.floor(inc / Z('xq')), X.st ? Math.ceil(crew.length * 0.7) : 0); let yardAt = 0, planT = 0; for (const e of crew) { if (late && !(going('aguja') < needles && fresh('aguja') < (peer ? 6 : 3) && e.b === cap.b)) break; if (!free(e) || UNITS[e.k].builds === 'adv' || (X.den && e.b === X.den.b && e.b !== nest && e.b !== s.home.b)) continue; const b = e.b, near = at0(b), Rb = S.bodies[b].R;
    if (wantYard && !yardAt && canBuild(e.k).includes('cosmodromo') && (X.st === 0 || b === nest)) { const p = site('cosmodromo', near, b, 4); if (p) { put(e, 'cosmodromo', p); yardAt = 1; continue; } }
    if (b === cap.b && guns && chord(e, cap) * Rb < 40 && fresh('pulso') < (host ? 4 : 1) && going('pulso') < guns) { const p = site('pulso', cap, b, 3); if (p) { put(e, 'pulso', p); continue; } }
    if (b === cap.b && fresh('aguja') < (peer ? 6 : 3) && going('aguja') < needles) { const p = site('aguja', cap, b, 2.5); if (p) { put(e, 'aguja', p); continue; } }
    if (b === cap.b && guns && fresh('espino') < 1 && going('espino') < Math.min(14, (mins > 6 ? 1 : 0) + Math.ceil(sky / 3))) { const p = site('espino', cap, b, 3); if (p) { put(e, 'espino', p); continue; } }
    if (X.st && b === nest && s.e > 1500 && !short && local < Z('xloc') && fresh('extractor') < dig) { const q = spotFree(e, b); if (q) { put(e, 'extractor', q); continue; } }
    if (short && fresh('generador') < Z('xg') + Math.floor(inc / Z('xh'))) { const p = site('generador', near, b, 3); if (p) { put(e, 'generador', p); continue; } }
    if (X.st && b === nest && local >= Z('xtal') && mine.filter(q => q.k === 'taller' && q.b === b).length + (planT || 0) < 1 + (flush ? Math.min(8, Math.floor(inc / Z('xshop'))) : 0)) { const p = site('taller', near, b, 3); if (p) { put(e, 'taller', p); planT++; continue; } }
    const big = works(b)[0]; if (big && b !== nest && big.k === 'propulsor') { as(e, big); continue; } if (big && chord(big, e) * Rb < 60 && s.m > 0 && (going('extractor') - has('extractor') >= 2 || !spotFree(e, b) || (e.i + A.n) % 3)) { as(e, big); continue; }
    if (going('extractor') - has('extractor') < dig) { const q = spotFree(e, b); if (q) { put(e, 'extractor', q); continue; } }
    if (big) { as(e, big); continue; } const f = slipway && slipway.b === b && (e.i % 2 || !slip(b)) ? slipway : slip(b, e.i) || mine.find(q => q.k === 'taller' && q.b === b && (q.pg < 1 || q.pq.length)); if (f) as(e, f); }
  // Among islands what there is to dig is under the water: a yard and a handful of builder boats.
  if (isle && !late) { const yard1 = done('astillero')[0], boats = of('barcaza'); if (!going('astillero') && inc >= 24) { const e = crew.find(q => free(q) || q.q[0]?.o === 'as') || (free(cap) || cap.q[0]?.o === 'as' ? cap : null); if (e) { const T = terrain(S.bodies[cap.b]), g = T.reg[2][T.cell(sea)]; let p = null, d = 1e9; for (let x = -34; x <= 34; x += 2) for (let y = -34; y <= 34; y += 2) { const r = x * x + y * y; if (r >= d) continue; const q = offset(home, x, y, Rc), c = T.cell(q); if (T.pass[c] === 2 && T.reg[2][c] === g && !placeProblem(S, s.i, 'astillero', cap.b, q)) { d = r; p = q; } } if (p) put(e, 'astillero', p); } } if (yard1 && yard1.pq.length < 1 && boats.length < Math.min(Z('xboats') + 4, Z('xboats') + Math.floor(inc / 60))) order(S, s.i, { k: 'pr', f: yard1.i, t: 'barcaza', n: 1 }); for (const e of boats) { if (!free(e)) continue; if (come.some(q => UNITS[q.k].layer !== 'air' && UNITS[q.k].layer !== 'land' && chord(q, sea) * Rc < 24) && going('torpedos') < 6 && fresh('torpedos') < 2) { put(e, 'torpedos', site('torpedos', sea, e.b, 2)); continue; } const q = spotFree(e, e.b, 'sea'); if (q) put(e, 'extractor', q); } }
  // --- Factories
  let made = X.st ? crew.filter(e => e.b === nest).length : crew.length; const have = made; for (const f of shops) for (const k of f.pq) if (k === 'obrero') made++; const want = Math.min(isle ? Z('xisle') : X.st ? 70 : Z('xm'), Math.max(Z('xo') + Math.ceil(inc * Z('xcrew') / 8), s.m > Z('xidle') && s.e > 2500 ? have + Z('xmore') : 0)); if (!late) for (const f of shops) while (f.pq.length < 2 && made < want) { made++; order(S, s.i, { k: 'pr', f: f.i, t: 'obrero', n: 1 }); if (f.pq.length > 2) break; }
  // What the builders cannot use stands guard around her: mineral in the store defends nobody.
  const squat = S.ents.find(e => e.b === cap.b && nest === cap.b && nest !== s.home.b && isB(e.k) && e.hp > 0 && e.s < MAX_SIDES && enemies(S, s.i, e.s)); const troop = of('soldado').filter(e => e.b === cap.b && !e.tr), full = Math.min(60, squat ? 40 : host ? 24 + Math.ceil(host / 60) : flush && mins > 5.5 ? Math.floor((mins - 5) * 8) : 0); if (real && X.st === 1 && !late) { let n = troop.length; for (const f of shops) if (f.b === cap.b) { n += f.pq.filter(k => k === 'soldado').length; while (f.pq.length < 3 && n < full) { n++; order(S, s.i, { k: 'pr', f: f.i, t: 'soldado', n: 1 }); } } const foe = come.filter(e => UNITS[e.k].layer === 'land' && chord(e, cap) * Rc < 28).sort((a, b) => chord(a, cap) - chord(b, cap) || a.i - b.i)[0], still = troop.filter(e => !e.q.length); if (foe && still.length > 5) go1(still, 'am', { b: cap.b, x: foe.x, y: foe.y, z: foe.z }); else if (squat && still.length > 5) go1(still, 'at', undefined, { t: squat.i }); else if (!foe) { const far = still.filter(e => chord(e, cap) * Rc > 14); if (far.length) go1(far, 'am', { b: cap.b, x: cap.x, y: cap.y, z: cap.z }); } }
  for (const f of done('cosmodromo')) if (!f.pq.length) { const u = isle || (prow && X.st && ships.length) ? 'ancla' : ships.length < 1 ? 'lanzadera' : of('arquitecta').length < 1 ? 'arquitecta' : ships.length < Z('xship') + (X.st && X.k === 'moon' && inc > 110 ? 1 : 0) ? 'lanzadera' : prowT && of('avispa').length < Math.min(peer ? 18 : 12, prowT / (peer ? 700 : 1100)) ? 'avispa' : of('ancla').length < fleet ? 'ancla' : X.k === 'moon' && !flying && flush && of('arquitecta').length < Math.min(12, inc / 50) ? 'arquitecta' : null; if (u) order(S, s.i, { k: 'pr', f: f.i, t: u, n: 1 }); }
  // --- What the others are up to has an answer of its own: engines on a moon that can reach her, or a drill under her feet, are the first thing to die.
  const alarm = S.ents.filter(e => e.hp > 0 && (e.k === 'propulsor' || e.k === 'perforador') && enemies(S, s.i, e.s) && (e.k === 'perforador' ? e.b === cap.b : e.b === cap.b || breaks(S.bodies[e.b], S.bodies[cap.b]))).sort((a, b) => (b.dr > 0) - (a.dr > 0) || (b.pg ?? 1) - (a.pg ?? 1) || a.i - b.i)[0];
  if (alarm) { const l = of('ancla').filter(e => !e.tr && (!e.q.length || (e.b === alarm.b && e.q[0].t !== alarm.i))); if (of('ancla').length >= 2 && l.length) go1(l, 'at', undefined, { t: alarm.i }); }
  const wasps = of('avispa').filter(e => !e.tr && !e.q.length), prow1 = F.l.filter(e => e.b === cap.b && UNITS[e.k]?.layer === 'orb').sort((a, b) => chord(a, cap) - chord(b, cap) || a.i - b.i)[0]; if (wasps.length && prow1) go1(wasps, 'at', undefined, { t: prow1.i });
  // --- The hunt: whoever got away has nothing left that reaches the orbit. Platforms over her, one after another.
  // It strikes from another world when there is one: the jump falls right on top of whoever it wants, and between one and the next it goes back to close ranks.
  const sharp = q => F.l.reduce((n, e) => n + (e.b === q.b && (e.k === 'aguja' || e.k === 'avispa' || e.k === 'ancla') && chord(e, q.c) * S.bodies[q.b].R < 24 ? DEFS[e.k].cost * 0.19 : 0), 0), toll = q => Math.max(Z('xpack'), 1 + Math.ceil(Math.sqrt(sharp(q) * 0.088) * 1.15)), hooks = of('ancla').filter(e => !(flying && e.b === flying.t));
  if ((X.hit || prow) && !flying && !alarm && hooks.length) { const out = hooks.filter(e => !e.tr), jump = nest !== w.i, idle = out.filter(e => !e.q.length), prize = P.slice().sort((a, b) => toll(a) - toll(b) || a.i - b.i)[0], away = out.filter(e => e.b !== nest), over = away.length ? P.filter(q => q.b === away[0].b && chord(q.c, away[0]) * S.bodies[q.b].R < 45 && toll(q) <= away.length + 1).sort((a, b) => toll(a) - toll(b) || a.i - b.i)[0] : null;
    if (over) { const l = idle.filter(e => e.b === over.b); if (l.length) go1(l, 'at', undefined, { t: over.c.i }); } else if (jump && away.some(e => !e.q.length)) go1(away.filter(e => !e.q.length), 'mv', { b: nest, x: base.x, y: base.y, z: base.z });
    const ready = idle.filter(e => jump ? e.b === nest : true); if (!over && prize && ready.length >= toll(prize) && ready.length >= hooks.length * 0.7) go1(ready, 'at', undefined, { t: prize.c.i }); }
  // --- The end of a world
  if (X.st === 1 && settled && !late && (X.k === 'drill' || (!isle && nest !== w.i && (prow ? of('ancla').length >= Z('xup') : X.hit && mins > 13 && !flying)))) drillAt();
  if (X.k === 'moon') { for (const e of of('arquitecta')) { if (e.tr || e.q.length || (e.bj && byId(S, e.bj)?.pg < 1)) continue; if (e.b !== m.i) { go1([e], 'mv', m.i === nest ? landing(m.i) : calm(m.i)); continue; } const half = mine.find(q => q.b === m.i && q.k === 'pulso' && q.pg < 1), big = works(m.i).find(q => q.k === 'propulsor'), at = m.i === nest ? base : calm(m.i); if (half && m.i !== nest) as(e, half); else if (m.i !== nest && wild1(m.i) && posts(m.i) < (big ? 5 : 3)) put(e, 'pulso', site('pulso', at, m.i, 3)); else if (big) as(e, big); else if (mine.filter(q => q.k === 'propulsor' && q.b === m.i).length + mine.reduce((n, q) => n + q.q.filter(z => z.o === 'bd' && z.k === 'propulsor' && !z.t).length, 0) < m.need && (m.i !== nest || settled)) put(e, 'propulsor', site('propulsor', at, m.i, 2)); }
    const boat = cap.b !== m.i && cap.b !== w.i ? true : ships.some(e => !e.tr && e.b === cap.b); if (!flying && real && boat && thrusters(S, s.i, m.i) >= m.need) { const q = P.find(z => z.b === w.i).c; order(S, s.i, { k: 'sm', m: m.i, t: w.i, p: { b: w.i, x: q.x, y: q.y, z: q.z } }); X.hit = 1; } }
  // The second ship brings those who stayed behind, and takes hands to the moon that is being armed.
  if (X.st === 1 && X.k === 'moon' && m.i !== nest && !flying && of('arquitecta').some(e => e.b === m.i) && (posts(m.i) >= 3 || !wild1(m.i))) { const there = crew.filter(e => e.b === m.i).length + ships.reduce((n, e) => n + (e.q[0]?.b === m.i || e.tr ? e.in.length : 0), 0); for (const sh of ships) { if (sh.tr) continue; const full = sh.in.length; if (sh.b === m.i) { if (full) { if (!sh.q.length) go1([sh], 'mv', { b: m.i, x: sh.x, y: sh.y, z: sh.z }); } else if (!sh.q.length) go1([sh], 'mv', { b: nest, x: base.x, y: base.y, z: base.z }); } else if (sh.b === nest) { if (full >= 9) { if (sh.q[0]?.b !== m.i) { go1([sh], 'mv', calm(m.i)); } } else if (!sh.q.length && host < 500 && ships.some(e => e !== sh && !e.tr && e.b === nest) && there < inc / 10 && inc > 110 && crew.filter(e => e.b === nest).length > 15) order(S, s.i, { k: 'pk', u: [sh.i], t: crew.filter(e => e.b === nest && e.q[0]?.o !== 'ld').sort((a, b) => chord(a, sh) - chord(b, sh) || a.i - b.i).slice(0, 10 - full).map(e => e.i) }); } } }
  else   if (X.st === 1 && !X.party) for (const sh of ships) { if (sh.tr || ark1 || flying) continue; const left = crew.filter(e => e.b !== nest && e.b === s.home.b && e.k === 'obrero'); if (sh.b === nest) { if (sh.in.length && !sh.q.length) go1([sh], 'mv', landing(nest)); else if (!sh.q.length && left.length > 4 && ships.filter(e => e.b === nest && !e.tr).length > 1) go1([sh], 'mv', { b: s.home.b, x: s.home.x, y: s.home.y, z: s.home.z }); } else if (!sh.q.length && sh.b === s.home.b) { if (sh.in.length > 5 || (sh.in.length && !left.length)) go1([sh], 'mv', landing(nest)); else if (left.length) order(S, s.i, { k: 'pk', u: [sh.i], t: left.slice(0, 9).map(e => e.i) }); else go1([sh], 'mv', landing(nest)); } }
  return !late;
}
// The great madness, each with its moment. A.plot says which is on, A.did1 when each one went:
//  - The drill: with three or more of them on her own world, the cheapest way of killing them all is the world itself. It raises a drill, takes her out by catapult and splits it.
//  - The exile: lost at home, she leaves for another world with whoever builds and starts again, instead of dying there.
//  - The crystal beam: with the five poles of a crystal world, it erases the world where most of them live.
//  - The rain: nuclear missiles on an army that walks, far from anything of its own.
function gambit(S, s, A, mine, cap, F, P, inc) {
  const can = k => mine.find(e => e.k === k && e.b === cap.b && !(e.pg < 1)), body = S.bodies[cap.b], T0 = terrain(body), of1 = b => P.filter(q => q.b === b).length, crowd = of1(cap.b), more = P.filter(q => q.b !== cap.b);
  const haven = () => { let r = null, rv = -1e9; for (const b of S.bodies) { if (b.dead || b.smash || b.i === cap.b || KINDS[b.kind].gas || of1(b.i)) continue; let v = b.R * 0.05; for (const e of S.ents) if (e.b === b.i && e.hp > 0 && DEFS[e.k].w) v += e.s >= MAX_SIDES ? -0.3 : side(S, e.s).team === s.team ? 2 : -4; if (v > rv) { rv = v; r = b; } } return r && rv > -30 ? r : null; };
  const leave = r => { const T = terrain(r); if (A.out?.b !== r.i) { const bad = S.ents.filter(e => e.b === r.i && e.hp > 0 && DEFS[e.k].w && side(S, e.s).team !== s.team); let q = T.at(Math.max(0, T.land.indexOf(T.main))), qv = -1; for (const p of T.spots) { if (T.pass[T.cell(p)] !== 1 || T.land[T.cell(p)] !== T.main) continue; let v = 9; for (const e of bad) v = Math.min(v, chord(e, p)); if (v > qv) { qv = v; q = p; } } A.out = { b: r.i, x: q.x, y: q.y, z: q.z }; } const at = A.out; if (cap.q[0]?.b !== r.i) order(S, s.i, { k: 'mv', u: [cap.i], p: at }); const l = mine.filter(e => UNITS[e.k]?.br && UNITS[e.k].layer === 'land' && e.k !== 'capitana' && e.b === cap.b && !e.tr && e.q[0]?.b !== r.i).sort((a, b) => UNITS[b.k].br - UNITS[a.k].br || a.i - b.i).slice(0, 6); if (l.length && S.t % 60 < 3) order(S, s.i, { k: 'mv', u: l.map(e => e.i), p: at }); };
  // She is already out: now the drill, unless there is nobody left there worth it.
  for (const e of mine) if (e.k === 'perforador' && !(e.pg < 1) && !(e.dr > 0) && e.b !== cap.b && of1(e.b)) { order(S, s.i, { k: 'dr', f: e.i }); }
  const refuge = haven(); A.hide = crowd >= 2 && refuge && inc > 380 ? 1 : 0; A.doom = crowd >= 3 && refuge && inc > 700 && more.length <= crowd ? cap.b + 1 : 0; if (!crowd && inc > 500) { let bn = 1; for (const b of S.bodies) if (!b.dead && b.i !== cap.b && of1(b.i) > bn && mine.some(e => e.b === b.i && UNITS[e.k]?.builds === 'adv')) { bn = of1(b.i); A.doom = b.i + 1; } }
  if (cap.k === 'capitana' && refuge && can('catapulta')) {
    const near = F.l.reduce((a, o) => a + (o.b === cap.b && !isB(o.k) && DEFS[o.k].w && canHit(o.k, 'capitana') && chord(o, cap) * body.R < 24 ? arm(o.k) : 0), 0), own = mine.reduce((a, e) => a + (e.b === cap.b && e.k !== 'capitana' && DEFS[e.k].w && chord(e, cap) * body.R < 24 ? DEFS[e.k].cost : 0), 0);
    if ((A.doom && can('perforador')) || (near > 4500 && near > own * 1.6 && cap.hp < DEFS.capitana.hp * 0.92)) { leave(refuge); A.exile = S.t; }
  }
}
// What falls from far away, whatever the plan of the day is: the crystal beam, and missiles on armies on the march.
function thunder(S, s, mine, cap, F, P) {
  const of1 = b => P.filter(q => q.b === b).length;
  // The beam, as soon as it is charged, on whichever world holds most of them (never on hers).
  for (const m of S.bodies) if (KINDS[m.kind].crystal && !m.dead && !(m.cool > 0) && poles(S, s.i, m.i) >= POLES) { let b = null, bn = 0; for (const t of S.bodies) if (t !== m && !t.dead && t.i !== cap.b && of1(t.i) > bn) { bn = of1(t.i); b = t; } if (b) order(S, s.i, { k: 'bm', m: m.i, t: b.i }); }
  if (S.t % 30 < 3) { const shots = mine.filter(f => f.k === 'silo' && f.am > 0 && !(f.pg < 1)); if (shots.length) { let best = null, bv = 9000; const l = F.l.filter(o => !isB(o.k) && o.c >= 300 && o.k !== 'capitana' && UNITS[o.k].layer !== 'orb' && UNITS[o.k].layer !== 'air'); for (let i = 0; i < l.length; i += Math.max(1, Math.floor(l.length / 24))) { const o = l[i], Rb = S.bodies[o.b].R; if (o.b === cap.b && chord(o, cap) * Rb < NOVA.r + 6) continue; let v = 0; for (const q of l) if (q.b === o.b && chord(q, o) * Rb < NOVA.r * 0.6) v += q.c; for (const q of mine) if (q.b === o.b && chord(q, o) * Rb < NOVA.r) v -= DEFS[q.k].cost * 1.2; if (v > bv) { bv = v; best = o; } }
    if (best) { const f = shots.sort((a, b) => novaTime(S, a, best.b, best) - novaTime(S, b, best.b, best) || a.i - b.i)[0], Rb = S.bodies[best.b].R, t = novaTime(S, f, best.b, best), e = byId(S, best.i), g = e && e.q[0] && e.q[0].b === best.b && e.q[0].x !== undefined ? e.q[0] : cap.b === best.b ? cap : null; let p = best; if (g) { const d = chord(g, best) * Rb, k = Math.min(0.9, UNITS[best.k].spd * t * 0.8 / Math.max(1, d)); p = norm({ x: best.x + (g.x - best.x) * k, y: best.y + (g.y - best.y) * k, z: best.z + (g.z - best.z) * k }); } if (!(p !== best && mine.some(q => q.b === best.b && (q.k === 'capitana' || isB(q.k)) && chord(q, p) * Rb < NOVA.r + 2))) order(S, s.i, { k: 'nk', f: f.i, p: { b: best.b, x: p.x, y: p.y, z: p.z } }); } } }
}
// A missile on its way is seen when it is near: she runs from where it falls.
function duck(S, s, A, L, cap) {
  for (const m of S.trans) if (m.k === 'nova' && side(S, m.s).team !== s.team) {
    A.war = S.t; if (m.t > (L.tricks ? 13 : 8) || m.b !== cap.b || cap.k !== 'capitana') continue; const Rb = S.bodies[m.b].R, d = chord(cap, m) * Rb; if (d > NOVA.r + 2 || (A.duck || 0) > S.t) continue; const cover = S.ents.some(e => e.k === 'paraguas' && e.b === m.b && live(e) && e.am > 0 && side(S, e.s).team === s.team && chord(e, m) * Rb < BUILDS.paraguas.shield); if (cover) continue;
    let q = null, bd = -1; for (let i = 0; i < 8; i++) { const a = i * TAU / 8, p = nearestPass(terrain(S.bodies[m.b]), offset(m, sine(a) * (NOVA.r + 7), sine(a + TAU / 4) * (NOVA.r + 7), Rb), 'land'), v = chord(p, m) * Rb - chord(p, cap) * Rb * 0.6; if (v > bd) { bd = v; q = p; } } if (q) { order(S, s.i, { k: 'mv', u: [cap.i], p: { b: m.b, ...q } }); A.duck = S.t + 60; }
  }
}
// The end of the world is coming, or may be. A missile on its way is seen when it is near: she runs from where it falls. A moon that moves says nothing of where it goes:
// the best of them (tricks) guesses it by what everybody has in each world (where one has the least and its enemies the most, there it goes), breaks its engines if it can and,
// if the guess is the world of her own Comandante, takes her out of it.
function dread(S, s, A, L, mine, cap, F) {
  const go1 = (u, k, p, more = {}) => order(S, s.i, { k, u, p, ...more }), has = k => mine.filter(e => e.k === k && !(e.pg < 1));
  duck(S, s, A, L, cap);
  if (!L.tricks) return; const m = S.bodies.find(b => b.smash && !b.smash.o && !b.dead && side(S, b.smash.s).team !== s.team); if (!m) { A.moon = null; return; } A.war = S.t;
  // What it guesses is written down once for each moon. It never looks at m.smash.t.
  if (A.moon?.i !== m.i) { let best = -1, bv = -1e9; for (const b of S.bodies) { if (b.dead || b.i === m.i) continue; let v = 0; for (const e of S.ents) { if (e.b !== b.i || e.hp <= 0 || e.tr) continue; const w = e.k === 'capitana' ? 20000 : DEFS[e.k].cost; if (e.s === s.i) v += w; else if (side(S, e.s).team === side(S, m.smash.s).team && F.l.some(o => o.i === e.i)) v -= w * 1.5; } if (v > bv) { bv = v; best = b.i; } } A.moon = { i: m.i, to: best, t: S.t }; }
  const G = A.moon, left = m.smash.left, eng = S.ents.filter(e => e.k === 'propulsor' && e.b === m.i && live(e) && side(S, e.s).team !== s.team);
  if (eng.length && !G.shot) { const f = has('silo').find(q => q.am > 0 && novaTime(S, q, m.i, eng[0]) < left - 1); if (f) { order(S, s.i, { k: 'nk', f: f.i, p: { b: m.i, x: eng[0].x, y: eng[0].y, z: eng[0].z } }); G.shot = 1; } }
  const guns = mine.filter(e => (e.k === 'lanza' || e.k === 'eclipse' || e.k === 'ancla') && !e.tr && e.b !== m.i); if (eng.length && guns.length && !G.guns) { go1(guns.map(e => e.i), 'at', undefined, { t: eng[0].i }); G.guns = 1; }
  if (G.to !== cap.b || cap.k !== 'capitana' || cap.tr || G.out) return;
  // Somewhere else to live: with something of hers already there if there is, and never where the moon is or goes.
  let r = null, rv = -1e9; for (const b of S.bodies) { if (b.dead || b.smash || b.i === G.to || KINDS[b.kind].gas) continue; let v = b.R * 0.05; for (const e of S.ents) if (e.b === b.i && e.hp > 0 && DEFS[e.k].w) v += side(S, e.s).team === s.team ? 3 : -3; if (v > rv) { rv = v; r = b; } } if (!r) return;
  const T = terrain(r), at = { b: r.i, ...T.at(Math.max(0, T.land.indexOf(T.main))) }, pals = k => S.ents.some(e => e.k === k && e.b === cap.b && live(e) && side(S, e.s).team === s.team), gate = pals('catapulta') || (pals('portal') && S.ents.some(e => e.k === 'portal' && e.b === r.i && live(e) && side(S, e.s).team === s.team));
  if (gate) { if (cap.q[0]?.b !== r.i) go1([cap.i], 'mv', at); return; }
  const ship = has('lanzadera').find(e => !e.tr && e.b === cap.b); if (!ship) { const f = has('cosmodromo').find(e => e.b === cap.b); if (f && f.pq[0] !== 'lanzadera') { f.pq.unshift('lanzadera'); f.pp = 0; } return; }
  if (cap.q[0]?.o !== 'ld') { order(S, s.i, { k: 'pk', u: [ship.i], t: [cap.i] }); order(S, s.i, { k: 'mv', u: [ship.i], p: at, q: 1 }); }
}
// Hands in the middle of a fight, as a good player has them: everybody on whoever dies soonest and hurts most, without wasting shots on somebody already dead,
// and whoever reaches further walks back shooting while the other one comes.
function battle(S, s, A, army, F) {
  const foe = []; for (const o of F.l) if (S.t - o.t < 6) { const e = byId(S, o.i); if (e && e.hp > 0 && !e.tr) foe.push(e); } if (!foe.length) return; const hp = new Map(foe.map(o => [o.i, o.hp * boost(side(S, o.s), o.k)])), groups = new Map(), backs = new Map(), worthIt = o => (o.k === 'capitana' ? 9000 : DEFS[o.k].cost) * (DEFS[o.k].w ? 1 : 0.12);
  for (const e of army) {
    const U = UNITS[e.k], q = e.q[0]; if (U.plane || U.boom || !U.w || e.tr || (q && q.o !== 'am' && !(q.o === 'at' && A.aim?.[e.i] === q.t))) continue; const Rb = S.bodies[e.b].R, W = U.w[0]; let t = null, bv = 0, c = null, cd = 1e9, some = 0;
    for (const o of foe) { if (o.b !== e.b) continue; const l = letter(o.k); if (Math.abs(o.x - e.x) * Rb > W.rng + 3) continue; const d = chord(o, e) * Rb - (isB(o.k) ? BUILDS[o.k].r : 0); if (!isB(o.k) && DEFS[o.k].w && d < cd && canHit(o.k, e.k)) { cd = d; c = o; } if (d > W.rng || !W.hit.includes(l)) continue; some++; const left = hp.get(o.i); if (left <= 0) continue; const v = worthIt(o) / (left + W.dmg) * (q?.o === 'at' && q.t === o.i ? 1.25 : 1); if (v > bv) { bv = v; t = o; } }
    // Walking back costs nothing: guns fire on the move. Only from those who reach less and are not faster.
    if (c && some && W.rng >= 6 && U.tier !== 3) { const V = DEFS[c.k], r = V.w[0].rng; if (r < W.rng * 0.8 && cd < Math.min(W.rng * 0.75, r + 2.5) && U.spd >= V.spd * 0.85 && c.k !== 'capitana') { let l = backs.get(c.i); if (!l) backs.set(c.i, l = []); l.push(e); continue; } }
    if (!t) continue; hp.set(t.i, hp.get(t.i) - W.dmg * Math.max(1, 1 / W.cd)); if (some < 2 || (q?.o === 'at' && q.t === t.i)) continue; let l = groups.get(t.i); if (!l) groups.set(t.i, l = []); l.push(e);
  }
  const then = l => { const o = l[0].q.find(z => z.o === 'am') || (A.g?.land?.st ? A.g.land.to : null); return o ? { b: o.b, x: o.x, y: o.y, z: o.z } : null; };
  A.aim ||= {}; if (A.n % 200 === 0) A.aim = {}; for (const [t, l] of groups) { const p = then(l), u = l.map(e => e.i); order(S, s.i, { k: 'at', u, t }); for (const i of u) A.aim[i] = t; if (p) order(S, s.i, { k: 'am', u, p, q: 1 }); }
  for (const [i, l] of backs) { const c = byId(S, i), Rb = S.bodies[c.b].R, p = then(l); for (const e of l) { const d = chord(e, c) || 1e-6, k = 4 / Rb / d; order(S, s.i, { k: 'mv', u: [e.i], p: { b: e.b, ...nearestPass(terrain(S.bodies[e.b]), norm({ x: e.x + (e.x - c.x) * k, y: e.y + (e.y - c.y) * k, z: e.z + (e.z - c.z) * k }), UNITS[e.k].layer) } }); } if (p) order(S, s.i, { k: 'am', u: l.map(e => e.i), p, q: 1 }); }
}
export function think(S, s) {
  const A = s.ai ||= { n: 0, wave: 0, i: 0 }, L = LEVELS[s.bot], mine = S.ents.filter(e => e.s === s.i && e.hp > 0), K = {}, D0 = {}; A.n++; for (const e of mine) { (K[e.k] ||= []).push(e); if (!(e.pg < 1)) D0[e.k] = (D0[e.k] || 0) + 1; }
  const of = k => K[k] || [], has = k => D0[k] || 0, cap = of('capitana')[0] || mine.find(e => isB(e.k) && !(e.pg < 1)) || (L.genius ? mine.find(e => e.in?.some(q => q[0] === 'capitana')) : null); if (!cap || cap.tr) return; const body = S.bodies[cap.b], T = terrain(body), foes = S.sides.filter(o => !o.wild && o.alive && o.team !== s.team), planning = {}; for (const e of mine) for (const o of e.q) if (o.o === 'bd' && !o.t) planning[o.k] = (planning[o.k] || 0) + 1;
  const going = k => of(k).length + (planning[k] || 0), home = s.home && !(L.genius && S.bodies[s.home.b].dead) ? s.home : cap, bot = rank(s.bot), mins = (S.t - S.t0) / 600, F = look(S, s, A, L, foes), off = A.off || {}, mind = L.mind && !off.mind; if (mind) { learn(S, s, A, F); if (A.siege && S.t > A.siege) A.siege = 0; }
  const genius = L.genius && !off.genius, P = genius ? census(S, s, A, F, foes, cap) : null, many = P ? P.length : 1;
  // The sea next to home, if there is one worth a fleet, and whether everybody else is across it.
  if (A.sea === undefined) { A.sea = 0; const g = T.reg?.[2], hm = s.home || cap; if (g && (T.seaPart || 0) > 0.15) { const size = new Map(); for (let c = 0; c < T.n; c++) if (g[c] >= 0) size.set(g[c], (size.get(g[c]) || 0) + 1); let bd = 34 / body.R; for (let c = 0; c < T.n; c++) { if (g[c] < 0 || size.get(g[c]) < Math.max(300, T.n * 0.1)) continue; const d = chord(T.at(c), hm); if (d >= bd) continue; let ok = true; for (let k = 0; k < NB && ok; k++) { const t = T.nb[c * NB + k]; if (t >= 0 && g[t] < 0) ok = false; } if (ok) { bd = d; A.sea = T.at(c); } } } }
  const across = o => o.home && o.home.b === cap.b && T.land && T.land[T.cell(o.home)] !== T.land[T.cell(s.home || cap)], cut = foes.length > 0 && foes.every(across), sea = A.sea && !body.dead ? A.sea : null;
  // Veins: which are taken or under fire, worked out once for each world and each time it thinks.
  const veins = new Map(), veinsOf = b => { let l = veins.get(b); if (l) return l; const TT = terrain(S.bodies[b]), Rb = S.bodies[b].R; l = TT.spots.map((p, i) => ({ p, c: TT.cell(p), i, no: false })); const off = (p, r) => { r /= Rb; for (const q of l) { const dx = q.p.x - p.x; if (!q.no && dx < r && dx > -r && chord(q.p, p) < r) q.no = true; } }; for (const e of onB[b] || S.ents) if (e.b === b && e.hp > 0) { if (isB(e.k)) off(e, 1.6); if (DEFS[e.k].w && enemies(S, s.i, e.s) && seen(S, s.team, e)) off(e, 9); } for (const e of mine) for (const o of e.q) if (o.o === 'bd' && o.b === b) off(o, 1); veins.set(b, l); return l; };
  const spotFree = (at, b, how = 'land') => { const TT = terrain(S.bodies[b]), c0 = TT.cell(at); for (let tries = 0; tries < 6; tries++) { let best = null, bd = 1e9; for (const q of veinsOf(b)) { if (q.no) continue; if (how === 'sea' ? TT.pass[q.c] !== 2 || TT.reg[2][q.c] !== TT.reg[2][c0] : TT.pass[q.c] !== 1 || (how === 'land' && TT.land[q.c] !== TT.land[c0])) continue; const d = chord(q.p, at); if (d < bd) { bd = d; best = q; } } if (!best) return null; if (!placeProblem(S, s.i, 'extractor', b, best.p)) return best.p; best.no = true; } return null; };
  const site = (k, at, b, r0 = 4) => { for (let n = 0; n < 26; n++) { const r = r0 + n * 0.6, p = offset(at, (rnd(S) * 2 - 1) * r, (rnd(S) * 2 - 1) * r, S.bodies[b].R); if (!placeProblem(S, s.i, k, b, p)) return p; }
    // No room by the base: next to anything else of its own on the same ground.
    if (L.genius) { const TT = terrain(S.bodies[b]), l = mine.filter(e => e.b === b && isB(e.k) && TT.land[TT.cell(e)] === TT.land[TT.cell(at)]); if (l.length) for (let n = 0; n < 40; n++) { const c = l[Math.floor(rnd(S) * l.length)], p = offset(c, (rnd(S) * 2 - 1) * 9, (rnd(S) * 2 - 1) * 9, S.bodies[b].R); if (TT.land[TT.cell(p)] === TT.land[TT.cell(at)] && !placeProblem(S, s.i, k, b, p)) return p; } } return null; };
  const put = (e, k, p) => { if (!p) return false; order(S, s.i, { k: 'bd', u: [e.i], b: k, p: { b: e.b, x: p.x, y: p.y, z: p.z } }); planning[k] = (planning[k] || 0) + 1; if (BUILDS[k].on === 'spot') { const l = veins.get(e.b); if (l) for (const q of l) if (chord(q.p, p) * S.bodies[e.b].R < 1) q.no = true; } return true; };
  const inc = s.mi, airFoe = F.air > 0; if (genius && !off.gambit) thunder(S, s, mine, cap, F, P); if (genius && !off.ark && ark({ S, s, A, L, F, P, mine, of, has, going, cap, home, spotFree, site, put, mins, cut, sea })) return; if (genius && !off.blitz && blitz({ S, s, A, L, F, P, mine, of, has, going, cap, home, body, T, spotFree, site, put, mins })) return; if (genius && !off.gambit) gambit(S, s, A, mine, cap, F, P, inc);
  // What it could be spending each second and what it does spend: mineral in the store wins no war.
  const crew = mine.filter(e => UNITS[e.k]?.br && e.k !== 'capitana'), power = mine.reduce((n, e) => n + (e.pq && !(e.pg < 1) ? DEFS[e.k].br : e.k === 'silo' ? 65 : 0), 0) + [...FACS, 'forja'].reduce((n, k) => n + (going(k) - has(k)) * BUILDS[k].br, 0), rich = s.m > s.mMax * 0.55 && inc > 30, crewP = crew.reduce((n, e) => n + UNITS[e.k].br, 0), eRich = (s.ei > s.eo * 1.15 + 40 && s.e > s.eMax * 0.15) || s.ei > (power + crewP) * 8 + 150, short = rich && power < inc * (bot > 1 ? 1.1 : 0.8);
  // Everybody else lives on another world: until there is a way across, a big army is only in the way.
  const apart = foes.length > 0 && foes.every(o => o.home && o.home.b !== cap.b && !S.bodies[o.home.b].dead) && !F.l.some(q => q.b === cap.b), stuck = apart && !has('catapulta');
  const n = s.n || 0, CAP = Math.min(roomOf(S), L.cap || 999), quiet = L.calm > mins, full = n >= CAP - 8, own = {}; let all = 0; const units = mine.filter(e => !isB(e.k)); for (const e of units) if (UNITS[e.k].w && e.k !== 'capitana') { own[e.k] = (own[e.k] || 0) + UNITS[e.k].cost; all += UNITS[e.k].cost; }
  const useful = k => { const y = UNITS[k].layer; return y === 'land' ? !cut || (own[k] || 0) < 700 : y === 'air' ? !apart || FIGHTERS.includes(k) : y === 'orb' ? true : !!sea && !apart; }, score = k => (useful(k) ? rate(F, own, all, k, A) : -9), bestOf = f => { let b = null, bv = -9; for (const k of ARMY[f]) { const v = score(k) + (L.wit < 1 ? rnd(S) * (1 - L.wit) * 0.8 : 0); if (v > bv && unlocked(S, s.i, k)) { bv = v; b = k; } } return [b, bv]; };
  // The Comandante does not wander: she stays by her base, and hurt or against several she goes back to it (or away, if the trouble is at home).
  if (cap.k === 'capitana') {
    const bad = (onB[cap.b] || S.ents).filter(o => o.b === cap.b && o.hp > 0 && !isB(o.k) && DEFS[o.k].w && enemies(S, s.i, o.s) && seen(S, s.team, o) && chord(o, cap) * body.R < 15), h = home === cap ? cap : home, d = chord(cap, h) * body.R, boss = bad.find(o => o.k === 'capitana'), f = boss || bad[0], weak = cap.hp < DEFS.capitana.hp * (0.35 + bot * 0.1);
    // Her burst, on the thickest of those who come (or on the other Comandante).
    if (L.burst && bad.length && s.e >= BURST.e && !(cap.bc > 0) && cap.q[0]?.o !== 'uc') { let best = null, bv = 0; for (const o of bad) { if (UNITS[o.k].layer === 'air' || UNITS[o.k].layer === 'orb' || chord(o, cap) * body.R > BURST.rng - 1) continue; let v = o.k === 'capitana' ? 1500 : 0; for (const z of bad) if (chord(z, o) * body.R < BURST.r) v += Math.min(DEFS[z.k].cost, 1200); if (v > bv) { bv = v; best = o; } } if (best && bv > 350) order(S, s.i, { k: 'uc', u: [cap.i], p: { b: cap.b, x: best.x, y: best.y, z: best.z } }); }
    if (f && cap.q[0]?.o !== 'uc' && (weak || boss || bad.length > 5)) { if (d > 7) { order(S, s.i, { k: 'mv', u: [cap.i], p: { b: cap.b, x: h.x, y: h.y, z: h.z } }); cap.run = S.t + 60; } else if (weak && !(cap.run > S.t)) { const q = nearestPass(T, norm({ x: cap.x + (cap.x - f.x) * 1.6, y: cap.y + (cap.y - f.y) * 1.6, z: cap.z + (cap.z - f.z) * 1.6 }), 'land'); order(S, s.i, { k: 'mv', u: [cap.i], p: { b: cap.b, ...q } }); cap.run = S.t + 40; } }
  }
  // Who is hitting the base, and where: the turrets go up on that side.
  const bases = mine.filter(m => isB(m.k) && !BUILDS[m.k].wall), raiders = []; for (const o of onB[cap.b] || S.ents) { if (o.b !== cap.b || o.hp <= 0 || isB(o.k) || !DEFS[o.k].w || !enemies(S, s.i, o.s) || !seen(S, s.team, o)) continue; if (bases.some(m => m.b === o.b && chord(m, o) * body.R < 12)) raiders.push(o); } const raid = raiders.find(o => o.s !== CRYSTAL) || raiders[0]; if (raid && raid.s !== CRYSTAL) A.hot = { b: cap.b, x: raid.x, y: raid.y, z: raid.z, t: S.t };
  const guard = A.hot && A.hot.b === home.b && S.t - A.hot.t < 1800 ? (() => { const d = chord(A.hot, home) * body.R, k = Math.min(1, 9 / Math.max(1, d)); return norm({ x: home.x + (A.hot.x - home.x) * k, y: home.y + (A.hot.y - home.y) * k, z: home.z + (A.hot.z - home.z) * k }); })() : home;
  const want = { pulso: Math.min(12, 1 + bot + Math.floor(F.land / 1500) + Math.floor(inc / 400)), espino: Math.min(genius ? 20 : 12, (inc > 60 ? 1 + (bot > 1 ? 1 : 0) : 0) + Math.floor(F.air / 450)), laser: Math.min(10, bot + Math.floor(F.land / 6000) + Math.floor(inc / 900)), metralla: airFoe ? Math.min(8, Math.floor(F.air / 2500) + (bot > 1 ? 1 : 0)) : 0, bateria: Math.min(4, bot), aguja: F.orb > 0 || F.l.some(o => UNITS[o.k]?.layer === 'orb') ? 2 + Math.min(4, Math.floor(F.orb / 3000)) : inc > 300 ? 1 : 0, torpedos: Math.min(8, Math.floor(F.sea / 700)) };
  // One great work at a time while it is small, and none beyond the first advanced factory while it has less army than whoever comes for it.
  const heavy = () => Object.keys(BUILDS).reduce((n, k) => n + (BUILDS[k].cost >= 3000 && k !== 'propulsor' ? going(k) - has(k) : 0), 0), fort = has('pulso') * 180 + has('laser') * 1300, thin = !apart && all + fort * 0.7 < Math.max((F.land + F.air + F.sea) * 1.1, Math.min(9000, 420 * mins * (0.6 + bot * 0.3)) * (L.guard ?? 1));
  // What matters is not how many they are in all, but how many are coming: with seven alive the sum is always frightening.
  if (genius) { const come = F.l.reduce((a, o) => a + (o.b === cap.b && !isB(o.k) && chord(o, cap) * body.R < 60 ? arm(o.k) : 0), 0); want.pulso = Math.min(14, (mins > 2.2 ? 3 : 0) + Math.floor(come / 500)); want.laser = Math.min(14, (inc > 500 ? 3 : 0) + Math.floor(come / 2500)); want.bateria = inc > 500 ? 4 : 0; }
  // --- Builders
  const workers0 = crew.length, wantT2 = inc > (genius ? 170 : bot > 2 ? 62 : bot > 1 ? 72 : 90) && !(L.calm && mins < L.calm + 4);
  for (const e of mine) {
    if (!UNITS[e.k]?.br || e.tr || e.q.length || (e.bj && byId(S, e.bj)?.pg < 1)) continue; if (L.slack && rnd(S) < L.slack) continue;
    const can = canBuild(e.k), local = mine.filter(q => q.b === e.b), adv = can.includes('fusion'), Rb = S.bodies[e.b].R, isCap = e.k === 'capitana'; let k = null, p = null;
    // Drowning in mineral: most hands stop digging and raise what spends it (factories, titans, missiles). A full store is an army that does not exist.
    const sated = mind && !off.spend && !isCap && rich && inc > 420 && power < inc * 0.9 && (e.i + A.n) % 4 > 0;
    const try1 = (kk, at = home.b === e.b ? home : e, r0 = 4) => { if (k || !can.includes(kk)) return; const dear = BUILDS[kk].cost >= 3000; if (dear && kk !== 'propulsor' && (heavy() >= 1 + Math.floor(inc / 330) || (thin && !(rich && inc > 280) && kk !== 'fusion' && going('taller2') > 0))) return; const q = BUILDS[kk].on === 'spot' ? null : site(kk, at, e.b, r0); if (q) { k = kk; p = q; } };
    if (UNITS[e.k].layer === 'sea') { const q = spotFree(e, e.b, 'sea'), yard = local.find(o => o.k.startsWith('astillero') && o.pq?.length && !(o.pg < 1)); if (sea && going('torpedos') < want.torpedos) try1('torpedos', sea, 3); if (k) put(e, k, p); else if (q && chord(q, e) * Rb < 70) put(e, 'extractor', q); else if (sea && inc > 80 && going('astillero2') < (inc > 500 ? 2 : 1) && has('astillero')) put(e, 'astillero2', site('astillero2', sea, e.b, 3)); else if (yard) order(S, s.i, { k: 'as', u: [e.i], t: yard.i }); continue; }
    if (isCap) { const close1 = raiders.some(o => o.b === e.b && chord(o, e) * Rb < 12); if (close1 && of("pulso").length < 3) try1('pulso', e, 2); }
    // The pieces of the great madness are raised before anything else that is dear.
    if (genius && !off.gambit && !k && !isCap && (A.doom || A.hide)) for (const q of ['catapulta', 'perforador']) if (!k && can.includes(q) && (q === 'perforador' ? A.doom === e.b + 1 && going(q) < 1 && has('fusion') && (e.b !== cap.b || has('catapulta')) : e.b === cap.b && going(q) < 1)) { p = site(q, home.b === e.b ? home : e, e.b, 4); if (p) k = q; }
    if (k) { put(e, k, p); continue; }
    // Something big half built comes first: a crowd raises it, one alone would take all day.
    const big = local.find(q => q.pg < 1 && BUILDS[q.k]?.cost >= 900 && crew.filter(m => m.bj === q.i || m.q[0]?.t === q.i).length < Math.min(8, 2 + BUILDS[q.k].cost / 900)); if (big && !k && !isCap) { order(S, s.i, { k: 'as', u: [e.i], t: big.i }); continue; }
    // Among islands nobody arrives on foot: there the war is of bombers and missiles.
    if (genius && !off.isles && !k && cut && !isCap && e.b === cap.b) { if (inc > 90 && going('aerodromo') < Math.min(3, 1 + Math.floor(inc / 300))) try1('aerodromo'); if (inc > 420 && going('silo') - has('silo') < 1 && going('silo') < Math.min(6, 1 + Math.floor(inc / 600)) && can.includes('silo')) { p = site('silo', home, e.b, 5); if (p) k = 'silo'; } }
    if (genius && !off.gambit && !k && can.includes('resonador') && KINDS[S.bodies[e.b].kind].crystal) { const q = terrain(S.bodies[e.b]).poles.find(z => !placeProblem(S, s.i, 'resonador', e.b, z) && !mine.some(m => m.i !== e.i && m.q.some(o => o.k === 'resonador' && chord(o, z) * Rb < 2))); if (q) { k = 'resonador'; p = q; } }
    if (adv && apart && e.b === cap.b && going('catapulta') < 1) try1('catapulta', home, 6);
    if (adv && !k) { const old = local.find(q => q.k === 'extractor' && !(q.pg < 1) && !mine.some(m => m.q.some(o => o.k === 'extractor2' && chord(o, q) * Rb < 1)) && !placeProblem(S, s.i, 'extractor2', e.b, q)); if (!eRich && s.ei + (going('fusion') - has('fusion')) * 1800 < 900 + (power + crewP) * 6 && going('fusion') < 1 + Math.floor(inc / 160)) try1('fusion'); if (!k && old && !sated) { k = 'extractor2'; p = old; } }
    // Without energy nothing moves, however much mineral there is: before anything else, and several at once.
    if (!k && genius && !isCap && s.ei < 9000 && s.ei + (going('generador') - has('generador')) * 90 * s.ke < Math.min(power + crewP, inc * 1.25 + 40) * 9 && going('generador') - has('generador') < 3 + Math.floor(inc / 90)) try1('generador');
    if (!k && going('generador') < 1) try1('generador'); const near = !k && isCap && going('taller') < 1 && going('extractor') < 2 ? spotFree(e, e.b) : null; if (near && chord(near, e) * Rb < 13) { k = 'extractor'; p = near; } if (!k && !of('taller').length && going('taller') < 1) try1('taller');
    // She helps the first workshop: hands make hands.
    if (!k && isCap && workers0 < 6 + bot * 2 && mins < 5) { const f = local.find(q => q.k === 'taller' && !(q.pg < 1) && q.pq?.length); if (f) { order(S, s.i, { k: 'as', u: [e.i], t: f.i }); continue; } }
    // More mineral than hands: a second workshop, and later a third, making builders. It is what grows the fastest.
    if (!k && !cut && rich && crewP < inc * 1.1 && going('taller') < (bot > 1 && inc > 90 ? 3 : 2)) try1('taller');
    if (!k && sea && !apart && of('taller').length && inc > (cut ? 24 : 55) && going('astillero') < (cut && inc > 110 ? 2 : 1)) try1('astillero', sea, 2); if (!k && cut && inc > 40 && going('aerodromo') < 1) try1('aerodromo');
    if (!k && !eRich && s.ei < 2600 && going('generador') - has('generador') < (inc > 150 ? 3 : 2) && s.ei + (going('generador') - has('generador')) * 90 < (power + crewP + 24) * 8 && going('generador') < 3 + inc / 7) try1('generador');
    if (!k && !sated && can.includes('extractor')) { const q = spotFree(e, e.b, UNITS[e.k].layer === 'air' ? 'any' : 'land'); if (q && (chord(q, e) * Rb < (isCap ? 22 : UNITS[e.k].layer === 'air' ? 90 : 60)) && (!isCap || chord(q, home) * Rb < 20)) { k = 'extractor'; p = q; } }
    const away = foes.every(o => o.home && (o.home.b !== e.b || S.bodies[o.home.b].dead) && !S.ents.some(q => q.s === o.i && q.b === e.b && q.hp > 0)); if (!k && adv && away && going('catapulta') < 1 + (inc > 300 ? 1 : 0)) try1('catapulta', home, 6);
    if (!k && sated && adv && !thin && has('fusion') + has('taller2') + has('blindados2') > 1) { if (going('silo') < 1) try1('silo'); else if (going('forja') < 1 + Math.floor(inc / 700)) try1('forja', home, 7); }
    // Defence against what they really have, on the side they come from.
    if (!k && raid && raid.s !== CRYSTAL && going('pulso') < want.pulso) try1(UNITS[raid.k].layer === 'air' ? 'espino' : 'pulso', guard, 3);
    // The first minutes are won with many small factories.
    if (!k && inc > 40 && going('blindados') < 1) try1('blindados'); if (!k && !cut && !stuck && inc > 60 && (rich || thin) && going('taller') + going('blindados') < Math.min(3 + bot, 1 + Math.floor(inc / 60))) { const a = bestOf('taller')[1] - going('taller') * 0.15, b = bestOf('blindados')[1] - going('blindados') * 0.15; try1(a > b ? 'taller' : 'blindados'); } if (!k && wantT2 && going('taller2') < 1) try1('taller2'); if (!k && going('radar') < 1 && inc > 40) try1('radar', home, 6);
    // Still more coming in than going out: one more factory, of the kind that makes what hurts them most.
    if (!k && short && (A.n + e.i) % 3) { let f = null, bv = -0.6; for (const q of FACS) { const B = BUILDS[q], deep = B.tier === 2; if (!can.includes(q) || (B.need && !has(B.need)) || deep !== (wantT2 && inc > 110) || going(q) > (deep ? 3 + bot * 2 + (mind && !off.spend ? Math.min(10, Math.floor(inc / 500)) : 0) : 1 + bot)) continue; const v = bestOf(q)[1] - going(q) * 0.12; if (v > bv) { bv = v; f = q; } } if (f) try1(f, BUILDS[f].on === 'sea' ? sea : home, 6); }
    if (!k && cut && adv && wantT2 && going('astillero2') < 1 && has('astillero')) try1('astillero2', sea || home, 3); if (!k && inc > 45 && going('pulso') < want.pulso) try1('pulso', guard, 6); if (!k && going('espino') < want.espino) try1('espino', guard, 6);
    if (!k && genius && inc > 130 && !cut && P.some(q => q.b === cap.b) && going('aerodromo') < Math.min(5, 1 + Math.floor(inc / 220))) try1('aerodromo'); if (!k && inc > 70 && going('aerodromo') < 1) try1('aerodromo'); if (!k && inc > 150 && going('blindados2') < 1 && has('taller2')) try1('blindados2'); if (!k && F.silo && going('paraguas') < Math.min(3, F.silo)) try1('paraguas');
    if (!k && adv && going('laser') < want.laser && inc > 160) try1('laser', guard, 8); if (!k && adv && going('metralla') < want.metralla) try1('metralla', guard, 6); if (!k && inc > 110 && going('bateria') < want.bateria) try1('bateria', guard, 8); if (!k && going('aguja') < want.aguja) try1('aguja'); if (!k && sea && going('torpedos') < want.torpedos) try1('torpedos', sea, 3);
    if (!k && S.opt.tech && inc > 80 && going('laboratorio') < (inc > 260 ? 2 : 1) + (inc > 900 && bot > 1 ? 1 : 0)) try1('laboratorio', home, 6);
    if (!k && adv && !L.calm && inc > (bot > 1 ? 480 : 600) && has('taller2') + has('blindados2') + has('aerodromo2') + has('astillero2') > 1 && going('forja') < Math.min(3 + bot * 3, 1 + Math.floor(inc / (bot > 2 ? 230 : bot > 1 ? 320 : 600)))) try1('forja', home, 7);
    if (!k && inc > 190 && has('taller2') && going('cosmodromo') < 1) try1('cosmodromo'); if (!k && inc > 260 && bot > 0 && going('paraguas') < (bot > 2 ? 2 : 1)) try1('paraguas'); if (!k && mind && !off.wall && inc > 150 && (A.siege || A.bad > 1 || F.tur > 7000) && going('silo') < 1) try1('silo'); if (!k && inc > 330 && bot > 0 && going('silo') < Math.min(1 + bot * 2, 1 + Math.floor(inc / (bot > 2 ? 400 : bot > 1 ? 600 : 1200)))) try1('silo');
    if (!k && adv && apart && inc > 500 && bot > 1 && has('cosmodromo') && going('cosmodromo2') < 1) try1('cosmodromo2');
    if (!k && S.bodies[e.b].need && local.filter(q => q.k === 'propulsor').length < S.bodies[e.b].need && bot > 1) try1('propulsor', e, 5); if (!k && !eRich && s.e < s.eMax * 0.1 && going('generador') - has('generador') < 3) try1('generador');
    if (k) { put(e, k, p); continue; }
    // Nothing to raise: wrecks nearby are mineral, and a factory with help makes everything sooner (the dearest one first).
    if (!isCap && L.wit > 0.5 && s.m < s.mMax * 0.5) { const w = S.wrecks.find(q => q.b === e.b && !q.by && chord(q, e) * Rb < 26 && chord(q, home) * Rb < 34); if (w) { order(S, s.i, { k: 'rm', u: [e.i], p: { b: e.b, x: w.x, y: w.y, z: w.z }, r: 7 }); continue; } }
    let f = null, fv = 0; for (const q of local) { if (!(q.pq?.length || q.rq?.length) || q.pg < 1 || (full && q.pq)) continue; const v = (q.pq ? BUILDS[q.k].br : 20) / (1 + crew.filter(m => m.bj === q.i || m.q[0]?.t === q.i).length); if (v > fv) { fv = v; f = q; } } if (f) order(S, s.i, { k: 'as', u: [e.i], t: f.i });
  }
  // A dirty trick: a swarm of exploding spiders made in secret, all at once for the other Comandante. Twelve seconds of carelessness and the war is over. On another
  // world they fall from the sky, off the catapult.
  const chis = of('chispa'), prey0 = L.tricks && !genius && !cut && (!apart || has('catapulta')) ? F.l.filter(o => o.k === 'capitana' && (o.b === cap.b || apart)).sort((a, b) => a.t < b.t ? 1 : a.t > b.t ? -1 : a.i - b.i)[0] : null; let plot = 0;
  // The plague: forty spiders cost less than four tanks and there is no Comandante that stands them. Early on, one after another, before they have grown.
  const waiting = genius ? chis.filter(e => !e.q.length && !e.tr) : chis;
  if (genius && !off.plague && mins > 1.4 && P.length) {
    const cost = q => Math.ceil(q.c.hp / 260 + (q.near + q.tur) / 100 + 4), l = P.filter(q => q.b === cap.b && !(T.land && T.land[T.cell(q.c)] !== T.land[T.cell(cap)])).sort((a, b) => cost(a) * (1 + a.d / 200) - cost(b) * (1 + b.d / 200) || a.i - b.i), q = l[0];
    if (q && cost(q) <= 150) { plot = cost(q) + (l.length > 1 ? 8 : 0); if (waiting.length >= cost(q)) { order(S, s.i, { k: 'at', u: waiting.map(e => e.i), t: q.c.i }); A.tg = S.t; } }
    // And while they wait they are mines that walk: whoever comes for her meets them first, on the thickest of the host.
    const host = F.l.filter(o => o.b === cap.b && !isB(o.k) && UNITS[o.k].layer === 'land' && o.k !== 'capitana' && chord(o, cap) * body.R < 34), hv1 = host.reduce((a, o) => a + arm(o.k), 0);
    if (waiting.length && (hv1 > 1500 || waiting.length > 110)) { let b = null, bv = 0; for (let i = 0; i < host.length; i += Math.max(1, Math.floor(host.length / 20))) { let v = 0; for (const o of host) if (chord(o, host[i]) * body.R < 4) v += o.c; if (v > bv) { bv = v; b = host[i]; } } if (b) order(S, s.i, { k: 'mv', u: waiting.sort((x, y) => chord(x, b) - chord(y, b) || x.i - y.i).slice(0, Math.max(6, Math.ceil(hv1 / 170))).map(e => e.i), p: { b: b.b, x: b.x, y: b.y, z: b.z } }); else if (q && waiting.length > 110) order(S, s.i, { k: 'at', u: waiting.map(e => e.i), t: q.c.i }); }
  }
  if (L.tricks && !genius && !cut && (!apart || has('catapulta'))) {
    if (A.tk === undefined) A.tk = 900 + Math.floor(rnd(S) * 900); const guards = prey0 ? F.l.reduce((a, o) => a + (o.b === prey0.b && DEFS[o.k].w && chord(o, prey0) * S.bodies[o.b].R < 12 ? 1 : 0), 0) : 4;
    if (S.t - S.t0 > A.tk) { plot = Math.min(100, 42 + guards * 2); // Only against somebody careless (she was seen with few around) or with mineral to spare: against a good guard it is money thrown away.
      if (!(prey0 && S.t - prey0.t < 1200 && guards < 4 && F.land < 900) && !(rich && inc > 650 && !thin) && chis.length < plot * 0.5) plot = 0; else if (chis.length >= plot || (chis.length > 38 && S.t - S.t0 > A.tk + 1200)) { A.tk = S.t - S.t0 + 2400 + Math.floor(rnd(S) * 2400); A.tg = S.t; plot = 0; } }
    if (A.tg && S.t - A.tg < 900 && chis.length) { const l = chis.filter(e => !e.tr && !e.q.length), h = foes.find(o => o.home && (apart || o.home.b === cap.b))?.home; if (l.length) { if (prey0) order(S, s.i, { k: 'at', u: l.map(e => e.i), t: prey0.i }); else if (h) order(S, s.i, { k: 'mv', u: l.map(e => e.i), p: { b: h.b, x: h.x, y: h.y, z: h.z } }); } }
  }
  // --- Factories: hands first, then whatever beats what they have.
  const few = k => (own[k] || 0) / UNITS[k].cost, cnt = k => of(k).length, workers = crew.length, advs = cnt('mecanico') + cnt('topadora'), wantW = advs + Math.max(4, Math.min(5 + Math.floor(inc / 20) + bot + (rich ? 4 + bot * 3 : 0), 13 + bot * 5) - Math.floor(advs * 0.6)), wantA = Math.min(3 + bot + Math.floor(inc / 70), 10 + bot * 6), room = n < (stuck ? 70 : CAP - 6), later = inc > 260 && has('taller2') + has('blindados2') > 0 && n > CAP * (inc > 900 ? 0.35 : 0.6);
  if (n < CAP - 1) for (const f of mine) {
    if (!f.pq || f.pg < 1 || f.pq.length >= 2) continue; const r = rnd(S); let u = null;
    if (L.slack && rnd(S) < L.slack) continue;
    if (f.k === 'taller') { if (plot && waiting.length < plot && workers > (genius ? 13 : 7)) u = 'chispa'; else if (workers < wantW && (workers < 6 + bot || r < (thin && mins > 2.5 ? 0.25 : rich ? 0.8 : 0.45))) u = 'obrero'; else if (!later) u = mins < 4 ? RAMP[A.i++ % RAMP.length] : bestOf('taller')[0]; if (u === 'obrero' && workers >= wantW) u = 'soldado'; if (!u && workers < wantW) u = 'obrero'; }
    else if (f.k === 'blindados') { if (L.wit > 0 && cnt('batidor') < 1 + (bot > 1 ? 1 : 0) && !cut && !apart) u = 'batidor'; else if (workers < wantW && r < 0.3) u = 'zapa'; else if (!later) u = bestOf('blindados')[0]; }
    else if (f.k === 'taller2') u = cnt('mecanico') < 3 || ((cnt('mecanico') < Math.ceil(wantA / 2) || (!has('blindados2') && advs < wantA)) && r < (thin ? 0.2 : 0.5)) ? 'mecanico' : bestOf('taller2')[0]; else if (f.k === 'blindados2') u = advs < wantA && r < (thin ? 0.2 : 0.5) ? 'topadora' : bestOf('blindados2')[0];
    else if (f.k === 'astillero') u = cnt('barcaza') < 1 + (cut ? 2 : 0) ? 'barcaza' : !cut && all && of('delfin').length + of('pirana').length > 12 ? null : bestOf('astillero')[0]; else if (f.k === 'astillero2') u = cnt('remolcador') < 1 ? 'remolcador' : inc > 450 && has('forja') && cnt('leviatan') < Math.floor(inc / 900) + 1 ? 'leviatan' : cut || cnt('narval') + cnt('mantarraya') < 8 ? bestOf('astillero2')[0] : null;
    else if (f.k === 'aerodromo') { const [b, v] = bestOf('aerodromo'); u = cut && cnt('colibri') < 3 + bot ? 'colibri' : cnt('halcon') < 2 + bot && (airFoe || mins > 5) ? 'halcon' : genius && P.some(q => q.b === cap.b && q.aa < 4000) ? 'moscardon' : later ? null : v > -0.45 ? b : null; } else if (f.k === 'aerodromo2') { const [b, v] = bestOf('aerodromo2'); u = v > -0.45 ? b : null; }
    else if (f.k === 'cosmodromo') u = cnt('sonda') < 1 + (bot > 1 ? 1 : 0) ? 'sonda' : cnt('avispa') < 2 + Math.min(8, Math.floor(F.orb / 500)) ? 'avispa' : bot > 1 && cnt('arquitecta') < 1 + (inc > 260 ? 1 : 0) + (inc > 600 ? 1 : 0) && S.bodies.some(b => b.need > 0 && !b.start && !b.dead) ? 'arquitecta' : genius && inc > 300 && cnt('arquitecta') < 3 && S.bodies.some(b => KINDS[b.kind].crystal && !b.dead) ? 'arquitecta' : !eRich && cnt('espejo') < bot ? 'espejo' : null; else if (f.k === 'cosmodromo2') u = apart && cnt('lanza') < 6 + bot ? 'lanza' : null;
    else if (f.k === 'forja') u = apart && bot > 1 && r < 0.5 ? 'eclipse' : cut ? 'tormenta' : bestOf('forja')[0];
    if (!u || (!room && !UNITS[u].br && UNITS[u].tier !== 3)) continue; if (UNITS[u].w && UNITS[u].layer !== 'orb') { if (!useful(u) && u !== 'halcon') continue; own[u] = (own[u] || 0) + UNITS[u].cost; all += UNITS[u].cost; } if (UNITS[u].at === f.k) order(S, s.i, { k: 'pr', f: f.i, t: u, n: 1 });
  }
  // --- The laboratory: mineral first, then whatever most of the army is.
  if (inc > 70) for (const f of of('laboratorio')) if (!(f.pg < 1) && f.rq && !f.rq.length) { const y = { tierra: 0, aire: 0, mar: 0 }; for (const k of Object.keys(own)) { const q = family(k); if (y[q] !== undefined) y[q] += own[k]; } const l = ['mina', ...Object.keys(y).sort((a, b) => y[b] - y[a] || (a < b ? -1 : 1)).filter(q => y[q] > 1500), 'obras', 'def', 'motores', 'energia', 'cap', 'optica', 'orbita'].filter(t => !techProblem(S, s.i, t)); let b = null, bn = 9; l.forEach((t, i) => { const v = techLevel(S, s.i, t) + i * (L.wit > 0.5 ? 0.34 : 0.1); if (v < bn) { bn = v; b = t; } }); if (b) order(S, s.i, { k: 'rs', f: f.i, t: b }); }
  // --- Eyes: fast ones to their bases, one after another, and a probe to each world.
  const hood = foes.filter(o => o.home && o.home.b === cap.b && !body.dead).sort((a, b) => chord(a.home, cap) - chord(b.home, cap) || a.i - b.i), late = mins > 25;
  for (const e of of('batidor')) if (!e.q.length && hood.length) { const h = hood[Math.floor(rnd(S) * hood.length)].home, a = rnd(S) * 2 - 1, c = rnd(S) * 2 - 1; order(S, s.i, { k: 'mv', u: [e.i], p: { b: cap.b, ...nearestPass(T, offset(h, a * 26, c * 26, body.R), 'land') } }); }
  for (const e of of('sonda')) if (!e.q.length && !e.tr && (S.t + e.i * 10) % 400 < L.think) { const o = foes[Math.floor(rnd(S) * foes.length)]; if (o?.home && !S.bodies[o.home.b].dead) { const p = offset(o.home, (rnd(S) * 2 - 1) * 22, (rnd(S) * 2 - 1) * 22, S.bodies[o.home.b].R); order(S, s.i, { k: 'mv', u: [e.i], p: { b: o.home.b, x: p.x, y: p.y, z: p.z } }); } }
  // --- The orbital builder takes the first free moon.
  // The crystal world is worth more than any moon: the first of them goes there.
  const gem = genius && !off.gambit && inc > 300 ? S.bodies.find(b => KINDS[b.kind].crystal && !b.dead && b.i !== cap.b && poles(S, s.i, b.i) < POLES && !P.some(q => q.b === b.i)) : null, jew = gem ? of('arquitecta').slice(0, 2) : []; for (const e of jew) if (!e.tr && e.b !== gem.i && !e.q.some(o => o.b === gem.i)) { const t = terrain(gem); order(S, s.i, { k: 'mv', u: [e.i], p: { b: gem.i, ...t.at(t.land.indexOf(t.main)) } }); }
  for (const e of of('arquitecta')) if (!jew.includes(e) && !e.tr && KINDS[S.bodies[e.b].kind].gas !== true) { const ok = b => b.need > 0 && !b.start && !b.dead && !b.smash, m = S.bodies.find(b => ok(b) && b.orbit === home.b) || S.bodies.find(ok); if (m && e.b !== m.i && bot > 1 && !e.q.some(o => o.b === m.i)) { const t = terrain(m); order(S, s.i, { k: 'mv', u: [e.i], p: { b: m.i, ...t.at(t.land.indexOf(t.main)) } }); } }
  // --- Where to strike. march: a target for the army. While somebody can be reached on foot, nothing on another world counts: sent there without a way across,
  // it stood still for ever. After 25 minutes everybody knows where everybody lives: straight to the nearest base, instead of pecking at extractors.
  const target = (march = false, from = null) => { if (late && hood.length) { const c = S.ents.find(o => o.k === 'capitana' && o.s === hood[0].i && o.hp > 0 && !o.tr && (march || seen(S, s.team, o))); if (!c || c.b === cap.b) { const h = c || hood[0].home; return { b: cap.b, x: h.x, y: h.y, z: h.z }; } } let best = null, bv = 0; for (const o of F.l) { if (march && hood.length && o.b !== cap.b) continue; let v = o.k === 'capitana' ? 6 : isB(o.k) ? BUILDS[o.k].cost / 900 : 0; if (from && o.b === from.b) v /= 0.5 + chord(o, from); if (v > bv) { bv = v; best = o; } } if (best) return best; const h = (march && hood.length ? hood[0] : foes[0])?.home; if (!h || S.bodies[h.b].dead) return null; if (!march || h.b !== cap.b || !from || chord(h, from) * body.R > 14) return { b: h.b, x: h.x, y: h.y, z: h.z };
    const q = T.spots.length ? T.spots[Math.floor(rnd(S) * T.spots.length)] : h; return { b: cap.b, x: q.x, y: q.y, z: q.z }; };
  // --- Nuclear missiles: where it hurts most, never on its own, and several at once where there is an umbrella.
  if (bot > 0 && of('silo').length) {
    const ready = of('silo').filter(f => f.am > 0 && !(mind && A.keep > S.t)), cover = o => F.l.filter(q => q.k === 'paraguas' && q.b === o.b && chord(q, o) * S.bodies[o.b].R < BUILDS.paraguas.shield).length; if (ready.length) { let best = null, bv = S.t - (A.war || -9e9) < 900 ? 4000 : 7000; const l = F.l.filter(o => (o.k === 'capitana' && S.t - o.t < 30) || (isB(o.k) && o.c >= 1500) || (L.wit > 0.9 && o.c >= 800 && S.t - o.t < 30)).sort((a, b) => b.c - a.c || a.i - b.i).slice(0, 24);
      for (const o of l) { const Rb = S.bodies[o.b].R; if (o.b === cap.b && chord(o, cap) * Rb < NOVA.r * 1.6) continue; let v = 0; for (const q of F.l) if (q.b === o.b && chord(q, o) * Rb < NOVA.r * 0.8) v += q.k === 'capitana' ? 14000 : q.c; for (const q of mine) if (q.b === o.b && chord(q, o) * Rb < NOVA.r) v -= DEFS[q.k].cost * 0.8; const u = cover(o); if (u && ready.length < 1 + u * 2) v *= 0.25; if (v > bv) { bv = v; best = o; } } if (best) { const u = cover(best); ready.slice(0, u ? 1 + u * 4 : best.k === 'capitana' && bot > 1 ? 2 : 1).forEach((f, i) => { const p = i ? offset(best, (rnd(S) * 2 - 1) * 6, (rnd(S) * 2 - 1) * 6, S.bodies[best.b].R) : best; order(S, s.i, { k: 'nk', f: f.i, p: { b: best.b, x: p.x, y: p.y, z: p.z } }); }); } } }
  if (bot > 1) for (const m of S.bodies) if (m.need && !m.dead && !m.smash && thrusters(S, s.i, m.i) >= m.need) { const t = target(); if (t && t.b !== cap.b && t.b !== m.i && !S.ents.some(q => q.k === 'capitana' && q.hp > 0 && side(S, q.s).team === s.team && (q.b === t.b || q.b === m.i))) order(S, s.i, { k: 'sm', m: m.i, t: t.b, p: t }); }
  if (bot > 1) dread(S, s, A, L, mine, cap, F);
  // --- The army.
  const army = units.filter(e => UNITS[e.k].w && e.k !== 'capitana' && !e.tr), here = army.filter(e => e.b === cap.b), idle = l => l.filter(e => !e.q.length), send = (l, k, p) => { if (l.length) order(S, s.i, { k, u: l.map(e => e.i), p: { b: p.b, x: p.x, y: p.y, z: p.z } }); }, sum = l => l.reduce((a, e) => a + worth(e), 0), fly = e => UNITS[e.k].layer === 'air' && e.k !== 'tormenta', wet = e => UNITS[e.k].layer === 'sea' || UNITS[e.k].layer === 'sub', orb = e => UNITS[e.k].layer === 'orb';
  // At home: as many as it takes and a little more, the nearest first; the rest goes on with what it was doing.
  let called = new Set(); if (mind && !off.watch) {
    // Whoever thinks looks further: a host on its way to the Comandante is answered before it arrives, with everybody it takes, from wherever they are; and she does not
    // wait for it alone, she goes where her own are.
    const come = F.l.filter(o => o.b === cap.b && !isB(o.k) && DEFS[o.k].w && canHit(o.k, cap.k) && S.t - o.t < 30 && chord(o, cap) * body.R < 40), V = come.reduce((a, o) => a + arm(o.k), 0), by = here.filter(e => chord(e, cap) * body.R < 24), G = by.reduce((a, e) => a + worth(e), 0) + mine.reduce((a, e) => a + (isB(e.k) && BUILDS[e.k].w && !(e.pg < 1) && e.b === cap.b && chord(e, cap) * body.R < 16 ? BUILDS[e.k].cost : 0), 0);
    if (V > 1200 && V * 1.3 > G) { const o1 = come.sort((a, b) => chord(a, cap) - chord(b, cap) || a.i - b.i)[0], l = here.filter(e => !by.includes(e) && !BOMBERS.includes(e.k) && canHit(e.k, o1.k) && (!wet(e) || UNITS[o1.k].layer !== 'land')).sort((a, b) => chord(a, cap) - chord(b, cap) || a.i - b.i), go1 = []; let v = G; for (const e of l) { if (v > V * 1.7) break; v += worth(e); called.add(e.i); const q = e.q[0]; if (!q || q.o !== 'am' || q.b !== cap.b || chord(q, cap) * body.R > 12) go1.push(e); } if (!A.sos || S.t - A.sos >= 15) { A.sos = S.t; send(go1, 'am', cap); send(by.filter(e => !e.q.length), 'am', o1); }
      if (V > G * 1.6 && cap.k === 'capitana' && !cap.tr && chord(o1, cap) * body.R < 24 && !(cap.run > S.t) && cap.q[0]?.o !== 'uc') { let m = null, mv = 0; for (const e of l.slice(0, 40)) { const d = chord(e, cap) * body.R; if (d > 70 || chord(e, o1) * body.R < d * 0.8) continue; const w = l.reduce((a, q) => a + (chord(q, e) * body.R < 9 ? worth(q) : 0), 0) / (12 + d); if (w > mv) { mv = w; m = e; } } const k = m ? 0 : 14 / Math.max(1, chord(o1, cap) * body.R), to = m || norm({ x: cap.x + (cap.x - o1.x) * k, y: cap.y + (cap.y - o1.y) * k, z: cap.z + (cap.z - o1.z) * k }); order(S, s.i, { k: 'mv', u: [cap.i], p: { b: cap.b, ...nearestPass(T, { x: to.x, y: to.y, z: to.z }, 'land') } }); cap.run = S.t + 30; } } }
  if (raid) { const mob = raiders.filter(o => o.s !== CRYSTAL || raid.s === CRYSTAL), need = mob.reduce((a, o) => a + arm(o.k), 0) * (1.3 + bot * 0.25) + 200, l = here.filter(e => canHit(e.k, raid.k) && !BOMBERS.includes(e.k) && chord(e, raid) * body.R < (L.wit > 0.5 ? 60 : 32)).sort((a, b) => chord(a, raid) - chord(b, raid) || a.i - b.i), go1 = []; let v = 0; for (const e of l) { if (v > need) break; v += worth(e); called.add(e.i); const q = e.q[0]; if (!q || q.o !== 'am' || q.b !== raid.b || chord(q, raid) * body.R > 7) go1.push(e); } if (!A.def || S.t - A.def >= 10) { A.def = S.t; send(go1, 'am', raid); } }
  // Worth keeping: the dear ones that are nearly gone go home to be mended.
  if (L.wit > 0.5) { const hurtL = here.filter(e => UNITS[e.k].cost >= 380 && !UNITS[e.k].plane && e.hp < UNITS[e.k].hp * 0.3 && chord(e, home) * body.R > 16 && e.q[0]?.o !== 'mv'); send(hurtL, 'mv', { b: cap.b, x: home.x, y: home.y, z: home.z }); for (const e of hurtL) called.add(e.i); }
  const free = here.filter(e => !called.has(e.i) && !(e.hp < UNITS[e.k].hp * 0.6 && e.q[0]?.o === 'mv' && UNITS[e.k].cost >= 380));
  // Raids: a handful of quick ones at something of theirs that nobody guards, again and again.
  if (L.raids && mins > 2.5) { A.ry = (A.ry || []).filter(i => byId(S, i)?.hp > 0); if (A.ry.length < 2 && S.t - (A.rt || 0) > L.raids * 10) { const quick = idle(free).filter(e => UNITS[e.k].layer !== 'air' && (e.k === 'enjambre' || e.k === 'soldado' || e.k === 'pirana' || e.k === 'ascua')), y = quick.some(wet) ? 'sea' : 'land', l = quick.filter(e => (y === 'sea') === wet(e) && (y === 'sea' || !cut)).slice(0, 5 + bot * 2); if (l.length >= 4) { A.ry = l.map(e => e.i); A.rt = S.t; } }
    const l = A.ry.map(i => byId(S, i)).filter(e => e && e.b === cap.b && !called.has(e.i)); if (l.length && l.every(e => !e.q.length)) { let best = null, bv = 0; for (const o of F.l) { if (o.b !== cap.b || !isB(o.k) || !(BUILDS[o.k].m || BUILDS[o.k].e || BUILDS[o.k].radar)) continue; if (!wet(l[0]) && T.land && T.land[T.cell(o)] !== T.land[T.cell(l[0])]) continue; const g = F.l.reduce((a, q) => a + (q.b === o.b && DEFS[q.k].w && chord(q, o) * body.R < 12 ? arm(q.k) : 0), 0), v = o.c / (200 + g) / (0.3 + chord(o, l[0])); if (v > bv) { bv = v; best = o; } } if (best) send(l, 'am', best); else A.ry = []; } } else A.ry = [];
  const walk = q => q.b === cap.b && !(T.land && T.land[T.cell(q.c)] !== T.land[T.cell(cap)]), hunt = P ? victim(S, A, P, all, walk) : null, onPrey = hunt ? { b: hunt.b, x: hunt.c.x, y: hunt.c.y, z: hunt.c.z } : null;
  const busy = new Set(A.ry), main = free.filter(e => !busy.has(e.i) && !fly(e) && !orb(e));
  // The two hosts (ground and sea): gather, close in together, strike, and come back if it goes badly.
  for (const y of ['land', 'sea']) {
    const l = main.filter(e => (y === 'sea') === wet(e) && (y === 'sea' || !cut || UNITS[e.k].layer === 'air')); if (!l.length) continue; const G = (A.g ||= {})[y] ||= { st: 0, t: 0 }, V = sum(l), prized = y === 'land' ? onPrey : null, foe = prized ? hunt.near * 1.25 + 900 : y === 'land' ? F.land + F.air * 0.35 : F.sea + F.land * 0.2, wall = prized ? hunt.tur : F.tur, aimAt = at => prized || target(true, at);
    if (G.st && S.t - G.t > 1500) G.st = 0; const plan = mind && !off.plans && y === 'land' ? A.op : null; if (!G.st && G.op) verdict(S, A, G);
    if (!G.st) { if (quiet) continue; const t = aimAt(l[0]), least = prized ? 1100 + mins * 150 : L.army * (1 + mins * 0.45) * (y === 'sea' ? 0.7 : 1) * (plan === 'masa' ? 2 : 1); if (t && !(t.b !== cap.b && stuck) && !(S.t < (G.cool || 0)) && ((V > least && V > (foe + wall * 0.4) * L.nerve) || n >= CAP * 0.82 || (mins > 12 && V > least * 2.5))) {
        if (t.b !== cap.b) { if (V > least * 1.5 || full) { A.wave++; send(idle(l).filter(e => UNITS[e.k].layer === 'land'), 'am', t); } continue; }
        const d = chord(t, l[0]) * body.R; G.st = 1; G.t = S.t; G.n = l.length; G.to = { b: t.b, x: t.x, y: t.y, z: t.z }; G.b = null; G.go = 0; if (plan) { G.op = plan; G.v0 = V; G.d0 = A.dt; G.g0 = A.gt; } let q = null; if (d > 42) { const k = 1 - 27 / d; q = nearestPass(T, norm({ x: l[0].x + (t.x - l[0].x) * k, y: l[0].y + (t.y - l[0].y) * k, z: l[0].z + (t.z - l[0].z) * k }), y); if (y === 'land' && T.land && T.land[T.cell(q)] !== T.land[T.cell(l[0])]) q = null; } if (q) { G.at = { b: cap.b, x: q.x, y: q.y, z: q.z };
          // The pincer: half of them go round and come in from another side at the same time.
          if (plan === 'pinza' && l.length >= 8) { const c = q.x * t.x + q.y * t.y + q.z * t.z, u = norm({ x: q.x - t.x * c, y: q.y - t.y * c, z: q.z - t.z * c }), v = { x: t.y * u.z - t.z * u.y, y: t.z * u.x - t.x * u.z, z: t.x * u.y - t.y * u.x }, h = (rnd(S) < 0.5 ? -1 : 1) * 27 / body.R, p2 = nearestPass(T, norm({ x: t.x + v.x * h, y: t.y + v.y * h, z: t.z + v.z * h }), y); if (!T.land || T.land[T.cell(p2)] === T.land[T.cell(l[0])]) { G.at2 = { b: cap.b, x: p2.x, y: p2.y, z: p2.z }; G.b = l.filter((e, i) => i % 2).map(e => e.i); } }
          if (G.b) { const w2 = new Set(G.b); send(l.filter(e => !w2.has(e.i)), 'am', G.at); send(l.filter(e => w2.has(e.i)), 'am', G.at2); } else send(l, 'am', G.at); } else { G.st = 2; A.wave++; send(l, 'am', G.to); } } continue; }
    const wing2 = G.st === 1 && G.b ? new Set(G.b) : null, leadOf = e => (G.st === 1 ? (wing2?.has(e.i) ? G.at2 : G.at) : G.to), there = l.filter(e => chord(e, leadOf(e)) * body.R < (G.st === 1 ? 13 : 24));
    // The other side at the front, as far as it can see: against too much it turns back and comes again with more.
    if (there.length && L.wit > 0) { let bad = 0; for (const o of F.l) if (o.b === cap.b && S.t - o.t < 40 && DEFS[o.k].w && chord(o, there[0]) * body.R < 20) bad += arm(o.k) * (isB(o.k) ? 1.3 : 1); if (bad > sum(l.filter(e => chord(e, there[0]) * body.R < 22)) * L.hold && n < CAP * 0.8 && !late) { G.st = 0; G.cool = S.t + 250; send(l.filter(e => chord(e, home) * body.R > 18), 'mv', { b: cap.b, x: home.x, y: home.y, z: home.z }); continue; } }
    if (G.st === 1) { if (there.length > l.length * 0.6 || S.t - G.t > (G.b ? 600 : 450)) {
          // Everything at once: first the bait and the missiles, and when they fall, the army and the bombers.
          if (G.op && !G.go) { G.go = S.t; A.sky = { b: G.to.b, x: G.to.x, y: G.to.y, z: G.to.z, t: S.t + 300 }; const Rb = body.R, shots = of('silo').filter(f => f.am > 0); let best = null, bv = 3500; if (shots.length) for (const o of F.l) { if (o.b !== cap.b || chord(o, G.to) * Rb > 30 || chord(o, cap) * Rb < NOVA.r * 1.6 || l.some(e => chord(e, o) * Rb < NOVA.r + 3)) continue; let v = 0; for (const q of F.l) if (q.b === o.b && chord(q, o) * Rb < NOVA.r * 0.8) v += q.k === 'capitana' ? 14000 : q.c * (DEFS[q.k].w ? 1.5 : 1); if (v > bv) { bv = v; best = o; } }
            if (best) { const u = F.l.filter(q => q.k === 'paraguas' && q.b === best.b && chord(q, best) * Rb < BUILDS.paraguas.shield).length; let far = 0; if (shots.length > u) shots.slice(0, u ? 1 + u * 3 : 2).forEach((f, i) => { const p = i ? offset(best, (rnd(S) * 2 - 1) * 7, (rnd(S) * 2 - 1) * 7, Rb) : best; order(S, s.i, { k: 'nk', f: f.i, p: { b: best.b, x: p.x, y: p.y, z: p.z } }); far = Math.max(far, novaTime(S, f, best.b, best)); }); G.go += Math.floor(far * 10); }
            if (G.op === 'cebo') { let o = null, bd = 0; for (const q of F.l) if (q.b === cap.b && isB(q.k) && !BUILDS[q.k].w) { const d = chord(q, G.to) * Rb; if (d > 20 && d < 90 && d > bd && (!T.land || T.land[T.cell(q)] === T.land[T.cell(there[0] || l[0])])) { bd = d; o = q; } } const few1 = l.filter(e => UNITS[e.k].layer === 'land').sort((a, b) => UNITS[b.k].spd - UNITS[a.k].spd || a.i - b.i).slice(0, Math.max(3, Math.min(8, Math.floor(l.length * 0.2)))); if (o && l.length > 7) { send(few1, 'am', o); G.go = Math.max(G.go, S.t + 70); G.t = S.t - 380; } }
            if (of('chispa').length > 14 && L.tricks) A.tg = G.go; }
          if (G.op && S.t < G.go) continue; G.st = 2; G.t = S.t; A.wave++; send(l.filter(e => chord(e, home) * body.R > 16 || there.includes(e)), 'am', G.to); } else { const r = idle(l).filter(e => !there.includes(e)); if (r.length >= 6 || sum(r) > 900) { if (G.b) { send(r.filter(e => !wing2.has(e.i)), 'am', G.at); send(r.filter(e => wing2.has(e.i)), 'am', G.at2); } else send(r, 'am', G.at); } } continue; }
    const back = idle(l).filter(e => chord(e, home) * body.R < 18), out = idle(l).filter(e => chord(e, home) * body.R >= 18); if (back.length >= 6 + bot || sum(back) > 1200) { send(back, 'am', G.to); G.t = S.t; }
    if (out.length > there.length * 0.3 || out.length > 5) { const t = aimAt(out[0]); if (t && t.b === cap.b) { G.to = { b: t.b, x: t.x, y: t.y, z: t.z }; G.t = S.t; send(out, 'am', G.to); } } if (sum(l) < 300) G.st = 0;
    // The Comandante in sight of the host is the whole war: everybody on her.
    if (L.focus && S.t % 30 < L.think) { const c = F.l.find(o => o.k === 'capitana' && o.b === cap.b && S.t - o.t < 10 && l.some(e => chord(e, o) * body.R < 16)); if (c) { const q = l.filter(e => canHit(e.k, 'capitana') && chord(e, c) * body.R < 20 && !(e.q[0]?.o === 'at' && e.q[0].t === c.i)); if (q.length && sum(q) > 700) order(S, s.i, { k: 'at', u: q.map(e => e.i), t: c.i }); } }
  }
  if (mind && !off.hands) battle(S, s, A, army, F);
  // Hunters of the sky: whoever has a Comandante with little to shoot upwards has her only while nobody notices. All the bombers on her, and then on the next one.
  if (genius && !off.sky) { const B = here.filter(e => BOMBERS.includes(e.k) && !called.has(e.i)), V = sum(B); if (V > 2500) { let q = P.find(o => o.i === A.wing && o.b === cap.b); const cost = o => o.aa * 1.1 + 2500 + o.d * 12, l = P.filter(o => o.b === cap.b && !o.c.tr).sort((a, b) => cost(a) - cost(b) || a.i - b.i); if (!q || cost(q) > V * 1.6) q = l[0] && cost(l[0]) < V ? l[0] : null; if (q) { A.wing = q.i; const l2 = B.filter(e => !(e.q[0]?.o === 'at' && e.q[0].t === q.c.i)); if (l2.length) order(S, s.i, { k: 'at', u: l2.map(e => e.i), t: q.c.i }); } else A.wing = -1; } else A.wing = -1; }
  // The wing: fighters watch over home and go with the bombers; these look for something dear with a clear sky.
  const wing = free.filter(fly), bombs = wing.filter(e => BOMBERS.includes(e.k)), fight1 = wing.filter(e => FIGHTERS.includes(e.k)), aaAt = o => F.l.reduce((a, q) => a + (q.b === o.b && hitsAir(q.k) && chord(q, o) * body.R < 15 ? arm(q.k) : 0), 0);
  if (bombs.length && !(genius && A.wing >= 0)) { const V = sum(bombs), idleB = idle(bombs), joint = mind && A.sky && A.sky.t > S.t ? A.sky : null, wait = mind && !joint && A.g?.land?.st === 1 && S.t - A.g.land.t < 500, st = !quiet && !wait && (joint ? bombs.length > 2 : bombs.length >= 5 + bot || V > 3000); if (st && idleB.length > bombs.length * 0.5) { let best = null, bv = 0; for (const o of F.l) { if (o.b !== cap.b || (o.k !== 'capitana' && !isB(o.k)) || (!isB(o.k) && S.t - o.t > 100)) continue; const g = aaAt(o), near = joint && o.b === joint.b && chord(o, joint) * body.R < 26; if (g > V * (near ? 1 : L.dare)) continue; const B = DEFS[o.k], v = (o.k === 'capitana' ? (V > 5000 ? 16000 : 2500) : B.cost * (B.m || B.e || B.pq || B.ammo ? 1.4 : 1)) / (700 + g * 2.5) / (0.5 + chord(o, idleB[0])) * (near ? 5 : 1); if (v > bv) { bv = v; best = o; } } if (best) order(S, s.i, { k: 'at', u: idleB.map(e => e.i), t: best.i }); else send(idleB.filter(e => chord(e, home) * body.R > 14), 'mv', { b: cap.b, x: home.x, y: home.y, z: home.z }); }
    else if (!st) send(idleB.filter(e => chord(e, home) * body.R > 14), 'mv', { b: cap.b, x: home.x, y: home.y, z: home.z }); }
  if (fight1.length) { const o = F.l.find(q => q.b === cap.b && UNITS[q.k]?.layer === 'air' && S.t - q.t < 20 && aaAt(q) < sum(fight1)); if (o) send(idle(fight1), 'am', o); else if (bombs.length && bombs[0].q.length) { const e = bombs[0]; send(idle(fight1).slice(0, Math.ceil(fight1.length * 0.7)).filter(q => chord(q, e) * body.R > 12), 'am', { b: e.b, x: e.x, y: e.y, z: e.z }); } }
  // What fights from orbit goes from world to world.
  const guns = idle(army.filter(e => e.k === 'lanza' || e.k === 'eclipse')); if (guns.length && (sum(guns) > 10000 || guns.some(e => e.b !== cap.b))) { const t = target(); if (t) send(guns, 'am', t); } const wasps = idle(army.filter(e => e.k === 'avispa')), ov = F.l.find(o => UNITS[o.k]?.layer === 'orb' && S.t - o.t < 100); if (ov && wasps.length > 2) send(wasps, 'am', ov);
  // Those who already landed on another world keep going from one thing to the next.
  const far = idle(army.filter(e => e.b !== cap.b && !orb(e))); if (far.length) { const by = new Map(); for (const e of far) { const l = by.get(e.b); if (l) l.push(e); else by.set(e.b, [e]); } for (const [b, l] of by) { let t = null, bv = 0; for (const o of F.l) if (o.b === b) { const v = (o.k === 'capitana' ? 9 : 1) / (0.1 + chord(o, l[0])); if (v > bv) { bv = v; t = o; } } if (!t) { const h = foes.find(o => o.home && o.home.b === b)?.home; if (h && chord(h, l[0]) * S.bodies[b].R > 10) t = h; } if (t) send(l, 'am', { b, x: t.x, y: t.y, z: t.z }); } }
}

// ---------------- Keeping everybody together ----------------
// A number that says whether two games are the same (every few seconds the host sends its own).
export function check(S) { let h = S.t | 0; const f = v => { h = (Math.imul(h ^ Math.floor(v * 1e6), 16777619) + 1) | 0; }; f(S.rng); for (const s of S.sides) { f(s.m); f(s.e); } for (const e of S.ents) { f(e.i); f(e.x); f(e.y); f(e.z); f(e.hp); } return h >>> 0; }
export const pack = S => JSON.stringify({ ...S, ev: undefined });
export const unpack = t => JSON.parse(t);
