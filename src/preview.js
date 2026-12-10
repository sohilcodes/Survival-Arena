// Rotating 3D character/weapon stage used behind the menus.
import * as THREE from 'three';
import { Humanoid, makeGun } from './characters.js';
import { SKINS, WEAPONS } from './data.js';
import { save } from './save.js';

export class Preview {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.Fog(0x070b14, 7, 18);
    this.camera = new THREE.PerspectiveCamera(35, 1, .1, 50);
    const std = o => new THREE.MeshStandardMaterial(o);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, .16, 48), std({ color: 0x1a2232, metalness: .7, roughness: .35 }));
    floor.position.y = -.1; this.scene.add(floor);
    const ring = (r, c) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .018, 8, 80), std({ color: 0, emissive: c, emissiveIntensity: 2 })); m.rotation.x = Math.PI / 2; this.scene.add(m); return m; };
    ring(1.28, 0x22c8ff); ring(1.9, 0xff2d4a).position.y = -.15;
    const grid = new THREE.GridHelper(40, 40, 0x1d3a5f, 0x0f1d33); grid.position.y = -.18; this.scene.add(grid);
    this.scene.add(new THREE.HemisphereLight(0x6f8fc0, 0x201014, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 4, 3);
    const rimB = new THREE.PointLight(0x22c8ff, 24, 12); rimB.position.set(-2.4, 1.8, -1.4);
    const rimR = new THREE.PointLight(0xff2d4a, 24, 12); rimR.position.set(2.4, 1, -1.6);
    this.scene.add(key, rimB, rimR);
    this.holder = new THREE.Group(); this.scene.add(this.holder);
    this.t = 0; this.shown = '';
  }
  show(kind, id) {
    const key = kind + id;
    if (key === this.shown) return;
    this.shown = key; this.kind = kind;
    this.model?.dispose(); this.holder.clear();
    const skin = SKINS[kind === 'skin' ? id : save.skin];
    if (kind === 'weapon') {
      this.model = new Humanoid({ suit: skin.suit, plate: skin.plate, glow: skin.glow, gun: 0 });
      this.model.mats.gun.color.set(0x8d9ab0); this.model.mats.gun.metalness = .55;
      const len = WEAPONS[id].len, size = 1.5 / (len + .25);
      const gun = makeGun(len, this.model.mats.glow, this.model.mats);
      gun.scale.setScalar(size); gun.rotation.y = Math.PI / 2; gun.position.set(-len * size / 2, 1.05, 0);
      this.holder.add(gun);
    } else {
      this.model = new Humanoid({ suit: skin.suit, plate: skin.plate, glow: skin.glow, gun: WEAPONS[save.weapon].len });
      this.holder.add(this.model.root);
    }
  }
  update(dt, offset) {
    this.t += dt;
    this.model?.update(dt, 0);
    this.holder.rotation.y = this.kind === 'weapon' ? Math.sin(this.t * .7) * .5 : Math.sin(this.t * .4) * .5 + .35;
    const aspect = innerWidth / innerHeight;
    this.camera.aspect = aspect;
    this.camera.position.set(0, 1.45, 5.5); this.camera.lookAt(0, .8, 0);
    // shift the stage sideways so menu panels do not cover it
    this.camera.setViewOffset(innerWidth, innerHeight, -offset * innerWidth, 0, innerWidth, innerHeight);
  }
}
