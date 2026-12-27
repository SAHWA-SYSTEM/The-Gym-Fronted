/**
 * Lógica pura para el calendario mensual de asistencia y continuidad de racha.
 *
 * Reglas:
 * 1. Si el socio registró asistencia real en una fecha, esa fecha siempre es 'asistio'
 *    (incluso si la sede no tenía apertura programada ese día).
 * 2. Si la sede no tiene apertura programada (fin de semana, día sin horario configurado
 *    o excepción de cierre), el día se marca como 'cerrado' (descanso / sin apertura):
 *    NUNCA se marca como falta ('falto') ni suma asistencias ficticias.
 * 3. Los días sin apertura entre asistencias reales (o entre la última asistencia y hoy)
 *    no rompen la racha consecutiva.
 */

export type EstadoDiaCalendario = 'asistio' | 'falto' | 'cerrado' | 'hoy' | 'futuro';

export interface DiaCalendario {
  dia: number;
  fecha: string;
  estado: EstadoDiaCalendario;
  esHoy: boolean;
}

export interface ResumenCalendarioMes {
  dias: DiaCalendario[];
  asistidos: number;
  faltas: number;
  cerrados: number;
  registrados: number;
  porcentaje: number;
}

export interface CeldaCalendarioServidor {
  dia: number | string;
  estado: string;
  fecha?: string;
  esHoy?: boolean;
}

const normalizarFechaIso = (valor: unknown): string | null => {
  const texto = String(valor ?? '').trim();
  const match = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
};

const sumarUnDia = (iso: string): string => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
};

export function construirCalendarioMes(params: {
  anio: number;
  mes: number;
  hoy: string;
  fechasAsistencia: readonly string[];
  fechaInscripcion?: string | null;
  fechasSinApertura?: readonly string[] | null;
  hoySinApertura?: boolean;
}): ResumenCalendarioMes {
  const { anio, mes, hoy, fechasAsistencia, fechaInscripcion, fechasSinApertura, hoySinApertura } = params;
  const totalDias = new Date(anio, mes, 0).getDate();
  const mesISO = `${anio}-${String(mes).padStart(2, '0')}`;
  const hoyIso = normalizarFechaIso(hoy) ?? hoy;
  const inicio = normalizarFechaIso(fechaInscripcion);

  const asistidosSet = new Set<string>();
  for (const f of fechasAsistencia || []) {
    const iso = normalizarFechaIso(f);
    if (iso) asistidosSet.add(iso);
  }

  const cerradosSet = new Set<string>();
  for (const f of fechasSinApertura || []) {
    const iso = normalizarFechaIso(f);
    if (iso) cerradosSet.add(iso);
  }
  if (hoySinApertura && hoyIso) {
    cerradosSet.add(hoyIso);
  }

  let asistidos = 0;
  let faltas = 0;
  let cerrados = 0;

  const dias: DiaCalendario[] = Array.from({ length: totalDias }, (_, i) => {
    const dia = i + 1;
    const fecha = `${mesISO}-${String(dia).padStart(2, '0')}`;
    const esHoy = fecha === hoyIso;
    let estado: EstadoDiaCalendario = 'futuro';

    if (fecha > hoyIso) {
      estado = 'futuro';
    } else if (asistidosSet.has(fecha)) {
      estado = 'asistio';
      asistidos++;
    } else if (cerradosSet.has(fecha)) {
      if (esHoy || !inicio || fecha >= inicio) {
        estado = 'cerrado';
        cerrados++;
      } else {
        estado = 'futuro';
      }
    } else if (esHoy) {
      estado = 'hoy';
    } else if (!inicio || fecha < inicio) {
      estado = 'futuro';
    } else {
      estado = 'falto';
      faltas++;
    }

    return { dia, fecha, estado, esHoy };
  });

  const registrados = asistidos + faltas;
  const porcentaje = registrados ? Math.round((asistidos / registrados) * 100) : 0;

  return { dias, asistidos, faltas, cerrados, registrados, porcentaje };
}

/**
 * Normaliza el arreglo `calendario` recibido del backend de estadísticas de personal (GymStatistics):
 * conserva 'asistio', 'cerrado', 'hoy' y 'falto', detecta el día actual mediante `esHoy` o `estado === 'hoy'`,
 * y solo convierte 'sin_registro' en 'falto' para días pasados con apertura desde la inscripción.
 */
