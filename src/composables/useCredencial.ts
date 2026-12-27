/**
 * Carga, descarga e impresión de una credencial (vista previa en CredencialTarjeta).
 * El backend decide qué puede verse (sede asignada y matriz de permisos); un 403/503 se muestra tal cual.
 */
import { ref } from 'vue';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { descargarCredencial, dibujarCredencial, type DatosCredencial } from '@/utils/credencialCanvas';
import { tx, uiLang } from '@/composables/useUiLang';

export function useCredencial(endpoint: () => string) {
  const datos = ref<DatosCredencial | null>(null);
  const cargando = ref(false);
  const error = ref('');
  const exportando = ref<'' | 'png' | 'jpg' | 'imprimir'>('');

  const cargar = async () => {
    cargando.value = true;
    error.value = '';
    try {
      datos.value = await apiFetch<DatosCredencial>(endpoint(), { token: getGymToken(), cache: 'no-store' });
    } catch (e) {
      datos.value = null;
      error.value = textoSeguro(e, tx('No se pudo cargar la credencial.', 'Could not load the badge.'));
    } finally {
      cargando.value = false;
    }
  };

  const descargar = async (formato: 'png' | 'jpg') => {
    if (!datos.value || exportando.value) return;
    exportando.value = formato;
    try {
      await descargarCredencial(datos.value, formato, uiLang.value);
    } catch (e) {
      error.value = textoSeguro(e, tx('No se pudo generar la imagen.', 'Could not create the image.'));
    } finally {
      exportando.value = '';
    }
  };

  /**
   * Imprime solo la tarjeta a tamaño real (85.6 mm). Se usa la misma imagen de la descarga dentro de una capa
   * de impresión: nada del resto de la página sale en el papel.
   */
  const imprimir = async () => {
    if (!datos.value || exportando.value) return;
    exportando.value = 'imprimir';
    try {
      const lienzo = await dibujarCredencial(datos.value, { idioma: uiLang.value });
      const capa = document.createElement('div');
      capa.className = 'ff-capa-impresion-credencial';
      const img = new Image();
      img.alt = '';
      img.src = lienzo.toDataURL('image/png');
      await img.decode().catch(() => {});
      capa.appendChild(img);
      document.body.appendChild(capa);
      document.documentElement.classList.add('ff-imprime-credencial');
      const limpiar = () => {
        document.documentElement.classList.remove('ff-imprime-credencial');
        capa.remove();
        window.removeEventListener('afterprint', limpiar);
      };
      window.addEventListener('afterprint', limpiar);
      window.print();
      // Navegadores que no emiten afterprint (algunos móviles): limpiar al volver.
      setTimeout(limpiar, 60000);
    } catch (e) {
      error.value = textoSeguro(e, tx('No se pudo preparar la impresión.', 'Could not prepare printing.'));
    } finally {
      exportando.value = '';
    }
  };

  return { datos, cargando, error, exportando, cargar, descargar, imprimir };
}
