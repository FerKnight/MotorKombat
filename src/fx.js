// Mejoras gráficas: sombras, bloom, partículas y calidad alta/baja
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createFx(renderer, camera) {
  let high = localStorage.getItem('calidad') !== 'baja';
  let scene, timer = 0;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const composer = new EffectComposer(renderer);
  const pass = new RenderPass(new THREE.Scene(), camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .7, .4, .9);
  composer.addPass(pass);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const sun = new THREE.DirectionalLight(0xfff0dd, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -.001;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 150 });

  const geo = new THREE.BoxGeometry(.35, .35, .35);
  const pool = Array.from({ length: 250 }, () => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true }));
    m.visible = false;
    return { m, v: new THREE.Vector3(), life: 0 };
  });
  let next = 0;
  function emit(pos, color, count, spread, glow = 1) {
    if (!high) return;
    for (let i = 0; i < count; i++) {
      const p = pool[next++ % pool.length];
      p.m.position.copy(pos);
      p.m.material.color.set(color).multiplyScalar(glow);
      p.v.set(Math.random() - .5, Math.random(), Math.random() - .5).multiplyScalar(spread);
      p.life = .4 + Math.random() * .4;
      p.m.visible = true;
    }
  }

  const resize = () => {
    renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 1.5) : 1);
    renderer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(innerWidth, innerHeight);
  };
  addEventListener('resize', resize);

  const button = document.getElementById('quality');
  const apply = () => {
    renderer.shadowMap.enabled = high;
    button.textContent = `Gráficos: ${high ? 'altos' : 'bajos'}`;
    resize();
  };
  button.onclick = () => {
    high = !high;
    localStorage.setItem('calidad', high ? 'alta' : 'baja');
    apply();
    scene?.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  };
  apply();

  function setScene(next) {
    scene = next;
    timer = 0;
    // Cielo con degradado
    const c = document.createElement('canvas');
    c.width = 2; c.height = 256;
    const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#05060f');
    grad.addColorStop(.6, '#' + scene.fog.color.getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 2, 256);
    scene.background = new THREE.CanvasTexture(c);
    scene.background.colorSpace = THREE.SRGBColorSpace;
    scene.add(sun, sun.target, ...pool.map(p => p.m));
    pool.forEach(p => { p.life = 0; p.m.visible = false; });
  }

  function render(dt, karts, def) {
    // Los modelos .glb llegan más tarde, por eso se repasa cada segundo
    if ((timer -= dt) <= 0) {
      timer = 1;
      scene.traverse(o => {
        if (!o.isMesh || o.material.transparent) return;
        o.receiveShadow = true;
        o.castShadow = o.geometry.type !== 'PlaneGeometry';
      });
    }
    for (const k of karts) {
      const back = k.pos.clone().addScaledVector(k.forward(), -2).setY(.7);
      if (k.boost > 0) emit(back, 0x33ddff, 2, 3, 3);
      if (k.v > 8 && def.mud.some(([a, b]) => k.idx >= a && k.idx <= b)) emit(back, 0x6b4a2a, 1, 5);
      if (k.spin > 1.15 && !k.boomed) emit(k.pos.clone().setY(1.5), 0xff7a1a, 30, 16, 3);
      k.boomed = k.spin > 0;
    }
    for (const p of pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.material.opacity = Math.min(1, p.life * 2.5);
      p.m.visible = p.life > 0;
    }
    const me = karts[0].pos;
    sun.position.set(me.x + 25, 50, me.z + 15);
    sun.target.position.copy(me);
    if (high) { pass.scene = scene; composer.render(); }
    else renderer.render(scene, camera);
  }
  return { setScene, render };
}
