// Lantern Estuary — The Night-Market Catch.
// One evening on a lantern-lit canal: charge a cast, read the nibbles,
// strike on the bite, then play the fish against the tension meter.
// Sell the creel at the night market, upgrade bait and rod, fill the
// journal, and see what the day was worth before the last lantern dims.
import { makeRng, clamp, lerp, fmtCoins } from './rng.js';
import { SPECIES, RARITIES, SHOP, rollSpecies } from './species.js';
import { SoundBank } from './audio.js';
import {
  W, H, SURFACE, rr, panel, label, drawSkyAndTown, drawWater,
  drawDockAndAngler, drawRod, drawFish, drawBobber, drawSplash, drawRipples,
} from './art.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261213) || 20261213;
const shotScene = params.get('shot');
const rng = makeRng(seed);
const sound = new SoundBank();

const DAY_SECONDS = 240;
const g = {
  t: 0, state: 'title', overlay: null, paused: false,
  night: 0.25, timeLeft: DAY_SECONDS, dayOver: false,
  coins: 40, earned: 0, creel: 0, streak: 0, bestStreak: 0,
  casts: 0, hooked: 0, escaped: 0, snapped: 0,
  journal: new Map(), // speciesId -> {count, bestKg, totalValue}
  owned: new Set(), baitTier: 0, rodTier: 0, lantern: false, bigCreel: false,
  questDone: false, message: '', messageT: 0,
  rodAngle: -0.62, rodBend: 0.08, rodLean: 0,
  mouseX: 820, mouseY: 300, holding: false,
  charge: 0, chargeDir: 1,
  bobber: null, // {x, y, vx, vy, flying}
  shadows: [], particles: [], ripples: [], floaters: [],
  wait: null, fight: null, lastCatch: null,
  hotspots: [{ x: 760, r: 52 }, { x: 1040, r: 44 }],
  clickZones: [], reelTick: 0,
};

function spawnShadows() {
  g.shadows = [];
  for (let i = 0; i < 10; i++) {
    const species = rng.weighted(SPECIES.map((s) => ({ ...s })));
    const sp = SPECIES.find((s) => s.id === species.id);
    g.shadows.push({
      species: sp,
      x: rng.range(420, 1220),
      y: SURFACE + 46 + sp.depth * 190 + rng.range(-16, 16),
      dir: rng.chance(0.5) ? 1 : -1,
      speed: rng.range(14, 34),
      scale: rng.range(52, 96) * (sp.rarity >= 3 ? 1.5 : 1),
      phase: rng.range(0, 9),
    });
  }
}
spawnShadows();

function say(text, seconds = 2.6) { g.message = text; g.messageT = seconds; }
function burst(x, y, count, color = '#dff6ff', power = 130) {
  for (let i = 0; i < count; i++) {
    const a = rng.range(-Math.PI * 0.85, -Math.PI * 0.15), v = rng.range(power * 0.35, power);
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: rng.range(1.6, 4.2), life: rng.range(0.4, 0.95), maxLife: 0.95, color,
    });
  }
}
function ripple(x, radius = 14, color) {
  g.ripples.push({ x, radius, age: 0, maxAge: 1.5, color });
}
function floater(x, y, text, color = '#ffd166', size = 26) {
  g.floaters.push({ x, y, text, color, size, age: 0 });
}

