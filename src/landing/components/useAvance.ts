import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * Avance de un elemento por la pantalla, de 0 a 1, en la variable CSS `--p` (y en `alCambiar`).
 * `entra`: 0 cuando asoma por abajo y 1 cuando su borde superior llega arriba. `cruza`: 0 cuando su inicio llega
 * a la mitad de la pantalla y 1 cuando su final pasa por ahí. Con "reducir movimiento" queda fijo en 1.
 */
export function useAvance(el: Ref<HTMLElement | null>, modo: 'entra' | 'cruza' = 'entra', alCambiar?: (p: number) => void) {
  let raf = 0
  const medir = () => {
    raf = 0
    const n = el.value
    if (!n) return
    const r = n.getBoundingClientRect(), alto = window.innerHeight
    const p = modo === 'entra' ? (alto - r.top) / alto : (alto * 0.55 - r.top) / Math.max(1, r.height)
    const v = Math.min(1, Math.max(0, p))
    n.style.setProperty('--p', v.toFixed(4))
    alCambiar?.(v)
  }
  const pedir = () => { raf ||= requestAnimationFrame(medir) }
  onMounted(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && modo === 'entra') { el.value?.style.setProperty('--p', '1'); return }
    medir()
    window.addEventListener('scroll', pedir, { passive: true })
    window.addEventListener('resize', pedir)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    window.removeEventListener('scroll', pedir)
    window.removeEventListener('resize', pedir)
  })
}
