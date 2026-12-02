/**
 * Hats and places as cards, and how they are bought, worn and chosen (Island → Wardrobe and Places). Only things you
 * own or can get now reach these cards (journal/pages.ts `wardrobeShows`, `placeShows`), so a card is "On", "Owned" or
 * shows its price; there are no locked or resting cards. Buying asks first, charges once (a second tap on the closing
 * dialog never charges again), and says how many more Dewdrops it needs when there aren't enough.
 */
import { useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Button, Dialog, DewdropIcon, haptic, toast } from '@/design-system';
import { ITEM_STICKERS } from '@/design-system/stickers/items';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import type { CatalogItem } from './catalog';

/** A catalog item's drawn sticker (hats and places); decorative, the item's name carries the meaning. */
export function ItemArt({ item, size, className }: { item: CatalogItem; size: number; className?: string }) {
  const Art = ITEM_STICKERS[item.sticker];
  return <Art size={size} className={className} />;
}

export function ItemCard({ item, owned, equipped, onPress }: { item: CatalogItem; owned: boolean; equipped: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-pressed={equipped}
      className={clsx(
        'relative flex min-h-36 flex-col items-center justify-between gap-1 rounded-[1.4rem] p-3 text-center ring-2 transition active:scale-[0.97] reduced:active:scale-100',
        equipped ? 'bg-mint/70 ring-primary dark:bg-[#22382a] hc:ring-ink' : 'bg-surface ring-line',
      )}
    >
      <ItemArt item={item} size={56} className="mt-0.5 shrink-0" />
      <span className="font-display text-[0.95rem] leading-tight font-semibold text-ink">{item.name}</span>
      {equipped ? (
        <span className="flex items-center gap-1 rounded-full bg-primary-strong px-2.5 py-1 text-xs font-extrabold text-on-primary">
          <Check size={14} aria-hidden /> On
        </span>
      ) : owned ? (
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft">Owned</span>
      ) : (
        <span className="flex items-center gap-1 rounded-full bg-[#e6f4fb] px-2.5 py-1 font-display text-sm font-semibold text-[#1f6fa8] dark:bg-[#1d3340] dark:text-[#9fd8f5] hc:bg-surface hc:text-ink hc:ring-1 hc:ring-ink">
          <DewdropIcon size={16} /> {item.price}
        </span>
      )}
    </button>
  );
}

/** The Dewdrops you have, at the top of the Wardrobe (Home's HUD no longer shows it). */
export function DewCount({ dew, className }: { dew: number; className?: string }) {
  return (
    <p
      id="tc-dew-target"
      role="img"
      aria-label={`${dew} Dewdrops`}
      className={clsx(
        'inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#e6f4fb] py-1.5 pr-4 pl-2 font-display font-semibold text-[#1f6fa8] ring-1 ring-[#c9e6f5] dark:bg-[#1d3340] dark:text-[#9fd8f5] dark:ring-[#2b4a5c] hc:bg-surface hc:text-ink hc:ring-ink',
        className,
      )}
    >
      <DewdropIcon size={24} />
      <span className="text-[1.15rem] tabular-nums">{dew}</span>
      <span className="text-sm">Dewdrops</span>
    </p>
  );
}

/** Tap a card: wear or choose what you own, or ask before buying. Returns the press handler and the buy dialog. */
export function useCatalogShop() {
  const [confirm, setConfirm] = useState<CatalogItem | null>(null);
  const dew = useProgress((s) => s.dew);
  const trigger = useStage((s) => s.trigger);

  const press = (item: CatalogItem) => {
    const pet = usePet.getState();
    if (item.minStage && useProgress.getState().stage < item.minStage) return; // (never shown before its form)
    const owned = pet.owned.includes(item.id) || item.price === 0;
    if (!owned) {
      setConfirm(item);
      return;
    }
    if (item.kind === 'hat') {
      const on = pet.equippedHat === item.id;
      pet.equipHat(on ? null : item.id);
      sound.play(on ? 'ui_toggle_off' : 'pet_happy_chime');
      if (!on) trigger('happy');
    } else {
      pet.setEnvironment(item.id);
      sound.play('garden_unlock');
      trigger('excited');
    }
  };

  const buy = (item: CatalogItem) => {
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
    if (item.kind === 'hat') pet.equipHat(item.id);
    else pet.setEnvironment(item.id);
    sound.play('garden_unlock');
    haptic('celebrate');
    trigger('celebrate');
    toast({ icon: <ItemArt item={item} size={34} />, title: `${item.name} unlocked!` });
    setConfirm(null);
  };

  const dialog = (
    <Dialog
      open={!!confirm}
      onClose={() => setConfirm(null)}
      title={confirm?.name ?? ''}
      actions={
        confirm && (
          <>
            <Button block size="lg" onClick={() => buy(confirm)} disabled={dew < confirm.price} icon={<DewdropIcon size={20} />}>
              {dew < confirm.price ? `Need ${confirm.price - dew} more` : `Unlock for ${confirm.price}`}
            </Button>
            <Button block variant="ghost" onClick={() => setConfirm(null)}>
              Maybe later
            </Button>
          </>
        )
      }
    >
      {confirm && <ItemArt item={confirm} size={88} className="mx-auto mb-2 block" />}
      <p>{confirm?.description}</p>
      <p className="mt-2 text-sm">You have {dew} Dewdrops. Earned from tiny steps — never bought with money.</p>
    </Dialog>
  );

  return { press, dialog };
}
