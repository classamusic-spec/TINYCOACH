// Little Sprouts visual QA: screenshots at 390x844 and 1280x800, console + network audit.
// Usage: node artifacts/little-sprouts/capture.mjs [baseUrl] [onlyScenario]
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5174';
const ONLY = process.argv[3] ?? null;
const OUT = dirname(fileURLToPath(import.meta.url));
mkdirSync(join(OUT, 'shots'), { recursive: true });

const ALL = ['water', 'sunshine', 'color', 'shapes', 'animals', 'counting', 'cleanup', 'music', 'bubbles', 'feelings', 'memory', 'bedtime'];

function lsState({ active = true, completions = {}, stars = 0, stickers = [], elapsedMs = 0, limitMin = 10, voice = false, pin = false } = {}) {
  return JSON.stringify({
    state: {
      parent: {
        enabledActivities: ALL,
        sessionLimitMin: limitMin,
        countingMax: 5,
        memoryPairs: 3,
        voice,
        volume: 0.6,
        reducedMotion: false,
        allWorldsOpen: false,
        pinHash: pin ? 'sha256:x' : null,
        pinSalt: pin ? 'x' : null,
      },
      progress: {
        stars,
        stickers,
        completions,
        plays: completions,
        secondsPlayed: 754,
        sessionsPlayed: 3,
        lastWorld: 'sunny-garden',
        pendingUnlock: null,
      },
      session: { active, startedAt: Date.now(), elapsedMs, limitMin },
    },
    version: 1,
  });
}

const PROGRESS = {
  completions: { water: 2, sunshine: 1, counting: 1, color: 1, bubbles: 1 },
  stars: 6,
  stickers: ['st-watering-can', 'st-raindrop', 'st-sun', 'st-flower', 'st-world-sunny', 'st-balloon', 'st-bubble'],
};

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'desktop', width: 1280, height: 800, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];

const report = { base: BASE, scenarios: [], consoleErrors: [], pageErrors: [], foreignRequests: [], requestCount: 0 };

async function newPage(browser, vp, ls) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
  });
  await context.addInitScript(
    ([lsJson]) => {
      try {
        localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true, petName: 'Pip', displayName: '', goals: [], demo: false, wantsLittleSprouts: true, consents: [], createdAt: new Date().toISOString() }, version: 1 }));
        if (lsJson && !sessionStorage.getItem('ls-seeded')) {
          localStorage.setItem('tc.littleSprouts.v1', lsJson);
          sessionStorage.setItem('ls-seeded', '1');
        }
      } catch {}
    },
    [ls],
  );
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') report.consoleErrors.push({ vp: vp.name, url: page.url(), text: m.text().slice(0, 300) });
  });
  page.on('pageerror', (e) => report.pageErrors.push({ vp: vp.name, url: page.url(), text: String(e).slice(0, 300) }));
  page.on('request', (r) => {
    report.requestCount += 1;
    const u = new URL(r.url());
    const local = (u.hostname === '127.0.0.1' || u.hostname === 'localhost') && u.port === new URL(BASE).port;
    if (!local && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) {
      report.foreignRequests.push({ vp: vp.name, page: page.url(), url: r.url() });
    }
  });
  return { context, page };
}

async function shot(page, vp, name) {
  const file = join(OUT, 'shots', `${name}--${vp.name}.png`);
  await page.screenshot({ path: file });
  report.scenarios.push({ name, vp: vp.name, file });
}

async function hold(page, selector, ms = 2300) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

async function answerGate(page) {
  const q = await page.locator('#ls-gate-title ~ div p.text-lg').first().textContent();
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const m = q.match(/What is (\w+) plus (\w+)\?/);
  const ans = words.indexOf(m[1]) + words.indexOf(m[2]);
  await page.getByRole('button', { name: String(ans), exact: true }).click();
}

