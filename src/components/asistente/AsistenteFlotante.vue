<script setup lang="ts">
/** Fito, la mascota del asistente, suelto en la pantalla: se arrastra a donde estorbe menos y, si nadie le habla,
 * se entretiene solo (useOcioFito). No existe en pantalla si está apagado para el rol y la sede. */
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AsistenteMascota from './AsistenteMascota.vue';
import { arrastreFito, asistente, asistenteActivo, asistenteApi, cargarAsistente, elegirModoFito, EVENTO_SEDE_ASISTENTE, fito, modoFito, ocultarFito, type ModoFito, type OpcionRespuesta } from '@/composables/useAsistente';
import { useArrastrable } from '@/composables/useArrastrable';
import { useOcioFito } from '@/composables/useOcioFito';
import { prepararVoz } from '@/composables/useVozAsistente';
import { tx } from '@/composables/useUiLang';

const cargarPanel = () => import('./AsistentePanel.vue');
const AsistentePanel = defineAsyncComponent(cargarPanel);
const abierto = ref(false);
const mini = ref(false);
const avisos = ref<OpcionRespuesta[]>([]);
const vistos = ref(false);
const boton = ref<HTMLButtonElement | null>(null);

/* Moverlo y lo que hace solo */
const caja = ref<HTMLElement | null>(null);
const { dragging, style, onPointerDown, onPointerMove, onPointerUp, onKey, isRealClick } = useArrastrable(arrastreFito('.asis-flota'));
const { ocio, paso, duracion, parar, detenerse } = useOcioFito(caja, () => asistenteActivo.value && !abierto.value && !fito.oculto && !dragging.value);
const lugar = computed(() => ({ ...style.value, transform: paso.value && !dragging.value ? `translateX(${paso.value}px)` : undefined, transitionDuration: `${dragging.value ? 0 : duracion.value}ms` }));

const EVENTOS = ['sahwa:branch-changed', EVENTO_SEDE_ASISTENTE];
onMounted(() => {
  void cargarAsistente();
  EVENTOS.forEach((e) => window.addEventListener(e, cargarAsistente));
});
onUnmounted(() => EVENTOS.forEach((e) => window.removeEventListener(e, cargarAsistente)));

// Otro rol con la misma pestaña (cerrar sesión y entrar con otra cuenta).
const route = useRoute();
watch(() => route.meta?.allowedRole, () => { void cargarAsistente(); });

// Al cambiar de sede, rol o interruptor: avisos nuevos y conversación nueva (la anterior era de otra sucursal).
watch(() => (asistenteActivo.value ? `${asistente.estado!.rol}|${asistente.estado!.sede_id}|${asistente.estado!.puede.proactivos}` : ''), async (clave) => {
  avisos.value = [];
  vistos.value = false;
  if (!clave) { abierto.value = false; return; }
  if (!asistente.estado?.puede.proactivos) return;
  try {
    const r = await asistenteApi<{ avisos: OpcionRespuesta[] }>('/avisos');
    if (asistenteActivo.value) avisos.value = r.avisos ?? [];
  } catch { /* sin avisos */ }
}, { immediate: true });

async function abrir() {
  if (!isRealClick()) return;
  parar();
  mini.value = modoFito() === 'mini';
  if (mini.value && asistente.estado?.puede.voz) prepararVoz(); // dentro del toque: en pequeño contesta hablando
  await cargarPanel().catch(() => undefined); // con internet lento, Fito no desaparece mientras carga
  abierto.value = true;
  vistos.value = true;
}
function cambiarModo(modo: ModoFito, recordar: boolean) {
  mini.value = modo === 'mini';
  if (recordar) elegirModoFito(modo);
}

/* Quitarlo de la pantalla: se puede deshacer aquí o volver a mostrar en Configuración. */
const recienOculto = ref(false);
let reloj = 0;
function quitar() {
  ocultarFito(true);
  recienOculto.value = true;
  window.clearTimeout(reloj);
  reloj = window.setTimeout(() => { recienOculto.value = false; }, 8000);
}
function deshacer() {
  recienOculto.value = false;
  ocultarFito(false);
}
onUnmounted(() => window.clearTimeout(reloj));
function cerrar() { abierto.value = false; setTimeout(() => boton.value?.focus()); }
</script>

