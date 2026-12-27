<script setup lang="ts">
/**
 * Encabezado de pantalla (todos los roles): icono del tema, ruta corta, título con una palabra resaltada,
 * descripción y acciones. En el celular queda en una sola fila: icono, título y el botón (solo su icono si es uno).
 *
 *   <FfEncabezado icono="pagos" :ruta="tx('Operaciones / Cobros', 'Operations / Payments')" :titulo="tx('Registrar', 'Register')"
 *     :acento="tx('pago', 'payment')" :detalle="tx('…', '…')">
 *     <FfButton>…</FfButton>
 *   </FfEncabezado>
 *
 * Ranura `buscar`: buscador a lo ancho en el celular y a la derecha en pantallas grandes. Ranura `junto`: distintivo
 * al lado del título (número de resultados, estado).
 */
import { ICONOS_ENCABEZADO, type IconoEncabezado } from './iconosEncabezado';

withDefaults(defineProps<{
  titulo: string;
  acento?: string;
  ruta?: string;
  detalle?: string;
  icono?: IconoEncabezado;
  /** La ruta se dibuja como botón de regreso y emite `volver`. */
  volver?: boolean;
  /** Etiqueta del título: h2 cuando la pantalla se abre dentro de una ventana. */
  nivel?: 'h1' | 'h2';
}>(), { acento: '', ruta: '', detalle: '', icono: undefined, volver: false, nivel: 'h1' });
const emit = defineEmits<{ volver: [] }>();
</script>

<template>
  <header class="ff-enc" :class="{ 'con-icono': icono }">
    <span v-if="icono" class="ff-enc__icono" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="ICONOS_ENCABEZADO[icono]" /></svg></span>
    <div class="ff-enc__textos">
      <button v-if="ruta && volver" type="button" class="ff-enc__volver" @click="emit('volver')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>{{ ruta }}
      </button>
      <p v-else-if="ruta" class="ff-enc__ruta">{{ ruta }}</p>
      <div class="ff-enc__titulo">
        <component :is="nivel" class="ff-keep ff-enc__h">{{ titulo }}<template v-if="acento">{{ ' ' }}<span>{{ acento }}</span></template></component>
        <slot name="junto" />
      </div>
      <p v-if="detalle" class="ff-enc__detalle">{{ detalle }}</p>
    </div>
    <div v-if="$slots.default" class="ff-enc__acciones"><slot /></div>
    <div v-if="$slots.buscar" class="ff-enc__buscar"><slot name="buscar" /></div>
  </header>
</template>

<style scoped>
.ff-enc { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 14px 18px; min-width: 0; }
/* Contenedores en bloque (no rejilla): el encabezado da su propio aire. */
:where(.ff-enc) { margin-bottom: 0; }
.ff-enc__icono { flex: none; display: grid; place-items: center; width: 56px; height: 56px; border-radius: 18px; background: linear-gradient(145deg, color-mix(in srgb, var(--ui-accent) 30%, var(--ui-surface)), color-mix(in srgb, var(--ui-primary) 26%, var(--ui-surface))); color: var(--ui-title); box-shadow: inset 0 1px 0 color-mix(in srgb, var(--ui-title) 22%, transparent), 0 10px 22px -14px color-mix(in srgb, var(--ui-primary) 80%, transparent); }
.ff-enc__icono svg { width: 27px; height: 27px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.ff-enc__textos { min-width: 0; flex: 1 1 280px; }
.ff-enc__ruta { margin: 0 0 3px; color: var(--ui-accent); font-size: 0.78rem; font-weight: 600; line-height: 1.3; }
.ff-enc__volver { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; margin: 0 0 4px; padding: 0; border: 0; background: transparent; color: var(--ui-accent); font-size: 0.82rem; font-weight: 600; cursor: pointer; }
.ff-enc__volver svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2.1; stroke-linecap: round; stroke-linejoin: round; transition: transform var(--ui-dur) var(--ui-ease); }
.ff-enc__volver:hover svg { transform: translateX(-3px); }
.ff-enc__volver:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 3px; border-radius: 4px; }
.ff-enc__titulo { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; min-width: 0; }
.ff-enc .ff-enc__h { min-width: 0; margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(1.6rem, 1.2rem + 1.4vw, 2.3rem); font-weight: 600; line-height: 1.1; letter-spacing: 0.01em; text-transform: uppercase; overflow-wrap: break-word; text-wrap: balance; }
.ff-enc .ff-enc__h span { color: var(--ui-accent); }
.ff-enc__detalle { max-width: 68ch; margin: 5px 0 0; color: var(--ui-muted); font-size: var(--ui-fs-body); line-height: 1.45; text-wrap: pretty; }
.ff-enc__acciones { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.ff-enc__buscar { flex: 0 1 340px; min-width: 0; }

@media (max-width: 760px) {
  .ff-enc__buscar { flex: 1 1 100%; }
}
@media (max-width: 640px) {
  .ff-enc { flex-wrap: nowrap; gap: 12px; }
  .ff-enc:has(> .ff-enc__buscar), .ff-enc:has(> .ff-enc__acciones > :nth-child(2)), .ff-enc:has(> .ff-enc__acciones > :not(.ff-ui-btn)) { flex-wrap: wrap; }
  .ff-enc__icono { width: 44px; height: 44px; border-radius: 14px; }
  .ff-enc__icono svg { width: 22px; height: 22px; }
  .ff-enc__textos { flex: 1 1 0; }
  .ff-enc__ruta { display: none; }
  .ff-enc__volver { margin: 0; min-height: 28px; font-size: 0.78rem; }
  .ff-enc .ff-enc__h { font-size: 1.4rem; line-height: 1.15; }
  .ff-enc__detalle { margin-top: 2px; font-size: 0.8rem; line-height: 1.35; }
  .ff-enc__titulo { gap: 4px 10px; }
  /* Varios botones: fila completa debajo, repartida por igual. */
  .ff-enc__acciones:has(> :nth-child(2)), .ff-enc__acciones:has(> :not(.ff-ui-btn)) { flex: 1 1 100%; gap: 8px; }
  .ff-enc__acciones:has(> :nth-child(2)) > :deep(.ff-ui-btn) { flex: 1 1 0; padding-inline: 10px; }
  /* Un solo botón: cuadro con su icono, en la misma fila del título. El texto sigue ahí para lectores de pantalla. */
  .ff-enc__acciones > :deep(.ff-ui-btn:only-child:has(> svg)) { width: 46px; min-width: 46px; height: 46px; padding: 0; border-radius: 14px; }
  .ff-enc__acciones > :deep(.ff-ui-btn:only-child:has(> svg) .ff-ui-btn__texto) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .ff-enc__acciones > :deep(.ff-ui-btn:only-child > svg) { width: 21px; height: 21px; }
}
</style>
