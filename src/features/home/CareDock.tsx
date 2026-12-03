/**
 * Tamagotchi-style care actions. Every action always plays its animation;
 * joy only rises once per cooldown. Nothing here can ever make the
 * companion sad — skipping care has no consequences.
 * After a tuck-in, a gentle "one tiny line about today?" may follow (at most once a day, never in the way).
 *
 * Five actions (care batch): Water, Sunshine, Feed, Play, Tuck in (Wake while asleep). Icons only (D-097): each keeps
 * its full name for screen readers and a hover tip. Feed opens a small snack tray (features/care/SnackTray.tsx, a lazy
 * chunk fetched once Home has settled); the snack itself is the care.
 *
 * b4/home: on phones the actions fan out from one round care button (CareFan.tsx) so the island has the room; wide
 * screens keep this dock, a column beside the Today panel. Both share `useCare` (what a care action does) and
 * `CareFace` (how a care button looks).
 */
import { useEffect, useRef, useState, type ComponentType, type RefObject } from 'react';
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
import { FeedBowlIcon, PlayBallIcon } from '@/features/care/careIcons';

/** The yawn plays first; the note offer arrives once the companion has settled. */
const NOTE_OFFER_DELAY_MS = 1900;
/** The snack tray's chunk is fetched this long after the care buttons mount (the 3D world and Home's art come first). */
const TRAY_PRELOAD_MS = 2600;

/** The snack tray (features/care): fetched at idle, or the moment someone reaches for Feed. */
const snackTray = lazyModule(() => import('@/features/care'));

type TrayProps = Parameters<typeof import('@/features/care/SnackTray').SnackTray>[0];

/**
 * b4/home: the after-tuck-in note ("One tiny line about today?") and its composer ride in their own chunk, fetched with
 * the snack tray once Home has settled (the offer comes 1.9 s after a tuck-in, by which time it's here), so the room
 * the phone layout needed in the first load is paid for here.
 */
const tuckNote = lazyModule(() => import('@/features/memories/TuckNoteOffer'));
type NoteProps = Parameters<typeof import('@/features/memories/TuckNoteOffer').TuckNoteOffer>[0];
function LazyTuckNote(props: NoteProps) {
  const mod = tuckNote.use();
  return mod ? <mod.TuckNoteOffer {...props} /> : null;
}

/** Mounting this fetches the tray's chunk (lazyModule); nothing shows until it lands. */
function LazySnackTray(props: TrayProps) {
  const mod = snackTray.use();
  return mod ? <mod.SnackTray {...props} /> : null;
}

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export interface CareItem {
  id: CareAction;
  label: string;
  icon: Icon;
  tint: string;
  fill: string;
}

export const CARE_ITEMS: readonly CareItem[] = [
  { id: 'water', label: 'Water', icon: Droplets, tint: '#2584c9', fill: 'linear-gradient(160deg,#e6f6ff,#a9dcf8)' },
  { id: 'sunlight', label: 'Sunshine', icon: Sun, tint: '#c98a0c', fill: 'linear-gradient(160deg,#fff8d8,#ffe07a)' },
  { id: 'feed', label: 'Feed', icon: FeedBowlIcon, tint: '#3f8a3c', fill: 'linear-gradient(160deg,#f0fbe6,#bfe6a2)' },
  { id: 'play', label: 'Play', icon: PlayBallIcon, tint: '#d4553e', fill: 'linear-gradient(160deg,#fff0ea,#ffbfae)' },
  { id: 'tuck', label: 'Tuck in', icon: Moon, tint: '#5358c4', fill: 'linear-gradient(160deg,#f0eeff,#c9c4f5)' },
];

/**
 * What the care buttons do, shared by the dock and the fan: the action itself (sound, the 3D clip, the line, the
 * event), the snack tray's state and the after-tuck-in note offer.
 */
