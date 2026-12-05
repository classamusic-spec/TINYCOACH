/**
 * Island → Wardrobe → Island pieces: things for the island, bought with Dewdrops (decorCatalog.ts) and placed one per
 * slot (game/rules/decor.ts) — benches, lanterns, a flower bed, cottage paint, little extras, and a free framed set
 * for every postcard set you complete. Works like the hats above it: a drawn sticker per piece, the price, a confirm
 * with a large preview and your balance, then tap to place or take off ("Placed" marks what is out). The island camera
 * frames the slot you last chose while the shelf is on screen (game/scene/decorFocus.ts), so every change shows on
 * the island, on a phone too.
 *
 * Hidden until earned (flavor pass): only pieces you own and pieces you can get now show (journal/pages.ts
 * `wardrobeShows`: the form reached and within `budget`, the Dewdrops the Wardrobe opened with); a frame shows once its
 * postcard set is complete; a slot with nothing to show is left out. No padlocks, no "0/9 found".
 *
 * (b11, the Supporter pack: game/rules/supporter.ts) A pack piece is the person's with the pack (placed and taken off
 * like an owned one, never bought with Dewdrops); while the pack's lock is off that is everyone. Without the pack it
 * keeps its picture and name and shows the calm "Supporter pack" label; pressing it opens the locked card
 * (features/supporter/LockedCard.tsx). One placed before the lock can always be taken off.
 *
 * (b11) Sets: above the slots, a "Sets" row shows each decor set (four matching Supporter pack pieces) with its
 * picture and one button: "Place the whole set" puts all four out at once, and then "Take the whole set off" puts
 * them back. The pieces are on their slots' shelves too, to place one at a time. A pack piece is the person's with
 * the pack (rules/supporter.ts `itemOwned`; everyone's while the lock is off) and is never granted by placing it.
 * Without the pack a set shows its pictures and the label instead of its button.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Button, Dialog, DewdropIcon, haptic, toast } from '@/design-system';
import { DECOR_STICKERS } from '@/design-system/stickers/decorLazy';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { useStage } from '@/game/scene/stageStore';
import { setDecorFocus } from '@/game/scene/decorFocus';
import { withoutRiding } from '@/game/rules/postcards';
import { framedSetsUnlocked, isPlaced } from '@/game/rules/decor';
import { itemOwned, lockedBySupporter } from '@/game/rules/supporter';
import { useHasSupporter } from '@/stores/supporterStore';
import { LockedCard } from '@/features/supporter/LockedCard';
import { SupporterLabel } from '@/features/supporter/SupporterLabel';
import { sound } from '@/sound/soundEngine';
import { itemById } from './catalog';
import { DECOR_SECTIONS, DECOR_SETS, decorShowsIn, setPlaced, showsLabel, toggleSet, type DecorItem, type DecorSet } from './decorCatalog';
import { wardrobeShows } from './journal/pages';

function DecorArt({ item, size, className }: { item: DecorItem; size: number; className?: string }) {
  const Art = DECOR_STICKERS[item.sticker];
  return <Art size={size} className={className} />;
}

type CardState = { kind: 'placed' } | { kind: 'owned' } | { kind: 'free' } | { kind: 'price' } | { kind: 'locked' };

function DecorCard({ item, state, onPress }: { item: DecorItem; state: CardState; onPress: () => void }) {
  const placed = state.kind === 'placed';
  return (
    <button
      type="button"
      onClick={onPress}
      aria-pressed={placed}
      className={clsx(
        'relative flex min-h-36 flex-col items-center justify-between gap-1 rounded-[1.4rem] p-3 text-center ring-2 transition active:scale-[0.97] reduced:active:scale-100',
        placed ? 'bg-mint/70 ring-primary dark:bg-[#22382a] hc:ring-ink' : 'bg-surface ring-line',
      )}
    >
      <DecorArt item={item} size={56} className="mt-0.5 shrink-0" />
      <span className="font-display text-[0.95rem] leading-tight font-semibold text-ink">{item.name}</span>
      {state.kind === 'placed' ? (
        <span className="flex items-center gap-1 rounded-full bg-primary-strong px-2.5 py-1 text-xs font-extrabold text-on-primary">
          <Check size={14} aria-hidden /> Placed
        </span>
      ) : state.kind === 'locked' ? (
        <SupporterLabel className="py-1 text-center leading-tight" />
      ) : state.kind === 'owned' ? (
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft">Owned</span>
      ) : state.kind === 'free' ? (
        <span className="rounded-full bg-[#e3f3e6] px-2.5 py-1 text-xs font-extrabold text-[#235c35] dark:bg-[#1f3a28] dark:text-[#a7e2b4] hc:bg-surface hc:text-ink hc:ring-1 hc:ring-ink">Free</span>
      ) : (
        <span className="flex items-center gap-1 rounded-full bg-[#e6f4fb] px-2.5 py-1 font-display text-sm font-semibold text-[#1f6fa8] dark:bg-[#1d3340] dark:text-[#9fd8f5] hc:bg-surface hc:text-ink hc:ring-1 hc:ring-ink">
          <DewdropIcon size={16} /> {item.price}
        </span>
      )}
    </button>
  );
}

/**
 * (b11) One decor set: its four pieces' pictures together, its name and what is in it, and the one button that places
 * or takes off all four. Without the pack (once the lock is on), the pack's label instead of the button.
 */
