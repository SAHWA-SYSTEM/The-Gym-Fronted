<script setup lang="ts">
/**
 * Shell común de bitácoras y reportes de SAHWA:
 *  - Cabecera unificada con exportación .xlsx (formato de tabla real) y acciones extra.
 *  - Tarjetas KPI superiores en grid responsive (min-w-0).
 *  - Una barra con el periodo (opcional), el buscador y los filtros.
 *  - Estados estandarizados (cargando, error con reintento, vacío) mediante EstadoVista.
 *  - Reglas globales para tablas responsive con white-space: nowrap en acciones y badges.
 */
import FfResumen, { type DatoResumen } from '@/components/ui/FfResumen.vue';
import { computed, ref, shallowRef } from 'vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import type { IconoEncabezado } from '@/components/ui/iconosEncabezado';
import FfButton from '@/components/ui/FfButton.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import { tx } from '@/composables/useUiLang';
import { emitirNotificacion } from '@/utils/notificacionesBus';
import { textoSeguro } from '@/utils/erroresApi';
import {
  exportarBitacoraExcel,
  puedeExportarBitacora,
  type HojaBitacora,
} from '@/utils/exportarBitacoras';

export interface BitacoraKpi {
  etiqueta: string;
  valor: string | number;
  detalle?: string;
  tono?: 'default' | 'accent' | 'ok' | 'warn' | 'danger' | 'info';
  /** Tendencia opcional frente al periodo anterior; se muestra como badge con flecha. */
  tendencia?: { direccion: 'sube' | 'baja' | 'igual'; texto?: string };
}

const props = withDefaults(defineProps<{
  titulo: string;
  subtitulo?: string;
  eyebrow?: string;
  icono?: IconoEncabezado;
  kpis?: readonly BitacoraKpi[];
  hojaExcel?: HojaBitacora;
  sedeId?: number | null;
  cargando?: boolean;
  error?: string;
  vacio?: boolean;
  tituloVacio?: string;
  detalleVacio?: string;
}>(), {
  subtitulo: '',
  eyebrow: '',
  icono: 'grafica',
  kpis: () => [],
  hojaExcel: undefined,
  sedeId: null,
  cargando: false,
  error: '',
  vacio: false,
  tituloVacio: '',
  detalleVacio: '',
});

const emit = defineEmits<{
  reintentar: [];
  exportado: [archivo: string];
}>();

const TONOS = { ok: 'ok', warn: 'aviso', danger: 'peligro', accent: 'acento' } as const;
const datos = computed<DatoResumen[]>(() => props.kpis.map((k) => ({
  etiqueta: k.etiqueta,
  valor: k.valor,
  nota: [k.detalle, k.tendencia?.texto].filter(Boolean).join(' · ') || undefined,
  // El color avisa solo cuando hay algo que atender: un cero no se pinta.
  tono: k.tono && k.tono in TONOS && /[1-9]/.test(String(k.valor)) ? TONOS[k.tono as keyof typeof TONOS] : undefined,
})));

const filtrosRef = ref<HTMLElement | null>(null);
const filtrosAbiertos = shallowRef(false);
const filtrosPuestos = shallowRef(0);
/** Cuenta los filtros que no están en su primera opción, para que uno guardado no pase desapercibido. */
function contarFiltros() {
  const caja = filtrosRef.value;
  filtrosPuestos.value = caja
    ? [...caja.querySelectorAll('select')].filter((s) => s.selectedIndex > 0).length + [...caja.querySelectorAll<HTMLInputElement>('input[type="date"], input[type="month"]')].filter((i) => i.value).length
    : 0;
}
function alternarFiltros() {
  contarFiltros();
  filtrosAbiertos.value = !filtrosAbiertos.value;
}

const exportando = shallowRef(false);
const mostrarExcel = computed(() => Boolean(props.hojaExcel && puedeExportarBitacora(props.hojaExcel)));

async function descargarExcel() {
  if (!props.hojaExcel || exportando.value) return;
  exportando.value = true;
  try {
    const archivo = await exportarBitacoraExcel({ sedeId: props.sedeId, hoja: props.hojaExcel });
    emit('exportado', archivo);
    emitirNotificacion(tx(`Excel descargado (${archivo}).`, `Excel downloaded (${archivo}).`), 'success');
  } catch (e) {
    emitirNotificacion(textoSeguro(e, tx('No se pudo exportar el archivo .xlsx.', 'Could not export the .xlsx file.')), 'error');
  } finally {
    exportando.value = false;
  }
}
</script>

