/**
 * Safety nets for render failures.
 *
 * - `ErrorBoundary`: the screens. If one throws, a calm recovery card replaces it instead of a blank page. Reloading
 *   alone can loop when saved data is what trips the screen, so the card also offers to save a backup of the raw
 *   saved data (every `tc.*` key, as a file), to open Settings, and to start over (behind a confirm). Nothing here
 *   mentions errors to a child: in Little Sprouts the card just offers "Start again". It resets when the route
 *   changes (`resetKey`), so Back leaves a broken screen behind.
 * - `QuietBoundary`: the layers around the screens (the 3D world, celebrations, toasts, the splash…). One failing
 *   layer renders its fallback (nothing, or the static sky) and the rest of the app keeps working.
 */
import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { UiArt } from '@/design-system/stickers/ui';
import { buttonClassName } from '@/design-system/Button';
import { saveBackupFile } from '@/features/safety/platform';
import { deleteAllLocalData, sealAppStorage } from '@/features/settings/dataTools';

interface State {
  failed: boolean;
  resetKey: unknown;
}

interface BoundaryProps {
  children: ReactNode;
  /** When this changes, a failed boundary tries its children again (e.g. the route). */
  resetKey?: unknown;
}

export class ErrorBoundary extends Component<BoundaryProps, State> {
  override state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: State): Partial<State> | null {
    return props.resetKey !== state.resetKey ? { failed: false, resetKey: props.resetKey } : null;
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (import.meta.env.DEV) console.error('[tiny-coach] a screen failed to render', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const child = typeof window !== 'undefined' && window.location.pathname.startsWith('/little-sprouts');
    return <RecoveryCard child={child} />;
  }
}

type Saved = 'idle' | 'saved' | 'failed';

export interface RecoveryActions {
  reload: () => void;
  openSettings: () => void;
  /** Resolves to null when the person cancelled the save. */
  saveBackup: () => Promise<unknown>;
  startOver: () => void;
}

const RECOVERY: RecoveryActions = {
  reload: () => window.location.reload(),
  // A full page load: whatever is stuck in memory is left behind.
  openSettings: () => window.location.assign('/settings'),
  // Every tc.* key as it is on disk (a value that isn't valid JSON is kept as its raw text).
  saveBackup: () => saveBackupFile(),
  startOver: () => {
    deleteAllLocalData();
    sealAppStorage(); // nothing still in memory may write the old data back before the reload
    window.location.assign('/welcome');
  },
};

/** The card a failed screen leaves behind. Plain buttons (no sounds, no stores): the app around it may be unwell. */
export function RecoveryCard({ child, actions = RECOVERY }: { child: boolean; actions?: RecoveryActions }) {
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState<Saved>('idle');

  const reload = actions.reload;
  const saveBackup = async () => {
    try {
      if ((await actions.saveBackup()) !== null) setSaved('saved');
    } catch {
      setSaved('failed');
    }
  };
  const startOver = actions.startOver;

  return (
    // A <main>, so the splash knows the screen is there and lifts (SplashScreen.screenMounted).
    <main className="grid min-h-dvh place-items-center overflow-y-auto bg-[var(--tc-surface,#fff8ec)] p-6 text-center" aria-label="Something got tangled">
      <div role="alert" className="card-soft w-full max-w-sm p-6">
        <UiArt name="sprout" size={56} className="mx-auto block" />
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink">{child ? 'Let’s start again' : 'Something got tangled'}</h1>
        {child ? (
          <button type="button" onClick={reload} className={`mt-5 ${buttonClassName('primary', 'lg', true)}`}>
            Start again
          </button>
        ) : confirming ? (
          <div className="mt-3">
            <h2 className="font-display text-lg font-semibold text-ink">Start over?</h2>
            <p className="mt-1 text-ink-soft">
              This erases everything Tiny Coach keeps on this device: habits, progress, your companion, moods, chats and Little Sprouts. Save a
              backup first if you might want it back.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" onClick={() => setConfirming(false)} className={buttonClassName('primary', 'md', true)} autoFocus>
                Keep my data
              </button>
              <button type="button" onClick={startOver} className={buttonClassName('danger', 'md', true)}>
                Erase and start over
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-2 text-ink-soft">Your garden is still saved on this device. Try again, or save a copy of it first.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={reload} className={buttonClassName('primary', 'lg', true)}>
                Try again
              </button>
              <button type="button" onClick={() => void saveBackup()} className={buttonClassName('secondary', 'md', true)}>
                Save a backup of my data
              </button>
              <button type="button" onClick={actions.openSettings} className={buttonClassName('secondary', 'md', true)}>
                Open Settings
              </button>
              <button type="button" onClick={() => setConfirming(true)} className={buttonClassName('ghost', 'md', true)}>
                Start over…
              </button>
            </div>
            <p role="status" className="mt-2 min-h-5 text-sm font-semibold text-ink-soft">
              {saved === 'saved' ? 'Backup saved. Keep the file somewhere safe.' : saved === 'failed' ? 'That didn’t save. Try once more?' : ''}
            </p>
          </>
        )}
      </div>
    </main>
  );
}

interface QuietProps {
  children: ReactNode;
  /** For the dev console. */
  name: string;
  /** What to show instead (default: nothing). */
  fallback?: ReactNode;
  /** When this changes, a failed layer tries again (e.g. the route). */
  resetKey?: unknown;
  /** Clean up after the failed layer (e.g. end a cinematic it was running). */
  onError?: (error: unknown) => void;
}

export class QuietBoundary extends Component<QuietProps, State> {
  override state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: QuietProps, state: State): Partial<State> | null {
    return props.resetKey !== state.resetKey ? { failed: false, resetKey: props.resetKey } : null;
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (import.meta.env.DEV) console.error(`[tiny-coach] the ${this.props.name} layer failed`, error, info.componentStack);
    try {
      this.props.onError?.(error);
    } catch {
      /* cleanup is best effort */
    }
  }

  override render(): ReactNode {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
