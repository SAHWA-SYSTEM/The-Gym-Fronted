<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />

    <FfBitacoraShell
      icono="cambio"
      :eyebrow="tx('Reportes / Membresías', 'Reports / Memberships')"
      :titulo="tx('Cambio de membresía', 'Membership changes')"
      :subtitulo="tx('Quién cambió de tarifa y qué sedes quedaron pausadas. Una sede pausada se puede recuperar.', 'History of rate changes and branches paused when coverage narrowed. Paused branches are preserved and can be restored.')"
      :kpis="kpis"
      hoja-excel="cambios_membresia"
      :sede-id="sedeActual"
      :cargando="loading && !registros.length"
      :error="loadError"
      :vacio="!loading && !loadError && !filtrados.length"
      :titulo-vacio="sinFiltros ? tx('Aún no hay cambios de membresía en esta sucursal.', 'No membership changes in this branch yet.') : tx('No hay registros con estos filtros.', 'No records match these filters.')"
      :detalle-vacio="sinFiltros ? tx('Cuando un cliente cambie de tarifa o se pause una sede aparecerá aquí.', 'When a member changes rate or a branch is paused it will appear here.') : tx('Prueba limpiando la búsqueda o eligiendo otro estado.', 'Try clearing search or choosing another status.')"
      @reintentar="cargar"
    >
      <template #filtros>
        <FfField
          v-model="estado"
          as="select"
          :label="tx('Estado', 'Status')"
          :options="opcionesEstado"
        />
        <FfField
          v-model="search"
          type="search"
          :label="tx('Buscar', 'Search')"
          :placeholder="tx('Cliente, correo, sede o tarifa…', 'Client, email, branch or rate…')"
        />
        <label v-if="vistaGlobal" class="mc-toggle">
          <input v-model="todas" type="checkbox" />
          <span>{{ tx('Todas las sedes', 'All branches') }}</span>
        </label>
        <FfButton v-if="!sinFiltros" variante="fantasma" tamano="sm" @click="limpiarFiltros">
          {{ tx('Limpiar', 'Clear') }}
        </FfButton>
      </template>

      <template #vacio-acciones>
        <FfButton v-if="!sinFiltros" variante="secundario" tamano="sm" @click="limpiarFiltros">
          {{ tx('Limpiar filtros', 'Clear filters') }}
        </FfButton>
      </template>

      <AppPagination v-model:page="mcPage" v-model:page-size="mcPageSize" :total="filtrados.length" :lang="lang" />

      <div id="mc-lista" class="mc-cards">
        <article
          v-for="r in mcItems"
          :key="r.ID_Cambio"
          class="mc-card"
          :class="`is-${r.estado.toLowerCase()}`"
        >
          <header class="mc-card__head">
            <img v-if="r.foto_url" :src="r.foto_url" :alt="r.cliente" class="mc-avatar" />
            <span v-else class="mc-avatar" :style="avatarStyle(r.cliente)" aria-hidden="true">{{ iniciales(r.cliente) }}</span>
            <div class="mc-who">
              <strong class="mc-who__name" :title="r.cliente">{{ r.cliente }}</strong>
              <div class="mc-contact">
                <span v-if="r.correo" class="mc-contact__email" :title="r.correo">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" /></svg>
                  <span>{{ partesCorreo(r.correo)[0] }}<wbr />{{ partesCorreo(r.correo)[1] }}</span>
                </span>
                <span v-if="r.celular" class="mc-contact__phone">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                  <span>{{ r.celular }}</span>
                </span>
                <span v-if="!r.correo && !r.celular" class="mc-contact__empty">—</span>
              </div>
            </div>
            <span class="mc-state-badge" :class="`is-${r.estado.toLowerCase()}`">{{ etiquetaEstado(r.estado) }}</span>
          </header>

          <!-- Badges claros de tarifa anterior -> nueva -->
          <div class="mc-rates">
            <span class="mc-rates__label">{{ tx('Cambio de tarifa y alcance', 'Rate & coverage transition') }}</span>
            <div class="mc-rates__flow">
              <span class="mc-rate-badge is-prev">
                <b>{{ r.tarifa_anterior || '—' }}</b>
                <small>{{ etiquetaAlcance(r.alcance_anterior) }}</small>
              </span>
              <span class="mc-rates__arrow" aria-hidden="true">→</span>
              <span class="mc-rate-badge is-next">
                <b>{{ r.tarifa_nueva || '—' }}</b>
                <small>{{ etiquetaAlcance(r.alcance_nuevo) }}</small>
              </span>
            </div>
          </div>

          <div class="mc-grid">
            <div class="mc-cell">
              <span>{{ r.estado === 'Cambio' ? tx('Sede del cambio', 'Branch of change') : tx('Sede pausada', 'Paused branch') }}</span>
              <strong>{{ r.sede || r.sede_pausada || '—' }}</strong>
            </div>
            <div class="mc-cell">
              <span>{{ tx('Membresía origen', 'Origin branch') }}</span>
              <strong>{{ r.sede_membresia || '—' }}</strong>
            </div>
            <div class="mc-cell">
              <span>{{ tx('Fecha del cambio', 'Change date') }}</span>
              <strong>{{ fecha(r.fecha_cambio) }}</strong>
              <small v-if="r.registrado_por">{{ r.registrado_por }}</small>
            </div>
            <div v-if="r.estado === 'Pausada'" class="mc-cell">
              <span>{{ tx('Membresía actual', 'Current membership') }}</span>
              <strong>{{ r.tarifa_actual || '—' }}</strong>
              <small>{{ r.estatus_membresia || '' }}<template v-if="r.vencimiento_membresia"> · {{ tx('corte', 'due') }} {{ fecha(r.vencimiento_membresia) }}</template></small>
            </div>
            <div v-else-if="r.fecha_recuperacion" class="mc-cell">
              <span>{{ r.estado === 'Recuperada' ? tx('Fecha de recuperación', 'Restored date') : tx('Actualizada', 'Updated') }}</span>
              <strong>{{ fecha(r.fecha_recuperacion) }}</strong>
              <small v-if="r.recuperado_por">{{ r.recuperado_por }}</small>
            </div>
          </div>

          <footer v-if="r.estado === 'Pausada' || r.estado === 'Recuperada'" class="mc-card__foot">
            <template v-if="r.estado === 'Pausada'">
              <span class="mc-foot-note">
                {{ r.recuperable ? tx('Inscripción pausada lista para reactivar sin duplicar.', 'Paused enrollment ready to restore without duplicates.') : tx('Sin membresía origen activa para reactivar.', 'No active origin membership to restore.') }}
              </span>
              <FfButton
                v-if="r.recuperable"
                tamano="sm"
                @click="abrirRecuperar(r)"
              >
                <template #icono>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                </template>
                {{ tx('Recuperar sede', 'Restore branch') }}
              </FfButton>
              <span v-else class="mc-foot-pill is-muted">{{ tx('No recuperable', 'Not restorable') }}</span>
            </template>
            <template v-else-if="r.estado === 'Recuperada'">
              <span class="mc-foot-pill is-ok">
                {{ tx('Sede reactivada', 'Branch restored') }}<template v-if="r.fecha_recuperacion"> · {{ fecha(r.fecha_recuperacion) }}</template>
              </span>
              <span v-if="r.recuperado_por" class="mc-foot-actor">{{ tx('Por', 'By') }} {{ r.recuperado_por }}</span>
            </template>
          </footer>
        </article>
      </div>
    </FfBitacoraShell>

    <FfDialogo
      v-if="recuperando"
      :titulo="tx('Recuperar sede', 'Restore branch')"
      :subtitulo="`${recuperando.cliente} · ${recuperando.sede_pausada || ''}`"
      ancho="md"
      :ocupado="guardando"
      @cerrar="cerrarRecuperar"
    >
      <div class="mc-recover">
        <p class="mc-recover__intro">
          {{ tx('Para que', 'For') }} <strong>{{ recuperando.cliente }}</strong>
          {{ tx('vuelva a entrar en', 'to access') }} <strong>{{ recuperando.sede_pausada }}</strong>,
          {{ tx('elige una tarifa multi-sede de', 'choose a multi-branch rate from') }} <strong>{{ opciones?.sede_membresia || recuperando.sede_membresia }}</strong>
          {{ tx('que incluya esa sede. Se reactiva la misma inscripción sin duplicarla.', 'that includes that branch. The same enrollment is reactivated without duplication.') }}
        </p>

        <EstadoVista v-if="cargandoOpciones" estado="cargando" compacto :titulo="tx('Buscando tarifas disponibles…', 'Loading available rates…')" />
        <EstadoVista
          v-else-if="!opciones?.tarifas?.length"
          estado="vacio"
          compacto
          :titulo="tx('No hay tarifas multi-sede activas que incluyan esta sede.', 'No active multi-branch rates include this branch.')"
          :detalle="tx('Créala en Precios y promociones para poder recuperar esta inscripción.', 'Create one in Pricing & promos to restore this enrollment.')"
        />
        <div v-else class="mc-rate-list" role="radiogroup">
          <label
            v-for="tf in opciones.tarifas"
            :key="tf.ID_Precio"
            class="mc-rate-option"
            :class="{ active: precioRecuperar === tf.ID_Precio }"
          >
            <input v-model="precioRecuperar" type="radio" :value="tf.ID_Precio" />
            <span class="mc-rate-option__main">
              <strong>{{ tf.Nombre_Paquete }}</strong>
              <small>
                {{ tf.Periodo }} · {{ etiquetaAlcance(tf.Alcance_Sedes) }}
                <template v-if="tf.sugerida"> · {{ tx('tarifa anterior', 'previous rate') }}</template>
              </small>
            </span>
            <span class="mc-rate-option__price">{{ money(tf.Precio) }}</span>
          </label>
        </div>

        <p class="mc-recover__hint">{{ tx('La nueva mensualidad se cobra en Pagos con el siguiente cobro.', 'The new fee is billed in Payments with the next charge.') }}</p>
      </div>

      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="cerrarRecuperar">{{ tx('Cancelar', 'Cancel') }}</FfButton>
        <FfButton :disabled="!precioRecuperar" :cargando="guardando" :texto-cargando="tx('Recuperando…', 'Restoring…')" @click="recuperar">
          {{ tx('Confirmar recuperación', 'Confirm restore') }}
        </FfButton>
      </template>
    </FfDialogo>
  </component>
