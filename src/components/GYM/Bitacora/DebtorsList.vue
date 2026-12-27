<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <FfBitacoraShell
      icono="deuda"
      :eyebrow="$tx('Reportes / Cobranza', 'Reports / Billing')"
      :titulo="t('debtorsTitle')"
      :subtitulo="t('pageSubtitle')"
      :kpis="shellKpis"
      hoja-excel="deudores"
      :sede-id="sedeId()"
      :cargando="loading && !users.length"
      :error="errorCarga"
      :vacio="!loading && !errorCarga && filteredUsers.length === 0"
      :titulo-vacio="t('emptyState')"
      @reintentar="loadDebtors"
    >
      <template #acciones-cabecera>
        <FfButton tamano="sm" @click="activeModal = 'enviomasivo'">
          <template #icono>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" /></svg>
          </template>
          {{ t('bulkEmail') }}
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
          ]"
        />
        <FfField
          v-model="selectedStatus"
          as="select"
          :label="$tx('Estado', 'Status')"
          :options="[
            { value: '', label: t('statusAll') },
            { value: 'Pendiente', label: t('pending') },
            { value: 'Vencido', label: t('overdue') },
          ]"
        />
        <FfField
          v-model="searchQuery"
          type="search"
          :label="$tx('Buscar', 'Search')"
          :placeholder="t('searchPlaceholder')"
        />
        <FfButton
          v-if="selectedMembership || selectedStatus || searchQuery"
          variante="fantasma"
          tamano="sm"
          @click="selectedMembership = ''; selectedStatus = ''; searchQuery = ''"
        >
          {{ $tx('Limpiar', 'Clear') }}
        </FfButton>
      </template>

      <template #vacio-acciones>
        <FfButton
          v-if="selectedMembership || selectedStatus || searchQuery"
          variante="secundario"
          tamano="sm"
          @click="selectedMembership = ''; selectedStatus = ''; searchQuery = ''"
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
              <th>{{ t('colExpiration') }}</th>
              <th>{{ t('colDebt') }}</th>
              <th>{{ t('colActions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(user, index) in pagedUsers" :key="user.id">
              <td>
                <img v-if="user.photo" :src="user.photo" class="photo-img" @error="user.photo = null" :alt="$tx('Foto del cliente', 'Client photo')">
                <div v-else class="avatar-small" :style="avatarStyle(user.id)">{{ getInitials(user.name) }}</div>
              </td>
              <td class="text-bold">{{ user.name }}</td>
              <td class="text-muted">{{ user.email || '—' }}</td>
              <td class="nowrap"><span class="type-chip" :class="membershipClass(user.membership)">{{ user.membership }}</span></td>
              <td class="text-muted nowrap">{{ user.expiredDate }}</td>
              <td class="nowrap"><span class="status-badge" :class="getDebtClass(user.status)">{{ user.debt }}</span></td>
              <td class="nowrap">
                <div class="actions-cell" :id="!isMobile && index === 0 ? 'tutorial-step-2' : undefined">
                  <button class="icon-btn" title="Email" @click="openEmail(user)"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg></button>
                  <button class="icon-btn whatsapp-icon-btn" title="WhatsApp" @click="openWhatsApp(user.phone)"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 5.6 8.5 8.5 0 0 1-7.6-5.6 8.38 8.38 0 0 1-.9-3.8A8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z"/><path d="M9 12l2 2 4-4"/></svg></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="table-footer">{{ filteredUsers.length }} {{ t('resultsLabel') }}</div>
      </div>

      <div class="mobile-only">
        <div v-for="(user, index) in pagedUsers" :key="user.id" class="user-card" :class="'card-' + getDebtClass(user.status)" :id="isMobile && index === 0 ? 'tutorial-step-1' : undefined">
          <div class="card-top-section">
            <img v-if="user.photo" :src="user.photo" class="photo-img photo-mobile" @error="user.photo = null" :alt="$tx('Foto del cliente', 'Client photo')">
            <div v-else class="avatar-small" :style="avatarStyle(user.id)">{{ getInitials(user.name) }}</div>
            <div class="card-user-titles">
              <div class="text-bold name-text">{{ user.name }}</div>
              <div class="badges-row">
                <span class="status-badge" :class="getDebtClass(user.status)">{{ user.debt }}</span>
                <span class="type-chip" :class="membershipClass(user.membership)">{{ user.membership }}</span>
              </div>
            </div>
          </div>
          <div class="card-meta">
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg><FfCorreo class="email-text" :valor="user.email" /></span>
            <span class="meta-row expiration-warning"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg><span class="vence-label">{{ t('expiresLabel') }}:</span> {{ user.expiredDate }}</span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg><span class="phone-text">{{ user.phone || '—' }}</span></span>
          </div>
          <div class="card-actions" :id="isMobile && index === 0 ? 'tutorial-step-2' : undefined">
            <FfButton tamano="sm" variante="secundario" @click="openEmail(user)">Email</FfButton>
            <FfButton tamano="sm" variante="secundario" @click="openWhatsApp(user.phone)">WhatsApp</FfButton>
          </div>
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

    <Teleport to="body"><transition name="pop"><div v-if="activeModal === 'enviomasivo'" class="modal-wrapper ff-layer" @click.self="activeModal = null"><CorreoMasivo role="dialog" aria-modal="true" :aria-label="tx('Correo masivo', 'Bulk email')" :destinatarios-iniciales="bulkEmails" @close="activeModal = null" /></div></transition></Teleport>
    <Teleport to="body"><transition name="pop"><div v-if="activeModal === 'enviocorreo'" class="modal-wrapper ff-layer" @click.self="activeModal = null"><EnvioCorreo role="dialog" aria-modal="true" :aria-label="tx('Enviar correo', 'Send email')" :destinatario-inicial="selectedEmailRecipient" @close="activeModal = null" /></div></transition></Teleport>
  </component>
</template>

<script setup lang="ts">
import { tx } from '@/composables/useUiLang';
import { enlaceWhatsApp } from '@/utils/whatsapp';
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
import CorreoMasivo from '@/components/GYM/Email/BulkEmail.vue';
import EnvioCorreo from '@/components/GYM/Email/Mail.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';

type HeadingRole = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
};

const route = useRoute();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return r === 'GYM_ADMIN' || r === 'GYM_MANAGER' ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

type EstadoDeuda = 'Pendiente' | 'Vencido';
interface User {
  id: number;
  name: string;
  email: string;
  expiredDate: string;
  membership: string;
  debt: string;
  debtValue: number;
  status: EstadoDeuda;
  phone: string;
  photo: string | null;
}
interface ApiRow {
  ID_Inscripto: number | string;
  ID_Cliente: number | string;
  nombre: string;
  correo: string | null;
  celular: string | null;
  foto_url: string | null;
  fecha_vencimiento: string | null;
  plan: string | null;
  periodo: string | null;
  saldo_a_pagar: number | string | null;
  estatus_inscripcion?: string | null;
}
interface ApiIngresos {
  inscripciones?: ApiRow[];
  message?: string;
}

const activeModal = ref<string | null>(null);
const toastRef = ref<InstanceType<typeof NotificationSystem> | null>(null);
const showDelete = ref(false);
const selectedUser = ref<User | null>(null);
const selectedMembership = ref('');
const selectedStatus = ref('');
const searchQuery = ref('');
const loading = ref(false);
const errorCarga = ref('');
const users = ref<User[]>([]);

const langData = {
  es: {
    debtorsTitle: 'Deudores', pageSubtitle: 'Da seguimiento a los pagos pendientes y contacta a tus miembros.',
    membershipAll: 'Todas las membresías', monthly: 'Mensual', fortnightly: 'Quincenal',
    statusAll: 'Todos los estados', pending: 'Pendiente', overdue: 'Vencido',
    bulkEmail: 'Correo Masivo', searchPlaceholder: 'Buscar cliente...', colPhoto: 'Foto',
    colName: 'Nombre', colEmail: 'Correo', colType: 'Pago', colExpiration: 'Vencimiento',
    colDebt: 'Adeudo', colActions: 'Acciones', expiresLabel: 'Vence',
    emptyState: 'No se encontraron resultados con esos filtros.', resultsLabel: 'resultados',
    pagination: 'Paginación', prevPage: 'Página anterior', nextPage: 'Página siguiente',
    statDebt: 'Adeudo total', statDebtors: 'Clientes', statPending: 'Pendientes', statInactive: 'Vencidos',
    deleteTitle: '¿Eliminar usuario?', deleteMsgPre: '¿Deseas eliminar a', deleteMsgPost: 'temporalmente?',
    cancelBtn: 'Cancelar', confirmBtn: 'Confirmar', loading: 'Cargando deudores...', retry: 'Reintentar'
  },
  en: {
    debtorsTitle: 'Debtors', pageSubtitle: 'Track pending payments and reach out to your members.',
    membershipAll: 'All memberships', monthly: 'Monthly', fortnightly: 'Fortnightly',
    statusAll: 'All statuses', pending: 'Pending', overdue: 'Overdue',
    bulkEmail: 'Bulk Email', searchPlaceholder: 'Search client...', colPhoto: 'Photo',
    colName: 'Name', colEmail: 'Email', colType: 'Payment', colExpiration: 'Expiration',
    colDebt: 'Debt', colActions: 'Actions', expiresLabel: 'Expires',
    emptyState: 'No results found with those filters.', resultsLabel: 'results',
    pagination: 'Pagination', prevPage: 'Previous page', nextPage: 'Next page',
    statDebt: 'Total debt', statDebtors: 'Clients', statPending: 'Pending', statInactive: 'Overdue',
    deleteTitle: 'Delete user?', deleteMsgPre: 'Do you want to temporarily delete', deleteMsgPost: '?',
    cancelBtn: 'Cancel', confirmBtn: 'Confirm', loading: 'Loading debtors...', retry: 'Retry'
  }
} as const;

const t = (key: keyof typeof langData.es) => langData[currentLang.value === 'en' ? 'en' : 'es'][key] || langData.es[key];

const handleLangChange = (event: Event) => {
  const idioma = (event as CustomEvent<{ idioma?: string }>).detail?.idioma || leerIdiomaRol();
  if (idioma) currentLang.value = idioma;
};

const isMobile = ref(window.innerWidth <= 900);
const updateWidth = () => { isMobile.value = window.innerWidth <= 900; };

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const getToken = (): string => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const token = store.getItem(key);
      if (token) return token.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const obj = JSON.parse(store.getItem(key) || 'null');
        const token = obj?.token || obj?.access_token || obj?.accessToken;
        if (token) return String(token).replace(/^Bearer\s+/i, '');
      } catch {}
    }
  }
  return '';
};

