/** Guarda la apariencia de la mascota en el servidor, esperando un momento por si el socio sigue probando prendas. */
import { onBeforeUnmount, ref } from 'vue';
import type { Apariencia } from './catalogo';

export function useGuardarApariencia(enviar: (a: Apariencia) => Promise<unknown>) {
  const error = ref(false);
  let espera = 0, pendiente: Apariencia | null = null;
  const mandar = async () => {
    clearTimeout(espera);
    const a = pendiente; pendiente = null;
    if (!a) return;
    try { await enviar(a); error.value = false; } catch { error.value = true; }
  };
  const guardar = (a: Apariencia) => { pendiente = a; clearTimeout(espera); espera = window.setTimeout(mandar, 700); };
  // Al salir de la pantalla no se pierde el último cambio.
  onBeforeUnmount(mandar);
  return { guardar, error };
}
