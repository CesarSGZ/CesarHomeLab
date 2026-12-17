import { AREAS, tileKey } from '../deriva-model.js';
import * as T from '../vendor/three.module.min.js';

export const EYE_HEIGHT = 1.22;
const cyan = '#64ffe0', orange = '#ffc465', red = '#ff6255';
const color = a => '#'+a.trim.toString(16).padStart(6,'0');
const areaAt = (g,p) => AREAS[g.floor.get(tileKey(Math.round(p.x),Math.round(p.z)))?.area];
const dirs = [[1,0],[0,1],[-1,0],[0,-1]];

// The target can be outside the hull or inside a machine. Stop at the nearest reachable tile.
export function route(g,p,target) {
  const x = Math.round(p.x), z = Math.round(p.z);
  const queue = [{x,z}], seen = new Set([tileKey(x,z)]);
  let best = queue[0], min = Infinity;
  for (let i=0;i<queue.length;i++) {
    const cell = queue[i], d = (cell.x-target.x)**2+(cell.z-target.z)**2;
    if (d<min) { best=cell; min=d; if (d<0.5) break; }
    for (const [dx,dz] of dirs) {
      const nx = cell.x+dx, nz = cell.z+dz, key = tileKey(nx,nz);
      if (seen.has(key) || !g.floor.has(key)) continue;
      seen.add(key);
      if (g.walkable(nx,nz)) queue.push({x:nx,z:nz,prev:cell});
    }
  }
  const path = [];
  for (let n=best;n.prev;n=n.prev) path.push(n);
  return path.reverse();
}

