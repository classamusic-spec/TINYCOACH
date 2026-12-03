/**
 * An after-a-win offer of a daily calendar reminder (D-050), in the Today sheet (TodayPanel and SimplifiedToday).
 * Shown once the person has taken a step today, from the first day on (audit 2026-12-02: day one ended with no
 * reason or way to come back; on the first day it offers "a hello tomorrow"), never during the first-run tour or a
 * cinematic, and never again after "Not now" or once a reminder was added. It shows on at most three
 * different days in all (`notifications.calendarNudgeDays`, a day counts once the card is actually on screen);
 * after that it lives only in Settings, which always has it.
 */
import { useEffect, useRef, useState } from 'react';
import { CalendarHeart, X } from 'lucide-react';
import { Button, Dialog } from '@/design-system';
import { CALENDAR_NUDGE_DAYS, useSettings } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { todayKey } from '@/game/services/progression';
import { CalendarReminder } from '@/features/settings/CalendarReminder';
// native (b4): inside the phone app the phone says hello (CalendarReminder shows the native picker); only words change
import { useNativeSlots } from '@/native/slots';
// moment batch: one celebration at a time
import { useCelebrationTurn } from './moments/sequence';

export function useReminderNudgeVisible(): boolean {
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const today = todayKey();
  const stepsToday = useProgress((s) => s.sunbeam[today]?.keys.length ?? 0);
  const added = useSettings((s) => !!s.notifications.calendarReminderAt);
  const dismissed = useSettings((s) => !!s.notifications.calendarNudgeDismissed);
  const shown = useSettings((s) => s.notifications.calendarNudgeDays);
  const cinematic = useStage((s) => s.cinematic);
  const capped = !!shown && shown.length >= CALENDAR_NUDGE_DAYS && !shown.includes(today);
  return tutorialDone && stepsToday > 0 && !added && !dismissed && !cinematic && !capped;
}

/** Once the card is at least half on screen: today becomes one of its days (settings), and the showing is counted. */
function useCountShowing(visible: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    const mark = () => {
      const day = todayKey();
      const shown = useSettings.getState().notifications.calendarNudgeDays ?? [];
      if (!shown.includes(day) && shown.length < CALENDAR_NUDGE_DAYS) useSettings.getState().setNotifications({ calendarNudgeDays: [...shown, day] });
      gameEvents.emit('moment:shown', { kind: 'reminder-card' });
    };
    if (typeof IntersectionObserver === 'undefined') return mark();
    // (the bottom 96 px are under the tab bar on phones: a card hidden there isn't seen yet)
    const io = new IntersectionObserver((seen) => seen.some((e) => e.isIntersecting) && (io.disconnect(), mark()), { threshold: 0.5, rootMargin: '0px 0px -96px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  return ref;
}

/** The card's first showing of the day holds the stage this long as it appears (moment batch). */
const FIRST_SHOWING_MS = 2500;

export function ReminderNudge() {
  const due = useReminderNudgeVisible();
  // moment batch: the day's first showing takes its turn after the step's celebrations (moments/sequence.ts); once it
  // has been on screen today it stays where it is
  const shownToday = useSettings((s) => !!s.notifications.calendarNudgeDays?.includes(todayKey()));
  const turn = useCelebrationTurn('reminder', due && !shownToday, FIRST_SHOWING_MS);
  const visible = due && (shownToday || turn);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const setNotifications = useSettings((s) => s.setNotifications);
  const added = useSettings((s) => !!s.notifications.calendarReminderAt);
  const [open, setOpen] = useState(false);
  const ref = useCountShowing(visible);
  const nativeCopy = useNativeSlots((s) => s.copy); // native (b4)
  // The first day (no earlier day with a step): the offer is about tomorrow.
  const firstDay = useProgress((s) => s.showedUpDays.every((d) => d === todayKey()));

  // Keep the dialog up after adding (so the "Added" line shows) even though the card itself is gone.
  if (!visible && !open) return null;

  return (
    <>
      {visible && (
        <div ref={ref} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3" data-testid="reminder-nudge">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e8f3ff] text-[#3b6fb6] dark:bg-[#22324a] dark:text-[#a9c8f5]">
            <CalendarHeart size={20} aria-hidden />
          </span>
          <p className="min-w-0 flex-1 text-sm font-semibold text-ink">
            {firstDay ? 'Want a hello tomorrow?' : 'A gentle daily nudge?'} {petName} can say hi {nativeCopy?.nudgeFrom ?? 'from your calendar'}.
          </p>
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            Set it up
          </Button>
          <button
            type="button"
            aria-label="Not now"
            onClick={() => setNotifications({ calendarNudgeDismissed: true })}
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-faint hover:bg-surface-3"
          >
            <X size={18} />
          </button>
        </div>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={added ? 'All set' : 'A gentle daily nudge'}
        actions={
          <Button block variant={added ? 'primary' : 'ghost'} onClick={() => setOpen(false)}>
            {added ? 'Done' : 'Maybe later'}
          </Button>
        }
      >
        <p className="mb-3">{nativeCopy?.nudgeDialog ?? 'Pick a time. Your calendar does the reminding, with no notifications from us and no guilt.'}</p>
        <CalendarReminder />
      </Dialog>
    </>
  );
}
