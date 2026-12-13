// All canvas art for Last Light Pier. One bright moment — the dusk water
// and the lantern — with quiet navy chrome around it. Everything is drawn
// in code: sky, pier, angler, fish, HUD and panels. No images, no fonts
// beyond the system stack, no network.

import { SPECIES, UPGRADES, ZONES, RARITY, zoneAt } from './species.js';
import { isMuted } from './audio.js';

export const W = 1280;
export const H = 800;
const SURFACE = 452;

const INK = '#f4ead8';
const MUTED = '#b8c4c9';
const PANEL = 'rgba(16, 26, 44, 0.88)';
const HAIRLINE = 'rgba(244, 234, 216, 0.16)';
const AMBER = '#ffb454';

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const [a, b] = [p(c1), p(c2)];
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, r = 14) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 500) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// ---- buttons (layout shared with main.js hit-testing) ------------------

export function buttonRects(state) {
  const rects = [];
  if (state.screen === 'title') {
    rects.push({ id: 'start', x: 520, y: 560, w: 240, h: 54, label: 'Start fishing' });
    return rects;
  }
  rects.push({ id: 'log', x: 1012, y: 16, w: 76, h: 36, label: 'Log  L' });
  rects.push({ id: 'shop', x: 1096, y: 16, w: 84, h: 36, label: 'Shop  B' });
  rects.push({ id: 'mute', x: 1188, y: 16, w: 76, h: 36, label: isMuted() ? 'Sound off' : 'Sound on' });
  if (state.screen === 'dayend' && !state.overlay) {
    rects.push({ id: 'next-day', x: 880, y: 688, w: 220, h: 50, label: `Start day ${state.day + 1}` });
    UPGRADES.forEach((u, i) => {
      rects.push({ id: `buy-${u.id}`, x: 1032, y: 274 + i * 104, w: 108, h: 40, label: 'Buy' });
    });
  }
  if (state.overlay === 'shop') {
    UPGRADES.forEach((u, i) => {
      rects.push({ id: `buy-${u.id}`, x: 860, y: 236 + i * 104, w: 108, h: 40, label: 'Buy' });
    });
    rects.push({ id: 'close-overlay', x: 920, y: 668, w: 120, h: 42, label: 'Close' });
  }
  if (state.overlay === 'log') {
    rects.push({ id: 'close-overlay', x: 920, y: 668, w: 120, h: 42, label: 'Close' });
  }
  return rects;
}

function drawButtons(ctx, state) {
  for (const b of buttonRects(state)) {
    const primary = b.id === 'start' || b.id === 'next-day';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = primary ? AMBER : 'rgba(16, 26, 44, 0.82)';
    ctx.fill();
    ctx.strokeStyle = primary ? 'rgba(0,0,0,0.25)' : HAIRLINE;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 6, primary ? 19 : 15,
      primary ? '#2a1c08' : INK, 'center', 600);
  }
}

// ---- scene -------------------------------------------------------------

function drawSky(ctx, state) {
  const dusk = state.screen === 'title' ? 0.45 : Math.min(1, state.castsUsed / (8 + state.upgrades.lantern * 2));
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE);
  grad.addColorStop(0, mix('#2c4a7c', '#141f3d', dusk));
  grad.addColorStop(0.55, mix('#7d7fae', '#3d4470', dusk));
  grad.addColorStop(0.85, mix('#e8a06a', '#b45a4e', dusk));
  grad.addColorStop(1, mix('#f7c489', '#d97e56', dusk));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURFACE);

  // Stars come out as the light goes.
  if (dusk > 0.35) {
    ctx.fillStyle = `rgba(244,234,216,${(dusk - 0.35) * 0.9})`;
    for (let i = 0; i < 70; i++) {
      const x = (i * 173) % W;
      const y = (i * 97) % 240;
      ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1.3, i % 5 === 0 ? 2 : 1.3);
    }
  }

  // Sun sinking toward the horizon, right of the pier.
  const sunX = 905;
  const sunY = lerp(318, 438, dusk);
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 190, 110, 0.55)');
  glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = mix('#ffd9a0', '#ff9e64', dusk);
  ctx.fill();

  // Slow cloud bands.
  ctx.fillStyle = 'rgba(38, 44, 78, 0.35)';
  for (let i = 0; i < 5; i++) {
    const y = 70 + i * 52;
    const x = ((i * 340 + state.t * (4 + i)) % (W + 420)) - 210;
    ctx.beginPath();
    ctx.ellipse(x, y, 170, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 90, y + 8, 120, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant headland + lighthouse silhouette.
  ctx.fillStyle = mix('#33456e', '#1a2440', dusk);
  ctx.beginPath();
  ctx.moveTo(0, SURFACE);
  ctx.lineTo(0, 396);
  ctx.quadraticCurveTo(180, 356, 360, 402);
  ctx.quadraticCurveTo(520, 436, 700, SURFACE);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(120, 330, 16, 52);
  ctx.fillRect(114, 322, 28, 10);
  if (dusk > 0.25) {
    const beam = ctx.createRadialGradient(128, 327, 2, 128, 327, 46);
    beam.addColorStop(0, `rgba(255,214,140,${0.75 * dusk})`);
    beam.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(78, 277, 100, 100);
  }

  // Gulls heading home.
  ctx.strokeStyle = 'rgba(24, 30, 54, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const x = 560 + i * 130 + Math.sin(state.t * 0.4 + i) * 14;
    const y = 120 + i * 34 + Math.sin(state.t * 1.7 + i * 2) * 5;
    const flap = Math.sin(state.t * 6 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + flap);
    ctx.quadraticCurveTo(x - 4, y - 5, x, y);
    ctx.quadraticCurveTo(x + 4, y - 5, x + 13, y + flap);
    ctx.stroke();
  }
}

