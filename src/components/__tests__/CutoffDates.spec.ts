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
  Element.prototype.scrollIntoView = vi.fn();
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

  it('una tarifa quincenal guarda sus dos cortes aunque las mensuales ya usen esos días', async () => {
    const enviado: Record<string, unknown>[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, o?: RequestInit) => {
      if (o?.method === 'POST') enviado.push(JSON.parse(String(o.body)));
      const cuerpo = String(url).includes('/precios')
        ? [{ ID_Precio: 7, Nombre_Paquete: 'Quincena estudiante', Periodo: 'Quincenal', Estado_Paquete: 'Activo' }]
        : [{ ID_Corte_Regla: 11, Inicio: 1, Termino: 31, Corte: 15, Dias_Corte: [15], Tipo_Pago: 'Mensual' }];
      return { ok: true, status: 200, json: async () => cuerpo } as Response;
    }));
    const w = await montar();
    // Todas las mensuales ya tienen el mes completo.
    expect(w.find('.btn-save').attributes('disabled')).toBeDefined();
    await w.findAll('.payment-option')[1]!.trigger('click');
    await w.find('.ff-sel__boton').trigger('click');
    await w.findAll('.ff-sel li')[1]!.trigger('click');
    await flushPromises();
    expect(w.find('.btn-save').attributes('disabled')).toBeUndefined();
    await w.find('.btn-save').trigger('click');
    await flushPromises();
    expect(enviado[0]).toMatchObject({ tipo: 'Quincenal', id_precio: 7, cada_quincena: true, cortes: [15, 31], inicio: 1, termino: 31, dias_minimos: 7 });
    expect(avisos).toEqual([]);
  });

  it('edita una regla guardada con sus propios datos y copia a las otras sedes', async () => {
    const enviado: [string, string, any][] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, o?: RequestInit) => {
      if (o?.method) enviado.push([o.method, String(url).split('/gym/')[1]!, JSON.parse(String(o.body))]);
      const cuerpo = String(url).includes('/precios')
        ? [{ ID_Precio: 7, Nombre_Paquete: 'Estudiante', Periodo: 'Mensual', Estado_Paquete: 'Activo' }, { ID_Precio: 8, Nombre_Paquete: 'Quincenal', Periodo: 'Quincenal', Estado_Paquete: 'Activo' }]
        : o?.method ? { message: 'Listo', omitidas: [] } : [
          { ID_Corte_Regla: 11, Inicio: 23, Termino: 7, Corte: 1, Dias_Corte: [1], Tipo_Pago: 'Mensual', ID_Precio: null },
          { ID_Corte_Regla: 12, Inicio: 8, Termino: 22, Corte: 15, Dias_Corte: [15], Tipo_Pago: 'Mensual', ID_Precio: 7, Tarifa: 'Estudiante' },
          { ID_Corte_Regla: 13, Inicio: 1, Termino: 31, Corte: 14, Dias_Corte: [14, 30], Tipo_Pago: 'Quincenal', ID_Precio: 8, Tarifa: 'Quincenal', Cada_Quincena: true, Dias_Minimos: 3 },
        ];
      return { ok: true, status: 200, json: async () => cuerpo } as Response;
    }));
    const w = await montar();
    const guardar = async (i: number) => { await w.findAll('.icon-edit')[i]!.trigger('click'); await flushPromises(); await w.find('.btn-save').trigger('click'); await flushPromises(); };

    await guardar(1);
    expect(enviado[0]).toMatchObject(['PUT', 'cortes/12', { inicio: 8, termino: 22, cortes: [15], tipo: 'Mensual', id_precio: 7, cada_quincena: false }]);
    await guardar(2);
    expect(enviado[1]).toMatchObject(['PUT', 'cortes/13', { cortes: [14, 30], tipo: 'Quincenal', id_precio: 8, cada_quincena: true, dias_minimos: 3 }]);
    await guardar(0);
    expect(enviado[2]).toMatchObject(['PUT', 'cortes/11', { inicio: 23, termino: 7, cortes: [1], tipo: 'Mensual', id_precio: null }]);

    // Cancelar deja de editar: el siguiente guardado vuelve a agregar.
    await w.findAll('.icon-edit')[1]!.trigger('click');
    await flushPromises();
    expect(w.find('.btn-save').text()).toBe('Guardar cambios');
    await w.findAll('.rule-foot button').find((b) => b.text() === 'Cancelar')!.trigger('click');
    expect(w.find('.btn-save').text()).toBe('Agregar fecha de corte');

    await w.find('.fc-copiar').trigger('click');
    expect(enviado).toHaveLength(3);
    [...document.querySelectorAll<HTMLButtonElement>('.ff-ui-dialogo button')].find((b) => b.textContent!.trim() === 'Copiar a todas')!.click();
    await flushPromises();
    expect(enviado[3]).toEqual(['POST', 'cortes/copiar-sedes', { sede_id: 3 }]);
    expect(document.querySelector('.ff-ui-dialogo')).toBeNull();
    expect(avisos).toEqual([]);
  });
});
