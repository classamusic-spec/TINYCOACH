/**
 * Tasks batch: the task library's integrity (about 140 tasks since D-169; unique ids; a tiny version, 2–4 steps, minutes and a
 * drawn sticker each; literal titles that start with a verb), the five new shelves (categories, colours, saved
 * habits that carry them, the rooted plant and visitor they bring), search, and the plan check.
 */
import { describe, expect, it } from 'vitest';
import { CATEGORY_META, templateToInput } from '@/features/habits/catalog';
import { HABIT_TEMPLATES, inPlan, LIBRARY_CATEGORIES, sameTitle, searchTemplates, templateById, templatesIn } from '@/features/habits/library';
import { AFTER_STEP_BY_CATEGORY } from '@/features/home/petLines';
import { habitSticker } from '@/design-system/stickers/habits';
import { plantSpecies } from '@/game/rules/rooted';
import { visitorStatus, VISITORS } from '@/game/rules/visitors';
import { HABIT_CATEGORIES, normalizeHabits, type HabitCategory } from '@/stores/habitStore';

/** Every title's first word. Literal titles start with what you do. */
const VERBS = new Set([
  'Add', 'Ask', 'Brush', 'Call', 'Change', 'Charge', 'Check', 'Clean', 'Clear', 'Color', 'Dance', 'Dim', 'Do', 'Doodle',
  'Drink', 'Eat', 'Fill', 'Floss', 'Fold', 'Follow', 'Get', 'Go', 'Lay', 'Lie', 'Listen', 'Load', 'Look', 'Make', 'Name',
  'Notice', 'Open', 'Pack', 'Plan', 'Play', 'Practice', 'Put', 'Read', 'Rest', 'Roll', 'Run', 'Send', 'Set', 'Sing',
  'Sit', 'Start', 'Step', 'Stop', 'Stretch', 'Take', 'Thank', 'Tidy', 'Walk', 'Wash', 'Water', 'Wipe', 'Work', 'Write',
  // D-169
  'Apply', 'Bake', 'Book', 'Cancel', 'Close', 'Feed', 'Give', 'Hold', 'Learn', 'Lift', 'Pay', 'Pray', 'Reply', 'Review',
  'Shut', 'Stand', 'Text', 'Toss', 'Trim', 'Unsubscribe', 'Vacuum', 'Watch',
]);

/** Words the library never uses: no diagnosis, no clinical claims, no pressure. */
const BANNED = /\b(adhd|autis\w*|diagnos\w*|disorder|symptom\w*|treat\w*|therap\w*|cure|must|should|streak|fail\w*|miss\w*|lazy)\b/i;

const NEW_SHELVES: HabitCategory[] = ['sensory', 'nourish', 'connection', 'creative', 'rest'];

