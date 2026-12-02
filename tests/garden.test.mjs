import test from 'node:test';
import assert from 'node:assert/strict';
import { CROPS, cropStage } from '../game/src/crops.js';
import { createState, mulberry32 } from '../game/src/state.js';
import { plant, water, refill, harvest, buy, sell, advanceDay, continueDay, finishSeason, plantingPreview, harvestValue, score } from '../game/src/garden.js';
import { applyScene } from '../game/src/scenes.js';

function sunnyGarden() {
  const state = createState(7);
  state.weatherSequence.fill('Sunny');
  state.weather = 'Sunny';
  for (const bed of state.beds) bed.moisture = 1;
  return state;
}

test('seeded weather generation repeats for the same season seed', () => {
  const a = mulberry32(19);
  const b = mulberry32(19);
  assert.deepEqual(Array.from({ length: 50 }, a), Array.from({ length: 50 }, b));
  assert.deepEqual(createState(7).weatherSequence, createState(7).weatherSequence);
  assert.notDeepEqual(createState(7).weatherSequence, createState(8).weatherSequence);
  assert.equal(createState(7).weatherSequence.length, 28);
});

test('new season starts with 24 separate beds and the starter economy', () => {
  const state = createState();
  assert.equal(state.beds.length, 24);
  assert.equal(state.coins, 30);
  assert.deepEqual(state.seeds, { pea: 4, cob: 2, pepper: 0, melon: 0, root: 0 });
  state.beds[0].moisture = 0;
  assert.notEqual(state.beds[1].moisture, 0);
});

test('planting spends one seed and bed moisture carries through overnight growth', () => {
  const state = sunnyGarden();
  assert.equal(plant(state, 0, 'pea').ok, true);
  assert.equal(plant(state, 0, 'pea').ok, false);
  assert.equal(state.seeds.pea, 3);
  assert.equal(water(state, 0).ok, true);
  assert.equal(state.water, 5);
  advanceDay(state);
  assert.equal(state.beds[0].growth, 1);
  assert.equal(state.beds[0].moisture, 2);
  assert.equal(state.day, 1);
  assert.equal(plant(state, 1, 'pea').ok, false);
  continueDay(state);
  assert.equal(state.day, 2);
  assert.equal(state.beds[0].moisture, 2);
  advanceDay(state);
  assert.equal(state.beds[0].growth, 2);
  assert.equal(state.overlay.ready, 1);
});

test('dry crops pause overnight while ripe crops keep their growth', () => {
  const state = sunnyGarden();
  state.beds[0] = { crop: 'pea', growth: 0, moisture: 0 };
  state.beds[1] = { crop: 'melon', growth: 6, moisture: 0 };
  advanceDay(state);
  assert.equal(state.beds[0].growth, 0);
  assert.equal(state.overlay.waiting, 1);
  assert.equal(state.beds[1].growth, 6);
  assert.equal(state.overlay.totalReady, 1);
});

test('heatwave dries soil by two; rain adds two next morning up to three', () => {
  const state = sunnyGarden();
  state.weather = 'Heatwave';
  state.weatherSequence[1] = 'Rain';
  state.beds[0].moisture = 3;
  state.beds[1].moisture = 1;
  advanceDay(state);
  assert.equal(state.beds[0].moisture, 1);
  assert.equal(state.beds[1].moisture, 0);
  assert.equal(state.overlay.tomorrow, 'Rain');
  continueDay(state);
  assert.equal(state.weather, 'Rain');
  assert.equal(state.beds[0].moisture, 3);
  assert.equal(state.beds[1].moisture, 2);
});

test('watering spends charges, pump refill restores six, and wet beds cost nothing', () => {
  const state = sunnyGarden();
  for (let index = 0; index < 6; index += 1) assert.equal(water(state, index).ok, true);
  assert.equal(state.water, 0);
  assert.equal(water(state, 7).ok, false);
  assert.equal(refill(state).ok, true);
  assert.equal(state.water, 6);
  assert.equal(water(state, 0).ok, false);
  assert.equal(state.water, 6);
});

