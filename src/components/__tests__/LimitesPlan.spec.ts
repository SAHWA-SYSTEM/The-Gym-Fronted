/** Lo que se ve según el plan del gimnasio: uso de socios y sucursales, Fito y colores. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import PlanCard from '@/components/GYM_ACCOUNT/Profile/PlanCard.vue';
import PaletaColores from '@/components/ajustes/PaletaColores.vue';
import { asistente, avisarConsulta, contarConsulta, sinConsultas, type EstadoAsistente } from '@/composables/useAsistente';
import { PLANES, desdeTexto, periodoTexto, precioTexto } from '@/landing/planes';
import { cambiarIdioma } from '@/composables/useUiLang';

const pedidas: string[] = [];
let datos: unknown = {};
beforeEach(() => {
  pedidas.length = 0;
  sessionStorage.setItem('auth_token', 'tok');
  vi.stubGlobal('fetch', vi.fn(async (u: string) => { pedidas.push(u); return new Response(JSON.stringify(datos), { status: 200, headers: { 'Content-Type': 'application/json' } }); }));
});
afterEach(() => { asistente.estado = null; vi.unstubAllGlobals(); sessionStorage.clear(); });
const conPlan = (plan: EstadoAsistente['plan']) => { asistente.estado = { plan } as EstadoAsistente; };
const colores = { headingBg: '#000000', interfaz: '#000000' };

describe('Límites del plan', () => {
  it('la tarjeta dice cuánto lleva usado y avisa lo que no incluye', async () => {
    datos = { plan: 'basica', prueba: false, socios: { usados: 100, tope: 100 }, sucursales: { usados: 1, tope: 1 }, consultas: 0, colores: false };
    const w = mount(PlanCard); await flushPromises();
    expect(w.get('h2').text()).toBe('Tu plan: Básica');
    expect(w.get('[data-uso="socios"]').text()).toContain('100de 100');
    expect(w.get('[data-uso="socios"]').classes()).toContain('lleno');
    expect(w.findAll('dd').map((x) => x.text())).toEqual(['No incluido', 'No incluido']);
  });
  it('sin límites no dibuja barras', async () => {
    datos = { plan: 'pro', prueba: false, socios: { usados: 512, tope: null }, sucursales: { usados: 4, tope: null }, consultas: null, colores: true };
    const w = mount(PlanCard); await flushPromises();
    expect(w.find('[role="progressbar"]').exists()).toBe(false);
    expect(w.text()).toContain('sin límite');
  });
  it('los colores uno por uno solo se esconden si el plan no los trae', async () => {
    const w = mount(PaletaColores, { props: { colores, en: false } });
    expect(w.find('input[type="color"]').exists()).toBe(true);
    conPlan({ asistente: false, consultas: 0, quedan: 0, colores: false }); await flushPromises();
    expect(w.find('input[type="color"]').exists()).toBe(false);
    expect(w.text()).toContain('temas de arriba');
  });
  it('cuenta las consultas solo cuando el plan las limita', () => {
    conPlan({ asistente: true, consultas: null, quedan: null, colores: true });
    avisarConsulta(); contarConsulta();
    expect(pedidas).toHaveLength(0); expect(sinConsultas()).toBe(false);
    conPlan({ asistente: true, consultas: 3, quedan: 2, colores: true });
    avisarConsulta(); expect(pedidas[0]).toContain('/api/asistente/consultas'); expect(sinConsultas()).toBe(false);
    contarConsulta(); expect(sinConsultas()).toBe(true);
  });
});

describe('Precios según el idioma', () => {
  afterEach(() => cambiarIdioma('es'));
  it('cada idioma ve su moneda', async () => {
    const visto: string[] = [], basica = PLANES.find((p) => p.id === 'basica')!, avanzado = PLANES.find((p) => p.id === 'permanente-avanzado')!;
    for (const i of ['es', 'en', 'pt', 'fr'] as const) {
      await cambiarIdioma(i);
      visto.push([precioTexto(basica), periodoTexto(basica), precioTexto(avanzado), desdeTexto()].join('|').replace(/\s/g, ' '));
    }
    expect(visto).toEqual(['$699|MXN al mes|$29,990|$699 MXN', '$39|USD per month|$1,699|$39 USD', 'R$ 209|BRL por mês|R$ 8.990|R$ 209', '35 €|EUR par mois|1 459 €|35 €']);
  });
  it('todo plan de paga tiene precio en las cuatro monedas', () => {
    for (const p of PLANES.filter((x) => x.tipo !== 'prueba')) expect(Object.values(p.otras ?? {}).filter((n) => n > 0)).toHaveLength(3);
  });
});
