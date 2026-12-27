<script setup lang="ts">
import { regionActual } from '@/utils/region';
/**
 * Apartados de socios pendientes de pago en caja: buscar por código o nombre, ver el detalle y cobrarlo en
 * efectivo (con cambio), tarjeta o transferencia, o cancelarlo con motivo usando FfDialogo + FfField + FfButton.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import { apiFetch, operacionIdempotente } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { tx } from '@/composables/useUiLang';
import { cambio as calcularCambio, dinero, resumenArticulos } from './posUtils';
import PosCobroMetodo, { type MetodoPos } from './PosCobroMetodo.vue';
import type { TicketVenta } from './TicketVentaDialogo.vue';

export interface Apartado {
  ID_Apartado: number; Codigo: string; Total: number | string; Estatus: string; Vence_En: string; created_at?: string;
  ID_Inscripto?: number | null; socio?: string | null;
  detalle: Array<{ ID_Producto: number; Nombre: string; Cantidad: number; Subtotal: number | string }>;
}

const props = withDefaults(defineProps<{ sedeId: number; idInscripto?: number | null; socio?: string | null }>(), { idInscripto: null, socio: null });
const emit = defineEmits<{ cerrar: []; cobrado: [ticket: TicketVenta]; cambio: [pendientes: number]; aviso: [texto: string, tipo: 'success' | 'error' | 'info'] }>();

const peticion = <T,>(ruta: string, opciones: Parameters<typeof apiFetch>[1] = {}) =>
  apiFetch<T>(ruta, { token: getGymToken(), headers: { 'X-Sede-ID': String(props.sedeId) }, ...opciones });

const lista = ref<Apartado[]>([]);
const cargando = ref(false);
const error = ref('');
const busqueda = ref('');
const soloSocio = ref(!!props.idInscripto);
const elegido = ref<Apartado | null>(null);
let temporizador = 0;

async function cargar() {
  cargando.value = true;
  error.value = '';
  try {
    const q = new URLSearchParams({ sede_id: String(props.sedeId), estado: 'Pendiente' });
    if (busqueda.value.trim()) q.set('q', busqueda.value.trim());
    if (soloSocio.value && props.idInscripto) q.set('id_inscripto', String(props.idInscripto));
    const r = await peticion<{ data: Apartado[]; pendientes: number }>(`/api/gym/pos/apartados?${q}`);
    lista.value = r.data || [];
    emit('cambio', Number(r.pendientes || 0));
    if (elegido.value && !lista.value.some((a) => a.ID_Apartado === elegido.value?.ID_Apartado)) elegido.value = null;
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudieron cargar los apartados.', 'Could not load reservations.'));
  } finally {
    cargando.value = false;
  }
}
watch(busqueda, () => { window.clearTimeout(temporizador); temporizador = window.setTimeout(() => void cargar(), 300); });
watch(soloSocio, () => void cargar());
onMounted(cargar);
onUnmounted(() => window.clearTimeout(temporizador));

/* Cobro */
const metodo = ref<MetodoPos>('efectivo');
const recibido = ref<number | string>('');
const cobrando = ref(false);
const opCobro = operacionIdempotente();
const total = computed(() => Number(elegido.value?.Total || 0));
const recibidoNum = computed<number | ''>(() => (recibido.value === '' || recibido.value === null ? '' : Number(recibido.value)));
const cambioActual = computed(() => calcularCambio(total.value, recibidoNum.value));
const falta = computed(() => metodo.value === 'efectivo' && recibidoNum.value !== '' && cambioActual.value === null);
watch(elegido, () => { recibido.value = ''; metodo.value = 'efectivo'; cancelando.value = false; motivo.value = ''; opCobro.renovar(); });
watch(metodo, (m) => { if (m !== 'efectivo') recibido.value = ''; });

async function cobrar() {
  const a = elegido.value;
  if (!a || cobrando.value || falta.value) return;
  cobrando.value = true;
  const recibidoLocal = metodo.value === 'efectivo' && recibidoNum.value !== '' ? Number(recibidoNum.value) : null;
  try {
    const v = await peticion<{ ID_Venta: number; Total: number | string; Metodo_Pago: string; Fecha_Venta: string; sucursal?: string | null; gimnasio?: string | null; detalle?: Array<{ Nombre: string; Cantidad: number; Precio_Unitario?: number | string; Subtotal: number | string }> }>(
      `/api/gym/pos/apartados/${a.ID_Apartado}/cobrar`, { method: 'POST', idempotencia: opCobro, body: { sede_id: props.sedeId, metodo_pago: metodo.value } });
    opCobro.renovar();
    const cobrado = Number(v.Total);
    emit('cobrado', {
      folio: Number(v.ID_Venta), fecha: String(v.Fecha_Venta), metodo: String(v.Metodo_Pago), total: cobrado,
      lineas: (v.detalle || a.detalle).map((d) => ({
        nombre: d.Nombre,
        cantidad: Number(d.Cantidad),
        precio_unitario: 'Precio_Unitario' in d && d.Precio_Unitario != null ? Number(d.Precio_Unitario) : null,
        subtotal: Number(d.Subtotal),
      })),
      recibido: recibidoLocal, cambio: recibidoLocal !== null ? calcularCambio(cobrado, recibidoLocal) : null,
      socio: a.socio ?? null,
      sucursal: v.sucursal ?? null,
      gimnasio: v.gimnasio ?? null,
    });
  } catch (e) {
    emit('aviso', textoSeguro(e, tx('No se pudo cobrar el apartado.', 'Could not charge the reservation.')), 'error');
    void cargar();
  } finally {
    cobrando.value = false;
  }
}

