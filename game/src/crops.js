// Every plant is native to this little garden. Thirst is its preferred soil
// moisture, shown as a care cue; one point of water is enough for a growth day.
export const CROPS = Object.freeze([
  Object.freeze({ id: 'pea', name: 'Puddle Pea', seedPrice: 2, sellPrice: 5, days: 2, thirst: 1, color: '#a9cf64', leafColor: '#56895a', accent: '#d8eb9b', description: 'A little green beginning.' }),
  Object.freeze({ id: 'cob', name: 'Sun Cob', seedPrice: 5, sellPrice: 14, days: 4, thirst: 2, color: '#f1c75f', leafColor: '#668c54', accent: '#ffe5a2', description: 'A pocketful of afternoon.' }),
  Object.freeze({ id: 'pepper', name: 'Ember Pepper', seedPrice: 7, sellPrice: 22, days: 5, thirst: 2, color: '#e98768', leafColor: '#4e8061', accent: '#ffc0a0', description: 'Warmth, with a gentle kick.' }),
  Object.freeze({ id: 'melon', name: 'Moon Melon', seedPrice: 9, sellPrice: 30, days: 6, thirst: 3, color: '#a6bdd5', leafColor: '#668d87', accent: '#d7e1ee', description: 'Sweet as a quiet evening.' }),
  Object.freeze({ id: 'root', name: 'Star Root', seedPrice: 14, sellPrice: 48, days: 8, thirst: 1, color: '#c6a5ce', leafColor: '#7d8c68', accent: '#edd3e9', description: 'Good things take their time.' }),
]);

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? null;
}

export function cropStage(bed) {
  const crop = cropById(bed?.crop);
  if (!crop) return 0;
  if (bed.growth >= crop.days) return 3;
  // A newly tucked seed opens into a sprout during the day, giving even the
  // quick two-day pea all four visible stages without changing growth rules.
  if (bed.growth === 0) {
    const now = globalThis.performance?.now?.() ?? Date.now();
    return now - (bed.plantedAt ?? now) < 1800 ? 0 : 1;
  }
  return bed.growth / crop.days < 0.45 ? 1 : 2;
}
