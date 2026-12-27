import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent } from 'vue';

vi.mock('@/components/Modals/NotificationSystem.vue', () => ({
  default: defineComponent({ methods: { notify: vi.fn() }, template: '<div />' }),
}));

import GymOpeningHours from '@/components/Modals/GymOpeningHours.vue';

const SEMANA = [
  { dia: 'monday', abierto: true, apertura: '06:00', cierre: '22:00' },
  { dia: 'tuesday', abierto: true, apertura: '06:00', cierre: '22:00' },
  { dia: 'wednesday', abierto: true, apertura: '06:00', cierre: '22:00' },
  { dia: 'thursday', abierto: true, apertura: '06:00', cierre: '22:00' },
  { dia: 'friday', abierto: true, apertura: '06:00', cierre: '22:00' },
  { dia: 'saturday', abierto: false, apertura: '08:00', cierre: '14:00' },
  { dia: 'sunday', abierto: false, apertura: '08:00', cierre: '14:00' },
];

describe('GymOpeningHours — guardado, cierres especiales y layout', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('selected_sede_id', '12');
    sessionStorage.setItem('auth_token', 'tok-hours');
    fetchMock.mockReset();

    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes('/api/gym/horario-funcionamiento') && method === 'GET') {
        return new Response(JSON.stringify({
          sede_id: 12,
          horarios: SEMANA,
          bloques: [],
          excepciones: [],
          estado: { abierto: true, estado: 'Abierto', origen: 'semanal', motivo: 'Horario habitual', apertura: '06:00', cierre: '22:00', zona_horaria: 'America/Monterrey' },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      if (url.includes('/api/gym/horario-funcionamiento') && method === 'PUT') {
        return new Response(JSON.stringify({
          sede_id: 12,
          horarios: SEMANA,
          bloques: [],
          excepciones: [],
          estado: { abierto: false, estado: 'Cerrado', origen: 'semanal', motivo: 'Horario habitual', apertura: '06:00', cierre: '10:00', zona_horaria: 'America/Monterrey' },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      if (url.includes('/api/gym/horario-excepciones') && method === 'PUT') {
        return new Response(JSON.stringify({
          sede_id: 12,
          excepciones: [{ fecha: '2026-12-25', tipo: 'cerrado', motivo: 'Navidad', apertura: null, cierre: null }],
          estado: { abierto: false, estado: 'Cerrado', origen: 'excepcion', motivo: 'Navidad', apertura: null, cierre: null, zona_horaria: 'America/Monterrey' },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('envía sede_id + X-Sede-ID, actualiza estado al guardar y evita botón Guardar en cabecera', async () => {
    const wrapper = mount(GymOpeningHours, { props: { page: true } });
    await flushPromises();

    // Verifica petición GET con sede_id=12 y cabecera X-Sede-ID: 12
    const [urlGet, initGet] = fetchMock.mock.calls[0]!;
    expect(String(urlGet)).toContain('sede_id=12');
    expect((initGet?.headers as Record<string, string>)['X-Sede-ID']).toBe('12');

    // Cabecera muestra estado en vivo, NO botón Guardar (evita choque con menú Agenda)
    expect(wrapper.find('.gh-head .gh-live-pill').text()).toContain('Abierto ahora');
    expect(wrapper.find('.gh-head').text()).not.toContain('Guardar horario');
    expect(wrapper.find('.gh-savebar').text()).toContain('Guardar horario');

    // Guardar horario actualiza inmediatamente el estado evaluado desde el backend
    await wrapper.find('.gh-savebar button').trigger('click');
    await flushPromises();
    expect(wrapper.find('.gh-live-pill').text()).toContain('Cerrado ahora');

    // Guardar cierre especial actualiza la lista y el estado
    // El formulario está plegado: se abre con "Agregar fecha"
    await wrapper.findAll('button').find((b) => b.text() === 'Agregar fecha')!.trigger('click');
    const exDate = wrapper.find('.gh-ex-form input[type="date"]');
    const exReason = wrapper.find('.gh-ex-form input[type="text"]');
    await exDate.setValue('2026-12-25');
    await exReason.setValue('Navidad');
    await wrapper.find('.gh-ex-form').trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.find('.gh-ex-list').text()).toContain('Navidad');
    expect(wrapper.find('.gh-ex-state').text()).toContain('Por excepción');
  });
});
