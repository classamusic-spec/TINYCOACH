/**
 * Moments (retention batch, 2026-12-01): pure rules and saved shapes.
 * - returns on any rhythm: 2–13 days a hello and the weekly gift, 14+ a fresh start at most every 30 days;
 * - the pressed-flower gift: fixed order, one per gift, never more for a longer break;
 * - collections, anniversaries and the morning wake (rules/moments.ts);
 * - Our year (features/memories/year.ts): counts of what happened, never of what didn't;
 * - stores: profile v2, settings v3, visitors v2 (greeted), the moments store, the ledger's moment facts.
 */
import { describe, expect, it } from 'vitest';
import demo from './fixtures/saves/demo-400cd95.json';
import { FRESH_START_EVERY, FRESH_START_GAP, returnKind, WEEKLY_RHYTHM_GAP, welcomeGiftDue } from '@/features/memories/recap';
import { MONTHS_FROM_DAY, yearSummary, yearTitle, type YearInput } from '@/features/memories/year';
import { isPressedFlowerId, nextPressedFlower, PRESSED_FLOWERS } from '@/game/rules/pressedFlowers';
import { PRESSED_FLOWER_SPECS, pressedFlowerName, pressedFlowerNote } from '@/design-system/stickers/pressedFlowers';
import {
  ANNIVERSARIES,
  COLLECTION_KEYS,
  collectionMoment,
  completeCollections,
  daysTogether,
  dueAnniversary,
  morningWakeDue,
  revealedKeepsakes,
} from '@/game/rules/moments';
import { POSTCARD_SETS, POSTCARDS } from '@/game/rules/postcards';
import { KEEPSAKES } from '@/game/rules/expeditionStories';
import { isBedtime } from '@/game/rules/care';
import { normalizeProfile, PROFILE_PERSIST, useProfile } from '@/stores/profileStore';
import { CALENDAR_NUDGE_DAYS, migrateSettings, normalizeSettings, SETTINGS_PERSIST } from '@/stores/settingsStore';
import { migrateVisitors, normalizeVisitors, VISITORS_PERSIST, useVisitors } from '@/stores/visitorStore';
import { MOMENTS_PERSIST, normalizeMoments, useMoments } from '@/stores/momentsStore';
import { emptyDay, emptyLedger, normalizeLedger, type MetricsLedger } from '@/stores/metricsStore';
import { recordMoment } from '@/game/services/loopMetrics';
import { momentFacts } from '@/features/studio/momentFacts';
import { ALL_MOMENT_LINES, ANNIVERSARY_COPY, VISITOR_AGAIN, VISITOR_FIRST } from '@/features/home/lines/moments';
import { REMINDER_LINES } from '@/features/settings/reminderIcs';
import { VISITOR_IDS } from '@/game/rules/visitors';
import { addDays, localHour } from '@/utils/time';

const NY = 'America/New_York';
/** A New York wall-clock time in December (EST, UTC-5). */
const ny = (day: string, h: number, m = 0) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), h + 5, m);

describe('returns on any rhythm', () => {
  it('2–13 days away are a hello; 14+ a fresh start, at most once every 30 days', () => {
    expect([WEEKLY_RHYTHM_GAP, FRESH_START_GAP, FRESH_START_EVERY]).toEqual([7, 14, 30]);
    expect(returnKind(1, '2026-12-09', null)).toBe('none');
    expect(returnKind(2, '2026-12-09', null)).toBe('hello');
    expect(returnKind(9, '2026-12-09', null)).toBe('hello'); // a weekly rhythm is never a lapse
    expect(returnKind(13, '2026-12-09', null)).toBe('hello');
    expect(returnKind(14, '2026-12-09', null)).toBe('fresh');
    expect(returnKind(40, '2026-12-09', '2026-11-20')).toBe('hello'); // asked 19 days ago: the gentle path
    expect(returnKind(40, '2026-12-09', '2026-11-09')).toBe('fresh'); // 30 days later it may ask again
  });

  it('the gift: after 2+ days, at most once a week, never more for longer away', () => {
    expect(welcomeGiftDue(1, '2026-12-09', null)).toBe(false);
    expect(welcomeGiftDue(2, '2026-12-09', null)).toBe(true);
    expect(welcomeGiftDue(3, '2026-12-09', '2026-12-04')).toBe(false);
    expect(welcomeGiftDue(3, '2026-12-09', '2026-12-02')).toBe(true);
  });
});

