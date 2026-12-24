import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RACE } from './config.js';

const box = (g, w, h, d, color, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  g.add(m);
};

export class Kart {
  constructor(scene, driver, n) {
    this.driver = driver;
    this.n = n;
    this.mesh = new THREE.Group();
    const blocks = new THREE.Group();
    box(blocks, 2, .6, 3.2, driver.color, 0, .7, 0);
    box(blocks, 1, 1, 1, 0xf6efe2, 0, 1.5, -.5);
    for (const x of [-1.2, 1.2]) for (const z of [-1.1, 1.1]) box(blocks, .5, 1, 1, 0x111111, x, .5, z);
    this.mesh.add(blocks);
    if (driver.model) new GLTFLoader().load(driver.model, g => {
      // Escala cualquier modelo al largo del kart y lo apoya en el suelo
      const size = new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3());
      g.scene.scale.setScalar(3.4 / size.z);
      g.scene.position.y = -new THREE.Box3().setFromObject(g.scene).min.y;
      this.mesh.remove(blocks);
      this.mesh.add(g.scene);
    });
    scene.add(this.mesh);
  }
  reset(track) {
    this.idx = track.n - 6 - Math.floor(this.n/2)*4;
    this.pos = track.at(this.idx, this.n % 2 ? 4 : -4);
    const d = track.dir(this.idx);
    this.h = Math.atan2(d.x, d.z);
    this.prog = this.idx - track.n;
    this.v = this.spin = this.safe = this.boost = this.shield = this.done = this.wait = 0;
    this.item = null;
  }
  forward() { return new THREE.Vector3(Math.sin(this.h), 0, Math.cos(this.h)); }
  hit() {
    if (this.spin > 0 || this.safe > 0 || this.shield > 0) return;
    this.spin = 1.2; this.safe = 2.5; this.v *= .2;
  }
  update(dt, input, track, clock) {
    for (const t of ['spin', 'safe', 'boost', 'shield']) this[t] = Math.max(0, this[t] - dt);
    const top = this.spin ? 5 : this.boost ? 52 : input.brake ? 14 : this.driver.speed;
    this.v += (top - this.v) * Math.min(1, dt * (input.brake ? 3 : 1.4));
    if (!this.spin) this.h += input.steer * 2.1 * dt;
    this.pos.addScaledVector(this.forward(), this.v * dt);

    const i = track.nearest(this.pos, this.idx), N = track.n;
    let d = i - this.idx;
    if (d > N/2) d -= N;
    if (d < -N/2) d += N;
    this.idx = i;
    this.prog += d;
    const side = track.side(i), lat = this.pos.clone().sub(track.pts[i]).dot(side), max = RACE.width/2 - 1.2;
    if (Math.abs(lat) > max) { this.pos.addScaledVector(side, Math.sign(lat)*max - lat); this.v *= 1 - dt*2; }
    if (!this.done && this.prog >= N * RACE.laps) this.done = clock;

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.h + this.spin * 10;
  }
}