const getStoredSede = (): number => {
  const keys = ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id'];
  for (const store of [sessionStorage, localStorage]) {
    for (const key of keys) {
      const raw = store.getItem(key);
      if (!raw) continue;
      let val: unknown = raw;
      try {
        const obj: unknown = JSON.parse(raw);
        val = obj && typeof obj === 'object'
          ? ((obj as Record<string, unknown>).ID_Sede ?? (obj as Record<string, unknown>).sede_id ?? (obj as Record<string, unknown>).id ?? (obj as Record<string, unknown>).value)
          : obj;
      } catch {}
      const n = Number(val);
      if (Number.isInteger(n) && n > 0) return n;
    }
  }
  return 0;
};

const sedeEvento = ref(0);
const sedeId = (): number => {
  if (sedeEvento.value > 0) return sedeEvento.value;
  const q = Number(route.query.sede_id);
  if (Number.isInteger(q) && q > 0) return q;
  return getStoredSede() || 1;
};

const formatCurrency = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);
const formatDate = (value: string | null | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
};
const membership = (periodo: string | null | undefined, plan: string | null | undefined): string => {
  const x = String(periodo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (x.includes('quinc')) return 'Quincenal';
  if (x.includes('mens')) return 'Mensual';
  if (x.includes('seman')) return 'Semanal';
  if (x.includes('diari')) return 'Diario';
  if (x.includes('promo')) return 'Promocion';
  return String(periodo || plan || '—');
};
const membershipClass = (value: string) => (value === 'Quincenal' ? 'type-quincenal' : value === 'Mensual' ? 'type-mensual' : 'type-other');

const daysLate = (date: string | null | undefined): number => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ''));
  if (!m) return 0;
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const v = (key: string) => Number(parts.find(p => p.type === key)?.value || 0);
  const today = Date.UTC(v('year'), v('month') - 1, v('day'));
  const due = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.round((today - due) / 86400000);
};

