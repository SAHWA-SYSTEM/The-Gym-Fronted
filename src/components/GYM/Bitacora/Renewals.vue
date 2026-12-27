<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <FfBitacoraShell
      icono="renovar"
      :eyebrow="$tx('Reportes / Renovaciones', 'Reports / Renewals')"
      :titulo="t('renewalsTitle')"
      :subtitulo="t('renewalsSubtitle')"
      :kpis="shellKpis"
      hoja-excel="renovaciones"
      :sede-id="sedeId()"
      :cargando="loading && !users.length"
      :error="errorCarga"
      :vacio="!loading && !errorCarga && filteredUsers.length === 0"
      :titulo-vacio="t('emptyState')"
      @reintentar="loadUsers"
    >
      <template #filtros>
        <FfField
          v-model="searchQuery"
          type="search"
          :label="$tx('Buscar cliente', 'Search client')"
          :placeholder="t('searchPlaceholder')"
        />
        <FfButton v-if="searchQuery" variante="fantasma" tamano="sm" @click="searchQuery = ''">
          {{ $tx('Limpiar', 'Clear') }}
        </FfButton>
      </template>

      <template #vacio-acciones>
        <FfButton v-if="searchQuery" variante="secundario" tamano="sm" @click="searchQuery = ''">
          {{ $tx('Limpiar búsqueda', 'Clear search') }}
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
                <div class="avatar-small" :style="avatarStyle(user.id)">
                  <img v-if="user.photo" :src="user.photo" :alt="user.name" @error="user.photo = null" />
                  {{ user.photo ? '' : getInitials(user.name) }}
                </div>
              </td>
              <td class="text-bold">{{ user.name }}</td>
              <td class="text-muted">{{ user.email }}</td>
              <td class="nowrap"><span class="type-chip" :class="periodClass(user.mensualidad)">{{ typeLabel(user.mensualidad) }}</span></td>
              <td class="text-muted nowrap">{{ user.expiredDate }}</td>
              <td class="nowrap">
                <span class="status-badge" :class="getDebtClass(user.status)">{{ user.debt }}</span>
                <small class="renew-state">{{ user.status }}</small>
              </td>
              <td class="nowrap">
                <div class="actions-cell" :id="!isMobile && index === 0 ? 'tutorial-step-2' : undefined">
                  <button class="icon-btn" :title="t('renewBtn')" @click="handleOpenRenew(user)">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.5 4a3.5 3.5 0 1 0 5 0m-5 0V3m5 6l-5-5-5 5"/></svg>
                  </button>
                  <button v-if="puedeEliminar" class="icon-btn delete-icon-btn" :title="t('deleteBtn')" @click="confirmDelete(user)">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </td>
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
          :class="'card-' + getDebtClass(user.status)"
          :id="isMobile && index === 0 ? 'tutorial-step-1' : undefined"
        >
          <div class="card-top-section">
            <div class="avatar-small" :style="avatarStyle(user.id)">
              <img v-if="user.photo" :src="user.photo" :alt="user.name" @error="user.photo = null" />
              {{ user.photo ? '' : getInitials(user.name) }}
            </div>
            <div class="card-user-titles">
              <div class="text-bold name-text">{{ user.name }}</div>
              <div class="badges-row">
                <span class="status-badge" :class="getDebtClass(user.status)">{{ user.debt }}</span>
                <small class="renew-state">{{ user.status }}</small>
                <span class="type-chip" :class="periodClass(user.mensualidad)">{{ typeLabel(user.mensualidad) }}</span>
              </div>
            </div>
          </div>
          <div class="card-meta">
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg><FfCorreo class="email-text" :valor="user.email" /></span>
            <span class="meta-row expiration-warning"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg><span class="vence-label">{{ t('expiresLabel') }}:</span> {{ user.expiredDate }}</span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg><span class="phone-text">{{ user.phone }}</span></span>
          </div>
          <div class="card-actions" :id="isMobile && index === 0 ? 'tutorial-step-2' : undefined">
            <FfButton tamano="sm" @click="handleOpenRenew(user)">{{ t('renewBtn') }}</FfButton>
            <FfButton v-if="puedeEliminar" tamano="sm" variante="peligro" @click="confirmDelete(user)">{{ $tx('Eliminar', 'Delete') }}</FfButton>
          </div>
        </div>
      </div>

      <ReactivateAccountModal v-if="selectedRenewal" :inscripcion-id="selectedRenewal.id" :sede-id="sedeId()" @close="selectedRenewal = null" @reactivated="onReactivated" />

      <FfDialogo v-if="showDelete" :titulo="t('deleteTitle')" :subtitulo="selectedUser?.name || ''" ancho="md" :ocupado="deleting" @cerrar="showDelete = false">
        <div class="modal-body-custom">
          <p v-if="!multi">{{ t('deleteMsgPre') }} <span class="highlight-name">{{ selectedUser?.name }}</span> {{ t('deleteMsgPost') }}</p>
          <template v-else>
            <p><span class="highlight-name">{{ selectedUser?.name }}</span> {{ tx('tiene una membresía en varias sedes. ¿Dónde quieres eliminarla?', 'has a membership in several branches. Where do you want to delete it?') }}</p>
            <div class="del-options" role="radiogroup" :aria-label="tx('Alcance de la eliminación', 'Deletion scope')">
              <label class="del-option" :class="{ active: delAlcance === 'todas' }">
                <input v-model="delAlcance" type="radio" value="todas" />
                <span><strong>{{ tx('1) Eliminar en todas las sedes', '1) Delete in all branches') }}</strong><small>{{ tx('Se elimina la membresía completa:', 'The whole membership is deleted:') }} {{ multi.sedes.map(x => x.sede).join(', ') }}.</small></span>
              </label>
              <label class="del-option" :class="{ active: delAlcance === 'sedes' }">
                <input v-model="delAlcance" type="radio" value="sedes" />
                <span><strong>{{ tx('2) Eliminar solo en sedes elegidas', '2) Delete only in selected branches') }}</strong><small>{{ tx('Las demás sedes conservan la membresía con sus cobros y pagos.', 'The other branches keep the membership with its charges and payments.') }}</small></span>
              </label>
            </div>
            <div v-if="delAlcance === 'sedes'" class="del-sedes">
              <label v-for="sd in multi.sedes" :key="sd.ID_Sede" class="del-sede">
                <input v-model="delSedes" type="checkbox" :value="sd.ID_Sede" />
                <span>{{ sd.sede }}<em v-if="sd.actual"> · {{ tx('esta sede', 'this branch') }}</em><em v-if="sd.estatus === 'cambio_membresia'"> · {{ tx('pausada', 'paused') }}</em></span>
              </label>
              <p v-if="sedeConserva" class="del-hint">{{ tx('Conservará la membresía:', 'Membership stays at:') }} <strong>{{ sedeConserva.sede }}</strong></p>
              <p v-else class="del-hint warn">{{ tx('Elegiste todas las sedes: equivale a la opción 1.', 'You selected every branch: same as option 1.') }}</p>
              <label v-if="sedeConserva" class="del-rate">
                <span>{{ tx('Cambiar su membresía/tarifa en lo que se conserva (opcional)', 'Change the membership/rate for what remains (optional)') }}</span>
                <select v-model="delPrecio" :disabled="cargandoTarifasDel">
                  <option :value="null">{{ tx('Conservar tarifa actual', 'Keep current rate') }}</option>
                  <option v-for="tf in tarifasDel" :key="tf.ID_Precio" :value="tf.ID_Precio">{{ tf.Nombre_Paquete }} · ${{ Number(tf.Precio).toFixed(2) }}{{ tf.Acceso_Multisede ? ' · ' + tx('multi-sede', 'multi-branch') : '' }}</option>
                </select>
              </label>
            </div>
          </template>
        </div>
        <template #pie>
          <FfButton variante="secundario" :disabled="deleting" @click="showDelete = false">{{ t('cancelBtn') }}</FfButton>
          <FfButton
            variante="peligro"
            :disabled="deleting || cargandoSedes || (!!multi && delAlcance === 'sedes' && !delSedes.length)"
            :cargando="deleting || cargandoSedes"
            :texto-cargando="deleting ? (currentLang === 'en' ? 'Deleting...' : 'Eliminando...') : tx('Consultando sedes…', 'Checking branches…')"
            @click="executeDelete"
          >
            {{ t('confirmDeleteBtn') }}
          </FfButton>
        </template>
      </FfDialogo>
    </FfBitacoraShell>
  </component>
