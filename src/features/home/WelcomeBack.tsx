/**
 * Welcome back — coming back after a break should feel like a hug, never a guilt trip.
 * - 2+ days away: the companion waves, says a warm returning line, and leaves one small fixed gift
 *   (at most once a week; it never grows with absence, so there's nothing to "save up" by staying away).
 * - 7+ days away: a "fresh start" card (the fresh-start effect) — keep the plan, take a gentle week
 *   (tiny versions first, a one-step Sunbeam for 7 days), or pick one fresh habit.
 * Never shown in the first-run tour, during cinematics, or in Little Sprouts (Home only).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { Gift, Leaf, Sprout } from 'lucide-react';
import { Button, Dialog, haptic, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { useProfile } from '@/stores/profileStore';
import { useStage } from '@/game/scene/stageStore';
import { grant, todayKey } from '@/game/services/progression';
import { usePresence } from '@/game/services/presence';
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

  // Once per Home visit: work out how long it's been, then remember today. A gift or a fresh-start choice that's
  // still waiting keeps "last active" where it was until it's answered (giveGift), so leaving Home first (Back,
  // closing the app) brings it back next time instead of losing it.
  // Day-to-day use keeps "last active" current elsewhere (game/services/presence.ts: steps, check-ins, focus, the
  // app coming back into view, a new day while it's open), but never across a gap of 2+ days: that's a real return,
  // read here. `wake` asks again when the app comes back into view or a new day begins with Home still mounted
  // (an installed app resumed from the background never remounts Home).
  const wake = usePresence((s) => s.wake);
  useEffect(() => {
    if (!onboarded || !tutorialDone) return;
    const today = todayKey();
    const p = useProfile.getState();
    const last = p.lastActiveDay;
    const gap = last && last < today ? diffDays(today, last) : 0;
    const gift = gap >= 2 && (!p.welcomedOn || diffDays(today, p.welcomedOn) >= 7);
    if (last !== today && !gift && gap < 7) p.set({ lastActiveDay: today });
    if (gap < 2) return;
    setMoment((m) => (m && m.day === today ? m : { gap, gift, day: today }));
  }, [onboarded, tutorialDone, wake]);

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
    useProfile.getState().set({ lastActiveDay: m.day }); // answered: today counts as a visit now
    if (!m.gift) return;
    useProfile.getState().set({ welcomedOn: m.day });
    grant(`welcome:${m.day}`, { xp: 0, dew: WELCOME_GIFT_DEW, reason: 'bonus', dateKey: m.day, sunbeam: false });
    sound.play('garden_unlock');
    haptic('success');
    toast({ icon: <UiArt name="gift" />, title: `+${WELCOME_GIFT_DEW} Dewdrops`, body: `${petName} found a shiny pebble by the pond for you.` });
  };

  if (!ready || !moment) return null;

  // Short break: a small gift card at the top of today's steps (or nothing but the wave if a gift was given this
  // week). It sits in the Today sheet's flow (TodayPanel / SimplifiedToday leave a slot for it), so it never covers
  // the next step on phones or hides under the nav dock on wide screens.
  if (moment.gap < 7) {
    if (!moment.gift) return null;
    const card = (
      <div className="card-soft pointer-events-auto flex items-center gap-2.5 p-2.5 pl-3" role="status">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#fff1c9] text-[#b07a1f] dark:bg-[#3a3320] dark:text-[#ffe08a]">
          <Gift size={21} />
        </span>
        <p className="min-w-0 flex-1 text-[0.84rem] leading-snug font-semibold text-ink">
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
    );
    // (read at render: the slot is already on the page by the time this moment exists — it starts in an effect)
    const slot = typeof document === 'undefined' ? null : document.getElementById('tc-today-notice');
    return slot ? createPortal(card, slot) : card;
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
