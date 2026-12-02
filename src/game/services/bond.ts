/**
 * Bond service — passive listeners, installed once from main.tsx.
 *
 * - 'care:done' grows the bond (rules/bond.ts → stores/bondStore.ts). A milestone gets a small moment: a toast,
 *   the newly learned trick and a new line. Once the bond is ready, the favorite kind of care gets a heart hug.
 *   A snack ('feed', care batch) counts like any care; its hug waits for the whole little meal and the snack's own
 *   line (CARE_CLIP_MS.feed), so the two never talk over each other.
 * - Unlocked tricks (and unlocked lines) show up now and then on Home — never while the companion sleeps, during
 *   a cinematic, in focus, or (for tricks) with reduced motion.
 * - 'mood:logged' with a heavy mood offers, at most once a day, to read a happy memory from the Memory Jar —
 *   back on Home, once nothing else is on screen.
 *
 * Listeners only present what already happened; the bond's rules live in rules/bond.ts. Nothing here runs during
 * a Little Sprouts session or on /little-sprouts, and nothing leaves the device.
 */
import { gameEvents } from '@/game/core/events';
import {
  CARE_CLIP_MS,
  FAVORITE_LINES,
  HAPPY_MEMORY_LINE,
  IDLE_TRICKS,
  TRICKS,
  bondLines,
  favoriteReactionDue,
  fillBondCopy,
  trickAction,
  type BondMilestone,
  type BondTrick,
} from '@/game/rules/bond';
import { companionAsleep, type CareAction } from '@/game/rules/care';
import { useStage } from '@/game/scene/stageStore';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { LOW_MOODS } from '@/game/services/moodService';
import { todayKey } from '@/game/services/progression';
import { toast } from '@/design-system/feedback';
import { storyIcon } from '@/design-system/stickers/storyLazy';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { pickLine } from '@/features/home/petLines';
import { sound } from '@/sound/soundEngine';
import { useBond } from '@/stores/bondStore';
import { noteDate, pickHappyMemory, useMemories, weekStartOf, type MemoryNote } from '@/stores/memoryStore';
import type { MoodId } from '@/stores/moodStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';

/** How often the idle scheduler looks around. */
export const IDLE_CHECK_MS = 15_000;
/** Time between idle tricks/lines: a random gap in this range. */
export const IDLE_GAP_MS: readonly [number, number] = [70_000, 130_000];
/** Quiet time after anything else the companion did (care, a wave, a step) before an idle trick. */
export const IDLE_QUIET_MS = 8_000;
/** After arriving back on Home, a moment to settle before a waiting memory is offered. */
export const HAPPY_OFFER_DELAY_MS = 1_600;

export interface BondServiceOptions {
  now?: () => number;
  pathname?: () => string;
  random?: () => number;
  /** Idle tricks and lines on Home (default on; tests turn the timer off). */
  idle?: boolean;
}

interface Runtime {
  uninstall: () => void;
  idleTick: () => void;
}

let runtime: Runtime | null = null;

/** For tests: run one idle check now (no-op when not installed). */
export function bondIdleTick(): void {
  runtime?.idleTick();
}

