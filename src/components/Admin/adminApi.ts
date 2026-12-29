// Panel de SAHWA: tipos, nombres y peticiones que comparten la lista y la ficha de un gimnasio.
import { PLANES } from '@/landing/planes';
import { tx } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';

export type Estado = 'Activo' | 'Pendiente' | 'Pausado' | 'Suspendido' | 'Eliminado' | 'Vencido';
export type Filtro = '' | Estado | 'PorVencer';
export type Metodo = 'Efectivo' | 'Transferencia' | 'Tarjeta' | 'Otro';
export interface Gym {
  id: number; nombre: string; propietario: string; correo: string | null; celular: string | null; pais: string; ciudad: string; plan: string; estado: Estado; motivo: string; estado_desde: string | null;
  vigente_hasta: string | null; dias: number | null; creado_en: string; sedes: number; socios: number; ultimo_uso: string | null; ultimo_pago: { fecha: string; monto: number } | null;
}
export interface Resumen { gimnasios: number; activos: number; pendientes: number; pausados: number; suspendidos: number; vencidos: number; eliminados: number; nuevos: number; paises: number; por_vencer: number; sedes: number; socios: number; cobrado_mes: number; cobrado_antes: number; meses?: { mes: string; monto: number }[]; planes?: { plan: string; n: number }[] }
export interface Movimiento { id: number; actor: string; cambios: Record<string, [string | null, string | null]>; motivo: string; creado_en: string }
export interface Pago { id: number; plan: string; meses: number; monto: number; metodo: Metodo; pagado_en: string; desde: string; hasta: string | null; nota: string; anulado: boolean }
export interface Ficha { gimnasio: Gym; movimientos: Movimiento[]; pagos: Pago[] }

export const pedir = <T,>(ruta: string, o: Record<string, unknown> = {}) => apiFetch<T>(`/api/admin/${ruta}`, { token: getGymToken(), ...o });

export const nombreEstado = (e: string) => ({
  Activo: tx('Al corriente', 'Up to date'), Pendiente: tx('Por activar', 'To activate'), Pausado: tx('En pausa', 'Paused'), Suspendido: tx('Bloqueado', 'Blocked'), Vencido: tx('Debe', 'Overdue'),
  Eliminado: tx('En la papelera', 'In the trash'), Borrado: tx('Borrado', 'Deleted'),
})[e] ?? e;
export const nombrePlan = (p: string) => PLANES.find((x) => x.id === p)?.nombre() ?? p;
export const nombreMetodo = (m: Metodo) => ({ Efectivo: tx('Efectivo', 'Cash'), Transferencia: tx('Transferencia', 'Bank transfer'), Tarjeta: tx('Tarjeta', 'Card'), Otro: tx('Otro', 'Other') })[m];
export const esPermanente = (p: string) => PLANES.find((x) => x.id === p)?.tipo === 'unico';
/** Las mensualidades de SAHWA se cobran en pesos mexicanos, sin importar la moneda del gimnasio. */
export const pesos = (n: number) => new Intl.NumberFormat(idioma.value === 'es' ? 'es-MX' : idioma.value, { style: 'currency', currency: 'MXN', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
export const fecha = (f: string | null) => (f ? new Intl.DateTimeFormat(idioma.value, { dateStyle: 'medium', ...(f.length === 10 && { timeZone: 'UTC' }) }).format(new Date(f.length === 10 ? `${f}T00:00:00Z` : f)) : '—');
/** Cómo va su mensualidad, en palabras. Los días los cuenta el servidor. */
export function vencimiento(g: Gym): string {
  if (g.vigente_hasta === null || g.dias === null) return tx('Sin fecha límite', 'No end date');
  if (g.estado === 'Pausado') return tx('Sus días están guardados', 'Its days are kept');
  if (g.dias < 0) return g.dias === -1 ? tx('Venció ayer', 'Expired yesterday') : tx(`Venció hace ${-g.dias} días`, `Expired ${-g.dias} days ago`);
  if (g.dias === 0) return tx('Vence hoy', 'Expires today');
  return g.dias === 1 ? tx('Vence mañana', 'Expires tomorrow') : tx(`Vence en ${g.dias} días`, `Expires in ${g.dias} days`);
}
/** Lo que paga cada mes un plan; los permanentes y la prueba no pagan mensualidad. */
export const mensualidad = (p: string) => { const x = PLANES.find((y) => y.id === p); return x?.tipo === 'mes' ? x.precio : 0; };
export const porVencer = (g: Gym) => g.estado === 'Activo' && g.dias !== null && g.dias <= 7;
/** Color y etiqueta de la cuenta: «por vencer» es un aviso, no un estado del servidor. */
export const tonoEstado = (g: Gym) => (porVencer(g) ? 'warning' : ({ Activo: 'success', Pendiente: 'info', Vencido: 'danger', Suspendido: 'danger' } as Record<string, string>)[g.estado] ?? 'muted');
export const etiqueta = (g: Gym) => (porVencer(g) ? tx('Por vencer', 'Expiring soon') : nombreEstado(g.estado));
/** Cuánto le queda de su periodo, de 0 a 1 (la prueba dura 7 días; lo demás se mide contra un mes). */
export const queda = (g: Gym) => (g.dias === null ? 1 : Math.min(1, Math.max(0, g.dias / (g.plan === 'prueba' ? 7 : 30))));
/** Recordatorio ya escrito: se abre WhatsApp y quien administra decide si lo manda. */
export function recordatorio(g: Gym): string {
  const n = g.celular?.replace(/\D/g, '');
  if (!n || g.dias === null || !['Activo', 'Vencido'].includes(g.estado)) return '';
  const cuando = fecha(g.vigente_hasta);
  const t = g.dias < 0 ? tx(`Hola, ${g.propietario}. La mensualidad de SAHWA de ${g.nombre} venció el ${cuando}. ¿Te ayudo a renovarla?`, `Hi, ${g.propietario}. The SAHWA monthly fee for ${g.nombre} expired on ${cuando}. Can I help you renew it?`)
    : tx(`Hola, ${g.propietario}. La mensualidad de SAHWA de ${g.nombre} vence el ${cuando}. ¿Te ayudo a renovarla?`, `Hi, ${g.propietario}. The SAHWA monthly fee for ${g.nombre} expires on ${cuando}. Can I help you renew it?`);
  return `https://wa.me/${n}?text=${encodeURIComponent(t)}`;
}
