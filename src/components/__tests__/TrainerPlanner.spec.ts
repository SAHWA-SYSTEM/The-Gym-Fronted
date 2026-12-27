import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { reactive } from 'vue';
import TrainerPlanner from '@/components/Member/Routines/TrainerPlanner.vue';
import { traducciones } from '@/components/Member/Routines/trainerRoutines.i18n.js';

const planVacio = () => reactive({
  monday: { isRest: false, routines: [] as unknown[] },
  tuesday: { isRest: false, routines: [] as unknown[] },
  wednesday: { isRest: false, routines: [] as unknown[] },
  thursday: { isRest: false, routines: [] as unknown[] },
  friday: { isRest: false, routines: [] as unknown[] },
  saturday: { isRest: true, routines: [] as unknown[] },
  sunday: { isRest: true, routines: [] as unknown[] },
});

const montar = (plan = planVacio(), day = 'monday') => mount(TrainerPlanner, {
  props: {
    trainer: {
      id: 7, name: 'Ana Coach', specialty: 'Fuerza', bio: 'Bio', phone: '+52 81 1234 5678', email: 'ana@x.test', avatar: '',
      routines: [{ id: 1, name: 'Pierna', level: 'b', target: 'Fuerza' }, { id: 2, name: 'Espalda', level: 'i', target: 'Fuerza' }],
    },
    isAssigned: true, plan, day, t: traducciones.es,
    getRoutineMediaSrc: () => '', getRoutineDescription: () => 'desc', translateLevel: (l: string) => l,
    viewRoutineDetails: () => {},
  },
});

describe('TrainerPlanner (vista 2 de TrainerRoutines)', () => {
  it('muestra al entrenador, su contacto y la biblioteca', () => {
    const w = montar();
    expect(w.find('.trainer-hero-card h1').text()).toBe('Ana Coach');
    expect(w.find('a[href^="tel:"]').attributes('href')).toBe('tel:+528112345678');
    expect(w.findAll('.mini-routine-card')).toHaveLength(2);
    expect(w.find('.status-badge.open').exists()).toBe(true);
  });

  it('elegir un día emite update:day', async () => {
    const w = montar();
    await w.findAll('.day-strip-chip')[2]!.trigger('click');
    expect(w.emitted('update:day')?.[0]).toEqual(['wednesday']);
  });

  it('añadir una rutina al día la guarda en el plan del padre y avisa', async () => {
    const plan = planVacio();
    const w = montar(plan);
    await w.find('.add-to-day-btn').trigger('click');
    const botones = w.findAll('.add-day-row button');
    expect(botones[5]!.attributes('disabled')).toBeDefined(); // sábado = descanso
    await botones[0]!.trigger('click');
    expect(plan.monday.routines).toHaveLength(1);
    expect(w.emitted('notify')?.[0]?.[0]).toContain('Lunes');
    expect(w.findAll('.routine-card')).toHaveLength(1);
  });

  it('marcar descanso vacía el día', async () => {
    const plan = planVacio();
    plan.monday.routines.push({ id: 1, name: 'Pierna', completed: false });
    const w = montar(plan);
    await w.find('.rest-toggle input').setValue(true);
    expect(plan.monday.isRest).toBe(true);
    expect(plan.monday.routines).toHaveLength(0);
  });

  it('filtra la biblioteca y vuelve a la lista', async () => {
    const w = montar();
    await w.find('.library-panel input[type="search"]').setValue('esp');
    expect(w.findAll('.mini-routine-card')).toHaveLength(1);
    await w.find('.back-btn').trigger('click');
    expect(w.emitted('back')).toHaveLength(1);
  });
});
