/**
 * Pure decisions behind "Keep Mallow safe" (kept here so they're easy to test).
 */
import type { InstallPath } from './platform';

const DAY_MS = 86_400_000;

/** Whole calendar days between two moments, in local time. */
export function calendarDaysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((b - a) / DAY_MS);
}

/** "Last backup: never" · "today" · "yesterday" · "N days ago". */
export function lastBackupLabel(lastBackupAt: string | null, now: Date = new Date()): string {
  const t = lastBackupAt ? Date.parse(lastBackupAt) : Number.NaN;
  if (Number.isNaN(t)) return 'Last backup: never';
  const days = Math.max(0, calendarDaysBetween(new Date(t), now));
  if (days === 0) return 'Last backup: today';
  if (days === 1) return 'Last backup: yesterday';
  return `Last backup: ${days} days ago`;
}

/** Quiet time needed before the install moment, after the overlay is gone. */
export const INSTALL_CALM_MS = 4000;
/** Never sooner than this after the Sunbeam/evolution itself (the postcard arrives a beat later). */
export const INSTALL_GRACE_MS = 3000;

export interface InstallMomentInput {
  eligibleAt: string | null;
  shownAt: string | null;
  path: InstallPath;
  childMode: boolean;
}

/** The once-only install moment is owed and this browser can act on it. */
export function installMomentOwed(s: InstallMomentInput): boolean {
  return !!s.eligibleAt && !s.shownAt && s.path !== 'none' && !s.childMode;
}

export interface CalmInput {
  pathname: string;
  visible: boolean;
  cinematic: boolean;
  evolutionQueued: boolean;
  modalOpen: boolean;
  toasts: number;
}

/** Home, on screen, nothing celebrating, no dialog or toast: a moment that's ours to use. */
export function isCalmHome(s: CalmInput): boolean {
  return s.pathname === '/' && s.visible && !s.cinematic && !s.evolutionQueued && !s.modalOpen && s.toasts === 0;
}

export interface WelcomeOfferInput {
  standalone: boolean;
  pathname: string;
  onboarded: boolean;
  hasProgress: boolean;
  dismissedAt: string | null;
  childMode: boolean;
}

/** A fresh Home Screen app with no garden yet: offer to bring one over. */
export function welcomeOfferDue(s: WelcomeOfferInput): boolean {
  return (
    s.standalone && s.pathname.startsWith('/welcome') && !s.onboarded && !s.hasProgress && !s.dismissedAt && !s.childMode
  );
}
