/**
 * Typed game event bus. Decouples domain actions (stores/services) from
 * presentation (3D companion reactions, VFX, sound, toasts).
 *
 * Domain code emits; UI/3D/sound subscribe. Never put business rules in
 * a listener — listeners only present what already happened.
 */
import type { CareAction } from '@/game/rules/care';
import type { BondTrick } from '@/game/rules/bond';
import type { TouchClip } from '@/game/rules/touch';
import type { StepClip } from '@/game/pet/stepClips';

export type PetAction =
  | 'happy'
  | 'celebrate'
  | 'tap'
  | 'water'
  | 'sunlight'
  | 'play'
  | 'comfort'
  | 'curious'
  | 'excited'
  | 'wave'
  | 'yawn'
  | 'sleep'
  | 'wake'
  | 'focus'
  | 'evolve'
  // touch (gestures on the companion; rules/touch.ts TOUCH_CLIPS, clips in game/pet/touchClips.ts): spin-left,
  // spin-right, jump, squish, dizzy, giggle, hug, boop, content, boing, sleepy, wobble, nod, slow-blink, lean.
  | TouchClip
  // Bond tricks (rules/bond.ts), unlocked by care milestones and played through the same queue.
  | BondTrick
  // Care (feed): a snack from the tray. 'eat' catches it, chews with puffed cheeks, swallows and wiggles; 'nibble' is
  // the calm version (reduced motion or low stimulation): the snack fades in and Mallow gives a small nod.
  | 'eat'
  | 'nibble'
  // moment batch: the tiny-step moment. 'step' is a checked habit (scene/stepMoment.ts: Mallow faces you for a glad
  // beat and the habit's plant grows); its clips (game/pet/stepClips.ts) play through the same queue.
  | 'step'
  | StepClip;

/**
 * A moment the person saw, for the on-device loop-health ledger (facts only: which kind, never its content).
 * 'first-time': something met for the first time (a visitor, a pressed flower, a collection completed, an anniversary).
 */
export type MomentKind = 'week-card' | 'welcome-back' | 'fresh-start' | 'reminder-card' | 'reminder-added' | 'first-time';

export interface GameEventMap {
  'habit:completed': { habitId: string; title: string; xp: number; dew: number; key: string };
  'habit:undone': { habitId: string; key: string };
  /** b10 (Mallow's house): the person tapped the cottage (a knock); `inside`: Mallow was inside then (rules/house.ts). */
  'house:knock': { inside: boolean };
  'xp:changed': { delta: number; total: number; reason: string };
  'level:up': { level: number; dew: number };
  'evolution:ready': { from: number; to: number };
  'evolution:complete': { stage: number };
  'hatch:complete': Record<string, never>;
  /** A Sunbeam step was added or undone (D-048's "showed up" signal); `dateKey` is the step's day. */
  'sunbeam:progress': { count: number; goal: number; dateKey: string };
  'sunbeam:full': { dateKey: string; postcardId: string };
  'care:done': { action: CareAction; rewarded: boolean };
  'pet:react': { action: PetAction };
  'mood:logged': { mood: string };
  'focus:started': { minutes: number };
  'focus:completed': { minutes: number; xp: number };
  'reward:unlocked': { itemId: string };
  'moment:shown': { kind: MomentKind };
}

type Listener<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

class GameEvents {
  private listeners = new Map<keyof GameEventMap, Set<Listener<never>>>();

  on<K extends keyof GameEventMap>(type: K, fn: Listener<K>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn as Listener<never>);
    return () => set!.delete(fn as Listener<never>);
  }

  emit<K extends keyof GameEventMap>(type: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        (fn as Listener<K>)(payload);
      } catch (err) {
        console.error(`[events] listener for ${String(type)} failed`, err);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const gameEvents = new GameEvents();
