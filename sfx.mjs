import { RADIO_LINES } from './radio-lines.mjs';

// Live battle effects plus short audio clips for radio and applause.
let ac = null, master = null, noiseBuf = null, enabled = true;
let radioBuffer, radioLoad, radioSource, radioRequest;
let applause;
const last = {};
// The standalone web build ships only audio with a known license: no recorded radio voice or applause.
const webBuild = document.documentElement.dataset.platform !== 'reddit';

function ensure() {
  if (!ac) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = 0.55;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return true;
}

export function setSfx(on) {
  enabled = on;
  if (on) ensure();
  else { setAmbience(null); stopRadio(); stopVictoryClaps(); }
  if (master) master.gain.setTargetAtTime(on ? .55 : 0, ac.currentTime, .012);
}
function applausePlayer() {
  if (webBuild) return null;
  if (!applause) {
    applause = new Audio(new URL('./assets/victory-applause.mp3', import.meta.url));
    applause.preload = 'auto';
    applause.volume = 1;
  }
  return applause;
}

export function unlockSfx() {
  if (enabled) {
    ensure();
    applausePlayer();
  }
}

export function playVictoryClaps() {
  if (!enabled || document.hidden) return;
  const player = applausePlayer();
  if (!player) { sfx('clap'); return; }
  player.currentTime = 0;
  player.play().catch(error => {
    if (error.name !== 'AbortError' && !document.hidden) sfx('clap');
  });
}

export function stopVictoryClaps() { applause?.pause(); }

// One short local audio file keeps radio calls available inside the Reddit webview.
export function loadRadio() {
  if (webBuild || !enabled || radioBuffer || !ensure()) return;
  if (radioLoad) return radioLoad;
  radioLoad = fetch(new URL('./assets/squad-radio.mp3', import.meta.url))
    .then(response => {
      if (!response.ok) throw new Error('Squad radio unavailable');
      return response.arrayBuffer();
    })
    .then(bytes => ac.decodeAudioData(bytes))
    .then(buffer => { radioBuffer = buffer; })
    .catch(() => {})
    .finally(() => { radioLoad = null; });
  return radioLoad;
}
export async function playRadio(key) {
  if (webBuild || !enabled || document.hidden || radioRequest || radioSource || !ensure()) return;
  const [offset, duration] = RADIO_LINES[key] ?? [];
  if (offset === undefined) return;
  const request = {};
  radioRequest = request;
  try {
    await loadRadio();
    if (radioRequest !== request || !radioBuffer) return;
    if (ac.state === 'suspended') await ac.resume().catch(() => {});
    if (radioRequest !== request || ac.state !== 'running') return;
    startRadio(offset, duration);
  } finally {
    if (radioRequest === request) radioRequest = null;
  }
}

function startRadio(offset, duration) {
  const source = ac.createBufferSource(), gain = ac.createGain();
  source.buffer = radioBuffer;
  gain.gain.value = 1.15;
  source.connect(gain);
  gain.connect(master);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    if (radioSource === source) radioSource = null;
  };
  radioSource = source;
  source.start(0, offset, duration);
}
export function stopRadio() {
  radioRequest = null;
  radioSource?.stop();
  radioSource = null;
}

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.2, vol = 0.2, delay = 0, attack = 0.005, filter = null }) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, attack, vol, dur);
  let node = o;
  if (filter) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
  node.connect(g); g.connect(master);
  o.start(t); o.stop(t + attack + dur + 0.05);
}

function noise({ dur = 0.3, vol = 0.2, delay = 0, type = 'lowpass', f0 = 2000, f1 = f0, q = 0.8, attack = 0.003 }) {
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  env(g, t, attack, vol, dur);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t, Math.random()); s.stop(t + attack + dur + 0.05);
}

