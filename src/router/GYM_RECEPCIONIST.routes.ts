export const GYM_RECEPCIONISTRoutes = [
  {
    path: '/GYM_RECEPCIONIST',
    component: () => import('@/views/GYM_RECEPCIONIST/GYM_RECEPCIONISTLayout.vue'),
    meta: { allowedRole: 'GYM_RECEPCIONIST' },
    children: [
      {
        path: 'dashboard',
        name: 'GYM_RECEPCIONIST-dashboard',
        component: () => import('@/components/GYM_RECEPCIONIST/ReceptionDashboard.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'weekly-classes',
        name: 'GYM_RECEPCIONIST-weekly-classes',
        component: () => import('@/components/GYM/Eventos/ClasesSemanales.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'pos',
        name: 'GYM_RECEPCIONIST-pos',
        component: () => import('@/components/GYM/Pos/PuntoVenta.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'register-clients',
        name: 'GYM_RECEPCIONIST-register-clients',
        component: () => import('@/components/GYM/Register/RegisterClients.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'view-clients',
        name: 'GYM_RECEPCIONIST-view-clients',
        component: () => import('@/components/GYM/Views/ViewClients.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'editar-usuario/:id',
        name: 'GYM_RECEPCIONIST-edit-user',
        component: () => import('@/components/GYM/Edits/EditUser.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'statistics/:id',
        name: 'GYM_RECEPCIONIST-statistics',
        component: () => import('@/components/GYM/Statistics/GymStatistics.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'mail/:id',
        name: 'GYM_RECEPCIONIST-mail',
        component: () => import('@/components/GYM/Email/Mail.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'payments',
        name: 'GYM_RECEPCIONIST-payments',
        component: () => import('@/components/GYM/Payments/PaymentsList.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'pay/:id',
        name: 'GYM_RECEPCIONIST-pay',
        component: () => import('@/components/GYM/Payments/Payments.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'promos',
        name: 'GYM_RECEPCIONIST-promos',
        redirect: '/GYM_RECEPCIONIST/payments',
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'bulk-email',
        name: 'GYM_RECEPCIONIST-bulk-email',
        component: () => import('@/components/GYM/Email/BulkEmail.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'help',
        name: 'GYM_RECEPCIONIST-help',
        component: () => import('@/components/GYM/Extras/GymHelpPage.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'settings',
        name: 'GYM_RECEPCIONIST-settings',
        component: () => import('@/components/GYM/Settings/GymSettings.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      },
      {
        path: 'profile',
        name: 'GYM_RECEPCIONIST-profile',
        component: () => import('@/components/GYM_RECEPCIONIST/Profile/ReceptionProfile.vue'),
        meta: { allowedRole: 'GYM_RECEPCIONIST' }
      }
    ]
  }
];