<script setup lang="ts">
import { regionActual, zonaActual } from '@/utils/region';
/**
 * Reporte / Ticket de ganancias del Punto de venta por Día, Semana, Mes o rango personalizado.
 * Muestra KPIs (Ventas totales, Costo total, Ganancia neta, Margen promedio), desglose por producto
 * y descarga del resumen como ticket PNG sin recortes.
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfResumenEstados from '@/components/ui/FfResumenEstados.vue';
import FfTabs from '@/components/ui/FfTabs.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import ProductoImagen from '@/components/ui/ProductoImagen.vue';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { emitirNotificacion } from '@/utils/notificacionesBus';
import { tx, uiLang } from '@/composables/useUiLang';
import { descargarGananciasPosPng } from '@/utils/posTicketCanvas';
import { dinero, plural } from './posUtils';

type Periodo = 'dia' | 'semana' | 'mes' | 'personalizado';

interface ProductoGanancia {
  id_producto: number | null;
  nombre: string;
  sku?: string | null;
  categoria?: string | null;
  imagen_url?: string | null;
  unidades: number;
  ingresos: number;
  costo_unitario: number | null;
  costo_total: number;
  ganancia: number;
  margen_pct: number;
  sin_costo?: boolean;
}

interface RespuestaGanancias {
  periodo: Periodo;
  desde: string;
  hasta: string;
  sucursal: string;
  gimnasio: string;
  kpis: {
    ventas_totales: number;
    costo_total: number;
    ganancia_neta: number;
    margen_promedio: number;
    unidades_vendidas: number;
    tickets: number;
    productos_sin_costo: number;
  };
  productos: ProductoGanancia[];
}

const props = defineProps<{ sedeId: number }>();

const hoyIso = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaActual(), year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return `${g('year')}-${g('month')}-${g('day')}`;
};

const periodo = ref<Periodo>('dia');
const desde = ref(hoyIso());
const hasta = ref(hoyIso());
const datos = ref<RespuestaGanancias | null>(null);
const categoriaFiltro = ref('');
const busqueda = ref('');
const cargando = shallowRef(false);
const descargando = shallowRef(false);
const error = ref('');

const categoriasDisponibles = computed(() => {
  const lista = datos.value?.productos ?? [];
  return [...new Set(lista.map((p) => (p.categoria || '').trim()).filter(Boolean))];
});

const productosFiltrados = computed(() => {
  const lista = datos.value?.productos ?? [];
  const q = busqueda.value.trim().toLowerCase();
  const cat = categoriaFiltro.value;
  return lista.filter((p) => {
    if (cat && (p.categoria || '').trim() !== cat) return false;
    if (!q) return true;
    return p.nombre.toLowerCase().includes(q)
      || (p.sku || '').toLowerCase().includes(q)
      || (p.categoria || '').toLowerCase().includes(q);
  });
});

const OPCIONES: Array<{ id: Periodo; es: string; en: string }> = [
  { id: 'dia', es: 'Día', en: 'Day' },
  { id: 'semana', es: 'Semana', en: 'Week' },
  { id: 'mes', es: 'Mes', en: 'Month' },
  { id: 'personalizado', es: 'Rango', en: 'Range' },
];

const etiquetaPeriodo = computed(() => {
  const op = OPCIONES.find((o) => o.id === periodo.value);
  return op ? tx(op.es, op.en) : '';
});

const rangoTexto = computed(() => {
  if (!datos.value) return '';
  return datos.value.desde === datos.value.hasta
    ? datos.value.desde
    : `${datos.value.desde} — ${datos.value.hasta}`;
});

const fechaCorta = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' });
const rangoLegible = computed(() => {
  if (!datos.value) return '';
  const { desde: a, hasta: b } = datos.value;
  return a === b ? fechaCorta(a) : `${fechaCorta(a)} – ${fechaCorta(b)}`;
});
const segmentos = computed(() => {
  const k = datos.value?.kpis;
  if (!k) return [];
  const lang = uiLang.value === 'en' ? 'en' : 'es';
  return [
    { id: 'ventas', texto: tx('Ventas', 'Sales'), valor: dinero(k.ventas_totales), peso: 0, tono: 'var(--ff-tono-neutro)', nota: plural(k.tickets, ['ticket', 'tickets'], ['ticket', 'tickets'], lang) },
    { id: 'costo', texto: tx('Costo', 'Cost'), valor: dinero(k.costo_total), peso: Math.max(0, k.costo_total), tono: 'var(--ui-warning)', nota: plural(k.unidades_vendidas, ['unidad', 'unidades'], ['unit', 'units'], lang) },
    { id: 'ganancia', texto: tx('Ganancia', 'Profit'), valor: `${k.margen_promedio.toFixed(1)}%`, peso: Math.max(0, k.ganancia_neta), tono: 'var(--ui-success)', nota: tx('de lo vendido', 'of sales') },
  ];
});
/** Largo de la barra de cada producto frente al que más gana (o pierde). */
const mayorGanancia = computed(() => Math.max(1, ...(datos.value?.productos ?? []).map((p) => Math.abs(p.ganancia))));

