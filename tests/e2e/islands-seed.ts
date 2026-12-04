/**
 * Seeded saves for the islands specs: a garden of a given age (days showed up, form, habits with done days), loaded
 * into localStorage once per tab before the app starts, with the clock pinned (UTC, so the logical day is fixed).
 */
import type { Page } from '@playwright/test';

export const TODAY = '2026-12-03';
/** 10:00 on Thursday 3 Dec 2026 (UTC: the specs pin the time zone). */
export const NOW = new Date(`${TODAY}T10:00:00Z`);

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** n consecutive days ending on `last`. */
export const daysEnding = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));

export interface SeedHabit {
  id: string;
  title: string;
  emoji: string;
  category: string;
  /** Done days, ending yesterday. */
  done: number;
}

export function seedEntries(o: { days: number; lastDay?: string; stage: number; habits?: SeedHabit[]; islands?: unknown; env?: string }): Record<string, string> {
  const last = o.lastDay ?? addDays(TODAY, -1);
  const showed = daysEnding(o.days, last);
  const completions: Record<string, unknown> = {};
  for (const h of o.habits ?? []) {
    for (const d of daysEnding(h.done, addDays(TODAY, -1))) {
      const key = `habit:${h.id}:${d}`;
      completions[key] = { key, habitId: h.id, dateKey: d, at: `${d}T12:00:00.000Z`, xp: 5, lowEnergy: d.endsWith('7') };
    }
  }
  const monday = (() => {
    const [y, m, d] = TODAY.split('-').map(Number) as [number, number, number];
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return addDays(TODAY, -((wd + 6) % 7));
  })();
  const e: Record<string, unknown> = {
    'tc.profile.v1': { state: { onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: [], wantsLittleSprouts: false, tutorialDone: true, createdAt: `${showed[0]}T09:00:00.000Z`, consents: [], lastActiveDay: addDays(TODAY, -1), welcomedOn: null, gentleUntil: null }, version: 1 },
    'tc.progress.v1': {
      state: {
        hatched: true,
        stage: o.stage,
        xpTotal: 1800,
        dew: 90,
        awards: {},
        claimedLevel: 10,
        pendingEvolution: null,
        evolutionHistory: [1, 2, 3, 4, 5].filter((s) => s <= o.stage).map((s, i) => ({ stage: s, at: `${addDays(showed[0]!, i * 5)}T12:00:00.000Z`, xp: i * 200 })),
        sunbeam: {},
        postcards: [],
        history: [],
        deckSeed: 'islands-e2e',
        showedUpDays: showed,
      },
      version: 3,
    },
    'tc.pet.v1': { state: { joy: 4, joyUpdatedAt: NOW.getTime(), lastCare: {}, careCount: 5, asleep: false, wokeAt: 0, owned: ['env-meadow', 'decor-lanterns', 'env-prism'], equippedHat: null, environment: o.env ?? 'env-prism', decor: ['decor-lanterns'] }, version: 1 },
    'tc.habits.v1': {
      state: {
        habits: (o.habits ?? []).map((h, i) => ({ id: h.id, title: h.title, emoji: h.emoji, category: h.category, size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: '2026-08-01T09:00:00.000Z', order: i })),
        completions,
        stepChecks: {},
        restDays: [],
      },
      version: 1,
    },
    'tc.memories.v1': { state: { notes: [], themes: [], weekCardWeek: monday }, version: 1 },
  };
  // The moments batch's once-ever anniversary cards (50, 100… days together) already seen, so these saves open on
  // the islands' own cards only.
  // (b7 morning: and today's morning reveal already shown — these specs are about their own moments)
  e['tc.moments.v1'] = { state: { celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: TODAY }, version: 1 };
  if (o.islands) e['tc.islands.v1'] = { state: o.islands, version: 1 };
  // flavor pass (shell): everything shown, no introductions or "what moved" note (these specs aren't about day one)
  e['tc.disclosure.v1'] = { state: { all: true }, version: 1 };
  return Object.fromEntries(Object.entries(e).map(([k, v]) => [k, JSON.stringify(v)]));
}

/** Seed once per tab (a reload keeps what the app saved), skip the splash, pin the clock, open `path`. */
export async function openSeeded(page: Page, entries: Record<string, string>, path = '/') {
  await page.addInitScript((entries) => {
    sessionStorage.setItem('tc.splash.seen', '1');
    if (!sessionStorage.getItem('qa.seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      sessionStorage.setItem('qa.seeded', '1');
    }
  }, entries);
  await page.clock.install({ time: NOW });
  await page.goto(path);
}

export type IslandsDiagnostics = {
  islets: { slot: number; id: string; shown: number; screen: { x: number; y: number; z: number } }[];
  plants: { habitId: string; spot: number; species: string; bloom: boolean; shown: number; screen: { x: number; y: number; z: number } }[];
  lookout: { id: string } | null;
};

/** The islands block of the 3D world's diagnostics (once the world has drawn). */
export async function islands(page: Page): Promise<IslandsDiagnostics> {
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { islands: IslandsDiagnostics } }).__THREE_GAME_DIAGNOSTICS__.islands);
}
