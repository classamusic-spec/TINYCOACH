/**
 * The calm card a locked pack item opens (b11, the Supporter pack): its picture, what it is, "It comes with the
 * Supporter pack.", one way to see the pack and "Close". No price, no countdown, nothing that pushes; the shelves only
 * open it when the person pressed the item (never by itself). Used by the Wardrobe's hats, the Island shelf's pieces
 * and Places (features/garden/ItemShelf.tsx, IslandShelf.tsx).
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button, Dialog, buttonClassName } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { SUPPORTER_PACK_PATH, SupporterLabel } from './SupporterLabel';

/** The line every locked thing says, word for word. */
export const COMES_WITH_PACK = 'It comes with the Supporter pack.';

export interface LockedThing {
  name: string;
  description: string;
  /** Drawn art at about 96 px (the item's own sticker: people can always see what it is). */
  art: ReactNode;
  /** An extra plain line (a world: which form it was made for). */
  note?: string;
}

export function LockedCard({ thing, onClose }: { thing: LockedThing | null; onClose: () => void }) {
  return (
    <Dialog
      open={!!thing}
      onClose={onClose}
      title={thing?.name ?? ''}
      actions={
        <>
          <Link
            to={SUPPORTER_PACK_PATH}
            className={buttonClassName('secondary', 'lg', true)}
            onClick={() => {
              sound.play('ui_tap_soft');
              onClose();
            }}
          >
            See the pack
          </Link>
          <Button block variant="ghost" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {thing && (
        <>
          <div className="mx-auto mb-3 grid size-32 place-items-center rounded-[1.6rem] bg-surface-2 ring-1 ring-line">{thing.art}</div>
          <p className="mb-2 flex justify-center">
            <SupporterLabel />
          </p>
          <p>{thing.description}</p>
          {thing.note && <p className="mt-1.5">{thing.note}</p>}
          <p className="mt-2 font-semibold text-ink">{COMES_WITH_PACK}</p>
        </>
      )}
    </Dialog>
  );
}
