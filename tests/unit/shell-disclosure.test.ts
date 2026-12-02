/**
 * Flavor pass, shell — progressive disclosure: the schedule in days showed up (never calendar days), unlocks only when
 * the app opens or a new day begins, gardens from before this version keep everything (real saves from 6699d8a), the
 * e2e override, the introductions' queue, the saved record's shape and the QA hook.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import dayone from './fixtures/saves/dayone-6699d8a.json';
import demo from './fixtures/saves/demo-6699d8a.json';
import onboarded400 from './fixtures/saves/onboarded-400cd95.json';
import {
  dayNumber,
  emptyDisclosure,
  hasHistory,
  nextDisclosure,
  NO_HISTORY,
  QUIET,
  shownIn,
  UNLOCK_DAY,
  UNLOCK_KEYS,
  type DisclosureContext,
  type DisclosureData,
} from '@/features/disclosure/rules';
import { dueNote, introduce, pendingGroups, qaRecord } from '@/features/disclosure/intro';
import { normalizeDisclosure } from '@/features/disclosure/record';
import { persistSpecFor, trialLoad } from '@/stores/persistRegistry';

const ctx = (o: Partial<DisclosureContext> = {}): DisclosureContext => ({
  onboarded: true,
  today: '2026-12-04',
  showedUpDays: [],
  history: NO_HISTORY,
  ...o,
});
const fresh = (): DisclosureData => ({ ...emptyDisclosure(), origin: 'new' });
const shown = (d: DisclosureData) => UNLOCK_KEYS.filter((k) => shownIn(d, k));

describe('the schedule, in days showed up', () => {
  it('counts today as the next day after every earlier day with a step (a step today counts tomorrow)', () => {
    expect(dayNumber([], '2026-12-03')).toBe(1);
    expect(dayNumber(['2026-12-03'], '2026-12-03')).toBe(1);
    expect(dayNumber(['2026-12-03'], '2026-12-04')).toBe(2);
    // days need not be in a row: three weeks apart is still the second day
    expect(dayNumber(['2026-11-10'], '2026-12-01')).toBe(2);
    expect(dayNumber(['2026-11-10', '2026-11-30', '2026-12-01'], '2026-12-01')).toBe(3);
  });

  it('day one shows nothing extra; the 2nd day the Island tab, trips and Watch; the 3rd the rest', () => {
    expect(UNLOCK_DAY).toEqual({ island: 2, trips: 2, watch: 2, week: 3, quests: 3, wardrobe: 3 });
    const day1 = nextDisclosure(fresh(), ctx({ today: '2026-12-03', showedUpDays: ['2026-12-03'] }));
    expect(shown(day1)).toEqual([]);
    const day2 = nextDisclosure(day1, ctx({ today: '2026-12-04', showedUpDays: ['2026-12-03'] }));
    expect(shown(day2)).toEqual(['island', 'trips', 'watch']);
    expect(day2.unlocked).toEqual({ island: '2026-12-04', trips: '2026-12-04', watch: '2026-12-04' });
    const day3 = nextDisclosure(day2, ctx({ today: '2026-12-09', showedUpDays: ['2026-12-03', '2026-12-04'] }));
    expect(shown(day3)).toEqual([...UNLOCK_KEYS]);
    expect(day3.unlocked.quests).toBe('2026-12-09');
  });

  it('never counts calendar days: a week away without a step is still the second day', () => {
    const d = nextDisclosure(fresh(), ctx({ today: '2026-12-10', showedUpDays: ['2026-12-03'] }));
    expect(shown(d)).toEqual(['island', 'trips', 'watch']);
  });

  it('nothing appears mid-day: a step today changes nothing until the next day begins', () => {
    const morning = nextDisclosure(fresh(), ctx({ today: '2026-12-04', showedUpDays: ['2026-12-03'] }));
    const afterStep = nextDisclosure(morning, ctx({ today: '2026-12-04', showedUpDays: ['2026-12-03', '2026-12-04'] }));
    expect(afterStep).toBe(morning); // the same object: nothing changed
    expect(shown(nextDisclosure(afterStep, ctx({ today: '2026-12-05', showedUpDays: ['2026-12-03', '2026-12-04'] })))).toEqual([...UNLOCK_KEYS]);
  });

  it('never takes a part away again (an undone day, a clock moved back)', () => {
    const day3 = nextDisclosure(fresh(), ctx({ today: '2026-12-05', showedUpDays: ['2026-12-03', '2026-12-04'] }));
    const later = nextDisclosure(day3, ctx({ today: '2026-12-02', showedUpDays: [] }));
    expect(shown(later)).toEqual([...UNLOCK_KEYS]);
  });

  it('before onboarding nothing unlocks; the first check marks this device as new', () => {
    const d = nextDisclosure(emptyDisclosure(), ctx({ onboarded: false, showedUpDays: ['2026-11-01', '2026-11-02', '2026-11-03'] }));
    expect(d.origin).toBe('new');
    expect(shown(d)).toEqual([]);
  });

  it('before this device was first checked nothing is hidden (tests, and the instant before start)', () => {
    expect(shown(emptyDisclosure())).toEqual([...UNLOCK_KEYS]);
  });
});

describe('introductions', () => {
  it('a part someone already used appears without one; the rest wait for a note', () => {
    expect(hasHistory('trips', { ...NO_HISTORY, trips: true })).toBe(true);
    expect(hasHistory('island', { ...NO_HISTORY, wardrobe: true })).toBe(true);
    expect(hasHistory('quests', { ...NO_HISTORY, quests: true })).toBe(true);
    expect(hasHistory('week', { ...NO_HISTORY, week: true })).toBe(true);
    expect(hasHistory('watch', { ...NO_HISTORY, trips: true, wardrobe: true, quests: true, week: true })).toBe(false);
    for (const k of UNLOCK_KEYS) expect(hasHistory(k, { ...NO_HISTORY, days: 3 })).toBe(true);
    const d = nextDisclosure(fresh(), ctx({ showedUpDays: ['2026-12-03'], history: { ...NO_HISTORY, trips: true } }));
    expect(d.introduced).toEqual({ island: QUIET, trips: QUIET });
    expect(pendingGroups(d)).toEqual([['watch']]);
  });

  it('parts that appear together share one note; one note at a time, oldest first', () => {
    let d = nextDisclosure(fresh(), ctx({ today: '2026-12-04', showedUpDays: ['2026-12-03'] }));
    d = nextDisclosure(d, ctx({ today: '2026-12-05', showedUpDays: ['2026-12-03', '2026-12-04'] }));
    expect(pendingGroups(d)).toEqual([
      ['island', 'trips', 'watch'],
      ['week', 'quests', 'wardrobe'],
    ]);
    expect(dueNote(d)).toEqual({ kind: 'new', keys: ['island', 'trips', 'watch'] });
    d = introduce(d, ['island', 'trips', 'watch'], '2026-12-05');
    expect(dueNote(d)).toEqual({ kind: 'new', keys: ['week', 'quests', 'wardrobe'] });
    d = introduce(d, ['week', 'quests', 'wardrobe'], '2026-12-05');
    expect(dueNote(d)).toBeNull();
    expect(d.introduced.watch).toBe('2026-12-05');
  });

  it('introducing a part that is not shown yet does nothing', () => {
    expect(introduce(fresh(), ['quests'], '2026-12-04').introduced).toEqual({});
  });
});

describe('gardens from before this version (6699d8a saves) keep everything they had', () => {
  it('kept: every part shown at once, no introductions, one "what moved" note', () => {
    const d = nextDisclosure(emptyDisclosure(), ctx({ showedUpDays: ['2026-12-03'] }));
    expect(d.origin).toBe('kept');
    expect(shown(d)).toEqual([...UNLOCK_KEYS]);
    expect(pendingGroups(d)).toEqual([]);
    expect(dueNote(d)).toEqual({ kind: 'moved' });
    expect(dueNote({ ...d, moved: 'seen' })).toBeNull();
  });

  describe('through the real stores', () => {
    async function boot(save: Record<string, string>, iso: string) {
      localStorage.clear();
      for (const [k, v] of Object.entries(save)) localStorage.setItem(k, v);
      vi.setSystemTime(new Date(iso));
      vi.resetModules();
      const unlocks = await import('@/features/disclosure/unlocks');
      await import('@/features/disclosure/check'); // Home loads it with the app
      const presence = await import('@/game/services/presence');
      const markMovedSeen = () => {
        if (unlocks.useDisclosure.getState().moved === 'due') unlocks.useDisclosure.setState({ moved: 'seen' });
      };
      return { ...unlocks, markMovedSeen, noteWake: presence.noteWake };
    }
    beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
    afterEach(() => vi.useRealTimers());

    it('a day-one garden saved by 6699d8a: everything shown, quiet, the moved note once', async () => {
      const m = await boot(dayone as Record<string, string>, '2026-12-03T18:00:00Z');
      expect(m.useDisclosure.getState().origin).toBeNull(); // not checked yet: nothing hidden
      m.noteWake(); // lifecycle.ts at start
      const s = m.useDisclosure.getState();
      expect(s.origin).toBe('kept');
      for (const k of UNLOCK_KEYS) expect(m.isUnlocked(k)).toBe(true);
      expect(pendingGroups(s)).toEqual([]);
      expect(dueNote(s)).toEqual({ kind: 'moved' });
      m.markMovedSeen();
      expect(dueNote(m.useDisclosure.getState())).toBeNull();
      // saved: the next start keeps it (no second note, nothing hidden)
      const saved = JSON.parse(localStorage.getItem('tc.disclosure.v1')!);
      expect(saved.state).toMatchObject({ origin: 'kept', moved: 'seen' });
      const again = await boot({ ...(dayone as Record<string, string>), 'tc.disclosure.v1': localStorage.getItem('tc.disclosure.v1')! }, '2026-12-04T18:00:00Z');
      again.noteWake();
      expect(dueNote(again.useDisclosure.getState())).toBeNull();
      expect(UNLOCK_KEYS.every((k) => again.isUnlocked(k))).toBe(true);
    });

    it('the demo saved by 6699d8a, and an older (400cd95) garden: the same', async () => {
      for (const save of [demo, onboarded400] as Record<string, string>[]) {
        const m = await boot(save, '2026-12-03T18:00:00Z');
        m.noteWake();
        expect(m.useDisclosure.getState().origin).toBe('kept');
        expect(UNLOCK_KEYS.every((k) => m.isUnlocked(k))).toBe(true);
      }
    });

    it('a brand-new device: day one hides the rest; onboarding and the demo look again', async () => {
      const m = await boot({}, '2026-12-03T18:00:00Z');
      m.noteWake();
      expect(m.useDisclosure.getState().origin).toBe('new');
      const { useProfile } = await import('@/stores/profileStore');
      const { useProgress } = await import('@/stores/progressStore');
      // the hatch is day one's first step
      useProgress.getState().markShowedUp('2026-12-03');
      useProfile.setState({ onboarded: true });
      expect(UNLOCK_KEYS.filter((k) => m.isUnlocked(k))).toEqual([]);
      // the next day, when the app opens
      vi.setSystemTime(new Date('2026-12-04T09:00:00Z'));
      m.noteWake();
      expect(UNLOCK_KEYS.filter((k) => m.isUnlocked(k))).toEqual(['island', 'trips', 'watch']);
      expect(dueNote(m.useDisclosure.getState())).toEqual({ kind: 'new', keys: ['island', 'trips', 'watch'] });
      // the demo (six earlier days): the rest appears at once, quietly (it has history)
      for (let i = 1; i <= 6; i += 1) useProgress.getState().markShowedUp(`2026-11-2${i}`);
      useProfile.getState().set({ demo: true });
      expect(UNLOCK_KEYS.every((k) => m.isUnlocked(k))).toBe(true);
      expect(m.useDisclosure.getState().introduced.quests).toBe(QUIET);
    });

    it('the e2e override shows everything with no introductions', async () => {
      const m = await boot({ ...(dayone as Record<string, string>), 'tc.disclosure.v1': '{"state":{"all":true},"version":1}' }, '2026-12-03T18:00:00Z');
      m.noteWake();
      expect(UNLOCK_KEYS.every((k) => m.isUnlocked(k))).toBe(true);
      expect(dueNote(m.useDisclosure.getState())).toBeNull();
      const blank = await boot({ 'tc.disclosure.v1': '{"state":{"all":true},"version":1}' }, '2026-12-03T18:00:00Z');
      blank.noteWake();
      expect(UNLOCK_KEYS.every((k) => blank.isUnlocked(k))).toBe(true);
    });

    it('QA: all, none, day:<n>, kept; and which keys other code asked about', async () => {
      const m = await boot({}, '2026-12-03T18:00:00Z');
      const qa = (window as unknown as { __TC_DISCLOSURE__: { set: (s: string) => Promise<boolean>; asked: () => string[] } }).__TC_DISCLOSURE__;
      expect(await qa.set('day:2')).toBe(true);
      expect(UNLOCK_KEYS.filter((k) => m.shownNow(k))).toEqual(['island', 'trips', 'watch']);
      expect(dueNote(m.useDisclosure.getState())).toEqual({ kind: 'new', keys: ['island', 'trips', 'watch'] });
      expect(await qa.set('unlock=day:3')).toBe(true);
      expect(dueNote(m.useDisclosure.getState())).toEqual({ kind: 'new', keys: ['week', 'quests', 'wardrobe'] });
      expect(await qa.set('none')).toBe(true);
      expect(UNLOCK_KEYS.filter((k) => m.shownNow(k))).toEqual([]);
      expect(await qa.set('kept')).toBe(true);
      expect(dueNote(m.useDisclosure.getState())).toEqual({ kind: 'moved' });
      expect(await qa.set('all')).toBe(true);
      expect(await qa.set('nonsense')).toBe(false);
      expect(qa.asked()).toEqual([]);
      m.isUnlocked('trips');
      expect(qa.asked()).toEqual(['trips']);
    });
  });
});

describe('the saved record', () => {
  it('any saved shape loads (damaged parts dropped), and a backup is trial-loaded like the store', () => {
    expect(normalizeDisclosure(null)).toEqual(emptyDisclosure());
    expect(normalizeDisclosure({ all: true })).toEqual({ ...emptyDisclosure(), all: true });
    expect(
      normalizeDisclosure({
        all: 'yes',
        origin: 'maybe',
        unlocked: { island: '2026-12-04', trips: 'soon', nope: '2026-12-04', quests: 5 },
        introduced: { island: QUIET, trips: '2026-13-40', watch: '2026-12-05' },
        moved: 'later',
      }),
    ).toEqual({ all: false, origin: null, unlocked: { island: '2026-12-04' }, introduced: { island: QUIET, watch: '2026-12-05' }, moved: 'seen' });
    expect(persistSpecFor('tc.disclosure.v1')).not.toBeNull();
    expect(trialLoad('tc.disclosure.v1', '{"state":{"all":true},"version":1}')).toMatchObject({ all: true });
  });

  it('QA records', () => {
    expect(qaRecord('day:1', '2026-12-04')).toEqual(fresh());
    expect(qaRecord('day:3', '2026-12-04')!.introduced).toEqual({ island: QUIET, trips: QUIET, watch: QUIET });
    expect(qaRecord('day:x', '2026-12-04')).toBeNull();
  });
});
