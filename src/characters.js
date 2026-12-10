// Articulated armoured humanoids built and animated in code (no external model files).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const cache = new Map();
function part(w, h, d, x, y, z, r = .045) {
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
  g.translate(x, y, z); return g;
}
function geometries(heavy) {
  const key = heavy ? 'h' : 'n';
  if (cache.has(key)) return cache.get(key);
  const m = arr => mergeGeometries(arr);
  const k = heavy ? 1.28 : 1;
  const set = {
    torsoSuit: m([part(.46 * k, .34, .27 * k, 0, .17, 0), part(.4 * k, .3, .25 * k, 0, .45, 0)]),
    torsoPlate: m([part(.44 * k, .28, .1, 0, .43, .13 * k), part(.36 * k, .1, .09, 0, .2, .13 * k), part(.34 * k, .42, .16, 0, .38, -.19 * k), part(.36 * k, .12, .3 * k, 0, 0, 0)]),
    torsoGlow: m([part(.16, .035, .02, 0, .47, .18 * k + .006), part(.045, .2, .02, -.1 * k, .38, -.19 * k - .085), part(.045, .2, .02, .1 * k, .38, -.19 * k - .085)]),
    headSuit: m([part(.2, .1, .2, 0, .04, 0), part(.27, .27, .29, 0, .2, 0, .12)]),
    headPlate: m([part(.3, .14, .31, 0, .29, -.01, .07), part(.2, .08, .08, 0, .09, .12)]),
    visor: part(.23, .065, .05, 0, .2, .135),
    shoulder: part(.2 * k, .16, .22 * k, 0, -.02, 0, .08),
    upperArm: part(.13 * k, .32, .14 * k, 0, -.17, 0, .06),
    foreArm: m([part(.12 * k, .28, .13 * k, 0, -.14, 0, .05), part(.1, .09, .11, 0, -.32, 0)]),
    thigh: part(.18 * k, .44, .2 * k, 0, -.22, 0, .08),
    shin: m([part(.14 * k, .4, .16 * k, 0, -.2, -.01, .06), part(.17 * k, .11, .3, 0, -.42, .05)]),
    knee: part(.14 * k, .14, .07, 0, -.02, .1 * k),
  };
  cache.set(key, set); return set;
}

// Each weapon family gets its own silhouette; the length picks the family.
export function makeGun(length, glow, mats) {
  const g = new THREE.Group(), L = length;
  const add = (geo, mat = mats.gun) => { const x = new THREE.Mesh(geo, mat); x.castShadow = true; g.add(x); };
  const tube = (r, len, y, z) => { const c = new THREE.CylinderGeometry(r, r, len, 12); c.rotateX(Math.PI / 2); c.translate(0, y, z); return c; };
  const slab = (w, h, d, y, z, tilt = 0) => { const b = part(w, h, d, 0, 0, 0, .012); b.rotateX(tilt); b.translate(0, y, z); return b; };
  const grip = z => add(slab(.05, .15, .065, -.1, z, .3));
  if (L < .4) {                       // pistol
    add(slab(.062, .075, L * .92, .025, L * .46)); add(slab(.054, .04, L * .72, -.03, L * .42));
    grip(L * .14); add(slab(.02, .03, .07, -.065, L * .34));
    add(tube(.016, .05, .028, L)); add(slab(.012, .025, .02, .075, L * .86));
  } else if (L < .6) {                // smg: compact, long straight magazine
    add(slab(.085, .12, L * .68, .01, L * .36)); add(tube(.032, L * .3, .025, L * .84));
    grip(L * .1); add(slab(.045, .25, .07, -.17, L * .46));
    add(slab(.03, .03, L * .3, .05, -L * .12)); add(slab(.035, .1, .03, .005, -L * .27));
    add(slab(.03, .035, L * .35, .09, L * .35));
  } else if (L > 1) {                 // sniper: long barrel, big scope, bipod
    add(slab(.08, .11, L * .46, 0, L * .22)); add(tube(.021, L * .6, .02, L * .7)); add(tube(.036, L * .08, .02, L * .98));
    add(slab(.06, .13, L * .22, -.02, -L * .1)); grip(L * .08); add(slab(.05, .1, .09, -.095, L * .26));
    add(tube(.038, L * .3, .125, L * .22)); add(tube(.052, L * .07, .125, L * .38)); add(slab(.02, .05, .03, .075, L * .22));
    for (const x of [-.06, .06]) { const leg = slab(.016, .17, .016, 0, 0); leg.rotateZ(x * 6); leg.translate(x, -.1, L * .6); add(leg); }
  } else if (Math.abs(L - .74) < .02) {  // shotgun: twin tubes and pump
    add(slab(.085, .11, L * .36, 0, L * .18)); add(tube(.03, L * .68, .035, L * .66)); add(tube(.024, L * .55, -.025, L * .6));
    add(slab(.08, .075, L * .2, -.03, L * .56)); add(slab(.06, .11, L * .26, -.035, -L * .11, -.2)); grip(L * .08);
  } else {                            // assault rifle: stock, curved magazine, handguard
    add(slab(.08, .12, L * .44, 0, L * .24)); add(slab(.07, .085, L * .26, .005, L * .58)); add(tube(.019, L * .3, .015, L * .85));
    add(slab(.06, .105, L * .22, -.015, -L * .08)); grip(L * .07);
    add(slab(.045, .13, .085, -.12, L * .32, -.2)); add(slab(.043, .09, .08, -.2, L * .36, -.5));
    add(slab(.03, .045, L * .2, .095, L * .24)); add(slab(.014, .05, .02, .07, L * .68));
  }
  add(part(.09, .014, L * .24, 0, .012, L * .3, .004), glow);
  g.userData.muzzle = new THREE.Object3D(); g.userData.muzzle.position.set(0, .025, L); g.add(g.userData.muzzle);
  return g;
}

