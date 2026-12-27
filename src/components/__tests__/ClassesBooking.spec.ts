import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config, flushPromises, mount } from '@vue/test-utils';

const hoy = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
const dia = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getDay()];

const clase = (extra: Record<string, unknown>) => ({
  id: 1, date: hoy, day: dia, name: 'Yoga flow', category: 'yoga', instructor: 'Ana', level: 'Principiante',
  startTime: '23:00', duration: 60, capacity: 10, booked: 3, weekly: true, location: 'Salón A',
  images: ['https://img.test/a.jpg', 'https://img.test/b.jpg'], included: true, ...extra,
});
const respuesta = {
  plan: { nombre: 'Básico', pases: null },
  pago_en_linea: true,
  classes: [
    clase({ id: 1, myBooking: true, bookingQr: 'QR-RESERVA-1', bookingPaid: false }),
    clase({ id: 2, name: 'Box', category: 'boxing', included: false, fee: 120, startTime: '23:30' }),
  ],
};
const solicitud = vi.fn(async (ruta: string) => (ruta === '/api/member/clases' ? respuesta : {}));

vi.mock('@/components/Member/memberSesion.js', () => ({
  solicitudMiembro: (...a: unknown[]) => solicitud(...(a as [string])),
  sesionMiembro: { gimnasio: null },
  cargarSesionMiembro: vi.fn(async () => {}),
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QR') } }));

import ClassesBooking from '@/components/Member/Classes/ClassesBooking.vue';

let avisos: string[] = [];
beforeEach(() => {
  avisos = [];
  config.global.config.warnHandler = (msg: string) => { avisos.push(msg); };
  config.global.config.errorHandler = (err: unknown) => { avisos.push('ERROR ' + String(err)); };
  config.global.mocks = { $tx: (es: string) => es };
});
afterEach(() => { document.body.innerHTML = ''; });

const montar = async () => {
  const w = mount(ClassesBooking, {
    attachTo: document.body,
    global: { stubs: { NotificationSystem: { template: '<div />', methods: { notify: vi.fn() } } } },
  });
  await flushPromises();
  return w;
};
const boton = (raiz: ParentNode, texto: string) => [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto) as HTMLElement;
const dialogo = () => [...document.body.querySelectorAll('.ff-ui-dialogo')].slice(-1)[0] as HTMLElement;
const enCuerpo = (sel: string) => document.body.querySelector(sel) as HTMLElement | null;

describe('ClassesBooking con modales separados', () => {
  it('lista las clases del día sin advertencias de Vue', async () => {
    const w = await montar();
    expect(w.findAll('.cl-clase')).toHaveLength(2);
    expect(avisos).toEqual([]);
  });

  it('detalle: muestra datos, cambia de foto y emite acciones al padre', async () => {
    const w = await montar();
    await w.findAll('.cl-abrir')[0]!.trigger('click');
    await flushPromises();
    expect(dialogo().textContent).toContain('Yoga flow');
    expect(enCuerpo('.cd-visor img')?.getAttribute('src')).toBe('https://img.test/a.jpg');
    (document.body.querySelectorAll('.cd-minis button')[1] as HTMLElement).click();
    await flushPromises();
    expect(enCuerpo('.cd-visor img')?.getAttribute('src')).toBe('https://img.test/b.jpg');
    // "Ver QR" desde el detalle abre el modal QR
    boton(dialogo(), 'Ver QR').click();
    await flushPromises();
    expect(enCuerpo('.qr img')?.getAttribute('src')).toBe('data:image/png;base64,QR');
    expect(enCuerpo('.qr code')?.textContent).toBe('QR-RESERVA-1');
    expect(avisos).toEqual([]);
  });

  it('cancelar desde el detalle llama a la API con la clase correcta', async () => {
    const w = await montar();
    await w.findAll('.cl-abrir')[0]!.trigger('click');
    await flushPromises();
    boton(dialogo(), 'Cancelar reserva').click();
    await flushPromises();
    const llamada = solicitud.mock.calls.find(c => c[0] === '/api/member/clases/cancelar') as unknown as [string, { body: string }];
    expect(JSON.parse(llamada[1].body)).toEqual({ actividad_id: 1, fecha: hoy, quitar_fija: false });
    expect(avisos).toEqual([]);
  });

  it('clase con cuota abre el cobro y paga en línea', async () => {
    const w = await montar();
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign }, writable: true });
    solicitud.mockImplementationOnce(async () => ({ checkout_url: 'https://checkout.stripe.com/c/pay/cs_test_x' }));
    boton(w.findAll('.cl-clase')[1]!.element, 'Pagar y reservar').click();
    await flushPromises();
    expect(enCuerpo('.cp-monto strong')?.textContent).toBe('$120.00 MXN');
    expect(dialogo().textContent).toContain('Básico');
    boton(dialogo(), 'Pagar en línea').click();
    await flushPromises();
    expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_x');
    expect(avisos).toEqual([]);
  });

  it('calendario: abre en el mes actual, cambia de mes y elige día', async () => {
    const w = await montar();
    await w.find('#mcb-hero button').trigger('click');
    await flushPromises();
    const titulo = enCuerpo('.cc-mes strong')?.textContent;
    expect(titulo).toBeTruthy();
    expect(document.body.querySelector('.cc-dias [aria-pressed="true"]')).not.toBeNull();
    (document.body.querySelectorAll('.cc-mes button')[1] as HTMLElement).click();
    await flushPromises();
    expect(enCuerpo('.cc-mes strong')?.textContent).not.toBe(titulo);
    const dia1 = [...document.body.querySelectorAll('.cc-dias button:not(.fuera)')][0] as HTMLElement;
    dia1.click();
    await flushPromises();
    expect(enCuerpo('.cc-dias')).toBeNull();
    expect(avisos).toEqual([]);
  });
});
