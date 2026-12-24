// Gestor único de carrera: límites, trampas, checkpoints, vueltas y respawn.
import contract from './contract.js';
import { HALF } from './track_geometry.js';

// ¿El movimiento p->q cruza el checkpoint en el sentido de la marcha?
function crosses(cp, px, pz, qx, qz) {
  const fx = Math.sin(cp.heading), fz = Math.cos(cp.heading);
  const before = (px - cp.x) * fx + (pz - cp.z) * fz;
  const after = (qx - cp.x) * fx + (qz - cp.z) * fz;
  if (!(before < 0 && after >= 0)) return false;
  const k = before / (before - after);
  const ix = px + (qx - px) * k, iz = pz + (qz - pz) * k;
  const sx = cp.bx - cp.ax, sz = cp.bz - cp.az;
  const u = ((ix - cp.ax) * sx + (iz - cp.az) * sz) / (sx * sx + sz * sz);
  return u >= 0 && u <= 1;
}

function touches(h, px, pz, qx, qz) {
  const dx = qx - px, dz = qz - pz;
  const len = dx * dx + dz * dz;
  const k = len > 0 ? Math.max(0, Math.min(1, ((h.x - px) * dx + (h.z - pz) * dz) / len)) : 0;
  return Math.hypot(px + dx * k - h.x, pz + dz * k - h.z) <= h.radius;
}

export function createRace(track, kart, onEvent = () => {}) {
  const s = kart.state;
  const total = track.checkpoints.length;
  const where = {};
  const state = { lap: 0, laps: contract.race.laps, lastCheckpoint: 0, nextCheckpoint: 1, finished: false, trackStatus: 'ON_TRACK' };
  let px = s.x, pz = s.z;

  function die(hazard) {
    const cp = track.checkpoints[state.lastCheckpoint];
    kart.respawn(cp.x, cp.z, cp.heading);
    px = s.x; pz = s.z;
    state.trackStatus = 'ON_TRACK';
    onEvent('respawn', { hazard: hazard.id, checkpoint: cp.id });
  }

  // Muro: devuelve al borde y elimina solo la velocidad hacia fuera.
  function limit() {
    track.locate(s.x, s.z, where);
    state.trackStatus = where.status;
    if (where.status !== 'OFF_TRACK') return;
    s.x = where.cx + where.nx * HALF;
    s.z = where.cz + where.nz * HALF;
    const out = s.vx * where.nx + s.vz * where.nz;
    if (out > 0) {
      s.vx -= out * where.nx;
      s.vz -= out * where.nz;
      s.speed = s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
    }
  }

  function update() {
    limit();
    for (let i = 0; i < track.hazards.length; i++) {
      if (touches(track.hazards[i], px, pz, s.x, s.z)) { die(track.hazards[i]); return; }
    }
    const cp = track.checkpoints[state.nextCheckpoint];
    if (!state.finished && crosses(cp, px, pz, s.x, s.z)) {
      state.lastCheckpoint = state.nextCheckpoint;
      state.nextCheckpoint = (state.nextCheckpoint + 1) % total;
      onEvent('checkpoint', { id: cp.id });
      if (cp.type === 'start_finish') {
        state.lap++;
        state.finished = state.lap >= state.laps;
        onEvent(state.finished ? 'finish' : 'lap', { lap: state.lap });
      }
    }
    px = s.x; pz = s.z;
  }

  return { state, update };
}
