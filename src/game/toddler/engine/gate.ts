/**
 * Parental gate — a user-interface protection (NOT a substitute for legally
 * required parental consent). Grown-ups press-and-hold, then answer an
 * arithmetic question written in words (pre-readers can't decode it) or enter
 * their 4-digit parent PIN.
 */
export const NUMBER_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
  'twenty',
] as const;

const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'] as const;

/** Spell out 0–199 for gate questions (pre-readers can't decode words). */
export function numberWords(n: number): string {
  if (n < 0 || n > 199 || !Number.isInteger(n)) throw new Error(`numberWords: ${n}`);
  if (n <= 20) return NUMBER_WORDS[n]!;
  if (n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o ? `${TENS[t]}-${NUMBER_WORDS[o]}` : TENS[t]!;
  }
  const rest = n % 100;
  return rest ? `one hundred ${numberWords(rest)}` : 'one hundred';
}

export interface GateChallenge {
  question: string;
  answer: number;
  /** How many digits the grown-up types on the keypad. */
  digits: number;
}

/**
 * Grown-up question: a times-table product written in words, typed on a keypad (always two digits).
 * Random tapping can't pass: one guess in ~90, and wrong answers send you back to the hold step.
 */
export function makeGateChallenge(rand: () => number = Math.random): GateChallenge {
  const a = 4 + Math.floor(rand() * 6); // 4..9
  const b = 4 + Math.floor(rand() * 6);
  const answer = a * b; // 16..81
  return { question: `What is ${NUMBER_WORDS[a]} times ${NUMBER_WORDS[b]}?`, answer, digits: String(answer).length };
}

/** Harder question before a forgotten PIN can be removed: a sum with a three-digit answer. */
export function makeResetChallenge(rand: () => number = Math.random): GateChallenge {
  const a = 55 + Math.floor(rand() * 45); // 55..99
  const b = 46 + Math.floor(rand() * 54); // 46..99 → 101..198
  const answer = a + b;
  return { question: `What is ${numberWords(a)} plus ${numberWords(b)}?`, answer, digits: 3 };
}

/* ---------- Lockout: three wrong answers (or PINs) lock the gate for a minute ---------- */
export const GATE_MAX_FAILS = 3;
export const GATE_LOCK_MS = 60_000;
const LOCK_KEY = 'tc.gate.lock';
interface LockState {
  fails: number;
  lockedUntil: number;
}
let memLock: LockState = { fails: 0, lockedUntil: 0 };

function readLock(): LockState {
  try {
    const raw = sessionStorage.getItem(LOCK_KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<LockState>;
      return { fails: Number(v.fails) || 0, lockedUntil: Number(v.lockedUntil) || 0 };
    }
  } catch {
    /* private mode */
  }
  return memLock;
}

function writeLock(v: LockState): void {
  memLock = v;
  try {
    sessionStorage.setItem(LOCK_KEY, JSON.stringify(v));
  } catch {
    /* private mode */
  }
}

export function gateLockRemaining(now = Date.now()): number {
  return Math.max(0, readLock().lockedUntil - now);
}

/** Count a wrong answer or PIN. Returns how long the gate is now locked for (0 = not locked). */
export function registerGateFailure(now = Date.now()): number {
  const st = readLock();
  if (st.lockedUntil > now) return st.lockedUntil - now;
  const fails = st.fails + 1;
  const next = fails >= GATE_MAX_FAILS ? { fails: 0, lockedUntil: now + GATE_LOCK_MS } : { fails, lockedUntil: 0 };
  writeLock(next);
  return Math.max(0, next.lockedUntil - now);
}

export function resetGateFailures(): void {
  writeLock({ fails: 0, lockedUntil: 0 });
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function makeSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function fnvFallback(input: string): string {
  // Only used when SubtleCrypto is unavailable (very old browsers / some test envs).
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let round = 0; round < 2000; round += 1) {
    for (let i = 0; i < input.length; i += 1) {
      h1 = Math.imul(h1 ^ input.charCodeAt(i), 16777619);
      h2 = Math.imul(h2 ^ (input.charCodeAt(i) + round), 2246822519);
    }
  }
  return `fnv:${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`;
}

/** Salted SHA-256 of the PIN. The PIN itself is never stored. */
export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `tiny-coach-parent:${salt}:${pin}`;
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (subtle && typeof TextEncoder !== 'undefined') {
    try {
      const digest = await subtle.digest('SHA-256', new TextEncoder().encode(input));
      return `sha256:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    } catch {
      /* fall through */
    }
  }
  return fnvFallback(input);
}

export async function verifyPin(pin: string, salt: string, expectedHash: string): Promise<boolean> {
  if (!isValidPin(pin)) return false;
  return (await hashPin(pin, salt)) === expectedHash;
}

/**
 * One-time "a grown-up just passed the gate" pass. The parent area uses it up on arrival, so pressing
 * Back during play later meets the gate again (it used to be a 10-minute window). Expires after a minute.
 */
let passUntil = 0;
export const PARENT_PASS_MS = 60_000;

export function markParentVerified(now = Date.now()): void {
  passUntil = now + PARENT_PASS_MS;
}

/** True once if a fresh pass exists; the pass is spent either way. */
export function consumeParentPass(now = Date.now()): boolean {
  const ok = now < passUntil;
  passUntil = 0;
  return ok;
}

export function isParentVerified(now = Date.now()): boolean {
  return now < passUntil;
}

export function clearParentVerified(): void {
  passUntil = 0;
}
