// MUELLE 9: the warehouse at work. It never touches the page: `step(dt)` moves it on, the actions change it, and what happens is left in `ev` for whoever draws it.
import * as M from '../almacen-model.js';
const { ROOMS, UPS, SHIPS, chance } = M, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NIGHT = 4 * 3600;

export class Game {
  constructor(S) { this.S = S; this.hold = []; this.ev = []; this.beat = 0; this.racha = 0; this.rachaT = 0; for (const r of Object.values(S.rooms)) this.shape(r); this.mods(); if (!S.orders.length) this.fillOrders(); }
  // An odd way of playing that has just been managed.
  feat(id) { const S = this.S; if (S.feats.includes(id)) return false; const f = M.FEATS.find(q => q.id === id); if (!f) return false; S.feats.push(id); this.mods(); this.say('feat', { f }); return true; }
  say(k, o) { if (this.ev.length < 400) this.ev.push({ k, ...o }); }
  lv(set, id) { return this.S[set][id] || 0; }
  // Every multiplier that does not depend on a room, put together once and again when something is bought.
  mods() {
    const S = this.S, t = id => S.tech[id] || 0, p = id => S.perk[id] || 0, s = id => S.star[id] || 0, w = id => S.laws[id] || 0, sets = M.setsDone(S), rel = Object.values(S.rel).reduce((a, n) => a + n, 0), law = S.law, plv = {};
    for (const id in M.PATTERNS) plv[id] = (S.plv[id] || 0) + s('academia') * 2 + (id === 'obra' ? t('maestro') * 1.4 : 0);
    this.m = {
      plv, all: 1.25 ** t('precio') * 2 ** p('fama') * 3 ** s('imperio') * (1 + 0.1 * S.sealsAll) * (1 + 0.01 * M.catCount(S)) * (1 + 0.04 * rel) * 1.5 ** sets * (1 + 0.02 * S.med.length) * (1 + 0.04 * S.feats.length) * 1.35 ** w('caos'),
      hand: 2 * 1.4 ** t('mano') * 2 ** p('oro') * 1.6 ** w('manos'), racha: 10 + 5 * t('racha'), luck: 1.25 ** t('suerte'), arm: 1.08 ** t('brazos') * 1.2 ** s('enjambre'), belt: 1.06 ** t('cinta') * 1.06 ** w('lenta') * (law === 'lenta' ? 0.5 : 1), veto: t('filtro'),
      night: NIGHT + 7200 * t('noche'), rest: 0.5 + 0.05 * t('vigia'), orders: 3 + t('tablon'), tip: 1.2 ** t('propina') * 1.25 ** p('delineante'), crate: 1.15 ** t('grua'), shipT: 0.9 ** t('naves'), shipL: (60 + 8 * t('naves')) * (p('jefa') ? 1.5 : 1), fresh: 75 + 15 * t('hielo'), eco: 10 + 2 * t('eco'),
      cheap: 0.9 ** p('obra') * 0.94 ** w('cara'), rooms: 0.2 ** p('licencia'), relic: 1.2 ** p('arqueologa'), seals: 1.15 ** p('sello') * 1.5 ** s('legado'), long: 1.4 ** w('chica'), noColor: 1.3 ** w('gris'), first: 2.5 ** w('corta'), gray: law === 'gris', infl: law === 'cara',
    }; return this.m;
  }
  shape(r) { const { rows, W } = this.size(r); while (r.sh.length < rows) { r.sh.push(Array(W).fill(null)); r.tags.push(null); r.hand.push(0); } for (const l of r.sh) while (l.length < W) l.push(null); r.at ||= []; r.acc ||= 0; }
  size(r) { const z = M.shapeOf(r); if (this.S.law === 'chica') z.rows = 3; if (this.S.law === 'manos') z.arms = 0; return z; }
  pool(r) { return this.S.law === 'caos' ? { k: 8, c: 8, n: 9 } : M.poolOf(r); }
  worth(id) { const r = this.S.rooms[id], i = ROOMS.findIndex(q => q.id === id); return ROOMS[i].b * M.valX(r.up.val) * 1.7 ** r.up.pool * this.m.all * (i < 3 ? this.m.first : 1) * (this.S.ship?.id === 'pago' ? 3 : 1); }
  period(r) { return 3 * 0.86 ** r.up.belt / this.m.belt / (this.S.ship?.id === 'prisa' ? 2 : 1); }
  armTime(r) { return Math.max(0.09, 2.4 * 0.87 ** r.up.quick / this.m.arm / (this.S.ship?.id === 'prisa' ? 2 : 1)); }

