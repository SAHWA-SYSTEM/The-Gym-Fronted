<template>
  <component :is="HeadingComponent">
    <FfBitacoraShell
      icono="calendario"
      :eyebrow="tx('Reportes / Eventos', 'Reports / Events')"
      :titulo="tx('Ingresos de eventos', 'Event income')"
      :subtitulo="tx('Consulta los pagos de reservaciones de eventos por sucursal y mes.', 'Review event booking payments by branch and month.')"
      :kpis="shellKpis"
      hoja-excel="eventos"
      :sede-id="Number(branch) || null"
      :cargando="loading && !records.length"
      :error="loadError"
      :vacio="!loading && !loadError && filtered.length === 0"
      :titulo-vacio="showAllMonths ? tx('No se encontraron pagos de eventos.', 'No event payments found.') : tx('No hay ingresos de eventos en este mes.', 'No event income recorded in this month.')"
      @reintentar="loadRecords"
    >
      <template #filtros>
        <FfField
          v-model="branch"
          as="select"
          :label="tx('Sucursal', 'Branch')"
          :options="branches.map((s) => ({ value: String(s.id), label: s.nombre }))"
        />
        <FfField
          v-model="methodFilter"
          as="select"
          :label="tx('Método', 'Method')"
          :options="[
            { value: '', label: tx('Todos los métodos', 'All methods') },
            { value: 'Efectivo', label: tx('Efectivo', 'Cash') },
            { value: 'Transferencia', label: tx('Transferencia', 'Transfer') },
          ]"
        />
        <FfField
          v-model="eventFilter"
          as="select"
          :label="tx('Evento', 'Event')"
          :options="[
            { value: '', label: tx('Todos los eventos', 'All events') },
            ...eventNames.map((ev) => ({ value: ev, label: ev })),
          ]"
        />
        <FfField
          v-model="search"
          type="search"
          :label="tx('Buscar', 'Search')"
          :placeholder="tx('Cliente, evento o folio…', 'Client, event or reference…')"
        />
        <FfButton v-if="hasFilters" variante="fantasma" tamano="sm" @click="reset">{{ tx('Limpiar', 'Clear') }}</FfButton>
      </template>

      <template #subbarra>
        <section class="month-bar" :aria-label="tx('Periodo de ingresos', 'Income period')">
          <div class="month-label">
            <span class="month-kicker">{{ tx('Periodo de ingresos', 'Income period') }}</span>
            <span class="month-name">{{ showAllMonths ? tx('Historial completo', 'Full history') : monthLabel }}</span>
            <span class="month-range">{{ showAllMonths ? tx('TODOS LOS MESES REGISTRADOS', 'ALL RECORDED MONTHS') : rangeLabel }}</span>
          </div>
          <div class="month-controls">
            <div class="month-nav">
              <button class="nav-btn" type="button" :aria-label="tx('Mes anterior', 'Previous month')" @click="shiftMonth(-1)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <button class="nav-btn nav-today" type="button" :disabled="!showAllMonths && isCurrentMonth" @click="goToday">{{ tx('Este mes', 'This month') }}</button>
              <button class="nav-btn" type="button" :aria-label="tx('Mes siguiente', 'Next month')" :disabled="showAllMonths || isCurrentMonth" @click="shiftMonth(1)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
              <button class="nav-btn nav-all" :class="{ active: showAllMonths }" type="button" @click="toggleAllMonths">{{ tx('Todos', 'All') }}</button>
            </div>
            <label class="month-picker">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              <input type="month" :value="monthValue" :max="maxMonthValue" :aria-label="tx('Elegir mes', 'Pick month')" @change="pickMonth">
            </label>
          </div>
        </section>
      </template>

      <template #vacio-acciones>
        <FfButton v-if="hasFilters" variante="secundario" tamano="sm" @click="reset">{{ tx('Limpiar filtros', 'Clear filters') }}</FfButton>
      </template>

      <!-- Paginación arriba de la tabla -->
      <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="filtered.length" :lang="lang" />
      <div class="table-container desktop-only" :id="!isMobile ? 'tutorial-step-1' : undefined">
        <table class="user-table">
          <thead>
            <tr>
              <th>{{ tx('Cliente', 'Client') }}</th>
              <th>{{ tx('Evento', 'Event') }}</th>
              <th>{{ tx('Fecha evento', 'Event date') }}</th>
              <th>{{ tx('Fecha pago', 'Payment date') }}</th>
              <th>{{ tx('Método', 'Method') }}</th>
              <th>{{ tx('Folio', 'Reference') }}</th>
              <th class="th-right">{{ tx('Monto', 'Amount') }}</th>
              <th class="th-right"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(x, index) in paged" :key="x.id">
              <td>
                <div class="person-cell">
                  <div class="avatar-small" :style="avatarStyle(x.clienteId)">{{ getInitials(x.cliente) }}</div>
                  <div class="person-info">
                    <span class="text-bold">{{ x.cliente }}</span>
                    <span class="text-muted small">{{ x.correo }}</span>
                  </div>
                </div>
              </td>
              <td><span class="type-chip">{{ x.evento }}</span></td>
              <td class="text-muted nowrap">{{ x.fechaClase }}</td>
              <td class="text-muted nowrap">{{ x.fechaPago }}</td>
              <td>
                <span :class="['status-badge2', x.metodo === 'Efectivo' ? 'tag-green' : 'tag-blue']">
                  {{ methodLabel(x.metodo) }}
                </span>
              </td>
              <td class="text-muted nowrap mono">{{ x.folio }}</td>
              <td class="td-right"><span class="status-badge income">{{ money(x.monto) }}</span></td>
              <td class="td-right">
                <div class="details-cell" :id="!isMobile && index === 0 ? 'tutorial-step-2' : undefined">
                  <button class="btn-link" type="button" @click="selected = x">{{ tx('Ver detalle', 'View') }}</button>
                </div>
              </td>
            </tr>
            <tr v-if="filtered.length === 0">
              <td colspan="8" class="empty-state-cell">
                <div class="empty-state">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  <span>{{ showAllMonths ? tx('No se encontraron pagos de eventos.', 'No event payments found.') : tx('No hay ingresos de eventos en este mes.', 'No event income recorded in this month.') }}</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="table-footer">{{ filtered.length }} {{ tx('registros', 'records') }}</div>
      </div>

      <div class="mobile-only">
        <div v-for="(x, index) in paged" :key="x.id" class="user-card" :id="isMobile && index === 0 ? 'tutorial-step-1' : undefined">
          <div class="card-top-section">
            <div class="avatar-small" :style="avatarStyle(x.clienteId)">{{ getInitials(x.cliente) }}</div>
            <div class="card-user-titles">
              <div class="text-bold name-text">{{ x.cliente }}</div>
              <div class="badges-row">
                <span :class="['status-badge2', x.metodo === 'Efectivo' ? 'tag-green' : 'tag-blue']">{{ methodLabel(x.metodo) }}</span>
                <span class="type-chip">{{ x.evento }}</span>
              </div>
            </div>
            <span class="status-badge income">{{ money(x.monto) }}</span>
          </div>
          <div class="card-meta">
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>{{ tx('Evento', 'Event') }}: {{ x.fechaClase }}</span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>{{ tx('Pagado', 'Paid') }}: {{ x.fechaPago }}</span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h5"/></svg>{{ tx('Folio', 'Ref') }}: <span class="mono">{{ x.folio }}</span></span>
          </div>
          <button class="btn-card" type="button" :id="isMobile && index === 0 ? 'tutorial-step-2' : undefined" @click="selected = x">{{ tx('Ver detalle', 'View') }}</button>
        </div>
        <div v-if="filtered.length === 0" class="empty-state-mobile">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <span>{{ showAllMonths ? tx('No se encontraron pagos de eventos.', 'No event payments found.') : tx('No hay ingresos de eventos en este mes.', 'No event income recorded in this month.') }}</span>
        </div>
      </div>


      <FfDialogo
        v-if="selected"
        :titulo="selected.cliente"
        :subtitulo="`${tx('Pago de evento', 'Event payment')} · #${selected.id}`"
        ancho="md"
        @cerrar="selected = null"
      >
        <div class="detail-hero">
          <div class="hero-card hero-ok">
            <span class="hero-label">{{ tx('Monto pagado', 'Amount paid') }}</span>
            <strong class="hero-value">{{ money(selected.monto) }}</strong>
          </div>
          <div class="hero-card hero-neutral">
            <span class="hero-label">{{ tx('Folio / Referencia', 'Reference') }}</span>
            <strong class="hero-value hero-sm mono">{{ selected.folio }}</strong>
          </div>
        </div>
        <dl class="detail-grid">
          <div class="detail-item" v-for="r in detailRows" :key="r.k">
            <dt>{{ r.k }}</dt>
            <dd>{{ r.v || '—' }}</dd>
          </div>
        </dl>
        <template #pie>
          <FfButton variante="secundario" @click="selected = null">{{ tx('Cerrar', 'Close') }}</FfButton>
        </template>
      </FfDialogo>
    </FfBitacoraShell>
  </component>
