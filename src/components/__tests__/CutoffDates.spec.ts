import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config, flushPromises, mount } from '@vue/test-utils';
import CutoffDates from '@/components/GYM/Cutoff/CutoffDates.vue';

const reglas = [
  { ID_Corte_Regla: 11, Inicio: 1, Termino: 15, Corte: 5, Dias_Corte: [5, 10], Tipo_Pago: 'Mensual' },
  { ID_Corte_Regla: 12, Inicio: 16, Termino: 31, Corte: 20, Dias_Corte: [20], Tipo_Pago: 'Quincenal' },
];

let avisos: string[] = [];
beforeEach(() => {
  avisos = [];
  localStorage.clear();
  sessionStorage.setItem('selected_sede_id', '3');
  sessionStorage.setItem('user_role', 'GYM_ACCOUNT');
  sessionStorage.setItem('auth_token', 'tok');
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => reglas }) as Response));
  config.global.config.warnHandler = (msg: string) => { avisos.push(msg); };
  config.global.config.errorHandler = (err: unknown) => { avisos.push('ERROR ' + String(err)); };
});
afterEach(() => { vi.unstubAllGlobals(); });

const montar = async () => {
  const w = mount(CutoffDates, { props: { page: true }, global: { stubs: { NotificationSystem: { template: '<div />', methods: { notify: vi.fn() } } } } });
  await flushPromises();
  return w;
};

describe('CutoffDates con calendario y selector de colores separados', () => {
  it('pinta las reglas guardadas y el calendario del mes con días de corte', async () => {
    const w = await montar();
    expect(w.findAll('.saved-item')).toHaveLength(2);
    const hoy = new Date();
    const diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
    expect(w.findAll('.cal-day')).toHaveLength(diasMes);
    const dia5 = w.findAll('.cal-day')[4]!;
    expect(dia5.classes()).toContain('cut');
    expect(dia5.find('.cut-badge').exists()).toBe(true);
    expect(w.find('.coverage-top strong').text()).toBe('100%');
    expect(avisos).toEqual([]);
  });

  it('el calendario navega entre meses y vuelve a hoy', async () => {
    const w = await montar();
    const titulo = w.find('.cal-head h3').text();
    expect(w.find('.today-btn').attributes('disabled')).toBeDefined();
    await w.findAll('.cal-nav .nav-btn')[2]!.trigger('click');
    await flushPromises();
    expect(w.find('.cal-head h3').text()).not.toBe(titulo);
    expect(w.find('.today-btn').attributes('disabled')).toBeUndefined();
    await w.find('.today-btn').trigger('click');
    await flushPromises();
    expect(w.find('.cal-head h3').text()).toBe(titulo);
  });

  it('el selector de colores cambia el color de una regla guardada y lo recuerda por sede', async () => {
    const w = await montar();
    await w.findAll('.icon-color')[0]!.trigger('click');
    const editor = w.find('.color-editor');
    expect(editor.exists()).toBe(true);
    const fila = editor.findAll('.color-row')[0]!;
    await fila.findAll('.swatch')[1]!.trigger('click'); // #f97316
    const guardado = JSON.parse(localStorage.getItem('sahwa:cortes-colores:3') || '{}');
    expect(guardado['11'].periodo).toBe('#f97316');
    expect(fila.findAll('.swatch')[1]!.classes()).toContain('active');
    // Color personalizado (input type=color) en el día de corte
    const input = editor.findAll('.color-row')[1]!.find('input[type="color"]');
    await input.setValue('#123456');
    expect(JSON.parse(localStorage.getItem('sahwa:cortes-colores:3') || '{}')['11'].corte).toBe('#123456');
    expect(avisos).toEqual([]);
  });
});
