import { describe, expect, it } from 'vitest';
import {
  POSTCARDS,
  POSTCARD_SETS,
  availableSets,
  deckOrder,
  nextPostcardId,
  postcardById,
  postcardNote,
  setProgress,
  type PostcardSetId,
} from '@/game/rules/postcards';
import { STAGES } from '@/game/rules/evolution';

/** The original cards — people already have these in their albums. */
const LEGACY_IDS = [
  'pc-pebble',
  'pc-feather',
  'pc-acorn',
  'pc-cloud',
  'pc-snail',
  'pc-clover',
  'pc-rainbow',
  'pc-shell',
  'pc-mushroom',
  'pc-firefly',
  'pc-leaf',
  'pc-bee',
  'pc-dew',
  'pc-star',
  'pc-ladybug',
  'pc-moon',
];

const setOf = (id: string) => postcardById(id)!.set;
const reachableIds = (stage: number) => availableSets(stage).flatMap((s) => s.cardIds);

/** Fill a Sunbeam `days` times in a row of draws, like the progress store does. */
function draw(days: number, seed: string, stage: number, start: string[] = []): string[] {
  const got = [...start];
  for (let d = 0; d < days; d += 1) got.push(nextPostcardId(got, seed, stage));
  return got;
}

describe('postcard collection', () => {
  // (arc batch: plus the seasons' four sets of nine, whose words load in their own chunk — tests/unit/arc-postcards.test.ts)
  it('has 48–60 cards in six form and place sets of 8–10, every id unique', () => {
    expect(POSTCARDS.length).toBeGreaterThanOrEqual(48);
    expect(POSTCARDS.length).toBeLessThanOrEqual(60);
    expect(new Set(POSTCARDS.map((p) => p.id)).size).toBe(POSTCARDS.length);
    const formSets = POSTCARD_SETS.filter((s) => !s.season);
    expect(formSets.map((s) => s.id)).toEqual(['meadow', 'pond', 'sky', 'honey', 'starlight', 'prism']);
    for (const s of formSets) {
      expect(s.cardIds.length).toBeGreaterThanOrEqual(8);
      expect(s.cardIds.length).toBeLessThanOrEqual(10);
      for (const id of s.cardIds) expect(setOf(id)).toBe(s.id);
    }
    expect(formSets.flatMap((s) => s.cardIds).sort()).toEqual(POSTCARDS.map((p) => p.id).sort());
    for (const p of POSTCARDS) {
      expect(p.title.length).toBeGreaterThan(0);
      expect(p.text.length).toBeGreaterThan(0);
      expect(p.emoji.length).toBeGreaterThan(0);
      expect(p.tint).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('keeps all 16 original ids, in the sets open from the first form', () => {
    for (const id of LEGACY_IDS) {
      const card = postcardById(id);
      expect(card, id).toBeDefined();
      expect(['meadow', 'pond', 'sky']).toContain(card!.set);
    }
  });

  it('opens Meadow, Pond and Sky with Sprout, then one set per realm form', () => {
    const min = Object.fromEntries(POSTCARD_SETS.filter((s) => !s.season).map((s) => [s.id, s.minStage])) as Record<PostcardSetId, number>;
    expect(min).toEqual({ meadow: 1, pond: 1, sky: 1, honey: 3, starlight: 4, prism: 5 });
    expect(STAGES[min.honey]!.name).toBe('Blossom');
    expect(STAGES[min.starlight]!.name).toBe('Starbloom');
    expect(STAGES[min.prism]!.name).toBe('Prism Guardian');
  });
});

describe('deck order', () => {
  it('is a seeded shuffle of every card: same seed, same order; other seeds differ', () => {
    const a = deckOrder('seed-a');
    expect([...a].sort()).toEqual(POSTCARDS.map((p) => p.id).sort());
    expect(deckOrder('seed-a')).toEqual(a);
    expect(deckOrder('seed-b')).not.toEqual(a);
  });

  it('lists only reachable cards for a stage, in the same relative order', () => {
    const all = deckOrder('seed-a');
    for (const stage of [1, 2, 3, 4, 5]) {
      const deck = deckOrder('seed-a', stage);
      expect([...deck].sort()).toEqual(reachableIds(stage).sort());
      expect(deck).toEqual(all.filter((id) => deck.includes(id)));
    }
  });

  it('deals the sets in turns, so neighbouring cards come from different places', () => {
    for (const seed of ['x', 'y', 'z']) {
      const deck = deckOrder(seed, 1).slice(0, 24); // eight full rounds of the three starter sets
      for (let i = 1; i < deck.length; i += 1) expect(setOf(deck[i]!)).not.toBe(setOf(deck[i - 1]!));
    }
  });
});

describe('nextPostcardId', () => {
  it('is deterministic for the same album, seed and stage', () => {
    const album = ['pc-acorn', 'pc-moon', 'pc-star'];
    expect(nextPostcardId(album, 'seed-1', 3)).toBe(nextPostcardId([...album], 'seed-1', 3));
    expect(draw(30, 'seed-1', 5)).toEqual(draw(30, 'seed-1', 5));
  });

  it('never repeats until every card is collected, then starts a gentle second round in deck order', () => {
    for (const seed of ['s1', 's2', 'a-much-longer-seed']) {
      const total = POSTCARDS.length;
      const firstRound = draw(total, seed, 5);
      expect(new Set(firstRound).size).toBe(total);
      expect(firstRound).toEqual(deckOrder(seed, 5));
      const twoRounds = draw(total, seed, 5, firstRound);
      expect(twoRounds.slice(total)).toEqual(firstRound);
    }
  });

  it('respects stage gating: later sets wait for their form', () => {
    for (const stage of [0, 1, 2]) {
      const got = draw(40, 'gate', stage);
      for (const id of got) expect(['meadow', 'pond', 'sky']).toContain(setOf(id));
      const reachable = reachableIds(1).length;
      expect(new Set(got.slice(0, reachable)).size).toBe(reachable);
    }
    const blossom = draw(37, 'gate', 3);
    expect(new Set(blossom).size).toBe(37);
    expect(blossom.some((id) => setOf(id) === 'honey')).toBe(true);
    expect(blossom.some((id) => setOf(id) === 'starlight' || setOf(id) === 'prism')).toBe(false);
    const starbloom = draw(46, 'gate', 4);
    expect(new Set(starbloom).size).toBe(46);
    expect(starbloom.some((id) => setOf(id) === 'prism')).toBe(false);
  });

  it('brings a newly opened set before any repeat, even mid second round', () => {
    // Sprout finishes the starter sets and starts round two…
    const starter = reachableIds(1).length;
    let album = draw(starter + 3, 'grow', 1);
    expect(new Set(album).size).toBe(starter);
    // …then grows into Blossom: every honey card arrives before anything repeats again.
    album = draw(9, 'grow', 3, album);
    expect(album.slice(-9).every((id) => setOf(id) === 'honey')).toBe(true);
    expect(new Set(album).size).toBe(starter + 9);
  });

  it('keeps going without repeats when a set opens partway through', () => {
    let album = draw(10, 'mid', 1);
    album = draw(reachableIds(4).length - 10, 'mid', 4, album);
    expect(new Set(album).size).toBe(album.length);
    expect(album.length).toBe(reachableIds(4).length);
  });

  it('handles older albums that already hold repeats', () => {
    // The original rotation handed out cards in a fixed cycle, so some albums contain doubles.
    const old = [...LEGACY_IDS, ...LEGACY_IDS.slice(0, 5)];
    const next = nextPostcardId(old, 'legacy', 2);
    expect(old).not.toContain(next);
    const rest = draw(reachableIds(2).length - LEGACY_IDS.length, 'legacy', 2, old);
    expect(new Set(rest).size).toBe(reachableIds(2).length);
  });
});

describe('setProgress', () => {
  it('counts unique cards per set and ignores unknown ids', () => {
    const p = setProgress(['pc-pebble', 'pc-pebble', 'pc-shell', 'pc-acorn', 'pc-honey-jar', 'not-a-card']);
    const by = Object.fromEntries(p.map((s) => [s.id, s]));
    expect(p.map((s) => s.id)).toEqual(POSTCARD_SETS.map((s) => s.id));
    expect(by.pond!.owned).toBe(2);
    expect(by.meadow!.owned).toBe(1);
    expect(by.honey!.owned).toBe(1);
    expect(by.sky!.owned).toBe(0);
    for (const s of POSTCARD_SETS) expect(by[s.id]!.total).toBe(s.cardIds.length);
    expect(by.pond!.label).toBe('Pond friends');
    expect(by.pond!.complete).toBe(false);
  });

  it('marks a set complete once every card in it has arrived', () => {
    const pond = POSTCARD_SETS.find((s) => s.id === 'pond')!;
    const p = setProgress([...pond.cardIds]).find((s) => s.id === 'pond')!;
    expect(p).toMatchObject({ owned: pond.cardIds.length, total: pond.cardIds.length, complete: true });
    expect(setProgress([]).every((s) => s.owned === 0 && !s.complete)).toBe(true);
  });
});

describe('postcardNote', () => {
  it('says what the day held, kindly', () => {
    expect(postcardNote(3, 'meadow')).toBe('3 tiny steps today. The meadow noticed.');
    expect(postcardNote(1, 'pond')).toBe('1 tiny step today. The pond noticed.');
    expect(postcardNote(0, 'sky')).toBe('A full Sunbeam today. The clouds noticed.');
    expect(postcardNote(7, 'starlight')).toBe('7 tiny steps today. The stars noticed.');
  });
});
