/**
 * b11 (Mallow's house, a peek inside): the Island journal's "Mallow's house" card, the calm way in while Mallow is
 * outside (while it is inside, the "inside" cue under the header has the same button beside Knock). A drawn corner of
 * its room in the style that shows (RoomArt), "Mallow’s house", one plain line, and "Look inside". Shown only where the
 * cottage stands and while looking inside is offered (rules.ts `peekOffered`): no padlock, no count, nothing greyed.
 */
import { useId } from 'react';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { selectHasSupporter, useSupporter } from '@/stores/supporterStore';
import { LookInsideButton } from './LookInsideButton';
import { usePeekOffered } from './peekOffered';
import RoomArt from './RoomArt';
import { roomShown } from './rooms';
import { houseEntryLine, houseTitle } from './words';

export function HouseEntry() {
  const offered = usePeekOffered();
  const name = useProfile((s) => s.petName).trim() || 'Mallow';
  const saved = usePet((s) => s.room);
  const owned = usePet((s) => s.owned);
  const has = useSupporter(selectHasSupporter);
  const titleId = useId();
  const lineId = useId();
  if (!offered) return null;
  return (
    <section
      aria-labelledby={titleId}
      data-testid="house-entry"
      className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[1.4rem] bg-surface p-3 shadow-[0_8px_18px_-14px_rgba(40,60,30,0.55)] ring-1 ring-line dark:bg-surface-2 hc:ring-2 hc:ring-ink"
    >
      <RoomArt room={roomShown(saved, owned, has).id} size={56} className="shrink-0" />
      <div className="min-w-0 flex-1 basis-[10rem]">
        <h2 id={titleId} className="font-display text-[1.05rem] leading-tight font-semibold text-ink">
          {houseTitle(name)}
        </h2>
        <p id={lineId} className="mt-0.5 text-[0.82rem] leading-snug font-semibold text-ink-soft hc:text-ink">
          {houseEntryLine()}
        </p>
      </div>
      <LookInsideButton name={name} from="island" describedBy={lineId} className="ml-auto" />
    </section>
  );
}

export default HouseEntry;
