import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import { VitePWA } from 'vite-plugin-pwa'
//import vueDevTools from 'vite-plugin-vue-devtools'

// Fondo de arranque: el mismo #080808 de index.html, SplashScreen.vue y los íconos, para que el
// splash que Android/Chrome genera desde el manifest se funda sin saltos con el de Vue.
const THEME_COLOR = '#080808'

// Publicada, la página siempre llama a /api en su propia dirección: la reenvía worker/index.js (Cloudflare) o la atiende
// el mismo servidor (CARPETA_SITIO). Con el servidor en otro dominio, los iPhone tiran la cookie y la sesión no dura.
// VITE_API_URL queda para `npm run dev` y para el permiso de conexión de _headers.

/**
 * Escribe en dist/_headers la dirección del servidor (y Stripe o Sentry solo si se usan): la página no puede
 * hablar con ningún otro sitio. Así no hay que editar el archivo a mano al publicar.
 */
function permisosDeRed(env: Record<string, string>): Plugin {
  let salida = ''
  return {
    name: 'sahwa-permisos-de-red',
    apply: 'build',
    configResolved(c) { salida = c.build.outDir },
    closeBundle() {
      const ruta = join(salida, '_headers')
      if (!existsSync(ruta)) return
      const api = env.VITE_API_URL ? new URL(env.VITE_API_URL).origin : ''
      const stripe = env.VITE_PAGO_EN_LINEA === '1'
      const poner = (t: string, marca: string, v: string) => t.replaceAll(` ${marca}`, v && ` ${v}`)
      let t = readFileSync(ruta, 'utf8')
      t = poner(t, '{servidor}', api)
      t = poner(t, '{stripe}', stripe ? 'https://js.stripe.com' : '')
      t = poner(t, '{stripe-marco}', stripe ? 'https://checkout.stripe.com https://js.stripe.com' : '')
      t = poner(t, '{sentry}', env.VITE_SENTRY_DSN ? new URL(env.VITE_SENTRY_DSN).origin : '')
      writeFileSync(ruta, t)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => ({
  define: {
    'import.meta.env.VITE_API_URL': command !== 'build'
      ? JSON.stringify(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL || '')
      : 'globalThis.location.origin',
  },
  plugins: [
    vue(),
    vueJsx(),
    permisosDeRed(loadEnv(mode, process.cwd(), 'VITE_')),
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
        // Las fotos del comienzo van en la caché: la app abre igual de rápido con mala señal.
        globPatterns: ['**/*.{js,css,html,woff2}', 'assets/apertura-*.webp', 'assets/entrada-*.aac'],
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
