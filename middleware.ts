/**
 * The hosted preview's password (owner, 2026-12-03: "add a password to get into the vercel link"; D-168).
 *
 * Vercel runs this file (Routing Middleware) before every request to the web preview at tinycoach.vercel.app. Nothing
 * else uses it: the phone app, `npm run dev` and `vite preview` never see it, and the app's own code knows nothing
 * about it. Deploys copy it next to `vercel.json`. The password lives only in the Vercel project's environment
 * variables (`TC_PREVIEW_PASSWORD`), never in this repo or in anything the browser downloads; without it the preview
 * stays closed.
 *
 * - Without the pass, a small page asks for the password (401, never cached or indexed). The right password sets an
 *   HttpOnly cookie for 180 days, derived from the password, so changing the password signs every device out.
 * - Always open: the web app manifest and its icons (browsers fetch them without cookies, and Add to Home Screen needs
 *   them) and the reminder calendar files (the same gentle words for everyone; the calendar app fetches them itself).
 * - A device that installed the app before the password keeps a service worker that serves the old app from its cache
 *   and never asks. Its next update check (`/sw.js`) gets a stand-in worker that steps aside and, once the site
 *   confirms this device needs the password, reloads the page, so the password page shows; after the password, the
 *   real worker installs again. Gardens stay: they live in the browser's storage, not in the worker's cache.
 * - A light lock for a preview, not an account system: one shared password and no rate limit.
 */

const COOKIE = 'tc_preview';
const MAX_AGE_S = 180 * 24 * 60 * 60;
/** Where the password page's form posts. */
const PASS_PATH = '/__preview-pass';
/** Always open (see above). */
const OPEN = /^\/(?:manifest\.webmanifest$|icons\/|reminders\/)/;
const enc = new TextEncoder();

/** Read at request time (the project's environment variables), never bundled. */
function envPassword(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.TC_PREVIEW_PASSWORD?.trim() ?? '';
}

/** The cookie's value for a password: an HMAC of a fixed label, keyed by the password (hex). */
async function passToken(password: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode('tiny-coach-preview-pass-v1'));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('');
}

let cached: { password: string; token: Promise<string> } | null = null;
function tokenFor(password: string): Promise<string> {
  if (cached?.password !== password) cached = { password, token: passToken(password) };
  return cached.token;
}

