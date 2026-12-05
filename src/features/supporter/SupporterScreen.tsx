/**
 * The Supporter pack's page (b11; `SUPPORTER_PACK_PATH`, its own lazy chunk). A warm, calm page in the app's style: what
 * the pack is, in one plain line; its parts in `SUPPORTER_PARTS` order, each with pictures (the items' own stickers;
 * drawn stand-ins where the art lives in another track: packArt.tsx); what stays free, said once; and where things stand:
 * - the lock off (now, and the web preview): "everything in the pack is open to try", no button;
 * - the lock on, no pack: a disabled "Coming with the app" (the purchase batch puts the real button and "Restore
 *   purchases" here);
 * - the pack unlocked: a thank-you.
 * Never a price, a countdown or "limited". Reached from Settings → Supporter pack and the "Supporter pack" labels only.
 */
import { useEffect, type ReactNode } from 'react';
import { Button } from '@/design-system';
import { ITEM_STICKERS } from '@/design-system/stickers/items';
import { DECOR_STICKERS, preloadDecorStickers } from '@/design-system/stickers/decorLazy';
import { TopBar, useGoBack } from '@/features/settings/chrome';
import { SUPPORTER_PARTS, type SupporterPart } from '@/game/rules/supporter';
import { useProfile } from '@/stores/profileStore';
import { gateOn, useSupporter } from '@/stores/supporterStore';
import { LookSwatch, PartSketch } from './packArt';
import { ROOM_STYLES } from '@/features/house/rooms';
import { RoomArt } from '@/features/house/RoomArt';
import {
  COMING_BUTTON,
  freeForever,
  PACK_LINE,
  PACK_TITLE,
  packCatalogItems,
  packDecorItems,
  packPageState,
  partCopy,
  PREVIEW_LINE,
  THANKS_LINE,
} from './packPage';
import { SupporterMark } from './SupporterLabel';

const TILE_ART = 60;

/** The looks shown (classic is every form's own free look). */
const LOOK_TILES = [
  { look: 'spring', name: 'Spring' },
  { look: 'summer', name: 'Summer' },
  { look: 'autumn', name: 'Autumn' },
  { look: 'winter', name: 'Winter' },
  { look: 'night', name: 'Night' },
] as const;

function Tile({ art, name }: { art: ReactNode; name: string }) {
  return (
    <li className="flex min-w-0 flex-col items-center gap-1.5 text-center">
      <span className="grid aspect-square w-full max-w-[6.5rem] place-items-center rounded-[1.4rem] bg-surface-2 ring-1 ring-line">{art}</span>
      <span className="text-[0.85rem] leading-tight font-semibold text-ink">{name}</span>
    </li>
  );
}

