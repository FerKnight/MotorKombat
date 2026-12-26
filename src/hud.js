// HUD de solo lectura. Toca el DOM únicamente cuando cambia un valor.
import { APP_VERSION } from './version.js';

export function createHud(container, doc = document) {
  const root = doc.createElement('div');
  root.id = 'hud';
  const line = (id) => {
    const el = doc.createElement('div');
    el.id = id;
    root.appendChild(el);
    return el;
  };
  const position = line('hud-position');
  const lap = line('hud-lap');
  const charge = line('hud-charge');
  const boost = line('hud-boost');
  line('hud-version').textContent = `v${APP_VERSION}`;
  container.appendChild(root);

  let lastPosition, lastLap, lastFinished, lastCharge, lastBoost;

  // racer = race.racers[0]; kart = state del jugador; total = número de corredores.
  function update(racer, kart, total) {
    if (racer.position !== lastPosition) {
      lastPosition = racer.position;
      position.textContent = `${racer.position}.º / ${total}`;
    }
    if (racer.lap !== lastLap || racer.finished !== lastFinished) {
      lastLap = racer.lap;
      lastFinished = racer.finished;
      lap.textContent = racer.finished ? 'META' : `Vuelta ${Math.min(racer.lap + 1, racer.laps)}/${racer.laps}`;
    }
    if (kart.specialCharges !== lastCharge) {
      lastCharge = kart.specialCharges;
      charge.textContent = kart.specialCharges > 0 ? 'Especial: ★ LISTO [F]' : 'Especial: —';
    }
    const seconds = Math.ceil(kart.boostTime);
    if (seconds !== lastBoost) {
      lastBoost = seconds;
      boost.textContent = seconds > 0 ? `Boost ${seconds} s` : '';
    }
  }

  return { root, update };
}
