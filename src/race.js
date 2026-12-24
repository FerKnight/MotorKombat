// Gestor único de carrera: límites, trampas, checkpoints, vueltas, respawn y posiciones.
import contract from './contract.js';
import { KART_RADIUS } from './kart_controller.js';
import { A, B, HALF, MARGIN } from './track_geometry.js';

const HYSTERESIS = 0.25;
const SWAP_MARGIN = 0.002; // en sectores; evita parpadeo de posiciones
const SECTOR = Math.PI / 2;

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
  return Math.hypot(px + dx * k - h.x, pz + dz * k - h.z) <= h.radius + KART_RADIUS;
}

function nextStatus(previous, d) {
  if (d > HALF) return 'OFF_TRACK';
  if (previous === 'OFF_TRACK' && d > HALF - HYSTERESIS) return 'OFF_TRACK';
  const edge = HALF - MARGIN + (previous === 'ON_TRACK' ? HYSTERESIS : -HYSTERESIS);
  return d > edge ? 'EDGE' : 'ON_TRACK';
}

export function createRace(track, karts, onEvent = () => {}) {
  const total = track.checkpoints.length;
  const where = {};
  let finishers = 0, announced = false;

  const racers = [].concat(karts).map((kart) => ({
    kart, id: kart.state.id, px: kart.state.x, pz: kart.state.z,
    lap: 0, laps: contract.race.laps, lastCheckpoint: 0, nextCheckpoint: 1,
    finished: false, finishOrder: 0, progress: 0, position: 0, trackStatus: 'ON_TRACK',
  }));
  const order = racers.slice();
  order.forEach((r, i) => { r.position = i + 1; });

  function die(r, hazard) {
    const cp = track.checkpoints[r.lastCheckpoint];
    r.kart.respawn(cp.x, cp.z, cp.heading);
    r.px = r.kart.state.x; r.pz = r.kart.state.z;
    r.trackStatus = 'ON_TRACK';
    onEvent('respawn', { racer: r.id, hazard: hazard.id, checkpoint: cp.id });
  }

  // Muro: devuelve al borde y elimina solo la velocidad hacia fuera.
  function limit(r) {
    const s = r.kart.state;
    track.locate(s.x, s.z, where);
    r.trackStatus = nextStatus(r.trackStatus, where.distance);
    if (where.distance <= HALF) return;
    s.x = where.cx + where.nx * HALF;
    s.z = where.cz + where.nz * HALF;
    const out = s.vx * where.nx + s.vz * where.nz;
    if (out > 0) {
      s.vx -= out * where.nx;
      s.vz -= out * where.nz;
      s.speed = s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
    }
  }

  // Sectores validados + fracción del sector actual (0 si está fuera de él).
  function measure(r) {
    if (r.finished) return;
    const s = r.kart.state;
    let rel = Math.atan2(s.z / B, s.x / A) - r.lastCheckpoint * SECTOR;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const fraction = rel >= 0 && rel <= SECTOR ? Math.min(rel / SECTOR, 0.999) : 0;
    r.progress = r.lap * total + r.lastCheckpoint + fraction;
  }

  function advance(r) {
    const s = r.kart.state;
    limit(r);
    for (let i = 0; i < track.hazards.length; i++) {
      if (touches(track.hazards[i], r.px, r.pz, s.x, s.z)) { die(r, track.hazards[i]); return; }
    }
    const cp = track.checkpoints[r.nextCheckpoint];
    if (!r.finished && crosses(cp, r.px, r.pz, s.x, s.z)) {
      r.lastCheckpoint = r.nextCheckpoint;
      r.nextCheckpoint = (r.nextCheckpoint + 1) % total;
      onEvent('checkpoint', { racer: r.id, id: cp.id });
      if (cp.type === 'start_finish') {
        r.lap++;
        if (r.lap >= r.laps) {
          r.finished = true;
          r.finishOrder = ++finishers;
          r.progress = r.laps * total;
        }
        onEvent(r.finished ? 'finish' : 'lap', { racer: r.id, lap: r.lap });
      }
    }
    r.px = s.x; r.pz = s.z;
  }

  // Los que terminaron van primero, por orden de llegada.
  function ahead(a, b) {
    if (a.finished || b.finished) return a.finished && (!b.finished || a.finishOrder < b.finishOrder);
    return a.progress > b.progress + SWAP_MARGIN;
  }

  function rank() {
    let changed = !announced;
    for (let i = 1; i < order.length; i++) {
      for (let j = i; j > 0 && ahead(order[j], order[j - 1]); j--) {
        const tmp = order[j]; order[j] = order[j - 1]; order[j - 1] = tmp;
        changed = true;
      }
    }
    if (!changed) return;
    announced = true;
    for (let i = 0; i < order.length; i++) order[i].position = i + 1;
    onEvent('POSITIONS_UPDATED', { positions: order.map((r) => ({ id: r.id, position: r.position, lap: r.lap })) });
  }

  function update() {
    for (let i = 0; i < racers.length; i++) { advance(racers[i]); measure(racers[i]); }
    rank();
  }

  return { state: racers[0], racers, update };
}
