/**
 * Data audit 2026-11-30 — time:
 * - the time zone is kept only when the person picks one; otherwise the device's zone is read when it's needed
 *   (bug 4: changing any setting used to pin the zone, so New York → Tokyo showed yesterday and a night sky);
 * - "My day starts at" is a wall-clock hour, also on DST days (bug 12);
 * - a habit made in the evening west of UTC was "made tomorrow" on its own heatmap (bug 13).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dateKey, isValidTimeZone, weekdayOf } from '@/utils/time';
import { heatmap } from '@/features/habits/habitInsights';
import type { Habit } from '@/stores/habitStore';
import realDemo from './fixtures/saves/demo-400cd95.json';

const realIntl = Intl.DateTimeFormat.prototype.resolvedOptions;
/** Pretend this device is set to `zone`. */
function deviceIn(zone: string) {
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function resolvedOptions(this: Intl.DateTimeFormat) {
    return { ...realIntl.call(this), timeZone: zone };
  });
}

const savedSettings = () => JSON.parse(localStorage.getItem('tc.settings.v1') ?? 'null') as { state: Record<string, unknown>; version: number };

afterEach(() => vi.restoreAllMocks());

describe('the time zone follows the device unless one is picked (bug 4)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it('changing a setting never pins the zone; the device zone is read when needed', async () => {
    deviceIn('America/New_York');
    const { useSettings, refreshDeviceTimeZone } = await import('@/stores/settingsStore');
    const { todayKey } = await import('@/game/services/progression');
    useSettings.getState().set({ theme: 'dark' });
    expect(savedSettings().state.timeZone).toBeNull();
    expect(savedSettings().version).toBe(4); // v3 (2026-12-01): the Today reminder card counts its days; v4: Calm mode
    expect(useSettings.getState().timeZone).toBe('America/New_York');
    const at = new Date('2026-12-02T03:30:00Z'); // Tue 22:30 in New York, Wed 12:30 in Tokyo
    expect(todayKey(at)).toBe('2026-12-01');
    // Same device, now in Tokyo: today is Wednesday at once, and the store's zone follows on the next look.
    deviceIn('Asia/Tokyo');
    expect(todayKey(at)).toBe('2026-12-02');
    refreshDeviceTimeZone();
    expect(useSettings.getState().timeZone).toBe('Asia/Tokyo');
  });

  it('a theme changed in New York, opened in Tokyo: Wednesday, not yesterday (the audit’s repro)', async () => {
    deviceIn('America/New_York');
    let mod = await import('@/stores/settingsStore');
    mod.useSettings.getState().set({ theme: 'dark' });
    const raw = localStorage.getItem('tc.settings.v1')!;
    vi.resetModules();
    localStorage.clear();
    localStorage.setItem('tc.settings.v1', raw);
    deviceIn('Asia/Tokyo');
    mod = await import('@/stores/settingsStore');
    const { todayKey } = await import('@/game/services/progression');
    expect(mod.useSettings.getState()).toMatchObject({ theme: 'dark', timeZone: 'Asia/Tokyo', chosenTimeZone: null });
    expect(todayKey(new Date('2026-12-02T03:30:00Z'))).toBe('2026-12-02');
  });

  it('a picked zone stays put wherever the device goes; picking null (or the device’s own zone) follows the device again', async () => {
    deviceIn('America/New_York');
    const { useSettings, refreshDeviceTimeZone } = await import('@/stores/settingsStore');
    useSettings.getState().set({ timeZone: 'Europe/Paris' });
    expect(useSettings.getState()).toMatchObject({ timeZone: 'Europe/Paris', chosenTimeZone: 'Europe/Paris' });
    expect(savedSettings().state.timeZone).toBe('Europe/Paris');
    deviceIn('Asia/Tokyo');
    refreshDeviceTimeZone();
    expect(useSettings.getState().timeZone).toBe('Europe/Paris');
    useSettings.getState().set({ timeZone: null });
    expect(useSettings.getState()).toMatchObject({ timeZone: 'Asia/Tokyo', chosenTimeZone: null });
    useSettings.getState().set({ timeZone: 'Europe/Paris' });
    useSettings.getState().set({ timeZone: 'Asia/Tokyo' }); // the device's own zone: "my local time"
    expect(useSettings.getState().chosenTimeZone).toBeNull();
    useSettings.getState().set({ timeZone: 'Mars/Olympus_Mons' }); // not a zone: ignored
    expect(useSettings.getState().timeZone).toBe('Asia/Tokyo');
  });

  describe('saves from before (v1 kept whatever zone was detected first)', () => {
    const v1 = (timeZone: unknown) =>
      localStorage.setItem('tc.settings.v1', JSON.stringify({ state: { theme: 'light', timeZone, dayStartHour: 2, bedtimeHour: 23 }, version: 1 }));

    it('a zone equal to this device’s means "follow the device" (it can’t be told apart from a pick)', async () => {
      v1('America/New_York');
      deviceIn('America/New_York');
      const { useSettings } = await import('@/stores/settingsStore');
      expect(useSettings.getState()).toMatchObject({ chosenTimeZone: null, timeZone: 'America/New_York', theme: 'light', dayStartHour: 2, bedtimeHour: 23 });
      expect(savedSettings()).toMatchObject({ version: 4, state: { timeZone: null } });
    });

    it('a different zone is kept (it may have been picked) until the device is back in it, then the device leads', async () => {
      v1('Europe/Paris');
      deviceIn('America/New_York');
      const { useSettings, refreshDeviceTimeZone } = await import('@/stores/settingsStore');
      expect(useSettings.getState()).toMatchObject({ chosenTimeZone: 'Europe/Paris', timeZone: 'Europe/Paris', timeZoneInherited: true });
      deviceIn('Europe/Paris');
      refreshDeviceTimeZone();
      expect(useSettings.getState()).toMatchObject({ chosenTimeZone: null, timeZone: 'Europe/Paris', timeZoneInherited: false });
      deviceIn('Asia/Tokyo');
      refreshDeviceTimeZone();
      expect(useSettings.getState().timeZone).toBe('Asia/Tokyo');
    });

    it('a zone picked after the update is never released', async () => {
      v1('Europe/Paris');
      deviceIn('America/New_York');
      const { useSettings, refreshDeviceTimeZone } = await import('@/stores/settingsStore');
      useSettings.getState().set({ timeZone: 'Asia/Tokyo' });
      deviceIn('Asia/Tokyo');
      refreshDeviceTimeZone();
      deviceIn('Europe/Paris');
      refreshDeviceTimeZone();
      // Picking Tokyo while the device was in New York is a real choice: it stays.
      expect(useSettings.getState()).toMatchObject({ chosenTimeZone: 'Asia/Tokyo', timeZone: 'Asia/Tokyo' });
    });

    it('a zone that isn’t one (hand-edited) follows the device', async () => {
      v1('Mars/Olympus_Mons');
      deviceIn('America/New_York');
      const { useSettings } = await import('@/stores/settingsStore');
      expect(useSettings.getState()).toMatchObject({ chosenTimeZone: null, timeZone: 'America/New_York' });
    });

    it('a real v1 save (captured from the app before this change) keeps every setting', async () => {
      localStorage.setItem('tc.settings.v1', (realDemo as Record<string, string>)['tc.settings.v1']!);
      const before = JSON.parse((realDemo as Record<string, string>)['tc.settings.v1']!) as { state: Record<string, unknown>; version: number };
      expect(before.version).toBe(1);
      deviceIn(before.state.timeZone as string);
      const { useSettings } = await import('@/stores/settingsStore');
      const s = useSettings.getState();
      expect(s).toMatchObject({ theme: before.state.theme, textScale: before.state.textScale, dayStartHour: before.state.dayStartHour, chosenTimeZone: null });
      expect(s.sound).toEqual(before.state.sound);
      expect(s.notifications).toEqual(before.state.notifications);
    });
  });
});

