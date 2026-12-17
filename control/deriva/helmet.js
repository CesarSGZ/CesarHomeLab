import { Interior, bevel } from './interior.js';
import * as T from '../vendor/three.module.min.js';

import { EYE_HEIGHT, Navigator } from './navigation.js';
import { tileKey, AREAS } from '../deriva-model.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const box = new T.BoxGeometry();
const up = new T.Vector3(0, 1, 0);
const cyan = '#81fff6', red = '#ff5341';

export class Helmet {
  constructor(g) {
    this.g = g;
    this.button = g.stage.querySelector('[data-helmet]');
    this.button.hidden = g.touch;
    this.button.onclick = () => this.toggle();
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === g.canvas) {
        if (!this.on) document.exitPointerLock();
        else this.locked = true;
      } else if (this.locked) {
        this.exit();
        if (g.phase === 'wave' && g.playing()) g.togglePause(true);
      }
    });
    document.addEventListener('pointerlockerror', () => { if (this.on) this.fallback = true; });
    window.addEventListener('pointerup', e => {
      if (e.button === 0) this.trigger = false;
      if (e.button === 2) this.focus = false;
    });
    window.addEventListener('blur', () => this.exit());
  }
  toggle() {
    const g = this.g;
    if (this.on) return this.exit();
    if (!g.playing() || g.line || g.raid || !g.el.overlay.hidden || g.player.dead || g.dragBuild || g.dozing) return;
    if (!this.eye) this.setup();
    if (g.clean) g.combatView(false);
    g.openPanel(null);
    g.setTool(null);
    g.setDozer(null);
    g.stage.focus({preventScroll:true});
    g.pan = null;
    g.mouse.inside = false;
    g.sound.start();
    this.speed = g.speed;
    g.cancelMove();
    g.setSpeed(1);
    this.on = g.sound.helmet = true;
    g.resize();
    g.stage.classList.add('in-helmet');
    this.hud.hidden = false;
    this.yaw = g.player.yaw - Math.PI;
    if (g.phase === 'build' && g.player.pos.x===0 && g.player.pos.z===3) this.yaw = 1.94;
    this.pitch = -0.112;
    this.kick = this.hit = this.aim = this.step = this.elapsed = this.beat = 0;
    this.incoming = null;
    this.echo = 12;
    this.story = 0;
    this.lastScan = -10;
    this.trail = [];
    this.shadowTime = this.echoText = 0;
    this.nextSample = 0;
    this.interior.sparks.length=0;
    this.visitor.visible = false;
    this.fallback = !g.canvas.requestPointerLock;
    try {
      g.canvas.requestPointerLock?.()?.catch(() => { this.fallback = true; });
    } catch { this.fallback = true; }
  }
  exit() {
    if (!this.on) return;
    const g = this.g;
    this.on = this.trigger = this.locked = this.focus = g.sound.helmet = false;
    if (document.pointerLockElement === g.canvas) document.exitPointerLock();
    g.stage.classList.remove('in-helmet','visor-map');
    this.hud.hidden = true;
    g.setSpeed(this.speed);
    this.interior.grade.target.dispose();
    g.resize();
    g.keys.clear();
    g.player.target = null;
  }
  look(e) {
    if (!this.locked && !e.buttons) return;
    const k = this.focus ? 0.0012 : 0.0024;
    this.yaw -= e.movementX * k;
    this.pitch = clamp(this.pitch - e.movementY * k, -1.14, 1.05);
  }
  move(d) { return d.applyAxisAngle(up, this.yaw); }
  point(range) {
    const d = clamp(EYE_HEIGHT / Math.tan(Math.max(0.01, -this.pitch)), 0.6, range);
    return this.g.player.pos.clone().add(this.move(new T.Vector3(0, 0, -d)));
  }
  scan() {
    if (this.elapsed-this.lastScan<6) return;
    this.lastScan=this.elapsed;
    this.g.sound.blip(1250,0.64,0.055,'sine',0.28);
    this.g.sound.noise(0.44,0.045,710);
  }
  trace(ctx,w,h) {
    const age=this.elapsed-this.lastScan;
    ctx.save();
    ctx.fillStyle=age<6?'#86acb7':'#9af6f2';
    ctx.fillText(age<6?'ECO   '+Math.ceil(6-age)+' s':'C   Pulso acústico',-w/2+85,-h/2+70);
    if (age<2.6) {
      ctx.strokeStyle='#7dffed';
      ctx.globalAlpha=Math.max(0,1-age*1.35);
      ctx.beginPath();ctx.arc(0,0,age*h,0,Math.PI*2);ctx.stroke();
      let n=0;
      for (const e of this.interior.visible || []) {
        const d=e.pos.distanceTo(this.g.player.pos);
        if (d>12 || d>age*14 || n>=12) continue;
        const v=this.nav.proj.copy(e.pos);v.y=e.def.air?1.32:0.83;v.project(this.eye);
        if (v.z>1 || v.z<0 || Math.abs(v.x)>0.92 || Math.abs(v.y)>0.85) continue;
        ctx.globalAlpha=Math.min(0.9,2.6-age);
        ctx.strokeRect(v.x*w/2-13,-v.y*h/2-13,26,26);
        ctx.fillText(Math.ceil(d)+' m',v.x*w/2,-v.y*h/2-20);
        n++;
      }
    }
    ctx.restore();
  }
  shot(charged) {
    this.kick = 1;
    this.hot = charged;
    const s = this.g.sound;
    s.blip(charged ? 156 : 108, 0.19, 0.14, 'triangle', 0.26);
    s.noise(0.16, 0.09, 660);
  }
  setup() {
    this.nav = new Navigator();

    this.eye = new T.PerspectiveCamera(72, 1, 0.035, 180);

    this.hud = document.createElement('canvas');
    this.hud.className = 'dv-visor';
    this.g.canvas.after(this.hud);
    this.ctx = this.hud.getContext('2d');
    this.deck = new T.Group();
    this.deck.userData.plain = true;
    this.weapon = new T.Scene();
    this.gun = new T.Group();
    this.weapon.add(this.gun, new T.HemisphereLight(0xbdeaff, 0x643232, 1.8));
    const key = new T.DirectionalLight(0xafffff, 2.4);
    key.position.set(-2, 4, 1);
    this.weapon.add(key);
    this.hand = new T.PerspectiveCamera(60, 1, 0.01, 4);
    const receiver=bevel(0.13);
    const block = (x,y,z,w,h,d,color,lit = false) => {
      const m = new T.Mesh(receiver, lit ? new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color, metalness: 0.38, roughness: 0.52}));
      m.position.set(x,y,z);
      m.scale.set(w,h,d);
      this.gun.add(m);
      return m;
    };
    const steel = 0x364250, dark = 0x10151d, bone = 0xa2adb0, glow = 0x63fff4;
    block(0,0,0,0.135,0.15,0.58,dark);
    block(0,0.042,0.022,0.15,0.08,0.36,steel);
    block(0,0.015,-0.36,0.084,0.085,0.26,steel);
    block(0,0.018,-0.48,0.109,0.11,0.11,dark);
    block(0,-0.091,-0.21,0.16,0.104,0.2,dark);
    block(-0.109,-0.165,-0.07,0.125,0.14,0.42,steel).rotation.y = -0.58;
    for (let i=0; i<5; i++) {
      block(0,0.02,-0.21-i*0.035,0.155,0.119,0.022,steel);
      block(0,0.086,0.02+i*0.034,0.094,0.013,0.021,dark);
    }
    for (const s of [-1,1]) {
      block(s*0.073,0.014,0.087,0.018,0.104,0.222,bone);
      block(s*0.083,0.024,0.083,0.005,0.018,0.125,0xff682f,true);
      block(s*0.054,0.136,-0.062,0.015,0.11,0.038,steel);
      block(s*0.043,0.13,-0.04,0.006,0.026,0.005,glow,true);
    }
    block(0,0.19,-0.062,0.117,0.015,0.038,steel);
    block(0,0.058,0.212,0.076,0.012,0.01,glow,true);
    for (let i=0;i<7;i++) {
      block(-0.078,0.008,-0.032-i*0.019,0.008,0.06,0.012,steel).rotation.x=-0.26;
      block(-0.044+i*0.014,0.031,0.296,0.009,0.023,0.005,i<5?glow:0xff7840,true);
    }
    block(0,-0.024,0.295,0.106,0.039,0.009,steel);
    for (const side of [-1,1]) {
      block(side*0.061,0.005,0.263,0.018,0.102,0.07,bone);
      block(side*0.06,0.055,0.264,0.02,0.012,0.074,0xff7840,true);
    }
    for (const sign of [-1,1]) {
      for (let i=0;i<5;i++) {
        const screw=new T.Mesh(new T.CylinderGeometry(0.006,0.006,0.014,8),new T.MeshStandardMaterial({color:0x9caab2,metalness:0.65}));
        screw.rotation.z=Math.PI/2;
        screw.position.set(sign*0.082,-0.009,0.016+i*0.042);
        this.gun.add(screw);
      }
    }
    const glove=new T.MeshStandardMaterial({color:0x202c34,roughness:0.74});
    const joint=new T.CapsuleGeometry(1,1.5,5,10);
    for (let i=0;i<4;i++) {
      const finger=new T.Mesh(joint,glove);
      finger.scale.set(0.022,0.032,0.021);
      finger.position.set(-0.085,-0.061,-0.32+i*0.044);
      finger.rotation.z=-0.39;
      this.gun.add(finger);
      block(-0.108,-0.05,-0.32+i*0.044,0.026,0.048,0.034,steel).rotation.z=-0.39;
    }
    const thumb=new T.Mesh(joint,glove);
    thumb.scale.set(0.025,0.046,0.024);
    thumb.rotation.x=-1.24; thumb.position.set(-0.107,0.012,-0.19);
    this.gun.add(thumb);
    block(-0.15,-0.125,-0.073,0.16,0.136,0.085,dark).rotation.y=-0.52;
    block(-0.151,-0.118,-0.073,0.162,0.136,0.015,glow,true).rotation.y=-0.52;
    const plate=document.createElement('canvas');
    plate.width=384;plate.height=104;
    const label=plate.getContext('2d');
    label.fillStyle='#111f27';label.fillRect(0,0,384,104);
    label.fillStyle='#d5eff2';label.font='bold 54px monospace';label.fillText('DV-07',14,63);
    label.fillStyle='#ffae52';label.fillRect(15,76,151,7);
    for (let i=0;i<18;i++) label.fillRect(194+i*10,19,3+i%5,63);
    const stamp=new T.CanvasTexture(plate);
    stamp.colorSpace=T.SRGBColorSpace;
    stamp.anisotropy=4;
    const badge=new T.Mesh(new T.PlaneGeometry(0.127,0.034),new T.MeshBasicMaterial({map:stamp}));
    badge.rotation.y=-Math.PI/2;
    badge.position.set(-0.083,0.055,0.08);
    this.gun.add(badge);
    this.flame = block(0,0.02,-0.58,0.11,0.12,0.21,0xffdf8b,true);
    this.banks = new Map();
    this.matrix = new T.Matrix4();

    this.visitor = new T.Group();
    const rubber = new T.MeshBasicMaterial({color:0x010509});
    const suit = (x,y,w,h,angle,mat=rubber) => {
      const piece = new T.Mesh(box,mat);
      piece.position.set(x,y,0);
      piece.rotation.z = angle;
      piece.scale.set(w,h,0.22);
      this.visitor.add(piece);
    };
    suit(0,1.3,0.46,0.85,0);
    suit(0.1,1.88,0.32,0.38,-0.46);
    suit(0.1,1.89,0.26,0.024,-0.46,new T.MeshBasicMaterial({color:0xb1cdcf}));
    for (const sign of [-1,1]) {
      suit(sign*0.14,0.47,0.14,0.95,sign*0.06);
      suit(sign*0.34,1.02,0.1,1.26,sign*0.14);
    }
    this.visitor.visible = false;
    this.deck.add(this.visitor);
    this.dust = new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0xbadcea,transparent:true,opacity:0.31,depthWrite:false}),150);
    this.dust.frustumCulled = false;
    this.deck.add(this.dust);
    this.interior=new Interior(this);
    this.frustum = new T.Frustum();

  }
  sign(id,x,z,axis,zone) {
    for (const side of [-1,1]) {
      const key=id+side;
      let m=this.signs.get(key);
      if (!m) {
        const face=document.createElement('canvas');
        face.width=768; face.height=152;
        const c=face.getContext('2d'), ink='#'+zone.trim.toString(16).padStart(6,'0');
        c.fillStyle='#061521';c.fillRect(0,0,768,152);
        c.fillStyle=ink;c.fillRect(0,0,768,7);c.fillRect(0,145,768,7);
        c.fillRect(12,16,108,120);
        c.fillStyle='#041420';c.font='bold 80px sans-serif';c.textAlign='center';
        c.fillText('↑',66,104);
        c.textAlign='left';c.fillStyle=ink;c.font='bold 26px monospace';
        c.fillText('DERIVA   /   '+(axis?(x<0?'OESTE':'ESTE'):(z<0?'NORTE':'SUR')),146,53);
        c.font='bold 56px sans-serif';c.fillStyle='white';
        const inbound=side*Math.sign(axis?x:z)>0;
        c.fillText(inbound?'REACTOR':zone.name.toUpperCase(),143,116,600);
        const map=new T.CanvasTexture(face);
        map.colorSpace=T.SRGBColorSpace;
        m=new T.Mesh(new T.PlaneGeometry(3.1,0.614),new T.MeshBasicMaterial({map}));
        m.rotation.y=(axis?Math.PI/2:0)+(side<0?Math.PI:0);
        m.position.set(x+(axis?side*0.16:0),2.79,z+(axis?0:side*0.16));
        this.signs.set(key,m);this.deck.add(m);
      }
      m.visible=true;
    }
  }
  roof() {
    const floor = this.floor = this.g.floor;
    this.signs ||= new Map();
    for (const m of this.signs.values()) m.visible=false;
    this.panelTexture ||= panelTexture();
    const parts = new Map();
    const add = (color,x,y,z,w,h,d) => {
      if (!parts.has(color)) parts.set(color,[]);
      parts.get(color).push(this.matrix.makeScale(w,h,d).setPosition(x,y,z).clone());
    };
    for (const {x,z,area} of floor.values()) {
      if (!Number.isFinite(x+z)) continue;
      add(0x465465,x,0.018,z,0.995,0.012,0.995);
      const zone=AREAS[area];
      if (zone) {
        const mx=(zone.x0+zone.x1)/2, mz=(zone.z0+zone.z1)/2;
        const axis=Math.abs(mx)>Math.abs(mz);
        const across=axis?z:x, along=axis?x:z;
        if (Math.abs(across)===1) {
          add(zone.trim,x,0.042,z,axis?0.94:0.048,0.014,axis?0.048:0.94);
          add(0x293445,x,3.21,z,axis?1:0.16,0.14,axis?0.16:1);
          add(zone.trim,x,3.13,z,axis?0.92:0.065,0.035,axis?0.065:0.92);
        }
        if (area!=='core' && !across && along===(axis?(mx<0?zone.x1:zone.x0):(mz<0?zone.z1:zone.z0))) {
          this.sign(area,x,z,axis,zone);
          for (const side of [-1,1]) {
            const px=x+(axis?0:1.75*side), pz=z+(axis?1.75*side:0);
            add(0x293445,px,3,pz,0.26,1.3,0.26);
            add(zone.trim,px,2.39,pz,0.265,0.085,0.265);
          }
          add(0x293445,x,3.1,z,axis?0.25:3.6,0.34,axis?3.6:0.25);
        }
      }
      if (Math.abs(x)%6 !== 3) add(0x192331,x,3.8,z,0.99,0.08,0.99);
      if (z%3 === 0) {
        add(0x293445,x,3.61,z,1,0.29,0.19);
        add(0x475465,x,3.47,z,1,0.045,0.26);
        if (x%4 === 0) add((x+z)%5 ? 0xa2faff : 0xff4626,x,3.43,z,0.84,0.035,0.105);
      }
      if (x%5 === 0) for (const s of [-1,1]) add(0x78442b,x+0.1*s,3.55,z,0.115,0.12,1);
    }
    for (const [color,list] of parts) {
      let m = this.banks.get(color);
      if (!m || m.instanceMatrix.count < list.length) {
        if (m) { this.deck.remove(m); m.dispose(); m.material.dispose(); }
        const mat = color >= 0xa00000 || Object.values(AREAS).some(a=>a.trim===color) ? new T.MeshBasicMaterial({color}) : new T.MeshLambertMaterial({color});
        if (color===0x465465 || color===0x192331) {
          mat.map=this.panelTexture;
          mat.color.setHex(color===0x465465 ? 0x879ba6 : 0x45596b);
          mat.emissive.setHex(0x07121a);
        }
        m = new T.InstancedMesh(box,mat,list.length);
        this.banks.set(color,m);
        this.deck.add(m);
      }
      m.count = list.length;
      list.forEach((v,i) => m.setMatrixAt(i,v));
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
    for (const [color,m] of this.banks) if (!parts.has(color)) m.count = 0;
  }
  render(dt) {
    const g = this.g, p = g.player, c = this.eye, r = g.renderer;
    if (this.floor !== g.floor) this.roof();
    const w = g.canvas.clientWidth, h = g.canvas.clientHeight;
    if (!w || !h) return;
    if (this.hud.width !== w || this.hud.height !== h) {
      this.hud.width = w;
      this.hud.height = h;
    }
    const t = this.elapsed += dt;
    this.aim += ((this.focus ? 1 : 0)-this.aim)*(1-Math.exp(-16*dt));
    const a = this.aim;
    if (p.moving) {
      const prev = this.step;
      this.step += dt*10;
      if (Math.floor(prev/Math.PI) !== Math.floor(this.step/Math.PI)) g.sound.noise(0.13,0.07,280);
    }
    const bob = (p.moving ? Math.sin(this.step*2)*0.022 : Math.sin(t*2)*0.005)*(1-a);
    c.aspect = this.hand.aspect = w/h;
    c.fov = 73-25*a+(p.dashT>0 ? 6 : 0);
    c.updateProjectionMatrix();
    this.hand.updateProjectionMatrix();
    c.position.copy(p.pos);
    c.position.y = EYE_HEIGHT+bob;
    c.rotation.set(this.pitch+this.kick*0.018,this.yaw,0,'YXZ');
    for (let i=0;i<150;i++) {
      const size = 0.004+(i%7)*0.001;
      this.matrix.makeScale(size,size,size).setPosition(
        12*Math.floor(p.pos.x/12)+((i*3.71+t*0.13)%12),
        3.6-((t*0.16+i*0.137)%3.6),
        12*Math.floor(p.pos.z/12)+((i*1.73)%12));
      this.dust.setMatrixAt(i,this.matrix);
    }
    this.dust.instanceMatrix.needsUpdate = true;
    const gun = this.gun;
    gun.position.set((0.234+Math.sin(this.step)*0.01)*(1-a),-0.234+0.098*a+bob,-0.55+this.kick*0.052-0.09*a);
    gun.rotation.set(this.kick*0.085,0.17*(1-a),-0.045*(1-a));
    this.flame.visible = this.kick > 0.47;
    this.flame.material.color.set(this.hot ? 0xff952b : 0x8cffff);
    this.flame.rotation.z = t*55;
    c.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
    this.display(w,h,dt);
    this.interior.draw(this);
    this.kick *= Math.exp(-19*dt);
    this.hit = Math.max(0,this.hit-dt);
  }
  display(w,h,dt) {
    const g = this.g, p = g.player, ctx = this.ctx, t = this.elapsed;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.translate(w/2,h/2);
    const shade = ctx.createRadialGradient(0,0,h*0.21,0,0,Math.hypot(w,h)*0.53);
    shade.addColorStop(0,'transparent');
    shade.addColorStop(1,p.hurt < 0.45 ? '#ad1607de' : '#000912a0');
    ctx.fillStyle = shade;
    ctx.fillRect(-w/2,-h/2,w,h);
    if (this.incoming!==null && p.hurt<0.7) {
      cArc(ctx,this.yaw-this.incoming,h*0.17,1-p.hurt/0.7);
    }
    if (this.aim>0.1) {
      ctx.save();
      ctx.globalAlpha=this.aim*0.65;
      ctx.strokeStyle=cyan;
      for (const sign of [-1,1]) {
        ctx.beginPath();ctx.arc(0,0,66,sign*1.57-0.8,sign*1.57+0.8);ctx.stroke();
        for (let n=1;n<5;n++) ctx.fillRect(sign*(27+n*9),-2,1,n===4?10:4);
      }
      ctx.restore();
    }
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    if (p.dashT>0) {
      ctx.save();
      ctx.strokeStyle='#9afaff88';
      ctx.beginPath();
      for (let i=0;i<36;i++) {
        const a=i*2.4, r=h*(0.39+0.12*Math.sin(i*17+t*25));
        ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);
        ctx.lineTo(Math.cos(a)*r*1.7,Math.sin(a)*r*1.7);
      }
      ctx.stroke();ctx.restore();
    }
    ctx.fillStyle = this.hit ? (this.kill ? red : '#fff') : cyan;
    ctx.fillRect(-1.5,-1.5,3,3);
    ctx.save();
    if (this.hit) {
      if (this.kill) ctx.fillText('BAJA',0,33);
      ctx.rotate(Math.PI/4);
    }
    for(let i=0;i<4;i++) {
      ctx.fillRect(7+this.kick*7,-1,7,2);
      ctx.rotate(Math.PI/2);
    }
    ctx.restore();
    ctx.fillStyle = '#dbfff9';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 4;
    ctx.fillText(g.phase === 'build' ? 'ENTER   Iniciar oleada     /     F2   Construir' : 'F2   Vista táctica',Math.min(190,w*0.18),h/2-24);
    if (!g.mono.list.length && !g.keys.has('tab') && t < 6 && !g.stage.querySelector('.dv-achpop>*')) ctx.fillText((this.fallback ? 'Arrastra para girar' : 'WASD   Mover')+'    ·    Clic   Disparar    ·    Derecho   Apuntar    ·    Rueda   Giro 180°',0,-h/2+85,w*0.52);
    if (!g.keys.has('tab')) {
      this.trace(ctx,w,h);
      if (this.echoText>t) ctx.fillText(this.message,0,-h*0.23,w*0.53);
    }
    ctx.shadowBlur = 0;
    this.nav.draw(this,w,h);
    let near = 20, pan = 0;
    for (const e of g.enemies) {
      if (!g.targetable(e,p.pos,16) || e.under) continue;
      const x = e.pos.x-p.pos.x, z = e.pos.z-p.pos.z, d = Math.hypot(x,z);

      if (d < near) { near = d; pan = (x*cos-z*sin)/Math.max(d,0.01); }
    }
    ctx.restore();
    if ((this.beat -= dt) <= 0) {
      this.beat = near < 4 || p.hp < g.playerMax()*0.35 ? 0.49 : 1.16;
      g.sound.blip(71,0.22,0.08,'sine',0.52);
      if (near < 7 && g.sound.ctx) {
        const {ctx: ac,noiseBuf,sfxBus} = g.sound;
        const voice = ac.createBufferSource(), throat = ac.createBiquadFilter(), gain = ac.createGain(), side = ac.createStereoPanner();
        voice.buffer = noiseBuf;
        throat.type = 'bandpass';
        throat.frequency.setValueAtTime(420,ac.currentTime);
        throat.frequency.exponentialRampToValueAtTime(95,ac.currentTime+0.48);
        gain.gain.setValueAtTime(0,ac.currentTime);
        gain.gain.linearRampToValueAtTime(0.42-near*0.04,ac.currentTime+0.12);
        gain.gain.linearRampToValueAtTime(0,ac.currentTime+0.56);
        side.pan.value = clamp(pan,-1,1);
        voice.connect(throat).connect(gain).connect(side).connect(sfxBus);
        voice.start(); voice.stop(ac.currentTime+0.57);
      }
    }
    if (t>this.nextSample) {
      this.nextSample=t+0.25;
      this.trail.push({x:p.pos.x,z:p.pos.z,moving:p.moving});
      if (this.trail.length>32) this.trail.shift();
    }
    const last=this.trail[0];
    if (last?.moving && !p.moving && near>5 && t>=(this.nextKnock||0)) {
      this.nextKnock=t+0.54;
      g.sound.knock(clamp(((last.x-p.pos.x)*cos-(last.z-p.pos.z)*sin)/4,-1,1));
    }
    if (this.visitor.visible) {
      const pos=this.visitor.position;
      const x=pos.x-p.pos.x,z=pos.z-p.pos.z;
      const looking=(-sin*x-cos*z)/Math.max(0.01,Math.hypot(x,z));
      this.visitor.rotation.y=Math.atan2(-x,-z);
      if (looking>0.96) this.shadowTime=Math.min(this.shadowTime,t+0.21);
      if (near<4 || t>this.shadowTime || this.trigger) this.visitor.visible=false;
    }
    if ((this.echo-=dt)<=0) {
      if (near<5 || this.trigger) { this.echo=4;return; }
      this.story++;
      this.echo=16+9*Math.abs(Math.sin(this.story*17));
      this.echoText=t+3.6;
      const pos=this.visitor.position;
      const side=this.story%2?1:-1;
      const earlier=last && Math.hypot(last.x-p.pos.x,last.z-p.pos.z)>3;
      pos.set(earlier?last.x:p.pos.x-4*sin+side*2*cos,0,earlier?last.z:p.pos.z-4*cos-side*2*sin);
      this.visitor.visible=g.walkable(Math.round(pos.x),Math.round(pos.z));
      this.shadowTime=t+4;
      this.message=earlier?'VERA   /   Tu señal sigue en la sala anterior.':
        ['CANAL 00   /   ¿Por qué llevas mi traje?','VERA   /   Solo había una cápsula de despertar.','REGISTRO   /   Se ha abierto la cápsula por segunda vez.','CANAL 00   /   La primera vez también te diste la vuelta.'][this.story%4];
      g.sound.knock(side);
      g.sound.noise(1.2,0.045,1280,4);
      g.sound.blip(364,1.9,0.028,'triangle',0.37);
    }
  }
}

