<template>
  <div ref="rootRef">
    <!-- Botón flotante de ayuda -->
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

    <!-- Overlay transparente -->
    <div v-if="activeStep !== null" class="tutorial-overlay" @click="closeTutorial">
      <!-- Recuadro iluminado (Spotlight): Su sombra oscurece el exterior y deja el centro transparente -->
      <div
        v-if="targetRect"
        class="spotlight-box"
        :style="{
          width: targetRect.width + 'px',
          height: targetRect.height + 'px',
          transform: `translate3d(${targetRect.left}px, ${targetRect.top}px, 0)`
        }"
      ></div>

      <!-- Tarjeta de explicación: en escritorio flota junto al elemento, en móvil es una hoja inferior fija -->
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

const route = useRoute();
const fab = useFloatingHelp();
const activeStep = ref(null);

const leerTutorialActivo = () => {
  const memberVal = localStorage.getItem('member-tutorialActivo');
  if (memberVal !== null) return memberVal === 'true';
  return localStorage.getItem('tutorialActivo') === 'true';
};
const tutorialEnabled = ref(leerTutorialActivo());
const targetRect = ref(null);
const windowWidth = ref(window.innerWidth);

// Estado para el idioma actual sincronizado con localStorage
const currentLang = ref(localStorage.getItem('member-idioma') || 'es');

// Control de revelación de texto en móvil tras 1.5 segundos
const textRevealed = ref(false);
let revealTimer = null;

// Seguimiento continuo (requestAnimationFrame) de la posición del elemento resaltado
let rafId = null;
let lastFrameTime = 0;
// Posición animada del recuadro en coordenadas de página (no de pantalla): así
// el recuadro se mantiene pegado al elemento mientras la página se desplaza y
// sólo se interpola de forma suave al pasar de un elemento a otro.
let spotlightPageRect = null;
let resizeTimer = null;
let previousBodyOverflow = '';

const rootRef = ref(null);
const sheetRef = ref(null);
// Altura real de la hoja inferior en móvil, medida cada vez que aparece el texto
let lastSheetHeight = 0;

const SPOTLIGHT_PADDING = 8;
const SCROLL_GAP = 12;
const SPOTLIGHT_SMOOTHING_MS = 70;
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const isMobile = computed(() => windowWidth.value <= 768);

const handleResize = () => {
  windowWidth.value = window.innerWidth;
  if (activeStep.value === null) return;
  // En móvil el resize se dispara constantemente (barra de direcciones, teclado,
  // rotación). El seguimiento por frame ya corrige el recuadro; aquí sólo se
  // vuelve a desplazar la página si el elemento quedó fuera de la zona visible.
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(ensureTargetVisible, 200);
};

// Diccionarios de textos traducidos para la interfaz del tutorial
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

