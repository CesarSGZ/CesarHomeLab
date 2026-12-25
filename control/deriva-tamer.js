// DERIVA: the Tamer, its data and its rules (the bodies and what they do on the station: deriva/domador.js).
// A cage thrown into a fight keeps the best Vítreo that falls inside it. It is yours, as a cub: it fights with its own instinct, grows with every
// wave it helps to win, and two of them can be melted into a hybrid with both instincts. Every new species fills the collection, which opens things.
// No imports: deriva-model.js uses it and exports it again.
export const PET_MAX = 8, PET_LV = 30, PET_FUSE = 5, PET_DOWN = 12, CAGE_SECS = 6, CAGE_RADIUS = 2.6, PET_SHINY = 0.03;

// What each one does. `every`: seconds between two times.
export const INSTINCTS = Object.freeze({
  manada: { name: 'Manada', icon: 'bug', color: 0xffa6e0, every: 13, text: 'Llama a cuatro como él, en pequeño, que muerden con él ocho segundos.' },
  embestida: { name: 'Embestida', icon: 'horn', color: 0xffa040, every: 9, text: 'Se lanza en línea recta, se lleva por delante a todos y los devuelve hacia fuera.' },
  pisoton: { name: 'Pisotón', icon: 'boot', color: 0xffd070, every: 11, text: 'Salta, cae y deja aturdidos a los que tiene alrededor.' },
  escarcha: { name: 'Aliento helado', icon: 'snow', color: 0x9ff0ff, every: 9, text: 'Sopla en abanico: los que pilla se quedan congelados dos segundos.' },
  escupitajo: { name: 'Escupitajo', icon: 'drop', color: 0xb8ff60, every: 6, text: 'Escupe desde lejos un charco de ácido que quema a los que lo pisan.' },
  reventon: { name: 'Reventón', icon: 'bomb', color: 0xff7a5a, every: 12, text: 'Corre al montón más grande y revienta. Vuelve a formarse en un momento.' },
  emboscada: { name: 'Emboscada', icon: 'claw', color: 0xd09aff, every: 7, text: 'Desaparece y sale detrás del más duro que tiene cerca, con un mordisco enorme.' },
  glotoneria: { name: 'Glotonería', icon: 'jaws', color: 0xff8ad0, every: 8, text: 'Se traga entero a un Vítreo normal y engorda. Cuantos más se come en la oleada, más pega.' },
  nana: { name: 'Nana', icon: 'note', color: 0xffd0f0, every: 12, text: 'Canta y las defensas de alrededor se arreglan un poco.' },
  escudo: { name: 'Caparazón', icon: 'shield', color: 0x8ac4ff, every: 14, text: 'Abre una cúpula: cinco segundos sin que nada rompa las defensas que cubre.' },
  remolino: { name: 'Remolino', icon: 'spiral', color: 0xb48aff, every: 12, text: 'Arrastra a los de alrededor a un mismo punto, para que tus torretas los tengan juntos.' },
  chispazo: { name: 'Chispazo', icon: 'bolt', color: 0xffe878, every: 9, text: 'Un rayo que salta de uno a otro. Las torretas cercanas disparan más rápido un rato.' },
  chatarrero: { name: 'Olfato', icon: 'scrap', color: 0xf2c14e, every: 10, text: 'Escarba y saca chatarra de donde no la había.' },
});
// Whose instinct is which. A species that is not here gets one from what it can do (instinctOf).
const BY_TYPE = {};
for (const [id, list] of Object.entries({
  manada: 'moth swarmer swarmqueen splitter hivelord matryoshka lesserhydra', embestida: 'roller drill brute ram hullworm shredder cometball', pisoton: 'colossling quartz crystaltitan abyssal juggernaut carapace',
  escarcha: 'crystallizer frostwing frostgiant', escupitajo: 'spitter lancer shardstorm siren', reventon: 'bloater sapper bomber wasp kamikaze plasmaghost',
  emboscada: 'stalker leaper shade phantom voidling voidhopper hunter parasite mimic heretic wraith', glotoneria: 'glutton eclipse lightmaw nullmaw devourer leech', nana: 'chorister warden blacksiren voidsinger necro bellringer',
  escudo: 'mirror shieldbearer prism bulwark crystalangel darklighthouse', remolino: 'webber harpooner tidecaller voidcolossus', chispazo: 'jelly disruptor jammer stormcaller anomaly starcaller', chatarrero: 'scavenger saboteur turretthief scrapgolem goldling',
})) for (const t of list.split(' ')) BY_TYPE[t] = id;
export const instinctOf = (type, def = {}) => BY_TYPE[type] || (def.freezer ? 'escarcha' : def.singer ? 'nana' : def.mirror || def.shieldaura ? 'escudo' : def.pull || def.webber ? 'remolino' : def.disruptor || def.jammer || def.emp ? 'chispazo' : def.sapper || def.bloat ? 'reventon'
  : def.spawns || def.splits ? 'manada' : def.lancer || def.gunner || def.volley ? 'escupitajo' : def.slam ? 'pisoton' : def.breaker || def.charge || def.drill ? 'embestida' : def.corerunner || def.lighteater ? 'glotoneria' : 'emboscada');
