/**
 * Small layout pieces shared by the adult feature screens (top bars,
 * section cards, link rows, empty states). Candidates to promote into the
 * design system later.
 */
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { IconButton } from '@/design-system';
import { sound } from '@/sound/soundEngine';

export function useGoBack(fallback = '/') {
  const navigate = useNavigate();
  return () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    sound.play('ui_back_soft');
    if (idx > 0) navigate(-1);
    else navigate(fallback);
  };
}

export function TopBar({
  title,
  onBack,
  right,
  className,
  glass,
}: {
  title?: ReactNode;
  onBack?: () => void;
  right?: ReactNode;
  className?: string;
  glass?: boolean;
}) {
  return (
    <header className={clsx('flex min-h-14 items-center gap-2', className)}>
      {onBack ? (
        <IconButton label="Back" tone={glass ? 'glass' : 'surface'} onClick={onBack}>
          <ChevronLeft size={24} />
        </IconButton>
      ) : (
        <span className="size-12" aria-hidden />
      )}
      <div className="min-w-0 flex-1 text-center font-display text-lg font-semibold text-ink">{title}</div>
      <div className="flex min-w-12 items-center justify-end gap-2">{right}</div>
    </header>
  );
}

export function SectionCard({
  title,
  icon,
  description,
  children,
  className,
  id,
}: {
  title?: string;
  icon?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={clsx('card-soft p-5', className)} aria-label={title}>
      {title && (
        <div className="mb-2 flex items-center gap-2.5">
          {icon && (
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-forest dark:text-lime">
              {icon}
            </span>
          )}
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
        </div>
      )}
      {description && <p className="mb-3 text-sm text-ink-soft">{description}</p>}
      {children}
    </section>
  );
}

export function LinkRow({
  to,
  href,
  icon,
  label,
  description,
  onClick,
}: {
  to?: string;
  href?: string;
  icon?: ReactNode;
  label: string;
  description?: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      {icon && (
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-surface-2 text-xl text-forest dark:text-lime">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{label}</span>
        {description && <span className="block text-sm text-ink-soft">{description}</span>}
      </span>
      {href ? <ExternalLink size={18} className="text-ink-faint" /> : <ChevronRight size={20} className="text-ink-faint" />}
    </>
  );
  const cls =
    'flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-surface-2 active:scale-[0.99]';
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls} onClick={() => sound.play('ui_tap_soft')}>
        {inner}
      </a>
    );
  }
  if (to) {
    return (
      <Link to={to} className={cls} onClick={() => sound.play('ui_tap_soft')}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      onClick={() => {
        sound.play('ui_tap_soft');
        onClick?.();
      }}
    >
      {inner}
    </button>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  /** Drawn art (e.g. <HabitIcon size={48} />), decorative. */
  icon: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-soft flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 grid size-20 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f4fbe6,#d7efb8)] shadow-[0_10px_24px_-14px_rgba(36,75,58,0.6)] dark:bg-[radial-gradient(circle_at_35%_30%,#34503c,#22382a)]">
        <span aria-hidden className="grid place-items-center">{icon}</span>
      </div>
      <h3 className="text-xl font-semibold text-ink">{title}</h3>
      {body && <p className="mt-1.5 max-w-xs text-ink-soft">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Badge({
  children,
  tone = 'leaf',
  className,
}: {
  children: ReactNode;
  tone?: 'leaf' | 'honey' | 'lavender' | 'sky' | 'neutral' | 'coral';
  className?: string;
}) {
  const tones: Record<string, string> = {
    leaf: 'bg-[#e4f5d2] text-[#2f6a2a] dark:bg-[#2b4630] dark:text-lime',
    honey: 'bg-[#fff1c7] text-[#7a5408] dark:bg-[#4a3a12] dark:text-sun',
    lavender: 'bg-[#ece8fb] text-[#4d3f91] dark:bg-[#33304f] dark:text-lavender',
    sky: 'bg-[#e2f2fc] text-[#1f5f8c] dark:bg-[#1f3a4d] dark:text-sky',
    neutral: 'bg-surface-2 text-ink-soft',
    coral: 'bg-[#fbe5e0] text-[#97412f] dark:bg-[#4a2b25] dark:text-coral',
  };
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Renders overlays (Sheet/Dialog) at <body> level so they sit above the
 * fixed bottom nav — <Page> creates its own stacking context.
 */
export function Portal({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return <>{children}</>;
  return createPortal(children, document.body);
}
