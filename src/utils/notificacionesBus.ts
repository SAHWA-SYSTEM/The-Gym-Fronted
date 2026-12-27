/**
 * Bus global de toasts SAHWA (sin window.alert/confirm/prompt).
 * Cualquier vista, diálogo o composable puede llamar `emitirNotificacion(...)` y la instancia
 * global de <NotificationSystem global /> montada en App.vue lo muestra con el tema activo.
 */
export type TipoNotificacionUi = 'success' | 'error' | 'warning' | 'info';

export interface EventoNotificacionUi {
  mensaje: string;
  tipo: TipoNotificacionUi;
  duracion: number;
}

const EVENTO = 'sahwa:toast';

export const emitirNotificacion = (
  mensaje: string,
  tipo: TipoNotificacionUi = 'success',
  duracion = 3500,
): void => {
  if (typeof window === 'undefined' || !mensaje) return;
  window.dispatchEvent(new CustomEvent<EventoNotificacionUi>(EVENTO, {
    detail: { mensaje, tipo, duracion },
  }));
};

export const suscribirNotificaciones = (
  listener: (ev: EventoNotificacionUi) => void,
): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<EventoNotificacionUi>).detail;
    if (detail?.mensaje) listener(detail);
  };
  window.addEventListener(EVENTO, handler);
  return () => window.removeEventListener(EVENTO, handler);
};
