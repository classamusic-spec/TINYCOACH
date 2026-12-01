/**
 * A moment when a collection is complete: a postcard set, the whole album (54/54) or the keepsake shelf (18/18).
 * `setProgress().complete` used to be computed and never celebrated. The first time each completes (rules/moments.ts;
 * a postcard riding in a packed trip or a keepsake in an untold story only counts once revealed), a small card
 * with the drawn art and a rosette, and a line from the companion. Once ever, remembered in `tc.moments.v1`; Garden
 * keeps a "complete" rosette on it from then on (features/garden/CompleteMark.tsx).
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Dialog, haptic } from '@/design-system';
import { CompleteRosette } from '@/design-system/stickers/momentsArt';
import { LazyPostcardFront as PostcardFront, LazyStampArt as StampArt } from '@/design-system/stickers/lazy';
import { gameEvents } from '@/game/core/events';
import { KEEPSAKES } from '@/game/rules/expeditionStories';
import { collectionMoment, completeCollections, revealedKeepsakes, type CollectionKey } from '@/game/rules/moments';
import { POSTCARD_SETS, POSTCARDS, postcardSet, withoutRiding, type PostcardSetId } from '@/game/rules/postcards';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { useMoments } from '@/stores/momentsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { sound } from '@/sound/soundEngine';
import { collectionLine } from '@/features/home/lines/moments';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { reactIfAwake } from '@/features/home/ExpeditionCard';
import { useWhenCalm } from './calm';

export interface CollectionShow {
  lead: CollectionKey;
  keys: CollectionKey[];
}

const isSet = (k: CollectionKey): k is PostcardSetId => k !== 'album' && k !== 'shelf';

/** What's complete right now, from what has been revealed. */
export function useCompleteCollections(): CollectionKey[] {
  const postcards = useProgress((s) => s.postcards);
  const riding = useExpeditions(ridingPostcardId);
  const finds = useExpeditions((s) => s.keepsakes);
  const stories = useExpeditions((s) => s.stories);
  return useMemo(
    () => completeCollections(withoutRiding(postcards, riding).map((p) => p.id), revealedKeepsakes(finds, stories)),
    [postcards, riding, finds, stories],
  );
}

export function CollectionCard({ show, onClose }: { show: CollectionShow | null; onClose: () => void }) {
  const navigate = useNavigate();
  const pet = useProfile((s) => s.petName) || 'Mallow';
  const lead = show?.lead ?? 'meadow';
  const set = isSet(lead) ? postcardSet(lead) : undefined;
  const others = (show?.keys ?? []).filter((k) => isSet(k) && k !== lead).map((k) => postcardSet(k as PostcardSetId)?.label);
  const title = lead === 'album' ? 'Your album is complete!' : lead === 'shelf' ? 'Your keepsake shelf is full!' : `${set?.label ?? 'A set'} complete!`;
  const body =
    lead === 'album'
      ? `All ${POSTCARDS.length} postcards, from every corner of ${pet}’s world. What a collection.`
      : lead === 'shelf'
        ? `All ${KEEPSAKES.length} keepsakes are on the shelf. Every one came home from a trip with ${pet}.`
        : `Every postcard from the ${(set?.name ?? 'meadow').toLowerCase()} is in your album now.`;
  return (
    <Dialog
      open={!!show}
      onClose={onClose}
      title={title}
      actions={
        <>
          <Button block onClick={onClose} sfx="ui_tap_confirm">
            Lovely
          </Button>
          <Button
            block
            variant="soft"
            onClick={() => {
              onClose();
              navigate('/garden?tab=keepsakes');
            }}
          >
            See it in Garden
          </Button>
        </>
      }
    >
      <div className="relative mt-1 mb-3">
        {set ? (
          <PostcardFront set={set.id} stamp={set.stamp} tint="#fff8ec" stampSize={64} className="h-32 rounded-2xl" />
        ) : (
          <div className="grid h-32 grid-cols-3 place-items-center gap-1 rounded-2xl bg-[linear-gradient(160deg,#fff7e3,#fbe6c4)] p-2 ring-1 ring-[#efdcb0] dark:bg-[linear-gradient(160deg,#2c3a2e,#22302a)] dark:ring-[#3c4e3f]">
            {(lead === 'album' ? POSTCARD_SETS.map((s) => s.stamp) : KEEPSAKES.slice(0, 6).map((k) => k.sticker)).map((stamp, i) => (
              <StampArt key={`${stamp}-${i}`} stamp={stamp} size={38} />
            ))}
          </div>
        )}
        <span className="absolute -right-2 -bottom-4 drop-shadow-[0_6px_8px_rgba(0,0,0,0.18)]">
          <CompleteRosette size={64} />
        </span>
      </div>
      <p className="pr-12">{body}</p>
      {others.length > 0 && <p className="mt-2 text-sm font-bold text-ink-soft">Complete too: {others.join(', ')}.</p>}
      <p className="mt-2 text-sm text-ink-soft">A rosette marks it in Garden → Keepsakes.</p>
    </Dialog>
  );
}

export function CollectionMoment() {
  const complete = useCompleteCollections();
  const celebrated = useMoments((s) => s.celebrated);
  const due = collectionMoment(complete, celebrated);
  const [show, setShow] = useState<CollectionShow | null>(null);
  useWhenCalm(!!due && !show, () => {
    if (!due) return;
    useMoments.getState().markCelebrated(due.keys);
    gameEvents.emit('moment:shown', { kind: 'first-time' });
    setShow(due);
    sound.play('reward_confetti_pop');
    haptic('celebrate');
    const set = isSet(due.lead) ? postcardSet(due.lead) : undefined;
    usePetLineStore.getState().say(collectionLine(due.lead, set?.label ?? ''));
    reactIfAwake('happy');
  }, { afterMs: 2500, settleMs: 1400 });
  return <CollectionCard show={show} onClose={() => setShow(null)} />;
}
