/**
 * Regressions (audit F14 + H3): a leftover onboarding draft can't pre-tick the Terms box, and a deep link
 * past the welcome card can't skip the Terms.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import OnboardingFlow from '@/features/onboarding/OnboardingFlow';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  window.scrollTo = (() => {}) as typeof window.scrollTo;
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useProfile.getState().reset?.();
  useProfile.setState({ onboarded: false, consents: [] });
  useProgress.getState().reset();
});
afterEach(cleanup);

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/welcome/*" element={<OnboardingFlow />} />
      </Routes>
    </MemoryRouter>,
  );

it('an old draft never restores the Terms tick', () => {
  sessionStorage.setItem('tc.onboarding.draft', JSON.stringify({ displayName: 'Xavi', name: 'Mochi', accepted: true }));
  renderAt('/welcome?step=welcome');
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  expect((screen.getByRole('button', { name: 'Begin' }) as HTMLButtonElement).disabled).toBe(true);
});

it('a deep link to the hatch step without consent lands on the welcome card', async () => {
  renderAt('/welcome?step=hatch');
  expect(await screen.findByRole('checkbox')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tap the seed' })).toBeNull();
});
