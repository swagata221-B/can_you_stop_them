import {DIRS, SHAPES, move, parseLevel, setShape, tileAt} from './engine.js';
import {LEVELS} from './levels.js';
import {drawScene, drawSceneView} from './scenes.js';

const $ = id => document.getElementById(id);
const board = $('board');
const ctx = board.getContext('2d');
const stage = document.querySelector('.stage');
const toastEl = $('toast');
const radioEl = $('radio');
const screenEl = $('screen');
const panel = $('panel');
const scenery = $('scenery');
const sceneCard = $('scene-card');

// ---------- Saved progress (this device only) ----------
const SAVE_KEY = 'mist-after-hours-v1';
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; }
}
const save = Object.assign({cleared: {}, sound: true}, loadSave());
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: progress stays in memory */ }
}

// ---------- Sound, synthesized in the browser ----------
let audio = null;
function tone(freq, dur, {type = 'sine', vol = 0.12, slide = 0, delay = 0} = {}) {
  if (!save.sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* no audio available */ }
}
const sfx = {
  move: () => tone(420, 0.06, {type: 'triangle', vol: 0.05}),
  bump: () => tone(120, 0.12, {type: 'square', vol: 0.05, slide: -40}),
  push: () => tone(90, 0.16, {type: 'sawtooth', vol: 0.05, slide: 30}),
  rotate: () => { tone(900, 0.05, {type: 'square', vol: 0.04}); tone(1300, 0.06, {type: 'square', vol: 0.03, delay: 0.05}); },
  shape: s => tone({circle: 520, square: 330, triangle: 700}[s], 0.16, {vol: 0.09, slide: 260}),
  door: open => tone(open ? 300 : 220, 0.22, {type: 'triangle', vol: 0.07, slide: open ? 200 : -90}),
  sensor: () => tone(1046, 0.25, {vol: 0.06}),
  radio: () => { tone(1800, 0.03, {type: 'square', vol: 0.02}); tone(1500, 0.03, {type: 'square', vol: 0.02, delay: 0.04}); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, {type: 'triangle', vol: 0.09, delay: i * 0.1})),
};

// ---------- Game state ----------
let levelIndex = 0;
let state = null;
let history = [];
let playing = false; // false while the radio or a screen is up
let elapsed = 0;
let lastTick = 0;
let runStats = []; // {moves, time} per level in this sitting
let lastHintAt = 0;
let facing = 'right';
const anim = {
  robot: {fx: 0, fy: 0, tx: 0, ty: 0, t0: 0, dur: 120},
  bump: {dx: 0, dy: 0, t0: -1e9},
  morph: -1e9,
  crate: null, // {from:[x,y], to:[x,y], t0}
  mirrors: {}, // key -> displayed angle
  winAt: 0,
  doorsOpenSince: {},
};

// Board materials per place, taken from the reference photos (see CREDITS.txt).
const PALETTES = {
  // Tower Two: pale granite floor tiles, white stone walls with dark ribbon windows
  tower: {name: 'tower', floorA: '#3b4250', floorB: '#414958', roof: '#10141c', face: '#9aa1ad', rim: '#dde1e8', accent: '#ffd98a'},
  // Central Library: polished cream tiles, timber walls and shelves, glass balustrade
  library: {name: 'library', floorA: '#575047', floorB: '#5e564c', roof: '#1c120c', face: '#7a4a2a', rim: '#dda067', accent: '#ffd29a'},
  // The entrance: red-brick paving like the broad stairs, white stone tower walls
  entrance: {name: 'entrance', floorA: '#4b2c25', floorB: '#53312a', roof: '#10141c', face: '#a3a9b5', rim: '#e3e6ec', accent: '#ffd98a'},
};
const SHAPE_COLOR = {circle: '#46d7ff', square: '#ffb547', triangle: '#ff6fb5'};
const GROUP_COLOR = {a: '#ffb547', A: '#ffb547', b: '#7aa2ff', B: '#7aa2ff', X: '#ff5a6a'};

function level() { return LEVELS[levelIndex]; }
const K = (x, y) => `${x},${y}`;

function paintScenery() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (!w || !h) return;
  const d = Math.min(2, window.devicePixelRatio || 1);
  scenery.width = Math.round(w * d);
  scenery.height = Math.round(h * d);
  const c = scenery.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  const now = performance.now();
  const kind = level().scene;
  drawScene(c, kind, w, h, now, 'cover');
  c.fillStyle = 'rgba(6,9,22,.45)';
  c.fillRect(0, 0, w, h);
  // on tall screens, show the building's landmark in the strips above and below the board
  const sr = stage.getBoundingClientRect();
  const br = board.getBoundingClientRect();
  const top = br.top - sr.top;
  const bottom = sr.bottom - br.bottom;
  const strips = [];
  if (top >= 70) strips.push(['top', 0, top + 12]);
  if (bottom >= 70) strips.push(['bottom', br.bottom - sr.top - 12, bottom + 12]);
  for (const [which, y, sh] of strips) {
    drawSceneView(c, kind, which, 0, y, w, sh, now);
    // fade the strip into the board's edge so the puzzle stays the focus
    const g = which === 'top' ? c.createLinearGradient(0, y + sh, 0, y + sh - 40) : c.createLinearGradient(0, y, 0, y + 40);
    g.addColorStop(0, 'rgba(6,9,22,.85)');
    g.addColorStop(1, 'rgba(6,9,22,.12)');
    c.fillStyle = g;
    c.fillRect(0, y, w, sh);
  }
}

