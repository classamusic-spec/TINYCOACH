/**
 * Onboarding regressions:
 * - audit F14 + H3: a leftover draft can't pre-tick the Terms box, and a deep link past the welcome card can't skip it;
 * - first-run polish: Begin before ticking nudges instead of sitting dead; the Terms open in a sheet so the tick
 *   survives; Enter names the companion; long names greet by first name; the Experience step offers the two styles
 *   only (Little Sprouts was retired, D-0xx); habit picks read "Morning · 1 min"; "Tap instead" counts a breath.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import OnboardingFlow from '@/features/onboarding/OnboardingFlow';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useStage } from '@/game/scene/stageStore';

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

function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname + loc.search}</div>;
}

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/welcome/*" element={<OnboardingFlow />} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );

const consent = () => {
  useProfile.getState().recordConsent('terms', true);
  useProfile.getState().recordConsent('privacy', true);
};

it('an old draft never restores the Terms tick', () => {
  sessionStorage.setItem('tc.onboarding.draft', JSON.stringify({ displayName: 'Xavi', name: 'Mochi', accepted: true }));
  renderAt('/welcome?step=welcome');
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  expect(screen.getByRole('button', { name: 'Begin' })).toHaveAttribute('aria-disabled', 'true');
});

it('a deep link to the hatch step without consent lands on the welcome card', async () => {
  renderAt('/welcome?step=hatch');
  expect(await screen.findByRole('checkbox')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Hold to breathe in' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Tap instead' })).toBeNull();
});

it('tapping Begin before ticking nudges with a hint and stays on the welcome card', () => {
  renderAt('/welcome?step=welcome');
  fireEvent.click(screen.getByRole('button', { name: 'Begin' }));
  expect(screen.getByText('Tick the box first, then tap Begin.')).toBeInTheDocument();
  expect(screen.getByTestId('where')).toHaveTextContent('/welcome?step=welcome');
  expect(useProfile.getState().consents).toHaveLength(0);
  // Ticking clears the hint, and Begin moves on.
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.queryByText('Tick the box first, then tap Begin.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Begin' }));
  expect(screen.getByTestId('where')).toHaveTextContent('/welcome?step=you');
  expect(useProfile.getState().consents.some((c) => c.key === 'terms' && c.granted)).toBe(true);
});

it('the Terms open in a sheet inside onboarding, and the tick survives reading them', async () => {
  renderAt('/welcome?step=welcome');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Terms' }));
  const sheet = await screen.findByRole('dialog', { name: 'Terms of Service' });
  expect(within(sheet).getByRole('heading', { name: 'Agreement' })).toBeInTheDocument();
  expect(screen.getByTestId('where')).toHaveTextContent('/welcome?step=welcome');
  // A link to another legal page switches the sheet instead of leaving onboarding.
  fireEvent.click(within(sheet).getByRole('link', { name: 'Wellness Disclaimer' }));
  expect(await screen.findByRole('dialog', { name: 'Wellness Disclaimer' })).toBeInTheDocument();
  expect(screen.getByTestId('where')).toHaveTextContent('/welcome?step=welcome');
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
});

it('Enter on the name step names the companion and moves on to hatching', async () => {
  consent();
  const user = userEvent.setup();
  renderAt('/welcome?step=name');
  await user.type(screen.getByLabelText('Companion name'), 'Mochi{Enter}');
  expect(useProfile.getState().petName).toBe('Mochi');
  expect(screen.getByTestId('where')).toHaveTextContent('/welcome?step=hatch');
});

it('an empty name says hello to Mallow', () => {
  consent();
  renderAt('/welcome?step=name');
  expect(screen.getByRole('button', { name: 'Hello, Mallow!' })).toBeInTheDocument();
});

it('long names greet by first name only', async () => {
  consent();
  const user = userEvent.setup();
  renderAt('/welcome?step=you');
  await user.type(screen.getByLabelText('Your name'), 'Bartholomew Alexandria');
  expect(screen.getByRole('button', { name: 'Nice to meet you, Bartholomew!' })).toBeInTheDocument();
});

it('the Experience step offers the two styles only: no Little Sprouts switch (retired, D-0xx)', () => {
  consent();
  renderAt('/welcome?step=experience');
  const group = screen.getByRole('radiogroup', { name: 'How should it feel?' });
  expect(within(group).getAllByRole('radio')).toHaveLength(2);
  expect(screen.queryByRole('switch', { name: /Little Sprouts/ })).toBeNull();
  expect(document.body).not.toHaveTextContent(/Little Sprouts|my child/i);
  expect(group).toHaveTextContent('One thing at a time, with bigger buttons. Switch any time.');
  expect(document.body).not.toHaveTextContent(/diagnosis|cosy/i);
});

it('habit picks say when and how long, not XP', () => {
  consent();
  useProfile.setState({ goals: ['selfcare'] });
  renderAt('/welcome?step=habits');
  // tasks batch: up to five first habits, and the copy says they can change
  expect(screen.getByRole('heading', { name: 'Pick 1–5 tiny habits' })).toBeInTheDocument();
  expect(screen.getByText('You can change these anytime.')).toBeInTheDocument();
  const water = screen.getByRole('button', { name: /Drink a glass of water/ });
  expect(water).toHaveTextContent('Morning · 1 min');
  expect(water).not.toHaveTextContent(/XP/);
});

it('the hatch step offers a hold ring and "Tap instead"; each tap is one breath, announced politely', () => {
  consent();
  renderAt('/welcome?step=hatch');
  expect(screen.getByRole('heading', { name: 'Help your seed sprout' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Hold to breathe in' })).toBeInTheDocument();
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Tap instead' }));
  });
  expect(useStage.getState().hatchProgress).toBe(1);
  expect(screen.getByRole('status')).toHaveTextContent('1 of 3 breaths');
});

it('the ring counts an assistive-tech click as a breath, but a mouse click is just a (too short) hold', () => {
  consent();
  renderAt('/welcome?step=hatch');
  const ring = screen.getByRole('button', { name: 'Hold to breathe in' });
  act(() => {
    fireEvent.click(ring, { detail: 1 }); // a pointer click: the hold logic owns it
  });
  expect(useStage.getState().hatchProgress).toBe(0);
  act(() => {
    fireEvent.click(ring, { detail: 0 }); // TalkBack / switch access: no pointer behind it
  });
  expect(useStage.getState().hatchProgress).toBe(1);
});
