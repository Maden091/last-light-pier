// The pier's fish, depth zones and shop upgrades. Pure data + the catch
// roll, so the numbers can be unit-tested in Node without a browser.
//
// Zones run left (near the pier, shallow) to right (open water, deep).
// Each species lists its weight in each zone; bait upgrades and the last
// light of the day tilt the roll toward the rare end of the table.

export const ZONES = [
  { id: 'shallows', name: 'The Shallows', x0: 470, x1: 720 },
  { id: 'midwater', name: 'Midwater', x0: 720, x1: 990 },
  { id: 'deep', name: 'The Deep', x0: 990, x1: 1240 },
];

export const RARITY = {
  junk:     { label: 'Junk',      color: '#9aa3a8' },
  common:   { label: 'Common',    color: '#b8c4c9' },
  uncommon: { label: 'Uncommon',  color: '#5fc7b4' },
  rare:     { label: 'Rare',      color: '#ff8a66' },
  epic:     { label: 'Epic',      color: '#c792ea' },
  legendary:{ label: 'Legendary', color: '#ffd166' },
};

// fight: 1 (comes quietly) .. 10 (will test your line)
// value: coins per kilo, rounded. weight: [minKg, maxKg].
export const SPECIES = [
  { id: 'boot',     name: 'Soggy Boot',  rarity: 'junk',      zones: [3, 2, 1],   weight: [0.4, 0.9],  value: 2,   fight: 1, body: '#6b5a4a', belly: '#8a7660', fin: '#57493c', pattern: 'none' },
  { id: 'sprat',    name: 'Silver Sprat',rarity: 'common',    zones: [10, 5, 1],  weight: [0.1, 0.4],  value: 14,  fight: 2, body: '#c9d6dd', belly: '#eef4f6', fin: '#8fa8b3', pattern: 'stripe' },
  { id: 'mackerel', name: 'Mackerel',    rarity: 'common',    zones: [6, 9, 4],   weight: [0.3, 1.1],  value: 18,  fight: 4, body: '#4f7d8c', belly: '#dfe9e4', fin: '#33565f', pattern: 'bars' },
  { id: 'bream',    name: 'Sea Bream',   rarity: 'uncommon',  zones: [4, 7, 4],   weight: [0.6, 2.2],  value: 26,  fight: 5, body: '#b98a5e', belly: '#ecd9bd', fin: '#8a6238', pattern: 'spots' },
  { id: 'mullet',   name: 'Red Mullet',  rarity: 'uncommon',  zones: [5, 5, 3],   weight: [0.4, 1.4],  value: 32,  fight: 5, body: '#c96f5a', belly: '#f2c9a8', fin: '#9c4c3a', pattern: 'stripe' },
  { id: 'amberjack',name: 'Amberjack',   rarity: 'rare',      zones: [0, 3, 8],   weight: [2.0, 6.5],  value: 44,  fight: 8, body: '#7a6a4f', belly: '#e8dcc0', fin: '#54462f', pattern: 'bars' },
  { id: 'koi',      name: 'Golden Koi',  rarity: 'epic',      zones: [0.6, 1, 1], weight: [1.2, 3.4],  value: 120, fight: 7, body: '#e8a33d', belly: '#fbe3ae', fin: '#c47b24', pattern: 'spots' },
  { id: 'moonfish', name: 'Moonfish',    rarity: 'legendary', zones: [0, 0, 1.2], weight: [3.0, 7.5],  value: 220, fight: 10, body: '#dfe6f2', belly: '#ffffff', fin: '#a9b8d4', pattern: 'moon', lastLightOnly: true },
];

export function zoneAt(x) {
  for (const z of ZONES) if (x >= z.x0 && x < z.x1) return z;
  return x < ZONES[0].x0 ? ZONES[0] : ZONES[ZONES.length - 1];
}

// Roll one catch. baitLevel 0..3 boosts uncommon-and-up weights;
// lastLight (final casts of the day) unlocks the Moonfish.
export function rollCatch(rng, zoneId, baitLevel, lastLight) {
  const zi = ZONES.findIndex((z) => z.id === zoneId);
  const pool = [];
  let total = 0;
  for (const sp of SPECIES) {
    if (sp.lastLightOnly && !lastLight) continue;
    let w = sp.zones[zi];
    if (w <= 0) continue;
    if (sp.rarity !== 'junk' && sp.rarity !== 'common') w *= 1 + baitLevel * 0.45;
    if (sp.rarity === 'junk') w *= Math.max(0.3, 1 - baitLevel * 0.25);
    pool.push([sp, w]);
    total += w;
  }
  let roll = rng() * total;
  let picked = pool[pool.length - 1][0];
  for (const [sp, w] of pool) {
    roll -= w;
    if (roll <= 0) { picked = sp; break; }
  }
  const [lo, hi] = picked.weight;
  // Skew toward small fish; the big ones should feel earned.
  const kg = lo + (hi - lo) * Math.pow(rng(), 1.6);
  const coins = Math.max(1, Math.round(kg * picked.value));
  return { species: picked, kg: Math.round(kg * 100) / 100, coins };
}

export const UPGRADES = [
  { id: 'rod',     name: 'Longer Rod',   blurb: 'Wider hook window when a fish bites', costs: [40, 90, 180] },
  { id: 'line',    name: 'Braided Line', blurb: 'Line takes more tension before it snaps', costs: [40, 90, 180] },
  { id: 'bait',    name: 'Bright Bait',  blurb: 'Rarer fish notice your hook', costs: [50, 110, 220] },
  { id: 'lantern', name: 'Pier Lantern', blurb: 'Fish two more casts into the dusk', costs: [60, 130, 260] },
];