describe('"My day starts at" across DST (bug 12)', () => {
  const ny = 'America/New_York';
  const at = (iso: string) => new Date(iso);

  it('an ordinary day: 03:59 is yesterday, 04:00 is today', () => {
    expect(dateKey(at('2027-03-10T03:59:00-05:00'), ny, 4)).toBe('2027-03-09');
    expect(dateKey(at('2027-03-10T04:00:00-05:00'), ny, 4)).toBe('2027-03-10');
  });

  it('spring forward (Sun 14 Mar 2027): the day starts at 04:00 EDT, not 05:00', () => {
    expect(dateKey(at('2027-03-14T03:59:00-04:00'), ny, 4)).toBe('2027-03-13');
    expect(dateKey(at('2027-03-14T04:00:00-04:00'), ny, 4)).toBe('2027-03-14');
    expect(dateKey(at('2027-03-14T04:30:00-04:00'), ny, 4)).toBe('2027-03-14');
  });

  it('fall back (Sun 7 Nov 2027): the day starts at 04:00 EST, not 03:00', () => {
    expect(dateKey(at('2027-11-07T03:00:00-05:00'), ny, 4)).toBe('2027-11-06');
    expect(dateKey(at('2027-11-07T03:30:00-05:00'), ny, 4)).toBe('2027-11-06');
    expect(dateKey(at('2027-11-07T04:00:00-05:00'), ny, 4)).toBe('2027-11-07');
  });

  it('midnight starts and weekdays agree with the day key', () => {
    expect(dateKey(at('2027-03-14T00:30:00-05:00'), ny, 0)).toBe('2027-03-14');
    expect(dateKey(at('2027-01-01T00:30:00-05:00'), ny, 2)).toBe('2026-12-31');
    expect(weekdayOf(at('2027-03-14T04:30:00-04:00'), ny, 4)).toBe(0); // Sunday
    expect(weekdayOf(at('2027-03-14T03:30:00-04:00'), ny, 4)).toBe(6); // still Saturday
    expect(weekdayOf(at('2027-01-01T00:30:00-05:00'), ny, 2)).toBe(4); // Thursday 31 Dec
  });

  it('checks zone names', () => {
    expect(isValidTimeZone('Asia/Tokyo')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
  });
});

describe('heatmap: the day a habit was made is a local day (bug 13)', () => {
  const habit = (createdAt: string): Habit => ({
    id: 'h1',
    title: 'Evening stretch',
    emoji: '🙆',
    category: 'movement',
    size: 'small',
    timeOfDay: 'evening',
    schedule: { kind: 'daily' },
    steps: [],
    archived: false,
    createdAt,
    order: 0,
  });

  it('made at 21:30 in New York (02:30 UTC the next day): today is open, not "before it was made"', () => {
    const cols = heatmap(habit('2026-12-02T02:30:00.000Z'), {}, '2026-12-01', 2, { timeZone: 'America/New_York', dayStartHour: 0 });
    const cells = cols.flatMap((c) => c.cells);
    const today = cells.find((c) => c.isToday)!;
    expect(today.day).toBe('2026-12-01');
    expect(today.state).toBe('open');
    expect(cells.find((c) => c.day === '2026-11-30')!.state).toBe('before');
  });

  it('a night owl’s 1 AM habit belongs to the day before (day starts at 4)', () => {
    const cols = heatmap(habit('2026-12-02T06:00:00.000Z'), {}, '2026-12-01', 2, { timeZone: 'America/New_York', dayStartHour: 4 });
    expect(cols.flatMap((c) => c.cells).find((c) => c.isToday)!.state).toBe('open');
  });

  it('a garbled creation date never hides days', () => {
    const cols = heatmap(habit('not a date'), {}, '2026-12-01', 2, { timeZone: 'UTC', dayStartHour: 0 });
    expect(cols.flatMap((c) => c.cells).filter((c) => c.state === 'before')).toHaveLength(0);
  });
});
