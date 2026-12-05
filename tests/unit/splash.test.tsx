/**
 * Splash v3 (src/app/SplashScreen.tsx, src/app/splash/*): the D-060 lift rules are unchanged, the hero is the
 * person's own companion, the dewdrop follows the real load signals, the hand-off unmounts everything, reduced
 * motion gets the calm version, the boot sky in index.html paints the same sky (for every hour, even with storage
 * blocked), and the text keeps its contrast at every time of day.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, render } from '@testing-library/react';
import { SplashScreen, SKIES, skyForHour, type SplashSky } from '@/app/SplashScreen';
import { useWorldStatus } from '@/app/worldStatus';
import { EXIT_MS, FIRST_RUN_MIN_MS, HARD_MAX_MS, liftDue, loadLevel, minShowMs, RETURNING_MIN_MS, SOFT_MAX_MS, WAITING_HINT_MS } from '@/app/splash/lift';
import { CLOUD, INK, ORB } from '@/app/splash/looks';
import { __resetLayers } from '@/design-system';
import { useStage } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

const SKY_NAMES: SplashSky[] = ['dawn', 'day', 'dusk', 'night'];
const splash = () => document.querySelector<HTMLElement>('[role="status"][aria-label="Loading Mallow Days"]');
const hero = () => document.querySelector<HTMLElement>('.tcs-hero');
const level = () => [...(document.querySelector<HTMLElement>('.tcs-level')?.classList ?? [])].find((c) => c.startsWith('tcs-lv'));
/** Fake timers at noon UTC (the settings follow UTC here), so a returning companion is awake. */
const fake = () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
  vi.setSystemTime(new Date('2026-11-28T12:00:00Z'));
};
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

let root: HTMLDivElement;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset.daypart;
  useSettings.getState().set({ timeZone: 'UTC', motion: 'full' });
  useProfile.getState().reset();
  useProgress.getState().reset();
  usePet.getState().reset();
  useStage.setState({ view: 'hidden', ready: false, splashUp: false, petScreen: { x: 0.5, y: 0.3, visible: false } });
  useWorldStatus.setState({ failed: false });
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});
afterEach(() => {
  cleanup();
  __resetLayers();
  root.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Someone who already has a garden (the splash reads the saved profile to tell). */
function returning(stage: number) {
  localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true }, version: 1 }));
  useProgress.getState().hatch();
  useProgress.setState({ stage });
}

/** The routed screen appears (a <main>) and, on a 3D screen, announces its view. */
function screenArrives(view: 'home' | 'onboarding' | 'hidden' = 'home') {
  root.appendChild(document.createElement('main'));
  act(() => useStage.setState({ view }));
}

describe('lift rules (D-060, unchanged)', () => {
  it('keeps the minimums and caps', () => {
    expect([FIRST_RUN_MIN_MS, RETURNING_MIN_MS, SOFT_MAX_MS, HARD_MAX_MS]).toEqual([1400, 350, 4500, 12000]);
    expect(minShowMs(false, false)).toBe(1400);
    expect(minShowMs(true, false)).toBe(350);
    expect(minShowMs(false, true)).toBe(700);
    expect(minShowMs(true, true)).toBe(200);
  });

  it('lifts only when the screen exists and the world is done, never before the minimum', () => {
    const base = { mounted: true, worldDone: true, returning: false, reduce: false };
    expect(liftDue({ ...base, elapsed: 1399 })).toBe(false);
    expect(liftDue({ ...base, elapsed: 1400 })).toBe(true);
    expect(liftDue({ ...base, elapsed: 3000, mounted: false })).toBe(false);
    // a slow world: the screen exists, so the soft cap lifts it
    expect(liftDue({ ...base, elapsed: 4499, worldDone: false })).toBe(false);
    expect(liftDue({ ...base, elapsed: 4500, worldDone: false })).toBe(true);
    // nothing at all: the hard cap
    expect(liftDue({ ...base, elapsed: 11999, mounted: false, worldDone: false })).toBe(false);
    expect(liftDue({ ...base, elapsed: 12000, mounted: false, worldDone: false })).toBe(true);
  });

  it('the dewdrop level comes from the same signals', () => {
    expect(loadLevel(false, false, false)).toBe(0);
    expect(loadLevel(true, false, true)).toBe(1); // a hidden view counts as "done", but the screen isn't there yet
    expect(loadLevel(true, true, false)).toBe(2);
    expect(loadLevel(true, true, true)).toBe(3);
  });
});

