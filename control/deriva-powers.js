// DERIVA: boss trophies and pacts. Data and pure rules only (the model, the API and the tests import it; nothing here imports them).
// What each one does during a wave is in control/deriva/powers.js; the numbers that are plain multipliers are applied by the
// model itself (powK in deriva-model.js), so the panels show them too.

// ---------- Trophies ----------
// Every milestone boss you beat lets you keep ONE of three powers, for ever. `color` is the boss's. A power is `boss:id`.
// mods: plain multipliers (see MOD_KEYS). Everything else is code in powers.js.
const T = (id, icon, name, text, mods) => Object.freeze({ id, icon, name, text, ...(mods ? { mods } : {}) });
export const TROPHIES = Object.freeze({
  colosorey: [
    T('puno', 'fist', 'Puño del Rey', 'Cada 14 s un puño de oro cae donde más Vítreos se juntan: les quita un 18 % de vida y los deja aturdidos.'),
    T('corona', 'crown', 'La corona', 'Al empezar cada oleada corona a tus 5 mejores torretas: hacen un 60 % más de daño.'),
    T('piel', 'shield', 'Piel de coloso', 'Barricadas un 60 % más duras y compuertas un 40 % más.', { wallHp: 1.6, hatchHp: 1.4 }),
  ],
  madre: [
    T('crias', 'bug', 'Crías leales', 'Cada 12 s el reactor suelta diez crías tuyas que vuelan hasta un Vítreo y revientan.'),
    T('colmena', 'hive', 'Instinto de colmena', 'Cada robot pega un 8 % más por cada otro robot a menos de 5 casillas (hasta +48 %).'),
    T('muda', 'egg', 'Muda', 'Cuando te rompen una torreta deja un capullo: a los 10 s renace sola al 60 % de vida (hasta 8 por oleada).'),
  ],
  garra: [
    T('abordaje', 'skull', '¡Al abordaje!', 'Cada 16 s le robas el mando al Vítreo más duro que haya dentro: se queda quieto y revienta encima de los suyos.'),
    T('botin', 'coins', 'Parte del botín', 'Un 15 % más de chatarra por baja y al acabar cada oleada.', { loot: 1.15 }),
    T('tripulacion', 'anchor', 'La tripulación de Garra', 'En cada oleada ocho piratas tuyos saltan a defender la compuerta por la que más entra.'),
  ],
  tirano: [
    T('garras', 'claw', 'Garras bajo el suelo', 'Cada 10 s salen garras del suelo bajo el grupo más grande: daño y 2,5 s clavados en el sitio.'),
    T('hambre', 'flame', 'Hambre del Tirano', 'Cada torreta pega más cuanto más mata: +1 % cada 15 bajas en la oleada, hasta +30 %.'),
    T('madriguera', 'burrow', 'Madriguera', 'Una torreta a punto de caer se mete bajo el suelo 5 s: nada la toca y sale con un 35 % más de vida. Una vez por oleada cada una.'),
  ],
  tragamundos: [
    T('mordisco', 'jaws', 'Mordisco', 'Todo Vítreo por debajo del 10 % de vida se lo traga una mandíbula. A los jefes, por debajo del 2 %.'),
    T('digestion', 'gear', 'Digestión', 'Cada torreta que te rompen alimenta a las demás: +2 % de daño hasta el final de la oleada (máximo +40 %).'),
    T('tentaculos', 'tentacle', 'Tentáculos del casco', 'De cada compuerta rota brota un tentáculo que azota a quien entra durante 25 s.'),
  ],
  leviatan: [
    T('canon', 'beam', 'Cañón del Leviatán', 'Tus cañones de raíl atraviesan la estación entera, de punta a punta, con un rayo el doble de ancho.'),
    T('marea', 'wave', 'Marea de luz', 'Cada 24 s una ola sale del reactor: empuja a los Vítreos, los frena 3 s y enfría a El Peregrino.'),
    T('latido', 'heart', 'Segundo latido', 'Una vez por oleada, cuando el reactor vaya a caer, aguanta al 25 % y suelta una onda que lo despeja todo.'),
  ],
  devoraluz: [
    T('quema', 'lamp', 'Luz que quema', 'Los Vítreos iluminados por un foco o una bengala reciben un 25 % más de daño.'),
    T('cura', 'sparkle', 'Luz que cura', 'Cada foco repara lo que tiene a menos de 3 casillas (un 0,8 % por segundo).'),
    T('nova', 'sun', 'Sol robado', 'Guarda la luz de lo que matas: cada octava parte de la oleada, un sol revienta sobre el grupo más grande.'),
  ],
  eclipse: [
    T('lunas', 'moon', 'Tres lunas', 'Tres lunas giran alrededor del reactor y aplastan lo que tocan.'),
    T('totalidad', 'hourglass', 'Totalidad', 'Cada 40 s el tiempo se para 3 s para todos los Vítreos. Para ti no.'),
    T('solar', 'bolt', 'Corona solar', 'Las torretas con más del 90 % de vida disparan un 18 % más rápido.'),
  ],
  peregrino: [
    T('paso', 'boot', 'Paso del Peregrino', 'Tu rifle pega el triple y cada 5 s una onda dorada aturde a lo que se te acerca.', { player: 3 }),
    T('frio', 'snow', 'Frío del vacío', 'Todo Vítreo frenado recibe un 30 % más de daño.'),
    T('aliento', 'robot', 'Último aliento', 'Cada robot que cae se levanta una vez por oleada con la mitad de la vida.'),
  ],
  abismo: [
    T('pozo', 'spiral', 'Pozo del abismo', 'Cada 22 s se abre un pozo en el grupo más grande: los arrastra al centro y los va triturando.'),
    T('peso', 'anvil', 'Peso del abismo', 'Los que vuelan van un 35 % más lentos y reciben un 50 % más de daño.'),
    T('presion', 'core', 'Presión del fondo', 'Los golpes de los jefes al reactor duelen un 30 % menos.'),
  ],
  plaga: [
    T('esporas', 'spore', 'Esporas', 'Uno de cada diez Vítreos que matas suelta esporas que enferman a los de al lado.'),
    T('simbionte', 'leaf', 'Simbionte', 'Las torretas que llevan 4 s sin recibir golpes se curan solas (un 1,2 % por segundo).'),
    T('feromonas', 'heartbreak', 'Feromonas', 'Cada 26 s el grupo más grande se vuelve loco: durante 6 s se atacan entre ellos.'),
  ],
  hidra: [
    T('cabezas', 'twohead', 'Dos cabezas', 'Cada disparo de torreta tiene un 15 % de probabilidad de repetirse al momento.'),
    T('relevo', 'split', 'Corta una, salen dos', 'Cuando cae una torreta, las dos más cercanas se curan y disparan el doble durante 10 s.'),
    T('sangre', 'drop', 'Sangre de hidra', 'Mecánicos y torres de reparación curan un 50 % más.', { heal: 1.5 }),
  ],
  primigenio: [
    T('reflejos', 'mirror', 'Reflejos', 'Tus 4 mejores torretas tienen un doble del otro lado: todo su daño cuenta dos veces.'),
    T('desfase', 'ghost', 'Desfase', 'Uno de cada ocho golpes atraviesa tus torretas y robots sin hacerles nada.'),
    T('otrolado', 'portal', 'Al otro lado', 'El Vítreo que llega al reactor aparece de vuelta en la puerta por la que entró (una vez cada uno).'),
  ],
  coro: [
    T('canon', 'note', 'En canon', 'Cada 20 s tu estación canta: todas las torretas disparan un 80 % más rápido durante 4 s.'),
    T('silencio', 'mute', 'Silencio', 'Ningún Vítreo se cura. Ni solo, ni cantando, ni mordiendo.'),
    T('contrapunto', 'duet', 'Contrapunto', 'Cada golpe de un tipo de torreta distinto al anterior hace un 20 % más de daño.'),
  ],
  ariete: [
    T('derrumbe', 'door', 'Puerta trampa', 'Cuando te rompen una compuerta, revienta hacia fuera: empuja y hace mucho daño a los que esperaban.'),
    T('asedio', 'brick', 'Asedio largo', 'Las compuertas se fatigan a la mitad de velocidad.'),
    T('embestida', 'horn', 'Embestida', 'Tus robots corren un 35 % más y pegan un 25 % más.', { robotDmg: 1.25, robotSpeed: 1.35 }),
  ],
  nigromante: [
    T('levantaos', 'zombie', 'Levantaos', 'Cada cierto número de bajas, uno de los caídos se levanta y lucha para ti.'),
    T('almas', 'soul', 'Alma por alma', 'Cada tramo de la oleada que matas reconstruye gratis tu mejor torreta destruida.'),
    T('cosecha', 'scythe', 'Cosecha', 'Matar cura el reactor, también con un jefe delante.'),
  ],
  heraldo: [
    T('estrellas', 'star', 'Estrellas fugaces', 'Cada 5 s una estrella cae sobre el Vítreo con más vida.'),
    T('amigo', 'sky', 'Cielo amigo', 'Los sucesos de la estación te hacen un 60 % menos de daño.', { event: 0.4 }),
    T('constelacion', 'constellation', 'Constelación', 'Una torreta con 4 tipos distintos a menos de 4 casillas pega un 20 % más.'),
  ],
  fauces: [
    T('apetito', 'chain', 'Apetito', 'El daño que sobra al matar salta al Vítreo de al lado.'),
    T('umbral', 'gate', 'Fauces en la puerta', 'Todo Vítreo que cruza tus puertas pierde un 20 % de vida al entrar.'),
    T('tragabalas', 'hole', 'Tragabalas', 'Uno de cada tres disparos enemigos desaparece por el camino.'),
  ],
  prisma: [
    T('refraccion', 'prism', 'Refracción', 'Los disparos de pulso se parten al acertar y alcanzan a dos Vítreos más.'),
    T('espejo', 'thorns', 'Espejo roto', 'Cada golpe que recibe una torreta le devuelve un corte al Vítreo más cercano.'),
    T('olvido', 'brain', 'Olvido', 'Los Vítreos aprenden la mitad de rápido de tus armas.', { learn: 0.5 }),
  ],
  eco: [
    T('eco', 'echo', 'Eco de todo', 'Todos tus poderes que van con reloj saltan un 30 % antes.'),
    T('rebobinar', 'rewind', 'Rebobinar', 'La primera vez que el reactor baja del 35 % vuelve lo que te han roto en los últimos 25 s.'),
    T('memoria', 'book', 'Memoria de mil oleadas', 'Cada oleada te presta un poder de jefe que no tienes, al azar.'),
  ],
  tormenta: [
    T('rayo', 'storm', 'Rayo en cadena', 'Cada 4 s un rayo recorre a seis Vítreos.'),
    T('ojo', 'eye', 'Ojo de la tormenta', 'Nada puede apagar tus torretas.'),
    T('pararrayos', 'rod', 'Pararrayos', 'Cada torreta que te apagan vuelve cargada: +60 % de daño durante 8 s.'),
  ],
  arquitecta: [
    T('planos', 'plan', 'Planos de repuesto', 'Cada 30 s reconstruye gratis tu mejor torreta destruida.'),
    T('muros', 'wall', 'Muros vivos', 'Las barricadas que caen vuelven a crecer a los 15 s.'),
    T('jaula', 'cage', 'Jaula de cristal', 'Cada 28 s encierra al grupo más grande entre cristales durante 4 s.'),
  ],
});
export const POWER_IDS = Object.freeze(Object.entries(TROPHIES).flatMap(([boss, list]) => list.map(t => `${boss}:${t.id}`)));
export const powerDef = id => { const [boss, key] = String(id).split(':'); return TROPHIES[boss]?.find(t => t.id === key) || null; };

