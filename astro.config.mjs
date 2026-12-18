import { AstroPWAIntegration } from '@vite-pwa/astro';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  // GitHub Pages serves the site under /watchman/; the Docker image serves it at /
  base: process.env.BASE_PATH ?? '/',
  security: {
    // A <meta> with the hash of every script and style, so it also works on GitHub Pages
    csp: {
      directives: [
        "default-src 'self'",
        // blob: is the uploaded background and logo
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
  integrations: [
    AstroPWAIntegration({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Watchman',
        short_name: 'Watchman',
        description: 'Interactive screensaver to reduce OLED burn-in risk.',
        theme_color: '#0a0a0a',
        background_color: '#0a0a0a',
        display: 'fullscreen',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      // globPatterns already precaches the manifest and icons; adding them again duplicates the entries
      includeManifest: false,
      includeManifestIcons: false,
      generateSW: {
        // Two real pages: no SPA fallback, or /play/ would get the home page offline
        navigateFallback: null,
        globPatterns: ['**/*.{html,js,css,png,webp,svg,webmanifest}'],
        cleanupOutdatedCaches: true,
      },
      // Keeps play/index.html in the precache, so /play/ (with its slash) resolves offline
      experimental: { directoryAndTrailingSlashHandler: true },
    }),
  ],
});
