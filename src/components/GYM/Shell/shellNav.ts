// Navegación de cada rol del personal: una sola fuente para la barra de escritorio,
// la barra inferior móvil y las hojas. Mantiene exactamente las rutas y
// permisos que tenían los cuatro Heading originales; el entrenador (GYM_COACH)
// usa el mismo contenedor con sus propias secciones y sin las acciones del gimnasio.
import type { GymRoleKey } from '@/utils/gymSession';

/** Roles que usan GymShell: los cuatro del gimnasio, el entrenador y el socio. */
export type ShellRoleKey = GymRoleKey | 'GYM_COACH' | 'Member';
import { SHELL_ICON, SHELL_ICON_LINEA } from './shellIcons';

export type ShellTone = 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'neutral';
export type ShellGroupId = 'users' | 'clients' | 'agenda' | 'administration' | 'reports' | 'coach'
  | 'routines' | 'health' | 'membership' | 'explore';

export interface ShellLink {
  to: string;
  /** Clave en i18n.js; vacía = usar es/en. */
  key: string;
  es: string;
  en: string;
  dEs: string;
  dEn: string;
  icon: string;
  tone: ShellTone;
  divider?: boolean;
}

export interface ShellGroup {
  id: ShellGroupId;
  key: string;
  es: string;
  en: string;
  titleEs: string;
  titleEn: string;
  icon: string;
  items: ShellLink[];
}

export type ShellDesktopEntry =
  | { kind: 'link'; id: string; to: string; key: string; es: string; en: string; icon: string }
  | { kind: 'group'; group: ShellGroup };

export interface ShellTab {
  id: string;
  /** 'fab' sin `to`: el botón central abre la hoja del grupo con el mismo id. */
  kind: 'link' | 'sheet' | 'fab';
  to?: string;
  key: string;
  es: string;
  en: string;
  icon: string;
}

/** Acciones del contenedor que dependen de los endpoints /api/gym/* (el entrenador no tiene acceso). */
export interface ShellFeatures {
  website: boolean;
  qr: boolean;
  notifications: boolean;
  push: boolean;
  lang: boolean;
  help: boolean;
}

export interface ShellNav {
  role: ShellRoleKey;
  /** Variante de iconos (solo el entrenador: línea). Sin valor = SHELL_ICON. */
  icons?: Partial<Record<keyof typeof SHELL_ICON, string>>;
  features: ShellFeatures;
  base: string;
  /** 'switch': el usuario elige sucursal. 'static': sucursal asignada. */
  branchMode: 'switch' | 'static';
  desktop: ShellDesktopEntry[];
  tabs: ShellTab[];
  /** Grupos que se abren como hoja desde una pestaña de la barra inferior. */
  sheetGroups: ShellGroup[];
  /** Grupos listados dentro de la hoja «Más». */
  moreGroups: ShellGroup[];
  /** Mostrar «Mi perfil» como mosaico en «Más» (no si ya es pestaña). */
  moreProfileTile: boolean;
  badgeMax: number;
  defaultName: string;
  /** El nombre del propietario se consulta en /api/gym/perfil. */
  loadsOwnerName: boolean;
  /** Clave de localStorage del idioma («<ROL>-idioma»; el socio usa «member-idioma»). */
  langKey: string;
  /** Alcance de Web Push (PushPrompt). */
  pushScope: 'gym' | 'member';
  /** Página de ayuda del rol (si tiene una), en el menú de perfil y en «Más». */
  helpTo?: string;
  /** Página con todas las sedes (debajo del selector de sucursal). */
  branchesTo?: string;
  /** Clave de las preferencias del menú móvil (el socio conserva «member»). */
  mobileScope?: string;
}

const I = SHELL_ICON;

