/**
 * "Week in bloom" — on the first Home visit of a new week (Monday or later), one card: last week in counts
 * only (days you showed up, postcards, tiny steps — a zero is simply left out) and a seed for the week ahead:
 * keep my plan, start gentle, add a habit, or pick a little theme.
 *
 * Once a week. Never on the day the companion hatched or the day after, never during the first-run tour or a
 * cinematic, never stacked with the welcome back (a fresh start sets this week aside; a short break's gift card makes
 * this wait for the next visit), and it only opens when nothing else modal is on screen and no evolution is
 * about to play. It counts as this week's card only once it has actually opened. A 7–13 day break is a weekly
 * rhythm: the card shows (after the companion's hello) beside the welcome gift, celebrating the days you did come.
 * Decision rules: `weekCardDecision` in src/features/memories/recap.ts.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import clsx from 'clsx';
import { CalendarHeart, Leaf, Palette, Plus, Sprout } from 'lucide-react';
import { Button, Dialog, haptic, toast } from '@/design-system';
import type { StorySticker } from '@/design-system/stickers/story';
import { LazyStoryArt as StoryArt, preloadStoryStickers, storyIcon } from '@/design-system/stickers/storyLazy';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { todayKey } from '@/game/services/progression';
import { sound } from '@/sound/soundEngine';
import { useHabits } from '@/stores/habitStore';
import { useMemories, weekStartOf } from '@/stores/memoryStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays, dateKey, diffDays } from '@/utils/time';
import { WELCOME_BACK_GAP, WEEK_THEMES, weekCardDecision, weekRecap, type WeekCardDecision, type WeekRecap } from '@/features/memories/recap';
import { StagePortrait } from './StagePortrait';
import { usePetLine } from './ThoughtBubble';
import { WEEK_LINES } from './lines/week';
// moment batch: one celebration at a time
import { celebrationTurn } from './moments/sequence';

/** First look a moment after Home settles, then keep checking for a calm moment for a little while. */
const CALM_CHECK_MS = 700;
const CALM_CHECK_TRIES = 30;
/** On a return, the companion's wave and hello come first (WelcomeBack says it 0.9 s in). */
const AFTER_HELLO_MS = 2600;

interface Plan {
  decision: WeekCardDecision;
  week: string;
  today: string;
  recap: WeekRecap;
  returning: boolean;
}

/** Read once, at mount — before WelcomeBack's effect moves `lastActiveDay` to today. */
function planWeek(): Plan | null {
  const profile = useProfile.getState();
  if (!profile.onboarded || !profile.tutorialDone) return null;
  const progress = useProgress.getState();
  const settings = useSettings.getState();
  const today = todayKey();
  const week = weekStartOf(today);
  const hatchedAt = progress.hatched ? Date.parse(progress.evolutionHistory[0]?.at ?? '') : NaN;
  const hatchDay = Number.isFinite(hatchedAt) ? dateKey(new Date(hatchedAt), settings.timeZone, settings.dayStartHour) : null;
  const decision = weekCardDecision({
    today,
    seenWeek: useMemories.getState().weekCardWeek,
    hatchDay,
    lastActiveDay: profile.lastActiveDay,
    welcomedOn: profile.welcomedOn,
    freshStartOn: profile.freshStartOn,
  });
  const recap = weekRecap(week, { showedUpDays: progress.showedUpDays, postcards: progress.postcards, completions: useHabits.getState().completions });
  const returning = !!profile.lastActiveDay && diffDays(today, profile.lastActiveDay) >= WELCOME_BACK_GAP;
  return { decision, week, today, recap, returning };
}

/** One count from last week: a big number and a short label (read as one phrase by screen readers). */
function Stat({ sticker, n, one, many }: { sticker: StorySticker; n: number; one: string; many: string }) {
  const label = n === 1 ? one : many;
  return (
    <li className="flex min-w-0 flex-col items-center rounded-2xl bg-surface-2 px-1.5 pt-1.5 pb-2.5 text-center max-lg:pb-2">
      <span className="sr-only">{`${n} ${label}`}</span>
      {/* (b4 r2 home: phones keep the card short, so Mallow has room above it: the sticker steps aside on short screens) */}
      <span className="contents [@media(max-height:760px)]:hidden">
        <StoryArt sticker={sticker} size={28} />
      </span>
      <span className="mt-1 font-display text-[1.6rem] leading-none font-semibold text-ink tabular-nums" aria-hidden>
        {n}
      </span>
      <span className="mt-1 text-[0.72rem] leading-tight font-bold text-ink-soft" aria-hidden>
        {label}
      </span>
    </li>
  );
}

const shortDay = (day: string) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));

