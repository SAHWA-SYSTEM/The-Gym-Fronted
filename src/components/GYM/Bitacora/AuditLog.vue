<template>
  <component :is="HeadingComponent">
    <FfBitacoraShell
      icono="auditoria"
      :eyebrow="tx('Reportes / Auditoría', 'Reports / Audit')"
      :titulo="tx('Auditoría del sistema', 'System audit')"
      :subtitulo="tx('Consulta las acciones realizadas por el personal en las sucursales.', 'Review staff activity across branches.')"
      :kpis="shellKpis"
      hoja-excel="auditoria"
      :sede-id="Number(branch) || null"
      :cargando="loading && !records.length"
      :error="loadError"
      :vacio="!loading && !loadError && filtered.length === 0"
      :titulo-vacio="tx('No hay eventos registrados para esta sucursal.', 'No audit events recorded for this branch.')"
      :detalle-vacio="tx('Los movimientos aparecen cuando fueron guardados en Bitacora_Sistema.', 'Activity appears once recorded in Bitacora_Sistema.')"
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
          v-model="action"
          as="select"
          :label="tx('Acción', 'Action')"
          :options="[
            { value: '', label: tx('Todas las acciones', 'All actions') },
            ...actions.map((a) => ({ value: a, label: tx(a, actionEN[a]) })),
          ]"
        />
        <FfField
          v-model="date"
          type="date"
          :label="tx('Fecha', 'Date')"
        />
        <FfField
          v-model="search"
          type="search"
          :label="tx('Buscar', 'Search')"
          :placeholder="tx('Empleado, módulo o descripción…', 'Employee, module or description…')"
        />
        <FfButton v-if="hasFilters" variante="fantasma" tamano="sm" @click="reset">{{ tx('Limpiar', 'Clear') }}</FfButton>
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
              <th>{{ tx('Fecha y hora', 'Date and time') }}</th>
              <th>{{ tx('Empleado', 'Employee') }}</th>
              <th>{{ tx('Sucursal', 'Branch') }}</th>
              <th>{{ tx('Módulo', 'Module') }}</th>
              <th>{{ tx('Acción', 'Action') }}</th>
              <th>{{ tx('Descripción', 'Description') }}</th>
              <th class="th-right"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(x, index) in paged" :key="x.id">
              <td class="text-muted nowrap">{{ fechaLegible(x.fecha) }}</td>
              <td class="person-td">
                <div class="person-cell">
                  <div class="avatar-small" :style="avatarStyle(x.id)">{{ getInitials(displayUser(x.usuario)) }}</div>
                  <div class="person-info">
                    <span class="text-bold">{{ displayUser(x.usuario) }}</span>
                    <span v-if="showRole(x)" class="text-muted small">{{ displayUser(x.rol) }}</span>
                  </div>
                </div>
              </td>
              <td class="nowrap"><span class="type-chip">{{ x.sede }}</span></td>
              <td class="nowrap">{{ x.modulo }}</td>
              <td class="nowrap"><span :class="['status-badge2', actionClass(x.accion)]">{{ tx(x.accion, actionEN[x.accion]) }}</span></td>
              <td class="desc-cell">{{ x.descripcion }}</td>
              <td class="td-right nowrap"><div class="details-cell" :id="!isMobile && index === 0 ? 'tutorial-step-2' : undefined"><FfButton tamano="sm" variante="secundario" @click="selected = x">{{ tx('Detalles', 'Details') }}</FfButton></div></td>
            </tr>
          </tbody>
        </table>
        <div class="table-footer">{{ filtered.length }} {{ tx('resultados', 'results') }}</div>
      </div>
      <div class="mobile-only">
        <div v-for="(x, index) in paged" :key="x.id" class="user-card" :id="isMobile && index === 0 ? 'tutorial-step-1' : undefined">
          <div class="card-top-section">
            <div class="avatar-small" :style="avatarStyle(x.id)">{{ getInitials(displayUser(x.usuario)) }}</div>
            <div class="card-user-titles">
              <div class="text-bold name-text">{{ displayUser(x.usuario) }}</div>
              <div class="badges-row">
                <span :class="['status-badge2', actionClass(x.accion)]">{{ tx(x.accion, actionEN[x.accion]) }}</span>
                <span class="type-chip">{{ x.sede }}</span>
              </div>
            </div>
          </div>
          <div class="card-meta">
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>{{ fechaLegible(x.fecha) }}</span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>{{ x.modulo }} · {{ displayUser(x.rol) }}</span>
            <span class="meta-row"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/></svg>{{ x.descripcion }}</span>
          </div>
          <FfButton tamano="sm" variante="secundario" bloque :id="isMobile && index === 0 ? 'tutorial-step-2' : undefined" @click="selected = x">{{ tx('Detalles', 'Details') }}</FfButton>
        </div>
      </div>

      <FfDialogo
        v-if="selected"
        :titulo="displayUser(selected.usuario)"
        :subtitulo="`${tx('Detalle de auditoría', 'Audit details')} · #${selected.id}`"
        ancho="lg"
        @cerrar="selected = null"
      >
        <div class="detail-tags" style="margin-bottom: 12px;">
          <span :class="['status-badge2', actionClass(selected.accion)]">{{ tx(selected.accion, actionEN[selected.accion]) }}</span>
          <span class="type-chip">{{ selected.sede }}</span>
        </div>
        <p v-if="selected.descripcion" class="detail-desc">{{ selected.descripcion }}</p>
        <dl class="detail-grid">
          <div class="detail-item" v-for="r in detailRows" :key="r.k">
            <dt>{{ r.k }}</dt>
            <dd>{{ r.v || '—' }}</dd>
          </div>
        </dl>
        <section v-if="selected.antes || selected.despues" class="diff-section">
          <h3 class="diff-title">{{ tx('Cambios registrados', 'Recorded changes') }}</h3>
          <div class="diff">
            <div class="diff-col diff-before">
              <span class="diff-label">{{ tx('Valor anterior', 'Previous value') }}</span>
              <pre :class="{ 'is-empty': !selected.antes }">{{ pretty(selected.antes) }}</pre>
            </div>
            <span class="diff-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </span>
            <div class="diff-col diff-after">
              <span class="diff-label">{{ tx('Valor nuevo', 'New value') }}</span>
              <pre :class="{ 'is-empty': !selected.despues }">{{ pretty(selected.despues) }}</pre>
            </div>
          </div>
        </section>
        <template #pie>
          <FfButton variante="secundario" @click="selected = null">{{ tx('Cerrar', 'Close') }}</FfButton>
        </template>
      </FfDialogo>
    </FfBitacoraShell>
  </component>
