<script setup lang="ts">
// Selector de «Temas y Combinaciones Rápidas», idéntico en la Configuración de todos los roles.
// No guarda nada por sí mismo: emite `apply(id)` / `reset()` y cada Configuración conserva su
// guardado actual (endpoint de preferencias del gimnasio o configuración del Member).
import { traducir } from '@/i18n/traducir';
import { computed, ref } from 'vue';
import {
  THEME_CATEGORIES,
  THEME_PRESETS,
  findThemeId,
  type ThemeCategory,
  type ThemeColors,
} from '@/theme/themePresets';

const props = withDefaults(defineProps<{
  colors: Partial<ThemeColors> | null;
  lang?: string;
  busy?: boolean;
}>(), { lang: 'es', busy: false });

const emit = defineEmits<{ (e: 'apply', id: string): void; (e: 'reset'): void }>();

const en = computed(() => props.lang === 'en');
const tx = (es: string, enText: string) => (en.value ? traducir(es, enText) : es);

const query = ref('');
const category = ref<ThemeCategory | 'all'>('all');

const activeId = computed(() => findThemeId(props.colors));

const counts = computed(() => {
  const c: Record<string, number> = { all: THEME_PRESETS.length };
  for (const p of THEME_PRESETS) c[p.category] = (c[p.category] || 0) + 1;
  return c;
});

const normalize = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const visible = computed(() => {
  const q = normalize(query.value);
  return THEME_PRESETS.filter((p) => {
    if (category.value !== 'all' && p.category !== category.value) return false;
    if (!q) return true;
    const cat = THEME_CATEGORIES.find((c) => c.id === p.category);
    return normalize(`${p.name} ${p.tag.es} ${p.tag.en} ${cat?.es || ''} ${cat?.en || ''}`).includes(q);
  });
});

const activeName = computed(() => THEME_PRESETS.find((p) => p.id === activeId.value)?.name
  || tx('Personalizado', 'Custom'));

function pick(id: string) {
  if (props.busy || id === activeId.value) return;
  emit('apply', id);
}
</script>

<template>
  <section class="form-panel tp" id="panel-temas">
    <header class="tp-head">
      <div class="tp-titles">
        <h2>{{ tx('Elige tu tema', 'Choose your theme') }} <span class="tp-count">({{ THEME_PRESETS.length }})</span></h2>
        <p>{{ tx('Cambia los colores de toda la aplicación con un toque.', 'Change the colors of the whole app with one tap.') }}</p>
        <p class="tp-active">{{ tx('Tema activo', 'Active theme') }}: <b>{{ activeName }}</b></p>
      </div>
      <div class="tp-tools">
        <label class="tp-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.6-3.6" /></svg>
          <input v-model="query" type="search" :placeholder="tx('Buscar estilo...', 'Search style...')" :aria-label="tx('Buscar estilo', 'Search style')" />
        </label>
        <button
          id="btn-reset-colores"
          type="button"
          class="tp-reset"
          :disabled="busy"
          :title="tx('Volver a los colores originales de SAHWA', 'Return to the original SAHWA colors')"
          @click="emit('reset')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
          {{ tx('Colores originales', 'Restore Originals') }}
        </button>
      </div>
    </header>

    <div class="tp-pills" role="tablist" :aria-label="tx('Categorías de temas', 'Theme categories')">
      <button
        v-for="c in THEME_CATEGORIES"
        :key="c.id"
        type="button"
        role="tab"
        class="tp-pill"
        :class="{ 'is-on': category === c.id }"
        :aria-selected="category === c.id"
        @click="category = c.id"
      >{{ en ? c.en : c.es }} ({{ counts[c.id] || 0 }})</button>
    </div>

    <div v-if="visible.length" class="tp-grid">
      <button
        v-for="p in visible"
        :key="p.id"
        :id="`preset-${p.id}`"
        type="button"
        class="tp-card"
        :class="{ 'is-active': activeId === p.id }"
        :aria-pressed="activeId === p.id"
        :disabled="busy && activeId !== p.id"
        :style="{
          '--tp-accent': p.colors.botones,
          '--tp-hi': p.colors.highlight,
          '--tp-bg1': p.colors.tarjetas,
          '--tp-bg2': p.colors.interfaz,
          '--tp-title': p.colors.titulos,
          '--tp-ink': p.colors.textoBotones,
        }"
        @click="pick(p.id)"
      >
        <span class="tp-card-top">
          <span class="tp-swatches" aria-hidden="true">
            <span :style="{ background: p.colors.botones }"></span>
            <span :style="{ background: p.colors.highlight }"></span>
            <span :style="{ background: p.colors.titulos }"></span>
            <span :style="{ background: p.colors.tablas }"></span>
          </span>
          <span class="tp-tag" :class="{ 'is-active': activeId === p.id }">
            {{ activeId === p.id ? tx('ACTIVO', 'ACTIVE') : (en ? p.tag.en : p.tag.es) }}
          </span>
        </span>
        <span class="tp-name">
          <span class="tp-icon" aria-hidden="true">{{ p.icon }}</span>
          <span class="tp-label">{{ p.name }}</span>
          <span v-if="activeId === p.id" class="tp-check" aria-hidden="true">✓</span>
        </span>
      </button>
    </div>
    <p v-else class="tp-empty">{{ tx('No hay estilos que coincidan con tu búsqueda.', 'No styles match your search.') }}</p>
  </section>
