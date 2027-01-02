<template>
  <div class="dashboard">
    <div v-if="loadingDashboard" class="top-loader" role="status">
      <span class="sr-only">{{ $tx('Cargando datos del miembro…', 'Loading member data…') }}</span>
    </div>

    <main class="wrap" :class="{ 'is-loading': loadingDashboard }">

      <!-- ERROR -->
      <div v-if="dashboardError" class="alert reveal" role="alert">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v5M12 16h.01"/></svg>
        <span>{{ dashboardError }}</span>
        <button type="button" @click="cargarDashboardMiembro(selectedInscripcionId)">{{ $tx('Reintentar', 'Retry') }}</button>
      </div>

      <!-- Aviso de estatus: los socios pendientes o inactivos también entran a la app; aquí ven qué hacer. -->
      <!-- Jerarquía: título corto + dato clave (saldo/fecha) + explicación + una acción clara. Ámbar = pago
           pendiente (se resuelve pagando), rojo = membresía inactiva (hay que renovar). -->
      <FfAlert
        v-if="!loadingDashboard && avisoEstatus"
        class="reveal"
        :tono="avisoEstatus.tono === 'danger' ? 'peligro' : 'advertencia'"
        :titulo="avisoEstatus.titulo"
        :dato="avisoEstatus.dato"
      >
        {{ avisoEstatus.texto }}
        <template #acciones>
          <FfButton :to="{ name: 'member-membership' }" variante="secundario" tamano="sm">{{ $tx('Ver membresía', 'View membership') }}</FfButton>
        </template>
      </FfAlert>

      <!-- 1. HERO -->
      <section class="grid">
        <article id="mtut-hero" class="card hero-member c7 reveal" :class="{ 'con-portada': member.coverUrl }" :style="[{ '--i': 0 }, member.coverUrl ? { '--portada': `url('${member.coverUrl}')` } : {}]">
          <div class="avatar-wrap">
            <span class="avatar-glow" aria-hidden="true"></span>
            <div class="avatar">
              <img v-if="member.photoUrl" :src="member.photoUrl" :alt="member.name" />
              <span v-else class="avatar-fallback">{{ initials }}</span>
            </div>
          </div>

          <div class="hero-copy">
            <span class="eyebrow">{{ ui.welcome }}</span>
            <h1>{{ member.name }}</h1>
            <div class="hero-meta">
              <span class="chip chip-hl">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 4h22v16H1zM1 10h22"/></svg>
                {{ member.plan || '—' }}
              </span>
              <span class="chip" :class="membershipPillClass">
                <i class="dot-live"></i>
                {{ membershipStatusText }}
              </span>
            </div>
            <div class="hero-acciones">
              <button type="button" class="btn btn-primary" @click="openAccessQr()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h6v2h-6z"/></svg>{{ $tx('Entrar con mi QR', 'Check in with my QR') }}</button>
              <button type="button" class="btn btn-ghost" @click="go('/Member/classes')">{{ $tx('Reservar clase', 'Book a class') }}</button>
            </div>
          </div>
        </article>

        <aside id="mtut-gym" class="card hero-gym c5 reveal" :class="{ 'has-cover': !!gym.coverUrl }" :style="[heroStyle, { '--i': 1 }]">
          <div class="gym-head">
            <div v-if="gym.logoUrl" class="gym-logo">
              <img :src="gym.logoUrl" :alt="gym.name" />
            </div>
            <div class="gym-title">
              <small>{{ ui.registeredAt }}</small>
              <strong>{{ gym.name }}</strong>
              <span>{{ gym.branchName }}</span>
            </div>
            <div class="chip status" :class="isGymOpen ? 'active' : 'blocked'">
              <i class="dot-live"></i>
              {{ isGymOpen ? ui.gymOpen : ui.gymClosed }}
            </div>
          </div>

          <FfSelector v-if="inscripciones.length > 1" :model-value="selectedInscripcionId" :opciones="opcionesInscripcion" :etiqueta="$tx('Cambiar inscripción', 'Switch enrollment')" @update:model-value="cargarDashboardMiembro" />

          <div class="gym-foot">
            <div class="gym-hours">
              <small>{{ ui.todayHours }}</small>
              <strong>{{ gym.todayHours }}</strong>
            </div>
            <a v-if="gym.address || gym.city" class="btn btn-primary" :href="directionsUrl" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg>
              {{ ui.getDirections }}
            </a>
          </div>
        </aside>
      </section>

      <!-- 2. KPIs -->
      <FfResumen id="mtut-kpis" class="reveal" style="--i: 2" :datos="cifras" :cargando="loadingDashboard" />

      <!-- 3. CALENDARIO + RACHA -->
      <section class="grid">
        <article id="mtut-calendar" class="card panel c7 reveal" style="--i:6">
          <header class="panel-head">
            <h2>{{ ui.calendarTitle }}</h2>
            <span class="chip chip-hl">{{ monthLabel }} {{ currentYear }}</span>
          </header>

          <div class="chips">
            <span class="chip chip-amber">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c0 4-4 7-4 11a4 4 0 0 0 8 0c0-2-.5-3.5-1.5-5C15.5 10 16 12 16 12s2-2 2-4c0-3.5-3-6-6-6z"/></svg>
              {{ ui.currentStreakMonth }}: <b>{{ rachaActualMes }}</b>
            </span>
            <span class="chip chip-peach">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17h4v-2.34M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
              {{ ui.bestStreakMonth }}: <b>{{ rachaInfo.dias }}</b>
            </span>
          </div>

          <div class="progress">
            <div class="progress-label">
              <span>{{ attendedCount }}/{{ diasRegistradosMes }} {{ ui.daysAttended }}</span>
              <b>{{ porcentajeMes }}%</b>
            </div>
            <div class="track"><i :style="{ width: porcentajeMes + '%' }"></i></div>
          </div>

          <div class="weekdays">
            <span v-for="(d, i) in ui.weekdays" :key="i">{{ d }}</span>
          </div>

          <div class="days">
            <div
              v-for="(item, index) in celdasCalendario"
              :key="index"
              class="slot"
              :style="{ '--d': index }"
            >
              <div
                v-if="item"
                class="day"
                :class="[item.estado, { 'es-hoy': item.esHoy }]"
                :title="tituloDiaCalendario(item)"
              >
                <span class="day-n">{{ item.dia }}</span>
                <span
                  v-if="item.estado === 'asistio' || (item.estado === 'hoy' && rachaInfo.activoHoy)"
                  class="day-badge ok"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                </span>
                <span v-else-if="item.estado === 'cerrado'" class="day-badge rest">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                </span>
                <span v-else-if="item.estado === 'falto'" class="day-badge bad">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
                </span>
              </div>
            </div>
          </div>

          <footer class="legend">
            <span class="legend-item"><i class="dot ok"></i>{{ ui.legendAttended }} <b>{{ attendedCount }}</b></span>
            <span v-if="closedCount > 0" class="legend-item"><i class="dot rest"></i>{{ ui.legendClosed }} <b>{{ closedCount }}</b></span>
            <span class="legend-item"><i class="dot bad"></i>{{ ui.legendMissed }} <b>{{ missedCount }}</b></span>
            <span class="legend-item"><i class="dot now"></i>{{ ui.legendToday }}</span>
          </footer>
        </article>

        <article id="mtut-pet" class="card panel streak c5 reveal" style="--i:7">
          <header class="panel-head">
            <h2>{{ ui.petTitle }}</h2>
            <p class="streak-num"><strong>{{ streakShown }}</strong> {{ rachaInfo.dias === 1 ? $tx('día', 'day') : ui.days }}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c0 4-4 7-4 11a4 4 0 0 0 8 0c0-2-.5-3.5-1.5-5C15.5 10 16 12 16 12s2-2 2-4c0-3.5-3-6-6-6z"/></svg></p>
          </header>

          <div class="banner">
            <span class="streak-dot" :class="{ active: rachaInfo.activoHoy, rest: !rachaInfo.activoHoy && hoySinApertura }"></span>
            <div>
              <strong>{{ rachaInfo.activoHoy ? ui.trainedToday : (hoySinApertura ? ui.closedTodayTitle : ui.pendingToday) }}</strong>
              <small>{{ !rachaInfo.activoHoy && hoySinApertura ? ui.closedTodayTip : ui.streakTip }}</small>
            </div>
          </div>

          <div class="pet">
            <MascotaViva
              :nombre="mascotaReal.nombre"
              :nivel="mascotaReal.nivel"
              :tipo="mascotaReal.tipo"
              :genero="mascotaReal.genero"
              :racha="rachaInfo.dias"
              :activo-hoy="rachaProtegidaHoy"
              :record="rachaRecord"
              :cuenta="clienteId"
              :apariencia="mascotaReal.apariencia"
              @apariencia="cambiarApariencia"
            />
          </div>

          <FfButton :to="{ path: '/Member/statistics' }" variante="secundario">{{ $tx('Vestirla y elegir su etapa', 'Dress it and pick its stage') }}</FfButton>
        </article>
      </section>

      <!-- COMPETENCIA DE MASCOTAS DE LA SEDE -->
      <section v-if="!loadingDashboard" id="mtut-ranking" class="card panel reveal" style="--i:8"><RankingMascotas :key="selectedInscripcionId ?? 0" titulo :cargar="cargarRanking" /></section>

      <MiOpinion v-if="!loadingDashboard" :key="`op-${selectedInscripcionId ?? 0}`" :gimnasio="opcionesInscripcion.find((o) => o.valor === selectedInscripcionId)?.texto || ''" />

      <!-- 4. CUENTA + RUTINA -->
      <section class="grid">
        <article id="mtut-account" class="card panel c5 reveal" style="--i:8">
          <header class="panel-head">
            <h2>{{ ui.yourAccount }}</h2>
            <button type="button" class="link-btn" @click="go('/Member/membership')">{{ ui.viewMembership }}</button>
          </header>

          <div class="account-body">
            <div class="time-ring" :style="{ '--ring': cutTint }">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <defs>
                  <linearGradient id="trGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" style="stop-color: var(--ring)" />
                    <stop offset="100%" style="stop-color: color-mix(in srgb, var(--ring) 50%, #fff)" />
                  </linearGradient>
                </defs>
                <circle class="tr-ticks" cx="60" cy="60" r="56" :stroke-dasharray="tickDash" />
                <circle class="tr-bg" cx="60" cy="60" r="48" />
                <circle class="tr-fg" cx="60" cy="60" r="48" stroke="url(#trGrad)" :stroke-dasharray="ringDash" />
                <circle class="tr-sweep" cx="60" cy="60" r="56" :stroke-dasharray="sweepDash" />
                <g v-if="ringFill > 0" class="tr-head" :style="{ transform: `rotate(${ringFill * 3.6}deg)` }">
                  <circle class="tr-halo" cx="108" cy="60" r="7" />
                  <circle class="tr-dot" cx="108" cy="60" r="4.5" />
                </g>
              </svg>
              <div class="tr-center">
                <strong>{{ daysRemaining === null ? '—' : daysShown }}</strong>
                <small>{{ ui.daysLeft }}</small>
              </div>
            </div>

            <ul class="info-list">
              <li>
                <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 4h22v16H1zM1 10h22"/></svg></span>
                <span class="copy"><small>{{ ui.planLabel }}</small><strong>{{ member.plan || '—' }}</strong></span>
              </li>
              <li>
                <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 4H5a2 2 0 0 0-2 2v14h18V6a2 2 0 0 0-2-2ZM8 2v4M16 2v4M3 9h18"/></svg></span>
                <span class="copy"><small>{{ ui.cycleStart }}</small><strong>{{ cycleStartText }}</strong></span>
              </li>
              <li>
                <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>
                <span class="copy">
                  <small>{{ ui.lastPayment }}</small>
                  <strong>{{ member.lastPayment ? `${formatMoney(member.lastPayment.monto)} · ${formatDate(member.lastPayment.fecha)}` : '—' }}</strong>
                </span>
              </li>
            </ul>
          </div>

          <div class="actions">
            <button type="button" class="btn btn-primary" @click="go('/Member/membership')">{{ ui.payNow }}</button>
            <button type="button" class="btn btn-ghost" @click="go('/Member/payments-history')">{{ ui.paymentsHistory }}</button>
          </div>
        </article>

        <article id="mtut-routine" class="card panel c7 reveal" style="--i:9">
          <header class="panel-head">
            <div>
              <h2>{{ ui.todayRoutine }}</h2>
              <p class="sub">{{ todayRoutine.name }} · {{ todayRoutine.duration }} min</p>
            </div>
            <button type="button" class="link-btn" @click="go('/Member/my-routines')">{{ ui.viewRoutine }}</button>
          </header>

          <div v-if="!todayRoutine.exercises.length" class="empty">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5h11M6.5 17.5h11M3 12h18M4 6.5V4h3v2.5M17 6.5V4h3v2.5M4 17.5V20h3v-2.5M17 17.5V20h3v-2.5"/></svg>
            <p>{{ $tx('No hay una rutina asignada disponible.', 'No assigned routine available.') }}</p>
          </div>
          <ol v-else class="exercises">
            <li v-for="(ex, i) in todayRoutine.exercises" :key="ex.name + i" :style="{ '--d': i }">
              <span class="ex-i">{{ i + 1 }}</span>
              <span class="ex-name">{{ ex.name }}</span>
              <span class="ex-sets">{{ ex.sets }}</span>
            </li>
          </ol>
        </article>
      </section>

      <!-- 5. CLASES + ACCESOS -->
      <section class="grid">
        <article id="mtut-activities" class="card panel c7 reveal" style="--i:10">
          <header class="panel-head">
            <h2>{{ ui.nextActivities }}</h2>
            <button type="button" class="link-btn" @click="go('/Member/classes')">{{ ui.viewAll }}</button>
          </header>

          <div v-if="!nextActivities.length" class="empty">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 4H5a2 2 0 0 0-2 2v14h18V6a2 2 0 0 0-2-2ZM8 2v4M16 2v4M3 9h18"/></svg>
            <p>{{ $tx('No hay actividades próximas registradas.', 'No upcoming activities.') }}</p>
          </div>
          <div v-else class="activities">
            <div v-for="(item, i) in nextActivities" :key="item.title + item.day + i" class="activity" :style="{ '--d': i }">
              <div class="date-box">
                <strong>{{ item.day }}</strong>
                <span>{{ item.month }}</span>
              </div>
              <div class="activity-info">
                <strong>{{ item.title }}</strong>
                <span>{{ item.time }} · {{ item.trainer }} · {{ item.priceText }}</span>
              </div>
              <span class="tag" :class="{ booked: item.booked }">{{ item.status }}</span>
            </div>
          </div>
        </article>

        <article id="mtut-quick" class="card panel c5 reveal" style="--i:11">
          <header class="panel-head">
            <h2>{{ ui.quickAccess }}</h2>
          </header>
          <div class="quick-grid">
            <button
              v-for="(action, i) in quickActions"
              :key="action.label"
              type="button"
              class="quick"
              :style="{ '--d': i }"
              @click="action.route === '__qr__' ? openAccessQr() : go(action.route)"
            >
              <span class="quick-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="action.icon"/></svg></span>
              <span class="quick-copy">
                <strong>{{ action.label }}</strong>
                <small>{{ action.description }}</small>
              </span>
            </button>
          </div>
        </article>
      </section>

    </main>
  </div>
