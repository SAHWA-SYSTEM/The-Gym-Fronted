import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nombreArchivoPos } from '@/utils/posTicketCanvas';
import { weekRangeMX } from '@/composables/gym/dashboard/dashboardApi';
import TicketVentaDialogo from '@/components/GYM/Pos/TicketVentaDialogo.vue';

describe('posTicketCanvas y utilidades de periodos', () => {
  it('genera nombres seguros para PNG y PDF del POS', () => {
    expect(nombreArchivoPos('Ticket_POS', 42, 'png')).toBe('Ticket_POS_42.png');
    expect(nombreArchivoPos('Ganancias_POS', 'mes 2026/12', 'png')).toBe('Ganancias_POS_mes-2026-12.png');
    expect(nombreArchivoPos('Corte_POS', '2026-12-19', 'pdf')).toBe('Corte_POS_2026-12-19.pdf');
  });

  it('calcula correctamente la semana lunes-domingo en America/Monterrey', () => {
    // 2026-12-19 es sábado → lunes 2026-12-14 a domingo 2026-12-20
    expect(weekRangeMX('2026-12-19')).toEqual({ start: '2026-12-14', end: '2026-12-20' });
    // Domingo pertenece a la semana que termina ese día
    expect(weekRangeMX('2026-12-20')).toEqual({ start: '2026-12-14', end: '2026-12-20' });
    // Lunes inicia la nueva semana
    expect(weekRangeMX('2026-12-21')).toEqual({ start: '2026-12-21', end: '2026-12-27' });
    // Cruce de año: 2026-01-01 (jueves) → lunes 2025-12-29 a domingo 2026-01-04
    expect(weekRangeMX('2026-01-01')).toEqual({ start: '2025-12-29', end: '2026-01-04' });
  });

  it('TicketVentaDialogo muestra folio, sucursal, socio, cambio y botón Descargar PNG', () => {
    const wrapper = mount(TicketVentaDialogo, {
      props: {
        ticket: {
          folio: 91,
          fecha: '2026-12-19 14:30:00',
          gimnasio: 'SAHWA Norte',
          sucursal: 'Cumbres',
          metodo: 'efectivo',
          total: 120,
          recibido: 150,
          cambio: 30,
          socio: 'Ana Pérez',
          lineas: [
            { nombre: 'Proteína Shake', cantidad: 2, precio_unitario: 50, subtotal: 100 },
            { nombre: 'Agua 1L', cantidad: 1, precio_unitario: 20, subtotal: 20 },
          ],
        },
      },
      global: { stubs: { Teleport: true } },
    });
    const texto = wrapper.text();
    expect(texto).toContain('#91');
    expect(texto).toContain('Cumbres');
    expect(texto).toContain('Ana Pérez');
    expect(texto).toContain('Proteína Shake');
    expect(texto).toContain('Descargar PNG');
    expect(texto).toContain('PDF');
  });
});
