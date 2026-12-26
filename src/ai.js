// IA básica: sigue el óvalo y esquiva trampas. Usa el mismo controlador que el jugador, sin rubber-banding.
import contract from './contract.js';
import { BOOST } from './boost.js';
import { ASSIGNMENT } from './specials.js';
import { createKartController } from './kart_controller.js';
import { A, B, locate } from './track_geometry.js';

// [POR DEFINIR] ajustes de dificultad "basic".
export const AI_TUNING = { cruise: 24, turnSpeed: 10, lookAhead: 0.18, avoidFrom: 0.6, avoidUntil: 0.1, avoidOffset: 2.5, deadZone: 0.04,
  think: 0.5, shotRange: 35, shotSide: 2, bombRange: 15, bombSide: 5 };

const TAU = Math.PI * 2;
const angleOf = (x, z) => Math.atan2(z / B, x / A);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createAI(scene, track, { avoidHazards = true, opponent = null, canTarget = () => true } = {}) {
  const kart = createKartController(scene, track.grid[contract.ai.id], { id: contract.ai.id, color: 0x1f4f7a, keyboard: false });
  const where = {};
  // Carril de escape de cada trampa: el lado contrario a su centro.
  const dodges = track.hazards.map((h) => {
    locate(h.x, h.z, where);
    const outer = where.nx * where.cx + where.nz * where.cz > 0;
    return { angle: angleOf(h.x, h.z), offset: (outer ? -1 : 1) * AI_TUNING.avoidOffset };
  });

  let think = 0;
  const special = ASSIGNMENT[contract.ai.id];

  // ¿Hay un rival al que el especial pueda alcanzar ahora?
  function hasTarget() {
    const s = kart.state, o = opponent;
    if (!o || o.respawnLock > 0 || s.respawnLock > 0 || !canTarget()) return false;
    const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
    const along = (o.x - s.x) * fx + (o.z - s.z) * fz;
    const side = Math.abs((o.x - s.x) * fz - (o.z - s.z) * fx);
    if (special === 'kart_projectile') return along > 2 && along <= AI_TUNING.shotRange && side <= AI_TUNING.shotSide;
    return along < -2 && along >= -AI_TUNING.bombRange && side <= AI_TUNING.bombSide;
  }

  function update(dt) {
    kart.touch.special = false;
    think += dt;
    if (think >= AI_TUNING.think - 1e-9) {
      think = 0;
      kart.touch.special = kart.state.specialCharges > 0 && hasTarget();
    }
    const s = kart.state, t = angleOf(s.x, s.z);
    let offset = 0;
    if (avoidHazards) {
      for (let i = 0; i < dodges.length; i++) {
        const ahead = (dodges[i].angle - t + TAU + Math.PI) % TAU - Math.PI;
        if (ahead < AI_TUNING.avoidFrom && ahead > -AI_TUNING.avoidUntil) offset = dodges[i].offset;
      }
    }
    const u = t + AI_TUNING.lookAhead;
    const nx = B * Math.cos(u), nz = A * Math.sin(u), len = Math.hypot(nx, nz);
    const tx = A * Math.cos(u) + (nx / len) * offset;
    const tz = B * Math.sin(u) + (nz / len) * offset;
    const error = wrap(Math.atan2(tx - s.x, tz - s.z) - s.heading);
    const limit = Math.abs(error) > 0.6 ? AI_TUNING.turnSpeed : AI_TUNING.cruise * (s.boostTime > 0 ? BOOST.speed : 1);
    kart.touch.accelerate = s.speed < limit;
    kart.touch.steerLeft = error > AI_TUNING.deadZone;
    kart.touch.steerRight = error < -AI_TUNING.deadZone;
    kart.update(dt);
  }

  return { kart, update };
}
