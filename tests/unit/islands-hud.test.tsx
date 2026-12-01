/**
 * Home's growth line after Prism: the next islet in days showed up (never days missed), "drifts close tonight" on the
 * day it's reached, and a calm line with no number once every islet is found. Before Prism nothing changes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { HomeHud } from '@/features/home/HomeHud';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));

function hud(stage: number, showed: string[]) {
  useProgress.setState({ hatched: true, stage, showedUpDays: showed, xpTotal: 900 });
  render(
    <MemoryRouter>
      <HomeHud hour={10} />
    </MemoryRouter>,
  );
}

describe('HUD growth line', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    // Thursday 3 Dec 2026, 10:00 in UTC (the settings follow the device's zone: UTC in tests)
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    useSettings.setState({ dayStartHour: 0 });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('before Prism, still shows the next form', () => {
    hud(4, days(30, '2026-12-02'));
    expect(screen.getByText(/30\/45 days to Prism Guardian/)).toBeInTheDocument();
    expect(screen.queryByText(/islet/i)).toBeNull();
  });

  it('after Prism, shows the next islet in days you show up, with a bar from the last milestone', () => {
    hud(5, days(51, '2026-12-02'));
    expect(screen.getByText(/^Next islet in 9 days · Lv \d+$/)).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Growth: 51 of 60 days showed up toward the next islet' });
    expect(bar).toHaveAttribute('aria-valuenow', String(Math.round(((51 - 45) / 15) * 100)));
    expect(screen.queryByText(/days together/)).toBeNull();
  });

  it('on the day it is reached: on its way tonight, no number', () => {
    hud(5, days(60, '2026-12-03'));
    expect(screen.getByText(/^An islet drifts close tonight · Lv \d+$/)).toBeInTheDocument();
  });

  it('the next morning: counts toward the next one', () => {
    hud(5, days(61, '2026-12-02'));
    expect(screen.getByText(/^Next islet in 14 days/)).toBeInTheDocument();
  });

  it('once every islet is found: a calm line with no number', () => {
    hud(5, days(150, '2026-12-02'));
    expect(screen.getByText(/^Every islet found · Lv \d+$/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Every islet found' })).toHaveAttribute('aria-valuenow', '100');
  });
});
