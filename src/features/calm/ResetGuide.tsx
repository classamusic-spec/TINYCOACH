/**
 * A short guided reset (the sensory check-in's "Do it now", or a reset added to today), 2 minutes at most:
 * the idea in plain words and a visual — a slow breathing circle around the companion (4 s in, 6 s out) or a quiet
 * ring that fills. The time is a tool, never a deadline: "Done for now" is always there (nothing is lost by
 * stopping), and when the ring is full it offers "Add 1 minute" or "Done for now". No countdown numbers.
 * "Dim the screen" turns on low stimulation and the dark theme for this session and says so, with an Undo.
 * Reduced motion: the circle stays still and only its words change (a fade).
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Button, Dialog } from '@/design-system';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useReduceMotion } from '@/features/home/ExpeditionCard';
import { sound } from '@/sound/soundEngine';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import type { ResetId } from '@/stores/prefsStore';
import { BREATH_IN_MS, BREATH_OUT_MS, breathAt, ideaTitle, RESETS } from './senses';

const TICK_MS = 250;

export const GUIDE_COPY = {
  done: 'Done for now',
  more: 'Add 1 minute',
  finished: (minutes: string) => `That was ${minutes}. Well done for taking a break.`,
  dimmed: 'The dark theme and Low stimulation are on until you close the app.',
  undoDim: 'Undo',
  undone: 'Your usual look is back.',
  in: 'Breathe in',
  out: 'Breathe out',
} as const;

/** "30 seconds", "1 minute", "2 minutes". */
export function spoken(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const m = Math.round(seconds / 60);
  return m === 1 ? '1 minute' : `${m} minutes`;
}

export function ResetGuide({ idea: ideaId, onClose }: { idea: ResetId | null; onClose: (finished: boolean) => void }) {
  const idea = ideaId ? RESETS[ideaId] : null;
  const pet = useProfile((s) => s.petName) || 'Mallow';
  return (
    <Dialog open={!!idea} onClose={() => onClose(false)} title={idea ? ideaTitle(idea, pet) : ''}>
      {idea && <GuideBody key={idea.id} ideaId={idea.id} onClose={onClose} />}
    </Dialog>
  );
}

function GuideBody({ ideaId, onClose }: { ideaId: ResetId; onClose: (finished: boolean) => void }) {
  const idea = RESETS[ideaId];
  const reduce = useReduceMotion();
  const stage = useProgress((s) => s.stage);
  const sessionDim = useSettings((s) => s.sessionDim);
  const [total, setTotal] = useState(idea.seconds * 1000);
  const [elapsed, setElapsed] = useState(0);
  const [undone, setUndone] = useState(false);
  // the first breath grows from small: the circle is armed a frame after it appears
  const [armed, setArmed] = useState(false);
  const started = useRef(Date.now());
  const finished = elapsed >= total;
  useEffect(() => {
    const r = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(r);
  }, []);

  // "Dim the screen": dimmed for this session as the guide opens (Undo is in the guide).
  useEffect(() => {
    if (ideaId === 'dim' && !useSettings.getState().sessionDim) useSettings.getState().dimForSession();
  }, [ideaId]);

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => setElapsed(Date.now() - started.current), TICK_MS);
    return () => window.clearInterval(t);
  }, [finished]);
  // a soft chime when the ring is full (never a loud or sudden sound)
  const chimed = useRef(false);
  useEffect(() => {
    if (finished && !chimed.current) {
      chimed.current = true;
      sound.play('ambient_soft_chime');
    }
  }, [finished]);

  const breath = breathAt(elapsed);
  const progress = Math.min(1, elapsed / total);
  const R = 92;
  const C = 2 * Math.PI * R;
  const grow = idea.breathe && !finished && !reduce;
  const scale = grow ? (armed && breath.phase === 'in' ? 1 : 0.72) : 0.86;
  const words = finished || !idea.breathe ? '' : breath.phase === 'in' ? GUIDE_COPY.in : GUIDE_COPY.out;

  return (
    <div data-testid="reset-guide">
      <p className="text-ink">{idea.guide}</p>
      <div className="relative mx-auto mt-4 grid size-[13.5rem] place-items-center" aria-hidden>
        <svg viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90">
          <circle cx="100" cy="100" r={R} fill="none" strokeWidth="6" className="stroke-surface-3" />
          <circle
            cx="100"
            cy="100"
            r={R}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
            className="stroke-[#6fae7c] transition-[stroke-dashoffset] duration-300 ease-linear dark:stroke-[#9fd4a8] hc:stroke-ink"
          />
        </svg>
        <span
          className={clsx(
            'grid size-40 place-items-center rounded-full bg-[radial-gradient(circle_at_50%_45%,#f3fbe9,#d9efd0)] ring-1 ring-[#c4e3c0] dark:bg-[radial-gradient(circle_at_50%_45%,#2c4634,#1f3326)] dark:ring-[#3a5a43] hc:ring-2 hc:ring-ink',
            reduce && 'transition-opacity duration-700',
          )}
          style={{
            transform: `scale(${scale})`,
            transition: grow ? `transform ${breath.phase === 'in' ? BREATH_IN_MS : BREATH_OUT_MS}ms ease-in-out` : undefined,
            opacity: reduce && idea.breathe && !finished ? (breath.phase === 'in' ? 1 : 0.75) : 1,
          }}
        >
          <StagePortrait stage={Math.max(1, stage)} size={88} />
        </span>
      </div>
      <p className="mt-3 min-h-[1.6em] text-center font-display text-xl font-semibold text-ink" aria-hidden>
        {words}
      </p>
      {/* (said once the ring is full; the guide's words above are read as the dialog opens) */}
      <p className="mt-1 text-center font-semibold text-ink empty:hidden" role="status">
        {finished ? GUIDE_COPY.finished(spoken(Math.round(total / 1000))) : ''}
      </p>
      {ideaId === 'dim' && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-surface-2 p-3 text-sm font-semibold text-ink">
          <p className="min-w-0 flex-1">{sessionDim || !undone ? GUIDE_COPY.dimmed : GUIDE_COPY.undone}</p>
          {sessionDim && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                useSettings.getState().undoDim();
                setUndone(true);
              }}
            >
              {GUIDE_COPY.undoDim}
            </Button>
          )}
        </div>
      )}
      <div className="mt-5 flex flex-col gap-2">
        {finished && (
          <Button
            block
            variant="secondary"
            onClick={() => {
              setTotal((t) => t + 60_000);
              chimed.current = false;
            }}
          >
            {GUIDE_COPY.more}
          </Button>
        )}
        <Button block variant={finished ? 'primary' : 'ghost'} onClick={() => onClose(finished)} data-autofocus>
          {GUIDE_COPY.done}
        </Button>
      </div>
    </div>
  );
}
