import { describe, expect, it } from 'vitest';
import { suggestFirstHabits, MAX_FIRST_HABITS, habitPickMeta } from '@/features/onboarding/habitPicks';
import { HABIT_TEMPLATES } from '@/features/habits/library';

describe('first-habit suggestions', () => {
  it('always offers six real, unique templates', () => {
    for (const goals of [[], ['focus'], ['routines', 'organized'], ['selfcare', 'easier', 'focus']] as const) {
      const ids = suggestFirstHabits([...goals]);
      expect(ids).toHaveLength(6);
      expect(new Set(ids).size).toBe(6);
      for (const id of ids) expect(HABIT_TEMPLATES.some((t) => t.id === id)).toBe(true);
    }
  });

  it('leads with the picked goal and mixes goals round-robin', () => {
    expect(suggestFirstHabits(['selfcare'])[0]).toBe('t-water');
    expect(suggestFirstHabits(['focus'])[0]).toBe('t-breathe');
    const mixed = suggestFirstHabits(['organized', 'focus']);
    expect(mixed.slice(0, 2)).toEqual(['t-tidy', 't-breathe']);
  });

  it('falls back to gentle defaults with no goals', () => {
    expect(suggestFirstHabits([])).toEqual(['t-water', 't-stretch', 't-breathe', 't-bed', 't-outside', 't-tidy']);
    // tasks batch: up to five first habits (was three)
    expect(MAX_FIRST_HABITS).toBe(5);
  });
});

describe('first-habit labels (when · how long, never XP)', () => {
  const t = (id: string) => HABIT_TEMPLATES.find((x) => x.id === id)!;

  it('says when it fits and roughly how long it takes', () => {
    expect(habitPickMeta(t('t-water'))).toBe('Morning · 1 min');
    expect(habitPickMeta(t('t-breathe'))).toBe('Anytime · 1 min');
    expect(habitPickMeta(t('t-stretch'))).toBe('Morning · 2 min');
    expect(habitPickMeta(t('t-outside'))).toBe('Afternoon · 5 min');
    expect(habitPickMeta(t('t-tidy'))).toBe('Evening · 5 min');
  });

  it('covers every template, and falls back on the size for anything new', () => {
    for (const tpl of HABIT_TEMPLATES) expect(habitPickMeta(tpl)).toMatch(/^(Morning|Afternoon|Evening|Anytime) · \d+ min$/);
    expect(habitPickMeta({ id: 't-new', size: 'tiny', timeOfDay: 'evening' })).toBe('Evening · 1 min');
    expect(habitPickMeta({ id: 't-new', size: 'big', timeOfDay: 'anytime' })).toBe('Anytime · 10 min');
  });
});
