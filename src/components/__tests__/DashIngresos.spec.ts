import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import DashDinero from '@/components/GYM/Dashboard/DashDinero.vue';
import DashWeekChart from '@/components/GYM/Dashboard/DashWeekChart.vue';
import { seriesIngresos } from '@/composables/gym/dashboard/dashboardApi';

const pagos = [
  { fecha_pago: '2027-01-02 10:00:00', monto: 500 }, { fecha_pago: '2027-01-02', monto: '250.50' }, // hoy, sábado
  { fecha_pago: '2027-01-01', monto: 100 }, { fecha_pago: '2026-12-27', monto: 80 }, // ayer y domingo de la semana pasada
  { fecha_pago: '2026-08-15', monto: 40 }, { fecha_pago: '2026-07-31', monto: 999 }, { fecha_pago: null, monto: 7 },
];

describe('Ingresos del inicio', () => {
  it('suma por día, semana de lunes a domingo y mes, aunque cambie el año', () => {
    const s = seriesIngresos(pagos, '2027-01-02', 'es');
    expect(s.dia.map((p) => p.valor)).toEqual([80, 0, 0, 0, 0, 100, 750.5]);
    expect(s.dia[0]!.clave).toBe('2026-12-27');
    expect(s.semana).toHaveLength(8);
    expect(s.semana.slice(-2).map((p) => [p.clave, p.valor])).toEqual([['2026-12-21', 80], ['2026-12-28', 850.5]]);
    expect(s.mes.map((p) => [p.clave, p.valor])).toEqual([['2026-08', 40], ['2026-09', 0], ['2026-10', 0], ['2026-11', 0], ['2026-12', 80], ['2027-01', 850.5]]);
  });

  it('al tocar un punto muestra su cifra y al cambiar de periodo vuelve al actual', async () => {
    const stats = { ingresoHoy: 750.5, ingresoSemana: 850.5, ingresoMes: 850.5, adeudoPendiente: 0, morosidad: '0.0%', porVencer: 0 };
    const w = mount(DashDinero, { props: { stats, series: seriesIngresos(pagos, '2027-01-02', 'es') } });
    expect(w.get('.db-cifra').text()).toContain('Ayer $100.00');
    await w.findAll('.ig button')[0]!.trigger('click');
    expect(w.get('.db-cifra').text()).toContain('cobrados el 27 dic');
    await w.findAll('[role="tab"]')[2]!.trigger('click');
    expect(w.get('.db-cifra').text()).toContain('cobrados este mes');
    await w.setProps({ series: null });
    expect(w.find('.ig').exists()).toBe(false);
  });

  it('cada columna lleva su cifra corta y los días sin ingresos solo un punto', () => {
    const p = (valor: number) => ({ clave: String(valor), corto: 'x', nombre: 'x', valor });
    const w = mount(DashDinero, { props: { stats: { ingresoHoy: 0, ingresoSemana: 0, ingresoMes: 0, adeudoPendiente: 0, morosidad: '0%', porVencer: 0 }, series: { dia: [p(850), p(1100), p(12345), p(2_000_000), p(0)], semana: [], mes: [] } } });
    expect(w.findAll('.ig b').map((b) => b.text())).toEqual(['$850', '$1.1k', '$12.3k', '$2M']);
    expect(w.findAll('.ig .nada')).toHaveLength(1);
  });
});

describe('Asistencias de la semana', () => {
  const dia = (value: number, mas = {}) => ({ day: 'Lun', value, height: 0, peak: false, hoy: false, futuro: false, ...mas });
  const llenos = async (valores: ReturnType<typeof dia>[]) => {
    const w = mount(DashWeekChart, { props: { week: valores } });
    await w.vm.$nextTick();
    return w.findAll('.sem__dia').map((d) => d.findAll('i.on').length);
  };
  it('con pocas entradas cada bloque es una persona; con muchas, se reparte según el mejor día', async () => {
    expect(await llenos([dia(0), dia(1), dia(4, { hoy: true }), dia(9, { futuro: true })])).toEqual([0, 1, 4, 0]);
    expect(await llenos([dia(1), dia(20), dia(40)])).toEqual([1, 5, 10]);
  });
});