describe('SplashScreen', () => {
  it('first run: the Sprout wakes, the app behind is inert, the dewdrop fills with real progress, then the hand-off unmounts everything', () => {
    fake();
    render(<SplashScreen />);
    const el = splash()!;
    expect(el).toHaveClass('tcs', 'tcs-full');
    expect(hero()).toHaveAttribute('data-stage', '1');
    expect(hero()).toHaveAttribute('data-mode', 'wake');
    expect(root).toHaveAttribute('inert');
    expect(useStage.getState().splashUp).toBe(true);
    expect(level()).toBe('tcs-lv1'); // the app's code is running

    screenArrives('onboarding');
    tick(300);
    expect(level()).toBe('tcs-lv2'); // the screen exists; the world hasn't drawn
    act(() => useStage.setState({ ready: true }));
    expect(level()).toBe('tcs-lv3');
    expect(document.querySelector('.tcs-drop')).toHaveClass('is-full');

    tick(900); // ~1.2 s: everything is ready, but the first run holds for its minimum
    expect(el).not.toHaveClass('tcs-leave');
    tick(300);
    expect(el).toHaveClass('tcs-leave');
    expect(el.style.pointerEvents).toBe('none');
    expect(root).not.toHaveAttribute('inert');
    expect(useStage.getState().splashUp).toBe(false);
    expect(sessionStorage.getItem('tc.splash.seen')).toBe('1');

    tick(EXIT_MS.full + 60);
    expect(splash()).toBeNull();
    expect(vi.getTimerCount()).toBe(0); // nothing runs after it lifts
  });

  it('returning: their own companion in its current form, a short version', () => {
    fake();
    returning(3);
    render(<SplashScreen />);
    expect(splash()).toHaveClass('tcs-quick');
    expect(hero()).toHaveAttribute('data-stage', '3');
    expect(hero()).toHaveAttribute('data-mode', 'awake');
    screenArrives('home');
    act(() => useStage.setState({ ready: true }));
    tick(400);
    expect(splash()).toHaveClass('tcs-leave');
    tick(EXIT_MS.quick + 60);
    expect(splash()).toBeNull();
  });

  it('a companion asleep in the world dozes on the splash too', () => {
    fake();
    returning(2);
    usePet.getState().setAsleep(true);
    render(<SplashScreen />);
    expect(hero()).toHaveAttribute('data-mode', 'asleep');
    expect(document.querySelector('.tcs-zz')).not.toBeNull();
  });

  it('reduced motion (the app setting): the calm version, its shorter minimum and a quick crossfade', () => {
    fake();
    useSettings.getState().set({ motion: 'reduced' });
    render(<SplashScreen />);
    expect(splash()).toHaveClass('tcs-calm');
    expect(hero()).toHaveAttribute('data-mode', 'awake');
    screenArrives('hidden');
    tick(600);
    expect(splash()).not.toHaveClass('tcs-leave');
    tick(200);
    expect(splash()).toHaveClass('tcs-leave');
    tick(EXIT_MS.calm + 60);
    expect(splash()).toBeNull();
  });

  it('a slow world lifts at the soft cap once the screen exists, and says it is growing the garden after 2.2 s', () => {
    fake();
    render(<SplashScreen />);
    screenArrives('home');
    const hint = () => document.querySelector('.tcs-hint');
    tick(WAITING_HINT_MS - 300);
    expect(hint()).toBeNull();
    tick(400);
    expect(hint()).toHaveTextContent('Growing your garden…');
    tick(SOFT_MAX_MS - WAITING_HINT_MS - 300);
    expect(splash()).not.toHaveClass('tcs-leave');
    tick(300);
    expect(splash()).toHaveClass('tcs-leave');
  });

  it('aims the hand-off at the world’s companion', () => {
    fake();
    returning(1);
    render(<SplashScreen />);
    screenArrives('home');
    act(() => useStage.setState({ ready: true, petScreen: { x: 0.5, y: 0.6, visible: true } }));
    tick(400);
    const el = splash()!;
    expect(el).toHaveClass('tcs-leave');
    expect(el.style.getPropertyValue('--dy')).toBe(`${Math.round(window.innerHeight * 0.6)}px`); // jsdom lays the hero out at 0,0
  });

  it('shows once per session', () => {
    sessionStorage.setItem('tc.splash.seen', '1');
    render(<SplashScreen />);
    expect(splash()).toBeNull();
    expect(root).not.toHaveAttribute('inert');
    expect(useStage.getState().splashUp).toBe(false);
  });

  it('takes over the boot sky: draws its backdrop from the boot variables and removes it', () => {
    const boot = document.createElement('div');
    boot.id = 'tc-boot';
    document.body.appendChild(boot);
    document.documentElement.dataset.daypart = 'dusk';
    render(<SplashScreen />);
    expect(document.getElementById('tc-boot')).toBeNull();
    expect(splash()).toHaveAttribute('data-sky', 'dusk');
    const backdrop = document.querySelector<HTMLElement>('.tcs-backdrop')!;
    expect(backdrop.getAttribute('style')).toContain('var(--tc-boot-bg');
    expect(backdrop.getAttribute('style')).toContain(SKIES.dusk.sky.slice(0, 40)); // the fallback when the boot didn't run
  });
});

