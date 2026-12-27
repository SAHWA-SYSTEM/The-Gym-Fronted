import { describe, it, expect } from 'vitest';
import { cambio, estadoStock, generarSku, margen, montosRapidos, movimientoAjuste, plural, resumenArticulos } from '@/components/GYM/Pos/posUtils';

describe('posUtils', () => {
  it('plurales en español e inglés', () => {
    expect(plural(1, ['venta', 'ventas'], ['sale', 'sales'])).toBe('1 venta');
    expect(plural(3, ['venta', 'ventas'], ['sale', 'sales'])).toBe('3 ventas');
    expect(plural(0, ['venta', 'ventas'], ['sale', 'sales'], 'en')).toBe('0 sales');
  });

  it('estado de stock OK / Bajo / Agotado', () => {
    expect(estadoStock(0, 3)).toBe('agotado');
    expect(estadoStock(3, 3)).toBe('bajo');
    expect(estadoStock(4, 3)).toBe('ok');
    expect(estadoStock(1, 0)).toBe('ok');
  });

  it('genera SKU legible y sin repetir', () => {
    expect(generarSku('Agua natural 1L', 'Hidratación', [])).toBe('HID-AGUA-001');
    expect(generarSku('Agua natural 1L', 'Hidratación', ['hid-agua-001'])).toBe('HID-AGUA-002');
    expect(generarSku('Toalla', 'Ropa', [])).toBe('ROP-TOALLA-001');
    expect(generarSku('', '', [])).toBe('PRD-ART-001');
  });

  it('margen estimado y cambio en efectivo', () => {
    expect(margen(30, 18)).toEqual({ monto: 12, porcentaje: 40 });
    expect(margen(30, null)).toBeNull();
    expect(cambio(30, 50)).toBe(20);
    expect(cambio(30, 20)).toBeNull();
    expect(cambio(30, '')).toBeNull();
    expect(montosRapidos(30)).toEqual([30, 40, 50, 100]);
  });

  it('convierte el ajuste del diálogo al movimiento del backend', () => {
    expect(movimientoAjuste('entrada', 5, 10)).toEqual({ tipo: 'entrada', cantidad: 10, resultante: 15 });
    expect(movimientoAjuste('merma', 5, 2)).toEqual({ tipo: 'ajuste', cantidad: -2, resultante: 3 });
    expect(movimientoAjuste('merma', 5, 6)).toBeNull(); // no deja stock negativo
    expect(movimientoAjuste('exacto', 5, 8)).toEqual({ tipo: 'ajuste', cantidad: 3, resultante: 8 });
    expect(movimientoAjuste('exacto', 5, 0)).toEqual({ tipo: 'ajuste', cantidad: -5, resultante: 0 });
    expect(movimientoAjuste('exacto', 5, 5)).toBeNull(); // sin cambio
    expect(movimientoAjuste('entrada', 5, 1.5)).toBeNull();
  });

  it('resume los artículos de una venta', () => {
    expect(resumenArticulos([{ nombre: 'Agua', cantidad: 2 }, { nombre: 'Barra', cantidad: 1 }])).toBe('2× Agua, 1× Barra');
    expect(resumenArticulos([1, 2, 3, 4].map((n) => ({ nombre: `P${n}`, cantidad: 1 })), 2)).toBe('1× P1, 1× P2 +2');
    expect(resumenArticulos(undefined)).toBe('');
  });
});
