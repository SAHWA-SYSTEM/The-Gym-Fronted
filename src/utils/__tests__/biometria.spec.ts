import { describe, expect, it } from 'vitest';
import { b64urlABytes, bytesAB64url, mensajeErrorPasskey } from '@/utils/passkeys';
import { distancia, promediarDescriptores } from '@/utils/rostro';

describe('passkeys: base64url', () => {
  it('ida y vuelta sin relleno ni + /', () => {
    const bytes = new Uint8Array([0, 255, 251, 239, 190, 1, 2]);
    const texto = bytesAB64url(bytes.buffer);
    expect(texto).not.toMatch(/[+/=]/);
    expect(Array.from(b64urlABytes(texto))).toEqual(Array.from(bytes));
  });

  it('acepta vistas parciales de un buffer', () => {
    const base = new Uint8Array([9, 9, 1, 2, 3, 9]);
    expect(bytesAB64url(base.subarray(2, 5))).toBe(bytesAB64url(new Uint8Array([1, 2, 3])));
  });

  it('traduce los errores del navegador', () => {
    expect(mensajeErrorPasskey({ name: 'NotAllowedError' })).toMatch(/cancel/i);
    expect(mensajeErrorPasskey({ name: 'SecurityError' })).toMatch(/HTTPS/);
  });
});

describe('rostro: plantillas', () => {
  it('promedia las tomas valor por valor', () => {
    expect(promediarDescriptores([[0, 1, 2], [2, 3, 4]])).toEqual([1, 2, 3]);
    expect(promediarDescriptores([])).toEqual([]);
  });

  it('distancia euclidiana', () => {
    expect(distancia([0, 0], [3, 4])).toBe(5);
    expect(distancia([1, 1], [1, 1])).toBe(0);
  });
});

describe('credencial: ajuste de texto medido', () => {
  // Contexto simulado: cada carácter mide 10 px.
  const ctx = { measureText: (t: string) => ({ width: t.length * 10 }) } as unknown as CanvasRenderingContext2D;

  it('recorta con … solo si no cabe', async () => {
    const { ajustar } = await import('@/utils/credencialCanvas');
    expect(ajustar(ctx, 'SOCIO', 100)).toBe('SOCIO');
    const r = ajustar(ctx, 'Gimnasio con nombre larguísimo', 100);
    expect(r.endsWith('…')).toBe(true);
    expect(ctx.measureText(r).width).toBeLessThanOrEqual(100);
  });

  it('parte en renglones sin pasarse del ancho ni del máximo de líneas', async () => {
    const { partir } = await import('@/utils/credencialCanvas');
    const lineas = partir(ctx, 'María Fernanda de los Ángeles Gutiérrez Hernández', 150, 2);
    expect(lineas).toHaveLength(2);
    for (const l of lineas) expect(ctx.measureText(l).width).toBeLessThanOrEqual(150);
    expect(lineas[1]!.endsWith('…')).toBe(true);
    expect(partir(ctx, 'Ana Ruiz', 150, 2)).toEqual(['Ana Ruiz']);
  });

  it('el rol define la variante y hay respaldo por tipo', async () => {
    const { rolDe } = await import('@/utils/credencialCanvas');
    expect(rolDe({ tipo: 'personal', rol_clave: 'GYM_COACH' })).toBe('GYM_COACH');
    expect(rolDe({ tipo: 'socio' })).toBe('MEMBER');
    expect(rolDe({ tipo: 'personal' })).toBe('GYM_STAFF');
  });
});
