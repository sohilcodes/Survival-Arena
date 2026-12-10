import './fonts.css';
import { Renderer } from './renderer.js';
import { Preview } from './preview.js';
import { Game } from './game.js';
import { UI, HUD } from './ui.js';
import { loadAssets } from './assets.js';
import { audio } from './audio.js';
import { save } from './save.js';
import { input, initInput, setInputEnabled, take } from './input.js';

const $ = s => document.querySelector(s);

function fail(msg) {
  $('#error').hidden = false;
  $('#error-text').textContent = msg;
}
addEventListener('error', e => fail(e.message || 'Unexpected error'));
addEventListener('unhandledrejection', e => fail(String(e.reason?.message || e.reason)));

class App {
  constructor() {
    this.renderer = new Renderer($('#game'));
    this.preview = new Preview();
    this.hud = new HUD();
    this.ui = new UI(this);
    this.game = null; this.paused = false; this.last = performance.now(); this.frames = 0; this.fpsT = 0;
    $('#game').addEventListener('webglcontextlost', e => { e.preventDefault(); this.pause(); fail('Graphics context was lost. Reload to continue.'); });
  }

  async boot() {
    initInput();
    this.renderer.setQuality(save.settings.quality);
    $('#fps').hidden = !save.settings.fps;
    await new Promise(r => setTimeout(r, 1500));          // splash
    this.ui.show('loading');
    await loadAssets((f, label) => { $('#load-bar').style.width = f * 100 + '%'; $('#load-text').textContent = `${label} ${Math.round(f * 100)}%`; });
    this.ui.show('menu');
    this.bind();
    this.loop(performance.now());
  }

  bind() {
    const unlock = () => audio.unlock();
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.pause(); audio.suspend(); } else audio.unlock();
    });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !input.touch && this.hadLock) this.pause(); this.hadLock = !!document.pointerLockElement; });
    addEventListener('keydown', e => { if (e.code === 'Escape' && this.paused && this.ui.current === 'pause') this.resume(); });
    // Android hardware back button inside the APK
    window.Capacitor?.Plugins?.App?.addListener('backButton', () => {
      const s = this.ui.current;
      if (s === 'hud') this.pause();
      else if (s === 'pause') this.resume();
      else if (s === 'settings') this.ui.show(this.ui.back);
      else if (s === 'menu') window.Capacitor.Plugins.App.exitApp();
      else this.ui.action('go', 'menu');
    });
  }

  screenChanged(name) {
    setInputEnabled(name === 'hud');
    if (name === 'menu' || name === 'missions' || name === 'daily' || name === 'records' || name === 'shop') this.preview.show('skin', save.skin);
    if (name === 'character') this.preview.show('skin', this.ui.skinPick);
    if (name === 'weapons') this.preview.show('weapon', this.ui.pick);
    if (name === 'menu') audio.playMusic('music_menu');
  }

  startMission(mission) {
    this.endGame();
    this.mission = mission;
    this.hud.reset();
    this.game = new Game(this.renderer.scene, this.renderer.camera, mission, {
      banner: (t, s) => this.hud.banner(t, s), toast: t => this.ui.toast(t), weapon: g => this.hud.weapon(g),
      hit: (h, k) => this.hud.hit(h, k), damaged: a => this.hud.damaged(a),
      finish: (won, result) => {
        this.ui.result = result;
        setInputEnabled(false);
        const game = this.game;
        setTimeout(() => { if (this.game === game) { this.ui.show(won ? 'victory' : 'gameover'); audio.playMusic('music_menu'); } }, 1100);
      },
    });
    this.renderer.applyShadows();
    this.paused = false;
    this.ui.show('hud');
    audio.playMusic('music_battle');
    if (input.touch) {
      document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
    }
  }
  pause() {
    if (!this.game || this.game.over || this.paused) return;
    this.paused = true; this.ui.show('pause');
  }
  resume() { this.paused = false; this.last = performance.now(); this.ui.show('hud'); }
  endGame() {
    if (!this.game) return;
    this.game.dispose(); this.game = null; this.paused = false;
  }

  tick(dt) {
    if (this.game) {
      if (take('pause')) this.pause();
      if (!this.paused) { this.game.update(dt); this.hud.update(this.game, dt); }
    }
  }
  loop(now) {
    requestAnimationFrame(t => this.loop(t));
    const dt = Math.max(0, Math.min(.05, (now - this.last) / 1000));
    this.last = now;
    this.tick(dt);
    const r = this.renderer;
    if (this.game) r.render();
    else {
      const side = { menu: .16, character: -.18, weapons: -.18 }[this.ui.current] ?? 0;
      this.preview.update(dt, side);
      r.gl.render(this.preview.scene, this.preview.camera);
    }
    this.frames++; this.fpsT += dt;
    if (this.fpsT >= .5) { $('#fps').textContent = Math.round(this.frames / this.fpsT) + ' FPS'; this.frames = 0; this.fpsT = 0; }
  }
}

try {
  const app = new App();
  window.__arena = app;
  app.boot().catch(e => fail(e.message));
} catch (e) {
  fail('This device or browser could not start WebGL. ' + e.message);
}