<template>
  <main class="main-content ff-log ff-bsh">
    <div class="ff-bsh__wrap">
      <FfEncabezado :icono="icono" :ruta="eyebrow" :titulo="titulo" :detalle="subtitulo">
        <template v-if="$slots['acciones-cabecera'] || mostrarExcel" #default>
          <slot name="acciones-cabecera" />
          <FfButton
            v-if="mostrarExcel"
            variante="secundario"
            tamano="sm"
            :cargando="exportando"
            :texto-cargando="tx('Exportando…', 'Exporting…')"
            @click="descargarExcel"
          >
            <template #icono>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <path d="M12 18v-6" />
                <path d="m9 15 3 3 3-3" />
              </svg>
            </template>
            {{ tx('Exportar .xlsx', 'Export .xlsx') }}
          </FfButton>
        </template>
      </FfEncabezado>

      <FfResumen v-if="kpis.length" :datos="datos" class="ff-bsh__kpis" :aria-label="tx('Indicadores clave', 'Key metrics')" />

      <slot name="resumen" />

      <!-- Periodo a la izquierda y buscador con filtros a la derecha: una sola barra, sin cajas a todo lo ancho. -->
      <div v-if="$slots.filtros || $slots.subbarra" class="ff-bsh__barra">
        <div v-if="$slots.subbarra" class="ff-bsh__subbarra">
          <slot name="subbarra" />
        </div>
        <section
          v-if="$slots.filtros"
          ref="filtrosRef"
          class="ff-bsh__filtros"
          :class="{ abiertos: filtrosAbiertos }"
          :aria-label="tx('Filtros', 'Filters')"
          @change="contarFiltros"
        >
          <!-- Solo en el teléfono: los selectores se guardan aquí para que la lista quede a la vista. -->
          <button type="button" class="ff-bsh__abrir" :aria-expanded="filtrosAbiertos" @click="alternarFiltros">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" /></svg>
            {{ filtrosAbiertos ? tx('Ocultar filtros', 'Hide filters') : tx('Filtros', 'Filters') }}
            <b v-if="filtrosPuestos && !filtrosAbiertos">{{ filtrosPuestos }}</b>
          </button>
          <slot name="filtros" />
        </section>
      </div>

      <section class="ff-bsh__cuerpo">
        <div v-if="cargando" class="ff-bsh__estado">
          <EstadoVista estado="cargando" />
        </div>
        <div v-else-if="error" class="ff-bsh__estado">
          <EstadoVista estado="error" :detalle="error" @reintentar="emit('reintentar')" />
        </div>
        <div v-else-if="vacio" class="ff-bsh__estado">
          <EstadoVista
            estado="vacio"
            :titulo="tituloVacio || tx('Sin registros para mostrar.', 'No records to display.')"
            :detalle="detalleVacio"
          >
            <slot name="vacio-acciones" />
          </EstadoVista>
        </div>
        <slot v-else />
      </section>
    </div>
  </main>
</template>

<style scoped>
/* Doble clase a propósito: las bitácoras conservan reglas heredadas `.main-content { padding: … 30px }` y, como
   este <main> es la raíz del componente, recibe también el scope del padre y esas reglas pisaban el espacio
   reservado para la barra inferior. Así el shell siempre manda en el padding. */
.ff-bsh.ff-bsh {
  width: 100%;
  max-width: none;
  min-width: 0;
  margin: 0;
  padding: 24px clamp(14px, 3vw, 36px) calc(40px + var(--ff-bottom-clear, 0px));
  color: var(--ui-text);
  font-family: var(--ff-font-body);
}
.ff-bsh__wrap {
  max-width: 1360px;
  margin: 0 auto;
  display: grid;
  /* minmax(0, 1fr): sin esto la columna implícita crece al ancho mínimo del contenido y las tarjetas
     móviles (calendarios, correos largos) se salen por la derecha. */
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  min-width: 0;
}

@keyframes ff-bsh-entra {
  from { opacity: 0; transform: translateY(10px) scale(0.98); }
  to { opacity: 1; transform: none; }
}

.ff-bsh__cuerpo {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.ff-bsh__estado {
  border: 1px dashed color-mix(in srgb, var(--ui-accent) 28%, var(--ui-border));
  border-radius: var(--ui-radius-lg, 16px);
  background:
    radial-gradient(60% 80% at 50% 0%, color-mix(in srgb, var(--ui-accent) 9%, transparent), transparent 70%),
    var(--ui-surface);
  animation: ff-bsh-entra 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

/* Reglas compartidas de tablas responsive con nowrap en acciones y badges */
.ff-bsh__cuerpo :deep(.table-container) {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-lg, 16px);
  background: var(--ui-surface);
}
.ff-bsh__cuerpo :deep(table th) {
  white-space: nowrap;
}
.ff-bsh__cuerpo :deep(.table-container thead th) {
  background: linear-gradient(180deg, color-mix(in srgb, var(--ui-title) 6%, var(--ui-surface)), var(--ui-surface));
  box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--ui-accent) 28%, var(--ui-border));
  color: var(--ui-muted);
  letter-spacing: 0.06em;
}
.ff-bsh__cuerpo :deep(.table-container tbody tr) { transition: background-color 0.16s ease; }
.ff-bsh__cuerpo :deep(.table-container tbody tr:hover) { background: color-mix(in srgb, var(--ui-accent) 5%, transparent); }
.ff-bsh__cuerpo :deep(.status-badge),
.ff-bsh__cuerpo :deep(.status-badge2),
.ff-bsh__cuerpo :deep(.type-chip),
.ff-bsh__cuerpo :deep(.plan-pill),
.ff-bsh__cuerpo :deep(.method-badge),
.ff-bsh__cuerpo :deep(.ff-badge),
.ff-bsh__cuerpo :deep(.actions-cell),
.ff-bsh__cuerpo :deep(.actions-col),
.ff-bsh__cuerpo :deep(td.actions-cell),
.ff-bsh__cuerpo :deep(td.nowrap) {
  white-space: nowrap;
}
/* Tablet: las tarjetas de las bitácoras (.mobile-only > .user-card) van en 2 columnas en lugar de una tira
   de tarjetas anchas con mucho espacio vacío. */
@media (min-width: 641px) and (max-width: 900px) {
  .ff-bsh__cuerpo :deep(.mobile-only) {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    align-items: start;
  }
  .ff-bsh__cuerpo :deep(.mobile-only > *) { min-width: 0; margin-bottom: 0; }
  .ff-bsh__cuerpo :deep(.mobile-only > :not(.user-card)) { grid-column: 1 / -1; }
}
@media (max-width: 640px) {
  .ff-bsh.ff-bsh {
    padding: 14px 12px calc(32px + var(--ff-bottom-clear, 0px));
  }
}
@media (prefers-reduced-motion: reduce) {
  .ff-bsh__estado { animation: none; transition: none; }
}
</style>
<style scoped src="./bitacora-lista.css"></style>