const scenarios = {
  async 'parent-gate'(browser, vp) {
    const { context, page } = await newPage(browser, vp, lsState({ active: false }));
    await page.goto(`${BASE}/parent`);
    await page.waitForTimeout(900);
    await shot(page, vp, '01-parent-gate-hold');
    await hold(page, '[aria-label="Press and hold for two seconds"]');
    await page.waitForTimeout(400);
    await shot(page, vp, '02-parent-gate-question');
    await answerGate(page);
    await page.waitForTimeout(700);
    await shot(page, vp, '03-parent-dashboard');
    await page.screenshot({ path: join(OUT, 'shots', `03b-parent-dashboard-full--${vp.name}.png`), fullPage: true });
    await context.close();
  },
  async 'start-and-map'(browser, vp) {
    const { context, page } = await newPage(browser, vp, lsState({ active: false, ...PROGRESS }));
    await page.goto(`${BASE}/little-sprouts`);
    await page.waitForTimeout(700);
    await shot(page, vp, '04-start-grownup-needed');
    await hold(page, '[aria-label="Press and hold for two seconds"]');
    await page.waitForTimeout(300);
    await answerGate(page);
    await page.waitForTimeout(1600);
    await shot(page, vp, '05-world-map');
    await context.close();
  },
  async 'map-fresh'(browser, vp) {
    const { context, page } = await newPage(browser, vp, lsState({ active: true }));
    await page.goto(`${BASE}/little-sprouts`);
    await page.waitForTimeout(1400);
    await shot(page, vp, '06-world-map-new-player');
    await context.close();
  },
  async games(browser, vp) {
    const actions = {
      water: async (p) => p.getByRole('button', { name: /Watering can/ }).click(),
      sunshine: async (p) => p.getByRole('button', { name: /A cloud/ }).first().click(),
      color: async (p) => p.getByRole('button', { name: /balloon/ }).first().click(),
      shapes: async (p) => p.getByRole('button', { name: /shape$/ }).first().click(),
      animals: async (p) => p.getByRole('button', { name: 'Puppy' }).click(),
      counting: async (p) => {
        for (let k = 0; k < 2; k += 1) {
          const items = p.getByRole('button', { name: 'Tap to count' });
          if ((await items.count()) === 0) break;
          await items.first().click();
          await p.waitForTimeout(200);
        }
      },
      cleanup: async (p) => p.getByRole('button', { name: /Teddy bear/ }).click(),
      music: async (p) => p.getByRole('button', { name: 'Music flower 3' }).click(),
      bubbles: async (p) => p.waitForTimeout(2600),
      feelings: async () => {},
      memory: async (p) => p.getByRole('button', { name: 'Face-down card' }).first().click(),
      bedtime: async (p) => p.getByRole('button', { name: /Blanket — tap/ }).click(),
    };
    const { context, page } = await newPage(browser, vp, lsState({ active: true, ...PROGRESS, completions: Object.fromEntries(ALL.map((a) => [a, 1])), stars: 12 }));
    for (const id of ALL) {
      await page.goto(`${BASE}/little-sprouts/play/${id}`);
      await page.waitForTimeout(1300);
      try {
        await actions[id](page);
      } catch (e) {
        report.scenarios.push({ name: `game-${id}`, vp: vp.name, actionError: String(e).slice(0, 200) });
      }
      await page.waitForTimeout(id === 'water' ? 700 : 900);
      await shot(page, vp, `10-game-${id}`);
    }
    await context.close();
  },
  async reward(browser, vp) {
    const { context, page } = await newPage(browser, vp, lsState({ active: true, ...PROGRESS }));
    await page.goto(`${BASE}/little-sprouts/play/water`);
    await page.waitForTimeout(1200);
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: /Watering can/ }).click();
      await page.waitForTimeout(1700);
    }
    await page.waitForTimeout(2300);
    await shot(page, vp, '20-reward');
    await context.close();
  },
  async rest(browser, vp) {
    const { context, page } = await newPage(browser, vp, lsState({ active: true, elapsedMs: 11 * 60_000, limitMin: 10, ...PROGRESS }));
    await page.goto(`${BASE}/little-sprouts`);
    await page.waitForTimeout(1500);
    await shot(page, vp, '30-session-limit-rest');
    await hold(page, '[aria-label^="Grown-ups: press and hold"]', 1500);
    await page.waitForTimeout(300);
    await hold(page, '[aria-label="Press and hold for two seconds"]');
    await page.waitForTimeout(300);
    await answerGate(page);
    await page.waitForTimeout(500);
    await shot(page, vp, '31-parent-menu-after-limit');
    await context.close();
  },
  async stickers(browser, vp) {
    const { context, page } = await newPage(browser, vp, lsState({ active: true, ...PROGRESS }));
    await page.goto(`${BASE}/little-sprouts/stickers`);
    await page.waitForTimeout(1000);
    await shot(page, vp, '40-sticker-book');
    await context.close();
  },
};

const browser = await chromium.launch();
try {
  for (const vp of VIEWPORTS) {
    for (const [name, fn] of Object.entries(scenarios)) {
      if (ONLY && ONLY !== name) continue;
      try {
        await fn(browser, vp);
      } catch (e) {
        report.scenarios.push({ name, vp: vp.name, error: String(e).slice(0, 400) });
      }
    }
  }
} finally {
  await browser.close();
}
writeFileSync(join(OUT, 'qa-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ shots: report.scenarios.filter((s) => s.file).length, errors: report.scenarios.filter((s) => s.error || s.actionError), consoleErrors: report.consoleErrors.length, pageErrors: report.pageErrors, foreignRequests: report.foreignRequests.length, requests: report.requestCount }, null, 2));
