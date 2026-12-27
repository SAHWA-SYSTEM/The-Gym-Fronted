// Datos del Dashboard del Gerente: solo su sucursal asignada (gym_account.usuario.sedes),
// ocupación, asistencias, alertas de cobranza y estado abierto/cerrado (solo lectura).
import { usarRegion } from '@/utils/region';
import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { buildWeek, dashRequest, fechaBreve, formatMoney, horarioDe, initialsOf, sedeIdFromEvent, todayMX, validSedeId, weekTotal } from './dashboardApi';
import { emptyLocation, locationFromSede, type BranchLocation } from './useBranchMap';
import type { DashActivity, DashAlert } from '@/components/GYM/Dashboard/dashTypes';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ROLE = 'GYM_MANAGER' as const;

const readManagerSession = (): any => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['gym_account', 'user', 'auth', 'session']) {
      try {
        const value = JSON.parse(storage.getItem(key) || 'null');
        if (!value || typeof value !== 'object') continue;
        const account = value.usuario || value.user || value;
        if (account && typeof account === 'object' && (account.sedes?.length || account.ID_Sede || account.sede_id)) return account;
      } catch {
        // Sesión no guardada bajo esta clave
      }
    }
  }
  return {};
};

const assignedSedeIds = (): number[] => {
  const account = readManagerSession();
  const list: any[] = Array.isArray(account.sedes) ? account.sedes : [];
  const ids = list.map((s) => validSedeId(s?.ID_Sede ?? s?.sede_id ?? s?.id)).filter(Boolean);
  const own = validSedeId(account.ID_Sede ?? account.sede_id ?? account.id_sede);
  if (own && !ids.includes(own)) ids.push(own);
  return ids;
};

const isAssigned = (id: number) => {
  const assigned = assignedSedeIds();
  return !!id && (!assigned.length || assigned.includes(id));
};

const storedSede = (): number => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id']) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      let item: any = raw;
      try {
        const parsed = JSON.parse(raw);
        item = parsed && typeof parsed === 'object' ? (parsed.ID_Sede ?? parsed.sede_id ?? parsed.id ?? parsed.value) : parsed;
      } catch {
        // Id numérico directo
      }
      const id = validSedeId(item);
      if (isAssigned(id)) return id;
    }
  }
  // La barra superior muestra la primera sede asignada aunque selected_sede_id esté vacío.
  return assignedSedeIds()[0] || 0;
};

