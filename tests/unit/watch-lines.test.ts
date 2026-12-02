/**
 * Mallow's Watch mode lines (flavor pass, watch track) against docs/design/VOICE.md and its Watch mode row: Mallow
 * talks to itself about what it sees (no "you", no questions); at most 56 characters (the chip's two lines) and most
 * under 45; typographic quotes, a closing stop, never the companion's name; no exclamation marks (so they suit Calm
 * mode too); none of the words Mallow never says, nor another product's. After the merge the voice track's lint
 * (tests/unit/voice) checks the same pools too. They fit what it's doing, and stay quiet while it walks or sleeps.
 */
import { describe, expect, it } from 'vitest';
import { WATCH_LINES, watchLine, watchPool } from '@/features/home/lines/watch';
import { mulberry32 } from '@/game/pet/wander';

const ALL = Object.values(WATCH_LINES).flat() as string[];

/** VOICE.md rules 4 and 5, diagnosis words, and copy that belongs to other products. */
const NEVER = [
  /self-care/i,
  /you deserve/i,
  /be gentle/i,
  /proud of you/i,
  /journey/i,
  /you['’]ve got this/i,
  /crush/i,
  /amazing/i,
  /miss(ed)? you/i,
  /\bmissed\b/i,
  /streak/i,
  /don['’]t forget/i,
  /\bonly \d/i,
  /\bleft\b/i,
  /hurry up/i,
  /should/i,
  /\bmust\b/i,
  /worried/i,
  /waiting for you/i,
  /adhd|autis|anxiety|depress|therapy/i,
  /planet/i,
  /rest mode/i,
  /cozy|cosy/i,
  /no pressure/i,
  /adventure/i,
];

describe('Watch lines in Mallow’s voice', () => {
  it('are short: at most 56 characters (the chip’s two lines), most of them 45 or fewer; one or two sentences', () => {
    for (const l of ALL) {
      expect(l.length, l).toBeLessThanOrEqual(56);
      expect(l.split(/[.?]\s/).length, l).toBeLessThanOrEqual(2);
      expect(l.trim(), l).toBe(l);
      expect(l, l).not.toMatch(/\s{2,}/);
    }
    expect(ALL.filter((l) => l.length <= 45).length / ALL.length).toBeGreaterThanOrEqual(0.75);
  });

  it('talk to itself: no “you”, no questions, never the companion’s name; typographic quotes and a closing stop', () => {
    for (const l of ALL) {
      expect(l, l).not.toMatch(/\byou(r|rs)?\b/i);
      expect(l, l).not.toContain('?');
      expect(l, l).not.toMatch(/\bMallow\b/);
      expect(l, l).not.toMatch(/['"]/);
      expect(l, l).toMatch(/[.!?…”:]$/);
    }
  });

  it('never exclaim (they suit Calm mode as they are)', () => {
    for (const l of ALL) expect(l, l).not.toContain('!');
  });

  it('never use the words Mallow never says, or another product’s', () => {
    for (const l of ALL) for (const re of NEVER) expect(re.test(l), `${l} ~ ${re}`).toBe(false);
  });

  it('keep the small world consistent: “the snail”, clouds named for what they look like, the pond, pebbles, plants', () => {
    for (const l of WATCH_LINES.snail) expect(l).toMatch(/^The snail/);
    expect(WATCH_LINES.sky.filter((l) => l.startsWith('That cloud is a')).length).toBeGreaterThanOrEqual(2);
    for (const l of [...WATCH_LINES.pond, ...WATCH_LINES.pondNight]) expect(l).toMatch(/pond|lily|water/i);
    expect(ALL.some((l) => /pebble/.test(l))).toBe(true);
    expect(ALL.some((l) => /plant/.test(l))).toBe(true);
    // every line once (the recent-line ring keys on the text)
    expect(new Set(ALL).size).toBe(ALL.length);
  });
});

describe('picking a line', () => {
  it('fits what Mallow is doing, by day and by night', () => {
    expect(watchPool({ doing: 'pond', night: false })).toEqual(WATCH_LINES.pond);
    expect(watchPool({ doing: 'pond', night: true }).slice(0, 2)).toEqual([...WATCH_LINES.pondNight]);
    expect(watchPool({ doing: 'snail', night: false })).toEqual(WATCH_LINES.snail);
    expect(watchPool({ doing: 'sky', night: false })).toEqual(WATCH_LINES.sky);
    expect(watchPool({ doing: 'sky', night: true })).toEqual(WATCH_LINES.skyNight);
    expect(watchPool({ doing: 'sit', night: false })).toEqual(WATCH_LINES.sit);
    expect(watchPool({ doing: null, night: false })).toEqual(WATCH_LINES.day);
    expect(watchPool({ doing: null, night: true })).toEqual(WATCH_LINES.night);
    // clouds by day, stars by night
    for (const l of WATCH_LINES.skyNight) expect(l).not.toMatch(/cloud/i);
    for (const l of WATCH_LINES.sky) expect(l).not.toMatch(/star/i);
  });

  it('says nothing while it walks or naps', () => {
    const rng = mulberry32(1);
    expect(watchLine({ doing: 'walk', night: false }, rng)).toBeNull();
    expect(watchLine({ doing: 'nap', night: true }, rng)).toBeNull();
  });

  it('never repeats a recent line while another is left', () => {
    const rng = mulberry32(2);
    const recent: string[] = [];
    for (let i = 0; i < 40; i += 1) {
      const l = watchLine({ doing: 'sky', night: false }, rng, recent)!;
      expect(recent.slice(-3)).not.toContain(l);
      recent.push(l);
      if (recent.length > 3) recent.shift();
    }
    // every line of the pool already said: it still finds one
    expect(watchLine({ doing: 'snail', night: false }, rng, [...WATCH_LINES.snail])).not.toBeNull();
  });
});
