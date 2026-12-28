// How he is going and where he is heading, drawn: weight and goal, food not written down, heart, sleep, tomorrow and findings.
// The numbers come from health-coach.js; `ctx` brings the page's own helpers and the ones of health-panel.js.
import * as C from './health-coach.js';
import { METRICS } from './health-insights.js';
import { addDays, daysBetween } from './health-model.js';

const DAY = ['los lunes', 'los martes', 'los miércoles', 'los jueves', 'los viernes', 'los sábados', 'los domingos'];
export function createCoachPanel(ctx) {
  const { S, F, model, E, N, N0, today, shortDate, days, slow, show, gap, clock, hm, long, month } = ctx, doc = () => ctx.doc();
  const kg = v => `${N(Math.round(v * 10) / 10)} kg`, kcal = v => `${N0(Math.round(v))} kcal`, when = d => (daysBetween(today(), d) > 300 ? long(d) : shortDate(d)), pct = v => `${N0(Math.round(Math.abs(v) * 100))} %`;
  const food = () => ctx.food(), status = () => slow('weight', () => C.weightStatus(food().points, doc().goal, today())), intake = () => slow('intake', () => C.impliedIntake(status(), days(), food().formula, today())), gaps = () => slow('gaps', () => C.foodGaps(doc(), food().points, today(), intake()?.burn || null));
  const power = () => slow('power', () => C.strengthShift(S.filas.filter(r => !model.isWalk(r)).map(r => [r[F.FECHA], r[F.EJERCICIO], +r[F.KG], +r[F.REPS]]), today())), heart = () => slow('heart', () => C.heart(days(), doc().moves, today())), nights = () => slow('nights', () => C.sleep(days(), today()));

  // ---------- Cómo vas ----------
  const TITLE = { down: 'Estás bajando', up: 'Estás subiendo', flat: 'Te mantienes', unsure: 'Aún no está claro', few: 'Me faltan pesajes' };
  function verdict() {
    const s = status(), kind = doc().goal?.kind, against = (kind === 'cut' && s.kind === 'up') || (kind === 'bulk' && s.kind === 'down') || (s.toward && ((s.toward < 0 && s.kind === 'up') || (s.toward > 0 && s.kind === 'down')));
    const right = !against && (s.there || (s.toward ? (s.toward < 0 ? s.kind === 'down' : s.kind === 'up') : kind === 'keep' ? s.kind === 'flat' : false));
    let goal = '';
    if (s.kind === 'few') goal = s.last ? `Último peso: ${kg(s.last[1])}, ${shortDate(s.last[0])}. Pésate 4 días repartidos en 10 y te digo hacia dónde vas.` : 'Pésate 4 días repartidos en 10 y te digo hacia dónde vas.';
    else if (s.there) goal = `Estás en tu objetivo, ${kg(s.target)}.`;
    else if (s.target && s.eta) goal = `Llegas a ${kg(s.target)} hacia el ${when(s.eta)}. ${s.late ? `Lo más probable, entre el ${when(s.soon)} y el ${when(s.late)}.` : `Como pronto, el ${when(s.soon)}. Vas tan justo que podría alargarse mucho.`}`;
    else if (s.target) goal = `${against ? `Tu objetivo es ${kg(s.target)} y vas al revés.` : `A este paso no llegas a ${kg(s.target)}.`} Al ritmo recomendable sería el ${when(s.plan)}.`;
    else goal = 'Ponte un peso objetivo y te digo cuándo llegas.';
    return { s, tone: against ? 'down' : right ? 'up' : '', goal };
  }
  const weigh = '<button type="button" class="tl-secondary" data-p="weigh">Apuntar peso</button>';
  const minus = v => { const r = Math.round(v * 100) / 100; return `${r < 0 ? '−' : r > 0 ? '+' : ''}${N(Math.abs(r))}`; };
  const setGoal = s => (s.target ? '' : '<button type="button" class="tl-secondary" data-p="goal">Poner un peso objetivo</button>');
  function paintWay() {
    const { s, tone, goal } = verdict();
    return `<section class="tp-panel hc-way ${tone}"><h3>${TITLE[s.kind]}</h3>${'week' in s ? `<div class="tp-big"><b>${s.week > 0 ? '+' : '−'}${N(Math.abs(Math.round(s.week * 100) / 100))}<small> kg</small></b><span>por semana<br>Ahora: ${kg(s.now)}</span></div>` : ''}<p>${goal}</p>${balanceLine()}<div class="tp-acts">${weigh}${setGoal(s)}<button type="button" class="tl-link" data-tab="cuerpo">Ver peso y comida</button></div></section>`;
  }
  function cone(s) {
    const back = food().points.filter(([d]) => d > addDays(today(), -90) && d <= today()), ahead = s.target && s.eta ? Math.max(28, Math.min(182, daysBetween(today(), s.eta) + 7)) : 56, w = Math.max(250, Math.min(700, ctx.inner())), h = 210, from = back[0][0], total = daysBetween(from, today()) + ahead;
    // Beyond two months the margin says little: it is drawn, but the lines never leave the picture.
    const at = (v, n) => s.now + v * n / 7, ends = [at(s.low, ahead), at(s.high, ahead)], v = [...back.map(p => p[1]), at(s.week, ahead), s.target || s.now, ...ends.map(x => Math.max(s.now - 8, Math.min(s.now + 8, x)))], lo = Math.floor(Math.min(...v) - 0.4), hi = Math.ceil(Math.max(...v) + 0.4), st = [1, 2, 5].find(k => (hi - lo) / k <= 5) || 10;
    const X = n => 34 + n / total * (w - 44), Y = k => 12 + (hi - Math.max(lo, Math.min(hi, k))) / (hi - lo) * (h - 38), now = daysBetween(from, today()), grid = []; for (let k = Math.ceil(lo / st) * st; k <= hi; k += st) grid.push(`<line x1="34" x2="${w - 10}" y1="${Y(k)}" y2="${Y(k)}"/><text x="28" y="${Y(k) + 4}" text-anchor="end">${k}</text>`);
    const p = (n, k) => `${X(n).toFixed(1)} ${Y(k).toFixed(1)}`, edge = f => Array.from({ length: 13 }, (_, i) => p(now + ahead * i / 12, at(f, ahead * i / 12)));
    return `<svg class="tp-weight hc-cone" viewBox="0 0 ${w} ${h}" role="img" aria-label="Tu peso y hacia dónde va">${grid.join('')}<path class="wide" d="M${edge(s.low).join('L')}L${edge(s.high).reverse().join('L')}Z"/>${s.target ? `<line class="goal" x1="34" x2="${w - 10}" y1="${Y(s.target)}" y2="${Y(s.target)}"/>` : ''}<line class="now" x1="${X(now)}" x2="${X(now)}" y1="12" y2="${h - 26}"/>${back.map(([d, k]) => `<circle cx="${X(daysBetween(from, d)).toFixed(1)}" cy="${Y(k).toFixed(1)}" r="2.6"><title>${shortDate(d)}: ${N(k)} kg</title></circle>`).join('')}<path class="next" d="M${p(now, s.now)}L${p(now + ahead, at(s.week, ahead))}"/><text x="34" y="${h - 5}">${shortDate(from)}</text><text x="${X(now)}" y="${h - 5}" text-anchor="middle">Hoy</text><text x="${w - 10}" y="${h - 5}" text-anchor="end">${shortDate(addDays(today(), ahead))}</text></svg>`;
  }
  const row = (title, text, tone = '') => `<li class="${tone}"><b>${title}</b><span>${text}</span></li>`;
  function paintGoal() {
    const { s, tone, goal } = verdict(), i = intake(), p = power(), rows = [];
    if ('week' in s) {
      if (!s.target) rows.push(row(`En 4 semanas: ${kg(s.month.v)}`, `Si sigues igual. Lo más probable, entre ${kg(s.month.low)} y ${kg(s.month.high)}.`));
      const logged = food().eats;
      // With food written down there are two answers: what he writes, and what the scale says. Better one sentence that compares them.
      if (i && logged) rows.push(logged >= i.low && logged <= i.high ? row('Lo que apuntas cuadra con la báscula', `Apuntas unas ${kcal(near50(logged))} al día, y tu peso dice que comes entre ${N0(i.low)} y ${N0(i.high)}.`, 'up') : row(logged < i.low ? `Comes unas ${kcal(near50(i.eats - logged))} más de las que apuntas` : `Comes unas ${kcal(near50(logged - i.eats))} menos de las que apuntas`, `Apuntas ${N0(near50(logged))} al día, y tu peso dice que son entre ${N0(i.low)} y ${N0(i.high)}. ${logged < i.low ? 'Suele ser aceite, picoteo o días sin apuntar.' : 'O gastas más de lo que creo.'}`, logged < i.low ? 'down' : ''));
      else if (i) rows.push(row(`Comes unas ${kcal(i.eats)} al día`, `Lo dice la báscula, apuntes o no: gastas unas ${kcal(i.burn)} según ${i.device ? 'la pulsera' : 'la fórmula'} y tu cuerpo ${Math.abs(i.change) < 50 ? 'ni gana ni pierde' : i.change < 0 ? `pone ${kcal(-i.change)} de sus reservas` : `guarda ${kcal(i.change)}`}. Margen: de ${N0(i.low)} a ${N0(i.high)}.`));
      if (s.hurry) rows.push(row('Vas demasiado deprisa', s.toward < 0 ? `Más del 1 % de tu peso a la semana. Come unas ${kcal(Math.abs(s.extra))} más para no perder músculo.` : `Casi todo lo que ganes así será grasa. Come unas ${kcal(Math.abs(s.extra))} menos.`, 'down'));
      else if (s.toward && Math.abs(s.extra) >= 100) rows.push(row(`Unas ${kcal(Math.abs(s.extra))} ${s.extra < 0 ? 'menos' : 'más'} al día`, `Así irías al ritmo recomendable, ${N(Math.abs(Math.round(s.pace * 100) / 100))} kg por semana, y llegarías hacia el ${when(s.plan)}.`));
      if (p && s.kind === 'down') rows.push(row(p.change >= -0.02 ? 'Bajas y conservas la fuerza' : `Tu fuerza baja un ${pct(p.change)}`, `Comparando ${p.n} ejercicios con las seis semanas anteriores. ${p.change >= -0.02 ? 'Buena señal: lo que pierdes es sobre todo grasa.' : 'Sube la proteína o frena la bajada.'}`, p.change >= -0.02 ? 'up' : 'down'));
      else if (p && s.kind === 'up') rows.push(row(p.change >= 0.01 ? `Subes, y tu fuerza también: ${pct(p.change)}` : 'Subes de peso, pero no de fuerza', `Comparando ${p.n} ejercicios con las seis semanas anteriores.`, p.change >= 0.01 ? 'up' : 'down'));
    }
    return `<section class="tp-panel hc-way ${tone}"><div class="tp-title"><h3>${TITLE[s.kind]}</h3>${s.target ? `<button type="button" class="tl-link" data-p="goal">Objetivo: ${kg(s.target)}</button>` : ''}</div>${'week' in s ? `<div class="tp-big"><b>${s.week > 0 ? '+' : '−'}${N(Math.abs(Math.round(s.week * 100) / 100))}<small> kg</small></b><span>por semana<br>Entre ${minus(s.low)} y ${minus(s.high)}</span></div>` : ''}<p>${goal}</p><div class="tp-acts">${weigh}${setGoal(s)}</div>${'week' in s ? cone(s) : ''}${rows.length ? `<ul class="hc-rows">${rows.join('')}</ul>` : ''}</section>`;
  }

  // ---------- El déficit, semana a semana ----------
  const balance = () => slow('balance', () => C.balance(food(), days(), today()));
  const word = v => (v >= 0 ? 'déficit' : 'superávit'), near50 = v => Math.round(v / 10) * 10;
  // One sentence for the front page, only when the week has really moved.
  function balanceLine() {
    const b = balance(); if (!b) return ''; const c = b.change, move = near50(c.steps + c.gym);
    if (b.now.gap !== null && b.last.gap !== null && Math.abs(c.total) >= 75) return `<p class="hc-line"><b>${b.now.gap >= 0 ? 'Déficit' : 'Superávit'} de ${kcal(near50(Math.abs(b.now.gap)))} al día.</b> ${b.now.gap >= 0 === b.last.gap >= 0 ? `Son ${N0(Math.abs(near50(c.total)))} ${(c.total > 0) === (b.now.gap >= 0) ? 'más' : 'menos'} que la semana pasada.` : `La semana pasada era ${word(b.last.gap)}.`}</p>`;
    return Math.abs(move) >= 60 ? `<p class="hc-line"><b>Esta semana gastas ${N0(Math.abs(move))} kcal ${move > 0 ? 'más' : 'menos'} al día.</b> ${why(c)}</p>` : '';
  }
  const why = c => { const l = []; if (Math.abs(c.steps) >= 25) l.push(c.steps > 0 ? 'andas más' : 'andas menos'); if (Math.abs(c.gym) >= 25) l.push(c.gym > 0 ? 'entrenas más' : 'entrenas menos'); return l.length ? `Es porque ${l.join(' y ')} que la semana pasada.` : ''; };
  function paintBalance() {
    const b = balance(); if (!b) return '';
    const { now, last, change: c } = b, fed = now.gap !== null, part = (name, v, text) => (Math.abs(v) < 5 ? '' : `<li><span>${name}<small>${text}</small></span><b class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '+' : '−'}${N0(Math.abs(near50(v)))}<small> kcal</small></b></li>`), n1 = v => N(Math.round(v * 10) / 10);
    const parts = [part('Pasos', c.steps, `${N0(now.steps)} al día, antes ${N0(last.steps)}`), part('Gimnasio', c.gym, `${N0(now.sets)} series, antes ${N0(last.sets)}`), c.food === null ? '' : part('Comida', c.food, `${N0(near50(now.eats))} kcal al día, antes ${N0(near50(last.eats))}`)].join('');
    const goal = !fed || !b.need ? '' : Math.abs(b.miss) < 75 ? `Justo lo que pide tu objetivo.` : b.miss > 0 === b.need > 0 ? `Para tu objetivo te faltan ${kcal(near50(Math.abs(b.miss)))} al día${b.need > 0 ? `: come eso menos, anda unos ${N0(Math.abs(b.missSteps))} pasos más, o mitad y mitad` : ': come eso más'}.` : `Te pasas ${kcal(near50(Math.abs(b.miss)))} al día de lo que pide tu objetivo${b.need > 0 ? ': puedes comer un poco más' : ''}.`;
    const seen = b.weeks.filter(w => w.gap !== null), top = Math.max(...seen.map(w => Math.abs(w.gap)), 1);
    return `<section class="tp-panel"><h3>${fed ? `Tu ${word(now.gap)}` : 'Lo que gastas'}</h3><div class="tp-big"><b>${N0(near50(fed ? Math.abs(now.gap) : now.burn))}</b><span>kcal al día, últimos 7 días<br>${fed ? `Gastas ${N0(near50(now.burn))} y comes ${N0(near50(now.eats))}` : 'Apunta 4 días de comida y te digo tu déficit'}</span></div>${fed ? `<p>Con esto, ${b.week < 0 ? 'perderías' : 'ganarías'} unos ${N(Math.abs(Math.round(b.week * 100) / 100))} kg por semana. ${goal}</p>` : ''}
      ${seen.length >= 2 ? `<div class="hc-weeks" role="img" aria-label="${fed ? word(now.gap) : 'Balance'} de cada semana">${b.weeks.slice().reverse().map(w => `<div>${w.gap === null ? '<i class="no"></i>' : `<small>${N0(near50(Math.abs(w.gap)))}</small><i class="${w.gap >= 0 ? '' : 'over'}" style="height:${Math.max(4, Math.abs(w.gap) / top * 78).toFixed(0)}px"></i>`}<b>${shortDate(w.to)}</b></div>`).join('')}</div>${seen.some(w => w.gap < 0) && seen.some(w => w.gap >= 0) ? '<p class="tp-small hc-key"><i></i>Déficit <i class="over"></i>Superávit</p>' : ''}` : ''}
      ${parts ? `<h4>Qué ha cambiado en tu ${fed && last.gap !== null ? 'déficit' : 'gasto'} esta semana</h4><ul class="tp-vitals hc-parts">${parts}</ul>` : `<p class="tp-small">${c.device ? 'Has pasado del móvil a la pulsera, que cuenta distinto. En una semana vuelvo a comparar.' : 'Pasos y gimnasio, como la semana pasada.'}</p>`}<p class="tp-small">Es una cuenta aproximada. La báscula manda.</p></section>`;
  }
  // ---------- ¿Y si…? ----------
  const P = { steps: null, kcal: null };
  function paintSimulator() {
    const a = food(); if (!a.maintenance || !a.weight) return '';
    const s0 = Math.round((a.steps28 ?? 6000) / 500) * 500, k0 = Math.round((a.eats ?? intake()?.eats ?? a.target) / 50) * 50, steps = P.steps ?? s0, eat = P.kcal ?? k0, target = a.goal?.weight || null, r = C.simulate(a, { steps, kcal: eat, target }, today()), base = C.simulate(a, { steps: s0, kcal: k0, target }, today());
    const step = (f, v, n, unit) => `<div class="tp-step"><button type="button" data-hc="${f}" data-n="${-n}" aria-label="${N0(n)} ${unit} menos">−</button><b>${N0(v)} ${unit}</b><button type="button" data-hc="${f}" data-n="${n}" aria-label="${N0(n)} ${unit} más">+</button></div>`, early = r.day && base.day ? daysBetween(r.day, base.day) : 0;
    return `<section class="tp-panel"><h3>¿Y si…?</h3><p class="tp-line"><span>Cambia tus pasos y lo que comes, y mira qué pasa.</span></p><div class="hc-sim">${step('steps', steps, 500, 'pasos')}${step('kcal', eat, 50, 'kcal')}</div><div class="tp-big"><b>${r.week > 0 ? '+' : '−'}${N(Math.abs(Math.round(r.week * 100) / 100))}<small> kg</small></b><span>por semana${target ? `<br>${Math.abs(target - a.weight) <= 0.4 ? 'Ya estás en tu objetivo' : r.day ? `${kg(target)} el ${when(r.day)}` : `Así no llegas a ${kg(target)}`}` : ''}</span></div>${Math.abs(early) >= 3 ? `<p>${N0(Math.abs(early))} días ${early > 0 ? 'antes' : 'más tarde'} que como vas ahora.</p>` : ''}${Math.abs(r.week) > a.weight * 0.01 ? `<p class="tp-warn">Demasiado deprisa: más del 1 % de tu peso por semana.</p>` : ''}${eat < 1500 ? '<p class="tp-warn">Menos de 1500 kcal es muy poco para entrenar.</p>' : ''}${P.steps !== null || P.kcal !== null ? '<button type="button" class="tl-link" data-hc="reset">Volver a lo mío</button>' : ''}<p class="tp-small">Cuenta con que gastas menos según adelgazas.</p></section>`;
  }
  function click(b) {
    const a = food(), f = b.dataset.hc; if (f === 'reset') P.steps = P.kcal = null;
    else { const now = f === 'steps' ? P.steps ?? Math.round((a.steps28 ?? 6000) / 500) * 500 : P.kcal ?? Math.round((a.eats ?? intake()?.eats ?? a.target) / 50) * 50; P[f] = Math.max(f === 'steps' ? 0 : 1000, Math.min(f === 'steps' ? 40000 : 6000, now + +b.dataset.n)); }
    ctx.paint(); return true;
  }

  // ---------- Los días sin apuntar ----------
  function paintGaps() {
    const g = gaps(); if (!g) return '<section class="tp-panel"><h3>Los días que no apuntas</h3><p class="tp-line"><span>Cuando empieces a apuntar la comida, compararé los días apuntados con los vacíos y te diré si ahí comes de más o de menos.</span></p></section>';
    const rows = [], j = g.jump, k = g.kcal;
    if (j && j.level !== 'nada') rows.push(row(j.diff > 0 ? 'Los días sin apuntar comes de más' : 'Los días sin apuntar comes de menos', `Tras un día vacío amaneces ${gap('weight', j.diff)} ${j.diff > 0 ? 'más pesado' : 'más ligero'} que tras uno apuntado. ${j.level === 'claro' ? 'Es un patrón claro' : 'Apunta a algo, sin ser seguro'}: ${g.no} mañanas contra ${g.yes}. Parte es agua.`, j.diff > 0 ? 'down' : ''));
    else if (j) rows.push(row('No se nota diferencia', `Tras un día sin apuntar amaneces igual que tras uno apuntado (${g.no} mañanas contra ${g.yes}).`, 'up'));
    if (k) rows.push(row(`Esos días comes unas ${kcal(k.gap)}`, `Es lo que falta para que cuadre tu peso del mes. Los apuntados son ${kcal(k.logged)}. ${k.sure ? '' : 'La diferencia cabe en el margen, así que no es seguro. '}Margen: ${N0(k.wide)} arriba o abajo.`));
    if (g.worst !== null) rows.push(row(`Fallas sobre todo ${DAY[g.worst]}`, 'Es el día que más se te queda vacío.'));
    if (g.weekend) rows.push(row(`El fin de semana comes ${kcal(Math.abs(g.weekend))} ${g.weekend > 0 ? 'más' : 'menos'}`, `Cada día, frente a los de diario. En la semana son ${kcal(Math.abs(g.weekend * 2))}.`));
    if (!j) rows.push(row('Aprendiendo', `Para compararlos necesito ${C.FOOD_NEED} mañanas seguidas a un día vacío y ${C.FOOD_NEED} a uno apuntado, con peso las dos. Llevas ${Math.min(g.no, C.FOOD_NEED)} y ${Math.min(g.yes, C.FOOD_NEED)}.`));
    return `<section class="tp-panel"><h3>Los días que no apuntas</h3><div class="tp-big"><b>${N0(g.logged)}</b><span>de ${N0(g.days)} días<br>con la comida apuntada</span></div><ul class="hc-rows">${rows.join('')}</ul></section>`;
  }

  // ---------- Mañana ----------
  function paintNext() {
    const l = slow('next', () => ['steps', 'sleep', 'total', 'rhr', 'hrv', 'kcal'].map(f => C.forecast(days(), f, today())).filter(Boolean)); if (!l.length) return '';
    return `<section class="tp-panel"><h3>Lo que viene mañana</h3><ul class="tp-vitals">${l.map(x => { const m = METRICS[x.f], r = m.min >= 50 ? Math.round(x.v / 50) * 50 : x.v; return `<li><span>${m.short || m.name}<small>Suelo fallar por ${gap(x.f, m.min >= 50 ? Math.round(x.err / 10) * 10 : x.err)}</small></span><b>${show(x.f, r)}</b></li>`; }).join('')}</ul><p class="tp-small">Sale de tus últimas semanas y del día de la semana. El fallo está medido prediciendo tus últimos ${N0(Math.max(...l.map(x => x.tests)))} días sin mirar el resultado.</p></section>`;
  }

  // ---------- Corazón y sueño ----------
  const SIGN = { rhr: 'el pulso en reposo alto', hrv: 'la HRV baja', resp: 'la respiración rápida', temp: 'la temperatura alta' }, join = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]);
  const strain = () => { const s = heart().strain; return s && s.level !== 'nada' ? { tone: 'down', title: s.level === 'alto' ? 'Tu cuerpo está peleando con algo' : 'Esta noche tu cuerpo ha ido forzado', text: `Has tenido ${join(s.signs.map(x => SIGN[x.f]))}, todo a la vez. ${s.level === 'alto' ? 'Suele pasar al incubar algo: hoy, descanso.' : 'Hoy, mejor sin buscar marcas.'} No es un diagnóstico.`, f: s.signs[0].f } : null; };
  function paintHeart() {
    const h = heart(), rows = [], st = strain();
    if (st) rows.push(row(st.title, st.text, 'down')); else if (h.strain) rows.push(row('Sin señales raras esta noche', 'Pulso, HRV, respiración y temperatura, dentro de lo tuyo.', 'up'));
    if (h.hrv) rows.push(row(`Tu semana de HRV: ${h.hrv.level}`, `${N0(h.hrv.now)} ms, y lo normal en ti va de ${N0(h.hrv.low)} a ${N0(h.hrv.high)}. ${h.hrv.level === 'baja' ? 'Estás acumulando cansancio: baja un punto esta semana.' : h.hrv.level === 'alta' ? 'Estás asimilando bien: buen momento para apretar.' : 'Vas equilibrado.'}`, h.hrv.level === 'baja' ? 'down' : 'up'));
    if (h.walks.change !== undefined) rows.push(row(h.walks.p <= 0.05 && Math.abs(h.walks.change) >= 0.02 ? `Tu corazón anda un ${pct(h.walks.change)} ${h.walks.change > 0 ? 'más' : 'menos'} eficiente` : 'Tu corazón, igual de eficiente', `Avanzas ${N(Math.round(h.walks.now * 100) / 100)} m por latido caminando, frente a ${N(Math.round(h.walks.then * 100) / 100)} de antes.`, h.walks.p <= 0.05 && Math.abs(h.walks.change) >= 0.02 ? (h.walks.change > 0 ? 'up' : 'down') : ''));
    return `<section class="tp-panel g-heart"><h3>Tu corazón</h3>${rows.length ? `<ul class="hc-rows">${rows.join('')}</ul>` : '<p class="tp-line"><span>Con 10 noches de pulsera te aviso si algo va raro. Con un mes, leo tu recuperación semana a semana.</span></p>'}</section>`;
  }
  function paintSleep() {
    const s = nights(); if (s.n < 5) return `<section class="tp-panel g-sleep"><h3>Tu sueño</h3><p class="tp-line"><span>Con 5 noches te digo si duermes lo que necesitas y a qué hora acostarte. ${s.n ? `Llevas ${s.n}.` : ''}</span></p></section>`;
    const rows = [row(s.short >= 15 ? `Te faltan ${hm(s.short)} por noche` : 'Duermes lo que necesitas', `${hm(s.avg)} de media en dos semanas. ${s.own ? `Tu cuerpo pide unas ${hm(s.need)}: es lo que duermes cuando te dejas.` : `Tomo ${hm(s.need)} como meta hasta conocerte mejor.`}`, s.short >= 45 ? 'down' : s.short < 15 ? 'up' : '')];
    if (s.tonight !== undefined) rows.push(row(`Hoy, a dormir a las ${clock(s.tonight)}`, `Para despertar a las ${clock(s.wake)}, como sueles, habiendo descansado.`));
    if (s.swing !== undefined) rows.push(row(s.swing > 60 ? 'Te acuestas a horas muy distintas' : 'Horario estable', `Tu hora de dormir baila unos ${hm(s.swing)}.${s.swing > 60 ? ' Acercarla ayuda más que dormir un rato más.' : ''}`, s.swing > 60 ? 'down' : 'up'));
    if (Math.abs(s.jetlag || 0) >= 45) rows.push(row(`El finde vives ${hm(Math.abs(s.jetlag))} más ${s.jetlag > 0 ? 'tarde' : 'pronto'}`, 'Para tu cuerpo, el lunes es como volver de un viaje.'));
    return `<section class="tp-panel g-sleep"><h3>Tu sueño</h3><ul class="hc-rows">${rows.join('')}</ul></section>`;
  }

  // ---------- ¿Lo sabías? ----------
  const findings = () => slow('findings', () => {
    const d = days(), T = today(), out = [], add = (f, title, text) => out.push({ f, tone: '', title, text }), pts = food().points;
    const light = C.lightestSince(pts, T); if (light) add('weight', `Tu peso más ${light.way < 0 ? 'bajo' : 'alto'} ${light.since ? `desde ${month(light.since)}` : 'que tengo guardado'}`, light.since ? `La última vez que pesabas ${light.way < 0 ? 'esto o menos' : 'esto o más'} fue el ${long(light.since)}.` : `Guardo pesos desde ${month(light.first)}.`);
    // Not the calories burnt: Google changes how it reckons them, and that is not him.
    for (const f of ['steps', 'sleep', 'rhr', 'hrv', 'kcal']) { const t = C.turningPoint(d, f, T), m = METRICS[f]; if (t) add(f, `Algo cambió hacia el ${long(t.day)}`, `${m.short || m.name}: de ${show(f, t.before)} a ${show(f, t.after)} de media, y así sigues. ¿Qué pasó esa semana?`); }
    for (const f of ['steps', 'sleep', 'kcal', 'bed']) { if (METRICS[f].kind === 'clock') continue; const h = C.weekHabit(d, f, T); if (h) add(f, `${DAY[h.k].charAt(0).toUpperCase()}${DAY[h.k].slice(1)} ${f === 'steps' ? 'andas' : f === 'sleep' ? 'duermes' : 'comes'} un ${pct(h.share)} ${h.share > 0 ? 'más' : 'menos'}`, `${show(f, h.v)}, y un día normal son ${show(f, h.usual)}.`); }
    const s = C.streak(d, 'steps', T); if (s) add('steps', s.now >= 3 && s.now >= s.best ? `Tu mejor racha: ${s.now} días` : `Tu récord: ${s.best} días seguidos`, `Por encima de ${N0(s.line)} pasos. ${s.now >= 2 && s.now < s.best ? `Ahora llevas ${s.now}.` : s.now < 2 ? `Fue en ${month(s.end)}.` : 'Sigue viva.'}`);
    const j = C.journey(d); if (j) add('dist', `Has andado ${N0(j.km)} km`, `Desde ${month(j.since)}: más que ir ${j.trip} en línea recta.${j.next ? ` Te faltan ${N0(j.next.left)} km para llegar ${j.next.name.replace('de Madrid ', '')}.` : ''}`);
    const w = C.nightWalks(doc().moves); if (w) add('steps', `Un ${pct(w.share)} de tus paseos son de madrugada`, `Entre las 0:00 y las 5:00, mirando ${N0(w.n)} caminatas.`);
    return out;
  });
  const paintFindings = card => { const l = findings(); return l.length ? `<section class="tp-panel"><h3>¿Lo sabías?</h3><ul class="hp-notes">${l.map(card).join('')}</ul></section>` : ''; };
  // One a day on the front page, so there is always something new without repeating yesterday's.
  const ofToday = () => { const l = findings(); return l.length ? l[Math.floor(Date.parse(today()) / 864e5) % l.length] : null; };
  return { click, paintBalance, paintSimulator, paintWay, paintGoal, paintGaps, paintNext, paintHeart, paintSleep, paintFindings, ofToday, strain };
}