test('seed purchases, harvesting, basket sales, and score use exact crop prices', () => {
  const state = sunnyGarden();
  assert.equal(buy(state, 'root').ok, true);
  assert.equal(state.coins, 16);
  assert.equal(buy(state, 'root').ok, true);
  assert.equal(buy(state, 'root').ok, false);
  state.beds[0] = { crop: 'root', growth: 8, moisture: 2 };
  assert.equal(harvest(state, 0).ok, true);
  assert.equal(state.beds[0].crop, null);
  assert.equal(state.beds[0].moisture, 2);
  assert.equal(harvestValue(state), 48);
  assert.equal(score(state), 50);
  assert.equal(sell(state).ok, true);
  assert.equal(state.coins, 50);
  assert.equal(harvestValue(state), 0);
  assert.equal(score(state), 50);
  assert.equal(sell(state).ok, false);
});

test('day 28 ends the season with coins plus basket value', () => {
  const state = sunnyGarden();
  for (let day = 1; day < 28; day += 1) {
    advanceDay(state);
    assert.equal(state.overlay.type, 'day');
    continueDay(state);
  }
  state.harvest.pepper = 2;
  advanceDay(state);
  assert.equal(state.day, 28);
  assert.equal(state.phase, 'final-harvest');
  assert.equal(state.overlay, null);
  assert.equal(finishSeason(state).ok, true);
  assert.equal(state.overlay.type, 'season');
  assert.equal(state.overlay.score, 74);
  assert.equal(continueDay(state).ok, false);
  assert.equal(buy(state, 'pea').ok, false);
});

test('each crop matures after its exact number of watered nights', () => {
  for (const crop of CROPS) {
    const state = sunnyGarden();
    state.seeds[crop.id] = 1;
    plant(state, 0, crop.id);
    for (let day = 0; day < crop.days; day += 1) {
      water(state, 0);
      advanceDay(state);
      assert.equal(state.beds[0].growth, day + 1);
      continueDay(state);
    }
    assert.equal(cropStage(state.beds[0]), 3);
    assert.equal(harvest(state, 0).ok, true);
  }
});

test('crop stage silhouettes follow growth and ignore elapsed wall time', () => {
  for (const crop of CROPS) {
    const bed = { crop: crop.id, growth: 0, moisture: 3, plantedAt: 0 };
    assert.equal(cropStage(bed), 0, `${crop.name} begins as a mound`);
    bed.plantedAt = -1000000;
    assert.equal(cropStage(bed), 0, `${crop.name} stays a mound regardless of elapsed time`);
    if (crop.days > 2) {
      bed.growth = 1;
      assert.equal(cropStage(bed), 1, `${crop.name} has a stable sprout stage`);
    }
    bed.growth = crop.days - 1;
    assert.equal(cropStage(bed), 2, `${crop.name} has a growing stage`);
    bed.growth = crop.days;
    assert.equal(cropStage(bed), 3, `${crop.name} is visibly ripe`);
  }
  assert.equal(cropStage({ crop: null, growth: 0, moisture: 0 }), 0);
});

test('plant preview reports crop nights, net coins, and final-harvest deadlines', () => {
  const state = sunnyGarden();
  assert.deepEqual(plantingPreview(state, 'root'), {
    cropId: 'root', seedCost: 14, saleValue: 48, netCoins: 34,
    nightsNeeded: 8, nightsRemaining: 8, nightsAvailable: 28,
    canFinish: true, tooLate: false,
  });
  state.day = 21;
  assert.equal(plantingPreview(state, 'root').canFinish, true);
  state.day = 22;
  assert.equal(plantingPreview(state, 'root').tooLate, true);
  assert.equal(plantingPreview(state, 'pepper').canFinish, true);
  state.beds[0] = { crop: 'pea', growth: 1, moisture: 2 };
  assert.equal(plantingPreview(state, 'pea', 0).nightsRemaining, 1);
  state.phase = 'final-harvest';
  assert.equal(plantingPreview(state, 'pea').tooLate, true);
  assert.equal(plantingPreview(state, 'missing'), null);
});

