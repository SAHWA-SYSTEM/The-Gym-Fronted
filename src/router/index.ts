import { createRouter, createWebHistory } from 'vue-router'
import { GYM_ACCOUNTRoutes } from './GYM_ACCOUNT.routes.ts'
import { GYM_RECEPCIONISTRoutes } from './GYM_RECEPCIONIST.routes.ts'
import { GYM_ADMINRoutes } from './GYM_ADMIN.routes.ts'
import { GYM_MANAGERRoutes } from './GYM_MANAGER.routes.ts'
import { AdminRoutes } from './admin.routes.ts'
import { MemberRoutes } from './members.routes.ts'
import { GYM_COACHRoutes } from './GYM_COACH.routes.ts'
import Main from '@/landing/Main.vue'

export const dashboardRoutes: Record<string, string> = {
  GYM_ACCOUNT: 'GYM_ACCOUNT-dashboard',
  GYM_RECEPCIONIST: 'GYM_RECEPCIONIST-dashboard',
  GYM_ADMIN: 'GYM_ADMIN-dashboard',
  GYM_MANAGER: 'GYM_MANAGER-dashboard',
  Admin: 'Admin-dashboard',
  Member: 'Member-dashboard',
  GYM_COACH: 'GYM_COACH-dashboard'
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  // Al cambiar de pantalla se empieza arriba (antes se heredaba el scroll anterior y el título
  // quedaba bajo la barra superior). Atrás/adelante restaura la posición; un #ancla se respeta;
  // si solo cambia la query (filtros, pestañas) no se mueve.
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) return { el: to.hash, top: 80 };
    if (to.path === from.path) return false;
    return { top: 0 };
  },
  routes: [
    { path: '/', name: 'home', component: Main },
    { path: '/login', name: 'login', component: () => import('@/landing/Menu/Login.vue') },
    { path: '/recover-password', name: 'recover-password', component: () => import('@/landing/Menu/RecoverPassword.vue') },
    { path: '/registrar-gimnasio', name: 'registrar-gimnasio', component: () => import('@/landing/Menu/RegisterGym.vue') },
    { path: '/record', name: 'record', component: () => import('@/landing/Menu/Record.vue') },
    { path: '/copiar-clave', name: 'copiar-clave', component: () => import('../views/CopiarClave.vue') },
    { path: '/asistencia-qr', name: 'asistencia-qr', component: () => import('../views/AsistenciaQR.vue') },
    // Retornos de Stripe (StripeGymController: success_url, cancel_url, return_url, refresh_url).
    { path: '/pago-resultado', name: 'stripe-pago-exitoso', component: () => import('../views/StripeResultado.vue'), meta: { stripeResultado: 'pago-exitoso' } },
    { path: '/pago-cancelado', name: 'stripe-pago-cancelado', component: () => import('../views/StripeResultado.vue'), meta: { stripeResultado: 'pago-cancelado' } },
    { path: '/stripe/regreso', name: 'stripe-regreso', component: () => import('../views/StripeResultado.vue'), meta: { stripeResultado: 'stripe-regreso' } },
    { path: '/stripe/reintentar', name: 'stripe-reintentar', component: () => import('../views/StripeResultado.vue'), meta: { stripeResultado: 'stripe-reintentar' } },
    ...GYM_ACCOUNTRoutes,
    ...GYM_RECEPCIONISTRoutes,
    ...AdminRoutes,
    ...GYM_ADMINRoutes,
    ...GYM_MANAGERRoutes,
    ...MemberRoutes,
    ...GYM_COACHRoutes,
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/components/NotFound.vue') }
  ]
})

const clearSession = () => {
  sessionStorage.removeItem('auth_token')
  sessionStorage.removeItem('user_role')
  sessionStorage.removeItem('gym_account')
  localStorage.removeItem('user_role')
  // Sin sesión no debe quedar una "última actividad" vieja: el monitor de inactividad de App.vue
  // la leería justo después del siguiente login y cerraría la sesión recién abierta.
  sessionStorage.removeItem('last_activity_timestamp')
  localStorage.removeItem('last_activity_timestamp')
}

/**
 * Devuelve el `redirect` de la query solo si es seguro para el rol que acaba de entrar:
 * una ruta interna que existe y que pertenece a ese rol. Cualquier otra cosa ('/', '/login',
 * rutas públicas, de otro rol o inexistentes) se descarta para ir directo al dashboard.
 */
export function safeRedirectFor(role: string, raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return null
  try {
    const resolved = router.resolve(raw)
    if (!resolved.matched.length || resolved.name === 'not-found') return null
    return resolved.meta.allowedRole === role ? resolved.fullPath : null
  } catch {
    return null
  }
}

router.beforeEach((to) => {
  const token = sessionStorage.getItem('auth_token')
  const userRole = sessionStorage.getItem('user_role')?.trim()
  const requiredRole = to.meta.allowedRole as string | undefined
  const dashboard = userRole ? dashboardRoutes[userRole] : undefined

  if (requiredRole) {
    if (!token || !userRole) {
      clearSession()
      return { name: 'login', query: { redirect: to.fullPath } }
    }

    if (userRole !== requiredRole) {
      if (dashboard && router.hasRoute(dashboard) && to.name !== dashboard) return { name: dashboard }
      return { name: 'login', query: { redirect: to.fullPath } }
    }
  }

  if (to.name === 'login' && token && dashboard && router.hasRoute(dashboard)) {
    const redirect = safeRedirectFor(userRole as string, to.query.redirect)
    return redirect ?? { name: dashboard }
  }

  return true
})

router.onError((error, to) => {
  console.error('Error de navegación:', to.fullPath, error)
})

export default router