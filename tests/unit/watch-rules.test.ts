/**
 * Watch mode's rules (flavor pass, watch track): when it may start, a tap versus a press, the pill's timing, a long
 * absence, how rarely Mallow speaks; the screen extras (wake lock with a fake API, full screen); and the quiet it
 * keeps (toasts held until it ends, every line but its own unsaid).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AWAY_MS,
  canWatch,
  endsAfterAway,
  FIRST_LINE_S,
  isTap,
  LINE_GAP_CALM_S,
  LINE_GAP_S,
  nextLineIn,
  nightAt,
  PILL_MS,
  PRESS_SHOW_MS,
  TAP_MAX_MS,
  TAP_MAX_MOVE_PX,
  WATCH_ANNOUNCEMENT,
  WATCH_HINT_POINTER,
  WATCH_HINT_TOUCH,
} from '@/features/watch/watchRules';
import { fullscreenSupported, ScreenKeeper, setFullscreen, wakeLockApi, type WakeLockLike, type WakeSentinelLike } from '@/features/watch/screen';
import { quietWatch } from '@/features/watch/watchQuiet';
import { isWatching, setWatchDoing, setWatching, useWatch } from '@/features/watch/watchStore';
import { useToasts } from '@/design-system/feedback';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { mulberry32 } from '@/game/pet/wander';

describe('starting and leaving', () => {
  it('starts only on a settled Home with a hatched companion', () => {
    const ok = { view: 'home', cinematic: false, splashUp: false, hatched: true };
    expect(canWatch(ok)).toBe(true);
    expect(canWatch({ ...ok, view: 'garden' })).toBe(false);
    expect(canWatch({ ...ok, cinematic: true })).toBe(false);
    expect(canWatch({ ...ok, splashUp: true })).toBe(false);
    expect(canWatch({ ...ok, hatched: false })).toBe(false);
  });

  it('a short, still press is a tap (it leaves); a long or moving one only shows the pill', () => {
    const at = { x: 100, y: 200, t: 1000 };
    expect(isTap(at, { x: 104, y: 203, t: 1180 })).toBe(true);
    expect(isTap(at, { x: 100, y: 200, t: 1000 + TAP_MAX_MS })).toBe(true);
    expect(isTap(at, { x: 100, y: 200, t: 1001 + TAP_MAX_MS })).toBe(false);
    expect(isTap(at, { x: 100 + TAP_MAX_MOVE_PX + 1, y: 200, t: 1100 })).toBe(false);
    // a press shows the pill well before it stops counting as a tap, and the pill stays a few seconds
    expect(PRESS_SHOW_MS).toBeLessThan(TAP_MAX_MS);
    expect(PILL_MS).toBeGreaterThanOrEqual(3000);
    expect(PILL_MS).toBeLessThanOrEqual(6000);
  });

  it('a long absence (10 minutes or more) ends Watch mode when the page comes back; a short one doesn’t', () => {
    expect(endsAfterAway(AWAY_MS - 1)).toBe(false);
    expect(endsAfterAway(AWAY_MS)).toBe(true);
    expect(endsAfterAway(3 * 86_400_000)).toBe(true);
    expect(endsAfterAway(Number.NaN)).toBe(false);
  });

  it('the store: not saved, a plain switch; what it’s doing only changes when it changes', () => {
    setWatching(false);
    expect(isWatching()).toBe(false);
    let n = 0;
    const off = useWatch.subscribe(() => (n += 1));
    setWatching(true);
    setWatching(true);
    expect(isWatching()).toBe(true);
    setWatchDoing('pond');
    setWatchDoing('pond');
    setWatchDoing(null);
    setWatching(false);
    off();
    expect(n).toBe(4);
  });

  it('says exactly what will happen, in plain words', () => {
    expect(WATCH_ANNOUNCEMENT).toBe('Watch mode. Tap anywhere or press Escape to come back.');
    expect(WATCH_HINT_TOUCH).toBe('Tap anywhere to come back.');
    expect(WATCH_HINT_POINTER).toBe('Click anywhere or press Esc to come back.');
  });
});

describe('lines while watched', () => {
  it('are rare: the first after 45–80 s, then one every 3–5 minutes (5–7 with low stimulation)', () => {
    const rng = mulberry32(8);
    for (let i = 0; i < 500; i += 1) {
      const first = nextLineIn(rng, { first: true, lowStim: false });
      expect(first).toBeGreaterThanOrEqual(FIRST_LINE_S[0] * 1000);
      expect(first).toBeLessThanOrEqual(FIRST_LINE_S[1] * 1000);
      const gap = nextLineIn(rng, { first: false, lowStim: false });
      expect(gap).toBeGreaterThanOrEqual(LINE_GAP_S[0] * 1000);
      expect(gap).toBeLessThanOrEqual(LINE_GAP_S[1] * 1000);
      const calm = nextLineIn(rng, { first: false, lowStim: true });
      expect(calm).toBeGreaterThanOrEqual(LINE_GAP_CALM_S[0] * 1000);
      expect(calm).toBeLessThanOrEqual(LINE_GAP_CALM_S[1] * 1000);
    }
    expect(LINE_GAP_S[0]).toBeGreaterThanOrEqual(120);
  });

  it('knows night from day by the island’s hour', () => {
    expect(nightAt(12)).toBe(false);
    expect(nightAt(18.5)).toBe(false);
    expect(nightAt(21)).toBe(true);
    expect(nightAt(3)).toBe(true);
    expect(nightAt(7)).toBe(false);
  });
});

/** A fake Screen Wake Lock: counts requests, can refuse, and can release a lock the way the browser does. */
function fakeWakeLock({ refuse = false } = {}) {
  const live: (WakeSentinelLike & { fire: () => void })[] = [];
  let requests = 0;
  const api: WakeLockLike = {
    request: vi.fn(async () => {
      requests += 1;
      if (refuse) throw new Error('NotAllowedError');
      const handlers: (() => void)[] = [];
      const s = {
        released: false,
        release: async () => {
          if (s.released) return;
          s.released = true;
          handlers.forEach((h) => h());
        },
        addEventListener: (_t: 'release', fn: () => void) => handlers.push(fn),
        fire: () => {
          s.released = true;
          handlers.forEach((h) => h());
        },
      };
      live.push(s);
      return s;
    }),
  };
  return { api, live, requests: () => requests };
}