test('final-night crops remain harvestable and sellable before score lock', () => {
  const state = sunnyGarden();
  state.day = 28;
  state.coins = 71;
  state.harvest.cob = 2;
  state.beds[0] = { crop: 'root', growth: 7, moisture: 2 };
  const result = advanceDay(state);
  assert.equal(result.ok, true);
  assert.equal(state.beds[0].growth, 8);
  assert.equal(state.beds[0].moisture, 1);
  assert.equal(state.phase, 'final-harvest');
  assert.equal(state.overlay, null);
  assert.equal(harvestValue(state), 28);
  assert.equal(state.day, 28);
  assert.equal(state.harvest.cob, 2);
  assert.equal(harvest(state, 0).ok, true);
  assert.equal(harvestValue(state), 76);
  assert.equal(score(state), 147);
  assert.equal(water(state, 0).ok, false);
  assert.equal(refill(state).ok, false);
  assert.equal(plant(state, 1, 'pea').ok, false);
  assert.equal(buy(state, 'pea').ok, false);
  assert.equal(advanceDay(state).ok, false);
  assert.equal(sell(state).ok, true);
  assert.equal(state.coins, 147);
  assert.equal(harvestValue(state), 0);
  assert.equal(finishSeason(state).ok, true);
  assert.equal(state.phase, 'complete');
  assert.equal(state.overlay.type, 'season');
  assert.equal(state.overlay.score, 147);
  assert.equal(state.overlay.harvestValue, 0);
  const before = JSON.stringify(state);
  assert.equal(sell(state).ok, false);
  assert.equal(JSON.stringify(state), before);
});

test('named screenshot scenes create deterministic gardens that remain playable', () => {
  for (const [shot, day] of [['cover', 9], ['watering', 9], ['weather', 10], ['market', 12]]) {
    const state = applyScene(createState(7), shot);
    const copy = applyScene(createState(7), shot);
    assert.equal(state.day, day);
    assert.equal(state.overlay, null);
    assert.equal(state.selectedTool, shot === 'market' ? 6 : 0);
    assert.equal(state.beds.filter((bed) => bed.crop).length, 24);
    assert.equal(new Set(state.beds.map((bed) => bed.crop)).size, 5);
    const basketCount = Object.values(state.harvest).reduce((sum, amount) => sum + amount, 0);
    assert.equal(state.stats.harvested, state.stats.sold + basketCount, `${shot} accounts for its harvest`);
    assert.equal(state.stats.planted - state.stats.harvested, 24, `${shot} accounts for its planted beds`);
    assert.deepEqual(state.beds.map(({ plantedAt, ...bed }) => bed), copy.beds.map(({ plantedAt, ...bed }) => bed));
    assert.equal(advanceDay(state).ok, true);
    assert.equal(continueDay(state).ok, true);
    assert.equal(state.day, day + 1);
  }
  const cover = applyScene(createState(7), 'cover');
  const stages = cover.beds.map(cropStage);
  assert.ok(stages.filter(stage => stage === 3).length >= 10, 'cover is abundant at first glance');
  assert.ok(stages.filter(stage => stage < 2).length <= 3, 'only a few beds are young');
  assert.ok(stages.includes(0) && stages.includes(1), 'mounds and sprouts still show the growth cycle');
  for (let row = 0; row < 4; row++) {
    const rowStages = stages.slice(row * 6, row * 6 + 6);
    assert.ok(rowStages.filter(stage => stage === 3).length >= 2, `row ${row + 1} has ripe crops`);
    assert.ok(rowStages.includes(2), `row ${row + 1} has developing crops`);
  }
  const watering = applyScene(createState(7), 'watering');
  assert.deepEqual(cover.beds.map(({ plantedAt, ...bed }) => bed), watering.beds.map(({ plantedAt, ...bed }) => bed), 'watering continues the same garden');
  assert.equal(watering.beds[5].moisture, 0);
  const basketCount = Object.values(cover.harvest).reduce((sum, amount) => sum + amount, 0);
  assert.equal(basketCount, 10);
  assert.equal(cover.stats.harvested, cover.stats.sold + basketCount);
  assert.equal(cover.stats.planted - cover.stats.harvested, 24);
  const rain = applyScene(createState(7), 'weather');
  assert.equal(rain.weather, 'Rain');
  assert.ok(rain.beds.every(bed => bed.moisture === 3));
  assert.ok(rain.beds.filter(bed => cropStage(bed) === 3).length >= 10);
  const market = applyScene(createState(7), 'market');
  assert.ok(Object.values(market.harvest).every(amount => amount > 0));
  assert.ok(market.beds.filter(bed => cropStage(bed) === 3).length >= 16);
});
