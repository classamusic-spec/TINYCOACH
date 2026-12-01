/**
 * Stories batch: more trip stories (14 per world), a winter set and 20 dreams, with stable ids; the words in their
 * own chunk; and the picking rules (nothing repeats until a world is exhausted, every other winter trip tells a
 * winter story, unknown seasons are ignored).
 */
import { describe, expect, it } from 'vitest';
import { isStorySticker } from '@/design-system/stickers/story';
import {
  allStories,
  DREAM_STORIES,
  dreamStoryFor,
  fillName,
  PANEL_MAX_CHARS,
  storyById,
  storyMetaFor,
  takenStoryIds,
  TRIP_STORIES,
  tripStoryFor,
  WINTER_STORIES,
  WORLD_IDS,
  type StoryMeta,
  type WorldId,
} from '@/game/rules/expeditionStories';
import { STORY_TEXT, withText } from '@/game/rules/expeditionStoryText';

/** The ids saved before this batch (5ce3fec): they must keep their place at the front of each list, forever. */
const ORIGINAL: Record<WorldId | 'dream', string[]> = {
  'env-meadow': ['trip-meadow-dandelion', 'trip-meadow-far-hill', 'trip-meadow-butterfly-school', 'trip-meadow-cloud-names', 'trip-meadow-bee-choir', 'trip-meadow-ribbon-stream'],
  'env-moonlight': ['trip-moonlight-lanterns', 'trip-moonlight-mushroom-steps', 'trip-moonlight-moth-tea', 'trip-moonlight-moon-pond', 'trip-moonlight-owl-library', 'trip-moonlight-glow-map'],
  'env-greenhouse': ['trip-greenhouse-raindrop-race', 'trip-greenhouse-snail-post', 'trip-greenhouse-puddle', 'trip-greenhouse-seedling-village', 'trip-greenhouse-leaf-umbrella', 'trip-greenhouse-foggy-glass'],
  'env-woodland': ['trip-woodland-acorn-trade', 'trip-woodland-spore-stars', 'trip-woodland-fox-shortcut', 'trip-woodland-hollow-log', 'trip-woodland-deer', 'trip-woodland-mushroom-ring'],
  'env-blossom': ['trip-blossom-petal-boat', 'trip-blossom-tulip-nap', 'trip-blossom-hummingbird', 'trip-blossom-honey-tea', 'trip-blossom-pollen', 'trip-blossom-golden-hour'],
  'env-starbloom': ['trip-starbloom-wish-crystal', 'trip-starbloom-comet-net', 'trip-starbloom-dot-to-dot', 'trip-starbloom-aurora-slide', 'trip-starbloom-telescope', 'trip-starbloom-star-chimes'],
  'env-prism': ['trip-prism-rainbow-walk', 'trip-prism-gem-catch', 'trip-prism-pale-diamond', 'trip-prism-mirror-lake', 'trip-prism-light-jar', 'trip-prism-gem-song'],
  dream: ['dream-cloud-bed', 'dream-tall-tree', 'dream-moon-bakery', 'dream-leaf-wings', 'dream-sea-sprout', 'dream-snow-globe', 'dream-star-count', 'dream-pillow-train', 'dream-teapot', 'dream-frog-band'],
};

const ids = (list: readonly StoryMeta[]) => list.map((s) => s.id);
const words = (m: StoryMeta) => withText(m)!;

/* ---------------------------------------------------------------- content */

