// DERIVA: replay a REAL player's next wave on the real engine (local harness Temporal/deriva-dev/play.html?save=NAME&base=main|rama).
// Used to check that a change does not wreck anyone's game: play the same save with the published version (base=main) and
// with the new one, and compare. The player stands still (the marine shoots on its own); nothing is bought or repaired.
export async function replay(g, M, { maxSecs = 200, dt = 0.05 } = {}) {
  const flush = () => { for (const t of [...g.timers]) if (t.t <= 0) { t.done = true; try { t.fn(); } catch {} } g.timers = g.timers.filter(t => !t.done); };
  for (let i = 0; i < 200 && !g.save; i++) await new Promise(r => setTimeout(r, 50));
  if (g.phase === 'title') g.enterGame();
  if (g.phase !== 'build') { g.phase = 'build'; g.overlay?.(''); }
  const s = g.save, n = s.wave + 1, start = { structures: g.structures.filter(x => !x.dead).length, robots: g.robots.length, hatches: [...g.hatches.values()].filter(h => !h.broken).length };
  s.lost = false; s.tries = null;
  let killed = 0, minCore = 1; const kill = g.killEnemy.bind(g); g.killEnemy = (e, src) => { if (g.enemies.includes(e)) killed += e.maxHp; return kill(e, src); };
  g.startWave(); if (g.phase !== 'wave') return { error: 'no empezó la oleada', phase: g.phase };
  const life = g.schedule.reduce((t, e) => t + (M.ENEMIES[e.type]?.hp || 0), 0);
  let t = 0;
  while (g.phase === 'wave' && t < maxSecs) { g.update(dt); for (const x of g.timers) x.t -= dt; flush(); t += dt; minCore = Math.min(minCore, g.coreHp / (g.coreMax || 1)); }
  g.killEnemy = kill;
  return { wave: n, secs: Math.round(t), result: g.phase === 'wave' ? 'sin terminar' : g.phase === 'failed' || g.phase === 'gameover' ? 'PIERDE' : 'GANA', minCore: +Math.max(0, minCore).toFixed(2),
    structuresLost: start.structures - g.structures.filter(x => !x.dead).length, robotsLost: start.robots - g.robots.length, hatchesBroken: start.hatches - [...g.hatches.values()].filter(h => !h.broken).length, enemiesLeft: g.enemies.length };
}
