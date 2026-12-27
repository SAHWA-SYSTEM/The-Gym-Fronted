// Biblioteca de ejercicios del gimnasio (compartida por sus entrenadores).
// Caché en memoria para que el editor de rutinas y Progreso sugieran nombres sin pedirla cada vez.
import { reactive } from 'vue'
import { textos } from './coachTextos'
import { coachApi } from './coachApi'

export interface EjercicioBiblioteca {
  id: number; nombre: string; grupo: string; equipo: string | null
  instrucciones: string | null; imagen: string | null; video: string | null
  autor: string; propio: boolean
}

export const GRUPOS: Record<string, string> = textos({
  pecho: 'Pecho', espalda: 'Espalda', hombro: 'Hombro', brazo: 'Brazo', pierna: 'Pierna',
  gluteo: 'Glúteo', core: 'Core', cardio: 'Cardio', cuerpo: 'Cuerpo completo',
})
export const EQUIPOS: Record<string, string> = textos({
  libre: 'Sin equipo', mancuerna: 'Mancuerna', barra: 'Barra', maquina: 'Máquina', polea: 'Polea',
  banda: 'Banda', kettlebell: 'Kettlebell', peso_corporal: 'Peso corporal', otro: 'Otro',
})

export const biblioteca = reactive<{ lista: EjercicioBiblioteca[]; disponible: boolean; cargada: boolean; cargando: boolean }>({
  lista: [], disponible: true, cargada: false, cargando: false,
})

let pendiente: Promise<void> | null = null
export const cargarBiblioteca = (forzar = false): Promise<void> => {
  if (biblioteca.cargada && !forzar) return Promise.resolve()
  if (pendiente) return pendiente
  biblioteca.cargando = true
  pendiente = coachApi<{ disponible: boolean; ejercicios: EjercicioBiblioteca[] }>('/ejercicios')
    .then((d) => { biblioteca.lista = d.ejercicios; biblioteca.disponible = d.disponible; biblioteca.cargada = true })
    .finally(() => { biblioteca.cargando = false; pendiente = null })
  return pendiente
}

/** Enlace de video seguro para incrustar (YouTube / Vimeo) o null si no se reconoce. */
export const videoIncrustable = (url: string | null): string | null => {
  if (!url) return null
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:') return null
    const host = u.hostname.replace(/^www\.|^m\./, '')
    if (host === 'youtu.be') return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.pathname.slice(1))}`
    if (host === 'youtube.com') {
      const id = u.searchParams.get('v') || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : '')
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null
    }
    if (host === 'vimeo.com' && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video/${u.pathname.split('/')[1]}`
  } catch { /* enlace inválido */ }
  return null
}