function paintSceneCard() {
  const art = $('scene-art');
  const w = art.clientWidth || 360;
  const h = art.clientHeight || Math.round(w * 7 / 16);
  const d = Math.min(2, window.devicePixelRatio || 1);
  art.width = Math.round(w * d);
  art.height = Math.round(h * d);
  const c = art.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  drawScene(c, level().scene, w, h, performance.now(), 'cover');
}

function startLevel(i, {withRadio = true} = {}) {
  levelIndex = i;
  state = parseLevel(level());
  history = [];
  elapsed = 0;
  facing = 'right';
  anim.robot = {fx: state.robot.x, fy: state.robot.y, tx: state.robot.x, ty: state.robot.y, t0: 0, dur: 120};
  anim.crate = null;
  anim.mirrors = {};
  for (const [k, m] of Object.entries(state.mirrors)) anim.mirrors[k] = m === '/' ? -45 : 45;
  anim.winAt = 0;
  $('level-name').textContent = `Night ${level().id} · ${level().title}`;
  $('level-place').textContent = `${level().place} · ${level().time}`;
  board.setAttribute('aria-label', `${level().place}, ${level().time}. Reach the exit.`);
  hideScreen();
  resize();
  paintScenery();
  updateHud();
  $('scene-label').textContent = `Night ${level().id} · ${level().place} · ${level().time}`;
  if (withRadio) openRadio(level().radio, {scene: true});
  else playing = true;
}

function commit(result) {
  const {state: next, event} = result;
  if (next !== state) {
    history.push(state);
    if (history.length > 400) history.shift();
    const before = state;
    state = next;
    react(before, next, event);
  } else {
    react(state, state, event);
  }
  updateHud();
}

function react(before, after, event) {
  const now = performance.now();
  const hints = level().hints || {};
  const blocked = ['wall', 'mirror-blocked', 'vent-too-small', 'crate-too-heavy', 'crate-stuck', 'door-closed'];
  if (before.robot.x !== after.robot.x || before.robot.y !== after.robot.y) {
    anim.robot = {fx: displayX(now), fy: displayY(now), tx: after.robot.x, ty: after.robot.y, t0: now, dur: 120};
  }
  if (event === 'push') {
    const moved = [...after.crates].find(k => !before.crates.has(k));
    const gone = [...before.crates].find(k => !after.crates.has(k));
    if (moved && gone) anim.crate = {from: gone.split(',').map(Number), to: moved.split(',').map(Number), t0: now};
    sfx.push();
  }
  if (event === 'move' || event === 'plate-too-light') sfx.move();
  if (event === 'rotate') sfx.rotate();
  if (event === 'shape') { anim.morph = now; sfx.shape(after.robot.shape); }
  if (blocked.includes(event)) {
    const [dx, dy] = DIRS[facing];
    anim.bump = {dx, dy, t0: now};
    sfx.bump();
  }
  if (event === 'vent-no-room') hint('No room to change shape inside a vent. Roll out first.');
  else if (hints[event]) hint(hints[event]);
  // Doors and the sensor.
  const opened = [...after.open].some(k => !before.open.has(k));
  const closed = [...before.open].some(k => !after.open.has(k));
  if (opened) sfx.door(true);
  else if (closed) sfx.door(false);
  if (after.lit.size > before.lit.size) sfx.sensor();
  if (event === 'win') win();
}

function hint(text) {
  const now = performance.now();
  if (now - lastHintAt < 1800 && toastEl.textContent.endsWith(text)) return;
  lastHintAt = now;
  toastEl.innerHTML = '';
  const who = document.createElement('b');
  who.textContent = 'Rafi: ';
  toastEl.append(who, text);
  toastEl.hidden = false;
  sfx.radio();
  clearTimeout(hint.timer);
  hint.timer = setTimeout(() => { toastEl.hidden = true; }, 3200);
}

function tryMove(dir) {
  if (!playing || !state || state.won) return;
  facing = dir;
  commit(move(state, dir));
}
function tryShape(shape) {
  if (!playing || !state || state.won) return;
  commit(setShape(state, shape));
}
function undo() {
  if (!playing || !history.length) return;
  const prev = history.pop();
  const now = performance.now();
  anim.robot = {fx: displayX(now), fy: displayY(now), tx: prev.robot.x, ty: prev.robot.y, t0: now, dur: 90};
  anim.crate = null;
  state = prev;
  sfx.move();
  updateHud();
}
function restart() {
  if (!playing) return;
  const keep = elapsed;
  startLevel(levelIndex, {withRadio: false});
  elapsed = keep;
}

function win() {
  playing = false;
  anim.winAt = performance.now();
  sfx.win();
  const id = level().id;
  const result = {moves: state.moves, time: Math.round(elapsed)};
  runStats[levelIndex] = result;
  const prev = save.cleared[id];
  const best = !prev || result.moves < prev.moves || (result.moves === prev.moves && result.time < prev.time);
  if (best) save.cleared[id] = result;
  writeSave();
  setTimeout(() => showCleared(result, best), 900);
}