function usersGroup(base: string, withStaff: boolean, asClients: boolean): ShellGroup {
  const items: ShellLink[] = [
    { to: `${base}/view-clients`, key: 'viewClients', es: 'Clientes', en: 'Clients', dEs: 'Consultar y administrar clientes', dEn: 'Manage clients', icon: I.user, tone: 'blue' },
  ];
  if (withStaff) {
    items.push({ to: `${base}/view-staff`, key: 'viewStaff', es: 'Personal', en: 'Staff', dEs: 'Consultar y administrar personal', dEn: 'Manage staff', icon: I.user, tone: 'purple' });
  }
  items.push({ to: `${base}/register-clients`, key: 'registerClients', es: 'Registrar cliente', en: 'Register client', dEs: 'Agregar un nuevo cliente', dEn: 'Add a new client', icon: I.userAdd, tone: 'green', divider: true });
  items.push({ to: `${base}/pos`, key: '', es: 'Punto de venta', en: 'Point of sale', dEs: 'Venta de productos e inventario', dEn: 'Product sales and inventory', icon: I.cart, tone: 'green' });
  if (withStaff) {
    items.push({ to: `${base}/register-staff`, key: 'registerStaff', es: 'Registrar personal', en: 'Register staff', dEs: 'Agregar nuevo personal', dEn: 'Add new staff', icon: I.userAdd, tone: 'orange' });
  }
  return asClients
    ? { id: 'clients', key: 'viewClients', es: 'Clientes', en: 'Clients', titleEs: 'Gestión de clientes', titleEn: 'Client management', icon: I.users, items }
    : { id: 'users', key: 'users', es: 'Usuarios', en: 'Users', titleEs: 'Gestión de usuarios', titleEn: 'User management', icon: I.users, items };
}

function agendaGroup(base: string): ShellGroup {
  return {
    id: 'agenda', key: '', es: 'Agenda', en: 'Schedule', titleEs: 'Horarios, eventos y clases', titleEn: 'Hours, events & classes', icon: I.event,
    items: [
      { to: `${base}/gym-hours`, key: '', es: 'Horario', en: 'Schedule', dEs: 'Días y horas de apertura del gimnasio', dEn: 'Gym opening days and hours', icon: I.clock, tone: 'blue' },
      { to: `${base}/gym-events`, key: '', es: 'Eventos', en: 'Events', dEs: 'Torneos y actividades especiales', dEn: 'Tournaments and special activities', icon: I.event, tone: 'purple' },
      { to: `${base}/weekly-classes`, key: '', es: 'Clases y reservas', en: 'Classes & bookings', dEs: 'Lista de lugares y corte por clase', dEn: 'Spot lists and class cash-out', icon: I.classes, tone: 'orange' },
    ],
  };
}

function cutoffDatesLink(base: string): ShellLink {
  return { to: `${base}/cutoff-dates`, key: '', es: 'Fechas de corte', en: 'Cutoff dates', dEs: 'Periodos y días de corte de cobro', dEn: 'Billing periods and cutoff days', icon: I.calendar, tone: 'orange' };
}

/** Propietario y Admin: tarifas, morosidad y fechas de corte. Gerente: solo fechas de corte (sus permisos actuales). */
function adminGroup(base: string, full: boolean): ShellGroup {
  const items: ShellLink[] = full
    ? [
        { to: `${base}/pricing`, key: 'pricingAndPromos', es: 'Precios y promociones', en: 'Pricing & promos', dEs: 'Tarifas, planes y promociones', dEn: 'Rates, plans and promotions', icon: I.tag, tone: 'blue' },
        { to: `${base}/fees`, key: 'feesAndSurcharges', es: 'Multas y recargos', en: 'Fees & surcharges', dEs: 'Reglas de morosidad y recargos', dEn: 'Late fees and surcharge rules', icon: I.fee, tone: 'purple' },
        cutoffDatesLink(base),
      ]
    : [cutoffDatesLink(base)];
  return {
    id: 'administration', key: 'administration', es: 'Administración', en: 'Administration', titleEs: 'Administración', titleEn: 'Administration', icon: I.admin,
    items,
  };
}