/* Cancelación con motivo */
const cancelando = ref(false);
const motivo = ref('');
const enviandoCancelacion = ref(false);
async function cancelar() {
  const a = elegido.value;
  if (!a || motivo.value.trim().length < 3 || enviandoCancelacion.value) return;
  enviandoCancelacion.value = true;
  try {
    await peticion(`/api/gym/pos/apartados/${a.ID_Apartado}/cancelar`, { method: 'POST', body: { sede_id: props.sedeId, motivo: motivo.value.trim() } });
    emit('aviso', tx(`Apartado ${a.Codigo} cancelado; se avisó al socio.`, `Reservation ${a.Codigo} cancelled; member notified.`), 'info');
    elegido.value = null;
    await cargar();
  } catch (e) {
    emit('aviso', textoSeguro(e, tx('No se pudo cancelar el apartado.', 'Could not cancel the reservation.')), 'error');
  } finally {
    enviandoCancelacion.value = false;
  }
}

const horasPara = (iso: string) => Math.round((new Date(String(iso).replace(' ', 'T')).getTime() - Date.now()) / 3600000);
const venceTexto = (iso: string) => {
  const horas = horasPara(iso);
  if (Number.isNaN(horas)) return '';
  if (horas <= 0) return tx('Vence hoy', 'Expires today');
  if (horas < 24) return tx(`Vence en ${horas} h`, `Expires in ${horas} h`);
  return `${tx('Vence el', 'Expires')} ${new Date(String(iso).replace(' ', 'T')).toLocaleDateString(regionActual(), { weekday: 'short', day: 'numeric', month: 'short' })}`;
};
const urgente = (iso: string) => horasPara(iso) < 6;
const piezas = (a: Apartado) => a.detalle.reduce((s, d) => s + Number(d.Cantidad), 0);
</script>

