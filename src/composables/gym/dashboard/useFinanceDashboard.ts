// Datos del Dashboard con finanzas (Propietario y Admin): identidad de la sede,
// ingresos confirmados, asistencias de la semana, alertas y estado abierto/cerrado.
import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import type { GymRoleKey } from '@/utils/gymSession';
import {
  buildWeek, dashRequest, fechaBreve, formatMoney, initialsOf, sedeIdFromEvent, seriesIngresos, todayMX, validSedeId, weekRangeMX, weekTotal,
} from './dashboardApi';
import { emptyLocation, type BranchLocation } from './useBranchMap';
import { useGymOpenState } from './useGymOpenState';
import type { DashActivity, DashAlert } from '@/components/GYM/Dashboard/dashTypes';

export interface DashIdentity {
  name: string;
  logoUrl: string | null;
  coverUrl: string | null;
  description: string;
  branchName: string;
  /** Dirección en una línea tal como la guarda el perfil. */
  address: string;
  location: BranchLocation;
}

export type FinanceTarget = 'debtors' | 'renewals' | 'attendance';

interface Options {
  role: GymRoleKey;
  /** Consulta la identidad visual de la sede (cada rol usa su endpoint). */
  loadIdentity: (sedeId: number) => Promise<DashIdentity>;
  lang: Ref<string>;
  tx: (es: string, en: string) => string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const BRANCH_KEYS = ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id'];

const storedBranchId = (): number => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const name of BRANCH_KEYS) {
      const raw = storage.getItem(name);
      if (!raw) continue;
      let value: any = raw;
      try {
        const parsed = JSON.parse(raw);
        value = parsed && typeof parsed === 'object' ? (parsed.ID_Sede ?? parsed.sede_id ?? parsed.id ?? parsed.value) : parsed;
      } catch {
        // Número directo
      }
      const id = validSedeId(value);
      if (id) return id;
    }
  }
  return 1;
};

export const emptyIdentity = (): DashIdentity => ({
  name: 'Mi gimnasio', logoUrl: null, coverUrl: null, description: '', branchName: '', address: '', location: emptyLocation(),
});

