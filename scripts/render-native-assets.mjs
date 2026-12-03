#!/usr/bin/env node
/**
 * The phone apps' icons and launch images, drawn from the web app's icon (public/icons/icon.svg) with Playwright's
 * Chromium, like scripts/render-icons.mjs. Run after changing the icon (or the app's name/look):
 *   node scripts/render-native-assets.mjs
 *
 * iOS (ios/App/App/Assets.xcassets): the 1024 px App Store icon (square, opaque: iOS rounds the corners), and the
 * launch image in a light (day sky) and a dark (night sky) version.
 * Android (android/app/src/main/res): launcher icons (legacy square and round, adaptive foreground and monochrome for
 * themed icons), the legacy launch images, and the small white status-bar icon for notifications.
 */
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';

const DAY_SKY = '#a9d6f6'; // the splash's day sky (web manifest background_color, capacitor.config.ts)
const NIGHT_SKY = '#0f1d52'; // the splash's night sky (index.html boot sky, night)
const svg = await readFile('public/icons/icon.svg', 'utf8');
/** The icon's own art: everything inside its 512 px box. */
const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
/** The companion alone (the transformed group), and its box in icon units. */
const companion = /<g transform="translate\(56 46\) scale\(4\)">[\s\S]*?<\/g>/.exec(svg)[0];
const COMPANION_BOX = '126 72 260 352';
const defs = /<defs>[\s\S]*?<\/defs>/.exec(svg)[0];

const full = (size, { square = false } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">${square ? inner.replace('rx="116"', 'rx="0"') : inner}</svg>`;
const figure = (width, { white = false } = {}) => {
  const g = white ? companion.replace(/fill="[^"]*"/g, 'fill="#fff"').replace(/stroke="[^"]*"/g, 'stroke="#fff"').replace(/opacity="[^"]*"/g, '') : companion;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${COMPANION_BOX}" width="${width}" height="${(width * 352) / 260}">${white ? '' : defs}${g}</svg>`;
};

const browser = await chromium.launch();
const page = await browser.newPage();

/** Draw `html` (centred on `bg`) at w×h and save it; `opaque` writes RGB without an alpha channel. */
async function shot(path, w, h, html, { bg = 'transparent', radius = '0', opaque = false } = {}) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(
    `<html><body style="margin:0;width:${w}px;height:${h}px;display:grid;place-items:center;overflow:hidden;background:transparent">` +
      `<div style="width:${w}px;height:${h}px;display:grid;place-items:center;background:${bg};border-radius:${radius};overflow:hidden">${html}</div></body></html>`,
  );
  const buf = await page.screenshot({ omitBackground: !opaque, type: 'png' });
  await mkdir(dirname(path), { recursive: true });
  if (!opaque) return writeFile(path, buf);
  const src = PNG.sync.read(buf);
  const rgb = PNG.sync.write(src, { colorType: 2, inputHasAlpha: true });
  return writeFile(path, rgb);
}

// ---------- iOS ----------
const IOS = 'ios/App/App/Assets.xcassets';
await shot(`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 1024, full(1024, { square: true }), { opaque: true });
const splashIcon = Math.round(2732 * 0.15);
for (const [suffix, bg] of [
  ['', DAY_SKY],
  ['-dark', NIGHT_SKY],
]) {
  for (const n of ['', '-1', '-2']) {
    await shot(`${IOS}/Splash.imageset/splash-2732x2732${suffix}${n}.png`, 2732, 2732, full(splashIcon), { bg, opaque: true });
  }
}
const scales = [
  ['', '3x'],
  ['-1', '2x'],
  ['-2', '1x'],
];
await writeFile(
  `${IOS}/Splash.imageset/Contents.json`,
  JSON.stringify(
    {
      images: scales.flatMap(([n, scale]) => [
        { idiom: 'universal', filename: `splash-2732x2732${n}.png`, scale },
        { idiom: 'universal', filename: `splash-2732x2732-dark${n}.png`, scale, appearances: [{ appearance: 'luminosity', value: 'dark' }] },
      ]),
      info: { version: 1, author: 'xcode' },
    },
    null,
    2,
  ) + '\n',
);

// ---------- Android ----------
const RES = 'android/app/src/main/res';
const DENSITIES = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
];
for (const [d, k] of DENSITIES) {
  const legacy = Math.round(48 * k);
  const adaptive = Math.round(108 * k);
  await shot(`${RES}/mipmap-${d}/ic_launcher.png`, legacy, legacy, full(legacy));
  await shot(`${RES}/mipmap-${d}/ic_launcher_round.png`, legacy, legacy, full(legacy, { square: true }), { radius: '50%' });
  // adaptive layers: the figure stays inside the 66 dp safe circle (≈ 57 % of the 108 dp canvas tall)
  await shot(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, adaptive, adaptive, figure(Math.round(adaptive * 0.42)));
  await shot(`${RES}/mipmap-${d}/ic_launcher_monochrome.png`, adaptive, adaptive, figure(Math.round(adaptive * 0.42), { white: true }));
  // notifications: a white figure on transparent, 24 dp with 2 dp of air
  const stat = Math.round(24 * k);
  await shot(`${RES}/drawable-${d}/ic_stat_tiny_coach.png`, stat, stat, figure(Math.round(stat * 0.62), { white: true }));
}
// legacy launch images (before Android 12), same sizes as Capacitor's template
const SPLASHES = [
  ['drawable', 480, 320],
  ['drawable-port-mdpi', 320, 480],
  ['drawable-port-hdpi', 480, 800],
  ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600],
  ['drawable-port-xxxhdpi', 1280, 1920],
  ['drawable-land-mdpi', 480, 320],
  ['drawable-land-hdpi', 800, 480],
  ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960],
  ['drawable-land-xxxhdpi', 1920, 1280],
];
for (const [dir, w, h] of SPLASHES) {
  await shot(`${RES}/${dir}/splash.png`, w, h, full(Math.round(Math.min(w, h) * 0.3)), { bg: DAY_SKY, opaque: true });
}

await browser.close();
console.log('native icons and launch images written');
