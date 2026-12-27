import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent } from 'vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ meta: { allowedRole: sessionStorage.getItem('user_role') || 'GYM_ADMIN' }, query: {} }),
  RouterLink: defineComponent({ props: ['to'], template: '<a><slot /></a>' }),
}));

vi.mock('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue', () => ({ __esModule: true, __isTeleport: false, default: { template: '<div><slot /></div>' } }));
vi.mock('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue', () => ({ __esModule: true, __isTeleport: false, default: { template: '<div><slot /></div>' } }));
vi.mock('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue', () => ({ __esModule: true, __isTeleport: false, default: { template: '<div><slot /></div>' } }));
vi.mock('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue', () => ({ __esModule: true, __isTeleport: false, default: { template: '<div><slot /></div>' } }));
vi.mock('@/components/Modals/NotificationSystem.vue', () => ({
  default: defineComponent({ methods: { notify: vi.fn() }, template: '<div />' }),
}));

import PuntoVenta from '@/components/GYM/Pos/PuntoVenta.vue';

const PRODUCTOS_MOCK = [
  { ID_Producto: 1, Nombre: 'Agua 1L', SKU: 'BEB-001', Categoria: 'Bebidas', Precio: 20, Costo: 8, Stock: 15, Disponible: 15, Stock_Minimo: 5, Activo: 1 },
  { ID_Producto: 2, Nombre: 'Proteína Scoop', SKU: 'SUP-002', Categoria: 'Suplementos', Precio: 45, Costo: 25, Stock: 3, Disponible: 3, Stock_Minimo: 5, Activo: 1 },
  { ID_Producto: 3, Nombre: 'Barra Choco', SKU: 'SNK-003', Categoria: 'Snacks', Precio: 30, Costo: 15, Stock: 0, Disponible: 0, Stock_Minimo: 4, Activo: 1 },
];

