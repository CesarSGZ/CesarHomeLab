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
  assert.ok(h.point(8).distanceTo(new Vector3(1.95,0,1)) < 1e-8);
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
