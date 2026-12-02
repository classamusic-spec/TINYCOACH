/**
 * The Island journal's one page template (flavor pass, journal track). Every page uses the same parts, so the journal
 * reads as one book instead of eleven shelves:
 * - `JournalPage`: a back control, the page's sticker and noun title, one literal sentence, then the items;
 * - `ItemGrid` + `ItemCard`: items as cards (drawn art on a soft tile, a name, a small line);
 * - `JournalDetail`: the one detail sheet (a large drawing on a tinted panel, a note, a dated line, one way back).
 * Nothing here is locked or greyed: pages list only what you have.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import clsx from 'clsx';
import { ChevronLeft } from 'lucide-react';
import { Button, Dialog, focusQuietly } from '@/design-system';
import { LazyJournalArt } from '@/design-system/stickers/journalLazy';
import { sound } from '@/sound/soundEngine';
import { focusLost, journalFocus } from './focus';
import { ISLAND_HOME, PAGE_TITLES, type JournalPageId } from './pages';

/** "Dec 3" this year, "Dec 3, 2025" otherwise. Day keys are calendar days, so they are formatted in UTC. */
export function dayLabel(day: string, today = new Date()): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return '';
  try {
    const sameYear = y === today.getFullYear();
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC', ...(sameYear ? {} : { year: 'numeric' }) }).format(
      new Date(Date.UTC(y, m - 1, d)),
    );
  } catch {
    return day;
  }
}

/** "Dec 3" for an ISO time (a postcard's arrival). */
export function isoDayLabel(iso: string): string {
  const t = new Date(iso);
  if (!Number.isFinite(t.getTime())) return '';
  const sameYear = t.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) }).format(t);
}

/**
 * The page's back control: back to wherever you were (the landing, or Home if a card brought you here). Opened
 * straight from an address, there is nowhere to go back to, so it opens the landing.
 */
export function useJournalBack(): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    sound.play('ui_back_soft');
    if (location.key !== 'default') navigate(-1);
    else navigate(ISLAND_HOME, { replace: true });
  };
}

