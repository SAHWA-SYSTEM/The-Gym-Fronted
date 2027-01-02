<script setup lang="ts">
/**
 * Punto de venta e inventario por sede para todos los roles operativos
 * (GYM_ACCOUNT, GYM_ADMIN, GYM_MANAGER, GYM_RECEPCIONIST).
 * Unifica Vender, Inventario, Ventas de hoy, Ganancias y Apartados con
 * FfField, FfButton, FfTabs, FfDialogo y EstadoVista.
 */
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { apiFetch, operacionIdempotente } from '@/utils/apiCliente';
import { getActiveGymRole, getActiveSedeId, getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { tx, uiLang } from '@/composables/useUiLang';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfResumenEstados from '@/components/ui/FfResumenEstados.vue';
import FfTabs from '@/components/ui/FfTabs.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import AjusteStockDialogo from './AjusteStockDialogo.vue';
import CancelarVentaDialogo from './CancelarVentaDialogo.vue';
import TicketVentaDialogo, { type TicketVenta } from './TicketVentaDialogo.vue';
import CortePosDialogo from './CortePosDialogo.vue';
import GananciasPosPanel from './GananciasPosPanel.vue';
import ImagenProductoDialogo from './ImagenProductoDialogo.vue';
import ApartadosDialogo from './ApartadosDialogo.vue';
import NuevoProductoDialogo from './NuevoProductoDialogo.vue';
import PosCobroMetodo, { type MetodoPos } from './PosCobroMetodo.vue';
import ProductoImagen from '@/components/ui/ProductoImagen.vue';
import {
  cambio as calcularCambio, dinero, estadoStock, margen, plural, resumenArticulos,
  type EstadoStock, type TipoAjuste,
} from './posUtils';

const IdentificarSocioDialogo = defineAsyncComponent(() => import('@/components/GYM/Payments/IdentificarSocioDialogo.vue'));

interface Producto {
  ID_Producto: number;
  Nombre: string;
  SKU?: string | null;
  Categoria?: string | null;
  Precio: number | string;
  Costo?: number | string | null;
  Stock: number;
  Stock_Minimo: number;
  Activo: boolean | number;
  imagen_url?: string | null;
  Reservado?: number;
  Disponible?: number;
}
interface Articulo { nombre: string; cantidad: number }
interface DetalleVenta { id_producto?: number | null; nombre: string; cantidad: number; precio_unitario?: number | null; subtotal?: number | null }
interface Venta {
  ID_Venta: number;
  Total: number | string;
  Metodo_Pago: string;
  Estatus: string;
  Fecha_Venta: string;
  Motivo_Cancelacion?: string | null;
  articulos?: Articulo[];
  detalle?: DetalleVenta[];
  socio?: string | null;
}
interface VentaCreada extends Omit<Venta, 'detalle'> {
  gimnasio?: string | null;
  sucursal?: string | null;
  detalle?: Array<{ Nombre: string; Cantidad: number; Precio_Unitario?: number | string; Subtotal: number | string }>;
}
interface Resumen { metodo: string; ventas: number | string; total: number | string }
interface SocioPos { id: number; nombre: string }

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST';
const HEADINGS: Record<RoleKey, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};
const route = useRoute();
const HeadingComponent = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[(r in HEADINGS ? r : 'GYM_ACCOUNT') as RoleKey];
});

const rol = getActiveGymRole();
const esGerencia = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER'].includes(rol);
const sede = ref(getActiveSedeId());
const pestana = ref<'vender' | 'inventario' | 'ventas' | 'ganancias'>('vender');
const cortePosAbierto = ref(false);
const sucursalNombre = ref('');
const gimnasioNombre = ref('');

const productos = ref<Producto[]>([]);
const cargando = ref(false);
const error = ref('');
const busqueda = ref('');
const categoriaActiva = ref('');
const filtroStock = ref<'' | EstadoStock>('');
const toast = ref<InstanceType<typeof NotificationSystem> | null>(null);
const avisar = (texto: string, tipo: 'success' | 'error' | 'warning' | 'info' = 'success') => toast.value?.notify(texto, tipo, tipo === 'error' ? 5000 : 3500);
const lang = computed(() => (uiLang.value === 'en' ? 'en' : 'es'));
const nVentas = (n: number) => plural(n, ['venta', 'ventas'], ['sale', 'sales'], lang.value);
const METODOS: Record<string, [string, string]> = { efectivo: ['Efectivo', 'Cash'], tarjeta: ['Tarjeta', 'Card'], transferencia: ['Transferencia', 'Transfer'] };
const metodoTexto = (m: string) => { const t = METODOS[m]; return t ? tx(t[0], t[1]) : m; };

const peticion = <T,>(ruta: string, opciones: Parameters<typeof apiFetch>[1] = {}) =>
  apiFetch<T>(ruta, { token: getGymToken(), headers: { 'X-Sede-ID': String(sede.value) }, ...opciones });

async function cargarProductos() {
  if (!sede.value) { error.value = tx('Selecciona una sucursal.', 'Select a branch.'); return; }
  cargando.value = true;
  error.value = '';
  try {
    const r = await peticion<{ data: Producto[] }>(`/api/gym/pos/productos?sede_id=${sede.value}${esGerencia ? '&incluir_inactivos=1' : ''}`);
    productos.value = r.data || [];
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo cargar el catálogo.', 'Could not load the catalog.'));
  } finally {
    cargando.value = false;
  }
}

/** Piezas disponibles en mostrador: existencia menos apartados activos. */
const libre = (p: Producto) => Number(p.Disponible ?? p.Stock);

const baseCatalogo = computed(() => (pestana.value === 'vender'
  ? productos.value.filter((p) => Number(p.Activo))
  : productos.value));

const categoriasCatalogo = computed(() => [...new Set(
  baseCatalogo.value.map((p) => (p.Categoria || '').trim()).filter(Boolean),
)]);

const ESTADO_STOCK = computed(() => ({
  ok: tx('Disponible', 'Available'),
  bajo: tx('Stock bajo', 'Low stock'),
  agotado: tx('Agotado', 'Out of stock'),
}));

const conteoEstados = computed(() => baseCatalogo.value.reduce((acc, p) => {
  const cant = pestana.value === 'vender' ? libre(p) : p.Stock;
  acc[estadoStock(cant, p.Stock_Minimo)]++;
  return acc;
}, { ok: 0, bajo: 0, agotado: 0 }));

const filtrados = computed(() => {
  const q = busqueda.value.trim().toLowerCase();
  const cat = categoriaActiva.value;
  const est = filtroStock.value;
  return baseCatalogo.value.filter((p) => {
    if (cat && (p.Categoria || '').trim() !== cat) return false;
    const cant = pestana.value === 'vender' ? libre(p) : p.Stock;
    if (est && estadoStock(cant, p.Stock_Minimo) !== est) return false;
    if (!q) return true;
    return p.Nombre.toLowerCase().includes(q)
      || (p.SKU || '').toLowerCase().includes(q)
      || (p.Categoria || '').toLowerCase().includes(q);
  });
});

/** En «Vender», lo agotado va al final para que lo vendible quede a la mano. */
const catalogoVenta = computed(() => [...filtrados.value].sort((a, b) => Number(libre(a) <= 0) - Number(libre(b) <= 0)));

const TONO_STOCK: Record<EstadoStock, string> = { ok: 'var(--ui-success)', bajo: 'var(--ui-warning)', agotado: 'var(--ui-danger)' };
const segmentosStock = computed(() => (['ok', 'bajo', 'agotado'] as const).map((id) => ({
  id, texto: ESTADO_STOCK.value[id], valor: String(conteoEstados.value[id]), peso: conteoEstados.value[id], tono: TONO_STOCK[id],
})));
/** Lo que hay en existencia (productos activos) a precio de venta. */
const valorInventario = computed(() => productos.value.reduce((s, p) => s + (Number(p.Activo) ? Number(p.Precio) * Math.max(0, p.Stock) : 0), 0));
const margenDe = (p: Producto) => margen(Number(p.Precio), p.Costo == null ? null : Number(p.Costo));
/** Barra de existencia: llena al triple del mínimo, así el aviso de «stock bajo» cae en el primer tercio. */
const nivelStock = (p: Producto) => (p.Stock <= 0 ? 0 : Math.max(4, Math.min(100, (p.Stock / Math.max(1, p.Stock_Minimo * 3)) * 100)));

function limpiarFiltrosCatalogo() {
  busqueda.value = '';
  categoriaActiva.value = '';
  filtroStock.value = '';
}

/* ---------- Carrito ---------- */
const carrito = ref<Record<number, number>>({});
const metodo = ref<MetodoPos>('efectivo');
const recibido = ref<number | string>('');
const socio = ref<SocioPos | null>(null);
const vendiendo = ref(false);
const opVenta = operacionIdempotente();
const lineas = computed(() => Object.entries(carrito.value)
  .map(([id, cant]) => ({ p: productos.value.find((x) => x.ID_Producto === Number(id)), cant }))
  .filter((l): l is { p: Producto; cant: number } => !!l.p && l.cant > 0));
const total = computed(() => Math.round(lineas.value.reduce((s, l) => s + Number(l.p.Precio) * l.cant, 0) * 100) / 100);
const piezas = computed(() => lineas.value.reduce((s, l) => s + l.cant, 0));
const recibidoNum = computed<number | ''>(() => (recibido.value === '' || recibido.value === null ? '' : Number(recibido.value)));
const cambioActual = computed(() => calcularCambio(total.value, recibidoNum.value));
const faltaEfectivo = computed(() => metodo.value === 'efectivo' && recibidoNum.value !== '' && cambioActual.value === null);