</template>

<script setup lang="ts">
import { traducir } from '@/i18n/traducir';
import { fechaLegible } from '@/utils/fechaLegible';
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

const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') selected.value = null; };
const isMobile = ref<boolean>(typeof window !== 'undefined' && window.innerWidth <= 900);
const updateWidth = (): void => { isMobile.value = window.innerWidth <= 900; };
const tx = (es: string, en: string) => (lang.value === 'en' ? traducir(es, en) : es);

type Action = 'Crear' | 'Modificar' | 'Eliminar' | 'Acceso';
interface Audit {
  sedeId: number;
  id: number;
  fecha: string;
  usuario: string;
  rol: string;
  sede: string;
  modulo: string;
  accion: Action;
  descripcion: string;
  antes: string;
  despues: string;
}

const records = ref<Audit[]>([]);
const actionEN: Record<Action, string> = { Crear: 'Create', Modificar: 'Modify', Eliminar: 'Delete', Acceso: 'Login' };
const actions: Action[] = ['Crear', 'Modificar', 'Eliminar', 'Acceso'];
const actionClass = (a: Action) => ({ Crear: 'tag-green', Modificar: 'tag-blue', Eliminar: 'tag-red', Acceso: 'tag-purple' }[a]);

const roleLabels: Record<string, [string, string]> = {
  GYM_ACCOUNT: ['Dueño', 'Owner'],
  GYM_ADMIN: ['Propietario', 'Proprietor'],
  GYM_MANAGER: ['Gerente', 'Manager'],
  GYM_COACH: ['Entrenador', 'Coach'],
  GYM_RECEPCIONIST: ['Recepcionista', 'Receptionist'],
  GYM_RECEPTIONIST: ['Recepcionista', 'Receptionist'],
  GYM_RECEPC: ['Recepcionista', 'Receptionist'],
  GYM_RECEPCION: ['Recepcionista', 'Receptionist'],
  GYM_RECEPCIONISTA: ['Recepcionista', 'Receptionist']
};
const displayUser = (value: string): string => {
  const raw = String(value ?? '').trim();
  const hit = roleLabels[raw.toUpperCase().replace(/[\s-]+/g, '_')];
  return hit ? tx(hit[0], hit[1]) : raw;
};
const showRole = (x: Audit): boolean => !!x.rol && displayUser(x.rol) !== displayUser(x.usuario);
const pretty = (v: string): string => {
  const s = String(v ?? '').trim();
  if (!s) return '—';
  try {
    const o = JSON.parse(s);
    return typeof o === 'object' && o ? JSON.stringify(o, null, 2) : s;
  } catch {
    return s;
  }
};

