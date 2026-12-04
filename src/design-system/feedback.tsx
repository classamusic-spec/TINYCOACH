/**
 * Progress + overlay primitives: ProgressRing, ProgressBar, Sheet, Dialog,
 * Toasts. Built on `motion` with reduced-motion fallbacks.
 */
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLayer } from './layers';
import { focusQuietly, lastInputModality } from './focus';
import { AnimatePresence, motion, useReducedMotion, useIsPresent } from 'motion/react';
import clsx from 'clsx';
import { create } from 'zustand';
import { X } from 'lucide-react';
import { sound } from '@/sound/soundEngine';
import { UiArt } from './stickers/ui';

export function ProgressRing({
  value,
  size = 56,
  stroke = 6,
  color = '#7bc043',
  track = 'var(--tc-line)',
  children,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div
      className="relative inline-grid place-items-center"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: track }} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: 'spring', stiffness: 90, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function ProgressBar({
  value,
  className,
  fill = 'linear-gradient(90deg,#a6e07a,#7bc043)',
  label,
  height = 10,
}: {
  value: number;
  className?: string;
  fill?: string;
  label?: string;
  height?: number;
}) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div
      className={clsx('relative w-full overflow-hidden rounded-full bg-[rgba(38,53,45,0.1)] dark:bg-white/10', className)}
      style={{ height }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
    >
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ background: fill, boxShadow: '0 1px 0 rgba(255,255,255,0.55) inset' }}
        initial={false}
        animate={{ width: `${v * 100}%` }}
        transition={{ type: 'spring', stiffness: 80, damping: 18 }}
      />
    </div>
  );
}

/** Escape closes only the topmost layer, and the app behind a sheet or dialog is inert (layers.ts). */
function useEscape(open: boolean, onClose: () => void) {
  useLayer(open, { onEscape: onClose, modal: true });
}

/**
 * Focus the first sensible control when `open`; give focus back to where it was on close. The ring only shows when
 * the person is using the keyboard (a card that opens by itself on launch would otherwise wear a heavy ring).
 */
export function useFocusFirst(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = window.setTimeout(() => {
      // Prefer an explicit [data-autofocus]; otherwise the first enabled control that isn't destructive, so
      // pressing Enter on a confirm ("Delete forever"?) never destroys anything by accident. Disabled controls can't
      // take focus (a dialog whose first button was disabled opened with focus on <body>); the card itself is the
      // last resort.
      const root = ref.current;
      const focusable =
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
      const el =
        root?.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)') ??
        [...(root?.querySelectorAll<HTMLElement>(focusable) ?? [])].find((n) => n.dataset.variant !== 'danger') ??
        root?.querySelector<HTMLElement>(focusable) ??
        root;
      focusQuietly(el);
    }, 30);
    return () => {
      window.clearTimeout(t);
      if (prev && prev !== document.body) focusQuietly(prev);
    };
  }, [open]);
  return ref;
}

/**
 * Modal wrapper that goes inert while its exit animation plays, so a fast second tap can't hit the
 * old buttons (e.g. a double "Unlock" charging twice).
 */
