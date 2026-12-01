/**
 * Rooted-habit plants (world/rooted.ts) and island decor (world/decor.ts) share the outer lawn: a plant never stands on
 * a decor slot, placed or not, so buying or taking off a piece never moves a plant; and plants keep apart.
 */
import { DECOR_SPOTS } from '@/game/world/decor';
import { DECOR_RESERVED, PLANT_SPOTS, placeSpot } from '@/game/world/rooted';

const REACH = 0.2;

describe('rooted plants and island decor', () => {
  it('reserves every decor slot that stands on the lawn, where decor puts it', () => {
    const slots = [DECOR_SPOTS.bed, DECOR_SPOTS.blanket, DECOR_SPOTS.birdbath];
    expect(DECOR_RESERVED.map(({ x, z }) => ({ x, z }))).toEqual(slots.map(({ x, z }) => ({ x, z })));
    // The largest footprints decor gives them: a bed 0.33, the blanket 0.36, the birdbath 0.2.
    expect(DECOR_RESERVED.map((d) => d.r)).toEqual([0.33, 0.36, 0.2]);
  });

  it('no plant stands on a decor slot, and plants keep apart', () => {
    const placed = PLANT_SPOTS.map((_, k) => placeSpot(k));
    for (const [k, p] of placed.entries()) {
      for (const d of DECOR_RESERVED) {
        expect(Math.hypot(p.x - d.x, p.z - d.z), `plant ${k}`).toBeGreaterThanOrEqual(d.r + REACH);
      }
      for (const [j, q] of placed.entries()) {
        if (j !== k) expect(Math.hypot(p.x - q.x, p.z - q.z), `plants ${k} and ${j}`).toBeGreaterThanOrEqual(2 * REACH);
      }
    }
  });
});
