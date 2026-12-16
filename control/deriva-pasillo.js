// DERIVA · El Pasillo: the other game mode. A wide corridor, the Vítreos walk straight to the core and you only place pieces.
// Everything that decides who wins is here and knows nothing about the screen: the same Corridor is what the page draws
// (deriva/pasillo.js), what the tests check and what tools/deriva-sim/pasillo.mjs plays thousands of times to balance it.

export const LANES = 7, LENGTH = 18, BUILD_COLS = 15, STEP = 1 / 30, LIVES = 20, SELL = 0.7, MAX_LEVEL = 4, REPEAT = 0.16;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- Pieces ----------
// `kind`: turret or robot (which model it uses); `lvl` and `wave`: what opens it (a level of the corridor, or your record in the endless mode).
// Each one has two specialities at level 4.
export const PIECES = Object.freeze({
  pulse: { name: 'Torreta de pulso', kind: 'turret', cost: 60, hp: 110, range: 3.2, dmg: 6.5, rate: 2.2, lvl: 0, wave: 0, text: 'Barata y fiable. Las corazas le quitan fuerza.',
    spec: { a: { name: 'Metralla', text: 'Dispara más del doble de rápido.', rate: 2.1 }, b: { name: 'Marcador', text: 'Lo que toca recibe un 30 % más de daño de todo durante 3 s.', dmg: 1.35, mark: 0.3 } } },
  soldier: { name: 'Soldado', kind: 'robot', cost: 50, hp: 240, range: 2.6, dmg: 4.8, rate: 2.2, lvl: 0, wave: 0, text: 'Dispara y además aguanta golpes: ponlo delante.',
    spec: { a: { name: 'Asalto', text: 'Doble de cadencia.', rate: 2 }, b: { name: 'Pesado', text: 'Balas explosivas y más vida.', dmg: 1.5, splash: 0.9, hp: 1.6 } } },
  wall: { name: 'Barricada', kind: 'turret', cost: 25, hp: 380, range: 0, lvl: 0, wave: 0, text: 'No dispara. Los que van por el suelo se paran a romperla.',
    spec: { a: { name: 'Espinas', text: 'Devuelve a quien la muerde el doble del daño.', thorns: 2, hp: 1.2 }, b: { name: 'Muralla', text: 'El doble de vida y se repara sola.', hp: 2, regen: 0.03 } } },
  flame: { name: 'Lanzallamas', kind: 'turret', cost: 90, hp: 240, range: 2.1, dmg: 5.5, rate: 5, cone: true, lvl: 1, wave: 10, text: 'Corto alcance, pero quema a todos los que tiene delante.',
    spec: { a: { name: 'Napalm', text: 'Lo que quema sigue ardiendo 4 s.', dmg: 1.2, burn: 1.1 }, b: { name: 'Soplete', text: 'Llega más lejos y la coraza no le para.', dmg: 1.45, range: 1.25, pen: 1 } } },
  arc: { name: 'Bobina de arco', kind: 'turret', cost: 110, hp: 120, range: 2.9, dmg: 13, rate: 1, chain: 4, slow: 0.45, slowT: 1.4, lvl: 2, wave: 15, text: 'Un rayo que salta entre cuatro y los frena.',
    spec: { a: { name: 'Tormenta', text: 'Salta entre diez y pega más.', chain: 10, dmg: 1.5 }, b: { name: 'Congelador', text: 'Casi los para del todo.', slow: 0.75, slowT: 2, range: 1.2 } } },
  mechanic: { name: 'Mecánico', kind: 'robot', cost: 90, hp: 130, range: 1.6, heal: 13, lvl: 3, wave: 20, text: 'Repara lo que tiene alrededor. No dispara.',
    spec: { a: { name: 'Soldador', text: 'Repara el doble y llega más lejos.', heal: 2, range: 1.5 }, b: { name: 'Sobrecarga', text: 'Lo que tiene alrededor dispara un 25 % más rápido.', haste: 0.25 } } },
  mortar: { name: 'Mortero', kind: 'turret', cost: 140, hp: 130, range: 6.2, min: 1.5, dmg: 58, splash: 1.4, rate: 0.5, ground: true, lvl: 4, wave: 25, text: 'Bombas de largo alcance en área. No da a los que vuelan.',
    spec: { a: { name: 'Racimo', text: 'Explosión mucho más grande.', splash: 1.55, dmg: 1.25 }, b: { name: 'Aturdidor', text: 'Deja parados un instante a los que pilla.', dmg: 1.5, stun: 0.7 } } },
  bastion: { name: 'Bastión', kind: 'robot', cost: 110, hp: 1150, range: 1.4, dmg: 28, rate: 1, melee: true, taunt: 1.2, lvl: 5, wave: 35, text: 'Un muro con puños. Atrae a los que pasan por los carriles de al lado.',
    spec: { a: { name: 'Muralla', text: 'El doble de vida y se repara solo.', hp: 2, regen: 0.015 }, b: { name: 'Trituradora', text: 'Golpes tres veces más fuertes.', dmg: 3 } } },
  sniper: { name: 'Tirador', kind: 'robot', cost: 150, hp: 110, range: 7.5, dmg: 62, rate: 0.55, prefer: 'strong', lvl: 6, wave: 45, text: 'Un tiro lejano y muy fuerte al más duro. Ideal contra corazas.',
    spec: { a: { name: 'Ejecutor', text: 'Remata a lo que le queda menos del 25 % de vida (a los jefes les hace el doble).', exec: 0.25, dmg: 1.15 }, b: { name: 'Ráfaga', text: 'Dispara el doble de rápido.', rate: 2 } } },
  extractor: { name: 'Extractor', kind: 'machine', cost: 100, hp: 160, range: 0, income: 15, max: 4, lvl: 7, wave: 55, text: 'Da chatarra al empezar cada oleada. Como mucho cuatro: cuanto antes, más rinde.',
    spec: { a: { name: 'Fundición', text: 'Da un 60 % más.', income: 1.6 }, b: { name: 'Desguace', text: 'Lo que muere a menos de 4 casillas deja el doble de chatarra.', loot: 1 } } },
  laser: { name: 'Láser', kind: 'turret', cost: 220, hp: 150, range: 4.4, dmg: 8.5, rate: 5, ramp: 4, rampT: 3, prefer: 'strong', lvl: 8, wave: 70, text: 'Quema más cuanto más tiempo sigue al mismo. Para los grandes.',
    spec: { a: { name: 'Fundidor', text: 'Llega a quemar ocho veces más.', ramp: 2 }, b: { name: 'Prisma', text: 'Tres rayos a la vez.', beams: 3 } } },
  beacon: { name: 'Baliza', kind: 'turret', cost: 180, hp: 200, range: 1.6, haste: 0.2, radar: 5, max: 5, lvl: 9, wave: 85, text: 'Lo que tiene alrededor dispara un 20 % más rápido. Descubre a los invisibles. Dos balizas no se suman.',
    spec: { a: { name: 'Mando', text: 'Un 40 % más rápido y llega más lejos.', haste: 2, range: 1.5 }, b: { name: 'Amplificador', text: 'Además, un 30 % más de daño.', amp: 0.3 } } },
  rail: { name: 'Cañón de raíl', kind: 'turret', cost: 260, hp: 160, range: 10, dmg: 76, rate: 0.36, pierce: true, lvl: 10, wave: 100, text: 'Atraviesa el pasillo entero en línea recta. Ponlo en el carril por el que vengan.',
    spec: { a: { name: 'Doble carril', text: 'Dispara el doble.', rate: 2 }, b: { name: 'Colosal', text: 'Mucho más daño y empuja hacia atrás.', dmg: 1.8, push: 0.8 } } },
  rocket: { name: 'Lanzacohetes', kind: 'turret', cost: 320, hp: 200, range: 6.5, dmg: 31, splash: 0.9, rate: 0.42, missiles: 4, lvl: 11, wave: 125, text: 'Cuatro misiles que buscan objetivos distintos, por tierra y aire.',
    spec: { a: { name: 'Enjambre', text: 'Ocho misiles.', missiles: 2 }, b: { name: 'Cabeza nuclear', text: 'Un solo misil que arrasa.', missiles: 0.25, dmg: 6.5, splash: 2.1 } } },
  titan: { name: 'Titán', kind: 'robot', cost: 350, hp: 2800, range: 1.9, dmg: 105, rate: 0.7, melee: true, taunt: 1.6, max: 3, lvl: 12, wave: 150, text: 'Un mecha gigante que aplasta grupos y atrae a todos. Como mucho tres.',
    spec: { a: { name: 'Coloso', text: 'El doble de vida.', hp: 2, regen: 0.01 }, b: { name: 'Tormenta', text: 'Golpea el doble de rápido.', rate: 2 } } },
});
export const PIECE_IDS = Object.freeze(Object.keys(PIECES));
export const upgradeCost = (type, lvl) => Math.round(PIECES[type].cost * [0, 0.8, 1.2, 2.2][lvl] / 5) * 5;
export const invested = (type, lvl) => { let c = PIECES[type].cost; for (let l = 1; l < lvl; l++) c += upgradeCost(type, l); return c; };

