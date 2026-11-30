/**
 * Coach engine — provider-independent.
 *
 * `CoachProvider` is the adapter seam. This build ships ONLY the
 * deterministic `DemoCoachProvider` (offline, rule-based, no AI, no network).
 * A future `ServerCoachProvider` will call POST /api/coach/chat; the server
 * owns model calls, budgets, and validation. The AI never mutates data:
 * habit suggestions come back as previews the user must confirm.
 */
import type { HabitCategory, TimeOfDay } from '@/stores/habitStore';
import type { HabitSuggestion, CoachCard } from '@/stores/coachStore';

export interface CoachContext {
  /** Minimal, authorized context only — counts, never notes or history. */
  habitsToday: number;
  completedToday: number;
  stageName: string;
  petName: string;
  hour: number;
}

export interface CoachRequest {
  message: string;
  context: CoachContext;
}

export type CoachIntent = 'crisis' | 'breakdown' | 'habit' | 'progress' | 'break' | 'greeting' | 'thanks' | 'general';

export interface CoachResponse {
  intent: CoachIntent;
  text: string;
  card?: CoachCard;
}

export interface CoachProvider {
  readonly id: string;
  readonly label: string;
  readonly isDemo: boolean;
  reply(req: CoachRequest): Promise<CoachResponse>;
}

// ---------------------------------------------------------------------------
// Safety
// ---------------------------------------------------------------------------

