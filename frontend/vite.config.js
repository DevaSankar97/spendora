import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons.svg'],
      manifest: {
        name: 'Ledger - Expense Tracker',
        short_name: 'Ledger',
        description: 'Track expenses, budgets, loans, and split costs with friends.',
        theme_color: '#14213D',
        background_color: '#14213D',
        display: 'standalone',
        start_url: '/dashboard',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the built app shell (JS/CSS/HTML/icons) so the app opens
        // instantly and works offline for pages already visited. API calls
        // are handled separately below - never precached, since they're
        // per-user and change constantly.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        runtimeCaching: [
          {
            // Matches /api/* regardless of whether the backend is on the
            // same origin or a different one (Render, etc.) - workbox
            // intercepts the fetch before it leaves the page either way.
            urlPattern: ({ url }) => url.pathname.startsWith('/api'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              networkTimeoutSeconds: 5,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 100, maxAgeSeconds: 5 * 60 },
            },
          },
        ],
      },
    }),
  ],
  css: {
    preprocessorOptions: {
      scss: {
        // Bootstrap's Sass source still uses legacy color functions
        // (red()/green()/blue()) that Dart Sass has deprecated ahead of
        // Sass 3.0. This is upstream Bootstrap behavior, not app code,
        // so we silence just that deprecation category.
        silenceDeprecations: ['color-functions', 'global-builtin', 'import'],
        quietDeps: true,
      },
    },
  },
  build: {
    emptyOutDir: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('chart.js') || id.includes('react-chartjs-2')) return 'charts';
            if (id.includes('react-router-dom') || id.includes('react-dom') || id.includes('/react/')) return 'vendor';
            return 'deps';
          }
        },
      },
    },
  },
})