function ModalFrame({ className, children }: { className: string; children: ReactNode }) {
  const present = useIsPresent();
  return (
    <div className={clsx(className, !present && 'pointer-events-none')} role="presentation" inert={!present || undefined}>
      {children}
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  tall,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
}) {
  const reduce = useReducedMotion();
  const titleId = useId();
  useEscape(open, onClose);
  const ref = useFocusFirst(open);
  // b4 r2 (home): on a phone's Home a sheet that leaves room above it is one of its cards (useDialogPlace): the camera
  // frames the companion above it, and its scrim darkens only behind it (a tall one covers the island, as before)
  const place = useDialogPlace((st) => st.place);
  const home = place === 'phone' && !tall;
  // (b4 r4, home) on a wide screen's Home it docks in the right-hand column like Home's cards, Mallow in view to its
  // left (the growth details and the brain dump covered its face): index.css .sheet-dock
  const dock = place === 'wide';
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <ModalFrame key="sheet" className={`fixed inset-0 z-[60] flex items-end justify-center${dock ? ' sheet-dock' : ''}`}>
          <motion.div
            className={home || dock ? HOME_CARD_SCRIM : 'absolute inset-0 bg-[rgba(20,32,26,0.38)] backdrop-blur-[2px]'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              sound.play('ui_back_soft');
              onClose();
            }}
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            data-home-card={home || dock ? '' : undefined}
            className={clsx(
              'relative z-10 flex w-full max-w-lg flex-col rounded-t-[2rem] bg-surface pb-[max(16px,var(--safe-bottom))] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.35)] outline-none',
              tall ? 'max-h-[92dvh]' : 'max-h-[85dvh]',
            )}
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          >
            <div className="mx-auto mt-3 h-1.5 w-11 rounded-full bg-ink-faint/40" aria-hidden />
            <div className="flex items-center justify-between px-5 pt-3 pb-2">
              <h2 id={titleId} className="text-xl font-semibold text-ink">
                {title}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  sound.play('ui_back_soft');
                  onClose();
                }}
                className="grid size-11 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
              >
                <X size={22} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
            {footer && <div className="px-5 pt-2">{footer}</div>}
          </motion.div>
        </ModalFrame>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * b4 r2 (home): where dialogs rest. Home says so while it is on screen (`place`): a dialog then rests low on a phone,
 * with the camera framing the companion in the band above it (features/home/cardRest.ts), and on the right on a wide
 * screen, over the Today panel; its scrim darkens only behind the card, so the companion stays lit. Elsewhere (null)
 * dialogs sit in the middle, as before.
 */
export const useDialogPlace = create<{ place: 'phone' | 'wide' | null; setPlace: (place: 'phone' | 'wide' | null) => void }>((set, get) => ({
  place: null,
  setPlace: (place) => {
    if (get().place !== place) set({ place });
  },
}));

/** b4 r2 (home): how a Home card rests in its full-screen layer, and its scrim (the utilities are in index.css). */
export const HOME_CARD_REST = 'home-card-rest';
export const HOME_CARD_SCRIM = 'home-card-scrim';

export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const titleId = useId();
  useEscape(open, onClose);
  const ref = useFocusFirst(open);
  // b4 r2 (home): on Home a dialog is one of its cards (useDialogPlace)
  const home = !!useDialogPlace((s) => s.place);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <ModalFrame
          key="dialog"
          className={clsx('fixed inset-0 z-[70]', home ? HOME_CARD_REST : 'grid place-items-center p-5')}
        >
          <motion.div
            className={home ? HOME_CARD_SCRIM : 'absolute inset-0 bg-[rgba(20,32,26,0.45)]'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={ref}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            data-home-card={home ? '' : undefined}
            // never taller than the screen: a tall card (landscape, larger text) scrolls inside instead of pushing its
            // buttons out of reach
            // (on Home a little tighter, so the band above it keeps room for Mallow on a short phone: index.css)
            className="card-soft relative z-10 max-h-[calc(100dvh-2.5rem)] w-full max-w-sm overflow-y-auto overscroll-contain p-6 outline-none"
            // (on Home it rises from below, where it rests; reduced motion fades it: index.css)
            initial={home ? { opacity: 0, y: 48, scale: 0.97 } : { opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={home ? { opacity: 0, y: 28, scale: 0.98, transition: { duration: 0.18, ease: 'easeIn' } } : { opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
          >
            <h2 id={titleId} className="text-xl font-semibold text-ink">
              {title}
            </h2>
            <div className="mt-2 text-ink-soft">{children}</div>
            {actions && <div className="mt-6 flex flex-col gap-2">{actions}</div>}
          </motion.div>
        </ModalFrame>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// ---------- Toasts ----------
export interface Toast {
  id: number;
  title: string;
  body?: string;
  icon?: ReactNode;
  /** Keep the icon in a narrow slot too (it's the point of the toast, e.g. a visitor's sticker). */
  iconOnNarrow?: boolean;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
  /** b4 r3 (home): a level-up: the toast wears the level's star badge (LevelBadge) instead of an icon. */
  level?: number;
}

/**
 * b4 r3 (home): the level-up's own sticker: a sun-gold star (stickers/uiArt.tsx `level-star`) with the level on its
 * coin. It settles in with a small scale and turn, no flashing; under reduced motion it only fades in with its card
 * (index.css `data-fade-only`). Decorative: the words beside it say the level.
 */
export function LevelBadge({ level, size = 48 }: { level: number; size?: number }) {
  return (
    <motion.span
      aria-hidden
      data-fade-only=""
      className="tc-level"
      style={{ width: size, height: size }}
      initial={{ scale: 0.7, rotate: -16 }}
      animate={{ scale: 1, rotate: -5 }}
      transition={{ type: 'spring', stiffness: 210, damping: 12, delay: 0.08 }}
    >
      <UiArt name="level-star" size={size} />
      {/* (three digits get a smaller size: inline, as index.css sets the badge's number) */}
      <b style={level > 99 ? { fontSize: '0.7rem' } : undefined}>{level}</b>
    </motion.span>
  );
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, 'id'>) => number;
  dismiss: (id: number) => void;
  /** Drop every toast (e.g. Undo offers once an evolution is under way). */
  clear: () => void;
}

let toastSeq = 1;

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = toastSeq++;
    // at most two at once (a stack of three covered the Today card's check button after an evolution)
    set({ toasts: [...get().toasts.slice(-1), { ...t, id }] });
    window.setTimeout(() => get().dismiss(id), t.durationMs ?? 3600);
    return id;
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),
  clear: () => set({ toasts: [] }),
}));