function agregar(p: Producto, delta = 1) {
  const actual = carrito.value[p.ID_Producto] || 0;
  const nuevo = Math.max(0, Math.min(libre(p), actual + delta));
  const copia = { ...carrito.value };
  if (nuevo === 0) delete copia[p.ID_Producto]; else copia[p.ID_Producto] = nuevo;
  carrito.value = copia;
  if (nuevo > actual) avisarAgregado(p.ID_Producto);
}
// Feedback táctil al agregar: pulso en la tarjeta y en el contador, y vibración breve si el sistema lo permite.
const pulso = ref<number | null>(null);
const pulsoBarra = ref(0);
let temporizadorPulso = 0;
const movimientoReducido = () =>
  document.documentElement.dataset.motion === 'off' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function avisarAgregado(id: number) {
  pulso.value = id;
  pulsoBarra.value++;
  window.clearTimeout(temporizadorPulso);
  temporizadorPulso = window.setTimeout(() => { pulso.value = null; }, 420);
  if (!movimientoReducido()) navigator.vibrate?.(8);
}
function limpiarCarrito() {
  carrito.value = {};
  recibido.value = '';
  socio.value = null;
  busquedaSocio.value = '';
}
watch(metodo, (m) => { if (m !== 'efectivo') recibido.value = ''; });

/* Socio opcional */
const busquedaSocio = ref('');
const sugerenciasSocio = ref<SocioPos[]>([]);
const buscandoSocio = ref(false);
const identificarModo = ref<'' | 'qr' | 'rostro' | 'lector'>('');
let temporizadorSocio = 0;
let consultaSocio = 0;
watch(busquedaSocio, (q) => {
  window.clearTimeout(temporizadorSocio);
  const texto = String(q || '').trim();
  sugerenciasSocio.value = [];
  if (texto.length < 3) return;
  temporizadorSocio = window.setTimeout(() => void buscarSocio(texto), texto.length === 64 ? 0 : 320);
});
async function buscarSocio(texto: string) {
  const id = ++consultaSocio;
  buscandoSocio.value = true;
  try {
    if (/^[A-Za-z0-9]{64}$/.test(texto)) {
      const r = await peticion<{ id_inscripto: number; nombre: string }>('/api/gym/control-acceso/resolver-qr', { method: 'POST', body: { sede_id: sede.value, codigo_qr: texto } });
      if (id === consultaSocio) elegirSocio({ id: Number(r.id_inscripto), nombre: r.nombre });
      return;
    }
    const r = await peticion<{ clientes: Array<{ id_inscripto: number; nombre: string }> }>(`/api/gym/control-acceso/buscar?sede_id=${sede.value}&q=${encodeURIComponent(texto)}`);
    if (id === consultaSocio) sugerenciasSocio.value = (r.clientes || []).slice(0, 6).map((c) => ({ id: Number(c.id_inscripto), nombre: c.nombre }));
  } catch (e) {
    if (id === consultaSocio) avisar(textoSeguro(e, tx('No se encontró al socio.', 'Member not found.')), 'warning');
  } finally {
    if (id === consultaSocio) buscandoSocio.value = false;
  }
}
function elegirSocio(s: SocioPos) {
  socio.value = s;
  busquedaSocio.value = '';
  sugerenciasSocio.value = [];
}
const alIdentificar = (id: number, nombre: string) => { identificarModo.value = ''; elegirSocio({ id, nombre: nombre || `#${id}` }); };

const ultimaVenta = ref<TicketVenta | null>(null);
// Móvil/tablet (≤960 px): "Venta actual" vive en una hoja inferior que se abre desde la barra resumen.
const ventaAbierta = ref(false);
watch(ultimaVenta, (v) => {
  if (!v) return;
  ventaAbierta.value = false;
  if (!movimientoReducido()) navigator.vibrate?.([10, 40, 18]); // confirmación táctil del cobro
});
watch(pestana, () => { ventaAbierta.value = false; });
const cerrarVentaConEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && ventaAbierta.value) ventaAbierta.value = false; };
const ticketAbierto = ref<TicketVenta | null>(null);

async function cobrar() {
  if (vendiendo.value || !lineas.value.length || faltaEfectivo.value) return;
  vendiendo.value = true;
  const totalLocal = total.value;
  const lineasLocal = lineas.value.map((l) => ({
    nombre: l.p.Nombre,
    cantidad: l.cant,
    precio_unitario: Number(l.p.Precio),
    subtotal: Math.round(Number(l.p.Precio) * l.cant * 100) / 100,
  }));
  const recibidoLocal = metodo.value === 'efectivo' && recibidoNum.value !== '' ? Number(recibidoNum.value) : null;
  const socioLocal = socio.value;
  try {
    const v = await peticion<VentaCreada>('/api/gym/pos/ventas', {
      method: 'POST',
      idempotencia: opVenta,
      body: {
        sede_id: sede.value, metodo_pago: metodo.value, id_inscripto: socioLocal?.id ?? null,
        items: lineas.value.map((l) => ({ id: l.p.ID_Producto, cantidad: l.cant })),
      },
    });
    opVenta.renovar();
    const cobrado = Number(v?.Total ?? totalLocal);
    if (v?.sucursal) sucursalNombre.value = v.sucursal;
    if (v?.gimnasio) gimnasioNombre.value = v.gimnasio;
    ultimaVenta.value = {
      folio: Number(v?.ID_Venta || 0),
      fecha: String(v?.Fecha_Venta || new Date().toISOString()),
      metodo: String(v?.Metodo_Pago || metodo.value),
      total: cobrado,
      lineas: Array.isArray(v?.detalle) && v.detalle.length
        ? v.detalle.map((d) => ({
            nombre: d.Nombre,
            cantidad: Number(d.Cantidad),
            precio_unitario: d.Precio_Unitario != null ? Number(d.Precio_Unitario) : null,
            subtotal: Number(d.Subtotal),
          }))
        : lineasLocal,
      recibido: recibidoLocal,
      cambio: recibidoLocal !== null ? calcularCambio(cobrado, recibidoLocal) : null,
      socio: v?.socio ?? socioLocal?.nombre ?? null,
      sucursal: v?.sucursal ?? (sucursalNombre.value || null),
      gimnasio: v?.gimnasio ?? (gimnasioNombre.value || null),
    };
    ticketAbierto.value = ultimaVenta.value;
    limpiarCarrito();
    avisar(tx(`Venta #${ultimaVenta.value.folio} registrada por ${dinero(cobrado)}.`, `Sale #${ultimaVenta.value.folio} recorded: ${dinero(cobrado)}.`));
    await cargarProductos();
  } catch (e) {
    avisar(textoSeguro(e, tx('No se pudo registrar la venta.', 'Could not record the sale.')), 'error');
  } finally {
    vendiendo.value = false;
  }
}

/* ---------- Inventario (gerencia) ---------- */
const subirImagen = (id: number, archivo: File) => {
  const fd = new FormData();
  fd.append('sede_id', String(sede.value));
  fd.append('imagen', archivo);
  return peticion<Producto>(`/api/gym/pos/productos/${id}/imagen`, { method: 'POST', body: fd });
};

const altaAbierta = ref(false);
const crearProducto = (body: Record<string, unknown>) =>
  peticion<Producto>('/api/gym/pos/productos', { method: 'POST', body: { sede_id: sede.value, ...body } });
async function alCrearProducto(texto: string, tipo: 'success' | 'warning') {
  altaAbierta.value = false;
  avisar(texto, tipo);
  await cargarProductos();
}

/* Imagen de un producto existente */
const editandoImagen = ref<Producto | null>(null);
const guardandoImagen = ref(false);
async function guardarImagen(archivo: File) {
  const p = editandoImagen.value;
  if (!p || guardandoImagen.value) return;
  guardandoImagen.value = true;
  try {
    await subirImagen(p.ID_Producto, archivo);
    editandoImagen.value = null;
    avisar(tx(`Imagen de ${p.Nombre} actualizada.`, `${p.Nombre} image updated.`));
    await cargarProductos();
  } catch (e) {
    avisar(textoSeguro(e, tx('No se pudo subir la imagen.', 'Could not upload the image.')), 'error');
  } finally {
    guardandoImagen.value = false;
  }
}
async function quitarImagen() {
  const p = editandoImagen.value;
  if (!p || guardandoImagen.value) return;
  guardandoImagen.value = true;
  try {
    await peticion(`/api/gym/pos/productos/${p.ID_Producto}/imagen`, { method: 'DELETE', body: { sede_id: sede.value } });
    editandoImagen.value = null;
    avisar(tx(`Se quitó la imagen de ${p.Nombre}.`, `${p.Nombre} image removed.`), 'info');
    await cargarProductos();
  } catch (e) {
    avisar(textoSeguro(e), 'error');
  } finally {
    guardandoImagen.value = false;
  }
}

/* Apartados de socios */
const apartadosAbierto = ref(false);
const apartadosPendientes = ref(0);
async function contarApartados() {
  if (!sede.value) return;
  try {
    const r = await peticion<{ pendientes: number }>(`/api/gym/pos/apartados?sede_id=${sede.value}&estado=Pendiente`);
    apartadosPendientes.value = Number(r.pendientes || 0);
  } catch { /* sin apartados disponibles */ }
}
async function alCobrarApartado(t: TicketVenta) {
  apartadosAbierto.value = false;
  ultimaVenta.value = t;
  ticketAbierto.value = t;
  pestana.value = 'vender';
  avisar(tx(`Apartado cobrado: venta #${t.folio} por ${dinero(t.total)}.`, `Reservation charged: sale #${t.folio} for ${dinero(t.total)}.`));
  await Promise.all([cargarProductos(), contarApartados(), ...(ventas.value.length ? [cargarVentas()] : [])]);
}
let relojApartados = 0;
const alVolverVisible = () => { if (document.visibilityState === 'visible') void contarApartados(); };

