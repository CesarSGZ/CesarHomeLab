// The interior reads the live simulation. No tactical geometry or lights enter this scene.
import * as T from '../vendor/three.module.min.js';
import { tileKey, AREAS } from '../deriva-model.js';

const TAU=Math.PI*2;
const up=new T.Vector3(0,1,0), v=new T.Vector3(), q=new T.Quaternion(), matrix=new T.Matrix4(), scale=new T.Vector3(), ink=new T.Color();
const axis=new T.Vector3(0,0,1);
const white=0xeaffff, amber=0xff7034, mint=0x70eeff;
const sides=[[0,1],[1,0],[0,-1],[-1,0]];

export function bevel(radius=0.1) {
  const geo=new T.BoxGeometry(1,1,1,6,6,6), p=geo.attributes.position, n=geo.attributes.normal;
  const edge=0.5-radius;
  const bend=x=>Math.abs(x)<0.16?0:Math.sign(x)*(edge+radius*(Math.round(Math.abs(x)*6)-1)/2);
  for (let i=0;i<p.count;i++) {
    v.set(bend(p.getX(i)),bend(p.getY(i)),bend(p.getZ(i)));
    const a=v.clone().clampScalar(-edge,edge);
    v.sub(a).normalize();
    n.setXYZ(i,v.x,v.y,v.z);
    a.addScaledVector(v,radius);
    p.setXYZ(i,a.x,a.y,a.z);
  }
  return geo;
}

function alloy() {
  const c=document.createElement('canvas'); c.width=c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#b8bec2';ctx.fillRect(0,0,512,512);
  let seed=103;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for (let i=0;i<32000;i++) {
    ctx.fillStyle=rand()<0.5?'#0000001a':'#ffffff21';
    ctx.fillRect(rand()*512,rand()*512,rand()*6,rand()*1.9);
  }
  for (let i=0;i<180;i++) {
    ctx.fillStyle='#38282018';
    ctx.fillRect(rand()*512,rand()*512,rand()*1.7,rand()*80);
  }
  const map=new T.CanvasTexture(c);map.anisotropy=4;
  return map;
}

class Pool {
  constructor(scene,geo,mat,n,shadow=false) {
    const m=this.mesh=new T.InstancedMesh(geo,mat,n);
    m.count=0;m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
  }
  add(x,y,z,w,h,d,color,angle=0,tilt=0) {
    const m=this.mesh;
    if (m.count>=m.instanceMatrix.count) return;
    if (typeof angle==='number') {
      q.setFromAxisAngle(up,angle);
      if (tilt) q.multiply(this.roll.setFromAxisAngle(axis,tilt));
    } else q.copy(angle);
    matrix.compose(v.set(x,y,z),q,scale.set(w,h,d));
    m.setMatrixAt(m.count,matrix);
    m.setColorAt(m.count++,ink.set(color));
  }
  roll=new T.Quaternion();
  flush() {
    const m=this.mesh;
    for (const [a,size] of [[m.instanceMatrix,16],[m.instanceColor,3]]) if (a && m.count) {
      a.clearUpdateRanges();a.addUpdateRange(0,m.count*size);a.needsUpdate=true;
    }
  }
}

