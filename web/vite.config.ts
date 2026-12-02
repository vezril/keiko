import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * The app is served from https://vezril.github.io/keiko/, so every asset path
 * needs the repository prefix. `base` can be overridden for a local preview or
 * a different host.
 */
const base = process.env.KEIKO_BASE ?? '/keiko/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      // Everything the app needs is precached, so it works with no network at
      // all after the first load (FR-060). The content package is the whole
      // syllabus and is included deliberately.
      includeAssets: ['icon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        // The syllabus is a few hundred KB of JSON; the default 2 MB cap would
        // silently drop it from the precache and break offline use.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        // Nothing is fetched from another origin (NFR-021), so there is no
        // runtime caching to configure.
        runtimeCaching: [],
      },
      manifest: {
        name: 'Keiko',
        short_name: 'Keiko',
        description: 'Learn the Centre Lamarre Kyokushin syllabus with spaced repetition',
        lang: 'en',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#12100e',
        theme_color: '#12100e',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // Each App mount builds the real FSRS scheduler, which lazily imports its
    // model chunks and costs over a second; an exam test then drives 38
    // questions through userEvent. The default 5s is not enough for that.
    testTimeout: 30_000,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
