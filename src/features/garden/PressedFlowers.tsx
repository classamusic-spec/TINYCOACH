/**
 * Pressed flowers — a small page in Garden → Keepsakes for the welcome-back gifts (rules/pressedFlowers.ts): each
 * flower on its paper, with the day it was pressed; tap one for its little note. Self-contained (no props; the lead
 * mounts it with one line). Only the flowers you have are shown: no empty slots or "of 16", because they come with
 * a welcome back and must never become a reason to stay away. Renders nothing until the first one, and nothing in
 * Little Sprouts.
 */
import { useState } from 'react';
import clsx from 'clsx';
import { Button, Dialog } from '@/design-system';
import { PressedFlowerArt, pressedFlowerNote } from '@/design-system/stickers/pressedFlowers';
import { pressedFlowerName } from '@/game/rules/pressedFlowers';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';

/** "Dec 3" (with the year when it isn't this year) for a day key. */
function dayLabel(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(d.getTime())) return '';
  const sameYear = day.slice(0, 4) === String(new Date().getFullYear());
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC', ...(sameYear ? {} : { year: 'numeric' }) }).format(d);
}

const TILT = [-2.5, 1.5, -1, 2, -1.5, 1];

export function PressedFlowers({ className }: { className?: string }) {
  const pressed = useProfile((s) => s.pressedFlowers);
  const pet = useProfile((s) => s.petName) || 'Mallow';
  const childSession = useLittleSprouts((s) => s.session.active);
  const [viewing, setViewing] = useState<{ id: string; day: string } | null>(null);
  if (childSession || pressed.length === 0) return null;
  return (
    <section aria-labelledby="pressed-title" className={className}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 id="pressed-title" className="font-display text-lg font-semibold text-ink">
          Pressed flowers
        </h2>
        <span className="text-sm font-bold text-ink-soft tabular-nums">{pressed.length} pressed</span>
      </div>
      <p className="mb-3 text-sm font-semibold text-ink-soft">A flower for every welcome back, pressed flat in {pet}’s big book.</p>
      <ul className="grid grid-cols-3 gap-2">
        {pressed.map((f, i) => (
          <li key={`${f.id}-${f.day}`} className="list-none">
            <button
              type="button"
              onClick={() => {
                sound.play('ui_tap_soft');
                setViewing(f);
              }}
              aria-label={`${pressedFlowerName(f.id)}, pressed ${dayLabel(f.day)}, look closer`}
              className={clsx(
                'flex w-full flex-col items-center gap-0.5 rounded-xl bg-[#fbf3e1] px-1.5 pt-2 pb-2 text-center shadow-[0_6px_14px_-10px_rgba(60,40,10,0.55)] ring-1 ring-[#efdcb0] transition active:scale-95',
                'dark:bg-[#2c3a2e] dark:ring-[#3c4e3f]',
              )}
              style={{ transform: `rotate(${TILT[i % TILT.length]}deg)` }}
            >
              <PressedFlowerArt id={f.id} size={56} />
              <span className="line-clamp-2 text-[0.7rem] leading-tight font-bold text-ink">{pressedFlowerName(f.id)}</span>
              <span className="text-[0.66rem] font-bold text-ink-soft">{dayLabel(f.day)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing ? pressedFlowerName(viewing.id) : ''}
        actions={
          <Button block variant="secondary" onClick={() => setViewing(null)}>
            Back to the book
          </Button>
        }
      >
        {viewing && (
          <>
            <div className="mt-1 grid h-36 place-items-center rounded-2xl bg-[#fbf3e1] ring-1 ring-[#efdcb0] dark:bg-[#2c3a2e] dark:ring-[#3c4e3f]">
              <PressedFlowerArt id={viewing.id} size={112} className="drop-shadow-[0_8px_8px_rgba(0,0,0,0.12)]" />
            </div>
            <p className="mt-3 font-semibold text-ink">{pressedFlowerNote(viewing.id)}</p>
            <p className="mt-2 text-sm font-bold text-ink-soft">Pressed {dayLabel(viewing.day)}</p>
          </>
        )}
      </Dialog>
    </section>
  );
}

export default PressedFlowers;