// Diccionario de tutoriales bilingües
const tutoriales = {
  'Member-dashboard': {
    es: [
      { title: "Tu perfil y membresía", description: "Tu foto, nombre y el estado de tu membresía (activa, por vencer o vencida).", selector: '#mtut-hero' },
      { title: "Tu gimnasio", description: "Gimnasio y sucursal donde estás inscrito, si está abierto ahora, el horario de hoy y cómo llegar. Si tienes varias inscripciones, cámbialas aquí.", selector: '#mtut-gym' },
      { title: "Indicadores", description: "Asistencias del mes, meta, días para tu próximo corte y saldo pendiente.", selector: '#mtut-kpis' },
      { title: "Calendario de asistencia", description: "Los días del mes en que asististe al gimnasio.", selector: '#mtut-calendar' },
      { title: "Mascota y racha", description: "Tu mascota virtual crece con tu constancia y muestra tus días seguidos de racha.", selector: '#mtut-pet' },
      { title: "Competencia de mascotas", description: "Las mascotas con más días de racha de tu sucursal, de la más alta a la más baja. Toca una para verla.", selector: '#mtut-ranking' },
      { title: "Tu cuenta", description: "Plan, inicio del ciclo, último pago y saldo. Usa «Pagar ahora» o «Ver membresía» para renovar.", selector: '#mtut-account' },
      { title: "Rutina de hoy", description: "Los ejercicios que te tocan hoy según tu rutina asignada.", selector: '#mtut-routine' },
      { title: "Próximas actividades", description: "Clases y eventos próximos de tu gimnasio.", selector: '#mtut-activities' },
      { title: "Accesos rápidos", description: "Atajos a rutinas, clases, nutrición, entrenadores y más.", selector: '#mtut-quick' }
    ],
    en: [
      { title: "Your profile and membership", description: "Your photo, name and membership status (active, expiring or expired).", selector: '#mtut-hero' },
      { title: "Your gym", description: "Gym and branch you are enrolled in, whether it is open now, today's hours and directions. If you have several enrollments, switch them here.", selector: '#mtut-gym' },
      { title: "Indicators", description: "Attendance this month, goal, days to your next billing date and balance due.", selector: '#mtut-kpis' },
      { title: "Attendance calendar", description: "The days of the month you attended the gym.", selector: '#mtut-calendar' },
      { title: "Pet and streak", description: "Your virtual pet grows with your consistency and shows your streak of consecutive days.", selector: '#mtut-pet' },
      { title: "Pet competition", description: "The pets with the longest streaks at your branch, from highest to lowest. Tap one to see it.", selector: '#mtut-ranking' },
      { title: "Your account", description: "Plan, cycle start, last payment and balance. Use “Pay now” or “View membership” to renew.", selector: '#mtut-account' },
      { title: "Today's routine", description: "The exercises scheduled for today according to your assigned routine.", selector: '#mtut-routine' },
      { title: "Upcoming activities", description: "Upcoming classes and events at your gym.", selector: '#mtut-activities' },
      { title: "Quick access", description: "Shortcuts to routines, classes, nutrition, trainers and more.", selector: '#mtut-quick' }
    ]
  },
  'member-gyms-list': {
    es: [
      { title: "Mis sedes", description: "Resumen de cuántas sucursales tienes inscritas, pausadas y sin acceso, y cuántas están abiertas ahora.", selector: '#turtor1' },
      { title: "Cobertura de tu membresía", description: "Tu plan (1 sede, varias o todas), su vigencia y un mapa con el estado de cada sucursal. Si un cambio de membresía pausó alguna sede, aquí verás el aviso.", selector: '#turtor2' },
      { title: "Tu sede base", description: "La sucursal con la que trabaja tu panel: QR, pagos, clases y asistencias.", selector: '#turtor3' },
      { title: "Sedes por estado", description: "Sucursales incluidas en tu plan, pausadas por cambio de membresía y sin acceso. Usa los filtros para ver solo un grupo.", selector: '#turtor4' }
    ],
    en: [
      { title: "My branches", description: "Summary of how many branches you are enrolled at, paused or without access, and how many are open now.", selector: '#turtor1' },
      { title: "Membership coverage", description: "Your plan (one, several or all branches), its validity and a map with the status of each branch. If a membership change paused a branch, the notice appears here.", selector: '#turtor2' },
      { title: "Your home branch", description: "The branch your panel works with: QR, payments, classes and attendance.", selector: '#turtor3' },
      { title: "Branches by status", description: "Branches included in your plan, paused by a membership change and without access. Use the filters to see a single group.", selector: '#turtor4' }
    ]
  },
  'member-gym-detail': {
    es: [
      { title: "Navegación", description: "Utiliza este botón para regresar al listado general de sucursales y explorar otras opciones.", selector: '#tutor-back-btn' },
      { title: "Información de la Sede", description: "Aquí verás el nombre, logo, categoría y la ubicación exacta de la sucursal seleccionada.", selector: '#tutor-hero-card' },
      { title: "Mapa Interactivo", description: "Visualiza la ubicación en el mapa. Puedes solicitar la ruta GPS directa hacia el gimnasio desde tu posición actual.", selector: '#tutor-map-panel' },
      { title: "Ruta GPS", description: "Al presionar este botón, el sistema calculará la mejor ruta para llegar a la sucursal usando tu ubicación en tiempo real.", selector: '#tutor-route-btn' },
      { title: "Acerca del Gimnasio", description: "Aquí encontrarás una breve descripción del gimnasio, su enfoque y lo que ofrece a sus miembros.", selector: '#tutor-about-box' },
      { title: "Servicios y Amenidades", description: "Conoce todas las comodidades que ofrece esta sede, como estacionamiento, áreas de sauna y conexión Wi-Fi.", selector: '#tutor-amenities-box' },
      { title: "Contacto Directo", description: "Información de contacto, teléfono y el responsable a cargo de esta sucursal para cualquier duda.", selector: '#tutor-contact-card' },
      { title: "Cambio de Sucursal", description: "Selecciona entre las diferentes sedes disponibles para ver la información específica de cada una.", selector: '#tutor-branches-box' },
      { title: "Horarios de Atención", description: "Consulta los horarios de apertura y cierre vigentes para días laborales y fines de semana.", selector: '#tutor-schedule-box' },
      { title: "Inscripción", description: "Haz clic aquí para iniciar el proceso de inscripción y comenzar a entrenar en esta sede.", selector: '#tutor-join-btn' }
    ],
    en: [
      { title: "Navigation", description: "Use this button to return to the general list of branches and explore other options.", selector: '#tutor-back-btn' },
      { title: "Branch Information", description: "Here you will see the name, logo, category, and exact location of the selected branch.", selector: '#tutor-hero-card' },
      { title: "Interactive Map", description: "View the location on the map. You can request direct GPS routing to the gym from your current position.", selector: '#tutor-map-panel' },
      { title: "GPS Route", description: "By pressing this button, the system will calculate the best route to reach the branch using your real-time location.", selector: '#tutor-route-btn' },
      { title: "About the Gym", description: "Here you will find a brief description of the gym, its focus, and what it offers to its members.", selector: '#tutor-about-box' },
      { title: "Services & Amenities", description: "Discover all the comforts this location offers, such as parking, sauna areas, and Wi-Fi connection.", selector: '#tutor-amenities-box' },
      { title: "Direct Contact", description: "Contact info, phone number, and the manager in charge of this branch for any questions.", selector: '#tutor-contact-card' },
      { title: "Branch Switch", description: "Select among the different available locations to view specific details for each one.", selector: '#tutor-branches-box' },
      { title: "Opening Hours", description: "Check current opening and closing times valid for weekdays and weekends.", selector: '#tutor-schedule-box' },
      { title: "Registration", description: "Click here to start the registration process and begin training at this location.", selector: '#tutor-join-btn' }
    ]
  },
  'member-settings': {
    es: [
      { title: "Guardar Cambios", description: "Aplica y almacena de forma permanente todas las modificaciones realizadas en la configuración del sitio.", selector: '#btn-guardar-cambios' },
      { title: "Temas y Combinaciones", description: "Selecciona rápidamente entre 36 estilos curados (deportivos, lujo, cálidos, neón, naturales y nocturnos), con buscador y filtros por categoría, para cambiar la apariencia visual de todo el sistema.", selector: '#panel-temas' },
      { title: "Notificaciones", description: "Activa o desactiva la recepción y envío automático de alertas y preferencias de notificación.", selector: '#row-notificaciones' },
      { title: "Tutorial", description: "Habilita o deshabilita la guía interactiva para aprender a utilizar todas las funcionalidades de la plataforma.", selector: '#row-tutorial' },
      { title: "Idioma de la Interfaz", description: "Selecciona el idioma principal en el que se mostrarán los textos y menús del sistema.", selector: '#row-idioma' },
      { title: "Paleta de Colores Detallada", description: "Personaliza de forma independiente el color de cada componente de la interfaz, tablas, botones y encabezados.", selector: '#row-paleta-colores' },
      { title: "Tamaño de texto", description: "Agranda o reduce las letras de todas las pantallas (pequeño, normal, grande o muy grande).", selector: '#row-escala' },
{ title: "Densidad de la Interfaz", description: "Compacto muestra más datos por pantalla; Cómodo/Grande da más espacio y botones más amplios.", selector: '#row-densidad' },
      { title: "Estilo de Bordes", description: "Define el nivel de curvatura y redondeo visual para los paneles, botones y contenedores de la aplicación.", selector: '#row-border-radius' }
    ],
    en: [
      { title: "Save Changes", description: "Apply and permanently store all modifications made to the site configuration.", selector: '#btn-guardar-cambios' },
      { title: "Themes and Combinations", description: "Quickly select from 36 curated styles (sport, luxury, warm, neon, nature and night), with search and category filters, to change the visual appearance of the entire system.", selector: '#panel-temas' },
      { title: "Notifications", description: "Enable or disable the automatic reception and sending of alerts and notification preferences.", selector: '#row-notificaciones' },
      { title: "Tutorial", description: "Enable or disable the interactive guide to learn how to use all the platform's features.", selector: '#row-tutorial' },
      { title: "Interface Language", description: "Select the main language in which system texts and menus will be displayed.", selector: '#row-idioma' },
      { title: "Detailed Color Palette", description: "Independently customize the color of each interface component, tables, buttons, and headers.", selector: '#row-paleta-colores' },
      { title: "Text size", description: "Make the text on every screen smaller or larger (small, normal, large or extra large).", selector: '#row-escala' },
{ title: "Interface Density", description: "Choose the general spacing between elements for a spacious, normal, or more compact view.", selector: '#row-densidad' },
      { title: "Border Style", description: "Define the level of curvature and visual rounding for application panels, buttons, and containers.", selector: '#row-border-radius' }
    ]
  },
  'member-routines': {
    es: [
      { title: "Panel Principal y Resumen", description: "Aquí visualizas el catálogo oficial de ejercicios y el contador en tiempo real de tus rutinas guardadas.", selector: '#tutorial-1' },
      { title: "Perfil Antropométrico", description: "Ingresa tus datos físicos actuales (edad, peso, altura, género y objetivo) para calcular métricas clave como tu IMC.", selector: '#tutorial-2' },
      { title: "Parámetros Físicos", description: "Modifica estos valores numéricos y desplegables para adaptar las recomendaciones de entrenamiento a tu condición exacta.", selector: '#tutorial-3' },
      { title: "Calcular Rutinas", description: "Haz clic en este botón para procesar tus datos antropométricos y generar una selección de ejercicios óptima para ti.", selector: '#tutorial-4' },
      { title: "Filtros Avanzados", description: "Filtra el catálogo de manera rápida seleccionando partes específicas del cuerpo, niveles de dificultad o equipo disponible.", selector: '#tutorial-5' },
      { title: "Catálogo Segmentado", description: "Explora los bloques de ejercicios divididos por grupos musculares y recomendaciones personalizadas según tu perfil.", selector: '#tutorial-6' },
      { title: "Tarjeta de Ejercicio", description: "Cada tarjeta muestra la vista previa, series sugeridas, repeticiones adaptadas y un botón rápido para guardar la rutina.", selector: '#tutorial-7' },
      { title: "Detalles Completos", description: "Presiona este botón para abrir una vista detallada con instrucciones paso a paso, tiempos de descanso óptimos y multimedia.", selector: '#tutorial-8' },
      { title: "Contador de Guardados", description: "Lleva el control exacto de cuántas rutinas tienes almacenadas en tu lista personal de entrenamientos.", selector: '#tutorial-9' }
    ],
    en: [
      { title: "Main Panel & Summary", description: "Here you view the official exercise catalog and a real-time counter of your saved routines.", selector: '#tutorial-1' },
      { title: "Anthropometric Profile", description: "Enter your current physical data (age, weight, height, gender, and goal) to calculate key metrics like BMI.", selector: '#tutorial-2' },
      { title: "Physical Parameters", description: "Modify these numeric values and dropdowns to tailor training recommendations to your exact condition.", selector: '#tutorial-3' },
      { title: "Calculate Routines", description: "Click this button to process your anthropometric data and generate an optimal selection of exercises for you.", selector: '#tutorial-4' },
      { title: "Advanced Filters", description: "Quickly filter the catalog by selecting specific body parts, difficulty levels, or available equipment.", selector: '#tutorial-5' },
      { title: "Segmented Catalog", description: "Explore exercise blocks divided by muscle groups along with personalized recommendations based on your profile.", selector: '#tutorial-6' },
      { title: "Exercise Card", description: "Each card displays a preview, suggested sets, adapted repetitions, and a quick button to save the routine.", selector: '#tutorial-7' },
      { title: "Full Details", description: "Press this button to open a detailed view featuring step-by-step instructions, optimal rest times, and media.", selector: '#tutorial-8' },
      { title: "Saved Counter", description: "Keep track of exactly how many routines you have stored in your personal workout list.", selector: '#tutorial-9' }
    ]
  },
  'member-my-routines': {
    es: [
      { title: "Mi semana", description: "Arma lo que vas a entrenar cada día.", selector: '#tutorial-1' },
      { title: "Resumen Semanal", description: "Lleva el conteo exacto de tus días de entrenamiento, días de descanso y el total de ejercicios programados para la semana.", selector: '#tutorial-2' },
      { title: "Acciones del Plan", description: "Utiliza estos botones para generar una semana de entrenamiento automáticamente o guardar todos los cambios realizados.", selector: '#tutorial-3' },
      { title: "Ejercicios guardados", description: "Toca el botón + para agregar el ejercicio al día elegido.", selector: '#tutorial-4' },
      { title: "Días de la semana", description: "Toca un día para ver o cambiar sus ejercicios.", selector: '#tutorial-5' },
      { title: "Día elegido", description: "Aquí ordenas los ejercicios, los pasas a otro día o marcas descanso.", selector: '#tutorial-6' },
      { title: "Cuadrícula de Rutinas", description: "Visualiza las tarjetas de ejercicio cargadas en el día activo con sus series, repeticiones, y opciones de administración.", selector: '#tutorial-7' },
      { title: "Estado Global Vacío", description: "Mensaje de aviso que aparece cuando aún no dispones de rutinas guardadas en tu cuenta para planificar la semana.", selector: '#tutorial-8' }
    ],
    en: [
      { title: "My week", description: "Plan what you will train each day.", selector: '#tutorial-1' },
      { title: "Weekly Summary", description: "Keep an exact count of your training days, rest days, and total exercises scheduled for the week.", selector: '#tutorial-2' },
      { title: "Plan Actions", description: "Use these buttons to automatically generate a training week or save all changes made.", selector: '#tutorial-3' },
      { title: "Saved exercises", description: "Tap + to add the exercise to the chosen day.", selector: '#tutorial-4' },
      { title: "Days of the week", description: "Tap a day to see or change its exercises.", selector: '#tutorial-5' },
      { title: "Chosen day", description: "Sort the exercises, move them to another day or mark it as rest.", selector: '#tutorial-6' },
      { title: "Routine Grid", description: "View exercise cards loaded into the active day with their sets, reps, and management options.", selector: '#tutorial-7' },
      { title: "Global Empty State", description: "Warning message displayed when you don't have saved routines in your account yet to plan the week.", selector: '#tutorial-8' }
    ]
  },
  'member-trainer-routines': {
    es: [
      { title: "Rutina con entrenador", description: "Aquí ves el plan que te asignó tu entrenador.", selector: '#tutorial-1' },
      { title: "Tu plan", description: "Elige el día, mira los ejercicios y márcalo como hecho. Tu entrenador ve tu avance.", selector: '#tutorial-2' },
      { title: "Entrenadores de tu sede", description: "Abre su perfil para escribirle y pedirle un plan.", selector: '#tutorial-3' }
    ],
    en: [
      { title: "Training with a trainer", description: "Here you see the plan your trainer assigned you.", selector: '#tutorial-1' },
      { title: "Your plan", description: "Pick the day, check the exercises and mark it as done. Your trainer sees your progress.", selector: '#tutorial-2' },
      { title: "Trainers at your branch", description: "Open their profile to message them and ask for a plan.", selector: '#tutorial-3' }
    ]
  },
  'member-profile': {
    es: [
      { title: "Resumen del Perfil", description: "Visualiza tu foto de perfil, nombre completo y el estatus actual de tu cuenta dentro de la plataforma.", selector: '#tutorial-profile-sidebar' },
      { title: "Credenciales y Sistema", description: "Consulta tu rol asignado dentro del sistema y actualiza tu dirección de correo electrónico de acceso.", selector: '#tutorial-credentials-card' },
      { title: "Datos Personales y Antropometría", description: "Edita tu número celular, datos de ubicación y mantén al día tus medidas físicas y corporales (peso, grasa, medidas).", selector: '#tutorial-personal-data-card' },
      { title: "Membresía del Gimnasio", description: "Consulta el historial de tu tipo de membresía presencial, fechas de inscripción, cortes y montos pagados.", selector: '#athlete-gym' },
      { title: "Seguridad y Contraseña", description: "Establece una nueva contraseña de acceso segura para proteger tu cuenta de atleta.", selector: '#tutorial-security-card' },
      { title: "Guardar Cambios", description: "Presiona este botón para aplicar y guardar de forma permanente todas las modificaciones realizadas en tu perfil.", selector: '#tutorial-save-btn' }
    ],
    en: [
      { title: "Profile Summary", description: "View your profile picture, full name, and the current status of your account within the platform.", selector: '#tutorial-profile-sidebar' },
      { title: "Credentials and System", description: "Check your assigned system role and update your account login email address.", selector: '#tutorial-credentials-card' },
      { title: "Personal Data & Anthropometry", description: "Edit your mobile number, location data, and keep your body measurements up to date (weight, body fat, dimensions).", selector: '#tutorial-personal-data-card' },
      { title: "Gym Membership", description: "Review your gym membership type history, enrollment dates, cutoff dates, and paid amounts.", selector: '#athlete-gym' },
      { title: "Security & Password", description: "Set a new secure access password to keep your athlete account protected.", selector: '#tutorial-security-card' },
      { title: "Save Changes", description: "Click this button to permanently apply and save all modifications made to your profile.", selector: '#tutorial-save-btn' }
    ]
  },
  'member-membership': {
    es: [
      { title: "Estado de la Membresía", description: "Visualiza de forma rápida tu progreso de días restantes, tu fecha exacta de vencimiento y el estatus actual de tu cuenta.", selector: '#tutorial-member-status-card' },
      { title: "Fechas de Corte", description: "Consulta tu fecha de corte actual y calcula automáticamente cuál será tu próxima fecha límite al realizar un nuevo pago.", selector: '#tutorial-billing-cuts' },
      { title: "Pagar en línea", description: "Paga tu saldo pendiente o adelanta tu siguiente periodo con tarjeta. El cobro se procesa con Stripe y llega directo a tu gimnasio; también puedes pagar en efectivo en recepción.", selector: '#tutorial-payment-plans' },
      { title: "Resumen de Cuenta", description: "Revisa el monto total a pagar, incluyendo de forma automática cualquier recargo aplicable por membresía vencida.", selector: '#tutorial-account-summary' },
      { title: "Actualizar estado", description: "Vuelve a consultar tu estado de cuenta después de pagar en recepción o en línea.", selector: '#tutorial-refresh-status' }
    ],
    en: [
      { title: "Membership Status", description: "Quickly view your remaining days progress, exact expiration date, and current account status.", selector: '#tutorial-member-status-card' },
      { title: "Billing Cut Dates", description: "Check your current billing cut date and automatically calculate your next deadline when making a new payment.", selector: '#tutorial-billing-cuts' },
      { title: "Pay online", description: "Pay your balance or the next period in advance by card. Stripe processes the charge and it goes straight to your gym; you can also pay cash at the front desk.", selector: '#tutorial-payment-plans' },
      { title: "Account Summary", description: "Review the total amount to pay, automatically including any applicable late fees for expired memberships.", selector: '#tutorial-account-summary' },
      { title: "Refresh status", description: "Reload your account status after paying at the front desk or online.", selector: '#tutorial-refresh-status' }
    ]
  },
  'member-payments-history': {
    es: [
      { title: "Historial de Pagos", description: "Explora el registro completo de todas tus transacciones, membresías anteriores y el estado de tus cuentas.", selector: '#tutorial-history-header' },
      { title: "Monto del Periodo", description: "Visualiza de forma rápida la suma acumulada de los pagos realizados durante el periodo seleccionado.", selector: '#tutorial-total-period' },
      { title: "Filtros de Búsqueda", description: "Filtra tu historial escribiendo conceptos específicos, o bien seleccionando el método de pago y el rango de tiempo deseado.", selector: '#tutorial-history-filters' },
      { title: "Tabla de Transacciones", description: "Consulta los detalles de cada pago, incluyendo fecha, concepto, folio, estatus y la opción para descargar tus comprobantes.", selector: '#tutorial-payments-table' }
    ],
    en: [
      { title: "Payment History", description: "Explore the complete record of all your transactions, previous memberships, and your account status.", selector: '#tutorial-history-header' },
      { title: "Period Total", description: "Quickly view the accumulated sum of payments made during the selected period.", selector: '#tutorial-total-period' },
      { title: "Search Filters", description: "Filter your history by typing specific concepts, or by selecting your preferred payment method and time range.", selector: '#tutorial-history-filters' },
      { title: "Transactions Table", description: "Check the details of each payment, including date, concept, folio, status, and the option to download your receipts.", selector: '#tutorial-payments-table' }
    ]
  },
  'member-trainers-list': {
  es: [
    { title: "Directorio y Sedes", description: "Consulta el resumen general de instructores disponibles en tu ciudad y red de sucursales.", selector: '#tutorial-dashboard-header' },
    { title: "Buscador Rápido", description: "Encuentra instructores o sedes específicas escribiendo su nombre o especialidad al instante.", selector: '#tutorial-dashboard-search' },
    { title: "Tu Sede Asignada", description: "Visualiza el equipo de instructores y horarios correspondientes a tu sucursal principal.", selector: '#tutorial-my-headquarters' },
    { title: "Otras Sedes Locales", description: "Explora las alternativas y entrenadores disponibles en otras sucursales dentro de tu localidad.", selector: '#tutorial-other-headquarters' }
  ],
  en: [
    { title: "Directory & Headquarters", description: "Check the general summary of available trainers in your city and branch network.", selector: '#tutorial-dashboard-header' },
    { title: "Quick Search", description: "Instantly find specific trainers or locations by typing their name or specialty.", selector: '#tutorial-dashboard-search' },
    { title: "Your Home Branch",description: "View the team of trainers and schedules corresponding to your main branch.", selector: '#tutorial-my-headquarters' },
    { title: "Other Local Branches", description: "Explore alternative locations and trainers available within your local area.", selector: '#tutorial-other-headquarters' }
  ]
},
  'member-trainers-chat': {
  es: [
    { title: "Tu entrenador", description: "Nombre, especialidad y calificación del entrenador.", selector: '#tutorial-trainer-header' },
    { title: "Estadísticas", description: "Experiencia, alumnos y reseñas de un vistazo.", selector: '#tutorial-trainer-stats' },
    { title: "Biografía", description: "Conoce su enfoque y certificaciones.", selector: '#tutorial-trainer-bio' },
    { title: "Ubicación", description: "Sede y horarios donde entrena.", selector: '#tutorial-trainer-location' },
    { title: "Contacto", description: "Escríbele o agenda una sesión desde aquí.", selector: '#tutorial-trainer-contact' },
    { title: "Reseñas", description: "Opiniones de otros miembros.", selector: '#tutorial-trainer-reviews' }
  ],
  en: [
    { title: "Your trainer", description: "Trainer name, specialty and rating.", selector: '#tutorial-trainer-header' },
    { title: "Stats", description: "Experience, students and reviews at a glance.", selector: '#tutorial-trainer-stats' },
    { title: "Bio", description: "Learn about their approach and certifications.", selector: '#tutorial-trainer-bio' },
    { title: "Location", description: "Branch and hours where they train.", selector: '#tutorial-trainer-location' },
    { title: "Contact", description: "Message them or book a session from here.", selector: '#tutorial-trainer-contact' },
    { title: "Reviews", description: "Opinions from other members.", selector: '#tutorial-trainer-reviews' }
  ]
},
  'member-statistics': {
    es: [
      { title: "Tus estadísticas", description: "Resumen de tu progreso físico y de asistencia en el gimnasio.", selector: '#mst-header' },
      { title: "Perfil y métricas", description: "Tu foto, porcentaje de asistencia y medidas principales: peso, estatura, grasa y masa muscular.", selector: '#mst-profile' },
      { title: "Calendario de asistencia", description: "Los días del mes en que asististe, faltaste y el día de hoy.", selector: '#mst-calendar' },
      { title: "Mascota y racha", description: "Tu mascota crece con tu racha. Aquí eliges su ropa, su escenario y la etapa que quieres mostrar.", selector: '#mst-pet' },
      { title: "Competencia de mascotas", description: "Las mascotas con más días de racha de tu sucursal, de la más alta a la más baja. Toca una para verla.", selector: '#mst-ranking' },
      { title: "Evolución del peso", description: "Gráfica de cómo ha cambiado tu peso con el tiempo.", selector: '#mst-weight' },
      { title: "Fuerza", description: "Progreso de tu ganancia de fuerza.", selector: '#mst-strength' },
      { title: "Tu físico en 3D", description: "Gíralo con el dedo. Cambia con las medidas que guardas en la calculadora.", selector: '#mst-avatar' },
      { title: "Composición corporal", description: "Distribución de grasa, músculo y agua corporal.", selector: '#mst-composition' },
      { title: "Actividad semanal", description: "Tus asistencias de la semana para mantener el ritmo.", selector: '#mst-weekly' }
    ],
    en: [
      { title: "Your statistics", description: "Summary of your physical progress and gym attendance.", selector: '#mst-header' },
      { title: "Profile and metrics", description: "Your photo, attendance percentage and main measurements: weight, height, body fat and muscle mass.", selector: '#mst-profile' },
      { title: "Attendance calendar", description: "Days of the month you attended, missed, and today.", selector: '#mst-calendar' },
      { title: "Pet and streak", description: "Your pet grows with your streak. Choose its clothes, scene and the stage you want to show.", selector: '#mst-pet' },
      { title: "Pet competition", description: "The pets with the longest streaks at your branch, from highest to lowest. Tap one to see it.", selector: '#mst-ranking' },
      { title: "Weight progress", description: "Chart of how your weight has changed over time.", selector: '#mst-weight' },
      { title: "Strength", description: "Your strength gain progress.", selector: '#mst-strength' },
      { title: "Your body in 3D", description: "Turn it with your finger. It changes with the measurements you save in the calculator.", selector: '#mst-avatar' },
      { title: "Body composition", description: "Distribution of fat, muscle and body water.", selector: '#mst-composition' },
      { title: "Weekly activity", description: "Your attendance this week to keep the pace.", selector: '#mst-weekly' }
    ]
  },
  'member-body-calculator': {
    es: [
      { title: "Calculadora corporal", description: "Calcula indicadores como IMC, grasa corporal y requerimiento calórico con tus datos.", selector: '#mbc-hero' },
      { title: "Tu perfil", description: "Edad, sexo, peso, estatura y nivel de actividad. Los cálculos se actualizan al cambiarlos.", selector: '#mbc-profile' },
      { title: "Ir a una sección", description: "Toca un botón para bajar a medidas, calorías, fuerza, corazón o tus registros.", selector: '#mbc-tabs' }
    ],
    en: [
      { title: "Body calculator", description: "Calculate indicators such as BMI, body fat and calorie needs from your data.", selector: '#mbc-hero' },
      { title: "Your profile", description: "Age, sex, weight, height and activity level. Results update when you change them.", selector: '#mbc-profile' },
      { title: "Jump to a section", description: "Tap a button to go to measurements, calories, strength, heart or your records.", selector: '#mbc-tabs' }
    ]
  },
  'member-nutrition-plan': {
    es: [
      { title: "Plan de nutrición", description: "Tus calorías y macronutrientes diarios estimados según tu objetivo.", selector: '#mnp-hero' },
      { title: "Tu perfil", description: "Datos físicos y objetivo con los que se calcula el plan.", selector: '#mnp-profile' },
      { title: "Preferencias", description: "Ajusta tus preferencias de alimentación para personalizar las sugerencias.", selector: '#mnp-prefs' },
      { title: "Ir a una sección", description: "Toca un botón para bajar a tu día, tu semana, lo que comes o la lista de compras.", selector: '#mnp-tabs' }
    ],
    en: [
      { title: "Nutrition plan", description: "Your estimated daily calories and macronutrients for your goal.", selector: '#mnp-hero' },
      { title: "Your profile", description: "Physical data and goal used to calculate the plan.", selector: '#mnp-profile' },
      { title: "Preferences", description: "Adjust your food preferences to personalize suggestions.", selector: '#mnp-prefs' },
      { title: "Jump to a section", description: "Tap a button to go to your day, your week, what you eat or the shopping list.", selector: '#mnp-tabs' }
    ]
  },
  'member-classes-booking': {
    es: [
      { title: "Clases y reservas", description: "Consulta las clases semanales y los eventos de tu sede y aparta tu lugar.", selector: '#mcb-hero' },
      { title: "Clases semanales o eventos", description: "Filtra por tipo: las clases semanales se repiten cada semana a la misma hora; los eventos son de una sola fecha.", selector: '#mcb-type' },
      { title: "Elige el día", description: "Muévete entre los próximos 7 días; los puntos indican cuántas actividades hay.", selector: '#mcb-dates' },
      { title: "Actividades del día", description: "Cada tarjeta muestra horario, instructor, cupo disponible, fotos/video y el botón para reservar.", selector: '#mcb-list' },
      { title: "Horario semanal", description: "Resumen fijo de todas las clases semanales por día. Toca una para ver su detalle y reservar.", selector: '#mcb-weekly' },
      { title: "Mis reservas", description: "Tus lugares apartados, con su pase QR y la opción de cancelar.", selector: '#my-bookings' }
    ],
    en: [
      { title: "Classes and bookings", description: "See your gym's weekly classes and events and save your spot.", selector: '#mcb-hero' },
      { title: "Weekly classes or events", description: "Filter by type: weekly classes repeat every week at the same time; events happen on a single date.", selector: '#mcb-type' },
      { title: "Pick the day", description: "Move through the next 7 days; the dots show how many activities there are.", selector: '#mcb-dates' },
      { title: "Today's activities", description: "Each card shows time, instructor, available spots, photos/video and the booking button.", selector: '#mcb-list' },
      { title: "Weekly schedule", description: "Fixed summary of every weekly class by day. Tap one to see details and book.", selector: '#mcb-weekly' },
      { title: "My bookings", description: "Your saved spots, with their QR pass and the option to cancel.", selector: '#my-bookings' }
    ]
  },
  'member-help': {
    es: [
      { title: "Centro de ayuda", description: "Encuentra respuestas y contacta a soporte.", selector: '#mhl-hero' },
      { title: "Accesos rápidos", description: "Atajos a los temas más consultados.", selector: '#mhl-quick' },
      { title: "Preguntas frecuentes", description: "Respuestas a las dudas más comunes sobre pagos, accesos y reservas.", selector: '#mhl-faq' },
      { title: "Información de contacto", description: "Datos y horarios de atención.", selector: '#mhl-side' },
      { title: "Enviar un mensaje", description: "Escribe tu duda o problema y el equipo te responderá.", selector: '#mhl-contact' }
    ],
    en: [
      { title: "Help center", description: "Find answers and contact support.", selector: '#mhl-hero' },
      { title: "Quick access", description: "Shortcuts to the most consulted topics.", selector: '#mhl-quick' },
      { title: "FAQ", description: "Answers to common questions about payments, access and bookings.", selector: '#mhl-faq' },
      { title: "Contact information", description: "Support details and hours.", selector: '#mhl-side' },
      { title: "Send a message", description: "Write your question or issue and the team will reply.", selector: '#mhl-contact' }
    ]
  },
'member-trainers-chat': {
  es: [
    { 
      title: "Perfil del Entrenador", 
      description: "Conoce la información principal, especialidad y datos generales del instructor seleccionado.", 
      selector: '#tutorial-trainer-header' 
    },
    { 
      title: "Estadísticas Clave", 
      description: "Visualiza rápidamente su experiencia, cantidad de alumnos entrenados y calificación promedio.", 
      selector: '#tutorial-trainer-stats' 
    },
    { 
      title: "Biografía y Especialidades", 
      description: "Lee una breve descripción sobre su trayectoria y enfoque profesional.", 
      selector: '#tutorial-trainer-bio' 
    },
    { 
      title: "Ubicación y Rutas", 
      description: "Identifica la sucursal exacta donde labora y obtén indicaciones para llegar fácilmente.", 
      selector: '#tutorial-trainer-location' 
    },
    { 
      title: "Medios de Contacto", 
      description: "Comunícate directamente a través de su teléfono o redes sociales oficiales.", 
      selector: '#tutorial-trainer-contact' 
    },
    { 
      title: "Reseñas de Alumnos", 
      description: "Consulta las opiniones y calificaciones compartidas por otros miembros de la comunidad.", 
      selector: '#tutorial-trainer-reviews' 
    }
  ],
  en: [
    { 
      title: "Trainer Profile", 
      description: "Check the main information, specialty, and general details of the selected instructor.", 
      selector: '#tutorial-trainer-header' 
    },
    { 
      title: "Key Statistics", 
      description: "Quickly view their experience, number of trained students, and average rating.", 
      selector: '#tutorial-trainer-stats' 
    },
    { 
      title: "Biography & Specialties", 
      description: "Read a brief description of their background and professional focus.", 
      selector: '#tutorial-trainer-bio' 
    },
    { 
      title: "Location & Routes", 
      description: "Identify the exact branch where they work and get directions to get there easily.", 
      selector: '#tutorial-trainer-location' 
    },
    { 
      title: "Contact Methods", 
      description: "Reach out directly through their phone number or official social media channels.", 
      selector: '#tutorial-trainer-contact' 
    },
    { 
      title: "Student Reviews", 
      description: "Check the feedback and ratings shared by other community members.", 
      selector: '#tutorial-trainer-reviews' 
    }
  ]
}
};

