import { describe, expect, it } from 'vitest';
import { CATALOG, worldForStage } from '@/features/garden/catalog';
import { STAGES } from '@/game/rules/evolution';
import { REALM_IDS } from '@/game/world/realms';
import { createPalette, paletteAt } from '@/game/world/palette';

describe('evolution realms', () => {
  it('give Blossom, Starbloom and Prism a place of their own, free and opened by growing', () => {
    expect(worldForStage(3)?.id).toBe('env-blossom');
    expect(worldForStage(4)?.id).toBe('env-starbloom');
    expect(worldForStage(5)?.id).toBe('env-prism');
    for (const stage of [0, 1, 2]) expect(worldForStage(stage)).toBeUndefined();
    for (const id of REALM_IDS) {
      const item = CATALOG.find((i) => i.id === id)!;
      expect(item.kind).toBe('environment');
      expect(item.price).toBe(0);
      expect(STAGES[item.minStage!]).toBeDefined();
    }
  });

  it('keep the Starlight grove starry all day without putting the companion to bed', () => {
    const noon = paletteAt(12, 'env-starbloom', createPalette());
    expect(noon.stars).toBeGreaterThan(0.9);
    // the director naps the companion above night 0.7 — the grove's daytime dusk stays below it
    expect(noon.night).toBeGreaterThan(0.5);
    expect(noon.night).toBeLessThan(0.7);
    expect(paletteAt(23, 'env-starbloom', createPalette()).night).toBeGreaterThan(0.9);
  });

  it('tint the sky in each form’s colours by day', () => {
    const meadow = paletteAt(12, 'env-meadow', createPalette());
    const blossom = paletteAt(12, 'env-blossom', createPalette());
    const prism = paletteAt(12, 'env-prism', createPalette());
    // warmer (more red than blue) golden horizon for Blossom; pinker horizon for Prism
    expect(blossom.skyHorizon.r - blossom.skyHorizon.b).toBeGreaterThan(meadow.skyHorizon.r - meadow.skyHorizon.b);
    expect(prism.skyHorizon.r).toBeGreaterThan(meadow.skyHorizon.r);
  });
});
