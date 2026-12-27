import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

let estado: Record<string, unknown> = {};
const solicitud = vi.fn(async (_ruta: string, opciones?: { method?: string }) => {
  if (opciones?.method === 'DELETE') return { ...estado, estado: 'cancelado', activo: false, tarjeta: null };
  return estado;
});
const query: Record<string, string> = {};
const replace = vi.fn();

vi.mock('@/components/Member/memberSesion.js', () => ({
  solicitudMiembro: (...a: unknown[]) => solicitud(...(a as [string, { method?: string }])),
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ query }), useRouter: () => ({ replace }) }));

import CobroAutomaticoCard from '@/components/Member/Payments/CobroAutomaticoCard.vue';

const base = { disponible: true, estado: 'sin_mandato', activo: false, tarjeta: null, ultimo_error: null, dias_antes: 1 };

describe('CobroAutomaticoCard', () => {
  beforeEach(() => {
    solicitud.mockClear();
    replace.mockClear();
    for (const k of Object.keys(query)) delete query[k];
  });

  it('no aparece si el gimnasio no lo habilitó y no hay mandato', async () => {
    estado = { ...base, disponible: false };
    const w = mount(CobroAutomaticoCard);
    await flushPromises();
    expect(w.find('section').exists()).toBe(false);
  });

  it('ofrece activarlo cuando está disponible', async () => {
    estado = { ...base };
    const w = mount(CobroAutomaticoCard);
    await flushPromises();
    expect(w.text()).toContain('Activar cobro automático');
    expect(w.findAll('button').find((b) => b.text() === 'Activar cobro automático')!.attributes('disabled')).toBeUndefined();
  });

  it('muestra la tarjeta y cancela con confirmación', async () => {
    estado = { ...base, estado: 'activo', activo: true, tarjeta: 'visa •••• 4242' };
    const w = mount(CobroAutomaticoCard);
    await flushPromises();
    expect(w.text()).toContain('visa •••• 4242');
    await w.findAll('button').find((b) => b.text() === 'Cancelar')!.trigger('click');
    await w.find('[role="alertdialog"] .ff-ui-btn--peligro').trigger('click');
    await flushPromises();
    expect(solicitud).toHaveBeenCalledWith('/api/member/pagos/cobro-automatico', { method: 'DELETE' });
    expect(w.emitted('changed')).toBeTruthy();
    expect(w.text()).toContain('Activar cobro automático');
  });

  it('al volver de Stripe confirma la autorización y limpia la URL', async () => {
    estado = { ...base, estado: 'activo', activo: true, tarjeta: 'visa •••• 4242' };
    query.cobro_auto = 'listo';
    query.session_id = 'cs_test_abcdefghij12';
    const w = mount(CobroAutomaticoCard);
    await flushPromises();
    expect(replace).toHaveBeenCalledWith({ query: {} });
    expect(solicitud).toHaveBeenCalledWith('/api/member/pagos/cobro-automatico/confirmar',
      { method: 'POST', body: JSON.stringify({ session_id: 'cs_test_abcdefghij12' }) });
    expect(w.emitted('notify')?.[0]?.[1]).toBe('success');
  });
});