</template>

<script setup lang="ts">
import { traducir } from '@/i18n/traducir';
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
import ReactivateAccountModal from '@/components/GYM/Modal/AccountRecovery.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';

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
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
// La eliminación definitiva es solo de Propietario y Admin (backend: AutorizarRolGym).
const puedeEliminar = computed(() => roleKey.value === 'GYM_ACCOUNT' || roleKey.value === 'GYM_ADMIN');
const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

interface User {
  id: number;
  clienteId: number;
  name: string;
  email: string;
  expiredDate: string;
  mensualidad: string;
  debt: string;
  debtValue: number;
  status: string;
  phone: string;
  photo: string | null;
}

const selectedRenewal = ref<User | null>(null);
const onReactivated = async () => {
  selectedRenewal.value = null;
  toastRef.value?.notify?.('Cuenta reactivada correctamente.', 'success');
  await loadUsers();
};

const toastRef = ref<{ notify?: (message: string, type: string) => void } | null>(null);
const showDelete = ref(false);
const selectedUser = ref<User | null>(null);
const searchQuery = ref('');
const users = ref<User[]>([]);
const loading = ref(false);
const errorCarga = ref('');
const deleting = ref(false);
const tx = (es: string, en: string) => (currentLang.value === 'en' ? traducir(es, en) : es);

