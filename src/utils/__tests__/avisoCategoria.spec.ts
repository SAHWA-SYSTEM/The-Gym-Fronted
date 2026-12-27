import { describe, expect, it } from 'vitest';
import { categoriaAviso } from '@/utils/avisoCategoria';

describe('Categoría de cada aviso', () => {
  it.each([
    ['payment', 'Pago confirmado', 'pago'],
    ['payment', 'Venta en punto de venta', 'venta'],
    ['payment', 'Venta cancelada', 'cancelada'],
    ['payment', 'Pago rechazado', 'cobro'],
    ['system', 'Producto agregado', 'producto'],
    ['system', 'Alerta: inventario bajo', 'alerta'],
    ['system', 'Personal registrado', 'personal'],
    ['system', 'Personal eliminado', 'eliminado'],
    ['system', 'Tarifa modificada', 'tarifa'],
    ['client', 'Asistencia de hoy: 3 entradas', 'asistencia'],
    ['client', 'Cliente dado de baja', 'eliminado'],
    ['client', 'Nuevo cliente registrado', 'cliente'],
    ['membership', 'Membresía próxima a vencer', 'vence'],
  ])('%s · %s', (type, title, clave) => expect(categoriaAviso({ type, title }).clave).toBe(clave));
});