const timePart = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '';
  const match = String(value).match(/(?:T|\s|^)([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?/);
  return match ? `${match[1]}:${match[2]}` : '';
};
const minuteOfDay = (value: unknown): number | null => {
  const parts = timePart(value).split(':');
  return parts.length === 2 ? Number(parts[0]) * 60 + Number(parts[1]) : null;
};
const positive = (value: unknown): number | null =>
  value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null;

export interface ManagerIdentity { name: string; logoUrl: string | null; coverUrl: string | null; location: BranchLocation }

export function useManagerDashboard(lang: Ref<string>, tx: (es: string, en: string) => string) {
  const route = useRoute();
  const activeSede = ref(0);

  const sedeId = (): number => {
    const candidate = activeSede.value || validSedeId(route.query.sede_id) || storedSede();
    return isAssigned(candidate) ? candidate : assignedSedeIds()[0] || 0;
  };

  /* ---------- Identidad de la sede ---------- */
  const identity = ref<ManagerIdentity>({ name: 'Mi gimnasio', logoUrl: null, coverUrl: null, location: emptyLocation() });
  const loadingIdentity = ref(false);
  const identityError = ref('');
  const maxCapacity = ref<number | null>(null);
  let identitySeq = 0;

  const loadIdentity = async () => {
    const current = ++identitySeq;
    const id = sedeId();
    loadingIdentity.value = true;
    identityError.value = '';
    maxCapacity.value = null;
    if (!id) {
      identityError.value = 'No se encontró la sucursal asignada en la sesión del gerente. Vuelve a iniciar sesión.';
      loadingIdentity.value = false;
      return;
    }
    try {
      const data = await dashRequest(ROLE, `/api/gym/identidad-visual?sede_id=${id}`).catch((error: Error) => {
        throw new Error(`No se pudo cargar la sede ${id}: ${error.message || 'Consulta no autorizada o no disponible'}`);
      });
      if (current !== identitySeq) return;
      const info = data.gimnasio || {};
      usarRegion(info);
      const branch = data.sede || {};
      maxCapacity.value = positive(branch.aforo_maximo ?? branch.capacidad_maxima ?? branch.capacidad ?? data.aforo_maximo ?? data.capacidad_maxima);
      identity.value = {
        name: String(info.nombre || 'Mi gimnasio'),
        logoUrl: info.logo_url || null,
        coverUrl: info.portada_url || null,
        location: locationFromSede(branch, `Sede ${id}`),
      };
    } catch (error) {
      if (current === identitySeq) identityError.value = (error as Error)?.message || 'No se pudo consultar la identidad de esta sede.';
    } finally {
      if (current === identitySeq) loadingIdentity.value = false;
    }
  };

  /* ---------- Ingresos y asistencias ---------- */
  const inscripciones = ref<any[]>([]);
  const pagos = ref<any[]>([]);
  const asistencias = ref<any[]>([]);
  const incomeLoaded = ref(false);
  const attendanceLoaded = ref(false);
  const metricsError = ref('');
  let metricsSeq = 0;
  let inFlight: { id: number; promise: Promise<void> } | null = null;

  const resetMetrics = () => {
    metricsSeq++;
    inFlight = null;
    incomeLoaded.value = false;
    attendanceLoaded.value = false;
    inscripciones.value = [];
    pagos.value = [];
    asistencias.value = [];
    openLoaded.value = false;
  };

  const loadMetrics = async (): Promise<void> => {
    const id = sedeId();
    if (!id) {
      inscripciones.value = [];
      pagos.value = [];
      asistencias.value = [];
      incomeLoaded.value = false;
      attendanceLoaded.value = false;
      metricsError.value = 'No se encontró la sede asignada.';
      return;
    }
    if (inFlight?.id === id) return inFlight.promise;
    const current = ++metricsSeq;
    const errors: Record<string, string> = {};
    const publish = () => { metricsError.value = Object.values(errors).join(' · '); };
    metricsError.value = '';

    // Cada panel se llena en cuanto responde su API.
    const income = dashRequest(ROLE, `/api/gym/ingresos?sede_id=${id}`).then((data) => {
      if (current !== metricsSeq) return;
      if (!Array.isArray(data.inscripciones)) throw new Error('La API de ingresos no devolvió inscripciones.');
      inscripciones.value = data.inscripciones;
      pagos.value = Array.isArray(data.pagos_confirmados) ? data.pagos_confirmados : [];
      incomeLoaded.value = true;
    }).catch((error: Error) => {
      if (current !== metricsSeq) return;
      incomeLoaded.value = false;
      inscripciones.value = [];
      pagos.value = [];
      errors.ingresos = `Ingresos: ${error?.message || 'Error de conexión'}`;
      publish();
    });
    const attendance = dashRequest(ROLE, `/api/gym/asistencias-semana?sede_id=${id}`).then((data) => {
      if (current !== metricsSeq) return;
      if (!Array.isArray(data.asistencias)) throw new Error('La API de asistencias no devolvió asistencias.');
      asistencias.value = data.asistencias;
      attendanceLoaded.value = true;
    }).catch((error: Error) => {
      if (current !== metricsSeq) return;
      attendanceLoaded.value = false;
      asistencias.value = [];
      errors.asistencia = `Asistencias: ${error?.message || 'Error de conexión'}`;
      publish();
    });
    const promise: Promise<void> = Promise.allSettled([income, attendance])
      .then(() => { if (current === metricsSeq) publish(); })
      .finally(() => { if (inFlight?.promise === promise) inFlight = null; });
    inFlight = { id, promise };
    return promise;
  };

  /* ---------- Estado abierto/cerrado (solo consulta) ---------- */
  const isOpen = ref(false);
  const openLoaded = ref(false);
  const horario = ref('');
  const statusMessage = ref('');

  const loadStatus = async () => {
    const id = sedeId();
    if (!id) return;
    try {
      const data = await dashRequest(ROLE, `/api/gym/estado?sede_id=${id}`);
      if (id !== sedeId()) return;
      isOpen.value = Boolean(data?.estado?.abierto);
      horario.value = horarioDe(data?.estado);
      openLoaded.value = data?.estado?.abierto !== undefined && data?.estado?.abierto !== null;
      const aforo = positive(data?.sede?.aforo_maximo ?? data?.sede?.capacidad_maxima ?? data?.capacidad_maxima ?? data?.aforo_maximo);
      if (aforo !== null) maxCapacity.value = aforo;
      statusMessage.value = '';
    } catch (error) {
      if (id === sedeId()) {
        statusMessage.value = (error as Error)?.message || 'No se pudo consultar el estado.';
        openLoaded.value = false;
        horario.value = '';
        isOpen.value = false;
      }
    }
  };

  const refreshAll = () => {
    void loadIdentity();
    void loadMetrics();
    void loadStatus();
  };

  /* ---------- Cifras de operación ---------- */
  // Solo se usan horas presentes en las respuestas; no se infiere presencia de un registro semanal.
  const operation = computed(() => {
    if (!attendanceLoaded.value) return { inside: null as number | null, peak: null as string | null, average: null as number | null };
    const { today } = todayMX();
    const entryOf = (r: any) => r.hora_entrada ?? r.Fecha_Entrada ?? r.fecha_entrada;
    const exitOf = (r: any) => r.hora_salida ?? r.Fecha_Salida ?? r.fecha_salida;
    const detailed = asistencias.value.filter((r) => r && entryOf(r) != null);
    const todayRows = detailed.filter((r) => String(r.fecha ?? r.Fecha_Entrada ?? r.fecha_entrada ?? '').slice(0, 10) === today);
    const entries = todayRows.filter((r) => minuteOfDay(entryOf(r)) !== null);
    const hasExit = entries.length > 0 && entries.some((r) => 'Fecha_Salida' in r || 'fecha_salida' in r || 'hora_salida' in r);
    const inside = hasExit
      ? new Set(entries.filter((r) => {
        const exit = r.Fecha_Salida ?? r.fecha_salida ?? r.hora_salida;
        return exit === null || exit === '';
      }).map((r) => String(r.ID_Inscripto ?? r.id_inscripto ?? r.ID_Asistencia ?? ''))).size
      : null;
    const byHour = Array<number>(24).fill(0);
    for (const item of detailed) {
      const entry = minuteOfDay(entryOf(item));
      if (entry !== null) byHour[Math.floor(entry / 60)]! += 1;
    }
    const peak = byHour.some(Boolean) ? `${String(byHour.indexOf(Math.max(...byHour))).padStart(2, '0')}:00` : null;
    const durations = detailed.map((r) => {
      const entry = minuteOfDay(entryOf(r));
      const exit = minuteOfDay(exitOf(r));
      return entry !== null && exit !== null && exit >= entry ? exit - entry : null;
    }).filter((v): v is number => v !== null);
    const average = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;
    return { inside, peak, average };
  });

  /** Hay algún dato de ocupación (aforo, entradas con hora o salidas); si no, el panel no se muestra. */
  const hasOccupancy = computed(() => maxCapacity.value !== null || operation.value.inside !== null || operation.value.peak !== null);
  const averageStay = computed(() => {
    const avg = operation.value.average;
    return avg === null ? '—' : `${Math.floor(avg / 60)} h ${avg % 60} min`;
  });
  const accessLabel = computed(() => (!openLoaded.value || statusMessage.value ? '—' : isOpen.value ? tx('Abierto', 'Open') : tx('Cerrado', 'Closed')));
  const occupancyPercent = computed(() =>
    maxCapacity.value && operation.value.inside !== null ? Math.min(100, Math.round((operation.value.inside / maxCapacity.value) * 100)) : 0);
  const occupancyRatio = computed(() => (maxCapacity.value !== null && operation.value.inside !== null ? `${occupancyPercent.value}%` : '—'));
  const capacityLabel = computed(() => (maxCapacity.value === null ? '—' : String(maxCapacity.value)));
  const occupancyInfo = computed(() => {
    if (maxCapacity.value === null) return tx('Aforo no registrado en la información de esta sede', 'Capacity not registered for this branch');
    if (operation.value.inside === null) return tx('Sin registros de entradas y salidas completos', 'No complete entry and exit records');
    return tx(`${occupancyPercent.value}% de ocupación`, `${occupancyPercent.value}% occupancy`);
  });

  const stats = computed(() => {
    const { today } = todayMX();
    const rows = inscripciones.value;
    const ok = incomeLoaded.value;
    const todayAccess = new Set(asistencias.value.filter((r) => r.fecha === today).map((r) => Number(r.ID_Inscripto)));
    return {
      entradasHoy: attendanceLoaded.value ? todayAccess.size : '—',
      enInstalaciones: operation.value.inside ?? '—',
      deudores: ok ? rows.filter((r) => Number(r.saldo_a_pagar || 0) > 0).length : '—',
      porVencer: ok ? rows.filter((r) => r.estatus_inscripcion === 'Próximo a vencer').length : '—',
      vencidos: ok ? rows.filter((r) => r.estatus_inscripcion === 'Inactivo').length : 0,
    };
  });

  const activity = computed<DashActivity[]>(() => {
    const clients = new Map(inscripciones.value.map((i) => [Number(i.ID_Inscripto), i]));
    const paid = pagos.value.filter((p) => p.fecha_pago).map((p) => {
      const name = clients.get(Number(p.id_inscripto))?.nombre || 'Cliente';
      return {
        name, initials: initialsOf(name), type: 'payment' as const, sort: String(p.fecha_pago),
        text: `${tx('Pago recibido', 'Payment received')} · ${formatMoney(p.monto)}`, time: fechaBreve(p.fecha_pago, lang.value),
      };
    });
    const visits = asistencias.value.filter((a) => a.fecha).map((a) => {
      const name = clients.get(Number(a.ID_Inscripto))?.nombre || 'Cliente';
      return {
        name, initials: initialsOf(name), type: 'access' as const, sort: String(a.fecha),
        text: tx('Acceso registrado', 'Access registered'), time: fechaBreve(a.fecha, lang.value),
      };
    });
    return [...paid, ...visits].sort((a, b) => b.sort.localeCompare(a.sort)).slice(0, 5);
  });

  const alerts = computed<DashAlert<'debtors' | 'renewals'>[]>(() => {
    if (!incomeLoaded.value) return [];
    const s = stats.value;
    const list: DashAlert<'debtors' | 'renewals'>[] = [];
    const uno = (n: number, es: [string, string], en: [string, string]) => `${n} ${tx(es[n === 1 ? 0 : 1], en[n === 1 ? 0 : 1])}`;
    if (Number(s.deudores) > 0) list.push({ title: uno(Number(s.deudores), ['cliente con adeudo', 'clientes con adeudo'], ['client with debt', 'clients with debt']), subtitle: tx('Dales seguimiento', 'Follow up with them'), level: 'danger', target: 'debtors' });
    if (s.vencidos > 0) list.push({ title: uno(s.vencidos, ['membresía vencida', 'membresías vencidas'], ['expired membership', 'expired memberships']), subtitle: tx('Invítalos a renovar', 'Invite them to renew'), level: 'danger', target: 'renewals' });
    if (Number(s.porVencer) > 0) list.push({ title: uno(Number(s.porVencer), ['membresía por vencer', 'membresías por vencer'], ['membership expiring soon', 'memberships expiring soon']), subtitle: tx('Avísales antes de su fecha', 'Remind them before the date'), level: 'warning', target: 'renewals' });
    return list;
  });

  const week = computed(() => buildWeek(asistencias.value, attendanceLoaded.value, lang.value));
  const weekCount = computed(() => weekTotal(week.value, attendanceLoaded.value));

  /* ---------- Eventos ---------- */
  const onBranchChanged = (event: Event) => {
    const id = sedeIdFromEvent(event) || storedSede();
    const previous = sedeId();
    activeSede.value = isAssigned(id) ? id : 0;
    if (sedeId() !== previous) resetMetrics();
    refreshAll();
  };
  const onProfileUpdated = (event: Event) => {
    const id = Number((event as CustomEvent).detail?.sede_id || 0);
    if (!id || id === sedeId()) refreshAll();
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') refreshAll();
  };
  watch(() => route.query.sede_id, () => {
    activeSede.value = 0;
    resetMetrics();
    refreshAll();
  });

  onMounted(() => {
    window.addEventListener('sahwa:branch-changed', onBranchChanged);
    window.addEventListener('sede-changed', onBranchChanged);
    window.addEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    document.addEventListener('visibilitychange', onVisible);
    refreshAll();
  });
  onUnmounted(() => {
    identitySeq++;
    window.removeEventListener('sahwa:branch-changed', onBranchChanged);
    window.removeEventListener('sede-changed', onBranchChanged);
    window.removeEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    document.removeEventListener('visibilitychange', onVisible);
  });

  return {
    sedeId, identity, loadingIdentity, identityError, metricsError, isOpen, horario, hasOccupancy, stats, operation, averageStay, accessLabel,
    occupancyPercent, occupancyRatio, capacityLabel, occupancyInfo, activity, alerts, week, weekCount, attendanceLoaded,
    onAttendanceRegistered: () => void loadMetrics(),
  };
}
