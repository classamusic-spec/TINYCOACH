/**
 * Seeded saves for the tasks specs: the islands batch's garden (islands-seed.ts: onboarded, the tour done, Monday's
 * week card and the anniversaries already seen, clock pinned to Thu 3 Dec 2026 10:00 UTC), plus this season's arrival
 * already said, so nothing else speaks over the tasks' own moments.
 */
import type { Page } from '@playwright/test';
import { openSeeded, seedEntries, type SeedHabit } from './islands-seed';

export { TODAY } from './islands-seed';

export function tasksGarden(o: { habits?: SeedHabit[]; quests?: unknown } = {}): Record<string, string> {
  const e = seedEntries({ days: 4, stage: 2, env: 'env-meadow', habits: o.habits ?? [] });
  e['tc.seasons.v1'] = JSON.stringify({ state: { island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: [], fullMoons: [], trees: [] }, version: 1 });
  if (o.quests) e['tc.quests.v1'] = JSON.stringify({ state: o.quests, version: 1 });
  return e;
}

export async function openGarden(page: Page, entries: Record<string, string>, path = '/') {
  await openSeeded(page, entries, path);
}

/** Saved state of one store. */
export function saved<T = Record<string, unknown>>(page: Page, key: string): Promise<T> {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"state":{}}').state, key) as Promise<T>;
}

export type SavedHabit = { title: string; timeOfDay: string; schedule: { kind: string; days?: number[] }; steps: { title: string }[]; category: string };
