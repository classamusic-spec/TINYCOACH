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

export interface GateChallenge {
  question: string;
  answer: number;
  options: number[];
}

export function makeGateChallenge(rand: () => number = Math.random): GateChallenge {
  const a = 3 + Math.floor(rand() * 7); // 3..9
  const b = 3 + Math.floor(rand() * 7);
  const answer = a + b; // 6..18
  const opts = new Set<number>([answer]);
  const deltas = [-3, -2, -1, 1, 2, 3, 4];
  let guard = 0;
  while (opts.size < 4 && guard < 50) {
    const d = deltas[Math.floor(rand() * deltas.length)]!;
    const v = answer + d;
    if (v > 0 && v <= 20) opts.add(v);
    guard += 1;
  }
  for (let v = answer + 5; opts.size < 4; v += 1) opts.add(v);
  const options = [...opts];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return { question: `What is ${NUMBER_WORDS[a]} plus ${NUMBER_WORDS[b]}?`, answer, options };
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

/** In-memory "grown-up recently verified" window so parents aren't re-gated on every screen. */
let unlockedUntil = 0;
export const PARENT_UNLOCK_MS = 10 * 60_000;

export function markParentVerified(now = Date.now()): void {
  unlockedUntil = now + PARENT_UNLOCK_MS;
}

export function isParentVerified(now = Date.now()): boolean {
  return now < unlockedUntil;
}

export function clearParentVerified(): void {
  unlockedUntil = 0;
}
