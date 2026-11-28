import { NavLink, Outlet, useLocation } from 'react-router';
import { motion } from 'motion/react';
import clsx from 'clsx';
import { Home, ListChecks, MessageCircleHeart, Sprout, Settings } from 'lucide-react';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system';
import { useStage } from '@/game/scene/stageStore';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/habits', label: 'Habits', icon: ListChecks },
  { to: '/coach', label: 'Coach', icon: MessageCircleHeart },
  { to: '/garden', label: 'Garden', icon: Sprout },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

export function AppShell() {
  const cinematic = useStage((s) => s.cinematic);
  const loc = useLocation();
  return (
    <div className="relative min-h-dvh">
      <Outlet />
      <nav
        aria-label="Main"
        className={clsx(
          'fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(10px,var(--safe-bottom))] transition-all duration-500',
          cinematic && 'pointer-events-none translate-y-[120%] opacity-0',
        )}
      >
        <div className="glass flex w-full max-w-md items-stretch justify-between rounded-[1.75rem] px-1.5 py-1.5">
          {NAV.map((item) => {
            const active = item.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item ? item.end : false}
                onClick={() => {
                  if (!active) {
                    sound.play('ui_tap_soft');
                    haptic('light');
                  }
                }}
                className="relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.3rem] text-[0.72rem] font-bold"
                aria-current={active ? 'page' : undefined}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-[1.3rem] bg-[linear-gradient(180deg,#e9f7d6,#cfeab2)] shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] dark:bg-[linear-gradient(180deg,#2f4a37,#263d2e)]"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon
                  size={22}
                  strokeWidth={active ? 2.5 : 2}
                  className={clsx('relative', active ? 'text-forest dark:text-lime' : 'text-ink-soft')}
                />
                <span className={clsx('relative', active ? 'text-forest dark:text-lime' : 'text-ink-soft')}>
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** Standard opaque page wrapper for non-world screens. */
export function Page({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main
      className={clsx(
        'relative z-10 min-h-dvh bg-bg safe-px pt-[calc(var(--safe-top)+20px)] pb-[calc(var(--nav-h)+var(--safe-bottom)+28px)]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[1.9rem] leading-tight font-semibold text-ink">{title}</h1>
            {subtitle && <p className="mt-1 text-ink-soft">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
        </header>
        {children}
      </div>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(var(--nav-h)+var(--safe-bottom)+30px)] bg-[linear-gradient(to_bottom,transparent,var(--tc-bg)_60%)]"
      />
    </main>
  );
}
