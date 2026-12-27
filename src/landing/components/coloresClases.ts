/** Un color por actividad, igual en todas las sedes y en la portada. El color guardado en el panel solo se usa si la actividad no está aquí. */
const COLORES: [string, string][] = [
  ['entrenamiento funcional', '#8b6cff'], ['gap', '#22b8f5'], ['glute bands', '#ff5fb0'], ['tabata', '#ff5468'],
  ['circuito', '#ff8a3d'], ['zumba', '#e04bf5'], ['core', '#1fd1bd'], ['meta hi', '#ffc52e'], ['full body', '#a5dc35'],
  ['power rebounder', '#2fd483'], ['sculpt total body', '#5b7dff'], ['clase libre', '#b9c2d8'],
]
export const colorClase = (nombre: string, respaldo = ''): string => {
  const n = nombre.trim().toLowerCase()
  return COLORES.find(([k]) => n.startsWith(k))?.[1] ?? (respaldo || '#c9a7ff')
}
