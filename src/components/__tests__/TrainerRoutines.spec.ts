import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';

const pedir = vi.hoisted(() => vi.fn());
vi.mock('@/components/Member/memberSesion.js', () => ({ solicitudMiembro: pedir }));
vi.mock('@/components/Member/Trainers/AssignedPlans.vue', () => ({ default: { template: '<div class="plan-asignado" />' } }));

import TrainerRoutines from '@/components/Member/Routines/TrainerRoutines.vue';

const montar = () => mount(TrainerRoutines, { global: { stubs: { RouterLink: RouterLinkStub } } });

describe('TrainerRoutines', () => {
  it('muestra el plan asignado y enlaza a los entrenadores de la sede', async () => {
    pedir.mockResolvedValueOnce({ mi_sede: [{ id: 7, nombreCompleto: 'Ana Coach', especialidad: 'Fuerza' }], otras_sedes: [{ id: 9, nombreCompleto: 'Otra' }] });
    const w = montar();
    await flushPromises();
    expect(w.find('.plan-asignado').exists()).toBe(true);
    expect(w.findAll('.tr-lista li')).toHaveLength(1);
    expect(w.find('.tr-lista').text()).toContain('Ana Coach');
    expect(w.find('.tr-lista').findComponent(RouterLinkStub).props('to')).toBe('/Member/trainers-chat/7');
  });

  it('si falla, avisa y permite reintentar', async () => {
    pedir.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ mi_sede: [] });
    const w = montar();
    await flushPromises();
    await w.find('[role="alert"] button').trigger('click');
    await flushPromises();
    expect(w.find('[role="alert"]').exists()).toBe(false);
    expect(pedir).toHaveBeenCalledTimes(3);
  });
});
