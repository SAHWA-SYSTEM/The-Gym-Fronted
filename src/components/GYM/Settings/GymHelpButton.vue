<template>
  <div ref="rootRef">
    <div
      v-if="tutorialEnabled && steps.length > 0 && !fab.hidden.value"
      class="help-fab"
      :class="{ 'is-dragging': fab.dragging.value }"
      :style="fab.style.value"
    >
      <button
        type="button"
        class="btn-help"
        :title="currentLang === 'en' ? 'Help (drag to move)' : 'Ayuda (arrastra para mover)'"
        :aria-label="currentLang === 'en' ? 'Help tutorial. Drag or use the arrow keys to move it' : 'Tutorial de ayuda. Arrástralo o usa las flechas para moverlo'"
        @pointerdown="fab.onPointerDown"
        @pointermove="fab.onPointerMove"
        @pointerup="fab.onPointerUp"
        @pointercancel="fab.onPointerUp"
        @keydown="fab.onKey"
        @click="fab.isRealClick() && startTutorial()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.4 8.8a3.7 3.7 0 1 1 5.5 3.2c-1.2.7-1.9 1.4-1.9 2.7" /><path d="M12 18.6v.1" /></svg>
      </button>
      <button
        type="button"
        class="help-fab-close"
        :title="currentLang === 'en' ? 'Hide help button' : 'Ocultar botón de ayuda'"
        :aria-label="currentLang === 'en' ? 'Hide help button' : 'Ocultar botón de ayuda'"
        @click.stop="fab.hide()"
      >×</button>
    </div>

    <div v-if="activeStep !== null" class="tutorial-overlay" @click="closeTutorial">
      <div
        v-if="targetRect"
        class="spotlight-box"
        :style="{
          width: targetRect.width + 'px',
          height: targetRect.height + 'px',
          transform: `translate3d(${targetRect.left}px, ${targetRect.top}px, 0)`
        }"
      ></div>

      <div
        v-if="steps[activeStep] && (!isMobile || textRevealed)"
        ref="sheetRef"
        class="help-popover"
        :class="{ 'mobile-sheet': isMobile }"
        :style="isMobile ? {} : popoverStyle"
        @click.stop
      >
        <div class="popover-header">
          <h3>{{ steps[activeStep].title }}</h3>
          <button class="close-btn" @click="closeTutorial">×</button>
        </div>
        <p>{{ steps[activeStep].description }}</p>
        <button type="button" class="onboarding-link" @click="verRecorridoInicial">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h11l5 7-5 7H4l4-7z" /></svg>
          {{ currentLang === 'en' ? 'View initial tour' : 'Ver recorrido inicial' }}
        </button>
        <div class="modal-footer">
          <span class="step-badge">{{ activeStep + 1 }} {{ t('of') }} {{ steps.length }}</span>
          <div class="buttons-group">
            <button v-if="isMobile && !textRevealed" class="nav-btn secondary" @click="revealTextNow">
              {{ t('showText') }}
            </button>
            <button v-if="activeStep > 0" class="nav-btn secondary" @click="prevStep">{{ t('prev') }}</button>
            <button class="nav-btn primary" @click="nextStep">
              {{ activeStep < steps.length - 1 ? t('next') : t('finish') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { useFloatingHelp } from '@/composables/useFloatingHelp';
import { openOnboarding } from '@/composables/useOnboarding';

const VALID_ROLES = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER', 'GYM_RECEPCIONIST', 'GYM_COACH'];

const route = useRoute();
const fab = useFloatingHelp();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return VALID_ROLES.includes(r) ? r : 'GYM_ACCOUNT';
});

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const leerTutorialRol = () => {
  const key = `${roleKey.value}-tutorialActivo`;
  const val = localStorage.getItem(key);
  if (val !== null) return val === 'true';
  return localStorage.getItem('tutorialActivo') === 'true';
};

const activeStep = ref(null);
const tutorialEnabled = ref(leerTutorialRol());
const targetRect = ref(null);
const windowWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1024);
const currentLang = ref(leerIdiomaRol());
const textRevealed = ref(false);
let revealTimer = null;
let rafId = null;
let lastFrameTime = 0;
let spotlightPageRect = null;
let resizeTimer = null;
let previousBodyOverflow = '';
const rootRef = ref(null);
const sheetRef = ref(null);
let lastSheetHeight = 0;

const SPOTLIGHT_PADDING = 8;
const SCROLL_GAP = 12;
const SPOTLIGHT_SMOOTHING_MS = 70;
const reducedMotionQuery = typeof window !== 'undefined'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

const isMobile = computed(() => windowWidth.value <= 768);

const handleResize = () => {
  windowWidth.value = window.innerWidth;
  if (activeStep.value === null) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(ensureTargetVisible, 200);
};

const tutorialUiTranslations = {
  es: {
    of: 'de',
    showText: 'Mostrar texto',
    prev: 'Anterior',
    next: 'Siguiente →',
    finish: 'Finalizar'
  },
  en: {
    of: 'of',
    showText: 'Show text',
    prev: 'Previous',
    next: 'Next →',
    finish: 'Finish'
  }
};

const t = (key) => {
  const table = tutorialUiTranslations[currentLang.value] || tutorialUiTranslations.es;
  return table[key] || tutorialUiTranslations.es[key] || key;
};

const dashboardSteps = {
  es: [
    { title: "Identidad y sede del gimnasio", description: "Muestra la portada, el logotipo, el nombre, la descripción y la sucursal seleccionada.", selector: "#tutorial-step-0" },
    { title: "Resumen de actividad", description: "Agrupa los indicadores principales para consultar rápidamente cómo va la operación del día.", selector: "#tutorial-step-1" },
    { title: "Entradas de hoy", description: "Indica cuántas asistencias se han registrado durante el día en la sede consultada.", selector: "#tutorial-step-2" },
    { title: "En las instalaciones", description: "Muestra la cantidad de personas que el sistema considera presentes en el gimnasio. Si no hay salidas registradas, el cálculo puede depender de los datos disponibles.", selector: "#tutorial-step-3" },
    { title: "Ingresos de hoy", description: "Presenta el importe de ingresos registrados hoy, de acuerdo con los pagos guardados en el sistema.", selector: "#tutorial-step-4" },
    { title: "Por vencer", description: "Muestra cuántas membresías están próximas a vencer según los parámetros configurados.", selector: "#tutorial-step-5" },
    { title: "Alertas recientes", description: "Consulta avisos importantes de operación, accesos, pagos o eventos que requieren revisión.", selector: "#tutorial-step-6" },
    { title: "Resumen financiero", description: "Muestra información general de ingresos y accesos rápidos a las funciones financieras.", selector: "#tutorial-step-7" },
    { title: "Acciones rápidas", description: "Accede directamente a las operaciones frecuentes, como registrar miembros o gestionar el acceso.", selector: "#tutorial-step-8" },
    { title: "Actividad reciente", description: "Consulta movimientos y registros recientes disponibles en la plataforma.", selector: "#tutorial-step-9" },
    { title: "Gráfica de actividad", description: "Visualiza los datos resumidos del periodo que muestra la gráfica para revisar tendencias.", selector: "#tutorial-step-10" },
    { title: "Herramientas y módulos", description: "Abre las funciones de administración, control de acceso, sedes y otras herramientas disponibles para tu cuenta.", selector: "#tutorial-step-11" },
    { title: "Estado del gimnasio y cuenta", description: "Consulta el estado abierto o cerrado del gimnasio y la situación de su suscripción. El estado operativo puede cambiarse desde el control correspondiente.", selector: "#tutorial-step-12" }
  ],
  en: [
    { title: "Gym identity and branch", description: "Displays the cover, logo, name, description and currently selected branch.", selector: "#tutorial-step-0" },
    { title: "Activity overview", description: "Groups the main indicators so you can quickly review today’s operations.", selector: "#tutorial-step-1" },
    { title: "Today’s entries", description: "Shows how many attendance entries were recorded today for the selected branch.", selector: "#tutorial-step-2" },
    { title: "People on site", description: "Shows the number of people the system currently counts as present. When exit records are unavailable, the count may depend on available data.", selector: "#tutorial-step-3" },
    { title: "Today’s revenue", description: "Shows revenue recorded today based on payments stored in the system.", selector: "#tutorial-step-4" },
    { title: "Expiring soon", description: "Shows the number of memberships approaching expiry based on your configured rules.", selector: "#tutorial-step-5" },
    { title: "Recent alerts", description: "Review important notices about operations, access, payments or events that need attention.", selector: "#tutorial-step-6" },
    { title: "Financial overview", description: "Shows a general income summary and shortcuts to financial functions.", selector: "#tutorial-step-7" },
    { title: "Quick actions", description: "Access frequently used operations, such as registering members or managing access.", selector: "#tutorial-step-8" },
    { title: "Recent activity", description: "Review recent changes and activity records available on the platform.", selector: "#tutorial-step-9" },
    { title: "Activity chart", description: "View summarized period data and trends in the chart.", selector: "#tutorial-step-10" },
    { title: "Tools and modules", description: "Open administration, access control, branches and other tools available to your account.", selector: "#tutorial-step-11" },
    { title: "Gym and account status", description: "Review whether the gym is open or closed and the status of its subscription. You can change the operational state using its corresponding control.", selector: "#tutorial-step-12" }
  ]
};

const registerClientsSteps = {
  es: [
    { title: "Fotografía del Cliente", description: "Sube o captura una fotografía reciente del cliente. Esto es fundamental para identificarlo rápidamente en el sistema al momento de registrar su asistencia.", selector: '#tutorial-step-0' },
    { title: "Datos Personales", description: "Ingresa la información básica de identificación del nuevo miembro, incluyendo su nombre completo, fecha de nacimiento, número celular y correo electrónico.", selector: '#tutorial-step-1' },
    { title: "Registro Físico", description: "Captura las medidas corporales iniciales del cliente como su peso en kilogramos y su altura para llevar un seguimiento de su progreso.", selector: '#tutorial-step-2' },
    { title: "Datos de Membresía y Vigencia", description: "Selecciona el esquema de cobro (por mes o semana), define las fechas de inscripción y el día de corte correspondiente para mantener sus accesos activos.", selector: '#tutorial-step-3' }
  ],
  en: [
    { title: "Client Photo", description: "Upload or capture a recent photo of the client. This is essential to quickly identify them in the system when registering attendance.", selector: '#tutorial-step-0' },
    { title: "Personal Data", description: "Enter the new member's basic identification information, including full name, date of birth, mobile number, and email address.", selector: '#tutorial-step-1' },
    { title: "Physical Record", description: "Record the client's initial body measurements, such as weight in kilograms and height, to track their progress.", selector: '#tutorial-step-2' },
    { title: "Membership and Validity Data", description: "Select the billing scheme (monthly or weekly), and set the enrollment dates and the corresponding cutoff day to keep their access active.", selector: '#tutorial-step-3' }
  ]
};