// Recorrido genérico para cualquier pantalla del socio sin pasos propios: así el «?» nunca desaparece.
const pasosGenericos = {
  es: [
    { title: "Navegación", description: "Desde aquí te mueves entre Inicio, Gimnasios, Rutinas, Clases, Pagos y tu Perfil.", selector: '.sh-bar, .sh-top' },
    { title: "Contenido de la pantalla", description: "Aquí se muestra la información y las acciones de la sección en la que estás.", selector: '.main-content-wrapper' },
    { title: "Menú inferior", description: "En el celular, usa esta barra para cambiar de sección rápidamente.", selector: '.sh-bottom' }
  ],
  en: [
    { title: "Navigation", description: "Move between Home, Gyms, Routines, Classes, Payments and your Profile from here.", selector: '.sh-bar, .sh-top' },
    { title: "Screen content", description: "The information and actions of the current section are shown here.", selector: '.main-content-wrapper' },
    { title: "Bottom menu", description: "On mobile, use this bar to switch sections quickly.", selector: '.sh-bottom' }
  ]
};

const allSteps = computed(() => {
  const routeTutorials = tutoriales[route.name] || (route.meta?.allowedRole === 'Member' ? pasosGenericos : null);
  if (!routeTutorials) return [];
  return routeTutorials[currentLang.value] || routeTutorials.es;
});

