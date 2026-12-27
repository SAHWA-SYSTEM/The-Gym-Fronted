// Notificaciones del panel: sincroniza y consulta cada 60 s, al volver a la
// pestaña y al cambiar de sucursal. Una versión descarta respuestas viejas.
// Los avisos nuevos suenan con el tono de su tipo (src/utils/sonidosNotificacion.ts).
import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';
import { campanaTodasSedes } from './campanaTodasSedes';
import { SHELL_API_BASE, shellSedeId, shellToken } from './gymShellSession';
import { claveSyncGym, reiniciarNotificacionesGate, sincronizarUnaVez } from '../notificacionesGate';
import { actualizarPreferenciasSonido, crearDetectorNuevos, olvidarPreferenciasSonido, sonarAvisos } from '@/utils/sonidosNotificacion';

// Última lista por rol + sede: al cambiar de pantalla (GymShell se vuelve a montar) se
// muestra al instante y no se vuelve a pedir si es reciente.
const LISTA_FRESCA_MS = 20_000;
const ultimaLista = new Map<string, { items: ShellNotification[]; at: number }>();

// Mismo contrato que espera NotificationsPanel.
export interface ShellNotification {
  id: number | string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type?: 'payment' | 'membership' | 'client' | 'schedule' | 'system';
  date?: string | Date;
  sede_id?: number;
  sede?: string;
}

export function useGymNotifications(role: string, branchId: Ref<number>) {
  const items = ref<ShellNotification[]>([]);
  // "Todas mis sedes" (compartido con el panel): el contador cuenta los avisos de todas.
  const campana = campanaTodasSedes(role);
  let version = 0;
  let timer: number | null = null;
  let claveActual = '';
  // Avisos nuevos desde la última lista de esta sede (la primera lista solo se memoriza).
  const detector = crearDetectorNuevos<ShellNotification>();
  let claveDetector = '';
  const avisarNuevos = (lista: ShellNotification[]) => {
    if (claveDetector !== claveActual) {
      detector.reiniciar();
      claveDetector = claveActual;
    }
    const nuevos = detector.nuevos(lista);
    if (nuevos.length) void sonarAvisos(nuevos, 'g');
  };

  // Lo que se marca o borra en el panel también actualiza la copia compartida.
  const guardarCopia = () => {
    const previa = ultimaLista.get(claveActual);
    if (previa) ultimaLista.set(claveActual, { items: items.value, at: previa.at });
  };

  const unread = computed(() => items.value.filter((n) => !n.read).length);

  const fetchAll = async (sync = false, force = false): Promise<void> => {
    const current = ++version;
    const token = shellToken(role);
    const sede = shellSedeId(branchId.value);
    if (!token || !sede || !SHELL_API_BASE) {
      items.value = [];
      return;
    }
    const clave = claveSyncGym(sede, token);
    // La sincronización es por sede (clave), la lista guardada distingue "todas mis sedes".
    claveActual = clave + campana.query();
    const previa = ultimaLista.get(claveActual);
    if (previa) {
      items.value = previa.items;
      avisarNuevos(items.value);
    }
    if (!force && previa && Date.now() - previa.at < LISTA_FRESCA_MS) return;
    const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` };
    try {
      if (sync) {
        // Una sola sincronización por rol + sede cada 45 s, compartida con el panel y con Web Push.
        await sincronizarUnaVez(clave, async () => {
          const res = await fetch(`${SHELL_API_BASE}/api/gym/notificaciones/sincronizar`, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ sede_id: sede }),
            cache: 'no-store',
          });
          if (!res.ok) throw new Error(`Sincronización: HTTP ${res.status}`);
        });
      }
      const res = await fetch(`${SHELL_API_BASE}/api/gym/notificaciones?sede_id=${sede}${campana.query()}`, { headers, cache: 'no-store' });
      if (!res.ok) throw new Error(`Consulta: HTTP ${res.status}`);
      const data = await res.json();
      if (current === version && sede === shellSedeId(branchId.value)) {
        items.value = Array.isArray(data.notifications) ? data.notifications : [];
        ultimaLista.set(claveActual, { items: items.value, at: Date.now() });
        if (data.preferences) actualizarPreferenciasSonido(data.preferences);
        avisarNuevos(items.value);
      }
    } catch (error) {
      console.warn(`[${role}] No se pudieron cargar las notificaciones:`, error);
    }
  };

  const refreshForBranch = () => {
    version++;
    items.value = [];
    void fetchAll(true, true);
  };

  // Al volver a la app (p. ej. tras pagar con Stripe o abrir otra app) se refresca como mucho
  // una vez cada 45 s: sincronizarUnaVez descarta los regresos seguidos.
  const onVisible = () => {
    if (document.visibilityState === 'visible') void fetchAll(true);
  };

  /** Detiene las consultas en curso y vacía la lista (al cerrar sesión). */
  const reset = () => {
    version++;
    items.value = [];
    ultimaLista.clear();
    reiniciarNotificacionesGate();
    detector.reiniciar();
    olvidarPreferenciasSonido();
  };

  // Eventos del panel de notificaciones
  const replace = (list: unknown) => {
    if (Array.isArray(list)) items.value = list;
    guardarCopia();
    avisarNuevos(items.value);
  };
  const markRead = (ids: Array<number | string>) => {
    items.value.forEach((n) => {
      if (ids.includes(n.id)) n.read = true;
    });
    guardarCopia();
  };
  const toggleRead = (id: number | string) => {
    const item = items.value.find((n) => n.id === id);
    if (item) item.read = !item.read;
    guardarCopia();
  };
  const remove = (ids: Array<number | string>) => {
    items.value = items.value.filter((n) => !ids.includes(n.id));
    guardarCopia();
  };

  watch(campana.todas, () => refreshForBranch());

  onMounted(() => {
    void fetchAll(true);
    timer = window.setInterval(() => {
      if (!document.hidden) void fetchAll(true);
    }, 60000);
    document.addEventListener('visibilitychange', onVisible);
  });

  onUnmounted(() => {
    version++;
    if (timer !== null) window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  });

  return { items, unread, refreshForBranch, reset, replace, markRead, toggleRead, remove };
}
