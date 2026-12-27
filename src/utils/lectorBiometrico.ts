/**
 * Lector conectado al equipo de recepción (QR, tarjeta o huella).
 *
 * Integración: el software del lector (o un puente local) dispara en la página
 *   window.dispatchEvent(new CustomEvent('sahwa:lector', { detail: { codigo } }))   // QR / credencial leída
 *   window.dispatchEvent(new CustomEvent('sahwa:lector', { detail: { huella } }))   // id de la huella reconocida
 * La huella nunca llega al navegador: el lector la compara en su memoria y solo entrega su identificador.
 */
export const EVENTO_LECTOR = 'sahwa:lector';
export const PATRON_ID_HUELLA = /^[A-Za-z0-9._:-]{1,128}$/;

export type LecturaLector = { codigo?: string; huella?: string };

export function escucharLector(alLeer: (l: LecturaLector) => void): () => void {
  const manejador = (e: Event) => {
    const d = (e as CustomEvent<LecturaLector>).detail;
    if (!d || typeof d !== 'object') return;
    const codigo = typeof d.codigo === 'string' ? d.codigo.trim() : '';
    const huella = typeof d.huella === 'string' ? d.huella.trim() : '';
    if (huella && PATRON_ID_HUELLA.test(huella)) alLeer({ huella });
    else if (codigo) alLeer({ codigo });
  };
  window.addEventListener(EVENTO_LECTOR, manejador);
  return () => window.removeEventListener(EVENTO_LECTOR, manejador);
}