</template>

<script setup lang="ts">
import { traducir } from '@/i18n/traducir';
import { textoSeguro } from '@/utils/erroresApi';
import AppPagination from '@/components/ui/AppPagination.vue';
import FfBitacoraShell, { type BitacoraKpi } from '@/components/ui/FfBitacoraShell.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import { DEFAULT_PAGE_SIZE } from '@/composables/usePagination';
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
// @ts-ignore: useLang.js no trae archivo de tipos
import { useLang } from '@/components/GYM/Settings/useLang.js';

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN';

const HEADINGS: Record<RoleKey, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
};

const route = useRoute();
const roleKey = computed<RoleKey>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return r === 'GYM_ADMIN' ? 'GYM_ADMIN' : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);

const leerIdiomaRol = (): string =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const { lang: composableLang } = useLang();
const idiomaRol = ref(leerIdiomaRol());
const lang = computed(() => idiomaRol.value || composableLang.value || 'es');

const handleLangChange = (e: Event) => {
  const nuevo = (e as CustomEvent<{ idioma?: string }>).detail?.idioma || leerIdiomaRol();
  if (nuevo) idiomaRol.value = nuevo;
};

watch(roleKey, () => {
  idiomaRol.value = leerIdiomaRol();
});

const tx = (es: string, en: string) => (lang.value === 'en' ? traducir(es, en) : es);

