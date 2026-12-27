<script setup lang="ts">
/**
 * Diálogo base (todos los roles): capa sobre el body, panel con encabezado, cuerpo desplazable y pie opcional.
 * Cierra con Escape, con la "×" y al tocar fuera (si no está ocupado). Solo tokens --ui-* y la escala z-index.
 *
 *   <FfDialogo :titulo="tx('Credencial', 'Badge')" :subtitulo="nombre" ancho="md" @cerrar="abierto = false">
 *     …contenido…
 *     <template #pie><FfButton @click="guardar">Guardar</FfButton></template>
 *   </FfDialogo>
 */
import { onMounted, onUnmounted, ref, useId } from 'vue';
import { tx } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{
  titulo: string;
  subtitulo?: string;
  ancho?: 'sm' | 'md' | 'lg';
  /** Bloquea cerrar (p. ej. mientras se guarda). */
  ocupado?: boolean;
}>(), { subtitulo: '', ancho: 'md', ocupado: false });

const emit = defineEmits<{ cerrar: [] }>();
const panel = ref<HTMLElement | null>(null);
const idTitulo = `ff-dialogo-${useId()}`;
let foco: Element | null = null;

const ENFOCABLES = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const cerrar = () => {
  if (!props.ocupado) emit('cerrar');
};
const esElSuperior = (): boolean => {
  const abiertos = document.querySelectorAll('.ff-ui-dialogo');
  return abiertos.length === 0 || abiertos[abiertos.length - 1] === panel.value;
};
const tecla = (e: KeyboardEvent) => {
  if (!esElSuperior()) return;
  if (e.key === 'Escape') {
    e.stopPropagation();
    cerrar();
    return;
  }
  if (e.key === 'Tab' && panel.value) {
    const lista = Array.from(panel.value.querySelectorAll<HTMLElement>(ENFOCABLES)).filter((el) => el.offsetParent !== null);
    if (!lista.length) {
      e.preventDefault();
      panel.value.focus();
      return;
    }
    const primero = lista[0]!;
    const ultimo = lista[lista.length - 1]!;
    if (e.shiftKey && (document.activeElement === primero || document.activeElement === panel.value)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  }
};

onMounted(() => {
  foco = document.activeElement;
  document.addEventListener('keydown', tecla);
  panel.value?.focus();
});
onUnmounted(() => {
  document.removeEventListener('keydown', tecla);
  if (foco instanceof HTMLElement) foco.focus();
});
</script>

<template>
  <Teleport to="body">
    <div class="ff-ui-dialogo-capa ff-lock" @click.self="cerrar">
      <section
        ref="panel"
        class="ff-ui-dialogo"
        :class="`ff-ui-dialogo--${ancho}`"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="idTitulo"
        tabindex="-1"
      >
        <header class="ff-ui-dialogo__cabecera">
          <div class="ff-ui-dialogo__titulos">
            <h2 :id="idTitulo">{{ titulo }}</h2>
            <p v-if="subtitulo">{{ subtitulo }}</p>
          </div>
          <button type="button" class="ff-ui-dialogo__cerrar" :aria-label="tx('Cerrar', 'Close')" :disabled="ocupado" @click="cerrar">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>
        <div class="ff-ui-dialogo__cuerpo"><slot /></div>
        <footer v-if="$slots.pie" class="ff-ui-dialogo__pie"><slot name="pie" /></footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.ff-ui-dialogo-capa {
  position: fixed;
  inset: 0;
  z-index: var(--ff-z-dialog);
  display: grid;
  place-items: center;
  padding: max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
  background: rgba(0, 0, 0, 0.72);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  animation: ff-dialogo-fondo var(--ff-dur-base, 220ms) ease both;
}
.ff-ui-dialogo {
  width: 100%;
  max-height: min(92dvh, 900px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-surface);
  color: var(--ui-text);
  box-shadow: 0 30px 70px rgba(0, 0, 0, 0.5);
  outline: none;
  animation: ff-dialogo-entra var(--ff-dur-base, 220ms) var(--ff-ease-out, ease) both;
}
.ff-ui-dialogo--sm { max-width: 420px; }
.ff-ui-dialogo--md { max-width: 560px; }
.ff-ui-dialogo--lg { max-width: 820px; }
.ff-ui-dialogo__cabecera {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--ui-border);
}
.ff-ui-dialogo__titulos { flex: 1; min-width: 0; }
.ff-ui-dialogo__titulos h2 {
  margin: 0;
  color: var(--ui-title);
  font-family: var(--ff-font-heading);
  font-size: var(--ui-fs-section);
  font-weight: 500;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}
.ff-ui-dialogo__titulos p { margin: 4px 0 0; color: var(--ui-muted); font-size: var(--ui-fs-small); }
.ff-ui-dialogo__cerrar {
  width: 36px;
  height: 36px;
  flex: none;
  display: grid;
  place-items: center;
  border: 1px solid var(--ui-border);
  border-radius: 10px;
  background: transparent;
  color: var(--ui-muted);
  cursor: pointer;
}
.ff-ui-dialogo__cerrar:hover:not(:disabled) { color: var(--ui-text); border-color: var(--ui-border-strong); }
.ff-ui-dialogo__cerrar:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ff-ui-dialogo__cerrar svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.ff-ui-dialogo__cuerpo { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 20px; }
.ff-ui-dialogo__pie {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid var(--ui-border);
  background: var(--ui-surface-2);
}
@keyframes ff-dialogo-fondo { from { opacity: 0; } }
@keyframes ff-dialogo-entra { from { opacity: 0; transform: translateY(10px) scale(0.98); } }
@media (max-width: 560px) {
  .ff-ui-dialogo-capa { place-items: end center; padding: 0; }
  .ff-ui-dialogo { max-height: 94dvh; border-radius: var(--ui-radius-lg) var(--ui-radius-lg) 0 0; padding-bottom: env(safe-area-inset-bottom); }
}
</style>
