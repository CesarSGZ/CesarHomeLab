// DERIVA: what waits between one milestone boss and the next, from wave 333 to 1000 and beyond (César, December 2026: «nuevos bosses,
// habilidades, investigaciones, monstruos… repartidos hasta la oleada 1000… sorpresas, eventos, cosas notables distinguibles»).
// Data and pure functions only (a leaf: it imports nothing, like deriva-raids.js). What they do and look like:
//   deriva/encounters.js  the great encounters (ENCOUNTERS): seven waves that are played in a way no other wave is.
//   deriva/freaks.js      the creatures with a trick of their own (FREAKS) and the golden one.
// The milestone bosses every 50 waves are still the walls. An encounter is won more often than not: it is there to be remembered.

// ---------------- Great encounters ----------------
// `life`: its life as a share of the wave's (EncounterRun.raise). `horde`: how much of the ordinary wave comes with it. `phases` as in
// SETPIECES (attack ids of setpieces.js); what only that encounter does is its kit (encounters.js). They come back every ENCOUNTER_CYCLE.
export const ENCOUNTER_CYCLE = 700, ENCOUNTER_HORDE = 0.4;
export const ENCOUNTERS = Object.freeze([
  { n: 412, id: 'tren', base: 'crystaltrain', name: 'El Tren de Cristal', title: 'El que no para en ninguna estación', color: 0x55e0ff, life: 0.2, scale: 1, enrage: 0, press: 0.35, icon: 'train',
    phases: [[], [], []], intro: 'Vibran los raíles… y aquí no hay raíles. Algo muy largo se ha desviado hacia nosotros.',
    text: 'Da tres vueltas a la estación por encima de lo que hayas construido y descarga en cada parada. Al acabar la tercera se estrella contra el reactor. Cada vagón hace una cosa: descarriar los peores primero merece la pena.',
    todo: 'Dispara al vagón escudo lo primero: mientras esté enganchado, la locomotora recibe un tercio del daño. Tienes tres vueltas.' },
  { n: 478, id: 'cazadora', base: 'huntress', name: 'La Cazadora', title: 'Ha cruzado medio vacío por ti', color: 0xff3a6a, life: 0.18, scale: 1, enrage: 0, press: 0.25, icon: 'target',
    phases: [[], [], []], intro: 'Hay algo dentro desde hace un rato. No ataca la estación. Te está siguiendo a ti.',
    text: 'Invisible, te ronda y se lanza en línea recta. Si esquivas el salto se clava en el suelo y queda aturdida: es el momento de que todo le dispare. Si te alcanza, vuelve a desaparecer.',
    todo: 'Mira las huellas rojas en el suelo. Cuando se marque la línea, esquiva (Espacio) hacia un lado.' },
  { n: 535, id: 'gemelas', base: 'twinsun', name: 'Las Gemelas', title: 'Una arde, la otra hiela, ninguna muere sola', color: 0xffb04a, life: 0.023, scale: 1, enrage: 150, press: 0.35, icon: 'twins',
    phases: [['meteors'], ['meteors', 'storm'], ['storm', 'meteors']], intro: 'Dos firmas, un solo latido. Si se apaga una, la otra la enciende.',
    text: 'Entre las dos hay un hilo que corta lo que pilla en medio. Cuando una cae, la otra la levanta en diez segundos: tienen que caer juntas.',
    todo: 'Bájalas a la vez. Si una cae y a la otra le queda mucha vida, no malgastes nada: guárdalo para cuando las dos estén bajas.' },
  { n: 635, id: 'titiritera', base: 'puppeteer', name: 'La Titiritera', title: 'Aquí todos bailan', color: 0xd06aff, life: 0.03, scale: 1, enrage: 150, press: 0.35, icon: 'strings',
    phases: [['slam'], ['slam', 'storm'], ['storm', 'slam']], intro: 'Los robots… no responden. Hay hilos. Hay hilos por todas partes.',
    text: 'Baja sus hilos sobre tus mejores robots y los pone a bailar contra ti. Cada hilo cuelga de un nudo que se puede romper: al cortarlo, el robot vuelve a ser tuyo y ella lo nota.',
    todo: 'No dispares a tus robots: busca los nudos morados que flotan sobre ellos. Cada uno que cortas le quita vida a ella.' },
  { n: 712, id: 'relojero', base: 'clockmaker', name: 'El Relojero', title: 'Ya habéis perdido. Todavía no lo sabéis', color: 0xe8c060, life: 0.05, scale: 1, enrage: 0, press: 0.4, icon: 'clock2',
    phases: [['quake'], ['quake', 'storm'], ['storm', 'quake']], intro: 'El reloj de a bordo va hacia atrás. Todos los relojes van hacia atrás.',
    text: 'Pone un reloj enorme en el suelo de la estación. Lo que toca la aguja larga se queda parado. Y cada cierto tiempo intenta rebobinar: si lo consigue, recupera la vida que le has quitado.',
    todo: 'Muévete por delante de la aguja. Cuando empiece a rebobinar, descárgale todo: quitarle un 3 % le corta el hechizo.' },
  { n: 785, id: 'acorazado', base: 'dreadnought', name: 'El Acorazado', title: 'Dieciocho mil toneladas de cristal', color: 0xff6a3a, life: 0.022, scale: 1, enrage: 0, press: 0.45, icon: 'ship',
    phases: [[], [], []], intro: 'No es un Vítreo. Es una nave. Es una nave hecha de Vítreos.',
    text: 'Se pone de costado junto a una de tus zonas y la bombardea con cuatro cañones. Con los cañones en pie su casco no nota nada. Sin ellos se incendia y enseña el núcleo. Luego cambia de zona y vuelta a empezar.',
    todo: 'Primero los cañones, con lo que llegue al borde de la zona. Cuando arda, todo al núcleo.' },
  { n: 875, id: 'reflejo', base: 'otheryou', name: 'Tu Reflejo', title: 'Sabe jugar a esto tan bien como tú', color: 0x9fd8ff, life: 0.026, scale: 1, enrage: 150, press: 0.4, icon: 'mirror',
    phases: [[], [], []], intro: 'Se abre la esclusa y entra… un marine. Lleva tu armadura. Lleva tu cara.',
    text: 'Usa tu granada, tu orbital, tu escudo y tu bomba de vacío, a los niveles a los que tú los has subido. Esquiva. Y levanta copias de cristal de tus mejores torretas.',
    todo: 'Cuando se ponga el escudo, acércate: solo tu rifle lo atraviesa. Rompe las copias de tus torretas antes de ir a por él.' },
]);
const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export function encounterFor(n) {
  const e = ENCOUNTERS.find(x => n >= x.n && (n - x.n) % ENCOUNTER_CYCLE === 0); if (!e) return null;
  const tier = 1 + (n - e.n) / ENCOUNTER_CYCLE; return { ...e, at: e.n, n, tier, hunt: true, life: e.life * (1 + 0.12 * (tier - 1)), name: tier > 1 ? `${e.name} · ${ROMAN[tier] || tier}` : e.name };
}
export const nextEncounter = n => { for (let w = Math.max(1, n); w < n + ENCOUNTER_CYCLE + 1; w++) { const e = encounterFor(w); if (e) return e; } return null; };

