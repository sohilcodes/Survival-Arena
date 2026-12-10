// Core simulation: player, weapons, enemies, waves, pickups.
import * as THREE from 'three';
import { WEAPONS, ENEMIES, SKINS, PERKS, WEAPON_UPGRADES } from './data.js';
import { save, persist, checkAchievements } from './save.js';
import { World } from './world.js';
import { Humanoid } from './characters.js';
import { Effects } from './effects.js';
import { audio } from './audio.js';
import { input, moveVector, consumeLook, take } from './input.js';

const V = () => new THREE.Vector3();
const a = V(), b = V(), c = V(), dir = V(), eye = V(), muzzle = V();
const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function weaponStats(id) {
  const base = WEAPONS[id], lv = save.upgrades[id] || {};
  return {
    ...base, id,
    damage: base.damage * (1 + (lv.damage || 0) * WEAPON_UPGRADES.damage.step),
    mag: Math.round(base.mag * (1 + (lv.mag || 0) * WEAPON_UPGRADES.mag.step)),
    reload: base.reload * (1 - (lv.reload || 0) * WEAPON_UPGRADES.reload.step),
  };
}

// distance along ray to a sphere / upright capsule, or Infinity
function raySphere(o, d, p, r) {
  a.subVectors(p, o);
  const t = a.dot(d);
  if (t < 0) return Infinity;
  const d2 = a.lengthSq() - t * t;
  return d2 > r * r ? Infinity : t - Math.sqrt(r * r - d2);
}
function rayCapsule(o, d, x, z, y0, y1, r) {
  const ox = o.x - x, oz = o.z - z, A = d.x * d.x + d.z * d.z;
  if (A < 1e-6) return Infinity;
  const B = ox * d.x + oz * d.z, C = ox * ox + oz * oz - r * r, disc = B * B - A * C;
  if (disc < 0) return Infinity;
  const t = (-B - Math.sqrt(disc)) / A, y = o.y + d.y * t;
  return t > 0 && y >= y0 && y <= y1 ? t : Infinity;
}

export class Game {
  constructor(scene, camera, mission, events) {
    this.scene = scene; this.camera = camera; this.mission = mission; this.events = events;
    this.world = new World(scene, mission.map);
    this.fx = new Effects(scene);
    this.root = new THREE.Group(); scene.add(this.root);
    this.time = 0; this.over = false; this.shake = 0; this.flowTimer = 0;
    this.stats = { kills: 0, headshots: 0, coins: 0, score: 0, damage: 0 };
    this.enemies = []; this.queue = []; this.pickups = []; this.pools = {};
    this.initPlayer();
    this.initProjectiles();
    this.wave = 0; this.waveTimer = 3; this.spawnTimer = 0;
    this.events.banner(mission.name.toUpperCase(), 'Get ready');
  }

  // ---------------- player ----------------
  initPlayer() {
    const skin = this.skin = SKINS[save.skin];
    const maxHp = 100 + skin.hp + save.perks.health * PERKS.health.step;
    const model = new Humanoid({ suit: skin.suit, plate: skin.plate, glow: skin.glow, gun: .7 });
    this.root.add(model.root);
    this.p = {
      model, pos: V().set(0, 0, 13), vy: 0, grounded: true, yaw: Math.PI, pitch: -.08, facing: Math.PI,
      hp: maxHp, maxHp, armor: Math.min(100, 25 + save.perks.armor * PERKS.armor.step), maxArmor: 100 + (save.perks.armor * PERKS.armor.step),
      speed: 5.6 * (1 + skin.speed + save.perks.speed * PERKS.speed.step), cooldown: 0, reloading: 0, aimK: 0, shootT: 0, triggerHeld: false, hurtT: 9,
    };
    const owned = [...save.owned];
    this.loadout = owned.map(id => this.newGun(id));
    this.slot = Math.max(0, owned.indexOf(save.weapon));
    this.equip(this.slot);
  }
  newGun(id, temporary = false) {
    const s = weaponStats(id);
    return { ...s, ammo: s.mag, spare: s.reserve, temporary };
  }
  get gun() { return this.loadout[this.slot]; }
  equip(i) {
    this.slot = i % this.loadout.length;
    this.p.reloading = 0; this.p.cooldown = .25;
    this.p.model.setGun(this.gun.len);
    this.events.weapon(this.gun);
  }
  startReload() {
    const g = this.gun, p = this.p;
    if (p.reloading > 0 || g.ammo >= g.mag || g.spare <= 0) return;
    p.reloading = g.reload; audio.play('reload', .8, 1.5 / Math.max(g.reload, 1));
  }