/** Check the whole path, including the space between the visor and the muzzle. */
export function advanceRound(g,b,dt) {
  const pos = b.pos, time = Math.min(dt,b.life), speed = Math.hypot(b.vel.x,b.vel.z);
  const steps = Math.max(1,Math.ceil(speed*time/0.28));
  b.life -= time;
  for (let i=0;i<steps;i++) {
    pos.addScaledVector(b.vel,time/steps);
    if (pos.y < 0 || pos.y > 3.8) {
      g.burst(pos.x,clamp(pos.y,0.06,3.7),pos.z,b.color,4,1.7);
      return false;
    }
    const key = tileKey(Math.round(pos.x),Math.round(pos.z));
    if (!g.floor.has(key) && !g.passKeys.has(key)) {
      b.out = (b.out || 0) + speed*time/steps;
      if (b.out > 1.6) return false;
    }
    const nearby = g.near(pos.x,pos.z,g._manualBuf ||= []);
    for (const e of nearby) {
      if (e.hp <= 0 || e.state === 'approach' || e.leapT > 0 || b.hitSet?.has(e)) continue;
      const radius = e.def.radius*e.scale;
      if (pos.y > Math.max(1.25,radius*3)+e.mesh.position.y) continue;
      if ((pos.x-e.pos.x)**2 + (pos.z-e.pos.z)**2 > (radius+0.15)**2) continue;
      (b.hitSet ||= new Set()).add(e);
      const pierce = g.rifleHit(b,e);
      g.burst(pos.x,pos.y,pos.z,b.color,5,2);
      if (!pierce) return false;
    }
  }
  b.mesh.position.copy(pos);
  b.mesh.visible = b.max-b.life > 0.025;
  return b.life > 0;
}

