/**
 * b11 (Mallow's house, track "interior"): the peek inside's controls — a lazy chunk, mounted by PeekHost.tsx while the
 * peek is open. The 3D world does the looking (scene/peekBridge.ts: the camera above the cottage, the roof lifting off,
 * the room); this is everything you can press, over a clear middle that leaves the room in view:
 *
 * - **Its title** ("Mallow’s house") and one plain line saying where Mallow is (asleep in its bed, on its rug by the
 *   shelf, or out on the grass with the bed made), at the top of the panel at the bottom (the top of the screen stays
 *   clear for the room and Mallow's line), and a clear **Close** button, top right. Close, Escape and the system back
 *   (the browser's Back, Android's back gesture: opening adds a history entry, as Watch mode does) settle the roof back
 *   and the camera eases home; focus goes back to the button that opened it.
 * - **The kept things**: one button over each keepsake, framed flower and pinned postcard, where it shows in the room
 *   (the canvas is aria-hidden: these are the accessible way to them). A tap shows its card in the panel: its drawing,
 *   its name and its note, the day it came. No numbers ("12 of 18" is out).
 * - **The room row**: the four room styles as picture chips. One tap changes the room (a cut under reduced motion: the
 *   world swaps it). A Supporter pack style the person doesn't have keeps its picture and wears the pack's mark; a tap
 *   says, once, plainly, that it comes with the pack, with the pack's label as the one way to see it, and changes
 *   nothing. While the pack's lock is off (now), every style is open.
 * - **Mallow's line** (optional): one short glad line once the roof is off, on a visit or from outside; asleep, none.
 *   Never with Calm mode's fewer surprises, never over another line, Home only.
 * - **Nothing pops up over it**: a toast showing as it opens, or a new one, waits until it closes (an Undo offer is let
 *   go, as Watch mode does); moments and cards already wait for any open dialog.
 *
 * A dialog (`aria-modal`), so screen readers stay in it and every moment that waits for a layer waits for this one; the
 * app behind is made inert by its screens (Home's main and the nav), never #root, so Mallow's own tap target still
 * works in the peek (a tap is a gentle hello; asleep in bed, the sleepy stir). The peek closes by itself if it stops
 * being offered (a cinematic, the place changing to one without the cottage).
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import { focusQuietly, haptic, useLayer, useToasts, type Toast } from '@/design-system';
import { StampArt } from '@/design-system/stickers/stamps';
import { PressedFlowerArt, pressedFlowerName, pressedFlowerNote } from '@/design-system/stickers/pressedFlowers';
import { SupporterLabel, SupporterMark } from '@/features/supporter/SupporterLabel';
import { dayLabel } from '@/features/garden/journal/kit';
import { houseInsideKind, houseInsideLine } from '@/features/home/lines/houseInside';
import { keepsakeById } from '@/game/rules/expeditionStories';
import { postcardById } from '@/game/rules/postcards';
import { useSeasonalPostcards } from '@/game/services/seasonalPostcards';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { selectHasSupporter, useSupporter } from '@/stores/supporterStore';
import type { HouseHost } from './houseLines';
import { HOUSE_LINE_MS } from './houseLines';
import { closePeek, usePeek, type PeekTokenSpot } from './peekStore';
import { usePeekOffered } from './peekOffered';
import RoomArt from './RoomArt';
import { ROOM_STYLES, roomOwned, type RoomStyle } from './rooms';
import { houseTitle, peekWhere, ROOM_ROW_LABEL, roomLockedLabel, roomLockedNote, tokenLabel, tokenMeta } from './words';

/** Router state on the history entry the peek adds (this page load's own token, as Watch mode's). */
const MARK = 'tcPeek';
const TOKEN = `p${Math.random().toString(36).slice(2, 10)}`;
/** Mallow's line waits this long after the roof is off (ms). */
const LINE_AFTER_MS = 450;

/** Toasts wait while the peek is open (shown when it closes); an Undo offer is let go. Returns the release. */
function holdToasts(): () => void {
  const held: Omit<Toast, 'id'>[] = [];
  const hold = (list: readonly Toast[]) => {
    for (const { id, ...rest } of list) {
      void id;
      if (rest.actionLabel !== 'Undo') held.push(rest);
    }
  };
  hold(useToasts.getState().toasts);
  useToasts.getState().clear();
  const off = useToasts.subscribe((s, prev) => {
    const fresh = s.toasts.filter((t) => !prev.toasts.includes(t));
    if (!fresh.length) return;
    hold(fresh);
    useToasts.setState({ toasts: s.toasts.filter((t) => !fresh.includes(t)) });
  });
  return () => {
    off();
    for (const t of held.splice(0)) useToasts.getState().push(t);
  };
}

