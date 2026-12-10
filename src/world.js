import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { textures } from './assets.js';
import { MAPS } from './data.js';

export const HALF = 36;           // playable half-size in metres
const CELL = 1.2, N = Math.ceil(HALF * 2 / CELL);
const rand = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function scaleUV(geo, w, h, d, size) {
  // world-space tiling so textures keep the same density on every box
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ax >= ay && ax >= az) uv.setXY(i, z / size, y / size + .5);
    else if (ay >= az) uv.setXY(i, x / size, z / size);
    else uv.setXY(i, x / size, y / size + .5);
  }
}

export class World {
  constructor(scene, mapId) {
    this.map = MAPS[mapId];
    this.group = new THREE.Group(); scene.add(this.group);
    this.colliders = [];           // axis-aligned boxes {x0,x1,z0,z1,h}
    this.spawns = [];
    this.buckets = new Map();
    this.rng = rand(this.map.seed);
    this.materials();
    this.environment(scene);
    this.build(mapId);
    this.flush();
    this.flow = new Int16Array(N * N);
    this.blocked = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALF + (i + .5) * CELL, z = -HALF + (j + .5) * CELL;
      this.blocked[j * N + i] = this.colliders.some(c => x > c.x0 - .45 && x < c.x1 + .45 && z > c.z0 - .45 && z < c.z1 + .45) ? 1 : 0;
    }
  }

  materials() {
    const m = this.map, std = o => new THREE.MeshStandardMaterial(o);
    const glow = (c, i = 2.2) => std({ color: 0x111111, emissive: c, emissiveIntensity: i });
    this.mat = {
      metal: std({ map: textures.metal, normalMap: textures.metalN, color: 0x8b93a1, metalness: .55, roughness: .5 }),
      concrete: std({ map: textures.ground, normalMap: textures.groundN, color: 0xb9b5ae, roughness: .92 }),
      facade: std({ map: textures.facade, emissiveMap: textures.facadeE, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: .85 }),
      dark: std({ color: 0x23262d, metalness: .5, roughness: .6 }),
      glow: glow(m.accent), blue: glow(0x22c8ff),
      hazard: std({ color: 0xd9a21b, roughness: .6 }),
    };
    m.containers.forEach((c, i) => this.mat['c' + i] = std({ map: textures.container, normalMap: textures.containerN, color: c, metalness: .35, roughness: .6 }));
  }

  add(geo, mat, x, y, z, ry = 0, rz = 0) {
    if (geo.index) geo = geo.toNonIndexed();
    if (rz) geo.rotateZ(rz);
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    if (!this.buckets.has(mat)) this.buckets.set(mat, []);
    this.buckets.get(mat).push(geo);
  }
  box(w, h, d, mat, x, y, z, { solid = false, ry = 0, uv = 3, bevel = 0 } = {}) {
    const geo = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d);
    if (uv) scaleUV(geo, w, h, d, uv);
    this.add(geo, mat, x, y, z, ry);
    if (solid) {
      const turned = Math.abs(Math.sin(ry)) > .5, ex = turned ? d : w, ez = turned ? w : d;
      this.colliders.push({ x0: x - ex / 2, x1: x + ex / 2, z0: z - ez / 2, z1: z + ez / 2, h: y + h / 2 });
    }
  }
  flush() {
    for (const [mat, list] of this.buckets) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      list.forEach(g => g.dispose());
    }
    this.buckets.clear();
  }

  environment(scene) {
    const m = this.map;
    scene.fog = new THREE.FogExp2(m.sky, m.fog);
    scene.background = new THREE.Color(m.sky);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(m.skyTop) }, bottom: { value: new THREE.Color(m.sky) } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, bottom; varying vec3 p;
        float h(vec3 q){ return fract(sin(dot(q, vec3(12.9898,78.233,37.719)))*43758.5453); }
        void main(){ vec3 d = normalize(p); float t = smoothstep(0.0,0.55,d.y);
          vec3 c = mix(bottom, top, t); c += step(0.9975, h(floor(d*220.0))) * t * 0.8;
          gl_FragColor = vec4(c,1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.group.add(sky);
    this.group.add(new THREE.HemisphereLight(m.hemi, 0x30251f, 1.5));
    const sun = this.sun = new THREE.DirectionalLight(m.sun, m.sunI);
    sun.position.set(22, 38, 14);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -28;
    sun.shadow.camera.right = sun.shadow.camera.top = 28;
    sun.shadow.camera.far = 100; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    this.group.add(sun, sun.target);
  }

  build(mapId) {
    const r = this.rng, M = this.mat;
    // ground
    const g = new THREE.PlaneGeometry(240, 240); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 40);
    const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: textures.ground, normalMap: textures.groundN, color: this.map.ground, roughness: .93 }));
    ground.receiveShadow = true; this.group.add(ground);

    // perimeter wall with pylons and light strips
    for (let s = 0; s < 4; s++) {
      const ry = s * Math.PI / 2, sx = Math.sin(ry), sz = Math.cos(ry), turned = s % 2;
      const at = (along, out) => [turned ? sx * out : along, turned ? along : sz * out];
      for (let a = -HALF; a < HALF; a += 8) {
        const [x, z] = at(a + 4, HALF + .8);
        this.box(8, 3.6, 1.2, M.metal, x, 1.8, z, { ry });
        const [lx, lz] = at(a + 4, HALF + .14);
        this.box(5.6, .12, .12, M.glow, lx, 2.9, lz, { ry, uv: 0 });
        const [px, pz] = at(a, HALF + .5);
        this.box(1.1, 4.6, 1.6, M.dark, px, 2.3, pz, { ry, bevel: .15 });
        this.box(.5, .2, .5, M.blue, px, 4.72, pz, { uv: 0 });
      }
    }
    // skyline outside the walls
    for (let i = 0; i < 38; i++) {
      const a = i / 38 * Math.PI * 2 + r() * .1, dist = 52 + r() * 22;
      const w = 8 + r() * 8, h = 9 + r() * 24, x = Math.cos(a) * dist, z = Math.sin(a) * dist;
      this.box(w, h, w * .8, M.facade, x, h / 2, z, { ry: -a + Math.PI / 2, uv: 12 });
      this.box(w * .5, 1.5 + r() * 2, w * .4, M.dark, x, h + 1, z);
      if (r() > .5) { this.box(.18, 6, .18, M.dark, x, h + 4, z); this.box(.4, .4, .4, M.glow, x, h + 7, z, { uv: 0 }); }
    }
    // corner watchtowers
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = cx * (HALF - 2.6), z = cz * (HALF - 2.6);
      for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) this.box(.3, 5, .3, M.dark, x + ox, 2.5, z + oz);
      this.box(3.6, .3, 3.6, M.metal, x, 5, z);
      this.box(3.2, 1.8, 3.2, M.c0, x, 6, z, { uv: 2.4 });
      this.box(3.4, .12, 3.4, M.glow, x, 6.4, z, { uv: 0 });
      this.box(4, .25, 4, M.dark, x, 7, z);
      this.colliders.push({ x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6, h: 8 });
    }
    this.centerpiece(mapId);
    // containers, barriers, crates, barrels — mirrored layout keeps fights fair
    const free = (x, z, rad) => Math.hypot(x, z) > 8 && Math.abs(x) < HALF - 5 && Math.abs(z) < HALF - 5 &&
      !this.colliders.some(c => x > c.x0 - rad && x < c.x1 + rad && z > c.z0 - rad && z < c.z1 + rad);
    const place = (count, rad, fn) => {
      for (let n = 0, tries = 0; n < count && tries < 500; tries++) {
        const x = (r() * 2 - 1) * (HALF - 6), z = r() * (HALF - 6);
        const ry = r() > .5 ? Math.PI / 2 : 0;
        if (!free(x, z, rad) || !free(-x, -z, rad)) continue;
        fn(x, z, ry); fn(-x, -z, ry); n++;
      }
    };
    place(5, 4.6, (x, z, ry) => this.container(x, z, ry, r() > .55));
    place(8, 3, (x, z, ry) => this.barrier(x, z, ry));
    place(6, 2.6, (x, z) => this.crates(x, z));
    place(6, 2.2, (x, z) => this.barrels(x, z));
    // lamp posts
    for (const [x, z] of [[-16, 0], [16, 0], [0, -22], [0, 22]]) {
      this.box(.22, 6, .22, M.dark, x, 3, z, { solid: true });
      this.box(1.4, .18, .5, M.dark, x, 6, z); this.box(1.2, .08, .36, M.blue, x, 5.87, z, { uv: 0 });
    }
    // painted lane markings and rubble
    for (let i = -30; i <= 30; i += 5) { this.box(2.2, .02, .18, M.hazard, i, .012, 11, { uv: 0 }); this.box(2.2, .02, .18, M.hazard, i, .012, -11, { uv: 0 }); }
    for (let i = 0; i < 170; i++) {
      const s = .05 + r() * .2;
      this.add(new THREE.DodecahedronGeometry(s), M.concrete, (r() * 2 - 1) * HALF, s * .4, (r() * 2 - 1) * HALF, r() * 6);
    }
    for (let a = 0; a < 16; a++) {
      const t = a / 16 * Math.PI * 2;
      this.spawns.push(new THREE.Vector3(Math.cos(t) * (HALF - 5), 0, Math.sin(t) * (HALF - 5)));
    }
  }

  centerpiece(mapId) {
    const M = this.mat;
    const cyl = (r0, r1, h, mat, y, seg = 24) => this.add(new THREE.CylinderGeometry(r0, r1, h, seg), mat, 0, y, 0);
    if (mapId === 'reactor') {
      cyl(3, 3.4, .8, M.metal, .4); cyl(1.5, 1.5, 5, M.glow, 3.3); cyl(2.3, 2.3, .5, M.dark, 6);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; this.box(.4, 5.4, .4, M.dark, Math.cos(a) * 2.2, 3.2, Math.sin(a) * 2.2); }
      this.colliders.push({ x0: -2.8, x1: 2.8, z0: -2.8, z1: 2.8, h: 7 });
    } else if (mapId === 'dockyard') {
      for (const x of [-5, 5]) this.box(.8, 8, .8, M.hazard, x, 4, -4, { solid: true });
      this.box(12, .8, .9, M.hazard, 0, 8.2, -4); this.box(1.6, .9, 1.2, M.dark, 1.5, 7.4, -4);
      this.box(.08, 2.4, .08, M.dark, 1.5, 5.8, -4); this.box(3.2, 1.5, 1.8, M.c1, 1.5, 3.9, -4, { uv: 2.4 });
    } else {
      cyl(2.6, 2.8, .45, M.concrete, .22, 8);
      this.box(.5, 7, .5, M.dark, 0, 3.5, 0, { solid: true });
      this.add(new THREE.SphereGeometry(1.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), M.metal, 0, 7.2, 0, 0, Math.PI * .85);
      this.box(.3, .3, .3, M.glow, 0, 8.4, 0, { uv: 0 });
    }
  }
  container(x, z, ry, stacked) {
    const M = this.mat, mat = M['c' + (this.rng() * 3 | 0)];
    const one = (y, m, solid) => {
      this.box(6.2, 2.5, 2.5, m, x, y, z, { ry, uv: 2.5, solid });
      for (const end of [-3.06, 3.06]) for (const side of [-1.2, 1.2]) {
        const c = Math.cos(ry), s = Math.sin(ry);
        this.box(.2, 2.56, .2, M.dark, x + c * end + s * side, y, z - s * end + c * side);
      }
      for (const dy of [-1.24, 1.24]) this.box(6.26, .12, 2.56, M.dark, x, y + dy, z, { ry });
    };
    one(1.25, mat, true);
    if (stacked) { one(3.78, M['c' + (this.rng() * 3 | 0)], false); this.colliders.at(-1).h = 5; }
  }
  barrier(x, z, ry) {
    this.box(3, 1, .6, this.mat.concrete, x, .5, z, { ry, solid: true, bevel: .12 });
    this.box(3.1, .3, .9, this.mat.concrete, x, .15, z, { ry, bevel: .08 });
    this.box(2.6, .1, .64, this.mat.hazard, x, .8, z, { ry, uv: 0 });
  }
  crates(x, z) {
    const M = this.mat;
    const one = (px, y, pz, s) => {
      this.box(s, s, s, M.metal, px, y, pz, { uv: s, bevel: .06 });
      this.box(s + .04, .09, s + .04, M.blue, px, y + s * .28, pz, { uv: 0 });
    };
    one(x, .65, z, 1.3); one(x + 1.35, .55, z + .15, 1.1); one(x + .15, 1.75, z, .9);
    this.colliders.push({ x0: x - .65, x1: x + 1.9, z0: z - .65, z1: z + .7, h: 1.3 });
  }
  barrels(x, z) {
    for (const [ox, oz] of [[0, 0], [.95, .15], [.4, .9]]) {
      this.add(new THREE.CylinderGeometry(.42, .42, 1.15, 14), this.mat['c0'], x + ox, .58, z + oz);
      for (const y of [.18, .6, 1.1]) this.add(new THREE.CylinderGeometry(.45, .45, .07, 14), this.mat.dark, x + ox, y, z + oz);
    }
    this.colliders.push({ x0: x - .45, x1: x + 1.4, z0: z - .45, z1: z + 1.35, h: 1.15 });
  }

  // ---- collision ----
  resolve(pos, radius, feet = 0) {
    for (const c of this.colliders) {
      if (feet >= c.h - .3) continue;
      const cx = Math.max(c.x0, Math.min(pos.x, c.x1)), cz = Math.max(c.z0, Math.min(pos.z, c.z1));
      const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); pos.x = cx + dx / d * radius; pos.z = cz + dz / d * radius; }
      else {
        const out = [pos.x - c.x0, c.x1 - pos.x, pos.z - c.z0, c.z1 - pos.z], m = out.indexOf(Math.min(...out));
        if (m === 0) pos.x = c.x0 - radius; else if (m === 1) pos.x = c.x1 + radius;
        else if (m === 2) pos.z = c.z0 - radius; else pos.z = c.z1 + radius;
      }
    }
    const lim = HALF - radius;
    pos.x = Math.max(-lim, Math.min(lim, pos.x)); pos.z = Math.max(-lim, Math.min(lim, pos.z));
  }
  floorAt(x, z, feet, radius) {
    let y = 0;
    for (const c of this.colliders)
      if (c.h <= feet + .3 && c.h > y && x > c.x0 - radius && x < c.x1 + radius && z > c.z0 - radius && z < c.z1 + radius) y = c.h;
    return y;
  }
  /** distance along a ray to the first wall/box/ground, or max */
  raycast(o, d, max) {
    let best = max;
    if (d.y < -1e-5) best = Math.min(best, -o.y / d.y);
    const wall = HALF + .2;
    for (const a of ['x', 'z']) if (Math.abs(d[a]) > 1e-5) {
      const t = (Math.sign(d[a]) * wall - o[a]) / d[a];
      if (t > 0 && t < best && o.y + d.y * t < 3.6) best = t;
    }
    for (const c of this.colliders) {
      let t0 = 0, t1 = best;
      for (const [p, v, lo, hi] of [[o.x, d.x, c.x0, c.x1], [o.y, d.y, 0, c.h], [o.z, d.z, c.z0, c.z1]]) {
        if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) { t0 = 1; t1 = 0; break; } continue; }
        let a = (lo - p) / v, b = (hi - p) / v;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < best) best = t0;
    }
    return best;
  }

  // ---- pathfinding: one breadth-first field from the player shared by every enemy ----
  cell(x, z) {
    const i = Math.max(0, Math.min(N - 1, (x + HALF) / CELL | 0)), j = Math.max(0, Math.min(N - 1, (z + HALF) / CELL | 0));
    return j * N + i;
  }
  updateFlow(target) {
    const f = this.flow; f.fill(-1);
    const start = this.cell(target.x, target.z), q = [start]; f[start] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], i = c % N, j = c / N | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj, k = b * N + a;
        if (a < 0 || b < 0 || a >= N || b >= N || f[k] >= 0 || this.blocked[k]) continue;
        f[k] = f[c] + 1; q.push(k);
      }
    }
  }
  flowDir(pos, out) {
    const c = this.cell(pos.x, pos.z), i = c % N, j = c / N | 0;
    let best = this.flow[c] < 0 ? 1e9 : this.flow[c], bi = 0, bj = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= N || b >= N) continue;
      const v = this.flow[b * N + a];
      if (v < 0 || v >= best) continue;
      if (di && dj && (this.blocked[j * N + a] || this.blocked[b * N + i])) continue;
      best = v; bi = di; bj = dj;
    }
    if (!bi && !bj) return false;
    out.set(-HALF + (i + bi + .5) * CELL - pos.x, 0, -HALF + (j + bj + .5) * CELL - pos.z).normalize();
    return true;
  }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    Object.values(this.mat).forEach(m => m.dispose());
    this.sun.shadow.map?.dispose();
  }
}
