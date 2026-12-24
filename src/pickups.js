// Pickups compartidos: ubicaciones, recolección y reaparición.
import * as THREE from 'three';
import contract from './contract.js';
import { KART_RADIUS } from './kart_controller.js';
import { A, B, HALF, locate } from './track_geometry.js';

export const PICKUP_RADIUS = 1.0;

function place(spawn) {
  const t = spawn.angle * Math.PI;
  const nx = B * Math.cos(t), nz = A * Math.sin(t), len = Math.hypot(nx, nz);
  return { x: A * Math.cos(t) + (nx / len) * spawn.offset, z: B * Math.sin(t) + (nz / len) * spawn.offset };
}

function createShapes() {
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.4 : 0.95;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return {
    boost: new THREE.OctahedronGeometry(0.8).scale(0.55, 1.2, 0.55),
    special_charge: new THREE.ExtrudeGeometry(star, { depth: 0.25, bevelEnabled: false }),
  };
}

export function createPickups(scene, track, karts, config, boost, onEvent = () => {}) {
  const shapes = createShapes();
  const where = {};

  const items = config.spawns.map((spawn) => {
    const def = contract.pickups.find((p) => p.id === spawn.type);
    if (!def) throw new Error(`Pickup desconocido: ${spawn.type}`);
    const { x, z } = place(spawn);
    const inHazard = track.hazards.some((h) => Math.hypot(x - h.x, z - h.z) <= h.radius + KART_RADIUS + PICKUP_RADIUS);
    if (inHazard || locate(x, z, where).distance > HALF) throw new Error(`Ubicación inválida: ${spawn.id}`);
    const mesh = new THREE.Mesh(shapes[def.type], new THREE.MeshBasicMaterial({ color: def.color }));
    mesh.position.set(x, 1, z);
    scene.add(mesh);
    return { id: spawn.id, def, x, z, mesh, active: true, timer: 0 };
  });

  // Kart más cercano que puede recoger el objeto (o, sin filtro, que lo ocupa).
  function nearest(item, onlyEligible) {
    let found = null, best = PICKUP_RADIUS + KART_RADIUS;
    for (let i = 0; i < karts.length; i++) {
      const s = karts[i].state;
      if (onlyEligible) {
        if (item.def.type === 'boost' && s.boostTime > 0) continue;
        if (item.def.type === 'special_charge' && s.specialCharges >= item.def.maxCharges) continue;
      }
      const d = Math.hypot(s.x - item.x, s.z - item.z);
      if (d <= best) { best = d; found = s; }
    }
    return found;
  }

  function collect(item, s) {
    item.active = item.mesh.visible = false;
    item.timer = config.respawnSeconds;
    onEvent('PICKUP_COLLECTED', { id: item.id, type: item.def.id, kart: s.id });
    onEvent('PICKUP_DESPAWNED', { id: item.id });
    if (item.def.type === 'boost') boost.activate(s);
    else s.specialCharges = Math.min(item.def.maxCharges, s.specialCharges + item.def.chargesGranted);
  }

  function update(dt) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.active) {
        item.mesh.rotation.y += 2 * dt;
        const s = nearest(item, true);
        if (s) collect(item, s);
      } else {
        item.timer -= dt;
        // Si hay un kart encima, espera a que se aparte.
        if (item.timer <= 0 && !nearest(item, false)) {
          item.active = item.mesh.visible = true;
          onEvent('PICKUP_RESPAWNED', { id: item.id });
        }
      }
    }
  }

  return { items, update };
}
