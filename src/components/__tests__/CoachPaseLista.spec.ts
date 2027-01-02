import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

const coachApi = vi.fn();
vi.mock('@/components/GYM_COACH/coachApi', async (original) => ({
  ...(await original<typeof import('@/components/GYM_COACH/coachApi')>()),
  coachApi: (...args: unknown[]) => coachApi(...args),
}));
vi.mock('@/utils/rostro', () => ({
  camaraDisponible: () => true,
  cargarMotorRostro: vi.fn(async () => ({})),
  leerRostro: vi.fn(async () => ({ ok: false, motivo: 'sin-rostro' })),
  distancia: () => 0,
  textoMotivo: () => '',
}));

import CoachPaseLista from '@/components/GYM_COACH/CoachPaseLista.vue';
import { CoachApiError } from '@/components/GYM_COACH/coachApi';

const QR = 'a'.repeat(64);
const sesion = { id: 7, nombre: 'Spinning', inicio: '07:00', fin: '08:00', tipo: 'clase' as const, capacidad: 10, reservas: 3, asistieron: 1 };
let stop: ReturnType<typeof vi.fn>;

beforeEach(() => {
  coachApi.mockReset();
  stop = vi.fn();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop }] })) } });
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { configurable: true, get: () => 4 });
  HTMLMediaElement.prototype.play = vi.fn(async () => {});
  // Lector QR nativo simulado: devuelve siempre la credencial del socio.
  (window as unknown as { BarcodeDetector: unknown }).BarcodeDetector = class { detect = async () => [{ rawValue: QR }]; };
});
afterEach(() => { delete (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector; });

const montar = () => mount(CoachPaseLista, { props: { sesion, modo: 'qr' }, global: { stubs: { Teleport: true } } });

describe('CoachPaseLista (pase de lista con QR / rostro)', () => {
  it('sin lugar apartado pide confirmación y al confirmar reenvía con confirmar=true', async () => {
    coachApi
      .mockRejectedValueOnce(new CoachApiError('Sin lugar', 409, {}, { requiere_confirmacion: true, nombre: 'Ana López', cupo_disponible: 7 }))
      .mockResolvedValueOnce({ nombre: 'Ana López', marcado: true, nueva_reserva: true, entrada_gimnasio: { registrada: true, duplicada: false } });
    const w = montar();
    await vi.waitFor(() => expect(w.find('.pl__confirmar').exists()).toBe(true), { timeout: 3000 });
    expect(w.get('.pl__confirmar').text()).toContain('Ana López');
    expect(w.get('.pl__confirmar').text()).toContain('7 lugar');
    expect(coachApi).toHaveBeenCalledWith('/agenda/7/pase-lista', { method: 'POST', body: { metodo: 'qr', codigo_qr: QR, confirmar: false } });

    await w.get('.pl__confirmar .ff-ui-btn--primario').trigger('click');
    await flushPromises();
    expect(coachApi).toHaveBeenLastCalledWith('/agenda/7/pase-lista', { method: 'POST', body: { metodo: 'qr', codigo_qr: QR, confirmar: true } });
    expect(w.get('.pl__feed').text()).toContain('Lugar confirmado');
    expect(w.get('.pl__progreso strong').text()).toBe('2');
    w.unmount();
  });

  it('modo prueba: lee el QR pero no llama al backend ni registra asistencia', async () => {
    const w = mount(CoachPaseLista, { props: { sesion: { ...sesion, id: 0 }, modo: 'qr', demo: true }, global: { stubs: { Teleport: true } } });
    await vi.waitFor(() => expect(w.find('.pl__feed').exists()).toBe(true), { timeout: 3000 });
    expect(coachApi).not.toHaveBeenCalled();
    expect(w.get('.pl__demo').text()).toContain('Modo prueba');
    expect(w.get('.pl__feed').text()).toContain('no se registró asistencia');
    w.unmount();
    expect(stop).toHaveBeenCalled();
  });

  it('un QR repetido no se reenvía en ráfaga y la cámara se apaga al cerrar', async () => {
    coachApi.mockResolvedValue({ nombre: 'Ana López', duplicado: true });
    const w = montar();
    await vi.waitFor(() => expect(w.find('.pl__feed').exists()).toBe(true), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 900));
    expect(coachApi).toHaveBeenCalledTimes(1); // mismo código dentro de 4 s: ignorado
    expect(w.get('.pl__feed').text()).toContain('Ya tenía asistencia');

    w.unmount();
    expect(stop).toHaveBeenCalled();
  });
});