interface EventIncome {
  id: number;
  sedeId: number;
  actividadId: number;
  clienteId: number;
  cliente: string;
  correo: string;
  evento: string;
  fechaClaseISO: string;
  fechaClase: string;
  fechaPagoISO: string;
  fechaPago: string;
  monto: number;
  metodo: string;
  folio: string;
}

const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') selected.value = null; };
const isMobile = ref<boolean>(window.innerWidth <= 900);
const updateWidth = (): void => { isMobile.value = window.innerWidth <= 900; };

const pad = (n: number): string => String(n).padStart(2, '0');
const hoyGym = () => {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const num = (t: string) => Number(partes.find(p => p.type === t)?.value ?? 0);
  return { y: num('year'), m: num('month'), d: num('day') };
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
const locale = computed(() => (lang.value === 'en' ? 'en-US' : 'es-MX'));
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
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
const toggleAllMonths = (): void => { showAllMonths.value = !showAllMonths.value; };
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

const records = ref<EventIncome[]>([]);
const branches = ref<{ id: number; nombre: string }[]>([]);
const branch = ref('1');
const sedeEvento = ref(0);
const methodFilter = ref('');
const eventFilter = ref('');
const search = ref('');
const page = ref(1);
const selected = ref<EventIncome | null>(null);
const loading = ref(false);
const loadError = ref('');

const money = (n: number) => new Intl.NumberFormat(lang.value === 'en' ? 'en-US' : 'es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n) || 0);
const formatDate = (value: string | null | undefined): string => {
  const raw = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '—';
  const [y, m, d] = raw.split('-');
  return `${d}/${m}/${y}`;
};
const methodLabel = (m: string) => (m === 'Efectivo' ? tx('Efectivo', 'Cash') : m === 'Transferencia' ? tx('Transferencia', 'Transfer') : m);

const sedeActiva = (): number => {
  if (sedeEvento.value > 0) return sedeEvento.value;
  const query = Number(route.query.sede_id);
  if (Number.isInteger(query) && query > 0) return query;
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id']) {
      const raw = store.getItem(key);
      if (!raw) continue;
      try {
        const o = JSON.parse(raw);
        const v = typeof o === 'object' && o ? (o.ID_Sede ?? o.sede_id ?? o.id ?? o.value) : o;
        const id = Number(v);
        if (Number.isInteger(id) && id > 0) return id;
      } catch {
        const id = Number(raw);
        if (Number.isInteger(id) && id > 0) return id;
      }
    }
  }
  return 1;
};

const eventNames = computed(() => [...new Set(records.value.map(r => r.evento).filter(Boolean))].sort());

