// DERIVA: the marine's gear (abilities that level up and fork), the raids on the planet and the mercenaries you bring back.
// Data and pure functions only (a leaf: it imports nothing, like deriva-powers.js). What they do is in deriva/raid.js (the dungeons),
// deriva/mercs.js (the mercenaries at home) and engine.js (useAbility).

const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v) || 0)));

// ---------------- The marine's gear ----------------
// Every ability has GEAR_MAX levels, paid with scrap. From level GEAR_FORK you choose one of two ways of using it (you can change
// your mind between waves, free). Their damage is a share of each creature's life, so they never go out of date (the old damage, from
// the rifle's research, is still the minimum). `share`/`boss`: part of the life of an ordinary Vítreo and of a boss.
export const GEAR_MAX = 10, GEAR_FORK = 5;
export const GEAR = Object.freeze({
  grenade: { name: 'Granada', forks: { racimo: { name: 'De racimo', icon: 'mine', text: 'Al estallar suelta seis granadas pequeñas alrededor, cada una con la mitad de daño.' }, iman: { name: 'Imán', icon: 'magnet', text: 'Antes de estallar arrastra hacia ella todo lo que tiene a 5 casillas, y lo deja aturdido 1,5 s.' } } },
  flare: { name: 'Bengala', forks: { napalm: { name: 'Napalm', icon: 'flame', text: 'Su luz quema: todo lo que está dentro pierde un 5 % de vida por segundo.' }, reclamo: { name: 'Reclamo', icon: 'skull', text: 'Atrae a todos los Vítreos que la ven: van a por ella en vez de a por tus torretas.' } } },
  orbital: { name: 'Ataque orbital', forks: { barrido: { name: 'Barrido', icon: 'beam', text: 'El rayo no se queda quieto: recorre diez casillas en la dirección en la que apuntas.' }, triple: { name: 'Salva triple', icon: 'orbital', text: 'Tres impactos seguidos, cada uno donde más Vítreos haya cerca.' } } },
  barrier: { name: 'Escudo personal', forks: { espejo: { name: 'Espejo', icon: 'mirror', text: 'Guarda el daño que para y al acabar lo suelta en una onda que arranca hasta un 60 % de vida a lo que te rodea.' }, cupula: { name: 'Cúpula', icon: 'barrier', text: 'Cubre también a tus robots y torretas a menos de 4 casillas: reciben la mitad de daño mientras dura.' } } },
  voidbomb: { name: 'Bomba de vacío', forks: { horizonte: { name: 'Horizonte', icon: 'hole', text: 'Un 40 % más grande, y lo que cae dentro no puede atacar.' }, colapso: { name: 'Colapso', icon: 'supernova', text: 'Al cerrarse explota: arranca otro 40 % de vida a todo lo que tiene a 6 casillas.' } } },
});
export const gearLevel = (save, id) => clampInt(save?.gear?.[id]?.l, 0, GEAR_MAX);
export const gearFork = (save, id) => { const f = save?.gear?.[id]?.f; return gearLevel(save, id) >= GEAR_FORK && GEAR[id]?.forks[f] ? f : null; };
// In waves of income (waveIncome): the whole way for one ability is about nine waves.
export const gearCost = (level, income) => Math.max(200, Math.round(income * 0.22 * Math.pow(1.3, level)));
const GEAR_STATS = {
  grenade: l => ({ radius: 2.3 + 0.12 * l, share: 0.2 + 0.05 * l, boss: 0.0015 + 0.0005 * l }),
  flare: l => ({ radius: 5 + 0.2 * l, time: 9 + 0.6 * l }),
  orbital: l => ({ radius: 3.5 + 0.12 * l, share: 0.5 + 0.045 * l, boss: 0.004 + 0.001 * l }),
  barrier: l => ({ time: 4 + 0.15 * l, absorb: 0.5 + 0.08 * l }),
  voidbomb: l => ({ radius: 5 + 0.15 * l, share: 0.45 + 0.045 * l, boss: 0.004 + 0.0008 * l, time: 3 + 0.1 * l }),
};
export const gearStats = (save, id) => (GEAR_STATS[id] ? GEAR_STATS[id](gearLevel(save, id)) : {});
// The reload of each ability never goes under this share of what it says, however much Reflejos you have. Until December 2026 there
// was no floor: at level 48 the personal shield came back in 0.9 s and lasted 4, so the marine could not die, and the orbital strike
// fired every 1.2 s.
export const COOL_FLOOR = Object.freeze({ timestop: 0.6, mecha: 0.6, grenade: 0.75, flare: 0.45, orbital: 0.4, barrier: 0.6, voidbomb: 0.4, supernova: 0.4 });

