/**
 * World features: winter (season + hemisphere, the seasonal shelf, winter hats), garden visitors (pure
 * rules) and the "Week in bloom" bed (Monday-first day mapping).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import GardenScreen from '@/features/garden/GardenScreen';
import { VisitorBook } from '@/features/garden/VisitorBook';
import { useHabits } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { usePet } from '@/stores/petStore';
import { useSettings } from '@/stores/settingsStore';
import { gameEvents } from '@/game/core/events';
import { dateKey } from '@/utils/time';
import { hemisphereForTimeZone, seasonFor, setSeasonOverride, currentSeason } from '@/game/world/seasons';
import { CATALOG, onShelf, restingLabel } from '@/features/garden/catalog';
import { buildHat, HAT_IDS } from '@/game/pet/hats';
import { MAX_VISITORS, pickVisitors, VISITORS, visitorStatus, type VisitorInput } from '@/game/rules/visitors';
import { useVisitors } from '@/stores/visitorStore';
import { WEEK_COLORS, weekBloom, weekStartOf } from '@/game/world/weeklyBed';
import { addDays } from '@/utils/time';

describe('seasons', () => {
  it('guess the hemisphere from the IANA time zone', () => {
    for (const tz of [
      'Australia/Sydney',
      'Australia/Perth',
      'Pacific/Auckland',
      'America/Argentina/Buenos_Aires',
      'America/Santiago',
      'America/Sao_Paulo',
      'Africa/Johannesburg',
    ]) {
      expect(hemisphereForTimeZone(tz)).toBe('south');
    }
    for (const tz of ['Europe/Madrid', 'America/New_York', 'Asia/Tokyo', 'America/Mexico_City', 'Africa/Cairo', 'UTC', 'Etc/GMT+3', 'nonsense']) {
      expect(hemisphereForTimeZone(tz)).toBe('north');
    }
  });

  it('bring winter Dec 1 – end of Feb in the north and Jun 1 – Aug 31 in the south, every year', () => {
    // (2026-12-01, seasons engineer: the island now has four seasons — what was 'none' is spring, summer or autumn)
    const north = 'Europe/Madrid';
    expect(seasonFor('2026-11-30', north)).toBe('autumn');
    expect(seasonFor('2026-12-01', north)).toBe('winter');
    expect(seasonFor('2027-01-15', north)).toBe('winter');
    expect(seasonFor('2027-02-28', north)).toBe('winter');
    expect(seasonFor('2028-02-29', north)).toBe('winter');
    expect(seasonFor('2027-03-01', north)).toBe('spring');
    expect(seasonFor('2027-07-15', north)).toBe('summer');
    expect(seasonFor('2031-12-24', north)).toBe('winter'); // comes back every year
    const south = 'Australia/Melbourne';
    expect(seasonFor('2026-05-31', south)).toBe('autumn');
    expect(seasonFor('2026-06-01', south)).toBe('winter');
    expect(seasonFor('2026-08-31', south)).toBe('winter');
    expect(seasonFor('2026-09-01', south)).toBe('spring');
    expect(seasonFor('2026-12-25', south)).toBe('summer');
  });

  it('can be forced for QA (season=winter|spring|…|off) and released again', () => {
    setSeasonOverride('winter');
    expect(currentSeason(new Date('2026-07-01T12:00:00Z'))).toBe('winter');
    // 'off' shows the plain island; the calendar's season still holds (the shop follows it)
    setSeasonOverride('off');
    expect(currentSeason(new Date('2027-01-10T12:00:00Z'))).toBe('winter');
    setSeasonOverride(null);
  });
});

describe('winter shelf', () => {
  const winter = CATALOG.filter((i) => i.season === 'winter');

  it('offers two winter hats, buyable only in winter', () => {
    expect(winter.map((i) => i.id).sort()).toEqual(['hat-bobble', 'hat-earmuffs']);
    for (const item of winter) {
      expect(item.kind).toBe('hat');
      expect(item.price).toBeGreaterThan(0);
      expect(onShelf(item, 'winter')).toBe(true);
      expect(onShelf(item, 'autumn')).toBe(false);
    }
    for (const item of CATALOG.filter((i) => !i.season)) {
      expect(onShelf(item, 'autumn')).toBe(true);
      expect(onShelf(item, 'winter')).toBe(true);
    }
  });

  it('says "Returns next winter" out of season — never urgency or a countdown', () => {
    for (const item of winter) {
      const label = restingLabel(item)!;
      expect(label).toBe('Returns next winter');
      for (const text of [label, item.name, item.description]) {
        expect(text).not.toMatch(/limited|hurry|last chance|only \d|left|ends|\d+\s*(day|hour|min)/i);
      }
    }
    expect(restingLabel(CATALOG.find((i) => i.id === 'hat-beanie')!)).toBeNull();
  });

  it('builds both winter hats for every hatched form', () => {
    for (const id of ['hat-bobble', 'hat-earmuffs'] as const) {
      expect(HAT_IDS).toContain(id);
      for (let stage = 1; stage <= 5; stage += 1) {
        const hat = buildHat(id, stage);
        expect(hat).not.toBeNull();
        let meshes = 0;
        hat!.traverse((o) => {
          if ((o as { isMesh?: boolean }).isMesh) meshes += 1;
        });
        expect(meshes).toBeGreaterThan(2);
      }
    }
  });
});

const TODAY = '2026-11-29'; // a Sunday
const habits = [
  { id: 'water', category: 'hydration' as const },
  { id: 'walk', category: 'movement' as const },
  { id: 'tidy', category: 'household' as const },
  { id: 'inbox', category: 'organization' as const },
  { id: 'read', category: 'learning' as const },
];
const done = (habitId: string, daysAgo: number, lowEnergy = false) => ({ habitId, dateKey: addDays(TODAY, -daysAgo), lowEnergy });
const input = (over: Partial<VisitorInput> = {}): VisitorInput => ({
  today: TODAY,
  habits,
  completions: [],
  restDays: [],
  focusSessions: [],
  moodDays: [],
  ...over,
});

describe('garden visitors (rules)', () => {
  it('always sends the snail when nobody else qualifies, so the island is never empty', () => {
    expect(pickVisitors(input())).toEqual(['snail']);
    // one hydration day is not a pattern yet
    expect(pickVisitors(input({ completions: [done('water', 0)] }))).toEqual(['snail']);
  });

  it('maps each visitor to the user’s own pattern over the last 7 days', () => {
    const status = (over: Partial<VisitorInput>) => Object.fromEntries(visitorStatus(input(over)).map((s) => [s.id, s.qualifies]));
    expect(status({ completions: [done('water', 0), done('water', 3)] }).frog).toBe(true);
    expect(status({ completions: [done('walk', 1), done('walk', 2)] }).bunny).toBe(true);
    // tidy = organization or household habits
    expect(status({ completions: [done('tidy', 1), done('inbox', 4)] }).ladybug).toBe(true);
    expect(status({ focusSessions: [{ dateKey: TODAY, focusedMinutes: 10 }, { dateKey: TODAY, focusedMinutes: 5 }] }).owl).toBe(true);
    expect(status({ focusSessions: [{ dateKey: TODAY, focusedMinutes: 10 }, { dateKey: TODAY, focusedMinutes: 0 }] }).owl).toBe(false);
    expect(status({ restDays: [addDays(TODAY, -2)] }).hedgehog).toBe(true);
    expect(status({ moodDays: [TODAY, addDays(TODAY, -5)] }).songbird).toBe(true);
    expect(status({ moodDays: [TODAY, TODAY] }).songbird).toBe(false); // two check-ins, one day
    expect(status({ completions: [done('read', 0, true)] }).snail).toBe(true); // a slow day
    // learning habits invite nobody in particular
    expect(Object.values(status({ completions: [done('read', 0), done('read', 1)] })).filter(Boolean)).toEqual([]);
  });

  it('only counts the last 7 days (today included) and ignores habits that no longer exist', () => {
    const edge = visitorStatus(input({ completions: [done('water', 6), done('water', 7), done('ghost', 0), done('ghost', 1)] }));
    expect(edge.find((s) => s.id === 'frog')!.count).toBe(1);
    expect(pickVisitors(input({ restDays: [addDays(TODAY, -7)] }))).toEqual(['snail']);
  });

  it('shows at most three, freshest first, and is deterministic for the same day and data', () => {
    const busy = input({
      completions: [done('water', 0), done('water', 1), done('walk', 2), done('walk', 3), done('tidy', 4), done('tidy', 5)],
      restDays: [addDays(TODAY, -1)],
      moodDays: [addDays(TODAY, -2), addDays(TODAY, -6)],
      focusSessions: [{ dateKey: addDays(TODAY, -3), focusedMinutes: 15 }, { dateKey: addDays(TODAY, -4), focusedMinutes: 15 }],
    });
    const picked = pickVisitors(busy);
    expect(picked).toHaveLength(MAX_VISITORS);
    expect(picked[0]).toBe('frog'); // water today
    expect(picked[1]).toBe('hedgehog'); // rest day yesterday
    expect(pickVisitors(busy)).toEqual(picked);
    expect(new Set(picked).size).toBe(picked.length);
  });

  it('lets equally strong visitors take turns from day to day', () => {
    const sameDay = (today: string) =>
      input({
        today,
        completions: [
          { habitId: 'water', dateKey: today, lowEnergy: false },
          { habitId: 'water', dateKey: addDays(today, -1), lowEnergy: false },
          { habitId: 'walk', dateKey: today, lowEnergy: false },
          { habitId: 'walk', dateKey: addDays(today, -1), lowEnergy: false },
          { habitId: 'tidy', dateKey: today, lowEnergy: false },
          { habitId: 'tidy', dateKey: addDays(today, -1), lowEnergy: false },
          { habitId: 'read', dateKey: today, lowEnergy: true },
        ],
        moodDays: [today, addDays(today, -1)],
      });
    const seen = new Set<string>();
    for (let d = 0; d < 7; d += 1) for (const id of pickVisitors(sameDay(addDays(TODAY, d)))) seen.add(id);
    expect(seen.size).toBeGreaterThan(MAX_VISITORS);
  });

  it('describe every visitor in plain, kind words', () => {
    expect(VISITORS).toHaveLength(7);
    for (const v of VISITORS) {
      expect(v.condition.length).toBeGreaterThan(20);
      expect(v.condition).not.toMatch(/miss|streak|fail|lost|sad/i);
    }
  });

  it('remembers only the first visit of each visitor', () => {
    useVisitors.getState().reset();
    expect(useVisitors.getState().recordVisits(['frog', 'owl'], '2026-11-20')).toEqual(['frog', 'owl']);
    expect(useVisitors.getState().recordVisits(['frog', 'snail'], '2026-11-29')).toEqual(['snail']);
    expect(useVisitors.getState().firstVisits).toEqual({ frog: '2026-11-20', owl: '2026-11-20', snail: '2026-11-29' });
    useVisitors.getState().reset();
  });
});

describe('week in bloom (bed day mapping)', () => {
  beforeEach(() => setSeasonOverride(null));

  it('starts the week on Monday', () => {
    expect(weekStartOf('2026-11-29')).toBe('2026-11-23'); // Sunday → Monday before
    expect(weekStartOf('2026-11-23')).toBe('2026-11-23'); // Monday
    expect(weekStartOf('2026-11-25')).toBe('2026-11-23'); // Wednesday
    expect(weekStartOf('2027-01-01')).toBe('2026-12-28'); // across the new year
  });

  it('grows one flower per day you showed up this week, Monday first', () => {
    // last Sunday belongs to the previous week; Mon + Wed this week
    expect(weekBloom('2026-11-25', ['2026-11-22', '2026-11-23', '2026-11-25'])).toEqual([true, false, true, false, false, false, false]);
    const full = Array.from({ length: 7 }, (_, i) => addDays('2026-11-23', i));
    expect(weekBloom('2026-11-29', full)).toEqual([true, true, true, true, true, true, true]);
  });

  it('is empty again each Monday (no "missed" spots: empty days are just soil)', () => {
    const lastWeek = Array.from({ length: 7 }, (_, i) => addDays('2026-11-23', i));
    expect(weekBloom('2026-11-30', lastWeek)).toEqual([false, false, false, false, false, false, false]);
    expect(weekBloom('2026-11-30', [...lastWeek, '2026-11-30'])).toEqual([true, false, false, false, false, false, false]);
  });

  it('never blooms a day that hasn’t happened yet', () => {
    expect(weekBloom('2026-11-24', ['2026-11-24', '2026-11-27'])).toEqual([false, true, false, false, false, false, false]);
  });

  it('gives every day its own cozy colour', () => {
    expect(WEEK_COLORS).toHaveLength(7);
    expect(new Set(WEEK_COLORS).size).toBe(7);
  });
});

describe('screens', () => {
  beforeAll(() => {
    (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  });
  beforeEach(() => {
    localStorage.clear();
    gameEvents.clear();
    useProgress.getState().reset();
    useHabits.getState().reset();
    useVisitors.getState().reset();
    usePet.setState({ owned: ['env-meadow', 'decor-lanterns'], equippedHat: null });
  });
  afterEach(() => {
    cleanup();
    setSeasonOverride(null);
  });

  // journal track (flavor pass): the Garden is the Island screen, its Wardrobe at /island/wardrobe (a lazy chunk)
  const garden = async () => {
    render(createElement(MemoryRouter, { initialEntries: ['/island/wardrobe'] }, createElement(GardenScreen)));
    await screen.findByRole('heading', { name: 'Hats' }, { timeout: 5000 });
  };

  // Hidden until earned (journal track): a seasonal hat you don't have isn't on the shelf out of its season (one plain
  // line says seasonal hats come back); in its season it is sold like any other.
  it('the Wardrobe leaves winter hats out of season and sells them in winter', async () => {
    useProgress.setState({ dew: 100 });
    setSeasonOverride('summer');
    await garden();
    expect(screen.queryByRole('button', { name: /Snowflake bobble hat/ })).toBeNull();
    expect(screen.getByText(/Seasonal hats come back in their own season\./)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/limited|Returns next/i);
    cleanup();
    setSeasonOverride('winter');
    await garden();
    const open = screen.getByRole('button', { name: /Snowflake bobble hat/ });
    expect(open).toHaveTextContent('45');
    fireEvent.click(open);
    expect(screen.getByRole('button', { name: /Unlock for 45/ })).toBeInTheDocument();
  });

  it('an owned winter hat stays wearable all year', async () => {
    usePet.setState({ owned: ['env-meadow', 'decor-lanterns', 'hat-earmuffs'], equippedHat: null });
    setSeasonOverride('summer');
    await garden();
    const card = screen.getByRole('button', { name: /Cloud earmuffs/ });
    expect(card).toHaveTextContent('Owned');
    fireEvent.click(card);
    expect(usePet.getState().equippedHat).toBe('hat-earmuffs');
  });

  // journal track (flavor pass): the Visitors page shows only visitors met (no silhouettes, no "???"), and one plain
  // line says what brings the others
  it('the Visitors page lists the visitors met, records who is visiting, and says what brings the others', () => {
    useProgress.getState().hatch();
    const s = useSettings.getState();
    const today = dateKey(new Date(), s.timeZone, s.dayStartHour);
    const water = useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    for (const d of [today, addDays(today, -1)]) {
      useHabits.getState().setCompletion(`habit:${water.id}:${d}`, { key: `habit:${water.id}:${d}`, habitId: water.id, dateKey: d, at: `${d}T08:00:00.000Z`, xp: 5, lowEnergy: false });
    }
    render(createElement(VisitorBook));
    expect(useVisitors.getState().firstVisits.frog).toBe(today);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(within(items[0]!).getByText('Frog')).toBeInTheDocument();
    expect(within(items[0]!).getByText('Here today')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\?\?\?|Not met yet/);
    // what brings the others, in plain words (no names, no silhouettes)
    expect(screen.getByText('Others come by when your week has focus sessions, a rest day, mood check-ins, moving your body, tidying or tiny versions.')).toBeInTheDocument();
    // tap a visitor: what brings it, and the day it first came
    fireEvent.click(screen.getByRole('button', { name: /^Frog, here today/ }));
    expect(screen.getByRole('alertdialog', { name: 'Frog' })).toHaveTextContent(/Hops over when you’ve had some water/);
  });
});