function Tiles({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-3 gap-x-2.5 gap-y-3 sm:grid-cols-5">{children}</ul>;
}

/** Pictures with no names of their own yet (drawn stand-ins): decorative, the part's heading says what they are. */
function Sketches({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
      {children}
    </div>
  );
}

function SketchTile({ children }: { children: ReactNode }) {
  return <span className="grid aspect-square w-full max-w-[6.5rem] place-items-center justify-self-center rounded-[1.4rem] bg-surface-2 ring-1 ring-line">{children}</span>;
}

function PartPictures({ part }: { part: SupporterPart }) {
  if (part === 'looks') {
    return (
      <Tiles>
        {LOOK_TILES.map((t) => (
          <Tile key={t.look} art={<LookSwatch look={t.look} size={TILE_ART} />} name={t.name} />
        ))}
      </Tiles>
    );
  }
  if (part === 'room') {
    // (b11 merge: the house track's own room styles and pictures, the pack's three)
    return (
      <Tiles>
        {ROOM_STYLES.filter((r) => r.supporter).map((r) => (
          <Tile key={r.id} art={<RoomArt room={r.id} size={TILE_ART} />} name={r.name} />
        ))}
      </Tiles>
    );
  }
  if (part === 'decor') {
    const items = packDecorItems();
    if (items.length === 0) return <PartSketches part="decor" />;
    return (
      <Tiles>
        {items.map((item) => {
          const Art = DECOR_STICKERS[item.sticker];
          return <Tile key={item.id} art={<Art size={TILE_ART} />} name={item.name} />;
        })}
      </Tiles>
    );
  }
  const items = packCatalogItems(part);
  if (items.length === 0) return <PartSketches part={part === 'realms' ? 'themes' : part} />;
  return (
    <Tiles>
      {items.map((item) => {
        const Art = ITEM_STICKERS[item.sticker];
        return <Tile key={item.id} art={<Art size={TILE_ART} />} name={item.name} />;
      })}
    </Tiles>
  );
}

function PartSketches({ part }: { part: 'hats' | 'decor' | 'themes' }) {
  return (
    <Sketches>
      {[0, 1, 2].map((i) => (
        <SketchTile key={i}>
          <PartSketch part={part} variant={i} size={TILE_ART} />
        </SketchTile>
      ))}
    </Sketches>
  );
}

export default function SupporterScreen() {
  const goBack = useGoBack('/settings');
  const petName = useProfile((s) => s.petName);
  const gate = useSupporter(gateOn);
  const unlocked = useSupporter((s) => s.unlocked);
  const state = packPageState({ gate, unlocked });

  useEffect(() => {
    window.scrollTo({ top: 0 });
    preloadDecorStickers();
  }, []);

  return (
    <main className="relative z-10 min-h-dvh bg-bg safe-px pt-[calc(var(--safe-top)+10px)] pb-[calc(var(--nav-h)+var(--safe-bottom)+28px)]">
      <div className="mx-auto w-full max-w-2xl">
        <TopBar onBack={goBack} />
        <header className="mt-1 mb-5 flex items-start gap-3">
          <span className="grid size-14 shrink-0 place-items-center rounded-[1.3rem] bg-[#fbefd9] ring-1 ring-[#e9cf9f] dark:bg-[#3a2f1d] dark:ring-[#6b5530] hc:bg-surface hc:ring-ink">
            <SupporterMark size={34} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[1.9rem] leading-tight font-semibold text-ink">{PACK_TITLE}</h1>
            <p className="mt-1 text-ink-soft hc:text-ink">{PACK_LINE}</p>
          </div>
        </header>

        <div className="space-y-4">
          {SUPPORTER_PARTS.map((part) => {
            const copy = partCopy(part, petName);
            return (
              <section key={part} aria-labelledby={`pack-${part}`} className="card-soft p-5" data-part={part}>
                <h2 id={`pack-${part}`} className="text-lg leading-tight font-semibold text-ink">
                  {copy.title}
                </h2>
                <p className="mt-1 mb-4 text-sm text-ink-soft hc:text-ink">{copy.line}</p>
                <PartPictures part={part} />
              </section>
            );
          })}

          <section aria-label="Free forever" className="rounded-[1.6rem] bg-[#e3f3e6] p-5 text-[#235c35] ring-1 ring-[#bfe3c6] dark:bg-[#1f3a28] dark:text-[#cdeed4] dark:ring-[#2f5a3c] hc:bg-surface hc:text-ink hc:ring-ink">
            <p className="leading-relaxed">
              <strong className="font-display font-semibold">Free forever:</strong> {freeForever(petName)}
            </p>
          </section>

          <section aria-label="The pack on this device" className="card-soft p-5" data-state={state}>
            {state === 'locked' ? (
              <Button block size="lg" variant="secondary" disabled>
                {COMING_BUTTON}
              </Button>
            ) : (
              <p className="flex items-center gap-3 font-semibold text-ink">
                <SupporterMark size={28} className="shrink-0" />
                {state === 'thanks' ? THANKS_LINE : PREVIEW_LINE}
              </p>
            )}
          </section>
        </div>
      </div>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(var(--nav-h)+var(--safe-bottom)+30px)] bg-[linear-gradient(to_bottom,transparent,var(--tc-bg)_60%)]"
      />
    </main>
  );
}
