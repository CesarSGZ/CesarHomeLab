import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../control/vendor/three.module.min.js';
import { Helmet, advanceRound } from '../control/deriva/helmet.js';

test('La marcha y las habilidades siguen la mira y respetan su alcance', () => {
  const h = Object.create(Helmet.prototype);
  h.g = {player:{pos:new Vector3(3,0,1)}};
  h.yaw = Math.PI/2;
  h.pitch = 0;
  assert.ok(h.move(new Vector3(0,0,-1)).distanceTo(new Vector3(-1,0,0)) < 1e-8);
  assert.ok(h.point(8).distanceTo(new Vector3(-5,0,1)) < 1e-8);
  h.pitch = -Math.PI/4;
  assert.ok(h.point(8).distanceTo(new Vector3(1.2,0,1)) < 1e-8);
});

function trial(height,pierce) {
  const hits = [];
  const enemies = [0.28,1.35].map(x => ({
    pos:new Vector3(x,0,0), mesh:{position:new Vector3()}, hp:3, def:{radius:0.21}, scale:1
  }));
  const g = {
    near:()=>enemies, floor:{has:()=>true}, burst(){},
    rifleHit(b,e){ hits.push(e.pos.x); return pierce; }
  };
  const b = {pos:new Vector3(0,height,0), vel:new Vector3(30,0,0), mesh:{position:new Vector3()}, max:0.45, life:0.45};
  const alive = advanceRound(g,b,0.05);
  return {alive,hits};
}

test('El disparo manual alcanza incluso a quemarropa con un paso de 50 ms', () => {
  assert.deepEqual(trial(0.9,false),{alive:false,hits:[0.28]});
  assert.deepEqual(trial(0.9,true),{alive:true,hits:[0.28,1.35]});
  assert.deepEqual(trial(2,false),{alive:true,hits:[]});
});

import { detailLimit } from '../control/deriva/fluidez.js';
import { route } from '../control/deriva/navigation.js';
import { tileKey } from '../control/deriva-model.js';

test('La ruta rodea los obstáculos y termina dentro de la estación', () => {
  const floor=new Map();
  for (let x=0;x<5;x++) for (let z=0;z<4;z++) floor.set(tileKey(x,z),{x,z});
  const g={floor,walkable:(x,z)=>x!==2 || z===3};
  const path=route(g,{x:0,z:0},{x:8,z:0});
  assert.equal(path.length,10);
  assert.ok(path.every(n=>g.walkable(n.x,n.z)));
  assert.equal(path.at(-1).x,4);
  assert.equal(path.at(-1).z,0);
});

test('El límite de detalle coincide con la ordenación completa incluso con distancias repetidas', () => {
  for (const n of [1,2,37,520,720]) {
    const a=Array.from({length:n},(_,i)=>(i*31)%89);
    const sorted=a.slice().sort((x,y)=>x-y);
    for (const arr of [a,sorted,sorted.slice().reverse(),a.map(()=>3)]) {
      const expected=arr.slice().sort((x,y)=>x-y);
      for (let k=0;k<n;k++) assert.equal(detailLimit(arr.slice(),k),expected[k]);
    }
  }
});

// A helmet with no page: only its eyes, over a flat floor.
const eyes = (enemies, o = {}) => Object.assign(Object.create(Helmet.prototype), { mode: 'ayuda', yaw: 0, pitch: -0.2, lock: null, trigger: false,
  g: { player: { pos: new Vector3(0, 0, 0) }, floor: { has: () => true }, passKeys: new Set(), enemies, targetable: (e, p, r) => e.pos.distanceTo(p) < r, bossIn: () => null, nearestEnemy: (p, r, ok) => enemies.filter(e => ok(e) && e.pos.distanceTo(p) < r).sort((a, b) => a.pos.length() - b.pos.length())[0] || null } }, o);
const foe = (x, z, extra = {}) => ({ pos: new Vector3(x, 0, z), hp: 5, scale: 1, def: { radius: 0.35 }, mesh: { position: new Vector3() }, ...extra });

test('La ayuda dobla el disparo hacia quien está bajo la mira, y solo hacia él', () => {
  const near = foe(0.5, -6), side = foe(3, -4), h = eyes([side, near]); assert.equal(h.think(), false, 'sin apretar no dispara'); assert.equal(h.lock, near);
  const s = h.shotAt(); assert.ok(Math.abs(s.yaw - Math.atan2(0.5, -6)) < 1e-9); assert.ok(1.8 + s.slope * Math.hypot(0.5, 6) < 1.2, 'la bala llega a la altura del cuerpo');
  const free = eyes([side, near], { mode: 'libre', trigger: true }); assert.equal(free.think(), true); assert.equal(free.lock, null); assert.equal(free.shotAt().yaw, Math.PI);
  assert.equal(eyes([side]).think(), false); const far = eyes([side]); far.think(); assert.equal(far.lock, null, 'a un lado de la mira no hay ayuda');
});

test('En automático dispara solo a los que tienes delante, con el mismo alcance que desde arriba', () => {
  const behind = foe(0, 3), wide = foe(3, -5), out = foe(0.2, -9.5), h = eyes([behind, wide], { mode: 'auto' }); assert.equal(h.think(), true); assert.equal(h.lock, wide);
  const alone = eyes([behind], { mode: 'auto' }); assert.equal(alone.think(), false); const away = eyes([out], { mode: 'auto', yaw: 0.3 }); assert.equal(away.think(), false);
});

import { clearView, outline } from '../control/deriva/shell.js';
test('El interior rodea todo el suelo sin tapar compuertas, y nadie se marca a través de una pared', () => {
  const floor = new Map(), put = (x0, x1, z0, z1, area) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) floor.set(tileKey(x, z), { x, z, area }); }; put(0, 4, 0, 4, 'hangar'); put(5, 7, 2, 2, 'wcor'); const gates = new Set([tileKey(-1, 2)]), o = outline(floor, gates);
  assert.deepEqual(o.doors.map(d => d.slice(0, 4)), [[0, 2, -1, 0]]); assert.equal(o.arches.length, 1); assert.equal(o.roof.length, 28); assert.equal(o.walls.length, 20 - 1 - 1 + 7);
  assert.equal(clearView(floor, gates, 0, 2, 7, 2), true); assert.equal(clearView(floor, gates, 0, 4, 7, 2), false); assert.equal(outline(floor, gates, k => k === tileKey(0, 0)).roof.length, 27, 'lo que se come un jefe pierde sus paredes');
});