describe('pressed flowers', () => {
  it('come in a fixed order, the same for everyone, and start again after the last', () => {
    expect(PRESSED_FLOWERS).toHaveLength(16);
    expect(new Set(PRESSED_FLOWERS).size).toBe(16);
    expect(nextPressedFlower(0)).toBe('forget-me-not');
    expect(nextPressedFlower(1)).toBe('daisy');
    expect(nextPressedFlower(16)).toBe('forget-me-not');
    expect(nextPressedFlower(-3)).toBe('forget-me-not');
    expect(isPressedFlowerId('violet')).toBe(true);
    expect(isPressedFlowerId('rose-gold')).toBe(false);
  });

  it('every flower is drawn, named and has its little note (no odds, no rarity words)', () => {
    for (const id of PRESSED_FLOWERS) {
      expect(PRESSED_FLOWER_SPECS[id]).toBeTruthy();
      expect(pressedFlowerName(id).length).toBeGreaterThan(3);
      expect(pressedFlowerNote(id).length).toBeGreaterThan(10);
      expect(pressedFlowerNote(id)).not.toMatch(/rare|lucky|limited|miss|away|days/i);
    }
  });

  it('one flower a day at most, pressed into the profile', () => {
    useProfile.getState().reset();
    expect(useProfile.getState().pressFlower('2026-12-01')).toBe('forget-me-not');
    expect(useProfile.getState().pressFlower('2026-12-01')).toBe('forget-me-not');
    expect(useProfile.getState().pressFlower('2026-12-09')).toBe('daisy');
    expect(useProfile.getState().pressedFlowers).toEqual([
      { id: 'forget-me-not', day: '2026-12-01' },
      { id: 'daisy', day: '2026-12-09' },
    ]);
    useProfile.getState().reset();
  });
});

describe('collections', () => {
  const ids = (set: string) => POSTCARDS.filter((p) => p.set === set).map((p) => p.id);

  it('a set, the whole album and the keepsake shelf, each when complete', () => {
    expect(COLLECTION_KEYS).toEqual([...POSTCARD_SETS.map((s) => s.id), 'album', 'shelf']);
    expect(completeCollections(ids('pond').slice(1), [], KEEPSAKES)).toEqual([]);
    expect(completeCollections(ids('pond'), [], KEEPSAKES)).toEqual(['pond']);
    // (arc batch: the album is every set, the seasons' four included)
    expect(completeCollections(POSTCARDS.map((p) => p.id), [], KEEPSAKES)).toEqual(POSTCARD_SETS.filter((s) => !s.season).map((s) => s.id));
    expect(completeCollections(POSTCARD_SETS.flatMap((s) => s.cardIds), [], KEEPSAKES)).toEqual([...POSTCARD_SETS.map((s) => s.id), 'album']);
    expect(completeCollections([], KEEPSAKES.map((k) => k.id), KEEPSAKES)).toEqual(['shelf']);
    expect(completeCollections([], [], [])).toEqual([]); // no keepsakes known: never "full"
  });

  it('a keepsake in a story not told yet is not on the shelf yet', () => {
    const finds = [
      { id: 'ks-a', expeditionId: 'trip-1' },
      { id: 'ks-b', expeditionId: 'trip-2' },
    ];
    expect(revealedKeepsakes(finds, [{ id: 'trip-2' }])).toEqual(['ks-a']);
    expect(revealedKeepsakes(finds, [])).toEqual(['ks-a', 'ks-b']);
  });

  it('one moment at a time: the album leads its last set; the shelf has its own; celebrated ones never again', () => {
    expect(collectionMoment(['pond'], [])).toEqual({ lead: 'pond', keys: ['pond'] });
    expect(collectionMoment(['meadow', 'prism', 'album'], ['meadow'])).toEqual({ lead: 'album', keys: ['prism', 'album'] });
    expect(collectionMoment(['pond', 'shelf'], [])).toEqual({ lead: 'pond', keys: ['pond'] });
    expect(collectionMoment(['pond', 'shelf'], ['pond'])).toEqual({ lead: 'shelf', keys: ['shelf'] });
    expect(collectionMoment(['pond'], ['pond'])).toBeNull();
  });
});

