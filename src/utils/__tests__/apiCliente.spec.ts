import { afterEach, describe, expect, it, vi } from 'vitest';
import { CABECERA_IDEMPOTENCIA, ErrorPeticionApi, apiFetch, operacionIdempotente } from '@/utils/apiCliente';

const respuesta = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

describe('apiCliente', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reusa la clave en un reintento y la renueva tras el éxito', async () => {
    const op = operacionIdempotente();
    const claves: string[] = [];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_u, init) => {
      claves.push(String((init?.headers as Record<string, string>)[CABECERA_IDEMPOTENCIA]));
      return claves.length === 1 ? respuesta(422, { message: 'Monto inválido' }) : respuesta(201, { ok: true });
    });

    await expect(apiFetch('/api/x', { body: { monto: 0 }, idempotencia: op, token: 't' })).rejects.toBeInstanceOf(ErrorPeticionApi);
    await apiFetch('/api/x', { body: { monto: 10 }, idempotencia: op, token: 't' });
    await apiFetch('/api/x', { body: { monto: 10 }, idempotencia: op, token: 't' });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(claves[0]).toBe(claves[1]); // error → mismo intento
    expect(claves[2]).not.toBe(claves[1]); // éxito → nueva operación
  });

  it('expone status y codigo del error del backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(respuesta(409, { message: 'En curso', codigo: 'IDEMPOTENCIA_EN_CURSO' }));
    const e = await apiFetch('/api/x', { body: {} }).catch((x) => x);
    expect(e).toBeInstanceOf(ErrorPeticionApi);
    expect(e.status).toBe(409);
    expect(e.codigo).toBe('IDEMPOTENCIA_EN_CURSO');
  });

  it('una falla de red da un mensaje claro', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const e = await apiFetch('/api/x').catch((x) => x);
    expect(e.status).toBe(0);
    expect(e.codigo).toBe('RED');
  });
});
