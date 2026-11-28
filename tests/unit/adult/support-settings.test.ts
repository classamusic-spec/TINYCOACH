import { beforeEach, describe, expect, it } from 'vitest';
import { makeTicketId, useSupport } from '@/stores/supportStore';
import { buildExportPayload, deleteAllLocalData, listAppKeys } from '@/features/settings/dataTools';
import { searchFaq } from '@/features/support/faq';

beforeEach(() => {
  useSupport.getState().clear(); // persists an empty store…
  localStorage.clear(); // …so wipe storage afterwards for isolation
});

describe('support tickets (local preview)', () => {
  it('creates a persisted ticket with a real reference id', () => {
    const t = useSupport.getState().create({ category: 'privacy', subject: 'Delete my data', message: 'Please help' });
    expect(t.id).toMatch(/^TC-[2-9A-Z]{6}$/);
    expect(t.status).toBe('open');
    expect(t.requiresHuman).toBe(true);
    expect(t.priority).toBe('high');
    expect(useSupport.getState().tickets[0]!.id).toBe(t.id);
    expect(localStorage.getItem('tc.support.v1')).toContain(t.id);
  });

  it('generates distinct ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => makeTicketId()));
    expect(ids.size).toBeGreaterThan(195);
  });

  it('finds approved FAQ answers', () => {
    const hits = searchFaq('delete my data');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.category).toBe('Privacy & data');
    expect(searchFaq('').length).toBeGreaterThan(10);
  });
});

describe('settings data tools', () => {
  it('exports only tc.* keys as parsed JSON', () => {
    localStorage.setItem('tc.habits.v1', JSON.stringify({ state: { habits: [1] }, version: 1 }));
    localStorage.setItem('tc.mood.v1', JSON.stringify({ state: { entries: [] }, version: 1 }));
    localStorage.setItem('other-app', 'nope');
    const payload = buildExportPayload(localStorage, new Date('2026-06-01T00:00:00Z'));
    expect(Object.keys(payload.data)).toEqual(['tc.habits.v1', 'tc.mood.v1']);
    expect(payload.data['tc.habits.v1']).toEqual({ state: { habits: [1] }, version: 1 });
    expect(payload.exportedAt).toBe('2026-06-01T00:00:00.000Z');
    expect(payload.app).toBe('tiny-coach');
  });

  it('deletes every tc.* key and nothing else', () => {
    localStorage.setItem('tc.a', '1');
    localStorage.setItem('tc.b', '2');
    localStorage.setItem('keep', '3');
    expect(deleteAllLocalData()).toBe(2);
    expect(listAppKeys()).toEqual([]);
    expect(localStorage.getItem('keep')).toBe('3');
  });
});
