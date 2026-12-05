/**
 * Splash v4 (opening scope): the camera push on depth planes, the title streak, the rising light, the fly-through
 * hand-off that dives deeper when the world's camera waits high above the island, and Calm mode's low stimulation
 * (v3's motion only). The D-060 lift rules stay exactly as they are (tests/unit/splash.test.tsx checks those too).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, render } from '@testing-library/react';
import { SplashScreen } from '@/app/SplashScreen';
import { useWorldStatus } from '@/app/worldStatus';
import { __resetLayers } from '@/design-system';
import { useStage } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

const splash = () => document.querySelector<HTMLElement>('[role="status"][aria-label="Loading Mallow Days"]');
const fake = () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
  vi.setSystemTime(new Date('2026-11-28T12:00:00Z'));
};
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const setLowStim = (on: boolean) => useSettings.setState({ calm: { lowStim: on, fewerSurprises: false } } as never);

let root: HTMLDivElement;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset.daypart;
  useSettings.getState().set({ timeZone: 'UTC', motion: 'full' });
  setLowStim(false);
  useProfile.getState().reset();
  useProgress.getState().reset();
  usePet.getState().reset();
  useStage.setState({ view: 'hidden', ready: false, splashUp: false, band: null, onboardingProgress: null, petScreen: { x: 0.5, y: 0.3, visible: false } });
  useWorldStatus.setState({ failed: false });
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});
afterEach(() => {
  cleanup();
  __resetLayers();
  root.remove();
  setLowStim(false);
  vi.useRealTimers();
});

function screenArrives(view: 'home' | 'onboarding') {
  root.appendChild(document.createElement('main'));
  act(() => useStage.setState({ view }));
}

describe('v4 composition', () => {
  it('puts the sky on depth planes under one camera push, with a rising light and a streak in the title', () => {
    render(<SplashScreen />);
    const el = splash()!;
    for (const plane of ['.tcs-z1', '.tcs-z2', '.tcs-z3']) expect(el.querySelector(`.tcs-pz${plane}`)).not.toBeNull();
    // far plane: stars and the sun; mid: the shaded clouds and the motes; near: the soft near clouds
    expect(el.querySelector('.tcs-z1 .tcs-rise .tcs-orb')).not.toBeNull();
    expect(el.querySelector('.tcs-z1 .tcs-rise .tcs-bloom')).not.toBeNull();
    expect(el.querySelector('.tcs-z2 .tcs-mid')).not.toBeNull();
    expect(el.querySelector('.tcs-z2 .tcs-motes')).not.toBeNull();
    expect(el.querySelector('.tcs-z3 .tcs-near')).not.toBeNull();
    // the streak crosses the wordmark, and stays out of the accessible name
    const word = el.querySelector('.tcs-word')!;
    expect(word.querySelector('.tcs-streak')).toHaveAttribute('aria-hidden', 'true');
    expect(word).toHaveAttribute('aria-label', 'Mallow Days');
    // every cloud knows which way it leaves the lens
    for (const c of el.querySelectorAll<HTMLElement>('.tcs-cloud, .tcs-fog')) expect(c.style.getPropertyValue('--fy')).toMatch(/^-?\d+vh$/);
  });

  it('the night moon rises with its bloom too', () => {
    document.documentElement.dataset.daypart = 'night';
    render(<SplashScreen />);
    expect(splash()!.querySelector('.tcs-rise .tcs-bloom + .tcs-moon')).not.toBeNull();
  });
});

describe('the hand-off', () => {
  it('first run: the companion dives deeper, toward a seed far below the waiting camera', () => {
    fake();
    render(<SplashScreen />);
    screenArrives('onboarding');
    act(() => useStage.setState({ ready: true, petScreen: { x: 0.5, y: 0.34, visible: true } }));
    tick(1500);
    expect(splash()).toHaveClass('tcs-leave');
    expect(splash()!.style.getPropertyValue('--ds')).toBe('0.30');
    // …and dissolves into the clouds on the way, so it never sits over the seed as a second companion
    expect(splash()).toHaveClass('tcs-deep');
  });

  it('a later onboarding step, or a world that cannot run, keeps the v3 dive (the camera is not up in the clouds)', () => {
    fake();
    render(<SplashScreen />);
    screenArrives('onboarding');
    act(() => useStage.setState({ ready: true, onboardingProgress: 3 / 7 }));
    tick(1500);
    expect(splash()!.style.getPropertyValue('--ds')).toBe('0.55');
    cleanup();
    __resetLayers();
    sessionStorage.clear();
    useStage.setState({ onboardingProgress: 0, ready: false });
    useWorldStatus.setState({ failed: true });
    render(<SplashScreen />);
    act(() => useStage.setState({ ready: true }));
    tick(1500);
    expect(splash()!.style.getPropertyValue('--ds')).toBe('0.55');
  });

  it('returning people (a replayed welcome) keep the v3 dive', () => {
    fake();
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true }, version: 1 }));
    useProgress.getState().hatch();
    render(<SplashScreen />);
    screenArrives('onboarding');
    act(() => useStage.setState({ ready: true }));
    tick(500);
    expect(splash()).toHaveClass('tcs-leave');
    expect(splash()!.style.getPropertyValue('--ds')).toBe('0.55');
    expect(splash()).not.toHaveClass('tcs-deep');
  });

  it('low stimulation keeps the v3 dive too (the world’s camera does not fly)', () => {
    fake();
    setLowStim(true);
    render(<SplashScreen />);
    screenArrives('onboarding');
    act(() => useStage.setState({ ready: true }));
    tick(1500);
    expect(splash()).toHaveClass('tcs-leave');
    expect(splash()!.style.getPropertyValue('--ds')).toBe('0.55');
  });
});

describe('Calm mode’s low stimulation', () => {
  it('keeps v3’s motion (tcs-lowstim) and never changes when the splash lifts', () => {
    fake();
    setLowStim(true);
    render(<SplashScreen />);
    const el = splash()!;
    expect(el).toHaveClass('tcs-full', 'tcs-lowstim');
    screenArrives('onboarding');
    act(() => useStage.setState({ ready: true }));
    tick(1300);
    expect(el).not.toHaveClass('tcs-leave'); // still the first run's 1400 ms minimum
    tick(200);
    expect(el).toHaveClass('tcs-leave');
  });

  it('its class never collides with the low sun’s (.tcs-low sizes the dawn and dusk sun)', () => {
    setLowStim(true);
    document.documentElement.dataset.daypart = 'dusk';
    render(<SplashScreen />);
    expect(splash()).not.toHaveClass('tcs-low');
    expect(splash()!.querySelector('.tcs-sun.tcs-low')).not.toBeNull();
    expect(block).not.toMatch(/\.tcs-low[ .:][^{]*\{[^}]*(animation|display|--fs)/);
  });

  it('reduced motion wins: the still composition, without the low-stimulation class', () => {
    setLowStim(true);
    useSettings.getState().set({ motion: 'reduced' });
    render(<SplashScreen />);
    expect(splash()).toHaveClass('tcs-calm');
    expect(splash()).not.toHaveClass('tcs-lowstim');
  });
});

/* ------------------------------------------------------------------------------------------------ the CSS */

