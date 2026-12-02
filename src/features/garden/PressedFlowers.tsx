/**
 * Island journal → Pressed flowers (the page body; journal/kit.tsx adds the title, sentence and back control): the
 * welcome-back gifts (rules/pressedFlowers.ts), each flower on its paper with the day it was pressed; tap one for its
 * little note. Only the flowers you have are shown: no empty slots or "of 16", because they come with a welcome back
 * and must never become a reason to stay away. Renders nothing until the first one.
 */
import { useState } from 'react';
import { PressedFlowerArt, pressedFlowerName, pressedFlowerNote } from '@/design-system/stickers/pressedFlowers';
import { dayLabel, ItemCard, ItemGrid, JournalDetail } from './journal/kit';
import { useProfile } from '@/stores/profileStore';

const TILT = [-2.5, 1.5, -1, 2, -1.5, 1];
const PAPER = 'bg-[#fbf3e1] ring-[#efdcb0] dark:bg-[#2c3a2e] dark:ring-[#3c4e3f]';

export function PressedFlowers({ className }: { className?: string }) {
  const pressed = useProfile((s) => s.pressedFlowers);
  const [viewing, setViewing] = useState<{ id: (typeof pressed)[number]['id']; day: string } | null>(null);
  if (pressed.length === 0) return null;
  return (
    <div className={className}>
      <ItemGrid label="Pressed flowers">
        {pressed.map((f, i) => (
          <ItemCard
            key={`${f.id}-${f.day}`}
            art={<PressedFlowerArt id={f.id} size={56} />}
            name={pressedFlowerName(f.id)}
            meta={dayLabel(f.day)}
            label={`${pressedFlowerName(f.id)}, pressed ${dayLabel(f.day)}, look closer`}
            tone={PAPER}
            tilt={TILT[i % TILT.length]}
            onOpen={() => setViewing(f)}
          />
        ))}
      </ItemGrid>
      <JournalDetail
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing ? pressedFlowerName(viewing.id) : ''}
        art={viewing && <PressedFlowerArt id={viewing.id} size={112} className="drop-shadow-[0_8px_8px_rgba(0,0,0,0.12)]" />}
        tone={PAPER}
        note={viewing && pressedFlowerNote(viewing.id)}
        meta={viewing && `Pressed ${dayLabel(viewing.day)}`}
        backLabel="Back to the book"
      />
    </div>
  );
}

export default PressedFlowers;
