import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AFTER_STEP,
  AFTER_STEP_BY_CATEGORY,
  ALL_DONE,
  ALL_LINES,
  BY_FORM,
  BY_PART,
  BY_WORLD,
  CARE_FALLBACK,
  CARE_LINES,
  IDLE,
  MEMORY,
  MEMORY_MILESTONES,
  RECENT_LINES_KEY,
  RECENT_LINES_MAX,
  TODAY_MANY,
  afterStepLine,
  careLine,
  formLines,
  idleLine,
  memoryLines,
  pickLine,
  recentLines,
  resetRecentLines,
  todayLines,
  worldLines,
} from '@/features/home/petLines';
import { POSTCARDS } from '@/game/rules/postcards';
import { CATALOG } from '@/features/garden/catalog';
import { CATEGORY_META } from '@/features/habits/catalog';
import { CARE } from '@/game/rules/care';
import { STAGES } from '@/game/rules/evolution';
import { REALM_IDS } from '@/game/world/realms';
import type { DayPart } from '@/utils/time';

const PARTS: DayPart[] = ['dawn', 'morning', 'afternoon', 'evening', 'night'];

/** Seeded stand-in for Math.random so failures reproduce. */
function rng(seed = 1): () => number {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

/** No two picks inside any window of `size` consecutive picks are the same. */
function expectNoRepeatWithin(picks: string[], size: number) {
  for (let i = 0; i < picks.length; i += 1) {
    const window = picks.slice(Math.max(0, i - size + 1), i + 1);
    expect(new Set(window).size, `pick ${i}: ${picks[i]}`).toBe(window.length);
  }
}

beforeEach(() => {
  sessionStorage.clear();
  resetRecentLines();
});

describe('line picker', () => {
  const pool = Array.from({ length: 24 }, (_, i) => `line ${i}`);

  it('never repeats any of the last 20 lines when the pool allows it', () => {
    const rand = rng(7);
    const picks = Array.from({ length: 200 }, () => pickLine(pool, rand));
    expectNoRepeatWithin(picks, RECENT_LINES_MAX + 1);
  });

  it('cycles least-recently-said first when the pool is small', () => {
    const small = ['a', 'b', 'c'];
    const picks = Array.from({ length: 12 }, () => pickLine(small, rng(3)));
    expectNoRepeatWithin(picks, small.length);
    // a pool of exactly 20 still never repeats within 20 picks
    resetRecentLines();
    const twenty = pool.slice(0, 20);
    expectNoRepeatWithin(Array.from({ length: 100 }, () => pickLine(twenty, Math.random)), 20);
  });

  it('shares one ring across pools and keeps it in sessionStorage', () => {
    pickLine(['only this']);
    expect(pickLine(['only this', 'or that'])).toBe('or that');
    for (const l of pool) pickLine([l]);
    const saved = JSON.parse(sessionStorage.getItem(RECENT_LINES_KEY) ?? '[]') as string[];
    expect(saved).toHaveLength(RECENT_LINES_MAX);
    expect(saved).toEqual(recentLines());
    expect(saved.at(-1)).toBe(pool.at(-1));
  });

  it('picks up where the session left off after a reload', async () => {
    sessionStorage.setItem(RECENT_LINES_KEY, JSON.stringify(pool.slice(0, 20)));
    vi.resetModules();
    const reloaded = await import('@/features/home/petLines');
    expect(reloaded.recentLines()).toEqual(pool.slice(0, 20));
    expect(pool.slice(20)).toContain(reloaded.pickLine(pool));
  });

  it('copes with an empty pool and garbled storage', async () => {
    expect(pickLine([])).toBe('');
    sessionStorage.setItem(RECENT_LINES_KEY, '{not json');
    vi.resetModules();
    const reloaded = await import('@/features/home/petLines');
    expect(reloaded.recentLines()).toEqual([]);
    expect(pool).toContain(reloaded.pickLine(pool));
  });
});

describe('the companion notices', () => {
  it('has about 150+ lines across every kind of moment', () => {
    expect(ALL_LINES.length).toBeGreaterThanOrEqual(150);
    expect(new Set(ALL_LINES).size).toBe(ALL_LINES.length);
    expect(IDLE.length).toBeGreaterThanOrEqual(10);
    for (const part of PARTS) expect(BY_PART[part].length).toBeGreaterThanOrEqual(5);
    expect(AFTER_STEP.length).toBeGreaterThanOrEqual(8);
    expect(ALL_DONE.length).toBeGreaterThanOrEqual(2);
  });

  it('has a voice for every hatched form', () => {
    for (const s of STAGES.filter((st) => st.index >= 1)) {
      expect(BY_FORM[s.id]?.length, s.id).toBeGreaterThanOrEqual(5);
      expect(formLines(s.index)).toBe(BY_FORM[s.id]);
    }
    expect(formLines(0)).toBe(BY_FORM.sprout); // the pod borrows the Sprout's voice
  });

  it('knows every place it can live', () => {
    const envIds = new Set([...CATALOG.filter((i) => i.kind === 'environment').map((i) => i.id), ...REALM_IDS]);
    for (const id of envIds) expect(BY_WORLD[id]?.length, id).toBeGreaterThanOrEqual(4);
    expect(worldLines('env-somewhere-new')).toEqual([]);
  });

  it('cheers each kind of step and each kind of care', () => {
    for (const cat of Object.keys(CATEGORY_META) as (keyof typeof CATEGORY_META)[]) {
      expect(AFTER_STEP_BY_CATEGORY[cat].length, cat).toBeGreaterThanOrEqual(4);
      const line = afterStepLine(cat);
      expect([...AFTER_STEP_BY_CATEGORY[cat], ...AFTER_STEP]).toContain(line);
    }
    expect(AFTER_STEP).toContain(afterStepLine(undefined));
    for (const action of Object.keys(CARE) as (keyof typeof CARE)[]) {
      expect(CARE_LINES[action].length, action).toBeGreaterThanOrEqual(4);
      expect(CARE_LINES[action]).toContain(careLine(action));
    }
    expect(careLine('hug')).toBe(CARE_FALLBACK); // a kind of care with no pool of its own (voice: was 'Yay!')
  });

  it('remembers how long you have been friends', () => {
    expect(memoryLines(12)).toContain('Day 12 together.');
    expect(memoryLines(12).every((l) => l.includes('12'))).toBe(true);
    expect(memoryLines(7)).toEqual([MEMORY_MILESTONES[7]]);
    expect(memoryLines(1)).toEqual(['This is our first day. I hatched today.']);
    expect(memoryLines(null)).toEqual([]);
    expect(memoryLines(0)).toEqual([]);
    expect(memoryLines(Number.NaN)).toEqual([]);
  });

  it('only mentions today’s steps once there are some', () => {
    expect(todayLines(0)).toEqual([]);
    expect(todayLines(undefined)).toEqual([]);
    expect(todayLines(1).every((l) => !/\{n\}/.test(l))).toBe(true);
    expect(todayLines(4)).toContain('4 tiny steps today. I noticed each one.');
  });

  it('greets with a fresh milestone first, then mixes in form, place and time of day', () => {
    const rand = rng(11);
    const ctx = { part: 'morning' as DayPart, stage: 3, world: 'env-blossom', daysTogether: 30, stepsToday: 2 };
    expect(idleLine({ ...ctx, greeting: true }, rand)).toBe(MEMORY_MILESTONES[30]);
    // said a moment ago, so it doesn't jump the queue again
    expect(idleLine({ ...ctx, greeting: true }, rand)).not.toBe(MEMORY_MILESTONES[30]);
    const allowed = new Set([
      ...BY_PART.morning,
      ...IDLE,
      ...(BY_FORM.blossom ?? []),
      ...BY_WORLD['env-blossom']!,
      MEMORY_MILESTONES[30]!,
      ...todayLines(2),
    ]);
    const picks = Array.from({ length: 120 }, () => idleLine(ctx, rand));
    for (const p of picks) expect(allowed.has(p), p).toBe(true);
    expectNoRepeatWithin(picks, RECENT_LINES_MAX + 1);
    expect(picks.some((p) => BY_FORM.blossom!.includes(p))).toBe(true);
    expect(picks.some((p) => BY_WORLD['env-blossom']!.includes(p))).toBe(true);
  });

  it('keeps sunny lines out of the always-night moonlight garden', () => {
    const rand = rng(5);
    const picks = Array.from({ length: 60 }, () => idleLine({ part: 'morning', stage: 1, world: 'env-moonlight' }, rand));
    for (const p of picks) expect(BY_PART.morning).not.toContain(p);
  });

  it('after-step and care lines go all the way round their pool before one comes back', () => {
    const rand = rng(2);
    const pool = AFTER_STEP_BY_CATEGORY.movement.length + AFTER_STEP.length;
    const steps = Array.from({ length: 80 }, () => afterStepLine('movement', rand));
    expectNoRepeatWithin(steps, pool);
    resetRecentLines();
    const waters = Array.from({ length: 30 }, () => careLine('water', rand));
    expectNoRepeatWithin(waters, CARE_LINES.water.length);
  });
});

describe('copy check', () => {
  // No guilt, no loss, no streak pressure — ever.
  const BANNED = ['miss', 'fail', 'streak', 'lost', 'sad', 'lonely', 'i missed you', 'in a row', 'where were you', 'come back'];
  const filled = (t: string) => t.replaceAll('{n}', '12');
  const everything = [
    ...ALL_LINES.map(filled),
    ...MEMORY.map(filled),
    ...TODAY_MANY.map(filled),
    ...POSTCARDS.flatMap((p) => [p.title, p.text]),
  ];

  it.each(BANNED)('no line or postcard contains “%s”', (word) => {
    const hits = everything.filter((l) => l.toLowerCase().includes(word));
    expect(hits).toEqual([]);
  });

  it('keeps every line short enough for a two-line thought bubble on a phone', () => {
    const spoken = ALL_LINES.map((l) => l.replaceAll('{n}', '365'));
    const long = spoken.filter((l) => l.length > 56);
    expect(long).toEqual([]);
  });

  it('every template is filled before it is spoken', () => {
    expect(memoryLines(40).every((l) => !l.includes('{'))).toBe(true);
    expect(todayLines(3).every((l) => !l.includes('{'))).toBe(true);
  });
});