// Every defender has their own attack sound...
function attack(type) {
  switch (type) {
    case 0: // Fahim · pulse shot
      tone({ type: 'sawtooth', f0: 1500, f1: 420, dur: 0.09, vol: 0.04, filter: 4000 });
      noise({ dur: 0.03, vol: 0.03, type: 'highpass', f0: 5000 });
      break;
    case 1: // Tether · web "thwip"
      noise({ dur: 0.12, vol: 0.05, type: 'bandpass', f0: 900, f1: 4200, q: 4 });
      tone({ type: 'triangle', f0: 600, f1: 1300, dur: 0.08, vol: 0.025 });
      break;
    case 2: // Zub · electric crackle
      noise({ dur: 0.07, vol: 0.05, type: 'highpass', f0: 3000 });
      tone({ type: 'square', f0: 2200, f1: 260, dur: 0.08, vol: 0.025, filter: 5000 });
      tone({ type: 'square', f0: 1800, f1: 400, dur: 0.05, vol: 0.02, delay: 0.04, filter: 5000 });
      break;
    case 3: // Mushi · shield whoosh and clang
      noise({ dur: 0.16, vol: 0.06, type: 'bandpass', f0: 300, f1: 1400, q: 1.4 });
      tone({ type: 'square', f0: 620, dur: 0.06, vol: 0.025, delay: 0.1, filter: 3000 });
      tone({ type: 'sine', f0: 1240, dur: 0.18, vol: 0.02, delay: 0.1 });
      break;
    case 4: // Portal · warble
      tone({ type: 'sine', f0: 700, f1: 1500, dur: 0.12, vol: 0.04 });
      tone({ type: 'sine', f0: 710, f1: 1520, dur: 0.12, vol: 0.03 });
      break;
    case 5: // Swag · magic spark
      tone({ type: 'triangle', f0: 1320, f1: 1980, dur: 0.1, vol: 0.03 });
      tone({ type: 'triangle', f0: 1650, f1: 2470, dur: 0.1, vol: 0.02, delay: 0.03 });
      break;
    case 6: // Aj · heavy blaster
      tone({ type: 'sawtooth', f0: 420, f1: 110, dur: 0.14, vol: 0.05, filter: 2200 });
      noise({ dur: 0.1, vol: 0.05, type: 'lowpass', f0: 1800, f1: 300 });
      break;
    default: // Raks · photon laser
      tone({ type: 'square', f0: 2000, f1: 520, dur: 0.1, vol: 0.03, filter: 6000 });
      tone({ type: 'sine', f0: 3900, f1: 1200, dur: 0.1, vol: 0.025 });
  }
}
// ...and their own power sound.
function power(type) {
  switch (type) {
    case 0: // Pulse Beam: charge, then a big beam
      tone({ type: 'sawtooth', f0: 180, f1: 1400, dur: 0.32, vol: 0.07, filter: 3000 });
      noise({ dur: 0.6, vol: 0.14, type: 'bandpass', f0: 2500, f1: 600, q: 0.9, delay: 0.3 });
      tone({ type: 'sine', f0: 110, f1: 55, dur: 0.6, vol: 0.18, delay: 0.3 });
      break;
    case 1: // Web Net: three thwips and an icy shimmer
      [0, 0.08, 0.16].forEach(d => noise({ dur: 0.14, vol: 0.08, type: 'bandpass', f0: 700, f1: 4500, q: 4, delay: d }));
      [2637, 3136, 3951, 4699].forEach((f, i) => tone({ type: 'sine', f0: f, dur: 0.5, vol: 0.025, delay: 0.25 + i * 0.05 }));
      break;
    case 2: // Lightning Storm: crackles and thunder
      [0, 0.09, 0.2, 0.27].forEach(d => noise({ dur: 0.09, vol: 0.13, type: 'highpass', f0: 2500, delay: d }));
      noise({ dur: 1.1, vol: 0.2, type: 'lowpass', f0: 600, f1: 70, delay: 0.15, attack: 0.03 });
      break;
    case 3: // Shield Throw: whoosh and a ringing clang
      noise({ dur: 0.35, vol: 0.12, type: 'bandpass', f0: 250, f1: 1800, q: 1.2 });
      [523, 739, 1067, 1480].forEach((f, i) => tone({ type: i ? 'sine' : 'triangle', f0: f, dur: 0.7, vol: 0.06 / (i + 1), delay: 0.3 }));
      tone({ type: 'sine', f0: 90, f1: 45, dur: 0.3, vol: 0.15, delay: 0.3 });
      break;
    case 4: // Portal: a deep swirling whoosh
      tone({ type: 'sine', f0: 1400, f1: 120, dur: 0.6, vol: 0.09 });
      tone({ type: 'sine', f0: 1420, f1: 125, dur: 0.6, vol: 0.06 });
      noise({ dur: 0.7, vol: 0.1, type: 'bandpass', f0: 3000, f1: 200, q: 2 });
      break;
    case 5: // Chaos Hex: an eerie chord
      [233, 330, 349, 466].forEach((f, i) => tone({ type: 'triangle', f0: f, f1: f * 0.97, dur: 0.9, vol: 0.05, attack: 0.15, delay: i * 0.03 }));
      noise({ dur: 0.8, vol: 0.05, type: 'bandpass', f0: 1200, f1: 4000, q: 6, attack: 0.2 });
      break;
    case 6: // Core Beam: deep charge and a roar
      tone({ type: 'sawtooth', f0: 70, f1: 240, dur: 0.35, vol: 0.09, filter: 1200 });
      noise({ dur: 0.8, vol: 0.18, type: 'lowpass', f0: 3000, f1: 400, delay: 0.32 });
      tone({ type: 'sawtooth', f0: 120, f1: 60, dur: 0.8, vol: 0.08, delay: 0.32, filter: 900 });
      break;
    default: // Photon Blast: a sparkling rise and a bright blast
      [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.07, vol: 0.03, delay: i * 0.045, filter: 6000 }));
      noise({ dur: 0.5, vol: 0.15, type: 'highpass', f0: 1500, f1: 400, delay: 0.25 });
      tone({ type: 'sine', f0: 880, f1: 220, dur: 0.5, vol: 0.1, delay: 0.25 });
  }
}