// ---------- Pacts ----------
// A rule that changes how you play until you beat a boss. `curse` is what it costs, `boon` what it gives while it lasts, `seal` what
// you keep for ever if you keep it to the end (each pact can be sealed up to SEAL_MAX times; every time adds the same again).
// skulls: how hard. mods: plain multipliers while it lasts. flag: the rule that needs code (engine/powers.js).
export const SEAL_MAX = 3;
const P = o => Object.freeze(o);
export const PACTS = Object.freeze({
  puertas: P({ name: 'Puertas abiertas', icon: 'door', skulls: 1, color: 0xff9a3c, curse: 'Compuertas y barricadas aguantan solo un 15 % de lo normal.', boon: 'Tus robots pegan el doble y aguantan un 60 % más.', mods: { wallHp: 0.15, hatchHp: 0.15, robotDmg: 2, robotHp: 1.6 }, seal: { text: '+8 % de daño de los robots', mods: { robotDmg: 1.08 } } }),
  silencio: P({ name: 'Voto de silencio', icon: 'mute', skulls: 1, color: 0xb7a6ff, flag: 'mute', curse: 'Nada de habilidades ni de llamar por radio.', boon: 'Todas las torretas disparan un 20 % más rápido.', mods: { turretRate: 1.2 }, seal: { text: '−8 % de recarga de tus habilidades', mods: { cool: 0.92 } } }),
  presa: P({ name: 'La presa eres tú', icon: 'target', skulls: 1, color: 0xff4a6a, flag: 'prey', curse: 'Si te derriban, el reactor pierde un 12 % de su vida.', boon: 'Tu rifle pega cinco veces más.', mods: { player: 5 }, seal: { text: '+40 % de daño de tu rifle', mods: { player: 1.4 } } }),
  memoria: P({ name: 'Memoria de elefante', icon: 'brain', skulls: 1, color: 0xff6fd8, flag: 'memory', curse: 'Los Vítreos resisten más todo lo que ya les has enseñado.', boon: 'Las armas que usas poco (menos de un 20 % de tu daño) pegan un 35 % más.', mods: {}, seal: { text: 'Los Vítreos aprenden un 12 % menos', mods: { learn: 0.88 } } }),
  quemarropa: P({ name: 'A quemarropa', icon: 'fist', skulls: 2, color: 0xff6a2a, curse: 'Tus torretas alcanzan un 38 % menos.', boon: 'Pegan un 55 % más.', mods: { turretRange: 0.62, turretDmg: 1.55 }, seal: { text: '+4 % de alcance de las torretas', mods: { turretRange: 1.04 } } }),
  noche: P({ name: 'La noche más larga', icon: 'moon', skulls: 2, color: 0x7a5cff, flag: 'night', curse: 'Todas las oleadas son a oscuras: solo ves lo que alumbras.', boon: 'Lo que está a la luz recibe un 45 % más de daño.', mods: {}, seal: { text: '+7 % de daño a lo iluminado', light: 0.07 } }),
  acero: P({ name: 'Hijos del acero', icon: 'robot', skulls: 2, color: 0xc9d3e6, curse: 'Tus torretas pegan un 40 % menos.', boon: 'Tus robots pegan 2,6 veces más y aguantan el doble.', mods: { turretDmg: 0.6, robotDmg: 2.6, robotHp: 2 }, seal: { text: '+12 % de vida de los robots', mods: { robotHp: 1.12 } } }),
  soldadura: P({ name: 'Sin soldadura', icon: 'wrench', skulls: 2, color: 0x6dff9c, curse: 'Reparar te cuesta el triple.', boon: 'Mecánicos y torres de reparación curan el doble.', mods: { repair: 3, heal: 2 }, seal: { text: 'Reparar cuesta un 10 % menos', mods: { repair: 0.9 } } }),
  reloj: P({ name: 'Contrarreloj', icon: 'hourglass', skulls: 2, color: 0xffe066, flag: 'clock', curse: 'A los 90 s de oleada los Vítreos empiezan a acelerarse, cada vez más.', boon: 'Si acabas antes de los 90 s cobras el doble de la recompensa.', mods: {}, seal: { text: 'Los primeros 20 s tus torretas disparan un 12 % más rápido', opening: 0.12 } }),
  caza: P({ name: 'Temporada de caza', icon: 'skull', skulls: 2, color: 0xff3a3a, flag: 'hunt', curse: 'En cada oleada entra un campeón con su nombre y un montón de vida.', boon: 'Cada campeón que cae deja media oleada de chatarra.', mods: {}, seal: { text: '+6 % de daño a los jefes', boss: 0.06 } }),
  tempestad: P({ name: 'Rumbo a la tempestad', icon: 'storm', skulls: 2, color: 0x55c8ff, flag: 'tempest', curse: 'Todas las oleadas traen un suceso (y las que ya traían uno, dos).', boon: 'Un 50 % más de esquirlas.', mods: { shards: 1.5 }, seal: { text: 'Los sucesos te hacen un 20 % menos de daño', mods: { event: 0.8 } } }),
  marea: P({ name: 'La marea negra', icon: 'wave', skulls: 3, color: 0x3a6aff, flag: 'horde', curse: 'Viene un 60 % más de Vítreos en cada oleada.', boon: 'Un 25 % más de chatarra por baja, además de la de los que vienen de más.', mods: { loot: 1.25 }, seal: { text: '+7 % de chatarra', mods: { loot: 1.07 } } }),
  corazon: P({ name: 'Corazón de cristal', icon: 'heart', skulls: 3, color: 0x3ff0d0, curse: 'Tu reactor tiene menos de la mitad de vida (un 45 %).', boon: 'Un 60 % más de chatarra y de esquirlas.', mods: { core: 0.45, loot: 1.6, shards: 1.6 }, seal: { text: '+15 % de vida del reactor', mods: { core: 1.15 } } }),
  vidrio: P({ name: 'Cañón de vidrio', icon: 'prism', skulls: 3, color: 0x9ff6ff, curse: 'Torretas y robots aguantan un 65 % menos.', boon: 'Todo lo tuyo pega un 90 % más.', mods: { turretHp: 0.35, robotHp: 0.35, turretDmg: 1.9, robotDmg: 1.9 }, seal: { text: '+5 % de daño de torretas y robots', mods: { turretDmg: 1.05, robotDmg: 1.05 } } }),
});
// What powK can be asked for.
export const MOD_KEYS = Object.freeze(['turretDmg', 'turretHp', 'turretRate', 'turretRange', 'wallHp', 'hatchHp', 'robotDmg', 'robotHp', 'robotSpeed', 'core', 'loot', 'shards', 'player', 'cool', 'repair', 'heal', 'learn', 'event']);
// The pact's goal: the first boss at least PACT_MIN waves ahead.
export const PACT_MIN = 10;
export const pactGoal = wave => Math.ceil((Math.max(0, wave) + PACT_MIN) / 50) * 50;
// Free seals for whoever was already far along when pacts arrived: one for every 100 waves of their record, three at most.
export const freeSeals = best => Math.min(3, Math.floor(Math.max(0, best || 0) / 100));

