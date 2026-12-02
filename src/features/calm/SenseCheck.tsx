/**
 * The sensory check-in (calm batch): after a mood check-in, an optional second question, "How is it around you right
 * now?". The answer is saved with that mood entry as a plain fact, on this device (moodStore `sense`); "Skip" leaves
 * the entry as it is. "Too loud", "Too bright" or "Too busy" offer one or two resets, each with "Do it now" (a short
 * guided reset, ResetGuide) and "Add to today" (a note in Home's Today list for the rest of the day).
 */
import { useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Button } from '@/design-system';
import { todayKey } from '@/game/services/progression';
import { sound } from '@/sound/soundEngine';
import { useMood, type MoodSense } from '@/stores/moodStore';
import { ideasFor, usePrefs, type ResetId } from '@/stores/prefsStore';
import { useProfile } from '@/stores/profileStore';
import { ResetGuide } from './ResetGuide';
import { IDEAS_FOR, ideaTitle, RESETS, SENSE_COPY as COPY, SENSES } from './senses';

export function SenseCheck({ entryId }: { entryId: string }) {
  const saved = useMood((s) => s.entries.find((e) => e.id === entryId)?.sense ?? null);
  const [skipped, setSkipped] = useState(false);
  const [guide, setGuide] = useState<ResetId | null>(null);
  const pet = useProfile((s) => s.petName) || 'Mallow';
  const day = todayKey();
  const added = usePrefs((s) => ideasFor(s, day));
  if (skipped) return null;

  const pick = (sense: MoodSense) => {
    sound.play('ui_tap_soft');
    useMood.getState().setSense(entryId, sense);
  };
  const ideas = saved ? IDEAS_FOR[saved] : [];

  return (
    <section className="card-soft p-5" aria-labelledby="sense-title" data-testid="sense-check">
      <h2 id="sense-title" className="text-lg leading-snug font-semibold text-ink">
        {COPY.question}
      </h2>
      <p className="mt-0.5 text-sm text-ink-soft">{COPY.hint}</p>
      <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="sense-title">
        {SENSES.map((s) => {
          const on = saved === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(s.id)}
              className={clsx(
                'relative flex min-h-12 items-center justify-center rounded-2xl px-3 text-[0.95rem] font-bold ring-2 transition active:scale-[0.97]',
                on ? 'bg-[#eaf6dc] text-ink ring-[#5e9e3a] dark:bg-[#22382a] dark:ring-lime/70 hc:ring-ink' : 'bg-surface-2 text-ink ring-transparent dark:bg-surface-3/60',
              )}
            >
              {on && <Check size={16} strokeWidth={3} className="mr-1.5 shrink-0" aria-hidden />}
              {s.label}
            </button>
          );
        })}
      </div>
      {!saved && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setSkipped(true)}>
          {COPY.skip}
        </Button>
      )}
      {saved && (
        <p className="mt-3 text-sm font-semibold text-ink-soft" role="status">
          {saved === 'right' ? COPY.right : COPY.saved}
        </p>
      )}
      {ideas.length > 0 && (
        <div className="mt-4">
          <h3 className="text-[0.8rem] font-extrabold tracking-wider text-ink-soft uppercase">{COPY.ideasTitle}</h3>
          <ul className="mt-2 space-y-2.5">
            {ideas.map((id) => {
              const idea = RESETS[id];
              const isAdded = added.includes(id);
              return (
                <li key={id} className="rounded-2xl bg-surface-2 p-3.5 dark:bg-surface-3/60">
                  <p className="font-display text-[1.05rem] leading-snug font-semibold text-ink">{ideaTitle(idea, pet)}</p>
                  <p className="mt-0.5 text-sm text-ink-soft">{idea.body}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button size="sm" onClick={() => setGuide(id)}>
                      {COPY.doNow}
                    </Button>
                    {isAdded ? (
                      <span className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-bold text-ink-soft">
                        <Check size={16} aria-hidden /> {COPY.added}
                      </span>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => usePrefs.getState().addToToday(id, day)}>
                        {COPY.addToday}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <ResetGuide idea={guide} onClose={() => setGuide(null)} />
    </section>
  );
}