/** The peek's history entry: added as it opens; Back takes it off (and closes the peek). `pop` takes it off on Close. */
function usePeekHistory(onBack: () => void): { pop: () => void } {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as Record<string, unknown> | null;
  const ours = state?.[MARK] === TOKEN;
  const entered = useRef(false);
  const live = useRef({ ours, onBack });
  live.current = { ours, onBack };
  useEffect(() => {
    if (!ours) navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { state: { ...state, [MARK]: TOKEN } });
    // (only as it opens)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (ours) entered.current = true;
    else if (entered.current) live.current.onBack();
  }, [ours, location.key]);
  return {
    pop: () => {
      if (live.current.ours) navigate(-1);
    },
  };
}

/** The kept thing's words and drawing for its card (and its button's name). */
function useTokenInfo(t: Pick<PeekTokenSpot, 'kind' | 'id' | 'day'> | null) {
  useSeasonalPostcards();
  if (!t) return null;
  const day = t.day ? dayLabel(t.day) : '';
  if (t.kind === 'keepsake') {
    const k = keepsakeById(t.id);
    return { name: k?.name ?? 'Keepsake', note: k?.note ?? '', meta: tokenMeta('keepsake', day), art: (s: number) => (k ? <StampArt stamp={k.sticker} size={s} /> : null) };
  }
  if (t.kind === 'flower') return { name: pressedFlowerName(t.id), note: pressedFlowerNote(t.id), meta: tokenMeta('flower', day), art: (s: number) => <PressedFlowerArt id={t.id} size={s} /> };
  const p = postcardById(t.id);
  return { name: p?.title ?? 'Postcard', note: p?.text ?? '', meta: tokenMeta('postcard', day), art: (s: number) => (p ? <StampArt stamp={p.stamp} size={s} /> : null) };
}

function TokenButton({ t, size, onOpen, pressed }: { t: PeekTokenSpot; size: number; onOpen: (key: string, el: HTMLButtonElement) => void; pressed: boolean }) {
  const info = useTokenInfo(t);
  const style: CSSProperties = { left: `${t.x * 100}%`, top: `${t.y * 100}%`, width: size, height: size };
  return (
    <button
      type="button"
      data-token={t.key}
      aria-label={tokenLabel(t.kind, info?.name ?? '')}
      aria-pressed={pressed}
      onClick={(e) => onOpen(t.key, e.currentTarget)}
      style={style}
      className={clsx(
        'pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full outline-none transition',
        'hover:bg-white/20 hover:ring-2 hover:ring-white/70 focus-visible:bg-white/25 focus-visible:ring-4 focus-visible:ring-[#ffd23f]',
        pressed && 'bg-white/25 ring-3 ring-white/90',
      )}
    />
  );
}

function TokenCard({ t, onClose }: { t: PeekTokenSpot; onClose: () => void }) {
  const info = useTokenInfo(t);
  const back = useRef<HTMLButtonElement>(null);
  const nameId = useId();
  useEffect(() => {
    const f = window.setTimeout(() => focusQuietly(back.current), 30);
    return () => window.clearTimeout(f);
  }, [t.key]);
  if (!info) return null;
  return (
    <div role="group" aria-labelledby={nameId} data-testid="peek-token-card" data-token={t.key} className="flex items-start gap-3">
      <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#fbf3e1] ring-1 ring-[#efdcb0] dark:bg-[#2c3a2e] dark:ring-[#3c4e3f]" aria-hidden>
        {info.art(54)}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p id={nameId} className="font-display text-[1.05rem] leading-tight font-semibold text-ink">
          {info.name}
        </p>
        {info.note && <p className="mt-0.5 text-[0.88rem] leading-snug font-semibold text-ink">{info.note}</p>}
        {info.meta && <p className="mt-1 text-[0.78rem] font-bold text-ink-soft hc:text-ink">{info.meta}</p>}
      </div>
      <button
        ref={back}
        type="button"
        onClick={onClose}
        aria-label="Back to the room"
        className="-mt-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-surface-2 active:scale-95"
      >
        <X size={20} strokeWidth={2.4} aria-hidden />
      </button>
    </div>
  );
}

