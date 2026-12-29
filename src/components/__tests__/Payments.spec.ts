import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config, flushPromises, mount } from '@vue/test-utils';

const inscripcion = {
  ID_Inscripto: 5, ID_Cliente: 77, ID_Precio: 1, Nombre: 'Luis', Apellido_P: 'Pérez', Apellido_M: '',
  Estatus: 'Pendiente', Fecha_Vencimiento: '2026-12-01', Precio: 500, Nombre_Paquete: 'Mensual', Periodo: 'Mensual', Cantidad_Meses: 1,
};
const tarifas = [
  { ID_Precio: 1, Nombre_Paquete: 'Mensual', Precio: 500, Periodo: 'Mensual', Cantidad_Meses: 1 },
  { ID_Precio: 2, Nombre_Paquete: 'Trimestral', Precio: 1350, Periodo: 'Mensual', Cantidad_Meses: 3, Acceso_Multisede: true, Alcance_Sedes: 'todas' },
];
const llamadas: string[] = [];
const respuestas: Record<string, unknown> = {
  '/api/gym/clientes/5/pagos': inscripcion,
  '/api/gym/stripe/cuenta': { charges_enabled: false },
  '/api/gym/clientes/tarifas': tarifas,
  '/api/gym/clientes/5/cambio-tarifa': { tarifa_anterior: { precio: 500, alcance: 'una' }, tarifa_nueva: { precio: 1350, alcance: 'todas' } },
  '/api/gym/clientes/5/recordar-pago': { message: 'ok' },
  '/api/gym/clientes': [],
};
const fetchMock = vi.fn(async (url: string) => {
  const ruta = String(url).replace(/^https?:\/\/[^/]+/, '').split('?')[0]!;
  llamadas.push(ruta);
  return { ok: true, status: 200, json: async () => respuestas[ruta] ?? {} } as Response;
});

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: '5' }, query: { sede_id: '3' }, meta: { allowedRole: 'GYM_ACCOUNT' } }),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

// El cobro se pinta dentro del encabezado del rol (componente asíncrono): aquí solo su slot.
vi.mock('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue', async () => {
  const { h } = await import('vue');
  return { __esModule: true, default: { setup: (_: unknown, { slots }: { slots: { default?: () => unknown } }) => () => h('div', slots.default?.() as never) } };
});

const funciones = vi.hoisted(() => ({ BIOMETRIA: false, COBRO_AUTOMATICO: false, PAGO_EN_LINEA: true }));
vi.mock('@/config/funciones', () => funciones);

import Payments from '@/components/GYM/Payments/Payments.vue';

let avisos: string[] = [];
beforeEach(() => {
  funciones.PAGO_EN_LINEA = true;
  avisos = [];
  llamadas.length = 0;
  sessionStorage.setItem('token', 'tok');
  vi.stubGlobal('fetch', fetchMock);
  config.global.config.warnHandler = (msg: string) => { avisos.push(msg); };
  config.global.config.errorHandler = (err: unknown) => { avisos.push('ERROR ' + String(err)); };
});
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); });

const montar = async () => {
  const w = mount(Payments, {
    attachTo: document.body,
    global: { stubs: { NotificationSystem: { template: '<div />', methods: { notify: vi.fn() } }, ReciboPago: true, Promo: true, CongelarMembresia: true } },
  });
  // El encabezado es asíncrono (import dinámico): dar varias vueltas hasta que monte el slot.
  for (let i = 0; i < 10 && !w.find('.payment-page').exists(); i++) await new Promise(r => setTimeout(r, 10));
  await flushPromises();
  return w;
};

describe('Payments con piezas separadas', () => {
  it('muestra la tarjeta del cliente y envía el recordatorio', async () => {
    const w = await montar();
    expect(w.find('.pc__ident h2').text()).toContain('Luis');
    expect(w.find('.pc__estatus').classes()).toContain('warn');
    expect(w.find('.pc__vigencia').exists()).toBe(true);
    await w.find('.pc__acciones button.ancho').trigger('click');
    await flushPromises();
    expect(llamadas).toContain('/api/gym/clientes/5/recordar-pago');
    expect(avisos.filter(a => !a.includes('Failed to resolve component'))).toEqual([]);
  });

  it('efectivo: billetes rápidos calculan el cambio y el cobro pide confirmación', async () => {
    const w = await montar();
    await w.findAll('.method-tile')[0]!.trigger('click');
    await w.find('.quick-row .quick').trigger('click');
    expect(Number((w.find('.amount-box input').element as HTMLInputElement).value)).toBe(500);
    await w.find('#efectivo-recibido').setValue('1000');
    expect(w.find('.cash-result strong').text()).toBe('$500.00');
    await w.find('.btn-pay').trigger('click');
    expect(w.find('.ticket-confirm').exists()).toBe(true);
    expect(llamadas.filter(l => l === '/api/gym/clientes/5/pagos').length).toBe(1);
  });

  it('terminal: exige número de autorización antes de cobrar', async () => {
    const w = await montar();
    await w.findAll('.method-tile')[1]!.trigger('click');
    await w.find('.quick-row .quick').trigger('click');
    expect(w.find('#folio-referencia').exists()).toBe(true);
    expect(w.find('.btn-pay').attributes('disabled')).toBeDefined();
    await w.find('#folio-referencia').setValue('AUT-123456');
    expect(w.find('.btn-pay').attributes('disabled')).toBeUndefined();
  });

  it('el cobro en línea no se ofrece mientras no tenga servidor', async () => {
    funciones.PAGO_EN_LINEA = false;
    const w = await montar();
    expect(w.findAll('.method-tile')).toHaveLength(3);
  });

  it('el cobro en línea lo decide el servidor: apagado en SAHWA no aparece', async () => {
    const antes = respuestas['/api/gym/stripe/cuenta'];
    respuestas['/api/gym/stripe/cuenta'] = { configurado: false, conectada: false, charges_enabled: false };
    const w = await montar();
    expect(w.findAll('.method-tile')).toHaveLength(3);
    respuestas['/api/gym/stripe/cuenta'] = antes;
  });

  it('tarjeta: muestra la caja de Stripe y su cuenta no habilitada', async () => {
    const w = await montar();
    expect(w.find('.stripe-box').exists()).toBe(false);
    await w.findAll('.method-tile')[3]!.trigger('click');
    expect(w.find('.stripe-box').exists()).toBe(true);
    expect(w.find('.stripe-status').classes()).toContain('warn');
    const antes = llamadas.filter(l => l === '/api/gym/stripe/cuenta').length;
    await w.find('.stripe-link').trigger('click');
    await flushPromises();
    expect(llamadas.filter(l => l === '/api/gym/stripe/cuenta').length).toBe(antes + 1);
  });

  it('cambiar tarifa: lista tarifas, marca la actual y aplica la elegida', async () => {
    const w = await montar();
    await w.find('#pay-change-rate').trigger('click');
    await flushPromises();
    const opciones = document.body.querySelectorAll('.rate-option');
    expect(opciones).toHaveLength(2);
    expect(opciones[0]!.classList.contains('current')).toBe(true);
    expect(opciones[1]!.textContent).toContain('Todas las sedes');
    (opciones[1] as HTMLElement).click();
    await flushPromises();
    expect(document.body.querySelector('.rate-modal')).toBeNull();
    expect(w.find('.rate-plan.new strong').text()).toBe('Trimestral');
    expect(llamadas).toContain('/api/gym/clientes/5/cambio-tarifa');
  });
});
