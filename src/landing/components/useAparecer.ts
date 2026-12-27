import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** `visto`: la sección ya entró en pantalla (dispara su entrada, una sola vez). `activo`: está en pantalla ahora. */
export function useAparecer(el: Ref<HTMLElement | null>, umbral = 0.15) {
  const visto = ref(false)
  const activo = ref(false)
  let io: IntersectionObserver | null = null
  onMounted(() => {
    if (!('IntersectionObserver' in window) || !el.value) { visto.value = activo.value = true; return }
    io = new IntersectionObserver(([e]) => {
      activo.value = !!e?.isIntersecting
      if (activo.value) visto.value = true
    }, { threshold: umbral })
    io.observe(el.value)
  })
  onBeforeUnmount(() => io?.disconnect())
  return { visto, activo }
}