export function normalizarCalendarioServidor(params: {
  items: readonly CeldaCalendarioServidor[];
  anio: number;
  mes: number;
  fechaInscripcion?: string | null;
  fechasSinApertura?: readonly string[] | null;
}): CeldaCalendarioServidor[] {
  const { items, anio, mes, fechaInscripcion, fechasSinApertura } = params;
  if (!items.length) return [];

  const cerradosSet = new Set<string>();
  for (const f of fechasSinApertura || []) {
    const iso = normalizarFechaIso(f);
    if (iso) cerradosSet.add(iso);
  }

  const todayItem = items.find((d) => d && (d.esHoy || d.estado === 'hoy'));
  const todayNum = todayItem ? Number(todayItem.dia) : null;
  const firstAttended = items.find((d) => d && d.estado === 'asistio');
  const firstAttendedNum = firstAttended ? Number(firstAttended.dia) : null;
  const inscIso = normalizarFechaIso(fechaInscripcion);
  const ymPrefix = `${anio}-${String(mes).padStart(2, '0')}`;

  return items.map((item) => {
    if (!item || item.estado === 'vacio' || !item.dia) return item;
    const diaNum = Number(item.dia);
    const fechaIso = normalizarFechaIso(item.fecha) ?? `${ymPrefix}-${String(diaNum).padStart(2, '0')}`;
    const esHoy = Boolean(item.esHoy) || item.estado === 'hoy';

    if (item.estado === 'asistio') return { ...item, fecha: fechaIso, esHoy };
    if (item.estado === 'cerrado') return { ...item, fecha: fechaIso, esHoy };

    if (cerradosSet.has(fechaIso)) {
      const esFuturo = todayNum !== null ? diaNum > todayNum : item.estado === 'futuro';
      if (esFuturo) return { ...item, fecha: fechaIso, esHoy, estado: 'futuro' };
      const desdeInicio = esHoy || !inscIso || fechaIso >= inscIso;
      return { ...item, fecha: fechaIso, esHoy, estado: desdeInicio ? 'cerrado' : 'futuro' };
    }

    if (item.estado === 'hoy' || item.estado === 'falto') return { ...item, fecha: fechaIso, esHoy };

    const esPasado = todayNum !== null ? diaNum < todayNum : false;
    if (!esPasado) return { ...item, fecha: fechaIso, esHoy, estado: 'futuro' };

    let desdeInicio = true;
    if (inscIso) {
      desdeInicio = fechaIso >= inscIso;
    } else if (firstAttendedNum !== null) {
      desdeInicio = diaNum >= firstAttendedNum;
    }

    return { ...item, fecha: fechaIso, esHoy, estado: desdeInicio ? 'falto' : 'futuro' };
  });
}

/**
 * Calcula la racha consecutiva actual y la mejor racha histórica saltando días sin apertura
 * (p. ej. fines de semana o días festivos cerrados) sin inflar las asistencias reales.
 */
export function calcularRachaSinApertura(params: {
  fechasAsistencia: readonly string[];
  hoy: string;
  esSinApertura: (fechaIso: string) => boolean;
}): { rachaActual: number; mejorRacha: number; asistenciasReales: number } {
  const hoyIso = normalizarFechaIso(params.hoy) ?? params.hoy;
  const unicas = new Set<string>();
  for (const f of params.fechasAsistencia || []) {
    const iso = normalizarFechaIso(f);
    if (iso && iso <= hoyIso) unicas.add(iso);
  }
  const lista = [...unicas].sort();
  if (!lista.length) return { rachaActual: 0, mejorRacha: 0, asistenciasReales: 0 };

  const esConsecutiva = (desde: string, hasta: string): boolean => {
    if (hasta <= desde) return false;
    let cursor = sumarUnDia(desde);
    while (cursor < hasta) {
      if (!params.esSinApertura(cursor)) return false;
      cursor = sumarUnDia(cursor);
    }
    return true;
  };

  let mejor = 0;
  let actual = 0;
  let anterior: string | null = null;

  for (const fecha of lista) {
    if (anterior !== null && esConsecutiva(anterior, fecha)) {
      actual++;
    } else {
      actual = 1;
    }
    if (actual > mejor) mejor = actual;
    anterior = fecha;
  }

  const vigente = anterior === hoyIso || (anterior !== null && esConsecutiva(anterior, hoyIso));
  return {
    rachaActual: vigente ? actual : 0,
    mejorRacha: mejor,
    asistenciasReales: lista.length,
  };
}
