import { tx } from '@/composables/useUiLang'

/** Secciones de la portada que aparecen en el menú y en el pie. */
export const SECCIONES = [
  { id: 'beneficios', texto: () => tx('Beneficios', 'Benefits') },
  { id: 'experiencia-app', texto: () => tx('Para quién es', 'Who it is for') },
  { id: 'como-funciona', texto: () => tx('Cómo funciona', 'How it works') },
  { id: 'mensualidades', texto: () => tx('Precios', 'Pricing') },
]

export function irA(id: string) {
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' })
}
