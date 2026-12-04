/**
 * Calm mode's notes in the Today sheet (`#tc-today-notice`, beside the gift card and the mailbox note):
 *
 * - **Fewer surprises**: "Mallow has 2 things to show you." · Show me / Later. "Show me" opens one waiting moment;
 *   when it has shown, the note comes back with what's left (nothing opens the next one by itself). "Later" rests the
 *   note until the next visit; nothing is lost. Moments that need Mallow awake wait while it sleeps (momentGate.ts).
 * - **An evolution**: "Mallow is ready to grow. Watch now?" · Watch now / Later. It plays only when asked.
 * - **Reset ideas added to today** from the sensory check-in: "From your check-in" · Do it now / Remove. Only today's
 *   show; a reset finished from here leaves the list.
 *
 * Loaded lazily by CalmNotesSlot.tsx. Every note sits in the sheet's flow (never over the next step), says exactly
 * what will happen, and waits for the person.
 */
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { Button } from '@/design-system';
import { UiArt, type UiSticker } from '@/design-system/stickers/ui';
import { useStage } from '@/game/scene/stageStore';
import { todayKey } from '@/game/services/progression';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { ideasFor, usePrefs, type ResetId } from '@/stores/prefsStore';
import { useSettings } from '@/stores/settingsStore';
import { needsCompanion, restUntilNextVisit, showNext, useMomentGate, watchEvolution } from './momentGate';
import { TODAY_REST_EVENT } from '@/features/focus/todayTools';
import { ResetGuide } from './ResetGuide';
import { ideaTitle, RESETS, SENSE_COPY } from './senses';

/** Narrow phones: a little less padding on the note's buttons, so the words get two lines, not three. */
const TIGHT = 'max-[420px]:px-3';

/** The waiting list has to hold this long before the note appears (moments load one after another). */
const SETTLE_MS = 1200;

export const NOTE_COPY = {
  things: (name: string, n: number) => `${name} has ${n === 1 ? '1 thing' : `${n} things`} to show you.`,
  showMe: 'Show me',
  /** (b7 morning) when the next thing waiting is the morning reveal */
  showChanged: 'Show me what changed',
  later: 'Later',
  grow: (name: string) => `${name} is ready to grow. Watch now?`,
  watch: 'Watch now',
  starting: 'Starting now…',
} as const;

export interface CalmNotesProps {
  /** Mallow is asleep (moments with a line and a reaction wait for it to wake). */
  asleep: boolean;
  /** The 3D world is on screen (a visitor's hello needs it). */
  world: boolean;
  /** `usePresence().wake`: "Later" lasts until it moves on (the next visit). */
  wake: number;
}

/** The Today sheet's slot (TodayPanel and SimplifiedToday both render it; switching views replaces it). */
function useTodayNoticeSlot(): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = document.getElementById('tc-today-notice');
    if (el !== slot) setSlot(el);
  });
  return slot;
}

