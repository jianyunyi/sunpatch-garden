// Transactions and season rules for planting, tending, harvesting, and selling.
import { CROPS, cropById } from './crops.js';
import { DAYS } from './state.js';

const fail = (message) => ({ ok: false, message });
const success = (message, sound, effect) => ({ ok: true, message, sound, effect });
const locked = (state) => state.overlay !== null;
const finalHarvestOnly = (state) => state.phase === 'final-harvest';
const getBed = (state, index) => Number.isInteger(index) ? state.beds[index] : null;

// Spend one seed and place its crop into an empty bed.
export function plant(state, index, cropId) {
  if (locked(state)) return fail('Continue to return to your garden.');
  if (finalHarvestOnly(state)) return fail('The final harvest has begun. Planting is finished for this season.');
  const bed = getBed(state, index);
  const crop = cropById(cropId);
  if (!bed || !crop) return fail('Choose a soil bed.');
  if (bed.crop) return fail('There is already a little life in this bed.');
  if (state.seeds[cropId] <= 0) return fail(`No ${crop.name} seeds. Buy one from its pouch.`);
  state.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.growth = 0;
  bed.plantedAt = globalThis.performance?.now?.() ?? Date.now();
  state.stats.planted += 1;
  return success(`${crop.name} planted. ${crop.days} watered days until harvest.`, 'plant', 'plant');
}

// Spend one can charge to fill a bed's moisture.
export function water(state, index) {
  if (locked(state)) return fail('Continue to return to your garden.');
  if (finalHarvestOnly(state)) return fail('The final harvest has begun. Watering is finished for this season.');
  const bed = getBed(state, index);
  if (!bed) return fail('Choose a soil bed.');
  if (state.water <= 0) return fail('Your can is empty. Visit the pump or press R.');
  if (bed.moisture === 3) return fail('Already lovely and watered.');
  state.water -= 1;
  bed.moisture = 3;
  state.stats.watered += 1;
  return success('A little drink. This bed is fully watered.', 'splash', 'splash');
}

// Refill the watering can at the garden pump.
export function refill(state) {
  if (locked(state)) return fail('Continue to return to your garden.');
  if (finalHarvestOnly(state)) return fail('The final harvest has begun. The watering can is resting.');
  if (state.water === 6) return fail('Your watering can is already full.');
  state.water = 6;
  return success('Six fresh watering charges. Thank you, little pump.', 'splash', 'splash');
}

// Move one ripe bed's crop into the harvest basket.
export function harvest(state, index) {
  if (locked(state)) return fail('Continue to return to your garden.');
  const bed = getBed(state, index);
  const crop = cropById(bed?.crop);
  if (!bed || !crop) return fail('Nothing to harvest here just yet.');
  if (bed.growth < crop.days) return fail(`${crop.name} needs ${Math.ceil(crop.days - bed.growth)} more watered days.`);
  state.harvest[crop.id] += 1;
  state.stats.harvested += 1;
  bed.crop = null;
  bed.growth = 0;
  bed.plantedAt = 0;
  return success(`One lovely ${crop.name}. Take it to the market when you like.`, 'pop', 'sparkle');
}

// Buy one seed from the selected crop's pouch.
export function buy(state, cropId) {
  if (locked(state)) return fail('Continue to return to your garden.');
  if (finalHarvestOnly(state)) return fail('The final harvest has begun. Seed buying is finished for this season.');
  const crop = cropById(cropId);
  if (!crop) return fail('Choose a seed pouch.');
  if (state.coins < crop.seedPrice) return fail(`A ${crop.name} seed costs ${crop.seedPrice} coins.`);
  state.coins -= crop.seedPrice;
  state.seeds[crop.id] += 1;
  return success(`One ${crop.name} seed tucked into your pouch.`, 'coin', 'pop');
}

// Total the basket's current sale value at listed crop prices.
export function harvestValue(state) {
  return CROPS.reduce((sum, crop) => sum + (state.harvest[crop.id] ?? 0) * crop.sellPrice, 0);
}

// Score coins plus produce still held in the basket.
export function score(state) {
  return state.coins + harvestValue(state);
}

// Compare a crop's growing time and one-seed return with the season deadline.
export function plantingPreview(state, cropId, bedIndex = null) {
  const crop = cropById(cropId);
  if (!crop) return null;
  const bed = Number.isInteger(bedIndex) ? getBed(state, bedIndex) : null;
  const plantedCrop = cropById(bed?.crop);
  const nightsRemaining = plantedCrop?.id === crop.id ? Math.max(0, crop.days - bed.growth) : crop.days;
  const nightsAvailable = state.phase === 'growing' ? Math.max(0, DAYS - state.day + 1) : 0;
  const canFinish = state.phase === 'growing' && nightsRemaining <= nightsAvailable;
  return {
    cropId: crop.id,
    seedCost: crop.seedPrice,
    saleValue: crop.sellPrice,
    netCoins: crop.sellPrice - crop.seedPrice,
    nightsNeeded: crop.days,
    nightsRemaining,
    nightsAvailable,
    canFinish,
    tooLate: !canFinish,
  };
}

