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
        display_override: ['standalone', 'minimal-ui'],
        launch_handler: { client_mode: 'navigate-existing' },
        prefer_related_applications: false,
        shortcuts: [
          { name: 'أضف إعلان · Déposer une annonce', short_name: 'أضف إعلان', url: '/?go=post', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'الرسائل · Messages', short_name: 'الرسائل', url: '/?go=msgs', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'المفضلة · Favoris', short_name: 'المفضلة', url: '/?go=favs', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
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
        globIgnores: ['push-sw.js', 'badge-96.png'],
        // Phone notifications: showing them and opening the right page on a tap.
        importScripts: ['push-sw.js'],
        // Files for search engines and app stores, and the server's own pages (unsubscribe link in e-mails),
        // must never be answered with the app page.
        navigateFallbackDenylist: [/^\/api\//, /^\/(robots\.txt|sitemap\.xml|favicon\.ico|\.well-known\/)/],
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
