// Datos del contenedor (GymShell) para el entrenador: sus sedes asignadas y su nombre.
// Salen de /api/coach/resumen (el entrenador no entra a /api/gym/*). Mismo contrato que
// useGymBranch + useGymIdentity, así las piezas del shell no distinguen el rol.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { tx } from '@/composables/useUiLang';
import type { GymBranch } from './useGymBranch';
import { aplicarPreferenciasCoach, coachApi, resumenCoach, coachSesion, elegirSedeCoach, fechaCorta, type PreferenciasCoach } from '@/components/GYM_COACH/coachApi';

interface ResumenCabecera { entrenador?: { nombre?: string; foto?: string | null }; gimnasio?: string | null; sede_id?: number; sedes?: Array<{ id: number; nombre: string }>; preferencias?: Partial<PreferenciasCoach> }

// Notificaciones del entrenador (/api/coach/notificaciones): hechos reales con su fecha.
// Leídas, quitadas y tipos silenciados se guardan por sede en este equipo.
export type TipoNotificacion = 'aviso' | 'clase' | 'tarea' | 'sesion' | 'plan' | 'membresia' | 'ausencia' | 'cumple';
interface NotificacionCruda { id: string; tipo: TipoNotificacion; fecha: string; nombre: string; mensaje?: string; cliente_id?: number; actividad_id?: number; hora?: string; reservas?: number; capacidad?: number; atrasada?: boolean; sesion?: string; esfuerzo?: number | null; comentario?: string | null; plan?: string; limite?: string; dias?: number }
export interface CoachNotificacion { id: string; tipo: TipoNotificacion; fecha: string; title: string; message: string; etiqueta: string; read: boolean; to: RouteLocationRaw; clienteId?: number }
interface EstadoNotis { leidas: string[]; ocultas: string[]; silenciados: TipoNotificacion[] }
const claveLeidas = (sede: number) => `ff-coach-notis-${sede}`;
const leerEstado = (sede: number): EstadoNotis => {
  const lista = <T,>(x: unknown): T[] => (Array.isArray(x) ? x as T[] : []);
  try { const v = JSON.parse(localStorage.getItem(claveLeidas(sede)) || '{}'); return { leidas: lista(v.leidas), ocultas: lista(v.ocultas), silenciados: lista(v.silenciados) }; } catch { return { leidas: [], ocultas: [], silenciados: [] }; }
};

