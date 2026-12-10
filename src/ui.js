// All menu screens and the HUD. Screens are re-rendered from save data each time they open.
import { WEAPONS, SKINS, MISSIONS, MAPS, PERKS, WEAPON_UPGRADES, ACHIEVEMENTS, DAILY, MAX_LEVEL, upgradeCost } from './data.js';
import { save, persist, resetSave, checkAchievements, statValue, dailyState, claimDaily } from './save.js';
import { weaponStats } from './game.js';
import { audio } from './audio.js';
import { icon } from './icons.js';

const $ = s => document.querySelector(s);
const coinTag = n => `<span class="coin">${icon('coin')}${n}</span>`;
export const unlocked = m => {
  if (m.needs) return save.completed.includes(m.needs);
  const i = MISSIONS.indexOf(m);
  return i === 0 || save.completed.includes(MISSIONS[i - 1].id);
};

export class UI {
  constructor(app) {
    this.app = app; this.current = 'splash'; this.back = 'menu';
    this.tab = 'weapons'; this.pick = save.weapon; this.skinPick = save.skin; this.confirmReset = false;
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if (!el || el.disabled) return;
      audio.unlock(); audio.play(el.dataset.act === 'buy' ? 'buy' : 'click', .7);
      this.action(el.dataset.act, el.dataset.arg);
    });
    document.addEventListener('input', e => {
      const k = e.target.dataset.set;
      if (!k) return;
      save.settings[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
      persist(); audio.apply();
      if (k === 'fps') $('#fps').hidden = !save.settings.fps;
    });
  }

  show(name) {
    this.current = name;
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + name));
    $('#hud').classList.toggle('active', name === 'hud');
    this.render(name);
    this.app.screenChanged(name);
  }
  header(title, back = 'menu') {
    return `<header><button class="icon-btn" data-act="go" data-arg="${back}" aria-label="Back">${icon('back')}</button><h2>${title}</h2>${coinTag(save.coins)}</header>`;
  }
  render(name) {
    const el = $('#scr-' + name);
    const scroll = el?.querySelector('.scroll')?.scrollTop || 0;
    this['render_' + name]?.(el);
    const s = el?.querySelector('.scroll'); if (s) s.scrollTop = scroll;
  }

  render_menu(el) {
    const d = dailyState();
    el.innerHTML = `
      <div class="menu-col">
        <div class="logo"><small>SECTOR 7 // LAST STAND</small><h1>SURVIVAL<br><em>ARENA</em></h1></div>
        <button class="btn primary" data-act="go" data-arg="missions">${icon('play')} Deploy</button>
        <div class="grid2">
          <button class="btn" data-act="go" data-arg="character">${icon('user')} Character</button>
          <button class="btn" data-act="go" data-arg="weapons">${icon('gun')} Weapons</button>
          <button class="btn" data-act="go" data-arg="shop">${icon('up')} Upgrades</button>
          <button class="btn" data-act="go" data-arg="records">${icon('star')} Records</button>
          <button class="btn ${d.claimed ? '' : 'alert'}" data-act="go" data-arg="daily">${icon('gift')} Daily</button>
          <button class="btn" data-act="settings" data-arg="menu">${icon('gear')} Settings</button>
        </div>
      </div>
      <div class="menu-top">${coinTag(save.coins)}<span class="chip">High score <b>${save.highScore}</b></span>
        <button class="icon-btn" data-act="mute" aria-label="Mute">${icon(save.settings.muted ? 'mute' : 'sound')}</button></div>`;
  }

  render_missions(el) {
    el.innerHTML = this.header('Mission Selection') + `<div class="scroll cards">` + MISSIONS.map(m => {
      const open = unlocked(m), done = save.completed.includes(m.id), map = MAPS[m.map];
      const need = m.needs ? MISSIONS.find(x => x.id === m.needs).name : MISSIONS[MISSIONS.indexOf(m) - 1]?.name;
      return `<button class="card mission ${open ? '' : 'locked'} map-${m.map}" data-act="start" data-arg="${m.id}" ${open ? '' : 'disabled'}>
        <small>${map.name}</small><b>${m.name}</b>
        <span>${Number.isFinite(m.waves) ? m.waves + ' waves' : 'Unlimited waves'}</span>
        <span>${!open ? icon('lock') + ' Win “' + need + '”' : done ? '✓ Completed' : m.reward ? coinTag(m.reward) : 'Chase the high score'}</span></button>`;
    }).join('') + '</div>';
  }

  render_character(el) {
    const id = this.skinPick, s = SKINS[id], owned = save.skins.includes(id);
    el.innerHTML = this.header('Character Selection') + `<aside class="panel">
      <div class="tiles">${Object.entries(SKINS).map(([k, v]) => `<button class="tile ${k === id ? 'on' : ''}" data-act="skinPick" data-arg="${k}"><i style="background:#${v.glow.toString(16).padStart(6, '0')}"></i>${v.name}${save.skin === k ? ' ✓' : ''}</button>`).join('')}</div>
      <h3>${s.name}</h3><p>${s.perk}</p>
      ${owned ? `<button class="btn primary" data-act="equipSkin" ${save.skin === id ? 'disabled' : ''}>${save.skin === id ? 'Equipped' : 'Equip'}</button>`
      : `<button class="btn primary" data-act="buy" data-arg="skin:${id}" ${save.coins < s.price ? 'disabled' : ''}>Unlock ${coinTag(s.price)}</button>`}</aside>`;
  }

  render_weapons(el) {
    const id = this.pick, w = weaponStats(id), owned = save.owned.includes(id);
    const bar = (label, v, text) => `<div class="stat"><span>${label}</span><div><i style="width:${Math.min(100, v * 100)}%"></i></div><b>${text}</b></div>`;
    el.innerHTML = this.header('Weapon Selection') + `<aside class="panel">
      <div class="tiles">${Object.entries(WEAPONS).map(([k, v]) => `<button class="tile ${k === id ? 'on' : ''}" data-act="pick" data-arg="${k}">${v.type}${save.weapon === k ? ' ✓' : save.owned.includes(k) ? '' : ' ' + icon('lock')}</button>`).join('')}</div>
      <h3>${w.name}</h3>
      ${bar('Damage', w.damage * w.pellets / 220, Math.round(w.damage) + (w.pellets > 1 ? '×' + w.pellets : ''))}
      ${bar('Fire rate', w.rate / 14, w.rate + '/s')}
      ${bar('Magazine', w.mag / 60, w.mag)}
      ${bar('Reload', 1 - w.reload / 3.5, w.reload.toFixed(1) + 's')}
      ${owned ? `<button class="btn primary" data-act="equipWeapon" ${save.weapon === id ? 'disabled' : ''}>${save.weapon === id ? 'Primary weapon' : 'Set as primary'}</button>`
      : `<button class="btn primary" data-act="buy" data-arg="weapon:${id}" ${save.coins < w.price ? 'disabled' : ''}>Unlock ${coinTag(w.price)}</button>`}</aside>`;
  }

  render_shop(el) {
    const row = (name, desc, level, arg) => {
      const max = level >= MAX_LEVEL, cost = max ? 0 : upgradeCost(level);
      return `<div class="row"><div><b>${name}</b><small>${desc}</small></div>
        <div class="pips">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</div>
        <button class="btn small" data-act="buy" data-arg="${arg}" ${max || save.coins < cost ? 'disabled' : ''}>${max ? 'MAX' : coinTag(cost)}</button></div>`;
    };
    const rows = this.tab === 'soldier'
      ? Object.entries(PERKS).map(([k, p]) => row(p.name, p.desc + ' per level', save.perks[k], 'perk:' + k)).join('')
      : save.owned.map(id => `<h4>${WEAPONS[id].name}</h4>` + Object.entries(WEAPON_UPGRADES).map(([k, u]) => row(u.name, `+${Math.round(u.step * 100)}% per level`, save.upgrades[id]?.[k] || 0, `up:${id}:${k}`)).join('')).join('');
    el.innerHTML = this.header('Upgrade Shop') + `<nav class="tabs"><button class="${this.tab === 'weapons' ? 'on' : ''}" data-act="tab" data-arg="weapons">Weapons</button><button class="${this.tab === 'soldier' ? 'on' : ''}" data-act="tab" data-arg="soldier">Soldier</button></nav><div class="scroll list">${rows}</div>`;
  }

  render_daily(el) {
    const d = dailyState();
    el.innerHTML = this.header('Daily Rewards') + `<div class="scroll center"><div class="days">${DAILY.map((r, i) => `<div class="day ${i < d.day || (d.claimed && i === d.day) ? 'got' : i === d.day ? 'now' : ''}"><small>Day ${i + 1}</small>${coinTag(r)}</div>`).join('')}</div>
      <button class="btn primary" data-act="claim" ${d.claimed ? 'disabled' : ''}>${d.claimed ? 'Come back tomorrow' : 'Claim ' + d.reward + ' coins'}</button></div>`;
  }

  render_records(el) {
    const s = save.stats;
    el.innerHTML = this.header('Records & Achievements') + `<div class="scroll list">
      <div class="statline"><span>High score<b>${save.highScore}</b></span><span>Best wave<b>${s.bestWave}</b></span><span>Kills<b>${s.kills}</b></span><span>Headshots<b>${s.headshots}</b></span><span>Warlords<b>${s.bosses}</b></span><span>Wins<b>${s.wins}</b></span></div>
      ${ACHIEVEMENTS.map(a => { const got = save.achievements.includes(a.id); return `<div class="row ach ${got ? 'got' : ''}"><div><b>${got ? '★ ' : ''}${a.name}</b><small>${a.desc}</small></div><span>${Math.min(statValue(a.stat), a.goal)}/${a.goal}</span>${coinTag(a.reward)}</div>`; }).join('')}</div>`;
  }

  render_settings(el) {
    const s = save.settings;
    const slider = (k, label, min = 0, max = 1) => `<label>${label}<input type="range" data-set="${k}" min="${min}" max="${max}" step="0.05" value="${s[k]}"></label>`;
    const check = (k, label) => `<label>${label}<input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}></label>`;
    el.innerHTML = this.header('Game Settings', 'return') + `<div class="scroll form">
      <label>Graphics quality<span class="seg">${['low', 'medium', 'high'].map(q => `<button class="${s.quality === q ? 'on' : ''}" data-act="quality" data-arg="${q}">${q}</button>`).join('')}</span></label>
      ${slider('master', 'Master volume')}${slider('music', 'Music')}${slider('sfx', 'Effects')}${check('muted', 'Mute all')}
      ${slider('sens', 'Look sensitivity', .3, 2.5)}${check('invertY', 'Invert look Y')}${check('aimAssist', 'Aim assist (touch)')}${check('autoFire', 'Auto fire on target (touch)')}${check('fps', 'Show FPS')}
      <p class="help">Desktop: WASD move · mouse look · left click fire · right click aim · Space jump · R reload · Q swap · P pause</p>
      ${this.back === 'menu' ? `<button class="btn danger" data-act="reset">${this.confirmReset ? 'Tap again to erase everything' : 'Reset progress'}</button>` : ''}</div>`;
  }

  results(el, won) {
    const r = this.result, t = `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`;
    const i = MISSIONS.indexOf(this.app.mission), next = won && MISSIONS[i + 1] && !MISSIONS[i + 1].needs ? MISSIONS[i + 1] : null;
    el.innerHTML = `<div class="result ${won ? 'win' : 'lose'}"><small>${this.app.mission.name}</small><h2>${won ? 'VICTORY' : 'GAME OVER'}</h2>
      ${r.record ? '<div class="record">NEW HIGH SCORE</div>' : ''}
      <div class="statline"><span>Score<b>${r.score}</b></span><span>Wave<b>${r.wave}</b></span><span>Kills<b>${r.kills}</b></span><span>Headshots<b>${r.headshots}</b></span><span>Time<b>${t}</b></span><span>Coins<b>+${r.coins}</b></span></div>
      <div class="actions">${next ? `<button class="btn primary" data-act="start" data-arg="${next.id}">Next mission</button>` : ''}
      <button class="btn ${next ? '' : 'primary'}" data-act="start" data-arg="${this.app.mission.id}">${won ? 'Replay' : 'Retry'}</button>
      <button class="btn" data-act="go" data-arg="shop">Upgrades</button><button class="btn" data-act="quit">Main menu</button></div></div>`;
  }
  render_gameover(el) { this.results(el, false); }
  render_victory(el) { this.results(el, true); }
  render_pause(el) {
    el.innerHTML = `<div class="result"><h2>PAUSED</h2><div class="actions column"><button class="btn primary" data-act="resume">Resume</button>
      <button class="btn" data-act="start" data-arg="${this.app.mission?.id}">Restart mission</button>
      <button class="btn" data-act="settings" data-arg="pause">Settings</button><button class="btn" data-act="quit">Quit to menu</button></div></div>`;
  }

  buy(arg) {
    const [kind, id, stat] = arg.split(':');
    const level = kind === 'perk' ? save.perks[id] : save.upgrades[id]?.[stat] || 0;
    const cost = kind === 'weapon' ? WEAPONS[id].price : kind === 'skin' ? SKINS[id].price : upgradeCost(level);
    if (save.coins < cost) return;
    save.coins -= cost;
    if (kind === 'weapon') { save.owned.push(id); save.weapon = id; this.app.preview.shown = ''; }
    else if (kind === 'skin') { save.skins.push(id); save.skin = id; this.app.preview.shown = ''; }
    else if (kind === 'perk') save.perks[id]++;
    else (save.upgrades[id] ||= {})[stat] = level + 1;
    persist();
    checkAchievements().forEach(a => this.toast(`★ ${a.name} +${a.reward}`));
  }

  action(act, arg) {
    const re = () => { this.render(this.current); this.app.screenChanged(this.current); };
    if (act !== 'reset') this.confirmReset = false;
    switch (act) {
      case 'go':
        if (arg === 'return') arg = this.back;
        if (['menu', 'character', 'weapons', 'shop'].includes(arg) && (this.current === 'gameover' || this.current === 'victory')) this.app.endGame();
        this.skinPick = save.skin; this.pick = save.weapon; this.show(arg); break;
      case 'settings': this.back = arg; this.show('settings'); break;
      case 'start': this.app.startMission(MISSIONS.find(m => m.id === arg)); break;
      case 'resume': this.app.resume(); break;
      case 'quit': this.app.endGame(); this.show('menu'); break;
      case 'skinPick': this.skinPick = arg; re(); break;
      case 'pick': this.pick = arg; re(); break;
      case 'equipSkin': save.skin = this.skinPick; persist(); re(); break;
      case 'equipWeapon': save.weapon = this.pick; persist(); re(); break;
      case 'buy': this.buy(arg); re(); break;
      case 'tab': this.tab = arg; re(); break;
      case 'claim': { const n = claimDaily(); if (n) { audio.play('buy'); this.toast(`+${n} coins`); } re(); break; }
      case 'mute': save.settings.muted = !save.settings.muted; persist(); audio.apply(); re(); break;
      case 'quality': save.settings.quality = arg; persist(); this.app.renderer.setQuality(arg); re(); break;
      case 'reset':
        if (!this.confirmReset) { this.confirmReset = true; re(); break; }
        resetSave(); audio.apply(); this.app.renderer.setQuality(save.settings.quality); this.app.preview.shown = ''; this.confirmReset = false; this.toast('Progress erased'); this.show('menu'); break;
    }
  }

  toast(text) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
    $('#toasts').append(t); setTimeout(() => t.remove(), 2600);
  }
}

