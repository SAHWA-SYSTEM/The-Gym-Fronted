import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent } from 'vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ meta: { allowedRole: sessionStorage.getItem('user_role') || 'GYM_ADMIN' }, query: {} }),
  RouterLink: defineComponent({ props: ['to'], template: '<a><slot /></a>' }),
}));
vi.mock('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue', () => ({ __esModule: true, __isTeleport: false, default: { template: '<div><slot /></div>' } }));
vi.mock('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue', () => ({ __esModule: true, __isTeleport: false, default: { template: '<div><slot /></div>' } }));
vi.mock('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue', () => ({ __esModule: true, __isTeleport: false, default: { template: '<div><slot /></div>' } }));
vi.mock('@/components/Modals/NotificationSystem.vue', () => ({
  default: defineComponent({ methods: { notify: vi.fn() }, template: '<div />' }),
}));

import FfBitacoraShell from '@/components/ui/FfBitacoraShell.vue';
import MembershipChanges from '@/components/GYM/Bitacora/MembershipChanges.vue';
import { puedeExportarBitacora } from '@/utils/exportarBitacoras';

describe('FfBitacoraShell, exportación .xlsx y Cambio de membresía', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('selected_sede_id', '5');
    sessionStorage.setItem('auth_token', 'tok-log');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('controla permisos de exportación .xlsx por rol', () => {
    sessionStorage.setItem('user_role', 'GYM_ADMIN');
    expect(puedeExportarBitacora('ingresos')).toBe(true);
    expect(puedeExportarBitacora('auditoria')).toBe(true);

    sessionStorage.setItem('user_role', 'GYM_MANAGER');
    expect(puedeExportarBitacora('deudores')).toBe(true);
    expect(puedeExportarBitacora('cambios_membresia')).toBe(true);
    expect(puedeExportarBitacora('auditoria')).toBe(false);

    sessionStorage.setItem('user_role', 'GYM_RECEPCIONIST');
    expect(puedeExportarBitacora('deudores')).toBe(false);
  });

  it('renderiza KPIs, botón Exportar .xlsx y estado vacío en FfBitacoraShell', async () => {
    sessionStorage.setItem('user_role', 'GYM_ACCOUNT');
    const fetchMock = vi.fn(async (_url: RequestInfo | URL) => new Response(new Blob(['PK']), {
      status: 200,
      headers: { 'content-disposition': 'attachment; filename="SAHWA_Bitacora_Deudores_Sede_5.xlsx"' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:mock'), revokeObjectURL: vi.fn() });

    const wrapper = mount(FfBitacoraShell, {
      props: {
        titulo: 'Deudores',
        kpis: [{ etiqueta: 'Adeudo total', valor: '$1,200.00', tono: 'danger' }],
        hojaExcel: 'deudores',
        sedeId: 5,
        vacio: true,
        tituloVacio: 'Sin deudores activos.',
      },
    });

    expect(wrapper.find('.ff-bsh__kpis').text()).toContain('$1,200.00');
    expect(wrapper.text()).toContain('Sin deudores activos.');

    const btnExcel = wrapper.findAll('button').find((b) => b.text().includes('Exportar .xlsx'));
    expect(btnExcel).toBeTruthy();
    await btnExcel!.trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/api/gym/exportar/bitacoras/excel?sede_id=5&hoja=deudores');
  });

  it('muestra badges de tarifa, contacto separado y acciones visibles en MembershipChanges', async () => {
    sessionStorage.setItem('user_role', 'GYM_MANAGER');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      resumen: { cambios: 1, pausadas: 1, recuperadas: 1, eliminadas: 0 },
      registros: [
        {
          ID_Cambio: 10, ID_Inscripto: 20, cliente: 'Sofía Martínez',
          correo: 'sofia.martinez@example.com', celular: '8112345678', foto_url: null,
          sede_pausada: 'Sucursal Norte', sede: 'Sucursal Norte', sede_membresia: 'Sucursal Centro',
          tarifa_anterior: 'Plan Multi', tarifa_nueva: 'Plan Local', tarifa_actual: 'Plan Local',
          alcance_anterior: 'todas', alcance_nuevo: 'una', estatus_membresia: 'Activo',
          vencimiento_membresia: '2026-12-31', estado: 'Pausada', recuperable: true,
          fecha_cambio: '2026-12-10', fecha_recuperacion: null, registrado_por: 'Admin', recuperado_por: null,
        },
        {
          ID_Cambio: 11, ID_Inscripto: 21, cliente: 'Carlos Ruiz',
          correo: 'carlos@example.com', celular: '8187654321', foto_url: null,
          sede_pausada: 'Sucursal Sur', sede: 'Sucursal Sur', sede_membresia: 'Sucursal Centro',
          tarifa_anterior: 'Plan Local', tarifa_nueva: 'Plan Multi', tarifa_actual: 'Plan Multi',
          alcance_anterior: 'una', alcance_nuevo: 'todas', estatus_membresia: 'Activo',
          vencimiento_membresia: '2027-01-15', estado: 'Recuperada', recuperable: false,
          fecha_cambio: '2026-12-01', fecha_recuperacion: '2026-12-15', registrado_por: 'Admin', recuperado_por: 'Gerente',
        },
      ],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));

    const wrapper = mount(MembershipChanges);
    await flushPromises();

    // Contacto separado en correo y teléfono
    expect(wrapper.find('.mc-contact__email').text()).toBe('sofia.martinez@example.com');
    expect(wrapper.find('.mc-contact__phone').text()).toBe('8112345678');

    // Badges de tarifa anterior -> nueva y botón visible para recuperar sede pausada
    expect(wrapper.text()).toContain('Plan Multi');
    expect(wrapper.text()).toContain('Plan Local');
    expect(wrapper.text()).toContain('Recuperar sede');
    expect(wrapper.text()).toContain('Sede reactivada');
    expect(wrapper.text()).toContain('Exportar .xlsx');
  });
});
