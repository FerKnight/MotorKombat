// Three.js r160. Óvalo low-poly, 4 checkpoints y 2 peligros (solo marcados en este hito).
import * as THREE from 'three';
import contract from './contract.js';

import { A, B, WIDTH, HALF, MARGIN, locate } from './track_geometry.js';

const SEGMENTS = 64;

// Punto del óvalo en el ángulo t, desplazado `offset` hacia fuera.
function ovalPoint(t, offset = 0) {
  const nx = B * Math.cos(t), nz = A * Math.sin(t);
  const len = Math.hypot(nx, nz);
  return { x: A * Math.cos(t) + (nx / len) * offset, z: B * Math.sin(t) + (nz / len) * offset };
}
// Rumbo de la marcha (0 = +Z).
const headingAt = (t) => Math.atan2(-A * Math.sin(t), B * Math.cos(t));

function lambert(color) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true });
}

function addRoad(scene) {
  const pos = [], normal = [], index = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = (i / SEGMENTS) * Math.PI * 2;
    for (const side of [-1, 1]) {
      const p = ovalPoint(t, side * WIDTH / 2);
      pos.push(p.x, 0, p.z);
      normal.push(0, 1, 0);
    }
  }
  for (let i = 0; i < SEGMENTS; i++) {
    const k = i * 2;
    index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geo.setIndex(index);
  scene.add(new THREE.Mesh(geo, lambert(0x45434d)));
}

// Barrera visual: cinta vertical por cada borde.
function addWall(scene, offset) {
  const pos = [], index = [];
  for (let i = 0; i <= SEGMENTS * 2; i++) {
    const p = ovalPoint((i / (SEGMENTS * 2)) * Math.PI * 2, offset);
    pos.push(p.x, 0, p.z, p.x, 0.8, p.z);
  }
  for (let i = 0; i < SEGMENTS * 2; i++) {
    const k = i * 2;
    index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const material = lambert(0x8a6a45);
  material.side = THREE.DoubleSide;
  scene.add(new THREE.Mesh(geo, material));
}

export function createTrack(scene) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), lambert(0x241c1c));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  scene.add(ground);
  addRoad(scene);
  addWall(scene, -(HALF + 1.2));
  addWall(scene, HALF + 1.2);

  const checkpoints = contract.track.checkpoints.map((cp) => {
    const i = cp.order;
    const t = i * Math.PI / 2;
    const p = ovalPoint(t);
    const line = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, 0.05, 0.8), lambert(i === 0 ? 0xe8e8e8 : 0x3f8fbf));
    line.position.set(p.x, 0.03, p.z);
    line.rotation.y = headingAt(t);
    scene.add(line);
    // Segmento de cruce: perpendicular a la marcha.
    const a = ovalPoint(t, -(HALF + MARGIN)), b = ovalPoint(t, HALF + MARGIN);
    return { ...cp, ax: a.x, az: a.z, bx: b.x, bz: b.z, x: p.x, z: p.z, heading: headingAt(t), halfWidth: WIDTH / 2 };
  });

  const hazards = contract.track.hazards.map((hazard, i) => {
    const [k, offset] = [[0.75, 4], [1.6, -4]][i];
    const p = ovalPoint(k * Math.PI, offset);
    const radius = 2.5;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 10), new THREE.MeshBasicMaterial({ color: 0xc8321e }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(p.x, 0.06, p.z);
    scene.add(disc);
    return { ...hazard, x: p.x, z: p.z, radius };
  });

  const start = ovalPoint(0.08);
  // Parrilla según race.startingPositions (gridPosition 1 delante).
  const grid = {};
  for (const { id, gridPosition } of contract.race.startingPositions) {
    const t = gridPosition === 1 ? 0.08 : 0.04;
    const p = ovalPoint(t, gridPosition === 1 ? -2 : 2);
    grid[id] = { x: p.x, z: p.z, heading: headingAt(t) };
  }
  return { grid, id: contract.track.id, locate, checkpoints, hazards, spawn: { x: start.x, z: start.z, heading: headingAt(0.08) } };
}
