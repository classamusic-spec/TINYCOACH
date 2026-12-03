/**
 * Procedural "cozy synth" recipes — the development fallback sound pack.
 * Every manifest key resolves to one of these until approved assets exist.
 *
 * Design rules (MASTER_SPEC §17): rounded attacks, no piercing frequencies
 * (everything lowpassed under ~9 kHz), no abrupt volume jumps, short tails.
 */

export interface SynthVoice {
  ctx: AudioContext;
  /** Dry output for this voice (feeds its category bus). */
  out: AudioNode;
  /** Reverb send for this voice. */
  wet: AudioNode;
  noise: AudioBuffer;
  rand: () => number;
  /** Pitch multiplier (variance or explicit note). */
  pitch: number;
  /** Optional musical note in semitones from C5 (toddler music maker). */
  note?: number;
}

export type SynthRecipe = (v: SynthVoice, t: number) => number;

const C5 = 523.25;
export const semis = (n: number) => C5 * Math.pow(2, n / 12);
// Pentatonic degrees in semitones from C5.
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

function adsr(g: AudioParam, t: number, attack: number, peak: number, decay: number) {
  g.cancelScheduledValues(t);
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function softLowpass(ctx: AudioContext, freq = 8000): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  f.Q.value = 0.5;
  return f;
}

/** FM bell — the house sound. */
export function bell(
  v: SynthVoice,
  t: number,
  freq: number,
  { dur = 1.1, gain = 0.18, ratio = 3.01, index = 1.8, wet = 0.35, type = 'sine' as OscillatorType } = {},
): number {
  const { ctx } = v;
  const f = freq * v.pitch;
  const car = ctx.createOscillator();
  car.type = type;
  car.frequency.value = f;
  const mod = ctx.createOscillator();
  mod.frequency.value = f * ratio;
  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(f * index, t);
  modGain.gain.exponentialRampToValueAtTime(Math.max(0.01, f * 0.02), t + dur * 0.5);
  mod.connect(modGain).connect(car.frequency);
  const amp = ctx.createGain();
  adsr(amp.gain, t, 0.006, gain, dur);
  const lp = softLowpass(ctx, 7500);
  car.connect(amp).connect(lp);
  lp.connect(v.out);
  const send = ctx.createGain();
  send.gain.value = wet;
  lp.connect(send).connect(v.wet);
  car.start(t);
  mod.start(t);
  car.stop(t + dur + 0.1);
  mod.stop(t + dur + 0.1);
  return dur;
}

/** Marimba-ish pluck: sine + soft 4th harmonic, quick decay. */
export function pluck(v: SynthVoice, t: number, freq: number, { dur = 0.35, gain = 0.2, wet = 0.15 } = {}): number {
  const { ctx } = v;
  const f = freq * v.pitch;
  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.value = f;
  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = f * 4.0;
  const g1 = ctx.createGain();
  const g2 = ctx.createGain();
  adsr(g1.gain, t, 0.003, gain, dur);
  adsr(g2.gain, t, 0.002, gain * 0.25, dur * 0.25);
  o1.connect(g1).connect(v.out);
  o2.connect(g2).connect(v.out);
  const send = ctx.createGain();
  send.gain.value = wet;
  g1.connect(send).connect(v.wet);
  o1.start(t);
  o2.start(t);
  o1.stop(t + dur + 0.05);
  o2.stop(t + dur + 0.05);
  return dur;
}

/** Pitch-glide blip. */
export function blip(
  v: SynthVoice,
  t: number,
  f0: number,
  f1: number,
  { dur = 0.12, gain = 0.16, type = 'sine' as OscillatorType, wet = 0.1 } = {},
): number {
  const { ctx } = v;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0 * v.pitch, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * v.pitch), t + dur);
  const g = ctx.createGain();
  adsr(g.gain, t, 0.004, gain, dur);
  const lp = softLowpass(ctx, 6000);
  o.connect(g).connect(lp).connect(v.out);
  const send = ctx.createGain();
  send.gain.value = wet;
  lp.connect(send).connect(v.wet);
  o.start(t);
  o.stop(t + dur + 0.05);
  return dur;
}