const estadoDeuda = (row: ApiRow): EstadoDeuda => {
  const backend = String(row.estatus_inscripcion || '').toLocaleLowerCase();
  return backend === 'inactivo' || daysLate(row.fecha_vencimiento) >= 30 ? 'Vencido' : 'Pendiente';
};

let requestId = 0;
const loadDebtors = async (): Promise<void> => {
  const seq = ++requestId;
  const auth = getToken();
  const sede = sedeId();
  if (!auth) {
    errorCarga.value = 'No se encontró la sesión. Inicia sesión nuevamente.';
    users.value = [];
    loading.value = false;
    return;
  }
  loading.value = true;
  errorCarga.value = '';
  try {
    const response = await fetch(`${API}/api/gym/ingresos?sede_id=${encodeURIComponent(sede)}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${auth}` },
      cache: 'no-store'
    });
    const body: ApiIngresos = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.message || `Error HTTP ${response.status} al consultar la sede ${sede}.`);
    if (!Array.isArray(body.inscripciones)) throw new Error('La API de ingresos no devolvió el arreglo "inscripciones". Verifica el backend desplegado.');
    if (seq !== requestId) return;
    users.value = body.inscripciones
      .filter(r => Number(r.saldo_a_pagar || 0) > 0 && Number(r.ID_Inscripto) > 0)
      .map(r => {
        const saldo = Number(r.saldo_a_pagar || 0);
        return {
          id: Number(r.ID_Inscripto),
          name: r.nombre || 'Sin nombre',
          email: r.correo || '',
          expiredDate: formatDate(r.fecha_vencimiento),
          membership: membership(r.periodo, r.plan),
          debtValue: saldo,
          debt: formatCurrency(saldo),
          status: estadoDeuda(r),
          phone: r.celular || '',
          photo: r.foto_url || null
        };
      });
  } catch (error) {
    if (seq !== requestId) return;
    users.value = [];
    errorCarga.value = textoSeguro(error, 'No se pudieron cargar los deudores.');
    toastRef.value?.notify?.(errorCarga.value, 'error');
  } finally {
    if (seq === requestId) loading.value = false;
  }
};