// ---------- flow ----------
function startDay() {
  g.state = 'aim'; g.timeLeft = DAY_SECONDS; g.dayOver = false;
  say('Hold SPACE or mouse to charge your cast — release to throw!', 4);
}
function beginCharge() {
  if (g.state !== 'aim' || g.overlay || g.paused) return;
  g.state = 'charge'; g.charge = 0; g.chargeDir = 1;
}
function releaseCast() {
  if (g.state !== 'charge') return;
  const power = g.charge;
  const targetX = clamp(430 + power * 7.6, 430, 1190);
  g.bobber = { x: 470, y: SURFACE - 168, tx: targetX, t: 0, flying: true };
  g.casts++; g.state = 'cast'; sound.cast();
  g.rodAngle = -0.95;
}
function landBobber() {
  const x = g.bobber.tx;
  g.bobber = { x, y: SURFACE, flying: false };
  burst(x, SURFACE, 22); ripple(x, 18); ripple(x, 8);
  sound.splash();
  const inHotspot = g.hotspots.some((h) => Math.abs(h.x - x) < h.r);
  if (inHotspot) { floater(x, SURFACE - 54, '✦ FEEDING RING ✦', '#8ae6c3', 24); }
  const rolled = rollSpecies(rng, {
    night: g.night, baitTier: g.baitTier + (inHotspot ? 1 : 0), lantern: g.lantern,
  });
  // The nearest shadow turns out to be tonight's visitor.
  let nearest = g.shadows[0];
  for (const s of g.shadows) if (Math.abs(s.x - x) < Math.abs(nearest.x - x)) nearest = s;
  nearest.species = rolled.species;
  nearest.scale = 62 + rolled.sizeFrac * 66 + rolled.species.rarity * 9;
  g.wait = {
    fish: nearest, rolled, phase: 'approach',
    nibblesLeft: rng.int(1, 3), timer: rng.range(1.6, 3.2), dip: 0,
  };
  g.state = 'wait';
  say('Watch the bobber… strike only when it plunges!', 3);
}
function strike() {
  if (g.state === 'wait' && g.wait.phase === 'bite') {
    const { rolled, fish } = g.wait;
    g.hooked++;
    g.fight = {
      rolled, fish, dist: 100, tension: 34, slack: 0,
      surgeTimer: rng.range(1.4, 2.6), surging: 0, leap: 0, time: 0,
    };
    g.state = 'fight'; g.wait = null;
    burst(g.bobber.x, SURFACE, 34, '#ffffff', 180); ripple(g.bobber.x, 30);
    sound.splash(true); sound.bite();
    floater(g.bobber.x, SURFACE - 92, 'HOOKED!', '#ffd166', 40);
    say('Hold to reel — keep tension in the green!', 3.2);
  } else if (g.state === 'wait') {
    // Struck at a nibble: the fish bolts.
    g.wait.fish.dir = g.wait.fish.x < g.bobber.x ? -1 : 1;
    g.wait.fish.speed = 190;
    burst(g.bobber.x, SURFACE, 16); sound.splash();
    endCast('Too soon — it was only nibbling. The fish bolts!');
    g.streak = 0;
  }
}
function endCast(text) {
  g.state = 'aim'; g.bobber = null; g.wait = null; g.fight = null;
  if (text) say(text, 3);
  if (g.dayOver) showSummary();
}
function landFish() {
  const { rolled } = g.fight;
  const { species, kg, value } = rolled;
  g.streak++; g.bestStreak = Math.max(g.bestStreak, g.streak);
  const streakBonus = Math.round(value * Math.min(g.streak - 1, g.bigCreel ? 8 : 4) * 0.08);
  const total = value + streakBonus;
  g.coins += total; g.earned += total; g.creel++;
  const entry = g.journal.get(species.id) || { count: 0, bestKg: 0, totalValue: 0 };
  const isNew = entry.count === 0;
  entry.count++; entry.bestKg = Math.max(entry.bestKg, kg); entry.totalValue += total;
  g.journal.set(species.id, entry);
  g.lastCatch = { ...rolled, streakBonus, total, isNew, creelAfter: g.creel };
  burst(430, SURFACE - 40, 42, RARITIES[species.rarity].color, 200);
  burst(430, SURFACE - 40, 24, '#ffffff', 150);
  sound.splash(true); sound.fanfare(species.rarity); sound.coin();
  g.state = 'catch'; g.fight = null; g.bobber = null;
  checkQuest();
}
function checkQuest() {
  if (g.questDone) return;
  const rareCaught = [...g.journal.keys()].some((id) =>
    SPECIES.find((s) => s.id === id).rarity >= 2);
  if (g.creel >= 8 && g.earned >= 500 && rareCaught) {
    g.questDone = true; g.coins += 200; g.earned += 200;
    floater(W / 2, 150, '★ MARKET QUEST COMPLETE  +200 ★', '#ffd166', 34);
    sound.bell();
  }
}
function showSummary() {
  g.state = 'summary'; g.overlay = null;
  sound.bell();
}

// ---------- update ----------
function update(dt) {
  g.t += dt;
  if (g.messageT > 0) g.messageT -= dt;
  g.night = clamp(0.22 + (1 - g.timeLeft / DAY_SECONDS) * 0.78, 0.22, 1);
  if (!shotScene && ['aim', 'charge', 'cast', 'wait', 'fight', 'catch'].includes(g.state) && !g.paused && !g.overlay) {
    g.timeLeft -= dt;
    if (g.timeLeft <= 0 && !g.dayOver) {
      g.timeLeft = 0; g.dayOver = true;
      say('The last lantern dims — finish this cast!', 4);
      if (g.state === 'aim') showSummary();
    }
  }
  for (const h of g.hotspots) h.x += Math.sin(g.t * 0.16 + h.r) * dt * 9;

  // Cruising shadows.
  for (const s of g.shadows) {
    const isTarget = (g.wait && g.wait.fish === s) || (g.fight && g.fight.fish === s);
    if (!isTarget) {
      s.x += s.dir * s.speed * dt;
      s.y += Math.sin(g.t * 1.6 + s.phase) * dt * 7;
      if (s.x < 400) { s.x = 400; s.dir = 1; }
      if (s.x > 1240) { s.x = 1240; s.dir = -1; }
      s.speed = lerp(s.speed, 24, dt * 0.4);
    }
  }
  // Particles, ripples, floaters.
  for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt; }
  g.particles = g.particles.filter((p) => p.life > 0 && p.y < SURFACE + 26);
  for (const r of g.ripples) { r.age += dt; r.radius += dt * 46; }
  g.ripples = g.ripples.filter((r) => r.age < r.maxAge);
  for (const f of g.floaters) { f.age += dt; f.y -= dt * 34; }
  g.floaters = g.floaters.filter((f) => f.age < 2.2);

  // Rod pose eases toward the state's target.
  let targetAngle = -0.62, targetBend = 0.08, targetLean = 0;
  if (g.state === 'charge') { targetAngle = -0.62 - g.charge * 0.004; targetBend = 0.1 + g.charge * 0.004; targetLean = -0.12; }
  if (g.state === 'wait' || g.state === 'cast') { targetAngle = -0.5; targetBend = 0.16; }
  if (g.state === 'fight' && g.fight) {
    targetAngle = -0.78; targetBend = 0.25 + g.fight.tension / 100 * 0.75; targetLean = 0.16;
  }
  g.rodAngle = lerp(g.rodAngle, targetAngle, dt * 7);
  g.rodBend = lerp(g.rodBend, targetBend, dt * 7);
  g.rodLean = lerp(g.rodLean, targetLean, dt * 6);

  if (g.state === 'charge') {
    g.charge += g.chargeDir * dt * 95;
    if (g.charge >= 100) { g.charge = 100; g.chargeDir = -1; }
    if (g.charge <= 0) { g.charge = 0; g.chargeDir = 1; }
  }
  if (g.state === 'cast' && g.bobber) {
    g.bobber.t += dt * 1.35;
    const t = Math.min(1, g.bobber.t);
    g.bobber.x = lerp(470, g.bobber.tx, t);
    g.bobber.y = lerp(SURFACE - 168, SURFACE, t) - Math.sin(t * Math.PI) * 150;
    if (t >= 1) landBobber();
  }
  if (g.state === 'wait' && g.wait) updateWait(dt);
  if (g.state === 'fight' && g.fight) updateFight(dt);
}

