/**
 * Seeded saves for "One at a time" (b9 routine): the focus specs' Blossom on day 12 (focus-seed.ts: the clock pinned to
 * 10:00 UTC on Thursday 3 Dec 2026, the once-ever moments and the morning reveal already seen), with a morning routine
 * of four tasks (one with a tiny version, one with steps), an evening task and an anytime one. Each task has a few
 * done days behind it, so its plant stands on the island for the tiny-step moment's close-up.
 */
import { focusEntries, TODAY } from './focus-seed';

export { TODAY };

export const MORNING = [
  { id: 'h-teeth', title: 'Brush teeth', emoji: '🪥', category: 'personal-care', size: 'tiny', timeOfDay: 'morning', lowEnergy: 'Brush the front teeth', steps: [] },
  { id: 'h-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', lowEnergy: 'Take one sip', steps: [] },
  {
    id: 'h-dress',
    title: 'Get dressed',
    emoji: '👕',
    category: 'personal-care',
    size: 'small',
    timeOfDay: 'morning',
    steps: [
      { id: 's1', title: 'Put on a shirt' },
      { id: 's2', title: 'Put on trousers' },
      { id: 's3', title: 'Put on socks' },
    ],
  },
  { id: 'h-pills', title: 'Take vitamins', emoji: '💊', category: 'nourish', size: 'tiny', timeOfDay: 'morning', steps: [] },
] as const;

const OTHERS = [
  { id: 'h-tidy', title: 'Tidy one surface', emoji: '🧺', category: 'household', size: 'small', timeOfDay: 'evening', lowEnergy: 'Put away one item', steps: [] },
  { id: 'h-breathe', title: 'Three slow breaths', emoji: '🫧', category: 'mindfulness', size: 'tiny', timeOfDay: 'anytime', lowEnergy: 'One slow breath', steps: [] },
];

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** What a spec may set in Settings (the rest keep their defaults). */
export interface SeedSettings {
  theme?: 'light' | 'dark';
  highContrast?: boolean;
  textScale?: 1 | 1.15 | 1.3;
  motion?: 'full' | 'reduced';
  calm?: { lowStim: boolean; fewerSurprises: boolean };
}

/** The routine save; `done` checks some of today's tasks already, `energy` sets today's energy, `settings` Settings. */
export function routineEntries({ done = [], energy, settings }: { done?: string[]; energy?: 'low' | 'okay' | 'good'; settings?: SeedSettings } = {}): Record<string, string> {
  const e = focusEntries();
  const habits = [...MORNING, ...OTHERS];
  const completions: Record<string, unknown> = {};
  // three done days behind each task (its plant is a seedling with a few leaves), and today's `done`
  for (const h of habits) {
    for (const n of [1, 2, 3]) {
      const day = addDays(TODAY, -n);
      const key = `habit:${h.id}:${day}`;
      completions[key] = { key, habitId: h.id, dateKey: day, at: `${day}T09:00:00.000Z`, xp: 5, lowEnergy: false };
    }
  }
  for (const id of done) {
    const key = `habit:${id}:${TODAY}`;
    completions[key] = { key, habitId: id, dateKey: TODAY, at: `${TODAY}T08:00:00.000Z`, xp: 5, lowEnergy: false };
  }
  e['tc.habits.v1'] = JSON.stringify({
    state: { habits: habits.map((h, i) => ({ ...h, schedule: { kind: 'daily' }, archived: false, createdAt: '2026-11-20T09:00:00.000Z', order: i })), completions, stepChecks: {}, restDays: [] },
    version: 1,
  });
  // everything shown (no introductions), so the Today sheet holds only what these specs look at
  e['tc.disclosure.v1'] = JSON.stringify({ state: { all: true }, version: 1 });
  // (asked today already, so the energy question never comes up in these specs)
  if (energy) e['tc.energy.v1'] = JSON.stringify({ state: { days: { [TODAY]: energy }, asked: TODAY, since: addDays(TODAY, -5), offered: null }, version: 1 });
  if (settings) e['tc.settings.v1'] = JSON.stringify({ state: { theme: 'light', ...settings }, version: 4 });
  return e;
}