  // ---------------- What arrives ----------------
  make(id, r) {
    const S = this.S, P = this.pool(r), pick = (n, off) => { const l = []; for (let i = 0; i < n; i++) if (!off.includes(i)) l.push(i); return l.length ? l[Math.floor(chance(S) * l.length)] : Math.floor(chance(S) * n); }, sh = S.ship, z = chance(S) / (this.m.luck * (sh?.id === 'brillo' ? 15 : 1)); let f = 0; for (let i = 3; i > 0; i--) if (z < M.FINISH[i].p) { f = i; break; }
    const it = { i: S.next++, k: pick(P.k, r.off.k), c: pick(P.c, r.off.c), n: 1 + Math.floor(chance(S) * P.n), f, b: 0 }; if (sh?.id === 'color') it.c = sh.v % P.c; if (sh?.id === 'tipo') it.k = sh.v % P.k; if (sh?.id === 'escalera') { r.stair = ((r.stair || 0) % P.n) + 1; it.n = r.stair; } return it;
  }
  value(id, q) { return this.worth(id) * M.FINISH[q.f].x * (1 + 0.08 * (q.n - 1)); }
  earn(v, r, auto) { const S = this.S; S.cr = Math.min(1e300, S.cr + v); S.tot = Math.min(1e300, S.tot + v); S.all = Math.min(1e300, S.all + v); if (r && auto) r.acc += v; }
  shred(id, r, i, hand) { const q = r.q.splice(i, 1)[0]; this.binned(q, hand); const v = this.value(id, q) * 0.12; this.earn(v, r, !hand); this.say('bin', { r: id, q, v, hand }); return v; }
  binned(q, hand) { const R = this.S.run; R.bin++; if (hand) { if (++R.toss >= 300) this.feat('tirar'); if (q.f === 3) this.feat('tiraroro'); } }
  useful(id, r, q) { const { W } = this.size(r), P = this.pool(r); for (let s = 0; s < r.sh.length; s++) { const t = r.tags[s]; if (t) for (let x = 0; x < W; x++) if (M.fits(r.sh[s], t, x, q, P, id)) return true; } return false; }

