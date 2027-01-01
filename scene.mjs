// Weather, light and seasons drawn around the battlefield.
// back() runs after the background and before the units; front() runs after the units.
import { W, H, ROAD, ROW, GRID, ENEMY, foot } from './engine.mjs';

const FIELD_BOTTOM = ROAD + ROW * 5;
const TAU = Math.PI * 2;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// Real-world seasons (UTC month) decorate the Main Gate arena and name the season leaderboard.
export const SEASONS = {
  winter: { name: 'Winter', icon: '❄️' },
  spring: { name: 'Spring', icon: '🌸' },
  monsoon: { name: 'Monsoon', icon: '🌧️' },
  autumn: { name: 'Autumn', icon: '🍂' },
};
export function seasonOf(date) {
  const month = Number(date.slice(5, 7));
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 9) return 'monsoon';
  return 'autumn';
}

// ---------------------------------------------------------------- textures, made once
function texture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  return c;
}
function blobs(g, w, h, count, color, rMin, rMax, alpha, seed) {
  for (let i = 0; i < count; i++) {
    const x = hash(seed + i) * w, y = h * (.25 + hash(seed + i + .3) * .6), r = rMin + hash(seed + i + .7) * (rMax - rMin);
    for (const dx of [-w, 0, w]) { // tile horizontally without a seam
      const grad = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      grad.addColorStop(0, `rgba(${color},${alpha * (.5 + hash(seed + i + .9) * .5)})`);
      grad.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = grad; g.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  }
}
let fogTex, cloudTex, groundMistTex;
const fog = () => fogTex ??= texture(1024, 420, (g, w, h) => blobs(g, w, h, 110, '236,242,250', 50, 170, .22, 1));
const clouds = () => cloudTex ??= texture(1024, 260, (g, w, h) => {
  blobs(g, w, h, 70, '28,36,52', 60, 150, .75, 9);
  blobs(g, w, h, 40, '70,84,108', 40, 110, .35, 21);
});

// ---------------------------------------------------------------- helpers
function grade(ctx, mode, color) {
  ctx.save(); ctx.globalCompositeOperation = mode; ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); ctx.restore();
}
const glows = new Map();
function light(ctx, x, y, r, color) { // cached glow sprites: far cheaper than a new gradient per light
  let sprite = glows.get(color);
  if (!sprite) {
    sprite = texture(128, 128, g => {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    });
    glows.set(color, sprite);
  }
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
}
const vignettes = new Map();
function vignette(ctx, strength, color = '0,0,0') {
  const key = strength + color;
  let v = vignettes.get(key);
  if (!v) {
    v = texture(400, 225, g => {
      const grad = g.createRadialGradient(200, 130, 80, 200, 130, 256);
      grad.addColorStop(0, `rgba(${color},0)`); grad.addColorStop(1, `rgba(${color},${strength})`);
      g.fillStyle = grad; g.fillRect(0, 0, 400, 225);
    });
    vignettes.set(key, v);
  }
  ctx.drawImage(v, 0, 0, W, H);
}
function scroll(ctx, tex, x, y, w, h, speed, t, alpha) {
  const off = ((t * speed) % w + w) % w;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.drawImage(tex, x - off, y, w, h); ctx.drawImage(tex, x - off + w, y, w, h);
  if (x - off + 2 * w < W) ctx.drawImage(tex, x - off + 2 * w, y, w, h);
  ctx.restore();
}
function rain(ctx, t, wind, layers) {
  ctx.save(); ctx.lineCap = 'round';
  for (const [count, speed, len, width, alpha, seed] of layers) {
    ctx.strokeStyle = `rgba(200,222,255,${alpha})`; ctx.lineWidth = width; ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const span = H + 220, y = ((hash(seed + i) * span + t * speed) % span) - 120;
      const x = ((hash(seed + i + .5) * (W + 400) - y * wind) % (W + 400) + W + 400) % (W + 400) - 200;
      ctx.moveTo(x, y); ctx.lineTo(x + wind * len, y - len);
    }
    ctx.stroke();
  }
  ctx.restore();
}
function splashes(ctx, t, count) {
  ctx.save(); ctx.strokeStyle = 'rgba(210,228,255,.55)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < count; i++) {
    const period = .38 + hash(i + 40) * .3, phase = t / period + hash(i), cycle = Math.floor(phase), f = phase - cycle;
    const x = GRID - 30 + hash(i * 7 + cycle) * (W - GRID + 30), y = ROAD + 14 + hash(i * 13 + cycle) * (ROW * 5 - 20);
    ctx.globalAlpha = (1 - f) * .7;
    ctx.beginPath(); ctx.ellipse(x, y, 2 + f * 11, (2 + f * 11) * .32, 0, 0, TAU); ctx.stroke();
    if (f < .35) { ctx.fillStyle = 'rgba(220,235,255,.7)'; ctx.fillRect(x - 3, y - 6 - f * 20, 1.5, 3); ctx.fillRect(x + 3, y - 5 - f * 16, 1.5, 3); }
  }
  ctx.restore();
}
function drifters(ctx, t, count, seed, draw) { // leaves, petals and fireflies
  for (let i = 0; i < count; i++) {
    const life = 8 + hash(seed + i) * 6, f = ((t + hash(seed + i + .2) * life) / life) % 1;
    draw(i, f, hash(seed + i + .4), hash(seed + i + .6));
  }
}
function leaf(ctx, x, y, angle, size, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, size, size * .48, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(80,40,10,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-size, 0); ctx.lineTo(size * 1.2, 0); ctx.stroke();
  ctx.restore();
}
function sun(ctx, x, y, r, core, halo) {
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  light(ctx, x, y, r * 6, halo); light(ctx, x, y, r * 2.2, core);
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.restore();
}
function godRays(ctx, t, color) {
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const a = .42 + i * .1 + Math.sin(t * .23 + i) * .015, spread = .028 + hash(i) * .025;
    ctx.globalAlpha = .55 + Math.sin(t * .5 + i * 2) * .25;
    ctx.beginPath(); ctx.moveTo(-160, -140);
    ctx.lineTo(-160 + Math.cos(a - spread) * 2600, -140 + Math.sin(a - spread) * 2600);
    ctx.lineTo(-160 + Math.cos(a + spread) * 2600, -140 + Math.sin(a + spread) * 2600);
    ctx.fill();
  }
  ctx.restore();
}
function distantBolt(ctx, k, alpha) {
  const x = 300 + hash(k * 3) * 1000;
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 2.5; ctx.shadowColor = '#9fd0ff'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.moveTo(x, 0);
  for (let i = 1; i <= 6; i++) ctx.lineTo(x + (hash(k * 5 + i) - .5) * 70, i * 30);
  ctx.stroke(); ctx.restore();
}
function eyes(ctx, game, alpha) { // glowing robot eyes during Night Raid
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const v of game.enemies) {
    if (v.dead !== undefined || v.x > W + 20) continue;
    const spec = ENEMY[v.type], tall = spec.height * (v.size ?? 1), x = v.x - tall * .14, y = foot(v.lane) - tall * .72;
    ctx.globalAlpha = alpha; light(ctx, x, y, 26, 'rgba(255,40,40,.55)'); ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(255,190,170,${alpha})`; ctx.fillRect(x - 6, y - 1.5, 4, 3); ctx.fillRect(x + 3, y - 1.5, 4, 3);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- back layer for the painted backgrounds: their own sky and colour, so only light and motion are added
function paintedBack(ctx, arena, t, season, game) {
  if (arena === 0 && season === 'autumn') godRays(ctx, t, 'rgba(255,214,160,.045)');
  if (arena === 1) { // night: soft light around defenders, orbs and shots
    grade(ctx, 'multiply', '#c9d0ee');
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (game) {
      for (const h of game.heroes) light(ctx, h.x, h.y - 30, 170, 'rgba(255,214,150,.16)');
      for (const o of game.orbs) light(ctx, o.x, o.y, 100, o.type ? 'rgba(80,200,255,.18)' : 'rgba(180,90,255,.2)');
    }
    ctx.restore();
  } else if (arena === 2) {
    const k = Math.floor(t / 7.3), off = hash(k) * 5, dt = t - k * 7.3 - off;
    if (dt > 0 && dt < .32) {
      const a = dt < .08 || (dt > .16 && dt < .24) ? 1 : .35;
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(190,215,255,${.14 * a})`; ctx.fillRect(0, 0, W, ROAD - 20); ctx.restore();
      distantBolt(ctx, k, a * .7);
    }
  } else if (arena === 3) {
    grade(ctx, 'screen', 'rgba(255,120,40,.1)');
  } else if (arena === 6) {
    ctx.save(); ctx.globalCompositeOperation = 'screen'; light(ctx, W / 2, 90, 380, `rgba(60,220,255,${.12 + .08 * Math.sin(t * 2.2)})`); ctx.restore();
  }
}

