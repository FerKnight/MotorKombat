import * as THREE from 'three';
import { RACE, DRIVERS, TRACKS } from './config.js';
import { Track } from './track.js';
import { Kart } from './kart.js';
import { WEAPONS } from './weapons.js';
import { playerInput, aiInput } from './input.js';

const $ = id => document.getElementById(id);
const def = TRACKS.desguace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(def.sky);
scene.fog = new THREE.Fog(def.sky, 80, 260);
scene.add(new THREE.HemisphereLight(0xffe2c0, 0x504060, 2.8));
const camera = new THREE.PerspectiveCamera(68, 1, .1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize);
resize();

const track = new Track(scene, def);
const karts = DRIVERS.map((d, n) => new Kart(scene, d, n));
const world = { scene, track, karts, objects: [] };

const cube = (size, color) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color }));
  scene.add(m);
  return m;
};
const crates = def.crates.flatMap(i => [-5, 0, 5].map(off => {
  const mesh = cube([1.6, 1.6, 1.6], 0xffb000);
  mesh.position.copy(track.at(i, off, 1.2));
  return { mesh, t: 0 };
}));
const presses = def.presses.map((i, n) => {
  const mesh = cube([6, 4, 4], 0xd9432f);
  mesh.position.copy(track.at(i, n % 2 ? 4 : -4, 8));
  return mesh;
});

let racing = false, count = 0, clock = 0, time = 0;
function start() {
  world.objects.forEach(o => scene.remove(o.mesh));
  world.objects = [];
  karts.forEach(k => k.reset(track));
  clock = 0;
  count = 3;
}
const ranking = () => [...karts].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.prog - a.prog);

function step(dt) {
  if (count > 0) { count -= dt; return; }
  clock += dt;
  for (const k of karts) {
    const input = k.n === 0 && !k.done ? playerInput() : aiInput(k, track, clock, dt);
    k.update(dt, input, track, clock);
    if (input.fire && k.item && !k.spin) { WEAPONS[k.item](k, world); k.item = null; }
    for (const c of crates) if (c.t <= 0 && !k.item && k.pos.distanceTo(c.mesh.position) < 2.8) {
      const names = Object.keys(WEAPONS);
      c.t = 4;
      k.item = names[Math.floor(Math.random() * names.length)];
      k.wait = 1 + Math.random()*3;
    }
    for (const p of presses) if (p.position.y < 3.5 && Math.abs(k.pos.x - p.position.x) < 3.5 && Math.abs(k.pos.z - p.position.z) < 3.5) k.hit();
    for (const o of karts) if (o !== k) {
      const gap = k.pos.clone().sub(o.pos), l = gap.length();
      if (l > 0 && l < 2.6) k.pos.addScaledVector(gap, (2.6 - l)/l * .5);
    }
  }
  world.objects = world.objects.filter(o => o.update(dt) || void scene.remove(o.mesh));
  if (karts[0].done) {
    racing = false;
    $('sub').textContent = `Has quedado ${ranking().indexOf(karts[0]) + 1}.º de ${karts.length} en ${karts[0].done.toFixed(1)} s`;
    $('go').textContent = 'Otra carrera';
    $('msg').style.display = 'flex';
  }
}

$('go').onclick = () => { $('go').blur(); $('msg').style.display = 'none'; start(); racing = true; };
start();
karts.forEach(k => k.update(0, { steer: 0 }, track, 0));

let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.max(0, Math.min(.04, (now - last)/1000));
  last = now;
  time += dt;
  if (racing) step(dt);
  presses.forEach((p, n) => { p.position.y = Math.max(2, Math.min(9, 5.5 + Math.sin(time*1.8 + n*2)*6)); });
  crates.forEach(c => { c.t -= dt; c.mesh.visible = c.t <= 0; c.mesh.rotation.y += dt*2; });
  const p = karts[0], f = p.forward();
  camera.position.copy(p.pos).addScaledVector(f, -11).setY(6);
  camera.lookAt(p.pos.clone().addScaledVector(f, 8).setY(1));
  const lap = Math.max(1, Math.min(RACE.laps, Math.floor(p.prog/track.n) + 1));
  $('info').textContent = racing ? `Vuelta ${lap}/${RACE.laps} · ${ranking().indexOf(p) + 1}.º` + (count > 0 ? ` · ${Math.ceil(count)}` : '') : '';
  $('item').textContent = (p.item || '') + (p.shield > 0 ? ' 🛡' : '');
  renderer.render(scene, camera);
});
