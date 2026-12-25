// DERIVA: the Strange Merchant, his deals and his rules (his body, his shop and the box: deriva/mercader.js).
// Every forty waves, between one and the next, somebody docks who should not be there. He never takes scrap: he takes a turret's memory, your music,
// your shadow. Three deals out of six, one or none; what he offers is written in the save, so reloading does not change it.
// It lives in save.trader: { i: last visit, offer: [ids], w: wave of the visit, n: deals closed, hush, shadow, box, boss }.
import * as M from './deriva-model.js';

export const TRADER_EVERY = 40, TRADER_AT = 12, SHUFFLE_TAKE = 6, SHUFFLE_GIVE = 9, HUSH_WAVES = 3, BOX_WAVES = 10, SHADOW_K = 1.06;
export const DEALS = Object.freeze({
  shuffle: { name: 'Barajar', icon: 'recycle', color: 0xffb35a, text: `Le quita ${SHUFFLE_TAKE} niveles a tu mejor torreta y reparte ${SHUFFLE_GIVE} entre otras, donde caigan.`, small: 'Sales ganando tres niveles. A tu mejor torreta no le va a gustar.' },
  boss: { name: 'Mercancía viva', icon: 'cage', color: 0xff6a5a, text: 'Suelta en la próxima oleada a un jefe que ya venciste.', small: 'Si ganas, te paga oleada y media de chatarra. Si pierdes, se lo lleva y no te cobra.' },
  hush: { name: 'Tu música', icon: 'note', color: 0xff8ad0, text: `Se lleva la música durante ${HUSH_WAVES} oleadas. Solo los oirás a ellos.`, small: 'Te paga ahora oleada y media de esquirlas.' },
  shadow: { name: 'Tu sombra', icon: 'moon', color: 0xb7a6ff, text: 'Se la queda. Sin ella pesas menos: corres un 6 % más.', small: 'Si un día se cansa de ella, te lo dirá.' },
  shadowback: { name: 'Devolución', icon: 'moon', color: 0xb7a6ff, text: 'Tu sombra no se adapta a su nueva vida. Quiere volver contigo.', small: 'Pierdes el 6 % de carrera y te compensa con una oleada de chatarra.' },
  box: { name: 'La caja', icon: 'module', color: 0x55f0ff, text: `Deja una caja junto al reactor. Se abre sola cuando ganes ${BOX_WAVES} oleadas.`, small: 'No sabe qué hay dentro. Pide que no la agites.' },
  swap: { name: 'Cambio de cromos', icon: 'paw', color: 0x7fe8ff, text: 'Te cambia a uno de tu corral por una especie que no tienes.', small: 'Con el mismo nivel. No hace preguntas y no quiere que las hagas.' },
});
const levels = s => (s.structures || []).map((x, i) => ({ x, i })).filter(({ x }) => M.STRUCTURES[x.type]?.power > 0 && x.hp !== 0 && x.lvl > 0);
const cap = s => M.maxLevel(s), near = n => n % 50 === 0 || n % 50 === 49;
const strongest = s => levels(s).sort((a, b) => b.x.lvl - a.x.lvl || a.i - b.i)[0];
// The one of the corral he fancies: a resting one before one that fights, and the smallest of them.
export const swapPet = s => [...(s.pets?.list || [])].filter(p => !p.u && !p.s).sort((a, b) => (a.on || 0) - (b.on || 0) || a.l - b.l)[0] || null;
const unseen = s => Object.keys(M.ENEMIES).filter(t => M.catchable(t, M.ENEMIES[t]) && t !== 'goldling' && M.ENEMIES[t].from > 0 && M.ENEMIES[t].from <= s.wave && !(s.pets?.seen || []).includes(t));
const caged = s => M.BOSS_ORDER.filter(b => M.ENEMIES[b].from <= s.wave - 10);
const CAN = {
  shuffle: s => { const t = strongest(s); return Boolean(t && t.x.lvl > SHUFFLE_TAKE + 2 && levels(s).filter(o => o.i !== t.i).reduce((k, o) => k + Math.max(0, cap(s) - o.x.lvl), 0) >= SHUFFLE_GIVE); },
  boss: s => !near(s.wave + 1) && !s.trader?.boss && caged(s).length > 0,
  hush: s => !(s.trader?.hush > s.wave), shadow: s => !s.trader?.shadow, shadowback: s => Boolean(s.trader?.shadow), box: s => !s.trader?.box,
  swap: s => M.isOpen(s, 'tamer') && Boolean(swapPet(s)) && unseen(s).length > 0,
};
export const dealOk = (s, id) => Boolean(Object.hasOwn(CAN, id) && CAN[id](s));
export const visitOf = n => Math.floor((n - TRADER_AT) / TRADER_EVERY);
// After winning wave save.wave: is it his day? Never next to a boss, on the way back after a fall or in another station.
export const traderDue = s => Boolean(!s.mission && !s.back && !s.lost && s.wave > TRADER_AT && !near(s.wave) && M.isOpen(s, 'merchant') && !s.trader?.offer?.length && visitOf(s.wave) > (s.trader?.i ?? -1));
export function openTrader(s) {
  const r = M.rng(s.wave * 6151 + 29), pool = Object.keys(DEALS).filter(id => dealOk(s, id)), offer = []; while (offer.length < 3 && pool.length) offer.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  s.trader = { ...s.trader, i: visitOf(s.wave), w: s.wave, offer }; return offer;
}
export const traderOffer = s => (s?.trader?.offer || []).filter(id => dealOk(s, id));
export function refuseDeal(s) { if (s.trader) delete s.trader.offer; }
// One wave of loot, as it stands.
export const waveScrap = s => Math.round(M.waveIncome(s.wave + 1, s)), waveShards = s => Math.round(M.waveReward(s.wave + 1, s).shards + M.killLoot(s.wave + 1, s).shards);
// Closes one of the three. Returns what happened, to be told and drawn: { id, scrap?, shards?, from?, to?: Map(index → levels), type?, pet?, gone? }.
export function takeDeal(s, id, r = Math.random) {
  if (!traderOffer(s).includes(id)) return null; const t = s.trader, out = { id };
  if (id === 'shuffle') {
    const top = strongest(s), max = cap(s); top.x.lvl -= SHUFFLE_TAKE; out.from = top.i; out.to = new Map();
    for (let k = 0; k < SHUFFLE_GIVE; k++) { const l = levels(s).filter(o => o.i !== top.i && o.x.lvl < max); if (!l.length) { top.x.lvl++; continue; } const o = l[Math.floor(r() * l.length)]; o.x.lvl++; out.to.set(o.i, (out.to.get(o.i) || 0) + 1); }
  } else if (id === 'boss') { const l = caged(s); out.type = l[Math.floor(r() * l.length)]; t.boss = { w: s.wave + 1, type: out.type }; }
  else if (id === 'hush') { out.shards = Math.round(waveShards(s) * 1.5); s.shards += out.shards; t.hush = s.wave + HUSH_WAVES; }
  else if (id === 'shadow') t.shadow = 1;
  else if (id === 'shadowback') { delete t.shadow; out.scrap = waveScrap(s); s.scrap += out.scrap; }
  else if (id === 'box') t.box = BOX_WAVES;
  else if (id === 'swap') { const old = swapPet(s), l = unseen(s), on = old.on, lvl = old.l; out.gone = M.freePet(s, old.id); const a = M.addPet(s, l[Math.floor(r() * l.length)], s.wave + 1, r); a.pet.l = Math.max(1, lvl); if (on && !a.pet.on) M.togglePet(s, a.pet.id); out.pet = a.pet; }
  t.n = (t.n || 0) + 1; delete t.offer; return out;
}
// What a won wave (n) settles: the boss he let loose, and one wave less for the box. Returns { boss, scrap } and/or { box: what was inside }.
export function traderWon(s, n, r = Math.random) {
  const t = s.trader, out = {}; if (!t) return out;
  if (t.boss && t.boss.w <= n) { if (t.boss.w === n) { out.boss = t.boss.type; out.scrap = Math.round(waveScrap(s) * 1.5); s.scrap += out.scrap; } delete t.boss; }
  if (t.box > 0 && --t.box <= 0) {
    delete t.box; const room = M.isOpen(s, 'tamer') && (s.pets?.list?.length || 0) < M.PET_MAX && unseen(s).length, k = r();
    if (room && k < 0.34) { const l = unseen(s), a = M.addPet(s, l[Math.floor(r() * l.length)], s.wave + 1, r); a.pet.s = 1; out.box = { kind: 'pet', pet: a.pet }; }
    else if (k < 0.67) { const v = Math.round(waveShards(s) * 2); s.shards += v; out.box = { kind: 'shards', v }; } else { const v = Math.round(waveScrap(s) * 1.5); s.scrap += v; out.box = { kind: 'scrap', v }; }
  }
  return out;
}
export const traderBoss = (s, n) => (s?.trader?.boss?.w === n && !s.mission ? s.trader.boss.type : null);
export const traderHush = s => (s?.trader?.hush || 0) > (s?.wave || 0);
export const traderSpeed = s => (s?.trader?.shadow ? SHADOW_K : 1);
export function cleanTrader(raw, wave) {
  const t = raw?.trader; if (!t || typeof t !== 'object') return null; const int = (v, a, b) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : a; }, out = { i: int(t.i, -1, 1e6), w: int(t.w, 0, 1e7), n: int(t.n, 0, 1e6) };
  if (Array.isArray(t.offer)) { const l = [...new Set(t.offer.filter(x => typeof x === 'string' && Object.hasOwn(DEALS, x)))].slice(0, 3); if (l.length && out.w === wave) out.offer = l; }
  if (t.hush > wave) out.hush = int(t.hush, 0, wave + HUSH_WAVES); if (t.shadow) out.shadow = 1; if (t.box > 0) out.box = int(t.box, 1, BOX_WAVES);
  if (t.boss && M.BOSS_ORDER.includes(t.boss.type) && Number(t.boss.w) === wave + 1) out.boss = { w: wave + 1, type: t.boss.type }; return out;
}
