import { tx } from '@/composables/useUiLang'

/** Secciones de la portada que aparecen en el menú y en el pie. */
export const SECCIONES = [
  { id: 'que-es', texto: () => tx('Qué es', 'What it is') },
  { id: 'sucursales', texto: () => tx('Sucursales', 'Locations') },
  { id: 'como-funciona', texto: () => tx('Cómo funciona', 'How it works') },
  { id: 'experiencia-app', texto: () => tx('Para quién es', 'Who it is for') },
  { id: 'mensualidades', texto: () => tx('Precios', 'Pricing') },
  { id: 'preguntas', texto: () => tx('Preguntas', 'Questions') },
]

export function irA(id: string) {
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' })
}
