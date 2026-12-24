import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const three = new URL('../vendor/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export const resolve=(s,c,n)=>s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c);`));
globalThis.window = { addEventListener() {} };

const THREE = await import('three');
const { createTrack } = await import('../src/track.js');
const { createKartController, TUNING } = await import('../src/kart_controller.js');
const { createRace } = await import('../src/race.js');
const { createAI } = await import('../src/ai.js');
const { createKartCollision } = await import('../src/kart_collision.js');
const { createBump } = await import('../src/bump.js');
const { createBoost } = await import('../src/boost.js');
const { createPickups } = await import('../src/pickups.js');
const config = JSON.parse(readFileSync(new URL('../data/pickups.json', import.meta.url)));

function setup(data = config) {
  const scene = new THREE.Scene(), track = createTrack(scene);
  const player = createKartController(scene, track.grid.player);
  const ai = createAI(scene, track);
  const karts = [player, ai.kart], events = [];
  const log = (e, d) => events.push([e, d]);
  const boost = createBoost(karts, log);
  const pickups = createPickups(scene, track, karts, data, boost, log);
  return { scene, track, player, ai, karts, events, boost, pickups, log, a: player.state, b: ai.kart.state };
}
const [bolt, star] = [0, 1];
const at = (s, item) => Object.assign(s, { x: item.x, z: item.z });
const away = (s) => Object.assign(s, { x: 0, z: 0 });
const count = (g, name) => g.events.filter((e) => e[0] === name).length;
const run = (g, frames) => { for (let i = 0; i < frames; i++) { g.boost.update(1 / 60); g.pickups.update(1 / 60); } };
let n = 0;
const test = (name, fn) => { fn(); console.log('OK', ++n, name); };

test('ubicaciones válidas; rechaza dentro de trampa', () => {
  setup();
  assert.throws(() => setup({ ...config, spawns: [{ id: 'x', type: 'golden_star', angle: 0.75, offset: 4 }] }));
});
test('recoger rayo activa boost y emite eventos', () => {
  const g = setup(); at(g.a, g.pickups.items[bolt]); run(g, 1);
  assert.equal(g.a.boostTime, 4);
  for (const e of ['PICKUP_COLLECTED', 'PICKUP_DESPAWNED', 'BOOST_STARTED']) assert.equal(count(g, e), 1, e);
});
test('compartido: solo uno lo recoge', () => {
  const g = setup(); at(g.a, g.pickups.items[bolt]); at(g.b, g.pickups.items[bolt]); run(g, 2);
  assert.equal(count(g, 'PICKUP_COLLECTED'), 1);
});
test('reaparece tras el temporizador', () => {
  const g = setup(); at(g.a, g.pickups.items[star]); run(g, 1); away(g.a);
  run(g, 470); assert.equal(g.pickups.items[star].active, false);
  run(g, 20); assert.equal(g.pickups.items[star].active, true);
  assert.equal(count(g, 'PICKUP_RESPAWNED'), 1);
});
test('no reaparece dentro de un kart', () => {
  const g = setup(); at(g.a, g.pickups.items[star]); run(g, 600);
  assert.equal(g.pickups.items[star].active, false);
  away(g.a); run(g, 1); assert.equal(g.pickups.items[star].active, true);
});
test('boost dura 4 s', () => {
  const g = setup(); g.boost.activate(g.a);
  run(g, 239); assert.ok(g.a.boostTime > 0);
  run(g, 1); assert.equal(g.a.boostTime, 0);
  assert.equal(g.events.at(-1)[1].reason, 'expired');
});
test('no se acumula', () => {
  const g = setup(); g.boost.activate(g.a); run(g, 60);
  at(g.a, g.pickups.items[bolt]); run(g, 1);
  assert.ok(g.a.boostTime < 3 && g.pickups.items[bolt].active);
  assert.equal(count(g, 'BOOST_STARTED'), 1);
});
test('sube la velocidad y conserva PowerSlide', () => {
  const g = setup(); g.player.touch.accelerate = true; g.boost.activate(g.a);
  for (let i = 0; i < 180; i++) g.player.update(1 / 60);
  assert.ok(g.a.speed > TUNING.maxSpeed);
  Object.assign(g.player.touch, { powerSlide: true, steerLeft: true }); g.player.update(1 / 60);
  assert.ok(g.a.drifting && g.a.boostTime > 0);
});
test('no altera Bump ni su cooldown', () => {
  const result = [false, true].map((boosted) => {
    const g = setup(); if (boosted) g.boost.activate(g.a);
    let hits = 0;
    for (let i = 0; i < 90; i++) {
      g.player.touch.bumpLeft = i % 2 === 0; g.player.update(1 / 60);
      if (g.a.bumpWindow === 0.25) hits++;
    }
    return hits;
  });
  assert.equal(result[0], result[1]);
});
test('morir cancela el boost y no vuelve', () => {
  const g = setup(), race = createRace(g.track, g.karts, g.log);
  g.boost.activate(g.a); at(g.a, g.track.hazards[0]); race.update(); run(g, 1);
  assert.equal(g.a.boostTime, 0);
  assert.equal(g.events.find((e) => e[0] === 'BOOST_ENDED')[1].reason, 'death');
  run(g, 60); assert.equal(g.a.boostTime, 0);
});
test('estrella: 1 carga como máximo', () => {
  const g = setup(); at(g.a, g.pickups.items[star]); run(g, 1);
  at(g.a, g.pickups.items[3]); run(g, 1);
  assert.equal(g.a.specialCharges, 1); assert.equal(g.pickups.items[3].active, true);
});
test('la carga persiste al morir y F no la gasta', () => {
  const g = setup(); g.a.specialCharges = 1;
  g.player.respawn(60, 0, 0); g.player.touch.special = true; g.player.update(1 / 60);
  assert.equal(g.a.specialCharges, 1);
});
test('simulación completa: la IA termina 3 vueltas recogiendo pickups', () => {
  const g = setup();
  const collision = createKartCollision(g.track, g.karts, g.log), bump = createBump(g.track, g.karts, g.log);
  const race = createRace(g.track, g.karts, g.log);
  for (let i = 0; i < 60 * 90; i++) {
    g.player.update(1 / 60); g.ai.update(1 / 60); collision.update(); bump.update(); race.update(); run(g, 1);
  }
  assert.ok(race.racers[1].finished);
  assert.ok(count(g, 'PICKUP_COLLECTED') > 0);
  assert.ok(!g.events.some((e) => e[0] === 'respawn' && e[1].racer === 'ai_01'));
});
