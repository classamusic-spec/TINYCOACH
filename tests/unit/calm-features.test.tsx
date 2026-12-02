/**
 * Calm batch, the rest: onboarding's "What helps you?" (its mapping and the step), the preferences store, the sensory
 * check-in (saved with the mood entry as a fact, ideas added to today), the guided reset, Settings → Calm mode, and
 * low stimulation in the effects (a third of the particles, quieter shorter celebrations, fewer fly-orbs).
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers } from '@/design-system';
import { CalmSettings } from '@/features/calm/CalmSettings';
import { HELPS, helpsFrom, helpsPatch, QUIET_MASTER, USUAL_MASTER, type HelpsState } from '@/features/calm/helps';
import { HelpsStep } from '@/features/calm/HelpsStep';
import { ResetGuide } from '@/features/calm/ResetGuide';
import { SenseCheck } from '@/features/calm/SenseCheck';
import { breathAt, IDEAS_FOR, RESETS, SENSES } from '@/features/calm/senses';
import { flyOrbs } from '@/features/home/flyOrb';
import { todayKey } from '@/game/services/progression';
import { logMood } from '@/game/services/moodService';
import { LOW_STIM_SHARE, VfxSystem } from '@/game/vfx/VfxSystem';
import { buildAtmosphere, particleDensity } from '@/game/world/atmosphere';
import { CALM_CATEGORY_GAIN, sound } from '@/sound/soundEngine';
import { normalizeMood, useMood } from '@/stores/moodStore';
import { normalizePrefs, PREFS_PERSIST, usePrefs } from '@/stores/prefsStore';
import { knownStoreKeys, trialLoad } from '@/stores/persistRegistry';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: ReactNode }) => children };
});

const NOW = new Date('2026-12-09T15:00:00Z');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(NOW);
  __resetLayers();
  useSettings.getState().reset();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced' });
  usePrefs.getState().reset();
  useMood.getState().clear();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete document.documentElement.dataset.calm;
});

/* ------------------------------------------------------------- what helps you */

const base = (): HelpsState => ({
  calm: { lowStim: false, fewerSurprises: false },
  experience: 'standard',
  sound: { master: 0.8, ambient: true },
  remindersOn: false,
  shortSteps: false,
  timers: false,
});

describe('"What helps you?": the mapping', () => {
  it('seven literal choices, each with one line', () => {
    expect(HELPS.map((h) => h.label)).toEqual(['Fewer surprises', 'Calm visuals', 'Short steps', 'Timers help me', 'Reminders help me', 'Quiet sounds', 'One thing at a time']);
    for (const h of HELPS) {
      expect(h.body.length).toBeLessThanOrEqual(48);
      expect(h.body).not.toMatch(/ADHD|autis|diagnos|treat|disorder/i);
    }
  });

  it('each pick sets its setting; nothing picked sets everything off and leaves the sound alone', () => {
    const all = helpsPatch(HELPS.map((h) => h.id), base());
    expect(all).toEqual({
      calm: { lowStim: true, fewerSurprises: true },
      experience: 'simplified',
      sound: { master: QUIET_MASTER, ambient: false },
      remindersOn: true,
      shortSteps: true,
      timers: true,
    });
    const before = base();
    const none = helpsPatch([], before);
    expect(none).toEqual(before);
    expect(none.sound).toBe(before.sound); // (untouched)
  });

  it('starts with what is set now; unpicking "Quiet sounds" brings the usual sound back', () => {
    const quiet: HelpsState = { ...base(), sound: { master: 0.3, ambient: false }, experience: 'simplified', calm: { lowStim: true, fewerSurprises: false } };
    expect(helpsFrom(quiet).sort()).toEqual(['calm-visuals', 'one-thing', 'quiet-sounds']);
    expect(helpsPatch(['quiet-sounds'], quiet).sound).toEqual({ master: 0.3, ambient: false }); // still quiet: untouched
    expect(helpsPatch([], quiet).sound).toEqual({ master: USUAL_MASTER, ambient: true });
    // a quieter volume than the preset is kept as it is
    expect(helpsPatch(['quiet-sounds'], { ...base(), sound: { master: 0.2, ambient: true } }).sound).toEqual({ master: 0.2, ambient: false });
  });
});

