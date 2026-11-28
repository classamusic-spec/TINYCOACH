/**
 * Little Sprouts on-device storage abstraction.
 *
 * Child progress is local-first and lives ONLY under the `tc.littleSprouts.`
 * namespace. This adapter refuses any other key so child mode can never read
 * or write adult data (moods, habits, coach chats) by accident, and falls
 * back to in-memory storage when the browser blocks localStorage (private
 * windows), so play never breaks.
 */
import type { StateStorage } from 'zustand/middleware';

export const LITTLE_SPROUTS_PREFIX = 'tc.littleSprouts.';
export const LITTLE_SPROUTS_STORE_KEY = 'tc.littleSprouts.v1';

const memory = new Map<string, string>();

export class NamespaceError extends Error {
  constructor(key: string) {
    super(`Little Sprouts storage refuses key outside its namespace: "${key}"`);
    this.name = 'NamespaceError';
  }
}

export function assertLittleSproutsKey(key: string): void {
  if (!key.startsWith(LITTLE_SPROUTS_PREFIX)) throw new NamespaceError(key);
}

function backing(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export const littleSproutsStorage: StateStorage = {
  getItem(name) {
    assertLittleSproutsKey(name);
    const s = backing();
    try {
      return s ? s.getItem(name) : (memory.get(name) ?? null);
    } catch {
      return memory.get(name) ?? null;
    }
  },
  setItem(name, value) {
    assertLittleSproutsKey(name);
    const s = backing();
    try {
      if (s) s.setItem(name, value);
      else memory.set(name, value);
    } catch {
      memory.set(name, value);
    }
  },
  removeItem(name) {
    assertLittleSproutsKey(name);
    memory.delete(name);
    try {
      backing()?.removeItem(name);
    } catch {
      /* storage blocked — memory copy already removed */
    }
  },
};

/** Keys currently held by Little Sprouts (for the parent privacy panel). */
export function listLittleSproutsKeys(): string[] {
  const keys = new Set<string>([...memory.keys()].filter((k) => k.startsWith(LITTLE_SPROUTS_PREFIX)));
  const s = backing();
  if (s) {
    try {
      for (let i = 0; i < s.length; i += 1) {
        const k = s.key(i);
        if (k && k.startsWith(LITTLE_SPROUTS_PREFIX)) keys.add(k);
      }
    } catch {
      /* ignore */
    }
  }
  return [...keys];
}

/** Deletes every Little Sprouts key and nothing else. Returns the count removed. */
export function clearLittleSproutsStorage(): number {
  const keys = listLittleSproutsKeys();
  for (const k of keys) littleSproutsStorage.removeItem(k);
  return keys.length;
}
