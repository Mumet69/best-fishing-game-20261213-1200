// All painting for Lantern Estuary: a dusk-to-night canal cutaway drawn
// with canvas paths — sky, stilt houses, lantern strings, animated water,
// the angler, and every fish species as a little vector portrait.
import { clamp, lerp } from './rng.js';

export const W = 1280, H = 720, SURFACE = 438;

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function panel(ctx, x, y, w, h, fill = 'rgba(16,22,48,0.88)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
export function label(ctx, text, x, y, { size = 20, color = '#f4ecd8', align = 'left', weight = 700, font = 'Georgia,serif' } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 4;
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}

// Deterministic scenery anchors (houses, lanterns, reeds) from a seed list.
const HOUSES = [
  { x: 330, w: 150, h: 128, roof: '#7a3b4f', wall: '#4a3a5e' },
  { x: 500, w: 128, h: 104, roof: '#8a4a3a', wall: '#54406a' },
  { x: 645, w: 170, h: 142, roof: '#6d3350', wall: '#43365c' },
  { x: 835, w: 132, h: 110, roof: '#7a3b4f', wall: '#4e3d66' },
  { x: 985, w: 158, h: 132, roof: '#8a4a3a', wall: '#463a60' },
  { x: 1155, w: 140, h: 116, roof: '#6d3350', wall: '#50406a' },
];
const LANTERN_COLORS = ['#ffb35c', '#ff7a6b', '#ffd166', '#ff9ad5', '#8ae6c3'];

export function drawSkyAndTown(ctx, g) {
  const night = g.night; // 0 = golden dusk, 1 = deep night
  const sky = ctx.createLinearGradient(0, 0, 0, SURFACE);
  sky.addColorStop(0, mix('#3a4a8f', '#0d1330', night));
  sky.addColorStop(0.55, mix('#b45a7a', '#27305e', night));
  sky.addColorStop(1, mix('#ffb35c', '#4a3a6e', night));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, SURFACE + 2);

  // Stars fade in; the moon climbs as the market lights take over.
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const sx = (i * 173.3) % W, sy = (i * 97.7) % 300;
    ctx.globalAlpha = night * (0.35 + 0.65 * Math.abs(Math.sin(g.t * 0.8 + i)));
    ctx.fillStyle = '#fff6da'; ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.restore();
  const moonX = 1085, moonY = lerp(210, 92, night);
  ctx.save();
  ctx.shadowColor = '#ffe9b0'; ctx.shadowBlur = 42;
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(moonX, moonY, 34, 0, 7); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(214,190,150,0.55)';
  for (const [cx, cy, cr] of [[-11, -7, 7], [9, 9, 5], [13, -13, 4]]) {
    ctx.beginPath(); ctx.arc(moonX + cx, moonY + cy, cr, 0, 7); ctx.fill();
  }
  ctx.restore();
  // Low sun glow at dusk.
  if (night < 0.85) {
    ctx.save(); ctx.globalAlpha = 0.55 * (1 - night);
    const glow = ctx.createRadialGradient(640, SURFACE, 10, 640, SURFACE, 520);
    glow.addColorStop(0, '#ffd98a'); glow.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, SURFACE);
    ctx.restore();
  }

  // Far rooftops + pagoda silhouette.
  ctx.fillStyle = mix('#4a3560', '#1a2044', night);
  ctx.beginPath(); ctx.moveTo(0, SURFACE);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, SURFACE - 58 - 34 * Math.abs(Math.sin(x * 0.011)));
  ctx.lineTo(W, SURFACE); ctx.closePath(); ctx.fill();
  drawPagoda(ctx, 118, SURFACE - 6, night);

  // Stilt houses with lit windows.
  for (const [hi, house] of HOUSES.entries()) {
    const top = SURFACE - house.h;
    ctx.fillStyle = mix(house.wall, '#232a4e', night * 0.7);
    ctx.fillRect(house.x, top + 26, house.w, house.h - 26);
    ctx.fillStyle = mix(house.roof, '#2c2340', night * 0.7);
    ctx.beginPath();
    ctx.moveTo(house.x - 14, top + 30); ctx.lineTo(house.x + house.w / 2, top - 16);
    ctx.lineTo(house.x + house.w + 14, top + 30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,40,0.8)'; ctx.lineWidth = 5;
    for (const px of [house.x + 12, house.x + house.w - 12]) {
      ctx.beginPath(); ctx.moveTo(px, SURFACE - 6); ctx.lineTo(px, SURFACE + 46); ctx.stroke();
    }
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const wx = house.x + 18 + c * (house.w - 44) / 2, wy = top + 48 + r * 38;
      const lit = ((hi * 7 + r * 3 + c) % 4) !== 0;
      ctx.fillStyle = lit ? `rgba(255,${190 + Math.floor(30 * Math.sin(g.t * 2 + hi + c))},110,${0.55 + night * 0.45})` : 'rgba(24,28,54,0.9)';
      ctx.fillRect(wx, wy, 20, 24);
      ctx.strokeStyle = 'rgba(16,14,36,0.7)'; ctx.lineWidth = 2; ctx.strokeRect(wx, wy, 20, 24);
    }
  }
  drawLanternStrings(ctx, g);
}

