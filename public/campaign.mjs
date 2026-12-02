// "Campus Siege": the campaign. 5 zones × 3 levels, each zone with its own map, rule, exclusive villain and a student to unlock.
// Enemy types: 0 Skiff, 1 Skiff Drone, 2 Prism, 4 Furnace, 5 Maul, 6 Breaker, 7 Shade, 8 Jet Drone, 9 Diver, 10 Shield Bearer.
// A spawn entry is [enemy type, first spawn (s), gap at start (s), gap at the end (s)], like the daily cadence.

const tiles = list => list.map(([lane, col]) => lane * 9 + col); // a tile key: lane*9+col

export const ZONES = [
  { id: 'gate', name: 'MIST Plaza', icon: '🏫', arena: 0, art: 'zone1', villain: null,
    text: 'The center of campus, below the Twin Towers. Learn the basics here.', unlock: 'Fahim, Tether, Zub and Mushi' },
  { id: 'library', name: 'Osmany Hall at Night', icon: '🌙', arena: 1, art: 'zone2', villain: 'Shade',
    text: 'The hall at night. Shades are invisible until a hero is close.', unlock: 'Portal' },
  { id: 'roof', name: 'Twin Towers Rooftop', icon: '🏢', arena: 5, art: 'zone3', villain: 'Jet Drone',
    text: 'On the roof. Skylights block some squares. Jet Drones fly.', unlock: 'Aj and Raks' },
  { id: 'field', name: 'Monpura Lake', icon: '🌊', arena: 2, art: 'zone4', villain: 'Diver',
    text: 'The lake flooded the lanes. Build on rafts. Divers hide under water.', unlock: 'Swag' },
  { id: 'reactor', name: 'The Secret Lab', icon: '☢️', arena: 6, art: 'zone5', villain: 'Shield Bearer',
    text: 'Under the campus. Moving floors push your heroes. Someone waits at the end...', unlock: 'the final battle' },
];

