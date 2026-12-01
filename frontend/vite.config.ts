import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { balloonThemeAdmin } from './dev-server/balloonThemeAdmin.ts'
import { bubbleThemeAdmin } from './dev-server/bubbleThemeAdmin.ts'
import { progressThemeAdmin } from './dev-server/progressThemeAdmin.ts'
import { stepAttachments } from './dev-server/stepAttachments.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    bubbleThemeAdmin(),
    balloonThemeAdmin(),
    progressThemeAdmin(),
    stepAttachments(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Tarefinhas',
        short_name: 'Tarefinhas',
        description: 'Gerenciador de tarefas pessoais',
        lang: 'pt-BR',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    allowedHosts: ['rebbeca-unpasteurized-darline.ngrok-free.dev'],
  },
})
