/**
 * Tasks batch: onboarding's first habits. Up to five picks; six suggestions with three marked "Suggested"; "Pick for
 * me" (a gentle, balanced three, always the same for the same goals); "Show more" (six more on three shelves, twelve
 * at most on screen); "Start with a routine"; "You can change these anytime."
 */
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templateById } from '@/features/habits/library';
import { HabitsStep } from '@/features/onboarding/HabitsStep';
import {
  habitPickMeta,
  librarySuggestions,
  MAX_FIRST_HABITS,
  moreFirstHabits,
  pickForMe,
  SUGGESTED_COUNT,
  suggestFirstHabits,
} from '@/features/onboarding/habitPicks';
import { plantFirstHabits } from '@/features/onboarding/plant';
import { useHabits, type HabitCategory } from '@/stores/habitStore';
import type { GoalId } from '@/stores/profileStore';

const GOAL_SETS: GoalId[][] = [[], ['routines'], ['organized'], ['focus'], ['selfcare'], ['easier'], ['organized', 'focus'], ['selfcare', 'easier', 'focus'], ['routines', 'organized', 'focus', 'selfcare', 'easier']];

describe('pick for me', () => {
  it('is three of the six suggestions, starting with the first, and always the same for the same goals', () => {
    expect(MAX_FIRST_HABITS).toBe(5);
    expect(SUGGESTED_COUNT).toBe(3);
    for (const goals of GOAL_SETS) {
      const options = suggestFirstHabits(goals);
      const picks = pickForMe(options);
      expect(picks, goals.join()).toHaveLength(3);
      expect(picks[0]).toBe(options[0]);
      for (const id of picks) expect(options).toContain(id);
      expect(new Set(picks).size).toBe(3);
      // deterministic: the same answer every time (and from a copy of the list)
      expect(pickForMe([...options])).toEqual(picks);
      expect(pickForMe(options)).toEqual(picks);
    }
  });

  it('is gentle and balanced: as many different shelves as the suggestions allow, no big task, short ones', () => {
    for (const goals of GOAL_SETS) {
      const options = suggestFirstHabits(goals);
      const picks = pickForMe(options).map((id) => templateById(id)!);
      const shelvesOffered = new Set(options.map((id) => templateById(id)!.category)).size;
      expect(new Set(picks.map((t) => t.category)).size, goals.join()).toBe(Math.min(3, shelvesOffered));
      expect(new Set(picks.map((t) => t.timeOfDay)).size, goals.join()).toBeGreaterThanOrEqual(2);
      expect(picks.every((t) => t.size !== 'big'), goals.join()).toBe(true);
      expect(picks.reduce((n, t) => n + t.minutes, 0), goals.join()).toBeLessThanOrEqual(12);
    }
    // self-care: water (the goal's first idea), three slow breaths, a step outside — morning, anytime, afternoon
    expect(pickForMe(suggestFirstHabits(['selfcare']))).toEqual(['t-water', 't-breathe', 't-outside']);
  });

  it('copes with short or unknown lists', () => {
    expect(pickForMe([])).toEqual([]);
    expect(pickForMe(['t-water'])).toEqual(['t-water']);
    expect(pickForMe(['nope', 't-keys', 't-water'])).toEqual(['t-keys', 't-water']);
  });
});

describe('show more', () => {
  it('six more ideas on three shelves, none already shown: twelve at most on screen', () => {
    for (const goals of GOAL_SETS) {
      const options = suggestFirstHabits(goals);
      const more = moreFirstHabits(options);
      expect(more, goals.join()).toHaveLength(3);
      const ids = more.flatMap((g) => g.ids);
      expect(ids).toHaveLength(6);
      expect(new Set(ids).size).toBe(6);
      for (const id of ids) expect(options).not.toContain(id);
      for (const g of more) for (const id of g.ids) expect(templateById(id)!.category).toBe(g.category);
      expect(options.length + ids.length).toBeLessThanOrEqual(12);
    }
    const shelves: HabitCategory[] = moreFirstHabits(suggestFirstHabits([])).map((g) => g.category);
    expect(shelves).toEqual(['nourish', 'sensory', 'rest']);
  });

  it('the library’s Suggested shelf leaves out what is already in the plan', () => {
    const all = librarySuggestions(['organized'], () => false);
    expect(all.map((t) => t.id)).toEqual(suggestFirstHabits(['organized']));
    const without = librarySuggestions(['organized'], (t) => t.id === 't-tidy');
    expect(without).toHaveLength(6);
    expect(without.map((t) => t.id)).not.toContain('t-tidy');
  });

  it('labels: when and how long, from the task’s own minutes', () => {
    expect(habitPickMeta(templateById('t-keys')!)).toBe('Evening · 1 min');
    expect(habitPickMeta(templateById('t-nap')!)).toBe('Afternoon · 20 min');
  });
});

/* ---------------------------------------------------------------- the step */

function Step({ goals, initial, onPlant = () => {} }: { goals: GoalId[]; initial?: string[]; onPlant?: () => void }) {
  const options = suggestFirstHabits(goals);
  const [picked, setPicked] = useState<string[]>(initial ?? options.slice(0, 1));
  const [custom, setCustom] = useState('');
  return (
    <>
      <HabitsStep options={options} picked={picked} onPicked={setPicked} custom={custom} onCustom={setCustom} onPlant={onPlant} />
      <p data-testid="picked">{picked.join(',')}</p>
    </>
  );
}