/* Membresía multi-sede: eliminar en todas las sedes o solo en las elegidas (con cambio de tarifa opcional). */
type SedeMembresia = { ID_Inscripto: number; ID_Sede: number; sede: string; estatus: string; origen: boolean; actual: boolean };
type Tarifa = { ID_Precio: number; Nombre_Paquete: string; Precio: number | string; Acceso_Multisede?: boolean };
const multi = ref<{ sedes: SedeMembresia[] } | null>(null);
const cargandoSedes = ref(false);
const delAlcance = ref<'todas' | 'sedes'>('sedes');
const delSedes = ref<number[]>([]);
const delPrecio = ref<number | null>(null);
const tarifasDel = ref<Tarifa[]>([]);
const cargandoTarifasDel = ref(false);
const PAUSADOS = ['Eliminado temporal', 'cambio_membresia'];
// Misma regla que el backend: se conserva el origen; si se borra, pasa a una sede activa, luego retirada, luego pausada.
const sedeConserva = computed<SedeMembresia | null>(() => {
  if (!multi.value) return null;
  const quedan = multi.value.sedes.filter(x => !delSedes.value.includes(x.ID_Sede));
  if (!quedan.length) return null;
  return quedan.find(x => x.origen) || quedan.find(x => !PAUSADOS.includes(x.estatus)) || quedan.find(x => x.estatus === 'Eliminado temporal') || quedan[0] || null;
});
const apiGet = async (path: string) => {
  const auth = getToken();
  if (!auth) throw new Error('Sesión caducada.');
  const res = await fetch(`${API}${path}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${auth}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.message || `Error HTTP ${res.status}`);
  return body;
};
watch(() => sedeConserva.value?.ID_Sede, async sede => {
  delPrecio.value = null;
  tarifasDel.value = [];
  if (!sede || !showDelete.value) return;
  cargandoTarifasDel.value = true;
  try {
    const data = await apiGet(`/api/gym/clientes/tarifas?sede_id=${encodeURIComponent(sede)}`);
    tarifasDel.value = (Array.isArray(data) ? data : []).filter((x: Tarifa) => Number(x.Precio) > 0);
  } catch { tarifasDel.value = []; }
  finally { cargandoTarifasDel.value = false; }
});

const langData = {
  es: {
    renewalsTitle: 'Renovaciones', renewalsSubtitle: 'Reactiva cuentas inactivas o retiradas temporalmente',
    searchPlaceholder: 'Buscar usuario...', monthly: 'Mensual', fortnightly: 'Quincenal',
    colPhoto: 'Foto', colName: 'Nombre', colEmail: 'Correo', colType: 'Pago',
    colExpiration: 'Vencimiento', colDebt: 'Adeudo', colActions: 'Acciones',
    expiresLabel: 'Vence', renewBtn: 'Reactivar', deleteBtn: 'Eliminar definitivamente',
    emptyState: 'No hay membresías que requieran renovación.', resultsLabel: 'resultados',
    pagination: 'Paginación', prevPage: 'Página anterior', nextPage: 'Página siguiente',
    statTotal: 'Total', statExpired: 'Inactivos', statPending: 'Retirados', statDebt: 'Adeudo total',
    deleteTitle: '¿Eliminar definitivamente?', deleteMsgPre: '¿Eliminar permanentemente a',
    deleteMsgPost: '? Se eliminará su inscripción y los registros asociados. No se puede deshacer.',
    cancelBtn: 'Cancelar', confirmDeleteBtn: 'Eliminar definitivamente',
    successDeleted: 'Inscripción eliminada definitivamente.', successRenewed: 'Membresía actualizada.',
    loading: 'Cargando renovaciones...', retry: 'Reintentar'
  },
  en: {
    renewalsTitle: 'Renewals', renewalsSubtitle: 'Reactivate inactive or temporarily removed accounts',
    searchPlaceholder: 'Search client...', monthly: 'Monthly', fortnightly: 'Fortnightly',
    colPhoto: 'Photo', colName: 'Name', colEmail: 'Email', colType: 'Payment',
    colExpiration: 'Expiration', colDebt: 'Debt', colActions: 'Actions',
    expiresLabel: 'Expires', renewBtn: 'Reactivate', deleteBtn: 'Delete permanently',
    emptyState: 'No memberships currently require renewal.', resultsLabel: 'results',
    pagination: 'Pagination', prevPage: 'Previous page', nextPage: 'Next page',
    statTotal: 'Total', statExpired: 'Inactive', statPending: 'Removed', statDebt: 'Total debt',
    deleteTitle: 'Delete permanently?', deleteMsgPre: 'Permanently delete',
    deleteMsgPost: '? The membership and related records will be deleted permanently.',
    cancelBtn: 'Cancel', confirmDeleteBtn: 'Delete permanently',
    successDeleted: 'Membership deleted permanently.', successRenewed: 'Membership updated.',
    loading: 'Loading renewals...', retry: 'Retry'
  }
} as const;

const t = (key: keyof typeof langData.es) => langData[currentLang.value === 'en' ? 'en' : 'es'][key] || langData.es[key];
const typeLabel = (p: string) => (p === 'Mensual' ? t('monthly') : p === 'Quincenal' ? t('fortnightly') : p);
const periodClass = (p: string) => (p === 'Mensual' ? 'type-mensual' : p === 'Quincenal' ? 'type-quincenal' : 'type-other');
const getDebtClass = (s: string) =>
  s === 'Inactivo' ? 'debt-inactive' : s === 'Próximo a vencer' ? 'debt-upcoming' : s === 'En tolerancia' ? 'debt-pending' : 'debt-pending';

type ApiRow = {
  ID_Inscripto: number | string;
  ID_Cliente: number | string;
  nombre: string;
  correo: string | null;
  celular: string | null;
  foto_url: string | null;
  fecha_vencimiento: string | null;
  fecha_inscripcion?: string | null;
  plan: string | null;
  periodo: string | null;
  cantidad_meses?: number | null;
  estatus_inscripcion?: string | null;
  saldo_a_pagar: number | string | null;
};

const API = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/i, '');

const getToken = (): string => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const v = store.getItem(key);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
    for (const storageKey of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const session = JSON.parse(store.getItem(storageKey) || 'null');
        const sessionToken = session?.token || session?.access_token || session?.accessToken;
        if (sessionToken) return String(sessionToken).replace(/^Bearer\s+/i, '');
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
      let value: unknown = raw;
      try {
        const obj: unknown = JSON.parse(raw);
        value = obj && typeof obj === 'object'
          ? ((obj as Record<string, unknown>).ID_Sede ?? (obj as Record<string, unknown>).sede_id ?? (obj as Record<string, unknown>).id ?? (obj as Record<string, unknown>).value)
          : obj;
      } catch {}
      const num = Number(value);
      if (Number.isInteger(num) && num > 0) return num;
    }
  }
  return 0;
};

const sedeEvento = ref(0);
const sedeId = (): number => {
  if (sedeEvento.value > 0) return sedeEvento.value;
  const fromUrl = Number(route.query.sede_id);
  if (Number.isInteger(fromUrl) && fromUrl > 0) return fromUrl;
  return getStoredSede() || 1;
};

const branchChange = (e: Event) => {
  const detail = (e as CustomEvent<Record<string, unknown>>).detail;
  const nested = detail?.sede && typeof detail.sede === 'object' ? (detail.sede as Record<string, unknown>) : {};
  const id = Number(detail?.sede_id ?? detail?.ID_Sede ?? detail?.id ?? detail?.sedeId ?? detail?.selectedSedeId ?? nested.ID_Sede ?? getStoredSede());
  sedeEvento.value = Number.isInteger(id) && id > 0 ? id : 0;
  void loadUsers();
};

const apiRequest = async <T>(path: string): Promise<T> => {
  const auth = getToken();
  if (!auth) throw new Error('No se encontró el token de sesión. Vuelve a iniciar sesión.');
  const r = await fetch(`${API}${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${auth}` },
    cache: 'no-store'
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.message || `HTTP ${r.status}: no se pudo consultar la sede ${sedeId()}.`);
  return d as T;
};

const formatDate = (value: string | null | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
};
const money = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Math.max(0, n));
const notifyError = (message: string) => {
  errorCarga.value = message;
  toastRef.value?.notify?.(message, 'error');
};

const avatarGradients = [
  'linear-gradient(135deg,#c43d5e,#8a2a40)', 'linear-gradient(135deg,#ea580c,#9a3412)',
  'linear-gradient(135deg,#db2777,#9d174d)', 'linear-gradient(135deg,#dc2626,#7f1d1d)',
  'linear-gradient(135deg,#6b6b6b,#262626)', 'linear-gradient(135deg,#059669,#064e3b)'
];
const avatarStyle = (id: number) => ({ backgroundImage: avatarGradients[Math.abs(id) % avatarGradients.length] });
const getInitials = (name: string) => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase();
};

const isMobile = ref(window.innerWidth <= 900);
const updateWidth = () => { isMobile.value = window.innerWidth <= 900; };

const handleLangChange = (e: Event) => {
  const v = (e as CustomEvent<{ idioma?: string }>).detail?.idioma || leerIdiomaRol();
  if (v) currentLang.value = v;
};

const pageSize = ref(DEFAULT_PAGE_SIZE);
const shellKpis = computed<BitacoraKpi[]>(() => stats.value.map((s) => ({
  etiqueta: t(s.key),
  valor: s.value,
  tono: s.tone === 'red' ? 'danger' : s.tone === 'orange' ? 'warn' : s.tone === 'green' ? 'ok' : 'info',
})));

const page = ref(1);
const totalPages = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize.value)));
const pagedUsers = computed(() => filteredUsers.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

const refreshVisible = () => { if (document.visibilityState === 'visible') void loadUsers(); };
const refreshFocus = () => { void loadUsers(); };

let loadSequence = 0;
const loadUsers = async (): Promise<void> => {
  const seq = ++loadSequence;
  loading.value = true;
  errorCarga.value = '';
  try {
    const res = await apiRequest<{ inscripciones: ApiRow[] }>(`/api/gym/reactivaciones?sede_id=${encodeURIComponent(sedeId())}`);
    if (!Array.isArray(res.inscripciones)) throw new Error('La API de ingresos no devolvió inscripciones[].');
    if (seq !== loadSequence) return;
    const candidatos = new Set(['Eliminado temporal', 'Inactivo']);
    users.value = res.inscripciones
      .filter(r => Number(r.ID_Inscripto) > 0 && candidatos.has(String(r.estatus_inscripcion || '')))
      .map(r => ({
        id: Number(r.ID_Inscripto),
        clienteId: Number(r.ID_Cliente),
        name: r.nombre || 'Sin nombre',
        email: r.correo || '',
        phone: r.celular || '',
        photo: r.foto_url || null,
        expiredDate: formatDate(r.fecha_vencimiento),
        mensualidad: String(r.periodo || '—'),
        status: String(r.estatus_inscripcion || 'Pendiente'),
        debtValue: Math.max(0, Number(r.saldo_a_pagar || 0)),
        debt: money(Number(r.saldo_a_pagar || 0))
      }));
  } catch (e) {
    if (seq !== loadSequence) return;
    users.value = [];
    notifyError(textoSeguro(e, 'Error consultando renovaciones.'));
  } finally {
    if (seq === loadSequence) loading.value = false;
  }
};

const filteredUsers = computed(() => {
  const q = searchQuery.value.toLocaleLowerCase().trim();
  return users.value.filter(u =>
    !q || [u.name, u.email, u.debt, u.phone, u.mensualidad, u.status, u.expiredDate, String(u.id)]
      .some(v => v.toLocaleLowerCase().includes(q))
  );
});

watch(totalPages, n => { if (page.value > n) page.value = n; });
watch(searchQuery, () => { page.value = 1; });

const stats = computed(() => {
  const l = filteredUsers.value;
  return [
    { key: 'statTotal' as const, value: String(l.length), tone: 'total' },
    { key: 'statExpired' as const, value: String(l.filter(u => u.status === 'Inactivo').length), tone: 'red' },
    { key: 'statPending' as const, value: String(l.filter(u => u.status === 'Eliminado temporal').length), tone: 'orange' },
    { key: 'statDebt' as const, value: money(l.reduce((a, u) => a + u.debtValue, 0)), tone: 'red' }
  ];
});

const handleOpenRenew = (user: User) => { selectedRenewal.value = user; };
const confirmDelete = async (user: User) => {
  if (!puedeEliminar.value) return;
  selectedUser.value = user;
  multi.value = null;
  delAlcance.value = 'sedes';
  delSedes.value = [];
  delPrecio.value = null;
  showDelete.value = true;
  cargandoSedes.value = true;
  try {
    const data = await apiGet(`/api/gym/reactivaciones/${user.id}/sedes?sede_id=${encodeURIComponent(sedeId())}`);
    if (data?.multisede && Array.isArray(data.sedes)) {
      multi.value = { sedes: data.sedes };
      const actual = data.sedes.find((x: SedeMembresia) => x.actual);
      delSedes.value = actual ? [actual.ID_Sede] : [];
    }
  } catch {
    multi.value = null; // sin información de sedes: eliminación normal en esta sede
  } finally {
    cargandoSedes.value = false;
  }
};

const executeDelete = async (): Promise<void> => {
  if (!puedeEliminar.value || !selectedUser.value || deleting.value) return;
  deleting.value = true;
  try {
    const auth = getToken();
    if (!auth) throw new Error('Sesión caducada.');
    const todas = !!multi.value && (delAlcance.value === 'todas' || !sedeConserva.value);
    const payload = multi.value
      ? { sede_id: sedeId(), alcance: todas ? 'todas' : 'sedes', sedes: todas ? [] : delSedes.value, id_precio_nuevo: todas ? null : delPrecio.value }
      : { sede_id: sedeId() };
    const res = await fetch(`${API}/api/gym/reactivaciones/${selectedUser.value.id}?sede_id=${encodeURIComponent(sedeId())}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${auth}`, 'X-Confirmar-Eliminacion': 'ELIMINAR' },
      body: JSON.stringify(payload)
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.message || `Error HTTP ${res.status}`);
    showDelete.value = false;
    selectedUser.value = null;
    multi.value = null;
    toastRef.value?.notify?.(body?.sedes_conservadas ? String(body.message) : t('successDeleted'), 'success');
    await loadUsers();
  } catch (e) {
    await loadUsers().catch(() => {});
    notifyError(textoSeguro(e, 'No se pudo retirar al cliente.'));
  } finally {
    deleting.value = false;
  }
};

onMounted(() => {
  currentLang.value = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  window.addEventListener('resize', updateWidth);
  window.addEventListener('sahwa:branch-changed', branchChange);
  window.addEventListener('focus', refreshFocus);
  document.addEventListener('visibilitychange', refreshVisible);
  void loadUsers();
});

onUnmounted(() => {
  loadSequence++;
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  window.removeEventListener('resize', updateWidth);
  window.removeEventListener('sahwa:branch-changed', branchChange);
  window.removeEventListener('focus', refreshFocus);
  document.removeEventListener('visibilitychange', refreshVisible);
});

watch(() => route.query.sede_id, () => { sedeEvento.value = 0; void loadUsers(); });
</script>

<style scoped>
* { box-sizing: border-box; }
.renew-state { display: block; margin-top: 5px; font-size: 0.6875rem; opacity: .7; }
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
.title-wrapper { min-width: 260px; display: flex; flex-direction: column; gap: 6px; }
.main-title {
  margin: 0; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading);
  font-size: clamp(1.9rem, 3vw, 2.55rem); font-weight: 400; line-height: 1; letter-spacing: 0.02em; text-transform: uppercase;
}
.title-underline { display: block; width: 58px; height: 3px; margin-top: 2px; border-radius: 999px; background: linear-gradient(90deg, var(--accent), transparent); }
.main-subtitle { max-width: 580px; margin: 1px 0 0; color: var(--muted); font-size: 0.82rem; font-weight: 500; line-height: 1.5; }
.actions-bar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.search-wrapper { position: relative; display: flex; align-items: center; min-width: 250px; }
.search-icon { position: absolute; z-index: 2; left: 14px; color: var(--muted); pointer-events: none; opacity: 0.75; }
.search-input {
  width: 260px; height: 44px; padding: 0 38px 0 40px;
  border: 1px solid var(--line); border-radius: var(--radius-small);
  background: var(--card-bg); color: var(--color-texto-general, #ffffff);
  font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500; outline: none;
  transition: width 0.2s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
.search-input::placeholder { color: var(--muted); opacity: 0.68; }
.search-input:hover { border-color: color-mix(in srgb, var(--color-texto-general, #ffffff) 25%, transparent); }
.search-input:focus { width: 290px; border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.search-clear {
  position: absolute; right: 10px; width: 22px; height: 22px;
  display: flex; align-items: center; justify-content: center;
  border: none; border-radius: 50%;
  background: color-mix(in srgb, var(--color-texto-general, #ffffff) 10%, transparent);
  color: var(--muted); cursor: pointer; transition: background 0.15s ease;
}
.search-clear:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 20%, transparent); }
.stats-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
.stat-card { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 3px; padding: 15px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); }
.stat-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--tone, var(--accent)); }
.stat-total { --tone: var(--accent); }
.stat-orange { --tone: var(--ui-warning); }
.stat-red { --tone: var(--ui-danger); }
.stat-value { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; white-space: nowrap; }
.stat-label { color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }
.desktop-only { display: block; }
.mobile-only { display: none; }
.table-container { position: relative; width: 100%; max-width: 100%; overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.18); }
.table-container::before { content: ''; position: absolute; z-index: 3; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--accent), transparent); opacity: 0.7; pointer-events: none; }
.user-table { width: 100%; border-collapse: collapse; color: var(--color-texto-general, #e5e7eb); text-align: left; }
.user-table thead { background: color-mix(in srgb, var(--card-bg) 95%, var(--color-texto-general, #ffffff)); }
.user-table th { padding: 15px 18px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.065em; text-transform: uppercase; white-space: nowrap; }
.user-table td { padding: 13px 18px; border-top: 1px solid var(--line-soft); font-size: 0.82rem; vertical-align: middle; }
.user-table tbody tr:first-child td { border-top: none; }
.user-table tbody tr { transition: background 0.17s ease, box-shadow 0.17s ease; }
@media (hover: hover) {
  .user-table tbody tr:hover { background: color-mix(in srgb, var(--accent) 5%, transparent); box-shadow: inset 3px 0 0 color-mix(in srgb, var(--accent) 80%, transparent); }
}
.table-footer { padding: 11px 18px; border-top: 1px solid var(--line-soft); color: var(--muted); font-size: 0.72rem; font-weight: 500; text-align: right; }
.avatar-small {
  width: 41px; height: 41px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 11px; color: #ffffff;
  font-size: 0.74rem; font-weight: 700; letter-spacing: 0.02em; box-shadow: 0 5px 14px rgba(0, 0, 0, 0.24);
}
.avatar-small img { width: 100%; height: 100%; object-fit: cover; }
.text-bold { color: var(--color-titulos, #ffffff); font-weight: 600; }
.text-muted { color: var(--muted); }
.type-chip {
  display: inline-flex; align-items: center; min-height: 26px; padding: 3px 10px;
  border: 1px solid var(--line); border-radius: 8px;
  background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent);
  color: var(--color-texto-general, #e5e7eb); font-size: 0.7rem; font-weight: 600; white-space: nowrap;
}
.status-badge { width: fit-content; min-height: 27px; display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px; border: 1px solid transparent; border-radius: 999px; font-size: 0.72rem; font-weight: 700; white-space: nowrap; }
.status-badge::before { content: ''; width: 6px; height: 6px; flex-shrink: 0; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 14%, transparent); }
.debt-pending { color: var(--ui-warning); border-color: color-mix(in srgb, var(--ui-warning) 25%, transparent); background: color-mix(in srgb, var(--ui-warning) 8%, transparent); }
.debt-inactive { color: var(--ui-danger); border-color: color-mix(in srgb, var(--ui-danger) 25%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.debt-default { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.badges-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.actions-cell { display: flex; align-items: center; gap: 7px; }
.icon-btn {
  width: 37px; height: 37px; display: inline-flex; align-items: center; justify-content: center; padding: 0;
  border: 1px solid var(--line); border-radius: 9px;
  background: color-mix(in srgb, var(--color-texto-general, #ffffff) 2.5%, transparent);
  color: var(--muted); cursor: pointer;
  transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}
.icon-btn svg { width: 17px; height: 17px; }
.icon-btn:not(.delete-icon-btn):hover { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 42%, transparent); background: color-mix(in srgb, var(--ui-accent) 10%, transparent); box-shadow: 0 5px 13px color-mix(in srgb, var(--ui-accent) 8%, transparent); transform: translateY(-1px); }
.delete-icon-btn:hover { color: var(--ui-danger); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 40%, transparent); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 9%, transparent); box-shadow: 0 5px 13px color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 8%, transparent); transform: translateY(-1px); }
.icon-btn:active { transform: translateY(0); }
.empty-state-cell { padding: 0 !important; border-top: none !important; }
.empty-state, .empty-state-mobile { min-height: 260px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 45px 20px; color: var(--muted); font-size: 0.82rem; font-weight: 500; text-align: center; }
.empty-state svg, .empty-state-mobile svg { opacity: 0.4; }
.card-meta { display: flex; flex-direction: column; gap: 7px; color: var(--muted); font-size: 0.78rem; }
.meta-row { min-width: 0; display: flex; align-items: center; gap: 7px; }
.meta-row svg { flex-shrink: 0; opacity: 0.65; }
.email-text { overflow-wrap: anywhere; color: var(--ui-accent); }
.expiration-warning, .vence-label { color: var(--ff-tono-naranja); }
.expiration-warning { font-weight: 500; }
.vence-label { font-weight: 600; }
.phone-text { color: var(--muted); }
.modal-wrapper { position: fixed; z-index: 9999; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(0, 0, 0, 0.78); }
.modal-body-custom { padding: 10px 5px; color: var(--color-texto-general, #ffffff); text-align: center; }
.modal-icon-container { width: 54px; height: 54px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; border-radius: 15px; }
.danger-bg { border: 1px solid color-mix(in srgb, var(--ui-danger) 20%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.modal-body-custom h2 { margin: 0 0 9px; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; }
.modal-body-custom p { margin: 0 0 22px; color: var(--muted); font-size: 0.8rem; line-height: 1.6; }
.highlight-name { color: var(--color-titulos, #ffffff); font-weight: 700; }
.modal-buttons { display: flex; gap: 10px; }
.del-options { display: flex; flex-direction: column; gap: 8px; margin: 0 0 14px; text-align: left; }
.del-option { display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px; border: 1px solid var(--line); border-radius: 12px; cursor: pointer; transition: border-color 0.16s ease, background 0.16s ease; }
.del-option.active { border-color: color-mix(in srgb, var(--accent) 70%, transparent); background: color-mix(in srgb, var(--accent) 8%, transparent); }
.del-option input { margin-top: 3px; accent-color: var(--accent); }
.del-option strong { display: block; color: var(--color-titulos, #ffffff); font-size: 0.84rem; }
.del-option small { display: block; color: var(--muted); font-size: 0.76rem; line-height: 1.45; }
.del-sedes { display: flex; flex-direction: column; gap: 6px; margin: 0 0 18px; padding: 12px; border: 1px dashed var(--line); border-radius: 12px; text-align: left; }
.del-sede { display: flex; align-items: center; gap: 8px; color: var(--color-texto-general, #ffffff); font-size: 0.82rem; cursor: pointer; }
.del-sede input { accent-color: var(--accent); }
.del-sede em { color: var(--muted); font-style: normal; }
.del-hint { margin: 6px 0 0 !important; color: var(--muted); font-size: 0.78rem !important; }
.del-hint.warn { color: color-mix(in srgb, var(--ui-warning) 80%, #fff); }
.del-rate { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; color: var(--muted); font-size: 0.78rem; }
.del-rate select { min-height: 38px; padding: 0 10px; border: 1px solid var(--line); border-radius: 10px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); color: var(--color-texto-general, #ffffff); font: inherit; }
.del-rate select option { background: var(--ui-bg); }
.btn-modal { min-height: 42px; flex: 1; padding: 0 16px; border-radius: 10px; font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 650; cursor: pointer; transition: background 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease; }
.btn-modal.secondary { border: 1px solid var(--line); background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); color: var(--color-texto-general, #d1d5db); }
.btn-modal.secondary:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 8%, transparent); transform: translateY(-1px); }
.btn-modal.danger { border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 75%, transparent); background: color-mix(in srgb, var(--ui-danger) 70%, #000); color: #ffffff; }
.btn-modal.danger:hover { background: color-mix(in srgb, var(--ui-danger) 85%, #000); box-shadow: 0 6px 16px color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 20%, transparent); transform: translateY(-1px); }
:deep(.notification-container), :deep(.toast-container) {
  width: calc(100% - 32px) !important; max-width: 480px !important; box-sizing: border-box !important;
  left: 50% !important; right: auto !important; margin: 0 auto !important; transform: translateX(-50%) !important;
}
.pop-enter-active, .pop-leave-active { transition: opacity 0.2s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
.search-input:focus-visible, .icon-btn:focus-visible, .action-chip:focus-visible,
.btn-modal:focus-visible, .search-clear:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

@media (max-width: 1100px) {
  .main-content { padding: 30px 24px 48px; }
  .header-section { align-items: flex-start; flex-direction: column; gap: 17px; }
  .actions-bar { width: 100%; }
  .search-wrapper { width: 100%; }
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
  .actions-bar { width: 100%; }
  .search-wrapper { width: 100%; min-width: 0; }
  .search-input, .search-input:focus { width: 100%; max-width: 100%; }
  .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-bottom: 14px; }
  .stat-card { padding: 12px 14px; }
  .stat-value { font-size: 1.2rem; }
  .user-card { position: relative; width: 100%; overflow: hidden; margin-bottom: 11px; padding: 16px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 9px 28px rgba(0, 0, 0, 0.17); }
  .user-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--accent); }
  .user-card.card-debt-pending::before { background: var(--ui-warning); }
  .user-card.card-debt-inactive::before { background: var(--ui-danger); }
  .user-card.card-debt-default::before { background: var(--ui-success); }
  .card-top-section { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 13px; }
  .user-card .avatar-small { width: 44px; height: 44px; border-radius: 12px; font-size: 0.78rem; }
  .card-user-titles { min-width: 0; display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 7px; }
  .name-text { width: 100%; overflow: hidden; color: var(--color-titulos, #ffffff); font-size: 0.88rem; font-weight: 600; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
  .card-meta { display: grid; gap: 8px; margin-bottom: 13px; padding: 11px 12px; border: 1px solid var(--line-soft); border-radius: 11px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 2%, transparent); font-size: 0.75rem; }
  .email-text { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
  .card-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding-top: 12px; border-top: 1px solid var(--line-soft); }
  .action-chip {
    min-width: 0; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 8px 10px;
    border: 1px solid var(--line); border-radius: 9px; font-family: var(--ff-font-body); font-size: 0.75rem; font-weight: 600; cursor: pointer;
    transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
  }
  .action-chip svg { flex-shrink: 0; }
  .btn-renew-chip { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 20%, transparent); background: color-mix(in srgb, var(--ui-accent) 6%, transparent); }
  .btn-renew-chip:hover { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 40%, transparent); background: color-mix(in srgb, var(--ui-accent) 12%, transparent); transform: translateY(-1px); }
  .btn-delete-chip { color: var(--ui-danger); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 18%, transparent); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 5%, transparent); }
  .btn-delete-chip:hover { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 40%, transparent); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 11%, transparent); transform: translateY(-1px); }
  .empty-state-mobile { min-height: 240px; margin-top: 8px; border: 1px dashed var(--line); border-radius: var(--radius); background: var(--card-bg); }
}
@media (max-width: 560px) {
  .main-content { padding: 17px 11px 30px; }
  .main-title { font-size: 1.7rem; }
  .user-card { padding: 15px; }
}
@media (max-width: 380px) {
  .main-content { padding-left: 9px; padding-right: 9px; }
  .main-title { font-size: 1.55rem; }
  .stat-value { font-size: 1.05rem; }
  .card-actions { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .search-input, .user-table tbody tr, .icon-btn, .action-chip, .btn-modal,
  .pop-enter-active, .pop-leave-active { transition: none !important; }
}
.data-message { padding: 10px 14px; margin: 8px 0 14px; border: 1px solid color-mix(in srgb, var(--ui-accent) 25%, transparent); border-radius: 10px; color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 6%, transparent); font-size: .82rem; }
.data-message.error { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); border-color: color-mix(in srgb, var(--ui-danger) 35%, transparent); }
.data-message button { margin-left: 8px; cursor: pointer; color: inherit; border: 0; background: transparent; text-decoration: underline; }
.avatar-small { overflow: hidden; }
.avatar-small img { width: 100%; height: 100%; object-fit: cover; }
.type-chip { font-weight: 750; border-radius: 8px; }
.type-mensual { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); border-color: color-mix(in srgb, var(--ui-danger) 48%, transparent); background: color-mix(in srgb, var(--ui-danger) 17%, transparent); }
.type-quincenal { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 50%, transparent); background: color-mix(in srgb, var(--ui-accent) 17%, transparent); }
.type-other { color: color-mix(in srgb, var(--ui-danger) 40%, #fff); border-color: color-mix(in srgb, var(--ui-danger) 35%, transparent); background: color-mix(in srgb, var(--ui-danger) 12%, transparent); }
.debt-upcoming { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 30%, transparent); background: color-mix(in srgb, var(--ui-accent) 9%, transparent); }
.user-card.card-debt-upcoming::before { background: var(--ui-accent); }
</style>