export const LEVELS = [
  // ---------------- Zone 1: Main Gate
  { id: '1-1', zone: 0, name: 'First Contact', roster: [0, 1], energy: 175, duration: 70, speed: 1.1,
    spawns: [[0, 4, 7, 4]], waves: [{ at: 46, size: 5, types: [0] }],
    goal: 'Survive and stop every robot.',
    intro: [["Robots are in MIST Plaza! They are going to the Twin Towers.", 'worried'], ["Tap the purple orbs for energy. Then tap a hero card and a square.", 'happy']] },
  { id: '1-2', zone: 0, name: 'Prism Trouble', roster: [0, 1, 2], energy: 150, duration: 80, speed: 1.15,
    spawns: [[0, 3, 6, 3.2], [2, 14, 9, 5]], waves: [{ at: 56, size: 7 }],
    goal: 'Prisms jump past your first hero. Build a second line.',
    intro: [["These are Prisms. They jump past your first hero. Put a second hero behind it!", 'worried'], ["Zub joins you. His lightning hits three lanes!", 'happy']] },
  { id: '1-3', zone: 0, name: 'Last Stand', roster: [0, 1, 2, 3], energy: 650, duration: 75, speed: 1.15, special: 'laststand',
    spawns: [[0, 3, 5, 2.6], [2, 10, 8, 4], [4, 24, 10, 6]], waves: [{ at: 50, size: 8 }],
    goal: 'No orbs. You only have 650 energy.',
    intro: [["The orb machine is broken. You get 650 energy and no orbs.", 'shock'], ["Mushi the tank joins you. Plan well!", 'smug']] },
  // ---------------- Zone 2: Library at Night
  { id: '2-1', zone: 1, name: 'Lights Out', roster: [0, 1, 2, 3, 4], energy: 150, duration: 85, speed: 1.2,
    spawns: [[0, 3, 6, 3.2], [7, 12, 8, 4.5], [2, 22, 10, 6]], waves: [{ at: 60, size: 7 }],
    goal: 'Shades are invisible until a hero is close. Cover every lane.',
    intro: [["Osmany Hall at night. These robots are Shades. You cannot see them.", 'worried'], ["You can see a Shade only when a hero is close. Portal joins you. He sends robots back!", 'happy']] },
  { id: '2-2', zone: 1, name: 'Whispers in the Corridors', roster: [0, 1, 2, 3, 4], energy: 150, duration: 90, speed: 1.25,
    spawns: [[7, 4, 5, 2.6], [0, 8, 7, 4], [4, 25, 10, 6]], waves: [{ at: 45, size: 6 }, { at: 72, size: 8, maul: true }],
    goal: 'Mostly Shades. Put heroes in all five lanes.',
    intro: [["More Shades tonight. Put a hero in every lane!", 'worried']] },
  { id: '2-3', zone: 1, name: 'Power Outage', roster: [0, 1, 2, 3, 4], energy: 275, duration: 80, speed: 1.2, special: 'outage',
    spawns: [[7, 3, 5, 2.6], [0, 5, 6, 3.2], [2, 15, 9, 5]], waves: [{ at: 55, size: 7 }],
    goal: 'No orbs fall. Each robot you destroy gives 25 energy.',
    intro: [["The power is out. No orbs tonight.", 'shock'], ["But each robot you destroy gives you 25 energy!", 'smug']] },
  // ---------------- Zone 3: Rooftop Lab
  { id: '3-1', zone: 2, name: 'Rooftop Run', roster: [0, 1, 2, 3, 4, 6, 7], energy: 175, duration: 85, speed: 1.2,
    blocked: tiles([[0, 3], [1, 6], [2, 2], [3, 5], [4, 3]]),
    spawns: [[0, 3, 6, 3.2], [8, 9, 7, 4], [2, 20, 9, 5]], waves: [{ at: 60, size: 7, types: [0, 8, 2] }],
    goal: 'Skylights block some squares. Jet Drones fly.',
    intro: [["We are on the Twin Towers roof. You cannot build on the glass skylights.", 'happy'], ["Jet Drones fly over your heroes. Normal shots do half damage to them.", 'worried'], ["Aj and Raks can fly! Tap the wing above them to fly up.", 'smug']] },
  { id: '3-2', zone: 2, name: 'Skylight Maze', roster: [0, 1, 2, 3, 4, 6, 7], energy: 175, duration: 90, speed: 1.25,
    blocked: tiles([[0, 1], [0, 5], [1, 3], [2, 1], [2, 6], [3, 3], [4, 0], [4, 5]]),
    spawns: [[8, 4, 5, 2.6], [0, 6, 7, 4], [4, 16, 10, 6], [2, 26, 10, 6]], waves: [{ at: 50, size: 7, types: [8, 0] }, { at: 76, size: 9 }],
    goal: 'More skylights. Find the free squares.',
    intro: [["There are more skylights now. Find the free squares!", 'smug']] },
  { id: '3-3', zone: 2, name: 'Rooftop Blackout' },
  // ---------------- Zone 4: Flooded Field
  { id: '4-1', zone: 3, name: 'High Water', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 175, duration: 85, speed: 1.2,
    water: [1, 3], rafts: tiles([[1, 1], [1, 4], [3, 2], [3, 5]]),
    spawns: [[0, 3, 6, 3.2], [9, 8, 7, 4], [2, 20, 10, 6]], waves: [{ at: 60, size: 7 }],
    goal: 'In water lanes you can only build on rafts.',
    intro: [["Monpura Lake has flooded some lanes. In water, you can only build on rafts.", 'worried'], ["Divers go under the water to hide. Swag joins you. Her power stops them from diving!", 'happy']] },
  { id: '4-2', zone: 3, name: 'Riptide', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 175, duration: 90, speed: 1.3,
    water: [0, 2, 4], rafts: tiles([[0, 2], [0, 5], [2, 1], [2, 4], [4, 2], [4, 5]]),
    spawns: [[9, 3, 5, 2.6], [0, 6, 7, 4], [4, 20, 10, 6]], waves: [{ at: 50, size: 7, types: [9, 0] }, { at: 76, size: 8 }],
    goal: 'Three water lanes. Rafts are important.',
    intro: [["Now three lanes are under water. Protect your rafts!", 'shock'], ["The Divers always know where you will build. Strange...", 'smug']] },
  { id: '4-3', zone: 3, name: 'Monpura Rescue' },
  // ---------------- Zone 5: Reactor Core
  { id: '5-1', zone: 4, name: 'Core Breach', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 175, duration: 85, speed: 1.2,
    conveyor: [0, 4],
    spawns: [[0, 3, 6, 3.2], [10, 10, 9, 5], [2, 16, 9, 5]], waves: [{ at: 60, size: 7, types: [0, 10, 2] }],
    goal: 'Moving floors push heroes forward every 9 seconds.',
    intro: [["A secret lab under the campus? I have never seen it. Really! The moving floors push your heroes forward.", 'worried'], ["Shield Bearers block shots from the front. Powers and lightning go around the shield!", 'smug']] },
  { id: '5-2', zone: 4, name: 'Breaker Containment' },
  { id: '5-3', zone: 4, name: 'Breaker', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 400, duration: Infinity, speed: 1.05, boss: 35,
    conveyor: [0],
    spawns: [[0, 3, 8, 5], [2, 12, 12, 8]], waves: [{ at: 20, size: 5 }],
    goal: 'Beat Breaker. Only Aj or Raks can give the last hit.',
    intro: [["You reached the core. Good job.", 'happy'], ["Now the truth. The robots did not escape. I SENT them. This is my lab.", 'evil'], ["This is Breaker, my best robot. With him, MIST will be MY campus!", 'evil'], ["Only Aj or Raks can give Breaker the last hit. Good luck. Ha!", 'evil']] },
];

export const levelIndex = id => LEVELS.findIndex(l => l.id === id);

// ---------------------------------------------------------------- progress, saved on this device
const KEY = 'cyst-campaign-v1';
export function loadProgress() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
export function saveStars(id, stars) {
  const p = loadProgress();
  if (!(p[id] >= stars)) { p[id] = stars; try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }
  return p;
}
export const isUnlocked = (i, p = loadProgress()) => i === 0 || (p[LEVELS[i - 1].id] ?? 0) > 0;
export const totalStars = (p = loadProgress()) => Object.values(p).reduce((a, b) => a + b, 0);