// ---------- Creatures ----------
// The same models as the endless mode with numbers of their own: what matters here is what each one asks of you.
// cost: how much of the wave's budget it takes (and what it pays); leak: lives it takes if it arrives.
export const FOES = Object.freeze({
  roller: { name: 'Rodador', hp: 42, speed: 0.8, bite: 9, cost: 4, text: 'Va recto y muerde lo que se le pone delante.' },
  moth: { name: 'Polilla', hp: 24, speed: 0.95, bite: 0, cost: 3.2, air: true, text: 'Vuela: pasa por encima de barricadas y soldados.' },
  swarmer: { name: 'Enjambrillo', hp: 13, speed: 1.1, bite: 0, cost: 2, air: true, text: 'Diminutos, rápidos y a montones. Necesitas daño en área.' },
  hunter: { name: 'Cazador', hp: 48, speed: 1.75, bite: 12, cost: 5.5, text: 'Corre. Si no hay nada que lo pare, llega.' },
  leaper: { name: 'Saltador', hp: 62, speed: 1, bite: 12, cost: 6.5, leap: true, text: 'Salta por encima de lo primero que encuentra.' },
  bloater: { name: 'Hinchado', hp: 105, speed: 0.62, bite: 8, cost: 9, burst: [1.4, 70], text: 'Revienta al morir y daña tus piezas. Mátalo lejos.' },
  sapper: { name: 'Zapador', hp: 85, speed: 1, bite: 0, cost: 9, bomb: 190, text: 'Se inmola contra lo primero que toca. Ponle una barricada barata.' },
  glutton: { name: 'Glotón', hp: 260, speed: 0.46, bite: 30, cost: 17, leak: 2, text: 'Lento y con mucha vida. Se come las barricadas.' },
  lancer: { name: 'Lancero', hp: 95, speed: 0.6, bite: 14, cost: 10, shoot: 4.3, text: 'Dispara a tus piezas desde lejos.' },
  drill: { name: 'Perforador', hp: 130, speed: 0.6, bite: 34, cost: 14, armor: 5, text: 'Coraza: las balas pequeñas casi no le hacen nada. Pega fuerte.' },
  shade: { name: 'Sombra', hp: 120, speed: 1.15, bite: 14, cost: 12, stealth: true, text: 'Invisible hasta que está a dos casillas de una pieza tuya, o en el radar de una baliza.' },
  bomber: { name: 'Bombardero', hp: 120, speed: 1.1, bite: 0, cost: 14, air: true, bomb: 170, text: 'Vuela hasta una pieza tuya y se estrella.' },
  brute: { name: 'Bruto', hp: 560, speed: 0.5, bite: 48, cost: 34, armor: 5, leak: 3, text: 'Una mole con coraza que tira lo que sea a puñetazos.' },
  warden: { name: 'Guardián', hp: 400, speed: 0.55, bite: 12, cost: 34, armor: 3, heals: [2.4, 0.045], leak: 2, text: 'Cura a los que tiene cerca. Mátalo primero.' },
  jammer: { name: 'Interferidor', hp: 380, speed: 0.6, bite: 0, cost: 36, air: true, jams: 1.9, leak: 2, text: 'Apaga las torretas que tiene cerca. A los robots no les afecta.' },
  phantom: { name: 'Fantasma', hp: 280, speed: 0.75, bite: 0, cost: 26, air: true, blink: [4.5, 2.2], leak: 2, text: 'Cada pocos segundos salta hacia delante.' },
  necro: { name: 'Nigromante', hp: 900, speed: 0.4, bite: 0, cost: 70, air: true, raises: ['wraith', 2, 6], leak: 3, text: 'Levanta espectros sin parar hasta que cae.' },
  wraith: { name: 'Espectro', hp: 60, speed: 0.95, bite: 0, cost: 2, air: true, text: 'Lo levanta un Nigromante.' },
  ram: { name: 'Ariete', hp: 800, speed: 0.55, bite: 40, cost: 62, armor: 7, charge: 620, leak: 3, text: 'Embiste a toda velocidad contra lo primero que tiene delante.' },
  carapace: { name: 'Caparazón', hp: 1150, speed: 0.38, bite: 45, cost: 82, armor: 16, leak: 3, text: 'Solo lo notan los golpes fuertes: tirador, raíl, mortero.' },
  juggernaut: { name: 'Coloso menor', hp: 2300, speed: 0.36, bite: 90, cost: 150, armor: 10, leak: 5, text: 'Casi un jefe.' , model: 'colossling' },
  pirate: { name: 'Pirata', hp: 170, speed: 0.8, bite: 14, cost: 13, shoot: 3.6, text: 'Dispara a tus piezas mientras avanza.' },
  raider: { name: 'Saqueador', hp: 420, speed: 0.75, bite: 60, cost: 30, armor: 5, leak: 2, text: 'Armadura y sierra: abre un hueco en cualquier barricada.' },
  goldling: { name: 'Vítreo de oro', hp: 190, speed: 1.35, bite: 0, cost: 0, gold: 70, leak: 0, text: 'No ataca ni quita vidas. Si lo matas antes de que escape, te forras.' },
  hydrahead: { name: 'Cabeza de la Hidra', hp: 260, speed: 0.6, bite: 20, cost: 8, shoot: 3, text: 'Le sale a la Hidra.' },
  // Bosses: `does` is what they do every so many seconds.
  weaver: { name: 'La Tejedora', hp: 2600, speed: 0.3, bite: 60, cost: 120, boss: true, scale: 0.8, does: [['summon', 7, 'roller', 3]], text: 'Va soltando rodadores por el camino.' },
  colossus: { name: 'El Coloso', hp: 5200, speed: 0.26, bite: 130, cost: 200, armor: 8, boss: true, scale: 0.6, does: [['stomp', 7, 2.6, 130]], text: 'Cada pisotón destroza lo que tiene cerca.' },
  hydra: { name: 'La Hidra', hp: 9000, speed: 0.25, bite: 150, cost: 300, armor: 6, boss: true, scale: 0.6, does: [['summon', 8, 'hydrahead', 2], ['heal', 12, 0.04]], text: 'Le salen cabezas y se cura. Hay que matarla de prisa.' },
  kingcolossus: { name: 'El Coloso Rey', hp: 4000, speed: 0.26, bite: 150, cost: 220, armor: 9, boss: true, scale: 0.55, does: [['stomp', 6.5, 2.8, 150]], text: 'Como el Coloso, pero con corona.' },
  broodqueen: { name: 'La Madre del Enjambre', hp: 6000, speed: 0.3, bite: 0, cost: 220, air: true, boss: true, scale: 0.42, does: [['summon', 6, 'swarmer', 9]], text: 'Vuela y no deja de soltar enjambres.' },
  garraking: { name: 'Capitán Garra', hp: 7500, speed: 0.4, bite: 110, cost: 240, armor: 5, boss: true, scale: 0.5, does: [['volley', 5, 5, 90], ['summon', 11, 'pirate', 3]], text: 'Dispara en abanico y trae a su tripulación.' },
  tyrantking: { name: 'El Tirano', hp: 9000, speed: 0.3, bite: 190, cost: 300, armor: 10, boss: true, scale: 0.62, does: [['roar', 9, 3.4, 3], ['stomp', 8, 2.4, 170]], text: 'Su rugido apaga todo lo que tiene cerca.' },
  worldeater: { name: 'El Tragamundos', hp: 15000, speed: 0.2, bite: 300, cost: 380, armor: 10, boss: true, scale: 0.2, does: [['stomp', 7, 2.2, 260], ['summon', 10, 'glutton', 2]], text: 'Lento, enorme y con hambre.' },
  leviathan: { name: 'El Leviatán', hp: 8000, speed: 0.34, bite: 210, cost: 400, armor: 8, boss: true, scale: 0.55, does: [['dive', 11, 3], ['volley', 6, 5, 120]], text: 'Se mete bajo el suelo y sale más adelante.' },
  nightmaw: { name: 'El Devorador de Luz', hp: 16000, speed: 0.3, bite: 0, cost: 420, air: true, boss: true, scale: 0.4, does: [['roar', 8, 3.2, 3.5], ['summon', 9, 'shade', 4]], text: 'Apaga tus torretas y llena el pasillo de sombras.' },
  blacksun: { name: 'El Eclipse', hp: 19000, speed: 0.26, bite: 0, cost: 460, air: true, boss: true, scale: 0.4, does: [['volley', 5, 6, 130], ['heal', 13, 0.04], ['summon', 12, 'phantom', 2]], text: 'Quema desde el aire y se rehace en la oscuridad.' },
});
export const BOUNTY = 0.6;

// ---------- Powers ----------
export const POWERS = Object.freeze({
  orbital: { name: 'Rayo orbital', cool: 40, radius: 1.7, dmg: 130, lvl: 0, wave: 0, aim: true, text: 'Toca donde quieras que caiga.' },
  frost: { name: 'Escarcha', cool: 55, radius: 2.8, secs: 4, lvl: 3, wave: 20, aim: true, text: 'Congela una zona 4 s.' },
  repair: { name: 'Reparación', cool: 70, heal: 0.5, lvl: 6, wave: 45, aim: false, text: 'Devuelve media vida a todas tus piezas.' },
});

