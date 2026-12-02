/**
 * Tamagotchi-style care actions. Every action always plays its animation;
 * joy only rises once per cooldown. Nothing here can ever make the
 * companion sad — skipping care has no consequences.
 * After a tuck-in, a gentle "one tiny line about today?" may follow (at most once a day, never in the way).
 *
 * Five buttons (care batch): Water, Sunshine, Feed, Play, Tuck in. Icons only (D-097): each keeps its full name for
 * screen readers and a hover tip. Feed opens a small snack tray anchored to the dock (features/care/SnackTray.tsx,
 * a lazy chunk fetched once Home has settled); the snack itself is the care. Layouts: a column (tall phones,
 * desktop), a row (landscape phones), and on short phones or when the column would run under the Today sheet
 * (`compact`) a tidy five: two, one, two, packed like a flower.
 */
import { useEffect, useRef, useState, type ComponentType } from 'react';
import clsx from 'clsx';
import { useCompanionAsleep } from './useCompanionAsleep';
import { Droplets, Moon, Sun } from 'lucide-react';
import type { CareAction } from '@/game/rules/care';
import { careAvailable } from '@/game/rules/care';
import { usePet } from '@/stores/petStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { haptic, useToasts } from '@/design-system';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { sound } from '@/sound/soundEngine';
import { usePetLine } from './ThoughtBubble';
import { careLine } from './petLines';
import { useProfile } from '@/stores/profileStore';
import { todayKey } from '@/game/services/progression';
import { tuckNoteDue, useMemories } from '@/stores/memoryStore';
import { TuckNoteOffer } from '@/features/memories/TuckNoteOffer';
import { useMediaQuery } from '@/accessibility/useMediaQuery';
import { FeedBowlIcon, PlayBallIcon } from '@/features/care/careIcons';

/** The yawn plays first; the note offer arrives once the companion has settled. */
const NOTE_OFFER_DELAY_MS = 1900;
/** The snack tray's chunk is fetched this long after the dock mounts (the 3D world and Home's art come first). */
const TRAY_PRELOAD_MS = 2600;

/** The snack tray (features/care): fetched at idle, or the moment someone reaches for Feed. */
const snackTray = lazyModule(() => import('@/features/care'));

type TrayProps = Parameters<typeof import('@/features/care/SnackTray').SnackTray>[0];

/** Mounting this fetches the tray's chunk (lazyModule); nothing shows until it lands. */
function LazySnackTray(props: TrayProps) {
  const mod = snackTray.use();
  return mod ? <mod.SnackTray {...props} /> : null;
}

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const ITEMS: { id: CareAction; label: string; icon: Icon; tint: string; fill: string }[] = [
  { id: 'water', label: 'Water', icon: Droplets, tint: '#2584c9', fill: 'linear-gradient(160deg,#e6f6ff,#a9dcf8)' },
  { id: 'sunlight', label: 'Sunshine', icon: Sun, tint: '#c98a0c', fill: 'linear-gradient(160deg,#fff8d8,#ffe07a)' },
  { id: 'feed', label: 'Feed', icon: FeedBowlIcon, tint: '#3f8a3c', fill: 'linear-gradient(160deg,#f0fbe6,#bfe6a2)' },
  { id: 'play', label: 'Play', icon: PlayBallIcon, tint: '#d4553e', fill: 'linear-gradient(160deg,#fff0ea,#ffbfae)' },
  { id: 'tuck', label: 'Tuck in', icon: Moon, tint: '#5358c4', fill: 'linear-gradient(160deg,#f0eeff,#c9c4f5)' },
];

