/* Thermal Lab · la página (Mission Control 04), en español y en inglés.
   Todo sale de /control/data/terra-thermal-summary.json. Los dibujos se comparten con la presentación (thermal-deck.js):
   window.ThermalCharts. Colores: naranja = gráfica, azul = procesador, gris = placa y memoria, siempre. */
(function(){
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const LANG_KEY='thermal-lang';
  let lang='es',DATA=null;

  const kit=l=>{
    const es=l==='es';
    const n=(v,d=1)=>Number(v).toLocaleString(es?'es-ES':'en-GB',{minimumFractionDigits:d,maximumFractionDigits:d});
    const sg=(v,d=1)=>{const r=Number(Number(v).toFixed(d));return r===0?n(0,d):`${r>0?'+':'−'}${n(Math.abs(r),d)}`};
    return {es,n,sg,t:(a,b)=>es?a:b,L:o=>es?o.es:o.en,
      date:iso=>new Date(`${iso.slice(0,10)}T12:00:00`).toLocaleDateString(es?'es-ES':'en-GB',{day:'numeric',month:'long',year:'numeric'})};
  };
  const PART={GPU:{es:'Gráfica',en:'GPU',c:'gpu'},CPU:{es:'Procesador',en:'CPU',c:'cpu'},VRM:{es:'VRM',en:'VRM',c:'rest'},CHIPSET:{es:'Chipset',en:'Chipset',c:'rest'},BOARD:{es:'Placa',en:'Board',c:'rest'},RAM:{es:'Memoria',en:'RAM',c:'rest'}};
  const PHASE={gpu:{es:'solo gráfica',en:'GPU only'},cpu:{es:'solo procesador',en:'CPU only'},comb:{es:'los dos a la vez',en:'both at once'}};
  const BUILD={S04:{es:'Sin canales',en:'No ducts'},S05:{es:'Sin paneles',en:'Panels off'},S06:{es:'Solo el canal del procesador',en:'CPU duct only'},S07:{es:'Los dos canales',en:'Both ducts'}};

  // ---------- Antes y después: cada montaje, dos medidas con su propio eje ----------
  function buildsHtml(ab,l){
    const {n,sg,t}=kit(l);
    const rows=ab.rows.filter(r=>r.status==='done'&&BUILD[r.id]);
    const ref=rows.find(r=>r.id===ab.reference)||rows[0];
    const cols=[
      {key:'gpu_C',c:'gpu',lo:75,hi:80,ticks:[75,76,77,78,79,80],d:1,unit:'°C',title:t('Temperatura de la gráfica','GPU temperature'),hint:t('más a la izquierda, mejor','further left is better'),delta:(v,b)=>`${sg(v-b)} °C`},
      {key:'cpu_combined_WpC',c:'cpu',lo:1.4,hi:1.8,ticks:[1.4,1.5,1.6,1.7,1.8],d:2,unit:'W/°C',title:t('Calor que saca el disipador del procesador','Heat the CPU cooler removes'),hint:t('más a la derecha, mejor','further right is better'),delta:(v,b)=>`${sg((v/b-1)*100,0)} %`}];
    const pos=(c,v)=>Math.max(0,Math.min(100,(v-c.lo)/(c.hi-c.lo)*100));
    const plot=(c,r)=>{
      const v=r[c.key],b=ref[c.key],a=pos(c,v),z=pos(c,b);
      return `<div class="lab-dot-track ${c.c}" title="${esc(`${n(v,c.d)} ${c.unit}`)}">${c.ticks.map(k=>`<i class="g" style="left:${pos(c,k)}%"></i>`).join('')}<i class="ref" style="left:${z}%"></i>${r===ref?'':`<i class="run" style="left:${Math.min(a,z)}%;width:${Math.abs(a-z)}%"></i>`}<i class="dot" style="left:${a}%"></i></div><p><b>${n(v,c.d)}</b> ${c.unit}${r===ref?'':` <span>${c.delta(v,b)}</span>`}</p>`;
    };
    return `<div class="lab-builds" role="table" aria-label="${t('Las cuatro pruebas','The four tests')}">
      <div class="lab-build head" role="row"><span role="columnheader">${t('Montaje','Build')}</span>${cols.map(c=>`<div role="columnheader"><b>${c.title}</b><small>${c.hint}</small></div>`).join('')}</div>
      ${rows.map(r=>`<div class="lab-build${r.id===ab.best?' best':''}" role="row"><span role="rowheader"><b>${esc(kit(l).L(BUILD[r.id]))}</b><small>${esc(r.id)}${r===ref?t(', referencia',', reference'):''}</small></span>${cols.map(c=>`<div role="cell" data-label="${esc(c.title)}">${plot(c,r)}</div>`).join('')}</div>`).join('')}
      <div class="lab-build axis" aria-hidden="true"><span></span>${cols.map(c=>`<div><div class="lab-dot-axis">${c.ticks.map(k=>`<small style="left:${pos(c,k)}%">${n(k,c.d===2?1:0)}</small>`).join('')}</div></div>`).join('')}</div>
    </div>`;
  }

  // ---------- Predicho frente a medido: un punto por comparación ----------
  function scatterSvg(coupling,l,W=560){
    const {n,sg,t,L}=kit(l);
    const H=Math.round(Math.min(W*.82,460)),m={l:42,r:14,t:14,b:44},lo=38,hi=82;
    const x=v=>m.l+(v-lo)/(hi-lo)*(W-m.l-m.r),y=v=>H-m.b-(v-lo)/(hi-lo)*(H-m.t-m.b);
    const pts=[];
    coupling.rows.forEach(r=>{const [sid,ph]=r.case.split('_');r.rows.forEach(q=>pts.push({...q,sid,ph,calib:r.role==='calib'}))});
    pts.sort((a,b)=>(PART[a.id].c==='rest'?0:1)-(PART[b.id].c==='rest'?0:1));
    const ticks=[40,50,60,70,80];
    const band=2;
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="lab-scatter" role="img" aria-label="${t('Temperatura predicha frente a medida; casi todos los puntos caen cerca de la diagonal','Predicted against measured temperature; almost every point falls close to the diagonal')}">
      <path class="band" d="M${x(lo)} ${y(lo+band)}L${x(hi-band)} ${y(hi)}L${x(hi)} ${y(hi)}L${x(hi)} ${y(hi-band)}L${x(lo+band)} ${y(lo)}L${x(lo)} ${y(lo)}Z"/>
      ${ticks.map(k=>`<line class="g" x1="${m.l}" x2="${W-m.r}" y1="${y(k)}" y2="${y(k)}"/><text x="${m.l-8}" y="${y(k)+4}" text-anchor="end">${k}</text><text x="${x(k)}" y="${H-m.b+18}" text-anchor="middle">${k}</text>`).join('')}
      <line class="diag" x1="${x(lo)}" y1="${y(lo)}" x2="${x(hi)}" y2="${y(hi)}"/>
      <text x="${(m.l+W-m.r)/2}" y="${H-6}" text-anchor="middle">${t('medido, °C','measured, °C')}</text>
      <text x="12" y="${(m.t+H-m.b)/2}" text-anchor="middle" transform="rotate(-90 12 ${(m.t+H-m.b)/2})">${t('predicho, °C','predicted, °C')}</text>
      ${pts.map(p=>`<g class="pt ${PART[p.id].c}${p.calib?' calib':''}" tabindex="-1" data-tip="${esc(`${L(PART[p.id])}, ${p.sid} ${L(PHASE[p.ph])}|${t('Medido','Measured')} ${n(p.meas)} °C|${t('Predicho','Predicted')} ${n(p.pred)} °C (${sg(p.err)})${p.calib?`|${t('Sirvió para calibrar','Used to calibrate')}`:''}`)}"><circle class="hit" cx="${x(p.meas)}" cy="${y(p.pred)}" r="12"/><circle class="d" cx="${x(p.meas)}" cy="${y(p.pred)}" r="5"/></g>`).join('')}
    </svg>`;
  }
  const scatterKey=l=>{const {t}=kit(l);return `<ul class="lab-key"><li><i class="gpu"></i>${t('Gráfica','GPU')}</li><li><i class="cpu"></i>${t('Procesador','CPU')}</li><li><i class="rest"></i>${t('Placa y memoria','Board and RAM')}</li><li><i class="calib"></i>${t('Hueco: sirvió para calibrar','Hollow: used to calibrate')}</li><li><i class="band"></i>${t('Franja: ±2 °C','Band: ±2 °C')}</li></ul>`};

  // ---------- 71 minutos segundo a segundo ----------
  function traceSvg(tr,l,W=720){
    const {t}=kit(l);
    const H=Math.round(Math.max(230,Math.min(W*.42,320))),m={l:34,r:12,t:26,b:28},t1=tr.t_s.at(-1)||4260,lo=20,hi=90;
    const x=s=>m.l+s/t1*(W-m.l-m.r),y=v=>m.t+(1-(v-lo)/(hi-lo))*(H-m.t-m.b);
    const path=k=>tr[k].map((v,i)=>`${i?'L':'M'}${x(tr.t_s[i]).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const name={gpu:t('gráfica','GPU'),cpu:t('procesador','CPU'),combined:t('los dos','both')};
    let bands='',cur=null,start=0;
    const close=end=>{if(name[cur])bands+=`<rect class="load" x="${x(start).toFixed(1)}" y="${m.t}" width="${(x(end)-x(start)).toFixed(1)}" height="${H-m.t-m.b}"/><text x="${((x(start)+x(end))/2).toFixed(1)}" y="${m.t-9}" text-anchor="middle">${name[cur]}</text>`};
    tr.phase.forEach((p,i)=>{if(p!==cur){close(tr.t_s[i]);cur=p;start=tr.t_s[i]}});close(t1);
    const mins=W<520?[0,20,40,60]:[0,10,20,30,40,50,60,70];
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="lab-trace" data-w="${W}" role="img" aria-label="${t('Temperatura medida y predicha durante 71 minutos','Measured and predicted temperature over 71 minutes')}">${bands}
      ${[30,50,70,90].map(v=>`<line class="g" x1="${m.l}" x2="${W-m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}
      ${mins.map(k=>`<text x="${x(k*60)}" y="${H-8}" text-anchor="${k?'middle':'start'}">${k}${k?'':' min'}</text>`).join('')}
      <path class="gpu meas" d="${path('gpu_meas')}"/><path class="gpu pred" d="${path('gpu_pred')}"/><path class="cpu meas" d="${path('cpu_meas')}"/><path class="cpu pred" d="${path('cpu_pred')}"/>
      <line class="cross" y1="${m.t}" y2="${H-m.b}" x1="0" x2="0" visibility="hidden"/><rect class="catch" x="${m.l}" y="${m.t}" width="${W-m.l-m.r}" height="${H-m.t-m.b}"/></svg>`;
  }
  const traceKey=l=>{const {t}=kit(l);return `<ul class="lab-key"><li><i class="gpu"></i>${t('Gráfica','GPU')}</li><li><i class="cpu"></i>${t('Base del procesador','CPU chip base')}</li><li><i class="ln"></i>${t('Medido','Measured')}</li><li><i class="ln dash"></i>${t('Predicho','Predicted')}</li></ul>`};

  // ---------- ¿Y si…?: punto = lo esperado, barra = margen ----------
  const WI_PARTS=['CPU','GPU','RAM','BOARD'];
  function rangeScale(values){const max=Math.max(1,...values.map(Math.abs));return Math.ceil(max+.2)}
  function rangeTrack(q,max,cls,label){
    const p=v=>50+v/max*50;
    const marks=[];for(let k=-max;k<=max;k++)marks.push(k);
    return `<div class="lab-range ${cls}" title="${esc(label)}"><i class="same" style="left:${p(-.5)}%;width:${50/max}%"></i>${marks.map(k=>`<i class="g${k?'':' zero'}" style="left:${p(k)}%"></i>`).join('')}<i class="bar" style="left:${p(Math.max(-max,q.lo))}%;width:${(Math.min(max,q.hi)-Math.max(-max,q.lo))/max*50}%"></i><i class="dot" style="left:${p(q.mid)}%"></i></div>`;
  }
  function whatifHtml(w,l,part='CPU',limit=99){
    const {n,sg,t,L}=kit(l);
    const rows=[...w.rows].sort((a,b)=>a.values[part].mid-b.values[part].mid).slice(0,limit);
    const max=rangeScale(w.rows.flatMap(r=>[r.values[part].lo,r.values[part].hi]));
    const ticks=[-max,0,max];
    return `<ol class="lab-whatif">${rows.map(r=>{const q=r.values[part];const noise=q.lo>-.5&&q.hi<.5;return `<li><details${r.open?' open':''}><summary><span class="name"><b>${esc(L(r))}</b>${r.free?`<small>${t('gratis','free')}</small>`:''}</span>${rangeTrack(q,max,PART[part].c,`${n(q.lo)} … ${n(q.hi)} °C`)}<span class="val"><b>${noise?t('igual','same'):`${sg(q.mid)} °C`}</b><small>${t('de','from')} ${sg(q.lo)} ${t('a','to')} ${sg(q.hi)}</small></span></summary><p>${esc(t(r.note_es,r.note_en))}</p><p class="others">${WI_PARTS.filter(k=>k!==part).map(k=>`${L(PART[k])} <b>${sg(r.values[k].mid)} °C</b>`).join(', ')}</p></details></li>`}).join('')}</ol>
      <div class="lab-whatif-axis" aria-hidden="true"><span></span><div>${ticks.map(k=>`<small style="left:${50+k/max*50}%">${k?`${sg(k,0)} °C`:t('hoy','today')}</small>`).join('')}</div><span></span></div>`;
  }

  // ---------- Predicciones escritas antes de medir ----------
  function predictionHtml(p,l){
    const {n,sg,t,L}=kit(l);
    const live=p.tests.filter(s=>s.status!=='dropped'),gone=p.tests.filter(s=>s.status==='dropped');
    const all=live.flatMap(s=>s.parts.flatMap(q=>[q.lo-p.tolerance_C,q.hi+p.tolerance_C,q.meas??0]));
    const max=rangeScale(all);
    const pc=v=>50+Math.max(-max,Math.min(max,v))/max*50;
    return `<div class="lab-tests">${live.map(s=>`<article class="lab-test ${esc(s.status)}">
      <header><h4>${esc(L(s))}</h4><span>${s.status==='done'?t('Medida','Measured'):s.optional?t('Opcional','Optional'):t('Sin medir','Not measured yet')}</span></header>
      <p>${esc(t(s.why_es,s.why_en))}</p>
      <ul>${s.parts.map(q=>`<li><span class="name">${L(PART[q.id])}</span><b>${q.meas!=null?`${t('medido','measured')} ${sg(q.meas)}`:sg(q.mid)} °C</b><div class="lab-range ${PART[q.id].c}"><i class="accept" style="left:${pc(q.lo-p.tolerance_C)}%;width:${pc(q.hi+p.tolerance_C)-pc(q.lo-p.tolerance_C)}%"></i><i class="g zero" style="left:50%"></i><i class="bar" style="left:${pc(q.lo)}%;width:${pc(q.hi)-pc(q.lo)}%"></i><i class="dot" style="left:${pc(q.mid)}%"></i>${q.meas!=null?`<i class="meas" style="left:${pc(q.meas)}%"></i>`:''}</div><small>${q.meas!=null?`<strong>${q.ok?t('Acierta','Right'):t('Falla','Wrong')}.</strong> ${t('Predicho','Predicted')} ${sg(q.mid)}; `:''}${t('acierta entre','right if between')} ${sg(q.lo-p.tolerance_C)} ${t('y','and')} ${sg(q.hi+p.tolerance_C)}</small></li>`).join('')}</ul>
      <p class="see">${esc(t(s.see_es,s.see_en))}</p>
    </article>`).join('')}</div>${gone.length?`<ul class="lab-facts lab-gone">${gone.map(s=>`<li><b>${t('Descartada','Dropped')}: ${esc(L(s).toLowerCase())}.</b> ${esc(t(s.drop_es,s.drop_en))}</li>`).join('')}</ul>`:''}`;
  }
  function protocolHtml(l){
    const {t}=kit(l);
    const b=[['A',12,t('normal','as is')],...[1,2,3].map(i=>['B',15,i]),['A',15,t('normal','as is')],...[3,2,1].map(i=>['B',15,i]),['A',15,t('normal','as is')]];
    return `<div class="lab-protocol" role="img" aria-label="${t('Sesión de 132 minutos: normal, cambios 1, 2 y 3, normal, cambios 3, 2 y 1, normal','132-minute session: as is, changes 1, 2 and 3, as is, changes 3, 2 and 1, as is')}">${b.map(([k,m,s])=>`<div class="${k}" style="flex:${m}"><b>${s}</b><small>${m} min</small></div>`).join('')}</div><p class="lab-note">${t('1: el del chipset parado. 2: el de abajo y el del chipset parados. 3: el del procesador más lento, a unas 1.540 rpm.','1: chipset fan off. 2: bottom and chipset fans off. 3: CPU fan slowed to about 1,540 rpm.')}</p>`;
  }

  window.ThermalCharts={kit,buildsHtml,scatterSvg,scatterKey,traceSvg,traceKey,whatifHtml,predictionHtml,protocolHtml,PART,BUILD};

  // ---------- Página ----------
  const $=id=>document.getElementById(id);
  const fill=(id,html)=>{const node=$(id);if(node)node.innerHTML=html};
  const widthOf=(id,max)=>Math.max(280,Math.min(max,Math.floor($(id)?.clientWidth||max)));
  const state={part:'CPU',session:'S07',build:'s07'};

  function readout(){
    const {n,t}=kit(lang),s=DATA.story;
    const row=s.ab_tests.rows.find(r=>r.id===state.build.toUpperCase());
    const air=s.prediction?.air?.[state.build.toUpperCase()];
    const other=s.ab_tests.rows.find(r=>r.id===(state.build==='s07'?'S04':'S07'));
    if(!row)return;
    const item=(c,label,value,unit,sub)=>`<div class="${c}"><dt>${label}</dt><dd>${value}<small> ${unit}</small></dd><p>${sub}</p></div>`;
    const vs=(v,d,u)=>state.build==='s07'?t(`antes ${n(v,d)} ${u}`,`was ${n(v,d)} ${u}`):t(`con canales, ${n(v,d)} ${u}`,`with ducts, ${n(v,d)} ${u}`);
    fill('lab-readout',item('gpu',t('Gráfica','GPU'),n(row.gpu_C),'°C',vs(other.gpu_C,1,'°C'))
      +item('gpu',t('Su ventilador','Its fan'),n(row.gpu_fan_pct,0),'%',vs(other.gpu_fan_pct,0,'%'))
      +item('cpu',t('Calor que saca el disipador del procesador','Heat the CPU cooler removes'),n(row.cpu_combined_WpC,2),'W/°C',vs(other.cpu_combined_WpC,2,'W/°C'))
      +(air?item('air',t('Aire que le llega a la gráfica (simulado)','Air reaching the GPU (simulated)'),n(air.gpu_in),'°C',vs(s.prediction.air[other.id].gpu_in,1,'°C')):''));
    document.querySelectorAll('[data-lab-build]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.labBuild===state.build)));
  }

  function charts(){
    const s=DATA.story,f=s.final_model;
    if(f?.coupling)fill('lab-scatter',scatterSvg(f.coupling,lang,widthOf('lab-scatter',620)));
    const ses=f?.dynamic?.sessions.find(q=>q.id===state.session);
    if(ses)fill('lab-trace',traceSvg(ses.trace,lang,widthOf('lab-trace',1100)));
  }

  function traceTabs(){
    const {n,t,L}=kit(lang),d=DATA.story.final_model.dynamic;
    fill('lab-trace-tabs',d.sessions.map(q=>`<button type="button" data-lab-session="${q.id}" aria-pressed="${q.id===state.session}">${esc(L(BUILD[q.id]))}</button>`).join(''));
    const q=d.sessions.find(x=>x.id===state.session);
    fill('lab-trace-note',`${q.role==='fit'?t('Esta sesión sirvió para ajustar el modelo.','This session was used to fit the model.'):t('El modelo no había visto esta sesión: solo recibió los vatios y las vueltas de los ventiladores.','The model had never seen this session: it only received the watts and the fan speeds.')} ${t('Error típico','Typical error')}: ${t('gráfica','GPU')} ${n(q.gpu_rmse)} °C, ${t('procesador','CPU')} ${n(q.cpu_rmse)} °C.`);
  }

  function whatif(){
    const {L}=kit(lang),w=DATA.story.whatif;
    fill('lab-whatif-tabs',WI_PARTS.map(k=>`<button type="button" data-lab-part="${k}" aria-pressed="${k===state.part}"><i class="${PART[k].c}"></i>${L(PART[k])}</button>`).join(''));
    fill('lab-whatif',whatifHtml(w,lang,state.part));
  }

  function notebook(){
    const {n,sg,t,L,date}=kit(lang),s=DATA.story,f=s.final_model,keys=['GPU','CPU','VRM','CHIPSET','BOARD','RAM'];
    const tone=e=>Math.abs(e)<=1?'':Math.abs(e)<=2?'mid':'far';
    fill('lab-errors',`<div class="lab-scroll"><table><caption>${t('Predicho menos medido, en °C. Debajo, lo medido.','Predicted minus measured, in °C. Below, the measurement.')}</caption><thead><tr><th>${t('Prueba y carga','Test and load')}</th>${keys.map(k=>`<th>${L(PART[k])}</th>`).join('')}</tr></thead><tbody>${f.coupling.rows.map(r=>{const by=Object.fromEntries(r.rows.map(q=>[q.id,q]));return `<tr><th>${esc(L(r))}${r.role==='calib'?`<small>${t('calibra','calibrates')}</small>`:''}</th>${keys.map(k=>by[k]?`<td class="${tone(by[k].err)}">${sg(by[k].err)}<small>${n(by[k].meas)}</small></td>`:'<td>–</td>').join('')}</tr>`}).join('')}</tbody></table></div>
      <h5>${t('De dónde sale el error','Where the error comes from')}</h5><ul class="lab-facts">${(f.budget||[]).map(b=>`<li><b>${esc(b.value)}</b> ${esc(L(b))}</li>`).join('')}</ul>`);
    fill('lab-assume',`<ul class="lab-facts">${(s.cfd_status?.assumptions||[]).map(a=>`<li><b>${esc(t(a.what_es,a.what_en).replace(/\.$/,''))}.</b> ${esc(L(a))}</li>`).join('')}${(DATA.geometry?.open_questions||[]).map(q=>`<li><b>${esc(t(q.what,q.what_en||q.what))} (${esc(t(q.how,q.how_en||q.how))}).</b> ${esc(t(q.why,q.why_en||q.why))}</li>`).join('')}</ul>`);
    fill('lab-models',`<ul class="lab-facts">${(DATA.model_lineage||[]).map(m=>{const p=t(m.plain_es,m.plain_en||m.plain_es);return `<li><b>${esc(p.title)}: ${esc(p.verdict.toLowerCase())}.</b> ${esc(p.why)}</li>`}).join('')}</ul>`);
    const V={try:t('merece la pena','worth trying'),maybe:t('quizá','maybe'),skip:t('no compensa','not worth it'),done:t('hecho','done')},o={try:0,maybe:1,done:2,skip:3};
    fill('lab-ideas',`<ul class="lab-facts">${[...(s.ideas_next?.items||[])].sort((a,b)=>o[a.verdict]-o[b.verdict]).map(i=>`<li><b>${esc(t(i.title_es,i.title_en))}: ${V[i.verdict]}.</b> ${esc(t(i.expect_es,i.expect_en))} ${esc(t(i.why_es,i.why_en))}</li>`).join('')}</ul>`);
    fill('lab-diary',`<ol class="lab-diary" ${lang==='en'?'lang="es"':''}>${[...(s.timeline||[])].reverse().map(e=>`<li><time>${date(e.date)}</time><div><b>${esc(e.title)}</b><p>${esc(e.detail)}</p></div></li>`).join('')}</ol>`);
  }

  function render(){
    if(!DATA)return;
    const {n,t,L,date}=kit(lang),s=DATA.story,p=s.prediction,f=s.final_model;
    const root=$('thermal');root.lang=lang;
    root.querySelectorAll('[data-es]').forEach(node=>{node.textContent=lang==='es'?node.dataset.es:node.dataset.en});
    root.querySelectorAll('[data-lab-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.labLang===lang)));
    readout();
    fill('lab-builds',buildsHtml(s.ab_tests,lang));
    if(p){
      const g=p.rms_by_session;
      const r=p.result;
      fill('lab-trust',`${r?`<li><b>${t(`Al frenar el ventilador del procesador acierta ${r.hits} de ${r.n}`,`With the CPU fan slowed it gets ${r.hits} of ${r.n} right`)}</b><p>${t('Los ventiladores son su punto débil, medido el 24 de diciembre en seis piezas; las principales, más abajo. Tampoco ve lo que aporta el de abajo. Esta gráfica compara montajes, no ventiladores.','Fans are its weak spot, measured on 24 December on six parts; the main ones are further down. It also misses what the bottom fan does. The chart here compares builds, not fans.')}</p></li>`:''}<li><b>${t(`${n(p.blind_rms_C)} °C de error típico`,`${n(p.blind_rms_C)} °C typical error`)}</b><p>${t(`En ${p.blind_n} comparaciones de tres montajes que no se usaron para calibrar. El ${n(p.blind_within_2C*100,0)} % cae dentro de ±2 °C.`,`Over ${p.blind_n} comparisons from three builds that were not used to calibrate. ${n(p.blind_within_2C*100,0)} % fall within ±2 °C.`)}</p></li>
        <li><b>${t('La gráfica es lo que peor predice','The GPU is the hardest to predict')}</b><p>${t(`Falla ${n(p.rms_by_part.GPU)} °C de media. El peor caso suelto de todas las piezas es de ${n(p.blind_max_C)} °C. Sirve para comparar montajes, no para dar la temperatura exacta.`,`It misses by ${n(p.rms_by_part.GPU)} °C on average. The worst single miss on any part is ${n(p.blind_max_C)} °C. Good for comparing builds, not for quoting exact temperatures.`)}</p></li>
        <li><b>${t('No todo es igual de ciego','Not everything is equally blind')}</b><p>${t(`Con el canal del procesador hicieron falta dos constantes más, decididas después de ver una de esas pruebas. Sin ellas el error de S06 y S07 sería de ${n(g.sin_canal)} °C. La S05, que no lleva ninguna, falla ${n(g.S05)} °C.`,`The CPU duct needed two extra constants, chosen after seeing one of those tests. Without them the error on S06 and S07 would be ${n(g.sin_canal)} °C. S05, which uses none, misses by ${n(g.S05)} °C.`)}</p></li>
        <li><b>${t('Hay un dato sin medir','One input is not measured')}</b><p>${t(`No se sabe a cuánto gira el ventilador de arriba. Aquí se cuentan unas 1.400 vueltas; con 2.200 el modelo fallaría menos: ${n(p.blind_rms_top_max_C)} °C. El margen de las predicciones cubre los dos casos.`,`The top fan speed is unknown. About 1,400 rpm is assumed here; at 2,200 the model would miss by less: ${n(p.blind_rms_top_max_C)} °C. The margin of the prediction covers both cases.`)}</p></li>`);
      fill('lab-tests',predictionHtml(p,lang));
      fill('lab-protocol',protocolHtml(lang));
      fill('lab-sealed',t(`Escritas el ${date(p.written)}, antes de medir. Las predicciones no se han tocado. Dos no llegaron a medirse: se paró otro ventilador por error.`,`Written on ${date(p.written)}, before measuring. The predictions have not been changed. Two were never measured: another fan was stopped by mistake.`));
    }
    fill('lab-scatter-key',scatterKey(lang));fill('lab-trace-key',traceKey(lang));
    if(f?.dynamic)traceTabs();
    if(s.whatif?.rows?.[0]?.values)whatif();
    fill('lab-whatif-reco',esc(t(s.whatif?.recommendation_es||'',s.whatif?.recommendation_en||'')));
    notebook();charts();
    window.ThermalDeck?.setLang(lang);
    document.dispatchEvent(new Event('thermal-lang'));
  }

  // ---------- Etiqueta al pasar por encima ----------
  function bindTips(){
    const root=$('thermal'),tip=document.createElement('div');
    tip.className='lab-tip';tip.hidden=true;tip.setAttribute('role','status');root.append(tip);
    const place=(html,e)=>{tip.innerHTML=html;tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=`${Math.max(8,Math.min(innerWidth-w-8,e.clientX+14))}px`;tip.style.top=`${e.clientY-h-12<8?e.clientY+18:e.clientY-h-12}px`};
    root.addEventListener('pointermove',e=>{
      const pt=e.target.closest?.('.lab-scatter .pt');
      if(pt){const [a,...b]=pt.dataset.tip.split('|');place(`<b>${esc(a)}</b>${b.map(q=>`<span>${esc(q)}</span>`).join('')}`,e);return}
      if(e.target.classList?.contains('catch')){
        const svg=e.target.ownerSVGElement,box=e.target.getBoundingClientRect(),tr=DATA.story.final_model.dynamic.sessions.find(q=>q.id===state.session).trace;
        const s=(e.clientX-box.left)/box.width*tr.t_s.at(-1);let i=tr.t_s.findIndex(v=>v>=s);if(i<0)i=tr.t_s.length-1;
        const {n,t}=kit(lang),cross=svg.querySelector('.cross'),cx=+e.target.getAttribute('x')+(e.clientX-box.left)/box.width*+e.target.getAttribute('width');
        cross.setAttribute('x1',cx);cross.setAttribute('x2',cx);cross.setAttribute('visibility','visible');
        const line=(k,name)=>`<span>${name}: ${n(tr[`${k}_meas`][i])} °C ${t('medido','measured')}, ${n(tr[`${k}_pred`][i])} ${t('predicho','predicted')}</span>`;
        place(`<b>${t('Minuto','Minute')} ${n(tr.t_s[i]/60,0)}</b>${line('gpu',t('Gráfica','GPU'))}${line('cpu',t('Procesador','CPU'))}`,e);return;
      }
      if(!tip.hidden){tip.hidden=true;root.querySelector('.cross')?.setAttribute('visibility','hidden')}
    });
    root.addEventListener('pointerleave',()=>{tip.hidden=true});
    addEventListener('scroll',()=>{tip.hidden=true},{passive:true});
  }

  // El aire simulado arranca solo al ver la caja (salvo si se ha pedido menos movimiento)
  function startAir(){
    const shell=$('thermal-3d-shell');
    if(!shell||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    let tries=0;
    const go=()=>{if(window.__terraViewer)document.querySelector(`[data-thermal-cfd="${state.build}"]`)?.click();else if(tries++<40)setTimeout(go,250)};
    const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();go()}});
    io.observe(shell);
  }

  function bind(){
    const root=$('thermal');
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      const d=b.dataset;
      if(d.labLang){lang=d.labLang;try{localStorage.setItem(LANG_KEY,lang)}catch{}render()}
      else if(d.labPart){state.part=d.labPart;whatif();$('lab-whatif-tabs').querySelector(`[data-lab-part="${state.part}"]`)?.focus()}
      else if(d.labSession){state.session=d.labSession;traceTabs();charts();$('lab-trace-tabs').querySelector(`[data-lab-session="${state.session}"]`)?.focus()}
      else if(d.thermalCfd&&['s04','s07'].includes(d.thermalCfd)){state.build=d.thermalCfd;readout()}
    });
    let last=0;
    new ResizeObserver(entries=>{const w=Math.round(entries[0].contentRect.width);if(w&&Math.abs(w-last)>8){last=w;charts()}}).observe($('lab-scatter'));
    bindTips();startAir();
  }

  let bound=false;
  window.ThermalLab={render(data){
    DATA=data;
    try{lang=localStorage.getItem(LANG_KEY)||(navigator.language?.startsWith('es')?'es':'en')}catch{lang='es'}
    if(!bound){bound=true;bind()}
    render();
  }};
})();
