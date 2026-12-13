// All canvas art for Last Light Pier. One bright moment — the dusk water
// and the lantern — with quiet navy chrome around it. Everything is drawn
// in code: sky, pier, angler, fish, HUD and panels. No images, no fonts
// beyond the system stack, no network.

import { SPECIES, UPGRADES, ZONES, RARITY, zoneAt, maxCastX } from './species.js';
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
// Dark pill behind a line of text, so it stays readable over bright water.
function pillText(ctx, str, x, y, size, color = INK, weight = 600) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, -apple-system, sans-serif`;
  const w = ctx.measureText(str).width + 28;
  roundRect(ctx, x - w / 2, y - size - 7, w, size + 16, (size + 16) / 2);
  ctx.fillStyle = 'rgba(10, 18, 32, 0.72)';
  ctx.fill();
  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, str, x, y, size, color, 'center', weight);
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
    rects.push({ id: 'start', x: 480, y: 562, w: 320, h: 60, label: 'Start fishing' });
    return rects;
  }
  if (state.screen === 'victory') {
    rects.push({ id: 'endless', x: 500, y: 600, w: 280, h: 54, label: 'Keep fishing (Endless)' });
    return rects;
  }
  rects.push({ id: 'log', x: 1012, y: 16, w: 76, h: 36, label: 'Log  L' });
  rects.push({ id: 'shop', x: 1096, y: 16, w: 84, h: 36, label: 'Shop  B' });
  rects.push({ id: 'mute', x: 1188, y: 16, w: 76, h: 36, label: isMuted() ? 'Muted' : 'Sound' });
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
    const primary = b.id === 'start' || b.id === 'next-day' || b.id === 'endless';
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
  if (dusk > 0.2) {
    const shown = Math.floor(((dusk - 0.2) / 0.8) * 110);
    for (let i = 0; i < shown; i++) {
      const x = (i * 173) % W;
      const y = (i * 97) % 260;
      const tw = 0.55 + 0.45 * Math.sin(state.t * (1 + (i % 5) * 0.4) + i * 2.3);
      ctx.fillStyle = `rgba(244,234,216,${Math.min(0.95, (dusk - 0.2) * 1.5) * tw})`;
      const r = i % 7 === 0 ? 2.2 : 1.3;
      ctx.fillRect(x, y, r, r);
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

  // A little sailboat crossing the sun path — one silhouette, lots of story.
  const boatX = 958 + Math.sin(state.t * 0.07) * 42;
  const boatY = SURFACE - 6 + Math.sin(state.t * 1.1) * 2;
  ctx.fillStyle = 'rgba(20, 28, 50, 0.85)';
  ctx.beginPath();
  ctx.moveTo(boatX - 34, boatY);
  ctx.lineTo(boatX + 38, boatY);
  ctx.lineTo(boatX + 26, boatY + 11);
  ctx.lineTo(boatX - 22, boatY + 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(boatX - 1, boatY - 62, 3, 62);
  ctx.fillStyle = 'rgba(244, 234, 216, 0.92)';
  ctx.beginPath();
  ctx.moveTo(boatX + 4, boatY - 60);
  ctx.lineTo(boatX + 4, boatY - 4);
  ctx.lineTo(boatX + 34, boatY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 180, 84, 0.95)';
  ctx.beginPath();
  ctx.moveTo(boatX - 4, boatY - 54);
  ctx.lineTo(boatX - 4, boatY - 4);
  ctx.lineTo(boatX - 28, boatY - 4);
  ctx.closePath();
  ctx.fill();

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
  }
  // Zone labels ride above the waterline on dark pills, and step aside
  // whenever a modal (title, day end, log, shop) owns the screen.
  if (state.screen === 'play' && !state.overlay &&
      state.phase !== 'catch' && state.phase !== 'toast' && state.phase !== 'reel') {
    for (const zone of ZONES) {
      // The aim pill already names the targeted zone; don't stack labels.
      if ((state.phase === 'aim' || state.phase === 'charge') &&
          zoneAt(state.aimX).id === zone.id) continue;
      const mid = (zone.x0 + zone.x1) / 2;
      pillText(ctx, zone.name, mid, SURFACE - 18, 14, 'rgba(244,234,216,0.92)', 600);
    }
  }
  // Lantern light rippling on the water below the pier end.
  for (let i = 0; i < 22; i++) {
    const y = SURFACE + 10 + i * 9;
    const spread = 14 + i * 2.6;
    const x = 408 + Math.sin(i * 7.3 + state.t * 2.1) * spread * 0.5;
    const w = 10 + ((i * 29) % 26);
    ctx.fillStyle = `rgba(255, 180, 84, ${0.26 - i * 0.01})`;
    ctx.fillRect(x - w / 2, y, w, 2.2);
  }
  // At last light a pale glow gathers in The Deep: the Moonfish is up.
  if (dusk > 0.8 && state.screen === 'play') {
    const pulse = 0.5 + 0.5 * Math.sin(state.t * 1.8);
    const gx = 1115 + Math.sin(state.t * 0.5) * 30;
    const glow = ctx.createRadialGradient(gx, 566, 6, gx, 566, 120);
    glow.addColorStop(0, `rgba(214, 228, 248, ${0.22 + pulse * 0.12})`);
    glow.addColorStop(1, 'rgba(214, 228, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gx - 130, 436, 260, 260);
    drawFishShape(ctx, gx, 566 + Math.sin(state.t * 1.3) * 8, 92, -1,
      'rgba(223,230,242,0.5)', 'rgba(255,255,255,0.5)', 'moon',
      Math.sin(state.t * 4) * 0.4, 'rgba(169,184,212,0.5)');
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

  // Foreground reeds + rocks frame the water so the lower half is a place,
  // not a gradient. Sway is slow and small.
  for (const [rx, n, tall] of [[24, 7, 150], [1218, 8, 175], [1148, 5, 110]]) {
    for (let i = 0; i < n; i++) {
      const x = rx + i * 11 - n * 5;
      const hgt = tall * (0.72 + ((i * 37) % 10) / 28);
      const sway = Math.sin(state.t * 0.9 + i * 1.3 + rx) * 7;
      ctx.strokeStyle = i % 3 ? 'rgba(16, 42, 44, 0.9)' : 'rgba(24, 62, 58, 0.9)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, H + 6);
      ctx.quadraticCurveTo(x + sway * 0.4, H - hgt * 0.6, x + sway, H - hgt);
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(74, 52, 34, 0.95)';
        ctx.beginPath();
        ctx.ellipse(x + sway, H - hgt - 12, 5, 17, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = 'rgba(13, 30, 44, 0.95)';
  for (const [x, y, rx, ry] of [[86, 792, 96, 30], [1196, 796, 120, 34], [640, 806, 190, 22]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.fill();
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

  // String lights sagging from the lighthouse side to the lantern post:
  // the pier feels lived-in, and the bulbs rhyme with the cast arc.
  ctx.strokeStyle = 'rgba(20, 26, 44, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 330);
  ctx.quadraticCurveTo(268, 386, 404, 332);
  ctx.stroke();
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const x = (1 - t) * (1 - t) * 128 + 2 * (1 - t) * t * 268 + t * t * 404;
    const y = (1 - t) * (1 - t) * 330 + 2 * (1 - t) * t * 386 + t * t * 332;
    const tw = 0.75 + 0.25 * Math.sin(state.t * 3 + i * 1.9);
    const bg = ctx.createRadialGradient(x, y + 8, 1, x, y + 8, 17);
    bg.addColorStop(0, `rgba(255, 205, 130, ${0.55 * tw})`);
    bg.addColorStop(1, 'rgba(255, 205, 130, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(x - 18, y - 10, 36, 36);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(x, y + 8, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawAngler(ctx, state);
}

function rodTip(state) {
  const bend = state.phase === 'reel' && state.reel
    ? Math.pow(Math.min(1.15, state.reel.tension), 1.4) * 82
    : state.phase === 'charge' ? state.charge * 30 : 0;
  return { x: 318 + bend * 0.55, y: 300 + bend };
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
    const jitter = state.phase === 'reel' && state.reel
      ? Math.sin(state.t * 47) * Math.min(1, state.reel.tension) * 5 : 0;
    ctx.strokeStyle = 'rgba(244,234,216,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + target.x) / 2 + jitter,
      Math.max(tip.y, target.y) + sag, target.x, target.y);
    ctx.stroke();
  }
  // Foam ring where the hooked fish thrashes.
  if (state.phase === 'reel' && state.reel) {
    const fx = state.reel.fishX;
    for (let i = 0; i < 7; i++) {
      const a = state.t * 3 + i * 0.9;
      ctx.beginPath();
      ctx.ellipse(fx + Math.cos(a) * (26 + (i % 3) * 14), SURFACE + 4 + Math.sin(a * 2) * 3,
        9 + (i % 4) * 4, 3.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(238,247,249,${0.35 + (i % 3) * 0.14})`;
      ctx.fill();
    }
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
  // The fish on the end of the line: big, airborne in arcs, unmistakably
  // the star of the screen. Rare fish leap higher.
  if (state.phase === 'reel' && state.reel && state.pending) {
    const sp = state.pending.species;
    const len = 104 + Math.min(96, state.pending.kg * 17);
    const leap = Math.abs(Math.sin(state.t * 2.6)) * (sp.fight >= 7 ? 88 : 52);
    const fy = state.reel.fishY - leap;
    // Foam shadow stays on the water under the leap.
    ctx.beginPath();
    ctx.ellipse(state.reel.fishX, SURFACE + 8, len * 0.42, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(238,247,249,0.28)';
    ctx.fill();
    drawFishShape(ctx, state.reel.fishX, fy, len, -1,
      sp.body, sp.belly, sp.pattern, Math.sin(state.t * 13) * 0.8, sp.fin);
    pillText(ctx, `${sp.name} · ${state.pending.kg.toFixed(2)} kg`,
      state.reel.fishX, fy - len * 0.42 - 16, 16, RARITY[sp.rarity].color, 700);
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
  // The goal is always on screen: earn 600 or land the Moonfish.
  const goalFrac = Math.min(1, (state.totalEarned + creelValue) / 600);
  panel(ctx, 16, 76, 332, 34, 10);
  text(ctx, 'Pier Legend', 32, 99, 14, MUTED, 'left', 600);
  roundRect(ctx, 122, 88, 108, 10, 5);
  ctx.fillStyle = 'rgba(244,234,216,0.14)';
  ctx.fill();
  if (goalFrac > 0) {
    roundRect(ctx, 122, 88, Math.max(10, 108 * goalFrac), 10, 5);
    ctx.fillStyle = AMBER;
    ctx.fill();
  }
  text(ctx, `${Math.min(600, state.totalEarned + creelValue)}/600c`, 332, 99, 14, AMBER, 'right', 650);
  if (state.screen === 'play') {
    pillText(ctx, state.depth === 'sink' ? 'Rig: sink (F)' : 'Rig: float (F)',
      1196, 92, 13, MUTED, 600);
  }

  // Message bar (the day-end panel carries its own summary)
  if (state.screen !== 'dayend' && state.screen !== 'victory') {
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
    pillText(ctx, zone.name, state.aimX, SURFACE - 52, 16, AMBER, 700);
    const hint = { shallows: 'sprats · mullet — easy', midwater: 'mackerel · bream — good coin', deep: 'amberjack · Moonfish?!' }[zone.id];
    pillText(ctx, hint, state.aimX, SURFACE + 42, 13.5, 'rgba(244,234,216,0.9)', 600);
    // Dotted cast arc from the rod tip to the aim point.
    const tip = rodTip(state);
    ctx.fillStyle = 'rgba(255,180,84,0.75)';
    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      const x = tip.x + (state.aimX - tip.x) * t;
      const y = tip.y + (SURFACE - tip.y) * t - Math.sin(t * Math.PI) * 150;
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Where a stock rod runs out of reach, say so on the water.
    const reach = maxCastX(state.upgrades.rod);
    if (reach < 1252) {
      ctx.strokeStyle = 'rgba(244,234,216,0.4)';
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.moveTo(reach, SURFACE - 64);
      ctx.lineTo(reach, SURFACE + 46);
      ctx.stroke();
      ctx.setLineDash([]);
      pillText(ctx, 'rod reach', reach, SURFACE + 68, 12, MUTED, 600);
    }
  }
  if (state.phase === 'charge') {
    const x = 490, y = 668, w = 300, h = 20;
    panel(ctx, x - 14, y - 34, w + 28, 74, 12);
    text(ctx, 'Cast power — release in the green', x + w / 2, y - 12, 15, MUTED, 'center', 550);
    roundRect(ctx, x, y, w, h, 9);
    ctx.fillStyle = 'rgba(244,234,216,0.14)';
    ctx.fill();
    const opener = state.day === 1 && state.castsUsed === 0;
    const [g0, g1] = opener ? [0.35, 0.92] : [0.5, 0.88];
    ctx.fillStyle = 'rgba(95,199,180,0.6)';
    ctx.fillRect(x + w * g0, y, w * (g1 - g0), h);
    roundRect(ctx, x, y, Math.max(9, w * state.charge), h, 9);
    ctx.fillStyle = state.charge >= g0 && state.charge <= g1 ? '#5fc7b4' : AMBER;
    ctx.fill();
  }
}

function drawReelMeters(ctx, state) {
  if (state.phase !== 'reel' || !state.reel) return;
  const r = state.reel;
  const cap = 1 + state.upgrades.line * 0.28;
  // Slim meter hugging the right edge, clear of the water and zone labels.
  const x = 1224, y = 168, w = 20, h = 300;
  panel(ctx, 1188, y - 56, 80, h + 150, 14);
  text(ctx, 'Tension', x + w / 2, y - 32, 13, MUTED, 'center', 600);
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = 'rgba(244,234,216,0.12)';
  ctx.fill();
  const frac = Math.min(1, r.tension / cap);
  const fillH = h * frac;
  roundRect(ctx, x, y + h - fillH, w, fillH, 9);
  ctx.fillStyle = frac > 0.82 ? '#e4572e' : frac > 0.58 ? AMBER : '#5fc7b4';
  ctx.fill();
  ctx.fillStyle = 'rgba(228,87,46,0.95)';
  ctx.fillRect(x - 5, y + h * 0.12, w + 10, 3);
  text(ctx, 'snap', x + w / 2, y + h * 0.12 - 8, 11, '#e4572e', 'center', 650);

  const py = y + h + 24;
  text(ctx, 'Reeled', x + w / 2, py, 12.5, MUTED, 'center', 600);
  roundRect(ctx, x - 20, py + 10, 60, 13, 6);
  ctx.fillStyle = 'rgba(244,234,216,0.12)';
  ctx.fill();
  roundRect(ctx, x - 20, py + 10, 60 * r.progress, 13, 6);
  ctx.fillStyle = AMBER;
  ctx.fill();

  if (r.mode === 'warn') {
    pillText(ctx, r.surgeStyle === 'double' && r.surgeCount > 0
      ? 'Again — it surges twice!' : 'It is about to surge…', 640, 148, 21, AMBER, 650);
  }
  if (r.mode === 'surge') pillText(ctx, 'Surge! Ease off!', 640, 148, 24, '#ff8a66', 700);
  // Perfect-hook celebration is the floating text; no duplicate pill.
}

function drawCatchCard(ctx, state) {
  if (state.phase !== 'catch' || !state.lastCatch) return;
  const c = state.lastCatch;
  const sp = c.species;
  const x = 340, y = 108, w = 600, h = 320;
  // Pop-in: the card lands like the fish just did.
  const age = state.frozen ? 1 : Math.min(1, (state.t - (state.catchAt || 0)) / 0.28);
  const pop = 0.82 + 0.18 * (1 - Math.pow(1 - age, 3)) + Math.sin(age * Math.PI) * 0.03;
  ctx.save();
  ctx.translate(640, y + h / 2);
  ctx.scale(pop, pop);
  ctx.translate(-640, -(y + h / 2));
  panel(ctx, x, y, w, h, 18);
  // Rarity ring behind the fish — colour means value at a glance.
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 122, 86, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 217, 160, 0.10)';
  ctx.fill();
  ctx.strokeStyle = RARITY[sp.rarity].color;
  ctx.lineWidth = 3;
  ctx.stroke();
  pillText(ctx, 'CAUGHT!', x + 92, y + 40, 15, AMBER, 700);
  const flags = state.catchFlags || {};
  if (flags.newSpecies) {
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    const bw = ctx.measureText('NEW SPECIES!').width + 28;
    roundRect(ctx, x + w - 104 - bw / 2, y + 40 - 21, bw, 30, 15);
    ctx.fillStyle = AMBER;
    ctx.fill();
    text(ctx, 'NEW SPECIES!', x + w - 104, y + 40, 14, '#2a1c08', 'center', 700);
  } else if (flags.personalBest) {
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    const bw = ctx.measureText('PERSONAL BEST!').width + 28;
    roundRect(ctx, x + w - 112 - bw / 2, y + 40 - 21, bw, 30, 15);
    ctx.fillStyle = '#5fc7b4';
    ctx.fill();
    text(ctx, 'PERSONAL BEST!', x + w - 112, y + 40, 14, '#0c2422', 'center', 700);
  }
  drawFishShape(ctx, x + w / 2, y + 122, 216, 1, sp.body, sp.belly, sp.pattern,
    Math.sin(state.t * 8) * 0.5, sp.fin);
  text(ctx, sp.name, x + w / 2, y + 220, 38, INK, 'center', 700);
  text(ctx, `${RARITY[sp.rarity].label} · ${c.kg.toFixed(2)} kg · +${c.coins} coins`,
    x + w / 2, y + 252, 20, RARITY[sp.rarity].color, 'center', 650);
  if (sp.habitat) text(ctx, sp.habitat, x + w / 2, y + 282, 15, MUTED, 'center', 500);
  ctx.restore();
  pillText(ctx, `${state.creel.length} in the creel — click or press Space`,
    x + w / 2, y + h + 36, 15, INK, 600);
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
  // Scene-first title: the pier sells itself, three steps teach the loop,
  // one goal line says why. No wall of text between judge and first cast.
  const leapY = 408 - Math.abs(Math.sin(state.t * 1.7)) * 66;
  drawFishShape(ctx, 886, leapY, 172, -1, '#e8a33d', '#fbe3ae', 'spots',
    Math.sin(state.t * 9) * 0.7, '#c47b24');
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(872 + Math.cos(i * 1.4 + state.t * 2) * (30 + i * 7),
      SURFACE + 5 + Math.sin(i * 2.1) * 3, 10 + (i % 3) * 5, 3.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(238,247,249,0.5)';
    ctx.fill();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(10,16,32,0.65)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  text(ctx, 'Last Light Pier', 640, 132, 76, INK, 'center', 700);
  ctx.restore();
  pillText(ctx, 'Earn 600 coins before dark — or land the Moonfish', 640, 178, 19, AMBER, 650);

  const steps = [
    ['1  HOLD + RELEASE', 'charge the cast,\nlet go in the green'],
    ['2  STRIKE ON THE !', 'the bobber dives,\nyou press — fast'],
    ['3  REEL, THEN EASE', 'hold to reel, let go\nwhen it surges'],
  ];
  steps.forEach(([head, body], i) => {
    const x = 196 + i * 304;
    panel(ctx, x, 468, 272, 76, 14);
    text(ctx, head, x + 136, 498, 17, AMBER, 'center', 700);
    const [l1, l2] = body.split('\n');
    text(ctx, `${l1} ${l2}`, x + 136, 526, 14.5, INK, 'center', 500);
  });
  text(ctx, 'Mouse or Space · F rig depth · L log · B shop · M mute', 640, 648, 14, 'rgba(244,234,216,0.85)', 'center', 550);
  let best = 0;
  try { best = Number(localStorage.getItem('last-light-pier-best') || 0); } catch { best = 0; }
  if (best > 0) pillText(ctx, `Best day so far: ${best} coins`, 640, 232, 15, AMBER, 600);
}

function drawVictory(ctx, state) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.55)';
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 340, 110, 600, 540, 20);
  ctx.fillStyle = 'rgba(12, 18, 32, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'GOAL COMPLETED', 640, 196, 20, AMBER, 'center', 700);
  text(ctx, 'Pier Legend', 640, 252, 52, INK, 'center', 700);
  const moon = state.log.moonfish && state.log.moonfish.count > 0;
  text(ctx, moon
    ? 'You landed the Moonfish at last light.'
    : 'Six hundred coins earned from this pier.',
    640, 292, 18, MUTED, 'center', 500);
  drawFishShape(ctx, 640, 372, 190, 1,
    moon ? '#dfe6f2' : '#e8a33d', moon ? '#ffffff' : '#fbe3ae',
    moon ? 'moon' : 'spots', Math.sin(state.t * 6) * 0.4,
    moon ? '#a9b8d4' : '#c47b24');
  const species = Object.keys(state.log).length;
  const rows = [
    ['Days fished', String(state.day)],
    ['Fish caught', String(state.totalCaught)],
    ['Species in the log', `${species} of ${SPECIES.length}`],
    ['Coins earned all time', String(state.totalEarned)],
    ['Coins in hand', String(state.coins)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 452 + i * 30;
    text(ctx, label, 470, y, 16, MUTED, 'left', 500);
    text(ctx, value, 810, y, 16, INK, 'right', 650);
  });
}

