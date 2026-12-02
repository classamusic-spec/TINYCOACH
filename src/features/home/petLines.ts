/**
 * The companion's little thoughts. Rules: warm, curious, never guilt,
 * never "I missed you" pressure, never mentions failure or loss, never
 * counts days in a row.
 *
 * It notices: the time of day, its own form, the place it lives, how long
 * you've been friends, today's steps and the kind of step you just took.
 * One shared ring (memory + sessionStorage) keeps the last 20 lines from
 * coming back, whichever pool they came from.
 */
import type { DayPart } from '@/utils/time';
import type { HabitCategory } from '@/stores/habitStore';
import type { CareAction } from '@/game/rules/care';
import { stageDef, type StageId } from '@/game/rules/evolution';

// ------------------------------------------------------------------ lines

export const IDLE: readonly string[] = [
  'I wonder what clouds taste like.',
  'The grass is extra soft today.',
  'Did you see that butterfly?',
  'I’m practicing my happiest wiggle.',
  'Tiny steps still count as steps!',
  'I like it here with you.',
  'Somewhere, a snail is also taking it slow.',
  'Hmm… a good day for a sip of water?',
  'I counted the flowers. Then again, just for fun.',
  'Do you think pebbles have favorite songs?',
  'A breeze just said hello. I said it back.',
  'I’m growing. Very slowly. Very proudly.',
  'One tiny step at a time is a lovely pace.',
];

export const BY_PART: Record<DayPart, readonly string[]> = {
  dawn: [
    'The dew is all sparkly!',
    'Early birds are singing. So am I. Quietly.',
    'The sun is still stretching. Me too.',
    'Shh… the island is just waking up.',
    'First light makes everything look brand new.',
    'Good dawn! It’s like good morning, only earlier.',
  ],
  morning: [
    'Good morning! Ready for one small step?',
    'Morning sun feels like a hug.',
    'I had a big glass of sunshine for breakfast.',
    'A fresh morning, all ours.',
    'The bees are humming their morning song.',
    'Mornings smell like new leaves.',
  ],
  afternoon: [
    'Afternoon breeze! Wheee.',
    'A stretch break sounds nice right now.',
    'The clouds are moving extra slowly this afternoon.',
    'Perfect light for a tiny nap. Or a tiny step.',
    'Is it snack o’clock? It feels like snack o’clock.',
    'Warm stones, warm leaves, warm heart.',
  ],
  evening: [
    'The sky is turning peachy.',
    'Cozy hours are coming.',
    'The lanterns are starting to glow.',
    'Evenings feel like a soft blanket.',
    'The air smells like warm tea and flowers.',
    'Let’s slow down together.',
  ],
  night: [
    'The stars came out to say hi.',
    'Fireflies are my night-lights.',
    'The moon is keeping an eye on the island.',
    'Night breezes are the gentlest kind.',
    'I’m counting stars. You can count sheep.',
    'Soft night, sleepy leaves.',
  ],
};

/** Each form has its own voice: Sprout curious, Budling earnest, Blossom cheerful, Starbloom dreamy, Prism serene. */
export const BY_FORM: Partial<Record<StageId, readonly string[]>> = {
  sprout: [
    'What’s that? And that? Ooh, and that?',
    'My leaves are brand new. Still learning to wiggle!',
    'Is everything this big, or am I just small?',
    'There’s a dewdrop on my leaf! I named it Drop.',
    'Hee hee. The wind tickles.',
    'Do sprouts dream? I think I dreamed of rain.',
  ],
  budling: [
    'Look! My flower got a tiny bit bigger.',
    'I’ll be the best Budling ever. Watch me bounce!',
    'My flower and I are a team.',
    'I practiced my leafy wave. Ready? Wave!',
    'I’m trying my very best, and that’s a lot of best.',
    'Did you see? My flower bobbed hello!',
  ],
  blossom: [
    'Behold! My crown of flowers. Dazzling, no?',
    'I’m positively glowing today. Literally. Look!',
    'Petals everywhere! Don’t worry, I always have more.',
    'Every day deserves a little sparkle. And drama.',
    'The sun and I are basically best friends now.',
    'If I twirl, petals fly. So I twirl a lot.',
  ],
  starbloom: [
    'I have little stars inside me now. They hum at night.',
    'Sometimes the sky feels like a big, quiet song.',
    'Small things shine too, if you let them.',
    'Stardust drifts wherever it likes. I like that.',
    'Starlight travels so far just to say hello.',
    'Even the moon takes it one phase at a time.',
  ],
  prism: [
    'I’ll keep watch over the island. Rest easy.',
    'Light passes through me and comes out as rainbows.',
    'My halo is a little night-light, just for you.',
    'Every color is welcome here.',
    'Gentle is a kind of strength.',
    'I remember being a tiny sprout. Look at us now.',
  ],
};

