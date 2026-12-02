/**
 * Bond — a quiet friendship meter that only ever grows.
 *
 * Every care moment (water, sunshine, a snack, play, tuck in, pat) is counted. Bond points are paced by the same
 * cooldowns as joy (care.ts), so a flurry of taps is always welcome but grows the bond once. Nothing decays,
 * nothing is lost, no number ever goes down, and nothing here is ever about a day you weren't around.
 * Milestones unlock small surprises: a special reaction to your favorite kind of care, new tricks
 * (one-shot clips in src/game/pet/PetRig.ts ACTIONS) and new things to say.
 *
 * Pure rules (tests/unit/bond-memories.test.ts). State: stores/bondStore.ts. Wiring: services/bond.ts.
 */
import type { StorySticker } from '@/design-system/stickers/story';
import type { PetAction } from '@/game/core/events';
import { CARE, CARE_ACTIONS, careAvailable, type CareAction } from './care';

export { CARE_ACTIONS };

/** One-shot clips bond unlocks (PetRig ACTIONS). `adore` is the favorite-care reaction; the rest are idle tricks. */
export const BOND_TRICKS = ['adore', 'twirl', 'peekaboo', 'sniff', 'bow'] as const;
export type BondTrick = (typeof BOND_TRICKS)[number];

/** Tricks the companion shows off now and then on Home, once unlocked. */
export const IDLE_TRICKS: readonly BondTrick[] = ['twirl', 'peekaboo', 'sniff', 'bow'];

/** Each trick's name, lines and drawn art (`sticker`, src/design-system/stickers/story.tsx; `emoji` is a fallback). */
export const TRICKS: Record<BondTrick, { name: string; emoji: string; sticker: StorySticker; lines: readonly string[] }> = {
  adore: { name: 'Heart hug', emoji: '💞', sticker: 'hearts', lines: ['Hehe. Happy hearts!', 'That one made my heart do a little hop.'] },
  twirl: { name: 'Twirl', emoji: '💫', sticker: 'twirl', lines: ['Watch this! Wheee!', 'A twirl, just for you.'] },
  peekaboo: { name: 'Peekaboo', emoji: '👀', sticker: 'peek', lines: ['Peekaboo! I see you!', 'Where did I go? Here I am!'] },
  sniff: { name: 'Flower sniff', emoji: '🌸', sticker: 'flower-pink', lines: ['Mmm. This flower smells like sunshine.', 'Stopping to smell the flowers. Join me?'] },
  bow: { name: 'Thank-you bow', emoji: '🎀', sticker: 'ribbon-bow', lines: ['A little bow, just for you.', 'Thank you kindly!'] },
};

/** Tricks travel through the companion's action queue (`useStage.trigger`, drained into `PetRig.play`). */
export function trickAction(trick: BondTrick): PetAction {
  return trick;
}

export type BondUnlock = { kind: 'favorite' } | { kind: 'trick'; trick: BondTrick };

export interface BondMilestone {
  /** Bond points that reach it. */
  at: number;
  /** The bond's name from here on ("Cozy buddies"). */
  name: string;
  unlock: BondUnlock;
  /** The moment's toast: `{pet}` and `{favorite}` are filled in. No numbers, no pressure. */
  title: string;
  body: string;
  /** The first thing the companion says about it. */
  line: string;
  /** New everyday thoughts from here on. */
  lines: readonly string[];
}

/** Before the first milestone. */
export const FIRST_BOND_NAME = 'New friends';

export const BOND_MILESTONES: readonly BondMilestone[] = [
  {
    at: 10,
    name: 'Good friends',
    unlock: { kind: 'favorite' },
    title: 'Good friends!',
    body: '{pet} has a favorite kind of care now: {favorite}. Watch for little hearts.',
    line: 'You always know just what I like.',
    lines: ['I feel so cozy when you’re around.', 'You’re my favorite gardener.', 'I like our little routines together.'],
  },
  {
    at: 25,
    name: 'Cozy buddies',
    unlock: { kind: 'trick', trick: 'twirl' },
    title: 'Cozy buddies!',
    body: '{pet} learned a new trick: a twirl.',
    line: 'I’ve been practicing! Ta-da, a twirl!',
    lines: ['I saved you the softest patch of grass.', 'Our island feels extra warm today.', 'Want to see my twirl? Wheee!'],
  },
  {
    at: 50,
    name: 'Garden pals',
    unlock: { kind: 'trick', trick: 'peekaboo' },
    title: 'Garden pals!',
    body: '{pet} learned peekaboo.',
    line: 'Peekaboo! Hehe, found you.',
    lines: ['I told the bees all about you. Nice things only.', 'Every bit of care makes my leaves glow.', 'Hide and seek later? I’m very good at the seek part.'],
  },
  {
    at: 100,
    name: 'Kindred spirits',
    unlock: { kind: 'trick', trick: 'sniff' },
    title: 'Kindred spirits!',
    body: '{pet} learned to stop and smell the flowers.',
    line: 'Mmm. Flowers smell even nicer with you here.',
    lines: ['I think the flowers know your name now.', 'Being friends with you feels like sunshine.', 'Slow moments are my favorite moments.'],
  },
  {
    at: 200,
    name: 'Forever friends',
    unlock: { kind: 'trick', trick: 'bow' },
    title: 'Forever friends!',
    body: '{pet} learned a thank-you bow.',
    line: 'Thank you for every little bit of care.',
    lines: ['Forever friends. That’s us.', 'Thank you for growing with me.', 'I’ll always save you a sunny spot.'],
  },
];

