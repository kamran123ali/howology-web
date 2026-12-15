/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const LIVE_API = 'https://sciencelearningbackend-production-da08.up.railway.app'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Dev requests go through this proxy, so the browser only ever talks to its
  // own origin: no CORS setup is needed on the API, live or local.
  const target = env.VITE_PROXY_TARGET || LIVE_API
  const proxy = { target, changeOrigin: true, secure: true }
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Installable, and the app shell opens offline. API calls are never cached
      // by the service worker: the app keeps its own copy of state and courses.
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
        manifest: {
          name: 'Howology',
          short_name: 'Howology',
          description: 'Learn how anything works.',
          theme_color: '#0E1117',
          background_color: '#0E1117',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,png,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/v1\//, /^\/health/, /^\/legal\//, /^\/studio\//, /^\/admin/, /^\/docs/],
        },
      }),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      proxy: { '/v1': proxy, '/health': proxy, '/legal': proxy, '/studio': proxy },
    },
    // `npm run preview` serves the production build with the same proxy, so a
    // build can be tried locally against the API before it is deployed.
    preview: {
      port: 4173,
      proxy: { '/v1': proxy, '/health': proxy, '/legal': proxy, '/studio': proxy },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test-setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
  }
})
