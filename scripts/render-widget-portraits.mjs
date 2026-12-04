#!/usr/bin/env node
/**
 * The iPhone widget's portraits of the companion (b7 native), drawn from the app's own 2D art
 * (src/features/home/StagePortrait.tsx, loaded through Vite's SSR loader and rendered to static SVG) with Playwright's
 * Chromium, like scripts/render-native-assets.mjs. Run after changing the portraits:
 *   npm run native:portraits
 *
 * Writes ios/App/TinyCoachWidget/Assets.xcassets:
 * - form-<n>.imageset for each form 0–5 (0 Seedling Pod … 5 Prism Guardian), awake (the seed's eyes are always closed);
 * - form-<n>-asleep.imageset for forms 1–5, eyes closed (the widget's "Resting");
 * each with a dark-appearance version that wears the cream die-cut rim StagePortrait wears in dark mode, so the ink
 * reads on the night sky. PNG at 3x for a 96 pt box, transparent around the figure.
 */
import { chromium } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const CATALOG = 'ios/App/TinyCoachWidget/Assets.xcassets';
/** 96 pt at 3x. */
const PX = 288;
/** The figure inside the box (StagePortrait draws a little outside its own 100-unit box: auras, rims, stars). */
const FIGURE = 248;
const FORMS = [0, 1, 2, 3, 4, 5];

const vite = await createServer({
  configFile: false,
  root: process.cwd(),
  logLevel: 'error',
  plugins: [react()],
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  resolve: { alias: { '@': resolve('src') } },
});
const { StagePortrait } = await vite.ssrLoadModule('/src/features/home/StagePortrait.tsx');
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const svgOf = (stage, sleeping) => renderToStaticMarkup(createElement(StagePortrait, { stage, size: FIGURE, sleeping }));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: PX, height: PX }, deviceScaleFactor: 1 });

/** StagePortrait's dark-mode rim is a Tailwind class (`dark:[filter:var(--tc-rim)]`); here it is switched on by hand. */
const RIM_ON = '[class~="dark:[filter:var(--tc-rim)]"]{filter:var(--tc-rim)}';

async function shot(svg, dark) {
  await page.setContent(
    `<html><head><style>html,body{margin:0;background:transparent}${dark ? RIM_ON : ''}</style></head>` +
      `<body><div style="width:${PX}px;height:${PX}px;display:grid;place-items:center">${svg}</div></body></html>`,
  );
  return page.screenshot({ omitBackground: true, type: 'png' });
}

const contents = (name) =>
  JSON.stringify(
    {
      images: [
        { filename: `${name}.png`, idiom: 'universal', scale: '3x' },
        { appearances: [{ appearance: 'luminosity', value: 'dark' }], filename: `${name}-dark.png`, idiom: 'universal', scale: '3x' },
      ],
      info: { author: 'xcode', version: 1 },
    },
    null,
    2,
  ) + '\n';

// Start clean: only the portraits this script makes (other assets in the catalog stay).
await mkdir(CATALOG, { recursive: true });
for (const entry of await readdir(CATALOG)) {
  if (/^form-\d(-asleep)?\.imageset$/.test(entry)) await rm(join(CATALOG, entry), { recursive: true });
}

let count = 0;
for (const form of FORMS) {
  for (const asleep of form === 0 ? [false] : [false, true]) {
    const name = `form-${form}${asleep ? '-asleep' : ''}`;
    const dir = join(CATALOG, `${name}.imageset`);
    await mkdir(dir, { recursive: true });
    const svg = svgOf(form, asleep);
    await writeFile(join(dir, `${name}.png`), await shot(svg, false));
    await writeFile(join(dir, `${name}-dark.png`), await shot(svg, true));
    await writeFile(join(dir, 'Contents.json'), contents(name));
    count += 1;
  }
}

await browser.close();
await vite.close();
console.log(`widget portraits written: ${count} image sets (light and dark) in ${CATALOG}`);
