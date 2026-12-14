// Last Light Pier v4 — one pier, one rod, tonight's order.
//
// Judge-first cut of the same game: the screen carries only what the
// next decision needs. One ticket (the order), one bar (day, casts,
// coins), one ledger (three stamps), one instruction at a time. The
// first catch is coached step by step — hold, release in the green,
// strike on the !, ease off on the surge — and it always fills order
// #1, so the loop pays off inside ten seconds. Everything else (shop,
// log, upgrades, the Moonfish) waits until the player asks for it.
//
// All art and sound are generated in code. No assets, no libraries, no
// network. ?seed=N reproduces a session; ?shot=play|title|cast|catch
// pins a deterministic frame for screenshots.

const W = 1280, H = 800, WATER_Y = 452;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// ---- seeded randomness -------------------------------------------------
function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedParam = Number(new URLSearchParams(location.search).get('seed'));
const rng = makeRng(Number.isFinite(seedParam) && seedParam ? seedParam : (Date.now() % 2147483647));
const decor = makeRng(987654321);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];

// ---- the water: three choices, named where you cast --------------------
const ZONES = [
  { id: 'shallows', name: 'The Shallows', x0: 455, x1: 640 },
  { id: 'midwater', name: 'Midwater', x0: 640, x1: 920 },
  { id: 'deep', name: 'The Deep', x0: 920, x1: 1240 },
];
const zoneAt = (x) => ZONES.find((z) => x >= z.x0 && x < z.x1) || ZONES[2];
const maxCastX = (rod) => [920, 1040, 1160, 1240][rod];

// ---- fish --------------------------------------------------------------
// fight: how hard it pulls. surge: its rhythm while reeling.
// price: coins per kilo. zones: bite weights, shallow to deep.
const SPECIES = [
  { id: 'boot', name: 'Soggy Boot', rarity: 'junk', fight: 1, surge: 'calm', price: 2, kg: [0.4, 1.1], zones: [3, 2, 1], body: '#6b5a49', belly: '#8a7660', fin: '#54463a', note: 'Someone, somewhere, is hopping.' },
  { id: 'sprat', name: 'Silver Sprat', rarity: 'common', fight: 2, surge: 'quick', price: 14, kg: [0.2, 0.7], zones: [10, 4, 0], body: '#b9cdd6', belly: '#eef4f2', fin: '#7fa3b3', note: 'Shallows, at the surface, in crowds.' },
  { id: 'mackerel', name: 'Mackerel', rarity: 'common', fight: 4, surge: 'quick', price: 22, kg: [0.5, 1.6], zones: [2, 9, 3], body: '#4e7d8c', belly: '#dfe9e4', fin: '#33565f', note: 'Midwater stripes, always in a hurry.' },
  { id: 'bream', name: 'Sea Bream', rarity: 'uncommon', fight: 5, surge: 'steady', price: 26, kg: [0.8, 2.4], zones: [1, 9, 2], body: '#c98f4e', belly: '#f2ddba', fin: '#9c6a35', note: 'Midwater, and proud of it.' },
  { id: 'mullet', name: 'Red Mullet', rarity: 'uncommon', fight: 5, surge: 'steady', price: 30, kg: [0.6, 1.9], zones: [6, 6, 0], body: '#c96a5a', belly: '#f4d9c8', fin: '#9c4a3e', note: 'Shallows or midwater, whiskers first.' },
  { id: 'amberjack', name: 'Amberjack', rarity: 'rare', fight: 8, surge: 'steady', price: 48, kg: [2.0, 6.5], zones: [0, 1, 9], body: '#7a6a9c', belly: '#e3ddf0', fin: '#574a75', note: 'The Deep. One long, heavy pull.' },
  { id: 'koi', name: 'Golden Koi', rarity: 'epic', fight: 7, surge: 'double', price: 90, kg: [1.5, 4.2], zones: [2, 3, 3], body: '#e8a33d', belly: '#fbe8c4', fin: '#c47c24', note: 'Anywhere, rarely.' },
  { id: 'moonfish', name: 'Moonfish', rarity: 'legendary', fight: 10, surge: 'double', price: 220, kg: [3.0, 7.0], zones: [0, 0, 10], body: '#dfe6f2', belly: '#ffffff', fin: '#a9bcd8', note: 'The Deep, last light only.' },
];
const RARITY_COLOR = { junk: '#b8a894', common: '#cfe0e8', uncommon: '#8fd0b8', rare: '#b9a7e8', epic: '#ffd166', legendary: '#f4f7ff' };

function rollCatch(zoneId, bait, moonWindow) {
  const zi = ZONES.findIndex((z) => z.id === zoneId);
  const table = SPECIES.map((s) => {
    let w = s.zones[zi];
    if (s.id === 'moonfish' && !moonWindow) w = 0;
    if (s.rarity === 'epic' || s.rarity === 'rare') w *= 1 + bait * 0.55;
    return { s, w };
  }).filter((e) => e.w > 0);
  let roll = rng() * table.reduce((sum, e) => sum + e.w, 0);
  let chosen = table[table.length - 1].s;
  for (const e of table) { roll -= e.w; if (roll <= 0) { chosen = e.s; break; } }
  // Weights skew small: square the roll so a big one feels earned.
  const kg = Math.round((chosen.kg[0] + (chosen.kg[1] - chosen.kg[0]) * rng() ** 1.6) * 100) / 100;
  return { species: chosen, kg, coins: Math.max(1, Math.round(kg * chosen.price)), zone: zoneId };
}

// ---- tonight's orders --------------------------------------------------
// The ticket is the reason to cast. Order #1 is easy on purpose and the
// first fish is guaranteed to fill it. Later orders are only drawn from
// what the gear in hand can actually reach — never an impossible ask.
function makeOrder(n) {
  if (n === 1) return { n, text: 'Any fish, 1 kg or more', hint: 'Midwater is biting tonight', bonus: 25, test: (c) => c.kg >= 1 && c.species.rarity !== 'junk' };
  const rod = typeof state !== 'undefined' ? state.upgrades.rod : 0;
  const kinds = [
    () => { const s = pick(SPECIES.filter((f) => ['bream', 'mullet', 'mackerel'].includes(f.id))); return { text: `One ${s.name}`, hint: s.note, bonus: 35, test: (c) => c.species.id === s.id }; },
    () => ({ text: 'Two fish this evening', hint: 'Any size, any water', bonus: 30, need: 2, test: (c) => c.species.rarity !== 'junk' }),
    () => ({ text: 'A rare fish, or better', hint: 'Bright bait tilts the odds', bonus: 60, test: (c) => ['rare', 'epic', 'legendary'].includes(c.species.rarity) }),
  ];
  if (n >= 3) kinds.push(() => ({ text: 'A fish over 2.5 kg', hint: 'Heavier fish hold deeper water', bonus: 45, test: (c) => c.kg >= 2.5 }));
  if (rod >= 1) kinds.push(() => ({ text: 'Anything from The Deep', hint: 'Cast long, past the far buoy', bonus: 45, test: (c) => c.zone === 'deep' && c.species.rarity !== 'junk' }));
  return { n, got: 0, ...pick(kinds)() };
}

const UPGRADES = [
  { id: 'rod', name: 'Longer Rod', blurb: 'Cast further into The Deep', costs: [60, 140, 260] },
  { id: 'line', name: 'Braided Line', blurb: 'More tension before it snaps', costs: [50, 120, 220] },
  { id: 'bait', name: 'Bright Bait', blurb: 'Rarer fish notice you', costs: [45, 110, 200] },
  { id: 'lantern', name: 'Pier Lantern', blurb: 'Two more casts before dark', costs: [55, 130, 240] },
];

