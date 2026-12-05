/**
 * The Supporter pack's small label (b11 contract; the pack track styles the page it leads to). Shown on a pack item the
 * person can't use yet, instead of a price: calm, drawn, never a padlock-and-red "PREMIUM". `asLink` makes it the one
 * way to see the pack from there (the pack's page lives at `SUPPORTER_PACK_PATH`).
 */
import clsx from 'clsx';
import { Link } from 'react-router';

/** Where the Supporter pack's page lives (the pack track adds the route). */
export const SUPPORTER_PACK_PATH = '/supporter';

/** A little seed with a heart leaf: the pack's mark. */
export function SupporterMark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className={className}>
      <path d="M10 18c-3.6 0-6-2.3-6-5.4 0-3.3 2.6-5.6 6-5.6s6 2.3 6 5.6C16 15.7 13.6 18 10 18Z" fill="#f6d6a8" stroke="#244b3a" strokeWidth="1.3" />
      <path d="M10 7.2c-.3-2 .6-3.9 2.6-4.9 1.2-.6 2.6-.4 3.1.6.5 1-.1 2.3-1.3 2.9-1.6.8-3.1 1-4.4 1.4Z" fill="#9ed37a" stroke="#244b3a" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M8.2 12.4c.6-.9 1.8-.6 1.8.4 0-1 1.2-1.3 1.8-.4.6.9-.4 2-1.8 2.8-1.4-.8-2.4-1.9-1.8-2.8Z" fill="#e86f6f" />
    </svg>
  );
}

const PILL = 'inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#fbefd9] px-2.5 text-[0.78rem] font-bold text-[#5b4320] ring-1 ring-[#e9cf9f] dark:bg-[#3a2f1d] dark:text-[#f6d6a8] dark:ring-[#6b5530]';

/** "Supporter pack": as a plain label, or (asLink) a link to the pack's page. */
export function SupporterLabel({ asLink = false, className }: { asLink?: boolean; className?: string }) {
  const body = (
    <>
      <SupporterMark />
      Supporter pack
    </>
  );
  return asLink ? (
    <Link to={SUPPORTER_PACK_PATH} className={clsx(PILL, 'min-h-11 hover:underline', className)}>
      {body}
    </Link>
  ) : (
    <span className={clsx(PILL, className)}>{body}</span>
  );
}
