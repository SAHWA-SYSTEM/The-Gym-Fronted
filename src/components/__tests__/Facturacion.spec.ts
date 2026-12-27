import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { validarEmisor, validarReceptor } from '@/utils/cfdi';

type Opciones = { method?: string; body?: Record<string, unknown>; idempotencia?: unknown };
let respuestas: Record<string, unknown> = {};
const apiFetch = vi.fn(async (ruta: string, opciones: Opciones = {}) => {
  const clave = `${opciones.method || 'GET'} ${ruta}`;
  const r = respuestas[clave];
  if (r instanceof Error) throw r;
  return r ?? {};
});
vi.mock('@/utils/apiCliente', async (original) => ({
  ...(await original<typeof import('@/utils/apiCliente')>()),
  apiFetch: (ruta: string, o?: Opciones) => apiFetch(ruta, o),
}));

import FacturaPagoModal from '@/components/GYM/Facturacion/FacturaPagoModal.vue';
import DatosFiscalesCard from '@/components/GYM/Facturacion/DatosFiscalesCard.vue';

const ESTADO = 'GET /api/gym/facturacion/estado';
const pago = { pagoId: 7, nombre: 'Ana López', monto: 500, fecha: '01/12/2026', folio: 'EF-1' };
const montar = (props: Record<string, unknown> = {}) =>
  mount(FacturaPagoModal, { props: { pago, getToken: () => 'tok', ...props }, global: { stubs: { teleport: true } } });

describe('utils/cfdi', () => {
  it('valida el receptor con las mismas reglas que el backend', () => {
    expect(validarReceptor({ rfc: 'XAXX010101000', nombre: '', cp: '1', regimen_fiscal: '', uso_cfdi: 'G03' })).toMatchObject({
      rfc: expect.any(String), nombre: expect.any(String), cp: expect.any(String), regimen_fiscal: expect.any(String),
    });
    expect(validarReceptor({ rfc: 'LOAA800101AB1', nombre: 'ANA LOPEZ', cp: '64000', regimen_fiscal: '612', uso_cfdi: 'G03' })).toEqual({});
  });

  it('valida los datos del emisor', () => {
    expect(validarEmisor({ rfc: 'ABC010203XY9', razon_social: 'GYM', regimen_fiscal: '601', cp_expedicion: '64000', serie: 'FF' })).toEqual({});
    expect(Object.keys(validarEmisor({ rfc: 'XAXX010101000', razon_social: '', regimen_fiscal: '', cp_expedicion: '640', serie: 'con espacio' }))).toEqual(
      ['rfc', 'razon_social', 'regimen_fiscal', 'cp_expedicion', 'serie'],
    );
  });
});