  // ---------------- Work ----------------
  step(dt) {
    const S = this.S; S.played += dt; S.run.t += dt; if (S.ship && (S.ship.left -= dt) <= 0) { S.ship = null; this.say('shipOut', {}); } if (this.rachaT > 0 && (this.rachaT -= dt) <= 0) { if (this.racha) this.say('cold', { n: this.racha }); this.racha = 0; S.run.good = 0; }
    for (const id in S.rooms) this.work(id, S.rooms[id], dt); if ((this.beat += dt) >= 1) { const t = this.beat; this.beat = 0; this.second(t); }
  }
  work(id, r, dt) {
    const Z = this.size(r); r.age += dt; r.t -= dt; const per = this.period(r); for (const q of r.q) { if (id === 'tiempo' && Math.floor((q.b + dt) / 12) !== Math.floor(q.b / 12)) { const n = this.pool(r).c; do { q.c = (q.c + 1) % n; } while (r.off.c.includes(q.c) && r.off.c.length < n); this.say('turn', { r: id, q }); } q.b += dt; } if (id === 'frio') for (const l of r.sh) for (const q of l) if (q) q.b += dt;
    let guard = 0, own = 0; if (this.hold.length) for (const q of r.q) if (this.hold.includes(q.i)) own++; while (r.t <= 0 && guard++ < 60) {
      if (r.q.length - own >= Z.hold) { let i = -1; if (r.up.bin && r.tags.some(Boolean)) i = r.q.findIndex(q => !this.hold.includes(q.i) && !this.useful(id, r, q)); if (i < 0) { r.t = 0; break; } this.shred(id, r, i, false); }
      const q = this.make(id, r); r.q.push(q); r.t += per; this.say('in', { r: id, q });
    }
    if (Z.arms && r.q.length) { const T = this.armTime(r); for (let a = 0; a < Z.arms; a++) { r.at[a] = (r.at[a] || 0) - dt; let g = 0; while (r.at[a] <= 0 && g++ < 12) { const p = this.plan(id, r); if (!p) { r.at[a] = 0.12; break; } const q = r.q[p.i]; r.at[a] += T; this.place(id, p.i, p.s, p.x, a); if (!q) break; } } }
    if ((r.accT = (r.accT || 0) + dt) >= 5) { const v = r.acc / r.accT, k = Math.min(0.5, Math.max(r.accT / 180, r.accT / Math.max(5, r.age))); r.rate += (v - r.rate) * k; r.acc = 0; r.accT = 0; }
  }
  // The best thing an arm can do now: the shelf nearest to being full, and among those the hardest to please.
  plan(id, r) {
    const P = this.pool(r); let best = null, bv = -1; for (let s = 0; s < r.sh.length; s++) { const t = r.tags[s]; if (!t) continue; const l = r.sh[s]; let n = 0; for (const q of l) if (q) n++; const base = n * 10 + M.tagSize(t) * 4; if (base + 9 <= bv) continue;
      for (let i = 0; i < r.q.length; i++) { if (this.hold.includes(r.q[i].i)) continue; const v = base + r.q[i].f * 3 + (id === 'frio' ? 3 - i * 0.3 : 1 - i * 0.05); if (v <= bv) continue; for (let x = 0; x < l.length; x++) if (M.fits(l, t, x, r.q[i], P, id)) { bv = v; best = { i, s, x }; break; } } } return best;
  }
  // From the belt to a shelf. arm: which one did it, or -1 for a hand.
  place(id, i, s, x, arm = -1) {
    const r = this.S.rooms[id], q = r?.q[i], l = r?.sh[s]; if (!q || !l || x < 0 || x >= l.length || l[x]) return false; r.q.splice(i, 1); l[x] = q; if (arm < 0) r.hand[s]++; else this.S.run.robot++; this.say('put', { r: id, s, x, q, arm }); if (q.f === 3) this.S.st.prism = (this.S.st.prism || 0) + 1; const key = id + q.k, had = this.S.cat[key] || 0; if (!(had & 1 << q.f)) { this.S.cat[key] = had | 1 << q.f; this.mods(); this.say('new', { r: id, q }); }
    if (l.every(Boolean)) this.ship(id, s); return true;
  }
  // Moving something that is already on a shelf: to a gap, or changing places.
  move(id, s, x, s2, x2) { const r = this.S.rooms[id], a = r?.sh[s], b = r?.sh[s2]; if (!a?.[x] || !b || x2 < 0 || x2 >= b.length || (s === s2 && x === x2)) return false; [a[x], b[x2]] = [b[x2], a[x]]; if (s !== s2 && !a[x]) { r.hand[s] = Math.max(0, r.hand[s] - 1); r.hand[s2]++; } const w = this.walk ||= {}; if (w.i === b[x2].i) { if (++w.n >= 20) this.feat('curioso'); } else Object.assign(w, { i: b[x2].i, n: 1 }); this.say('move', { r: id, s, x, s2, x2, q: b[x2] }); if (b.every(Boolean)) this.ship(id, s2); if (s !== s2 && a.every(Boolean)) this.ship(id, s); return true; }
  // How many things fit in the hands, and how fast one walks.
  bag() { return 5 + (this.S.tech.bolsa || 0); }
  pace() { return 1.08 ** (this.S.tech.patines || 0); }
  back(id, s, x) { const r = this.S.rooms[id], q = r?.sh[s]?.[x]; if (!q || r.q.length >= this.size(r).hold + this.bag()) return false; r.sh[s][x] = null; r.hand[s] = Math.max(0, r.hand[s] - 1); r.q.push(q); this.say('back', { r: id, s, x, q }); return true; }
  toss(id, i) { const r = this.S.rooms[id]; if (!r?.q[i]) return false; this.shred(id, r, i, true); return true; }
  tossAt(id, s, x) { const r = this.S.rooms[id], q = r?.sh[s]?.[x]; if (!q) return false; r.sh[s][x] = null; r.hand[s] = Math.max(0, r.hand[s] - 1); this.binned(q, true); const v = this.value(id, q) * 0.12; this.earn(v, r, false); this.say('bin', { r: id, q, v, hand: true, s, x }); return true; }
  look(id, l) { const r = this.S.rooms[id], res = M.judge(l, id, this.m.plv, { gray: this.m.gray, fresh: this.m.fresh, eco: r.eco, ecoMax: this.m.eco }); if (id === 'tiempo') { const sign = res.sign; if (sign !== r.sign) { res.hits = res.hits.filter(h => h.id !== 'esp'); res.mult = res.hits.reduce((a, h) => a * h.x, 1); } } if (this.m.noColor > 1 && res.hits.some(h => ['k', 'n'].includes(M.PATTERNS[h.id]?.axis))) res.mult *= this.m.noColor; return res; }
  ship(id, s) {
    const S = this.S, r = S.rooms[id], l = r.sh[s], W = l.length, res = this.look(id, l), hand = r.hand[s] >= Math.ceil(W * 0.6), sum = l.reduce((a, q) => a + this.value(id, q), 0); let v = sum * res.mult * (W / 5) ** 1.6 * (W > 5 ? this.m.long : 1);
    if (id === 'tiempo') { if (res.sign && res.sign === r.sign) r.eco = Math.min(99, r.eco + 1); else { r.eco = res.sign ? 1 : 0; r.sign = res.sign; } }
    this.odd(id, l, res, hand);
    if (hand) { const good = res.mult > 1; if (good) { this.racha = Math.min(this.m.racha, this.racha + 1); this.rachaT = 40; if (++S.run.good >= 60) this.feat('racha50'); if (this.racha > (S.st.racha || 0)) S.st.racha = this.racha; } v *= this.m.hand * (1 + 0.1 * this.racha); S.st.hand++; }
    r.sh[s] = Array(W).fill(null); r.hand[s] = 0; S.st.ship++; for (const h of res.hits) if (h.id !== 'bad') S.pat[h.id] = (S.pat[h.id] || 0) + 1; if (v > (S.st.best || 0)) S.st.best = v; this.earn(v, r, !hand); this.say('ship', { r: id, s, items: l, hits: res.hits, mult: res.mult, v, hand, racha: hand ? this.racha : 0 });
    for (const o of S.orders) if (o.got < o.n && o.r === id && res.hits.some(h => h.id === o.p)) { o.got++; this.say('order', { o }); }
    // A sealed crate turns up now and then; the longer without one, the sooner.
    S.luck += (hand ? 3 : 1) * this.m.crate; if (chance(S) < S.luck / 26000 || S.luck > 420) { S.luck = 0; const z = chance(S); this.crate(z < 0.7 ? 0 : z < 0.95 ? 1 : z < 0.995 ? 2 : 3); }
  }
  // Everything strange that a full shelf can be.
  odd(id, l, res, hand) {
    const R = this.S.run, W = l.length, has = p => res.hits.some(h => h.id === p), none = !res.hits.some(h => h.id !== 'bad'), bad = res.hits.find(h => h.id === 'bad'); R.ship++; if (!none) R.combo++; if (R.ship >= 100 && !R.bin) this.feat('sintirar'); if (l.every(q => q.f === 2)) this.feat('dorada'); if (l.every(q => q.f === 3)) this.feat('prisma'); if (id === 'frio' && l.every(q => q.b > 300)) this.feat('caducado'); if (id === 'terrario' && M.eaten(l) >= 4) this.feat('banquete'); if (!hand) return;
    if (id === 'reactor' && bad && ++R.hot >= 25) this.feat('fusion'); R.badRow = none ? R.badRow + 1 : 0; if (R.badRow >= 10) this.feat('mal10'); if (R.badRow >= 40) this.feat('mal40'); for (const [n, f] of [[100, 'x100'], [1000, 'x1000'], [1e4, 'x10000']]) if (res.mult >= n) this.feat(f); if (l.reduce((a, q) => a + q.n, 0) === 13) this.feat('treces');
    if (has('mono') && has('fam') && has('twin')) { this.feat('clones'); if (W >= 8) this.feat('clones8'); } if (has('rain') && W >= 8) this.feat('arco8'); R.obra = has('obra') ? R.obra + 1 : 0; if (R.obra >= 5) this.feat('obras5'); const tone = has('mono') ? l[0].c : -1; R.toneRow = tone < 0 ? 0 : tone === R.tone ? R.toneRow + 1 : 1; R.tone = tone; if (R.toneRow >= 15) this.feat('manias'); const T = this.quick ||= []; if (none) T.length = 0; else { T.push(this.S.played); if (T.length > 10) T.shift(); if (T.length >= 5 && T.at(-1) - T.at(-5) <= 60) this.feat('cinco'); if (T.length >= 10 && T.at(-1) - T[0] <= 90) this.feat('diez'); }
  }
  // What a room says when it is opened with money.
  opened(id) { const R = this.S.run, f = M.FEATS.find(q => q.room === id); if (f && R.t <= f.mins * 60) this.feat(f.id); if (!R.buys) { if (id === 'biblioteca') this.feat('pelo1'); if (id === 'frio') this.feat('pelo2'); if (id === 'terrario') this.feat('pelo3'); } if (id === 'terrario' && !R.robot) this.feat('sinbrazos'); if (id === 'terrario' && !R.orders) this.feat('sinpedidos'); if (id === 'frio' && !R.val) this.feat('sintarifa'); if (!R.combo && R.ship) { if (id === 'biblioteca') this.feat('malsala'); if (id === 'frio') this.feat('malsala2'); } }
  crate(n) { this.S.box[n]++; this.say('crate', { n }); }

