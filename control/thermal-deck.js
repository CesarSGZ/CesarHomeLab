/* Thermal Lab · presentación. Diez diapositivas, una idea en cada una, para contarlo en cinco minutos.
   Los números salen de /control/data/terra-thermal-summary.json y los dibujos son los de la página (thermal-lab.js). */
(function(){
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  let deck=null,index=0,items=[],lastFocus=null,DATA=null,lang='es';

  function slides(){
    const C=window.ThermalCharts,{n,sg,t,date}=C.kit(lang),s=DATA.story,p=s.prediction,f=s.final_model;
    const rows=Object.fromEntries(s.ab_tests.rows.map(r=>[r.id,r])),a=rows.S04,b=rows.S07;
    const gpu=b.gpu_C-a.gpu_C,fan=b.gpu_fan_pct-a.gpu_fan_pct,cpu=(b.cpu_combined_WpC/a.cpu_combined_WpC-1)*100;
    const w=Math.min(innerWidth-48,1100);
    const vs=(from,to,label)=>`<div class="dk-vs"><p>${label}</p><b>${n(from,0)}<small> °C</small></b><i aria-hidden="true"></i><b class="to">${n(to,0)}<small> °C</small></b></div>`;
    const list=[];
    const add=(label,title,html,cls='')=>list.push({label,html:`<h2>${title}</h2>${html}`,cls});

    add(t('Inicio','Start'),t('Dos canales impresos enfrían un PC de diez litros','Two printed ducts cool a ten-litre PC'),
      `<p class="dk-lead">${t('Medí, simulé el aire, imprimí dos piezas y volví a medir.','I measured, simulated the air, printed two parts and measured again.')}</p>
       <video class="dk-video" muted loop playsinline preload="none" poster="/assets/projects/thermal-cfd-poster.jpg?v=20261121" data-src="/assets/projects/thermal-cfd.mp4?v=20261121" aria-label="${t('Aire simulado dentro de la caja: entra frío por los lados y sale caliente por arriba','Simulated air inside the case: it comes in cool at the sides and leaves warm at the top')}"></video>`,'cover');
    add(t('El problema','The problem'),t('Casi 400 vatios dentro de una caja de zapatos','Almost 400 watts inside a shoebox'),
      `<div class="dk-watts"><div class="gpu" style="flex:300"><b>300 W</b><span>${t('gráfica','GPU')}</span></div><div class="cpu" style="flex:${b.cpu_combined_W}"><b>${n(b.cpu_combined_W,0)} W</b><span>${t('procesador','CPU')}</span></div></div>
       <p class="dk-lead">${t('Todo lo que gasta acaba en calor, y ese calor solo sale con el aire que cabe por unas rejillas pequeñas.','Everything it draws ends up as heat, and that heat only leaves with the air that fits through small grilles.')}</p>`);
    if(p?.air)add(t('La causa','The cause'),t('Los ventiladores respiraban su propio aire caliente','The fans were breathing their own hot air'),
      `<div class="dk-pair">${vs(p.air.S04.gpu_in,p.air.S07.gpu_in,t('Aire que llega a la gráfica','Air reaching the GPU'))}${vs(p.air.S04.cpu_in,p.air.S07.cpu_in,t('Aire que llega al procesador','Air reaching the CPU'))}</div>
       <p class="dk-lead">${t('Con la habitación a 19 °C. Cada canal une el panel con el ventilador, así que solo entra aire de fuera. Estas temperaturas del aire son simuladas.','With the room at 19 °C. Each duct joins the panel to the fan, so only outside air gets in. These air temperatures are simulated.')}</p>`);
    add(t('El resultado','The result'),t(`La gráfica baja ${n(-gpu)} °C con el ventilador más lento`,`The GPU runs ${n(-gpu)} °C cooler with a slower fan`),
      `${C.buildsHtml(s.ab_tests,lang)}<p class="dk-lead small">${t(`Su ventilador baja ${n(-fan)} puntos. El disipador del procesador saca un ${n(cpu,0)} % más de calor por grado. Medido, no simulado.`,`Its fan drops ${n(-fan)} points. The CPU cooler removes ${n(cpu,0)} % more heat per degree. Measured, not simulated.`)}</p>`);
    if(p)add(t('¿Acierta?','Does it work?'),t(`La simulación falla ${n(p.blind_rms_C)} °C en lo que no había visto`,`The simulation misses by ${n(p.blind_rms_C)} °C on tests it had not seen`),
      `<div class="dk-split"><div>${C.scatterSvg(f.coupling,lang,Math.min(w,540))}</div><div>${C.scatterKey(lang)}<p class="dk-lead small">${t('Ajustada con un montaje y puesta a prueba con otros tres. El peor fallo es de','Tuned on one build and tested on three others. The worst miss is')} ${n(p.blind_max_C)} °C.</p></div></div>`);
    const ses=f.dynamic?.sessions.find(x=>x.id==='S07');
    if(ses)add(t('En el tiempo','Over time'),t('También sigue la temperatura minuto a minuto','It also follows the temperature minute by minute'),
      `${C.traceSvg(ses.trace,lang,w)}${C.traceKey(lang)}<p class="dk-lead small">${t(`Setenta y un minutos con los dos canales. El modelo solo recibe los vatios y las vueltas de los ventiladores, y falla ${n(ses.gpu_rmse)} °C en la gráfica y ${n(ses.cpu_rmse)} °C en el procesador.`,`Seventy-one minutes with both ducts. The model only receives the watts and the fan speeds, and misses by ${n(ses.gpu_rmse)} °C on the GPU and ${n(ses.cpu_rmse)} °C on the CPU.`)}</p>`);
    if(s.whatif?.rows?.[0]?.values)add(t('Qué más ayudaría','What else would help'),t('Para enfriar más el procesador hay que darle más aire','To cool the CPU further, give it more air'),
      `${C.whatifHtml(s.whatif,lang,'CPU',6)}`);
    add(t('Un error corregido','A mistake fixed'),t('Creía que el ventilador de arriba iba a tope','I thought the top fan was running flat out'),
      `<p class="dk-lead">${t('La placa no lee bien ese ventilador y supuse 2.200 vueltas. Revisando los datos, su señal sigue a la del de abajo: lo lógico es que gire a unas 1.400.','The board does not read that fan properly and I assumed 2,200 rpm. Going back over the data, its signal follows the bottom one: about 1,400 is the logical speed.')}</p>
       <p class="dk-lead">${t(`Retiré el consejo de bajarlo y repetí las simulaciones. El modelo falla ahora algo más, ${n(p?.blind_rms_C??0)} °C en vez de ${n(p?.blind_rms_top_max_C??0)}, así que falta medir sus vueltas.`,`I withdrew the advice to slow it down and reran the simulations. The model now misses by a bit more, ${n(p?.blind_rms_C??0)} °C instead of ${n(p?.blind_rms_top_max_C??0)}, so its speed still has to be measured.`)}</p>`);
    if(p)add(t('La prueba','The test'),t(`Al parar o frenar ventiladores, el modelo acierta ${p.result.hits} de ${p.result.n}`,`With the fans stopped or slowed, the model gets ${p.result.hits} of ${p.result.n} right`),
      `${C.predictionHtml(p,lang)}<p class="dk-lead small">${t(`Predicciones escritas el ${date(p.written)}, antes de medir. La raya es lo medido: fuera de la barra clara, el modelo ha fallado.`,`Predictions written on ${date(p.written)}, before measuring. The line is the measurement: outside the pale bar, the model was wrong.`)}</p>`);
    add(t('En resumen','In short'),t('Lo que me llevo','What I take from it'),
      `<ul class="dk-take"><li>${t('Importa de dónde coge el aire cada ventilador, más que abrir la caja o girar más rápido.','Where each fan takes its air from matters more than opening the case or spinning faster.')}</li>
       <li>${t('Un termómetro solo engaña: hay que mirar también los vatios y las vueltas.','A thermometer alone misleads: watts and fan speed count too.')}</li>
       <li>${t('Una simulación vale lo que acierta en pruebas que no conocía.','A simulation is worth what it gets right on tests it did not know.')}</li></ul>`);
    return list;
  }

  function go(next){
    if(!deck||!items.length)return;
    const {t}=window.ThermalCharts.kit(lang);
    index=Math.max(0,Math.min(items.length-1,next));
    deck.querySelectorAll('.dk-slide').forEach((slide,i)=>{const on=i===index;slide.classList.toggle('active',on);slide.setAttribute('aria-hidden',String(!on));slide.inert=!on});
    deck.querySelectorAll('.dk-dots button').forEach((dot,i)=>dot.setAttribute('aria-current',i===index?'step':'false'));
    deck.querySelector('.dk-count').textContent=`${index+1} / ${items.length}`;
    deck.querySelector('[data-dk-prev]').disabled=index===0;
    deck.querySelector('[data-dk-next]').textContent=index===items.length-1?t('Volver al inicio','Back to the start'):t('Siguiente','Next');
    deck.querySelector('.dk-slide.active').scrollTo(0,0);
    const video=deck.querySelector('video');
    if(video){
      if(index===0&&deck.open&&!matchMedia('(prefers-reduced-motion: reduce)').matches){if(!video.src)video.src=video.dataset.src;video.play().catch(()=>{})}
      else video.pause();
    }
  }
  function open(at=0){
    if(!deck||!DATA)return;
    lastFocus=document.activeElement;
    paint();
    deck.showModal();
    document.documentElement.classList.add('dk-open');
    go(at);
    deck.querySelector('[data-dk-next]').focus();
  }
  const close=()=>{if(deck?.open)deck.close()};

  function bind(){
    deck.addEventListener('close',()=>{document.documentElement.classList.remove('dk-open');deck.querySelector('video')?.pause();lastFocus?.focus?.()});
    deck.addEventListener('click',event=>{
      const button=event.target.closest('button');if(!button)return;
      if('dkClose' in button.dataset)close();
      else if('dkPrev' in button.dataset)go(index-1);
      else if('dkNext' in button.dataset)go(index===items.length-1?0:index+1);
      else if(button.dataset.go)go(Number(button.dataset.go));
    });
    deck.addEventListener('keydown',event=>{
      if(['ArrowRight','PageDown'].includes(event.key)||(event.key===' '&&!event.target.closest('button,summary'))){event.preventDefault();go(index+1)}
      else if(['ArrowLeft','PageUp'].includes(event.key)){event.preventDefault();go(index-1)}
      else if(event.key==='Home'){event.preventDefault();go(0)}
      else if(event.key==='End'){event.preventDefault();go(items.length-1)}
    });
    let x=null,y=null;
    deck.addEventListener('touchstart',event=>{x=event.touches[0].clientX;y=event.touches[0].clientY},{passive:true});
    deck.addEventListener('touchend',event=>{
      if(x===null)return;
      const dx=event.changedTouches[0].clientX-x,dy=event.changedTouches[0].clientY-y;
      if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4)go(index+(dx<0?1:-1));
      x=null;
    },{passive:true});
    document.querySelectorAll('[data-open-deck]').forEach(button=>button.addEventListener('click',()=>open(Number(button.dataset.openDeck)||0)));
  }

  function paint(){
    const {t}=window.ThermalCharts.kit(lang);
    items=slides();
    deck.lang=lang;deck.setAttribute('aria-label',t('Presentación del Thermal Lab','Thermal Lab presentation'));
    deck.innerHTML=`<div class="dk-stage">${items.map((item,i)=>`<section class="dk-slide ${item.cls}" aria-label="${i+1}: ${esc(item.label)}"><div class="dk-in">${item.html}</div></section>`).join('')}</div>
      <button type="button" class="dk-close" data-dk-close aria-label="${t('Cerrar la presentación','Close the presentation')}">✕</button>
      <footer class="dk-nav"><span class="dk-count" aria-live="polite"></span>
        <nav class="dk-dots" aria-label="${t('Diapositivas','Slides')}">${items.map((item,i)=>`<button type="button" data-go="${i}" aria-label="${i+1}: ${esc(item.label)}"></button>`).join('')}</nav>
        <button type="button" data-dk-prev>${t('Anterior','Back')}</button><button type="button" class="primary" data-dk-next></button></footer>`;
  }

  window.ThermalDeck={open,close,
    setLang(next){lang=next},
    render(data){
      deck=document.getElementById('tl-deck');
      if(!deck||!data?.story||!window.ThermalCharts)return;
      DATA=data;
      if(!deck.dataset.bound){bind();deck.dataset.bound='1'}
      document.querySelectorAll('[data-open-deck]').forEach(button=>{button.disabled=false});
    }};
})();
