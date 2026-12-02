/**
 * Watch mode's soft bed (flavor pass, watch track), with a fake Web Audio graph: it plays only when the engine offers
 * the ambient bus (sound on, "Ambient garden" on), fades in over 2 s at half the level with low stimulation, and fades
 * out over 2 s before letting go of every node.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sound } from '@/sound/soundEngine';
import { BED_FADE_S, bedLevel, WatchBed } from '@/features/watch/watchSound';

const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
const node = () => {
  const n = { connect: vi.fn((to: unknown) => to), disconnect: vi.fn() };
  return n;
};

function fakeAudio() {
  const gains: ReturnType<typeof gain>[] = [];
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  function gain() {
    return { ...node(), gain: param() };
  }
  const ctx = {
    currentTime: 10,
    createGain: () => {
      const g = gain();
      gains.push(g);
      return g;
    },
    createBufferSource: () => {
      const s = { ...node(), buffer: null, loop: false, playbackRate: param(), start: vi.fn(), stop: vi.fn() };
      sources.push(s);
      return s;
    },
    createBiquadFilter: () => ({ ...node(), type: '', frequency: param(), Q: param() }),
    createOscillator: () => {
      const s = { ...node(), frequency: param(), start: vi.fn(), stop: vi.fn() };
      sources.push(s);
      return s;
    },
  };
  const bus = node();
  return { ctx, bus, gains, sources };
}

describe('the soft bed', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('stays silent without sound (muted, "Ambient garden" off, or audio not started yet)', () => {
    vi.spyOn(sound, 'ambientBed').mockReturnValue(null);
    const bed = new WatchBed();
    expect(bed.start(false)).toBe(false);
    expect(bed.on).toBe(false);
    bed.stop(); // a no-op
  });

  it('fades in on the ambient bus over 2 s, half as loud with low stimulation', () => {
    expect(bedLevel(true)).toBe(bedLevel(false) / 2);
    for (const lowStim of [false, true]) {
      const a = fakeAudio();
      vi.spyOn(sound, 'ambientBed').mockReturnValue({ ctx: a.ctx, bus: a.bus, reverb: node(), noise: {} } as never);
      const bed = new WatchBed();
      expect(bed.start(lowStim)).toBe(true);
      const out = a.gains[0]!;
      expect(out.connect).toHaveBeenCalledWith(a.bus);
      expect(out.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, 10);
      expect(out.gain.linearRampToValueAtTime).toHaveBeenCalledWith(bedLevel(lowStim), 10 + BED_FADE_S);
      for (const s of a.sources) expect(s.start).toHaveBeenCalledWith(10);
      // starting again while it plays changes nothing
      expect(bed.start(lowStim)).toBe(true);
      expect(a.gains.length).toBeGreaterThan(0);
      vi.restoreAllMocks();
    }
  });

  it('fades out over 2 s, then stops every source and lets go of the output', () => {
    vi.useFakeTimers();
    const a = fakeAudio();
    vi.spyOn(sound, 'ambientBed').mockReturnValue({ ctx: a.ctx, bus: a.bus, reverb: node(), noise: {} } as never);
    const bed = new WatchBed();
    bed.start(false);
    const out = a.gains[0]!;
    bed.stop();
    expect(bed.on).toBe(false);
    expect(out.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0.0001, 10 + BED_FADE_S);
    for (const s of a.sources) expect(s.stop).not.toHaveBeenCalled();
    vi.advanceTimersByTime(BED_FADE_S * 1000 + 250);
    for (const s of a.sources) expect(s.stop).toHaveBeenCalled();
    expect(out.disconnect).toHaveBeenCalled();
  });
});