</template>

<script setup>
import { dinero, regionActual, zonaActual, ahoraLocal } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import { ref, computed, defineAsyncComponent, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import MiOpinion from './MiOpinion.vue';
import { generoDe } from '@/components/mascota/catalogo';
import { useGuardarApariencia } from '@/components/mascota/guardarApariencia';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { construirCalendarioMes } from '@/utils/calendarioAsistencia';
import { dashboardMiembro, solicitudMiembro } from './memberSesion.js';

const MascotaViva = defineAsyncComponent(() => import('@/components/mascota/MascotaViva.vue'));
const RankingMascotas = defineAsyncComponent(() => import('@/components/mascota/RankingMascotas.vue'));

const router = useRouter();
const go = (path) => router.push(path);

const currentLang = ref(localStorage.getItem('member-idioma') || 'es');

const handleLangChange = (event) => {
  const nuevo = event?.detail?.idioma || localStorage.getItem('member-idioma');
  if (nuevo) currentLang.value = nuevo;
};

const translations = {
  es: {
    registeredAt: 'Inscrito en', welcome: 'Bienvenido', gymOpen: 'Gimnasio abierto', gymClosed: 'Gimnasio cerrado',
    membershipActive: 'Membresía activa', membershipWarning: 'Membresía próxima a vencer', membershipExpired: 'Membresía vencida',
    nextCut: 'Próximo corte', membershipExpiredOn: 'Membresía venció el', attendanceMonth: 'Asistencias del mes',
    classesReserved: 'Clases reservadas', calendarTitle: 'Calendario de asistencia', currentStreakMonth: 'Asistencias del mes',
    bestStreakMonth: 'Total acumulado', daysAttended: 'días asistidos', legendAttended: 'Asististe', legendMissed: 'Faltaste',
    legendClosed: 'Sin apertura', legendToday: 'Hoy', weekdays: ['D', 'L', 'M', 'M', 'J', 'V', 'S'], petTitle: 'Tu compañero de racha',
    trainedToday: '¡Entrenamiento registrado hoy!', pendingToday: 'Tu racha te extraña',
    closedTodayTitle: 'Hoy sin apertura · Descanso',
    closedTodayTip: 'El gimnasio permanece cerrado hoy; tu racha sigue intacta.',
    streakTip: 'Tu racha no se pierde, pero no crecerá si faltas.', record: 'Récord histórico', nextReward: 'Siguiente generación',
    missing: 'Faltan', days: 'días', yourAccount: 'Tu cuenta', viewMembership: 'Ver membresía', balanceDue: 'Saldo a pagar',
    pendingPayment: 'Pago pendiente', upToDate: 'Estás al corriente', noData: 'Sin datos', daysLeft: 'días restantes',
    planLabel: 'Plan', cycleStart: 'Inicio del ciclo', lastPayment: 'Último pago', payNow: 'Pagar ahora',
    paymentsHistory: 'Historial de pagos', todayRoutine: 'Rutina de hoy', viewRoutine: 'Ver rutina',
    nextActivities: 'Próximas clases', viewAll: 'Ver todas', quickAccess: 'Accesos rápidos', todayHours: 'Horario de hoy',
    getDirections: 'Cómo llegar', unknownState: 'Estado no disponible', free: 'Gratis', booked: 'Reservada', available: 'Disponible',
    restDayAssigned: 'Día de descanso',
    daysFull: { mon: 'Lunes', tue: 'Martes', wed: 'Miércoles', thu: 'Jueves', fri: 'Viernes', sat: 'Sábado', sun: 'Domingo' }
  },
  en: {
    registeredAt: 'Enrolled at', welcome: 'Welcome', gymOpen: 'Gym open', gymClosed: 'Gym closed',
    membershipActive: 'Active membership', membershipWarning: 'Membership expiring soon', membershipExpired: 'Membership expired',
    nextCut: 'Next billing', membershipExpiredOn: 'Membership expired on', attendanceMonth: 'Attendance this month',
    classesReserved: 'Booked classes', calendarTitle: 'Attendance calendar', currentStreakMonth: 'Visits this month',
    bestStreakMonth: 'Lifetime total', daysAttended: 'days attended', legendAttended: 'Attended', legendMissed: 'Missed',
    legendClosed: 'No opening', legendToday: 'Today', weekdays: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], petTitle: 'Your streak companion',
    trainedToday: 'Workout logged today!', pendingToday: 'Your streak misses you',
    closedTodayTitle: 'Closed today · Rest day',
    closedTodayTip: 'The gym has no scheduled hours today; your streak stays safe.',
    streakTip: "Your streak is safe, but it won't grow if you miss days.", record: 'All-time record', nextReward: 'Next generation',
    missing: 'Missing', days: 'days', yourAccount: 'Your account', viewMembership: 'View membership', balanceDue: 'Balance due',
    pendingPayment: 'Payment pending', upToDate: 'You are up to date', noData: 'No data', daysLeft: 'days left',
    planLabel: 'Plan', cycleStart: 'Cycle start', lastPayment: 'Last payment', payNow: 'Pay now',
    paymentsHistory: 'Payments history', todayRoutine: "Today's routine", viewRoutine: 'View routine',
    nextActivities: 'Upcoming classes', viewAll: 'View all', quickAccess: 'Quick access', todayHours: "Today's hours",
    getDirections: 'Get directions', unknownState: 'Status unavailable', free: 'Free', booked: 'Booked', available: 'Available',
    restDayAssigned: 'Rest day',
    daysFull: { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }
  }
};