  // ---------------- Once a second ----------------
  second() {
    const S = this.S; if (!S.ship && (S.shipT -= 1) <= 0) { if (!this.offer) { const l = [...SHIPS], a = []; while (a.length < 3) a.push(l.splice(Math.floor(chance(S) * l.length), 1)[0].id); this.offer = { l: a, left: 75 }; this.say('offer', {}); if (S.perk.jefa) this.berth(a[Math.floor(chance(S) * 3)]); } else if ((this.offer.left -= 1) <= 0) { this.offer = null; S.shipT = 300 * this.m.shipT; this.say('offerOut', {}); } }
    if (S.orders.length < this.m.orders && (S.orderT -= 1) <= 0) { this.newOrder(); S.orderT = 45; } if (S.perk.compra && this.S.auto.val) this.autoBuy();
    { let near = 0, empty = S.st.ship >= 50; for (const r of Object.values(S.rooms)) { let n = 0; for (const l of r.sh) { let k = 0; for (const q of l) if (q) k++; if (k === l.length - 1) n++; if (k) empty = false; } if (r.q.length) { empty = false; if (r.q[0].b >= 3600) this.feat('paciencia'); } near = Math.max(near, n); } if (near >= 4) this.feat('casi'); if (empty) this.feat('escoba'); }
    let news = false; for (const m of M.MEDALS) if (!S.med.includes(m.id) && m.get(S) >= m.goal) { S.med.push(m.id); news = true; this.say('medal', { m }); } if (news) this.mods();
  }
  berth(id) { if (!this.offer?.l.includes(id)) return false; const S = this.S; this.offer = null; S.ship = { id, left: this.m.shipL, v: Math.floor(chance(S) * 8) }; S.shipT = 420 * this.m.shipT; S.st.ships = (S.st.ships || 0) + 1; this.say('ship1', { id }); return true; }
  autoBuy() { const S = this.S; for (const id in S.rooms) { for (let i = 0; i < 25; i++) { const c = this.cost(id, 'val'); if (c > S.cr * 0.1 || !this.buy(id, 'val', true)) break; } if (S.perk.compra > 1 && S.auto.all) for (const k in UPS) if (k !== 'val' && k !== 'pool' && k !== 'wide' && this.cost(id, k) < S.cr * 0.2) this.buy(id, k, true); } }

