import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

const solicitudMiembroMock = vi.fn();

vi.mock('@/components/Member/memberSesion.js', () => ({
  solicitudMiembro: (...args: unknown[]) => solicitudMiembroMock(...args),
}));

import MemberProductos from '@/components/Member/Store/MemberProductos.vue';

const CATALOGO_BASE = {
  sede: { id: 10, nombre: 'Sucursal Centro' },
  vigencia_horas: 48,
  max_pendientes: 3,
  productos: [
    { id: 1, nombre: 'Agua 1L', categoria: 'Hidratación', precio: 20, imagen_url: null, disponible: 5, pocos: false },
    { id: 2, nombre: 'Barra Proteína', categoria: 'Snacks', precio: 45, imagen_url: null, disponible: 2, pocos: true },
    { id: 3, nombre: 'Toalla Gym', categoria: 'Accesorios', precio: 120, imagen_url: null, disponible: 0, pocos: false },
  ],
};

const APARTADOS_BASE = {
  apartados: [
    {
      ID_Apartado: 77,
      Codigo: 'K9P2QX',
      Total: 85,
      Estatus: 'Pendiente',
      Vence_En: '2026-12-22 18:00:00',
      created_at: '2026-12-20 18:00:00',
      sede: 'Sucursal Centro',
      detalle: [
        { ID_Producto: 1, Nombre: 'Agua 1L', Cantidad: 2, Subtotal: 40 },
        { ID_Producto: 2, Nombre: 'Barra Proteína', Cantidad: 1, Subtotal: 45 },
      ],
    },
  ],
};

describe('MemberProductos (catálogo y apartados)', () => {
  beforeEach(() => {
    solicitudMiembroMock.mockReset();
    solicitudMiembroMock.mockImplementation((url: string, opts?: { method?: string }) => {
      if (url === '/api/member/productos') return Promise.resolve(CATALOGO_BASE);
      if (url === '/api/member/apartados' && opts?.method === 'POST') {
        return Promise.resolve({
          ID_Apartado: 88,
          Codigo: 'M4N7RT',
          Total: 40,
          Estatus: 'Pendiente',
          Vence_En: '2026-12-22 20:00:00',
          sede: 'Sucursal Centro',
          detalle: [{ ID_Producto: 1, Nombre: 'Agua 1L', Cantidad: 2, Subtotal: 40 }],
        });
      }
      if (url === '/api/member/apartados') return Promise.resolve(APARTADOS_BASE);
      return Promise.resolve({});
    });
  });

  it('busca con FfField, avisa Pocas piezas / Agotado y permite agregar y quitar', async () => {
    const w = mount(MemberProductos, {
      global: {
        stubs: { Teleport: true, NotificationSystem: { template: '<div />', methods: { notify: vi.fn() } } },
      },
    });
    await flushPromises();

    // FfField presente para búsqueda
    expect(w.find('.ff-field-box').exists()).toBe(true);
    // Solo se avisa cuando hay pocas piezas o ninguna
    const tarjetas = w.findAll('.ti-prod');
    expect(tarjetas).toHaveLength(3);
    expect(tarjetas.map((t) => t.find('.ti-foto .mp-etq').exists() ? t.get('.ti-foto .mp-etq').text() : '')).toEqual(['', 'Pocas piezas', 'Agotado']);
    expect(tarjetas[2]!.get('button').attributes('disabled')).toBeDefined();

    // Agregar actualiza la cantidad, el pedido y el total; quitar regresa
    await tarjetas[0]!.get('button').trigger('click');
    await tarjetas[0]!.get('[aria-label="Agregar uno de Agua 1L"]').trigger('click');
    await tarjetas[0]!.get('[aria-label="Agregar uno de Agua 1L"]').trigger('click');
    await tarjetas[0]!.get('[aria-label="Quitar uno de Agua 1L"]').trigger('click');
    expect(tarjetas[0]!.get('.ti-cant b').text()).toBe('2');
    expect(w.get('.ti-barra').text()).toContain('2 piezas');
    expect(w.get('#ti-pedido .ti-total strong').text()).toContain('40.00');

    // Confirmar mediante FfDialogo
    await w.get('#ti-pedido .ff-ui-btn--primario').trigger('click');
    expect(w.find('.ff-ui-dialogo').exists()).toBe(true);
    expect(w.get('.ff-ui-dialogo').text()).toContain('Confirmar apartado');

    await w.get('.ff-ui-dialogo__pie .ff-ui-btn--primario').trigger('click');
    await flushPromises();
    expect(w.text()).toContain('M4N7RT');
  });

  it('muestra el apartado por recoger (folio, sede, artículos y total)', async () => {
    const w = mount(MemberProductos, {
      global: {
        stubs: { Teleport: true, NotificationSystem: { template: '<div />', methods: { notify: vi.fn() } } },
      },
    });
    await flushPromises();


    const tarjeta = w.get('.mp-tarjetas .mp-tarjeta');
    expect(tarjeta.get('.ti-folio strong').text()).toBe('K9P2QX');
    expect(tarjeta.text()).toContain('Sucursal Centro');
    expect(tarjeta.text()).toContain('2 × Agua 1L');
    expect(tarjeta.findAll('.ti-items li')).toHaveLength(2);
    expect(tarjeta.get('.ti-ap-cab > b').text()).toContain('85.00');
  });
  it('muestra la vigencia restante con barra', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T18:00:00'));
    try {
      const w = mount(MemberProductos, {
        global: {
          stubs: { Teleport: true, NotificationSystem: { template: '<div />', methods: { notify: vi.fn() } } },
        },
      });
      await flushPromises();

      const tarjeta = w.get('.mp-tarjetas .mp-tarjeta');
      // Apartado el 20 a las 18:00, vence el 22 a las 18:00: quedan 24 h de 48 (50 %).
      expect(tarjeta.get('.ti-vig b').text()).toBe('Quedan 24 h');
      expect(tarjeta.get('.ti-vig .mp-medidor i').attributes('style')).toContain('width: 50%');
      expect(w.text()).toContain('Muestra el folio en recepción');
    } finally {
      vi.useRealTimers();
    }
  });
});
