// Screenshot harness for the adult feature screens.
// Usage: node artifacts/adult/capture.mjs [variant ...]   (dev server on :5175)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://127.0.0.1:5175';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const ALL = {
  'mobile-light': { viewport: { width: 390, height: 844 }, dpr: 2, scheme: 'light', mobile: true },
  'mobile-dark': { viewport: { width: 390, height: 844 }, dpr: 2, scheme: 'dark', mobile: true },
  'desktop-light': { viewport: { width: 1280, height: 800 }, dpr: 1, scheme: 'light', mobile: false },
  'desktop-dark': { viewport: { width: 1280, height: 800 }, dpr: 1, scheme: 'dark', mobile: false },
  narrow: { viewport: { width: 320, height: 640 }, dpr: 2, scheme: 'light', mobile: true },
};
const pick = process.argv.slice(2);
const variants = Object.entries(ALL).filter(([k]) => pick.length === 0 || pick.includes(k));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { errors: {}, shots: [] };

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

for (const [name, v] of variants) {
  const ctx = await browser.newContext({
    viewport: v.viewport,
    deviceScaleFactor: v.dpr,
    colorScheme: v.scheme,
    isMobile: v.mobile,
    hasTouch: v.mobile,
  });
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('tc.profile.v1')) {
      localStorage.setItem(
        'tc.profile.v1',
        JSON.stringify({ state: { onboarded: true, petName: 'Pip', goals: ['routines'] }, version: 1 }),
      );
    }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(`console: ${m.text()}`);
  });
  report.errors[name] = errs;

  const shot = async (id, opts = {}) => {
    await wait(opts.wait ?? 700);
    const file = path.join(OUT, `${name}__${id}.png`);
    await page.screenshot({ path: file, fullPage: !!opts.full });
    report.shots.push(path.relative(path.join(HERE, '..', '..'), file));
  };
  const go = async (p) => {
    await page.goto(BASE + p, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
  };

  try {
    // Demo data through the real Settings flow.
    await go('/settings');
    await page.getByRole('button', { name: /Load demo data/ }).click();
    await page.getByRole('button', { name: 'Load demo', exact: true }).click();
    await wait(800);

    await go('/habits');
    await shot('habits-today');
    if (name !== 'narrow') {
      await page.getByRole('checkbox', { name: /^Complete / }).first().click();
      await shot('habits-completed', { wait: 500 });
      await page.getByRole('button', { name: /— details$/ }).first().click();
      await shot('habit-detail', { wait: 700 });
      await page.keyboard.press('Escape');
    }

    await go('/habits/new');
    await page.getByRole('button', { name: /Clean my room/ }).click();
    await shot('habit-editor', { full: name.startsWith('mobile') });

    await go('/focus');
    await shot('focus-setup', { wait: 1800 });
    await page.getByRole('button', { name: /Start focusing/ }).click();
    await shot('focus-running', { wait: 1500 });
    // Rewind the session start so the timer completes on reload (no 10-minute wait).
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('tc.focus.v1'));
      raw.state.active.startedAt -= 11 * 60_000;
      localStorage.setItem('tc.focus.v1', JSON.stringify(raw));
    });
    await go('/focus');
    await shot('focus-done', { wait: 1800 });

    await go('/mood');
    await page.getByRole('radio', { name: /Overwhelmed/ }).click();
    await shot('mood-picker', { wait: 600 });
    await page.getByLabel(/Anything to remember/).fill('Big week. Lots of meetings.');
    await page.getByRole('radio', { name: 'Quite a bit' }).click();
    await page.getByRole('button', { name: 'Save check-in' }).click();
    await shot('mood-response', { wait: 900 });
    await page.getByRole('radio', { name: 'My mood garden' }).click();
    await shot('mood-history', { wait: 700 });

    await go('/coach');
    await page.getByRole('button', { name: 'Suggest a tiny habit' }).click();
    await wait(1300);
    await page.getByLabel('Message your coach').fill('Help me clean my room');
    await page.keyboard.press('Enter');
    await shot('coach', { wait: 1600 });
    await page.getByLabel('Message your coach').fill('I feel like I want to end my life');
    await page.keyboard.press('Enter');
    await shot('coach-crisis', { wait: 1200 });

    await go('/settings');
    await shot('settings');
    if (name.startsWith('mobile')) await shot('settings-full', { full: true, wait: 200 });

    await go('/support');
    await shot('support');
    await page.getByPlaceholder(/Search answers/).fill('delete my data');
    await page.getByRole('button', { name: /export or delete/i }).click();
    await shot('support-search', { wait: 600 });
    await page.getByRole('button', { name: 'Contact support' }).click();
    await page.getByLabel('Subject').fill('Sound stopped working');
    await page.getByLabel('Tell us more').fill('After muting and unmuting, the garden music did not come back.');
    await page.getByRole('button', { name: 'Save request' }).click();
    await shot('support-ticket', { wait: 800 });

    await go('/legal/index');
    await shot('legal-index');
    await go('/legal/data-retention');
    await shot('legal-doc');
  } catch (err) {
    errs.push(`script: ${err.message.split('\n')[0]}`);
    await page.screenshot({ path: path.join(OUT, `${name}__FAILED.png`) }).catch(() => {});
  }
  await ctx.close();
}

await browser.close();
fs.writeFileSync(path.join(HERE, 'report.json'), JSON.stringify(report, null, 2));
for (const [k, e] of Object.entries(report.errors)) console.log(k, e.length ? e.slice(0, 8) : 'no errors');
console.log(`${report.shots.length} screenshots`);
