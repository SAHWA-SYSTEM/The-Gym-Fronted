<script setup lang="ts">
import { monedaActual, regionActual, simboloMoneda, zonaActual } from '@/utils/region';
/**
 * Modal propio de Corte de caja del Punto de venta (sucursal activa).
 * Muestra desglose por método de pago (Efectivo, Tarjeta, Transferencia), cancelaciones,
 * productos vendidos, arqueo de efectivo contado / diferencia y descarga en PNG.
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfResumenEstados from '@/components/ui/FfResumenEstados.vue';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { emitirNotificacion } from '@/utils/notificacionesBus';
import { tx, uiLang } from '@/composables/useUiLang';
import { descargarCortePosPng } from '@/utils/posTicketCanvas';
import { dinero, plural } from './posUtils';

interface ResumenMetodo { ventas: number; total: number }
interface CortePosRespuesta {
  fecha: string;
  desde: string;
  hasta: string;
  generado_en: string;
  sucursal: string;
  gimnasio: string;
  responsable: string;
  por_metodo: {
    efectivo: ResumenMetodo;
    tarjeta: ResumenMetodo;
    transferencia: ResumenMetodo;
  };
  total: number;
  tickets: number;
  unidades: number;
  canceladas: {
    ventas: number;
    total: number;
    lista: Array<{ folio: number; fecha: string; metodo: string; total: number; motivo?: string | null }>;
  };
  productos: Array<{ id_producto: number | null; nombre: string; sku?: string | null; unidades: number; ingresos: number }>;
}

const props = defineProps<{ sedeId: number }>();
const emit = defineEmits<{ cerrar: [] }>();

const hoyIso = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaActual(), year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return `${g('year')}-${g('month')}-${g('day')}`;
};

const fecha = ref(hoyIso());
const datos = ref<CortePosRespuesta | null>(null);
const cargando = shallowRef(false);
const descargando = shallowRef(false);
const error = ref('');

const fondoInicial = ref<string | number>('0');
const efectivoContado = ref<string | number>('');

const fondoNum = computed(() => {
  const n = Number(fondoInicial.value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
});
const efectivoVentas = computed(() => Number(datos.value?.por_metodo?.efectivo?.total || 0));
const efectivoEsperado = computed(() => Math.round((fondoNum.value + efectivoVentas.value) * 100) / 100);
const contadoNum = computed<number | null>(() => {
  if (efectivoContado.value === '' || efectivoContado.value === null) return null;
  const n = Number(efectivoContado.value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
});
const diferencia = computed<number | null>(() => {
  if (contadoNum.value === null) return null;
  return Math.round((contadoNum.value - efectivoEsperado.value) * 100) / 100;
});
const claseDiferencia = computed(() => {
  if (diferencia.value === null) return '';
  if (Math.abs(diferencia.value) < 0.01) return 'is-ok';
  return diferencia.value > 0 ? 'is-sobrante' : 'is-faltante';
});
const etiquetaDiferencia = computed(() => {
  if (diferencia.value === null) return tx('Captura el efectivo contado para ver la diferencia.', 'Enter counted cash to see the difference.');
  if (Math.abs(diferencia.value) < 0.01) return tx('Caja cuadrada sin diferencia', 'Cash matches expected total');
  return diferencia.value > 0 ? tx('Sobrante en caja', 'Cash overage') : tx('Faltante en caja', 'Cash shortage');
});

const idioma = computed(() => (uiLang.value === 'en' ? 'en' : 'es'));
const fechaLegible = computed(() => (datos.value ? new Date(`${String(datos.value.fecha).slice(0, 10)}T12:00:00`).toLocaleDateString(regionActual(), { day: 'numeric', month: 'long', year: 'numeric' }) : ''));
const segmentos = computed(() => {
  const d = datos.value;
  if (!d) return [];
  const ventas = (n: number) => plural(n, ['venta', 'ventas'], ['sale', 'sales'], idioma.value);
  const m = d.por_metodo;
  return [
    { id: 'efectivo', texto: tx('Efectivo', 'Cash'), valor: dinero(m.efectivo.total), peso: m.efectivo.total, tono: 'var(--ui-success)', nota: ventas(m.efectivo.ventas) },
    { id: 'tarjeta', texto: tx('Tarjeta', 'Card'), valor: dinero(m.tarjeta.total), peso: m.tarjeta.total, tono: 'var(--ui-info)', nota: ventas(m.tarjeta.ventas) },
    { id: 'transferencia', texto: tx('Transferencia', 'Transfer'), valor: dinero(m.transferencia.total), peso: m.transferencia.total, tono: 'var(--ff-tono-rosa)', nota: ventas(m.transferencia.ventas) },
    { id: 'canceladas', texto: tx('Canceladas', 'Cancelled'), valor: dinero(d.canceladas.total), peso: 0, tono: 'var(--ui-danger)', nota: ventas(d.canceladas.ventas) },
  ];
});

async function cargar() {
  if (!props.sedeId) return;
  cargando.value = true;
  error.value = '';
  try {
    const q = new URLSearchParams({ sede_id: String(props.sedeId), fecha: fecha.value });
    datos.value = await apiFetch<CortePosRespuesta>(`/api/gym/pos/corte?${q}`, {
      token: getGymToken(),
      headers: { 'X-Sede-ID': String(props.sedeId) },
    });
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo cargar el corte del punto de venta.', 'Could not load the POS cash cut.'));
  } finally {
    cargando.value = false;
  }
}

watch(fecha, () => void cargar());
onMounted(() => void cargar());

async function descargarPng() {
  if (!datos.value || descargando.value) return;
  descargando.value = true;
  try {
    await descargarCortePosPng(
      {
        gimnasio: datos.value.gimnasio,
        sucursal: datos.value.sucursal,
        responsable: datos.value.responsable,
        fechaEtiqueta: datos.value.fecha,
        generadoEn: datos.value.generado_en,
        efectivo: datos.value.por_metodo.efectivo,
        tarjeta: datos.value.por_metodo.tarjeta,
        transferencia: datos.value.por_metodo.transferencia,
        total: datos.value.total,
        tickets: datos.value.tickets,
        unidades: datos.value.unidades,
        canceladas: { ventas: datos.value.canceladas.ventas, total: datos.value.canceladas.total },
        fondoInicial: fondoNum.value,
        efectivoEsperado: efectivoEsperado.value,
        efectivoContado: contadoNum.value,
        diferencia: diferencia.value,
        productos: datos.value.productos.map((p) => ({ nombre: p.nombre, unidades: p.unidades, ingresos: p.ingresos })),
      },
      datos.value.fecha,
    );
    emitirNotificacion(tx('Corte POS descargado en PNG.', 'POS cash cut downloaded as PNG.'), 'success');
  } catch (e) {
    emitirNotificacion(textoSeguro(e, tx('No se pudo generar la imagen del corte.', 'Could not generate the cash cut PNG.')), 'error');
  } finally {
    descargando.value = false;
  }
}
</script>

<template>
  <FfDialogo
    :titulo="tx('Corte de caja · Punto de venta', 'Cash cut · Point of sale')"
    :subtitulo="datos ? `${datos.sucursal} · ${fechaLegible}` : tx('Resumen de ventas, métodos y arqueo del POS', 'POS sales, payment methods and cash count')"
    ancho="lg"
    :ocupado="descargando"
    @cerrar="emit('cerrar')"
  >
    <div class="cp">
      <div class="cp__barra">
        <FfField v-model="fecha" type="date" :label="tx('Fecha del corte', 'Cut date')" :max="hoyIso()" />
        <FfButton tamano="sm" variante="secundario" :cargando="cargando" @click="cargar">
          {{ tx('Actualizar', 'Refresh') }}
        </FfButton>
      </div>

      <EstadoVista v-if="cargando && !datos" estado="cargando" compacto />
      <EstadoVista v-else-if="error" estado="error" compacto :titulo="error" @reintentar="cargar" />

      <template v-else-if="datos">
        <!-- Métodos de pago -->
        <FfResumenEstados
          :numero="dinero(datos.total)"
          :titulo="tx('vendidos en total', 'sold in total')"
          :detalle="`${plural(datos.tickets, ['ticket', 'tickets'], ['ticket', 'tickets'], idioma)} · ${plural(datos.unidades, ['pieza', 'piezas'], ['item', 'items'], idioma)}`"
          :etiqueta="tx('Resumen del corte', 'Cash cut summary')"
          :segmentos="segmentos"
          solo-lectura
        />

        <!-- Arqueo de efectivo -->
        <section class="cp__bloque">
          <h3>{{ tx('Arqueo de efectivo', 'Cash count') }}</h3>
          <div class="cp__arqueo-inputs">
            <FfField
              v-model="fondoInicial"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.5"
              :prefix="simboloMoneda()"
              :suffix="monedaActual()"
              :label="tx('Fondo inicial en caja', 'Opening cash float')"
            />
            <FfField
              v-model="efectivoContado"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.5"
              :prefix="simboloMoneda()"
              :suffix="monedaActual()"
              :placeholder="dinero(efectivoEsperado)"
              :label="tx('Efectivo contado', 'Counted cash')"
            />
          </div>
          <div class="cp__arqueo-resumen">
            <div>
              <span>{{ tx('Efectivo esperado', 'Expected cash') }}</span>
              <strong>{{ dinero(efectivoEsperado) }}</strong>
            </div>
            <div class="cp__dif" :class="claseDiferencia">
              <span>{{ tx('Diferencia', 'Difference') }}</span>
              <strong>{{ diferencia === null ? '—' : `${diferencia > 0 ? '+' : ''}${dinero(diferencia)}` }}</strong>
              <small>{{ etiquetaDiferencia }}</small>
            </div>
          </div>
        </section>

        <!-- Productos vendidos -->
        <section class="cp__bloque">
          <div class="cp__bloque-cab">
            <h3>{{ tx('Productos vendidos', 'Products sold') }}</h3>
            <span class="cp__conteo">{{ plural(datos.productos.length, ['producto', 'productos'], ['product', 'products'], idioma) }}</span>
          </div>
          <p v-if="!datos.productos.length" class="cp__vacio">{{ tx('Sin productos vendidos en esta fecha.', 'No products sold on this date.') }}</p>
          <ul v-else class="cp__lista">
            <li v-for="p in datos.productos" :key="`${p.id_producto}-${p.nombre}`">
              <div class="cp__prod-nom">
                <strong>{{ p.nombre }}</strong>
                <small v-if="p.sku">{{ p.sku }}</small>
              </div>
              <span class="cp__prod-uds">{{ plural(p.unidades, ['pieza', 'piezas'], ['item', 'items'], idioma) }}</span>
              <span class="cp__prod-ing">{{ dinero(p.ingresos) }}</span>
            </li>
          </ul>
        </section>

        <!-- Cancelaciones del día (si hubo) -->
        <section v-if="datos.canceladas.lista.length" class="cp__bloque cp__bloque--alerta">
          <h3>{{ tx('Ventas canceladas', 'Cancelled sales') }} ({{ datos.canceladas.ventas }})</h3>
          <ul class="cp__lista">
            <li v-for="c in datos.canceladas.lista" :key="c.folio">
              <div class="cp__prod-nom">
                <strong>#{{ c.folio }} · {{ String(c.fecha).slice(11, 16) }}</strong>
                <small v-if="c.motivo">{{ c.motivo }}</small>
              </div>
              <span class="cp__prod-ing is-peligro">{{ dinero(c.total) }}</span>
            </li>
          </ul>
        </section>
      </template>
    </div>

    <template #pie>
      <FfButton variante="secundario" @click="emit('cerrar')">{{ tx('Cerrar', 'Close') }}</FfButton>
      <FfButton :disabled="!datos || cargando" :cargando="descargando" :texto-cargando="tx('Generando…', 'Generating…')" @click="descargarPng">
        {{ tx('Descargar corte PNG', 'Download cut PNG') }}
      </FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.cp { display: grid; gap: 16px; min-width: 0; }
.cp__barra { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 10px; }
.cp__barra > :first-child { flex: 1 1 180px; max-width: 240px; }

.cp__bloque {
  display: grid; gap: 12px; padding: 14px; border: 1px solid var(--ui-border); border-radius: 14px;
  background: color-mix(in srgb, var(--ui-surface) 64%, var(--ui-bg));
}
.cp__bloque--alerta { border-color: color-mix(in srgb, var(--ui-danger) 35%, transparent); }
.cp__bloque h3 { margin: 0; color: var(--ui-title); font-size: .88rem; font-weight: 700; }
.cp__bloque-cab { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cp__conteo { color: var(--ui-muted); font-size: .76rem; font-weight: 600; }

.cp__arqueo-inputs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.cp__arqueo-resumen {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;
  padding-top: 10px; border-top: 1px dashed var(--ui-border-strong);
}
.cp__arqueo-resumen > div { display: grid; gap: 2px; min-width: 0; }
.cp__arqueo-resumen span { color: var(--ui-muted); font-size: .72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
.cp__arqueo-resumen strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-weight: 600; font-variant-numeric: tabular-nums; font-size: 1.4rem; }
.cp__arqueo-resumen small { color: var(--ui-muted); font-size: .74rem; }
.cp__dif.is-ok strong { color: var(--ui-success); }
.cp__dif.is-sobrante strong { color: var(--ui-accent); }
.cp__dif.is-faltante strong { color: var(--ui-danger); }

.cp__vacio { margin: 0; color: var(--ui-muted); font-size: .82rem; }
.cp :deep(.ff-res) { grid-template-columns: minmax(0, 1fr); }
.cp__lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; max-height: 220px; overflow-y: auto; }
.cp__lista li {
  display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 10px;
  padding-bottom: 8px; border-bottom: 1px solid var(--ui-border); font-size: .84rem;
}
.cp__lista li:last-child { padding-bottom: 0; border-bottom: 0; }
.cp__prod-nom { min-width: 0; display: grid; gap: 2px; }
.cp__prod-nom strong { color: var(--ui-title); font-weight: 600; overflow-wrap: anywhere; }
.cp__prod-nom small { color: var(--ui-muted); font-size: .74rem; overflow-wrap: anywhere; }
.cp__prod-uds { color: var(--ui-muted); font-size: .78rem; font-weight: 600; white-space: nowrap; }
.cp__prod-ing { color: var(--ui-title); font-variant-numeric: tabular-nums; font-weight: 700; white-space: nowrap; }
.cp__prod-ing.is-peligro { color: var(--ui-danger); }

@media (max-width: 760px) {
}
@media (max-width: 520px) {
  .cp__arqueo-inputs, .cp__arqueo-resumen { grid-template-columns: 1fr; }
}
</style>
