/**
 * b8 stories: a plant's story worked out from its rules (features/plants/story/plantStory.ts) — the header's words,
 * today and next, the stage ladder and the next stage in words, what it has (as the island draws it), its dated story
 * (planted, the first day, each stage's day, the last few days, the notes; only days that happened), where it is;
 * and Mallow's line about it (VOICE.md).
 */
import { describe, expect, it } from 'vitest';
import { nextStageLine, plantStory, RECENT_DAYS, stageLadder, whereLine, type StoryInput } from '@/features/plants/story/plantStory';
import { storyLine, STORY_LINE_CAP } from '@/features/home/lines/plantStory';
import { lintLine } from './voice/rules';
import { plantHas } from '@/game/rules/growth';
import type { PlantRow, PlantSpecies } from '@/game/rules/rooted';
import { addDays } from '@/utils/time';

const TODAY = '2026-12-03';
const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));
const row = (o: Partial<PlantRow> = {}): PlantRow => ({ habitId: 'h', name: 'Morning walk', species: 'birch', stage: 'seedling', days: 0, place: 'island', spot: 0, rooted: false, habitGone: null, ...o });
const dateText = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const story = (o: Partial<StoryInput> & { row: PlantRow }) => plantStory({ rooted: null, doneDays: [], notes: [], today: TODAY, plantedDay: '2026-11-20', plantedText: 'Nov 20', dateText, ...o });
const titles = (s: ReturnType<typeof story>) => s.events.map((e) => (e.kind === 'note' ? `note:${e.note.text}` : e.title));

