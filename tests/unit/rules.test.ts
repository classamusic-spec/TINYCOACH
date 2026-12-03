import { describe, expect, it } from 'vitest';
import { dueEvolution, evolutionProgress, stageForDays, STAGES } from '@/game/rules/evolution';
import { focusXp, levelForXp, levelProgress, FOCUS_XP_DAILY_CAP, FOCUS_XP_SESSION_CAP } from '@/game/rules/economy';
import { applyCare, decayedJoy, JOY_FLOOR, JOY_MAX } from '@/game/rules/care';
import { addDays, dateKey, diffDays, weekdayOfKey } from '@/utils/time';

describe('evolution rules (grow by showing up; arc batch: the year-long forms)', () => {
  it('has six stages with ascending day thresholds 0/3/30/120/300', () => {
    expect(STAGES.map((s) => s.id)).toEqual(['seed', 'sprout', 'budling', 'blossom', 'starbloom', 'prism']);
    expect(STAGES.slice(1).map((s) => s.minDays)).toEqual([0, 3, 30, 120, 300]);
  });

  it('maps days showed up to the highest qualifying hatched stage', () => {
    expect(stageForDays(0)).toBe(1);
    expect(stageForDays(2)).toBe(1);
    expect(stageForDays(3)).toBe(2);
    expect(stageForDays(29)).toBe(2);
    expect(stageForDays(30)).toBe(3);
    expect(stageForDays(119)).toBe(3);
    expect(stageForDays(120)).toBe(4);
    expect(stageForDays(299)).toBe(4);
    expect(stageForDays(300)).toBe(5);
    expect(stageForDays(400)).toBe(5);
  });

  it('queues evolutions one stage at a time and never regresses', () => {
    expect(dueEvolution(1, 2)).toBeNull();
    expect(dueEvolution(1, 3)).toBe(2);
    expect(dueEvolution(1, 900)).toBe(2); // one step at a time
    expect(dueEvolution(3, 1)).toBeNull(); // fewer days never pull a stage down
    expect(dueEvolution(0, 900)).toBeNull(); // the seed hatches via onboarding, not by days
    expect(dueEvolution(5, 999)).toBeNull();
  });

  it('reports progress toward the next form in days', () => {
    const p = evolutionProgress(3, 75);
    expect(p.next?.id).toBe('starbloom');
    expect(p.days).toBe(75);
    expect(p.daysNeeded).toBe(120);
    expect(p.ratio).toBeCloseTo(45 / 90);
    expect(evolutionProgress(5, 600).ratio).toBe(1);
  });
});

describe('economy rules', () => {
  it('levels every 50 XP', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(49)).toBe(1);
    expect(levelForXp(50)).toBe(2);
    expect(levelProgress(75)).toMatchObject({ level: 2, into: 25, ratio: 0.5 });
  });

  it('caps focus XP per session and per day', () => {
    expect(focusXp(1, 0)).toBe(0);
    expect(focusXp(10, 0)).toBe(10);
    expect(focusXp(60, 0)).toBe(FOCUS_XP_SESSION_CAP);
    expect(focusXp(25, FOCUS_XP_DAILY_CAP - 5)).toBe(5);
    expect(focusXp(25, FOCUS_XP_DAILY_CAP)).toBe(0);
  });
});

describe('care rules (no punishment)', () => {
  it('never decays joy below the content floor', () => {
    const now = Date.now();
    expect(decayedJoy(5, now - 1000 * 3_600_000, now)).toBe(JOY_FLOOR);
    expect(decayedJoy(1, now - 10 * 3_600_000, now)).toBe(JOY_FLOOR);
  });

  it('rewards care once per cooldown but always allows the interaction', () => {
    const now = Date.now();
    const first = applyCare(3, now, undefined, 'water', now);
    expect(first.rewarded).toBe(true);
    expect(first.joy).toBe(4);
    const again = applyCare(first.joy, now, now, 'water', now + 60_000);
    expect(again.rewarded).toBe(false);
    expect(again.joy).toBeCloseTo(4, 1); // only the gentle time decay applies
    const capped = applyCare(JOY_MAX, now, undefined, 'play', now);
    expect(capped.joy).toBe(JOY_MAX);
  });
});

describe('time helpers', () => {
  it('computes the local day in the user timezone', () => {
    const instant = new Date('2026-03-01T03:30:00Z');
    expect(dateKey(instant, 'UTC')).toBe('2026-03-01');
    expect(dateKey(instant, 'America/Los_Angeles')).toBe('2026-02-28');
    expect(dateKey(instant, 'Asia/Tokyo')).toBe('2026-03-01');
  });

  it('honors a custom day-start hour for night owls', () => {
    const lateNight = new Date('2026-03-02T01:30:00Z');
    expect(dateKey(lateNight, 'UTC', 0)).toBe('2026-03-02');
    expect(dateKey(lateNight, 'UTC', 4)).toBe('2026-03-01');
  });

  it('does calendar math on keys', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(diffDays('2026-03-10', '2026-03-01')).toBe(9);
    expect(weekdayOfKey('2026-11-28')).toBe(6); // Saturday
  });
});
