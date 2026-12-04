/**
 * Saves for the calm specs (calm batch): the moments specs' garden (momentsSeed.ts: New York days, a hatched
 * companion, the week card and the snail's hello already seen) with Calm mode's switches, and the once-ever
 * anniversaries marked seen. Extras: a find waiting to be shown, an evolution on its way.
 */
import type { Page } from '@playwright/test';
import { addDays, buildSave, nyAt, type SeedOptions } from './momentsSeed';

export { nyAt, TZ } from './momentsSeed';

export const TODAY = '2026-12-09';
/** Wednesday 9 Dec 2026, 15:00 in New York. */
export const NOW = nyAt(TODAY, 15);

export interface CalmSeed extends Partial<SeedOptions> {
  calm?: { lowStim?: boolean; fewerSurprises?: boolean };
  /** A find waiting for its card ("Mallow found something"). */
  find?: boolean;
  /** An evolution on its way (the form it grows into). */
  evolveTo?: number;
}

export function calmSave(o: CalmSeed = {}): Record<string, string> {
  const save = buildSave({ today: TODAY, now: NOW, hatchDaysAgo: 20, ...o });
  const env = (state: unknown, version: number) => JSON.stringify({ state, version });
  const settings = JSON.parse(save['tc.settings.v1']!) as { state: Record<string, unknown> };
  save['tc.settings.v1'] = env({ ...settings.state, calm: { lowStim: false, fewerSurprises: false, ...o.calm } }, 4);
  // the once-ever anniversary cards (50, 100… days together) already seen: these saves open on their own moments only
  // (b7 morning: and today's morning reveal already shown)
  save['tc.moments.v1'] = env({ celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: TODAY }, 1);
  // flavor pass (shell): everything shown, no introductions or "what moved" note (it would be one more waiting thing)
  save['tc.disclosure.v1'] = env({ all: true }, 1);
  if (o.find) {
    const day = addDays(TODAY, -1);
    const at = nyAt(day, 18).getTime();
    save['tc.finds.v1'] = env({ found: [{ id: 'blue-marble', expeditionId: `trip-${day}-1`, at, dateKey: day }], unseen: ['blue-marble'], since: at - 86_400_000, baseTrips: 0, completeShownOn: null }, 1);
  }
  if (o.evolveTo) {
    const progress = JSON.parse(save['tc.progress.v1']!) as { state: Record<string, unknown>; version: number };
    // (arc batch: a save of this version with the evolution due; an older version would have it worked out again by
    // the year-long schedule's numbers, progress v4)
    save['tc.progress.v1'] = env({ ...progress.state, pendingEvolution: o.evolveTo }, 4);
  }
  return save;
}

/** The waiting note in the Today sheet. */
export const calmNote = (page: Page) => page.getByTestId('calm-note');
