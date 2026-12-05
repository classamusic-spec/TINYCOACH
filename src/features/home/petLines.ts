/**
 * Mallow's little thoughts, in Mallow's own voice (docs/design/VOICE.md): curious, literal, a little odd, glad but
 * never needy. One observation, feeling or fact per line, about its small world (the snail, its pebbles, the
 * clouds, the pond, the plants). Never guilt, never "I missed you", never a streak, a score or an instruction.
 * Spoken lines are 56 characters at most (the speech chip's two lines at 390×664 hold 62); most are 45 or fewer.
 * tests/unit/voice-lint.test.ts checks every line.
 *
 * It notices: the time of day, its own form, the place it lives, how long you've been friends, today's steps and
 * the kind of step you just took. One shared ring (memory + sessionStorage) keeps the last 20 lines from coming
 * back, whichever pool they came from.
 */
import type { DayPart } from '@/utils/time';
import type { HabitCategory } from '@/stores/habitStore';
import type { CareAction } from '@/game/rules/care';
import { stageDef, type StageId } from '@/game/rules/evolution';
// (b11) the Supporter pack's island themes
import { THEME_WORLD_LINES } from './lines/themes';

// ------------------------------------------------------------------ lines

export const IDLE: readonly string[] = [
  'The snail is on the path. It goes very slowly.',
  'That cloud is a spoon.',
  'I lined up the pebbles. The flat one is first.',
  'There is a cloud in the pond. It is upside down.',
  'I counted my leaves. Same as yesterday. Good.',
  'The breeze moved one leaf. Just the one.',
  'I am watching a bee. It seems to have a plan.',
  'Do pebbles get cold? This one is cold.',
  'The snail left a shiny line on the step.',
  'A cloud shaped like a sock just went by.',
  'I like it here. The grass is soft.',
  'The striped pebble is still my favorite. I checked.',
  'I counted the bees. Four. Then one more came.',
  'I am growing. Very slowly. Like the snail.',
];

export const BY_PART: Record<DayPart, readonly string[]> = {
  dawn: [
    'The dew is still on every blade of grass.',
    'The sky is pink at the bottom.',
    'It is early. The birds are louder than me.',
    'The pond is very still. Nothing has touched it yet.',
    'First light. I can see my shadow again.',
    'I am awake before the bees.',
  ],
  morning: [
    'Good morning. The bees are out.',
    'The sun is on my leaves. I am facing it.',
    'Morning. I counted the clouds. Five.',
    'The flowers opened. I watched one do it.',
    'The snail is out early today.',
    'The grass is wet on top and dry underneath.',
  ],
  afternoon: [
    'The stones are warm now. I sat on one.',
    'That cloud is a sheep with no legs.',
    'The shadows are short. Mine is right under me.',
    'It is the slow part of the day. I like it.',
    'A bee landed on me. Then it left. That was fine.',
    'The pond is warm on top. I checked with one leaf.',
  ],
  evening: [
    'The first star is out. I saw it first.',
    'The lantern is on. It makes a circle of light.',
    'The air is cooler now. My leaves noticed.',
    'The bees went home. It is quieter.',
    'The shadows are long now. Mine is very tall.',
    'The pond is darker than the sky now.',
  ],
  night: [
    'The pond has the moon in it.',
    'The fireflies are out. I counted nine.',
    'My leaves fold a little at night.',
    'I am counting the stars. I stopped at 40.',
    'The night is quiet. I can hear the pond.',
    'The moon makes everything a bit silver.',
  ],
};