// ---------- HUD ----------
function fmt(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function updateHud() {
  if (!state) return;
  $('moves').textContent = `${state.moves} ${state.moves === 1 ? 'move' : 'moves'}`;
  $('clock').textContent = fmt(elapsed);
  for (const b of document.querySelectorAll('.shape')) b.setAttribute('aria-pressed', String(b.dataset.shape === state.robot.shape));
  $('undo').disabled = !history.length;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('sound').setAttribute('aria-label', save.sound ? 'Sound on' : 'Sound off');
}

// ---------- Prof. Rafi's radio ----------
let radioLines = [];
let radioAt = 0;
function openRadio(lines, {scene = false} = {}) {
  playing = false;
  radioLines = lines;
  radioAt = 0;
  sceneCard.hidden = !scene;
  radioEl.hidden = false;
  if (scene) paintSceneCard();
  showRadioLine();
}
function showRadioLine() {
  $('radio-text').textContent = radioLines[radioAt];
  const last = radioAt === radioLines.length - 1;
  $('radio-ok').textContent = last ? 'GO' : 'OK';
  sfx.radio();
  drawRafi(true);
  $('radio-ok').focus({preventScroll: true});
}
function advanceRadio() {
  if (radioEl.hidden) return;
  if (radioAt < radioLines.length - 1) { radioAt++; showRadioLine(); return; }
  radioEl.hidden = true;
  playing = true;
  lastTick = performance.now();
}
$('radio-ok').addEventListener('click', advanceRadio);

function drawRafi() {
  const c = $('rafi').getContext('2d');
  const s = 96;
  c.clearRect(0, 0, s, s);
  c.fillStyle = '#1b2650'; c.beginPath(); c.arc(48, 48, 48, 0, Math.PI * 2); c.fill();
  // shirt and collar
  c.fillStyle = '#2f6fb3'; c.beginPath(); c.ellipse(48, 98, 34, 26, 0, Math.PI, 0); c.fill();
  c.fillStyle = '#e8eef8'; c.beginPath(); c.moveTo(38, 74); c.lineTo(48, 86); c.lineTo(58, 74); c.closePath(); c.fill();
  // face
  c.fillStyle = '#c9966b'; c.beginPath(); c.ellipse(48, 48, 20, 24, 0, 0, Math.PI * 2); c.fill();
  // grey hair
  c.fillStyle = '#c9ccd4'; c.beginPath(); c.ellipse(48, 30, 21, 11, 0, Math.PI, 0); c.fill();
  c.fillRect(27, 30, 5, 14); c.fillRect(64, 30, 5, 14);
  // glasses
  c.strokeStyle = '#1b1f2a'; c.lineWidth = 2.4;
  c.strokeRect(34, 44, 12, 9); c.strokeRect(50, 44, 12, 9);
  c.beginPath(); c.moveTo(46, 48); c.lineTo(50, 48); c.stroke();
  // moustache and smile
  c.fillStyle = '#8f9299'; c.beginPath(); c.ellipse(48, 61, 8, 3, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#6b3d2a'; c.lineWidth = 2; c.beginPath(); c.arc(48, 64, 6, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
  // radio headset
  c.strokeStyle = '#5ef0a0'; c.lineWidth = 3; c.beginPath(); c.arc(48, 46, 25, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  c.fillStyle = '#5ef0a0'; c.fillRect(20, 44, 6, 12); c.fillRect(70, 44, 6, 12);
  c.strokeStyle = '#5ef0a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(24, 56); c.quadraticCurveTo(26, 68, 38, 66); c.stroke();
}

// ---------- Screens ----------
const SHAPE_SVG = {
  circle: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="#46d7ff"/></svg>',
  square: '<svg viewBox="0 0 40 40"><rect x="8" y="8" width="24" height="24" rx="3" fill="#ffb547"/></svg>',
  triangle: '<svg viewBox="0 0 40 40"><path d="M20 6 L34 32 L6 32 Z" fill="#ff6fb5"/></svg>',
};
function showScreen(html) {
  playing = false;
  radioEl.hidden = true;
  panel.innerHTML = html;
  screenEl.hidden = false;
  panel.querySelector('button')?.focus({preventScroll: true});
}
function hideScreen() { screenEl.hidden = true; }

function nextUnplayed() {
  const i = LEVELS.findIndex(l => !save.cleared[l.id]);
  return i < 0 ? 0 : i;
}
function showTitle() {
  const any = Object.keys(save.cleared).length > 0;
  showScreen(`
    <p>Military Institute of Science and Technology · Dhaka</p>
    <h1>MIST <em>After Hours</em></h1>
    <p class="lead">Locked on campus at night. Change your robot's shape to open the way out.</p>
    <div class="trio">
      <div>${SHAPE_SVG.circle}<span>Circle rolls through vents</span></div>
      <div>${SHAPE_SVG.square}<span>Square holds plates, pushes crates</span></div>
      <div>${SHAPE_SVG.triangle}<span>Triangle turns mirrors</span></div>
    </div>
    <div class="row">
      <button class="primary" data-act="play" type="button">${any ? 'Continue' : 'Start'}</button>
      <button class="secondary" data-act="levels" type="button">Nights</button>
      <button class="secondary" data-act="credits" type="button">Credits</button>
    </div>
    <p style="margin-top:14px;font-size:.78rem">A SHAPE UP puzzle for AI Browser Game Jam 6 · 3 short nights · about 5 minutes</p>`);
}
function showLevels() {
  const items = LEVELS.map((l, i) => {
    const done = save.cleared[l.id];
    const open = i === 0 || save.cleared[LEVELS[i - 1].id] || done;
    const note = done ? `Best: ${done.moves} moves · ${fmt(done.time)}` : open ? 'Not cleared yet' : 'Locked';
    return `<button class="level-btn" data-level="${i}" type="button" ${open ? '' : 'disabled'}>
      <span><b>Night ${l.id} · ${l.title}</b><br><small>${l.place} · ${l.time}</small></span><small>${note}</small></button>`;
  }).join('');
  showScreen(`<h2>Nights</h2><div class="levels">${items}</div>
    <div class="row"><button class="secondary" data-act="title" type="button">Back</button></div>`);
}
function showCredits() {
  showScreen(`<h2>Credits</h2>
    <div class="credits">
      <h3>Made by</h3>
      <p>Swagata Mallick, Computer Science and Engineering, MIST, Dhaka.</p>
      <h3>AI tools used</h3>
      <p>Claude (Anthropic) helped write the game code, the level design and its automated tests, the shapes and scenes drawn in code on canvas, and the sound effects synthesized in code with the Web Audio API.</p>
      <p>No AI-generated image or audio files are used. Every picture is drawn by the game code; every sound is made in the browser.</p>
      <h3>Setting</h3>
      <p>Architecture inspired by public references of MIST, Dhaka. Puzzle layouts are fictional.</p>
      <p>Reference photos studied for the drawings (not included in the game):
        Academic Tower Two by Sajid86, Wikimedia Commons, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>;
        MIST Central Library interior by Third Vision Ltd.;
        the MIST academic entrance from a public YouTube video thumbnail.</p>
      <p>Prof. Rafi is a fictional guide.</p>
    </div>
    <div class="row"><button class="secondary" data-act="title" type="button">Back</button></div>`);
}
function showCleared(result, best) {
  const l = level();
  const last = levelIndex === LEVELS.length - 1;
  if (last) { showFinal(); return; }
  showScreen(`<p>${l.place} · ${l.time}</p>
    <h2>Night ${l.id} cleared</h2>
    <div class="result"><div><b>${result.moves}</b>moves</div><div><b>${fmt(result.time)}</b>time</div></div>
    <p>${best ? 'New best on this device.' : `Best on this device: ${save.cleared[l.id].moves} moves.`}</p>
    <div class="row">
      <button class="primary" data-act="next" type="button">Next night</button>
      <button class="secondary" data-act="replay" type="button">Replay</button>
      <button class="secondary" data-act="title" type="button">Menu</button>
    </div>`);
}
function showFinal() {
  const done = runStats.filter(Boolean);
  const moves = done.reduce((a, r) => a + r.moves, 0);
  const time = done.reduce((a, r) => a + r.time, 0);
  const full = done.length === LEVELS.length;
  showScreen(`<p>${level().place} · ${level().time}</p>
    <h2>You made it out!</h2>
    <p class="lead">The entrance doors slide open. Prof. Rafi signs off: "See you in class at 8. Don't be late."</p>
    ${full ? `<div class="result"><div><b>${moves}</b>moves, all nights</div><div><b>${fmt(time)}</b>total time</div></div>` : ''}
    <div class="row">
      <button class="primary" data-act="levels" type="button">Play a night again</button>
      <button class="secondary" data-act="credits" type="button">Credits</button>
    </div>`);
}
panel.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const act = b.dataset.act;
  if (b.dataset.level) { startLevel(Number(b.dataset.level)); return; }
  if (act === 'play') startLevel(nextUnplayed());
  else if (act === 'levels') showLevels();
  else if (act === 'credits') showCredits();
  else if (act === 'title') showTitle();
  else if (act === 'next') startLevel(Math.min(levelIndex + 1, LEVELS.length - 1));
  else if (act === 'replay') startLevel(levelIndex);
});

// ---------- Input ----------
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
};
addEventListener('keydown', e => {
  if (!radioEl.hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); advanceRadio(); return; }
  if (!screenEl.hidden) return;
  if (KEYS[e.key]) { e.preventDefault(); tryMove(KEYS[e.key]); return; }
  if (e.key === '1' || e.key === '2' || e.key === '3') { tryShape(SHAPES[Number(e.key) - 1]); return; }
  if (e.key === 'q' || e.key === 'e') {
    const i = SHAPES.indexOf(state?.robot.shape);
    tryShape(SHAPES[(i + (e.key === 'e' ? 1 : 2)) % 3]);
    return;
  }
  if (e.key === 'z' || e.key === 'Z' || e.key === 'u' || e.key === 'Backspace') { e.preventDefault(); undo(); return; }
  if (e.key === 'r' || e.key === 'R') { restart(); return; }
  if (e.key === 'Escape') showTitle();
});
for (const b of document.querySelectorAll('.pad button')) b.addEventListener('click', () => tryMove(b.dataset.dir));
for (const b of document.querySelectorAll('.shape')) b.addEventListener('click', () => tryShape(b.dataset.shape));
$('undo').addEventListener('click', undo);
$('restart').addEventListener('click', restart);
$('menu').addEventListener('click', showTitle);
$('sound').addEventListener('click', () => { save.sound = !save.sound; writeSave(); updateHud(); if (save.sound) sfx.move(); });