function updateWait(dt) {
  const w = g.wait, fish = w.fish;
  const anchorX = g.bobber.x, anchorY = SURFACE + 52 + w.rolled.species.depth * 120;
  if (w.phase === 'approach') {
    fish.dir = fish.x < anchorX ? 1 : -1;
    fish.x = lerp(fish.x, anchorX - fish.dir * 46, dt * 0.85);
    fish.y = lerp(fish.y, anchorY, dt * 0.85);
    w.timer -= dt;
    if (w.timer <= 0) { w.phase = 'nibble'; w.timer = rng.range(0.7, 1.3); }
  } else if (w.phase === 'nibble') {
    fish.x = lerp(fish.x, anchorX - fish.dir * 30, dt * 2.2);
    fish.y = lerp(fish.y, SURFACE + 34, dt * 2.2);
    w.timer -= dt;
    w.dip = Math.max(0, Math.sin((1 - w.timer) * Math.PI)) * 7;
    if (w.timer <= 0) {
      ripple(anchorX, 10); sound.nibble();
      floater(anchorX + 26, SURFACE - 44, '…', '#cfeeff', 30);
      w.nibblesLeft--;
      if (w.nibblesLeft <= 0) {
        w.phase = 'bite'; w.timer = 0.95; w.dip = 16;
        burst(anchorX, SURFACE, 18, '#ffffff', 130); ripple(anchorX, 22, '#ffd166');
        sound.bite();
      } else { w.phase = 'approach'; w.timer = rng.range(0.8, 1.7); }
    }
  } else if (w.phase === 'bite') {
    w.timer -= dt; w.dip = 16 + Math.sin(g.t * 26) * 3;
    fish.y = lerp(fish.y, SURFACE + 26, dt * 5);
    if (w.timer <= 0) {
      fish.speed = 200; fish.dir = fish.x < anchorX ? -1 : 1;
      g.streak = 0;
      endCast('It spat the hook! Strike the instant it plunges.');
    }
  }
}

function updateFight(dt) {
  const f = g.fight, sp = f.rolled.species;
  f.time += dt;
  const safeHi = 62 + g.rodTier * 11;         // top of the green zone
  const reelRate = (17 + g.rodTier * 4) / Math.sqrt(sp.fight);
  f.surgeTimer -= dt;
  if (f.surgeTimer <= 0 && f.surging <= 0) {
    f.surging = rng.range(0.7, 1.2);
    f.surgeTimer = rng.range(1.8, 3.4) / (0.7 + sp.surge * 0.3);
    floater(f.fish.x, SURFACE - 70, 'IT LUNGES!', '#ff9a8a', 24);
    burst(f.fish.x, SURFACE, 20, '#ffffff', 160); sound.splash();
    if (rng.chance(0.4)) f.leap = 1;
  }
  if (f.surging > 0) {
    f.surging -= dt;
    f.tension += sp.surge * 26 * dt;
    f.dist = Math.min(100, f.dist + sp.surge * 3.2 * dt);
  }
  if (g.holding) {
    const efficiency = f.tension >= 22 && f.tension <= safeHi ? 1 : 0.45;
    f.dist -= reelRate * efficiency * dt;
    f.tension += (26 + sp.fight * 7) * dt;
    f.slack = 0;
    g.reelTick -= dt;
    if (g.reelTick <= 0) { sound.reel(); g.reelTick = 0.09; }
  } else {
    f.tension -= 46 * dt;
    f.dist = Math.min(100, f.dist + 1.5 * sp.fight * dt);
    if (f.tension < 9) {
      f.slack += dt;
      if (f.slack > 2.6) {
        g.escaped++; g.streak = 0;
        endCast('Slack line — it shook free and vanished into the dark.');
        return;
      }
    } else f.slack = Math.max(0, f.slack - dt);
  }
  f.tension = clamp(f.tension, 0, 112);
  if (f.tension >= 100) {
    g.snapped++; g.streak = 0;
    burst(f.fish.x, SURFACE, 30, '#ffd166', 200); sound.snap();
    endCast('SNAP! The line parted — ease off when it lunges.');
    return;
  }
  // The fish is drawn toward the dock as distance falls; it leaps near the end.
  const targetX = lerp(392, g.bobber.x, f.dist / 100);
  f.fish.dir = f.surging > 0 ? 1 : -1;
  f.fish.x = lerp(f.fish.x, targetX, dt * 3.2);
  const baseY = SURFACE + 40 + sp.depth * 110;
  f.leap = Math.max(0, f.leap - dt * 1.4);
  f.fish.y = lerp(f.fish.y, baseY - Math.sin(Math.min(1, f.leap) * Math.PI) * 118, dt * 6);
  if (f.leap > 0.25 && rng.chance(dt * 22)) burst(f.fish.x, SURFACE, 5, '#ffffff', 120);
  if (f.dist <= 0) landFish();
}