// Elemento visible del paso (el selector puede listar alternativas de escritorio y móvil).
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
// Pasos del recorrido en curso: omiten secciones que no se muestran (sin datos, sin permiso, etc.).
const runSteps = ref(null);
const steps = computed(() => runSteps.value || allSteps.value);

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

// Parte superior de la pantalla tapada por barras fijas o sticky (p. ej. la
// barra superior en móvil); el elemento resaltado no debe quedar debajo de ellas.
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

// Espacio inferior que ocupa la hoja de texto en móvil. Antes de medirla por
// primera vez se usa una estimación.
const getBottomObstruction = () => {
  if (!isMobile.value) return 0;
  return lastSheetHeight || Math.min(getViewportHeight() * 0.45, 300);
};

// Zona de la pantalla en la que el elemento resaltado queda realmente visible
const getVisibleArea = (target) => ({
  top: (isMobile.value ? getTopObstruction(target) : 0) + SCROLL_GAP + SPOTLIGHT_PADDING,
  bottom: getViewportHeight() - getBottomObstruction() - SCROLL_GAP - SPOTLIGHT_PADDING
});

const scrollToTarget = (el) => {
  if (!isMobile.value) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  // En móvil se centra el elemento en el hueco libre entre la barra superior y
  // la hoja de texto. scroll-margin hace que el navegador calcule el destino
  // descontando ese espacio, incluso si el elemento está en un contenedor con scroll.
  const area = getVisibleArea(el);
  const fits = el.getBoundingClientRect().height <= area.bottom - area.top;
  const { scrollMarginTop, scrollMarginBottom } = el.style;
  el.style.scrollMarginTop = `${area.top}px`;
  el.style.scrollMarginBottom = `${getViewportHeight() - area.bottom}px`;
  el.scrollIntoView({ behavior: 'smooth', block: fits ? 'center' : 'start' });
  el.style.scrollMarginTop = scrollMarginTop;
  el.style.scrollMarginBottom = scrollMarginBottom;
};

