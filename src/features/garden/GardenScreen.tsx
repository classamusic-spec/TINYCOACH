/**
 * Garden — your island as a living showroom: shop (Dewdrops only), wardrobe,
 * places, the evolution gallery (preview any unlocked form in 3D),
 * Sunbeam postcards, and achievements.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import clsx from 'clsx';
import { Check, Lock, Sparkles } from 'lucide-react';
import { useStage, useStageView } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useHabits } from '@/stores/habitStore';
import { STAGES } from '@/game/rules/evolution';
import { POSTCARD_SETS, postcardById, postcardSet, setProgress, withoutRiding, type Postcard } from '@/game/rules/postcards';
import { Button, Dialog, DewdropIcon, Segmented, haptic, toast, useToastSlot } from '@/design-system';
import { ACHIEVEMENT_STICKERS, ITEM_STICKERS, PostageStamp, PostcardFront, StampArt, type AchievementSticker } from '@/design-system/stickers';
import { StoryArt, type StorySticker } from '@/design-system/stickers/story';
import { sound } from '@/sound/soundEngine';
import { StagePortrait } from '@/features/home/StagePortrait';
import { DewPill } from '@/features/home/HomeHud';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { CATALOG, onShelf, restingLabel, type CatalogItem } from './catalog';
import { seasonName, useSeason, type Season } from '@/game/world/seasons';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { BondCard } from '@/features/memories/BondCard';
import { MemoriesLink } from '@/features/memories/MemoriesLink';
import { KeepsakeShelf } from './KeepsakeShelf';
import { VisitorBook } from './VisitorBook';
import { IslandShelf } from './IslandShelf';
import { PressedFlowers } from './PressedFlowers';
import { CompleteMark } from './CompleteMark';
import { IsletShelf } from './IsletShelf';
import { RootedHabits } from './RootedHabits';
// care: the Snack book (its own lazy chunk)
import { LazySnackBook } from '@/features/care/lazy';
// touch: the trick book (ways to play by touch)
import { WaysToPlay } from './WaysToPlay';

type Tab = 'shop' | 'places' | 'evolutions' | 'keepsakes';
const TABS: readonly Tab[] = ['shop', 'places', 'evolutions', 'keepsakes'];

/** A catalog item's drawn sticker (hats and places); decorative, the item's name carries the meaning. */
function ItemArt({ item, size, className }: { item: CatalogItem; size: number; className?: string }) {
  const Art = ITEM_STICKERS[item.sticker];
  return <Art size={size} className={className} />;
}

/** The little season mark on a resting card's label. */
const SEASON_MARK: Record<Season, StorySticker> = { spring: 'tulip', summer: 'sun', autumn: 'leaf-autumn', winter: 'snowflake' };