export class Navigator {
  constructor() {
    this.map = document.createElement('canvas');
    this.proj = new T.Vector3();
  }
  rebuild(g) {
    this.floor = g.floor;
    const cells = [...g.floor.values()].filter(c=>Number.isFinite(c.x+c.z));
    this.rooms = [...new Set(cells.map(c=>AREAS[c.area]).filter(Boolean))];
    this.rx = Math.max(12,...cells.map(c=>Math.abs(c.x)+2));
    this.rz = Math.max(9,...cells.map(c=>Math.abs(c.z)+2));
    const m = this.map;
    m.width = this.rx*16; m.height = this.rz*16;
    const c = m.getContext('2d');
    c.translate(m.width/2,m.height/2);
    for (const {x,z,area} of cells) {
      c.fillStyle = AREAS[area] ? color(AREAS[area]) : cyan;
      c.globalAlpha = g.walkable(x,z) ? 0.32 : 0.08;
      c.fillRect(x*8-4,z*8-4,8,8);
      c.globalAlpha = 0.9;
      for (const [dx,dz] of dirs) if (!g.floor.has(tileKey(x+dx,z+dz))) {
        c.fillRect(x*8+dx*4-(dx?1:4),z*8+dz*4-(dz?1:4),dx?2:8,dz?2:8);
      }
    }
    this.next = 0;
  }
  draw(hud,w,h) {
    const g=hud.g, p=g.player.pos, c=hud.ctx, t=hud.elapsed;
    if (g.floor!==this.floor) this.rebuild(g);
    const full=g.keys.has('tab'), home=g.keys.has('shift');
    g.stage.classList.toggle('visor-map',full);
    const sin=Math.sin(hud.yaw), cos=Math.cos(hud.yaw);
    const zone=areaAt(g,p) || {name:'Cubierta exterior',trim:0x9fe5ff};
    let closest=null, dist=Infinity, aimed=null, depth=Infinity;
    const enemies=this.contacts ||= [];
    enemies.length=0;
    for (const e of g.enemies) {
      if (e.hp<=0 || e.under || e.vis<0.5 || e.leapT>0) continue;
      enemies.push(e);
      const x=e.pos.x-p.x,z=e.pos.z-p.z,d=x*x+z*z;
      const score=d+(e.state==='approach'?10000:0);
      if (score<dist) { closest=e; dist=score; }
      const f=-x*sin-z*cos, radius=e.def.radius*e.scale;
      if (f>0 && f<depth && f<12 && Math.abs(x*cos-z*sin)<radius+0.12 && e.state!=='approach' &&
          EYE_HEIGHT+Math.tan(hud.pitch)*f<Math.max(1.25,3*radius) && EYE_HEIGHT+Math.tan(hud.pitch)*f>0) { aimed=e; depth=f; }
    }
    const mono=home?null:g.mono.list.reduce((a,b)=>!a || b.beat<a.beat?b:a,null);
    const foe=home || mono ? null : closest;
    const destination=foe ? areaAt(g,foe.pos) || AREAS[g.hatches.get(foe.breach)?.def.area] : AREAS.core;
    const target=mono || foe?.pos || {x:0,z:0}, tint=mono?'#ff8fd1':foe ? orange : cyan;
    if (t>=this.next || t<this.next-0.4 || home!==this.home) {
      this.next=t+0.36;
      this.home=home;
      this.path=route(g,p,target);
    }
    const path=this.path;
    if (path.length && path[0].x===Math.round(p.x) && path[0].z===Math.round(p.z)) path.shift();
    c.save();
    c.shadowColor='#000'; c.shadowBlur=4;
    const text=(s,x,y,ink,size=12,max=w)=>{
      c.fillStyle=ink; c.font='bold '+size+'px "Chakra Petch",sans-serif';
      c.fillText(s,x,y,max);
    };
    const width=Math.min(340,w*0.39);
    c.fillStyle='#061521d9';c.fillRect(-width/2,-h/2+12,width,55);
    c.fillStyle=color(zone);c.fillRect(-width/2,-h/2+12,3,55);
    const bearing=(Math.round(-hud.yaw*180/Math.PI)%360+360)%360;
    text(zone.name.toUpperCase(),0,-h/2+34,color(zone),16,width-12);
    text(['N','NE','E','SE','S','SO','O','NO'][Math.round(bearing/45)%8]+'   '+String(bearing).padStart(3,'0')+'°     /     '+(mono?'MONOLITO':foe?'CONTACTO':'REACTOR')+'  '+Math.round(Math.hypot(target.x-p.x,target.z-p.z))+' m',0,-h/2+55,'#e1efff',12,width-12);
    if (mono && !full) text('LATIDO EN '+Math.ceil(mono.beat)+' s    /    ACÉRCATE',0,-h/2+84,tint,12);
    if (!full) {
      if (hud.aim>0.5) {
        const d=hud.point(14).distanceTo(p);
        text('SUELO   '+d.toFixed(1)+' m',0,89,cyan,11);
      }
      if (aimed) {
        text(aimed.def.name,0,-45,'#fff',13);
        c.fillStyle='#230f16';c.fillRect(-50,-37,100,4);
        c.fillStyle=red;c.fillRect(-50,-37,100*aimed.hp/aimed.maxHp,4);
      }
      const step=path[Math.min(2,path.length-1)] || target;
      const dx=step.x-p.x,dz=step.z-p.z;
      const angle=Math.atan2(dx*cos-dz*sin,-dx*sin-dz*cos);
      if (Math.abs(angle)>0.59 && (foe || path.length>1)) {
        c.save(); c.rotate(angle); text('▲',0,-h*0.22,tint,23); c.restore();
      }
      for (let i=0;i<Math.min(path.length,10);i++) {
        const node=path[i], v=this.proj.set(node.x,0.12,node.z).project(hud.eye);
        if (v.z>1 || v.z<0 || Math.abs(v.x)>0.95 || v.y>0.42 || v.y< -0.8) continue;
        if (v.y< -0.15 && v.x>0.2-hud.aim*0.39) continue;
        c.globalAlpha=0.36+0.6*(((t*2-i/5)%1+1)%1);
        text('◆',v.x*w/2,-v.y*h/2,tint,Math.max(8,19-i));
      }
      c.globalAlpha=1;
    }
    const mw=full?w*0.77:Math.min(190,w*0.215), mh=full?h*0.65:mw*0.86;
    const k=full?Math.min(mw/(2*this.rx),mh/(2*this.rz)):mw/29;
    c.translate(full?0:w/2-mw/2-16,full?0:-h/2+mh/2+16);
    c.shadowBlur=0;
    c.fillStyle='#03101bed';c.fillRect(-mw/2,-mh/2,mw,mh+37);
    c.strokeStyle='#4b8995';c.strokeRect(-mw/2,-mh/2,mw,mh);
    c.save();c.beginPath();c.rect(-mw/2,-mh/2,mw,mh);c.clip();
    if (!full) c.translate(-p.x*k,-p.z*k);
    c.drawImage(this.map,-this.rx*k,-this.rz*k,this.rx*2*k,this.rz*2*k);
    c.strokeStyle=tint;c.lineWidth=2;c.beginPath();c.moveTo(p.x*k,p.z*k);
    for (const n of path) c.lineTo(n.x*k,n.z*k);
    c.stroke();
    for (const m of g.mono.list) text('◆',m.x*k,m.z*k+5,'#ff8fd1',16);
    for (const gate of g.hatches.values()) {
      c.fillStyle=gate.broken?red:'#f5eede';
      c.fillRect(gate.cx*k-4,gate.cz*k-4,8,8);
    }
    for (const e of enemies) {
      c.fillStyle=e.def.boss?orange:red;
      const r=e.def.boss?5:2;
      c.fillRect(e.pos.x*k-r,e.pos.z*k-r,r*2,r*2);
    }
    if (full) for (const a of this.rooms) {
      if (a.grate) continue;
      c.shadowBlur=4;
      const name=a.name.replace('Sala del reactor','Reactor').replace('Plataforma de aterrizaje','Plataforma').replace('Torre de comunicaciones','Antena').replace('Muelle minero','Muelle');
      text(name,(a.x0+a.x1)*k/2,(a.z0+a.z1)*k/2-12,'white',12,Math.max(32,(a.x1-a.x0)*k-4));
    }
    text('◆',0,5,cyan,17);
    c.translate(p.x*k,p.z*k); c.rotate(-hud.yaw);
    c.fillStyle='#ffffff38';c.beginPath();c.moveTo(0,0);c.arc(0,0,45,-2.16,-0.98);c.fill();
    c.strokeStyle='#03111f';c.fillStyle='white';c.beginPath();c.moveTo(0,-11);c.lineTo(8,8);c.lineTo(0,5);c.lineTo(-8,8);c.closePath();c.fill();c.stroke();
    c.restore();
    text('N ↑',mw/2-17,-mh/2+16,'white',11);
    text(full?'▲  Tú       ◆  Reactor       ■  Compuerta       ●  Vítreos':'TAB   Plano    /    ⇧   Reactor',0,mh/2+15,cyan,12,mw-6);
    text(mono?'Prioridad · Monolito':foe?'Ruta a '+(destination?.name || 'la brecha'):'Regreso al reactor',0,mh/2+30,tint,11,mw-6);
    c.restore();
  }
}