const ajuste = ref<{ p: Producto; tipo: TipoAjuste } | null>(null);
const guardandoAjuste = ref(false);
async function guardarAjuste(mov: { tipo: 'entrada' | 'ajuste'; cantidad: number; nota: string | null }) {
  if (!ajuste.value || guardandoAjuste.value) return;
  const p = ajuste.value.p;
  guardandoAjuste.value = true;
  try {
    const r = await peticion<Producto>(`/api/gym/pos/productos/${p.ID_Producto}/inventario`, { method: 'POST', body: { sede_id: sede.value, ...mov } });
    ajuste.value = null;
    avisar(tx(`${p.Nombre}: existencia ${r?.Stock ?? ''}.`, `${p.Nombre}: stock ${r?.Stock ?? ''}.`));
    await cargarProductos();
  } catch (e) {
    avisar(textoSeguro(e, tx('No se pudo ajustar el inventario.', 'Could not adjust stock.')), 'error');
  } finally {
    guardandoAjuste.value = false;
  }
}
const cambiandoActivoId = ref<number | null>(null);
async function alternarActivo(p: Producto) {
  if (cambiandoActivoId.value !== null) return;
  cambiandoActivoId.value = p.ID_Producto;
  try {
    await peticion(`/api/gym/pos/productos/${p.ID_Producto}`, {
      method: 'PUT',
      body: { sede_id: sede.value, Nombre: p.Nombre, SKU: p.SKU, Categoria: p.Categoria, Precio: Number(p.Precio), Costo: p.Costo == null ? null : Number(p.Costo), Stock_Minimo: p.Stock_Minimo, Activo: !Number(p.Activo) },
    });
    avisar(Number(p.Activo) ? tx(`${p.Nombre} desactivado.`, `${p.Nombre} disabled.`) : tx(`${p.Nombre} activado.`, `${p.Nombre} enabled.`), 'info');
    await cargarProductos();
  } catch (e) {
    avisar(textoSeguro(e), 'error');
  } finally {
    cambiandoActivoId.value = null;
  }
}

/* ---------- Ventas del día ---------- */
const ventas = ref<Venta[]>([]);
const resumen = ref<Resumen[]>([]);
const canceladas = ref({ ventas: 0, total: 0 });
const cargandoVentas = ref(false);
const filtroMetodoVenta = ref<'' | 'efectivo' | 'tarjeta' | 'transferencia' | 'cancelada'>('');
const busquedaVentas = ref('');

async function cargarVentas() {
  cargandoVentas.value = true;
  try {
    const r = await peticion<{ data: Venta[]; resumen: Resumen[]; canceladas?: { ventas: number; total: number }; sucursal?: string; gimnasio?: string }>(`/api/gym/pos/ventas?sede_id=${sede.value}`);
    ventas.value = r.data || [];
    resumen.value = r.resumen || [];
    canceladas.value = r.canceladas || { ventas: ventas.value.filter((v) => v.Estatus === 'Cancelada').length, total: 0 };
    if (r.sucursal) sucursalNombre.value = r.sucursal;
    if (r.gimnasio) gimnasioNombre.value = r.gimnasio;
  } catch (e) {
    avisar(textoSeguro(e), 'error');
  } finally {
    cargandoVentas.value = false;
  }
}

const ventasFiltradas = computed(() => {
  const q = busquedaVentas.value.trim().toLowerCase();
  const f = filtroMetodoVenta.value;
  return ventas.value.filter((v) => {
    if (f === 'cancelada' && v.Estatus !== 'Cancelada') return false;
    if (f && f !== 'cancelada' && (v.Metodo_Pago !== f || v.Estatus === 'Cancelada')) return false;
    if (!q) return true;
    const texto = `${v.ID_Venta} ${v.socio || ''} ${resumenArticulos(v.articulos)} ${v.Motivo_Cancelacion || ''}`.toLowerCase();
    return texto.includes(q);
  });
});

const kpis = computed(() => {
  const por = (m: string) => resumen.value.find((r) => r.metodo === m);
  const suma = (lista: Array<Resumen | undefined>, campo: 'total' | 'ventas') => lista.reduce((s, r) => s + Number(r?.[campo] || 0), 0);
  return {
    total: suma(resumen.value, 'total'),
    tickets: suma(resumen.value, 'ventas'),
    porMetodo: (['efectivo', 'tarjeta', 'transferencia'] as const).map((id) => ({ id, total: Number(por(id)?.total || 0), ventas: Number(por(id)?.ventas || 0) })),
  };
});
const TONO_METODO: Record<string, string> = { efectivo: 'var(--ui-success)', tarjeta: 'var(--ui-info)', transferencia: 'var(--ff-tono-rosa)' };
const segmentosVentas = computed(() => [
  ...kpis.value.porMetodo.map((m) => ({ id: m.id as typeof filtroMetodoVenta.value & string, texto: metodoTexto(m.id), valor: dinero(m.total), peso: m.total, tono: TONO_METODO[m.id]!, nota: nVentas(m.ventas) })),
  ...(canceladas.value.ventas ? [{ id: 'cancelada' as const, texto: tx('Canceladas', 'Cancelled'), valor: dinero(canceladas.value.total), peso: 0, tono: 'var(--ui-danger)', nota: nVentas(canceladas.value.ventas) }] : []),
]);

const aCancelar = ref<Venta | null>(null);
const cancelando = ref(false);
async function confirmarCancelacion(motivo: string) {
  const v = aCancelar.value;
  if (!v || cancelando.value) return;
  cancelando.value = true;
  try {
    await peticion(`/api/gym/pos/ventas/${v.ID_Venta}/cancelar`, { method: 'POST', body: { sede_id: sede.value, motivo } });
    aCancelar.value = null;
    avisar(tx(`Venta #${v.ID_Venta} cancelada; el inventario se regresó.`, `Sale #${v.ID_Venta} cancelled; stock restored.`));
    await Promise.all([cargarVentas(), cargarProductos()]);
  } catch (e) {
    avisar(textoSeguro(e, tx('No se pudo cancelar la venta.', 'Could not cancel the sale.')), 'error');
  } finally {
    cancelando.value = false;
  }
}
const verTicket = (v: Venta) => {
  const lineasDetalle = Array.isArray(v.detalle) && v.detalle.length
    ? v.detalle.map((d) => ({
        nombre: d.nombre,
        cantidad: Number(d.cantidad),
        precio_unitario: d.precio_unitario ?? null,
        subtotal: d.subtotal ?? null,
      }))
    : (v.articulos || []).map((a) => ({ nombre: a.nombre, cantidad: a.cantidad }));
  ticketAbierto.value = {
    folio: v.ID_Venta, fecha: v.Fecha_Venta, metodo: v.Metodo_Pago, total: Number(v.Total),
    lineas: lineasDetalle, socio: v.socio ?? null,
    sucursal: sucursalNombre.value || null,
    gimnasio: gimnasioNombre.value || null,
    cancelada: v.Estatus === 'Cancelada', motivo: v.Motivo_Cancelacion ?? null,
  };
};

function cambiarPestana(p: typeof pestana.value) {
  pestana.value = p;
  limpiarFiltrosCatalogo();
  if (p === 'ventas') void cargarVentas();
}

const alCambiarSede = () => {
  sede.value = getActiveSedeId();
  limpiarCarrito();
  limpiarFiltrosCatalogo();
  ultimaVenta.value = null;
  void cargarProductos();
  void contarApartados();
  if (pestana.value === 'ventas') void cargarVentas();
};

onMounted(() => {
  void cargarProductos();
  void contarApartados();
  relojApartados = window.setInterval(() => { if (document.visibilityState === 'visible') void contarApartados(); }, 60000);
  window.addEventListener('sahwa:branch-changed', alCambiarSede);
  document.addEventListener('visibilitychange', alVolverVisible);
  document.addEventListener('keydown', cerrarVentaConEsc);
});
onUnmounted(() => {
  window.removeEventListener('sahwa:branch-changed', alCambiarSede);
  document.removeEventListener('visibilitychange', alVolverVisible);
  document.removeEventListener('keydown', cerrarVentaConEsc);
  window.clearTimeout(temporizadorSocio);
  window.clearInterval(relojApartados);
  window.clearTimeout(temporizadorPulso);
});
</script>

