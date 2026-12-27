<script setup lang="ts" generic="T extends string">
/**
 * Pestañas segmentadas base (POS, Agenda, Pagos, Reportes…). Accesibles: role="tablist", tabindex móvil y
 * teclas ← → Inicio Fin. Solo tokens --ui-* del tema.
 *
 *   <FfTabs v-model="pestana" :etiqueta="tx('Secciones', 'Sections')"
 *     :pestanas="[{ valor: 'vender', texto: 'Vender' }, { valor: 'inventario', texto: 'Inventario', oculta: !esGerencia }]" />
 *
 * Si las pestañas controlan paneles, pasa `idPanel` y usa en cada panel
 * role="tabpanel" :id="`${idPanel}-${valor}`" :aria-labelledby="`${idPanel}-${valor}-tab`".
 */
import { computed, nextTick, ref } from 'vue';

const props = withDefaults(defineProps<{
  modelValue: T;
  /** `icono`: clase de ícono de Bootstrap Icons (p. ej. 'bi-people'), decorativo. */
  pestanas: Array<{ valor: T; texto: string; oculta?: boolean; insignia?: string | number; icono?: string }>;
  /** Nombre accesible del grupo de pestañas. */
  etiqueta: string;
  /** Prefijo de ids para enlazar con los paneles (opcional). */
  idPanel?: string;
  /** Ocupa todo el ancho (cada pestaña se reparte el espacio). */
  bloque?: boolean;
}>(), { idPanel: '', bloque: false });

const emit = defineEmits<{ 'update:modelValue': [valor: T]; cambio: [valor: T] }>();

const visibles = computed(() => props.pestanas.filter((p) => !p.oculta));
const raiz = ref<HTMLElement | null>(null);

function elegir(valor: T) {
  if (valor === props.modelValue) return;
  emit('update:modelValue', valor);
  emit('cambio', valor);
}

async function teclado(ev: KeyboardEvent, indice: number) {
  const total = visibles.value.length;
  let destino = -1;
  if (ev.key === 'ArrowRight') destino = (indice + 1) % total;
  else if (ev.key === 'ArrowLeft') destino = (indice - 1 + total) % total;
  else if (ev.key === 'Home') destino = 0;
  else if (ev.key === 'End') destino = total - 1;
  if (destino < 0) return;
  ev.preventDefault();
  elegir(visibles.value[destino]!.valor);
  await nextTick();
  raiz.value?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[destino]?.focus();
}
</script>

<template>
  <div ref="raiz" class="ff-ui-tabs" :class="{ 'ff-ui-tabs--bloque': bloque }" role="tablist" :aria-label="etiqueta">
    <button
      v-for="(p, i) in visibles"
      :id="idPanel ? `${idPanel}-${p.valor}-tab` : undefined"
      :key="p.valor"
      type="button"
      role="tab"
      class="ff-ui-tabs__tab"
      :class="{ 'is-activa': p.valor === modelValue }"
      :aria-selected="p.valor === modelValue"
      :aria-controls="idPanel ? `${idPanel}-${p.valor}` : undefined"
      :tabindex="p.valor === modelValue ? 0 : -1"
      @click="elegir(p.valor)"
      @keydown="teclado($event, i)"
    >
      <i v-if="p.icono" class="bi" :class="p.icono" aria-hidden="true"></i>
      {{ p.texto }}
      <span v-if="p.insignia !== undefined && p.insignia !== ''" class="ff-ui-tabs__insignia">{{ p.insignia }}</span>
    </button>
  </div>
</template>

<style scoped>
.ff-ui-tabs {
  display: inline-flex;
  max-width: 100%;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--ui-border-strong);
  border-radius: calc(var(--ui-radius) + 4px);
  background: var(--ui-input);
  overflow-x: auto;
  scrollbar-width: none;
}
.ff-ui-tabs::-webkit-scrollbar { display: none; }
.ff-ui-tabs--bloque { display: flex; width: 100%; }
.ff-ui-tabs__tab {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--ui-radius);
  background: transparent;
  color: var(--ui-muted);
  font-family: var(--ff-font-body);
  font-size: 0.84rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease);
}
.ff-ui-tabs--bloque .ff-ui-tabs__tab { flex: 1; padding: 0 10px; }
.ff-ui-tabs__tab:hover:not(.is-activa) { color: var(--ui-title); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.ff-ui-tabs__tab.is-activa { background: var(--ui-primary); color: var(--ui-on-primary); }
.ff-ui-tabs__tab:focus-visible { outline: none; box-shadow: var(--ui-ring); }
.ff-ui-tabs__insignia {
  min-width: 20px; height: 20px; padding: 0 6px; display: inline-grid; place-items: center; border-radius: 999px;
  background: color-mix(in srgb, currentColor 16%, transparent); font-size: 0.7rem; font-weight: 800;
}
</style>
