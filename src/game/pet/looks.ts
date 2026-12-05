/**
 * b11 looks: every companion form's colors, in one table, for every look (rules/looks.ts `FormLook`: classic, spring,
 * summer, autumn, winter, night). A Supporter pack extra; the rig wears what `lookNow` decides.
 *
 * - **Classic** (`CLASSIC`) is the forms' own colors, exactly as the builders in PetRig.ts drew them before looks
 *   existed (owner reference sheets 1–5, D-039's glass Prism). PetRig builds every form from this table, so classic
 *   never drifts (tests/unit/pet-looks.test.ts compares every built color with a snapshot taken before the move).
 * - **The seasons and night** are worked out from classic, part by part, by what the part is (its `Role`: a body, a
 *   leaf, a petal, a crystal…), so each look stays true to the form: the shape, face and silhouette never change, only
 *   colors and a small touch (spring's blossom flecks, winter's frosted edges, the night look's soft glow in the
 *   accents). A few forms' hero colors are picked by hand where a rule alone would lose the form (`HAND`).
 * - Pure data and color maths, no three.js: the Wardrobe's Looks chips (features/garden/Looks.tsx) read it too.
 *
 * A `Swatch` uses ToonGlossOptions' own names (materials.ts), so a builder spreads one straight into its material.
 */
import type { FormLook } from '@/game/rules/looks';

/** One drawn part's colors (a ToonGloss material). The touches (`glow`, `frost`, `fleck`) are off when absent. */
export interface Swatch {
  top: string;
  bottom?: string;
  shade?: string;
  rimColor?: string;
  /** Jelly band, a leaf's inset, the glass's cool edge (uBandColor). */
  bandColor?: string;
  veinColor?: string;
  /** The pale rim just inside the ink (the Sprout's jelly edge). */
  innerRimColor?: string;
  emissive?: string;
  /** Night: the soft glow in the part's accents (leaf veins, petal edges, crystals), added light the bloom catches. */
  glow?: string;
  /** Winter: the frosted edge (leaf tips and edges, petal edges, crystal tips). */
  frost?: string;
  /** Spring: tiny blossom flecks on leaves and petals. */
  fleck?: string;
}

/** What a part is, which decides how each look recolors it. */
export type Role = 'body' | 'egg' | 'leaf' | 'ear' | 'iceleaf' | 'petal' | 'center' | 'stem' | 'crystal' | 'gem' | 'glass' | 'diamond';

export interface FormPalette {
  /** Each drawn part, by the name its builder gives it. */
  parts: Readonly<Record<string, Swatch>>;
  /** The ink lines, by name. */
  ink: Readonly<Record<string, string>>;
  /** The cheeks. */
  blush: string;
  /** The motes drifting round the form (the seed has none). */
  sparkle: string;
  /** A tint on the Blossom's golden aura card (white: its own gold). */
  aura: string;
}

interface FormSpec extends FormPalette {
  roles: Readonly<Record<string, Role>>;
  /** Ink lines that belong with a part (a bloom's ink follows its petals); others are plain ink. */
  inkRoles?: Readonly<Record<string, Role>>;
}

// ---------------------------------------------------------------- classic (the forms' own colors)

const WHITE = '#ffffff';