const DUO_SOUND = {
  'Thunder Beam': [2, 392, 587],
  'Net Wall': [1, 440, 659],
  'Hex Gate': [4, 294, 466],
  'Sky Strike': [7, 523, 784],
};

export function sfx(kind, o = {}) {
  if (!enabled || !ensure()) return;
  const now = performance.now();
  const gap = { shot: 95, hit: 70, orb: 60, kill: 80, shieldHit: 90 }[kind] || 0;
  if (gap && now - (last[kind] ?? -Infinity) < gap) return;
  last[kind] = now;
  switch (kind) {
    case 'pulse':
      tone({ type: 'triangle', f0: 110, f1: 620, dur: .36, vol: .14 });
      noise({ type: 'bandpass', f0: 600, f1: 4500, dur: .38, vol: .1, delay: .12 });
      tone({ f0: 110, f1: 42, dur: .38, vol: .17, delay: .31 });
      break;
    case 'countdown':
      tone({ type: 'triangle', f0: o.second === 1 ? 440 : 330, dur: .1, vol: .11 });
      break;
    case 'go':
      [392, 523, 659].forEach((f0, i) => tone({ type: 'triangle', f0, dur: .2, vol: .12, delay: i * .065 }));
      break;
    case 'relocate':
      noise({type:'bandpass', f0:300, f1:2200, dur:.38, vol:.09});
      [330,495,660].forEach((f0,i)=>tone({type:'triangle',f0,dur:.24,vol:.1,delay:.12+i*.085}));
      break;
    case 'timer':
      tone({ type: 'triangle', f0: o.second <= 2 ? 784 : 587, dur: .095, vol: .07 });
      break;
    case 'stageClear':
      [440, 587, 698, 880].forEach((f0, i) => tone({ type: 'triangle', f0, dur: .32, vol: .11, delay: i * .09 }));
      break;
    case 'twist':
      tone({ type: 'triangle', f0: 650, f1: 180, dur: .27, vol: .11 });
      tone({ f0: 588, f1: 784, dur: .24, vol: .1, delay: .25 });
      break;
    case 'finalWave':
      [0, .23].forEach(delay => tone({ type: 'sawtooth', f0: 130, f1: 72, dur: .34, vol: .14, filter: 750, delay }));
      break;
    case 'shieldHit':
      tone({ type: 'triangle', f0: 1000, f1: 510, dur: .075, vol: .08 });
      if (o.broke) noise({ type: 'highpass', f0: 2300, dur: .22, vol: .14 });
      break;
    case 'droneHit':
      noise({ type: 'bandpass', f0: 3700, f1: 300, dur: .25, vol: .12 });
      tone({ type: 'triangle', f0: 860, f1: 125, dur: .23, vol: .1 });
      break;
    case 'deploy': { // Landing first, then a short confirmation ping.
      const heavy = [3, 6, 7].includes(o.type);
      const base = heavy ? 110 : 160;
      tone({ f0: base, f1: base / 2, dur: .15, vol: .31 });
      noise({ type: 'bandpass', f0: 1900, f1: 450, dur: .11, vol: .13 });
      tone({ type: 'triangle', f0: heavy ? 523 : 659, dur: .12, vol: .16, delay: .055 });
      tone({ type: 'sine', f0: heavy ? 659 : 880, dur: .16, vol: .095, delay: .105 });
      break;
    }
    case 'shot': attack(o.type || 0); break;
    case 'hit':
      noise({ dur: o.boss ? 0.12 : 0.06, vol: o.boss ? 0.1 : 0.05, type: 'highpass', f0: 1800 });
      if (o.boss) tone({ type: 'square', f0: 140, f1: 90, dur: 0.1, vol: 0.06, filter: 900 });
      break;
    case 'kill': {
      const big = o.type >= 4;
      noise({ dur: big ? 0.9 : 0.45, vol: big ? 0.32 : 0.2, type: 'lowpass', f0: big ? 2200 : 1600, f1: 120 });
      tone({ type: 'sine', f0: big ? 110 : 150, f1: 35, dur: big ? 0.6 : 0.3, vol: big ? 0.35 : 0.22 });
      if ((o.combo || 0) >= 3) tone({ type: 'triangle', f0: 600 + Math.min(8, o.combo) * 90, dur: 0.12, vol: 0.06, delay: 0.05 });
      break;
    }
    case 'poof': noise({ dur: 0.3, vol: 0.08, type: 'bandpass', f0: 3000, f1: 800, q: 2 }); break;
    case 'orb':
      tone({ type: 'sine', f0: o.type ? 1047 : 880, dur: 0.1, vol: 0.09 });
      tone({ type: 'sine', f0: o.type ? 1568 : 1319, dur: 0.16, vol: 0.08, delay: 0.07 });
      break;
    case 'drone':
      tone({ type: 'sawtooth', f0: 300, f1: 1400, dur: 0.35, vol: 0.08, filter: 3000 });
      noise({ dur: 0.4, vol: 0.1, type: 'bandpass', f0: 800, f1: 4000, q: 1 });
      break;
    case 'heroLost':
      tone({ type: 'sawtooth', f0: 500, f1: 90, dur: 0.45, vol: 0.09, filter: 1500 });
      noise({ dur: 0.35, vol: 0.12, type: 'lowpass', f0: 1200, f1: 200 });
      break;
    case 'sell': tone({ type: 'triangle', f0: 900, f1: 500, dur: 0.15, vol: 0.06 }); break;
    case 'power':
      noise({ type: 'bandpass', f0: 500, f1: 2550, dur: .22, vol: .14 });
      tone({ type: 'triangle', f0: 150, f1: 52, dur: .20, vol: .23 });
      tone({ type: 'sine', f0: 640, f1: 1450, dur: .21, vol: .10, delay: .045 });
      power(o.type ?? 0);
      break;
    case 'duo': {
      const [type, low, high] = DUO_SOUND[o.name] ?? DUO_SOUND['Thunder Beam'];
      tone({ type: 'triangle', f0: low, dur: .16, vol: .13 });
      tone({ type: 'triangle', f0: high, dur: .22, vol: .14, delay: .065 });
      tone({ f0: 150, f1: 50, dur: .26, vol: .2, delay: .11 });
      power(type);
      break;
    }
    case 'fly':
      noise({ dur: 0.6, vol: 0.12, type: 'bandpass', f0: 300, f1: 3000, q: 0.9 });
      tone({ type: 'triangle', f0: 200, f1: 700, dur: 0.5, vol: 0.06 });
      break;
    case 'stone':
      [0, 1, 2, 3].forEach(i => tone({ type: 'sine', f0: [988, 1319, 1568, 1976][i], dur: 0.25, vol: 0.06, delay: i * 0.06 }));
      break;
    case 'wave': case 'warn':
      for (let i = 0; i < 3; i++) {
        tone({ type: 'square', f0: 620, dur: 0.14, vol: 0.07, delay: i * 0.32, filter: 2000 });
        tone({ type: 'square', f0: 830, dur: 0.14, vol: 0.07, delay: i * 0.32 + 0.16, filter: 2000 });
      }
      break;
    case 'blip':
      tone({ type: 'triangle', f0: 380, f1: 475, dur: .07, vol: .05 });
      break;
    case 'meteorWarn':
      tone({ type: 'sine', f0: 1400, f1: 300, dur: 1.2, vol: 0.05 });
      break;
    case 'meteor':
      noise({ dur: 0.9, vol: 0.3, type: 'lowpass', f0: 2200, f1: 80, q: 0.8 });
      tone({ type: 'sine', f0: 90, f1: 30, dur: 0.6, vol: 0.25 });
      break;
    case 'lucky':
      [0, 0.06, 0.12, 0.18].forEach((d, i) => tone({ type: 'triangle', f0: 880 * (1 + i * 0.25), dur: 0.14, vol: 0.06, delay: d }));
      break;
    case 'lightning':
      noise({ dur: 0.7, vol: 0.22, type: 'lowpass', f0: 4000, f1: 200, q: 0.7 });
      tone({ type: 'sawtooth', f0: 1200, f1: 60, dur: 0.35, vol: 0.08 });
      break;
    case 'gold':
      [0, 0.07, 0.14].forEach((d, i) => tone({ type: 'triangle', f0: 1046 * (1 + i * 0.26), dur: 0.18, vol: 0.07, delay: d }));
      break;
    case 'level':
      [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.18, vol: 0.08, delay: i * 0.09 }));
      break;
    case 'boss':
      tone({ type: 'sawtooth', f0: 70, f1: 38, dur: 1.6, vol: 0.28, filter: 500, attack: 0.15 });
      tone({ type: 'sawtooth', f0: 105, f1: 55, dur: 1.4, vol: 0.14, filter: 700, attack: 0.15 });
      noise({ dur: 1.8, vol: 0.2, type: 'lowpass', f0: 400, f1: 80, attack: 0.2 });
      break;
    case 'blast':
      noise({ dur: 1.4, vol: 0.4, type: 'lowpass', f0: 3000, f1: 90 });
      tone({ type: 'sine', f0: 90, f1: 28, dur: 1.0, vol: 0.45 });
      break;
    case 'bossDown':
      noise({ dur: 2.2, vol: 0.45, type: 'lowpass', f0: 4000, f1: 60 });
      tone({ type: 'sine', f0: 80, f1: 25, dur: 1.6, vol: 0.5 });
      [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'sawtooth', f0: f, dur: 1.2, vol: 0.05, delay: 0.5 + i * 0.03, filter: 2400 }));
      break;
    case 'clap':
      for (const delay of [0.02, 0.40, 0.78, 1.16, 1.54]) {
        noise({ delay, dur: 0.06, vol: 0.65, type: 'bandpass', f0: 1550, f1: 850 });
        noise({ delay: delay + 0.015, dur: 0.08, vol: 0.35, type: 'highpass', f0: 1600 });
      }
      break;
    case 'breach':
      for (const delay of [0, 0.76, 1.52]) {
        tone({ delay, type: 'triangle', f0: 194, f1: 132, dur: .51, vol: .18, attack: .09 });
        noise({ delay, dur: .48, vol: .1, f0: 850, f1: 110, attack: .04 });
      }
      break;
    case 'win':
      [392, 523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: i === 4 ? 0.9 : 0.18, vol: 0.1, delay: i * 0.12 }));
      [523, 659, 784].forEach(f => tone({ type: 'sawtooth', f0: f, dur: 1.0, vol: 0.035, delay: 0.5, filter: 2000 }));
      break;
    case 'lose':
      [392, 349, 311, 233].forEach((f, i) => tone({ type: 'sawtooth', f0: f, dur: i === 3 ? 1.2 : 0.3, vol: 0.08, delay: i * 0.28, filter: 1400 }));
      noise({ dur: 1.5, vol: 0.12, type: 'lowpass', f0: 600, f1: 80, delay: 0.8 });
      break;
  }
}

