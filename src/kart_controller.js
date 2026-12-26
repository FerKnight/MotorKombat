// Three.js r160. Entrada abstracta + conducción arcade del jugador.
import * as THREE from 'three';
import contract from './contract.js';
import { BOOST } from './boost.js';

// [POR DEFINIR] El contrato no fija parámetros de conducción.
export const TUNING = {
  maxSpeed: 32, maxReverse: 10, accel: 18, brake: 34, drag: 7,
  turnRate: 2.1, driftTurnRate: 2.9, grip: 9, driftGrip: 1.8,
  driftMinSpeed: 10, bumpImpulse: 12, bumpCooldown: 0.7,
};

const KEYS = contract.controls.keyboard;
// Aturdimiento: -35% velocidad máxima y -50% dirección.
export const STUN = { duration: 0.65, speedFactor: 0.65, steerFactor: 0.5 };
export const KART_RADIUS = 1.0; // provisional, usado por las trampas
const ACTIONS = Object.keys(KEYS);

function createInput(keyboard) {
  const keys = new Set();
  const touch = {};   // futuros botones táctiles: touch.accelerate = true, etc.
  const state = {};
  const used = new Set(ACTIONS.flatMap((a) => KEYS[a]));
  if (keyboard) {
    window.addEventListener('keydown', (e) => {
      if (!used.has(e.code)) return;
      e.preventDefault();
      keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    window.addEventListener('blur', () => keys.clear());
  }

  function poll() {
    for (let i = 0; i < ACTIONS.length; i++) {
      const action = ACTIONS[i], codes = KEYS[action];
      let on = touch[action] === true;
      for (let j = 0; j < codes.length; j++) on = on || keys.has(codes[j]);
      state[action] = on;
    }
  }
  poll();
  return { state, touch, poll };
}

function createMesh(color) {
  const group = new THREE.Group();
  const part = (w, h, d, color, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  part(1.6, 0.5, 2.6, color, 0, 0.6, 0);
  part(1.0, 0.4, 0.8, 0xb08a3c, 0, 0.7, 1.4);
  part(0.7, 0.8, 0.6, 0x2b2b33, 0, 1.2, -0.3);
  for (const x of [-1, 1]) for (const z of [-0.9, 0.9]) part(0.45, 0.8, 0.8, 0x0c0c0e, x, 0.4, z);
  return group;
}

const approach = (v, target, amount) => (v < target ? Math.min(v + amount, target) : Math.max(v - amount, target));

export function createKartController(scene, spawn, { id = 'player', color = 0x7a1f1f, keyboard = true } = {}) {
  const C = TUNING;
  const input = createInput(keyboard);
  const mesh = createMesh(color);
  scene.add(mesh);

  const state = { id, x: spawn.x, z: spawn.z, heading: spawn.heading, vx: 0, vz: 0, speed: 0, drifting: false, bumpDir: 0, bumpWindow: 0, respawnLock: 0,
    boostTime: 0, boostLost: false, specialCharges: 0,
    specialRequest: false, stunTime: 0, deaths: 0 };
  const prev = { x: state.x, z: state.z, heading: state.heading };
  let bumpTimer = 0, wasL = false, wasR = false, wasSpecial = false;

  function useSpecial() { state.specialRequest = true; } // lo resuelve specials.js

  function update(dt) {
    input.poll();
    const i = input.state;
    state.stunTime = Math.max(0, state.stunTime - dt);
    const stunned = state.stunTime > 0;
    prev.x = state.x; prev.z = state.z; prev.heading = state.heading;

    // Giro: depende de la velocidad y se invierte en reversa.
    const steer = (i.steerLeft ? 1 : 0) - (i.steerRight ? 1 : 0);
    const oldFx = Math.sin(state.heading), oldFz = Math.cos(state.heading);
    const rolling = state.vx * oldFx + state.vz * oldFz;
    state.drifting = i.powerSlide && steer !== 0 && rolling > C.driftMinSpeed;
    const authority = Math.max(-1, Math.min(1, rolling / 8));
    state.heading += steer * (state.drifting ? C.driftTurnRate : C.turnRate) * authority * (stunned ? STUN.steerFactor : 1) * dt;

    // Velocidad separada en avance y deslizamiento lateral.
    const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
    const rx = -fz, rz = fx;
    let forward = state.vx * fx + state.vz * fz;
    let lateral = state.vx * rx + state.vz * rz;

    const boosted = state.boostTime > 0;
    if (i.accelerate && !i.reverse) {
      const top = C.maxSpeed * (boosted ? BOOST.speed : 1) * (stunned ? STUN.speedFactor : 1);
      forward = approach(forward, top, C.accel * (boosted ? BOOST.accel : 1) * dt);
    } else if (i.reverse && !i.accelerate) {
      forward = forward > 0.5 ? approach(forward, 0, C.brake * dt) : approach(forward, -C.maxReverse, C.accel * dt);
    } else forward = approach(forward, 0, C.drag * dt);

    // Aturdido: el tope reducido se alcanza frenando, también con el acelerador suelto.
    const stunTop = C.maxSpeed * STUN.speedFactor * (boosted ? BOOST.speed : 1);
    if (stunned && forward > stunTop) forward = Math.max(stunTop, forward - C.brake * dt);

    lateral *= Math.exp(-(state.drifting ? C.driftGrip : C.grip) * dt);

    bumpTimer = Math.max(0, bumpTimer - dt);
    state.bumpWindow = Math.max(0, state.bumpWindow - dt);
    state.respawnLock = Math.max(0, state.respawnLock - dt);
    const hitL = i.bumpLeft && !wasL, hitR = i.bumpRight && !wasR;
    if (bumpTimer === 0 && state.respawnLock === 0 && hitL !== hitR) {
      state.bumpDir = hitR ? 1 : -1;
      state.bumpWindow = 0.25; // tiempo en que la embestida puede alcanzar a otro kart
      lateral += hitR ? C.bumpImpulse : -C.bumpImpulse;
      bumpTimer = C.bumpCooldown;
    }
    wasL = i.bumpLeft; wasR = i.bumpRight;

    if (i.special && !wasSpecial) useSpecial();
    wasSpecial = i.special;

    state.vx = fx * forward + rx * lateral;
    state.vz = fz * forward + rz * lateral;
    state.x += state.vx * dt;
    state.z += state.vz * dt;
    state.speed = forward;
  }

  // Teletransporte sin interpolar; anula velocidad lineal, derrape y embestida.
  function respawn(x, z, heading) {
    state.x = prev.x = x;
    state.z = prev.z = z;
    state.heading = prev.heading = heading;
    state.vx = state.vz = state.speed = 0;
    state.drifting = false;
    bumpTimer = 0;
    state.bumpWindow = 0;
    state.stunTime = 0;
    state.specialRequest = false;
    state.deaths++;
    state.respawnLock = 1; // sin Bump durante 1 s
    if (state.boostTime > 0) state.boostLost = true;
    state.boostTime = 0; // specialCharges se conserva
  }

  // Interpola entre pasos fijos para evitar tirones en pantallas de más de 60 Hz.
  function render(alpha) {
    mesh.position.set(prev.x + (state.x - prev.x) * alpha, 0, prev.z + (state.z - prev.z) * alpha);
    mesh.rotation.y = prev.heading + (state.heading - prev.heading) * alpha;
  }
  render(1);

  return { mesh, state, input: input.state, touch: input.touch, respawn, update, render };
}