// ---------- Levels ----------
// roster: [creature, first wave it shows up, weight]. k: life of the creatures (from tools/deriva-sim/pasillo.mjs, not by hand).
// void: floor you cannot build on. pad: tiles that give +30 % damage. doors: side entrances [x, side].
const L = (id, sector, name, text, o) => Object.freeze({ id, sector, name, text, waves: 10, money: 220, b0: 24, k: 1, roster: [], void: [], pad: [], doors: [], ...o });
const row = (z, a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, z]);
export const LEVELS = Object.freeze([
  L('p1', 1, 'Primera esclusa', 'Torretas detrás, soldados y barricadas delante. Que no llegue nadie al núcleo.', { k: 1, waves: 8, money: 200, b0: 20, roster: [['roller', 1, 5], ['hunter', 5, 1.5]] }),
  L('p2', 1, 'Alas', 'Las polillas vuelan por encima de las barricadas.', { k: 1.3, waves: 9, money: 210, b0: 22, roster: [['roller', 1, 4], ['moth', 2, 4], ['hunter', 6, 2]] }),
  L('p3', 1, 'Estampida', 'Van en grupo y con prisa. Frénalos.', { k: 1.6, waves: 10, money: 220, b0: 24, roster: [['roller', 1, 3], ['swarmer', 2, 4], ['hunter', 3, 3], ['leaper', 5, 3]] }),
  L('p4', 1, 'Carga explosiva', 'Algunos revientan. Elige qué sacrificas.', { k: 1.15, waves: 11, money: 230, b0: 26, pad: [[6, 1], [6, 5]], roster: [['roller', 1, 3], ['bloater', 2, 3], ['moth', 3, 2], ['sapper', 4, 3], ['glutton', 7, 2]] }),
  L('p5', 1, 'La Tejedora', 'Tu primer jefe llega en la última oleada.', { k: 0.86, waves: 12, money: 240, b0: 28, boss: 'weaver', pad: [[7, 3]], roster: [['roller', 1, 3], ['leaper', 2, 2], ['swarmer', 4, 3], ['glutton', 4, 2], ['lancer', 6, 2]] }),
  L('p6', 2, 'Suelo roto', 'Hay agujeros donde no se puede construir. Ellos sí pasan.', { k: 1.05, waves: 12, money: 250, b0: 30, void: [...row(3, 3, 11), [6, 2], [6, 4], [10, 2], [10, 4]], pad: [[4, 1], [4, 5]], roster: [['roller', 1, 3], ['hunter', 2, 3], ['bloater', 3, 2], ['moth', 4, 3], ['drill', 5, 2.5], ['lancer', 8, 2]] }),
  L('p7', 2, 'Puerta lateral', 'También entran por los lados, a mitad de pasillo.', { k: 1.35, waves: 13, money: 260, b0: 32, doors: [[9, 0], [9, 1]], pad: [[4, 3], [5, 3]], roster: [['roller', 1, 3], ['leaper', 2, 3], ['sapper', 3, 2], ['swarmer', 4, 3], ['drill', 6, 2], ['glutton', 8, 2]] }),
  L('p8', 2, 'Coraza', 'Las balas pequeñas rebotan. Busca golpes fuertes.', { k: 0.85, waves: 13, money: 270, b0: 34, pad: [[3, 0], [3, 6]], void: [[8, 3], [9, 3]], roster: [['drill', 1, 4], ['roller', 2, 2], ['moth', 3, 2], ['brute', 6, 3], ['lancer', 5, 2]] }),
  L('p9', 2, 'Sin luz', 'No los verás venir hasta tenerlos encima.', { k: 1.7, waves: 14, money: 280, b0: 36, dark: true, pad: [[5, 2], [5, 4]], roster: [['shade', 1, 4], ['roller', 2, 2], ['swarmer', 3, 2], ['bloater', 4, 2], ['bomber', 6, 2], ['brute', 9, 2]] }),
  L('p10', 2, 'El Coloso', 'Pisa fuerte. No lo pongas todo junto.', { k: 1.4, waves: 15, money: 300, b0: 38, boss: 'colossus', void: [...row(0, 7, 8), ...row(6, 7, 8)], pad: [[4, 3]], roster: [['roller', 1, 3], ['hunter', 2, 3], ['drill', 3, 3], ['glutton', 4, 2], ['warden', 7, 2], ['bomber', 8, 2]] }),
  L('p11', 3, 'Interferencia', 'Apagan las torretas. Los robots siguen en pie.', { k: 1.45, waves: 15, money: 310, b0: 40, pad: [[5, 1], [5, 5]], roster: [['roller', 1, 3], ['moth', 2, 3], ['jammer', 4, 2.5], ['drill', 3, 2], ['phantom', 6, 2], ['brute', 8, 2]] }),
  L('p12', 3, 'Doble brecha', 'Dos puertas laterales y el suelo lleno de agujeros.', { k: 1.3, waves: 16, money: 320, b0: 42, doors: [[10, 0], [12, 1]], void: [[5, 0], [5, 6], [9, 2], [9, 4], [3, 3], [12, 3]], pad: [[2, 3]], roster: [['hunter', 1, 3], ['sapper', 2, 3], ['swarmer', 4, 3], ['leaper', 4, 2], ['lancer', 5, 2], ['brute', 7, 2], ['phantom', 9, 2]] }),
  L('p13', 3, 'Los que vuelven', 'Unos curan, otros levantan muertos. Elige bien el objetivo.', { k: 1.12, waves: 16, money: 330, b0: 44, pad: [[4, 0], [4, 6]], roster: [['roller', 1, 3], ['glutton', 2, 2], ['warden', 4, 3], ['shade', 5, 2], ['necro', 7, 2.5], ['bomber', 6, 2]] }),
  L('p14', 3, 'Embestida', 'Nada aguanta el primer golpe de un Ariete.', { k: 1.3, waves: 17, money: 340, b0: 46, void: [...row(1, 6, 8), ...row(5, 6, 8)], pad: [[3, 2], [3, 4]], roster: [['hunter', 1, 3], ['drill', 2, 3], ['sapper', 3, 2], ['ram', 6, 2.5], ['jammer', 8, 2], ['carapace', 10, 2]] }),
  L('p15', 3, 'La Hidra', 'El final del pasillo. Tráelo todo.', { k: 1.4, waves: 18, money: 360, b0: 48, boss: 'hydra', doors: [[10, 0], [10, 1]], pad: [[4, 3], [2, 1], [2, 5]], roster: [['roller', 1, 2], ['drill', 2, 3], ['swarmer', 4, 3], ['warden', 5, 2], ['brute', 6, 2], ['phantom', 8, 2], ['carapace', 11, 2], ['juggernaut', 14, 2]] }),
]);
// Echoes: one for each great boss of the endless mode. Reaching that wave there opens the level here.
export const ECHOES = Object.freeze([
  L('e25', 9, 'Fiebre del oro', 'Los Vítreos de oro pasan corriendo. Que no se escape ni uno.', { need: 25, k: 2.6, waves: 10, money: 160, b0: 24, gold: 2, roster: [['roller', 1, 3], ['moth', 2, 3], ['hunter', 3, 3], ['leaper', 5, 2]] }),
  L('e50', 9, 'Eco del Coloso Rey', 'El rey de la oleada 50, ahora en un pasillo.', { need: 50, k: 1.3, waves: 12, money: 260, b0: 30, boss: 'kingcolossus', pad: [[4, 1], [4, 5]], roster: [['roller', 1, 3], ['sapper', 2, 2], ['drill', 3, 3], ['glutton', 5, 2]] }),
  L('e100', 9, 'Eco de la Madre', 'Enjambres sin fin. Todo vuela.', { need: 100, k: 1.5, waves: 14, money: 290, b0: 36, boss: 'broodqueen', pad: [[5, 3]], roster: [['swarmer', 1, 5], ['moth', 1, 4], ['bomber', 4, 3], ['jammer', 7, 2], ['phantom', 9, 2]] }),
  L('e150', 9, 'Eco de Garra', 'Piratas. Disparan, y no solo a lo que tienen delante.', { need: 150, k: 0.84, waves: 15, money: 310, b0: 40, boss: 'garraking', doors: [[10, 0], [10, 1]], pad: [[3, 2], [3, 4]], roster: [['pirate', 1, 5], ['raider', 3, 3], ['sapper', 4, 2], ['lancer', 6, 2]] }),
  L('e200', 9, 'Eco del Tirano', 'Cuando ruge, tus torretas se callan.', { need: 200, k: 1.1, waves: 16, money: 320, b0: 42, boss: 'tyrantking', void: [[7, 2], [7, 3], [7, 4]], roster: [['drill', 1, 4], ['hunter', 2, 3], ['brute', 4, 3], ['warden', 6, 2], ['ram', 9, 2]] }),
  L('e250', 9, 'Eco del Tragamundos', 'Tiene hambre y tú tienes barricadas.', { need: 250, k: 1.05, waves: 16, money: 330, b0: 44, boss: 'worldeater', void: [...row(3, 5, 9)], pad: [[3, 3]], roster: [['glutton', 1, 4], ['roller', 1, 3], ['bloater', 3, 3], ['brute', 6, 2], ['carapace', 9, 2]] }),
  L('e300', 9, 'Eco del Leviatán', 'Se hunde en el suelo y aparece más cerca.', { need: 300, k: 1.12, waves: 17, money: 340, b0: 46, boss: 'leviathan', doors: [[10, 0], [10, 1]], pad: [[4, 3], [2, 3]], roster: [['leaper', 1, 3], ['hunter', 2, 3], ['shade', 3, 3], ['lancer', 4, 2], ['ram', 8, 2], ['juggernaut', 13, 2]] }),
  L('e350', 9, 'Eco del Devorador', 'Sin luz y sin torretas. Suerte.', { need: 350, k: 1.1, waves: 17, money: 350, b0: 48, dark: true, boss: 'nightmaw', pad: [[5, 1], [5, 5]], roster: [['shade', 1, 4], ['bomber', 3, 2], ['swarmer', 4, 3], ['jammer', 6, 2], ['phantom', 7, 3], ['necro', 10, 2]] }),
  L('e400', 9, 'Eco del Eclipse', 'Lo más duro que hay en el pasillo.', { need: 400, k: 0.75, waves: 18, money: 370, b0: 50, dark: true, boss: 'blacksun', doors: [[11, 0], [11, 1]], void: [[6, 0], [6, 6]], pad: [[3, 3]], roster: [['drill', 1, 3], ['moth', 1, 3], ['warden', 4, 2], ['phantom', 5, 2], ['necro', 8, 2], ['carapace', 9, 2], ['juggernaut', 13, 2]] }),
]);
export const ENDLESS = L('sinfin', 0, 'Sin fin', 'Oleadas hasta que caigas. Cada cinco, eliges una mejora.', { waves: 0, money: 260, b0: 26, endless: true, pad: [[4, 1], [4, 5]],
  roster: [['roller', 1, 3], ['moth', 2, 3], ['swarmer', 4, 3], ['hunter', 3, 3], ['leaper', 6, 2], ['bloater', 7, 2], ['sapper', 8, 2], ['glutton', 9, 2], ['lancer', 11, 2], ['drill', 12, 3], ['shade', 14, 2], ['bomber', 16, 2], ['brute', 18, 2], ['warden', 20, 2], ['jammer', 22, 2], ['phantom', 24, 2], ['necro', 26, 2], ['ram', 28, 2], ['carapace', 30, 2], ['juggernaut', 35, 2]] });