describe('PuntoVenta unificado por roles', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('selected_sede_id', '7');
    sessionStorage.setItem('auth_token', 'tok-pos');
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/gym/pos/productos')) {
        return new Response(JSON.stringify({ data: PRODUCTOS_MOCK }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('/api/gym/pos/apartados')) {
        return new Response(JSON.stringify({ data: [], pendientes: 2 }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('/api/gym/pos/ventas')) {
        return new Response(JSON.stringify({ data: [], resumen: [], canceladas: { ventas: 0, total: 0 } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('filtra por chips de categoría, muestra badges de stock y botones rápidos de cantidad', async () => {
    sessionStorage.setItem('user_role', 'GYM_MANAGER');
    const wrapper = mount(PuntoVenta);
    await flushPromises();

    // Todas las 4 pestañas visibles para gerencia + badge de apartados
    expect(wrapper.text()).toContain('Vender');
    expect(wrapper.text()).toContain('Inventario');
    expect(wrapper.text()).toContain('Ventas de hoy');
    expect(wrapper.text()).toContain('Ganancias');
    expect(wrapper.find('.pos__apartados-btn .pos__badge').text()).toBe('2');

    // Badges de stock en tarjetas
    expect(wrapper.text()).toContain('Disponible');
    expect(wrapper.text()).toContain('Stock bajo');
    expect(wrapper.text()).toContain('Agotado');

    // Filtrar por categoría Bebidas
    const chipBebidas = wrapper.findAll('.pos__chip-filtro').find((b) => b.text() === 'Bebidas');
    expect(chipBebidas).toBeTruthy();
    await chipBebidas!.trigger('click');
    expect(wrapper.findAll('.pos__prod')).toHaveLength(1);
    expect(wrapper.text()).toContain('Agua 1L');

    // Botón rápido +5 agrega 5 piezas al carrito ($100.00)
    const btnMas5 = wrapper.findAll('.pos__rapido-btn').find((b) => b.text() === '+5');
    expect(btnMas5).toBeTruthy();
    await btnMas5!.trigger('click');
    expect(wrapper.find('.pos__total').text()).toContain('100.00');
  });

  it('muestra vista previa de SKU y margen en Inventario y restringe pestañas para GYM_RECEPCIONIST', async () => {
    sessionStorage.setItem('user_role', 'GYM_ADMIN');
    const adminW = mount(PuntoVenta);
    await flushPromises();

    const tabInv = adminW.findAll('[role="tab"]').find((b) => b.text().includes('Inventario'));
    expect(tabInv).toBeTruthy();
    await tabInv!.trigger('click');
    await flushPromises();

    // El alta vive en un diálogo (teletransportado al body) y conserva la vista previa de SKU y ganancia
    expect(adminW.findAll('.pos__tabla--inv tbody tr')).toHaveLength(3);
    await adminW.get('.pos__nuevo').trigger('click');
    const campo = (texto: string) => {
      const id = [...document.querySelectorAll<HTMLLabelElement>('.pos__alta label')].find((l) => l.textContent?.includes(texto))!.htmlFor;
      return document.getElementById(id) as HTMLInputElement;
    };
    const escribir = async (texto: string, valor: string) => { const i = campo(texto); i.value = valor; i.dispatchEvent(new Event('input')); await flushPromises(); };
    await escribir('Nombre', 'Creatina 300g');
    await escribir('Precio de venta', '400');
    await escribir('Costo', '250');
    const vista = document.querySelector('.pos__preview-card')!.textContent!;
    expect(vista).toContain('150.00');
    expect(vista).toContain('37.5%');
    expect(vista).toContain('CREATI');

    const boton = document.querySelector<HTMLButtonElement>('.ff-ui-dialogo__pie button[type="submit"]')!;
    expect(boton.getAttribute('form')).toBe(document.querySelector('.pos__alta')!.id);
    document.querySelector('.pos__alta')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await flushPromises();
    const alta1 = vi.mocked(fetch).mock.calls.find(([, o]) => (o as RequestInit | undefined)?.method === 'POST')!;
    expect(String(alta1[0])).toContain('/api/gym/pos/productos');
    expect(JSON.parse(String((alta1[1] as RequestInit).body))).toMatchObject({ sede_id: 7, Nombre: 'Creatina 300g', Precio: 400, Costo: 250, Stock_Inicial: 0 });
    expect(document.querySelector('.pos__alta')).toBeNull();
    adminW.unmount();

    // Recepción solo ve Vender y Ventas de hoy (más Apartados)
    sessionStorage.setItem('user_role', 'GYM_RECEPCIONIST');
    const recW = mount(PuntoVenta);
    await flushPromises();
    const tabsRec = recW.findAll('[role="tab"]').map((t) => t.text());
    expect(tabsRec).toContain('Vender');
    expect(tabsRec).toContain('Ventas de hoy');
    expect(tabsRec).not.toContain('Inventario');
    expect(tabsRec).not.toContain('Ganancias');
    expect(recW.find('.pos__apartados-btn').exists()).toBe(true);
  });
  it('abre "Venta actual" como hoja desde la barra resumen y la cierra con el botón o Escape', async () => {
    sessionStorage.setItem('user_role', 'GYM_RECEPCIONIST');
    const wrapper = mount(PuntoVenta, { attachTo: document.body });
    await flushPromises();

    const barra = wrapper.get('.pos__barra-venta');
    expect(barra.text()).toContain('Sin productos');
    await wrapper.findAll('.pos__rapido-btn').find((b) => b.text() === '+2')!.trigger('click');
    expect(wrapper.get('.pos__barra-txt strong').text()).toContain('40.00');
    expect(wrapper.get('.pos__barra-ico b').text()).toBe('2');

    const hoja = wrapper.get('#pos-venta-actual');
    expect(hoja.classes()).not.toContain('is-abierta');
    await wrapper.get('.pos__barra-info').trigger('click');
    expect(hoja.classes()).toContain('is-abierta');
    expect(wrapper.get('.pos__barra-info').attributes('aria-expanded')).toBe('true');
    expect(wrapper.find('.pos__hoja-velo').exists()).toBe(true);

    await wrapper.get('.pos__hoja-cerrar').trigger('click');
    expect(hoja.classes()).not.toContain('is-abierta');

    await wrapper.get('.pos__barra-info').trigger('click');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await flushPromises();
    expect(hoja.classes()).not.toContain('is-abierta');
    wrapper.unmount();
  });
});
