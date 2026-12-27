// Pasos del recorrido inicial por rol (ES/EN). Cada paso tiene una ruta principal:
// el recorrido navega ahí al mostrarlo, para que el usuario vea la interfaz real.
// Solo se usan rutas que existen en el router de cada rol.
import type { OnboardingRole } from '@/composables/useOnboarding';

export type OnboardingIcon =
  | 'wave' | 'branch' | 'store' | 'tag' | 'shield' | 'users' | 'card' | 'qr' | 'calendar' | 'spark' | 'dumbbell';

export interface OnboardingAction {
  es: string;
  en: string;
  /** Ruta dentro del panel del rol (se antepone /<ROL>). */
  to?: string;
  /** Acción especial en lugar de navegar. */
  run?: 'member-qr';
}

export interface OnboardingStep {
  /** Pantalla del paso, dentro del panel del rol (se antepone /<ROL>). */
  route: string;
  /**
   * Elemento clave de la vista, como lista de selectores CSS: se resalta el primero
   * visible (escritorio o móvil). Si no existe, no se resalta nada.
   */
  highlight?: string;
  icon: OnboardingIcon;
  titleEs: string;
  titleEn: string;
  bodyEs: string;
  bodyEn: string;
  tips: Array<[es: string, en: string]>;
  actions: OnboardingAction[];
  /** Marca el paso como clave (se resalta). */
  key?: boolean;
}

const personalizeTips: Array<[string, string]> = [
  ['Temas de color, tipografía, densidad y Animaciones en Configuración.', 'Color themes, typography, density and Animations in Settings.'],
  ['Elige el menú del celular: barra inferior (ocultable) o menú lateral.', 'Pick the mobile menu: bottom bar (hideable) or side menu.'],
  ['El botón «?» explica cada pantalla; este recorrido se reabre desde Configuración.', 'The “?” button explains each screen; reopen this tour from Settings.'],
];

