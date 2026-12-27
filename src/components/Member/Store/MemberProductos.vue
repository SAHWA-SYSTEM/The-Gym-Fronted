<script setup lang="ts">
import { regionActual } from '@/utils/region';
/**
 * Productos de la sede del socio: catálogo, carrito con selector directo (- / +) y apartados para pagar en recepción.
 * El backend valida y reserva las existencias; aquí solo se muestra la disponibilidad y el desglose del pedido.
 * Endpoints: GET /api/member/productos, GET/POST /api/member/apartados, POST /api/member/apartados/{id}/cancelar.
 */
import { computed, onMounted, ref, shallowRef, useTemplateRef } from 'vue';
import { solicitudMiembro } from '../memberSesion.js';
import { operacionIdempotente } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';
import { tx } from '@/composables/useUiLang';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import ProductoImagen from '@/components/ui/ProductoImagen.vue';
import { dinero } from '@/components/GYM/Pos/posUtils';

export interface ProductoSocio {
  id: number;
  nombre: string;
  categoria: string | null;
  precio: number;
  imagen_url: string | null;
  disponible: number;
  pocos: boolean;
}

export interface ApartadoDetalle {
  ID_Producto: number;
  Nombre: string;
  Cantidad: number;
  Precio_Unitario?: number | string;
  Subtotal: number | string;
}

export interface Apartado {
  ID_Apartado: number;
  Codigo: string;
  Total: number | string;
  Estatus: 'Pendiente' | 'Cobrado' | 'Cancelado' | 'Vencido';
  Vence_En: string;
  Motivo?: string | null;
  Fecha_Cierre?: string | null;
  created_at?: string;
  sede?: string | null;
  detalle: ApartadoDetalle[];
}

const toast = useTemplateRef<InstanceType<typeof NotificationSystem>>('toast');
const avisar = (t: string, tipo: 'success' | 'error' | 'warning' | 'info' = 'success') =>
  toast.value?.notify(t, tipo, tipo === 'error' ? 5000 : 3500);

const productos = ref<ProductoSocio[]>([]);
const sedeNombre = shallowRef('');
const vigencia = shallowRef(48);
const maxPendientes = shallowRef(3);
const cargando = shallowRef(true);
const error = shallowRef('');
const busqueda = shallowRef<string | number | null>('');
const categoria = shallowRef('');

async function cargarCatalogo() {
  cargando.value = true;
  error.value = '';
  try {
    const r = (await solicitudMiembro('/api/member/productos')) as {
      productos?: ProductoSocio[];
      sede?: { nombre?: string };
      vigencia_horas?: number;
      max_pendientes?: number;
    };
    productos.value = Array.isArray(r?.productos) ? r.productos : [];
    sedeNombre.value = r?.sede?.nombre || '';
    vigencia.value = Number(r?.vigencia_horas || 48);
    maxPendientes.value = Number(r?.max_pendientes || 3);
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo cargar el catálogo.', 'Could not load the catalog.'));
  } finally {
    cargando.value = false;
  }
}

const categorias = computed(() =>
  [...new Set(productos.value.map((p) => (p.categoria || '').trim()).filter(Boolean))]
);

const visibles = computed(() => {
  const q = String(busqueda.value ?? '').trim().toLowerCase();
  return productos.value.filter((p) => {
    const okCat = !categoria.value || p.categoria === categoria.value;
    if (!okCat) return false;
    if (!q) return true;
    return p.nombre.toLowerCase().includes(q) || (p.categoria || '').toLowerCase().includes(q);
  });
});

function estadoStock(p: ProductoSocio): { clave: 'agotado' | 'pocos' | 'disponible'; texto: string } {
  if (p.disponible <= 0) return { clave: 'agotado', texto: tx('Agotado', 'Sold out') };
  if (p.pocos) return { clave: 'pocos', texto: tx('Pocas piezas', 'Low stock') };
  return { clave: 'disponible', texto: tx('Disponible', 'Available') };
}

/* Carrito */
const carrito = ref<Record<number, number>>({});
const lineas = computed(() =>
  Object.entries(carrito.value)
    .map(([id, cant]) => ({ p: productos.value.find((x) => x.id === Number(id)), cant }))
    .filter((l): l is { p: ProductoSocio; cant: number } => Boolean(l.p) && l.cant > 0)
);
const total = computed(() => Math.round(lineas.value.reduce((s, l) => s + l.p.precio * l.cant, 0) * 100) / 100);
const piezas = computed(() => lineas.value.reduce((s, l) => s + l.cant, 0));