const search = ref('');
const branch = ref('1');
const action = ref('');
const date = ref('');
const page = ref(1);
const selected = ref<Audit | null>(null);
const branches = ref<{ id: number; nombre: string }[]>([]);

const scoped = computed(() => records.value.filter(x => Number(branch.value) === x.sedeId));
const filtered = computed(() => {
  const term = search.value.toLowerCase().trim();
  return scoped.value.filter(x =>
    (!action.value || x.accion === action.value) &&
    (!date.value || x.fecha.startsWith(date.value)) &&
    (Object.values(x).join(' ') + ' ' + displayUser(x.usuario) + ' ' + displayUser(x.rol)).toLowerCase().includes(term)
  );
});

const pageSize = ref(DEFAULT_PAGE_SIZE);
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)));
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
const hasFilters = computed(() => !!(search.value || action.value || date.value));

watch([search, branch, action, date], () => { page.value = 1; });
watch(totalPages, n => { if (page.value > n) page.value = n; });

const reset = () => { search.value = ''; action.value = ''; date.value = ''; };

const stats = computed(() => [
  { label: tx('Total de eventos', 'Total events'), value: String(scoped.value.length), tone: 'blue' },
  { label: tx('Modificaciones', 'Modifications'), value: String(scoped.value.filter(x => x.accion === 'Modificar').length), tone: 'green' },
  { label: tx('Eliminaciones', 'Deletions'), value: String(scoped.value.filter(x => x.accion === 'Eliminar').length), tone: 'red' },
  { label: tx('Usuarios involucrados', 'Users involved'), value: String(new Set(scoped.value.map(x => x.usuario)).size), tone: 'purple' }
]);

const shellKpis = computed<BitacoraKpi[]>(() => stats.value.map((s) => ({
  etiqueta: s.label,
  valor: s.value,
  tono: s.tone === 'green' ? 'ok' : s.tone === 'orange' ? 'warn' : s.tone === 'red' ? 'danger' : 'info',
})));

const detailRows = computed(() => {
  const s = selected.value;
  if (!s) return [];
  return [
    { k: tx('Fecha y hora', 'Date and time'), v: s.fecha },
    { k: tx('Rol', 'Role'), v: displayUser(s.rol) },
    { k: tx('Sucursal', 'Branch'), v: s.sede },
    { k: tx('Módulo', 'Module'), v: s.modulo }
  ];
});

const avatarGradients: string[] = [
  'linear-gradient(135deg, #c43d5e, #8a2a40)',
  'linear-gradient(135deg, #ea580c, #9a3412)',
  'linear-gradient(135deg, #db2777, #9d174d)',
  'linear-gradient(135deg, #dc2626, #7f1d1d)',
  'linear-gradient(135deg, #6b6b6b, #262626)',
  'linear-gradient(135deg, #059669, #064e3b)'
];
const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
};
const avatarStyle = (id: number) => ({ backgroundImage: avatarGradients[id % avatarGradients.length] });

const loading = ref(false);
const loadError = ref('');
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const token = () => {
  for (const store of [sessionStorage, localStorage]) {
    for (const k of ['auth_token', 'token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const v = store.getItem(k);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
    for (const k of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const o = JSON.parse(store.getItem(k) || 'null');
        const v = o?.token || o?.access_token || o?.accessToken;
        if (v) return String(v).replace(/^Bearer\s+/i, '');
      } catch {}
    }
  }
  return '';
};

const sedeEvento = ref(0);
const sedeId = (): number => {
  if (sedeEvento.value > 0) return sedeEvento.value;
  try {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get('sede_id'));
    if (Number.isInteger(id) && id > 0) return id;
  } catch {}
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id']) {
      const raw = store.getItem(key);
      if (!raw) continue;
      try {
        const o = JSON.parse(raw);
        const v = typeof o === 'object' && o ? (o.ID_Sede ?? o.sede_id ?? o.id ?? o.value) : o;
        const n = Number(v);
        if (Number.isInteger(n) && n > 0) return n;
      } catch {
        const n = Number(raw);
        if (Number.isInteger(n) && n > 0) return n;
      }
    }
  }
  return 1;
};