/** The same voice in every form; each form notices its own body (two leaves, a flower, a crown, stars, glass). */
export const BY_FORM: Partial<Record<StageId, readonly string[]>> = {
  sprout: [
    'I have two leaves. I check on both of them.',
    'Everything is taller than me. That is fine.',
    'There is a dewdrop on my leaf. It is very round.',
    'My leaves move when the wind does. Not before.',
    'I am small. The snail is smaller. I like that.',
    'I think I dreamed about rain. It was nice rain.',
  ],
  budling: [
    'My flower got a bit bigger. I measured with a pebble.',
    'My flower bobs when I walk. I can’t stop it.',
    'I have one flower now. I am careful with it.',
    'I practiced waving with a leaf. Like this.',
    'A bee looked at my flower and flew on. Fair.',
    'My flower faces the sun. I let it.',
  ],
  blossom: [
    'I have a crown of flowers now. It is not heavy.',
    'Petals keep falling off me. More keep growing.',
    'I am a bit glowy today. I think it is the sun.',
    'If I spin, petals come off. So I spin slowly.',
    'The bees think I am a flower. I am, a bit.',
    'My crown has five colors. I counted twice.',
  ],
  starbloom: [
    'There are little stars inside me. They hum at night.',
    'I counted my stars. Some of them moved.',
    'The real stars and my stars look the same.',
    'My crystals catch the light. I hold still for them.',
    'At night I am easy to find. I glow.',
    'The moon changes shape. I keep mine.',
  ],
  prism: [
    'Light goes through me and comes out as a rainbow.',
    'I can see the grass through my own arm.',
    'My gems are warm when the sun is on them.',
    'I remember being a sprout. I had two leaves.',
    'I made a small rainbow on the path.',
    'At night my diamond is a little lamp.',
  ],
};

/** Keyed by environment id (Garden → Places and the evolution realms). */
export const BY_WORLD: Record<string, readonly string[]> = {
  'env-meadow': [
    'The lily pads are still. They look busy anyway.',
    'Smoke came out of the chimney. One puff.',
    'The mailbox is red. I checked. Still red.',
    'I hopped on every stepping stone. In order.',
    'Two butterflies went past. Then the same two again.',
  ],
  'env-moonlight': [
    'The mushrooms here glow. I sat by the brightest one.',
    'It is always night in this garden. I don’t mind.',
    'The fireflies fly in loops. I counted six loops.',
    'Moonlight makes my leaves look silver.',
    'A mushroom made a tiny shadow. I sat in it.',
  ],
  'env-greenhouse': [
    'The rain is tapping on the glass. Tap. Tap tap.',
    'I stood in a puddle. My feet are wet now.',
    'A raindrop ran down the glass. I followed it.',
    'The glass is foggy. I drew a dot on it.',
    'The air in here smells like wet leaves.',
  ],
  'env-woodland': [
    'The pines are tall. I looked up and sat down.',
    'Glowing spores float by. I let them pass.',
    'Everything here smells like pine needles.',
    'A mushroom here glows. I named it Lamp.',
    'The light is green under the trees.',
  ],
  'env-blossom': [
    'These flowers are as big as umbrellas. Bigger, maybe.',
    'A petal landed on my head. I am keeping it.',
    'Everything here is the color of honey.',
    'That flower looks like a cookie. I did not eat it.',
    'The golden fronds sway. I sway with them, a bit.',
  ],
  'env-starbloom': [
    'The sky has a green ribbon in it. It moves.',
    'The crystals hum when the stars are out. A low hum.',
    'It is always almost night here. I like almost.',
    'A gold star floated past at eye height.',
    'The crystals are three colors. Pink, blue, teal.',
  ],
  'env-prism': [
    'There is a whole rainbow here. Both ends.',
    'The gem fruit is for looking at. I only look.',
    'The diamond floats. I checked under it. Nothing.',
    'Rainbow sparkles keep landing on my nose.',
    'The trees here have glitter on them. It stays on.',
  ],
  ...THEME_WORLD_LINES,
};

/** Days since hatching (day 1 = hatch day). Never "in a row": this number only ever grows. */
export const MEMORY_MILESTONES: Readonly<Record<number, string>> = {
  1: 'This is our first day. I hatched today.',
  2: 'Day 2. I know where everything is now.',
  7: 'Seven days together. A whole week of days.',
  30: 'Day 30 together. I have been counting.',
  50: 'Day 50 together. Fifty is a good number.',
  100: 'Day 100 together. I counted every one.',
  365: 'Day 365. One whole year together.',
};

export const MEMORY: readonly string[] = [
  'Day {n} together.',
  'Day {n} on the island with you.',
  '{n} days since I hatched.',
  'This is day {n}. I keep count.',
  'Day {n} together. That is a lot of mornings.',
];

/** Only ever spoken when today already has steps in it. */
export const TODAY_ONE: readonly string[] = ['One tiny step today. I saw it.', 'There is a tiny step in today already.'];

