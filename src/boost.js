// Boost temporal no acumulable. Único dueño del temporizador state.boostTime.
import contract from './contract.js';

export const BOOST = { speed: 1.35, accel: 1.8 }; // provisional

export function createBoost(karts, onEvent = () => {}) {
  const duration = contract.boost.activeDurationSeconds;
  const active = new Set();

  function activate(s) {
    if (s.boostTime > 0) return false; // stackable: false
    s.boostTime = duration;
    s.boostLost = false;
    active.add(s);
    onEvent('BOOST_STARTED', { kart: s.id, duration });
    return true;
  }

  function update(dt) {
    for (let i = 0; i < karts.length; i++) {
      const s = karts[i].state;
      if (!active.has(s)) continue;
      s.boostTime -= dt;
      if (s.boostTime > 1e-9) continue;
      s.boostTime = 0;
      active.delete(s);
      onEvent('BOOST_ENDED', { kart: s.id, reason: s.boostLost ? 'death' : 'expired' });
    }
  }

  return { activate, update };
}