function grade() {
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const target=new T.WebGLRenderTarget(1,1,{samples:2,type:T.HalfFloatType});
  const uniforms={frame:{value:target.texture},pixel:{value:new T.Vector2()},time:{value:0},shock:{value:0}};
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 uv0;
      void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 uv0;
      uniform sampler2D frame;
      uniform vec2 pixel;
      uniform float time,shock;
      void main(){
        vec2 st=uv0-.5;
        float r=dot(st,st);
        vec2 uv=uv0+st*r*.004;
        vec3 col=texture2D(frame,uv).rgb;
        vec3 glow=vec3(0.);
        for(int i=0;i<12;i++){
          float a=float(i)*2.39996+fract(sin(dot(gl_FragCoord.xy,vec2(2.07,5.67)))*1422.)*6.28;
          vec2 offset=vec2(cos(a),sin(a))*pixel*(float(i)*1.8+1.);
          glow+=clamp(texture2D(frame,uv+offset).rgb-vec3(.78),vec3(0.),vec3(1.));
        }
        col+=min(glow*.021,vec3(.85));
        col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
        col*=vec3(.91,.995,1.04)*(1.-.86*r);
        float grit=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.233))+floor(time*23.))*43758.54);
        col+=vec3((grit-.5)*.003)+vec3(.19,.012,.002)*shock*r;
        gl_FragColor=vec4(max(col,vec3(0.)),1.);
        #include <colorspace_fragment>
      }`});
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  return {scene,camera,target,uniforms};
}

export class Interior {
  constructor(h) {
    const scene=this.scene=new T.Scene();
    scene.background=new T.Color(0x040910);
    scene.fog=new T.FogExp2(0x0e1a24,0.091);
    scene.add(h.deck);
    const map=alloy(), cube=new T.BoxGeometry(), round=bevel();
    const metal=new T.MeshStandardMaterial({roughness:0.43,metalness:0.47,map,bumpMap:map,bumpScale:0.022});
    const bright=new T.MeshBasicMaterial({color:new T.Color(3.2,3.2,3.2)});
    const skin=new T.MeshStandardMaterial({roughness:0.26,metalness:0.19,bumpMap:map,bumpScale:0.05,side:T.DoubleSide});
    this.wall=new Pool(scene,cube,metal,7200,true);
    this.lamps=new Pool(scene,cube,bright,2600);
    this.pipe=new Pool(scene,new T.CylinderGeometry(1,1,1,14),metal,3000);
    this.armor=new Pool(scene,round,metal,1050,true);
    this.static=[this.wall,this.lamps,this.pipe,this.armor];
    this.flesh=new Pool(scene,new T.SphereGeometry(1,12,9),skin,2400,true);
    this.bone=new Pool(scene,new T.CylinderGeometry(0.3,1,1,8),skin,4800,true);
    this.spark=new Pool(scene,new T.SphereGeometry(1,8,6),bright,1800);
    this.tech=new Pool(scene,cube,metal,2200,true);
    this.strips=new Pool(scene,cube,bright,1500);
    this.dynamic=[this.flesh,this.bone,this.spark,this.tech,this.strips];
    this.rot=new T.Quaternion();
    this.dir=new T.Vector3();
    this.key=new T.SpotLight(0xffefd7,19,17,0.67,0.72,1.65);
    this.key.castShadow=true;
    this.key.shadow.mapSize.set(1024,1024);
    this.key.shadow.bias=-0.00035;
    this.key.shadow.normalBias=0.018;
    this.key.shadow.camera.near=0.09;
    this.flash=new T.PointLight(0xffc28a,0,6);
    this.core=new T.PointLight(0x49ffda,18,8);
    this.core.position.set(0,1.9,0);
    this.hemi=new T.HemisphereLight(0x96cffa,0x38252a,0.69);
    scene.add(this.hemi,this.key,this.key.target,this.flash,this.core);
    this.local=Array.from({length:6},()=>{const l=new T.PointLight(0x86dfff,0,6.8,1.7);scene.add(l);return l;});
    this.grade=grade();
    this.sources=[];
    this.sparks=[];
  }
  build(g,p) {
    this.floor=g.floor;this.px=p.x;this.pz=p.z;this.holeCount=g.holes.size;
    for (const pool of this.static) pool.mesh.count=0;
    this.sources.length=0;
    const steel=0x536273,black=0x18202b,ash=0x84919b;
    const w=this.wall, a=this.armor, glow=this.lamps;
    const openings=new Set();
    for (const gate of g.hatches.values()) for (const [x,z] of gate.def.tiles) openings.add(tileKey(x,z));
    for (const hole of g.holes.values()) openings.add(tileKey(hole.x+hole.nx,hole.z+hole.nz));
    for (const {x,z,area} of g.floor.values()) {
      if (!Number.isFinite(x+z) || Math.abs(x-p.x)>19 || Math.abs(z-p.z)>19) continue;
      const zone=AREAS[area], tint=zone?.trim || mint;
      const horizontal=zone && Math.abs(zone.x0+zone.x1)>Math.abs(zone.z0+zone.z1);
      const along=horizontal?x:z, across=horizontal?z:x;
      const angle=horizontal?Math.PI/2:0;
      const cut=g.eaten?.has(tileKey(x,z)) || g.detachKeys?.has(tileKey(x,z));
      if (cut) continue;
      if (along%4===0) {
        w.add(x,3.34,z,1.01,0.34,0.38,black,angle);
        w.add(x,3.19,z,0.99,0.05,0.42,ash,angle);
        if (across%4===0) {
          const emergency=(Math.abs(along+across)/4)%3===1;
          const c=emergency?0xff471e:0xb6ecff;
          glow.add(x,3.14,z,0.94,0.06,0.19,c,angle);
          this.sources.push({x,z,c,emergency});
        }
      }
      if (across%4===0) {
        for (const sign of [-1,1]) {
          const off=0.34*sign;
          this.pipe.add(x+(horizontal?0:off),3.12,z+(horizontal?off:0),0.065,1.01,0.065,sign<0?0x99624c:steel,this.rot.setFromAxisAngle(horizontal?axis:new T.Vector3(1,0,0),Math.PI/2));
        }
      }
      for (let j=0;j<4;j++) {
        const [dx,dz]=sides[j], k=tileKey(x+dx,z+dz);
        if (g.floor.has(k) || openings.has(k)) continue;
        const yaw=j*Math.PI/2;
        const panel=(pool,side,y,depth,width,height,thickness,color,tilt=0)=>pool.add(x+dx*depth+dz*side,y,z+dz*depth-dx*side,width,height,thickness,color,yaw,tilt);
        panel(w,0,1.9,0.57,1.02,3.84,0.21,black);
        panel(a,0,1.56,0.45,0.948,1.78,0.13,steel);
        panel(w,0,0.32,0.39,1,0.55,0.22,0x313947);
        panel(glow,0,0.24,0.272,0.87,0.028,0.02,tint);
        panel(w,0,2.77,0.36,1,0.5,0.23,steel);
        for (let i=0;i<5;i++) panel(w,0,2.61+i*0.073,0.237,0.78,0.032,0.044,black);
        panel(w,-0.46,1.66,0.33,0.084,3.32,0.19,black);
        if ((x+z)%3===0) {
          panel(a,0,1.62,0.3,0.33,3.22,0.32,ash);
          panel(w,0,1.62,0.13,0.24,2.86,0.04,black);
          panel(glow,0,1.96,0.105,0.073,1.72,0.045,white);
          panel(w,0,3.15,-0.02,0.38,0.76,0.78,black);
          panel(glow,0,2.76,-0.09,0.24,0.03,0.32,tint);
        } else {
          panel(w,0,1.1,0.365,0.68,0.34,0.05,black);
          for (let i=0;i<4;i++) panel(w,0,1+i*0.063,0.33,0.58,0.026,0.028,ash);
          panel(glow,0.23,1.58,0.37,0.18,0.034,0.045,amber);
        }
      }
    }
    for (const pool of this.static) pool.flush();
  }
  limb(x,y,z,X,Y,Z,r,color) {
    this.dir.set(X-x,Y-y,Z-z);
    const length=this.dir.length();
    this.rot.setFromUnitVectors(up,this.dir.normalize());
    this.bone.add((x+X)/2,(y+Y)/2,(z+Z)/2,r,length,r,color,this.rot);
  }
  creature(e,t,rank,p) {
    const {x,z}=e.pos, air=e.def.air, boss=e.def.boss || e.spBoss;
    const k=Math.min(boss?2.36:1.55,Math.max(0.65,e.def.radius*e.scale*2.35));
    const toward=Math.atan2(p.x-x,p.z-z), motion=Math.atan2(e.dir?.x||0,e.dir?.z||1);
    const a=toward+(e.attacking?0:0.55)*Math.atan2(Math.sin(motion-toward),Math.cos(motion-toward)), s=Math.sin(a), c=Math.cos(a);
    const phase=t*(e.attacking?13:7)+e.seed*25;
    const bob=Math.sin(phase)*0.043, base=air?0.46+Math.sin(phase/2)*0.13:0;
    const pale=e.hitT>0.74?0xffffff:boss?0xb39c77:0xa99c86;
    const hide=e.hitT>0.74?0x682b22:air?0x393046:0x311c27;
    const eye=boss?0xffbc47:e.elite?0x99aaff:0xff361b;
    const X=(u,f)=>x+(c*u+s*f)*k, Z=(u,f)=>z+(c*f-s*u)*k;
    const Y=y=>base+y*k;
    const orb=(pool,u,y,f,w,h,d,color,tilt=0)=>pool.add(X(u,f),Y(y),Z(u,f),w*k,h*k,d*k,color,a,tilt);
    const limb=(u,y,f,U,H,F,r,color)=>this.limb(X(u,f),Y(y),Z(u,f),X(U,F),Y(H),Z(U,F),r*k,color);
    const lunge=e.attacking?0.13+0.12*Math.sin(phase):0;
    const neck=0.93+bob, face=0.23+lunge;
    if (e.def.static || e.def.frigate || e.def.human) {
      this.tech.add(x,0.67*k,z,0.76*k,1.3*k,0.71*k,0x293143,a);
      this.strips.add(x,1.06*k,z,0.81*k,0.049,0.76*k,eye,a);
      for (const sign of [-1,1]) limb(sign*0.3,1,0,sign*0.55,0.18,0.45,0.16,pale);
      return;
    }
    if (e.type==='roller' && !e.attacking && rank<24) {
      orb(this.flesh,0,0.52,0,0.51,0.53,0.51,hide);
      for (let i=0;i<11;i++) {
        const u=t*4+i*TAU/11;
        for (const sign of [-1,1]) limb(sign*0.38,0.52+0.25*Math.sin(u),0.25*Math.cos(u),sign*0.03,0.52+0.56*Math.sin(u),0.56*Math.cos(u),0.07,pale);
      }
      orb(this.spark,0,0.53,0.51,0.15,0.042,0.074,eye);
      return;
    }
    if (rank<24 && (boss || e.def.tank || e.def.armor || e.def.radius>0.57)) {
      for (const sign of [-1,1]) {
        orb(this.flesh,sign*0.27,0.87+bob,-0.04,0.23,0.23,0.27,0x343543);
        for (let i=0;i<4;i++) limb(sign*0.27,0.96,0,sign*(0.39+i*0.075),1.46-i*0.12,-0.2,0.073,pale);
      }
    }
    orb(this.flesh,0,0.65+bob,-0.08,0.25,0.44,0.28,hide);
    orb(this.flesh,0,neck,face,0.19,0.27,0.21,pale,0.18*Math.sin(t*2+e.seed*5));
    orb(this.flesh,0,neck-0.085,face+0.16,0.105,0.14+lunge*0.25,0.07,0x130712);
    for (const sign of [-1,1]) {
      orb(this.spark,0.086*sign,neck+0.061,face+0.182,0.026,0.011,0.025,eye,sign*0.45);
      const swing=Math.sin(phase)*sign;
      if (rank>48) continue;
      const knee=0.38+0.18*swing;
      limb(sign*0.13,0.48+bob,0,sign*0.32,knee,0.19,0.107,hide);
      limb(sign*0.32,knee,0.19,sign*0.4,0.04+Math.max(0,swing)*0.14,-0.13+swing*0.29,0.065,pale);
      const reach=e.attacking?0.78:0.31+swing*0.23;
      limb(sign*0.16,neck,-0.09,sign*0.59,0.82-swing*0.17,-0.17,0.104,hide);
      limb(sign*0.59,0.82-swing*0.17,-0.17,sign*0.47,0.29+lunge,reach,0.078,pale);
      if (air) {
        const flap=0.64+Math.sin(phase*1.6)*0.41;
        orb(this.flesh,sign*0.46,1.05,-0.13,0.49,0.049,0.21,0x46344b,sign*flap);
        limb(sign*0.2,0.9,-0.05,sign*0.84,1.12+flap*0.44,-0.03,0.052,pale);
      }
      if (rank>18) continue;
      for (let j=0;j<4;j++) {
        limb(sign*(0.34+j*0.058),0.32+lunge,reach,sign*(0.28+j*0.046),0.045+lunge,reach+0.19,0.017,pale);
        limb(sign*0.07,0.51+j*0.093,0.2,sign*0.27,0.59+j*0.1,0.048,0.034,pale);
        limb(sign*(0.018+j*0.022),neck-0.02,face+0.21,sign*0.025*j,neck-0.12,face+0.225,0.013,white);
        if (boss || j<2) limb(sign*0.17,neck,-0.12,sign*(0.27+j*0.1),1.39-j*0.063,-0.34,0.062,hide);
      }
    }
  }
  burst(h,x,y,z,size,color) {
    if (this.sparks.length>=12 || (h.g.player.pos.x-x)**2+(h.g.player.pos.z-z)**2>100) return;
    this.sparks.push({x,y,z,size,color,time:h.elapsed});
  }
  populate(h) {
    const g=h.g,p=g.player.pos,t=h.elapsed;
    for (const pool of this.dynamic) pool.mesh.count=0;
    const tech=this.tech, strips=this.strips;
    for (let i=this.sparks.length-1;i>=0;i--) {
      const o=this.sparks[i], age=t-o.time;
      if (age>0.42 || age<0) { this.sparks.splice(i,1);continue; }
      for (let j=0;j<14;j++) {
        const a=j*2.4, r=age*o.size*1.7, k=0.024*(1-age/0.42);
        this.spark.add(o.x+Math.sin(a)*r,Math.max(0.05,o.y+age*(j%5)-age*age*6),o.z+Math.cos(a)*r,k,k*1.5,k*3,j%3?o.color:white,a);
      }
    }
    const nearby=(x,z,r=15)=>(x-p.x)**2+(z-p.z)**2<r*r;
    for (const m of g.machines) if (nearby(m.x,m.z)) {
      tech.add(m.x,0.78,m.z,0.91,1.56,0.91,0x344653);
      for (let i=0;i<5;i++) tech.add(m.x,0.39+i*0.18,m.z,0.98,0.084,0.98,0x121d29);
      strips.add(m.x,1.41,m.z,0.99,0.036,0.99,m.dead?amber:mint);
    }
    for (const gate of g.hatches.values()) {
      const {nx,nz,tiles}=gate.def;
      for (const [x,z] of tiles) if (nearby(x,z,24)) {
        const yaw=nx?Math.PI/2:0;
        tech.add(x,3.21,z,1.01,0.91,0.32,0x303a44,yaw);
        strips.add(x,2.77,z,0.88,0.066,0.39,gate.broken?amber:mint,yaw);
        if (!gate.broken) {
          tech.add(x,1.38,z,1,2.76,0.22,0x57616a,yaw);
          for (let i=0;i<7;i++) tech.add(x,i*0.39+0.12,z,1,0.07,0.25,0x141b27,yaw);
          strips.add(x-nx*0.14,1.34,z-nz*0.14,0.72,0.05,0.02,amber,yaw);
        }
      }
    }
    if (nearby(0,0,20)) {
      this.flesh.add(0,1.66,0,0.96,1.53,0.96,0x0d3345);
      for (let i=0;i<16;i++) {
        const a=i*TAU/16, x=Math.sin(a),z=Math.cos(a);
        tech.add(x*1.33,1.72,z*1.33,0.16,3.4,0.24,0x374957,a);
        strips.add(x*1.12,1.61,z*1.12,0.2,2.71,0.04,0x41ffcb,a);
        for (const y of [0.2,0.49,2.83,3.11]) tech.add(x*1.3,y,z*1.3,0.56,0.16,0.44,0x546479,a);
      }
    }
    for (const s of g.structures) {
      if (!nearby(s.x,s.z,11) || s.dead) continue;
      const wall=s.type==='wall', live=s.fired>0;
      const y=wall?0.15:0.095;
      tech.add(s.x,y,s.z,0.83,y*2,0.77,0x293844);
      strips.add(s.x,y*2,s.z,0.58,0.014,0.037,s.off>0?amber:0x31818d);
      if (!wall && !nearby(s.x,s.z,1.1)) {
        tech.add(s.x,0.29,s.z,0.36,0.22,0.43,0x607382,s.aim||0);
        tech.add(s.x,0.4,s.z,0.092,0.082,0.74,0x18202d,s.aim||0);
        if (live) this.spark.add(s.x,0.43,s.z,0.034,0.034,0.034,amber);
      }
    }
    for (const r of g.robots) if (nearby(r.pos.x,r.pos.z,8)) {
      const {x,z}=r.pos;
      tech.add(x,0.42,z,0.39,0.26,0.48,0x507080);
      strips.add(x,0.52,z,0.41,0.036,0.49,mint);
    }
    for (const m of g.mono.list) {
      this.limb(m.x,1.58,m.z,m.x,3.15,m.z,0.61,0x552442);
      this.limb(m.x,1.58,m.z,m.x,0.09,m.z,0.61,0x552442);
      for (let j=0;j<6;j++) {
        const a=t*1.6+j*TAU/6;
        strips.add(m.x+0.65*Math.sin(a),1.52+0.26*Math.sin(2*a),m.z+0.65*Math.cos(a),0.065,1.7,0.08,0xff288a,a);
      }
    }
    for (const risk of g.hz.list) {
      if (risk.kind==='fall') {
        const obj=risk.objs[0];
        this.spark.add(obj.position.x,0.13,obj.position.z,0.6,0.07,0.6,amber);
      } else if (risk.kind==='circle') {
        for (let j=0;j<40;j++) {
          const a=j*TAU/40;
          strips.add(risk.x+Math.sin(a)*risk.r,0.088,risk.z+Math.cos(a)*risk.r,risk.r*0.13,0.052,0.09,0xff2307,a);
        }
      } else if (risk.kind==='line') {
        const edge=risk.objs[1];
        strips.add(edge.position.x,0.094,edge.position.z,edge.scale.x,0.012,edge.scale.y,0x990c01,-edge.rotation.z);
      }
    }
    const contacts=this.visible ||= [];
    contacts.length=0;
    for (const e of g.enemies) {
      if (e.hp<=0 || e.vis<0.5 || e.under || e.state==='approach' || !nearby(e.pos.x,e.pos.z,19)) continue;
      if (!h.frustum.intersectsSphere(this.bound(e))) continue;
      contacts.push(e);
    }
    contacts.sort((a,b)=>a.pos.distanceToSquared(p)-b.pos.distanceToSquared(p));
    for (let i=0;i<contacts.length;i++) this.creature(contacts[i],t,i,p);
    for (const b of g.bullets) {
      const {x,y,z}=b.pos;
      if (!nearby(x,z,12)) continue;
      if (b.source==='player') {
        if (nearby(x,z,1)) continue;
        strips.add(x,y,z,0.014,0.014,0.29,white,Math.atan2(b.vel.x,b.vel.z));
      } else if (['enemy','web','emp','grenade'].includes(b.source)) {
        this.spark.add(x,y,z,0.095,0.095,0.095,b.source==='grenade'?mint:amber);
      }
    }
    for (const f of g.flares) this.spark.add(f.x,0.21,f.z,0.11,0.21,0.11,amber);
    for (const o of g.voids||[]) this.spark.add(o.x,0.45,o.z,0.43,0.43,0.43,0x943dfc);
    for (const pool of this.dynamic) pool.flush();
  }
  bound(e) {
    const s=this.sphere ||= new T.Sphere();
    s.center.copy(e.pos); s.center.y=0.83;
    s.radius=Math.max(1.6,e.def.radius*e.scale*3);
    return s;
  }
  draw(h) {
    const g=h.g,p=g.player.pos,r=g.renderer,t=h.elapsed;
    if (this.floor!==g.floor || this.holeCount!==g.holes.size || Math.abs(p.x-this.px)>5 || Math.abs(p.z-this.pz)>5) this.build(g,p);
    this.populate(h);
    const blackout=h.echo<0.37 && this.visible.length===0;
    this.key.position.copy(h.eye.position);
    h.eye.getWorldDirection(this.key.target.position).multiplyScalar(5).add(this.key.position);
    this.key.intensity=blackout?2:20+8*h.aim;
    this.flash.position.copy(h.eye.position);
    this.flash.intensity=h.kick**3*9;
    this.core.intensity=12+Math.sin(t*2)*4;
    const scan=t-h.lastScan;
    if (scan<1.6) this.key.intensity+=12*Math.sin(scan*Math.PI/1.6);
    for (const s of this.sources) s.d=(s.x-p.x)**2+(s.z-p.z)**2;
    this.sources.sort((a,b)=>a.d-b.d);
    this.local.forEach((l,i)=>{
      const s=this.sources[i];
      if (!s) { l.intensity=0;return; }
      l.position.set(s.x,2.97,s.z);l.color.set(s.c);
      l.intensity=Math.max(0,1-s.d/72)*(s.emergency?6+4*Math.sin(t*2+s.x):blackout?0.15:7);
    });
    const pass=this.grade, size=r.getDrawingBufferSize(pass.uniforms.pixel.value);
    const auto=r.autoClear, prev=r.getRenderTarget(), shadows=r.shadowMap.enabled;
    try {
      r.shadowMap.enabled=true;r.shadowMap.needsUpdate=true;
      if (r.extensions.has('EXT_color_buffer_float')) {
        pass.target.setSize(size.x,size.y);
        r.setRenderTarget(pass.target);
      }
      r.render(this.scene,h.eye);
      r.autoClear=false;r.clearDepth();r.render(h.weapon,h.hand);
      if (r.getRenderTarget()===pass.target) {
        r.setRenderTarget(prev);
        size.set(1/size.x,1/size.y);
        pass.uniforms.time.value=t;
        pass.uniforms.shock.value=Math.max(0,1-g.player.hurt*2);
        r.render(pass.scene,pass.camera);
      }
    } finally {
      r.setRenderTarget(prev);r.autoClear=auto;r.shadowMap.enabled=shadows;
    }
  }
}