describe('anniversaries', () => {
  it('count days together like the memory lines (hatch day = day 1)', () => {
    expect(daysTogether('2026-12-09', '2026-12-09')).toBe(1);
    expect(daysTogether('2027-01-27', '2026-12-09')).toBe(50);
    expect(daysTogether('2026-12-09', null)).toBeNull();
  });

  it('show each once, on or after the day; past several, only the latest', () => {
    expect(ANNIVERSARIES).toEqual([50, 100, 200, 365]);
    expect(dueAnniversary(49, [])).toBeNull();
    expect(dueAnniversary(50, [])).toBe(50);
    expect(dueAnniversary(53, [])).toBe(50); // the first visit after the day
    expect(dueAnniversary(53, [50])).toBeNull();
    expect(dueAnniversary(210, [50])).toBe(200); // 100 passed quietly
    expect(dueAnniversary(210, [200])).toBeNull();
    expect(dueAnniversary(400, [50, 100, 200])).toBe(365);
    expect(dueAnniversary(null, [])).toBeNull();
  });

  it('the store remembers them, and earlier ones go quietly with a later one', () => {
    useMoments.getState().reset();
    useMoments.getState().markAnniversary(200);
    expect(useMoments.getState().anniversaries).toEqual([50, 100, 200]);
    useMoments.getState().markCelebrated(['pond', 'pond', 'album']);
    expect(useMoments.getState().celebrated).toEqual(['pond', 'album']);
    useMoments.getState().reset();
  });
});

describe('the morning wake', () => {
  const at = (now: number, tuckedAt: number | null, asleep = true, sleep = { bedtimeHour: 22, wakeHour: 7 }) =>
    morningWakeDue({
      asleep,
      tuckedAt,
      now,
      timeZone: NY,
      wakeHour: sleep.wakeHour,
      bedtime: isBedtime(localHour(new Date(now), NY), sleep.bedtimeHour, sleep.wakeHour),
    });

  it('after a night’s tuck-in: wakes on the first visit after the wake-up hour, never inside bedtime', () => {
    const tuck = ny('2026-12-08', 22, 30);
    expect(at(ny('2026-12-09', 6, 30), tuck)).toBe(false); // still bedtime
    expect(at(ny('2026-12-09', 8, 30), tuck)).toBe(true); // the audit's 08:30 "Good morning!"
    expect(at(ny('2026-12-10', 15, 0), tuck)).toBe(true); // came back a day later
    expect(at(ny('2026-12-09', 8, 30), tuck, false)).toBe(false); // already awake
  });

  it('a small-hours tuck-in wakes the same morning; an afternoon nap lasts until it’s woken', () => {
    expect(at(ny('2026-12-09', 7, 30), ny('2026-12-09', 1, 0))).toBe(true);
    const nap = ny('2026-12-09', 14, 0);
    expect(at(ny('2026-12-09', 18, 0), nap)).toBe(false);
    expect(at(ny('2026-12-10', 7, 15), nap)).toBe(true);
  });

  it('a late wake-up hour waits for it', () => {
    const tuck = ny('2026-12-08', 23, 0);
    expect(at(ny('2026-12-09', 8, 30), tuck, true, { bedtimeHour: 23, wakeHour: 9 })).toBe(false);
    expect(at(ny('2026-12-09', 9, 10), tuck, true, { bedtimeHour: 23, wakeHour: 9 })).toBe(true);
  });
});

