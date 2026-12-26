import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const { createSpecials } = await import('../src/specials.js');
const { compareVersions, checkVersion, APP_VERSION } = await import('../src/version.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function setup(options) {
  const scene = new THREE.Scene(), track = createTrack(scene);
  const player = createKartController(scene, track.grid.player);
  const ai = createAI(scene, track);
  const karts = [player, ai.kart], events = [];
  const log = (e, d) => events.push([e, d]);
  const race = createRace(track, karts, log);
  const specials = createSpecials(scene, track, karts, race, log, options);
  const a = player.state, b = ai.kart.state;
  Object.assign(a, { x: 60, z: 0, heading: 0 });
  Object.assign(b, { x: 60, z: 15, heading: 0 });
  return { scene, track, player, ai, race, specials, events, a, b };
}
const fire = (g, s) => { s.specialCharges = 1; s.specialRequest = true; g.specials.update(1 / 60); };
const run = (g, frames) => { for (let i = 0; i < frames; i++) g.specials.update(1 / 60); };
const count = (g, name) => g.events.filter((e) => e[0] === name).length;
const test = async (name, fn) => { await fn(); console.log('OK', name); };

await test('semver numérico', () => {
  assert.equal(compareVersions('0.1.9', '0.1.10'), -1);
  assert.equal(compareVersions('1.0.0', '1.0.0-beta'), 1);
  assert.equal(compareVersions('0.1.6', '0.1.6'), 0);
});
await test('manifiesto: nueva, al día, error; siempre no-store', async () => {
  const fake = (version) => async (url, o) => { assert.equal(o.cache, 'no-store'); return { ok: true, json: async () => ({ version }) }; };
  assert.equal((await checkVersion({ fetchImpl: fake('0.1.10') })).status, 'update_available');
  assert.equal((await checkVersion({ fetchImpl: fake(APP_VERSION) })).status, 'up_to_date');
  assert.equal((await checkVersion({ fetchImpl: async () => { throw new Error('sin red'); } })).status, 'error');
  assert.equal((await checkVersion({ fetchImpl: fake('x') })).status, 'error');
});
await test('versiones coherentes y botón Jugar sin JavaScript', () => {
  assert.equal(JSON.parse(read('manifest/version.json')).version, APP_VERSION);
  assert.ok(read('index.html').includes(`<a id="play" href="game.html?v=${APP_VERSION}">`));
  for (const m of read('game.html').match(/\?v=[\w.]+/g)) assert.equal(m, `?v=${APP_VERSION}`);
});
await test('KeyF real: sin carga no hace nada, con carga dispara y consume', () => {
  const g = setup();
  g.player.touch.special = true; g.player.update(1 / 60); g.specials.update(1 / 60);
  assert.equal(count(g, 'SPECIAL_ACTIVATED'), 0);
  g.player.touch.special = false; g.player.update(1 / 60);
  g.a.specialCharges = 1; g.player.touch.special = true; g.player.update(1 / 60); g.specials.update(1 / 60);
  assert.equal(count(g, 'SPECIAL_ACTIVATED'), 1); assert.equal(g.a.specialCharges, 0);
});
await test('si no se crea, la carga se conserva', () => {
  const g = setup({ factories: { front_projectile: () => null } });
  fire(g, g.a); assert.equal(g.a.specialCharges, 1);
});
await test('bloqueado en respawn y tras terminar', () => {
  const g = setup();
  g.a.respawnLock = 1; fire(g, g.a);
  g.a.respawnLock = 0; g.race.racers[0].finished = true; fire(g, g.a);
  assert.equal(count(g, 'SPECIAL_ACTIVATED'), 0); assert.equal(g.a.specialCharges, 1);
});
await test('proyectil: impacta al rival y nunca al dueño', () => {
  const g = setup(); fire(g, g.a); run(g, 30);
  assert.equal(count(g, 'SPECIAL_HIT'), 1);
  assert.ok(g.b.stunTime > 0); assert.equal(g.a.stunTime, 0);
});
await test('proyectil: desaparece al fallar', () => {
  const g = setup(); g.b.x = 0; fire(g, g.a); run(g, 90);
  assert.equal(g.specials.active.length, 0); assert.equal(count(g, 'SPECIAL_HIT'), 0);
});
await test('mina: se arma, activa y no afecta al dueño', () => {
  const g = setup(); Object.assign(g.b, { z: 20 }); fire(g, g.b); // cae en z = 17
  Object.assign(g.a, { x: 60, z: 17 }); run(g, 30);
  assert.equal(count(g, 'SPECIAL_HIT'), 0);
  Object.assign(g.b, { z: 17 }); run(g, 30);
  assert.equal(count(g, 'SPECIAL_HIT'), 1);
  assert.ok(g.a.stunTime > 0); assert.equal(g.b.stunTime, 0);
});
await test('mina: caduca', () => {
  const g = setup(); g.a.x = 0; fire(g, g.b); run(g, 60 * 12);
  assert.equal(g.specials.active.length, 0);
});
await test('morir limpia lo activo y conserva la carga no usada', () => {
  const g = setup(); fire(g, g.b); g.b.specialCharges = 1;
  g.ai.kart.respawn(60, 0, 0); run(g, 1);
  assert.equal(g.specials.active.length, 0); assert.equal(g.b.specialCharges, 1);
});
await test('aturdido sigue acelerando y puede disparar', () => {
  const g = setup(); g.a.stunTime = 0.65; g.a.specialCharges = 1;
  Object.assign(g.player.touch, { accelerate: true, special: true }); g.player.update(1 / 60);
  assert.ok(g.a.speed > 0); assert.equal(g.a.specialRequest, true);
});
await test('la IA sin objetivo conserva su carga', () => {
  const g = setup(); Object.assign(g.b, g.track.grid.ai_01); g.b.specialCharges = 1;
  for (let i = 0; i < 180; i++) { g.ai.update(1 / 60); g.specials.update(1 / 60); }
  assert.equal(count(g, 'SPECIAL_ACTIVATED'), 0); assert.equal(g.b.specialCharges, 1);
});
