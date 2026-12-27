/**
 * Cliente HTTP central de la API de SAHWA.
 *
 * - apiUrl(): base única (VITE_API_URL sin /api final) para no repetir la lógica en cada pantalla.
 * - apiFetch(): JSON de ida y vuelta, Bearer, tiempo límite y errores legibles (ErrorPeticionApi, con el
 *   mismo texto que errorDeRespuesta). Un 401 lo atiende utils/sesionCaducada (envuelve window.fetch).
 * - operacionIdempotente(): clave X-Idempotency-Key para cobros. La misma clave se reutiliza en los
 *   reintentos de una operación (doble clic, red que se cae a mitad) y el backend no cobra dos veces;
 *   tras un cobro exitoso se renueva para la siguiente operación.
 *
 * Las pantallas existentes pueden migrar poco a poco; lo nuevo debe usar este cliente.
 */
import { errorDeRespuesta } from './erroresApi';

export const CABECERA_IDEMPOTENCIA = 'X-Idempotency-Key';

export function apiUrl(ruta = ''): string {
  const base = String(import.meta.env.VITE_API_URL || '')
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');
  return `${base}${ruta.startsWith('/') ? ruta : `/${ruta}`}`;
}

export class ErrorPeticionApi extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly codigo: string | null,
    readonly datos: unknown,
    readonly campos: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ErrorPeticionApi';
  }
}

export function nuevaClaveIdempotencia(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface OperacionIdempotente {
  /** Cabeceras con la clave actual, para sumar a las de la petición. */
  cabeceras(): Record<string, string>;
  /** Tras un cobro exitoso: la siguiente operación usa otra clave. */
  renovar(): void;
  readonly clave: string;
}

export function operacionIdempotente(): OperacionIdempotente {
  let clave = nuevaClaveIdempotencia();
  return {
    cabeceras: () => ({ [CABECERA_IDEMPOTENCIA]: clave }),
    renovar: () => {
      clave = nuevaClaveIdempotencia();
    },
    get clave() {
      return clave;
    },
  };
}

export interface OpcionesApi extends Omit<RequestInit, 'body'> {
  token?: string | null;
  /** Objeto → JSON; FormData / string se envían tal cual. */
  body?: unknown;
  /** Clave de idempotencia (cobros). */
  idempotencia?: OperacionIdempotente | string;
  timeoutMs?: number;
}

export async function apiFetch<T = Record<string, unknown>>(ruta: string, opciones: OpcionesApi = {}): Promise<T> {
  const { token, body, idempotencia, timeoutMs = 30000, headers, signal, ...resto } = opciones;
  const cabeceras: Record<string, string> = { Accept: 'application/json', ...(headers as Record<string, string> | undefined) };
  if (token) cabeceras.Authorization = `Bearer ${token}`;
  if (idempotencia) {
    Object.assign(
      cabeceras,
      typeof idempotencia === 'string' ? { [CABECERA_IDEMPOTENCIA]: idempotencia } : idempotencia.cabeceras(),
    );
  }

  let cuerpo: BodyInit | undefined;
  if (body instanceof FormData || typeof body === 'string' || body instanceof Blob) cuerpo = body as BodyInit;
  else if (body !== undefined) {
    cuerpo = JSON.stringify(body);
    cabeceras['Content-Type'] = 'application/json';
  }

  const control = new AbortController();
  const alAbortar = () => control.abort();
  if (signal?.aborted) {
    control.abort();
  } else {
    signal?.addEventListener('abort', alAbortar, { once: true });
  }
  const temporizador = setTimeout(() => control.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(/^https?:\/\//i.test(ruta) ? ruta : apiUrl(ruta), {
      ...resto,
      method: resto.method || (cuerpo !== undefined ? 'POST' : 'GET'),
      headers: cabeceras,
      body: cuerpo,
      signal: control.signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ErrorPeticionApi(
      control.signal.aborted
        ? 'El servidor tardó demasiado en responder. Inténtalo de nuevo.'
        : 'No se pudo conectar con el servidor. Comprueba la conexión.',
      0,
      'RED',
      null,
    );
  } finally {
    clearTimeout(temporizador);
    signal?.removeEventListener('abort', alAbortar);
  }

  const datos = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const e = errorDeRespuesta(datos, res.status);
    const codigo = (datos as { codigo?: unknown } | null)?.codigo;
    throw new ErrorPeticionApi(e.mensaje, res.status, typeof codigo === 'string' ? codigo : null, datos, e.campos);
  }
  if (idempotencia && typeof idempotencia !== 'string') idempotencia.renovar();
  return datos as T;
}
