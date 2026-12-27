import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _reiniciarCatalogo, cargarCatalogoEjercicios, cargarNativo } from '@/utils/catalogoEjercicios';

const URL_REMOTA = 'https://sitio.test/data/exercises.json';
const catalogo = [{ id: '0001', name: '3/4 sit-up', gif_url: 'videos/0001-2gPfomN.gif' }];
const respuesta = (datos: unknown, status = 200) => new Response(JSON.stringify(datos), { status, headers: { 'Content-Type': 'application/json' } });

/** Cache API mínima en memoria (jsdom no la trae). */
function instalarCaches() {
  const guardado = new Map<string, Response>();
  const cache = {
    match: vi.fn(async (url: string) => guardado.get(url)?.clone()),
    put: vi.fn(async (url: string, r: Response) => { guardado.set(url, r); }),
    delete: vi.fn(async (url: string) => guardado.delete(url)),
  };
  vi.stubGlobal('caches', { open: vi.fn(async () => cache) });
  return { guardado, cache };
}

beforeEach(() => { _reiniciarCatalogo(); localStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('catálogo de ejercicios', () => {
  it('en la web lo pide al propio sitio y una sola vez por sesión', async () => {
    const fetchMock = vi.fn(async (_url: string) => respuesta(catalogo));
    vi.stubGlobal('fetch', fetchMock);
    const [a, b] = await Promise.all([cargarCatalogoEjercicios(), cargarCatalogoEjercicios()]);
    expect(a).toEqual(catalogo);
    expect(b).toBe(a);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe('/data/exercises.json');
  });

  it('un fallo no queda memorizado', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(respuesta({}, 503)).mockResolvedValueOnce(respuesta(catalogo)));
    await expect(cargarCatalogoEjercicios()).rejects.toThrow('503');
    await expect(cargarCatalogoEjercicios()).resolves.toEqual(catalogo);
  });

  it('nativo: la primera vez descarga y guarda; después funciona sin red', async () => {
    const { guardado } = instalarCaches();
    vi.stubGlobal('fetch', vi.fn(async () => respuesta(catalogo)));
    expect(await cargarNativo(URL_REMOTA)).toEqual(catalogo);
    expect(guardado.has(URL_REMOTA)).toBe(true);

    const sinRed = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    vi.stubGlobal('fetch', sinRed);
    expect(await cargarNativo(URL_REMOTA)).toEqual(catalogo);
    expect(sinRed).not.toHaveBeenCalled(); // revisado hace menos de un día
  });

  it('nativo: con una copia de más de un día la usa y revisa en segundo plano', async () => {
    const { guardado, cache } = instalarCaches();
    guardado.set(URL_REMOTA, respuesta(catalogo));
    localStorage.setItem('ff_catalogo_ejercicios_revisado', String(Date.now() - 2 * 24 * 3600 * 1000));
    const nuevo = [...catalogo, { id: '0002', name: 'air bike' }];
    const fetchMock = vi.fn(async () => respuesta(nuevo));
    vi.stubGlobal('fetch', fetchMock);

    expect(await cargarNativo(URL_REMOTA)).toEqual(catalogo); // no espera la red
    await vi.waitFor(() => expect(cache.put).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(URL_REMOTA, expect.objectContaining({ credentials: 'omit' }));
    expect(await cargarNativo(URL_REMOTA)).toEqual(nuevo);
  });

  it('nativo: sin red y sin copia, falla con un error claro', async () => {
    instalarCaches();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(cargarNativo(URL_REMOTA)).rejects.toThrow('Failed to fetch');
  });
});