<template>
  <component :is="HeadingComponent">
    <main class="pos">
      <NotificationSystem ref="toast" />
      <div class="pos__wrap">
        <FfEncabezado
          icono="tienda"
          :ruta="tx('Operaciones / Punto de venta', 'Operations / Point of sale')"
          :titulo="tx('Punto de', 'Point of')"
          :acento="tx('venta', 'sale')"
          :detalle="esGerencia ? tx('Vende, controla tu inventario y revisa cuánto ganas.', 'Sell, control your stock and check your profit.') : tx('Vende productos y cobra apartados de la sucursal.', 'Sell products and charge branch reservations.')"
        >
          <button type="button" class="pos__apartados-btn" :class="{ hay: apartadosPendientes }" @click="apartadosAbierto = true">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" /></svg>
            <span>{{ tx('Apartados', 'Reservations') }}</span>
            <b v-if="apartadosPendientes" class="pos__badge" :aria-label="tx(`${apartadosPendientes} pendientes`, `${apartadosPendientes} pending`)">{{ apartadosPendientes }}</b>
          </button>
          <FfTabs
            :model-value="pestana"
            :etiqueta="tx('Secciones del punto de venta', 'Point of sale sections')"
            :pestanas="[
              { valor: 'vender', texto: tx('Vender', 'Sell') },
              { valor: 'inventario', texto: tx('Inventario', 'Inventory'), oculta: !esGerencia },
              { valor: 'ventas', texto: tx('Ventas de hoy', 'Today\'s sales') },
              { valor: 'ganancias', texto: tx('Ganancias', 'Profit'), oculta: !esGerencia },
            ]"
            class="pos__tabs"
            @update:model-value="cambiarPestana"
          />
        </FfEncabezado>

        <!-- Última venta -->
        <section v-if="ultimaVenta && pestana === 'vender'" class="pos__exito" role="status">
          <span class="pos__exito-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
          <div class="pos__exito-txt">
            <strong>{{ tx('Venta', 'Sale') }} #{{ ultimaVenta.folio }} · {{ dinero(ultimaVenta.total) }}</strong>
            <span>{{ metodoTexto(ultimaVenta.metodo) }}<template v-if="ultimaVenta.recibido != null"> · {{ tx('Recibido', 'Received') }} {{ dinero(ultimaVenta.recibido) }}</template><template v-if="ultimaVenta.socio"> · {{ ultimaVenta.socio }}</template></span>
          </div>
          <p v-if="ultimaVenta.cambio != null" class="pos__exito-cambio"><span>{{ tx('Cambio', 'Change') }}</span><strong>{{ dinero(ultimaVenta.cambio) }}</strong></p>
          <div class="pos__exito-acc">
            <FfButton variante="secundario" @click="ticketAbierto = ultimaVenta">{{ tx('Ver ticket', 'View ticket') }}</FfButton>
            <button type="button" class="pos__x" :aria-label="tx('Cerrar', 'Close')" @click="ultimaVenta = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
          </div>
        </section>

        <Transition name="pos-tab" mode="out-in">
        <div v-if="cargando && !productos.length" class="pos__panel"><EstadoVista estado="cargando" /></div>
        <div v-else-if="error" class="pos__panel">
          <EstadoVista estado="error" :titulo="error" :sin-reintento="!sede" @reintentar="cargarProductos">
            <span v-if="!sede" class="pos__pista">{{ tx('Elige una sucursal en la barra superior para ver su catálogo.', 'Pick a branch in the top bar to see its catalog.') }}</span>
          </EstadoVista>
        </div>

        <!-- Vender -->
        <section v-else-if="pestana === 'vender'" class="pos__vender">
          <div class="pos__catalogo">
            <div v-if="productos.length" class="pos__filtros-barra">
              <FfField v-model="busqueda" type="search" :placeholder="tx('Buscar producto, SKU o categoría…', 'Search product, SKU or category…')" />
              <div class="pos__chips" role="group" :aria-label="tx('Filtrar por categoría', 'Filter by category')">
                <button type="button" class="pos__chip-filtro" :class="{ on: categoriaActiva === '' }" @click="categoriaActiva = ''">{{ tx('Todas', 'All') }}</button>
                <button v-for="cat in categoriasCatalogo" :key="cat" type="button" class="pos__chip-filtro" :class="{ on: categoriaActiva === cat }" @click="categoriaActiva = cat">{{ cat }}</button>
                <button v-if="conteoEstados.bajo" type="button" class="pos__chip-filtro is-bajo" :class="{ on: filtroStock === 'bajo' }" @click="filtroStock = filtroStock === 'bajo' ? '' : 'bajo'">{{ ESTADO_STOCK.bajo }} ({{ conteoEstados.bajo }})</button>
                <button v-if="conteoEstados.agotado" type="button" class="pos__chip-filtro is-agotado" :class="{ on: filtroStock === 'agotado' }" @click="filtroStock = filtroStock === 'agotado' ? '' : 'agotado'">{{ ESTADO_STOCK.agotado }} ({{ conteoEstados.agotado }})</button>
              </div>
            </div>

            <EstadoVista
              v-if="!filtrados.length"
              estado="vacio"
              class="pos__sin-datos"
              :titulo="productos.length ? tx('Ningún producto coincide', 'No products match') : tx('Aún no hay productos en esta sucursal', 'No products in this branch yet')"
              :detalle="productos.length ? tx('Prueba con otro nombre, categoría o SKU.', 'Try another name, category or SKU.') : esGerencia ? tx('Da de alta tu primer producto para empezar a vender.', 'Add your first product to start selling.') : tx('Pide a la gerencia que registre el catálogo.', 'Ask management to set up the catalog.')"
            >
              <FfButton v-if="!productos.length && esGerencia" @click="cambiarPestana('inventario'); altaAbierta = true">{{ tx('Agregar producto', 'Add product') }}</FfButton>
              <FfButton v-else-if="productos.length" variante="secundario" @click="limpiarFiltrosCatalogo">{{ tx('Quitar filtros', 'Clear filters') }}</FfButton>
            </EstadoVista>

            <div v-else class="pos__grid">
              <article
                v-for="p in catalogoVenta"
                :key="p.ID_Producto"
                class="pos__prod"
                :class="[`is-${estadoStock(libre(p), p.Stock_Minimo)}`, { 'is-en-carrito': !!carrito[p.ID_Producto], 'is-pulso': pulso === p.ID_Producto }]"
              >
                <button type="button" class="pos__prod-img" :disabled="libre(p) <= (carrito[p.ID_Producto] || 0)" :aria-label="tx(`Agregar ${p.Nombre}`, `Add ${p.Nombre}`)" @click="agregar(p, 1)">
                  <ProductoImagen :url="p.imagen_url" :nombre="p.Nombre" :categoria="p.Categoria" />
                  <span v-if="carrito[p.ID_Producto]" class="pos__en-carrito" :aria-label="tx(`${carrito[p.ID_Producto]} en la venta`, `${carrito[p.ID_Producto]} in the sale`)">{{ carrito[p.ID_Producto] }}</span>
                </button>

                <div class="pos__prod-body">
                  <strong class="pos__prod-nombre">{{ p.Nombre }}</strong>
                  <span class="pos__precio">{{ dinero(p.Precio) }}</span>
                  <span class="pos__stock"><i aria-hidden="true"></i>{{ ESTADO_STOCK[estadoStock(libre(p), p.Stock_Minimo)] }}<template v-if="libre(p) > 0"> · {{ libre(p) }}</template><small v-if="p.Reservado">{{ p.Reservado }} {{ p.Reservado === 1 ? tx('apartada', 'held') : tx('apartadas', 'held') }}</small></span>
                </div>

                <div class="pos__prod-acc">
                  <span v-if="libre(p) <= 0 && !carrito[p.ID_Producto]" class="pos__sin-piezas">{{ tx('Sin piezas para vender', 'No units to sell') }}</span>
                  <template v-else>
                    <div v-if="carrito[p.ID_Producto]" class="pos__stepper">
                      <button type="button" class="pos__step-btn" :aria-label="tx(`Quitar uno de ${p.Nombre}`, `Remove one ${p.Nombre}`)" @click="agregar(p, -1)">−</button>
                      <span class="pos__step-val">{{ carrito[p.ID_Producto] }}</span>
                      <button type="button" class="pos__step-btn" :disabled="(carrito[p.ID_Producto] || 0) >= libre(p)" :aria-label="tx(`Agregar uno de ${p.Nombre}`, `Add one ${p.Nombre}`)" @click="agregar(p, 1)">+</button>
                    </div>
                    <button v-else type="button" class="pos__agregar" @click="agregar(p, 1)">{{ tx('Agregar', 'Add') }}</button>
                    <div class="pos__rapidos-cant" role="group" :aria-label="tx('Agregar varias piezas', 'Add several units')">
                      <button v-for="q in [2, 5]" :key="q" type="button" class="pos__rapido-btn" :disabled="libre(p) - (carrito[p.ID_Producto] || 0) < q" @click="agregar(p, q)">+{{ q }}</button>
                    </div>
                  </template>
                </div>
              </article>
            </div>
          </div>

          <!-- Venta actual: ticket a un lado (escritorio) o en hoja inferior (móvil y tablet) -->
          <aside id="pos-venta-actual" class="pos__carrito" :class="{ 'is-abierta': ventaAbierta }" :aria-label="tx('Venta actual', 'Current sale')">
            <div class="pos__talon">
              <div class="pos__carrito-cab">
                <h2>{{ tx('Venta actual', 'Current sale') }}</h2>
                <button v-if="lineas.length || socio" type="button" class="pos__limpiar" @click="limpiarCarrito">{{ tx('Vaciar', 'Clear') }}</button>
                <button type="button" class="pos__hoja-cerrar" :aria-label="tx('Cerrar venta actual', 'Close current sale')" @click="ventaAbierta = false">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                </button>
              </div>
              <p class="pos__total"><strong>{{ dinero(total) }}</strong><span>{{ piezas ? `${piezas} ${piezas === 1 ? tx('pieza', 'item') : tx('piezas', 'items')}` : tx('Sin productos', 'No items') }}</span></p>
            </div>

            <div class="pos__cuerpo">
              <div class="pos__desliza">
              <p v-if="!lineas.length" class="pos__vacio">{{ tx('Toca un producto del catálogo para empezar.', 'Tap a product in the catalog to start.') }}</p>
              <ul v-else class="pos__lineas">
                <li v-for="l in lineas" :key="l.p.ID_Producto">
                  <span class="n">{{ l.p.Nombre }}<small>{{ dinero(l.p.Precio) }} {{ tx('c/u', 'each') }}</small></span>
                  <span class="s">{{ dinero(Number(l.p.Precio) * l.cant) }}</span>
                  <span class="c">
                    <button type="button" :aria-label="tx(`Quitar uno de ${l.p.Nombre}`, `Remove one ${l.p.Nombre}`)" @click="agregar(l.p, -1)">−</button>
                    <b>{{ l.cant }}</b>
                    <button type="button" :aria-label="tx(`Agregar uno de ${l.p.Nombre}`, `Add one ${l.p.Nombre}`)" :disabled="l.cant >= libre(l.p)" @click="agregar(l.p, 1)">+</button>
                  </span>
                </li>
              </ul>

              <!-- Socio opcional -->
              <div class="pos__socio">
                <div v-if="socio" class="pos__socio-chip">
                  <span>{{ socio.nombre }}</span>
                  <button type="button" class="pos__socio-ap" @click="apartadosAbierto = true">{{ tx('Sus apartados', 'Reservations') }}</button>
                  <button type="button" class="pos__x" :aria-label="tx('Quitar socio', 'Remove member')" @click="socio = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
                </div>
                <div v-else class="pos__socio-busca" data-fito="persona" :data-etiqueta="tx('Socio', 'Member')">
                  <FfField v-model="busquedaSocio" type="search" autocomplete="off" :label="tx('Socio (opcional)', 'Member (optional)')" :placeholder="tx('Nombre, correo o ID…', 'Name, email or ID…')" />
                  <button type="button" class="pos__qr" :aria-label="tx('Escanear QR del socio', 'Scan member QR')" :title="tx('Escanear QR', 'Scan QR')" @click="identificarModo = 'qr'">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h3v-3" /></svg>
                  </button>
                  <ul v-if="sugerenciasSocio.length" class="pos__socio-lista" role="listbox">
                    <li v-for="c in sugerenciasSocio" :key="c.id"><button type="button" role="option" @click="elegirSocio(c)">{{ c.nombre }} <small>#{{ c.id }}</small></button></li>
                  </ul>
                  <small v-else-if="buscandoSocio" class="pos__pista">{{ tx('Buscando…', 'Searching…') }}</small>
                </div>
              </div>

              <PosCobroMetodo class="pos__pago" v-model:metodo="metodo" v-model:recibido="recibido" :total="total" />
              </div>

              <button type="button" class="pos__cobrar" :disabled="!lineas.length || faltaEfectivo || vendiendo" :aria-busy="vendiendo" @click="cobrar">
                <span>{{ vendiendo ? tx('Registrando…', 'Recording…') : tx('Cobrar', 'Charge') }}</span>
                <strong>{{ dinero(total) }}</strong>
              </button>
            </div>
          </aside>

          <!-- Móvil/tablet: velo + barra resumen siempre encima de la navegación inferior -->
          <transition name="pos-velo">
            <div v-if="ventaAbierta" class="pos__hoja-velo" aria-hidden="true" @click="ventaAbierta = false"></div>
          </transition>
          <div class="pos__barra-venta" data-pie-flotante :class="{ 'con-piezas': piezas > 0 }">
            <button type="button" class="pos__barra-info" aria-controls="pos-venta-actual" :aria-expanded="ventaAbierta" @click="ventaAbierta = true">
              <span class="pos__barra-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" /></svg>
                <b v-if="piezas" :key="pulsoBarra" class="pos__barra-cuenta">{{ piezas }}</b>
              </span>
              <span class="pos__barra-txt">
                <small>{{ tx('Venta actual', 'Current sale') }}<template v-if="socio"> · {{ socio.nombre }}</template></small>
                <strong>{{ lineas.length ? dinero(total) : tx('Sin productos', 'No items') }}</strong>
              </span>
            </button>
            <FfButton :variante="lineas.length ? 'primario' : 'secundario'" @click="ventaAbierta = true">{{ lineas.length ? tx('Cobrar', 'Charge') : tx('Abrir', 'Open') }}</FfButton>
          </div>
        </section>

        <!-- Inventario -->
        <section v-else-if="pestana === 'inventario' && esGerencia" class="pos__seccion">
          <FfResumenEstados
            v-if="productos.length"
            v-model="filtroStock"
            :numero="String(conteoEstados.bajo + conteoEstados.agotado)"
            :titulo="conteoEstados.bajo + conteoEstados.agotado === 1 ? tx('producto por surtir', 'product to restock') : tx('productos por surtir', 'products to restock')"
            :detalle="tx(`${dinero(valorInventario)} en existencia a precio de venta`, `${dinero(valorInventario)} in stock at sale price`)"
            :etiqueta="tx('Filtrar por existencia', 'Filter by stock')"
            :todos="{ texto: tx('Todos', 'All'), valor: String(productos.length) }"
            :segmentos="segmentosStock"
          />

          <div v-if="productos.length" class="pos__filtros-barra">
            <div class="pos__fila-buscar">
              <FfField v-model="busqueda" type="search" :placeholder="tx('Buscar por nombre, SKU o categoría…', 'Search by name, SKU or category…')" />
              <FfButton class="pos__nuevo" @click="altaAbierta = true"><template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></template>{{ tx('Nuevo producto', 'New product') }}</FfButton>
            </div>
            <div v-if="categoriasCatalogo.length > 1" class="pos__chips" role="group" :aria-label="tx('Filtrar por categoría', 'Filter by category')">
              <button type="button" class="pos__chip-filtro" :class="{ on: categoriaActiva === '' }" @click="categoriaActiva = ''">{{ tx('Todas', 'All') }}</button>
              <button v-for="cat in categoriasCatalogo" :key="cat" type="button" class="pos__chip-filtro" :class="{ on: categoriaActiva === cat }" @click="categoriaActiva = cat">{{ cat }}</button>
            </div>
          </div>

          <EstadoVista
            v-if="!filtrados.length"
            estado="vacio"
            class="pos__sin-datos"
            :titulo="productos.length ? tx('Ningún producto coincide', 'No products match') : tx('Tu catálogo está vacío', 'Your catalog is empty')"
            :detalle="productos.length ? tx('Quita los filtros para ver todo tu inventario.', 'Clear filters to see your full inventory.') : tx('Agrega tu primer producto con su precio y cuántas piezas tienes.', 'Add your first product with its price and how many you have.')"
          >
            <FfButton v-if="productos.length" variante="secundario" @click="limpiarFiltrosCatalogo">{{ tx('Quitar filtros', 'Clear filters') }}</FfButton>
            <FfButton v-else @click="altaAbierta = true">{{ tx('Agregar producto', 'Add product') }}</FfButton>
          </EstadoVista>
          <div v-else class="pos__panel pos__tabla-wrap">
            <table class="pos__tabla pos__tabla--inv">
              <thead>
                <tr>
                  <th>{{ tx('Producto', 'Product') }}</th>
                  <th>{{ tx('Existencia', 'Stock') }}</th>
                  <th class="num">{{ tx('Precio', 'Price') }}</th>
                  <th class="num">{{ tx('Ganas por pieza', 'Profit per unit') }}</th>
                  <th><span class="sr-only">{{ tx('Acciones', 'Actions') }}</span></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in filtrados" :key="p.ID_Producto" :class="[`is-${estadoStock(p.Stock, p.Stock_Minimo)}`, { inactivo: !Number(p.Activo) }]">
                  <td class="prod">
                    <div class="pos__prod-fila">
                      <button type="button" class="pos__thumb" :aria-label="tx(`Imagen de ${p.Nombre}`, `${p.Nombre} image`)" :title="tx('Cambiar imagen', 'Change image')" @click="editandoImagen = p">
                        <ProductoImagen :url="p.imagen_url" :nombre="p.Nombre" :categoria="p.Categoria" />
                      </button>
                      <div class="pos__prod-col">
                        <span class="pos__prod-titulo">{{ p.Nombre }}</span>
                        <small>{{ [p.Categoria, p.SKU].filter(Boolean).join(' · ') || tx('Sin categoría', 'No category') }}</small>
                      </div>
                    </div>
                  </td>
                  <td class="exi">
                    <div class="pos__exi">
                      <b>{{ p.Stock }}</b>
                      <span>
                        <span class="pos__nivel" aria-hidden="true"><i :style="{ width: `${nivelStock(p)}%` }"></i></span>
                        <small><em>{{ ESTADO_STOCK[estadoStock(p.Stock, p.Stock_Minimo)] }}</em> · {{ tx('mínimo', 'minimum') }} {{ p.Stock_Minimo }}<template v-if="p.Reservado"> · {{ p.Reservado }} {{ p.Reservado === 1 ? tx('apartada', 'reserved') : tx('apartadas', 'reserved') }}</template></small>
                      </span>
                    </div>
                  </td>
                  <td class="num" :data-label="tx('Precio', 'Price')">{{ dinero(p.Precio) }}</td>
                  <td class="num" :data-label="tx('Ganas por pieza', 'Profit per unit')">
                    <template v-if="margenDe(p)">{{ dinero(margenDe(p)!.monto) }}<small>{{ margenDe(p)!.porcentaje }}%</small></template>
                    <small v-else class="sin">{{ tx('Sin costo capturado', 'No cost set') }}</small>
                  </td>
                  <td class="acc">
                    <div class="pos__acc">
                      <FfButton tamano="sm" :variante="p.Stock <= p.Stock_Minimo && Number(p.Activo) ? 'primario' : 'secundario'" @click="ajuste = { p, tipo: 'entrada' }">{{ tx('Entrada', 'Restock') }}</FfButton>
                      <FfButton tamano="sm" variante="secundario" @click="ajuste = { p, tipo: 'exacto' }">{{ tx('Ajuste', 'Adjust') }}</FfButton>
                      <FfButton tamano="sm" variante="fantasma" :disabled="cambiandoActivoId === p.ID_Producto" @click="alternarActivo(p)">{{ cambiandoActivoId === p.ID_Producto ? tx('Guardando…', 'Saving…') : (Number(p.Activo) ? tx('Desactivar', 'Disable') : tx('Activar', 'Enable')) }}</FfButton>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Ventas del día -->
        <section v-else-if="pestana === 'ventas'" class="pos__seccion">
          <FfResumenEstados
            v-model="filtroMetodoVenta"
            :numero="dinero(kpis.total)"
            :titulo="tx('vendidos hoy', 'sold today')"
            :detalle="nVentas(kpis.tickets)"
            :etiqueta="tx('Filtrar ventas', 'Filter sales')"
            :todos="{ texto: tx('Todas', 'All'), valor: String(ventas.length) }"
            :segmentos="segmentosVentas"
          />

          <div class="pos__fila-buscar">
            <FfField v-model="busquedaVentas" type="search" :placeholder="tx('Buscar por folio, producto o socio…', 'Search by folio, product or member…')" />
            <div class="pos__ventas-acc">
              <FfButton variante="secundario" :cargando="cargandoVentas" @click="cargarVentas">{{ tx('Actualizar', 'Refresh') }}</FfButton>
              <FfButton @click="cortePosAbierto = true">{{ tx('Corte de caja', 'Cash cut') }}</FfButton>
            </div>
          </div>

          <EstadoVista v-if="cargandoVentas && !ventas.length" estado="cargando" />
          <EstadoVista
            v-else-if="!ventasFiltradas.length"
            estado="vacio"
            class="pos__sin-datos"
            :titulo="ventas.length ? tx('Ninguna venta coincide', 'No sales match') : tx('Todavía no hay ventas hoy', 'No sales yet today')"
            :detalle="ventas.length ? tx('Quita la búsqueda o elige otro método.', 'Clear the search or pick another method.') : tx('Lo que cobres en «Vender» o en «Apartados» aparecerá aquí.', 'What you charge in “Sell” or “Reservations” will appear here.')"
          >
            <FfButton v-if="ventas.length" variante="secundario" @click="busquedaVentas = ''; filtroMetodoVenta = ''">{{ tx('Quitar filtros', 'Clear filters') }}</FfButton>
            <FfButton v-else @click="cambiarPestana('vender')">{{ tx('Ir a vender', 'Go to sell') }}</FfButton>
          </EstadoVista>
          <div v-else class="pos__panel pos__tabla-wrap">
            <table class="pos__tabla pos__tabla--ventas">
              <thead>
                <tr>
                  <th>{{ tx('Hora', 'Time') }}</th>
                  <th>{{ tx('Artículos', 'Items') }}</th>
                  <th>{{ tx('Método', 'Method') }}</th>
                  <th class="num">{{ tx('Total', 'Total') }}</th>
                  <th><span class="sr-only">{{ tx('Acciones', 'Actions') }}</span></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="v in ventasFiltradas" :key="v.ID_Venta" :class="{ inactivo: v.Estatus === 'Cancelada' }">
                  <td class="hora"><b>{{ String(v.Fecha_Venta).slice(11, 16) }}</b><small>#{{ v.ID_Venta }}</small></td>
                  <td class="art">
                    <span>{{ resumenArticulos(v.articulos) || '—' }}</span>
                    <small v-if="v.socio">{{ v.socio }}</small>
                    <small v-if="v.Estatus === 'Cancelada'" class="motivo">{{ tx('Cancelada', 'Cancelled') }}<template v-if="v.Motivo_Cancelacion">: {{ v.Motivo_Cancelacion }}</template></small>
                  </td>
                  <td class="met"><span class="pos__metodo-dot" :style="{ '--tono': TONO_METODO[v.Metodo_Pago] }"><i aria-hidden="true"></i>{{ metodoTexto(v.Metodo_Pago) }}</span></td>
                  <td class="num tot">{{ dinero(v.Total) }}</td>
                  <td class="acc">
                    <div class="pos__acc">
                      <FfButton tamano="sm" variante="secundario" @click="verTicket(v)">{{ tx('Ver ticket', 'View ticket') }}</FfButton>
                      <FfButton v-if="esGerencia && v.Estatus !== 'Cancelada'" tamano="sm" variante="peligro" @click="aCancelar = v">{{ tx('Cancelar', 'Cancel') }}</FfButton>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Ganancias -->
        <GananciasPosPanel v-else-if="pestana === 'ganancias' && esGerencia && sede" :sede-id="sede" />
        </Transition>
      </div>

      <NuevoProductoDialogo
        v-if="altaAbierta"
        :skus="productos.map((p) => p.SKU)"
        :crear="crearProducto"
        :subir-imagen="subirImagen"
        @creado="alCrearProducto"
        @aviso="(t, tipo) => avisar(t, tipo)"
        @cerrar="altaAbierta = false"
      />
      <AjusteStockDialogo v-if="ajuste" :nombre="ajuste.p.Nombre" :stock="ajuste.p.Stock" :minimo="ajuste.p.Stock_Minimo" :tipo-inicial="ajuste.tipo" :guardando="guardandoAjuste" @guardar="guardarAjuste" @cerrar="ajuste = null" />
      <CancelarVentaDialogo v-if="aCancelar" :folio="aCancelar.ID_Venta" :total="aCancelar.Total" :articulos="resumenArticulos(aCancelar.articulos, 6)" :cancelando="cancelando" @confirmar="confirmarCancelacion" @cerrar="aCancelar = null" />
      <TicketVentaDialogo v-if="ticketAbierto" :ticket="ticketAbierto" @cerrar="ticketAbierto = null" />
      <CortePosDialogo v-if="cortePosAbierto && sede" :sede-id="sede" @cerrar="cortePosAbierto = false" />
      <ImagenProductoDialogo v-if="editandoImagen" :nombre="editandoImagen.Nombre" :categoria="editandoImagen.Categoria" :url="editandoImagen.imagen_url" :guardando="guardandoImagen" @guardar="guardarImagen" @quitar="quitarImagen" @cerrar="editandoImagen = null" />
      <ApartadosDialogo
        v-if="apartadosAbierto && sede"
        :sede-id="sede"
        :id-inscripto="socio?.id ?? null"
        :socio="socio?.nombre ?? null"
        @cobrado="alCobrarApartado"
        @cambio="apartadosPendientes = $event"
        @aviso="(t, tipo) => avisar(t, tipo)"
        @cerrar="apartadosAbierto = false"
      />
      <IdentificarSocioDialogo v-if="identificarModo" :sede-id="sede" :modo="identificarModo" @identificado="alIdentificar" @cerrar="identificarModo = ''" />
    </main>
  </component>
