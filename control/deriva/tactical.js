import * as T from '../vendor/three.module.min.js';

// Shared GPU animation for reactor telemetry, hatch alarms and expanding impact rings.
export class TacticalFx {
  constructor(scene) {
    this.time={value:0};
    this.events=[];
    this.matrix=new T.Matrix4();
    this.col=new T.Color();
    const material=new T.ShaderMaterial({
      uniforms:{clock:this.time}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:`
        varying vec2 local;
        varying vec3 tint;
        void main(){
          local=uv*2.-1.;
          tint=instanceColor;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 local;
        varying vec3 tint;
        uniform float clock;
        void main(){
          float r=length(local);
          if(r>1.) discard;
          float a=atan(local.y,local.x);
          float tick=smoothstep(.72,.92,cos(40.*a+clock*.8));
          float edge=1.-smoothstep(.006,.026,abs(r-.82));
          float dash=step(.16,cos(a*4.-clock*1.6));
          float ring=1.-smoothstep(.007,.03,abs(r-.675));
          float spin=pow(max(0.,cos(a*2.+clock*2.7)),6.);
          float light=.18*(1.-r)+edge*(.23+tick*.76)+ring*dash*(.35+spin*.6);
          light+=.17*exp(-abs(r-.71)*11.)*(1.+spin);
          gl_FragColor=vec4(tint,light);
          #include <colorspace_fragment>
        }`
    });
    const m=this.mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,32);
    m.setColorAt(0,this.col);
    m.count=0;m.frustumCulled=false;m.userData.plain=true;m.renderOrder=2;
    scene.add(m);
  }
  impact(g,x,z,size,color) {
    if (size<1.6 || this.events.length>=8 || g.fxK<0.6) return;
    this.events.push({x,z,size,color,born:g.animT});
  }
  add(x,z,size,color,k=1) {
    const m=this.mesh;
    if (m.count===32) return;
    m.setMatrixAt(m.count,this.matrix.makeScale(size,1,size).setPosition(x,0.115,z));
    m.setColorAt(m.count++,this.col.set(color).multiplyScalar(k));
  }
  tick(g,t,health) {
    const m=this.mesh;
    m.count=0;
    this.time.value=t;
    if (g.phase!=='wave') this.events.length=0;
    if (g.raid || g.mission || g.fxK<0.4) return;
    this.add(0,0,6.45,health<0.3?0xff542b:0x46ffe3);
    for (const h of g.hatches.values()) {
      if (!h.broken && h.hp>h.maxHp*0.4) continue;
      if (!g.helmet?.on && !g.batcher.sees(h.cx,0,h.cz,3)) continue;
      this.add(h.cx,h.cz,3.8,h.broken?0xff381d:0xff9f35,0.72+0.28*Math.sin(t*5));
    }
    for (let i=this.events.length-1;i>=0;i--) {
      const o=this.events[i], k=(t-o.born)/0.58;
      if (k>=1 || k<0) { this.events.splice(i,1);continue; }
      this.add(o.x,o.z,o.size*(1-(1-k)**3)*2.5,o.color,1-k);
    }
    for (const [a,n] of [[m.instanceMatrix,16],[m.instanceColor,3]]) {
      a.clearUpdateRanges();a.addUpdateRange(0,m.count*n);a.needsUpdate=true;
    }
  }
}

export function approachChart(schedule) {
  if (!schedule.length) return '';
  const bins=Array(28).fill(0);
  let duration=1;
  for (const e of schedule) duration=Math.max(duration,e.t||0);
  for (const e of schedule) bins[Math.min(27,Math.floor((e.t||0)*28/duration))]++;
  const peak=Math.max(...bins);
  return `<div class="dv-inbound" title="Llegadas previstas en cada tramo de la oleada, sin contar refuerzos"><div><span>ENTRADAS</span><strong>${schedule.length.toLocaleString('es-ES')}</strong><span>EN ${Math.ceil(duration)} s</span></div><div class="dv-timeline">${bins.map(n=>`<i style="height:${Math.max(4,n*100/peak)}%" class="${n===peak?'peak':''}" title="${n} llegadas"></i>`).join('')}</div></div>`;
}

// All continuous weapons share a strip. The shader draws the hot centre and moving charge.
export class LaserBank {
  constructor(scene) {
    this.from=new T.Vector3();this.to=new T.Vector3();
    this.dir=new T.Vector3();this.side=new T.Vector3();
    this.axis=new T.Vector3(0,1,0);this.third=new T.Vector3();
    this.transform=new T.Matrix4();this.color=new T.Color();
    this.time={value:0};
    this.targets=new Set();
    const material=new T.ShaderMaterial({
      uniforms:{clock:this.time}, transparent:true, depthWrite:false, side:T.DoubleSide,
      vertexShader:`
        varying vec2 st;
        varying float heat;
        void main(){
          st=uv;heat=instanceColor.r;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        varying float heat;
        uniform float clock;
        void main(){
          float d=abs(st.y-.5)*2.;
          float pulse=pow(max(0.,cos(st.x*14.-clock*17.)),8.);
          float core=1.-smoothstep(.085,.29,d);
          float haze=.55*(1.-d)*(1.-d);
          vec3 c=mix(vec3(.96,.025,.17),vec3(1.,.67,.88),core*(.56+.44*pulse));
          gl_FragColor=vec4(c,(core*.83+haze)*heat);
          #include <colorspace_fragment>
        }`
    });
    material.forceSinglePass=true;
    const m=this.mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,4096);
    m.setColorAt(0,this.color);m.count=0;m.frustumCulled=false;m.userData.plain=true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
  }
  begin(t) {
    this.time.value=t;
    this.mesh.count=0;
    this.targets.clear();
  }
  add(g,s,b=s.beam) {
    const m=this.mesh;
    if (m.count>=m.instanceMatrix.count || s.dead || s.off>0) return;
    if (!this.targets.size) for (const e of g.enemies) this.targets.add(e);
    if (!this.targets.has(b)) return;
    const a=this.from.set(s.x+Math.sin(s.aim)*0.6,0.62,s.z+Math.cos(s.aim)*0.6);
    const end=this.to.set(b.pos.x,b.def.air?0.9:0.4,b.pos.z);
    if (g.dv) { g.warpVec(a); g.warpVec(end); }
    this.dir.subVectors(end,a);
    // From above the strip lies flat; in first person it faces the eye.
    if (g.helmet?.on) this.axis.copy(g.helmet.eye.position).sub(a); else this.axis.set(0,1,0);
    this.side.crossVectors(this.dir,this.axis).normalize().multiplyScalar(0.18);
    this.third.crossVectors(this.dir,this.side).normalize();
    this.transform.makeBasis(this.dir,this.side,this.third).setPosition(a.lerp(end,0.5));
    m.setMatrixAt(m.count,this.transform);
    m.setColorAt(m.count++,this.color.setRGB(0.5+(s.rampK||1)/8,0,0));
  }
  end() {
    const m=this.mesh;
    m.visible=m.count>0;
    if (!m.visible) return;
    for (const [a,n] of [[m.instanceMatrix,16],[m.instanceColor,3]]) {
      a.clearUpdateRanges();a.addUpdateRange(0,m.count*n);a.needsUpdate=true;
    }
  }
}