const ui = computed(() => translations[currentLang.value] || translations.es);
const locale = computed(() => regionActual());

const loadingDashboard = ref(true);
const dashboardError = ref('');
const inscripciones = ref([]);
const selectedInscripcionId = ref(null);
const clienteId = ref('default');
const gym = ref({ name: '—', branchName: '—', logoUrl: null, coverUrl: null, address: '', city: '', todayHours: '—' });
const member = ref({ name: '—', photoUrl: null, plan: '', nextCut: '', balance: null, lastPayment: null, classesReserved: null, monthGoal: 24, cycleDays: 30, cycleStart: '', membershipStatus: '' });
const mascotaReal = ref({ tipo: 'perro', genero: '', nombre: 'Mi mascota', nivel: 'Nivel 1', apariencia: null });
const { guardar: guardarApariencia } = useGuardarApariencia((a) => solicitudMiembro('/api/member/mascota/apariencia', { method: 'PUT', body: JSON.stringify(a) }));
const cambiarApariencia = (a) => { mascotaReal.value = { ...mascotaReal.value, apariencia: a }; guardarApariencia(a); };
const cargarRanking = () => solicitudMiembro('/api/member/mascota/ranking');
const opcionesInscripcion = computed(() => inscripciones.value.map((i) => ({ valor: i.id, texto: i.sede ? `${i.gimnasio}, ${i.sede}` : i.gimnasio })));
const rachaInfo = ref({ dias: 0, activoHoy: false });
const rachaRecord = ref(0);
const isGymOpen = ref(false);
const actividadesReales = ref([]);
const fechasAsistencia = ref([]);
const fechasSinApertura = ref([]);
const hoySinApertura = ref(false);
const planSemanalHoy = ref({ isRest: true, routines: [] });


const diaHoyKey = () => {
  const shortWeekday = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaActual(),
    weekday: 'short'
  }).format(new Date()).toLowerCase().slice(0, 3);
  const map = { mon: 'mon', tue: 'tue', wed: 'wed', thu: 'thu', fri: 'fri', sat: 'sat', sun: 'sun' };
  return map[shortWeekday] || 'mon';
};

const leerRespaldoPlanLocal = () => {
  try {
    const raw = localStorage.getItem(`sahwa_weekly_plan_${clienteId.value}`);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && typeof p === 'object' ? p : null;
  } catch {
    return null;
  }
};

const cargarRutinaDelDia = async () => {
  const hoyKey = diaHoyKey();
  try {
    const res = await solicitudMiembro('/api/member/rutinas/semana').catch(() => null);
    const planApi = res?.plan && typeof res.plan === 'object' && Object.keys(res.plan).length ? res.plan : null;
    const planLocal = leerRespaldoPlanLocal();
    const fuente = planApi || planLocal;
    const dayEntry = fuente?.[hoyKey];

    if (dayEntry && typeof dayEntry === 'object') {
      planSemanalHoy.value = {
        isRest: Boolean(dayEntry.isRest),
        routines: Array.isArray(dayEntry.routines) ? dayEntry.routines : []
      };
    } else {
      planSemanalHoy.value = { isRest: true, routines: [] };
    }
  } catch {
    const planLocal = leerRespaldoPlanLocal();
    const dayEntry = planLocal?.[hoyKey];
    planSemanalHoy.value = {
      isRest: Boolean(dayEntry?.isRest ?? true),
      routines: Array.isArray(dayEntry?.routines) ? dayEntry.routines : []
    };
  }
};

