// Procedural WebAudio: every sound is synthesized, no audio files.
// The context is created on the first user gesture (autoplay policy);
// before that, and when muted, every call is a no-op.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, from = 1200, to = 300, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  cast()   { noise(0.35, 0.08, 2400, 500); },
  plop()   { tone(420, 0.16, 'sine', 0.14, 120); noise(0.12, 0.05, 900, 300); },
  nibble() { tone(660, 0.07, 'triangle', 0.05); },
  bite()   { tone(880, 0.12, 'triangle', 0.14); tone(1174, 0.16, 'triangle', 0.12, null, 0.09); noise(0.2, 0.09, 1400, 400); },
  hook()   { tone(520, 0.14, 'triangle', 0.13, 780); },
  reel()   { tone(1500 + Math.random() * 500, 0.03, 'square', 0.018); },
  splash() { noise(0.25, 0.1, 1100, 350); },
  snap()   { tone(1400, 0.2, 'sawtooth', 0.1, 200); noise(0.15, 0.08, 2000, 600); },
  escape() { tone(392, 0.25, 'triangle', 0.1, 262); },
  catchJingle(rarity) {
    const base = rarity === 'legendary' ? [659, 880, 1108, 1318]
      : rarity === 'epic' || rarity === 'rare' ? [587, 880, 1174]
      : [523, 659, 784];
    base.forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, null, i * 0.09));
  },
  coin()   { tone(1568, 0.09, 'square', 0.05); tone(2093, 0.14, 'square', 0.045, null, 0.07); },
  buy()    { tone(784, 0.12, 'triangle', 0.1); tone(1046, 0.18, 'triangle', 0.1, null, 0.08); },
  deny()   { tone(220, 0.16, 'triangle', 0.09, 185); },
  dayEnd() { [392, 523, 659].forEach((f, i) => tone(f, 0.3, 'sine', 0.09, null, i * 0.14)); },
};
