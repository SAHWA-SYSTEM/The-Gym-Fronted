import { onBeforeUnmount, watch, type Ref } from 'vue';

/**
 * Las barras "Guardar cambios" que se fijan al pie (perfil del gimnasio, del coach, del socio) publican su
 * altura en --ff-barra-guardar-h sobre <html>. Los avisos flotantes del pie (p. ej. "Activa las notificaciones")
 * suman esa variable a su `bottom` y quedan por encima de la barra en lugar de tapar el botón Guardar.
 *
 *   useBarraGuardarFlotante(hayCambios);           // 84px por defecto
 *   useBarraGuardarFlotante(hayCambios, '96px');
 */
export function useBarraGuardarFlotante(activa: Ref<boolean>, altura = '84px'): void {
  if (typeof document === 'undefined') return;
  const raiz = document.documentElement;
  const aplicar = (on: boolean) => {
    if (on) raiz.style.setProperty('--ff-barra-guardar-h', altura);
    else raiz.style.removeProperty('--ff-barra-guardar-h');
  };
  watch(activa, aplicar, { immediate: true });
  onBeforeUnmount(() => aplicar(false));
}
