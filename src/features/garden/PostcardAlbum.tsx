/**
 * Island journal → Postcards (the page body; journal/kit.tsx adds the title, sentence and back control): every
 * postcard in the album, grouped by its set, as cards; tap one to read it again. Only the cards you have: no "?"
 * silhouettes, no "4/9", no sets waiting for a form. A finished set keeps its rosette (D-089). A postcard still riding
 * home in a packed bag shows once its trip story is told (D-051).
 */
import { useMemo, useState } from 'react';
import { PostageStamp } from '@/design-system/stickers/stampFrame';
import { PostcardFront, StampArt } from '@/design-system/stickers/stamps';
import { POSTCARD_SETS, postcardById, postcardKnown, postcardSet, setProgress, type Postcard } from '@/game/rules/postcards';
import { useSeasonalPostcards } from '@/game/services/seasonalPostcards';
import { CompleteMark } from './CompleteMark';
import { useAlbumCards } from './journal/useJournalCounts';
import { isoDayLabel, ItemCard, ItemGrid, ItemGroup, JournalDetail } from './journal/kit';

export function PostcardAlbum({ className }: { className?: string }) {
  const album = useAlbumCards();
  // arc: the seasons' cards' words load in their own chunk; the album re-renders when they land
  useSeasonalPostcards();
  const [viewing, setViewing] = useState<Postcard | null>(null);
  const firstAt = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of album) if (!m.has(p.id)) m.set(p.id, p.at);
    return m;
  }, [album]);
  const progress = useMemo(() => new Map(setProgress(album.map((p) => p.id)).map((p) => [p.id, p])), [album]);
  const viewingSet = viewing ? postcardSet(viewing.set) : undefined;
  const arrived = viewing ? isoDayLabel(firstAt.get(viewing.id) ?? '') : '';
  const sets = POSTCARD_SETS.filter((s) => s.cardIds.some((id) => firstAt.has(id)));
  if (sets.length === 0) return null;
  return (
    <div className={className}>
      {sets.map((s) => (
        <ItemGroup
          key={s.id}
          id={`album-${s.id}`}
          title={
            <>
              <StampArt stamp={s.stamp} size={26} className="-my-1 shrink-0" /> {s.label} {progress.get(s.id)?.complete && <CompleteMark />}
            </>
          }
        >
          <ItemGrid>
            {s.cardIds
              .filter((id) => firstAt.has(id) && postcardKnown(id))
              .map((id, k) => {
                const c = postcardById(id)!;
                return (
                  <ItemCard
                    key={id}
                    art={
                      <PostageStamp size={44} tint={c.tint} rotate={k % 2 ? 3 : -3}>
                        <StampArt stamp={c.stamp} size={32} />
                      </PostageStamp>
                    }
                    name={c.title}
                    label={`${c.title}, read postcard`}
                    textTone="text-[#3b3226]"
                    toneStyle={{ background: c.tint }}
                    onOpen={() => setViewing(c)}
                  />
                );
              })}
          </ItemGrid>
        </ItemGroup>
      ))}
      <JournalDetail
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? ''}
        backLabel="Back to the postcards"
        hero={
          viewing && (
            <PostcardFront set={viewing.set} stamp={viewing.stamp} tint={viewing.tint} stampSize={80} className="mt-1 h-40 rounded-2xl">
              <span className="absolute top-2.5 right-2.5 rotate-6 rounded-md border-2 border-dashed border-[#d9a426] bg-white/80 px-1.5 py-0.5 text-[0.6rem] font-extrabold tracking-widest text-[#b8860b] uppercase">
                Sunbeam post
              </span>
            </PostcardFront>
          )
        }
        note={viewing?.text}
        meta={
          viewingSet && (
            <span className="flex items-center gap-1.5">
              <StampArt stamp={viewingSet.stamp} size={24} className="-my-1 shrink-0" />
              <span>
                {viewingSet.label}
                {arrived && ` · arrived ${arrived}`}
              </span>
            </span>
          )
        }
      />
    </div>
  );
}

export default PostcardAlbum;
