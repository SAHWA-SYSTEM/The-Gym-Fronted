<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <FfBitacoraShell
      icono="grafica"
      :eyebrow="$tx('Reportes / Ingresos', 'Reports / Revenue')"
      :titulo="t('incomesTitle')"
      :subtitulo="t('pageSubtitle')"
      :kpis="shellKpis"
      hoja-excel="ingresos"
      :sede-id="sedeId()"
      :cargando="loading && !users.length"
      :error="errorCarga"
      :vacio="!loading && !errorCarga && filteredUsers.length === 0"
      :titulo-vacio="showAllMonths ? t('emptyState') : t('emptyMonthState')"
      @reintentar="obtenerIngresos"
    >
      <template #acciones-cabecera>
        <FfButton v-if="puedeCorteCaja" id="revenue-cash-close" tamano="sm" variante="secundario" @click="activeModal = 'corte-caja'">
          {{ t('cashCloseBtn') }}
        </FfButton>
        <FfButton tamano="sm" @click="activeModal = 'ganancias'">
          {{ t('viewAnalysis') }}
        </FfButton>
      </template>

      <template #filtros>
        <FfField
          v-model="selectedMembership"
          as="select"
          :label="t('colType')"
          :options="[
            { value: '', label: t('membershipAll') },
            { value: 'Mensual', label: t('monthly') },
            { value: 'Quincenal', label: t('fortnightly') },
            { value: 'Semanal', label: t('weekly') },
            { value: 'Diario', label: t('daily') },
            { value: 'Promocion', label: t('promotion') },
          ]"
        />
        <FfField
          v-model="searchQuery"
          type="search"
          :label="$tx('Buscar', 'Search')"
          :placeholder="t('searchPlaceholder')"
        />
        <FfButton
          v-if="selectedMembership || searchQuery"
          variante="fantasma"
          tamano="sm"
          @click="selectedMembership = ''; searchQuery = ''"
        >
          {{ $tx('Limpiar', 'Clear') }}
        </FfButton>
      </template>

      <template #subbarra>
        <section class="month-bar" :aria-label="t('monthKicker')">
          <div class="month-label">
            <span class="month-kicker">{{ t('monthKicker') }}</span>
            <span class="month-name">{{ showAllMonths ? t('allMonthsLabel') : monthLabel }}</span>
            <span class="month-range">{{ showAllMonths ? t('allMonthsRange') : rangeLabel }}</span>
          </div>
          <div class="month-controls">
            <div class="month-nav">
              <button class="nav-btn" type="button" :aria-label="t('prevMonth')" @click="shiftMonth(-1)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <button class="nav-btn nav-today" type="button" :disabled="!showAllMonths && isCurrentMonth" @click="goToday">{{ t('thisMonth') }}</button>
              <button class="nav-btn" type="button" :aria-label="t('nextMonth')" :disabled="showAllMonths || isCurrentMonth" @click="shiftMonth(1)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
              <button class="nav-btn nav-all" :class="{ active: showAllMonths }" type="button" @click="toggleAllMonths">{{ t('allMonthsBtn') }}</button>
            </div>
            <label class="month-picker">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              <input type="month" :value="monthValue" :max="maxMonthValue" :aria-label="t('pickMonth')" @change="pickMonth">
            </label>
          </div>
        </section>
      </template>

      <template #vacio-acciones>
        <FfButton
          v-if="selectedMembership || searchQuery"
          variante="secundario"
          tamano="sm"
          @click="selectedMembership = ''; searchQuery = ''"
        >
          {{ $tx('Limpiar filtros', 'Clear filters') }}
        </FfButton>
      </template>

      <!-- Paginación arriba de la tabla -->
      <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="filteredUsers.length" :lang="currentLang" />
      <div class="table-container desktop-only" :id="!isMobile ? 'tutorial-step-1' : undefined">
        <table class="user-table">
          <thead>
            <tr>
              <th>{{ t('colPhoto') }}</th>
              <th>{{ t('colName') }}</th>
              <th>{{ t('colEmail') }}</th>
              <th>{{ t('colType') }}</th>
              <th>{{ t('colPaymentDate') }}</th>
              <th>{{ t('colExpiration') }}</th>
              <th>{{ t('colMembership') }}</th>
              <th class="th-right">{{ t('colAmount') }}</th>
              <th v-if="cfdiActivo" class="th-right">{{ $tx('Factura', 'Invoice') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in pagedUsers" :key="user.id">
              <td><div class="avatar-small" :style="avatarStyle(user.id)"><img v-if="user.photo" :src="user.photo" :alt="user.name" @error="user.photo = null" />{{ user.photo ? '' : getInitials(user.name) }}</div></td>
              <td class="text-bold">{{ user.name }}</td>
              <td class="text-muted">{{ user.email }}</td>
              <td class="nowrap"><span class="type-chip" :class="getPeriodClass(user.mensualidad)">{{ typeLabel(user.mensualidad) }}</span></td>
              <td class="text-muted nowrap">{{ user.paymentDate }}</td>
              <td class="text-muted nowrap">{{ user.expirationDate }}</td>
              <td class="nowrap"><span :class="['status-badge2', getMembershipClass(user.membership)]">{{ user.membership }}</span></td>
              <td class="td-right nowrap"><span class="status-badge income">{{ user.amount }}</span></td>
              <td v-if="cfdiActivo" class="td-right nowrap"><FfButton tamano="sm" variante="secundario" :aria-label="$tx('Factura del pago de', 'Invoice for the payment of') + ' ' + user.name" @click="abrirFactura(user)">{{ $tx('Factura', 'Invoice') }}</FfButton></td>
            </tr>
          </tbody>
        </table>
        <div class="table-footer">{{ filteredUsers.length }} {{ t('resultsLabel') }}</div>
      </div>

      <div class="mobile-only">
        <div
          v-for="(user, index) in pagedUsers"
          :key="user.id"
          class="user-card"
          :id="isMobile && index === 0 ? 'tutorial-step-1' : undefined"
        >
          <div class="card-top-section">
            <div class="avatar-small" :style="avatarStyle(user.id)"><img v-if="user.photo" :src="user.photo" :alt="user.name" @error="user.photo = null" />{{ user.photo ? '' : getInitials(user.name) }}</div>
            <div class="card-user-titles">
              <div class="text-bold name-text">{{ user.name }}</div>
              <div class="badges-row">
                <span :class="['status-badge2', getMembershipClass(user.membership)]">{{ user.membership }}</span>
                <span class="type-chip" :class="getPeriodClass(user.mensualidad)">{{ typeLabel(user.mensualidad) }}</span>
              </div>
            </div>
            <span class="status-badge income">{{ user.amount }}</span>
          </div>
          <div class="card-meta">
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg><FfCorreo class="email-text" :valor="user.email" /></span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg><span>{{ t('paidLabel') }}: {{ user.paymentDate }}</span></span>
            <span class="meta-row expiration-warning"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg><span class="vence-label">{{ t('expiresLabel') }}:</span> {{ user.expirationDate }}</span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg><span class="phone-text">{{ user.phone }}</span></span>
          </div>
          <FfButton v-if="cfdiActivo" tamano="sm" variante="secundario" bloque @click="abrirFactura(user)">{{ $tx('Factura CFDI', 'CFDI invoice') }}</FfButton>
        </div>
      </div>
    </FfBitacoraShell>

    <FfDialogo v-if="showDelete" :titulo="t('deleteTitle')" ancho="sm" @cerrar="showDelete = false">
      <p>{{ t('deleteMsgPre') }} <strong>{{ selectedUser?.name }}</strong> {{ t('deleteMsgPost') }}</p>
      <template #pie>
        <FfButton variante="secundario" @click="showDelete = false">{{ t('cancelBtn') }}</FfButton>
        <FfButton variante="peligro" @click="showDelete = false">{{ t('confirmBtn') }}</FfButton>
      </template>
    </FfDialogo>

    <FacturaPagoModal
      v-if="pagoFactura"
      :pago="pagoFactura"
      :lang="currentLang"
      :puede-cancelar="puedeCancelarFactura"
      :get-token="obtenerToken"
      @close="pagoFactura = null"
      @notify="(msg: string, type: 'success' | 'error') => toastRef?.notify?.(msg, type)"
    />
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'ganancias'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <Ganancias :users="filteredUsers" :pagos="pagosFiltrados" @close="activeModal = null" />
      </div>
    </transition></Teleport>
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'corte-caja'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <CashClose
          :sede-id="sedeId()"
          :token="obtenerToken()"
          :api-base="API"
          :lang="currentLang"
          @close="activeModal = null"
          @closed="obtenerIngresos"
          @notify="(msg: string, type: string) => toastRef?.notify?.(msg, type as 'success' | 'error')"
        />
      </div>
    </transition></Teleport>
  </component>
</template>

<script setup lang="ts">
import { textoSeguro } from '@/utils/erroresApi';
import AppPagination from '@/components/ui/AppPagination.vue';
import { DEFAULT_PAGE_SIZE } from '@/composables/usePagination';
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import FfBitacoraShell, { type BitacoraKpi } from '@/components/ui/FfBitacoraShell.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfCorreo from '@/components/ui/FfCorreo.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import Ganancias from '@/components/GYM/Extras/Earnings.vue';
import CashClose from '@/components/GYM/Extras/CashClose.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import FacturaPagoModal, { type PagoFacturable } from '@/components/GYM/Facturacion/FacturaPagoModal.vue';
import { apiFetch } from '@/utils/apiCliente';
import { weekRangeMX } from '@/composables/gym/dashboard/dashboardApi';
import type { EstadoFacturacion } from '@/utils/cfdi';

type HeadingRole = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER';

const HEADINGS: Record<HeadingRole, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
};

const route = useRoute();
const roleKey = computed<HeadingRole>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return r === 'GYM_ADMIN' || r === 'GYM_MANAGER' ? r : 'GYM_ACCOUNT';
});
// Corte de caja: Propietario, Admin y Gerente (misma regla que el backend).
const puedeCorteCaja = computed(() => ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER'].includes(roleKey.value));
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
// Facturación CFDI: facturar y descargar XML es de gerencia (los tres roles de esta pantalla); cancelar, solo
// del dueño y Admin (AutorizarRolGym). La columna solo aparece cuando el PAC está configurado.
const puedeCancelarFactura = computed(() => roleKey.value === 'GYM_ACCOUNT' || roleKey.value === 'GYM_ADMIN');
const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

type PagoIngreso = {
  id: number;
  pagoId: number;
  clienteId: number;
  inscripcionId: number;
  name: string;
  email: string;
  phone: string;
  photo: string | null;
  expirationDate: string;
  enrollmentDate: string;
  paymentDate: string;
  paymentISO: string | null;
  membership: string;
  amount: string;
  monto: number;
  mensualidad: string;
  metodoPago: string;
  saldoAPagar: string;
  saldoAFavor: string;
  saldoPendienteNumero: number;
  saldoFavorNumero: number;
  folio: string;
  cantidadMeses: number | null;
  vencimientoISO: string | null;
  nombrePaquete: string | null;
};

type PagoAPI = {
  ID_Pago: number | string;
  ID_Inscripto: number | string;
  ID_Cliente: number | string;
  nombre: string;
  correo: string | null;
  celular: string | null;
  foto_url: string | null;
  fecha_pago: string | null;
  fecha_inscripcion: string | null;
  fecha_vencimiento: string | null;
  plan: string | null;
  periodo: string | null;
  cantidad_meses: number | string | null;
  monto: number | string;
  metodo_pago: string | null;
  folio: string | null;
  saldo_a_pagar: number | string;
  saldo_a_favor: number | string;
};

type PagoConfirmado = {
  id_pago: number;
  id_inscripto: number;
  fecha_pago: string | null;
  monto: number;
  periodo: string | null;
  membresia: string | null;
  tipo_pago: string | null;
};

const pad = (n: number): string => String(n).padStart(2, '0');
const hoyGym = (): { y: number; m: number; d: number } => {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const numero = (tipo: string): number => Number(partes.find(p => p.type === tipo)?.value ?? 0);
  return { y: numero('year'), m: numero('month'), d: numero('day') };
};
const fechaActual = ref(hoyGym());

const viewYear = ref(fechaActual.value.y);
const viewMonth = ref(fechaActual.value.m);
const showAllMonths = ref(false);

const todayKey = computed(() => fechaActual.value.y * 100 + fechaActual.value.m);
const viewKey = computed(() => viewYear.value * 100 + viewMonth.value);
const isCurrentMonth = computed(() => viewKey.value >= todayKey.value);
const monthValue = computed(() => `${viewYear.value}-${pad(viewMonth.value)}`);
const maxMonthValue = computed(() => `${fechaActual.value.y}-${pad(fechaActual.value.m)}`);
const daysInMonth = computed(() => new Date(Date.UTC(viewYear.value, viewMonth.value, 0)).getUTCDate());
const locale = computed(() => (currentLang.value === 'en' ? 'en-US' : 'es-MX'));
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const monthLabel = computed(() => capitalize(new Intl.DateTimeFormat(locale.value, {
  month: 'long', year: 'numeric', timeZone: 'UTC'
}).format(Date.UTC(viewYear.value, viewMonth.value - 1, 1))));
const rangeLabel = computed(() => {
  const short = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' })
    .format(Date.UTC(viewYear.value, viewMonth.value - 1, 1)).replace('.', '').toUpperCase();
  return `1 ${short} — ${daysInMonth.value} ${short}`;
});

const shiftMonth = (delta: number): void => {
  showAllMonths.value = false;
  let y = viewYear.value;
  let m = viewMonth.value + delta;
  if (m < 1) { m = 12; y--; }
  if (m > 12) { m = 1; y++; }
  if (y * 100 + m > todayKey.value) return;
  viewYear.value = y;
  viewMonth.value = m;
};
const goToday = (): void => {
  showAllMonths.value = false;
  fechaActual.value = hoyGym();
  viewYear.value = fechaActual.value.y;
  viewMonth.value = fechaActual.value.m;
};
const toggleAllMonths = (): void => {
  showAllMonths.value = !showAllMonths.value;
};
const pickMonth = (event: Event): void => {
  const match = /^(\d{4})-(\d{2})$/.exec((event.target as HTMLInputElement).value);
  if (!match?.[1] || !match[2]) return;
  const y = Number(match[1]);
  const m = Number(match[2]);
  showAllMonths.value = false;
  if (y * 100 + m > todayKey.value) { goToday(); return; }
  viewYear.value = y;
  viewMonth.value = m;
};

const etiquetaMembresia = (periodo: string | null, vencimiento: string | null, monto: number, plan: string | null): string => {
  if (!['mensual', 'promocion'].includes(String(periodo || '').toLowerCase())) return plan || periodo || '—';
  if (!(monto > 0)) return 'Pendiente';
  const fecha = /^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(String(vencimiento || ''));
  if (!fecha?.[1] || !fecha[2] || !fecha[3]) return 'Sin vencimiento';
  const y = Number(fecha[1]), m = Number(fecha[2]), d = Number(fecha[3]);
  const verificacion = new Date(Date.UTC(y, m - 1, d));
  if (verificacion.getUTCFullYear() !== y || verificacion.getUTCMonth() !== m - 1 || verificacion.getUTCDate() !== d) return 'Sin vencimiento';
  const hoy = fechaActual.value;
  if (y < hoy.y || (y === hoy.y && (m < hoy.m || (m === hoy.m && d < hoy.d)))) return 'Vencida';
  const meses = Math.max(1, (y - hoy.y) * 12 + (m - hoy.m));
  return `${meses} ${meses === 1 ? 'Mes' : 'Meses'}`;
};

const activeModal = ref<string | null>(null);
const showDelete = ref(false);
const selectedUser = ref<PagoIngreso | null>(null);
const selectedMembership = ref('');
const searchQuery = ref('');
const toastRef = ref<InstanceType<typeof NotificationSystem> | null>(null);
const loading = ref(false);
const errorCarga = ref('');
const users = ref<PagoIngreso[]>([]);
const pagosConfirmados = ref<PagoConfirmado[]>([]);
const resumenApi = ref<{ ingresos_dia?: number; ingresos_semana?: number; ingresos_mes?: number } | null>(null);
let requestId = 0;

const langData = {
  es: {
    incomesTitle: 'Ingresos', pageSubtitle: 'Consulta los ingresos de tu sucursal separados mes por mes.',
    membershipAll: 'Todos los tipos', monthly: 'Mensual', fortnightly: 'Quincenal', weekly: 'Semanal',
    daily: 'Diario', promotion: 'Promoción', analysisLabel: 'Análisis', viewAnalysis: 'Ver desglose', cashCloseLabel: 'Caja', cashCloseBtn: 'Corte de caja',
    searchPlaceholder: 'Buscar cliente, folio o pago...', colPhoto: 'Foto', colName: 'Nombre',
    colEmail: 'Correo', colType: 'Pago', colExpiration: 'Fecha a Vencer', colMembership: 'Membresía',
    colAmount: 'Monto', colPaymentDate: 'Fecha de pago', colEnrollmentDate: 'Inscripción',
    colDue: 'Saldo a pagar', colCredit: 'Saldo a favor', colMethod: 'Método',
    expiresLabel: 'Vence', paidLabel: 'Pago', enrolledLabel: 'Inscripción', dueLabel: 'Debe', creditLabel: 'A favor',
    emptyState: 'No hay clientes registrados con estos filtros.',
    emptyMonthState: 'No hay ingresos registrados en este mes.',
    resultsLabel: 'registros',
    pagination: 'Paginación', prevPage: 'Página anterior', nextPage: 'Página siguiente',
    statTotal: 'Ingresos del periodo', statMembers: 'Miembros con pago', statAverage: 'Promedio por miembro',
    statHighest: 'Ingreso mayor', deleteTitle: '¿Eliminar usuario?',
    deleteMsgPre: '¿Deseas eliminar a', deleteMsgPost: 'temporalmente?', cancelBtn: 'Cancelar', confirmBtn: 'Confirmar',
    loading: 'Cargando clientes y pagos registrados...', retry: 'Reintentar',
    monthKicker: 'Periodo de ingresos', thisMonth: 'Este mes', allMonthsBtn: 'Todos',
    allMonthsLabel: 'Historial completo', allMonthsRange: 'TODOS LOS MESES REGISTRADOS',
    prevMonth: 'Mes anterior', nextMonth: 'Mes siguiente', pickMonth: 'Elegir mes',
    archivedMember: 'Cliente archivado',
    liveSummaryLabel: 'Resumen de ingresos por periodo',
    incomeDay: 'Ingresos hoy', incomeWeek: 'Esta semana', incomeMonth: 'Este mes', paymentsShort: 'pagos'
  },
  en: {
    incomesTitle: 'Income', pageSubtitle: 'Review your branch income separated month by month.',
    membershipAll: 'All types', monthly: 'Monthly', fortnightly: 'Fortnightly', weekly: 'Weekly',
    daily: 'Daily', promotion: 'Promotion', analysisLabel: 'Analysis', viewAnalysis: 'View breakdown', cashCloseLabel: 'Drawer', cashCloseBtn: 'Cash close',
    searchPlaceholder: 'Search client, reference or payment...', colPhoto: 'Photo', colName: 'Name',
    colEmail: 'Email', colType: 'Payment', colExpiration: 'Expiration Date', colMembership: 'Membership',
    colAmount: 'Amount', colPaymentDate: 'Payment date', colEnrollmentDate: 'Enrollment',
    colDue: 'Balance due', colCredit: 'Credit balance', colMethod: 'Method',
    expiresLabel: 'Expires', paidLabel: 'Paid', enrolledLabel: 'Enrollment', dueLabel: 'Due', creditLabel: 'Credit',
    emptyState: 'No registered members match the filters.',
    emptyMonthState: 'No income recorded in this month.',
    resultsLabel: 'records',
    pagination: 'Pagination', prevPage: 'Previous', nextPage: 'Next',
    statTotal: 'Period income', statMembers: 'Paying members', statAverage: 'Average per member',
    statHighest: 'Highest income', deleteTitle: 'Delete user?',
    deleteMsgPre: 'Do you want to temporarily delete', deleteMsgPost: '?', cancelBtn: 'Cancel', confirmBtn: 'Confirm',
    loading: 'Loading registered members and payments...', retry: 'Retry',
    monthKicker: 'Income period', thisMonth: 'This month', allMonthsBtn: 'All',
    allMonthsLabel: 'Full history', allMonthsRange: 'ALL RECORDED MONTHS',
    prevMonth: 'Previous month', nextMonth: 'Next month', pickMonth: 'Pick month',
    archivedMember: 'Archived member',
    liveSummaryLabel: 'Income summary by period',
    incomeDay: 'Today', incomeWeek: 'This week', incomeMonth: 'This month', paymentsShort: 'payments'
  }
} as const;

const t = (key: keyof typeof langData.es): string =>
  (currentLang.value === 'en' ? langData.en[key] : langData.es[key]) || langData.es[key] || key;

const typeLabel = (periodo: string): string => ({
  Mensual: t('monthly'), Quincenal: t('fortnightly'), Semanal: t('weekly'),
  Diario: t('daily'), Promocion: t('promotion')
} as Record<string, string>)[periodo] || periodo || '—';

const getPeriodClass = (periodo: string): string => ({
  Mensual: 'type-mensual', Quincenal: 'type-quincenal', Semanal: 'type-semanal',
  Diario: 'type-diario', Promocion: 'type-promocion'
} as Record<string, string>)[periodo] || '';

const formatCurrency = (value: number): string => new Intl.NumberFormat(
  currentLang.value === 'en' ? 'en-US' : 'es-MX', { style: 'currency', currency: 'MXN' }
).format(Number(value) || 0);

const formatDate = (value: string | null | undefined): string => {
  const raw = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '—';
  const [y, m, d] = raw.split('-');
  return `${d}/${m}/${y}`;
};

const obtenerToken = (): string => {
  for (const store of [sessionStorage, localStorage]) {
    for (const k of ['auth_token', 'token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const v = store.getItem(k);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
    for (const k of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const p = JSON.parse(store.getItem(k) || 'null');
        const v = p?.token || p?.access_token || p?.accessToken;
        if (v) return String(v).replace(/^Bearer\s+/i, '');
      } catch { /* Sin JSON */ }
    }
  }
  return '';
};

const sedeEvento = ref(0);
const sedeId = (): number => {
  if (sedeEvento.value > 0) return sedeEvento.value;
  const q = Number(route.query.sede_id);
  if (Number.isInteger(q) && q > 0) return q;
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id']) {
      const raw = store.getItem(key);
      if (!raw) continue;
      try {
        const o = JSON.parse(raw);
        const v = typeof o === 'object' && o ? (o.ID_Sede ?? o.sede_id ?? o.id ?? o.value) : o;
        const n = Number(v);
        if (Number.isInteger(n) && n > 0) return n;
      } catch { const n = Number(raw); if (Number.isInteger(n) && n > 0) return n; }
    }
  }
  return 1;
};

