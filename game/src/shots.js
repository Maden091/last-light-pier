// Deterministic screenshot states (?shot=play|title|catch|dayend&seed=1).
// Each pins the phase machine (state.frozen) in a real gameplay moment so
// screenshots/ are honest renders of the game's own code: the cover shows
// water, a taut line, a fish on the end of it and the creel count; the
// day-end shot shows the log of what the day was worth and the shop.

import { SPECIES } from './species.js';

function species(id) { return SPECIES.find((s) => s.id === id); }

function seedLog(state) {
  state.log = {
    sprat: { count: 6, bestKg: 0.38 },
    mackerel: { count: 5, bestKg: 1.02 },
    bream: { count: 3, bestKg: 1.87 },
    mullet: { count: 2, bestKg: 1.21 },
    amberjack: { count: 1, bestKg: 4.6 },
    boot: { count: 1, bestKg: 0.7 },
  };
  state.totalCaught = 18;
  state.totalEarned = 214;
}

export function applyShot(state, name, helpers) {
  state.frozen = true;
  state.t = 12.4;
  if (name === 'title') {
    state.screen = 'title';
    state.creel = [{ species: species('mackerel'), kg: 0.8, coins: 14 }];
    return;
  }
  helpers.startDay();
  state.day = 3;
  state.coins = 96;
  state.upgrades = { rod: 1, line: 1, bait: 1, lantern: 0 };
  seedLog(state);
  state.creel = [
    { species: species('mackerel'), kg: 0.92, coins: 17 },
    { species: species('bream'), kg: 1.64, coins: 43 },
    { species: species('sprat'), kg: 0.31, coins: 4 },
    { species: species('mullet'), kg: 1.05, coins: 34 },
    { species: species('mackerel'), kg: 0.57, coins: 10 },
    { species: species('amberjack'), kg: 3.9, coins: 172 },
    { species: species('bream'), kg: 0.88, coins: 23 },
  ];

  if (name === 'cast') {
    // Aiming into The Deep with the cast arc up and the power bar in the
    // green: the decision moment of every cast.
    state.castsUsed = 3;
    state.upgrades.rod = 2;
    state.phase = 'charge';
    state.charge = 0.7;
    state.aimX = 1085;
    state.depth = 'sink';
    state.message = 'Release in the green to land in The Deep.';
  } else if (name === 'play') {
    // Mid-reel in The Deep: line taut, Amberjack thrashing, tension high.
    state.castsUsed = 5;
    state.phase = 'reel';
    state.pending = { species: species('amberjack'), kg: 4.6, coins: 202 };
    state.bobber = { x: 1085, y: 452, landed: true };
    state.reel = {
      progress: 0.46, tension: 0.78, mode: 'warn', modeUntil: 1e9,
      fishX: 700, fishY: 464, perfect: true, fight: 8, reelClickAt: 0,
    };
    state.message = 'Hooked. Hold to reel, ease off when it surges.';
    helpers.splash(700, 452, 20);
    helpers.splash(678, 452, 10);
  } else if (name === 'catch') {
    state.castsUsed = 6;
    state.phase = 'catch';
    state.lastCatch = { species: species('koi'), kg: 2.74, coins: 329 };
    state.catchFlags = { newSpecies: true, personalBest: false };
    state.creel.push(state.lastCatch);
    state.log.koi = { count: 1, bestKg: 2.74 };
    state.message = 'A Golden Koi. The pier goes quiet.';
    helpers.splash(560, 452, 18, '#ffe9b8');
  } else if (name === 'dayend') {
    state.castsUsed = 8;
    state.creel.push({ species: species('koi'), kg: 2.74, coins: 329 });
    state.log.koi = { count: 1, bestKg: 2.74 };
    const rows = state.creel.map((c) => ({
      name: c.species.name, kg: c.kg, coins: c.coins, rarity: c.species.rarity,
    }));
    const total = rows.reduce((s, r) => s + r.coins, 0);
    state.coins = 96 + total;
    state.totalEarned += total;
    state.soldToday = { rows, total };
    state.screen = 'dayend';
    state.phase = 'aim';
    state.message = 'Day 3 done.';
  }
}