  // ---------------- Orders ----------------
  fillOrders() { while (this.S.orders.length < this.m.orders) this.newOrder(); }
  newOrder() {
    const S = this.S, open = ROOMS.filter(r => S.rooms[r.id]), r = open[Math.max(0, open.length - 1 - Math.floor(chance(S) ** 1.6 * open.length))], R = S.rooms[r.id], P = this.pool(R), { W } = this.size(R), hard = { mono: 1, fam: 1.2, asc: 1.1, half: 1.6, chess: 3, sort: 1.8, mirror: 3.2, run: 2.6, twin: 2.8, rain: 3.4, obra: 9, esp: 2.4 };
    const can = Object.keys(hard).filter(p => !(p === 'rain' && P.c < W) && !(p === 'sort' && P.k < W) && !(p === 'run' && P.n < W) && !(p === 'esp' && !r.esp) && !(p === 'obra' && !(S.pat.obra > 0) && S.st.orders < 8) && !(this.m.gray && ['mono', 'half', 'chess', 'rain'].includes(p)) && !S.orders.some(o => o.r === r.id && o.p === p)), p = can[Math.floor(chance(S) * can.length)] || 'mono', n = Math.max(1, Math.round((2 + chance(S) * 4) / Math.sqrt(hard[p]) * Math.min(4, 1 + S.st.orders / 60)));
    const w = hard[p] * n * (1 + ROOMS.indexOf(r) * 0.35), z = chance(S), free = M.CLIENTS.map((c, i) => i).filter(i => !S.orders.some(o => o.who === i)); S.orders.push({ who: free[Math.floor(chance(S) * free.length)] ?? 0, r: r.id, p, n, got: 0, pl: Math.max(1, Math.round(w * 0.55)), mins: Math.round((1.5 + w * 0.35) * 10) / 10, box: z < 0.12 ? 1 : z < 0.3 ? 0 : -1 });
  }
  // What a prize that is measured in minutes is worth here and now.
  minutes(n) { const S = this.S; return Math.max(60 * M.valX(S.rooms.muelle.up.val) * this.m.all, this.rate() * 60, (S.st.best || 0) * 0.02) * n; }
  rate() { let v = 0; for (const id in this.S.rooms) v += this.S.rooms[id].rate; return v; }
  plans(n) { this.S.pl += n; }
  deliver(i) { const S = this.S, o = S.orders[i]; if (!o || o.got < o.n) return false; const cr = this.minutes(o.mins), pl = Math.max(1, Math.round(o.pl * this.m.tip)); this.earn(cr); this.plans(pl); if (o.box >= 0) this.crate(o.box); S.st.orders++; S.run.orders++; S.orders.splice(i, 1); S.orderT = Math.min(S.orderT || 20, 20); this.say('paid', { o, cr, pl }); return true; }
  refuse(i) { const S = this.S; if (!S.orders[i]) return false; S.orders.splice(i, 1); S.orderT = 60; return true; }

