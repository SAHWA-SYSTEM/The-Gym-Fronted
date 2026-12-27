import { describe, expect, it } from 'vitest';
import { requiereActualizar } from '@/native/versionMinima';

describe('requiereActualizar', () => {
  it('solo pide actualizar con mínima configurada y versión menor', () => {
    expect(requiereActualizar(5, 7)).toBe(true);
    expect(requiereActualizar(7, 7)).toBe(false);
    expect(requiereActualizar(9, 7)).toBe(false);
    expect(requiereActualizar(5, 0)).toBe(false);   // sin configurar
    expect(requiereActualizar(0, 7)).toBe(false);   // versión desconocida: no bloquea
  });
});