// ---------- drawing ----------
function drawHud() {
  panel(ctx, 14, 12, 1252, 58, 'rgba(13,18,42,0.82)');
  label(ctx, '🏮 LANTERN ESTUARY', 34, 41, { size: 25, color: '#ffd166' });
  const mins = Math.floor(g.timeLeft / 60), secs = Math.floor(g.timeLeft % 60);
  const clock = g.dayOver ? 'LAST CAST' : `${mins}:${String(secs).padStart(2, '0')} left`;
  label(ctx, `🪙 ${fmtCoins(g.coins)}`, 392, 41, { size: 24, color: '#ffe9a8' });
  label(ctx, `🧺 Creel ${g.creel}`, 540, 41, { size: 24 });
  label(ctx, `🔥 Streak ${g.streak}`, 700, 41, { size: 24, color: g.streak >= 3 ? '#ffb35c' : '#f4ecd8' });
  label(ctx, `🌙 ${clock}`, 868, 41, { size: 21, color: '#bcd2ff' });
  // Day progress ribbon.
  rr(ctx, 34, 62, 1212, 5, 3); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  rr(ctx, 34, 62, 1212 * clamp(g.timeLeft / DAY_SECONDS, 0, 1), 5, 3);
  ctx.fillStyle = '#ffb35c'; ctx.fill();
  // Buttons.
  g.clickZones = g.clickZones.filter((z) => z.overlay);
  const buttons = [
    { text: '🛒 Market [B]', x: 1036, act: () => toggleOverlay('shop') },
    { text: '📖 Ledger [L]', x: 1152, act: () => toggleOverlay('ledger') },
  ];
  for (const b of buttons) {
    rr(ctx, b.x, 22, 106, 38, 9);
    ctx.fillStyle = 'rgba(255,209,102,0.16)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    label(ctx, b.text, b.x + 53, 41, { size: 16, align: 'center' });
    g.clickZones.push({ x: b.x, y: 22, w: 106, h: 38, act: b.act });
  }
  // Quest ribbon.
  const rareCaught = [...g.journal.keys()].some((id) => SPECIES.find((s) => s.id === id).rarity >= 2);
  const quest = g.questDone
    ? '★ Market quest complete — the stall-keeper bows to you ★'
    : `Market quest: catch 8 (${Math.min(g.creel, 8)}/8) · earn 500 (${Math.min(g.earned, 500)}/500) · land a Rare+ (${rareCaught ? '✓' : '…'}) → +200`;
  label(ctx, quest, W / 2, 92, { size: 19, align: 'center', color: '#ffe9c4' });
}

function drawPrompt() {
  const prompts = {
    title: 'Click or press ENTER to fish the evening market',
    aim: 'HOLD mouse / SPACE to charge — release to cast into a glowing feeding ring',
    charge: 'Release to cast! Farther rings hide rarer fish…',
    cast: 'Away it goes…',
    wait: g.wait && g.wait.phase === 'bite' ? '‼ STRIKE NOW — click / SPACE ‼' : 'Wait for the plunge… nibbles are a trap',
    fight: g.holding ? 'Reeling… watch the tension!' : 'HOLD to reel · release when it lunges · never let the line go slack',
    catch: 'Click / ENTER to cast again · B market · L ledger',
    summary: 'ENTER to fish another evening',
  };
  const text = g.messageT > 0 ? g.message : (prompts[g.state] || '');
  if (!text) return;
  panel(ctx, 240, H - 56, 800, 44, 'rgba(13,18,42,0.85)');
  const urgent = g.state === 'wait' && g.wait && g.wait.phase === 'bite';
  label(ctx, text, W / 2, H - 34, {
    size: urgent ? 27 : 21, align: 'center',
    color: urgent ? '#ffd166' : '#f4ecd8',
  });
}

function drawChargeMeter() {
  if (g.state !== 'charge' && g.state !== 'aim') return;
  const x = 470, y = SURFACE - 196, w = 560;
  panel(ctx, x - 16, y - 34, w + 32, 66, 'rgba(13,18,42,0.8)');
  label(ctx, 'CAST POWER', x, y - 14, { size: 17, color: '#ffd166' });
  rr(ctx, x, y, w, 18, 9); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fe0a8'); grad.addColorStop(0.6, '#ffd166'); grad.addColorStop(1, '#ff7a6b');
  rr(ctx, x, y, w * g.charge / 100, 18, 9); ctx.fillStyle = grad; ctx.fill();
  // Landing marker preview on the water.
  const tx = clamp(430 + g.charge * 7.6, 430, 1190);
  ctx.save();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.ellipse(tx, SURFACE + 4, 34, 9, 0, 0, 7); ctx.stroke();
  ctx.restore();
}

function drawTensionMeter() {
  if (g.state !== 'fight' || !g.fight) return;
  const f = g.fight, safeHi = 62 + g.rodTier * 11;
  const x = 470, y = 142, w = 560;
  panel(ctx, x - 16, y - 36, w + 32, 96, 'rgba(13,18,42,0.86)');
  label(ctx, `🎣 ${f.rolled.species.name} — ${f.rolled.kg.toFixed(1)} kg`, x, y - 16, { size: 21, color: RARITIES[f.rolled.species.rarity].color });
  label(ctx, `distance ${Math.max(0, Math.ceil(f.dist))} m`, x + w, y - 16, { size: 18, align: 'right', color: '#bcd2ff' });
  // Tension bar with slack / green / danger zones.
  rr(ctx, x, y, w, 22, 10); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.save(); rr(ctx, x, y, w, 22, 10); ctx.clip();
  ctx.fillStyle = 'rgba(111,195,255,0.5)'; ctx.fillRect(x, y, w * 0.22, 22);
  ctx.fillStyle = 'rgba(127,224,168,0.75)'; ctx.fillRect(x + w * 0.22, y, w * (safeHi - 22) / 100, 22);
  ctx.fillStyle = 'rgba(255,209,102,0.65)'; ctx.fillRect(x + w * safeHi / 100, y, w * (92 - safeHi) / 100, 22);
  ctx.fillStyle = 'rgba(232,72,63,0.8)'; ctx.fillRect(x + w * 0.92, y, w * 0.08, 22);
  ctx.restore();
  const nx = x + w * clamp(f.tension, 0, 100) / 100;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#16203c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(nx, y - 7); ctx.lineTo(nx - 8, y - 18); ctx.lineTo(nx + 8, y - 18); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillRect(nx - 2, y, 4, 22);
  label(ctx, 'SLACK', x + w * 0.11, y + 38, { size: 14, align: 'center', color: '#6fc3ff' });
  label(ctx, 'KEEP IT HERE', x + w * (22 + safeHi) / 200, y + 38, { size: 15, align: 'center', color: '#7fe0a8' });
  label(ctx, 'SNAP!', x + w * 0.96, y + 38, { size: 14, align: 'center', color: '#ff8a7a' });
  if (f.slack > 0.4) label(ctx, `⚠ slack line — it is shaking free!`, x + w / 2, y + 38, { size: 16, align: 'center', color: '#ffd166' });
}