const normalizarPago = (p: PagoAPI): PagoIngreso => ({
  id: Number(p.ID_Inscripto), pagoId: Number(p.ID_Pago),
  clienteId: Number(p.ID_Cliente), inscripcionId: Number(p.ID_Inscripto),
  name: String(p.nombre || '—'), email: p.correo || '—', phone: p.celular || '—',
  photo: p.foto_url || null,
  enrollmentDate: formatDate(p.fecha_inscripcion),
  paymentDate: formatDate(p.fecha_pago),
  paymentISO: p.fecha_pago ? String(p.fecha_pago).slice(0, 10) : null,
  expirationDate: formatDate(p.fecha_vencimiento),
  membership: etiquetaMembresia(p.periodo, p.fecha_vencimiento, Number(p.monto || 0), p.plan),
  mensualidad: p.periodo || '—',
  cantidadMeses: p.cantidad_meses != null ? Number(p.cantidad_meses) : null,
  vencimientoISO: p.fecha_vencimiento, nombrePaquete: p.plan,
  metodoPago: p.metodo_pago || '—', folio: p.folio || '—',
  monto: Number(p.monto || 0), amount: formatCurrency(Number(p.monto || 0)),
  saldoAPagar: formatCurrency(Number(p.saldo_a_pagar || 0)),
  saldoAFavor: formatCurrency(Number(p.saldo_a_favor || 0)),
  saldoPendienteNumero: Number(p.saldo_a_pagar || 0),
  saldoFavorNumero: Number(p.saldo_a_favor || 0)
});

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const obtenerIngresos = async () => {
  const seq = ++requestId;
  const sede = sedeId();
  const token = obtenerToken();
  if (!sede || !token) {
    users.value = [];
    pagosConfirmados.value = [];
    errorCarga.value = !sede ? 'Selecciona una sucursal.' : 'Inicia sesión nuevamente.';
    loading.value = false;
    return;
  }
  loading.value = true;
  errorCarga.value = '';
  try {
    const respuesta = await fetch(`${API}/api/gym/ingresos?sede_id=${encodeURIComponent(sede)}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }
    });
    const json = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(json.message || `Error HTTP ${respuesta.status}`);
    const pagos: unknown = Array.isArray(json) ? json : (json.inscripciones ?? json.pagos ?? json.data);
    if (!Array.isArray(pagos)) throw new Error('El servidor no devolvió una lista de clientes.');
    if (seq !== requestId) return;
    users.value = (pagos as PagoAPI[]).map(normalizarPago);
    pagosConfirmados.value = Array.isArray(json.pagos_confirmados) ? json.pagos_confirmados : [];
    resumenApi.value = json.resumen && typeof json.resumen === 'object' ? json.resumen : null;
  } catch (e) {
    if (seq !== requestId) return;
    errorCarga.value = textoSeguro(e, 'No se pudieron cargar los ingresos.');
    toastRef.value?.notify?.(errorCarga.value, 'error');
    users.value = [];
    pagosConfirmados.value = [];
    resumenApi.value = null;
  } finally {
    if (seq === requestId) loading.value = false;
  }
};

const cfdiActivo = ref(false);
const pagoFactura = ref<PagoFacturable | null>(null);
const cargarEstadoCfdi = async () => {
  try {
    const e = await apiFetch<EstadoFacturacion>('/api/gym/facturacion/estado', { token: obtenerToken() });
    cfdiActivo.value = !!e.configurado;
  } catch {
    cfdiActivo.value = false; // sin facturación (o backend anterior): la pantalla sigue igual
  }
};
const abrirFactura = (u: PagoIngreso) => {
  pagoFactura.value = { pagoId: u.pagoId, nombre: u.name, monto: u.monto, fecha: u.paymentDate, folio: u.folio };
};

const isMobile = ref(typeof window !== 'undefined' && window.innerWidth <= 900);
const updateWidth = () => { isMobile.value = window.innerWidth <= 900; };
const handleLangChange = (e: Event) => {
  const idioma = (e as CustomEvent<{ idioma?: string }>).detail?.idioma || leerIdiomaRol();
  if (idioma) {
    currentLang.value = idioma;
    users.value = users.value.map(u => ({
      ...u,
      amount: formatCurrency(u.monto),
      saldoAPagar: formatCurrency(u.saldoPendienteNumero),
      saldoAFavor: formatCurrency(u.saldoFavorNumero)
    }));
  }
};
const cambioSede = (event?: Event) => {
  const detail = (event as CustomEvent<Record<string, unknown>> | undefined)?.detail;
  const id = Number(detail?.sede_id ?? detail?.sedeId ?? detail?.selectedSedeId ?? detail?.ID_Sede ?? detail?.id ?? 0);
  sedeEvento.value = Number.isInteger(id) && id > 0 ? id : 0;
  void obtenerIngresos();
};
const actualizarMeses = () => {
  fechaActual.value = hoyGym();
  users.value = users.value.map(u => ({
    ...u,
    membership: etiquetaMembresia(u.mensualidad, u.vencimientoISO, u.monto, u.nombrePaquete)
  }));
};

onMounted(() => {
  currentLang.value = leerIdiomaRol();
  window.addEventListener('focus', actualizarMeses);
  document.addEventListener('visibilitychange', actualizarMeses);
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  window.addEventListener('sahwa:branch-changed', cambioSede);
  window.addEventListener('resize', updateWidth);
  void obtenerIngresos();
  void cargarEstadoCfdi();
});
onUnmounted(() => {
  requestId++;
  window.removeEventListener('focus', actualizarMeses);
  document.removeEventListener('visibilitychange', actualizarMeses);
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  window.removeEventListener('sahwa:branch-changed', cambioSede);
  window.removeEventListener('resize', updateWidth);
});
watch(() => route.query.sede_id, () => { sedeEvento.value = 0; void obtenerIngresos(); });

const pagosDelPeriodo = computed(() => {
  if (showAllMonths.value) return pagosConfirmados.value;
  const key = monthValue.value;
  return pagosConfirmados.value.filter(p => String(p.fecha_pago || '').startsWith(key));
});

const scopedUsers = computed<PagoIngreso[]>(() => {
  if (showAllMonths.value) return users.value;

  const key = monthValue.value;
  if (pagosConfirmados.value.length === 0) {
    return users.value.filter(u => u.paymentISO?.startsWith(key) && u.monto > 0);
  }

  const porInscripcion = new Map<number, { monto: number; fecha: string | null; periodo: string | null; metodo: string | null; plan: string | null }>();
  for (const p of pagosDelPeriodo.value) {
    const id = Number(p.id_inscripto);
    const monto = Number(p.monto || 0);
    if (!id || monto <= 0) continue;
    const prev = porInscripcion.get(id);
    const fecha = p.fecha_pago ? String(p.fecha_pago).slice(0, 10) : null;
    if (!prev) {
      porInscripcion.set(id, { monto, fecha, periodo: p.periodo, metodo: p.tipo_pago, plan: p.membresia });
    } else {
      prev.monto += monto;
      if (fecha && (!prev.fecha || fecha > prev.fecha)) prev.fecha = fecha;
    }
  }

  const encontrados = new Set<number>();
  const lista: PagoIngreso[] = [];

  for (const u of users.value) {
    const resumen = porInscripcion.get(u.inscripcionId);
    if (!resumen) continue;
    encontrados.add(u.inscripcionId);
    lista.push({
      ...u,
      monto: resumen.monto,
      amount: formatCurrency(resumen.monto),
      paymentISO: resumen.fecha,
      paymentDate: formatDate(resumen.fecha)
    });
  }

  for (const [id, resumen] of porInscripcion.entries()) {
    if (encontrados.has(id)) continue;
    lista.push({
      id, pagoId: id, clienteId: id, inscripcionId: id,
      name: `${t('archivedMember')} #${id}`, email: '—', phone: '—', photo: null,
      enrollmentDate: '—', paymentDate: formatDate(resumen.fecha), paymentISO: resumen.fecha,
      expirationDate: '—', membership: resumen.plan || resumen.periodo || '—',
      mensualidad: resumen.periodo || '—', cantidadMeses: null, vencimientoISO: null,
      nombrePaquete: resumen.plan, metodoPago: resumen.metodo || '—', folio: '—',
      monto: resumen.monto, amount: formatCurrency(resumen.monto),
      saldoAPagar: formatCurrency(0), saldoAFavor: formatCurrency(0),
      saldoPendienteNumero: 0, saldoFavorNumero: 0
    });
  }

  return lista;
});

