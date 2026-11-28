/**
 * Pure game logic for the Little Sprouts mini-games. No React, no DOM —
 * deterministic given a random source, so every rule is unit-tested.
 */

export type Rand = () => number;

export function shuffle<T>(items: readonly T[], rand: Rand): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function pick<T>(items: readonly T[], rand: Rand): T {
  return items[Math.floor(rand() * items.length)]!;
}

// ---------------------------------------------------------------- Color match
export type ColorId = 'red' | 'yellow' | 'blue' | 'green' | 'purple';
export type PatternIcon = 'heart' | 'star' | 'drop' | 'leaf' | 'flower';

export interface ColorDef {
  id: ColorId;
  name: string;
  fill: string;
  light: string;
  stroke: string;
  /** Shape/pattern cue so color is never the only signal. */
  icon: PatternIcon;
}

export const COLORS: readonly ColorDef[] = [
  { id: 'red', name: 'red', fill: '#F2797B', light: '#FFC0BE', stroke: '#B2434A', icon: 'heart' },
  { id: 'yellow', name: 'yellow', fill: '#FFD23F', light: '#FFF0A8', stroke: '#C48A12', icon: 'star' },
  { id: 'blue', name: 'blue', fill: '#5BB4F0', light: '#BFE6FF', stroke: '#2A72B0', icon: 'drop' },
  { id: 'green', name: 'green', fill: '#7BC043', light: '#CDEBA8', stroke: '#3E7A25', icon: 'leaf' },
  { id: 'purple', name: 'purple', fill: '#A57FD8', light: '#DCCBF5', stroke: '#6B49A8', icon: 'flower' },
];

export function colorDef(id: ColorId): ColorDef {
  return COLORS.find((c) => c.id === id)!;
}

export interface ColorItem {
  id: string;
  color: ColorId;
}

export interface ColorRound {
  targets: ColorId[];
  items: ColorItem[];
}

/** `colorCount` baskets (2–3) and `itemCount` balloons, every balloon has a basket. */
export function makeColorRound(rand: Rand, colorCount = 3, itemCount = 4): ColorRound {
  const targets = shuffle(COLORS.map((c) => c.id), rand).slice(0, Math.max(2, Math.min(5, colorCount)));
  const items: ColorItem[] = [];
  for (let i = 0; i < itemCount; i += 1) {
    // Guarantee every basket gets at least one balloon, then fill randomly.
    const color = i < targets.length ? targets[i]! : pick(targets, rand);
    items.push({ id: `balloon-${i}`, color });
  }
  return { targets, items: shuffle(items, rand) };
}

export function isColorMatch(item: ColorItem, target: ColorId): boolean {
  return item.color === target;
}

// --------------------------------------------------------------- Shape sorter
export type ShapeKind = 'circle' | 'square' | 'triangle' | 'star';
export const SHAPES: readonly ShapeKind[] = ['circle', 'square', 'triangle', 'star'];
export const SHAPE_COLORS: Record<ShapeKind, ColorId> = {
  circle: 'red',
  square: 'blue',
  triangle: 'yellow',
  star: 'purple',
};

export interface ShapeRound {
  holes: ShapeKind[];
  pieces: ShapeKind[];
}

export function makeShapeRound(rand: Rand): ShapeRound {
  return { holes: shuffle(SHAPES, rand), pieces: shuffle(SHAPES, rand) };
}

export function canPlace(piece: ShapeKind, hole: ShapeKind): boolean {
  return piece === hole;
}

// ------------------------------------------------------------------- Counting
export type CountThing = 'flower' | 'ladybug' | 'star';
export const COUNT_THINGS: readonly CountThing[] = ['flower', 'ladybug', 'star'];
export const COUNTING_MAX_OPTIONS = [3, 5, 10] as const;

export interface CountingRound {
  count: number;
  thing: CountThing;
  options: number[];
}

export function makeCountingRound(rand: Rand, max: number, previous?: number): CountingRound {
  const hi = Math.max(1, Math.min(10, Math.floor(max)));
  let count = 1 + Math.floor(rand() * hi);
  if (previous !== undefined && count === previous && hi > 1) count = (count % hi) + 1;
  const options = new Set<number>([count]);
  const optionTarget = Math.min(3, hi);
  let guard = 0;
  while (options.size < optionTarget && guard < 60) {
    options.add(1 + Math.floor(rand() * hi));
    guard += 1;
  }
  return {
    count,
    thing: pick(COUNT_THINGS, rand),
    options: [...options].sort((a, b) => a - b),
  };
}

// --------------------------------------------------------------------- Memory
export type MemoryFace = 'flower' | 'mushroom' | 'ladybug' | 'leaf' | 'moon' | 'star' | 'butterfly' | 'sun';
export const MEMORY_FACES: readonly MemoryFace[] = ['flower', 'mushroom', 'ladybug', 'leaf', 'moon', 'star', 'butterfly', 'sun'];
export const MEMORY_PAIR_OPTIONS = [2, 3, 4] as const;

export interface MemoryCard {
  id: number;
  face: MemoryFace;
  matched: boolean;
}

