/**
 * Week in bloom, in the Today sheet: Monday → Sunday, a little flower for each day you showed up this week, in
 * the same colours as the bed by the cottage (which phones can't see on Home). Every other day, past or still
 * to come, is the same quiet dot, so nothing ever reads as "missed". It starts fresh every Monday.
 */
import { useMemo } from 'react';
import clsx from 'clsx';
import { toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { WEEK_COLORS, weekBloom, weekIndexOf } from '@/game/rules/week';
import { useProgress } from '@/stores/progressStore';
import type { DateKey } from '@/utils/time';

function Bloom({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 20 20" className="size-full" aria-hidden>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="10" cy="5.2" rx="3.6" ry="4.6" fill={color} stroke="rgba(60,40,30,0.25)" strokeWidth="0.6" transform={`rotate(${a} 10 10)`} />
      ))}
      <circle cx="10" cy="10" r="3.1" fill="#ffd34d" stroke="rgba(120,80,10,0.35)" strokeWidth="0.6" />
    </svg>
  );
}

export function WeekStrip({ today, className }: { today: DateKey; className?: string }) {
  const days = useProgress((s) => s.showedUpDays);
  const bloom = useMemo(() => weekBloom(today, days), [today, days]);
  const todayAt = weekIndexOf(today);
  const count = bloom.filter(Boolean).length;
  const label = `Week in bloom: ${count} ${count === 1 ? 'flower' : 'flowers'} this week`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => toast({ icon: <UiArt name="blossom" />, title: 'Week in bloom', body: 'A flower for each day you show up. A fresh bed every Monday.' })}
      className={clsx('-my-[14px] flex shrink-0 items-center gap-[2px] rounded-full px-1.5 py-[14px] hover:bg-surface-2', className)}
      data-testid="week-strip"
    >
      {bloom.map((on, i) => (
        <span
          key={i}
          data-bloom={on ? 'yes' : 'no'}
          className={clsx('grid size-4 place-items-center rounded-full', i === todayAt && 'ring-2 ring-primary/45')}
        >
          {on ? <Bloom color={WEEK_COLORS[i]!} /> : <span className="size-[5px] rounded-full bg-ink-faint/40" />}
        </span>
      ))}
    </button>
  );
}
