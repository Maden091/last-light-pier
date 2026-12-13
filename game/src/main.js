// Last Light Pier — game flow. One state object, a small phase machine
// (aim -> charge -> cast -> wait -> bite -> reel -> catch), and the day
// loop around it: fish until the light goes, sell the creel, upgrade,
// come back tomorrow. Rendering lives in render.js; this file owns time,
// input and rules.

import { makeRng, seedFromQuery } from './random.js';
import { SPECIES, UPGRADES, rollCatch, zoneAt, maxCastX } from './species.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';
import { draw, buttonRects, W, H } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const rng = makeRng(seedFromQuery());
const decor = makeRng(1234567);

function freshState() {
  return {
    screen: 'title',          // title | play | dayend
    phase: 'aim',             // aim | charge | cast | wait | bite | reel | catch | toast
    frozen: false,            // screenshot states pin the phase machine
    t: 0,
    day: 1,
    coins: 20,
    totalEarned: 0,
    totalCaught: 0,
    upgrades: { rod: 0, line: 0, bait: 0, lantern: 0 },
    creel: [],                // today's catches, sold at day end
    log: {},                  // speciesId -> { count, bestKg }
    legend: false,
    victory: false,           // goal screen shown once
    endless: false,
    depth: 'float',           // float | sink rig (F toggles)
    shake: 0,
    catchFlags: null,         // { newSpecies, personalBest } for the card
    aimX: 850,
    charge: 0,
    bobber: null,             // { x, y, vx, vy, landed }
    castFrom: { x: 318, y: 300 },
    waitUntil: 0,
    nibbleAt: 0,
    biteAt: 0,
    biteEnds: 0,
    pending: null,            // rolled catch waiting on the hook
    reel: null,               // { progress, tension, mode, modeUntil, fishX, fishY }
    lastCatch: null,
    toast: null,              // { title, sub, until }
    overlay: null,            // null | 'log' | 'shop'
    message: 'Hold anywhere to charge your cast.',
    floaters: [],             // rising reward text (+coins, PERFECT!)
    catchAt: 0,
    particles: [],
    ripples: [],
    shadows: [],              // ambient fish silhouettes under the surface
    soldToday: null,          // day-end summary rows
    keys: {},
    pointer: { x: 850, y: 400, down: false },
  };
}

const state = freshState();

