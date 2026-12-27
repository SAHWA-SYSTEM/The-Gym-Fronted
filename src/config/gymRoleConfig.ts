import type { GymRoleKey } from '@/utils/gymSession';

export interface GymNavItem {
  to: string;
  labelEs: string;
  labelEn: string;
  icon: string;
}

export interface GymNavGroup {
  id: 'users' | 'agenda' | 'admin' | 'reports';
  labelEs: string;
  labelEn: string;
  icon: string;
  items: GymNavItem[];
}

export interface GymQuickAction {
  id: string;
  labelEs: string;
  labelEn: string;
  descEs: string;
  descEn: string;
  icon: string;
  to?: string;
  modal?: 'bulk-email' | 'promos' | 'cut' | 'cut-view';
}

export interface GymRoleConfig {
  role: GymRoleKey;
  basePath: string;
  routePrefix: string;
  roleTitleEs: string;
  roleTitleEn: string;
  defaultDisplayName: string;
  canSwitchBranch: boolean;
  canToggleGymStatus: boolean;
  canManageBranches: boolean;
  canEditCut: boolean;
  showFinancialSummary: boolean;
  showOccupancyWidget: boolean;
  showWeeklyChart: boolean;
  showAlertsPanel: boolean;
  showMapWidget: boolean;
  isCounterLayout: boolean;
  identityEndpoint: '/api/gym/perfil' | '/api/gym/identidad-visual';
  profileMode: 'gym' | 'staff_editable' | 'staff_restricted';
  profileEndpoint: string;
  showManagerAssignment: boolean;
  navGroups: GymNavGroup[];
  quickActions: GymQuickAction[];
}

function buildNavGroups(role: GymRoleKey, base: string): GymNavGroup[] {
  const allReports: GymNavItem[] = [
    { to: `${base}/revenue`, labelEs: 'Ingresos', labelEn: 'Revenue', icon: 'revenue' },
    { to: `${base}/debtors`, labelEs: 'Deudores', labelEn: 'Debtors', icon: 'debtors' },
    { to: `${base}/attendance`, labelEs: 'Asistencias', labelEn: 'Attendance', icon: 'attendance' },
    { to: `${base}/renewals`, labelEs: 'Renovaciones', labelEn: 'Renewals', icon: 'renewals' },
    { to: `${base}/audit-log`, labelEs: 'Auditoría', labelEn: 'Audit log', icon: 'audit' },
    { to: `${base}/cash-history`, labelEs: 'Ingresos de eventos', labelEn: 'Event revenue', icon: 'events' },
    { to: `${base}/membership-history`, labelEs: 'Membresías', labelEn: 'Memberships', icon: 'membership' },
  ];

  const managerReports: GymNavItem[] = [
    { to: `${base}/debtors`, labelEs: 'Deudores', labelEn: 'Debtors', icon: 'debtors' },
    { to: `${base}/attendance`, labelEs: 'Asistencias', labelEn: 'Attendance', icon: 'attendance' },
    { to: `${base}/renewals`, labelEs: 'Renovaciones', labelEn: 'Renewals', icon: 'renewals' },
  ];

  const groups: GymNavGroup[] = [];

  if (role === 'GYM_ACCOUNT' || role === 'GYM_ADMIN') {
    groups.push({
      id: 'users',
      labelEs: 'Usuarios',
      labelEn: 'Users',
      icon: 'users',
      items: [
        { to: `${base}/view-clients`, labelEs: 'Ver clientes', labelEn: 'View clients', icon: 'clients' },
        { to: `${base}/register-clients`, labelEs: 'Registrar cliente', labelEn: 'Register client', icon: 'add-user' },
        { to: `${base}/view-staff`, labelEs: 'Ver personal', labelEn: 'View staff', icon: 'staff' },
        { to: `${base}/register-staff`, labelEs: 'Registrar personal', labelEn: 'Register staff', icon: 'add-staff' },
      ],
    });
  } else {
    groups.push({
      id: 'users',
      labelEs: role === 'GYM_RECEPCIONIST' ? 'Clientes' : 'Usuarios',
      labelEn: role === 'GYM_RECEPCIONIST' ? 'Clients' : 'Users',
      icon: 'users',
      items: [
        { to: `${base}/view-clients`, labelEs: 'Ver clientes', labelEn: 'View clients', icon: 'clients' },
        { to: `${base}/register-clients`, labelEs: 'Registrar cliente', labelEn: 'Register client', icon: 'add-user' },
      ],
    });
  }

  if (role === 'GYM_ACCOUNT') {
    groups.push({
      id: 'agenda',
      labelEs: 'Agenda',
      labelEn: 'Schedule',
      icon: 'calendar',
      items: [
        { to: `${base}/gym-hours`, labelEs: 'Horarios de apertura', labelEn: 'Opening hours', icon: 'clock' },
        { to: `${base}/gym-events`, labelEs: 'Eventos', labelEn: 'Events', icon: 'calendar' },
        { to: `${base}/weekly-classes`, labelEs: 'Clases semanales', labelEn: 'Weekly classes', icon: 'classes' },
      ],
    });
  }

  if (role === 'GYM_ACCOUNT' || role === 'GYM_ADMIN') {
    groups.push({
      id: 'admin',
      labelEs: 'Administración',
      labelEn: 'Administration',
      icon: 'sliders',
      items: [
        { to: `${base}/pricing`, labelEs: 'Precios y promociones', labelEn: 'Pricing & promos', icon: 'pricing' },
        { to: `${base}/fees`, labelEs: 'Morosidad y multas', labelEn: 'Fees & late rules', icon: 'fees' },
        { to: `${base}/weekly-classes`, labelEs: 'Clases semanales', labelEn: 'Weekly classes', icon: 'classes' },
      ],
    });
    groups.push({
      id: 'reports',
      labelEs: 'Reportes',
      labelEn: 'Reports',
      icon: 'chart',
      items: allReports,
    });
  } else if (role === 'GYM_MANAGER') {
    groups.push({
      id: 'reports',
      labelEs: 'Reportes',
      labelEn: 'Reports',
      icon: 'chart',
      items: managerReports,
    });
  }

  return groups;
}

