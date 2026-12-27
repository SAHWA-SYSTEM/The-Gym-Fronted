import { readonly, shallowRef } from 'vue';
import { textoSeguro } from '@/utils/erroresApi';
import { emitirNotificacion } from '@/utils/notificacionesBus';

export interface OpcionesAccionBoton {
  exito?: string;
  errorFallback?: string;
  silencioso?: boolean;
}

/**
 * Guardia estándar para botones de acción (guardar, cobrar, enviar, aplicar, eliminar):
 *  - Bloquea doble clic / reentrada mientras la promesa está en vuelo.
 *  - Reactiva siempre el botón en `finally` (éxito, error o validación).
 *  - Emite feedback por el sistema de toasts de SAHWA.
 */
export function useAccionBoton() {
  const cargando = shallowRef(false);

  const ejecutar = async <T>(
    tarea: () => Promise<T>,
    opciones: OpcionesAccionBoton = {},
  ): Promise<T | undefined> => {
    if (cargando.value) return undefined;
    cargando.value = true;
    try {
      const resultado = await tarea();
      if (opciones.exito && !opciones.silencioso) {
        emitirNotificacion(opciones.exito, 'success');
      }
      return resultado;
    } catch (e) {
      if (!opciones.silencioso) {
        emitirNotificacion(
          textoSeguro(e, opciones.errorFallback || 'No se pudo completar la operación.'),
          'error',
        );
      }
      return undefined;
    } finally {
      cargando.value = false;
    }
  };

  return {
    cargando: readonly(cargando),
    ejecutar,
  };
}