  // ---------------- Buying ----------------
  cost(id, k, n = 1) { const r = this.S.rooms[id]; if (!r || r.up[k] >= UPS[k].max) return Infinity; let v = 0; for (let i = 0; i < n; i++) v += M.upCost(k, id, r.up[k] + i, this.m); return v; }
  // How many levels of the rate the money is enough for.
  most(id) { let n = 0, v = 0; const r = this.S.rooms[id]; while (n < 500) { const c = M.upCost('val', id, r.up.val + n, this.m); if (v + c > this.S.cr) break; v += c; n++; } return Math.max(1, n); }
  why(id, k) { const r = this.S.rooms[id]; if (this.S.law === 'chica' && k === 'rows') return 'El techo no da para más.'; if (this.S.law === 'manos' && ['arms', 'quick', 'brain'].includes(k)) return 'Los robots están en huelga.'; if (['quick', 'brain'].includes(k) && !r.up.arms) return 'Antes necesitas un robot.'; if (this.S.law === 'caos' && k === 'pool') return 'Ya llega todo.'; return ''; }
  buy(id, k, quiet) { const S = this.S, r = S.rooms[id]; if (!r || this.why(id, k)) return false; const c = this.cost(id, k); if (!(c <= S.cr)) return false; S.cr -= c; r.up[k]++; S.run.buys++; if (k === 'val') S.run.val++; this.shape(r); if (!quiet) this.say('buy', { r: id, what: k }); return true; }
  roomCost(id) { return M.roomOf(id).cost * this.m.rooms * this.m.cheap; }
  nextRoom() { const i = ROOMS.findIndex(r => !this.S.rooms[r.id]); return i < 0 || (this.S.law === 'corta' && i >= 3) ? null : ROOMS[i]; }
  open(id, free) { const S = this.S, n = this.nextRoom(); if (!n || n.id !== id) return false; if (!free) { const c = this.roomCost(id); if (!(c <= S.cr)) return false; S.cr -= c; this.opened(id); } S.rooms[id] = M.newRoom(S.law === 'manos' ? 0 : S.perk.equipo || 0); this.shape(S.rooms[id]); if (S.perk.plantilla && S.kept[id]) S.rooms[id].tags = S.rooms[id].tags.map((_, s) => S.kept[id][s] || null); this.say('open', { r: id }); return true; }
  study(id) { const t = M.TECH.find(q => q.id === id), l = this.lv('tech', id), c = t && M.techCost(t, l); if (!t || l >= t.max || c > this.S.pl) return false; this.S.pl -= c; this.S.plUsed += c; this.S.tech[id] = l + 1; this.mods(); this.say('study', { id }); return true; }
  drill(id) { const l = this.S.plv[id] || 0, c = M.patCost(l); if (!M.PATTERNS[id] || c > this.S.pl) return false; this.S.pl -= c; this.S.plUsed += c; this.S.plv[id] = l + 1; this.mods(); this.say('study', { id }); return true; }
  perk(id) { const t = M.PERKS.find(q => q.id === id), l = this.lv('perk', id), c = t && M.perkCost(t, l); if (!t || l >= t.max || c > this.S.seals) return false; this.S.seals -= c; this.S.perk[id] = l + 1; this.mods(); this.say('study', { id }); return true; }
  star(id) { const t = M.STARS.find(q => q.id === id), l = this.lv('star', id), c = t && M.starCost(t, l); if (!t || l >= t.max || c > this.S.stars) return false; this.S.stars -= c; this.S.star[id] = l + 1; this.mods(); this.say('study', { id }); return true; }
  tag(id, s, t) { const r = this.S.rooms[id]; if (!r?.sh[s]) return 'Esa balda no existe.'; if (!t || !M.tagSize(t)) { r.tags[s] = null; return ''; } const { W, axes } = this.size(r); if (M.tagSize(t) > axes) return `Con esta Lógica, ${axes === 1 ? 'una condición' : `${axes} condiciones`} por etiqueta.`; const why = M.tagProblem(t, W, this.pool(r), id); if (why) return why; r.tags[s] = { c: t.c, k: t.k, n: t.n, e: t.e ? 1 : 0 }; this.S.kept[id] = r.tags.map(q => q && { ...q }); return ''; }
  veto(id, what, v) { const r = this.S.rooms[id], l = r?.off[what]; if (!l) return false; const i = l.indexOf(v); if (i >= 0) { l.splice(i, 1); return true; } if (l.length >= this.m.veto || this.pool(r)[what] - l.length <= 2) return false; l.push(v); return true; }

