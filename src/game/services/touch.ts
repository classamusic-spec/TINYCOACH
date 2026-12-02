/**
 * Touch (gestures on the companion) — everything around a reaction, shared by the 3D world (game/scene/touchBridge.ts)
 * and the 2D companion on the no-WebGL sky (app/skyTouch.ts):
 *
 * - **Care, no new economy:** a gesture counts as the existing pat at most once per the pat's cooldown (rules/touch.ts
 *   `gesturePats`): the same `care('pat')` and `care:done` a tap brings, so the bond grows only through the pat.
 * - **The trick book:** a reaction found for the first time is kept with its day (`tc.tricks.v1`) and gets a small
 *   toast ("New way to play: Spin!") once Home is calm (`calmNow()`: never over a dialog, a story, a cinematic, the
 *   tour or another toast). With Calm's "Fewer surprises" on there is no toast: it simply appears in the book.
 * - **Lines:** about one gesture in three, said only once no other reply is showing (it waits, like the visitors'
 *   `sayWhenFree`, and gives up rather than cut one off). Asleep, a sleepy mumble shows even though it sleeps.
 * - **Haptics and sounds** per reaction, through the person's settings (haptics off = none); Calm's low stimulation
 *   makes sounds softer and haptics a single short tick.
 *
 * Nothing here runs in Little Sprouts (the adult world never mounts there; checked again anyway), and nothing leaves
 * the device.
 */
import { gameEvents } from '@/game/core/events';
import { gesturePats, LINE_CHANCE, TRICKS, type TouchLineKey, type TrickId } from '@/game/rules/touch';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { pickLine } from '@/features/home/petLines';
import { TOUCH_LINES } from '@/features/home/lines/touch';
import { calmNow } from '@/features/home/moments/calm';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { todayKey } from '@/game/services/progression';
import { toast, useToasts } from '@/design-system/feedback';
import { trickIcon } from '@/design-system/stickers/tricksLazy';
import { isUnlocked } from '@/features/disclosure/unlocks';
import { sound } from '@/sound/soundEngine';
import type { SoundEventKey } from '@/sound/soundEvents';
import { usePet } from '@/stores/petStore';
import { useSettings } from '@/stores/settingsStore';
import { useTricks } from '@/stores/trickStore';

type CalmPrefs = { lowStim?: boolean; fewerSurprises?: boolean };

/** Calm mode (the calm scope's `settings.calm`, read defensively so this works before and after it lands). */
function calm(): CalmPrefs | undefined {
  return (useSettings.getState() as unknown as { calm?: CalmPrefs }).calm;
}

/** Calm's low stimulation: no particles, softer sounds, the gentle versions. */
export function lowStim(): boolean {
  return calm()?.lowStim === true;
}

/** Calm's fewer surprises: one-time moments don't pop up by themselves. */
export function fewerSurprises(): boolean {
  return calm()?.fewerSurprises === true;
}

const childMode = () => typeof window !== 'undefined' && littleSproutsActive(window.location.pathname);

// ------------------------------------------------------------------ care

/** A gesture's pat: the existing care, at most once per its cooldown. True when it counted. */
export function gesturePat(now = Date.now()): boolean {
  const pet = usePet.getState();
  if (childMode() || !gesturePats(pet.lastCare.pat, now)) return false;
  pet.care('pat', now);
  gameEvents.emit('care:done', { action: 'pat', rewarded: true });
  return true;
}

// ------------------------------------------------------------------ the trick book

/** Found for the first time? Kept with today's (logical) day; the toast follows when Home is calm. */
export function noteTrick(trick: TrickId, { announce = true }: { announce?: boolean } = {}): boolean {
  if (childMode()) return false;
  const found = useTricks.getState().discover(trick, todayKey());
  if (found && announce && !fewerSurprises()) announceTrick(trick);
  return found;
}

const TICK_MS = 250;
/** Calm for this long before the toast shows (the reaction plays first). */
const SETTLE_MS = 700;
/** A find this old with no calm moment yet is just in the book (the toast only makes sense right after it). */
const ANNOUNCE_WITHIN_MS = 45_000;
let announcing: { trick: TrickId; since: number; calmSince: number; timer: number } | null = null;
const queue: TrickId[] = [];

/** "New way to play: Spin!", once Home is calm (the next find waits its turn). */
export function announceTrick(trick: TrickId): void {
  if (typeof window === 'undefined') return;
  if (announcing) {
    if (!queue.includes(trick) && announcing.trick !== trick) queue.push(trick);
    return;
  }
  const now = Date.now();
  announcing = { trick, since: now, calmSince: 0, timer: 0 };
  announcing.timer = window.setInterval(tickAnnounce, TICK_MS);
}

function calmEnough(): boolean {
  try {
    // (calmNow reads what Home lends the moments chunk; until that has loaded, it isn't calm yet)
    return calmNow() && useToasts.getState().toasts.length === 0 && !fewerSurprises();
  } catch {
    return false;
  }
}

