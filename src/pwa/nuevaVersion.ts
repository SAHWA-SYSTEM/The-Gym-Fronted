/**
 * Nueva versión publicada mientras la app está abierta (App.vue revisa /version.json cada minuto).
 *
 * Antes se recargaba la página sin avisar: si la recepcionista estaba capturando un cobro o una
 * inscripción, perdía el formulario. Ahora, con sesión iniciada, solo se marca la versión pendiente:
 *  - NuevaVersionAviso.vue muestra "Nueva versión disponible · Actualizar".
 *  - En el siguiente cambio de pantalla (cuando el formulario ya se abandona) App.vue hace una
 *    navegación completa al destino y la versión nueva se carga sin perder nada.
 */
import { ref } from 'vue'

export const VERSION_KEY = 'gym_app_version'

/** Versión publicada que todavía no se carga en esta pestaña (null = al día). */
export const versionPendiente = ref<string | null>(null)
/** El usuario eligió "Más tarde": se oculta el aviso, pero se sigue aplicando al cambiar de pantalla. */
export const avisoPospuesto = ref(false)

export function marcarVersionPendiente(version: string): void {
  if (versionPendiente.value === version) return
  versionPendiente.value = version
  avisoPospuesto.value = false
}

/** Carga la versión nueva: recarga la pantalla actual o navega (carga completa) al destino indicado. */
export function aplicarNuevaVersion(destino?: string): void {
  if (versionPendiente.value) sessionStorage.setItem(VERSION_KEY, versionPendiente.value)
  if (destino) window.location.assign(destino)
  else window.location.reload()
}