describe('FacturaPagoModal', () => {
  beforeEach(() => {
    apiFetch.mockClear();
    respuestas = {};
  });

  it('avisa cuando la facturación no está activada y no ofrece timbrar', async () => {
    respuestas[ESTADO] = { configurado: false, proveedor: null, sandbox: true, datos_fiscales: false };
    const w = montar();
    await flushPromises();
    expect(w.text()).toContain('aún no está activada');
    expect(w.find('form').exists()).toBe(false);
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it('timbra a público en general con clave de idempotencia', async () => {
    respuestas[ESTADO] = { configurado: true, proveedor: 'facturama', sandbox: false, datos_fiscales: true };
    respuestas['GET /api/gym/pagos/7/factura'] = { factura: null };
    respuestas['POST /api/gym/pagos/7/factura'] = { message: 'Factura timbrada. UUID X.' };
    const w = montar();
    await flushPromises();
    await w.find('form').trigger('submit');
    await flushPromises();
    const post = apiFetch.mock.calls.find((c) => c[1]?.method === 'POST')!;
    expect(post[1]!.body).toEqual({ forzar: false });
    expect(post[1]!.idempotencia).toBeTruthy();
    expect(w.emitted('notify')?.[0]).toEqual(['Factura timbrada. UUID X.', 'success']);
  });

  it('no envía un RFC inválido al servidor', async () => {
    respuestas[ESTADO] = { configurado: true, proveedor: 'facturama', sandbox: false, datos_fiscales: true };
    respuestas['GET /api/gym/pagos/7/factura'] = { factura: null };
    const w = montar();
    await flushPromises();
    await w.find('input[value="rfc"]').setValue(true);
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(apiFetch.mock.calls.some((c) => c[1]?.method === 'POST')).toBe(false);
    expect(w.text()).toContain('RFC inválido');
  });

  it('muestra la factura timbrada; cancelar solo con permiso y UUID sustituto para el motivo 01', async () => {
    respuestas[ESTADO] = { configurado: true, proveedor: 'facturama', sandbox: false, datos_fiscales: true };
    respuestas['GET /api/gym/pagos/7/factura'] = {
      factura: { ID_Factura: 3, ID_Pago: 7, Estado: 'Timbrada', UUID: 'AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE', Total: 500, Receptor_RFC: 'XAXX010101000', Receptor_Nombre: 'PUBLICO EN GENERAL', Tiene_XML: true, Timbrada_En: '2026-12-17 10:00:00' },
    };
    const sinPermiso = montar({ puedeCancelar: false });
    await flushPromises();
    expect(sinPermiso.text()).toContain('AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE');
    expect(sinPermiso.text()).toContain('Descargar XML');
    expect(sinPermiso.text()).not.toContain('Cancelar factura');
    expect(sinPermiso.find('form').exists()).toBe(false);

    respuestas['POST /api/gym/facturas/3/cancelar'] = { message: 'Factura cancelada.' };
    const w = montar({ puedeCancelar: true });
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Cancelar factura')!.trigger('click');
    await w.find('.fp-cancel select').setValue('01');
    const confirmar = () => w.findAll('.fp-cancel button').find((b) => b.text().includes('Confirmar'))!;
    expect(confirmar().attributes('disabled')).toBeDefined();
    await w.find('.fp-cancel input').setValue('11111111-2222-3333-4444-555555555555');
    await confirmar().trigger('click');
    await flushPromises();
    const post = apiFetch.mock.calls.find((c) => c[0] === '/api/gym/facturas/3/cancelar')!;
    expect(post[1]!.body).toEqual({ motivo: '01', sustituto: '11111111-2222-3333-4444-555555555555' });
  });
});

describe('DatosFiscalesCard', () => {
  beforeEach(() => {
    apiFetch.mockClear();
    respuestas = {};
  });

  it('sin datos abre el formulario y guarda en mayúsculas', async () => {
    respuestas[ESTADO] = { configurado: true, proveedor: 'facturama', sandbox: true, datos_fiscales: false };
    respuestas['GET /api/gym/facturacion/datos-fiscales'] = { datos: null };
    respuestas['PUT /api/gym/facturacion/datos-fiscales'] = { ok: true, message: 'Datos fiscales guardados.' };
    const w = mount(DatosFiscalesCard, { props: { getToken: () => 'tok' } });
    await flushPromises();
    expect(w.text()).toContain('Faltan tus datos fiscales');
    const inputs = w.findAll('input[type="text"]');
    await inputs[0]!.setValue('abc010203xy9');
    await inputs[1]!.setValue('Gimnasio Norte');
    await w.find('select').setValue('601');
    await inputs[2]!.setValue('64000');
    // Sin <form> anidado (vive dentro del formulario del Perfil): se guarda con el botón.
    await w.find('.df-btn.primary').trigger('click');
    await flushPromises();
    const put = apiFetch.mock.calls.find((c) => c[1]?.method === 'PUT')!;
    expect(put[1]!.body).toMatchObject({ rfc: 'ABC010203XY9', razon_social: 'Gimnasio Norte', regimen_fiscal: '601', cp_expedicion: '64000', activo: true });
  });

  it('con datos guardados muestra el resumen', async () => {
    respuestas[ESTADO] = { configurado: true, proveedor: 'facturama', sandbox: false, datos_fiscales: true };
    respuestas['GET /api/gym/facturacion/datos-fiscales'] = { datos: { RFC: 'ABC010203XY9', Razon_Social: 'GIMNASIO NORTE', Regimen_Fiscal: '601', CP_Expedicion: '64000', Serie: 'FF', Activo: 1 } };
    const w = mount(DatosFiscalesCard, { props: { getToken: () => 'tok' } });
    await flushPromises();
    expect(w.text()).toContain('Facturación activa');
    expect(w.text()).toContain('GIMNASIO NORTE');
    expect(w.find('.df-form').exists()).toBe(false);
  });
});
