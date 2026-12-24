import * as THREE from 'three';

const ball = (scene, r, color, pos) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshLambertMaterial({ color }));
  m.position.copy(pos);
  scene.add(m);
  return m;
};

// Para añadir un arma: una entrada nueva aquí
export const WEAPONS = {
  Turbo: kart => { kart.boost = 2; },
  Escudo: kart => { kart.shield = 5; },
  Misil: (kart, world) => {
    const mesh = ball(world.scene, .6, 0xff3b1f, kart.pos.clone().addScaledVector(kart.forward(), 3).setY(1));
    let idx = kart.idx, life = 4;
    world.objects.push({ mesh, update(dt) {
      idx = world.track.nearest(mesh.position, idx);
      let target = world.track.at(idx + 8, 0, 1);
      for (const k of world.karts) if (k !== kart) {
        const d = k.pos.distanceTo(mesh.position);
        if (d < 20) target = k.pos.clone().setY(1);
        if (d < 2.5) { k.hit(); return false; }
      }
      mesh.position.addScaledVector(target.sub(mesh.position).normalize(), 70*dt);
      return (life -= dt) > 0;
    }});
  },
  Mina: (kart, world) => {
    const mesh = ball(world.scene, 1, 0x111111, kart.pos.clone().addScaledVector(kart.forward(), -4).setY(.3));
    world.objects.push({ mesh, update() {
      const k = world.karts.find(k => k.pos.distanceTo(mesh.position) < 2);
      k?.hit();
      return !k;
    }});
  },
};
