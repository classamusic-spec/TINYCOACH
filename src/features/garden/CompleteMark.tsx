/**
 * The "complete" mark Garden keeps on a finished collection (a postcard set, the whole album, the keepsake shelf):
 * a small leaf-green rosette with a word. Its moment on Home comes once (features/home/moments/CollectionMoment.tsx);
 * the mark stays.
 */
import { CompleteRosette } from '@/design-system/stickers/momentsArt';

export function CompleteMark({ label = 'Complete' }: { label?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e6f4d8] py-0.5 pr-2.5 pl-0.5 align-middle font-sans text-xs font-extrabold whitespace-nowrap text-[#2f6b2a] ring-1 ring-[#c4e3a4] dark:bg-[#22392a] dark:text-lime dark:ring-[#335239] hc:bg-surface hc:text-ink hc:ring-ink">
      <CompleteRosette size={24} className="-my-1.5 shrink-0" />
      {label}
    </span>
  );
}
