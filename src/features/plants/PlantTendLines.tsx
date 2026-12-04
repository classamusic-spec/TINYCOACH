/**
 * plants: Mallow says something about a plant it just tended (Home's island moments mount this; it draws nothing).
 * A new young stage (leafy, a bud) always gets its line; an ordinary tend gets one now and then (about one in three,
 * fixed per tend, no randomness). Calm mode (low stimulation or fewer surprises) keeps only the stage lines. A line
 * never cuts off another: it waits until the bubble is free (up to 30 s of other lines showing, at most 2 minutes in
 * all), else it is skipped.
 */
import { useEffect } from 'react';
import { useSettings } from '@/stores/settingsStore';
import { stageUpLine, tendLine } from '@/features/home/lines/islands';
import { useTended, type Tended } from './tendState';

/**
 * (moment batch: a new stage's line is now published at the tiny-step moment's pop, about 1.5 s after the check, while
 * the step's own line and toast still hold a short phone's one lane: it may wait up to 30 s for its turn)
 */
const WAIT_TRIES = 120;
const TRY_MS = 250;
/**
 * (b4 integrate, round 2) A line that is only held — its time stopped while a toast or a card has the lane — doesn't use
 * up this one's patience: a busy check (the step's toast, a season's arrival, a level-up, the bag's card, a visitor)
 * held the step's own line for about 25 s, so the plant's new stage was skipped on exactly the days with the most to
 * say. A line that is still waiting after this long is stale and skipped.
 */
const MAX_WAIT_MS = 120_000;

/** Which tends get an ordinary line: a stable hash of the habit and the tend count. */
export function tendSpeaks(t: Pick<Tended, 'habitId' | 'n'>): boolean {
  let h = 7;
  for (const c of `${t.habitId}:${t.n}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 3 === 0;
}

/** The line for this tend, or null (Calm mode: stage lines only). */
export function lineForTend(t: Tended, calm: boolean): string | null {
  if (t.stageUp) {
    const line = stageUpLine(t.name, t.species, t.stage);
    if (line) return line;
  }
  if (calm || !t.walked || !tendSpeaks(t)) return null;
  return tendLine(t.name, t.species, t.stage, t.n, t.days, !!t.grew);
}

export function PlantTendLines({ say, lineBusy, lineHeld = () => false }: { say: (text: string) => void; lineBusy: () => boolean; lineHeld?: () => boolean }) {
  useEffect(() => {
    const timers = new Set<number>();
    const off = useTended.subscribe((s, prev) => {
      const t = s.last;
      if (!t || t === prev.last) return;
      const calm = useSettings.getState().calm;
      const line = lineForTend(t, !!(calm?.lowStim || calm?.fewerSurprises));
      if (!line) return;
      const since = Date.now();
      const attempt = (tries: number) => {
        if (lineBusy() && tries < WAIT_TRIES && Date.now() - since < MAX_WAIT_MS) {
          const held = lineHeld();
          const id = window.setTimeout(() => {
            timers.delete(id);
            attempt(held ? tries : tries + 1);
          }, TRY_MS);
          timers.add(id);
          return;
        }
        if (!lineBusy()) say(line);
      };
      attempt(0);
    });
    return () => {
      off();
      for (const id of timers) window.clearTimeout(id);
    };
  }, [say, lineBusy]);
  return null;
}
