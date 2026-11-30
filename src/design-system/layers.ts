/**
 * One layer at a time (audit 2026-11-29). Every dialog, sheet or story card registers while it's open:
 * - Escape closes only the newest layer (one press never closes two);
 * - while a full-screen layer is open, the app behind it (#root) is inert, so Tab and taps can't reach it;
 * - moments that arrive on their own (a postcard, a trip story, the week card, an evolution) ask
 *   `modalLayerOpen()` and wait their turn instead of stacking.
 */
import { useEffect, useRef } from 'react';

interface Layer {
  id: number;
  modal: boolean;
  escape: { current: (() => void) | undefined };
}

const stack: Layer[] = [];
let nextId = 1;

function syncInert() {
  if (typeof document === 'undefined') return;
  const root = document.getElementById('root');
  if (!root) return;
  if (stack.some((l) => l.modal)) root.setAttribute('inert', '');
  else root.removeAttribute('inert');
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const fn = stack[i]!.escape.current;
    if (!fn) continue;
    e.stopPropagation();
    fn();
    return;
  }
}

function push(layer: Layer) {
  if (stack.length === 0 && typeof window !== 'undefined') window.addEventListener('keydown', onKeyDown);
  stack.push(layer);
  syncInert();
}

function remove(id: number) {
  const i = stack.findIndex((l) => l.id === id);
  if (i >= 0) stack.splice(i, 1);
  if (stack.length === 0 && typeof window !== 'undefined') window.removeEventListener('keydown', onKeyDown);
  syncInert();
}

/**
 * True while any full-screen layer (dialog, sheet, story, postcard) is open. Also counts modal elements that don't
 * register here (the tour, the parent gate…), but not ones animating out (they sit inside an inert frame).
 */
export function modalLayerOpen(): boolean {
  if (stack.some((l) => l.modal)) return true;
  if (typeof document === 'undefined') return false;
  for (const el of document.querySelectorAll('[aria-modal="true"]')) if (!el.closest('[inert]')) return true;
  return false;
}

/**
 * Register a layer while `open`. `modal` layers must render outside #root (a portal), because the app behind
 * them becomes inert. Declare this before any focus-restoring effect so #root is live again when focus returns.
 */
export function useLayer(open: boolean, { onEscape, modal = true }: { onEscape?: () => void; modal?: boolean } = {}): void {
  const escape = useRef(onEscape);
  escape.current = onEscape;
  useEffect(() => {
    if (!open) return;
    const id = nextId;
    nextId += 1;
    push({ id, modal, escape });
    return () => remove(id);
  }, [open, modal]);
}

/** Tests only. */
export function __resetLayers(): void {
  stack.length = 0;
  if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeyDown);
  syncInert();
}