export const ENDLESS_BOSSES = ['weaver', 'colossus', 'broodqueen', 'garraking', 'kingcolossus', 'tyrantking', 'hydra', 'leviathan', 'worldeater', 'blacksun'];
export const ENDLESS_FROM = 5; // levels beaten (or wave 50 in the other mode) to open it
export const ALL_LEVELS = Object.freeze([...LEVELS, ...ECHOES]);
export const levelById = id => (id === ENDLESS.id ? ENDLESS : ALL_LEVELS.find(l => l.id === id) || null);
// Nightmare: the same level for who already has its three stars.
export const HARD = Object.freeze({ k: 1.2, lives: 10 });

// ---------- Improvements bought with stars (they can be given back whenever you want) ----------
export const TREE = Object.freeze({
  municion: { name: 'Munición', max: 3, icon: 'target', text: l => `Torretas: +${6 * l} % de daño`, d: 0.06 },
  academia: { name: 'Academia', max: 3, icon: 'robot', text: l => `Robots: +${8 * l} % de daño y de vida`, d: 0.08 },
  blindaje: { name: 'Blindaje', max: 3, icon: 'shield', text: l => `Todas las piezas: +${10 * l} % de vida`, d: 0.1 },
  ahorros: { name: 'Ahorros', max: 3, icon: 'coins', text: l => `Empiezas con ${30 * l} más de chatarra`, d: 30 },
  botin: { name: 'Botín', max: 3, icon: 'scrap', text: l => `+${4 * l} % de chatarra por baja`, d: 0.04 },
  taller: { name: 'Taller', max: 3, icon: 'wrench', text: l => `Mejorar una pieza cuesta un ${4 * l} % menos`, d: 0.04 },
  bateria: { name: 'Batería', max: 3, icon: 'bolt', text: l => `Los poderes se recargan un ${8 * l} % antes`, d: 0.08 },
  satelite: { name: 'Satélite', max: 3, icon: 'orbital', text: l => `Rayo orbital: +${20 * l} % de daño`, d: 0.2 },
  nucleo: { name: 'Núcleo', max: 2, icon: 'core', text: l => `${l} ${l > 1 ? 'vidas' : 'vida'} más`, d: 1 },
  chatarrero: { name: 'Chatarrero', max: 2, icon: 'recycle', text: l => `Vender devuelve el ${70 + 10 * l} %`, d: 0.1 },
});
export const treeCost = lvl => lvl + 1; // 1, 2 and 3 stars
export const starsSpent = p => Object.entries(p.tree || {}).reduce((t, [, l]) => { for (let i = 0; i < l; i++) t += treeCost(i); return t; }, 0);
// Every 50 waves of your record in the endless mode are one more star.
export const starsFromWaves = best => Math.min(8, Math.floor((best || 0) / 50));
export const starsEarned = (p, best = 0) => Object.values(p.stars || {}).reduce((t, n) => t + n, 0) + 2 * Object.keys(p.hard || {}).length + starsFromWaves(best);
export const starsFree = (p, best = 0) => Math.max(0, starsEarned(p, best) - starsSpent(p));
export const beaten = p => LEVELS.filter(l => p.stars?.[l.id]).length;
export const levelOpen = (l, p, best = 0) => (l.endless ? beaten(p) >= ENDLESS_FROM || best >= 50 : l.need ? best >= l.need || Boolean(p.stars?.[l.id]) : l === LEVELS[0] || Boolean(p.stars?.[l.id]) || Boolean(p.stars?.[LEVELS[LEVELS.indexOf(l) - 1]?.id]));
export const pieceOpen = (id, p, best = 0) => { const d = PIECES[id] || POWERS[id]; return Boolean(d) && (beaten(p) >= d.lvl || best >= (d.wave || 0) && d.wave > 0 || d.lvl === 0); };
export const starsFor = (lives, max = LIVES) => (lives <= 0 ? 0 : lives >= max - 2 ? 3 : lives >= max / 2 ? 2 : 1);

// ---------- What is kept (inside the DERIVA save, `save.pasillo`) ----------
export const newLine = () => ({ stars: {}, hard: {}, tree: {}, endless: 0, plays: 0, kills: 0 });
const int = (v, a, b, f = a) => (Number.isFinite(Number(v)) ? clamp(Math.floor(Number(v)), a, b) : f);
export function cleanLine(input, best = 0) {
  const p = newLine(); if (!input || typeof input !== 'object') return p;
  for (const l of ALL_LEVELS) { const n = int(input.stars?.[l.id], 0, 3, 0); if (n) p.stars[l.id] = n; if (n === 3 && input.hard?.[l.id]) p.hard[l.id] = 1; }
  p.endless = int(input.endless, 0, 1e5, 0); p.plays = int(input.plays, 0, 1e9, 0); p.kills = int(input.kills, 0, 1e12, 0);
  for (const id of Object.keys(TREE)) { const n = int(input.tree?.[id], 0, TREE[id].max, 0); if (n) p.tree[id] = n; }
  if (starsSpent(p) > starsEarned(p, best)) p.tree = {}; // it never adds up to more than what was won
  return p;
}
// Two copies of the same account (the phone and the computer): the best of each.
export function mergeLine(a, b) {
  const x = { ...newLine(), ...(a || {}) }, y = { ...newLine(), ...(b || {}) }, out = { ...x, stars: { ...x.stars }, hard: { ...y.hard, ...x.hard } };
  for (const [k, v] of Object.entries(y.stars)) out.stars[k] = Math.max(out.stars[k] || 0, v);
  out.endless = Math.max(x.endless, y.endless); out.plays = Math.max(x.plays, y.plays); out.kills = Math.max(x.kills, y.kills); return out;
}
export function buyTree(p, id, best = 0) { const l = p.tree[id] || 0; if (!TREE[id] || l >= TREE[id].max || starsFree(p, best) < treeCost(l)) return false; p.tree = { ...p.tree, [id]: l + 1 }; return true; }

