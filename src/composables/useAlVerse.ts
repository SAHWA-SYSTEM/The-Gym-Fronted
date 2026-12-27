import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

/** Pasa a true la primera vez que el elemento entra en pantalla: así una animación no se gasta antes de que la vean. */
export function useAlVerse(caja: Ref<HTMLElement | null>): Ref<boolean> {
  const visto = ref(false);
  let ojo: IntersectionObserver | undefined;
  onMounted(() => {
    if (!caja.value || typeof IntersectionObserver === 'undefined') { visto.value = true; return; }
    ojo = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      visto.value = true;
      ojo?.disconnect();
    }, { threshold: 0.25 });
    ojo.observe(caja.value);
  });
  onBeforeUnmount(() => ojo?.disconnect());
  return visto;
}
