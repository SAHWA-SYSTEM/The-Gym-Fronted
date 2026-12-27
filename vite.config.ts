import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import { VitePWA } from 'vite-plugin-pwa'
//import vueDevTools from 'vite-plugin-vue-devtools'

// Fondo de arranque: el mismo #080808 de index.html, SplashScreen.vue y los íconos, para que el
// splash que Android/Chrome genera desde el manifest se funda sin saltos con el de Vue.
const THEME_COLOR = '#080808'

// Servidor propio de SAHWA. Sin VITE_API_URL las llamadas quedan relativas al sitio: nunca van a otro proyecto.

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(
      loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL || '',
    ),
  },
  plugins: [
    vue(),
    vueJsx(),
    //vueDevTools(),
    VitePWA({
      // El proyecto ya tenía un Service Worker propio para Web Push (src/sw/push-sw.js).
      // injectManifest lo conserva tal cual (listeners push / notificationclick) y solo le
      // inyecta la lista de precache. Se publica con el mismo nombre (/push-sw.js) y scope '/'
      // para no romper las suscripciones push existentes.
      strategies: 'injectManifest',
      srcDir: 'src/sw',
      filename: 'push-sw.js',
      registerType: 'autoUpdate',
      // El registro lo hace src/pwa/serviceWorker.ts (omite la app nativa de Capacitor).
      injectRegister: false,
      manifestFilename: 'manifest.webmanifest',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'SAHWA',
        short_name: 'SAHWA',
        description: 'Gym management platform: members, payments, access, classes and coaching',
        lang: 'es',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        icons: [
          { src: '/icons/icon-192x192.png?v=1', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512x512.png?v=1', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-192x192.png?v=1', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512x512.png?v=1', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        // Solo el "esqueleto" de la app: JS/CSS/HTML ligeros; los chunks pesados lazy (face-api, Sentry,
        // jsPDF, html2canvas, Leaflet, jsQR) y media se descargan bajo demanda para evitar 6+ MB en 1.ª visita.
        globPatterns: ['**/*.{js,css,html,woff2}'],
        globIgnores: [
          '**/version.json', 'docs/**', 'data/**', 'videos/**', 'images/**', 'models/**',
          'assets/face-api*', 'assets/esm-*', 'assets/jspdf*', 'assets/html2canvas*', 'assets/leaflet*', 'assets/jsQR*',
          // three solo se baja con el cuerpo y la mascota en 3D.
          'assets/three*',
        ],
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
      },
      // En `npm run dev` el SW se sirve como módulo en /dev-sw.js?dev-sw (ver src/pwa/serviceWorker.ts),
      // así Web Push también se puede probar en local.
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
}))