export interface MemoryState {
  cards: MemoryCard[];
  open: number[]; // indexes currently face-up and unmatched (max 2)
  moves: number;
}

export function makeDeck(rand: Rand, pairs: number): MemoryState {
  const n = Math.max(2, Math.min(MEMORY_FACES.length, Math.floor(pairs)));
  const faces = shuffle(MEMORY_FACES, rand).slice(0, n);
  const cards = shuffle([...faces, ...faces], rand).map((face, id) => ({ id, face, matched: false }));
  return { cards, open: [], moves: 0 };
}

export type FlipOutcome = 'ignored' | 'opened' | 'match' | 'mismatch';

/**
 * Flip a card. When two unmatched cards are open the caller must call
 * `closeMismatch` (after a short, gentle pause) before more flips register.
 */
export function flipCard(state: MemoryState, index: number): { state: MemoryState; outcome: FlipOutcome } {
  const card = state.cards[index];
  if (!card || card.matched || state.open.includes(index) || state.open.length >= 2) {
    return { state, outcome: 'ignored' };
  }
  const open = [...state.open, index];
  if (open.length < 2) return { state: { ...state, open }, outcome: 'opened' };
  const [a, b] = open as [number, number];
  const moves = state.moves + 1;
  if (state.cards[a]!.face === state.cards[b]!.face) {
    const cards = state.cards.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
    return { state: { cards, open: [], moves }, outcome: 'match' };
  }
  return { state: { ...state, open, moves }, outcome: 'mismatch' };
}

export function closeMismatch(state: MemoryState): MemoryState {
  return { ...state, open: [] };
}

export function isDeckSolved(state: MemoryState): boolean {
  return state.cards.every((c) => c.matched);
}

// --------------------------------------------------------------------- Rhythm
export const MUSIC_FLOWERS = 5;

export function makePattern(rand: Rand, length: number, notes = MUSIC_FLOWERS): number[] {
  const out: number[] = [];
  for (let i = 0; i < length; i += 1) {
    let n = Math.floor(rand() * notes);
    if (i > 0 && n === out[i - 1]) n = (n + 1 + Math.floor(rand() * (notes - 1))) % notes;
    out.push(n);
  }
  return out;
}

export type EchoResult = 'continue' | 'match' | 'retry';

/** Compare the child's echo so far with the pattern. Never "fail" — just retry. */
export function checkEcho(pattern: readonly number[], input: readonly number[]): EchoResult {
  for (let i = 0; i < input.length; i += 1) {
    if (input[i] !== pattern[i]) return 'retry';
  }
  return input.length >= pattern.length ? 'match' : 'continue';
}

// ------------------------------------------------------------------- Feelings
export type Feeling = 'happy' | 'sad' | 'surprised' | 'sleepy' | 'silly' | 'grumpy';

export const FEELINGS: readonly { id: Feeling; word: string; line: string }[] = [
  { id: 'happy', word: 'Happy', line: 'Happy! A big happy smile.' },
  { id: 'sad', word: 'Sad', line: 'Sad. It’s okay to feel sad. A hug can help.' },
  { id: 'surprised', word: 'Surprised', line: 'Surprised! Oh wow!' },
  { id: 'sleepy', word: 'Sleepy', line: 'Sleepy. Time for a little rest.' },
  { id: 'silly', word: 'Silly', line: 'Silly! Hee hee!' },
  { id: 'grumpy', word: 'Grumpy', line: 'Grumpy. Let’s take a big breath together.' },
];

export interface FeelingRound {
  target: Feeling;
  options: Feeling[];
}

export function makeFeelingRound(rand: Rand, optionCount = 3, previous?: Feeling): FeelingRound {
  const pool = FEELINGS.map((f) => f.id).filter((f) => f !== previous);
  const target = pick(pool, rand);
  const others = shuffle(
    FEELINGS.map((f) => f.id).filter((f) => f !== target),
    rand,
  ).slice(0, Math.max(1, optionCount - 1));
  return { target, options: shuffle([target, ...others], rand) };
}

// -------------------------------------------------------------------- Animals
export type AnimalId = 'bird' | 'cat' | 'dog' | 'frog';
export const ANIMALS: readonly { id: AnimalId; name: string; says: string }[] = [
  { id: 'bird', name: 'Bird', says: 'Tweet tweet!' },
  { id: 'cat', name: 'Kitty', says: 'Meow!' },
  { id: 'dog', name: 'Puppy', says: 'Woof woof!' },
  { id: 'frog', name: 'Froggy', says: 'Ribbit!' },
];

/** Targets for the "who says this?" rounds, never the same animal twice in a row. */
export function makeAnimalRounds(rand: Rand, rounds: number): AnimalId[] {
  const out: AnimalId[] = [];
  for (let i = 0; i < rounds; i += 1) {
    const pool = ANIMALS.map((a) => a.id).filter((a) => a !== out[i - 1]);
    out.push(pick(pool, rand));
  }
  return out;
}

// ---------------------------------------------------------------- Water/grow
export const GROWTH_STAGES = 3;

/** Each completed pour grows the plant one step; extra pours are harmless. */
export function growAfterPour(stage: number): number {
  return Math.min(GROWTH_STAGES, stage + 1);
}