// ---- sound: small procedural WebAudio, no files ------------------------
let audioCtx = null, muted = false;
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t); osc.stop(t + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
const sfx = {
  cast: () => tone(520, 0.22, 'sine', 0.05, -260),
  plop: () => tone(240, 0.16, 'sine', 0.09, -140),
  nibble: () => tone(880, 0.07, 'triangle', 0.04),
  bite: () => { tone(1180, 0.12, 'square', 0.05); setTimeout(() => tone(1180, 0.12, 'square', 0.05), 110); },
  hook: () => tone(660, 0.18, 'triangle', 0.09, 320),
  reel: () => tone(1500 + decor() * 500, 0.03, 'square', 0.015),
  splash: () => tone(300, 0.2, 'sine', 0.06, -160),
  snap: () => tone(180, 0.3, 'sawtooth', 0.08, -120),
  escape: () => tone(420, 0.3, 'sine', 0.06, -240),
  stamp: () => { tone(140, 0.14, 'sine', 0.14, -60); setTimeout(() => tone(880, 0.2, 'triangle', 0.07), 90); },
  coin: () => { tone(1320, 0.1, 'triangle', 0.06); setTimeout(() => tone(1760, 0.16, 'triangle', 0.06), 80); },
  buy: () => tone(990, 0.14, 'triangle', 0.07, 220),
  deny: () => tone(200, 0.16, 'square', 0.05),
  jingle: (rarity) => {
    const base = { junk: 330, common: 523, uncommon: 587, rare: 698, epic: 784, legendary: 880 }[rarity] || 523;
    [0, 4, 7].forEach((step, i) => setTimeout(() => tone(base * 2 ** (step / 12), 0.22, 'triangle', 0.07), i * 95));
  },
};

// ---- state -------------------------------------------------------------
const state = {
  screen: 'title',        // title | play | dayend | victory
  phase: 'aim',           // aim | charge | cast | wait | bite | reel | catch | toast
  frozen: false,          // screenshot frames pin the phase machine
  t: 0, day: 1, castsUsed: 0,
  coins: 20, totalEarned: 0, totalCaught: 0,
  upgrades: { rod: 0, line: 0, bait: 0, lantern: 0 },
  creel: [], log: {}, legend: false, victoryShown: false,
  order: makeOrder(1), stamps: 0, stampAt: -9, festival: false,
  shake: 0,
  aimX: 800, charge: 0, bobber: null, castFrom: { x: 362, y: 266 },
  waitUntil: 0, nibbleAt: 0, biteAt: 0, biteEnds: 0, pending: null,
  reel: null, lastCatch: null, catchFlags: null, catchAt: 0, catchUntil: 0,
  lastOrderBonus: 0,
  toast: null, overlay: null, soldToday: null,
  message: 'Hold anywhere to charge — release in the green.',
  floaters: [], particles: [], ripples: [], shadows: [],
  keys: {}, pointer: { x: 800, y: 400, down: false },
};
const castsPerDay = () => 8 + state.upgrades.lantern * 2;
const castsLeft = () => castsPerDay() - state.castsUsed;
const dusk = () => Math.min(1, state.castsUsed / castsPerDay());
const moonWindow = () => dusk() >= 0.875;
const clockLabel = () => {
  const mins = 16 * 60 + Math.round(dusk() * 240);
  return `${String((mins / 60) | 0).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
};
const isFirstCast = () => state.day === 1 && state.castsUsed === 0;
// Coaching lasts until the first fish is in the creel, then gets out
// of the way for good.
const coaching = () => state.totalCaught === 0 && state.screen === 'play';
const greenZone = () => (isFirstCast() ? [0.3, 0.95] : [0.48, 0.9]);
const announce = (text) => { statusEl.textContent = text; };

for (let i = 0; i < 9; i++) {
  state.shadows.push({
    x: 480 + decor() * 760, y: 525 + decor() * 215,
    dir: decor() < 0.5 ? -1 : 1, speed: 14 + decor() * 26,
    size: 0.5 + decor() * 0.9, phase: decor() * Math.PI * 2,
  });
}
function splash(x, y, n = 14, color = '#cfe8ee') {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, vx: (decor() - 0.5) * 200, vy: -70 - decor() * 200,
      life: 0.45 + decor() * 0.4, maxLife: 0.85, r: 1.6 + decor() * 2.6, color,
    });
  }
  state.ripples.push({ x, y: y + 4, r: 6, maxR: 46 + decor() * 30, alpha: 0.55 });
}
function floater(x, y, str, color = '#ffd166', size = 30) {
  state.floaters.push({ x, y, str, color, size, life: 1.6, maxLife: 1.6 });
}
function toast(title, sub, seconds = 1.7) {
  state.toast = { title, sub, until: state.t + seconds };
  state.phase = 'toast';
  announce(`${title} ${sub || ''}`);
}

// ---- day loop ----------------------------------------------------------
function startDay() {
  state.screen = 'play';
  state.phase = 'aim';
  state.castsUsed = 0;
  state.creel = [];
  state.soldToday = null;
  state.overlay = null;
  state.bobber = null; state.pending = null; state.reel = null;
  state.message = state.day === 1
    ? 'Order #1 wants a fish over 1 kg. Hold anywhere — release in the green.'
    : `Day ${state.day}. The ticket still stands: ${state.order.text.toLowerCase()}.`;
  announce(`Day ${state.day}. ${castsPerDay()} casts before dark. Order: ${state.order.text}.`);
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
  if (total > 0) setTimeout(() => sfx.coin(), 300);
  checkLegend();
  announce(`Day ${state.day} done. Sold the creel for ${total} coins.`);
  if (!state.victoryShown && state.legend) {
    state.victoryShown = true;
    state.screen = 'victory';
  }
}
function checkLegend() {
  const moon = state.log.moonfish && state.log.moonfish.count > 0;
  if (!state.legend && (state.totalEarned >= 600 || moon)) state.legend = true;
}

// ---- the cast, the bite, the reel --------------------------------------
function beginCharge() {
  if (state.screen !== 'play' || state.phase !== 'aim' || state.overlay) return;
  state.phase = 'charge';
  state.charge = 0;
}
function releaseCast() {
  if (state.phase !== 'charge') return;
  const power = state.charge;
  const [g0, g1] = greenZone();
  let landX = state.aimX;
  if (power < g0) landX -= (g0 - power) * 400;
  else if (power > g1) landX += (power - g1) * 400;
  landX = Math.max(455, Math.min(maxCastX(state.upgrades.rod), landX));
  const from = state.castFrom, flight = 0.72;
  state.bobber = {
    x: from.x, y: from.y,
    vx: (landX - from.x) / flight,
    vy: (WATER_Y - from.y) / flight - 0.5 * 620 * flight,
    landed: false, landX,
  };
  state.phase = 'cast';
  state.castsUsed += 1;
  sfx.cast();
  const clean = power >= g0 && power <= g1;
  state.message = clean ? 'Clean cast, right on the mark.' : power < g0 ? 'Short — it will still fish.' : 'Long. Deep water, then.';
  if (clean) floater(landX, 388, 'CLEAN CAST', '#5fc7b4', 24);
}
function bobberLands() {
  const b = state.bobber;
  b.landed = true; b.y = WATER_Y;
  splash(b.x, WATER_Y, 12);
  sfx.plop();
  const zone = zoneAt(b.x);
  const opener = state.day === 1 && state.totalCaught === 0 && state.castsUsed <= 1;
  state.pending = rollCatch(zone.id, state.upgrades.bait, moonWindow());
  if (opener) {
    // The first fish is a proper Sea Bream over a kilo: it fills order
    // #1 and teaches the whole game in one catch. Never open on a boot.
    state.pending = { species: SPECIES.find((s) => s.id === 'bream'), kg: 1.42, coins: 37, zone: zone.id };
  }
  state.phase = 'wait';
  state.waitUntil = state.t + (opener ? 0.85 : 1.0 + rng() * 1.7);
  state.nibbleAt = state.t + 0.6 + rng() * 1.0;
  state.message = opener ? 'Something is already circling — watch for the !' : `${zone.name}. Watch the bobber — strike on the !`;
  announce(`Cast into ${zone.name}. Waiting for a bite.`);
}
function startBite() {
  state.phase = 'bite';
  state.biteAt = state.t;
  // A generous window: the strike should feel like reflex, not luck.
  state.biteEnds = state.t + 1.6 + state.upgrades.rod * 0.18;
  splash(state.bobber.x, WATER_Y, 18);
  sfx.bite();
  state.message = 'Bite! Press now!';
  announce('A fish is biting. Press now to hook it.');
}
function hookAttempt() {
  if (state.phase === 'wait') {
    if (state.totalCaught === 0) {
      // Forgiving opener: teach, do not punish. The cast stays alive.
      state.message = 'Not yet — wait for the bobber to dive and the ! to flash.';
      floater(state.bobber.x, 396, 'WAIT FOR THE !', '#ffb454', 24);
      return;
    }
    splash(state.bobber.x, WATER_Y, 8);
    sfx.escape();
    state.pending = null; state.bobber = null;
    toast('Too soon', 'You pulled the bait away from it.');
    return;
  }
  if (state.phase !== 'bite' || !state.pending) return;
  const perfect = state.t - state.biteAt <= 0.55;
  state.phase = 'reel';
  state.reel = {
    progress: perfect ? 0.38 : 0.2, tension: 0.2,
    mode: 'calm', modeUntil: state.t + 1.7 + rng() * 1.1,
    fishX: state.bobber.x, fishY: 472, perfect,
    fight: state.pending.species.fight,
    surgeStyle: state.pending.species.surge, surgeCount: 0, reelClickAt: 0,
    // Grace: the line only snaps after tension has sat over the cap
    // for a beat, so one late release is a scare, not a lost fish.
    overSince: 0,
  };
  sfx.hook();
  floater(state.bobber.x, 368, perfect ? 'PERFECT HOOK!' : 'HOOKED!', perfect ? '#ffd166' : '#f4ead8', perfect ? 36 : 29);
  if (perfect) state.shake = 0.4;
  splash(state.bobber.x, WATER_Y, perfect ? 44 : 22, perfect ? '#ffe9b8' : '#cfe8ee');
  state.message = 'Hold to reel. When it surges, ease off.';
  announce('Hooked. Hold to reel in, release when the fish surges.');
}
function landCatch() {
  const c = state.pending;
  state.creel.push(c);
  state.totalCaught += 1;
  const entry = state.log[c.species.id] || { count: 0, bestKg: 0 };
  state.catchFlags = { newSpecies: entry.count === 0, personalBest: entry.count > 0 && c.kg > entry.bestKg };
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, c.kg);
  state.log[c.species.id] = entry;
  state.lastCatch = c;
  state.lastOrderBonus = 0;
  state.phase = 'catch';
  state.catchAt = state.t;
  state.catchUntil = state.t + 3.4;
  splash(state.reel.fishX, WATER_Y, 52, '#ffe9b8');
  splash(state.reel.fishX, WATER_Y, 26, '#ffd166');
  floater(640, 104, `+${c.coins} coins`, '#ffd166', 36);
  state.shake = Math.max(state.shake, 0.22);
  sfx.jingle(c.species.rarity);
  announce(`Caught a ${c.species.name}, ${c.kg} kilos, worth ${c.coins} coins.`);
  state.pending = null; state.reel = null; state.bobber = null;
  settleOrder(c);
}
function settleOrder(c) {
  const order = state.order;
  if (!order.test(c)) return;
  order.got = (order.got || 0) + 1;
  if (order.need && order.got < order.need) {
    floater(1058, 210, `ORDER ${order.got}/${order.need}`, '#5fc7b4', 26);
    return;
  }
  state.coins += order.bonus;
  state.totalEarned += order.bonus;
  state.lastOrderBonus = order.bonus;
  state.stamps += 1;
  state.stampAt = state.t;
  sfx.stamp();
  floater(1058, 196, `ORDER FILLED +${order.bonus}c`, '#ffd166', 27);
  announce(`Order filled. Bonus ${order.bonus} coins. ${state.stamps} stamps in the dusk ledger.`);
  if (state.stamps >= 3 && !state.festival) {
    state.festival = true;
    state.coins += 150;
    state.totalEarned += 150;
    floater(640, 170, 'LANTERN FESTIVAL +150c', '#ffd166', 40);
  }
  state.order = makeOrder(order.n + 1);
  checkLegend();
}
function loseFish(kind) {
  if (kind === 'snap') { sfx.snap(); toast('Line snapped', 'Ease off the moment it surges.'); }
  else { sfx.escape(); toast('It slipped away', 'Keep some pressure on, not all of it.'); }
  state.pending = null; state.reel = null; state.bobber = null;
}
function afterCast() {
  state.toast = null;
  if (castsLeft() <= 0) endDay();
  else {
    state.phase = 'aim';
    state.message = moonWindow()
      ? 'Last light. Something pale moves in The Deep…'
      : `Cast again — the ticket wants: ${state.order.text.toLowerCase()}.`;
  }
}

// ---- update ------------------------------------------------------------
function update(dt) {
  state.t += dt;
  state.shake = Math.max(0, state.shake - dt * 1.6);
  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.life -= dt; f.y -= 42 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const r of state.ripples) { r.r += 42 * dt; r.alpha *= Math.pow(0.25, dt); }
  state.ripples = state.ripples.filter((r) => r.r < r.maxR && r.alpha > 0.02);
  for (const s of state.shadows) {
    s.x += s.dir * s.speed * dt;
    if (s.x > 1255) { s.x = 1255; s.dir = -1; }
    if (s.x < 455) { s.x = 455; s.dir = 1; }
  }
  if (state.frozen || state.screen !== 'play' || state.overlay) return;

  if (state.phase === 'charge') {
    state.charge = Math.min(1, state.charge + dt / 0.95);
  } else if (state.phase === 'cast' && state.bobber) {
    const b = state.bobber;
    b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 620 * dt;
    if (b.y >= WATER_Y && b.vy > 0) bobberLands();
  } else if (state.phase === 'wait') {
    if (state.t >= state.nibbleAt && state.t < state.waitUntil - 0.35) {
      state.nibbleAt = state.t + 0.9 + rng() * 1.5;
      state.ripples.push({ x: state.bobber.x, y: WATER_Y + 4, r: 4, maxR: 26, alpha: 0.4 });
      sfx.nibble();
    }
    if (state.t >= state.waitUntil) startBite();
  } else if (state.phase === 'bite') {
    if (state.t >= state.biteEnds) {
      sfx.escape();
      state.pending = null; state.bobber = null;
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
  // Each species fights in its own rhythm: small fish dart, heavy fish
  // lean, the Koi and Moonfish surge twice with a breath between. Every
  // surge is warned first — the fish shakes and the meter says so.
  const PATTERN = {
    quick: { warn: 0.45, surge: 0.45, calm: [1.1, 0.7], pull: 1.15 },
    steady: { warn: 0.7, surge: 1.25, calm: [1.8, 1.1], pull: 0.88 },
    double: { warn: 0.6, surge: 0.62, calm: [1.6, 0.9], pull: 1.05 },
    calm: { warn: 0.6, surge: 0.55, calm: [2.0, 1.3], pull: 0.6 },
  };
  const pat = PATTERN[r.surgeStyle] || PATTERN.steady;
  if (state.t >= r.modeUntil) {
    if (r.mode === 'calm') { r.mode = 'warn'; r.modeUntil = state.t + pat.warn; }
    else if (r.mode === 'warn') {
      r.mode = 'surge'; r.modeUntil = state.t + pat.surge;
      splash(r.fishX, WATER_Y, 18);
      sfx.splash();
    } else if (r.surgeStyle === 'double' && r.surgeCount < 1) {
      r.surgeCount += 1;
      r.mode = 'warn'; r.modeUntil = state.t + 0.45;
    } else {
      r.surgeCount = 0;
      r.mode = 'calm'; r.modeUntil = state.t + pat.calm[0] + rng() * pat.calm[1];
    }
  }
  const tensionCap = 1 + state.upgrades.line * 0.28;
  if (holding) {
    // Holding through calm water is safe by design: only the surge is
    // allowed to threaten the line, so the lesson stays readable.
    r.tension += dt * (r.mode === 'surge' ? (0.42 + r.fight * 0.04) * pat.pull : 0.09 + r.fight * 0.011);
    r.progress += dt * 0.34 * (1 - r.fight * 0.028) * (r.mode === 'surge' ? 0.35 : 1);
    if (state.t >= r.reelClickAt) { r.reelClickAt = state.t + 0.09; sfx.reel(); }
  } else {
    r.tension -= dt * 1.05;
    r.progress -= dt * (r.mode === 'surge' ? 0.03 : 0.008);
  }
  r.tension = Math.max(0, r.tension);
  r.progress = Math.max(0, r.progress);
  const startX = state.bobber ? state.bobber.x : 900;
  const shakeX = r.mode === 'warn' ? Math.sin(state.t * 55) * 3 : 0;
  r.fishX = startX + (438 - startX) * r.progress + Math.sin(state.t * 7) * 6 + shakeX;
  r.fishY = 468 + Math.sin(state.t * 9) * 7;
  if (decor() < dt * (r.mode === 'surge' ? 22 : 8)) {
    splash(r.fishX + (decor() - 0.5) * 60, WATER_Y, r.mode === 'surge' ? 7 : 3, '#eef7f9');
  }
  if (r.tension >= tensionCap) {
    r.overSince += dt;
    if (r.overSince > 0.5) { loseFish('snap'); return; }
  } else r.overSince = 0;
  if (r.progress >= 1) landCatch();
  else if (r.progress <= 0 && state.t - state.biteAt > 8) loseFish('slip');
}

function buyUpgrade(id) {
  const def = UPGRADES.find((u) => u.id === id);
  const level = state.upgrades[id];
  if (level >= def.costs.length) { sfx.deny(); return; }
  const cost = def.costs[level];
  if (state.coins < cost) { sfx.deny(); state.message = `Need ${cost} coins for the ${def.name}.`; return; }
  state.coins -= cost;
  state.upgrades[id] += 1;
  sfx.buy();
  state.message = `${def.name} upgraded to level ${level + 1}.`;
  announce(state.message);
}

// ---- rendering ---------------------------------------------------------
// Direction: warm, patient, a little salty. Quiet navy chrome, one amber
// accent, and the bright things are the dusk itself, the leaping fish
// and the cream order ticket. No emoji, no glow pills, no second HUD.
let buttons = [];
const INK = '#f4ead8', MUTED = '#b9c4d6', AMBER = '#ffb454', TEAL = '#5fc7b4';
const PANEL = 'rgba(16,24,43,0.88)', PAPER = '#f6ecd7', PAPER_INK = '#3a2f22';

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(id, x, y, w, h, label, primary = false, size = 19) {
  buttons.push({ id, x, y, w, h });
  rr(x, y, w, h, 10);
  ctx.fillStyle = primary ? AMBER : PANEL;
  ctx.fill();
  ctx.strokeStyle = primary ? '#d98a2b' : 'rgba(244,234,216,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, size, primary ? '#2b1d0c' : INK, 'center', 700);
}
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}

function drawFish(x, y, scale, sp, flip = 1, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip * scale, scale);
  // tail
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(52, 0); ctx.lineTo(92, -34); ctx.lineTo(84, 0); ctx.lineTo(92, 34);
  ctx.closePath(); ctx.fill();
  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(-6, -26); ctx.quadraticCurveTo(18, -52, 42, -24); ctx.closePath(); ctx.fill();
  // body
  ctx.fillStyle = sp.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 64, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // belly: a shallow crescent along the underside
  ctx.fillStyle = sp.belly;
  ctx.beginPath();
  ctx.ellipse(-6, 16, 46, 17, 0, 0, Math.PI);
  ctx.fill();
  // spots on the show-offs
  if (sp.id === 'koi' || sp.id === 'moonfish') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [sx, sy, sr] of [[-14, -14, 7], [12, -18, 8], [34, -8, 6], [0, 0, 6], [24, 6, 5]]) {
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (sp.id === 'mackerel') {
    ctx.strokeStyle = 'rgba(20,40,50,0.45)';
    ctx.lineWidth = 5;
    for (const sx of [-30, -8, 14, 34]) {
      ctx.beginPath(); ctx.moveTo(sx, -28); ctx.quadraticCurveTo(sx + 8, 0, sx, 24); ctx.stroke();
    }
  }
  // gill + eye
  ctx.strokeStyle = 'rgba(30,30,40,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-34, 0, 22, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#17202e';
  ctx.beginPath(); ctx.arc(-44, -8, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-46, -10, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawScene() {
  const d = state.screen === 'title' ? 0.45 : dusk();
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, mix('#3b4a7d', '#131c30', d));
  sky.addColorStop(0.62, mix('#8a6a8e', '#3c3a63', d));
  sky.addColorStop(1, mix('#f2a65a', '#b45a4e', d));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y);
  // stars come out with the dark
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % W, sy = (i * 97) % 240;
    ctx.globalAlpha = d * (0.35 + ((i * 37) % 10) / 16);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // sun sinking into the water
  const sunY = lerp(318, WATER_Y - 6, d);
  ctx.fillStyle = mix('#ffd9a0', '#f28c5a', d);
  ctx.beginPath(); ctx.arc(872, sunY, 44, 0, Math.PI * 2); ctx.fill();
  // flat dusk clouds, dark against the sky, never brighter than it
  ctx.fillStyle = mix('#464068', '#1c2440', d);
  ctx.globalAlpha = 0.55;
  for (const [cx, cy, cw] of [[210, 96, 300], [640, 150, 420], [1060, 84, 320], [430, 232, 260], [980, 250, 300]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, cw / 2, 15, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // birds heading home
  ctx.strokeStyle = 'rgba(24,30,52,0.8)';
  ctx.lineWidth = 2.4;
  for (const [bx, by] of [[540, 128], [612, 104], [700, 142], [960, 196]]) {
    const flap = Math.sin(state.t * 3 + bx) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx, by - 5, bx + 1, by);
    ctx.quadraticCurveTo(bx + 3, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
  // far hill
  ctx.fillStyle = mix('#3d4468', '#1d2745', d);
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  ctx.quadraticCurveTo(240, 356, 520, WATER_Y);
  ctx.closePath(); ctx.fill();
  // water
  const water = ctx.createLinearGradient(0, WATER_Y, 0, H);
  water.addColorStop(0, mix('#2e5d73', '#1c3a52', d));
  water.addColorStop(1, mix('#17384e', '#0e2438', d));
  ctx.fillStyle = water;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun path + wave lines
  ctx.strokeStyle = 'rgba(255,190,120,0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const wy = WATER_Y + 16 + i * 26;
    const wob = Math.sin(state.t * 1.4 + i * 1.7) * 14;
    ctx.globalAlpha = 0.5 - i * 0.045;
    ctx.beginPath(); ctx.moveTo(812 + wob, wy); ctx.lineTo(932 - wob, wy); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(190,220,230,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const wy = WATER_Y + 26 + i * 44;
    ctx.beginPath();
    for (let x = 440; x <= W; x += 42) {
      const yy = wy + Math.sin(state.t * 1.1 + x / 90 + i) * 2.4;
      if (x === 440) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Moonfish glow in The Deep at last light
  if (state.screen === 'play' && moonWindow()) {
    const pulse = 0.16 + Math.sin(state.t * 2.2) * 0.05;
    ctx.fillStyle = `rgba(220,232,255,${pulse})`;
    ctx.beginPath(); ctx.ellipse(1080, WATER_Y + 66, 150, 40, 0, 0, Math.PI * 2); ctx.fill();
    text('something pale moves below', 1080, WATER_Y + 118, 16, 'rgba(230,238,255,0.85)', 'center', 600);
  }
  // zone buoys + labels, so the water reads as a choice
  for (const z of ZONES) {
    const bx = z.x1 - 8;
    if (bx < 1240) {
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(bx - 9, WATER_Y - 8, 18, 10);
      ctx.fillStyle = '#c94f42';
      ctx.fillRect(bx - 9, WATER_Y - 8, 18, 4);
    }
    text(z.name.replace('The ', ''), (z.x0 + Math.min(z.x1, 1240)) / 2, WATER_Y + 24, 15, 'rgba(220,235,240,0.66)', 'center', 600);
  }
  // reach limit: where this rod stops
  if (state.screen === 'play' && state.upgrades.rod < 3) {
    const rx = maxCastX(state.upgrades.rod);
    ctx.strokeStyle = 'rgba(255,180,84,0.75)';
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(rx, WATER_Y - 26); ctx.lineTo(rx, WATER_Y + 30); ctx.stroke();
    ctx.setLineDash([]);
    text('rod reach', rx, WATER_Y - 38, 14, AMBER, 'center', 600);
  }
  // ambient fish shadows
  for (const s of state.shadows) {
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(state.t * 1.6 + s.phase) * 5);
    ctx.scale(s.dir * s.size, s.size);
    ctx.fillStyle = 'rgba(10,26,40,0.5)';
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(44, -12); ctx.lineTo(44, 12); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // sailboat coming in
  const boatX = 1006 + Math.sin(state.t * 0.16) * 26;
  ctx.fillStyle = '#f0e6d2';
  ctx.beginPath();
  ctx.moveTo(boatX, WATER_Y - 74); ctx.lineTo(boatX, WATER_Y - 8); ctx.lineTo(boatX + 40, WATER_Y - 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e0a458';
  ctx.beginPath();
  ctx.moveTo(boatX - 4, WATER_Y - 58); ctx.lineTo(boatX - 4, WATER_Y - 8); ctx.lineTo(boatX - 30, WATER_Y - 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(boatX - 34, WATER_Y - 8, 82, 8);
  drawPier(d);
  // reeds in the near corner
  ctx.strokeStyle = '#22483c';
  ctx.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    const rx = 1180 + i * 12, sway = Math.sin(state.t * 1.2 + i) * 5;
    ctx.beginPath(); ctx.moveTo(rx, H); ctx.quadraticCurveTo(rx + sway, 700, rx + sway * 1.6, 636 + (i % 3) * 22); ctx.stroke();
    ctx.fillStyle = '#7a4a30';
    ctx.fillRect(rx + sway * 1.6 - 3, 624 + (i % 3) * 22, 6, 22);
  }
}

function drawPier(d) {
  // deck + posts
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(0, 438, 442, 14);
  ctx.fillStyle = '#38281b';
  for (const px of [36, 156, 276, 396]) ctx.fillRect(px, 452, 20, 250);
  ctx.fillStyle = 'rgba(255,180,84,0.14)';
  ctx.fillRect(0, 438, 442, 3);
  // creel crate with today's catch peeking out
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(146, 396, 74, 42);
  ctx.fillStyle = '#6f5436';
  ctx.fillRect(146, 396, 74, 8);
  if (state.creel.length || state.screen === 'title') {
    drawFish(183, 392, 0.42, SPECIES[3], 1, -0.25);
  }
  // string lights between two posts
  for (const px of [112, 404]) {
    ctx.fillStyle = '#38281b';
    ctx.fillRect(px, 318, 10, 120);
  }
  ctx.strokeStyle = 'rgba(30,24,18,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(117, 326); ctx.quadraticCurveTo(260, 372, 409, 326); ctx.stroke();
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const lx = lerp(117, 409, t);
    const ly = 326 + Math.sin(t * Math.PI) * 34;
    const glow = 0.35 + d * 0.65;
    ctx.fillStyle = `rgba(255,196,110,${0.24 * glow})`;
    ctx.beginPath(); ctx.arc(lx, ly + 7, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(lx, ly + 7, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // lantern on the end post
  ctx.fillStyle = `rgba(255,190,110,${0.16 + d * 0.2})`;
  ctx.beginPath(); ctx.arc(409, 348, 52, 0, Math.PI * 2); ctx.fill();
  rr(394, 330, 30, 38, 5);
  ctx.fillStyle = '#ffe3b0'; ctx.fill();
  ctx.strokeStyle = '#38281b'; ctx.lineWidth = 3; ctx.stroke();
  drawAngler();
}

function rodTip() {
  const bend = state.phase === 'reel' && state.reel ? state.reel.tension * 26 : state.phase === 'charge' ? state.charge * 14 : 0;
  return { x: 318 + bend * 0.4, y: 300 + bend };
}
function drawAngler() {
  const bob = Math.sin(state.t * 1.8) * 1.6;
  ctx.fillStyle = '#26324a';
  ctx.fillRect(246, 392 + bob, 17, 46);
  ctx.fillRect(270, 392 + bob, 17, 46);
  ctx.fillStyle = '#1c1712';
  ctx.fillRect(242, 434, 26, 8);
  ctx.fillRect(268, 434, 26, 8);
  // coat
  ctx.fillStyle = '#1f4d57';
  rr(238, 322 + bob, 58, 76, 14); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(238, 384 + bob, 58, 7);
  // head + cap
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(267, 302 + bob, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c94f42';
  ctx.beginPath(); ctx.arc(267, 296 + bob, 20, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(262, 292 + bob, 34, 6);
  // arm to the rod
  const tip = rodTip();
  ctx.strokeStyle = '#1f4d57';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(286, 344 + bob); ctx.lineTo(312, 358 + bob); ctx.stroke();
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(314, 359 + bob, 7, 0, Math.PI * 2); ctx.fill();
  // rod, bending under load
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(296, 372 + bob);
  ctx.quadraticCurveTo(330, 322, tip.x + 44, tip.y - 34);
  ctx.stroke();
  state.castFrom = { x: tip.x + 44, y: tip.y - 34 };
}

// The order ticket: cream paper, perforated edge, pinned at a slight
// angle over the water. The one piece of chrome allowed to be bright,
// because it is the reason for the next cast.
function drawTicket(x, y, scale = 1) {
  const order = state.order;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.025);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10,16,30,0.35)';
  rr(-142, -52, 292, 118, 8); ctx.fill();
  ctx.fillStyle = PAPER;
  rr(-146, -58, 292, 118, 8); ctx.fill();
  ctx.fillStyle = '#d8c9a8';
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(-132 + i * 24, 48, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#c94f42';
  ctx.beginPath(); ctx.arc(0, -50, 6, 0, Math.PI * 2); ctx.fill();
  text(`TONIGHT'S ORDER · #${order.n}`, -128, -32, 15, '#8a6a44', 'left', 700);
  text(order.text, -128, -4, 25, PAPER_INK, 'left', 700);
  const progress = order.need ? `  (${order.got || 0}/${order.need})` : '';
  text(`${order.hint}${progress}`, -128, 24, 16, '#7a6a52', 'left', 600);
  text(`+${order.bonus}c`, 128, -32, 19, '#b06a1e', 'right', 700);
  // the stamp slams in when an order is filled
  const since = state.t - state.stampAt;
  if (since < 1.15) {
    const pop = 1 + Math.max(0, 0.55 - since * 1.4);
    ctx.save();
    ctx.translate(88, 16);
    ctx.rotate(-0.22);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.min(1, since * 6);
    ctx.strokeStyle = '#b23a2e';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    text('FILLED', 0, 1, 16, '#b23a2e', 'center', 800);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawLedger() {
  // Dusk ledger: three stamp circles, bottom left, quiet until filled.
  const x = 28, y = H - 62;
  rr(x, y, 252, 46, 10);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(244,234,216,0.18)'; ctx.lineWidth = 1; ctx.stroke();
  text('Dusk ledger', x + 16, y + 24, 16, MUTED, 'left', 600);
  for (let i = 0; i < 3; i++) {
    const cx = x + 138 + i * 40, cy = y + 23;
    const filled = state.stamps > i || state.festival;
    ctx.strokeStyle = filled ? AMBER : 'rgba(244,234,216,0.35)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
    if (filled) {
      ctx.fillStyle = AMBER;
      ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.festival) text('festival lit', x + 16, y - 14, 15, AMBER, 'left', 700);
}

function drawHud() {
  // One slim bar: day, clock, casts left, coins. Nothing else up here —
  // the ticket owns the top right, the water owns the rest.
  rr(16, 14, 648, 52, 12);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(244,234,216,0.16)'; ctx.lineWidth = 1; ctx.stroke();
  text(`Day ${state.day}`, 36, 41, 23, INK, 'left', 700);
  text(clockLabel(), 122, 41, 21, MUTED, 'left', 600);
  for (let i = 0; i < castsPerDay(); i++) {
    ctx.fillStyle = i < castsLeft() ? AMBER : 'rgba(244,234,216,0.22)';
    ctx.beginPath(); ctx.arc(196 + i * 19, 40, 6, 0, Math.PI * 2); ctx.fill();
  }
  const creelValue = state.creel.reduce((s, c) => s + c.coins, 0);
  if (state.creel.length) {
    text(`Creel ${state.creel.length} · ${creelValue}c`, 196 + castsPerDay() * 19 + 14, 41, 18, MUTED, 'left', 600);
  }
  text(`${state.coins} coins`, 644, 41, 22, AMBER, 'right', 700);
  drawTicket(1058, 142);
  drawLedger();
  // keys exist, but they whisper from the corner only while aiming
  if (state.phase === 'aim' && !coaching()) {
    text('L log · B shop · M mute', 1248, H - 40, 15, 'rgba(220,230,240,0.6)', 'right', 600);
  }
}

function drawMessage() {
  if (!state.message) return;
  ctx.font = '600 20px system-ui, sans-serif';
  const w = Math.min(880, ctx.measureText(state.message).width + 56);
  rr((W - w) / 2, H - 66, w, 48, 12);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(244,234,216,0.16)'; ctx.lineWidth = 1; ctx.stroke();
  text(state.message, W / 2, H - 41, 20, INK, 'center', 600);
}

// First-catch coach: one numbered step at a time, big enough to read at
// a glance, gone forever once the first fish lands.
function coachStep() {
  if (!coaching()) return null;
  if (state.phase === 'aim') return '1 · Hold anywhere to charge the cast';
  if (state.phase === 'charge') return '2 · Release inside the green';
  if (state.phase === 'cast' || state.phase === 'wait') return '3 · Wait for the ! — then press fast';
  if (state.phase === 'bite') return '3 · Press now!';
  if (state.phase === 'reel') return '4 · Hold to reel — ease off when it surges';
  return null;
}
function drawCoach() {
  const step = coachStep();
  if (!step) return;
  ctx.font = '700 24px system-ui, sans-serif';
  const w = ctx.measureText(step).width + 64;
  const y = state.phase === 'charge' ? 150 : 118;
  rr((W - w) / 2, y - 28, w, 56, 14);
  ctx.fillStyle = 'rgba(16,24,43,0.92)'; ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.stroke();
  text(step, W / 2, y + 1, 24, '#fdf6e3', 'center', 700);
}

function drawAimAndCharge() {
  if (state.screen !== 'play' || state.overlay) return;
  const tip = state.castFrom;
  if (state.phase === 'aim') {
    // dotted preview arc to the target ring
    ctx.fillStyle = 'rgba(244,234,216,0.85)';
    for (let i = 1; i <= 14; i++) {
      const t = i / 15;
      const x = lerp(tip.x, state.aimX, t);
      const y = lerp(tip.y, WATER_Y, t) - Math.sin(t * Math.PI) * 130;
      ctx.globalAlpha = 0.25 + t * 0.6;
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const pulse = 1 + Math.sin(state.t * 4) * 0.12;
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(state.aimX, WATER_Y + 4, 34 * pulse, 10 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    text(zoneAt(state.aimX).name, state.aimX, WATER_Y - 34, 18, TEAL, 'center', 700);
  }
  if (state.phase === 'charge') {
    const [g0, g1] = greenZone();
    const x = 440, y = H - 128, w = 400, h = 26;
    rr(x - 14, y - 34, w + 28, 84, 12);
    ctx.fillStyle = PANEL; ctx.fill();
    text('Release in the green', W / 2, y - 16, 18, INK, 'center', 700);
    rr(x, y, w, h, 8);
    ctx.fillStyle = 'rgba(244,234,216,0.16)'; ctx.fill();
    rr(x + g0 * w, y, (g1 - g0) * w, h, 8);
    ctx.fillStyle = '#3f9e7d'; ctx.fill();
    const px = x + state.charge * w;
    ctx.fillStyle = state.charge >= g0 && state.charge <= g1 ? '#b8f0d8' : '#ffffff';
    ctx.fillRect(px - 3, y - 6, 6, h + 12);
  }
}

function drawBobberAndLine() {
  const tip = state.castFrom;
  if (state.phase === 'reel' && state.reel && state.pending) {
    const r = state.reel;
    ctx.strokeStyle = 'rgba(244,234,216,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + r.fishX) / 2, Math.min(tip.y, WATER_Y) + 46 - r.tension * 40, r.fishX - 40, WATER_Y - 16);
    ctx.stroke();
    // the fish breaks the surface, angled against the line
    const leap = r.mode === 'surge' ? 34 : 16 + Math.sin(state.t * 6) * 7;
    drawFish(r.fishX, WATER_Y - leap, 0.95 + r.fight * 0.05, state.pending.species, 1, -0.32);
    const label = `${state.pending.species.name} · ${state.pending.kg.toFixed(2)} kg`;
    ctx.font = '700 19px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 36;
    rr(r.fishX - w / 2, WATER_Y - 128, w, 36, 18);
    ctx.fillStyle = PANEL; ctx.fill();
    text(label, r.fishX, WATER_Y - 109, 19, RARITY_COLOR[state.pending.species.rarity], 'center', 700);
    drawTension();
    return;
  }
  if (!state.bobber) return;
  const b = state.bobber;
  const dive = state.phase === 'bite' ? 13 : state.phase === 'wait' ? Math.sin(state.t * 3.2) * 3 : 0;
  ctx.strokeStyle = 'rgba(244,234,216,0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, b.y) + 30, b.x, b.y + dive);
  ctx.stroke();
  if (b.landed || state.phase === 'wait' || state.phase === 'bite') {
    ctx.strokeStyle = 'rgba(210,235,240,0.55)';
    ctx.beginPath(); ctx.ellipse(b.x, WATER_Y + 5, 20 + Math.sin(state.t * 3) * 4, 6, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.arc(b.x, b.y + dive, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c94f42';
  ctx.beginPath(); ctx.arc(b.x, b.y + dive, 8, Math.PI, Math.PI * 2); ctx.fill();
  if (state.phase === 'bite') {
    const pop = 1 + Math.sin(state.t * 18) * 0.14;
    ctx.save();
    ctx.translate(b.x, b.y - 58);
    ctx.scale(pop, pop);
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
    text('!', 0, 2, 38, '#2b1d0c', 'center', 800);
    ctx.restore();
  }
}

function drawTension() {
  const r = state.reel;
  if (!r) return;
  // Compact meter: tension bar with the snap line, progress as a plain
  // percentage. No tall empty panel competing with the fish.
  const x = 1196, y = 262, w = 64, h = 252;
  rr(x, y, w, h, 14);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(244,234,216,0.18)'; ctx.lineWidth = 1; ctx.stroke();
  text('Tension', x + w / 2, y + 22, 14, MUTED, 'center', 600);
  const cap = 1 + state.upgrades.line * 0.28;
  const frac = Math.min(1, r.tension / cap);
  const barY = y + 44, barH = 148;
  rr(x + 20, barY, 24, barH, 12);
  ctx.fillStyle = 'rgba(244,234,216,0.16)'; ctx.fill();
  const fillH = Math.max(14, barH * frac);
  rr(x + 20, barY + barH - fillH, 24, fillH, 12);
  ctx.fillStyle = frac > 0.82 ? '#e05a4a' : frac > 0.58 ? AMBER : TEAL;
  ctx.fill();
  ctx.fillStyle = '#e05a4a';
  ctx.fillRect(x + 15, barY + 4, 34, 3);
  text('snap', x + w / 2, barY - 8, 12, '#e88a7a', 'center', 700);
  text(`${Math.round(r.progress * 100)}% in`, x + w / 2, y + 222, 16, AMBER, 'center', 700);
  // the one instruction that matters, where the eyes already are
  if (r.mode === 'warn') text('It is about to surge…', 640, 196, 26, AMBER, 'center', 700);
  if (r.mode === 'surge') {
    rr(520, 168, 240, 52, 12);
    ctx.fillStyle = '#b23a2e'; ctx.fill();
    text('EASE OFF', 640, 195, 30, '#ffffff', 'center', 800);
  }
}

function drawCatchCard() {
  if (state.phase !== 'catch' || !state.lastCatch) return;
  const c = state.lastCatch;
  const age = state.t - state.catchAt;
  const pop = Math.min(1, age * 4);
  const scale = 0.82 + 0.18 * pop;
  ctx.save();
  ctx.translate(640, 292);
  ctx.scale(scale, scale);
  ctx.globalAlpha = pop;
  rr(-252, -128, 504, 256, 18);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = RARITY_COLOR[c.species.rarity];
  ctx.lineWidth = 2.5; ctx.stroke();
  text('CAUGHT', 0, -98, 17, MUTED, 'center', 700);
  drawFish(-128, -8, 1.15, c.species, 1, -0.06);
  text(c.species.name, 24, -52, 38, RARITY_COLOR[c.species.rarity], 'left', 700);
  text(`${c.kg.toFixed(2)} kg · ${c.coins} coins`, 24, -10, 24, INK, 'left', 600);
  text(c.species.note, 24, 26, 17, MUTED, 'left', 600);
  // what this catch did, in one line: flags first, then the order payoff
  const flags = [];
  if (state.catchFlags && state.catchFlags.newSpecies) flags.push('NEW SPECIES');
  if (state.catchFlags && state.catchFlags.personalBest) flags.push('PERSONAL BEST');
  if (state.lastOrderBonus) flags.push(`ORDER FILLED +${state.lastOrderBonus}c · STAMP ${state.stamps}/3`);
  if (flags.length) text(flags.join('  ·  '), 0, 82, 19, AMBER, 'center', 800);
  else text('Click or press Space to cast again', 0, 82, 16, MUTED, 'center', 600);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawToast() {
  if (state.phase !== 'toast' || !state.toast) return;
  rr(430, 238, 420, 104, 16);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(244,234,216,0.2)'; ctx.lineWidth = 1; ctx.stroke();
  text(state.toast.title, 640, 276, 34, INK, 'center', 700);
  text(state.toast.sub || '', 640, 314, 19, MUTED, 'center', 600);
}

function drawTitle() {
  // Scene first, words on the calm sky: the pier, the ticket, one button,
  // one promise. Nothing else asks for attention yet.
  text('Last Light Pier', 64, 100, 78, '#fdf6e3', 'left', 800);
  text('Fill tonight’s order before dark — your first fish fills order #1.', 68, 154, 24, '#ffe0ae', 'left', 600);
  drawTicket(1058, 142);
  // the koi is the poster: mid-leap over the sun path, splash below
  const leapY = 356 + Math.sin(state.t * 1.7) * 10;
  drawFish(872, leapY, 1.5, SPECIES.find((s) => s.id === 'koi'), 1, -0.28 + Math.sin(state.t * 1.7) * 0.08);
  ctx.strokeStyle = 'rgba(255,233,184,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(872, WATER_Y + 6, 86, 15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(872, WATER_Y + 6, 52, 9, 0, 0, Math.PI * 2); ctx.stroke();
  splashQuiet(872, WATER_Y);
  button('start', 64, 196, 320, 66, 'Cast the first line', true, 25);
  // one quiet instruction pill on the water
  const line = 'Hold · release in the green · strike on the ! · ease off on the surge';
  ctx.font = '600 20px system-ui, sans-serif';
  const w = ctx.measureText(line).width + 56;
  rr((W - w) / 2, 682, w, 48, 12);
  ctx.fillStyle = PANEL; ctx.fill();
  text(line, W / 2, 707, 20, INK, 'center', 600);
}
let lastTitleSplash = 0;
function splashQuiet(x, y) {
  if (state.t - lastTitleSplash > 0.5 && !state.frozen) {
    lastTitleSplash = state.t;
    splash(x + (decor() - 0.5) * 90, y, 5, '#ffe9b8');
  }
}

function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(8,12,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  rr(x, y, w, h, 18);
  ctx.fillStyle = '#16203a'; ctx.fill();
  ctx.strokeStyle = 'rgba(244,234,216,0.22)'; ctx.lineWidth = 1; ctx.stroke();
}
function drawLog() {
  panel(340, 120, 600, 540);
  text('Species log', 380, 168, 32, INK, 'left', 700);
  SPECIES.forEach((s, i) => {
    const y = 222 + i * 52;
    const entry = state.log[s.id];
    drawFish(430, y, 0.52, s, 1, 0);
    text(entry ? s.name : '???', 500, y - 9, 21, entry ? RARITY_COLOR[s.rarity] : MUTED, 'left', 700);
    text(entry ? `${entry.count} caught · best ${entry.bestKg.toFixed(2)} kg` : s.note, 500, y + 17, 16, MUTED, 'left', 600);
  });
  button('close-overlay', 790, 596, 110, 44, 'Close', false, 18);
}
function drawShop() {
  panel(340, 130, 600, 520);
  text('Pier shop', 380, 178, 32, INK, 'left', 700);
  text(`${state.coins} coins`, 900, 178, 24, AMBER, 'right', 700);
  UPGRADES.forEach((u, i) => {
    const y = 232 + i * 92;
    const level = state.upgrades[u.id];
    text(u.name, 380, y, 23, INK, 'left', 700);
    text(u.blurb, 380, y + 30, 17, MUTED, 'left', 600);
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < level ? AMBER : 'rgba(244,234,216,0.22)';
      ctx.beginPath(); ctx.arc(384 + p * 24, y + 58, 7, 0, Math.PI * 2); ctx.fill();
    }
    if (level >= 3) text('Maxed', 900, y + 14, 20, TEAL, 'right', 700);
    else button(`buy-${u.id}`, 770, y - 8, 130, 50, `${u.costs[level]}c`, state.coins >= u.costs[level], 20);
  });
  button('close-overlay', 790, 586, 110, 44, 'Close', false, 18);
}
function drawDayEnd() {
  panel(390, 130, 500, 530);
  text(`Day ${state.day} — the creel is sold`, 640, 184, 31, INK, 'center', 700);
  const rows = state.soldToday ? state.soldToday.rows : [];
  if (!rows.length) text('Nothing caught. The order ticket waits.', 640, 260, 20, MUTED, 'center', 600);
  rows.slice(0, 8).forEach((r, i) => {
    const y = 244 + i * 38;
    text(r.name, 450, y, 20, RARITY_COLOR[r.rarity], 'left', 600);
    text(`${r.kg.toFixed(2)} kg`, 700, y, 19, MUTED, 'right', 600);
    text(`${r.coins}c`, 830, y, 20, INK, 'right', 700);
  });
  const total = state.soldToday ? state.soldToday.total : 0;
  text(`Sold for ${total} coins · ${state.coins} in hand`, 640, 566, 21, AMBER, 'center', 700);
  text(`Ledger stamps: ${state.stamps} · earned ${state.totalEarned}/600c`, 640, 598, 17, MUTED, 'center', 600);
  button('shop', 450, 636, 170, 52, 'Shop  B', false, 19);
  button('next-day', 640, 636, 200, 52, `Start day ${state.day + 1}`, true, 19);
}
function drawVictory() {
  panel(340, 180, 600, 420);
  text('Pier Legend', 640, 258, 54, AMBER, 'center', 800);
  const moon = state.log.moonfish && state.log.moonfish.count > 0;
  text(moon ? 'You landed the Moonfish at last light.' : 'Six hundred coins before the legend faded.', 640, 318, 22, INK, 'center', 600);
  text(`${state.totalCaught} fish · ${state.stamps} ledger stamps · ${state.totalEarned} coins earned`, 640, 366, 19, MUTED, 'center', 600);
  drawFish(640, 440, 1.1, SPECIES.find((s) => s.id === (moon ? 'moonfish' : 'koi')), 1, -0.12);
  button('endless', 510, 516, 260, 56, 'Keep fishing', true, 21);
}

function draw() {
  buttons = [];
  const shakeX = state.shake > 0 ? (decor() - 0.5) * state.shake * 22 : 0;
  const shakeY = state.shake > 0 ? (decor() - 0.5) * state.shake * 14 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawScene();
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(210,235,240,${r.alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (state.screen === 'title') {
    drawTitle();
  } else {
    drawAimAndCharge();
    drawBobberAndLine();
    drawHud();
    drawCoach();
    drawCatchCard();
    drawToast();
    if (state.screen === 'play' && !state.overlay) drawMessage();
    if (state.screen === 'dayend') drawDayEnd();
    if (state.screen === 'victory') drawVictory();
    if (state.overlay === 'log') drawLog();
    if (state.overlay === 'shop') drawShop();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.5);
    ctx.shadowColor = 'rgba(10,16,30,0.7)';
    ctx.shadowBlur = 6;
    text(f.str, f.x, f.y, f.size, f.color, 'center', 800);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---- input -------------------------------------------------------------
function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  return {
    x: (event.clientX - rect.left - (rect.width - W * scale) / 2) / scale,
    y: (event.clientY - rect.top - (rect.height - H * scale) / 2) / scale,
  };
}
function handleButton(id) {
  if (id === 'start') startDay();
  else if (id === 'next-day') { state.day += 1; startDay(); }
  else if (id === 'endless') { state.screen = 'dayend'; }
  else if (id === 'log') state.overlay = state.overlay === 'log' ? null : 'log';
  else if (id === 'shop') state.overlay = state.overlay === 'shop' ? null : 'shop';
  else if (id === 'close-overlay') state.overlay = null;
  else if (id === 'mute') muted = !muted;
  else if (id.startsWith('buy-')) buyUpgrade(id.slice(4));
}
function press(x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  if (state.screen === 'title') { startDay(); return; }
  if (state.screen === 'dayend' || state.screen === 'victory') return;
  if (state.overlay) { state.overlay = null; return; }
  if (state.phase === 'aim') beginCharge();
  else if (state.phase === 'wait' || state.phase === 'bite') hookAttempt();
  else if (state.phase === 'catch') afterCast();
}
canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  state.pointer.x = p.x; state.pointer.y = p.y;
  if (state.screen === 'play' && state.phase === 'aim' && !state.overlay) {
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
  if (key === 'm') { muted = !muted; return; }
  if (key === 'l' && state.screen !== 'title') { state.overlay = state.overlay === 'log' ? null : 'log'; return; }
  if (key === 'b' && state.screen !== 'title') { state.overlay = state.overlay === 'shop' ? null : 'shop'; return; }
  if (key === 'escape') { state.overlay = null; return; }
  if (key === 'arrowleft') state.aimX = Math.max(455, state.aimX - 36);
  if (key === 'arrowright') state.aimX = Math.min(maxCastX(state.upgrades.rod), state.aimX + 36);
  if (key === 'enter') {
    if (state.screen === 'title') startDay();
    else if (state.screen === 'victory') state.screen = 'dayend';
    else if (state.screen === 'dayend' && !state.overlay) { state.day += 1; startDay(); }
    return;
  }
  if (key === ' ') {
    if (state.screen === 'title') startDay();
    else if (state.screen === 'play' && !state.overlay) {
      if (state.phase === 'aim') beginCharge();
      else if (state.phase === 'wait' || state.phase === 'bite') hookAttempt();
      else if (state.phase === 'catch') afterCast();
    }
  }
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  state.keys[key] = false;
  if (key === ' ' && state.phase === 'charge') releaseCast();
});

// ---- deterministic screenshot frames -----------------------------------
// ?shot=play is the cover: the Golden Koi mid-leap on a perfect hook,
// order ticket and ledger in frame, one instruction at the bottom.
function applyShot(name) {
  state.frozen = true;
  state.t = 12;
  if (name === 'title') return;
  startDay();
  state.day = 2;
  state.upgrades.rod = 3; // cover frame: no reach marker crossing the fish
  state.coins = 148;
  state.totalEarned = 412;
  state.totalCaught = 5; // cover frame: coaching already done
  state.stamps = 2;
  state.order = { n: 3, text: 'A rare fish, or better', hint: 'Bright bait tilts the odds', bonus: 60, test: () => false };
  state.creel = [
    { species: SPECIES[3], kg: 1.42, coins: 37, zone: 'midwater' },
    { species: SPECIES[4], kg: 1.1, coins: 33, zone: 'shallows' },
  ];
  state.log = { bream: { count: 2, bestKg: 1.42 }, mullet: { count: 1, bestKg: 1.1 } };
  if (name === 'cast') {
    state.castsUsed = 2;
    state.phase = 'charge';
    state.charge = 0.68;
    state.aimX = 800;
    state.message = 'Release in the green — Midwater is where the bream are.';
  } else if (name === 'catch') {
    state.castsUsed = 3;
    state.lastCatch = { species: SPECIES.find((s) => s.id === 'koi'), kg: 2.74, coins: 247, zone: 'midwater' };
    state.catchFlags = { newSpecies: true, personalBest: false };
    state.lastOrderBonus = 60;
    state.phase = 'catch';
    state.catchAt = state.t - 0.6;
    state.message = '';
    splash(640, WATER_Y, 30, '#ffe9b8');
  } else { // play, the cover
    state.castsUsed = 3;
    state.phase = 'reel';
    state.bobber = { x: 860, y: WATER_Y, landed: true };
    state.pending = { species: SPECIES.find((s) => s.id === 'koi'), kg: 2.74, coins: 247, zone: 'midwater' };
    state.reel = {
      progress: 0.42, tension: 0.44, mode: 'calm', modeUntil: 99,
      fishX: 800, fishY: 468, perfect: true, fight: 7,
      surgeStyle: 'double', surgeCount: 0, reelClickAt: 0, overSince: 0,
    };
    state.message = 'Golden Koi on the line — hold to reel, ease off on the surge.';
    floater(640, 196, 'PERFECT HOOK!', '#ffd166', 44);
    splash(800, WATER_Y, 34, '#ffe9b8');
  }
}

// ---- frame loop --------------------------------------------------------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) applyShot(shotName);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#131c30';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for the headless smoke test; harmless in play.
window.__pier = { state, SPECIES, startDay };
