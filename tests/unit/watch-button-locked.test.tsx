/**
 * Watch mode's button (flavor pass, watch track) before Watch mode is part of the app for this person (the shell
 * track's day-two unlock): no button, and nothing of Watch mode is fetched. If something starts Watch mode anyway, the
 * layer still comes, so the interface never stays hidden with no way back.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers } from '@/design-system/layers';
import { useStage } from '@/game/scene/stageStore';
import { WatchButton } from '@/features/watch/WatchButton';
import { setWatching } from '@/features/watch/watchStore';

vi.mock('@/features/disclosure/unlocks', () => ({ isUnlocked: () => false, useUnlocked: () => false }));

describe('the Watch button before it is unlocked', () => {
  afterEach(() => {
    cleanup();
    setWatching(false);
    __resetLayers();
  });

  it('shows no button and fetches nothing, but a Watch mode started elsewhere still gets its layer', async () => {
    useStage.setState({ view: 'home', cinematic: null });
    render(
      <MemoryRouter>
        <WatchButton />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: 'Watch the island' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Watch mode' })).toBeNull();
    act(() => setWatching(true));
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Watch mode' })).toBeInTheDocument(), { timeout: 8000 });
    act(() => setWatching(false));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Watch mode' })).toBeNull());
  });
});
