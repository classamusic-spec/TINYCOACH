/**
 * Home's growth line after Prism: the next islet in days showed up (never days missed), "drifts close tonight" on the
 * day it's reached, and a calm line with no number once every islet is found. Before Prism nothing changes.
 *
 * Flavor pass (shell, calm by design): the always-on HUD shows no numbers — the growth bar carries them for screen
 * readers, and the badge's details sheet (HudDetails) says them in words. So these checks read the bar's label and
 * the details' rows instead of the HUD's old third line ("x/y days to … · Lv N").
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { HomeHud } from '@/features/home/HomeHud';
import { hudDetailRows } from '@/features/home/HudDetails';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));
const TODAY = '2026-12-03';

function hud(stage: number, showed: string[]) {
  useProgress.setState({ hatched: true, stage, showedUpDays: showed, xpTotal: 900 });
  render(
    <MemoryRouter>
      <HomeHud hour={10} />
    </MemoryRouter>,
  );
}

const detail = (stage: number, showed: string[], label: string) =>
  hudDetailRows({ stage, showedUpDays: showed, today: TODAY, xp: 900, dew: null }).find((r) => r.label === label)?.value;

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
    expect(screen.getByRole('progressbar', { name: 'Growth: 30 of 45 days showed up toward Prism Guardian' })).toBeInTheDocument();
    expect(detail(4, days(30, '2026-12-02'), 'Next form')).toBe('Prism Guardian, after 15 more days showed up');
    expect(detail(4, days(30, '2026-12-02'), 'Next islet')).toBeUndefined();
    expect(screen.queryByText(/islet/i)).toBeNull();
  });

  it('after Prism, shows the next islet in days you show up, with a bar from the last milestone', () => {
    hud(5, days(51, '2026-12-02'));
    expect(detail(5, days(51, '2026-12-02'), 'Next islet')).toBe('After 9 more days showed up');
    const bar = screen.getByRole('progressbar', { name: 'Growth: 51 of 60 days showed up toward the next islet' });
    expect(bar).toHaveAttribute('aria-valuenow', String(Math.round(((51 - 45) / 15) * 100)));
    expect(screen.queryByText(/days together/)).toBeNull();
  });

  it('on the day it is reached: on its way tonight, no number', () => {
    hud(5, days(60, '2026-12-03'));
    expect(detail(5, days(60, '2026-12-03'), 'Next islet')).toBe('It drifts close tonight');
    expect(screen.getByRole('progressbar', { name: 'A new islet drifts close tonight' })).toBeInTheDocument();
  });

  it('the next morning: counts toward the next one', () => {
    hud(5, days(61, '2026-12-02'));
    expect(detail(5, days(61, '2026-12-02'), 'Next islet')).toBe('After 14 more days showed up');
  });

  it('once every islet is found: a calm line with no number', () => {
    hud(5, days(150, '2026-12-02'));
    expect(detail(5, days(150, '2026-12-02'), 'Next islet')).toBe('Every islet is here');
    expect(screen.getByRole('progressbar', { name: 'Every islet found' })).toHaveAttribute('aria-valuenow', '100');
  });

  it('the HUD itself shows no numbers: no level, no "x/y days", no Dewdrops', () => {
    hud(4, days(30, '2026-12-02'));
    const card = document.body.textContent ?? '';
    expect(card).not.toMatch(/\d/);
    expect(screen.queryByText(/Lv /)).toBeNull();
    expect(screen.queryByLabelText(/Dewdrops/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Show growth details' })).toBeInTheDocument();
  });
});
