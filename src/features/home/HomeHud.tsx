import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { usePet } from '@/stores/petStore';
import { evolutionProgress, stageDef } from '@/game/rules/evolution';
import { isletGoal, isletGoalLabel, isletGoalText } from '@/game/rules/islets';
import { todayKey } from '@/game/services/progression';
import { levelProgress, SUNBEAM_GOAL } from '@/game/rules/economy';
import { decayedJoy } from '@/game/rules/care';
import { DewdropIcon, HeartJoyIcon, ProgressBar, SunbeamIcon } from '@/design-system';
import { greetingForHour } from '@/utils/time';
import { StageBadge } from './StageBadge';
import { WatchButton } from '@/features/watch/WatchButton';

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

export function SunbeamMeter({ count, compact }: { count: number; compact?: boolean }) {
  const filled = Math.min(SUNBEAM_GOAL, count);
  return (
    <div
      className="flex items-center gap-1"
      role="img"
      aria-label={`Sunbeam: ${filled} of ${SUNBEAM_GOAL} tiny steps today`}
      title="Sunbeam — fill it with tiny steps to get a postcard"
    >
      {Array.from({ length: SUNBEAM_GOAL }, (_, i) => (
        <motion.span
          key={i}
          initial={false}
          animate={{ scale: i < filled ? 1 : 0.82, opacity: i < filled ? 1 : 0.35, rotate: i < filled ? 0 : -20 }}
          transition={{ type: 'spring', stiffness: 420, damping: 18, delay: i * 0.03 }}
          className="grid place-items-center"
        >
          <SunbeamIcon size={compact ? 18 : 22} />
        </motion.span>
      ))}
    </div>
  );
}

export function HomeHud({ hour, showGreeting = true }: { hour: number; showGreeting?: boolean }) {
  const xp = useProgress((s) => s.xpTotal);
  const stage = useProgress((s) => s.stage);
  const petName = useProfile((s) => s.petName) || 'Your sprout';
  const name = useProfile((s) => s.displayName);
  const joyRaw = usePet((s) => s.joy);
  const joyAt = usePet((s) => s.joyUpdatedAt);
  const joy = decayedJoy(joyRaw, joyAt, Date.now());
  usePulse('tc-xp-target');
  const showedUp = useProgress((s) => s.showedUpDays);
  const days = showedUp.length;
  const evo = evolutionProgress(stage, days);
  // After Prism the growth line is the next islet (rules/islets.ts), counted in days showed up; before it, the next form.
  const islet = isletGoal(stage, showedUp, todayKey());
  const growth = islet ? (islet.kind === 'next' ? islet.ratio : 1) : evo.ratio;
  const lvl = levelProgress(xp);
  const def = stageDef(stage);

  return (
    <div className="pointer-events-none flex flex-col gap-2.5">
      {showGreeting && (
        <div className="glass pointer-events-auto w-fit rounded-[1.25rem] px-4 py-2">
          <p className="font-display text-[1.15rem] leading-tight font-semibold text-ink">
            {greetingForHour(hour)}
            {name ? `, ${name}` : ''}
          </p>
          <p className="text-[0.8rem] font-bold text-ink-soft">Small steps. Big growth.</p>
        </div>
      )}
      <div className="flex items-start gap-2">
        <div className="glass pointer-events-auto flex min-w-0 flex-1 items-center gap-3 rounded-[1.35rem] p-2 pr-3.5 sm:max-w-[22rem] sm:flex-none">
          <StageBadge stage={stage} level={lvl.level} ratio={growth} size={52} />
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
            <p className="tabular mt-1 text-[0.7rem] leading-tight font-bold text-ink">
              {islet
                ? `${isletGoalText(islet)} · Lv ${lvl.level}`
                : evo.next
                  ? `${evo.days}/${evo.daysNeeded} days to ${evo.next.name} · Lv ${lvl.level}`
                  : `${evo.days} days together · Lv ${lvl.level}`}
            </p>
          </div>
        </div>
        <DewPill />
        {/* flavor pass (watch): Watch mode's button, at the row's right end */}
        <WatchButton />
      </div>
    </div>
  );
}
