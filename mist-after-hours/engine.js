// MIST After Hours: puzzle rules. Pure functions, no DOM, so the levels can be tested in Node.
//
// Shapes
//   circle   - small enough to roll through vents (=)
//   square   - heavy: holds pressure plates and pushes crates
//   triangle - its point turns mirrors (/ and \) a quarter turn
//
// Map characters
//   #  wall          .  floor        =  vent (circle only)     E  exit
//   S  start         c  crate        /  \  mirror on a pivot
//   a b  pressure plates           A B  doors opened by those plates
//   o  light sensor (in a wall)     X  door opened while every sensor is lit
//   L  laser emitter (direction from level.emitters, in reading order)

export const SHAPES = ['circle', 'square', 'triangle'];
export const DIRS = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};

const key = (x, y) => `${x},${y}`;

export function parseLevel(level) {
  const rows = level.map;
  const h = rows.length;
  const w = Math.max(...rows.map(r => r.length));
  const tiles = [];
  const mirrors = {};
  const crates = new Set();
  const emitters = [];
  let start = null;
  let emitterIndex = 0;
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x] ?? '#';
      let t = ch;
      if (ch === 'S') { start = [x, y]; t = '.'; }
      else if (ch === 'c') { crates.add(key(x, y)); t = '.'; }
      else if (ch === '/' || ch === '\\') { mirrors[key(x, y)] = ch; t = '.'; }
      else if (ch === 'L') {
        const dir = level.emitters?.[emitterIndex++] ?? 'right';
        emitters.push({x, y, dir});
      }
      row.push(t);
    }
    tiles.push(row);
  }
  if (!start) throw new Error(`Level ${level.id} has no start`);
  const state = {
    w, h, tiles, emitters,
    mirrors, crates,
    robot: {x: start[0], y: start[1], shape: level.startShape ?? 'circle'},
    moves: 0,
    won: false,
    open: new Set(),
    lit: new Set(),
    beams: [],
  };
  settle(state);
  return state;
}

export function cloneState(s) {
  return {
    ...s,
    mirrors: {...s.mirrors},
    crates: new Set(s.crates),
    robot: {...s.robot},
    open: new Set(s.open),
    lit: new Set(s.lit),
    beams: s.beams.map(b => b.map(p => [...p])),
  };
}

export const tileAt = (s, x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? '#' : s.tiles[y][x]);
const isPlate = t => t === 'a' || t === 'b';
const isDoor = t => t === 'A' || t === 'B' || t === 'X';
const solidForBeam = t => t === '#' || t === 'L';

function doorOpen(s, x, y) {
  return s.open.has(key(x, y));
}

// Whether a crate may slide into a cell.
function crateCanEnter(s, x, y) {
  const t = tileAt(s, x, y);
  if (t === '#' || t === '=' || t === 'L' || t === 'o') return false;
  if (isDoor(t) && !doorOpen(s, x, y)) return false;
  const k = key(x, y);
  return !s.crates.has(k) && !s.mirrors[k];
}

// Recompute plates, laser beams, sensors and doors until they agree.
export function settle(s) {
  for (let pass = 0; pass < 6; pass++) {
    const before = [...s.open].sort().join('|');
    // Plates: a square robot or a crate holds a plate down.
    const pressed = {a: [], b: []};
    const totals = {a: 0, b: 0};
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const t = s.tiles[y][x];
      if (!isPlate(t)) continue;
      totals[t]++;
      const k = key(x, y);
      const robotHere = s.robot.x === x && s.robot.y === y && s.robot.shape === 'square';
      if (robotHere || s.crates.has(k)) pressed[t].push(k);
    }
    // Beams travel with the doors as they are now.
    s.lit = new Set();
    s.beams = [];
    for (const e of s.emitters) s.beams.push(trace(s, e));
    let sensors = 0;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.tiles[y][x] === 'o') sensors++;
    const open = new Set();
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const t = s.tiles[y][x];
      if (!isDoor(t)) continue;
      const k = key(x, y);
      let on = false;
      if (t === 'A') on = totals.a > 0 && pressed.a.length === totals.a;
      if (t === 'B') on = totals.b > 0 && pressed.b.length === totals.b;
      if (t === 'X') on = sensors > 0 && s.lit.size === sensors;
      // A door never shuts on the robot or a crate.
      const occupied = (s.robot.x === x && s.robot.y === y) || s.crates.has(k);
      if (on || occupied) open.add(k);
    }
    s.open = open;
    if ([...open].sort().join('|') === before) break;
  }
  return s;
}

