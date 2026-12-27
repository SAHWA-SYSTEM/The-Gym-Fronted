// Cálculos del entrenador sobre un socio. Mismas fórmulas que ve el socio en Nutrición (Mifflin-St Jeor,
// factores de actividad y reparto de macros), para que los dos lean las mismas cifras.
export type Genero = 'male' | 'female'
export type Actividad = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive'
export type Objetivo = 'lose' | 'maintain' | 'gain'
export type Estilo = 'balanced' | 'highProtein' | 'lowCarb' | 'keto' | 'mediterranean'

const FACTOR: Record<Actividad, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, veryActive: 1.9 }
const AJUSTE: Record<Objetivo, number> = { lose: -0.2, maintain: 0, gain: 0.12 }
const REPARTO: Record<Estilo, [number, number, number]> = {
  balanced: [0.3, 0.4, 0.3], highProtein: [0.4, 0.35, 0.25], lowCarb: [0.35, 0.2, 0.45], keto: [0.25, 0.05, 0.7], mediterranean: [0.25, 0.45, 0.3],
}

/** Altura en cm; la base guarda unas veces metros (1.75) y otras centímetros (175). */
export const alturaCm = (v: number | null | undefined): number | null => (!v || v <= 0 ? null : Math.round(v < 3 ? v * 100 : v))

/** Gasto en reposo. null si falta un dato: nunca se supone. */
export function tmb(peso: number | null, altura: number | null, edad: number | null, genero: Genero): number | null {
  if (!peso || !altura || !edad) return null
  return 10 * peso + 6.25 * altura - 5 * edad + (genero === 'female' ? -161 : 5)
}
export function calorias(base: number | null, actividad: Actividad, objetivo: Objetivo) {
  if (base === null) return null
  const gasto = base * FACTOR[actividad]
  return { gasto: Math.round(gasto), meta: Math.max(800, Math.round((gasto * (1 + AJUSTE[objetivo])) / 10) * 10) }
}
export function macros(kcal: number, estilo: Estilo) {
  const [p, c, g] = REPARTO[estilo]
  return { proteina: Math.round((kcal * p) / 4), carbohidratos: Math.round((kcal * c) / 4), grasa: Math.round((kcal * g) / 9) }
}
/** Agua sugerida: 35 ml por kg, a cuartos de litro. */
export const agua = (peso: number | null) => (peso ? Math.round((peso * 0.035) * 4) / 4 : null)

export function imc(peso: number | null, altura: number | null) {
  if (!peso || !altura) return null
  const m = altura / 100
  const valor = Math.round((peso / (m * m)) * 10) / 10
  const rango = valor < 18.5 ? 'bajo' : valor < 25 ? 'normal' : valor < 30 ? 'sobrepeso' : 'obesidad'
  return { valor, rango, sano: [Math.round(18.5 * m * m), Math.round(24.9 * m * m)] as [number, number] } as const
}

/** Máximo estimado a una repetición (Epley). Fiable hasta unas 12 repeticiones. */
export const unaRep = (peso: number, reps: number) => (peso > 0 && reps > 0 ? (reps === 1 ? peso : peso * (1 + reps / 30)) : 0)
/** Carga de trabajo para n repeticiones, a pasos de 2.5 kg. */
export const cargaPara = (rm: number, reps: number) => Math.round((reps === 1 ? rm : rm / (1 + reps / 30)) / 2.5) * 2.5

/** Zonas de pulso con la frecuencia máxima de Tanaka (208 − 0.7 × edad). */
export function zonasPulso(edad: number | null) {
  if (!edad) return null
  const max = Math.round(208 - 0.7 * edad)
  return { max, zonas: [[50, 60], [60, 70], [70, 80], [80, 90], [90, 100]].map(([a, b]) => ({ a: Math.round((max * a!) / 100), b: Math.round((max * b!) / 100), pct: `${a}–${b}%` })) }
}
