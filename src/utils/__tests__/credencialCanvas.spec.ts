import { describe, expect, it } from 'vitest';
import { bloqueNombre, partir } from '@/utils/credencialCanvas';

/** Contexto falso: cada carácter mide 0.6 × el tamaño de la fuente actual. */
const ctxFalso = () => {
  const ctx = {
    font: '800 44px Inter',
    measureText(t: string) {
      const px = Number(/(\d+)px/.exec(ctx.font)?.[1] || 16);
      return { width: t.length * px * 0.6 } as TextMetrics;
    },
  };
  return ctx as unknown as CanvasRenderingContext2D;
};
const fuente = (px: number) => `800 ${px}px Inter`;

describe('bloqueNombre (credencial)', () => {
  it('un nombre largo de cuatro palabras queda completo, sin "…", bajando el tamaño si hace falta', () => {
    const r = bloqueNombre(ctxFalso(), 'Socia Demostración Fernández Valenzuela', 330, 170, fuente);
    expect(r.lineas.join(' ')).toBe('Socia Demostración Fernández Valenzuela');
    expect(r.lineas.some((l) => l.endsWith('…'))).toBe(false);
    expect(r.lineas.length).toBeLessThanOrEqual(3);
    expect(r.px).toBeLessThan(44);
  });

  it('un nombre corto conserva el tamaño grande', () => {
    expect(bloqueNombre(ctxFalso(), 'Ana Ruiz', 330, 170, fuente).px).toBe(44);
  });

  it('si ni al tamaño mínimo cabe, solo el último renglón se recorta', () => {
    const r = bloqueNombre(ctxFalso(), 'Nombre Larguísimo Con Muchísimas Palabras Para Probar El Recorte Final', 200, 60, fuente);
    expect(r.lineas.length).toBeGreaterThanOrEqual(1);
    expect(r.lineas[r.lineas.length - 1]!.endsWith('…')).toBe(true);
  });

  it('partir respeta el ancho por renglón', () => {
    const ctx = ctxFalso();
    ctx.font = fuente(30);
    for (const l of partir(ctx, 'Uno Dos Tres Cuatro Cinco', 200, 3)) expect(ctx.measureText(l).width).toBeLessThanOrEqual(200);
  });
});