// ---------------------------------------------------------------- ambient soundscapes for each arena and season
let amb = null, ambKey = null;
function loopNoise(gain, filters) {
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  let node = src;
  for (const [type, f, q = 0.7] of filters) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; node.connect(b); node = b; }
  const g = ac.createGain(); g.gain.value = 0; node.connect(g); g.connect(ambBus());
  g.gain.linearRampToValueAtTime(gain, ac.currentTime + 1.5);
  src.start(0, Math.random() * 2);
  return { src, g };
}
let bus = null;
export function setAmbienceLevel(v) { if (bus && Math.abs(bus.gain.value - v) > .01) bus.gain.setTargetAtTime(v, ac.currentTime, .4); }
function ambBus() { if (!bus) { bus = ac.createGain(); bus.gain.value = 1; bus.connect(master); } return bus; }
function wobble(param, rate, depth) { // slow LFO for wind gusts
  const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); return o;
}
const birds = () => { const f = 2600 + Math.random() * 1600; [0, .09, .2].slice(0, 1 + Math.floor(Math.random() * 3)).forEach(d => tone({ type: 'sine', f0: f, f1: f * (1.2 + Math.random() * .3), dur: .07, vol: .025, delay: d })); };
const crickets = () => { for (let i = 0; i < 4; i++) tone({ type: 'sine', f0: 4300, dur: .025, vol: .018, delay: i * .045 }); };
const thunder = () => noise({ dur: 2.2, vol: .06, type: 'lowpass', f0: 280, f1: 60, attack: .3 });
const foghorn = () => { tone({ type: 'sawtooth', f0: 98, dur: 2.2, vol: .045, attack: .5, filter: 400 }); tone({ type: 'sawtooth', f0: 147, dur: 2.2, vol: .03, attack: .5, filter: 400 }); };
const cicadas = () => { for (let i = 0; i < 18; i++) tone({ type: 'sawtooth', f0: 5200, dur: .02, vol: .008, delay: i * .03, filter: 7000 }); };
const SCAPES = {
  storm: { loops: [[.018, [['highpass', 1400], ['lowpass', 4500]]]], every: [[12, 20, thunder]] },
  monsoon: { loops: [[.012, [['highpass', 1400], ['lowpass', 4500]]]], every: [[4, 9, birds]] },
  night: { loops: [[.02, [['bandpass', 400, .5]]]], every: [[.7, 1.6, crickets]] },
  heat: { loops: [[.04, [['lowpass', 260]]]], every: [[5, 9, cicadas]], gust: true },
  fog: { loops: [[.04, [['bandpass', 520, .6]]]], every: [[14, 22, foghorn]], gust: true },
  autumn: { loops: [[.03, [['bandpass', 700, .5]]]], every: [[2.5, 6, birds]], gust: true },
  winter: { loops: [[.045, [['bandpass', 450, .7]]]], every: [], gust: true },
  spring: { loops: [[.015, [['bandpass', 900, .5]]]], every: [[1.2, 3.5, birds]] },
};
export function setAmbience(key) {
  if (key === ambKey) return;
  ambKey = key;
  if (amb) { // fade the old scape out
    const old = amb; amb = null;
    old.timers.forEach(clearTimeout);
    for (const { src, g } of old.loops) { try { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(g.gain.value, ac.currentTime); g.gain.linearRampToValueAtTime(0, ac.currentTime + 1); src.stop(ac.currentTime + 1.1); } catch {} }
    old.lfos.forEach(o => { try { o.stop(ac.currentTime + 1.1); } catch {} });
  }
  if (!key || !enabled || !ensure() || !SCAPES[key]) return;
  const scape = SCAPES[key], loops = scape.loops.map(([g, f]) => loopNoise(g, f)), lfos = [], timers = new Set();
  if (scape.gust) loops.forEach(l => lfos.push(wobble(l.g.gain, .13, l.g.gain.value * .6 + .015)));
  amb = { loops, lfos, timers };
  for (const [min, max, play] of scape.every) {
    const schedule = factor => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (amb?.timers !== timers) return;
        if (enabled && ac.state === 'running') play();
        schedule(1000);
      }, (min + Math.random() * (max - min)) * factor);
      timers.add(timer);
    };
    schedule(500);
  }
}
