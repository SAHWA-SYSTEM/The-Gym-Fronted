export const GYM_MANAGERRoutes = [
  {
    path: '/GYM_MANAGER',
    component: () => import('@/views/GYM_MANAGER/GYM_MANAGERLayout.vue'),
    meta: { allowedRole: 'GYM_MANAGER' },
    children: [
      {
        path: 'dashboard',
        name: 'GYM_MANAGER-dashboard',
        component: () => import('@/components/GYM_MANAGER/ManagerDashboard.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'weekly-classes',
        name: 'GYM_MANAGER-weekly-classes',
        component: () => import('@/components/GYM/Eventos/ClasesSemanales.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'pos',
        name: 'GYM_MANAGER-pos',
        component: () => import('@/components/GYM/Pos/PuntoVenta.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'register-clients',
        name: 'GYM_MANAGER-register-clients',
        component: () => import('@/components/GYM/Register/RegisterClients.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      // Alta, consulta y edición de personal: solo Propietario y Admin (backend: AutorizarRolGym).
      {
        path: 'view-clients',
        name: 'GYM_MANAGER-view-clients',
        component: () => import('@/components/GYM/Views/ViewClients.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'editar-usuario/:id',
        name: 'GYM_MANAGER-edit-user',
        component: () => import('@/components/GYM/Edits/EditUser.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'pay/:id',
        name: 'GYM_MANAGER-pay',
        component: () => import('@/components/GYM/Payments/Payments.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'statistics/:id',
        name: 'GYM_MANAGER-statistics',
        component: () => import('@/components/GYM/Statistics/GymStatistics.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'mail/:id',
        name: 'GYM_MANAGER-mail',
        component: () => import('@/components/GYM/Email/Mail.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'attendance',
        name: 'GYM_MANAGER-attendance-log',
        component: () => import('@/components/GYM/Bitacora/AttendanceLog.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'debtors',
        name: 'GYM_MANAGER-debtors-list',
        component: () => import('@/components/GYM/Bitacora/DebtorsList.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'renewals',
        name: 'GYM_MANAGER-renewals',
        component: () => import('@/components/GYM/Bitacora/Renewals.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        // Bitácora: sedes pausadas por cambio de membresía (tarifa de menor alcance)
        path: 'membership-changes',
        name: 'GYM_MANAGER-membership-changes',
        component: () => import('@/components/GYM/Bitacora/MembershipChanges.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'revenue',
        name: 'GYM_MANAGER-revenue-log',
        component: () => import('@/components/GYM/Bitacora/RevenueLog.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'payments',
        name: 'GYM_MANAGER-payments',
        component: () => import('@/components/GYM/Payments/PaymentsList.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'earnings',
        name: 'GYM_MANAGER-earnings',
        component: () => import('@/components/GYM/Extras/Earnings.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'cutoff-dates',
        name: 'GYM_MANAGER-cutoff-dates',
        component: () => import('@/views/CutoffDatesPage.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        // Ruta anterior: se conserva como redirección para no romper enlaces guardados.
        path: 'cut',
        name: 'GYM_MANAGER-cut',
        redirect: { name: 'GYM_MANAGER-cutoff-dates' },
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'pricing',
        name: 'GYM_MANAGER-pricing-management',
        component: () => import('@/components/GYM/Configuration/PricingManagement.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'fees',
        name: 'GYM_MANAGER-fees-management',
        component: () => import('@/components/GYM/Configuration/FeesManagement.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'settings',
        name: 'GYM_MANAGER-settings',
        component: () => import('@/components/GYM/Settings/GymSettings.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'graph',
        name: 'GYM_MANAGER-graph',
        component: () => import('@/components/GYM/Extras/Attendance.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'bulk-email',
        name: 'GYM_MANAGER-bulk-email',
        component: () => import('@/components/GYM/Email/BulkEmail.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'promos',
        name: 'GYM_MANAGER-promos',
        redirect: '/GYM_MANAGER/payments',
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'help',
        name: 'GYM_MANAGER-help',
        component: () => import('@/components/GYM/Extras/GymHelpPage.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      },
      {
        path: 'profile',
        name: 'GYM_MANAGER-profile',
        component: () => import('@/components/GYM_MANAGER/Profile/ManagerProfile.vue'),
        meta: { allowedRole: 'GYM_MANAGER' }
      }
    ]
  }
];