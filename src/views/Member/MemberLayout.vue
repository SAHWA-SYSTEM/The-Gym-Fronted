<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useRoute, useRouter, RouterView } from 'vue-router'
import { dashboardRoutes } from '@/router'
// Navegación del socio: el mismo contenedor que el resto de los roles (GymShell), con sus secciones,
// su QR de acceso, sus notificaciones, Web Push (alcance member) e «Instalar aplicación».
import GymShell from '@/components/GYM/Shell/GymShell.vue'
// Tokens de diseño compartidos por todas las vistas del miembro.
import '@/components/Member/memberTheme.css'

const route = useRoute()
const router = useRouter()
const REQUIRED_ROLE = 'Member'

const verifySecurityAccess = () => {
  const token = sessionStorage.getItem('auth_token')
  const userRole = sessionStorage.getItem('user_role')?.trim()

  if (!token || !userRole) {
    sessionStorage.removeItem('auth_token')
    sessionStorage.removeItem('user_role')
    sessionStorage.removeItem('gym_account')
    void router.replace({ name: 'login' })
    return
  }

  if (userRole !== REQUIRED_ROLE) {
    // Mismo criterio que el guard global: un usuario con otro rol va a su propio dashboard
    // (antes se le mandaba al login y el guard lo regresaba, provocando un rebote).
    const propio = dashboardRoutes[userRole]
    void router.replace(propio && router.hasRoute(propio) ? { name: propio } : { name: 'login' })
  }
}

onMounted(verifySecurityAccess)
watch(() => route.fullPath, verifySecurityAccess)
</script>

<template>
  <GymShell role="Member">
    <div class="member-layout app-wrapper">
      <RouterView />
    </div>
  </GymShell>
</template>
<style scoped>
/* .app-wrapper conserva el pulido global de las vistas del socio (polish.css); el espacio de las barras lo da .sh-main. */
.member-layout { display: flex; flex: 1; flex-direction: column; width: 100%; min-width: 0; }
</style>