/** Texto y destino de cada notificación en el idioma activo. */
const presentar = (n: NotificacionCruda, hoy: string): Omit<CoachNotificacion, 'read'> => {
  const socio = (tab?: string): RouteLocationRaw => ({ name: 'GYM_COACH-clientes', query: { socio: String(n.cliente_id), ...(tab ? { tab } : {}) } });
  const base = { id: n.id, tipo: n.tipo, fecha: n.fecha, clienteId: n.cliente_id };
  const limite = fechaCorta(n.limite);
  switch (n.tipo) {
    case 'aviso': return { ...base, title: n.nombre, message: n.mensaje || '', etiqueta: tx('Agenda', 'Schedule'), to: { name: 'GYM_COACH-agenda' } };
    case 'clase': return { ...base, title: tx(`${n.nombre} a las ${n.hora}`, `${n.nombre} at ${n.hora}`), message: tx(`Das esta clase hoy. ${n.reservas} de ${n.capacidad} lugares apartados.`, `You teach this class today. ${n.reservas} of ${n.capacidad} spots booked.`), etiqueta: tx('Clase', 'Class'), to: { name: 'GYM_COACH-agenda', query: { clase: String(n.actividad_id), fecha: hoy } } };
    case 'tarea': return { ...base, title: n.nombre, message: n.atrasada ? tx('Este pendiente ya se pasó de su fecha.', 'This to-do is overdue.') : tx('Pendiente para hoy.', 'Due today.'), etiqueta: tx('Pendiente', 'To-do'), to: { name: 'GYM_COACH-dashboard' } };
    case 'sesion': return { ...base, title: tx(`${n.nombre} entrenó`, `${n.nombre} trained`), message: [n.sesion, n.esfuerzo ? tx(`esfuerzo ${n.esfuerzo} de 10`, `effort ${n.esfuerzo} of 10`) : '', n.comentario ? `“${n.comentario}”` : ''].filter(Boolean).join(' · '), etiqueta: tx('Sesión', 'Session'), to: socio('plan') };
    case 'plan': return { ...base, title: (n.limite || '') < hoy ? tx(`Terminó el plan de ${n.nombre}`, `${n.nombre}’s plan ended`) : tx(`El plan de ${n.nombre} está por terminar`, `${n.nombre}’s plan is ending soon`), message: tx(`«${n.plan}» termina el ${limite}. Prepara el siguiente.`, `“${n.plan}” ends ${limite}. Get the next one ready.`), etiqueta: tx('Plan', 'Plan'), to: socio('plan') };
    case 'membresia': return { ...base, title: tx(`Vence la membresía de ${n.nombre}`, `${n.nombre}’s membership expires`), message: tx(`Su acceso termina el ${limite}. Recuérdale renovar en recepción.`, `Access ends ${limite}. Remind them to renew at the front desk.`), etiqueta: tx('Membresía', 'Membership'), to: socio() };
    case 'cumple': return { ...base, title: tx(`Hoy cumple años ${n.nombre}`, `It’s ${n.nombre}’s birthday`), message: tx('Un mensaje corto siempre se agradece.', 'A short message goes a long way.'), etiqueta: tx('Cumpleaños', 'Birthday'), to: { name: 'GYM_COACH-avisos', query: { socio: String(n.cliente_id) } } };
    default: return { ...base, title: tx(`${n.nombre} no ha venido`, `${n.nombre} hasn’t visited`), message: tx(`Lleva ${n.dias} días sin entrenar en el gimnasio.`, `${n.dias} days since the last visit.`), etiqueta: tx('Ausencia', 'Absence'), to: socio() };
  }
};