  // ---------------- Crates and relics ----------------
  unpack(n) {
    const S = this.S, C = M.CRATES[n]; if (!C || !(S.box[n] > 0)) return null; S.box[n]--; S.st.crates++; const out = { n, cr: this.minutes(C.mins * (0.7 + chance(S) * 0.6)), pl: Math.max(1, Math.round(C.plans * (0.6 + chance(S) * 0.8) * this.m.tip)), relic: null, dup: false };
    if (chance(S) < C.relic * this.m.relic || (S.st.crates >= 3 && !Object.keys(S.rel).length)) { const miss = M.RELICS.filter(r => !S.rel[r.id]), near = miss.length && chance(S) < 0.35 + n * 0.12 ? miss : M.RELICS, r = near[Math.floor(chance(S) * near.length)]; out.relic = r.id; const had = S.rel[r.id] || 0; if (had >= 5) { out.dup = true; out.pl += 15 * (n + 1); } else S.rel[r.id] = had + 1; out.level = S.rel[r.id]; const s = r.set; if (!had && M.SETS[s].items.every((_, j) => S.rel[s * 6 + j])) this.say('set', { set: s }); }
    this.earn(out.cr); this.plans(out.pl); this.mods(); this.say('unpack', out); return out;
  }

  // ---------------- Other jobs: an abandoned store, the order of the day, and what comes with the date ----------------
  rescued(moves, par, rows, secs) { const S = this.S, n = S.resc.n, stars = moves <= par ? 3 : moves <= par * 1.5 ? 2 : 1, cr = this.minutes(3 + rows + stars * 2), pl = Math.max(1, Math.round((2 + Math.sqrt(n) * 1.4) * (0.7 + stars * 0.3) * this.m.tip)); S.resc.n++; S.resc.stars += stars; if (moves <= par) this.feat('rescatefino'); if (rows >= 4 && secs <= 45) this.feat('rescateya'); this.earn(cr); this.plans(pl); const box = (n + 1) % 10 === 0 ? 3 : (n + 1) % 5 === 0 ? 2 : stars === 3 ? 1 : 0; this.crate(box); return { n, stars, cr, pl, box }; }
  daily(day, score) { const S = this.S; if (S.day.d !== day) S.day = { d: day, best: 0, tries: 0, paid: S.day.paid }; S.day.tries++; S.day.best = Math.max(S.day.best, score); if (score >= 1500) this.feat('diaria'); if (S.day.paid === day) return null; S.day.paid = day; S.st.daily = (S.st.daily || 0) + 1; const box = score >= 1500 ? 3 : score >= 600 ? 2 : 1, pl = Math.round((10 + Math.sqrt(score)) * this.m.tip); this.crate(box); this.plans(pl); return { box, pl }; }
  gift(day) { const S = this.S; if (S.gift === day) return false; S.gift = day; this.crate(1); return true; }