describe('a plant’s story (plantStory.ts)', () => {
  it('a seedling not done yet: planted, two leaves, what its first day grows, leafy at 7', () => {
    const s = story({ row: row({ species: 'shrub' }) });
    expect(s.label).toBe('round shrub · seedling');
    expect(s.daysText).toBe('Planted Nov 20');
    expect(s.today).toBeNull();
    expect(s.doneToday).toBe(false);
    expect(s.next).toBe('Next time you do it: a little taller.');
    expect(s.nextStage).toBe('Leafy at 7 days: 7 more.');
    expect(s.hasLines).toEqual(['2 leaves']);
    expect(s.ladder.map((l) => [l.stage, l.at, l.reached, l.current])).toEqual([
      ['seedling', 0, true, true],
      ['leafy', 7, false, false],
      ['bud', 14, false, false],
      ['rooted', 21, false, false],
      ['bloom', 66, false, false],
    ]);
    expect(s.events).toEqual([{ kind: 'planted', day: '2026-11-20', date: 'Nov 20', title: 'Planted', text: 'A seedling with 2 leaves.' }]);
    expect(s.where).toBeNull();
  });

  it('a leafy plant done today: what it grew today, what comes next, the stage and its count, its days oldest first', () => {
    const done = days(10, TODAY);
    const s = story({ row: row({ stage: 'leafy', days: 10 }), doneDays: done });
    expect(s.daysText).toBe('10 days done');
    expect(s.doneToday).toBe(true);
    expect(s.grewToday).toBe('leaf');
    expect(s.today).toBe('Today it grew a new leaf.');
    expect(s.next).toBe('Next time you do it: a new leaf.');
    expect(s.nextStage).toBe('In bud at 14 days: 4 more.');
    expect(s.hasLines).toEqual(['8 leaves']);
    expect(s.ladder.find((l) => l.current)!.stage).toBe('leafy');
    // planted, its first day, leafy on its 7th, then its last few days (each one's growth), oldest first
    expect(titles(s)).toEqual(['Planted', 'First day done', 'Leafy', 'Day 8', 'Day 9', 'Day 10']);
    expect(s.events.filter((e) => e.kind === 'done').map((e) => e.kind === 'done' && e.text)).toEqual([
      'It grew a little taller.',
      'It’s leafy now, with five leaves.',
      'It grew a new leaf.',
      'It grew a new leaf.',
      'It grew a new leaf.',
    ]);
    expect(RECENT_DAYS).toBe(3);
    expect(s.events.map((e) => e.day)).toEqual([...s.events.map((e) => e.day)].sort());
  });

  it('only days that happened: days apart in time are listed as they are, with nothing said about the days between', () => {
    const done = ['2026-10-01', '2026-10-20', '2026-11-30'];
    const s = story({ row: row({ days: 3 }), doneDays: done });
    expect(s.events.filter((e) => e.kind === 'done').map((e) => e.day)).toEqual(done);
    const words = JSON.stringify(s);
    expect(words).not.toMatch(/missed|streak|haven’t|have not|behind|gap|skipped|again/i);
  });

  it('a rooted plant: its own kind’s counts as the island draws them, the day it took root, and the notes on their days', () => {
    const done = days(30, addDays(TODAY, -1));
    const rooted = { rootedOn: done[20]!, bloomedOn: null };
    const notes = [
      { id: 'n1', habitId: 'h', day: done[20]!, text: 'It was hard, and I did it.', at: '' },
      { id: 'n2', habitId: 'h', day: addDays(TODAY, -40), text: 'Before its first day.', at: '' },
    ];
    const s = story({ row: row({ name: 'Drink water', species: 'reeds', stage: 'rooted', days: 30, rooted: true }), rooted, doneDays: done, notes, plantedDay: '2026-10-01', plantedText: 'Oct 1' });
    expect(s.label).toBe('reed pond · rooted');
    expect(s.today).toBeNull();
    expect(s.next).toBe('Next time you do it: a lily pad.');
    expect(s.nextStage).toBe('In bloom at 66 days: 36 more.');
    // (the first three of what the island draws: plantHas at its days)
    expect(s.hasLines).toEqual(['2 lily buds', '9 reeds', '2 lily pads']);
    expect(plantHas('reeds', 30)).toHaveLength(4);
    expect(titles(s)).toEqual([
      'Planted',
      'note:Before its first day.',
      'First day done',
      'Leafy',
      'In bud',
      'Rooted',
      'note:It was hard, and I did it.',
      'Day 28',
      'Day 29',
      'Day 30',
    ]);
    const rootedEvent = s.events.find((e) => e.kind === 'done' && e.stage === 'rooted')!;
    expect(rootedEvent).toMatchObject({ day: rooted.rootedOn, n: 21, text: 'It took root.' });
  });

  it('a plant that just took root, before its first new piece, has roots', () => {
    const s = story({ row: row({ species: 'berry', stage: 'rooted', days: 21, rooted: true }), rooted: { rootedOn: TODAY, bloomedOn: null }, doneDays: days(21, TODAY) });
    expect(s.hasLines).toEqual(['Roots']);
    expect(s.today).toBe('Today it took root.');
    expect(s.next).toBe('Next time you do it: new leaves.');
  });

  it('in bloom: fully grown, and every day still counts in its story (days after it say so)', () => {
    const done = days(70, TODAY);
    const s = story({ row: row({ name: 'Three slow breaths', species: 'lavender', stage: 'bloom', days: 70, rooted: true }), rooted: { rootedOn: done[20]!, bloomedOn: done[65]! }, doneDays: done });
    expect(s.next).toBe('It is fully grown. Every day you do it still counts in its story.');
    expect(s.nextStage).toBe(`In bloom since ${dateText(done[65]!)}.`);
    expect(s.today).toBe('Today is in its story.');
    expect(s.grewToday).toBeNull();
    expect(s.hasLines).toEqual(['27 flower stems in bloom', '22 new leaves']);
    expect(s.ladder.every((l) => l.reached)).toBe(true);
    expect(titles(s).slice(-4)).toEqual(['In bloom', 'Day 68', 'Day 69', 'Day 70']);
    expect(s.events.at(-4)).toMatchObject({ text: 'It’s in bloom. Its lavender opens in soft purple.' });
    expect(s.events.at(-1)).toMatchObject({ text: 'A day done. It stays in bloom.' });
    // its 66th day, today: it bloomed today
    const b = story({ row: row({ species: 'berry', stage: 'bloom', days: 66, rooted: true }), rooted: { rootedOn: 'x', bloomedOn: TODAY }, doneDays: days(66, TODAY) });
    expect(b.today).toBe('Today it’s in bloom.');
    expect(b.grewToday).toBe('bloom');
    expect(nextStageLine(66, null)).toBe('Fully grown.');
  });

  it('a deleted habit’s plant keeps its look and its story, with no planted day and no "next time"', () => {
    const s = story({ row: row({ place: 'resting', habitGone: 'deleted', days: 5 }), doneDays: days(5, addDays(TODAY, -2)), plantedDay: null, plantedText: null });
    expect(s.next).toBe('Its habit was deleted, so it keeps the look it has now.');
    expect(s.habitExists).toBe(false);
    expect(s.events[0]).toMatchObject({ title: 'First day done' });
    expect(s.where).toBe('Its habit was deleted. The plant rests off the island, with its story.');
  });

  it('says plainly where a plant is when it isn’t simply on the island with its habit', () => {
    expect(whereLine({ place: 'island', rooted: false, habitGone: null })).toBeNull();
    expect(whereLine({ place: 'waiting', rooted: false, habitGone: null })).toBe('Every spot on the island is taken. It goes there when one is free.');
    expect(whereLine({ place: 'resting', rooted: false, habitGone: 'archived' })).toBe('It rests off the island while its habit is archived. Restoring the habit plants it again.');
    expect(whereLine({ place: 'island', rooted: true, habitGone: 'archived' })).toBe('Its habit is archived. The plant stays on the island.');
    expect(whereLine({ place: 'island', rooted: true, habitGone: 'deleted' })).toBe('Its habit was deleted. The plant stays on the island, with its story.');
    expect(whereLine({ place: 'waiting', rooted: true, habitGone: 'deleted' })).toBe('Its habit was deleted. Every spot on the island is taken. It goes there when one is free.');
  });

  it('the ladder marks exactly one stage as now, and everything before it as reached', () => {
    for (const stage of ['seedling', 'leafy', 'bud', 'rooted', 'bloom'] as const) {
      const l = stageLadder(stage);
      expect(l.filter((s) => s.current).map((s) => s.stage)).toEqual([stage]);
      const at = l.findIndex((s) => s.current);
      expect(l.map((s) => s.reached)).toEqual(l.map((_, i) => i <= at));
    }
  });
});