// Anything of the Crystal that walks or flies by itself: no bosses, no people, nothing fixed to the floor. (The Golden One too, if you are quick.)
export const catchable = (type, def) => Boolean(def && !def.boss && !def.frigate && !def.static && !def.human && !def.spRole && !def.encounter && (def.cost > 0 || type === 'goldling'));

// The collection: how many different species you have caught, and what each step opens for good.
export const PET_STEPS = Object.freeze([
  { at: 3, id: 'fuse', name: 'Fundir', text: 'Dos del corral, de nivel 5 o más, se funden en un híbrido con los dos instintos.' },
  { at: 8, id: 'back', name: 'Duros de pelar', text: 'Cuando caen, vuelven en la mitad de tiempo.' },
  { at: 14, id: 'third', name: 'Tercera correa', text: 'Tres luchan a la vez.' },
  { at: 22, id: 'cage2', name: 'Dos jaulas', text: 'Dos jaulas por oleada.' },
  { at: 32, id: 'wide', name: 'Jaula grande', text: 'La jaula cubre un 40 % más.' },
  { at: 44, id: 'shiny', name: 'Buen ojo', text: 'Los brillantes salen el triple.' },
  { at: 58, id: 'fourth', name: 'Cuarta correa', text: 'Cuatro luchan a la vez.' },
]);
export const petStep = (save, id) => (save?.pets?.seen?.length || 0) >= (PET_STEPS.find(s => s.id === id)?.at ?? Infinity);
export const petSlots = save => 2 + (petStep(save, 'third') ? 1 : 0) + (petStep(save, 'fourth') ? 1 : 0);
export const cagesOf = save => 1 + (petStep(save, 'cage2') ? 1 : 0);
export const cageRadius = save => CAGE_RADIUS * (petStep(save, 'wide') ? 1.4 : 1);
export const petDown = save => PET_DOWN * (petStep(save, 'back') ? 0.5 : 1);

// Things, food and noises: never people.
export const PET_NAMES = Object.freeze(('Croqueta Pelusa Churro Tornillo Canica Bizcocho Garbanzo Chispa Lenteja Tuerca Grumo Píxel Pepinillo Turrón Albóndiga Buñuelo Zarpas Trufa Gominola Tocino Flan Torrija Migas Calcetín Estropajo Kiwi Botón Pulga Muelle Ovni '
  + 'Potaje Cometa Satélite Boniato Tapón Chicle Mochi Napalm Bicho Peligro Gremlin Alcachofa Polvorón Cucharón Zumbido Colmillo Merengue Farola Cacharro Trasto Pimentón Fideo Rosquilla Tostada Badajo Mocho Cráter Nubarrón Ladrillo Tembleque Bocadillo Sartén Regaliz Astilla').split(' '));

// Weight of what falls in the cage: the rarest wins, and a species you do not have yet counts more.
export const petValue = (type, def, { elite, lead, mut } = {}, seen = []) => (type === 'goldling' ? 400 : def.cost || 1) * (elite ? 2 : 1) * (lead ? 3 : 1) * (mut ? 1.3 : 1) * (seen.includes(type) ? 1 : 2.2);
// The level a cub has when it is caught: the deeper the wave, the more grown it comes.
export const petStart = n => Math.min(12, 1 + Math.floor(n / 50));
export const petNeed = l => 1 + Math.floor(l / 4); // waves to the next level
// In a new run they get their strength back little by little: a level never counts for more than the wave you are on allows.
export const petLv = (p, n) => Math.max(1, Math.min(p.l, 4 + Math.floor(n / 10)));
export const petK = (p, n) => (0.3 + 0.16 * (petLv(p, n) - 1) / (PET_LV - 1)) * (p.s ? 1.2 : 1) * (p.u ? 1.05 : 1);
// Seconds they stand in the thick of it before they have to hide: a cub half as long as a grown one, whatever the wave hits with.
export const petStand = (p, n) => 14 + 14 * (petLv(p, n) - 1) / (PET_LV - 1);