// ---------------- Raids ----------------
// From wave RAID_FROM, and again every RAID_EVERY waves, your scanner finds a stronghold on the planet below. You go down alone with
// all your robots: five rooms and, at the end, the one who rules it. Beat them and they come home with you. Lose and you can try
// again RAID_RETRY waves later. The first one you have not won is always the one that waits, so none is ever missed.
export const RAID_FROM = 375, RAID_EVERY = 150, RAID_RETRY = 25, RAID_LIVES = 3;
export const raidWave = k => RAID_FROM + RAID_EVERY * k;
export const raidIndex = save => clampInt(save?.raid?.won, 0, 1e6); // how many you have won = which one is next
export function raidState(save) {
  const n = (save?.wave || 0) + 1, k = raidIndex(save), from = Math.max(raidWave(k), clampInt(save?.raid?.next, 0, 1e9));
  return { k, n, from, open: n >= from, left: Math.max(0, from - n), tries: clampInt(save?.raid?.tries, 0, 1e6), ...dungeonFor(k) };
}
// Going down counts as a try at once (closing the page does not give it back); winning clears it.
export function raidStart(save) { const st = raidState(save); if (!st.open) return null; save.raid = { won: st.k, tries: st.tries + 1, next: st.n + RAID_RETRY }; return st; }
export function raidWin(save) {
  const k = raidIndex(save), d = dungeonFor(k); save.raid = { won: k + 1, tries: 0 };
  save.mercs = { ...(save.mercs || {}) }; const had = save.mercs[d.merc]; save.mercs[d.merc] = had ? { ...had, s: Math.min(99, (had.s || 1) + 1) } : { l: 1, s: 1 };
  return { merc: d.merc, star: save.mercs[d.merc].s, again: Boolean(had) };
}
// What it pays, in waves of income: a little for each room, and the big prize only for winning.
export const raidPay = (rooms, won) => Math.round((rooms * 0.5 + (won ? 5 : 0)) * 10) / 10;

