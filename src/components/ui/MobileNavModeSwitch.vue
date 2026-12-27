<script setup lang="ts">
// Selector «Barra inferior / Menú lateral» del menú móvil. Se usa en Configuración
// (GYM y Member) y dentro del propio menú móvil. Guarda al instante en localStorage.
import { computed } from 'vue';
import { tx } from '@/composables/useUiLang';
import { useMobileNavPrefs, type MobileNavMode, type MobileNavScope } from '@/composables/useMobileNavPrefs';

const props = withDefaults(defineProps<{
  scope: MobileNavScope | string;
  /** Idioma forzado (p. ej. el que se está editando en Configuración). */
  lang?: 'es' | 'en' | string;
  compact?: boolean;
}>(), { lang: '', compact: false });

const emit = defineEmits<{ changed: [mode: MobileNavMode] }>();

const prefs = useMobileNavPrefs(props.scope);
const l = (es: string, en: string) => (props.lang === 'en' ? en : props.lang === 'es' ? es : tx(es, en));

const options = computed(() => [
  { value: 'bottom' as const, label: l('Barra inferior', 'Bottom bar') },
  { value: 'drawer' as const, label: l('Menú lateral', 'Side menu') },
]);

const choose = (value: MobileNavMode) => {
  if (prefs.mode.value === value) return;
  prefs.setMode(value);
  emit('changed', value);
};
</script>

<template>
  <div
    class="mnm"
    :class="{ 'is-compact': compact }"
    role="radiogroup"
    :aria-label="l('Modo del menú móvil', 'Mobile menu mode')"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="radio"
      class="mnm-opt"
      :class="{ 'is-on': prefs.mode.value === opt.value }"
      :aria-checked="prefs.mode.value === opt.value"
      @click="choose(opt.value)"
    >
      <svg v-if="opt.value === 'bottom'" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
        <path d="M5 16.5h14M9 19h.01M12 19h.01M15 19h.01" />
      </svg>
      <svg v-else viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
        <path d="M11 2.5v19M7.5 7h1.5M7.5 10h1.5M7.5 13h1.5" />
      </svg>
      <span>{{ opt.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.mnm {
  --mnm-accent: var(--color-highlight, #d4d4d4);
  --mnm-title: var(--color-titulos, #ffffff);
  --mnm-text: var(--color-texto-general, #bdbdbd);
  display: inline-grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  width: min(100%, 320px);
  padding: 4px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.04);
}
.mnm.is-compact { width: 100%; }
.mnm-opt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-width: 0;
  min-height: 40px;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: color-mix(in srgb, var(--mnm-text) 80%, transparent);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
  -webkit-tap-highlight-color: transparent;
}
.mnm-opt span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mnm-opt svg {
  flex: none;
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.mnm-opt:hover { color: var(--mnm-title); }
.mnm-opt.is-on {
  border-color: color-mix(in srgb, var(--mnm-accent) 45%, transparent);
  background: color-mix(in srgb, var(--mnm-accent) 15%, transparent);
  color: var(--mnm-title);
}
.mnm-opt.is-on svg { color: var(--mnm-accent); }
.mnm-opt:focus-visible { outline: 2px solid var(--mnm-accent); outline-offset: 1px; }
</style>
