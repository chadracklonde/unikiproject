import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo-uniki.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'UNIKI Agent',
        short_name: 'UNIKI Agent',
        description: 'Base de données des agents de l’Université de Kindu, avec leurs cartes de service.',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f3f6fa',
        theme_color: '#0b4f8a',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
        navigateFallback: '/index.html',
        // La page publique de vérification ne doit jamais être servie depuis le cache.
        navigateFallbackDenylist: [/^\/v\//],
        cleanupOutdatedCaches: true
      }
    })
  ],
  build: {
    target: 'es2022'
  },
  server: {
    host: true,
    port: 5173
  },
  preview: {
    host: true,
    port: 4173
  }
});
