/**
 * An after-a-win offer of a daily calendar reminder (D-050), in the Today sheet (TodayPanel and SimplifiedToday).
 * Shown only once the person has shown up on 2+ days and already taken a step today, never during the first-run
 * tour or a cinematic, and never again after "Not now" or once a reminder was added. It shows on at most three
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

export function useReminderNudgeVisible(): boolean {
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const days = useProgress((s) => s.showedUpDays.length);
  const today = todayKey();
  const stepsToday = useProgress((s) => s.sunbeam[today]?.keys.length ?? 0);
  const added = useSettings((s) => !!s.notifications.calendarReminderAt);
  const dismissed = useSettings((s) => !!s.notifications.calendarNudgeDismissed);
  const shown = useSettings((s) => s.notifications.calendarNudgeDays);
  const cinematic = useStage((s) => s.cinematic);
  const capped = !!shown && shown.length >= CALENDAR_NUDGE_DAYS && !shown.includes(today);
  return tutorialDone && days >= 2 && stepsToday > 0 && !added && !dismissed && !cinematic && !capped;
}

/** Visits that already counted the card (the ledger counts each visit once; a day counts once in settings). */
let countedVisit = '';

/** Remember today as one of the card's days (once it's at least half on screen), and count the visit. */
function useCountShowing(visible: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    const mark = () => {
      const day = todayKey();
      const n = useSettings.getState().notifications;
      const shown = n.calendarNudgeDays ?? [];
      if (!shown.includes(day) && shown.length < CALENDAR_NUDGE_DAYS) {
        useSettings.getState().setNotifications({ calendarNudgeDays: [...shown, day] });
      }
      if (countedVisit !== day) {
        countedVisit = day;
        gameEvents.emit('moment:shown', { kind: 'reminder-card' });
      }
    };
    if (typeof IntersectionObserver === 'undefined') {
      mark();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          mark();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  return ref;
}

export function ReminderNudge() {
  const visible = useReminderNudgeVisible();
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const setNotifications = useSettings((s) => s.setNotifications);
  const added = useSettings((s) => !!s.notifications.calendarReminderAt);
  const [open, setOpen] = useState(false);
  const ref = useCountShowing(visible);

  // Keep the dialog up after adding (so the "Added" line shows) even though the card itself is gone.
  if (!visible && !open) return null;

  return (
    <>
      {visible && (
        <div ref={ref} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3" data-testid="reminder-nudge">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e8f3ff] text-[#3b6fb6] dark:bg-[#22324a] dark:text-[#a9c8f5]">
            <CalendarHeart size={20} aria-hidden />
          </span>
          <p className="min-w-0 flex-1 text-sm font-semibold text-ink">A gentle daily nudge? {petName} can say hi from your calendar.</p>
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
        <p className="mb-3">Pick a time. Your calendar does the reminding, with no notifications from us and no guilt.</p>
        <CalendarReminder />
      </Dialog>
    </>
  );
}