// The five strongholds; after them they come round again, harder, and the mercenary you already have gains a star.
export const DUNGEONS = Object.freeze([
  { id: 'ceniza', name: 'Las Forjas de Ceniza', planet: 'Tántalo IV', merc: 'brasa', floor: 0x4a3a36, floor2: 0x5e463c, wall: 0x2c2224, glow: 0xff6a20, sky: 0x1c0a08, light: 0xffb080, deep: 0xff4a10, shape: 'column', hazard: 'geiser',
    text: 'Una fundición tallada en un volcán. El suelo escupe fuego y alguien sigue trabajando el metal ahí dentro.', warn: 'El suelo se pone rojo un momento antes de escupir fuego. No te quedes quieto.',
    foes: ['roller', 'spitter', 'kamikaze', 'brute', 'juggernaut'], mini: 'colossus', miniName: 'El Capataz' },
  { id: 'escarcha', name: 'La Cripta de Escarcha', planet: 'Nívea', merc: 'boreal', floor: 0x8fb0c8, floor2: 0xa8c8dc, wall: 0x5a86a8, glow: 0x9ff6ff, sky: 0x08141f, light: 0xcfe8ff, deep: 0x3a90d0, shape: 'spike', hazard: 'ventisca',
    text: 'Tumbas bajo el hielo de una luna sin sol. Una espadachina las guarda desde hace mil años.', warn: 'Cuando sopla la ventisca, todo te empuja hacia un lado. Muévete contra el viento.',
    foes: ['swarmer', 'lancer', 'frostwing', 'quartz', 'stalker'], mini: 'frostgiant', miniName: 'El Sepulturero' },
  { id: 'vergel', name: 'El Jardín Voraz', planet: 'Vergel-9', merc: 'zarza', floor: 0x3c4a34, floor2: 0x4a5c3a, wall: 0x2a3a24, glow: 0x9dff5a, sky: 0x0a140a, light: 0xd8ffb0, deep: 0x4aa030, shape: 'trunk', hazard: 'esporas',
    text: 'Una selva que se come las naves que caen. Y algo camina entre los árboles que la obedece entera.', warn: 'Las vainas verdes revientan si te acercas. Dispárales de lejos, o úsalas contra ellos.',
    foes: ['parasite', 'webber', 'spitter', 'splitter', 'glutton'], mini: 'shredder', miniName: 'La Segadora' },
  { id: 'tormenta', name: 'La Aguja de Tormenta', planet: 'Fulgor', merc: 'voltia', floor: 0x3a4060, floor2: 0x4a5478, wall: 0x282c48, glow: 0xffe066, sky: 0x0a0a1c, light: 0xc8d0ff, deep: 0x5a5aff, shape: 'pylon', hazard: 'rayos',
    text: 'Una torre que bebe rayos en un planeta de tormentas. Arriba vive la mejor tiradora de este lado de la galaxia.', warn: 'Los rayos caen donde pisas, un instante después. Sigue andando.',
    foes: ['wasp', 'shieldbearer', 'disruptor', 'lancer', 'juggernaut'], mini: 'stormcaller', miniName: 'El Pararrayos' },
  { id: 'vacio', name: 'El Templo de Nadie', planet: 'Nihil', merc: 'umbra', floor: 0x2c2440, floor2: 0x3a2f55, wall: 0x1a1430, glow: 0xb070ff, sky: 0x05030c, light: 0xb8a0ff, deep: 0x5a20a0, shape: 'shard', hazard: 'pozos',
    text: 'Un templo que no debería existir, en un mundo que no sale en los mapas. Ella ya sabe que vienes.', warn: 'Los pozos tiran de ti. Rodéalos, o esquiva para salir.',
    foes: ['voidhopper', 'wraith', 'mirror', 'nullmaw', 'plasmaghost'], mini: 'voidcolossus', miniName: 'El Sacristán' },
]);
export function dungeonFor(k) { const d = DUNGEONS[k % DUNGEONS.length], tier = 1 + Math.floor(k / DUNGEONS.length); return { dungeon: d, merc: d.merc, tier, name: tier > 1 ? `${d.name} (${tier}.ª vez)` : d.name }; }

// Between rooms you choose one of three of these, only for this raid.
export const RAID_BOONS = Object.freeze({
  furia: { name: 'Furia', icon: 'fist', color: 0xff5a4a, text: 'Tu rifle pega un 45 % más.' },
  manada: { name: 'Manada', icon: 'robot', color: 0xff9a3c, text: 'Tus robots pegan un 35 % más.' },
  blindaje: { name: 'Placas', icon: 'shield', color: 0x9fb4ff, text: 'Tú y tus robots recibís un 25 % menos de daño.' },
  botiquin: { name: 'Botiquín', icon: 'bandage', color: 0x6dff9c, text: 'Te cura del todo ahora y un 4 % de tu vida por cada baja tuya.' },
  alas: { name: 'Impulso', icon: 'dash', color: 0x9ff6ff, text: 'Esquivas dos veces más a menudo y corres un 15 % más.' },
  cadena: { name: 'Cadena', icon: 'bolt', color: 0xffe066, text: 'Uno de cada cuatro disparos tuyos salta como un rayo a tres enemigos más.' },
  reloj: { name: 'Reloj de arena', icon: 'hourglass', color: 0xc98bff, text: 'Tus habilidades se recargan en la mitad de tiempo.' },
  vida: { name: 'Otra oportunidad', icon: 'heart', color: 0xff6fd8, text: 'Una vida más.' },
  ejecutor: { name: 'Verdugo', icon: 'skull', color: 0xffb060, text: 'Haces el doble de daño a lo que tiene menos de un tercio de vida, jefes incluidos.' },
});
export const boonOffer = (have, rnd = Math.random) => { const pool = Object.keys(RAID_BOONS).filter(id => !have.includes(id)), out = []; while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]); return out; };

