export const GYM_ADMINRoutes = [
  {
    path: '/GYM_ADMIN',
    component: () => import('@/views/GYM_ADMIN/GYM_ADMINLayout.vue'),
    meta: { allowedRole: 'GYM_ADMIN' },
    children: [
      {
        path: 'dashboard',
        name: 'GYM_ADMIN-dashboard',
        component: () => import('@/components/GYM_ADMIN/GymAdminDashboard.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'weekly-classes',
        name: 'GYM_ADMIN-weekly-classes',
        component: () => import('@/components/GYM/Eventos/ClasesSemanales.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'pos',
        name: 'GYM_ADMIN-pos',
        component: () => import('@/components/GYM/Pos/PuntoVenta.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'register-clients',
        name: 'GYM_ADMIN-register-clients',
        component: () => import('@/components/GYM/Register/RegisterClients.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'register-staff',
        name: 'GYM_ADMIN-register-staff',
        component: () => import('@/components/GYM/Register/RegisterStaff.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'view-clients',
        name: 'GYM_ADMIN-view-clients',
        component: () => import('@/components/GYM/Views/ViewClients.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'view-staff',
        name: 'GYM_ADMIN-view-staff',
        component: () => import('@/components/GYM/Views/ViewStaff.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'editar-usuario/:id',
        name: 'GYM_ADMIN-edit-user',
        component: () => import('@/components/GYM/Edits/EditUser.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'editar-staff/:id',
        name: 'GYM_ADMIN-edit-staff',
        component: () => import('@/components/GYM/Edits/EditStaff.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'pay/:id',
        name: 'GYM_ADMIN-pay',
        component: () => import('@/components/GYM/Payments/Payments.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'statistics/:id',
        name: 'GYM_ADMIN-statistics',
        component: () => import('@/components/GYM/Statistics/GymStatistics.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'mail/:id',
        name: 'GYM_ADMIN-mail',
        component: () => import('@/components/GYM/Email/Mail.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'attendance',
        name: 'GYM_ADMIN-attendance-log',
        component: () => import('@/components/GYM/Bitacora/AttendanceLog.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'debtors',
        name: 'GYM_ADMIN-debtors-list',
        component: () => import('@/components/GYM/Bitacora/DebtorsList.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'renewals',
        name: 'GYM_ADMIN-renewals',
        component: () => import('@/components/GYM/Bitacora/Renewals.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        // Bitácora: sedes pausadas por cambio de membresía (tarifa de menor alcance)
        path: 'membership-changes',
        name: 'GYM_ADMIN-membership-changes',
        component: () => import('@/components/GYM/Bitacora/MembershipChanges.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'revenue',
        name: 'GYM_ADMIN-revenue-log',
        component: () => import('@/components/GYM/Bitacora/RevenueLog.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'audit-log',
        name: 'GYM_ADMIN-audit-log',
        component: () => import('@/components/GYM/Bitacora/AuditLog.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'cash-history',
        name: 'GYM_ADMIN-cash-history',
        component: () => import('@/components/GYM/Bitacora/CashHistory.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'membership-history',
        name: 'GYM_ADMIN-membership-history',
        component: () => import('@/components/GYM/Bitacora/MembershipHistory.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'payments',
        name: 'GYM_ADMIN-payments',
        component: () => import('@/components/GYM/Payments/PaymentsList.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'earnings',
        name: 'GYM_ADMIN-earnings',
        redirect: '/GYM_ADMIN/revenue',
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'cutoff-dates',
        name: 'GYM_ADMIN-cutoff-dates',
        component: () => import('@/views/CutoffDatesPage.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        // Ruta anterior: se conserva como redirección para no romper enlaces guardados.
        path: 'cut',
        name: 'GYM_ADMIN-cut',
        redirect: { name: 'GYM_ADMIN-cutoff-dates' },
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'pricing',
        name: 'GYM_ADMIN-pricing-management',
        component: () => import('@/components/GYM/Configuration/PricingManagement.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'fees',
        name: 'GYM_ADMIN-fees-management',
        component: () => import('@/components/GYM/Configuration/FeesManagement.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'settings',
        name: 'GYM_ADMIN-settings',
        component: () => import('@/components/GYM/Settings/GymSettings.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'graph',
        name: 'GYM_ADMIN-graph',
        component: () => import('@/components/GYM/Bitacora/AttendanceLog.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'bulk-email',
        name: 'GYM_ADMIN-bulk-email',
        component: () => import('@/components/GYM/Email/BulkEmail.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'promos',
        name: 'GYM_ADMIN-promos',
        redirect: '/GYM_ADMIN/payments',
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'help',
        name: 'GYM_ADMIN-help',
        component: () => import('@/components/GYM/Extras/GymHelpPage.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      },
      {
        path: 'profile',
        name: 'GYM_ADMIN-profile',
        component: () => import('@/components/GYM_ADMIN/Profile/GymAdminProfile.vue'),
        meta: { allowedRole: 'GYM_ADMIN' }
      }
    ]
  }
];