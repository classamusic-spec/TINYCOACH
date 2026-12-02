/**
 * Watch mode's soft ambient bed (flavor pass, watch track): a low hush of wind and a faint trickle of water from the
 * pond, under the garden's own music. Procedural (no files), on the ambient bus, so the master and ambient volumes,
 * mute and ducking all apply. It plays only when sound is on and the person's "Ambient garden" is on
 * (`sound.ambientBed()`), at half the level with low stimulation (Calm mode), and fades in and out over BED_FADE_S.
 * Nothing in it is sudden or loud: no clicks, no notes, just filtered noise moving slowly.
 */
import { sound } from '@/sound/soundEngine';

/** Seconds to fade in, and out. */
export const BED_FADE_S = 2;
/** The bed's level on the ambient bus (the garden's own wind sits at 0.02). */
export const BED_LEVEL = 1;

/** The bed's level: half with low stimulation. */
export function bedLevel(lowStim: boolean): number {
  return BED_LEVEL * (lowStim ? 0.5 : 1);
}

interface Playing {
  ctx: AudioContext;
  out: GainNode;
  sources: AudioScheduledSourceNode[];
}

export class WatchBed {
  private playing: Playing | null = null;

  get on(): boolean {
    return this.playing !== null;
  }

  /** Start the bed (a no-op without sound, or with "Ambient garden" off). Returns whether it plays. */
  start(lowStim: boolean): boolean {
    if (this.playing) return true;
    const deps = sound.ambientBed();
    if (!deps) return false;
    const { ctx, bus, noise } = deps;
    try {
      const now = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, now);
      out.gain.linearRampToValueAtTime(bedLevel(lowStim), now + BED_FADE_S);
      out.connect(bus);
      // the hush: low wind, breathing slowly
      const hush = ctx.createBufferSource();
      hush.buffer = noise;
      hush.loop = true;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 420;
      low.Q.value = 0.3;
      const hushGain = ctx.createGain();
      hushGain.gain.value = 0.014;
      hush.connect(low).connect(hushGain).connect(out);
      // the trickle: a narrow band of the same noise, its pitch and level wandering slowly like water
      const trickle = ctx.createBufferSource();
      trickle.buffer = noise;
      trickle.loop = true;
      trickle.playbackRate.value = 0.83;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1500;
      band.Q.value = 2.4;
      const trickleGain = ctx.createGain();
      trickleGain.gain.value = 0.007;
      trickle.connect(band).connect(trickleGain).connect(out);
      const lfo = (hz: number, depth: number, param: AudioParam) => {
        const o = ctx.createOscillator();
        o.frequency.value = hz;
        const g = ctx.createGain();
        g.gain.value = depth;
        o.connect(g).connect(param);
        return o;
      };
      const sources: AudioScheduledSourceNode[] = [hush, trickle, lfo(0.23, 0.003, trickleGain.gain), lfo(0.61, 0.002, trickleGain.gain), lfo(0.37, 260, band.frequency), lfo(0.07, 0.004, hushGain.gain)];
      for (const s of sources) s.start(now);
      this.playing = { ctx, out, sources };
      return true;
    } catch {
      return false;
    }
  }

  /** Fade out over BED_FADE_S, then stop and let go of everything. */
  stop(): void {
    const p = this.playing;
    if (!p) return;
    this.playing = null;
    try {
      const now = p.ctx.currentTime;
      p.out.gain.cancelScheduledValues(now);
      p.out.gain.setValueAtTime(Math.max(0.0001, p.out.gain.value), now);
      p.out.gain.linearRampToValueAtTime(0.0001, now + BED_FADE_S);
    } catch {
      /* the context is gone: nothing to fade */
    }
    // (each fade-out cleans up after itself, even if the bed starts again meanwhile)
    window.setTimeout(() => {
      for (const s of p.sources) {
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      }
      p.out.disconnect();
    }, BED_FADE_S * 1000 + 200);
  }
}