describe('"What helps you?": the step', () => {
  const step = (replay = false, onDone = vi.fn()) => render(createElement(HelpsStep, { replay, onDone }));

  it('"Continue" saves the picks: Calm mode, Simplified mode, quiet sound, reminders, short steps', () => {
    const onDone = vi.fn();
    step(false, onDone);
    expect(screen.getByRole('heading', { name: 'What helps you?' })).toBeInTheDocument();
    expect(screen.getByText('Pick any that fit. You can change these anytime in Settings.')).toBeInTheDocument();
    for (const name of [/Fewer surprises/, /Calm visuals/, /Quiet sounds/, /One thing at a time/, /Short steps/, /Reminders help me/]) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByRole('button', { name: /Timers help me/ })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    const s = useSettings.getState();
    expect(s.calm).toEqual({ lowStim: true, fewerSurprises: true });
    expect(s.experience).toBe('simplified');
    expect(s.sound).toMatchObject({ master: QUIET_MASTER, ambient: false });
    expect(s.notifications.enabled).toBe(true);
    expect(usePrefs.getState()).toMatchObject({ shortSteps: true, timers: false });
    expect(JSON.parse(localStorage.getItem('tc.prefs.v1')!).state).toMatchObject({ shortSteps: true, timers: false });
    // Back to the step: it shows the choices as they are now
    cleanup();
    step();
    expect(screen.getByRole('button', { name: /Fewer surprises/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Quiet sounds/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /Quiet sounds/ }));
    fireEvent.click(screen.getByRole('button', { name: /One thing at a time/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(useSettings.getState().sound).toMatchObject({ master: USUAL_MASTER, ambient: true });
    expect(useSettings.getState().experience).toBe('standard');
  });

  it('"Skip" changes nothing, and nothing is written for the preferences', () => {
    const onDone = vi.fn();
    step(false, onDone);
    fireEvent.click(screen.getByRole('button', { name: /Fewer surprises/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(useSettings.getState().calm).toEqual({ lowStim: false, fewerSurprises: false });
    expect(localStorage.getItem('tc.prefs.v1')).toBeNull();
  });

  it('a replay never saves a pick', () => {
    step(true);
    fireEvent.click(screen.getByRole('button', { name: /Calm visuals/ }));
    fireEvent.click(screen.getByRole('button', { name: /Timers help me/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(useSettings.getState().calm.lowStim).toBe(false);
    expect(usePrefs.getState().timers).toBe(false);
  });
});

/* ------------------------------------------------------------- the preferences store */

describe('tc.prefs.v1', () => {
  it('is a registered store: damaged saves load safely, and only today’s ideas show', () => {
    expect(knownStoreKeys()).toContain('tc.prefs.v1');
    expect(PREFS_PERSIST.version).toBe(1);
    expect(normalizePrefs({ shortSteps: 'yes', timers: true, today: { day: '2026-12-09', ideas: ['ears', 'nope', 'ears', 'water'] }, extra: 1 })).toEqual({
      shortSteps: false,
      timers: true,
      today: { day: '2026-12-09', ideas: ['ears', 'water'] },
    });
    expect(normalizePrefs({ today: { day: 'soon', ideas: ['ears'] } }).today).toBeNull();
    expect(trialLoad('tc.prefs.v1', JSON.stringify({ state: { timers: true }, version: 1 }))).toEqual({ shortSteps: false, timers: true, today: null });
    const p = usePrefs.getState();
    p.addToToday('quiet', '2026-12-08');
    p.addToToday('water', '2026-12-09'); // a new day starts a new list
    p.addToToday('water', '2026-12-09');
    expect(usePrefs.getState().today).toEqual({ day: '2026-12-09', ideas: ['water'] });
    usePrefs.getState().removeFromToday('water', '2026-12-09');
    expect(usePrefs.getState().today).toBeNull();
  });
});

/* ------------------------------------------------------------- the sensory check-in */

describe('the sensory check-in', () => {
  it('four literal answers, one or two resets each ("Just right" needs none), all under 2 minutes', () => {
    expect(SENSES.map((s) => s.label)).toEqual(['Too loud', 'Too bright', 'Too busy', 'Just right']);
    for (const s of SENSES) expect(IDEAS_FOR[s.id].length).toBeLessThanOrEqual(2);
    expect(IDEAS_FOR.right).toEqual([]);
    for (const r of Object.values(RESETS)) expect(r.seconds).toBeLessThanOrEqual(120);
    expect(breathAt(0)).toEqual({ phase: 'in', k: 0 });
    expect(breathAt(5000)).toEqual({ phase: 'out', k: 1 / 6 });
    expect(breathAt(10_000).phase).toBe('in');
  });

  it('the answer is saved with the mood entry as a fact; an idea can be added to today; Skip saves nothing', () => {
    const { entry } = logMood({ mood: 'overwhelmed', now: NOW });
    render(createElement(MemoryRouter, null, createElement(SenseCheck, { entryId: entry.id })));
    expect(screen.getByRole('heading', { name: 'How is it around you right now?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Too loud' }));
    expect(useMood.getState().entries[0]).toMatchObject({ id: entry.id, mood: 'overwhelmed', sense: 'loud' });
    expect(JSON.parse(localStorage.getItem('tc.mood.v1')!).state.entries[0].sense).toBe('loud');
    expect(screen.getByText('Saved with today’s check-in.')).toBeInTheDocument();
    const ideas = screen.getAllByRole('listitem');
    expect(ideas.map((li) => li.querySelector('p')!.textContent)).toEqual(['Put on headphones or cover your ears', 'Breathe with Mallow for 1 minute']);
    fireEvent.click(within(ideas[0]!).getByRole('button', { name: 'Add to today' }));
    expect(usePrefs.getState().today).toEqual({ day: todayKey(), ideas: ['ears'] });
    expect(within(ideas[0]!).getByText('Added to Today on Home.')).toBeInTheDocument();
    // a different answer replaces the fact (one per entry)
    fireEvent.click(screen.getByRole('radio', { name: 'Just right' }));
    expect(useMood.getState().entries[0]!.sense).toBe('right');
    expect(screen.getByText('Good. Nothing to change.')).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    cleanup();
    // Skip: nothing saved
    const second = logMood({ mood: 'calm', now: NOW }).entry;
    render(createElement(MemoryRouter, null, createElement(SenseCheck, { entryId: second.id })));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByRole('heading', { name: 'How is it around you right now?' })).toBeNull();
    expect(useMood.getState().entries.find((e) => e.id === second.id)!.sense).toBeUndefined();
  });

  it('older mood entries load as they are; a damaged answer is dropped', () => {
    const at = NOW.toISOString();
    const loaded = normalizeMood({ entries: [{ id: 'a', mood: 'calm', dateKey: '2026-12-09', at, note: '' }, { id: 'b', mood: 'calm', dateKey: '2026-12-09', at, note: '', sense: 'smelly' }, { id: 'c', mood: 'calm', dateKey: '2026-12-09', at, note: '', sense: 'bright' }] });
    expect(loaded.entries.map((e) => e.sense)).toEqual([undefined, undefined, 'bright']);
    expect('sense' in loaded.entries[0]!).toBe(false);
  });

  it('"Do it now": a short guided reset; the ring fills, then "Add 1 minute" or "Done for now" (never a failure)', () => {
    const onClose = vi.fn();
    render(createElement(ResetGuide, { idea: 'water', onClose }));
    const dialog = screen.getByRole('alertdialog', { name: 'Cold water on your wrists' });
    expect(within(dialog).queryByRole('button', { name: 'Add 1 minute' })).toBeNull();
    act(() => vi.advanceTimersByTime(31_000));
    expect(within(dialog).getByText('That was 30 seconds. Well done for taking a break.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add 1 minute' }));
    expect(within(dialog).queryByText(/That was/)).toBeNull();
    act(() => vi.advanceTimersByTime(61_000));
    expect(within(dialog).getByText('That was 2 minutes. Well done for taking a break.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Done for now' }));
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it('"Dim the screen" turns on Calm visuals and the dark theme for this session, says so, and can be undone', () => {
    useSettings.getState().set({ theme: 'light' });
    render(createElement(ResetGuide, { idea: 'dim', onClose: () => {} }));
    expect(useSettings.getState()).toMatchObject({ theme: 'dark', calm: { lowStim: true }, sessionDim: { theme: 'light', lowStim: false } });
    expect(JSON.parse(localStorage.getItem('tc.settings.v1')!).state).toMatchObject({ theme: 'light', calm: { lowStim: false } });
    expect(screen.getByText('The dark theme and Low stimulation are on until you close the app.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useSettings.getState()).toMatchObject({ theme: 'light', calm: { lowStim: false }, sessionDim: null });
    expect(screen.getByText('Your usual look is back.')).toBeInTheDocument();
  });
});

/* ------------------------------------------------------------- Settings */

describe('Settings → Calm mode', () => {
  it('two switches with one literal line each, the preferences, and the session dim’s Undo', () => {
    render(createElement(CalmSettings));
    const low = screen.getByRole('switch', { name: /^Low stimulation/ });
    const fewer = screen.getByRole('switch', { name: /^Fewer surprises/ });
    expect(screen.getByText('Softer colours, fewer moving sparkles, quieter celebration sounds and no flashing.')).toBeInTheDocument();
    fireEvent.click(low);
    fireEvent.click(fewer);
    expect(useSettings.getState().calm).toEqual({ lowStim: true, fewerSurprises: true });
    fireEvent.click(screen.getByRole('switch', { name: /^Timers help me/ }));
    expect(usePrefs.getState().timers).toBe(true);
    act(() => useSettings.getState().dimForSession());
    expect(screen.getByText('The screen is dimmed until you close the app.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useSettings.getState().sessionDim).toBeNull();
    expect(useSettings.getState().calm.lowStim).toBe(true); // the person's own switch stays
  });
});

/* ------------------------------------------------------------- low stimulation in the effects */

describe('low stimulation in the effects', () => {
  /** A 2D context that draws nothing (jsdom has no canvas). */
  const noCanvas = () =>
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () =>
        new Proxy({}, { get: (_t, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D,
    );

  it('bursts and single sparkles: about a third', () => {
    noCanvas();
    const v = new VfxSystem();
    v.burst('sparkle', new THREE.Vector3(), { count: 30 });
    expect(v.activeCount).toBe(30);
    const calm = new VfxSystem();
    calm.lowStim = true;
    calm.burst('sparkle', new THREE.Vector3(), { count: 30 });
    expect(calm.activeCount).toBe(Math.round(30 * LOW_STIM_SHARE));
    for (let i = 0; i < 9; i += 1) calm.emit('sparkle', new THREE.Vector3(), new THREE.Vector3());
    expect(calm.activeCount).toBe(10 + 3);
    vi.restoreAllMocks();
  });

  it('motes, falling petals, snow and rain: a third of them drawn', () => {
    noCanvas();
    const a = buildAtmosphere(null);
    const rain = a.group.children.find((o) => (o as THREE.LineSegments).isLineSegments) as THREE.LineSegments;
    a.setDensity(LOW_STIM_SHARE);
    expect(particleDensity()).toBeCloseTo(1 / 3);
    expect(a.density).toBeCloseTo(1 / 3);
    expect(rain.geometry.drawRange.count).toBe(Math.round(500 / 3) * 2);
    a.setDensity(1);
    expect(rain.geometry.drawRange.count).toBe(1000);
    vi.restoreAllMocks();
  });

  it('celebration sounds are quieter (and stop sooner); other sounds are untouched', () => {
    sound.setCategoryVolume('reward', 0.9);
    sound.setCategoryVolume('ui', 0.8);
    sound.setLowStim(true);
    expect(sound.busLevel('reward')).toBeCloseTo(0.9 * CALM_CATEGORY_GAIN.reward!);
    expect(sound.busLevel('ui')).toBeCloseTo(0.8);
    sound.setLowStim(false);
    expect(sound.busLevel('reward')).toBeCloseTo(0.9);
  });

  it('fly-orbs: one instead of three, and three sparkles instead of eight', () => {
    const animate = vi.fn(() => ({ onfinish: null }));
    (Element.prototype as unknown as { animate: unknown }).animate = animate;
    const target = document.createElement('div');
    target.id = 'tc-xp-target';
    document.body.appendChild(target);
    document.documentElement.dataset.motion = 'full';
    flyOrbs({ from: { x: 10, y: 10 }, targetId: 'tc-xp-target', count: 3 });
    expect(animate).toHaveBeenCalledTimes(3);
    animate.mockClear();
    document.documentElement.dataset.calm = 'low';
    flyOrbs({ from: { x: 10, y: 10 }, targetId: 'tc-xp-target', count: 3 });
    expect(animate).toHaveBeenCalledTimes(1);
    target.remove();
    document.documentElement.dataset.motion = 'reduced';
  });
});
