// Geometría pura del óvalo (sin Three.js). Plano XZ, centro (0, 0), Y = 0.
export const A = 60, B = 35, WIDTH = 12, HALF = WIDTH / 2, MARGIN = 0.5;

// Escribe en `out` la distancia a la línea central, la normal y el estado. No asigna memoria.
export function locate(x, z, out) {
  const px = Math.abs(x), pz = Math.abs(z);
  let t = Math.atan2(pz * A, px * B);
  for (let i = 0; i < 5; i++) {
    const c = Math.cos(t), s = Math.sin(t);
    const f = (A * A - B * B) * c * s - px * A * s + pz * B * c;
    const df = (A * A - B * B) * (c * c - s * s) - px * A * c - pz * B * s;
    if (df === 0) break;
    t = Math.min(Math.PI / 2, Math.max(0, t - f / df));
  }
  const cx = A * Math.cos(t) * (x < 0 ? -1 : 1);
  const cz = B * Math.sin(t) * (z < 0 ? -1 : 1);
  const d = Math.hypot(x - cx, z - cz);
  out.distance = d;
  out.cx = cx; out.cz = cz;
  out.nx = d > 1e-6 ? (x - cx) / d : 0;
  out.nz = d > 1e-6 ? (z - cz) / d : 0;
  out.status = d <= HALF - MARGIN ? 'ON_TRACK' : d <= HALF ? 'EDGE' : 'OFF_TRACK';
  return out;
}