<template>
  <FfDialogo :titulo="elegido ? `${tx('Apartado', 'Reservation')} ${elegido.Codigo}` : tx('Apartados por cobrar', 'Reservations to charge')"
    :subtitulo="elegido ? (elegido.socio || '') : tx('Socios que apartaron desde la app y pagan en caja.', 'Members who reserved in the app and pay at the counter.')"
    ancho="md" :ocupado="cobrando || enviandoCancelacion" @cerrar="emit('cerrar')">

    <!-- Lista -->
    <div v-if="!elegido" class="ad">
      <div class="ad__filtros">
        <FfField
          v-model="busqueda"
          type="search"
          autocomplete="off"
          :placeholder="tx('Código (p. ej. K7M2QX) o nombre del socio…', 'Code (e.g. K7M2QX) or member name…')"
        />
        <label v-if="idInscripto" class="ad__solo"><input v-model="soloSocio" type="checkbox" /> {{ tx('Solo apartados de', 'Only reservations for') }} {{ socio }}</label>
      </div>
      <EstadoVista v-if="cargando && !lista.length" estado="cargando" compacto />
      <EstadoVista v-else-if="error" estado="error" compacto :titulo="error" @reintentar="cargar" />
      <EstadoVista v-else-if="!lista.length" estado="vacio" compacto
        :titulo="busqueda || soloSocio ? tx('Sin apartados con ese filtro.', 'No reservations match.') : tx('No hay apartados pendientes.', 'No pending reservations.')"
        :detalle="tx('Cuando un socio aparte productos desde su app llegará un aviso a la campana.', 'When a member reserves products in their app you get a bell notification.')" />
      <ul v-else class="ad__lista">
        <li v-for="a in lista" :key="a.ID_Apartado">
          <button type="button" class="ad__item" @click="elegido = a">
            <span class="ad__info">
              <strong>{{ a.socio || tx('Socio', 'Member') }}</strong>
              <small>{{ resumenArticulos(a.detalle.map((d) => ({ nombre: d.Nombre, cantidad: Number(d.Cantidad) })), 2) }}</small>
              <small class="ad__vence" :class="{ urgente: urgente(a.Vence_En) }">{{ venceTexto(a.Vence_En) }} · {{ piezas(a) }} {{ piezas(a) === 1 ? tx('pieza', 'item') : tx('piezas', 'items') }}</small>
            </span>
            <span class="ad__stub"><span class="ad__codigo">{{ a.Codigo }}</span><b>{{ dinero(a.Total) }}</b></span>
          </button>
        </li>
      </ul>
    </div>

    <!-- Detalle y cobro -->
    <div v-else class="ad">
      <div class="ad__cobro">
        <p><strong>{{ dinero(elegido.Total) }}</strong><span class="ad__vence" :class="{ urgente: urgente(elegido.Vence_En) }">{{ venceTexto(elegido.Vence_En) }}</span></p>
        <ul class="ad__detalle">
          <li v-for="d in elegido.detalle" :key="d.ID_Producto"><span>{{ d.Cantidad }}× {{ d.Nombre }}</span><b>{{ dinero(d.Subtotal) }}</b></li>
        </ul>
      </div>

      <PosCobroMetodo v-if="!cancelando" v-model:metodo="metodo" v-model:recibido="recibido" :total="total" />
      <FfField
        v-else
        v-model="motivo"
        type="text"
        :label="tx('Motivo de la cancelación', 'Cancellation reason')"
        :maxlength="250"
        required
        :placeholder="tx('Ej. el socio ya no lo quiere', 'E.g. member no longer wants it')"
      />
    </div>

    <template #pie>
      <template v-if="!elegido">
        <FfButton variante="secundario" @click="emit('cerrar')">{{ tx('Cerrar', 'Close') }}</FfButton>
      </template>
      <template v-else-if="cancelando">
        <FfButton variante="secundario" :disabled="enviandoCancelacion" @click="cancelando = false">{{ tx('Volver', 'Back') }}</FfButton>
        <FfButton variante="peligro" :disabled="motivo.trim().length < 3" :cargando="enviandoCancelacion" :texto-cargando="tx('Cancelando…', 'Cancelling…')" @click="cancelar">{{ tx('Cancelar apartado', 'Cancel reservation') }}</FfButton>
      </template>
      <template v-else>
        <FfButton variante="fantasma" :disabled="cobrando" @click="elegido = null">← {{ tx('Lista', 'List') }}</FfButton>
        <FfButton variante="secundario" :disabled="cobrando" @click="cancelando = true">{{ tx('Cancelar', 'Cancel') }}</FfButton>
        <FfButton :disabled="falta" :cargando="cobrando" :texto-cargando="tx('Cobrando…', 'Charging…')" @click="cobrar">{{ tx('Cobrar', 'Charge') }} {{ dinero(elegido.Total) }}</FfButton>
      </template>
    </template>
  </FfDialogo>
</template>

<style scoped>
.ad { min-width: 0; display: grid; gap: 16px; }
.ad__filtros { display: grid; gap: 10px; }
.ad__solo { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; color: var(--ui-text); font-size: 0.86rem; overflow-wrap: anywhere; cursor: pointer; }
.ad__lista { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.ad__item { width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) auto; padding: 0; overflow: hidden; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-surface-2); color: var(--ui-text); font: inherit; text-align: left; cursor: pointer; transition: border-color var(--ui-dur) var(--ui-ease); }
.ad__item:hover { border-color: var(--ui-accent); }
.ad__item:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ad__info { min-width: 0; display: grid; align-content: center; gap: 2px; padding: 12px 14px; }
.ad__info strong { color: var(--ui-title); font-size: 0.95rem; font-weight: 600; overflow-wrap: break-word; }
.ad__info small { color: var(--ui-text); font-size: 0.8rem; overflow-wrap: break-word; }
.ad .ad__vence { color: var(--ui-muted); font-size: 0.8rem; font-weight: 500; }
.ad .ad__vence.urgente { color: var(--ui-warning); }
.ad__stub { min-width: 112px; display: grid; align-content: center; justify-items: center; gap: 2px; padding: 12px 14px; border-left: 2px dashed var(--ui-border-strong); background: color-mix(in srgb, var(--ui-accent) 9%, transparent); }
.ad__stub b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.ad__codigo { color: var(--ui-accent); font-family: var(--ff-font-mono); font-size: 0.82rem; font-weight: 700; letter-spacing: 0.06em; white-space: nowrap; }
.ad__cobro { display: grid; gap: 12px; padding: 16px 18px; border-radius: var(--ui-radius); background: linear-gradient(150deg, color-mix(in srgb, var(--ui-primary) 30%, var(--ui-surface-2)), var(--ui-surface-2) 75%); }
.ad__cobro p { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; margin: 0; }
.ad__cobro p strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 2.4rem; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
.ad__cobro p .ad__vence { color: var(--ui-text); }
.ad__detalle { display: grid; gap: 6px; margin: 0; padding: 12px 0 0; border-top: 1px dashed var(--ui-border-strong); list-style: none; }
.ad__detalle li { display: flex; justify-content: space-between; gap: 12px; color: var(--ui-text); font-size: 0.88rem; }
.ad__detalle span { min-width: 0; overflow-wrap: break-word; }
.ad__detalle b { flex: none; color: var(--ui-title); font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
