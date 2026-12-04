/**
 * "How’s your energy today?" (batch b7, energy): one tap — Low, Okay or Good, each with its drawn sticker — in a small
 * card. Home asks once on the first calm open of a day (EnergyMoment.tsx, `mode: 'ask'`, with "Skip for today");
 * Today's header chip opens the same card to set or change the answer (EnergyChip.tsx, `mode: 'change'`). Its own
 * lazy chunk: it loads when the question is due or the chip is tapped, never with the first load.
 *
 * - The answer is saved at once (stores/energyStore.ts), and Mallow says one line about it as the card leaves
 *   (lines/energy.ts): "Small is enough today." on a low day. Escape, the scrim or "Skip for today" leave no answer.
 * - **Good:** as usual, plus one gentle offer, once a day and never more: one of today's bonus quests (when the bonus
 *   quests are shown and not hidden), with Done or Not now. Done is the bonus quest's own tiny step
 *   (game/services/quests.ts), with the card's toast and Undo.
 * Interface copy (plain, literal); Mallow's line follows docs/design/VOICE.md. On Home it's one of Home's cards (it
 * rests at the bottom and the island stays in view above it).
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Button, Dialog, focusQuietly, haptic, toast } from '@/design-system';
import { EnergySticker } from '@/design-system/stickers/energy';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { QUEST_XP } from '@/game/rules/economy';
import { questById, type Quest } from '@/game/rules/questPool';
import { questsFor } from '@/game/rules/quests';
import { completeQuest, questDone, undoQuest } from '@/game/services/quests';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { energyLine } from '@/features/home/lines/energy';
import { questLine } from '@/features/home/lines/tasks';
import { isUnlocked } from '@/features/disclosure/unlocks';
import { sound } from '@/sound/soundEngine';
import { energyOn, useEnergy, type Energy } from '@/stores/energyStore';
import { useProgress } from '@/stores/progressStore';
import { useQuests } from '@/stores/questStore';
import { useSettings } from '@/stores/settingsStore';
import type { DateKey } from '@/utils/time';
import { answerEnergy, ENERGIES, ENERGY_WORDS, markOffered } from './actions';

export type EnergyCardMode = 'ask' | 'change';

/** Mallow's line waits for the card to leave (its exit is ~0.2 s), so it never shows under the scrim. */
const LINE_AFTER_MS = 450;

const sayLater = (line: string) => window.setTimeout(() => usePetLineStore.getState().say(line), LINE_AFTER_MS);

/** A good day's one offer: the first of today's bonus quests not done yet, if the bonus quests are shown and kept. */
export function goodDayOffer(day: DateKey): Quest | null {
  const e = useEnergy.getState();
  if (e.offered !== null && e.offered >= day) return null;
  if (!isUnlocked('quests')) return null;
  const q = useQuests.getState();
  if (q.hidden) return null;
  const ids = questsFor({ day: q.day, slots: q.slots }, useProgress.getState().deckSeed, day);
  const id = ids.find((x) => !questDone(x, day));
  return id ? (questById(id) ?? null) : null;
}

export function EnergyCard({ day, mode, open, onClose }: { day: DateKey; mode: EnergyCardMode; open: boolean; onClose: () => void }) {
  const current = useEnergy((s) => s.days[day] ?? null);
  const [offer, setOffer] = useState<Quest | null>(null);
  const doneRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) setOffer(null);
  }, [open]);
  // the offer replaces the three answers: focus moves to its first choice (quietly: no ring unless the keyboard is in use)
  useEffect(() => {
    if (offer) focusQuietly(doneRef.current);
  }, [offer]);

  const choose = (energy: Energy) => {
    const before = energyOn(day);
    answerEnergy(day, energy);
    sound.play('ui_tap_confirm');
    haptic('light');
    const extra = energy === 'good' ? goodDayOffer(day) : null;
    if (extra) {
      markOffered(day);
      setOffer(extra);
      return;
    }
    onClose();
    if (before !== energy) sayLater(energyLine(energy));
  };

  const doQuest = (q: Quest) => {
    onClose();
    if (!completeQuest(q.id, day)) return;
    sound.play(useSettings.getState().calm?.lowStim ? 'ui_toggle_on' : 'success_soft_chime');
    haptic('success');
    sayLater(questLine());
    toast({
      title: `+${QUEST_XP} XP · Bonus quest done`,
      body: q.text,
      icon: habitToastIcon(q.emoji),
      actionLabel: 'Undo',
      onAction: () => {
        if (undoQuest(q.id, day)) sound.play('habit_undo');
      },
    });
  };

  const notNow = () => {
    onClose();
    sayLater(energyLine('good'));
  };

  if (offer) {
    return (
      <Dialog
        open={open}
        onClose={notNow}
        title="One extra, if you like"
        actions={
          <>
            <Button ref={doneRef} block onClick={() => doQuest(offer)} sfx={false}>
              Done
            </Button>
            <Button block variant="ghost" onClick={notNow}>
              Not now
            </Button>
          </>
        }
      >
        <div data-testid="energy-offer">
          <p>A good day. Here’s one bonus quest, about a minute:</p>
          <div className="mt-3 flex items-center gap-2.5 rounded-[1.1rem] bg-[linear-gradient(160deg,#fff8e3,#fdf0cc)] px-3 py-2.5 ring-1 ring-[#f1dc9f] dark:bg-[linear-gradient(160deg,#322b17,#282213)] dark:ring-[#4d4220] hc:ring-2 hc:ring-ink">
            <HabitIcon emoji={offer.emoji} size={34} />
            <p className="min-w-0 flex-1 text-[0.95rem] leading-snug font-semibold text-ink">{offer.text}</p>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="How’s your energy today?"
      actions={
        <Button block variant="ghost" onClick={onClose}>
          {mode === 'ask' ? 'Skip for today' : 'Close'}
        </Button>
      }
    >
      <div data-testid="energy-card">
        <p>On a low day, the tiny versions become today’s tasks.</p>
        <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Your energy today">
          {ENERGIES.map((e) => {
            const on = current === e;
            return (
              <button
                key={e}
                type="button"
                aria-pressed={on}
                aria-label={`${ENERGY_WORDS[e]} energy`}
                onClick={() => choose(e)}
                className={clsx(
                  'flex min-h-11 flex-col items-center gap-1 rounded-[1.25rem] px-1 pt-2.5 pb-2 font-display text-[1.02rem] font-semibold text-ink transition active:scale-[0.97]',
                  on
                    ? 'bg-[#e9f6da] ring-2 ring-[#5f9e3e] dark:bg-[#22392a] dark:ring-lime hc:ring-ink'
                    : 'bg-surface-2 ring-1 ring-line hover:bg-surface-3 dark:bg-surface-3',
                )}
              >
                <EnergySticker energy={e} size={52} />
                {ENERGY_WORDS[e]}
              </button>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}
