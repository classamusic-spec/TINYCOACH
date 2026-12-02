import { NavLink, Outlet, useLocation } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system';
import { NavCoach, NavGarden, NavHabits, NavHome, NavSettings } from '@/design-system/navIcons';
import { useStage } from '@/game/scene/stageStore';
import { useWatch } from '@/features/watch/watchStore';

const NAV = [
  { to: '/', label: 'Home', icon: NavHome, end: true },
  { to: '/habits', label: 'Habits', icon: NavHabits },
  { to: '/coach', label: 'Coach', icon: NavCoach },
  { to: '/garden', label: 'Garden', icon: NavGarden },
  { to: '/settings', label: 'Settings', icon: NavSettings },
] as const;

/** Routes whose desktop layout keeps a 470px panel on the right (the nav centres in the world area). */
const WORLD_PANEL_ROUTES = ['/', '/garden', '/island'];

/**
 * Docked soft tab bar: an opaque surface that grows out of the bottom edge on
 * phones (safe-area aware) and floats as a rounded dock on desktop. The active
 * tab gets a candy "blob" that glides between tabs and a duotone icon fill.
 */
export function AppShell() {
  const cinematic = useStage((s) => s.cinematic);
  // flavor pass (watch): the nav also steps aside in Watch mode
  const watching = useWatch((s) => s.watching);
  const loc = useLocation();
  const reduce = useReducedMotion();
  const worldPanel = WORLD_PANEL_ROUTES.some((r) => (r === '/' ? loc.pathname === '/' : loc.pathname.startsWith(r)));
  return (
    // On the world screens (Home, Garden) this full-height wrapper sits above the fixed 3D canvas, so it must let
    // taps through: otherwise R3F never sees a tap on the companion. Their own panels, HUD, dock and the nav below
    // opt back in with pointer-events-auto; the opaque screens (Habits, Settings…) keep catching events as before.
    <div className={clsx('relative min-h-dvh', worldPanel && 'pointer-events-none')}>
      <Outlet />
      <nav
        aria-label="Main"
        className={clsx(
          'pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center transition-[transform,opacity] duration-500 lg:bottom-5 lg:px-6',
          worldPanel && 'lg:right-[470px]',
          (cinematic || watching) && 'translate-y-[120%] opacity-0',
        )}
      >
        <div
          className={clsx(
            'pointer-events-auto relative flex w-full items-stretch justify-around bg-surface px-1.5 pt-1.5 pb-[max(10px,var(--safe-bottom))] max-[380px]:px-0.5',
            'rounded-t-[1.9rem] border-t border-line shadow-[0_-16px_36px_-24px_rgb(var(--tc-shadow)/0.6),0_1px_0_rgba(255,255,255,0.6)_inset]',
            'lg:max-w-[30rem] lg:rounded-[1.9rem] lg:border lg:pb-1.5 lg:shadow-[0_18px_40px_-20px_rgb(var(--tc-shadow)/0.55)]',
          )}
        >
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
                // min-w-0: five equal tabs even when a label is wide (larger text on a 320 px phone pushed "Settings"
                // off the screen)
                className="group relative flex min-h-[3.75rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl"
                aria-current={active ? 'page' : undefined}
              >
                <span className="relative grid h-8 w-[3.3rem] max-w-full place-items-center">
                  {active && (
                    <motion.span
                      layoutId="nav-blob"
                      className="absolute inset-0 rounded-full bg-[#e2f3cd] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] dark:bg-[#cdeeb0]"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 32 }}
                    />
                  )}
                  <motion.span
                    className="relative"
                    initial={false}
                    animate={reduce ? undefined : { scale: active ? 1.08 : 1, y: active ? -1 : 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                  >
                    <Icon
                      active={active}
                      size={25}
                      className={clsx('transition-colors', active ? 'text-forest' : 'text-ink-soft group-hover:text-ink')}
                    />
                  </motion.span>
                </span>
                <span
                  className={clsx(
                    'max-w-full text-[0.7rem] leading-none font-extrabold tracking-wide transition-colors max-[380px]:tracking-normal',
                    active ? 'text-forest dark:text-lime' : 'text-ink-soft',
                  )}
                >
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