let activeRequest = 0;
const authGet = async (path: string) => {
  const t = token();
  if (!t) throw new Error('Inicia sesión nuevamente para consultar el historial.');
  const res = await fetch(`${API}/api/gym/${path}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${t}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Error HTTP ${res.status}`);
  return data;
};

const loadBranches = async () => {
  try {
    const d = await authGet('sedes');
    branches.value = (Array.isArray(d) ? d : (d.sedes || [])).map((x: any) => ({
      id: Number(x.ID_Sede ?? x.id),
      nombre: String(x.Sede_Colonia || x.nombre || `Sede ${x.ID_Sede ?? x.id}`)
    })).filter((x: { id: number }) => Number.isInteger(x.id) && x.id > 0);
    const target = sedeId();
    if (branches.value.some(x => x.id === target)) branch.value = String(target);
    else if (branches.value.length) {
      branch.value = String(branches.value[0]?.id);
      loadError.value = 'La sede seleccionada no está disponible; se muestra la primera sede autorizada.';
    } else {
      branch.value = '';
      loadError.value = 'Este gimnasio no tiene sedes disponibles.';
    }
  } catch (e: any) {
    loadError.value = textoSeguro(e, 'No se pudieron cargar las sedes.');
  }
};

const humanizeModule = (value: string) => {
  const raw = String(value || '').toLowerCase();
  if (raw === 'membresías' || raw === 'clientes' || raw === 'pagos') return value;
  const p = raw.replace(/^\/?api\//, '').replace(/^gym\//, '');
  if (p.includes('reactivaciones')) return 'Renovaciones';
  if (p.includes('precios') || p.includes('morosidad') || p.includes('cortes')) return 'Membresías';
  if (p.includes('estado') || p.includes('horario-funcionamiento')) return 'Estado del gimnasio';
  if (p.includes('clientes') && p.includes('pagos')) return 'Pagos';
  if (p.includes('clientes')) return 'Clientes';
  if (p.includes('agenda')) return 'Eventos';
  if (p.includes('perfil')) return 'Perfil del gimnasio';
  if (p.includes('sedes')) return 'Sucursales';
  if (p.includes('stripe')) return 'Pagos';
  return value && !raw.startsWith('api/') && !raw.startsWith('gym/') ? value : 'Sistema';
};

const humanizeDescription = (x: any, module: string) => {
  const d = String(x.descripcion || '').trim();
  if (d && !/^(GET|POST|PUT|PATCH|DELETE)\s+\/?(api\/)?gym\//i.test(d)) return d;
  const action = String(x.accion || '').toLowerCase();
  const verb = /elimin/.test(action) ? 'Eliminó' : /crea/.test(action) ? 'Registró' : 'Actualizó';
  if (module === 'Estado del gimnasio') return 'Actualizó el estado de apertura del gimnasio';
  if (module === 'Membresías') return `${verb} la configuración de membresías`;
  if (module === 'Renovaciones') return `${verb} una cuenta desde renovaciones`;
  if (module === 'Clientes') return `${verb} los datos de un cliente`;
  if (module === 'Pagos') return 'Registró o actualizó un pago';
  if (module === 'Eventos') return `${verb} una actividad en la agenda`;
  return `${verb} información en ${module.toLowerCase()}`;
};

const loadRecords = async () => {
  if (!branch.value || !branches.value.some(x => x.id === Number(branch.value))) return;
  const request = ++activeRequest;
  loading.value = true;
  loadError.value = '';
  records.value = [];
  try {
    const d = await authGet(`historiales/auditoria?sede_id=${encodeURIComponent(branch.value)}`);
    if (request === activeRequest) {
      records.value = (Array.isArray(d.registros) ? d.registros : []).map((x: any) => {
        const modulo = humanizeModule(x.modulo);
        return {
          ...x,
          modulo,
          descripcion: humanizeDescription(x, modulo),
          sedeId: Number(x.sedeId ?? branch.value),
          id: Number(x.id),
          accion: x.accion || 'Crear'
        };
      });
    }
  } catch (e: any) {
    if (request === activeRequest) loadError.value = textoSeguro(e, 'No fue posible consultar auditoría.');
  } finally {
    if (request === activeRequest) loading.value = false;
  }
};

const cambioSede = (event: Event) => {
  const detail = (event as CustomEvent<Record<string, unknown>>).detail || {};
  const id = Number(detail.sede_id ?? detail.sedeId ?? detail.selectedSedeId ?? detail.ID_Sede ?? detail.id ?? 0);
  sedeEvento.value = Number.isInteger(id) && id > 0 ? id : 0;
  const target = sedeId();
  if (branches.value.some(x => x.id === target)) branch.value = String(target);
  else if (branches.value.length) branch.value = String(branches.value[0]?.id);
};

watch(branch, () => { selected.value = null; page.value = 1; void loadRecords(); });

onMounted(async () => {
  idiomaRol.value = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('keydown', onEsc);
  window.addEventListener('resize', updateWidth);
  window.addEventListener('sahwa:branch-changed', cambioSede);
  await loadBranches();
  if (branch.value) await loadRecords();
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
.main-content.tone-blue { --tone-main: var(--ui-accent); }
.header-section { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 22px; }
.title-wrapper { min-width: 240px; display: flex; flex-direction: column; gap: 6px; }
.main-title { margin: 0; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: clamp(1.9rem, 3vw, 2.55rem); font-weight: 400; line-height: 1; letter-spacing: 0.02em; text-transform: uppercase; }
.title-underline { display: block; width: 58px; height: 3px; margin-top: 2px; border-radius: 999px; background: linear-gradient(90deg, var(--tone-main), transparent); }
.main-subtitle { max-width: 560px; margin: 1px 0 0; color: var(--muted); font-size: 0.82rem; font-weight: 500; line-height: 1.5; }
.actions-bar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
.search-wrapper, .select-wrapper, .date-wrapper { position: relative; display: flex; align-items: center; }
.search-icon, .select-icon { position: absolute; z-index: 2; left: 14px; color: var(--muted); pointer-events: none; opacity: 0.75; }
.select-arrow { position: absolute; z-index: 2; right: 14px; color: var(--muted); pointer-events: none; opacity: 0.75; }
.search-input, .status-select, .date-input { height: 44px; border: 1px solid var(--line); border-radius: var(--radius-small); background: var(--card-bg); color: var(--color-texto-general, #ffffff); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500; outline: none; transition: width 0.2s ease, border-color 0.18s ease, box-shadow 0.18s ease; }
.search-input:hover, .status-select:hover, .date-input:hover { border-color: color-mix(in srgb, var(--color-texto-general, #ffffff) 25%, transparent); }
.search-input:focus, .status-select:focus, .date-input:focus { border-color: var(--tone-main); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tone-main) 16%, transparent); }
.search-input { width: 240px; padding: 0 38px 0 40px; }
.search-input:focus { width: 270px; }
.search-input::placeholder { color: var(--muted); opacity: 0.68; }
.search-clear { position: absolute; right: 10px; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; border: none; border-radius: 50%; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 10%, transparent); color: var(--muted); cursor: pointer; transition: background 0.15s ease; }
.search-clear:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 20%, transparent); }
.status-select { min-width: 190px; padding: 0 38px 0 40px; appearance: none; -webkit-appearance: none; cursor: pointer; color-scheme: dark; }
.status-select option { background: var(--ui-bg); color: #ffffff; }
.date-input { min-width: 170px; padding: 0 12px 0 40px; color-scheme: dark; cursor: pointer; }
.btn-ghost { height: 44px; padding: 0 14px; border: 1px solid var(--line); border-radius: var(--radius-small); background: transparent; color: var(--muted); font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 600; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
.btn-ghost:hover { background: color-mix(in srgb, var(--color-texto-general, #ffffff) 6%, transparent); color: var(--color-texto-general, #ffffff); }
.history-message { margin: 0 0 14px; padding: 12px 14px; border-radius: 10px; background: var(--card-bg); font-size: 0.82rem; }
.history-message button { margin-left: 8px; padding: 4px 10px; border: 1px solid currentColor; border-radius: 6px; background: transparent; color: inherit; cursor: pointer; }
.stats-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
.stat-card { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 3px; padding: 15px 18px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); }
.stat-card::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: var(--tone, var(--accent)); }
.stat-green { --tone: var(--ui-success); }
.stat-blue { --tone: var(--ui-accent); }
.stat-orange { --tone: var(--ui-warning); }
.stat-red { --tone: var(--ui-danger); }
.stat-purple { --tone: var(--ui-danger); }
.stat-value { color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; white-space: nowrap; }
.stat-label { color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }
.desktop-only { display: block; }
.mobile-only { display: none; }
.table-container { position: relative; width: 100%; overflow-x: auto; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card-bg); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.18); }
.table-container::before { content: ''; position: sticky; display: block; z-index: 3; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--tone-main), transparent); opacity: 0.7; pointer-events: none; }
.user-table { width: 100%; border-collapse: collapse; color: var(--color-texto-general, #e5e7eb); text-align: left; }
.user-table thead { background: color-mix(in srgb, var(--card-bg) 95%, var(--color-texto-general, #ffffff)); }
.user-table th { padding: 15px 18px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.065em; text-transform: uppercase; white-space: nowrap; }
.user-table td { padding: 13px 18px; border-top: 1px solid var(--line-soft); font-size: 0.82rem; vertical-align: middle; }
.user-table tbody tr:first-child td { border-top: none; }
.user-table tbody tr { transition: background 0.17s ease, box-shadow 0.17s ease; }
.th-right, .td-right { text-align: right; }
/* Columna de acción: ancho justo, sin partir ni recortar "Detalles". */
.td-right, .th-right { width: 1%; white-space: nowrap; }
.td-right .details-cell { justify-content: flex-end; }
.td-right .btn-link { white-space: nowrap; min-height: 34px; line-height: 1.2; flex: none; }
.nowrap { white-space: nowrap; }
.desc-cell { min-width: 220px; max-width: 420px; color: var(--color-texto-general, #e5e7eb); overflow-wrap: anywhere; }
@media (hover: hover) {
  .user-table tbody tr:hover { background: color-mix(in srgb, var(--tone-main) 4%, transparent); box-shadow: inset 3px 0 0 color-mix(in srgb, var(--tone-main) 80%, transparent); }
}
.table-footer { padding: 11px 18px; border-top: 1px solid var(--line-soft); color: var(--muted); font-size: 0.72rem; font-weight: 500; text-align: right; }
.details-cell { display: inline-flex; }
.avatar-small { width: 41px; height: 41px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 11px; color: #ffffff; font-size: 0.74rem; font-weight: 700; letter-spacing: 0.02em; box-shadow: 0 5px 14px rgba(0, 0, 0, 0.24); }
.person-td { min-width: 190px; }
.person-cell { display: flex; align-items: center; gap: 12px; min-width: 0; }
.person-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
/* Nombre y rol ("Dueño", "Recepción"…) en un solo renglón; si no caben, elipsis en vez de partirse. */
.person-info > span { min-width: 0; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; word-break: normal; overflow-wrap: normal; }
.small { font-size: 0.72rem; }
.text-bold { color: var(--color-titulos, #ffffff); font-weight: 600; }
.text-muted { color: var(--muted); }
.type-chip { display: inline-flex; align-items: center; min-height: 26px; padding: 3px 10px; border: 1px solid var(--line); border-radius: 8px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 4%, transparent); color: var(--color-texto-general, #e5e7eb); font-size: 0.7rem; font-weight: 600; white-space: nowrap; }
.status-badge2 { min-height: 26px; display: inline-flex; align-items: center; justify-content: center; padding: 4px 10px; border: 1px solid; border-radius: 999px; font-size: 0.69rem; font-weight: 650; line-height: 1; white-space: nowrap; }
.tag-purple { color: var(--ui-danger); border-color: color-mix(in srgb, var(--ui-danger) 25%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.tag-red { color: var(--ui-danger); border-color: color-mix(in srgb, var(--ui-danger) 25%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.tag-blue { color: var(--ui-accent); border-color: color-mix(in srgb, var(--ui-accent) 25%, transparent); background: color-mix(in srgb, var(--ui-accent) 8%, transparent); }
.tag-green { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.btn-link { padding: 6px 10px; border: none; border-radius: 8px; background: transparent; color: var(--tone-main); font-family: var(--ff-font-body); font-size: 0.78rem; font-weight: 650; cursor: pointer; transition: background 0.15s ease; }
.btn-link:hover { background: color-mix(in srgb, var(--tone-main) 10%, transparent); }
.badges-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.card-meta { display: flex; flex-direction: column; gap: 7px; color: var(--muted); font-size: 0.78rem; }
.meta-row { min-width: 0; display: flex; align-items: center; gap: 7px; }
.meta-row svg { flex-shrink: 0; opacity: 0.65; }
.empty-state-cell { padding: 0 !important; border-top: none !important; }
.empty-state, .empty-state-mobile { min-height: 260px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 45px 20px; color: var(--muted); font-size: 0.82rem; font-weight: 500; text-align: center; }
.empty-state svg, .empty-state-mobile svg { opacity: 0.4; }
.search-input:focus-visible, .status-select:focus-visible, .date-input:focus-visible,
.btn-link:focus-visible, .pager-btn:focus-visible { outline: 2px solid var(--tone-main); outline-offset: 2px; }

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
  .select-wrapper, .date-wrapper { width: 100%; min-width: 0; }
  .status-select, .date-input { width: 100%; min-width: 0; text-overflow: ellipsis; }
  .btn-ghost { width: 100%; min-width: 0; grid-column: 1 / -1; min-height: 44px; }
  .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-bottom: 14px; }
  .stat-card { padding: 12px 14px; }
  .stat-value { font-size: 1.2rem; }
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
  .main-title { font-size: 1.7rem; }
  .actions-bar { grid-template-columns: 1fr; }
  .search-wrapper, .select-wrapper, .date-wrapper, .btn-ghost { grid-column: 1; }
  .search-wrapper { grid-row: auto; }
  .user-card { padding: 15px; }
}
@media (max-width: 380px) {
  .main-content { padding-left: 9px; padding-right: 9px; }
  .main-title { font-size: 1.55rem; }
  .stat-value { font-size: 1.05rem; }
  .status-badge2 { font-size: 0.65rem; }
}
@media (prefers-reduced-motion: reduce) {
  .search-input, .status-select, .date-input, .user-table tbody tr, .pager-btn { transition: none !important; }
}

.rep-overlay { --tone-main: var(--ui-accent); --line: color-mix(in srgb, var(--color-texto-general, #94a3b8) 16%, transparent); --line-soft: color-mix(in srgb, var(--color-texto-general, #94a3b8) 9%, transparent); --muted: color-mix(in srgb, var(--color-texto-general, #94a3b8) 68%, transparent); position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 20px; background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 72%, transparent); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); font-family: var(--ff-font-body); }
.rep-overlay *, .rep-overlay *::before, .rep-overlay *::after { box-sizing: border-box; }
.rep-modal { position: relative; width: min(580px, 100%); max-height: min(88vh, 760px); display: flex; flex-direction: column; overflow: hidden; border: 1px solid color-mix(in srgb, var(--color-texto-general, #fff) 14%, transparent); border-radius: calc(var(--app-border-radius, 16px) * 1.1); background: var(--bg-cards, #121212); box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.8); }
.rep-modal::before { content: ''; position: absolute; z-index: 1; top: 0; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--tone-main), transparent); opacity: 0.8; pointer-events: none; }
.rep-close { position: absolute; top: 14px; right: 14px; z-index: 2; width: 34px; height: 34px; display: grid; place-items: center; padding: 0; border: 1px solid color-mix(in srgb, var(--color-texto-general, #fff) 14%, transparent); border-radius: 50%; background: color-mix(in srgb, var(--color-texto-general, #fff) 7%, transparent); color: var(--color-texto-general, #cbd5e1); cursor: pointer; transition: background .18s ease, color .18s ease, transform .18s ease, border-color .18s ease; }
.rep-close:hover { background: color-mix(in srgb, var(--tone-main) 18%, transparent); border-color: color-mix(in srgb, var(--tone-main) 55%, transparent); color: var(--color-titulos, #fff); transform: rotate(90deg); }
.rep-close:focus-visible { outline: 2px solid var(--tone-main); outline-offset: 2px; }
.rep-scroll { overflow-y: auto; overscroll-behavior: contain; padding: 30px 28px 28px; text-align: left; color: var(--color-texto-general, #fff); scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--color-texto-general, #fff) 30%, transparent) transparent; }
.rep-scroll::-webkit-scrollbar { width: 8px; }
.rep-scroll::-webkit-scrollbar-track { background: transparent; margin: 18px 0; }
.rep-scroll::-webkit-scrollbar-thumb { border: 2px solid transparent; border-radius: 999px; background: color-mix(in srgb, var(--color-texto-general, #fff) 26%, transparent); background-clip: content-box; }
.rep-scroll::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--tone-main) 75%, transparent); background-clip: content-box; }
.detail-head { display: flex; align-items: center; gap: 16px; padding-right: 42px; margin-bottom: 18px; }
.avatar-lg { width: 60px; height: 60px; border-radius: 17px; font-size: 1.05rem; }
.detail-who { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.detail-kicker { color: var(--muted); font-size: 0.64rem; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; }
.detail-who h2 { margin: 0; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.4rem; font-weight: 600; line-height: 1.15; overflow-wrap: anywhere; }
.detail-tags { display: flex; flex-wrap: wrap; gap: 7px; }
.detail-desc { margin: 0 0 16px; padding: 13px 15px; border: 1px solid color-mix(in srgb, var(--tone-main) 24%, transparent); border-left: 3px solid var(--tone-main); border-radius: 12px; background: color-mix(in srgb, var(--tone-main) 7%, transparent); color: var(--color-texto-general, #ffffff); font-size: 0.86rem; line-height: 1.5; overflow-wrap: anywhere; }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0 0 18px; }
.detail-item { min-width: 0; padding: 11px 13px; border: 1px solid var(--line-soft); border-radius: 11px; background: color-mix(in srgb, var(--color-texto-general, #ffffff) 3%, transparent); }
.detail-item dt { margin: 0 0 4px; color: var(--muted); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.detail-item dd { margin: 0; color: var(--color-titulos, #ffffff); font-size: 0.85rem; font-weight: 600; overflow-wrap: anywhere; }
.diff-title { margin: 0 0 10px; color: var(--muted); font-size: 0.66rem; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; }
.diff { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 10px; align-items: stretch; }
.diff-col { min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: 12px 13px; border: 1px solid; border-radius: 12px; }
.diff-before { border-color: color-mix(in srgb, var(--ui-danger) 25%, transparent); background: color-mix(in srgb, var(--ui-danger) 6%, transparent); }
.diff-after { border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); background: color-mix(in srgb, var(--ui-success) 6%, transparent); }
.diff-label { font-size: 0.62rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.diff-before .diff-label { color: var(--ui-danger); }
.diff-after .diff-label { color: var(--ui-success); }
.diff-col pre { margin: 0; max-height: 190px; overflow: auto; color: var(--color-texto-general, #ffffff); font-family: var(--ff-font-mono); font-size: 0.76rem; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.diff-col pre.is-empty { color: var(--muted); }
.diff-arrow { align-self: center; display: grid; place-items: center; color: var(--muted); }
.rep-pop-enter-active, .rep-pop-leave-active { transition: opacity .18s ease; }
.rep-pop-enter-active .rep-modal, .rep-pop-leave-active .rep-modal { transition: transform .2s cubic-bezier(.2,.8,.2,1), opacity .18s ease; }
.rep-pop-enter-from, .rep-pop-leave-to { opacity: 0; }
.rep-pop-enter-from .rep-modal, .rep-pop-leave-to .rep-modal { transform: translateY(14px) scale(.97); opacity: 0; }
@media (max-width: 560px) {
  .rep-overlay { padding: 12px; }
  .rep-scroll { padding: 26px 18px 22px; }
  .avatar-lg { width: 52px; height: 52px; border-radius: 15px; }
  .detail-who h2 { font-size: 1.2rem; }
  .diff { grid-template-columns: 1fr; }
  .diff-arrow { transform: rotate(90deg); }
}
@media (prefers-reduced-motion: reduce) {
  .rep-close, .rep-pop-enter-active, .rep-pop-leave-active, .rep-pop-enter-active .rep-modal, .rep-pop-leave-active .rep-modal { transition: none !important; }
}
</style>