</template>

<script setup lang="ts">
import { monedaActual, regionActual } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import { textoSeguro } from '@/utils/erroresApi';
import { avatarStyle } from '@/utils/avatar';
import { getActiveSedeId, getGymToken } from '@/utils/gymSession';
import AppPagination from '@/components/ui/AppPagination.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfBitacoraShell, { type BitacoraKpi } from '@/components/ui/FfBitacoraShell.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import { usePagination } from '@/composables/usePagination';
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER';
const HEADINGS: Record<RoleKey, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
};

const route = useRoute();
const roleKey = computed<RoleKey>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return r === 'GYM_ADMIN' || r === 'GYM_MANAGER' ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
const vistaGlobal = computed(() => roleKey.value !== 'GYM_MANAGER');

const leerIdiomaRol = () => localStorage.getItem(`${roleKey.value}-idioma`) || localStorage.getItem('GYM_ACCOUNT-idioma') || 'es';
const lang = ref(leerIdiomaRol());
const tx = (es: string, en: string) => (lang.value === 'en' ? traducir(es, en) : es);
const handleLangChange = (e: Event) => { lang.value = (e as CustomEvent<{ idioma?: string }>).detail?.idioma || leerIdiomaRol(); };

interface Registro {
  ID_Cambio: number; ID_Inscripto: number; cliente: string; correo: string | null; celular: string | null; foto_url: string | null;
  sede_pausada: string | null; sede?: string | null; sede_membresia: string | null; tarifa_anterior: string | null; tarifa_nueva: string | null; tarifa_actual: string | null;
  alcance_anterior: string | null; alcance_nuevo: string | null; estatus_membresia: string | null; vencimiento_membresia: string | null;
  estado: 'Cambio' | 'Pausada' | 'Recuperada' | 'Eliminada'; recuperable: boolean; fecha_cambio: string | null; fecha_recuperacion: string | null;
  registrado_por: string | null; recuperado_por: string | null;
}
interface Opcion { ID_Precio: number; Nombre_Paquete: string; Precio: number; Periodo: string; Alcance_Sedes: string; sugerida: boolean }