/** Keyed by environment id (Garden → Places and the evolution realms). */
export const BY_WORLD: Record<string, readonly string[]> = {
  'env-meadow': [
    'The lily pads are having a very slow party.',
    'A curl of smoke just puffed out of the chimney.',
    'The mailbox looks like it’s expecting a postcard.',
    'I hopped across all the stepping stones. Twice!',
    'The butterflies are doing loop-the-loops!',
  ],
  'env-moonlight': [
    'The mushrooms here glow like tiny lamps.',
    'It’s always moon-o’clock in this garden.',
    'The fireflies are writing secret messages in the air.',
    'Moonlight makes my leaves look silver.',
    'Shh… the mushrooms are telling bedtime stories.',
  ],
  'env-greenhouse': [
    'Pitter-patter on the glass. Best song ever.',
    'Rainy days are for cozy thoughts.',
    'I jumped in a puddle. The puddle jumped back.',
    'Every raindrop says “grow, grow, grow.”',
    'Soft rain, soft light. A very cozy kind of day.',
  ],
  'env-woodland': [
    'The pines are whispering. Only nice things, I checked.',
    'Glowing spores drift by like tiny lanterns.',
    'Everything smells like pine needles and adventure.',
    'The woodland light is the color of a calm breath.',
    'I made a mushroom friend. It glows when happy.',
  ],
  'env-blossom': [
    'These blooms are as big as umbrellas!',
    'Petals keep drifting down like slow confetti.',
    'Everything here glows like honey.',
    'That flower looks like a cookie. Don’t tell it.',
    'The golden fronds sway like they’re dancing.',
  ],
  'env-starbloom': [
    'The aurora is painting the sky again.',
    'The crystals hum when the stars come out.',
    'It’s twilight all day here. My favorite.',
    'A gold star floated by. I gave it a little wave.',
    'The crystals glow like a lullaby you can see.',
  ],
  'env-prism': [
    'A rainbow lives here. A whole one!',
    'The gem fruit sparkles, but it’s just for looking.',
    'The pale diamond floats like a calm thought.',
    'Rainbow sparkles keep landing on my nose.',
    'The glitter trees shimmer whenever the breeze passes.',
  ],
};

/** Days since hatching (day 1 = hatch day). Never "in a row": this number only ever grows. */
export const MEMORY_MILESTONES: Readonly<Record<number, string>> = {
  1: 'Our very first day together!',
  2: 'Day 2 together. I like you already.',
  7: 'One whole week together!',
  30: 'A whole month together. Look how we’ve grown!',
  50: 'Day 50 together. Fifty days of us!',
  100: 'Day 100 together! A hundred little days.',
  365: 'One whole year together. Thanks for growing with me.',
};

export const MEMORY: readonly string[] = [
  'Day {n} together!',
  'Day {n} of our story.',
  '{n} days since I hatched, right here with you.',
  'We’ve been friends for {n} days now.',
  'Day {n} on our little island.',
];

/** Only ever spoken when today already has steps in it. */
export const TODAY_ONE: readonly string[] = [
  'One tiny step today. I felt it in my roots.',
  'Today has a tiny step in it. My favorite kind of day.',
];

