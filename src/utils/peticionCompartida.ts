/**
 * Lecturas compartidas (GET) para pantallas que montan varias piezas sobre el mismo recurso: ficha del cliente,
 * panel de biometría, diálogo de rostro/huella, QR tras el alta…
 *
 *  - Si ya hay una petición en curso con la misma clave, se reutiliza su promesa (sin segunda llamada).
 *  - El resultado se guarda unos segundos (por defecto 5 s): abrir un diálogo justo después de que el panel
 *    cargó no vuelve a pedir lo mismo.
 *  - Tras guardar o borrar, `invalidarCompartido(prefijo)` descarta lo guardado para que la siguiente lectura
 *    sea fresca.
 * Un error no se guarda: el siguiente intento vuelve a consultar.
 */
type Entrada = { promesa: Promise<unknown>; hasta: number };
const entradas = new Map<string, Entrada>();

export function obtenerCompartido<T>(clave: string, cargar: () => Promise<T>, vigenciaMs = 5000): Promise<T> {
  const ahora = Date.now();
  const previa = entradas.get(clave);
  if (previa && previa.hasta > ahora) return previa.promesa as Promise<T>;
  const promesa = cargar().catch((e) => {
    if (entradas.get(clave)?.promesa === promesa) entradas.delete(clave);
    throw e;
  });
  // Mientras está en curso vale "para siempre"; al resolverse, la vigencia corre desde ese momento.
  entradas.set(clave, { promesa, hasta: Number.POSITIVE_INFINITY });
  promesa.then(() => {
    const e = entradas.get(clave);
    if (e?.promesa === promesa) e.hasta = Date.now() + vigenciaMs;
  }, () => {});
  return promesa;
}

/** Descarta las lecturas guardadas cuya clave empieza con `prefijo` (todas si se omite). */
export function invalidarCompartido(prefijo = ''): void {
  for (const clave of [...entradas.keys()]) if (clave.startsWith(prefijo)) entradas.delete(clave);
}