function drawPagoda(ctx, x, base, night) {
  ctx.fillStyle = mix('#3d2c54', '#151b3c', night);
  let w = 104, y = base;
  for (let tier = 0; tier < 4; tier++) {
    ctx.fillRect(x - w / 2 + 14, y - 52, w - 28, 52);
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 8, y - 48); ctx.quadraticCurveTo(x, y - 78, x + w / 2 + 8, y - 48);
    ctx.quadraticCurveTo(x, y - 60, x - w / 2 - 8, y - 48); ctx.fill();
    y -= 62; w -= 18;
  }
  ctx.fillRect(x - 2, y - 26, 4, 30);
}

function drawLanternStrings(ctx, g) {
  const strings = [
    { x0: 210, y0: 168, x1: 640, y1: 128, sag: 64 },
    { x0: 640, y0: 128, x1: 1080, y1: 156, sag: 58 },
    { x0: 300, y0: 252, x1: 900, y1: 224, sag: 52 },
  ];
  for (const [si, s] of strings.entries()) {
    ctx.strokeStyle = 'rgba(20,18,44,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x0, s.y0);
    ctx.quadraticCurveTo((s.x0 + s.x1) / 2, Math.max(s.y0, s.y1) + s.sag, s.x1, s.y1); ctx.stroke();
    const count = 9;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const x = lerp(lerp(s.x0, (s.x0 + s.x1) / 2, t), lerp((s.x0 + s.x1) / 2, s.x1, t), t);
      const y = lerp(lerp(s.y0, Math.max(s.y0, s.y1) + s.sag, t), lerp(Math.max(s.y0, s.y1) + s.sag, s.y1, t), t);
      const sway = Math.sin(g.t * 1.3 + si * 2 + i * 1.7) * 3;
      const color = LANTERN_COLORS[(si * 3 + i) % LANTERN_COLORS.length];
      ctx.save();
      ctx.shadowColor = color; ctx.shadowBlur = 16 + g.night * 22;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(x + sway, y + 15, 10, 13, 0, 0, 7); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(90,40,20,0.85)';
      ctx.fillRect(x + sway - 5, y + 1, 10, 4); ctx.fillRect(x + sway - 5, y + 26, 10, 4);
      ctx.strokeStyle = 'rgba(120,50,30,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(x + sway, y + 15, 5, 13, 0, 0, 7); ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawWater(ctx, g) {
  const night = g.night;
  const deep = ctx.createLinearGradient(0, SURFACE, 0, H);
  deep.addColorStop(0, mix('#2e7d9b', '#173a63', night));
  deep.addColorStop(0.35, mix('#1d5f80', '#10294e', night));
  deep.addColorStop(1, mix('#0e3a56', '#081a36', night));
  ctx.fillStyle = deep; ctx.fillRect(0, SURFACE, W, H - SURFACE);

  // Lantern reflections: shimmering vertical streaks under the houses.
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const x = 300 + (i * 197.3) % 940;
    const len = 26 + (i * 53) % 90;
    const wob = Math.sin(g.t * 2.2 + i * 1.9) * 5;
    ctx.globalAlpha = 0.05 + night * 0.11;
    ctx.fillStyle = LANTERN_COLORS[i % LANTERN_COLORS.length];
    ctx.fillRect(x + wob, SURFACE + 6 + (i % 5) * 9, 3.5, len);
  }
  // Moon path.
  ctx.globalAlpha = 0.10 + night * 0.16; ctx.fillStyle = '#ffe9b0';
  for (let i = 0; i < 16; i++) {
    const y = SURFACE + 8 + i * 15;
    ctx.fillRect(1052 + Math.sin(g.t * 1.8 + i) * 14 - i * 1.6, y, 44 + i * 4, 3);
  }
  ctx.restore();

  // Caustic light webs drifting in the shallows.
  ctx.save(); ctx.strokeStyle = 'rgba(170,240,255,0.13)'; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const cx = (i * 241 + g.t * 14) % (W + 160) - 80;
    const cy = SURFACE + 52 + (i % 4) * 56;
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) {
      const px = cx + k * 22, py = cy + Math.sin(g.t * 2 + k * 1.3 + i) * 7;
      k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Sandy bed, stones, weed and a sunken lantern.
  ctx.fillStyle = mix('#7a6a4a', '#2c3350', night);
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H - 26 - 12 * Math.sin(x * 0.008 + 2));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = (i * 167.5) % W, y = H - 18 - (i * 29) % 26;
    ctx.fillStyle = i % 3 ? 'rgba(40,48,76,0.85)' : 'rgba(96,110,140,0.8)';
    ctx.beginPath(); ctx.ellipse(x, y, 12 + (i % 4) * 5, 6 + (i % 3) * 2, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(64,190,150,0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const x = 60 + (i * 211.7) % 1180, tall = 44 + (i * 37) % 70;
    ctx.beginPath(); ctx.moveTo(x, H - 24);
    ctx.quadraticCurveTo(x + Math.sin(g.t * 1.4 + i) * 12, H - 24 - tall * 0.6,
      x + Math.sin(g.t * 1.4 + i + 0.8) * 18, H - 24 - tall);
    ctx.stroke();
  }
  // Bubbles rising from the bed.
  ctx.save(); ctx.strokeStyle = 'rgba(210,245,255,0.5)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 22; i++) {
    const x = (i * 149.3) % W + Math.sin(g.t + i) * 6;
    const y = H - ((g.t * (14 + i % 5 * 4) + i * 67) % (H - SURFACE - 30));
    ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, 7); ctx.stroke();
  }
  ctx.restore();

  // Surface line with travelling ripples.
  ctx.save();
  ctx.strokeStyle = 'rgba(220,250,255,0.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURFACE + Math.sin(x * 0.028 + g.t * 2.4) * 2.4 + Math.sin(x * 0.011 - g.t * 1.3) * 2;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