// ---------------------------------------------------------------- back layer: grade, sky and ground light
export function back(ctx, arena, t, season, game, map, painted = false) {
  if (painted) { paintedBack(ctx, arena, t, season, game); return; }
  if (arena === 0) {
    if (season === 'autumn') { grade(ctx, 'multiply', '#ffe4c4'); sun(ctx, 210, 70, 26, 'rgba(255,236,190,.9)', 'rgba(255,170,90,.16)'); godRays(ctx, t, 'rgba(255,214,160,.06)'); }
    else if (season === 'winter') { grade(ctx, 'multiply', '#dbe5f2'); grade(ctx, 'screen', 'rgba(150,175,210,.14)'); sun(ctx, 1320, 64, 22, 'rgba(240,246,255,.85)', 'rgba(190,210,240,.14)'); }
    else if (season === 'spring') { grade(ctx, 'screen', 'rgba(255,236,226,.08)'); sun(ctx, 260, 60, 26, 'rgba(255,250,230,.9)', 'rgba(255,220,180,.15)'); godRays(ctx, t, 'rgba(255,240,220,.05)'); }
    else { grade(ctx, 'multiply', '#cfdcd4'); scroll(ctx, clouds(), 0, -40, 1100, 230, 14, t, .55); }
  } else if (arena === 1) { // Night Raid
    grade(ctx, 'multiply', '#4b5a9c');
    grade(ctx, 'screen', 'rgba(20,30,70,.18)');
    for (let i = 0; i < 80; i++) {
      const x = hash(i) * W, y = hash(i + .5) * 150, s = 1 + (i % 3);
      ctx.globalAlpha = .3 + .5 * Math.abs(Math.sin(t * (1 + hash(i) * 2) + i)); ctx.fillStyle = '#e8eeff'; ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
    sun(ctx, 1420, 78, 24, 'rgba(236,242,255,.95)', 'rgba(150,170,255,.18)');
    ctx.fillStyle = '#1a2350'; ctx.beginPath(); ctx.arc(1432, 70, 20, 0, TAU); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) { // lit windows
      const x = hash(i + 200) * W, y = 120 + hash(i + 201) * 95;
      ctx.fillStyle = `rgba(255,204,120,${.18 + .22 * hash(i + 202) * (Math.sin(t * .3 + i) > -.8 ? 1 : .2)})`;
      ctx.fillRect(x, y, 6, 8);
    }
    for (const x of [330, 690, 1050, 1410]) light(ctx, x, 262, 230, 'rgba(255,196,120,.26)'); // street lamps
    if (game) {
      for (const h of game.heroes) light(ctx, h.x, h.y - 30, 180, 'rgba(255,214,150,.2)');
      for (const o of game.orbs) light(ctx, o.x, o.y, 110, o.type ? 'rgba(80,200,255,.2)' : 'rgba(180,90,255,.22)');
      for (const s of game.shots) light(ctx, s.x, s.y, 70, 'rgba(255,170,90,.25)');
    }
    ctx.restore();
  } else if (arena === 2) { // Monsoon Storm
    grade(ctx, 'multiply', '#5f7593');
    grade(ctx, 'screen', 'rgba(40,58,84,.25)');
    scroll(ctx, clouds(), 0, -60, 1150, 260, 30, t, .95);
    scroll(ctx, clouds(), 0, -20, 900, 200, 55, t + 40, .6);
    ctx.save(); ctx.globalCompositeOperation = 'screen'; // wet road sheen and puddles
    for (let i = 0; i < 14; i++) {
      const x = GRID + hash(i + 70) * (W - GRID), y = ROAD + 20 + hash(i + 71) * (ROW * 5 - 40), r = 30 + hash(i + 72) * 50;
      ctx.fillStyle = 'rgba(140,170,210,.09)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * .28, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    const k = Math.floor(t / 7.3), off = hash(k) * 5, dt = t - k * 7.3 - off; // ambient lightning
    if (dt > 0 && dt < .32) { // distant lightning lights up only the sky above the campus
      const a = dt < .08 || (dt > .16 && dt < .24) ? 1 : .35;
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(190,215,255,${.16 * a})`; ctx.fillRect(0, 0, W, ROAD - 20); ctx.restore();
      distantBolt(ctx, k, a * .8);
    }
  } else if (arena === 3) { // Heatwave
    if (map?.naturalWidth) { // heat shimmer over the skyline and the far road, redrawn from the background image
      const k = map.naturalWidth / W;
      for (let y = 100; y < 300; y += 6) ctx.drawImage(map, 0, y * k, map.naturalWidth, 6 * k, Math.sin(y * .11 + t * 7) * (y < 262 ? 2.6 : 1.5), y, W, 6);
    }
    grade(ctx, 'multiply', '#ffc58f');
    grade(ctx, 'screen', 'rgba(255,110,30,.16)');
    sun(ctx, 300, 66, 32, 'rgba(255,244,214,.95)', 'rgba(255,160,60,.22)');
  } else if (arena === 5) { // Rooftop Lab at dusk (campaign)
    grade(ctx, 'multiply', '#f2b9a0');
    grade(ctx, 'screen', 'rgba(120,60,160,.16)');
    sun(ctx, 1300, 150, 30, 'rgba(255,214,170,.9)', 'rgba(255,120,80,.2)');
  } else if (arena === 6) { // Reactor Core (campaign)
    grade(ctx, 'multiply', '#5f7d92');
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    light(ctx, W / 2, 90, 420, `rgba(60,220,255,${.22 + .08 * Math.sin(t * 2.2)})`);
    ctx.restore();
  } else if (arena === 4) { // Winter Fog
    if (fogStrength(t)) sun(ctx, 1260, 70, 24, 'rgba(250,250,245,.7)', 'rgba(220,226,235,.2)');
  }
}

// A fog round opens clear. After ten seconds, the far-right entrance starts to disappear.
export function fogStrength(t) {
  const ramp = Math.max(0, Math.min(1, (t - 10) / 24));
  return ramp * ramp * (3 - 2 * ramp);
}
function fogEdge(strength) { return W * (.97 - .25 * strength); }
export function fogEnemyOpacity(t, x) {
  const strength = fogStrength(t);
  if (!strength) return 1;
  const edge = fogEdge(strength);
  const depth = Math.max(0, Math.min(1, (x - edge) / (W * .08)));
  return Math.max(0, 1 - strength * depth * 1.18);
}

// Soft elliptical plumes are baked once. Each sheet rolls in at a different height and speed.
function groundMist() {
  return groundMistTex ??= texture(520, 150, (g, w, h) => {
    for (let i = 0; i < 38; i++) {
      const x = w * (.14 + .72 * hash(i + 32));
      const y = h * (.28 + .46 * hash(i + 61));
      const width = 42 + 78 * hash(i + .4);
      const height = 10 + 21 * hash(i + 108);
      g.save();
      g.translate(x, y); g.scale(width, height);
      const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      fade.addColorStop(0, 'rgba(218,232,239,.26)');
      fade.addColorStop(.48, 'rgba(207,226,235,.14)');
      fade.addColorStop(1, 'rgba(207,226,235,0)');
      g.fillStyle = fade; g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
  });
}

function drawGroundMist(ctx, t, strength) {
  const edge = fogEdge(strength), mist = groundMist();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ROAD, W, H - ROAD);
  ctx.clip();
  for (let i = 0; i < 7; i++) {
    const phase = ((t * (13 + i * 2) + i * 107) % 340 + 340) % 340 / 340;
    const x = W - 100 - (W - edge + 180) * phase;
    const y = ROAD - 48 + i * 91 + Math.sin(t * .23 + i * 1.9) * 22;
    ctx.globalAlpha = strength * (.66 + .26 * Math.sin(phase * Math.PI));
    ctx.drawImage(mist, x, y, 550 + 125 * (i % 3), 265 + 45 * (i % 2));
    ctx.globalAlpha *= .58;
    ctx.drawImage(mist, W - 310 + Math.sin(t * .17 + i) * 135, y + 32, 620, 220);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- front layer: rain, fog, particles
export function front(ctx, arena, t, season, game, calm = false) {
  if (arena === 0) {
    if (season === 'autumn') {
      drifters(ctx, t, calm ? 8 : 26, 3, (i, f, a, b) => {
        const x = W + 60 - f * (W + 240) + Math.sin(t * 1.4 + i) * 36, y = 110 + f * 760 * (.6 + a * .5) + Math.sin(t * 2 + i) * 14;
        ctx.globalAlpha = Math.min(1, (1 - f) * 4, f * 8) * .9;
        leaf(ctx, x, y, t * (1.5 + b) + i, 7 + a * 5, ['#e0752e', '#c94a1d', '#f2b13a', '#a8551f'][i % 4]);
      });
      ctx.globalAlpha = 1; vignette(ctx, .32, '60,24,0');
    } else if (season === 'winter') {
      if (fogStrength(t)) drawGroundMist(ctx, t, .28 * fogStrength(t));
      vignette(ctx, .3, '20,30,48');
    } else if (season === 'spring') {
      drifters(ctx, t, 34, 5, (i, f, a, b) => {
        const x = W + 40 - f * (W + 200) + Math.sin(t * 1.8 + i) * 30, y = 100 + f * 760 * (.5 + a * .6);
        ctx.globalAlpha = Math.min(1, (1 - f) * 4, f * 8) * .85;
        leaf(ctx, x, y, t * (2 + b) + i, 4 + a * 2.5, ['#ffc4d6', '#ff9fc0', '#fff0f5'][i % 3]);
      });
      ctx.globalAlpha = 1; vignette(ctx, .25);
    } else {
      rain(ctx, t, .18, [[70, 900, 16, 1, .16, 1], [40, 1250, 24, 1.4, .24, 2]]);
      splashes(ctx, t, 18); vignette(ctx, .3, '10,24,20');
    }
  } else if (arena === 1) {
    if (game) eyes(ctx, game, .9);
    drifters(ctx, t, 26, 7, (i, f, a, b) => { // fireflies
      const x = GRID + a * (W - GRID) + Math.sin(t * .7 + i * 3) * 40, y = ROAD + b * ROW * 5 + Math.cos(t * .9 + i) * 24;
      const glow = .4 + .6 * Math.max(0, Math.sin(t * 2.4 + i * 1.7));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = glow; light(ctx, x, y, 16, 'rgba(200,255,140,.35)'); ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(240,255,200,${glow})`; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); ctx.restore();
    });
    vignette(ctx, .5, '2,4,18');
  } else if (arena === 2) {
    const wind = .32 + Math.sin(t * .35) * .12;
    if (calm) { rain(ctx, t, wind, [[60, 900, 14, 1, .12, 11]]); vignette(ctx, .45, '6,12,24'); return; }
    rain(ctx, t, wind, [[70, 1050, 14, 1, .11, 11], [40, 1450, 22, 1.4, .17, 12], [14, 1900, 32, 1.8, .22, 13]]);
    splashes(ctx, t, 20);
    scroll(ctx, fog(), 0, FIELD_BOTTOM - 210, 1300, 300, 40, t, .16); // spray over the road
    vignette(ctx, .45, '6,12,24');
  } else if (arena === 3) {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    drifters(ctx, t, 40, 9, (i, f, a, b) => { // dust and embers
      const x = W - f * (W + 100) + Math.sin(t + i) * 20, y = ROAD - 40 + a * (FIELD_BOTTOM - ROAD) - f * 60;
      ctx.fillStyle = `rgba(255,${180 + b * 60},120,${.35 * Math.sin(f * Math.PI)})`; ctx.fillRect(x, y, 2 + b * 2, 2 + b * 2);
    });
    ctx.restore();
    vignette(ctx, .35, '90,30,0');
  } else if (arena === 5) {
    drifters(ctx, t, 18, 21, (i, f, a, b) => { // drifting city dust in the evening light
      ctx.fillStyle = `rgba(255,220,190,${.3 * Math.sin(f * Math.PI)})`; ctx.fillRect(W - f * (W + 60), ROAD - 60 + a * (FIELD_BOTTOM - ROAD), 2, 2);
    });
    vignette(ctx, .35, '40,10,30');
  } else if (arena === 6) {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    drifters(ctx, t, 26, 31, (i, f, a, b) => { // rising steam and sparks
      const x = GRID + a * (W - GRID), y = FIELD_BOTTOM - f * (FIELD_BOTTOM - ROAD + 80);
      if (i % 3) light(ctx, x, y, 40 + b * 30, 'rgba(160,190,210,.07)');
      else { ctx.fillStyle = `rgba(120,240,255,${.5 * Math.sin(f * Math.PI)})`; ctx.fillRect(x, y, 2, 3); }
    });
    ctx.restore();
    vignette(ctx, .5, '0,10,18');
  } else if (arena === 4) {
    const strength = fogStrength(t);
    if (!strength) return;
    drawGroundMist(ctx, t, strength);
  }
}