/** What the companion says when you pick its favorite kind of care (after the first milestone). */
export const FAVORITE_LINES: Record<CareAction, readonly string[]> = {
  water: ['Water from you is my very favorite.', 'Ahh, my favorite! You always know.'],
  sunlight: ['Sunshine from you is the best sunshine.', 'My favorite warm-up. Thank you!'],
  play: ['Playing with you is my favorite thing ever!', 'Best game. My favorite game!'],
  tuck: ['Tuck-ins are my favorite. So snug…', 'My favorite way to say good night.'],
  pat: ['Your pats are my favorite. Hehe!', 'My favorite! More pats, please.'],
  feed: ['Snack time with you is my favorite.', 'My favorite! A snack from you.'],
};

/** Said when a happy memory is waiting after a heavy check-in. */
export const HAPPY_MEMORY_LINE = 'I found a happy memory in our jar.';

/**
 * How long each care animation plays (PetRig ACTIONS: water 2.6s, sunlight 2.8s, play 2.4s, the tap 0.75s),
 * so a follow-up reaction waits for it instead of cutting it short. Tuck is special: see services/bond.ts.
 * Feed covers the whole little meal (the toss and the 3.2 s eat clip) and then the line Mallow says about the
 * snack (features/care/feed.ts), so a heart hug never talks over it.
 */
export const CARE_CLIP_MS: Record<CareAction, number> = { water: 2700, sunlight: 2900, play: 2500, tuck: 0, pat: 850, feed: 5800 };

// ------------------------------------------------------------------ the bond itself

export interface BondSnapshot {
  /** Only ever grows. */
  points: number;
  /** Every care moment, paced or not (drives the favorite). */
  counts: Record<CareAction, number>;
  /** When each kind of care last grew the bond (pacing). */
  lastAt: Partial<Record<CareAction, number>>;
  /** Thresholds reached, ascending. Never removed. */
  milestones: number[];
  /** Tricks unlocked, in the order they arrived. Never removed. */
  tricks: BondTrick[];
  /** Most-used kind of care (null before the first one). */
  favorite: CareAction | null;
}

export function emptyCounts(): Record<CareAction, number> {
  return { water: 0, sunlight: 0, play: 0, tuck: 0, pat: 0, feed: 0 };
}

export function emptyBond(): BondSnapshot {
  return { points: 0, counts: emptyCounts(), lastAt: {}, milestones: [], tricks: [], favorite: null };
}

/** Most-used kind of care. A tie keeps the current favorite; otherwise the first in CARE_ACTIONS order. */
export function favoriteAction(counts: Partial<Record<CareAction, number>>, current: CareAction | null = null): CareAction | null {
  let best = 0;
  for (const a of CARE_ACTIONS) best = Math.max(best, counts[a] ?? 0);
  if (best <= 0) return null;
  if (current && (counts[current] ?? 0) === best) return current;
  return CARE_ACTIONS.find((a) => (counts[a] ?? 0) === best) ?? null;
}

/** Does this care moment grow the bond? Once per care cooldown (care.ts), and only when it was a real care. */
export function earnsBond(lastAt: number | undefined, action: CareAction, rewarded: boolean, now: number): boolean {
  return rewarded && careAvailable(lastAt, action, now);
}

function unlocksOf(m: BondMilestone): BondTrick {
  return m.unlock.kind === 'trick' ? m.unlock.trick : 'adore';
}

export interface BondStep {
  next: BondSnapshot;
  /** Points this moment added (0 or 1). */
  gained: number;
  /** Milestones reached by this moment (usually none). */
  reached: BondMilestone[];
}

