/**
 * Seeds for the plants specs (flavor pass): the islands seed (islands-seed.ts) plus the disclosure test override
 * (`tc.disclosure.v1` all: everything shown, no introductions), and helpers to read the plants' 3D diagnostics.
 */
import { expect, type Page } from '@playwright/test';
import { seedEntries } from './islands-seed';

export function plantsSeed(o: Parameters<typeof seedEntries>[0]): Record<string, string> {
  const e = seedEntries(o);
  e['tc.disclosure.v1'] = JSON.stringify({ state: { all: true }, version: 1 });
  return e;
}

export interface PlantDiag {
  habitId: string;
  spot: number;
  species: string;
  stage: string;
  bloom: boolean;
  shown: number;
  wiggle: number;
  screen: { x: number; y: number; z: number };
  /** b8 (daily growth): the done days it wears, the day's own piece, and how far that piece has grown out (1 at rest). */
  days?: number;
  piece?: string | null;
  fresh?: number;
}

export interface PlantsDiag {
  plants: PlantDiag[];
  tend: { phase: string | null; habitId: string | null; tends: number; cheers: number; last: { habitId: string; walked: boolean; stageUp: boolean } | null };
  focus: { active: boolean; request: { kind: string; id: string } | null; screen: { x: number; y: number; z: number } | null };
}

/** The islands block of the 3D diagnostics (plants, the tend, "Show me"), once the world has drawn. */
export async function plantsDiag(page: Page): Promise<PlantsDiag> {
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { islands: PlantsDiag } }).__THREE_GAME_DIAGNOSTICS__.islands);
}

/** The free band the UI leaves on Home (normalized), from the diagnostics. */
export async function band(page: Page): Promise<{ top: number; bottom: number; left: number; right: number }> {
  return page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { petBox: () => { band: { top: number; bottom: number; left: number; right: number } } } }).__THREE_GAME_DIAGNOSTICS__.petBox().band);
}

/** The day's first step packs Mallow's bag (trips): close its card if it comes (shell may skip it on day one). */
export async function closePackingIfAny(page: Page, timeout = 8_000) {
  const packing = page.getByRole('dialog', { name: 'Mallow packed a little bag!' });
  try {
    await packing.waitFor({ state: 'visible', timeout });
  } catch {
    return;
  }
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
}