function drawLineAndBobber(tip) {
  if (!g.bobber) return;
  const b = g.bobber;
  const dip = g.wait ? g.wait.dip : 0;
  const fightFish = g.fight ? g.fight.fish : null;
  const endX = fightFish ? fightFish.x + fightFish.dir * fightFish.scale * 0.5 : b.x;
  const endY = fightFish ? fightFish.y : b.y + dip;
  ctx.save();
  ctx.strokeStyle = 'rgba(244,240,230,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY);
  const sag = g.state === 'fight' ? clamp(60 - g.fight.tension, 2, 60) : 34;
  ctx.quadraticCurveTo((tip.tipX + endX) / 2, Math.max(tip.tipY, endY) + sag, endX, endY);
  ctx.stroke();
  ctx.restore();
  if (!fightFish) drawBobber(ctx, b.x, b.y, dip);
  if (g.state === 'wait' && g.wait.phase === 'bite') {
    const pulse = 1 + Math.sin(g.t * 14) * 0.16;
    label(ctx, '!', b.x, SURFACE - 74, { size: 64 * pulse, align: 'center', color: '#ffd166' });
  }
}

function drawHotspots() {
  if (!['aim', 'charge'].includes(g.state)) return;
  for (const h of g.hotspots) {
    ctx.save();
    ctx.strokeStyle = 'rgba(138,230,195,0.85)'; ctx.lineWidth = 3;
    const r = h.r + Math.sin(g.t * 2.6 + h.r) * 5;
    ctx.beginPath(); ctx.ellipse(h.x, SURFACE + 5, r, r * 0.24, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(138,230,195,0.4)';
    ctx.beginPath(); ctx.ellipse(h.x, SURFACE + 5, r * 0.62, r * 0.15, 0, 0, 7); ctx.stroke();
    label(ctx, '✦', h.x, SURFACE - 26 + Math.sin(g.t * 2.6 + h.r) * 4, { size: 24, align: 'center', color: '#8ae6c3' });
    ctx.restore();
  }
}

function drawTitle() {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,36,0.42)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 300, 128, 680, 372, 'rgba(15,20,46,0.92)');
  label(ctx, '🏮 LANTERN ESTUARY 🏮', W / 2, 186, { size: 46, align: 'center', color: '#ffd166' });
  label(ctx, '— The Night-Market Catch —', W / 2, 230, { size: 24, align: 'center', color: '#ffb3c8' });
  const lines = [
    'One evening, one rod, a canal full of lantern light.',
    '',
    '🎣  HOLD to charge a cast, release into a feeding ring',
    '👀  Nibbles telegraph — strike only on the plunge',
    '💪  Play the tension meter: green reels, red snaps, slack escapes',
    '🛒  Sell to the market, upgrade bait & rod, fill the journal',
    '',
    'Market quest: 8 fish · 500 coins · one Rare or better',
  ];
  lines.forEach((line, i) =>
    label(ctx, line, W / 2, 276 + i * 27, { size: 20, align: 'center', weight: 500 }));
  const pulse = 0.75 + Math.sin(g.t * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  label(ctx, '▶  CLICK or ENTER to cast off  ◀', W / 2, 478, { size: 26, align: 'center', color: '#7fe0a8' });
  ctx.restore();
}

function drawCatchCard() {
  const c = g.lastCatch; if (!c) return;
  const rarity = RARITIES[c.species.rarity];
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,36,0.38)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 132, 500, 420, 'rgba(15,20,46,0.94)');
  label(ctx, c.isNew ? '✦ NEW SPECIES FOR THE JOURNAL ✦' : 'CAUGHT!', W / 2, 172,
    { size: 21, align: 'center', color: '#8ae6c3' });
  // Portrait pool.
  rr(ctx, 440, 196, 400, 168, 16);
  const pool = ctx.createLinearGradient(0, 196, 0, 364);
  pool.addColorStop(0, '#2e7d9b'); pool.addColorStop(1, '#0e3a56');
  ctx.fillStyle = pool; ctx.fill();
  ctx.strokeStyle = rarity.color; ctx.lineWidth = 3; ctx.stroke();
  drawFish(ctx, W / 2, 282, 205 + c.sizeFrac * 55, c.species, 1, g.t, { wiggle: 1.4 });
  label(ctx, c.species.name, W / 2, 396, { size: 36, align: 'center', color: rarity.color });
  label(ctx, `${'★'.repeat(rarity.stars)}${'☆'.repeat(5 - rarity.stars)}  ${rarity.name}`, W / 2, 430,
    { size: 22, align: 'center', color: '#ffd166' });
  label(ctx, `${c.kg.toFixed(2)} kg   ·   sold for 🪙 ${c.value}${c.streakBonus ? `  + streak ${c.streakBonus}` : ''}  =  ${c.total}`,
    W / 2, 464, { size: 23, align: 'center' });
  label(ctx, `🧺 Creel now holds ${c.creelAfter} fish · day's takings 🪙 ${fmtCoins(g.earned)}`,
    W / 2, 498, { size: 20, align: 'center', color: '#bcd2ff' });
  label(ctx, `“${c.species.note}”`, W / 2, 528, { size: 18, align: 'center', color: '#d8cdb2', weight: 500 });
  ctx.restore();
}