export const TODAY_MANY: readonly string[] = [
  '{n} tiny steps today. I noticed every one.',
  '{n} little steps so far. My leaves feel taller.',
  'Today already has {n} sparkles in it.',
];

export const AFTER_STEP: readonly string[] = [
  'That was a good one!',
  'Look at us go!',
  'I felt that one in my leaves!',
  'Small step, big sparkle.',
  'Yay! The garden says thanks.',
  'Ooh, I grew a tiny bit just now.',
  'High five! Well, high leaf.',
  'Tiny step, giant smile.',
  'You did a thing! A lovely thing.',
  'Did you hear that? That was me cheering.',
];

export const AFTER_STEP_BY_CATEGORY: Record<HabitCategory, readonly string[]> = {
  hydration: [
    'Glug glug! My roots say thank you too.',
    'Water for you, water for me. Perfect.',
    'Hydration station: activated!',
    'Sip sip hooray!',
    'Now we’re both well-watered. Welcome to the club.',
  ],
  organization: [
    'Ooh, so tidy. Everything has a little home now.',
    'One thing sorted. My thoughts feel sparkly.',
    'Neat and tiny. Just how I like it.',
    'Look at that order! The ants would be proud.',
    'A little less clutter, a little more calm.',
  ],
  movement: [
    'Wiggle power! I did a little bounce with you.',
    'Your body says thanks. So do my leaves.',
    'Stretchy stretch! I reached for the sun too.',
    'Moving feels good. I just did a happy hop.',
    'Look at you go! Zoom zoom.',
  ],
  mindfulness: [
    'Ahh. I breathed with you.',
    'So calm. Even the breeze slowed down.',
    'A quiet moment, well spent.',
    'In… and out. I feel so peaceful now.',
    'Your calm makes the whole island softer.',
  ],
  household: [
    'Sparkly clean! The island approves.',
    'Cozy home, cozy heart.',
    'One tidy corner at a time. Lovely.',
    'You made your space a little kinder.',
    'Swish swish! That looks so nice.',
  ],
  learning: [
    'Ooh, did you learn something? Tell me everything!',
    'Your brain just grew a tiny new leaf.',
    'Page by page. I love a good story.',
    'Curious minds bloom the best.',
    'Knowledge snack: delicious.',
  ],
  'personal-care': [
    'Fresh and fancy! Look at you.',
    'Taking care of you is the best kind of step.',
    'Squeaky clean and super lovely.',
    'You’re worth every gentle minute.',
    'Cared for and glowing, like a well-watered sprout.',
  ],
  other: [
    'Whatever that was, it was wonderful!',
    'One more tiny step. We’re growing!',
    'I’m not sure what that was, but I’m proud of you.',
    'That one made my leaves wiggle.',
    'Step by step, we grow.',
  ],
  // tasks batch (2026-12-01): the task library's new shelves
  sensory: [
    'Quieter now. My leaves feel soft and still.',
    'A calm moment for your senses. I like that.',
    'Less noise, more ease. Lovely.',
    'You gave yourself some calm. That counts.',
  ],
  nourish: [
    'Fuel for you! My roots say yum.',
    'You looked after your body. I’m so glad.',
    'Food and care: a big kind of tiny step.',
    'Snack, sip or meds: it all counts.',
  ],
  connection: [
    'Someone got a little hello from you. Sweet.',
    'Reaching out takes courage. I did a happy wiggle.',
    'Friends are like sunshine. Nice one.',
    'A tiny hello can mean a lot.',
  ],
  creative: [
    'Ooh, you made something! Can I see?',
    'A little making makes the island brighter.',
    'Doodles, songs, ideas: I love them all.',
    'Making things is my favorite kind of magic.',
  ],
  rest: [
    'Rest is a real step. I’m resting with you.',
    'Ahh. Slow is good too.',
    'You gave your body a break. Well done.',
    'Cozy and still. Just right.',
  ],
};

export const ALL_DONE: readonly string[] = [
  'Rest counts too. See you tomorrow, sunshine.',
  'What a lovely day we grew together.',
  'Everything’s done! Time for something cozy.',
  'All your tiny steps are in. The island is glowing.',
];

