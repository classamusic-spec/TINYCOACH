/** Regression (audit F10): a fast double tap on "Unlock" charges Dewdrops exactly once. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useProgress } from '@/stores/progressStore';
import { usePet } from '@/stores/petStore';
import { gameEvents } from '@/game/core/events';
import GardenScreen from '@/features/garden/GardenScreen';

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
});
beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useProgress.getState().reset();
  usePet.getState().reset?.();
  usePet.setState({ owned: ['env-meadow', 'decor-lanterns'], equippedHat: null });
});
afterEach(cleanup);

// (journal track: the Garden is the Island screen; its Wardrobe lives at /island/wardrobe and loads in its own chunk)
it('second tap on the closing dialog does not charge again', async () => {
  useProgress.setState({ dew: 100 });
  render(
    <MemoryRouter initialEntries={['/island/wardrobe']}>
      <GardenScreen />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /Ribbon bow/ }, { timeout: 5000 }));
  const unlock = screen.getByRole('button', { name: /Unlock for 25/ });
  fireEvent.click(unlock);
  for (const b of screen.queryAllByRole('button', { name: /Unlock for 25/ })) fireEvent.click(b);
  fireEvent.click(unlock);
  const purchases = useProgress.getState().history.filter((h) => h.reason === 'purchase').length;
  expect(useProgress.getState().dew).toBe(75);
  expect(purchases).toBe(1);
  expect(usePet.getState().owned).toContain('hat-bow');
});