function drawLedgerShop() {
  // One market board: journal on the left, stall on the right,
  // and the day's worth in a banner across the top.
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,36,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 90, 92, 1100, 548, 'rgba(15,20,46,0.96)');
  label(ctx, g.overlay === 'shop' ? '🛒 THE NIGHT MARKET' : '📖 ANGLER’S LEDGER', 130, 132, { size: 34, color: '#ffd166' });
  label(ctx, `Day's worth so far:  🪙 ${fmtCoins(g.earned)} earned  ·  🧺 ${g.creel} fish  ·  🔥 best streak ${g.bestStreak}  ·  purse 🪙 ${fmtCoins(g.coins)}`,
    130, 172, { size: 22, color: '#ffe9a8' });
  label(ctx, '✕ close [Esc]', 1150, 132, { size: 19, align: 'right', color: '#bcd2ff' });
  g.clickZones.push({ x: 1040, y: 112, w: 120, h: 40, overlay: true, act: () => toggleOverlay(null) });

  // Journal column.
  label(ctx, 'JOURNAL — species landed', 130, 212, { size: 19, color: '#8ae6c3' });
  SPECIES.forEach((sp, i) => {
    const entry = g.journal.get(sp.id);
    const col = i < 6 ? 0 : 1, row = i % 6;
    const x = 130 + col * 300, y = 244 + row * 58;
    rr(ctx, x, y - 24, 284, 50, 10);
    ctx.fillStyle = entry ? 'rgba(255,209,102,0.10)' : 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.strokeStyle = entry ? RARITIES[sp.rarity].color : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5; ctx.stroke();
    if (entry) {
      drawFish(ctx, x + 44, y + 1, 64, sp, 1, g.t + i, { wiggle: 0.5 });
      label(ctx, sp.name, x + 88, y - 9, { size: 17, color: RARITIES[sp.rarity].color });
      label(ctx, `×${entry.count} · best ${entry.bestKg.toFixed(1)} kg · 🪙${fmtCoins(entry.totalValue)}`,
        x + 88, y + 13, { size: 15, color: '#d8cdb2', weight: 500 });
    } else {
      label(ctx, '? ? ?', x + 44, y + 1, { size: 20, align: 'center', color: '#5a6a8f' });
      label(ctx, `${RARITIES[sp.rarity].name} — not yet landed`, x + 88, y + 1,
        { size: 16, color: '#7a88ab', weight: 500 });
    }
  });
  const found = g.journal.size;
  label(ctx, `Journal ${found} / ${SPECIES.length} species`, 130, 612, { size: 19, color: '#bcd2ff' });

  // Shop column.
  const sx = 770;
  label(ctx, 'STALL — spend the day’s takings', sx, 212, { size: 19, color: '#8ae6c3' });
  SHOP.forEach((item, i) => {
    const y = 244 + i * 58;
    const owned = g.owned.has(item.id);
    const afford = g.coins >= item.price;
    rr(ctx, sx, y - 24, 380, 50, 10);
    ctx.fillStyle = owned ? 'rgba(127,224,168,0.14)' : afford ? 'rgba(255,209,102,0.12)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = owned ? '#7fe0a8' : afford ? '#ffd166' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5; ctx.stroke();
    label(ctx, item.name, sx + 16, y - 9, { size: 18, color: owned ? '#7fe0a8' : '#f4ecd8' });
    label(ctx, item.desc, sx + 16, y + 13, { size: 15, color: '#d8cdb2', weight: 500 });
    label(ctx, owned ? 'OWNED ✓' : `🪙 ${item.price}`, sx + 362, y + 1,
      { size: 19, align: 'right', color: owned ? '#7fe0a8' : afford ? '#ffd166' : '#8a94a8' });
    if (!owned) g.clickZones.push({
      x: sx, y: y - 24, w: 380, h: 50, overlay: true,
      act: () => buy(item),
    });
  });
  label(ctx, `Gear: bait tier ${g.baitTier} · rod tier ${g.rodTier}${g.lantern ? ' · storm lantern lit' : ''}${g.bigCreel ? ' · woven creel' : ''}`,
    sx, 612, { size: 18, color: '#bcd2ff' });
  ctx.restore();
}

function buy(item) {
  if (g.owned.has(item.id)) return;
  if (g.coins < item.price) { sound.denied(); say('Not enough coins — the stall-keeper shakes her head.', 2.4); return; }
  g.coins -= item.price; g.owned.add(item.id);
  if (item.kind === 'bait') g.baitTier = Math.max(g.baitTier, item.tier);
  if (item.kind === 'rod') g.rodTier = Math.max(g.rodTier, item.tier);
  if (item.kind === 'lamp') g.lantern = true;
  if (item.kind === 'creel') g.bigCreel = true;
  sound.buy();
  say(`${item.name} is yours!`, 2.4);
}

