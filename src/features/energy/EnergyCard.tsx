/**
 * "How’s your energy today?" (batch b7, energy): one tap — Low, Okay or Good, each with its drawn sticker — in a small
 * card. Home asks once on the first calm open of a day (EnergyMoment.tsx, `mode: 'ask'`, with "Skip for today");
 * Today's header chip opens the same card to set or change the answer (EnergyChip.tsx, `mode: 'change'`). Its own
 * lazy chunk: it loads when the question is due or the chip is tapped, never with the first load.
 *
 * - The answer is saved at once (stores/energyStore.ts), and Mallow says one line about it as the card leaves
 *   (lines/energy.ts), in its own voice: "I am slow today too. I am sorting pebbles." on a low day. The line holds the
 *   day's one order of celebrations while it shows (b7 audit: moments/sequence.ts), so the next turn never lands on it.
 *   Escape, the scrim or "Skip for today" leave no answer.
 * - **Good:** as usual, plus one gentle offer, once a day and never more: one of today's bonus quests (when the bonus
 *   quests are shown and not hidden), with "Show it in Today" or "Not now". (b7 audit: it used to say "Done", which
 *   counted a quest nobody had done yet.) "Show it in Today" opens Today's Bonus quests with it in view and its check
 *   in reach; like every bonus quest (features/quests/BonusQuests.tsx), it counts only once it is checked there.
 * Interface copy (plain, literal); Mallow's line follows docs/design/VOICE.md. On Home it's one of Home's cards (it
 * rests at the bottom and the island stays in view above it).
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Button, Dialog, focusQuietly, haptic } from '@/design-system';
import { EnergySticker } from '@/design-system/stickers/energy';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { questById, type Quest } from '@/game/rules/questPool';
import { questsFor } from '@/game/rules/quests';
import { questDone } from '@/game/services/quests';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { energyLine } from '@/features/home/lines/energy';
import { TODAY_OPEN_EVENT } from '@/features/home/homeLayout';
import { claimCelebration } from '@/features/home/moments/sequence';
import { isUnlocked } from '@/features/disclosure/unlocks';
import { sound } from '@/sound/soundEngine';
import { energyOn, useEnergy, type Energy } from '@/stores/energyStore';
import { useProgress } from '@/stores/progressStore';
import { useQuests } from '@/stores/questStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import type { DateKey } from '@/utils/time';
import { answerEnergy, ENERGIES, ENERGY_WORDS, markOffered } from './actions';

export type EnergyCardMode = 'ask' | 'change';

/** Mallow's line waits for the card to leave (its exit is ~0.2 s), so it never shows under the scrim. */
export const LINE_AFTER_MS = 450;
/** How long the line shows (ms): a reply's usual time (ThoughtBubble.tsx). */
export const LINE_MS = 4200;

/** While the line is up, its claim is renewed this often (ms), for at most HOLD_MAX_MS. */
const HOLD_EVERY_MS = 250;
const HOLD_MAX_MS = 20_000;

/**
 * Mallow's line about the answer, as the card leaves. (b7 audit) A reply like this celebrates, so it holds the day's one
 * order of celebrations while it shows (moments/sequence.ts `claimCelebration`): the next turn (a visitor's hello, the
 * day's bag) waits for the line and the calm gap after it, instead of landing on it a second in. The claim is renewed
 * for as long as the line is up, so a line that waits behind a toast (its time paused) still holds its place.
 */
function sayLater(line: string): void {
  claimCelebration('energy', LINE_AFTER_MS + LINE_MS);
  window.setTimeout(() => {
    const lines = usePetLineStore;
    lines.getState().say(line, LINE_MS);
    const said = lines.getState().id;
    const until = Date.now() + HOLD_MAX_MS;
    const hold = () => {
      const s = lines.getState();
      if (s.id !== said || !s.text || Date.now() > until) return;
      claimCelebration('energy', HOLD_EVERY_MS + 100);
      window.setTimeout(hold, HOLD_EVERY_MS);
    };
    claimCelebration('energy', LINE_MS);
    window.setTimeout(hold, HOLD_EVERY_MS);
  }, LINE_AFTER_MS);
}

/** "Show it in Today": the quest's check is looked for from this long after the card leaves (the sheet opens
 * meanwhile), every FIND_EVERY_MS for up to FIND_FOR_MS more. */
const FIND_AFTER_MS = 400;
const FIND_EVERY_MS = 150;
const FIND_FOR_MS = 3000;

/** The element is on screen, inside the list that scrolls it (Today's sheet or panel) if there is one. */
function inView(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const box = el.closest('#tc-today-scroll')?.getBoundingClientRect();
  return r.height > 0 && r.top >= Math.max(0, box?.top ?? 0) && r.bottom <= Math.min(window.innerHeight, box?.bottom ?? window.innerHeight);
}

/**
 * "Show it in Today" (b7 audit): Today's Bonus quests open with the offered quest in view and its check in reach (focus
 * moves to it, quietly unless the keyboard is in use). Nothing is credited here: like every bonus quest, it counts once
 * the person checks it off there (features/quests/BonusQuests.tsx). On phones the sheet comes back from resting under
 * the card, and Home brings its list back to where it was as it opens (sheetRest.ts), so the quest is kept in view
 * until it has stayed there (or FIND_FOR_MS has passed).
 */
export function showQuestInToday(q: Quest): void {
  useQuests.getState().setOpen(true);
  // phones: the Today sheet opens (the bonus quests are at the end of its list, past the resting peek); wide screens
  // show the list beside the island already
  if (window.innerWidth < 1024) window.dispatchEvent(new Event(TODAY_OPEN_EVENT));
  const label = `Mark done: ${q.text}`;
  const until = Date.now() + FIND_AFTER_MS + FIND_FOR_MS;
  let focused = false;
  let still = 0;
  const look = () => {
    const check = [...document.querySelectorAll<HTMLElement>('button[aria-label]')].find((b) => b.getAttribute('aria-label') === label);
    if (check) {
      if (!focused) {
        focusQuietly(check, { preventScroll: true });
        focused = true;
      }
      if (!inView(check)) {
        still = 0;
        check.scrollIntoView({ block: 'center', behavior: prefersReducedMotion(useSettings.getState().motion) ? 'auto' : 'smooth' });
      } else if ((still += 1) >= 3) return;
    }
    if (Date.now() < until) window.setTimeout(look, FIND_EVERY_MS);
  };
  window.setTimeout(look, FIND_AFTER_MS);
}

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
  const showRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) setOffer(null);
  }, [open]);
  // the offer replaces the three answers: focus moves to its first choice (quietly: no ring unless the keyboard is in use)
  useEffect(() => {
    if (offer) focusQuietly(showRef.current);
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

  // (b7 audit) the quest is shown where it is done, never counted here
  const showIt = (q: Quest) => {
    onClose();
    sayLater(energyLine('good'));
    showQuestInToday(q);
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
            <Button ref={showRef} block onClick={() => showIt(offer)}>
              Show it in Today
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
