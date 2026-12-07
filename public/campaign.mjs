// "Campus Siege": the campaign. 5 zones × 3 levels, each zone with its own map, rule, exclusive villain and a student to unlock.
// Enemy types: 0 Skiff, 1 Skiff Drone, 2 Prism, 4 Furnace, 5 Maul, 6 Breaker, 7 Shade, 8 Jet Drone, 9 Diver, 10 Shield Bearer.
// A spawn entry is [enemy type, first spawn (s), gap at start (s), gap at the end (s)], like the daily cadence.

import {INVASION_INTRO} from './prof.mjs';

const tiles = list => list.map(([lane, col]) => lane * 9 + col); // a tile key: lane*9+col

export const ZONES = [
  { id: 'gate', name: 'MIST Plaza', icon: '🏫', arena: 0, art: 'zone1', villain: null,
    text: 'The center of campus, below the Twin Towers. Learn the basics here.', unlock: 'Fahim, Tether, Zub and Mushi' },
  { id: 'library', name: 'Osmany Hall at Night', icon: '🌙', arena: 1, art: 'osmany-hall', villain: 'Shade',
    text: 'Warm-lit balconies, an outdoor staircase and a Shade patrol running through the residences.', unlock: 'Portal' },
  { id: 'roof', name: 'Twin Towers Rooftop', icon: '🏢', arena: 5, art: 'zone3', villain: 'Jet Drone',
    text: 'On the roof. Skylights block some squares. Jet Drones fly.', unlock: 'Aj and Raks' },
  { id: 'field', name: 'Monpura Lake', icon: '🌊', arena: 2, art: 'zone4', villain: 'Diver',
    text: 'Across the lake, the BUP waterfront rises beyond the boardwalk. Build on rafts. Divers hide under water.', unlock: 'Swag' },
  { id: 'reactor', name: 'The Secret Lab', icon: '☢️', arena: 6, art: 'zone5', villain: 'Shield Bearer',
    text: 'Under the campus. Moving floors push your heroes. Someone waits at the end...', unlock: 'the final battle' },
];

