// Utilidades de datos compartidas por los Dashboards de los 4 roles GYM.
import type { GymRoleKey } from '@/utils/gymSession';
import { SHELL_API_BASE, shellToken } from '@/composables/gym/gymShellSession';

export const DASH_API = SHELL_API_BASE;

/** Token de sesión: claves directas y, de respaldo, objetos de sesión en JSON. */
export function dashToken(role: GymRoleKey): string {
  const direct = shellToken(role);
  if (direct) return direct;
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['gym_account', 'auth', 'user', 'session', 'gymAccount', role]) {
      try {
        const value = JSON.parse(store.getItem(key) || 'null');
        const token = value?.token || value?.access_token || value?.accessToken;
        if (token) return String(token).replace(/^Bearer\s+/i, '');
      } catch {
        // La clave no guarda JSON
      }
    }
  }
  return '';
}

interface RequestOptions {
  method?: 'GET' | 'PUT' | 'POST';
  body?: unknown;
}

/** Petición autenticada a la API; lanza un Error con el mensaje del backend. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function dashRequest<T = any>(role: GymRoleKey, path: string, options: RequestOptions = {}): Promise<T> {
  const token = dashToken(role);
  if (!token) throw new Error('No se encontró una sesión activa. Inicia sesión nuevamente.');
  const headers: Record<string, string> = { Accept: 'application/json', Authorization: `Bearer ${token}` };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${DASH_API}${path}`, {
    method: options.method || 'GET',
    headers,
    cache: 'no-store',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.message || `Error HTTP ${response.status}`);
  return data as T;
}

/** Fecha de hoy y mes actual en la zona horaria del gimnasio (AAAA-MM-DD / AAAA-MM). */
export function todayMX(): { today: string; month: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  return { today: `${get('year')}-${get('month')}-${get('day')}`, month: `${get('year')}-${get('month')}` };
}

/** Rango lunes–domingo (AAAA-MM-DD) de la semana actual en la zona horaria del gimnasio. */
export function weekRangeMX(baseDate?: string): { start: string; end: string } {
  const iso = baseDate && /^\d{4}-\d{2}-\d{2}$/.test(baseDate) ? baseDate : todayMX().today;
  const [y = 2026, m = 1, d = 1] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const diffToMonday = (dt.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(y, m - 1, d - diffToMonday));
  const sunday = new Date(Date.UTC(y, m - 1, d - diffToMonday + 6));
  const fmt = (x: Date) => `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`;
  return { start: fmt(monday), end: fmt(sunday) };
}

export const initialsOf = (name: string): string =>
  String(name || 'Cliente').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase();

export const formatMoney = (value: number | null | undefined): string =>
  value === null || value === undefined
    ? '—'
    : new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(value) || 0);

