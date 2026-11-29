/** Regression (audit H1): Back from a legal document returns where you came from — no index ⇄ document loop. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, Route, Routes, useNavigate, type NavigateFunction } from 'react-router';
import LegalScreen from '@/features/legal/LegalScreen';

beforeAll(() => {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
});
afterEach(cleanup);

it('settings → index → terms → Back → index → Back → settings', async () => {
  window.history.replaceState(null, '', '/settings');
  let nav: NavigateFunction | null = null;
  const Grab = () => {
    nav = useNavigate();
    return null;
  };
  render(
    <BrowserRouter>
      <Grab />
      <Routes>
        <Route path="/settings" element={<p>SETTINGS</p>} />
        <Route path="/legal/:doc" element={<LegalScreen />} />
      </Routes>
    </BrowserRouter>,
  );
  act(() => nav!('/legal/index'));
  act(() => nav!('/legal/terms'));
  expect(window.location.pathname).toBe('/legal/terms');
  fireEvent.click(screen.getAllByRole('button', { name: /back/i })[0]!);
  await waitFor(() => expect(window.location.pathname).toBe('/legal/index'));
  fireEvent.click(screen.getAllByRole('button', { name: /back/i })[0]!);
  await waitFor(() => expect(screen.getByText('SETTINGS')).toBeTruthy());
});