const CHIP =
  'relative flex min-h-11 w-full flex-col items-center gap-0.5 rounded-[1.1rem] px-1 pt-1.5 pb-1 text-center font-display text-[0.8rem] leading-tight font-semibold text-ink transition active:scale-[0.97] reduced:active:scale-100';
const CHIP_ON = 'bg-[#e9f6da] ring-2 ring-[#5f9e3e] dark:bg-[#22392a] dark:ring-lime hc:bg-surface hc:ring-3 hc:ring-ink';
const CHIP_OFF = 'bg-surface-2 ring-1 ring-line hover:bg-surface-3 dark:bg-surface-3 hc:ring-2 hc:ring-ink';

function RoomRow({ shown }: { shown: string }) {
  const owned = usePet((s) => s.owned);
  const has = useSupporter(selectHasSupporter);
  const [locked, setLocked] = useState<RoomStyle | null>(null);
  const labelId = useId();
  const choose = (r: RoomStyle) => {
    if (!roomOwned(r, owned, has)) {
      sound.play('ui_tap_soft');
      setLocked(r);
      return;
    }
    setLocked(null);
    sound.play('ui_tap_confirm');
    haptic('light');
    if (usePet.getState().room !== r.id) usePet.getState().setRoom(r.id);
  };
  return (
    <div data-testid="peek-rooms">
      <p id={labelId} className="mb-1.5 px-1 text-sm font-bold text-ink-soft hc:text-ink">
        {ROOM_ROW_LABEL}
      </p>
      <div role="group" aria-labelledby={labelId} className="grid grid-cols-4 gap-1.5">
        {ROOM_STYLES.map((r) => {
          const mine = roomOwned(r, owned, has);
          const on = shown === r.id;
          return (
            <button
              key={r.id}
              type="button"
              data-room={r.id}
              data-locked={mine ? undefined : ''}
              aria-pressed={on}
              aria-label={mine ? r.name : roomLockedLabel(r.name)}
              onClick={() => choose(r)}
              className={clsx(CHIP, on ? CHIP_ON : CHIP_OFF)}
            >
              <RoomArt room={r.id} size={44} />
              <span className="max-w-full break-words">{r.name}</span>
              {on && (
                <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-[#5f9e3e] text-white ring-2 ring-surface dark:bg-lime dark:text-[#173022] hc:bg-ink hc:text-surface" aria-hidden>
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
              {!mine && (
                <span className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-[#fbefd9] ring-1 ring-[#e9cf9f] dark:bg-[#3a2f1d] dark:ring-[#6b5530]" aria-hidden>
                  <SupporterMark size={15} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {locked && (
        <div role="status" data-testid="peek-room-locked" className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[0.88rem] font-semibold text-ink">
          <span>{roomLockedNote(locked.name)}</span>
          <SupporterLabel asLink />
        </div>
      )}
    </div>
  );
}

export function PeekLayer({ host }: { host: HouseHost }) {
  const name = useProfile((s) => s.petName).trim() || 'Mallow';
  const world = usePeek((s) => s.world);
  const token = usePeek((s) => s.token);
  const view = useStage((s) => s.view);
  const offered = usePeekOffered();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tokenFrom = useRef<HTMLButtonElement | null>(null);
  const [asleepOutside] = useState(() => host.asleep());

  // ---- leaving: Close, Escape, the system back, or the peek no longer offered; focus goes back to its button
  const leave = (byBack: boolean) => {
    if (!usePeek.getState().open) return;
    sound.play('ui_back_soft');
    const back = closePeek();
    if (!byBack) entry.pop();
    window.setTimeout(() => focusQuietly(back), 40);
  };
  const entry = usePeekHistory(() => leave(true));
  useLayer(true, { modal: false, onEscape: () => leave(false) });
  useEffect(() => {
    if (!offered) leave(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered]);

  // ---- entering: focus on Close (quietly: no ring for a tap); toasts wait
  useEffect(() => {
    const f = window.setTimeout(() => focusQuietly(closeRef.current), 40);
    const release = holdToasts();
    return () => {
      window.clearTimeout(f);
      release();
    };
  }, []);

  // ---- the free band the controls leave: the camera frames the room in it
  useLayoutEffect(() => {
    const measure = () => {
      const H = Math.max(1, window.innerHeight);
      const top = (topRef.current?.getBoundingClientRect().bottom ?? 0) / H;
      const bottom = (panelRef.current?.getBoundingClientRect().top ?? H) / H;
      const band = { top: Math.min(0.6, top + 0.015), bottom: Math.max(0.4, bottom - 0.015), left: 0.02, right: 0.98 };
      const b = usePeek.getState().band;
      if (!b || Math.abs(b.top - band.top) > 0.004 || Math.abs(b.bottom - band.bottom) > 0.004) usePeek.setState({ band });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (topRef.current) ro?.observe(topRef.current);
    if (panelRef.current) ro?.observe(panelRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      usePeek.setState({ band: null });
    };
  }, []);

  // ---- Mallow's line, once the roof is off (on a visit or from outside; asleep, none)
  const said = useRef(false);
  useEffect(() => {
    if (!world.ready || said.current) return;
    said.current = true;
    if (view !== 'home' || host.fewerSurprises()) return;
    const kind = houseInsideKind(world.mallow, host.asleep());
    if (!kind) return;
    const t = window.setTimeout(() => {
      const line = host.lines.getState();
      if (!usePeek.getState().open || line.text) return;
      line.say(houseInsideLine(kind), HOUSE_LINE_MS, true);
    }, LINE_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [world.ready, world.mallow, view, host]);

  // ---- the kept things' buttons (sized to their neighbours, 32–48 px) and their card
  const spots = world.ready ? world.tokens.filter((t) => t.shown) : [];
  const W = typeof window !== 'undefined' ? window.innerWidth : 390;
  const H = typeof window !== 'undefined' ? window.innerHeight : 664;
  const sizeOf = (t: PeekTokenSpot) => {
    let d = 96;
    for (const o of spots) if (o !== t) d = Math.min(d, Math.hypot((o.x - t.x) * W, (o.y - t.y) * H));
    return Math.max(32, Math.min(48, Math.round(d * 0.95)));
  };
  const open = (key: string, el: HTMLButtonElement) => {
    sound.play('ui_tap_soft');
    haptic('light');
    tokenFrom.current = el;
    usePeek.setState({ token: key });
  };
  const closeCard = () => {
    sound.play('ui_back_soft');
    usePeek.setState({ token: null });
    const el = tokenFrom.current;
    window.setTimeout(() => focusQuietly(el), 30);
  };
  const selected = token ? (world.tokens.find((t) => t.key === token) ?? null) : null;

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="peek" data-ready={world.ready || undefined} className="pointer-events-none fixed inset-0 z-[46]">
      <div ref={topRef} className="absolute inset-x-0 top-0 flex items-start justify-end gap-2 px-4 pt-[calc(var(--safe-top)+12px)]">
        <button
          ref={closeRef}
          type="button"
          onClick={() => leave(false)}
          className="glass pointer-events-auto inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-display text-[0.98rem] font-semibold text-ink transition active:scale-95 reduced:active:scale-100"
        >
          <X size={18} strokeWidth={2.6} aria-hidden />
          Close
        </button>
      </div>

      {spots.map((t) => (
        <TokenButton key={t.key} t={t} size={sizeOf(t)} onOpen={open} pressed={token === t.key} />
      ))}

      <div ref={panelRef} className="absolute inset-x-0 bottom-0 px-3 pb-[calc(var(--safe-bottom)+12px)]">
        <div className="card-soft pointer-events-auto mx-auto max-w-[30rem] p-3 shadow-[0_18px_40px_-20px_rgba(20,40,30,0.6)] hc:ring-2 hc:ring-ink">
          <div className="mb-2 px-1">
            <h2 id={titleId} className="font-display text-[1.2rem] leading-tight font-semibold text-ink">
              {houseTitle(name)}
            </h2>
            <p className="text-[0.82rem] leading-snug font-bold text-ink-soft hc:text-ink" data-peek-where={world.mallow}>
              {peekWhere(world.mallow, name, asleepOutside)}
            </p>
          </div>
          {selected ? <TokenCard t={selected} onClose={closeCard} /> : <RoomRow shown={world.room} />}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default PeekLayer;
