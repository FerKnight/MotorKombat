import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RACE, SCENERY } from './config.js';

export class Track {
  constructor(scene, def) {
    const N = this.n = RACE.samples, W = RACE.width;
    const curve = new THREE.CatmullRomCurve3(def.points.map(p => new THREE.Vector3(p[0], 0, p[1])), true);
    this.pts = curve.getSpacedPoints(N).slice(0, N);

    const verts = [];
    for (let i = 0; i < N; i++) {
      const a = this.at(i, W/2), b = this.at(i, -W/2), c = this.at(i+1, W/2), d = this.at(i+1, -W/2);
      for (const p of [a, b, c, b, d, c]) verts.push(p.x, 0, p.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: def.road, side: THREE.DoubleSide })));

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: def.ground }));
    ground.rotation.x = -Math.PI/2;
    ground.position.y = -0.1;
    scene.add(ground);

    const wall = new THREE.BoxGeometry(1, 1.2, 3);
    const mats = [0xd9432f, 0xf6efe2].map(color => new THREE.MeshLambertMaterial({ color }));
    for (let i = 0; i < N; i += 5) for (const s of [-1, 1]) {
      const m = new THREE.Mesh(wall, mats[i % 10 ? 1 : 0]);
      m.position.copy(this.at(i, s*(W/2 + 0.8), 0.6));
      m.lookAt(this.at(i+2, s*(W/2 + 0.8), 0.6));
      scene.add(m);
    }
    this.decorate(scene, SCENERY);
  }
  decorate(scene, list = []) {
    const spots = [];
    for (let i = 0; i < this.n; i += 11) {
      const p = this.at(i, (spots.length % 2 ? 1 : -1) * (RACE.width/2 + 12));
      // No colocar nada sobre otro tramo de la pista
      if (this.pts.every(q => q.distanceTo(p) > RACE.width/2 + 7)) spots.push(p);
    }
    list.forEach(([name, height], n) => new GLTFLoader().load(`assets/${name}.glb`, g => {
      const size = new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3());
      g.scene.scale.setScalar(height / size.y);
      const minY = new THREE.Box3().setFromObject(g.scene).min.y;
      spots.filter((_, i) => i % list.length === n).forEach(p => {
        const o = g.scene.clone();
        o.position.copy(p).setY(-minY);
        o.rotation.y = p.x + p.z;
        scene.add(o);
      });
    }));
  }
  wrap(i) { return (i + this.n) % this.n; }
  dir(i) { return this.pts[this.wrap(i+1)].clone().sub(this.pts[this.wrap(i-1)]).normalize(); }
  side(i) { const d = this.dir(i); return new THREE.Vector3(d.z, 0, -d.x); }
  at(i, off = 0, y = 0) { return this.pts[this.wrap(i)].clone().addScaledVector(this.side(this.wrap(i)), off).setY(y); }
  nearest(p, from) {
    let best = from, bd = Infinity;
    for (let j = -15; j <= 15; j++) {
      const i = this.wrap(from + j), d = (p.x - this.pts[i].x)**2 + (p.z - this.pts[i].z)**2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
}
