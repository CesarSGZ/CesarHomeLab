const navItems=[...document.querySelectorAll('.nav-item')];
const views=[...document.querySelectorAll('.view')];
const sidebar=document.querySelector('.sidebar');
const menu=document.querySelector('.menu-toggle');
const backdrop=document.querySelector('.nav-backdrop');
function setMenuOpen(open){
  sidebar.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
  backdrop.hidden=!open;
  document.body.classList.toggle('navigation-open',open);
  sidebar.inert=innerWidth<=900&&!open;
  if(open)sidebar.querySelector('.nav-item:not([hidden])')?.focus();
}
backdrop.addEventListener('click',()=>{setMenuOpen(false);menu.focus()});
document.querySelector('.nav-close').addEventListener('click',()=>{setMenuOpen(false);menu.focus()});
document.addEventListener('keydown',event=>{
  if(!sidebar.classList.contains('open'))return;
  if(event.key==='Escape'){setMenuOpen(false);menu.focus()}
  if(event.key==='Tab'){
    const focusable=[...sidebar.querySelectorAll('a,button:not([hidden])')].filter(el=>el.offsetParent!==null);
    const first=focusable[0],last=focusable.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
  }
});
addEventListener('resize',()=>{if(innerWidth>900)setMenuOpen(false);else sidebar.inert=!sidebar.classList.contains('open')});
sidebar.inert=innerWidth<=900;
let allowedViews=new Set(['overview']);
let capabilities=new Set();
let accessProfile='standard';

function showView(id,push=true){
  // Accounts without the home page land on their first section (game-only guests land on DERIVA).
  const fallback=allowedViews.has('overview')?'overview':(navItems.find(item=>allowedViews.has(item.dataset.view))?.dataset.view||'overview');
  const requested=allowedViews.has(id)?id:fallback;
  const next=document.getElementById(requested)||document.getElementById(fallback);
  views.forEach(view=>view.classList.toggle('active',view===next));
  navItems.forEach(item=>item.classList.toggle('active',item.dataset.view===next.id));
  document.getElementById('view-code').textContent=`${next.dataset.title.toUpperCase()} · ${next.dataset.code}`;
  window.dispatchEvent(new CustomEvent('homelab:view',{detail:next.id}));
  if(push)history.replaceState(null,'',`#${next.id}`);
  const menuWasOpen=sidebar.classList.contains('open');
  setMenuOpen(false);
  navItems.forEach(item=>{if(item.classList.contains('active'))item.setAttribute('aria-current','page');else item.removeAttribute('aria-current')});
  if(push){window.scrollTo({top:0,behavior:'instant'});if(menuWasOpen){next.tabIndex=-1;next.focus({preventScroll:true})}}
}

navItems.forEach(item=>item.addEventListener('click',()=>showView(item.dataset.view)));
document.querySelectorAll('[data-open]').forEach(button=>button.addEventListener('click',()=>showView(button.dataset.open)));
menu.addEventListener('click',()=>setMenuOpen(!sidebar.classList.contains('open')));

const clock=document.getElementById('system-time');
function tick(){clock.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date())+' CET'}
tick();setInterval(tick,1000);

const canvas=document.getElementById('control-grid'),ctx=canvas.getContext('2d');
function drawGrid(){const d=devicePixelRatio||1;canvas.width=innerWidth*d;canvas.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,innerWidth,innerHeight);ctx.strokeStyle='rgba(82,217,255,.12)';ctx.lineWidth=.5;for(let x=0;x<innerWidth;x+=48){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,innerHeight);ctx.stroke()}for(let y=0;y<innerHeight;y+=48){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(innerWidth,y);ctx.stroke()}}
addEventListener('resize',drawGrid);drawGrid();

let csrfToken='';

async function loadSession(){
  try{
    const response=await fetch('/control/api/session',{credentials:'same-origin',headers:{accept:'application/json'}});
    if(response.status===401){location.replace('/control/login');return null}
    if(!response.ok)return null;
    const data=await response.json();
    return data.ok?data:null;
  }catch{return null}
}

function hasCapability(capability){
  return capabilities.has(capability);
}

