// Where on the MIST campus today's attack happens. The weather (engine ARENAS) changes the rules;
// the place is the scene you defend. The two rotate separately, so every day looks different.
// Keep the names and order in step with PLACE_NAMES in src/shared/rules.ts.
const DAY_MS = 86_400_000;
export const PLACES = [
  {id: 'plaza', name: 'MIST Plaza', icon: '🏫', art: 'zone1', lanes: ['Tower A', 'Plaza Steps', 'Main Walk', 'Flag Court', 'Tower B']},
  {id: 'hall', name: 'Osmany Hall', icon: '🏠', art: 'osmany-hall', lanes: ['Hall Entrance', 'Stair Landing', 'Dining Hall', 'Reading Room', 'Common Room']},
  {id: 'field', name: 'Sports Field', icon: '⚽', art: 'mist-field', lanes: ['North Goal', 'Left Wing', 'Centre Field', 'Right Wing', 'South Goal']},
  {id: 'roof', name: 'Twin Towers Rooftop', icon: '🏢', art: 'zone3', lanes: ['Helipad', 'Skybridge', 'Roof Deck', 'Water Tank', 'Antenna']},
  // the whole reading room stays visible; the lanes are drawn lightly over it
  {id: 'library', name: 'Central Library', icon: '📚', art: 'central-library', lanes: ['Front Desk', 'Stacks', 'Reading Room', 'Archive', 'Stairs']},
];
const dayNumber = date => Math.floor(Date.parse(date + 'T00:00:00Z') / DAY_MS);
// shifted every 5 days so the place never locks to the same weather (there are 5 weathers)
export const placeIndex = date => {
  const day = dayNumber(date) + Math.floor(dayNumber(date) / 5);
  return ((day % PLACES.length) + PLACES.length) % PLACES.length;
};
export const placeFor = date => PLACES[placeIndex(date)];
