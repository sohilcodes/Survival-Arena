import { save } from './save.js';
const Ctx = window.AudioContext || window.webkitAudioContext;
class AudioSystem {
  constructor() {
    this.buffers = {}; this.last = {}; this.musicName = null;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.connect(this.master);
    this.music = this.ctx.createGain(); this.music.connect(this.master);
    this.apply();
  }
  async add(name, dataUrl) {
    if (!this.ctx) return;
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    this.buffers[name] = await new Promise((ok, bad) => this.ctx.decodeAudioData(bytes.buffer, ok, bad));
  }
  apply() {
    if (!this.ctx) return;
    const s = save.settings;
    this.master.gain.value = s.muted ? 0 : s.master;
    this.sfx.gain.value = s.sfx;
    this.music.gain.value = s.music * .55;
  }
  unlock() { if (this.ctx?.state === 'suspended') this.ctx.resume(); }
  suspend() { this.ctx?.suspend(); }
  play(name, volume = 1, rate = 1) {
    const buf = this.buffers[name];
    if (!buf || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] || 0) < .04) return; // stop identical sounds stacking
    this.last[name] = now;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate * (.96 + Math.random() * .08);
    g.gain.value = volume; src.connect(g).connect(this.sfx); src.start();
  }
  playMusic(name) {
    if (this.musicName === name || !this.buffers[name]) return;
    this.musicSrc?.stop();
    this.musicName = name;
    this.musicSrc = this.ctx.createBufferSource();
    this.musicSrc.buffer = this.buffers[name]; this.musicSrc.loop = true;
    this.musicSrc.connect(this.music); this.musicSrc.start();
  }
}
export const audio = new AudioSystem();
