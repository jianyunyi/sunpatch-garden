// Browser startup, input routing, feedback effects, and the animation loop.
import { CROPS } from './crops.js';
import { createState } from './state.js';
import { plant, water, refill, harvest, buy, sell, advanceDay, continueDay, finishSeason } from './garden.js';
import { applyScene } from './scenes.js';
import { GardenAudio } from './audio.js';
import { WIDTH, HEIGHT, COLORS, drawWorld, drawParticles, drawBedTooltip, drawCursor, bedRect, hitBed, hitPump } from './render.js';
import { drawUI, drawOverlay, hitUI } from './ui.js';

const canvas = document.getElementById('garden');
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Sunpatch Garden needs Canvas 2D.');
const status = document.getElementById('status');
const parameters = new URLSearchParams(window.location.search);
const rawSeed = parameters.get('seed');
const seed = rawSeed !== null && rawSeed.trim() !== '' && Number.isFinite(Number(rawSeed)) ? Number(rawSeed) >>> 0 : 7;
const audio = new GardenAudio();
let state = applyScene(createState(seed), parameters.get('shot'));
let view = { scale: 1, x: 0, y: 0, w: WIDTH, h: HEIGHT, dpr: 1 };
let hoverBed = -1;
let hoverSince = 0;
let dragging = false;
let lastDragBed = -1;
let previousFrame = 0;
state.soundMuted = false;
state.messageUntil = performance.now() + 7000;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(w / WIDTH, h / HEIGHT);
  view = { scale, x: (w - WIDTH * scale) / 2, y: (h - HEIGHT * scale) / 2, w, h, dpr };
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
}

function point(event) {
  const box = canvas.getBoundingClientRect();
  return { x: (event.clientX - box.left - view.x) / view.scale, y: (event.clientY - box.top - view.y) / view.scale, inside: true };
}

function burst(type, x, y, index = -1) {
  const born = performance.now();
  state.effects.push({ type, index, born, life: 450 });
  const count = type === 'splash' ? 22 : 14;
  for (let i = 0; i < count; i++) {
    // Local effects never consume the weather RNG.
    const a = i / count * Math.PI * 2;
    const reach = type === 'splash' ? 35 + (i * 23 % 58) : 25 + (i * 17 % 43);
    state.particles.push({ type, x, y, born, life: type === 'splash' ? 1300 + i * 45 : 950 + i * 35, vx: Math.cos(a) * reach, vy: -20 + Math.sin(a) * reach, size: type === 'splash' ? 6 + i % 4 : 5 + i % 4, color: type === 'splash' ? ['#78aeb8', '#d5e8dd', '#5795a1'][i % 3] : ['#d4a735', '#e9d9ac', '#8aa64f'][i % 3] });
  }
}

function feedback(result, x = 704, y = 680, index = -1) {
  if (!result) return;
  state.message = result.message;
  state.messageUntil = performance.now() + (result.ok ? 3500 : 4800);
  status.textContent = result.message;
  if (result.ok) {
    if (result.sound) audio.play(result.sound);
    if (result.effect) burst(result.effect, x, y, index);
  }
}

function selectTool(index) {
  state.selectedTool = index;
  const crop = CROPS[index - 1];
  state.message = index === 0 ? 'Watering can ready. Click a bed for a full drink.' : index === 6 ? 'Harvest hands ready. Pick crops with a golden check.' : `${crop.name} seeds. Click an empty bed to plant.`;
  state.messageUntil = performance.now() + 2800;
  status.textContent = state.message;
}

function restart() {
  const muted = state.soundMuted;
  state = createState(seed);
  state.soundMuted = muted;
  state.messageUntil = performance.now() + 7000;
  hoverBed = -1;
  dragging = false;
  status.textContent = 'A fresh Sunpatch Season. Day 1 of 28.';
}

function route(action, altKey = false) {
  if (!action) return false;
  if (action.type === 'tool') {
    if (altKey && action.index > 0 && action.index < 6) feedback(buy(state, CROPS[action.index - 1].id), state.pointer.x, state.pointer.y);
    else selectTool(action.index);
  } else if (action.type === 'buy') feedback(buy(state, action.cropId), state.pointer.x, state.pointer.y);
  else if (action.type === 'sell') feedback(sell(state), 1280, 510);
  else if (action.type === 'end') feedback(state.phase === 'final-harvest' ? finishSeason(state) : advanceDay(state));
  else if (action.type === 'continue') feedback(continueDay(state));
  else if (action.type === 'restart') { restart(); audio.play('plant'); }
  else if (action.type === 'sound') {
    state.soundMuted = !state.soundMuted;
    audio.enabled = !state.soundMuted;
    if (audio.enabled) { audio.unlock(); audio.play('plant'); }
  }
  return true;
}

