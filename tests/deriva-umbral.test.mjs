import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../control/vendor/three.module.min.js';
import { approachChart, LaserBank, TacticalFx } from '../control/deriva/tactical.js';
import { bevel } from '../control/deriva/helmet.js';

test('La previsión conserva todos los grupos y no modifica la oleada',()=>{
  const plan=Object.freeze([{t:0},{t:2},{t:2},{t:5}].map(Object.freeze));
  const html=approachChart(plan);
  assert.equal(approachChart([]),'');
  assert.equal([...html.matchAll(/title="(\d+) llegadas"/g)].reduce((s,m)=>s+Number(m[1]),0),4);
  assert.equal((html.match(/class="peak"/g)||[]).length,1);
});

test('El láser conserva extremos, contracción y limpieza sin tocar los objetivos',()=>{
  const scene=new T.Scene(), bank=new LaserBank(scene);
  const target={pos:new T.Vector3(5,0,4),def:{air:true}};
  const g={enemies:[target]}, s={x:1,z:1,aim:0,beam:target};
  bank.begin(1);
  for(let i=0;i<100;i++) bank.add(g,s);
  bank.end();
  assert.equal(bank.mesh.count,100);
  assert.equal(scene.children.length,1);
  const m=new T.Matrix4();bank.mesh.getMatrixAt(0,m);
  assert.ok(new T.Vector3(-0.5,0,0).applyMatrix4(m).distanceTo(new T.Vector3(1,0.62,1.6))<1e-5);
  assert.ok(new T.Vector3(0.5,0,0).applyMatrix4(m).distanceTo(new T.Vector3(5,0.9,4))<1e-5);
  assert.equal(target.pos.y,0);
  bank.begin(2);g.enemies=[];bank.add(g,s);bank.end();
  assert.equal(bank.mesh.visible,false);
});

test('El reactor y las alarmas tienen presupuesto acotado y también se ven en primera persona',()=>{
  const scene=new T.Scene(), fx=new TacticalFx(scene);
  const g={phase:'wave',fxK:1,animT:1,hatches:new Map(),helmet:{on:false}};
  for(let n=0;n<100;n++) fx.impact(g,2,2,3,0xffffff);
  fx.tick(g,1.2,0.9);assert.equal(fx.mesh.count,9);
  fx.tick(g,2,0.9);assert.equal(fx.mesh.count,1);
  g.helmet.on=true;fx.tick(g,3,0.9);assert.equal(fx.mesh.count,1);
});

test('El bisel no altera el volumen exterior de los paneles',()=>{
  const geo=bevel();
  geo.computeBoundingBox();
  assert.deepEqual(geo.boundingBox.max.toArray(),[0.5,0.5,0.5]);
  assert.ok(geo.attributes.normal.array.every(Number.isFinite));
});

test('La primera persona corre al mismo ritmo que la vista desde arriba', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL('../control/deriva/engine.js', import.meta.url), 'utf8'), frame = src.slice(src.indexOf('  frame(now) {'), src.indexOf('  update(dt) {'));
  assert.ok(!/helmet[^;\n]*\*\s*0?\.\d/.test(frame), 'sin cámara lenta propia'); assert.ok(/needsUpdate = !this\.sun\.shadow\.map/.test(src), 'al cambiar las sombras se dibujan en el acto (si no, desaparece todo lo iluminado)');
});
