/**
 * Arc batch: the seasons' postcard sets. Four sets of nine; a season's set opens in its season from the 10th day
 * showed up, and its cards come first; a set that has had a card stays in the deck for good (an unfinished season
 * keeps arriving later; a season nobody saw opens again next year). Fixed per-person order, every card equal, no card
 * repeats before every reachable card has arrived. The words load in their own chunk.
 */
import { describe, expect, it } from 'vitest';
import {
  deckOrder,
  isSeasonalSet,
  nextPostcardId,
  openSeasonalSets,
  POSTCARD_COUNT,
  POSTCARD_SETS,
  POSTCARDS,
  postcardById,
  postcardKnown,
  postcardNote,
  registerPostcards,
  SEASON_SETS_FROM_DAY,
  SEASONAL_CARD_IDS,
  SEASONAL_SETS,
  seasonPile,
  seasonSet,
  setProgress,
} from '@/game/rules/postcards';
import { SEASONAL_POSTCARDS } from '@/game/rules/postcardsSeasonal';
import { framedSetsUnlocked } from '@/game/rules/decor';
import { completeCollections } from '@/game/rules/moments';
import { seasonalPostcardsReady } from '@/game/services/seasonalPostcards';
import type { Season } from '@/game/world/seasons';

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** Fill `n` Sunbeams in a row, like the progress store, with the season and days showed up it would pass. */
function draw(n: number, seed: string, stage: number, season: Season | null, start: string[] = [], days0 = 20): string[] {
  const got = [...start];
  for (let i = 0; i < n; i += 1) got.push(nextPostcardId(got, seed, stage, { season, days: days0 + i }));
  return got;
}

describe('the seasons’ postcard sets', () => {
  it('are four sets of nine, one per season, every id unique and new', () => {
    expect(SEASONAL_SETS.map((s) => [s.id, s.season, s.cardIds.length])).toEqual([
      ['spring', 'spring', 9],
      ['summer', 'summer', 9],
      ['autumn', 'autumn', 9],
      ['winter', 'winter', 9],
    ]);
    const ids = SEASONAL_SETS.flatMap((s) => s.cardIds);
    expect(new Set(ids).size).toBe(36);
    for (const id of ids) expect(POSTCARDS.some((p) => p.id === id)).toBe(false);
    expect(POSTCARD_COUNT).toBe(90);
    for (const s of SEASONS) expect(seasonSet(s)!.cardIds).toEqual(SEASONAL_CARD_IDS[s]);
    expect(isSeasonalSet('winter')).toBe(true);
    expect(isSeasonalSet('meadow')).toBe(false);
  });

  it('their words load in their own chunk and match the ids the deck knows', async () => {
    expect(SEASONAL_POSTCARDS.map((p) => p.id).sort()).toEqual(SEASONAL_SETS.flatMap((s) => s.cardIds).sort());
    for (const p of SEASONAL_POSTCARDS) {
      expect(seasonSet(p.set as Season)?.cardIds, p.id).toContain(p.id);
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.text.length).toBeLessThanOrEqual(80);
      expect(p.tint).toMatch(/^#[0-9A-F]{6}$/i);
    }
    expect(await seasonalPostcardsReady()).toBe(true);
    for (const id of SEASONAL_SETS.flatMap((s) => s.cardIds)) expect(postcardKnown(id), id).toBe(true);
    expect(postcardById('pc-winter-first-snow')!.title).toBe('First snow');
    // a card the deck doesn't list can't be registered
    registerPostcards([{ ...SEASONAL_POSTCARDS[0]!, id: 'pc-from-nowhere' }]);
    expect(postcardById('pc-from-nowhere')).toBeUndefined();
  });

  it('open in their season from the 10th day showed up, this season’s first', () => {
    expect(SEASON_SETS_FROM_DAY).toBe(10);
    expect(openSeasonalSets([], { season: 'winter', days: 9 })).toEqual([]);
    expect(openSeasonalSets([], { season: 'winter', days: 10 })).toEqual(['winter']);
    expect(openSeasonalSets([], { season: null, days: 50 })).toEqual([]);
    // a set that has had a card stays open in every later season
    const spring = SEASONAL_CARD_IDS.spring[0]!;
    expect(openSeasonalSets([spring], { season: 'summer', days: 80 })).toEqual(['summer', 'spring']);
    expect(openSeasonalSets([spring], { season: 'summer', days: 3 })).toEqual(['spring']);
  });

  it('this season’s cards come first, in a fixed order per person, then the usual deck', () => {
    const seed = 'season-seed';
    const got = draw(12, seed, 1, 'winter');
    expect(got.slice(0, 9)).toEqual(seasonPile(seed, 'winter'));
    expect(got.slice(0, 9).every((id) => SEASONAL_CARD_IDS.winter.includes(id))).toBe(true);
    expect(got.slice(9)).toEqual(deckOrder(seed, 1).slice(0, 3));
    expect(draw(12, seed, 1, 'winter')).toEqual(got); // nothing random
    expect(seasonPile('another-seed', 'winter')).not.toEqual(seasonPile(seed, 'winter'));
    // before the 10th day the starter sets lead
    expect(SEASONAL_CARD_IDS.winter).not.toContain(nextPostcardId([], seed, 1, { season: 'winter', days: 4 }));
  });

  it('an unfinished season keeps arriving later, after the next season’s own; nothing repeats before every card has come', () => {
    const seed = 'leftover-seed';
    const winter = draw(4, seed, 1, 'winter'); // four of nine winter cards, then the season ended
    const spring = draw(9, seed, 1, 'spring', winter);
    expect(spring.slice(4).every((id) => SEASONAL_CARD_IDS.spring.includes(id))).toBe(true);
    const later = draw(5, seed, 1, 'spring', spring);
    expect(later.slice(13).every((id) => SEASONAL_CARD_IDS.winter.includes(id))).toBe(true);
    // a long run in spring: every reachable card once before any repeat (the form sets at Budling and spring's own)
    const reachable = new Set([...deckOrder(seed, 2), ...SEASONAL_CARD_IDS.spring]);
    const run = draw(reachable.size + 3, seed, 2, 'spring', [], 30);
    expect(new Set(run.slice(0, reachable.size))).toEqual(reachable);
    expect(run.slice(reachable.size).every((id) => reachable.has(id))).toBe(true); // then a gentle second round
  });

  it('a season someone wasn’t around for opens again next year', () => {
    const seed = 'away-seed';
    // shows up in spring and summer only (from the 10th day): autumn and winter never opened
    const got = draw(30, seed, 1, 'summer', draw(10, seed, 1, 'spring'));
    expect(got.some((id) => SEASONAL_CARD_IDS.autumn.includes(id))).toBe(false);
    expect(openSeasonalSets(got, { season: 'autumn', days: 60 })).toEqual(['autumn', 'spring', 'summer']);
  });

  it('a seasonal set counts for the album, has its own “noticed” line, and no frame on the cottage wall', () => {
    expect(postcardNote(3, 'winter')).toBe('3 tiny steps today. The snow noticed.');
    const all = POSTCARD_SETS.flatMap((s) => s.cardIds);
    expect(setProgress(SEASONAL_CARD_IDS.autumn).find((p) => p.id === 'autumn')).toMatchObject({ owned: 9, total: 9, complete: true });
    expect(completeCollections(all, [], [])).toContain('album');
    expect(completeCollections(SEASONAL_CARD_IDS.autumn, [], [])).toEqual(['autumn']);
    expect(framedSetsUnlocked(all)).toEqual(['frame-meadow', 'frame-pond', 'frame-sky', 'frame-honey', 'frame-starlight', 'frame-prism']);
  });
});
