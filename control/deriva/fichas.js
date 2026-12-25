// What there is in a fight, with all the fields it may ever use, always the same and in the same order. They used to be added as the fight went on, which left
// hundreds of different shapes of the same thing, and the browser never settled on a fast way to read any of them: this alone takes a fifth off every step.
// A new field that hundreds of them will carry goes here (undefined: not yet).
export class Piece {
  type = ''; x = 0; z = 0; lvl = 0; maxHp = 0; hp = 0; mesh = null; cool = 0; fired = 0; off = 0; dead = false; flashT = 0; aim = 0; build = 0; buildMax = 1; scaf = null; star; rank; blinkAt; fu = 0; dir = 0; grab = null; gT = 0; op = 0; wait = 0; beat = -1; hook = null; from; to; beams = null;
  dmg; kills; wdmg; wkills; rep; wrep; slw; wslow; safeT = 0; boostK = 1; rateK = 1; rangeAdd = 0; stc = null; tgt = null; tgtT = 0; beam = null; rampK; hurtAt; sinkY; fixIt = null; wreckIt = null; stormed = false; volt; gustT; zapT; link; linkT; fenceT; bst; amp; raiseT; chargedT; hydraT; burrowT; prevW; lent = false;
}
export class Foe {
  beatAt; noLoot; rush = false; lineAt = 0;
  type = ''; def = null; hp = 0; maxHp = 0; dmg = 0; hk = 1; elite = false; mut = null; mesh = null; pos = null; state = ''; cool = 0; slow = 0; seed = 0; roll = 0; unfold = 0; flashT = 0; attacking = false; drilling = false; special = 0; dir = null; think = 0; target = null; summoned = false;
  vis = 1; hitT = 0; scale = 1; eaten = 0; through = false; leapT = 0; leapCool = 0; jumpY = 0; speedK = 1; armor = 0; gridN = 0; rad = 0; meshScale; baseScale; popT; sung = 0; entry; goal; hatch; hull; litK; blinkAt; squash; stuckT = 0; anchor; offT = 0; holdT; noChase = 0; coreT; mendB; mendAt; mended = 0; markT = 0; brittleT = 0;
  float; tag; lead; gift; giftT; pulseT; chill; solo; speedNow; phaseT; sp; spBoss; intro; inv; under; shielded; domeT; room; escort; caged; variant; decoy; split; evo; shT; prT; onT; healedN; enraged; furious; castT; kit; skT; skN; fists; twinned; vuln; eat; bx; bz; rise; blinkT = 0; leapFrom; leapTo; burnT; burnDps; burnAcc; t1; t2; t3; t4; t5; t6; t7; t8; t9; t10; t11; t12; t13;
  offscreen; lx; lz; run; raid; fr; bond = null; bondT = 0;
}
export class Bot {
  type = ''; lvl = 0; spec = null; zone = null; pos = null; post = null; mode = ''; hp = 0; maxHp = 0; mesh = null; cool = 0; seed = 0; off = 0; flashT = 0; moving = false; working = false; attacking = false; muzzleT = 0; repair = null; dir = null; selected = false; wp = null; wpT = 0; stuckT = 0; name = ''; age = 0;
  dmg = 0; kills = 0; wdmg = 0; wkills; repaired = 0; rep = 0; wrep = 0; slw = 0; wslow = 0; ring; rateK; rangeAdd; stc = null; pickT = 0; lastE; jobT = 0; hurtAt; fixIt = null; wreckT; skip = null; absorbT; absorbing; tugAt; stunT = 0; rotZ = 0; converted; garrison; portalLock;
}
export class Shot {
  at = null; big = false; unseen = false; pos = null; vel = null; dmg = 0; source = ''; life = 0; max = 0; color = 0; by = null; splash; homing; shell; arc; pierce; slows; out; pierceLeft; boom; bounce; rf; chill; burn; frag; crit; critK; hidden; hitSet; nova; manual; muzzle; ricochet;
}