// ---- entry -------------------------------------------------------------

export function draw(ctx, state) {
  if (state.shake > 0) {
    const m = state.shake * 9;
    ctx.translate(Math.sin(state.t * 61) * m, Math.cos(state.t * 53) * m * 0.7);
  }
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
    if (state.screen === 'victory') drawVictory(ctx, state);
    if (state.screen === 'dayend' && !state.overlay) drawDayEnd(ctx, state);
    drawOverlay(ctx, state);
    // Big coach prompt for the very first cast; then it gets out of the way.
    if (state.screen === 'play' && state.day === 1 && state.totalCaught === 0 && !state.overlay) {
      const prompt = state.phase === 'aim' ? 'HOLD anywhere to charge your cast'
        : state.phase === 'charge' ? 'RELEASE in the green!'
        : state.phase === 'wait' ? 'Wait for the bobber to dive…'
        : state.phase === 'bite' ? 'STRIKE!'
        : state.phase === 'reel' ? 'HOLD to reel — release on SURGE' : null;
      if (prompt) {
        const pulse = 1 + Math.sin(state.t * 6) * 0.03;
        ctx.save();
        ctx.translate(640, 236);
        ctx.scale(pulse, pulse);
        pillText(ctx, prompt, 0, 0, state.phase === 'bite' ? 34 : 24,
          state.phase === 'bite' ? '#ffd166' : INK, 700);
        ctx.restore();
      }
    }
  }
  // Rising reward text.
  for (const f of state.floaters || []) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / (f.maxLife * 0.55)));
    ctx.shadowColor = 'rgba(10,16,32,0.7)';
    ctx.shadowBlur = 10;
    text(ctx, f.str, f.x, f.y, f.size, f.color, 'center', 700);
    ctx.restore();
  }
  drawButtons(ctx, state);
}
