/* Thermal Lab · presentación para todo el mundo.
   Todo sale de /control/data/terra-thermal-summary.json (sección "story" + medidas).
   Si cambian los datos, cambian solas la presentación, las fases y los siguientes pasos. */
(function(){
  const NS='http://www.w3.org/2000/svg';
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const num=(value,digits=0)=>Number(value).toLocaleString('es-ES',{minimumFractionDigits:digits,maximumFractionDigits:digits});
  const deg=(value,digits=0)=>`${num(value,digits)} °C`;
  const dateEs=(iso,opts={day:'numeric',month:'long',year:'numeric'})=>new Date(`${iso.slice(0,10)}T12:00:00`).toLocaleDateString('es-ES',opts);

  function el(tag,className,html){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(html!==undefined)node.innerHTML=html;
    return node;
  }

  // ---------- Numbers derived from the measurements (never typed by hand) ----------
  function metricsFrom(data){
    const story=data.story||{};
    const head=data.headline_metrics;
    const models=data.model_lineage||[];
    const screening=data.configuration_screening||[];
    const cfd=data.cfd_inputs||{heat_sources:[],air:{density_kg_m3:1.16,cp_J_kgK:1005},grille_derating:.6};
    const fans=data.configuration.fans||[];
    const baseline=screening.find(row=>row.configuration_id==='CFG-000');
    const ideas=screening.filter(row=>row.configuration_id!=='CFG-000'&&row.gpu_peak_model_low_C!=null&&row.stage!=='measured'&&row.stage!=='current')
      .map(row=>({...row,mid:(row.gpu_peak_model_low_C+row.gpu_peak_model_high_C)/2}))
      .sort((a,b)=>a.mid-b.mid);
    const best=ideas[0];
    const accepted=models.filter(model=>model.decision.startsWith('ACCEPTED'));
    const rejected=models.filter(model=>model.decision.startsWith('REJECTED'));
    const gpuModel=accepted.find(model=>model.id.startsWith('MDL-GPU'))||accepted[0];
    const cpuModel=models.find(model=>model.id.startsWith('MDL-CPU'));
    const rho=cfd.air.density_kg_m3,cp=cfd.air.cp_J_kgK;
    const heatTotal=cfd.heat_sources.reduce((sum,source)=>sum+source.W,0);
    const heatInCase=cfd.heat_sources.filter(source=>source.into_case_air).reduce((sum,source)=>sum+source.W,0);
    const caseFans=fans.filter(fan=>fan.group==='case');
    const flowOf=dir=>caseFans.filter(fan=>fan.orientation.startsWith(dir)).reduce((sum,fan)=>sum+(fan.max_flow_m3h||0),0);
    const fanIn=flowOf('intake'),fanOut=flowOf('exhaust');
    const exhaust=Math.max(fanIn,fanOut);
    const realistic=exhaust*cfd.grille_derating;
    const rise=flow=>heatInCase/(rho*cp*flow/3600);
    const phases=story.phases||[];
    const current=phases.findIndex(phase=>phase.status==='next');
    const gate=story.cfd_gate||[];
    return {
      story,ambient:data.project.ambient_C,volume:data.configuration.case.nominal_internal_volume_L,
      cpuPeak:Math.max(head.cpu_only.peak_temperature_C,head.full_combined.cpu_peak_temperature_C),
      gpuPeak:Math.max(head.gpu_only.peak_temperature_C,head.full_combined.gpu_peak_temperature_C),
      cpuPower:head.cpu_only.mean_power_W,gpuPower:head.gpu_only.mean_power_W,
      combinedCpu:head.full_combined.cpu_peak_temperature_C,combinedGpu:head.full_combined.gpu_peak_temperature_C,
      combinedPower:head.full_combined.mean_chip_power_W,
      cpuLimit:story.limits?.cpu_C,
      tests:(data.experimental_campaign||[]).length,models,accepted,rejected,gpuModel,cpuModel,
      baseline:baseline?baseline.gpu_peak_model_low_C:head.gpu_only.peak_temperature_C,ideas,best,
      heatSources:cfd.heat_sources,heatTotal,heatInCase,exhaust,fanIn,fanOut,realistic,rise,wPerM3h:rho*cp/3600,
      phases,current,gate,gateDone:gate.filter(item=>item.done).length,
      updated:story.updated||data.generated_at.slice(0,10)
    };
  }

  function metricChip(key,m){
    switch(key){
      case 'cpu_margin':return m.cpuLimit?`CPU ${deg(m.cpuPeak)} · límite ${deg(m.cpuLimit)}`:`CPU ${deg(m.cpuPeak)}`;
      case 'gpu_error':return m.gpuModel?`error típico ±${deg(m.gpuModel.validation_rmse_C,1)}`:'';
      case 'shared_air':return m.cpuModel?`CPU con carga doble: ±${deg(Array.isArray(m.cpuModel.validation_rmse_C)?m.cpuModel.validation_rmse_C[0]:m.cpuModel.validation_rmse_C,1)}`:'';
      case 'best_saving':return m.best?`la mejor: −${num(m.baseline-m.best.gpu_peak_model_high_C,0)} a −${deg(m.baseline-m.best.gpu_peak_model_low_C)}`:'';
      case 'air_rise':return `${num(m.heatInCase)} W · aire +${deg(m.rise(m.realistic))}`;
      case 'models_rejected':return `${m.rejected.length} de ${m.models.length} modelos suspendidos`;
      default:return '';
    }
  }

  // ---------- Small SVG pieces ----------
  function caseArt(){
    return `<svg viewBox="0 0 320 260" class="dk-case" aria-hidden="true">
      <defs><radialGradient id="dk-glow" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="var(--tl-hot)" stop-opacity=".75"/><stop offset=".55" stop-color="var(--tl-amber)" stop-opacity=".25"/><stop offset="1" stop-color="var(--tl-hot)" stop-opacity="0"/></radialGradient></defs>
      <rect x="70" y="40" width="180" height="190" rx="18" class="dk-case-box"/>
      <ellipse cx="160" cy="140" rx="120" ry="110" fill="url(#dk-glow)" class="dk-pulse"/>
      <g class="dk-slots">${Array.from({length:9},(_,i)=>`<line x1="86" y1="${66+i*17}" x2="104" y2="${66+i*17}"/><line x1="216" y1="${66+i*17}" x2="234" y2="${66+i*17}"/>`).join('')}</g>
      <g class="dk-air-in"><path d="M10 110H58"/><path d="M10 160H58"/><path d="M310 110H262"/><path d="M310 160H262"/></g>
      <g class="dk-air-out"><path d="M160 34V0"/><path d="M160 236V258"/></g>
      <text x="160" y="146" text-anchor="middle" class="dk-case-label">10,4 L</text>
    </svg>`;
  }

  function thermometer(label,value,max,limit,room,sub){
    const top=24,bottom=228,height=bottom-top;
    const y=t=>bottom-(Math.min(t,max)-0)/max*height;
    const limitLine=limit?`<line x1="22" x2="92" y1="${y(limit)}" y2="${y(limit)}" class="dk-th-limit"/><text x="98" y="${y(limit)+4}" class="dk-th-tag dk-th-limit-t">límite ${deg(limit)}</text>`:'';
    return `<figure class="dk-th">
      <svg viewBox="0 0 230 280" role="img" aria-label="${esc(label)}: ${deg(value,1)}">
        <rect x="43" y="${top-6}" width="28" height="${height+6}" rx="14" class="dk-th-tube"/>
        <rect x="49" y="${y(value)}" width="16" height="${bottom-y(value)}" rx="8" class="dk-th-fill"/>
        <circle cx="57" cy="246" r="24" class="dk-th-bulb"/>
        ${limitLine}
        <line x1="22" x2="92" y1="${y(room)}" y2="${y(room)}" class="dk-th-room"/>
        <text x="98" y="${y(room)+4}" class="dk-th-tag">cuarto ${deg(room,1)}</text>
      </svg>
      <figcaption><strong>${esc(label)} <em>${deg(value)}</em></strong><span>${sub}</span></figcaption>
    </figure>`;
  }

  const ICONS={
    pc:'<rect x="6" y="4" width="20" height="24" rx="3"/><path d="M11 9h10M11 13h10"/><circle cx="16" cy="21" r="3"/>',
    fan:'<circle cx="16" cy="16" r="12"/><path d="M16 16c0-6 3-9 6-8M16 16c6 0 9 3 8 6M16 16c0 6-3 9-6 8M16 16c-6 0-9-3-8-6"/><circle cx="16" cy="16" r="2"/>',
    print:'<path d="M6 26h20M9 26V14h14v12M12 14V6h8v8"/><path d="M16 18v4"/>',
    calc:'<rect x="7" y="4" width="18" height="24" rx="3"/><path d="M11 9h10M11 15h2M15 15h2M19 15h2M11 20h2M15 20h2M19 20h2"/>',
    job:'<rect x="5" y="10" width="22" height="16" rx="3"/><path d="M12 10V7h8v3M5 17h22"/>',
    teach:'<path d="M3 12l13-6 13 6-13 6z"/><path d="M9 15v6c4 3 10 3 14 0v-6"/>',
    ok:'<circle cx="16" cy="16" r="12"/><path d="M10 16l4 4 8-8"/>',
    warn:'<path d="M16 4l13 23H3z"/><path d="M16 13v6M16 23v.5"/>',
    info:'<circle cx="16" cy="16" r="12"/><path d="M16 14v8M16 10v.5"/>',
    build:'<path d="M6 26l10-10M19 6l7 7-4 4-7-7z"/>',
    test:'<path d="M4 24l7-8 5 5 6-9 6 6"/><path d="M4 28h24"/>',
    model:'<circle cx="8" cy="16" r="4"/><circle cx="24" cy="16" r="4"/><path d="M12 16h8"/>',
    rank:'<path d="M6 8h20M6 16h14M6 24h8"/>',
    page:'<rect x="6" y="4" width="20" height="24" rx="3"/><path d="M10 10h12M10 15h12M10 20h7"/>',
    parts:'<rect x="5" y="5" width="9" height="9" rx="2"/><rect x="18" y="5" width="9" height="9" rx="2"/><rect x="5" y="18" width="9" height="9" rx="2"/><rect x="18" y="18" width="9" height="9" rx="2"/>'
  };
  const icon=name=>`<svg viewBox="0 0 32 32" class="dk-icon" aria-hidden="true">${ICONS[name]||ICONS.info}</svg>`;

  // ---------- A/B tests of the printed ducts (deck and page share it) ----------
  function abChart(ab,lang='es'){
    if(!ab||!ab.rows?.length)return '';
    const es=lang==='es';
    const T=es?{alone:'solo',both:'con la gráfica',fan:'ventilador',pending:'pendiente',room:'cuarto',ref:'referencia',power:'Calor que saca el disipador de la CPU por cada °C (más = mejor)',fanHead:'gráfica'}
             :{alone:'alone',both:'with GPU load',fan:'fan',pending:'pending',room:'room',ref:'reference',power:'Heat the CPU cooler removes per °C (more = better)',fanHead:'GPU'};
    const wpc=ab.metric==='cpu_WpC';
    const A=r=>wpc?r.cpu_alone_WpC:r.cpu_alone_W, C=r=>wpc?r.cpu_combined_WpC:r.cpu_combined_W, unit=wpc?'W/°C':'W', dgt=wpc?2:0;
    const fmt=(v,dg=0)=>Number(v).toLocaleString(es?'es-ES':'en-GB',{minimumFractionDigits:dg,maximumFractionDigits:dg});
    const done=ab.rows.filter(r=>r.status==='done');
    const ref=ab.rows.find(r=>r.id===ab.reference)||done[0];
    const max=Math.max(...done.map(r=>Math.max(A(r),C(r))))*1.06;
    const pct=(v,base)=>{const d=(v/base-1)*100;return Math.abs(d)<0.5?'=':`${d>0?'+':'−'}${fmt(Math.abs(d))} %`};
    const best=done.find(r=>r.id===ab.best)||done.reduce((a,b)=>C(b)>C(a)?b:a,done[0]);
    const rows=ab.rows.map(r=>{
      const name=`<span class="ab-name"><b>${esc(es?r.title_es:r.title_en)}</b><small>${esc(r.id)}${r.ambient_C!=null?` · ${T.room} ${fmt(r.ambient_C,r.ambient_C%1?1:0)} °C`:''}${r===ref?` · ${T.ref}`:''}</small></span>`;
      if(r.status!=='done')return `<li class="ab-row todo">${name}<span class="ab-bars"><i class="ab-pending">${T.pending} · ${esc(es?r.detail_es:r.detail_en)}</i></span><span class="ab-fan">—</span></li>`;
      const bar=(v,cls,label)=>`<span class="ab-bar ${cls}"><i style="width:${(v/max*100).toFixed(1)}%"></i><em>${fmt(v,dgt)} ${unit} <small>${label}${r!==ref?` · ${pct(v,cls==='alone'?A(ref):C(ref))}`:''}</small></em></span>`;
      const fd=r.gpu_fan_pct-ref.gpu_fan_pct;
      const td=(r.gpu_C??0)-(ref.gpu_C??0);
      return `<li class="ab-row${r===best?' best':''}${r===ref?' ref':''}">${name}<span class="ab-bars">${bar(A(r),'alone',T.alone)}${bar(C(r),'both',T.both)}</span><span class="ab-fan">${r.gpu_C!=null?`<b>${fmt(r.gpu_C,1)} °C${r!==ref&&Math.abs(td)>=0.05?` <small class="${td<0?'good':'bad'}">${td>0?'+':'−'}${fmt(Math.abs(td),1)}</small>`:''}</b>`:''}<span class="ab-fan-sub">${T.fan} ${fmt(r.gpu_fan_pct)} %${r!==ref&&Math.abs(fd)>=0.5?` <small class="${fd<0?'good':'bad'}">${fd>0?'+':'−'}${fmt(Math.abs(fd),1)}</small>`:''}</span></span></li>`;
    }).join('');
    const gain=(C(best)/C(ref)-1)*100;
    const gpuGain=(ref.gpu_C-best.gpu_C);
    const callout=wpc?(es
      ? `<b>${esc(best.title_es)}</b> es lo mejor: frente a no llevar nada, la gráfica va <b>${fmt(gpuGain,1)} °C más fría</b> con el ventilador ${fmt(ref.gpu_fan_pct-best.gpu_fan_pct,1)} puntos más lento, y el disipador de la CPU saca <b>un ${fmt(gain)} % más de calor por grado</b> con las dos trabajando a la vez.`
      : `<b>${esc(best.title_en)}</b> is the best: against nothing fitted, the GPU runs <b>${fmt(gpuGain,1)} °C cooler</b> with its fan ${fmt(ref.gpu_fan_pct-best.gpu_fan_pct,1)} points slower, and the CPU cooler removes <b>${fmt(gain)} % more heat per degree</b> with both loaded.`)
      :es
      ? `<b>${esc(best.title_es)}</b> es lo mejor hasta ahora: el procesador aguanta un <b>${fmt(gain)} % más de potencia</b> con la gráfica trabajando a la vez (${fmt(best.cpu_combined_W)} W frente a ${fmt(ref.cpu_combined_W)} W sin nada).`
      : `<b>${esc(best.title_en)}</b> is the best so far: the CPU sustains <b>${fmt(gain)} % more power</b> while the GPU is also loaded (${fmt(best.cpu_combined_W)} W vs ${fmt(ref.cpu_combined_W)} W with nothing fitted).`;
    return `<div class="ab-wrap"><div class="ab">
      <div class="ab-head"><span></span><span>${T.power}</span><span>${T.fanHead}</span></div>
      <ol>${rows}</ol>
      <p class="ab-legend"><span><i class="alone"></i>${es?'procesador solo':'CPU alone'}</span><span><i class="both"></i>${es?'procesador + gráfica a la vez':'CPU + GPU together'}</span><span>${es?'% = cambio frente a la referencia':'% = change vs the reference'}</span></p>
      ${best!==ref?`<p class="dk-callout ab-callout">${callout}</p>`:''}
      <p class="dk-muted ab-note">${esc(es?ab.note_es:ab.note_en)}</p>
    </div></div>`;
  }

  // ---------- Campaign summary pieces (deck and page share them) ----------
  function lessonsHtml(ab,lang='es'){
    const es=lang==='es';
    const rows=(ab?.rows||[]).filter(r=>r.status==='done'&&(es?r.lesson_es:r.lesson_en));
    if(!rows.length)return '';
    return `<ol class="tl-lessons">${rows.map(r=>`<li class="${esc(r.lesson_tone||'info')}"><span><b>${esc(r.id)}</b><small>${esc(es?r.title_es:r.title_en)}</small></span><p>${esc(es?r.lesson_es:r.lesson_en)}</p></li>`).join('')}</ol>`;
  }
  const VERDICT={es:{try:'Merece la pena',maybe:'Quizá',skip:'No compensa',done:'Ya hecho'},en:{try:'Worth trying',maybe:'Maybe',skip:'Not worth it',done:'Already done'}};
  // Barra de efecto esperado en la gráfica (0 a −6 °C) con la marca de lo que dieron los canales
  function effectHtml(e,ref,es){
    if(!e)return '';
    const MAX=6,num=v=>Number(v).toLocaleString(es?'es-ES':'en-GB',{maximumFractionDigits:1});
    const deg=([lo,hi])=>lo===hi?`${num(lo)} °C`:`${num(lo)} ${es?'a':'to'} ${num(hi)} °C`;
    let bar='';
    if(e.gpu){
      const [lo,hi]=e.gpu,l=Math.min(100,-hi/MAX*100),w=Math.max(2.5,(hi-lo)/MAX*100);
      const mk=ref?.gpu?`<i class="ref" style="left:${(-ref.gpu/MAX*100).toFixed(1)}%" title="${esc(es?ref.es:ref.en)}"></i>`:'';
      bar=`<div class="tl-effect"><span>${es?'Gráfica':'GPU'} <b>${lo===0&&hi===0?(es?'sin cambio':'no change'):deg(e.gpu)}</b></span><div class="track"><i class="rng" style="left:${l.toFixed(1)}%;width:${w.toFixed(1)}%"></i>${mk}</div>${ref?.gpu?`<small>│ ${num(ref.gpu)} °C = ${esc(es?ref.es:ref.en)}</small>`:''}</div>`;
    }
    const cpu=e.cpu&&(e.cpu[0]||e.cpu[1])?`<span class="tl-effect-cpu">${es?'Procesador':'CPU'} <b>+${num(e.cpu[0])}–${num(e.cpu[1])} %</b> ${es?'de W/°C':'W/°C'}</span>`:'';
    const basis=(es?e.basis_es:e.basis_en)?`<small class="tl-effect-basis">${esc(es?e.basis_es:e.basis_en)}</small>`:'';
    return `<div class="tl-effectbox">${bar}${cpu}${basis}</div>`;
  }
  function ideasNextHtml(x,lang='es'){
    if(!x?.items?.length)return '';
    const es=lang==='es';const V=VERDICT[es?'es':'en'];
    const order={try:0,maybe:1,done:2,skip:3};
    const items=[...x.items].sort((a,b)=>(order[a.verdict]??9)-(order[b.verdict]??9));
    return `<div class="tl-nextideas">${items.map(i=>`<article class="v-${esc(i.verdict)}">
      <header><span class="tl-verdict">${V[i.verdict]||esc(i.verdict)}</span>${i.id?`<small>${esc(i.id)}</small>`:''}</header>
      <strong>${esc(es?i.title_es:i.title_en)}</strong>
      <p class="tl-expect">${esc(es?i.expect_es:i.expect_en)}</p>
      ${effectHtml(i.effect,x.reference,es)}
      <p>${esc(es?i.why_es:i.why_en)}</p>
      ${(es?i.effort_es:i.effort_en)?`<small class="tl-effort">${esc(es?i.effort_es:i.effort_en)}</small>`:''}
    </article>`).join('')}</div>${(es?x.note_es:x.note_en)?`<p class="tl-note">${esc(es?x.note_es:x.note_en)}</p>`:''}`;
  }
  function cfdPlanHtml(x,lang='es'){
    if(!x?.steps?.length)return '';
    const es=lang==='es';
    const tag={done:es?'Hecho':'Done',next:es?'Ahora':'Now',todo:es?'Después':'Later'};
    return `${(es?x.goal_es:x.goal_en)?`<p class="tl-cfd-goal">${esc(es?x.goal_es:x.goal_en)}</p>`:''}<ol class="tl-cfdplan">${x.steps.map((s,i)=>`<li class="${esc(s.status)}"><b>${s.status==='done'?'✓':i+1}</b><div><small>${tag[s.status]||''}</small><strong>${esc(es?s.title_es:s.title_en)}</strong><p>${esc(es?s.detail_es:s.detail_en)}</p></div></li>`).join('')}</ol>`;
  }

  function cfdStatusHtml(x,lang='es',parts='all',uid='p'){
    if(!x)return '';
    const es=lang==='es';const L=o=>es?o.es:o.en;
    const has=k=>parts==='all'||parts.includes(k);
    const fmt=(v,dg=0)=>Number(v).toLocaleString(es?'es-ES':'en-GB',{minimumFractionDigits:dg,maximumFractionDigits:dg});
    // Vídeo + cifras clave
    const kpis=(x.kpis||[]).map(k=>`<li><strong>${esc(k.value)}</strong><span>${esc(L(k))}</span></li>`).join('');
    const openBox=has('open')&&!x.video?`<div class="tl-cfd-open"><p>${es?'Mira el aire de la simulación en el modelo 3D: cientos de líneas que siguen el aire desde cada ventilador, coloreadas por temperatura, que puedes girar y acercar.':'See the simulated air in the 3D model: hundreds of lines following the air from each fan, coloured by temperature, that you can rotate and zoom.'}</p><button type="button" class="primary" data-thermal-cfd="s07">${es?'Con canales (S07)':'Both ducts (S07)'}</button><button type="button" data-thermal-cfd="s04">${es?'Sin canales (S04)':'No ducts (S04)'}</button></div>${kpis?`<ul class="tl-cfdkpis solo">${kpis}</ul>`:''}`:'';
    const hero=has('hero')&&x.video?`<div class="tl-cfdhero">
        <figure><video src="${esc(x.video.src)}" poster="${esc(x.video.poster||'')}" autoplay loop muted playsinline preload="metadata"></video><figcaption>${esc(L(x.video))}</figcaption></figure>
        ${kpis?`<ul class="tl-cfdkpis">${kpis}</ul>`:''}
      </div>`:'';
    // Comparador sin canales / con canales (solo CSS: radios + hermanos)
    let compare='';
    if(has('compare')&&x.compare?.views?.length){
      const c=x.compare,id=`cfd-${uid}-${lang}`;
      const cases=c.cases;
      const radios=cases.map((k,n)=>`<input type="radio" name="${id}-case" id="${id}-c${n}" class="c${n}"${n===cases.length-1?' checked':''}>`).join('')
        +c.views.map((v,n)=>`<input type="radio" name="${id}-view" id="${id}-v${n}" class="v${n}"${n===0?' checked':''}>`).join('');
      const caseTabs=cases.map((k,n)=>`<label for="${id}-c${n}" class="c${n}">${esc(L(k))}</label>`).join('');
      const viewTabs=c.views.map((v,n)=>`<label for="${id}-v${n}" class="v${n}">${esc(L(v))}</label>`).join('');
      const imgs=c.views.map((v,vn)=>cases.map((k,cn)=>`<figure class="c${cn} v${vn}"><img src="${esc(v.src[cn])}" alt="${esc(L(v))} · ${esc(L(k))}" loading="lazy"><figcaption>${esc(es?v.note_es[cn]:v.note_en[cn])}</figcaption></figure>`).join('')).join('');
      const rules=cases.map((k,cn)=>c.views.map((v,vn)=>`.tl-cfdcompare .c${cn}:checked~.v${vn}:checked~.stage .c${cn}.v${vn}`).join(',')).join(',');
      const tabRules=[...cases.map((k,n)=>`.tl-cfdcompare .c${n}:checked~.tabs label.c${n}`),...c.views.map((v,n)=>`.tl-cfdcompare .v${n}:checked~.tabs label.v${n}`)].join(',');
      compare=`<div class="tl-cfdcompare"><style>${rules}{display:block}${tabRules}{background:var(--tl-cool);color:var(--mc-1);border-color:var(--tl-cool)}</style>
        ${radios}
        <div class="tabs"><span class="grp">${caseTabs}</span><span class="grp">${viewTabs}</span></div>
        <div class="stage">${imgs}</div>
      </div>`;
    }
    // Por dónde entra y sale el aire
    let flows='';
    if(has('flows')&&x.flows?.rows?.length){
      const f=x.flows,max=Math.max(...f.rows.flatMap(r=>r.m3h.map(Math.abs)));
      const row=r=>`<tr><th>${esc(L(r))}</th>${r.m3h.map(v=>`<td><span class="bar ${v<0?'in':'out'}"><i style="width:${(Math.abs(v)/max*100).toFixed(0)}%"></i></span><b>${v<0?(es?'entra ':'in '):(es?'sale ':'out ')}${fmt(Math.abs(v))}</b></td>`).join('')}</tr>`;
      flows=`<h4 class="tl-subhead">${es?'Por dónde entra y sale el aire (m³/h)':'Where air enters and leaves (m³/h)'}</h4>
        <div class="tl-table-wrap"><table class="tl-cfdflows"><thead><tr><th></th>${f.cases.map(k=>`<th>${esc(L(k))}</th>`).join('')}</tr></thead><tbody>${f.rows.map(row).join('')}</tbody></table></div>
        ${L({es:f.note_es,en:f.note_en})?`<p class="tl-note">${esc(es?f.note_es:f.note_en)}</p>`:''}`;
    }
    const checks=has('checks')?(x.checks||[]).map(c=>`<tr class="${c.ok===true?'ok':c.ok===false?'bad':''}"><td>${esc(L(c))}</td><td>${esc(c.meas??'—')}</td><td>${esc(c.sim??'—')}</td><td>${c.ok===true?'✓':c.ok===false?'✗':'·'}</td></tr>`).join(''):'';
    const assumptions=has('assumptions')?(x.assumptions||[]).map(a=>`<li><b>${esc((es?a.what_es:a.what_en).replace(/\.$/,''))}</b><p>${esc(L(a))}</p></li>`).join(''):'';
    const tag={done:es?'Hecho':'Done',next:es?'Ahora':'Now',todo:es?'Pendiente':'To do',ask:es?'Te lo pido':'Needs you'};
    let tuning='';
    if(has('tuning')&&x.tuning?.length){
      const li=s=>`<li class="${esc(s.status)}"><small>${tag[s.status]||''}</small><span>${esc(L(s))}</span></li>`;
      const done=x.tuning.filter(s=>s.status==='done'),open=x.tuning.filter(s=>s.status!=='done');
      const pct=Math.round(done.length/x.tuning.length*100);
      tuning=`<div class="tl-cfdprogress"><span><i style="width:${pct}%"></i></span><b>${done.length}/${x.tuning.length}</b> ${es?'hechos':'done'}</div>
        <ul class="tl-cfdtuning">${open.map(li).join('')}</ul>
        ${done.length?`<details class="tl-cfddone"><summary>${es?`Ver lo hecho (${done.length})`:`Show what is done (${done.length})`}</summary><ul class="tl-cfdtuning">${done.map(li).join('')}</ul></details>`:''}`;
    }
    return `<div class="tl-cfdstatus">
      ${has('intro')?`<p class="tl-cfd-goal"><b>${esc(es?x.version_es:x.version_en)}</b> · ${esc(es?x.summary_es:x.summary_en)}</p>`:''}
      ${openBox}${hero}${compare}${flows}
      ${checks?`<h4 class="tl-subhead">${es?'¿Acierta? Medido frente a simulado':'Does it match? Measured vs simulated'}</h4><div class="tl-table-wrap"><table class="tl-cfdchecks"><thead><tr><th>${es?'Qué se compara':'Check'}</th><th>${es?'Medido':'Measured'}</th><th>${es?'Simulado':'Simulated'}</th><th></th></tr></thead><tbody>${checks}</tbody></table></div>${(es?x.checks_note_es:x.checks_note_en)?`<p class="tl-note">${esc(es?x.checks_note_es:x.checks_note_en)}</p>`:''}`:''}
      ${assumptions?`<h4 class="tl-subhead">${es?'Supuestos del modelo':'Model assumptions'}</h4><ul class="tl-cfdassume">${assumptions}</ul>`:''}
      ${tuning?`<h4 class="tl-subhead">${es?'Hecho, en marcha y pendiente':'Done, in progress and pending'}</h4>${tuning}`:''}
    </div>`;
  }


  // ---------- Campaña con aire de fuera: ¿acierta? y sentido de los ventiladores ----------
  function cfdCampaignHtml(x,lang='es',parts='all'){
    if(!x)return '';
    const es=lang==='es';const L=o=>es?o.es:o.en;
    const has=k=>parts==='all'||parts.includes(k);
    const num=(v,dg=1)=>Number(v).toLocaleString(es?'es-ES':'en-GB',{minimumFractionDigits:dg,maximumFractionDigits:dg});
    const sgn=v=>`${v>0?'+':v<0?'−':'±'}${num(Math.abs(v))}`;
    const tone=e=>Math.abs(e)<=1.5?'ok':Math.abs(e)<=3?'warn':'bad';
    let html='';
    if(has('buttons')&&x.streams?.length){
      const lab=Object.fromEntries([...(x.validation||[]),...(x.layouts||[])].map(c=>[String(c.case).toLowerCase(),L(c)]));
      if(!lab.s04)lab.s04=es?'Sin canales (S04)':'No ducts (S04)';
      html+=`<div class="tl-cfd-open"><p>${es?'Mira el aire de cada caso en el modelo 3D, también cómo entra desde fuera de la caja:':'See the air of each case in the 3D model, including how it enters from outside the case:'}</p>${x.streams.map((s,i)=>`<button type="button"${i===0?' class="primary"':''} data-thermal-cfd="${esc(s)}">${esc(lab[s]||s.toUpperCase())}</button>`).join('')}</div>`;
    }
    if(has('validation')&&x.validation?.length){
      const card=v=>`<article class="tl-val ${tone(v.max_err_C)}">
        <header><span class="tl-val-tag ${v.kind}">${v.kind==='blind'?(es?'A ciegas':'Blind'):(es?'Predicción':'Prediction')}</span><strong>${esc(L(v))}</strong></header>
        <p class="tl-val-big"><b>${num(v.max_err_C)} °C</b> ${es?'de error máximo':'max error'}</p>
        <ul>${v.rows.map(r=>`<li class="${tone(r.err)}"><span>${esc(L(r))}</span><span class="tl-val-bar"><i style="left:50%"></i><em style="${r.err<0?`right:50%`:`left:50%`};width:${Math.min(50,Math.abs(r.err)/4*50).toFixed(1)}%"></em></span><b>${sgn(r.err)}</b></li>`).join('')}</ul>
      </article>`;
      html+=`<h4 class="tl-subhead">${es?'¿Acierta? Ajustado solo con la S04':'Does it match? Fitted on S04 only'}</h4>
        <div class="tl-vals">${x.validation.map(card).join('')}</div>
        <p class="tl-note">${es?'Barra = error de la simulación frente a lo medido (escala ±4 °C). "A ciegas": pruebas medidas que el modelo nunca vio. La memoria lleva su camino de calor por la placa.':'Bar = simulation error against the measurement (±4 °C scale). "Blind": measured tests the model never saw. RAM includes its heat path through the board.'}</p>`;
    }
    if(has('layouts')&&x.layouts?.length){
      const arrow=(dir,pos)=>{const up=(pos==='top')===(dir==='out');return `<span class="tl-fan ${pos} ${dir}" title="${pos==='top'?(es?'arriba':'top'):(es?'abajo':'bottom')}: ${dir==='in'?(es?'mete':'intake'):(es?'saca':'exhaust')}">${up?'↑':'↓'}</span>`};
      const delta=(v,lab)=>`<li class="${v<=-0.5?'ok':v>=0.5?'bad':''}"><span>${lab}</span><b>${v===0?'=':sgn(v)} °C</b></li>`;
      const card=c=>{const base=c.case==='s07';return `<article class="tl-layout${base?' base':''}">
        <div class="tl-case-icon">${arrow(c.top,'top')}<i></i>${arrow(c.bottom,'bottom')}</div>
        <div><strong>${esc(L(c))}</strong>
        ${base?`<ul class="tl-layout-d"><li><span>${es?'Gráfica':'GPU'}</span><b>${num(c.gpu)} °C</b></li><li><span>${es?'Procesador':'CPU'}</span><b>${num(c.cpu)} °C</b></li><li><span>${es?'Placa':'Board'}</span><b>${num(c.board)} °C</b></li></ul>`
          :`<ul class="tl-layout-d">${delta(c.d_gpu,es?'Gráfica':'GPU')}${delta(c.d_cpu,es?'Procesador':'CPU')}${delta(c.d_board,es?'Placa':'Board')}</ul>`}
        <small>${es?'Aire por la caja':'Air through the case'} ${num(c.through_m3h,0)} m³/h · ${es?'entra a la gráfica a':'GPU intake air'} ${num(c.gpu_inlet_C)} °C</small></div>
      </article>`};
      html+=`<h4 class="tl-subhead">${es?'¿Y si damos la vuelta a los ventiladores de caja?':'What if the case fans were reversed?'}</h4>
        <div class="tl-layouts">${x.layouts.map(card).join('')}</div>
        ${(es?x.layouts_note_es:x.layouts_note_en)?`<p class="tl-note">${esc(es?x.layouts_note_es:x.layouts_note_en)}</p>`:''}`;
    }
    if(has('findings')&&x.findings?.length){
      html+=`<h4 class="tl-subhead">${es?'Lo que sale de la campaña':'What the campaign shows'}</h4><div class="tl-findings">${x.findings.map(f=>`<article class="${esc(f.tone||'')}"><strong>${esc(es?f.title_es:f.title_en)}</strong><p>${esc(es?f.detail_es:f.detail_en)}</p></article>`).join('')}</div>`;
    }
    return html?`<div class="tl-cfdcampaign">${html}</div>`:'';
  }

  // ---------- Modelo final: CFD + modelo dinámico, con sus pruebas a ciegas ----------
  function traceSvg(tr,es){
    const W=640,H=230,L=34,R=8,T=10,B=26,t1=tr.t_s[tr.t_s.length-1]||4260;
    const lo=20,hi=90,x=t=>L+(t/t1)*(W-L-R),y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
    const path=k=>tr[k].map((v,i)=>`${i?'L':'M'}${x(tr.t_s[i]).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    // franjas de carga (gráfica, procesador, las dos)
    let bands='',cur=null,start=0;
    const close=end=>{if(cur&&['gpu','cpu','combined'].includes(cur))bands+=`<rect class="b-${cur}" x="${x(start).toFixed(1)}" y="${T}" width="${(x(end)-x(start)).toFixed(1)}" height="${H-T-B}"></rect><text class="bl" x="${((x(start)+x(end))/2).toFixed(1)}" y="${T+12}">${cur==='gpu'?(es?'gráfica':'GPU'):cur==='cpu'?(es?'procesador':'CPU'):(es?'las dos':'both')}</text>`};
    tr.phase.forEach((p,i)=>{if(p!==cur){close(tr.t_s[i]);cur=p;start=tr.t_s[i]}});close(t1);
    const grid=[30,50,70,90].map(v=>`<line class="g" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"></line><text class="ax" x="${L-4}" y="${y(v)+3}">${v}</text>`).join('');
    const ticks=[0,15,30,45,60,71].map(mn=>`<text class="ax" text-anchor="${mn===71?'end':mn===0?'start':'middle'}" x="${x(Math.min(mn*60,t1))}" y="${H-8}">${mn} min</text>`).join('');
    return `<svg class="tl-trace" viewBox="0 0 ${W} ${H}" role="img" aria-label="${es?'Temperatura medida y predicha':'Measured and predicted temperature'}">${bands}${grid}${ticks}
      <path class="m gpu" d="${path('gpu_meas')}"></path><path class="p gpu" d="${path('gpu_pred')}"></path>
      <path class="m cpu" d="${path('cpu_meas')}"></path><path class="p cpu" d="${path('cpu_pred')}"></path></svg>`;
  }
  function finalModelHtml(x,lang='es',parts='all',uid='fm'){
    if(!x)return '';
    const es=lang==='es',L=o=>es?o.es:o.en;
    const has=k=>parts==='all'||parts.includes(k);
    const n=(v,d=1)=>Number(v).toLocaleString(es?'es-ES':'en-GB',{minimumFractionDigits:d,maximumFractionDigits:d});
    const sg=v=>`${v>0?'+':v<0?'−':'±'}${n(Math.abs(v))}`;
    const tone=e=>Math.abs(e)<=1.5?'ok':Math.abs(e)<=3?'warn':'bad';
    let html='';
    if(has('intro')){
      html+=`<p class="tl-cfd-goal">${esc(es?x.summary_es:x.summary_en)}</p>`;
      if(x.kpis?.length)html+=`<ul class="tl-cfdkpis solo">${x.kpis.map(k=>`<li><strong>${esc(k.value)}</strong><span>${esc(L(k))}</span></li>`).join('')}</ul>`;
    }
    if(has('models')&&x.models?.length){
      html+=`<h4 class="tl-subhead">${es?'Los dos modelos y cómo se han comprobado':'The two models and how they were checked'}</h4><div class="tl-fm-models">${x.models.map(md=>`<article class="${esc(md.tone||'ok')}">
        <header><strong>${esc(es?md.name_es:md.name_en)}</strong><b>${esc(es?md.verdict_es:md.verdict_en)}</b></header>
        <p>${esc(es?md.what_es:md.what_en)}</p>
        <ul>${(md.errors||[]).map(e=>`<li class="${tone(e.value_C)}"><span>${esc(L(e))}</span><b>${n(e.value_C)} °C</b></li>`).join('')}</ul>
      </article>`).join('')}</div>`;
    }
    if(has('coupling')&&x.coupling?.rows?.length){
      const c=x.coupling,keys=c.keys||['GPU','CPU','VRM','CHIPSET','BOARD','RAM'];
      const lab={GPU:es?'Gráfica':'GPU',CPU:es?'Procesador':'CPU',VRM:'VRM',CHIPSET:'Chipset',BOARD:es?'Placa':'Board',RAM:es?'Memoria':'RAM'};
      html+=`<h4 class="tl-subhead">${es?'Cada carga por separado: ¿cuánto calienta una pieza a la otra?':'Each load on its own: how much does one part heat the other?'}</h4>
        <div class="tl-table-wrap"><table class="tl-fm-coupling"><thead><tr><th>${es?'Prueba y fase':'Test and phase'}</th>${keys.map(k=>`<th>${lab[k]}</th>`).join('')}</tr></thead><tbody>
        ${c.rows.map(r=>{const by=Object.fromEntries(r.rows.map(q=>[q.id,q]));return `<tr class="${r.role==='calib'?'calib':''}"><th>${esc(L(r))}<small>${r.role==='calib'?(es?'calibra · ':'calibrates · '):''}${es?'gráfica':'GPU'} ${n(r.gpu_W,0)} W · ${es?'procesador':'CPU'} ${n(r.cpu_W,0)} W</small></th>${keys.map(k=>by[k]?`<td class="${tone(by[k].err)}" title="${es?'medido':'measured'} ${n(by[k].meas)} · ${es?'predicho':'predicted'} ${n(by[k].pred)}"><b>${sg(by[k].err)}</b><small>${n(by[k].meas)} °C</small></td>`:`<td class="na">—</td>`).join('')}</tr>`}).join('')}
        </tbody></table></div>${(es?c.note_es:c.note_en)?`<p class="tl-note">${esc(es?c.note_es:c.note_en)}</p>`:''}`;
    }
    if(has('dynamic')&&x.dynamic?.sessions?.length){
      const d=x.dynamic,id=`dyn-${uid}-${lang}`;
      const radios=d.sessions.map((s,i)=>`<input type="radio" name="${id}" id="${id}-${i}" class="s${i}"${i===d.sessions.length-1?' checked':''}>`).join('');
      const tabs=d.sessions.map((s,i)=>`<label for="${id}-${i}" class="s${i}">${esc(L(s))}<small>${s.role==='fit'?(es?'ajuste':'fit'):(es?'a ciegas':'blind')}</small></label>`).join('');
      const stages=d.sessions.map((s,i)=>`<figure class="s${i}">${traceSvg(s.trace,es)}<figcaption><span class="k gpu">${es?'Gráfica':'GPU'}: ${n(s.gpu_rmse)} °C</span><span class="k cpu">${es?'Procesador':'CPU'}: ${n(s.cpu_rmse)} °C</span><span class="k leg"><i class="m"></i>${es?'medido':'measured'} <i class="p"></i>${es?'modelo':'model'}</span></figcaption></figure>`).join('');
      const rules=d.sessions.map((s,i)=>`.tl-dyn .s${i}:checked~.stage figure.s${i}{display:block}.tl-dyn .s${i}:checked~.tabs label.s${i}{background:var(--tl-cool);color:var(--mc-1);border-color:var(--tl-cool)}`).join('');
      html+=`<h4 class="tl-subhead">${es?'El modelo dinámico, segundo a segundo (71 min por prueba)':'The dynamic model, second by second (71 min per test)'}</h4>
        <div class="tl-dyn"><style>${rules}</style>${radios}<div class="tabs">${tabs}</div><div class="stage">${stages}</div></div>
        ${(es?d.note_es:d.note_en)?`<p class="tl-note">${esc(es?d.note_es:d.note_en)}</p>`:''}`;
    }
    if(has('budget')&&x.budget?.length){
      html+=`<h4 class="tl-subhead">${es?'¿Cuánto se puede fiar uno? De dónde sale el error':'How far can it be trusted? Where the error comes from'}</h4><ul class="tl-fm-budget">${x.budget.map(b=>`<li><b>${esc(b.value)}</b><span>${esc(L(b))}</span></li>`).join('')}</ul>`;
    }
    return html?`<div class="tl-fm">${html}</div>`:'';
  }

  // ---------- ¿Y si…? Escenarios sobre el montaje actual ----------
  function whatifHtml(x,lang='es',uid='wi'){
    if(!x?.rows?.length)return '';
    const es=lang==='es',L=o=>es?o.es:o.en;
    const n=(v,d=1)=>Number(v).toLocaleString(es?'es-ES':'en-GB',{minimumFractionDigits:d,maximumFractionDigits:d});
    const sg=(v,d=1)=>Math.abs(v)<(d?0.05:0.5)?'=':`${v>0?'+':'−'}${n(Math.abs(v),d)}`;
    const base=x.rows.find(r=>r.id==='s07');
    const groups=[['all',es?'Todos':'All'],...(x.groups||[]).map(g=>[g.id,L(g)])];
    const id=`wi-${uid}-${lang}`;
    const verdict={yes:es?'Merece la pena':'Worth it',quiet:es?'Igual y más silencioso':'Same, but quieter',meh:es?'Casi igual':'About the same',no:es?'Peor':'Worse'};
    const bar=(v,max)=>{const w=Math.min(50,Math.abs(v)/max*50);return `<span class="tl-wi-bar"><i></i><em class="${Math.abs(v)<max/12?'':v<0?'ok':'bad'}" style="${v<0?'right:50%':'left:50%'};width:${w.toFixed(1)}%"></em></span>`};
    const card=r=>{
      if(r.id==='s07')return `<article class="tl-wi base"><header><strong>${esc(L(r))}</strong><span class="tl-verdict">${es?'Referencia':'Reference'}</span></header>
        <ul><li><span>${es?'Gráfica':'GPU'}</span><b>${n(r.gpu)} °C · ${n(r.gpu_rpm,0)} rpm</b></li><li><span>${es?'Procesador':'CPU'}</span><b>${n(r.cpu)} °C</b></li><li><span>${es?'Placa (VRM)':'Board (VRM)'}</span><b>${n(r.vrm)} °C</b></li><li><span>${es?'Memoria':'RAM'}</span><b>${n(r.ram)} °C</b></li></ul>
        <small>${es?'Aire que cruza la caja':'Air through the case'} ${n(r.through_m3h,0)} m³/h</small></article>`;
      return `<article class="tl-wi v-${esc(r.verdict)} g-${esc(r.group)}">
        <header><strong>${esc(L(r))}</strong><span class="tl-verdict">${verdict[r.verdict]||''}</span></header>
        <ul>
          <li><span>${es?'Gráfica':'GPU'}</span>${bar(r.d_gpu,3)}<b>${sg(r.d_gpu)} °C</b></li>
          <li><span>${es?'Su ventilador':'Its fan'}</span>${bar(r.d_gpu_rpm,120)}<b>${sg(r.d_gpu_rpm,0)} rpm</b></li>
          <li><span>${es?'Procesador':'CPU'}</span>${bar(r.d_cpu,3)}<b>${sg(r.d_cpu)} °C</b></li>
          <li><span>${es?'Placa (VRM)':'Board (VRM)'}</span>${bar(r.d_vrm,3)}<b>${sg(r.d_vrm)} °C</b></li>
          <li><span>${es?'Memoria':'RAM'}</span>${bar(r.d_ram,3)}<b>${sg(r.d_ram)} °C</b></li>
        </ul>
        ${(es?r.note_es:r.note_en)?`<p>${esc(es?r.note_es:r.note_en)}</p>`:''}
        <small>${es?'Aire que cruza la caja':'Air through the case'} ${n(r.through_m3h,0)} m³/h${base?` (${sg(r.through_m3h-base.through_m3h,0)})`:''}</small>
      </article>`;
    };
    const rules=groups.map(([g],i)=>i?`.tl-whatif .f${i}:checked~.grid .tl-wi:not(.g-${g}):not(.base){display:none}`:'').join('')+groups.map(([g],i)=>`.tl-whatif .f${i}:checked~.tabs label.f${i}`).join(',')+'{background:var(--tl-cool);color:var(--mc-1);border-color:var(--tl-cool)}';
    const order={yes:0,quiet:1,meh:2,no:3};
    const rows=[...x.rows].sort((a,b)=>(a.id==='s07'?-1:b.id==='s07'?1:((order[a.verdict]??3)-(order[b.verdict]??3))||((a.score??0)-(b.score??0))));
    return `${(es?x.recommendation_es:x.recommendation_en)?`<div class="tl-wi-reco"><strong>${es?'Recomendación':'Recommendation'}</strong><p>${esc(es?x.recommendation_es:x.recommendation_en)}</p></div>`:''}
      <div class="tl-whatif"><style>${rules}</style>
      ${groups.map(([g],i)=>`<input type="radio" name="${id}" id="${id}-${i}" class="f${i}"${i===0?' checked':''}>`).join('')}
      <div class="tabs">${groups.map(([g,lab],i)=>`<label for="${id}-${i}" class="f${i}">${esc(lab)}</label>`).join('')}</div>
      <div class="grid">${rows.map(card).join('')}</div></div>
      ${(es?x.note_es:x.note_en)?`<p class="tl-note">${esc(es?x.note_es:x.note_en)}</p>`:''}`;
  }

  // ---------- Slides ----------
  function slides(m,data){
    const s=m.story;
    const list=[];
    const add=(id,label,html,extra='')=>list.push({id,label,html,extra});
    const phaseStrip=m.phases.map((phase,index)=>`<li class="${phase.status}"><i>${phase.status==='done'?'✓':index+1}</i><span>${esc(phase.title.es)}</span></li>`).join('');
    const currentPhase=m.phases[m.current];

    add('portada','Portada',`
      <div class="dk-cover">
        <div>
          <p class="dk-kicker">Thermal Lab · Fractal Terra</p>
          <h2 class="dk-title">${esc(s.question_es)}</h2>
          <p class="dk-lead">${esc(s.one_liner_es)}</p>
          <ol class="dk-phases">${phaseStrip}</ol>
          <p class="dk-meta">${currentPhase?`Ahora: <b>fase ${m.current+1} de ${m.phases.length} · ${esc(currentPhase.title.es)}</b> · `:''}actualizado el ${dateEs(m.updated)}</p>
        </div>
        ${caseArt()}
      </div>`,'dk-s-cover');

    const timeline=(s.timeline||[]).map((item,index,all)=>{
      const newDate=index===0||all[index-1].date!==item.date;
      return `<li class="${index===all.length-1?'last':''}">
        <time ${newDate?'':'class="same"'}>${newDate?dateEs(item.date,{day:'numeric',month:'short'}):''}</time>
        <i>${icon(item.kind)}</i>
        <div><strong>${esc(item.title)}</strong><p>${esc(item.detail)}</p></div>
      </li>`;
    }).join('');
    add('camino','Lo que hemos hecho',`
      <p class="dk-kicker">El camino hasta hoy</p>
      <h2 class="dk-h">Lo que hemos ido haciendo</h2>
      <ol class="dk-timeline">${timeline}</ol>`);

    const HEAT_ES={GPU:'Gráfica',CPU:'Procesador',PSU:'Fuente',BOARD:'Placa y resto'};
    const bulbs=Math.round(m.heatTotal/100);
    const segs=m.heatSources.map(source=>`<span class="dk-heat-${source.id.toLowerCase()}" style="--w:${source.W/m.heatTotal*100}%"><b>${esc(HEAT_ES[source.id]||source.label)}</b>${num(source.W)} W</span>`).join('');
    add('reto','El reto',`
      <p class="dk-kicker">El reto</p>
      <h2 class="dk-h">Mucho calor en muy poco sitio</h2>
      <div class="dk-split">
        <div class="dk-big">
          <strong>${num(m.heatTotal)}<small> W</small></strong>
          <p>de calor a plena carga, dentro de una caja de <b>${num(m.volume,1)} litros</b> (como una caja de zapatos).</p>
          <div class="dk-bulbs" aria-label="${bulbs} bombillas">${Array.from({length:bulbs},()=>'<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 2a9 9 0 0 0-5 16.5V23h10v-4.5A9 9 0 0 0 12 2z"/><path d="M8 26h8M9 29h6"/></svg>').join('')}</div>
          <p class="dk-muted">Es como tener <b>${bulbs} bombillas antiguas de 100 W</b> encendidas ahí dentro. Todo ese calor tiene que salir por unas rejillas.</p>
        </div>
        <div>
          <p class="dk-label">¿Quién calienta?</p>
          <div class="dk-heatbar">${segs}</div>
          <ul class="dk-heat-legend">${m.heatSources.map(source=>`<li><i class="dk-heat-${source.id.toLowerCase()}"></i>${esc(HEAT_ES[source.id]||source.label)} <b>${num(source.W)} W</b></li>`).join('')}</ul>
          <p class="dk-muted">La tarjeta gráfica pone dos de cada tres vatios. Por eso casi todo el estudio gira alrededor de ella.</p>
        </div>
      </div>`);

    add('medido','Lo que hemos medido',`
      <p class="dk-kicker">Lo que hemos medido · ${m.tests} pruebas</p>
      <h2 class="dk-h">¿Cuánto se calienta de verdad?</h2>
      <div class="dk-thermos">
        ${thermometer('Procesador',m.cpuPeak,100,m.cpuLimit,m.ambient,m.cpuLimit?`Pico con esfuerzo máximo. Le quedan <b>${deg(m.cpuLimit-m.cpuPeak)}</b> hasta su límite.`:'Pico con esfuerzo máximo.')}
        ${thermometer('Tarjeta gráfica',m.gpuPeak,100,null,m.ambient,`Pico gastando unos <b>${num(m.gpuPower)} W</b> durante minuto y medio.`)}
        <div class="dk-howtest">
          <p class="dk-label">Así es cada prueba</p>
          <svg viewBox="0 0 260 120" class="dk-step" aria-label="Reposo, esfuerzo y enfriado">
            <path d="M10 96H70C95 96 100 30 130 26S170 24 180 24C200 24 205 92 250 94" class="dk-step-line"/>
            <line x1="70" y1="10" x2="70" y2="108" class="dk-step-mark"/><line x1="180" y1="10" x2="180" y2="108" class="dk-step-mark"/>
            <text x="40" y="116" text-anchor="middle">reposo</text><text x="125" y="116" text-anchor="middle">esfuerzo</text><text x="215" y="116" text-anchor="middle">enfriado</text>
          </svg>
          <p class="dk-muted">Se apunta cada segundo la temperatura, el consumo y la velocidad de los ventiladores. Con las dos a la vez (${num(m.combinedPower)} W): procesador ${deg(m.combinedCpu)}, gráfica ${deg(m.combinedGpu)}.</p>
        </div>
      </div>`);

    add('metodo','Cómo lo estudiamos',`
      <p class="dk-kicker">El método</p>
      <h2 class="dk-h">Primero entender, luego tocar</h2>
      <div class="dk-split">
        <figure class="dk-loop">
          <svg viewBox="0 0 300 300" role="img" aria-label="Ciclo: medir, entender, predecir, comprobar">
            <circle cx="150" cy="150" r="104" class="dk-loop-ring"/>
            ${[['Medir',150,46],['Entender',254,150],['Predecir',150,254],['Comprobar',46,150]].map(([t,x,y],i)=>`<g class="dk-loop-node n${i}"><circle cx="${x}" cy="${y}" r="42"/><text x="${x}" y="${y+5}" text-anchor="middle">${t}</text></g>`).join('')}
            <text x="150" y="146" text-anchor="middle" class="dk-loop-c">y vuelta</text><text x="150" y="166" text-anchor="middle" class="dk-loop-c">a empezar</text>
          </svg>
        </figure>
        <div>
          <p class="dk-label">El modelo, explicado con agua</p>
          <svg viewBox="0 0 420 170" class="dk-water" role="img" aria-label="El calor es como agua: un grifo llena el depósito del chip, pasa al del disipador y sale por un desagüe que abre el ventilador">
            <path d="M14 30h46v16" class="dk-w-pipe"/><path d="M60 46v14" class="dk-w-drop"/>
            <rect x="30" y="66" width="80" height="80" rx="8" class="dk-w-tank"/><rect x="33" y="96" width="74" height="47" rx="5" class="dk-w-water hot"/>
            <path d="M110 128h90" class="dk-w-pipe"/>
            <rect x="200" y="66" width="80" height="80" rx="8" class="dk-w-tank"/><rect x="203" y="110" width="74" height="33" rx="5" class="dk-w-water"/>
            <path d="M280 136h50v24" class="dk-w-pipe wide"/>
            <circle cx="305" cy="136" r="12" class="dk-w-valve"/>
            <text x="37" y="22" class="dk-w-t">grifo = consumo (W)</text>
            <text x="70" y="164" text-anchor="middle" class="dk-w-t">chip</text>
            <text x="240" y="164" text-anchor="middle" class="dk-w-t">disipador + aire</text>
            <text x="305" y="106" text-anchor="middle" class="dk-w-t cool">ventilador</text>
            <text x="418" y="140" text-anchor="end" class="dk-w-t">al cuarto</text>
            <path d="M350 152h20" class="dk-w-arrow"/>
          </svg>
          <p class="dk-muted">El consumo es un grifo que llena de calor el chip. El calor pasa al disipador y sale a la habitación; el ventilador abre más o menos el desagüe. Con solo <b>cuatro números</b> (lo grandes que son los depósitos y lo anchas que son las tuberías) se predice la temperatura.</p>
        </div>
      </div>`);

    const grade=model=>{
      const plain=model.plain_es||{title:model.name,verdict:model.decision,tone:'old',why:model.authority};
      const rmse=Array.isArray(model.validation_rmse_C)?Math.max(...model.validation_rmse_C):model.validation_rmse_C;
      return `<article class="dk-grade ${plain.tone}"><span class="dk-stamp">${esc(plain.verdict)}</span><strong>${esc(plain.title)}</strong><p>${esc(plain.why)}</p>${rmse!=null?`<small>error en el examen: ±${deg(rmse,1)}</small>`:''}</article>`;
    };
    const order={ok:0,old:1,no:2};
    const gradeList=[...m.models].sort((a,b)=>(order[a.plain_es?.tone]??3)-(order[b.plain_es?.tone]??3)).map(grade).join('');
    const plot=m.gpuModel?.validation_plot;
    add('modelos','¿Acierta?',`
      <p class="dk-kicker">El examen</p>
      <h2 class="dk-h">Cada modelo se examina con una prueba que no ha visto</h2>
      <div class="dk-exam">
        <div class="dk-grades">${gradeList}</div>
        ${plot?`<figure class="dk-plot"><img src="${esc(plot)}" alt="Prueba de la gráfica: la temperatura medida y la predicha casi se superponen" loading="lazy"><figcaption><b>El aprobado:</b> línea continua = medido, discontinua = lo que predijo el modelo sin haber visto esta prueba.</figcaption></figure>`:''}
      </div>`);

    const lo=Math.min(m.baseline,...m.ideas.map(i=>i.gpu_peak_model_low_C))-1;
    const hi=Math.max(m.baseline,...m.ideas.map(i=>i.gpu_peak_model_high_C))+0.5;
    const pos=t=>(t-lo)/(hi-lo)*100;
    const signed=delta=>Math.abs(delta)<0.05?'0':`${delta>0?'+':'−'}${num(Math.abs(delta),1)}`;
    const conf=c=>c.startsWith('medium-low')?'low':c.startsWith('low')?'low':c.startsWith('medium')?'mid':'high';
    const rows=m.ideas.map(idea=>`<li class="c-${conf(idea.evidence_confidence)}">
      <span class="dk-idea-name">${esc(idea.plain_es?.title||idea.physical_change)}<small>${esc(idea.plain_es?.detail||idea.hypothesis)}</small></span>
      <span class="dk-idea-track"><i style="left:${pos(idea.gpu_peak_model_low_C)}%;width:${Math.max(1.5,pos(idea.gpu_peak_model_high_C)-pos(idea.gpu_peak_model_low_C))}%"></i></span>
      <b>${signed(idea.gpu_peak_model_high_C-m.baseline)} a ${signed(idea.gpu_peak_model_low_C-m.baseline)}</b>
    </li>`).join('');
    if(!s.ideas_next)add('ideas','Qué cambio vale',`
      <p class="dk-kicker">Ideas ordenadas por el modelo</p>
      <h2 class="dk-h">¿Qué cambio merece la pena?</h2>
      <div class="dk-ideas" style="--base:${pos(m.baseline)}%">
        <div class="dk-ideas-head"><span>Idea</span><span>temperatura máxima de la gráfica (más a la izquierda = mejor)</span><span>cambio, °C</span></div>
        <div class="dk-ideas-today"><span></span><span class="dk-idea-track"><em>hoy ${deg(m.baseline,1)}</em></span><span></span></div>
        <ol>${rows}</ol>
      </div>
      ${m.best?`<p class="dk-callout">La candidata es <b>${esc(m.best.plain_es?.title||m.best.physical_change)}</b>: podría bajar entre ${deg(Math.max(0,m.baseline-m.best.gpu_peak_model_high_C),0)} y ${deg(m.baseline-m.best.gpu_peak_model_low_C,0)}. Son rangos, no promesas: hasta medirlo no se sabe.</p>`:''}`);

    const width=520,height=220,left=40,right=14,top=14,bottom=34,xMax=200,yMax=40;
    const x=flow=>left+flow/xMax*(width-left-right);
    const y=delta=>top+(1-Math.min(delta,yMax)/yMax)*(height-top-bottom);
    const pts=[];for(let flow=m.heatInCase/(m.wPerM3h*yMax);flow<=xMax;flow+=2)pts.push(`${x(flow).toFixed(1)},${y(m.rise(flow)).toFixed(1)}`);
    const dot=(flow,label,cls)=>`<line x1="${x(flow)}" y1="${y(m.rise(flow))}" x2="${x(flow)}" y2="${height-bottom}" class="dk-b-mark"/><circle cx="${x(flow)}" cy="${y(m.rise(flow))}" r="6" class="dk-b-dot ${cls}"/><text x="${x(flow)+10}" y="${y(m.rise(flow))-10}" class="dk-b-label">${label}</text>`;
    add('aire','El verdadero límite',`
      <p class="dk-kicker">El verdadero límite</p>
      <h2 class="dk-h">El límite real: cuánto aire puede pasar</h2>
      <div class="dk-split">
        <div class="dk-air">
          <div class="dk-air-row"><span>Habitación</span><strong>${deg(m.ambient,1)}</strong></div>
          <div class="dk-air-arrow">+${deg(m.rise(m.realistic))}</div>
          <div class="dk-air-row hot"><span>Aire dentro de la caja</span><strong>≈ ${deg(m.ambient+m.rise(m.realistic))}</strong></div>
          <p class="dk-muted">Cada metro cúbico de aire por hora solo se lleva ${num(m.wPerM3h,2)} W por grado. Para sacar ${num(m.heatInCase)} W, los ventiladores de la caja (el de abajo mete ${num(m.fanIn)} m³/h y el de arriba saca ${num(m.fanOut)} como mucho) dejan el aire al menos <b>${deg(m.rise(m.exhaust))}</b> más caliente que la habitación; con las rejillas, más cerca de <b>${deg(m.rise(m.realistic))}</b>.</p>
        </div>
        <figure class="dk-balance">
          <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Cuanto más aire pasa, menos se calienta">
            ${[0,50,100,150,200].map(f=>`<text x="${x(f)}" y="${height-bottom+18}" text-anchor="middle" class="dk-b-axis">${f}</text>`).join('')}
            ${[0,10,20,30,40].map(d=>`<line x1="${left}" x2="${width-right}" y1="${y(d)}" y2="${y(d)}" class="dk-b-grid"/><text x="${left-8}" y="${y(d)+4}" text-anchor="end" class="dk-b-axis">+${d}</text>`).join('')}
            <polyline points="${pts.join(' ')}" class="dk-b-curve"/>
            ${dot(m.realistic,'con rejillas','hot')}${dot(m.exhaust,'ventiladores a tope','cool')}
          </svg>
          <figcaption>Cuánto se calienta el aire (°C, vertical) según el aire que pasa por la caja (m³/h, horizontal).</figcaption>
        </figure>
      </div>`);

    if(s.ab_tests){
      const doneN=s.ab_tests.rows.filter(r=>r.status==='done').length;
      add('canales','Antes y después',`
        <p class="dk-kicker">Pruebas de los canales impresos · ${doneN} de ${s.ab_tests.rows.length} hechas</p>
        <h2 class="dk-h">¿Qué ha funcionado de verdad?</h2>
        ${abChart(s.ab_tests,'es')}`);
      const lessons=lessonsHtml(s.ab_tests,'es');
      if(lessons)add('lecciones','Qué enseñó cada prueba',`
        <p class="dk-kicker">Prueba a prueba</p>
        <h2 class="dk-h">Qué nos ha enseñado cada prueba</h2>
        ${lessons}`);
    }
    if(s.ideas_next){
      add('masideas','Qué más probar',`
        <p class="dk-kicker">Con lo medido hasta hoy</p>
        <h2 class="dk-h">¿Qué más se podría cambiar?</h2>
        ${ideasNextHtml(s.ideas_next,'es')}`);
    }
    if(s.cfd_status){
      if(s.cfd_status.video)add('cfdestado','El CFD hoy',`
        <p class="dk-kicker">Simulación del aire · cómo va</p>
        <h2 class="dk-h">Así se mueve el aire dentro</h2>
        ${cfdStatusHtml(s.cfd_status,'es',['hero'],'d')}`);
      if(s.cfd_status.compare)add('cfdcompara','Sin y con canales',`
        <p class="dk-kicker">Simulación del aire · antes y después</p>
        <h2 class="dk-h">Sin canales y con canales</h2>
        ${cfdStatusHtml(s.cfd_status,'es',['compare'],'d1')}`);
      if(s.cfd_campaign?.validation?.length)add('cfdcampana','Campaña del CFD',`
        <p class="dk-kicker">Simulación del aire · con el aire de fuera</p>
        <h2 class="dk-h">¿Acierta, y qué pasa si giramos los ventiladores?</h2>
        ${cfdCampaignHtml(s.cfd_campaign,'es',['validation','layouts'])}`);
      if(s.final_model){
        add('modelofinal','El modelo final',`
        <p class="dk-kicker">Simulación + medidas · el modelo final</p>
        <h2 class="dk-h">Un modelo que acierta lo que no ha visto</h2>
        ${finalModelHtml(s.final_model,'es',['intro','models'],'d')}`);
        add('acoplamiento','Cada carga por separado',`
        <p class="dk-kicker">Modelo final · gráfica y procesador por separado</p>
        <h2 class="dk-h">¿Cuánto se calientan una a la otra?</h2>
        ${finalModelHtml(s.final_model,'es',['coupling'],'d1')}`);
        if(s.final_model.dynamic)add('dinamico','Segundo a segundo',`
        <p class="dk-kicker">Modelo final · cómo se calienta y se enfría</p>
        <h2 class="dk-h">71 minutos, segundo a segundo</h2>
        ${finalModelHtml(s.final_model,'es',['dynamic','budget'],'d2')}`);
      }
      if(s.whatif)add('ysi','¿Y si…?',`
        <p class="dk-kicker">Modelo final · qué cambiar</p>
        <h2 class="dk-h">¿Y si cambiamos los ventiladores?</h2>
        ${whatifHtml(s.whatif,'es','d')}`);
      add('cfdcheck','¿Acierta el CFD?',`
        <p class="dk-kicker">Simulación del aire · comprobación</p>
        <h2 class="dk-h">¿Se parece a lo medido?</h2>
        ${cfdStatusHtml(s.cfd_status,'es',['intro','checks','flows'],'d2')}`);
    }
    if(s.cfd_plan){
      add('cfd','El CFD',`
        <p class="dk-kicker">Simulación del aire (CFD)</p>
        <h2 class="dk-h">Qué haremos con el CFD</h2>
        ${cfdPlanHtml(s.cfd_plan,'es')}`);
    }


    const conclusions=(s.conclusions||[]).map(item=>{
      const chip=metricChip(item.metric,m);
      return `<article class="dk-card ${item.tone}">${icon(item.tone)}<strong>${esc(item.title)}</strong><p>${esc(item.detail)}</p>${chip?`<small>${esc(chip)}</small>`:''}</article>`;
    }).join('');
    add('conclusiones','Conclusiones',`
      <p class="dk-kicker">Lo que sabemos hasta hoy</p>
      <h2 class="dk-h">Conclusiones</h2>
      <div class="dk-cards">${conclusions}</div>`);

    const uses=(s.uses||[]).map(item=>`<article class="dk-card use">${icon(item.icon)}<small>${esc(item.who)}</small><strong>${esc(item.title)}</strong><p>${esc(item.detail)}</p></article>`).join('');
    add('usos','Para qué sirve',`
      <p class="dk-kicker">Más allá del estudio</p>
      <h2 class="dk-h">¿Para qué puede servir?</h2>
      <div class="dk-cards">${uses}</div>`);

    if(s.research){
      const r=s.research;
      add('tesis','¿Una tesis?',`
        <p class="dk-kicker">¿Daría para una tesis?</p>
        <h2 class="dk-h">Sí como semilla, no tal cual</h2>
        <div class="dk-scale" aria-label="Nivel actual: TFM o artículo">
          <span>Proyecto personal</span><span class="on">TFM · artículo</span><span>Tesis doctoral</span>
          <i></i>
        </div>
        <p class="dk-lead small">${esc(r.verdict)}</p>
        <div class="dk-split">
          <div><p class="dk-label">Tres líneas que sí podrían ser una tesis</p><div class="dk-angles">${r.angles.map(a=>`<article><strong>${esc(a.title)}</strong><p>${esc(a.detail)}</p></article>`).join('')}</div></div>
          <div><p class="dk-label">El camino</p><ol class="dk-path">${r.path.map(p=>`<li>${esc(p)}</li>`).join('')}</ol></div>
        </div>`);
    }

    const label={done:'Hecho',next:'Siguiente',todo:'Después',later:'Más adelante'};
    const steps=(s.next_steps||[]).map((step,index)=>`<li class="${step.status}"><b>${step.status==='done'?'✓':index+1}</b><div><small>${label[step.status]||''}${step.date?` · ${dateEs(step.date,{day:'numeric',month:'short'})}`:''}</small><strong>${esc(step.title.es)}</strong><p>${esc(step.detail.es)}</p></div></li>`).join('');
    const ring=m.gate.length?m.gateDone/m.gate.length:0;
    add('pasos','Siguientes pasos',`
      <p class="dk-kicker">Siguientes pasos</p>
      <h2 class="dk-h">Qué viene ahora</h2>
      <div class="dk-next">
        <ol class="dk-steps">${steps}</ol>
        <aside class="dk-gate">
          <svg viewBox="0 0 120 120" class="dk-ring" aria-hidden="true"><circle cx="60" cy="60" r="50" class="bg"/><circle cx="60" cy="60" r="50" class="fg" style="stroke-dasharray:${(ring*314).toFixed(1)} 314"/><text x="60" y="58" text-anchor="middle">${m.gateDone}/${m.gate.length}</text><text x="60" y="78" text-anchor="middle" class="sub">listo</text></svg>
          <p class="dk-label">Para simular el aire (CFD) hace falta</p>
          <ul>${m.gate.map(item=>`<li class="${item.done?'done':''}">${esc(item.es)}</li>`).join('')}</ul>
          ${(data.geometry?.open_questions||[]).length?`<p class="dk-label">Pendiente de comprobar</p><ul class="dk-checks">${data.geometry.open_questions.map(q=>`<li><b>${esc(q.what)}</b> · ${esc(q.how)}</li>`).join('')}</ul>`:''}
        </aside>
      </div>`);
    return list;
  }

  // ---------- Deck player ----------
  let deck=null,index=0,items=[],lastFocus=null;
  function go(next){
    if(!deck||!items.length)return;
    index=Math.max(0,Math.min(items.length-1,next));
    deck.querySelectorAll('.dk-slide').forEach((slide,i)=>{
      slide.classList.toggle('active',i===index);
      slide.classList.toggle('before',i<index);
      slide.setAttribute('aria-hidden',String(i!==index));
      slide.inert=i!==index;
    });
    deck.querySelectorAll('.dk-dots button').forEach((dot,i)=>dot.setAttribute('aria-current',i===index?'step':'false'));
    deck.querySelector('.dk-count').textContent=`${index+1} / ${items.length} · ${items[index].label}`;
    deck.querySelector('[data-dk-prev]').disabled=index===0;
    deck.querySelector('[data-dk-next]').textContent=index===items.length-1?'Volver al inicio ↺':'Siguiente →';
    deck.querySelector('.dk-progress i').style.width=`${(index+1)/items.length*100}%`;
    deck.querySelector('.dk-slide.active .dk-slide-in')?.scrollTo(0,0);
  }
  function open(at=0){
    if(!deck)return;
    lastFocus=document.activeElement;
    if(typeof deck.showModal==='function')deck.showModal();else deck.setAttribute('open','');
    document.documentElement.classList.add('dk-open');
    go(at);
    deck.querySelector('[data-dk-next]').focus();
  }
  function close(){
    if(!deck)return;
    if(deck.open&&typeof deck.close==='function')deck.close();else deck.removeAttribute('open');
  }
  function bind(){
    deck.addEventListener('close',()=>{document.documentElement.classList.remove('dk-open');lastFocus?.focus?.()});
    deck.querySelector('[data-dk-close]').addEventListener('click',close);
    deck.querySelector('[data-dk-prev]').addEventListener('click',()=>go(index-1));
    deck.querySelector('[data-dk-next]').addEventListener('click',()=>go(index===items.length-1?0:index+1));
    deck.addEventListener('keydown',event=>{
      if(event.target.closest('a'))return;
      if(['ArrowRight','PageDown'].includes(event.key)||(event.key===' '&&!event.target.closest('button'))){event.preventDefault();go(index+1)}
      else if(['ArrowLeft','PageUp'].includes(event.key)){event.preventDefault();go(index-1)}
      else if(event.key==='Home'){event.preventDefault();go(0)}
      else if(event.key==='End'){event.preventDefault();go(items.length-1)}
    });
    let startX=null,startY=null;
    deck.addEventListener('touchstart',event=>{startX=event.touches[0].clientX;startY=event.touches[0].clientY},{passive:true});
    deck.addEventListener('touchend',event=>{
      if(startX===null)return;
      const dx=event.changedTouches[0].clientX-startX,dy=event.changedTouches[0].clientY-startY;
      if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4)go(index+(dx<0?1:-1));
      startX=null;
    },{passive:true});
    document.querySelectorAll('[data-open-deck]').forEach(button=>button.addEventListener('click',()=>open(Number(button.dataset.openDeck)||0)));
  }

  function buildDeck(m,data){
    deck=document.getElementById('tl-deck');
    if(!deck)return;
    items=slides(m,data);
    deck.innerHTML=`
      <header class="dk-bar">
        <span class="dk-brand">Thermal Lab · presentación</span>
        <span class="dk-count" aria-live="polite"></span>
        <button type="button" class="dk-close" data-dk-close aria-label="Cerrar la presentación">✕</button>
      </header>
      <div class="dk-progress" aria-hidden="true"><i></i></div>
      <div class="dk-stage">${items.map((item,i)=>`<section class="dk-slide ${item.extra}" aria-roledescription="diapositiva" aria-label="${i+1} de ${items.length}: ${esc(item.label)}"><div class="dk-slide-in">${item.html}</div></section>`).join('')}</div>
      <footer class="dk-nav">
        <button type="button" data-dk-prev>← Anterior</button>
        <nav class="dk-dots" aria-label="Ir a una diapositiva">${items.map((item,i)=>`<button type="button" aria-label="${i+1}: ${esc(item.label)}" data-go="${i}"></button>`).join('')}</nav>
        <button type="button" class="primary" data-dk-next>Siguiente →</button>
      </footer>`;
    deck.querySelectorAll('[data-go]').forEach(dot=>dot.addEventListener('click',()=>go(Number(dot.dataset.go))));
    if(!deck.dataset.bound){bind();deck.dataset.bound='1'}
    else if(deck.open)go(index);
  }

  // ---------- The English page reads the same phases and next steps ----------
  function renderPage(m){
    const steps=document.getElementById('tl-steps');
    if(steps&&m.phases.length){
      steps.replaceChildren(...m.phases.map((phase,i)=>{
        const li=el('li',phase.status==='todo'?'':phase.status);
        li.append(el('i',null,phase.status==='done'?'✓':String(i+1)),el('strong'),el('p'));
        li.querySelector('i').setAttribute('aria-hidden','true');
        li.querySelector('strong').textContent=phase.title.en;
        li.querySelector('p').textContent=phase.detail.en;
        return li;
      }));
    }
    const roadmap=document.getElementById('tl-roadmap');
    if(roadmap&&m.story.next_steps){
      roadmap.replaceChildren(...m.story.next_steps.map((step,i)=>{
        const li=el('li',step.status==='done'?'done':step.status==='next'?'next':'');
        const body=el('div');
        body.append(el('strong'),el('p'));
        body.querySelector('strong').textContent=step.title.en;
        body.querySelector('p').textContent=step.detail.en;
        li.append(el('b',null,step.status==='done'?'✓':String(i+1)),body);
        return li;
      }));
    }
    const gate=document.getElementById('tl-gate-list');
    if(gate&&m.gate.length){
      gate.replaceChildren(...m.gate.map(item=>{const li=el('li',item.done?'done':'');li.textContent=item.en;return li}));
    }
    const abBox=document.getElementById('tl-ab');
    if(abBox&&m.story.ab_tests)abBox.innerHTML=abChart(m.story.ab_tests,'en');
    const fill=(id,html)=>{const box=document.getElementById(id);if(box)box.innerHTML=html};
    fill('tl-ab-lessons',lessonsHtml(m.story.ab_tests,'en'));
    fill('tl-ideas-next',ideasNextHtml(m.story.ideas_next,'en'));
    fill('tl-cfd-plan',cfdPlanHtml(m.story.cfd_plan,'en'));
    fill('tl-cfd-status',cfdCampaignHtml(m.story.cfd_campaign,'en')+(m.story.cfd_campaign?.validation?.length?cfdStatusHtml({...m.story.cfd_status,flows:m.story.cfd_campaign.flows},'en',['intro','flows','assumptions','tuning']):cfdStatusHtml(m.story.cfd_status,'en')));
    if(m.story.final_model){fill('tl-final-model',finalModelHtml(m.story.final_model,'en'));const b=document.getElementById('tl-final-block');if(b)b.hidden=false}
    if(m.story.whatif){fill('tl-whatif',whatifHtml(m.story.whatif,'en','p'));const b=document.getElementById('tl-whatif-block');if(b)b.hidden=false}
    const updated=document.getElementById('tl-deck-updated');
    if(updated)updated.textContent=`Actualizada el ${dateEs(m.updated)} · ${items.length} diapositivas · ${m.current>=0?`fase ${m.current+1} de ${m.phases.length}`:''}`;
    const nextName=document.getElementById('tl-deck-next');
    const next=(m.story.next_steps||[]).find(step=>step.status==='next');
    if(nextName)nextName.textContent=next?next.title.es:'—';
  }

  function render(data){
    if(!data||!data.story)return;
    const m=metricsFrom(data);
    buildDeck(m,data);
    renderPage(m);
    document.querySelectorAll('[data-open-deck]').forEach(button=>{button.disabled=false});
  }

  window.ThermalDeck={render,open,close};
})();
