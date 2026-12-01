/**
 * Mallow wakes up in the morning. After a night's tuck-in the companion stays asleep until someone taps
 * (`pet.asleep`), so it used to doze under "Good morning!". On the first Home visit after the user's wake-up hour
 * (rules/moments.ts `morningWakeDue`: the morning after, never inside the bedtime window) it wakes by itself: the
 * scene plays its wake-up stretch (WorldDirector plays the rig's `wake` clip when sleep ends; the 2D companion opens
 * its eyes) and it says good morning. It runs as Home appears, before or alongside a dream's story card.
 */
import { useEffect } from 'react';
import { morningWakeDue } from '@/game/rules/moments';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { MORNING_LINES } from '@/features/home/lines/moments';
import { host } from './host';

/** Give the world this long to draw before waking without it (it may be missing or slow). */
const WORLD_WAIT_MS = 6000;
/** The good-morning line follows the stretch. */
const LINE_AFTER_MS = 1500;

/** Wake now if the morning has come since the tuck-in. Returns true when it woke. */
export function wakeIfMorning(now = Date.now()): boolean {
  const h = host();
  const pet = h.usePet.getState();
  const s = useSettings.getState();
  const bedtime = h.isBedtime(localHour(new Date(now), s.timeZone), s.bedtimeHour, s.wakeHour);
  if (!morningWakeDue({ asleep: pet.asleep, tuckedAt: pet.lastCare.tuck ?? null, now, timeZone: s.timeZone, wakeHour: s.wakeHour, bedtime })) return false;
  wakeUp();
  return true;
}

/** The morning wake itself: sleep ends (the stretch plays), then a good-morning line. */
export function wakeUp(): void {
  const h = host();
  h.usePet.getState().setAsleep(false);
  window.setTimeout(() => h.usePetLineStore.getState().say(h.pickLine(MORNING_LINES)), LINE_AFTER_MS);
}

export function MorningWake() {
  const h = host();
  // Looks again when the app comes back into view or a new day begins with Home still open.
  const wake = h.usePresence((s) => s.wake);
  useEffect(() => {
    if (h.littleSproutsActive(window.location.pathname)) return;
    const since = Date.now();
    const id = window.setInterval(() => {
      const st = h.useStage.getState();
      if (document.visibilityState !== 'visible' || st.splashUp || st.view !== 'home' || st.cinematic) return;
      // Wait for the world to draw (so the stretch is seen), unless it can't run or is slow.
      if (!st.ready && Date.now() - since < WORLD_WAIT_MS) return;
      window.clearInterval(id);
      wakeIfMorning();
    }, 200);
    return () => window.clearInterval(id);
  }, [wake, h]);
  return null;
}
