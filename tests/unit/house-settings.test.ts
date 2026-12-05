/**
 * b10 (Mallow's house), track "app": where Mallow sleeps as a saved setting (stores/settingsStore.ts `sleepPlace`), the
 * app's house rules (features/house/rules.ts) and when Mallow speaks about its house (lines/house.ts, houseLines.ts).
 * The UI (the one-time card, Settings, the cue, care while inside) is tests/unit/house-app.test.tsx.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import onboarded from './fixtures/saves/onboarded-400cd95.json';
import demo from './fixtures/saves/demo-400cd95.json';
import dayone from './fixtures/saves/dayone-6699d8a.json';
import { normalizeSettings, useSettings } from '@/stores/settingsStore';
import { asksWhereToSleep, careWaitsForKnock, houseCue, insideCareText, knockAnswer } from '@/features/house/rules';
import { houseCueText, knockLabel, outsideAgainText, sleepingWhere, SLEEP_CHOICES, SLEEP_PLACE_LABEL, sleepQuestion, sleepSettingLabel } from '@/features/house/words';
import { HOUSE_LINES, houseLine, knockLine, resetHouseTurns } from '@/features/home/lines/house';
import { answerKnock, HOUSE_LINE_MS, KNOCK_LINE_MS, onInside, resetHouseLines, type HouseHost } from '@/features/house/houseLines';
import { houseHost } from '@/features/house/HouseSlot';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { useStage } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';

type Save = Record<string, string>;
const KEY = 'tc.settings.v1';

function seed(save: Save, mutate?: (state: Record<string, unknown>) => void) {
  localStorage.clear();
  for (const [k, v] of Object.entries(save)) {
    if (k === KEY && mutate) {
      const env = JSON.parse(v) as { state: Record<string, unknown>; version: number };
      mutate(env.state);
      localStorage.setItem(k, JSON.stringify(env));
    } else localStorage.setItem(k, v);
  }
}

async function loadSettings() {
  vi.resetModules();
  return (await import('@/stores/settingsStore')).useSettings.getState();
}

/* ------------------------------------------------------------------ the saved setting */

describe('where Mallow sleeps, saved (settingsStore `sleepPlace`)', () => {
  it('older saves load unchanged: nothing chosen, so Mallow sleeps outside and the next tuck-in asks', async () => {
    for (const save of [dayone as Save, demo as Save, onboarded as Save]) {
      seed(save);
      const s = await loadSettings();
      expect('sleepPlace' in s && s.sleepPlace !== undefined).toBe(false);
      expect(asksWhereToSleep(s.sleepPlace)).toBe(true);
      expect(sleepingWhere(s.sleepPlace)).toBe('Sleeping outside');
      // the rest of the save is untouched
      expect(typeof s.bedtimeHour).toBe('number');
      expect(typeof s.notifications.enabled).toBe('boolean');
    }
  });

  it('a saved choice comes back (a v1 save too, through its migration); anything that is not a place is dropped', async () => {
    // (the demo save has settings, written at v1; a save from today is v4)
    seed(demo as Save, (s) => (s.sleepPlace = 'inside'));
    expect((await loadSettings()).sleepPlace).toBe('inside');
    seed({ [KEY]: JSON.stringify({ state: { ...normalizeSettings({}), sleepPlace: 'outside' }, version: 4 }) });
    expect((await loadSettings()).sleepPlace).toBe('outside');
    for (const junk of ['attic', 1, true, null, { place: 'inside' }]) {
      seed(demo as Save, (s) => (s.sleepPlace = junk));
      const s = await loadSettings();
      expect(s.sleepPlace).toBeUndefined();
      expect(typeof s.wakeHour).toBe('number');
    }
  });

  it('is written only once chosen: a save that never chose stays exactly as it was', () => {
    expect('sleepPlace' in normalizeSettings({})).toBe(false);
    expect('sleepPlace' in normalizeSettings({ bedtimeHour: 21 })).toBe(false);
    expect(normalizeSettings({ sleepPlace: 'inside' }).sleepPlace).toBe('inside');
    localStorage.clear();
    useSettings.getState().reset();
    useSettings.getState().set({ bedtimeHour: 21 });
    expect(JSON.parse(localStorage.getItem(KEY)!).state).not.toHaveProperty('sleepPlace');
    useSettings.getState().set({ sleepPlace: 'inside' });
    expect(JSON.parse(localStorage.getItem(KEY)!).state.sleepPlace).toBe('inside');
    expect(JSON.parse(localStorage.getItem(KEY)!).version).toBe(4); // (an optional field: no migration)
  });

  it('reset forgets it, and another tab’s save without it clears it here too', async () => {
    useSettings.getState().set({ sleepPlace: 'inside' });
    useSettings.getState().reset();
    expect(useSettings.getState().sleepPlace).toBeUndefined();
    useSettings.getState().set({ sleepPlace: 'inside' });
    const env = JSON.parse(localStorage.getItem(KEY)!);
    delete env.state.sleepPlace;
    localStorage.setItem(KEY, JSON.stringify(env));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().sleepPlace).toBeUndefined();
    env.state.sleepPlace = 'inside';
    localStorage.setItem(KEY, JSON.stringify(env));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().sleepPlace).toBe('inside');
    useSettings.getState().reset();
  });
});

