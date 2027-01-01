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
  {id: 'faculty', name: 'Faculty Towers', icon: '🏢', art: 'faculty-towers', lanes: ['West Steps', 'Tower Walk', 'Lower Court', 'Planters', 'East Steps']},
  {id: 'admin', name: 'Admin Courtyard', icon: '🏛️', art: 'admin-court', lanes: ['Veranda', 'Office Walk', 'Main Court', 'Planters', 'East Court']},
  {id: 'cafe', name: 'Old Cafe Yard', icon: '☕', art: 'old-cafe', lanes: ['Cafe Front', 'Patio', 'Brick Walk', 'Rain Tree', 'Yard']},
  {id: 'stage', name: 'Muktomoncho', icon: '🎭', art: 'muktomoncho', lanes: ['Stage Front', 'Apron', 'Event Court', 'Side Walk', 'Tree Line']},
  {id: 'hall-road', name: 'Osmany Hall Road', icon: '🌧️', art: 'hall-road', lanes: ['Verge', 'Upper Road', 'Middle Road', 'Lower Road', 'Walkway']},
  {id: 'ndc-walk', name: 'NDC Walk', icon: '🌳', art: 'ndc-walk', lanes: ['Tree Line', 'Upper Walk', 'Central Walk', 'Lower Walk', 'Verge']},
];
// Keep the earlier Daily Siege posts on the original five-place schedule.
const EXPANSION_DAY = '2026-12-03';
const ROTATION = [5, 6, 7, 0, 8, 1, 9, 2, 10, 3, 4];
const dayNumber = date => Math.floor(Date.parse(date + 'T00:00:00Z') / DAY_MS);
export const placeIndex = date => {
  const day = dayNumber(date);
  if (date >= EXPANSION_DAY) return ROTATION[(day - dayNumber(EXPANSION_DAY)) % ROTATION.length];
  const shifted = day + Math.floor(day / 5);
  return ((shifted % 5) + 5) % 5;
};
export const placeFor = date => PLACES[placeIndex(date)];