export const TODAY_MANY: readonly string[] = [
  '{n} tiny steps today. I noticed each one.',
  'Today has {n} tiny steps in it so far.',
  '{n} tiny steps so far. I stood a bit taller.',
];

export const AFTER_STEP: readonly string[] = [
  'Done. I saw that.',
  'Done. I told the snail.',
  'That counts. All of it.',
  'Oh, good. I felt that one in my roots.',
  'Done. The bees noticed too.',
  'I grew a tiny bit just then. I think.',
  'Good. That one made me smile.',
  'That was a real step. A real one.',
  'Done. I added a pebble to the row.',
  'There. The day has that in it now.',
];

/**
 * After a step, by its shelf. Every line has to be true for every task on that shelf (hydration includes "Fill my
 * water bottle", nourish includes "Take my meds", learning includes podcasts), so they say what Mallow did or what
 * the kind of step is, never what exactly you did.
 * (moment batch: Mallow's glad beat varies — a hop, a squint, a leaf wiggle, the face alone with reduced motion — so
 * no after-step line says which one it did; tests/unit/moment-step.test.ts.)
 */
export const AFTER_STEP_BY_CATEGORY: Record<HabitCategory, readonly string[]> = {
  hydration: [
    'Water. Good. I had some too.',
    'Something with water. My roots like that idea.',
    'A water step. The frog would like that.',
    'Water for you, water for me. We match.',
    'Water is my favorite drink. It is my only drink.',
  ],
  organization: [
    'Sorted. I like it when things have a place.',
    'One thing sorted. I do this with pebbles.',
    'Neat. Like my pebble row.',
    'Sorted. I sorted my pebbles too. By size.',
    'Organized. Even the bees look organized now.',
  ],
  movement: [
    'You moved. I wanted to hop along.',
    'I stretched too. My leaves went up first.',
    'Moving. I like moving. I mostly hop.',
    'I tried it too. My stem bent a bit.',
    'You moved and I watched. The snail watched too.',
  ],
  mindfulness: [
    'I sat still with you. The breeze did too.',
    'That was quiet. The breeze went quiet too.',
    'I took a slow breath too. With my leaves.',
    'Quiet. I could hear the pond after that.',
    'A slow moment. The snail has those all day.',
  ],
  household: [
    'Done. I swept the cottage step at the same time.',
    'One thing done at home. I do one leaf at a time.',
    'Home things count. The cottage agrees.',
    'Done. A home is a lot of small things.',
    'That is one less job in the house.',
  ],
  learning: [
    'Learning done. I learned that snails have teeth.',
    'You learned a thing. I learned that pebbles sink.',
    'I learned one too. Bees have five eyes.',
    'Pages are like flat leaves. I like them.',
    'Curious things are my favorite things.',
  ],
  'personal-care': [
    'Fresh. I wash my leaves in the dew.',
    'Done. I did my leaves too. They are shiny.',
    'Done. I combed my leaves too. With a twig.',
    'Fresh and done. The breeze smells nicer now.',
    'That is done. I polished a pebble at the same time.',
  ],
  other: [
    'I don’t know what that was, but it is done.',
    'Done. Whatever it was, I saw it.',
    'One more done thing today.',
    'That made my leaves move. The good kind of move.',
    'Done. That gets a smile from me.',
  ],
  // tasks batch (2026-12-01): the task library's new shelves
  sensory: [
    'That was a gentle thing. My leaves went still.',
    'Done. I went still for a bit too.',
    'Soft things are good. I like soft light.',
    'A calm thing done. Even the bees slowed down.',
  ],
  nourish: [
    'Food or meds, done. I had some sun.',
    'Done. My roots had water. We both had something.',
    'Food, water or meds. All of it counts.',
    'Eating and meds are real steps. Both count.',
  ],
  // more tasks (D-169)
  work: [
    'Work done. I stayed very quiet for it.',
    'One piece of work done. I grew a little.',
    'Done. My leaves went still so you could think.',
    'That is work done. The bees know about work.',
  ],
  admin: [
    'A paper job, done. Those feel heavy to me too.',
    'Admin done. I filed a leaf under L.',
    'One grown-up job done. I watched the whole time.',
    'Done. That one was quietly big.',
  ],
  pets: [
    'Your pet got looked after. I waved at the snail.',
    'An animal friend, cared for. I like that a lot.',
    'Pets are a big job. That was one part of it.',
    'Done. I think your pet noticed.',
  ],
  connection: [
    'You said hello to someone. I said hello to the snail.',
    'People are like pebbles. Each one is different.',
    'Someone heard from you today. That is nice.',
    'A small hello. Those count a lot.',
  ],
  creative: [
    'You made something. I made a pebble pattern.',
    'Something exists now that did not before. Nice.',
    'A doodle, a song, a thing. I like all of them.',
    'Making things. I make shapes out of petals.',
  ],
  rest: [
    'Resting is a real step. I am resting too.',
    'Slow is fine. The snail agrees.',
    'A break. I lay in the grass for this one.',
    'Still and quiet. That counts today.',
  ],
};