function buildQuickActions(role: GymRoleKey, base: string): GymQuickAction[] {
  if (role === 'GYM_ACCOUNT' || role === 'GYM_ADMIN') {
    return [
      { id: 'register-client', labelEs: 'Registrar cliente', labelEn: 'Register client', descEs: 'Alta de nuevo socio', descEn: 'Add new member', icon: 'add-user', to: `${base}/register-clients` },
      { id: 'register-payment', labelEs: 'Registrar pago', labelEn: 'Register payment', descEs: 'Cobrar membresía', descEn: 'Collect membership', icon: 'pay', to: `${base}/payments` },
      { id: 'register-staff', labelEs: 'Registrar personal', labelEn: 'Register staff', descEs: 'Nuevo colaborador', descEn: 'Add team member', icon: 'add-staff', to: `${base}/register-staff` },
      { id: 'bulk-email', labelEs: 'Correo masivo', labelEn: 'Bulk email', descEs: 'Avisos a socios', descEn: 'Notify members', icon: 'mail', modal: 'bulk-email' },
      { id: 'promos', labelEs: 'Promociones', labelEn: 'Promotions', descEs: 'Planes y ofertas', descEn: 'Plans & offers', icon: 'tag', to: `${base}/pricing` },
      { id: 'cut', labelEs: 'Días de corte', labelEn: 'Billing cuts', descEs: 'Configurar cortes', descEn: 'Configure cut dates', icon: 'calendar', modal: 'cut' },
    ];
  }

  if (role === 'GYM_MANAGER') {
    return [
      { id: 'register-client', labelEs: 'Registrar cliente', labelEn: 'Register client', descEs: 'Alta de nuevo socio', descEn: 'Add new member', icon: 'add-user', to: `${base}/register-clients` },
      { id: 'register-payment', labelEs: 'Registrar pago', labelEn: 'Register payment', descEs: 'Cobrar membresía', descEn: 'Collect membership', icon: 'pay', to: `${base}/payments` },
      { id: 'bulk-email', labelEs: 'Correo masivo', labelEn: 'Bulk email', descEs: 'Avisos a socios', descEn: 'Notify members', icon: 'mail', modal: 'bulk-email' },
      { id: 'cut-view', labelEs: 'Días de corte', labelEn: 'Billing cuts', descEs: 'Consultar cortes', descEn: 'View cut dates', icon: 'calendar', modal: 'cut-view' },
    ];
  }

  return [
    { id: 'register-client', labelEs: 'Registrar cliente', labelEn: 'Register client', descEs: 'Alta en mostrador', descEn: 'Front desk signup', icon: 'add-user', to: `${base}/register-clients` },
    { id: 'view-clients', labelEs: 'Ver clientes', labelEn: 'View clients', descEs: 'Directorio de socios', descEn: 'Members directory', icon: 'clients', to: `${base}/view-clients` },
    { id: 'register-payment', labelEs: 'Registrar pago', labelEn: 'Register payment', descEs: 'Cobrar membresía', descEn: 'Collect membership', icon: 'pay', to: `${base}/payments` },
    { id: 'promos', labelEs: 'Promociones', labelEn: 'Promotions', descEs: 'Ofertas vigentes', descEn: 'Active offers', icon: 'tag', modal: 'promos' },
  ];
}

