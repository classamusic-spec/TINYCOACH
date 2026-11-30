/**
 * Welcome back — coming back after a break should feel like a hug, never a guilt trip.
 * - 2+ days away: the companion waves, says a warm returning line, and leaves one small fixed gift
 *   (at most once a week; it never grows with absence, so there's nothing to "save up" by staying away).
 * - 7+ days away: a "fresh start" card (the fresh-start effect) — keep the plan, take a gentle week
 *   (tiny versions first, a one-step Sunbeam for 7 days), or pick one fresh habit.
 * Never shown in the first-run tour, during cinematics, or in Little Sprouts (Home only).
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Gift, Leaf, Sprout } from 'lucide-react';
import { Button, Dialog, haptic, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { useProfile } from '@/stores/profileStore';
import { useStage } from '@/game/scene/stageStore';
import { grant, todayKey } from '@/game/services/progression';
import { WELCOME_GIFT_DEW } from '@/game/rules/economy';
import { addDays, diffDays } from '@/utils/time';
import { sound } from '@/sound/soundEngine';
import { usePetLine } from './ThoughtBubble';

const RETURN_LINES = [
  'Welcome back. Happy to see you.',
  'There you are! I kept the garden cozy.',
  'Hello again! The flowers waited for you.',
  'You’re here! Want to do one tiny thing together?',
];

type Moment = { gap: number; gift: boolean; day: string };

export function WelcomeBack() {
  const navigate = useNavigate();
  const onboarded = useProfile((s) => s.onboarded);
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const displayName = useProfile((s) => s.displayName);
  const cinematic = useStage((s) => s.cinematic);
  const trigger = useStage((s) => s.trigger);
  const say = usePetLine();
  const [moment, setMoment] = useState<Moment | null>(null);

  // Once per Home visit: work out how long it's been, then remember today.
  useEffect(() => {
    if (!onboarded || !tutorialDone) return;
    const today = todayKey();
    const p = useProfile.getState();
    const last = p.lastActiveDay;
    if (last !== today) p.set({ lastActiveDay: today });
    if (!last || last >= today) return;
    const gap = diffDays(today, last);
    if (gap < 2) return;
    const gift = !p.welcomedOn || diffDays(today, p.welcomedOn) >= 7;
    setMoment({ gap, gift, day: today });
  }, [onboarded, tutorialDone]);

  // The companion notices you (after any cinematic has finished).
  const ready = !!moment && !cinematic;
  useEffect(() => {
    if (!ready || !moment) return;
    const t = window.setTimeout(() => {
      trigger('wave');
      say(RETURN_LINES[moment.gap % RETURN_LINES.length]!);
    }, 900);
    return () => window.clearTimeout(t);
  }, [ready, moment, trigger, say]);

  const giveGift = (m: Moment) => {
    if (!m.gift) return;
    useProfile.getState().set({ welcomedOn: m.day });
    grant(`welcome:${m.day}`, { xp: 0, dew: WELCOME_GIFT_DEW, reason: 'bonus', dateKey: m.day, sunbeam: false });
    sound.play('garden_unlock');
    haptic('success');
    toast({ icon: <UiArt name="gift" />, title: `+${WELCOME_GIFT_DEW} Dewdrops`, body: `${petName} found a shiny pebble by the pond for you.` });
  };

  if (!ready || !moment) return null;

  // Short break: a small gift card above the sheet (or nothing but the wave if a gift was given this week).
  if (moment.gap < 7) {
    if (!moment.gift) return null;
    return (
      <div className="pointer-events-auto absolute inset-x-3 bottom-[calc(var(--nav-h)+var(--safe-bottom)+12px)] z-30 mx-auto max-w-sm lg:right-[486px] lg:left-auto lg:bottom-8">
        <div className="card-soft flex items-center gap-3 p-3 shadow-[0_18px_40px_-20px_rgba(20,40,30,0.6)]" role="status">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff1c9] text-[#b07a1f] dark:bg-[#3a3320] dark:text-[#ffe08a]">
            <Gift size={22} />
          </span>
          <p className="min-w-0 flex-1 text-sm font-semibold text-ink">
            Welcome back{displayName ? `, ${displayName}` : ''}! {petName} saved you a little something.
          </p>
          <Button
            size="sm"
            onClick={() => {
              giveGift(moment);
              setMoment(null);
            }}
          >
            Open
          </Button>
        </div>
      </div>
    );
  }

  // Longer break: a fresh start, with no mention of how long it's been.
  const close = (after?: () => void) => {
    giveGift(moment);
    setMoment(null);
    after?.();
  };
  return (
    <Dialog open onClose={() => close()} title={`A fresh start${displayName ? `, ${displayName}` : ''}?`}>
      <p>{petName} kept the garden cozy for you. How would you like to begin?</p>
      <div className="mt-4 flex flex-col gap-2">
        <Button block icon={<Sprout size={18} />} onClick={() => close()}>
          Keep my plan
        </Button>
        <Button
          block
          variant="secondary"
          icon={<Leaf size={18} />}
          onClick={() =>
            close(() => {
              useProfile.getState().set({ gentleUntil: addDays(moment.day, 6) });
              toast({ icon: <UiArt name="leaf" />, title: 'Gentle week', body: 'Tiny versions first — and one step fills the Sunbeam.' });
            })
          }
        >
          Start gentle this week
        </Button>
        <Button block variant="soft" onClick={() => close(() => navigate('/habits/new'))}>
          Pick one fresh habit
        </Button>
      </div>
    </Dialog>
  );
}
