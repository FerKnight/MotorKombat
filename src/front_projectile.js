// Disparo frontal en línea recta. Se destruye al impactar, agotar alcance o salir de la pista.
import * as THREE from 'three';
import { KART_RADIUS, STUN } from './kart_controller.js';
import { HALF } from './track_geometry.js';

export const PROJECTILE = { speed: 60, range: 55, radius: 0.6, stun: STUN.duration }; // provisional

const geometry = new THREE.OctahedronGeometry(PROJECTILE.radius);
const material = new THREE.MeshBasicMaterial({ color: 0xff7a1a });

export function createFrontProjectile(owner, { scene, track, karts, canHit, hit }) {
  const fx = Math.sin(owner.heading), fz = Math.cos(owner.heading);
  const mesh = new THREE.Mesh(geometry, material);
  let x = owner.x, z = owner.z, travelled = 0;
  mesh.position.set(x, 0.9, z);
  scene.add(mesh);
  const where = {};

  function update(dt) {
    const step = Math.min(PROJECTILE.speed * dt, PROJECTILE.range - travelled);
    for (let i = 0; i < karts.length; i++) {
      const s = karts[i].state;
      if (s === owner || !canHit(s)) continue;
      // Distancia al tramo recorrido: evita atravesar al rival entre pasos.
      const k = Math.max(0, Math.min(step, (s.x - x) * fx + (s.z - z) * fz));
      if (Math.hypot(x + fx * k - s.x, z + fz * k - s.z) <= PROJECTILE.radius + KART_RADIUS) {
        hit(s, PROJECTILE.stun);
        return false;
      }
    }
    x += fx * step; z += fz * step; travelled += step;
    mesh.position.set(x, 0.9, z);
    return travelled < PROJECTILE.range && track.locate(x, z, where).distance <= HALF + 1;
  }

  return { update, dispose: () => scene.remove(mesh) };
}