// ---------- Boons of the endless corridor ----------
export const BOONS = Object.freeze({
  calibre: { name: 'Calibre', icon: 'target', text: 'Todas las torretas: +18 % de daño.', mod: m => { m.turret *= 1.18; } },
  tropa: { name: 'Tropa de élite', icon: 'robot', text: 'Todos los robots: +25 % de daño y de vida.', mod: m => { m.robot *= 1.25; m.robotHp *= 1.25; } },
  gatillo: { name: 'Gatillo fácil', icon: 'speed', text: 'Todo dispara un 12 % más rápido.', mod: m => { m.rate *= 1.12; } },
  critico: { name: 'Golpe crítico', icon: 'sparkle', text: '+8 % de probabilidad de hacer cuatro veces más daño.', mod: m => { m.crit += 0.08; } },
  vista: { name: 'Vista larga', icon: 'scope', text: 'Todas las piezas llegan 0,3 casillas más lejos.', mod: m => { m.range += 0.3; } },
  acero: { name: 'Acero', icon: 'shield', text: 'Todas las piezas: +25 % de vida.', mod: m => { m.hp *= 1.25; } },
  oro: { name: 'Codicia', icon: 'coins', text: '+15 % de chatarra por baja.', mod: m => { m.loot *= 1.15; } },
  rebajas: { name: 'Rebajas', icon: 'scrap', text: 'Mejorar cuesta un 12 % menos.', mod: m => { m.up *= 0.88; } },
  caja: { name: 'Caja fuerte', icon: 'gem', text: 'Chatarra ahora mismo: lo de dos oleadas.', now: c => { c.money += Math.round(90 + c.wave * 22); } },
  reloj: { name: 'Reloj roto', icon: 'hourglass', text: 'Los poderes se recargan un 20 % antes.', mod: m => { m.cool *= 0.8; } },
  corazon: { name: 'Corazón nuevo', icon: 'heart', text: 'Recuperas 5 vidas.', now: c => { c.lives = Math.min(c.maxLives, c.lives + 5); } },
  puas: { name: 'Púas', icon: 'thorns', text: 'Lo que muerde una pieza tuya recibe la mitad de vuelta.', mod: m => { m.thorns += 0.5; } },
  nanobots: { name: 'Nanobots', icon: 'recycle', text: 'Todo se repara solo: un 0,8 % de su vida por segundo.', mod: m => { m.regen += 0.008; } },
  frio: { name: 'Pasillo helado', icon: 'snow', text: 'Todos los Vítreos andan un 6 % más despacio.', mod: m => { m.slow *= 0.94; } },
});

// ---------- Waves ----------
const growth = w => 1 + 0.24 * (w - 1) + 0.02 * (w - 1) * (w - 1);
export const hpGrowth = (level, w) => (level.endless ? Math.pow(1.062, w - 1) * (1 + 0.02 * w) : 1 + 0.06 * (w - 1));
export function bossOf(level, w) { if (level.endless) return w % 10 === 0 ? ENDLESS_BOSSES[(w / 10 - 1) % ENDLESS_BOSSES.length] : null; return level.boss && w === level.waves ? level.boss : null; }
// The groups of a wave, always the same for a level: what the preview shows is exactly what comes.
export function waveGroups(level, w) {
  let seed = 7; for (const c of level.id) seed = Math.imul(seed, 31) + c.charCodeAt(0); const r = rng(seed * 101 + w * 7919), boss = bossOf(level, w), big = w % 5 === 0 && !boss;
  let budget = level.b0 * growth(Math.min(w, 40)) * (w > 40 ? 1 + (w - 40) * 0.03 : 1) * (big ? 1.35 : boss ? 0.7 : 1);
  const open = level.roster.filter(x => x[1] <= w), fresh = open.filter(x => x[1] === w), groups = [], picks = fresh.slice(0, 2);
  const want = Math.min(open.length, w < 3 ? 1 : w < 7 ? 2 : 3); let guard = 0;
  while (picks.length < want && guard++ < 40) { const tot = open.reduce((t, x) => t + x[2], 0); let q = r() * tot; const p = open.find(x => (q -= x[2]) <= 0) || open[0]; if (!picks.includes(p)) picks.push(p); }
  const shares = picks.map(() => 0.6 + r()), sum = shares.reduce((a, b) => a + b, 0); let at = 0;
  picks.forEach(([type], i) => {
    const d = FOES[type], n = Math.max(1, Math.min(type === 'swarmer' ? 10 + 4 * w : 45, Math.round(budget * shares[i] / sum / d.cost))), q = r();
    const shape = n < 3 ? 'suelto' : q < 0.3 ? 'columna' : q < 0.55 ? 'frente' : 'suelto', span = Math.min(16, 3 + n * (type === 'swarmer' ? 0.35 : 0.75)), side = level.doors.length && w > 2 && type !== 'hunter' && r() < 0.45 ? Math.floor(r() * level.doors.length) : null;
    groups.push({ type, n, shape, at: Math.round(at * 10) / 10, span: Math.round(span * 10) / 10, lane: Math.floor(r() * LANES), side }); at += 2.5 + span * 0.45;
  });
  if (boss) groups.push({ type: boss, n: 1, shape: 'suelto', at: 4, span: 0, lane: 3, side: null, boss: true });
  const gold = level.gold ? level.gold : w % 6 === 4 ? 1 : 0; if (gold) groups.push({ type: 'goldling', n: gold + (level.gold ? Math.floor(w / 3) : 0), shape: 'suelto', at: 6, span: 10, lane: Math.floor(r() * LANES), side: null });
  return groups;
}
export function waveSpawns(level, w) {
  const r = rng(w * 433 + level.id.length * 17 + 5), out = [];
  for (const g of waveGroups(level, w)) for (let i = 0; i < g.n; i++) {
    const t = g.at + (g.shape === 'frente' ? Math.floor(i / LANES) * 2.6 + r() * 0.3 : g.n > 1 ? (g.span * i) / (g.n - 1) : 0);
    const lane = g.boss ? 3 : g.shape === 'columna' ? g.lane : g.shape === 'frente' ? i % LANES : Math.floor(r() * LANES);
    out.push({ t, type: g.type, lane, side: g.side });
  }
  return out.sort((a, b) => a.t - b.t);
}
export const waveBonus = w => 22 + 5 * w;

// ---------- What a piece does at its level ----------
export function pieceStats(type, lvl = 1, spec = null, tree = {}, m = null) {
  const d = PIECES[type], sp = lvl >= MAX_LEVEL && d.spec[spec] ? d.spec[spec] : {}, g = Math.pow(1.55, lvl - 1), x = k => sp[k] ?? 1, robot = d.kind === 'robot';
  const s = { type, range: (d.range + (d.range ? 0.25 * (lvl - 1) : 0)) * x('range') + (d.range > 1.2 && m ? m.range : 0),
    hp: d.hp * Math.pow(1.45, lvl - 1) * x('hp') * (1 + TREE.blindaje.d * (tree.blindaje || 0)) * (robot ? 1 + TREE.academia.d * (tree.academia || 0) : 1) * (m ? m.hp * (robot ? m.robotHp : 1) : 1),
    dmg: (d.dmg || 0) * g * x('dmg') * (robot ? 1 + TREE.academia.d * (tree.academia || 0) : 1 + TREE.municion.d * (tree.municion || 0)) * (m ? (robot ? m.robot : m.turret) : 1),
    rate: (d.rate || 0) * x('rate') * (m ? m.rate : 1), splash: sp.splash && !d.splash ? sp.splash : (d.splash || 0) * x('splash') * (1 + 0.06 * (lvl - 1)),
    chain: sp.chain || (d.chain ? d.chain + lvl - 1 : 0), slow: sp.slow || d.slow || 0, slowT: sp.slowT || d.slowT || 0, heal: (d.heal || 0) * g * x('heal'), income: d.income ? Math.round(d.income * Math.pow(1.6, lvl - 1) * x('income')) : 0,
    haste: type === 'mechanic' ? sp.haste || 0 : (d.haste || 0) * (1 + 0.15 * (Math.min(3, lvl) - 1)) * x('haste'), radar: d.radar ? d.radar + lvl : 0, ramp: (d.ramp || 1) * x('ramp'), rampT: d.rampT || 1, beams: sp.beams || 1,
    missiles: d.missiles ? Math.max(1, Math.round(d.missiles * x('missiles'))) : 0, taunt: d.taunt || 0, min: d.min || 0, regen: (sp.regen || 0) + (m ? m.regen : 0), thorns: (sp.thorns || 0) + (m ? m.thorns : 0),
    mark: sp.mark || 0, burn: sp.burn || 0, pen: sp.pen || 0, stun: sp.stun || 0, exec: sp.exec || 0, push: sp.push || 0, amp: sp.amp || 0, loot: sp.loot || 0 };
  return s;
}
export const AIMS = Object.freeze({ first: 'Al primero', strong: 'Al más duro', near: 'Al más cercano' });