/* ------------------------------------------------------------------ the app's house rules */

describe('the app’s house rules and words (features/house/rules.ts, words.ts)', () => {
  it('asks where Mallow sleeps until a place is saved (Not now saves outside)', () => {
    expect(asksWhereToSleep(undefined)).toBe(true);
    expect(asksWhereToSleep(null)).toBe(true);
    expect(asksWhereToSleep('outside')).toBe(false);
    expect(asksWhereToSleep('inside')).toBe(false);
  });

  it('offers the two places in one order, in plain words, by name', () => {
    expect(SLEEP_CHOICES).toEqual(['outside', 'inside']);
    expect(SLEEP_CHOICES.map((p) => SLEEP_PLACE_LABEL[p])).toEqual(['Outside, under its quilt', 'Inside the house']);
    expect(sleepQuestion('Mallow')).toBe('Where should Mallow sleep?');
    expect(sleepSettingLabel('Pip')).toBe('Where Pip sleeps');
    expect(sleepingWhere('inside')).toBe('Sleeping inside');
    expect(sleepingWhere('outside')).toBe('Sleeping outside');
  });

  it('the cue says where Mallow is: inside on a visit, asleep inside, nothing outside', () => {
    expect(houseCue(false, false)).toBeNull();
    expect(houseCue(false, true)).toBeNull();
    expect(houseCue(true, false)).toBe('visit');
    expect(houseCue(true, true)).toBe('asleep');
    expect(houseCueText('visit', 'Mallow')).toBe('Mallow is inside the house.');
    expect(houseCueText('asleep', 'Pip')).toBe('Pip is asleep inside.');
    expect(outsideAgainText('Mallow')).toBe('Mallow is outside.');
    expect(knockLabel('Mallow')).toBe('Knock on Mallow’s door');
  });

  it('care waits for a knock only on a short visit inside; asleep inside, care works as asleep outside', () => {
    expect(careWaitsForKnock(true, false)).toBe(true);
    expect(careWaitsForKnock(true, true)).toBe(false);
    expect(careWaitsForKnock(false, false)).toBe(false);
    expect(careWaitsForKnock(false, true)).toBe(false);
    expect(insideCareText('Mallow')).toBe('Mallow is inside. Knock to call it out.');
  });

  it('a knock gets the answer for where Mallow is', () => {
    expect(knockAnswer(true, false)).toBe('visit');
    expect(knockAnswer(true, true)).toBe('asleepInside');
    expect(knockAnswer(false, false)).toBe('outside');
    expect(knockAnswer(false, true)).toBe('asleepOutside');
  });
});

