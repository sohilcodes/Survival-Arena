import { ACHIEVEMENTS, DAILY } from './data.js';
const KEY = 'survival-arena-save-v1';
const defaults = () => ({
  coins: 0, owned: ['pistol'], weapon: 'pistol', skins: ['vanguard'], skin: 'vanguard',
  upgrades: {}, perks: { health: 0, armor: 0, speed: 0 }, completed: [], highScore: 0,
  stats: { kills: 0, headshots: 0, bosses: 0, bestWave: 0, wins: 0 }, achievements: [],
  daily: { last: '', streak: 0 },
  settings: { master: .8, music: .6, sfx: .9, muted: false, quality: 'medium', sens: 1, aimAssist: true, autoFire: false, invertY: false, fps: false },
});
function load() {
  const base = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw) {
      for (const k of Object.keys(base)) if (raw[k] !== undefined) {
        const merge = ['perks', 'stats', 'daily', 'settings'].includes(k);
        base[k] = merge ? { ...base[k], ...raw[k] } : raw[k];
      }
    }
  } catch { /* corrupt or blocked storage: start fresh */ }
  return base;
}
export const save = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } }
export function resetSave() { Object.assign(save, defaults()); persist(); }

export function checkAchievements() {
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements.includes(a.id) || statValue(a.stat) < a.goal) continue;
    save.achievements.push(a.id); save.coins += a.reward; got.push(a);
  }
  if (got.length) persist();
  return got;
}
export const statValue = s => s === 'weapons' ? save.owned.length : save.stats[s];

const dayKey = (offset = 0) => { const d = new Date(Date.now() + offset * 864e5); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function dailyState() {
  const claimed = save.daily.last === dayKey();
  const streak = claimed || save.daily.last === dayKey(-1) ? save.daily.streak : 0;
  const day = claimed ? (streak - 1) % DAILY.length : streak % DAILY.length;
  return { claimed, day, reward: DAILY[day], streak };
}
export function claimDaily() {
  const s = dailyState();
  if (s.claimed) return 0;
  save.daily = { last: dayKey(), streak: s.streak + 1 };
  save.coins += s.reward; persist();
  return s.reward;
}