const turn = (mirror, [dx, dy]) => (mirror === '/' ? [-dy, -dx] : [dy, dx]);

function trace(s, e) {
  let [dx, dy] = DIRS[e.dir];
  let x = e.x;
  let y = e.y;
  const points = [[x, y]];
  for (let steps = 0; steps < 400; steps++) {
    x += dx;
    y += dy;
    const t = tileAt(s, x, y);
    const k = key(x, y);
    if (t === 'o') { s.lit.add(k); points.push([x, y]); break; }
    if (solidForBeam(t) || (isDoor(t) && !doorOpen(s, x, y)) || s.crates.has(k) || (s.robot.x === x && s.robot.y === y)) {
      points.push([x - dx * 0.5, y - dy * 0.5]);
      break;
    }
    const m = s.mirrors[k];
    if (m) {
      points.push([x, y]);
      [dx, dy] = turn(m, [dx, dy]);
    }
  }
  return points;
}

// Try one step. Returns {state, event}; state is a new object when something changed.
export function move(s, dirName) {
  if (s.won) return {state: s, event: 'won'};
  const [dx, dy] = DIRS[dirName];
  const {x, y, shape} = s.robot;
  const tx = x + dx;
  const ty = y + dy;
  const t = tileAt(s, tx, ty);
  const k = key(tx, ty);
  if (t === '#' || t === 'L' || t === 'o') return {state: s, event: 'wall'};
  if (s.mirrors[k]) {
    if (shape !== 'triangle') return {state: s, event: 'mirror-blocked'};
    const n = cloneState(s);
    n.mirrors[k] = n.mirrors[k] === '/' ? '\\' : '/';
    n.moves++;
    settle(n);
    return {state: n, event: 'rotate'};
  }
  if (isDoor(t) && !doorOpen(s, tx, ty)) return {state: s, event: 'door-closed'};
  if (t === '=' && shape !== 'circle') return {state: s, event: 'vent-too-small'};
  const n = cloneState(s);
  let event = 'move';
  if (s.crates.has(k)) {
    if (shape !== 'square') return {state: s, event: 'crate-too-heavy'};
    if (!crateCanEnter(s, tx + dx, ty + dy)) return {state: s, event: 'crate-stuck'};
    n.crates.delete(k);
    n.crates.add(key(tx + dx, ty + dy));
    event = 'push';
  }
  n.robot.x = tx;
  n.robot.y = ty;
  n.moves++;
  settle(n);
  if (tileAt(n, tx, ty) === 'E') { n.won = true; event = 'win'; }
  else if (isPlate(t) && shape !== 'square' && event === 'move') event = 'plate-too-light';
  return {state: n, event};
}

export function setShape(s, shape) {
  if (s.won || s.robot.shape === shape) return {state: s, event: 'same'};
  if (tileAt(s, s.robot.x, s.robot.y) === '=' && shape !== 'circle') return {state: s, event: 'vent-no-room'};
  const n = cloneState(s);
  n.robot.shape = shape;
  n.moves++;
  settle(n);
  return {state: n, event: 'shape'};
}

// Solutions are strings of steps: U D L R for moves, 1 2 3 for circle, square, triangle.
export function play(level, steps) {
  let s = parseLevel(level);
  const events = [];
  for (const c of steps.replace(/\s+/g, '')) {
    const r = '123'.includes(c)
      ? setShape(s, SHAPES[Number(c) - 1])
      : move(s, {U: 'up', D: 'down', L: 'left', R: 'right'}[c]);
    s = r.state;
    events.push(r.event);
  }
  return {state: s, events};
}