// Vuelve a desplazar la página sólo si el elemento quedó tapado o fuera de vista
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

// Recalcula la posición del elemento resaltado en cada frame. La posición se
// guarda en coordenadas de página, así que mientras la pantalla se desplaza el
// recuadro sigue al elemento sin retraso; al cambiar de paso se interpola con
// una curva exponencial que no depende de los FPS del dispositivo.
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
    // Sólo se actualiza el estado reactivo si algo cambió, para no re-renderizar
    // en cada frame con la pantalla quieta (importante en móvil).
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

// En móvil, al aparecer la hoja de texto se mide su altura real y, si tapa al
// elemento resaltado, se reacomoda la página para dejarlo a la vista.
watch(textRevealed, async (revealed) => {
  if (!revealed || !isMobile.value || activeStep.value === null) return;
  await nextTick();
  if (sheetRef.value) lastSheetHeight = sheetRef.value.offsetHeight;
  ensureTargetVisible();
});

// Bloquea el scroll de la página mientras el tutorial está activo, así el
// recuadro nunca se desalinea con el elemento que señala al desplazarse.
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
  } else {
    return {
      top: Math.max(20, rect.top - popoverHeight - 12) + 'px',
      left: Math.max(20, Math.min(rect.left, window.innerWidth - 360)) + 'px',
      transform: 'none',
      width: '340px'
    };
  }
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
  tutorialEnabled.value = leerTutorialActivo();
};

