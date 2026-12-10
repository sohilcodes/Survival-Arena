// Pooled visual effects: nothing is allocated during combat.
import * as THREE from 'three';

function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const tmp = new THREE.Vector3();

class Particles {
  constructor(scene, max, size, additive) {
    this.max = max; this.i = 0;
    this.pos = new Float32Array(max * 3).fill(-999); this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.grav = new Float32Array(max); this.base = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      size, vertexColors: true, transparent: true, depthWrite: false, map: radial([[0, '#fff'], [.5, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]),
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.points.frustumCulled = false; scene.add(this.points);
    this.c = new THREE.Color();
  }
  emit(p, color, n, speed, life, grav = 9, up = .5) {
    this.c.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.max, j = i * 3;
      this.pos[j] = p.x; this.pos[j + 1] = p.y; this.pos[j + 2] = p.z;
      tmp.randomDirection().multiplyScalar(speed * (.3 + Math.random() * .7));
      this.vel[j] = tmp.x; this.vel[j + 1] = tmp.y + speed * up * Math.random(); this.vel[j + 2] = tmp.z;
      this.base[j] = this.c.r; this.base[j + 1] = this.c.g; this.base[j + 2] = this.c.b;
      this.life[i] = life * (.6 + Math.random() * .4); this.grav[i] = grav;
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      const j = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[j + 1] = -999; continue; }
      this.vel[j + 1] -= this.grav[i] * dt;
      for (let a = 0; a < 3; a++) this.pos[j + a] += this.vel[j + a] * dt;
      if (this.pos[j + 1] < .03) { this.pos[j + 1] = .03; this.vel[j] *= .8; this.vel[j + 1] *= -.3; this.vel[j + 2] *= .8; }
      const f = Math.min(1, this.life[i] * 3);
      for (let a = 0; a < 3; a++) this.col[j + a] = this.base[j + a] * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene) {
    this.sparks = new Particles(scene, 600, .16, true);
    this.dust = new Particles(scene, 300, .55, false);
    this.embers = new Particles(scene, 160, .09, true);
    const glowTex = radial([[0, '#fff'], [.25, 'rgba(255,220,140,.95)'], [1, 'rgba(255,90,20,0)']]);
    const pool = (n, make) => ({ items: Array.from({ length: n }, () => { const o = make(); o.visible = false; scene.add(o); return o; }), i: 0, next() { return this.items[this.i = (this.i + 1) % n]; } });
    const sprite = () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.flashes = pool(12, sprite);
    const tg = new THREE.BoxGeometry(1, 1, 1); tg.translate(0, 0, .5);
    this.tracers = pool(48, () => new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
    const ring = new THREE.RingGeometry(.8, 1, 40); ring.rotateX(-Math.PI / 2);
    this.rings = pool(8, () => new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xff7030, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })));
    this.lights = pool(2, () => new THREE.PointLight(0xffa050, 0, 14));
    this.lights.items.forEach(l => l.visible = true); // constant light count avoids shader recompiles
    this.ambient = 0;
  }
  flash(p, size, life = .06) { const f = this.flashes.next(); f.position.copy(p); f.scale.setScalar(size); f.userData = { life, max: life }; f.visible = true; }
  light(p, intensity) { const l = this.lights.next(); l.position.copy(p); l.intensity = intensity; }
  tracer(from, to, color = 0xffd890) {
    const t = this.tracers.next(), len = from.distanceTo(to);
    t.position.copy(from); t.lookAt(to); t.scale.set(.025, .025, len); t.material.color.set(color);
    t.userData.life = .07; t.visible = true;
  }
  impact(p) { this.sparks.emit(p, 0xffc860, 7, 5, .3); this.dust.emit(p, 0x6d655c, 2, 1, .5, -.5, .2); }
  blood(p, color) { this.sparks.emit(p, color, 10, 4, .4); }
  death(p, color) { this.sparks.emit(p, color, 36, 7, .8); this.dust.emit(p, 0x333338, 10, 2.2, .9, -1); this.flash(p, 2.2, .12); }
  explosion(p, radius = 4) {
    this.sparks.emit(p, 0xff8a28, 80, radius * 3, .8); this.sparks.emit(p, 0xffe9a0, 30, radius * 1.8, .45);
    this.dust.emit(p, 0x2c2826, 34, radius * .9, 1.5, -1.2); this.flash(p, radius * 2.2, .22); this.light(p, 120);
    const r = this.rings.next(); r.position.set(p.x, .08, p.z); r.userData = { life: .45, max: .45, radius }; r.visible = true;
  }
  update(dt, center) {
    this.ambient += dt;
    while (this.ambient > .05) {
      this.ambient -= .05;
      tmp.set(center.x + (Math.random() - .5) * 30, Math.random() * 4, center.z + (Math.random() - .5) * 30);
      this.embers.emit(tmp, 0xff9a50, 1, .25, 3.5, -.12, .6);
    }
    this.sparks.update(dt); this.dust.update(dt); this.embers.update(dt);
    for (const f of this.flashes.items) if (f.visible) { f.userData.life -= dt; f.material.opacity = Math.max(0, f.userData.life / f.userData.max); if (f.userData.life <= 0) f.visible = false; }
    for (const t of this.tracers.items) if (t.visible) { t.userData.life -= dt; t.material.opacity = Math.max(0, t.userData.life / .07); if (t.userData.life <= 0) t.visible = false; }
    for (const r of this.rings.items) if (r.visible) {
      r.userData.life -= dt; const k = 1 - r.userData.life / r.userData.max;
      r.scale.setScalar(.3 + k * r.userData.radius); r.material.opacity = Math.max(0, 1 - k);
      if (r.userData.life <= 0) r.visible = false;
    }
    for (const l of this.lights.items) l.intensity *= Math.exp(-dt * 14);
  }
}