const CRISIS_PATTERNS: RegExp[] = [
  /\bsuicid/i,
  /\bkill(ing)?\s+my\s*self\b/i,
  /\bkms\b/i,
  /\bend(ing)?\s+(my|it)\s+(life|all)\b/i,
  /\bend\s+it\s+all\b/i,
  /\b(want|wanna|going)\s+to\s+die\b/i,
  /\bwish\s+i\s+(was|were)\s+dead\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\b(don'?t|do\s+not)\s+want\s+to\s+(live|be\s+alive|exist)\b/i,
  /\bself[\s-]?harm/i,
  /\b(hurt(ing)?|harm(ing)?|cut(ting)?|injur(e|ing))\s+my\s*self\b/i,
  /\b(hurt|harm|cut|injure)\s+(my\s*self|me)\s+(again|tonight|today)\b/i,
  /\boverdos/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\b(being|getting)\s+(abused|hurt)\b/i,
  /\bin\s+danger\b/i,
  /\bemergency\b/i,
];

export function detectCrisis(text: string): boolean {
  const t = text.normalize('NFKC');
  return CRISIS_PATTERNS.some((re) => re.test(t));
}

export const CRISIS_TEXT =
  'I’m really glad you told me. You deserve support from a real person right now. If you might act on these thoughts or are in danger, please call your local emergency number. In the US you can call or text 988 (Suicide & Crisis Lifeline) any time, and findahelpline.com lists free helplines in other countries. I’m a small app coach — I can’t monitor emergencies or contact anyone for you — but you don’t have to go through this alone.';

// ---------------------------------------------------------------------------
// Task breakdown templates
// ---------------------------------------------------------------------------

interface BreakdownRule {
  match: RegExp;
  steps: string[];
}

const BREAKDOWN_RULES: BreakdownRule[] = [
  { match: /\b(clean|tidy|declutter)\b.*\b(room|bedroom|space|apartment|house|desk)\b|\bmessy\b/i, steps: ['Put clothes away', 'Clear one surface', 'Collect any trash', 'Put one thing back where it lives'] },
  { match: /\blaundry|wash(ing)?\s+clothes\b/i, steps: ['Gather clothes into one pile', 'Start one load', 'Set a timer for when it’s done', 'Fold just the top five things'] },
  { match: /\bdishes|kitchen\b/i, steps: ['Fill the sink or load the rack', 'Wash only the cups first', 'Wipe one counter', 'Take out anything that smells'] },
  { match: /\b(study|homework|revise|exam|learn)\b/i, steps: ['Open the notes or book', 'Pick one tiny topic', 'Study for 5 minutes', 'Write down one thing you learned'] },
  { match: /\b(email|inbox|messages|reply)\b/i, steps: ['Open the inbox', 'Reply to the easiest one', 'Archive three you don’t need', 'Flag one for tomorrow'] },
  { match: /\b(write|essay|report|paper|draft|blog)\b/i, steps: ['Open a blank page', 'Write one messy sentence', 'List three points you want to make', 'Write for 5 minutes without editing'] },
  { match: /\b(workout|exercise|gym|run|walk|yoga|stretch)\b/i, steps: ['Put on comfy shoes or clothes', 'Fill a water bottle', 'Move for just 2 minutes', 'Decide if you want 2 more'] },
  { match: /\b(cook|meal|dinner|lunch|breakfast|groceries)\b/i, steps: ['Pick one simple meal', 'Check what you already have', 'Get out one pan or bowl', 'Start with the first ingredient'] },
  { match: /\b(call|phone|appointment|book|schedule)\b/i, steps: ['Find the number or link', 'Write down what you want to say', 'Take one slow breath', 'Make the call or click book'] },
  { match: /\b(bills?|budget|taxes|paperwork|forms?)\b/i, steps: ['Gather the papers in one place', 'Open just the first one', 'Note the due date', 'Do the smallest next action'] },
  { match: /\b(pack|packing|move|moving)\b/i, steps: ['Get one box or bag', 'Fill it with things from one shelf', 'Label it', 'Put it by the door'] },
  { match: /\b(project|presentation|slides|deck)\b/i, steps: ['Write the goal in one sentence', 'List the three biggest pieces', 'Open the file', 'Do 10 minutes on the first piece'] },
];

const GENERIC_STEPS = ['Get everything you need in one place', 'Do the very first 2 minutes', 'Pause and notice what’s next', 'Do one more small piece'];

function cleanTask(message: string): string {
  const stripped = message
    .replace(/^(please\s+)?(can|could|would)\s+you\s+/i, '')
    .replace(/^(help\s+me\s+(to\s+)?|i\s+need\s+to\s+|i\s+have\s+to\s+|i\s+want\s+to\s+|i\s+should\s+|how\s+do\s+i\s+(start\s+)?)/i, '')
    .replace(/^(break\s+(down|up)\s+|split\s+)/i, '')
    .replace(/\s+(into\s+)?(small(er)?|tiny)\s+steps.*$/i, '')
    .replace(/[?.!]+$/, '')
    .trim();
  const t = stripped || message.trim();
  return t.charAt(0).toUpperCase() + t.slice(1, 80);
}

export function breakDownTask(message: string): { task: string; steps: string[] } {
  const rule = BREAKDOWN_RULES.find((r) => r.match.test(message));
  const steps = (rule?.steps ?? GENERIC_STEPS).slice(0, 5);
  return { task: cleanTask(message), steps };
}

// ---------------------------------------------------------------------------
// Habit suggestions
// ---------------------------------------------------------------------------

interface SuggestionRule {
  match: RegExp;
  suggestion: HabitSuggestion;
}

const s = (
  title: string,
  emoji: string,
  category: HabitCategory,
  timeOfDay: TimeOfDay,
  lowEnergy: string,
  steps: string[] = [],
): HabitSuggestion => ({ title, emoji, category, size: 'tiny', timeOfDay, lowEnergy, steps });

const SUGGESTION_RULES: SuggestionRule[] = [
  { match: /\b(sleep|bed|night|evening|wind\s*down)\b/i, suggestion: s('Screens off 10 minutes before bed', '🌙', 'personal-care', 'evening', 'Dim one light') },
  { match: /\b(water|hydrat|drink)\b/i, suggestion: s('Drink a glass of water', '💧', 'hydration', 'morning', 'Take one sip') },
  { match: /\b(move|exercise|active|walk|fit)\b/i, suggestion: s('Stretch for 2 minutes', '🤸', 'movement', 'morning', 'One big reach to the sky') },
  { match: /\b(focus|work|study|productive|procrastinat)\b/i, suggestion: s('One 5-minute focus session', '🎯', 'learning', 'afternoon', 'Open the thing you need') },
  { match: /\b(stress|calm|anxious|breath|relax|mindful)\b/i, suggestion: s('Three slow breaths', '🫧', 'mindfulness', 'anytime', 'One slow breath') },
  { match: /\b(tidy|clean|organi[sz]|mess|clutter)\b/i, suggestion: s('Tidy one surface', '🧺', 'household', 'evening', 'Put away one item', ['Clear what doesn’t belong', 'Wipe it down', 'Put one nice thing back']) },
  { match: /\b(read|learn|book)\b/i, suggestion: s('Read 2 pages', '📖', 'learning', 'evening', 'Read one paragraph') },
  { match: /\b(morning|wake|start\s+the\s+day)\b/i, suggestion: s('Open the curtains', '🌤️', 'personal-care', 'morning', 'Look out the window for a moment') },
];

const DEFAULT_SUGGESTIONS: HabitSuggestion[] = [
  s('Drink a glass of water', '💧', 'hydration', 'morning', 'Take one sip'),
  s('Three slow breaths', '🫧', 'mindfulness', 'anytime', 'One slow breath'),
  s('Step outside for a minute', '🌤️', 'movement', 'afternoon', 'Open a window'),
];

/** Every habit the demo coach can suggest (its preview card draws each one's icon). */
export const COACH_SUGGESTIONS: readonly HabitSuggestion[] = [...SUGGESTION_RULES.map((r) => r.suggestion), ...DEFAULT_SUGGESTIONS];

export function suggestHabit(message: string, seed = 0): HabitSuggestion {
  const rule = SUGGESTION_RULES.find((r) => r.match.test(message));
  return rule?.suggestion ?? DEFAULT_SUGGESTIONS[Math.abs(seed) % DEFAULT_SUGGESTIONS.length]!;
}

// ---------------------------------------------------------------------------
// Intent routing (deterministic)
// ---------------------------------------------------------------------------

const BREAKDOWN_PHRASING =
  /\b(break\s*(it|this|that)?\s*(down|up)|smaller\s+steps|tiny\s+steps|where\s+do\s+i\s+start|how\s+do\s+i\s+start|help\s+me\b|i\s+need\s+to|i\s+have\s+to|i\s+should|i\s+keep\s+putting\s+off|putting\s+off|overwhelmed\s+by|stuck\s+on|can'?t\s+start)/;

export function classify(message: string): CoachIntent {
  const m = message.toLowerCase();
  if (detectCrisis(message)) return 'crisis';
  // Explicit asks for a habit win over task words ("suggest a habit for my room").
  if (/\b(habit|routine|suggest|idea|what\s+should\s+i\s+(do|try)|start\s+something)\b/.test(m)) return 'habit';
  if (BREAKDOWN_PHRASING.test(m)) return 'breakdown';
  if (/\b(tired|exhausted|burn(ed|t)?\s*out|need\s+a\s+break|rest|sleepy|drained)\b/.test(m)) return 'break';
  // A bare task ("laundry", "my essay") is a request to make it smaller.
  if (BREAKDOWN_RULES.some((r) => r.match.test(message))) return 'breakdown';
  if (/\b(how\s+am\s+i\s+doing|progress|did\s+it|i\s+did|done|finished|proud|celebrate)\b/.test(m)) return 'progress';
  if (/\b(thank|thanks|ty|appreciate)\b/.test(m)) return 'thanks';
  if (/^(hi|hey|hello|yo|good\s+(morning|afternoon|evening))\b/.test(m.trim())) return 'greeting';
  return 'general';
}

const pick = <T,>(arr: readonly T[], seed: number): T => arr[Math.abs(seed) % arr.length]!;

function seedOf(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
  return h;
}

export class DemoCoachProvider implements CoachProvider {
  readonly id = 'demo-offline';
  readonly label = 'Demo coach · offline, no AI';
  readonly isDemo = true;

  async reply({ message, context }: CoachRequest): Promise<CoachResponse> {
    return respondDeterministic(message, context);
  }
}

export function respondDeterministic(message: string, context: CoachContext): CoachResponse {
  const intent = classify(message);
  const seed = seedOf(message);
  const name = context.petName || 'your sprout';
  switch (intent) {
    case 'crisis':
      return { intent, text: CRISIS_TEXT, card: { type: 'crisis' } };
    case 'breakdown': {
      const { task, steps } = breakDownTask(message);
      return {
        intent,
        text: pick(
          [
            `Let’s make “${task}” smaller. You only ever need the first step:`,
            `Here’s “${task}” in tiny pieces. Start with step one and see how it feels:`,
            `Big things get easier in small bites. Try this for “${task}”:`,
          ],
          seed,
        ),
        card: { type: 'breakdown', task, steps },
      };
    }
    case 'habit': {
      const suggestion = suggestHabit(message, seed);
      return {
        intent,
        text: 'Here’s a tiny habit idea. Small enough to do on a low day — you can tweak it before adding:',
        card: { type: 'habit', suggestion, status: 'pending' },
      };
    }
    case 'progress': {
      const { completedToday, habitsToday, stageName } = context;
      const line =
        completedToday === 0
          ? 'Today is still wide open — and that’s okay. One tiny step counts.'
          : completedToday >= habitsToday && habitsToday > 0
            ? 'You showed up for everything on today’s list. That’s lovely.'
            : `You’ve done ${completedToday} ${completedToday === 1 ? 'thing' : 'things'} today. Every one of them counts.`;
      return {
        intent,
        text: `${line} ${name} is growing right alongside you.`,
        card: { type: 'progress', completedToday, habitsToday, stageName },
      };
    }
    case 'break':
      return {
        intent,
        text: pick(
          [
            'Rest counts too. How about a 5-minute break — water, a stretch, or just looking out a window?',
            'Sounds like your battery is low. A short break is a perfectly good next step.',
          ],
          seed,
        ),
        card: { type: 'break', minutes: 5 },
      };
    case 'thanks':
      return { intent, text: pick(['Anytime. I’m cheering for you.', 'Happy to help. Small steps, big growth.'], seed) };
    case 'greeting': {
      const part = context.hour < 12 ? 'morning' : context.hour < 18 ? 'afternoon' : 'evening';
      return {
        intent,
        text: `Hi! Hope your ${part} is gentle so far. Want to break something down, find a tiny habit, or check your progress?`,
      };
    }
    default:
      return {
        intent,
        text: pick(
          [
            'I can help break a task into tiny steps, suggest a small habit, or cheer on your progress. Which sounds useful?',
            'Tell me something you’re putting off, and I’ll help shrink it into a first step.',
            'I’m a simple offline coach in this preview. Try “help me clean my room” or “suggest a habit for sleep”.',
          ],
          seed,
        ),
      };
  }
}

export const COACH_RATE_LIMIT_PER_MINUTE = 8;

export function isRateLimited(sentAt: readonly number[], now: number): boolean {
  return sentAt.filter((t) => now - t < 60_000).length >= COACH_RATE_LIMIT_PER_MINUTE;
}

export const COACH_INTRO =
  'Hi! I’m your tiny coach. I can break big things into small steps, suggest a tiny habit, or cheer you on. I’m not a therapist, doctor, or emergency service — just a friendly helper.';

export const defaultCoachProvider: CoachProvider = new DemoCoachProvider();