// ---------------- Mercenaries ----------------
// They live on the station, take no energy and cannot die: when they fall they are back on their feet in MERC_DOWN seconds. Their hits
// take a share of each creature's life (like the trophies), so they are worth the same on any wave. Levels are paid with scrap; a
// star (beating their stronghold again) is worth five levels.
export const MERC_MAX = 20, MERC_DOWN = 16;
export const MERCS = Object.freeze({
  brasa: { name: 'Brasa', title: 'La Forjadora', color: 0xff7a2a, speed: 4.6, range: 2.4, every: 1.3, tough: 1.6, intro: '«Pegas fuerte, hojalata. Mi martillo se aburre aquí abajo. ¿Dónde está esa estación tuya?»',
    line: 'El martillo ya está caliente.', skills: [{ name: 'Golpe de yunque', icon: 'fist', every: 9, text: 'Salta sobre el grupo más grande y lo aplasta: un 45 % de vida en 4 casillas.' }, { name: 'Río de lava', icon: 'flame', every: 15, text: 'Abre una grieta de fuego delante de ella que quema 6 s.' }, { name: 'Remache', icon: 'wrench', every: 22, text: 'Golpea el suelo junto a lo más dañado que tenga cerca y le devuelve un 25 % de vida.' }] },
  boreal: { name: 'Boreal', title: 'La Última Guardia', color: 0x9ff6ff, speed: 6.2, range: 1.9, every: 0.55, tough: 1, intro: '«Mil años y nadie había llegado hasta aquí. Mi guardia ha terminado. Déjame ver las estrellas otra vez.»',
    line: 'El hielo no tiene prisa.', skills: [{ name: 'Mil cortes', icon: 'dash', every: 8, text: 'Cruza corriendo entre los seis enemigos más cercanos y corta a cada uno un 40 % de vida.' }, { name: 'Cero absoluto', icon: 'snow', every: 18, text: 'Congela 3 s a todo lo que tiene a 6 casillas (jefes no).' }, { name: 'Pétalos de hielo', icon: 'snow', every: 12, text: 'Doce cuchillas de hielo que salen en círculo y atraviesan todo.' }] },
  zarza: { name: 'Zarza', title: 'La Madre Selva', color: 0x9dff5a, speed: 4.8, range: 7, every: 1.1, tough: 1.2, intro: '«El jardín te ha probado y no te ha escupido. Eso es nuevo. Llévame contigo: quiero ver qué crece ahí arriba.»',
    line: 'Todo lo que muere, alimenta.', skills: [{ name: 'Raíces', icon: 'leaf', every: 10, text: 'Brotan zarzas bajo el grupo más grande: lo sujetan 3 s y le quitan un 30 % de vida.' }, { name: 'Floración', icon: 'bandage', every: 16, text: 'Cura un 12 % a todo lo tuyo a menos de 7 casillas.' }, { name: 'Planta carroñera', icon: 'skull', every: 20, text: 'Planta una flor que se come a un Vítreo normal cada segundo durante 10 s.' }] },
  voltia: { name: 'Voltia', title: 'La Tormenta en Persona', color: 0xffe066, speed: 5.2, range: 13, every: 1.6, tough: 0.8, intro: '«Nadie esquiva mi tiro. Tú, tres veces. Vale, has ganado: búscame un sitio alto con buenas vistas.»',
    line: 'Uno, dos, trueno.', skills: [{ name: 'Tiro perforante', icon: 'target', every: 7, text: 'Una línea de luz de punta a punta que quita un 55 % de vida a todo lo que cruza.' }, { name: 'Tormenta de bolsillo', icon: 'bolt', every: 14, text: 'Diez rayos sobre los diez Vítreos más duros que vea.' }, { name: 'Sobrecarga', icon: 'overload', every: 24, text: 'Tus torretas a menos de 8 casillas disparan un 40 % más rápido durante 8 s.' }] },
  umbra: { name: 'Umbra', title: 'La que no estaba', color: 0xb070ff, speed: 7, range: 1.9, every: 0.6, tough: 0.9, intro: '«Te he matado once veces en mi cabeza. Aquí fuera, ninguna. Me intriga. Te sigo.»',
    line: 'No mires atrás.', skills: [{ name: 'Por la espalda', icon: 'ghost', every: 6, text: 'Aparece detrás del enemigo con más vida que no sea un jefe y lo remata (un 80 % de vida).' }, { name: 'Danza de sombras', icon: 'split', every: 15, text: 'Cuatro sombras suyas luchan con ella durante 6 s.' }, { name: 'Boca del vacío', icon: 'hole', every: 20, text: 'Abre un pozo que arrastra y tritura a todo lo que tiene a 5 casillas.' }] },
});
export const mercList = save => Object.entries(save?.mercs || {}).filter(([id]) => MERCS[id]).map(([id, m]) => ({ id, l: clampInt(m.l, 1, MERC_MAX), s: clampInt(m.s, 1, 99), ...(m.m === 'follow' ? { m: 'follow' } : {}) }));
export const mercK = m => { const p = (m.l - 1) + 5 * (m.s - 1); return 1.7 + 1.9 * (1 - Math.pow(0.95, p)); }; // from ×1.7 towards ×3.6 (it was ×1 to ×2.4: César, 21-12-2026, wants them strong)
export const mercCost = (level, income) => Math.max(1000, Math.round(income * 0.3 * Math.pow(1.16, level - 1)));

