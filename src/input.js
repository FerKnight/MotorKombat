const held = {};
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'brake', KeyS: 'brake', Space: 'fire' };

addEventListener('keydown', e => { if (MAP[e.code]) { held[MAP[e.code]] = true; e.preventDefault(); } });
addEventListener('keyup', e => { if (MAP[e.code]) held[MAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in held) held[k] = false; });
for (const b of document.querySelectorAll('[data-k]')) {
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); held[b.dataset.k] = true; };
  b.onpointerup = b.onpointercancel = () => { held[b.dataset.k] = false; };
}

export const playerInput = () => ({
  steer: (held.left ? 1 : 0) - (held.right ? 1 : 0),
  brake: !!held.brake,
  fire: !!held.fire,
});

export function aiInput(kart, track, clock, dt) {
  const t = track.at(kart.idx + 14, Math.sin(kart.n*2 + clock*.5) * 5);
  let a = Math.atan2(t.x - kart.pos.x, t.z - kart.pos.z) - kart.h;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  if (kart.item) kart.wait -= dt;
  return { steer: Math.max(-1, Math.min(1, a*2.5)), brake: false, fire: !!kart.item && kart.wait <= 0 };
}