const branchChange = (e: Event) => {
  const d = (e as CustomEvent<Record<string, unknown>>).detail;
  const id = Number(d?.sede_id ?? d?.ID_Sede ?? d?.id ?? d?.sedeId ?? d?.selectedSedeId ?? (d?.sede && typeof d.sede === 'object' ? (d.sede as Record<string, unknown>).ID_Sede : undefined) ?? getStoredSede());
  sedeEvento.value = Number.isInteger(id) && id > 0 ? id : 0;
  void loadDebtors();
};

const refreshVisible = () => { if (document.visibilityState === 'visible') void loadDebtors(); };
const refreshFocus = () => { void loadDebtors(); };

const selectedEmailRecipient = ref('');
const bulkEmails = computed(() =>
  Array.from(new Set(filteredUsers.value.map(u => String(u.email || '').trim()).filter(Boolean)))
);
const openEmail = (user: { email?: string }) => {
  const mail = String(user?.email || '').trim();
  if (!mail) {
    toastRef.value?.notify?.('Este cliente no tiene correo registrado.', 'error');
    return;
  }
  selectedEmailRecipient.value = mail;
  activeModal.value = 'enviocorreo';
};

onMounted(() => {
  currentLang.value = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  window.addEventListener('resize', updateWidth);
  window.addEventListener('sahwa:branch-changed', branchChange);
  window.addEventListener('focus', refreshFocus);
  document.addEventListener('visibilitychange', refreshVisible);
  void loadDebtors();
});

onUnmounted(() => {
  requestId++;
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  window.removeEventListener('resize', updateWidth);
  window.removeEventListener('sahwa:branch-changed', branchChange);
  window.removeEventListener('focus', refreshFocus);
  document.removeEventListener('visibilitychange', refreshVisible);
});

watch(() => route.query.sede_id, () => { sedeEvento.value = 0; void loadDebtors(); });

const selectedFilters = () => ({
  membership: selectedMembership.value,
  status: selectedStatus.value,
  term: searchQuery.value.toLocaleLowerCase().trim()
});