// One fish portrait. `dir` is +1 facing right, -1 facing left; `scale` is
// body length in px. Silhouette mode renders the cruising shadow.
export function drawFish(ctx, x, y, scale, species, dir, t, { silhouette = false, alpha = 1, wiggle = 1 } = {}) {
  const L = scale, bodyH = species.ray ? L * 0.16 : L * 0.34;
  const tailSwing = Math.sin(t * 7 + x * 0.02) * 0.22 * wiggle;
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  const body = silhouette ? 'rgba(8,24,48,0.78)' : species.body;
  const belly = silhouette ? 'rgba(8,24,48,0.78)' : species.belly;
  const fin = silhouette ? 'rgba(8,24,48,0.7)' : species.fin;

  if (species.eel) {
    const eelPath = (lift) => {
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const px = L * 0.5 - k * L * 0.085;
        const py = Math.sin(t * 6 - k * 0.8) * L * 0.085 * wiggle + lift;
        k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
    };
    ctx.strokeStyle = fin; ctx.lineWidth = L * 0.115; ctx.lineCap = 'round';
    eelPath(-L * 0.045); ctx.stroke(); // dorsal ribbon
    ctx.strokeStyle = body; ctx.lineWidth = L * 0.085;
    eelPath(0); ctx.stroke();
    if (!silhouette) {
      ctx.strokeStyle = belly; ctx.lineWidth = L * 0.03;
      eelPath(L * 0.028); ctx.stroke();
    }
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.ellipse(-L * 0.55, Math.sin(t * 6 - 9.6) * L * 0.085, L * 0.07, L * 0.13, 0.5, 0, 7);
    ctx.fill();
  } else if (species.ray) {
    ctx.fillStyle = body;
    const flap = Math.sin(t * 3.4) * L * 0.1 * wiggle;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(0, -L * 0.34 - flap, -L * 0.42, -flap * 0.4);
    ctx.quadraticCurveTo(-L * 0.1, L * 0.1, L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.1, L * 0.24 + flap, -L * 0.42, flap * 0.4);
    ctx.quadraticCurveTo(0, L * 0.3 + flap, L * 0.5, 0);
    ctx.fill();
    ctx.strokeStyle = fin; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-L * 0.42, 0);
    ctx.quadraticCurveTo(-L * 0.75, Math.sin(t * 4) * 8, -L * 0.95, Math.sin(t * 4 + 1) * 12); ctx.stroke();
  } else {
    // Tail fin.
    ctx.save(); ctx.translate(-L * 0.42, 0); ctx.rotate(tailSwing);
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-L * 0.26, -bodyH * 0.85); ctx.lineTo(-L * 0.19, 0);
    ctx.lineTo(-L * 0.26, bodyH * 0.85); ctx.closePath(); ctx.fill();
    ctx.restore();
    // Dorsal + pectoral fins.
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(-L * 0.12, -bodyH * 0.42);
    ctx.quadraticCurveTo(L * 0.08, -bodyH * 1.05, L * 0.3, -bodyH * 0.4);
    ctx.quadraticCurveTo(L * 0.05, -bodyH * 0.28, -L * 0.12, -bodyH * 0.42); ctx.fill();
    ctx.save(); ctx.translate(L * 0.14, bodyH * 0.18); ctx.rotate(0.7 + Math.sin(t * 8) * 0.25 * wiggle);
    ctx.beginPath(); ctx.ellipse(0, bodyH * 0.3, L * 0.07, bodyH * 0.42, 0, 0, 7); ctx.fill();
    ctx.restore();
    // Body with a pale belly.
    const grad = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH / 2);
    grad.addColorStop(0, body); grad.addColorStop(0.62, body); grad.addColorStop(1, belly);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-L * 0.48, 0);
    ctx.quadraticCurveTo(-L * 0.1, -bodyH * 0.62, L * 0.28, -bodyH * 0.4);
    ctx.quadraticCurveTo(L * 0.52, -bodyH * 0.12, L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.52, bodyH * 0.2, L * 0.26, bodyH * 0.44);
    ctx.quadraticCurveTo(-L * 0.12, bodyH * 0.6, -L * 0.48, 0);
    ctx.fill();
    if (!silhouette) {
      // Scale arcs + a lateral stripe.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6;
      for (let s = 0; s < 4; s++) {
        ctx.beginPath(); ctx.arc(L * (0.02 - s * 0.13), 0, bodyH * 0.34, -1.1, 1.1); ctx.stroke();
      }
      ctx.strokeStyle = fin; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-L * 0.44, bodyH * 0.05);
      ctx.quadraticCurveTo(0, -bodyH * 0.08, L * 0.44, bodyH * 0.02); ctx.stroke();
      if (species.whiskers) {
        ctx.strokeStyle = belly; ctx.lineWidth = 2.5;
        for (const sgn of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(L * 0.48, bodyH * 0.14 * sgn);
          ctx.quadraticCurveTo(L * 0.68, bodyH * 0.3 * sgn, L * 0.78, bodyH * 0.1 * sgn); ctx.stroke();
        }
      }
    }
  }
  if (!silhouette) {
    // Eye + mouth.
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.36, -bodyH * 0.14, Math.max(3, L * 0.045), 0, 7); ctx.fill();
    ctx.fillStyle = '#16203c'; ctx.beginPath(); ctx.arc(L * 0.38, -bodyH * 0.14, Math.max(1.8, L * 0.026), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(22,32,60,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(L * 0.47, bodyH * 0.1, L * 0.05, 0.4, 2.4); ctx.stroke();
  }
  ctx.restore();
}

