import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      devOptions: { enabled: process.env.VITE_PWA_DEV === 'true', type: 'classic', suppressWarnings: true },
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'MindCards',
        short_name: 'MindCards',
        description: 'Мінімалістичне дерево AI-відповідей і задач із Canvas Graph',
        id: '/',
        start_url: '/',
        scope: '/',
        lang: 'uk',
        display: 'standalone',
        prefer_related_applications: false,
        background_color: '#102025',
        theme_color: '#102025',
        icons: [192, 512].map(size => ({
          src: `/icons/mindcards-${size}.png?v=2`,
          sizes: `${size}x${size}`,
          type: 'image/png',
          purpose: 'any',
        })),
        share_target: {
          action: '/share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [
              {
                name: 'files',
                accept: ['image/*', 'application/pdf', 'text/*', '*/*'],
              },
            ],
          },
        },
      },
      workbox: {
        importScripts: ['/push-handler.js', '/share-target-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
        skipWaiting: false,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/__\/auth/, /^\/share-target/],
      },
    }),
  ],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
  },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  build: {
    target: 'es2022',
  },
});
