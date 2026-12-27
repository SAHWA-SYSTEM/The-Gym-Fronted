/**
 * Compresión de imágenes en el navegador antes de subirlas (productos del punto de venta):
 * reduce al lado mayor indicado y la guarda como WebP (o JPEG si el navegador no sabe WebP).
 * Así una foto de 4 MB del teléfono queda en ~100–250 KB, por debajo del límite del backend (2 MB).
 */

export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_BYTES_ORIGEN = 12 * 1024 * 1024; // la foto original; la comprimida debe quedar < 2 MB

/** Dimensiones finales conservando proporción; nunca agranda. */
export function escalarDimensiones(ancho: number, alto: number, ladoMax: number): { ancho: number; alto: number } {
  if (ancho <= 0 || alto <= 0) return { ancho: 0, alto: 0 };
  const factor = Math.min(1, ladoMax / Math.max(ancho, alto));
  return { ancho: Math.max(1, Math.round(ancho * factor)), alto: Math.max(1, Math.round(alto * factor)) };
}

/** Motivo legible si el archivo no se puede usar, o '' si está bien. */
export function validarArchivoImagen(archivo: File, tx: (es: string, en: string) => string): string {
  if (!TIPOS_IMAGEN.includes(archivo.type)) return tx('Usa una imagen JPG, PNG o WebP.', 'Use a JPG, PNG or WebP image.');
  if (archivo.size > MAX_BYTES_ORIGEN) return tx('La imagen pesa más de 12 MB.', 'The image is larger than 12 MB.');
  return '';
}

const cargar = (archivo: File) => new Promise<HTMLImageElement>((resolve, reject) => {
  const url = URL.createObjectURL(archivo);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen.')); };
  img.src = url;
});

export async function comprimirImagen(archivo: File, ladoMax = 900, calidad = 0.82): Promise<File> {
  const img = await cargar(archivo);
  const { ancho, alto } = escalarDimensiones(img.naturalWidth, img.naturalHeight, ladoMax);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  if (!ctx) return archivo;
  ctx.drawImage(img, 0, 0, ancho, alto);
  const blob = (tipo: string) => new Promise<Blob | null>((r) => lienzo.toBlob(r, tipo, calidad));
  let salida = await blob('image/webp');
  let tipo = 'image/webp';
  if (!salida || salida.type !== 'image/webp') { salida = await blob('image/jpeg'); tipo = 'image/jpeg'; }
  if (!salida) return archivo;
  // Si comprimir no ayudó (imagen ya pequeña), se sube la original.
  if (salida.size >= archivo.size && TIPOS_IMAGEN.includes(archivo.type)) return archivo;
  const base = (archivo.name || 'producto').replace(/\.[^.]+$/, '');
  return new File([salida], `${base}.${tipo === 'image/webp' ? 'webp' : 'jpg'}`, { type: tipo });
}