export function JournalPage({
  id,
  intro,
  children,
  className,
}: {
  id: Exclude<JournalPageId, 'memories'>;
  /** One literal sentence (left out for a body that brings its own). */
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const back = useJournalBack();
  const title = PAGE_TITLES[id];
  // the tile that opened this page has left the screen: its title takes focus (quietly), so a screen reader says
  // where you are and Tab starts here
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    journalFocus.lastPage = id;
    if (focusLost()) focusQuietly(heading.current, { preventScroll: true });
  }, [id]);
  return (
    <section aria-labelledby={`journal-${id}-title`} className={clsx('flex flex-col', className)} data-journal-page={id}>
      <button
        type="button"
        onClick={back}
        className="-ml-2 flex min-h-11 items-center gap-0.5 self-start rounded-full pr-3.5 pl-1.5 text-sm font-extrabold text-ink-soft transition hover:bg-surface-2 hover:text-ink active:scale-[0.97] reduced:active:scale-100 hc:text-ink"
      >
        <ChevronLeft size={20} aria-hidden />
        Back
      </button>
      <header className="mt-1 mb-4 flex items-center gap-3">
        <LazyJournalArt page={id} size={52} className="shrink-0" />
        <div className="min-w-0">
          <h2 ref={heading} id={`journal-${id}-title`} tabIndex={-1} className="font-display text-[1.35rem] leading-tight font-semibold text-ink outline-none">
            {title}
          </h2>
          {intro && <p className="mt-0.5 text-sm font-semibold text-ink-soft">{intro}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

/** A titled group of items on a page (a postcard set, the stories). */
export function ItemGroup({ id, title, aside, children, className }: { id: string; title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={clsx('mb-5 last:mb-0', className)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id={id} className="flex min-w-0 items-center gap-1.5 font-display text-base font-semibold text-ink">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Items as cards: three across on a phone and in the desktop panel. */
export function ItemGrid({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <ul className={clsx('grid grid-cols-3 gap-2', className)} aria-label={label}>
      {children}
    </ul>
  );
}

/**
 * One kept thing as a card. `art` is its drawing; `tone`/`toneStyle` tint the card (a place's sky, a postcard's
 * paper). Tapping it opens the page's detail sheet.
 */
export function ItemCard({
  art,
  name,
  meta,
  badge,
  label,
  onOpen,
  tone,
  toneStyle,
  tilt,
  pressed,
  textTone,
}: {
  art: ReactNode;
  name: string;
  meta?: string;
  badge?: ReactNode;
  /** The accessible name when it should say more than the name (a date, copies). */
  label?: string;
  onOpen?: () => void;
  tone?: string;
  toneStyle?: CSSProperties;
  /** A small tilt in degrees (pressed flowers lie a little askew). */
  tilt?: number;
  pressed?: boolean;
  /** Text colour on a fixed light tint (a postcard's paper stays light in dark mode too). */
  textTone?: string;
}) {
  const body = (
    <>
      <span className="grid shrink-0 place-items-center">{art}</span>
      <span className={clsx('line-clamp-2 text-[0.72rem] leading-tight font-bold', textTone ?? 'text-ink')}>{name}</span>
      {meta && <span className={clsx('text-[0.66rem] leading-tight font-bold', textTone ?? 'text-ink-soft')}>{meta}</span>}
      {badge && <span className="absolute top-1.5 right-1.5">{badge}</span>}
    </>
  );
  const cls = clsx(
    'relative flex min-h-[7.2rem] w-full flex-col items-center justify-center gap-1 rounded-2xl px-1.5 pt-2 pb-2 text-center shadow-[0_6px_14px_-10px_rgba(40,50,30,0.55)] ring-1 ring-black/5 dark:ring-white/5 hc:ring-2 hc:ring-ink',
    tone ?? 'bg-surface',
    onOpen && 'transition active:scale-95 reduced:active:scale-100',
    pressed && 'ring-2 ring-primary',
  );
  const style: CSSProperties = { ...toneStyle, ...(tilt ? { transform: `rotate(${tilt}deg)` } : {}) };
  return (
    <li className="list-none">
      {onOpen ? (
        <button
          type="button"
          onClick={() => {
            sound.play('ui_tap_soft');
            onOpen();
          }}
          aria-label={label}
          aria-pressed={pressed}
          className={cls}
          style={style}
        >
          {body}
        </button>
      ) : (
        <div className={cls} style={style} aria-label={label} role={label ? 'group' : undefined}>
          {body}
        </div>
      )}
    </li>
  );
}

/** A plain note under a page's items (the next first, the next islet, what brings more visitors). */
export function PageNote({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx('mt-4 rounded-2xl bg-surface-2 px-3.5 py-3 text-sm font-semibold text-ink-soft hc:text-ink hc:ring-1 hc:ring-ink', className)}>{children}</p>;
}

/**
 * The one detail sheet: the item's drawing large on a tinted panel, its note, a dated line, and one way back.
 * `actions` go above the way back (Try it, Wear it).
 */
export function JournalDetail({
  open,
  onClose,
  title,
  art,
  tone,
  toneStyle,
  note,
  meta,
  backLabel,
  actions,
  hero,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Instead of the tinted art panel: a top block of its own (a postcard's front). */
  hero?: ReactNode;
  art?: ReactNode;
  tone?: string;
  toneStyle?: CSSProperties;
  note?: ReactNode;
  meta?: ReactNode;
  backLabel: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          {actions}
          <Button block variant="secondary" onClick={onClose}>
            {backLabel}
          </Button>
        </>
      }
    >
      {hero}
      {art && !hero && (
        <div className={clsx('mt-1 grid h-36 place-items-center rounded-2xl ring-1 ring-black/5 dark:ring-white/5', tone ?? 'bg-surface-2')} style={toneStyle}>
          {art}
        </div>
      )}
      {note && <p className="mt-3 font-semibold text-ink">{note}</p>}
      {meta && <p className="mt-2 text-sm font-bold text-ink-soft">{meta}</p>}
      {children}
    </Dialog>
  );
}

/** A small count badge on a card (a keepsake found twice). */
export function CopiesBadge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-white/90 px-1.5 text-[0.65rem] font-extrabold text-[#5d5040] dark:bg-[#0e1913]/80 dark:text-cream" aria-hidden>
      {children}
    </span>
  );
}
