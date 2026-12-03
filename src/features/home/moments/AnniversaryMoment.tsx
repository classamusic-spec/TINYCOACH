/**
 * Anniversaries: 50, 100, 200 and 365 days together (the hatch day is day 1, the count the companion's memory lines
 * use). Each one once (`tc.moments.v1`), on the first visit on or after the day; coming back past several shows only
 * the latest. A small card with the drawn rosette and the companion's portrait, and a line. On the day itself the
 * line is the companion's own memory line (petLines.ts MEMORY_MILESTONES), said once: if the morning greeting
 * already said it, the card comes without repeating it.
 */
import { useState } from 'react';
import { AnniversaryRosette } from '@/design-system/stickers/momentsArt';
import { gameEvents } from '@/game/core/events';
import { daysTogether, dueAnniversary } from '@/game/rules/moments';
import { useMoments } from '@/stores/momentsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { dateKey } from '@/utils/time';
import { ANNIVERSARY_COPY } from '@/features/home/lines/moments';
import { useWhenCalm } from './calm';
import { host } from './host';

/** The local day the companion hatched (its first form), or null. */
export function hatchDayKey(): string | null {
  const p = useProgress.getState();
  const at = p.hatched ? Date.parse(p.evolutionHistory[0]?.at ?? '') : NaN;
  if (!Number.isFinite(at)) return null;
  const s = useSettings.getState();
  return dateKey(new Date(at), s.timeZone, s.dayStartHour);
}

/** The line for anniversary `n` on day `days`: the memory line on the day itself (null if just said), else ours. */
export function anniversaryLine(n: number, days: number): string | null {
  const h = host();
  const memory = days === n ? h.MEMORY_MILESTONES[n] : undefined;
  if (memory) return h.recentLines().includes(memory) ? null : h.pickLine([memory]);
  return ANNIVERSARY_COPY[n]?.line ?? null;
}

export function AnniversaryCard({ days, onClose }: { days: number | null; onClose: () => void }) {
  const { Button, Dialog, StagePortrait, useNavigate } = host();
  const navigate = useNavigate();
  const pet = useProfile((s) => s.petName) || 'Mallow';
  const stage = useProgress((s) => s.stage);
  const copy = days ? ANNIVERSARY_COPY[days] : undefined;
  return (
    <Dialog
      open={!!copy}
      onClose={onClose}
      title={copy?.title ?? ''}
      actions={
        <>
          <Button block onClick={onClose} sfx="ui_tap_confirm">
            Thank you, {pet}
          </Button>
          <Button
            block
            variant="soft"
            onClick={() => {
              onClose();
              navigate('/memories?tab=year');
            }}
          >
            See our year
          </Button>
        </>
      }
    >
      {copy && days && (
        <>
          <div className="mt-1 mb-3 flex items-center justify-center gap-1 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#fffdf5,#fbeed2)] py-3 ring-1 ring-[#efdcb0] dark:bg-[radial-gradient(circle_at_50%_40%,#35503d,#22382a)] dark:ring-[#3c4e3f]">
            <StagePortrait stage={Math.max(1, stage)} size={84} />
            <AnniversaryRosette days={days} size={84} title={copy.title} />
          </div>
          <p>{copy.body.replace('{pet}', pet)}</p>
        </>
      )}
    </Dialog>
  );
}

export function AnniversaryMoment() {
  const seen = useMoments((s) => s.anniversaries);
  // (re-read when the progress changes: a hatch, an evolution)
  useProgress((s) => s.evolutionHistory);
  const days = daysTogether(host().todayKey(), hatchDayKey());
  const due = dueAnniversary(days, seen);
  const [shown, setShown] = useState<number | null>(null);
  useWhenCalm(
    due !== null && shown === null,
    () => {
      if (due === null || days === null) return;
      useMoments.getState().markAnniversary(due);
      gameEvents.emit('moment:shown', { kind: 'first-time' });
      setShown(due);
      sound.play('success_soft_chime');
      host().haptic('success');
      const line = anniversaryLine(due, days);
      if (line) host().usePetLineStore.getState().say(line);
    },
    { afterMs: 2000, settleMs: 1400, gate: 'anniversary', seq: 'anniversary' }, // calm: fewer surprises waits for "Show me" (moment batch: its turn)
  );
  return <AnniversaryCard days={shown} onClose={() => setShown(null)} />;
}
