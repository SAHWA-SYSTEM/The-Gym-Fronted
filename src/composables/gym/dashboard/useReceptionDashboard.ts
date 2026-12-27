// Datos del Dashboard de Recepción: sede autorizada de la sesión, entradas del día,
// accesos recientes y membresías por vencer.
import { usarRegion } from '@/utils/region';
import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { buildWeek, dashRequest, dashToken, DASH_API, fechaBreve, horarioDe, initialsOf, sedeIdFromEvent, todayMX, validSedeId } from './dashboardApi';
import { emptyLocation, locationFromSede, type BranchLocation } from './useBranchMap';
import type { DashActivity } from '@/components/GYM/Dashboard/dashTypes';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ROLE = 'GYM_RECEPCIONIST' as const;
const SESSION_KEYS = ['gym_account', 'user', 'auth', 'session'];

const readJson = (storage: Storage, key: string): any => {
  try {
    return JSON.parse(storage.getItem(key) || 'null');
  } catch {
    return null;
  }
};

const sessionSedes = (): any[] => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of SESSION_KEYS) {
      const data = readJson(storage, key);
      const found = [data?.usuario?.sedes, data?.sedes, data?.user?.sedes, data?.data?.usuario?.sedes]
        .find((list) => Array.isArray(list) && list.length);
      if (found) return found;
    }
  }
  return [];
};

const sessionBranchId = (): number => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of SESSION_KEYS) {
      const data = readJson(storage, key);
      const id = validSedeId(data?.usuario?.sede_id ?? data?.usuario?.ID_Sede ?? data?.sede_id ?? data?.ID_Sede ?? data?.user?.sede_id);
      if (id) return id;
    }
  }
  return 0;
};

const authorizedIds = () => sessionSedes().map((s) => validSedeId(s.ID_Sede ?? s.id ?? s.sede_id)).filter(Boolean);
const permitted = (id: number) => !!validSedeId(id) && (!authorizedIds().length || authorizedIds().includes(id));

const storedSede = (): number => {
  const assigned = sessionBranchId();
  if (permitted(assigned)) return assigned;
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['selected_sede_id', 'sede_id', 'ID_Sede', 'selectedSedeId']) {
      const id = Number(storage.getItem(key));
      if (permitted(id)) return id;
    }
  }
  return authorizedIds()[0] || 0;
};

export interface ReceptionIdentity { name: string; logoUrl: string | null; coverUrl: string | null; location: BranchLocation }

export interface ExpiringClient { id: number; initials: string; name: string; plan: string; due: string }

