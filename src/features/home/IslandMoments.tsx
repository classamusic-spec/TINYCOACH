/**
 * Home's island moments — an islet drifting close (by days showed up), a habit taking root or blooming
 * (islandMomentsBody.tsx). The cards, their art and the islands store load lazily, right after Home: only this small
 * shell ships with the first screen. It hands the body what it needs from Home (Mallow's `say()`, reduced motion, the
 * logical day, the Little Sprouts check), so the lazy chunk never imports Home's own modules. A chunk that can't load
 * draws nothing (the moments wait for the next visit).
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { todayKey } from '@/game/services/progression';
import { useReduceMotion } from './ExpeditionCard';
import { usePetLine, usePetLineStore } from './ThoughtBubble';

const body = lazyModule(() => import('./islandMomentsBody'));
const childMode = () => littleSproutsActive(window.location.pathname);
const today = () => todayKey();
/** plants: another line is showing (a reply, not idle chatter): a plant's line waits for it to end. */
const lineBusy = () => {
  const l = usePetLineStore.getState();
  return !!l.text && !l.ambient;
};
/** (b4 integrate, round 2) …and that line is only held: a toast or a card has the lane, and its time has stopped. */
const lineHeld = () => usePetLineStore.getState().waiting;

export function IslandMoments() {
  const m = body.use();
  const say = usePetLine();
  const reduce = useReduceMotion();
  return m ? <m.IslandMomentsBody say={say} reduce={reduce} today={today} childMode={childMode} lineBusy={lineBusy} lineHeld={lineHeld} /> : null;
}
