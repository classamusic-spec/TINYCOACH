/**
 * Shape checks for saved data (data audit 2026-11-30). Every persisted store turns whatever it finds in storage (an
 * old version, a hand-edited file, a damaged backup) into a well-formed state in one place: its `normalize…`
 * function, run by the store's persist `merge` and by the backup trial-load (stores/persistRegistry.ts). Wrong
 * types fall back to defaults, unknown fields are dropped, lists keep only well-formed items. Never throws.
 */
import type { DateKey } from '@/utils/time';

export type Rec = Record<string, unknown>;

export const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
export const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The record itself, or an empty one. */
export const rec = (v: unknown): Rec => (isRecord(v) ? v : {});

export function str(v: unknown, fallback = '', max = 2000): string {
  return typeof v === 'string' ? v.slice(0, max) : fallback;
}

/** A non-empty string (ids, names of things), or null. */
export function id(v: unknown, max = 200): string | null {
  return typeof v === 'string' && v.length > 0 && v.length <= max ? v : null;
}

export function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

export function num(v: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  return isFiniteNumber(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function int(v: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  return isFiniteNumber(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
}

export function optNum(v: unknown): number | null {
  return isFiniteNumber(v) ? v : null;
}

export function oneOf<T extends string | number>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real `YYYY-MM-DD` day key, or null. */
export function dayKey(v: unknown): DateKey | null {
  if (typeof v !== 'string') return null;
  const m = DAY_RE.exec(v);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? v : null;
}

/** A parseable date-time string (kept as written), or the fallback. */
export function time(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.length <= 64 && Number.isFinite(Date.parse(v)) ? v : fallback;
}

export function optTime(v: unknown): string | null {
  return typeof v === 'string' && v.length <= 64 && Number.isFinite(Date.parse(v)) ? v : null;
}

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** `HH:MM` (24 h), or the fallback. */
export function hhmm<T extends string | undefined>(v: unknown, fallback: T): string | T {
  return typeof v === 'string' && HHMM_RE.test(v) ? v : fallback;
}

/** Well-formed items of a list (`fn` returns null to drop one), at most `max`. */
export function list<T>(v: unknown, fn: (item: unknown, index: number) => T | null | undefined, max = Infinity): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (let i = 0; i < v.length && out.length < max; i += 1) {
    const item = fn(v[i], i);
    if (item !== null && item !== undefined) out.push(item);
  }
  return out;
}

/** Unique non-empty strings. */
export function strList(v: unknown, max = Infinity, maxLen = 200): string[] {
  return [...new Set(list(v, (x) => id(x, maxLen)))].slice(0, max);
}

/** Unique, sorted day keys. */
export function dayList(v: unknown): DateKey[] {
  return [...new Set(list(v, dayKey))].sort();
}

/** Well-formed entries of a record (`fn` returns null to drop one). */
export function dict<T>(v: unknown, fn: (value: unknown, key: string) => T | null | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isRecord(v)) return out;
  for (const [key, value] of Object.entries(v)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const item = fn(value, key);
    if (item !== null && item !== undefined) out[key] = item;
  }
  return out;
}

/**
 * One persisted store, described once: its key, its version, how older saved shapes become today's, and how any
 * saved state becomes a well-formed one. Used by the store's persist options and by the backup trial-load.
 */
export interface PersistSpec<T> {
  name: string;
  version: number;
  /** An older saved state → today's shape (accepts anything; returns a normalized state). */
  migrate: (state: unknown, version: number) => T;
  /** Anything → a well-formed state. */
  normalize: (state: unknown) => T;
}

/** A spec whose saved shape never changed: migrating is just normalizing. */
export function simpleSpec<T>(name: string, version: number, normalize: (state: unknown) => T): PersistSpec<T> {
  return { name, version, normalize, migrate: (state) => normalize(state) };
}
