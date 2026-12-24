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
const { createKartCollision } = await import('../src/kart_collision.js');
const { createBump, BUMP } = await import('../src/bump.js');

function setup() {
  const scene = new THREE.Scene(), track = createTrack(scene);
  const player = createKartController(scene, track.grid.player);
  const ai = createAI(scene, track);
  const karts = [player, ai.kart], events = [];
  const log = (e, d) => events.push([e, d]);
  const collision = createKartCollision(track, karts, log);
  const bump = createBump(track, karts, log);
  const race = createRace(track, karts, log);
  const step = () => { player.update(1 / 60); ai.update(1 / 60); collision.update(); bump.update(); race.update(); };
  return { track, player, ai, a: player.state, b: ai.kart.state, collision, bump, race, step, events };
}
// Ambos en x=60 mirando a +Z (izquierda = +X).
function pair(g, a, b) {
  Object.assign(g.a, { x: 60, z: 5, heading: 0, vx: 0, vz: 0 }, a);
  Object.assign(g.b, { x: 60, z: 5, heading: 0, vx: 0, vz: 0 }, b);
}
const count = (g, name) => g.events.filter((e) => e[0] === name).length;
const gap = (g) => Math.hypot(g.a.x - g.b.x, g.a.z - g.b.z);
const test = (name, fn) => { fn(); console.log('OK', name); };

test('separa y transfiere impulso en ambos sentidos, un solo evento', () => {
  for (const fast of ['a', 'b']) {
    const g = setup(), slow = fast === 'a' ? 'b' : 'a';
    pair(g, { z: 5 }, { z: 6.5 });
    const rear = fast === 'a' ? g.a : g.b, front = g[slow];
    if (fast === 'b') { g.b.z = 5; g.a.z = 6.5; }
    rear.vz = 20;
    g.collision.update(); g.collision.update();
    assert.ok(front.vz > 0 && rear.vz < 20);
    assert.ok(Math.abs(front.vz + rear.vz - 20) < 1e-9);
    assert.ok(gap(g) >= 2.6);
    assert.equal(count(g, 'KART_COLLISION'), 1);
  }
});
test('contra el muro no quedan encimados', () => {
  const g = setup(), o = {};
  pair(g, { x: 66, z: 0 }, { x: 65, z: 0 });
  g.collision.update();
  assert.ok(gap(g) >= 2.59, String(gap(g)));
  for (const s of [g.a, g.b]) assert.ok(g.track.locate(s.x, s.z, o).distance <= 6.001);
});
test('Q golpea a la izquierda, E a la derecha, sin golpear al lado contrario', () => {
  for (const [dir, x, hit] of [[-1, 63, true], [1, 57, true], [-1, 57, false], [1, 63, false]]) {
    const g = setup();
    pair(g, { bumpDir: dir, bumpWindow: 0.25 }, { x });
    g.bump.update();
    assert.equal(count(g, 'BUMP_HIT'), hit ? 1 : 0, `${dir} ${x}`);
  }
});
test('no duplica el impulso de la colisión', () => {
  const g = setup();
  pair(g, { vx: 12, bumpDir: -1, bumpWindow: 0.25 }, { x: 62 });
  g.collision.update(); g.bump.update(); g.bump.update();
  assert.ok(Math.abs(g.b.vx - BUMP.pushSpeed) < 1e-9);
  assert.equal(count(g, 'BUMP_HIT'), 1);
});
test('cooldown con la tecla real', () => {
  const g = setup();
  for (let i = 0; i < 30; i++) {
    pair(g, {}, { x: 63 });
    g.player.touch.bumpLeft = i % 2 === 0;
    g.player.update(1 / 60); g.bump.update();
  }
  assert.equal(count(g, 'BUMP_HIT'), 1);
});
test('conserva el PowerSlide', () => {
  const g = setup();
  pair(g, { bumpDir: -1, bumpWindow: 0.25 }, { x: 63, vz: 20, drifting: true });
  g.bump.update();
  assert.equal(g.b.drifting, true); assert.equal(g.b.vz, 20); assert.equal(g.b.heading, 0);
});
test('bloqueado tras respawn y sobre una trampa', () => {
  const g = setup();
  g.player.respawn(60, 5, 0);
  g.player.touch.bumpLeft = true;
  g.player.update(1 / 60);
  assert.equal(g.a.bumpWindow, 0);
  const h = g.track.hazards[0];
  pair(g, { x: h.x, z: h.z, bumpDir: -1, bumpWindow: 0.25, respawnLock: 0 }, { x: h.x + 3, z: h.z });
  g.bump.update();
  assert.equal(count(g, 'BUMP_HIT'), 0);
});
test('integración: la IA choca con el jugador parado en su trayectoria', () => {
  const g = setup();
  // Jugador atravesado en la línea central, 60 s de simulación completa.
  const t = 0.3, x = 60 * Math.cos(t), z = 35 * Math.sin(t);
  Object.assign(g.a, { x, z });
  Object.assign(g.race.racers[0], { px: x, pz: z });
  let worst = Infinity;
  for (let i = 0; i < 3600; i++) {
    g.step();
    worst = Math.min(worst, gap(g));
    assert.ok(Number.isFinite(g.a.x + g.a.z + g.b.x + g.b.z));
  }
  console.log('   choques:', count(g, 'KART_COLLISION'), '| distancia mínima:', worst.toFixed(2));
  assert.ok(count(g, 'KART_COLLISION') > 0);
  assert.ok(worst >= 2.55);
});