export class HUD {
  constructor() {
    this.cache = {}; this.bannerTimer = 0; this.hitTimer = 0; this.hurt = 0;
    this.radar = $('#radar').getContext('2d');
  }
  set(id, prop, v) {
    const key = id + prop;
    if (this.cache[key] === v) return;
    this.cache[key] = v;
    const el = $('#' + id);
    if (prop === 'width') el.style.width = v; else if (prop === 'opacity') el.style.opacity = v;
    else if (prop === 'hidden') el.hidden = v; else el.textContent = v;
  }
  banner(title, sub) {
    const b = $('#banner');
    b.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  hit(head, kill) {
    const m = $('#hitmark');
    m.className = (head ? 'head ' : '') + (kill ? 'kill' : '');
    void m.offsetWidth; m.classList.add('show');
  }
  damaged(angle) {
    this.hurt = 1;
    if (angle !== null) { const d = $('#damage-dir'); d.style.transform = `rotate(${-angle}rad)`; d.classList.remove('show'); void d.offsetWidth; d.classList.add('show'); }
  }
  weapon(g) { $('#weapon-name').textContent = g.name + (g.temporary ? ' ◆' : ''); }
  reset() { this.cache = {}; this.hurt = 0; $('#banner').classList.remove('show'); $('#hitmark').className = ''; $('#damage-dir').classList.remove('show'); }
  update(game, dt) {
    const p = game.p, g = game.gun;
    this.set('hp-bar', 'width', (p.hp / p.maxHp * 100).toFixed(1) + '%');
    this.set('hp-text', 'text', String(Math.ceil(p.hp)));
    this.set('ar-bar', 'width', (p.armor / p.maxArmor * 100).toFixed(1) + '%');
    this.set('ar-text', 'text', String(Math.ceil(p.armor)));
    this.set('ammo', 'text', p.reloading > 0 ? '…' : String(g.ammo));
    this.set('spare', 'text', Number.isFinite(g.spare) ? String(g.spare) : '∞');
    this.set('reload-ring', 'hidden', p.reloading <= 0);
    this.set('reload-fill', 'width', p.reloading > 0 ? ((1 - p.reloading / g.reload) * 100).toFixed(0) + '%' : '0%');
    this.set('wave', 'text', String(Math.max(1, game.wave)));
    this.set('left', 'text', String(game.queue.length + game.enemies.filter(e => !e.dead).length));
    this.set('score', 'text', String(game.stats.score));
    this.set('coins', 'text', String(game.stats.coins));
    this.set('boss', 'hidden', !game.boss);
    if (game.boss) this.set('boss-bar', 'width', (Math.max(0, game.boss.hp / game.boss.maxHp) * 100).toFixed(1) + '%');
    const scoped = g.scope && p.aimK > .8;
    this.set('scope', 'hidden', !scoped);
    this.set('crosshair', 'hidden', scoped);
    this.hurt = Math.max(0, this.hurt - dt * 1.8);
    this.set('vignette', 'opacity', Math.max(this.hurt, p.hp < p.maxHp * .3 ? .55 : 0).toFixed(2));
    this.drawRadar(game);
  }
  drawRadar(game) {
    const x = this.radar, p = game.p, S = 120, R = 40;
    x.clearRect(0, 0, S, S);
    x.save(); x.translate(60, 60);
    x.strokeStyle = 'rgba(34,200,255,.3)'; x.beginPath(); x.arc(0, 0, 28, 0, 7); x.stroke();
    const dot = (pos, color, size) => {
      const dx = pos.x - p.pos.x, dz = pos.z - p.pos.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      let rx = -dx * c + dz * s, ry = -(dx * s + dz * c);
      const d = Math.hypot(rx, ry);
      if (d > R) { rx *= R / d; ry *= R / d; }
      x.fillStyle = color; x.beginPath(); x.arc(rx * 1.35, ry * 1.35, size, 0, 7); x.fill();
    };
    for (const e of game.enemies) if (!e.dead) dot(e.pos, '#ff3b4e', e.type === 'boss' ? 6 : 3);
    for (const k of game.pickups) dot(k.mesh.position, '#39ff88', 2.5);
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -6); x.lineTo(4.5, 5); x.lineTo(-4.5, 5); x.fill();
    x.restore();
  }
}
