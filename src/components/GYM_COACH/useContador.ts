// Número que cuenta desde 0 (o su valor anterior) hasta el destino en ~400 ms.
// Con prefers-reduced-motion muestra el valor final directo.
import { onUnmounted, ref, watch, type Ref } from 'vue'

export function useContador(destino: Ref<number | null | undefined>, duracion = 400) {
  const valor = ref(0)
  let raf = 0
  const reducir = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  watch(destino, (fin) => {
    cancelAnimationFrame(raf)
    const meta = Number(fin) || 0
    if (reducir || meta === valor.value) { valor.value = meta; return }
    const inicio = valor.value
    const t0 = performance.now()
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / duracion)
      valor.value = Math.round(inicio + (meta - inicio) * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
  }, { immediate: true })

  onUnmounted(() => cancelAnimationFrame(raf))
  return valor
}
