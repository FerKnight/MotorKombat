import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const three = new URL('../vendor/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(
  `export const resolve=(s,c,n)=>s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c);`));
globalThis.window = { addEventListener() {} };

const THREE = await import('three');
const { createTrack } = await import('../src/track.js');
const { createKartController, TUNING, STUN } = await import('../src/kart_controller.js');
const { createAI } = await import('../src/ai.js');
const { ASSIGNMENT } = await import('../src/specials.js');
const { PROJECTILE } = await import('../src/front_projectile.js');
const { BOMB } = await import('../src/rear_bomb.js');
const { createHud } = await import('../src/hud.js');

let writes = 0;
const element = () => ({ children: [], appendChild(c) { this.children.push(c); }, set textContent(v) { writes++; this.text = v; } });
const doc = { createElement: element };
const test = (name, fn) => { fn(); console.log('OK', name); };
function world() {
  const scene = new THREE.Scene(), track = createTrack(scene);
  return { scene, track, player: createKartController(scene, track.grid.player) };
}

test('HUD: posición, vuelta, carga y boost', () => {
  const hud = createHud(element(), doc);
  const racer = { position: 2, lap: 0, laps: 3, finished: false }, kart = { specialCharges: 0, boostTime: 0 };
  const [position, lap, charge, boost] = hud.root.children;
  hud.update(racer, kart, 2);
  assert.deepEqual([position.text, lap.text, charge.text, boost.text], ['2.º / 2', 'Vuelta 1/3', 'Especial: —', '']);
  Object.assign(racer, { position: 1, lap: 2 }); Object.assign(kart, { specialCharges: 1, boostTime: 3.2 });
  hud.update(racer, kart, 2);
  assert.deepEqual([position.text, lap.text, boost.text], ['1.º / 2', 'Vuelta 3/3', 'Boost 4 s']);
  assert.ok(charge.text.includes('LISTO'));
  Object.assign(racer, { lap: 3, finished: true }); hud.update(racer, kart, 2);
  assert.equal(lap.text, 'META');
});
test('HUD: no escribe en el DOM sin cambios ni modifica el estado', () => {
  const hud = createHud(element(), doc);
  const racer = Object.freeze({ position: 1, lap: 1, laps: 3, finished: false });
  const kart = Object.freeze({ specialCharges: 1, boostTime: 0 });
  hud.update(racer, kart, 2);
  const before = writes;
  for (let i = 0; i < 100; i++) hud.update(racer, kart, 2);
  assert.equal(writes, before);
});
test('reparto y duración del aturdimiento', () => {
  assert.deepEqual(ASSIGNMENT, { player: 'kart_projectile', ai_01: 'kart_bomber' });
  assert.deepEqual([STUN.duration, PROJECTILE.stun, BOMB.stun], [0.65, 0.65, 0.65]);
});
test('aturdido: tope 65% y giro 50%', () => {
  const [normal, hit] = [0, 100].map((stun) => {
    const { player } = world(), s = player.state;
    player.touch.accelerate = true;
    for (let i = 0; i < 180; i++) player.update(1 / 60);
    s.stunTime = stun;
    for (let i = 0; i < 60; i++) player.update(1 / 60);
    const speed = s.speed, h = s.heading;
    player.touch.steerLeft = true; player.update(1 / 60);
    return { speed, turn: s.heading - h };
  });
  assert.ok(Math.abs(hit.speed - TUNING.maxSpeed * 0.65) < 1e-6);
  assert.ok(Math.abs(hit.turn / normal.turn - 0.5) < 1e-6);
});
test('IA: decide cada 0.5 s y solo con rival válido detrás', () => {
  const cases = [[-8, 0, true, 1], [8, 0, true, 0], [-30, 0, true, 0], [-8, 9, true, 0], [-8, 0, false, 0]];
  for (const [along, side, allowed, expected] of cases) {
    const { scene, track, player } = world();
    const ai = createAI(scene, track, { opponent: player.state, canTarget: () => allowed });
    const s = ai.kart.state;
    Object.assign(s, { x: 60, z: 0, heading: 0 }); s.specialCharges = 1;
    Object.assign(player.state, { x: 60 + side, z: along });
    let presses = 0, first = 0;
    for (let i = 1; i <= 30; i++) {
      Object.assign(s, { x: 60, z: 0, heading: 0, speed: 0, vx: 0, vz: 0 });
      ai.update(1 / 60);
      if (ai.kart.touch.special) { presses++; first = i; }
    }
    assert.equal(presses, expected, `${along},${side},${allowed}`);
    if (expected) assert.equal(first, 30);
  }
});
test('game.html carga el HUD y versiona sus módulos', () => {
  const html = readFileSync(new URL('../game.html', import.meta.url), 'utf8');
  for (const file of ['hud.js', 'hud.css', 'version.js']) assert.ok(html.includes(`${file}?v=0.1.7`), file);
});