const cargarDashboardMiembro = async (id = null) => {
  loadingDashboard.value = true;
  dashboardError.value = '';
  try {
    const query = id ? `?inscripcion_id=${encodeURIComponent(id)}` : '';
    // solicitudMiembro agrega token y X-Sede-Id, y si el token caducó (401) regresa al login.
    // Sin inscripción elegida es la misma consulta que hace la cabecera: se comparte.
    const data = await (id ? solicitudMiembro(`/api/member/dashboard${query}`) : dashboardMiembro());

    const c = data.cliente || {}, g = data.gimnasio || {}, m = data.membresia || {}, a = data.asistencia || {};
    if (c.id || c.ID_Cliente) clienteId.value = String(c.id || c.ID_Cliente);
    const saldoReal = m.saldo_pendiente ?? m.adeudo ?? m.saldo;

    member.value = {
      name: c.nombre || '—',
      photoUrl: c.foto_url || null,
      coverUrl: c.portada_url || null,
      plan: m.plan || '',
      nextCut: m.vencimiento || '',
      balance: saldoReal == null ? null : Number(saldoReal),
      lastPayment: m.ultimo_pago || null,
      classesReserved: Number(data.clases_reservadas ?? 0),
      monthGoal: 24,
      cycleDays: 30,
      cycleStart: m.fecha_inscripcion || '',
      membershipStatus: m.estado || ''
    };

    if (data.mascota) {
      mascotaReal.value = {
        tipo: data.mascota.tipo || 'perro',
        genero: generoDe(data.mascota.genero),
        nombre: data.mascota.nombre || 'Mi mascota',
        nivel: data.mascota.nivel || 'Nivel 1',
        apariencia: data.mascota.apariencia || null
      };
    } else {
      try {
        const est = await solicitudMiembro(`/api/member/estadisticas${query}`);
        if (est?.mascota) {
          mascotaReal.value = {
            tipo: est.mascota.tipo || 'perro',
            genero: generoDe(est.mascota.genero),
            nombre: est.mascota.nombre || 'Mi mascota',
            nivel: est.mascota.nivel || 'Nivel 1',
            apariencia: est.mascota.apariencia || null
          };
        }
      } catch {
        /* si falla, mantiene el valor actual */
      }
    }

    gym.value = {
      name: g.nombre || '—',
      branchName: g.sede || '—',
      logoUrl: g.logo_url || null,
      coverUrl: g.portada_url || null,
      address: [g.direccion, g.colonia].filter(Boolean).join(', '),
      city: [g.municipio, g.entidad].filter(Boolean).join(', '),
      todayHours: g.horario_hoy || '—'
    };
    isGymOpen.value = g.abierto === true;
    fechasAsistencia.value = Array.isArray(a.fechas_mes) ? a.fechas_mes : [];
    fechasSinApertura.value = Array.isArray(a.fechas_sin_apertura_mes) ? a.fechas_sin_apertura_mes : [];
    hoySinApertura.value = a.hoy_sin_apertura === true || (a.hoy_sin_apertura === undefined && g.horario_hoy === 'Cerrado');
    rachaInfo.value = { dias: Number(a.dias_acumulados || 0), activoHoy: a.asistio_hoy === true };
    rachaRecord.value = Number(a.mejor_racha || a.dias_acumulados || 0);
    actividadesReales.value = Array.isArray(data.actividades) ? data.actividades : [];
    inscripciones.value = Array.isArray(data.inscripciones) ? data.inscripciones : [];
    selectedInscripcionId.value = data.inscripcion_id || null;

    await cargarRutinaDelDia();
  } catch (e) {
    dashboardError.value = e?.message || 'No se pudo cargar el Dashboard.';
    await cargarRutinaDelDia();
  } finally {
    loadingDashboard.value = false;
  }
};

const onMemberDashboardRefresh = () => {
  void cargarDashboardMiembro(selectedInscripcionId.value);
  void cargarRutinaDelDia();
};

const heroStyle = computed(() =>
  gym.value.coverUrl ? { '--cover': `url('${gym.value.coverUrl}')` } : {}
);

const initials = computed(() => {
  const n = member.value.name;
  if (!n || n === '—') return '?';
  return n.split(/\s+/).map((p) => p[0]).slice(0, 3).join('').toUpperCase();
});

