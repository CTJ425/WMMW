import type { VitePWAOptions } from 'vite-plugin-pwa';

// Kept apart from vite.config.ts so tests can import it without loading Vite.
// Strategy (docs/designs/p1-shell.md D6): precache + update prompt, no runtime caching,
// so cross-origin Supabase requests never go through the service worker.
export const pwaOptions = {
  registerType: 'prompt',
  injectRegister: false,
  // Same file name as the old hand-written worker, so installed devices pick up the update.
  filename: 'sw.js',
  devOptions: { enabled: false },
  manifest: {
    name: '個人記帳',
    short_name: '個人記帳',
    description: '家庭與個人日常記帳',
    start_url: '/',
    display: 'standalone',
    lang: 'zh-Hant',
    theme_color: '#FFFFFF',
    background_color: '#FFFFFF',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    navigateFallback: '/index.html',
    cleanupOutdatedCaches: true,
  },
} satisfies Partial<VitePWAOptions>;
