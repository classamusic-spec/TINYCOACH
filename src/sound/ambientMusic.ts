/**
 * Generative garden soundscape: a soft pentatonic music-box lullaby over a
 * wind bed, with birds by day and crickets by night. Entirely procedural
 * (no files, no network). Lives on the `ambient` bus so mute, volume, and
 * speech ducking apply automatically.
 */
import { bell, blip, noise, pad, semis, type SynthVoice } from './audioFallbacks';
import type { DayPart } from '@/utils/time';
import { seededRandom } from '@/utils/id';

interface AmbientDeps {
  ctx: AudioContext;
  bus: AudioNode;
  reverb: AudioNode;
  noise: AudioBuffer;
}

const DAY_CHORDS = [
  [0, 4, 7, 14], // Cadd9
  [-3, 0, 4, 9], // Am7-ish
  [-7, -3, 0, 4], // Fmaj7
  [-5, -1, 2, 7], // G6
];
const NIGHT_CHORDS = [
  [-12, -5, 0, 2],
  [-15, -8, -3, 0],
  [-10, -5, -1, 2],
  [-12, -8, -5, 0],
];
const DAY_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const NIGHT_SCALE = [-5, -3, 0, 2, 4, 7, 9, 12];

export class AmbientGarden {
  private deps: AmbientDeps | null = null;
  private timer: number | null = null;
  private nextNote = 0;
  private nextChord = 0;
  private chordIndex = 0;
  private nextCritter = 0;
  private part: DayPart = 'morning';
  private windSrc: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private out: GainNode | null = null;
  private wet: GainNode | null = null;
  private rand = seededRandom(1337);
  private running = false;

  start(deps: AmbientDeps): void {
    if (this.running) return;
    this.deps = deps;
    const { ctx } = deps;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2.5);
    this.out.connect(deps.bus);
    this.wet = ctx.createGain();
    this.wet.gain.value = 1;
    this.wet.connect(deps.reverb);

    // Wind bed: looped noise through a slowly breathing lowpass.
    const src = ctx.createBufferSource();
    src.buffer = deps.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.Q.value = 0.4;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(lp.frequency);
    this.windGain = ctx.createGain();
    this.windGain.gain.value = this.part === 'night' ? 0.012 : 0.02;
    src.connect(lp).connect(this.windGain).connect(this.out);
    src.start();
    lfo.start();
    this.windSrc = src;

    const now = ctx.currentTime;
    this.nextNote = now + 0.8;
    this.nextChord = now + 0.2;
    this.nextCritter = now + 3;
    this.running = true;
    this.timer = window.setInterval(() => this.schedule(), 250);
  }

  stop(): void {
    if (!this.running || !this.deps) return;
    const { ctx } = this.deps;
    const out = this.out;
    out?.gain.cancelScheduledValues(ctx.currentTime);
    out?.gain.setValueAtTime(Math.max(0.0001, out.gain.value), ctx.currentTime);
    out?.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    const src = this.windSrc;
    window.setTimeout(() => {
      try {
        src?.stop();
      } catch {
        /* already stopped */
      }
      out?.disconnect();
    }, 900);
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.running = false;
  }

  get isRunning(): boolean {
    return this.running;
  }

  setDayPart(part: DayPart): void {
    this.part = part;
    if (this.windGain && this.deps) {
      this.windGain.gain.setTargetAtTime(part === 'night' ? 0.012 : 0.02, this.deps.ctx.currentTime, 2);
    }
  }

  private voice(): SynthVoice | null {
    if (!this.deps || !this.out || !this.wet) return null;
    return {
      ctx: this.deps.ctx,
      out: this.out,
      wet: this.wet,
      noise: this.deps.noise,
      rand: this.rand,
      pitch: 1,
    };
  }

  private schedule(): void {
    const v = this.voice();
    if (!v) return;
    const horizon = v.ctx.currentTime + 1.2;
    const night = this.part === 'night';
    const chords = night ? NIGHT_CHORDS : DAY_CHORDS;
    const scale = night ? NIGHT_SCALE : DAY_SCALE;
    const beat = night ? 0.95 : 0.62;

    while (this.nextChord < horizon) {
      const chord = chords[this.chordIndex % chords.length]!;
      pad(
        v,
        this.nextChord,
        chord.map((d) => semis(d - 12)),
        { dur: 8.2, gain: night ? 0.018 : 0.022, attack: 2.2, cutoff: night ? 700 : 1100, wet: 0.8 },
      );
      this.chordIndex += 1;
      this.nextChord += 8;
    }

    while (this.nextNote < horizon) {
      if (this.rand() < (night ? 0.28 : 0.38)) {
        const deg = scale[Math.floor(this.rand() * scale.length)] ?? 0;
        bell(v, this.nextNote, semis(deg), {
          dur: night ? 2.2 : 1.6,
          gain: night ? 0.022 : 0.028,
          index: 0.9,
          ratio: 4.01,
          wet: 0.85,
        });
      }
      this.nextNote += beat * (this.rand() < 0.2 ? 2 : 1);
    }

    while (this.nextCritter < horizon) {
      if (night) {
        // Crickets: soft high pulses in little trains.
        for (let i = 0; i < 3; i += 1) {
          blip(v, this.nextCritter + i * 0.07, 4300, 4200, { dur: 0.035, gain: 0.006, wet: 0.3 });
        }
        this.nextCritter += 0.9 + this.rand() * 1.6;
      } else {
        const n = 2 + Math.floor(this.rand() * 3);
        const base = 2300 + this.rand() * 900;
        for (let i = 0; i < n; i += 1) {
          blip(v, this.nextCritter + i * 0.13, base, base * 1.35, { dur: 0.06, gain: 0.008, wet: 0.5 });
        }
        if (this.rand() < 0.15) noise(v, this.nextCritter, { dur: 1.4, gain: 0.006, freq: 900, attack: 0.6, wet: 0.4 });
        this.nextCritter += 5 + this.rand() * 9;
      }
    }
  }
}
