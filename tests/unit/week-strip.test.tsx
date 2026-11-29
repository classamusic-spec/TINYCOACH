/**
 * The Today sheet's Week in bloom strip: Monday first, a flower for each day showed up this week, and the same
 * quiet dot for every other day (past or future), so nothing reads as "missed".
 */
import { cleanup, render, screen } from '@testing-library/react';
import { WeekStrip } from '@/features/home/WeekStrip';
import { weekBloom, weekIndexOf, weekStartOf } from '@/game/rules/week';
import { useProgress } from '@/stores/progressStore';

afterEach(cleanup);

describe('week rules', () => {
  it('weeks start on Monday and never bloom in the future', () => {
    expect(weekStartOf('2026-11-29')).toBe('2026-11-23'); // a Sunday belongs to the week that began Monday
    expect(weekStartOf('2026-11-30')).toBe('2026-11-30');
    expect(weekIndexOf('2026-11-30')).toBe(0);
    expect(weekIndexOf('2026-11-29')).toBe(6);
    expect(weekBloom('2026-11-25', ['2026-11-22', '2026-11-23', '2026-11-25', '2026-11-27'])).toEqual([true, false, true, false, false, false, false]);
  });
});

describe('WeekStrip', () => {
  it('shows a flower for each day showed up and the same dot for every other day', () => {
    useProgress.setState({ showedUpDays: ['2026-11-23', '2026-11-25', '2026-11-26'] });
    render(<WeekStrip today="2026-11-26" />);
    const strip = screen.getByTestId('week-strip');
    const spots = [...strip.querySelectorAll('[data-bloom]')].map((n) => n.getAttribute('data-bloom'));
    expect(spots).toEqual(['yes', 'no', 'yes', 'yes', 'no', 'no', 'no']);
    // a past empty day (Tuesday) looks exactly like a future one (Friday)
    const [, tue, , , fri] = [...strip.querySelectorAll('[data-bloom]')];
    expect(tue!.innerHTML.replace(/ring[^ "]*/g, '')).toBe(fri!.innerHTML.replace(/ring[^ "]*/g, ''));
    expect(strip.getAttribute('aria-label')).toBe('Week in bloom: 3 flowers this week');
  });

  it('starts fresh on Monday', () => {
    useProgress.setState({ showedUpDays: ['2026-11-23', '2026-11-24', '2026-11-29'] });
    render(<WeekStrip today="2026-11-30" />);
    expect(screen.getByTestId('week-strip').getAttribute('aria-label')).toBe('Week in bloom: 0 flowers this week');
  });
});
