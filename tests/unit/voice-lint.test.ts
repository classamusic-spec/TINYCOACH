/**
 * The voice lint (flavor pass, docs/design/VOICE.md): every pool of Mallow's lines, checked for the banned words
 * (other products, therapy-speak, hype, guilt, neediness, diagnosis, baby talk), second-person commands, questions
 * that ask the person to do something, at most one "!", the length caps (measured on the speech chip), emoji,
 * typography and Calm mode's plainer reading. Plus the safety text that must never change, and Calm mode's hook in
 * the `say()` funnel.
 *
 * The pools: tests/unit/voice/pools.ts. The rules: tests/unit/voice/rules.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FILES, otherScopePools, voicePools, type VoicePool } from './voice/pools';
import { BANNED, CAPS, lintLine, readsPlain, SAFETY_SENTENCE, SHORT_LINE, SHORT_SHARE } from './voice/rules';
import { plainLine, resetIdleTurns, skipIdleTurn } from '@/features/home/petLines';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { WEEK_LINES } from '@/features/home/lines/week';
import { WEEK_THEMES } from '@/features/memories/recap';
import { COACH_INTRO, CRISIS_TEXT, DemoCoachProvider } from '@/game/services/coachService';
import { POSTCARDS } from '@/game/rules/postcards';
import { SEASONAL_POSTCARDS } from '@/game/rules/postcardsSeasonal';
import { PRESSED_FLOWERS } from '@/game/rules/pressedFlowers';
import { pressedFlowerNote } from '@/design-system/stickers/pressedFlowers';
import { useSettings } from '@/stores/settingsStore';

/**
 * Other scopes' pools (plants' islands.ts, explore's trips.ts, watch's watch.ts) are rewritten in their own branches.
 * Off in fp/voice; after merging, the lead adds their samples to `otherScopePools()` and turns this on.
 */
const CHECK_OTHER_SCOPES = true; // lead, at merge: explore, plants and watch registered

const problemsOf = (pools: readonly VoicePool[]) =>
  pools.flatMap((p) => p.lines.flatMap((line) => lintLine(line, p.kind, p.cap).map((x) => `${p.id}: “${line}” → ${x.rule}: ${x.detail}`)));

describe('Mallow’s voice: every pool the voice track owns', () => {
  const pools = voicePools();
  const spoken = pools.filter((p) => p.kind === 'spoken').flatMap((p) => p.lines);

  it('reads as Mallow: no banned words, commands or asks, ≤ 1 “!”, within the caps', () => {
    expect(problemsOf(pools)).toEqual([]);
  });

  it('has something in every pool, never the same line twice in a pool, and no unfilled placeholder', () => {
    expect(pools.length).toBeGreaterThan(80);
    for (const p of pools) {
      expect(p.lines.length, p.id).toBeGreaterThan(0);
      expect(new Set(p.lines).size, p.id).toBe(p.lines.length);
      for (const l of p.lines) expect(l, p.id).not.toMatch(/[{}]/);
    }
    // Spoken lines are all different from each other (the recent-line ring keys on the text).
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const p of pools.filter((x) => x.kind === 'spoken')) {
      for (const l of p.lines) {
        if (seen.has(l) && seen.get(l) !== p.id) dupes.push(`“${l}” in ${seen.get(l)} and ${p.id}`);
        seen.set(l, p.id);
      }
    }
    expect(dupes).toEqual([]);
    expect(spoken.length).toBeGreaterThanOrEqual(400);
  });

  it('keeps most spoken lines short: they fit the chip’s two lines even at the largest text size', () => {
    const short = spoken.filter((l) => l.length <= SHORT_LINE).length / spoken.length;
    expect(short).toBeGreaterThanOrEqual(SHORT_SHARE);
    expect(Math.max(...spoken.map((l) => l.length))).toBeLessThanOrEqual(CAPS.spoken);
  });

  it('reads right in Calm mode, where every “!” becomes “.”', () => {
    const all = pools.flatMap((p) => p.lines);
    const bad = all.filter((l) => !readsPlain(plainLine(l)));
    expect(bad).toEqual([]);
    expect(plainLine('Cold! Good cold.')).toBe('Cold. Good cold.');
    expect(plainLine('Snow!')).toBe('Snow.');
    expect(plainLine('Really?!')).toBe('Really?');
  });

  it('fills every real weekly theme into the Week in bloom lines', () => {
    for (const t of WEEK_THEMES) {
      for (const line of [WEEK_LINES.theme(t.label), WEEK_LINES.themeAgain(t.label)]) {
        // the labels are the app's own button text (interface copy), so only the line around them is judged
        const around = line.replace(t.label, 'Fresh air');
        expect(lintLine(around, 'spoken'), line).toEqual([]);
        expect(line.length, line).toBeLessThanOrEqual(CAPS.spoken);
      }
    }
  });

  it('never changes the safety text: CRISIS_TEXT, the demo label, and the intro’s safety sentence', () => {
    expect(CRISIS_TEXT).toBe(
      'I’m really glad you told me. You deserve support from a real person right now. If you might act on these thoughts or are in danger, please call your local emergency number. In the US you can call or text 988 (Suicide & Crisis Lifeline) any time, and findahelpline.com lists free helplines in other countries. I’m a small app coach — I can’t monitor emergencies or contact anyone for you — but you don’t have to go through this alone.',
    );
    expect(new DemoCoachProvider().label).toBe('Demo coach · offline, no AI');
    expect(COACH_INTRO).toContain(SAFETY_SENTENCE);
    expect(COACH_INTRO).not.toMatch(/\bcoach\b/i); // Mallow is the speaker, not a coach
  });
});

