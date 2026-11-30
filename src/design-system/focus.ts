/**
 * Focus that shows its ring only to keyboard people (art audit 2026-11-30).
 *
 * A dialog that opens by itself (a trip story, the week card or a fresh start on launch) still moves focus inside,
 * so screen readers land in it and Tab starts there. But Chromium draws the full focus ring for script focus that
 * comes before any tap, and a heavy ring on a button nobody reached with the keyboard reads as "already chosen".
 * Unless the last input was a key press, `focusQuietly` focuses without the ring: `focus({ focusVisible: false })`
 * where the browser supports it, and a `data-quiet-focus` marker that index.css uses to hide the ring elsewhere.
 * The first key press (or the element losing focus) drops the marker, so keyboard people get the ring back at once.
 */
type Input = 'keyboard' | 'pointer' | 'none';

let lastInput: Input = 'none';
let installed = false;

const MARK = 'data-quiet-focus';

function clearMarks() {
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.removeAttribute(MARK);
}

function install() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener(
    'keydown',
    (e) => {
      // Modifier presses alone (e.g. a screenshot shortcut) aren't keyboard navigation.
      if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Shift') return;
      lastInput = 'keyboard';
      clearMarks();
    },
    true,
  );
  window.addEventListener('pointerdown', () => (lastInput = 'pointer'), true);
  document.addEventListener('focusout', (e) => (e.target as Element | null)?.removeAttribute?.(MARK), true);
}

install();

/** How the person last reached for the app: a key press, a tap/click, or nothing yet. */
export function lastInputModality(): Input {
  return lastInput;
}

/** Focus `el` with a ring only when the person is using the keyboard (see the file comment). */
export function focusQuietly(el: HTMLElement | null | undefined, opts: FocusOptions = {}): void {
  if (!el) return;
  if (lastInput === 'keyboard') {
    el.focus(opts);
    return;
  }
  el.setAttribute(MARK, '');
  el.focus({ ...opts, focusVisible: false } as FocusOptions & { focusVisible?: boolean });
}