export const CARE_LINES: Record<CareAction, readonly string[]> = {
  water: ['Ahh, refreshing!', 'Splish splash!', 'Glug glug glug. Perfect.', 'Every drop goes right to my roots.', 'I feel so sparkly and fresh!'],
  sunlight: ['So warm and toasty…', 'Sun-soaked and happy.', 'Mmm, a sunshine snack.', 'I’m soaking it all up!', 'Warm leaves, happy heart.'],
  play: ['Again! Again!', 'Best. Game. Ever.', 'Wheee! You’re so fun.', 'Tag! You’re it!', 'I did a spin! Did you see?'],
  tuck: ['Sweet dreams…', 'Night night…', 'So snug. Thank you.', 'Dreaming of dewdrops already…', 'See you in the morning light.'],
  pat: ['Hehe, that tickles!', 'Pat pat pat!', 'Aww, more please.', 'Best pats on the island.', 'My leaves are doing a happy wiggle.'],
  // (a snack's own line comes from features/home/lines/care.ts; these are for any snack)
  feed: ['Yum! Thank you.', 'Munch munch. Delicious.', 'That was a tasty snack.', 'My tummy feels happy.', 'Thank you for the snack!'],
};

/** Every line and template above, for counting and copy checks. */
export const ALL_LINES: readonly string[] = [
  ...IDLE,
  ...Object.values(BY_PART).flat(),
  ...Object.values(BY_FORM).flatMap((l) => l ?? []),
  ...Object.values(BY_WORLD).flat(),
  ...Object.values(MEMORY_MILESTONES),
  ...MEMORY,
  ...TODAY_ONE,
  ...TODAY_MANY,
  ...AFTER_STEP,
  ...Object.values(AFTER_STEP_BY_CATEGORY).flat(),
  ...ALL_DONE,
  ...Object.values(CARE_LINES).flat(),
];

// ------------------------------------------------------------------ recent-line ring

export const RECENT_LINES_KEY = 'tc.lines.recent';
export const RECENT_LINES_MAX = 20;

let ring: string[] | null = null;

function recentRing(): string[] {
  if (ring) return ring;
  ring = [];
  try {
    const raw = globalThis.sessionStorage?.getItem(RECENT_LINES_KEY);
    const saved: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(saved)) ring = saved.filter((l): l is string => typeof l === 'string').slice(-RECENT_LINES_MAX);
  } catch {
    // storage blocked or garbled: remember in memory only
  }
  return ring;
}

function remember(line: string): void {
  ring = [...recentRing().filter((l) => l !== line), line].slice(-RECENT_LINES_MAX);
  try {
    globalThis.sessionStorage?.setItem(RECENT_LINES_KEY, JSON.stringify(ring));
  } catch {
    // memory only
  }
}

/** The last lines said this session, oldest first. */
export function recentLines(): readonly string[] {
  return [...recentRing()];
}

export function resetRecentLines(): void {
  ring = [];
  try {
    globalThis.sessionStorage?.removeItem(RECENT_LINES_KEY);
  } catch {
    // memory only
  }
}

/**
 * Pick a line that wasn't among the last 20 said. If the whole pool was said recently, the one said
 * longest ago comes back first.
 */
export function pickLine(pool: readonly string[], rand: () => number = Math.random): string {
  const unique = [...new Set(pool)];
  if (unique.length === 0) return '';
  const recent = recentRing();
  const fresh = unique.filter((l) => !recent.includes(l));
  const line =
    fresh.length > 0
      ? fresh[Math.min(fresh.length - 1, Math.floor(rand() * fresh.length))]!
      : unique.reduce((oldest, l) => (recent.indexOf(l) < recent.indexOf(oldest) ? l : oldest));
  remember(line);
  return line;
}

interface Pool {
  lines: readonly string[];
  weight: number;
}

