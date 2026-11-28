// Little Sprouts agent: isolated dev server (own dep cache) for screenshots.
import { mergeConfig } from 'vite';
import base from '../../vite.config';

export default mergeConfig(base, {
  root: process.cwd(),
  cacheDir: 'node_modules/.vite-little-sprouts',
  server: { port: 5174, strictPort: true, host: '127.0.0.1' },
});