describe('stories: content', () => {
  it('has 14 trip stories per world, 8 winter stories and 20 dreams, all with unique ids', () => {
    for (const w of WORLD_IDS) {
      expect(TRIP_STORIES[w], w).toHaveLength(14);
      for (const s of TRIP_STORIES[w]) expect(s).toMatchObject({ kind: 'trip', world: w, season: null });
    }
    expect(WINTER_STORIES).toHaveLength(8);
    for (const s of WINTER_STORIES) expect(s).toMatchObject({ kind: 'trip', world: null, season: 'winter' });
    expect(DREAM_STORIES).toHaveLength(20);
    for (const s of DREAM_STORIES) expect(s).toMatchObject({ kind: 'dream', world: null, season: null });
    const all = ids(allStories());
    expect(all).toHaveLength(7 * 14 + 8 + 20);
    expect(new Set(all).size).toBe(all.length);
  });

  it('keeps every saved id and its place: new stories only ever go at the end of a list', () => {
    for (const w of WORLD_IDS) expect(ids(TRIP_STORIES[w]).slice(0, 6), w).toEqual(ORIGINAL[w]);
    expect(ids(DREAM_STORIES).slice(0, 10)).toEqual(ORIGINAL.dream);
    for (const w of WORLD_IDS) for (const s of TRIP_STORIES[w]) expect(s.id.startsWith(`trip-${w.slice(4)}-`), s.id).toBe(true);
    for (const s of WINTER_STORIES) expect(s.id.startsWith('trip-winter-')).toBe(true);
    for (const s of DREAM_STORIES) expect(s.id.startsWith('dream-')).toBe(true);
  });

  it('has words for every story and for nothing else (the text chunk matches the ids)', () => {
    expect(Object.keys(STORY_TEXT).sort()).toEqual(ids(allStories()).slice().sort());
    for (const m of allStories()) {
      const s = words(m);
      expect(s).toMatchObject({ id: m.id, kind: m.kind, world: m.world, season: m.season });
      expect(withText(m)).toBe(s); // cached
    }
    expect(withText({ id: 'trip-meadow-from-the-future', kind: 'trip', world: 'env-meadow', season: null })).toBeNull();
  });

  it(`writes every panel short (≤ ${PANEL_MAX_CHARS} chars with the name), with drawn art and typographic punctuation`, () => {
    for (const m of allStories()) {
      const s = words(m);
      expect(s.title.length, m.id).toBeGreaterThan(3);
      expect(s.title.length, m.id).toBeLessThanOrEqual(32);
      expect(new Set(s.panels.map((p) => p.sticker)).size, m.id).toBeGreaterThanOrEqual(2);
      for (const p of s.panels) {
        const text = fillName(p.text, 'Mallow');
        expect(text.length, `${m.id}: ${text}`).toBeLessThanOrEqual(PANEL_MAX_CHARS);
        expect(text.length, m.id).toBeGreaterThan(10);
        expect(isStorySticker(p.sticker), `${m.id}: ${p.sticker}`).toBe(true);
        expect(`${s.title} ${p.text}`, m.id).not.toMatch(/['"]/); // ’ “ ” only
        expect(text, m.id).not.toMatch(/ {2}|\s$|^\s/);
      }
    }
    // Titles don't repeat, so the keepsake shelf's list reads well.
    const titles = allStories().map((m) => words(m).title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('stays gentle: no peril, sadness, guilt or time-away hooks anywhere in the new stories', () => {
    const NEVER = /\b(miss(ed|ing)?|fail|lost|sad|lonely|alone|hurry|sorry|scared|afraid|danger|cry|cried|tears|hurt|storm|away too long|been away|long time|waited (for|up for) you|without you|where were you|streak)\b/i;
    for (const m of allStories()) {
      const s = words(m);
      for (const line of [s.title, ...s.panels.map((p) => fillName(p.text, 'Mallow'))]) expect(line, m.id).not.toMatch(NEVER);
    }
  });

  it('names the companion in some stories, and every world gets a nod to rest, water, moving or breathing', () => {
    expect(allStories().filter((m) => words(m).panels.some((p) => p.text.includes('{name}'))).length).toBeGreaterThanOrEqual(20);
    const NOD = /\b(rest|nap|breath|breathe|breathed|sip|drink|water|stretch|walk|climbed|rolled|wiggle)\w*/i;
    for (const w of WORLD_IDS) {
      const added = TRIP_STORIES[w].slice(6).map(words);
      expect(added.filter((s) => s.panels.some((p) => NOD.test(p.text))).length, w).toBeGreaterThanOrEqual(2);
    }
  });

  it('maps an expedition to its story, and an unknown id to its world’s first story (or the first dream)', () => {
    expect(storyMetaFor({ kind: 'trip', world: 'env-prism', storyId: 'trip-prism-mint-hill' }).id).toBe('trip-prism-mint-hill');
    expect(storyMetaFor({ kind: 'trip', world: 'env-prism', storyId: 'trip-prism-new' })).toBe(TRIP_STORIES['env-prism'][0]);
    expect(storyMetaFor({ kind: 'trip', world: 'env-somewhere', storyId: 'x' })).toBe(TRIP_STORIES['env-meadow'][0]);
    expect(storyMetaFor({ kind: 'dream', world: 'env-meadow', storyId: 'dream-new' })).toBe(DREAM_STORIES[0]);
    expect(storyById('trip-winter-cocoa')).toMatchObject({ season: 'winter', world: null });
  });
});

/* ---------------------------------------------------------------- picking */

/** A daily player's trips to one world: each pick is told before the next one packs. */
function playTrips(world: WorldId, n: number, opts: { season?: string; places?: string[]; seen?: string[] } = {}): string[] {
  const seen = [...(opts.seen ?? [])];
  const out: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const s = tripStoryFor(world, i, { season: opts.season, places: opts.places, taken: seen });
    out.push(s.id);
    seen.push(s.id);
  }
  return out;
}

describe('stories: picking', () => {
  it('keeps the old two-argument rotation working (a fixed order by count, no dice)', () => {
    for (const w of WORLD_IDS) {
      const list = TRIP_STORIES[w];
      expect(tripStoryFor(w, 0)).toBe(list[0]);
      expect(tripStoryFor(w, 13)).toBe(list[13]);
      expect(tripStoryFor(w, 14)).toBe(list[0]);
      expect(tripStoryFor(w, -3)).toBe(list[0]);
      expect(tripStoryFor(w, Number.NaN)).toBe(list[0]);
    }
    expect(dreamStoryFor(0)).toBe(DREAM_STORIES[0]);
    expect(dreamStoryFor(21)).toBe(DREAM_STORIES[1]);
  });

  it('never repeats a story until the world is exhausted, then starts the rotation again', () => {
    for (const w of WORLD_IDS) {
      const told = playTrips(w, 14);
      expect(told).toEqual(ids(TRIP_STORIES[w])); // in order, all different
      expect(playTrips(w, 16).slice(14)).toEqual([TRIP_STORIES[w][14 % 14]!.id, TRIP_STORIES[w][15 % 14]!.id]);
    }
  });

  it('gives an older save its new stories first (no early repeats after the update)', () => {
    // On 5ce3fec a daily meadow player had 8 trips: stories 1–6, then 1 and 2 again.
    const seen = ORIGINAL['env-meadow'];
    const next = tripStoryFor('env-meadow', 8, { taken: seen });
    expect(next.id).toBe(TRIP_STORIES['env-meadow'][6]!.id);
    const rest = playTrips('env-meadow', 8, { seen });
    expect(rest).toEqual(ids(TRIP_STORIES['env-meadow']).slice(6));
  });

  it('does not pick a story that is already packed, away or waiting (several stories can wait)', () => {
    const d = {
      storiesSeen: ['trip-woodland-acorn-trade'],
      stories: [{ storyId: 'trip-woodland-spore-stars' }],
      current: { storyId: 'trip-woodland-fox-shortcut' },
    };
    expect(takenStoryIds(d)).toEqual(['trip-woodland-acorn-trade', 'trip-woodland-spore-stars', 'trip-woodland-fox-shortcut']);
    expect(tripStoryFor('env-woodland', 3, { taken: takenStoryIds(d) }).id).toBe('trip-woodland-hollow-log');
    expect(takenStoryIds({ storiesSeen: [], stories: [], current: null })).toEqual([]);
  });

  it('in winter, every other trip tells a winter story until the set is told, then the world’s own', () => {
    const told = playTrips('env-blossom', 20, { season: 'winter' });
    const winter = told.filter((id) => id.startsWith('trip-winter-'));
    expect(winter).toEqual(ids(WINTER_STORIES)); // all eight, once each, in order
    for (let i = 0; i < 16; i += 1) expect(told[i]!.startsWith('trip-winter-'), `trip ${i}`).toBe(i % 2 === 0);
    expect(told.slice(16).every((id) => id.startsWith('trip-blossom-'))).toBe(true); // set told: the garden's own
    expect(new Set(told).size).toBe(told.length); // still no repeats
    // The world's stories keep their order around the winter ones.
    expect(told.filter((id) => id.startsWith('trip-blossom-'))).toEqual(ids(TRIP_STORIES['env-blossom']).slice(0, 12));
  });

  it('ignores any other season (spring, summer, autumn, a future one, none): no winter stories', () => {
    for (const season of ['spring', 'summer', 'autumn', 'none', 'monsoon', '', undefined]) {
      const told = playTrips('env-prism', 14, { season });
      expect(told, String(season)).toEqual(ids(TRIP_STORIES['env-prism']));
      expect(tripStoryFor('env-prism', 0, { season })).toBe(TRIP_STORIES['env-prism'][0]);
    }
  });

  it('without `taken`, winter still alternates (a fixed rotation through the winter set)', () => {
    expect(tripStoryFor('env-meadow', 0, { season: 'winter' })).toBe(WINTER_STORIES[0]);
    expect(tripStoryFor('env-meadow', 1, { season: 'winter' })).toBe(TRIP_STORIES['env-meadow'][1]);
    expect(tripStoryFor('env-meadow', 2, { season: 'winter' })).toBe(WINTER_STORIES[1]);
    expect(tripStoryFor('env-meadow', 16, { season: 'winter' })).toBe(WINTER_STORIES[0]);
  });

  it('with `places`, an exhausted world borrows an untold story from a place the companion knows', () => {
    const own = ids(TRIP_STORIES['env-prism']);
    const seen = [...own, ...ids(TRIP_STORIES['env-meadow']).slice(0, 3)];
    const next = tripStoryFor('env-prism', 14, { taken: seen, places: ['env-prism', 'env-unknown', 'env-meadow', 'env-blossom'] });
    expect(next.id).toBe(TRIP_STORIES['env-meadow'][3]!.id);
    expect(next.world).toBe('env-meadow'); // the trip goes there
    // Every known place told: the world's own rotation comes back.
    const everything = [...own, ...ids(TRIP_STORIES['env-meadow'])];
    expect(tripStoryFor('env-prism', 15, { taken: everything, places: ['env-meadow'] })).toBe(TRIP_STORIES['env-prism'][1]);
  });

  it('once every story is told, winter stories come back on winter turns each year', () => {
    const everything = ids(allStories());
    expect(tripStoryFor('env-starbloom', 4, { season: 'winter', taken: everything })).toBe(WINTER_STORIES[2]);
    expect(tripStoryFor('env-starbloom', 5, { season: 'winter', taken: everything })).toBe(TRIP_STORIES['env-starbloom'][5]);
  });

  it('a daily player meets no repeat for two months (the proposed call site: season, taken, known places)', () => {
    // Day 1 is the 1st of December (winter), forms grow at 2/7/20/45 days and move into their realms.
    const worldOn = (day: number): WorldId => (day >= 45 ? 'env-prism' : day >= 20 ? 'env-starbloom' : day >= 7 ? 'env-blossom' : 'env-meadow');
    const seen: string[] = [];
    const tripsByWorld: Partial<Record<WorldId, number>> = {};
    const known: WorldId[] = [];
    let firstRepeat = 0;
    for (let day = 1; day <= 120 && !firstRepeat; day += 1) {
      const world = worldOn(day);
      if (!known.includes(world)) known.push(world);
      const winter = day <= 90; // 1 Dec – end of February
      const n = tripsByWorld[world] ?? 0;
      const story = tripStoryFor(world, n, { season: winter ? 'winter' : 'none', taken: seen, places: known });
      tripsByWorld[world] = n + 1;
      if (seen.includes(story.id)) firstRepeat = day;
      seen.push(story.id);
    }
    // 4 known places × 14 + 8 winter stories: the first repeat comes after 64 days of daily trips.
    expect(firstRepeat).toBeGreaterThan(60);
  });

  it('dreams: the first one not yet dreamt (with `taken`), else the rotation', () => {
    const seen: string[] = [];
    for (let i = 0; i < 20; i += 1) seen.push(dreamStoryFor(i, { taken: seen }).id);
    expect(seen).toEqual(ids(DREAM_STORIES));
    expect(dreamStoryFor(20, { taken: seen })).toBe(DREAM_STORIES[0]);
    // An older save that dreamt 12 times (1–10, then 1–2 again) meets the ten new dreams next.
    expect(dreamStoryFor(12, { taken: ORIGINAL.dream }).id).toBe(DREAM_STORIES[10]!.id);
  });
});
