import assert from 'node:assert/strict';
import { register } from 'node:module';

const three = new URL('../vendor/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export const resolve=(s,c,n)=>s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c);`));
globalThis.window = { addEventListener() {} };

const THREE = await import('three');
const { createTrack } = await import('../src/track.js');
const { createKartController } = await import('../src/kart_controller.js');
const { createRace } = await import('../src/race.js');
const { createAI } = await import('../src/ai.js');
const { A, B } = await import('../src/track_geometry.js');

function setup(options) {
  const scene = new THREE.Scene(), track = createTrack(scene);
  const player = createKartController(scene, track.grid.player);
  const ai = createAI(scene, track, options);
  const events = [];
  const race = createRace(track, [player, ai.kart], (e, d) => events.push([e, d]));
  return { track, player, ai, race, events };
}
function place(kart, t) { kart.state.x = A * Math.cos(t); kart.state.z = B * Math.sin(t); }
function sweep(g, kart, t0, t1) {
  const n = Math.ceil(Math.abs(t1 - t0) / 0.005);
  for (let i = 0; i <= n; i++) { place(kart, t0 + (t1 - t0) * i / n); g.race.update(); }
}
function drive(g, frames) {
  for (let i = 0; i < frames; i++) { g.ai.update(1 / 60); g.race.update(); }
}
const TAU = Math.PI * 2;
const test = (name, fn) => { fn(); console.log('OK', name); };

test('IA: 3 vueltas sin caer en trampas', () => {
  const g = setup(); drive(g, 60 * 90);
  assert.ok(g.race.racers[1].finished);
  assert.equal(g.events.filter((e) => e[0] === 'respawn').length, 0);
});
test('IA: la esquiva evita las 2 trampas estando en su carril', () => {
  for (const [index, offset] of [[0, 4], [1, -4]]) {
    for (const avoidHazards of [true, false]) {
      const g = setup({ avoidHazards }), h = g.track.hazards[index];
      const t = Math.atan2(h.z / B, h.x / A) - 0.6;
      const nx = B * Math.cos(t), nz = A * Math.sin(t), l = Math.hypot(nx, nz);
      Object.assign(g.ai.kart.state, { x: A * Math.cos(t) + nx / l * offset, z: B * Math.sin(t) + nz / l * offset,
        heading: Math.atan2(-A * Math.sin(t), B * Math.cos(t)) });
      Object.assign(g.race.racers[1], { px: g.ai.kart.state.x, pz: g.ai.kart.state.z });
      drive(g, 150);
      const died = g.events.some((e) => e[0] === 'respawn' && e[1].hazard === h.id);
      if (avoidHazards) assert.ok(!died, h.id);
    }
  }
});
test('radio de trampa = 2.5 + radio del kart', () => {
  for (const [dist, dies] of [[3.4, true], [3.6, false]]) {
    const g = setup(), h = g.track.hazards[0], r = g.race.racers[0];
    const k = (Math.hypot(h.x, h.z) - dist) / Math.hypot(h.x, h.z);
    r.px = g.player.state.x = h.x * k; r.pz = g.player.state.z = h.z * k;
    g.race.update();
    assert.equal(g.events.some((e) => e[0] === 'respawn'), dies, `d=${dist}`);
  }
});
test('posiciones: adelantamiento y evento solo al cambiar', () => {
  const g = setup();
  g.race.update();
  assert.equal(g.race.racers[0].position, 1);
  g.race.update();
  assert.equal(g.events.filter((e) => e[0] === 'POSITIONS_UPDATED').length, 1);
  sweep(g, g.ai.kart, 0.04, 0.5);
  assert.equal(g.race.racers[1].position, 1);
  assert.equal(g.events.filter((e) => e[0] === 'POSITIONS_UPDATED').length, 2);
});
test('retroceder no da ventaja ni vueltas', () => {
  const g = setup(); sweep(g, g.player, 0.08, -1);
  assert.equal(g.race.racers[0].lap, 0);
  assert.equal(g.race.racers[0].progress, 0);
  assert.equal(g.race.racers[1].position, 1);
});
test('posiciones se conservan al terminar', () => {
  const g = setup();
  sweep(g, g.ai.kart, 0.04, TAU * 3 + 0.1);
  sweep(g, g.player, 0.08, TAU * 3 + 0.5);
  assert.deepEqual(g.race.racers.map((r) => r.position), [2, 1]);
});
test('histéresis de estado 0.25', () => {
  const g = setup(), s = g.player.state, r = g.race.racers[0];
  const at = (x) => { r.px = s.x = x; r.pz = s.z = 0; g.race.update(); return r.trackStatus; };
  assert.equal(at(65.6), 'ON_TRACK');
  assert.equal(at(65.8), 'EDGE');
  assert.equal(at(65.4), 'EDGE');
  assert.equal(at(65.2), 'ON_TRACK');
});
