import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

const apiFetch = vi.fn();
vi.mock('@/utils/apiCliente', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }));
vi.mock('@/utils/rostro', () => ({
  camaraDisponible: () => true, cargarMotorRostro: async () => ({}), brilloVideo: () => 0, distancia: () => 0,
  leerRostro: async () => ({ ok: false, motivo: 'sin-rostro' }), miniatura: () => '', promediarDescriptores: () => [], textoMotivo: () => 'Coloca tu rostro',
}));

import RostroDialogo from '@/components/biometria/RostroDialogo.vue';
import HuellaLectorDialogo from '@/components/biometria/HuellaLectorDialogo.vue';
import { invalidarCompartido } from '@/utils/peticionCompartida';

const boton = (w: ReturnType<typeof mount>, texto: string) => w.findAll('button').find((b) => b.text().includes(texto))!;
const global = { stubs: { Teleport: true } };
let apagadas = 0;
const pedidas: MediaTrackConstraints[] = [];

beforeEach(() => {
  apiFetch.mockReset();
  invalidarCompartido('GET ');
  localStorage.clear();
  apagadas = 0;
  pedidas.length = 0;
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
    getUserMedia: vi.fn(async ({ video }: { video: MediaTrackConstraints }) => {
      pedidas.push(video);
      const pista = { stop: () => { apagadas++; }, getSettings: () => ({ facingMode: video.facingMode, deviceId: String(video.facingMode) }) };
      return { getTracks: () => [pista], getVideoTracks: () => [pista] };
    }),
    enumerateDevices: async () => [{ kind: 'videoinput', deviceId: 'user' }, { kind: 'videoinput', deviceId: 'environment' }],
  } });
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { configurable: true, get: () => 4 });
  Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { configurable: true, writable: true, value: null });
  HTMLMediaElement.prototype.play = vi.fn(async () => {});
});

describe('RostroDialogo', () => {
  const abrirCamara = async () => {
    apiFetch.mockResolvedValue({ disponible: true, registrado: false, consentimiento_en: null });
    const w = mount(RostroDialogo, { props: { endpoint: '/api/gym/clientes/1/rostro' }, global });
    await flushPromises();
    await boton(w, 'Registrar rostro').trigger('click');
    await w.get('input[type=checkbox]').setValue(true);
    await boton(w, 'Abrir cámara').trigger('click');
    await flushPromises();
    return w;
  };

  it('se puede cerrar mientras busca el rostro y apaga la cámara', async () => {
    const w = await abrirCamara();
    const x = w.get('.ff-ui-dialogo__cerrar');
    expect(x.attributes('disabled')).toBeUndefined();
    await x.trigger('click');
    expect(w.emitted('cerrar')).toHaveLength(1);
    w.unmount();
    expect(apagadas).toBe(1);
  });

  it('cambia de la cámara frontal a la trasera y la recuerda', async () => {
    const w = await abrirCamara();
    expect(pedidas[0]!.facingMode).toBe('user');
    expect(w.get('.rostro__camara').classes()).toContain('espejo');
    await w.get('.ff-boton-camara').trigger('click');
    await flushPromises();
    expect(pedidas[1]!.facingMode).toBe('environment');
    expect(w.get('.rostro__camara').classes()).not.toContain('espejo');
    expect(apagadas).toBe(1);
    expect(localStorage.getItem('ff-camara-rostro')).toContain('environment');
    await boton(w, 'Cancelar').trigger('click');
    expect(apagadas).toBe(2);
    expect(boton(w, 'Registrar rostro')).toBeTruthy();
    w.unmount();
  });

  it('avisa si la cámara llega negra', async () => {
    const w = await abrirCamara();
    await vi.waitFor(() => expect(w.text()).toContain('La cámara se ve negra'), { timeout: 4000 });
    w.unmount();
  });
});

describe('HuellaLectorDialogo', () => {
  it('registra con el lector USB, vincula al socio y borra la huella del equipo si el servidor la rechaza', async () => {
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
    const rutas: string[] = [];
    let registro: object | null = null;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const ruta = url.replace('http://localhost:5892', '');
      rutas.push(ruta);
      if (ruta === '/registrar') registro = { id: 'ff-1-10', fase: 'listo', tomas: 3, total: 3, aviso: '' };
      if (ruta === '/cancelar') registro = null;
      return { ok: true, json: async () => ({ sdk: true, lector: true, huellas: 0, registro, lectura: { n: 0, id: '', reconocida: false } }) };
    }));
    const estado = { huella: { disponible: true, registrado: false, pista: null }, identificador_lector: 'ff-1-10' };
    for (const acepta of [true, false]) {
      rutas.length = 0;
      registro = null;
      invalidarCompartido('GET ');
      apiFetch.mockReset().mockImplementation(async (_r: string, o: { method?: string }) => {
        if (o.method !== 'POST') return estado;
        if (!acepta) throw new Error('no');
        return { registrado: true };
      });
      const w = mount(HuellaLectorDialogo, { props: { idInscripto: 5 }, global });
      await flushPromises();
      await boton(w, 'Registrar huella').trigger('click');
      await w.get('input[type=checkbox]').setValue(true);
      await boton(w, 'Continuar').trigger('click');
      await vi.waitFor(() => expect(boton(w, 'Registrar huella')).toBeTruthy(), { timeout: 4000 });
      const envio = apiFetch.mock.calls.find((c) => c[1].method === 'POST')!;
      expect(envio[0]).toBe('/api/gym/clientes/5/huella');
      expect(envio[1].body).toEqual({ identificador: 'ff-1-10', consentimiento: true });
      expect(rutas.includes('/borrar')).toBe(!acepta);
      expect(rutas[rutas.length - 1]).toBe('/cancelar');
      w.unmount();
    }
    vi.unstubAllGlobals();
  });
});