const toastRef = ref<{ notify?: (m: string, t: string) => void } | null>(null);
const registros = ref<Registro[]>([]);
const resumen = ref({ cambios: 0, pausadas: 0, recuperadas: 0, eliminadas: 0 });
const loading = ref(false);
const loadError = ref('');
const estado = ref<'Cambio' | 'Pausada' | 'Recuperada' | 'Eliminada' | 'todos'>('todos');
const todas = ref(false);
const search = ref('');
const recuperando = ref<Registro | null>(null);
const opciones = ref<{ sede_membresia: string; tarifas: Opcion[] } | null>(null);
const cargandoOpciones = ref(false);
const precioRecuperar = ref<number | null>(null);
const guardando = ref(false);
const sedeEvento = ref(0);
const iniciales = (n: string) => String(n || '').trim().split(/\s+/).slice(0, 2).map((p) => p[0] ?? '').join('').toUpperCase() || '?';
const API = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/i, '');

const opcionesEstado = computed(() => [
  { value: 'todos', label: tx('Todos los estados', 'All statuses') },
  { value: 'Cambio', label: tx('Cambios de tarifa', 'Rate changes') },
  { value: 'Pausada', label: tx('Pausadas', 'Paused') },
  { value: 'Recuperada', label: tx('Recuperadas', 'Restored') },
  { value: 'Eliminada', label: tx('Eliminadas', 'Deleted') },
]);

