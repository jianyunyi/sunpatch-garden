// Deterministic weather setup and the complete initial garden state.
import { CROPS } from './crops.js';

export const DAYS = 28;
export const COLS = 6;
export const ROWS = 4;
export const WEATHER = Object.freeze({
  Sunny: { icon: 'sun', color: '#eac166', description: 'A good day to grow.' },
  Cloudy: { icon: 'cloud', color: '#a9bdbe', description: 'A soft, silver sky.' },
  Rain: { icon: 'rain', color: '#7daeb7', description: 'Rain adds 2 moisture to every bed.' },
  Heatwave: { icon: 'heat', color: '#db9270', description: 'Soil loses 2 moisture tonight.' },
});

// Create a reproducible pseudorandom number generator from a numeric seed.
export function mulberry32(seed) {
  let value = Number(seed) >>> 0;
  return function random() {
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), value | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// Build an empty season with seeded weather, inventory, and garden beds.
export function createState(seed = 7) {
  const parsed = Number(seed);
  const normalizedSeed = Number.isFinite(parsed) ? parsed >>> 0 : 7;
  const random = mulberry32(normalizedSeed);
  const weatherSequence = Array.from({ length: DAYS }, () => {
    const value = random();
    return value < 0.45 ? 'Sunny' : value < 0.67 ? 'Cloudy' : value < 0.9 ? 'Rain' : 'Heatwave';
  });
  const weather = weatherSequence[0];
  return {
    seed: normalizedSeed,
    day: 1,
    phase: 'growing',
    coins: 30,
    seeds: Object.fromEntries(CROPS.map((crop) => [crop.id, crop.id === 'pea' ? 4 : crop.id === 'cob' ? 2 : 0])),
    harvest: Object.fromEntries(CROPS.map((crop) => [crop.id, 0])),
    beds: Array.from({ length: COLS * ROWS }, () => ({ crop: null, growth: 0, moisture: weather === 'Rain' ? 3 : 1, plantedAt: 0 })),
    selectedTool: 0,
    water: 6,
    weather,
    weatherSequence,
    overlay: null,
    stats: { planted: 0, harvested: 0, watered: 0, sold: 0 },
    message: 'Your patch, your pace. Plant a little happiness.',
    messageUntil: 7000,
    particles: [],
    effects: [],
    pointer: { x: 720, y: 410, inside: false },
  };
}
