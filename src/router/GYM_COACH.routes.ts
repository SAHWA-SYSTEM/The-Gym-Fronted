// Panel del entrenador (GYM_COACH). El backend lo atiende en /api/coach/* (CoachController).
export const GYM_COACHRoutes = [
  {
    path: '/GYM_COACH',
    component: () => import('@/views/GYM_COACH/GYM_COACHLayout.vue'),
    meta: { allowedRole: 'GYM_COACH' },
    children: [
      { path: '', redirect: { name: 'GYM_COACH-dashboard' } },
      { path: 'dashboard', name: 'GYM_COACH-dashboard', component: () => import('@/components/GYM_COACH/CoachDashboard.vue'), meta: { allowedRole: 'GYM_COACH' } },
      { path: 'clientes', name: 'GYM_COACH-clientes', component: () => import('@/components/GYM_COACH/CoachClientes.vue'), meta: { allowedRole: 'GYM_COACH' } },
      { path: 'rutinas', name: 'GYM_COACH-rutinas', component: () => import('@/components/GYM_COACH/CoachRutinas.vue'), meta: { allowedRole: 'GYM_COACH' } },
      { path: 'agenda', name: 'GYM_COACH-agenda', component: () => import('@/components/GYM_COACH/CoachAgenda.vue'), meta: { allowedRole: 'GYM_COACH' } },
      { path: 'avisos', name: 'GYM_COACH-avisos', component: () => import('@/components/GYM_COACH/CoachAvisos.vue'), meta: { allowedRole: 'GYM_COACH' } },
      // Mismas rutas que el resto del personal (profile/settings): las usan el menú y el perfil del shell.
      { path: 'profile', name: 'GYM_COACH-perfil', component: () => import('@/components/GYM_COACH/CoachPerfil.vue'), meta: { allowedRole: 'GYM_COACH' } },
      { path: 'settings', name: 'GYM_COACH-configuracion', component: () => import('@/components/GYM_COACH/CoachConfiguracion.vue'), meta: { allowedRole: 'GYM_COACH' } },
    ],
  },
]
