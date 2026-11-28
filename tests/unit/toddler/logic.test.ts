import { describe, expect, it } from 'vitest';
import { seededRandom } from '@/utils/id';
import {
  canPlace,
  checkEcho,
  closeMismatch,
  COLORS,
  flipCard,
  growAfterPour,
  GROWTH_STAGES,
  isColorMatch,
  isDeckSolved,
  makeAnimalRounds,
  makeColorRound,
  makeCountingRound,
  makeDeck,
  makeFeelingRound,
  makePattern,
  makeShapeRound,
  SHAPES,
} from '@/game/toddler/activities/logic';

describe('color match', () => {
  it('gives every basket at least one balloon and every balloon a basket', () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const r = makeColorRound(seededRandom(seed), 3, 4);
      expect(r.targets).toHaveLength(3);
      expect(new Set(r.targets).size).toBe(3);
      expect(r.items).toHaveLength(4);
      for (const t of r.targets) expect(r.items.some((i) => i.color === t)).toBe(true);
      for (const i of r.items) expect(r.targets).toContain(i.color);
    }
  });

  it('matches only identical colors, and every color has a non-color cue', () => {
    expect(isColorMatch({ id: 'a', color: 'red' }, 'red')).toBe(true);
    expect(isColorMatch({ id: 'a', color: 'red' }, 'blue')).toBe(false);
    expect(new Set(COLORS.map((c) => c.icon)).size).toBe(COLORS.length);
  });
});

describe('shape sorter', () => {
  it('offers each shape once with a matching hole', () => {
    const r = makeShapeRound(seededRandom(7));
    expect([...r.holes].sort()).toEqual([...SHAPES].sort());
    expect([...r.pieces].sort()).toEqual([...SHAPES].sort());
  });

  it('only accepts a piece in its own hole', () => {
    expect(canPlace('star', 'star')).toBe(true);
    expect(canPlace('star', 'circle')).toBe(false);
  });
});

describe('counting garden', () => {
  it('keeps counts within the parent-configured max and always offers the answer', () => {
    for (const max of [3, 5, 10]) {
      for (let seed = 1; seed < 60; seed += 1) {
        const r = makeCountingRound(seededRandom(seed * max), max);
        expect(r.count).toBeGreaterThanOrEqual(1);
        expect(r.count).toBeLessThanOrEqual(max);
        expect(r.options).toContain(r.count);
        expect(new Set(r.options).size).toBe(r.options.length);
        expect(r.options.every((o) => o >= 1 && o <= max)).toBe(true);
        expect(r.options.length).toBe(Math.min(3, max));
      }
    }
  });

  it('avoids repeating the previous count when possible', () => {
    for (let seed = 1; seed < 30; seed += 1) {
      const r = makeCountingRound(seededRandom(seed), 3, 2);
      expect(r.count).not.toBe(2);
    }
  });
});

describe('garden memory', () => {
  it('builds a deck of exact pairs for 2/3/4 pairs', () => {
    for (const pairs of [2, 3, 4]) {
      const deck = makeDeck(seededRandom(pairs), pairs);
      expect(deck.cards).toHaveLength(pairs * 2);
      const counts = new Map<string, number>();
      for (const c of deck.cards) counts.set(c.face, (counts.get(c.face) ?? 0) + 1);
      expect([...counts.values()].every((n) => n === 2)).toBe(true);
    }
  });

  it('matches pairs, gently closes mismatches, and ignores extra taps', () => {
    let state = makeDeck(seededRandom(3), 2);
    const faceOf = (i: number) => state.cards[i]!.face;
    const first = 0;
    const partner = state.cards.findIndex((c, i) => i !== first && c.face === faceOf(first));
    const other = state.cards.findIndex((c, i) => i !== first && c.face !== faceOf(first));

    let res = flipCard(state, first);
    expect(res.outcome).toBe('opened');
    res = flipCard(res.state, other);
    expect(res.outcome).toBe('mismatch');
    expect(flipCard(res.state, partner).outcome).toBe('ignored'); // two already open
    state = closeMismatch(res.state);
    expect(state.open).toEqual([]);

    res = flipCard(state, first);
    res = flipCard(res.state, partner);
    expect(res.outcome).toBe('match');
    expect(flipCard(res.state, first).outcome).toBe('ignored'); // matched cards stay put
    state = res.state;
    const rest = state.cards.map((c, i) => (c.matched ? -1 : i)).filter((i) => i >= 0);
    res = flipCard(state, rest[0]!);
    res = flipCard(res.state, rest[1]!);
    expect(res.outcome).toBe('match');
    expect(isDeckSolved(res.state)).toBe(true);
  });
});

describe('little music maker rhythm', () => {
  it('creates patterns without immediate repeats', () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const p = makePattern(seededRandom(seed), 3);
      expect(p).toHaveLength(3);
      for (let i = 1; i < p.length; i += 1) expect(p[i]).not.toBe(p[i - 1]);
      expect(p.every((n) => n >= 0 && n < 5)).toBe(true);
    }
  });

  it('never fails — a wrong note just asks to listen again', () => {
    expect(checkEcho([1, 3], [1])).toBe('continue');
    expect(checkEcho([1, 3], [1, 3])).toBe('match');
    expect(checkEcho([1, 3], [2])).toBe('retry');
  });
});

describe('feelings and animals', () => {
  it('feeling rounds always include the target once', () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const r = makeFeelingRound(seededRandom(seed), 3, 'happy');
      expect(r.target).not.toBe('happy');
      expect(r.options.filter((o) => o === r.target)).toHaveLength(1);
      expect(new Set(r.options).size).toBe(3);
    }
  });

  it('animal rounds never repeat the same animal back-to-back', () => {
    const rounds = makeAnimalRounds(seededRandom(9), 12);
    for (let i = 1; i < rounds.length; i += 1) expect(rounds[i]).not.toBe(rounds[i - 1]);
  });

  it('watering grows the sprout to full bloom and no further', () => {
    let s = 0;
    for (let i = 0; i < 10; i += 1) s = growAfterPour(s);
    expect(s).toBe(GROWTH_STAGES);
  });
});
