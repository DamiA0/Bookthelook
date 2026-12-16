import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

// The Cloudflare plugin runs the Worker inside the dev server,
// so `npm run dev` serves the React app and the API together.
// VitePWA writes the app manifest and a service worker so the site can be
// installed on a phone and still opens without a connection.
export default defineConfig({
  plugins: [
    react(),
    cloudflare(),
    VitePWA({
      registerType: 'autoUpdate', // new versions replace the old one on next visit
      includeAssets: ['logo.svg'],
      manifest: {
        name: 'Book the Look',
        short_name: 'Book the Look',
        description: 'Book braids, cornrows, twists, locs and silk presses online.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#2a1420',
        theme_color: '#2a1420',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Book now', url: '/book', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
          { name: 'Gallery', url: '/gallery', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//], // never serve the app shell for API calls
        runtimeCaching: [
          // Services and opening hours: show the last copy when offline.
          { urlPattern: ({ url }) => url.pathname === '/api/services' || url.pathname === '/api/hours', handler: 'NetworkFirst', options: { cacheName: 'api-catalog', networkTimeoutSeconds: 4 } },
          { urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com', handler: 'StaleWhileRevalidate', options: { cacheName: 'fonts', expiration: { maxEntries: 20 } } },
          // Availability and bookings are never cached: they must always be live.
        ],
      },
    }),
  ],
});