function reportsGroup(base: string, full: boolean): ShellGroup {
  const debtors: ShellLink = { to: `${base}/debtors`, key: 'debtors', es: 'Deudores', en: 'Debtors', dEs: 'Clientes con adeudos', dEn: 'Outstanding balances', icon: I.alert, tone: 'red' };
  const attendance: ShellLink = { to: `${base}/attendance`, key: 'attendance', es: 'Asistencias', en: 'Attendance', dEs: 'Registro de asistencias', dEn: 'Attendance records', icon: I.calendar, tone: 'blue' };
  const membershipChanges: ShellLink = { to: `${base}/membership-changes`, key: '', es: 'Cambio de membresía', en: 'Membership changes', dEs: 'Historial de cambios de tarifa y sedes pausadas', dEn: 'Rate change history and paused branches', icon: I.renew, tone: 'orange' };
  const renewals: ShellLink = { to: `${base}/renewals`, key: 'renewals', es: 'Renovaciones', en: 'Renewals', dEs: 'Seguimiento de membresías', dEn: 'Membership renewals', icon: I.renew, tone: 'purple' };
  const items: ShellLink[] = full
    ? [
        { to: `${base}/revenue`, key: 'revenue', es: 'Ingresos', en: 'Revenue', dEs: 'Historial de ingresos', dEn: 'Revenue history', icon: I.chart, tone: 'green' },
        debtors,
        attendance,
        renewals,
        membershipChanges,
        { to: `${base}/audit-log`, key: 'auditLog', es: 'Auditoría', en: 'Audit log', dEs: 'Registro de acciones del sistema', dEn: 'System activity records', icon: I.alert, tone: 'blue' },
        { to: `${base}/cash-history`, key: '', es: 'Ingresos de eventos', en: 'Event income', dEs: 'Pagos de reservaciones y entradas de eventos', dEn: 'Event booking and entry payments', icon: I.ticket, tone: 'orange' },
        { to: `${base}/membership-history`, key: 'membershipHistory', es: 'Historial de membresías', en: 'Membership history', dEs: 'Inscripciones, cambios y cancelaciones', dEn: 'Registrations, changes and cancellations', icon: I.renew, tone: 'purple' },
      ]
    : [debtors, attendance, renewals, membershipChanges];
  return { id: 'reports', key: 'logbook', es: 'Reportes', en: 'Reports', titleEs: 'Reportes y bitácora', titleEn: 'Reports & logbook', icon: I.chart, items };
}

/** Entrenador: Inicio, Socios, Rutinas (botón central), Agenda y Avisos; sin pagos, QR ni sitio web. */
function coachNav(): ShellNav {
  const I = { ...SHELL_ICON, ...SHELL_ICON_LINEA };
  const base = '/GYM_COACH';
  const link = (id: string, path: string, es: string, en: string, icon: string): ShellDesktopEntry =>
    ({ kind: 'link', id, to: `${base}/${path}`, key: '', es, en, icon });
  const avisos: ShellLink = { to: `${base}/avisos`, key: '', es: 'Avisos', en: 'Announcements', dEs: 'Mensajes a tus socios', dEn: 'Messages to your members', icon: I.megaphone, tone: 'orange' };
  return {
    role: 'GYM_COACH',
    icons: SHELL_ICON_LINEA,
    // Ayuda, idioma y campana como los demás roles; sin QR ni sitio web. Su push va por /api/coach/push.
    features: { website: false, qr: false, notifications: true, push: true, lang: true, help: true },
    base,
    branchMode: 'switch',
    desktop: [
      link('home', 'dashboard', 'Inicio', 'Home', I.home),
      link('clientes', 'clientes', 'Socios', 'Members', I.users),
      link('rutinas', 'rutinas', 'Rutinas', 'Routines', I.classes),
      link('agenda', 'agenda', 'Agenda', 'Schedule', I.event),
      link('avisos', 'avisos', 'Avisos', 'Announcements', I.megaphone),
    ],
    tabs: [
      { id: 'home', kind: 'link', to: `${base}/dashboard`, key: '', es: 'Inicio', en: 'Home', icon: I.home },
      { id: 'clientes', kind: 'link', to: `${base}/clientes`, key: '', es: 'Socios', en: 'Members', icon: I.users },
      { id: 'rutinas', kind: 'fab', to: `${base}/rutinas`, key: '', es: 'Rutinas', en: 'Routines', icon: I.classes },
      { id: 'agenda', kind: 'link', to: `${base}/agenda`, key: '', es: 'Agenda', en: 'Schedule', icon: I.event },
      { id: 'more', kind: 'sheet', key: '', es: 'Más', en: 'More', icon: I.gear },
    ],
    sheetGroups: [],
    moreGroups: [{ id: 'coach', key: '', es: 'Comunicación', en: 'Communication', titleEs: 'Comunicación', titleEn: 'Communication', icon: I.megaphone, items: [avisos] }],
    moreProfileTile: true,
    badgeMax: 9,
    defaultName: 'Entrenador',
    loadsOwnerName: false,
    langKey: 'GYM_COACH-idioma',
    pushScope: 'gym',
  };
}