// ---------- All the plain multipliers together ----------
// Recomputed only when one of its parts changes (they are replaced, never edited in place).
const memo = new WeakMap();
const NONE = Object.freeze({});
export function powMods(save) {
  if (!save || save.mission) return NONE;
  const { trophies, seals, pact, modules, machines } = save, m = memo.get(save), ar = modules?.arsenal || 0, pu = modules?.puente || 0, down = (machines?.arsenal === 0 ? 1 : 0) + (machines?.puente === 0 ? 2 : 0);
  if (m && m.trophies === trophies && m.seals === seals && m.pact === pact && m.ar === ar && m.pu === pu && m.down === down) return m.k;
  const k = {}, mul = mods => { for (const [key, v] of Object.entries(mods || {})) k[key] = (k[key] || 1) * v; };
  for (const [boss, list] of Object.entries(trophies || {})) for (const id of list) mul(TROPHIES[boss]?.find(t => t.id === id)?.mods);
  for (const [id, l] of Object.entries(seals || {})) { const s = PACTS[id]?.seal; if (!s) continue; for (let i = 0; i < l; i++) mul(s.mods); for (const x of ['light', 'opening', 'boss']) if (s[x]) k[`+${x}`] = (k[`+${x}`] || 0) + s[x] * l; }
  if (pact) mul(PACTS[pact.id]?.mods);
  // The two late modules that change numbers (arsenal: turrets; puente: abilities). Nothing while their machine is wrecked.
  if (ar && !(down & 1)) mul({ turretDmg: 1 + 0.3 * (1 - Math.pow(0.93, ar)) });
  if (pu && !(down & 2)) mul({ cool: 1 - 0.35 * (1 - Math.pow(0.93, pu)), robotDmg: 1 + 0.3 * (1 - Math.pow(0.93, pu)) });
  memo.set(save, { trophies, seals, pact, ar, pu, down, k }); return k;
}
export const powK = (save, key) => powMods(save)[key] || 1;
export const powAdd = (save, key) => powMods(save)[`+${key}`] || 0;
export const pactFlag = (save, flag) => Boolean(save && !save.mission && save.pact && PACTS[save.pact.id]?.flag === flag);
