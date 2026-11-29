// Regenerates the companion shots in docs/showcase/ against a running dev server.
// Usage: npm run dev  (then)  node scripts/capture-showcase.mjs [--base http://127.0.0.1:5173]
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const argv = process.argv.slice(2);
const base = argv.includes('--base') ? argv[argv.indexOf('--base') + 1] : 'http://127.0.0.1:5173';
const out = 'docs/showcase';
const tmp = 'artifacts/showcase-raw';
await mkdir(tmp, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const wait = (p, ms) => p.waitForTimeout(ms);

async function context(viewport, mobile = false, scheme = 'light') {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: scheme });
  await ctx.addInitScript(() => sessionStorage.setItem('tc.splash.seen', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  return { ctx, page };
}

async function hooks(page) {
  await page.waitForFunction(() => !!window.__THREE_GAME_TEST_HOOKS__, null, { timeout: 30000 });
}

async function shot(page, name, type = 'jpeg') {
  await page.screenshot({ path: `${out}/${name}`, type, ...(type === 'jpeg' ? { quality: 88 } : {}) });
  console.log('wrote', name);
}

// 1) Studio portraits of every hatched form (desktop) + raw frames for the lineup.
{
  const { ctx, page } = await context({ width: 1280, height: 800 });
  await page.goto(`${base}/studio`);
  await hooks(page);
  await wait(page, 1500);
  const names = { 1: '01-sprout', 2: '13-budling', 3: '02-blossom', 4: '03-starbloom', 5: '14-prism' };
  for (const s of [1, 2, 3, 4, 5]) {
    await page.evaluate((s) => window.__THREE_GAME_TEST_HOOKS__.setState(`stage=${s};hour=10.5;env=env-meadow;asleep=0`), s);
    await wait(page, 2200);
    await shot(page, `${names[s]}.jpg`);
    await page.screenshot({ path: `${tmp}/line-${s}.png`, clip: { x: 390, y: 60, width: 500, height: 560 } });
  }
  await ctx.close();
}

// 2) Prism Guardian on a phone.
{
  const { ctx, page } = await context({ width: 390, height: 844 }, true);
  await page.goto(`${base}/studio`);
  await hooks(page);
  await wait(page, 1500);
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__.setState('stage=5;hour=11;env=env-meadow;asleep=0'));
  await wait(page, 2400);
  await shot(page, '04-prism-mobile.jpg');
  await ctx.close();
}

// 3) Home at dusk with a real Blossom save (desktop, dark UI).
{
  const { ctx, page } = await context({ width: 1280, height: 800 }, false, 'dark');
  await page.goto(`${base}/welcome`);
  await page.waitForFunction(() => !!window.__TC_DEV__, null, { timeout: 30000 });
  await page.evaluate(() => {
    window.__TC_DEV__.seedDemo();
    const prof = JSON.parse(localStorage.getItem('tc.profile.v1'));
    Object.assign(prof.state, { onboarded: true, tutorialDone: true });
    localStorage.setItem('tc.profile.v1', JSON.stringify(prof));
    const prog = JSON.parse(localStorage.getItem('tc.progress.v1'));
    Object.assign(prog.state, { stage: 3, xpTotal: 310, pendingEvolution: null });
    localStorage.setItem('tc.progress.v1', JSON.stringify(prog));
  });
  await page.goto(`${base}/`);
  await hooks(page);
  await wait(page, 1500);
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__.setState('hour=18.6;asleep=0'));
  await wait(page, 2600);
  await shot(page, '05-home-dusk.jpg');
  await ctx.close();
}

// 4) Evolution: Budling charging, then the Blossom reveal (desktop studio).
{
  const { ctx, page } = await context({ width: 1280, height: 800 });
  await page.goto(`${base}/studio`);
  await hooks(page);
  await wait(page, 1500);
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__.setState('stage=2;hour=16.5;env=env-meadow;asleep=0'));
  await wait(page, 1800);
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__.setState('evolve=3'));
  await wait(page, 1500);
  await shot(page, '10-evolution-charge.jpg');
  await wait(page, 2900);
  await shot(page, '08-evolution-reveal.jpg');
  await ctx.close();
}

await browser.close();
console.log('raw lineup frames in', tmp);
