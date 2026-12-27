export const GYM_ACCOUNTRoutes = [
  {
    path: '/GYM_ACCOUNT',
    component: () => import('@/views/GYM_ACCOUNT/GYM_ACCOUNTLayout.vue'),
    meta: { allowedRole: 'GYM_ACCOUNT' },
    children: [
      {
        path: 'dashboard',
        name: 'GYM_ACCOUNT-dashboard',
        component: () => import('@/components/GYM_ACCOUNT/AccountDashboard.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'weekly-classes',
        name: 'GYM_ACCOUNT-weekly-classes',
        component: () => import('@/components/GYM/Eventos/ClasesSemanales.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'pos',
        name: 'GYM_ACCOUNT-pos',
        component: () => import('@/components/GYM/Pos/PuntoVenta.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'register-clients',
        name: 'register-clients',
        component: () => import('@/components/GYM/Register/RegisterClients.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'register-staff',
        name: 'register-staff',
        component: () => import('@/components/GYM/Register/RegisterStaff.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'view-clients',
        name: 'view-clients',
        component: () => import('@/components/GYM/Views/ViewClients.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'view-staff',
        name: 'view-staff',
        component: () => import('@/components/GYM/Views/ViewStaff.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'editar-usuario/:id',
        name: 'edit-user',
        component: () => import('@/components/GYM/Edits/EditUser.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'editar-staff/:id',
        name: 'edit-staff',
        component: () => import('@/components/GYM/Edits/EditStaff.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'pay/:id',
        name: 'pay',
        component: () => import('@/components/GYM/Payments/Payments.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'statistics/:id',
        name: 'statistics',
        component: () => import('@/components/GYM/Statistics/GymStatistics.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'mail/:id',
        name: 'mail',
        component: () => import('@/components/GYM/Email/Mail.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'attendance',
        name: 'attendance-log',
        component: () => import('@/components/GYM/Bitacora/AttendanceLog.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'debtors',
        name: 'debtors-list',
        component: () => import('@/components/GYM/Bitacora/DebtorsList.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'renewals',
        name: 'renewals',
        component: () => import('@/components/GYM/Bitacora/Renewals.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        // Bitácora: sedes pausadas por cambio de membresía (tarifa de menor alcance)
        path: 'membership-changes',
        name: 'membership-changes',
        component: () => import('@/components/GYM/Bitacora/MembershipChanges.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'revenue',
        name: 'revenue-log',
        component: () => import('@/components/GYM/Bitacora/RevenueLog.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'payments',
        name: 'payments',
        component: () => import('@/components/GYM/Payments/PaymentsList.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'earnings',
        name: 'earnings',
        redirect: '/GYM_ACCOUNT/revenue',
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'cutoff-dates',
        name: 'GYM_ACCOUNT-cutoff-dates',
        component: () => import('@/views/CutoffDatesPage.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        // Ruta anterior: se conserva como redirección para no romper enlaces guardados.
        path: 'cut',
        name: 'cut',
        redirect: { name: 'GYM_ACCOUNT-cutoff-dates' },
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'audit-log',
        name: 'audit-log',
        component: () => import('@/components/GYM/Bitacora/AuditLog.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'cash-history',
        name: 'cash-history',
        component: () => import('@/components/GYM/Bitacora/CashHistory.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'membership-history',
        name: 'membership-history',
        component: () => import('@/components/GYM/Bitacora/MembershipHistory.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'pricing',
        name: 'pricing-management',
        component: () => import('@/components/GYM/Configuration/PricingManagement.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'fees',
        name: 'fees-management',
        component: () => import('@/components/GYM/Configuration/FeesManagement.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/components/GYM/Settings/GymSettings.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'graph',
        name: 'graph',
        component: () => import('@/components/GYM/Bitacora/AttendanceLog.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'bulk-email',
        name: 'bulk-email',
        component: () => import('@/components/GYM/Email/BulkEmail.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'promos',
        name: 'promos',
        redirect: '/GYM_ACCOUNT/payments',
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'help',
        name: 'help',
        component: () => import('@/components/GYM/Extras/GymHelpPage.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: 'profile',
        name: 'profile',
        component: () => import('@/components/GYM_ACCOUNT/Profile/AccountProfile.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: '/GYM_ACCOUNT/gym-hours',
        name: 'gym-hours',
        component: () => import('@/views/GymHoursPage.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
      {
        path: '/GYM_ACCOUNT/gym-events',
        name: 'gym-events',
        component: () => import('@/views/GymEventsPage.vue'),
        meta: { allowedRole: 'GYM_ACCOUNT' }
      },
    ]
    
  }
];