describe('Our year', () => {
  const base = (today: string, hatchDay: string, extra: Partial<YearInput> = {}): YearInput => ({
    today,
    hatchDay,
    showedUpDays: [],
    evolution: [{ stage: 1, day: hatchDay }],
    postcards: [],
    keepsakes: [],
    stories: [],
    notes: [],
    favoriteCare: null,
    visitors: [],
    flowers: [],
    ...extra,
  });

  it('is titled by the time together', () => {
    expect(yearTitle(1)).toBe('Our first weeks');
    expect(yearTitle(MONTHS_FROM_DAY - 1)).toBe('Our first weeks');
    expect(yearTitle(MONTHS_FROM_DAY)).toBe('Our first months');
    expect(yearTitle(364)).toBe('Our first months');
    expect(yearTitle(365)).toBe('Our first year');
  });

  it('lists only the months that had days, and counts what happened', () => {
    const y = yearSummary(
      base('2026-12-09', '2026-10-30', {
        showedUpDays: ['2026-10-30', '2026-11-02', '2026-11-03', '2026-12-01', '2026-12-01'],
        evolution: [
          { stage: 1, day: '2026-10-30' },
          { stage: 2, day: '2026-11-02' },
        ],
        postcards: [
          { id: 'pc-acorn', dateKey: '2026-11-02' },
          { id: 'pc-acorn', dateKey: '2026-11-20' },
          { id: 'pc-shell', dateKey: '2026-12-01' },
        ],
        keepsakes: [{ id: 'ks-clover-button', dateKey: '2026-11-10' }],
        stories: [{ dateKey: '2026-11-03' }, { dateKey: '2026-11-04' }],
        notes: [
          { id: 'b', day: '2026-11-10', text: 'second', at: '' },
          { id: 'a', day: '2026-11-02', text: 'first', at: '' },
        ],
        favoriteCare: 'sunlight',
        visitors: ['2026-10-30', '2026-11-20'],
        flowers: [{ day: '2026-11-25' }],
      }),
    );
    expect(y.title).toBe('Our first weeks');
    expect(y.daysTogether).toBe(41);
    expect(y.showedUp).toBe(4);
    expect(y.months.map((m) => [m.name, m.days])).toEqual([
      ['October', 1],
      ['November', 2],
      ['December', 1],
    ]);
    expect(y.forms.map((f) => [f.name, f.hatched])).toEqual([
      ['Sprout', true],
      ['Budling', false],
    ]);
    expect([y.postcards, y.keepsakes, y.stories, y.visitors, y.flowers]).toEqual([2, 1, 2, 2, 1]);
    expect(y.firstNote?.text).toBe('first');
    expect(y.favoriteCare).toBe('sunlight');
  });

  it('from day 365 it keeps the first year, and a quiet month simply isn’t there', () => {
    const y = yearSummary(base('2026-12-09', '2025-11-01', { showedUpDays: ['2025-11-01', '2026-01-15', '2026-10-31', '2026-11-01', '2026-12-01'] }));
    expect(y.title).toBe('Our first year');
    expect([y.from, y.to]).toEqual(['2025-11-01', '2026-10-31']);
    expect(y.months.map((m) => `${m.name} ${m.year}`)).toEqual(['November 2025', 'January 2026', 'October 2026']);
    expect(y.daysTogether).toBe(365);
  });
});

describe('saved shapes and migrations', () => {
  it('profile v2: a v1 save loads with an empty book and no fresh start yet', () => {
    expect(PROFILE_PERSIST.version).toBe(2);
    const v1 = JSON.parse((demo as Record<string, string>)['tc.profile.v1']!).state;
    const loaded = PROFILE_PERSIST.migrate(v1, 1);
    expect(loaded).toMatchObject({ ...v1, freshStartOn: null, pressedFlowers: [] });
    expect(normalizeProfile({ ...v1, pressedFlowers: [{ id: 'daisy', day: '2026-11-30' }, { id: 'tulip-x', day: '2026-11-30' }, { id: 'violet', day: 'soon' }, 'x'] }).pressedFlowers).toEqual([
      { id: 'daisy', day: '2026-11-30' },
    ]);
  });

  it('settings v3: the Today card counts at most three days; older saves start counting now', () => {
    expect(SETTINGS_PERSIST.version).toBe(4); // v4 (calm batch): Calm mode joins, both switches off
    expect(CALENDAR_NUDGE_DAYS).toBe(3);
    const n = normalizeSettings({ notifications: { calendarNudgeDays: ['2026-12-03', 'nope', '2026-12-01', '2026-12-02', '2026-12-04', '2026-12-01'] } }).notifications;
    expect(n.calendarNudgeDays).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    const v2 = JSON.parse((demo as Record<string, string>)['tc.settings.v1']!).state;
    const migrated = migrateSettings({ ...v2, timeZone: null }, 2);
    expect(migrated.notifications.calendarNudgeDays).toBeUndefined();
    expect(migrated.theme).toBe(v2.theme);
  });

  it('visitors v2: everyone a v1 save already met counts as greeted (nobody is welcomed twice)', () => {
    expect(VISITORS_PERSIST.version).toBe(2);
    const v1 = JSON.parse((demo as Record<string, string>)['tc.visitors.v1']!).state;
    const migrated = migrateVisitors(v1, 1);
    expect(migrated.firstVisits).toEqual(v1.firstVisits);
    expect([...migrated.greeted].sort()).toEqual(Object.keys(v1.firstVisits).sort());
    expect(normalizeVisitors({ firstVisits: { frog: '2026-11-30', dragon: '2026-11-30' }, greeted: ['frog', 'frog', 'dragon'] })).toEqual({
      firstVisits: { frog: '2026-11-30' },
      greeted: ['frog'],
    });
    useVisitors.getState().reset();
    useVisitors.getState().markGreeted('owl');
    useVisitors.getState().markGreeted('owl');
    expect(useVisitors.getState().greeted).toEqual(['owl']);
    useVisitors.getState().reset();
  });

  it('the moments store keeps known keys only', () => {
    expect(MOMENTS_PERSIST.name).toBe('tc.moments.v1');
    expect(normalizeMoments({ celebrated: ['pond', 'pond', 'castle', 3], anniversaries: [365, 50, 51, '100'] })).toEqual({ celebrated: ['pond'], anniversaries: [50, 365], tomorrowSaid: false, morningOn: null });
    expect(normalizeMoments(null)).toEqual({ celebrated: [], anniversaries: [], tomorrowSaid: false, morningOn: null });
    expect(normalizeMoments({ tomorrowSaid: true }).tomorrowSaid).toBe(true);
    expect(normalizeMoments({ tomorrowSaid: 'yes' }).tomorrowSaid).toBe(false);
  });
});