const kpis = computed<BitacoraKpi[]>(() => [
  { etiqueta: tx('Cambios', 'Changes'), valor: resumen.value.cambios, tono: 'info' },
  { etiqueta: tx('Pausadas', 'Paused'), valor: resumen.value.pausadas, tono: 'warn' },
  { etiqueta: tx('Recuperadas', 'Restored'), valor: resumen.value.recuperadas, tono: 'ok' },
  { etiqueta: tx('Eliminadas', 'Deleted'), valor: resumen.value.eliminadas, tono: 'danger' },
]);

const sedeId = (): number => {
  if (sedeEvento.value > 0) return sedeEvento.value;
  const q = Number(route.query.sede_id);
  if (Number.isInteger(q) && q > 0) return q;
  return getActiveSedeId() || 0;
};
const sedeActual = computed(() => sedeId() || null);

const api = async (path: string, init: RequestInit = {}) => {
  const auth = getGymToken();
  if (!auth) throw new Error(tx('Sesión caducada.', 'Session expired.'));
  const res = await fetch(`${API}/api/gym/${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auth}`,
      'X-Sede-ID': String(sedeId() || ''),
      ...(init.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.message || `Error HTTP ${res.status}`);
  return body;
};

const money = (n: number | string) => new Intl.NumberFormat(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' }).format(Number(n) || 0);
const fecha = (v: string | null) => {
  if (!v) return '—';
  const d = new Date(String(v).length <= 10 ? `${v}T12:00:00` : String(v).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? String(v).slice(0, 10) : d.toLocaleDateString(regionActual(), { day: '2-digit', month: 'short', year: 'numeric' });
};
const etiquetaAlcance = (a: string | null) => ({ una: tx('1 sede', '1 branch'), varias: tx('Varias sedes', 'Several branches'), todas: tx('Todas las sedes', 'All branches') } as Record<string, string>)[a || ''] || a || '—';
/** Separa el correo en usuario y "@dominio" para que, si no cabe, parta después de la arroba y no a media palabra. */
const partesCorreo = (correo: string): [string, string] => {
  const i = correo.lastIndexOf('@');
  return i > 0 ? [correo.slice(0, i), correo.slice(i)] : [correo, ''];
};
const etiquetaEstado = (e: string) => ({ Cambio: tx('Cambio de tarifa', 'Rate change'), Pausada: tx('Pausada', 'Paused'), Recuperada: tx('Recuperada', 'Restored'), Eliminada: tx('Eliminada', 'Deleted') } as Record<string, string>)[e] || e;

const filtrados = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return registros.value;
  return registros.value.filter((r) => [r.cliente, r.correo, r.celular, r.sede, r.sede_pausada, r.sede_membresia, r.tarifa_anterior, r.tarifa_nueva]
    .some((v) => String(v || '').toLowerCase().includes(q)));
});

const sinFiltros = computed(() => estado.value === 'todos' && !search.value.trim());
function limpiarFiltros() {
  estado.value = 'todos';
  search.value = '';
}

const { page: mcPage, pageSize: mcPageSize, items: mcItems } = usePagination(filtrados);

let secuencia = 0;
const cargar = async () => {
  const sede = sedeId();
  if (!sede) { loadError.value = tx('Selecciona una sucursal.', 'Select a branch.'); return; }
  const req = ++secuencia;
  loading.value = true;
  loadError.value = '';
  try {
    const d = await api(`cambios-membresia?sede_id=${sede}&estado=${encodeURIComponent(estado.value)}${todas.value && vistaGlobal.value ? '&todas=1' : ''}`);
    if (req !== secuencia) return;
    registros.value = Array.isArray(d.registros) ? d.registros : [];
    resumen.value = { cambios: 0, pausadas: 0, recuperadas: 0, eliminadas: 0, ...(d.resumen || {}) };
  } catch (e) {
    if (req === secuencia) loadError.value = textoSeguro(e, tx('No se pudo cargar la bitácora.', 'Could not load the logbook.'));
  } finally {
    if (req === secuencia) loading.value = false;
  }
};

const abrirRecuperar = async (r: Registro) => {
  recuperando.value = r;
  opciones.value = null;
  precioRecuperar.value = null;
  cargandoOpciones.value = true;
  try {
    opciones.value = await api(`cambios-membresia/${r.ID_Cambio}/opciones?sede_id=${sedeId()}`);
    const sugerida = opciones.value?.tarifas?.find((x) => x.sugerida) || opciones.value?.tarifas?.[0];
    precioRecuperar.value = sugerida ? sugerida.ID_Precio : null;
  } catch (e) {
    toastRef.value?.notify?.(textoSeguro(e), 'error');
    recuperando.value = null;
  } finally {
    cargandoOpciones.value = false;
  }
};
const cerrarRecuperar = () => { if (!guardando.value) recuperando.value = null; };
const recuperar = async () => {
  if (!recuperando.value || !precioRecuperar.value || guardando.value) return;
  guardando.value = true;
  try {
    const d = await api(`cambios-membresia/${recuperando.value.ID_Cambio}/recuperar`, {
      method: 'POST',
      body: JSON.stringify({ sede_id: sedeId(), id_precio: precioRecuperar.value }),
    });
    toastRef.value?.notify?.(d?.message || tx('Sede recuperada.', 'Branch restored.'), 'success');
    recuperando.value = null;
    await cargar();
  } catch (e) {
    toastRef.value?.notify?.(textoSeguro(e), 'error');
  } finally {
    guardando.value = false;
  }
};

const cambioSede = (event?: Event) => {
  const detail = (event as CustomEvent<Record<string, unknown>> | undefined)?.detail;
  const id = Number(detail?.sede_id ?? detail?.sedeId ?? detail?.selectedSedeId ?? detail?.ID_Sede ?? detail?.id ?? 0);
  sedeEvento.value = Number.isInteger(id) && id > 0 ? id : 0;
  void cargar();
};

watch([estado, todas], () => { void cargar(); });
watch(() => route.query.sede_id, () => { sedeEvento.value = 0; void cargar(); });
watch(roleKey, () => { lang.value = leerIdiomaRol(); });
onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  window.addEventListener('sahwa:branch-changed', cambioSede);
  void cargar();
});
onUnmounted(() => {
  secuencia++;
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  window.removeEventListener('sahwa:branch-changed', cambioSede);
});
</script>