function managementSteps(role: 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER'): OnboardingStep[] {
  const isOwner = role === 'GYM_ACCOUNT';
  const isManager = role === 'GYM_MANAGER';
  const roleEs = isOwner ? 'Propietario' : isManager ? 'Gerente' : 'Administrador';
  const roleEn = isOwner ? 'Owner' : isManager ? 'Manager' : 'Administrator';

  return [
    {
      route: '/dashboard',
      highlight: '.sh-bar .sh-branch, .sh-top-branch',
      icon: 'branch',
      titleEs: `Bienvenido, ${roleEs}`,
      titleEn: `Welcome, ${roleEn}`,
      bodyEs: isManager
        ? 'Este recorrido te muestra el orden recomendado para dejar listo el gimnasio antes de inscribir clientes. Tu sucursal asignada aparece siempre en el encabezado.'
        : 'Este recorrido te muestra el orden recomendado para dejar listo el gimnasio antes de inscribir clientes. Todo lo que ves corresponde a la sucursal elegida en el encabezado.',
      bodyEn: isManager
        ? 'This tour shows the recommended order to get the gym ready before enrolling clients. Your assigned branch is always shown in the header.'
        : 'This tour shows the recommended order to get the gym ready before enrolling clients. Everything you see belongs to the branch selected in the header.',
      tips: isManager
        ? [['La sucursal asignada se ve en el encabezado (escritorio y celular).', 'Your assigned branch shows in the header (desktop and mobile).']]
        : [
            ['Escritorio: toca el nombre de la sucursal arriba a la izquierda para cambiar de sede.', 'Desktop: tap the branch name at the top left to switch locations.'],
            ['Celular: usa el selector «Sucursal actual» del encabezado.', 'Mobile: use the “Current branch” selector in the header.'],
          ],
      actions: [{ es: 'Ir al inicio', en: 'Go to home', to: '/dashboard' }],
    },
    {
      route: '/profile',
      highlight: '.page-header, .header-section',
      icon: 'store',
      titleEs: 'Perfil del gimnasio y horarios',
      titleEn: 'Gym profile & hours',
      bodyEs: 'Completa la identidad de la sede: logotipo, portada, datos de contacto y dirección. Después define los días y horas de apertura para que socios y recepción los consulten.',
      bodyEn: 'Complete the branch identity: logo, cover, contact details and address. Then set opening days and hours so members and reception can check them.',
      tips: [
        ['Logo y portada aparecen en el inicio y en la app de los socios.', 'Logo and cover show on the home screen and in the members’ app.'],
        ['El horario controla cuándo el gimnasio figura como abierto.', 'Hours control when the gym shows as open.'],
      ],
      actions: isOwner
        ? [{ es: 'Abrir perfil', en: 'Open profile', to: '/profile' }, { es: 'Configurar horario', en: 'Set hours', to: '/gym-hours' }]
        : [{ es: 'Abrir perfil', en: 'Open profile', to: '/profile' }],
    },
    {
      route: '/pricing',
      highlight: '.page-header, .header-section',
      icon: 'tag',
      key: true,
      titleEs: 'Tarifas y promociones',
      titleEn: 'Rates & promotions',
      bodyEs: 'Paso clave: crea primero las membresías, paquetes y precios. Sin tarifas no podrás inscribir ni cobrar a los clientes.',
      bodyEn: 'Key step: create memberships, packages and prices first. Without rates you can’t enroll or charge clients.',
      tips: [
        ['Define duración y precio de cada membresía.', 'Set the length and price of each membership.'],
        ['Las promociones se aplican después al momento del cobro.', 'Promotions are applied later at checkout.'],
      ],
      actions: [{ es: 'Ir a tarifas', en: 'Go to rates', to: '/pricing' }],
    },
    {
      route: isManager ? '/cutoff-dates' : '/fees',
      highlight: '.page-header, .header-section',
      icon: 'shield',
      titleEs: 'Morosidad y caja',
      titleEn: 'Late fees & cash register',
      bodyEs: isManager
        ? 'Revisa las fechas de corte de cobro y opera el corte de caja al cerrar cada turno.'
        : 'Define los días de gracia, multas y recargos por pago tardío, las fechas de corte de cobro y cómo operar el corte de caja al cierre de cada turno.',
      bodyEn: isManager
        ? 'Review billing cutoff dates and run the cash close at the end of each shift.'
        : 'Set grace days, fines and late-payment surcharges, billing cutoff dates and how to run the cash close at the end of each shift.',
      tips: [
        ['El corte de caja cuadra lo cobrado contra lo registrado.', 'The cash close matches collected money against records.'],
        ['Las fechas de corte definen cuándo vence cada periodo.', 'Cutoff dates define when each period is due.'],
      ],
      actions: isManager
        ? [{ es: 'Fechas de corte', en: 'Cutoff dates', to: '/cutoff-dates' }, { es: 'Corte de caja', en: 'Cash close', to: '/cut' }]
        : [{ es: 'Multas y recargos', en: 'Fees & surcharges', to: '/fees' }, { es: 'Corte de caja', en: 'Cash close', to: '/cut' }],
    },
    {
      route: isManager ? '/register-clients' : '/register-staff',
      highlight: '.page-header, .header-section',
      icon: 'users',
      titleEs: isManager ? 'Registrar clientes' : 'Registrar personal y clientes',
      titleEn: isManager ? 'Register clients' : 'Register staff & clients',
      bodyEs: isManager
        ? 'Con las tarifas listas, inscribe a los clientes y asígnales su membresía.'
        : 'Da de alta primero a tu equipo (recepción, gerentes, entrenadores) con su rol y sucursales; luego inscribe a los clientes con su membresía.',
      bodyEn: isManager
        ? 'With rates ready, enroll clients and assign their membership.'
        : 'First add your team (reception, managers, trainers) with their role and branches; then enroll clients with their membership.',
      tips: [['Cada cliente recibe su código QR de acceso.', 'Each client gets an access QR code.']],
      actions: isManager
        ? [{ es: 'Registrar cliente', en: 'Register client', to: '/register-clients' }]
        : [{ es: 'Registrar personal', en: 'Register staff', to: '/register-staff' }, { es: 'Registrar cliente', en: 'Register client', to: '/register-clients' }],
    },
    {
      route: '/payments',
      highlight: '.help-fab .btn-help',
      icon: 'spark',
      titleEs: 'Pagos, asistencias y personalización',
      titleEn: 'Payments, attendance & personalization',
      bodyEs: 'Registra cobros desde Pagos y controla el acceso escaneando el QR de cada socio. Ajusta la apariencia del panel a tu gusto.',
      bodyEn: 'Record charges in Payments and control access by scanning each member’s QR. Adjust the panel’s look to your liking.',
      tips: personalizeTips,
      actions: [
        { es: 'Ir a pagos', en: 'Go to payments', to: '/payments' },
        { es: 'Asistencias', en: 'Attendance', to: '/attendance' },
        { es: 'Configuración', en: 'Settings', to: '/settings' },
      ],
    },
  ];
}

