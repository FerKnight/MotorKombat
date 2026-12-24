// Interfaz común: cada fábrica(owner, ctx) devuelve { update(dt) -> sigue vivo, dispose() } o null.
import contract from './contract.js';
import { KART_RADIUS } from './kart_controller.js';
import { createFrontProjectile } from './front_projectile.js';
import { createRearBomb } from './rear_bomb.js';

// [POR DEFINIR] qué kart usa cada corredor.
export const ASSIGNMENT = { player: 'kart_projectile', ai_01: 'kart_bomber' };
const FACTORIES = { front_projectile: createFrontProjectile, rear_bomb: createRearBomb };

export function createSpecials(scene, track, karts, race, onEvent = () => {}, { factories = FACTORIES } = {}) {
  const active = [];
  const deaths = new Map(karts.map((k) => [k.state, k.state.deaths]));
  const finished = (s) => race.racers.some((r) => r.id === s.id && r.finished);
  const inHazard = (s) => track.hazards.some((h) => Math.hypot(s.x - h.x, s.z - h.z) <= h.radius + KART_RADIUS);
  const canHit = (s) => s.respawnLock <= 0 && !finished(s);

  function remove(i, reason) {
    const [entry] = active.splice(i, 1);
    entry.entity.dispose();
    onEvent('SPECIAL_REMOVED', { kart: entry.owner.id, special: entry.special, reason });
  }

  function activate(owner) {
    if (owner.specialCharges < 1 || owner.respawnLock > 0 || finished(owner) || inHazard(owner)) return;
    const kartDef = contract.karts.find((k) => k.id === ASSIGNMENT[owner.id]);
    if (!kartDef) return;
    const special = kartDef.special.id;
    const hit = (victim, stun) => {
      victim.stunTime = Math.max(victim.stunTime, stun);
      victim.vx *= 0.2; victim.vz *= 0.2; victim.speed *= 0.2;
      onEvent('SPECIAL_HIT', { from: owner.id, to: victim.id, special });
    };
    const entity = factories[special](owner, { scene, track, karts, canHit, hit });
    if (!entity) return;
    owner.specialCharges -= 1; // solo se consume si el especial se creó
    active.push({ owner, special, entity });
    onEvent('SPECIAL_ACTIVATED', { kart: owner.id, special });
  }

  function update(dt) {
    for (let i = 0; i < karts.length; i++) {
      const s = karts[i].state;
      if (s.deaths !== deaths.get(s)) {
        deaths.set(s, s.deaths);
        for (let j = active.length - 1; j >= 0; j--) if (active[j].owner === s) remove(j, 'owner_died');
      }
      if (s.specialRequest) activate(s);
      s.specialRequest = false;
    }
    for (let i = active.length - 1; i >= 0; i--) {
      if (!active[i].entity.update(dt)) remove(i, 'done');
    }
  }

  return { active, update };
}
