/**
 * Bond, shown softly. Components for the lead to place:
 * - `BondLine`: one unobtrusive line (two little hearts, "Bond with Mallow · Cozy buddies"), linking to Memories.
 * - `BondCard`: the bond's name, a soft bar toward the next little surprise (no numbers to chase), the favorite
 *   kind of care and the tricks learned so far, each with its drawn art. Where the 3D companion is on screen (the
 *   Garden), tapping a trick asks it to show you.
 * The art comes through LazyStoryArt, so either piece can sit on a screen that loads with the app.
 */
import { Link } from 'react-router';
import clsx from 'clsx';
import { ChevronRight, Heart } from 'lucide-react';
import { ProgressBar, haptic } from '@/design-system';
import { LazyStoryArt as StoryArt } from '@/design-system/stickers/storyLazy';
import { BOND_MILESTONES, TRICKS, bondLevel, careLabel, trickAction } from '@/game/rules/bond';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { useBond } from '@/stores/bondStore';
import { useProfile } from '@/stores/profileStore';
import { useCompanionAsleep } from '@/features/home/useCompanionAsleep';

export function BondLine({ className }: { className?: string }) {
  const points = useBond((s) => s.points);
  const petName = useProfile((s) => s.petName) || 'Mallow';
  const level = bondLevel(points);
  return (
    <Link
      to="/memories"
      className={clsx(
        'flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink-soft transition hover:bg-surface-2 active:scale-[0.98]',
        className,
      )}
    >
      <StoryArt sticker="hearts" size={24} className="-my-1 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        Bond with {petName} · <span className="text-ink">{level.name}</span>
      </span>
      <ChevronRight size={16} aria-hidden className="shrink-0" />
    </Link>
  );
}

export function BondCard({ className }: { className?: string }) {
  const points = useBond((s) => s.points);
  const tricks = useBond((s) => s.tricks);
  const favorite = useBond((s) => s.favorite);
  const milestones = useBond((s) => s.milestones);
  const petName = useProfile((s) => s.petName) || 'Mallow';
  const worldVisible = useStage((s) => s.view !== 'hidden' && !s.cinematic);
  // Tapping a trick on a tucked-in companion would only wake it (audit): show plain chips while it sleeps.
  const asleep = useCompanionAsleep();
  const canShow = worldVisible && !asleep;
  const level = bondLevel(points);
  const favoriteReady = milestones.length > 0 && !!favorite;

  return (
    <section aria-labelledby="bond-title" className={clsx('rounded-[1.4rem] bg-surface p-4 ring-1 ring-line', className)}>
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#ffe3ea] text-[#d4557a] dark:bg-[#3a2430] dark:text-[#ff9fbd]" aria-hidden>
          <Heart size={22} fill="currentColor" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="bond-title" className="font-display text-lg leading-tight font-semibold text-ink">
            Bond with {petName}
          </h2>
          <p className="text-sm font-bold text-ink-soft">
            {level.name}
            {points > 0 && (
              <span className="font-semibold">
                {' '}
                · {points} care {points === 1 ? 'moment' : 'moments'}
              </span>
            )}
          </p>
        </div>
      </div>
      {/* one continuous path (it never empties at a milestone), with a little dot at each surprise */}
      <div className="relative mt-3">
        <ProgressBar
          value={level.overall}
          height={8}
          fill="linear-gradient(90deg,#ffc2d1,#ff8fb0)"
          label={level.next ? 'Bond, growing toward the next little surprise' : 'Bond, every surprise found'}
        />
        {BOND_MILESTONES.slice(0, -1).map((m, i) => (
          <span
            key={m.at}
            aria-hidden
            className={clsx(
              'absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full',
              points >= m.at ? 'bg-white/90' : 'bg-ink-faint/50',
            )}
            style={{ left: `${((i + 1) / BOND_MILESTONES.length) * 100}%` }}
          />
        ))}
      </div>
      <p className="mt-1.5 text-xs font-semibold text-ink-soft">
        {level.next ? 'Every bit of care grows it. It never shrinks.' : 'Every surprise found. It keeps growing, just like you two.'}
      </p>
      {favoriteReady && (
        <p className="mt-3 text-sm text-ink">
          <span className="font-bold">Favorite care:</span> {careLabel(favorite)} — watch for little hearts.
        </p>
      )}
      {tricks.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-sm font-bold text-ink-soft">{canShow ? 'Tricks learned · tap one to see it' : asleep ? `Tricks learned · ${petName} is asleep` : 'Tricks learned'}</p>
          <ul className="flex flex-wrap gap-2">
            {tricks.map((t) => (
              <li key={t} className="list-none">
                {canShow ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('ui_tap_soft');
                      haptic('light');
                      useStage.getState().trigger(trickAction(t));
                    }}
                    className="flex min-h-11 items-center gap-1.5 rounded-full bg-surface-2 pr-3.5 pl-2 text-sm font-bold text-ink ring-1 ring-line transition active:scale-95"
                    aria-label={`Show me: ${TRICKS[t].name}`}
                  >
                    <StoryArt sticker={TRICKS[t].sticker} size={28} className="-my-1 shrink-0" />
                    {TRICKS[t].name}
                  </button>
                ) : (
                  <span className="flex min-h-9 items-center gap-1.5 rounded-full bg-surface-2 pr-3 pl-1.5 text-sm font-bold text-ink ring-1 ring-line">
                    <StoryArt sticker={TRICKS[t].sticker} size={26} className="-my-1 shrink-0" />
                    {TRICKS[t].name}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