export function useCare() {
  const lastCare = usePet((s) => s.lastCare);
  const asleep = useCompanionAsleep();
  const care = usePet((s) => s.care);
  const setAsleep = usePet((s) => s.setAsleep);
  const trigger = useStage((s) => s.trigger);
  const cinematic = useStage((s) => s.cinematic);
  const say = usePetLine();
  const petName = useProfile((s) => s.petName) || 'your sprout';
  const [noteOpen, setNoteOpen] = useState(false);
  const noteTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  // ---- the snack tray
  const [trayOpen, setTrayOpen] = useState(false);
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

  /** One care action. Feed only opens (or closes) the tray: the snack picked there is the care (features/care/feed.ts). */
  const act = (id: CareAction) => {
    if (cinematic) return;
    haptic('light');
    if (id === 'feed') {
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

  /** A care button's accessible name and hover tip ("Water Mallow" · "Water"; "Wake Mallow" · "Wake" while asleep). */
  const names = (item: CareItem) => {
    const wake = item.id === 'tuck' && asleep;
    return { label: wake ? `Wake ${petName}` : `${item.label} ${petName}`, title: wake ? 'Wake' : item.label };
  };

  return { petName, asleep, lastCare, act, names, trayOpen, setTrayOpen, wantTray, setWantTray, noteOpen, setNoteOpen };
}

/** The snack tray (once wanted) and the after-tuck-in note, for either set of care buttons. */
export function CareExtras({
  care,
  feedButton,
  dock,
  layout,
}: {
  care: ReturnType<typeof useCare>;
  feedButton: RefObject<HTMLButtonElement | null>;
  dock: RefObject<HTMLElement | null>;
  layout: 'column' | 'fan';
}) {
  return (
    <>
      {/* portalled to <body>: small cards beside the buttons or above them, not part of their layout */}
      {care.wantTray && <LazySnackTray open={care.trayOpen} onClose={() => care.setTrayOpen(false)} feedButton={feedButton} dock={dock} layout={layout} />}
      {(care.wantTray || care.noteOpen) && <LazyTuckNote open={care.noteOpen} onClose={() => care.setNoteOpen(false)} />}
    </>
  );
}

/**
 * A care button's face: the candy disc in its care's colour with its icon. Just given (inside its cooldown): a soft
 * ring in the care's own colour instead of the pink corner heart, which read as a notification badge (flavor pass: no
 * badges on Home); solid ink in high contrast.
 */
export function CareFace({ item, fresh, pressed }: { item: CareItem; fresh: boolean; pressed?: boolean }) {
  const Icon = item.icon;
  return (
    <span
      className={clsx(
        'relative grid size-[var(--b)] place-items-center rounded-full ring-2 transition group-active:scale-90',
        pressed ? 'ring-[#3f8a3c] hc:ring-ink' : 'ring-white/80',
        fresh && !pressed && 'outline-3 outline-[color:var(--fresh)] hc:outline-ink',
      )}
      data-fresh={fresh || undefined}
      style={{
        background: item.fill,
        boxShadow: `0 1px 0 rgba(255,255,255,0.8) inset, 0 -3px 0 rgba(0,0,0,0.08) inset, 0 10px 22px -12px ${item.tint}`,
        ...(fresh ? { ['--fresh' as string]: `${item.tint}66` } : null),
      }}
    >
      <Icon size={24} color={item.tint} strokeWidth={2.4} />
    </span>
  );
}

/** Wide screens: the five care buttons in a column beside the Today panel. */
export function CareDock() {
  const c = useCare();
  const now = Date.now();
  const feedRef = useRef<HTMLButtonElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={dockRef}
      // button size and gap, in px: the buttons hold icons only (D-097), so larger text leaves them as they are
      className="pointer-events-auto flex flex-col gap-[var(--g)] [--b:52px] [--g:8px] [@media(max-height:880px)]:[--b:48px] [@media(max-height:880px)]:[--g:6px]"
      role="toolbar"
      aria-label={`Care for ${c.petName}`}
      data-layout="column"
    >
      {CARE_ITEMS.map((item) => {
        const isFeed = item.id === 'feed';
        const { label, title } = c.names(item);
        return (
          <button
            key={item.id}
            ref={isFeed ? feedRef : undefined}
            type="button"
            onClick={() => c.act(item.id)}
            onPointerEnter={isFeed ? () => c.setWantTray(true) : undefined}
            onFocus={isFeed ? () => c.setWantTray(true) : undefined}
            className="group grid place-items-center rounded-full"
            aria-label={label}
            title={title}
            {...(isFeed ? { 'aria-haspopup': 'dialog' as const, 'aria-expanded': c.trayOpen, 'aria-controls': c.trayOpen ? 'tc-snack-tray' : undefined, id: 'tc-feed-button' } : {})}
          >
            <CareFace item={item} fresh={!careAvailable(c.lastCare[item.id], item.id, now)} pressed={isFeed && c.trayOpen} />
          </button>
        );
      })}
      <CareExtras care={c} feedButton={feedRef} dock={dockRef} layout="column" />
    </div>
  );
}