function cantidadDe(id: number): number {
  return carrito.value[id] ?? 0;
}

function cambiar(p: ProductoSocio, delta: number) {
  if (p.disponible <= 0 && delta > 0) return;
  const nuevoValor = Math.max(0, Math.min(p.disponible, (carrito.value[p.id] || 0) + delta));
  const copia = { ...carrito.value };
  if (nuevoValor === 0) delete copia[p.id];
  else copia[p.id] = nuevoValor;
  carrito.value = copia;
}

function vaciarCarrito() {
  carrito.value = {};
}

/* Confirmar apartado */
const confirmando = shallowRef(false);
const enviando = shallowRef(false);
const opApartar = operacionIdempotente();
const nuevo = ref<Apartado | null>(null);
const venceEstimado = computed(() => new Date(Date.now() + vigencia.value * 3600000));

async function apartar() {
  if (enviando.value || !lineas.value.length) return;
  enviando.value = true;
  try {
    const a = await solicitudMiembro('/api/member/apartados', {
      method: 'POST',
      headers: opApartar.cabeceras(),
      body: JSON.stringify({ items: lineas.value.map((l) => ({ id: l.p.id, cantidad: l.cant })) }),
    });
    opApartar.renovar();
    confirmando.value = false;
    carrito.value = {};
    nuevo.value = a as unknown as Apartado;
    avisar(tx(`Apartado ${nuevo.value.Codigo} listo. Págalo en recepción.`, `Reservation ${nuevo.value.Codigo} ready. Pay at the front desk.`));
    await Promise.all([cargarApartados(), cargarCatalogo()]);
  } catch (e) {
    avisar(textoSeguro(e, tx('No se pudo apartar. Intenta de nuevo.', 'Could not reserve. Try again.')), 'error');
    void cargarCatalogo();
  } finally {
    enviando.value = false;
  }
}

/* Mis apartados */
const apartados = ref<Apartado[]>([]);
const porRecoger = computed(() => apartados.value.filter((a) => a.Estatus === 'Pendiente'));
const anteriores = computed(() => apartados.value.filter((a) => a.Estatus !== 'Pendiente').slice(0, 6));
const pendientes = computed(() => porRecoger.value.length);

async function cargarApartados() {
  try {
    const r = (await solicitudMiembro('/api/member/apartados')) as { apartados?: Apartado[] };
    apartados.value = Array.isArray(r?.apartados) ? r.apartados : [];
  } catch (e) {
    avisar(textoSeguro(e, tx('No se pudieron cargar tus apartados.', 'Could not load your reservations.')), 'error');
  }
}

const aCancelar = ref<Apartado | null>(null);
const cancelando = shallowRef(false);

async function cancelar() {
  const a = aCancelar.value;
  if (!a || cancelando.value) return;
  cancelando.value = true;
  try {
    await solicitudMiembro(`/api/member/apartados/${a.ID_Apartado}/cancelar`, { method: 'POST' });
    aCancelar.value = null;
    avisar(tx(`Cancelaste el apartado ${a.Codigo}.`, `You cancelled reservation ${a.Codigo}.`), 'info');
    await Promise.all([cargarApartados(), cargarCatalogo()]);
  } catch (e) {
    avisar(textoSeguro(e), 'error');
  } finally {
    cancelando.value = false;
  }
}

const ESTADOS = computed<Record<Apartado['Estatus'], string>>(() => ({
  Pendiente: tx('Por pagar', 'Pending at desk'),
  Cobrado: tx('Cobrado', 'Paid'),
  Cancelado: tx('Cancelado', 'Cancelled'),
  Vencido: tx('Vencido', 'Expired'),
}));