const shellKpis = computed<BitacoraKpi[]>(() => [
  { etiqueta: t('incomeDay'), valor: formatCurrency(resumenPeriodos.value.dia), detalle: `${resumenPeriodos.value.pagosDia} ${t('paymentsShort')}`, tono: 'ok' },
  { etiqueta: t('incomeWeek'), valor: formatCurrency(resumenPeriodos.value.semana), detalle: `${resumenPeriodos.value.pagosSemana} ${t('paymentsShort')}`, tono: 'info' },
  { etiqueta: t('incomeMonth'), valor: formatCurrency(resumenPeriodos.value.mes), detalle: `${resumenPeriodos.value.pagosMes} ${t('paymentsShort')}`, tono: 'accent' },
  ...stats.value.map((s) => ({
    etiqueta: t(s.key),
    valor: s.value,
    tono: (s.tone === 'green' ? 'ok' : s.tone === 'orange' ? 'warn' : s.tone === 'red' ? 'danger' : 'info') as BitacoraKpi['tono'],
  })),
]);

const filteredUsers = computed(() => {
  const term = searchQuery.value.trim().toLocaleLowerCase();
  return scopedUsers.value.filter(p =>
    (!selectedMembership.value || p.mensualidad === selectedMembership.value) &&
    (!term || [
      p.name, p.email, p.phone, p.membership, p.mensualidad, p.metodoPago,
      p.folio, p.paymentDate, p.enrollmentDate, p.expirationDate, p.saldoAPagar, p.saldoAFavor,
      String(p.clienteId), String(p.pagoId)
    ].some(v => String(v).toLocaleLowerCase().includes(term)))
  );
});

