/**
 * Memory Jar — every tiny line as a little glowing paper, newest first. Today's line can be added here too
 * (if the tuck-in offer was skipped). Removing a paper is always possible; nothing here is ever counted
 * against anyone.
 */
import { useState } from 'react';
import clsx from 'clsx';
import { motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { Button, Dialog, haptic, toast } from '@/design-system';
import { storyIcon } from '@/design-system/stickers/storyLazy';
import { todayKey } from '@/game/services/progression';
import { sound } from '@/sound/soundEngine';
import { noteDate, useMemories, type MemoryNote } from '@/stores/memoryStore';
import { useProfile } from '@/stores/profileStore';
import { JarArt } from './JarArt';
import { NoteComposer } from './NoteComposer';

/** A warm paper slip with a soft lantern glow (light and dark). */
export function MemoryPaper({ note, tilt = 0, onRemove, className }: { note: MemoryNote; tilt?: number; onRemove?: () => void; className?: string }) {
  const date = noteDate(note.day);
  return (
    <div
      className={clsx(
        'relative rounded-[1.1rem] bg-[linear-gradient(180deg,#fffaf0,#fff2cf)] px-4 py-3 text-[#4b3c1c] ring-1 ring-[#efd8a0]',
        'shadow-[0_0_26px_-8px_rgba(255,196,80,0.75),0_10px_20px_-14px_rgba(120,90,30,0.55)]',
        'dark:bg-[linear-gradient(180deg,#332d18,#29240f)] dark:text-[#fff1c8] dark:ring-[#6a5726] dark:shadow-[0_0_30px_-8px_rgba(255,206,96,0.5)]',
        className,
      )}
      style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}
    >
      <p className="pr-9 text-[0.72rem] font-extrabold tracking-wide text-[#9a7a35] uppercase dark:text-[#e6c77a]">{date}</p>
      <p className="mt-0.5 pr-6 leading-snug font-semibold break-words">{note.text}</p>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove the paper from ${date}`}
          className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-full text-[#9a7a35] hover:bg-black/5 dark:text-[#e6c77a] dark:hover:bg-white/10"
        >
          <X size={16} strokeWidth={2.6} />
        </button>
      )}
    </div>
  );
}

export function MemoryJar() {
  const notes = useMemories((s) => s.notes);
  const petName = useProfile((s) => s.petName) || 'Mallow';
  const reduce = useReducedMotion();
  const [confirm, setConfirm] = useState<MemoryNote | null>(null);
  const today = todayKey();
  const hasToday = notes.some((n) => n.day === today);
  const newestFirst = [...notes].reverse();

  return (
    <section aria-labelledby="jar-title" className="flex flex-col gap-4">
      <div className="card-soft flex items-center gap-4 p-4">
        <JarArt count={notes.length} size={84} />
        <div className="min-w-0">
          <h2 id="jar-title" className="font-display text-xl font-semibold text-ink">
            Memory Jar
          </h2>
          <p className="font-bold text-ink-soft">
            {notes.length === 0 ? 'Waiting for its first little paper.' : `${notes.length} little ${notes.length === 1 ? 'paper' : 'papers'}`}
          </p>
          <p className="mt-0.5 text-sm text-ink-soft">Kept only on this device.</p>
        </div>
      </div>

      {!hasToday && (
        <div className="card-soft p-4">
          <NoteComposer
            label="A tiny line for today?"
            onSave={(text) => {
              if (!useMemories.getState().addNote(today, text)) return;
              sound.play('success_soft_chime');
              haptic('success');
              toast({ icon: storyIcon('jar'), title: 'Kept in your Memory Jar' });
            }}
          />
        </div>
      )}

      {notes.length === 0 ? (
        <p className="rounded-2xl bg-surface-2 p-4 text-ink-soft">
          When you tuck {petName} in, you can keep one tiny line about your day. They’ll glow here, ready whenever you’d like a smile.
        </p>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Little papers, newest first">
          {newestFirst.map((n, i) => (
            <motion.li
              key={n.id}
              className="list-none"
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : Math.min(i, 8) * 0.05, type: 'spring', stiffness: 300, damping: 26 }}
            >
              <MemoryPaper note={n} tilt={i % 2 ? 0.7 : -0.7} onRemove={() => setConfirm(n)} />
            </motion.li>
          ))}
        </ul>
      )}

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title="Remove this little paper?"
        actions={
          <>
            <Button block variant="secondary" onClick={() => setConfirm(null)}>
              Keep it
            </Button>
            <Button
              block
              variant="danger"
              onClick={() => {
                if (confirm) useMemories.getState().removeNote(confirm.id);
                setConfirm(null);
              }}
            >
              Remove
            </Button>
          </>
        }
      >
        <p>It will be gone from this device.</p>
      </Dialog>
    </section>
  );
}