const registerStaffSteps = {
  es: [
    { title: "Fotografía del Empleado", description: "Sube una fotografía oficial o reciente para integrarla al expediente del colaborador dentro de la plataforma.", selector: '#tutorial-step-0' },
    { title: "Credenciales y Rol", description: "Define el rol que desempeñará en el sistema (permisos de acceso), asigna el correo electrónico, establece su contraseña y selecciona las sedes o ubicaciones autorizadas.", selector: '#tutorial-step-1' },
    { title: "Datos del Empleado", description: "Captura la información oficial y de contacto del colaborador, incluyendo su CURP, nombre completo, fecha de nacimiento, teléfono y perfiles de redes sociales.", selector: '#tutorial-step-2' },
    { title: "Horario de Trabajo", description: "Establece las horas de entrada y salida correspondientes para llevar el control de asistencia y turnos del personal.", selector: '#tutorial-step-3' }
  ],
  en: [
    { title: "Employee Photo", description: "Upload an official or recent photo to add to the staff member's file within the platform.", selector: '#tutorial-step-0' },
    { title: "Credentials and Role", description: "Define the role they will have in the system (access permissions), assign their email address, set their password, and select the authorized branches or locations.", selector: '#tutorial-step-1' },
    { title: "Employee Data", description: "Record the staff member's official and contact information, including their CURP (ID number), full name, date of birth, phone, and social media profiles.", selector: '#tutorial-step-2' },
    { title: "Work Schedule", description: "Set the corresponding clock-in and clock-out times to track staff attendance and shifts.", selector: '#tutorial-step-3' }
  ]
};

const viewClientsSteps = {
  es: [
    { title: "Filtros y Búsqueda General", description: "Filtra la lista de usuarios por tipo de membresía, su estatus actual (Activo/Inactivo), envía notificaciones masivas o busca a un cliente por su nombre de forma rápida.", selector: '#tutorial-step-0' },
    { title: "Listado de Clientes", description: "Visualiza la información resumida de cada usuario: foto de perfil, nombre completo, correo electrónico, número de celular y su estatus vigente.", selector: '#tutorial-step-1' },
    { title: "Acciones por Usuario", description: "Realiza acciones específicas para cada cliente: enviar correos individuales, cambiar estatus, ver su código QR de acceso, editar sus datos o eliminar el registro.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Filters and General Search", description: "Filter the user list by membership type or current status (Active/Inactive), send bulk notifications, or quickly search for a client by name.", selector: '#tutorial-step-0' },
    { title: "Client List", description: "View a summary of each user's information: profile photo, full name, email address, mobile number, and current status.", selector: '#tutorial-step-1' },
    { title: "Actions per User", description: "Perform specific actions for each client: send individual emails, change status, view their access QR code, edit their data, or delete the record.", selector: '#tutorial-step-2' }
  ]
};

const viewStaffSteps = {
  es: [
    { title: "Filtros y Búsqueda de Personal", description: "Filtra al personal por su rol en el sistema (Recepcionista, Entrenador), envía correos masivos o busca rápidamente a un empleado por su nombre.", selector: '#tutorial-step-0' },
    { title: "Listado de Personal", description: "Visualiza la información clave de cada empleado: foto de perfil, nombre completo, correo electrónico, número celular y el rol asignado.", selector: '#tutorial-step-1, #staff-card-0' },
    { title: "Acciones por Empleado", description: "Gestiona las acciones individuales para cada miembro del personal: enviar correo, escribir por WhatsApp, editar su información o eliminar el registro.", selector: '#tutorial-step-2, #staff-card-actions-0' }
  ],
  en: [
    { title: "Staff Filters and Search", description: "Filter staff by their role in the system (Receptionist, Trainer), send bulk emails, or quickly search for an employee by name.", selector: '#tutorial-step-0' },
    { title: "Staff List", description: "View key information for each employee: profile photo, full name, email address, mobile number, and assigned role.", selector: '#tutorial-step-1, #staff-card-0' },
    { title: "Actions per Employee", description: "Manage individual actions for each staff member: send an email, message on WhatsApp, edit their information, or delete the record.", selector: '#tutorial-step-2, #staff-card-actions-0' }
  ]
};

const paymentsSteps = {
  es: [
    { title: "Filtros y Búsqueda de Pagos", description: "Filtra el listado por tipo de mensualidad, su estatus actual (Activo, Pendiente, Inactivo), envía correos masivos o busca usuarios por su nombre de forma rápida.", selector: '#tutorial-step-0' },
    { title: "Listado de Pagos", description: "Visualiza la información general de cada registro: foto de perfil, nombre completo, correo electrónico, fecha a vencer y el estatus actual de su pago.", selector: '#tutorial-step-1' },
    { title: "Acciones de Pago", description: "Realiza acciones específicas para cada registro: registrar un pago, editar los datos del usuario o eliminar el registro.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Payment Filters and Search", description: "Filter the list by membership type or current status (Active, Pending, Inactive), send bulk emails, or quickly search for users by name.", selector: '#tutorial-step-0' },
    { title: "Payment List", description: "View general information for each record: profile photo, full name, email address, due date, and current payment status.", selector: '#tutorial-step-1' },
    { title: "Payment Actions", description: "Perform specific actions for each record: register a payment, edit the user's data, or delete the record.", selector: '#tutorial-step-2' }
  ]
};

const pricingManagementSteps = {
  es: [
    { title: "Promociones y tarifas", description: "Administra desde un solo lugar las promociones y los precios principales del gimnasio. En la parte superior puedes consultar rápidamente las promociones activas, la mensualidad, el costo semanal y el promedio de tus promociones.", selector: '#tutorial-step-0' },
    { title: "Gestión de promociones", description: "Consulta las promociones disponibles para tus clientes. Desde esta sección puedes crear nuevas promociones, revisar su duración y precio, además de editar o eliminar las promociones existentes.", selector: '#tutorial-step-1' },
    { title: "Tarifas del sistema", description: "Consulta y modifica los precios base utilizados por el gimnasio, como la mensualidad, el costo semanal y otros servicios configurados. Utiliza el botón de edición para actualizar el importe de cada tarifa.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Promotions and pricing", description: "Manage the gym's promotions and main pricing from one place. At the top, you can quickly review active promotions, the monthly fee, weekly cost, and the average value of your promotions.", selector: '#tutorial-step-0' },
    { title: "Promotion management", description: "Review the promotions available to your customers. From this section, you can create new promotions, check their duration and price, and edit or delete existing promotions.", selector: '#tutorial-step-1' },
    { title: "System pricing", description: "Review and update the gym's base prices, such as the monthly fee, weekly cost, and other configured services. Use the edit button to update the amount of each rate.", selector: '#tutorial-step-2' }
  ]
};

const feesManagementSteps = {
  es: [
    { title: "Reglas de morosidad", description: "Configura cómo debe actuar el sistema cuando un socio tiene un pago vencido. Aquí puedes definir el período de gracia, los estados afectados, el bloqueo de acceso y los servicios a los que se aplicarán estas reglas.", selector: '#tutorial-step-0' },
    { title: "Costo y frecuencia del recargo", description: "Define el monto que se cobrará por atraso, la frecuencia con la que se aplicará el recargo y el límite máximo que podrá acumularse en la cuenta del socio.", selector: '#tutorial-step-1' },
    { title: "Avisos de vencimiento y recargos", description: "Configura recordatorios previos al vencimiento y avisos sobre los recargos, de acuerdo con las opciones disponibles en el gimnasio.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Late-payment rules", description: "Configure how the system should respond when a member has an overdue payment. Here you can define the grace period, affected statuses, access restrictions, and the services to which these rules apply.", selector: '#tutorial-step-0' },
    { title: "Late fee amount and frequency", description: "Set the amount charged for late payment, how often the fee will be applied, and the maximum amount that may accumulate on the member's account.", selector: '#tutorial-step-1' },
    { title: "Expiry and late-fee notices", description: "Configure reminders before membership expiry and notices about late fees, based on the gym settings.", selector: '#tutorial-step-2' }
  ]
};

const revenueLogSteps = {
  es: [
    { title: "Filtros y Resumen de Ingresos", description: "Filtra los pagos por tipo de membresía, consulta el total recaudado en tiempo real o busca a un usuario específico mediante la barra de búsqueda.", selector: '#tutorial-step-0' },
    { title: "Corte de caja", description: "Registra el cierre del turno: revisa los cobros por método de pago, captura el fondo inicial y el efectivo contado, y el sistema calcula la diferencia contra el efectivo esperado.", selector: '#revenue-cash-close' },
    { title: "Tabla de Ingresos", description: "Visualiza el detalle completo de cada transacción: foto del usuario, nombre completo, correo electrónico, fecha de vencimiento, tipo de membresía adquirida y el monto pagado.", selector: '#tutorial-step-1' }
  ],
  en: [
    { title: "Filters and Revenue Summary", description: "Filter payments by membership type, check the real-time total collected, or search for a specific user using the search bar.", selector: '#tutorial-step-0' },
    { title: "Cash close", description: "Record the shift close: review payments by method, enter the opening float and counted cash, and the system calculates the difference against expected cash.", selector: '#revenue-cash-close' },
    { title: "Revenue Table", description: "View the full detail of each transaction: user photo, full name, email address, due date, membership type purchased, and amount paid.", selector: '#tutorial-step-1' }
  ]
};

const debtorsListSteps = {
  es: [
    { title: "Filtros y Búsqueda", description: "Filtra los deudores por tipo de membresía o estatus, realiza búsquedas específicas y envía correos masivos de cobranza.", selector: '#tutorial-step-0' },
    { title: "Listado de Deudores", description: "Visualiza la información clave de cada usuario con adeudo: nombre, correo, fecha de vencimiento y el monto pendiente.", selector: '#tutorial-step-1' },
    { title: "Acciones Rápidas", description: "Comunícate de inmediato con el deudor enviándole un correo electrónico o un mensaje directo por WhatsApp.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Filters and Search", description: "Filter debtors by membership type or status, run specific searches, and send bulk collection emails.", selector: '#tutorial-step-0' },
    { title: "Debtors List", description: "View key information for each user with an outstanding balance: name, email, due date, and amount owed.", selector: '#tutorial-step-1' },
    { title: "Quick Actions", description: "Instantly reach out to the debtor by sending them an email or a direct WhatsApp message.", selector: '#tutorial-step-2' }
  ]
};

const attendanceLogSteps = {
  es: [
    { title: "Filtros y Reportes de Asistencia", description: "Filtra la asistencia por día de la semana, consulta la gráfica de reportes o busca a un usuario específico mediante la barra de búsqueda.", selector: '#tutorial-step-0' },
    { title: "Listado de Asistencia", description: "Visualiza la información clave de cada usuario: foto, nombre completo, correo electrónico, tipo de membresía, fecha a vencer y su estatus actual.", selector: '#tutorial-step-1' }
  ],
  en: [
    { title: "Attendance Filters and Reports", description: "Filter attendance by day of the week, view the report chart, or search for a specific user using the search bar.", selector: '#tutorial-step-0' },
    { title: "Attendance List", description: "View key information for each user: photo, full name, email address, membership type, due date, and current status.", selector: '#tutorial-step-1' }
  ]
};