const pagosFiltrados = computed(() => {
  const inscripciones = new Map(filteredUsers.value.map(u => [u.inscripcionId, u.membership] as const));
  return pagosDelPeriodo.value
    .filter(p => inscripciones.has(Number(p.id_inscripto)))
    .map(p => ({ ...p, membresia: inscripciones.get(Number(p.id_inscripto)) ?? p.membresia }));
});

const pageSize = ref(DEFAULT_PAGE_SIZE);
const page = ref(1);
const totalPages = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize.value)));
const pagedUsers = computed(() => filteredUsers.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
watch([searchQuery, selectedMembership, monthValue, showAllMonths], () => { page.value = 1; });
watch(totalPages, n => { if (page.value > n) page.value = n; });

const resumenPeriodos = computed(() => {
  const f = fechaActual.value;
  const hoyIso = `${f.y}-${pad(f.m)}-${pad(f.d)}`;
  const mesIso = `${f.y}-${pad(f.m)}`;
  const { start: inicioSemana, end: finSemana } = weekRangeMX(hoyIso);
  let dia = 0;
  let semana = 0;
  let mes = 0;
  let pagosDia = 0;
  let pagosSemana = 0;
  let pagosMes = 0;
  for (const p of pagosConfirmados.value) {
    const fecha = String(p.fecha_pago || '').slice(0, 10);
    const monto = Number(p.monto || 0);
    if (!fecha || monto <= 0) continue;
    if (fecha === hoyIso) { dia += monto; pagosDia++; }
    if (fecha >= inicioSemana && fecha <= finSemana) { semana += monto; pagosSemana++; }
    if (fecha.startsWith(mesIso)) { mes += monto; pagosMes++; }
  }
  const api = resumenApi.value;
  return {
    dia: typeof api?.ingresos_dia === 'number' ? api.ingresos_dia : Math.round(dia * 100) / 100,
    semana: typeof api?.ingresos_semana === 'number' ? api.ingresos_semana : Math.round(semana * 100) / 100,
    mes: typeof api?.ingresos_mes === 'number' ? api.ingresos_mes : Math.round(mes * 100) / 100,
    pagosDia,
    pagosSemana,
    pagosMes,
  };
});

const stats = computed(() => {
  const list = filteredUsers.value;
  const total = list.reduce((sum, p) => sum + p.monto, 0);
  const amounts = list.map(p => p.monto);
  return [
    { key: 'statTotal' as const, value: formatCurrency(total), tone: 'green' },
    { key: 'statMembers' as const, value: String(new Set(list.map(p => p.clienteId)).size), tone: 'total' },
    { key: 'statAverage' as const, value: formatCurrency(list.length ? total / list.length : 0), tone: 'blue' },
    { key: 'statHighest' as const, value: formatCurrency(amounts.length ? Math.max(...amounts) : 0), tone: 'orange' }
  ];
});

const avatarGradients = [
  'linear-gradient(135deg, #6b6b6b, #262626)', 'linear-gradient(135deg, #ea580c, #9a3412)',
  'linear-gradient(135deg, #db2777, #9d174d)', 'linear-gradient(135deg, #dc2626, #7f1d1d)',
  'linear-gradient(135deg, #6b6b6b, #262626)', 'linear-gradient(135deg, #059669, #064e3b)'
];
const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
};
const avatarStyle = (id: number) => ({ backgroundImage: avatarGradients[Math.abs(id) % avatarGradients.length] });
const getMembershipClass = (etiqueta: string): string => {
  if (etiqueta === 'Pendiente') return 'membership-pending';
  const meses = parseInt(etiqueta, 10);
  if (/^\d+ Mes(?:es)?$/.test(etiqueta)) return (['membership-red', 'membership-blue', 'membership-green', 'membership-purple', 'membership-orange', 'membership-pink'] as string[])[(meses - 1) % 6] ?? 'membership-default';
  return ({ Mensual: 'membership-red', Quincenal: 'membership-blue', Semanal: 'membership-purple', Diario: 'membership-orange', Promocion: 'membership-pink' } as Record<string, string>)[etiqueta] || 'membership-default';
};
</script>