function SetCard({ set, placed, owned, onPress }: { set: DecorSet; placed: boolean; owned: boolean; onPress: () => void }) {
  return (
    <div
      data-testid={`decor-set-${set.id}`}
      className={clsx('flex items-center gap-3 rounded-[1.4rem] p-3 ring-2', placed ? 'bg-mint/70 ring-primary dark:bg-[#22382a] hc:ring-ink' : 'bg-surface ring-line')}
    >
      <div aria-hidden className="grid size-[5.6rem] shrink-0 grid-cols-2 place-items-center gap-0.5 rounded-2xl bg-surface-2 p-1 ring-1 ring-line">
        {set.pieces.map((p) => (
          <DecorArt key={p.id} item={p} size={40} />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <h4 className="font-display text-[0.95rem] leading-tight font-semibold text-ink">{set.name}</h4>
        <p className="text-xs font-semibold text-ink-soft hc:text-ink">{set.description}</p>
        {owned ? (
          <button
            type="button"
            onClick={onPress}
            aria-label={placed ? `Take the whole set off: ${set.name}` : `Place the whole set: ${set.name}`}
            className={clsx(
              'inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-extrabold transition active:scale-[0.97] reduced:active:scale-100',
              placed ? 'bg-surface text-ink ring-2 ring-primary hc:ring-ink' : 'bg-primary-strong text-on-primary hc:ring-2 hc:ring-ink',
            )}
          >
            {placed && <Check size={16} aria-hidden />}
            {placed ? 'Take the whole set off' : 'Place the whole set'}
          </button>
        ) : (
          <SupporterLabel asLink />
        )}
      </div>
    </div>
  );
}

export function IslandShelf({ budget: budgetProp, className }: { budget?: number; className?: string } = {}) {
  const owned = usePet((s) => s.owned);
  const placedIds = usePet((s) => s.decor);
  const env = usePet((s) => s.environment);
  const dew = useProgress((s) => s.dew);
  const stage = useProgress((s) => s.stage);
  const postcards = useProgress((s) => s.postcards);
  // A postcard still riding home in a packed bag is revealed by the trip story, so it doesn't count yet (D-051).
  const riding = useExpeditions(ridingPostcardId);
  const album = useMemo(() => withoutRiding(postcards, riding).map((p) => p.id), [postcards, riding]);
  const framesOffered = useMemo(() => new Set(framedSetsUnlocked(album)), [album]);
  // what the person could spend: the Dewdrops the shelf opened with (or the Wardrobe's own snapshot), or more
  const [openedWith] = useState(() => useProgress.getState().dew);
  const budget = budgetProp ?? Math.max(openedWith, dew);
  const trigger = useStage((s) => s.trigger);
  const [confirm, setConfirm] = useState<DecorItem | null>(null);
  const [locked, setLocked] = useState<DecorItem | null>(null);
  const [announce, setAnnounce] = useState('');
  const supporter = useHasSupporter();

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
  // (b11) a Supporter pack piece is the person's with the pack (every other piece as before)
  const isOwned = (item: DecorItem) => !!item.isDefault || (item.supporter ? itemOwned(item, owned, supporter) : owned.includes(item.id));

  const stateOf = (item: DecorItem): CardState => {
    if (isPlaced(placedIds, item.id)) return { kind: 'placed' };
    if (isOwned(item)) return item.isDefault ? { kind: 'free' } : { kind: 'owned' };
    if (lockedBySupporter(item, owned, supporter)) return { kind: 'locked' };
    if (item.set) return { kind: 'free' };
    return { kind: 'price' };
  };
  const shows = (item: DecorItem) =>
    wardrobeShows({ id: item.id, price: item.price, minStage: item.minStage, isDefault: item.isDefault, set: item.set }, { owned, stage, budget, framesOffered });
  const sections = DECOR_SECTIONS.map((s) => ({ ...s, items: s.items.filter(shows) })).filter((s) => s.items.length > 0);
  // (b11) a set shows when all four of its pieces do
  const sets = DECOR_SETS.filter((set) => set.pieces.every(shows));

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
    // (a free piece you take is yours from then on; a pack piece stays the pack's: never granted)
    if (!item.isDefault && !item.supporter) pet.grant(item.id);
    pet.placeDecor(item.id);
    sound.play('garden_unlock');
    trigger('happy');
    setAnnounce(`${item.name} placed.`);
  };

  /** (b11) "Place the whole set": all four pieces out in one change, or (all four out already) all four off. */
  const pressSet = (set: DecorSet) => {
    // (the whole island shows: the set's pieces stand in four places)
    setSlot(null);
    const decor = usePet.getState().decor;
    const wasPlaced = setPlaced(decor, set);
    usePet.setState({ decor: toggleSet(decor, set) });
    if (wasPlaced) {
      sound.play('ui_toggle_off');
      setAnnounce(`${set.name} is back on the shelf.`);
      return;
    }
    sound.play('garden_unlock');
    trigger('happy');
    setAnnounce(`${set.name} placed: ${set.pieces.map((p) => p.name).join(', ')}.`);
  };

  const press = (item: DecorItem) => {
    setSlot(item.slot);
    const state = stateOf(item);
    if (state.kind === 'price') {
      setConfirm(item);
      return;
    }
    if (state.kind === 'locked') {
      sound.play('ui_tap_soft');
      setLocked(item);
      return;
    }
    toggle(item);
  };

  const buy = (item: DecorItem) => {
    // Read live state: a second tap from the closing dialog must never charge again. (b11: a pack piece is never
    // bought with Dewdrops.)
    if (usePet.getState().owned.includes(item.id) || item.supporter) {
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

  const boughtAny = owned.some((id) => DECOR_SECTIONS.some((s) => s.items.some((i) => i.id === id && !i.isDefault)));

  return (
    <section ref={ref} aria-labelledby="island-shelf-title" className={className}>
      {/* (no "Nothing placed yet" count: the free defaults are out and say "Placed"; each card says what it is) */}
      <h2 id="island-shelf-title" className="mb-1 font-display text-lg font-semibold text-ink">
        Island pieces
      </h2>
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        {boughtAny ? 'Your pieces stay yours. Swap or take them off any time.' : 'Make the island yours. Pieces stay yours for good, and you can swap them any time.'}
      </p>
      {!cottageHere && (
        <p className="mb-3 rounded-2xl bg-surface-2 p-3 text-sm text-ink-soft">
          {placeName} stands something else where the cottage is, so cottage paint, frames, the chime and the bunting show in places with your cottage.
        </p>
      )}
      <div className="flex flex-col gap-5">
        {sets.length > 0 && (
          <div role="group" aria-labelledby="island-sets">
            <div className="mb-2">
              <h3 id="island-sets" className="font-display text-base font-semibold text-ink">
                Sets
              </h3>
              <p className="text-xs font-semibold text-ink-soft">Four matching pieces. Place them all at once, or one at a time below.</p>
            </div>
            {/* (one card a row: on a wide screen the shelf is a narrow side panel, where two cards squeezed the button) */}
            <div className="flex flex-col gap-2.5">
              {sets.map((set) => (
                <SetCard key={set.id} set={set} placed={setPlaced(placedIds, set)} owned={set.pieces.every(isOwned)} onPress={() => pressSet(set)} />
              ))}
            </div>
          </div>
        )}
        {sections.map((section) => (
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
      <LockedCard
        thing={locked && { name: locked.name, description: locked.description, art: <DecorArt item={locked} size={84} />, note: `${locked.where} · ${showsLabel(locked)}` }}
        onClose={() => setLocked(null)}
      />
    </section>
  );
}

export default IslandShelf;