const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const useCountUp = (source, duration = 900) => {
  const shown = ref(0);
  let raf = 0;
  watch(source, (to) => {
    cancelAnimationFrame(raf);
    const target = Number(to);
    if (!Number.isFinite(target)) { shown.value = 0; return; }
    if (reduceMotion) { shown.value = target; return; }
    const from = shown.value;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min((now - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      shown.value = Math.round(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }, { immediate: true });
  onUnmounted(() => cancelAnimationFrame(raf));
  return shown;
};

const MONTHS = {
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
};

const parseDate = (value) => {
  const [y, m, d] = String(value || '').slice(0, 10).split('-').map(Number);
  return y && m && d ? { y, m, d } : null;
};

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Fecha corta para tarjetas angostas: «21 dic 2026». */
const formatDateShort = (iso) => {
  const date = parseDate(iso);
  if (!date) return '—';
  const mes = String((MONTHS[currentLang.value] || MONTHS.es)[date.m - 1]).slice(0, 3);
  return currentLang.value === 'en' ? `${capitalize(mes)} ${date.d}, ${date.y}` : `${date.d} ${mes.toLowerCase()} ${date.y}`;
};

const formatDate = (iso) => {
  const date = parseDate(iso);
  if (!date) return '—';
  const months = MONTHS[currentLang.value] || MONTHS.es;
  const mes = String(months[date.m - 1]).toLowerCase();
  return currentLang.value === 'en' ? `${capitalize(mes)} ${date.d}, ${date.y}` : `${date.d} de ${mes} de ${date.y}`;
};

const formatMoney = (n) =>
  dinero(n);

const nextCutText = computed(() => formatDateShort(member.value.nextCut));
const balanceText = computed(() => (member.value.balance == null ? '—' : formatMoney(member.value.balance)));

const isPendingStatus = computed(() =>
  ['pendiente', 'inactivo', 'vencido', 'vencida'].includes(String(member.value.membershipStatus || '').toLowerCase())
);

const txEstatus = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);
const avisoEstatus = computed(() => {
  const e = String(member.value.membershipStatus || '').trim().toLowerCase();
  if (!e || ['activo', 'activa', 'próximo a vencer', 'proximo a vencer', 'visita'].includes(e)) return null;
  const saldo = Number(member.value.balance);
  const corte = member.value.nextCut ? formatDateShort(member.value.nextCut) : '';
  if (e.startsWith('pendiente')) {
    return {
      tono: 'warn',
      titulo: txEstatus('Pago pendiente', 'Payment pending'),
      dato: saldo > 0 ? `${formatMoney(saldo)}${corte ? txEstatus(` · corte ${corte}`, ` · due ${corte}`) : ''}` : '',
      texto: txEstatus('Reservar clases y el acceso con QR pueden estar limitados hasta que lo pagues en recepción.', 'Booking classes and QR access may be limited until you pay at the front desk.'),
    };
  }
  if (e === 'inactivo' || e === 'vencido' || e === 'vencida') {
    return {
      tono: 'danger',
      titulo: txEstatus('Membresía inactiva', 'Membership inactive'),
      dato: corte ? txEstatus(`desde ${corte}`, `since ${corte}`) : '',
      texto: txEstatus('Puedes ver tu historial; para entrenar y reservar clases renuévala en recepción.', 'You can see your history; renew it at the front desk to train and book classes.'),
    };
  }
  return {
    tono: 'warn',
    titulo: txEstatus(`Estatus: ${member.value.membershipStatus}`, `Status: ${member.value.membershipStatus}`),
    dato: '',
    texto: txEstatus('Consulta en recepción si necesitas ayuda.', 'Ask the front desk if you need help.'),
  };
});

const daysRemaining = computed(() => {
  const date = parseDate(member.value.nextCut);
  if (!date) return null;
  const end = new Date(date.y, date.m - 1, date.d);
  const today = ahoraLocal();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((end - today) / 86400000);
});

const membershipState = computed(() => {
  if (['inactivo', 'suspendido', 'cancelado', 'eliminado temporal'].includes(String(member.value.membershipStatus || '').toLowerCase())) return 'expired';
  if (daysRemaining.value === null) return 'unknown';
  if (daysRemaining.value < 0) return 'expired';
  if (daysRemaining.value <= 7) return 'soon';
  return 'ok';
});

const membershipPillClass = computed(() => {
  if (membershipState.value === 'expired') return 'blocked';
  if (membershipState.value === 'ok') return 'active';
  return 'pending';
});

const membershipStatusText = computed(() => {
  if (membershipState.value === 'unknown') return ui.value.unknownState;
  if (membershipState.value === 'expired') return ui.value.membershipExpired;
  if (membershipState.value === 'soon') return ui.value.membershipWarning;
  return ui.value.membershipActive;
});

const balanceState = computed(() => {
  if (member.value.balance == null) return 'unknown';
  if (member.value.balance <= 0 && !isPendingStatus.value) return 'clear';
  return membershipState.value === 'expired' ? 'expired' : 'soon';
});

const balanceLabel = computed(() => {
  if (member.value.balance == null) return ui.value.noData;
  return member.value.balance > 0 || isPendingStatus.value ? ui.value.pendingPayment : ui.value.upToDate;
});

const cutTint = computed(() =>
  membershipState.value === 'expired' ? 'var(--red)' : membershipState.value === 'soon' ? 'var(--amber)' : 'var(--hl)'
);

const ICONO = {
  asistencia: 'M13 2 4 14h7l-1 8 9-12h-7z', clase: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  fecha: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3.5 2', saldo: 'M3 6h18v12H3zM3 10h18M7 14.5h4',
};
const cifras = computed(() => [
  { etiqueta: ui.value.attendanceMonth, valor: attendedCount.value, nota: txEstatus(`Meta: ${member.value.monthGoal}`, `Goal: ${member.value.monthGoal}`), tono: 'ok', icono: ICONO.asistencia, avance: member.value.monthGoal ? (attendedCount.value * 100) / member.value.monthGoal : undefined },
  { etiqueta: ui.value.classesReserved, valor: member.value.classesReserved ?? '—', icono: ICONO.clase },
  { etiqueta: membershipState.value === 'expired' ? ui.value.membershipExpiredOn : ui.value.nextCut, valor: nextCutText.value, icono: ICONO.fecha, tono: { expired: 'peligro', soon: 'aviso' }[membershipState.value] },
  { etiqueta: ui.value.balanceDue, valor: balanceText.value, icono: ICONO.saldo, nota: balanceLabel.value, tono: { clear: 'ok', expired: 'peligro', soon: 'aviso' }[balanceState.value] },
]);

const cycleStartText = computed(() => {
  if (member.value.cycleStart) return formatDate(member.value.cycleStart);
  const date = parseDate(member.value.nextCut);
  if (!date) return '—';
  const start = new Date(date.y, date.m - 1, date.d - (member.value.cycleDays || 30));
  return formatDate(`${start.getFullYear()}-${start.getMonth() + 1}-${start.getDate()}`);
});

const cyclePercent = computed(() => {
  if (daysRemaining.value === null) return 0;
  const total = member.value.cycleDays || 30;
  const used = total - Math.max(daysRemaining.value, 0);
  return Math.min(100, Math.max(0, Math.round((used / total) * 100)));
});

const RING_LENGTH = 2 * Math.PI * 48;
const OUTER_LENGTH = 2 * Math.PI * 56;

const remainingPercent = computed(() => (daysRemaining.value === null ? 0 : 100 - cyclePercent.value));

const ringFill = ref(0);
watch(remainingPercent, (v) => { requestAnimationFrame(() => { ringFill.value = v; }); }, { immediate: true });

const ringDash = computed(() => `${(RING_LENGTH * ringFill.value) / 100} ${RING_LENGTH}`);
const tickDash = `1.2 ${OUTER_LENGTH / 60 - 1.2}`;
const sweepDash = `${OUTER_LENGTH * 0.1} ${OUTER_LENGTH}`;

const hoyISO = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zonaActual(), year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
};

const hoy = ref(hoyISO());
const mesISO = computed(() => hoy.value.slice(0, 7));
const currentYear = computed(() => Number(hoy.value.slice(0, 4)));
const currentMonth = computed(() => Number(hoy.value.slice(5, 7)));

const resumenCalendario = computed(() =>
  construirCalendarioMes({
    anio: currentYear.value,
    mes: currentMonth.value,
    hoy: hoy.value,
    fechasAsistencia: fechasAsistencia.value,
    fechaInscripcion: member.value.cycleStart || null,
    fechasSinApertura: fechasSinApertura.value,
    hoySinApertura: hoySinApertura.value,
  })
);

const diasCalendario = computed(() => resumenCalendario.value.dias);

const celdasCalendario = computed(() => {
  const offset = new Date(currentYear.value, currentMonth.value - 1, 1).getDay();
  const dias = diasCalendario.value;
  return [
    ...Array.from({ length: offset }, () => null),
    ...dias
  ];
});

const tituloDiaCalendario = (item) => {
  if (!item) return '';
  if (item.estado === 'asistio') return `${item.fecha} · ${ui.value.legendAttended}`;
  if (item.estado === 'cerrado') return `${item.fecha} · ${ui.value.legendClosed}`;
  if (item.estado === 'falto') return `${item.fecha} · ${ui.value.legendMissed}`;
  if (item.estado === 'hoy') return `${item.fecha} · ${ui.value.legendToday}`;
  return item.fecha;
};

const attendedCount = computed(() => resumenCalendario.value.asistidos);
const missedCount = computed(() => resumenCalendario.value.faltas);
const closedCount = computed(() => resumenCalendario.value.cerrados);
const diasRegistradosMes = computed(() => resumenCalendario.value.registrados);
const porcentajeMes = computed(() => resumenCalendario.value.porcentaje);
const rachaActualMes = computed(() => attendedCount.value);
const rachaProtegidaHoy = computed(() => rachaInfo.value.activoHoy || hoySinApertura.value);

const monthLabel = computed(() =>
  capitalize(new Date(`${mesISO.value}-01T12:00:00`).toLocaleDateString(locale.value, { month: 'long' }))
);

const streakShown = useCountUp(computed(() => rachaInfo.value.dias));
const daysShown = useCountUp(computed(() => Math.max(daysRemaining.value ?? 0, 0)));

const todayRoutine = computed(() => {
  const hoyKey = diaHoyKey();
  const nombreDia = ui.value.daysFull[hoyKey] || hoyKey;
  if (planSemanalHoy.value.isRest) {
    return {
      name: `${nombreDia} · ${ui.value.restDayAssigned}`,
      duration: '0',
      exercises: []
    };
  }
  const lista = Array.isArray(planSemanalHoy.value.routines) ? planSemanalHoy.value.routines : [];
  const exercises = lista.map((r) => {
    const setsTxt = r.sets ? `${r.sets} ${currentLang.value === 'en' ? 'sets' : 'series'}` : '';
    const repsTxt = r.reps || '';
    const detalle = [setsTxt, repsTxt].filter(Boolean).join(' · ') || (r.level || '');
    return {
      name: r.name || 'Ejercicio',
      sets: detalle
    };
  });
  return {
    name: nombreDia,
    duration: exercises.length ? String(exercises.length * 10) : '—',
    exercises
  };
});

const nextActivities = computed(() =>
  actividadesReales.value.map((a) => {
    const date = String(a.fecha || '');
    const monthIdx = Number(date.slice(5, 7)) - 1;
    const months = MONTHS[currentLang.value] || MONTHS.es;
    const price = Number(a.precio || 0);
    return {
      day: date.slice(8, 10),
      month: months[monthIdx] ? months[monthIdx].slice(0, 3).toUpperCase() : date.slice(5, 7),
      title: a.nombre,
      time: a.hora || '—',
      trainer: a.instructor || '—',
      priceText: price > 0 ? dinero(price) : ui.value.free,
      status: a.reservada ? ui.value.booked : ui.value.available,
      booked: !!a.reservada
    };
  })
);

const quickActions = computed(() => {
  const icons = {
    routines: 'M6.5 6.5h11M6.5 17.5h11M3 12h18M4 6.5V4h3v2.5M17 6.5V4h3v2.5M4 17.5V20h3v-2.5M17 17.5V20h3v-2.5',
    stats: 'M18 20V10M12 20V4M6 20v-6',
    calculator: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14v4M8 18h.01M12 18h.01',
    nutrition: 'M18 8h1a4 4 0 0 1 0 8h-1M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8zM6 1v3M10 1v3M14 1v3',
    profile: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
    qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4'
  };

  return currentLang.value === 'es'
    ? [
        { label: 'Mis rutinas', description: 'Consulta tu entrenamiento', route: '/Member/my-routines', icon: icons.routines },
        { label: 'Mis estadísticas', description: 'Revisa tu progreso', route: '/Member/statistics', icon: icons.stats },
        { label: 'Calculadora corporal', description: 'IMC, peso ideal y más', route: '/Member/body-calculator', icon: icons.calculator },
        { label: 'Plan nutricional', description: 'Tu alimentación', route: '/Member/nutrition-plan', icon: icons.nutrition },
        { label: 'Mi QR de acceso', description: 'Entra sin credencial', route: '__qr__', icon: icons.qr },
        { label: 'Mi perfil', description: 'Tus datos y medidas', route: '/Member/profile', icon: icons.profile }
      ]
    : [
        { label: 'My routines', description: 'View your training', route: '/Member/my-routines', icon: icons.routines },
        { label: 'My statistics', description: 'Review your progress', route: '/Member/statistics', icon: icons.stats },
        { label: 'Body calculator', description: 'BMI, ideal weight and more', route: '/Member/body-calculator', icon: icons.calculator },
        { label: 'Nutrition plan', description: 'Your nutrition', route: '/Member/nutrition-plan', icon: icons.nutrition },
        { label: 'Access QR', description: 'Enter without a card', route: '__qr__', icon: icons.qr },
        { label: 'My profile', description: 'Your data and measures', route: '/Member/profile', icon: icons.profile }
      ];
});

const openAccessQr = () => {
  window.dispatchEvent(new CustomEvent('member:open-qr'));
};

const directionsUrl = computed(
  () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${gym.value.address}, ${gym.value.city}`)}`
);

onMounted(() => {
  void cargarDashboardMiembro();
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('language-changed', handleLangChange);
  window.addEventListener('focus', onMemberDashboardRefresh);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('language-changed', handleLangChange);
  window.removeEventListener('focus', onMemberDashboardRefresh);
});
</script>

<style scoped>
.dashboard {
  --hl: var(--m-hl);
  --hl-soft: var(--m-hl-soft);
  --hl-mid: var(--m-hl-mid);
  --hl-line: var(--m-hl-line);
  --card: var(--m-card);
  --line: var(--m-line);
  --line2: var(--m-line-2);
  --r: var(--app-border-radius, 18px);
  --title: var(--m-title);
  --text: var(--m-text);
  --text2: var(--m-text-2);
  --text3: var(--m-text-3);
  --surface: var(--m-surface);
  --surface-hover: var(--m-surface-2);
  --green: var(--m-green);
  --amber: var(--m-amber);
  --red: var(--m-red);
  --peach: var(--m-hl);
  --ease: cubic-bezier(0.22, 1, 0.36, 1);

  min-height: calc(100vh - 72px);
  color: var(--text);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
  overflow-x: clip;
}

.dashboard *, .dashboard *::before, .dashboard *::after { box-sizing: border-box; }
.dashboard button { font: inherit; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.wrap {
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  padding: 28px 32px 72px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 18px; align-items: stretch; }
.c7 { grid-column: span 7; }
.c5 { grid-column: span 5; }

.card {
  position: relative;
  min-width: 0;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
}

.panel { padding: 24px; display: flex; flex-direction: column; }
.panel-head {
  margin-bottom: 16px;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.panel-head h2 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.3125rem; font-weight: 600; letter-spacing: 0.2px; }
.sub { margin: 4px 0 0; color: var(--text3); font-size: 0.7812rem; }

.reveal { animation: rise 0.7s var(--ease) both; animation-delay: calc(var(--i, 0) * 70ms); }
@keyframes rise { from { opacity: 0; transform: translateY(22px) scale(0.985); } to { opacity: 1; transform: none; } }
@keyframes pop { from { opacity: 0; transform: scale(0.6); } to { opacity: 1; transform: none; } }
@keyframes slide-in { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: none; } }
@keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
@keyframes pulse-dot { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, currentColor 45%, transparent); } 50% { box-shadow: 0 0 0 6px transparent; } }
@keyframes pulse-ring { 0% { transform: scale(1); opacity: 0.9; } 100% { transform: scale(1.3); opacity: 0; } }
@keyframes flame { 0%, 100% { transform: scale(1) rotate(-2deg); } 50% { transform: scale(1.14) rotate(2deg); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes sweep { to { transform: rotate(360deg); } }
@keyframes halo { 0%, 100% { opacity: 0.55; transform: scale(1); } 50% { opacity: 0.1; transform: scale(1.7); } }
@keyframes loader { 0% { transform: translateX(-100%); } 100% { transform: translateX(260%); } }

.top-loader { position: sticky; top: var(--nav-height, 72px); z-index: 20; height: 3px; overflow: hidden; background: var(--hl-soft); }
.top-loader::after { content: ''; display: block; width: 40%; height: 100%; background: var(--hl); border-radius: 999px; animation: loader 1.1s ease-in-out infinite; }
.is-loading .hero-copy h1 {
  color: transparent !important;
  background: linear-gradient(90deg, var(--surface) 25%, var(--surface-hover) 50%, var(--surface) 75%) 0 0 / 200% 100%;
  border-radius: 8px;
  animation: shimmer 1.4s linear infinite;
}

.chip {
  height: 32px; padding: 0 13px; display: inline-flex; align-items: center; gap: 8px;
  color: var(--text2); background: var(--surface); border: 1px solid var(--line2); border-radius: 999px;
  font-size: 0.8rem; font-weight: 700; white-space: nowrap;
}
.chip svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.chip b { color: var(--title); font-weight: 800; }
.chip-hl { color: var(--hl); background: var(--hl-soft); border-color: var(--hl-line); }
.chip-amber { color: var(--amber); background: color-mix(in srgb, var(--m-amber) 7%, transparent); border-color: color-mix(in srgb, var(--m-amber) 28%, transparent); }
.chip-peach { color: var(--peach); background: color-mix(in srgb, var(--m-hl) 7%, transparent); border-color: color-mix(in srgb, var(--m-hl) 28%, transparent); }
.chip.active { color: var(--green); background: color-mix(in srgb, var(--m-green) 10%, transparent); border-color: color-mix(in srgb, var(--m-green) 32%, transparent); }
.chip.pending { color: var(--amber); background: color-mix(in srgb, var(--m-amber) 10%, transparent); border-color: color-mix(in srgb, var(--m-amber) 32%, transparent); }
.chip.blocked { color: var(--red); background: color-mix(in srgb, var(--m-red) 10%, transparent); border-color: color-mix(in srgb, var(--m-red) 32%, transparent); }
.dot-live { width: 8px; height: 8px; flex: none; border-radius: 50%; background: currentColor; animation: pulse-dot 2s ease-out infinite; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }

.btn {
  height: 44px; padding: 0 18px; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  border-radius: calc(var(--r) * 0.7); font-size: 0.8125rem; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer;
  transition: transform 0.25s var(--ease), filter 0.2s ease, background 0.2s ease;
}
.btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.btn:active { transform: scale(0.97); }
.btn-primary { color: var(--color-texto-botones, #0a0a0a); background: var(--color-botones, var(--hl)); border: 0; }
.btn-primary:hover { filter: brightness(1.12); transform: translateY(-1px); }
.btn-ghost { color: var(--title); background: var(--surface); border: 1px solid var(--line2); }
.btn-ghost:hover { background: var(--surface-hover); transform: translateY(-1px); }

button.link-btn:not(#ff) {
  padding: 7px 14px; color: var(--hl); font-size: 0.8rem; font-weight: 700; cursor: pointer;
  background: var(--hl-soft); border: 1px solid transparent; border-radius: 999px; white-space: nowrap;
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}
.link-btn:hover { background: var(--hl-mid); border-color: var(--hl-line); transform: translateX(2px); }
:is(button, a, select):focus-visible { outline: 2px solid var(--hl); outline-offset: 2px; }

.alert a { margin-left: auto; color: inherit; font-weight: 700; white-space: nowrap; }
.alert {
  padding: 12px 16px; display: flex; align-items: center; gap: 12px; color: var(--red);
  background: color-mix(in srgb, var(--m-red) 8%, transparent); border: 1px solid color-mix(in srgb, var(--m-red) 30%, transparent); border-radius: var(--r); font-size: 0.8438rem;
}
.alert svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.alert span { flex: 1; min-width: 0; color: var(--text); }
.alert button { padding: 7px 14px; color: var(--red); cursor: pointer; background: transparent; border: 1px solid currentColor; border-radius: 999px; font-size: 0.8rem; font-weight: 700; }

.hero-acciones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.hero-member { position: relative; isolation: isolate; }
.hero-member::before, .hero-member::after { content: ''; position: absolute; z-index: -1; width: 420px; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--m-hl) 30%, transparent), transparent); animation: deriva 15s ease-in-out infinite alternate; pointer-events: none; }
.hero-member::before { right: -60px; bottom: -260px; }
.hero-member::after { left: -140px; top: -260px; background: radial-gradient(closest-side, color-mix(in srgb, var(--ui-primary) 38%, transparent), transparent); animation-duration: 20s; animation-direction: alternate-reverse; }
@keyframes deriva { from { transform: translate(-60px, 10px) scale(0.9); } to { transform: translate(60px, -26px) scale(1.15); } }
.hero-member {
  padding: 26px 30px; display: flex; align-items: center; gap: 26px; overflow: hidden;
  background: radial-gradient(520px 260px at 100% 0%, var(--hl-mid), transparent 70%), var(--card);
}
/* Con su portada: la foto asoma a la derecha y el texto queda sobre fondo liso. */
.hero-member.con-portada { background: linear-gradient(100deg, var(--card) 38%, color-mix(in srgb, var(--card) 74%, transparent) 68%, color-mix(in srgb, var(--card) 30%, transparent)), var(--portada) center / cover no-repeat, var(--card); }
.hero-member.con-portada::before, .hero-member.con-portada::after { content: none; }
.avatar-wrap { position: relative; flex: none; width: 132px; height: 132px; }
.avatar-glow {
  position: absolute; inset: -4px; border-radius: 50%;
  background: conic-gradient(from 0deg, var(--hl), transparent 35%, var(--hl) 70%, transparent);
  filter: blur(1px); animation: spin 6s linear infinite; opacity: 0.85;
}
.avatar { position: absolute; inset: 0; padding: 4px; background: var(--card); border-radius: 50%; }
.avatar img { width: 100%; height: 100%; display: block; object-fit: cover; background: color-mix(in srgb, var(--m-bg) 55%, #000); border-radius: 50%; }
.avatar-fallback { display: grid; place-items: center; width: 100%; height: 100%; color: var(--hl); background: var(--hl-soft); border-radius: 50%; font-family: var(--ff-font-heading); font-size: 2.2rem; font-weight: 700; }
.hero-copy { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.eyebrow { color: var(--hl); font-size: 0.95rem; font-weight: 600; }
.hero-copy h1 { font-family: var(--ff-font-heading); font-size: var(--m-title-size); font-weight: 600; line-height: 1.08; margin: 0; color: var(--title);      overflow-wrap: anywhere; }
.hero-meta { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 10px; }

.hero-gym { padding: 22px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; overflow: hidden; }
.hero-gym.has-cover { background: linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, var(--m-bg) 55%, #000) 55%, transparent), color-mix(in srgb, color-mix(in srgb, var(--m-bg) 55%, #000) 88%, transparent)), var(--cover) center / cover no-repeat, var(--card); }
.gym-head { display: flex; align-items: center; gap: 14px; }
.gym-logo { width: 68px; height: 68px; flex: none; overflow: hidden; background: color-mix(in srgb, var(--m-bg) 55%, #000); border: 1px solid var(--line2); border-radius: calc(var(--r) * 0.8); }
.gym-logo img { width: 100%; height: 100%; display: block; object-fit: cover; }
.gym-title { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.gym-title small { color: var(--text3); font-size: 0.8rem; font-weight: 600; }
.gym-title strong { color: var(--title); font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; line-height: 1.15; overflow-wrap: anywhere; }
.gym-title span { color: var(--text2); font-size: 0.8125rem; }
.gym-foot { padding-top: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid color-mix(in srgb, var(--m-title) 12%, transparent); }
.gym-hours { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.gym-hours small { color: var(--text3); font-size: 0.8rem; font-weight: 600; }
.gym-hours strong { color: var(--title); font-family: var(--ff-font-heading); font-size: 1.3125rem; font-weight: 600; }

.progress { margin-bottom: 18px; }
.progress-label { margin-bottom: 7px; display: flex; justify-content: space-between; color: var(--text2); font-size: 0.8rem; font-weight: 600; }
.progress-label b { color: var(--green); }
.track { height: 7px; overflow: hidden; background: color-mix(in srgb, var(--m-title) 7%, transparent); border-radius: 999px; }
.track i { display: block; height: 100%; background: var(--green); border-radius: 999px; transition: width 1s var(--ease); }

.weekdays { margin-bottom: 8px; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; text-align: center; color: var(--text3); font-size: 0.8rem; font-weight: 600; }
.days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.slot { position: relative; display: flex; justify-content: center; animation: pop 0.5s var(--ease) both; animation-delay: calc(0.3s + var(--d, 0) * 16ms); }


.day { position: relative; width: 100%; aspect-ratio: 1; max-height: 84px; display: grid; place-items: center; border-radius: 12px; color: var(--text3); font-size: 0.95rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.day-n { position: relative; z-index: 1; }

.day.futuro { opacity: 0.55; }
.day.asistio { color: var(--title); background: color-mix(in srgb, var(--m-green) 24%, transparent); }
.day.cerrado { background: color-mix(in srgb, var(--m-neutral) 12%, transparent); }
.day.falto { color: var(--text2); background: color-mix(in srgb, var(--m-red) 14%, transparent); }
.day.es-hoy { color: var(--title); box-shadow: inset 0 0 0 2px var(--hl); }

.day-badge { position: absolute; right: 3px; bottom: 3px; width: 15px; height: 15px; display: grid; place-items: center; }
.day-badge.ok { color: var(--m-green); }
.day-badge.rest { color: var(--text3); }
.day-badge.bad { color: var(--m-red); }
.day-badge svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }

.legend { margin-top: auto; padding-top: 18px; display: flex; flex-wrap: wrap; gap: 8px 18px; }
.legend-item { display: inline-flex; align-items: center; gap: 7px; color: var(--text2); font-size: 0.86rem; }
.legend-item b { color: var(--title); font-weight: 800; }
.dot { width: 8px; height: 8px; flex: none; border-radius: 50%; }
.dot.ok { background: var(--m-green); }
.dot.rest { background: color-mix(in srgb, var(--m-neutral) 42%, transparent); border: 1.5px solid color-mix(in srgb, var(--m-neutral) 65%, transparent); }
.dot.bad { background: var(--m-red); }
.dot.now { background: var(--m-amber); }

.streak { background: radial-gradient(420px 240px at 0% 0%, var(--hl-soft), transparent 70%), var(--card); gap: 0; }
.streak .panel-head { margin-bottom: 14px; }
.streak-num { display: flex; align-items: baseline; gap: 6px; margin: 0; color: var(--text2); font-size: 0.92rem; }
.streak-num strong { color: var(--title); font-family: var(--ff-font-heading); font-size: 2.2rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.streak-num svg { align-self: center; width: 24px; height: 24px; fill: var(--m-amber); stroke: var(--m-orange); stroke-width: 1.3; stroke-linejoin: round; }
.banner { margin-bottom: 8px; padding: 12px 14px; display: flex; align-items: center; gap: 12px; background: var(--surface); border-radius: calc(var(--r) * 0.75); }
.banner div { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.banner strong { color: var(--title); font-size: 0.8125rem; }
.banner small { color: var(--text3); font-size: 0.8rem; }
.streak-dot { width: 9px; height: 9px; flex: none; color: var(--amber); background: currentColor; border-radius: 50%; animation: pulse-dot 2s ease-out infinite; }
.streak-dot.active { color: var(--m-green); }
.streak-dot.rest { color: color-mix(in srgb, var(--m-neutral) 65%, #fff); animation: none; }
.pet { flex: 1; min-height: clamp(300px, 46vh, 400px); padding: 8px 0; display: flex; flex-direction: column; justify-content: center; }

.account-body { margin-bottom: 20px; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 26px; }

.dashboard .time-ring,
.dashboard .time-ring svg {
  border: 0; outline: 0; background: none; box-shadow: none; padding: 0; border-radius: 0;
  -webkit-tap-highlight-color: transparent;
}
.time-ring { position: relative; width: 156px; height: 156px; flex: none; }
.time-ring svg { width: 100%; height: 100%; display: block; overflow: visible; transform: rotate(-90deg); }
.time-ring circle { fill: none; }
.tr-ticks { stroke: color-mix(in srgb, var(--m-title) 14%, transparent); stroke-width: 3; }
.tr-bg { stroke: color-mix(in srgb, var(--m-title) 7%, transparent); stroke-width: 9; }
.tr-fg {
  stroke-width: 9; stroke-linecap: round;
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--ring, var(--hl)) 55%, transparent));
  transition: stroke-dasharray 1.8s var(--ease);
}
.tr-sweep {
  stroke: var(--ring, var(--hl)); stroke-width: 3; stroke-linecap: round; opacity: 0.55;
  transform-origin: 60px 60px; transform-box: view-box; animation: sweep 6s linear infinite;
}
.tr-head { transform-origin: 60px 60px; transform-box: view-box; transition: transform 1.8s var(--ease); }
.tr-dot { fill: #fff; filter: drop-shadow(0 0 5px var(--ring, var(--hl))); }
.tr-halo { fill: var(--ring, var(--hl)); transform-origin: 108px 60px; transform-box: view-box; animation: halo 2s ease-in-out infinite; }
.tr-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
.tr-center strong { color: var(--title); font-family: var(--ff-font-heading); font-size: 2.625rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.tr-center small { color: var(--text3); font-size: 0.8rem; font-weight: 600; }

.info-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 10px; }
.info-list li { padding: 11px 14px; display: flex; align-items: center; gap: 13px; background: var(--surface); border-radius: calc(var(--r) * 0.7); }
.ico { width: 38px; height: 38px; flex: none; display: grid; place-items: center; color: var(--hl); background: var(--hl-soft); border-radius: calc(var(--r) * 0.6); }
.ico svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.copy { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.copy small { color: var(--text3); font-size: 0.8rem; font-weight: 600; }
.copy strong { color: var(--title); font-size: 0.875rem; overflow-wrap: anywhere; }
.actions { margin-top: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

.empty { flex: 1; min-height: 140px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--text3); text-align: center; }
.empty svg { width: 38px; height: 38px; fill: none; stroke: var(--hl); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; opacity: 0.6; }
.empty p { margin: 0; font-size: 0.8438rem; }

.exercises { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; }
.exercises li { min-height: 56px; display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; align-items: center; gap: 14px; border-top: 1px solid var(--line); animation: slide-in 0.5s var(--ease) both; animation-delay: calc(var(--d, 0) * 60ms); }
.exercises li:first-child { border-top: 0; }
.ex-i { width: 34px; height: 34px; display: grid; place-items: center; color: var(--hl); background: var(--hl-soft); border-radius: 10px; font-family: var(--ff-font-heading); font-size: 0.9375rem; }
.ex-name { overflow: hidden; color: var(--title); font-size: 0.875rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.ex-sets { padding: 5px 11px; color: var(--text2); background: var(--surface); border: 1px solid var(--line); border-radius: 999px; font-size: 0.8rem; font-weight: 700; white-space: nowrap; }

.activities { display: flex; flex-direction: column; }
.activity { min-height: 72px; display: grid; grid-template-columns: 52px minmax(0, 1fr) auto; align-items: center; gap: 14px; border-top: 1px solid var(--line); animation: slide-in 0.5s var(--ease) both; animation-delay: calc(var(--d, 0) * 70ms); transition: background 0.2s ease; }
.activity:first-child { border-top: 0; }
.date-box { width: 52px; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--hl-soft); border-radius: calc(var(--r) * 0.7); }
.date-box strong { color: var(--title); font-family: var(--ff-font-heading); font-size: 1.25rem; line-height: 1; }
.date-box span { margin-top: 3px; color: var(--hl); font-size: 0.8rem; font-weight: 800; letter-spacing: 0.6px; }
.activity-info { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.activity-info strong { overflow: hidden; color: var(--title); font-size: 0.9062rem; text-overflow: ellipsis; white-space: nowrap; }
.activity-info span { overflow: hidden; color: var(--text3); font-size: 0.8rem; text-overflow: ellipsis; white-space: nowrap; }
.tag { padding: 5px 12px; color: var(--text2); background: var(--surface); border: 1px solid var(--line); border-radius: 999px; font-size: 0.8rem; font-weight: 700; white-space: nowrap; }
.tag.booked { color: var(--green); background: color-mix(in srgb, var(--m-green) 10%, transparent); border-color: color-mix(in srgb, var(--m-green) 28%, transparent); }

.quick-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.quick {
  min-height: 74px; padding: 12px 14px; display: flex; align-items: center; gap: 12px; overflow: hidden;
  color: inherit; text-align: left; cursor: pointer; background: var(--surface); border: 1px solid var(--line); border-radius: calc(var(--r) * 0.8);
  animation: pop 0.5s var(--ease) both; animation-delay: calc(0.5s + var(--d, 0) * 60ms);
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.3s var(--ease);
}
.quick:hover { border-color: var(--hl-line); background: var(--hl-soft); }
.quick:active { transform: scale(0.97); }
.quick-ico { width: 42px; height: 42px; flex: none; display: grid; place-items: center; color: var(--hl); background: var(--hl-soft); border-radius: calc(var(--r) * 0.65); transition: background 0.2s ease, color 0.2s ease, transform 0.3s var(--ease); }
.quick:hover .quick-ico { color: var(--color-texto-botones, #0a0a0a); background: var(--hl); }
.quick-ico svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.quick-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.quick-copy strong {  color: var(--title); font-size: 0.8125rem; line-height: 1.25; }
.quick-copy small {  color: var(--text3); font-size: 0.8rem;   }

@media (max-width: 1100px) {
  .c7, .c5 { grid-column: span 12; }
}

@media (max-width: 680px) {
  .wrap { padding: 14px 12px 48px; gap: 12px; }
  .grid { gap: 12px; }

  .hero-member { padding: 18px 16px; gap: 16px; }
  .avatar-wrap { width: 84px; height: 84px; }
  .avatar { padding: 3px; }
  .avatar-fallback { font-size: 1.5rem; }

  .hero-meta { gap: 8px; }
  .chip { height: 30px; padding: 0 11px; font-size: 0.8rem; }

  .hero-gym { padding: 16px; gap: 14px; }
  .gym-head { flex-wrap: wrap; }
  .gym-logo { width: 54px; height: 54px; }
  .gym-title strong { font-size: 1.0625rem; }
  .gym-head .status { order: 3; width: 100%; justify-content: center; height: 34px; }
  .gym-hours strong { font-size: 1.1875rem; }


  .panel { padding: 18px 15px; }
  .panel-head { margin-bottom: 14px; }
  .panel-head h2 { font-size: 1.125rem; }

  .day { border-radius: 10px; font-size: 0.88rem; }
  .day-badge { right: 2px; bottom: 2px; width: 12px; height: 12px; }

  .account-body { grid-template-columns: 1fr; justify-items: center; gap: 18px; }
  .time-ring { width: 140px; height: 140px; }
  .info-list { width: 100%; }

  .quick { min-height: 64px; padding: 10px 12px; gap: 10px; }
  .quick-ico { width: 36px; height: 36px; }
  .quick-copy small { display: none; }

  .activity { grid-template-columns: 46px minmax(0, 1fr) auto; gap: 11px; }
  .date-box { width: 46px; height: 52px; }
  .tag { padding: 4px 9px; }
}

@media (max-width: 420px) {
  .actions { grid-template-columns: 1fr; }
  .gym-foot { flex-direction: column; align-items: stretch; }
  .gym-foot .btn { width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .dashboard *, .dashboard *::before, .dashboard *::after {
    animation-duration: 0.01ms !important;
    animation-delay: 0ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
</style>