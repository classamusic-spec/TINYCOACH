/**
 * Where the Bonus quests card mounts on Today (one line in TodayPanel and SimplifiedToday). The card, its quests and
 * its store load in their own chunk, fetched at idle soon after start (never in Little Sprouts), so the first load
 * carries only this slot. It sits at the end of Today, so the card arriving never moves anything above it; a failure
 * hides it quietly.
 */
import { QuietBoundary } from '@/app/ErrorBoundary';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import type { DateKey } from '@/utils/time';

const card = lazyModule(() => import('./BonusQuests'));

if (typeof window !== 'undefined') {
  const warm = () => {
    if (!littleSproutsActive(window.location.pathname)) void card.load();
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (typeof idle === 'function') idle(warm, { timeout: 5000 });
  else window.setTimeout(warm, 3000);
}

export function BonusQuestsSlot({ day }: { day: DateKey }) {
  const mod = card.use();
  if (!mod) return null;
  const Card = mod.default;
  return (
    <QuietBoundary name="bonus quests">
      <Card day={day} />
    </QuietBoundary>
  );
}
