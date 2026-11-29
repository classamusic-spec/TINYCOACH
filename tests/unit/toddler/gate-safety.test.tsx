/**
 * Regression tests for the parental gate (audit F13, F27):
 * - random tapping can't get a toddler past the gate, and wrong answers lock it;
 * - "Forgot PIN?" never lets anyone straight through;
 * - starting play from the parent dashboard and pressing Back meets the gate again.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate, type NavigateFunction } from 'react-router';
import { ParentGate } from '@/game/toddler/controls/ParentGate';
import ParentArea from '@/features/parent/ParentArea';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import {
  GATE_LOCK_MS,
  NUMBER_WORDS,
  clearParentVerified,
  consumeParentPass,
  gateLockRemaining,
  hashPin,
  makeGateChallenge,
  makeResetChallenge,
  makeSalt,
  markParentVerified,
  numberWords,
  registerGateFailure,
  resetGateFailures,
} from '@/game/toddler/engine/gate';
import { useProfile } from '@/stores/profileStore';

function seededRandom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const answerOf = (q: string): number => {
  const times = /What is (\w+) times (\w+)\?/.exec(q);
  if (times) return NUMBER_WORDS.indexOf(times[1] as never) * NUMBER_WORDS.indexOf(times[2] as never);
  throw new Error(`unexpected question: ${q}`);
};

function hold() {
  fireEvent.pointerDown(screen.getByRole('button', { name: /Press and hold/ }), { pointerId: 1 });
  act(() => {
    vi.advanceTimersByTime(2200);
  });
}

function typeDigits(value: string, keypad: RegExp = /Answer keypad/) {
  const pad = screen.getByRole('group', { name: keypad });
  for (const d of value) fireEvent.click([...pad.querySelectorAll('button')].find((b) => b.textContent === d)!);
}

beforeAll(() => {
  (Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetGateFailures();
  clearParentVerified();
  useLittleSprouts.getState().deleteAll();
  useProfile.setState({ onboarded: true });
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('gate questions', () => {
  it('spells numbers in words and the reset question always has a three-digit answer', () => {
    expect(numberWords(42)).toBe('forty-two');
    expect(numberWords(118)).toBe('one hundred eighteen');
    for (let seed = 1; seed < 200; seed += 1) {
      const r = makeResetChallenge(seededRandom(seed));
      expect(r.question).not.toMatch(/\d/);
      expect(r.answer).toBeGreaterThanOrEqual(100);
      expect(r.digits).toBe(3);
      const g = makeGateChallenge(seededRandom(seed));
      expect(g.answer).toBeGreaterThanOrEqual(16);
      expect(String(g.answer)).toHaveLength(2);
    }
  });

  it('locks for a minute after three wrong answers', () => {
    const now = Date.now();
    expect(registerGateFailure(now)).toBe(0);
    expect(registerGateFailure(now)).toBe(0);
    expect(registerGateFailure(now)).toBe(GATE_LOCK_MS);
    expect(gateLockRemaining(now + 1000)).toBe(GATE_LOCK_MS - 1000);
    expect(gateLockRemaining(now + GATE_LOCK_MS)).toBe(0);
  });

  it('a parent pass is good for one arrival only', () => {
    markParentVerified();
    expect(consumeParentPass()).toBe(true);
    expect(consumeParentPass()).toBe(false);
  });
});

describe('F13: random tapping no longer passes the gate', () => {
  it('a toddler mashing the keypad never gets through and the gate locks', () => {
    const onPass = vi.fn();
    render(<ParentGate open variant="page" onPass={onPass} />);
    const rand = seededRandom(7);
    let holds = 0;
    for (let round = 0; round < 3; round += 1) {
      hold();
      holds += 1;
      // Two random digits. A real 1-in-100 lucky guess would pass (that's the gate working), so the test
      // steers any accidental match off the answer: with only ~20 possible products it otherwise flaked.
      const answer = answerOf(screen.getByText(/What is/).textContent!);
      let guess = Math.floor(rand() * 100);
      if (guess === answer) guess = (guess + 1) % 100;
      typeDigits(String(guess).padStart(2, '0'));
      if (screen.queryByText(/Too many tries/)) break;
    }
    expect(onPass).not.toHaveBeenCalled();
    expect(screen.getByText(/Too many tries/)).toBeTruthy();
    expect(holds).toBe(3);
    expect(screen.queryByRole('button', { name: /Press and hold/ })).toBeNull();
  });

  it('a grown-up who knows the answer passes', () => {
    const onPass = vi.fn();
    render(<ParentGate open variant="page" onPass={onPass} />);
    hold();
    typeDigits(String(answerOf(screen.getByText(/What is/).textContent!)));
    expect(onPass).toHaveBeenCalledTimes(1);
  });

  it('"Forgot PIN?" is hidden at first and never lets anyone straight through', async () => {
    vi.useRealTimers();
    const salt = makeSalt();
    useLittleSprouts.getState().setPin(await hashPin('4821', salt), salt);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const onPass = vi.fn();
    render(<ParentGate open variant="page" onPass={onPass} />);
    hold();
    expect(screen.getByText(/Enter your parent PIN/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Forgot PIN/ })).toBeNull();
    for (const wrong of ['1111', '2222']) {
      typeDigits(wrong, /PIN keypad/);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(50);
      });
    }
    fireEvent.click(screen.getByRole('button', { name: /Forgot PIN/ }));
    // answer the harder reset question correctly
    const q = screen.getByText(/What is/).textContent!;
    const [, a, b] = /What is (.+) plus (.+)\?/.exec(q)!;
    const toNum = (w: string) => Array.from({ length: 200 }, (_, i) => i).find((i) => numberWords(i) === w)!;
    typeDigits(String(toNum(a!) + toNum(b!)));
    expect(useLittleSprouts.getState().parent.pinHash).toBeNull();
    // …but that alone does not pass the gate: one more normal question first
    expect(onPass).not.toHaveBeenCalled();
    expect(screen.getByText(/What is \w+ times \w+\?/)).toBeTruthy();
  });
});

describe('F27: Back during play meets the gate again', () => {
  it('Start Little Sprouts → Back → the gate, not the dashboard', () => {
    let nav: NavigateFunction | null = null;
    const Grab = () => {
      nav = useNavigate();
      return null;
    };
    render(
      <MemoryRouter initialEntries={['/settings', '/parent']} initialIndex={1}>
        <Grab />
        <Routes>
          <Route path="/settings" element={<p>SETTINGS</p>} />
          <Route path="/parent/*" element={<ParentArea />} />
          <Route path="/little-sprouts/*" element={<p>CHILD MODE</p>} />
        </Routes>
      </MemoryRouter>,
    );
    hold();
    typeDigits(String(answerOf(screen.getByText(/What is/).textContent!)));
    fireEvent.click(screen.getByRole('button', { name: /Start Little Sprouts/ }));
    expect(screen.getByText('CHILD MODE')).toBeTruthy();
    expect(useLittleSprouts.getState().session.active).toBe(true);
    // The child presses Back: the dashboard was replaced, so they land before it — and /parent again shows the gate.
    act(() => nav!(-1));
    expect(screen.queryAllByRole('button', { name: /Start Little Sprouts/ })).toHaveLength(0);
    act(() => nav!('/parent'));
    expect(screen.getByRole('button', { name: /Press and hold/ })).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: /Start Little Sprouts/ })).toHaveLength(0);
  });
});