<style scoped>
.mc-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--ui-border-strong);
  border-radius: var(--ui-radius);
  background: var(--ui-input);
  color: var(--ui-title);
  font-size: 0.84rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.mc-toggle input { accent-color: var(--ui-accent); }

.mc-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(380px, 100%), 1fr));
  gap: 14px;
  min-width: 0;
}
.mc-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-lg, 16px);
  background: var(--ui-surface);
}
.mc-card.is-cambio { }
.mc-card.is-pausada { }
.mc-card.is-recuperada { }
.mc-card.is-eliminada { opacity: 0.86; }

.mc-card__head {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: start;
  gap: 12px;
  min-width: 0;
}
.mc-avatar {
  display: grid;
  place-items: center;
  flex: none;
  color: var(--ui-title);
  font-size: 0.8rem;
  font-weight: 700;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--ui-border-strong);
}
.mc-who {
  min-width: 0;
  display: grid;
  gap: 5px;
}
.mc-who__name {
  color: var(--ui-title);
  font-size: 0.96rem;
  font-weight: 700;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mc-contact {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-width: 0;
}
.mc-contact__email,
.mc-contact__phone {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  color: var(--ui-muted);
  font-size: 0.76rem;
  line-height: 1.3;
}
.mc-contact__email svg,
.mc-contact__phone svg {
  width: 13px;
  height: 13px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
}
.mc-contact__email { align-items: flex-start; }
.mc-contact__email svg { margin-top: 2px; }
.mc-contact__email span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.mc-contact__phone {
  white-space: nowrap;
}
.mc-contact__empty { color: var(--ui-muted); font-size: 0.76rem; }

.mc-state-badge {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
  white-space: nowrap;
  border: 1px solid transparent;
}
.mc-state-badge.is-cambio {
  background: color-mix(in srgb, var(--ui-info) 14%, transparent);
  border-color: color-mix(in srgb, var(--ui-info) 38%, transparent);
  color: var(--ui-info);
}
.mc-state-badge.is-pausada {
  background: color-mix(in srgb, var(--ui-warning) 16%, transparent);
  border-color: color-mix(in srgb, var(--ui-warning) 42%, transparent);
  color: var(--ui-warning);
}
.mc-state-badge.is-recuperada {
  background: color-mix(in srgb, var(--ui-success) 14%, transparent);
  border-color: color-mix(in srgb, var(--ui-success) 38%, transparent);
  color: var(--ui-success);
}
.mc-state-badge.is-eliminada {
  background: color-mix(in srgb, var(--ui-danger) 14%, transparent);
  border-color: color-mix(in srgb, var(--ui-danger) 38%, transparent);
  color: var(--ui-danger);
}

/* Badges de tarifas */
.mc-rates {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--ui-border);
  border-radius: 12px;
  background: var(--ui-surface-2);
  min-width: 0;
}
.mc-rates__label {
  color: var(--ui-muted);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.mc-rates__flow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.mc-rate-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 5px 10px;
  border-radius: 10px;
  border: 1px solid var(--ui-border-strong);
  font-size: 0.78rem;
}
.mc-rate-badge b {
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mc-rate-badge small {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  white-space: nowrap;
  background: color-mix(in srgb, var(--ui-text) 10%, transparent);
  color: var(--ui-muted);
}
.mc-rate-badge.is-prev {
  background: transparent;
  color: var(--ui-muted);
}
.mc-rate-badge.is-prev b {
  text-decoration: line-through;
}
.mc-rate-badge.is-next {
  border-color: color-mix(in srgb, var(--ui-accent) 45%, transparent);
  background: color-mix(in srgb, var(--ui-accent) 12%, transparent);
  color: var(--ui-title);
}
.mc-rate-badge.is-next small {
  background: color-mix(in srgb, var(--ui-accent) 20%, transparent);
  color: var(--ui-accent);
}
.mc-rates__arrow {
  color: var(--ui-accent);
  font-weight: 800;
  flex: none;
}

/* Grid limpio de metadatos */
.mc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
  min-width: 0;
}
.mc-cell {
  min-width: 0;
  display: grid;
  gap: 2px;
  align-content: start;
}
.mc-cell span {
  color: var(--ui-muted);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.mc-cell strong {
  color: var(--ui-title);
  font-size: 0.86rem;
  font-weight: 600;
  overflow-wrap: break-word;
}
.mc-cell small {
  color: var(--ui-muted);
  font-size: 0.74rem;
  overflow-wrap: break-word;
}

/* Pie visible para pausadas y recuperadas */
.mc-card__foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--ui-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.mc-foot-note {
  flex: 1 1 180px;
  min-width: 0;
  color: var(--ui-muted);
  font-size: 0.76rem;
  line-height: 1.4;
}
.mc-foot-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}
.mc-foot-pill.is-ok {
  background: color-mix(in srgb, var(--ui-success) 14%, transparent);
  color: var(--ui-success);
}
.mc-foot-pill.is-muted {
  background: color-mix(in srgb, var(--ui-text) 10%, transparent);
  color: var(--ui-muted);
}
.mc-foot-actor {
  color: var(--ui-muted);
  font-size: 0.74rem;
  white-space: nowrap;
}