// Swipe anywhere on the board, or tap a tile to step toward it.
let pointerStart = null;
board.addEventListener('pointerdown', e => { pointerStart = {x: e.clientX, y: e.clientY}; });
board.addEventListener('pointerup', e => {
  if (!pointerStart) return;
  const dx = e.clientX - pointerStart.x;
  const dy = e.clientY - pointerStart.y;
  pointerStart = null;
  if (Math.hypot(dx, dy) > 24) { tryMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); return; }
  const r = board.getBoundingClientRect();
  const tx = (e.clientX - r.left) / tile + crop.l - state.robot.x - 0.5;
  const ty = (e.clientY - r.top) / tile + crop.t - state.robot.y - 0.5;
  if (Math.abs(tx) < 0.5 && Math.abs(ty) < 0.5) return;
  tryMove(Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 'right' : 'left') : (ty > 0 ? 'down' : 'up'));
});

// ---------- Layout ----------
let tile = 48;
let dpr = 1;
// Trim the outer ring of plain wall so the board can use more of a small screen.
let crop = {l: 0, r: 0, t: 0, b: 0};
function edgeCrop() {
  const plain = cells => cells.every(t => t === '#');
  const col = x => state.tiles.map(row => row[x]);
  const c = 0.55;
  return {
    l: plain(col(0)) ? c : 0,
    r: plain(col(state.w - 1)) ? c : 0,
    t: plain(state.tiles[0]) ? c : 0,
    b: plain(state.tiles[state.h - 1]) ? c : 0,
  };
}
function resize() {
  if (!state) return;
  crop = edgeCrop();
  const visW = state.w - crop.l - crop.r;
  const visH = state.h - crop.t - crop.b;
  const w = stage.clientWidth - 4;
  const h = stage.clientHeight - 4;
  tile = Math.max(18, Math.min(76, Math.floor(Math.min(w / visW, h / visH))));
  dpr = Math.min(3, window.devicePixelRatio || 1);
  board.style.width = `${Math.round(tile * visW)}px`;
  board.style.height = `${Math.round(tile * visH)}px`;
  board.width = Math.round(tile * visW * dpr);
  board.height = Math.round(tile * visH * dpr);
}
addEventListener('resize', () => { resize(); paintScenery(); });
new ResizeObserver(() => { resize(); paintScenery(); }).observe(stage);