function applyAccess(data){
  csrfToken=data.csrfToken||'';
  allowedViews=new Set(data.access?.views||['overview']);
  capabilities=new Set(data.access?.capabilities||[]);
  accessProfile=data.access?.profile||'standard';
  const owner=accessProfile==='owner';
  const username=data.user.username;

  navItems.forEach(item=>{item.hidden=!allowedViews.has(item.dataset.view)});
  views.forEach(view=>{view.hidden=!allowedViews.has(view.id)});
  document.querySelectorAll('[data-owner-only]').forEach(element=>{element.hidden=!owner});
  document.querySelectorAll('[data-standard-only]').forEach(element=>{element.hidden=owner});
  document.querySelectorAll('[data-requires-view]').forEach(element=>{element.hidden=!allowedViews.has(element.dataset.requiresView)});
  document.querySelectorAll('[data-requires]').forEach(element=>{
    element.hidden=!hasCapability(element.dataset.requires);
  });

  document.getElementById('session-name').textContent=`${username}.`;
  document.getElementById('session-role').textContent=data.user.role.toUpperCase();
  document.getElementById('session-avatar').textContent=username
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map(part=>part[0])
    .join('')
    .slice(0,2)
    .toUpperCase()||'US';

  const overviewIntro=document.getElementById('overview-intro');
  const accessSummary=document.getElementById('access-summary');
  if(owner){
    overviewIntro.textContent='One private entry point for services, experiments and operational tools running across Cesar HomeLab.';
    accessSummary.textContent=`OWNER ACCESS · ${allowedViews.size-1} MODULES`;
  }else{
    overviewIntro.textContent='A simple, focused home. Shared tools will appear here when they are assigned to your account.';
    accessSummary.textContent='STANDARD ACCESS';
  }

  document.body.classList.remove('access-pending');
}

function renderThermalLab(data){
  window.ThermalLab?.render(data);
  window.ThermalDeck?.render(data);
}

async function loadThermalLab(){
  try{
    const response=await fetch('/control/data/terra-thermal-summary.json',{cache:'no-cache',credentials:'same-origin',headers:{accept:'application/json'}});
    if(!response.ok)throw new Error('thermal_data_unavailable');
    renderThermalLab(await response.json());
  }catch{
    document.querySelectorAll('#thermal .tl-loading').forEach(element=>{element.textContent='No se han podido cargar las medidas. Recarga la página.'});
  }
}

document.getElementById('sign-out').addEventListener('click',async()=>{
  try{
    await fetch('/control/api/auth/logout',{
      method:'POST',
      credentials:'same-origin',
      headers:{'x-csrf-token':csrfToken}
    });
  }finally{
    location.replace('/control/login');
  }
});

async function initialiseControl(){
  const session=await loadSession();
  if(!session){
    location.replace('/control/login');
    return;
  }
  applyAccess(session);
  if(allowedViews.has('doors'))window.DoorsGame?.initialise(csrfToken,session.user);
  if(allowedViews.has('deriva'))window.DerivaGame?.initialise(csrfToken,session.user);
  if(hasCapability('users:admin'))window.CuentasAdmin?.initialise(csrfToken);
  showView(location.hash.slice(1)||'overview',false);
  if(hasCapability('github:read'))window.GitHubGalaxy?.initialise();
  if(hasCapability('training:read'))window.TrainingLab?.initialise(csrfToken);
if(hasCapability('finance:read'))window.FinanceLab?.initialise(csrfToken);
  if(hasCapability('todo:read'))window.TodoLab?.initialise(csrfToken);
  if(hasCapability('mudanza:read'))window.MudanzaLab?.initialise(csrfToken);
  if(hasCapability('empleo:read'))window.EmpleoLab?.initialise(csrfToken);
  if(hasCapability('servercesar:read')){window.ServerCesarPending={csrf:csrfToken,canWake:hasCapability('servercesar:wake')};window.ServerCesar?.initialise(csrfToken,hasCapability('servercesar:wake'))}
  if(hasCapability('backtest:read')){window.BacktestLabPending=csrfToken;window.BacktestLab?.initialise(csrfToken)}
  if(hasCapability('thermal:read'))await loadThermalLab();
}

initialiseControl();