const scopedByMonth = computed(() => {
  if (showAllMonths.value) return records.value;
  const key = monthValue.value;
  return records.value.filter(r => r.fechaPagoISO.startsWith(key));
});

const filtered = computed(() => {
  const term = search.value.toLowerCase().trim();
  return scopedByMonth.value.filter(x =>
    (!methodFilter.value || x.metodo === methodFilter.value) &&
    (!eventFilter.value || x.evento === eventFilter.value) &&
    (!term || [x.cliente, x.correo, x.evento, x.folio, x.metodo, x.fechaClase, x.fechaPago].join(' ').toLowerCase().includes(term))
  );
});

const pageSize = ref(DEFAULT_PAGE_SIZE);
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)));
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
const hasFilters = computed(() => !!(search.value || methodFilter.value || eventFilter.value));
const reset = () => { search.value = ''; methodFilter.value = ''; eventFilter.value = ''; };
watch([search, branch, methodFilter, eventFilter, monthValue, showAllMonths], () => { page.value = 1; });
watch(totalPages, n => { if (page.value > n) page.value = n; });

const totalRecaudado = computed(() => filtered.value.reduce((a, x) => a + x.monto, 0));
const totalEfectivo = computed(() => filtered.value.filter(x => x.metodo === 'Efectivo').reduce((a, x) => a + x.monto, 0));
const totalTransferencia = computed(() => filtered.value.filter(x => x.metodo === 'Transferencia').reduce((a, x) => a + x.monto, 0));

const stats = computed(() => [
  { label: tx('Ingresos de eventos', 'Event income'), value: money(totalRecaudado.value), tone: 'green' },
  { label: tx('Pagos registrados', 'Recorded payments'), value: String(filtered.value.length), tone: 'purple' },
  { label: tx('Efectivo', 'Cash'), value: money(totalEfectivo.value), tone: 'blue' },
  { label: tx('Transferencia', 'Transfer'), value: money(totalTransferencia.value), tone: 'orange' }
]);

const shellKpis = computed<BitacoraKpi[]>(() => stats.value.map((s) => ({
  etiqueta: s.label,
  valor: s.value,
  tono: s.tone === 'green' ? 'ok' : s.tone === 'orange' ? 'warn' : s.tone === 'red' ? 'danger' : 'info',
})));

const detailRows = computed(() => {
  const s = selected.value;
  if (!s) return [];
  const sedeNombre = branches.value.find(b => b.id === s.sedeId)?.nombre || `Sede ${s.sedeId}`;
  return [
    { k: tx('Evento', 'Event'), v: s.evento },
    { k: tx('Sucursal', 'Branch'), v: sedeNombre },
    { k: tx('Correo del cliente', 'Client email'), v: s.correo },
    { k: tx('Fecha del evento', 'Event date'), v: s.fechaClase },
    { k: tx('Fecha de pago', 'Payment date'), v: s.fechaPago },
    { k: tx('Método de pago', 'Payment method'), v: methodLabel(s.metodo) }
  ];
});

const avatarGradients = [
  'linear-gradient(135deg, #c43d5e, #8a2a40)',
  'linear-gradient(135deg, #ea580c, #9a3412)',
  'linear-gradient(135deg, #db2777, #9d174d)',
  'linear-gradient(135deg, #dc2626, #7f1d1d)',
  'linear-gradient(135deg, #6b6b6b, #262626)',
  'linear-gradient(135deg, #059669, #064e3b)'
];
const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
};
const avatarStyle = (id: number) => ({ backgroundImage: avatarGradients[Math.abs(id) % avatarGradients.length] });

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const token = (): string => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['auth_token', 'token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const v = store.getItem(key);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const p = JSON.parse(store.getItem(key) || 'null');
        const v = p?.token || p?.access_token || p?.accessToken;
        if (v) return String(v).replace(/^Bearer\s+/i, '');
      } catch {}
    }
  }
  return '';
};