const int = (v, a, b, d = a) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
// What a save brings, cleaned: unknown species, repeated ids and more than fit are dropped; nothing else is lost.
export function cleanPets(raw, enemies) {
  const p = raw?.pets; if (!p || typeof p !== 'object') return null; const ids = new Set(), list = [], ok = t => typeof t === 'string' && Object.hasOwn(enemies, t) && catchable(t, enemies[t]);
  for (const x of Array.isArray(p.list) ? p.list : []) { if (!x || !ok(x.t) || list.length >= PET_MAX) continue; let id = int(x.id, 1, 1e9, 0); while (!id || ids.has(id)) id++; ids.add(id); list.push({ id, t: x.t, ...(ok(x.u) ? { u: x.u } : {}), n: int(x.n, 0, PET_NAMES.length - 1), l: int(x.l, 1, PET_LV), x: int(x.x, 0, 99), ...(x.s ? { s: 1 } : {}), ...(x.on ? { on: 1 } : {}), ...(x.m === 'follow' ? { m: 'follow' } : {}), ...(x.h ? { h: int(x.h, 0, 1e7) } : {}), k: int(x.k, 0, 1e9) }); }
  const seen = [...new Set([...(Array.isArray(p.seen) ? p.seen : []).filter(ok), ...list.flatMap(x => [x.t, ...(x.u ? [x.u] : [])])])], out = { list, seen, got: int(p.got, 0, 1e9), next: Math.max(int(p.next, 1, 1e9), ...list.map(x => x.id + 1)) };
  let on = 0; const max = petSlots({ pets: out }); for (const x of list) if (x.on && ++on > max) delete x.on; return out;
}
export const petsOf = save => (save.pets ||= { list: [], seen: [], got: 0, next: 1 });
export const activePets = save => (save?.pets?.list || []).filter(p => p.on);
export const petName = p => PET_NAMES[p.n] || PET_NAMES[0];
// A new one in the corral. It goes straight to fight if there is a free leash. null: the corral is full.
export function addPet(save, type, n, r = Math.random) {
  const c = petsOf(save); if (c.list.length >= PET_MAX) return null; const used = new Set(c.list.map(p => p.n)), free = PET_NAMES.map((_, i) => i).filter(i => !used.has(i)), first = !c.seen.includes(type); if (first) c.seen.push(type);
  const p = { id: c.next++, t: type, n: free[Math.floor(r() * free.length)], l: petStart(n), x: 0, k: 0 }; if (r() < PET_SHINY * (petStep(save, 'shiny') ? 3 : 1)) p.s = 1; if (activePets(save).length < petSlots(save)) p.on = 1;
  c.list.push(p); c.got++; return { pet: p, first };
}
export function togglePet(save, id) { const p = petsOf(save).list.find(x => x.id === id); if (!p) return false; if (p.on) { delete p.on; return true; } if (activePets(save).length >= petSlots(save)) return false; p.on = 1; return true; }
export function freePet(save, id) { const c = petsOf(save), i = c.list.findIndex(x => x.id === id); return i < 0 ? null : c.list.splice(i, 1)[0]; }
export const canFuse = (save, a, b) => { const l = petsOf(save).list, x = l.find(p => p.id === a), y = l.find(p => p.id === b); return Boolean(petStep(save, 'fuse') && x && y && x !== y && !x.u && !y.u && x.l >= PET_FUSE && y.l >= PET_FUSE && x.t !== y.t); };
// The first one keeps its body and its name; the second one gives its instinct.
export function fusePets(save, a, b) {
  if (!canFuse(save, a, b)) return null; const l = petsOf(save).list, x = l.find(p => p.id === a), y = freePet(save, b);
  x.u = y.t; x.l = Math.min(PET_LV, Math.max(x.l, y.l) + 1); x.x = 0; x.k = (x.k || 0) + (y.k || 0); if (y.s) x.s = 1; if (y.on && !x.on) x.on = 1; return x;
}
// One wave won together. Returns the ones that went up a level.
export function growPets(save) {
  const up = []; for (const p of activePets(save)) { if (p.l >= PET_LV) continue; p.x = (p.x || 0) + 1; if (p.x >= petNeed(p.l)) { p.x = 0; p.l++; up.push(p); } } return up;
}
// Stroking it between waves (once per wave) counts as one wave more.
export function strokePet(save, id, n) { const p = petsOf(save).list.find(x => x.id === id); if (!p || p.h === n) return null; p.h = n; if (p.l < PET_LV) { p.x = (p.x || 0) + 1; if (p.x >= petNeed(p.l)) { p.x = 0; p.l++; return { pet: p, up: true }; } } return { pet: p, up: false }; }