/** Weighted choice between pools that still have something fresh to say, then a fresh line from it. */
function pickFromPools(pools: Pool[], rand: () => number): string {
  const recent = recentRing();
  const live = pools.filter((p) => p.weight > 0 && p.lines.some((l) => !recent.includes(l)));
  if (live.length === 0) return pickLine(pools.flatMap((p) => p.lines), rand);
  let roll = rand() * live.reduce((sum, p) => sum + p.weight, 0);
  const chosen = live.find((p) => (roll -= p.weight) < 0) ?? live[live.length - 1]!;
  return pickLine(chosen.lines, rand);
}

const fill = (template: string, n: number) => template.replaceAll('{n}', String(n));

// ------------------------------------------------------------------ context-aware pickers

export interface LineContext {
  part: DayPart;
  /** Stage index (STAGES in evolution.ts). */
  stage?: number;
  /** Environment id, e.g. 'env-meadow'. */
  world?: string;
  /** Days since hatching, hatch day = 1. */
  daysTogether?: number | null;
  /** Steps completed today. */
  stepsToday?: number;
  /** First thought of a visit: a fresh milestone ("One whole week together!") goes first. */
  greeting?: boolean;
}

export function formLines(stage = 1): readonly string[] {
  const id = stageDef(stage).id;
  return BY_FORM[id] ?? BY_FORM.sprout ?? [];
}

export function worldLines(world = 'env-meadow'): readonly string[] {
  return BY_WORLD[world] ?? [];
}

export function memoryLines(days: number | null | undefined): string[] {
  if (typeof days !== 'number' || !Number.isFinite(days) || days < 1) return [];
  const d = Math.floor(days);
  const milestone = MEMORY_MILESTONES[d];
  return milestone ? [milestone] : MEMORY.map((t) => fill(t, d));
}

export function todayLines(steps: number | undefined): string[] {
  if (typeof steps !== 'number' || !Number.isFinite(steps) || steps < 1) return [];
  const n = Math.floor(steps);
  return n === 1 ? [...TODAY_ONE] : TODAY_MANY.map((t) => fill(t, n));
}

function partLines(part: DayPart, world: string | undefined): readonly string[] {
  // The moonlight garden is always night; the starlight grove is dusk all day, so sunny lines wait.
  if (world === 'env-moonlight') return BY_PART.night;
  if (world === 'env-starbloom' && part !== 'evening' && part !== 'night') return [];
  return BY_PART[part] ?? [];
}

/** An ambient thought that fits the moment: time of day, form, place, friendship, today. */
export function idleLine(ctx: LineContext, rand: () => number = Math.random): string {
  const memory = memoryLines(ctx.daysTogether);
  const milestone = typeof ctx.daysTogether === 'number' ? MEMORY_MILESTONES[Math.floor(ctx.daysTogether)] : undefined;
  if (ctx.greeting && milestone && !recentRing().includes(milestone)) return pickLine([milestone], rand);
  return pickFromPools(
    [
      { lines: partLines(ctx.part, ctx.world), weight: 3 },
      { lines: IDLE, weight: 2 },
      { lines: formLines(ctx.stage), weight: 3 },
      { lines: worldLines(ctx.world), weight: 3 },
      { lines: memory, weight: milestone ? 3 : 1 },
      { lines: todayLines(ctx.stepsToday), weight: 1 },
    ],
    rand,
  );
}

/** After a completed step: mostly about that kind of step, sometimes a general cheer. */
export function afterStepLine(category?: string, rand: () => number = Math.random): string {
  const own = (category && AFTER_STEP_BY_CATEGORY[category as HabitCategory]) || [];
  return pickFromPools(
    [
      { lines: own, weight: 3 },
      { lines: AFTER_STEP, weight: 2 },
    ],
    rand,
  );
}

export function careLine(action: string, rand: () => number = Math.random): string {
  return pickLine(CARE_LINES[action as CareAction] ?? ['Yay!'], rand);
}

/** Simple deterministic pick (kept for callers that want a fixed choice). */
export function pick<T>(arr: readonly T[], seed = Math.floor(Math.random() * 1000)): T {
  return arr[seed % arr.length]!;
}
