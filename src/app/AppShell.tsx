import { Link, Outlet, useLocation } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system';
import { NavHabits, NavHome, NavIsland, NavSettings } from '@/design-system/navIcons';
import { useStage } from '@/game/scene/stageStore';
import { useWatch } from '@/features/watch/watchStore';
// (b7 marks) the monthly time-lapse: the nav steps aside while it plays; its layer is a lazy chunk
import { useTimelapse } from '@/features/marks/timelapseStore';
import { TimelapseHost } from '@/features/marks/TimelapseHost';
// (b8 stories) a plant's story, over Home, the Island screen and the habit page; its sheet is a lazy chunk
import { PlantStoryHost } from '@/features/plants/story/PlantStoryHost';
// b11 (Mallow's house): a peek inside — the nav steps aside while it is open; its controls are a lazy chunk
import { usePeek } from '@/features/house/peekStore';
import { PeekHost } from '@/features/house/PeekHost';
import { useShown } from '@/features/disclosure/unlocks';

/**
 * Home · Habits · Island · Settings (flavor pass). The Island tab appears from the second day showed up (on app open
 * or a new day, with its introduction: features/disclosure); /garden still lights it until the journal's redirect.
 * The demo coach left the bar: it lives at /coach, reached from Settings → Help and Today's brain dump.
 */
const NAV = [
  { to: '/', label: 'Home', icon: NavHome },
  { to: '/habits', label: 'Habits', icon: NavHabits },
  { to: '/island', label: 'Island', icon: NavIsland, id: 'tc-nav-island', also: '/garden' },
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
  const timelapse = useTimelapse((s) => s.open);
  const peeking = usePeek((s) => s.open);
  const loc = useLocation();
  const reduce = useReducedMotion();
  const worldPanel = WORLD_PANEL_ROUTES.some((r) => (r === '/' ? loc.pathname === '/' : loc.pathname.startsWith(r)));
  const island = useShown('island');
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
          (cinematic || watching || timelapse || peeking) && 'translate-y-[120%] opacity-0',
        )}
        inert={peeking}
      >
        <div
          className={clsx(
            'pointer-events-auto relative flex w-full items-stretch justify-around bg-surface px-1.5 pt-1.5 pb-[max(10px,var(--safe-bottom))] max-[380px]:px-0.5',
            'rounded-t-[1.9rem] border-t border-line shadow-[0_-16px_36px_-24px_rgb(var(--tc-shadow)/0.6),0_1px_0_rgba(255,255,255,0.6)_inset]',
            'lg:max-w-[30rem] lg:rounded-[1.9rem] lg:border lg:pb-1.5 lg:shadow-[0_18px_40px_-20px_rgb(var(--tc-shadow)/0.55)]',
          )}
        >
          {NAV.filter((item) => island || item.to !== '/island').map((item) => {
            const active =
              item.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(item.to) || ('also' in item && loc.pathname.startsWith(item.also));
            const Icon = item.icon;
            return (
              // (a Link: the Island tab is also current on /garden, which NavLink's own matching can't say)
              <Link
                key={item.to}
                to={item.to}
                id={'id' in item ? item.id : undefined}
                onClick={() => {
                  if (!active) {
                    sound.play('ui_tap_soft');
                    haptic('light');
                  }
                }}
                // min-w-0: equal tabs on a 320 px phone. Icons only (owner, 2026-12-05: "remove the text under the bottom nav
                // icons and make them slightly larger"); each tab's name stays for screen readers (and as a tooltip), and
                // the bar keeps its height so nothing above it moves
                title={item.label}
                className="group relative flex min-h-[3.75rem] min-w-0 flex-1 flex-col items-center justify-center rounded-2xl"
                aria-current={active ? 'page' : undefined}
              >
                <span className="relative grid h-11 w-[3.9rem] max-w-full place-items-center">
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
                      size={31}
                      className={clsx('transition-colors', active ? 'text-forest' : 'text-ink-soft group-hover:text-ink')}
                    />
                  </motion.span>
                </span>
                <span className="sr-only">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      <TimelapseHost />
      <PlantStoryHost />
      <PeekHost />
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
