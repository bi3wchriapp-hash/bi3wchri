import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-32.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'SoukMR · بيع و شري',
        short_name: 'SoukMR',
        description: 'Petites annonces en Mauritanie · سوق الإعلانات المبوبة في موريتانيا',
        lang: 'ar',
        dir: 'rtl',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        categories: ['shopping', 'business', 'lifestyle'],
        background_color: '#0b0d0c',
        theme_color: '#0b0d0c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Cache the app shell and fonts; ads and photos always come fresh from Supabase.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        runtimeCaching: [
          { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 20, maxAgeSeconds: 31536000 } } },
          { urlPattern: /\/storage\/v1\/object\/public\/ad-photos\/.*/, handler: 'CacheFirst',
            options: { cacheName: 'ad-photos', expiration: { maxEntries: 300, maxAgeSeconds: 2592000 } } },
        ],
      },
    }),
  ],
});