export function CareDock({ orientation = 'vertical', compact = false }: { orientation?: 'vertical' | 'horizontal'; compact?: boolean }) {
  const lastCare = usePet((s) => s.lastCare);
  const asleep = useCompanionAsleep();
  const care = usePet((s) => s.care);
  const setAsleep = usePet((s) => s.setAsleep);
  const trigger = useStage((s) => s.trigger);
  const cinematic = useStage((s) => s.cinematic);
  const say = usePetLine();
  const petName = useProfile((s) => s.petName) || 'your sprout';
  const now = Date.now();
  const [noteOpen, setNoteOpen] = useState(false);
  const noteTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);
  const short = useMediaQuery('(max-height: 720px)');
  const layout: 'row' | 'column' | 'five' = orientation === 'horizontal' ? 'row' : compact || short ? 'five' : 'column';

  // ---- the snack tray
  const [trayOpen, setTrayOpen] = useState(false);
  const feedRef = useRef<HTMLButtonElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  // the tray's chunk: wanted once Home has settled, or as soon as someone reaches for Feed
  const [wantTray, setWantTray] = useState(() => snackTray.get() !== null);
  useEffect(() => {
    if (wantTray) return;
    const t = window.setTimeout(() => setWantTray(true), TRAY_PRELOAD_MS);
    return () => window.clearTimeout(t);
  }, [wantTray]);
  // An evolution (or the hatch) takes the stage: the tray steps aside.
  useEffect(() => {
    if (cinematic) setTrayOpen(false);
  }, [cinematic]);

  /** Offer one line about today once it's snuggled in — after any toast has had its moment, never if woken again. */
  const offerNote = (tries = 0) => {
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => {
      if (!usePet.getState().asleep) return;
      if (useToasts.getState().toasts.length > 0 && tries < 8) return offerNote(tries + 1);
      if (tuckNoteDue(useMemories.getState(), todayKey())) setNoteOpen(true);
    }, tries ? 700 : NOTE_OFFER_DELAY_MS);
  };

  const act = (id: CareAction) => {
    if (cinematic) return;
    haptic('light');
    if (id === 'feed') {
      // The tray is the first step: the snack someone picks there is the care (features/care/feed.ts).
      setWantTray(true);
      setTrayOpen((v) => !v);
      return;
    }
    setTrayOpen(false);
    if (id === 'tuck') {
      if (asleep) {
        window.clearTimeout(noteTimer.current);
        setAsleep(false);
        trigger('wake');
        sound.play('pet_wake');
        return;
      }
      care('tuck');
      trigger('yawn');
      window.setTimeout(() => setAsleep(true), 1600);
      sound.play('pet_sleep');
      gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
      if (useProfile.getState().tutorialDone && tuckNoteDue(useMemories.getState(), todayKey())) offerNote();
      return;
    }
    if (asleep) {
      setAsleep(false);
      trigger('wake');
    }
    const { rewarded } = care(id);
    trigger(id === 'sunlight' ? 'sunlight' : id === 'water' ? 'water' : 'play');
    gameEvents.emit('care:done', { action: id, rewarded });
    window.setTimeout(() => say(careLine(id)), 700);
  };

  return (
    <div
      ref={dockRef}
      className={clsx(
        'pointer-events-auto',
        // button size and gap, in px: the buttons hold icons only (D-097), so larger text leaves them as they are and
        // the dock doesn't crowd the companion; 48 px up to 880 px tall (a column of five then still ends above the
        // island's mailbox on a 390 × 844 phone); the five's 44 px on short phones is in index.css
        '[--b:52px] [--g:8px] [@media(max-height:880px)]:[--b:48px] [@media(max-height:880px)]:[--g:6px]',
        layout === 'row' && 'flex flex-row gap-[var(--g)]',
        layout === 'column' && 'flex flex-col gap-[var(--g)]',
        // the five: two, one, two, each row tucked into the one above like a flower (index.css `.tc-dock-five`)
        layout === 'five' && 'tc-dock-five',
      )}
      role="toolbar"
      aria-label={`Care for ${petName}`}
      data-layout={layout}
    >
      {ITEMS.map(({ id, label, icon: Icon, tint, fill }) => {
        const fresh = !careAvailable(lastCare[id], id, now);
        const isWake = id === 'tuck' && asleep;
        const isFeed = id === 'feed';
        // Icons only (owner request): the name is the button's label for screen readers, and a hover tip on desktop.
        return (
          <button
            key={id}
            ref={isFeed ? feedRef : undefined}
            type="button"
            onClick={() => act(id)}
            onPointerEnter={isFeed ? () => setWantTray(true) : undefined}
            onFocus={isFeed ? () => setWantTray(true) : undefined}
            className="group grid place-items-center rounded-full"
            aria-label={isWake ? `Wake ${petName}` : `${label} ${petName}`}
            title={isWake ? 'Wake' : label}
            {...(isFeed ? { 'aria-haspopup': 'dialog' as const, 'aria-expanded': trayOpen, 'aria-controls': trayOpen ? 'tc-snack-tray' : undefined, id: 'tc-feed-button' } : {})}
          >
            {/* Just given (inside its cooldown): a soft ring in the care's own colour instead of the pink corner heart,
                which read as a notification badge (flavor pass: no badges on Home); solid ink in high contrast. */}
            <span
              className={clsx(
                'relative grid size-[var(--b)] place-items-center rounded-full ring-2 transition group-active:scale-90',
                isFeed && trayOpen ? 'ring-[#3f8a3c] hc:ring-ink' : 'ring-white/80',
                fresh && !(isFeed && trayOpen) && 'outline-3 outline-[color:var(--fresh)] hc:outline-ink',
              )}
              data-fresh={fresh || undefined}
              style={{
                background: fill,
                boxShadow: `0 1px 0 rgba(255,255,255,0.8) inset, 0 -3px 0 rgba(0,0,0,0.08) inset, 0 10px 22px -12px ${tint}`,
                ...(fresh ? { ['--fresh' as string]: `${tint}66` } : null),
              }}
            >
              <Icon size={24} color={tint} strokeWidth={2.4} />
            </span>
          </button>
        );
      })}
      {/* portalled to <body>: small cards beside the dock or above the nav, not part of the dock's layout */}
      {wantTray && <LazySnackTray open={trayOpen} onClose={() => setTrayOpen(false)} feedButton={feedRef} dock={dockRef} layout={layout} />}
      <TuckNoteOffer open={noteOpen} onClose={() => setNoteOpen(false)} />
    </div>
  );
}