export function toast(t: Omit<Toast, 'id'>): number {
  return useToasts.getState().push(t);
}

/**
 * Where toasts gather (D-067). A screen with fixed chrome publishes a slot so toasts never cover it: Home on phones
 * stacks them just under the HUD, left of the care dock (clear of the HUD, the dock, the companion's face and the
 * next-step card); Home and Garden on wide screens keep them in the world area above the nav, clear of the side
 * panel. With no slot they sit above the nav, as everywhere else.
 */
export interface ToastSlot {
  /** The viewport edge the stack starts from, and its distance from that edge (px). */
  edge: 'top' | 'bottom';
  offset: number;
  /** Insets from the viewport's left and right edges (px). */
  left: number;
  right: number;
  /** Show only the newest toast (on the world screens a stack would reach the companion). */
  single?: boolean;
}

interface ToastSlotState {
  slot: ToastSlot | null;
  /** Bottom edge (px from the viewport top) of the toasts showing in a top slot; null when none are. */
  stackBottom: number | null;
  setSlot: (slot: ToastSlot | null) => void;
  setStackBottom: (bottom: number | null) => void;
}

const sameSlot = (a: ToastSlot | null, b: ToastSlot | null) =>
  a === b ||
  (!!a && !!b && a.edge === b.edge && a.offset === b.offset && a.left === b.left && a.right === b.right && !!a.single === !!b.single);

export const useToastSlot = create<ToastSlotState>((set, get) => ({
  slot: null,
  stackBottom: null,
  setSlot: (slot) => {
    if (!sameSlot(get().slot, slot)) set({ slot });
  },
  setStackBottom: (stackBottom) => {
    if (get().stackBottom !== stackBottom) set({ stackBottom });
  },
}));

type Box = { top: number; bottom: number; left: number; right: number };

/** Room kept between a toast and the row it moves away from, and at the screen's edge or the nav (px). */
export const TOAST_AVOID_GAP = 8;

/**
 * b6 (ui): how far the toast stack moves (px, y down; 0: stay) so it doesn't cover `avoid`, the row with keyboard focus.
 * `stack` is where the stack rests unmoved; it may move between `min` and `max` (the screen's top and the nav). It moves
 * the least it can: just above the row or just below it, whichever fits. When neither fits whole, the one that leaves
 * the least of the row covered.
 */