/** Fecha corta para listas: «Hoy», «Ayer» o «22 dic». */
export function fechaBreve(valor: unknown, lang: string): string {
  const iso = String(valor ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(valor ?? '');
  const dias = Math.round((Date.parse(`${todayMX().today}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 864e5);
  if (dias === 0) return lang === 'en' ? 'Today' : 'Hoy';
  if (dias === 1) return lang === 'en' ? 'Yesterday' : 'Ayer';
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
}

/** Horario del día que manda /api/gym/estado («06:00–22:00») o vacío si no lo trae. */
export const horarioDe = (estado: { apertura?: string | null; cierre?: string | null } | null | undefined): string =>
  estado?.apertura && estado?.cierre ? `${String(estado.apertura).slice(0, 5)}–${String(estado.cierre).slice(0, 5)}` : '';

export const validSedeId = (value: unknown): number => {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};

/** Id de sucursal que llega en los eventos sahwa:branch-changed / sede-changed. */
export function sedeIdFromEvent(event: Event): number {
  const detail = (event as CustomEvent).detail || {};
  const branch = detail.sede && typeof detail.sede === 'object' ? detail.sede : {};
  return validSedeId(detail.sede_id ?? detail.ID_Sede ?? detail.id ?? detail.sedeId ?? branch.ID_Sede ?? branch.id);
}

/** Asistencias únicas por día de la semana (lunes a domingo). */
export interface WeekDay { day: string; value: number | string; height: number; peak: boolean; hoy: boolean; futuro: boolean }

export function buildWeek(
  records: Array<{ fecha?: string; ID_Inscripto?: number | string }>,
  loaded: boolean,
  lang: string,
): WeekDay[] {
  const names = lang === 'en'
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const seen = new Set<string>();
  if (loaded) {
    for (const r of records) {
      const fecha = String(r.fecha || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) continue;
      const key = `${r.ID_Inscripto}:${fecha}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const index = (new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7;
      counts[index] = (counts[index] || 0) + 1;
    }
  }
  const max = Math.max(...counts, 1);
  const hoy = (new Date(`${todayMX().today}T00:00:00Z`).getUTCDay() + 6) % 7;
  return names.map((day, i) => {
    const count = counts[i] || 0;
    return {
      day,
      value: loaded ? count : '—',
      height: loaded ? (count / max) * 100 : 0,
      peak: loaded && count === max && max > 0,
      hoy: i === hoy,
      futuro: i > hoy,
    };
  });
}

export const weekTotal = (week: WeekDay[], loaded: boolean): number | string =>
  loaded ? week.reduce((sum, d) => sum + Number(d.value || 0), 0) : '—';

export type PeriodoIngreso = 'dia' | 'semana' | 'mes';
/** Un día, una semana o un mes de la gráfica de ingresos. `nombre` es la fecha completa que se lee al elegirlo. */
export interface PuntoIngreso { clave: string; corto: string; nombre: string; valor: number }
export type SeriesIngreso = Record<PeriodoIngreso, PuntoIngreso[]>;

/** Pagos confirmados sumados en los últimos 7 días, 8 semanas (lunes a domingo) y 6 meses; lo actual va al final. */
export function seriesIngresos(pagos: Array<{ fecha_pago?: string | null; monto?: number | string | null }>, hoy: string, lang: string): SeriesIngreso {
  const en = lang === 'en';
  const [a = 2026, m = 1] = hoy.split('-').map(Number);
  const utc = (iso: string) => new Date(`${iso}T12:00:00Z`);
  const iso = (f: Date) => f.toISOString().slice(0, 10);
  const mas = (desde: string, dias: number) => iso(new Date(utc(desde).getTime() + dias * 864e5));
  const texto = (dia: string, formato: Intl.DateTimeFormatOptions) => utc(dia).toLocaleDateString(en ? 'en-US' : 'es-MX', { ...formato, timeZone: 'UTC' }).replace(/\./g, '');
  const dia = (d: string) => texto(d, { day: 'numeric', month: 'short' });
  const lunes = weekRangeMX(hoy).start;
  const atras = (n: number) => Array.from({ length: n }, (_, i) => n - 1 - i);

  const series: SeriesIngreso = {
    dia: atras(7).map((i) => { const d = mas(hoy, -i); return { clave: d, corto: i ? texto(d, { weekday: 'short' }) : en ? 'Today' : 'Hoy', nombre: `${en ? '' : 'el '}${dia(d)}`, valor: 0 }; }),
    semana: atras(8).map((i) => { const d = mas(lunes, -7 * i); return { clave: d, corto: i ? dia(d) : en ? 'This' : 'Esta', nombre: `${en ? '' : 'del '}${dia(d)} ${en ? '–' : 'al'} ${dia(mas(d, 6))}`, valor: 0 }; }),
    mes: atras(6).map((i) => { const d = iso(new Date(Date.UTC(a, m - 1 - i, 1, 12))); return { clave: d.slice(0, 7), corto: texto(d, { month: 'short' }), nombre: `${en ? 'in ' : 'en '}${texto(d, { month: 'long' })}`, valor: 0 }; }),
  };
  const buscar = Object.fromEntries(Object.entries(series).map(([k, s]) => [k, new Map(s.map((p) => [p.clave, p]))])) as Record<PeriodoIngreso, Map<string, PuntoIngreso>>;
  for (const p of pagos) {
    const f = String(p.fecha_pago ?? '').slice(0, 10);
    const monto = Number(p.monto) || 0;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || monto <= 0) continue;
    for (const punto of [buscar.dia.get(f), buscar.semana.get(weekRangeMX(f).start), buscar.mes.get(f.slice(0, 7))]) if (punto) punto.valor += monto;
  }
  for (const s of Object.values(series)) for (const p of s) p.valor = Math.round(p.valor * 100) / 100;
  return series;
}
