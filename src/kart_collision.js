// Colisión kart-kart: círculos de igual masa. Separa e intercambia impulso una vez por par y paso.
import { HALF } from './track_geometry.js';

export const COLLISION = { radius: 1.3, restitution: 0.5, iterations: 8 }; // provisional

function refreshSpeed(s) {
  s.speed = s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
}

export function createKartCollision(track, karts, onEvent = () => {}) {
  const min = COLLISION.radius * 2;
  const where = {};
  const touching = new Set(); // pares en contacto, para emitir el evento solo al empezar

  function keepInside(s) {
    track.locate(s.x, s.z, where);
    if (where.distance <= HALF) return;
    s.x = where.cx + where.nx * HALF;
    s.z = where.cz + where.nz * HALF;
  }

  function resolve(a, b, key) {
    let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d >= min) {
      if (d > min + 0.1) touching.delete(key);
      return;
    }
    // Centros coincidentes: separar por el lateral del primero.
    const nx = d > 1e-6 ? dx / d : -Math.cos(a.heading);
    const nz = d > 1e-6 ? dz / d : Math.sin(a.heading);

    const closing = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (closing < 0) {
      const j = -(1 + COLLISION.restitution) * closing / 2;
      a.vx -= nx * j; a.vz -= nz * j;
      b.vx += nx * j; b.vz += nz * j;
      refreshSpeed(a); refreshSpeed(b);
    }

    // Si un kart está contra el muro, el otro absorbe la separación restante.
    let sx = nx, sz = nz;
    for (let i = 0; i < COLLISION.iterations && d < min; i++) {
      const push = (min - d) / 2 + 1e-4;
      a.x -= sx * push; a.z -= sz * push;
      b.x += sx * push; b.z += sz * push;
      keepInside(a); keepInside(b);
      dx = b.x - a.x; dz = b.z - a.z; d = Math.hypot(dx, dz);
      if (d > 1e-6) { sx = dx / d; sz = dz / d; }
    }

    if (!touching.has(key)) {
      touching.add(key);
      onEvent('KART_COLLISION', { a: a.id, b: b.id });
    }
  }

  function update() {
    for (let i = 0; i < karts.length; i++) {
      for (let j = i + 1; j < karts.length; j++) resolve(karts[i].state, karts[j].state, i * 100 + j);
    }
  }

  return { update };
}
