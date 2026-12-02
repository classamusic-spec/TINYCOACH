/**
 * Little Sprouts was retired (D-0xx). Its old addresses (/little-sprouts… from a bookmark or an installed shortcut,
 * and the parent area /parent…) go to Home. The first time ever, a short note says so, in plain words:
 * - in the Today sheet's slot for one-time notes (#tc-today-notice) when Home shows it; it stays until "Close" or
 *   until Home is left;
 * - otherwise as a toast (for example on the welcome screen of a device that never set up the adult app); on a phone
 *   it shows high, under the top buttons, so it never covers the welcome card's words.
 * It waits for the splash, a cinematic, an open dialog and the first-run tour, and is remembered in the profile
 * (`sproutsRetiredNoteSeen`), so it never shows twice. Nothing else of Little Sprouts runs here: its saved data is
 * only ever removed from Settings → Your data, or by Delete all data.
 */
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, useLocation } from 'react-router';
import { Info } from 'lucide-react';
import { create } from 'zustand';
import { Button, modalLayerOpen, toast, useToastSlot, type ToastSlot } from '@/design-system';
import { useStage } from '@/game/scene/stageStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';

/** The note, word for word. */
export const SPROUTS_RETIRED_NOTE = 'Little Sprouts has been retired. Everything else works as before.';

const OLD_ADDRESS = /^\/(little-sprouts|parent)(\/|$)/;

/** /little-sprouts and the parent area /parent, with anything after them. */
export function isRetiredSproutsPath(pathname: string): boolean {
  return OLD_ADDRESS.test(pathname);
}

/** How long the note looks for the Today sheet, once the app is calm, before it shows as a toast instead. */
export const NOTE_SLOT_WAIT_MS = 1500;
/** The toast stays a while (two short sentences, read at any pace); a tap closes it sooner. */
export const NOTE_TOAST_MS = 7000;
const TICK_MS = 150;
/** Narrower than this, the welcome card fills the bottom of the screen, where toasts usually sit. */
const SIDE_CARD_MIN_W = 1024;

type Phase = 'none' | 'owed' | 'card';
const useNote = create<{ phase: Phase }>(() => ({ phase: 'none' }));

/** Tests: forget a note owed in this page. */
export function __resetSproutsNote(): void {
  useNote.setState({ phase: 'none' });
}

/** An old address: owe the note (unless it was ever shown) and go Home. */
function OldAddress() {
  useEffect(() => {
    if (!useProfile.getState().sproutsRetiredNoteSeen && useNote.getState().phase === 'none') useNote.setState({ phase: 'owed' });
  }, []);
  return <Navigate to="/" replace />;
}

/**
 * Wraps the routed screens (App.tsx): an old Little Sprouts address renders the redirect instead of a screen, and the
 * note, while one is owed, comes with whatever screen is showing.
 */
export function RetiredSprouts({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  if (isRetiredSproutsPath(pathname)) return <OldAddress />;
  return (
    <>
      {children}
      <RetiredNote pathname={pathname} />
    </>
  );
}

function RetiredNote({ pathname }: { pathname: string }) {
  const phase = useNote((s) => s.phase);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // Switching the Today view (Standard ↔ Simplified) replaces the slot; this re-render finds the new one.
  const experience = useSettings((s) => s.experience);
  void experience;

  // Owed: wait for a calm moment, then look for the Today sheet a little while; Home has one, other screens don't.
  useEffect(() => {
    if (phase !== 'owed') return;
    let looked = 0;
    const id = window.setInterval(() => {
      const stage = useStage.getState();
      const profile = useProfile.getState();
      const tour = profile.onboarded && !profile.tutorialDone;
      if (document.visibilityState !== 'visible' || stage.splashUp || stage.cinematic || tour || modalLayerOpen()) return;
      const el = document.getElementById('tc-today-notice');
      looked += TICK_MS;
      if (!el && looked < NOTE_SLOT_WAIT_MS) return;
      window.clearInterval(id);
      profile.set({ sproutsRetiredNoteSeen: true });
      if (el) {
        setSlot(el);
        useNote.setState({ phase: 'card' });
        return;
      }
      noteToast();
      useNote.setState({ phase: 'none' });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [phase]);

  // The card belongs to Home: leaving Home ends it (it was seen).
  useEffect(() => {
    if (phase === 'card' && pathname !== '/') useNote.setState({ phase: 'none' });
  }, [phase, pathname]);

  // (looked up after each commit, like the mailbox notice: the slot is another component's child)
  useLayoutEffect(() => {
    if (phase !== 'card') return;
    const el = document.getElementById('tc-today-notice');
    if (el !== slot) setSlot(el);
  });

  if (phase !== 'card' || !slot) return null;
  return createPortal(<NoteCard onClose={() => useNote.setState({ phase: 'none' })} />, slot);
}

/**
 * The note as a toast. While no screen has placed its toasts (Home and Garden do), a phone gets it high on the screen,
 * under the top buttons (Skip, Back), for as long as it shows; wide screens keep the usual place.
 */
function noteToast(): void {
  const slots = useToastSlot.getState();
  let high: ToastSlot | null = null;
  if (!slots.slot && window.innerWidth < SIDE_CARD_MIN_W) {
    high = { edge: 'top', offset: Math.round(safeTop() + 72), left: 16, right: 16 };
    slots.setSlot(high);
  }
  toast({ title: 'Little Sprouts has been retired', body: 'Everything else works as before.', durationMs: NOTE_TOAST_MS });
  if (!high) return;
  const placed = high;
  window.setTimeout(() => {
    if (useToastSlot.getState().slot === placed) useToastSlot.getState().setSlot(null);
  }, NOTE_TOAST_MS + 600);
}

/** The top safe-area inset in px (the notch), as the app's `--safe-top` resolves it. */
function safeTop(): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:var(--safe-top, 0px)';
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).paddingTop);
  probe.remove();
  return Number.isFinite(px) ? px : 0;
}

function NoteCard({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="card-soft pointer-events-auto flex items-center gap-2.5 p-2.5 pl-3 not-first:mt-2 not-last:mb-2"
      role="status"
      data-testid="sprouts-retired-note"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-surface-2 text-forest dark:text-lime hc:text-ink" aria-hidden>
        <Info size={21} />
      </span>
      <p className="min-w-0 flex-1 text-[0.84rem] leading-snug font-semibold text-ink">{SPROUTS_RETIRED_NOTE}</p>
      <Button size="sm" variant="soft" onClick={onClose} aria-label="Close this note">
        Close
      </Button>
    </div>
  );
}