// ---------- The corridor ----------
export class Corridor {
  // pieces and powers: what may be used. tree: improvements. hard: nightmare. quiet: nobody is watching (the simulator), no events.
  constructor(level, { pieces = PIECE_IDS, powers = Object.keys(POWERS), tree = {}, hard = false, quiet = false, k = null, seed = 1 } = {}) {
    Object.assign(this, { level, pieces, powers, tree, hard, quiet }); this.k = (k ?? level.k) * (hard ? HARD.k : 1); this.rand = rng(seed);
    this.maxLives = (hard ? HARD.lives : LIVES) + (tree.nucleo || 0); this.lives = this.maxLives; this.money = level.money + TREE.ahorros.d * (tree.ahorros || 0);
    this.wave = 0; this.state = 'ready'; this.t = 0; this.next = 0; this.queue = []; this.foes = []; this.list = []; this.grid = new Map(); this.shots = []; this.events = []; this.cool = { orbital: 0, frost: 0, repair: 0 }; this.ids = 0;
    this.stats = { kills: 0, leaks: 0, spent: 0, built: 0, earned: 0 }; this.mods = { turret: 1, robot: 1, robotHp: 1, rate: 1, crit: 0, range: 0, hp: 1, loot: 1, up: 1, cool: 1, thorns: 0, regen: 0, slow: 1 }; this.boons = []; this.offer = null;
    this.voids = new Set(level.void.map(([x, z]) => `${x},${z}`)); this.pads = new Set(level.pad.map(([x, z]) => `${x},${z}`));
  }
  emit(type, o) { if (!this.quiet) this.events.push({ type, ...o }); }
  get last() { return this.level.endless ? Infinity : this.level.waves; }
  // ---- building ----
  // Each copy of the same piece costs a bit more than the one before: a mix always beats a floor full of one thing (measured: it did not).
  cost(type) { let n = 0; for (const p of this.list) if (p.type === type) n++; return Math.round(PIECES[type].cost * (1 + REPEAT * Math.max(0, n - 1))); }
  canPlace(type, x, z) {
    if (!PIECES[type] || !this.pieces.includes(type)) return 'cerrada'; if (x < 0 || x >= BUILD_COLS || z < 0 || z >= LANES) return 'fuera';
    const k = `${x},${z}`; if (this.voids.has(k)) return 'agujero'; if (this.grid.has(k)) return 'ocupada';
    if (PIECES[type].max && this.list.filter(p => p.type === type).length >= PIECES[type].max) return 'tope'; if (this.money < this.cost(type)) return 'dinero';
    if (this.foes.some(e => !e.d.air && Math.abs(e.x - x) < 0.6 && Math.abs(e.z - z) < 0.5)) return 'encima'; return null;
  }
  place(type, x, z) {
    if (this.over || this.canPlace(type, x, z)) return null; const d = PIECES[type], cost = this.cost(type);
    const p = { id: ++this.ids, type, d, x, z, lvl: 1, spec: null, cool: 0, aim: d.prefer || 'first', dmg: 0, kills: 0, jam: 0, fired: 0, yaw: 0, pad: this.pads.has(`${x},${z}`), spent: cost };
    this.money -= cost; this.stats.spent += cost; this.stats.built++; this.list.push(p); this.grid.set(`${x},${z}`, p); this.refit(p, true); this.auras(); this.emit('place', { p }); return p;
  }
  refit(p, full = false) { const f = full ? 1 : p.hp / p.s.hp; p.s = pieceStats(p.type, p.lvl, p.spec, this.tree, this.mods); if (p.pad) p.s.dmg *= 1.3; p.hp = p.s.hp * f; }
  upCost(p) { return p.lvl >= MAX_LEVEL ? 0 : Math.round(upgradeCost(p.type, p.lvl) * (1 - TREE.taller.d * (this.tree.taller || 0)) * this.mods.up); }
  upgrade(p, spec = null) {
    if (this.over || p.lvl >= MAX_LEVEL || p.dead) return false; const c = this.upCost(p); if (this.money < c) return false; if (p.lvl === MAX_LEVEL - 1 && !p.d.spec[spec]) return false;
    this.money -= c; this.stats.spent += c; p.spent += c; p.lvl++; if (p.lvl === MAX_LEVEL) p.spec = spec; this.refit(p); this.auras(); this.emit('upgrade', { p }); return true;
  }
  sellValue(p) { return Math.round(p.spent * (SELL + TREE.chatarrero.d * (this.tree.chatarrero || 0)) * (0.4 + 0.6 * p.hp / p.s.hp)); }
  sell(p) { if (this.over || p.dead) return false; this.money += this.sellValue(p); this.remove(p); this.emit('sell', { p }); return true; }
  remove(p) { p.dead = true; this.grid.delete(`${p.x},${p.z}`); this.list.splice(this.list.indexOf(p), 1); this.auras(); }
  // Beacons and overloading mechanics: the best one counts, they do not add up.
  auras() { for (const p of this.list) { p.haste = 0; p.amp = 0; } for (const b of this.list) if (b.s.haste || b.s.amp) for (const p of this.list) if (p !== b && Math.hypot(p.x - b.x, p.z - b.z) <= b.s.range + 0.1) { p.haste = Math.max(p.haste, b.s.haste); p.amp = Math.max(p.amp, b.s.amp); } }
  // ---- waves ----
  get callBonus() { return this.wave && this.state === 'play' && this.wave < this.last && !this.queue.length ? Math.ceil(Math.max(0, this.next) * (1 + this.wave * 0.12)) : 0; }
  // May the next one be called now? Not while this one is still coming in.
  get canCall() { return !this.over && !this.offer && this.wave < this.last && !this.queue.length; }
  call() {
    if (!this.canCall) return false; const bonus = this.callBonus; this.money += bonus; this.stats.earned += bonus;
    this.state = 'play'; this.wave++; this.waveT = 0; this.queue = waveSpawns(this.level, this.wave); this.next = 18;
    let inc = 0; for (const p of this.list) if (p.s.income) { inc += p.s.income; this.emit('income', { p, n: p.s.income }); } this.money += inc; this.stats.earned += inc; this.paid = false;
    this.emit('wave', { n: this.wave, bonus, boss: bossOf(this.level, this.wave) }); return true;
  }
  offerBoons() { const ids = Object.keys(BOONS), out = []; while (out.length < 3) { const id = ids[Math.floor(this.rand() * ids.length)]; if (!out.includes(id)) out.push(id); } this.offer = out; this.emit('offer', { ids: out }); }
  takeBoon(id) { if (!this.offer?.includes(id)) return false; const b = BOONS[id]; this.offer = null; this.boons.push(id); b.mod?.(this.mods); b.now?.(this); for (const p of this.list) this.refit(p); this.auras(); this.emit('boon', { id }); return true; }
  get over() { return this.state === 'won' || this.state === 'lost'; }
  hpK(w = this.wave) { return this.k * hpGrowth(this.level, w); }
  spawn(type, x, lane, { side = null, minion = false } = {}) {
    const d = FOES[type], K = this.hpK(), hp = d.hp * K * (d.gold ? 1 : 1), door = side !== null && side !== undefined ? this.level.doors[side] : null;
    const e = { id: ++this.ids, type, d, x: door ? door[0] : x, z: door ? (door[1] ? LANES + 0.6 : -1.6) : lane, lane: door ? (door[1] ? LANES - 1 - (lane % 3) : lane % 3) : lane, hp, maxHp: hp, bite: d.bite * Math.pow(K, 0.75), armor: (d.armor || 0) * Math.pow(this.hpK() , 0.5), slowT: 0, slowK: 1, stun: 0, mark: 0, burnT: 0, burn: 0, cool: 0.5, clock: 3 + this.rand() * 2, leapt: false, seen: !d.stealth, charged: false, minion, does: (d.does || []).map(a => a[1] * 0.7), seed: this.rand(), hurt: 0 };
    e.px = e.x; e.pz = e.z; this.foes.push(e); this.emit('spawn', { e, door: Boolean(door) }); return e;
  }
  // ---- powers ----
  power(id, x = 0, z = 0) {
    const P = POWERS[id]; if (!P || !this.powers.includes(id) || this.cool[id] > 0 || this.state !== 'play' || this.offer) return false;
    this.cool[id] = P.cool * (1 - TREE.bateria.d * (this.tree.bateria || 0)) * this.mods.cool;
    if (id === 'orbital') { const dmg = P.dmg * this.hpK() * (1 + TREE.satelite.d * (this.tree.satelite || 0)); this.blast(x, z, P.radius, dmg, null, { pen: 1 }); }
    else if (id === 'frost') { for (const e of this.foes) if (Math.hypot(e.x - x, e.z - z) <= P.radius) { if (e.d.boss) this.slow(e, 0.5, P.secs); else e.stun = Math.max(e.stun, P.secs); e.seen = true; } }
    else for (const p of this.list) p.hp = Math.min(p.s.hp, p.hp + p.s.hp * P.heal);
    this.emit('power', { id, x, z }); return true;
  }
  // ---- fighting ----
  slow(e, k, secs) { k = e.d.boss ? k * 0.4 : k; if (e.slowT <= 0 || 1 - k <= e.slowK) { e.slowK = 1 - k; e.slowT = secs; } }
  hit(e, dmg, p = null, o = {}) {
    if (e.hp <= 0 || e.under > 0) return 0; if (e.mark > 0) dmg *= 1.3; if (this.mods.crit && this.rand() < this.mods.crit) { dmg *= 4; this.emit('crit', { e }); }
    if (e.armor && !o.pen) dmg = Math.max(dmg * 0.2, dmg - e.armor); if (p?.s.exec) { if (e.d.boss) dmg *= 2; else if (e.hp / e.maxHp < p.s.exec) dmg = e.hp; }
    const real = Math.min(dmg, e.hp); e.hp -= dmg; e.hurt = 0.1; if (p) { p.dmg += real; if (p.s.mark) e.mark = 3; if (p.s.slow) this.slow(e, p.s.slow, p.s.slowT); if (p.s.burn) { e.burn = p.s.dmg * p.s.burn; e.burnT = 4; e.burner = p; } if (p.s.stun && !e.d.boss) e.stun = Math.max(e.stun, p.s.stun); if (p.s.push && !e.d.boss) e.x = Math.min(LENGTH, e.x + p.s.push); }
    if (e.hp <= 0) this.kill(e, p); return real;
  }
  blast(x, z, r, dmg, p = null, o = {}) { for (const e of [...this.foes]) if (!(o.ground && e.d.air) && Math.hypot(e.x - x, e.z - z) <= r + 0.25) this.hit(e, dmg, p, o); }
  kill(e, p) {
    if (e.gone) return; e.gone = true; this.stats.kills++; if (p) p.kills++;
    let pay = (e.d.gold ? e.d.gold * (1 + this.wave * 0.06) : e.minion ? e.d.cost * 0.15 : e.d.cost * BOUNTY) * (1 + TREE.botin.d * (this.tree.botin || 0)) * this.mods.loot; for (const x of this.list) if (x.s.loot && Math.hypot(x.x - e.x, x.z - e.z) < 4) { pay *= 1 + x.s.loot; break; }
    this.money += pay; this.stats.earned += pay; this.emit('kill', { e, pay }); if (e.d.burst) { const [r, dm] = e.d.burst; this.emit('boom', { x: e.x, z: e.z, r }); for (const q of [...this.list]) if (Math.hypot(q.x - e.x, q.z - e.z) <= r) this.hurt(q, dm * Math.pow(this.hpK(), 0.75)); }
  }
  hurt(p, dmg, e = null) { if (p.dead) return; p.hp -= dmg; p.hurtT = 0.15; if (e && p.s.thorns) this.hit(e, dmg * p.s.thorns, p, { pen: 1 }); if (p.hp <= 0) { this.emit('broken', { p }); this.remove(p); } }
  visible(e) { return e.seen && !(e.under > 0); }
  target(p, skip = null) {
    let best = null, score = -Infinity; const R = p.s.range + 0.15, R2 = R * R, m2 = p.s.min * p.s.min;
    for (const e of this.foes) { if (e.hp <= 0 || !e.seen || e.under > 0 || (p.d.ground && e.d.air) || e.x > LENGTH) continue; const dx = e.x - p.x, dz = e.z - p.z, q = dx * dx + dz * dz; if (q > R2 || q < m2 || (skip && skip.includes(e))) continue; const v = p.aim === 'strong' ? e.hp + (e.d.heals ? 1e5 : 0) : p.aim === 'near' ? -q : -e.x; if (v > score) { score = v; best = e; } }
    return best;
  }
  fire(p, dt) {
    const s = p.s, d = p.d; if (p.fired > 0) p.fired -= dt; if (p.hurtT > 0) p.hurtT -= dt; const mend = s.regen + (this.foes.length || this.queue.length ? 0 : 0.04); if (mend) p.hp = Math.min(s.hp, p.hp + s.hp * mend * dt); // between waves everything mends itself
    if (p.jam > 0) { p.jam -= dt; p.beam = null; return; }
    if (s.heal) { let worst = null; for (const q of this.list) if (q !== p && q.hp < q.s.hp && Math.hypot(q.x - p.x, q.z - p.z) <= s.range + 0.1 && (!worst || q.hp / q.s.hp < worst.hp / worst.s.hp)) worst = q; p.working = worst; if (worst) worst.hp = Math.min(worst.s.hp, worst.hp + s.heal * (1 + p.haste) * dt); return; }
    if (!s.rate) return; p.cool -= dt * (1 + p.haste); if (p.cool > 0) return; const amp = 1 + p.amp, e = this.target(p);
    if (!e) { p.cool = 0.1 / s.rate; p.beam = null; p.beams = null; p.heat = 0; return; } p.cool = 1 / s.rate; p.fired = Math.min(0.12, 0.6 / s.rate); p.yaw = Math.atan2(e.x - p.x, e.z - p.z); const dmg = s.dmg * amp;
    if (d.cone) { const ux = (e.x - p.x), uz = (e.z - p.z), n = Math.hypot(ux, uz) || 1; for (const q of [...this.foes]) { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz); if (q.seen && l <= s.range + 0.15 && (l < 0.6 || (dx * ux + dz * uz) / (l * n) > 0.72)) this.hit(q, dmg, p, s); } this.emit('flame', { p, e }); }
    else if (s.chain) { const done = [e]; let at = e; const pts = [[e.x, e.z, e.d.air]]; this.hit(e, dmg, p); while (done.length < s.chain) { let b = null, bd = 2.2 * 2.2; for (const q of this.foes) { if (q.hp <= 0 || !q.seen || done.includes(q)) continue; const l = (q.x - at.x) ** 2 + (q.z - at.z) ** 2; if (l < bd) { bd = l; b = q; } } if (!b) break; done.push(b); pts.push([b.x, b.z, b.d.air]); this.hit(b, dmg * 0.85, p); at = b; } this.emit('arc', { p, pts }); }
    else if (d.ramp) { if (p.beam !== e) { p.heat = 0; p.beam = e; } p.heat = Math.min(1, (p.heat || 0) + 1 / s.rate / s.rampT); const k = 1 + (s.ramp - 1) * p.heat; p.beams = [e]; this.hit(e, dmg * k, p); for (let i = 1; i < s.beams; i++) { const q = this.target(p, p.beams); if (!q) break; p.beams.push(q); this.hit(q, dmg * k, p); } }
    else if (d.pierce) { const ux = e.x - p.x, uz = e.z - p.z, n = Math.hypot(ux, uz) || 1, dx = ux / n, dz = uz / n; for (const q of [...this.foes]) { const a = q.x - p.x, b = q.z - p.z, along = a * dx + b * dz, off = Math.abs(a * dz - b * dx); if (q.seen && along > -0.2 && along <= LENGTH && off < 0.5 + (q.d.boss ? 0.6 : 0)) this.hit(q, dmg, p); } this.emit('rail', { p, dx, dz }); }
    else if (s.missiles) { const got = []; for (let i = 0; i < s.missiles; i++) { const q = this.target(p, got) || got[i % Math.max(1, got.length)] || e; got.push(q); this.shots.push({ kind: 'rocket', p, e: q, x: q.x, z: q.z, t: 0.55 + i * 0.06, dmg, splash: s.splash }); } this.emit('rocket', { p, to: got.map(q => q) }); }
    else if (type(p) === 'mortar') { const lead = Math.max(0, e.stopped ? 0 : e.d.speed * e.slowK * 0.8); const x = e.x - lead; this.shots.push({ kind: 'mortar', p, x, z: e.z, t: 0.8, dmg, splash: s.splash, ground: true }); this.emit('mortar', { p, x, z: e.z }); }
    else if (d.melee) { for (const q of [...this.foes]) if (!q.d.air || d.max) { if (Math.hypot(q.x - p.x, q.z - p.z) <= s.range + 0.2) this.hit(q, dmg, p); } this.emit('punch', { p, e }); }
    else { this.emit('shot', { p, e, x: e.x, z: e.z }); if (s.splash) { this.blast(e.x, e.z, s.splash, dmg, p); } else this.hit(e, dmg, p); }
  }
  blocker(e, reach = 0) {
    let best = null; for (const p of this.list) { if (p.x > e.x + 0.2 || e.x - p.x > 0.55 + reach + (e.d.boss ? 0.7 : 0)) continue; if (Math.abs(p.z - e.z) < (e.d.boss ? 1.1 : 0.55) && (!best || p.x > best.x)) best = p; } return best;
  }
  move(e, dt) {
    const d = e.d; if (e.hurt > 0) e.hurt -= dt; if (e.mark > 0) e.mark -= dt; if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burn * dt; if (e.burner) e.burner.dmg += e.burn * dt; if (e.hp <= 0) { this.kill(e, e.burner); return; } }
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowK = 1; } if (e.stun > 0) { e.stun -= dt; e.stopped = true; return; } if (e.held > 0) { e.held -= dt; e.stopped = true; return; }
    if (d.stealth || e.under > 0) { if (e.under > 0) { e.under -= dt; if (e.under <= 0) this.emit('surface', { e }); } else { e.seen = false; for (const p of this.list) { const l = Math.hypot(p.x - e.x, p.z - e.z); if (l < 2.1 || (p.s.radar && l < p.s.radar)) { e.seen = true; break; } } if (e.x < 2.5) e.seen = true; } }
    if (d.heals && (e.cool -= dt) <= 0) { e.cool = 0.5; const [r, k] = d.heals; for (const q of this.foes) if (q !== e && q.hp > 0 && q.hp < q.maxHp && Math.hypot(q.x - e.x, q.z - e.z) < r) q.hp = Math.min(q.maxHp, q.hp + q.maxHp * k * 0.5 * (q.d.boss ? 0.2 : 1)); this.emit('heal', { e, r }); }
    if (d.jams) for (const p of this.list) if (p.d.kind === 'turret' && Math.hypot(p.x - e.x, p.z - e.z) < d.jams) p.jam = Math.max(p.jam, 0.3);
    if (d.blink && (e.clock -= dt) <= 0 && e.x > 1) { e.clock = d.blink[0]; this.emit('blink', { e, x: e.x }); e.x = Math.max(0.6, e.x - d.blink[1]); e.px = e.x; }
    if (d.raises && (e.clock -= dt) <= 0 && e.x < LENGTH) { e.clock = d.raises[2]; for (let i = 0; i < d.raises[1]; i++) this.spawn(d.raises[0], Math.min(LENGTH, e.x + 0.3 + i * 0.3), clamp(e.lane + (i ? 1 : -1), 0, LANES - 1), { minion: true }); }
    if (d.does && e.x < LENGTH) d.does.forEach((a, i) => { if ((e.does[i] -= dt * (e.hp < e.maxHp * 0.35 ? 1.35 : 1)) <= 0) { e.does[i] = a[1]; this.special(e, a); } });
    // Sideways: to its lane, or pulled by a bastion that is ahead.
    let lane = e.lane; if (!d.air && !d.boss) for (const p of this.list) if (p.s.taunt && p.x < e.x && e.x - p.x < 2.6 && Math.abs(p.z - e.lane) <= p.s.taunt + 0.1) { lane = p.z; break; }
    const dz = lane - e.z; if (Math.abs(dz) > 0.02) e.z += Math.sign(dz) * Math.min(Math.abs(dz), dt * (e.z < 0 || e.z > LANES - 1 ? 1.2 : 0.9));
    e.stopped = false; let v = d.speed * e.slowK * this.mods.slow;
    if (d.shoot && e.x < LENGTH - 0.5) { let b = null, bd = d.shoot * d.shoot; for (const p of this.list) { const l = (p.x - e.x) ** 2 + (p.z - e.z) ** 2; if (l < bd) { bd = l; b = p; } } if (b) { v *= 0.35; e.attacking = true; if ((e.cool -= dt) <= 0) { e.cool = 1.1; this.emit('spit', { e, p: b }); this.hurt(b, e.bite * 1.1); } } else e.attacking = false; }
    if (d.air) { if (d.bomb) { let b = null, bd = 0.75 * 0.75; for (const p of this.list) { const l = (p.x - e.x) ** 2 + (p.z - e.z) ** 2; if (l < bd) { bd = l; b = p; } } if (b) { this.explode(e, b); return; } } }
    else {
      const b = this.blocker(e); e.hopping = e.hopping > 0 ? e.hopping - dt : 0;
      if (d.charge && !e.charged && e.x < LENGTH - 1 && e.x > 5) { v = d.speed * 4.2 * e.slowK; }
      if (b && !(e.hopping > 0)) {
        if (d.leap && !e.leapt) { e.leapt = true; e.hopping = 0.8; this.emit('leap', { e }); }
        else if (d.bomb) { this.explode(e, b); return; }
        else if (d.charge && !e.charged) { e.charged = true; this.emit('ram', { e, p: b }); this.hurt(b, d.charge * Math.pow(this.hpK(), 0.75)); e.stun = 0.9; return; }
        else { e.stopped = true; e.attacking = true; if ((e.biteT = (e.biteT || 0) - dt) <= 0) { e.biteT = 0.8; this.emit('bite', { e, p: b }); e.siege = (e.siege || 0) + 0.8; this.hurt(b, e.bite * 0.8 * (1 + (e.siege / 12) ** 2), e); } return; } // the longer it is held, the harder it bites: nothing holds anybody for ever
      } else if (!d.shoot) e.attacking = false; if (e.hopping > 0) v = 2.1;
    }
    e.x -= v * dt; if (e.x <= -0.6) this.leak(e);
  }
  explode(e, p) { this.emit('boom', { x: e.x, z: e.z, r: 1.1 }); const dmg = e.d.bomb * Math.pow(this.hpK(), 0.75); this.hurt(p, dmg); for (const q of [...this.list]) if (q !== p && Math.hypot(q.x - e.x, q.z - e.z) < 1.15) this.hurt(q, dmg * 0.35); e.hp = 0; e.gone = true; this.emit('kill', { e, pay: 0 }); }
  special(e, [what, , a, b]) {
    if (what === 'summon') { for (let i = 0; i < b; i++) this.spawn(a, Math.min(LENGTH, e.x + 0.6 + this.rand() * 1.2), Math.floor(this.rand() * LANES), { minion: true }); this.emit('summon', { e }); }
    else if (what === 'stomp') { const near = this.list.filter(p => Math.hypot(p.x - e.x, p.z - e.z) <= a); if (!near.length) { e.does[e.d.does.findIndex(x => x[0] === what)] = 1; return; } this.emit('stomp', { e, r: a }); for (const p of near) { this.hurt(p, b * Math.pow(this.hpK(), 0.75)); p.jam = Math.max(p.jam, 1); } e.held = 0.7; }
    else if (what === 'roar') { this.emit('roar', { e, r: a }); for (const p of this.list) if (p.d.kind === 'turret' && Math.hypot(p.x - e.x, p.z - e.z) <= a) p.jam = Math.max(p.jam, b); e.held = 0.8; }
    else if (what === 'volley') { const near = this.list.map(p => [p, Math.hypot(p.x - e.x, p.z - e.z)]).filter(x => x[1] < 6.5).sort((x, y) => x[1] - y[1]).slice(0, a); for (const [p] of near) { this.emit('spit', { e, p, big: true }); this.hurt(p, b * Math.pow(this.hpK(), 0.75)); } }
    else if (what === 'heal') { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * a); this.emit('heal', { e, r: 2 }); }
    else if (what === 'dive') { if (e.x < 5) return; e.under = 2.2; this.emit('dive', { e }); e.x = Math.max(3, e.x - a * 0.7); }
  }
  leak(e) { e.gone = true; const n = e.d.boss ? 12 : e.minion && !e.d.leak ? 1 : e.d.leak ?? 1; if (!n) { this.emit('escape', { e }); return; } this.stats.leaks += n; this.lives = Math.max(0, this.lives - n); this.emit('leak', { e, n }); if (this.lives <= 0) { this.state = 'lost'; this.emit('lost', {}); } }
  step(dt = STEP) {
    if (this.state !== 'play' || this.offer) return; this.t += dt; this.waveT += dt; for (const e of this.foes) { e.px = e.x; e.pz = e.z; }
    for (const id in this.cool) if (this.cool[id] > 0) this.cool[id] -= dt;
    while (this.queue.length && this.queue[0].t <= this.waveT) { const q = this.queue.shift(); this.spawn(q.type, LENGTH + 0.6, q.lane, { side: q.side }); }
    if (!this.queue.length) {
      if (this.wave >= this.last) { if (!this.foes.length) { this.state = 'won'; this.emit('won', {}); return; } }
      else {
        const boss = this.foes.some(e => e.d.boss);
        if (!this.foes.length && !this.paid) { this.paid = true; const n = waveBonus(this.wave); this.money += n; this.stats.earned += n; this.emit('clear', { n: this.wave, pay: n }); this.next = Math.min(this.next, 12); if (this.level.endless && this.wave % 5 === 0) { this.offerBoons(); return; } }
        if (!(boss || (this.level.endless && this.wave % 5 === 0 && !this.paid))) this.next -= dt; if (this.next <= 0) { if (!this.paid) { this.paid = true; const n = waveBonus(this.wave); this.money += n; this.stats.earned += n; } this.call(); }
      }
    }
    for (const s of this.shots) { s.t -= dt; if (s.t <= 0) { const x = s.e && !s.e.gone ? s.e.x : s.x, z = s.e && !s.e.gone ? s.e.z : s.z; this.blast(x, z, s.splash, s.dmg, s.p, { ground: s.ground }); this.emit('impact', { x, z, r: s.splash, kind: s.kind }); } else if (s.e && !s.e.gone) { s.x = s.e.x; s.z = s.e.z; } }
    this.shots = this.shots.filter(s => s.t > 0);
    for (const p of [...this.list]) if (!p.dead) this.fire(p, dt);
    for (const e of [...this.foes]) { if (!e.gone) this.move(e, dt); if (this.state !== 'play') break; }
    this.foes = this.foes.filter(e => !e.gone);
  }
  drain() { const l = this.events; this.events = []; return l; }
  result() { return { won: this.state === 'won', stars: this.state === 'won' ? starsFor(this.lives, this.maxLives) : 0, lives: this.lives, wave: this.wave, kills: this.stats.kills }; }
}
const type = p => p.type;
// What a finished game leaves in the save. Returns what is new, for the end card.
export function recordResult(p, level, r, hard = false) {
  const news = { stars: 0, hard: false, record: false, first: false }; p.plays++; p.kills += r.kills;
  if (level.endless) { const done = Math.max(0, r.wave - 1); if (done > p.endless) { p.endless = done; news.record = true; } return news; }
  if (!r.won) return news; if (hard) { if (!p.hard[level.id]) { p.hard = { ...p.hard, [level.id]: 1 }; news.hard = true; } return news; }
  const had = p.stars[level.id] || 0; if (!had) news.first = true; if (r.stars > had) { p.stars = { ...p.stars, [level.id]: r.stars }; news.stars = r.stars - had; } return news;
}