async function cargar() {
  if (!props.sedeId) return;
  cargando.value = true;
  error.value = '';
  try {
    const q = new URLSearchParams({ sede_id: String(props.sedeId), periodo: periodo.value });
    if (periodo.value === 'personalizado') {
      q.set('desde', desde.value);
      q.set('hasta', hasta.value);
    }
    datos.value = await apiFetch<RespuestaGanancias>(`/api/gym/pos/ganancias?${q}`, {
      token: getGymToken(),
      headers: { 'X-Sede-ID': String(props.sedeId) },
    });
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo cargar el resumen de ganancias.', 'Could not load profit summary.'));
  } finally {
    cargando.value = false;
  }
}

function elegirPeriodo(p: Periodo) {
  periodo.value = p;
  if (p !== 'personalizado') void cargar();
}

watch(() => props.sedeId, () => void cargar());
onMounted(() => void cargar());

async function descargarPng() {
  if (!datos.value || descargando.value) return;
  descargando.value = true;
  try {
    const d = datos.value;
    await descargarGananciasPosPng(
      {
        gimnasio: d.gimnasio,
        sucursal: d.sucursal,
        periodoEtiqueta: etiquetaPeriodo.value,
        rango: rangoTexto.value,
        ventasTotales: d.kpis.ventas_totales,
        costoTotal: d.kpis.costo_total,
        gananciaNeta: d.kpis.ganancia_neta,
        margenPromedio: d.kpis.margen_promedio,
        unidades: d.kpis.unidades_vendidas,
        tickets: d.kpis.tickets,
        productos: d.productos.map((p) => ({
          nombre: p.nombre,
          sku: p.sku,
          unidades: p.unidades,
          ingresos: p.ingresos,
          costo_total: p.costo_total,
          ganancia: p.ganancia,
          margen_pct: p.margen_pct,
          sin_costo: p.sin_costo,
        })),
      },
      `${d.periodo}_${d.desde}`,
    );
    emitirNotificacion(tx('Resumen de ganancias descargado en PNG.', 'Profit summary downloaded as PNG.'), 'success');
  } catch (e) {
    emitirNotificacion(textoSeguro(e, tx('No se pudo generar el ticket PNG.', 'Could not generate the PNG ticket.')), 'error');
  } finally {
    descargando.value = false;
  }
}
</script>