const picked = () => screen.getByTestId('picked').textContent!.split(',').filter(Boolean);
const pressed = () => screen.getAllByRole('button', { pressed: true });

describe('the first-habits step', () => {
  beforeEach(() => useHabits.getState().reset());
  afterEach(cleanup);

  it('says you can change these, marks three as Suggested, and "Pick for me" picks exactly those', () => {
    render(<Step goals={['selfcare']} />);
    expect(screen.getByRole('heading', { name: 'Pick 1–5 tiny habits' })).toBeInTheDocument();
    expect(screen.getByText('You can change these anytime.')).toBeInTheDocument();
    expect(screen.getAllByText('Suggested')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Plant 1 habit' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Pick for me' }));
    expect(picked()).toEqual(['t-water', 't-breathe', 't-outside']);
    for (const b of pressed()) expect(b).toHaveTextContent('Suggested');
    expect(screen.getByText('Picked 3 gentle tasks for you. Tap any to change it.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Plant 3 habits' })).toBeInTheDocument();
  });

  it('allows five, then says five is plenty (and a sixth never sneaks in)', () => {
    render(<Step goals={['selfcare']} />);
    for (const name of [/Take three slow breaths/, /Stretch for 2 minutes/, /Step outside/, /Eat something/]) fireEvent.click(screen.getByRole('button', { name }));
    expect(picked()).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Plant 5 habits' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Put on headphones/ }));
    expect(picked()).toHaveLength(5);
    expect(screen.getByText('Five is plenty to start. You can add more later.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Write your own' }));
    fireEvent.change(screen.getByLabelText('Or write your own'), { target: { value: 'Feed the cat' } });
    expect(screen.getByLabelText('Or write your own')).toHaveValue('');
  });

  it('"Show more" adds six ideas on three labelled shelves, once (nothing jumps back)', () => {
    render(<Step goals={['selfcare']} />);
    expect(screen.getAllByRole('button', { pressed: false }).length + pressed().length).toBe(6);
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
    // the button is gone, so keyboard focus moves to the first new idea
    expect(document.activeElement).toHaveTextContent('Eat breakfast');
    for (const shelf of ['Food & meds', 'Sensory & calm', 'Rest']) expect(screen.getByRole('region', { name: shelf })).toBeInTheDocument();
    const ideas = screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'));
    expect(ideas).toHaveLength(12);
    // meds are never assumed (D-169): they wait in the library, not in the suggestions
    expect(screen.queryByRole('button', { name: /Take my meds/ })).toBeNull();
    fireEvent.click(within(screen.getByRole('region', { name: 'Food & meds' })).getByRole('button', { name: /Pack a snack for later/ }));
    expect(picked()).toContain('t-snack');
  });

  it('"Start with a routine" opens the routines; one becomes the picks (untick any) and can be removed', () => {
    render(<Step goals={['selfcare']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start with a routine' }));
    const sheet = screen.getByRole('dialog', { name: 'Start with a routine' });
    for (const g of ['Every day', 'When you need it', 'Once a week']) expect(within(sheet).getByRole('region', { name: g })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: /^Wind-down/ }));
    const tasks = screen.getByRole('dialog', { name: 'Wind-down' });
    expect(within(tasks).getByRole('button', { name: 'All routines' })).toHaveFocus();
    fireEvent.click(within(tasks).getByRole('checkbox', { name: /Put my phone away/ }));
    fireEvent.click(within(tasks).getByRole('button', { name: 'Pick these 3 tasks' }));
    expect(picked()).toEqual(['r-wind-down/t-dim', 'r-wind-down/t-teeth', 'r-wind-down/t-bedside-water']);
    const block = screen.getByRole('region', { name: 'Wind-down routine' });
    expect(within(block).getAllByRole('button', { pressed: true })).toHaveLength(3);
    expect(screen.getByText('Wind-down: 3 tasks picked.')).toBeInTheDocument();
    // a routine task untick, then back on, stays the routine's (its time and days)
    fireEvent.click(within(block).getByRole('button', { name: /Dim the lights/ }));
    fireEvent.click(within(block).getByRole('button', { name: /Dim the lights/ }));
    expect(picked()).toContain('r-wind-down/t-dim');
    fireEvent.click(screen.getByRole('button', { name: 'Plant 3 habits' }));
    fireEvent.click(within(block).getByRole('button', { name: 'Remove routine' }));
    expect(screen.queryByRole('region', { name: 'Wind-down routine' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Start with a routine' })).toHaveFocus();
    expect(picked()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Pick at least one' })).toBeDisabled();
  });

  it('after Back, a routine already picked shows again, and planting keeps its time of day', () => {
    const picks = ['r-sensory/t-headphones', 'r-sensory/t-cold-water'];
    const onPlant = vi.fn();
    render(<Step goals={[]} initial={picks} onPlant={onPlant} />);
    expect(screen.getByRole('region', { name: 'Sensory reset routine' })).toBeInTheDocument();
    act(() => {
      plantFirstHabits({ picks, custom: '', replace: [] });
    });
    expect(useHabits.getState().habits.map((h) => [h.title, h.timeOfDay])).toEqual([
      ['Put on headphones for 5 minutes', 'anytime'],
      ['Run cold water over my wrists', 'anytime'],
    ]);
  });
});
