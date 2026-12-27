<script setup lang="ts">
// Paginación global (todas las tablas y listas). Bilingüe ES/EN, responsiva y
// con los colores del tema activo. Se usa junto a usePagination():
//   <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
import { traducir } from '@/i18n/traducir';
import { computed } from 'vue';
import { PAGE_SIZE_OPTIONS } from '@/composables/usePagination';
import { useUiLang } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{
  total: number;
  lang?: string;
  sizes?: readonly number[];
  scrollTop?: boolean;
}>(), { lang: '', sizes: () => PAGE_SIZE_OPTIONS, scrollTop: true });

const page = defineModel<number>('page', { required: true });
const pageSize = defineModel<number>('pageSize', { default: 40 });

const { lang: uiLang } = useUiLang();
const en = computed(() => (props.lang || uiLang.value) === 'en');
const tx = (es: string, eng: string) => (en.value ? traducir(es, eng) : es);

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / Math.max(1, pageSize.value))));
const from = computed(() => (props.total === 0 ? 0 : (page.value - 1) * pageSize.value + 1));
const to = computed(() => Math.min(props.total, page.value * pageSize.value));

/** Números visibles: 1 … 4 5 6 … 20 */
const pages = computed<(number | '…')[]>(() => {
  const n = totalPages.value;
  const c = page.value;
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
  const set = new Set([1, n, c - 1, c, c + 1]);
  const list = [...set].filter((p) => p >= 1 && p <= n).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  list.forEach((p, i) => {
    const prev = list[i - 1];
    if (i > 0 && prev !== undefined && p - prev > 1) out.push('…');
    out.push(p);
  });
  return out;
});

const go = (n: number) => {
  const next = Math.min(Math.max(1, n), totalPages.value);
  if (next === page.value) return;
  page.value = next;
  if (props.scrollTop) window.scrollTo({ top: 0, behavior: document.documentElement.dataset.motion === 'off' ? 'auto' : 'smooth' });
};

const onSize = (event: Event) => {
  pageSize.value = Number((event.target as HTMLSelectElement).value) || 40;
  page.value = 1;
};
</script>

<template>
  <nav v-if="total > 0" class="ff-pager" :aria-label="tx('Paginación', 'Pagination')">
    <p class="ff-pager__info" aria-live="polite">
      <span class="ff-pager__lead">{{ tx('Mostrando', 'Showing') }}</span> <b>{{ from }}–{{ to }}</b> {{ tx('de', 'of') }} <b>{{ total }}</b>
    </p>

    <div v-if="totalPages > 1" class="ff-pager__pages">
      <button type="button" class="ff-pager__btn ff-pager__nav" :disabled="page <= 1" :aria-label="tx('Página anterior', 'Previous page')" @click="go(page - 1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
        <span class="ff-pager__label">{{ tx('Anterior', 'Previous') }}</span>
      </button>
      <template v-for="(p, i) in pages" :key="`${p}-${i}`">
        <span v-if="p === '…'" class="ff-pager__gap" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="ff-pager__btn ff-pager__num"
          :class="{ 'is-on': p === page }"
          :aria-current="p === page ? 'page' : undefined"
          :aria-label="`${tx('Página', 'Page')} ${p}`"
          @click="go(p)"
        >{{ p }}</button>
      </template>
      <button type="button" class="ff-pager__btn ff-pager__nav" :disabled="page >= totalPages" :aria-label="tx('Página siguiente', 'Next page')" @click="go(page + 1)">
        <span class="ff-pager__label">{{ tx('Siguiente', 'Next') }}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
      </button>
    </div>

    <label class="ff-pager__size">
      <span class="ff-pager__size-long">{{ tx('Por página', 'Per page') }}</span>
      <span class="ff-pager__size-short" aria-hidden="true">{{ tx('Por pág.', 'Per pg.') }}</span>
      <select :value="pageSize" @change="onSize">
        <option v-for="s in sizes" :key="s" :value="s">{{ s }}</option>
      </select>
    </label>
  </nav>
</template>

<style scoped>
/* Barra discreta en una sola fila: contador · páginas · tamaño. Sin caja, solo un divisor tenue. */
.ff-pager {
  display: grid;
  grid-template-columns: minmax(0, auto) minmax(0, 1fr) auto;
  grid-template-areas: 'info pages size';
  align-items: center;
  gap: 12px;
  grid-column: 1 / -1;
  margin: 0 0 14px;
  padding: 8px 2px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  color: var(--ui-muted, #9a9a9a);
  font: 500 13px/1.3 var(--ff-font-body, 'Inter', system-ui, sans-serif);
}
.ff-pager__info { grid-area: info; margin: 0; white-space: nowrap; color: var(--ui-muted, #9a9a9a); }
.ff-pager__info b { color: var(--ui-title, var(--color-titulos, #fff)); font-weight: 600; font-variant-numeric: tabular-nums; }

.ff-pager__pages { grid-area: pages; display: flex; align-items: center; justify-content: center; gap: 4px; min-width: 0; flex-wrap: wrap; }
.ff-pager__btn {
  min-width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ui-text, var(--color-texto-general, #bdbdbd));
  font: inherit;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.ff-pager__btn svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.ff-pager__btn:hover:not(:disabled) { border-color: var(--ui-border, rgba(255, 255, 255, 0.12)); background: rgba(255, 255, 255, 0.04); color: var(--ui-title, #fff); }
.ff-pager__btn:focus-visible { outline: 2px solid var(--ui-accent, var(--color-highlight, #a855f7)); outline-offset: 2px; }
.ff-pager__btn:disabled { opacity: 0.35; cursor: not-allowed; }
.ff-pager__num.is-on {
  background: var(--ui-primary, var(--color-botones, #ffffff));
  color: var(--ui-on-primary, var(--color-texto-botones, #0a0a0a));
}
.ff-pager__gap { min-width: 16px; text-align: center; }

.ff-pager__size { grid-area: size; display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.ff-pager__size-short { display: none; }
.ff-pager__size select {
  height: 32px;
  min-width: 64px;
  padding: 0 28px 0 10px;
  border: 1px solid var(--ui-border, rgba(255, 255, 255, 0.1));
  border-radius: 8px;
  background-color: var(--bg-cards, var(--ui-surface, #15171c));
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239a9aa3' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'/%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 8px center;
  background-size: 14px;
  color: var(--ui-title, #fff);
  font: inherit;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  appearance: none;
  -webkit-appearance: none;
  color-scheme: dark;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.ff-pager__size select:hover { border-color: rgba(255, 255, 255, 0.2); }
.ff-pager__size select:focus-visible {
  outline: none;
  border-color: var(--ui-accent, var(--accent, #a855f7));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-accent, var(--accent, #a855f7)) 22%, transparent);
}
.ff-pager__size option { background: var(--bg-cards, #15171c); color: var(--color-texto-general, #fff); }

/* Móvil: contador y selector en la misma fila; las páginas (si hay) en una fila propia debajo */
@media (max-width: 640px) {
  .ff-pager {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'info size' 'pages pages';
    row-gap: 8px;
    padding: 6px 0 8px;
  }
  .ff-pager__lead, .ff-pager__label, .ff-pager__size-long { display: none; }
  .ff-pager__size-short { display: inline; }
  .ff-pager__pages { flex-wrap: nowrap; }
  .ff-pager__btn { min-width: 32px; padding: 0 6px; }
}
</style>