const fecha = (iso?: string | Date | null) => {
  if (!iso) return '—';
  const d = iso instanceof Date ? iso : new Date(String(iso).replace(' ', 'T'));
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString(regionActual(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const aFecha = (v?: string | null) => (v ? new Date(String(v).replace(' ', 'T')) : null);
/** Vigencia de un apartado pendiente: horas restantes y fracción consumida de la ventana (para la barra). */
const vigenciaAp = (a: Apartado) => {
  const fin = aFecha(a.Vence_En);
  if (!fin || Number.isNaN(fin.getTime())) return null;
  const ini = aFecha(a.created_at);
  const total = ini && !Number.isNaN(ini.getTime()) ? Math.max(1, fin.getTime() - ini.getTime()) : 48 * 3600e3;
  const restante = Math.max(0, fin.getTime() - Date.now());
  const horas = Math.floor(restante / 3600e3);
  const minutos = Math.floor((restante % 3600e3) / 60e3);
  return {
    texto: restante <= 0
      ? tx('Venció', 'Expired')
      : horas >= 1 ? tx(`Quedan ${horas} h`, `${horas} h left`) : tx(`Quedan ${minutos} min`, `${minutos} min left`),
    pct: Math.min(100, Math.max(0, Math.round((restante / total) * 100))),
    urgente: restante < 6 * 3600e3,
  };
};

onMounted(() => {
  void cargarCatalogo();
  void cargarApartados();
});
</script>

<template>
  <NotificationSystem ref="toast" />
  <div class="mp" :class="{ 'con-pedido': lineas.length }">
    <FfEncabezado icono="tienda" :titulo="tx('Productos', 'Products')" :acento="sedeNombre" :detalle="tx(`Aparta aquí y paga en recepción. Te lo guardamos ${vigencia} horas.`, `Reserve here and pay at the front desk. We hold it for ${vigencia} hours.`)" />

    <section v-if="nuevo" class="mp-panel ti-nuevo" role="status">
      <div class="ti-folio"><small>{{ tx('Folio', 'Code') }}</small><strong>{{ nuevo.Codigo }}</strong></div>
      <div class="ti-nuevo-txt"><strong>{{ tx('Apartado listo', 'Reservation ready') }}: {{ dinero(nuevo.Total) }}</strong><p>{{ tx('Di este folio en recepción para pagar y recoger. Vence el', 'Give this code at the front desk to pay and pick up. Expires on') }} {{ fecha(nuevo.Vence_En).replace(/\.$/, '') }}.</p></div>
      <button type="button" class="mp-redondo" :aria-label="tx('Cerrar aviso', 'Close notice')" @click="nuevo = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
    </section>

    <!-- Apartados por recoger -->
    <section v-if="porRecoger.length" class="ti-seccion">
      <header class="mp-cab"><div><h2>{{ tx('Por pagar y recoger', 'To pay and pick up') }}</h2><p>{{ tx('Muestra el folio en recepción.', 'Show the code at the front desk.') }}</p></div></header>
      <div class="mp-tarjetas">
        <article v-for="a in porRecoger" :key="a.ID_Apartado" class="mp-tarjeta">
          <div class="mp-cuerpo">
            <div class="ti-ap-cab"><div class="ti-folio"><small>{{ tx('Folio', 'Code') }}</small><strong>{{ a.Codigo }}</strong></div><b>{{ dinero(a.Total) }}</b></div>
            <p v-if="a.sede" class="mp-sub">{{ tx('Recoge en', 'Pick up at') }} {{ a.sede }}</p>
            <ul class="ti-items"><li v-for="(d, i) in a.detalle" :key="i"><span>{{ d.Cantidad }} × {{ d.Nombre }}</span><b>{{ dinero(d.Subtotal) }}</b></li></ul>
            <div v-if="vigenciaAp(a)" class="ti-vig"><p><b>{{ vigenciaAp(a)!.texto }}</b> {{ tx('Vence', 'Expires') }} {{ fecha(a.Vence_En) }}</p><div class="mp-medidor" :class="{ peligro: vigenciaAp(a)!.urgente }"><i :style="{ width: `${vigenciaAp(a)!.pct}%` }"></i></div></div>
            <div class="mp-acciones"><FfButton variante="secundario" @click="aCancelar = a">{{ tx('Cancelar apartado', 'Cancel reservation') }}</FfButton></div>
          </div>
        </article>
      </div>
    </section>

    <div class="mp-fila">
      <section class="mp-8 ti-seccion">
        <div v-if="productos.length" class="mp-barra">
          <FfField v-model="busqueda" class="mp-busca" type="search" :placeholder="tx('Buscar producto', 'Search product')" :aria-label="tx('Buscar producto', 'Search product')" />
          <div v-if="categorias.length > 1" class="mp-chips" role="radiogroup" :aria-label="tx('Categoría', 'Category')">
            <button v-for="c in ['', ...categorias]" :key="c" type="button" role="radio" class="mp-chip" :aria-checked="categoria === c" @click="categoria = c">{{ c || tx('Todo', 'All') }}</button>
          </div>
        </div>

        <div v-if="cargando && !productos.length" class="ti-catalogo"><div v-for="n in 4" :key="n" class="mp-hueso alto"></div></div>
        <EstadoVista v-else-if="error" estado="error" :titulo="error" @reintentar="cargarCatalogo" />
        <EstadoVista v-else-if="!visibles.length" estado="vacio" compacto :titulo="productos.length ? tx('Sin coincidencias', 'No matches') : tx('Tu sede aún no tiene productos', 'Your branch has no products yet')" :detalle="productos.length ? tx('Prueba con otra búsqueda o categoría.', 'Try another search or category.') : tx('Pregunta en recepción qué productos venden.', 'Ask at the front desk what they sell.')" />
        <div v-else class="ti-catalogo">
          <article v-for="p in visibles" :key="p.id" class="mp-tarjeta ti-prod" :class="{ agotado: p.disponible <= 0, elegido: cantidadDe(p.id) }">
            <div class="ti-foto"><ProductoImagen :url="p.imagen_url" :nombre="p.nombre" :categoria="p.categoria" /><span v-if="estadoStock(p).clave !== 'disponible'" class="mp-etq" :class="p.pocos ? 'aviso' : 'peligro'">{{ estadoStock(p).texto }}</span></div>
            <div class="mp-cuerpo">
              <h3>{{ p.nombre }}</h3>
              <strong>{{ dinero(p.precio) }}</strong>
              <div v-if="cantidadDe(p.id)" class="ti-cant">
                <button type="button" :aria-label="tx(`Quitar uno de ${p.nombre}`, `Remove one ${p.nombre}`)" @click="cambiar(p, -1)">−</button><b aria-live="polite">{{ cantidadDe(p.id) }}</b><button type="button" :aria-label="tx(`Agregar uno de ${p.nombre}`, `Add one ${p.nombre}`)" :disabled="cantidadDe(p.id) >= p.disponible" @click="cambiar(p, 1)">+</button>
              </div>
              <FfButton v-else variante="secundario" :disabled="p.disponible <= 0" @click="cambiar(p, 1)">{{ p.disponible <= 0 ? tx('Agotado', 'Sold out') : tx('Agregar', 'Add') }}</FfButton>
            </div>
          </article>
        </div>
      </section>

      <aside class="mp-4">
        <section id="ti-pedido" class="mp-panel ti-pedido" :aria-label="tx('Tu pedido', 'Your order')">
          <header class="mp-cab"><h2>{{ tx('Tu pedido', 'Your order') }}</h2><button v-if="lineas.length" type="button" class="mp-enlace" @click="vaciarCarrito">{{ tx('Vaciar', 'Clear') }}</button></header>
          <p v-if="!lineas.length" class="mp-sub">{{ tx('Agrega productos del catálogo para apartarlos.', 'Add products from the catalog to reserve them.') }}</p>
          <ul v-else class="mp-filas">
            <li v-for="l in lineas" :key="l.p.id" class="ti-linea">
              <div><strong>{{ l.p.nombre }}</strong><small>{{ dinero(l.p.precio * l.cant) }}</small></div>
              <div class="ti-cant chica"><button type="button" :aria-label="tx(`Quitar uno de ${l.p.nombre}`, `Remove one ${l.p.nombre}`)" @click="cambiar(l.p, -1)">−</button><b>{{ l.cant }}</b><button type="button" :aria-label="tx(`Agregar uno de ${l.p.nombre}`, `Add one ${l.p.nombre}`)" :disabled="l.cant >= l.p.disponible" @click="cambiar(l.p, 1)">+</button></div>
            </li>
          </ul>
          <p class="ti-total"><span>{{ tx('Total en recepción', 'Total at the desk') }}</span><strong>{{ dinero(total) }}</strong></p>
          <FfButton bloque :disabled="!lineas.length || pendientes >= maxPendientes" @click="confirmando = true">{{ tx('Apartar', 'Reserve') }}</FfButton>
          <p v-if="pendientes >= maxPendientes" class="mp-nota aviso"><span>{{ tx(`Ya tienes ${pendientes} apartados sin recoger (máximo ${maxPendientes}).`, `You already have ${pendientes} pending reservations (max ${maxPendientes}).`) }}</span></p>
        </section>
      </aside>
    </div>

    <section v-if="anteriores.length" class="mp-panel">
      <header class="mp-cab"><h2>{{ tx('Apartados anteriores', 'Past reservations') }}</h2></header>
      <ul class="mp-filas">
        <li v-for="a in anteriores" :key="a.ID_Apartado" class="ti-linea"><div><strong>{{ a.detalle.map((d) => `${d.Cantidad} × ${d.Nombre}`).join(', ') }}</strong><small>{{ fecha(a.Fecha_Cierre || a.created_at) }}<template v-if="a.sede">, {{ a.sede }}</template>, {{ tx('folio', 'code') }} {{ a.Codigo }}<template v-if="a.Motivo">. {{ a.Motivo }}</template></small></div><div class="ti-cierre"><b>{{ dinero(a.Total) }}</b><span class="mp-etq" :class="{ ok: a.Estatus === 'Cobrado' }">{{ ESTADOS[a.Estatus] }}</span></div></li>
      </ul>
    </section>

    <!-- Celular: el pedido siempre a la mano -->
    <button v-if="lineas.length" type="button" class="ti-barra" @click="confirmando = true"><span>{{ piezas }} {{ piezas === 1 ? tx('pieza', 'item') : tx('piezas', 'items') }}</span><b>{{ tx('Apartar', 'Reserve') }} {{ dinero(total) }}</b></button>

    <FfDialogo v-if="confirmando" :titulo="tx('Confirmar apartado', 'Confirm reservation')" :subtitulo="sedeNombre" ancho="sm" :ocupado="enviando" @cerrar="confirmando = false">
      <ul class="ti-items"><li v-for="l in lineas" :key="l.p.id"><span>{{ l.cant }} × {{ l.p.nombre }}</span><b>{{ dinero(l.p.precio * l.cant) }}</b></li></ul>
      <p class="ti-total"><span>{{ tx('Total en recepción', 'Total at the desk') }}</span><strong>{{ dinero(total) }}</strong></p>
      <p class="ti-aviso">{{ tx('Pagas en recepción con efectivo, tarjeta o transferencia. Lo guardamos hasta el', 'Pay at the front desk by cash, card or transfer. We hold it until') }} {{ fecha(venceEstimado).replace(/\.$/, '') }}.</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="enviando" @click="confirmando = false">{{ tx('Volver', 'Back') }}</FfButton>
        <FfButton :disabled="pendientes >= maxPendientes" :cargando="enviando" :texto-cargando="tx('Apartando…', 'Reserving…')" @click="apartar">{{ tx('Confirmar', 'Confirm') }}</FfButton>
      </template>
    </FfDialogo>

    <FfDialogo v-if="aCancelar" :titulo="tx('Cancelar apartado', 'Cancel reservation')" :subtitulo="aCancelar.Codigo" ancho="sm" :ocupado="cancelando" @cerrar="aCancelar = null">
      <p class="ti-aviso">{{ tx('Las piezas quedarán libres para otros socios. ¿Cancelar este apartado?', 'The items will be released for other members. Cancel this reservation?') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="cancelando" @click="aCancelar = null">{{ tx('No, conservar', 'No, keep it') }}</FfButton>
        <FfButton variante="peligro" :cargando="cancelando" :texto-cargando="tx('Cancelando…', 'Cancelling…')" @click="cancelar">{{ tx('Sí, cancelar', 'Yes, cancel') }}</FfButton>
      </template>
    </FfDialogo>
  </div>
</template>

<style scoped>
.ti-seccion { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 16px; }
.mp-hueso.alto { min-height: 250px; }
.ti-catalogo { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); gap: 14px; }
.ti-foto { position: relative; aspect-ratio: 1; overflow: hidden; background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.ti-foto > :first-child { width: 100%; height: 100%; }
.ti-foto .mp-etq { position: absolute; left: 10px; top: 10px; background: color-mix(in srgb, var(--ui-bg) 82%, transparent); }
.ti-prod .mp-cuerpo { gap: 6px; padding: 14px; }
.ti-prod h3 { margin: 0; color: var(--ui-text); font-family: var(--ff-font-body); font-size: 0.98rem; font-weight: 500; line-height: 1.35; letter-spacing: 0; text-transform: none; overflow-wrap: anywhere; }
.ti-prod strong { margin-top: auto; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.35rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.ti-prod.agotado .ti-foto { opacity: 0.5; }
.ti-prod.elegido { border-color: var(--ui-primary); }
.ti-cant { display: grid; grid-template-columns: 46px 1fr 46px; align-items: center; min-height: 46px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 9%, transparent); text-align: center; }
.ti-cant button { height: 46px; padding: 0; border: 0; border-radius: var(--ui-radius); background: none; color: var(--ui-title); font: inherit; font-size: 1.4rem; line-height: 1; cursor: pointer; }
.ti-cant button:disabled { opacity: 0.35; cursor: default; }
.ti-cant b { color: var(--ui-title); font-variant-numeric: tabular-nums; }
.ti-cant.chica { flex: none; grid-template-columns: 44px 26px 44px; }
.ti-linea { justify-content: space-between; }
.ti-linea > div:first-child { min-width: 0; flex: 1; }
.ti-linea strong { display: block; color: var(--ui-title); font-size: 0.96rem; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
.ti-linea small { color: var(--ui-muted); font-size: 0.88rem; }
.ti-cierre { flex: none; display: grid; justify-items: end; gap: 4px; }
.ti-cierre b { color: var(--ui-title); font-variant-numeric: tabular-nums; }
.ti-total { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 0; padding-top: 14px; border-top: 1px solid var(--ui-border-strong); color: var(--ui-text); font-weight: 600; }
.ti-total strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.7rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.ti-nuevo { flex-direction: row; flex-wrap: wrap; align-items: center; border-color: color-mix(in srgb, var(--ui-success) 50%, transparent); }
.ti-nuevo-txt { flex: 1 1 240px; min-width: 0; }
.ti-nuevo-txt strong { color: var(--ui-title); }
.ti-nuevo-txt p { margin: 3px 0 0; color: var(--ui-text); font-size: 0.94rem; line-height: 1.45; }
.ti-folio { display: grid; }
.ti-folio small { color: var(--ui-muted); font-size: 0.86rem; }
.ti-folio strong { color: var(--ui-accent); font-family: var(--ff-font-heading); font-size: 1.8rem; font-weight: 600; line-height: 1.1; letter-spacing: 0.08em; }
.ti-ap-cab { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.ti-ap-cab > b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.35rem; font-weight: 600; }
.ti-items { display: grid; gap: 7px; margin: 0; padding: 0; list-style: none; font-size: 0.95rem; }
.ti-items li { display: flex; justify-content: space-between; gap: 14px; }
.ti-items span { min-width: 0; overflow-wrap: anywhere; }
.ti-items b { color: var(--ui-title); font-weight: 600; font-variant-numeric: tabular-nums; }
.ti-items + .ti-total { margin-top: 14px; }
.ti-vig { display: grid; gap: 7px; }
.ti-vig p { margin: 0; color: var(--ui-muted); font-size: 0.9rem; }
.ti-vig b { color: var(--ui-title); }
.ti-aviso { margin: 14px 0 0; color: var(--ui-text); line-height: 1.55; }
.ti-barra { display: none; }
@media (min-width: 1000px) { .ti-pedido { position: sticky; top: 92px; } }
@media (max-width: 999px) {
  .con-pedido { padding-bottom: 104px; }
  .ti-barra { position: fixed; z-index: var(--ff-z-sticky); left: 14px; right: 14px; bottom: calc(var(--ff-bottom-clear, 0px) + 10px); min-height: 56px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 20px; border: 0; border-radius: 18px; background: var(--ui-primary); color: var(--ui-on-primary); font: inherit; font-size: 1rem; cursor: pointer; box-shadow: 0 12px 30px color-mix(in srgb, var(--ui-bg) 70%, transparent); }
}
@media (max-width: 760px) { .ti-catalogo { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .ti-prod .mp-cuerpo { padding: 12px; } }
</style>