function ItemCard({ item, owned, equipped, locked, onPress }: { item: CatalogItem; owned: boolean; equipped: boolean; locked: boolean; onPress: () => void }) {
  // Seasonal items rest out of season (owned ones stay wearable): a gentle label, no price, no countdown.
  const season = useSeason();
  const resting = !owned && !onShelf(item, season) ? restingLabel(item) : null;
  const itemSeason = item.season ?? 'winter';
  // Locked and resting cards still answer a tap (they explain themselves), so only the art is quieted; the name and
  // label keep full contrast (the whole card at 60% opacity was 2.4:1).
  const quiet = locked || !!resting;
  return (
    <button
      type="button"
      onClick={
        resting
          ? () => toast({ icon: <ItemArt item={item} size={34} />, title: resting, body: `${seasonName(itemSeason)} things are resting for now. They come back every year.` })
          : onPress
      }
      aria-pressed={equipped}
      className={clsx(
        'relative flex min-h-36 flex-col items-center justify-between gap-1 rounded-[1.4rem] p-3 text-center ring-2 transition active:scale-[0.97]',
        equipped ? 'bg-mint/70 ring-primary dark:bg-[#22382a]' : quiet ? 'bg-surface-2 ring-line' : 'bg-surface ring-line',
      )}
    >
      <ItemArt item={item} size={56} className={clsx('mt-0.5 shrink-0', quiet && 'opacity-55 grayscale-[60%]')} />
      <span className="font-display text-[0.95rem] leading-tight font-semibold text-ink">{item.name}</span>
      {resting ? (
        <span className="flex items-center gap-1 rounded-full bg-surface py-1 pr-2.5 pl-1 text-xs font-extrabold text-ink-soft">
          <StoryArt sticker={SEASON_MARK[itemSeason]} size={16} className="-my-1 shrink-0" /> {resting}
        </span>
      ) : equipped ? (
        <span className="flex items-center gap-1 rounded-full bg-primary-strong px-2.5 py-1 text-xs font-extrabold text-on-primary">
          <Check size={14} /> On
        </span>
      ) : owned ? (
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft">Owned</span>
      ) : locked ? (
        <span className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-extrabold text-ink-soft">
          <Lock size={12} /> {STAGES[item.minStage ?? 0]?.name}
        </span>
      ) : (
        <span className="flex items-center gap-1 rounded-full bg-[#e6f4fb] px-2.5 py-1 font-display text-sm font-semibold text-[#1f6fa8] dark:bg-[#1d3340] dark:text-[#9fd8f5]">
          <DewdropIcon size={16} /> {item.price}
        </span>
      )}
    </button>
  );
}

const arrivedOn = (iso: string) => {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) }).format(d);
};

/**
 * Keepsakes → the postcard album: one page per set, a "?" silhouette for cards still on their way,
 * and later sets waiting for the form that opens them. Tap a card to read it again.
 */