export const GYM_ROLE_CONFIG: Record<GymRoleKey, GymRoleConfig> = {
  GYM_ACCOUNT: {
    role: 'GYM_ACCOUNT',
    basePath: '/GYM_ACCOUNT',
    routePrefix: '',
    roleTitleEs: 'Propietario',
    roleTitleEn: 'Owner',
    defaultDisplayName: 'Propietario',
    canSwitchBranch: true,
    canToggleGymStatus: true,
    canManageBranches: true,
    canEditCut: true,
    showFinancialSummary: true,
    showOccupancyWidget: false,
    showWeeklyChart: true,
    showAlertsPanel: true,
    showMapWidget: false,
    isCounterLayout: false,
    identityEndpoint: '/api/gym/perfil',
    profileMode: 'gym',
    profileEndpoint: '/api/gym/perfil',
    showManagerAssignment: false,
    navGroups: buildNavGroups('GYM_ACCOUNT', '/GYM_ACCOUNT'),
    quickActions: buildQuickActions('GYM_ACCOUNT', '/GYM_ACCOUNT'),
  },
  GYM_ADMIN: {
    role: 'GYM_ADMIN',
    basePath: '/GYM_ADMIN',
    routePrefix: 'GYM_ADMIN-',
    roleTitleEs: 'Administrador',
    roleTitleEn: 'Administrator',
    defaultDisplayName: 'Administrador',
    canSwitchBranch: true,
    canToggleGymStatus: true,
    canManageBranches: false,
    canEditCut: true,
    showFinancialSummary: true,
    showOccupancyWidget: false,
    showWeeklyChart: true,
    showAlertsPanel: true,
    showMapWidget: true,
    isCounterLayout: false,
    identityEndpoint: '/api/gym/identidad-visual',
    profileMode: 'staff_editable',
    profileEndpoint: '/api/personal/mi-perfil',
    showManagerAssignment: false,
    navGroups: buildNavGroups('GYM_ADMIN', '/GYM_ADMIN'),
    quickActions: buildQuickActions('GYM_ADMIN', '/GYM_ADMIN'),
  },
  GYM_MANAGER: {
    role: 'GYM_MANAGER',
    basePath: '/GYM_MANAGER',
    routePrefix: 'GYM_MANAGER-',
    roleTitleEs: 'Gerente de sucursal',
    roleTitleEn: 'Branch manager',
    defaultDisplayName: 'Gerente',
    canSwitchBranch: false,
    canToggleGymStatus: false,
    canManageBranches: false,
    canEditCut: false,
    showFinancialSummary: false,
    showOccupancyWidget: true,
    showWeeklyChart: true,
    showAlertsPanel: true,
    showMapWidget: true,
    isCounterLayout: false,
    identityEndpoint: '/api/gym/identidad-visual',
    profileMode: 'staff_editable',
    profileEndpoint: '/api/personal/mi-perfil-gerente',
    showManagerAssignment: true,
    navGroups: buildNavGroups('GYM_MANAGER', '/GYM_MANAGER'),
    quickActions: buildQuickActions('GYM_MANAGER', '/GYM_MANAGER'),
  },
  GYM_RECEPCIONIST: {
    role: 'GYM_RECEPCIONIST',
    basePath: '/GYM_RECEPCIONIST',
    routePrefix: 'GYM_RECEPCIONIST-',
    roleTitleEs: 'Recepcionista',
    roleTitleEn: 'Receptionist',
    defaultDisplayName: 'Recepción',
    canSwitchBranch: false,
    canToggleGymStatus: false,
    canManageBranches: false,
    canEditCut: false,
    showFinancialSummary: false,
    showOccupancyWidget: false,
    showWeeklyChart: false,
    showAlertsPanel: false,
    showMapWidget: true,
    isCounterLayout: true,
    identityEndpoint: '/api/gym/identidad-visual',
    profileMode: 'staff_restricted',
    profileEndpoint: '/api/personal/mi-perfil-recepcion',
    showManagerAssignment: false,
    navGroups: buildNavGroups('GYM_RECEPCIONIST', '/GYM_RECEPCIONIST'),
    quickActions: buildQuickActions('GYM_RECEPCIONIST', '/GYM_RECEPCIONIST'),
  },
};