const renewalsSteps = {
  es: [
    { title: "Búsqueda de Usuarios", description: "Busca de forma específica a los usuarios que necesitan renovación mediante la barra de búsqueda.", selector: '#tutorial-step-0' },
    { title: "Listado de Renovaciones", description: "Visualiza la información clave de cada usuario con membresía vencida o próxima a vencer: foto, nombre completo, correo, fecha de vencimiento y su adeudo.", selector: '#tutorial-step-1' },
    { title: "Acciones Rápidas", description: "Gestiona las cuentas realizando la renovación inmediata de la membresía o eliminando el registro del usuario según sea necesario.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "User Search", description: "Specifically search for users who need to renew using the search bar.", selector: '#tutorial-step-0' },
    { title: "Renewals List", description: "View key information for each user with an expired or soon-to-expire membership: photo, full name, email, due date, and balance owed.", selector: '#tutorial-step-1' },
    { title: "Quick Actions", description: "Manage accounts by immediately renewing the membership or deleting the user's record as needed.", selector: '#tutorial-step-2' }
  ]
};

const auditLogSteps = {
  es: [
    { title: "Filtros y Búsqueda", description: "Filtra la bitácora por sucursal, tipo de acción o fecha, y busca por empleado o módulo. Usa el botón «Limpiar» para quitar todos los filtros de una vez.", selector: '#tutorial-step-0' },
    { title: "Registro de Actividad", description: "Consulta quién realizó cada acción, en qué sucursal y módulo, y la descripción del cambio. Los cuadros superiores resumen los eventos, modificaciones, eliminaciones y usuarios involucrados.", selector: '#tutorial-step-1' },
    { title: "Detalle de la Acción", description: "Abre el detalle completo del evento, incluyendo el valor anterior y el valor nuevo del cambio realizado.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Filters and Search", description: "Filter the log by branch, action type or date, and search by employee or module. Use the “Clear” button to remove all filters at once.", selector: '#tutorial-step-0' },
    { title: "Activity Log", description: "See who performed each action, in which branch and module, and a description of the change. The cards above summarize events, modifications, deletions and users involved.", selector: '#tutorial-step-1' },
    { title: "Action Details", description: "Open the full detail of the event, including the previous value and the new value of the change.", selector: '#tutorial-step-2' }
  ]
};

const cashHistorySteps = {
  es: [
    { title: "Filtros y Búsqueda de Cortes", description: "Filtra los cortes de caja por sucursal, estado (abierto o cerrado) o fecha, y busca por responsable o folio. Usa «Limpiar» para quitar los filtros.", selector: '#tutorial-step-0' },
    { title: "Historial de Cortes", description: "Visualiza el folio, la fecha, la sucursal, el responsable, el estado, la diferencia y el total recaudado de cada corte. Los cuadros superiores muestran el total recaudado, el efectivo recibido y la diferencia neta.", selector: '#tutorial-step-1' },
    { title: "Ver Corte", description: "Consulta el detalle del corte: apertura y cierre, fondo inicial, efectivo, tarjeta, transferencia, efectivo esperado y contado, y la diferencia.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Cash Session Filters and Search", description: "Filter cash sessions by branch, status (open or closed) or date, and search by employee or reference. Use “Clear” to remove the filters.", selector: '#tutorial-step-0' },
    { title: "Cash Session History", description: "View the reference, date, branch, employee, status, difference and total collected for each session. The cards above show the total collected, cash received and net difference.", selector: '#tutorial-step-1' },
    { title: "View Session", description: "Check the session details: opening and closing, opening float, cash, card, transfer, expected and counted cash, and the difference.", selector: '#tutorial-step-2' }
  ]
};

const membershipHistorySteps = {
  es: [
    { title: "Filtros y Búsqueda", description: "Filtra los movimientos por sucursal, tipo (inscripción, renovación, cambio o cancelación) o fecha, y busca por cliente o paquete. Usa «Limpiar» para quitar los filtros.", selector: '#tutorial-step-0' },
    { title: "Historial de Membresías", description: "Visualiza la fecha, el cliente, la sucursal, el tipo de movimiento, el paquete, la vigencia y el importe de cada registro. Los cuadros superiores resumen movimientos, renovaciones, cambios de paquete y cancelaciones.", selector: '#tutorial-step-1' },
    { title: "Detalle del Movimiento", description: "Abre el detalle completo: paquete anterior y contratado, fechas de inicio y vencimiento, precio aplicado, responsable y observaciones.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Filters and Search", description: "Filter movements by branch, type (registration, renewal, plan change or cancellation) or date, and search by client or plan. Use “Clear” to remove the filters.", selector: '#tutorial-step-0' },
    { title: "Membership History", description: "View the date, client, branch, movement type, plan, validity and amount of each record. The cards above summarize transactions, renewals, plan changes and cancellations.", selector: '#tutorial-step-1' },
    { title: "Movement Details", description: "Open the full detail: previous and new plan, start and expiration dates, applied price, employee and notes.", selector: '#tutorial-step-2' }
  ]
};

const settingsSteps = {
  es: [
    { title: "Guardar Cambios", description: "Guarda la apariencia en PostgreSQL para el gimnasio y sucursal, y mantiene idioma y tutorial como preferencias del usuario.", selector: '#btn-guardar-cambios' },
    { title: "Temas y Combinaciones", description: "Selecciona entre 36 estilos curados (deportivos, lujo, cálidos, neón, naturales y nocturnos), con buscador y filtros por categoría, para cambiar la apariencia visual de todo el sistema.", selector: '#panel-temas' },
    { title: "Notificaciones", description: "Activa las notificaciones push del dispositivo o desactiva su suscripción. El navegador puede solicitar permiso.", selector: '#row-notificaciones' },
    { title: "Tutorial", description: "Habilita o deshabilita la guía interactiva para aprender a utilizar todas las funcionalidades de la plataforma.", selector: '#row-tutorial' },
    { title: "Idioma de la Interfaz", description: "Selecciona el idioma principal en el que se mostrarán los textos y menús del sistema.", selector: '#row-idioma' },
    { title: "Paleta de Colores Detallada", description: "Personaliza de forma independiente el color de cada componente de la interfaz, tablas, botones y encabezados.", selector: '#row-paleta-colores' },
    { title: "Tamaño de texto", description: "Agranda o reduce las letras de todas las pantallas (pequeño, normal, grande o muy grande).", selector: '#row-escala' },
{ title: "Densidad de la Interfaz", description: "Compacto muestra más datos por pantalla; Cómodo/Grande da más espacio y botones más amplios.", selector: '#row-densidad' },
    { title: "Estilo de Bordes", description: "Define el nivel de curvatura y redondeo visual para los paneles, botones y contenedores de la aplicación.", selector: '#row-border-radius' },
    { title: "Exportación de Datos", description: "Descarga las bitácoras de la sucursal seleccionada en un archivo Excel organizado en hojas, columnas y filtros.", selector: '#panel-exportacion' }
  ],
  en: [
    { title: "Save Changes", description: "Save the gym and branch appearance to PostgreSQL while keeping language and tutorial as user preferences.", selector: '#btn-guardar-cambios' },
    { title: "Themes and Combinations", description: "Choose from 36 curated styles (sport, luxury, warm, neon, nature and night), with search and category filters, to change the visual appearance of the entire system.", selector: '#panel-temas' },
    { title: "Notifications", description: "Enable push notifications on this device or unsubscribe it. Your browser may ask for permission.", selector: '#row-notificaciones' },
    { title: "Tutorial", description: "Enable or disable the interactive guide to learn how to use all the platform's features.", selector: '#row-tutorial' },
    { title: "Interface Language", description: "Select the main language in which system texts and menus will be displayed.", selector: '#row-idioma' },
    { title: "Detailed Color Palette", description: "Independently customize the color of each interface component, tables, buttons, and headers.", selector: '#row-paleta-colores' },
    { title: "Text size", description: "Make the text on every screen smaller or larger (small, normal, large or extra large).", selector: '#row-escala' },
{ title: "Interface Density", description: "Choose the general spacing between elements for a spacious, normal, or more compact view.", selector: '#row-densidad' },
    { title: "Border Style", description: "Define the level of curvature and visual rounding for application panels, buttons, and containers.", selector: '#row-border-radius' },
    { title: "Data Export", description: "Download the selected branch’s logs as an Excel workbook with organized worksheets, columns and filters.", selector: '#panel-exportacion' }
  ]
};

const profileSteps = {
  es: [
    { title: "Logotipo del Gimnasio", description: "Sube o cambia la imagen del logotipo oficial del establecimiento que se muestra en el perfil y encabezados.", selector: '#tutor-5' },
    { title: "Información del Establecimiento", description: "Modifica el nombre oficial del gimnasio y consulta información de registro intransferible como el CURP.", selector: '#gym-info' },
    { title: "Membresía del Sitio", description: "Consulta y edita la descripción general del gimnasio y sus servicios disponibles.", selector: '#gym-details' },
    { title: "Acciones Pro", description: "Agrega nuevas sedes de operación o interactúa con el asistente de inteligencia artificial exclusivo para cuentas Pro.", selector: '#tutor-23' },
    { title: "Datos del Administrador", description: "Consulta el resumen del perfil, datos de contacto y ubicación del gimnasio.", selector: '#tutor-27' },
    { title: "Ubicación del Gimnasio", description: "Configura la dirección física completa del establecimiento incluyendo entidad, municipio, colonia y código postal.", selector: '#gym-location' },
    { title: "Guardar Cambios", description: "Aplica y almacena de forma definitiva todas las modificaciones realizadas en el perfil del gimnasio y del administrador.", selector: '#tutor-64' }
  ],
  en: [
    { title: "Gym Logo", description: "Upload or change the official logo image for the establishment shown in the profile and headers.", selector: '#tutor-5' },
    { title: "Establishment Information", description: "Modify the gym's official name and view non-transferable registration information such as the CURP.", selector: '#gym-info' },
    { title: "Site Membership", description: "Review and edit the gym description and available amenities.", selector: '#gym-details' },
    { title: "Pro Actions", description: "Add new operating locations or interact with the AI assistant exclusive to Pro accounts.", selector: '#tutor-23' },
    { title: "Administrator Data", description: "Review the gym profile summary, contact details, and location.", selector: '#tutor-27' },
    { title: "Gym Location", description: "Set up the establishment's complete physical address, including state, municipality, neighborhood, and postal code.", selector: '#gym-location' },
    { title: "Save Changes", description: "Permanently apply and store all modifications made to the gym's and administrator's profile.", selector: '#tutor-64' }
  ]
};

const paySteps = {
  es: [
    { title: "Búsqueda de Cliente", description: "Busca rápidamente al cliente por su nombre o ID de usuario para gestionar su estado de cuenta y pagos.", selector: '#tutorial-step-0' },
    { title: "Detalles del Pago y Fechas", description: "Consulta y modifica los cortes de fechas, revisa el estado de cuenta actual, calcula recargos e ingresa los datos del tipo de pago y folio.", selector: '#tutorial-step-1' },
    { title: "Acciones de Confirmación", description: "Confirma el registro del pago una vez completados los datos obligatorios o descarga el recibo correspondiente.", selector: '#tutorial-step-2' }
  ],
  en: [
    { title: "Client Search", description: "Quickly search for a client by name or user ID to manage their account status and payments.", selector: '#tutorial-step-0' },
    { title: "Payment and Date Details", description: "View and modify cutoff dates, check the current account status, calculate surcharges, and enter the payment type and reference number.", selector: '#tutorial-step-1' },
    { title: "Confirmation Actions", description: "Confirm the payment record once the required fields are complete, or download the corresponding receipt.", selector: '#tutorial-step-2' }
  ]
};

const editUserSteps = {
  es: [
    { title: "Buscar cliente", description: "Busca rápidamente a un cliente registrado utilizando su nombre o número de identificación. Al seleccionar un resultado, se cargarán sus datos para consultar o actualizar su información.", selector: '#tutor-0' },
    { title: "Perfil del cliente", description: "Consulta un resumen del cliente seleccionado, incluyendo su fotografía, nombre, identificador, sede asignada y estado actual dentro del gimnasio.", selector: '#tutor-1' },
    { title: "Fotografía del cliente", description: "Aquí se muestra la fotografía registrada del cliente, utilizada para identificarlo visualmente dentro del sistema.", selector: '#tutor-2' },
    { title: "Estadísticas del cliente", description: "Accede al historial y las estadísticas del cliente para consultar información relacionada con su asistencia, progreso y seguimiento dentro del gimnasio.", selector: '#tutor-3' },
    { title: "Actualizar fotografía", description: "Utiliza esta opción para cambiar la fotografía del cliente. Puedes seleccionar una imagen desde la galería o tomar una nueva fotografía con la cámara del dispositivo.", selector: '#tutor-4' },
    { title: "Información del cliente", description: "Consulta la información principal del cliente, como su identificador de registro, sede asignada y estado actual dentro del sistema.", selector: '#tutor-5' },
    { title: "Datos personales", description: "Consulta y actualiza los datos personales y de contacto del cliente, incluyendo nombres, apellidos, fecha de nacimiento, número celular y correo electrónico.", selector: '#tutor-6' },
    { title: "Seguimiento físico", description: "Consulta y actualiza las medidas físicas registradas del cliente, como su peso y altura, utilizadas como referencia para dar seguimiento a su progreso.", selector: '#tutor-7' },
    { title: "Membresía", description: "Consulta y administra la información relacionada con la membresía del cliente, incluyendo la sede asignada y su estado actual.", selector: '#tutor-8' },
    { title: "Guardar cambios", description: "Cuando termines de actualizar la información del cliente, utiliza este botón para guardar definitivamente los cambios realizados en su perfil.", selector: '#tutor-9' }
  ],
  en: [
    { title: "Search client", description: "Quickly search for a registered client using their name or identification number. After selecting a result, their information will be loaded for review or editing.", selector: '#tutor-0' },
    { title: "Client profile", description: "View a summary of the selected client, including their photo, name, identifier, assigned location, and current status within the gym.", selector: '#tutor-1' },
    { title: "Client photo", description: "This section displays the client's registered photo, which is used to visually identify them throughout the system.", selector: '#tutor-2' },
    { title: "Client statistics", description: "Access the client's history and statistics to review information related to attendance, progress, and activity tracking within the gym.", selector: '#tutor-3' },
    { title: "Update photo", description: "Use this option to update the client's photo. You can select an image from the gallery or take a new photo using the device camera.", selector: '#tutor-4' },
    { title: "Client information", description: "View the client's main information, including their registration identifier, assigned location, and current status in the system.", selector: '#tutor-5' },
    { title: "Personal information", description: "Review and update the client's personal and contact information, including first name, last names, date of birth, mobile number, and email address.", selector: '#tutor-6' },
    { title: "Physical tracking", description: "Review and update the client's recorded physical measurements, such as weight and height, which are used as a reference for tracking progress.", selector: '#tutor-7' },
    { title: "Membership", description: "Review and manage the client's membership information, including their assigned location and current membership status.", selector: '#tutor-8' },
    { title: "Save changes", description: "After updating the client's information, use this button to permanently save the changes made to their profile.", selector: '#tutor-9' }
  ]
};

const editStaffSteps = {
  es: [
    { title: "Buscar personal", description: "Desde aquí puedes localizar a cualquier empleado registrado en el sistema utilizando su nombre, correo electrónico o número de identificación. Al seleccionar un empleado, se cargarán automáticamente sus datos para editarlos.", selector: '#tutor-0' },
    { title: "Perfil del empleado", description: "Este panel muestra un resumen del empleado seleccionado, incluyendo su fotografía, nombre, estado actual, identificador, rol asignado, sedes autorizadas y horario de trabajo cuando corresponda.", selector: '#tutor-1' },
    { title: "Fotografía del empleado", description: "Aquí se muestra la fotografía registrada del empleado. Esta imagen permite identificar visualmente al miembro del personal dentro del sistema.", selector: '#tutor-2' },
    { title: "Actualizar fotografía", description: "Utiliza este botón para cambiar la fotografía del empleado. Puedes seleccionar una imagen desde la galería o tomar una nueva fotografía utilizando la cámara del dispositivo.", selector: '#tutor-3' },
    { title: "Identificador del empleado", description: "Este es el identificador único asignado al empleado dentro del sistema. Permite distinguir su registro y localizarlo de forma precisa.", selector: '#tutor-4' },
    { title: "Estado del empleado", description: "Indica el estado actual del empleado dentro del sistema. Un empleado activo puede continuar utilizando las funciones y permisos correspondientes a su rol.", selector: '#tutor-5' },
    { title: "Datos personales", description: "En esta sección se encuentran los datos personales del empleado registrado en el sistema. Puedes consultar y actualizar su CURP, nombres, apellidos, fecha de nacimiento y número de celular.", selector: '#tutor-6' },
    { title: "Redes sociales y contacto profesional", description: "Esta sección aparece para los entrenadores y permite registrar o actualizar sus perfiles profesionales, como Facebook, Instagram, TikTok, LinkedIn, sitio web u otras redes.", selector: '#tutor-7' },
    { title: "Credenciales, rol y permisos", description: "Aquí se administran las credenciales y permisos del empleado. Puedes consultar su rol, modificar su correo electrónico, actualizar su contraseña cuando corresponda y definir las sedes a las que tiene acceso.", selector: '#tutor-8' },
    { title: "Horario de trabajo", description: "En esta sección se administra la jornada laboral del empleado. Puedes establecer su hora de entrada y salida. Para recepción el horario es obligatorio y para entrenadores puede configurarse de manera opcional.", selector: '#tutor-9' },
    { title: "Guardar cambios", description: "Cuando termines de editar la información del empleado, utiliza este botón para guardar definitivamente los cambios realizados en su perfil.", selector: '#tutor-10' }
  ],
  en: [
    { title: "Search staff", description: "Use this section to locate any employee registered in the system by name, email address, or identification number. Selecting an employee automatically loads their information for editing.", selector: '#tutor-0' },
    { title: "Employee profile", description: "This panel provides a summary of the selected employee, including their photo, name, current status, identifier, assigned role, authorized locations, and work schedule when applicable.", selector: '#tutor-1' },
    { title: "Employee photo", description: "This is the employee's registered profile photo. It helps visually identify the staff member throughout the system.", selector: '#tutor-2' },
    { title: "Update photo", description: "Use this button to update the employee's profile photo. You can choose an image from the gallery or take a new photo using the device camera.", selector: '#tutor-3' },
    { title: "Employee identifier", description: "This is the unique identifier assigned to the employee in the system. It allows the employee record to be accurately identified and located.", selector: '#tutor-4' },
    { title: "Employee status", description: "Shows the employee's current status in the system. An active employee can continue using the features and permissions assigned to their role.", selector: '#tutor-5' },
    { title: "Personal information", description: "This section contains the personal information of the employee registered in the system. You can review and update their ID information, first and last names, date of birth, and phone number.", selector: '#tutor-6' },
    { title: "Social media and professional contact", description: "This section is available for trainers and allows you to register or update professional profiles such as Facebook, Instagram, TikTok, LinkedIn, websites, or other social networks.", selector: '#tutor-7' },
    { title: "Credentials, role and permissions", description: "Manage the employee's credentials and permissions here. You can review their role, update their email address and password when applicable, and define which locations they are authorized to access.", selector: '#tutor-8' },
    { title: "Work schedule", description: "This section manages the employee's workday. You can set their check-in and check-out times. A schedule is required for reception staff and optional for trainers.", selector: '#tutor-9' },
    { title: "Save changes", description: "After editing the employee information, use this button to permanently save all changes made to their profile.", selector: '#tutor-10' }
  ]
};

const statisticsSteps = {
  es: [
    { title: "Búsqueda de Usuario", description: "Localiza rápidamente a cualquier usuario registrado mediante su nombre o número de identificación.", selector: '#tutor-0' },
    { title: "Perfil del Usuario", description: "Visualiza la tarjeta general de información, estado y métricas principales del usuario.", selector: '#tutor-1' },
    { title: "Avatar del Usuario", description: "Muestra el identificador visual o icono del usuario en el sistema.", selector: '#tutor-2' },
    { title: "Porcentaje de Asistencia", description: "Indica el nivel general de asistencia acumulada del usuario.", selector: '#tutor-3' },
    { title: "Nombre del Usuario", description: "Muestra el nombre completo registrado del usuario.", selector: '#tutor-4' },
    { title: "Identificador Único", description: "Muestra el código de registro del usuario en el sistema.", selector: '#tutor-5' },
    { title: "Composición Corporal Principal", description: "Contiene las métricas clave como peso inicial, actual, estatura, porcentaje de grasa, masa muscular y calorías.", selector: '#tutor-6' },
    { title: "Peso Inicial", description: "Muestra el peso registrado al inicio del seguimiento.", selector: '#tutor-7' },
    { title: "Peso Actual", description: "Muestra el peso más reciente del usuario.", selector: '#tutor-8' },
    { title: "Estatura", description: "Indica la altura registrada del usuario.", selector: '#tutor-9' },
    { title: "Porcentaje de Grasa", description: "Muestra el nivel de grasa corporal estimado.", selector: '#tutor-10' },
    { title: "Masa Muscular", description: "Muestra el valor de la masa muscular en kilogramos.", selector: '#tutor-11' },
    { title: "Calorías Promedio", description: "Muestra el estimado de calorías quemadas o consumidas por día.", selector: '#tutor-12' },
    { title: "Indicadores Avanzados", description: "Muestra métricas detalladas de agua corporal, índice IMC y aumento de fuerza.", selector: '#tutor-13' },
    { title: "Agua Corporal", description: "Indica el porcentaje de agua corporal del usuario.", selector: '#tutor-14' },
    { title: "Índice IMC", description: "Muestra el Índice de Masa Corporal calculado.", selector: '#tutor-15' },
    { title: "Aumento de Fuerza", description: "Muestra el progreso en la ganancia de fuerza.", selector: '#tutor-16' },
    { title: "Eficiencia de Ganancia Muscular", description: "Gráfica y barra de progreso que detalla el rendimiento mensual.", selector: '#tutor-17' },
    { title: "Información de Contacto e Inscripción", description: "Muestra los detalles de fecha de alta, celular y correo electrónico.", selector: '#tutor-18' },
    { title: "Próximo Corte", description: "Muestra la fecha límite del siguiente pago o renovación.", selector: '#tutor-19' },
    { title: "Saldo a Pagar", description: "Indica la cantidad monetaria pendiente del usuario.", selector: '#tutor-20' },
    { title: "Calendario de Asistencia", description: "Vista detallada de los días del mes con los estados de asistencia (asistió, faltó, hoy).", selector: '#tutor-21' },
    { title: "Mascota y Racha", description: "Muestra la evolución de la mascota virtual y los días seguidos de racha del usuario.", selector: '#tutor-22' }
  ],
  en: [
    { title: "User Search", description: "Quickly locate any registered user by their name or ID number.", selector: '#tutor-0' },
    { title: "User Profile", description: "View the general card with the user's information, status, and main metrics.", selector: '#tutor-1' },
    { title: "User Avatar", description: "Shows the user's visual identifier or icon in the system.", selector: '#tutor-2' },
    { title: "Attendance Percentage", description: "Indicates the user's overall accumulated attendance level.", selector: '#tutor-3' },
    { title: "User Name", description: "Shows the user's registered full name.", selector: '#tutor-4' },
    { title: "Unique Identifier", description: "Shows the user's registration code in the system.", selector: '#tutor-5' },
    { title: "Main Body Composition", description: "Contains key metrics such as initial and current weight, height, body fat percentage, muscle mass, and calories.", selector: '#tutor-6' },
    { title: "Initial Weight", description: "Shows the weight recorded at the start of tracking.", selector: '#tutor-7' },
    { title: "Current Weight", description: "Shows the user's most recent weight.", selector: '#tutor-8' },
    { title: "Height", description: "Indicates the user's recorded height.", selector: '#tutor-9' },
    { title: "Body Fat Percentage", description: "Shows the estimated body fat level.", selector: '#tutor-10' },
    { title: "Muscle Mass", description: "Shows the muscle mass value in kilograms.", selector: '#tutor-11' },
    { title: "Average Calories", description: "Shows the estimated calories burned or consumed per day.", selector: '#tutor-12' },
    { title: "Advanced Indicators", description: "Shows detailed metrics for body water, BMI, and strength gains.", selector: '#tutor-13' },
    { title: "Body Water", description: "Indicates the user's body water percentage.", selector: '#tutor-14' },
    { title: "BMI Index", description: "Shows the calculated Body Mass Index.", selector: '#tutor-15' },
    { title: "Strength Gains", description: "Shows progress in strength gains.", selector: '#tutor-16' },
    { title: "Muscle Gain Efficiency", description: "Chart and progress bar detailing monthly performance.", selector: '#tutor-17' },
    { title: "Contact and Enrollment Information", description: "Shows the sign-up date, mobile number, and email address details.", selector: '#tutor-18' },
    { title: "Next Cutoff", description: "Shows the deadline for the next payment or renewal.", selector: '#tutor-19' },
    { title: "Balance Due", description: "Indicates the user's outstanding amount owed.", selector: '#tutor-20' },
    { title: "Attendance Calendar", description: "Detailed view of the days of the month with attendance status (attended, missed, today).", selector: '#tutor-21' },
    { title: "Pet and Streak", description: "Shows the virtual pet's progress and the user's consecutive-day streak.", selector: '#tutor-22' }
  ]
};

const managerDashboardSteps = {
  es: [
    { title: "Sucursal y estado", description: "Muestra la identidad del gimnasio, tu sucursal asignada y si está abierto o cerrado (solo consulta).", selector: "#mgr-step-hero" },
    { title: "Indicadores del día", description: "Entradas de hoy, personas en las instalaciones, clientes con adeudo y membresías por vencer de tu sucursal.", selector: "#mgr-step-kpis" },
    { title: "Alertas importantes", description: "Avisos que requieren atención. Al tocar una alerta te lleva a la sección correspondiente (deudores, renovaciones, etc.).", selector: "#mgr-step-alerts" },
    { title: "Ocupación de la sucursal", description: "Porcentaje de ocupación actual y datos de afluencia de la sucursal.", selector: "#mgr-step-occupancy" },
    { title: "Acciones rápidas", description: "Atajos a las tareas frecuentes del Gerente, como registrar clientes, cobrar o consultar las fechas de corte.", selector: "#mgr-step-quick" },
    { title: "Actividad reciente", description: "Últimos movimientos registrados en tu sucursal.", selector: "#mgr-step-activity" },
    { title: "Rendimiento semanal", description: "Gráfica de los últimos 7 días para revisar la tendencia de asistencias e ingresos.", selector: "#mgr-step-week" },
    { title: "Herramientas", description: "Control de acceso con escáner QR y administración de turnos del personal.", selector: "#mgr-step-tools" }
  ],
  en: [
    { title: "Branch and status", description: "Shows the gym identity, your assigned branch and whether it is open or closed (read only).", selector: "#mgr-step-hero" },
    { title: "Today's indicators", description: "Today's entries, people on site, clients with debt and memberships about to expire for your branch.", selector: "#mgr-step-kpis" },
    { title: "Important alerts", description: "Notices that need attention. Tapping an alert takes you to the related section (debtors, renewals, etc.).", selector: "#mgr-step-alerts" },
    { title: "Branch occupancy", description: "Current occupancy percentage and attendance data for the branch.", selector: "#mgr-step-occupancy" },
    { title: "Quick actions", description: "Shortcuts to the manager's frequent tasks, such as registering clients, charging or checking cutoff dates.", selector: "#mgr-step-quick" },
    { title: "Recent activity", description: "Latest activity recorded in your branch.", selector: "#mgr-step-activity" },
    { title: "Weekly performance", description: "Chart of the last 7 days to review attendance and revenue trends.", selector: "#mgr-step-week" },
    { title: "Tools", description: "Access control with the QR scanner and staff shift management.", selector: "#mgr-step-tools" }
  ]
};

const recepDashboardSteps = {
  es: [
    { title: "Sucursal y estado", description: "Muestra la identidad del gimnasio, tu sucursal y si está abierto o cerrado (solo consulta).", selector: "#tutorial-step-0" },
    { title: "Indicadores del día", description: "Entradas de hoy, personas en las instalaciones y membresías por vencer.", selector: "#tutorial-step-1" },
    { title: "Control de acceso", description: "Abre el escáner QR para validar el pase de los clientes y registrar su asistencia.", selector: "#tutorial-step-2" },
    { title: "Acciones rápidas", description: "Atajos para registrar clientes, cobrar y otras tareas frecuentes de recepción.", selector: "#rec-step-quick" },
    { title: "Accesos recientes", description: "Últimos clientes que ingresaron a la sucursal esta semana.", selector: "#rec-step-access" },
    { title: "Membresías por vencer", description: "Clientes cuya membresía está por vencer. Usa «Cobrar» para registrar su pago.", selector: "#rec-step-expiring" },
    { title: "Turnos", description: "Añade o consulta los horarios de turno del personal.", selector: "#tutorial-step-3" }
  ],
  en: [
    { title: "Branch and status", description: "Shows the gym identity, your branch and whether it is open or closed (read only).", selector: "#tutorial-step-0" },
    { title: "Today's indicators", description: "Today's entries, people on site and memberships about to expire.", selector: "#tutorial-step-1" },
    { title: "Access control", description: "Open the QR scanner to validate client passes and record attendance.", selector: "#tutorial-step-2" },
    { title: "Quick actions", description: "Shortcuts to register clients, charge and other frequent reception tasks.", selector: "#rec-step-quick" },
    { title: "Recent access", description: "Latest clients who entered the branch this week.", selector: "#rec-step-access" },
    { title: "Expiring memberships", description: "Clients whose membership is about to expire. Use “Charge” to record their payment.", selector: "#rec-step-expiring" },
    { title: "Shifts", description: "Add or review staff shift schedules.", selector: "#tutorial-step-3" }
  ]
};

const staffProfileSteps = {
  es: [
    { title: "Tu perfil", description: "Resumen de tu cuenta: fotografía, nombre, rol y sucursales. Toca la foto para cambiarla.", selector: "#tutor-3" },
    { title: "Información laboral", description: "Datos de tu puesto como Gerente: sucursal asignada y horario.", selector: "#manager-work" },
    { title: "Información personal", description: "Actualiza tus nombres, apellidos y fecha de nacimiento. El CURP solo es de consulta.", selector: "#owner-personal" },
    { title: "Contacto", description: "Tu celular y correo electrónico. Cambiar el correo requiere confirmar tu contraseña.", selector: "#owner-contact" },
    { title: "Seguridad", description: "Cambia tu contraseña de acceso.", selector: "#owner-security" },
    { title: "Guardar cambios", description: "Guarda los cambios de tu perfil.", selector: "#profile-save" }
  ],
  en: [
    { title: "Your profile", description: "Account summary: photo, name, role and branches. Tap the photo to change it.", selector: "#tutor-3" },
    { title: "Work information", description: "Your manager position details: assigned branch and schedule.", selector: "#manager-work" },
    { title: "Personal information", description: "Update your names, last names and date of birth. The CURP is read only.", selector: "#owner-personal" },
    { title: "Contact", description: "Your mobile number and email. Changing the email requires confirming your password.", selector: "#owner-contact" },
    { title: "Security", description: "Change your access password.", selector: "#owner-security" },
    { title: "Save changes", description: "Save your profile changes.", selector: "#profile-save" }
  ]
};

const recepProfileSteps = {
  es: [
    { title: "Tu perfil", description: "Resumen de tu cuenta con tu fotografía. Toca la foto para cambiarla.", selector: "#rec-summary" },
    { title: "Información personal", description: "Tu rol, CURP, nombres, apellidos y fecha de nacimiento.", selector: "#rec-personal" },
    { title: "Contacto", description: "Tu celular y correo electrónico.", selector: "#rec-contact" },
    { title: "Horario", description: "Tu hora de entrada y salida asignadas.", selector: "#rec-schedule" },
    { title: "Sucursal", description: "La sucursal en la que trabajas y su ubicación.", selector: "#rec-location" },
    { title: "Seguridad", description: "Cambia tu contraseña de acceso.", selector: "#rec-security" },
    { title: "Guardar cambios", description: "Guarda los cambios de tu perfil.", selector: "#profile-save" }
  ],
  en: [
    { title: "Your profile", description: "Account summary with your photo. Tap the photo to change it.", selector: "#rec-summary" },
    { title: "Personal information", description: "Your role, CURP, names, last names and date of birth.", selector: "#rec-personal" },
    { title: "Contact", description: "Your mobile number and email.", selector: "#rec-contact" },
    { title: "Schedule", description: "Your assigned clock-in and clock-out times.", selector: "#rec-schedule" },
    { title: "Branch", description: "The branch where you work and its location.", selector: "#rec-location" },
    { title: "Security", description: "Change your access password.", selector: "#rec-security" },
    { title: "Save changes", description: "Save your profile changes.", selector: "#profile-save" }
  ]
};

const cutoffDatesSteps = {
  es: [
    { title: "Configurar fecha de corte", description: "Elige el tipo de periodo (mensual o semanal), el día de corte y guarda la configuración para la sucursal.", selector: "#cutoff-config" },
    { title: "Fechas guardadas", description: "Lista de las fechas de corte registradas. Puedes eliminar las que ya no apliquen.", selector: "#cutoff-list" },
    { title: "Calendario", description: "Visualiza en el calendario qué días caen los cortes de cobro.", selector: "#cutoff-calendar" }
  ],
  en: [
    { title: "Set up cutoff date", description: "Choose the period type (monthly or weekly), the cutoff day and save the setting for the branch.", selector: "#cutoff-config" },
    { title: "Saved dates", description: "List of registered cutoff dates. You can delete the ones that no longer apply.", selector: "#cutoff-list" },
    { title: "Calendar", description: "See on the calendar which days the billing cutoffs fall on.", selector: "#cutoff-calendar" }
  ]
};

// ---- Pantallas que no tenían recorrido (todas las vistas muestran el «?») ----
const step = (title, description, selector) => ({ title, description, selector });
const weeklyClassesSteps = {
  es: [
    step('Clases semanales', 'Agenda de clases de la semana de esta sucursal.', '.cs-page .top-title, .cs-page h1'),
    step('Navegar semanas', 'Cambia de semana o vuelve a la actual con estos controles.', '.cs-page .week-nav, .cs-page .top-controls'),
    step('Resumen', 'Indicadores de clases, cupos e inscripciones de la semana.', '.cs-page .kpis'),
    step('Días y clases', 'Toca una clase para ver inscritos, cobrar o editarla.', '.cs-page .days')
  ],
  en: [
    step('Weekly classes', 'This branch\'s class schedule for the week.', '.cs-page .top-title, .cs-page h1'),
    step('Browse weeks', 'Move between weeks or return to the current one.', '.cs-page .week-nav, .cs-page .top-controls'),
    step('Summary', 'Classes, seats and enrollments for the week.', '.cs-page .kpis'),
    step('Days and classes', 'Tap a class to see attendees, take payment or edit it.', '.cs-page .days')
  ]
};
const membershipChangesSteps = {
  es: [
    step('Cambio de membresía', 'Historial de cambios de tarifa (anterior → nueva, fecha, sede y usuario) y sedes pausadas cuando el cambio redujo el alcance. No se eliminan.', '.sh-main h1'),
    step('Filtros', 'Filtra por estado, por todas las sedes o busca por cliente, sede o tarifa.', '#mc-filtros'),
    step('Registros', 'Cada tarjeta muestra la sede pausada y permite recuperarla.', '#mc-lista, .sh-main .message')
  ],
  en: [
    step('Membership changes', 'Branches paused when a client switched to a narrower rate. They are not deleted.', '.sh-main h1'),
    step('Filters', 'Filter by status, across branches, or search by client, branch or rate.', '#mc-filtros'),
    step('Records', 'Each card shows the paused branch and lets you restore it.', '#mc-lista, .sh-main .message')
  ]
};
const mailSteps = {
  es: [
    step('Correo', 'Redacta un correo para un cliente desde aquí.', '.mail-header'),
    step('Editor', 'Escribe el asunto y el mensaje; la vista previa se actualiza al momento.', '.composer-column, .mail-workspace')
  ],
  en: [
    step('Email', 'Write an email to a client from here.', '.mail-header'),
    step('Editor', 'Type the subject and message; the preview updates instantly.', '.composer-column, .mail-workspace')
  ]
};
const bulkEmailSteps = {
  es: [
    step('Correo masivo', 'Envía un mismo correo a varios clientes a la vez.', '.mail-header'),
    step('Destinatarios y mensaje', 'Elige a quién enviarlo, escribe el asunto y el contenido.', '#mc-recipient-input, .composer-column'),
    step('Asunto', 'Un asunto claro mejora la apertura del correo.', '#mc-subject')
  ],
  en: [
    step('Bulk email', 'Send the same email to several clients at once.', '.mail-header'),
    step('Recipients and message', 'Choose who receives it, then write the subject and content.', '#mc-recipient-input, .composer-column'),
    step('Subject', 'A clear subject improves open rates.', '#mc-subject')
  ]
};
const earningsSteps = {
  es: [
    step('Análisis de ingresos', 'Resumen de ingresos de la sucursal.', '#ingresos-analisis-title'),
    step('Vistas', 'Cambia entre ingresos por membresía, método de pago y mes.', '.form-panel .tabs'),
    step('Detalle', 'Barras y montos de cada concepto.', '.form-panel .form-body')
  ],
  en: [
    step('Revenue analysis', 'Revenue summary for the branch.', '#ingresos-analisis-title'),
    step('Views', 'Switch between revenue by membership, payment method and month.', '.form-panel .tabs'),
    step('Detail', 'Bars and amounts for each item.', '.form-panel .form-body')
  ]
};
const promosSteps = {
  es: [
    step('Promociones', 'Promociones vigentes que puedes aplicar a un cobro.', '.form-panel .panel-header'),
    step('Lista', 'Toca una promoción para seleccionarla.', '.oferta-list, .form-panel .empty-state')
  ],
  en: [
    step('Promotions', 'Active promotions you can apply to a payment.', '.form-panel .panel-header'),
    step('List', 'Tap a promotion to select it.', '.oferta-list, .form-panel .empty-state')
  ]
};
const helpPageSteps = {
  es: [step('Ayuda', 'Guías y contacto de soporte de SAHWA.', '.form-panel .panel-header'), step('Temas', 'Abre un tema para ver la explicación.', '.help-card, .form-panel .form-body')],
  en: [step('Help', 'SAHWA guides and support contact.', '.form-panel .panel-header'), step('Topics', 'Open a topic to read the explanation.', '.help-card, .form-panel .form-body')]
};
const recoverySteps = {
  es: [step('Reactivar cuenta', 'Busca al cliente y reactiva su membresía.', '.reactivate-window .react-header, #react-title'), step('Datos', 'Revisa los datos y confirma la reactivación.', '.reactivate-window .react-body')],
  en: [step('Reactivate account', 'Find the client and reactivate their membership.', '.reactivate-window .react-header, #react-title'), step('Details', 'Review the details and confirm the reactivation.', '.reactivate-window .react-body')]
};
const agendaSteps = {
  es: [
    step('Agenda del gimnasio', 'Administra los horarios de apertura y los eventos de la sucursal.', '.agenda-page h1, .agenda-page h2, .agenda-page'),
    step('Agregar o editar', 'Usa los botones de la pantalla para crear, editar o eliminar registros.', '.agenda-page button')
  ],
  en: [
    step('Gym schedule', 'Manage the branch opening hours and events.', '.agenda-page h1, .agenda-page h2, .agenda-page'),
    step('Add or edit', 'Use the on-screen buttons to create, edit or delete entries.', '.agenda-page button')
  ]
};
/** Recorrido de respaldo: cualquier pantalla sin recorrido propio. */
const genericSteps = {
  es: [
    step('Esta pantalla', 'Aquí está el título y la descripción de la sección.', '.sh-main h1, .sh-main h2'),
    step('Navegación', 'Usa el menú para moverte entre módulos y el selector ES/EN para cambiar el idioma.', '.sh-bar .sh-menu, .sh-bottom'),
    step('Tu cuenta', 'Perfil, configuración (tema, tipografía, animaciones e idioma) y cierre de sesión.', '.sh-bar .sh-actions, .sh-top-actions')
  ],
  en: [
    step('This screen', 'Here are the section title and description.', '.sh-main h1, .sh-main h2'),
    step('Navigation', 'Use the menu to move between modules and the ES/EN switch to change language.', '.sh-bar .sh-menu, .sh-bottom'),
    step('Your account', 'Profile, settings (theme, typography, animations and language) and sign out.', '.sh-bar .sh-actions, .sh-top-actions')
  ]
};

const tutoriales = {
  // GYM_ACCOUNT (nombres de ruta sin prefijo)
  'GYM_ACCOUNT-dashboard': dashboardSteps,
  'register-clients': registerClientsSteps,
  'register-staff': registerStaffSteps,
  'view-clients': viewClientsSteps,
  'view-staff': viewStaffSteps,
  'payments': paymentsSteps,
  'pricing-management': pricingManagementSteps,
  'fees-management': feesManagementSteps,
  'revenue-log': revenueLogSteps,
  'debtors-list': debtorsListSteps,
  'attendance-log': attendanceLogSteps,
  'renewals': renewalsSteps,
  'audit-log': auditLogSteps,
  'cash-history': cashHistorySteps,
  'membership-history': membershipHistorySteps,
  'settings': settingsSteps,
  'profile': profileSteps,
  'pay': paySteps,
  'edit-user': editUserSteps,
  'edit-staff': editStaffSteps,
  'statistics': statisticsSteps,
  'GYM_ACCOUNT-cutoff-dates': cutoffDatesSteps,

  // GYM_ADMIN
  'GYM_ADMIN-dashboard': dashboardSteps,
  'GYM_ADMIN-register-clients': registerClientsSteps,
  'GYM_ADMIN-register-staff': registerStaffSteps,
  'GYM_ADMIN-view-clients': viewClientsSteps,
  'GYM_ADMIN-view-staff': viewStaffSteps,
  'GYM_ADMIN-payments': paymentsSteps,
  'GYM_ADMIN-pricing-management': pricingManagementSteps,
  'GYM_ADMIN-fees-management': feesManagementSteps,
  'GYM_ADMIN-revenue-log': revenueLogSteps,
  'GYM_ADMIN-debtors-list': debtorsListSteps,
  'GYM_ADMIN-attendance-log': attendanceLogSteps,
  'GYM_ADMIN-renewals': renewalsSteps,
  'GYM_ADMIN-audit-log': auditLogSteps,
  'GYM_ADMIN-cash-history': cashHistorySteps,
  'GYM_ADMIN-membership-history': membershipHistorySteps,
  'GYM_ADMIN-settings': settingsSteps,
  'GYM_ADMIN-profile': staffProfileSteps,
  'GYM_ADMIN-pay': paySteps,
  'GYM_ADMIN-edit-user': editUserSteps,
  'GYM_ADMIN-edit-staff': editStaffSteps,
  'GYM_ADMIN-statistics': statisticsSteps,
  'GYM_ADMIN-cutoff-dates': cutoffDatesSteps,

  // GYM_MANAGER (sin personal, auditoría ni historiales: no tiene esas rutas)
  'GYM_MANAGER-dashboard': managerDashboardSteps,
  'GYM_MANAGER-register-clients': registerClientsSteps,
  'GYM_MANAGER-view-clients': viewClientsSteps,
  'GYM_MANAGER-payments': paymentsSteps,
  'GYM_MANAGER-pricing-management': pricingManagementSteps,
  'GYM_MANAGER-fees-management': feesManagementSteps,
  'GYM_MANAGER-revenue-log': revenueLogSteps,
  'GYM_MANAGER-debtors-list': debtorsListSteps,
  'GYM_MANAGER-attendance-log': attendanceLogSteps,
  'GYM_MANAGER-renewals': renewalsSteps,
  'GYM_MANAGER-settings': settingsSteps,
  'GYM_MANAGER-profile': staffProfileSteps,
  'GYM_MANAGER-pay': paySteps,
  'GYM_MANAGER-edit-user': editUserSteps,
  'GYM_MANAGER-statistics': statisticsSteps,
  'GYM_MANAGER-cutoff-dates': cutoffDatesSteps,

  // GYM_RECEPCIONIST (solo sus rutas reales)
  'GYM_RECEPCIONIST-dashboard': recepDashboardSteps,
  'GYM_RECEPCIONIST-register-clients': registerClientsSteps,
  'GYM_RECEPCIONIST-view-clients': viewClientsSteps,
  'GYM_RECEPCIONIST-payments': paymentsSteps,
  'GYM_RECEPCIONIST-settings': settingsSteps,
  'GYM_RECEPCIONIST-profile': recepProfileSteps,
  'GYM_RECEPCIONIST-pay': paySteps,
  'GYM_RECEPCIONIST-edit-user': editUserSteps,
  'GYM_RECEPCIONIST-statistics': statisticsSteps,

  // GYM_COACH (se definen más abajo; se asignan tras declararlos)
};

// ---- Entrenador (GYM_COACH): recorridos de sus pantallas ----
const coachDashboardSteps = {
  es: [
    step('Tu día', 'Saludo, tus clases de hoy y la siguiente clase con el botón para pasar lista por rostro o QR.', '.db-hero'),
    step('Indicadores', 'Asistencias de hoy con su tendencia, socios de la sede, accesos activos, planes y quién lleva días sin venir.', '.db-stats, .db-stat'),
    step('Accesos rápidos', 'Crea una rutina, envía un aviso, abre tus socios o el seguimiento de planes.', '.db-acciones'),
    step('Tus pendientes', 'Anota tareas para hoy o mañana y márcalas al terminar. Solo tú las ves.', '.tr'),
    step('Clases y seguimiento', 'Las clases de hoy y los socios que necesitan seguimiento.', '.db-grid'),
  ],
  en: [
    step('Your day', 'Greeting, today\'s classes and your next class with the button to take attendance by face or QR.', '.db-hero'),
    step('Indicators', 'Today\'s check-ins and trend, branch members, active access, plans and who has stopped coming.', '.db-stats, .db-stat'),
    step('Quick actions', 'Create a routine, send an announcement, open your members or plan follow-up.', '.db-acciones'),
    step('Your to-dos', 'Add tasks for today or tomorrow and check them off. Only you can see them.', '.tr'),
    step('Classes and follow-up', 'Today\'s classes and the members who need follow-up.', '.db-grid'),
  ],
};
const coachClientesSteps = {
  es: [
    step('Resumen', 'Cuántos socios tienes, cuántos llevan días sin venir, sin plan o en riesgo.', '.cl-resumen'),
    step('Buscar y filtrar', 'Busca por nombre y filtra por estatus o por socios en riesgo.', '.cl-toolbar'),
    step('Socios', 'Toca un socio para abrir su expediente, progreso, metas, plan y notas.', '.cl-card, .cl-tabla'),
  ],
  en: [
    step('Summary', 'How many members you have, how many stopped coming, have no plan or are at risk.', '.cl-resumen'),
    step('Search and filter', 'Search by name and filter by status or at-risk members.', '.cl-toolbar'),
    step('Members', 'Tap a member to open their record, progress, goals, plan and notes.', '.cl-card, .cl-tabla'),
  ],
};
const coachRutinasSteps = {
  es: [
    step('Secciones', 'Plantillas de rutinas, seguimiento de cumplimiento y biblioteca de ejercicios.', '.rt-tabs'),
    step('Nueva rutina', 'Arma una rutina paso a paso con vista previa de cómo la verá el socio.', '.c-head-actions'),
    step('Tus plantillas', 'Asígnalas a uno o varios socios; cada uno recibe su copia.', '.rt-card, .sg-fila, .bl-item'),
  ],
  en: [
    step('Sections', 'Routine templates, plan follow-up and the exercise library.', '.rt-tabs'),
    step('New routine', 'Build a routine step by step with a preview of what the member will see.', '.c-head-actions'),
    step('Your templates', 'Assign them to one or more members; each gets their own copy.', '.rt-card, .sg-fila, .bl-item'),
  ],
};
const coachAgendaSteps = {
  es: [
    step('Semana', 'Cambia de semana o vuelve a la actual.', '.ag-nav'),
    step('Calendario', 'Clases y eventos de la sede con su cupo. Las tuyas van marcadas.', '.ag-cal, .ag-movil'),
    step('Pase de lista', 'En tus clases de hoy puedes pasar lista con rostro o QR.', '.ag-roll, .ag-tarj-acc'),
  ],
  en: [
    step('Week', 'Change week or go back to the current one.', '.ag-nav'),
    step('Calendar', 'Branch classes and events with capacity. Yours are highlighted.', '.ag-cal, .ag-movil'),
    step('Attendance', 'For your classes today you can take attendance by face or QR.', '.ag-roll, .ag-tarj-acc'),
  ],
};
const coachAvisosSteps = {
  es: [
    step('¿A quién?', 'Toda la sede, socios elegidos o los inscritos a una clase.', '.av-dest, .av-opt'),
    step('Vista previa', 'Así se verá la notificación en el teléfono del socio.', '.av-tel'),
    step('Enviados', 'Historial de avisos que ya mandaste.', '.av-hist-grid, .av-hist-head'),
  ],
  en: [
    step('Who?', 'The whole branch, selected members or those booked in a class.', '.av-dest, .av-opt'),
    step('Preview', 'This is how the notification will look on the member\'s phone.', '.av-tel'),
    step('Sent', 'History of announcements you already sent.', '.av-hist-grid, .av-hist-head'),
  ],
};

// Recorridos añadidos para todas las rutas de cada rol.
const extraTutoriales = {
  'weekly-classes': weeklyClassesSteps,
  recovery: recoverySteps,
  mail: mailSteps,
  'membership-changes': membershipChangesSteps,
  earnings: earningsSteps,
  graph: attendanceLogSteps,
  'bulk-email': bulkEmailSteps,
  promos: promosSteps,
  help: helpPageSteps,
  'gym-hours': agendaSteps,
  'gym-events': agendaSteps
};
Object.assign(tutoriales, {
  'GYM_COACH-dashboard': coachDashboardSteps,
  'GYM_COACH-clientes': coachClientesSteps,
  'GYM_COACH-rutinas': coachRutinasSteps,
  'GYM_COACH-agenda': coachAgendaSteps,
  'GYM_COACH-avisos': coachAvisosSteps,
});
for (const [key, value] of Object.entries(extraTutoriales)) {
  tutoriales[key] ??= value;
  for (const rol of VALID_ROLES) tutoriales[`${rol}-${key}`] ??= value;
}

const allSteps = computed(() => {
  const name = String(route.name || '');
  const routeTutorials = tutoriales[name] || tutoriales[`${roleKey.value}-${name}`];
  const source = routeTutorials || genericSteps;
  return source[currentLang.value] || source.es;
});

// Elemento visible del paso: el selector puede listar alternativas (escritorio, móvil).
const findTarget = (selector) => {
  if (!selector) return null;
  let nodes;
  try { nodes = document.querySelectorAll(selector); } catch { return null; }
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
};
// Pasos del recorrido en curso: se fijan al iniciar y omiten secciones que el rol o la pantalla no muestran.
const runSteps = ref(null);
const steps = computed(() => runSteps.value || allSteps.value);
watch(() => route.fullPath, () => { if (activeStep.value !== null) closeTutorial(); });

const setupStepTimer = () => {
  textRevealed.value = false;
  if (revealTimer) clearTimeout(revealTimer);
  if (isMobile.value) {
    revealTimer = setTimeout(() => {
      textRevealed.value = true;
    }, 1500);
  } else {
    textRevealed.value = true;
  }
};

const revealTextNow = () => {
  if (revealTimer) clearTimeout(revealTimer);
  textRevealed.value = true;
};

const stopTracking = () => {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
};

const getCurrentTarget = () => {
  const stepConfig = steps.value[activeStep.value];
  if (!stepConfig) return null;
  return findTarget(stepConfig.selector);
};

const getViewportHeight = () => window.visualViewport?.height || window.innerHeight;

const getTopObstruction = (target) => {
  const maxHeight = getViewportHeight() * 0.4;
  let bottom = 0;
  for (const node of document.elementsFromPoint(window.innerWidth / 2, 1)) {
    if (rootRef.value?.contains(node) || node.contains(target) || target.contains(node)) continue;
    const { position } = getComputedStyle(node);
    if (position !== 'fixed' && position !== 'sticky') continue;
    const rect = node.getBoundingClientRect();
    if (rect.top <= 1 && rect.bottom < maxHeight) bottom = Math.max(bottom, rect.bottom);
  }
  return bottom;
};

const getBottomObstruction = () => {
  if (!isMobile.value) return 0;
  return lastSheetHeight || Math.min(getViewportHeight() * 0.45, 300);
};

const getVisibleArea = (target) => ({
  top: (isMobile.value ? getTopObstruction(target) : 0) + SCROLL_GAP + SPOTLIGHT_PADDING,
  bottom: getViewportHeight() - getBottomObstruction() - SCROLL_GAP - SPOTLIGHT_PADDING
});

const scrollToTarget = (el) => {
  if (!isMobile.value) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const area = getVisibleArea(el);
  const fits = el.getBoundingClientRect().height <= area.bottom - area.top;
  const { scrollMarginTop, scrollMarginBottom } = el.style;
  el.style.scrollMarginTop = `${area.top}px`;
  el.style.scrollMarginBottom = `${getViewportHeight() - area.bottom}px`;
  el.scrollIntoView({ behavior: 'smooth', block: fits ? 'center' : 'start' });
  el.style.scrollMarginTop = scrollMarginTop;
  el.style.scrollMarginBottom = scrollMarginBottom;
};

const ensureTargetVisible = () => {
  if (activeStep.value === null) return;
  const el = getCurrentTarget();
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const area = getVisibleArea(el);
  const fits = rect.height <= area.bottom - area.top;
  const outOfView = fits
    ? rect.top < area.top - 1 || rect.bottom > area.bottom + 1
    : rect.top < area.top - 1 || rect.top > (area.top + area.bottom) / 2;
  if (outOfView) scrollToTarget(el);
};

const trackPosition = (now) => {
  if (activeStep.value === null || !steps.value[activeStep.value]) {
    stopTracking();
    return;
  }
  const el = getCurrentTarget();
  if (el) {
    const rect = el.getBoundingClientRect();
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const target = {
      top: rect.top + scrollY - SPOTLIGHT_PADDING,
      left: rect.left + scrollX - SPOTLIGHT_PADDING,
      width: rect.width + SPOTLIGHT_PADDING * 2,
      height: rect.height + SPOTLIGHT_PADDING * 2
    };
    if (!spotlightPageRect || reducedMotionQuery.matches) {
      spotlightPageRect = target;
    } else {
      const dt = lastFrameTime ? Math.min(now - lastFrameTime, 100) : 16;
      const k = 1 - Math.exp(-dt / SPOTLIGHT_SMOOTHING_MS);
      for (const key in target) {
        const diff = target[key] - spotlightPageRect[key];
        spotlightPageRect[key] = Math.abs(diff) < 0.5 ? target[key] : spotlightPageRect[key] + diff * k;
      }
    }
    const next = {
      top: spotlightPageRect.top - scrollY,
      left: spotlightPageRect.left - scrollX,
      width: spotlightPageRect.width,
      height: spotlightPageRect.height
    };
    const prev = targetRect.value;
    if (!prev || Object.keys(next).some((key) => Math.abs(next[key] - prev[key]) > 0.1)) {
      targetRect.value = next;
    }
  } else {
    spotlightPageRect = null;
    targetRect.value = null;
  }
  lastFrameTime = now;
  rafId = requestAnimationFrame(trackPosition);
};

const startTracking = () => {
  if (rafId) return;
  lastFrameTime = 0;
  rafId = requestAnimationFrame(trackPosition);
};

const updateTargetPosition = () => {
  if (activeStep.value === null) return;
  const el = getCurrentTarget();
  if (el) scrollToTarget(el);
  startTracking();
};

watch(textRevealed, async (revealed) => {
  if (!revealed || !isMobile.value || activeStep.value === null) return;
  await nextTick();
  if (sheetRef.value) lastSheetHeight = sheetRef.value.offsetHeight;
  ensureTargetVisible();
});

const lockScroll = () => {
  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
};

const unlockScroll = () => {
  document.body.style.overflow = previousBodyOverflow;
};

const popoverStyle = computed(() => {
  if (!targetRect.value) return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
  const rect = targetRect.value;
  const popoverHeight = 220;
  const spaceBelow = window.innerHeight - (rect.top + rect.height);
  if (spaceBelow > popoverHeight + 20) {
    return {
      top: (rect.top + rect.height + 12) + 'px',
      left: Math.max(20, Math.min(rect.left, window.innerWidth - 360)) + 'px',
      transform: 'none',
      width: '340px'
    };
  }
  return {
    top: Math.max(20, rect.top - popoverHeight - 12) + 'px',
    left: Math.max(20, Math.min(rect.left, window.innerWidth - 360)) + 'px',
    transform: 'none',
    width: '340px'
  };
});

const startTutorial = () => {
  const visibles = allSteps.value.filter((st) => findTarget(st.selector));
  runSteps.value = visibles.length ? visibles : null;
  if (steps.value.length > 0) {
    activeStep.value = 0;
    lockScroll();
    setupStepTimer();
    updateTargetPosition();
  }
};

const nextStep = () => {
  if (activeStep.value < steps.value.length - 1) {
    activeStep.value++;
    setupStepTimer();
    updateTargetPosition();
  } else {
    closeTutorial();
  }
};

const prevStep = () => {
  if (activeStep.value > 0) {
    activeStep.value--;
    setupStepTimer();
    updateTargetPosition();
  }
};

const closeTutorial = () => {
  if (revealTimer) clearTimeout(revealTimer);
  clearTimeout(resizeTimer);
  stopTracking();
  spotlightPageRect = null;
  unlockScroll();
  activeStep.value = null;
  targetRect.value = null;
  textRevealed.value = false;
  runSteps.value = null;
};

// Panel del «?»: cierra el tutorial de la pantalla y abre el recorrido inicial del rol.
const verRecorridoInicial = () => {
  closeTutorial();
  openOnboarding();
};

const updateTutorialStatus = () => {
  tutorialEnabled.value = leerTutorialRol();
  if (!tutorialEnabled.value && activeStep.value !== null) closeTutorial();
};

const handleLanguageUpdate = () => {
  currentLang.value = leerIdiomaRol();
};

const handleStorageChange = (event) => {
  if (!event.key || event.key.endsWith('tutorialActivo')) updateTutorialStatus();
  if (!event.key || event.key.endsWith('-idioma')) handleLanguageUpdate();
};

const handleVisibilityChange = () => {
  if (document.visibilityState === 'visible') {
    updateTutorialStatus();
    handleLanguageUpdate();
  }
};

watch(roleKey, () => {
  updateTutorialStatus();
  handleLanguageUpdate();
});

onMounted(() => {
  updateTutorialStatus();
  handleLanguageUpdate();
  window.addEventListener('tutorial-updated', updateTutorialStatus);
  window.addEventListener('sahwa:preferences-updated', updateTutorialStatus);
  window.addEventListener('storage', handleStorageChange);
  window.addEventListener('focus', updateTutorialStatus);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('language-updated', handleLanguageUpdate);
  window.addEventListener('idioma-changed', handleLanguageUpdate);
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  if (revealTimer) clearTimeout(revealTimer);
  clearTimeout(resizeTimer);
  stopTracking();
  unlockScroll();
  window.removeEventListener('tutorial-updated', updateTutorialStatus);
  window.removeEventListener('sahwa:preferences-updated', updateTutorialStatus);
  window.removeEventListener('storage', handleStorageChange);
  window.removeEventListener('focus', updateTutorialStatus);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('language-updated', handleLanguageUpdate);
  window.removeEventListener('idioma-changed', handleLanguageUpdate);
  window.removeEventListener('resize', handleResize);
});
</script>

<style scoped>
.help-fab {
  position: fixed;
  bottom: 30px;
  right: 30px;
  z-index: 2650; /* sobre el contenido y la barra inferior, bajo hojas (2800) y modales */
  touch-action: none;
}
.btn-help {
  position: relative;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  width: 44px;
  height: 44px;
  background: linear-gradient(135deg, var(--color-botones, #ffffff), var(--color-highlight, #d4d4d4));
  color: var(--ui-on-primary, var(--color-texto-botones, #0a0a0a));
  border-radius: 50%;
  border: none;
  cursor: pointer;
  box-shadow: 0 6px 20px color-mix(in srgb, var(--color-botones, #ffffff) 45%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.btn-help:hover { transform: scale(1.12); }
/* Móvil: el «?» queda justo encima de la barra inferior (ya no hay botón para ocultarla). */
@media (max-width: 899px) {
  .help-fab {
    right: max(12px, env(safe-area-inset-right, 0px));
    bottom: calc(var(--sh-bottom-h, 66px) + env(safe-area-inset-bottom, 0px) + 12px);
  }
  .btn-help {
    width: 40px;
    height: 40px;
  }
}
@media (prefers-reduced-motion: reduce) { .btn-help { transition: none; } }
.help-fab.is-dragging .btn-help { cursor: grabbing; transform: scale(1.08); transition: none; }
.help-fab-close {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 50%;
  background: color-mix(in srgb, var(--ui-bg) 92%, transparent);
  color: #fff;
  font: 700 13px/1 var(--ff-font-body, system-ui, sans-serif);
  cursor: pointer;
  opacity: 0;
  transform: scale(0.7);
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.help-fab:hover .help-fab-close,
.help-fab:focus-within .help-fab-close { opacity: 1; transform: scale(1); }
.help-fab.is-dragging .help-fab-close { opacity: 0; }
/* Táctil: sin hover, el «×» queda visible pero discreto en la esquina */
@media (hover: none) {
  .help-fab-close { opacity: 0.75; transform: scale(0.9); width: 18px; height: 18px; font-size: 12px; }
}
.tutorial-overlay {
  position: fixed;
  inset: 0;
  background: transparent;
  z-index: 9999;
  overflow: hidden;
  touch-action: none;
}
.spotlight-box {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: 14px;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.82), 0 0 25px color-mix(in srgb, var(--color-botones, #ffffff) 85%, transparent);
  border: 2px solid var(--color-highlight, #d4d4d4);
  will-change: transform, width, height;
  pointer-events: none;
}
.help-popover {
  position: absolute;
  background: linear-gradient(145deg, var(--bg-cards, #151515), color-mix(in srgb, var(--bg-cards, #151515) 80%, black));
  color: var(--color-titulos, #ffffff);
  padding: 20px;
  border-radius: 16px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.7), 0 0 30px color-mix(in srgb, var(--color-botones, #ffffff) 25%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-highlight, #d4d4d4) 30%, transparent);
  z-index: 10000;
  transition: top 0.3s cubic-bezier(0.4, 0, 0.2, 1), left 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-sizing: border-box;
}
.help-popover.mobile-sheet {
  position: fixed;
  top: auto;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: 100%;
  max-height: 70vh;
  max-height: 70dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  border-radius: 20px 20px 0 0;
  padding-bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  animation: slideUpSheet 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.help-popover.mobile-sheet::before {
  content: '';
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: 40px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.2);
}
.help-popover.mobile-sheet .popover-header {
  margin-top: 10px;
}
@keyframes slideUpSheet {
  from { transform: translateY(100%); opacity: 0.4; }
  to { transform: translateY(0); opacity: 1; }
}
.popover-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.help-popover h3 {
  margin: 0;
  font-size: 1.2rem;
  font-family: var(--ff-font-heading);
  background: linear-gradient(90deg, var(--color-titulos, #ffffff), var(--color-highlight, #d4d4d4));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: 0.5px;
}
.close-btn {
  background: rgba(255, 255, 255, 0.05);
  border: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-size: 1.2rem;
  cursor: pointer;
  color: color-mix(in srgb, var(--color-titulos, #ffffff) 60%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}
.close-btn:hover {
  background: color-mix(in srgb, var(--color-botones, #ffffff) 22%, transparent);
  color: var(--ka1, #d4d4d4);
}
.help-popover p {
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--color-texto-general, #bdbdbd);
  margin-bottom: 22px;
}
.onboarding-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: -10px 0 16px;
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--color-highlight, #d4d4d4);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.onboarding-link svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--ff-font-heading);
}
.step-badge {
  background: color-mix(in srgb, var(--color-highlight, #d4d4d4) 15%, transparent);
  color: var(--color-highlight, #d4d4d4);
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 600;
  border: 1px solid color-mix(in srgb, var(--color-highlight, #d4d4d4) 30%, transparent);
}
.buttons-group {
  display: flex;
  gap: 8px;
}
.nav-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.88rem;
  transition: transform 0.2s ease, opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}
.nav-btn.primary {
  background: linear-gradient(135deg, var(--color-botones, #ffffff), var(--color-highlight, #d4d4d4));
  color: var(--ui-on-primary, var(--color-texto-botones, #0a0a0a));
  box-shadow: 0 4px 12px color-mix(in srgb, var(--color-botones, #ffffff) 40%, transparent);
}
.nav-btn.primary:hover {
  filter: brightness(1.1);
  transform: translateY(-1px);
}
.nav-btn.secondary {
  background: rgba(255, 255, 255, 0.08);
  color: var(--color-titulos, #ffffff);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.nav-btn.secondary:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

/* Botón de ayuda: discreto, del color del tema, sin brillo */
.btn-help.btn-help { width: 46px; height: 46px; border: 1px solid color-mix(in srgb, var(--ui-accent) 45%, var(--ui-border)); background: var(--ui-surface); color: var(--ui-accent); box-shadow: 0 6px 18px rgba(0, 0, 0, .28); }
.btn-help.btn-help svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.btn-help.btn-help:hover { transform: none; background: color-mix(in srgb, var(--ui-accent) 14%, var(--ui-surface)); }
.btn-help:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 3px; }
/* Tarjeta del recorrido */
.help-popover.help-popover { border: 1px solid var(--ui-border); background: var(--ui-surface); color: var(--ui-text); box-shadow: 0 18px 40px rgba(0, 0, 0, .45); }
.help-popover.help-popover h3 { background: none; color: var(--ui-title); -webkit-text-fill-color: currentColor; letter-spacing: 0; }
.help-popover .close-btn { width: 36px; height: 36px; flex: none; }
.help-popover .step-badge { padding: 0; border: 0; background: none; color: var(--ui-label); font-family: var(--ff-font-body); }
.help-popover .nav-btn { min-height: 42px; border-radius: 999px; }
.help-popover .nav-btn.primary { background: var(--ui-primary); color: var(--ui-on-primary); box-shadow: none; }
.help-popover .nav-btn.secondary { border-color: var(--ui-border); background: none; color: var(--ui-text); }
@media (max-width: 899px) { .btn-help.btn-help { width: 42px; height: 42px; } }
</style>