export function useReceptionDashboard(tx: (es: string, en: string) => string) {
  const route = useRoute();
  const activeSede = ref(0);

  const sedeId = (): number => {
    if (permitted(activeSede.value)) return activeSede.value;
    const query = Number(route.query.sede_id);
    return permitted(query) ? query : storedSede();
  };

  const persistBranch = (id: number) => {
    if (!permitted(id)) return;
    activeSede.value = id;
    sessionStorage.setItem('selected_sede_id', String(id));
  };

  /** Si la sesión no trae sede, la pide al perfil de autenticación. */
  const resolveBranchFromApi = async (): Promise<number> => {
    if (sedeId()) return sedeId();
    const token = dashToken(ROLE);
    if (!token) return 0;
    try {
      const response = await fetch(`${DASH_API}/api/auth/perfil`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, cache: 'no-store',
      });
      if (!response.ok) return 0;
      const data = await response.json();
      const sedes: any[] = data.sedes || data.usuario?.sedes || [];
      const assigned = validSedeId(data.sede_id ?? data.ID_Sede ?? data.usuario?.sede_id ?? sedes[0]?.ID_Sede ?? 0);
      if (assigned && (!sedes.length || sedes.some((s) => Number(s.ID_Sede) === assigned))) {
        persistBranch(assigned);
        return assigned;
      }
    } catch (error) {
      console.warn('No se pudo recuperar la sede de la sesión:', error);
    }
    return 0;
  };

  /* ---------- Identidad de la sede ---------- */
  const identity = ref<ReceptionIdentity>({ name: 'Mi gimnasio', logoUrl: null, coverUrl: null, location: emptyLocation() });
  const loadingIdentity = ref(false);
  const identityError = ref('');
  let identitySeq = 0;

  const loadIdentity = async () => {
    const current = ++identitySeq;
    const id = sedeId() || (await resolveBranchFromApi());
    loadingIdentity.value = true;
    identityError.value = '';
    if (!id) {
      identityError.value = tx('Selecciona una sede para consultar su ubicación.', 'Select a branch to see its location.');
      loadingIdentity.value = false;
      return;
    }
    try {
      const data = await dashRequest(ROLE, `/api/gym/identidad-visual?sede_id=${id}`);
      if (current !== identitySeq) return;
      const info = data.gimnasio || {};
      usarRegion(info);
      identity.value = {
        name: String(info.nombre || 'Mi gimnasio'),
        logoUrl: info.logo_url || null,
        coverUrl: info.portada_url || null,
        location: locationFromSede(data.sede || {}, `Sede ${id}`),
      };
    } catch (error) {
      if (current === identitySeq) identityError.value = (error as Error)?.message || 'No se pudo cargar la información del gimnasio.';
    } finally {
      if (current === identitySeq) loadingIdentity.value = false;
    }
  };

  /* ---------- Inscripciones y asistencias ---------- */
  const inscripciones = ref<any[]>([]);
  const asistencias = ref<any[]>([]);
  const clientsLoaded = ref(false);
  const accessLoaded = ref(false);

  const loadMetrics = async () => {
    const id = sedeId() || (await resolveBranchFromApi());
    if (!id || !dashToken(ROLE)) return;
    const [ingresos, semana] = await Promise.allSettled([
      dashRequest(ROLE, `/api/gym/ingresos?sede_id=${id}`),
      dashRequest(ROLE, `/api/gym/asistencias-semana?sede_id=${id}`),
    ]);
    if (id !== sedeId()) return;
    if (ingresos.status === 'fulfilled' && Array.isArray(ingresos.value.inscripciones)) {
      inscripciones.value = ingresos.value.inscripciones;
      clientsLoaded.value = true;
    } else {
      inscripciones.value = [];
      clientsLoaded.value = false;
    }
    if (semana.status === 'fulfilled' && Array.isArray(semana.value.asistencias)) {
      asistencias.value = semana.value.asistencias;
      accessLoaded.value = true;
    } else {
      asistencias.value = [];
      accessLoaded.value = false;
    }
  };

  /* ---------- Estado abierto/cerrado (solo consulta) ---------- */
  const isOpen = ref<boolean | null>(null);
  const horario = ref('');
  const loadStatus = async () => {
    const id = sedeId();
    if (!id) return;
    try {
      const data = await dashRequest(ROLE, `/api/gym/estado?sede_id=${id}`);
      if (id !== sedeId()) return;
      isOpen.value = data?.estado?.abierto === undefined || data?.estado?.abierto === null ? null : Boolean(data.estado.abierto);
      horario.value = horarioDe(data?.estado);
    } catch {
      if (id === sedeId()) isOpen.value = null;
    }
  };

  const refreshAll = () => {
    void loadIdentity();
    void loadMetrics();
    void loadStatus();
  };

  const todayEntries = computed(() => {
    if (!accessLoaded.value) return '—';
    const { today } = todayMX();
    return new Set(asistencias.value.filter((a) => String(a.fecha || '').slice(0, 10) === today).map((a) => Number(a.ID_Inscripto))).size;
  });

  const week = computed(() => buildWeek(asistencias.value, accessLoaded.value, tx('es', 'en')));

  const expiring = computed<ExpiringClient[]>(() => (!clientsLoaded.value ? [] : inscripciones.value
    .filter((r) => r.estatus_inscripcion === 'Próximo a vencer')
    .slice(0, 8)
    .map((r) => {
      const name = String(r.nombre || 'Cliente');
      return {
        id: Number(r.ID_Inscripto), initials: initialsOf(name), name,
        plan: r.plan || r.paquete || r.Nombre_Paquete || tx('Membresía', 'Membership'),
        due: r.fecha_vencimiento ? `${tx('Vence', 'Expires')} ${fechaBreve(r.fecha_vencimiento, tx('es', 'en')).replace(/^(Hoy|Ayer|Today|Yesterday)$/, (d) => d.toLowerCase())}` : tx('Próximo a vencer', 'Expiring soon'),
      };
    })));

  const recentAccess = computed<DashActivity[]>(() => (!accessLoaded.value ? [] : [...asistencias.value]
    .filter((r) => r.fecha)
    .reverse()
    .slice(0, 6)
    .map((r) => {
      const name = String(inscripciones.value.find((i) => Number(i.ID_Inscripto) === Number(r.ID_Inscripto))?.nombre || 'Cliente');
      return { initials: initialsOf(name), name, text: tx('Asistencia registrada', 'Registered attendance'), time: fechaBreve(r.fecha, tx('es', 'en')), type: 'access' as const };
    })));

  /* ---------- Eventos ---------- */
  const onBranchChanged = (event: Event) => {
    const id = sedeIdFromEvent(event) || storedSede();
    if (permitted(id)) persistBranch(id);
    refreshAll();
  };
  const onProfileUpdated = (event: Event) => {
    const id = Number((event as CustomEvent).detail?.sede_id || 0);
    if (!id || id === sedeId()) void loadIdentity();
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') refreshAll();
  };
  watch(() => route.query.sede_id, () => {
    activeSede.value = 0;
    refreshAll();
  });

  onMounted(() => {
    window.addEventListener('sahwa:branch-changed', onBranchChanged);
    window.addEventListener('sede-changed', onBranchChanged);
    window.addEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('sahwa:gym-hours-updated', loadStatus);
    refreshAll();
  });
  onUnmounted(() => {
    identitySeq++;
    window.removeEventListener('sahwa:branch-changed', onBranchChanged);
    window.removeEventListener('sede-changed', onBranchChanged);
    window.removeEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('sahwa:gym-hours-updated', loadStatus);
  });

  return {
    sedeId, identity, loadingIdentity, identityError, clientsLoaded, accessLoaded, isOpen, horario, todayEntries, week, expiring, recentAccess,
    onAttendanceRegistered: refreshAll,
  };
}
