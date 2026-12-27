// Horario semanal por turnos (horario partido) del perfil del gimnasio.
export type Dia = 'Lun' | 'Mar' | 'Mié' | 'Jue' | 'Vie' | 'Sáb' | 'Dom';
export type Turno = { abierto: string; cerrado: string };
export type Horario = { activo: boolean; turnos: Turno[] };

export const ALL_DAYS: Dia[] = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const MAX_TURNOS = 3;

const EN_DAYS: Record<Dia, string> = { Lun: 'Mon', Mar: 'Tue', 'Mié': 'Wed', Jue: 'Thu', Vie: 'Fri', 'Sáb': 'Sat', Dom: 'Sun' };
export const dayLabel = (dia: Dia, lang: string): string => (lang === 'en' ? EN_DAYS[dia] : dia);

export const toMin = (h: string): number => {
  const [hh = 0, mm = 0] = (h || '').split(':').map(Number);
  return hh * 60 + mm;
};
const pad2 = (n: number) => String(n).padStart(2, '0');
export const fromMin = (m: number): string => `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;

export const fmt12 = (h: string, lang: string): string => {
  if (!h) return '--:--';
  const [hh = 0, mm = 0] = h.split(':').map(Number);
  const suffix = lang === 'en' ? (hh >= 12 ? 'PM' : 'AM') : (hh >= 12 ? 'p. m.' : 'a. m.');
  return `${hh % 12 || 12}:${pad2(mm)} ${suffix}`;
};

/** Mensaje de error de un día (vacío si es válido). */
export function shiftError(day: Horario, tx: (es: string, en: string) => string): string {
  if (!day.activo) return '';
  for (const t of day.turnos) {
    if (!t.abierto || !t.cerrado) return tx('Completa todas las horas del día.', 'Fill in all times for this day.');
    if (toMin(t.cerrado) <= toMin(t.abierto)) return tx('La hora de cierre debe ser posterior a la de apertura.', 'Closing time must be after opening time.');
  }
  const sorted = [...day.turnos].sort((a, b) => toMin(a.abierto) - toMin(b.abierto));
  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const previous = sorted[i - 1];
    if (current && previous && toMin(current.abierto) < toMin(previous.cerrado)) {
      return tx('Los turnos de un mismo día no pueden traslaparse.', 'Shifts on the same day cannot overlap.');
    }
  }
  return '';
}
