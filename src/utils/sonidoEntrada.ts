/**
 * Sonido de entrada de SAHWA: tres golpes con acordes que suben, uno por foto, y resuelven cuando aparece el nombre.
 * Son archivos ya hechos (la partitura y cómo regenerarlos: scripts/entrada), para que abrir la app no cueste cálculo.
 */
import logo from '@/assets/sonido/entrada-logo.aac?url';
import breve from '@/assets/sonido/entrada-breve.aac?url';

/** logo: con el comienzo de la app. panel: el mismo, sin el soplo con el que se abre la app. breve: movimiento reducido. */
export type VarianteEntrada = 'logo' | 'panel' | 'breve';
const ARCHIVOS: Record<VarianteEntrada, string> = { logo, panel: logo, breve };
/** Segundo en que se corta el sonido en el panel (antes del soplo de salida). */
export const FIN_PANEL_S = 3.7;

const datos = new Map<string, Promise<AudioBuffer>>();
/** Descarga y abre el sonido una sola vez (sin esperar permiso para sonar, así entra en el primer cuadro); si falla, se vuelve a intentar la próxima. */
export const prepararEntrada = (variante: VarianteEntrada): Promise<AudioBuffer> => {
  const url = ARCHIVOS[variante];
  let d = datos.get(url);
  if (!d) {
    d = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error(`sonido ${r.status}`);
      return new OfflineAudioContext(2, 1, 44100).decodeAudioData(await r.arrayBuffer());
    });
    datos.set(url, d);
    d.catch(() => datos.delete(url));
  }
  return d;
};
