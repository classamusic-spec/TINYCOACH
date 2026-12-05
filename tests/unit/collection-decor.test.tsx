/**
 * b11 collection: the two decor sets (features/garden/decorCatalog.ts, game/world/decor.ts and props.ts's paints, the
 * Island shelf's Sets row).
 * - Each set is four Supporter pack pieces, one per style slot (bench, lantern, bed, paint), with drawn art.
 * - "Place the whole set" puts all four out at once and a second tap takes all four off; pieces still place one at a
 *   time; a set never touches the extras or the frames; pack pieces are never granted by placing them.
 * - In 3D a placed set is still the decor layer's one merged mesh, light on triangles; the paints repaint the cottage
 *   into its own batch: the seaside band leaves the door clear, the toadstool spots stay under winter's snow cap.
 * (The pieces' footprints, perches, lamp reach and clearances from the path, pond, week bed and every place's scenery
 * are pinned for every bench, lantern and bed by tests/unit/island-decor.test.ts, which builds them all.)
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import * as THREE from 'three';
import { DECOR_ITEMS, DECOR_SETS, decorById, decorSetById, placeSet, removeSet, setPlaced, toggleSet } from '@/features/garden/decorCatalog';
import { DECOR_STICKERS } from '@/design-system/stickers/decor';
import { DECOR_STICKERS as LAZY_STICKERS } from '@/design-system/stickers/decorLazy';
import { inSlot, placeDecor, STYLE_SLOTS } from '@/game/rules/decor';
import { COTTAGE_PAINTS, DecorLayer } from '@/game/world/decor';
import { buildCottage, PAINT_PARTS, ROOF_H, ROOF_R, ROOF_Y, wallR } from '@/game/world/props';
import { COTTAGE_DOOR } from '@/game/world/layout';
import { IslandShelf } from '@/features/garden/IslandShelf';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useSupporter } from '@/stores/supporterStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { gameEvents } from '@/game/core/events';

const SEASIDE = decorSetById('seaside')!;
const MUSHROOM = decorSetById('mushroom')!;

describe('the decor sets in the catalog', () => {
  it('are two sets of four Supporter pack pieces, one for each style slot, each drawn', () => {
    expect(DECOR_SETS.map((s) => s.id)).toEqual(['seaside', 'mushroom']);
    expect(SEASIDE.pieces.map((p) => p.id)).toEqual(['bench-driftwood', 'lantern-buoy', 'bed-shell', 'paint-seaside']);
    expect(MUSHROOM.pieces.map((p) => p.id)).toEqual(['bench-toadstool', 'lantern-glowcap', 'bed-moss', 'paint-toadstool']);
    for (const set of DECOR_SETS) {
      expect(set.pieces.map((p) => p.slot)).toEqual([...STYLE_SLOTS]);
      expect(`${set.name} ${set.description}`).not.toMatch(/'|!|limited|hurry|premium|\$|€|price/i);
      for (const p of set.pieces) {
        expect(p.supporter, p.id).toBe(true);
        expect(p.price, p.id).toBe(0);
        expect(p.decorSet, p.id).toBe(set.id);
        expect(p.isDefault, p.id).toBeUndefined();
        expect(p.minStage, p.id).toBeUndefined();
        expect(p.set, p.id).toBeUndefined(); // (a frame's postcard set: never on a set piece)
        expect(DECOR_STICKERS[p.sticker], p.sticker).toBeTypeOf('function');
        expect(LAZY_STICKERS[p.sticker], p.sticker).toBeTypeOf('function');
        expect(decorById(p.id)).toBe(p);
      }
    }
    // every pack piece belongs to a set, and nothing that already existed moved into the pack
    expect(DECOR_ITEMS.filter((i) => i.supporter).map((i) => i.id).sort()).toEqual(DECOR_SETS.flatMap((s) => s.pieces.map((p) => p.id)).sort());
    for (const i of DECOR_ITEMS.filter((x) => !x.supporter)) expect(i.decorSet, i.id).toBeUndefined();
    // both paints are painted
    expect(COTTAGE_PAINTS['paint-seaside']?.band).toBeTruthy();
    expect(COTTAGE_PAINTS['paint-toadstool']?.roofSpots).toBeTruthy();
  });
});

describe('placing a whole set', () => {
  it('puts all four out in one change, and a second tap takes all four off', () => {
    const d = placeSet([], SEASIDE);
    expect(d.sort()).toEqual(['bed-shell', 'bench-driftwood', 'lantern-buoy', 'paint-seaside']);
    expect(setPlaced(d, SEASIDE)).toBe(true);
    expect(setPlaced(d, MUSHROOM)).toBe(false);
    expect(toggleSet(d, SEASIDE)).toEqual([]);
    expect(removeSet(d, SEASIDE)).toEqual([]);
    // back to the free defaults (and plain lawn for the bed)
    expect(inSlot(removeSet(d, SEASIDE), 'bench')).toBe('bench-classic');
    expect(inSlot(removeSet(d, SEASIDE), 'bed')).toBeNull();
  });

  it('finishes a half-placed set, swaps one set for the other, and leaves the extras and frames alone', () => {
    let d = placeDecor(placeDecor(['decor-chime', 'frame-meadow'], 'bench-driftwood'), 'lantern-star');
    expect(setPlaced(d, SEASIDE)).toBe(false);
    d = toggleSet(d, SEASIDE);
    expect(setPlaced(d, SEASIDE)).toBe(true);
    expect(d).toEqual(expect.arrayContaining(['decor-chime', 'frame-meadow']));
    expect(d).not.toContain('lantern-star');
    // one piece taken off one at a time: the set is no longer all out; the next tap places it again
    d = d.filter((x) => x !== 'bed-shell');
    expect(setPlaced(d, SEASIDE)).toBe(false);
    expect(setPlaced(toggleSet(d, SEASIDE), SEASIDE)).toBe(true);
    // the mushroom set takes every slot over
    d = toggleSet(placeSet(d, SEASIDE), MUSHROOM);
    expect(setPlaced(d, MUSHROOM)).toBe(true);
    for (const p of SEASIDE.pieces) expect(d).not.toContain(p.id);
    expect(d).toEqual(expect.arrayContaining(['decor-chime', 'frame-meadow']));
    expect(toggleSet(d, MUSHROOM).sort()).toEqual(['decor-chime', 'frame-meadow']);
  });
});

describe('the Sets row on the Island shelf', () => {
  beforeEach(() => {
    localStorage.clear();
    gameEvents.clear();
    useProgress.getState().reset();
    usePet.getState().reset();
    useSupporter.getState().reset();
    useExpeditions.setState({ current: null });
    useProgress.setState({ hatched: true, stage: 2 });
  });
  afterEach(() => {
    cleanup();
    useSupporter.getState().reset();
  });

  it('places the whole set with one tap and takes it off with the next, never granting the pieces', () => {
    render(<IslandShelf />);
    expect(screen.getByRole('heading', { name: 'Sets' })).toBeInTheDocument();
    const place = screen.getByRole('button', { name: 'Place the whole set: Seaside set' });
    expect(place).toHaveTextContent('Place the whole set');
    fireEvent.click(place);
    expect(usePet.getState().decor.sort()).toEqual(['bed-shell', 'bench-driftwood', 'lantern-buoy', 'paint-seaside']);
    expect(usePet.getState().owned).toEqual(['env-meadow']);
    // each piece's own card says so too
    expect(screen.getByRole('button', { name: /^Driftwood bench/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^Seaside/ })).toHaveAttribute('aria-pressed', 'true');
    const off = screen.getByRole('button', { name: 'Take the whole set off: Seaside set' });
    expect(off).toHaveTextContent('Take the whole set off');
    fireEvent.click(off);
    expect(usePet.getState().decor).toEqual([]);
    expect(screen.getByRole('button', { name: /^Garden bench/ })).toHaveAttribute('aria-pressed', 'true');
    // the other set, then one piece taken off by its own card: the set's button offers to place it again
    fireEvent.click(screen.getByRole('button', { name: 'Place the whole set: Mushroom set' }));
    expect(usePet.getState().decor.sort()).toEqual(['bed-moss', 'bench-toadstool', 'lantern-glowcap', 'paint-toadstool']);
    fireEvent.click(screen.getByRole('button', { name: /^Moss bed/ }));
    expect(usePet.getState().decor).not.toContain('bed-moss');
    expect(screen.getByRole('button', { name: 'Place the whole set: Mushroom set' })).toBeInTheDocument();
    expect(usePet.getState().owned).toEqual(['env-meadow']);
  });

  it('places a set piece one at a time like any piece, with no price and no buying', () => {
    render(<IslandShelf />);
    const buoy = screen.getByRole('button', { name: /^Buoy lantern/ });
    expect(buoy).not.toHaveTextContent(/\d/);
    fireEvent.click(buoy);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(usePet.getState().decor).toEqual(['lantern-buoy']);
    expect(usePet.getState().owned).not.toContain('lantern-buoy');
  });

  it('shows the pack’s label instead of the button once the lock is on (pictures still shown)', () => {
    useSupporter.setState({ gateQa: true });
    render(
      <MemoryRouter>
        <IslandShelf />
      </MemoryRouter>,
    );
    const card = screen.getByTestId('decor-set-seaside');
    expect(card).toHaveTextContent('Seaside set');
    expect(card.querySelectorAll('svg, span[aria-hidden]').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Place the whole set/ })).toBeNull();
    expect(screen.getAllByRole('link', { name: /Supporter pack/ }).length).toBe(2);
    expect(card.textContent).not.toMatch(/\$|€|price|buy/i);
  });
});

describe('the decor sets in 3D', () => {
  const getContext = HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = (() => ({
      createRadialGradient: () => ({ addColorStop: () => undefined }),
      fillRect: () => undefined,
    })) as unknown as typeof getContext;
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = getContext;
  });

  it('stands each whole set as the layer’s one merged mesh, light on triangles, the paint where the cottage stands', () => {
    const cottage = buildCottage();
    const layer = new DecorLayer(cottage.group, cottage.window);
    for (const set of DECOR_SETS) {
      const placed = placeSet(['decor-birdbath', 'decor-blanket'], set);
      layer.set(placed, 'env-meadow', false);
      let drawables = 0;
      layer.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) drawables += 1;
      });
      expect(drawables, set.id).toBe(4);
      expect(layer.info().shown, set.id).toEqual(expect.arrayContaining(set.pieces.map((p) => p.id)));
      expect(layer.info().tris, set.id).toBeLessThan(12000);
      expect(layer.info().inkTris, set.id).toBeLessThan(9000);
      // the cottage: its walls and their ink, the roof lid (liftable for a peek inside, b11) and its ink, the window and
      // the door's leaf — the set's paint adds no mesh
      let meshes = 0;
      cottage.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes += 1;
      });
      expect(meshes, set.id).toBe(6);
      // where the cottage is replaced, the paint waits and the rest stands
      layer.set(placed, 'env-prism', false);
      expect(layer.info().shown).not.toContain(set.pieces[3]!.id);
      for (const p of set.pieces.slice(0, 3)) expect(layer.info().shown).toContain(p.id);
    }
  });

  /** How many vertices the cottage's batched body has in a paint. */
  function bodyCount(look: (typeof COTTAGE_PAINTS)[string]): number {
    const c = buildCottage(look);
    return ((c.group.children[0] as THREE.Mesh).geometry.getAttribute('position')).count;
  }
  const verts = (g: THREE.BufferGeometry) => {
    const pos = g.getAttribute('position');
    return Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
  };

  it('paints the seaside band round the wall, leaving the door clear', () => {
    const band = COTTAGE_PAINTS['paint-seaside']!.band!;
    const geo = PAINT_PARTS.band(band);
    expect(bodyCount(COTTAGE_PAINTS['paint-seaside']!)).toBe(bodyCount(COTTAGE_PAINTS['paint-classic']!) + geo.getAttribute('position').count);
    const vs = verts(geo);
    expect(vs.length).toBeGreaterThan(500);
    let inDoor = 0;
    let seen = 0;
    for (const v of vs) {
      // on the wall, a hair proud of it, between the footing and below the window
      expect(Math.hypot(v.x, v.z) - wallR(v.y)).toBeGreaterThan(0.003);
      expect(Math.hypot(v.x, v.z) - wallR(v.y)).toBeLessThan(0.01);
      expect(v.y).toBeGreaterThan(band.y0 - 0.01);
      expect(v.y).toBeLessThan(band.y1 + 0.05);
      // never over the doorway or its trim (the door faces +z: angle 0 round the wall)
      if (Math.abs(Math.atan2(v.x, v.z)) < Math.asin((COTTAGE_DOOR.half + 0.05) / wallR(v.y))) inDoor += 1;
      seen += 1;
    }
    expect(seen).toBe(vs.length);
    expect(inDoor).toBe(0);
  });

  it('keeps the toadstool’s roof spots on the roof’s lower rows, under where winter’s snow cap lies', () => {
    const spots = PAINT_PARTS.spots(COTTAGE_PAINTS['paint-toadstool']!.roofSpots!);
    expect(spots.length).toBeGreaterThanOrEqual(12);
    const total = spots.reduce((n, g) => n + g.getAttribute('position').count, 0);
    expect(bodyCount(COTTAGE_PAINTS['paint-toadstool']!)).toBe(bodyCount(COTTAGE_PAINTS['paint-classic']!) + total);
    // the snow cap (world/atmosphere.ts coneCap: 60% of the roof from its tip, 6% wider, a little proud): its radius here
    const capR = (yl: number) => ((ROOF_R * 0.6 * 1.06 + 0.012) * (ROOF_H / 2 + 0.016 - yl)) / (ROOF_H * 0.6 + 0.018);
    const chimney = Math.atan2(-0.28, -0.05);
    for (const g of spots) {
      let front = -Infinity;
      let back = Infinity;
      for (const v of verts(g)) {
        const yl = v.y - ROOF_Y;
        expect(yl).toBeGreaterThan(-ROOF_H / 2);
        expect(yl).toBeLessThan(0.11);
        const cone = (ROOF_R * (ROOF_H / 2 - yl)) / ROOF_H;
        const r = Math.hypot(v.x, v.z);
        front = Math.max(front, r - cone);
        back = Math.min(back, r - cone);
        // under the snow cap wherever the cap reaches down to
        if (yl > -0.07) expect(r).toBeLessThan(capR(yl));
        // and clear of the chimney
        const a = Math.atan2(v.x, v.z);
        expect(Math.abs(Math.atan2(Math.sin(a - chimney), Math.cos(a - chimney)))).toBeGreaterThan(0.3);
      }
      // lying on the shingles: its face proud of them, its back just in them
      expect(front).toBeGreaterThan(0.01);
      expect(front).toBeLessThan(0.04);
      expect(back).toBeGreaterThan(-0.015);
    }
  });
});