export function installBond(options: BondServiceOptions = {}): () => void {
  if (runtime) return runtime.uninstall;
  const now = options.now ?? (() => Date.now());
  const pathname = options.pathname ?? (() => window.location.pathname);
  const rand = options.random ?? Math.random;
  const offs: (() => void)[] = [];
  const timers = new Set<number>();
  const gap = () => IDLE_GAP_MS[0] + rand() * (IDLE_GAP_MS[1] - IDLE_GAP_MS[0]);
  let lastActivity = now();
  let lastTrick: BondTrick | null = null;
  let nextIdleAt = now() + gap();

  const later = (ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  const childMode = () => useLittleSprouts.getState().session.active === true || pathname().startsWith('/little-sprouts');
  const petName = () => useProfile.getState().petName || 'Mallow';
  const say = (text: string) => {
    if (text) usePetLineStore.getState().say(text);
  };
  const asleepNow = () => {
    const settings = useSettings.getState();
    const t = now();
    return companionAsleep(usePet.getState(), settings, localHour(new Date(t), settings.timeZone), t);
  };
  /** The companion is on screen (Home or Garden), awake, and no cinematic is playing. */
  const canPerform = () => {
    const st = useStage.getState();
    if (st.cinematic || (st.view !== 'home' && st.view !== 'garden')) return false;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
    return !asleepNow();
  };

  /** Play a trick after the care animation that earned it (never cutting that animation short). */
  const perform = (action: CareAction, trick: BondTrick, line: () => string) => {
    if (action === 'tuck') {
      // Tucking in: queued right behind the yawn, the trick replaces it in the same frame and the companion
      // drifts off as soon as it ends (any later trigger would wake it). Thought bubbles hide while it sleeps.
      const st = useStage.getState();
      if (!st.cinematic && (st.view === 'home' || st.view === 'garden')) st.trigger(trickAction(trick));
      return;
    }
    later(CARE_CLIP_MS[action], () => {
      if (childMode() || !canPerform()) return;
      useStage.getState().trigger(trickAction(trick));
      lastActivity = now();
      say(line());
    });
  };

  const celebrate = (m: BondMilestone, action: CareAction) => {
    const trick: BondTrick = m.unlock.kind === 'trick' ? m.unlock.trick : 'adore';
    sound.play('achievement_unlock');
    toast({
      // the trick it teaches, or the heart hug for a favorite kind of care
      icon: storyIcon(TRICKS[trick].sticker),
      title: m.title,
      body: fillBondCopy(m.body, petName(), useBond.getState().favorite),
      durationMs: 5600,
    });
    perform(action, trick, () => m.line);
  };

  const onCare = (action: CareAction, rewarded: boolean) => {
    if (childMode()) return;
    const step = useBond.getState().record(action, rewarded, now());
    lastActivity = now();
    const top = step.reached[step.reached.length - 1];
    if (top) celebrate(top, action);
    else if (favoriteReactionDue(step.next, action, step.gained)) perform(action, 'adore', () => pickLine(FAVORITE_LINES[action], rand));
  };

  const themeLines = (): string[] => {
    const week = weekStartOf(todayKey(new Date(now())));
    const theme = useMemories.getState().themes.find((t) => t.week === week);
    return theme ? [`Our little theme this week: ${theme.label}. I like it!`] : [];
  };

  const idleTick = () => {
    const t = now();
    if (t < nextIdleAt) return;
    const st = useStage.getState();
    if (childMode() || st.view !== 'home' || !canPerform() || t - lastActivity < IDLE_QUIET_MS) {
      nextIdleAt = t + 30_000;
      return;
    }
    nextIdleAt = t + gap();
    const bond = useBond.getState();
    const lines = [...bondLines(bond.milestones), ...themeLines()];
    const tricks = prefersReducedMotion(useSettings.getState().motion) ? [] : IDLE_TRICKS.filter((x) => bond.tricks.includes(x));
    if (tricks.length && (!lines.length || rand() < 0.75)) {
      const pool = tricks.length > 1 ? tricks.filter((x) => x !== lastTrick) : tricks;
      const trick = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
      lastTrick = trick;
      st.trigger(trickAction(trick));
      lastActivity = t;
      if (rand() < 0.6) say(pickLine(TRICKS[trick].lines, rand));
    } else if (lines.length) {
      say(pickLine(lines, rand));
    }
  };

  const readMemory = (note: MemoryNote) => {
    sound.play('ambient_soft_chime');
    toast({ icon: storyIcon('sparkles'), title: noteDate(note.day), body: `“${note.text}”`, durationMs: 12_000 });
  };

  // A heavy check-in leaves the offer waiting until you're back on Home with the companion: the mood screen's
  // own words (and its helpline note) are never covered, and it never lands on top of another dialog.
  let happyPending: string | null = null;
  const offerHappy = (tries = 0) =>
    later(tries ? 2000 : HAPPY_OFFER_DELAY_MS, () => {
      const day = todayKey(new Date(now()));
      const st = useStage.getState();
      if (happyPending !== day || childMode() || st.view !== 'home') return;
      // An evolution about to start (it clears toasts), a cinematic, or any dialog: wait for calm.
      const busy = !!st.cinematic || useProgress.getState().pendingEvolution !== null || !!document.querySelector('[aria-modal="true"]');
      if (busy) return tries < 30 ? offerHappy(tries + 1) : undefined;
      const mem = useMemories.getState();
      const note = mem.happyOfferedOn === day ? null : pickHappyMemory(mem.notes, day, rand);
      happyPending = null;
      if (!note) return;
      mem.markHappyOffered(day);
      say(HAPPY_MEMORY_LINE);
      toast({
        icon: storyIcon('jar'),
        title: 'Want to read a happy memory?',
        body: 'A little paper from your Memory Jar.',
        actionLabel: 'Read',
        durationMs: 9000,
        onAction: () => readMemory(note),
      });
    });

  const onMood = (mood: string) => {
    if (childMode() || !LOW_MOODS.includes(mood as MoodId)) return;
    const day = todayKey(new Date(now()));
    const mem = useMemories.getState();
    if (mem.happyOfferedOn === day || !pickHappyMemory(mem.notes, day, rand)) return;
    happyPending = day;
    if (useStage.getState().view === 'home') offerHappy();
  };

  offs.push(
    gameEvents.on('care:done', ({ action, rewarded }) => onCare(action, rewarded)),
    gameEvents.on('mood:logged', ({ mood }) => onMood(mood)),
    gameEvents.on('pet:react', () => {
      lastActivity = now();
    }),
    gameEvents.on('habit:completed', () => {
      lastActivity = now();
    }),
    // Anything queued for the companion (a care animation, a wave) counts as "busy" for a little while.
    // Arriving on Home delivers a waiting happy-memory offer.
    useStage.subscribe((s, prev) => {
      if (s.queued.length > prev.queued.length) lastActivity = now();
      if (s.view === 'home' && prev.view !== 'home' && happyPending) offerHappy();
    }),
  );

  // Another tab's writes (and erases) are handled for every store in stores/crossTab.ts.

  if (options.idle !== false) {
    // The idle check only runs while Home is on screen, so no timer ticks in Little Sprouts or elsewhere.
    let id: number | null = null;
    const sync = () => {
      const want = useStage.getState().view === 'home' && !childMode();
      if (want && id === null) id = window.setInterval(idleTick, IDLE_CHECK_MS);
      if (!want && id !== null) {
        window.clearInterval(id);
        id = null;
      }
    };
    sync();
    offs.push(useStage.subscribe((s, prev) => s.view !== prev.view && sync()));
    offs.push(() => id !== null && window.clearInterval(id));
  }

  const rt: Runtime = {
    idleTick,
    uninstall: () => {
      for (const off of offs) off();
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      if (runtime === rt) runtime = null;
    },
  };
  runtime = rt;
  return rt.uninstall;
}
