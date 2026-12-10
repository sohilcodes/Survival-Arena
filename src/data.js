// All balance numbers live here — tune the game without touching logic.
export const WEAPONS = {
  pistol:  { name: 'Viper Pistol', type: 'Pistol', price: 0, damage: 26, rate: 4, mag: 12, reserve: Infinity, reload: 1.1, spread: .012, pellets: 1, auto: false, recoil: .012, range: 80, sound: 'pistol', fov: 52, len: .34 },
  smg:     { name: 'Hornet SMG', type: 'SMG', price: 400, damage: 15, rate: 13, mag: 36, reserve: 216, reload: 1.5, spread: .038, pellets: 1, auto: true, recoil: .008, range: 60, sound: 'smg', fov: 52, len: .52 },
  rifle:   { name: 'AR-X Falcon', type: 'Assault Rifle', price: 900, damage: 25, rate: 8.5, mag: 30, reserve: 180, reload: 1.9, spread: .022, pellets: 1, auto: true, recoil: .011, range: 110, sound: 'rifle', fov: 46, len: .78 },
  shotgun: { name: 'Breacher 12', type: 'Shotgun', price: 1300, damage: 17, rate: 1.25, mag: 7, reserve: 49, reload: 2.3, spread: .085, pellets: 9, auto: false, recoil: .05, range: 32, sound: 'shotgun', fov: 54, len: .74 },
  sniper:  { name: 'Longbow .50', type: 'Sniper Rifle', price: 2200, damage: 160, rate: .85, mag: 5, reserve: 35, reload: 2.8, spread: .05, pellets: 1, auto: false, recoil: .07, range: 200, sound: 'sniper', fov: 20, len: 1.08, scope: true, pierce: 3 },
};
export const ENEMIES = {
  soldier: { name: 'Soldier', hp: 70, speed: 3.1, radius: .45, scale: 1, color: 0x5a6350, accent: 0xff3b30, coins: 8, score: 100, attack: 'ranged', range: 20, damage: 7, cooldown: 1.7, burst: 1 },
  runner:  { name: 'Runner', hp: 42, speed: 6.4, radius: .38, scale: .9, color: 0x6e3a2c, accent: 0xffa028, coins: 10, score: 130, attack: 'melee', range: 1.7, damage: 11, cooldown: .9 },
  heavy:   { name: 'Heavy', hp: 260, speed: 2.1, radius: .7, scale: 1.35, color: 0x3d3f4a, accent: 0xff2d6b, coins: 22, score: 280, attack: 'melee', range: 2.6, damage: 26, cooldown: 1.8 },
  armored: { name: 'Armored', hp: 140, armor: 120, speed: 2.7, radius: .52, scale: 1.1, color: 0x2c4660, accent: 0x35c8ff, coins: 20, score: 250, attack: 'ranged', range: 18, damage: 6, cooldown: 2.2, burst: 3 },
  boss:    { name: 'WARLORD', hp: 1900, speed: 2.5, radius: 1.25, scale: 2.35, color: 0x2a1518, accent: 0xff1a1a, coins: 220, score: 2500, attack: 'boss', range: 30, damage: 11, cooldown: 2.4, burst: 5 },
};
export const MAPS = {
  outpost:  { name: 'Dust Outpost', sky: 0x9a6a55, skyTop: 0x1b2440, fog: .0115, ground: 0xc2ae98, sun: 0xffc28a, sunI: 2.6, hemi: 0x9db4ff, accent: 0xff7a2f, seed: 11, containers: [0x9c4a2c, 0x56704a, 0x8a7440] },
  dockyard: { name: 'Neon Dockyard', sky: 0x16314f, skyTop: 0x03060f, fog: .0135, ground: 0x8496b0, sun: 0x9cc4ff, sunI: 1.9, hemi: 0x4f7dff, accent: 0x22c8ff, seed: 23, containers: [0x2d5f8f, 0x8f2d3a, 0x3c6f6a] },
  reactor:  { name: 'Red Reactor', sky: 0x57151a, skyTop: 0x0c0306, fog: .015, ground: 0xa08684, sun: 0xff8a70, sunI: 2.1, hemi: 0xff6a6a, accent: 0xff2438, seed: 37, containers: [0x7a1f24, 0x4a4a52, 0x8a5a20] },
};
export const MISSIONS = [
  { id: 'm1', name: 'First Contact', map: 'outpost', waves: 5, reward: 150 },
  { id: 'm2', name: 'Hold the Line', map: 'outpost', waves: 8, reward: 250 },
  { id: 'm3', name: 'Night Landing', map: 'dockyard', waves: 8, reward: 350 },
  { id: 'm4', name: 'Container War', map: 'dockyard', waves: 10, reward: 500 },
  { id: 'm5', name: 'Meltdown', map: 'reactor', waves: 10, reward: 700 },
  { id: 'm6', name: 'The Last Warlord', map: 'reactor', waves: 15, reward: 1200 },
  { id: 'e1', name: 'Endless: Outpost', map: 'outpost', waves: Infinity, reward: 0, needs: 'm1' },
  { id: 'e2', name: 'Endless: Dockyard', map: 'dockyard', waves: Infinity, reward: 0, needs: 'm3' },
  { id: 'e3', name: 'Endless: Reactor', map: 'reactor', waves: Infinity, reward: 0, needs: 'm5' },
];
export const SKINS = {
  vanguard: { name: 'Vanguard', price: 0, suit: 0x3a4658, plate: 0x6d7c92, glow: 0x22c8ff, perk: 'Standard issue', hp: 0, speed: 0, coin: 0 },
  phantom:  { name: 'Phantom', price: 800, suit: 0x17171d, plate: 0x2f2f3a, glow: 0xb14bff, perk: '+10% move speed', hp: 0, speed: .1, coin: 0 },
  titan:    { name: 'Titan', price: 1500, suit: 0x4a3524, plate: 0xb0803c, glow: 0xffb020, perk: '+30 max health', hp: 30, speed: 0, coin: 0 },
  nova:     { name: 'Nova', price: 2500, suit: 0x8a1c28, plate: 0xd9dde4, glow: 0xff3048, perk: '+25% coins', hp: 0, speed: 0, coin: .25 },
};
export const WEAPON_UPGRADES = { damage: { name: 'Damage', step: .12 }, mag: { name: 'Magazine', step: .14 }, reload: { name: 'Reload speed', step: .08 } };
export const PERKS = {
  health: { name: 'Vitality', desc: '+15 max health', step: 15 },
  armor:  { name: 'Plating', desc: '+20 starting armor', step: 20 },
  speed:  { name: 'Servo Legs', desc: '+4% move speed', step: .04 },
};
export const MAX_LEVEL = 5;
export const upgradeCost = level => [150, 300, 550, 900, 1400][level];
export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Blood', desc: 'Eliminate 1 enemy', stat: 'kills', goal: 1, reward: 25 },
  { id: 'k100', name: 'Centurion', desc: 'Eliminate 100 enemies', stat: 'kills', goal: 100, reward: 200 },
  { id: 'k500', name: 'One-Man Army', desc: 'Eliminate 500 enemies', stat: 'kills', goal: 500, reward: 800 },
  { id: 'hs50', name: 'Marksman', desc: '50 headshot kills', stat: 'headshots', goal: 50, reward: 250 },
  { id: 'boss1', name: 'Giant Slayer', desc: 'Defeat a Warlord', stat: 'bosses', goal: 1, reward: 200 },
  { id: 'boss10', name: 'Warlord Hunter', desc: 'Defeat 10 Warlords', stat: 'bosses', goal: 10, reward: 900 },
  { id: 'w10', name: 'Survivor', desc: 'Reach wave 10', stat: 'bestWave', goal: 10, reward: 300 },
  { id: 'w20', name: 'Unbreakable', desc: 'Reach wave 20', stat: 'bestWave', goal: 20, reward: 1000 },
  { id: 'win3', name: 'Campaigner', desc: 'Win 3 missions', stat: 'wins', goal: 3, reward: 300 },
  { id: 'arsenal', name: 'Arsenal', desc: 'Own all 5 weapons', stat: 'weapons', goal: 5, reward: 500 },
];
export const DAILY = [100, 150, 200, 300, 400, 500, 1000];
