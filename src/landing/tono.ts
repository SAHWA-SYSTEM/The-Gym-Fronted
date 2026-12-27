import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Par de colores (`--ld-*`) que ilumina la sección a la vista. Fondo y tarjetas usan la misma luz para que todo combine. */
export type Tono = readonly [string, string]
export const tono = ref<Tono>(['coral', 'azul'])
export const TONOS: Record<string, Tono> = {
  'sobre-nosotros': ['azul', 'coral'], 'que-es': ['coral', 'rosa'], sucursales: ['azul', 'rosa'], beneficios: ['azul', 'menta'], 'como-funciona': ['coral', 'azul'],
  resultados: ['rosa', 'azul'], 'experiencia-app': ['coral', 'rosa'], 'un-dia': ['coral', 'rosa'], seguridad: ['azul', 'menta'], empezar: ['menta', 'azul'],
  mensualidades: ['coral', 'rosa'], preguntas: ['rosa', 'azul'], 'cta-final': ['coral', 'rosa'],
}

/** Sigue la sección que cruza el centro de la pantalla y mueve la luz de las tarjetas con el puntero. */
export function useTonos() {
  let io: IntersectionObserver | null = null
  const mover = (e: PointerEvent) => {
    const t = (e.target as Element | null)?.closest<HTMLElement>('.ld-luz')
    if (!t) return
    const r = t.getBoundingClientRect()
    t.style.setProperty('--mx', `${e.clientX - r.left}px`)
    t.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  onMounted(() => {
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) tono.value = TONOS[e.target.id] ?? tono.value }), { rootMargin: '-48% 0px -50% 0px' })
      for (const id of Object.keys(TONOS)) { const n = document.getElementById(id); if (n) io.observe(n) }
    }
    if (window.matchMedia?.('(hover: hover)').matches) window.addEventListener('pointermove', mover, { passive: true })
  })
  onBeforeUnmount(() => { io?.disconnect(); window.removeEventListener('pointermove', mover) })
}
