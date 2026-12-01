/**
 * Garden → Wardrobe → Island: things for the island, bought with Dewdrops (decorCatalog.ts) and placed one per slot
 * (game/rules/decor.ts) — benches, lanterns, a flower bed, cottage paint, little extras, and a free framed set for
 * every postcard set you complete. Works like the hats above it: a drawn sticker per piece, the price, a confirm with
 * a large preview and your balance, then tap to place or take off ("Placed" marks what is out). The Garden camera
 * frames the slot you last chose while the shelf is on screen (game/scene/decorFocus.ts), so every change shows on
 * the island, on a phone too. Self-contained: mounted with one line in GardenScreen.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import { Button, Dialog, DewdropIcon, haptic, toast } from '@/design-system';
import { DECOR_STICKERS } from '@/design-system/stickers/decorLazy';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { useStage } from '@/game/scene/stageStore';
import { setDecorFocus } from '@/game/scene/decorFocus';
import { STAGES } from '@/game/rules/evolution';
import { setProgress, withoutRiding } from '@/game/rules/postcards';
import { framedSetsUnlocked, isPlaced } from '@/game/rules/decor';
import { sound } from '@/sound/soundEngine';
import { itemById } from './catalog';
import { DECOR_SECTIONS, decorShowsIn, showsLabel, type DecorItem } from './decorCatalog';

function DecorArt({ item, size, className }: { item: DecorItem; size: number; className?: string }) {
  const Art = DECOR_STICKERS[item.sticker];
  return <Art size={size} className={className} />;
}

type CardState =
  | { kind: 'placed' }
  | { kind: 'owned' }
  | { kind: 'free' }
  | { kind: 'price' }
  | { kind: 'locked'; label: string }
  | { kind: 'frame'; owned: number; total: number };

function DecorCard({ item, state, onPress }: { item: DecorItem; state: CardState; onPress: () => void }) {
  const placed = state.kind === 'placed';
  const quiet = state.kind === 'locked' || state.kind === 'frame';
  return (
    <button
      type="button"
      onClick={onPress}
      aria-pressed={placed}
      className={clsx(
        'relative flex min-h-36 flex-col items-center justify-between gap-1 rounded-[1.4rem] p-3 text-center ring-2 transition active:scale-[0.97] reduced:active:scale-100',
        placed ? 'bg-mint/70 ring-primary dark:bg-[#22382a] hc:ring-ink' : quiet ? 'bg-surface-2 ring-line' : 'bg-surface ring-line',
      )}
    >
      <DecorArt item={item} size={56} className={clsx('mt-0.5 shrink-0', quiet && 'opacity-55 grayscale-[60%]')} />
      <span className="font-display text-[0.95rem] leading-tight font-semibold text-ink">{item.name}</span>
      {state.kind === 'placed' ? (
        <span className="flex items-center gap-1 rounded-full bg-primary-strong px-2.5 py-1 text-xs font-extrabold text-on-primary">
          <Check size={14} aria-hidden /> Placed
        </span>
      ) : state.kind === 'owned' ? (
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft">Owned</span>
      ) : state.kind === 'free' ? (
        <span className="rounded-full bg-[#e3f3e6] px-2.5 py-1 text-xs font-extrabold text-[#235c35] dark:bg-[#1f3a28] dark:text-[#a7e2b4] hc:bg-surface hc:text-ink hc:ring-1 hc:ring-ink">Free</span>
      ) : state.kind === 'locked' ? (
        <span className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-extrabold text-ink-soft">
          <Lock size={12} aria-hidden /> {state.label}
        </span>
      ) : state.kind === 'frame' ? (
        <span className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-extrabold text-ink-soft tabular-nums">
          <Lock size={12} aria-hidden /> {state.owned}/{state.total} found
        </span>
      ) : (
        <span className="flex items-center gap-1 rounded-full bg-[#e6f4fb] px-2.5 py-1 font-display text-sm font-semibold text-[#1f6fa8] dark:bg-[#1d3340] dark:text-[#9fd8f5] hc:bg-surface hc:text-ink hc:ring-1 hc:ring-ink">
          <DewdropIcon size={16} /> {item.price}
        </span>
      )}
    </button>
  );
}

export function IslandShelf() {
  const owned = usePet((s) => s.owned);
  const placedIds = usePet((s) => s.decor);
  const env = usePet((s) => s.environment);
  const dew = useProgress((s) => s.dew);
  const stage = useProgress((s) => s.stage);
  const postcards = useProgress((s) => s.postcards);
  // A postcard still riding home in a packed bag is revealed by the trip story, so it doesn't count yet (D-051).
  const riding = useExpeditions(ridingPostcardId);
  const album = useMemo(() => withoutRiding(postcards, riding).map((p) => p.id), [postcards, riding]);
  const sets = useMemo(() => new Map(setProgress(album).map((p) => [p.id, p])), [album]);
  const framesOffered = useMemo(() => new Set(framedSetsUnlocked(album)), [album]);
  const trigger = useStage((s) => s.trigger);
  const [confirm, setConfirm] = useState<DecorItem | null>(null);
  const [announce, setAnnounce] = useState('');

  // The camera frames the slot you last chose while the shelf is on screen.
  const ref = useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const [slot, setSlot] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOnScreen(!!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => setDecorFocus(onScreen && slot ? slot : null), [onScreen, slot]);
  useEffect(() => () => setDecorFocus(null), []);

  const cottageHere = decorShowsIn({ shows: 'cottage' }, env);
  const placeName = itemById(env)?.name ?? 'this place';
  const isOwned = (item: DecorItem) => !!item.isDefault || owned.includes(item.id);

  const stateOf = (item: DecorItem): CardState => {
    if (isPlaced(placedIds, item.id)) return { kind: 'placed' };
    if (isOwned(item)) return item.isDefault ? { kind: 'free' } : { kind: 'owned' };
    if (item.set) {
      if (framesOffered.has(item.id)) return { kind: 'free' };
      const p = sets.get(item.set);
      return { kind: 'frame', owned: p?.owned ?? 0, total: p?.total ?? 0 };
    }
    if (item.minStage && stage < item.minStage) return { kind: 'locked', label: STAGES[item.minStage]?.name ?? '' };
    return { kind: 'price' };
  };

  const toggle = (item: DecorItem) => {
    const pet = usePet.getState();
    if (isPlaced(pet.decor, item.id)) {
      if (item.isDefault) {
        // the free default is what stands when nothing else does: nothing to take off
        sound.play('ui_tap_soft');
        return;
      }
      pet.removeDecor(item.id);
      sound.play('ui_toggle_off');
      setAnnounce(`${item.name} is back on the shelf.`);
      return;
    }
    if (!item.isDefault) pet.grant(item.id);
    pet.placeDecor(item.id);
    sound.play('garden_unlock');
    trigger('happy');
    setAnnounce(`${item.name} placed.`);
  };

  const press = (item: DecorItem) => {
    setSlot(item.slot);
    const state = stateOf(item);
    if (state.kind === 'locked') {
      sound.play('ui_error_gentle');
      toast({ icon: <DecorArt item={item} size={34} />, title: `Unlocks at ${state.label}`, body: 'Keep growing together — no rush.' });
      return;
    }
    if (state.kind === 'frame') {
      sound.play('ui_tap_soft');
      const label = sets.get(item.set!)?.label ?? 'the set';
      toast({ icon: <DecorArt item={item} size={34} />, title: `Complete ${label} to frame it`, body: `${state.owned} of ${state.total} found so far. Each full Sunbeam brings a postcard.` });
      return;
    }
    if (state.kind === 'price') {
      setConfirm(item);
      return;
    }
    toggle(item);
  };

  const buy = (item: DecorItem) => {
    // Read live state: a second tap from the closing dialog must never charge again.
    if (usePet.getState().owned.includes(item.id)) {
      setConfirm(null);
      return;
    }
    if (!useProgress.getState().spendDew(item.price, `purchase:${item.id}`)) {
      sound.play('ui_error_gentle');
      toast({ icon: <DewdropIcon size={24} />, title: 'Not enough Dewdrops yet', body: 'Tiny steps and Sunbeams earn more.' });
      setConfirm(null);
      return;
    }
    const pet = usePet.getState();
    pet.grant(item.id);
    pet.placeDecor(item.id);
    sound.play('garden_unlock');
    haptic('celebrate');
    trigger('celebrate');
    toast({
      icon: <DecorArt item={item} size={34} />,
      title: `${item.name} placed`,
      body: decorShowsIn(item, env) ? item.where : `It shows wherever your cottage stands.`,
    });
    setAnnounce(`${item.name} placed.`);
    setConfirm(null);
  };

  const placedCount = placedIds.length;
  const boughtAny = owned.some((id) => DECOR_SECTIONS.some((s) => s.items.some((i) => i.id === id && !i.isDefault)));

  return (
    <section ref={ref} aria-labelledby="island-shelf-title" className="mt-7">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 id="island-shelf-title" className="font-display text-lg font-semibold text-ink">
          Island
        </h2>
        <span className="text-sm font-bold text-ink-soft tabular-nums">{placedCount === 0 ? 'Nothing placed yet' : `${placedCount} placed`}</span>
      </div>
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        {boughtAny ? 'Your pieces stay yours. Swap or take them off any time.' : 'Make the island yours. Pieces stay yours for good, and you can swap them any time.'}
      </p>
      {!cottageHere && (
        <p className="mb-3 rounded-2xl bg-surface-2 p-3 text-sm text-ink-soft">
          {placeName} stands something else where the cottage is, so cottage paint, frames, the chime and the bunting show in places with your cottage.
        </p>
      )}
      <div className="flex flex-col gap-5">
        {DECOR_SECTIONS.map((section) => (
          <div key={section.id} role="group" aria-labelledby={`island-${section.id}`}>
            <div className="mb-2">
              <h3 id={`island-${section.id}`} className="font-display text-base font-semibold text-ink">
                {section.title}
              </h3>
              <p className="text-xs font-semibold text-ink-soft">{section.blurb}</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {section.items.map((item) => (
                <DecorCard key={item.id} item={item} state={stateOf(item)} onPress={() => press(item)} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.name ?? ''}
        actions={
          confirm && (
            <>
              <Button block size="lg" onClick={() => buy(confirm)} disabled={dew < confirm.price} icon={<DewdropIcon size={20} />}>
                {dew < confirm.price ? `Need ${confirm.price - dew} more` : `Buy for ${confirm.price}`}
              </Button>
              <Button block variant="ghost" onClick={() => setConfirm(null)}>
                Maybe later
              </Button>
            </>
          )
        }
      >
        {confirm && (
          <>
            <div className="mx-auto mb-3 grid size-36 place-items-center rounded-[1.6rem] bg-surface-2 ring-1 ring-line">
              <DecorArt item={confirm} size={120} />
            </div>
            <p>{confirm.description}</p>
            <p className="mt-2 text-sm font-semibold text-ink">
              {confirm.where} · {showsLabel(confirm)}
            </p>
            {!decorShowsIn(confirm, env) && <p className="mt-1 text-sm">It’s waiting for a place with your cottage: {placeName} stands something else there.</p>}
            <p className="mt-2 text-sm">You have {dew} Dewdrops. Earned from tiny steps — never bought with money.</p>
          </>
        )}
      </Dialog>
    </section>
  );
}

export default IslandShelf;
