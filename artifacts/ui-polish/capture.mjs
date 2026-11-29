// UI polish screenshot harness: splash, onboarding, Home sheet/nav, coach marks.
// Usage: node artifacts/ui-polish/capture.mjs [variant ...] [--only scene,scene]
//   variants: mobile-light mobile-dark desktop-light desktop-dark
//   scenes:   splash onboarding home sink coach
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, process.env.OUT_DIR ?? 'shots');
fs.mkdirSync(OUT, { recursive: true });

const ALL = {
  'mobile-light': { viewport: { width: 390, height: 664 }, dpr: 2, scheme: 'light', mobile: true },
  'mobile-dark': { viewport: { width: 390, height: 664 }, dpr: 2, scheme: 'dark', mobile: true },
  'desktop-light': { viewport: { width: 1280, height: 800 }, dpr: 1, scheme: 'light', mobile: false },
  'desktop-dark': { viewport: { width: 1280, height: 800 }, dpr: 1, scheme: 'dark', mobile: false },
  'tall-dark': { viewport: { width: 390, height: 844 }, dpr: 2, scheme: 'dark', mobile: true },
};
const args = process.argv.slice(2);
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1].split(',') : null;
const pick = args.filter((a, i) => !a.startsWith('--') && (onlyIdx < 0 || i !== onlyIdx + 1));
const variants = Object.entries(ALL).filter(([k]) => (pick.length ? pick.includes(k) : k !== 'tall-dark'));
const want = (s) => !only || only.includes(s);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { errors: {}, shots: [] };
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function newPage(v, { skipSplash = true } = {}) {
  const ctx = await browser.newContext({
    viewport: v.viewport,
    deviceScaleFactor: v.dpr,
    colorScheme: v.scheme,
    isMobile: v.mobile,
    hasTouch: v.mobile,
  });
  if (skipSplash) await ctx.addInitScript(() => sessionStorage.setItem('tc.splash.seen', '1'));
  const page = await ctx.newPage();
  return { ctx, page };
}

for (const [name, v] of variants) {
  const errs = [];
  report.errors[name] = errs;
  const track = (page) => {
    page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errs.push(`console: ${m.text()}`);
    });
  };
  const shotOf = (page) => async (id, opts = {}) => {
    await wait(opts.wait ?? 700);
    const file = path.join(OUT, `${name}__${id}.png`);
    await page.screenshot({ path: file });
    report.shots.push(path.relative(path.join(HERE, '..', '..'), file));
  };

  try {
    if (want('splash')) {
      const { ctx, page } = await newPage(v, { skipSplash: false });
      track(page);
      const shot = shotOf(page);
      await page.goto(BASE + '/welcome', { waitUntil: 'domcontentloaded' });
      await shot('splash-a', { wait: 450 });
      await shot('splash-b', { wait: 800 });
      await page.waitForSelector('[aria-label="Loading Tiny Coach"]', { state: 'detached', timeout: 8000 });
      await shot('splash-after', { wait: 600 });
      await ctx.close();
    }

    if (want('onboarding')) {
      const { ctx, page } = await newPage(v);
      track(page);
      const shot = shotOf(page);
      await page.goto(BASE + '/welcome', { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => localStorage.clear());
      await page.goto(BASE + '/welcome', { waitUntil: 'domcontentloaded' });
      const steps = globalThis.__ONBOARD_STEPS__ ?? null;
      void steps;
      // Walk the flow by its visible primary actions; each step screenshot is numbered.
      const flow = JSON.parse(process.env.FLOW ?? '[]');
      let i = 0;
      await shot(`ob-${String(i++).padStart(2, '0')}`, { wait: 1600 });
      for (const step of flow) {
        if (step.check) await page.getByRole('checkbox').first().check();
        if (step.fill) await page.getByLabel(step.fill.label).fill(step.fill.value);
        if (step.pick) for (const p of step.pick) await page.getByRole('button', { name: new RegExp(p) }).first().click();
        if (step.swipe) {
          const box = await page.locator(step.swipe).boundingBox();
          if (box) {
            await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
            await page.mouse.down();
            await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, { steps: 8 });
            await page.mouse.up();
          }
        }
        if (step.click) await page.getByRole('button', { name: step.exact ? step.click : new RegExp(step.click) }).first().click();
        await shot(`ob-${String(i++).padStart(2, '0')}${step.tag ? '-' + step.tag : ''}`, { wait: step.wait ?? 900 });
      }
      await ctx.close();
    }

    if (want('home') || want('sink') || want('coach')) {
      const { ctx, page } = await newPage(v);
      track(page);
      const shot = shotOf(page);
      await ctx.addInitScript((tutorial) => {
        if (!localStorage.getItem('tc.profile.v1')) {
          localStorage.setItem(
            'tc.profile.v1',
            JSON.stringify({ state: { onboarded: true, petName: 'Pip', displayName: 'Sam', goals: ['routines'], tutorialDone: tutorial }, version: 1 }),
          );
        }
      }, !want('coach'));
      await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!window.__TC_DEV__, null, { timeout: 15000 });
      await page.evaluate(() => window.__TC_DEV__.seedDemo());
      await page.reload({ waitUntil: 'domcontentloaded' });
      await wait(2200);
      if (want('coach')) {
        await shot('coach-1', { wait: 1400 });
        for (let k = 2; k <= 4; k++) {
          const next = page.getByRole('button', { name: /^(Next|Got it|Let’s go)/ }).first();
          if (!(await next.count())) break;
          await next.click();
          await shot(`coach-${k}`, { wait: 900 });
        }
      }
      if (want('home')) {
        await shot('home', { wait: 800 });
        await page.getByRole('button', { name: /Expand today/ }).click().catch(() => {});
        await shot('home-expanded', { wait: 900 });
        await page.getByRole('button', { name: /Collapse today/ }).click().catch(() => {});
      }
      if (want('sink')) {
        await page.getByRole('button', { name: /Expand today/ }).click().catch(() => {});
        await wait(700);
        const btn = page.locator('section[aria-label$="routine"] button[aria-label^="Complete "]').first();
        await btn.click();
        await shot('sink-mid', { wait: 180 });
        await shot('sink-end', { wait: 1300 });
      }
      await ctx.close();
    }
  } catch (e) {
    errs.push(`harness: ${e.message.split('\n')[0]}`);
  }
}
await browser.close();
fs.writeFileSync(path.join(HERE, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.errors, null, 1));
console.log(report.shots.length, 'shots');
