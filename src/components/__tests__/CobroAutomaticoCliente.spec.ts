import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

type Opciones = { method?: string };
let estado: Record<string, unknown> | Error = {};
let rol = 'GYM_ACCOUNT';
const apiFetch = vi.fn(async (ruta: string, opciones: Opciones = {}) => {
  if (opciones.method === 'POST') return { message: 'Cobro automático cancelado. El cliente puede volver a activarlo desde su app.' };
  if (estado instanceof Error) throw estado;
  void ruta;
  return estado;
});
vi.mock('@/utils/apiCliente', () => ({ apiFetch: (r: string, o?: Opciones) => apiFetch(r, o) }));
vi.mock('@/utils/gymSession', () => ({ getGymToken: () => 'tok', getActiveGymRole: () => rol }));

import CobroAutomaticoCliente from '@/components/GYM/Payments/CobroAutomaticoCliente.vue';

const base = { disponible: true, estado: 'sin_mandato', tarjeta: null, autorizado_en: null, ultimo_periodo: null, intentos: 0, ultimo_error: null, cargos: [] };
const montar = () => mount(CobroAutomaticoCliente, { props: { inscripcionId: 12 } });

describe('CobroAutomaticoCliente', () => {
  beforeEach(() => {
    apiFetch.mockClear();
    rol = 'GYM_ACCOUNT';
  });

  it('no se muestra si el gimnasio no lo ofrece y el cliente no tiene mandato, ni si la API falla', async () => {
    estado = { ...base, disponible: false };
    expect((await (async () => { const w = montar(); await flushPromises(); return w; })()).find('.cobro-auto').exists()).toBe(false);
    estado = new Error('403');
    const w = montar();
    await flushPromises();
    expect(w.find('.cobro-auto').exists()).toBe(false);
  });

  it('sin mandato pero disponible: sugiere activarlo desde la app, sin botón de cancelar', async () => {
    estado = { ...base };
    const w = montar();
    await flushPromises();
    expect(w.text()).toContain('Sin cobro automático');
    expect(w.text()).toContain('Mi membresía');
    expect(w.find('.cobro-auto__btn--peligro').exists()).toBe(false);
  });

  it('activo: muestra la tarjeta enmascarada y los cargos', async () => {
    estado = {
      ...base, estado: 'activo', tarjeta: 'visa •••• 4242', autorizado_en: '2026-12-01',
      cargos: [{ monto: 500, estado: 'Pagado', id_pago: 9, fecha: '2026-12-15 08:12:00' }, { monto: 500, estado: 'Fallido', id_pago: null, fecha: '2026-11-15 08:12:00' }],
    };
    const w = montar();
    await flushPromises();
    expect(w.find('.cobro-auto').classes()).toContain('is-ok');
    expect(w.text()).toContain('visa •••• 4242');
    await w.find('.cobro-auto__btn').trigger('click');
    expect(w.findAll('.cobro-auto__cargos li')).toHaveLength(2);
    expect(w.text()).toContain('Rechazado');
  });

  it('recepción no puede cancelar', async () => {
    rol = 'GYM_RECEPCIONIST';
    estado = { ...base, estado: 'activo', tarjeta: 'visa •••• 4242' };
    const w = montar();
    await flushPromises();
    expect(w.find('.cobro-auto__btn--peligro').exists()).toBe(false);
  });

  it('gerencia cancela con confirmación y avisa', async () => {
    estado = { ...base, estado: 'pausado', intentos: 3, ultimo_error: 'Fondos insuficientes' };
    const w = montar();
    await flushPromises();
    expect(w.text()).toContain('3 intento(s)');
    expect(w.text()).toContain('Fondos insuficientes');
    await w.find('.cobro-auto__btn--peligro').trigger('click');
    estado = { ...base, estado: 'cancelado' };
    await w.find('.cobro-auto__confirmar .cobro-auto__btn--peligro').trigger('click');
    await flushPromises();
    expect(apiFetch).toHaveBeenCalledWith('/api/gym/clientes/12/cobro-automatico/cancelar', expect.objectContaining({ method: 'POST' }));
    expect(w.emitted('cambio')?.[0]?.[0]).toContain('cancelado');
    expect(w.text()).toContain('Cobro automático cancelado');
  });
});