export function toastShift(stack: Box, avoid: Box | null, min: number, max: number, gap = TOAST_AVOID_GAP): number {
  if (!avoid) return 0;
  const crosses = stack.left < avoid.right && stack.right > avoid.left && stack.top < avoid.bottom && stack.bottom > avoid.top;
  if (!crosses) return 0;
  const up = avoid.top - gap - stack.bottom;
  const down = avoid.bottom + gap - stack.top;
  const fitsUp = stack.top + up >= min;
  const fitsDown = stack.bottom + down <= max;
  if (fitsUp && fitsDown) return Math.round(-up <= down ? up : down);
  if (fitsUp) return Math.round(up);
  if (fitsDown) return Math.round(down);
  // neither fits: as far as it can go either way, whichever covers less of the row
  const lo = min - stack.top;
  const hi = max - stack.bottom;
  const left = (dy: number) => Math.max(0, Math.min(stack.bottom + dy, avoid.bottom) - Math.max(stack.top + dy, avoid.top));
  return Math.round(left(lo) <= left(hi) ? lo : hi);
}

/**
 * The row keyboard focus is on (its list row, or the control itself when the row is tall), or null: no focus, focus in
 * the stack itself (its Undo), or focus without its ring (a tap's: the toast's Undo never moves under a finger).
 */
function keyboardRow(stack: HTMLElement): HTMLElement | null {
  const f = document.activeElement;
  if (!(f instanceof HTMLElement) || f === document.body || stack.contains(f) || f.hasAttribute('data-quiet-focus')) return null;
  let ring: boolean;
  try {
    ring = f.matches(':focus-visible');
  } catch {
    ring = lastInputModality() === 'keyboard';
  }
  if (!ring) return null;
  const row = f.closest<HTMLElement>('li, [role="row"]');
  return row && row.offsetHeight <= window.innerHeight * 0.35 ? row : f;
}

/**
 * b6 (ui, the independent review: "with the keyboard, the XP message covers part of the checked row"): while toasts
 * show, the stack keeps clear of the row keyboard focus is on, on every screen: it moves just above the row or just
 * below it (`toastShift`), within the screen and above the nav, and goes back once focus leaves or the last toast has
 * gone. Checked once a frame while a toast shows with keyboard focus somewhere (the row may move with the Today sheet),
 * not at all otherwise. Written straight to the stack's style, so its toasts' own enter and layout animations are left
 * alone.
 */
function useToastsAvoidFocus(ref: RefObject<HTMLDivElement | null>, showing: boolean) {
  const shift = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const apply = (dy: number) => {
      if (Math.abs(dy - shift.current) < 1) return;
      shift.current = dy;
      el.style.transform = dy ? `translateY(${dy}px)` : '';
    };
    const check = () => {
      frame = 0;
      // (a toast leaving still counts: the stack stays clear until it has gone)
      const row = el.childElementCount > 0 ? keyboardRow(el) : null;
      if (!row) return apply(0);
      const r = el.getBoundingClientRect();
      const a = row.getBoundingClientRect();
      const nav = document.querySelector('nav[aria-label="Main"] > div')?.getBoundingClientRect();
      const floor = nav && nav.height > 0 && nav.top < window.innerHeight - 20 ? nav.top : window.innerHeight;
      // (where its toasts rest, unmoved: their layout boxes down the stack, a leaving one popped out of the flow too,
      // without their own enter and leave motion; across, only as wide as they are, centred in their slot)
      let top = r.top;
      let bottom = r.bottom;
      let left = r.right;
      let right = r.left;
      for (const t of el.children) {
        const c = t as HTMLElement;
        const q = c.getBoundingClientRect();
        top = Math.min(top, r.top + c.offsetTop);
        bottom = Math.max(bottom, r.top + c.offsetTop + c.offsetHeight);
        left = Math.min(left, q.left);
        right = Math.max(right, q.right);
      }
      const stack = { top: top - shift.current, bottom: bottom - shift.current, left, right };
      apply(a.height > 0 ? toastShift(stack, a, TOAST_AVOID_GAP, floor - TOAST_AVOID_GAP) : 0);
      frame = requestAnimationFrame(check);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    // (after a click, or a key's, the app's own frame work for it — a list scrolled to keep the row in view, a sheet
    // set off — is queued first, then this check: the stack is placed against where the row is drawn in that frame,
    // not where it was the frame before)
    const requeue = () => {
      if (!frame) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    };
    wake();
    document.addEventListener('focusin', wake);
    window.addEventListener('click', requeue);
    window.addEventListener('keyup', requeue);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('focusin', wake);
      window.removeEventListener('click', requeue);
      window.removeEventListener('keyup', requeue);
    };
  }, [ref, showing]);
}