describe('the ledger’s moment facts (facts only, never content)', () => {
  const ledger = (): MetricsLedger => ({
    ...emptyLedger(),
    install: { since: '2026-12-01', hatchDay: '2026-12-01', hatchSource: 'hatch', display: 'browser', platform: 'ios' },
  });

  it('marks the day for the week card, a welcome back, a fresh start, a story waiting; counts first-time finds', () => {
    let l = ledger();
    l = recordMoment(l, '2026-12-07', 'week-card');
    l = recordMoment(l, '2026-12-07', 'welcome-back');
    l = recordMoment(l, '2026-12-07', 'story-at-open');
    l = recordMoment(l, '2026-12-07', 'first-time');
    l = recordMoment(l, '2026-12-07', 'first-time');
    l = recordMoment(l, '2026-12-08', 'fresh-start');
    expect(l.days['2026-12-07']).toEqual({ ...emptyDay(), opened: true, sessions: 1, weekCard: true, welcomeBack: true, storyAtOpen: true, firstTimes: 2 });
    expect(l.days['2026-12-08']).toMatchObject({ freshStart: true, opened: true });
    expect(recordMoment(l, '2026-12-07', 'week-card')).toBe(l); // a yes/no a day: telling it again writes nothing
  });

  it('keeps the first day a reminder was added, and counts the Today card’s showings', () => {
    let l = ledger();
    l = recordMoment(l, '2026-12-03', 'reminder-card');
    l = recordMoment(l, '2026-12-04', 'reminder-card');
    l = recordMoment(l, '2026-12-04', 'reminder-added');
    l = recordMoment(l, '2026-12-06', 'reminder-added');
    expect(l.milestones).toMatchObject({ reminderAddedDay: '2026-12-04', reminderCardShows: 2 });
    const facts = momentFacts(l, '2026-12-08');
    expect(facts).toMatchObject({ reminderAddedOnDay: 3, todayCardShows: 2 });
    expect(JSON.stringify(facts)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('older ledgers load with the new facts empty', () => {
    const l = normalizeLedger({ days: { '2026-12-01': { opened: true, sessions: 2 } }, milestones: { reminderCardShows: Infinity } });
    expect(l.days['2026-12-01']).toMatchObject({ storyAtOpen: false, weekCard: false, firstTimes: 0 });
    expect(l.milestones).toMatchObject({ reminderAddedDay: null, reminderCardShows: 0 });
    const facts = momentFacts(
      { ...l, days: { [addDays('2026-12-08', -1)]: { ...emptyDay(), opened: true, weekCard: true, firstTimes: 3 }, '2026-10-01': { ...emptyDay(), opened: true, weekCard: true } } },
      '2026-12-08',
    );
    expect(facts).toMatchObject({ weekCardDays: 1, firstTimes: 3, reminderAddedOnDay: null });
  });
});

describe('copy', () => {
  it('is kind, short and never about time away, missing or streaks', () => {
    for (const line of [...ALL_MOMENT_LINES, ...REMINDER_LINES]) {
      expect(line).not.toMatch(/miss|streak|lost|waiting|been away|come back|don't|can't|'/i);
      expect(line.length).toBeLessThanOrEqual(110);
    }
    for (const id of VISITOR_IDS) {
      expect(VISITOR_FIRST[id].line.length).toBeLessThanOrEqual(56);
      expect(VISITOR_AGAIN[id].length).toBeGreaterThan(0);
    }
    for (const a of ANNIVERSARIES) expect(ANNIVERSARY_COPY[a]).toBeTruthy();
  });
});
