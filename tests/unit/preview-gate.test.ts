// @vitest-environment node
/**
 * The hosted preview's password (D-168, `middleware.ts`, run by Vercel before every request): the page that asks, the
 * cookie the right password sets, what stays open (manifest, icons, reminder files), the stand-in service worker for
 * devices that installed the app before the password, and staying closed when no password is set. (A made-up password
 * here: the real one lives only in the Vercel project's settings.)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import middleware from '../../middleware';

const PW = 'pebble-moss-7';
const BASE = 'https://preview.example';

const get = (path: string, init: { cookie?: string; accept?: string } = {}) =>
  middleware(
    new Request(BASE + path, {
      headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.accept ? { accept: init.accept } : {}) },
    }),
  );
const post = (fields: Record<string, string>, path = '/__preview-pass') =>
  middleware(
    new Request(BASE + path, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    }),
  );

/** Signs in and returns the cookie pair the browser would send back. */
async function signIn(password = PW): Promise<string> {
  const res = (await post({ password, next: '/' }))!;
  const set = res.headers.get('set-cookie') ?? '';
  return set.split(';')[0]!;
}

beforeEach(() => vi.stubEnv('TC_PREVIEW_PASSWORD', PW));
afterEach(() => vi.unstubAllEnvs());

describe('the preview password', () => {
  it('without the pass, a page asks for the password (never cached or indexed) and keeps where you were going', async () => {
    const res = (await get('/settings?tab=data', { accept: 'text/html' }))!;
    expect(res.status).toBe(401);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-robots-tag')).toMatch(/noindex/);
    expect(res.headers.get('content-security-policy')).toMatch(/frame-ancestors 'none'/);
    const html = await res.text();
    expect(html).toContain('<form method="post" action="/__preview-pass">');
    expect(html).toContain('name="next" value="/settings?tab=data"');
    expect(html).toContain('autocomplete="current-password"');
    expect(html).not.toContain(PW);
    // a bare request for a page (no Accept header) gets the page too; a script gets a short refusal
    expect((await get('/'))!.status).toBe(401);
    const script = (await get('/assets/index-abc.js'))!;
    expect(script.status).toBe(401);
    expect(script.headers.get('content-type')).toMatch(/text\/plain/);
  });

  it('a wrong password asks again, gently, and sets nothing', async () => {
    const res = (await post({ password: 'pebble', next: '/habits' }))!;
    expect(res.status).toBe(401);
    expect(res.headers.get('set-cookie')).toBeNull();
    const html = await res.text();
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('name="next" value="/habits"');
    expect((await post({ password: '', next: '/' }))!.status).toBe(401);
  });

  it('the right password sets a private cookie for 180 days and goes where you were going; then everything opens', async () => {
    const res = (await post({ password: `${PW} `, next: '/habits' }))!;
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/habits');
    const set = res.headers.get('set-cookie')!;
    expect(set).toMatch(/^tc_preview=[0-9a-f]{64}; Path=\/; Max-Age=15552000; HttpOnly; Secure; SameSite=Lax$/);
    expect(set).not.toContain(PW);
    const cookie = set.split(';')[0]!;
    expect(await get('/', { cookie, accept: 'text/html' })).toBeUndefined();
    expect(await get('/assets/index-abc.js', { cookie })).toBeUndefined();
    expect(await get('/sw.js', { cookie })).toBeUndefined();
    expect(await get('/x', { cookie: `other=1; ${cookie}; more=2` })).toBeUndefined();
  });

  it('a made-up cookie, or one from before the password changed, is refused', async () => {
    const cookie = await signIn();
    expect((await get('/', { cookie: `tc_preview=${'0'.repeat(64)}` }))!.status).toBe(401);
    vi.stubEnv('TC_PREVIEW_PASSWORD', 'a-new-password');
    expect((await get('/', { cookie }))!.status).toBe(401);
    expect(await get('/', { cookie: await signIn('a-new-password') })).toBeUndefined();
  });

  it('only goes back to a path on this site', async () => {
    for (const next of ['//evil.example/x', 'https://evil.example', '/\\evil.example', '/__preview-pass', 'habits', '/a\r\nSet-Cookie: x=1']) {
      expect((await post({ password: PW, next }))!.headers.get('location')).toBe('/');
    }
    const html = await (await get('/"><script>alert(1)</script>', { accept: 'text/html' }))!.text();
    expect(html).not.toContain('<script>');
    // landing on the form's own address goes home (which asks, if needed)
    const res = (await get('/__preview-pass', { accept: 'text/html' }))!;
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/');
  });

  it('the manifest, its icons and the reminder files stay open (browsers and calendars fetch them without cookies)', async () => {
    expect(await get('/manifest.webmanifest')).toBeUndefined();
    expect(await get('/icons/icon-192.png')).toBeUndefined();
    expect(await get('/icons/icon.svg')).toBeUndefined();
    expect(await get('/reminders/daily-0900.ics')).toBeUndefined();
    expect((await get('/manifest.webmanifest.bak'))!.status).toBe(401);
  });

  it('a device with the old service worker gets a stand-in that steps aside, so the page can ask', async () => {
    const res = (await get('/sw.js'))!;
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/javascript/);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const js = await res.text();

    // run it in a pretend service worker: it installs at once, unregisters, never handles fetches, and reloads the open
    // windows only when the site answers 401 (the password page) — not for a device that has the pass, not offline
    const run = async (answer: number | 'offline') => {
      const on: Record<string, (e: unknown) => void> = {};
      const did = { skipWaiting: 0, unregister: 0, navigated: [] as string[] };
      const sw = {
        addEventListener: (type: string, fn: (e: unknown) => void) => void (on[type] = fn),
        skipWaiting: () => void (did.skipWaiting += 1),
        registration: { unregister: async () => ((did.unregister += 1), true) },
        clients: { matchAll: async () => [{ url: `${BASE}/habits`, navigate: async (u: string) => void did.navigated.push(u) }] },
      };
      const fakeFetch = async () => {
        if (answer === 'offline') throw new TypeError('offline');
        return { status: answer };
      };
      new Function('self', 'fetch', js)(sw, fakeFetch);
      on.install?.({});
      let done: unknown = null;
      on.activate?.({ waitUntil: (p: unknown) => void (done = p) });
      await done;
      return { ...did, handles: Object.keys(on).sort() };
    };
    expect(await run(401)).toEqual({ skipWaiting: 1, unregister: 1, navigated: [`${BASE}/habits`], handles: ['activate', 'install'] });
    expect(await run(200)).toEqual({ skipWaiting: 1, unregister: 1, navigated: [], handles: ['activate', 'install'] });
    expect(await run('offline')).toEqual({ skipWaiting: 1, unregister: 1, navigated: [], handles: ['activate', 'install'] });
  });

  it('with no password set, the preview stays closed', async () => {
    vi.stubEnv('TC_PREVIEW_PASSWORD', '');
    const res = (await get('/', { accept: 'text/html' }))!;
    expect(res.status).toBe(503);
    const html = await res.text();
    expect(html).toContain('closed for now');
    expect(html).not.toContain('<form');
    expect((await post({ password: '', next: '/' }))!.status).toBe(503);
    expect(await get('/manifest.webmanifest')).toBeUndefined();
  });
});
