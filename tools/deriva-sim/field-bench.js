// DERIVA: how much room a REAL player has left, measured on the real engine (Temporal/deriva-dev/play.html?save=NAME).
// The save is played as its owner would start the wave: everything repaired and the fallen robots back (their own money pays; the
// hoard they keep is not spent unless `spend`). Life ×K and damage ×D until they lose: that K is their real margin.
// `boss: k` scales only the life of the milestone boss (to find how tough it can be).
//   const F = await import('/Proyectos/CesarHomeLab/tools/deriva-sim/field-bench.js'); F.queue([{ wave: 284, K: 2, D: 2 }, …]); then read window.__field
// Why: until December 2026 hard waves were calibrated with old, unrepaired saves and came out far too easy (El Peregrino: 22-26 s).
const pause = () => new Promise(r => setTimeout(r, 0));
// play: somebody is at the controls. Goes to break the monoliths, otherwise stays where the fight is (a few tiles back), throws every ability
// the moment it is back at the biggest crowd, raises the shield when hurt, rolls out of the huntress's line. Not a genius: an attentive player.
export function playAs(g, M, dt) {
  const p = g.player; g.touch = true; if (p.dead || g.phase !== 'wave') return; const st = g._bot ||= { t: 0, move: g.moveDir }; const V = p.pos.constructor; st.t -= dt;
  for (const id of Object.keys(M.ABILITIES)) if (g.abilityReady(id) && !(g.cool[id] > 0) && (id !== 'barrier' || p.hp < g.playerMax() * 0.7) && (id !== 'timestop' || g.enemies.filter(e => e.state === 'inside').length > 25) && (id !== 'mecha' || g.enemies.length > 25)) g.useAbility(id);
  if (st.t <= 0) { st.t = 0.4; const mono = (g.mono?.list || []).find(m => m.beat < 1e9 && m.mesh); if (mono && Number.isFinite(mono.x)) st.to = { x: mono.x, z: mono.z, d: 1.8 }; else { let b = g.spRun?.boss && g.enemies.includes(g.spRun.boss) && !g.spRun.boss.under ? g.spRun.boss : null; if (!b) { let bd = 1e9; for (const e of g.enemies) if (e.state === 'inside') { const d = Math.hypot(e.pos.x, e.pos.z); if (d < bd) { bd = d; b = e; } } } st.to = b ? { x: b.pos.x, z: b.pos.z, d: 5 } : null; } }
  let dir = new V(0, 0, 0); if (st.to) { const d = Math.hypot(st.to.x - p.pos.x, st.to.z - p.pos.z); if (d > st.to.d) { const s = g.robotGoalStep({ pos: p.pos }, st.to); dir = new V(s.x - p.pos.x, 0, s.z - p.pos.z); } else if (d < st.to.d - 2) dir = new V(p.pos.x - st.to.x, 0, p.pos.z - st.to.z); if (dir.lengthSq() > 0.001) dir.normalize(); }
  g.moveDir = () => dir; if (g.spRun?.boss?.dash && p.dashCool <= 0) { p.dashT = 0.3; p.dashCool = 1.8; }
}
export async function one(g, M, orig, { wave, K = 1, D = 1, up = 0, res = 0, play = false, gear = 0, mercs = null, more = {}, spend = false, boss = null, bossD = null, foe = null, maxSecs = 420, dt = 0.05, stand = null, tro = null, seals = null, pact = null, alert = null, drip = null, clean = false } = {}) {
  const s = JSON.parse(JSON.stringify(orig)); s.wave = wave - 1; s.best = Math.max(s.best || 0, wave - 1); s.lost = false; delete s.tries; delete s.mission;
  for (const x of s.structures) x.hp = 1; for (const h of Object.values(s.hatches || {})) h.hp = 1; for (const k of Object.keys(s.machines || {})) s.machines[k] = 1; s.core = 1;
  // tro: 'boss:power' list; seals: { pact: level }; pact: id (the powers they would have chosen).
  if (tro) { s.trophies = {}; for (const id of tro) { const [b, k] = id.split(':'); (s.trophies[b] ||= []).push(k); } } if (seals) s.seals = seals; if (pact) s.pact = { id: pact, at: wave - 1, goal: Math.ceil((wave + 1) / 50) * 50 }; if (up) { for (const x of [...s.structures, ...s.robots, ...Object.values(s.hatches || {})]) x.lvl = (x.lvl || 1) + up; s.reactor += up; s.research.ingenieria = 200; s.modules.taller = 200; } if (res) for (const id of Object.keys(s.research)) if (M.RESEARCH[id]?.max > 5 && id !== 'ingenieria') s.research[id] += res; // res: every leveled research line that much higher; up: everything that many levels higher, to try waves the save is far from
  if (gear) s.gear = Object.fromEntries(Object.keys(M.GEAR).map((k, i) => [k, { l: gear, f: Object.keys(M.GEAR[k].forks)[i % 2] }])); if (mercs) s.mercs = Object.fromEntries(mercs.map(m => [m, { l: 5, s: 1 }])); Object.assign(s.research, more); // what they will have by then
  s.powV = 1; if (alert != null) s.alert = alert; if (drip != null) s.drip = drip; // drip 0: everything new already open; clean: the player breaks every monolith 8 s after it lands g.chooseTrophy = () => false; g.chooseDeal = () => false; g.choosing = false;
  g.timers = []; g.mission = null; g.save = M.normaliseSave(s); g.abortWave(); g.applySave(); g.phase = 'build'; g.paused = false; g.overlay(''); g.newsQ = [];
  const cash = g.save.scrap; g.rebuyFallen(true);
  if (spend) for (let i = 0; i < 400; i++) { const u = g.structures.filter(x => x.type !== 'wall' && x.lvl < g.maxLvl()).sort((a, b) => a.lvl - b.lvl)[0]; if (!u) break; const c = M.upgradeCost(u.type, u.lvl); if (g.save.scrap < c) break; g.save.scrap -= c; u.lvl++; const st = M.structureStats(u.type, u.lvl, g.save.research, g.save); u.maxHp = u.hp = st.hp; }
  if (stand) g.player.pos.set(stand[0], 0, stand[1]);
  const sp = Object.getPrototypeOf(g).spawn, kill = Object.getPrototypeOf(g).killEnemy; let peak = 0, minCore = 1, bossAt = null, bossEnd = null, coreTouch = null;
  g.spawn = function (it, at) { const e = sp.call(this, it, at); if (e && !e.def.frigate) { e.hp *= K; e.maxHp *= K; e.dmg *= D; } return e; };
  const before = { st: g.structures.filter(x => !x.dead).length, rb: g.robots.length };
  g.startWave(); if (g.phase !== 'wave') return { wave, error: g.phase };
  // `foe`: put that milestone on this wave (so a player's defence of today meets it at their own level).
  if (foe) { const base = window.__base || '/Proyectos/CesarHomeLab', SP = await import(base + '/control/deriva/setpieces.js'), GR = await import(base + '/control/deriva/grand.js'), def = M.SETPIECES.find(x => x.id === foe), o = { ...def, n: wave, tier: 1, life: def.life * M.SP_K, press: def.press * M.SP_K } /* on an ordinary wave the horde is whole: no MILESTONE_HORDE here */; g.timers = []; g.hz.clear(); g.spRun = new (o.eater ? GR.EaterRun : SP.SetPieceRun)(g, o); }
  let t = 0, i = 0, scaled = false, near = 99;
  while (g.phase === 'wave' && t < maxSecs) {
    g.update(dt); for (const x of g.timers) { x.t -= dt; } for (const x of [...g.timers]) if (x.t <= 0) { x.done = true; try { x.fn(); } catch (e) { console.error(e); } } g.timers = g.timers.filter(x => !x.done);
    if (clean) for (const m of [...(g.mono?.list || [])]) if (m.beats > 0 || m.beat < 8) g.mono.hit(m, 99);
    if (play) playAs(g, M, dt);
    t += dt; peak = Math.max(peak, g.enemies.length); minCore = Math.min(minCore, g.coreHp / (g.coreMax || 1));
    const b = g.spRun?.boss; if (b && g.enemies.includes(b)) { if (bossD && !b.dScaled) { b.dScaled = true; b.dmg *= bossD; } if (!scaled && (b.solo || boss)) { scaled = true; b.hp = b.maxHp = g.spRun.life = g.spRun.life * (boss ?? K); } bossAt ??= t; const d = Math.hypot(b.pos.x, b.pos.z); near = Math.min(near, d); if (d < 3.6) coreTouch ??= t; } else if (bossAt && !bossEnd) bossEnd = t;
    if (++i % 60 === 0) await pause();
  }
  const r = { wave, up, res, play, deaths: g.bb?.deaths, youDmg: g.bb ? +((g.bb.dmg.player || 0) / Math.max(1, Object.values(g.bb.dmg).reduce((a, b) => a + b, 0))).toFixed(2) : undefined, peak, alert: M.alertLevel(g.save), K, D, spend, tro: tro?.length || 0, pact, boss, bossD, foe, bites: g.spRun?.bites, eaten: g.eaten?.size, result: g.phase === 'wave' ? 'SIN TERMINAR' : g.phase === 'failed' || g.phase === 'gameover' ? 'PIERDE' : 'GANA', secs: Math.round(t), minCore: +Math.max(0, minCore).toFixed(2), lost: before.st - g.structures.filter(x => !x.dead).length, robots: before.rb - g.robots.length };
  if (bossAt) Object.assign(r, { bossSecs: Math.round((bossEnd || t) - bossAt), nearest: +near.toFixed(1), touch: coreTouch && Math.round(coreTouch - bossAt), bossHp: bossEnd ? 0 : +((g.spRun?.boss?.hp || 0) / (g.spRun?.life || 1)).toFixed(2) });
  if (g.phase === 'wave') r.left = { alive: g.enemies.length, spawned: `${g.spawnIdx}/${g.schedule.length}`, timers: g.timers.length, who: g.enemies.slice(0, 5).map(e => [e.type, e.state, +e.pos.x.toFixed(1), +e.pos.z.toFixed(1), +(e.hp / e.maxHp).toFixed(2), e.hatch ? `${e.hatch.def.id} ${(e.hatch.hp / e.hatch.maxHp).toFixed(2)} asedio ${Math.round(e.hatch.siege || 0)}` : '', e.target?.kind || '']) };
  delete g.spawn; return r;
}
export function queue(jobs, name = 'field') {
  const out = window.__field ||= []; window.__fieldBusy = true;
  (async () => {
    const M = await import((window.__base || '/Proyectos/CesarHomeLab') + '/control/deriva-model.js'), g = window.game, save = new URLSearchParams(location.search).get('save');
    const orig = window.__orig ||= await (await fetch(`/Temporal/deriva-dev/players/${save}.json`, { cache: 'reload' })).json();
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; g.persist = () => {};
    for (const j of jobs) { try { out.push(await one(g, M, orig, j)); } catch (e) { out.push({ ...j, error: String(e.stack || e).slice(0, 400) }); } }
    window.requestAnimationFrame = raf; window.__fieldBusy = false;
  })();
}
