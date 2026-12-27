// Avisos del socio para la campana: se piden al entrar, cada 60 s y al volver a la pestaña, igual que los del
// gimnasio, para que el número se vea sin abrir el panel. El panel sigue cargando los suyos y los pasa con replace.
import { computed, onMounted, onUnmounted, ref } from 'vue';
// @ts-ignore: módulo JS sin tipos
import { solicitudMiembro, tokenMiembro } from '@/components/Member/memberSesion.js';
import { claveSyncMember, reiniciarNotificacionesGate, sincronizarUnaVez } from '../notificacionesGate';
import { actualizarPreferenciasSonido, claveDeTipo, crearDetectorNuevos, olvidarPreferenciasSonido, sonarAvisos, type PreferenciasSonido } from '@/utils/sonidosNotificacion';
import type { ShellNotification } from './useGymNotifications';

const FRESCA_MS = 20_000;
// Fuera del componente: el contenedor se monta de nuevo en cada pantalla.
let copia: { token: string; items: ShellNotification[]; prefs: PreferenciasSonido | null; at: number } | null = null;
const detector = crearDetectorNuevos<ShellNotification>();

export function useMemberNotifications() {
  const items = ref<ShellNotification[]>([]);
  const prefs = ref<PreferenciasSonido | null>(null);
  let version = 0;
  let reloj: number | null = null;

  /** Cuenta lo mismo que enseña el panel: sin los tipos que el socio apagó. */
  const unread = computed(() => {
    if (prefs.value?.settings?.inApp === false) return 0;
    const apagados = new Set((prefs.value?.types || []).filter((t) => t.value === false).map((t) => claveDeTipo(t.key)));
    return items.value.filter((n) => !n.read && !apagados.has(claveDeTipo(n.type))).length;
  });

  const guardar = (lista: unknown, preferencias?: PreferenciasSonido | null, at = Date.now()) => {
    items.value = Array.isArray(lista) ? (lista as ShellNotification[]) : [];
    if (preferencias) { prefs.value = preferencias; actualizarPreferenciasSonido(preferencias); }
    copia = { token: tokenMiembro(), items: items.value, prefs: prefs.value, at };
    const nuevos = detector.nuevos(items.value);
    if (nuevos.length) void sonarAvisos(nuevos, 'm');
  };

  const cargar = async () => {
    const token = tokenMiembro();
    if (!token) return;
    if (copia && copia.token !== token) { copia = null; detector.reiniciar(); }
    if (copia) {
      items.value = copia.items;
      prefs.value = copia.prefs;
      if (Date.now() - copia.at < FRESCA_MS) return;
    }
    const actual = ++version;
    try {
      await sincronizarUnaVez(claveSyncMember(token), async () => { await solicitudMiembro('/api/member/notificaciones/sincronizar', { method: 'POST' }); }).catch(() => {});
      const d: { notifications?: unknown; preferences?: PreferenciasSonido } = await solicitudMiembro(`/api/member/notificaciones?idioma=${localStorage.getItem('member-idioma') === 'en' ? 'en' : 'es'}`);
      if (actual === version) guardar(d?.notifications, d?.preferences);
    } catch { /* La campana se queda con lo último; el panel sí muestra el error. */ }
  };

  const alVolver = () => { if (document.visibilityState === 'visible') void cargar(); };
  onMounted(() => {
    void cargar();
    reloj = window.setInterval(() => { if (!document.hidden) void cargar(); }, 60_000);
    document.addEventListener('visibilitychange', alVolver);
  });
  onUnmounted(() => {
    version++;
    if (reloj !== null) window.clearInterval(reloj);
    document.removeEventListener('visibilitychange', alVolver);
  });

  const nada = () => {};
  return {
    items, unread, markRead: nada, toggleRead: nada, remove: nada,
    refreshForBranch: () => { if (copia) copia.at = 0; void cargar(); },
    // Lo que el panel acaba de cargar o cambiar; gana sobre una consulta que venga en camino.
    replace: (lista: unknown, preferencias?: PreferenciasSonido) => { version++; guardar(lista, preferencias); },
    reset: () => { version++; items.value = []; prefs.value = null; copia = null; detector.reiniciar(); reiniciarNotificacionesGate(); olvidarPreferenciasSonido(); },
  };
}