/* ------------------------------------------------------------------ Mallow's house lines */

describe('Mallow’s house lines (lines/house.ts)', () => {
  beforeEach(() => resetHouseTurns());

  it('answers each knock from its own pool, taking turns', () => {
    expect(knockLine('visit')).toBe('Coming. I was sorting pebbles.');
    expect(knockLine('visit')).toBe(HOUSE_LINES.visit[1]);
    expect(knockLine('outside')).toBe('I am out here. The door is fine.');
    expect(HOUSE_LINES.asleepInside).toContain(knockLine('asleepInside'));
    expect(HOUSE_LINES.asleepOutside).toContain(knockLine('asleepOutside'));
    const all = HOUSE_LINES.comeOut.map(() => houseLine('comeOut'));
    expect(all).toEqual([...HOUSE_LINES.comeOut]);
    expect(houseLine('comeOut')).toBe(HOUSE_LINES.comeOut[0]); // round again
  });

  it('sleepy answers mumble; nothing in the pools asks, waits or misses', () => {
    for (const l of [...HOUSE_LINES.asleepInside, ...HOUSE_LINES.asleepOutside]) expect(l).toMatch(/^(Mm|Zzz|Sleepy)/);
    for (const l of Object.values(HOUSE_LINES).flat()) {
      expect(l).not.toMatch(/!|\bwait|\bmiss|\bcome back|\bplease\b/i);
      expect(l.length).toBeLessThanOrEqual(45);
    }
  });
});

/* ------------------------------------------------------------------ when Mallow speaks about its house */