<style scoped>
* { box-sizing: border-box; }
.main-content, .modal-wrapper {
  --accent: var(--color-highlight, #d4d4d4);
  --income: var(--ui-success);
  --card-bg: var(--bg-cards, #121416);
  --radius: var(--app-border-radius, 14px);
  --radius-small: 10px;
  --line: color-mix(in srgb, var(--color-texto-general, #94a3b8) 16%, transparent);
  --line-soft: color-mix(in srgb, var(--color-texto-general, #94a3b8) 9%, transparent);
  --muted: color-mix(in srgb, var(--color-texto-general, #94a3b8) 68%, transparent);
}
.main-content {
  width: 100%; max-width: 1500px; margin: 0 auto; padding: 34px 36px 55px;
  color: var(--color-texto-general, #e5e7eb);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
}
.header-section { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 20px; }
.title-wrapper { min-width: 240px; display: flex; flex-direction: column; gap: 6px; }
.main-title { margin: 0; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: clamp(1.9rem, 3vw, 2.55rem); font-weight: 400; line-height: 1; letter-spacing: 0.02em; text-transform: uppercase; }
.title-underline { display: block; width: 58px; height: 3px; margin-top: 2px; border-radius: 999px; background: linear-gradient(90deg, var(--income), transparent); }
.main-subtitle { max-width: 560px; margin: 1px 0 0; color: var(--muted); font-size: 0.82rem; font-weight: 500; line-height: 1.5; }
.actions-bar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
.search-wrapper, .select-wrapper { position: relative; display: flex; align-items: center; }
.search-icon, .select-icon { position: absolute; z-index: 2; left: 14px; color: var(--muted); pointer-events: none; opacity: 0.75; }
.select-arrow { position: absolute; z-index: 2; right: 14px; color: var(--muted); pointer-events: none; opacity: 0.75; }
.search-input, .status-select { height: 44px; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); color: var(--color-texto-general, #ffffff); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500; outline: none; transition: width 0.2s ease, border-color 0.18s ease, box-shadow 0.18s ease; }
.search-input:hover, .status-select:hover { border-color: color-mix(in srgb, var(--color-texto-general, #ffffff) 25%, transparent); }
.search-input:focus, .status-select:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.search-input { width: 240px; padding: 0 38px 0 40px; }
.search-input:focus { width: 270px; }
.search-input::placeholder { color: var(--muted); opacity: 0.68; }
.search-clear { position: absolute; right: 10px; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; border: none; border-radius: 50%; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 10%, transparent); color: var(--muted); cursor: pointer; transition: background 0.15s ease; }
.search-clear:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 20%, transparent); }
.status-select { min-width: 190px; padding: 0 38px 0 40px; appearance: none; -webkit-appearance: none; cursor: pointer; color-scheme: dark; }
.status-select option { background: var(--ui-bg); color: #ffffff; }
/* Tarjetas de acción (Corte de caja / Ver desglose): estilo neutro definido en design/system.css */
.btn-bulk { min-height: 46px; white-space: nowrap; cursor: pointer; }

.period-summary-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
.period-summary-card {
  position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 3px;
  padding: 14px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg);
}
.period-summary-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: var(--tone, var(--income)); }
.period-summary-card.is-day { --tone: var(--ui-success); }
.period-summary-card.is-week { --tone: var(--accent); }
.period-summary-card.is-month { --tone: var(--ui-primary); }
.period-summary-kicker { color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.period-summary-value { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; white-space: nowrap; }
.period-summary-sub { color: var(--muted); font-size: 0.72rem; font-weight: 600; }

.month-bar { position: relative; overflow: hidden; display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; margin-bottom: 16px; padding: 16px 20px; border: 1px solid var(--line); border-radius: var(--radius); background: linear-gradient(120deg, color-mix(in srgb, var(--income) 9%, var(--card-bg)), var(--card-bg) 55%); }
.month-label { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.month-kicker { color: var(--income); font-family: var(--ff-font-heading); font-size: 0.62rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; }
.month-name { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.65rem; font-weight: 600; line-height: 1.1; }
.month-range { color: var(--muted); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.07em; }
.month-controls { display: flex; align-items: center; gap: 10px; }
.month-nav { display: flex; align-items: stretch; overflow: hidden; border: 1px solid var(--line); border-radius: var(--radius-small); background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); }
.nav-btn { height: 40px; min-width: 42px; display: grid; place-items: center; padding: 0 14px; border: 0; background: transparent; color: var(--color-texto-general, #e5e7eb); font-family: var(--ff-font-body); font-size: 0.8rem; font-weight: 700; cursor: pointer; transition: background 0.18s ease, color 0.18s ease; }
.nav-btn + .nav-btn { border-left: 1px solid var(--line); }
.nav-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--income) 16%, transparent); color: var(--color-titulos, #ffffff); }
.nav-btn.active { background: color-mix(in srgb, var(--income) 20%, transparent); color: var(--income); }
.nav-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.nav-btn:focus-visible { outline: 2px solid var(--income); outline-offset: -2px; }
.month-picker { position: relative; display: flex; align-items: center; color: var(--muted); }
.month-picker svg { position: absolute; left: 12px; pointer-events: none; }
.month-picker input { height: 42px; padding: 0 12px 0 38px; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); color: var(--color-texto-general, #e5e7eb); font-family: var(--ff-font-body); font-size: 0.8rem; font-weight: 500; color-scheme: dark; outline: none; cursor: pointer; transition: border-color 0.18s ease, box-shadow 0.18s ease; }
.month-picker input:hover { border-color: color-mix(in srgb, var(--color-texto-general, #ffffff) 26%, transparent); }
.month-picker input:focus { border-color: var(--income); box-shadow: 0 0 0 3px color-mix(in srgb, var(--income) 16%, transparent); }

.stats-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
.stat-card { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 3px; padding: 15px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); }
.stat-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--tone, var(--accent)); }
.stat-total { --tone: var(--accent); }
.stat-green { --tone: var(--ui-success); }
.stat-blue { --tone: var(--color-highlight, #d4d4d4); }
.stat-orange { --tone: var(--ui-warning); }
.stat-value { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; white-space: nowrap; }
.stat-label { color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }
.desktop-only { display: block; }
.mobile-only { display: none; }
.table-container { position: relative; width: 100%; overflow-x: auto; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.18); }
.table-container::before { content: ''; position: sticky; display: block; z-index: 3; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--ui-success), transparent); opacity: 0.7; pointer-events: none; }
.user-table { width: 100%; min-width: 920px; border-collapse: collapse; color: var(--color-texto-general, #e5e7eb); text-align: left; }
.user-table thead { background: color-mix(in srgb, var(--card-bg) 95%, var(--color-texto-general, #ffffff)); }
.user-table th { padding: 15px 18px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.065em; text-transform: uppercase; white-space: nowrap; }
.user-table td { padding: 13px 18px; border-top: 1px solid var(--line-soft); font-size: 0.82rem; vertical-align: middle; }
.user-table tbody tr:first-child td { border-top: none; }
.user-table tbody tr { transition: background 0.17s ease, box-shadow 0.17s ease; }
.th-right, .td-right { text-align: right; }
.btn-factura { min-height: 32px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--accent); font: inherit; font-size: .8rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
.btn-factura:hover { background: color-mix(in srgb, var(--accent) 18%, transparent); }
.btn-factura:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.btn-factura-card { width: 100%; min-height: 40px; margin-top: 12px; }
@media (hover: hover) {
  .user-table tbody tr:hover { background: color-mix(in srgb, var(--ui-success) 4%, transparent); box-shadow: inset 3px 0 0 color-mix(in srgb, var(--ui-success) 80%, transparent); }
}
.table-footer { padding: 11px 18px; border-top: 1px solid var(--line-soft); color: var(--muted); font-size: 0.72rem; font-weight: 500; text-align: right; }
.avatar-small { width: 41px; height: 41px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 11px; color: #ffffff; font-size: 0.74rem; font-weight: 700; letter-spacing: 0.02em; box-shadow: 0 5px 14px rgba(0, 0, 0, 0.24); }
.avatar-small img { width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
.text-bold { color: var(--color-titulos, #ffffff); font-weight: 600; }
.text-muted { color: var(--muted); }
.type-chip { display: inline-flex; align-items: center; min-height: 26px; padding: 3px 10px; border: 1px solid var(--line); border-radius: 8px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); color: var(--color-texto-general, #e5e7eb); font-size: 0.7rem; font-weight: 600; white-space: nowrap; }
.status-badge2 { min-height: 26px; display: inline-flex; align-items: center; justify-content: center; padding: 4px 10px; border: 1px solid; border-radius: 999px; font-size: 0.69rem; font-weight: 650; line-height: 1; white-space: nowrap; }
.membership-purple { color: var(--ff-tono-coral); border-color: color-mix(in srgb, var(--ff-tono-coral) 25%, transparent); background: color-mix(in srgb, var(--ff-tono-coral) 8%, transparent); }
.membership-orange { color: var(--ff-tono-naranja); border-color: color-mix(in srgb, var(--ff-tono-naranja) 25%, transparent); background: color-mix(in srgb, var(--ff-tono-naranja) 8%, transparent); }
.membership-pink { color: var(--ff-tono-rosa); border-color: color-mix(in srgb, var(--ff-tono-rosa) 25%, transparent); background: color-mix(in srgb, var(--ff-tono-rosa) 8%, transparent); }
.membership-red { color: var(--ui-danger); border-color: color-mix(in srgb, var(--ui-danger) 25%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.membership-blue { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 25%, transparent); background: color-mix(in srgb, var(--ui-accent) 8%, transparent); }
.membership-green { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.membership-pending { gap: 7px; color: var(--ui-warning); border-color: color-mix(in srgb, var(--ui-warning) 45%, transparent); background: color-mix(in srgb, var(--ui-warning) 10%, transparent); font-weight: 700; }
.membership-pending::before { content: ''; width: 7px; height: 7px; flex-shrink: 0; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-warning) 18%, transparent); }
.membership-default { color: var(--color-texto-general, #ffffff); border-color: var(--line); background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); }
.status-badge { min-height: 27px; display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px; border: 1px solid transparent; border-radius: 999px; font-size: 0.72rem; font-weight: 700; white-space: nowrap; }
.status-badge.income { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.status-badge.income::before { content: ''; width: 6px; height: 6px; flex-shrink: 0; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 12%, transparent); }
.badges-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.card-meta { display: flex; flex-direction: column; gap: 7px; color: var(--muted); font-size: 0.78rem; }
.meta-row { min-width: 0; display: flex; align-items: center; gap: 7px; }
.meta-row svg { flex-shrink: 0; opacity: 0.65; }
.email-text { overflow-wrap: anywhere; color: var(--color-highlight, #d4d4d4); }
.expiration-warning, .vence-label { color: var(--ff-tono-naranja); }
.expiration-warning { font-weight: 500; }
.vence-label { font-weight: 600; }
.phone-text { color: var(--muted); }
.empty-state-cell { padding: 0 !important; border-top: none !important; }
.empty-state, .empty-state-mobile { min-height: 260px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 45px 20px; color: var(--muted); font-size: 0.82rem; font-weight: 500; text-align: center; }
.empty-state svg, .empty-state-mobile svg { opacity: 0.4; }
.modal-wrapper { position: fixed; z-index: 9999; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(0, 0, 0, 0.78); }
.modal-body-custom { padding: 10px 5px; color: var(--color-texto-general, #ffffff); text-align: center; }
.modal-icon-container { width: 54px; height: 54px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; border-radius: 15px; }
.danger-bg { border: 1px solid color-mix(in srgb, var(--ui-danger) 20%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.modal-body-custom h2 { margin: 0 0 9px; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; }
.modal-body-custom p { margin: 0 0 22px; color: var(--muted); font-size: 0.8rem; line-height: 1.6; }
.highlight-name { color: var(--color-titulos, #ffffff); font-weight: 700; }
.modal-buttons { display: flex; gap: 10px; }
.btn-modal { min-height: 42px; flex: 1; padding: 0 16px; border-radius: 10px; font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 650; cursor: pointer; transition: background 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease; }
.btn-modal.secondary { border: 1px solid var(--line); background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); color: var(--color-texto-general, #d1d5db); }
.btn-modal.secondary:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 8%, transparent); transform: translateY(-1px); }
.btn-modal.danger { border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 75%, transparent); background: color-mix(in srgb, var(--ui-danger) 70%, #000); color: #ffffff; }
.btn-modal.danger:hover { background: color-mix(in srgb, var(--ui-danger) 85%, #000); box-shadow: 0 6px 16px color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 20%, transparent); transform: translateY(-1px); }
:deep(.notification-container), :deep(.toast-container) { width: calc(100% - 32px) !important; max-width: 480px !important; box-sizing: border-box !important; left: 50% !important; right: auto !important; margin: 0 auto !important; transform: translateX(-50%) !important; }
.pop-enter-active, .pop-leave-active { transition: opacity 0.2s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
.search-input:focus-visible, .status-select:focus-visible, .btn-bulk:focus-visible, .btn-modal:focus-visible, .search-clear:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.earnings-message { margin: 0 0 14px; padding: 12px 14px; border-radius: 10px; background: var(--bg-cards, #121416); font-size: .82rem; }
.earnings-message.error { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 30%, transparent); }
.earnings-message button { margin-left: 8px; padding: 5px 10px; color: inherit; background: transparent; border: 1px solid currentColor; border-radius: 6px; cursor: pointer; }
.type-chip.type-mensual { color: color-mix(in srgb, var(--ui-primary) 50%, #fff); border-color: color-mix(in srgb, var(--ui-danger) 65%, transparent); background: color-mix(in srgb, var(--ui-danger) 24%, transparent); font-weight: 750; }
.type-chip.type-quincenal { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 65%, transparent); background: color-mix(in srgb, var(--ui-accent) 20%, transparent); font-weight: 750; }
.type-chip.type-semanal { color: var(--ui-danger); border-color: color-mix(in srgb, var(--ff-tono-coral) 48%, transparent); background: color-mix(in srgb, var(--ff-tono-coral) 16%, transparent); }
.type-chip.type-diario { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ff-tono-naranja) 48%, transparent); background: color-mix(in srgb, var(--ff-tono-naranja) 16%, transparent); }
.type-chip.type-promocion { color: color-mix(in srgb, var(--ui-success) 70%, #fff); border-color: color-mix(in srgb, var(--ui-success) 48%, transparent); background: color-mix(in srgb, var(--ui-success) 16%, transparent); }

@media (max-width: 1150px) {
  .main-content { padding: 30px 24px 48px; }
  .header-section { align-items: flex-start; flex-direction: column; gap: 17px; }
  .actions-bar { width: 100%; justify-content: flex-start; }
  .search-wrapper { flex: 1; min-width: 220px; }
  .search-input, .search-input:focus { width: 100%; }
}
@media (max-width: 900px) {
  .desktop-only { display: none !important; }
  .mobile-only { display: block !important; }
  .main-content { width: 100%; max-width: 100%; padding: 20px 14px 36px; overflow-x: hidden; }
  .header-section { width: 100%; align-items: stretch; margin-bottom: 16px; }
  .title-wrapper { width: 100%; min-width: 0; }
  .main-title { font-size: 1.85rem; }
  .main-subtitle { max-width: 100%; font-size: 0.76rem; }
  .actions-bar { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .search-wrapper { width: 100%; min-width: 0; grid-column: 1 / -1; grid-row: 1; }
  .search-input, .search-input:focus { width: 100%; }
  .select-wrapper { width: 100%; min-width: 0; }
  .status-select { width: 100%; min-width: 0; text-overflow: ellipsis; }
  .btn-bulk { width: 100%; min-width: 0; min-height: 44px; }
  .period-summary-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
.period-summary-card {
  position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 3px;
  padding: 14px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg);
}
.period-summary-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: var(--tone, var(--income)); }
.period-summary-card.is-day { --tone: var(--ui-success); }
.period-summary-card.is-week { --tone: var(--accent); }
.period-summary-card.is-month { --tone: var(--ui-primary); }
.period-summary-kicker { color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.period-summary-value { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; white-space: nowrap; }
.period-summary-sub { color: var(--muted); font-size: 0.72rem; font-weight: 600; }

.month-bar { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; padding: 14px 16px; }
  .month-controls { display: contents; }
  .month-label { grid-column: 1; grid-row: 1; }
  .month-picker { grid-column: 2; grid-row: 1; width: 42px; height: 42px; }
  .month-picker svg { left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 1; color: var(--color-texto-general, #e5e7eb); }
  .month-picker input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; opacity: 0; }
  .month-picker::before { content: ''; position: absolute; inset: 0; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); pointer-events: none; }
  .month-nav { grid-column: 1 / -1; grid-row: 2; }
  .month-nav .nav-btn { height: 44px; }
  .month-nav .nav-today { flex: 1; }
  .month-name { font-size: 1.45rem; }
  .period-summary-row { gap: 8px; margin-bottom: 12px; }
  .period-summary-card { padding: 11px 12px; }
  .period-summary-value { font-size: 1.15rem; }
  .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-bottom: 14px; }
  .stat-card { padding: 12px 14px; }
  .stat-value { font-size: 1.2rem; }
  .user-card { position: relative; width: 100%; overflow: hidden; margin-bottom: 11px; padding: 16px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 9px 28px rgba(0, 0, 0, 0.17); }
  .user-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--ui-success); }
  .card-top-section { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 13px; }
  .user-card .avatar-small { width: 44px; height: 44px; border-radius: 12px; font-size: 0.78rem; }
  .card-user-titles { min-width: 0; display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 7px; }
  .name-text { width: 100%; overflow: hidden; color: var(--color-titulos, #ffffff); font-size: 0.88rem; font-weight: 600; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
  .card-meta { display: grid; gap: 8px; padding: 11px 12px; border: 1px solid var(--line-soft); border-radius: 11px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 2%, transparent); font-size: 0.75rem; }
  .email-text { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
  .empty-state-mobile { min-height: 240px; margin-top: 8px; border: 1px dashed var(--line); border-radius: var(--radius); background: var(--card-bg); }
}
@media (max-width: 560px) {
  .main-content { padding: 17px 11px 30px; }
  .period-summary-row { grid-template-columns: 1fr; }
  .main-title { font-size: 1.7rem; }
  .actions-bar { grid-template-columns: 1fr; }
  .search-wrapper, .select-wrapper, .btn-bulk { grid-column: 1; }
  .search-wrapper { grid-row: auto; }
  .user-card { padding: 15px; }
}
@media (max-width: 380px) {
  .main-content { padding-left: 9px; padding-right: 9px; }
  .main-title { font-size: 1.55rem; }
  .stat-value { font-size: 1.05rem; }
  .status-badge, .status-badge2 { font-size: 0.65rem; }
}
@media (prefers-reduced-motion: reduce) {
  .search-input, .status-select, .btn-bulk, .nav-btn, .user-table tbody tr, .btn-modal, .pop-enter-active, .pop-leave-active { transition: none !important; }
}
</style>