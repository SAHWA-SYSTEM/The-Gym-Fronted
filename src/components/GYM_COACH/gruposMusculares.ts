// Grupos musculares de una rutina, deducidos del nombre de sus ejercicios (palabras clave en español).
// Es una lectura de los datos que ya tiene la rutina; no inventa información: si no reconoce
// un ejercicio, simplemente no suma grupo.
import { tr } from './coachTextos'
import type { Bloque } from './coachApi'

const MAPA: Array<[string, RegExp]> = [
  ['Pecho', /press (de )?(banca|pecho|inclinado|declinado)|aperturas|pec deck|lagartija|fondos en paralelas|cruce de poleas/i],
  ['Espalda', /remo|jal[oó]n|dominada|pull ?over|peso muerto(?! rumano)|hiperextensi/i],
  ['Hombro', /press (militar|de hombro|arnold)|elevaci[oó]n(es)? (lateral|frontal)|face pull|p[aá]jaros/i],
  ['Bíceps', /curl(?! femoral)|b[ií]ceps/i],
  ['Tríceps', /tr[ií]ceps|press franc[eé]s|fondos/i],
  ['Pierna', /sentadilla|prensa|zancada|extensi[oó]n de cu[aá]driceps|b[uú]lgara|step ?up|curl femoral|peso muerto rumano/i],
  ['Glúteo', /gl[uú]teo|hip thrust|puente|patada/i],
  ['Pantorrilla', /talones|pantorrilla|gemelo/i],
  ['Core', /plancha|crunch|abdominal|dead bug|mountain|rueda|russian twist|core/i],
  ['Cardio', /caminadora|bicicleta|cardio|burpee|saltar|cuerda|battle|el[ií]ptica|remo erg|sprint|kettlebell swing/i],
]

export function gruposDe(bloques: Bloque[]): string[] {
  const nombres = bloques.flatMap((b) => b.ejercicios.map((e) => e.nombre || ''))
  return MAPA.filter(([, re]) => nombres.some((n) => re.test(n))).map(([g]) => tr(g))
}
