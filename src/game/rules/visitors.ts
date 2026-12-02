/**
 * Garden visitors — small animals that drop by the island because of the user's own recent rhythm
 * (the last 7 days, today included). Pure and deterministic: the same data on the same day always
 * brings the same visitors (no randomness at draw time).
 *
 * - Only kind patterns count (days you did something); nothing is ever counted against anyone.
 * - At most three visit at once. If nobody else qualifies, the snail comes, so the island is never empty.
 * - Order: the freshest pattern first (latest day), then the stronger one (more days), then a gentle
 *   per-day rotation so ties take turns.
 */
import type { StorySticker } from '@/design-system/stickers/story';
import type { Completion, Habit, HabitCategory } from '@/stores/habitStore';
import { addDays, diffDays, type DateKey } from '@/utils/time';

export type VisitorId = 'frog' | 'owl' | 'hedgehog' | 'songbird' | 'bunny' | 'ladybug' | 'snail';

export interface VisitorDef {
  id: VisitorId;
  name: string;
  /** Platform emoji, kept as a fallback (the Visitor book draws `sticker`). */
  emoji: string;
  /** Drawn art (src/design-system/stickers/story.tsx; hedgehog and bunny live in stickers/visitors.tsx). */
  sticker: StorySticker;
  /** Plain-language visit condition (shown in the Visitor book). */
  condition: string;
  /** How many qualifying days (sessions for the owl) in the last 7 days bring this visitor. */
  needs: number;
}

export const VISITORS: readonly VisitorDef[] = [
  { id: 'frog', name: 'Frog', emoji: '🐸', sticker: 'frog', needs: 2, condition: 'Hops over when you’ve had some water (a hydration habit) on 2 of the last 7 days.' },
  { id: 'owl', name: 'Owl', emoji: '🦉', sticker: 'owl', needs: 2, condition: 'Perches nearby after 2 focus sessions in the last 7 days.' },
  { id: 'hedgehog', name: 'Hedgehog', emoji: '🦔', sticker: 'hedgehog', needs: 1, condition: 'Curls up for a nap when you’ve taken a rest day, or done a rest habit, in the last 7 days.' },
  { id: 'songbird', name: 'Songbird', emoji: '🐦', sticker: 'bird', needs: 2, condition: 'Sings along when you’ve checked in on your mood on 2 of the last 7 days.' },
  { id: 'bunny', name: 'Bunny', emoji: '🐰', sticker: 'bunny', needs: 2, condition: 'Bounds by when you’ve moved your body (a movement habit) on 2 of the last 7 days.' },
  { id: 'ladybug', name: 'Ladybug', emoji: '🐞', sticker: 'ladybug', needs: 2, condition: 'Lands when you’ve done a tidy or organizing habit on 2 of the last 7 days.' },
  {
    id: 'snail',
    name: 'Snail',
    emoji: '🐌',
    sticker: 'snail',
    needs: 1,
    condition: 'Always welcome on slow days: comes by when you’ve done a tiny version in the last 7 days, and whenever no one else is visiting.',
  },
];

export const VISITOR_IDS: readonly VisitorId[] = VISITORS.map((v) => v.id);
export const MAX_VISITORS = 3;
export const VISITOR_WINDOW_DAYS = 7;

const HABIT_VISITOR: Partial<Record<HabitCategory, VisitorId>> = {
  hydration: 'frog',
  movement: 'bunny',
  organization: 'ladybug',
  household: 'ladybug',
  rest: 'hedgehog', // tasks batch: resting on purpose ("Lie down for 5 minutes") naps with the hedgehog
};

export function visitorById(id: string): VisitorDef | undefined {
  return VISITORS.find((v) => v.id === id);
}

export interface VisitorInput {
  today: DateKey;
  habits: readonly Pick<Habit, 'id' | 'category'>[];
  completions: Record<string, Pick<Completion, 'habitId' | 'dateKey' | 'lowEnergy'>> | readonly Pick<Completion, 'habitId' | 'dateKey' | 'lowEnergy'>[];
  restDays: readonly DateKey[];
  focusSessions: readonly { dateKey: DateKey; focusedMinutes: number }[];
  moodDays: readonly DateKey[];
}

export interface VisitorStatus {
  id: VisitorId;
  /** Qualifying days in the window (focus sessions for the owl). */
  count: number;
  /** Most recent qualifying day in the window, or null. */
  latest: DateKey | null;
  qualifies: boolean;
}

/** Per-visitor tally over the last 7 days (today included). */
export function visitorStatus(input: VisitorInput): VisitorStatus[] {
  const { today } = input;
  const start = addDays(today, -(VISITOR_WINDOW_DAYS - 1));
  const inWindow = (d: DateKey) => d >= start && d <= today;
  const days: Record<VisitorId, Set<DateKey>> = {
    frog: new Set(),
    owl: new Set(),
    hedgehog: new Set(),
    songbird: new Set(),
    bunny: new Set(),
    ladybug: new Set(),
    snail: new Set(),
  };
  let focusCount = 0;
  const category = new Map(input.habits.map((h) => [h.id, h.category]));
  const completions = Array.isArray(input.completions) ? input.completions : Object.values(input.completions);
  for (const c of completions) {
    if (!inWindow(c.dateKey)) continue;
    const cat = category.get(c.habitId);
    const v = cat ? HABIT_VISITOR[cat] : undefined;
    if (v) days[v].add(c.dateKey);
    if (c.lowEnergy) days.snail.add(c.dateKey);
  }
  for (const d of input.restDays) if (inWindow(d)) days.hedgehog.add(d);
  for (const d of input.moodDays) if (inWindow(d)) days.songbird.add(d);
  for (const s of input.focusSessions) {
    if (!inWindow(s.dateKey) || s.focusedMinutes < 1) continue;
    focusCount += 1;
    days.owl.add(s.dateKey);
  }
  return VISITORS.map((def) => {
    const set = days[def.id];
    const count = def.id === 'owl' ? focusCount : set.size;
    const latest = set.size ? [...set].sort().at(-1)! : null;
    return { id: def.id, count, latest, qualifies: count >= def.needs };
  });
}

/**
 * Who visits today: up to three qualifying visitors (freshest first), or the snail when nobody qualifies.
 * Deterministic for a given day and data.
 */
export function pickVisitors(input: VisitorInput, max = MAX_VISITORS): VisitorId[] {
  const status = visitorStatus(input).filter((s) => s.qualifies);
  if (!status.length) return ['snail'];
  // A gentle per-day rotation so equally strong visitors take turns (day number mod 7).
  const rot = ((diffDays(input.today, '2026-01-05') % VISITOR_IDS.length) + VISITOR_IDS.length) % VISITOR_IDS.length;
  const turn = (id: VisitorId) => (VISITOR_IDS.indexOf(id) - rot + VISITOR_IDS.length) % VISITOR_IDS.length;
  status.sort((a, b) => {
    if (a.latest !== b.latest) return (b.latest ?? '') < (a.latest ?? '') ? -1 : 1;
    if (a.count !== b.count) return b.count - a.count;
    return turn(a.id) - turn(b.id);
  });
  return status.slice(0, Math.max(1, max)).map((s) => s.id);
}
