/**
 * b4/home (retention 4): on phones, care is one round button just above the Today sheet, at the right edge. A tap fans
 * out the five care buttons from it (Water, Sunshine, Feed, Play, Tuck in; Wake while asleep): they pop straight up the
 * right edge in one evenly spaced column (2026-12-03; it was a fern-frond curl), clear of Mallow. So the island keeps
 * the room an always-open column took, and the place's landmark shows.
 *
 * - The button is a real button: "Care for Mallow", `aria-expanded`, `aria-controls` the group of five. The five keep
 *   their names ("Water Mallow", "Tuck in Mallow", …) and hover tips, and follow it in the Tab order.
 * - Escape or a tap anywhere else closes the fan; focus goes back to the button. Choosing a care closes it too (one
 *   thing at a time). Feed closes it and opens the snack tray, which rises just above the nav (over the Today peek), so
 *   Mallow stays in view while a snack is chosen; the button steps aside while the tray is up (b4 r2: it sat under the
 *   tray's corner).
 * - It opens with a small spring from the button; reduced motion fades it in and out in place.
 * - The Today sheet opening, a cinematic or Watch mode hides the button and closes the fan.
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { careAvailable } from '@/game/rules/care';
import { focusQuietly, lastInputModality, useLayer } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { CARE_ITEMS, CareExtras, CareFace, useCare } from './CareDock';
import { FAN, fanOffsets } from './homeLayout';

/** The care button's own drawing: a heart with a small sprout (asset name ui__icon__care), in the care line style. */
export function CareHeartIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 20.2s-7.4-4.3-7.4-9.6a3.9 3.9 0 0 1 7.4-1.7 3.9 3.9 0 0 1 7.4 1.7c0 5.3-7.4 9.6-7.4 9.6Z" fill="#e8597f" fillOpacity={0.24} stroke="#c63d64" />
      <path d="M12 9.2V5.6" stroke="#3f8a3c" />
      <path d="M12 6.4c-.4-1.7-1.9-2.6-3.4-2.4.2 1.6 1.6 2.6 3.4 2.4ZM12 5.8c.5-1.5 1.9-2.3 3.3-2 -.3 1.5-1.7 2.3-3.3 2Z" fill="#7cc35a" stroke="#3f8a3c" strokeWidth={1.4} />
    </svg>
  );
}

const reducedMotion = () => typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced';