/** The six forms' classic colors (stage 0 … 5). Each value is exactly what its builder used before looks. */
export const CLASSIC: readonly FormSpec[] = [
  // 0 Seedling Pod: a pale speckled egg, a tiny curled sprout on top
  {
    parts: {
      body: { top: '#f3fbdf', bottom: '#d3ecb0', shade: '#b7c9a8', rimColor: '#fffbe6', bandColor: '#9ccf72' },
      stem: { top: '#9fd47a', bottom: '#6fae44', shade: '#8fa889', rimColor: WHITE },
      leaf: { top: '#b4e07c', bottom: '#8cc657', bandColor: '#6fae44', veinColor: '#4e8a33', shade: '#b9c9b0', rimColor: '#f4ffd8' },
    },
    roles: { body: 'egg', stem: 'stem', leaf: 'leaf' },
    ink: { main: '#2f5e2a' },
    blush: '#f4a0a0',
    sparkle: WHITE,
    aura: WHITE,
  },
  // 1 Sprout (ref 1): lime jelly ball, thick forest ink, two long almond leaves
  {
    parts: {
      body: { top: '#e8f8b0', bottom: '#dcf0a2', shade: '#e4ecd0', rimColor: '#f4ffd8', bandColor: '#a6cd7a', innerRimColor: '#f0ffcc' },
      leaf: { top: '#a2cd6a', bottom: '#94c260', bandColor: '#76a656', veinColor: '#c9e67d', shade: '#b9c9b0', rimColor: '#f4ffd8' },
    },
    roles: { body: 'body', leaf: 'leaf' },
    ink: { main: '#28552c' },
    blush: '#ffb2a8',
    sparkle: '#f4ffd0',
    aura: WHITE,
  },
  // 2 Budling: lime chibi, two broad leaves, one cream flower on a pale stalk
  {
    parts: {
      body: { top: '#b6e46c', bottom: '#b0e166', shade: '#e4edd2', rimColor: '#efffd0' },
      arm: { top: '#b0e166', bottom: '#acdf63', shade: '#e4edd2', rimColor: '#efffd0' },
      leaf: { top: '#4aa63e', bottom: '#3c9a36', bandColor: '#2d8a2d', veinColor: '#1d6a25', shade: '#b9c9b0', rimColor: '#e6ffd0' },
      stem: { top: '#dcf3c6', bottom: '#c6e9aa', shade: '#d4e2ba', rimColor: WHITE },
      petal: { top: '#fbf6d4', bottom: '#fbf6d4', shade: '#ece2d2', rimColor: WHITE },
      center: { top: '#f4d977', bottom: '#f4d977', shade: '#eed8a8', rimColor: WHITE },
    },
    roles: { body: 'body', arm: 'body', leaf: 'leaf', stem: 'stem', petal: 'petal', center: 'center' },
    ink: { main: '#1f4a2e' },
    blush: '#ffb2a8',
    sparkle: '#f4ffd0',
    aura: WHITE,
  },
  // 3 Blossom (ref 2): golden chibi, long leaf ears, a crown of pink, sky and lilac blooms over a cream daisy
  {
    parts: {
      body: { top: '#ffd43a', bottom: '#fdcc2c', shade: '#fbe9c4', rimColor: '#fff3b0', emissive: '#261a00' },
      arm: { top: '#fdcc2c', bottom: '#fcc828', shade: '#fbe9c4', rimColor: '#fff3b0', emissive: '#261a00' },
      ear: { top: '#fbc624', bottom: '#f8c322', bandColor: '#f8c322', veinColor: '#cf8f09', shade: '#f6dc9c', rimColor: '#fff3b0', emissive: '#1c1300' },
      stalk: { top: '#e2a81e', bottom: '#d69a14', shade: '#ead0a0', rimColor: WHITE },
      pink: { top: '#f38d9a', bottom: '#f38d9a', shade: '#ece2d2', rimColor: WHITE },
      sky: { top: '#82d9f4', bottom: '#82d9f4', shade: '#ece2d2', rimColor: WHITE },
      lilac: { top: '#a47bca', bottom: '#a47bca', shade: '#ece2d2', rimColor: WHITE },
      center: { top: '#f4dc7a', bottom: '#f4dc7a', shade: '#eed8a8', rimColor: WHITE },
      daisy: { top: '#fff6dc', bottom: '#fff6dc', shade: '#ece2d2', rimColor: WHITE },
      daisyCenter: { top: '#ffd63c', bottom: '#ffd63c', shade: '#eed8a8', rimColor: WHITE },
    },
    roles: { body: 'body', arm: 'body', ear: 'ear', stalk: 'stem', pink: 'petal', sky: 'petal', lilac: 'petal', center: 'center', daisy: 'petal', daisyCenter: 'center' },
    ink: { main: '#cf8f09', pink: '#c65a6e', sky: '#2a9fd0', lilac: '#5d3a9a', daisy: '#c98c21' },
    inkRoles: { main: 'ear', pink: 'petal', sky: 'petal', lilac: 'petal', daisy: 'center' },
    blush: '#ff9e6e',
    sparkle: '#ffe07a',
    aura: WHITE,
  },
  // 4 Starbloom (ref 3): midnight-blue starry chibi, double ink, a crystal crown, green leaves
  {
    parts: {
      body: { top: '#26449a', bottom: '#1f74a6', shade: '#c4cbee', rimColor: '#8fd0ff', emissive: '#030a1c' },
      arm: { top: '#2068a2', bottom: '#1f78a9', shade: '#c4cbee', rimColor: '#8fd0ff', emissive: '#030a1c' },
      // (the crystals' resting glow is their own deep color, dimmed by the builder: emissive × 0.12)
      crystalL: { top: '#f08ef0', bottom: '#b93fc2', shade: '#9a9ad8', rimColor: '#e8fbff', emissive: '#b93fc2' },
      crystalR: { top: '#8ff4f2', bottom: '#1fb4d0', shade: '#9a9ad8', rimColor: '#e8fbff', emissive: '#1fb4d0' },
      crystalC: { top: '#7cc0f8', bottom: '#2c63d2', shade: '#9a9ad8', rimColor: '#e8fbff', emissive: '#2c63d2' },
      leaf: { top: '#52a442', bottom: '#479838', bandColor: '#479838', veinColor: '#16493a', shade: '#b0c4a8', rimColor: '#e0ffd0' },
    },
    roles: { body: 'body', arm: 'body', crystalL: 'crystal', crystalR: 'crystal', crystalC: 'crystal', leaf: 'leaf' },
    ink: { main: '#134939', gold: '#c69713', crystalL: '#5a2378', crystalR: '#1a5a8a', crystalC: '#163a7c' },
    inkRoles: { gold: 'center', crystalL: 'crystal', crystalR: 'crystal', crystalC: 'crystal' },
    blush: '#ff9fcf',
    sparkle: '#cfefff',
    aura: WHITE,
  },
  // 5 Prism Guardian (ref 4, D-039): clear crystal glass, three gems, a pale diamond, icy leaves
  {
    parts: {
      body: { top: WHITE, bottom: '#d9e4fb', shade: '#dfe6f6', bandColor: '#8199e0', rimColor: WHITE, emissive: '#080a14' },
      arm: { top: WHITE, bottom: '#d9e4fb', shade: '#dfe6f6', bandColor: '#8199e0', rimColor: WHITE, emissive: '#080a14' },
      diamond: { top: WHITE, bottom: '#eef3ff', shade: '#e6ecfa', rimColor: WHITE, emissive: '#3a3c48' },
      leaf: { top: '#bdeee2', bottom: '#94d8cc', bandColor: '#6cbcc2', veinColor: WHITE, shade: '#c4d6dc', rimColor: WHITE, emissive: '#04100e' },
      // (the gems' resting glow is their top color, dimmed by the builder: emissive × 0.1)
      gemL: { top: '#ffdc84', bottom: '#f2a63c', shade: '#d8b8b0', rimColor: '#fffdf0', emissive: '#ffdc84' },
      gemR: { top: '#c6def6', bottom: '#8f9fe0', shade: '#d8b8b0', rimColor: '#fffdf0', emissive: '#c6def6' },
      gemC: { top: '#f8b4a8', bottom: '#c290d2', shade: '#d8b8b0', rimColor: '#fffdf0', emissive: '#f8b4a8' },
    },
    roles: { body: 'glass', arm: 'glass', diamond: 'diamond', leaf: 'iceleaf', gemL: 'gem', gemR: 'gem', gemC: 'gem' },
    ink: { main: '#4f5f9e', diamond: '#e8dca8', leaf: '#3f7f8a' },
    inkRoles: { diamond: 'diamond', leaf: 'iceleaf' },
    blush: '#ffb2a8',
    sparkle: '#fff6d8',
    aura: WHITE,
  },
];

