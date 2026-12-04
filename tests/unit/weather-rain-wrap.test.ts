/**
 * The rain's fall wraps without a seam (b7 audit): at RAIN_WRAP every drop, whatever its speed step, has fallen a whole
 * number of spans, so nothing jumps when the value wraps (a wrap at 1000 moved the whole field every ~161 s).
 */
import { describe, expect, it } from 'vitest';
import { RAIN_SPAN, RAIN_SPEED_STEPS, RAIN_WRAP, rainDropSpeed } from '@/game/world/weatherWorld';

describe('the rain wraps seamlessly', () => {
  it('every speed step falls a whole number of spans by the wrap', () => {
    for (let j = 0; j < RAIN_SPEED_STEPS; j += 1) {
      const fallen = RAIN_WRAP * rainDropSpeed(j);
      const off = ((fallen % RAIN_SPAN) + RAIN_SPAN) % RAIN_SPAN;
      expect(Math.min(off, RAIN_SPAN - off), `step ${j}`).toBeLessThan(1e-6);
    }
    // the speeds still spread from 0.85 to just under 1.15, as before
    expect(rainDropSpeed(0)).toBeCloseTo(0.85, 6);
    expect(rainDropSpeed(RAIN_SPEED_STEPS - 1)).toBeGreaterThan(1.12);
  });
});
