// Night scenes of real MIST places, drawn in code. Each scene is drawn in a 640 x 360 box
// and scaled to the target. Reference photos were used only to study shapes and materials
// (see CREDITS.txt); nothing here is traced or copied from a photo.

const W = 640;
const H = 360;

const rand = seed => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

function sky(c, top, bottom, horizon = H) {
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, W, horizon);
  const r = rand(7);
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const y = r() * horizon * 0.7;
    c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`;
    c.fillRect(x, y, r() > 0.9 ? 2 : 1, r() > 0.9 ? 2 : 1);
  }
}

function moon(c, x, y, r) {
  const g = c.createRadialGradient(x, y, r * 0.2, x, y, r * 4);
  g.addColorStop(0, 'rgba(230,236,255,.35)');
  g.addColorStop(1, 'rgba(230,236,255,0)');
  c.fillStyle = g;
  c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  c.fillStyle = '#eef1ff';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------------------
// Central Library (interior): warm timber, an L-shaped timber stair with glass
// balustrade up to a mezzanine, double-height bookshelves, white ceiling with
// cove-light strips, a glass curtain wall, and a polished pale tile floor.
function library(c, now) {
  // ceiling: white slabs with warm cove strips running toward the back wall
  c.fillStyle = '#d9d4ca';
  c.fillRect(0, 0, W, 78);
  const coves = [[120, 0, 210, 78], [270, 0, 300, 78], [430, 0, 400, 78], [560, 0, 490, 78]];
  for (const [x0, y0, x1, y1] of coves) {
    c.strokeStyle = 'rgba(255,214,150,.9)';
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = 'rgba(255,200,130,.25)';
    c.lineWidth = 12;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  }
  for (const [x, y] of [[180, 18], [340, 14], [470, 22], [250, 52], [410, 50], [540, 40]]) {
    const g = c.createRadialGradient(x, y, 1, x, y, 16);
    g.addColorStop(0, 'rgba(255,245,220,1)');
    g.addColorStop(1, 'rgba(255,230,180,0)');
    c.fillStyle = g;
    c.fillRect(x - 16, y - 16, 32, 32);
  }
  // back wall: timber paneling
  const wall = c.createLinearGradient(0, 78, 0, 236);
  wall.addColorStop(0, '#8a542f');
  wall.addColorStop(1, '#6a3e22');
  c.fillStyle = wall;
  c.fillRect(0, 78, W, 158);
  c.strokeStyle = 'rgba(40,20,8,.35)';
  c.lineWidth = 1;
  for (let x = 0; x < W; x += 26) { c.beginPath(); c.moveTo(x, 78); c.lineTo(x, 236); c.stroke(); }
  // double-height shelves: upper (behind the mezzanine rail) and lower
  const shelf = (x, y, w, h, rows, seed) => {
    c.fillStyle = '#2e1b10';
    c.fillRect(x, y, w, h);
    const r = rand(seed);
    const colors = ['#b5473a', '#3f7d5b', '#d3a443', '#4c62ad', '#8d4f8d', '#e6dccb', '#2f6f86'];
    const rh = h / rows;
    for (let i = 0; i < rows; i++) {
      let bx = x + 3;
      const by = y + i * rh + 2;
      while (bx < x + w - 4) {
        const bw = 2 + r() * 3;
        c.fillStyle = colors[Math.floor(r() * colors.length)];
        c.fillRect(bx, by + r() * 2, bw, rh - 4);
        bx += bw + 0.6;
      }
      c.fillStyle = '#5a3620';
      c.fillRect(x, y + (i + 1) * rh - 1.5, w, 2);
    }
  };
  shelf(170, 92, 130, 58, 4, 11);
  shelf(340, 92, 140, 58, 4, 12);
  shelf(220, 176, 110, 58, 4, 13);
  shelf(380, 176, 90, 58, 4, 14);
  // centre panel (plain framed board, no portrait)
  c.fillStyle = '#a0683d';
  c.fillRect(303, 96, 34, 50);
  c.strokeStyle = '#3b2312';
  c.lineWidth = 2;
  c.strokeRect(306, 100, 28, 40);
  // mezzanine slab with glass balustrade and timber handrail
  c.fillStyle = '#8c5a35';
  c.fillRect(250, 150, 280, 14);
  c.fillStyle = 'rgba(160,215,235,.22)';
  c.fillRect(250, 128, 280, 22);
  c.strokeStyle = '#c98b52';
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(250, 128); c.lineTo(530, 128); c.stroke();
  c.strokeStyle = 'rgba(200,140,80,.8)';
  c.lineWidth = 1.5;
  for (let x = 250; x <= 530; x += 35) { c.beginPath(); c.moveTo(x, 128); c.lineTo(x, 150); c.stroke(); }
  // glass curtain wall on the right, night outside
  const glass = c.createLinearGradient(530, 0, W, 0);
  glass.addColorStop(0, '#162a4a');
  glass.addColorStop(1, '#0c1a33');
  c.fillStyle = glass;
  c.fillRect(530, 40, 110, 262);
  c.fillStyle = '#d7d1c6';
  c.fillRect(530, 150, 110, 12); // mezzanine edge outside the glass line
  c.strokeStyle = '#0a0f1c';
  c.lineWidth = 3;
  for (let x = 545; x < W; x += 30) { c.beginPath(); c.moveTo(x, 40); c.lineTo(x, 302); c.stroke(); }
  for (const y of [100, 162, 232]) { c.beginPath(); c.moveTo(530, y); c.lineTo(W, y); c.stroke(); }
  c.strokeStyle = 'rgba(200,225,255,.15)';
  c.lineWidth = 6;
  c.beginPath(); c.moveTo(560, 302); c.lineTo(620, 60); c.stroke();
  // floor: polished pale tiles with reflections
  const floor = c.createLinearGradient(0, 236, 0, H);
  floor.addColorStop(0, '#d8d0c4');
  floor.addColorStop(1, '#efe8dd');
  c.fillStyle = floor;
  c.beginPath(); c.moveTo(0, 236); c.lineTo(W, 236); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(120,105,90,.25)';
  c.lineWidth = 1;
  for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(320 + i * 28, 236); c.lineTo(320 + i * 90, H); c.stroke(); }
  for (const y of [252, 274, 304, 342]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.globalAlpha = 0.18;
  c.fillStyle = '#8a542f';
  c.fillRect(170, 240, 310, 26);
  c.fillStyle = '#ffd696';
  for (const x of [210, 300, 410]) c.fillRect(x, 244, 6, 70);
  c.globalAlpha = 1;
  // cream armchairs and a low table
  const chair = (x, y, flip) => {
    c.fillStyle = '#3a2416';
    c.fillRect(x, y + 18, 3, 8); c.fillRect(x + 30, y + 18, 3, 8);
    c.fillStyle = '#d9cfa6';
    c.fillRect(x, y, 34, 20);
    c.fillStyle = '#c9be93';
    c.fillRect(flip ? x + 26 : x, y - 8, 8, 22);
  };
  chair(250, 262, false); chair(286, 270, false); chair(372, 270, true); chair(408, 262, true);
  c.fillStyle = '#3a2416';
  c.fillRect(326, 280, 34, 10);
  // terracotta pots by the glass
  for (const x of [548, 580, 612]) {
    c.fillStyle = '#9b4b2c';
    c.beginPath(); c.ellipse(x, 300, 9, 13, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3f6e3a';
    c.beginPath(); c.arc(x, 284, 6, 0, Math.PI * 2); c.fill();
  }
  // the L-shaped timber stair (the library's landmark): a lower flight from the
  // front up to a landing, then an upper flight to the mezzanine
  const flight = (x0, y0, x1, y1, steps) => {
    const run = (x1 - x0) / steps;
    const rise = (y0 - y1) / steps;
    // dark timber stringer under the steps
    c.fillStyle = '#5c321a';
    c.beginPath();
    c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x1, y1 + 22); c.lineTo(x0, y0 + 22);
    c.closePath(); c.fill();
    for (let i = 0; i < steps; i++) {
      const x = x0 + i * run;
      const y = y0 - (i + 1) * rise;
      c.fillStyle = '#8a4f2a'; // riser
      c.fillRect(x, y, run + 0.5, rise + 0.5);
      c.fillStyle = '#d39557'; // tread
      c.fillRect(x - 1, y - 3, run + 2, 4);
      c.fillStyle = 'rgba(255,225,170,.6)';
      c.fillRect(x - 1, y - 3, run + 2, 1.2);
    }
    // glass balustrade with a timber handrail and posts
    const h = 34;
    c.fillStyle = 'rgba(175,225,245,.28)';
    c.beginPath();
    c.moveTo(x0, y0 - 4); c.lineTo(x1, y1 - 4); c.lineTo(x1, y1 - h); c.lineTo(x0, y0 - h);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(220,245,255,.45)';
    c.lineWidth = 1;
    c.stroke();
    c.strokeStyle = '#e0a265';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0 - h); c.lineTo(x1, y1 - h); c.stroke();
    c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      const px = lerp(x0, x1, i / 4);
      const py = lerp(y0, y1, i / 4);
      c.beginPath(); c.moveTo(px, py - 4); c.lineTo(px, py - h); c.stroke();
    }
    c.lineCap = 'butt';
  };
  flight(-6, 372, 150, 262, 9);
  // landing
  c.fillStyle = '#5c321a';
  c.fillRect(146, 262, 70, 30);
  c.fillStyle = '#d39557';
  c.fillRect(146, 258, 70, 5);
  flight(176, 260, 262, 164, 7);
  // night: lights down, warm glow from the coves
  c.fillStyle = 'rgba(8,10,28,.42)';
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(150, 230, 10, 150, 230, 210);
  glow.addColorStop(0, `rgba(255,190,120,${0.22 + 0.03 * Math.sin(now / 900)})`);
  glow.addColorStop(1, 'rgba(255,190,120,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------------------
// Academic Tower Two (exterior, night): white stone-clad tower, two central
// piers on the main face, horizontal ribbon windows with AC units on the
// ledges, a dark glass block at the top floors, a two-deck skybridge with
// flags, and broad red-brick stairs at the base.
function tower(c, now) {
  sky(c, '#070c24', '#1d2b56', 300);
  moon(c, 560, 60, 14);
  const r = rand(21);
  // neighbouring tower edge on the left
  c.fillStyle = '#5a6070';
  c.fillRect(0, 40, 62, 270);
  for (let y = 60; y < 300; y += 19) {
    c.fillStyle = '#15202f';
    c.fillRect(8, y, 50, 9);
    if (r() > 0.7) { c.fillStyle = 'rgba(255,214,140,.8)'; c.fillRect(10 + r() * 30, y + 1, 10, 7); }
  }
  // skybridge: two decks with railings, a sign and flags
  for (const y of [222, 256]) {
    c.fillStyle = '#7d8492';
    c.fillRect(62, y, 150, 9);
    c.strokeStyle = '#a7adb9';
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(62, y - 9); c.lineTo(212, y - 9); c.stroke();
    for (let x = 64; x < 212; x += 6) { c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x, y); c.stroke(); }
  }
  for (const x of [80, 120, 160, 200]) { c.fillStyle = '#6e7584'; c.fillRect(x, 231, 6, 80); }
  c.fillStyle = '#1f6b46';
  c.fillRect(120, 205, 38, 14);
  c.fillStyle = '#d8f5e4';
  c.font = '700 4px system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText('CENTRE OF', 139, 211);
  c.fillText('EXCELLENCE', 139, 216);
  for (const [x, col] of [[108, '#1f6b46'], [128, '#2a5d8f']]) {
    c.strokeStyle = '#c9ced8';
    c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x, 213); c.lineTo(x, 150); c.stroke();
    const wave = Math.sin(now / 400 + x) * 2;
    c.fillStyle = col;
    c.beginPath(); c.moveTo(x, 151); c.lineTo(x + 16, 153 + wave); c.lineTo(x + 16, 163 + wave); c.lineTo(x, 161); c.closePath(); c.fill();
    if (col === '#1f6b46') { c.fillStyle = '#d4343b'; c.beginPath(); c.arc(x + 7, 157 + wave / 2, 3, 0, Math.PI * 2); c.fill(); }
  }
  // the tower: narrow side face (left) and main face (right)
  const top = 34;
  const base = 300;
  const sideX0 = 212;
  const sideX1 = 300;
  const mainX1 = 470;
  c.fillStyle = '#8f96a3';
  c.fillRect(sideX0, top + 10, sideX1 - sideX0, base - top - 10);
  c.fillStyle = '#b8bec8';
  c.fillRect(sideX1, top, mainX1 - sideX1, base - top);
  // stone panel joints
  c.strokeStyle = 'rgba(60,66,80,.25)';
  c.lineWidth = 1;
  for (let x = sideX1; x < mainX1; x += 17) { c.beginPath(); c.moveTo(x, top); c.lineTo(x, base); c.stroke(); }
  // side face: a narrow column of windows with AC units
  for (let f = 0; f < 12; f++) {
    const y = top + 26 + f * 20.5;
    c.fillStyle = '#18222f';
    c.fillRect(238, y, 34, 9);
    c.fillStyle = '#d6dae2';
    c.fillRect(232, y + 10, 8, 5);
    if (r() > 0.75) { c.fillStyle = 'rgba(190,214,255,.7)'; c.fillRect(242, y + 1, 12, 7); }
  }
  // main face: dark glass block at the top floors
  c.fillStyle = '#0f1828';
  c.fillRect(318, top + 12, 134, 46);
  c.strokeStyle = '#2b3b55';
  for (let x = 318; x < 452; x += 11) { c.beginPath(); c.moveTo(x, top + 12); c.lineTo(x, top + 58); c.stroke(); }
  for (let y = top + 12; y < top + 58; y += 11) { c.beginPath(); c.moveTo(318, y); c.lineTo(452, y); c.stroke(); }
  // ribbon windows between white ledges, AC units on the ledges
  for (let f = 0; f < 10; f++) {
    const y = top + 66 + f * 20;
    c.fillStyle = '#121c2b';
    c.fillRect(312, y, 146, 11);
    c.fillStyle = '#e2e5eb';
    c.fillRect(306, y + 12, 158, 4);
    for (let k = 0; k < 4; k++) {
      if (r() > 0.55) {
        c.fillStyle = r() > 0.5 ? 'rgba(255,214,140,.85)' : 'rgba(190,214,255,.7)';
        c.fillRect(316 + r() * 130, y + 2, 10, 7);
      }
      if (r() > 0.4) { c.fillStyle = '#f1f3f7'; c.fillRect(312 + r() * 140, y + 7, 6, 4); }
    }
  }
  // the two central piers running the full height
  c.fillStyle = '#cdd2da';
  c.fillRect(366, top + 60, 11, base - top - 60);
  c.fillRect(398, top + 60, 11, base - top - 60);
  c.fillStyle = 'rgba(0,0,0,.18)';
  c.fillRect(376, top + 60, 2, base - top - 60);
  c.fillRect(408, top + 60, 2, base - top - 60);
  // low wing to the right
  c.fillStyle = '#a2a9b5';
  c.fillRect(470, 238, 120, 62);
  c.fillStyle = '#111a28';
  c.fillRect(478, 252, 104, 14);
  // red-brick stairs and parapets
  c.fillStyle = '#7b3a2a';
  c.fillRect(0, 300, W, 60);
  for (let y = 302; y < H; y += 6) {
    c.fillStyle = '#9a4b36';
    c.fillRect(0, y, W, 1.5);
  }
  c.fillStyle = '#8a412f';
  c.beginPath(); c.moveTo(260, 300); c.lineTo(300, 284); c.lineTo(470, 284); c.lineTo(500, 300); c.closePath(); c.fill();
  // trees framing the view
  c.fillStyle = '#071510';
  for (const [x, y, rr] of [[30, 30, 34], [70, 10, 30], [10, 70, 26], [600, 250, 34], [630, 220, 28]]) {
    c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill();
  }
  // night wash and a warm light at the stairs
  c.fillStyle = 'rgba(6,10,30,.35)';
  c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(380, 310, 10, 380, 310, 160);
  g.addColorStop(0, 'rgba(255,200,130,.25)');
  g.addColorStop(1, 'rgba(255,200,130,0)');
  c.fillStyle = g;
  c.fillRect(0, 150, W, 210);
}

// ---------------------------------------------------------------------------
// MIST academic entrance (night): two white stone towers facing each other,
// the sign bridge between them, a skybridge above, and broad red-brick
// stairs rising toward the gap.
function entrance(c, now) {
  sky(c, '#060a20', '#1a2650', 330);
  moon(c, 320, 120, 12);
  const r = rand(33);
  const towerFace = (pts, dir) => {
    const [bl, br, tr, tl] = pts;
    c.fillStyle = '#b3b9c4';
    c.beginPath(); c.moveTo(...bl); c.lineTo(...br); c.lineTo(...tr); c.lineTo(...tl); c.closePath(); c.fill();
    const floors = 11;
    for (let f = 0; f < floors; f++) {
      const t0 = 0.18 + f * 0.072;
      const t1 = t0 + 0.04;
      const edge = (t, side) => {
        const a = side ? tr : tl;
        const b = side ? br : bl;
        return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
      };
      const [lx0, ly0] = edge(t0, 0);
      const [rx0, ry0] = edge(t0, 1);
      const [lx1, ly1] = edge(t1, 0);
      const [rx1, ry1] = edge(t1, 1);
      c.fillStyle = '#121c2b';
      c.beginPath();
      c.moveTo(lerp(lx0, rx0, 0.12), lerp(ly0, ry0, 0.12));
      c.lineTo(lerp(lx0, rx0, 0.88), lerp(ly0, ry0, 0.88));
      c.lineTo(lerp(lx1, rx1, 0.88), lerp(ly1, ry1, 0.88));
      c.lineTo(lerp(lx1, rx1, 0.12), lerp(ly1, ry1, 0.12));
      c.closePath(); c.fill();
      for (let k = 0; k < 3; k++) {
        if (r() > 0.6) {
          const u = 0.15 + r() * 0.65;
          c.fillStyle = r() > 0.5 ? 'rgba(255,214,140,.85)' : 'rgba(190,214,255,.7)';
          c.fillRect(lerp(lx0, rx0, u), lerp(ly0, ry0, u) + 1, 8, 4);
        }
        if (r() > 0.5) {
          const u = 0.15 + r() * 0.7;
          c.fillStyle = '#eef0f4';
          c.fillRect(lerp(lx1, rx1, u), lerp(ly1, ry1, u) + 1, 5, 3);
        }
      }
    }
    // dark glass block at the top
    const g0 = (t, side) => { const a = side ? tr : tl; const b = side ? br : bl; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
    const [ax, ay] = g0(0.04, 0); const [bx, by] = g0(0.04, 1); const [cx2, cy2] = g0(0.14, 1); const [dx, dy] = g0(0.14, 0);
    c.fillStyle = '#0e1726';
    c.beginPath();
    c.moveTo(lerp(ax, bx, 0.15), lerp(ay, by, 0.15)); c.lineTo(lerp(ax, bx, 0.85), lerp(ay, by, 0.85));
    c.lineTo(lerp(dx, cx2, 0.85), lerp(dy, cy2, 0.85)); c.lineTo(lerp(dx, cx2, 0.15), lerp(dy, cy2, 0.15));
    c.closePath(); c.fill();
    // two piers near the centre of the face
    for (const u of [0.42, 0.58]) {
      c.strokeStyle = '#d3d7de';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(lerp(tl[0], tr[0], u), lerp(tl[1], tr[1], u) + 30);
      c.lineTo(lerp(bl[0], br[0], u), lerp(bl[1], br[1], u));
      c.stroke();
    }
    return dir;
  };
  // inner faces toward the gap (darker)
  c.fillStyle = '#7e8593';
  c.beginPath(); c.moveTo(250, 300); c.lineTo(276, 290); c.lineTo(262, 40); c.lineTo(232, 30); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(390, 300); c.lineTo(364, 290); c.lineTo(378, 40); c.lineTo(408, 30); c.closePath(); c.fill();
  // distant towers and the bridges in the gap
  c.fillStyle = '#5b6272';
  c.fillRect(282, 150, 22, 140);
  c.fillRect(336, 150, 22, 140);
  c.strokeStyle = '#8d94a3';
  c.lineWidth = 1;
  c.strokeRect(286, 176, 68, 8);
  for (let x = 288; x < 354; x += 5) { c.beginPath(); c.moveTo(x, 176); c.lineTo(x + 3, 184); c.stroke(); }
  c.fillStyle = '#9aa1ae';
  c.fillRect(268, 222, 104, 14);
  c.fillStyle = `rgba(255,232,180,${0.85 + 0.1 * Math.sin(now / 600)})`;
  c.font = '700 4.6px system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText('MILITARY INSTITUTE OF SCIENCE AND TECHNOLOGY', 320, 231.5);
  c.fillStyle = '#7e8593';
  c.fillRect(268, 236, 104, 4);
  for (const x of [300, 340]) {
    c.strokeStyle = '#c9ced8';
    c.beginPath(); c.moveTo(x, 262); c.lineTo(x, 244); c.stroke();
    c.fillStyle = x === 300 ? '#1f6b46' : '#2a5d8f';
    c.fillRect(x, 244, 8, 5);
    if (x === 300) { c.fillStyle = '#d4343b'; c.beginPath(); c.arc(x + 3.5, 246.5, 1.5, 0, Math.PI * 2); c.fill(); }
  }
  // the two towers, leaning in as seen from the foot of the stairs
  towerFace([[0, 305], [250, 300], [232, 30], [40, 20]], -1);
  towerFace([[640, 305], [390, 300], [408, 30], [600, 20]], 1);
  // "MIST" on the left tower and the vertical faculty signs
  c.fillStyle = '#eef3ff';
  c.font = '800 11px system-ui, sans-serif';
  c.textAlign = 'left';
  c.fillText('MIST', 58, 34);
  c.save();
  c.fillStyle = 'rgba(30,36,50,.9)';
  c.translate(222, 180); c.rotate(-Math.PI / 2); c.font = '700 5px system-ui, sans-serif';
  c.fillText('TOWER 1 · FACULTY OF CIVIL ENGINEERING', 0, 0);
  c.restore();
  c.save();
  c.fillStyle = 'rgba(30,36,50,.9)';
  c.translate(418, 80); c.rotate(Math.PI / 2); c.font = '700 5px system-ui, sans-serif';
  c.fillText('TOWER 2 · FACULTY OF MECHANICAL ENGINEERING', 0, 0);
  c.restore();
  // broad red-brick stairs: an upper flight to the gap, a wide lower flight
  c.fillStyle = '#7b3a2a';
  c.beginPath(); c.moveTo(232, 300); c.lineTo(408, 300); c.lineTo(392, 272); c.lineTo(248, 272); c.closePath(); c.fill();
  for (let i = 0; i < 6; i++) {
    const y = 272 + i * 4.7;
    c.fillStyle = '#a04f39';
    c.fillRect(lerp(248, 232, i / 6), y, lerp(144, 176, i / 6), 1.4);
  }
  c.fillStyle = '#743628';
  c.fillRect(0, 300, W, 60);
  for (let i = 0; i < 10; i++) {
    const y = 302 + i * 6;
    c.fillStyle = '#a04f39';
    c.fillRect(0, y, W, 1.6);
  }
  // brick planters with potted plants beside the upper flight
  for (const [x, w] of [[196, 40], [404, 40]]) {
    c.fillStyle = '#8a412f';
    c.fillRect(x, 284, w, 16);
    for (let k = 0; k < 3; k++) {
      c.fillStyle = '#e7e2d8';
      c.fillRect(x + 4 + k * 13, 278, 7, 7);
      c.fillStyle = '#2f6b3a';
      c.beginPath(); c.arc(x + 7.5 + k * 13, 274, 6, 0, Math.PI * 2); c.fill();
    }
  }
  // trees at the sides
  c.fillStyle = '#06130e';
  for (const [x, y, rr] of [[-10, 230, 50], [30, 200, 36], [650, 230, 52], [610, 200, 34]]) {
    c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = 'rgba(6,10,30,.33)';
  c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(320, 300, 10, 320, 300, 200);
  g.addColorStop(0, 'rgba(255,205,140,.28)');
  g.addColorStop(1, 'rgba(255,205,140,0)');
  c.fillStyle = g;
  c.fillRect(0, 140, W, 220);
}

const SCENES = {library, tower, entrance};
// Where each scene's landmark sits (0..1 across), so narrow screens crop around it.
const FOCUS = {library: 0.32, tower: 0.55, entrance: 0.5};

// Draw a scene to fill a w x h area. mode 'cover' fills and crops around the landmark;
// 'width' fits the full width.
export function drawScene(c, kind, w, h, now, mode = 'cover') {
  const fn = SCENES[kind];
  if (!fn) return;
  const s = mode === 'cover' ? Math.max(w / W, h / H) : w / W;
  const ox = Math.min(0, Math.max(w - W * s, w / 2 - FOCUS[kind] * W * s));
  const oy = mode === 'cover' ? (h - H * s) / 2 : (h - H * s) / 2;
  c.save();
  c.translate(ox, oy);
  c.scale(s, s);
  c.beginPath();
  c.rect(0, 0, W, H);
  c.clip();
  fn(c, now);
  c.restore();
}

// The landmark of each place, as parts of the scene (x, y, w, h in the 640 x 360
// scene). During play, the strips above and below the board show these, so the
// building stays recognizable around the puzzle on tall phone screens.
const VIEWS = {
  // the mezzanine balcony with its glass balustrade and the double-height shelves
  // above; below, the L-shaped timber stair
  library: {top: [170, 64, 470, 146], bottom: [0, 150, 380, 222]},
  // Tower Two's upper floors and the skybridge; below, the red-brick stairs
  tower: {top: [60, 20, 580, 230], bottom: [120, 236, 440, 124]},
  // the two towers with MIST letters and the sign bridge; below, the broad stairs
  entrance: {top: [0, 20, 640, 236], bottom: [140, 214, 360, 146]},
};

// Draw one landmark view ('top' or 'bottom') to fill the area dx, dy, dw, dh.
export function drawSceneView(c, kind, which, dx, dy, dw, dh, now) {
  const fn = SCENES[kind];
  const v = VIEWS[kind] && VIEWS[kind][which];
  if (!fn || !v || dw <= 0 || dh <= 0) return;
  const [sx, sy, sw, sh] = v;
  const s = Math.max(dw / sw, dh / sh);
  // keep the view's centre in the middle, but never show outside the scene
  let ox = dx + dw / 2 - (sx + sw / 2) * s;
  let oy = dy + dh / 2 - (sy + sh / 2) * s;
  ox = Math.min(dx, Math.max(dx + dw - W * s, ox));
  oy = Math.min(dy, Math.max(dy + dh - H * s, oy));
  c.save();
  c.beginPath();
  c.rect(dx, dy, dw, dh);
  c.clip();
  c.translate(ox, oy);
  c.scale(s, s);
  fn(c, now);
  c.restore();
}