const receptionSteps: OnboardingStep[] = [
  {
    route: '/dashboard',
    highlight: '.sh-bar .sh-branch, .sh-top-branch',
    icon: 'wave',
    titleEs: 'Bienvenido a recepción',
    titleEn: 'Welcome to reception',
    bodyEs: 'Este recorrido te enseña lo esencial del día a día. Tu sede asignada aparece siempre en el encabezado y todo lo que registres se guarda en ella.',
    bodyEn: 'This tour covers the day-to-day essentials. Your assigned branch is always shown in the header and everything you record is saved there.',
    tips: [['Si ves otra sede, pide al propietario que revise tu asignación.', 'If you see another branch, ask the owner to check your assignment.']],
    actions: [{ es: 'Ir al inicio', en: 'Go to home', to: '/dashboard' }],
  },
  {
    route: '/view-clients',
    highlight: '.sh-bar .sh-action[aria-label*="QR"], .sh-top-actions .sh-top-btn, .header-section',
    icon: 'qr',
    titleEs: 'Acceso y clientes',
    titleEn: 'Access & clients',
    bodyEs: 'Registra las asistencias escaneando el QR del socio (botón QR del encabezado) y consulta o actualiza los datos de cualquier cliente.',
    bodyEn: 'Record attendance by scanning the member’s QR (QR button in the header) and look up or update any client’s details.',
    tips: [['Busca clientes por nombre, correo o celular.', 'Search clients by name, email or phone.']],
    actions: [{ es: 'Ver clientes', en: 'View clients', to: '/view-clients' }, { es: 'Registrar cliente', en: 'Register client', to: '/register-clients' }],
  },
  {
    route: '/payments',
    highlight: '.page-header, .header-section',
    icon: 'card',
    titleEs: 'Pagos y caja',
    titleEn: 'Payments & cash',
    bodyEs: 'Cobra membresías y aplica promociones desde Pagos. El corte de caja y los reportes dependen de los permisos que te asigne el propietario.',
    bodyEn: 'Charge memberships and apply promotions in Payments. Cash close and reports depend on the permissions the owner gives you.',
    tips: [['Cada cobro genera un recibo que puedes descargar.', 'Each charge creates a receipt you can download.']],
    actions: [{ es: 'Ir a pagos', en: 'Go to payments', to: '/payments' }],
  },
  {
    route: '/weekly-classes',
    highlight: '.help-fab .btn-help',
    icon: 'calendar',
    titleEs: 'Agenda, ayuda y personalización',
    titleEn: 'Schedule, help & personalization',
    bodyEs: 'Consulta clases y reservas de la semana. Usa el botón «?» cuando tengas dudas y ajusta el panel en Configuración.',
    bodyEn: 'Check the week’s classes and bookings. Use the “?” button whenever you have questions and adjust the panel in Settings.',
    tips: personalizeTips,
    actions: [{ es: 'Clases y reservas', en: 'Classes & bookings', to: '/weekly-classes' }, { es: 'Configuración', en: 'Settings', to: '/settings' }],
  },
];

const memberSteps: OnboardingStep[] = [
  {
    route: '/dashboard',
    highlight: '.sh-bar .sh-branch, .sh-top-branch',
    icon: 'wave',
    titleEs: 'Bienvenido a SAHWA',
    titleEn: 'Welcome to SAHWA',
    bodyEs: 'Desde aquí manejas tu entrenamiento: tu acceso, tus pagos, tus clases y tus rutinas. Usa el menú principal (barra superior en escritorio; barra inferior o menú lateral en el celular).',
    bodyEn: 'This is where you manage your training: access, payments, classes and routines. Use the main menu (top bar on desktop; bottom bar or side menu on mobile).',
    tips: [['Si entrenas en varios gimnasios, cambia de sede desde el encabezado.', 'If you train at several gyms, switch locations from the header.']],
    actions: [{ es: 'Ir al inicio', en: 'Go to home', to: '/dashboard' }],
  },
  {
    route: '/membership',
    icon: 'qr',
    titleEs: 'Tu QR y tu membresía',
    titleEn: 'Your QR & membership',
    bodyEs: 'Muestra tu código QR en recepción para registrar tu entrada. Revisa cuándo vence tu membresía y tu historial de pagos.',
    bodyEn: 'Show your QR code at reception to check in. See when your membership expires and your payment history.',
    tips: [['El botón QR también está en el encabezado.', 'The QR button is also in the header.']],
    actions: [
      { es: 'Ver mi QR', en: 'Show my QR', run: 'member-qr' },
      { es: 'Mi membresía', en: 'My membership', to: '/membership' },
      { es: 'Mis pagos', en: 'My payments', to: '/payments-history' },
    ],
  },
  {
    route: '/classes',
    icon: 'dumbbell',
    titleEs: 'Clases, rutinas y nutrición',
    titleEn: 'Classes, routines & nutrition',
    bodyEs: 'Reserva tu lugar en clases y eventos, explora rutinas o arma las tuyas, y consulta tu plan nutricional.',
    bodyEn: 'Book your spot in classes and events, explore routines or build your own, and check your nutrition plan.',
    tips: [['Las rutinas de tu entrenador aparecen en «Rutinas del entrenador».', 'Your trainer’s routines show under “Trainer routines”.']],
    actions: [
      { es: 'Clases', en: 'Classes', to: '/classes' },
      { es: 'Rutinas', en: 'Routines', to: '/routines' },
      { es: 'Plan nutricional', en: 'Nutrition plan', to: '/nutrition-plan' },
    ],
  },
  {
    route: '/settings',
    highlight: '#row-menu-movil',
    icon: 'spark',
    titleEs: 'Hazlo tuyo',
    titleEn: 'Make it yours',
    bodyEs: 'En Configuración eliges tema, idioma y el tipo de menú del celular. El botón «?» te explica cada pantalla.',
    bodyEn: 'In Settings you choose the theme, language and mobile menu style. The “?” button explains each screen.',
    tips: personalizeTips,
    actions: [{ es: 'Configuración', en: 'Settings', to: '/settings' }],
  },
];

export function onboardingStepsFor(role: OnboardingRole): OnboardingStep[] {
  if (role === 'Member') return memberSteps;
  if (role === 'GYM_RECEPCIONIST') return receptionSteps;
  return managementSteps(role);
}
