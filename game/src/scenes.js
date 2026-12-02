// Deterministic playable garden states used for screenshot capture.
import { CROPS } from './crops.js';
import { mulberry32 } from './state.js';

const SCENE_SEED_SALT = 1013;
const ABUNDANT_PATCH_STAGES = Object.freeze([
  0, 1, 2, 3, 3, 3,
  2, 2, 3, 3, 3, 2,
  3, 2, 3, 3, 2, 3,
  3, 3, 3, 2, 0, 3,
]);
const SCENES = Object.freeze({
  cover: { day: 9, weather: 'Sunny', coins: 124, water: 4, basket: [4, 2, 2, 1, 1], stages: ABUNDANT_PATCH_STAGES, dryBed: 5 },
  watering: { day: 9, weather: 'Sunny', coins: 124, water: 4, basket: [4, 2, 2, 1, 1], stages: ABUNDANT_PATCH_STAGES, dryBed: 5, wateringBed: 5 },
  weather: { day: 10, weather: 'Rain', coins: 101, water: 3, basket: [4, 2, 2, 1, 1], stages: [2, 3, 3, 3, 1, 2, 0, 3, 2, 3, 2, 3, 3, 2, 3, 1, 2, 3, 3, 2, 3, 2, 2, 3], wetAll: true },
  market: { day: 12, coins: 176, water: 5, basket: [7, 4, 3, 2, 2], stages: [3, 3, 2, 3, 2, 3, 3, 3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3, 3], selectedTool: 6 },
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
  if (scene.weather) state.weatherSequence[state.day - 1] = scene.weather;
  state.weather = scene.weather ?? state.weatherSequence[state.day - 1];
  state.selectedTool = scene.selectedTool ?? 0;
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
      moisture: scene.wetAll ? 3 : index === scene.dryBed ? 0 : 1 + Math.floor(random() * 3),
      plantedAt: stage === 0 ? now : -1000000,
    };
  });
  for (let index = 0; index < CROPS.length; index += 1) {
    const crop = CROPS[index];
    state.harvest[crop.id] = scene.basket[index];
    state.seeds[crop.id] = [5, 3, 3, 2, 2][index];
  }
  state.stats = {
    planted: shot === 'cover' || shot === 'watering' ? 42 : shot === 'weather' ? 57 : 89,
    harvested: shot === 'cover' || shot === 'watering' ? 18 : shot === 'weather' ? 33 : 65,
    watered: scene.day * 7,
    sold: shot === 'cover' || shot === 'watering' ? 8 : shot === 'weather' ? 23 : 47,
  };
  const waterBed = scene.wateringBed;
  state.pointer = waterBed === undefined
    ? shot === 'market' ? { x: 1280, y: 540, inside: true } : { x: 720, y: 780, inside: false }
    : { x: 341 + (waterBed % 6) * 118 + 51, y: 300 + Math.floor(waterBed / 6) * 87 + 36, inside: true };
  const basketValue = CROPS.reduce((sum, crop) => sum + scene.basket[CROPS.indexOf(crop)] * crop.sellPrice, 0);
  state.message = shot === 'market'
    ? `Market stall open · your basket is worth ${basketValue} coins.`
    : shot === 'weather' ? 'Rain is soaking every bed. The soil is ready to grow.'
      : shot === 'watering' ? 'A dry edge bed is ready for its drink.'
        : 'A little water. A little wonder. Something good is growing.';
  state.messageUntil = 6500;
  state.particles = [];
  state.effects = [];
  return state;
}