/** One care moment. Every field of the result is >= the same field before it. */
export function recordCare(prev: BondSnapshot, action: CareAction, rewarded: boolean, now: number): BondStep {
  const counts = { ...emptyCounts(), ...prev.counts, [action]: (prev.counts[action] ?? 0) + 1 };
  const gained = earnsBond(prev.lastAt[action], action, rewarded, now) ? 1 : 0;
  const points = prev.points + gained;
  const lastAt = gained ? { ...prev.lastAt, [action]: now } : prev.lastAt;
  // Anything at or below the points that isn't marked yet is reached now (also heals a milestone added later).
  const reached = BOND_MILESTONES.filter((m) => points >= m.at && !prev.milestones.includes(m.at));
  const milestones = reached.length ? [...prev.milestones, ...reached.map((m) => m.at)].sort((a, b) => a - b) : prev.milestones;
  let tricks = prev.tricks;
  for (const m of reached) {
    const t = unlocksOf(m);
    if (!tricks.includes(t)) tricks = [...tricks, t];
  }
  return {
    next: { points, counts, lastAt, milestones, tricks, favorite: favoriteAction(counts, prev.favorite) },
    gained,
    reached,
  };
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/**
 * Combine two copies of the bond (the one in memory and one read back from storage, e.g. written by another
 * tab) without ever losing anything: the larger number and the union of what was reached always win.
 */
export function mergeBond(a: BondSnapshot, raw: unknown): BondSnapshot {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof BondSnapshot, unknown>>;
  const bCounts = (b.counts && typeof b.counts === 'object' ? b.counts : {}) as Record<string, unknown>;
  const bLast = (b.lastAt && typeof b.lastAt === 'object' ? b.lastAt : {}) as Record<string, unknown>;
  const counts = emptyCounts();
  const lastAt: Partial<Record<CareAction, number>> = {};
  for (const act of CARE_ACTIONS) {
    counts[act] = Math.max(num(a.counts?.[act]), num(bCounts[act]));
    const t = Math.max(num(a.lastAt?.[act]), num(bLast[act]));
    if (t > 0) lastAt[act] = t;
  }
  const valid = new Set(BOND_MILESTONES.map((m) => m.at));
  const bMilestones = Array.isArray(b.milestones) ? b.milestones.filter((m): m is number => valid.has(m as number)) : [];
  const milestones = [...new Set([...a.milestones, ...bMilestones])].sort((x, y) => x - y);
  const bTricks = Array.isArray(b.tricks) ? b.tricks.filter((t): t is BondTrick => (BOND_TRICKS as readonly unknown[]).includes(t)) : [];
  const tricks = [...a.tricks];
  for (const t of bTricks) if (!tricks.includes(t)) tricks.push(t);
  const current = (CARE_ACTIONS as readonly unknown[]).includes(b.favorite) ? (b.favorite as CareAction) : a.favorite;
  return {
    points: Math.max(num(a.points), num(b.points)),
    counts,
    lastAt,
    milestones,
    tricks,
    favorite: favoriteAction(counts, current),
  };
}

// ------------------------------------------------------------------ reading it back

export interface BondLevel {
  name: string;
  /** The milestone that named it (null before the first). */
  milestone: BondMilestone | null;
  /** The next surprise (null after the last). */
  next: BondMilestone | null;
  /** 0..1 of the way to the next surprise (1 after the last). */
  ratio: number;
  /**
   * 0..1 along the whole path, one equal segment per milestone. Unlike `ratio` it never restarts at a
   * milestone, so a bar drawn from it only ever fills. Milestone i sits at (i + 1) / BOND_MILESTONES.length.
   */
  overall: number;
}

/** The bond's name and how far along it is. Grows with points; never goes back. */
export function bondLevel(points: number): BondLevel {
  let milestone: BondMilestone | null = null;
  for (const m of BOND_MILESTONES) if (points >= m.at) milestone = m;
  const next = BOND_MILESTONES.find((m) => m.at > points) ?? null;
  const from = milestone?.at ?? 0;
  const ratio = next ? Math.min(1, Math.max(0, (points - from) / (next.at - from))) : 1;
  const reached = milestone ? BOND_MILESTONES.indexOf(milestone) + 1 : 0;
  const overall = next ? (reached + ratio) / BOND_MILESTONES.length : 1;
  return { name: milestone?.name ?? FIRST_BOND_NAME, milestone, next, ratio, overall };
}

/** The favorite-care reaction is ready, and this was a moment that grew the bond with the favorite. */
export function favoriteReactionDue(s: Pick<BondSnapshot, 'milestones' | 'favorite'>, action: CareAction, gained: number): boolean {
  return gained > 0 && s.milestones.includes(BOND_MILESTONES[0]!.at) && s.favorite === action;
}

/** Everyday thoughts unlocked so far (a pool for the companion's idle moments). */
export function bondLines(milestones: readonly number[]): string[] {
  return BOND_MILESTONES.filter((m) => milestones.includes(m.at)).flatMap((m) => m.lines);
}

/** The name people see for a kind of care ("Sunshine", "Tuck in", "Snacks"). */
export function careLabel(action: CareAction): string {
  return CARE[action].noun ?? CARE[action].label;
}

/** Fill `{pet}` / `{favorite}` in milestone copy. */
export function fillBondCopy(template: string, pet: string, favorite: CareAction | null): string {
  return template.replaceAll('{pet}', pet).replaceAll('{favorite}', favorite ? careLabel(favorite).toLowerCase() : 'care');
}

/** Every bond line, for copy checks. */
export const ALL_BOND_LINES: readonly string[] = [
  ...BOND_MILESTONES.flatMap((m) => [m.title, m.body, m.line, ...m.lines]),
  ...Object.values(FAVORITE_LINES).flat(),
  ...Object.values(TRICKS).flatMap((t) => t.lines),
  HAPPY_MEMORY_LINE,
];