// ---------------- Creatures ----------------
// Bodies of the encounters: never in an ordinary wave (weight 0). `driven`: its run moves it (encounters.js), not the engine.
const body = (name, text, more) => ({ name, hp: 30000, speed: 1, dmg: 140, rate: 0.5, range: 2, radius: 1.2, scrap: 2500, shard: 60, boss: true, air: true, ghost: true, noslow: true, armor: 0.25, weight: 0, encounter: true, text, ...more });
// Pieces they leave on the field: things to shoot at.
const piece = (name, text, from, more) => ({ name, hp: 900, speed: 0, dmg: 30, rate: 0.5, range: 0, radius: 0.6, scrap: 60, shard: 1, static: true, spRole: 'piece', noslow: true, armor: 0.1, from, weight: 0, text, ...more });
// The creatures with a trick: what they do is in freaks.js (`freak`).
export const ENCOUNTER_ENEMIES = {
  crystaltrain: body('El Tren de Cristal', 'Da tres vueltas a la estación descargando Vítreos y se estrella contra el reactor. Cada vagón hace una cosa.', { from: 412, driven: true, radius: 1.3, dmg: 160 }),
  huntress: body('La Cazadora', 'No le interesa la estación: te quiere a ti. Esquiva su salto y quedará clavada.', { from: 478, driven: true, radius: 0.7, dmg: 150, armor: 0.1 }),
  twinsun: body('La Gemela de Fuego', 'Arde. Si cae sola, su hermana la levanta.', { from: 535, driven: true, radius: 0.9 }),
  twinmoon: body('La Gemela de Hielo', 'Hiela. Si cae sola, su hermana la levanta.', { from: 535, driven: true, radius: 0.9 }),
  puppeteer: body('La Titiritera', 'Pone a bailar a tus robots. Corta los nudos para soltarlos.', { from: 635, driven: true, radius: 1.3, armor: 0.3 }),
  clockmaker: body('El Relojero', 'Para lo que toca su aguja e intenta rebobinar el daño que le has hecho.', { from: 712, driven: true, radius: 1, armor: 0.3 }),
  dreadnought: body('El Acorazado', 'Una nave entera. Sin cañones, el casco se abre.', { from: 785, driven: true, radius: 2.4, armor: 0.35 }),
  otheryou: body('Tu Reflejo', 'Tu armadura, tus habilidades, tus torretas. En cristal.', { from: 875, driven: true, radius: 0.6, armor: 0.1 }),
  sp_wagon: piece('Vagón', 'Un vagón del Tren de Cristal. Cada uno hace una cosa.', 412, { radius: 1, static: true }),
  sp_knot: piece('Nudo', 'De aquí cuelga un robot tuyo. Rómpelo y vuelve contigo.', 635, { radius: 0.5, air: true }),
  sp_cannon: piece('Cañón del Acorazado', 'Bombardea la zona entera. Con los cuatro rotos, la nave se incendia.', 785, { radius: 0.9 }),
  sp_mirror: piece('Torreta de cristal', 'Una copia de una torreta tuya, que dispara contra las demás.', 875, { radius: 0.5 }),

  goldling: { name: 'El Dorado', hp: 900, speed: 2.5, dmg: 0, rate: 1, range: 0.1, radius: 0.45, freak: 'gold', air: true, ghost: true, noslow: true, scrap: 0, shard: 0, cost: 0, from: 333, weight: 0,
    text: 'No ataca a nadie: corre. Cada golpe le arranca chatarra y, si lo matas antes de que se vaya, deja tanta como una oleada entera.' },
  turretthief: { name: 'Mudanzas', hp: 3600, speed: 1.9, dmg: 60, rate: 0.6, range: 1.1, radius: 0.65, freak: 'thief', freakThief: true, armor: 0.2, scrap: 90, shard: 3, cost: 34, from: 436, weight: 0.3,
    text: 'Un cangrejo enorme que arranca una torreta del suelo, se la pone en el lomo y se la lleva por donde vino. Mátalo antes de que salga y la torreta vuelve a su sitio, entera.' },
  bellringer: { name: 'Campanero', hp: 4200, speed: 0.9, dmg: 70, rate: 0.5, range: 1.4, radius: 0.7, freak: 'bell', freakBell: true, armor: 0.25, scrap: 100, shard: 3, cost: 38, from: 488, weight: 0.28,
    text: 'Toca su campana cada seis segundos. Hasta donde llega la onda, ningún Vítreo puede morir durante un segundo y medio, y todos corren más. Que no llegue acompañado.' },
  scrapgolem: { name: 'Gólem de chatarra', hp: 6000, speed: 0.8, dmg: 130, rate: 0.5, range: 1.5, radius: 0.85, freak: 'golem', freakGolem: true, breaker: true, armor: 0.3, scrap: 160, shard: 5, cost: 52, from: 568, weight: 0.26,
    text: 'Se hace el cuerpo con las torretas que tienes rotas: cada una que recoge lo hace más grande y más duro. Al morir las suelta todas, reparadas a medias.' },
  cometball: { name: 'Bola de demolición', hp: 5200, speed: 1.4, dmg: 170, rate: 0.5, range: 1.2, radius: 0.8, freak: 'comet', freakComet: true, noslow: true, armor: 0.3, scrap: 150, shard: 5, cost: 50, from: 662, weight: 0.26,
    text: 'Se hace una bola y sale disparado: rebota en las paredes y arrolla lo que encuentra. Al tercer rebote queda panza arriba y mareado. Ahí recibe el triple.' },
  darklighthouse: { name: 'Faro negro', hp: 7400, speed: 0.55, dmg: 90, rate: 0.5, range: 1.6, radius: 0.75, freak: 'lighthouse', freakLighthouse: true, noslow: true, armor: 0.35, scrap: 200, shard: 6, cost: 64, from: 792, weight: 0.22,
    text: 'Alto como una grúa. Su haz gira despacio y lo que ilumina deja de disparar. Como es tan alto, lo ven y le disparan desde el doble de lejos.' },
  matryoshka: { name: 'Matrioska', hp: 9000, speed: 1, dmg: 160, rate: 0.6, range: 1.2, radius: 0.85, freak: 'doll', freakDoll: true, armor: 0.45, scrap: 220, shard: 7, cost: 70, from: 894, weight: 0.22,
    text: 'Rompes una y dentro hay otra: más pequeña, más rápida y con menos coraza. Cuatro veces. La última corre como un demonio hacia el reactor.' },
};
export const FREAKS = Object.freeze(Object.keys(ENCOUNTER_ENEMIES).filter(id => ENCOUNTER_ENEMIES[id].freak && id !== 'goldling'));
// What each trick looks like on the «how to stop it» list.
export const FREAK_TRAITS = [
  ['freakThief', 'Se lleva torretas', 'Mátalo antes de que cruce la brecha: la torreta vuelve a su sitio. Si escapa, queda rota (no perdida) donde estaba.'],
  ['freakBell', 'Hace inmortales a los suyos', 'Cada campanada los protege segundo y medio. Espera a que pase y entonces descarga.'],
  ['freakGolem', 'Se hace de tus ruinas', 'Con la estación reparada llega pequeño. Los mecánicos que levantan torretas le quitan el material.'],
  ['freakComet', 'Rebota', 'Las barricadas lo frenan. Al tercer rebote se queda boca arriba: recibe el triple.'],
  ['freakLighthouse', 'Apaga con la luz', 'No dejes toda tu defensa en el mismo lado: el haz no puede estar en dos sitios.'],
  ['freakDoll', 'Capas', 'Las grandes, con láser y raíl. La pequeña, con lo que tengas cerca del reactor.'],
];

// ---------------- The golden one ----------------
// A surprise, not a schedule you can read: one wave in about thirty from 333 (the same for everybody), never with a boss nor an encounter.
export const GOLD_FROM = 333, GOLD_EVERY = 31, GOLD_SECS = 22;
export const goldFor = n => { if (n < GOLD_FROM) return false; const k = Math.floor((n - GOLD_FROM) / GOLD_EVERY), w = GOLD_FROM + k * GOLD_EVERY + (k ? (k * 7) % 13 : 0); return n === (w % 50 === 0 || encounterFor(w) ? w + 1 : w); };
