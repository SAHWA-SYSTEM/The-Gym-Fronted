import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

vi.mock('@/utils/apiCliente', () => ({
  apiFetch: vi.fn(async () => ({ instructores: [
    { id: 201, nombre: 'Carlos Ruiz', rol: 'GYM_COACH', es_coach: true },
    { id: 103, nombre: 'Rita Demo', rol: 'GYM_RECEPCIONIST', es_coach: false },
  ] })),
}));
vi.mock('@/utils/gymSession', () => ({ getGymToken: () => 'tkn' }));

import SelectorInstructor from '@/components/GYM/Eventos/SelectorInstructor.vue';

const ultimo = (eventos: unknown[][] | undefined) => eventos?.[eventos.length - 1];

describe('SelectorInstructor', () => {
  it('vincula al personal elegido y "Otra persona" vuelve al texto libre', async () => {
    const w = mount(SelectorInstructor, { props: { sedeId: 10, modelValue: '', instructorId: null } });
    await flushPromises();
    const select = w.get('select');
    expect(select.findAll('option').map((o) => o.text())).toEqual(['Carlos Ruiz · Entrenador', 'Rita Demo · Recepción', 'Otra persona (escribir nombre)']);

    await select.setValue('201');
    expect(ultimo(w.emitted('update:instructorId'))).toEqual([201]);
    expect(ultimo(w.emitted('update:modelValue'))).toEqual(['Carlos Ruiz']);

    await select.setValue('otro');
    expect(ultimo(w.emitted('update:instructorId'))).toEqual([null]);
  });

  it('un registro previo sin vínculo se reconoce por nombre', async () => {
    const w = mount(SelectorInstructor, { props: { sedeId: 10, modelValue: 'carlos ruiz', instructorId: null } });
    await flushPromises();
    expect((w.get('select').element as HTMLSelectElement).value).toBe('201');
    expect(ultimo(w.emitted('update:instructorId'))).toEqual([201]);
  });
});