const filteredUsers = computed(() => {
  const f = selectedFilters();
  return users.value.filter(u =>
    (!f.membership || u.membership === f.membership) &&
    (!f.status || u.status === f.status) &&
    (!f.term || [u.name, u.email, u.phone, u.debt, u.membership, u.status, u.expiredDate, String(u.id)]
      .some(x => String(x).toLocaleLowerCase().includes(f.term)))
  );
});

const pageSize = ref(DEFAULT_PAGE_SIZE);
const page = ref(1);
const totalPages = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize.value)));
const pagedUsers = computed(() => filteredUsers.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

watch([searchQuery, selectedMembership, selectedStatus], () => { page.value = 1; });
watch(totalPages, n => { if (page.value > n) page.value = n; });

const stats = computed(() => {
  const list = filteredUsers.value;
  const total = list.reduce((sum, u) => sum + u.debtValue, 0);
  return [
    { key: 'statDebt' as const, value: formatCurrency(total), tone: 'red' },
    { key: 'statDebtors' as const, value: String(list.length), tone: 'total' },
    { key: 'statPending' as const, value: String(list.filter(u => u.status === 'Pendiente').length), tone: 'orange' },
    { key: 'statInactive' as const, value: String(list.filter(u => u.status === 'Vencido').length), tone: 'red' }
  ];
});

const shellKpis = computed<BitacoraKpi[]>(() => stats.value.map((s) => ({
  etiqueta: t(s.key),
  valor: s.value,
  tono: s.tone === 'red' ? 'danger' : s.tone === 'orange' ? 'warn' : 'info',
})));

const avatarGradients = [
  'linear-gradient(135deg,#c43d5e,#8a2a40)', 'linear-gradient(135deg,#ea580c,#9a3412)',
  'linear-gradient(135deg,#db2777,#9d174d)', 'linear-gradient(135deg,#dc2626,#7f1d1d)',
  'linear-gradient(135deg,#6b6b6b,#262626)', 'linear-gradient(135deg,#059669,#064e3b)'
];
const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
};
const avatarStyle = (id: number) => ({ backgroundImage: avatarGradients[Math.abs(id) % avatarGradients.length] });
const getDebtClass = (status: EstadoDeuda) => (status === 'Vencido' ? 'debt-overdue' : 'debt-pending');
const openWhatsApp = (phone: string) => {
  const enlace = enlaceWhatsApp(phone);
  if (enlace) window.open(enlace, '_blank', 'noopener,noreferrer');
};
</script>

