import assert from 'node:assert/strict';
import { register } from 'node:module';

// Resuelve 'three' a vendor/ sin instalar nada.
const three = new URL('../vendor/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export const resolve=(s,c,n)=>s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c);`));
globalThis.window = { addEventListener() {} };

const THREE = await import('three');
const { createTrack } = await import('../src/track.js');
const { createKartController } = await import('../src/kart_controller.js');
const { createRace } = await import('../src/race.js');
const { A, B } = await import('../src/track_geometry.js');

function setup() {
  const scene = new THREE.Scene(), track = createTrack(scene);
  const kart = createKartController(scene, track.spawn);
  const events = [];
  return { track, kart, events, race: createRace(track, kart, (e, d) => events.push([e, d])) };
}
// Mueve el kart por la línea central de t0 a t1.
function sweep({ kart, race }, t0, t1) {
  const n = Math.ceil(Math.abs(t1 - t0) / 0.005);
  for (let i = 1; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n;
    kart.state.x = A * Math.cos(t); kart.state.z = B * Math.sin(t);
    race.update();
  }
}
const TAU = Math.PI * 2;
const test = (name, fn) => { fn(); console.log('OK', name); };

test('estados de pista', () => {
  const { track } = setup(), o = {};
  for (const [x, status] of [[60, 'ON_TRACK'], [65.8, 'EDGE'], [54.2, 'EDGE'], [66.1, 'OFF_TRACK'], [53.9, 'OFF_TRACK']])
    assert.equal(track.locate(x, 0, o).status, status, `x=${x}`);
});
test('3 vueltas por la línea central', () => {
  const g = setup(); sweep(g, 0.08, TAU * 3 + 0.1);
  assert.equal(g.race.state.lap, 3); assert.ok(g.race.state.finished);
  assert.equal(g.events.filter((e) => e[0] === 'respawn').length, 0);
});
test('en retroceso no suma', () => {
  const g = setup(); sweep(g, 0.08, -TAU * 3);
  assert.equal(g.race.state.lap, 0); assert.equal(g.race.state.nextCheckpoint, 1);
});
test('vaivén en meta no suma', () => {
  const g = setup();
  for (let i = 0; i < 5; i++) { sweep(g, 0.08, -0.08); sweep(g, -0.08, 0.08); }
  assert.equal(g.race.state.lap, 0);
});
test('saltarse un checkpoint no suma', () => {
  const g = setup(); sweep(g, Math.PI * 0.9, Math.PI * 1.1);
  assert.equal(g.race.state.nextCheckpoint, 1);
});
test('2 trampas: respawn, velocidad cero y progreso intacto', () => {
  const g = setup();
  g.race.state.lap = 1; g.race.state.lastCheckpoint = 1; g.race.state.nextCheckpoint = 2;
  for (const h of g.track.hazards) {
    Object.assign(g.kart.state, { x: h.x, z: h.z, vx: 9, vz: 9, speed: 12 });
    g.race.update();
    const s = g.kart.state, cp = g.track.checkpoints[1];
    assert.deepEqual([s.x, s.z, s.heading, s.vx, s.vz, s.speed], [cp.x, cp.z, cp.heading, 0, 0, 0]);
    assert.deepEqual([g.race.state.lap, g.race.state.nextCheckpoint], [1, 2]);
  }
});
test('muro con el controlador real', () => {
  const g = setup(), o = {};
  g.kart.touch.accelerate = true;
  for (let i = 0; i < 600; i++) {
    g.kart.update(1 / 60); g.race.update();
    assert.ok(g.track.locate(g.kart.state.x, g.kart.state.z, o).distance <= 6.01);
  }
});
test('piloto automático completa 3 vueltas', () => {
  const g = setup(), s = g.kart.state;
  for (let i = 0; i < 60 * 180 && !g.race.state.finished; i++) {
    const t = Math.atan2(s.z / B, s.x / A) + 0.18;
    let err = Math.atan2(A * Math.cos(t) - s.x, B * Math.sin(t) - s.z) - s.heading;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    Object.assign(g.kart.touch, { accelerate: s.speed < 18, steerLeft: err > 0.03, steerRight: err < -0.03 });
    g.kart.update(1 / 60); g.race.update();
  }
  assert.ok(g.race.state.finished);
});