describe('when Mallow speaks about its house (houseLines.ts, with HouseSlot’s host)', () => {
  const NOW = new Date('2026-12-03T10:00:00Z');
  /** The real host, with the visit's weather as the world would tell it. */
  const host = (weather: 'rain' | 'snow' | null = null): HouseHost => ({ ...houseHost, visitWeather: () => weather });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(NOW);
    resetHouseTurns();
    resetHouseLines();
    usePet.setState({ asleep: false, wokeAt: 0 });
    useSettings.setState({ timeZone: 'UTC', bedtimeHour: 22, wakeHour: 7, calm: { lowStim: false, fewerSurprises: false } } as never);
    useStage.setState({ view: 'home', cinematic: null, stepping: false, inside: false });
    usePetLineStore.setState({ text: null, ambient: false, sleepTalk: false, waiting: false });
  });
  afterEach(() => {
    resetHouseLines();
    usePetLineStore.setState({ text: null, ambient: false, sleepTalk: false });
    vi.useRealTimers();
  });
  const line = () => usePetLineStore.getState();

  it('a knock on a visit: “Coming…”, a moment after the knock (the door answers first)', () => {
    answerKnock(host(), true);
    expect(line().text).toBeNull();
    vi.advanceTimersByTime(KNOCK_LINE_MS);
    expect(line().text).toBe('Coming. I was sorting pebbles.');
    expect(line().ambient).toBe(false); // a reply: screen readers hear it, Calm never skips it
    expect(line().ms).toBe(HOUSE_LINE_MS);
  });

  it('asleep inside, a mumble that shows while it sleeps; outside, where it is (mumbled if it sleeps)', () => {
    usePet.setState({ asleep: true });
    expect(houseHost.asleep()).toBe(true);
    answerKnock(host(), true);
    vi.advanceTimersByTime(KNOCK_LINE_MS);
    expect(HOUSE_LINES.asleepInside).toContain(line().text);
    expect(line().sleepTalk).toBe(true);
    usePetLineStore.setState({ text: null });
    answerKnock(host(), false);
    vi.advanceTimersByTime(KNOCK_LINE_MS);
    expect(HOUSE_LINES.asleepOutside).toContain(line().text);
    usePet.setState({ asleep: false, wokeAt: Date.now() });
    expect(houseHost.asleep()).toBe(false);
    usePetLineStore.setState({ text: null });
    answerKnock(host(), false);
    vi.advanceTimersByTime(KNOCK_LINE_MS);
    expect(line().text).toBe('I am out here. The door is fine.');
    expect(line().sleepTalk).toBe(false);
  });

  it('never over a reply that is still showing: it waits its turn, then is said', () => {
    line().say('Cold! Good cold.', 4200);
    answerKnock(host(), true);
    vi.advanceTimersByTime(KNOCK_LINE_MS + 1000);
    expect(line().text).toBe('Cold! Good cold.');
    vi.advanceTimersByTime(4200);
    expect(line().text).toBe('Coming. I was sorting pebbles.');
  });

  it('going in for a rainy or snowy visit brings one quiet line; otherwise (or not known), none', () => {
    expect(houseHost.visitWeather()).toBeNull(); // (the first load doesn't know the weather: the lead's to wire)
    expect(onInside(host(), true)).toBe(false);
    expect(line().text).toBeNull();
    onInside(host(), false); // (out again, a visit: its own line)
    usePetLineStore.setState({ text: null });
    expect(onInside(host('rain'), true)).toBe(true);
    expect(HOUSE_LINES.goInRain).toContain(line().text);
    expect(line().ambient).toBe(true);
    usePetLineStore.setState({ text: null });
    onInside(host(), false);
    usePetLineStore.setState({ text: null });
    expect(onInside(host('snow'), true)).toBe(true);
    expect(line().text).toBe(HOUSE_LINES.goInSnow[0]);
  });

  it('coming out after a visit brings one quiet line, but not after a knock (its answer was the line)', () => {
    onInside(host(), true);
    expect(onInside(host(), false)).toBe(true);
    expect(HOUSE_LINES.comeOut).toContain(line().text);
    usePetLineStore.setState({ text: null });
    onInside(host(), true);
    answerKnock(host(), true);
    vi.advanceTimersByTime(KNOCK_LINE_MS);
    usePetLineStore.setState({ text: null });
    expect(onInside(host(), false)).toBe(false);
    expect(line().text).toBeNull();
  });

  it('going in to sleep and waking bring none (the tuck-in and the morning have their own moments)', () => {
    usePet.setState({ asleep: true });
    expect(onInside(host('rain'), true)).toBe(false);
    usePet.setState({ asleep: false, wokeAt: Date.now() });
    expect(onInside(host('rain'), false)).toBe(false);
    expect(line().text).toBeNull();
  });

  it('Calm mode’s fewer surprises: no extra line going in or out', () => {
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: true } } as never);
    expect(houseHost.fewerSurprises()).toBe(true);
    expect(onInside(host('rain'), true)).toBe(false);
    expect(onInside(host('rain'), false)).toBe(false);
    expect(line().text).toBeNull();
  });

  it('only when Home is calm: never over another line, off Home, during a cinematic or the tiny-step moment, or before the moments’ calm gap', () => {
    line().say('That cloud is a spoon.', 4200, true);
    expect(houseHost.quiet()).toBe(false);
    expect(onInside(host('rain'), true)).toBe(false);
    expect(line().text).toBe('That cloud is a spoon.');
    usePetLineStore.setState({ text: null });
    useStage.setState({ view: 'garden' });
    expect(houseHost.quiet()).toBe(false);
    useStage.setState({ view: 'home', stepping: true });
    expect(houseHost.quiet()).toBe(false);
    useStage.setState({ stepping: false, cinematic: { kind: 'evolve', from: 2, to: 3, phase: 'charge' } } as never);
    expect(houseHost.quiet()).toBe(false);
    useStage.setState({ cinematic: null });
    expect(houseHost.quiet()).toBe(false); // the moments' calm gap after a cinematic (moments/sequence.ts GAP_MS)
    vi.advanceTimersByTime(2000);
    expect(houseHost.quiet()).toBe(true);
  });
});
