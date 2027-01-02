/**
 * Funciones que todavía no tienen servidor en SAHWA. Apagadas no muestran ningún botón que no haga nada;
 * se encienden desde el entorno cuando su parte del servidor exista.
 */
export const BIOMETRIA = import.meta.env.VITE_BIOMETRIA !== '0';
/** Entrar con la huella del propio teléfono (passkeys): todavía sin servidor. */
export const PASSKEYS = import.meta.env.VITE_PASSKEYS === '1';
/** Encendido: el servidor decide si se ve (claves de Stripe puestas y cuenta del gimnasio conectada). Con '0' se quita del todo. */
export const PAGO_EN_LINEA = import.meta.env.VITE_PAGO_EN_LINEA !== '0';
/** Cargo mensual sin que el socio haga nada: todavía sin servidor. */
export const COBRO_AUTOMATICO = import.meta.env.VITE_COBRO_AUTOMATICO === '1';
export const AVISOS_PUSH = import.meta.env.VITE_AVISOS_PUSH === '1';
/** Factura electrónica de México (CFDI): necesita un proveedor autorizado contratado por el dueño del sitio. */
export const FACTURACION = import.meta.env.VITE_FACTURACION === '1';
