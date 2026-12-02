/**
 * Watch mode's two screen extras (flavor pass, watch track), both optional and quiet:
 *
 * - **Keep the screen on** (Screen Wake Lock API). Off by default, never saved. The switch shows the person's choice;
 *   the browser lets go of the lock whenever the page hides, so it's asked for again when the page comes back. A
 *   refusal (battery saver, a browser that won't) quietly turns the switch back off. Where the API doesn't exist the
 *   switch isn't shown, and nothing is said about it.
 * - **Full screen** (Fullscreen API) on wide screens, from the same pill; left again when Watch mode ends.
 *
 * Feature-detected and never throwing; the API is passed in, so unit tests use a fake one.
 */

export interface WakeSentinelLike {
  readonly released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', fn: () => void): void;
}

export interface WakeLockLike {
  request(type: 'screen'): Promise<WakeSentinelLike>;
}

/** The browser's wake lock, or null where there is none. */
export function wakeLockApi(nav: unknown = typeof navigator !== 'undefined' ? navigator : undefined): WakeLockLike | null {
  const wl = (nav as { wakeLock?: WakeLockLike } | undefined)?.wakeLock;
  return wl && typeof wl.request === 'function' ? wl : null;
}

export class ScreenKeeper {
  private sentinel: WakeSentinelLike | null = null;
  private want = false;
  /** Bumped by every request and drop, so a late answer to an old request is let go at once. */
  private seq = 0;
  /** The person's choice changed (on, off, or refused). */
  onChange: ((wanted: boolean) => void) | null = null;

  constructor(
    private readonly api: WakeLockLike | null,
    private readonly visible: () => boolean = () => typeof document === 'undefined' || document.visibilityState === 'visible',
  ) {}

  get supported(): boolean {
    return !!this.api;
  }

  /** The person asked to keep the screen on (what the switch shows). */
  get wanted(): boolean {
    return this.want;
  }

  /** The screen is being kept on right now. */
  get held(): boolean {
    return !!this.sentinel && !this.sentinel.released;
  }

  /** The switch: turn it on or off. Resolves to whether the lock is held now. */
  async set(on: boolean): Promise<boolean> {
    const want = on && !!this.api;
    if (want !== this.want) {
      this.want = want;
      this.onChange?.(want);
    }
    if (!want) {
      await this.drop();
      return false;
    }
    return this.acquire();
  }

  /** The page is back in view: the browser let go of the lock when it hid, so ask again if it's wanted. */
  async resume(): Promise<boolean> {
    if (this.want && !this.held) return this.acquire();
    return this.held;
  }

  /** Watch mode is ending: let go, and forget the choice (it starts off again next time). */
  async release(): Promise<void> {
    if (this.want) {
      this.want = false;
      this.onChange?.(false);
    }
    await this.drop();
  }

  private async acquire(): Promise<boolean> {
    if (!this.api || !this.visible() || this.held) return this.held;
    this.seq += 1;
    const n = this.seq;
    try {
      const s = await this.api.request('screen');
      if (n !== this.seq || !this.want) {
        // turned off (or asked again) while the request was on its way
        await s.release().catch(() => undefined);
        return false;
      }
      this.sentinel = s;
      s.addEventListener('release', () => {
        if (this.sentinel === s) this.sentinel = null;
      });
      return true;
    } catch {
      // refused: say nothing; the switch goes back off
      if (n === this.seq && this.want) {
        this.want = false;
        this.onChange?.(false);
      }
      return false;
    }
  }

  private async drop(): Promise<void> {
    this.seq += 1;
    const s = this.sentinel;
    this.sentinel = null;
    if (s && !s.released) await s.release().catch(() => undefined);
  }
}

interface FullscreenDoc {
  fullscreenEnabled?: boolean;
  fullscreenElement?: Element | null;
  exitFullscreen?: () => Promise<void>;
  documentElement: { requestFullscreen?: (o?: FullscreenOptions) => Promise<void> };
}

const doc = (): FullscreenDoc | null => (typeof document === 'undefined' ? null : (document as unknown as FullscreenDoc));

/** The Fullscreen API is there and allowed on this page. */
export function fullscreenSupported(d: FullscreenDoc | null = doc()): boolean {
  return !!d && d.fullscreenEnabled === true && typeof d.documentElement.requestFullscreen === 'function';
}

export function isFullscreen(d: FullscreenDoc | null = doc()): boolean {
  return !!d?.fullscreenElement;
}

/** Fill the screen (a tap or a click must have started it), or leave full screen. Never throws. */
export async function setFullscreen(on: boolean, d: FullscreenDoc | null = doc()): Promise<boolean> {
  if (!d || !fullscreenSupported(d)) return false;
  try {
    if (on && !d.fullscreenElement) await d.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    else if (!on && d.fullscreenElement) await d.exitFullscreen?.();
  } catch {
    /* refused: nothing changes */
  }
  return isFullscreen(d);
}