  // ---------------- The foreman ----------------
  goal() { const q = M.STEPS[this.S.step]; return q ? { ...q, now: Math.min(q.goal, q.get(this.S)), i: this.S.step } : null; }
  collect() { const g = this.goal(); if (!g || g.now < g.goal) return false; const S = this.S; S.step++; if (g.cr) this.earn(g.cr * this.m.all); if (g.pl) this.plans(g.pl); if (g.box !== undefined) this.crate(g.box); this.say('step', { g }); return true; }

  // ---------------- Moving, and raising the category ----------------
  sealsNow() { const S = this.S; return S.tot < 2e8 ? 0 : Math.floor(((S.tot / 2e8) ** M.SEAL_POW * 4) * this.m.seals); }
  // law: '' an ordinary station, or an odd one.
  settle(law = '') {
    const n = this.sealsNow(), S = this.S; if (n < 1 && !S.law) return false; const won = this.lawDone(); if (S.run.t <= 900) this.feat('expres'); if (won) S.laws[S.law] = (S.laws[S.law] || 0) + 1; S.seals += n; S.sealsAll += n; S.st.moves = (S.st.moves || 0) + 1; this.fresh(M.LAWS.some(l => l.id === law) && (S.laws[law] || 0) < M.LAW_TIERS ? law : ''); this.say('moved', { n, won }); return true;
  }
  lawDone() { const S = this.S, l = M.LAWS.find(q => q.id === S.law); return Boolean(l) && (S.laws[l.id] || 0) < M.LAW_TIERS && S.tot >= M.lawGoal(l, S.laws[l.id] || 0); }
  fresh(law) {
    const S = this.S; S.run = M.newRun(); this.quick = []; S.law = law; S.cr = 0; S.tot = 0; S.st.best = 0; S.rooms = { muelle: M.newRoom(law === 'manos' ? 0 : S.perk.equipo || 0) }; S.orders = []; S.orderT = 0; S.ship = null; S.shipT = 200; this.offer = null; this.racha = 0; this.mods(); this.shape(S.rooms.muelle); if (S.perk.plantilla && S.kept.muelle) S.rooms.muelle.tags = S.rooms.muelle.tags.map((_, s) => S.kept.muelle[s] || null);
    for (let i = 0; i < (S.star.lanzadera || 0); i++) { const r = this.nextRoom(); if (r) this.open(r.id, true); } if (S.perk.fondo) S.cr = 200 * 25 ** S.perk.fondo; this.fillOrders();
  }
  // Each category asks for more seals than the one before.
  starsAt() { return 400 * 2.6 ** Math.min(200, this.S.st.rises || 0); }
  starsNow() { const S = this.S, k = S.sealsAll / this.starsAt(); return k < 1 ? 0 : 3 + (S.st.rises || 0) + Math.floor((k ** 0.4 - 1) * 4); }
  rise() { const n = this.starsNow(), S = this.S; if (n < 1) return false; S.stars += n; S.starsAll += n; S.st.rises = (S.st.rises || 0) + 1; S.pl = Math.floor(S.plUsed * 0.15 * (S.star.archivo || 0)); S.plUsed = 0; S.plv = {}; S.tech = {}; S.seals = S.sealsAll = 0; S.perk = {}; this.fresh(''); this.say('risen', { n }); return true; }

  // ---------------- Closed for a while ----------------
  // Short: it is really played. Long: what the arms earn, for as many hours as somebody stays on the night shift.
  away(secs) {
    const S = this.S; if (!(secs > 5)) return null; if (secs >= 28800) this.feat('siesta'); const cr0 = S.all, n0 = S.st.ship; if (secs <= 240) { for (let t = 0; t < secs; t += 0.2) this.step(0.2); this.ev = []; return { secs, used: secs, cr: S.all - cr0, n: S.st.ship - n0 }; }
    const used = Math.min(secs, this.m.night), v = this.rate() * used * this.m.rest; this.earn(v); S.run.t += secs; S.shipT = Math.min(S.shipT, 20); S.orderT = 0; this.fillOrders(); return { secs, used, cr: v, n: 0, cap: secs > this.m.night };
  }
}
