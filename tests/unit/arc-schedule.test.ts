/**
 * Arc batch: the year-long forms (Budling 3 · Blossom 30 · Starbloom 120 · Prism Guardian 300 days showed up) and what
 * was re-paced around them. Saves made under the old schedule (2 / 7 / 20 / 45, progress v3) keep every form they
 * reached; their next form waits for the new number (progress v4 works out the queued evolution again). The growth
 * copy everywhere is derived from the one schedule.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { dueEvolution, evolutionProgress, MAX_STAGE, STAGES, stageForDays } from '@/game/rules/evolution';
import { migrateProgress, PROGRESS_PERSIST, useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { grant } from '@/game/services/progression';
import { gameEvents } from '@/game/core/events';
import { nextFormLine } from '@/features/garden/FormsPage';
import { FIRSTS } from '@/features/garden/journal/pages';
import { FAQ } from '@/features/support/faq';
import { worldForStage, CATALOG } from '@/features/garden/catalog';
import { DECOR_ITEMS } from '@/features/garden/decorCatalog';
import { POSTCARD_SETS } from '@/game/rules/postcards';
import { addDays } from '@/utils/time';

const days = (n: number, last = '2026-12-01') => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));

describe('the year-long schedule', () => {
  it('is Budling 3 · Blossom 30 · Starbloom 120 · Prism Guardian 300 days showed up', () => {
    expect(STAGES.map((s) => [s.name, s.minDays])).toEqual([
      ['Seedling Pod', 0],
      ['Sprout', 0],
      ['Budling', 3],
      ['Blossom', 30],
      ['Starbloom', 120],
      ['Prism Guardian', 300],
    ]);
    expect(MAX_STAGE).toBe(5);
  });

  it('reaches each form on its day showed up, not a day before', () => {
    for (const s of STAGES.slice(2)) {
      expect(stageForDays(s.minDays - 1), s.name).toBe(s.index - 1);
      expect(stageForDays(s.minDays), s.name).toBe(s.index);
    }
  });

  it('a save at every old threshold keeps its form, and the next one waits for its new number', () => {
    // (old: Budling 2, Blossom 7, Starbloom 20, Prism 45 — each save reached that form on that very day)
    const old: [number, number][] = [
      [2, 2],
      [7, 3],
      [20, 4],
      [45, 5],
    ];
    for (const [n, stage] of old) {
      expect(dueEvolution(stage, n), `stage ${stage} at ${n} days`).toBeNull(); // never back, nothing early
      const p = evolutionProgress(stage, n);
      if (stage < MAX_STAGE) {
        expect(p.next!.index).toBe(stage + 1);
        expect(p.daysNeeded).toBe(STAGES[stage + 1]!.minDays);
        expect(p.ratio).toBeGreaterThanOrEqual(0);
        expect(p.ratio).toBeLessThan(1);
      } else {
        expect(p.ratio).toBe(1);
      }
      // the next form comes on its new day, one at a time
      if (stage < MAX_STAGE) expect(dueEvolution(stage, STAGES[stage + 1]!.minDays)).toBe(stage + 1);
    }
  });
});

describe('progress v4: saves from before the arc batch (v3)', () => {
  const v3 = (stage: number, n: number, pending: number | null) => ({
    hatched: true,
    stage,
    xpTotal: 300,
    dew: 50,
    awards: {},
    claimedLevel: 7,
    pendingEvolution: pending,
    evolutionHistory: Array.from({ length: stage }, (_, i) => ({ stage: i + 1, at: `2026-11-${String(10 + i).padStart(2, '0')}T10:00:00.000Z`, xp: 0 })),
    sunbeam: {},
    postcards: [],
    history: [],
    deckSeed: 'old-seed',
    showedUpDays: days(n),
  });

  it('is version 4 and keeps every field as saved', () => {
    expect(PROGRESS_PERSIST.version).toBe(4);
    const saved = v3(4, 25, null);
    const m = migrateProgress(saved, 3);
    expect(m).toMatchObject({ hatched: true, stage: 4, xpTotal: 300, dew: 50, claimedLevel: 7, deckSeed: 'old-seed' });
    expect(m.showedUpDays).toEqual(saved.showedUpDays);
    expect(m.evolutionHistory).toEqual(saved.evolutionHistory);
  });

  it('works out a queued evolution again: one queued under the old numbers waits for the new one', () => {
    // a Budling on its 7th day had Blossom queued under the old schedule
    expect(migrateProgress(v3(2, 7, 3), 3).pendingEvolution).toBeNull();
    // a Starbloom on its 45th day had Prism queued
    expect(migrateProgress(v3(4, 45, 5), 3).pendingEvolution).toBeNull();
    // a Budling with 31 days (Blossom due by the new numbers too): still queued
    expect(migrateProgress(v3(2, 31, null), 3).pendingEvolution).toBe(3);
    // a Blossom with 121 days: Starbloom; a Starbloom with 301: Prism
    expect(migrateProgress(v3(3, 121, null), 3).pendingEvolution).toBe(4);
    expect(migrateProgress(v3(4, 301, null), 3).pendingEvolution).toBe(5);
    // a Prism Guardian from the old schedule stays one
    expect(migrateProgress(v3(5, 45, null), 3)).toMatchObject({ stage: 5, pendingEvolution: null });
  });

  it('loads through the real store (rehydrate): the form is kept, nothing regresses', async () => {
    localStorage.setItem('tc.progress.v1', JSON.stringify({ state: v3(3, 8, 4), version: 3 }));
    await useProgress.persist.rehydrate();
    const s = useProgress.getState();
    expect(s.stage).toBe(3);
    expect(s.pendingEvolution).toBeNull();
    expect(s.showedUpDays).toHaveLength(8);
  });
});

describe('days showed up grow the companion on the new schedule (the real grant path)', () => {
  beforeEach(() => {
    localStorage.clear();
    gameEvents.clear();
    useProgress.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProgress.getState().hatch();
  });

  it('queues Blossom on the 30th day showed up, not the 29th', () => {
    useProgress.setState({ stage: 2, showedUpDays: days(28, '2026-06-28') });
    grant('a', { xp: 5, dew: 1, reason: 'habit', dateKey: '2026-06-29' });
    expect(useProgress.getState().showedUpDays).toHaveLength(29);
    expect(useProgress.getState().pendingEvolution).toBeNull();
    grant('b', { xp: 5, dew: 1, reason: 'habit', dateKey: '2026-06-30' });
    expect(useProgress.getState().pendingEvolution).toBe(3);
  });
});

describe('copy and pacing follow the one schedule', () => {
  it('the Forms page says how many more days, from the schedule', () => {
    expect(nextFormLine(2, 'Mallow', 10)).toBe('Mallow grows into a new form after 20 more days you show up.');
    expect(nextFormLine(3, 'Mochi', 119)).toBe('Mochi grows into a new form after 1 more day you show up.');
    expect(nextFormLine(4, 'Mallow', 300)).toBe('Mallow is ready to grow into a new form.');
    expect(nextFormLine(5, 'Mallow', 400)).toBeNull();
  });

  it('the Firsts say the new numbers, and the FAQ states the schedule', () => {
    const how = Object.fromEntries(FIRSTS.map((f) => [f.id, f.how]));
    expect(how.budling).toBe('Show up on 3 days to grow into a Budling.');
    expect(how.blossom).toBe('Show up on 30 days to grow into a Blossom.');
    expect(how.star).toBe('Show up on 120 days to grow into a Starbloom.');
    expect(how.prism).toBe('Show up on 300 days to grow into a Prism Guardian.');
    const evolve = FAQ.find((f) => f.id === 'pet-evolve')!.a;
    expect(evolve).toContain('Budling after 3 days, Blossom after 30, Starbloom after 120, and Prism Guardian after 300');
    expect(evolve).not.toMatch(/after (2|7|20|45)\b/);
    expect(FAQ.find((f) => f.id === 'pet-islets')!.a).toContain('the first after 60 days, then after 90, 155, 190, 225 and 255');
  });

  it('what stays with its form: realms, the realm postcard sets, the crown, the wizard hat, the star lamp and rose paint', () => {
    expect(worldForStage(3)?.id).toBe('env-blossom');
    expect(worldForStage(4)?.id).toBe('env-starbloom');
    expect(worldForStage(5)?.id).toBe('env-prism');
    expect(Object.fromEntries(POSTCARD_SETS.filter((s) => s.minStage > 1).map((s) => [s.id, s.minStage]))).toEqual({ honey: 3, starlight: 4, prism: 5 });
    expect(CATALOG.filter((i) => i.kind === 'hat' && i.minStage).map((i) => [i.id, i.minStage])).toEqual([
      ['hat-crown', 3],
      ['hat-wizard', 4],
    ]);
    expect(DECOR_ITEMS.filter((i) => i.minStage).map((i) => [i.id, i.minStage])).toEqual([
      ['lantern-star', 4],
      ['paint-rose', 3],
    ]);
  });
});