/** Socio: Inicio, Clases, Rutinas (botón central, hoja), Membresía (hoja) y Más (salud, gimnasios). */
function memberNav(): ShellNav {
  const base = '/Member';
  const l = (path: string, es: string, en: string, dEs: string, dEn: string, icon: string, tone: ShellTone): ShellLink =>
    ({ to: `${base}/${path}`, key: '', es, en, dEs, dEn, icon, tone });
  const routines: ShellGroup = {
    id: 'routines', key: '', es: 'Rutinas', en: 'Routines', titleEs: 'Rutinas y entrenadores', titleEn: 'Routines & trainers', icon: I.classes,
    items: [
      l('routines', 'Explorar rutinas', 'Explore routines', 'Catálogo de rutinas para tu objetivo', 'Routines for your goal', I.compass, 'orange'),
      l('my-routines', 'Mis rutinas', 'My routines', 'Tus favoritas y tu semana', 'Your favorites and your week', I.clipboard, 'green'),
      l('trainer-routines', 'De mi entrenador', 'From my trainer', 'Planes que te asignó tu entrenador', 'Plans assigned by your trainer', I.classes, 'orange'),
      l('trainers', 'Entrenadores', 'Trainers', 'Conoce al equipo de tu gimnasio', 'Meet your gym team', I.user, 'neutral'),
    ],
  };
  const health: ShellGroup = {
    id: 'health', key: '', es: 'Salud', en: 'Health', titleEs: 'Salud y progreso', titleEn: 'Health & progress', icon: I.heart,
    items: [
      l('body-calculator', 'Calculadora corporal', 'Body calculator', 'IMC, grasa y calorías', 'BMI, body fat and calories', I.calc, 'orange'),
      l('nutrition-plan', 'Plan nutricional', 'Nutrition plan', 'Comidas e indicaciones', 'Meals and guidance', I.food, 'green'),
      l('statistics', 'Estadísticas', 'Statistics', 'Asistencias y avance', 'Attendance and progress', I.chart, 'neutral'),
    ],
  };
  const membership: ShellGroup = {
    id: 'membership', key: '', es: 'Membresía', en: 'Membership', titleEs: 'Membresía y pagos', titleEn: 'Membership & payments', icon: I.pay,
    items: [
      l('membership', 'Estado de membresía', 'Membership status', 'Vigencia, adeudo y pago en línea', 'Validity, balance and online payment', I.ticket, 'orange'),
      l('payments-history', 'Historial de pagos', 'Payment history', 'Tus pagos y comprobantes', 'Your payments and receipts', I.clipboard, 'neutral'),
      l('store', 'Productos', 'Products', 'Aparta y paga en recepción', 'Reserve and pay at the front desk', I.cart, 'green'),
    ],
  };
  const explore: ShellGroup = {
    id: 'explore', key: '', es: 'Gimnasios', en: 'Gyms', titleEs: 'Gimnasios y sedes', titleEn: 'Gyms & branches', icon: I.building,
    items: [l('gyms', 'Gimnasios y sedes', 'Gyms & branches', 'Horarios, ubicación y servicios', 'Hours, location and services', I.building, 'neutral')],
  };
  return {
    role: 'Member',
    features: { website: false, qr: true, notifications: true, push: true, lang: true, help: true },
    base,
    branchMode: 'switch',
    desktop: [
      { kind: 'link', id: 'home', to: `${base}/dashboard`, key: '', es: 'Inicio', en: 'Home', icon: I.home },
      { kind: 'link', id: 'classes', to: `${base}/classes`, key: '', es: 'Clases', en: 'Classes', icon: I.event },
      { kind: 'group', group: routines },
      { kind: 'group', group: health },
      { kind: 'group', group: membership },
    ],
    tabs: [
      { id: 'home', kind: 'link', to: `${base}/dashboard`, key: '', es: 'Inicio', en: 'Home', icon: I.home },
      { id: 'classes', kind: 'link', to: `${base}/classes`, key: '', es: 'Clases', en: 'Classes', icon: I.event },
      { id: 'routines', kind: 'fab', key: '', es: 'Rutinas', en: 'Routines', icon: I.classes },
      { id: 'membership', kind: 'sheet', key: '', es: 'Pagos', en: 'Payments', icon: I.pay },
      { id: 'more', kind: 'sheet', key: '', es: 'Más', en: 'More', icon: I.gear },
    ],
    sheetGroups: [routines, membership],
    moreGroups: [health, explore],
    moreProfileTile: true,
    badgeMax: 9,
    defaultName: 'Miembro',
    loadsOwnerName: false,
    langKey: 'member-idioma',
    pushScope: 'member',
    helpTo: `${base}/help`,
    branchesTo: `${base}/gyms`,
    mobileScope: 'member',
  };
}