export function drawDockAndAngler(ctx, g) {
  // Dock planks jutting from the left bank.
  ctx.save();
  ctx.fillStyle = '#5a4030';
  for (let i = 0; i < 7; i++) ctx.fillRect(18 + i * 44, SURFACE - 14 + (i % 2) * 2, 40, 13);
  ctx.fillStyle = '#46301f';
  ctx.fillRect(10, SURFACE - 2, 322, 8);
  for (const px of [44, 168, 292]) ctx.fillRect(px, SURFACE, 13, 92);
  // Crates, a bucket and the creel basket.
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(52, SURFACE - 52, 44, 38);
  ctx.strokeStyle = '#543d24'; ctx.lineWidth = 3; ctx.strokeRect(52, SURFACE - 52, 44, 38);
  ctx.beginPath(); ctx.moveTo(52, SURFACE - 52); ctx.lineTo(96, SURFACE - 14); ctx.stroke();
  ctx.fillStyle = '#8a94a8';
  ctx.beginPath(); ctx.moveTo(268, SURFACE - 40); ctx.lineTo(302, SURFACE - 40);
  ctx.lineTo(297, SURFACE - 14); ctx.lineTo(273, SURFACE - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a87c48';
  ctx.beginPath(); ctx.ellipse(132, SURFACE - 26, 27, 19, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(132, SURFACE - 26, 27, 19, 0, i * 0.5, i * 0.5 + 0.4); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(132, SURFACE - 38, 24, Math.PI, 0); ctx.stroke();
  // Dock lantern on a post — the player's own light.
  ctx.fillStyle = '#3a2c20'; ctx.fillRect(318, SURFACE - 118, 7, 104);
  ctx.save();
  ctx.shadowColor = '#ffb35c'; ctx.shadowBlur = 30 + g.night * 26;
  ctx.fillStyle = '#ffc978';
  ctx.beginPath(); ctx.ellipse(321, SURFACE - 132, 14, 18, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#5a3420'; ctx.fillRect(311, SURFACE - 152, 20, 6); ctx.fillRect(311, SURFACE - 116, 20, 6);
  ctx.restore();

  // The angler: conical hat, coat, boots; pose follows the rod angle.
  const ax = 212, ay = SURFACE - 14, lean = g.rodLean;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(lean * 0.35);
  ctx.strokeStyle = '#2c3350'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-13, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -52); ctx.lineTo(17, -4); ctx.stroke();
  ctx.fillStyle = '#1d2438';
  ctx.fillRect(-22, -8, 17, 8); ctx.fillRect(10, -8, 18, 8); // boots
  const coat = ctx.createLinearGradient(0, -118, 0, -44);
  coat.addColorStop(0, '#2e7d8f'); coat.addColorStop(1, '#1d5468');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, -46); ctx.quadraticCurveTo(-21, -96, -11, -114);
  ctx.lineTo(13, -114); ctx.quadraticCurveTo(21, -92, 17, -46);
  ctx.quadraticCurveTo(0, -38, -17, -46); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-16, -74, 33, 7); // sash
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(2, -126, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8c87a'; // conical hat
  ctx.beginPath(); ctx.moveTo(-27, -132); ctx.lineTo(31, -132); ctx.lineTo(2, -156); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c4a356'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-27, -132); ctx.lineTo(31, -132); ctx.stroke();
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#256b7d'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(10, -104); ctx.lineTo(34, -88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -96); ctx.lineTo(27, -76); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(35, -88, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(28, -75, 6, 0, 7); ctx.fill();
  ctx.restore();
}

// Rod from grip to tip with a bend that grows with tension / cast charge.
export function rodTip(g) {
  const gripX = 212 + 34, gripY = SURFACE - 14 - 88;
  const angle = g.rodAngle; // radians, negative = raised
  const len = 235;
  return {
    gripX, gripY,
    tipX: gripX + Math.cos(angle) * len,
    tipY: gripY + Math.sin(angle) * len,
  };
}
export function drawRod(ctx, g) {
  const { gripX, gripY, tipX, tipY } = rodTip(g);
  const bend = g.rodBend; // 0 straight .. 1 deeply bowed
  const midX = (gripX + tipX) / 2, midY = (gripY + tipY) / 2 + bend * 46;
  const endX = tipX - bend * 34, endY = tipY + bend * 58;
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = '#6d4a2a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(gripX - 16, gripY + 10);
  ctx.quadraticCurveTo(midX, midY, endX, endY); ctx.stroke();
  ctx.strokeStyle = '#a8763e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(gripX - 16, gripY + 8);
  ctx.quadraticCurveTo(midX, midY - 2, endX, endY); ctx.stroke();
  // Reel spool.
  ctx.fillStyle = '#c8ccd8'; ctx.beginPath(); ctx.arc(gripX + 4, gripY + 14, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a6478'; ctx.beginPath(); ctx.arc(gripX + 4, gripY + 14, 4, 0, 7); ctx.fill();
  ctx.restore();
  return { tipX: endX, tipY: endY };
}

export function drawBobber(ctx, x, y, dip = 0) {
  ctx.save(); ctx.translate(x, y + dip);
  ctx.fillStyle = '#f4f0e6'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8483f'; ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, 0); ctx.fill();
  ctx.fillRect(-1.5, -19, 3, 12);
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, -20, 4, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawSplash(ctx, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    ctx.restore();
  }
}
export function drawRipples(ctx, ripples) {
  for (const r of ripples) {
    ctx.save();
    ctx.globalAlpha = clamp(1 - r.age / r.maxAge, 0, 1) * 0.75;
    ctx.strokeStyle = r.color || '#cfeeff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(r.x, SURFACE + 3, r.radius, r.radius * 0.22, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }
}
