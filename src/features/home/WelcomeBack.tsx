/**
 * Welcome back — coming back after a break should feel like a hug, never a guilt trip (rules: recap.ts `returnKind`).
 * - 2–13 days away: the companion waves and says a warm line, and at most once a week leaves a gift you can see: a
 *   pressed flower for the Pressed flowers page (Garden → Keepsakes). It never grows with absence. A 7–13 day break is
 *   a weekly rhythm, not a lapse: Week in bloom shows as well (WeekCard.tsx), celebrating the days you did come.
 * - 14+ days: a "fresh start" card (the fresh-start effect) — keep the plan, take a gentle week (tiny versions first,
 *   a one-step Sunbeam for 7 days), or pick one fresh habit — at most once every 30 days; otherwise the path above.
 * Never shown in the first-run tour, during cinematics, or in Little Sprouts (Home only). No mention of time away.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { Gift, Leaf, Sprout } from 'lucide-react';
import { Button, Dialog, haptic, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { useProfile } from '@/stores/profileStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { todayKey } from '@/game/services/progression';
import { usePresence } from '@/game/services/presence';
import { nextPressedFlower, type PressedFlowerId } from '@/game/rules/pressedFlowers';
import { returnKind, welcomeGiftDue } from '@/features/memories/recap';
import { addDays, diffDays } from '@/utils/time';
import { sound } from '@/sound/soundEngine';
import { usePetLine } from './ThoughtBubble';
import { RETURN_LINES } from './lines/returns';
// moment batch: one celebration at a time
import { useCelebrationTurn } from './moments/sequence';

/** The wave and its line (900 ms in, then the line's 4.2 s) hold the stage this long (moment batch). */
const WAVE_AND_LINE_MS = 5200;

/** The opened gift (the flower's drawing, name and note), fetched when a gift is about to show (FlowerGift.tsx). */
const flowerGift = lazyModule(() => import('./FlowerGift'));

function FlowerArt({ id }: { id: string }) {
  const m = flowerGift.use();
  return m ? <m.PressedFlowerArt id={id} size={56} /> : null;
}

type Moment = { gap: number; gift: boolean; fresh: boolean; day: string };

/** Press the welcome flower (once for that day) and say the visit is answered. Returns the flower, or null. */
function giveGift(m: Moment): PressedFlowerId | null {
  const profile = useProfile.getState();
  profile.set({ lastActiveDay: m.day, ...(m.fresh ? { freshStartOn: m.day } : {}) }); // answered: today counts
  if (!m.gift) return null;
  profile.set({ welcomedOn: m.day });
  const id = profile.pressFlower(m.day);
  if (useProfile.getState().pressedFlowers.filter((f) => f.id === id).length === 1) gameEvents.emit('moment:shown', { kind: 'first-time' });
  sound.play('garden_unlock');
  haptic('success');
  return id;
}

export function WelcomeBack() {
  const navigate = useNavigate();
  const onboarded = useProfile((s) => s.onboarded);
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const displayName = useProfile((s) => s.displayName);
  const pressedSoFar = useProfile((s) => s.pressedFlowers.length);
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
    const kind = returnKind(gap, today, p.freshStartOn);
    const gift = welcomeGiftDue(gap, today, p.welcomedOn);
    if (last !== today && !gift && kind !== 'fresh') p.set({ lastActiveDay: today });
    if (kind === 'none') return;
    setMoment((m) => (m && m.day === today ? m : { gap, gift, fresh: kind === 'fresh', day: today }));
  }, [onboarded, tutorialDone, wake]);

  // The companion notices you (after any cinematic has finished); the gift's art is fetched meanwhile. (The ledger
  // keeps one yes/no a day, so telling it again is harmless.) Moment batch: on its turn in the one order of
  // celebrations (moments/sequence.ts), holding the stage for its wave and line.
  const ready = useCelebrationTurn('welcome', !!moment && !cinematic, WAVE_AND_LINE_MS);
  useEffect(() => {
    if (!ready || !moment) return;
    if (moment.gift) void flowerGift.load();
    gameEvents.emit('moment:shown', { kind: moment.fresh ? 'fresh-start' : 'welcome-back' });
    const t = window.setTimeout(() => {
      trigger('wave');
      say(RETURN_LINES[moment.gap % RETURN_LINES.length]!);
    }, 900);
    return () => window.clearTimeout(t);
  }, [ready, moment, trigger, say]);

  if (!ready || !moment) return null;

  // A break (or a fresh start already offered this month): the gift card at the top of today's steps, or nothing
  // but the wave when this week's gift was already given. It sits in the Today sheet's flow (TodayPanel /
  // SimplifiedToday leave a slot for it), so it never covers the next step on phones or hides under the nav dock.
  if (!moment.fresh) {
    if (!moment.gift) return null;
    const card = <GiftCard key={moment.day} moment={moment} petName={petName} displayName={displayName} onDone={() => setMoment(null)} />;
    // (read at render: the slot is already on the page by the time this moment exists — it starts in an effect)
    const slot = typeof document === 'undefined' ? null : document.getElementById('tc-today-notice');
    return slot ? createPortal(card, slot) : card;
  }

  // A long break: a fresh start, with no mention of how long it's been. Its gift is pressed when it's answered.
  const flower = nextPressedFlower(pressedSoFar);
  const close = (after?: () => void) => {
    giveGift(moment);
    setMoment(null);
    after?.();
  };
  return (
    <Dialog open onClose={() => close()} title={`A fresh start${displayName ? `, ${displayName}` : ''}?`}>
      {moment.gift && (
        <span className="float-right -mt-1 -mr-1 ml-2 grid size-16 place-items-center rounded-2xl bg-[#fbf3e1] ring-1 ring-[#efdcb0] dark:bg-[#2c3a2e] dark:ring-[#3c4e3f]">
          <FlowerArt id={flower} />
        </span>
      )}
      <p>
        {petName} is glad you’re here{moment.gift ? ' and pressed a flower for your book' : ''}. How would you like to begin?
      </p>
      <div className="mt-4 flex clear-both flex-col gap-2">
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

/** The welcome gift in the Today sheet: "Open" presses the flower and the card shows it (FlowerGift), kept until closed. */
function GiftCard({ moment, petName, displayName, onDone }: { moment: Moment; petName: string; displayName: string; onDone: () => void }) {
  const [flower, setFlower] = useState<PressedFlowerId | null>(null);
  const m = flowerGift.use();
  if (flower) return m ? <m.FlowerGift id={flower} onClose={onDone} /> : null;
  return (
    <div className="card-soft pointer-events-auto flex items-center gap-2.5 p-2.5 pl-3" role="status">
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#fff1c9] text-[#b07a1f] dark:bg-[#3a3320] dark:text-[#ffe08a]">
        <Gift size={21} />
      </span>
      <p className="min-w-0 flex-1 text-[0.84rem] leading-snug font-semibold text-ink">
        Welcome back{displayName ? `, ${displayName}` : ''}! {petName} pressed a flower for you.
      </p>
      <Button size="sm" onClick={() => setFlower(giveGift(moment))}>
        Open
      </Button>
    </div>
  );
}