export function WeekCard() {
  const navigate = useNavigate();
  const say = usePetLine();
  const petName = useProfile((s) => s.petName) || 'Mallow';
  const stage = useProgress((s) => s.stage);
  const [plan] = useState(planWeek);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!plan) return;
    if (plan.decision === 'skip') {
      useMemories.getState().markWeekCard(plan.week);
      return;
    }
    if (plan.decision !== 'show') return;
    preloadStoryStickers(); // the card's drawn art, ready by the time a calm moment comes
    let tries = 0;
    const startAt = Date.now() + (plan.returning ? AFTER_HELLO_MS - CALM_CHECK_MS : 0);
    const id = window.setInterval(() => {
      if (Date.now() < startAt) return;
      // A trip story waiting to be told goes first (one card at a time); waiting for it uses no tries.
      if (useExpeditions.getState().stories.length > 0) return;
      tries += 1;
      // A cinematic, an evolution about to start, or any other dialog: wait for calm.
      const busy =
        !!useStage.getState().cinematic || useProgress.getState().pendingEvolution !== null || document.querySelector('[aria-modal="true"]') !== null;
      if (busy && tries < CALM_CHECK_TRIES) return;
      // moment batch: calm, then its turn in the one order of celebrations (waiting for it uses no tries)
      if (!busy && !celebrationTurn('week')) {
        tries -= 1;
        return;
      }
      window.clearInterval(id);
      if (busy) return; // still busy: the next Home visit this week tries again
      useMemories.getState().markWeekCard(plan.week);
      sound.play('ambient_soft_chime');
      gameEvents.emit('moment:shown', { kind: 'week-card' });
      setOpen(true);
    }, CALM_CHECK_MS);
    return () => window.clearInterval(id);
  }, [plan]);

  if (!plan || plan.decision !== 'show') return null;
  const { recap } = plan;
  const any = recap.days + recap.postcards + recap.steps > 0;
  const tiles = [recap.days, recap.postcards, recap.steps].filter((n) => n > 0).length;

  const close = (line?: string) => {
    setOpen(false);
    setPicking(false);
    if (line) window.setTimeout(() => say(line), 500);
  };

  return (
    <Dialog open={open} onClose={() => close()} title="Week in bloom">
      <div className="flex items-center gap-3">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_50%_40%,#fffdf5,#e9f6d6)] dark:bg-[radial-gradient(circle_at_50%_40%,#35513d,#22382a)]">
          <StagePortrait stage={Math.max(1, stage)} size={56} />
        </span>
        {any ? (
          <p className="text-ink-soft">
            Last week with {petName}
            <span className="block text-sm font-bold">
              {shortDay(recap.from)} – {shortDay(recap.to)}
            </span>
          </p>
        ) : (
          <p className="text-ink-soft">A brand-new week with {petName}. Shall we plant a seed?</p>
        )}
      </div>
      {any && (
        <ul className={clsx('mt-3 grid gap-2', tiles === 3 ? 'grid-cols-3' : tiles === 2 ? 'grid-cols-2' : 'grid-cols-1')} aria-label="Last week">
          {recap.days > 0 && <Stat sticker="sprout-soil" n={recap.days} one="day you showed up" many="days you showed up" />}
          {recap.postcards > 0 && <Stat sticker="envelope-heart" n={recap.postcards} one="postcard" many="postcards" />}
          {recap.steps > 0 && <Stat sticker="sparkles" n={recap.steps} one="tiny step" many="tiny steps" />}
        </ul>
      )}

      <h3 className="mt-5 mb-2 flex items-center gap-1.5 font-display text-base font-semibold text-ink max-lg:mt-4">
        <CalendarHeart size={18} aria-hidden /> A seed for this week
      </h3>
      {picking ? (
        <div>
          <ul className="grid grid-cols-2 gap-2" aria-label="Little themes">
            {WEEK_THEMES.map((t) => (
              <li key={t.label} className="list-none">
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center gap-2 rounded-2xl bg-surface-2 pr-3 pl-2 text-left text-sm font-bold text-ink ring-1 ring-line transition active:scale-[0.97]"
                  onClick={() => {
                    useMemories.getState().setTheme(plan.week, t.label);
                    sound.play('success_soft_chime');
                    haptic('light');
                    toast({ icon: storyIcon(t.sticker), title: `This week: ${t.label}`, body: `${petName} likes that one.` });
                    close(WEEK_LINES.theme(t.label));
                  }}
                >
                  <StoryArt sticker={t.sticker} size={30} className="-my-1 shrink-0" />
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
          <Button block variant="ghost" className="mt-2" onClick={() => setPicking(false)}>
            Back
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Button block icon={<Sprout size={18} />} onClick={() => close(WEEK_LINES.keep)}>
            Keep my plan
          </Button>
          {/* b4 r2 (home): on phones the two short ones share a row (one each on the narrowest), so the card stays low
              and Mallow keeps room above it */}
          <div className="flex flex-col gap-2 max-lg:grid max-lg:grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))]">
            <Button
              block
              variant="secondary"
              icon={<Leaf size={18} />}
              onClick={() => {
                useProfile.getState().set({ gentleUntil: addDays(plan.today, 6) });
                toast({ icon: storyIcon('leaves'), title: 'Gentle week', body: 'Tiny versions first — and one step fills the Sunbeam.' });
                close(WEEK_LINES.gentle);
              }}
            >
              Start gentle
            </Button>
            <Button
              block
              variant="soft"
              icon={<Plus size={18} />}
              onClick={() => {
                close();
                navigate('/habits/new');
              }}
            >
              Add a habit
            </Button>
          </div>
          <Button block variant="soft" icon={<Palette size={18} />} onClick={() => setPicking(true)}>
            Pick a little theme
          </Button>
        </div>
      )}
    </Dialog>
  );
}
