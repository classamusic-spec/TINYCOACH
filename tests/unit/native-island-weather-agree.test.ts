/**
 * The phone's island note reads the same weather the island shows (b7 lead, at merge): the same seed, the island's
 * hemisphere from the time zone, and "Seasons on the island". Real weather rules here (native-island-notes.test.ts
 * mocks the sky to test the note itself).
 */
import { describe, expect, it } from 'vitest';
import { islandNews, planReminders, type PlanInput } from '@/native/reminders/plan';
import { islandWeather } from '@/game/rules/weather';
import { addDays, type DateKey } from '@/utils/time';

const SEED = 'agree-seed-7';
const YEAR: DateKey[] = Array.from({ length: 366 }, (_, i) => addDays('2026-01-01', i));

describe('the island note and the island agree', () => {
  it('news is always the weather the island shows that day, for each hemisphere and with seasons off', () => {
    for (const opts of [{ timeZone: 'America/New_York', seasons: true }, { timeZone: 'Australia/Sydney', seasons: true }, { timeZone: 'Europe/Madrid', seasons: false }]) {
      let news = 0;
      for (const day of YEAR) {
        const n = islandNews(day, SEED, opts);
        if (!n) continue;
        news += 1;
        expect(n.kind, `${opts.timeZone} ${day}`).toBe(islandWeather(day, SEED, opts).kind);
        if (!opts.seasons) expect(n.kind, day).not.toBe('snow');
      }
      expect(news, opts.timeZone).toBeGreaterThan(0);
    }
  });

  it('a southern garden never hears of snow in its summer; a plain island never hears of snow at all', () => {
    const southernSummer = YEAR.filter((d) => ['12', '01', '02'].includes(d.slice(5, 7)));
    for (const day of southernSummer) expect(islandNews(day, SEED, { timeZone: 'Australia/Sydney', seasons: true })?.kind).not.toBe('snow');
    const base: PlanInput = {
      now: Date.parse('2026-12-20T09:00:00Z'),
      timeZone: 'Europe/Madrid',
      dayStartHour: 0,
      prefs: { enabled: true, habitReminders: false, dailyCheckin: false, mailbox: false, island: true, reminderTime: '09:00', quietStart: '21:30', quietEnd: '06:00', maxPerDay: 2 },
      habits: [],
      completions: {},
      restDays: [],
      stepsToday: 0,
      trip: null,
      sleep: { bedtimeHour: 22, wakeHour: 7 },
      petName: 'Mallow',
      weatherSeed: SEED,
      weatherSeasons: false,
      days: 14,
    };
    for (let w = 0; w < 52; w += 1) {
      const plan = planReminders({ ...base, now: Date.parse('2026-01-01T09:00:00Z') + w * 7 * 86_400_000 });
      for (const r of plan) if (r.kind === 'island') expect(r.body.toLowerCase()).not.toMatch(/snow/);
    }
  });
});
