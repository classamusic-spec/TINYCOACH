/**
 * b10 (Mallow's house): the bedtime note's quiet line, "Sleeping outside · Change" (or "inside"), under "Mallow is
 * snuggled in." (features/memories/TuckNoteOffer.tsx). "Change" opens the same card the first tuck-in asked with, the
 * place in effect marked (SleepPlaceCard `mode="change"`); a picture there changes it and Mallow follows while it sleeps.
 */
import { useState } from 'react';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { sleepingWhere } from './words';
import { SleepPlaceCard } from './SleepPlaceCard';

export function SleepingLine() {
  const name = useProfile((s) => s.petName).trim() || 'Mallow';
  const saved = useSettings((s) => s.sleepPlace);
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="mb-2 flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-ink-soft" data-sleeping-line="">
        <span>{sleepingWhere(saved)}</span>
        <span aria-hidden>·</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Change where ${name} sleeps`}
          aria-haspopup="dialog"
          className="-my-2.5 inline-flex min-h-11 items-center rounded-full px-1.5 font-bold text-ink underline decoration-ink-faint decoration-2 underline-offset-4 transition hover:bg-surface-2 active:scale-95"
        >
          Change
        </button>
      </p>
      <SleepPlaceCard open={open} mode="change" name={name} onDone={() => setOpen(false)} />
    </>
  );
}