<style scoped>
* { box-sizing: border-box; }
.main-content, .modal-wrapper {
  --accent: var(--color-highlight, #d4d4d4);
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
.header-section { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 22px; }
.title-wrapper { min-width: 240px; display: flex; flex-direction: column; gap: 6px; }
.main-title { margin: 0; color: var(--color-titulos, #fff); font-family: var(--ff-font-heading); font-size: clamp(1.9rem, 3vw, 2.55rem); font-weight: 400; line-height: 1; letter-spacing: .02em; text-transform: uppercase; }
.title-underline { display: block; width: 58px; height: 3px; margin-top: 2px; border-radius: 999px; background: linear-gradient(90deg, var(--accent), transparent); }
.main-subtitle { max-width: 560px; margin: 1px 0 0; color: var(--muted); font-size: .82rem; font-weight: 500; line-height: 1.5; }
.actions-bar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
.search-wrapper, .select-wrapper { position: relative; display: flex; align-items: center; }
.search-icon, .select-icon { position: absolute; z-index: 2; left: 14px; color: var(--muted); pointer-events: none; opacity: .75; }
.select-arrow { position: absolute; z-index: 2; right: 14px; color: var(--muted); pointer-events: none; opacity: .75; }
.search-input, .status-select { height: 44px; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); color: var(--color-texto-general, #fff); font-family: var(--ff-font-body); font-size: .82rem; font-weight: 500; outline: none; transition: width .2s ease, border-color .18s ease, box-shadow .18s ease; }
.search-input:hover, .status-select:hover { border-color: color-mix(in srgb, var(--color-texto-general, #fff) 25%, transparent); }
.search-input:focus, .status-select:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.search-input { width: 230px; padding: 0 38px 0 40px; }
.search-input:focus { width: 260px; }
.search-input::placeholder { color: var(--muted); opacity: .68; }
.search-clear { position: absolute; right: 10px; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; border: none; border-radius: 50%; background: color-mix(in srgb, var(--color-texto-general, #fff) 10%, transparent); color: var(--muted); cursor: pointer; transition: background .15s ease; }
.search-clear:hover { background: color-mix(in srgb, var(--color-texto-general, #fff) 20%, transparent); }
.status-select { min-width: 180px; padding: 0 38px 0 40px; appearance: none; -webkit-appearance: none; cursor: pointer; color-scheme: dark; }
.status-select option { background: var(--ui-bg); color: #fff; }
.btn-bulk { min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 9px; padding: 0 18px 0 8px; border: 1px solid var(--accent); border-radius: var(--radius-small); background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 78%, black)); color: var(--ui-on-primary, #0a0a0a); font-family: var(--ff-font-body); font-size: .8rem; font-weight: 650; white-space: nowrap; cursor: pointer; box-shadow: 0 6px 16px color-mix(in srgb, var(--accent) 24%, transparent); transition: filter .18s ease, box-shadow .18s ease, transform .18s ease; }
.btn-bulk-icon { width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border-radius: 8px; background: rgba(255, 255, 255, .16); color: #fff; }
.btn-bulk:hover { filter: brightness(1.08); box-shadow: 0 10px 22px color-mix(in srgb, var(--accent) 32%, transparent); transform: translateY(-1px); }
.btn-bulk:active { transform: translateY(0); }
.stats-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
.stat-card { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 3px; padding: 15px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); }
.stat-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--tone, var(--accent)); }
.stat-total { --tone: var(--accent); }
.stat-orange { --tone: var(--ui-warning); }
.stat-red { --tone: var(--ui-danger); }
.stat-value { color: var(--color-titulos, #fff); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; white-space: nowrap; }
.stat-label { color: var(--muted); font-size: .68rem; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; }
.desktop-only { display: block; }
.mobile-only { display: none; }
.table-container { position: relative; width: 100%; max-width: 100%; overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 16px 40px rgba(0, 0, 0, .18); }
.table-container::before { content: ''; position: sticky; display: block; z-index: 3; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--accent), transparent); opacity: .7; pointer-events: none; }
.user-table { width: 100%; border-collapse: collapse; color: var(--color-texto-general, #e5e7eb); text-align: left; }
.user-table thead { background: color-mix(in srgb, var(--card-bg) 95%, var(--color-texto-general, #fff)); }
.user-table th { padding: 15px 18px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: .68rem; font-weight: 700; letter-spacing: .065em; text-transform: uppercase; white-space: nowrap; }
.user-table td { padding: 13px 18px; border-top: 1px solid var(--line-soft); font-size: .82rem; vertical-align: middle; }
.user-table tbody tr:first-child td { border-top: none; }
.user-table tbody tr { transition: background .17s ease, box-shadow .17s ease; }
@media (hover:hover) { .user-table tbody tr:hover { background: color-mix(in srgb, var(--accent) 5%, transparent); box-shadow: inset 3px 0 0 color-mix(in srgb, var(--accent) 80%, transparent); } }
.table-footer { padding: 11px 18px; border-top: 1px solid var(--line-soft); color: var(--muted); font-size: .72rem; font-weight: 500; text-align: right; }
.avatar-small, .photo-img { width: 41px; height: 41px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border-radius: 11px; box-shadow: 0 5px 14px rgba(0, 0, 0, .24); }
.avatar-small { border: 1px solid rgba(255, 255, 255, .14); color: #fff; font-size: .74rem; font-weight: 700; letter-spacing: .02em; }
.photo-img { object-fit: cover; border: 1px solid rgba(255, 255, 255, .14); }
.photo-mobile { width: 44px; height: 44px; border-radius: 12px; }
.text-bold { color: var(--color-titulos, #fff); font-weight: 600; }
.text-muted { color: var(--muted); }
.type-chip { display: inline-flex; align-items: center; justify-content: center; min-height: 28px; padding: 4px 11px; border: 1px solid transparent; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; }
.type-mensual { color: color-mix(in srgb, var(--ui-primary) 60%, #fff); border-color: color-mix(in srgb, var(--ui-danger) 58%, transparent); background: color-mix(in srgb, var(--ui-danger) 23%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-danger) 6%, transparent); }
.type-quincenal { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 58%, transparent); background: color-mix(in srgb, var(--ui-accent) 23%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-accent) 6%, transparent); }
.status-badge { width: fit-content; min-height: 27px; display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px; border: 1px solid transparent; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; }
.status-badge::before { content: ''; width: 6px; height: 6px; flex-shrink: 0; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 14%, transparent); }
.debt-pending { color: var(--ui-warning); border-color: color-mix(in srgb, var(--ui-warning) 25%, transparent); background: color-mix(in srgb, var(--ui-warning) 8%, transparent); }
.debt-overdue { color: var(--ui-danger); border-color: color-mix(in srgb, var(--ui-danger) 25%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.badges-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.actions-cell { display: flex; align-items: center; gap: 7px; }
.icon-btn { width: 37px; height: 37px; display: inline-flex; align-items: center; justify-content: center; padding: 0; border: 1px solid var(--line); border-radius: 9px; background: color-mix(in srgb, var(--color-texto-general, #fff) 2.5%, transparent); color: var(--muted); cursor: pointer; transition: color .18s ease, background .18s ease, border-color .18s ease, box-shadow .18s ease, transform .18s ease; }
.icon-btn svg { width: 17px; height: 17px; }
.icon-btn:not(.whatsapp-icon-btn):hover { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 42%, transparent); background: color-mix(in srgb, var(--ui-accent) 10%, transparent); transform: translateY(-1px); }
.whatsapp-icon-btn:hover { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 42%, transparent); background: color-mix(in srgb, var(--ui-success) 9%, transparent); box-shadow: 0 5px 13px color-mix(in srgb, var(--ui-success) 7%, transparent); transform: translateY(-1px); }
.icon-btn:active { transform: translateY(0); }
.empty-state-cell { padding: 0 !important; border-top: none !important; }
.empty-state, .empty-state-mobile { min-height: 260px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 45px 20px; color: var(--muted); font-size: .82rem; font-weight: 500; text-align: center; }
.empty-state svg, .empty-state-mobile svg { opacity: .4; }
.card-meta { display: flex; flex-direction: column; gap: 7px; color: var(--muted); font-size: .78rem; }
.meta-row { min-width: 0; display: flex; align-items: center; gap: 7px; }
.meta-row svg { flex-shrink: 0; opacity: .65; }
.email-text { overflow-wrap: anywhere; color: var(--ui-accent); }
.expiration-warning, .vence-label { color: var(--ff-tono-naranja); }
.expiration-warning { font-weight: 500; }
.vence-label { font-weight: 600; }
.phone-text { color: var(--muted); }
.modal-wrapper { position: fixed; z-index: 9999; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(0, 0, 0, .78); }
.modal-body-custom { padding: 10px 5px; color: var(--color-texto-general, #fff); text-align: center; }
.modal-icon-container { width: 54px; height: 54px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; border-radius: 15px; }
.danger-bg { border: 1px solid color-mix(in srgb, var(--ui-danger) 20%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.modal-body-custom h2 { margin: 0 0 9px; color: var(--color-titulos, #fff); font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; }
.modal-body-custom p { margin: 0 0 22px; color: var(--muted); font-size: .8rem; line-height: 1.6; }
.highlight-name { color: var(--color-titulos, #fff); font-weight: 700; }
.modal-buttons { display: flex; gap: 10px; }
.btn-modal { min-height: 42px; flex: 1; padding: 0 16px; border-radius: 10px; font-family: var(--ff-font-body); font-size: .78rem; font-weight: 650; cursor: pointer; transition: background .18s ease, box-shadow .18s ease, transform .18s ease; }
.btn-modal.secondary { border: 1px solid var(--line); background: color-mix(in srgb, var(--color-texto-general, #fff) 4%, transparent); color: var(--color-texto-general, #d1d5db); }
.btn-modal.secondary:hover { background: color-mix(in srgb, var(--color-texto-general, #fff) 8%, transparent); transform: translateY(-1px); }
.btn-modal.danger { border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 75%, transparent); background: color-mix(in srgb, var(--ui-danger) 70%, #000); color: #fff; }
.btn-modal.danger:hover { background: color-mix(in srgb, var(--ui-danger) 85%, #000); box-shadow: 0 6px 16px color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 20%, transparent); transform: translateY(-1px); }
:deep(.notification-container), :deep(.toast-container) { width: calc(100% - 32px) !important; max-width: 480px !important; box-sizing: border-box !important; left: 50% !important; right: auto !important; margin: 0 auto !important; transform: translateX(-50%) !important; }
.pop-enter-active, .pop-leave-active { transition: opacity .2s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
.search-input:focus-visible, .status-select:focus-visible, .btn-bulk:focus-visible, .icon-btn:focus-visible, .action-chip:focus-visible, .btn-modal:focus-visible, .search-clear:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 1250px) {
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
  .main-subtitle { max-width: 100%; font-size: .76rem; }
  .actions-bar { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .search-wrapper { width: 100%; min-width: 0; grid-column: 1 / -1; grid-row: 1; }
  .search-input, .search-input:focus { width: 100%; }
  .select-wrapper { width: 100%; min-width: 0; }
  .status-select { width: 100%; min-width: 0; text-overflow: ellipsis; }
  .btn-bulk { width: 100%; grid-column: 1 / -1; }
  .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-bottom: 14px; }
  .stat-card { padding: 12px 14px; }
  .stat-value { font-size: 1.2rem; }
  .user-card { position: relative; width: 100%; overflow: hidden; margin-bottom: 11px; padding: 16px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 9px 28px rgba(0, 0, 0, .17); }
  .user-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--accent); }
  .user-card.card-debt-pending::before { background: var(--ui-warning); }
  .user-card.card-debt-overdue::before { background: var(--ui-danger); }
  .card-top-section { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 13px; }
  .user-card .avatar-small { width: 44px; height: 44px; border-radius: 12px; font-size: .78rem; }
  .card-user-titles { min-width: 0; display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 7px; }
  .name-text { width: 100%; overflow: hidden; color: var(--color-titulos, #fff); font-size: .88rem; font-weight: 600; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
  .card-meta { display: grid; gap: 8px; margin-bottom: 13px; padding: 11px 12px; border: 1px solid var(--line-soft); border-radius: 11px; background: color-mix(in srgb, var(--color-texto-general, #fff) 2%, transparent); font-size: .75rem; }
  .email-text { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
  .card-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding-top: 12px; border-top: 1px solid var(--line-soft); }
  .action-chip { min-width: 0; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 9px; font-family: var(--ff-font-body); font-size: .75rem; font-weight: 600; cursor: pointer; transition: background .18s ease, border-color .18s ease, color .18s ease, transform .18s ease; }
  .action-chip svg { flex-shrink: 0; }
  .btn-email-chip { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 20%, transparent); background: color-mix(in srgb, var(--ui-accent) 6%, transparent); }
  .btn-email-chip:hover { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 40%, transparent); background: color-mix(in srgb, var(--ui-accent) 12%, transparent); transform: translateY(-1px); }
  .btn-whatsapp-chip { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 20%, transparent); background: color-mix(in srgb, var(--ui-success) 6%, transparent); }
  .btn-whatsapp-chip:hover { color: color-mix(in srgb, var(--ui-success) 55%, #fff); border-color: color-mix(in srgb, var(--ui-success) 40%, transparent); background: color-mix(in srgb, var(--ui-success) 11%, transparent); transform: translateY(-1px); }
  .empty-state-mobile { min-height: 240px; margin-top: 8px; border: 1px dashed var(--line); border-radius: var(--radius); background: var(--card-bg); }
}
@media (max-width: 560px) {
  .main-content { padding: 17px 11px 30px; }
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
  .card-actions { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .search-input, .status-select, .btn-bulk, .user-table tbody tr, .icon-btn, .action-chip, .btn-modal, .pop-enter-active, .pop-leave-active { transition: none !important; }
}
.debt-data-message { margin: 0 0 14px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--card-bg); color: var(--color-texto-general, #e5e7eb); font-size: .8rem; }
.debt-data-message.debt-error { border-color: color-mix(in srgb, var(--ui-danger) 40%, transparent); color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.debt-data-message button { margin-left: 8px; background: transparent; border: 0; color: var(--ui-accent); font-weight: 700; cursor: pointer; }
</style>