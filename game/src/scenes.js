// Deterministic playable garden states used for screenshot capture.
import { CROPS } from './crops.js';
import { mulberry32 } from './state.js';

const SCENE_SEED_SALT = 1013;
const SCENES = Object.freeze({
  cover: { day: 9, coins: 86, water: 4, basket: [3, 1, 1, 0, 0], stages: [3, 1, 2, 3, 0, 2, 2, 3, 1, 2, 3, 1, 1, 2, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2] },
  mid: { day: 16, coins: 143, water: 3, basket: [4, 2, 2, 1, 1], stages: [2, 2, 1, 3, 2, 2, 2, 1, 2, 2, 3, 2, 1, 2, 2, 2, 1, 2, 2, 3, 2, 1, 2, 2] },
  late: { day: 24, coins: 287, water: 5, basket: [9, 5, 4, 3, 2], stages: [3, 3, 2, 3, 3, 3, 2, 3, 3, 2, 3, 3, 3, 2, 3, 3, 3, 2, 3, 3, 2, 3, 3, 3] },
});

// Populate a fresh game state with one named screenshot scene.
export function applyScene(state, shot) {
  const scene = SCENES[shot];
  if (!scene) return state;
  const random = mulberry32(state.seed ^ (scene.day * SCENE_SEED_SALT));
  const now = globalThis.performance?.now?.() ?? Date.now();
  state.day = scene.day;
  state.coins = scene.coins;
  state.water = scene.water;
  state.weather = state.weatherSequence[state.day - 1];
  state.selectedTool = 0;
  state.overlay = null;
  state.scene = shot;
  state.beds = state.beds.map((bed, index) => {
    const crop = CROPS[(index + Math.floor(index / 6)) % CROPS.length];
    const stage = scene.stages[index];
    let growth = 0;
    if (stage === 1) growth = crop.days >= 4 ? 1 : 0;
    if (stage === 2) growth = Math.min(crop.days - 1, Math.max(1, Math.ceil(crop.days * (0.5 + random() * 0.3))));
    if (stage === 3) growth = crop.days;
    return {
      crop: crop.id,
      growth,
      moisture: shot === 'late' ? 2 + (index % 3 === 0 ? 1 : 0) : 1 + Math.floor(random() * 3),
      plantedAt: stage === 0 ? now : -1000000,
    };
  });
  for (let index = 0; index < CROPS.length; index += 1) {
    const crop = CROPS[index];
    state.harvest[crop.id] = scene.basket[index];
    state.seeds[crop.id] = [5, 3, 3, 2, 2][index];
  }
  state.stats = {
    planted: shot === 'cover' ? 34 : shot === 'mid' ? 57 : 89,
    harvested: shot === 'cover' ? 10 : shot === 'mid' ? 33 : 65,
    watered: scene.day * 7,
    sold: shot === 'cover' ? 5 : shot === 'mid' ? 23 : 42,
  };
  state.pointer = { x: shot === 'mid' ? 695 : 793, y: shot === 'mid' ? 420 : 475, inside: true };
  state.message = shot === 'late' ? 'A season of small things, grown into something lovely.' : shot === 'mid' ? 'An afternoon in the garden. Everything at its own pace.' : 'A little water. A little wonder. Something good is growing.';
  state.messageUntil = 6500;
  state.particles = [];
  state.effects = [];
  return state;
}
