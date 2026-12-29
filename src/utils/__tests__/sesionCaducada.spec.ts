import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

/** Instala el envoltorio sobre un fetch simulado que responde con `status`. Módulo nuevo en cada prueba. */
async function preparar(status: number) {
  vi.resetModules();
  const fetchFalso = vi.fn(async () => new Response('{}', { status }));
  vi.stubGlobal('fetch', fetchFalso);
  window.fetch = fetchFalso as unknown as typeof window.fetch;
  const redirigir = vi.fn();
  const modulo = await import('../sesionCaducada');
  modulo.instalarManejoSesionCaducada({ redirigir });
  return { redirigir, modulo, fetchFalso };
}

const conToken = (token: string): RequestInit => ({ headers: { Authorization: `Bearer ${token}` } });

describe('sesionCaducada', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('auth_token', 'vigente');
    sessionStorage.setItem('user_role', 'GYM_RECEPCIONIST');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('un 401 con el token vigente borra la sesión y regresa al login con aviso', async () => {
    const { redirigir, modulo } = await preparar(401);
    await window.fetch(`${API}/api/gym/clientes?sede_id=10`, conToken('vigente'));

    expect(redirigir).toHaveBeenCalledTimes(1);
    expect(redirigir.mock.calls[0]?.[0]).toMatch(/^\/login/);
    expect(sessionStorage.getItem('auth_token')).toBeNull();
    expect(sessionStorage.getItem('user_role')).toBeNull();
    expect(sessionStorage.getItem(modulo.CLAVE_AVISO_SESION_EXPIRADA)).toBe('1');
  });

  it('manda la cookie y el idioma solo a nuestra API', async () => {
    const { fetchFalso } = await preparar(200);
    await window.fetch(`${API}/api/gym/clientes`, conToken('vigente'));
    await window.fetch('https://otro-sitio.test/api/x');
    const [propia, ajena] = (fetchFalso.mock.calls as unknown as [string, RequestInit | undefined][]).map((c) => c[1]);

    expect(propia?.credentials).toBe('include');
    expect(new Headers(propia?.headers).get('Accept-Language')).toBe('es');
    expect(new Headers(propia?.headers).get('Authorization')).toBe('Bearer vigente');
    expect(ajena).toBeUndefined();
  });

  it('ignora el 401 de una petición hecha con un token anterior', async () => {
    const { redirigir } = await preparar(401);
    await window.fetch(`${API}/api/gym/clientes`, conToken('viejo'));

    expect(redirigir).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('auth_token')).toBe('vigente');
  });

  it('ignora el 401 del login (credenciales incorrectas) y de rutas públicas', async () => {
    const { redirigir } = await preparar(401);
    await window.fetch(`${API}/api/auth/login`, { method: 'POST', ...conToken('vigente') });
    await window.fetch(`${API}/api/public/sucursales`, conToken('vigente'));

    expect(redirigir).not.toHaveBeenCalled();
  });

  it('avisa cuando el gimnasio está vencido, en pausa o bloqueado (423) sin cerrar la sesión', async () => {
    const { redirigir, modulo } = await preparar(423), aviso = vi.fn();
    window.addEventListener(modulo.EVENTO_CUENTA_INACTIVA, aviso);
    await window.fetch(`${API}/api/gym/clientes`, conToken('vigente'));
    await window.fetch(`${API}/api/auth/login`, { method: 'POST' });
    window.removeEventListener(modulo.EVENTO_CUENTA_INACTIVA, aviso);

    expect(aviso).toHaveBeenCalledTimes(1);
    expect(redirigir).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('auth_token')).toBe('vigente');
  });

  it('no hace nada con respuestas que no son 401', async () => {
    const { redirigir } = await preparar(403);
    await window.fetch(`${API}/api/gym/precios`, conToken('vigente'));

    expect(redirigir).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('auth_token')).toBe('vigente');
  });
});