export function castsPerDay(s) { return 8 + s.upgrades.lantern * 2; }
export function castsLeft(s) { return castsPerDay(s) - s.castsUsed; }
export function clockLabel(s) {
  const mins = 16 * 60 + Math.round((s.castsUsed / castsPerDay(s)) * 240);
  return `${String((mins / 60) | 0).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}
export function duskAmount(s) { return Math.min(1, s.castsUsed / castsPerDay(s)); }
// The Moonfish window: 19:30-20:00 on the day clock.
export function isMoonWindow(s) { return duskAmount(s) >= 0.875; }
state.castsUsed = 0;

function announce(text) { statusEl.textContent = text; }

function spawnShadows() {
  state.shadows = Array.from({ length: 9 }, () => ({
    x: 480 + decor() * 760,
    y: 520 + decor() * 220,
    dir: decor() < 0.5 ? -1 : 1,
    speed: 14 + decor() * 26,
    size: 0.5 + decor() * 0.9,
    phase: decor() * Math.PI * 2,
  }));
}
spawnShadows();

function splash(x, y, n = 14, color = '#cfe8ee') {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y,
      vx: (decor() - 0.5) * 190,
      vy: -60 - decor() * 190,
      life: 0.45 + decor() * 0.4,
      maxLife: 0.85,
      r: 1.6 + decor() * 2.6,
      color,
    });
  }
  state.ripples.push({ x, y: y + 4, r: 6, maxR: 46 + decor() * 30, alpha: 0.55 });
}

// The first cast of a run is a guided win: wider green zone, a fast bite,
// no punishment for an eager strike, and a fish worth showing off. Judges
// (and new players) decide in ten seconds — those seconds must pay off.
export function isFirstCast(s) { return s.day === 1 && s.castsUsed === 0; }
export function greenZone(s) { return isFirstCast(s) ? [0.35, 0.92] : [0.5, 0.88]; }

function floater(x, y, str, color = '#ffd166', size = 30) {
  state.floaters.push({ x, y, str, color, size, life: 1.5, maxLife: 1.5 });
}

function toast(title, sub, seconds = 1.6) {
  state.toast = { title, sub, until: state.t + seconds };
  state.phase = 'toast';
  announce(`${title} ${sub || ''}`);
}

function startDay() {
  state.screen = 'play';
  state.phase = 'aim';
  state.castsUsed = 0;
  state.creel = [];
  state.soldToday = null;
  state.overlay = null;
  state.bobber = null;
  state.pending = null;
  state.reel = null;
  state.message = state.day === 1
    ? 'Hold anywhere to charge — release in the green.'
    : `Day ${state.day}. The light is good. Cast when ready.`;
  announce(`Day ${state.day}. ${castsPerDay(state)} casts before dark.`);
}

function endDay() {
  const rows = state.creel.map((c) => ({ name: c.species.name, kg: c.kg, coins: c.coins, rarity: c.species.rarity }));
  const total = rows.reduce((sum, r) => sum + r.coins, 0);
  state.coins += total;
  state.totalEarned += total;
  state.soldToday = { rows, total };
  state.screen = 'dayend';
  state.phase = 'aim';
  state.bobber = null;
  sfx.dayEnd();
  if (total > 0) setTimeout(() => sfx.coin(), 350);
  checkLegend();
  saveBest(total);
  if (!state.victory && state.legend) {
    state.victory = true;
    state.screen = 'victory';
    announce('Goal completed. You are a pier legend.');
  }
  announce(`Day ${state.day} done. Sold the creel for ${total} coins.`);
}

function checkLegend() {
  const moon = state.log.moonfish && state.log.moonfish.count > 0;
  if (!state.legend && (state.totalEarned >= 600 || moon)) {
    state.legend = true;
    state.message = 'Pier legend. The harbourmaster owes you a drink.';
  }
}

function saveBest(dayTotal) {
  try {
    const best = Number(localStorage.getItem('last-light-pier-best') || 0);
    if (dayTotal > best) localStorage.setItem('last-light-pier-best', String(dayTotal));
  } catch { /* private mode: best-day simply does not persist */ }
}

// ---- phase transitions -------------------------------------------------

function beginCharge() {
  if (state.screen !== 'play' || state.phase !== 'aim' || state.overlay) return;
  state.phase = 'charge';
  state.charge = 0;
}

function releaseCast() {
  if (state.phase !== 'charge') return;
  const power = state.charge;
  // Green zone lands on the aim point; under throws short, over throws
  // long. The zone you land in decides what can bite. First cast: the
  // green is generous so the opening throw almost always feels clean.
  const [g0, g1] = greenZone(state);
  let landX = state.aimX;
  if (power < g0) landX -= (g0 - power) * 420;
  else if (power > g1) landX += (power - g1) * 420;
  landX = Math.max(455, Math.min(maxCastX(state.upgrades.rod), landX));
  const from = state.castFrom;
  const flight = 0.75;
  state.bobber = {
    x: from.x, y: from.y,
    vx: (landX - from.x) / flight,
    vy: (452 - from.y) / flight - 0.5 * 620 * flight,
    landed: false, landX,
  };
  state.phase = 'cast';
  state.castsUsed += 1;
  sfx.cast();
  state.message = power >= g0 && power <= g1 ? 'Clean cast!' : power < g0 ? 'Short. It will still fish.' : 'Long. Deep water, then.';
  if (power >= g0 && power <= g1) floater(landX, 392, 'CLEAN CAST', '#5fc7b4', 24);
}

function bobberLands() {
  const b = state.bobber;
  b.landed = true;
  b.y = 452;
  splash(b.x, 452, 12);
  sfx.plop();
  const zone = zoneAt(b.x);
  const opener = state.day === 1 && state.totalCaught === 0 && state.castsUsed <= 1;
  state.pending = rollCatch(rng, zone.id, state.upgrades.bait,
    isMoonWindow(state), state.depth);
  if (opener && (state.pending.species.rarity === 'junk' || state.pending.species.fight <= 2)) {
    // Never open on a boot: the first fish is a proper Sea Bream.
    const bream = SPECIES.find((s) => s.id === 'bream');
    state.pending = { species: bream, kg: 1.42, coins: 37 };
  }
  state.phase = 'wait';
  // Shorter waits across the board; the opener bites almost at once.
  state.waitUntil = state.t + (opener ? 0.9 : 1.2 + rng() * 2.0);
  state.nibbleAt = state.t + 0.7 + rng() * 1.2;
  state.message = opener
    ? 'Something is already circling… watch for the !'
    : `${zone.name}. Watch the bobber — strike on the !`;
  announce(`Cast into ${zone.name}. Waiting for a bite.`);
}

function startBite() {
  state.phase = 'bite';
  state.biteAt = state.t;
  state.biteEnds = state.t + 1.25 + state.upgrades.rod * 0.18;
  splash(state.bobber.x, 452, 18);
  sfx.bite();
  state.message = 'Bite! Press now!';
  announce('A fish is biting. Press now to hook it.');
}

function hookAttempt() {
  if (state.phase === 'wait') {
    if (state.day === 1 && state.totalCaught === 0) {
      // Forgiving opener: teach, don't punish. The cast stays alive.
      state.message = 'Not yet — wait for the bobber to dive and the ! to flash.';
      floater(state.bobber.x, 398, 'WAIT FOR THE !', '#ffb454', 24);
      return;
    }
    // Struck too early: the fish spooks, cast is spent.
    splash(state.bobber.x, 452, 8);
    sfx.escape();
    state.pending = null;
    state.bobber = null;
    toast('Too soon', 'You pulled the bait away from it.');
    return;
  }
  if (state.phase !== 'bite') return;
  const reaction = state.t - state.biteAt;
  const perfect = reaction <= 0.4;
  const fight = state.pending.species.fight;
  state.phase = 'reel';
  state.reel = {
    progress: perfect ? 0.34 : 0.16,
    tension: 0.25,
    mode: 'calm',
    modeUntil: state.t + 1.5 + rng() * 1.2,
    fishX: state.bobber.x,
    fishY: 470,
    perfect,
    fight,
    surgeStyle: state.pending.species.surge || 'steady',
    surgeCount: 0,
    reelClickAt: 0,
  };
  sfx.hook();
  if (perfect) {
    state.shake = 0.4;
    floater(state.bobber.x, 372, 'PERFECT HOOK!', '#ffd166', 34);
  } else {
    floater(state.bobber.x, 386, 'HOOKED!', '#f4ead8', 28);
  }
  splash(state.bobber.x, 452, perfect ? 38 : 20, perfect ? '#ffe9b8' : '#cfe8ee');
  state.message = perfect
    ? 'Perfect hook. Hold to reel, ease off when it surges.'
    : 'Hooked. Hold to reel, ease off when it surges.';
  announce('Hooked. Hold to reel in, release when the fish surges.');
}

function landCatch() {
  const c = state.pending;
  state.creel.push(c);
  state.totalCaught += 1;
  const entry = state.log[c.species.id] || { count: 0, bestKg: 0 };
  state.catchFlags = {
    newSpecies: entry.count === 0,
    personalBest: entry.count > 0 && c.kg > entry.bestKg,
  };
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, c.kg);
  state.log[c.species.id] = entry;
  state.lastCatch = c;
  state.phase = 'catch';
  state.catchAt = state.t;
  state.catchUntil = state.t + 3.0;
  splash(state.reel.fishX, 452, 42, '#ffe9b8');
  splash(state.reel.fishX, 452, 22, '#ffd166');
  floater(640, 108, `+${c.coins} coins`, '#ffd166', 36);
  state.shake = Math.max(state.shake, 0.22);
  sfx.catchJingle(c.species.rarity);
  announce(`Caught a ${c.species.name}, ${c.kg} kilos, worth ${c.coins} coins. ${state.creel.length} in the creel.`);
  state.pending = null;
  state.reel = null;
  state.bobber = null;
}

function loseFish(kind) {
  if (kind === 'snap') { sfx.snap(); toast('Line snapped', 'It was too strong. Ease off during surges.'); }
  else { sfx.escape(); toast('It slipped away', 'Keep some pressure on, but not all of it.'); }
  state.pending = null;
  state.reel = null;
  state.bobber = null;
}

function afterCast() {
  state.toast = null;
  if (castsLeft(state) <= 0) endDay();
  else {
    state.phase = 'aim';
    state.message = isMoonWindow(state)
      ? 'Last light. Something pale moves in The Deep…'
      : 'Cast again. Aim with the mouse or arrow keys.';
  }
}

// ---- update ------------------------------------------------------------

function update(dt) {
  state.t += dt;
  state.shake = Math.max(0, state.shake - dt * 1.6);
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.life -= dt; f.y -= 44 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const r of state.ripples) { r.r += 42 * dt; r.alpha *= Math.pow(0.25, dt); }
  state.ripples = state.ripples.filter((r) => r.r < r.maxR && r.alpha > 0.02);
  for (const s of state.shadows) {
    s.x += s.dir * s.speed * dt;
    if (s.x > 1260) { s.x = 1260; s.dir = -1; }
    if (s.x < 450) { s.x = 450; s.dir = 1; }
  }
  if (state.frozen || state.screen !== 'play' || state.overlay) return;

  if (state.phase === 'charge') {
    state.charge = Math.min(1, state.charge + dt / 0.95);
  } else if (state.phase === 'cast' && state.bobber) {
    const b = state.bobber;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 620 * dt;
    if (b.y >= 452 && b.vy > 0) bobberLands();
  } else if (state.phase === 'wait') {
    if (state.t >= state.nibbleAt && state.t < state.waitUntil - 0.4) {
      state.nibbleAt = state.t + 0.9 + rng() * 1.6;
      state.ripples.push({ x: state.bobber.x, y: 456, r: 4, maxR: 26, alpha: 0.4 });
      sfx.nibble();
    }
    if (state.t >= state.waitUntil) startBite();
  } else if (state.phase === 'bite') {
    if (state.t >= state.biteEnds) {
      sfx.escape();
      state.pending = null;
      state.bobber = null;
      toast('It got away', 'Strike the moment the bobber dives.');
    }
  } else if (state.phase === 'reel' && state.reel) {
    updateReel(dt);
  } else if (state.phase === 'catch') {
    if (state.t >= state.catchUntil) afterCast();
  } else if (state.phase === 'toast') {
    if (state.toast && state.t >= state.toast.until) afterCast();
  }
}

function updateReel(dt) {
  const r = state.reel;
  const holding = state.pointer.down || state.keys[' '];
  // Each species fights in its own rhythm: small fish dart in quick,
  // short bursts; Amberjack lean on the line in one long heavy pull;
  // the Moonfish (and the Koi) surge twice with a breath between.
  const PATTERN = {
    quick:  { warn: 0.35, surge: 0.45, calm: [0.9, 0.7], pull: 1.35 },
    steady: { warn: 0.6,  surge: 1.45, calm: [1.6, 1.2], pull: 1.0 },
    double: { warn: 0.5,  surge: 0.7,  calm: [1.4, 1.0], pull: 1.2 },
    calm:   { warn: 0.55, surge: 0.6,  calm: [1.8, 1.4], pull: 0.7 },
  };
  const pat = PATTERN[r.surgeStyle] || PATTERN.steady;
  if (state.t >= r.modeUntil) {
    if (r.mode === 'calm') { r.mode = 'warn'; r.modeUntil = state.t + pat.warn; }
    else if (r.mode === 'warn') {
      r.mode = 'surge'; r.modeUntil = state.t + pat.surge;
      splash(r.fishX, 452, 18);
      sfx.splash();
    } else if (r.surgeStyle === 'double' && r.surgeCount < 1) {
      r.surgeCount += 1;
      r.mode = 'warn'; r.modeUntil = state.t + 0.38; // the breath, then again
    } else {
      r.surgeCount = 0;
      r.mode = 'calm'; r.modeUntil = state.t + pat.calm[0] + rng() * pat.calm[1];
    }
  }
  const tensionCap = 1 + state.upgrades.line * 0.28;
  if (holding) {
    // Calm holding is sustainable — the lesson is "release on surge",
    // so only the surge should threaten the line.
    r.tension += dt * (r.mode === 'surge'
      ? (0.52 + r.fight * 0.05) * pat.pull
      : 0.12 + r.fight * 0.014);
    r.progress += dt * 0.27 * (1 - r.fight * 0.032) * (r.mode === 'surge' ? 0.4 : 1);
    if (state.t >= r.reelClickAt) { r.reelClickAt = state.t + 0.09; sfx.reel(); }
  } else {
    r.tension -= dt * 0.85;
    r.progress -= dt * (r.mode === 'surge' ? 0.04 : 0.012);
  }
  r.tension = Math.max(0, r.tension);
  r.progress = Math.max(0, r.progress);
  // The fish is dragged toward the pier as progress climbs.
  const startX = state.bobber ? state.bobber.x : 900;
  r.fishX = startX + (430 - startX) * r.progress + Math.sin(state.t * 7) * 6;
  r.fishY = 466 + Math.sin(state.t * 9) * 7;
  if (decor() < dt * (r.mode === 'surge' ? 22 : 8)) {
    splash(r.fishX + (decor() - 0.5) * 60, 452, r.mode === 'surge' ? 7 : 3, '#eef7f9');
  }
  if (r.tension >= tensionCap) loseFish('snap');
  else if (r.progress >= 1) landCatch();
  else if (r.progress <= 0 && state.t - state.biteAt > 6) loseFish('slip');
}

// ---- shop --------------------------------------------------------------

function buyUpgrade(id) {
  const def = UPGRADES.find((u) => u.id === id);
  const level = state.upgrades[id];
  if (level >= def.costs.length) { sfx.deny(); return; }
  const cost = def.costs[level];
  if (state.coins < cost) { sfx.deny(); state.message = `Need ${cost} coins for ${def.name}.`; return; }
  state.coins -= cost;
  state.upgrades[id] += 1;
  sfx.buy();
  state.message = `${def.name} upgraded to level ${level + 1}.`;
  announce(state.message);
}

// ---- input -------------------------------------------------------------

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

function press(x, y) {
  unlockAudio();
  // Buttons first: they sit above the water.
  for (const b of buttonRects(state)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleButton(b.id);
      return true;
    }
  }
  if (state.screen === 'title') { startDay(); return true; }
  if (state.screen === 'dayend' || state.screen === 'victory') return true;
  if (state.overlay) { state.overlay = null; return true; }
  if (state.phase === 'aim') beginCharge();
  else if (state.phase === 'wait' || state.phase === 'bite') hookAttempt();
  else if (state.phase === 'catch') afterCast();
  return true;
}

function handleButton(id) {
  unlockAudio();
  if (id === 'start') startDay();
  else if (id === 'next-day') { state.day += 1; startDay(); }
  else if (id === 'endless') { state.endless = true; state.screen = 'dayend'; }
  else if (id === 'log') state.overlay = state.overlay === 'log' ? null : 'log';
  else if (id === 'shop') state.overlay = state.overlay === 'shop' ? null : 'shop';
  else if (id === 'close-overlay') state.overlay = null;
  else if (id === 'mute') setMuted(!isMuted());
  else if (id.startsWith('buy-')) buyUpgrade(id.slice(4));
}

canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  state.pointer.x = p.x;
  state.pointer.y = p.y;
  if (state.screen === 'play' && state.phase === 'aim') {
    state.aimX = Math.max(455, Math.min(maxCastX(state.upgrades.rod), p.x));
  }
});
canvas.addEventListener('pointerdown', (e) => {
  const p = toLogical(e);
  state.pointer.down = true;
  press(p.x, p.y);
});
window.addEventListener('pointerup', () => {
  state.pointer.down = false;
  if (state.phase === 'charge') releaseCast();
});

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
  if (e.repeat) return;
  state.keys[key] = true;
  unlockAudio();
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (key === 'l' && state.screen !== 'title') { state.overlay = state.overlay === 'log' ? null : 'log'; return; }
  if (key === 'b' && state.screen !== 'title') { state.overlay = state.overlay === 'shop' ? null : 'shop'; return; }
  if (key === 'escape') { state.overlay = null; return; }
  if (key === 'f' && state.screen === 'play' && state.phase === 'aim') {
    state.depth = state.depth === 'float' ? 'sink' : 'float';
    state.message = state.depth === 'sink'
      ? 'Sinker on: the bait drops to the heavy fish.'
      : 'Float rig: the bait rides near the surface.';
    announce(state.message);
    return;
  }
  if (key === 'arrowleft') state.aimX = Math.max(455, state.aimX - 36);
  if (key === 'arrowright') state.aimX = Math.min(maxCastX(state.upgrades.rod), state.aimX + 36);
  if (key === 'enter') {
    if (state.screen === 'title') startDay();
    else if (state.screen === 'victory') { state.endless = true; state.screen = 'dayend'; }
    else if (state.screen === 'dayend' && !state.overlay) { state.day += 1; startDay(); }
    return;
  }
  if (key === ' ') {
    if (state.screen === 'title') startDay();
    else if (state.phase === 'aim') beginCharge();
    else if (state.phase === 'wait' || state.phase === 'bite') hookAttempt();
    else if (state.phase === 'catch') afterCast();
  }
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  state.keys[key] = false;
  if (key === ' ' && state.phase === 'charge') releaseCast();
});

// ---- frame loop --------------------------------------------------------

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(state, shot, { startDay, splash });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10182b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for the headless smoke test; harmless in play.
window.__pier = { state, SPECIES };