let activeRequest = 0;
const authGet = async (path: string) => {
  const t = token();
  if (!t) throw new Error('Inicia sesión nuevamente para consultar los ingresos de eventos.');
  const res = await fetch(`${API}/api/gym/${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${t}` },
    cache: 'no-store'
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Error HTTP ${res.status}`);
  return data;
};

const loadBranches = async (): Promise<void> => {
  try {
    const d = await authGet('sedes');
    branches.value = (Array.isArray(d) ? d : (d.sedes || [])).map((x: any) => {
      const id = Number(x.ID_Sede ?? x.id);
      return { id, nombre: String(x.Sede_Colonia || x.nombre || `Sede ${id}`) };
    }).filter((x: { id: number }) => Number.isInteger(x.id) && x.id > 0);
    const current = sedeActiva();
    if (branches.value.some(x => x.id === current)) branch.value = String(current);
    else if (branches.value.length) branch.value = String(branches.value[0]?.id);
    else loadError.value = 'No hay sedes registradas para este gimnasio.';
  } catch (e: any) {
    loadError.value = textoSeguro(e, 'No fue posible consultar las sedes.');
  }
};

const loadRecords = async (): Promise<void> => {
  const request = ++activeRequest;
  if (!branches.value.some(x => x.id === Number(branch.value))) {
    records.value = [];
    loadError.value = 'Selecciona una sede autorizada.';
    loading.value = false;
    return;
  }
  loading.value = true;
  loadError.value = '';
  records.value = [];
  try {
    const d = await authGet(`eventos-reservas/ingresos?sede_id=${encodeURIComponent(branch.value)}`);
    if (request !== activeRequest) return;
    const rows = Array.isArray(d.ingresos_eventos) ? d.ingresos_eventos : [];
    records.value = rows.map((r: any): EventIncome => {
      const nombre = [r.Nombre, r.Apellido_P, r.Apellido_M].filter(Boolean).join(' ').trim() || `Cliente #${r.ID_Cliente}`;
      const fechaPagoRaw = String(r.Fecha_Pago || '');
      return {
        id: Number(r.ID_Ingreso_Evento),
        sedeId: Number(r.ID_Sede ?? branch.value),
        actividadId: Number(r.ID_Actividad ?? 0),
        clienteId: Number(r.ID_Cliente ?? 0),
        cliente: nombre,
        correo: String(r.Correo_Electronico || '—'),
        evento: String(r.Nombre_Evento || 'Evento'),
        fechaClaseISO: String(r.Fecha_Clase || '').slice(0, 10),
        fechaClase: formatDate(r.Fecha_Clase),
        fechaPagoISO: fechaPagoRaw.slice(0, 10),
        fechaPago: formatDate(fechaPagoRaw),
        monto: Number(r.Monto ?? 0),
        metodo: String(r.Metodo_Pago || 'Efectivo'),
        folio: String(r.Folio_Referencia || '—')
      };
    });
  } catch (e: any) {
    if (request === activeRequest) loadError.value = textoSeguro(e, 'No fue posible cargar los ingresos de eventos.');
  } finally {
    if (request === activeRequest) loading.value = false;
  }
};

const cambioSede = (event?: Event): void => {
  const detail = (event as CustomEvent<Record<string, unknown>> | undefined)?.detail;
  const id = Number(detail?.sede_id ?? detail?.sedeId ?? detail?.selectedSedeId ?? detail?.ID_Sede ?? detail?.id ?? 0);
  sedeEvento.value = Number.isInteger(id) && id > 0 ? id : 0;
  const next = sedeActiva();
  if (branches.value.some(s => s.id === next) && branch.value !== String(next)) branch.value = String(next);
};

watch(branch, () => { selected.value = null; eventFilter.value = ''; void loadRecords(); });
watch(() => route.query.sede_id, () => { sedeEvento.value = 0; cambioSede(); });

onMounted(async () => {
  idiomaRol.value = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('keydown', onEsc);
  window.addEventListener('resize', updateWidth);
  window.addEventListener('sahwa:branch-changed', cambioSede);
  await loadBranches();
  if (branches.value.some(x => x.id === Number(branch.value)) && !loading.value) await loadRecords();
});

onUnmounted(() => {
  activeRequest++;
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('keydown', onEsc);
  window.removeEventListener('resize', updateWidth);
  window.removeEventListener('sahwa:branch-changed', cambioSede);
});
</script>

