import { describe, expect, it } from 'vitest';
import { esErrorDeRed } from '@/utils/colaAccesoOffline';

describe('esErrorDeRed', () => {
  it('distingue fallas de red de errores del servidor', () => {
    expect(esErrorDeRed(new TypeError('Failed to fetch'))).toBe(true);
    expect(esErrorDeRed(new Error('Código QR no reconocido'))).toBe(false);
  });
});