describe('Mallow’s words on cards: postcards and pressed flowers', () => {
  it('read as Mallow too (a postcard’s title is a name, so it needs no full stop)', () => {
    const problems = [
      ...[...POSTCARDS, ...SEASONAL_POSTCARDS].flatMap((p) => [
        ...lintLine(p.text, 'card').map((x) => `${p.id} text: “${p.text}” → ${x.rule}: ${x.detail}`),
        ...lintLine(p.title, 'card')
          .filter((x) => x.rule !== 'ending')
          .map((x) => `${p.id} title: “${p.title}” → ${x.rule}: ${x.detail}`),
      ]),
      ...PRESSED_FLOWERS.flatMap((id) => lintLine(pressedFlowerNote(id), 'card').map((x) => `${id}: → ${x.rule}: ${x.detail}`)),
    ];
    expect(problems).toEqual([]);
    expect(POSTCARDS.length).toBe(54);
    expect(SEASONAL_POSTCARDS.length).toBe(36); // arc batch: the seasons' four sets of nine
  });
});

describe('the lint itself', () => {
  const rules = (line: string, kind: 'spoken' | 'calendar' | 'coach' = 'spoken') => lintLine(line, kind).map((p) => p.rule);

  it('passes the guide’s own examples', () => {
    for (const l of [
      'Done. I told the snail.',
      'Cold! Good cold.',
      'Oh, hello. The snail moved four pebbles.',
      'Resting is a real step. I am resting too.',
      'The pond has the moon in it.',
      'I counted the clouds. Four and a half.',
      'That cloud is a spoon.',
      'The birch has a new leaf. It is the fourth one.',
      'Do pebbles get cold? This one is cold.',
    ])
      expect(rules(l), l).toEqual([]);
  });

  it('catches what the guide bans', () => {
    expect(rules('I missed you so much!!')).toEqual(expect.arrayContaining(['guilt and pressure', 'exclamation']));
    expect(rules('Amazing job! You’re crushing it.')).toEqual(expect.arrayContaining(['hype']));
    expect(rules('Don’t forget your water today.')).toContain('second-person command');
    expect(rules('You should drink some water.')).toContain('second-person command');
    expect(rules('Hehe, my tummy is happy.')).toContain('baby talk');
    expect(rules('You deserve a little self-care.')).toEqual(expect.arrayContaining(['therapy-speak', 'other products']));
    expect(rules('My ADHD brain says hi.')).toContain('diagnosis');
    expect(rules('Ready for one small step?')).toContain('asks you');
    expect(rules('A cozy adventure awaits.')).toContain('other products');
    expect(rules('Only 2 left today.')).toContain('guilt and pressure');
    expect(rules('Thanks, buddy.')).toContain('pet name');
    expect(rules('Hi, I’m Mallow.')).toContain('name');
    expect(rules('Sun 🌞 on my leaves.')).toContain('emoji');
    expect(rules("It's warm.")).toContain('typography');
    expect(rules('Snack o’clock.')).toContain('idiom');
    expect(rules('A line that is far too long to fit into two lines of the speech chip.')).toContain('length');
    expect(rules('No full stop')).toContain('ending');
    // the safety sentence is the one place "therapist" is allowed
    expect(rules(`Hello. ${SAFETY_SENTENCE}.`, 'coach')).toEqual([]);
    expect(rules('I am your therapist.', 'coach')).toContain('diagnosis');
  });

  it('catches a line that judges how much is enough (b7 audit), not a quantity in a story', () => {
    for (const l of ['Small is enough today.', 'One tiny step is enough.', 'One small step is plenty today.', 'Two steps are plenty, I think.'])
      expect(rules(l), l).toContain('evaluation');
    for (const l of ['There was enough wind for a kite.', 'It is small enough to hold.', 'Close enough.', 'Somehow there was plenty for both.', 'I am slow today too. I am sorting pebbles.'])
      expect(rules(l), l).toEqual([]);
  });
});

