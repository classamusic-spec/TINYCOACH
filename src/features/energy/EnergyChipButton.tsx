/**
 * Today's header chip (batch b7, energy), the chip itself: the day's energy as one small pill — its sticker and
 * "Energy: low" — or, before an answer, "How’s your energy?". A tap opens the question card to set or change it
 * (EnergyCard.tsx). Lazy, with its sticker and the card (no imports of its own at run time: a lazy chunk that fetched
 * more made the bundler split a shared first-load file); Today's header holds its place (EnergyChip.tsx). The pill is
 * 26 px tall; its touch target is 44 px.
 */
import { useState } from 'react';
import clsx from 'clsx';
import { EnergySticker } from '@/design-system/stickers/energy';
import { useEnergy } from '@/stores/energyStore';
import type { DateKey } from '@/utils/time';
import { EnergyCard } from './EnergyCard';
import { ENERGY_WORDS } from './actions';

export function EnergyChipButton({ day, className }: { day: DateKey; className?: string }) {
  const energy = useEnergy((s) => s.days[day] ?? null);
  const word = energy ? ENERGY_WORDS[energy].toLowerCase() : null;
  const [open, setOpen] = useState(false);
  // (once opened, the card stays mounted, so it can slide away)
  const [used, setUsed] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        // (its name starts with what it shows, for voice control)
        aria-label={word ? `Energy: ${word}. Change today’s energy` : undefined}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
        data-testid="energy-chip"
        data-energy={energy ?? 'none'}
        className={clsx('group -my-[9px] inline-flex shrink-0 items-center py-[9px]', className)}
      >
        <span
          className={clsx(
            'inline-flex h-[26px] items-center gap-1 rounded-full pr-2.5 text-[0.76rem] leading-none font-extrabold whitespace-nowrap ring-1 transition group-hover:brightness-[0.97] group-active:scale-[0.97]',
            energy ? 'pl-[3px]' : 'pl-2.5',
            energy === 'low'
              ? 'bg-[#e9f6da] text-[#3f7a2a] ring-[#c4e3a4] dark:bg-[#22392a] dark:text-[#bfe69a] dark:ring-[#335239]'
              : 'bg-surface-2 text-ink-soft ring-line dark:bg-surface-3',
            'hc:text-ink hc:ring-2 hc:ring-ink',
          )}
        >
          {energy && <EnergySticker energy={energy} size={22} className="block shrink-0" />}
          {word ? `Energy: ${word}` : 'How’s your energy?'}
        </span>
      </button>
      {used && <EnergyCard day={day} mode="change" open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
