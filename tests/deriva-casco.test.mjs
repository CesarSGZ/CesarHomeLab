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
  assert.ok(h.point(8).distanceTo(new Vector3(1.78,0,1)) < 1e-8);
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