  updatePlayer(dt) {
    const p = this.p, g = this.gun;
    const look = consumeLook();
    const zoom = p.aimK && g.scope ? .3 : p.aimK ? .7 : 1;
    p.yaw -= look.x * zoom; p.pitch = clamp(p.pitch - look.y * zoom, -.9, .75);
    p.aimK = input.aim ? Math.min(1, p.aimK + dt * 7) : Math.max(0, p.aimK - dt * 7);

    const m = moveVector(), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const speed = p.speed * (input.aim ? .55 : 1);
    const vx = (sy * m.y - cy * m.x) * speed, vz = (cy * m.y + sy * m.x) * speed;
    p.pos.x += vx * dt; p.pos.z += vz * dt;
    this.world.resolve(p.pos, .42, p.pos.y);
    for (const e of this.enemies) {
      if (e.dead || p.pos.y > 1.2) continue;
      const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz), min = .42 + e.def.radius;
      if (d < min && d > 1e-4) { p.pos.x += dx / d * (min - d); p.pos.z += dz / d * (min - d); }
    }
    if (take('jump') && p.grounded) { p.vy = 7.2; p.grounded = false; audio.play('jump', .7); }
    p.vy -= 19 * dt; p.pos.y += p.vy * dt;
    const floor = this.world.floorAt(p.pos.x, p.pos.z, p.pos.y - Math.min(0, p.vy * dt), .2);
    if (p.pos.y <= floor) { p.pos.y = floor; p.vy = 0; p.grounded = true; } else p.grounded = p.pos.y - floor < .05;

    if (take('swap') && this.loadout.length > 1) this.equip(this.slot + 1);
    if (take('reload')) this.startReload();
    if (p.reloading > 0) {
      p.reloading -= dt;
      if (p.reloading <= 0) {
        const n = Math.min(g.mag - g.ammo, g.spare);
        g.ammo += n; g.spare -= n; p.reloading = 0;
      }
    }

    this.updateCamera(dt);

    let firing = input.fire;
    const auto = save.settings.autoFire && input.touch && this.targetInSight();
    if (auto) firing = true;
    p.cooldown -= dt;
    if (firing && p.cooldown <= 0 && p.reloading <= 0 && (g.auto || auto || !p.triggerHeld)) this.shoot();
    p.triggerHeld = input.fire;
    p.shootT -= dt; p.hurtT += dt;