</template>

<style scoped>
.pos { width: 100%; padding: 32px 32px calc(48px + var(--ff-bottom-clear, 0px)); color: var(--ui-text); font-family: var(--ff-font-body); }
.pos, .pos * { box-sizing: border-box; }
.pos__wrap { min-width: 0; max-width: 1400px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
.pos__seccion { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.pos__panel { min-width: 0; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.pos__sin-datos { border: 1px dashed var(--ui-border-strong); border-radius: var(--ui-radius-lg); }
.pos__pista { color: var(--ui-muted); font-size: 0.8rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.pos svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pos button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }

.pos__apartados-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 50px; padding: 0 16px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: transparent; color: var(--ui-title); font: inherit; font-size: 0.86rem; font-weight: 700; white-space: nowrap; cursor: pointer; transition: border-color var(--ui-dur) var(--ui-ease); }
.pos__apartados-btn svg { width: 19px; height: 19px; flex: none; color: var(--ui-accent); }
.pos__apartados-btn:hover, .pos__apartados-btn.hay { border-color: var(--ui-accent); }
.pos__badge { min-width: 22px; height: 22px; padding: 0 6px; display: grid; place-items: center; border-radius: 999px; background: var(--ui-primary); color: var(--ui-on-primary); font-size: 0.74rem; font-weight: 800; }

/* ---------- Búsqueda y categorías ---------- */
.pos__filtros-barra { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.pos__fila-buscar { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; }
.pos__nuevo, .pos__ventas-acc :deep(.ff-ui-btn) { min-height: 44px; }
.pos__ventas-acc { display: flex; gap: 8px; }
.pos__chips { display: flex; flex-wrap: wrap; gap: 8px; }
.pos__chip-filtro { flex: none; min-height: 38px; padding: 0 14px; border: 1px solid var(--ui-border-strong); border-radius: 999px; background: transparent; color: var(--ui-text); font: inherit; font-size: 0.82rem; font-weight: 600; white-space: nowrap; cursor: pointer; transition: border-color var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) var(--ui-ease); }
.pos__chip-filtro { --t: var(--ui-accent); }
.pos__chip-filtro.is-bajo { --t: var(--ui-warning); }
.pos__chip-filtro.is-agotado { --t: var(--ui-danger); }
.pos__chip-filtro.is-bajo, .pos__chip-filtro.is-agotado { border-color: color-mix(in srgb, var(--t) 45%, transparent); }
.pos__chip-filtro:hover { border-color: var(--t); }
.pos__chip-filtro.on { border-color: var(--t); background: color-mix(in srgb, var(--t) 15%, transparent); color: var(--ui-title); }

/* ---------- Catálogo ---------- */
.is-ok { --stock: var(--ui-success); }
.is-bajo { --stock: var(--ui-warning); }
.is-agotado { --stock: var(--ui-danger); }
.pos__vender { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 372px; align-items: start; gap: 22px; }
.pos__catalogo { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 18px; }
.pos__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; }
.pos__prod { min-width: 0; display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); transition: border-color var(--ui-dur) var(--ui-ease), box-shadow var(--ui-dur) var(--ui-ease); }
.pos__prod.is-en-carrito { border-color: var(--ui-accent); box-shadow: 0 0 0 1px var(--ui-accent); }
.pos__prod-img { position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; padding: 0; overflow: hidden; border: 0; background: var(--ui-surface-2); cursor: pointer; }
.pos__prod-img:disabled { cursor: default; }
.pos__prod-img > :first-child { transition: transform 0.3s var(--ui-ease); }
.pos__prod button.pos__prod-img:focus-visible { outline-offset: -3px; }
@media (hover: hover) {
  .pos__prod:not(.is-agotado):not(.is-en-carrito):hover { border-color: var(--ui-border-strong); }
  .pos__prod-img:not(:disabled):hover > :first-child { transform: scale(1.05); }
}
.pos__en-carrito { position: absolute; top: 10px; right: 10px; min-width: 30px; height: 30px; padding: 0 8px; display: grid; place-items: center; border-radius: 999px; background: var(--ui-primary); color: var(--ui-on-primary); font-size: 0.88rem; font-weight: 800; }
.pos__prod-body { min-width: 0; flex: 1; display: grid; grid-template-rows: 1fr auto auto; gap: 4px; padding: 12px 14px 0; }
.pos__prod-nombre { color: var(--ui-title); font-size: 0.93rem; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; }
.pos__precio { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.45rem; font-weight: 600; line-height: 1.2; font-variant-numeric: tabular-nums; }
.pos__stock { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; color: var(--ui-text); font-size: 0.78rem; font-weight: 500; }
.pos__stock { white-space: pre-wrap; column-gap: 0; }
.pos__stock i { width: 8px; height: 8px; flex: none; margin-right: 7px; border-radius: 50%; background: var(--stock); }
.pos__stock small { flex-basis: 100%; margin-left: 15px; color: var(--ui-muted); font-size: 0.76rem; }
.pos__prod.is-agotado .pos__prod-img { filter: grayscale(0.8); opacity: 0.5; }
.pos__prod.is-agotado .pos__prod-nombre, .pos__prod.is-agotado .pos__precio { color: var(--ui-muted); }
.pos__prod-acc { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 14px 14px; }
.pos__sin-piezas { min-height: 40px; display: flex; align-items: center; color: var(--ui-muted); font-size: 0.8rem; }
.pos__agregar { flex: 3 1 84px; min-height: 40px; padding: 0 10px; border: 0; border-radius: var(--ui-radius); background: var(--ui-primary); color: var(--ui-on-primary); font: inherit; font-size: 0.86rem; font-weight: 700; cursor: pointer; }
.pos__agregar:hover { filter: brightness(1.08); }
.pos__stepper { flex: 3 1 86px; display: grid; grid-template-columns: 30px minmax(0, 1fr) 30px; align-items: center; min-height: 40px; padding: 2px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); }
.pos__step-btn { height: 34px; border: 0; border-radius: calc(var(--ui-radius) - 3px); background: color-mix(in srgb, var(--ui-text) 9%, transparent); color: var(--ui-title); font: inherit; font-size: 1.05rem; font-weight: 700; cursor: pointer; }
.pos__step-btn:hover:not(:disabled) { background: var(--ui-primary); color: var(--ui-on-primary); }
.pos__step-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.pos__step-val { color: var(--ui-title); font-size: 0.95rem; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
.pos__rapidos-cant { flex: 1 1 66px; display: flex; gap: 6px; }
.pos__rapido-btn { flex: 1; min-width: 0; min-height: 40px; padding: 0 4px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: transparent; color: var(--ui-text); font: inherit; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
.pos__rapido-btn:hover:not(:disabled) { border-color: var(--ui-accent); color: var(--ui-title); }
.pos__rapido-btn:disabled { opacity: 0.35; cursor: not-allowed; }

/* ---------- Venta actual (ticket) ---------- */
.pos__carrito { --papel: color-mix(in srgb, var(--ui-title) 9%, var(--ui-surface)); --muesca: 11px; position: sticky; top: calc(var(--sh-bar-h, 68px) + 16px); min-width: 0; max-height: max(480px, calc(100dvh - 236px)); display: flex; flex-direction: column; }
.pos__talon, .pos__cuerpo { min-width: 0; padding: 20px 22px; }
.pos__talon { flex: none; display: grid; gap: 4px; border-radius: var(--ui-radius-lg) var(--ui-radius-lg) 0 0; background: linear-gradient(150deg, color-mix(in srgb, var(--ui-primary) 34%, var(--papel)), var(--papel) 75%); }
.pos__cuerpo { position: relative; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; padding: 2px 0 0; border-radius: 0 0 var(--ui-radius-lg) var(--ui-radius-lg); background: var(--papel);
  -webkit-mask: radial-gradient(circle var(--muesca) at 0 0, transparent 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle var(--muesca) at 100% 0, transparent 97%, #000) right / 51% 100% no-repeat;
  mask: radial-gradient(circle var(--muesca) at 0 0, transparent 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle var(--muesca) at 100% 0, transparent 97%, #000) right / 51% 100% no-repeat; }
.pos__cuerpo::before { content: ''; position: absolute; top: -1px; left: 20px; right: 20px; border-top: 2px dashed color-mix(in srgb, var(--ui-title) 26%, transparent); }
.pos__desliza { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 16px; padding: 18px 22px 4px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.pos__carrito-cab { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.pos .pos__carrito-cab h2:not(#ff) { flex: 1; min-width: 0; margin: 0; color: var(--ui-text); font-family: var(--ff-font-body); font-size: 0.88rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.pos__total { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 12px; margin: 0; }
.pos__total strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(2.4rem, 2rem + 1.2vw, 3rem); font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.pos__total span { color: var(--ui-text); font-size: 0.86rem; font-weight: 500; }
.pos__limpiar { min-height: 32px; padding: 0 10px; border: 0; border-radius: var(--ui-radius); background: transparent; color: var(--ui-title); font: inherit; font-size: 0.8rem; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.pos__hoja-cerrar, .pos__barra-venta, .pos__hoja-velo { display: none; }
.pos__vacio { margin: 0; padding: 14px 0 2px; color: var(--ui-text); font-size: 0.88rem; text-align: center; }
.pos__lineas { display: grid; margin: 0; padding: 0; list-style: none; }
.pos__lineas li { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 12px; padding: 10px 0; border-bottom: 1px solid var(--ui-border); }
.pos__lineas li:first-child { padding-top: 0; }
.pos__lineas .n { color: var(--ui-title); font-size: 0.88rem; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; }
.pos__lineas .n small { display: block; color: var(--ui-muted); font-size: 0.78rem; font-weight: 500; }
.pos__lineas .s { grid-row: 1; grid-column: 2; align-self: start; color: var(--ui-title); font-size: 0.9rem; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
.pos__lineas .n { grid-row: 1 / span 2; }
.pos__lineas .c { grid-column: 2; display: inline-flex; align-items: center; justify-content: flex-end; gap: 2px; }
.pos__lineas .c b { min-width: 28px; color: var(--ui-title); font-size: 0.88rem; text-align: center; font-variant-numeric: tabular-nums; }
.pos__lineas .c button { width: 32px; height: 32px; border: 1px solid var(--ui-border-strong); border-radius: 50%; background: transparent; color: var(--ui-title); font: inherit; font-weight: 700; cursor: pointer; }
.pos__lineas .c button:hover:not(:disabled) { border-color: var(--ui-accent); }
.pos__lineas .c button:disabled { opacity: 0.35; cursor: default; }
.pos__socio-busca { display: grid; grid-template-columns: minmax(0, 1fr) 44px; align-items: end; gap: 8px; }
.pos__qr { height: 44px; display: grid; place-items: center; padding: 0; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-input); color: var(--ui-accent); cursor: pointer; }
.pos__qr svg { width: 20px; height: 20px; }
.pos__qr:hover { border-color: var(--ui-accent); }
.pos__socio-lista { grid-column: 1 / -1; margin: 0; padding: 4px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-surface); list-style: none; }
.pos__socio-lista button { width: 100%; min-height: 42px; padding: 8px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--ui-title); font: inherit; font-size: 0.86rem; text-align: left; cursor: pointer; overflow-wrap: anywhere; }
.pos__socio-lista button:hover { background: color-mix(in srgb, var(--ui-accent) 12%, transparent); }
.pos__socio-lista small { color: var(--ui-muted); }
.pos__socio-chip { display: flex; align-items: center; gap: 6px; min-height: 48px; padding: 4px 6px 4px 14px; border: 1px solid var(--ui-accent); border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-accent) 11%, transparent); }
.pos__socio-chip span { flex: 1; min-width: 0; color: var(--ui-title); font-size: 0.88rem; font-weight: 600; overflow-wrap: anywhere; }
.pos__socio-ap { flex: none; min-height: 36px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: var(--ui-accent); font: inherit; font-size: 0.8rem; font-weight: 700; cursor: pointer; }
.pos__x { flex: none; width: 38px; height: 38px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 10px; background: transparent; color: var(--ui-muted); cursor: pointer; }
.pos__x svg { width: 18px; height: 18px; }
.pos__x:hover, .pos__socio-ap:hover { background: color-mix(in srgb, var(--ui-text) 9%, transparent); color: var(--ui-title); }
.pos__cobrar { flex: none; margin: 14px 22px 20px; min-height: 58px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 20px; border: 0; border-radius: var(--ui-radius); background: var(--ui-primary); color: var(--ui-on-primary); font: inherit; font-size: 1.02rem; font-weight: 700; cursor: pointer; transition: filter var(--ui-dur) var(--ui-ease); }
.pos__cobrar strong { font-size: 1.12rem; font-variant-numeric: tabular-nums; }
.pos__cobrar:hover:not(:disabled) { filter: brightness(1.08); }
.pos__cobrar:disabled { background: color-mix(in srgb, var(--ui-text) 14%, var(--ui-surface)); color: var(--ui-muted); cursor: not-allowed; }

/* ---------- Última venta ---------- */
.pos__exito { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; padding: 14px 18px; border: 1px solid color-mix(in srgb, var(--ui-success) 42%, transparent); border-radius: var(--ui-radius-lg); background: color-mix(in srgb, var(--ui-success) 11%, var(--ui-surface)); }
.pos__exito-ico { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--ui-success); color: var(--ui-surface); }
.pos__exito-ico svg { width: 21px; height: 21px; stroke-width: 2.8; }
.pos__exito-txt { flex: 1 1 200px; min-width: 0; display: grid; gap: 2px; }
.pos__exito-txt strong { color: var(--ui-title); font-size: 1rem; }
.pos__exito-txt span { color: var(--ui-text); font-size: 0.82rem; overflow-wrap: anywhere; }
.pos__exito-cambio { display: grid; margin: 0; color: var(--ui-text); font-size: 0.78rem; line-height: 1.2; }
.pos__exito-cambio strong { color: var(--ui-success); font-family: var(--ff-font-heading); font-size: 1.7rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.pos__exito-acc { display: flex; align-items: center; gap: 6px; }

/* ---------- Tablas ---------- */
.pos__tabla-wrap { overflow-x: auto; }
.pos__tabla { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
.pos__tabla th { padding: 14px 18px; background: color-mix(in srgb, var(--ui-table-head) 60%, transparent); color: var(--ui-muted); font-size: 0.78rem; font-weight: 600; text-align: left; white-space: nowrap; }
.pos__tabla td { padding: 13px 18px; border-top: 1px solid var(--ui-border); vertical-align: middle; }
.pos__tabla small { display: block; margin-top: 2px; color: var(--ui-muted); font-size: 0.78rem; font-weight: 500; }
.pos__tabla .num { color: var(--ui-title); font-weight: 600; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.pos__tabla th.num { color: var(--ui-muted); }
.pos__tabla tbody tr { transition: background-color var(--ui-dur) var(--ui-ease); }
.pos__tabla tbody tr:hover { background: color-mix(in srgb, var(--ui-text) 4%, transparent); }
.pos__tabla tr.inactivo td:not(.acc) { opacity: 0.55; }
.pos__acc { display: flex; justify-content: flex-end; gap: 6px; }
.pos__acc :deep(.ff-ui-btn) { min-height: 40px; border-radius: var(--ui-radius); }
.pos__prod-fila { display: flex; align-items: center; gap: 14px; min-width: 0; }
.pos__thumb { width: 50px; height: 50px; flex: none; overflow: hidden; padding: 0; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: transparent; cursor: pointer; }
.pos__thumb:hover { border-color: var(--ui-accent); }
.pos__prod-col { min-width: 0; }
.pos__prod-titulo { color: var(--ui-title); font-size: 0.93rem; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; }
.pos__exi { display: grid; grid-template-columns: 52px minmax(130px, 1fr); align-items: center; gap: 10px; }
.pos__exi b { color: var(--stock); font-family: var(--ff-font-heading); font-size: 1.75rem; font-weight: 600; line-height: 1; text-align: right; font-variant-numeric: tabular-nums; }
.pos__exi em { color: var(--ui-title); font-style: normal; font-weight: 600; }
.pos__nivel { display: block; height: 6px; overflow: hidden; border-radius: 3px; background: color-mix(in srgb, var(--ui-text) 12%, transparent); }
.pos__nivel i { display: block; height: 100%; border-radius: 3px; background: var(--stock); }
.pos__tabla .hora b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.35rem; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
.pos__tabla .art { color: var(--ui-title); overflow-wrap: break-word; }
.pos__tabla .art .motivo { color: var(--ui-danger); }
.pos__tabla .inactivo .art span, .pos__tabla .inactivo .tot { text-decoration: line-through; }
.pos__tabla .tot { font-size: 1rem; font-weight: 700; }
.pos__metodo-dot { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.pos__metodo-dot i { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--tono, var(--ui-muted)); }

/* ---------- Movimiento ---------- */
.pos-velo-enter-active, .pos-velo-leave-active { transition: opacity 0.25s ease; }
.pos-velo-enter-from, .pos-velo-leave-to { opacity: 0; }
.pos-tab-enter-active { transition: opacity 0.2s ease; }
.pos-tab-leave-active { transition: opacity 0.12s ease; }
.pos-tab-enter-from, .pos-tab-leave-to { opacity: 0; }
.pos__prod.is-pulso { animation: pos-pulso 0.42s var(--ui-ease); }
.pos__en-carrito, .pos__barra-cuenta { animation: pos-cuenta 0.32s cubic-bezier(0.3, 1.6, 0.5, 1); }
@keyframes pos-pulso { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ui-accent) 55%, transparent); } 100% { box-shadow: 0 0 0 12px transparent; } }
@keyframes pos-cuenta { from { transform: scale(0.4); opacity: 0; } to { transform: none; opacity: 1; } }

/* Con pantalla alta, el pago se queda a la vista y solo se deslizan los productos */
@media (min-width: 961px) and (min-height: 800px) {
  .pos__pago { position: sticky; bottom: -4px; z-index: 1; margin: 0 -22px -4px; padding: 14px 22px 4px; border-top: 1px solid var(--ui-border); background: var(--papel); }
}
@media (min-width: 1241px) { .pos__exi small { white-space: nowrap; } }
@media (max-width: 1240px) {
  .pos__vender { grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; }
}
@media (max-width: 1099px) { .pos { padding: 24px 22px calc(44px + var(--ff-bottom-clear, 0px)); } }

/* ---------- Tablet y móvil: la venta vive en una hoja inferior ---------- */
@media (max-width: 960px) {
  .pos__vender { grid-template-columns: minmax(0, 1fr); padding-bottom: 84px; }
  .pos__tabs { flex: 1 1 auto; }
  .pos__tabs :deep(.ff-ui-tabs__tab) { flex: 1 1 auto; }
  .pos__carrito { position: fixed; z-index: var(--ff-z-sheet, 2700); top: auto; right: 0; bottom: 0; left: 0; width: min(640px, 100%); max-height: min(90dvh, calc(100dvh - var(--sh-top-h, 64px) - env(safe-area-inset-top, 0px) - 8px)); margin: 0 auto; overflow: hidden; border-radius: 22px 22px 0 0; background: var(--ui-surface); box-shadow: 0 -24px 60px rgba(0, 0, 0, 0.55); transform: translateY(104%); visibility: hidden; transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s linear 0.3s; }
  .pos__carrito.is-abierta { transform: none; visibility: visible; transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s; }
  .pos__talon { padding-top: 22px; border-radius: 22px 22px 0 0; }
  .pos__cuerpo { padding-bottom: env(safe-area-inset-bottom, 0px); border-radius: 0; }
  .pos__lineas .c button { width: 38px; height: 38px; }
  .pos__hoja-cerrar { width: 40px; height: 40px; flex: none; display: grid; place-items: center; padding: 0; border: 1px solid var(--ui-border-strong); border-radius: 50%; background: transparent; color: var(--ui-title); cursor: pointer; }
  .pos__hoja-cerrar svg { width: 19px; height: 19px; }
  .pos__hoja-velo { position: fixed; z-index: calc(var(--ff-z-sheet, 2700) - 1); inset: 0; display: block; background: rgba(0, 0, 0, 0.62); }
  .pos__barra-venta { position: fixed; z-index: var(--ff-z-float, 2400); right: 12px; bottom: calc(var(--ff-bottom-clear, 0px) + 10px); left: 12px; max-width: 640px; display: flex; align-items: center; gap: 10px; margin: 0 auto; padding: 8px 8px 8px 12px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius-lg); background: var(--ui-surface-2); box-shadow: 0 16px 36px -12px rgba(0, 0, 0, 0.7); }
  .pos__barra-venta.con-piezas { border-color: var(--ui-accent); }
  .pos__barra-info { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 2px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .pos__barra-ico { position: relative; width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-accent) 15%, transparent); color: var(--ui-accent); }
  .pos__barra-ico svg { width: 21px; height: 21px; }
  .pos__barra-ico b { position: absolute; top: -6px; right: -6px; min-width: 21px; height: 21px; padding: 0 5px; display: grid; place-items: center; border-radius: 999px; background: var(--ui-primary); color: var(--ui-on-primary); font-size: 0.72rem; font-weight: 800; }
  .pos__barra-txt { min-width: 0; display: grid; line-height: 1.2; }
  .pos__barra-txt small { overflow: hidden; color: var(--ui-muted); font-size: 0.76rem; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
  .pos__barra-txt strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .pos__barra-venta :deep(.ff-ui-btn) { flex: none; min-width: 108px; min-height: 46px; }

  /* Las tablas se vuelven tarjetas */
  .pos__tabla-wrap { overflow: visible; border: 0; border-radius: 0; background: transparent; }
  .pos__tabla, .pos__tabla tbody { display: block; }
  .pos__tabla thead { display: none; }
  .pos__tabla tbody { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 14px; }
  .pos__tabla tr { min-width: 0; display: grid; align-content: start; gap: 14px 16px; padding: 16px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
  .pos__tabla td { min-width: 0; padding: 0; border: 0; }
  .pos__tabla td.acc { grid-column: 1 / -1; align-self: end; }
  .pos__acc :deep(.ff-ui-btn) { flex: 1; min-height: 44px; }
  .pos__tabla--inv tr { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: auto auto auto 1fr; }
  .pos__tabla--inv .prod, .pos__tabla--inv .exi { grid-column: 1 / -1; }
  .pos__tabla--inv .exi b { font-size: 2.1rem; text-align: left; }
  .pos__exi { grid-template-columns: auto minmax(0, 1fr); gap: 14px; }
  .pos__tabla--inv .num { text-align: left; }
  .pos__tabla--inv .num[data-label]::before { content: attr(data-label); display: block; color: var(--ui-muted); font-size: 0.76rem; font-weight: 500; }
  .pos__tabla--inv .num small { display: inline; margin-left: 6px; }
  .pos__tabla--inv .num small.sin { margin: 0; white-space: normal; }
  .pos__tabla--ventas tr { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: auto 1fr auto; }
  .pos__tabla--ventas .met { align-self: center; }
  .pos__tabla--ventas .art { grid-row: 2; grid-column: 1 / -1; }
  .pos__tabla--ventas .tot { align-self: center; font-family: var(--ff-font-heading); font-size: 1.45rem; font-weight: 600; }
}
@media (max-width: 640px) {
  .pos { padding: 18px 12px calc(32px + var(--ff-bottom-clear, 0px)); }
  .pos__wrap { gap: 16px; }
  .pos__apartados-btn { width: 100%; }
  .pos__tabs { width: 100%; }
  .pos__tabs :deep(.ff-ui-tabs__tab) { flex: 1 1 0; min-width: 0; height: 46px; padding: 0 4px; font-size: 0.76rem; line-height: 1.15; white-space: normal; }
  .pos__chips { flex-wrap: nowrap; margin: 0 -12px; padding: 2px 12px; overflow-x: auto; scrollbar-width: none; }
  .pos__chips::-webkit-scrollbar { display: none; }
  .pos__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .pos__prod-body { padding: 10px 10px 0; }
  .pos__prod-acc { padding: 10px; }
  .pos__precio { font-size: 1.3rem; }
  .pos__fila-buscar { grid-template-columns: minmax(0, 1fr); }
  .pos__ventas-acc :deep(.ff-ui-btn) { flex: 1; }
  .pos__exito-acc { flex: 1; }
  .pos__exito-acc :deep(.ff-ui-btn) { flex: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .pos__carrito, .pos__carrito.is-abierta, .pos__prod-img > :first-child, .pos-velo-enter-active, .pos-velo-leave-active, .pos-tab-enter-active, .pos-tab-leave-active { transition: none; }
  .pos__prod.is-pulso, .pos__en-carrito, .pos__barra-cuenta { animation: none; }
}
</style>