/* ------------------------------------------------------------------------------------------------ boot sky */

const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
const bootScript = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!;

/** Run index.html's inline boot script at `hour` (device time; no saved zone unless a test saved one). */
function runBoot(hour: number) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 28, hour, 30));
  const r = document.documentElement;
  delete r.dataset.daypart;
  r.style.removeProperty('--tc-boot-bg');
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function(bootScript)();
  vi.useRealTimers();
  return { part: r.dataset.daypart, bg: r.style.getPropertyValue('--tc-boot-bg'), vig: r.style.getPropertyValue('--tc-boot-vig'), motion: r.dataset.motion };
}

describe('boot sky (index.html)', () => {
  beforeAll(() => {
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q })) as unknown as typeof window.matchMedia;
  });

  it('paints the splash’s sky for every hour: same part of the day, same gradient, the sun where the splash puts it', () => {
    localStorage.clear();
    // (b4 light: someone with a garden; a first run always opens on the day sky, below)
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true }, version: 2 }));
    for (let h = 0; h < 24; h += 1) {
      const sky = skyForHour(h + 0.5);
      const { part, bg, vig } = runBoot(h);
      expect(part, `hour ${h}`).toBe(sky);
      expect(bg.endsWith(SKIES[sky].sky), `hour ${h}`).toBe(true);
      expect(bg.startsWith(`radial-gradient(circle at ${ORB[sky][0]}% ${ORB[sky][1]}%`), `hour ${h}`).toBe(true);
      expect(vig).toContain('radial-gradient(ellipse');
    }
  });

  it('opens a first run (no garden yet) on the day sky at every hour: onboarding is a clear first morning (b4 light)', () => {
    localStorage.clear();
    for (const h of [0, 6, 12, 18, 23]) {
      const { part, bg } = runBoot(h);
      expect(part, `hour ${h}`).toBe('day');
      expect(bg.endsWith(SKIES.day.sky), `hour ${h}`).toBe(true);
    }
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: false }, version: 2 }));
    expect(runBoot(20).part).toBe('day');
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true }, version: 2 }));
    expect(runBoot(20).part).toBe('dusk');
    localStorage.clear();
  });

  it('applies the saved motion setting before first paint, and still paints a sky when storage is blocked', () => {
    localStorage.setItem('tc.settings.v1', JSON.stringify({ state: { motion: 'reduced' }, version: 2 }));
    expect(runBoot(12).motion).toBe('reduced');
    localStorage.setItem('tc.settings.v1', JSON.stringify({ state: { motion: 'full' }, version: 2 }));
    expect(runBoot(12).motion).toBe('full');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const blocked = runBoot(23);
    expect(blocked.part).toBe('night');
    expect(blocked.bg.endsWith(SKIES.night.sky)).toBe(true);
  });
});

