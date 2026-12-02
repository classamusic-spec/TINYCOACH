/**
 * Home's HUD (flavor pass, calm by design): the name and form, the growth ring and bar, joy as hearts — no numbers.
 * A tap on the badge opens the details sheet (HudDetails.tsx, lazy) with days showed up, the next form, the next
 * islet, the level and, once the wardrobe is shown, Dewdrops. Watch mode's button keeps the row's right end.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { usePet } from '@/stores/petStore';
import { evolutionProgress, stageDef } from '@/game/rules/evolution';
import { isletGoal, isletGoalLabel } from '@/game/rules/islets';
import { todayKey } from '@/game/services/progression';
import { decayedJoy } from '@/game/rules/care';
import { DewdropIcon, HeartJoyIcon, ProgressBar } from '@/design-system';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { sound } from '@/sound/soundEngine';
import { greetingForHour } from '@/utils/time';
import { useShown } from '@/features/disclosure/unlocks';
import { StageBadge } from './StageBadge';
import { WatchButton } from '@/features/watch/WatchButton';

/** The details sheet: its own small chunk, fetched on the first tap. */
const details = lazyModule(() => import('./HudDetails'));
function Details({ open, onClose }: { open: boolean; onClose: () => void }) {
  const m = details.use();
  return m ? <m.HudDetails open={open} onClose={onClose} /> : null;
}

function usePulse(id: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const fn = () =>
      el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], {
        duration: 360,
        easing: 'cubic-bezier(.3,1.6,.5,1)',
      });
    el.addEventListener('tc:pulse', fn);
    return () => el.removeEventListener('tc:pulse', fn);
  }, [id]);
  return ref;
}

/** The Dewdrops pill (the Garden screen's header; Home's HUD no longer shows it). */
export function DewPill() {
  const dew = useProgress((s) => s.dew);
  usePulse('tc-dew-target');
  return (
    <Link
      to="/garden"
      id="tc-dew-target"
      className="glass pointer-events-auto flex h-11 items-center gap-1.5 rounded-full pr-4 pl-2 font-display text-[1.02rem] font-semibold text-ink"
      aria-label={`${dew} Dewdrops — open the garden shop`}
    >
      <DewdropIcon size={24} />
      <span className="tabular">{dew}</span>
    </Link>
  );
}

export function HomeHud({ hour, showGreeting = true }: { hour: number; showGreeting?: boolean }) {
  const stage = useProgress((s) => s.stage);
  const petName = useProfile((s) => s.petName) || 'Your sprout';
  const name = useProfile((s) => s.displayName);
  const joyRaw = usePet((s) => s.joy);
  const joyAt = usePet((s) => s.joyUpdatedAt);
  const joy = decayedJoy(joyRaw, joyAt, Date.now());
  usePulse('tc-xp-target');
  // Dewdrops' orbs fly to the badge once the wardrobe is shown (before that, nothing on screen talks of Dewdrops and
  // flyOrb skips the orb when there's no target).
  const wardrobe = useShown('wardrobe');
  usePulse(wardrobe ? 'tc-dew-target' : '');
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const showedUp = useProgress((s) => s.showedUpDays);
  const days = showedUp.length;
  const evo = evolutionProgress(stage, days);
  // After Prism the growth line is the next islet (rules/islets.ts), counted in days showed up; before it, the next form.
  const islet = isletGoal(stage, showedUp, todayKey());
  const growth = islet ? (islet.kind === 'next' ? islet.ratio : 1) : evo.ratio;
  const def = stageDef(stage);

  return (
    <div className="pointer-events-none flex flex-col gap-2.5">
      {showGreeting && (
        <div className="glass pointer-events-auto w-fit rounded-[1.25rem] px-4 py-2">
          <p className="font-display text-[1.15rem] leading-tight font-semibold text-ink">
            {greetingForHour(hour)}
            {name ? `, ${name}` : ''}
          </p>
        </div>
      )}
      <div className="flex items-start gap-2">
        <div className="glass pointer-events-auto flex min-w-0 flex-1 items-center gap-3 rounded-[1.35rem] p-2 pr-3.5 sm:max-w-[22rem] sm:flex-none">
          <button
            type="button"
            id={wardrobe ? 'tc-dew-target' : undefined}
            aria-label="Show growth details"
            aria-haspopup="dialog"
            onClick={() => {
              sound.play('ui_tap_soft');
              setAsked(true);
              setOpen(true);
            }}
            className="shrink-0 rounded-full transition active:scale-95"
          >
            <StageBadge stage={stage} ratio={growth} size={52} />
          </button>
          <div className="min-w-0 flex-1 sm:w-56">
            {/* Name and form share one line (the joy hearts sit beside the growth bar, which made the room), so a
                phone-width card never strands "Mallow ·" on a line of its own. With larger text the form moves down
                as a whole rather than cutting the name short; only a name too long for the card is truncated. */}
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-1 font-display text-[1rem] leading-tight font-semibold text-ink">
              <span className="min-w-0 truncate">{petName}</span>
              <span className="text-[0.8rem] font-bold whitespace-nowrap">· {def.name}</span>
            </p>
            {/* (on a very narrow card, e.g. 320 px with larger text, the hearts drop below the bar) */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <div id="tc-xp-target" className="min-w-16 flex-1">
                <ProgressBar
                  value={growth}
                  label={islet ? isletGoalLabel(islet) : evo.next ? `Growth: ${evo.days} of ${evo.daysNeeded} days showed up toward ${evo.next.name}` : 'Fully grown'}
                  height={8}
                  fill="linear-gradient(90deg,#b8ec7c,#6fc04a)"
                />
              </div>
              <div className="flex shrink-0 items-center gap-0.5" role="img" aria-label={`Joy ${Math.round(joy)} of 5`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <HeartJoyIcon key={i} size={12} filled={i < Math.round(joy)} />
                ))}
              </div>
            </div>
          </div>
        </div>
        {/* flavor pass (watch): Watch mode's button, at the row's right end */}
        <WatchButton />
      </div>
      {asked && <Details open={open} onClose={() => setOpen(false)} />}
    </div>
  );
}