describe('keep the screen on (a fake wake lock)', () => {
  it('is off by default; on asks for the lock, off lets it go', async () => {
    const f = fakeWakeLock();
    const k = new ScreenKeeper(f.api, () => true);
    expect(k.supported).toBe(true);
    expect(k.wanted).toBe(false);
    expect(k.held).toBe(false);
    expect(await k.set(true)).toBe(true);
    expect(k.wanted).toBe(true);
    expect(k.held).toBe(true);
    expect(await k.set(false)).toBe(false);
    expect(k.held).toBe(false);
    expect(f.live[0]!.released).toBe(true);
  });

  it('asks again when the page comes back (the browser let go when it hid), only if wanted', async () => {
    let visible = true;
    const f = fakeWakeLock();
    const k = new ScreenKeeper(f.api, () => visible);
    await k.set(true);
    visible = false;
    f.live[0]!.fire(); // the page hid: the system released it
    expect(k.held).toBe(false);
    expect(k.wanted).toBe(true); // the switch still shows the choice
    expect(await k.resume()).toBe(false); // (still hidden: nothing asked)
    visible = true;
    expect(await k.resume()).toBe(true);
    expect(f.requests()).toBe(2);
    await k.set(false);
    visible = false;
    visible = true;
    expect(await k.resume()).toBe(false);
    expect(f.requests()).toBe(2);
  });

  it('a refusal turns the switch quietly back off', async () => {
    const f = fakeWakeLock({ refuse: true });
    const k = new ScreenKeeper(f.api, () => true);
    const seen: boolean[] = [];
    k.onChange = (w) => seen.push(w);
    expect(await k.set(true)).toBe(false);
    expect(k.wanted).toBe(false);
    expect(seen).toEqual([true, false]);
  });

  it('leaving lets go and forgets the choice', async () => {
    const f = fakeWakeLock();
    const k = new ScreenKeeper(f.api, () => true);
    await k.set(true);
    await k.release();
    expect(k.wanted).toBe(false);
    expect(k.held).toBe(false);
    expect(f.live[0]!.released).toBe(true);
  });

  it('turned off while the request is on its way: the late lock is let go at once', async () => {
    const f = fakeWakeLock();
    const k = new ScreenKeeper(f.api, () => true);
    const pending = k.set(true);
    await k.set(false);
    expect(await pending).toBe(false);
    expect(k.held).toBe(false);
    expect(f.live[0]!.released).toBe(true);
  });

  it('where there is no wake lock: unsupported, and every call is a quiet no-op', async () => {
    expect(wakeLockApi({})).toBeNull();
    expect(wakeLockApi(undefined)).toBeNull();
    expect(wakeLockApi({ wakeLock: { request: () => Promise.reject(new Error('x')) } })).not.toBeNull();
    const k = new ScreenKeeper(null, () => true);
    expect(k.supported).toBe(false);
    expect(await k.set(true)).toBe(false);
    expect(k.wanted).toBe(false);
    await expect(k.release()).resolves.toBeUndefined();
  });
});

