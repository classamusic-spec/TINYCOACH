import { describe, expect, it } from 'vitest';
import { suggestFirstHabits, MAX_FIRST_HABITS } from '@/features/onboarding/habitPicks';
import { HABIT_TEMPLATES } from '@/features/habits/catalog';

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
    expect(MAX_FIRST_HABITS).toBe(3);
  });
});
