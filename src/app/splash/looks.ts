/**
 * The splash's four skies (D-060, reworked in splash v3).
 *
 * The backdrop itself (sun or moon light, far cloud banks, the sky gradient, the vignette and the empty dewdrop's
 * colours) is painted by index.html before any script runs and exposed as CSS variables (`--tc-boot-bg`,
 * `--tc-boot-vig`, `--tc-boot-drop`, `--tc-boot-glass`); the splash draws its first layers from those same
 * variables, so React takes over pixel for pixel. `SKIES` (gradient + a centred glow) is also the static sky behind
 * the 3D screens (`WorldSky`); tests/unit/splash.test.tsx runs the boot script for every hour and checks it paints
 * these gradients and puts the sun where `ORB` says.
 *
 * Colours were matched to the 3D world at the heart of each part of the day (palette.ts keys 6.5, 12.5, 18.5 and
 * midnight): a lilac-to-apricot dawn, a clear blue day, an indigo-rose-orange dusk and a saturated navy night.
 */
import { dayPartForHour } from '@/utils/time';

export type SplashSky = 'dawn' | 'day' | 'dusk' | 'night';

export function skyForHour(hour: number): SplashSky {
  const part = dayPartForHour(hour);
  if (part === 'dawn') return 'dawn';
  if (part === 'evening') return 'dusk';
  if (part === 'night') return 'night';
  return 'day';
}

/** Sky gradient and a centred glow per time of day (the splash, the boot sky and WorldSky). */
export const SKIES: Record<SplashSky, { sky: string; glow: string }> = {
  dawn: {
    sky: 'linear-gradient(180deg,#a9a3d8 0%,#d9b1cf 26%,#f7c4b6 50%,#ffdcb4 74%,#fff0cc 100%)',
    glow: 'radial-gradient(circle, rgba(255,222,178,0.7) 0%, rgba(255,222,178,0) 60%)',
  },
  day: {
    sky: 'linear-gradient(180deg,#80c0f0 0%,#a9d6f6 30%,#d4ecf8 56%,#f4f5e6 80%,#edf4d6 100%)',
    glow: 'radial-gradient(circle, rgba(255,244,206,0.75) 0%, rgba(255,244,206,0) 60%)',
  },
  dusk: {
    sky: 'linear-gradient(180deg,#4b4f9e 0%,#8a63a8 22%,#d9708a 44%,#f6875f 66%,#ffb06b 86%,#ffcf8a 100%)',
    glow: 'radial-gradient(circle, rgba(255,206,150,0.6) 0%, rgba(255,206,150,0) 60%)',
  },
  night: {
    sky: 'linear-gradient(180deg,#081236 0%,#0f1d52 30%,#18306f 60%,#25418a 84%,#2f4c95 100%)',
    glow: 'radial-gradient(circle, rgba(170,190,255,0.3) 0%, rgba(170,190,255,0) 60%)',
  },
};

/** Where the sun (or moon) sits, in % of the screen: high by day and at night, low behind the far banks at dawn and dusk. */
export const ORB: Record<SplashSky, [number, number]> = { dawn: [22, 83], day: [80, 12], dusk: [78, 83], night: [74, 13] };

/**
 * Text per sky. The tagline and the "Growing your garden…" hint keep ≥ 4.5:1 against every colour of the sky
 * behind them and the clouds (tests/unit/splash.test.tsx); the halo is a soft glow behind the letters.
 */
export const INK: Record<SplashSky, { tiny: string; coach: string; tagline: string; halo: string }> = {
  dawn: { tiny: '#2b6a3c', coach: '#3e912f', tagline: '#562b43', halo: 'rgba(255,244,230,.9)' },
  day: { tiny: '#2b6a3c', coach: '#3e912f', tagline: '#21463a', halo: 'rgba(255,252,240,.9)' },
  dusk: { tiny: '#2b6a3c', coach: '#3e912f', tagline: '#2e1230', halo: 'rgba(255,232,208,.85)' },
  night: { tiny: '#f3ffe6', coach: '#c9f09a', tagline: '#eef0ff', halo: 'rgba(8,14,46,.8)' },
};

/** Mid clouds: the rim light's colour and offset toward the sun / moon, then the body top to bottom. */
export const CLOUD: Record<SplashSky, { lit: string; rim: [number, number]; top: string; body: string; shade: string; alpha: number }> = {
  dawn: { lit: '#fff1c8', rim: [-2.4, -1.6], top: '#ffeae2', body: '#fbd4d2', shade: '#d3a4c2', alpha: 0.96 },
  day: { lit: '#ffffff', rim: [2, -2.4], top: '#ffffff', body: '#f1f6fd', shade: '#c6d5ee', alpha: 0.97 },
  dusk: { lit: '#ffe09e', rim: [2.4, -1.6], top: '#ffc8a4', body: '#f3a08e', shade: '#9a5f91', alpha: 0.95 },
  night: { lit: '#bfcbff', rim: [1.6, -2.2], top: '#3c4c94', body: '#2e3c78', shade: '#1c2558', alpha: 0.9 },
};
