/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// @imgly/background-removal loads onnxruntime's wasm from its own CDN (it overrides
// ort.env.wasm.wasmPaths), so the ~24 MB copy Vite emits is never fetched. Dropping it
// keeps the deploy small and under Cloudflare Pages' 25 MiB per-file limit.
const dropOnnxWasm = (): Plugin => ({
  name: 'drop-onnx-wasm',
  apply: 'build',
  generateBundle(_options, bundle) {
    for (const file of Object.keys(bundle)) if (/ort-wasm.*\.wasm$/.test(file)) delete bundle[file]
  },
})

// https://vite.dev/config/
export default defineConfig({
  // Port 3000 matches site_url in supabase/config.jsonc, so local magic links land here.
  // fs.allow: the app imports the shared tag vocabulary from supabase/functions/_shared.
  server: { port: 3000, strictPort: true, fs: { allow: ['..'] } },
  test: { include: ['src/**/*.test.ts'] },
  preview: { port: 3000, strictPort: true },
  plugins: [
    react(),
    tailwindcss(),
    dropOnnxWasm(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo.svg'],
      manifest: {
        name: 'Closet',
        short_name: 'Closet',
        description: 'Personal AI closet and stylist',
        theme_color: '#fafaf9',
        background_color: '#fafaf9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Offline shell: precache the built app, serve index.html for any in-app route.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // Push + notification-click handlers (public/push-sw.js).
        importScripts: ['push-sw.js'],
        // The background-removal library is loaded on demand from its own chunks + CDN.
        globIgnores: ['**/ort*', '**/*.wasm'],
        runtimeCaching: [
          {
            // Item photos: signed URLs change every hour, so cache by path and ignore the token.
            urlPattern: ({ url }) => url.pathname.startsWith('/storage/v1/object/sign/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'photos',
              matchOptions: { ignoreSearch: true },
              expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Background-removal model + wasm, fetched once from the IMG.LY CDN.
            urlPattern: ({ url }) => url.hostname === 'staticimgly.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'bg-removal-model',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
})
