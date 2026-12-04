/**
 * Seeded saves for the arc specs (year-long forms, islets by days, the monthly recap, the seasons' postcards): the
 * islands seed (a garden of a given age, progress v3 like every save from before this batch) with a few overrides,
 * loaded once per tab before the app starts, the clock pinned.
 */
import type { Page } from '@playwright/test';
import { addDays, daysEnding, seedEntries } from './islands-seed';

export { addDays, daysEnding };

export interface ArcSeed {
  /** Days showed up, ending on `lastDay`. */
  days: number;
  lastDay: string;
  stage: number;
  /** Islets already found (so a test isn't about their card). */
  islets?: string[];
  /** The profile's last day here (a new month begins when today is in a later month). */
  lastActiveDay: string;
  /** Monday of the week whose card was already seen. */
  weekCardWeek: string;
  postcards?: { id: string; dateKey: string }[];
  env?: string;
}

export function arcEntries(o: ArcSeed): Record<string, string> {
  const base = seedEntries({
    days: o.days,
    lastDay: o.lastDay,
    stage: o.stage,
    env: o.env ?? 'env-meadow',
    islands: o.islets ? { islets: o.islets.map((id, i) => ({ id, day: addDays(o.lastDay, -o.islets!.length + i) })), plants: [] } : undefined,
  });
  const edit = (key: string, fn: (state: Record<string, unknown>) => void) => {
    const env = JSON.parse(base[key]!) as { state: Record<string, unknown> };
    fn(env.state);
    base[key] = JSON.stringify(env);
  };
  edit('tc.profile.v1', (s) => {
    s.lastActiveDay = o.lastActiveDay;
  });
  edit('tc.memories.v1', (s) => {
    s.weekCardWeek = o.weekCardWeek;
  });
  edit('tc.pet.v1', (s) => {
    s.owned = ['env-meadow', 'decor-lanterns'];
  });
  if (o.postcards) {
    edit('tc.progress.v1', (s) => {
      s.postcards = o.postcards!.map((p) => ({ ...p, at: `${p.dateKey}T12:00:00.000Z` }));
    });
  }
  return base;
}

/** Seed once per tab, skip the splash, pin the clock at `now`, open `path`. */
export async function openArc(page: Page, entries: Record<string, string>, now: Date, path = '/') {
  // (b7 morning: that day's morning reveal already shown — these specs are about the recap and the seasons; UTC days)
  const moments = JSON.parse(entries['tc.moments.v1'] ?? '{"state":{}}') as { state: Record<string, unknown> };
  entries = { ...entries, 'tc.moments.v1': JSON.stringify({ state: { celebrated: [], anniversaries: [], ...moments.state, morningOn: now.toISOString().slice(0, 10) }, version: 1 }) };
  await page.addInitScript((entries) => {
    sessionStorage.setItem('tc.splash.seen', '1');
    if (!sessionStorage.getItem('qa.seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      sessionStorage.setItem('qa.seeded', '1');
    }
  }, entries);
  await page.clock.install({ time: now });
  await page.goto(path);
}

/** What the progress ledger saved. */
export const progressSaved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tc.progress.v1') ?? '{"state":{}}').state as { stage: number; pendingEvolution: number | null });
/** What the memories record saved. */
export const memoriesSaved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tc.memories.v1') ?? '{"state":{}}').state as { recapMonth: string | null; recapDue: string | null });