const css = readFileSync(resolve(__dirname, '../../src/index.css'), 'utf8');
const block = css.slice(css.indexOf('Splash v3 + v4'), css.indexOf('end splash ='));
const keyframes = (name: string) => new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\} *\\n`).exec(block)?.[1] ?? '';

describe('v4 motion stays cheap, calm and flash-free', () => {
  it('animates transform and opacity only (compositor), like v3', () => {
    for (const name of ['tcs-push', 'tcs-rise', 'tcs-bloom', 'tcs-swell', 'tcs-streak', 'tcs-title-out', 'tcs-pass', 'tcs-part']) {
      const body = keyframes(name);
      expect(body, name).not.toBe('');
      const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      for (const p of props) expect(['transform', 'opacity'], `${name}: ${p}`).toContain(p);
    }
  });

  it('everything v4 adds leaves with the hand-off (nothing lingers over the world, nothing pops off at unmount)', () => {
    const fades = /\.tcs-leave :is\((\.tcs-stars[^)]*)\) \{ animation: tcs-out/.exec(block)![1]!;
    for (const cls of ['.tcs-stars', '.tcs-orb', '.tcs-rays', '.tcs-motes', '.tcs-bloom']) expect(fades).toContain(cls);
    // the streak lives in the lockup, which leaves first (returning: up and away from Home's sheet, quicker)
    expect(block).toMatch(/\.tcs-leave \.tcs-lockup \{ animation: tcs-title-out/);
    expect(block).toMatch(/\.tcs-quick\.tcs-leave \.tcs-lockup \{ animation: tcs-up-out calc\(var\(--to\) \* \.2\)/);
    // a first run's companion dissolves on its way down to the far seed
    expect(block).toMatch(/\.tcs-leave\.tcs-deep \.tcs-enter \{ animation: tcs-out/);
  });

  it('the title beat is a soft angled glint, never a line through the letters', () => {
    const rule = /\.tcs-streak \{[^}]*\}/.exec(block)![0];
    expect(rule).toMatch(/radial-gradient\(9% 56% at 50% 50%/); // a soft ellipse, skewed into a diagonal as it moves
    expect(keyframes('tcs-streak')).toMatch(/skewX\(-16deg\)/);
    expect(rule).not.toMatch(/100% \.0\d+em/); // no hairline layer
    expect(rule).toMatch(/mix-blend-mode: screen/);
  });

  it('the streak crosses once, slowly (no flashing): one run, at least half a second', () => {
    const rule = /\.tcs-streak \{[^}]*animation: tcs-streak ([\d.]+)s[^;]*;/.exec(block)!;
    expect(Number(rule[1])).toBeGreaterThanOrEqual(0.5);
    expect(rule[0]).not.toMatch(/infinite/);
    const quick = /\.tcs-quick \.tcs-streak \{ animation-duration: ([\d.]+)s/.exec(block)!;
    expect(Number(quick[1])).toBeGreaterThanOrEqual(0.5);
  });

  it('the push stays a gentle drift (≤ 1.08× for the stage, near clouds fastest, far banks still)', () => {
    const pz = (cls: string) => Number(new RegExp(`\\.${cls} \\{ --pz: ([\\d.]+); \\}`).exec(block)![1]);
    expect(pz('tcs-stage')).toBeLessThanOrEqual(1.08);
    expect(pz('tcs-z3')).toBeGreaterThan(pz('tcs-z2'));
    expect(pz('tcs-z2')).toBeGreaterThan(pz('tcs-z1'));
    expect(pz('tcs-z1')).toBeLessThanOrEqual(1.02);
    expect(block).not.toMatch(/\.tcs-backdrop[^{]*\{[^}]*tcs-push/); // the far banks are never pushed
  });

  it('reduced motion stops everything; low stimulation drops the push, rise, bloom, streak and fly-through', () => {
    expect(block).toMatch(/\.tcs-calm, \.tcs-calm \*, \.tcs-calm \*::after \{ animation: none !important;/);
    expect(block).toMatch(/\.tcs-lowstim :is\(\.tcs-pz, \.tcs-stage, \.tcs-rise\) \{ animation: none; \}/);
    expect(block).toMatch(/\.tcs-lowstim :is\(\.tcs-bloom, \.tcs-streak\) \{ display: none; \}/);
    expect(block).toMatch(/\.tcs-lowstim :is\(\.tcs-mid, \.tcs-near\) \{ --fs: 1\.3; \}/);
    // (its rays fade in as in v3, and still fade out with the hand-off: the rule never outranks the leave)
    expect(block).toMatch(/\.tcs-lowstim:not\(\.tcs-leave\) \.tcs-rays \{ animation-name: tcs-in; \}/);
  });
});
