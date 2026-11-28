#!/usr/bin/env node
/**
 * Visual QA capture. Drives window.__THREE_GAME_TEST_HOOKS__ to put the
 * world into named states, then screenshots desktop and/or mobile.
 *
 *   node scripts/capture-screens.mjs --route /studio --name studio \
 *     --states "s1=stage=1;hour=11|s2=stage=2;hour=11" --mobile --desktop
 *
 * Options: --url (default http://127.0.0.1:5173) --out (artifacts/shots)
 *          --wait ms after each state (1600) --seed onboarded|demo|none
 *          --click "<css selector>" clicks before capture (repeatable)
 */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = { url: 'http://127.0.0.1:5173', out: 'artifacts/shots', route: '/', name: 'shot', states: '', wait: 1600, mobile: false, desktop: false, seed: 'none', clicks: [], dark: false };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  const a = argv[i];
  if (a === '--url') args.url = argv[++i];
  else if (a === '--out') args.out = argv[++i];
  else if (a === '--route') args.route = argv[++i];
  else if (a === '--name') args.name = argv[++i];
  else if (a === '--states') args.states = argv[++i];
  else if (a === '--wait') args.wait = Number(argv[++i]);
  else if (a === '--mobile') args.mobile = true;
  else if (a === '--desktop') args.desktop = true;
  else if (a === '--seed') args.seed = argv[++i];
  else if (a === '--click') args.clicks.push(argv[++i]);
  else if (a === '--dark') args.dark = true;
}
if (!args.mobile && !args.desktop) args.mobile = args.desktop = true;

const states = args.states
  ? args.states.split('|').map((s) => {
      const eq = s.indexOf('=');
      const label = s.slice(0, eq);
      return { label, spec: s.slice(eq + 1) };
    })
  : [{ label: 'default', spec: '' }];

const SEEDS = {
  none: {},
  onboarded: {
    'tc.profile.v1': { state: { onboarded: true, demo: false, displayName: 'Sam', petName: 'Pip', goals: ['routines'], wantsLittleSprouts: false, createdAt: new Date().toISOString(), consents: [] }, version: 1 },
    'tc.progress.v1': { state: { hatched: true, stage: 1, xpTotal: 40, dew: 25, awards: {}, claimedLevel: 1, pendingEvolution: null, evolutionHistory: [{ stage: 1, at: new Date().toISOString(), xp: 0 }], sunbeam: {}, postcards: [], history: [] }, version: 1 },
  },
};

await mkdir(args.out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const report = [];
const targets = [];
if (args.desktop) targets.push({ tag: 'desktop', viewport: { width: 1280, height: 800 }, dsf: 1, mobile: false });
if (args.mobile) targets.push({ tag: 'mobile', viewport: { width: 390, height: 844 }, dsf: 2, mobile: true });

for (const t of targets) {
  const context = await browser.newContext({ viewport: t.viewport, deviceScaleFactor: t.dsf, isMobile: t.mobile, hasTouch: t.mobile, colorScheme: args.dark ? 'dark' : 'light' });
  const seed = SEEDS[args.seed === 'demo' ? 'onboarded' : args.seed] ?? {};
  await context.addInitScript((data) => {
    for (const [k, v] of Object.entries(data)) {
      if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v));
    }
  }, seed);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(args.url + args.route, { waitUntil: 'networkidle' });
  if (args.seed === 'demo') {
    await page.waitForFunction(() => !!window.__TC_DEV__, null, { timeout: 10000 });
    await page.evaluate(() => {
      const raw = localStorage.getItem('tc.profile.v1');
      const prof = raw ? JSON.parse(raw) : { state: {}, version: 1 };
      prof.state = { ...prof.state, onboarded: true, petName: 'Pip', displayName: 'Sam' };
      localStorage.setItem('tc.profile.v1', JSON.stringify(prof));
      window.__TC_DEV__.seedDemo();
    });
    await page.goto(args.url + args.route, { waitUntil: 'networkidle' });
  }
  await page.waitForTimeout(1500);
  for (const sel of args.clicks) {
    await page.locator(sel).first().click({ timeout: 5000 }).catch((e) => errors.push(`click ${sel}: ${e.message}`));
    await page.waitForTimeout(500);
  }
  for (const s of states) {
    if (s.spec) {
      await page.evaluate((spec) => window.__THREE_GAME_TEST_HOOKS__?.setState(spec), s.spec);
    }
    await page.waitForTimeout(args.wait);
    const file = path.join(args.out, `${args.name}-${s.label}-${t.tag}.png`);
    await page.screenshot({ path: file });
    const diag = await page.evaluate(() => {
      const d = window.__THREE_GAME_DIAGNOSTICS__;
      return d ? { renderer: d.renderer, vfx: d.vfx } : null;
    });
    report.push({ file, state: s.label, target: t.tag, diag });
    console.log(file, JSON.stringify(diag?.renderer ?? {}));
  }
  if (errors.length) console.log(`[${t.tag}] console errors:\n  ` + errors.slice(0, 12).join('\n  '));
  report.push({ target: t.tag, errors });
  await context.close();
}
await writeFile(path.join(args.out, `${args.name}-report.json`), JSON.stringify(report, null, 2));
await browser.close();
