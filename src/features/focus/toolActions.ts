/**
 * Today's helpers (focus batch): the actions and Calm-mode readers the helpers' chunks share (none of this loads
 * with the app; todayTools.ts keeps only what the Today views need before then).
 */
import { useSettings } from '@/stores/settingsStore';
import { openTool, todayTools, useTodayTools } from './todayTools';

export function closeTool(): void {
  useTodayTools.setState({ open: null });
}

let rounds = 0;

/** Show the pick card (a new round each time, so "Pick one for me" always starts fresh). */
export function startPick(): void {
  rounds += 1;
  useTodayTools.setState({ pick: rounds, picked: null });
  void todayTools.load();
}

export function endPick(): void {
  useTodayTools.setState({ pick: null, picked: null });
}

/** A row's "2 / 5 / 10 min": start the timer (one at a time) and show it. */
export function startTimerFor(habitId: string, minutes: number): void {
  void todayTools.load().then((m) => {
    m?.startTimer(habitId, minutes);
    openTool({ kind: 'timer', habitId });
  });
}

/**
 * (b7) A row's or the pick card's "Do it together": Mallow starts its small version of the task at once and the
 * session's sheet shows (features/together/actions.ts `beginTogether`; another task's session is never replaced
 * without asking: the sheet offers to switch).
 */
export function startTogether(habitId: string): void {
  void todayTools.load().then((m) => {
    m?.beginTogether(habitId);
    openTool({ kind: 'together', habitId });
  });
}

export function editSteps(habitId: string | null): void {
  useTodayTools.setState({ editing: habitId });
  if (habitId) void todayTools.load();
}

/** Calm mode lives in settings (the calm scope's `settings.calm`); read optionally so this builds before it lands. */
type CalmBits = { calm?: { lowStim?: boolean; fewerSurprises?: boolean } };

/** Calm mode's low stimulation: fewer effects, softer and shorter sounds, reduced-motion style animation. */
export const lowStimNow = () => (useSettings.getState() as CalmBits).calm?.lowStim ?? false;
/** Calm mode's fewer surprises: nothing opens by itself. */
export const fewerSurprisesNow = () => (useSettings.getState() as CalmBits).calm?.fewerSurprises ?? false;

// Dev-only QA (never in production builds): `__TC_FOCUS__.calm({ lowStim: true })` until the calm scope's settings land.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__TC_FOCUS__ = {
    calm: (c: { lowStim?: boolean; fewerSurprises?: boolean }) => {
      const s = useSettings.getState() as CalmBits;
      useSettings.setState({ calm: { lowStim: false, fewerSurprises: false, ...s.calm, ...c } } as never);
      return true;
    },
  };
}
