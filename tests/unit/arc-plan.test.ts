/**
 * Arc batch (retention 7): the first year, month by month, for someone who shows up about five days a week
 * (Monday to Friday), run through the real rules: forms (evolution.ts), islets (islets.ts), the seasons' postcard
 * sets (postcards.ts), finds and the seasons' finds (finds.ts), habit plants (rooted.ts: one habit done on every day
 * showed up) and the monthly recap. Every month from the second to the twelfth has something new besides the recap,
 * whatever month someone starts in. `planRows()` also prints the table that goes in the arc NOTES.
 */
import { describe, expect, it } from 'vitest';
import { STAGES, stageForDays } from '@/game/rules/evolution';
import { ISLET_DAYS } from '@/game/rules/islets';
import { nextPostcardId, openSeasonalSets, postcardSet, SEASONAL_SETS } from '@/game/rules/postcards';
import { awardFinds, emptyFinds, findById, openCabinet, type FindsData, type TripRecord } from '@/game/rules/finds';
import { BLOOM_DAYS, ROOT_DAYS } from '@/game/rules/rooted';
import { seasonFor } from '@/game/world/seasons';
import { addDays } from '@/utils/time';

const ZONE = 'Europe/London';
const SEED = 'plan-seed';

interface Month {
  n: number;
  headlines: string[];
}

/** One year of use from `start` (the hatch day), showing up Monday to Friday (and on the hatch day). */
function simulate(start: string, months = 12): Month[] {
  const out: Month[] = Array.from({ length: months }, (_, i) => ({ n: i + 1, headlines: [] }));
  const monthOf = (day: string) => Math.floor((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / (30.44 * 86_400_000));
  const add = (day: string, what: string) => {
    const m = monthOf(day);
    if (m >= 0 && m < months && !out[m]!.headlines.includes(what)) out[m]!.headlines.push(what);
  };
  const showed: string[] = [];
  let stage = 1;
  const postcards: string[] = [];
  let finds: FindsData = openCabinet(emptyFinds(), 0, 0);
  const openedSets = new Set<string>();
  for (let i = 0; i < months * 31; i += 1) {
    const day = addDays(start, i);
    const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
    if (i > 0 && (dow === 0 || dow === 6)) continue;
    showed.push(day);
    const n = showed.length;
    // forms, one at a time
    while (stageForDays(n) > stage) {
      stage += 1;
      add(day, STAGES[stage]!.name);
    }
    // an islet drifts close on the next day showed up after its threshold
    const islet = ISLET_DAYS.indexOf(n - 1);
    if (islet >= 0) add(day, `islet ${islet + 1}`);
    // a postcard on every day showed up (the day's plan done); a season's set the first time it opens
    const season = seasonFor(day, ZONE);
    for (const id of openSeasonalSets(postcards, { season, days: n })) {
      if (!openedSets.has(id)) {
        openedSets.add(id);
        add(day, `${postcardSet(id)!.name.toLowerCase()} postcards`);
      }
    }
    postcards.push(nextPostcardId(postcards, SEED, stage, { season, days: n }));
    // a trip packed on every day showed up from the second, told on the next one
    if (n >= 3) {
      // (only the new trip: an earlier one has brought its find or never will — the rule is idempotent by trip)
      const trip: TripRecord = { id: `trip-${n - 1}`, kind: 'trip', tripNumber: n - 1, toldAt: Date.parse(`${day}T18:00:00Z`) };
      const before = finds.found.length;
      finds = awardFinds(finds, [trip], SEED, (ms) => new Date(ms).toISOString().slice(0, 10), (d) => seasonFor(d, ZONE));
      for (const f of finds.found.slice(before)) add(day, findById(f.id)!.season ? `${findById(f.id)!.season} find` : 'finds');
    }
    // a habit done on every day showed up: rooted at 21, in bloom at 66
    if (n === ROOT_DAYS) add(day, 'a plant takes root');
    if (n === BLOOM_DAYS) add(day, 'a plant blooms');
  }
  // the monthly recap from the second month on (a new calendar month that looks back on one with days in it)
  for (let m = 1; m < months; m += 1) out[m]!.headlines.push('recap');
  return out;
}

/** The plan table for a start day (for the NOTES): month, then what is new in it. */
export function planRows(start: string): string[] {
  return simulate(start).map((m) => `| ${m.n} | ${m.headlines.filter((h) => h !== 'finds' || m.n <= 2).join(', ')} |`);
}

describe('the first year, month by month (shows up about five days a week)', () => {
  it('every month from the 2nd to the 12th has something new besides the recap, for every start month', () => {
    const empty: string[] = [];
    for (let month = 1; month <= 12; month += 1) {
      for (const day of ['01', '15']) {
        const start = `2026-${String(month).padStart(2, '0')}-${day}`;
        for (const m of simulate(start).slice(1)) {
          if (m.headlines.filter((h) => h !== 'recap').length === 0) empty.push(`${start}: month ${m.n}`);
        }
      }
    }
    expect(empty).toEqual([]);
  });

  it('the forms take the year: Budling in the first month, Blossom in the second, Starbloom by the sixth, Prism Guardian after the twelfth', () => {
    for (const start of ['2026-12-01', '2027-03-15', '2027-07-01']) {
      const months = simulate(start, 15);
      const when = (name: string) => months.find((m) => m.headlines.includes(name))?.n;
      expect(when('Budling'), start).toBe(1);
      expect(when('Blossom'), start).toBe(2);
      expect(when('Starbloom'), start).toBeLessThanOrEqual(6);
      expect(when('Prism Guardian'), start).toBeGreaterThan(12);
      // every islet arrives inside the first year
      expect(months.slice(0, 12).flatMap((m) => m.headlines).filter((h) => h.startsWith('islet'))).toHaveLength(6);
      // and every season brings its own postcard set in the first year
      expect(SEASONAL_SETS.every((s) => months.slice(0, 12).some((m) => m.headlines.includes(`${s.name.toLowerCase()} postcards`))), start).toBe(true);
    }
  });

  it('prints the plan for someone starting on 1 December (arc NOTES)', () => {
    const rows = planRows('2026-12-01');
    expect(rows).toHaveLength(12);
    console.log(['| Month | New |', '|---|---|', ...rows].join('\n'));
  });
});
