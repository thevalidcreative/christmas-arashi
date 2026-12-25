import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { hashedAssets } from './tools/build/hashedAssets.ts';

const DAYS = 24 * 60 * 60;

export default defineConfig({
  cacheDir: 'node_modules/.cache/vite', // The default folder may belong to root after a `sudo npm` run.
  build: { chunkSizeWarningLimit: 1500 }, // Phaser alone is about 1.2 MB before compression.
  plugins: [
    hashedAssets(),
    VitePWA({
      registerType: 'prompt', // The player chooses when to update, never mid-level.
      injectRegister: false,
      manifest: {
        id: '/', name: 'Christmas Arashi', short_name: 'Christmas Arashi',
        description: 'A dark Christmas ninja platformer in ten levels.',
        start_url: '/', scope: '/', display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'any',
        background_color: '#050918', theme_color: '#050918', categories: ['games'], lang: 'en',
        icons: [192, 512].flatMap((n) => [
          { src: `/icons/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' as const },
          { src: `/icons/maskable-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'maskable' as const },
        ]),
      },
      workbox: {
        // The shell and everything the menus and first level need. Later levels are stored as they are played.
        globPatterns: [
          '**/*.{js,css,html,woff2}', 'favicon.png', 'icons/icon-192.png', 'assets/{ui,fx}/**/*', 'assets/chars/{cast,snowman}.*', 'assets/scenery/village_*',
          'assets/levels/01-village/*', 'assets/audio/!(music-@(frost|dark|boss|ending)*|amb-@(cave|fire)*).mp3',
        ],
        maximumFileSizeToCacheInBytes: 3_000_000,
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
          handler: 'CacheFirst', // A name never changes its contents.
          options: { cacheName: 'levels-2', expiration: { maxEntries: 260, maxAgeSeconds: 90 * DAYS }, cacheableResponse: { statuses: [200] } },
        }],
      },
    }),
  ],
});
