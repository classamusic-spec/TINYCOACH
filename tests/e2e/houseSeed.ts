/**
 * b11 (Mallow's house, track "interior"): a seeded save for the peek inside — a garden a month in, with five trip
 * keepsakes (four fit the shelf), three pressed flowers and three postcards kept, every visitor already met (no hello
 * toast over the peek). Used by tests/e2e/house-inside.spec.ts and the screenshots.
 */
import { addDays, seedEntries, TODAY } from './islands-seed';

const VISITORS_SEEN = { firstVisits: { snail: '2026-11-25', frog: '2026-11-26', owl: '2026-11-27', hedgehog: '2026-11-28', songbird: '2026-11-28', bunny: '2026-11-29', ladybug: '2026-11-30' }, greeted: ['snail', 'frog', 'owl', 'hedgehog', 'songbird', 'bunny', 'ladybug'] };

/** A garden a month in, with five trip keepsakes, three pressed flowers and three postcards kept. */
export function houseSave(o: { stage?: number; env?: string; days?: number; settings?: Record<string, unknown> } = {}): Record<string, string> {
  const e = seedEntries({ days: o.days ?? 30, stage: o.stage ?? 3, env: o.env ?? 'env-meadow', habits: [{ id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 12 }] });
  e['tc.seasons.v1'] = JSON.stringify({ state: { island: true, arrivals: ['2026-winter'], solstices: [2026], fullMoons: [], trees: [] }, version: 1 });
  const keepsakes = ['ks-clover-button', 'ks-firefly-lantern', 'ks-tiny-compass', 'ks-little-bell', 'ks-pocket-crystal'].map((id, i) => ({ id, expeditionId: `e${i}`, world: 'env-meadow', at: Date.parse(`${addDays(TODAY, -20 + i * 3)}T12:00:00Z`), dateKey: addDays(TODAY, -20 + i * 3) }));
  e['tc.expeditions.v1'] = JSON.stringify({ state: { current: null, stories: [], history: [], keepsakes, tripsTaken: 5, tripsByWorld: { 'env-meadow': 5 }, dreamsDreamt: 0, storiesSeen: [] }, version: 3 });
  const prof = JSON.parse(e['tc.profile.v1']!);
  prof.state.pressedFlowers = [{ id: 'daisy', day: addDays(TODAY, -15) }, { id: 'violet', day: addDays(TODAY, -8) }, { id: 'poppy', day: addDays(TODAY, -2) }];
  e['tc.profile.v1'] = JSON.stringify(prof);
  const prog = JSON.parse(e['tc.progress.v1']!);
  prog.state.postcards = ['pc-acorn', 'pc-snail', 'pc-clover'].map((id, i) => ({ id, at: `${addDays(TODAY, -12 + i)}T12:00:00.000Z`, dateKey: addDays(TODAY, -12 + i) }));
  e['tc.progress.v1'] = JSON.stringify(prog);
  e['tc.visitors.v1'] = JSON.stringify({ state: VISITORS_SEEN, version: 2 });
  if (o.settings) e['tc.settings.v1'] = JSON.stringify({ state: { theme: 'light', ...o.settings }, version: 4 });
  return e;
}