export function buildShellNav(role: ShellRoleKey): ShellNav {
  if (role === 'GYM_COACH') return coachNav();
  if (role === 'Member') return memberNav();
  const base = `/${role}`;
  const home: ShellDesktopEntry = { kind: 'link', id: 'home', to: `${base}/dashboard`, key: '', es: 'Inicio', en: 'Home', icon: I.home };
  const payments: ShellDesktopEntry = { kind: 'link', id: 'payments', to: `${base}/payments`, key: '', es: 'Pagos', en: 'Payments', icon: I.pay };

  const isOwner = role === 'GYM_ACCOUNT';
  const isAdminLike = role === 'GYM_ACCOUNT' || role === 'GYM_ADMIN';
  const isRecep = role === 'GYM_RECEPCIONIST';
  const isManager = role === 'GYM_MANAGER';

  const people = usersGroup(base, isAdminLike, isRecep);
  const agenda = isOwner ? agendaGroup(base) : null;
  const admin = isAdminLike || isManager ? adminGroup(base, isAdminLike) : null;
  const reports = isRecep ? null : reportsGroup(base, isAdminLike);

  const desktop: ShellDesktopEntry[] = [home, { kind: 'group', group: people }, payments];
  if (agenda) desktop.push({ kind: 'group', group: agenda });
  if (admin) desktop.push({ kind: 'group', group: admin });
  if (reports) desktop.push({ kind: 'group', group: reports });

  const tabs: ShellTab[] = [
    { id: 'home', kind: 'link', to: `${base}/dashboard`, key: '', es: 'Inicio', en: 'Home', icon: I.home },
    { id: people.id, kind: 'sheet', key: people.key, es: people.es, en: people.en, icon: I.users },
    { id: 'payments', kind: 'fab', to: `${base}/payments`, key: '', es: 'Pagos', en: 'Payments', icon: I.pay },
    reports
      ? { id: 'reports', kind: 'sheet', key: 'logbook', es: 'Reportes', en: 'Reports', icon: I.chart }
      : { id: 'profile', kind: 'link', to: `${base}/profile`, key: 'profile', es: 'Mi perfil', en: 'My profile', icon: I.user },
    { id: 'more', kind: 'sheet', key: '', es: 'Más', en: 'More', icon: I.gear },
  ];

  const defaultNames: Record<GymRoleKey, string> = {
    GYM_ACCOUNT: '',
    GYM_ADMIN: 'Administrador',
    GYM_MANAGER: 'Gerente',
    GYM_RECEPCIONIST: 'Recepción',
  };

  return {
    role,
    features: { website: true, qr: true, notifications: true, push: true, lang: true, help: true },
    base,
    branchMode: isAdminLike ? 'switch' : 'static',
    desktop,
    tabs,
    sheetGroups: reports ? [people, reports] : [people],
    moreGroups: [agenda, admin].filter((g): g is ShellGroup => g !== null),
    moreProfileTile: !isRecep,
    badgeMax: isAdminLike ? 99 : 9,
    defaultName: defaultNames[role],
    loadsOwnerName: isOwner,
    langKey: `${role}-idioma`,
    pushScope: 'gym',
  };
}

/** Pestaña inferior activa según la ruta actual. */
export function resolveActiveTab(nav: ShellNav, path: string): string {
  const starts = (to: string) => path.startsWith(to);
  const groupActive = (g: ShellGroup) => g.items.some((l) => starts(l.to));

  for (const tab of nav.tabs) {
    if ((tab.kind === 'link' || tab.kind === 'fab') && tab.to && starts(tab.to)) return tab.id;
    // Botón central sin ruta: activo si la página pertenece a su grupo.
    if (tab.kind === 'fab' && !tab.to && nav.sheetGroups.some((g) => g.id === tab.id && groupActive(g))) return tab.id;
  }
  for (const g of nav.sheetGroups) {
    if (groupActive(g)) return g.id;
  }
  if (
    nav.moreGroups.some(groupActive) ||
    starts(`${nav.base}/settings`) ||
    (nav.helpTo ? starts(nav.helpTo) : false) ||
    (nav.moreProfileTile && starts(`${nav.base}/profile`))
  ) {
    return 'more';
  }
  return '';
}

export function isGroupActive(group: ShellGroup, path: string): boolean {
  return group.items.some((l) => path.startsWith(l.to));
}
