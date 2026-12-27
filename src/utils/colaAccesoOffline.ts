/**
 * Cola offline del escáner de acceso (punto 23). Si la recepción pierde la red, cada entrada escaneada se
 * guarda en IndexedDB con su hora real y se envía a /api/gym/control-acceso/registrar (con escaneado_en)
 * en cuanto vuelve la conexión. Límites: 500 entradas y 24 h (el backend rechaza horas más viejas);
 * se borra cada entrada al enviarla o si el servidor la rechaza de forma definitiva (4xx).
 */
export interface EntradaPendiente {
  id?: number;
  sede_id: number;
  codigo_qr?: string;
  id_inscripto?: number;
  /** 'lector' si vino de un lector conectado (Metodo_Registro "Lector"). */
  origen?: 'camara' | 'manual' | 'lector';
  escaneado_en: string; // ISO
}

const BD = 'sahwa-offline';
const ALMACEN = 'acceso';
const MAXIMO = 500;
const VIGENCIA_MS = 24 * 60 * 60 * 1000;

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falla) => {
    if (typeof indexedDB === 'undefined') { falla(new Error('Sin IndexedDB')); return; }
    const req = indexedDB.open(BD, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(ALMACEN)) req.result.createObjectStore(ALMACEN, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falla(req.error);
  });
}

async function operar<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, falla) => {
      const req = fn(db.transaction(ALMACEN, modo).objectStore(ALMACEN));
      req.onsuccess = () => ok(req.result);
      req.onerror = () => falla(req.error);
    });
  } finally {
    db.close();
  }
}

export async function pendientes(): Promise<EntradaPendiente[]> {
  try { return (await operar('readonly', s => s.getAll())) as EntradaPendiente[]; } catch { return []; }
}

export async function encolar(e: Omit<EntradaPendiente, 'id'>): Promise<boolean> {
  try {
    const lista = await pendientes();
    if (lista.length >= MAXIMO) return false;
    await operar('readwrite', s => s.add(e));
    return true;
  } catch {
    return false;
  }
}

async function quitar(id: number): Promise<void> {
  try { await operar('readwrite', s => s.delete(id)); } catch { /* se reintenta luego */ }
}

/** ¿El error es de red (sin conexión), no una respuesta del servidor? */
export function esErrorDeRed(e: unknown): boolean {
  return (typeof navigator !== 'undefined' && navigator.onLine === false) || e instanceof TypeError;
}

let sincronizando = false;

/**
 * Envía lo pendiente. `enviar` hace el POST y devuelve el status HTTP (0 si no hubo red).
 * @returns cuántas se enviaron
 */
export async function sincronizar(enviar: (e: EntradaPendiente) => Promise<number>, ahora = Date.now()): Promise<number> {
  if (sincronizando) return 0;
  sincronizando = true;
  let enviadas = 0;
  try {
    for (const e of await pendientes()) {
      if (e.id === undefined) continue;
      if (ahora - Date.parse(e.escaneado_en) > VIGENCIA_MS) { await quitar(e.id); continue; }
      const status = await enviar(e);
      if (status === 0 || status === 429 || status >= 500) break; // sin red o servidor ocupado: reintentar luego
      await quitar(e.id); // 2xx enviada; 4xx definitiva (QR inválido, baja, sede no permitida)
      if (status < 300) enviadas++;
    }
  } finally {
    sincronizando = false;
  }
  return enviadas;
}
