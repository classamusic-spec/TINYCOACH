/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';
import { buildReminderIcs, reminderFileName, reminderSlots } from './src/features/settings/reminderIcs';

/** Public address written into the reminder files (override for other deploys). */
const PUBLIC_ORIGIN = process.env.TC_PUBLIC_ORIGIN ?? 'https://tinycoach.vercel.app';

/**
 * Calendar reminders (D-050): one static .ics per 15-minute slot at /reminders/daily-HHMM.ics.
 * Real files (not blobs) are what iOS opens in its "Add to Calendar" sheet, even from the installed app.
 */
function reminderFiles(): Plugin {
  const make = (time: string, origin: string) =>
    buildReminderIcs({ time, startDate: new Date().toISOString().slice(0, 10), stamp: new Date(), url: `${origin}/` });
  return {
    name: 'tc-reminder-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/reminders\/daily-(\d{2})(\d{2})\.ics$/.exec((req.url ?? '').split('?')[0]!);
        const time = m ? `${m[1]}:${m[2]}` : '';
        if (!m || !reminderSlots().includes(time)) return next();
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
        res.end(make(time, `http://${req.headers.host ?? '127.0.0.1:5173'}`));
      });
    },
    generateBundle() {
      for (const time of reminderSlots()) {
        this.emitFile({ type: 'asset', fileName: `reminders/${reminderFileName(time)}`, source: make(time, PUBLIC_ORIGIN) });
      }
    },
  };
}

/**
 * Preload the two Latin font files so the splash wordmark never swaps font mid-animation (audit: on Slow 4G
 * Fredoka arrived 1.1 s after the splash).
 */
function fontPreload(): Plugin {
  return {
    name: 'tc-font-preload',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const fonts = Object.keys(ctx.bundle).filter((f) => /(fredoka|nunito)-latin-wght-normal-[^/]*\.woff2$/.test(f));
        return {
          html,
          tags: fonts.map((f) => ({ tag: 'link', attrs: { rel: 'preload', href: `/${f}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' as const })),
        };
      },
    },
  };
}

// Tiny Coach front end. The backend (Express + Supabase) is intentionally not
// wired yet — see DECISIONS.md D-002. Everything runs local-first.
export default defineConfig({
  plugins: [
    react(),
    reminderFiles(),
    fontPreload(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Tiny Coach',
        short_name: 'Tiny Coach',
        description: 'Small steps. Big growth. A cozy companion that grows with you.',
        theme_color: '#fff8ec',
        // The launch screen matches the splash's day sky (it hands straight over to it).
        background_color: '#a9d6f6',
        display: 'standalone',
        // Tablets, desktop windows and landscape phones all have layouts; locking to portrait broke them.
        orientation: 'any',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app shell (incl. Little Sprouts) so child mode works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        // Reminder files must reach the calendar app, not the app shell.
        navigateFallbackDenylist: [/^\/reminders\//],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    // Test artifacts (Playwright traces/screenshots) must never trigger dev reloads.
    watch: { ignored: ['**/artifacts/**', '**/playwright-report/**', '**/test-results/**', '**/dist/**'] },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // Rolldown chunk groups (priority wins). A plain manualChunks rule pulled r3f's dependencies (React,
        // zustand, all of three.js) into one 'r3f' chunk that the entry then had to preload on every route.
        // Keep React in its own chunk and three/r3f lazy behind WorldCanvas.
        advancedChunks: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|zustand|use-sync-external-store)[\\/]/, priority: 30 },
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 20 },
            { name: 'r3f', test: /node_modules[\\/](@react-three|postprocessing|its-fine|suspend-react|react-reconciler)/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/unit/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    css: false,
    // The world's geometry and stroll simulations take a few seconds; a busy machine can push them past the 5 s default.
    testTimeout: 20_000,
  },
});