export const ALL_DONE: readonly string[] = [
  'Everything is done. Resting counts too.',
  'All done today. I am going to watch clouds.',
  'The flowers are all open. So am I.',
  'That is everything for today. I counted.',
];

export const CARE_LINES: Record<CareAction, readonly string[]> = {
  water: ['Cold! Good cold.', 'Water. It went straight to my roots.', 'Glug. That is the sound roots make.', 'Wet leaves. I am shiny now.', 'That was a lot of water. All of it fit.'],
  sunlight: ['Warm. I am turning toward it.', 'Sun on my leaves. I am making food.', 'Warm on the left side. Now the right.', 'I am soaking up the light. All of it.', 'Sunny. My shadow got sharp.'],
  play: ['That was fun. The ball went far.', 'I got the ball. Mostly.', 'The ball bounced three times. I counted.', 'Round and round. I like the ball.', 'I ran. I don’t usually run.'],
  tuck: ['Good night. I am closing my leaves.', 'Snug. The blanket is the right size.', 'I will dream about the pond, probably.', 'Sleepy now. The fireflies can stay up.', 'Good night. The moon can watch the island.'],
  pat: ['That tickles a bit.', 'Pat. Pat. I counted two.', 'My leaves went flat and then back up.', 'Oh. Hello. That was nice.', 'A pat on the head. I have a head.'],
  // (a snack's own line comes from features/home/lines/care.ts; these are for any snack)
  feed: ['Crunch. That was good.', 'Thank you for the snack. I ate all of it.', 'A snack. I chewed slowly, like the snail.', 'That was tasty. Snacks are a nice idea.', 'Chewed and swallowed. Done.'],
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

/**
 * b7 energy: more idle thoughts for today — on a low day its slow-day ones (lines/energy.ts), set by the energy moment
 * in Home's moments chunk (features/energy/EnergyMoment.tsx, through the moments host), so the lines never ride in the
 * first load.
 */
export const extraIdle: { lines: readonly string[] } = { lines: [] };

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
  // (b11) Lantern cove is always a warm dusk: its evening lines play all day
  if (world === 'env-cove') return BY_PART.evening ?? [];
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
      { lines: extraIdle.lines, weight: 3 },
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

/** Said for a kind of care with no pool of its own. */
export const CARE_FALLBACK = 'Oh. Thank you.';

export function careLine(action: string, rand: () => number = Math.random): string {
  return pickLine(CARE_LINES[action as CareAction] ?? [CARE_FALLBACK], rand);
}

/** Simple deterministic pick (kept for callers that want a fixed choice). */
export function pick<T>(arr: readonly T[], seed = Math.floor(Math.random() * 1000)): T {
  return arr[seed % arr.length]!;
}

// ------------------------------------------------------------------ Calm mode: plainer (VOICE.md)

/** The same line, plainer, for Calm mode's low stimulation: every "!" becomes "." ("Cold! Good cold." → "Cold. Good cold."). */
export function plainLine(text: string): string {
  return text.replace(/([.?…])!+/g, '$1').replace(/!+/g, '.');
}

let idleTurn = 0;

/** Calm mode's low stimulation says half the idle thoughts: true for every other one, which is let go. */
export function skipIdleTurn(): boolean {
  idleTurn += 1;
  return idleTurn % 2 === 0;
}

/** Tests: start the idle turns over. */
export function resetIdleTurns(): void {
  idleTurn = 0;
}
