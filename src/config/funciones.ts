/**
 * Funciones que todavía no tienen servidor en SAHWA. Apagadas no muestran ningún botón que no haga nada;
 * se encienden desde el entorno cuando su parte del servidor exista.
 */
export const BIOMETRIA = import.meta.env.VITE_BIOMETRIA === '1';
export const PAGO_EN_LINEA = import.meta.env.VITE_PAGO_EN_LINEA === '1';
export const AVISOS_PUSH = import.meta.env.VITE_AVISOS_PUSH === '1';
/** Factura electrónica de México (CFDI): necesita un proveedor autorizado contratado por el dueño del sitio. */
export const FACTURACION = import.meta.env.VITE_FACTURACION === '1';