// ---------------------------------------------------------------- color maths (sRGB hex, HSL)

type HSL = [number, number, number];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function toHsl(hex: string): HSL {
  const [r, g, b] = toRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

export function fromHsl(h: number, s: number, l: number): string {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = clamp01(s);
  const ll = clamp01(l);
  if (ss === 0) return toHex(ll, ll, ll);
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;
  const f = (t: number) => {
    const x = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return toHex(f(hh + 1 / 3), f(hh), f(hh - 1 / 3));
}

/** Blend two colors (sRGB), `t` of the way to `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = toRgb(a);
  const [r2, g2, b2] = toRgb(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

interface Tune {
  /** Pull the hue toward `[target°, amount 0..1]` (the short way round). */
  hue?: [number, number];
  /** Saturation × this. */
  s?: number;
  /** Lightness + this. */
  l?: number;
  /** Lightness × this (before `l`). */
  lMul?: number;
  /** Then blend toward this color. */
  toward?: [string, number];
}

function tune(hex: string, t: Tune): string {
  let [h, s, l] = toHsl(hex);
  if (t.hue && s > 0.04) {
    const d = ((t.hue[0] - h + 540) % 360) - 180;
    h += d * t.hue[1];
  }
  if (t.s !== undefined) s *= t.s;
  if (t.lMul !== undefined) l *= t.lMul;
  if (t.l !== undefined) l += t.l;
  let out = fromHsl(h, s, l);
  if (t.toward) out = mixHex(out, t.toward[0], t.toward[1]);
  return out;
}

/** A hue is green or cool (yellow-green round to violet): pulling it cooler or fresher stays on that side. */
const coolHue = (h: number) => h >= 62 && h <= 300;

// ---------------------------------------------------------------- the looks

type ColorField = 'top' | 'bottom' | 'shade' | 'rimColor' | 'bandColor' | 'veinColor' | 'innerRimColor' | 'emissive';
const COLOR_FIELDS: readonly ColorField[] = ['top', 'bottom', 'shade', 'rimColor', 'bandColor', 'veinColor', 'innerRimColor', 'emissive'];

/** Pale fields (the shade tint, the rim light, the inner rim) take only a share of a look's change. */
const soft = (field: ColorField) => field === 'shade' || field === 'rimColor' || field === 'innerRimColor';

/** A hue's glow for the night look: the part's own hue, bright, as added light (a darker hex glows less). */
function glowOf(hex: string, light = 0.42, sat = 0.85): string {
  const [h, s] = toHsl(hex);
  if (s < 0.2) return fromHsl(44, 0.5, light * 0.8); // cream and white parts: a warm, low glow
  return fromHsl(h, sat, light);
}

/** Autumn's leaves: russet, amber and gold by layer (the tops gold, the undersides russet, the insets rust). */
function autumnLeaf(field: ColorField, hex: string): string {
  const [, s, l] = toHsl(hex);
  switch (field) {
    case 'top':
      return fromHsl(36, Math.max(0.68, s), Math.min(0.66, Math.max(0.5, l + 0.04)));
    case 'bottom':
      return fromHsl(25, Math.max(0.66, s), Math.min(0.6, Math.max(0.44, l)));
    case 'bandColor':
      return fromHsl(15, Math.max(0.62, s), Math.min(0.5, Math.max(0.36, l - 0.02)));
    case 'veinColor':
      // a pale vein stays pale (gold on the Sprout's leaves), a dark one goes deep brown
      return l > 0.55 ? fromHsl(44, 0.75, 0.68) : fromHsl(14, 0.6, Math.max(0.2, Math.min(0.3, l)));
    case 'shade':
      return mixHex(hex, '#dcc2a8', 0.7);
    case 'rimColor':
      return mixHex(hex, '#ffe6bc', 0.7);
    default:
      return hex;
  }
}

/** How each look recolors one field of a part, by the part's role. */
const LOOKS: Record<Exclude<FormLook, 'classic'>, (role: Role, field: ColorField, hex: string) => string> = {
  spring: (role, field, hex) => {
    if (field === 'emissive') return hex;
    const k = soft(field) ? 0.4 : 1;
    switch (role) {
      case 'leaf':
      case 'stem':
        return tune(hex, { hue: [90, 0.55 * k], s: 1 + 0.12 * k, l: (role === 'leaf' ? 0.1 : 0.06) * k });
      case 'ear':
        return tune(hex, { hue: [54, 0.4 * k], l: 0.07 * k });
      case 'iceleaf':
        return tune(hex, { hue: [140, 0.3 * k], l: 0.03 * k });
      case 'petal':
        return tune(hex, { toward: ['#ffc0d2', 0.42 * k] });
      case 'center':
        return tune(hex, { l: 0.03 * k });
      case 'crystal':
      case 'gem':
      case 'diamond':
        return tune(hex, { toward: ['#ffd2e6', 0.24 * k], l: 0.02 * k });
      case 'glass':
        return field === 'top' ? hex : tune(hex, { toward: ['#f2a8cc', (field === 'bandColor' ? 0.4 : 0.3) * k] });
      case 'egg':
        return field === 'bandColor' ? '#f2a6bf' : tune(hex, { toward: ['#fff0f4', 0.25 * k] });
      default:
        return tune(hex, coolHue(toHsl(hex)[0]) ? { hue: [88, 0.26 * k], l: 0.05 * k, s: 1 + 0.08 * k } : { hue: [52, 0.3 * k], l: 0.04 * k, toward: ['#fff0f2', 0.08 * k] });
    }
  },
  summer: (role, field, hex) => {
    if (field === 'emissive') return hex;
    const k = soft(field) ? 0.4 : 1;
    switch (role) {
      case 'leaf':
      case 'stem':
        return tune(hex, { hue: [106, 0.3 * k], s: 1 + 0.22 * k, l: -0.02 * k });
      case 'ear':
        return tune(hex, { hue: [40, 0.35 * k], s: 1 + 0.12 * k });
      case 'iceleaf':
        return tune(hex, { hue: [172, 0.25 * k], s: 1 + 0.3 * k });
      case 'petal':
      case 'center':
      case 'crystal':
      case 'gem':
        return tune(hex, { s: 1 + 0.24 * k, l: -0.01 * k });
      case 'glass':
        return field === 'top' ? hex : tune(hex, { toward: ['#f6c060', (field === 'bandColor' ? 0.42 : 0.28) * k] });
      case 'diamond':
        return tune(hex, { toward: ['#fff0c8', 0.3 * k] });
      case 'egg':
        return field === 'bandColor' ? tune(hex, { s: 1.25, hue: [100, 0.3] }) : tune(hex, { toward: ['#fff6d8', 0.25 * k] });
      default:
        return tune(hex, { hue: [44, 0.08 * k], s: 1 + 0.16 * k });
    }
  },
  autumn: (role, field, hex) => {
    if (field === 'emissive') return role === 'body' || role === 'ear' ? tune(hex, { hue: [24, 0.5] }) : hex;
    const k = soft(field) ? 0.4 : 1;
    switch (role) {
      case 'leaf':
        return autumnLeaf(field, hex);
      case 'stem':
        return tune(hex, { hue: [36, 0.75 * k], s: 0.85, l: -0.02 * k });
      case 'ear':
        return tune(hex, { hue: [31, 0.6 * k], s: 1 + 0.04 * k, l: -0.05 * k });
      case 'iceleaf':
        return tune(hex, { hue: [34, 0.9 * k], s: 0.9, l: -0.02 * k });
      case 'petal':
        return tune(hex, { toward: ['#e2904a', 0.45 * k] });
      case 'center':
        return tune(hex, { hue: [32, 0.5 * k], s: 1 + 0.1 * k, l: -0.05 * k });
      case 'crystal':
      case 'gem':
        return tune(hex, { toward: ['#e0904a', 0.32 * k] });
      case 'glass':
        return field === 'top' ? hex : tune(hex, { toward: ['#e6984a', (field === 'bandColor' ? 0.5 : 0.35) * k] });
      case 'diamond':
        return tune(hex, { toward: ['#ffe2b8', 0.4 * k] });
      case 'egg':
        return field === 'bandColor' ? '#d99a4e' : tune(hex, { toward: ['#fbe6c4', 0.45 * k] });
      default:
        // warm bodies: a lime turns golden-olive, the gold deepens (a little less saturated, never neon)
        return tune(hex, { hue: [36, 0.32 * k], s: 1 - 0.1 * k, l: -0.03 * k });
    }
  },
  winter: (role, field, hex) => {
    if (field === 'emissive') return hex;
    const k = soft(field) ? 0.4 : 1;
    const cool = coolHue(toHsl(hex)[0]);
    switch (role) {
      case 'leaf':
      case 'stem':
        return tune(hex, { hue: [158, 0.4 * k], s: 1 - 0.3 * k, l: 0.06 * k });
      case 'iceleaf':
        return tune(hex, { hue: [196, 0.45 * k], l: 0.05 * k });
      case 'petal':
      case 'center':
        return tune(hex, { s: 1 - 0.3 * k, l: 0.06 * k, toward: ['#eef6ff', 0.25 * k] });
      case 'crystal':
      case 'gem':
      case 'diamond':
        return tune(hex, { toward: ['#e6f6ff', 0.26 * k] });
      case 'glass':
        return field === 'top' ? hex : tune(hex, { toward: ['#a6dcf4', (field === 'bandColor' ? 0.45 : 0.32) * k] });
      case 'egg':
        return field === 'bandColor' ? '#a8c6dc' : tune(hex, { toward: ['#eef6fb', 0.5 * k] });
      default:
        // warm forms (the golden Blossom) pale and soften; green and blue ones cool a little
        return cool ? tune(hex, { hue: [196, 0.14 * k], s: 1 - 0.18 * k, l: 0.05 * k }) : tune(hex, { s: 1 - 0.22 * k, l: 0.06 * k, toward: ['#f4f8ff', 0.12 * k] });
    }
  },
  night: (role, field, hex) => {
    if (field === 'emissive') return hex;
    const k = soft(field) ? 0.4 : 1;
    switch (role) {
      case 'leaf':
      case 'stem':
        return tune(hex, { hue: [162, 0.22 * k], s: 1 + 0.1 * k, lMul: 1 - 0.22 * k });
      case 'glass':
        return field === 'top' ? mixHex(hex, '#dfe6ff', 0.4) : tune(hex, { s: 1 + 0.2 * k, lMul: 1 - 0.16 * k });
      case 'diamond':
        return tune(hex, { toward: ['#c8d2ff', 0.3 * k] });
      case 'egg':
        return field === 'bandColor' ? tune(hex, { hue: [160, 0.3], lMul: 0.85 }) : tune(hex, { toward: ['#c8dcd4', 0.3 * k] });
      case 'body':
        return coolHue(toHsl(hex)[0]) ? tune(hex, { hue: [232, 0.08 * k], s: 1 + 0.1 * k, lMul: 1 - 0.16 * k }) : tune(hex, { s: 1 + 0.06 * k, lMul: 1 - 0.12 * k });
      default:
        return tune(hex, { s: 1 + 0.14 * k, lMul: 1 - 0.14 * k });
    }
  },
};

/** The touch each look adds to a part, by role (its color from the part's own classic colors). */
function touches(look: Exclude<FormLook, 'classic'>, role: Role, sw: Swatch): Pick<Swatch, 'glow' | 'frost' | 'fleck'> {
  if (look === 'spring') {
    if (role === 'leaf' || role === 'ear' || role === 'iceleaf') return { fleck: '#ffc8da' };
    if (role === 'petal') return { fleck: '#fffafc' };
    return {};
  }
  if (look === 'winter') {
    if (role === 'leaf' || role === 'ear' || role === 'iceleaf' || role === 'petal' || role === 'crystal' || role === 'gem' || role === 'diamond' || role === 'stem') return { frost: '#f2f9ff' };
    return {};
  }
  if (look === 'night') {
    switch (role) {
      case 'leaf':
        return { glow: glowOf(sw.top, 0.4, 0.9) };
      case 'ear':
        return { glow: glowOf(sw.top, 0.36) };
      case 'iceleaf':
        return { glow: glowOf(sw.bottom ?? sw.top, 0.4) };
      case 'petal':
        return { glow: glowOf(sw.top, 0.4) };
      case 'center':
        return { glow: glowOf(sw.top, 0.26) };
      case 'crystal':
        return { glow: glowOf(sw.bottom ?? sw.top, 0.36, 0.9) };
      case 'gem':
        return { glow: glowOf(sw.bottom ?? sw.top, 0.32) };
      case 'diamond':
        return { glow: '#5c6488' };
      default:
        return {};
    }
  }
  return {};
}

/** How each look tunes a plain ink line: a warm ink and a cool one each stay on their own side of the wheel. */
function lookInk(look: Exclude<FormLook, 'classic'>, hex: string): string {
  const cool = coolHue(toHsl(hex)[0]);
  switch (look) {
    case 'spring':
      return tune(hex, { l: 0.03, s: 1.05 });
    case 'summer':
      return tune(hex, { s: 1.12 });
    case 'autumn':
      return cool ? tune(hex, { toward: ['#5a3a1c', 0.5] }) : tune(hex, { hue: [24, 0.45], s: 0.92 });
    case 'winter':
      return cool ? tune(hex, { hue: [212, 0.28], s: 0.86 }) : tune(hex, { s: 0.72, l: 0.03, toward: ['#8e8a84', 0.15] });
    case 'night':
      return tune(hex, { lMul: 0.84, s: 1.05 });
  }
}
const LOOK_SPARKLE: Record<Exclude<FormLook, 'classic'>, string> = { spring: '#ffe0ec', summer: '#fff0a8', autumn: '#ffc278', winter: WHITE, night: '#bfe2ff' };
const LOOK_BLUSH: Partial<Record<Exclude<FormLook, 'classic'>, string>> = { spring: '#ffa6bc', autumn: '#ff9a82', winter: '#ff98b0' };
const LOOK_AURA: Record<Exclude<FormLook, 'classic'>, string> = { spring: '#fff0f2', summer: WHITE, autumn: '#ffd2a0', winter: '#f2f2ea', night: '#ffe2b8' };

/**
 * Hand-picked hero colors where a rule alone would lose the form: they replace the rule's result (the touches are
 * still worked out from them). Keyed by form, then look, then part.
 */
type HandPick = Partial<Record<Exclude<FormLook, 'classic'>, { parts?: Record<string, Partial<Swatch>>; ink?: Record<string, string> }>>;
const HAND: Partial<Record<number, HandPick>> = {
  3: {
    // the Blossom's autumn crown: rust, amber and plum over a gold-cream daisy
    autumn: {
      parts: { pink: { top: '#dc6a42', bottom: '#dc6a42' }, sky: { top: '#e9a33c', bottom: '#e9a33c' }, lilac: { top: '#93507f', bottom: '#93507f' }, daisy: { top: '#fbe2b0', bottom: '#fbe2b0' } },
      ink: { pink: '#9a3c22', sky: '#a8661a', lilac: '#5a2a52' },
    },
  },
  4: {
    // the Starbloom's autumn: a plum night with garnet, amber and topaz crystals
    autumn: {
      parts: {
        body: { top: '#4a2f7a', bottom: '#6a3a86' },
        arm: { top: '#5a3683', bottom: '#6a3a88' },
        crystalL: { top: '#f4a0a8', bottom: '#c23a52', emissive: '#c23a52' },
        crystalR: { top: '#ffd890', bottom: '#e0962c', emissive: '#e0962c' },
        crystalC: { top: '#f8b878', bottom: '#c0622a', emissive: '#c0622a' },
      },
      ink: { main: '#3a1f3c', crystalL: '#6e1f30', crystalR: '#7a4a12', crystalC: '#6a3014' },
    },
    // spring: a lighter twilight blue and petal-pink crystal
    spring: { parts: { body: { top: '#3a5cb4', bottom: '#3a8ac0' }, arm: { top: '#3478b4', bottom: '#3a8cba' } } },
    // winter: a cold clear night, a little paler and bluer
    winter: { parts: { body: { top: '#33569e', bottom: '#4a8ab8' }, arm: { top: '#3a76aa', bottom: '#4a8eb8' } } },
  },
  5: {
    // the Prism's autumn: amber glass leaves, a warm brown line
    autumn: { parts: { leaf: { top: '#f6d6a0', bottom: '#e8ae62', bandColor: '#d48e44' } }, ink: { main: '#7a5232', leaf: '#8a5a2a' } },
  },
};

function deriveSwatch(look: Exclude<FormLook, 'classic'>, role: Role, sw: Swatch, hand?: Partial<Swatch>): Swatch {
  const out: Swatch = { top: sw.top };
  for (const f of COLOR_FIELDS) {
    const v = sw[f];
    if (v !== undefined) out[f] = LOOKS[look](role, f, v);
  }
  if (hand) Object.assign(out, hand);
  return { ...out, ...touches(look, role, out) };
}

const cache = new Map<string, FormPalette>();

/** A form's colors in a look (stage 0 … 5; later stages wear the Prism's). Classic is `CLASSIC` itself. */
export function formPalette(stage: number, look: FormLook): FormPalette {
  const spec = CLASSIC[Math.max(0, Math.min(CLASSIC.length - 1, Math.round(stage)))]!;
  if (look === 'classic') return spec;
  const key = `${stage}:${look}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const hand = HAND[stage]?.[look];
  const parts: Record<string, Swatch> = {};
  for (const [slot, sw] of Object.entries(spec.parts)) parts[slot] = deriveSwatch(look, spec.roles[slot] ?? 'body', sw, hand?.parts?.[slot]);
  const ink: Record<string, string> = {};
  for (const [k, hex] of Object.entries(spec.ink)) {
    const role = spec.inkRoles?.[k];
    ink[k] = hand?.ink?.[k] ?? (role === 'petal' || role === 'crystal' ? LOOKS[look](role, 'bandColor', hex) : lookInk(look, hex));
  }
  const out: FormPalette = { parts, ink, blush: LOOK_BLUSH[look] ?? spec.blush, sparkle: LOOK_SPARKLE[look], aura: LOOK_AURA[look] };
  cache.set(key, out);
  return out;
}

/**
 * The numbers a look nudges, as factors on each part's own (classic) value: summer's brighter gloss and rim, the night
 * look's brighter stars (Starbloom's pattern) and rim. Gloss never passes 1.
 */
export const LOOK_TUNE: Record<FormLook, { gloss: number; rim: number; spec: number; pattern: number }> = {
  classic: { gloss: 1, rim: 1, spec: 1, pattern: 1 },
  spring: { gloss: 1, rim: 1.05, spec: 1, pattern: 1 },
  summer: { gloss: 1.18, rim: 1.15, spec: 1.35, pattern: 1 },
  autumn: { gloss: 1, rim: 1, spec: 1, pattern: 1 },
  winter: { gloss: 1.05, rim: 1.12, spec: 1.1, pattern: 1 },
  night: { gloss: 0.9, rim: 1.2, spec: 1, pattern: 1.3 },
};

/** How the night look's glow breathes and how strong it is (calm: half; reduced motion: no breath). */
export function lookGlow(t: number, o: { lowStim: boolean; reduced: boolean }): number {
  const breath = o.reduced ? 0.9 : 0.86 + 0.14 * Math.sin(t * 1.15);
  return breath * (o.lowStim ? 0.5 : 1);
}

/** Seconds a look change takes (a soft cross-fade of the colors; reduced motion cuts). */
export const LOOK_FADE = 0.4;

/** The words for each look (the Wardrobe, the studio). */
export const LOOK_LABELS: Record<FormLook, string> = {
  classic: 'Classic',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
  night: 'Night',
};