/**
 * A source file's code and copy without its comments (block, JSX and line comments; a `//` right after a ":" is a URL's
 * and stays). Stripping can only hide text, never make up a phrase.
 */
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/gm, '$1');

describe('interface copy never pushes either', () => {
  // b7 audit: the Island journal said "More pages appear as you and Mallow keep going." Interface copy is plain and
  // literal (VOICE.md), and like Mallow it never pushes: no second-person command ("keep going", "don’t forget", "make
  // sure"…, rules.ts) in any text the app shows. Every source file is read without its comments; code itself never
  // holds such a phrase, so whatever matches is copy.
  const sources = import.meta.glob(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  // (a button may offer "Do it now" beside "Add to today", calm/senses.ts: the person's own choice, not a push)
  const PUSHES = BANNED['second-person command']!.filter((re) => !re.test('Do it now'));

  it('no second-person command anywhere in the app’s own text', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(300);
    const hits: string[] = [];
    for (const [file, raw] of Object.entries(sources)) {
      const text = stripComments(raw);
      for (const re of PUSHES) for (const m of text.matchAll(new RegExp(re.source, 'gi'))) hits.push(`${file}: “${m[0]}”`);
    }
    expect(hits).toEqual([]);
  });

  it('the check itself sees copy and skips comments', () => {
    const find = (src: string) => PUSHES.some((re) => re.test(stripComments(src)));
    expect(find('const more = `Pages appear as you and ${name} keep going.`;')).toBe(true);
    expect(find('<p>Don’t forget your water.</p>')).toBe(true);
    expect(find('// the session keeps going: other tabs keep going too\nconst a = 1;')).toBe(false);
    expect(find('/* keep going */ const url = "https://example.com/keep";')).toBe(false);
  });
});

describe('the lint covers every lines/*.ts module', () => {
  it('knows each module in src/features/home/lines (add a new one to tests/unit/voice/pools.ts)', () => {
    const files = Object.keys(import.meta.glob('/src/features/home/lines/*.ts')).map((f) => f.split('/').pop()!);
    expect(files.length).toBeGreaterThan(8);
    expect(files.filter((f) => !(f in FILES))).toEqual([]);
  });
});

describe.runIf(CHECK_OTHER_SCOPES)('other scopes’ pools, after the flavor-pass merge', () => {
  it('read as Mallow too', () => {
    const pools = otherScopePools();
    expect(pools.length).toBeGreaterThan(0);
    expect(problemsOf(pools)).toEqual([]);
  });
});

describe('Calm mode: plainer in the say() funnel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    resetIdleTurns();
    usePetLineStore.setState({ text: null, ambient: false });
  });
  afterEach(() => {
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: false } });
    usePetLineStore.setState({ text: null, ambient: false });
    vi.useRealTimers();
  });

  it('off: lines are said as written', () => {
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: false } });
    usePetLineStore.getState().say('Cold! Good cold.');
    expect(usePetLineStore.getState().text).toBe('Cold! Good cold.');
  });

  it('low stimulation: no “!”, and every other idle thought is let go (replies never are)', () => {
    useSettings.setState({ calm: { lowStim: true, fewerSurprises: false } });
    const say = usePetLineStore.getState().say;
    say('Cold! Good cold.');
    expect(usePetLineStore.getState().text).toBe('Cold. Good cold.');
    vi.advanceTimersByTime(5000);
    const idle: (string | null)[] = [];
    for (const t of ['One.', 'Two!', 'Three.', 'Four.']) {
      usePetLineStore.setState({ text: null });
      say(t, undefined, true);
      idle.push(usePetLineStore.getState().text);
    }
    expect(idle).toEqual(['One.', null, 'Three.', null]);
    for (let i = 0; i < 3; i += 1) {
      say('A reply!');
      expect(usePetLineStore.getState().text).toBe('A reply.');
    }
  });

  it('takes turns in a fixed order (no randomness)', () => {
    expect([skipIdleTurn(), skipIdleTurn(), skipIdleTurn(), skipIdleTurn()]).toEqual([false, true, false, true]);
  });
});