/* Diálogo de recuperación */
.mc-recover { display: grid; gap: 14px; min-width: 0; }
.mc-recover__intro { margin: 0; color: var(--ui-muted); font-size: 0.86rem; line-height: 1.55; }
.mc-recover__intro strong { color: var(--ui-title); }
.mc-recover__hint { margin: 0; color: var(--ui-muted); font-size: 0.78rem; }
.mc-rate-list { display: grid; gap: 8px; }
.mc-rate-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--ui-border-strong);
  border-radius: 12px;
  background: var(--ui-surface-2);
  cursor: pointer;
}
.mc-rate-option.active {
  border-color: var(--ui-accent);
  background: color-mix(in srgb, var(--ui-accent) 10%, var(--ui-surface-2));
}
.mc-rate-option input { accent-color: var(--ui-accent); flex: none; }
.mc-rate-option__main { flex: 1; min-width: 0; display: grid; gap: 2px; }
.mc-rate-option__main strong { color: var(--ui-title); font-size: 0.88rem; }
.mc-rate-option__main small { color: var(--ui-muted); font-size: 0.76rem; }
.mc-rate-option__price { color: var(--ui-accent); font-family: var(--ff-font-mono, monospace); font-weight: 800; white-space: nowrap; }

@media (max-width: 560px) {
  .mc-card__head { grid-template-columns: 40px minmax(0, 1fr); }
  .mc-avatar { width: 40px; height: 40px; }
  .mc-state-badge { grid-column: 1 / -1; justify-self: start; }
  .mc-grid { grid-template-columns: 1fr; }
}

/* El cambio de tarifa es lo importante de la tarjeta: va grande y sin cajas dentro de cajas. */
.mc-rates { padding: 0; border: 0; background: none; }
.mc-rates__label { display: none; }
.mc-who__name { overflow: visible; font-size: 1.05rem; white-space: normal; }
.mc-cell > span { font-size: .8rem; letter-spacing: 0; text-transform: none; }
@media (max-width: 640px) { .mc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
