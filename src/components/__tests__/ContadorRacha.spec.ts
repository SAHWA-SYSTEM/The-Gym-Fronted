import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import ContadorRacha from '@/components/ui/ContadorRacha.vue';

const conMovimientoReducido = (reducido: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: reducido && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
};

describe('ContadorRacha', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('con "reducir movimiento" muestra el número final de inmediato', () => {
    conMovimientoReducido(true);
    const w = mount(ContadorRacha, { props: { dias: 18, unidad: 'días' } });
    expect(w.get('.streak-number').text()).toBe('18');
    expect(w.get('.streak-number').attributes('aria-label')).toBe('18 días');
    expect(w.get('.streak-unit').text()).toBe('días');
  });

  it('sin reducción, sube animado hasta el valor real', async () => {
    conMovimientoReducido(false);
    const cuadros: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cuadros.push(cb); return cuadros.length; });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const inicio = performance.now();
    const w = mount(ContadorRacha, { props: { dias: 18, unidad: 'días' } });
    expect(w.get('.streak-number').text()).toBe('0');

    cuadros.shift()!(inicio + 200);
    await nextTick();
    const intermedio = Number(w.get('.streak-number').text());
    expect(intermedio).toBeGreaterThan(0);
    expect(intermedio).toBeLessThan(18);

    while (cuadros.length) cuadros.shift()!(inicio + 5000);
    await nextTick();
    expect(w.get('.streak-number').text()).toBe('18');
  });
});