// ---------------- Saves ----------------
// Cleans the three fields of a save; anything that is not right is dropped, nothing else is touched.
export function cleanRaidFields(raw) {
  const out = {};
  if (raw?.gear && typeof raw.gear === 'object') { const g = {}; for (const id of Object.keys(GEAR)) { const l = gearLevel(raw, id); if (l) g[id] = { l, ...(GEAR[id].forks[raw.gear[id].f] ? { f: raw.gear[id].f } : {}) }; } if (Object.keys(g).length) out.gear = g; }
  if (raw?.raid && typeof raw.raid === 'object') out.raid = { won: raidIndex(raw), tries: clampInt(raw.raid.tries, 0, 1e6), ...(raw.raid.next ? { next: clampInt(raw.raid.next, 0, 1e9) } : {}) };
  if (raw?.mercs && typeof raw.mercs === 'object') { const m = {}; for (const x of mercList(raw)) m[x.id] = { l: x.l, s: x.s, ...(x.m ? { m: x.m } : {}) }; if (Object.keys(m).length) out.mercs = m; }
  if (raw?.alert) { const a = clampInt(raw.alert, 0, ALERT_MAX); if (a) out.alert = a; }
  return out;
}

// ---------------- The alert ----------------
// The Crystal pays attention to whoever wins without a scratch. From ALERT_FROM, every wave won with the reactor hardly touched
// (ALERT_CALM) raises the alert one level: the Vítreos get a little tougher and hit harder, and leave a little more scrap. A wave that
// hurts the reactor lowers it, and losing one lowers it a lot. So nobody spends twenty-five waves watching (César, December 2026), and
// nobody is crushed by it: it only climbs while you are winning easily. Not in missions.
export const ALERT_FROM = 100, ALERT_MAX = 30, ALERT_CALM = 0.9, ALERT_HURT = 0.6;
export const alertLevel = save => (save?.mission ? 0 : clampInt(save?.alert, 0, ALERT_MAX));
export const alertHp = save => 1 + 0.035 * alertLevel(save), alertDmg = save => 1 + 0.06 * alertLevel(save), alertLoot = save => 1 + 0.01 * alertLevel(save);
export function alertAfter(save, n, { won, minCore = 1 }) {
  let a = alertLevel(save);
  if (!won) a -= 6; else if (minCore < ALERT_HURT) a -= 2; else if (n >= ALERT_FROM && minCore >= ALERT_CALM) a += 1;
  return clampInt(a, 0, ALERT_MAX);
}

// ---------------- Monoliths ----------------
// Crystal pillars that fall inside the station in the middle of a wave. Turrets and robots cannot hurt them: only you can (the rifle, a
// grenade, any ability). While one stands it beats every MONO_BEAT s: each beat takes a bite of the reactor and puts every Vítreo in a
// hurry for a moment. Their life is counted in hits, not in damage, so they ask for a trip, never for a level.
// Few and terrible (César, December 2026: «que salgan pocas veces y estén muy broken si no los destruyes»): one, in about one wave out of eight. The
// first beat gives you time to get there; every beat bites harder than the last (monoBite), heals every Vítreo a third and puts out the turrets near.
export const MONO_FROM = 120, MONO_FIRST = 20, MONO_BEAT = 12, MONO_HITS = 36, MONO_HEAL = 0.33, MONO_OFF = 7;
export const monoBite = beats => 0.08 + 0.05 * beats;
export const monoliths = n => (n < MONO_FROM || n % 50 === 0 ? 0 : n === MONO_FROM + 1 || n % 8 === (Math.imul((n >> 3) + 7, 1103515245) >>> 11) % 5 ? 1 : 0); // one in every eight waves, never two close together
