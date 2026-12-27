// Reporte mensual por socio en PDF (jsPDF, ya incluido en el proyecto; se carga solo al generarlo).
// Contenido pensado para entregarse al socio: asistencia, medidas, récords, metas y plan.
// NO incluye notas privadas ni datos de salud del expediente.
import { zonaActual } from '@/utils/region';
import { tr } from './coachTextos'
import type { Medida, Record_ } from './CoachProgreso.vue'
import type { Logros } from './CoachMetas.vue'

export interface DatosReporte {
  gimnasio: string
  entrenador: string
  cliente: { nombre: string; membresia?: string | null; vencimiento: string | null; estatus: string }
  asistencias: string[]            // fechas YYYY-MM-DD (últimos 60 días)
  medidas: Medida[]                // más reciente primero
  records: Record_[]               // más reciente primero
  logros?: Logros | null
  plan?: { nombre: string; inicio: string | null } | null
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
const fecha = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${MESES[(m || 1) - 1]?.slice(0, 3)} ${a}`
}

/** Mes "YYYY-MM" → datos filtrados para el reporte. Exportado para probarlo sin generar el PDF. */
export const resumenMes = (d: DatosReporte, mes: string) => {
  const enMes = (f: string | null | undefined) => !!f && f.slice(0, 7) === mes
  const asist = [...new Set(d.asistencias.filter(enMes))].sort()
  const medMes = d.medidas.filter((m) => enMes(m.fecha))
  // Comparación: última medición antes del mes (o la primera del mes) contra la última del mes.
  const previa = d.medidas.find((m) => m.fecha && m.fecha.slice(0, 7) < mes)
  const fin = medMes[0] ?? null
  const ini = previa ?? medMes[medMes.length - 1] ?? null
  const recMes = d.records.filter((r) => enMes(r.fecha))
  const mejores = new Map<string, Record_>()
  for (const r of recMes) {
    const b = mejores.get(r.ejercicio)
    if (!b || (r.peso ?? 0) > (b.peso ?? 0) || ((r.peso ?? 0) === (b.peso ?? 0) && r.reps > b.reps)) mejores.set(r.ejercicio, r)
  }
  return { asist, ini: ini && fin && ini.id !== fin.id ? ini : null, fin, mejores: [...mejores.values()], metas: d.logros?.metas ?? [] }
}

export async function generarReporteMensual(d: DatosReporte, mes: string): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'letter' })
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 16
  const r = resumenMes(d, mes)
  const [anio, mm] = mes.split('-').map(Number)
  const nombreMes = `${MESES[(mm || 1) - 1]} ${anio}`
  // Colores sobrios para impresión (el PDF no hereda el tema oscuro de la app).
  const tinta: [number, number, number] = [24, 24, 32], gris: [number, number, number] = [110, 110, 125], acento: [number, number, number] = [214, 110, 60], linea: [number, number, number] = [225, 225, 232]
  let y = M

  const salto = (alto: number) => { if (y + alto > H - M) { doc.addPage(); y = M } }
  const titulo = (t: string) => {
    salto(14); y += 4
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...acento); doc.text(t.toUpperCase(), M, y)
    y += 2; doc.setDrawColor(...linea); doc.line(M, y, W - M, y); y += 6
    doc.setTextColor(...tinta)
  }
  const texto = (t: string, x = M, opts: { negrita?: boolean; tam?: number; color?: [number, number, number]; ancho?: number } = {}) => {
    doc.setFont('helvetica', opts.negrita ? 'bold' : 'normal'); doc.setFontSize(opts.tam ?? 10); doc.setTextColor(...(opts.color ?? tinta))
    const lineas = doc.splitTextToSize(t, opts.ancho ?? W - M - x)
    salto(lineas.length * 5); doc.text(lineas, x, y); y += lineas.length * 5
  }

  // Encabezado
  doc.setFillColor(...tinta); doc.rect(0, 0, W, 34, 'F')
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
  doc.text(tr('Reporte mensual'), M, 15)
  doc.setFontSize(11); doc.setFont('helvetica', 'normal')
  doc.text(`${d.cliente.nombre} · ${nombreMes}`, M, 23)
  doc.setFontSize(9); doc.setTextColor(200, 200, 210)
  doc.text(`${d.gimnasio}${d.entrenador ? tr(' · Entrenador: {0}', d.entrenador) : ''}`, M, 29)
  y = 44

  // Resumen en cifras
  const cifras: Array<[string, string]> = [
    [String(r.asist.length), r.asist.length === 1 ? tr('visita') : tr('visitas')],
    [r.fin?.peso != null ? `${num(Number(r.fin.peso))} kg` : '—', tr('peso al cierre')],
    [String(r.mejores.length), r.mejores.length === 1 ? tr('ejercicio con récord') : tr('ejercicios con récord')],
    [String(r.metas.filter((m) => m.cumplida).length), tr('metas cumplidas')],
  ]
  const cw = (W - M * 2 - 9) / 4
  cifras.forEach(([v, l], i) => {
    const x = M + i * (cw + 3)
    doc.setDrawColor(...linea); doc.roundedRect(x, y, cw, 20, 2, 2, 'S')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...tinta); doc.text(v, x + 4, y + 9)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...gris); doc.text(l, x + 4, y + 15)
  })
  y += 26

  // Asistencia: calendario del mes
  titulo(tr('Asistencia'))
  const diasMes = new Date(anio!, mm!, 0).getDate()
  const primero = (new Date(anio!, mm! - 1, 1).getDay() + 6) % 7 // lunes = 0
  const set = new Set(r.asist)
  const celda = 9, cx = M
  salto(celda * 7 + 6)
  ;['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach((l, i) => { doc.setFontSize(8); doc.setTextColor(...gris); doc.text(l, cx + i * celda + 3, y) })
  y += 2
  for (let dia = 1; dia <= diasMes; dia++) {
    const pos = primero + dia - 1
    const x = cx + (pos % 7) * celda, yy = y + Math.floor(pos / 7) * celda
    const iso = `${mes}-${String(dia).padStart(2, '0')}`
    if (set.has(iso)) { doc.setFillColor(...acento); doc.roundedRect(x, yy, celda - 1.5, celda - 1.5, 1.5, 1.5, 'F'); doc.setTextColor(255, 255, 255) }
    else { doc.setDrawColor(...linea); doc.roundedRect(x, yy, celda - 1.5, celda - 1.5, 1.5, 1.5, 'S'); doc.setTextColor(...gris) }
    doc.setFontSize(7); doc.text(String(dia), x + 1.6, yy + 4.5)
  }
  const filas = Math.ceil((primero + diasMes) / 7)
  const yCal = y
  y = yCal + 4
  const xTxt = cx + celda * 7 + 8
  texto(r.asist.length ? tr('Vino {0} {1} en {2}.', r.asist.length, r.asist.length === 1 ? tr('día') : tr('días'), nombreMes) : tr('Sin visitas registradas en {0}.', nombreMes), xTxt, { negrita: true })
  if (d.logros) texto(tr('Mejor racha del año: {0} {1} seguidos.', d.logros.rachas.mejor, d.logros.rachas.mejor === 1 ? tr('día') : tr('días')), xTxt, { color: gris })
  y = Math.max(y, yCal + filas * celda + 2)

  // Medidas
  titulo(tr('Medidas'))
  if (!r.fin) texto(tr('Sin mediciones en este mes.'), M, { color: gris })
  else {
    const campos: Array<[keyof Medida, string, string]> = [['peso', tr('Peso'), 'kg'], ['grasa', tr('Grasa corporal'), '%'], ['musculo', tr('Masa muscular'), 'kg'], ['cintura', tr('Cintura'), 'cm'], ['pecho', tr('Pecho'), 'cm'], ['brazo', tr('Brazo'), 'cm'], ['piernas', tr('Pierna'), 'cm']]
    const cols = [M, M + 60, M + 100, M + 140]
    doc.setFontSize(8); doc.setTextColor(...gris); doc.setFont('helvetica', 'bold')
    ;[[tr('Medida')], [r.ini ? fecha(r.ini.fecha) : ''], [fecha(r.fin.fecha)], [r.ini ? tr('Cambio') : '']].forEach(([t], i) => doc.text(t!, cols[i]!, y))
    y += 5
    for (const [k, l, u] of campos) {
      const b = r.fin[k] as number | null, a = r.ini ? (r.ini[k] as number | null) : null
      if (b === null && a === null) continue
      salto(6)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...tinta)
      doc.text(l, cols[0]!, y)
      if (r.ini) doc.text(a === null ? '—' : `${num(Number(a))} ${u}`, cols[1]!, y)
      doc.text(b === null ? '—' : `${num(Number(b))} ${u}`, cols[2]!, y)
      if (r.ini && a !== null && b !== null) { const dif = +(Number(b) - Number(a)).toFixed(1); doc.setFont('helvetica', 'bold'); doc.text(`${dif > 0 ? '+' : ''}${num(dif)} ${u}`, cols[3]!, y) }
      y += 6
    }
  }

  // Récords
  titulo(tr('Mejores marcas del mes'))
  if (!r.mejores.length) texto(tr('Sin récords registrados en este mes.'), M, { color: gris })
  for (const x of r.mejores) texto(`• ${x.ejercicio}: ${x.peso !== null ? `${num(x.peso)} kg × ${x.reps}` : tr('{0} repeticiones (peso corporal)', x.reps)} — ${fecha(x.fecha)}`)

  // Metas
  titulo(tr('Metas'))
  if (!r.metas.length) texto(tr('Sin metas definidas.'), M, { color: gris })
  for (const m of r.metas) {
    const estado = m.cumplida ? tr('Cumplida ({0})', fecha(m.cumplida_en)) : m.avance !== null ? tr('{0}% de avance', m.avance) : tr('En curso')
    texto(`• ${m.titulo} — ${estado}${m.fecha_limite && !m.cumplida ? tr(' · límite {0}', fecha(m.fecha_limite)) : ''}`)
  }
  if (d.logros?.insignias.length) texto(tr('Logros: {0}.', d.logros.insignias.map((i) => i.titulo).join(', ')), M, { color: gris })

  // Plan y membresía
  titulo(tr('Plan y membresía'))
  texto(d.plan ? tr('Plan de entrenamiento: {0}{1}.', d.plan.nombre, d.plan.inicio ? tr(' (desde {0})', fecha(d.plan.inicio)) : '') : tr('Sin plan de entrenamiento asignado.'))
  texto(tr('Membresía: {0} · {1}{2}.', d.cliente.membresia || tr('Sin membresía'), d.cliente.estatus, d.cliente.vencimiento ? tr(' · vence {0}', fecha(d.cliente.vencimiento)) : ''))

  // Pie en cada página
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p); doc.setFontSize(8); doc.setTextColor(...gris); doc.setFont('helvetica', 'normal')
    doc.text(tr('Generado el {0} · Página {1} de {2}', fecha(new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })), p, paginas), M, H - 8)
  }
  const archivo = tr('reporte-{0}-{1}.pdf', d.cliente.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase(), mes)
  doc.save(archivo)
}