function drawWater(ctx, state) {
  const dusk = state.screen === 'title' ? 0.45 : Math.min(1, state.castsUsed / (8 + state.upgrades.lantern * 2));
  const grad = ctx.createLinearGradient(0, SURFACE, 0, H);
  grad.addColorStop(0, mix('#2e6b7a', '#1d4258', dusk));
  grad.addColorStop(0.25, mix('#1d5266', '#14324a', dusk));
  grad.addColorStop(1, mix('#0d2f42', '#081c2e', dusk));
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE, W, H - SURFACE);

  // Sun path shimmer.
  for (let i = 0; i < 46; i++) {
    const y = SURFACE + 8 + i * 7.4;
    const spread = 26 + i * 3.4;
    const x = 905 + Math.sin(i * 12.9898) * spread + Math.sin(state.t * 1.6 + i) * 7;
    const w = 12 + ((i * 37) % 30);
    ctx.fillStyle = `rgba(255, ${178 - i}, 102, ${0.2 - i * 0.0035})`;
    ctx.fillRect(x - w / 2, y, w, 2.4);
  }

  // Zone tints + buoys: where you cast decides what can bite.
  for (const zone of ZONES) {
    const mid = (zone.x0 + zone.x1) / 2;
    ctx.fillStyle = 'rgba(244,234,216,0.05)';
    ctx.fillRect(zone.x0, SURFACE, zone.x1 - zone.x0, 10);
    // Buoy
    const bobY = SURFACE - 4 + Math.sin(state.t * 1.8 + mid) * 3;
    ctx.fillStyle = '#c75146';
    ctx.beginPath();
    ctx.moveTo(mid - 11, bobY + 6);
    ctx.lineTo(mid + 11, bobY + 6);
    ctx.lineTo(mid + 6, bobY - 10);
    ctx.lineTo(mid - 6, bobY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(mid - 8, bobY - 3, 16, 4);
    text(ctx, zone.name, mid, SURFACE + 30, 14, 'rgba(244,234,216,0.62)', 'center', 600);
  }

  // Ambient fish shadows drifting under the surface.
  for (const s of state.shadows) {
    drawFishShape(ctx, s.x, s.y + Math.sin(state.t * 1.3 + s.phase) * 6,
      34 * s.size, s.dir, 'rgba(6, 24, 38, 0.5)', 'rgba(6, 24, 38, 0.5)', null,
      Math.sin(state.t * 5 + s.phase) * 0.35);
  }

  // Surface wave lines.
  ctx.strokeStyle = 'rgba(207, 232, 238, 0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    const baseY = SURFACE + 3 + row * 15;
    for (let x = 430; x <= W; x += 16) {
      const y = baseY + Math.sin(x * 0.02 + state.t * (1.4 + row * 0.3) + row * 2) * 2.6;
      if (x === 430) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Ripples + splash particles.
  for (const r of state.ripples) {
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(207,232,238,${Math.max(0, r.alpha)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const p of state.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// Parametric fish: body, belly, tail, fin, eye, pattern. dir = 1 faces right.
function drawFishShape(ctx, x, y, len, dir, body, belly, pattern, wag = 0, finColor = null) {
  const h = len * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(wag * 0.14);
  // Tail
  ctx.fillStyle = finColor || body;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.72, -h * 0.72 + wag * 7);
  ctx.lineTo(-len * 0.64, 0);
  ctx.lineTo(-len * 0.72, h * 0.72 + wag * 7);
  ctx.closePath();
  ctx.fill();
  // Body
  ctx.beginPath();
  ctx.moveTo(-len * 0.48, 0);
  ctx.quadraticCurveTo(-len * 0.1, -h * 0.95, len * 0.34, -h * 0.52);
  ctx.quadraticCurveTo(len * 0.58, -h * 0.12, len * 0.58, 0);
  ctx.quadraticCurveTo(len * 0.58, h * 0.12, len * 0.34, h * 0.52);
  ctx.quadraticCurveTo(-len * 0.1, h * 0.95, -len * 0.48, 0);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(len * 0.05, h * 0.52, len * 0.5, h * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  if (pattern === 'bars') {
    ctx.fillStyle = 'rgba(10, 26, 38, 0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.3 + i * len * 0.2, -h, len * 0.07, h * 2);
  } else if (pattern === 'stripe') {
    ctx.fillStyle = 'rgba(10, 26, 38, 0.4)';
    ctx.fillRect(-len * 0.5, -h * 0.12, len * 1.05, h * 0.24);
  } else if (pattern === 'spots') {
    ctx.fillStyle = 'rgba(255, 244, 214, 0.75)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(-len * 0.32 + (i % 4) * len * 0.2, -h * 0.3 + ((i / 4) | 0) * h * 0.5, len * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'moon') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -h * 0.1, len * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(len * 0.07, -h * 0.18, len * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Dorsal fin
  ctx.fillStyle = finColor || body;
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -h * 0.72);
  ctx.quadraticCurveTo(len * 0.05, -h * 1.35, len * 0.26, -h * 0.6);
  ctx.closePath();
  ctx.fill();
  // Eye + gill
  ctx.fillStyle = '#12202e';
  ctx.beginPath();
  ctx.arc(len * 0.38, -h * 0.16, Math.max(2, len * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,26,38,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(len * 0.24, 0, h * 0.52, -1.1, 1.1);
  ctx.stroke();
  ctx.restore();
}

function drawPierAndAngler(ctx, state) {
  // Pier deck + posts.
  ctx.fillStyle = '#4a3626';
  ctx.fillRect(0, 438, 440, 16);
  ctx.fillStyle = '#5d4630';
  for (let x = 0; x < 440; x += 44) ctx.fillRect(x + 2, 438, 40, 5);
  ctx.fillStyle = '#3a2a1e';
  for (const x of [36, 150, 264, 396]) ctx.fillRect(x, 454, 18, 190);
  ctx.fillStyle = 'rgba(10,26,38,0.35)';
  for (const x of [36, 150, 264, 396]) ctx.fillRect(x, SURFACE + 66, 18, 124);

  // Lantern post at the pier end — the signature light.
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(404, 330, 8, 108);
  ctx.fillRect(388, 322, 40, 8);
  const flicker = 0.9 + Math.sin(state.t * 11) * 0.05 + Math.sin(state.t * 23) * 0.04;
  const glow = ctx.createRadialGradient(408, 344, 4, 408, 344, 120 * flicker);
  glow.addColorStop(0, 'rgba(255, 180, 84, 0.5)');
  glow.addColorStop(1, 'rgba(255, 180, 84, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(288, 224, 240, 240);
  roundRect(ctx, 396, 330, 24, 30, 4);
  ctx.fillStyle = '#ffd9a0';
  ctx.fill();
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Creel bucket beside the angler, fish tails poking out as it fills.
  ctx.fillStyle = '#7a5c38';
  ctx.beginPath();
  ctx.moveTo(158, 438);
  ctx.lineTo(166, 402);
  ctx.lineTo(214, 402);
  ctx.lineTo(222, 438);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#93703f';
  ctx.fillRect(162, 414, 56, 5);
  const tails = Math.min(4, state.creel.length);
  for (let i = 0; i < tails; i++) {
    drawFishShape(ctx, 178 + i * 9, 398, 30, i % 2 ? 1 : -1, '#5f8696', '#b9ccd2', null, Math.sin(state.t * 6 + i) * 0.4);
  }

  drawAngler(ctx, state);
}

function rodTip(state) {
  const bend = state.phase === 'reel' && state.reel
    ? Math.min(1, state.reel.tension) * 46
    : state.phase === 'charge' ? state.charge * 26 : 0;
  return { x: 318 + bend * 0.4, y: 300 + bend };
}

function drawAngler(ctx, state) {
  const bob = Math.sin(state.t * 1.6) * 1.6;
  const hipY = 392 + bob;
  const shoulder = { x: 252, y: 330 + bob };
  ctx.strokeStyle = '#1d2a44';
  ctx.lineCap = 'round';
  // Legs
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(246, hipY);
  ctx.lineTo(238, 438);
  ctx.moveTo(258, hipY);
  ctx.lineTo(272, 438);
  ctx.stroke();
  // Boots
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(238, 438); ctx.lineTo(254, 438);
  ctx.moveTo(272, 438); ctx.lineTo(288, 438);
  ctx.stroke();
  // Coat
  ctx.fillStyle = '#274b5e';
  ctx.beginPath();
  ctx.moveTo(228, hipY + 8);
  ctx.quadraticCurveTo(230, 338 + bob, shoulder.x, shoulder.y);
  ctx.quadraticCurveTo(282, 338 + bob, 280, hipY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(230, hipY - 4, 48, 6);
  // Head + hat
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(256, 312 + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c75146';
  ctx.beginPath();
  ctx.arc(256, 306 + bob, 16, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(236, 302 + bob, 44, 6);
  // Arms to the rod grip
  const grip = { x: 292, y: 352 + bob };
  ctx.strokeStyle = '#274b5e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(shoulder.x + 8, shoulder.y + 8);
  ctx.quadraticCurveTo(282, 346 + bob, grip.x, grip.y);
  ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(grip.x, grip.y, 7, 0, Math.PI * 2);
  ctx.fill();
  // Rod: grip -> tip, bending under tension.
  const tip = rodTip(state);
  ctx.strokeStyle = '#3a2a1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(272, 372 + bob);
  ctx.quadraticCurveTo(300, 322 + bob, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.arc(284, 362 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawLineAndBobber(ctx, state) {
  const tip = rodTip(state);
  let target = null;
  if (state.phase === 'reel' && state.reel) target = { x: state.reel.fishX, y: SURFACE - 2 };
  else if (state.bobber) target = { x: state.bobber.x, y: state.bobber.y };
  if (target) {
    const sag = state.phase === 'reel' ? 8 : 42;
    ctx.strokeStyle = 'rgba(244,234,216,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
    ctx.stroke();
  }
  if (state.bobber && state.phase !== 'reel') {
    const b = state.bobber;
    const dip = state.phase === 'bite' ? 9 : state.phase === 'wait' ? Math.sin(state.t * 3.2) * 2.5 : 0;
    ctx.fillStyle = '#c75146';
    ctx.beginPath();
    ctx.arc(b.x, b.y + dip, 8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(b.x, b.y + dip, 8, 0, Math.PI);
    ctx.fill();
    ctx.fillRect(b.x - 1.5, b.y + dip - 16, 3, 9);
    if (state.phase === 'bite') {
      text(ctx, '!', b.x, b.y - 34 + Math.sin(state.t * 14) * 3, 40, AMBER, 'center', 700);
    }
  }
  // The fish on the end of the line, thrashing at the surface.
  if (state.phase === 'reel' && state.reel && state.pending) {
    const sp = state.pending.species;
    const len = 64 + Math.min(70, state.pending.kg * 12);
    drawFishShape(ctx, state.reel.fishX, state.reel.fishY, len, -1,
      sp.body, sp.belly, sp.pattern, Math.sin(state.t * 13) * 0.8, sp.fin);
  }
}

// ---- HUD ---------------------------------------------------------------

function drawHud(ctx, state) {
  panel(ctx, 16, 16, 648, 52, 12);
  const castsTotal = 8 + state.upgrades.lantern * 2;
  const left = castsTotal - state.castsUsed;
  const mins = 16 * 60 + Math.round((state.castsUsed / castsTotal) * 240);
  const clock = `${String((mins / 60) | 0).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  text(ctx, `Day ${state.day}`, 36, 50, 21, INK, 'left', 650);
  text(ctx, clock, 128, 50, 19, MUTED, 'left', 550);
  // Cast pips
  for (let i = 0; i < castsTotal; i++) {
    ctx.beginPath();
    ctx.arc(216 + i * 17, 42, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? AMBER : 'rgba(244,234,216,0.18)';
    ctx.fill();
  }
  const creelValue = state.creel.reduce((s, c) => s + c.coins, 0);
  text(ctx, `Creel ${state.creel.length} · ${creelValue}c`, 216 + castsTotal * 17 + 14, 50, 17, MUTED, 'left', 550);
  text(ctx, `${state.coins} coins`, 640, 50, 19, AMBER, 'right', 650);

  // Message bar (the day-end panel carries its own summary)
  if (state.screen !== 'dayend') {
    panel(ctx, 300, 736, 680, 46, 12);
    text(ctx, state.message, 640, 766, 18, INK, 'center', 550);
  }
}

function drawAimAndPower(ctx, state) {
  if (state.screen !== 'play' || state.overlay) return;
  if (state.phase === 'aim' || state.phase === 'charge') {
    const zone = zoneAt(state.aimX);
    ctx.strokeStyle = 'rgba(255,180,84,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.ellipse(state.aimX, SURFACE + 6, 34, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, zone.name, state.aimX, SURFACE - 22, 15, AMBER, 'center', 650);
  }
  if (state.phase === 'charge') {
    const x = 490, y = 668, w = 300, h = 20;
    panel(ctx, x - 14, y - 34, w + 28, 74, 12);
    text(ctx, 'Cast power — release in the green', x + w / 2, y - 12, 15, MUTED, 'center', 550);
    roundRect(ctx, x, y, w, h, 9);
    ctx.fillStyle = 'rgba(244,234,216,0.14)';
    ctx.fill();
    ctx.fillStyle = 'rgba(95,199,180,0.55)';
    ctx.fillRect(x + w * 0.55, y, w * 0.3, h);
    roundRect(ctx, x, y, w * state.charge, h, 9);
    ctx.fillStyle = state.charge >= 0.55 && state.charge <= 0.85 ? '#5fc7b4' : AMBER;
    ctx.fill();
  }
}

function drawReelMeters(ctx, state) {
  if (state.phase !== 'reel' || !state.reel) return;
  const r = state.reel;
  const cap = 1 + state.upgrades.line * 0.28;
  const x = 1112, y = 150, w = 34, h = 330;
  panel(ctx, x - 52, y - 58, 150, h + 128, 14);
  text(ctx, 'Tension', x + w / 2, y - 30, 15, MUTED, 'center', 600);
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(244,234,216,0.12)';
  ctx.fill();
  const frac = Math.min(1, r.tension / cap);
  const fillH = h * frac;
  roundRect(ctx, x, y + h - fillH, w, fillH, 10);
  ctx.fillStyle = frac > 0.82 ? '#e4572e' : frac > 0.58 ? AMBER : '#5fc7b4';
  ctx.fill();
  // Danger line
  ctx.fillStyle = 'rgba(228,87,46,0.9)';
  ctx.fillRect(x - 6, y + h * 0.12, w + 12, 3);
  text(ctx, 'snap', x + w / 2, y + h * 0.12 - 8, 12, '#e4572e', 'center', 600);

  // Progress
  const py = y + h + 22;
  text(ctx, 'Reeled in', x + w / 2, py, 14, MUTED, 'center', 600);
  roundRect(ctx, x - 34, py + 10, 102, 14, 7);
  ctx.fillStyle = 'rgba(244,234,216,0.12)';
  ctx.fill();
  roundRect(ctx, x - 34, py + 10, 102 * r.progress, 14, 7);
  ctx.fillStyle = AMBER;
  ctx.fill();

  if (r.mode === 'warn') text(ctx, 'It is about to surge…', 640, 150, 24, AMBER, 'center', 650);
  if (r.mode === 'surge') text(ctx, 'Surge! Ease off!', 640, 150, 27, '#e4572e', 'center', 700);
  if (r.perfect) text(ctx, 'Perfect hook', 640, 186, 16, '#5fc7b4', 'center', 600);
}

function drawCatchCard(ctx, state) {
  if (state.phase !== 'catch' || !state.lastCatch) return;
  const c = state.lastCatch;
  const sp = c.species;
  const x = 390, y = 150, w = 500, h = 250;
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'Caught', x + w / 2, y + 40, 16, MUTED, 'center', 600);
  drawFishShape(ctx, x + w / 2, y + 116, 168, 1, sp.body, sp.belly, sp.pattern,
    Math.sin(state.t * 8) * 0.5, sp.fin);
  text(ctx, sp.name, x + w / 2, y + 186, 32, INK, 'center', 650);
  text(ctx, `${RARITY[sp.rarity].label} · ${c.kg.toFixed(2)} kg · worth ${c.coins} coins`,
    x + w / 2, y + 218, 18, RARITY[sp.rarity].color, 'center', 600);
  text(ctx, `${state.creel.length} in the creel — click or press Space`, x + w / 2, y + h + 30, 15, MUTED, 'center', 500);
}

function drawToast(ctx, state) {
  if (state.phase !== 'toast' || !state.toast) return;
  panel(ctx, 440, 190, 400, 108, 16);
  text(ctx, state.toast.title, 640, 238, 30, INK, 'center', 650);
  if (state.toast.sub) text(ctx, state.toast.sub, 640, 270, 16, MUTED, 'center', 500);
}

// ---- panels: log, shop, day end ---------------------------------------

function drawLogPanel(ctx, state, x, y, w) {
  text(ctx, 'Catch log', x, y, 22, INK, 'left', 650);
  text(ctx, `${state.totalCaught} caught all time · ${state.totalEarned} coins earned`,
    x, y + 26, 14, MUTED, 'left', 500);
  SPECIES.forEach((sp, i) => {
    const rowY = y + 62 + i * 44;
    const entry = state.log[sp.id];
    if (entry) {
      drawFishShape(ctx, x + 44, rowY - 8, 62, 1, sp.body, sp.belly, sp.pattern, 0, sp.fin);
      text(ctx, sp.name, x + 96, rowY, 17, INK, 'left', 600);
      text(ctx, `× ${entry.count} · best ${entry.bestKg.toFixed(2)} kg`, x + w, rowY, 15, MUTED, 'right', 500);
    } else {
      drawFishShape(ctx, x + 44, rowY - 8, 62, 1, 'rgba(184,196,201,0.25)', 'rgba(184,196,201,0.18)', null, 0, 'rgba(184,196,201,0.25)');
      text(ctx, '???', x + 96, rowY, 17, MUTED, 'left', 600);
      text(ctx, RARITY[sp.rarity].label, x + w, rowY, 14, RARITY[sp.rarity].color, 'right', 550);
    }
  });
}

function drawShopRows(ctx, state, x, y, w, buttonX) {
  UPGRADES.forEach((u, i) => {
    const rowY = y + i * 104;
    const level = state.upgrades[u.id];
    text(ctx, u.name, x, rowY + 8, 19, INK, 'left', 650);
    for (let p = 0; p < 3; p++) {
      ctx.beginPath();
      ctx.arc(x + 170 + p * 20, rowY, 6, 0, Math.PI * 2);
      ctx.fillStyle = p < level ? AMBER : 'rgba(244,234,216,0.18)';
      ctx.fill();
    }
    text(ctx, u.blurb, x, rowY + 34, 14.5, MUTED, 'left', 500);
    const maxed = level >= u.costs.length;
    const cost = maxed ? null : u.costs[level];
    text(ctx, maxed ? 'Fully upgraded' : `${cost} coins`, buttonX + 54, rowY + 62, 15,
      maxed ? MUTED : state.coins >= cost ? AMBER : '#e4572e', 'center', 600);
  });
}

function drawOverlay(ctx, state) {
  if (!state.overlay) return;
  ctx.fillStyle = 'rgba(8, 14, 26, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 300, 92, 680, 640, 18);
  if (state.overlay === 'log') {
    drawLogPanel(ctx, state, 356, 150, 568);
  } else {
    text(ctx, 'Pier shop', 356, 150, 24, INK, 'left', 650);
    text(ctx, `${state.coins} coins`, 924, 150, 19, AMBER, 'right', 650);
    drawShopRows(ctx, state, 356, 228, 568, 860);
  }
}

function drawDayEnd(ctx, state) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 120, 92, 1040, 656, 18);
  text(ctx, `Day ${state.day} — the light is gone`, 160, 152, 30, INK, 'left', 650);
  const sold = state.soldToday || { rows: [], total: 0 };
  text(ctx, sold.rows.length
    ? `The creel sold for ${sold.total} coins. You hold ${state.coins}.`
    : `An empty creel. You hold ${state.coins} coins.`,
    160, 184, 17, MUTED, 'left', 500);

  // Left: today's catch, itemised — what the day was worth.
  text(ctx, "Today's catch", 160, 232, 19, INK, 'left', 650);
  if (!sold.rows.length) text(ctx, 'Nothing but sea air.', 160, 266, 15, MUTED, 'left', 500);
  sold.rows.slice(0, 10).forEach((row, i) => {
    const rowY = 266 + i * 34;
    text(ctx, row.name, 160, rowY, 16, INK, 'left', 550);
    text(ctx, `${row.kg.toFixed(2)} kg`, 420, rowY, 15, MUTED, 'right', 500);
    text(ctx, `${row.coins}c`, 500, rowY, 15, RARITY[row.rarity].color, 'right', 600);
  });
  if (sold.rows.length > 10) text(ctx, `…and ${sold.rows.length - 10} more`, 160, 266 + 10 * 34, 14, MUTED, 'left', 500);
  const best = sold.rows.reduce((a, r) => (!a || r.coins > a.coins ? r : a), null);
  if (best) text(ctx, `Best of the day: ${best.name}, ${best.kg.toFixed(2)} kg`, 160, 640, 15, AMBER, 'left', 600);
  text(ctx, state.legend
    ? 'Pier legend — keep fishing for the joy of it.'
    : 'Goal: earn 600 coins, or land the Moonfish at last light.',
    160, 700, 15, MUTED, 'left', 500);

  // Right: shop.
  text(ctx, 'Spend it at the pier shop', 620, 232, 19, INK, 'left', 650);
  // Rows are spaced 112 apart here to match the button layout.
  UPGRADES.forEach((u, i) => {
    const rowY = 268 + i * 104;
    const level = state.upgrades[u.id];
    text(ctx, u.name, 620, rowY, 18, INK, 'left', 650);
    for (let p = 0; p < 3; p++) {
      ctx.beginPath();
      ctx.arc(790 + p * 20, rowY - 6, 6, 0, Math.PI * 2);
      ctx.fillStyle = p < level ? AMBER : 'rgba(244,234,216,0.18)';
      ctx.fill();
    }
    text(ctx, u.blurb, 620, rowY + 26, 14, MUTED, 'left', 500);
    const maxed = level >= u.costs.length;
    text(ctx, maxed ? 'Max' : `${u.costs[level]}c`, 1086, rowY + 66, 15,
      maxed ? MUTED : state.coins >= u.costs[level] ? AMBER : '#e4572e', 'center', 600);
  });
}

function drawTitle(ctx, state) {
  panel(ctx, 340, 108, 600, 430, 20);
  text(ctx, 'Last Light Pier', 640, 196, 54, INK, 'center', 700);
  text(ctx, 'One pier, one rod, and the hour before dark.', 640, 234, 18, MUTED, 'center', 500);
  const lines = [
    'Aim with the mouse. Hold to charge, release in the green to cast.',
    'When the bobber dives, strike fast to hook the fish.',
    'Hold to reel in. Ease off when it surges, or the line snaps.',
    'Sell the creel at dark, upgrade your gear, come back tomorrow.',
    'At last light, something pale moves in The Deep…',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 292 + i * 34, 16.5, INK, 'center', 500));
  text(ctx, 'Keys: Space cast / hook / reel · ← → aim · L log · B shop · M mute',
    640, 492, 14, MUTED, 'center', 500);
  let best = 0;
  try { best = Number(localStorage.getItem('last-light-pier-best') || 0); } catch { best = 0; }
  if (best > 0) text(ctx, `Best day so far: ${best} coins`, 640, 522, 14, AMBER, 'center', 600);
}

// ---- entry -------------------------------------------------------------

export function draw(ctx, state) {
  drawSky(ctx, state);
  drawWater(ctx, state);
  drawPierAndAngler(ctx, state);
  drawLineAndBobber(ctx, state);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
    drawAimAndPower(ctx, state);
    drawReelMeters(ctx, state);
    drawCatchCard(ctx, state);
    drawToast(ctx, state);
    if (state.screen === 'dayend' && !state.overlay) drawDayEnd(ctx, state);
    drawOverlay(ctx, state);
  }
  drawButtons(ctx, state);
}