describe('Mallow’s line at the top of a story (VOICE.md)', () => {
  const SPECIES: readonly PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];
  it('says what grew today, where it is, or one stage line with the real counts, within the chip’s cap', () => {
    const base = { name: 'Morning walk', species: 'birch' as const, stage: 'leafy' as const, place: 'island' as const, grewToday: null, has: plantHas('birch', 10), pick: 0 };
    expect(storyLine({ ...base, grewToday: 'leaf' })).toBe('“Morning walk” has a new leaf today. I counted it.');
    expect(storyLine(base)).toBe('I counted the leaves on “Morning walk”. Eight.');
    expect(storyLine({ ...base, pick: 1 })).toBe('“Morning walk” is leafy. The leaves are soft.');
    expect(storyLine({ ...base, place: 'waiting' })).toBe('“Morning walk” is waiting for a spot. I check on it.');
    expect(storyLine({ ...base, place: 'resting' })).toBe('“Morning walk” is resting. I said hello to it.');
    expect(storyLine({ ...base, species: 'reeds', stage: 'rooted', has: plantHas('reeds', 30), pick: 1 })).toBe('I counted two lily buds on “Morning walk”.');
    expect(storyLine({ ...base, species: 'berry', stage: 'bloom', grewToday: 'bloom' })).toBe('Every berry on “Morning walk” is ripe today.');
    // a name too long for the chip: the plant's kind instead
    expect(storyLine({ ...base, name: 'Take my vitamins with breakfast before the school run', grewToday: 'leaf' })).toBe('The birch has a new leaf today. I counted it.');
    // (a just-rooted berry bush has no berries yet: only the roots line)
    expect(storyLine({ ...base, species: 'berry', stage: 'rooted', has: plantHas('berry', 21), pick: 1 })).toBe('“Morning walk” has roots now. They hold the soil.');
  });

  it('every line reads as Mallow: no banned word, no “!”, typographic quotes, within the cap, for any name', () => {
    const names = ['Read', 'Call Mom\'s friend', 'Put the clean laundry away before dinner, one basket'];
    const lines = new Set<string>();
    for (const name of names)
      for (const species of SPECIES)
        for (const d of [0, 3, 7, 10, 14, 18, 21, 22, 40, 65, 66, 80])
          for (const place of ['island', 'waiting', 'resting'] as const)
            for (const pick of [0, 1, 2]) {
              const stage = d >= 66 ? 'bloom' : d >= 21 ? 'rooted' : d >= 14 ? 'bud' : d >= 7 ? 'leafy' : 'seedling';
              lines.add(storyLine({ name, species, stage, place, grewToday: null, has: plantHas(species, d), pick }));
            }
    for (const line of lines) {
      expect(line.length, line).toBeLessThanOrEqual(STORY_LINE_CAP);
      expect(lintLine(line, 'spoken'), line).toEqual([]);
      expect(line, line).not.toMatch(/!/);
    }
  });
});
