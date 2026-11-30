/**
 * The last safety net: if a screen ever throws while rendering, show a calm card instead of a blank page.
 * The garden lives in this device's storage, so a reload is safe; nothing here mentions errors to a child
 * (in Little Sprouts the same card just offers "Start again").
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { UiArt } from '@/design-system/stickers/ui';

interface State {
  failed: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (import.meta.env.DEV) console.error('[tiny-coach] a screen failed to render', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const child = typeof window !== 'undefined' && window.location.pathname.startsWith('/little-sprouts');
    return (
      <div role="alert" className="grid min-h-dvh place-items-center bg-[var(--tc-surface,#fff8ec)] p-6 text-center">
        <div className="card-soft max-w-sm p-6">
          <UiArt name="sprout" size={56} className="mx-auto block" />
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink">{child ? 'Let’s start again' : 'Something got tangled'}</h1>
          {!child && <p className="mt-2 text-ink-soft">Your garden is safe on this device. A fresh start of the page usually fixes it.</p>}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-candy mt-5 inline-flex min-h-12 items-center justify-center bg-[linear-gradient(180deg,#6fc06a_0%,#3f9a55_100%)] px-6 font-display text-lg font-semibold text-white [--btn-lip:#2b6e3d]"
          >
            {child ? 'Start again' : 'Reload'}
          </button>
        </div>
      </div>
    );
  }
}