export function useCoachShell() {
  const crudas = ref<NotificacionCruda[]>([]);
  const hoy = ref('');
  const estado = ref(leerEstado(0));
  const errorNotis = ref(false);
  const cargarNotificaciones = async () => {
    try {
      const d = await coachApi<{ hoy: string; notificaciones: NotificacionCruda[] }>('/notificaciones');
      estado.value = leerEstado(coachSesion.sedeId);
      hoy.value = d.hoy;
      crudas.value = d.notificaciones || [];
      errorNotis.value = false;
    } catch { errorNotis.value = true; }
  };
  const guardarEstado = () => { try { localStorage.setItem(claveLeidas(coachSesion.sedeId), JSON.stringify(estado.value)); } catch { /* sin almacenamiento */ } };
  const items = computed<CoachNotificacion[]>(() => crudas.value
    .filter((n) => !estado.value.ocultas.includes(n.id) && !estado.value.silenciados.includes(n.tipo))
    .map((n) => ({ ...presentar(n, hoy.value), read: estado.value.leidas.includes(n.id) })));
  const unread = computed(() => items.value.filter((n) => !n.read).length);
  const vigentes = () => new Set(crudas.value.map((n) => n.id));
  const markRead = (ids: string[]) => { const v = vigentes(); estado.value = { ...estado.value, leidas: [...new Set([...estado.value.leidas.filter((i) => v.has(i)), ...ids])] }; guardarEstado(); };
  const toggleRead = (id: string) => { const l = estado.value.leidas; estado.value = { ...estado.value, leidas: l.includes(id) ? l.filter((i) => i !== id) : [...l, id] }; guardarEstado(); };
  const remove = (ids: string[]) => { const v = vigentes(); estado.value = { ...estado.value, leidas: estado.value.leidas.filter((i) => v.has(i)), ocultas: [...new Set([...estado.value.ocultas.filter((i) => v.has(i)), ...ids])] }; guardarEstado(); };
  const silenciar = (tipo: TipoNotificacion) => { const l = estado.value.silenciados; estado.value = { ...estado.value, silenciados: l.includes(tipo) ? l.filter((t) => t !== tipo) : [...l, tipo] }; guardarEstado(); };
  const restaurar = () => { estado.value = { ...estado.value, ocultas: [] }; guardarEstado(); };
  const silenciados = computed(() => estado.value.silenciados);
  const ocultas = computed(() => estado.value.ocultas.length);

  const branches = ref<GymBranch[]>([]);
  const nombre = ref('');
  const foto = ref<string | null>(null);
  const gimnasio = ref('');

  const current = computed(() => branches.value.find((b) => Number(b.ID_Sede) === coachSesion.sedeId) || branches.value[0] || null);
  const branchId = computed(() => (current.value ? Number(current.value.ID_Sede) : coachSesion.sedeId));
  const branchName = computed(() => (current.value?.Sede_Colonia as string | undefined) || gimnasio.value || 'Sede asignada');
  const canSwitch = computed(() => branches.value.length > 1);

  const cargar = async () => {
    try {
      const d = await resumenCoach<ResumenCabecera>();
      nombre.value = d.entrenador?.nombre || '';
      coachSesion.nombre = nombre.value;
      coachSesion.gimnasio = d.gimnasio || '';
      foto.value = d.entrenador?.foto || null;
      gimnasio.value = d.gimnasio || '';
      branches.value = (d.sedes || []).map((s) => ({ ID_Sede: s.id, Sede_Colonia: s.nombre }));
      aplicarPreferenciasCoach(d.preferencias);
      // Sin sede elegida en esta sesión: la predeterminada de Configuración (si sigue asignada) o la del backend.
      if (!coachSesion.sedeId) {
        const pref = Number(d.preferencias?.sede_predeterminada || 0);
        const valida = pref > 0 && branches.value.some((b) => Number(b.ID_Sede) === pref);
        if (valida || d.sede_id) elegirSedeCoach(valida ? pref : Number(d.sede_id));
      }
      void cargarNotificaciones();
    } catch { /* cada vista muestra su propio error; la cabecera queda con los valores por defecto */ }
  };

  const sync = () => false;
  const selectBranch = (branch: GymBranch): boolean => {
    const id = Number(branch?.ID_Sede);
    if (!branches.value.some((b) => Number(b.ID_Sede) === id) || id === coachSesion.sedeId) return false;
    elegirSedeCoach(id); // las vistas del entrenador se recargan con la clave por sede
    return true;
  };

  const name = computed(() => nombre.value || 'Entrenador');
  const initials = computed(() => name.value.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0] || '').join('').toLocaleUpperCase('es-MX') || '—');

  const onPerfil = () => { void cargar(); };
  watch(() => coachSesion.sedeId, (nueva, anterior) => { if (nueva && anterior) void cargarNotificaciones(); });
  // Se actualizan solas cada 5 minutos con la pantalla visible, y al abrir el panel.
  let reloj: number | undefined;
  onMounted(() => { reloj = window.setInterval(() => { if (!document.hidden) void cargarNotificaciones(); }, 300_000); });
  onUnmounted(() => window.clearInterval(reloj));
  onMounted(() => { void cargar(); window.addEventListener('sahwa:coach-profile-updated', onPerfil); });
  onUnmounted(() => window.removeEventListener('sahwa:coach-profile-updated', onPerfil));

  return {
    branch: { branches, current, branchId, branchName, canSwitch, sync, selectBranch },
    identity: { name, initials, foto },
    notificaciones: { items, unread, hoy, silenciados, ocultas, error: errorNotis, markRead, toggleRead, remove, silenciar, restaurar, recargar: cargarNotificaciones },
  };
}
