/** b10, Mallow's house (rules/house.ts): where it sleeps — outside until the person chooses, inside only while asleep. */
import { describe, expect, it } from 'vitest';
import { sleepPlaceOf, sleepsInside, SLEEP_PLACES } from '@/game/rules/house';

describe('where Mallow sleeps', () => {
  it('sleeps outside until the person chooses inside', () => {
    expect(sleepPlaceOf(undefined)).toBe('outside');
    expect(sleepPlaceOf(null)).toBe('outside');
    expect(sleepPlaceOf('inside')).toBe('inside');
    expect(SLEEP_PLACES).toEqual(['outside', 'inside']);
  });
  it('is inside only while it sleeps and the person chose inside', () => {
    expect(sleepsInside(true, 'inside')).toBe(true);
    expect(sleepsInside(false, 'inside')).toBe(false);
    expect(sleepsInside(true, 'outside')).toBe(false);
    expect(sleepsInside(true, undefined)).toBe(false);
  });
});
