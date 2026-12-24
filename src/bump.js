// Embestida Q/E: elige objetivo al lado y lo empuja. El cooldown y el desplazamiento propio viven en el controlador.
import { KART_RADIUS } from './kart_controller.js';

export const BUMP = { reachSide: 4, reachAlong: 2.6, pushSpeed: 20 }; // provisional

export function createBump(track, karts, onEvent = () => {}) {
  function dying(s) {
    for (let i = 0; i < track.hazards.length; i++) {
      const h = track.hazards[i];
      if (Math.hypot(s.x - h.x, s.z - h.z) <= h.radius + KART_RADIUS) return true;
    }
    return false;
  }
  const blocked = (s) => s.respawnLock > 0 || dying(s);

  function update() {
    for (let i = 0; i < karts.length; i++) {
      const a = karts[i].state;
      if (a.bumpWindow <= 0 || blocked(a)) continue;
      const fx = Math.sin(a.heading), fz = Math.cos(a.heading);
      // Eje de la embestida: izquierda (-1) o derecha (+1) del atacante.
      const ax = -fz * a.bumpDir, az = fx * a.bumpDir;

      let target = null, best = Infinity;
      for (let j = 0; j < karts.length; j++) {
        if (j === i) continue;
        const b = karts[j].state;
        const side = (b.x - a.x) * ax + (b.z - a.z) * az;
        const along = Math.abs((b.x - a.x) * fx + (b.z - a.z) * fz);
        if (side > 0 && side <= BUMP.reachSide && along <= BUMP.reachAlong && side < best && !blocked(b)) {
          target = b; best = side;
        }
      }
      if (!target) continue;

      // Lleva al objetivo hasta pushSpeed sin sumarse al impulso que ya dio la colisión.
      const extra = BUMP.pushSpeed - (target.vx * ax + target.vz * az);
      if (extra > 0) {
        target.vx += ax * extra;
        target.vz += az * extra;
        target.speed = target.vx * Math.sin(target.heading) + target.vz * Math.cos(target.heading);
      }
      a.bumpWindow = 0; // un solo golpe por embestida
      onEvent('BUMP_HIT', { from: a.id, to: target.id, side: a.bumpDir < 0 ? 'left' : 'right' });
    }
  }

  return { update };
}