export function ToastViewport() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  const slot = useToastSlot((s) => s.slot);
  const setStackBottom = useToastSlot((s) => s.setStackBottom);
  const ref = useRef<HTMLDivElement>(null);
  const top = slot?.edge === 'top';
  const shown = slot?.single ? toasts.slice(-1) : toasts;
  // A narrow slot (beside Home's care dock on a phone) gets a slimmer toast: no art, smaller type, a two-line message.
  const narrow = !!slot && typeof window !== 'undefined' && window.innerWidth - slot.left - slot.right < 320;
  useToastsAvoidFocus(ref, shown.length > 0);

  // Tell the companion's thought bubble where a top stack ends, so it can sit just below it. (b4 r2: a screen's bottom
  // stack is measured too: Home's wide layout keeps one message at a time, so its bubble waits until a toast has gone)
  const remeasure = useRef<() => void>(() => undefined);
  useEffect(() => {
    const el = ref.current;
    if (!el || !slot) {
      setStackBottom(null);
      return;
    }
    const measure = () => setStackBottom(el.childElementCount > 0 ? Math.round(el.getBoundingClientRect().bottom) : null);
    remeasure.current = measure;
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      setStackBottom(null);
    };
  }, [top, slot, setStackBottom]);

  return (
    <div
      ref={ref}
      className={clsx('pointer-events-none fixed z-[80] flex flex-col items-center gap-2', !slot && 'inset-x-0 px-4')}
      style={
        slot
          ? { [slot.edge]: slot.offset, left: slot.left, right: slot.right }
          : { bottom: 'calc(var(--nav-h) + var(--safe-bottom) + 12px)' }
      }
      aria-live="polite"
      role="status"
    >
      {/* (a popped-out toast leaving no longer resizes the stack, so it's measured again once it's gone) */}
      <AnimatePresence initial={false} mode={slot?.single ? 'popLayout' : 'sync'} onExitComplete={() => remeasure.current()}>
        {shown.map((t) => (
          <motion.div
            key={t.id}
            layout
            data-toast=""
            initial={{ opacity: 0, y: top ? -16 : 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            // (b4/home: a short exit, so the one message lane is free again quickly for Mallow's waiting line; b4 r2:
            // under reduced motion index.css drops the slide and the scale, so it fades in and out in place)
            exit={{ opacity: 0, y: top ? -10 : 12, scale: 0.96, transition: { duration: 0.18, ease: 'easeIn' } }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            // (b4 r3 home: a sticker, like Home's cards and the peek: index.css tc-toast)
            className={clsx(
              'tc-toast pointer-events-auto flex w-full max-w-md items-center',
              narrow ? (t.actionLabel ? 'gap-2 py-1.5 pr-1.5 pl-3' : 'px-4 py-2') : 'gap-3 py-2.5 pr-2.5 pl-3',
            )}
            // a tap on the message clears it (the action button keeps its own behaviour)
            onClick={(e) => {
              if (!(e.target as HTMLElement).closest('button')) dismiss(t.id);
            }}
          >
            {t.level ? <LevelBadge level={t.level} /> : t.icon && (!narrow || t.iconOnNarrow) && <span className="tc-toast-art">{t.icon}</span>}
            <div className="min-w-0 flex-1">
              <p className={clsx('font-display font-semibold', narrow && 'text-[0.9rem] leading-snug')}>{t.title}</p>
              {t.body && <p className={clsx('tc-toast-soft', narrow ? 'line-clamp-2 text-[0.8rem] leading-snug' : 'text-sm')}>{t.body}</p>}
            </div>
            {t.actionLabel && (
              <button
                type="button"
                className={clsx(
                  'tc-toast-act shrink-0 rounded-full font-bold',
                  // narrow: a slimmer pill, still a 44 px target (the ::before reaches into the toast's padding)
                  narrow ? "relative h-9 px-3 before:absolute before:-inset-1 before:content-['']" : 'min-h-11 px-4',
                )}
                onClick={() => {
                  t.onAction?.();
                  dismiss(t.id);
                }}
              >
                {t.actionLabel}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
