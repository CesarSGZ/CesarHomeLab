import * as T from '../vendor/three.module.min.js';

import { tileKey } from '../deriva-model.js';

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
    g.stage.classList.add('in-helmet');
    this.hud.hidden = false;
    this.yaw = g.player.yaw - Math.PI;
    this.pitch = -0.085;
    this.kick = this.hit = this.aim = this.step = this.elapsed = this.beat = 0;
    this.echo = 13;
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
    g.stage.classList.remove('in-helmet');
    this.hud.hidden = true;
    g.setSpeed(this.speed);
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
    const d = clamp(1.05 / Math.tan(Math.max(0.01, -this.pitch)), 0.6, range);
    return this.g.player.pos.clone().add(this.move(new T.Vector3(0, 0, -d)));
  }
  shot(charged) {
    this.kick = 1;
    this.hot = charged;
    const s = this.g.sound;
    s.blip(charged ? 156 : 108, 0.19, 0.14, 'triangle', 0.26);
    s.noise(0.16, 0.09, 660);
  }
  setup() {
    this.hidden = [];
    this.eye = new T.PerspectiveCamera(72, 1, 0.035, 180);
    this.fog = new T.FogExp2(0x08141d, 0.071);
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
    const block = (x,y,z,w,h,d,color,lit = false) => {
      const m = new T.Mesh(box, lit ? new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color, metalness: 0.38, roughness: 0.52}));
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
    this.flame = block(0,0.02,-0.58,0.11,0.12,0.21,0xffdf8b,true);
    this.banks = new Map();
    this.matrix = new T.Matrix4();
    this.fangSize = new T.Vector3();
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
    this.eyes = new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0xff3218}),384);
    this.eyes.frustumCulled = false;
    this.teeth = new T.InstancedMesh(new T.ConeGeometry(1,1,5),new T.MeshLambertMaterial({color:0xb6b9a2,emissive:0x321512}),1152);
    this.shell = new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0x251824,emissive:0x130713}),576);
    this.shell.frustumCulled = this.teeth.frustumCulled = false;
    this.deck.add(this.eyes,this.teeth,this.shell);
    this.frustum = new T.Frustum();
    this.eye.userData.helmetFrustum = this.frustum;
  }
  roof() {
    const floor = this.floor = this.g.floor;
    const parts = new Map();
    const add = (color,x,y,z,w,h,d) => {
      if (!parts.has(color)) parts.set(color,[]);
      parts.get(color).push(this.matrix.makeScale(w,h,d).setPosition(x,y,z).clone());
    };
    for (const {x,z} of floor.values()) {
      if (!Number.isFinite(x+z)) continue;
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
        const mat = color >= 0xa00000 ? new T.MeshBasicMaterial({color}) : new T.MeshLambertMaterial({color});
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
    c.position.y = 1.05+bob;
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
    gun.position.set((0.23+Math.sin(this.step)*0.01)*(1-a),-0.218+0.082*a+bob,-0.47+this.kick*0.05-0.085*a);
    gun.rotation.set(this.kick*0.085,0.17*(1-a),-0.045*(1-a));
    this.flame.visible = this.kick > 0.47;
    this.flame.material.color.set(this.hot ? 0xff952b : 0x8cffff);
    this.flame.rotation.z = t*55;
    c.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
    this.display(w,h,dt);
    const {scene,flashlight: light,hemi,sun,lifeBars} = g;
    const fog = scene.fog, ambient = hemi.intensity, key = sun.intensity, auto = r.autoClear;
    const visible = p.mesh.visible, bars = lifeBars.mesh.visible;
    scene.add(this.deck);
    scene.fog = this.fog;
    hemi.intensity *= 0.34;
    sun.intensity *= 0.23;
    light.position.copy(c.position);
    c.getWorldDirection(light.target.position).multiplyScalar(5).add(c.position);
    light.intensity = this.echo < 0.32 ? 7 : 34+10*a;
    p.mesh.visible = lifeBars.mesh.visible = false;
    for (const s of g.structures) {
      if (!s.dead && s.mesh.visible && Math.abs(s.x-p.pos.x)<0.69 && Math.abs(s.z-p.pos.z)<0.69) {
        this.hidden.push(s.mesh);
        s.mesh.visible = false;
      }
    }
    g.batcher.camera = c;
    try {
      g.batcher.render(r,scene);
      r.autoClear = false;
      r.clearDepth();
      r.render(this.weapon,this.hand);
    } finally {
      r.autoClear = auto;
      for (const mesh of this.hidden) mesh.visible = true;
      this.hidden.length = 0;
      g.batcher.camera = g.camera;
      scene.remove(this.deck);
      scene.fog = fog;
      hemi.intensity = ambient;
      sun.intensity = key;
      p.mesh.visible = visible;
      lifeBars.mesh.visible = bars;
    }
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
    shade.addColorStop(1,p.hurt < 0.45 ? '#ad1607de' : '#000912f7');
    ctx.fillStyle = shade;
    ctx.fillRect(-w/2,-h/2,w,h);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.hit ? red : cyan;
    ctx.fillRect(-1.5,-1.5,3,3);
    ctx.save();
    if (this.hit) ctx.rotate(Math.PI/4);
    for(let i=0;i<4;i++) {
      ctx.fillRect(7+this.kick*7,-1,7,2);
      ctx.rotate(Math.PI/2);
    }
    ctx.restore();
    ctx.fillStyle = '#dbfff9';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 4;
    ctx.fillText(g.phase === 'build' ? 'ENTER   Iniciar oleada     /     F2   Construir' : 'F2   Vista táctica',Math.min(190,w*0.18),h/2-24);
    if (t < 7 && !g.stage.querySelector('.dv-achpop>*')) ctx.fillText((this.fallback ? 'Arrastra para girar' : 'WASD   Mover')+'    ·    Clic   Disparar    ·    Derecho   Apuntar    ·    Espacio   Impulso',0,-h/2+106,w*0.66);
    if (this.echo > 20) ctx.fillText(this.message,0,-h*0.23);
    ctx.shadowBlur = 0;
    ctx.translate(w/2-94,-h/2+104);
    ctx.fillStyle = '#02161ecc';
    ctx.strokeStyle = '#61dddca1';
    for (const radius of [66,33]) {
      ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2);
      if (radius===66) ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-44,-48); ctx.lineTo(0,0); ctx.lineTo(44,-48); ctx.stroke();
    const dot = (x,z,color,size) => {
      const k = Math.min(4,62/Math.max(1,Math.hypot(x,z)));
      ctx.fillStyle = color;
      ctx.fillRect((x*cos-z*sin)*k-size/2,(x*sin+z*cos)*k-size/2,size,size);
    };
    dot(-p.pos.x,-p.pos.z,cyan,7);
    let count = 0, near = 20, teeth = 0, shells = 0, pan = 0;
    for (const e of g.enemies) {
      if (!g.targetable(e,p.pos,60) || e.under || !e.mesh?.visible) continue;
      const x = e.pos.x-p.pos.x, z = e.pos.z-p.pos.z, d = Math.hypot(x,z);
      dot(x,z,red,5);
      if (d < near) { near = d; pan = (x*cos-z*sin)/Math.max(d,0.01); }
      if (count >= 384 || d > 12 || d < 0.01 || e.def.human || e.def.static || e.def.frigate) continue;
      const k = Math.min(1.6,e.def.radius*e.scale);
      const cy = e.mesh.position.y + (e.def.air ? 0.79 : k*1.23);
      const jaw = 0.16 + 0.14*Math.sin(t*7+e.seed*12) + (e.attacking ? 0.28 : 0);
      const part = (side,dy,fwd) => this.matrix.setPosition(
        e.pos.x+(-x*fwd+z*side)*k/d,cy+k*dy,e.pos.z+(-z*fwd-x*side)*k/d);
      this.matrix.makeScale(k*0.82,k*(0.62+jaw/2),k*0.82);
      this.shell.setMatrixAt(shells++,part(0,-jaw/2,0.38));
      for (const s of [-1,1]) {
        this.matrix.makeScale(k*0.19,k*0.097,k*0.19);
        this.eyes.setMatrixAt(count++,part(s*0.32,0.13,1.14));
        this.matrix.makeScale(k*0.11,k*0.57,k*0.11);
        this.shell.setMatrixAt(shells++,part(s*0.52,0.49,0.59));
        for (let j=0;j<3;j++) {
          this.matrix.makeRotationX(Math.PI).scale(this.fangSize.set(k*0.093,k*(0.19+jaw*0.6+j*0.07),k*0.09));
          this.teeth.setMatrixAt(teeth++,part(s*(0.09+j*0.17),-0.18-jaw*0.45,1.2-j*0.047));
        }
      }
    }
    this.shell.count = shells;
    this.teeth.count = teeth;
    this.shell.instanceMatrix.needsUpdate = this.teeth.instanceMatrix.needsUpdate = true;
    this.eyes.count = count;
    this.eyes.instanceMatrix.needsUpdate = true;
    ctx.fillStyle = '#fff';
    ctx.fillText('▲',0,4);
    ctx.fillStyle = cyan;
    ctx.fillText('◆ REACTOR   '+Math.ceil(100*g.coreHp/g.coreMax)+'%',0,83);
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
    if (this.echo < 21.8) this.visitor.visible = false;
    if ((this.echo -= dt) <= 0) {
      this.echo = 23;
      if (near > 5) {
        const side = Math.random() > 0.5 ? 1 : -1;
        const pos = this.visitor.position;
        pos.set(p.pos.x-5*sin+side*2.7*cos,0,p.pos.z-5*cos-side*2.7*sin);
        this.visitor.rotation.y = this.yaw;
        this.visitor.visible = g.walkable(Math.round(pos.x),Math.round(pos.z));
      }
      this.message = ['VERA  /  Tu traje registra dos pulsos.','CANAL 00  /  Deja de imitar mi voz.','VERA  /  Esa sombra no figura en el plano.'][Math.floor(Math.random()*3)];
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
