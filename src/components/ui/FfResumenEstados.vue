<script setup lang="ts" generic="T extends string">
/**
 * Franja de resumen (Pagos, Punto de venta…): una cifra principal, una barra proporcional y un botón por grupo
 * que filtra la lista de abajo. Volver a tocar el grupo elegido quita el filtro ('').
 *
 *   <FfResumenEstados v-model="filtro" numero="5" titulo="socios por cobrar" detalle="de 12 en esta sede"
 *     :todos="{ texto: 'Todos', valor: '12' }"
 *     :segmentos="[{ id: 'bajo', texto: 'Stock bajo', valor: '2', peso: 2, tono: 'var(--ui-warning)' }]" etiqueta="Filtrar por estado" />
 */
import { computed } from 'vue';

const props = withDefaults(defineProps<{
  modelValue?: T | '';
  numero: string;
  titulo: string;
  detalle?: string;
  /** Nombre accesible del grupo de filtros. */
  etiqueta: string;
  todos?: { texto: string; valor: string; nota?: string } | null;
  /** `peso`: tamaño en la barra (0 no se dibuja). `tono`: token de color del tema. */
  segmentos: Array<{ id: T; texto: string; valor: string; peso: number; tono: string; nota?: string }>;
  /** Solo informa: los grupos no filtran. */
  soloLectura?: boolean;
  /** Tono de la cifra principal (por defecto, el del título). */
  tono?: string;
}>(), { modelValue: '', detalle: '', todos: null, soloLectura: false, tono: '' });
const emit = defineEmits<{ 'update:modelValue': [id: T | ''] }>();

const barra = computed(() => props.segmentos.filter((s) => s.peso > 0));
const elegir = (id: T) => emit('update:modelValue', props.modelValue === id ? '' : id);
</script>

<template>
  <section class="ff-res" :aria-label="`${numero} ${titulo}`" :style="{ '--tono-cifra': tono || undefined, '--cols': segmentos.length, '--cols-movil': segmentos.length % 3 === 0 || segmentos.length > 4 ? 3 : 2 }">
    <p class="ff-res__cifra">
      <strong>{{ numero }}</strong>
      <span>{{ titulo }}<small v-if="detalle">{{ detalle }}</small></span>
    </p>
    <div class="ff-res__cuerpo">
      <div class="ff-res__barra" :class="{ vacia: !barra.length }" aria-hidden="true">
        <i v-for="s in barra" :key="s.id" :class="{ tenue: modelValue && modelValue !== s.id }" :style="{ '--tono': s.tono, flexGrow: s.peso }"></i>
      </div>
      <div class="ff-res__grupos" :role="soloLectura ? undefined : 'group'" :aria-label="soloLectura ? undefined : etiqueta">
        <button v-if="todos && !soloLectura" type="button" class="ff-res__grupo ff-res__todos" :class="{ activo: !modelValue }" :aria-pressed="!modelValue" @click="emit('update:modelValue', '')">
          <b>{{ todos.valor }}</b><span>{{ todos.texto }}</span><small v-if="todos.nota">{{ todos.nota }}</small>
        </button>
        <component
          :is="soloLectura ? 'div' : 'button'"
          v-for="s in segmentos"
          :key="s.id"
          :type="soloLectura ? undefined : 'button'"
          class="ff-res__grupo"
          :class="{ activo: modelValue === s.id, fijo: soloLectura }"
          :style="{ '--tono': s.tono }"
          :aria-pressed="soloLectura ? undefined : modelValue === s.id"
          @click="soloLectura ? undefined : elegir(s.id)"
        >
          <b>{{ s.valor }}</b><span><i aria-hidden="true"></i>{{ s.texto }}</span><small v-if="s.nota">{{ s.nota }}</small>
        </component>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ff-res { min-width: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 16px 32px; padding: 22px 24px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: linear-gradient(105deg, color-mix(in srgb, var(--ui-primary) 20%, var(--ui-surface)), var(--ui-surface) 46%); }
.ff-res__cifra { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin: 0; }
.ff-res__cifra strong { color: var(--tono-cifra, var(--ui-title)); font-family: var(--ff-font-heading); font-size: clamp(2.8rem, 2.2rem + 1.8vw, 4rem); font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.ff-res__cifra span { color: var(--ui-title); font-size: 0.95rem; font-weight: 600; line-height: 1.3; }
.ff-res__cifra small { display: block; color: var(--ui-muted); font-size: 0.8rem; font-weight: 500; }
.ff-res__cuerpo { min-width: 0; display: grid; gap: 12px; }
.ff-res__barra { display: flex; gap: 3px; height: 12px; }
.ff-res__barra.vacia { border-radius: 6px; background: color-mix(in srgb, var(--ui-text) 9%, transparent); }
.ff-res__barra i { flex: 1 1 0; min-width: 6px; border-radius: 3px; background: var(--tono); transition: opacity var(--ui-dur) var(--ui-ease); }
.ff-res__barra i:first-child { border-radius: 6px 3px 3px 6px; }
.ff-res__barra i:last-child { border-radius: 3px 6px 6px 3px; }
.ff-res__barra i:only-child { border-radius: 6px; }
.ff-res__barra i.tenue { opacity: 0.25; }
.ff-res__grupos { display: flex; flex-wrap: wrap; gap: 6px; }
.ff-res__grupo { flex: 1 1 112px; min-width: 0; min-height: 56px; display: grid; justify-items: start; align-content: start; gap: 2px; padding: 8px 12px; border: 1px solid transparent; border-radius: var(--ui-radius); background: transparent; color: var(--ui-text); font: inherit; text-align: left; transition: background-color var(--ui-dur) var(--ui-ease), border-color var(--ui-dur) var(--ui-ease); }
button.ff-res__grupo { cursor: pointer; }
.ff-res__grupo b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.35rem; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.ff-res__grupo span { display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600; white-space: nowrap; }
.ff-res__grupo small { color: var(--ui-muted); font-size: 0.74rem; }
.ff-res__grupo i { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--tono); }
button.ff-res__grupo:hover { background: color-mix(in srgb, var(--ui-text) 7%, transparent); }
button.ff-res__grupo.activo { border-color: color-mix(in srgb, var(--tono, var(--ui-accent)) 60%, transparent); background: color-mix(in srgb, var(--tono, var(--ui-accent)) 13%, transparent); }
button.ff-res__grupo:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ff-res__grupo.fijo { padding-inline: 0; }

@media (max-width: 860px) {
  .ff-res { grid-template-columns: minmax(0, 1fr); }
  .ff-res__grupos { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); }
  .ff-res__grupo { padding: 8px; }
  .ff-res__todos { grid-column: 1 / -1; min-height: 44px; grid-auto-flow: column; justify-content: start; align-content: center; align-items: baseline; gap: 8px; padding: 8px 12px; }
}
@media (max-width: 640px) {
  .ff-res { padding: 16px; }
  .ff-res__grupos { grid-template-columns: repeat(var(--cols-movil), minmax(0, 1fr)); }
  .ff-res__grupo b { font-size: 1.2rem; }
  .ff-res__grupo span { font-size: 0.72rem; white-space: normal; line-height: 1.25; }
}
</style>