function drawHelp() {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,36,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 150, 600, 420, 'rgba(15,20,46,0.96)');
  label(ctx, 'HOW TO FISH', W / 2, 196, { size: 32, align: 'center', color: '#ffd166' });
  const lines = [
    'HOLD mouse / SPACE — charge the cast (power swings)',
    'RELEASE — throw; land in a ✦ feeding ring for rarer fish',
    'Nibbles (… and a dip) are a trap — wait for the plunge + !',
    'CLICK / SPACE on the plunge — strike and hook it',
    'HOLD to reel, RELEASE when it lunges',
    'Tension: blue = slack (escapes) · green = perfect · red = SNAP',
    'B market · L ledger · H help · M mute · P pause · R new evening',
    'Deeper into the night, rarer fish cruise the canal.',
  ];
  lines.forEach((line, i) =>
    label(ctx, line, W / 2, 246 + i * 36, { size: 20, align: 'center', weight: 500 }));
  label(ctx, 'Esc to close', W / 2, 548, { size: 18, align: 'center', color: '#bcd2ff' });
  ctx.restore();
}

function drawSummary() {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,36,0.5)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 330, 116, 620, 488, 'rgba(15,20,46,0.96)');
  label(ctx, '🌙 THE LAST LANTERN', W / 2, 168, { size: 38, align: 'center', color: '#ffd166' });
  label(ctx, 'What the day was worth', W / 2, 208, { size: 23, align: 'center', color: '#ffb3c8' });
  let best = null;
  for (const [id, e] of g.journal) {
    const sp = SPECIES.find((s) => s.id === id);
    if (!best || sp.rarity > best.sp.rarity) best = { sp, e };
  }
  const rows = [
    ['🧺 Fish in the creel', `${g.creel}`],
    ['🪙 Earned at the market', `${fmtCoins(g.earned)} coins`],
    ['📖 Journal species', `${g.journal.size} / ${SPECIES.length}`],
    ['🔥 Best streak', `${g.bestStreak}`],
    ['🎣 Casts · hooked · snapped · escaped', `${g.casts} · ${g.hooked} · ${g.snapped} · ${g.escaped}`],
    ['★ Market quest', g.questDone ? 'complete (+200)' : 'unfinished'],
    ['👑 Finest catch', best ? `${best.sp.name} (${best.e.bestKg.toFixed(1)} kg)` : '—'],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, 400, 262 + i * 42, { size: 21, weight: 500 });
    label(ctx, v, 880, 262 + i * 42, { size: 21, align: 'right', color: '#ffe9a8' });
  });
  const verdict = g.earned >= 1400 ? 'The stall-keeper names a lantern after you.'
    : g.earned >= 800 ? 'A fine evening — the market applauds.'
    : g.earned >= 350 ? 'Supper and a story, at least.'
    : 'The fish keep their secrets tonight.';
  label(ctx, verdict, W / 2, 568, { size: 21, align: 'center', color: '#8ae6c3' });
  ctx.restore();
}

function draw() {
  g.clickZones = g.clickZones.filter((z) => z.overlay && g.overlay);
  drawSkyAndTown(ctx, g);
  drawWater(ctx, g);
  drawHotspots();
  // Cruising shadows under the surface.
  for (const s of g.shadows) {
    const isFightFish = g.fight && g.fight.fish === s;
    if (isFightFish) continue;
    const nearBobber = g.wait && g.wait.fish === s;
    drawFish(ctx, s.x, s.y, s.scale, s.species, s.dir, g.t + s.phase,
      { silhouette: !nearBobber, alpha: nearBobber ? 0.95 : 0.8 });
  }
  drawRipples(ctx, g.ripples);
  drawDockAndAngler(ctx, g);
  const tip = drawRod(ctx, g);
  drawLineAndBobber(tip);
  if (g.fight) {
    const f = g.fight.fish;
    drawFish(ctx, f.x, f.y, f.scale, f.species, f.dir, g.t * 1.6, { wiggle: 1.8 });
    if (f.y < SURFACE + 6) { // spray where it breaks the surface
      ctx.save(); ctx.strokeStyle = 'rgba(230,250,255,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(f.x, SURFACE + 4, f.scale * 0.55, 11, 0, 0, 7); ctx.stroke();
      ctx.restore();
    }
  }
  drawSplash(ctx, g.particles);
  for (const f of g.floaters) {
    ctx.save(); ctx.globalAlpha = clamp(1.6 - f.age, 0, 1);
    label(ctx, f.text, f.x, f.y, { size: f.size, align: 'center', color: f.color });
    ctx.restore();
  }
  drawHud();
  drawChargeMeter();
  drawTensionMeter();
  if (g.state === 'title') drawTitle();
  if (g.state === 'catch') drawCatchCard();
  if (g.state === 'summary') drawSummary();
  if (g.overlay === 'shop' || g.overlay === 'ledger') drawLedgerShop();
  if (g.overlay === 'help') drawHelp();
  if (g.paused) {
    ctx.fillStyle = 'rgba(10,14,36,0.5)'; ctx.fillRect(0, 0, W, H);
    label(ctx, '⏸ PAUSED — P to resume', W / 2, H / 2, { size: 40, align: 'center', color: '#ffd166' });
  }
  drawPrompt();
}

