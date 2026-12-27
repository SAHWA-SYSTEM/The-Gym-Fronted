// Paginación en cliente para cualquier lista o tabla (40 registros por defecto).
import { computed, ref, unref, watch, type MaybeRef } from 'vue';

export const DEFAULT_PAGE_SIZE = 40;
export const PAGE_SIZE_OPTIONS = [20, 40, 80, 100] as const;

export function usePagination<T>(source: MaybeRef<readonly T[]>, initialSize = DEFAULT_PAGE_SIZE) {
  const page = ref(1);
  const pageSize = ref(initialSize);
  const list = computed(() => unref(source) ?? []);
  const total = computed(() => list.value.length);
  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));
  const items = computed(() => list.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

  // Si cambian los filtros (otro número de resultados) se vuelve a la página 1;
  // si solo se recargan los datos, se conserva la página dentro del rango.
  watch(total, (now, before) => { if (now !== before) page.value = 1; });
  watch(totalPages, (n) => { if (page.value > n) page.value = n; });
  watch(pageSize, () => { page.value = 1; });

  return { page, pageSize, total, totalPages, items };
}