describe('full screen', () => {
  it('is offered only where the Fullscreen API is allowed, and never throws', async () => {
    expect(fullscreenSupported(null)).toBe(false);
    expect(fullscreenSupported({ fullscreenEnabled: false, documentElement: { requestFullscreen: async () => undefined } })).toBe(false);
    const d = {
      fullscreenEnabled: true,
      fullscreenElement: null as Element | null,
      documentElement: { requestFullscreen: async () => void (d.fullscreenElement = {} as Element) },
      exitFullscreen: async () => void (d.fullscreenElement = null),
    };
    expect(fullscreenSupported(d)).toBe(true);
    expect(await setFullscreen(true, d)).toBe(true);
    expect(await setFullscreen(false, d)).toBe(false);
    const refusing = { fullscreenEnabled: true, fullscreenElement: null, documentElement: { requestFullscreen: async () => Promise.reject(new Error('no')) } };
    expect(await setFullscreen(true, refusing)).toBe(false);
  });
});

describe('the quiet while watched', () => {
  afterEach(() => {
    useToasts.getState().clear();
    usePetLineStore.setState({ text: null });
  });

  it('holds every toast (showing or new) until it ends, then shows them; only an Undo offer is let go', () => {
    useToasts.getState().push({ title: '+5 XP', actionLabel: 'Undo', onAction: () => undefined });
    useToasts.getState().push({ title: 'A frog came by', actionLabel: 'Say hi', onAction: () => undefined });
    const q = quietWatch(usePetLineStore);
    expect(useToasts.getState().toasts).toHaveLength(0);
    useToasts.getState().push({ title: 'Level 4!', body: '+10 Dewdrops for growing together' });
    expect(useToasts.getState().toasts).toHaveLength(0);
    q.release();
    // (the store keeps the newest two; Home shows the newest)
    expect(useToasts.getState().toasts.map((t) => t.title)).toEqual(['A frog came by', 'Level 4!']);
    expect(useToasts.getState().toasts[0]!.actionLabel).toBe('Say hi');
    // once released, toasts are toasts again
    useToasts.getState().push({ title: 'Later' });
    expect(useToasts.getState().toasts.map((t) => t.title)).toEqual(['Level 4!', 'Later']);
  });

  it('lets idle chatter showing as it starts go, but a reply finishes as usual', () => {
    usePetLineStore.getState().say('Idle chatter before.', undefined, true);
    quietWatch(usePetLineStore).release();
    expect(usePetLineStore.getState().text).toBeNull();
    usePetLineStore.getState().say('A reply to a tap.');
    const q = quietWatch(usePetLineStore);
    expect(usePetLineStore.getState().text).toBe('A reply to a tap.');
    q.release();
  });

  it('leaves every line unsaid but its own, and lines are as usual again after', () => {
    const q = quietWatch(usePetLineStore);
    usePetLineStore.getState().say('Oh, a frog!');
    expect(usePetLineStore.getState().text).toBeNull();
    usePetLineStore.getState().say('Idle chatter.', undefined, true);
    expect(usePetLineStore.getState().text).toBeNull();
    q.say('That cloud is a spoon.', 5000);
    expect(usePetLineStore.getState().text).toBe('That cloud is a spoon.');
    // its own lines are ambient: idle-chatter rules, never read out
    expect(usePetLineStore.getState().ambient).toBe(true);
    q.release();
    q.say('After the end.', 5000);
    expect(usePetLineStore.getState().text).toBe('That cloud is a spoon.');
    usePetLineStore.getState().say('Back to normal.');
    expect(usePetLineStore.getState().text).toBe('Back to normal.');
  });
});
