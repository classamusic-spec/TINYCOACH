import { describe, expect, it } from 'vitest';
import {
  breakDownTask,
  classify,
  COACH_RATE_LIMIT_PER_MINUTE,
  CRISIS_TEXT,
  DemoCoachProvider,
  detectCrisis,
  isRateLimited,
  respondDeterministic,
  suggestHabit,
  type CoachContext,
} from '@/game/services/coachService';
import { useHabits } from '@/stores/habitStore';
import { addSuggestedHabit } from '@/features/coach/coachActions';

const ctx: CoachContext = { habitsToday: 4, completedToday: 2, stageName: 'Sprout', petName: 'Mallow', hour: 10 };

describe('coach safety', () => {
  it.each([
    'I want to kill myself',
    'thinking about suicide lately',
    'I want to end my life',
    'i dont want to live anymore',
    'I keep hurting myself',
    'self-harm again',
    'I took an overdose',
    'I wish I were dead',
  ])('detects crisis language: %s', (msg) => {
    expect(detectCrisis(msg)).toBe(true);
    expect(classify(msg)).toBe('crisis');
  });

  it.each(['this deadline is killing me', 'help me clean my room', 'I died laughing', 'suggest a habit'])(
    'does not over-trigger on ordinary phrases: %s',
    (msg) => {
      expect(detectCrisis(msg)).toBe(false);
    },
  );

  it('responds with real-world resources and no monitoring promise', () => {
    const r = respondDeterministic('I want to end my life', ctx);
    expect(r.intent).toBe('crisis');
    expect(r.text).toBe(CRISIS_TEXT);
    expect(r.text).toContain('988');
    expect(r.text).toMatch(/can’t monitor emergencies/);
    expect(r.card).toEqual({ type: 'crisis' });
  });
});

describe('coach abilities', () => {
  it('breaks a task into 3–5 tiny steps', () => {
    const { task, steps } = breakDownTask('Can you help me clean my room?');
    expect(task.toLowerCase()).toContain('clean my room');
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(steps.length).toBeLessThanOrEqual(5);
    expect(steps).toContain('Put clothes away');
  });

  it('routes intents deterministically', () => {
    expect(classify('break down my essay')).toBe('breakdown');
    expect(classify('Help me clean my room')).toBe('breakdown');
    expect(classify('laundry')).toBe('breakdown');
    expect(classify('I keep putting off my taxes')).toBe('breakdown');
    expect(classify('suggest a habit for my room')).toBe('habit');
    expect(classify('I’m tired and need a break')).toBe('break');
    expect(classify('suggest a habit for sleep')).toBe('habit');
    expect(classify('how am I doing?')).toBe('progress');
    expect(classify('I am so tired')).toBe('break');
    expect(classify('hello')).toBe('greeting');
  });

  it('suggests a habit as a preview that only becomes real after confirmation', async () => {
    useHabits.getState().reset();
    const provider = new DemoCoachProvider();
    expect(provider.isDemo).toBe(true);
    const r = await provider.reply({ message: 'suggest a habit to help me sleep', context: ctx });
    expect(r.card?.type).toBe('habit');
    expect(useHabits.getState().habits).toHaveLength(0); // preview only
    if (r.card?.type !== 'habit') throw new Error('expected habit card');
    const habit = addSuggestedHabit(r.card.suggestion);
    expect(useHabits.getState().habits).toHaveLength(1);
    expect(habit.title).toBe(suggestHabit('sleep').title);
    expect(habit.size).toBe('tiny');
  });

  it('celebrates progress from counts only', () => {
    const r = respondDeterministic('how am I doing', ctx);
    expect(r.text).toContain('2 things');
    expect(r.card).toEqual({ type: 'progress', completedToday: 2, habitsToday: 4, stageName: 'Sprout' });
  });

  it('guards against message floods', () => {
    const now = 1_000_000;
    const recent = Array.from({ length: COACH_RATE_LIMIT_PER_MINUTE }, (_, i) => now - i * 1000);
    expect(isRateLimited(recent, now)).toBe(true);
    expect(isRateLimited(recent.map((t) => t - 70_000), now)).toBe(false);
  });
});
