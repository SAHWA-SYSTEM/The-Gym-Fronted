import './assets/main.css'
import './assets/mobile-performance.css'
import './assets/landing-performance.css'
import './assets/design/polish.css'
import './assets/design/system.css'
// Hojas base de los paneles por rol en la hoja principal (síncrona, antes del primer pintado): antes llegaban
// en el chunk diferido del layout y, al navegar entre roles tras un deploy, podían no cargarse.
import './components/GYM/Shell/shell.css'
import './components/Member/memberTheme.css'
import './components/GYM_COACH/coach.css'

import { aplicarPreferenciasUi } from './utils/uiPrefs'
import { aplicarEstilosGlobales } from './utils/temaGlobal'
import { tx, refreshUiLang } from './composables/useUiLang'
import { silenciarConsolaEnProduccion } from './utils/silenciarConsola'

import { pauseOffscreenAnimations } from './landing/components/pauseOffscreenAnimations'
import { registerPwa } from './pwa/serviceWorker'
import { initPwaInstall } from './pwa/usePwaInstall'
import { instalarSonidosNotificacion, programarBienvenida } from './utils/sonidosNotificacion'
import { getGymToken } from './utils/gymSession'
import { registrarCanalesAndroid } from './native/canalesNotificacion'
import { instalarAccionesPushNativo } from './native/pushNativo'
import { instalarBotonAtras } from './native/botonAtras'
import { instalarManejoSesionCaducada } from './utils/sesionCaducada'
import { iniciarMonitoreo } from './utils/monitoreo'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router, { dashboardRoutes } from './router'

// Sesión vencida o revocada (401) en cualquier llamada a la API: regresar al login con aviso.
instalarManejoSesionCaducada()

// Tras un deploy, una pestaña abierta puede pedir archivos (chunks) que ya no existen al abrir una
// pantalla: se recarga una sola vez para cargar la versión nueva en lugar de dejar la pantalla en blanco.
window.addEventListener('vite:preloadError', (event) => {
  const CLAVE = 'ff_recarga_por_chunk'
  const ultima = Number(sessionStorage.getItem(CLAVE) || 0)
  if (Date.now() - ultima < 15000) return // ya se intentó hace poco: no entrar en un ciclo de recargas
  event.preventDefault()
  sessionStorage.setItem(CLAVE, String(Date.now()))
  window.location.reload()
})

// PWA: escuchar el aviso de instalación desde el arranque y registrar el Service Worker.
initPwaInstall()
registerPwa()

// Sonidos de notificación: desbloqueo de audio con el primer gesto y push reenviados por el SW.
instalarSonidosNotificacion()
// APK: canales de Android con su tono (sin push nativo instalado no hace nada).
void registrarCanalesAndroid()

// Animaciones, tipografía y colores del tema del rol guardados, antes del primer render (sin destello).
aplicarPreferenciasUi()
aplicarEstilosGlobales()

const app = createApp(App)
// F12 limpio en producción: sin errores técnicos, URLs internas ni trazas en la consola.
silenciarConsolaEnProduccion(app)

app.use(createPinia())
app.use(router)
// Sentry (solo con VITE_SENTRY_DSN; después de silenciarConsola para encadenar su errorHandler).
void iniciarMonitoreo(app, router)

// App nativa: tocar una notificación (FCM/APNs) abre su pantalla. En web no hace nada.
instalarAccionesPushNativo((ruta) => { void router.push(ruta).catch(() => {}) })
// Botón físico atrás de Android: cierra el modal abierto, navega hacia atrás o minimiza en el inicio.
void instalarBotonAtras(router, dashboardRoutes)

// Traductor ES/EN disponible en todas las plantillas: {{ $tx('Hola', 'Hello') }}
app.config.globalProperties.$tx = tx
router.afterEach(() => refreshUiLang())
// Sonido de bienvenida al abrir la app o entrar al panel con sesión (web, PWA y APK). Una vez por sesión,
// con las preferencias de sonido y horario silencioso; si el autoplay lo bloquea, espera el primer toque.
router.afterEach((to) => {
  if (/^\/(GYM_[A-Z_]+|Member|Admin)(\/|$)/.test(to.path) && getGymToken()) programarBienvenida()
})

app.mount('#app')

// Pausa animaciones de secciones fuera de pantalla
pauseOffscreenAnimations()
