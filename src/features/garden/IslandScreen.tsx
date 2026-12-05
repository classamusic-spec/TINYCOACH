/**
 * The Island screen (flavor pass, journal track; it was the Garden). The 3D island stays in view, as on the Garden:
 * a bottom sheet on phones (resting low so the companion shows, lifted by its handle) and a panel on the right on
 * wide screens. Three sub-tabs:
 * - **Journal** (`/island`, the default): one calm grid of pages, one page per kind of thing you and the companion
 *   keep (`/island/journal/<page>`), each shown only once it has something in it;
 * - **Wardrobe** (`/island/wardrobe`): hats and island pieces, only what you own and what you can get now, with the
 *   Dewdrops count; shown once the wardrobe is (`useUnlocked('wardrobe')`);
 * - **Places** (`/island/places`).
 * Old Garden addresses (`/garden`, `/garden?tab=…`) are sent to the right place, replacing the old address, so Back
 * still returns to where you were. Page bodies, the Wardrobe and Places load in their own chunk.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import clsx from 'clsx';
import { Button, Segmented, useToastSlot } from '@/design-system';
import { lazyModule, type LazyModule } from '@/design-system/stickers/lazyModule';
import { preloadJournalStickers } from '@/design-system/stickers/journalLazy';
import { useStage, useStageView } from '@/game/scene/stageStore';
import { useIslandFocus } from '@/game/scene/islandFocus';
// (b7 marks) the monthly time-lapse, played from the journal, has the whole screen while it plays
import { useTimelapse } from '@/features/marks/timelapseStore';
// b11 (Mallow's house): and so does a peek inside (its controls are their own layer)
import { usePeek } from '@/features/house/peekStore';
import { STAGES } from '@/game/rules/evolution';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { useUnlocked } from '@/features/disclosure/unlocks';
import { useProfile } from '@/stores/profileStore';
import { JournalLanding } from './journal/JournalLanding';
import { gardenRedirect, islandPath, parseIslandPath, type IslandRoute, type IslandTab } from './journal/pages';
import { IslandScreenContext, type IslandScreenApi } from './screenContext';
// b10 (Mallow's house): while Mallow is inside its cottage, where it is and a Knock button, under the header
import { HouseCueSlot } from '@/features/house/HouseSlot';

/** The journal's page bodies, the Wardrobe and Places (one chunk), fetched when needed or once the screen settles. */
const bodies = lazyModule(() => import('./journal/pageBodies'));

/** Where the landing was scrolled to, so coming back from a page returns to the same place. */
let landingScroll = 0;

/** Old Garden addresses and unknown Island ones land on the right place; everything else is the screen. */
export default function IslandRoute() {
  const { pathname, search } = useLocation();
  const wardrobeOpen = useUnlocked('wardrobe');
  if (pathname.toLowerCase().startsWith('/garden')) return <Navigate to={gardenRedirect(search, wardrobeOpen)} replace />;
  const route = parseIslandPath(pathname, wardrobeOpen);
  if ('redirect' in route) return <Navigate to={route.redirect} replace />;
  return <IslandScreen route={route} wardrobeOpen={wardrobeOpen} />;
}