function PostcardAlbum({ postcards, stage }: { postcards: readonly { id: string; at: string }[]; stage: number }) {
  const [viewing, setViewing] = useState<Postcard | null>(null);
  const [open, setOpen] = useState(false);
  const firstAt = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of postcards) if (!m.has(p.id)) m.set(p.id, p.at);
    return m;
  }, [postcards]);
  const progress = useMemo(() => setProgress(postcards.map((p) => p.id)), [postcards]);
  const found = progress.reduce((n, p) => n + p.owned, 0);
  const viewingSet = viewing ? postcardSet(viewing.set) : undefined;
  const arrived = viewing ? arrivedOn(firstAt.get(viewing.id) ?? '') : '';
  return (
    <section aria-labelledby="album-title">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 id="album-title" className="font-display text-lg font-semibold text-ink">
          Sunbeam postcards
        </h2>
        {progress.every((p) => p.complete) ? <CompleteMark label={`All ${found}`} /> : <span className="text-sm font-bold text-ink-soft tabular-nums">{found} found</span>}
      </div>
      {found === 0 ? (
        <p className="mb-3 rounded-2xl bg-surface-2 p-4 text-sm text-ink-soft">Fill today’s Sunbeam with tiny steps and your companion will bring back a postcard.</p>
      ) : (
        <p className="mb-3 text-sm font-semibold text-ink-soft">A new one arrives with every full Sunbeam. Tap a card to read it.</p>
      )}
      <div className="flex flex-col gap-4">
        {POSTCARD_SETS.map((s, i) => {
          const p = progress[i]!;
          // A set opens with its form; anything already in the album always shows.
          const unlocked = s.minStage <= Math.max(1, stage) || p.owned > 0;
          return (
            <div key={s.id} role="group" aria-labelledby={`album-${s.id}`}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 id={`album-${s.id}`} className="flex items-center gap-1.5 font-display text-base font-semibold text-ink">
                  <StampArt stamp={s.stamp} size={26} className="-my-1 shrink-0" /> {s.label} {p.complete && <CompleteMark />}
                </h3>
                {unlocked && (
                  <span className="text-sm font-bold text-ink-soft tabular-nums">
                    <span aria-hidden>
                      {p.owned}/{p.total}
                    </span>
                    <span className="sr-only">
                      {p.owned} of {p.total} found
                    </span>
                  </span>
                )}
              </div>
              {unlocked ? (
                <ul className="grid grid-cols-4 gap-2">
                  {s.cardIds.map((id, k) => {
                    const c = postcardById(id)!;
                    return (
                      <li key={id} className="list-none">
                        {firstAt.has(id) ? (
                          <button
                            type="button"
                            onClick={() => {
                              sound.play('ui_tap_soft');
                              setViewing(c);
                              setOpen(true);
                            }}
                            aria-label={`${c.title}, read postcard`}
                            className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-1 rounded-2xl p-1.5 text-center shadow-[0_6px_14px_-10px_rgba(60,40,10,0.6)] ring-1 ring-black/5 transition active:scale-95"
                            style={{ background: c.tint }}
                          >
                            <PostageStamp size={44} tint={c.tint} rotate={k % 2 ? 3 : -3}>
                              <StampArt stamp={c.stamp} size={32} />
                            </PostageStamp>
                            <span className="line-clamp-2 text-[0.68rem] leading-tight font-bold text-[#3b3226]">{c.title}</span>
                          </button>
                        ) : (
                          <div className="relative grid aspect-[4/5] place-items-center rounded-2xl border-2 border-dashed border-line bg-surface-2/70">
                            <span className="grid opacity-[0.13] brightness-0 grayscale dark:opacity-[0.16] dark:invert" aria-hidden>
                              <StampArt stamp={c.stamp} size={36} />
                            </span>
                            <span className="absolute font-display text-xl font-semibold text-ink-faint" aria-hidden>
                              ?
                            </span>
                            <span className="sr-only">Still on its way</span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="flex items-center gap-2.5 rounded-2xl border-2 border-dashed border-line bg-surface-2/60 px-3 py-2.5 text-sm text-ink-soft">
                  <Lock size={16} className="shrink-0 text-ink-faint" aria-hidden />
                  <span>
                    <span className="block font-extrabold text-ink">Unlocks with {STAGES[s.minStage]?.name}</span>
                    <span className="block">
                      {s.cardIds.length} postcards from the {s.name}
                    </span>
                  </span>
                </p>
              )}
            </div>
          );
        })}
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={viewing?.title ?? ''}
        actions={
          <Button block variant="secondary" onClick={() => setOpen(false)}>
            Back to the album
          </Button>
        }
      >
        {viewing && (
          <>
            <PostcardFront set={viewing.set} stamp={viewing.stamp} tint={viewing.tint} stampSize={80} className="mt-1 h-40 rounded-2xl">
              <span className="absolute top-2.5 right-2.5 rotate-6 rounded-md border-2 border-dashed border-[#d9a426] bg-white/80 px-1.5 py-0.5 text-[0.6rem] font-extrabold tracking-widest text-[#b8860b] uppercase">
                Sunbeam post
              </span>
            </PostcardFront>
            <p className="mt-3 font-semibold text-ink">{viewing.text}</p>
            {viewingSet && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-ink-soft">
                <StampArt stamp={viewingSet.stamp} size={24} className="-my-1 shrink-0" />
                <span>
                  {viewingSet.label}
                  {arrived && ` · arrived ${arrived}`}
                </span>
              </p>
            )}
          </>
        )}
      </Dialog>
    </section>
  );
}

export default function GardenScreen() {
  useStageView('garden');
  const desktop = useIsDesktop();
  // The section lives in the URL (?tab=keepsakes), so coming back from Memories (or a reload) reopens it.
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t === params.get('tab')) ?? 'shop';
  const setTab = (t: Tab) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (t === 'shop') next.delete('tab');
        else next.set('tab', t);
        return next;
      },
      { replace: true },
    );
  const listRef = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState<CatalogItem | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const pet = usePet();
  const dew = useProgress((s) => s.dew);
  const stage = useProgress((s) => s.stage);
  const spendDew = useProgress((s) => s.spendDew);
  const postcards = useProgress((s) => s.postcards);
  // A postcard riding in a packed trip is revealed by the return card, so the album waits for it (D-051).
  const riding = useExpeditions(ridingPostcardId);
  const albumCards = useMemo(() => withoutRiding(postcards, riding), [postcards, riding]);
  const evolutionHistory = useProgress((s) => s.evolutionHistory);
  const level = useProgress((s) => s.claimedLevel);
  const completions = useHabits((s) => Object.keys(s.completions).length);
  const setOverride = useStage((s) => s.setOverride);
  const trigger = useStage((s) => s.trigger);
  // Phones: the menu sheet rests low enough to show the companion and lifts by its handle (tap or drag).
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);

  useEffect(() => {
    setOverride(preview !== null ? { stage: preview } : null);
    // a form preview is for looking at the companion: lower the sheet out of the way
    if (preview !== null) setExpanded(false);
  }, [preview, setOverride]);
  useEffect(() => () => setOverride(null), [setOverride]);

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

  const hats = CATALOG.filter((i) => i.kind === 'hat');
  const places = CATALOG.filter((i) => i.kind === 'environment');

  const press = (item: CatalogItem) => {
    const owned = pet.owned.includes(item.id) || item.price === 0;
    if (item.minStage && stage < item.minStage) {
      sound.play('ui_error_gentle');
      toast({ icon: <ItemArt item={item} size={34} />, title: `Unlocks at ${STAGES[item.minStage]?.name}`, body: 'Keep growing together — no rush.' });
      return;
    }
    if (!owned) {
      setConfirm(item);
      return;
    }
    if (item.kind === 'hat') {
      const on = pet.equippedHat === item.id;
      pet.equipHat(on ? null : item.id);
      sound.play(on ? 'ui_toggle_off' : 'pet_happy_chime');
      if (!on) trigger('happy');
    } else {
      pet.setEnvironment(item.id);
      sound.play('garden_unlock');
      trigger('excited');
    }
  };

  const buy = (item: CatalogItem) => {
    // Read live state: a second tap from the closing dialog must never charge again.
    if (usePet.getState().owned.includes(item.id)) {
      setConfirm(null);
      return;
    }
    if (!spendDew(item.price, `purchase:${item.id}`)) {
      sound.play('ui_error_gentle');
      toast({ icon: <DewdropIcon size={24} />, title: 'Not enough Dewdrops yet', body: 'Tiny steps and Sunbeams earn more.' });
      setConfirm(null);
      return;
    }
    pet.grant(item.id);
    if (item.kind === 'hat') pet.equipHat(item.id);
    else pet.setEnvironment(item.id);
    sound.play('garden_unlock');
    haptic('celebrate');
    trigger('celebrate');
    toast({ icon: <ItemArt item={item} size={34} />, title: `${item.name} unlocked!` });
    setConfirm(null);
  };

  const achievements = useMemo<{ id: string; sticker: AchievementSticker; title: string; body: string; done: boolean }[]>(
    () => [
      { id: 'hatch', sticker: 'egg-sprout', title: 'Hello, world', body: 'Hatched your companion', done: evolutionHistory.length > 0 },
      { id: 'first', sticker: 'sprout-soil', title: 'First tiny step', body: 'Completed a habit', done: completions >= 1 },
      { id: 'ten', sticker: 'leafy-sprig', title: 'Ten tiny steps', body: '10 completions', done: completions >= 10 },
      { id: 'fifty', sticker: 'round-tree', title: 'Fifty tiny steps', body: '50 completions', done: completions >= 50 },
      { id: 'budling', sticker: 'budling-bud', title: 'Budding', body: 'Reached Budling', done: stage >= 2 },
      { id: 'blossom', sticker: 'blossom-daisy', title: 'In bloom', body: 'Reached Blossom', done: stage >= 3 },
      { id: 'star', sticker: 'starbloom-crystals', title: 'Stargazer', body: 'Reached Starbloom', done: stage >= 4 },
      { id: 'prism', sticker: 'prism-gem', title: 'Guardian', body: 'Reached Prism Guardian', done: stage >= 5 },
      { id: 'post', sticker: 'envelope-heart', title: 'Pen pal', body: 'Received a Sunbeam postcard', done: postcards.length > 0 },
      { id: 'care', sticker: 'watering-can', title: 'Gentle caretaker', body: '10 care moments', done: pet.careCount >= 10 },
      { id: 'lvl5', sticker: 'rosette-5', title: 'Level 5', body: 'Grew to level 5', done: level >= 5 },
    ],
    [evolutionHistory.length, completions, stage, postcards.length, pet.careCount, level],
  );

  return (
    <main className="pointer-events-none fixed inset-0 z-10">
      <h1 className="sr-only">Garden</h1>
      <div className="flex items-start justify-between gap-3 px-4 pt-[calc(var(--safe-top)+12px)] lg:pr-[470px]">
        <div className="glass pointer-events-auto rounded-[1.25rem] px-4 py-2">
          <p className="font-display text-[1.3rem] leading-tight font-semibold text-ink">Garden</p>
          <p className="text-[0.8rem] font-bold text-ink-soft">Dress up, travel, and remember.</p>
        </div>
        <DewPill />
      </div>
      {preview !== null && (
        <div className="pointer-events-auto absolute inset-x-0 top-[calc(var(--safe-top)+86px)] flex justify-center lg:right-[470px]">
          <button type="button" onClick={() => setPreview(null)} className="glass flex min-h-11 items-center gap-2 rounded-full px-4 font-bold text-ink">
            Previewing {STAGES[preview]?.name} · tap to return
          </button>
        </div>
      )}
      <section
        aria-label="Garden menu"
        className={clsx(
          'pointer-events-auto absolute flex flex-col bg-surface/95 shadow-[0_-18px_50px_-24px_rgba(20,40,30,0.45)] ring-1 ring-line backdrop-blur-xl',
          desktop
            ? 'top-4 right-4 bottom-4 w-[440px] rounded-[2rem]'
            : // Phones rest the sheet at 40% (520 px tall at most), so a short phone still shows a full row of cards
              // with the companion above; the handle lifts it to just under the header.
              clsx(
                'inset-x-0 bottom-0 rounded-t-[2rem] transition-[top] duration-300 ease-out',
                expanded ? 'top-[calc(var(--safe-top)+80px)]' : 'top-[max(40dvh,calc(100dvh-520px))]',
              ),
        )}
      >
        {!desktop && (
          <button
            type="button"
            className="mx-auto -my-2 flex h-11 w-28 shrink-0 cursor-grab touch-none items-center justify-center"
            aria-label={expanded ? 'Collapse the garden menu' : 'Expand the garden menu'}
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
        <div className="px-4 pt-4 max-lg:pt-1 lg:px-5">
          <Segmented
            label="Garden section"
            value={tab}
            onChange={(t) => {
              setTab(t);
              // each section opens at its top (Places used to open scrolled to the bottom)
              listRef.current?.scrollTo({ top: 0 });
            }}
            options={[
              { value: 'shop', label: 'Wardrobe' },
              { value: 'places', label: 'Places' },
              { value: 'evolutions', label: 'Forms' },
              { value: 'keepsakes', label: 'Keepsakes' },
            ]}
          />
        </div>
        <div ref={listRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-[calc(var(--nav-h)+var(--safe-bottom)+24px)] [scroll-padding-bottom:calc(var(--nav-h)+var(--safe-bottom)+24px)] lg:px-5 lg:pb-6 lg:[scroll-padding-bottom:16px]">
          {tab === 'shop' && (
            <>
              <p className="mb-3 text-sm font-semibold text-ink-soft">Accessories are just for fun — nothing here changes how Tiny Coach works.</p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {hats.map((h) => (
                  <ItemCard
                    key={h.id}
                    item={h}
                    owned={pet.owned.includes(h.id)}
                    equipped={pet.equippedHat === h.id}
                    locked={!!h.minStage && stage < h.minStage}
                    onPress={() => press(h)}
                  />
                ))}
              </div>
              <IslandShelf />
            </>
          )}
          {tab === 'places' && (
            <div className="grid grid-cols-2 gap-2.5">
              {places.map((p) => (
                <ItemCard
                  key={p.id}
                  item={p}
                  owned={(pet.owned.includes(p.id) || p.price === 0) && !(p.minStage && stage < p.minStage)}
                  equipped={pet.environment === p.id}
                  locked={!!p.minStage && stage < p.minStage}
                  onPress={() => press(p)}
                />
              ))}
            </div>
          )}
          {tab === 'evolutions' && (
            <ol className="flex flex-col gap-2.5">
              {STAGES.map((s) => {
                const unlocked = s.index <= stage;
                return (
                  <li key={s.id} className="list-none">
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        sound.play('ui_tap_soft');
                        setPreview(s.index === stage ? null : s.index);
                      }}
                      className={clsx(
                        'flex w-full items-center gap-3 rounded-[1.4rem] p-3 text-left ring-1 ring-line',
                        unlocked ? 'bg-surface' : 'bg-surface-2',
                        preview === s.index && 'ring-2 ring-primary',
                      )}
                    >
                      <span className={clsx('grid size-16 shrink-0 place-items-center rounded-2xl bg-surface-2', !unlocked && 'brightness-0 opacity-25')}>
                        <StagePortrait stage={s.index} size={56} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-lg font-semibold text-ink">{unlocked ? s.name : '???'}</span>
                        <span className="block text-sm text-ink-soft">{unlocked ? s.tagline : s.index === 0 ? '' : `Grows after ${s.minDays} days you show up`}</span>
                      </span>
                      {unlocked ? (
                        <Sparkles size={18} className="shrink-0 text-honey" />
                      ) : (
                        <Lock size={18} className="shrink-0 text-ink-faint" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {tab === 'evolutions' && <IsletShelf />}
          {tab === 'keepsakes' && (
            <div className="flex flex-col gap-5">
              <BondCard />
              <WaysToPlay />
              <MemoriesLink />
              <PostcardAlbum postcards={albumCards} stage={stage} />
              <KeepsakeShelf />
              <PressedFlowers />
              <VisitorBook />
              <LazySnackBook />
              <RootedHabits />
              <section>
                <h2 className="mb-2 font-display text-lg font-semibold text-ink">Achievements</h2>
                <ul className="grid grid-cols-2 gap-2">
                  {achievements.map((a) => {
                    const Art = ACHIEVEMENT_STICKERS[a.sticker];
                    return (
                      <li key={a.id} className={clsx('flex items-center gap-2.5 rounded-2xl p-3 ring-1 ring-line', a.done ? 'bg-surface' : 'bg-surface-2 opacity-60')}>
                        <span className={clsx('grid shrink-0', !a.done && 'grayscale')}>
                          <Art size={40} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm leading-snug font-extrabold text-ink">{a.title}</span>
                          <span className="line-clamp-2 block text-xs leading-snug text-ink-soft">{a.body}</span>
                        </span>
                        <span className="sr-only">{a.done ? 'unlocked' : 'locked'}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          )}
        </div>
      </section>

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.name ?? ''}
        actions={
          confirm && (
            <>
              <Button block size="lg" onClick={() => buy(confirm)} disabled={dew < confirm.price} icon={<DewdropIcon size={20} />}>
                {dew < confirm.price ? `Need ${confirm.price - dew} more` : `Unlock for ${confirm.price}`}
              </Button>
              <Button block variant="ghost" onClick={() => setConfirm(null)}>
                Maybe later
              </Button>
            </>
          )
        }
      >
        {confirm && <ItemArt item={confirm} size={88} className="mx-auto mb-2 block" />}
        <p>{confirm?.description}</p>
        <p className="mt-2 text-sm">You have {dew} Dewdrops. Earned from tiny steps — never bought with money.</p>
      </Dialog>
    </main>
  );
}
