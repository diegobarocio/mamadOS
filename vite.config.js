import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'MamadOS', short_name: 'MamadOS', description: 'Tamagochi pixel art: cuida a Beto.',
        lang: 'es', start_url: '/', scope: '/', display: 'standalone', orientation: 'portrait',
        background_color: '#F6E6CF', theme_color: '#FFFDF7',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff,woff2}'], navigateFallback: '/index.html' }
    })
  ]
});