// ---------- Drawing ----------
const ease = t => 1 - (1 - t) ** 3;
function robotT(now) { return Math.min(1, (now - anim.robot.t0) / anim.robot.dur); }
function displayX(now) { const a = anim.robot; return a.fx + (a.tx - a.fx) * ease(robotT(now)); }
function displayY(now) { const a = anim.robot; return a.fy + (a.ty - a.fy) * ease(robotT(now)); }
const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000 / 1000;

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloor(p, x, y, T) {
  const X = x * T;
  const Y = y * T;
  ctx.fillStyle = (x + y) % 2 ? p.floorA : p.floorB;
  ctx.fillRect(X, Y, T, T);
  if (p.name === 'library') {
    // polished tiles: a soft diagonal gloss and fine joints
    ctx.fillStyle = 'rgba(255,240,215,.06)';
    ctx.beginPath(); ctx.moveTo(X, Y + T * 0.7); ctx.lineTo(X + T * 0.7, Y); ctx.lineTo(X + T, Y); ctx.lineTo(X, Y + T); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
  } else if (p.name === 'tower') {
    ctx.strokeStyle = 'rgba(255,255,255,.05)';
    ctx.lineWidth = 1;
    ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
    ctx.beginPath(); ctx.moveTo(X + T / 2, Y); ctx.lineTo(X + T / 2, Y + T); ctx.stroke();
  } else if (p.name === 'entrance') {
    // brick paving in a running bond
    ctx.strokeStyle = 'rgba(0,0,0,.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X, Y + (T * i) / 4); ctx.lineTo(X + T, Y + (T * i) / 4); ctx.stroke(); }
    for (let i = 0; i < 4; i++) {
      const off = i % 2 ? T * 0.25 : T * 0.75;
      ctx.beginPath(); ctx.moveTo(X + off, Y + (T * i) / 4); ctx.lineTo(X + off, Y + (T * (i + 1)) / 4); ctx.stroke();
    }
  }
}

const solidTile = t => t === '#' || t === 'o' || t === 'L';
function drawWall(p, x, y, T) {
  const X = x * T;
  const Y = y * T;
  const below = tileAt(state, x, y + 1);
  const face = !solidTile(below) && y + 1 < state.h;
  // dark rooftop: clearly not floor
  ctx.fillStyle = p.roof;
  ctx.fillRect(X, Y, T, T);
  ctx.strokeStyle = 'rgba(255,255,255,.035)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -1; i < 3; i++) { ctx.moveTo(X + i * T * 0.5, Y + T); ctx.lineTo(X + (i + 1) * T * 0.5, Y); }
  ctx.stroke();
  // light rims where the wall meets walkable floor
  ctx.fillStyle = p.rim;
  const rim = Math.max(2, T * 0.06);
  if (!solidTile(tileAt(state, x, y - 1)) && y > 0) ctx.fillRect(X, Y, T, rim);
  if (!solidTile(tileAt(state, x - 1, y)) && x > 0) ctx.fillRect(X, Y, rim, T);
  if (!solidTile(tileAt(state, x + 1, y)) && x + 1 < state.w) ctx.fillRect(X + T - rim, Y, rim, T);
  if (!face) return;
  // the front face of the wall, seen from above
  const fy = Y + T * 0.45;
  const fh = T * 0.55;
  ctx.fillStyle = p.face;
  ctx.fillRect(X, fy, T, fh);
  ctx.fillStyle = p.rim;
  ctx.fillRect(X, fy, T, rim * 0.7);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(X, Y + T - 2, T, 2);
  const r = hash(x, y);
  if (p.name === 'library') {
    const above = tileAt(state, x, y - 1);
    if (!solidTile(above) && y > 0) {
      // a mezzanine edge: timber slab with a glass balustrade and timber handrail
      ctx.fillStyle = 'rgba(170,220,240,.28)';
      ctx.fillRect(X, fy - fh * 0.55, T, fh * 0.55);
      ctx.fillStyle = '#e0a265';
      ctx.fillRect(X, fy - fh * 0.6, T, Math.max(2, T * 0.06));
      ctx.fillRect(X + T * 0.45, fy - fh * 0.6, Math.max(1.5, T * 0.04), fh * 0.6);
      return;
    }
    if (x === state.w - 1 || x === 0) {
      // the glass curtain wall
      ctx.fillStyle = '#132644';
      ctx.fillRect(X, fy, T, fh);
      ctx.fillStyle = '#0a0f1c';
      ctx.fillRect(X + T * 0.48, fy, T * 0.05, fh);
      return;
    }
    const colors = ['#b3473b', '#3f7a5a', '#c99a3d', '#4f5fa8', '#8a4f8f', '#e6dccb'];
    let bx = X + T * 0.08;
    let i = 0;
    ctx.fillStyle = '#2e1b10';
    ctx.fillRect(X + T * 0.04, fy + fh * 0.08, T * 0.92, fh * 0.84);
    while (bx < X + T * 0.9) {
      const bw = T * (0.07 + hash(x * 7 + i, y) * 0.06);
      ctx.fillStyle = colors[Math.floor(hash(x + i, y * 3) * colors.length)];
      const bh = fh * (0.5 + hash(i, x) * 0.2);
      ctx.fillRect(bx, fy + fh * 0.86 - bh, bw, bh);
      bx += bw + 1;
      i++;
    }
  } else {
    // white stone with a dark glass ribbon window, sometimes lit, and an AC unit on the ledge
    ctx.fillStyle = 'rgba(40,46,60,.25)';
    ctx.fillRect(X + T * 0.5, fy, 1, fh);
    ctx.fillStyle = '#152131';
    ctx.fillRect(X, fy + fh * 0.22, T, fh * 0.38);
    if (r > 0.62) {
      ctx.fillStyle = r > 0.82 ? 'rgba(255,214,140,.85)' : 'rgba(190,214,255,.6)';
      ctx.fillRect(X + T * 0.2, fy + fh * 0.27, T * 0.32, fh * 0.28);
    }
    ctx.fillStyle = '#e4e7ec';
    ctx.fillRect(X, fy + fh * 0.62, T, Math.max(1.5, fh * 0.08));
    if (hash(y, x) > 0.6) {
      ctx.fillStyle = '#f2f4f7';
      ctx.fillRect(X + T * 0.62, fy + fh * 0.7, T * 0.22, fh * 0.18);
    }
  }
}

