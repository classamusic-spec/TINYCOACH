/**
 * The phone's island note reads the same weather the island shows (b7 lead, at merge; rewritten after the audit so it
 * goes through the real wiring): `currentPlan()` takes the save's seed, the time zone (its hemisphere) and "Seasons on
 * the island" from the stores, as `weatherOn()` does for the sky. A snow note comes only in the island's own winter,
 * and never on a plain island. Real weather rules here (native-island-notes.test.ts mocks the sky to test the note).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: vi.fn(async () => ({ display: 'granted' })),
    requestPermissions: vi.fn(async () => ({ display: 'granted' })),
    getPending: vi.fn(async () => ({ notifications: [] })),
    schedule: vi.fn(async () => ({ notifications: [] })),
    cancel: vi.fn(async () => undefined),
    addListener: vi.fn(async () => ({ remove: async () => undefined })),
    createChannel: vi.fn(async () => undefined),
  },
}));

import { ISLAND_NOTE_LINES } from '@/features/home/lines/notifications';
import { currentPlan } from '@/native/reminders/scheduler';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { useSettings } from '@/stores/settingsStore';

const SNOW = new Set<string>(ISLAND_NOTE_LINES.snow);

/** The months (1–12) of every snow note the phone would plan over a year, a week's plan at a time. */
function snowMonths(timeZone: string, seasons: boolean): number[] {
  useSettings.getState().set({ timeZone });
  useSeasons.setState({ island: seasons });
  const months: number[] = [];
  const seen = new Set<string>();
  for (let w = 0; w < 53; w += 1) {
    const now = Date.parse('2026-01-01T12:00:00Z') + w * 7 * 86_400_000;
    for (const r of currentPlan(now)) {
      if (r.kind !== 'island' || seen.has(r.day)) continue;
      seen.add(r.day);
      if (SNOW.has(r.body)) months.push(Number(r.day.slice(5, 7)));
    }
  }
  return months;
}

beforeEach(() => {
  localStorage.clear();
  useSettings.getState().reset();
  useSettings.getState().setNotifications({ enabled: true, habitReminders: false, dailyCheckin: false, mailbox: false, island: true });
  useProfile.setState({ onboarded: true, petName: 'Pip' });
  useHabits.setState({ habits: [], completions: {}, restDays: [] });
  useExpeditions.setState({ current: null });
  useProgress.setState({ sunbeam: {}, deckSeed: 'agree-seed-7' });
});

describe('the island note and the island agree (through the real plan)', () => {
  it('a northern island hears of snow only in its winter', () => {
    const months = snowMonths('Europe/Madrid', true);
    expect(months.length).toBeGreaterThan(0);
    for (const m of months) expect([12, 1, 2]).toContain(m);
  });

  it('a southern island hears of snow only in its winter (June to August)', () => {
    const months = snowMonths('Australia/Sydney', true);
    expect(months.length).toBeGreaterThan(0);
    for (const m of months) expect([6, 7, 8]).toContain(m);
  });

  it('a plain island (seasons off) never hears of snow', () => {
    expect(snowMonths('Europe/Madrid', false)).toEqual([]);
  });
});
