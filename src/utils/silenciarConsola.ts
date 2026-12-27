/**
 * Producción: la consola del navegador (F12) no debe mostrar errores técnicos, URLs internas de la API,
 * respuestas del servidor ni trazas. Los mensajes para el usuario se muestran en la interfaz.
 *
 * - console.* queda sin efecto (los console.error de los componentes incluían el objeto de error completo).
 * - Las promesas rechazadas sin capturar y los errores no controlados no se imprimen como "Uncaught …".
 * - Vue no imprime advertencias ni errores de componentes.
 *
 * Para diagnosticar en producción: agrega ?debug=1 a la URL (se guarda en la pestaña) y recarga.
 */
import type { App } from 'vue'

export function silenciarConsolaEnProduccion(app: App) {
  if (!import.meta.env.PROD) return
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('debug') === '1') sessionStorage.setItem('ff_debug', '1')
    if (params.get('debug') === '0') sessionStorage.removeItem('ff_debug')
    if (sessionStorage.getItem('ff_debug') === '1') return
  } catch { /* sin almacenamiento: seguir silenciando */ }

  const nada = () => {}
  for (const m of ['log', 'info', 'debug', 'warn', 'error', 'trace', 'table', 'dir', 'group', 'groupCollapsed', 'groupEnd'] as const) {
    try { (console as unknown as Record<string, unknown>)[m] = nada } catch { /* consola de solo lectura */ }
  }
  window.addEventListener('unhandledrejection', (e) => e.preventDefault())
  window.addEventListener('error', (e) => { if (e.error) e.preventDefault() })
  app.config.errorHandler = () => {}
  app.config.warnHandler = () => {}
}
