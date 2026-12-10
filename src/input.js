import { save } from './save.js';
export const input = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, fire: false, aim: false, jump: false, reload: false, swap: false, pause: false, touch: matchMedia('(pointer: coarse)').matches };
const keys = new Set();
let enabled = false, mouseFire = false, keyFire = false, btnFire = false;

export function setInputEnabled(v) {
  enabled = v;
  if (!v) { releaseAll(); if (document.pointerLockElement) document.exitPointerLock(); }
}
function releaseAll() {
  keys.clear(); mouseFire = keyFire = btnFire = false; input.fire = input.aim = input.jump = false;
  input.move.x = input.move.y = input.look.x = input.look.y = 0;
  stickId = null; lookPointers.clear();
  document.querySelectorAll('.hud-btn.down').forEach(b => b.classList.remove('down'));
  const k = document.getElementById('knob'); if (k) k.style.transform = '';
}
let stickId = null, stickOrigin = null;
const lookPointers = new Map();

export function initInput() {
  const zone = document.getElementById('stick-zone'), base = document.getElementById('stick'), knob = document.getElementById('knob');
  const look = document.getElementById('look-zone');
  const capture = (el, id) => { try { el.setPointerCapture(id); } catch { /* pointer already gone */ } };

  zone.addEventListener('pointerdown', e => {
    if (stickId !== null) return;
    input.touch = e.pointerType !== 'mouse';
    stickId = e.pointerId; capture(zone, stickId);
    stickOrigin = { x: e.clientX, y: e.clientY };
    const r = zone.getBoundingClientRect();
    base.style.left = (e.clientX - r.left) + 'px'; base.style.top = (e.clientY - r.top) + 'px';
    base.classList.add('active');
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== stickId) return;
    const max = 55;
    let dx = e.clientX - stickOrigin.x, dy = e.clientY - stickOrigin.y;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    input.move.x = dx / max; input.move.y = -dy / max;
  });
  const endStick = e => {
    if (e.pointerId !== stickId) return;
    stickId = null; input.move.x = input.move.y = 0; knob.style.transform = '';
    base.classList.remove('active'); base.style.left = base.style.top = '';
  };
  zone.addEventListener('pointerup', endStick); zone.addEventListener('pointercancel', endStick);

  // camera drag: the open area, plus the fire button so you can aim while shooting
  const dragStart = (el, e) => { lookPointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); capture(el, e.pointerId); };
  const dragMove = e => {
    const p = lookPointers.get(e.pointerId);
    if (!p) return;
    input.look.x += e.clientX - p.x; input.look.y += e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
  };
  const dragEnd = e => lookPointers.delete(e.pointerId);
  look.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { // desktop: click to lock, hold to fire
      if (!enabled) return;
      input.touch = false;
      if (!document.pointerLockElement) { try { look.requestPointerLock()?.catch?.(() => {}); } catch { /* unsupported */ } }
      if (e.button === 0) mouseFire = true;
      if (e.button === 2) input.aim = true;
    }
    dragStart(look, e);
  });
  look.addEventListener('pointermove', e => { if (!document.pointerLockElement) dragMove(e); });
  look.addEventListener('pointerup', dragEnd); look.addEventListener('pointercancel', dragEnd);
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse') { if (e.button === 0) mouseFire = false; if (e.button === 2) input.aim = false; sync(); } });
  addEventListener('mousedown', sync);
  addEventListener('mousemove', e => { if (enabled && document.pointerLockElement) { input.look.x += e.movementX; input.look.y += e.movementY; } });
  addEventListener('contextmenu', e => e.preventDefault());
  look.addEventListener('pointerdown', sync);

  const button = (id, down, up, drag) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); input.touch = e.pointerType !== 'mouse'; el.classList.add('down'); down(); if (drag) dragStart(el, e); else capture(el, e.pointerId); });
    const end = e => { el.classList.remove('down'); up?.(); if (drag) dragEnd(e); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    if (drag) el.addEventListener('pointermove', dragMove);
  };
  button('btn-fire', () => { btnFire = true; sync(); }, () => { btnFire = false; sync(); }, true);
  button('btn-aim', () => { input.aim = !input.aim; });
  button('btn-jump', () => { input.jump = true; });
  button('btn-reload', () => { input.reload = true; });
  button('btn-swap', () => { input.swap = true; });
  button('btn-pause', () => { input.pause = true; });

  addEventListener('keydown', e => {
    if (!enabled || e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') input.jump = true;
    if (e.code === 'KeyR') input.reload = true;
    if (e.code === 'KeyQ') input.swap = true;
    if (e.code === 'Escape' || e.code === 'KeyP') input.pause = true;
    if (e.code === 'KeyF') { keyFire = true; sync(); }
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyF') { keyFire = false; sync(); } });
  addEventListener('blur', releaseAll);
}
function sync() { queueMicrotask(() => input.fire = enabled && (mouseFire || keyFire || btnFire)); }

export function moveVector() {
  let x = input.move.x, y = input.move.y;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  const d = Math.hypot(x, y);
  return d > 1 ? { x: x / d, y: y / d } : { x, y };
}
export function consumeLook() {
  const s = save.settings.sens * (input.touch ? .0055 : .0023);
  const out = { x: input.look.x * s, y: input.look.y * s * (save.settings.invertY ? -1 : 1) };
  input.look.x = input.look.y = 0;
  return out;
}
export function take(flag) { const v = input[flag]; input[flag] = false; return v; }