export function CalmNotes({ asleep, world, wake }: CalmNotesProps) {
  const slot = useTodayNoticeSlot();
  const fewer = useSettings((s) => s.calm?.fewerSurprises ?? false);
  const name = useProfile((s) => s.petName) || 'Mallow';
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const pending = useProgress((s) => s.pendingEvolution !== null && s.hatched);
  const cinematic = useStage((s) => !!s.cinematic);
  const { waiting, turn, restingAt, watch } = useMomentGate();
  const day = todayKey();
  const ideas = usePrefs((s) => ideasFor(s, day));
  const [guide, setGuide] = useState<ResetId | null>(null);

  const eligible = (id: string) => !needsCompanion(id) || (!asleep && (id !== 'visitor' || world));
  const shown = waiting.filter(eligible);
  const count = shown.length;
  const resting = restingAt === wake;
  const settled = useSettled(count > 0);
  const calmOk = fewer && tutorialDone && !cinematic && !resting;
  const showGrow = calmOk && pending;
  // (an evolution on its way holds every other moment back: its note comes first)
  const showThings = calmOk && !pending && settled && count > 0 && turn === null;

  if (!slot || (!showGrow && !showThings && ideas.length === 0 && guide === null)) return null;
  return createPortal(
    <>
      {showGrow && (
        <Note
          art="sparkles"
          testId="calm-grow-note"
          text={watch ? NOTE_COPY.starting : NOTE_COPY.grow(name)}
          actions={
            watch ? null : (
              <>
                <Button size="sm" className={TIGHT} variant="ghost" onClick={() => restUntilNextVisit(wake)}>
                  {NOTE_COPY.later}
                </Button>
                <Button size="sm" className={TIGHT} onClick={() => watchEvolution()}>
                  {NOTE_COPY.watch}
                </Button>
              </>
            )
          }
        />
      )}
      {showThings && (
        <Note
          compact
          art="gift"
          testId="calm-note"
          text={NOTE_COPY.things(name, count)}
          actions={
            <>
              <Button size="sm" className={TIGHT} variant="ghost" onClick={() => restUntilNextVisit(wake)}>
                {NOTE_COPY.later}
              </Button>
              <Button size="sm" className={TIGHT} onClick={() => showMe(eligible)}>
                {shown[0] === 'morning' ? NOTE_COPY.showChanged : NOTE_COPY.showMe}
              </Button>
            </>
          }
        />
      )}
      {ideas.map((id) => (
        <Note
          key={id}
          art="leaf"
          testId="calm-reset-note"
          kicker={SENSE_COPY.todayKicker}
          text={ideaTitle(RESETS[id], name)}
          actions={
            <>
              <Button size="sm" className={TIGHT} variant="ghost" onClick={() => usePrefs.getState().removeFromToday(id, day)}>
                {SENSE_COPY.remove}
              </Button>
              <Button size="sm" className={TIGHT} onClick={() => setGuide(id)}>
                {SENSE_COPY.doNow}
              </Button>
            </>
          }
        />
      ))}
      <ResetGuide
        idea={guide}
        onClose={(finished) => {
          if (finished && guide) usePrefs.getState().removeFromToday(guide, day);
          setGuide(null);
        }}
      />
    </>,
    slot,
  );
}

/**
 * "Show me": the first waiting moment gets its turn. (b7 fix-layout) One that plays on the island — the morning reveal, a
 * visitor's hello, a season's beat (`needsCompanion`) — rests the open Today sheet first, as "Show me"'s spotlights do,
 * so it isn't played behind it; the reveal waits for the sheet to be out of the way (moments/MorningReveal.tsx).
 */
function showMe(eligible: (id: string) => boolean): void {
  const id = showNext(eligible);
  if (id && needsCompanion(id)) window.dispatchEvent(new Event(TODAY_REST_EVENT));
}

/** True once `on` has held for SETTLE_MS (false again as soon as it's off). */
function useSettled(on: boolean): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!on) {
      setSettled(false);
      return;
    }
    const t = window.setTimeout(() => setSettled(true), SETTLE_MS);
    return () => window.clearTimeout(t);
  }, [on]);
  return on && settled;
}

/**
 * One note. A short one (`compact`: what's waiting) is one row like the sheet's other notes (the mailbox, the gift), so
 * the next step stays in view; longer words keep room for two lines and the buttons move under them when needed (a
 * long name, larger text, a narrow phone).
 */
function Note({ art, text, kicker, actions, testId, compact = false }: { art: UiSticker; text: string; kicker?: string; actions: ReactNode; testId: string; compact?: boolean }) {
  return (
    <div
      className="card-soft pointer-events-auto flex flex-wrap items-center gap-x-2.5 gap-y-1.5 p-2.5 pl-3 not-first:mt-2 not-last:mb-2"
      role="status"
      data-testid={testId}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#eef6e4] dark:bg-[#263a2c]" aria-hidden>
        <UiArt name={art} size={30} />
      </span>
      <p className={clsx('flex-1 text-[0.84rem] leading-snug font-semibold text-ink', compact ? 'min-w-[6.5rem]' : 'min-w-[11rem]')}>
        {kicker && <span className="block text-[0.7rem] font-extrabold tracking-wider text-ink-soft uppercase">{kicker}</span>}
        {text}
      </p>
      {actions && <div className="ml-auto flex shrink-0 gap-1.5">{actions}</div>}
    </div>
  );
}