function drawVent(x, y, T) {
  const X = x * T;
  const Y = y * T;
  ctx.fillStyle = '#0c1222';
  ctx.fillRect(X, Y, T, T);
  ctx.fillStyle = '#3a4566';
  rr(X + T * 0.08, Y + T * 0.2, T * 0.84, T * 0.6, T * 0.08); ctx.fill();
  ctx.fillStyle = '#0b0f1c';
  for (let i = 0; i < 4; i++) ctx.fillRect(X + T * 0.14, Y + T * (0.27 + i * 0.13), T * 0.72, T * 0.06);
}

function drawPlate(t, x, y, T, pressed, now) {
  const X = x * T;
  const Y = y * T;
  const c = GROUP_COLOR[t];
  ctx.fillStyle = pressed ? c : 'rgba(0,0,0,.45)';
  ctx.globalAlpha = pressed ? 0.35 : 1;
  rr(X + T * 0.14, Y + T * 0.14, T * 0.72, T * 0.72, T * 0.12); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = c;
  ctx.lineWidth = Math.max(2, T * 0.07);
  ctx.globalAlpha = pressed ? 1 : 0.7 + 0.3 * Math.sin(now / 300);
  rr(X + T * 0.16, Y + T * 0.16, T * 0.68, T * 0.68, T * 0.1); ctx.stroke();
  // a small weight mark: "press here"
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(X + T * 0.5, Y + T * 0.66);
  ctx.lineTo(X + T * 0.36, Y + T * 0.46);
  ctx.lineTo(X + T * 0.64, Y + T * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(X + T * 0.44, Y + T * 0.3, T * 0.12, T * 0.17);
  ctx.globalAlpha = 1;
}

function drawDoor(t, x, y, T, open) {
  const X = x * T;
  const Y = y * T;
  const c = t === 'X' ? (open ? '#5ef0a0' : '#ff5a6a') : GROUP_COLOR[t];
  ctx.fillStyle = '#10172b';
  ctx.fillRect(X, Y, T, T);
  ctx.fillStyle = c;
  ctx.fillRect(X, Y, T * 0.1, T);
  ctx.fillRect(X + T * 0.9, Y, T * 0.1, T);
  if (!open) {
    ctx.fillStyle = '#56617f';
    for (let i = 0; i < 4; i++) ctx.fillRect(X + T * (0.18 + i * 0.18), Y + T * 0.04, T * 0.07, T * 0.92);
    ctx.fillStyle = c;
    ctx.fillRect(X + T * 0.1, Y + T * 0.44, T * 0.8, T * 0.1);
  } else {
    ctx.fillStyle = 'rgba(94,240,160,.08)';
    ctx.fillRect(X + T * 0.1, Y, T * 0.8, T);
  }
}

function drawExit(x, y, T, now) {
  const X = x * T;
  const Y = y * T;
  const g = ctx.createRadialGradient(X + T / 2, Y + T / 2, 2, X + T / 2, Y + T / 2, T * 0.9);
  g.addColorStop(0, 'rgba(94,240,160,.55)');
  g.addColorStop(1, 'rgba(94,240,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(X - T * 0.4, Y - T * 0.4, T * 1.8, T * 1.8);
  ctx.fillStyle = '#0f3b27';
  rr(X + T * 0.12, Y + T * 0.3, T * 0.76, T * 0.4, T * 0.06); ctx.fill();
  ctx.fillStyle = `rgba(94,240,160,${0.8 + 0.2 * Math.sin(now / 250)})`;
  ctx.font = `800 ${Math.round(T * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', X + T / 2, Y + T / 2 + 1);
}

function drawCrate(cx, cy, T) {
  const X = cx * T;
  const Y = cy * T;
  const m = T * 0.1;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(X + m + 3, Y + m + 4, T - m * 2, T - m * 2);
  ctx.fillStyle = '#8a5a32';
  ctx.fillRect(X + m, Y + m, T - m * 2, T - m * 2);
  ctx.strokeStyle = '#5c3a1e';
  ctx.lineWidth = Math.max(2, T * 0.06);
  ctx.strokeRect(X + m, Y + m, T - m * 2, T - m * 2);
  ctx.beginPath();
  ctx.moveTo(X + m, Y + m); ctx.lineTo(X + T - m, Y + T - m);
  ctx.moveTo(X + T - m, Y + m); ctx.lineTo(X + m, Y + T - m);
  ctx.stroke();
  ctx.fillStyle = '#e8d3a8';
  ctx.font = `700 ${Math.round(T * 0.17)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LAB', X + T / 2, Y + T / 2);
}

function drawMirror(k, x, y, T, now) {
  const target = state.mirrors[k] === '/' ? -45 : 45;
  let a = anim.mirrors[k] ?? target;
  if (a !== target) {
    a += (target - a) * 0.25;
    if (Math.abs(target - a) < 0.5) a = target;
    anim.mirrors[k] = a;
  }
  const X = (x + 0.5) * T;
  const Y = (y + 0.5) * T;
  ctx.fillStyle = '#2a3354';
  ctx.beginPath(); ctx.arc(X, Y, T * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#46527c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.translate(X, Y);
  ctx.rotate((a * Math.PI) / 180);
  const len = T * 0.84;
  ctx.fillStyle = '#9fb3d9';
  ctx.fillRect(-len / 2, -T * 0.06, len, T * 0.12);
  ctx.fillStyle = `rgba(220,245,255,${0.7 + 0.2 * Math.sin(now / 400 + x)})`;
  ctx.fillRect(-len / 2, -T * 0.06, len, T * 0.04);
  ctx.restore();
  ctx.fillStyle = '#ff6fb5';
  ctx.beginPath(); ctx.arc(X, Y, T * 0.07, 0, Math.PI * 2); ctx.fill();
}

function drawEmitter(e, T) {
  const X = e.x * T;
  const Y = e.y * T;
  ctx.fillStyle = '#20263d';
  rr(X + T * 0.12, Y + T * 0.12, T * 0.76, T * 0.76, T * 0.12); ctx.fill();
  const [dx, dy] = DIRS[e.dir];
  ctx.fillStyle = '#ff5a6a';
  ctx.beginPath(); ctx.arc(X + T / 2 + dx * T * 0.28, Y + T / 2 + dy * T * 0.28, T * 0.12, 0, Math.PI * 2); ctx.fill();
}

function drawSensor(x, y, T, lit, now) {
  const X = (x + 0.5) * T;
  const Y = (y + 0.5) * T;
  ctx.fillStyle = '#141a2e';
  ctx.beginPath(); ctx.arc(X, Y, T * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = lit ? '#5ef0a0' : '#ff5a6a';
  ctx.lineWidth = Math.max(2, T * 0.07);
  ctx.beginPath(); ctx.arc(X, Y, T * 0.24, 0, Math.PI * 2); ctx.stroke();
  if (lit) {
    ctx.fillStyle = `rgba(94,240,160,${0.6 + 0.3 * Math.sin(now / 150)})`;
    ctx.beginPath(); ctx.arc(X, Y, T * 0.13, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBeams(T, now) {
  for (const pts of state.beams) {
    if (pts.length < 2) continue;
    const path = () => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        const X = (px + 0.5) * T;
        const Y = (py + 0.5) * T;
        if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      });
    };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(255,70,90,${0.28 + 0.08 * Math.sin(now / 90)})`;
    ctx.lineWidth = T * 0.26;
    path(); ctx.stroke();
    ctx.strokeStyle = '#ff5a6a';
    ctx.lineWidth = T * 0.09;
    path(); ctx.stroke();
    ctx.strokeStyle = '#ffe3e6';
    ctx.lineWidth = Math.max(1, T * 0.03);
    path(); ctx.stroke();
    ctx.restore();
  }
}

function drawRobot(T, now) {
  let x = displayX(now);
  let y = displayY(now);
  const b = (now - anim.bump.t0) / 160;
  if (b >= 0 && b < 1) {
    const k = Math.sin(b * Math.PI) * 0.18;
    x += anim.bump.dx * k;
    y += anim.bump.dy * k;
  }
  const X = (x + 0.5) * T;
  const Y = (y + 0.5) * T;
  const shape = state.robot.shape;
  const m = Math.min(1, (now - anim.morph) / 260);
  const scale = m < 1 ? 0.6 + 0.4 * ease(m) + Math.sin(m * Math.PI) * 0.12 : 1;
  const bob = Math.sin(now / 260) * T * 0.02;
  const r = T * 0.37 * scale;
  const col = SHAPE_COLOR[shape];
  // glow
  const g = ctx.createRadialGradient(X, Y, r * 0.3, X, Y, r * 2.2);
  g.addColorStop(0, col + '55');
  g.addColorStop(1, col + '00');
  ctx.fillStyle = g;
  ctx.fillRect(X - r * 2.4, Y - r * 2.4, r * 4.8, r * 4.8);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(X, Y + r * 0.95, r * 0.8, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(X, Y + bob);
  const body = ctx.createLinearGradient(0, -r, 0, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, col);
  body.addColorStop(1, shadeOf(shape));
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(10,14,30,.7)';
  ctx.lineWidth = Math.max(1.5, T * 0.04);
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(0, 0, r, 0, Math.PI * 2);
  else if (shape === 'square') { rr(-r * 0.92, -r * 0.92, r * 1.84, r * 1.84, r * 0.2); }
  else {
    // the triangle points the way it is facing, toward the mirror it will turn
    const ang = {up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0}[facing];
    for (let i = 0; i < 3; i++) {
      const a = ang + (i * 2 * Math.PI) / 3;
      const px = Math.cos(a) * r * 1.12;
      const py = Math.sin(a) * r * 1.12;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // antenna
  ctx.strokeStyle = '#d9e2ff'; ctx.lineWidth = Math.max(1, T * 0.03);
  ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, -r * 1.25); ctx.stroke();
  ctx.fillStyle = Math.floor(now / 500) % 2 ? '#5ef0a0' : '#1f6b45';
  ctx.beginPath(); ctx.arc(0, -r * 1.3, T * 0.045, 0, Math.PI * 2); ctx.fill();
  // eyes look the way it moves
  const [fx, fy] = DIRS[facing];
  const ex = fx * r * 0.18;
  const ey = fy * r * 0.12;
  const blink = Math.floor(now / 2600) % 5 === 0 && (now % 2600) < 120;
  ctx.fillStyle = '#0b1020';
  rr(-r * 0.6, -r * 0.34, r * 1.2, r * 0.5, r * 0.2); ctx.fill();
  ctx.fillStyle = '#bff7ff';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.26 + ex, -r * 0.09 + ey, r * 0.11, blink ? r * 0.02 : r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function shadeOf(shape) { return {circle: '#1a6f8c', square: '#a86414', triangle: '#a3336d'}[shape]; }

function drawDarkness(T, now) {
  const X = (displayX(now) + 0.5) * T;
  const Y = (displayY(now) + 0.5) * T;
  const g = ctx.createRadialGradient(X, Y, T * 1.6, X, Y, T * 7);
  g.addColorStop(0, 'rgba(4,6,16,0)');
  g.addColorStop(1, 'rgba(4,6,16,.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, state.w * T, state.h * T);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (playing && !document.hidden) {
    elapsed += Math.min(250, now - (lastTick || now));
    if (Math.floor(elapsed / 1000) !== frame.sec) { frame.sec = Math.floor(elapsed / 1000); $('clock').textContent = fmt(elapsed); }
  }
  lastTick = now;
  if (!state) return;
  const T = tile;
  const p = PALETTES[level().scene] || PALETTES.tower;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, board.width, board.height);
  ctx.setTransform(dpr, 0, 0, dpr, -crop.l * T * dpr, -crop.t * T * dpr);
  const pressedPlates = new Set();
  for (const k of state.crates) pressedPlates.add(k);
  if (state.robot.shape === 'square') pressedPlates.add(K(state.robot.x, state.robot.y));
  // floor layer
  for (let y = 0; y < state.h; y++) for (let x = 0; x < state.w; x++) {
    const t = state.tiles[y][x];
    if (t === '#' || t === 'o' || t === 'L') continue;
    drawFloor(p, x, y, T);
    if (t === '=') drawVent(x, y, T);
    else if (t === 'a' || t === 'b') drawPlate(t, x, y, T, pressedPlates.has(K(x, y)), now);
    else if (t === 'A' || t === 'B' || t === 'X') drawDoor(t, x, y, T, state.open.has(K(x, y)));
  }
  // walls and wall fittings
  for (let y = 0; y < state.h; y++) for (let x = 0; x < state.w; x++) {
    const t = state.tiles[y][x];
    if (solidTile(t)) drawWall(p, x, y, T);
    if (t === 'o') drawSensor(x, y, T, state.lit.has(K(x, y)), now);
  }
  for (const e of state.emitters) drawEmitter(e, T);
  for (const k of Object.keys(state.mirrors)) { const [x, y] = k.split(',').map(Number); drawMirror(k, x, y, T, now); }
  // crates (the pushed one slides)
  for (const k of state.crates) {
    let [cx, cy] = k.split(',').map(Number);
    const c = anim.crate;
    if (c && c.to[0] === cx && c.to[1] === cy) {
      const t = Math.min(1, (now - c.t0) / 120);
      cx = c.from[0] + (cx - c.from[0]) * ease(t);
      cy = c.from[1] + (cy - c.from[1]) * ease(t);
    }
    drawCrate(cx, cy, T);
  }
  drawDarkness(T, now);
  for (let y = 0; y < state.h; y++) for (let x = 0; x < state.w; x++) if (state.tiles[y][x] === 'E') drawExit(x, y, T, now);
  drawBeams(T, now);
  drawRobot(T, now);
  if (anim.winAt) {
    const t = Math.min(1, (now - anim.winAt) / 800);
    ctx.fillStyle = `rgba(94,240,160,${0.25 * Math.sin(t * Math.PI)})`;
    ctx.fillRect(0, 0, state.w * T, state.h * T);
  }
}

// ---------- Boot ----------
drawRafi();
state = parseLevel(LEVELS[0]);
resize();
paintScenery();
updateHud();
showTitle();
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { lastTick = performance.now(); });

// Test hooks for the automated playtest (harmless in normal play).
window.__afterHours = {
  get state() { return state; },
  get playing() { return playing; },
  move: tryMove,
  shape: tryShape,
  start: i => startLevel(i),
  radio: advanceRadio,
};