function cArc(ctx,angle,r,alpha) {
  ctx.save();
  ctx.rotate(angle);
  ctx.strokeStyle='#ff4430';
  ctx.globalAlpha=alpha;
  ctx.lineWidth=5;
  ctx.beginPath();ctx.arc(0,0,r,-1.92,-1.22);ctx.stroke();
  ctx.restore();
}

function panelTexture() {
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const c=tile.getContext('2d');
  c.fillStyle='#414957'; c.fillRect(0,0,256,256);
  const grad=c.createLinearGradient(0,0,236,198);
  grad.addColorStop(0,'#c0c8ce'); grad.addColorStop(0.65,'#8e98a4'); grad.addColorStop(1,'#adb5bc');
  c.fillStyle=grad;c.strokeStyle='#202e36';c.lineWidth=4;
  c.beginPath();c.roundRect(5,5,246,246,19);c.fill();c.stroke();
  c.strokeStyle='#ced2d6';c.lineWidth=2;
  c.beginPath();c.roundRect(9,9,238,238,15);c.stroke();
  for (const x of [22,234]) for (const y of [22,234]) {
    c.fillStyle='#434852';c.beginPath();c.arc(x,y,5,0,2*Math.PI);c.fill();
    c.fillStyle='#86939f';c.fillRect(x-3,y-1,6,2);
  }
  c.strokeStyle='#6b7581';c.strokeRect(38,33,180,190);
  for (let i=0;i<13;i++) {
    c.fillStyle='#515b64';c.fillRect(58+i*11,207,6,8);
    c.fillStyle='#b8c2ca';c.fillRect(58+i*11,215,6,2);
  }
  c.fillStyle='#67717a';c.font='bold 10px monospace';c.fillText('DV  //  07',54,53);
  const map=new T.CanvasTexture(tile);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