function IslandScreen({ route, wardrobeOpen }: { route: Exclude<IslandRoute, { redirect: string }>; wardrobeOpen: boolean }) {
  useStageView('garden');
  const desktop = useIsDesktop();
  const navigate = useNavigate();
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const tab: IslandTab = route.tab;
  const page = route.tab === 'journal' ? route.page : null;
  const listRef = useRef<HTMLDivElement>(null);
  const setOverride = useStage((s) => s.setOverride);
  const timelapse = useTimelapse((s) => s.open);
  const peeking = usePeek((s) => s.open);
  const [preview, setPreview] = useState<number | null>(null);
  // Phones: the menu sheet rests low enough to show the companion and lifts by its handle (tap or drag).
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);

  useEffect(() => {
    setOverride(preview !== null ? { stage: preview } : null);
    // a form preview is for looking at the companion: lower the sheet out of the way
    if (preview !== null) setExpanded(false);
  }, [preview, setOverride]);
  useEffect(() => () => setOverride(null), [setOverride]);
  // plants and explore: "Show me" asks the camera to frame a plant or a find; on a phone the sheet goes back to its rest
  // so the island above it is in view (lead, at merge)
  const focusAsk = useIslandFocus((s) => (s.focus ? s.n : 0));
  useEffect(() => {
    if (focusAsk) setExpanded(false);
  }, [focusAsk]);
  // a preview belongs to the Forms page: leaving it returns to the companion's own form
  useEffect(() => {
    if (page !== 'forms') setPreview(null);
  }, [page]);

  // Wide screens: toasts stay in the world area above the nav, clear of the menu panel (D-067).
  const setToastSlot = useToastSlot((s) => s.setSlot);
  useEffect(() => {
    if (!desktop) {
      setToastSlot(null);
      return;
    }
    const publish = () => {
      const navTop = document.querySelector('nav[aria-label="Main"] > div')?.getBoundingClientRect().top ?? window.innerHeight - 94;
      setToastSlot({ edge: 'bottom', offset: Math.round(window.innerHeight - navTop + 12), left: 16, right: 470 + 16, single: true });
    };
    publish();
    window.addEventListener('resize', publish);
    return () => {
      window.removeEventListener('resize', publish);
      setToastSlot(null);
    };
  }, [desktop, setToastSlot]);

  // The journal's art now; its pages, the Wardrobe and Places once the screen has settled (a tap opens them at once).
  useEffect(() => {
    preloadJournalStickers();
    const t = window.setTimeout(() => void bodies.load(), 1200);
    return () => window.clearTimeout(t);
  }, []);

  // A page or another tab opens at its top; the landing comes back where it was.
  const onLanding = tab === 'journal' && !page;
  useLayoutEffect(() => {
    listRef.current?.scrollTo?.({ top: onLanding ? landingScroll : 0 });
  }, [tab, page, onLanding]);

  const api = useMemo<IslandScreenApi>(() => ({ preview, setPreview }), [preview]);
  const subtitle = tab === 'wardrobe' ? 'Looks, hats and pieces for the island.' : tab === 'places' ? `Places ${petName} can live.` : `Everything you and ${petName} keep.`;
  const tabs: { value: IslandTab; label: string }[] = [
    { value: 'journal', label: 'Journal' },
    ...(wardrobeOpen ? [{ value: 'wardrobe' as const, label: 'Wardrobe' }] : []),
    { value: 'places', label: 'Places' },
  ];

  return (
    <IslandScreenContext.Provider value={api}>
      <main className={clsx('pointer-events-none fixed inset-0 z-10 transition-opacity duration-300', (timelapse || peeking) && 'invisible opacity-0')} inert={peeking}>
        <h1 className="sr-only">Island</h1>
        <div className="flex items-start justify-between gap-3 px-4 pt-[calc(var(--safe-top)+12px)] lg:pr-[470px]">
          <div className="glass pointer-events-auto max-w-[min(22rem,100%)] rounded-[1.25rem] px-4 py-2">
            <p className="font-display text-[1.3rem] leading-tight font-semibold text-ink">Island</p>
            <p className="text-[0.8rem] font-bold text-ink-soft">{subtitle}</p>
          </div>
        </div>
        {/* b10: the "inside" cue (not over a form preview, whose pill takes this place) */}
        <div className="px-4 lg:pr-[470px]">
          <HouseCueSlot where="island" hidden={preview !== null} />
        </div>
        {preview !== null && (
          <div className="pointer-events-auto absolute inset-x-0 top-[calc(var(--safe-top)+86px)] flex justify-center lg:right-[470px]">
            <button type="button" onClick={() => setPreview(null)} className="glass flex min-h-11 items-center gap-2 rounded-full px-4 font-bold text-ink">
              Previewing {STAGES[preview]?.name} · tap to return
            </button>
          </div>
        )}
        <section
          aria-label="Island menu"
          className={clsx(
            'pointer-events-auto absolute flex flex-col bg-surface/95 shadow-[0_-18px_50px_-24px_rgba(20,40,30,0.45)] ring-1 ring-line backdrop-blur-xl',
            desktop
              ? 'top-4 right-4 bottom-4 w-[440px] rounded-[2rem]'
              : // Phones rest the sheet at 40% (520 px tall at most), so a short phone still shows a full row of cards
                // with the companion above; the handle lifts it to just under the header.
                clsx(
                  'inset-x-0 bottom-0 rounded-t-[2rem] transition-[top] duration-300 ease-out reduced:transition-none',
                  expanded ? 'top-[calc(var(--safe-top)+80px)]' : 'top-[max(40dvh,calc(100dvh-520px))]',
                ),
          )}
        >
          {!desktop && (
            <button
              type="button"
              className="mx-auto -my-2 flex h-11 w-28 shrink-0 cursor-grab touch-none items-center justify-center"
              aria-label={expanded ? 'Collapse the island menu' : 'Expand the island menu'}
              aria-expanded={expanded}
              onClick={() => {
                if (!drag.current?.moved) setExpanded((v) => !v);
              }}
              onPointerDown={(e) => {
                drag.current = { y: e.clientY, moved: false };
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                const dy = e.clientY - drag.current.y;
                if (Math.abs(dy) > 24) {
                  drag.current.moved = true;
                  setExpanded(dy < 0);
                }
              }}
              onPointerUp={() => {
                window.setTimeout(() => (drag.current = null), 0);
              }}
            >
              <span className="h-1.5 w-11 rounded-full bg-ink-faint/45" />
            </button>
          )}
          {!page && (
            <div className="px-4 pt-4 max-lg:pt-1 lg:px-5">
              <Segmented label="Island section" value={tab} onChange={(t) => navigate(islandPath(t), { replace: true })} options={tabs} />
            </div>
          )}
          <div
            ref={listRef}
            onScroll={(e) => {
              if (onLanding) landingScroll = e.currentTarget.scrollTop;
            }}
            className={clsx(
              'no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(var(--nav-h)+var(--safe-bottom)+24px)] [scroll-padding-bottom:calc(var(--nav-h)+var(--safe-bottom)+24px)] lg:px-5 lg:pb-6 lg:[scroll-padding-bottom:16px]',
              page ? 'pt-2 lg:pt-4' : 'pt-4',
            )}
          >
            {onLanding && <JournalLanding />}
            {page && <LazyBody mod={bodies}>{(m) => <m.JournalPageBody id={page} />}</LazyBody>}
            {tab === 'wardrobe' && <LazyBody mod={bodies}>{(m) => <m.Wardrobe />}</LazyBody>}
            {tab === 'places' && <LazyBody mod={bodies}>{(m) => <m.Places />}</LazyBody>}
          </div>
        </section>
      </main>
    </IslandScreenContext.Provider>
  );
}

/**
 * A body from a lazy chunk: nothing (a quiet, same-height space) while it loads; if it can't load, one plain line and
 * Try again. It never throws into the screen.
 */
function LazyBody<M>({ mod, children }: { mod: LazyModule<M>; children: (m: M) => ReactNode }) {
  const m = mod.use();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (m) return;
    let live = true;
    void mod.load().then((r) => {
      if (live && !r) setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [m, mod]);
  if (m) return <>{children(m)}</>;
  if (failed) {
    return (
      <div className="rounded-2xl bg-surface-2 p-4 text-sm font-semibold text-ink-soft" role="status">
        <p>This part of the island didn’t load. Your things are safe.</p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          onClick={() => {
            setFailed(false);
            void mod.load().then((r) => !r && setFailed(true));
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  return <div className="min-h-40" aria-busy="true" />;
}