<style scoped>
* { box-sizing: border-box; }
.main-content {
  --tone-main: var(--ui-success);
  --accent: var(--color-highlight, #d4d4d4);
  --income: var(--ui-success);
  --card-bg: var(--bg-cards, #121416);
  --radius: var(--app-border-radius, 14px);
  --radius-small: 10px;
  --line: color-mix(in srgb, var(--color-texto-general, #94a3b8) 16%, transparent);
  --line-soft: color-mix(in srgb, var(--color-texto-general, #94a3b8) 9%, transparent);
  --muted: color-mix(in srgb, var(--color-texto-general, #94a3b8) 68%, transparent);
  width: 100%; max-width: 1500px; margin: 0 auto; padding: 34px 36px 55px;
  color: var(--color-texto-general, #e5e7eb);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
}
.header-section { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 20px; }
.title-wrapper { min-width: 240px; display: flex; flex-direction: column; gap: 6px; }
.main-title { margin: 0; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: clamp(1.9rem, 3vw, 2.55rem); font-weight: 400; line-height: 1; letter-spacing: 0.02em; text-transform: uppercase; }
.title-underline { display: block; width: 58px; height: 3px; margin-top: 2px; border-radius: 999px; background: linear-gradient(90deg, var(--tone-main), transparent); }
.main-subtitle { max-width: 560px; margin: 1px 0 0; color: var(--muted); font-size: 0.82rem; font-weight: 500; line-height: 1.5; }
.actions-bar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
.search-wrapper, .select-wrapper { position: relative; display: flex; align-items: center; }
.search-icon, .select-icon { position: absolute; z-index: 2; left: 14px; color: var(--muted); pointer-events: none; opacity: 0.75; }
.select-arrow { position: absolute; z-index: 2; right: 14px; color: var(--muted); pointer-events: none; opacity: 0.75; }
.search-input, .status-select { height: 44px; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); color: var(--color-texto-general, #ffffff); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500; outline: none; transition: width 0.2s ease, border-color 0.18s ease, box-shadow 0.18s ease; }
.search-input:hover, .status-select:hover { border-color: color-mix(in srgb, var(--color-texto-general, #ffffff) 25%, transparent); }
.search-input:focus, .status-select:focus { border-color: var(--tone-main); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tone-main) 16%, transparent); }
.search-input { width: 240px; padding: 0 38px 0 40px; }
.search-input:focus { width: 270px; }
.search-input::placeholder { color: var(--muted); opacity: 0.68; }
.search-clear { position: absolute; right: 10px; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; border: none; border-radius: 50%; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 10%, transparent); color: var(--muted); cursor: pointer; }
.search-clear:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 20%, transparent); }
.status-select { min-width: 185px; padding: 0 38px 0 40px; appearance: none; -webkit-appearance: none; cursor: pointer; color-scheme: dark; }
.status-select option { background: var(--ui-bg); color: #ffffff; }
.btn-ghost { height: 44px; padding: 0 14px; border: 1px solid var(--line); border-radius: var(--radius-small); background: transparent; color: var(--muted); font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 600; cursor: pointer; }
.btn-ghost:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 6%, transparent); color: var(--color-texto-general, #ffffff); }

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
.month-picker { position: relative; display: flex; align-items: center; color: var(--muted); }
.month-picker svg { position: absolute; left: 12px; pointer-events: none; }
.month-picker input { height: 42px; padding: 0 12px 0 38px; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); color: var(--color-texto-general, #e5e7eb); font-family: var(--ff-font-body); font-size: 0.8rem; font-weight: 500; color-scheme: dark; outline: none; cursor: pointer; }

.history-message { margin: 0 0 14px; padding: 12px 14px; border-radius: 10px; background: var(--card-bg); font-size: 0.82rem; }
.history-message.error { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 30%, transparent); }
.history-message button { margin-left: 8px; padding: 5px 10px; color: inherit; background: transparent; border: 1px solid currentColor; border-radius: 6px; cursor: pointer; }

.stats-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
.stat-card { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 3px; padding: 15px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); }
.stat-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--tone, var(--accent)); }
.stat-green { --tone: var(--ui-success); }
.stat-blue { --tone: var(--ui-accent); }
.stat-orange { --tone: var(--ui-warning); }
.stat-purple { --tone: var(--ui-danger); }
.stat-value { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; white-space: nowrap; }
.stat-label { color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }

.desktop-only { display: block; }
.mobile-only { display: none; }
.table-container { position: relative; width: 100%; overflow-x: auto; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.18); }
.table-container::before { content: ''; position: sticky; display: block; z-index: 3; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--tone-main), transparent); opacity: 0.7; pointer-events: none; }
.user-table { width: 100%; min-width: 900px; border-collapse: collapse; color: var(--color-texto-general, #e5e7eb); text-align: left; }
.user-table thead { background: color-mix(in srgb, var(--card-bg) 95%, var(--color-texto-general, #ffffff)); }
.user-table th { padding: 15px 18px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.065em; text-transform: uppercase; white-space: nowrap; }
.user-table td { padding: 13px 18px; border-top: 1px solid var(--line-soft); font-size: 0.82rem; vertical-align: middle; }
.user-table tbody tr:first-child td { border-top: none; }
.th-right, .td-right { text-align: right; }
.nowrap { white-space: nowrap; }
.mono { font-family: var(--ff-font-mono); font-size: 0.76rem; }
@media (hover: hover) {
  .user-table tbody tr:hover { background: color-mix(in srgb, var(--tone-main) 4%, transparent); box-shadow: inset 3px 0 0 color-mix(in srgb, var(--tone-main) 80%, transparent); }
}
.table-footer { padding: 11px 18px; border-top: 1px solid var(--line-soft); color: var(--muted); font-size: 0.72rem; font-weight: 500; text-align: right; }
.details-cell { display: inline-flex; }
.avatar-small { width: 41px; height: 41px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 11px; color: #ffffff; font-size: 0.74rem; font-weight: 700; box-shadow: 0 5px 14px rgba(0, 0, 0, 0.24); }
.person-cell { display: flex; align-items: center; gap: 12px; }
.person-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.small { font-size: 0.72rem; }
.text-bold { color: var(--color-titulos, #ffffff); font-weight: 600; }
.text-muted { color: var(--muted); }
.type-chip { display: inline-flex; align-items: center; min-height: 26px; padding: 3px 10px; border: 1px solid var(--line); border-radius: 8px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); color: var(--color-texto-general, #e5e7eb); font-size: 0.7rem; font-weight: 600; white-space: nowrap; }
.status-badge2 { min-height: 26px; display: inline-flex; align-items: center; justify-content: center; padding: 4px 10px; border: 1px solid; border-radius: 999px; font-size: 0.69rem; font-weight: 650; line-height: 1; white-space: nowrap; }
.tag-blue { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 25%, transparent); background: color-mix(in srgb, var(--ui-accent) 8%, transparent); }
.tag-green { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.status-badge { min-height: 27px; display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px; border: 1px solid transparent; border-radius: 999px; font-size: 0.72rem; font-weight: 700; white-space: nowrap; }
.status-badge.income { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.status-badge.income::before { content: ''; width: 6px; height: 6px; flex-shrink: 0; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 12%, transparent); }
.btn-link { padding: 6px 10px; border: none; border-radius: 8px; background: transparent; color: var(--tone-main); font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 650; cursor: pointer; }
.btn-link:hover { background: color-mix(in srgb, var(--tone-main) 10%, transparent); }
.badges-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.card-meta { display: flex; flex-direction: column; gap: 7px; color: var(--muted); font-size: 0.78rem; }
.meta-row { min-width: 0; display: flex; align-items: center; gap: 7px; }
.meta-row svg { flex-shrink: 0; opacity: 0.65; }
.empty-state-cell { padding: 0 !important; border-top: none !important; }
.empty-state, .empty-state-mobile { min-height: 260px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 45px 20px; color: var(--muted); font-size: 0.82rem; font-weight: 500; text-align: center; }
.empty-state svg, .empty-state-mobile svg { opacity: 0.4; }


.rep-overlay { --tone-main: var(--ui-success); --line: color-mix(in srgb, var(--color-texto-general, #94a3b8) 16%, transparent); --line-soft: color-mix(in srgb, var(--color-texto-general, #94a3b8) 9%, transparent); --muted: color-mix(in srgb, var(--color-texto-general, #94a3b8) 68%, transparent); position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 20px; background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 72%, transparent); backdrop-filter: blur(6px); font-family: var(--ff-font-body); }
.rep-overlay *, .rep-overlay *::before, .rep-overlay *::after { box-sizing: border-box; }
.rep-modal { position: relative; width: min(560px, 100%); max-height: min(88vh, 720px); display: flex; flex-direction: column; overflow: hidden; border: 1px solid color-mix(in srgb, var(--color-texto-general, #fff) 14%, transparent); border-radius: calc(var(--app-border-radius, 16px) * 1.1); background: var(--bg-cards, #121212); box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.8); }
.rep-modal::before { content: ''; position: absolute; z-index: 1; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--tone-main), transparent); opacity: 0.8; pointer-events: none; }
.rep-close { position: absolute; top: 14px; right: 14px; z-index: 2; width: 34px; height: 34px; display: grid; place-items: center; padding: 0; border: 1px solid color-mix(in srgb, var(--color-texto-general, #fff) 14%, transparent); border-radius: 50%; background: color-mix(in srgb, var(--color-texto-general, #fff) 7%, transparent); color: var(--color-texto-general, #cbd5e1); cursor: pointer; }
.rep-scroll { overflow-y: auto; padding: 30px 28px 28px; text-align: left; color: var(--color-texto-general, #fff); }
.detail-head { display: flex; align-items: center; gap: 16px; padding-right: 42px; margin-bottom: 18px; }
.avatar-lg { width: 60px; height: 60px; border-radius: 17px; font-size: 1.05rem; }
.detail-who { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.detail-kicker { color: var(--muted); font-size: 0.64rem; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; }
.detail-who h2 { margin: 0; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.4rem; font-weight: 600; line-height: 1.15; }
.detail-tags { display: flex; flex-wrap: wrap; gap: 7px; }
.detail-hero { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0 0 14px; }
.hero-card { min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 5px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 13px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 3%, transparent); }
.hero-label { color: var(--muted); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.hero-value { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.55rem; font-weight: 600; line-height: 1.1; }
.hero-value.hero-sm { font-size: 0.92rem; overflow-wrap: anywhere; }
.hero-ok { border-color: color-mix(in srgb, var(--ui-success) 28%, transparent); background: color-mix(in srgb, var(--ui-success) 7%, transparent); }
.hero-ok .hero-value { color: var(--ui-success); }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
.detail-item { min-width: 0; padding: 11px 13px; border: 1px solid var(--line-soft); border-radius: 11px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 3%, transparent); }
.detail-item dt { margin: 0 0 4px; color: var(--muted); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.detail-item dd { margin: 0; color: var(--color-titulos, #ffffff); font-size: 0.85rem; font-weight: 600; overflow-wrap: anywhere; }
.rep-pop-enter-active, .rep-pop-leave-active { transition: opacity .18s ease; }
.rep-pop-enter-from, .rep-pop-leave-to { opacity: 0; }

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
  .actions-bar { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .search-wrapper { width: 100%; min-width: 0; grid-column: 1 / -1; grid-row: 1; }
  .search-input, .search-input:focus { width: 100%; }
  .select-wrapper, .status-select { width: 100%; min-width: 0; }
  .btn-ghost { width: 100%; grid-column: 1 / -1; }
  .month-bar { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; padding: 14px 16px; }
  .month-controls { display: contents; }
  .month-label { grid-column: 1; grid-row: 1; }
  .month-picker { grid-column: 2; grid-row: 1; width: 42px; height: 42px; }
  .month-picker svg { left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 1; }
  .month-picker input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; opacity: 0; }
  .month-picker::before { content: ''; position: absolute; inset: 0; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); pointer-events: none; }
  .month-nav { grid-column: 1 / -1; grid-row: 2; }
  .month-nav .nav-btn { height: 44px; }
  .month-nav .nav-today { flex: 1; }
  .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-bottom: 14px; }
  .user-card { position: relative; width: 100%; overflow: hidden; margin-bottom: 11px; padding: 16px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 9px 28px rgba(0, 0, 0, 0.17); }
  .user-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--tone-main); }
  .card-top-section { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 13px; }
  .user-card .avatar-small { width: 44px; height: 44px; border-radius: 12px; font-size: 0.78rem; }
  .card-user-titles { min-width: 0; display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 7px; }
  .name-text { width: 100%; overflow: hidden; color: var(--color-titulos, #ffffff); font-size: 0.88rem; font-weight: 600; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
  .card-meta { display: grid; gap: 8px; padding: 11px 12px; border: 1px solid var(--line-soft); border-radius: 11px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 2%, transparent); font-size: 0.75rem; }
  .btn-card { width: 100%; min-height: 40px; margin-top: 11px; border: 1px solid color-mix(in srgb, var(--tone-main) 30%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--tone-main) 8%, transparent); color: var(--tone-main); font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 650; cursor: pointer; }
  .empty-state-mobile { min-height: 240px; margin-top: 8px; border: 1px dashed var(--line); border-radius: var(--radius); background: var(--card-bg); }
}
@media (max-width: 560px) {
  .main-content { padding: 17px 11px 30px; }
  .actions-bar { grid-template-columns: 1fr; }
  .detail-hero, .detail-grid { grid-template-columns: 1fr; }
}
</style>