</template>

<style scoped>
.tp { display: grid; gap: 18px; }
/* Encabezado: títulos a la izquierda; buscador + «Restaurar» en una sola fila a la derecha */
.tp-head { display: flex; align-items: center; justify-content: space-between; gap: 14px 24px; }
.tp-titles { min-width: 0; flex: 1 1 auto; }
.tp-titles h2 { margin: 0 0 4px; overflow-wrap: break-word; }
.tp-count { color: var(--color-highlight, #d4d4d4); font-weight: 600; }
.tp-titles p { margin: 0; color: var(--ui-muted, var(--color-texto-general, #b8b3c4)); font-size: 0.88rem; }
.tp-titles .tp-active { margin-top: 6px; font-size: 0.8rem; }
.tp-active b { color: var(--color-titulos, #fff); }
.tp-tools {
  --tp-ctl-h: 40px;
  --tp-ctl-r: 10px;
  display: flex;
  flex: none;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-left: auto;
}

.tp-search {
  box-sizing: border-box;
  display: flex; align-items: center; gap: 8px;
  width: 260px;
  height: var(--tp-ctl-h); margin: 0; padding: 0 12px;
  border: 1px solid color-mix(in srgb, var(--color-titulos, #fff) 16%, transparent);
  border-radius: var(--tp-ctl-r);
  background: color-mix(in srgb, var(--bg-custom, #0a0a0a) 70%, transparent);
  cursor: text;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.tp-search:hover { border-color: color-mix(in srgb, var(--color-titulos, #fff) 28%, transparent); }
.tp-search:focus-within { border-color: var(--color-botones, #ffffff); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-botones, #ffffff) 25%, transparent); }
.tp-search svg { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--color-texto-general, #b8b3c4); stroke-width: 2; stroke-linecap: round; }
.tp-search input[type="search"] {
  flex: 1; min-width: 0; height: 100%;
  margin: 0; padding: 0;
  color: var(--color-titulos, #fff); font: inherit; font-size: 0.88rem;
  -webkit-appearance: none; appearance: none;
}
.tp-search input[type="search"]::placeholder { color: color-mix(in srgb, var(--color-texto-general, #b8b3c4) 80%, transparent); }

.tp-reset {
  box-sizing: border-box;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  flex: none;
  height: var(--tp-ctl-h); margin: 0; padding: 0 14px;
  border: 1px solid color-mix(in srgb, var(--color-titulos, #fff) 18%, transparent);
  border-radius: var(--tp-ctl-r);
  background: color-mix(in srgb, var(--color-titulos, #fff) 5%, transparent);
  color: var(--color-titulos, #fff);
  font: inherit; font-size: 0.86rem; font-weight: 600; line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}
.tp-reset svg { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--color-highlight, #d4d4d4); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; transition: transform 0.3s ease; }
.tp-reset:hover:not(:disabled) {
  border-color: var(--color-botones, #ffffff);
  background: color-mix(in srgb, var(--color-botones, #ffffff) 16%, transparent);
  box-shadow: 0 6px 18px -10px var(--color-botones, #ffffff);
}
.tp-reset:hover:not(:disabled) svg { transform: rotate(-60deg); }
.tp-reset:focus-visible { outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-botones, #ffffff) 35%, transparent); }
.tp-reset:disabled { opacity: 0.55; cursor: progress; }

.tp-pills { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: thin; }
.tp-pill {
  flex: none;
  padding: 8px 16px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--color-highlight, #d4d4d4);
  font: inherit; font-size: 0.86rem; font-weight: 600; white-space: nowrap;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}
.tp-pill:hover { border-color: color-mix(in srgb, var(--color-highlight, #d4d4d4) 35%, transparent); }
.tp-pill.is-on { background: var(--color-highlight, #d4d4d4); color: var(--bg-custom, #0a0a0a); }

.tp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 14px;
  max-height: 520px;
  padding: 4px 6px 6px 2px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.tp-card {
  position: relative;
  display: flex; flex-direction: column; justify-content: space-between; gap: 18px;
  min-width: 0;
  min-height: 112px;
  padding: 14px 16px;
  border: 1px solid color-mix(in srgb, var(--tp-hi) 18%, rgba(255, 255, 255, 0.08));
  border-radius: 14px;
  background:
    radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--tp-accent) 16%, transparent), transparent 60%),
    linear-gradient(160deg, var(--tp-bg1), var(--tp-bg2));
  color: var(--tp-title);
  font: inherit; text-align: left;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
.tp-card:hover:not(:disabled) { transform: translateY(-2px); border-color: color-mix(in srgb, var(--tp-hi) 55%, transparent); box-shadow: 0 14px 28px -16px rgba(0, 0, 0, 0.7); }
.tp-card:focus-visible { outline: 2px solid var(--tp-hi); outline-offset: 2px; }
.tp-card:disabled { cursor: progress; opacity: 0.7; }
.tp-card.is-active {
  border: 2px solid var(--tp-accent);
  padding: 13px 15px;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--tp-accent) 25%, transparent), 0 14px 30px -14px color-mix(in srgb, var(--tp-accent) 70%, transparent);
}
.tp-card-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; }
.tp-swatches { display: flex; flex: none; }
.tp-swatches span {
  width: 26px; height: 26px; margin-left: -8px;
  border: 2px solid var(--tp-bg2);
  border-radius: 50%;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}
.tp-swatches span:first-child { margin-left: 0; }
.tp-tag {
  /* Puede encogerse: en tarjetas angostas se recorta con «…» en lugar de desbordar. */
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  padding: 3px 9px;
  white-space: nowrap;
  text-overflow: ellipsis;
  border: 1px solid color-mix(in srgb, var(--tp-hi) 45%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--tp-hi) 12%, transparent);
  color: var(--tp-hi);
  font-size: 0.66rem; font-weight: 700; letter-spacing: 0.05em; line-height: 1.3;
}
.tp-tag.is-active { border-color: transparent; background: var(--tp-accent); color: var(--tp-ink); }
.tp-name { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 0.95rem; font-weight: 600; }
.tp-icon { flex: none; }
/* Hasta dos líneas: en celular el nombre completo cabe sin «…» (p. ej. «Terracotta Warmth»). */
.tp-label { min-width: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; line-height: 1.25; overflow-wrap: anywhere; }
.tp-check { flex: none; color: var(--tp-hi); font-weight: 800; }
.tp-empty { margin: 0; padding: 28px 0; text-align: center; color: var(--ui-muted, #9a9a9a); }

@media (max-width: 720px) {
  .tp-head { flex-direction: column; align-items: stretch; }
  /* flex: none: en columna una base de ancho (p. ej. 320px) se volvía altura y dejaba huecos enormes. */
  .tp-tools { flex: none; width: 100%; margin-left: 0; }
  .tp-search { flex: 1 1 auto; width: auto; min-width: 0; }
  .tp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; max-height: 460px; }
  .tp-card { min-height: 96px; padding: 12px; gap: 12px; }
  /* En celular solo se etiqueta el tema activo: así el nombre cabe completo. */
  .tp-tag:not(.is-active) { display: none; }
  .tp-icon { display: none; }
  .tp-card.is-active { padding: 11px; }
  .tp-swatches span { width: 22px; height: 22px; margin-left: -7px; }
  .tp-name { font-size: 0.85rem; }
  .tp-tag { padding: 2px 7px; font-size: 0.6rem; letter-spacing: 0.03em; }
}
/* Celular: buscador a lo ancho y «Restaurar» debajo, ambos con la misma altura. */
@media (max-width: 480px) {
  .tp { gap: 14px; }
  .tp-tools { flex-wrap: wrap; gap: 8px; }
  .tp-search, .tp-reset { flex: 1 1 100%; }
  .tp-pills { margin: 0 -2px; }
  .tp-pill { padding: 7px 12px; font-size: 0.8rem; }
}
@media (max-width: 340px) {
  .tp-grid { grid-template-columns: 1fr; }
}
</style>
