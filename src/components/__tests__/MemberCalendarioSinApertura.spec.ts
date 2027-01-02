import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

const solicitudMiembroMock = vi.fn();

vi.mock('@/components/Member/memberSesion.js', () => ({
  solicitudMiembro: (...args: unknown[]) => solicitudMiembroMock(...args),
  dashboardMiembro: () => solicitudMiembroMock('/api/member/dashboard'),
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  RouterLink: { template: '<a><slot /></a>' },
}));

import MemberDashboard from '@/components/Member/MemberDashboard.vue';
import MemberStatistics from '@/components/Member/Statistics/MemberStatistics.vue';

describe('Calendario mensual y racha en fines de semana / días sin apertura', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Domingo 20 de diciembre de 2026, 12:00 Monterrey (18:00 UTC)
    vi.setSystemTime(new Date('2026-12-20T18:00:00Z'));
    localStorage.setItem('member-idioma', 'es');
    solicitudMiembroMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('MemberDashboard muestra fines de semana cerrados sin rojo, conserva verde con check si asistió y protege la racha hoy', async () => {
    solicitudMiembroMock.mockImplementation((url: string) => {
      if (url.startsWith('/api/member/dashboard')) {
        return Promise.resolve({
          cliente: { id: 501, nombre: 'Ana Pérez' },
          mascota: { tipo: 'perro', nombre: 'Foxy', nivel: 'Nivel 2', dias_racha: 6 },
          gimnasio: { nombre: 'SAHWA', sede: 'Centro', abierto: false, horario_hoy: 'Cerrado' },
          membresia: {
            plan: 'Mensual',
            estado: 'Activo',
            fecha_inscripcion: '2026-12-12',
            vencimiento: '2027-01-12',
            saldo_pendiente: 0,
          },
          asistencia: {
            // Asistió lun 14 - vie 18 + asistencia real en sábado cerrado 19 (6 reales)
            fechas_mes: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'],
            fechas_sin_apertura_mes: ['2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20'],
            hoy_sin_apertura: true,
            dias_acumulados: 6,
            asistio_hoy: false,
            racha_actual: 6,
            mejor_racha: 6,
          },
          actividades: [],
          inscripciones: [],
        });
      }
      return Promise.resolve({ plan: {} });
    });

    const w = mount(MemberDashboard, {
      global: {
        mocks: { $tx: (es: string) => es },
        stubs: {
          FitnessPet: {
            name: 'FitnessPet',
            props: ['racha', 'activoHoy'],
            template: '<div class="pet-stub" :data-racha="racha" :data-activo="String(activoHoy)" />',
          },
        },
      },
    });
    await flushPromises();

    // Ningún día marcado como falta roja
    expect(w.findAll('.day.falto')).toHaveLength(0);
    // 6 asistencias reales con check (incluyendo sábado 19 cerrado con asistencia real)
    expect(w.findAll('.day.asistio')).toHaveLength(6);
    expect(w.findAll('.day-badge.ok')).toHaveLength(6);
    // 3 días cerrados sin asistencia: sáb 12, dom 13 y dom 20 (hoy) con icono distinto (rest)
    expect(w.findAll('.day.cerrado')).toHaveLength(3);
    expect(w.findAll('.day-badge.rest')).toHaveLength(3);
    expect(w.find('.day.cerrado.es-hoy').exists()).toBe(true);
    // Porcentaje 100% (6/6), leyenda incluye "Sin apertura"
    expect(w.text()).toContain('6/6 días asistidos');
    expect(w.text()).toContain('Sin apertura');
    // Hoy cerrado no muestra "Tu racha te extraña" y protege el ánimo de la mascota
    expect(w.text()).toContain('Hoy sin apertura');
    expect(w.text()).not.toContain('Tu racha te extraña');
    expect(w.get('.pet-stub').attributes('data-activo')).toBe('true');
    expect(w.get('.pet-stub').attributes('data-racha')).toBe('6');
  });

  it('MemberStatistics pinta días sin apertura con estado diferenciado sin inflar asistencias ni romper racha', async () => {
    solicitudMiembroMock.mockImplementation((url: string) => {
      if (url === '/api/member/estadisticas') {
        return Promise.resolve({
          cliente: { id: 501, nombre: 'Ana Pérez', edad: 27 },
          fecha_inscripcion: '2026-12-14',
          asistencia: {
            fechas: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'],
            fechas_sin_apertura_mes: ['2026-12-19', '2026-12-20'],
            hoy_sin_apertura: true,
            dias_acumulados: 5,
            asistio_hoy: false,
            racha_actual: 5,
            mejor_racha: 5,
          },
          mascota: { tipo: 'perro', nombre: 'Foxy', nivel: 'Nivel 2', dias_racha: 5 },
          medidas: {},
        });
      }
      return Promise.resolve({ registros: [] });
    });

    const w = mount(MemberStatistics, {
      global: {
        stubs: {
          FitnessPet: {
            props: ['racha', 'activoHoy'],
            template: '<div class="pet-stub" :data-activo="String(activoHoy)" />',
          },
          ContadorRacha: {
            props: ['dias', 'activo'],
            template: '<div class="racha-stub" :data-dias="dias" :data-activo="String(activo)" />',
          },
          MascotasColeccion: true,
          LineChartSimple: true,
          DonutChart: true,
          AvatarCuerpo: true,
          CalorieRingsChart: true,
          CoachTips: true,
        },
      },
    });
    await flushPromises();

    expect(w.findAll('.day-cell.falto')).toHaveLength(0);
    expect(w.findAll('.day-cell.asistio')).toHaveLength(5);
    expect(w.findAll('.day-cell.cerrado')).toHaveLength(2);
    expect(w.findAll('.day-icon.cerrado')).toHaveLength(2);
    expect(w.find('.day-cell.cerrado.es-hoy').exists()).toBe(true);
    expect(w.text()).toContain('5/5 días asistidos');
    expect(w.text()).toContain('Hoy sin apertura · Tu racha sigue intacta');
    expect(w.get('.pet-stub').attributes('data-activo')).toBe('true');
    expect(w.get('.racha-stub').attributes('data-dias')).toBe('5');
    expect(w.get('.racha-stub').attributes('data-activo')).toBe('true');
  });
});