// Sell all basket produce and add its value to the coin total.
export function sell(state) {
  if (locked(state)) return fail('Continue to return to your garden.');
  const value = harvestValue(state);
  if (!value) return fail('Your basket is empty. Harvest a ripe crop first.');
  const count = Object.values(state.harvest).reduce((sum, amount) => sum + amount, 0);
  state.coins += value;
  for (const crop of CROPS) state.harvest[crop.id] = 0;
  state.stats.sold += count;
  return success(`${count} garden ${count === 1 ? 'goodie' : 'goodies'} sold for ${value} coins.`, 'coin', 'sparkle');
}

function ratingFor(value) {
  if (value >= 650) return 'A sunpatch legend. What a beautiful season!';
  if (value >= 350) return 'Golden green fingers. Your garden is glowing!';
  if (value >= 150) return 'A flourishing little patch. Beautifully tended!';
  if (value >= 65) return 'A budding gardener. Every small thing counts.';
  return 'A gentle beginning. There is always another season.';
}

// Resolve overnight growth and weather loss, then open the day-end summary.
export function advanceDay(state) {
  if (locked(state)) return fail('Continue through your day-end note first.');
  if (finalHarvestOnly(state)) return fail('Harvest or sell your ripe crops, then finish the season.');
  let grew = 0;
  let ready = 0;
  let waiting = 0;
  const grewByCrop = Object.fromEntries(CROPS.map((crop) => [crop.id, 0]));
  const readyByCrop = Object.fromEntries(CROPS.map((crop) => [crop.id, 0]));
  const loss = state.weather === 'Heatwave' ? 2 : 1;
  for (const bed of state.beds) {
    const crop = cropById(bed.crop);
    if (crop && bed.growth < crop.days) {
      if (bed.moisture >= 1) {
        bed.growth = Math.min(crop.days, bed.growth + 1);
        grew += 1;
        grewByCrop[crop.id] += 1;
        if (bed.growth === crop.days) {
          ready += 1;
          readyByCrop[crop.id] += 1;
        }
      } else {
        waiting += 1;
      }
    }
    bed.moisture = Math.max(0, bed.moisture - loss);
  }
  const totalReady = state.beds.filter((bed) => {
    const crop = cropById(bed.crop);
    return crop && bed.growth >= crop.days;
  }).length;
  if (state.day === DAYS) {
    state.phase = 'final-harvest';
    state.overlay = null;
    return success('Final harvest! Pick or sell the crops that ripened tonight, then finish the season.', 'day', 'sparkle');
  }
  state.overlay = {
    type: 'day', day: state.day, grew, ready, waiting, totalReady, grewByCrop, readyByCrop,
    tomorrow: state.weatherSequence[state.day],
    message: waiting ? `${waiting} thirsty ${waiting === 1 ? 'plant rested' : 'plants rested'} today. A drink will help tomorrow.` : 'Small things grew while you made a little room for them.',
  };
  return success(`Day ${state.day}, gently done.`, 'day', 'sparkle');
}

// Apply tomorrow's forecast and return from a day-end summary.
export function continueDay(state) {
  if (state.overlay?.type !== 'day') return fail('Your garden is ready.');
  state.day += 1;
  state.weather = state.weatherSequence[state.day - 1];
  if (state.weather === 'Rain') {
    for (const bed of state.beds) bed.moisture = Math.min(3, bed.moisture + 2);
  }
  state.overlay = null;
  return success(state.weather === 'Rain' ? 'A gift from the clouds: every bed gained 2 moisture.' : `Hello, day ${state.day}. A little more room to grow.`, state.weather === 'Rain' ? 'splash' : 'plant');
}

// Lock the final season score after the player finishes collecting ripe crops.
export function finishSeason(state) {
  if (locked(state)) return fail('The season score is already being shown.');
  if (!finalHarvestOnly(state)) return fail('Finish the final night before closing the season.');
  const value = score(state);
  state.phase = 'complete';
  state.overlay = {
    type: 'season', score: value, rating: ratingFor(value), coins: state.coins,
    harvestValue: harvestValue(state), grew: 0, ready: 0,
    totalReady: state.beds.filter((bed) => {
      const crop = cropById(bed.crop);
      return crop && bed.growth >= crop.days;
    }).length,
    harvested: state.stats.harvested, planted: state.stats.planted,
  };
  return success('The Sunpatch Season is complete. Thank you for tending it.', 'day', 'sparkle');
}
