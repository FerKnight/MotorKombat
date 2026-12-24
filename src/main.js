// Three.js r160 (vendor/). Monta renderer, luces, loop fijo y cámara.
import * as THREE from 'three';
import contract from './contract.js';
import { createTrack } from './track.js';
import { createKartController } from './kart_controller.js';
import { createRace } from './race.js';
import { createAI } from './ai.js';
import { createKartCollision } from './kart_collision.js';
import { createBump } from './bump.js';
import { createBoost } from './boost.js';
import { createPickups } from './pickups.js';
import { createSpecials } from './specials.js';

// Datos ajustables: siempre frescos, sin caché.
const response = await fetch('./data/pickups.json', { cache: 'no-store' });
if (!response.ok) throw new Error(`No se pudo cargar pickups.json (${response.status})`);
const pickupConfig = await response.json();

const { fog, antialias, adaptiveResolution } = contract.graphics;
const STEP = 1 / contract.performance.physicsHz;
const MAX_DELTA = contract.performance.maxDeltaTime;
const MAX_RATIO = Math.min(window.devicePixelRatio, 1.5);
const MIN_RATIO = Math.min(0.75, MAX_RATIO);

const renderer = new THREE.WebGLRenderer({ antialias, powerPreference: 'high-performance' });
let ratio = MAX_RATIO;
renderer.setPixelRatio(ratio);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(fog.color);
if (fog.enabled) scene.fog = new THREE.Fog(fog.color, fog.near, fog.far);
scene.add(new THREE.HemisphereLight(0xbfc4e0, 0x3a2a22, 2.2));
const sun = new THREE.DirectionalLight(0xffd9b0, 1.4);
sun.position.set(30, 50, 20);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200);

const track = createTrack(scene);
const kart = createKartController(scene, track.grid.player);
const ai = createAI(scene, track);

const race = createRace(track, [kart, ai.kart], (event, data) => {
  console.info(event, JSON.stringify(data));
  // Indicador provisional sin HUD: la posición del jugador va en el título de la pestaña.
  if (event === 'POSITIONS_UPDATED') {
    const player = data.positions.find((p) => p.id === 'player');
    document.title = `${player.position}.º - Prototipo de kart`;
  }
});

const logEvent = (event, data) => console.info(event, JSON.stringify(data));
const collision = createKartCollision(track, [kart, ai.kart], logEvent);
const bump = createBump(track, [kart, ai.kart], logEvent);

const boost = createBoost([kart, ai.kart], logEvent);
const pickups = createPickups(scene, track, [kart, ai.kart], pickupConfig, boost, logEvent);

const specials = createSpecials(scene, track, [kart, ai.kart], race, logEvent);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function updateCamera() {
  const { position, rotation } = kart.mesh;
  const fx = Math.sin(rotation.y), fz = Math.cos(rotation.y);
  const dir = kart.input.rearView ? -1 : 1;
  camera.position.set(position.x - fx * 8 * dir, 4, position.z - fz * 8 * dir);
  camera.lookAt(position.x + fx * 4 * dir, 1, position.z + fz * 4 * dir);
}

// Resolución adaptativa: baja rápido si no llega a ~50 FPS, sube tras 3 ventanas buenas.
let frames = 0, elapsed = 0, good = 0;
function adaptResolution(delta) {
  if (delta > 0.5) return; // pestaña en segundo plano
  elapsed += delta;
  if (++frames < 90) return;
  const avg = elapsed / frames;
  frames = 0; elapsed = 0;
  good = avg < 1 / 57 ? good + 1 : 0;
  let next = ratio;
  if (avg > 1 / 50) next = Math.max(MIN_RATIO, ratio - 0.25);
  else if (good >= 3) { next = Math.min(MAX_RATIO, ratio + 0.25); good = 0; }
  if (next !== ratio) { ratio = next; renderer.setPixelRatio(ratio); }
}

let last = performance.now(); // tras cargar datos
let acc = 0;
renderer.setAnimationLoop((now) => {
  if (adaptiveResolution) adaptResolution((now - last) / 1000);
  acc += Math.min(Math.max((now - last) / 1000, 0), MAX_DELTA);
  last = now;
  while (acc >= STEP) {
    kart.update(STEP);
    ai.update(STEP);      // entradas y movimiento
    collision.update();   // separación e impulso entre karts
    bump.update();        // embestida Q/E
    race.update();        // muro, trampas, checkpoints y posiciones
    boost.update(STEP);   // temporizador y cancelación
    specials.update(STEP); // KeyF y especiales activos
    pickups.update(STEP); // recolección y reaparición
    acc -= STEP;
  }
  kart.render(acc / STEP);
  ai.kart.render(acc / STEP);
  updateCamera();
  renderer.render(scene, camera);
});
