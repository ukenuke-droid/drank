/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Must equal '/<repo-name>/' for GitHub Pages.
const BASE = '/drank/';

export default defineConfig({
  base: BASE,
  plugins: [
    VitePWA({
      // New versions wait until "Update ready — Reload" is tapped on the main menu (main.ts).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png'],
      manifest: {
        id: BASE,
        name: 'Drank',
        short_name: 'Drank',
        description: 'A cute water-sort puzzle starring Little Lukas.',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FDF3F8',
        theme_color: '#FDF3F8',
        icons: [
          { src: 'icons/icon-180.png', sizes: '180x180', type: 'image/png' },
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache everything so the game works in airplane mode.
        globPatterns: ['**/*.{js,css,html,png,svg,jpg,jpeg,webp,ico,webmanifest,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