// ---------- input ----------
function toggleOverlay(name) {
  g.overlay = g.overlay === name ? null : name;
  g.clickZones = g.clickZones.filter((z) => !z.overlay);
}
function press() {
  sound.wake();
  if (g.paused) return;
  if (g.state === 'title') { startDay(); return; }
  if (g.state === 'summary') { location.search = `?seed=${seed + 1}`; return; }
  if (g.overlay) return;
  if (g.state === 'aim') beginCharge();
  else if (g.state === 'wait') strike();
  else if (g.state === 'catch') { g.state = 'aim'; if (g.dayOver) showSummary(); }
}
function release() {
  if (g.state === 'charge') releaseCast();
}
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e); g.mouseX = p.x; g.mouseY = p.y;
});
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  sound.wake();
  for (const z of [...g.clickZones].reverse()) {
    if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) { z.act(); return; }
  }
  g.holding = true; press();
});
window.addEventListener('pointerup', () => { g.holding = false; release(); });
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === ' ' || key === 'enter') {
    e.preventDefault(); sound.wake();
    if (key === 'enter' && (g.state === 'title' || g.state === 'catch' || g.state === 'summary')) { press(); return; }
    g.holding = true; press();
  }
  else if (key === 'b') toggleOverlay('shop');
  else if (key === 'l') toggleOverlay('ledger');
  else if (key === 'h' || key === '?') toggleOverlay('help');
  else if (key === 'm') { sound.muted = !sound.muted; say(sound.muted ? '🔇 muted' : '🔊 sound on', 1.6); }
  else if (key === 'p') g.paused = !g.paused;
  else if (key === 'escape') { g.overlay = null; g.paused = false; }
  else if (key === 'r') location.search = `?seed=${seed + 1}`;
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') { g.holding = false; release(); }
});

// ---------- screenshot scenes (real renders of this same code) ----------
function seedDemoJournal() {
  const demo = [
    ['sprat', 4, 0.34, 38], ['perch', 3, 1.42, 64], ['bream', 2, 2.31, 88],
    ['koi', 1, 3.87, 132], ['catfish', 1, 5.64, 118], ['goby', 2, 0.71, 55],
  ];
  for (const [id, count, bestKg, totalValue] of demo) {
    g.journal.set(id, { count, bestKg, totalValue });
  }
  g.creel = 13; g.coins = 486; g.earned = 695; g.streak = 4; g.bestStreak = 5;
  g.casts = 17; g.hooked = 14; g.owned.add('bait1'); g.baitTier = 1;
}
function setupShot() {
  if (!shotScene) return;
  g.timeLeft = DAY_SECONDS * 0.42;
  if (shotScene === 'cover') {
    seedDemoJournal();
    const species = SPECIES.find((s) => s.id === 'leviathan');
    const fish = g.shadows[0];
    fish.species = species; fish.scale = 210; fish.x = 800; fish.y = SURFACE - 34; fish.dir = -1;
    g.bobber = { x: 800, y: SURFACE, flying: false };
    g.fight = {
      rolled: { species, kg: 31.4, value: 612, sizeFrac: 0.56 },
      fish, dist: 38, tension: 54, slack: 0, surgeTimer: 99, surging: 0.6, leap: 0.72, time: 9,
    };
    g.state = 'fight'; g.holding = true;
    burst(800, SURFACE, 46, '#ffffff', 230);
    burst(800, SURFACE, 20, '#ffd166', 170);
    ripple(800, 44, '#ffd166'); ripple(800, 24);
    floater(800, SURFACE - 150, 'THE LANTERN LEVIATHAN!', '#ffd166', 36);
  } else if (shotScene === 'cast') {
    seedDemoJournal(); g.creel = 6; g.coins = 214; g.earned = 301; g.streak = 2;
    g.state = 'wait';
    const fish = g.shadows[1];
    fish.species = SPECIES.find((s) => s.id === 'koi');
    fish.scale = 118; fish.x = 884; fish.y = SURFACE + 62; fish.dir = 1;
    g.bobber = { x: 930, y: SURFACE, flying: false };
    g.wait = {
      fish, rolled: { species: fish.species, kg: 3.2, value: 104, sizeFrac: 0.6 },
      phase: 'nibble', nibblesLeft: 1, timer: 0.5, dip: 8,
    };
    ripple(930, 26); ripple(930, 13, '#8ae6c3');
    floater(962, SURFACE - 52, '…', '#cfeeff', 40);
    say('A shadow circles the bobber… wait for the plunge!', 99);
  } else if (shotScene === 'catch') {
    seedDemoJournal();
    const species = SPECIES.find((s) => s.id === 'dragon');
    g.journal.set('dragon', { count: 1, bestKg: 4.12, totalValue: 312 });
    g.creel = 14; g.earned = 1007; g.coins = 798; g.streak = 5;
    g.lastCatch = {
      species, kg: 4.12, value: 289, sizeFrac: 0.75,
      streakBonus: 23, total: 312, isNew: true, creelAfter: 14,
    };
    g.state = 'catch';
    burst(430, SURFACE - 40, 30, '#c99aff', 190);
  } else if (shotScene === 'ledger') {
    seedDemoJournal();
    g.journal.set('dragon', { count: 1, bestKg: 4.12, totalValue: 312 });
    g.creel = 14; g.earned = 1007; g.coins = 798; g.streak = 5; g.bestStreak = 5;
    g.state = 'aim'; g.overlay = 'ledger';
  }
  // Freeze the demo state so the render is the composed scene.
  g.shotFrozen = true;
  setTimeout(() => { window.__shotReady = true; }, 450);
}
setupShot();
window.__lanternEstuary = g; // handy for play-testing in devtools

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!g.paused) {
    if (g.shotFrozen) {
      // Keep water, lanterns and fish alive; hold the composed game state.
      g.t += dt;
      for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt; }
      g.particles = g.particles.filter((p) => p.life > 0);
      for (const r of g.ripples) { r.age += dt; r.radius += dt * 30; }
      g.ripples = g.ripples.filter((r) => r.age < r.maxAge);
      if (g.fight) { g.rodAngle = -0.78; g.rodBend = 0.72; g.rodLean = 0.16; }
    } else update(dt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
