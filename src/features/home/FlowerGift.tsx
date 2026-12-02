/**
 * The welcome gift, opened: the pressed flower on its paper, its name and little note, and where it's kept. Lazy
 * (WelcomeBack fetches it as the gift card appears), so the drawings and words stay out of the first load. Imports
 * nothing the first load holds.
 */
import { PressedFlowerArt, pressedFlowerName, pressedFlowerNote } from '@/design-system/stickers/pressedFlowers';

export { PressedFlowerArt };

export function FlowerGift({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <div className="card-soft pointer-events-auto relative flex items-start gap-3 p-3 pr-12" role="status" data-testid="welcome-flower">
      <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#fbf3e1] ring-1 ring-[#efdcb0] dark:bg-[#2c3a2e] dark:ring-[#3c4e3f]">
        <PressedFlowerArt id={id} size={58} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[1.02rem] leading-tight font-semibold text-ink">A pressed {pressedFlowerName(id).toLowerCase()}</span>
        <span className="mt-0.5 block text-[0.8rem] leading-snug text-ink-soft">{pressedFlowerNote(id)}</span>
        <span className="mt-1 block text-[0.8rem] font-extrabold text-primary-strong">Kept in your Island journal</span>
      </span>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-full text-ink-soft hover:bg-surface-2">
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
