import { describe, expect, it } from 'vitest';
import { companionAsleep, isBedtime, WAKE_GRACE_MS } from '@/game/rules/care';

describe('bedtime naps', () => {
  it('follow the bedtime window, including windows that wrap past midnight', () => {
    // 22:00 → 07:00
    expect(isBedtime(21, 22, 7)).toBe(false);
    expect(isBedtime(22, 22, 7)).toBe(true);
    expect(isBedtime(3, 22, 7)).toBe(true);
    expect(isBedtime(7, 22, 7)).toBe(false);
    // an afternoon nap window that doesn't wrap: 13:00 → 15:00
    expect(isBedtime(14, 13, 15)).toBe(true);
    expect(isBedtime(15, 13, 15)).toBe(false);
    // same hour = no window
    expect(isBedtime(10, 10, 10)).toBe(false);
  });

  it('give one answer for the scene and the UI: tucked in, or napping through bedtime unless just woken', () => {
    const sleep = { bedtimeHour: 22, wakeHour: 7 };
    const now = 1_000_000_000;
    // evening before bedtime: awake (it used to nap from ~19:00 because the sky was dark)
    expect(companionAsleep({ asleep: false, wokeAt: 0 }, sleep, 19.6, now)).toBe(false);
    // bedtime: napping
    expect(companionAsleep({ asleep: false, wokeAt: 0 }, sleep, 23, now)).toBe(true);
    // woken a moment ago: stays up for the grace period, then naps again
    expect(companionAsleep({ asleep: false, wokeAt: now - 60_000 }, sleep, 23, now)).toBe(false);
    expect(companionAsleep({ asleep: false, wokeAt: now - WAKE_GRACE_MS - 1 }, sleep, 23, now)).toBe(true);
    // tucked in: asleep at any hour
    expect(companionAsleep({ asleep: true, wokeAt: now }, sleep, 12, now)).toBe(true);
  });
});
