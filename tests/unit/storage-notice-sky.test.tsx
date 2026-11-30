/**
 * The storage notice (D-081) and the 2D companion on the static sky when the 3D world can't run (D-082).
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const mocks = vi.hoisted(() => ({
  status: 'ok' as 'ok' | 'memory' | 'full',
  retry: true,
  saved: 0,
  retries: 0,
}));

vi.mock('@/stores/safeStorage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/stores/safeStorage')>();
  return {
    ...actual,
    useStorageStatus: () => mocks.status,
    retryPendingWrites: () => {
      mocks.retries += 1;
      return mocks.retry;
    },
  };
});

vi.mock('@/features/safety/platform', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/safety/platform')>();
  return {
    ...actual,
    saveBackupFile: async () => {
      mocks.saved += 1;
      return { exportedAt: '2026-11-30T12:00:00.000Z' } as Awaited<ReturnType<typeof actual.saveBackupFile>>;
    },
  };
});

import { StorageNotice, __resetStorageNotice } from '@/features/safety/StorageNotice';
import { SkyCompanion, skyFraming } from '@/app/SkyCompanion';
import { StagePortrait } from '@/features/home/StagePortrait';
import { WorldSky } from '@/app/WorldSky';
import { useWorldStatus } from '@/app/worldStatus';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

afterEach(() => {
  cleanup();
  __resetStorageNotice();
  mocks.status = 'ok';
  mocks.retry = true;
  mocks.saved = 0;
  mocks.retries = 0;
});

describe('storage notice', () => {
  it('shows nothing while saving works', () => {
    render(<StorageNotice />);
    expect(screen.queryByTestId('storage-notice')).toBeNull();
  });

  it('blocked storage: says the garden lasts for this visit and saves a backup file', async () => {
    mocks.status = 'memory';
    render(<StorageNotice />);
    expect(screen.getByRole('status')).toHaveTextContent('This browser isn’t saving');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save a backup' }));
    });
    expect(mocks.saved).toBe(1);
  });

  it('full storage: "Try again" retries the held changes', () => {
    mocks.status = 'full';
    mocks.retry = false;
    render(<StorageNotice />);
    expect(screen.getByRole('status')).toHaveTextContent('Out of space on this device');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mocks.retries).toBe(1);
  });

  it('"Hide this note" holds until the status changes; Settings keeps it', () => {
    mocks.status = 'full';
    const { rerender } = render(<StorageNotice />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide this note' }));
    expect(screen.queryByTestId('storage-notice')).toBeNull();
    mocks.status = 'memory';
    rerender(<StorageNotice />);
    expect(screen.getByTestId('storage-notice')).toHaveAttribute('data-status', 'memory');
    cleanup();
    render(<StorageNotice dismissible={false} />);
    expect(screen.queryByRole('button', { name: 'Hide this note' })).toBeNull();
  });
});

describe('the companion without the 3D world', () => {
  const band = { top: 0.12, bottom: 0.6, left: 0, right: 1 };
  beforeEach(() => {
    useStage.setState({ view: 'home', band, cinematic: null, override: null, hatchArmed: false, hatchProgress: 0 });
    useProgress.setState({ hatched: true, stage: 2 });
    usePet.setState({ asleep: false, wokeAt: 0 });
    useProfile.setState({ petName: 'Mallow' });
    useSettings.setState({ motion: 'full', bedtimeHour: 22, wakeHour: 7 });
    useWorldStatus.setState({ failed: false });
  });

  it('stands on the sky only when the world failed (not while it loads)', () => {
    useWorldStatus.setState({ failed: false });
    const { unmount } = render(<WorldSky />, { wrapper: MemoryRouter });
    expect(screen.getByTestId('world-sky')).toHaveAttribute('data-world', 'loading');
    expect(screen.queryByTestId('sky-companion')).toBeNull();
    unmount();
    useWorldStatus.setState({ failed: true });
    render(<WorldSky />, { wrapper: MemoryRouter });
    expect(screen.getByTestId('sky-companion')).toHaveAttribute('data-stage', '2');
  });

  it('a pat is the same care as a tap on the 3D companion, and the head anchors the bubbles', () => {
    const seen: string[] = [];
    const off = gameEvents.on('care:done', (e) => seen.push(e.action));
    render(<SkyCompanion hour={12} />);
    const pet = screen.getByRole('button', { name: 'Pat Mallow' });
    const before = usePet.getState().lastCare.pat;
    fireEvent.click(pet);
    expect(seen).toEqual(['pat']);
    expect(usePet.getState().lastCare.pat).not.toBe(before);
    const ps = useStage.getState().petScreen;
    expect(ps.visible).toBe(true);
    expect(ps.x).toBeCloseTo(0.5, 2);
    expect(ps.y).toBeGreaterThan(band.top);
    expect(ps.y).toBeLessThan(band.bottom);
    off();
  });

  it('asleep: dozes, and a tap wakes it', () => {
    usePet.setState({ asleep: true });
    render(<SkyCompanion hour={12} />);
    const pet = screen.getByRole('button', { name: 'Wake Mallow' });
    expect(pet).toHaveAttribute('data-asleep', 'true');
    fireEvent.click(pet);
    expect(usePet.getState().asleep).toBe(false);
  });

  it('asleep, the drawn form closes its eyes (every form; the seed’s are always closed)', () => {
    for (const stage of [1, 2, 3, 4, 5]) {
      const awake = render(<StagePortrait stage={stage} size={100} />);
      const openEyes = awake.container.querySelectorAll('ellipse').length;
      awake.unmount();
      const asleep = render(<StagePortrait stage={stage} size={100} sleeping />);
      expect(asleep.container.querySelectorAll('ellipse').length, `stage ${stage}`).toBe(openEyes - 2);
      asleep.unmount();
    }
  });

  it('the seed: a tap is a breath toward hatching on the hatch step', () => {
    useProgress.setState({ hatched: false, stage: 0 });
    useStage.setState({ view: 'onboarding', hatchArmed: true, hatchProgress: 0 });
    render(<SkyCompanion hour={12} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tap the seed' }));
    expect(useStage.getState().hatchProgress).toBe(1);
  });

  it('reduced motion: holds still', () => {
    useSettings.setState({ motion: 'reduced' });
    const { container } = render(<SkyCompanion hour={12} />);
    expect(container.querySelector('.tc-sky-breathe, .tc-sky-doze, .tc-sky-boing, .tc-sky-charge')).toBeNull();
  });

  it('stands where the 3D camera frames the companion', () => {
    expect(skyFraming('home', band, true)).toEqual({ x: 0.5, y: band.top + (band.bottom - band.top) * 0.56, room: 0.48 });
    expect(skyFraming('garden', null, true)).toMatchObject({ x: 0.5, y: 0.3 });
    expect(skyFraming('garden', null, false)).toMatchObject({ x: 0.36, y: 0.48 });
  });
});