function tickAnnounce(): void {
  const a = announcing;
  if (!a) return;
  const now = Date.now();
  if (now - a.since > ANNOUNCE_WITHIN_MS || childMode()) return nextAnnounce();
  if (!calmEnough()) {
    a.calmSince = 0;
    return;
  }
  a.calmSince ||= now;
  if (now - a.calmSince < SETTLE_MS) return;
  const def = TRICKS[a.trick];
  sound.play('reward_star_collect', { volume: lowStim() ? 0.4 : 0.7 });
  toast({ icon: trickIcon(a.trick), iconOnNarrow: true, title: `New way to play: ${def.name}!`, body: isUnlocked('island') ? 'It’s in your Island journal → Ways to play.' : undefined, durationMs: 4200 }); // (the Island tab: from the 2nd day)
  nextAnnounce();
}

function nextAnnounce(): void {
  if (announcing) window.clearInterval(announcing.timer);
  announcing = null;
  const next = queue.shift();
  if (next) announceTrick(next);
}

/** Tests: forget any waiting announcement. */
export function resetTouchMoments(): void {
  if (announcing && typeof window !== 'undefined') window.clearInterval(announcing.timer);
  announcing = null;
  queue.length = 0;
  lastMurmur = -Infinity;
}

// ------------------------------------------------------------------ lines

/** About one gesture in three: a line, said once no other reply is showing (or not at all if one stays up). */
export function sayTouchLine(key: TouchLineKey, rand: () => number = Math.random): boolean {
  if (childMode() || rand() >= LINE_CHANCE) return false;
  const text = pickLine(TOUCH_LINES[key], rand);
  sayWhenFree(text, false);
  return true;
}

let lastMurmur = -Infinity;

/** Asleep: a sleepy mumble ("five more minutes"), shown even though it sleeps; at most one every 8 s. */
export function murmur(rand: () => number = Math.random): boolean {
  const now = Date.now();
  if (childMode() || now - lastMurmur < 8000) return false;
  lastMurmur = now;
  sayWhenFree(pickLine(TOUCH_LINES.sleepy, rand), true);
  return true;
}

/** Wait (up to ~2.5 s) for a reply that is showing to end; then speak, or let it go. */
function sayWhenFree(text: string, sleepTalk: boolean, tries = 0): void {
  const line = usePetLineStore.getState();
  if (line.text && !line.ambient) {
    if (tries < 10) window.setTimeout(() => sayWhenFree(text, sleepTalk, tries + 1), 250);
    return;
  }
  line.say(text, 3600, false, sleepTalk);
}

// ------------------------------------------------------------------ haptics and sounds

/**
 * Each reaction's own feel (Vibration API patterns, ms on / off): a whirr of ticks for a spin, a thump for a landing,
 * a heartbeat for hearts, a purr for content. Low stimulation keeps only a short first tick.
 */
export const TOUCH_HAPTICS: Readonly<Record<string, readonly number[]>> = {
  'touch-spin': [8, 40, 8, 40, 8],
  'touch-jump': [12],
  'touch-land': [18],
  'touch-squish': [22],
  'touch-pop': [8, 30, 12, 30, 8],
  'touch-dizzy': [6, 70, 6, 70, 6, 70, 6],
  'touch-giggle': [6, 28, 6, 28, 6, 28, 6],
  'touch-hearts': [10, 70, 18],
  'touch-boop': [14],
  'touch-content': [5, 90, 5, 90, 5],
  'touch-boing': [16, 34, 10, 34, 6],
  'touch-sleepy': [5],
  'touch-wobble': [8],
  'touch-gentle': [6],
  'touch-hold': [6],
};

/** A reaction's haptic, if the person has haptics on (Settings) and the browser can (the same guard as `haptic`). */
export function touchHaptic(name: string): void {
  const pattern = TOUCH_HAPTICS[name];
  if (!pattern || !useSettings.getState().haptics) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (activation && !activation.hasBeenActive) return;
  try {
    navigator.vibrate(lowStim() ? Math.max(4, Math.round(pattern[0]! / 2)) : (pattern as number[]));
  } catch {
    /* unsupported */
  }
}

/** Each reaction's sounds (existing keys only): a rustle for a spin, a two-note hop, a blip for a boing… */
export const TOUCH_SOUNDS: Readonly<Record<string, SoundEventKey>> = {
  'touch-spin': 'pet_leaf_rustle',
  'touch-spin-end': 'pet_giggle_soft',
  'touch-jump': 'ui_tap_confirm',
  'touch-land': 'ui_tap_soft',
  'touch-squish': 'ui_tap_soft',
  'touch-pop': 'xp_orb_collect',
  'touch-dizzy': 'reward_star_collect',
  'touch-shake': 'pet_leaf_rustle',
  'touch-giggle': 'pet_giggle_soft',
  'touch-giggle-2': 'pet_giggle_soft',
  'touch-hearts': 'pet_happy_chime',
  'touch-boop': 'xp_orb_collect',
  'touch-content': 'pet_sunlight',
  'touch-boing': 'xp_orb_collect',
  'touch-sleepy': 'pet_leaf_rustle',
  'touch-wobble': 'ui_tap_soft',
  'touch-gentle': 'ui_tap_soft',
  /** Prism's crystals chime. */
  'touch-chime': 'reward_star_collect',
};

/** Play a reaction's sound: softer under low stimulation, and quiet while it sleeps. */
export function touchSound(name: string, quiet = false): void {
  const key = TOUCH_SOUNDS[name];
  if (key) sound.play(key, { volume: (lowStim() ? 0.4 : 0.8) * (quiet ? 0.5 : 1) });
}