/** Compares in time that doesn't depend on where the strings differ. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readCookie(header: string | null, name: string): string {
  for (const part of (header ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return '';
}

/** Where to go after the password: a path on this site only (never another site, never the form itself). */
function safeNext(raw: string | null): string {
  const v = (raw ?? '').trim();
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\') || /[\u0000-\u001f\u007f]/.test(v)) return '/';
  if (v.startsWith(PASS_PATH) || v.length > 2000) return '/';
  return v;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A page navigation (or a request for a path without a file extension), as opposed to a script, image or data. */
function wantsPage(request: Request, path: string): boolean {
  if (request.headers.get('sec-fetch-dest') === 'document') return true;
  if ((request.headers.get('accept') ?? '').includes('text/html')) return true;
  return !/\.[a-z0-9]+$/i.test(path);
}

const PRIVATE: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

const STYLE = `
:root{color-scheme:light dark;--ink:#26352d;--soft:#55665b;--card:#fffdf8;--line:#e6dcc6;--sky1:#a9d6f6;--sky2:#fff3df;--wrong:#a4473a}
@media (prefers-color-scheme:dark){:root{--ink:#eef5ec;--soft:#b4c6b8;--card:#16241c;--line:#2c4436;--sky1:#0f2233;--sky2:#1d3140;--wrong:#e9a69b}}
*{box-sizing:border-box}
html,body{margin:0}
body{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px 16px;background:linear-gradient(180deg,var(--sky1),var(--sky2));color:var(--ink);font:17px/1.45 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:380px;background:var(--card);border-radius:28px;padding:28px 24px 24px;text-align:center;box-shadow:0 18px 50px rgba(20,60,90,.2)}
img{display:block;margin:0 auto 12px;border-radius:20px}
h1{margin:0 0 6px;font-size:26px;line-height:1.2}
p{margin:0 0 20px;color:var(--soft)}
form{text-align:left}
label{display:block;font-weight:700;margin:0 0 6px}
input{width:100%;min-height:48px;padding:10px 14px;font:inherit;color:var(--ink);background:transparent;border:2px solid var(--line);border-radius:14px}
input:focus-visible{outline:3px solid #4a9457;outline-offset:2px;border-color:#4a9457}
input[aria-invalid=true]{border-color:var(--wrong)}
.wrong{margin:8px 0 0;color:var(--wrong);font-weight:700}
button{margin-top:16px;width:100%;min-height:52px;border:0;border-radius:16px;font:inherit;font-weight:800;color:#fff;background:linear-gradient(180deg,#4a9457 0%,#1d5a34 100%);box-shadow:0 4px 0 #164428;cursor:pointer}
button:active{transform:translateY(2px);box-shadow:0 2px 0 #164428}
button:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
@media (prefers-reduced-motion:reduce){button:active{transform:none}}`;

function page(next: string, kind: 'ask' | 'wrong' | 'closed', status: number): Response {
  const wrong = kind === 'wrong';
  const inner =
    kind === 'closed'
      ? '<p>This preview is closed for now.</p>'
      : `<p>This is a private preview. Enter the password to come in.</p>
<form method="post" action="${PASS_PATH}">
<input type="hidden" name="next" value="${escapeHtml(next)}">
<label for="pw">Password</label>
<input id="pw" name="password" type="password" autocomplete="current-password" required autofocus${wrong ? ' aria-invalid="true" aria-describedby="wrong"' : ''}>
${wrong ? '<p id="wrong" class="wrong" role="alert">That’s not quite it. Try again?</p>' : ''}
<button type="submit">Come in</button>
</form>`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#a9d6f6">
<title>Tiny Coach · private preview</title>
<link rel="icon" type="image/svg+xml" href="/icons/icon.svg">
<style>${STYLE}</style>
</head>
<body>
<main>
<img src="/icons/icon.svg" alt="" width="72" height="72">
<h1>Tiny Coach</h1>
${inner}
</main>
</body>
</html>`;
  return new Response(html, { status, headers: { ...PRIVATE, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP } });
}

function plain(status: number, text: string): Response {
  return new Response(text, { status, headers: { ...PRIVATE, 'Content-Type': 'text/plain; charset=utf-8' } });
}

/** For a device whose old service worker would keep serving the app without ever asking (see above). */
const STAND_IN_WORKER = `// Tiny Coach preview: this device hasn't entered the preview's password yet (or it changed).
// Step aside so the page can ask for it: no cache and no fetch handler. Open windows reload only when the site
// really asks this device for the password (never a reload loop for one that has it, never offline).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    let asks = false;
    try { asks = (await fetch('/', { credentials: 'same-origin', cache: 'no-store' })).status === 401; } catch (e) {}
    const windows = asks ? await self.clients.matchAll({ type: 'window' }) : [];
    try { await self.registration.unregister(); } catch (e) {}
    for (const w of windows) { try { if (w.navigate) w.navigate(w.url).catch(() => {}); } catch (e) {} }
  })());
});
`;

export default async function middleware(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (OPEN.test(path)) return undefined;

  const password = envPassword();
  if (!password) return wantsPage(request, path) ? page('/', 'closed', 503) : plain(503, 'This preview is closed for now.');
  const pass = await tokenFor(password);

  if (path === PASS_PATH) {
    if (request.method !== 'POST') return new Response(null, { status: 303, headers: { ...PRIVATE, Location: '/' } });
    const form = new URLSearchParams((await request.text()).slice(0, 8192));
    const given = (form.get('password') ?? '').trim();
    const next = safeNext(form.get('next'));
    if (given && given.length <= 256 && sameText(await passToken(given), pass)) {
      const cookie = `${COOKIE}=${pass}; Path=/; Max-Age=${MAX_AGE_S}; HttpOnly; Secure; SameSite=Lax`;
      return new Response(null, { status: 303, headers: { ...PRIVATE, Location: next, 'Set-Cookie': cookie } });
    }
    return page(next, 'wrong', 401);
  }

  if (sameText(readCookie(request.headers.get('cookie'), COOKIE), pass)) return undefined;
  if (path === '/sw.js') return new Response(STAND_IN_WORKER, { status: 200, headers: { ...PRIVATE, 'Content-Type': 'text/javascript; charset=utf-8' } });
  if (wantsPage(request, path)) return page(safeNext(path + url.search), 'ask', 401);
  return plain(401, 'This preview needs its password.');
}
