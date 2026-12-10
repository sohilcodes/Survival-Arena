import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const QUALITY = {
  low:    { ratio: .75, shadows: 0, bloom: false },
  medium: { ratio: 1.25, shadows: 1024, bloom: false },
  high:   { ratio: 2, shadows: 2048, bloom: true },
};
export class Renderer {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.3;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, 1, .1, 600);
    this.level = 'medium';
    addEventListener('resize', () => this.resize());
  }
  setQuality(level) {
    this.level = QUALITY[level] ? level : 'medium';
    const q = QUALITY[this.level];
    this.gl.shadowMap.enabled = q.shadows > 0;
    this.shadowSize = q.shadows;
    this.composer?.passes.forEach(p => p.dispose?.()); this.composer?.dispose(); this.composer = null;
    if (q.bloom) {
      this.composer = new EffectComposer(this.gl);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .5, .88));
      this.composer.addPass(new OutputPass());
    }
    this.resize();
    this.applyShadows();
  }
  applyShadows() {
    this.scene.traverse(o => {
      if (o.isDirectionalLight) {
        o.castShadow = this.shadowSize > 0;
        if (this.shadowSize) o.shadow.mapSize.setScalar(this.shadowSize);
        o.shadow.map?.dispose(); o.shadow.map = null;
      }
      if (o.material) o.material.needsUpdate = true;
    });
  }
  resize() {
    const w = innerWidth, h = innerHeight, ratio = Math.min(devicePixelRatio || 1, QUALITY[this.level].ratio);
    this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false);
    this.composer?.setPixelRatio(ratio); this.composer?.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  render() { this.composer ? this.composer.render() : this.gl.render(this.scene, this.camera); }
}