export const LEVELS = [
  // ---------------- Zone 1: Main Gate
  { id: '1-1', zone: 0, name: 'First Contact', roster: [0, 1], energy: 175, duration: 70, speed: 1.1,
    spawns: [[0, 4, 7, 4]], waves: [{ at: 46, size: 5, types: [0] }],
    goal: 'Survive and stop every robot.',
    intro: INVASION_INTRO },
  { id: '1-2', zone: 0, name: 'Prism Trouble', roster: [0, 1, 2], energy: 150, duration: 80, speed: 1.15,
    spawns: [[0, 3, 6, 3.2], [2, 14, 9, 5]], waves: [{ at: 56, size: 7 }],
    goal: 'Prisms jump past your first hero. Build a second line.',
    intro: [['Prisms jump past your front line. Keep a student behind it.', 'worried'], ['Zub just joined. His lightning hits three lanes.', 'happy']] },
  { id: '1-3', zone: 0, name: 'Last Stand', roster: [0, 1, 2, 3], energy: 650, duration: 75, speed: 1.15, special: 'laststand',
    spawns: [[0, 3, 5, 2.6], [2, 10, 8, 4], [4, 24, 10, 6]], waves: [{ at: 50, size: 8 }],
    goal: 'No orbs. You only have 650 energy.',
    intro: [['No cores this round. Make your 650 energy count.', 'shock'], ['Mushi can take a hit. Put him up front.', 'happy']] },
  // ---------------- Zone 2: Library at Night
  { id: '2-1', zone: 1, name: 'Lights Out', roster: [0, 1, 2, 3, 4], energy: 150, duration: 85, speed: 1.2,
    spawns: [[0, 3, 6, 3.2], [7, 12, 8, 4.5], [2, 22, 10, 6]], waves: [{ at: 60, size: 7 }],
    goal: 'Shades are invisible until a hero is close. Cover every lane.',
    intro: [['Shades hide until a student gets close.', 'worried'], ['Portal just joined. Tap her when she glows to send robots back.', 'happy']] },
  { id: '2-2', zone: 1, name: 'Whispers in the Corridors', roster: [0, 1, 2, 3, 4], energy: 150, duration: 90, speed: 1.25,
    spawns: [[7, 4, 5, 2.6], [0, 8, 7, 4], [4, 25, 10, 6]], waves: [{ at: 45, size: 6 }, { at: 72, size: 8, maul: true }],
    goal: 'Mostly Shades. Put heroes in all five lanes.',
    intro: [['More Shades are coming. Cover all five lanes.', 'worried']] },
  { id: '2-3', zone: 1, name: 'Osmany Hall Safe Passage' },
  // ---------------- Zone 3: Rooftop Lab
  { id: '3-1', zone: 2, name: 'Rooftop Run', roster: [0, 1, 2, 3, 4, 6, 7], energy: 175, duration: 85, speed: 1.2,
    blocked: tiles([[0, 3], [1, 6], [2, 2], [3, 5], [4, 3]]),
    spawns: [[0, 3, 6, 3.2], [8, 9, 7, 4], [2, 20, 9, 5]], waves: [{ at: 60, size: 7, types: [0, 8, 2] }],
    goal: 'Skylights block some squares. Jet Drones fly.',
    intro: [['Keep off the skylights. Jet Drones are coming.', 'worried'], ['Aj and Raks can fly. Tap their wing button to meet the drones.', 'happy']] },
  { id: '3-2', zone: 2, name: 'Skylight Maze', roster: [0, 1, 2, 3, 4, 6, 7], energy: 175, duration: 90, speed: 1.25,
    blocked: tiles([[0, 1], [0, 5], [1, 3], [2, 1], [2, 6], [3, 3], [4, 0], [4, 5]]),
    spawns: [[8, 4, 5, 2.6], [0, 6, 7, 4], [4, 16, 10, 6], [2, 26, 10, 6]], waves: [{ at: 50, size: 7, types: [8, 0] }, { at: 76, size: 9 }],
    goal: 'More skylights. Find the free squares.',
    intro: [['More skylights. Look for open tiles.', 'smug']] },
  { id: '3-3', zone: 2, name: 'Twin Towers Flight Run' },
  // ---------------- Zone 4: Flooded Field
  { id: '4-1', zone: 3, name: 'High Water', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 175, duration: 85, speed: 1.2,
    water: [1, 3], rafts: tiles([[1, 1], [1, 4], [3, 2], [3, 5]]),
    spawns: [[0, 3, 6, 3.2], [9, 8, 7, 4], [2, 20, 10, 6]], waves: [{ at: 60, size: 7 }],
    goal: 'In water lanes you can only build on rafts.',
    intro: [['Use rafts in the flooded lanes.', 'worried'], ['Swag just joined. Her Hex reveals Divers underwater.', 'happy']] },
  { id: '4-2', zone: 3, name: 'Riptide', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 175, duration: 90, speed: 1.3,
    water: [0, 2, 4], rafts: tiles([[0, 2], [0, 5], [2, 1], [2, 4], [4, 2], [4, 5]]),
    spawns: [[9, 3, 5, 2.6], [0, 6, 7, 4], [4, 20, 10, 6]], waves: [{ at: 50, size: 7, types: [9, 0] }, { at: 76, size: 8 }],
    goal: 'Three water lanes. Rafts are important.',
    intro: [['Three lanes are flooded. Protect the rafts.', 'shock']] },
  { id: '4-3', zone: 3, name: 'Monpura Raft Defense', roster: [0, 1, 2, 5, 6], energy: 400, duration: 60, speed: 1.06,
    water: [0,1,2,3,4], raftKits: 8, timedMission: true, requiresStudentKO: true,
    spawns: [[9, 8, 9, 6], [0, 18, 10, 7], [8, 34, 12, 8]],
    waves: [{ at: 48, size: 5, types: [9, 8, 0] }],
    goal: 'Build rafts and defeat at least one robot with a student.',
    intro: [['Meet Nila, the rescue engineer. Select her card first, then tap water to build a free raft.', 'happy'],
      ['Select a warrior and tap a raft to deploy them. Divers surface to attack. Swag can reveal them sooner.', 'worried']] },
  // ---------------- Zone 5: Reactor Core
  { id: '5-1', zone: 4, name: 'Core Breach', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 175, duration: 85, speed: 1.2,
    conveyor: [0, 4],
    spawns: [[0, 3, 6, 3.2], [10, 10, 9, 5], [2, 16, 9, 5]], waves: [{ at: 60, size: 7, types: [0, 10, 2] }],
    goal: 'Moving floors push heroes forward every 9 seconds.',
    intro: [['The floor moves your students forward.', 'worried'], ['Shield Bearers block shots from the front. Use a power.', 'happy']] },
  { id: '5-2', zone: 4, name: 'Breaker Shockwave' },
  { id: '5-3', zone: 4, name: 'Breaker', roster: [0, 1, 2, 3, 4, 5, 6, 7], energy: 400, duration: Infinity, speed: 1.05, boss: 35,
    conveyor: [0],
    spawns: [[0, 3, 8, 5], [2, 12, 12, 8]], waves: [{ at: 20, size: 5 }],
    goal: 'Beat Breaker. Only Aj or Raks can finish him.',
    intro: [['Breaker is heading for campus. I’ll guide you from here.', 'worried'], ['Only Aj or Raks can land the final hit. A lane drone only pushes Breaker back.', 'happy']] },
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