/* ---------------------------------------------------------------------------------------------- contrast */

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const lum = ([r, g, b]: RGB) => {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
};
const ratio = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};
const over = (top: RGB, alpha: number, under: RGB): RGB => top.map((v, i) => v * alpha + under[i]! * (1 - alpha)) as RGB;

/** The sky gradient's colour at `pct` down the screen (its stops are sRGB hex). */
function skyAt(sky: SplashSky, pct: number): RGB {
  const stops = [...SKIES[sky].sky.matchAll(/(#[0-9a-f]{6}) (\d+)%/g)].map((m) => [hex(m[1]!), Number(m[2])] as const);
  for (let i = 1; i < stops.length; i += 1) {
    const [c1, p1] = stops[i - 1]!;
    const [c2, p2] = stops[i]!;
    if (pct <= p2) {
      const t = (pct - p1) / (p2 - p1);
      return c1.map((v, k) => v + (c2[k]! - v) * t) as RGB;
    }
  }
  return stops[stops.length - 1]![0];
}

/** Near clouds can drift behind the tagline (mid clouds are placed outside the text band): their colour per sky. */
const css = readFileSync(resolve(__dirname, '../../src/index.css'), 'utf8');
function nearCloud(sky: SplashSky): [RGB, number] {
  const m = new RegExp(`\\.tcs\\[data-sky='${sky}'\\] \\{[^}]*--cn: (#[0-9a-f]{8})`).exec(css)!;
  return [hex(m[1]!), parseInt(m[1]!.slice(7, 9), 16) / 255];
}

describe('text contrast at every time of day', () => {
  it.each(SKY_NAMES)('%s: the tagline and the hint keep ≥ 4.5:1 on the sky and the clouds behind them', (sky) => {
    const ink = hex(INK[sky].tagline);
    const [fog, alpha] = nearCloud(sky);
    let worst = Infinity;
    // the tagline sits ~60–70% down (phones and desktop) and the hint near the bottom: check the whole lower half
    for (let p = 50; p <= 100; p += 1) {
      const bg = skyAt(sky, p);
      worst = Math.min(worst, ratio(ink, bg), ratio(ink, over(fog, alpha, bg)));
    }
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SKY_NAMES)('%s: the wordmark’s letters stand out from their sticker rim (≥ 3:1, large text)', (sky) => {
    const rim = /--rm: (#[0-9a-f]{6})/.exec(new RegExp(`\\.tcs\\[data-sky='${sky}'\\] \\{[^}]*`).exec(css)![0])![1]!;
    for (const letter of [INK[sky].tiny, INK[sky].coach]) expect(ratio(hex(letter), hex(rim))).toBeGreaterThanOrEqual(3);
  });

  it('mid clouds are lit on the side of the sun or moon', () => {
    for (const sky of SKY_NAMES) {
      const [x] = ORB[sky];
      expect(Math.sign(CLOUD[sky].rim[0])).toBe(x > 50 ? 1 : -1);
    }
  });
});

describe('nothing bright drifts behind the light night text', () => {
  it('stars stay above the lockup and fireflies keep to the side margins', async () => {
    const { SkyLayers } = await import('@/app/splash/SplashArt');
    render(<SkyLayers sky="night" />);
    const stars = [...document.querySelectorAll<HTMLElement>('.tcs-star')];
    const flies = [...document.querySelectorAll<HTMLElement>('.tcs-fly')];
    expect(stars.length).toBeGreaterThan(20);
    expect(flies.length).toBeGreaterThan(5);
    for (const s of stars) expect(parseFloat(s.style.top)).toBeLessThanOrEqual(46);
    for (const f of flies) {
      const x = parseFloat(f.style.left);
      expect(x <= 18.1 || x >= 82).toBe(true);
    }
  });
});