export function CareFan({ hidden = false }: { hidden?: boolean }) {
  const c = useCare();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const reduce = reducedMotion();
  // room above the button for the column: from its centre up to just under the HUD (held sideways: it runs left)
  const [room, setRoom] = useState({ up: Infinity, left: Infinity });
  const offsets = fanOffsets(CARE_ITEMS.length, room.up, room.left);
  const now = Date.now();

  /** From the care button's centre up to just under the HUD, and to the screen's left edge (8 px margins). */
  const measureRoom = () => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    const hud = document.getElementById('tc-hud')?.getBoundingClientRect().bottom ?? 72;
    const next = { up: box.top + box.height / 2 - hud - 8, left: box.left + box.width / 2 - 8 };
    setRoom((prev) => (Math.abs(prev.up - next.up) < 0.5 && Math.abs(prev.left - next.left) < 0.5 ? prev : next));
  };

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) focusQuietly(triggerRef.current);
  };
  // Escape closes the fan when it is the topmost layer (a small card, not a modal: the island stays usable)
  useLayer(open, { onEscape: () => close(true), modal: false });
  // a tap anywhere else closes it (the button itself toggles)
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current?.contains(e.target as Node | null)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open]);
  // the sheet opening, a cinematic or Watch mode: it steps aside
  useEffect(() => {
    if (hidden) {
      setOpen(false);
      c.setTrayOpen(false);
    }
  }, [hidden]);
  // while open, keep the room current: the page may still be settling when the fan opens (the HUD and the sheet ease
  // in after load), and a resize or rotation changes it; the column follows, so it never reaches under the HUD
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const tick = () => {
      measureRoom();
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [open]);
  // opened from the keyboard: the first care button takes focus (a tap leaves focus where it was)
  useEffect(() => {
    if (!open || lastInputModality() !== 'keyboard') return;
    const t = window.setTimeout(() => firstRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open]);

  const toggle = () => {
    sound.play('ui_tap_soft');
    if (c.trayOpen) {
      // the tray is up (Feed): the button puts it away
      c.setTrayOpen(false);
      return;
    }
    c.setWantTray(true);
    measureRoom();
    setOpen((v) => !v);
  };

  const choose = (id: (typeof CARE_ITEMS)[number]['id']) => {
    const keyboard = lastInputModality() === 'keyboard';
    c.act(id);
    // one thing at a time: the fan folds away after a care (Feed's tray takes its place above the button)
    setOpen(false);
    if (keyboard && id !== 'feed') focusQuietly(triggerRef.current);
  };

  const t = FAN.trigger;
  const s = FAN.item;
  return (
    <div
      ref={wrapRef}
      id="tc-care-dock"
      className={clsx('pointer-events-auto relative transition-opacity duration-300', hidden && 'pointer-events-none opacity-0')}
      style={{ width: t, height: t, ['--b' as string]: `${s}px` }}
      data-layout="fan"
      data-open={open || undefined}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            key="fan"
            id="tc-care-fan"
            role="group"
            aria-label={`Care for ${c.petName}`}
            className="absolute inset-0"
            initial={reduce ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={reduce ? { opacity: 0, transition: { duration: 0.18 } } : { opacity: 1, transition: { duration: 0.2 } }}
          >
            {CARE_ITEMS.map((item, i) => {
              const o = offsets[i]!;
              const isFeed = item.id === 'feed';
              const { label, title } = c.names(item);
              return (
                <motion.button
                  key={item.id}
                  ref={i === 0 ? firstRef : undefined}
                  type="button"
                  onClick={() => choose(item.id)}
                  className="group absolute grid place-items-center rounded-full"
                  style={{ left: t / 2 - s / 2, top: t / 2 - s / 2, width: s, height: s }}
                  aria-label={label}
                  title={title}
                  {...(isFeed ? { 'aria-haspopup': 'dialog' as const, 'aria-expanded': c.trayOpen, id: 'tc-feed-button' } : {})}
                  initial={reduce ? { x: o.x, y: o.y, opacity: 0 } : { x: 0, y: 0, scale: 0.4, opacity: 0 }}
                  animate={{ x: o.x, y: o.y, scale: 1, opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { x: 0, y: 0, scale: 0.4, opacity: 0, transition: { duration: 0.16, delay: (CARE_ITEMS.length - 1 - i) * 0.015 } }}
                  transition={reduce ? { duration: 0.18 } : { type: 'spring', stiffness: 520, damping: 30, delay: i * 0.025 }}
                >
                  <CareFace item={item} fresh={!careAvailable(c.lastCare[item.id], item.id, now)} pressed={isFeed && c.trayOpen} />
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-label={`Care for ${c.petName}`}
        aria-expanded={open}
        aria-controls="tc-care-fan"
        title="Care"
        // b4 r2: while the snack tray is up (Feed) the button fades aside, so the tray never covers it; the tray's ×,
        // Escape or a tap elsewhere put the tray away, and focus comes back here
        tabIndex={c.trayOpen ? -1 : undefined}
        className={clsx(
          'group relative grid size-full place-items-center rounded-full transition-opacity duration-200',
          c.trayOpen && 'pointer-events-none opacity-0',
        )}
      >
        <span
          className={clsx(
            'grid size-full place-items-center rounded-full ring-2 ring-white/85 shadow-[0_1px_0_rgba(255,255,255,0.85)_inset,0_-3px_0_rgba(0,0,0,0.08)_inset,0_12px_24px_-12px_rgba(198,61,100,0.75)] transition group-active:scale-90 hc:bg-surface hc:ring-ink dark:ring-white/25',
            open
              ? 'bg-[linear-gradient(160deg,#ffffff,#eef3ea)] dark:bg-[linear-gradient(160deg,#2c3a31,#22302a)]'
              : 'bg-[linear-gradient(160deg,#fff6f8,#ffd3e0)] dark:bg-[linear-gradient(160deg,#ffe8ef,#f7bfd2)]',
          )}
        >
          <motion.span
            className="grid place-items-center"
            initial={false}
            animate={reduce ? { opacity: 1 } : { rotate: open ? 90 : 0, scale: open ? 0.9 : 1 }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 24 }}
          >
            {open ? <X size={24} strokeWidth={2.6} className="text-[#7a4a58] dark:text-cream hc:text-ink" aria-hidden /> : <CareHeartIcon />}
          </motion.span>
        </span>
      </button>
      <CareExtras care={c} feedButton={triggerRef} dock={wrapRef} layout="fan" />
    </div>
  );
}
