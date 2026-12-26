// Mina trasera: se arma, espera a un rival y explota en radio. No afecta al propietario.
import * as THREE from 'three';
import { STUN } from './kart_controller.js';
import { HALF } from './track_geometry.js';

export const BOMB = { dropBehind: 3, arm: 0.8, life: 12, trigger: 2.2, blast: 3.5, stun: STUN.duration }; // provisional

const geometry = new THREE.DodecahedronGeometry(0.7);
const idle = new THREE.MeshBasicMaterial({ color: 0x777788 });
const armed = new THREE.MeshBasicMaterial({ color: 0xb04cff });

export function createRearBomb(owner, { scene, track, karts, canHit, hit }) {
  let x = owner.x - Math.sin(owner.heading) * BOMB.dropBehind;
  let z = owner.z - Math.cos(owner.heading) * BOMB.dropBehind;
  const where = track.locate(x, z, {});
  if (where.distance > HALF) {
    x = where.cx + where.nx * HALF;
    z = where.cz + where.nz * HALF;
  }
  const mesh = new THREE.Mesh(geometry, idle);
  mesh.position.set(x, 0.6, z);
  scene.add(mesh);
  let age = 0;

  const inRange = (s, r) => s !== owner && canHit(s) && Math.hypot(s.x - x, s.z - z) <= r;

  function update(dt) {
    age += dt;
    if (age >= BOMB.life) return false;
    if (age < BOMB.arm) return true;
    mesh.material = armed;
    if (!karts.some((k) => inRange(k.state, BOMB.trigger))) return true;
    for (const k of karts) if (inRange(k.state, BOMB.blast)) hit(k.state, BOMB.stun);
    return false;
  }

  return { update, dispose: () => scene.remove(mesh) };
}