<template>
  <section class="gp">
    <!-- Barra de filtros -->
    <div class="gp__barra">
      <FfTabs :model-value="periodo" :etiqueta="tx('Periodo de ganancias', 'Profit period')" :pestanas="OPCIONES.map((o) => ({ valor: o.id, texto: tx(o.es, o.en) }))" class="gp__periodo" @update:model-value="elegirPeriodo" />

      <div class="gp__acciones">
        <FfButton variante="secundario" :cargando="cargando" @click="cargar">
          {{ tx('Actualizar', 'Refresh') }}
        </FfButton>
        <FfButton :disabled="!datos || cargando" :cargando="descargando" :texto-cargando="tx('Generando…', 'Generating…')" @click="descargarPng">
          {{ tx('Descargar resumen', 'Download summary') }}
        </FfButton>
      </div>
    </div>

    <div v-if="periodo === 'personalizado'" class="gp__rango">
      <FfField v-model="desde" type="date" :label="tx('Desde', 'From')" :max="hoyIso()" />
      <FfField v-model="hasta" type="date" :label="tx('Hasta', 'To')" :max="hoyIso()" />
      <FfButton :cargando="cargando" @click="cargar">{{ tx('Aplicar', 'Apply') }}</FfButton>
    </div>

    <EstadoVista v-if="cargando && !datos" estado="cargando" compacto />
    <EstadoVista v-else-if="error" estado="error" compacto :titulo="error" @reintentar="cargar" />

    <template v-else-if="datos">
      <FfResumenEstados
        :numero="dinero(datos.kpis.ganancia_neta)"
        :titulo="tx('ganancia neta', 'net profit')"
        :detalle="rangoLegible"
        :tono="datos.kpis.ganancia_neta < 0 ? 'var(--ui-danger)' : 'var(--ui-success)'"
        :etiqueta="tx('Resumen del periodo', 'Period summary')"
        :segmentos="segmentos"
        solo-lectura
      />

      <p v-if="datos.kpis.productos_sin_costo > 0" class="gp__aviso" role="note">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></svg>
        <span>
          <b>{{ tx(
            `${datos.kpis.productos_sin_costo} ${datos.kpis.productos_sin_costo === 1 ? 'producto sin costo' : 'productos sin costo'}`,
            `${datos.kpis.productos_sin_costo} ${datos.kpis.productos_sin_costo === 1 ? 'product without cost' : 'products without cost'}`,
          ) }}.</b>
          {{ tx('Su ganancia sale más alta de lo real porque falta capturar cuánto te cuesta.', 'Its profit looks higher than it really is because its cost is missing.') }}
        </span>
      </p>

      <!-- Desglose por producto -->
        <div v-if="datos.productos.length" class="gp__filtros-prod">
          <FfField
            v-model="busqueda"
            type="search"
            :placeholder="tx('Filtrar por producto, SKU o categoría…', 'Filter by product, SKU or category…')"
            class="gp__buscar"
          />
          <div v-if="categoriasDisponibles.length" class="gp__chips" role="group" :aria-label="tx('Filtrar por categoría', 'Filter by category')">
            <button type="button" class="gp__chip" :class="{ on: categoriaFiltro === '' }" @click="categoriaFiltro = ''">
              {{ tx('Todas', 'All') }}
            </button>
            <button
              v-for="cat in categoriasDisponibles"
              :key="cat"
              type="button"
              class="gp__chip"
              :class="{ on: categoriaFiltro === cat }"
              @click="categoriaFiltro = cat"
            >
              {{ cat }}
            </button>
          </div>
        </div>

        <EstadoVista
          v-if="!datos.productos.length"
          estado="vacio"
          class="gp__vacio"
          :titulo="tx('Sin ventas en este periodo', 'No sales in this period')"
          :detalle="tx('Prueba cambiando a Semana, Mes o un rango distinto.', 'Try switching to Week, Month, or another date range.')"
        />

        <EstadoVista
          v-else-if="!productosFiltrados.length"
          estado="vacio"
          class="gp__vacio"
          :titulo="tx('Ningún producto coincide', 'No products match')"
        >
          <FfButton tamano="sm" variante="secundario" @click="busqueda = ''; categoriaFiltro = ''">{{ tx('Quitar filtros', 'Clear filters') }}</FfButton>
        </EstadoVista>

        <div v-else class="gp__tabla-wrap">
          <table class="gp__tabla">
            <thead>
              <tr>
                <th>{{ tx('Producto', 'Product') }}</th>
                <th class="num">{{ tx('Unidades', 'Units') }}</th>
                <th class="num">{{ tx('Ingresos', 'Revenue') }}</th>
                <th class="num">{{ tx('Costo', 'Cost') }}</th>
                <th class="num">{{ tx('Ganancia', 'Profit') }}</th>
                <th class="num">{{ tx('Margen', 'Margin') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in productosFiltrados" :key="`${p.id_producto}-${p.nombre}`">
                <td class="prod" :data-label="tx('Producto', 'Product')">
                  <div class="gp__prod">
                    <span class="gp__thumb">
                      <ProductoImagen :url="p.imagen_url" :nombre="p.nombre" :categoria="p.categoria" />
                    </span>
                    <div class="gp__prod-txt">
                      <strong>{{ p.nombre }}</strong>
                      <small v-if="p.sku || p.categoria">{{ [p.sku, p.categoria].filter(Boolean).join(' · ') }}</small>
                    </div>
                  </div>
                </td>
                <td class="num" :data-label="tx('Unidades', 'Units')">{{ p.unidades }}</td>
                <td class="num" :data-label="tx('Ingresos', 'Revenue')">{{ dinero(p.ingresos) }}</td>
                <td class="num" :data-label="tx('Costo', 'Cost')">
                  <span v-if="p.sin_costo" class="gp__sin-costo">{{ tx('Sin costo', 'No cost') }}</span>
                  <template v-else>{{ dinero(p.costo_total) }}</template>
                </td>
                <td class="num gan" :class="{ neg: p.ganancia < 0 }" :data-label="tx('Ganancia', 'Profit')">
                  {{ dinero(p.ganancia) }}
                  <span class="gp__barra-gan" aria-hidden="true"><i :style="{ width: `${Math.round((Math.abs(p.ganancia) / mayorGanancia) * 100)}%` }"></i></span>
                </td>
                <td class="num" :data-label="tx('Margen', 'Margin')">
                  <span class="gp__pct" :class="{ neg: p.margen_pct < 0 }">{{ p.margen_pct.toFixed(1) }}%</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
    </template>
  </section>
</template>

<style scoped>
.gp { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.gp__barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.gp__acciones { display: flex; flex-wrap: wrap; gap: 8px; }
.gp__acciones :deep(.ff-ui-btn) { min-height: 44px; }
.gp__rango { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
.gp__rango > :not(button) { flex: 1 1 150px; max-width: 220px; }
.gp__aviso { display: flex; align-items: flex-start; gap: 10px; margin: 0; padding: 12px 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-warning) 11%, var(--ui-surface)); color: var(--ui-text); font-size: 0.86rem; line-height: 1.45; }
.gp__aviso svg { width: 18px; height: 18px; flex: none; margin-top: 2px; fill: none; stroke: var(--ui-warning); stroke-width: 2; stroke-linecap: round; }
.gp__aviso b { color: var(--ui-title); font-weight: 600; }
.gp__vacio { border: 1px dashed var(--ui-border-strong); border-radius: var(--ui-radius-lg); }
.gp__filtros-prod { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.gp__chips { display: flex; flex-wrap: wrap; gap: 8px; }
.gp__chip { flex: none; min-height: 38px; padding: 0 14px; border: 1px solid var(--ui-border-strong); border-radius: 999px; background: transparent; color: var(--ui-text); font: inherit; font-size: 0.82rem; font-weight: 600; white-space: nowrap; cursor: pointer; }
.gp__chip:hover { border-color: var(--ui-accent); }
.gp__chip:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.gp__chip.on { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 15%, transparent); color: var(--ui-title); }
.gp__tabla-wrap { overflow-x: auto; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.gp__tabla { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
.gp__tabla th { padding: 14px 18px; background: color-mix(in srgb, var(--ui-table-head) 60%, transparent); color: var(--ui-muted); font-size: 0.78rem; font-weight: 600; text-align: left; white-space: nowrap; }
.gp__tabla td { padding: 13px 18px; border-top: 1px solid var(--ui-border); vertical-align: middle; }
.gp__tabla .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.gp__tabla td.gan { --t: var(--ui-success); min-width: 130px; color: var(--t); font-size: 1rem; font-weight: 700; }
.gp__tabla td.gan.neg { --t: var(--ui-danger); }
.gp__barra-gan { display: flex; justify-content: flex-end; height: 5px; margin-top: 5px; overflow: hidden; border-radius: 3px; background: color-mix(in srgb, var(--ui-text) 10%, transparent); }
.gp__barra-gan i { min-width: 3px; border-radius: 3px; background: var(--t); }
.gp__prod { display: flex; align-items: center; gap: 14px; min-width: 0; }
.gp__thumb { width: 46px; height: 46px; flex: none; overflow: hidden; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); }
.gp__prod-txt { min-width: 0; display: grid; gap: 2px; }
.gp__prod-txt strong { color: var(--ui-title); font-size: 0.93rem; font-weight: 600; overflow-wrap: break-word; }
.gp__prod-txt small, .gp__sin-costo { color: var(--ui-muted); font-size: 0.78rem; }
.gp__pct.neg { color: var(--ui-danger); }

@media (max-width: 860px) {
  .gp__tabla-wrap { overflow: visible; border: 0; border-radius: 0; background: transparent; }
  .gp__tabla { display: block; }
  .gp__tabla thead { display: none; }
  .gp__tabla tbody { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 14px; }
  .gp__tabla tr { min-width: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; padding: 16px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
  .gp__tabla td { min-width: 0; padding: 0; border: 0; }
  .gp__tabla .num { color: var(--ui-title); font-weight: 600; text-align: left; }
  .gp__tabla td.num::before { content: attr(data-label); display: block; color: var(--ui-muted); font-size: 0.76rem; font-weight: 500; }
  .gp__tabla td.prod { grid-column: 1 / -1; }
  .gp__tabla td.gan { grid-row: 2; grid-column: 1 / -1; font-family: var(--ff-font-heading); font-size: 1.6rem; font-weight: 600; line-height: 1.25; }
  .gp__tabla td.gan::before { font-family: var(--ff-font-body); }
  .gp__barra-gan { justify-content: flex-start; }
}
@media (max-width: 640px) {
  .gp__periodo { width: 100%; }
  .gp__periodo :deep(.ff-ui-tabs__tab) { flex: 1; padding: 0 8px; }
  .gp__acciones, .gp__acciones :deep(.ff-ui-btn) { flex: 1; }
  .gp__chips { flex-wrap: nowrap; margin: 0 -12px; padding: 2px 12px; overflow-x: auto; scrollbar-width: none; }
  .gp__chips::-webkit-scrollbar { display: none; }
}
</style>