    const face = firing || input.aim || p.shootT > 0 ? p.yaw : (vx || vz ? Math.atan2(vx, vz) : p.facing);
    p.facing += angleTo(p.facing, face) * Math.min(1, dt * 16);
    const mdl = p.model;
    mdl.root.position.copy(p.pos); mdl.root.rotation.y = p.facing;
    mdl.air = !p.grounded;
    mdl.update(dt, Math.hypot(vx, vz));
    mdl.root.visible = !(g.scope && p.aimK > .8);
    this.world.sun.position.set(p.pos.x + 18, 34, p.pos.z + 12);
    this.world.sun.target.position.copy(p.pos);
  }

  updateCamera(dt) {
    const p = this.p, g = this.gun, cam = this.camera, k = p.aimK;
    dir.set(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch));
    const right = a.set(-Math.cos(p.yaw), 0, Math.sin(p.yaw));
    eye.set(p.pos.x, p.pos.y + 1.68, p.pos.z).addScaledVector(right, .75 - k * .2);
    let dist = 3.9 - k * 1.9;
    if (g.scope && k > .8) { dist = 0; }
    // pull the camera in when geometry is behind the player
    if (dist > 0) {
      b.copy(dir).negate();
      dist = Math.max(.5, Math.min(dist, this.world.raycast(eye, b, dist + .3) - .3));
    }
    cam.position.copy(eye).addScaledVector(dir, -dist);
    cam.position.y = Math.max(.25, cam.position.y);
    c.copy(cam.position).add(dir);
    cam.lookAt(c);
    this.shake = Math.max(0, this.shake - dt * 3);
    if (this.shake > 0) {
      const s = this.shake * this.shake * .12;
      cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s;
    }
    const fov = THREE.MathUtils.lerp(68, g.fov, k);
    if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  /** nearest enemy within a cone around the crosshair and not behind cover */
  aimTarget(cone) {
    this.camera.getWorldDirection(b);
    let best = null, bestAng = cone;
    for (const e of this.enemies) {
      if (e.dead) continue;
      c.set(e.pos.x, e.pos.y + 1.15 * e.def.scale, e.pos.z).sub(this.camera.position);
      const d = c.length(), ang = c.normalize().angleTo(b) - Math.atan(e.def.radius * .6 / d);
      if (ang < bestAng && d < this.gun.range && this.world.raycast(this.camera.position, c, d) >= d - .1) { best = e; bestAng = ang; }
    }
    return best;
  }
  targetInSight() { return !!this.aimTarget(.015); }

  shoot() {
    const p = this.p, g = this.gun;
    if (g.ammo <= 0) {
      if (g.spare > 0) this.startReload();
      else { const i = this.loadout.findIndex(w => w.ammo + w.spare > 0); if (i >= 0) this.equip(i); }
      audio.play('empty'); p.cooldown = .3; return;
    }
    g.ammo--; p.cooldown = 1 / g.rate; p.shootT = .5;
    audio.play(g.sound, .75);
    p.model.kick = 1;
    p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.facing = p.yaw;
    p.model.root.updateMatrixWorld(true);
    p.model.gun.userData.muzzle.getWorldPosition(muzzle);
    this.fx.flash(muzzle, g.id === 'shotgun' || g.id === 'sniper' ? 1.1 : .65);
    this.fx.light(muzzle, 22);

    const cam = this.camera, base = V();
    cam.getWorldDirection(base);
    const assist = save.settings.aimAssist && input.touch ? this.aimTarget(.055) : null;
    if (assist) base.set(assist.pos.x, assist.pos.y + 1.2 * assist.def.scale, assist.pos.z).sub(cam.position).normalize();
    const spread = g.scope ? (p.aimK > .8 ? 0 : g.spread) : g.spread * (1 - p.aimK * .55);
    // start the ray level with the player so nothing behind them gets hit
    const skip = Math.max(0, c.copy(p.pos).sub(cam.position).dot(base));
    const origin = V().copy(cam.position).addScaledVector(base, skip);
    const shot = V();
    for (let n = 0; n < g.pellets; n++) {
      shot.copy(base);
      shot.x += (Math.random() - .5) * spread * 2; shot.y += (Math.random() - .5) * spread * 2; shot.z += (Math.random() - .5) * spread * 2;
      shot.normalize();
      const wall = this.world.raycast(origin, shot, g.range);
      const hits = [];
      for (const e of this.enemies) {
        if (e.dead) continue;
        const s = e.def.scale;
        const head = raySphere(origin, shot, c.set(e.pos.x, e.pos.y + 1.73 * s, e.pos.z), .21 * s);
        const body = rayCapsule(origin, shot, e.pos.x, e.pos.z, e.pos.y, e.pos.y + 1.62 * s, e.def.radius * .92);
        const t = Math.min(head, body);
        if (t < wall) hits.push({ e, t, head: head <= body + .15 });
      }
      hits.sort((x, y) => x.t - y.t);
      const struck = hits.slice(0, g.pierce || 1);
      let end = wall;
      for (const h of struck) {
        const point = V().copy(origin).addScaledVector(shot, h.t);
        this.damageEnemy(h.e, g.damage * (h.head ? 1.9 : 1), h.head, point);
        if (!g.pierce) end = h.t;
      }
      const to = V().copy(origin).addScaledVector(shot, end);
      this.fx.tracer(muzzle, to);
      if (!struck.length && wall < g.range) this.fx.impact(to);
    }
    p.pitch = Math.min(.75, p.pitch + g.recoil * (p.aimK ? .5 : .8));
    this.shake = Math.max(this.shake, g.recoil * 8);
    if (g.ammo === 0) this.startReload();
  }

  hurtPlayer(amount, from) {
    const p = this.p;
    if (this.over) return;
    const absorbed = Math.min(p.armor, amount * .6);
    p.armor -= absorbed; p.hp -= amount - absorbed; p.hurtT = 0;
    this.stats.damage += amount;
    this.shake = Math.max(this.shake, .8);
    audio.play('hurt', .8);
    this.events.damaged(from ? angleTo(p.yaw, Math.atan2(from.x - p.pos.x, from.z - p.pos.z)) : null);
    if (p.hp <= 0) { p.hp = 0; this.finish(false); }
  }

  // ---------------- enemies ----------------
  spawnEnemy(type, at) {
    const def = ENEMIES[type], pool = this.pools[type] ||= [];
    let e = pool.pop();
    if (!e) {
      const model = new Humanoid({
        suit: def.color, plate: new THREE.Color(def.color).offsetHSL(0, 0, .12).getHex(), glow: def.accent,
        heavy: type === 'heavy' || type === 'boss' || type === 'armored', scale: def.scale,
        gun: def.attack === 'melee' ? 0 : type === 'boss' ? .95 : .66, claws: def.attack === 'melee',
      });
      e = { type, def, model, pos: V(), vel: V() };
    }
    const w = this.wave - 1, hpK = 1 + w * .11;
    Object.assign(e, { dead: false, dying: 0, hp: def.hp * hpK, maxHp: def.hp * hpK, armor: (def.armor || 0) * hpK, speed: def.speed * Math.min(1.35, 1 + w * .02),
      dmg: def.damage * (1 + w * .06), cool: 1 + Math.random(), burst: 0, burstT: 0, strafe: Math.random() < .5 ? -1 : 1, think: 0, see: false, charge: 0, volley: 6, summon: 12, windup: 0 });
    e.pos.copy(at);
    e.model.root.position.copy(at); e.model.body.rotation.x = 0; e.model.body.position.y = 0;
    this.root.add(e.model.root);
    this.enemies.push(e);
    this.fx.sparks.emit(c.copy(at).setY(1), def.accent, 24, 3, .6, -2);
    if (type === 'boss') { this.boss = e; audio.play('roar'); this.events.banner('WARLORD INBOUND', 'Boss wave'); this.shake = 1.2; }
    return e;
  }
  spawnPoint() {
    const far = this.world.spawns.filter(s => s.distanceTo(this.p.pos) > 18);
    const s = far[Math.random() * far.length | 0] || this.world.spawns[0];
    const at = V().copy(s).add(c.set((Math.random() - .5) * 3, 0, (Math.random() - .5) * 3));
    this.world.resolve(at, 1);
    return at;
  }
  startWave() {
    this.wave++;
    const w = this.wave, list = [];
    const isBoss = w % 5 === 0 || w === this.mission.waves;
    const count = Math.min(40, 4 + Math.round(w * 2.1));
    const mix = [['soldier', 10], ['runner', w >= 2 ? 5 : 0], ['heavy', w >= 3 ? 1.5 + w * .15 : 0], ['armored', w >= 4 ? 1.5 + w * .25 : 0]];
    const total = mix.reduce((s, m) => s + m[1], 0);
    for (let i = 0; i < (isBoss ? Math.ceil(count * .5) : count); i++) {
      let r = Math.random() * total;
      list.push((mix.find(m => (r -= m[1]) < 0) || mix[0])[0]);
    }
    if (isBoss) list.splice(Math.min(2, list.length), 0, 'boss');
    this.queue = list; this.spawnTimer = 0;
    audio.play('wave');
    this.events.banner(`WAVE ${w}${Number.isFinite(this.mission.waves) ? ' / ' + this.mission.waves : ''}`, isBoss ? 'Warlord detected' : `${list.length} hostiles`);
    save.stats.bestWave = Math.max(save.stats.bestWave, w);
    this.unlock();
  }
  updateWaves(dt) {
    const alive = this.enemies.filter(e => !e.dead).length;
    if (this.waveTimer > 0) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.startWave();
      return;
    }
    if (this.queue.length) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && alive < Math.min(16, 6 + this.wave)) {
        this.spawnEnemy(this.queue.shift(), this.spawnPoint());
        this.spawnTimer = Math.max(.35, 1.3 - this.wave * .07);
      }
    } else if (!alive) {
      if (this.wave >= this.mission.waves) return this.finish(true);
      this.waveTimer = 5;
      this.p.hp = Math.min(this.p.maxHp, this.p.hp + 25);
      for (const g of this.loadout) g.spare = Math.min(g.reserve, g.spare + g.mag * 2);
      const bonus = 20 + this.wave * 5;
      this.addCoins(bonus);
      this.events.banner('WAVE CLEARED', `+${bonus} coins`);
    }
  }
  addCoins(n) {
    n = Math.round(n * (1 + this.skin.coin));
    this.stats.coins += n; save.coins += n;
  }
  unlock() {
    for (const ach of checkAchievements()) this.events.toast(`★ ${ach.name} +${ach.reward}`);
    persist();
  }

  damageEnemy(e, amount, head, point) {
    if (e.dead) return;
    if (e.armor > 0) {
      const soak = Math.min(e.armor, amount * .7);
      e.armor -= soak; amount -= soak;
      this.fx.sparks.emit(point, 0x7fd8ff, 6, 4, .25);
      if (e.armor <= 0) { e.model.mats.plate.color.offsetHSL(0, -.5, -.12); this.fx.sparks.emit(point, 0x7fd8ff, 30, 6, .6); }
    } else this.fx.blood(point, e.def.accent);
    e.hp -= amount;
    e.flash = .09;
    this.events.hit(head, e.hp <= 0, amount);
    audio.play(head ? 'headshot' : 'hit', .5);
    if (e.hp <= 0) this.killEnemy(e, head);
  }
  killEnemy(e, head) {
    e.dead = true; e.dying = .75; e.hp = 0;
    const d = e.def;
    this.stats.kills++; save.stats.kills++;
    if (head) { this.stats.headshots++; save.stats.headshots++; }
    this.stats.score += Math.round(d.score * (head ? 1.5 : 1) * (1 + this.wave * .05));
    this.addCoins(d.coins);
    this.fx.death(c.set(e.pos.x, 1.1 * d.scale, e.pos.z), d.accent);
    audio.play('die', .6);
    if (e.type === 'boss') {
      save.stats.bosses++; this.boss = null; this.shake = 1.6;
      this.fx.explosion(c.set(e.pos.x, 1.5, e.pos.z), 7); audio.play('explosion');
      for (const t of ['health', 'armor', 'ammo', 'weapon']) this.drop(t, e.pos);
    } else {
      const r = Math.random();
      if (r < .08) this.drop('health', e.pos); else if (r < .17) this.drop('ammo', e.pos);
      else if (r < .22) this.drop('armor', e.pos); else if (r < .245) this.drop('weapon', e.pos);
    }
    this.unlock();
  }

  enemyShot(e, spread, speed = 26, rocket = false) {
    const pr = this.shots.find(s => !s.mesh.visible);
    if (!pr) return;
    const s = e.def.scale, y = Math.atan2(this.p.pos.x - e.pos.x, this.p.pos.z - e.pos.z);
    pr.mesh.position.set(e.pos.x + Math.sin(y) * .7 * s - Math.cos(y) * .17 * s, 1.3 * s, e.pos.z + Math.cos(y) * .7 * s + Math.sin(y) * .17 * s);
    c.set(this.p.pos.x, this.p.pos.y + 1.1, this.p.pos.z).sub(pr.mesh.position).normalize();
    c.x += (Math.random() - .5) * spread; c.y += (Math.random() - .5) * spread * .5; c.z += (Math.random() - .5) * spread;
    pr.vel.copy(c.normalize()).multiplyScalar(speed);
    pr.rocket = rocket; pr.damage = e.dmg * (rocket ? 2 : 1); pr.life = 3; pr.from.copy(e.pos);
    pr.mesh.visible = true; pr.mesh.scale.setScalar(rocket ? 2.6 : 1); pr.mesh.lookAt(a.copy(pr.mesh.position).add(pr.vel));
    this.fx.flash(pr.mesh.position, .6 * s);
    audio.play('enemy_shot', clamp(1 - e.pos.distanceTo(this.p.pos) / 40, .15, .6));
    e.model.kick = 1;
  }
  initProjectiles() {
    const geo = new THREE.CapsuleGeometry(.055, .5, 3, 8); geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4a30 });
    this.shots = Array.from({ length: 80 }, () => {
      const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; this.root.add(mesh);
      return { mesh, vel: V(), from: V(), life: 0 };
    });
  }
  updateProjectiles(dt) {
    const p = this.p;
    for (const s of this.shots) {
      if (!s.mesh.visible) continue;
      const pos = s.mesh.position, step = s.vel.length() * dt;
      b.copy(s.vel).normalize();
      const wall = this.world.raycast(pos, b, step);
      const toPlayer = rayCapsule(pos, b, p.pos.x, p.pos.z, p.pos.y, p.pos.y + 1.8, .45);
      s.life -= dt;
      const hit = toPlayer <= Math.min(step, wall);
      if (hit || wall < step || s.life <= 0) {
        pos.addScaledVector(b, hit ? toPlayer : wall);
        s.mesh.visible = false;
        if (s.rocket) this.blast(pos, 3.6, s.damage);
        else if (hit) this.hurtPlayer(s.damage, s.from);
        else this.fx.impact(pos);
        continue;
      }
      pos.addScaledVector(s.vel, dt);
      if (s.rocket && Math.random() < .6) this.fx.dust.emit(pos, 0x55403a, 1, .4, .5, -.5);
    }
  }
  blast(pos, radius, damage) {
    this.fx.explosion(pos, radius); audio.play('explosion', .8);
    this.shake = Math.max(this.shake, 1);
    const d = Math.hypot(pos.x - this.p.pos.x, pos.z - this.p.pos.z);
    if (d < radius) this.hurtPlayer(damage * (1 - d / radius * .6), pos);
  }

  updateEnemies(dt) {
    const p = this.p, world = this.world;
    this.flowTimer -= dt;
    if (this.flowTimer <= 0) { world.updateFlow(p.pos); this.flowTimer = .35; }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i], d = e.def, m = e.model;
      if (e.dead) {
        e.dying -= dt;
        m.body.rotation.x = -Math.min(1, (.75 - e.dying) * 2.5) * Math.PI / 2;
        if (e.dying < .25) m.body.position.y -= dt * 2;
        if (e.dying <= 0) {
          this.root.remove(m.root);
          if (d.armor) m.mats.plate.color.set(d.color).offsetHSL(0, 0, .12);
          this.pools[e.type].push(e); this.enemies.splice(i, 1);
        }
        continue;
      }
      const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz) || .001;
      e.think -= dt;
      if (e.think <= 0) {
        e.think = .25 + Math.random() * .2;
        eye.set(e.pos.x, 1.45 * d.scale, e.pos.z);
        b.set(dx, p.pos.y + 1.2 - eye.y, dz); const len = b.length(); b.divideScalar(len);
        e.see = world.raycast(eye, b, len) >= len - .2;
        if (Math.random() < .15) e.strafe *= -1;
      }
      const toward = a.set(dx / dist, 0, dz / dist);
      const move = dir.set(0, 0, 0);
      const ranged = d.attack === 'ranged' || d.attack === 'boss';
      let speed = e.speed;
      if (e.charge > 0) { e.charge -= dt; move.copy(toward); speed *= 3; }
      else if (e.see && ranged && dist < d.range) {
        if (dist < 7 && d.attack !== 'boss') move.copy(toward).negate();
        else move.crossVectors(UP, toward).multiplyScalar(e.strafe * .55).addScaledVector(toward, dist > d.range * .6 ? .6 : 0);
      } else if (e.see && dist < 4) move.copy(toward);
      else if (!world.flowDir(e.pos, move)) move.copy(toward);
      if (d.attack === 'melee' && dist < d.range * .8) speed = 0;

      // keep the pack from stacking on one spot
      for (const o of this.enemies) {
        if (o === e || o.dead) continue;
        const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, od = Math.hypot(ox, oz), min = d.radius + o.def.radius;
        if (od < min && od > 1e-3) { e.pos.x += ox / od * (min - od) * .4; e.pos.z += oz / od * (min - od) * .4; }
      }
      e.pos.addScaledVector(move, speed * dt);
      world.resolve(e.pos, Math.min(d.radius, .9));
      m.root.position.copy(e.pos);
      const face = e.see || dist < 6 ? Math.atan2(dx, dz) : Math.atan2(move.x, move.z);
      m.root.rotation.y += angleTo(m.root.rotation.y, face) * Math.min(1, dt * 9);
      m.update(dt, move.lengthSq() ? speed : 0);
      if (e.flash > 0) e.flash -= dt;
      m.mats.suit.emissive.setHex(e.flash > 0 ? 0x888888 : 0);

      e.cool -= dt;
      if (d.attack === 'melee') {
        if (e.windup > 0) {
          e.windup -= dt;
          if (e.windup <= 0 && dist < d.range + .4 && p.pos.y < 1.6) {
            this.hurtPlayer(e.dmg, e.pos);
            if (e.type === 'heavy') { this.fx.explosion(c.copy(e.pos).addScaledVector(toward, 1.2).setY(.1), 2); this.shake = 1.1; }
          }
        } else if (e.cool <= 0 && dist < d.range) { e.cool = d.cooldown; e.windup = .32; m.attack = 1; }
      } else if (ranged) {
        if (e.burst > 0) {
          e.burstT -= dt;
          if (e.burstT <= 0) { this.enemyShot(e, d.attack === 'boss' ? .13 : .06); e.burst--; e.burstT = .13; }
        } else if (e.cool <= 0 && e.see && dist < d.range) { e.cool = d.cooldown * (.8 + Math.random() * .5); e.burst = d.burst; e.burstT = .15; }
      }
      if (d.attack === 'boss') {
        e.volley -= dt; e.summon -= dt;
        const rage = e.hp < e.maxHp * .5;
        if (e.volley <= 0 && e.see) {
          e.volley = rage ? 4.5 : 7;
          for (let k = 0; k < (rage ? 5 : 3); k++) this.enemyShot(e, .22, 15, true);
          if (dist > 9 && Math.random() < .5) { e.charge = .9; audio.play('roar', .7); }
        }
        if (e.summon <= 0) { e.summon = rage ? 11 : 16; for (let k = 0; k < 3; k++) this.spawnEnemy('runner', this.spawnPoint()); }
        if (dist < 3 && e.cool <= 1) { e.cool = 2.6; m.attack = 1; this.blast(c.copy(e.pos).setY(.3), 4, e.dmg * 2.4); }
      }
    }
  }

  // ---------------- pickups ----------------
  drop(type, at) {
    const color = { health: 0x39ff88, armor: 0x35c8ff, ammo: 0xffc23a, weapon: 0xff3d6e }[type];
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x151a22, emissive: color, emissiveIntensity: 1.4 });
    const shape = type === 'health' ? [new THREE.BoxGeometry(.5, .17, .17), new THREE.BoxGeometry(.17, .5, .17)]
      : type === 'armor' ? [new THREE.OctahedronGeometry(.32)]
      : type === 'ammo' ? [new THREE.BoxGeometry(.4, .28, .26)]
      : [new THREE.BoxGeometry(.7, .15, .15), new THREE.BoxGeometry(.14, .3, .14).translate(-.12, -.18, 0)];
    shape.forEach(s => g.add(new THREE.Mesh(s, mat)));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.48, .025, 6, 28).rotateX(Math.PI / 2), mat); ring.position.y = -.5; g.add(ring);
    g.position.set(at.x + (Math.random() - .5) * 2, .7, at.z + (Math.random() - .5) * 2);
    this.world.resolve(g.position, .5);
    this.root.add(g);
    this.pickups.push({ type, mesh: g, mat, life: 25 });
  }
  updatePickups(dt) {
    const p = this.p;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      k.life -= dt; k.mesh.rotation.y += dt * 2;
      k.mesh.position.y = .7 + Math.sin(this.time * 3 + i) * .1;
      let got = false;
      if (Math.hypot(k.mesh.position.x - p.pos.x, k.mesh.position.z - p.pos.z) < 1.2) got = this.collect(k.type);
      if (got || k.life <= 0) {
        this.root.remove(k.mesh); k.mat.dispose(); k.mesh.children.forEach(m => m.geometry.dispose());
        this.pickups.splice(i, 1);
      }
    }
  }
  collect(type) {
    const p = this.p;
    if (type === 'health') { if (p.hp >= p.maxHp) return false; p.hp = Math.min(p.maxHp, p.hp + 35); this.events.toast('+35 Health'); }
    else if (type === 'armor') { if (p.armor >= p.maxArmor) return false; p.armor = Math.min(p.maxArmor, p.armor + 40); this.events.toast('+40 Armor'); }
    else if (type === 'ammo') { for (const g of this.loadout) g.spare = Math.min(g.reserve, g.spare + g.mag * 3); this.events.toast('Ammo resupplied'); }
    else {
      const missing = Object.keys(WEAPONS).filter(id => !this.loadout.some(g => g.id === id));
      if (missing.length) {
        this.loadout.push(this.newGun(missing[Math.random() * missing.length | 0], true));
        this.equip(this.loadout.length - 1);
        this.events.toast(`Collected ${this.gun.name} (this mission)`);
      } else { for (const g of this.loadout) { g.spare = g.reserve; g.ammo = g.mag; } this.events.toast('Max ammo'); }
    }
    audio.play('pickup', .7);
    return true;
  }

  finish(won) {
    if (this.over) return;
    this.over = true;
    if (won) {
      save.stats.wins++;
      if (!save.completed.includes(this.mission.id)) { save.completed.push(this.mission.id); this.addCoins(this.mission.reward); }
      this.stats.score += 1000 + Math.round(this.p.hp * 10);
    }
    const record = this.stats.score > save.highScore;
    if (record) save.highScore = this.stats.score;
    this.unlock();
    audio.play(won ? 'victory' : 'defeat');
    this.events.finish(won, { ...this.stats, wave: this.wave, record, time: this.time });
  }

  update(dt) {
    if (this.over) { this.fx.update(dt, this.p.pos); return; }
    this.time += dt;
    this.updatePlayer(dt);
    this.updateWaves(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.fx.update(dt, this.p.pos);
  }

  dispose() {
    this.world.dispose(this.scene);
    this.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
    this.fx.tracers.items[0].geometry.dispose(); this.fx.rings.items[0].geometry.dispose();
    this.scene.remove(this.root);
    [...this.enemies, ...Object.values(this.pools).flat()].forEach(e => e.model.dispose());
    this.p.model.dispose();
    for (const o of [this.fx.sparks.points, this.fx.dust.points, this.fx.embers.points]) { this.scene.remove(o); o.geometry.dispose(); o.material.map.dispose(); o.material.dispose(); }
    for (const pool of [this.fx.flashes, this.fx.tracers, this.fx.rings, this.fx.lights]) pool.items.forEach(o => { this.scene.remove(o); o.material?.dispose(); });
  }
}
