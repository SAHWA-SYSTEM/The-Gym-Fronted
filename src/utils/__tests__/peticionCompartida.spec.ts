import { describe, expect, it, vi } from 'vitest';
import { invalidarCompartido, obtenerCompartido } from '@/utils/peticionCompartida';

describe('peticionCompartida', () => {
  it('reutiliza la petición en curso y el resultado reciente; invalidar fuerza otra lectura', async () => {
    const cargar = vi.fn(async () => ({ ok: 1 }));
    const [a, b] = await Promise.all([obtenerCompartido('GET /x/5/biometria', cargar), obtenerCompartido('GET /x/5/biometria', cargar)]);
    expect(a).toBe(b);
    await obtenerCompartido('GET /x/5/biometria', cargar);
    expect(cargar).toHaveBeenCalledTimes(1);
    invalidarCompartido('GET /x/5');
    await obtenerCompartido('GET /x/5/biometria', cargar);
    expect(cargar).toHaveBeenCalledTimes(2);
  });

  it('un error no se guarda', async () => {
    const cargar = vi.fn().mockRejectedValueOnce(new Error('red')).mockResolvedValueOnce('bien');
    await expect(obtenerCompartido('GET /y', cargar)).rejects.toThrow('red');
    await expect(obtenerCompartido('GET /y', cargar)).resolves.toBe('bien');
    expect(cargar).toHaveBeenCalledTimes(2);
  });
});
