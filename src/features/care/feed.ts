/**
 * Feeding (care batch): one snack from the tray becomes the care.
 *
 * 1. A sleeping companion wakes gently first (like every other kind of care).
 * 2. The care itself (`usePet.care('feed')`: joy, once per cooldown) and `care:done` (the bond, the ledger).
 * 3. The Snack book records the snack (and a favorite found, from the companion's fixed tastes; rules/snacks.ts).
 * 4. The little meal: the snack is cued for the 3D prop (world/careCue.ts) and the eat clip plays: the snack flies to
 *    the companion in an arc, it chews with puffed cheeks, swallows, wiggles. Calm (reduced motion or low
 *    stimulation): 'nibble' — the snack fades in by the mouth and a small nod, no particles, fewer sounds.
 * 5. After the meal, a line about that snack (the first time) or about snacks (later), said when no other line is
 *    showing; a favorite found says "This is one of my favorites!" (once per favorite) and a small toast points to the
 *    Snack book.
 *
 * Nothing here runs in Little Sprouts (the care dock is adult Home only) or leaves the device.
 */
import { createElement } from 'react';
import { companionAsleep } from '@/game/rules/care';
import { isFavoriteSnack, snackById, type SnackId } from '@/game/rules/snacks';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { todayKey } from '@/game/services/progression';
import { cueSnack } from '@/game/world/careCue';
import { toast } from '@/design-system/feedback';
import { SnackArt } from '@/design-system/stickers/snacks';
import { TOAST_ART_SIZE } from '@/design-system/stickers/ui';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { CARE_LINES, pickLine } from '@/features/home/petLines';
import { FAVORITE_AGAIN_LINES, FAVORITE_FOUND_LINE, FEED_COPY, SNACK_LINES } from '@/features/home/lines/care';
import { sound } from '@/sound/soundEngine';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { useSnackBook } from '@/stores/snackStore';
import { localHour } from '@/utils/time';
import { isUnlocked } from '@/features/disclosure/unlocks';

/** When the meal's line is said: the eat clip (3.2 s) has swallowed; the calm nibble is shorter. */
export const LINE_AFTER_MS = { eat: 3200, nibble: 2300 } as const;
/** How long the line shows (it ends before the bond's heart hug, CARE_CLIP_MS.feed). */
export const LINE_MS = 2500;

export interface FeedResult {
  snack: SnackId;
  rewarded: boolean;
  favorite: boolean;
  found: boolean;
  firstTry: boolean;
  calm: boolean;
}

/**
 * Low stimulation (Calm mode, owned by the calm batch: `settings.calm.lowStim`). Read defensively so this builds
 * before that setting exists; once it merges, `calmSettings()` in features/calm/calm.ts is the one to read.
 */
export function lowStimFrom(settings: unknown): boolean {
  const calm = (settings as { calm?: { lowStim?: unknown } } | null)?.calm;
  return calm?.lowStim === true;
}

const timers = new Set<number>();
const later = (ms: number, fn: () => void) => {
  const id = window.setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
};

/** Tests: drop any line or toast still waiting. */
export function cancelFeedTimers(): void {
  for (const id of timers) window.clearTimeout(id);
  timers.clear();
}

/** Say a reply once no other reply is showing (ambient chatter gives way), like the visitors' hello. */
function sayWhenFree(text: string, tries = 0): void {
  const line = usePetLineStore.getState();
  if (line.text && !line.ambient && tries < 24) {
    later(250, () => sayWhenFree(text, tries + 1));
    return;
  }
  line.say(text, LINE_MS);
}

/** The Island journal's Snacks page (flavor pass, journal track: each collection is its own page). */
export function openSnackBook(navigate: (to: string) => void): void {
  navigate('/island/journal/snacks');
}

/** Give the companion one snack. Returns what happened, or null while a cinematic holds the stage (or in Little Sprouts). */
export function feedSnack(id: SnackId, opts: { navigate?: (to: string) => void; now?: number } = {}): FeedResult | null {
  const stage = useStage.getState();
  if (stage.cinematic || littleSproutsActive(window.location.pathname)) return null;
  const now = opts.now ?? Date.now();
  const settings = useSettings.getState();
  const pet = usePet.getState();
  if (companionAsleep(pet, settings, localHour(new Date(now), settings.timeZone), now)) {
    pet.setAsleep(false);
    stage.trigger('wake');
  }
  const { rewarded } = pet.care('feed', now);
  const favorite = isFavoriteSnack(useProgress.getState().deckSeed, id);
  const step = useSnackBook.getState().record(id, todayKey(new Date(now)), favorite);
  const calm = prefersReducedMotion(settings.motion) || lowStimFrom(settings);
  cueSnack({ snack: id, favorite, found: step.foundFavorite, calm });
  stage.trigger(calm ? 'nibble' : 'eat');
  sound.play('pet_snack_toss', { volume: calm ? 0.6 : 1 });
  gameEvents.emit('care:done', { action: 'feed', rewarded });

  const name = useProfile.getState().petName || 'Mallow';
  // a favorite found says so; a favorite again is a happy line; a first try names the snack; after that, the snack's
  // own line or one of the general snack lines (a little variety)
  const line = step.foundFavorite
    ? FAVORITE_FOUND_LINE
    : favorite
      ? pickLine(FAVORITE_AGAIN_LINES)
      : step.firstTry
        ? SNACK_LINES[id]
        : pickLine([SNACK_LINES[id], ...CARE_LINES.feed]);
  later(calm ? LINE_AFTER_MS.nibble : LINE_AFTER_MS.eat, () => {
    sayWhenFree(line);
    if (!step.foundFavorite) return;
    const snack = snackById(id);
    // (flavor pass: the Island tab is shown from the 2nd day; before it, the toast doesn't point at the journal)
    const island = isUnlocked('island');
    later(500, () =>
      toast({
        icon: createElement(SnackArt, { snack: id, size: TOAST_ART_SIZE }),
        iconOnNarrow: true,
        title: FEED_COPY.foundTitle(name, snack?.name ?? ''),
        body: island ? FEED_COPY.foundBody : undefined,
        durationMs: 6000,
        ...(opts.navigate && island ? { actionLabel: 'Open book', onAction: () => openSnackBook(opts.navigate!) } : {}),
      }),
    );
  });
  return { snack: id, rewarded, favorite, found: step.foundFavorite, firstTry: step.firstTry, calm };
}
