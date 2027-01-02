<script setup lang="ts">
// Panel del entrenador: mismo contenedor de navegación que el resto del personal (GymShell),
// con sus secciones (Inicio, Socios, Rutinas, Agenda, Avisos, Perfil y Configuración).
import { nextTick, onMounted, onUnmounted, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { dashboardRoutes } from '@/router'
import GymShell from '@/components/GYM/Shell/GymShell.vue'
import '@/components/Member/memberTheme.css'
import '@/components/GYM_COACH/coachTokens.css'
import '@/components/GYM_COACH/coach.css'
import { uiLang } from '@/composables/useUiLang'
import { useCoachShell } from '@/composables/gym/useCoachShell'
import { coachSesion, cerrarSesionCoach } from '@/components/GYM_COACH/coachApi'

const route = useRoute()
const router = useRouter()
const REQUIRED_ROLE = 'GYM_COACH'
const coach = useCoachShell()

const verificarAcceso = () => {
  const token = sessionStorage.getItem('auth_token')
  const rol = sessionStorage.getItem('user_role')?.trim()
  if (!token || !rol) { cerrarSesionCoach(false); void router.replace({ name: 'login' }); return }
  if (rol !== REQUIRED_ROLE) {
    const propio = dashboardRoutes[rol]
    void router.replace(propio && router.hasRoute(propio) ? { name: propio } : { name: 'login' })
  }
}

onMounted(verificarAcceso)
watch(() => route.fullPath, verificarAcceso)

// Indicador del menú de escritorio que se desliza a la sección activa (solo transform).
// Se mide el enlace activo y se pasan su posición y ancho al menú como variables CSS (coach.css).
const moverIndicador = async () => {
  await nextTick()
  const menu = document.querySelector<HTMLElement>('.gym-shell[data-role="GYM_COACH"] .sh-menu')
  const activo = menu?.querySelector<HTMLElement>('.sh-item.is-current')
  if (!menu) return
  if (!activo) { menu.style.setProperty('--ind-w', '0'); return }
  const m = menu.getBoundingClientRect(), a = activo.getBoundingClientRect()
  menu.style.setProperty('--ind-x', `${a.left - m.left + 12}px`)
  menu.style.setProperty('--ind-w', String(Math.max(0, a.width - 24)))
  menu.classList.add('c-ind-listo')
}
watch(() => route.path, () => { void moverIndicador() })
onMounted(() => { void moverIndicador(); setTimeout(moverIndicador, 400); window.addEventListener('resize', moverIndicador) })
onUnmounted(() => window.removeEventListener('resize', moverIndicador))

// Página de inicio elegida en Configuración: solo la primera vez que el panel abre en Inicio en esta sesión.
const RUTA_INICIO: Record<string, string> = { agenda: 'GYM_COACH-agenda', clientes: 'GYM_COACH-clientes', rutinas: 'GYM_COACH-rutinas' }
watch(() => coachSesion.prefsListas, (listas) => {
  if (!listas || sessionStorage.getItem('coach_inicio_aplicado')) return
  sessionStorage.setItem('coach_inicio_aplicado', '1')
  const destino = RUTA_INICIO[coachSesion.prefs.pagina_inicio]
  if (destino && route.name === 'GYM_COACH-dashboard' && router.hasRoute(destino)) void router.replace({ name: destino })
}, { immediate: true })
</script>

<template>
  <GymShell role="GYM_COACH" :coach="coach">
    <div class="coach coach-main">
      <!-- La clave recarga la vista al cambiar de sucursal (nada de datos de otra sede) o de idioma (textos nuevos). -->
      <!-- Al cambiar de sección la vista anterior sale con un fundido corto (opacity/transform) y la nueva entra. -->
      <RouterView v-slot="{ Component }">
        <Transition name="c-route" mode="out-in">
          <component :is="Component" :key="`${coachSesion.sedeId}-${uiLang}-${route.path}`" class="coach-page" />
        </Transition>
      </RouterView>
    </div>
  </GymShell>
</template>