function tend(index) {
  if (index < 0) return;
  let result;
  if (state.selectedTool === 0) result = water(state, index);
  else if (state.selectedTool === 6) result = harvest(state, index);
  else result = plant(state, index, CROPS[state.selectedTool - 1].id);
  const b = bedRect(index);
  feedback(result, b.x + b.w / 2, b.y + 32, index);
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  audio.unlock();
  state.pointer = point(event);
  const action = hitUI(state.pointer.x, state.pointer.y, state);
  if (route(action, event.altKey)) return;
  if (hitPump(state.pointer.x, state.pointer.y)) { feedback(refill(state), 1040, 667); return; }
  const index = hitBed(state.pointer.x, state.pointer.y);
  tend(index);
  if (index >= 0 && state.selectedTool === 0) {
    dragging = true; lastDragBed = index;
    canvas.setPointerCapture(event.pointerId);
  }
});

canvas.addEventListener('pointermove', (event) => {
  state.pointer = point(event);
  const index = hitBed(state.pointer.x, state.pointer.y);
  if (index !== hoverBed) { hoverBed = index; hoverSince = performance.now(); }
  if (dragging && !state.overlay && index >= 0 && index !== lastDragBed) { lastDragBed = index; tend(index); }
});
function release() { dragging = false; lastDragBed = -1; }
window.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
canvas.addEventListener('pointerleave', () => { state.pointer.inside = false; hoverBed = -1; });
window.addEventListener('blur', release);

window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey) return;
  const key = event.code;
  if (!/^Digit[1-7]$/.test(key) && !['Space', 'KeyR', 'KeyM', 'Escape'].includes(key)) return;
  event.preventDefault();
  if (event.repeat) return;
  audio.unlock();
  if (state.overlay) {
    if (key === 'Space' || key === 'Escape') {
      if (state.overlay.type === 'day') feedback(continueDay(state));
      else if (key === 'Space') restart();
    }
    return;
  }
  if (/^Digit[1-7]$/.test(key)) selectTool(Number(key.slice(-1)) - 1);
  else if (key === 'KeyR') feedback(refill(state), 1040, 667);
  else if (key === 'KeyM') feedback(sell(state), 1280, 510);
  else if (key === 'Space') feedback(state.phase === 'final-harvest' ? finishSeason(state) : advanceDay(state));
});

function frame(time) {
  if (time - previousFrame > 16 || !previousFrame) {
    previousFrame = time;
    state.particles = state.particles.filter((p) => time - p.born < p.life);
    state.effects = state.effects.filter((e) => time - e.born < e.life);
    const hoverUI = state.pointer.inside ? hitUI(state.pointer.x, state.pointer.y, state) : null;
    const hoveringBed = state.pointer.inside ? hitBed(state.pointer.x, state.pointer.y) : -1;
    const hasCanCursor = state.selectedTool === 0 && state.pointer.inside && !state.overlay && state.pointer.x >= 288 && state.pointer.x <= 1120 && state.pointer.y >= 220 && state.pointer.y <= 732;
    canvas.style.cursor = hasCanCursor ? 'none' : hoverUI || hitPump(state.pointer.x, state.pointer.y) || hoveringBed >= 0 ? 'pointer' : 'default';
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = COLORS.paper; ctx.fillRect(0, 0, view.w, view.h);
    ctx.translate(view.x, view.y); ctx.scale(view.scale, view.scale);
    drawWorld(ctx, state, time, hoveringBed);
    drawUI(ctx, state, time, hoverUI);
    drawParticles(ctx, state, time);
    if (hoverBed >= 0 && time - hoverSince > 650 && !dragging) drawBedTooltip(ctx, state, hoverBed);
    drawCursor(ctx, state, time);
    drawOverlay(ctx, state, time);
  }
  requestAnimationFrame(frame);
}

// A read-only snapshot makes browser QA possible without a second game path.
Object.defineProperty(window, 'sunpatch', { value: Object.freeze({ version: '1.0.0', getState: () => structuredClone(state) }), writable: false });
window.addEventListener('resize', resize);
resize();
// The market scene opens during the same coin-side flourish used by a sale.
if (state.scene === 'market') burst('sparkle', 1280, 510);
requestAnimationFrame(frame);
