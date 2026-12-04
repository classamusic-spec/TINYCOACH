/**
 * b7 morning: the island's weather and the morning reveal.
 * - the weather's schedule (rules/weather.ts): deterministic, seeded, its year's distribution (clear most days, mist
 *   on some mornings, soft rain now and then and a rainbow only the day after rain, snow only in winter in each
 *   hemisphere and never with seasons off, a few aurora nights and shooting stars about monthly), when each shows;
 * - the reveal's rules (moments/morningRules.ts): the priority picker, a plant that grew with yesterday's step, when
 *   it is due, its lines within the voice caps;
 * - the moments store's `morningOn` (saved shape, old saves);
 * - the world (world/weatherWorld.ts): the palette's lean per kind, the weights' ease, the rain's one Points draw (no
 *   triangles), the winter flurry, the clear sky for the night events, the bow and the meteors in the view;
 * - the reveal on Home (through the host Home lends the moments): first calm open of a day → a line, the day marked,
 *   nothing else until it ends (then the anniversary card); a second open: nothing; a return day: set aside; a
 *   tucked-in Mallow: it waits; a story in the mailbox: it points at it; reduced motion: a still frame; fewer surprises:
 *   it waits behind "Show me what changed".
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { islandWeather, isWeatherKind, SPECIAL_WEATHER, WEATHER_KINDS, weatherOfKind, weatherShowing, type IslandWeather, type WeatherKind } from '@/game/rules/weather';
import { pinWeather, setWeatherOverride, weatherOn, weatherToday } from '@/game/services/islandWeather';
import { dayPick, grownOvernight, isDark, morningDue, pickReveal, REVEAL_ORDER, revealOfKind, type RevealInput } from '@/features/home/moments/morningRules';
import { findLine, MORNING_MAILBOX, MORNING_SMALL, MORNING_WEATHER, plantGrewLine } from '@/features/home/lines/morning';
import { VISITOR_AGAIN } from '@/features/home/lines/moments';
import { plantStage } from '@/game/rules/rooted';
import { MOMENTS_PERSIST, normalizeMoments, useMoments } from '@/stores/momentsStore';
import { applyWeather, createWeatherWeights, WeatherWorld, WINTER_FLURRY, type WeatherWeights } from '@/game/world/weatherWorld';
import { WEATHER_SKY } from '@/game/world/weatherSky';
import { createPalette, paletteAt, SKY_SHAPE } from '@/game/world/palette';
import { useIslandFocus } from '@/game/scene/islandFocus';
import { skyBeatOn, useMorningBeat } from '@/game/scene/morningBeat';
import { SkyBeat } from '@/game/scene/skyBeat';
import { HomeMoments } from '@/features/home/moments/HomeMoments';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { CalmNotes } from '@/features/calm/CalmNotes';
import { __resetMomentGate, showNext, useMomentGate } from '@/features/calm/momentGate';
import { __resetLayers, useToasts } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { todayKey } from '@/game/services/progression';
import { lastTurn, sequenceInfo } from '@/features/home/moments/sequence';
import { useExpeditions, type Expedition } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { useMemories } from '@/stores/memoryStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { addDays } from '@/utils/time';
import { CAPS } from './voice/rules';

const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const YEAR = days('2027-01-01', 365);
const SEEDS = Array.from({ length: 24 }, (_, i) => `seed-${i}-${(i * 7919).toString(36)}`);
const count = (ws: readonly IslandWeather[], k: WeatherKind) => ws.filter((w) => w.kind === k).length;
const month = (d: string) => Number(d.slice(5, 7));

describe('the island’s weather: its schedule (rules/weather.ts)', () => {
  it('keeps the shared contract’s names and shape', () => {
    expect(WEATHER_KINDS).toEqual(['clear', 'mist', 'rain', 'rainbow', 'snow', 'shooting-stars', 'aurora']);
    expect(SPECIAL_WEATHER).toEqual(['rainbow', 'snow', 'shooting-stars', 'aurora']);
    const w = islandWeather('2027-03-04', 'abc');
    expect(Object.keys(w).sort()).toEqual(['day', 'kind', 'night', 'strength']);
    expect(w.day).toBe('2027-03-04');
    expect(isWeatherKind('rain')).toBe(true);
    expect(isWeatherKind('storm')).toBe(false);
  });

  it('is deterministic: the same day and seed always give the same weather, other seeds another schedule', () => {
    for (const d of YEAR.slice(0, 60)) expect(islandWeather(d, 'seed-a')).toEqual(islandWeather(d, 'seed-a'));
    const a = YEAR.map((d) => islandWeather(d, 'seed-a').kind).join();
    const b = YEAR.map((d) => islandWeather(d, 'seed-b').kind).join();
    expect(a).not.toBe(b);
    // (options too: the same with the same options)
    expect(islandWeather('2027-07-10', 'x', { timeZone: 'Australia/Sydney' })).toEqual(islandWeather('2027-07-10', 'x', { timeZone: 'Australia/Sydney' }));
  });

  it('over a year: clear most days, mist some mornings, soft rain now and then, a few night events', () => {
    const totals: Record<WeatherKind, number> = { clear: 0, mist: 0, rain: 0, rainbow: 0, snow: 0, 'shooting-stars': 0, aurora: 0 };
    for (const seed of SEEDS) {
      const ws = YEAR.map((d) => islandWeather(d, seed, { timeZone: 'America/New_York' }));
      const clear = count(ws, 'clear') / ws.length;
      expect(clear, seed).toBeGreaterThan(0.5);
      expect(clear, seed).toBeLessThan(0.82);
      expect(count(ws, 'rain'), seed).toBeGreaterThan(12);
      expect(count(ws, 'mist'), seed).toBeGreaterThan(15);
      expect(count(ws, 'aurora'), seed).toBeLessThanOrEqual(14);
      for (const k of WEATHER_KINDS) totals[k] += count(ws, k);
    }
    const perYear = (k: WeatherKind) => totals[k] / SEEDS.length;
    expect(perYear('clear') / 365).toBeGreaterThan(0.58);
    expect(perYear('clear') / 365).toBeLessThan(0.75);
    expect(perYear('rain')).toBeGreaterThan(25);
    expect(perYear('rain')).toBeLessThan(50);
    expect(perYear('rainbow')).toBeGreaterThan(12);
    expect(perYear('rainbow')).toBeLessThan(perYear('rain'));
    expect(perYear('mist')).toBeGreaterThan(25);
    expect(perYear('mist')).toBeLessThan(55);
    // a few aurora nights a year, shooting stars about once a month
    expect(perYear('aurora')).toBeGreaterThan(1.5);
    expect(perYear('aurora')).toBeLessThan(8);
    expect(perYear('shooting-stars')).toBeGreaterThan(8);
    expect(perYear('shooting-stars')).toBeLessThan(24);
  });

  it('a rainbow comes only the day after rain, never after snow; snow only in winter, in each hemisphere', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      for (const tz of ['America/New_York', 'Australia/Sydney']) {
        const ws = YEAR.map((d) => islandWeather(d, seed, { timeZone: tz }));
        ws.forEach((w, i) => {
          if (w.kind === 'rainbow' && i > 0) expect(ws[i - 1]!.kind, `${seed} ${w.day}`).toBe('rain');
          if (w.kind === 'snow') expect(tz === 'Australia/Sydney' ? [6, 7, 8] : [12, 1, 2], `${tz} ${w.day}`).toContain(month(w.day));
          if (w.kind === 'rain') expect(tz === 'Australia/Sydney' ? [6, 7, 8] : [12, 1, 2]).not.toContain(month(w.day));
        });
        expect(count(ws, 'snow'), `${seed} ${tz}`).toBeGreaterThan(15);
      }
      // seasons off: the plain island has no winter, so no snow (its wet days are rain)
      const off = YEAR.map((d) => islandWeather(d, seed, { seasons: false }));
      expect(count(off, 'snow')).toBe(0);
      expect(count(off, 'rain')).toBeGreaterThan(15);
    }
  });

  it('the night events are flagged as night and come on otherwise clear days; strengths stay in range', () => {
    for (const seed of SEEDS.slice(0, 6)) {
      for (const w of YEAR.map((d) => islandWeather(d, seed))) {
        expect(w.night).toBe(w.kind === 'shooting-stars' || w.kind === 'aurora');
        if (w.kind === 'clear') expect(w.strength).toBe(0);
        else {
          expect(w.strength).toBeGreaterThanOrEqual(0.35);
          expect(w.strength).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('shooting stars come more often in the week of the two big showers', () => {
    const shower = (y: number) => [...days(`${y}-08-10`, 5), ...days(`${y}-12-11`, 5)];
    let hits = 0;
    let n = 0;
    for (const seed of SEEDS) for (const y of [2027, 2028, 2029]) for (const d of shower(y)) {
      n += 1;
      if (islandWeather(d, seed).kind === 'shooting-stars') hits += 1;
    }
    expect(hits / n).toBeGreaterThan(0.15);
  });

  it('shows by the hour: mist lifts by late morning, a rainbow by day, the night events after dark, rain all day', () => {
    const mist = weatherOfKind('2027-04-01', 'mist');
    expect(weatherShowing(mist, 7)).toBeGreaterThan(0.9);
    expect(weatherShowing(mist, 12)).toBe(0);
    expect(weatherShowing(mist, 1)).toBe(0);
    const bow = weatherOfKind('2027-04-01', 'rainbow');
    expect(weatherShowing(bow, 12)).toBe(1);
    expect(weatherShowing(bow, 21)).toBe(0);
    expect(weatherShowing(bow, 12, 1)).toBe(0); // the moonlit garden is always dark
    for (const k of ['shooting-stars', 'aurora'] as const) {
      const w = weatherOfKind('2027-04-01', k);
      expect(weatherShowing(w, 12)).toBe(0);
      expect(weatherShowing(w, 23)).toBe(1);
      expect(weatherShowing(w, 3)).toBe(1);
      expect(weatherShowing(w, 12, 1)).toBe(1);
    }
    expect(weatherShowing(weatherOfKind('2027-04-01', 'rain'), 3)).toBe(1);
    expect(weatherShowing(weatherOfKind('2027-04-01', 'clear'), 12)).toBe(0);
  });
});

describe('today’s weather for this garden (services/islandWeather.ts)', () => {
  beforeEach(() => {
    setWeatherOverride(null);
    pinWeather(false);
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'America/New_York', dayStartHour: 0 });
    useProgress.setState({ deckSeed: 'garden-seed' });
    useSeasons.setState({ island: true });
  });
  afterEach(() => {
    setWeatherOverride(null);
    pinWeather(false);
  });

  it('reads the save’s seed, the time zone’s hemisphere and the seasons setting', () => {
    expect(weatherOn('2027-01-15')).toEqual(islandWeather('2027-01-15', 'garden-seed', { timeZone: 'America/New_York', seasons: true }));
    // the native morning note's call — islandWeather(day, progress.deckSeed) — words the same sky the world shows (north,
    // seasons on: every day of a year)
    for (const d of YEAR) expect(islandWeather(d, useProgress.getState().deckSeed), d).toEqual(weatherOn(d));
    useSeasons.setState({ island: false });
    expect(weatherOn('2027-01-15')).toEqual(islandWeather('2027-01-15', 'garden-seed', { timeZone: 'America/New_York', seasons: false }));
  });

  it('QA: a forced kind, and clear once the test hooks have pinned the world', () => {
    setWeatherOverride('aurora');
    expect(weatherToday(new Date('2027-02-03T12:00:00Z')).kind).toBe('aurora');
    setWeatherOverride(null);
    pinWeather(true);
    expect(weatherToday(new Date('2027-02-03T12:00:00Z')).kind).toBe('clear');
    setWeatherOverride('rain');
    expect(weatherToday(new Date('2027-02-03T12:00:00Z'))).toMatchObject({ kind: 'rain', night: false });
  });
});

const BASE: RevealInput = {
  day: '2027-04-10',
  hour: 9,
  weather: { day: '2027-04-10', kind: 'clear', strength: 0, night: false },
  season: 'spring',
  grown: [],
  visitors: [],
  find: null,
  story: false,
};

describe('the morning reveal’s rules (moments/morningRules.ts)', () => {
  it('picks in priority order: the weather, a plant that grew, a visitor, a find, the mailbox, a small change', () => {
    expect(REVEAL_ORDER).toEqual(['weather', 'plant', 'visitor', 'find', 'mailbox', 'night', 'frost', 'dew', 'flower']);
    const all: RevealInput = {
      ...BASE,
      weather: weatherOfKind(BASE.day, 'rain'),
      grown: [{ habitId: 'h-read', title: 'Read a page', species: 'birch', stage: 'leafy' }],
      visitors: ['frog'],
      find: { id: 'blue-marble', name: 'Blue marble', where: 'in the toadstool ring' },
      story: true,
    };
    expect(pickReveal(all)).toMatchObject({ kind: 'weather', weather: 'rain', beat: { sky: true }, react: 'look-up' });
    expect(pickReveal({ ...all, weather: BASE.weather })).toMatchObject({ kind: 'plant', line: '“Read a page” has five leaves now.', beat: { focus: { kind: 'plant', id: 'h-read' } } });
    expect(pickReveal({ ...all, weather: BASE.weather, grown: [] })).toMatchObject({ kind: 'visitor', beat: { focus: { kind: 'spot', id: 'visitor:frog' } } });
    expect(VISITOR_AGAIN.frog).toContain(pickReveal({ ...all, weather: BASE.weather, grown: [] }).line);
    expect(pickReveal({ ...all, weather: BASE.weather, grown: [], visitors: [] })).toMatchObject({ kind: 'find', line: 'The blue marble is in the toadstool ring now.', beat: { focus: { kind: 'find', id: 'blue-marble' } } });
    expect(pickReveal({ ...BASE, story: true })).toMatchObject({ kind: 'mailbox', beat: { focus: { kind: 'spot', id: 'mailbox' } } });
    expect(MORNING_MAILBOX).toContain(pickReveal({ ...BASE, story: true }).line);
    // the small changes: dark → the night, winter → frost, the morning → dew, later → a new flower
    expect(pickReveal({ ...BASE, hour: 23 }).kind).toBe('night');
    expect(pickReveal({ ...BASE, hour: 14, dark: 1 }).kind).toBe('night'); // the moonlit garden
    expect(pickReveal({ ...BASE, season: 'winter' })).toMatchObject({ kind: 'frost', detail: 'dew', beat: { lawn: true } });
    expect(pickReveal(BASE)).toMatchObject({ kind: 'dew', detail: 'dew', beat: { lawn: true } });
    expect(pickReveal({ ...BASE, hour: 15 })).toMatchObject({ kind: 'flower', detail: 'flower', beat: { focus: { kind: 'spot', id: 'flower' } } });
  });

  it('only weather that shows now is news: a mist that lifted, a night event by day fall through', () => {
    expect(pickReveal({ ...BASE, hour: 13, weather: weatherOfKind(BASE.day, 'mist') }).kind).toBe('flower');
    expect(pickReveal({ ...BASE, hour: 8, weather: weatherOfKind(BASE.day, 'mist') })).toMatchObject({ kind: 'weather', weather: 'mist', react: null });
    expect(pickReveal({ ...BASE, hour: 10, weather: weatherOfKind(BASE.day, 'aurora') }).kind).toBe('dew');
    expect(pickReveal({ ...BASE, hour: 22, weather: weatherOfKind(BASE.day, 'aurora') })).toMatchObject({ kind: 'weather', react: 'stargaze', beat: { sky: true } });
    expect(pickReveal({ ...BASE, hour: 22, weather: weatherOfKind(BASE.day, 'shooting-stars') })).toMatchObject({ kind: 'weather', react: 'stargaze' });
    expect(pickReveal({ ...BASE, hour: 12, weather: weatherOfKind(BASE.day, 'snow'), season: 'winter' })).toMatchObject({ kind: 'weather', react: 'look-up' });
  });

  it('says the same thing all morning, and something else another day; every line fits the speech chip', () => {
    const r1 = pickReveal({ ...BASE, weather: weatherOfKind(BASE.day, 'rain') });
    expect(pickReveal({ ...BASE, hour: 11, weather: weatherOfKind(BASE.day, 'rain') }).line).toBe(r1.line);
    const lines = new Set(days('2027-04-01', 30).map((d) => dayPick(MORNING_WEATHER.rain, d, 'rain')));
    expect(lines.size).toBe(MORNING_WEATHER.rain.length);
    const every = [...Object.values(MORNING_WEATHER).flat(), ...Object.values(MORNING_SMALL).flat(), ...MORNING_MAILBOX];
    for (const l of every) expect(l.length, l).toBeLessThanOrEqual(CAPS.spoken);
    // a long habit name switches to the plant's kind; a long find name to "the new find"
    expect(plantGrewLine('Take my vitamins with breakfast before the school run', 'berry', 'bud')).toBe('The berry bush has a bud now.');
    expect(findLine('Speckled feather', 'at the far end of the pond').length).toBeLessThanOrEqual(CAPS.spoken);
    expect(findLine('A very long find name indeed for a find', 'at the far end of the pond')).toBe('The new find is at the far end of the pond now.');
  });

  it('a QA preview can ask for one kind (and gets null when that kind can’t show)', () => {
    expect(revealOfKind('plant', BASE)).toBeNull();
    expect(revealOfKind('mailbox', BASE)?.kind).toBe('mailbox');
    expect(revealOfKind('frost', BASE)?.kind).toBe('frost');
    expect(revealOfKind('night', BASE)?.kind).toBe('night');
    expect(revealOfKind('weather', { ...BASE, weather: weatherOfKind(BASE.day, 'aurora') })).toMatchObject({ kind: 'weather', weather: 'aurora' });
    expect(revealOfKind('weather', { ...BASE, hour: 16, weather: weatherOfKind(BASE.day, 'mist') })).toMatchObject({ kind: 'weather', weather: 'mist' });
    expect(isDark(22)).toBe(true);
    expect(isDark(12)).toBe(false);
  });

  it('a plant grew with yesterday’s step: its 7th or 14th day was yesterday (rooting and blooming keep their cards)', () => {
    const today = '2027-04-10';
    const plants = [
      { habitId: 'a', name: 'Read', species: 'birch' as const, place: 'island', rooted: false },
      { habitId: 'b', name: 'Walk', species: 'shrub' as const, place: 'island', rooted: false },
      { habitId: 'c', name: 'Water', species: 'reeds' as const, place: 'island', rooted: false },
      { habitId: 'd', name: 'Rest', species: 'lavender' as const, place: 'waiting', rooted: false },
      { habitId: 'e', name: 'Stretch', species: 'berry' as const, place: 'island', rooted: true },
    ];
    const done = new Map<string, string[]>([
      ['a', days(addDays(today, -7), 7)], // 7 days, the last yesterday → leafy
      ['b', days(addDays(today, -15), 14)], // 14 days, the last the day before yesterday → no news
      ['c', [...days(addDays(today, -14), 14), today]], // 14 by yesterday → a bud (today's check doesn't count)
      ['d', days(addDays(today, -7), 7)], // waiting for a spot: not on the island
      ['e', days(addDays(today, -21), 21)], // rooted: its own card
    ]);
    expect(grownOvernight(plants, done, today, plantStage)).toEqual([
      { habitId: 'a', title: 'Read', species: 'birch', stage: 'leafy' },
      { habitId: 'c', title: 'Water', species: 'reeds', stage: 'bud' },
    ]);
  });

  it('is due on the first open of a day; once a day; set aside on a return day; never before hatching or the tour', () => {
    const base = { today: '2027-04-10', morningOn: '2027-04-09', onboarded: true, tutorialDone: true, hatched: true, lastActiveDay: '2027-04-09', welcomed: false };
    expect(morningDue(base)).toBe('due');
    expect(morningDue({ ...base, morningOn: null })).toBe('due');
    expect(morningDue({ ...base, morningOn: '2027-04-10' })).toBe('no');
    expect(morningDue({ ...base, lastActiveDay: '2027-04-07' })).toBe('skip');
    expect(morningDue({ ...base, welcomed: true })).toBe('skip');
    expect(morningDue({ ...base, lastActiveDay: '2027-04-10' })).toBe('due');
    expect(morningDue({ ...base, hatched: false })).toBe('no');
    expect(morningDue({ ...base, tutorialDone: false })).toBe('no');
    expect(morningDue({ ...base, onboarded: false })).toBe('no');
    // day one has no overnight: from day two
    expect(morningDue({ ...base, hatchDay: '2027-04-10' })).toBe('no');
    expect(morningDue({ ...base, hatchDay: '2027-04-09' })).toBe('due');
  });
});

describe('the moments store keeps the day the reveal last showed', () => {
  it('normalizes it (old saves have none) and saves it', () => {
    expect(normalizeMoments({}).morningOn).toBeNull();
    expect(normalizeMoments({ morningOn: '2027-04-10' }).morningOn).toBe('2027-04-10');
    expect(normalizeMoments({ morningOn: '2027-02-30' }).morningOn).toBeNull();
    expect(normalizeMoments({ morningOn: 42 }).morningOn).toBeNull();
    // the persist spec's trial load keeps it, and an old envelope (v1, without it) loads
    expect(MOMENTS_PERSIST.normalize({ celebrated: [], anniversaries: [], tomorrowSaid: false })).toMatchObject({ morningOn: null });
    useMoments.getState().reset();
    useMoments.getState().markMorning('2027-04-10');
    expect(useMoments.getState().morningOn).toBe('2027-04-10');
    expect(JSON.parse(localStorage.getItem('tc.moments.v1') ?? '{}').state.morningOn).toBe('2027-04-10');
    useMoments.getState().reset();
    expect(useMoments.getState().morningOn).toBeNull();
  });
});

const weights = (o: Partial<WeatherWeights>): WeatherWeights => ({ ...createWeatherWeights(), ...o });
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const sat = (c: THREE.Color) => {
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return hsl.s;
};

describe('the weather in the world (world/weatherWorld.ts)', () => {
  it('leans the palette gently by kind, and not at all when clear', () => {
    const plain = paletteAt(12, 'env-meadow', createPalette());
    const clear = applyWeather(paletteAt(12, 'env-meadow', createPalette()), weights({}));
    expect(clear.skyTop.getHex()).toBe(plain.skyTop.getHex());
    expect(clear.sunIntensity).toBe(plain.sunIntensity);
    expect(clear.fogNear).toBe(plain.fogNear);
    const rain = applyWeather(paletteAt(12, 'env-meadow', createPalette()), weights({ rain: 1 }));
    expect(sat(rain.skyTop)).toBeLessThan(sat(plain.skyTop) * 0.5);
    expect(rain.sunIntensity).toBeLessThan(plain.sunIntensity * 0.6);
    expect(rain.fogNear).toBeLessThan(plain.fogNear);
    expect(rain.lamps).toBeGreaterThan(0.25); // the cottage window glows on a rainy day
    const morning = paletteAt(8, 'env-meadow', createPalette());
    const mist = applyWeather(paletteAt(8, 'env-meadow', createPalette()), weights({ mist: 1 }));
    expect(mist.fogNear).toBeLessThan(9);
    expect(mist.fogFar).toBeLessThan(morning.fogFar * 0.5);
    expect(WEATHER_SKY.uMist.value).toBe(1);
    const snow = applyWeather(paletteAt(12, 'env-meadow', createPalette()), weights({ snow: 1 }));
    expect(lum(snow.skyTop)).toBeGreaterThan(lum(plain.skyTop));
    const night = paletteAt(23, 'env-meadow', createPalette());
    const aurora = applyWeather(paletteAt(23, 'env-meadow', createPalette()), weights({ aurora: 1 }));
    expect(aurora.rim.g).toBeGreaterThan(night.rim.g);
    expect(SKY_SHAPE.uStarsLow.value).toBeGreaterThan(0.5); // stars below the horizon on a night to stay up for
    applyWeather(paletteAt(12, 'env-meadow', createPalette()), weights({}));
    expect(WEATHER_SKY.uMist.value).toBe(0);
  });

  it('eases each kind in by the hour, draws the rain as one Points (no triangles), keeps a flurry on clear winter days', () => {
    const world = new WeatherWorld();
    const camera = new THREE.PerspectiveCamera(30, 0.46, 0.1, 200);
    camera.position.set(1, 5, 10);
    camera.lookAt(0, 0.5, 0);
    camera.updateMatrixWorld();
    const atmo = { share: -1, clear: -1, density: 1, setFallShare(s: number) { this.share = s; }, setSkyClear(k: number) { this.clear = k; } };
    const frame = (w: IslandWeather | null, hour: number, night = 0, winter = 0) => ({ weather: w, hour, night, winter, reduced: false, lowStim: false, camera });
    // the first frame is simply there; after that a change eases in over a couple of seconds
    let W = world.update(0.016, frame(weatherOfKind('2027-04-01', 'rain'), 12), atmo);
    expect(W.rain).toBeGreaterThan(0.7);
    expect(world.rain.visible).toBe(true);
    expect(world.rain).toBeInstanceOf(THREE.Points);
    expect(world.rain.geometry.index).toBeNull();
    W = world.update(0.5, frame(weatherOfKind('2027-04-01', 'clear'), 12), atmo);
    expect(W.rain).toBeGreaterThan(0.4);
    for (let i = 0; i < 20; i += 1) W = world.update(0.25, frame(weatherOfKind('2027-04-01', 'clear'), 12), atmo);
    expect(W.rain).toBe(0);
    expect(world.rain.visible).toBe(false);
    // a mist day at noon has lifted
    for (let i = 0; i < 20; i += 1) W = world.update(0.25, frame(weatherOfKind('2027-04-01', 'mist'), 13), atmo);
    expect(W.mist).toBe(0);
    // winter: a flurry on a clear day, every flake on a snow day
    for (let i = 0; i < 20; i += 1) world.update(0.25, frame(weatherOfKind('2027-01-10', 'clear'), 12, 0, 1), atmo);
    expect(atmo.share).toBeCloseTo(WINTER_FLURRY, 5);
    for (let i = 0; i < 20; i += 1) world.update(0.25, frame(weatherOfKind('2027-01-10', 'snow'), 12, 0, 1), atmo);
    expect(atmo.share).toBe(1);
    // a night of shooting stars: the sky clears above the horizon and the meteors fall in the view's sky
    for (let i = 0; i < 20; i += 1) world.update(0.25, frame(weatherOfKind('2027-08-12', 'shooting-stars'), 23, 1), atmo);
    expect(atmo.clear).toBe(1);
    expect(WEATHER_SKY.uMeteors.value).toBeGreaterThan(0.8);
    expect(world.info().kind).toBe('shooting-stars');
    // a rainbow: the bow is placed where this view sees sky (its top above the view's middle)
    for (let i = 0; i < 20; i += 1) world.update(0.25, frame(weatherOfKind('2027-04-02', 'rainbow'), 11), atmo);
    expect(WEATHER_SKY.uRainbow.value).toBeGreaterThan(0.8);
    const bow = WEATHER_SKY.uBowDir.value;
    const top = new THREE.Vector3().copy(bow).applyAxisAngle(new THREE.Vector3(-bow.z, 0, bow.x).normalize(), WEATHER_SKY.uBowR.value).multiplyScalar(90).project(camera);
    expect(Math.abs(top.x)).toBeLessThan(1);
    expect(top.y).toBeGreaterThan(0);
    expect(top.y).toBeLessThan(1);
  });

  it('the reveal’s sky beat tilts the view up and pulls back on Home; never under reduced motion or Calm', () => {
    const beat = new SkyBeat();
    useMorningBeat.setState({ sky: true, until: Date.now() + 3000 });
    expect(skyBeatOn()).toBe(true);
    const offset = new THREE.Vector3(0, Math.sin(0.49), Math.cos(0.49)).multiplyScalar(10);
    const lens = { x: 0.5, y: 0.5 };
    beat.shape({ view: 'home', reduced: false, lowStim: false, cinematic: false, aspect: 0.46 }, offset, lens);
    expect(beat.active).toBe(true);
    expect(THREE.MathUtils.radToDeg(Math.atan2(offset.y, Math.hypot(offset.x, offset.z)))).toBeCloseTo(16, 3);
    expect(offset.length()).toBeGreaterThan(10.5);
    expect(lens.y).toBeGreaterThan(0.6);
    // the lawn beat leans in and looks further down instead
    useMorningBeat.setState({ sky: false, lawn: true, until: Date.now() + 3000 });
    const down = new THREE.Vector3(0, Math.sin(0.49), Math.cos(0.49)).multiplyScalar(10);
    beat.shape({ view: 'home', reduced: false, lowStim: false, cinematic: false, aspect: 0.46 }, down, { x: 0.5, y: 0.5 });
    expect(beat.lawn).toBe(true);
    expect(THREE.MathUtils.radToDeg(Math.atan2(down.y, Math.hypot(down.x, down.z)))).toBeCloseTo(THREE.MathUtils.radToDeg(0.49) + 7, 3);
    expect(down.length()).toBeLessThan(10);
    useMorningBeat.setState({ sky: true, lawn: false, until: Date.now() + 3000 });
    for (const i of [{ reduced: true }, { lowStim: true }, { cinematic: true }, { watching: true }, { view: 'garden' }]) {
      const o = new THREE.Vector3(0, 4, 9);
      beat.shape({ view: 'home', reduced: false, lowStim: false, cinematic: false, aspect: 0.46, ...i }, o, { x: 0.5, y: 0.5 });
      expect(beat.active, JSON.stringify(i)).toBe(false);
      expect(o.y).toBe(4);
    }
    useMorningBeat.setState({ sky: false, lawn: false, until: 0 });
  });
});

// ------------------------------------------------------------------ the reveal on Home

const home = (...children: ReactNode[]) => render(createElement(MemoryRouter, null, ...children));
const NOW = new Date('2026-12-09T15:00:00Z');
const ALL_LINES = [...Object.values(MORNING_WEATHER).flat(), ...Object.values(MORNING_SMALL).flat(), ...MORNING_MAILBOX];

function hatch(daysAgo: number) {
  const at = new Date(Date.now() - daysAgo * 86_400_000);
  at.setUTCHours(12, 0, 0, 0);
  useProgress.setState({ hatched: true, stage: 2, evolutionHistory: [{ stage: 1, at: at.toISOString(), xp: 0 }], showedUpDays: [addDays(todayKey(), -1)], deckSeed: 'reveal-seed' });
  useProfile.setState({ lastActiveDay: addDays(todayKey(), -1) });
}

describe('the morning reveal on Home (moments/MorningReveal.tsx)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
    localStorage.clear();
    gameEvents.clear();
    __resetLayers();
    __resetMomentGate();
    setWeatherOverride('clear');
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'full' });
    useProgress.getState().reset();
    useHabits.getState().reset();
    useProfile.getState().reset();
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    usePet.getState().reset();
    useMemories.getState().reset();
    useMoments.getState().reset();
    useVisitors.getState().reset();
    useExpeditions.getState().reset();
    useToasts.getState().clear();
    usePetLineStore.setState({ text: null, ambient: false });
    useIslandFocus.setState({ focus: null, n: 0, at: 0 });
    useMorningBeat.setState({ sky: false, lawn: false, react: null, detail: null, detailDay: null, until: 0 });
    useStage.setState({ view: 'home', ready: true, splashUp: false, cinematic: null, petScreen: { x: 0.5, y: 0.4, visible: true }, band: null, renderedHour: 15 });
    document.documentElement.dataset.motion = 'full';
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    setWeatherOverride(null);
  });

  const moments = () => home(createElement(HomeMoments, { host: MOMENTS_HOST }));
  const waitMs = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it('the first calm open of a day: one line, a camera beat, the day marked; nothing else until it ends', () => {
    hatch(49); // 50 days together today: the anniversary card is due as well
    moments();
    waitMs(2400);
    expect(lastTurn('morning')).toBeGreaterThan(0);
    expect(useMoments.getState().morningOn).toBe(todayKey());
    // 15:00 on a clear December day (seasons on: winter): frost on the lawn, the camera leaning in to it
    expect(useMorningBeat.getState()).toMatchObject({ sky: false, lawn: true, detail: 'dew' });
    expect(useIslandFocus.getState().focus).toBeNull();
    waitMs(600);
    expect(MORNING_SMALL.frost).toContain(usePetLineStore.getState().text);
    // nothing else while it holds the stage (the anniversary card waits its turn)
    waitMs(3500);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(sequenceInfo().log.map(([id]) => id)).toEqual(['morning']);
    // then it hands the stage on: the anniversary after the calm gap
    waitMs(4000);
    expect(screen.getByRole('alertdialog', { name: '50 days together' })).toBeTruthy();
    expect(sequenceInfo().log.map(([id]) => id)).toEqual(['morning', 'anniversary']);
  });

  it('a second open that day: nothing', () => {
    hatch(10);
    useMoments.setState({ morningOn: todayKey() });
    moments();
    waitMs(8000);
    expect(lastTurn('morning')).toBe(0);
    expect(usePetLineStore.getState().text).toBeNull();
  });

  it('the day’s weather comes first, framed in the sky, with Mallow looking up', () => {
    hatch(10);
    setWeatherOverride('rain');
    moments();
    waitMs(3000);
    expect(useMorningBeat.getState()).toMatchObject({ sky: true, react: 'look-up' });
    expect(skyBeatOn()).toBe(true);
    expect(MORNING_WEATHER.rain).toContain(usePetLineStore.getState().text);
    waitMs(3000);
    expect(skyBeatOn()).toBe(false);
  });

  it('away 2+ days: the welcome back says hello and the reveal is set aside for the day', () => {
    hatch(10);
    useProfile.setState({ lastActiveDay: addDays(todayKey(), -3) });
    moments();
    waitMs(8000);
    expect(lastTurn('morning')).toBe(0);
    expect(useMoments.getState().morningOn).toBe(todayKey());
    expect(ALL_LINES).not.toContain(usePetLineStore.getState().text);
  });

  it('a tucked-in Mallow: it waits for the morning wake and its good-morning line, then shows', () => {
    vi.setSystemTime(new Date('2026-12-09T08:30:00Z'));
    hatch(10);
    usePet.setState({ asleep: true, lastCare: { tuck: Date.parse('2026-12-08T22:30:00Z') } });
    moments();
    waitMs(1000);
    expect(usePet.getState().asleep).toBe(false); // MorningWake
    expect(lastTurn('morning')).toBe(0);
    // (b7 lead: sampled as the turn starts, not at a fixed time — the reveal is a glance now, its line 3.8 s)
    for (let waited = 0; lastTurn('morning') === 0 && waited < 12_000; waited += 250) waitMs(250);
    expect(lastTurn('morning')).toBeGreaterThan(0);
    waitMs(600); // the line starts as the camera arrives (at once in a still frame)
    expect(ALL_LINES).toContain(usePetLineStore.getState().text);
  });

  it('a story in the mailbox doesn’t hold it back: it points at the mailbox (the story opens later, on its turn)', () => {
    hatch(10);
    const story: Expedition = { id: 'trip-1', kind: 'trip', world: 'env-meadow', storyId: 'trip-meadow-kite', postcardId: null, keepsakeId: null, tripNumber: 1, dateKey: addDays(todayKey(), -1), packedAt: Date.now() - 86_400_000, departedAt: Date.now() - 86_000_000, departedDay: addDays(todayKey(), -1), returnedAt: Date.now() - 3_600_000, toldAt: null };
    useExpeditions.setState({ stories: [story] } as never);
    moments();
    waitMs(2600);
    expect(useIslandFocus.getState().focus).toMatchObject({ kind: 'spot', id: 'mailbox' });
    waitMs(600);
    expect(MORNING_MAILBOX).toContain(usePetLineStore.getState().text);
  });

  it('reduced motion: a still frame — no camera move, no reaction — just the line', () => {
    hatch(10);
    useSettings.getState().set({ motion: 'reduced' });
    setWeatherOverride('rain');
    moments();
    waitMs(2600);
    expect(lastTurn('morning')).toBeGreaterThan(0);
    expect(useIslandFocus.getState().focus).toBeNull();
    expect(useMorningBeat.getState()).toMatchObject({ sky: false, lawn: false, react: null });
    expect(MORNING_WEATHER.rain).toContain(usePetLineStore.getState().text);
  });

  it('fewer surprises: it waits behind the Today note, “Show me what changed”', () => {
    hatch(10);
    useSettings.getState().setCalm({ fewerSurprises: true });
    moments();
    render(createElement('div', null, createElement('div', { id: 'tc-today-notice' }), createElement(CalmNotes, { asleep: false, world: true, wake: 0 })));
    // (in steps: the note settles on its own timer once the waiting list has reached it)
    waitMs(2000);
    waitMs(2000);
    expect(lastTurn('morning')).toBe(0);
    expect(useMomentGate.getState().waiting).toContain('morning');
    expect(screen.getByRole('button', { name: 'Show me what changed' })).toBeTruthy();
    act(() => void showNext(() => true));
    waitMs(2500);
    expect(lastTurn('morning')).toBeGreaterThan(0);
    expect(useMoments.getState().morningOn).toBe(todayKey());
  });
});