<template>
  <Teleport v-if="asistenteActivo" to="body">
    <div v-if="!fito.oculto" v-show="!abierto" ref="caja" class="asis-flota" :class="{ 'es-arrastre': dragging }" :style="lugar">
    <button
      ref="boton"
      type="button"
      class="asis-boton"
      :aria-label="avisos.length && !vistos ? tx(`Hablar con Fito, ${avisos.length} avisos`, `Talk to Fito, ${avisos.length} alerts`) : tx('Hablar con Fito', 'Talk to Fito')"
      :title="tx('Fito, tu asistente. Arrástralo para moverlo', 'Fito, your assistant. Drag to move')"
      @click="abrir"
      @pointerenter.once="cargarPanel"
      @pointerenter="detenerse"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @keydown="onKey"
    >
      <AsistenteMascota :ocio="dragging ? 'vuela' : ocio" />
      <span v-if="avisos.length && !vistos" class="asis-punto" aria-hidden="true">{{ avisos.length }}</span>
    </button>
    <button type="button" class="asis-quitar" :aria-label="tx('Quitar a Fito de la pantalla', 'Remove Fito from the screen')" :title="tx('Quitar', 'Remove')" @click="quitar">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
    </button>
    </div>
    <div v-if="recienOculto" class="asis-oculto" role="status">
      <p>{{ tx('Fito se ocultó. Lo encuentras en Configuración, Asistente.', "Fito is hidden. You'll find it in Settings, Assistant.") }}</p>
      <button type="button" @click="deshacer">{{ tx('Deshacer', 'Undo') }}</button>
    </div>
    <Transition name="asis-panel" :duration="240">
      <AsistentePanel v-if="abierto" :key="`${asistente.estado?.rol}|${asistente.estado?.sede_id}`" :avisos="avisos" :mini="mini" @cerrar="cerrar" @modo="cambiarModo" />
    </Transition>
  </Teleport>
</template>

<style scoped>
.asis-flota { position: fixed; right: 26px; bottom: 20px; z-index: var(--ff-z-help); width: 84px; transition: transform linear; }
.asis-quitar { position: absolute; top: -8px; left: -8px; display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: var(--ui-surface-2); color: var(--ui-label); box-shadow: 0 0 0 1px var(--ui-border-strong); cursor: pointer; }
.asis-quitar::after { content: ''; position: absolute; inset: -10px 0 0 -10px; } /* zona de toque hacia afuera, sin pisar a Fito */
.asis-quitar:hover { color: var(--ui-title); }
.asis-quitar:focus-visible, .asis-oculto button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.asis-quitar svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
.asis-oculto { position: fixed; right: 20px; bottom: 24px; z-index: var(--ff-z-help); display: flex; align-items: center; gap: 14px; max-width: min(380px, calc(100vw - 24px)); padding: 12px 10px 12px 18px; border-radius: 18px; background: linear-gradient(var(--ui-surface-2), var(--ui-surface-2)), var(--ui-bg); color: var(--ui-text); font-family: var(--ff-font-body); box-shadow: 0 0 0 1px var(--ui-border-strong), 0 18px 40px -12px rgba(0, 0, 0, .65); }
.asis-oculto p { margin: 0; font-size: .9rem; line-height: 1.4; }
.asis-oculto button { flex: none; min-height: 40px; padding: 0 12px; border: 0; border-radius: 99px; background: transparent; color: var(--ui-accent); font: 600 .9rem/1 var(--ff-font-body); cursor: pointer; }
.asis-boton { display: block; width: 100%; padding: 0; border: 0; border-radius: 26px; background: transparent; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.es-arrastre .asis-boton { cursor: grabbing; }
.es-arrastre .asis-quitar { opacity: 0; }
.asis-boton:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 3px; }
.asis-punto { position: absolute; top: -6px; right: -4px; display: grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 99px; background: var(--ui-accent); color: var(--ui-bg); font: 700 .75rem/1 var(--ff-font-body); }
/* Si el «?» está a la vista, el asistente va encima. */
:global(body:has(.help-fab) > .asis-flota) { bottom: 86px; }
/* Con una ventana que llenar, Fito sigue a la mano: en pantallas anchas cabe a un lado. */
@media (min-width: 1180px) { :global(body:has(:is(.modal-wrapper, .ff-ui-dialogo-capa) :is(input, select, textarea)) > .asis-flota) { z-index: var(--ff-z-guia); } }
@media (max-width: 900px) {
  .asis-flota { right: max(12px, env(safe-area-inset-right, 0px)); bottom: calc(var(--sh-bottom-h, 66px) + env(safe-area-inset-bottom, 0px) + 12px); width: 62px; }
  .asis-oculto { right: 12px; bottom: calc(var(--sh-bottom-h, 66px) + env(safe-area-inset-bottom, 0px) + 12px); }
  :global(body:has(.help-fab) > .asis-flota) { bottom: calc(var(--sh-bottom-h, 66px) + env(safe-area-inset-bottom, 0px) + 64px); }
}
.asis-panel-enter-active > :deep(*), .asis-panel-leave-active > :deep(*) { transform-origin: 100% 100%; transition: transform .24s ease, opacity .2s ease; }
.asis-panel-enter-from > :deep(*), .asis-panel-leave-to > :deep(*) { transform: translateY(24px) scale(.96); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .asis-flota, .asis-panel-enter-active > :deep(*), .asis-panel-leave-active > :deep(*) { transition: none; } }
</style>