export class Humanoid {
  constructor({ suit, plate, glow, heavy = false, scale = 1, gun = .7, claws = false }) {
    const geo = geometries(heavy);
    this.mats = {
      suit: new THREE.MeshStandardMaterial({ color: suit, roughness: .75, metalness: .2 }),
      plate: new THREE.MeshStandardMaterial({ color: plate, roughness: .38, metalness: .65 }),
      glow: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: glow, emissiveIntensity: 2.4 }),
      gun: new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: .35, metalness: .8 }),
    };
    const mesh = (g, m, parent) => { const x = new THREE.Mesh(g, this.mats[m]); x.castShadow = true; parent.add(x); return x; };
    const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
    this.root = new THREE.Group(); this.root.scale.setScalar(scale);
    this.body = joint(this.root, 0, 0, 0);
    this.hips = joint(this.body, 0, .92, 0);
    this.torso = joint(this.hips, 0, .02, 0);
    mesh(geo.torsoSuit, 'suit', this.torso); mesh(geo.torsoPlate, 'plate', this.torso); mesh(geo.torsoGlow, 'glow', this.torso);
    this.head = joint(this.torso, 0, .61, 0);
    mesh(geo.headSuit, 'suit', this.head); mesh(geo.headPlate, 'plate', this.head); mesh(geo.visor, 'glow', this.head);
    const k = heavy ? 1.28 : 1;
    this.arms = [-1, 1].map(s => {
      const upper = joint(this.torso, s * .31 * k, .52, 0);
      mesh(geo.shoulder, 'plate', upper); mesh(geo.upperArm, 'suit', upper);
      const lower = joint(upper, 0, -.32, 0); mesh(geo.foreArm, claws ? 'plate' : 'suit', lower);
      if (claws) mesh(geo.knee, 'glow', lower).position.set(0, -.3, -.04);
      return { upper, lower, s };
    });
    this.legs = [-1, 1].map(s => {
      const thigh = joint(this.hips, s * .13 * k, 0, 0); mesh(geo.thigh, 'suit', thigh);
      const shin = joint(thigh, 0, -.45, 0); mesh(geo.shin, 'plate', shin); mesh(geo.knee, 'plate', shin);
      return { thigh, shin };
    });
    this.claws = claws;
    if (gun) this.setGun(gun);
    this.mats.plate.emissive.set(glow); this.mats.plate.emissiveIntensity = scale === 1 && gun === .7 ? .02 : .1;
    this.phase = Math.random() * 6; this.swing = 0; this.attack = 0; this.kick = 0; this.air = false;
  }
  setGun(length) {
    if (this.gun) { this.torso.remove(this.gun); this.gun.traverse(o => o.geometry?.dispose()); }
    this.gun = makeGun(length, this.mats.glow, this.mats);
    this.gun.position.set(.17, .36, .22);
    this.torso.add(this.gun);
  }
  update(dt, speed) {
    const moving = speed > .2;
    this.swing += ((moving ? Math.min(1, speed / 5) : 0) - this.swing) * Math.min(1, dt * 10);
    this.phase += dt * (3 + speed * 1.7);
    this.attack = Math.max(0, this.attack - dt * 3);
    this.kick = Math.max(0, this.kick - dt * 9);
    const s = Math.sin(this.phase), a = this.swing;
    this.legs.forEach((l, i) => {
      const w = i ? -s : s, c = i ? -Math.cos(this.phase) : Math.cos(this.phase);
      l.thigh.rotation.x = this.air ? (i ? .2 : -.7) : -w * .8 * a;
      l.shin.rotation.x = this.air ? .9 : Math.max(0, c) * 1.1 * a + .04;
    });
    this.hips.position.y = .92 + Math.abs(Math.cos(this.phase)) * .06 * a + Math.sin(this.phase * .35) * .008;
    this.torso.rotation.x = a * (this.claws ? .4 : .12) - this.kick * .06;
    this.torso.rotation.y = s * .08 * a;
    const [left, right] = this.arms;
    if (this.gun) {
      right.upper.rotation.set(-.55 - this.kick * .15, 0, .06); right.lower.rotation.x = -.95;
      left.upper.rotation.set(-1.15, 0, .55); left.lower.rotation.x = -.45;
      this.gun.position.z = .22 - this.kick * .07;
    } else {
      this.arms.forEach((arm, i) => {
        const hit = Math.sin(this.attack * Math.PI);
        arm.upper.rotation.set((i ? 1 : -1) * s * a - hit * 2.2, 0, arm.s * .14);
        arm.lower.rotation.x = -.5 - hit * .6;
      });
    }
  }
  dispose() { this.gun?.traverse(o => o.geometry?.dispose()); Object.values(this.mats).forEach(m => m.dispose()); }
}
