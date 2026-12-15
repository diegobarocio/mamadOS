import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// En local, sirve /api con el mismo handler que Vercel (sin `vercel dev` ni cuenta).
function localApi() {
  return {
    name: 'mamados-local-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        const mod = await server.ssrLoadModule('/api/[...route].js');
        req.originalUrl = '/api' + req.url;
        await mod.default(req, res);
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, { ...loadEnv(mode, process.cwd(), ''), ...process.env }); // .env disponible para api/ en local
  return {
  plugins: [
    react(),
    localApi(),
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
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff,woff2}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//] }
    })
  ]
  };
});