export function useFinanceDashboard({ role, loadIdentity, lang, tx }: Options) {
  const route = useRoute();
  const branchFromEvent = ref(0);

  const sedeId = (): number => {
    if (branchFromEvent.value > 0) return branchFromEvent.value;
    return validSedeId(route.query.sede_id) || storedBranchId();
  };

  const identity = ref<DashIdentity>(emptyIdentity());
  const profileError = ref('');
  const metricsError = ref('');
  const inscripciones = ref<any[]>([]);
  const pagos = ref<any[]>([]);
  const resumenApi = ref<{ ingresos_dia?: number; ingresos_semana?: number; ingresos_mes?: number } | null>(null);
  const asistencias = ref<any[]>([]);
  const accessAlerts = ref<any[]>([]);
  const incomeLoaded = ref(false);
  const attendanceLoaded = ref(false);

  const openState = useGymOpenState(role, sedeId);

  let seq = 0;
  const load = async () => {
    const current = ++seq;
    profileError.value = '';
    metricsError.value = '';
    const id = sedeId();
    const [perfil, ingresos, semana] = await Promise.allSettled([
      loadIdentity(id),
      dashRequest(role, `/api/gym/ingresos?sede_id=${id}`),
      dashRequest(role, `/api/gym/asistencias-semana?sede_id=${id}`),
    ]);
    if (current !== seq) return;

    if (perfil.status === 'fulfilled') {
      identity.value = perfil.value;
    } else {
      identity.value = emptyIdentity();
      profileError.value = `No se pudo cargar el perfil: ${perfil.reason?.message || 'Error de conexión'}`;
    }

    if (ingresos.status === 'fulfilled' && Array.isArray(ingresos.value.inscripciones)) {
      inscripciones.value = ingresos.value.inscripciones;
      pagos.value = Array.isArray(ingresos.value.pagos_confirmados) ? ingresos.value.pagos_confirmados : [];
      resumenApi.value = ingresos.value.resumen && typeof ingresos.value.resumen === 'object' ? ingresos.value.resumen : null;
      incomeLoaded.value = true;
    } else {
      inscripciones.value = [];
      pagos.value = [];
      resumenApi.value = null;
      incomeLoaded.value = false;
      metricsError.value = tx('No se pudieron cargar los ingresos. Intenta de nuevo en un momento.', 'Could not load income. Please try again in a moment.');
    }

    if (semana.status === 'fulfilled' && Array.isArray(semana.value.asistencias)) {
      asistencias.value = semana.value.asistencias;
      attendanceLoaded.value = true;
    } else {
      asistencias.value = [];
      attendanceLoaded.value = false;
    }
  };

  const loadAccessAlerts = async () => {
    try {
      const data = await dashRequest(role, `/api/gym/control-acceso/alertas?sede_id=${sedeId()}`);
      accessAlerts.value = Array.isArray(data.alertas) ? data.alertas : [];
    } catch {
      accessAlerts.value = [];
    }
  };

  const refreshAll = () => {
    void load();
    void openState.load();
    void loadAccessAlerts();
  };

  /* ---------- Cifras ---------- */
  const stats = computed(() => {
    const { today, month } = todayMX();
    const { start: weekStart, end: weekEnd } = weekRangeMX(today);
    const sum = (rows: any[], field: string) => Math.round(rows.reduce((s, r) => s + Number(r[field] || 0), 0) * 100) / 100;
    const rows = inscripciones.value;
    const deudores = rows.filter((r) => Number(r.saldo_a_pagar || 0) > 0);
    const vencidos = rows.filter((r) => r.estatus_inscripcion === 'Inactivo');
    const porVencer = rows.filter((r) => r.estatus_inscripcion === 'Próximo a vencer');
    const hoy = new Set(asistencias.value.filter((r) => r.fecha === today).map((r) => Number(r.ID_Inscripto)));
    const ok = incomeLoaded.value;
    const api = resumenApi.value;
    const ingresoHoy = ok
      ? (typeof api?.ingresos_dia === 'number' ? api.ingresos_dia : sum(pagos.value.filter((p) => String(p.fecha_pago || '').slice(0, 10) === today), 'monto'))
      : null;
    const ingresoSemana = ok
      ? (typeof api?.ingresos_semana === 'number'
          ? api.ingresos_semana
          : sum(pagos.value.filter((p) => {
              const f = String(p.fecha_pago || '').slice(0, 10);
              return f >= weekStart && f <= weekEnd;
            }), 'monto'))
      : null;
    const ingresoMes = ok
      ? (typeof api?.ingresos_mes === 'number' ? api.ingresos_mes : sum(pagos.value.filter((p) => String(p.fecha_pago || '').slice(0, 7) === month), 'monto'))
      : null;
    return {
      entradasHoy: attendanceLoaded.value ? hoy.size : '—',
      enInstalaciones: '—', // El endpoint semanal no registra quién sigue dentro.
      ingresoHoy,
      ingresoSemana,
      ingresoMes,
      porVencer: ok ? porVencer.length : '—',
      adeudoPendiente: ok ? sum(deudores, 'saldo_a_pagar') : null,
      morosidad: ok ? `${rows.length ? ((vencidos.length * 100) / rows.length).toFixed(1) : '0.0'}%` : '—',
      deudores: deudores.length,
      vencidos: vencidos.length,
      porVencerCount: porVencer.length,
    };
  });

  const activity = computed<DashActivity[]>(() => {
    const byId = new Map(inscripciones.value.map((r) => [Number(r.ID_Inscripto), r]));
    const paid = pagos.value.filter((p) => p.fecha_pago).map((p) => {
      const name = byId.get(Number(p.id_inscripto))?.nombre || 'Cliente';
      return {
        initials: initialsOf(name), name, type: 'payment' as const,
        text: `${tx('Pago recibido', 'Payment received')} · ${formatMoney(p.monto)}`,
        time: fechaBreve(p.fecha_pago, lang.value), sort: String(p.fecha_pago),
      };
    });
    const visits = asistencias.value.filter((a) => a.fecha).map((a) => {
      const name = byId.get(Number(a.ID_Inscripto))?.nombre || 'Cliente';
      return {
        initials: initialsOf(name), name, type: 'access' as const,
        text: tx('Asistencia registrada', 'Attendance recorded'),
        time: fechaBreve(a.fecha, lang.value), sort: String(a.fecha),
      };
    });
    return [...paid, ...visits].sort((a, b) => b.sort.localeCompare(a.sort)).slice(0, 5);
  });

  const LEVEL_ORDER = { danger: 0, warning: 1, info: 2 } as const;
  const alerts = computed<DashAlert<FinanceTarget>[]>(() => {
    const list: DashAlert<FinanceTarget>[] = accessAlerts.value.slice(0, 5).map((a) => ({
      title: tx('Entró con un pago pendiente', 'Checked in with a payment pending'), subtitle: String(a.Descripcion || ''), level: 'warning', target: 'attendance',
    }));
    if (incomeLoaded.value) {
      const s = stats.value;
      const uno = (n: number, es: [string, string], en: [string, string]) => `${n} ${tx(es[n === 1 ? 0 : 1], en[n === 1 ? 0 : 1])}`;
      if (s.deudores > 0) list.push({ title: uno(s.deudores, ['cliente con adeudo', 'clientes con adeudo'], ['client with debt', 'clients with debt']), subtitle: `${formatMoney(s.adeudoPendiente)} ${tx('por cobrar', 'to collect')}`, level: 'danger', target: 'debtors' });
      if (s.vencidos > 0) list.push({ title: uno(s.vencidos, ['membresía vencida', 'membresías vencidas'], ['expired membership', 'expired memberships']), subtitle: tx('Invítalos a renovar', 'Invite them to renew'), level: 'danger', target: 'renewals' });
      if (s.porVencerCount > 0) list.push({ title: uno(s.porVencerCount, ['membresía por vencer', 'membresías por vencer'], ['membership expiring soon', 'memberships expiring soon']), subtitle: tx('Avísales antes de su fecha', 'Remind them before the date'), level: 'warning', target: 'renewals' });
    }
    return list.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
  });

  /** Para la gráfica; el periodo actual usa la misma cifra que `stats`. */
  const ingresos = computed(() => {
    if (!incomeLoaded.value) return null;
    const series = seriesIngresos(pagos.value, todayMX().today, lang.value);
    const { ingresoHoy, ingresoSemana, ingresoMes } = stats.value;
    series.dia[series.dia.length - 1]!.valor = ingresoHoy ?? 0;
    series.semana[series.semana.length - 1]!.valor = ingresoSemana ?? 0;
    series.mes[series.mes.length - 1]!.valor = ingresoMes ?? 0;
    return series;
  });

  const week = computed(() => buildWeek(asistencias.value, attendanceLoaded.value, lang.value));
  const weekCount = computed(() => weekTotal(week.value, attendanceLoaded.value));

  /* ---------- Eventos y ciclo de vida ---------- */
  const onBranchChanged = (event: Event) => {
    branchFromEvent.value = sedeIdFromEvent(event) || storedBranchId();
    refreshAll();
  };
  const onProfileUpdated = (event: Event) => {
    const changed = Number((event as CustomEvent).detail?.sede_id || 0);
    if (!changed || changed === sedeId()) void load();
  };
  let ultimoRefresco = 0;
  const refrescarSuave = () => {
    const ahora = Date.now();
    if (ahora - ultimoRefresco < 15000) return;
    ultimoRefresco = ahora;
    refreshAll();
  };
  const onHoursUpdated = () => void openState.load();
  const onVisible = () => {
    if (document.visibilityState === 'visible') refrescarSuave();
  };

  watch(() => route.query.sede_id, () => {
    branchFromEvent.value = 0;
    ultimoRefresco = Date.now();
    refreshAll();
  });

  let timer: number | null = null;
  onMounted(() => {
    ultimoRefresco = Date.now();
    refreshAll();
    timer = window.setInterval(() => {
      if (document.hidden) return;
      void openState.load();
      void loadAccessAlerts();
    }, 60000);
    window.addEventListener('sahwa:branch-changed', onBranchChanged);
    window.addEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    window.addEventListener('sahwa:gym-hours-updated', onHoursUpdated);
    document.addEventListener('visibilitychange', onVisible);
  });
  onUnmounted(() => {
    seq++;
    if (timer !== null) window.clearInterval(timer);
    window.removeEventListener('sahwa:branch-changed', onBranchChanged);
    window.removeEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    window.removeEventListener('sahwa:gym-hours-updated', onHoursUpdated);
    document.removeEventListener('visibilitychange', onVisible);
  });

  const onAttendanceRegistered = () => {
    void load();
    void loadAccessAlerts();
  };

  return {
    sedeId, identity, profileError, metricsError, stats, ingresos, activity, alerts, week, weekCount,
    attendanceLoaded, openState, load, onAttendanceRegistered,
  };
}