describe('the task library', () => {
  it('holds about 140 tasks with unique ids, the original twelve kept', () => {
    expect(HABIT_TEMPLATES.length).toBeGreaterThanOrEqual(130);
    expect(HABIT_TEMPLATES.length).toBeLessThanOrEqual(160);
    const ids = HABIT_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const titles = HABIT_TEMPLATES.map((t) => t.title.toLowerCase());
    expect(new Set(titles).size).toBe(titles.length);
    for (const id of ['t-water', 't-bed', 't-stretch', 't-outside', 't-breathe', 't-tidy', 't-read', 't-teeth', 't-walk', 't-inbox', 't-plan', 't-room']) {
      expect(templateById(id), id).toBeDefined();
    }
    expect(templateById('t-water')!.title).toBe('Drink a glass of water');
    expect(templateById('nope')).toBeUndefined();
  });

  it('every task has a tiny version, 2–4 short steps, minutes that fit its size, and a drawn sticker', () => {
    for (const t of HABIT_TEMPLATES) {
      expect(t.lowEnergy.trim().length, t.id).toBeGreaterThan(3);
      expect(t.lowEnergy).not.toBe(t.title);
      expect(t.steps.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.steps.length, t.id).toBeLessThanOrEqual(4);
      for (const s of t.steps) {
        expect(s.trim(), t.id).toBe(s);
        expect(s.length, `${t.id}: ${s}`).toBeLessThanOrEqual(48);
      }
      expect(new Set(t.steps).size, t.id).toBe(t.steps.length);
      expect(Number.isInteger(t.minutes) && t.minutes >= 1 && t.minutes <= 30, t.id).toBe(true);
      if (t.size === 'tiny') expect(t.minutes, t.id).toBeLessThanOrEqual(2);
      if (t.size === 'small') expect(t.minutes, t.id).toBeLessThanOrEqual(10);
      if (t.size === 'big') expect(t.minutes, t.id).toBeGreaterThanOrEqual(10);
      expect(habitSticker(t.emoji), `${t.id} ${t.emoji}`).toBeDefined();
      expect(CATEGORY_META[t.category], t.id).toBeDefined();
    }
  });

  it('titles are literal: they start with a verb, stay short, and never name a diagnosis or push', () => {
    for (const t of HABIT_TEMPLATES) {
      const first = t.title.split(' ')[0]!;
      expect(VERBS.has(first), `${t.id}: “${t.title}”`).toBe(true);
      expect(t.title.length, t.id).toBeLessThanOrEqual(42);
      expect(t.title).not.toMatch(/[!?]/);
      for (const text of [t.title, t.lowEnergy, ...t.steps]) expect(text, t.id).not.toMatch(BANNED);
      // typographic apostrophes, like the rest of the app's copy
      for (const text of [t.title, t.lowEnergy, ...t.steps]) expect(text, t.id).not.toContain("'");
    }
  });

  it('the first step is the tiny one: short and concrete', () => {
    for (const t of HABIT_TEMPLATES) expect(t.steps[0]!.split(' ').length, `${t.id}: ${t.steps[0]}`).toBeLessThanOrEqual(7);
  });

  it('covers the body basics, sensory resets, getting-ready jobs, rest, connection and creative ideas', () => {
    const titles = HABIT_TEMPLATES.map((t) => t.title);
    for (const want of [
      'Eat something',
      'Take my meds',
      'Drink a glass of water',
      'Put on headphones for 5 minutes',
      'Dim the lights',
      'Run cold water over my wrists',
      'Rest under a heavy blanket for 5 minutes',
      'Take a 2-minute stim break',
      'Sit somewhere quiet for 5 minutes',
      'Lay out tomorrow’s clothes',
      'Put my keys in the bowl',
      'Put 5 things back where they belong',
      'Set a 10-minute timer for one task',
      'Lie down for 5 minutes',
      'Do nothing on purpose for 2 minutes',
      'Send someone an emoji',
      'Send a voice note to a friend',
      'Doodle for 1 minute',
      'Load the dishwasher',
    ]) {
      expect(titles, want).toContain(want);
    }
    expect(templateById('t-dishwasher')!.steps[0]).toBe('Open the dishwasher');
  });

  it('every shelf people can browse has at least five tasks, in the display order', () => {
    expect(LIBRARY_CATEGORIES).not.toContain('other');
    expect(LIBRARY_CATEGORIES).toEqual((Object.keys(CATEGORY_META) as HabitCategory[]).filter((c) => c !== 'other'));
    for (const c of LIBRARY_CATEGORIES) expect(templatesIn(c).length, c).toBeGreaterThanOrEqual(5);
    expect(templatesIn('organization').length).toBeLessThanOrEqual(12);
  });

  it('a task becomes a daily habit with its own steps (or the routine’s time and days)', () => {
    const t = templateById('t-keys')!;
    const input = templateToInput(t);
    expect(input).toMatchObject({ title: 'Put my keys in the bowl', emoji: '🔑', category: 'organization', size: 'tiny', timeOfDay: 'evening', schedule: { kind: 'daily' }, lowEnergy: 'Put my keys by the door' });
    expect(input.steps).toEqual(t.steps);
    expect(input.steps).not.toBe(t.steps); // a copy: editing the habit never edits the library
    expect(templateToInput(t, { timeOfDay: 'anytime', schedule: { kind: 'days', days: [0] } })).toMatchObject({ timeOfDay: 'anytime', schedule: { kind: 'days', days: [0] } });
  });
});