// Listener para actualizar el idioma en tiempo real si se modifica en la app
const handleLanguageUpdate = (event) => {
  const nuevo = event?.detail?.idioma || localStorage.getItem('member-idioma') || localStorage.getItem('appLang');
  currentLang.value = nuevo === 'en' ? 'en' : 'es';
};

onMounted(() => {
  updateTutorialStatus();
  handleLanguageUpdate();
  window.addEventListener('tutorial-updated', updateTutorialStatus);
  window.addEventListener('app-settings-updated', updateTutorialStatus);
  window.addEventListener('storage', updateTutorialStatus);
  window.addEventListener('language-updated', handleLanguageUpdate);
  window.addEventListener('language-changed', handleLanguageUpdate);
  window.addEventListener('idioma-changed', handleLanguageUpdate);
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  if (revealTimer) clearTimeout(revealTimer);
  clearTimeout(resizeTimer);
  stopTracking();
  unlockScroll();
  window.removeEventListener('tutorial-updated', updateTutorialStatus);
  window.removeEventListener('app-settings-updated', updateTutorialStatus);
  window.removeEventListener('storage', updateTutorialStatus);
  window.removeEventListener('language-updated', handleLanguageUpdate);
  window.removeEventListener('language-changed', handleLanguageUpdate);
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
/* Móvil: la barra inferior y su botón de ocultar ocupan la esquina; el «?» se apila encima de la barra; el botón de ocultar está a la izquierda. */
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
  background: color-mix(in srgb, var(--m-bg) 92%, transparent);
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
  /* Evita que en móvil el gesto de arrastre desplace la página bajo el overlay */
  touch-action: none;
}

/* Sin transition de CSS: la suavidad la da la interpolación por frame en JS,
   que no pelea con las actualizaciones continuas de posición. */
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
  color: #fff;
  padding: 20px;
  border-radius: 16px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.7), 0 0 30px color-mix(in srgb, var(--m-coral) 25%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-highlight, #d4d4d4) 30%, transparent);
  z-index: 10000;
  transition: top 0.3s cubic-bezier(0.4, 0, 0.2, 1), left 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-sizing: border-box;
}

/* En pantallas chicas la tarjeta se convierte en una hoja fija en la parte
   inferior, con altura máxima y scroll interno, en vez de intentar
   posicionarse junto al elemento (lo que en móvil se veía cortado o mal
   ubicado). */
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