/** Filtered noise burst (splash, pop, rustle, whoosh). */
export function noise(
  v: SynthVoice,
  t: number,
  {
    dur = 0.2,
    gain = 0.12,
    type = 'bandpass' as BiquadFilterType,
    freq = 1500,
    freqEnd,
    q = 0.8,
    attack = 0.005,
    wet = 0.15,
  }: {
    dur?: number;
    gain?: number;
    type?: BiquadFilterType;
    freq?: number;
    freqEnd?: number;
    q?: number;
    attack?: number;
    wet?: number;
  } = {},
): number {
  const { ctx } = v;
  const src = ctx.createBufferSource();
  src.buffer = v.noise;
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.setValueAtTime(freq, t);
  if (freqEnd) filt.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  filt.Q.value = q;
  const g = ctx.createGain();
  adsr(g.gain, t, attack, gain, dur);
  src.connect(filt).connect(g).connect(v.out);
  const send = ctx.createGain();
  send.gain.value = wet;
  g.connect(send).connect(v.wet);
  const offset = v.rand() * 1.5;
  src.start(t, offset);
  src.stop(t + attack + dur + 0.05);
  return dur;
}

/** Warm pad chord (detuned triangles through a lowpass). */
export function pad(
  v: SynthVoice,
  t: number,
  freqs: number[],
  { dur = 1.6, gain = 0.07, attack = 0.35, cutoff = 1800, wet = 0.6 } = {},
): number {
  const { ctx } = v;
  const lp = softLowpass(ctx, cutoff);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + Math.max(attack, dur - 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lp.connect(g).connect(v.out);
  const send = ctx.createGain();
  send.gain.value = wet;
  g.connect(send).connect(v.wet);
  for (const f of freqs) {
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f * v.pitch;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }
  return dur;
}

function arpeggio(v: SynthVoice, t: number, degrees: number[], step: number, opts: Parameters<typeof bell>[3] = {}) {
  degrees.forEach((d, i) => bell(v, t + i * step, semis(d), opts));
  return degrees.length * step + (opts?.dur ?? 1.1);
}

function sparkles(v: SynthVoice, t: number, count: number, spread: number, gain = 0.05) {
  for (let i = 0; i < count; i += 1) {
    const d = PENTA[5 + Math.floor(v.rand() * 6)] ?? 24;
    bell(v, t + v.rand() * spread, semis(d + 12), { dur: 0.5, gain, index: 1.2, wet: 0.5 });
  }
}

/** Singing bowl: two close sines beating slowly. */
function bowl(v: SynthVoice, t: number, freq: number, dur = 2.6, gain = 0.12) {
  const { ctx } = v;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(v.out);
  const send = ctx.createGain();
  send.gain.value = 0.5;
  g.connect(send).connect(v.wet);
  for (const [mult, amp] of [
    [1, 1],
    [1.006, 0.8],
    [2.76, 0.18],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * mult * v.pitch;
    const og = ctx.createGain();
    og.gain.value = amp;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + dur + 0.1);
  }
  return dur;
}

/** Formant-ish creature vocalization (giggle / meow). */
function vocal(
  v: SynthVoice,
  t: number,
  { f0 = 820, f1 = 640, dur = 0.45, pulses = 8, gain = 0.14, formant = 1400 } = {},
) {
  const { ctx } = v;
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(f0 * v.pitch, t);
  o.frequency.linearRampToValueAtTime(f1 * v.pitch, t + dur);
  const vib = ctx.createOscillator();
  vib.frequency.value = 13;
  const vibGain = ctx.createGain();
  vibGain.gain.value = 26;
  vib.connect(vibGain).connect(o.frequency);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = formant;
  bp.Q.value = 1.4;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  const step = dur / pulses;
  for (let i = 0; i < pulses; i += 1) {
    const s = t + i * step;
    const peak = gain * (1 - (i / pulses) * 0.5);
    amp.gain.setValueAtTime(0.0001, s);
    amp.gain.exponentialRampToValueAtTime(peak, s + step * 0.3);
    amp.gain.exponentialRampToValueAtTime(0.0001, s + step * 0.95);
  }
  const lp = softLowpass(v.ctx, 5000);
  o.connect(bp).connect(amp).connect(lp).connect(v.out);
  const send = ctx.createGain();
  send.gain.value = 0.2;
  lp.connect(send).connect(v.wet);
  o.start(t);
  vib.start(t);
  o.stop(t + dur + 0.05);
  vib.stop(t + dur + 0.05);
  return dur;
}

function droplets(v: SynthVoice, t: number, count: number, spread: number, gain = 0.09) {
  for (let i = 0; i < count; i += 1) {
    const s = t + v.rand() * spread;
    const f = 900 + v.rand() * 900;
    blip(v, s, f * 1.8, f * 0.6, { dur: 0.09, gain, wet: 0.25 });
  }
}

export const RECIPES: Record<string, SynthRecipe> = {
  tapSoft: (v, t) => {
    blip(v, t, 1400, 700, { dur: 0.05, gain: 0.12 });
    return pluck(v, t, semis(9), { dur: 0.14, gain: 0.08 });
  },
  tapConfirm: (v, t) => {
    pluck(v, t, semis(4), { dur: 0.22, gain: 0.14 });
    return 0.07 + pluck(v, t + 0.07, semis(9), { dur: 0.26, gain: 0.14 });
  },
  tapBack: (v, t) => {
    pluck(v, t, semis(9), { dur: 0.18, gain: 0.1 });
    return 0.06 + pluck(v, t + 0.06, semis(4), { dur: 0.2, gain: 0.1 });
  },
  toggleOn: (v, t) => blip(v, t, 600, 980, { dur: 0.1, gain: 0.12 }),
  toggleOff: (v, t) => blip(v, t, 980, 600, { dur: 0.1, gain: 0.1 }),
  errorGentle: (v, t) => {
    pluck(v, t, semis(-8), { dur: 0.25, gain: 0.12 });
    return 0.1 + pluck(v, t + 0.1, semis(-12), { dur: 0.3, gain: 0.1 });
  },
  successChime: (v, t) => {
    bell(v, t, semis(7), { dur: 0.7, gain: 0.12 });
    return 0.09 + bell(v, t + 0.09, semis(12), { dur: 0.8, gain: 0.12 });
  },
  habitComplete: (v, t) => {
    const d = arpeggio(v, t, [12, 16, 19, 24], 0.065, { dur: 0.75, gain: 0.11 });
    sparkles(v, t + 0.25, 4, 0.4, 0.035);
    return d;
  },
  habitUndo: (v, t) => {
    blip(v, t, 900, 500, { dur: 0.16, gain: 0.08 });
    return 0.2;
  },
  orbCollect: (v, t) => {
    blip(v, t, 1100, 2200, { dur: 0.09, gain: 0.07 });
    return bell(v, t + 0.04, semis(28), { dur: 0.35, gain: 0.05, index: 1 });
  },
  confettiPop: (v, t) => {
    noise(v, t, { dur: 0.07, gain: 0.16, freq: 1800, q: 0.9 });
    blip(v, t, 300, 900, { dur: 0.07, gain: 0.1 });
    sparkles(v, t + 0.05, 6, 0.45, 0.04);
    return 0.7;
  },
  starCollect: (v, t) => {
    bell(v, t, semis(16), { dur: 0.45, gain: 0.08, index: 1.1 });
    return bell(v, t + 0.08, semis(23), { dur: 0.5, gain: 0.07, index: 1.1 });
  },
  happyChime: (v, t) => {
    bell(v, t, semis(16), { dur: 0.55, gain: 0.1 });
    return 0.1 + bell(v, t + 0.1, semis(19), { dur: 0.6, gain: 0.1 });
  },
  giggle: (v, t) => vocal(v, t, { f0: 860 + v.rand() * 80, f1: 620, dur: 0.48, pulses: 7, gain: 0.12 }),
  water: (v, t) => {
    noise(v, t, { dur: 0.7, gain: 0.05, type: 'lowpass', freq: 1400, attack: 0.15, wet: 0.3 });
    droplets(v, t + 0.05, 7, 0.8);
    return 1.0;
  },
  sunlight: (v, t) => {
    pad(v, t, [semis(0), semis(4), semis(7), semis(11)], { dur: 1.3, gain: 0.05, cutoff: 2400 });
    sparkles(v, t + 0.2, 5, 0.9, 0.03);
    return 1.3;
  },
  rustle: (v, t) => {
    noise(v, t, { dur: 0.18, gain: 0.05, freq: 3200, q: 0.7 });
    return 0.06 + noise(v, t + 0.07, { dur: 0.22, gain: 0.04, freq: 2600, q: 0.7 });
  },
  sleep: (v, t) => {
    arpeggio(v, t, [7, 4, 0], 0.32, { dur: 1.0, gain: 0.07, index: 0.8 });
    return pad(v, t + 0.1, [semis(-12), semis(-5)], { dur: 1.4, gain: 0.04, cutoff: 900 });
  },
  wake: (v, t) => {
    blip(v, t, 1800, 2600, { dur: 0.08, gain: 0.05 });
    blip(v, t + 0.1, 2000, 2900, { dur: 0.08, gain: 0.05 });
    return 0.15 + arpeggio(v, t + 0.15, [0, 4, 7, 12], 0.09, { dur: 0.6, gain: 0.08 });
  },
  hatch: (v, t) => {
    noise(v, t, { dur: 0.06, gain: 0.14, freq: 2400, q: 2 });
    noise(v, t + 0.16, { dur: 0.06, gain: 0.16, freq: 2000, q: 2 });
    blip(v, t + 0.42, 260, 1200, { dur: 0.12, gain: 0.12 });
    arpeggio(v, t + 0.45, [0, 7, 12, 16, 19, 24], 0.06, { dur: 0.8, gain: 0.08 });
    sparkles(v, t + 0.6, 6, 0.6, 0.035);
    return 1.4;
  },
  evolutionCharge: (v, t) => {
    noise(v, t, { dur: 2.0, gain: 0.05, freq: 400, freqEnd: 5200, q: 3, attack: 1.2, wet: 0.5 });
    blip(v, t, 220, 880, { dur: 2.0, gain: 0.05, type: 'triangle', wet: 0.4 });
    return 2.1;
  },
  evolutionChime: (v, t) => {
    pad(v, t, [semis(-12), semis(-5), semis(0), semis(4)], { dur: 1.8, gain: 0.06, attack: 0.08, cutoff: 2600 });
    arpeggio(v, t, [0, 4, 7, 12, 16, 19, 24], 0.06, { dur: 1.1, gain: 0.1 });
    sparkles(v, t + 0.5, 8, 0.9, 0.035);
    return 1.8;
  },
  levelUp: (v, t) => arpeggio(v, t, [12, 19, 24], 0.08, { dur: 0.8, gain: 0.1 }),
  sunbeam: (v, t) => {
    pad(v, t, [semis(0), semis(4), semis(7), semis(12)], { dur: 1.5, gain: 0.06, attack: 0.25, cutoff: 3000 });
    arpeggio(v, t + 0.15, [7, 12, 16, 19], 0.1, { dur: 0.9, gain: 0.08 });
    return 1.5;
  },
  gardenUnlock: (v, t) => {
    noise(v, t, { dur: 0.05, gain: 0.1, freq: 1600 });
    return arpeggio(v, t + 0.03, [7, 11, 14, 19], 0.07, { dur: 0.8, gain: 0.1 });
  },
  achievement: (v, t) => {
    pad(v, t, [semis(0), semis(7)], { dur: 1.1, gain: 0.05, attack: 0.05 });
    return arpeggio(v, t, [0, 7, 12, 16, 19], 0.08, { dur: 0.8, gain: 0.1 });
  },
  singingBowl: (v, t) => bowl(v, t, semis(-12), 2.6, 0.12),
  focusComplete: (v, t) => {
    bowl(v, t, semis(-12), 2.2, 0.1);
    return arpeggio(v, t + 0.3, [0, 4, 7, 12], 0.12, { dur: 0.9, gain: 0.08 });
  },
  breakChime: (v, t) => bell(v, t, semis(4), { dur: 0.9, gain: 0.1, index: 1 }),
  windChime: (v, t) => {
    for (let i = 0; i < 4; i += 1) {
      const d = PENTA[4 + Math.floor(v.rand() * 6)] ?? 19;
      bell(v, t + v.rand() * 1.8, semis(d + 12), { dur: 1.2, gain: 0.03, index: 1, wet: 0.7 });
    }
    return 3;
  },
  sleepPad: (v, t) => pad(v, t, [semis(-15), semis(-8), semis(-3)], { dur: 3.2, gain: 0.05, attack: 0.9, cutoff: 900 }),
  // Care batch (feeding): all short and soft (lowStim plays them at a lower volume).
  snackToss: (v, t) => {
    noise(v, t, { dur: 0.32, gain: 0.035, type: 'bandpass', freq: 700, freqEnd: 2600, q: 0.7, attack: 0.1, wet: 0.25 });
    return pluck(v, t + 0.22, semis(12), { dur: 0.16, gain: 0.05 });
  },
  munch: (v, t) => {
    noise(v, t, { dur: 0.035, gain: 0.07, freq: 2300, q: 1.3, wet: 0.05 });
    noise(v, t + 0.07, { dur: 0.03, gain: 0.05, freq: 1900, q: 1.3, wet: 0.05 });
    return 0.1 + blip(v, t + 0.02, 330, 230, { dur: 0.08, gain: 0.04, type: 'triangle', wet: 0.05 });
  },
  gulp: (v, t) => {
    blip(v, t, 520, 250, { dur: 0.13, gain: 0.07, type: 'triangle', wet: 0.08 });
    return 0.12 + bell(v, t + 0.12, semis(16), { dur: 0.3, gain: 0.035, index: 0.6 });
  },
  // Moment batch: a plant grows (soft: a rising wooden bloop, a rustle, one quiet bell; lowStim halves it).
  plantGrow: (v, t) => {
    blip(v, t, 240, 480, { dur: 0.16, gain: 0.07, type: 'triangle', wet: 0.12 });
    noise(v, t + 0.04, { dur: 0.16, gain: 0.025, freq: 3000, q: 0.7 });
    return 0.12 + bell(v, t + 0.12, semis(19), { dur: 0.45, gain: 0.045, index: 0.7 });
  },
  moodSoft: (v, t) => {
    bell(v, t, semis(4), { dur: 0.8, gain: 0.08, index: 0.8 });
    return 0.18 + bell(v, t + 0.18, semis(0), { dur: 0.9, gain: 0.08, index: 0.8 });
  },
  notifSoft: (v, t) => {
    bell(v, t, semis(9), { dur: 0.6, gain: 0.08 });
    return 0.12 + bell(v, t + 0.12, semis(14), { dur: 0.6, gain: 0.07 });
  },
  toddlerTap: (v, t) => {
    blip(v, t, 380, 760, { dur: 0.09, gain: 0.13 });
    return pluck(v, t + 0.02, semis(7), { dur: 0.25, gain: 0.1 });
  },
  toddlerCelebrate: (v, t) => {
    noise(v, t, { dur: 0.06, gain: 0.08, freq: 1500 });
    arpeggio(v, t, [0, 4, 7, 12, 16], 0.09, { dur: 0.8, gain: 0.09 });
    sparkles(v, t + 0.4, 5, 0.6, 0.03);
    return 1.3;
  },
  shapeMatch: (v, t) => {
    blip(v, t, 180, 420, { dur: 0.18, gain: 0.12, type: 'sine' });
    return 0.1 + bell(v, t + 0.12, semis(12), { dur: 0.5, gain: 0.09 });
  },
  colorMatch: (v, t) => {
    bell(v, t, semis(4), { dur: 0.5, gain: 0.09 });
    return 0.1 + bell(v, t + 0.1, semis(11), { dur: 0.55, gain: 0.09 });
  },
  bubblePop: (v, t) => {
    blip(v, t, 420, 1500, { dur: 0.06, gain: 0.12 });
    noise(v, t + 0.02, { dur: 0.03, gain: 0.05, freq: 3000, q: 1.5 });
    return 0.12;
  },
  countSuccess: (v, t) => arpeggio(v, t, [0, 7, 12], 0.09, { dur: 0.6, gain: 0.09 }),
  memoryMatch: (v, t) => {
    bell(v, t, semis(7), { dur: 0.6, gain: 0.08 });
    return bell(v, t, semis(11), { dur: 0.6, gain: 0.06 });
  },
  cleanUp: (v, t) => {
    noise(v, t, { dur: 0.25, gain: 0.05, freq: 600, freqEnd: 2400, q: 1, attack: 0.1 });
    blip(v, t + 0.28, 300, 140, { dur: 0.12, gain: 0.12 });
    return 0.3 + bell(v, t + 0.34, semis(12), { dur: 0.4, gain: 0.06 });
  },
  bird: (v, t) => {
    for (let i = 0; i < 3; i += 1) {
      const s = t + i * 0.16 + v.rand() * 0.03;
      blip(v, s, 2600 + v.rand() * 400, 3600, { dur: 0.07, gain: 0.06 });
      blip(v, s + 0.07, 3400, 2400, { dur: 0.06, gain: 0.05 });
    }
    return 0.6;
  },
  cat: (v, t) => vocal(v, t, { f0: 560, f1: 780, dur: 0.55, pulses: 1, gain: 0.12, formant: 1100 }),
  dog: (v, t) => {
    blip(v, t, 320, 170, { dur: 0.16, gain: 0.16, type: 'triangle' });
    noise(v, t, { dur: 0.12, gain: 0.04, freq: 700 });
    blip(v, t + 0.24, 340, 180, { dur: 0.14, gain: 0.13, type: 'triangle' });
    return 0.45;
  },
  frog: (v, t) => {
    vocal(v, t, { f0: 210, f1: 170, dur: 0.18, pulses: 4, gain: 0.14, formant: 600 });
    return 0.22 + vocal(v, t + 0.22, { f0: 230, f1: 190, dur: 0.2, pulses: 4, gain: 0.14, formant: 650 });
  },
  musicNote: (v, t) => {
    const deg = PENTA[Math.max(0, Math.min(PENTA.length - 1, v.note ?? 0))] ?? 0;
    return bell(v, t, semis(deg), { dur: 0.9, gain: 0.12, index: 1.2 });
  },
};

export function makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Small algorithmic reverb impulse (soft garden room). */
export function makeImpulse(ctx: AudioContext, seconds = 2.4, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch += 1) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      const k = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, decay) * (i < rate * 0.01 ? k * 100 : 1);
    }
  }
  return buf;
}