describe('finding a task', () => {
  it('ranks titles that start with the words first, ignores case, accents and curly quotes', () => {
    expect(searchTemplates('keys')[0]!.id).toBe('t-keys');
    expect(searchTemplates('KEYS')[0]!.id).toBe('t-keys');
    expect(searchTemplates('  Put my keys ')[0]!.id).toBe('t-keys');
    expect(searchTemplates("tomorrow's clothes")[0]!.id).toBe('t-clothes');
    expect(searchTemplates('dishes').map((t) => t.id)).toContain('t-wash-up');
    expect(searchTemplates('dish').map((t) => t.id).slice(0, 2)).toEqual(['t-dishwasher', 't-wash-up']);
  });

  it('matches tiny versions, steps and shelf names too, after the titles', () => {
    const meds = searchTemplates('meds').map((t) => t.id);
    expect(meds.slice(0, 2)).toEqual(['t-meds', 't-meds-evening']);
    expect(searchTemplates('sensory').length).toBeGreaterThanOrEqual(5);
    const fidget = searchTemplates('fidget').map((t) => t.id);
    expect(fidget).toContain('t-stim');
  });

  it('finds nothing for nothing', () => {
    expect(searchTemplates('')).toEqual([]);
    expect(searchTemplates('   ')).toEqual([]);
    expect(searchTemplates('zebra crossing')).toEqual([]);
  });
});

describe('the plan check', () => {
  it('a task is in the plan when a habit that isn’t archived has its title', () => {
    expect(sameTitle('Plan tomorrow’s top 3', "plan tomorrow's TOP 3 ")).toBe(true);
    expect(sameTitle('Make the bed', 'Make the beds')).toBe(false);
    const habits = [
      { title: 'Make the bed', archived: false },
      { title: 'Drink a glass of water', archived: true },
    ];
    expect(inPlan(habits, 'make the bed')).toBe(true);
    expect(inPlan(habits, 'Drink a glass of water')).toBe(false);
  });
});

describe('the five new shelves', () => {
  it('have labels, colours and sticker icons, and every saved habit may carry them', () => {
    const labels = { sensory: 'Sensory & calm', nourish: 'Food & meds', connection: 'Connection', creative: 'Creative', rest: 'Rest' };
    for (const c of NEW_SHELVES) {
      expect(CATEGORY_META[c].label).toBe(labels[c as keyof typeof labels]);
      expect(CATEGORY_META[c].color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(habitSticker(CATEGORY_META[c].emoji), c).toBeDefined();
      expect(HABIT_CATEGORIES).toContain(c);
      expect(AFTER_STEP_BY_CATEGORY[c].length, c).toBeGreaterThanOrEqual(4);
    }
    expect(Object.keys(CATEGORY_META).sort()).toEqual([...HABIT_CATEGORIES].sort());
  });

  it('a saved habit keeps its new shelf; an unknown one still loads as Other; older saves are untouched', () => {
    const habit = (category: string) => ({ id: `h-${category}`, title: 'A task', emoji: '🎧', category, size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: '2026-12-01T09:00:00.000Z', order: 0 });
    const loaded = normalizeHabits({ habits: [...NEW_SHELVES.map(habit), habit('dragons'), habit('hydration')] });
    expect(loaded.habits.map((h) => h.category)).toEqual([...NEW_SHELVES, 'other', 'hydration']);
  });

  it('take root as the right plant: rest → moonflower, food & meds → berries, sensory → lavender, the rest → a shrub', () => {
    expect(plantSpecies({ emoji: '🛏️', category: 'rest' })).toBe('moonflower');
    expect(plantSpecies({ emoji: '🫧', category: 'rest' })).toBe('moonflower');
    expect(plantSpecies({ emoji: '💊', category: 'nourish' })).toBe('berry');
    expect(plantSpecies({ emoji: '🎧', category: 'sensory' })).toBe('lavender');
    expect(plantSpecies({ emoji: '💌', category: 'connection' })).toBe('shrub');
    expect(plantSpecies({ emoji: '🎨', category: 'creative' })).toBe('shrub');
    // the original shelves are unchanged
    expect(plantSpecies({ emoji: '🛏️', category: 'household' })).toBe('shrub');
    expect(plantSpecies({ emoji: '💧', category: 'hydration' })).toBe('reeds');
  });

  it('a rest habit brings the hedgehog, like a rest day', () => {
    const today = '2026-12-03';
    const status = visitorStatus({
      today,
      habits: [{ id: 'h-nap', category: 'rest' }],
      completions: [{ habitId: 'h-nap', dateKey: '2026-12-02', lowEnergy: false }],
      restDays: [],
      moodDays: [],
      focusSessions: [],
    });
    expect(status.find((s) => s.id === 'hedgehog')?.qualifies).toBe(true);
    expect(VISITORS.find((v) => v.id === 'hedgehog')!.condition).toContain('rest habit');
  });
});
