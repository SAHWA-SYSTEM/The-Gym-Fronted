/**
 * html2canvas 1.4 solo entiende #hex, rgb(), rgba(), hsl() y nombres de color. Los navegadores devuelven
 * color-mix() (y oklch/lab) ya calculado como `color(srgb r g b / a)`, que html2canvas no sabe leer: falla
 * o pinta transparente. Antes de capturar, esta función copia al clon los colores calculados en rgba().
 *
 * Uso: html2canvas(el, { onclone: (_doc, clon) => normalizarColoresParaCaptura(clon) })
 */

const PROPIEDADES = [
  'color', 'background-color', 'background-image',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'outline-color', 'box-shadow', 'text-shadow', 'fill', 'stroke', 'text-decoration-color',
] as const;

/** Funciones de color que html2canvas no interpreta. */
const NO_SOPORTADO = /\b(?:color|color-mix|oklch|oklab|lab|lch|hwb)\(/i;

let ctx: CanvasRenderingContext2D | null = null;
const cache = new Map<string, string>();

/** Convierte un color CSS cualquiera a rgba() pintando un píxel y leyéndolo (funciona con todo lo que el navegador entienda). */
export function aRgba(color: string): string {
  const previo = cache.get(color);
  if (previo) return previo;
  ctx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!ctx) return color;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0)';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
  const rgba = `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 1000) / 1000})`;
  cache.set(color, rgba);
  return rgba;
}

/** Reemplaza dentro de un valor (gradiente, sombra…) cada función de color no soportada por su rgba(). */
export function reemplazarColores(valor: string): string {
  if (!NO_SOPORTADO.test(valor)) return valor;
  let salida = '';
  let i = 0;
  const re = new RegExp(NO_SOPORTADO.source, 'gi');
  for (let m = re.exec(valor); m; m = re.exec(valor)) {
    // Busca el paréntesis que cierra esta función (puede haber anidados).
    let nivel = 0;
    let fin = m.index + m[0].length - 1;
    for (; fin < valor.length; fin++) {
      if (valor[fin] === '(') nivel++;
      else if (valor[fin] === ')' && --nivel === 0) break;
    }
    salida += valor.slice(i, m.index) + aRgba(valor.slice(m.index, fin + 1));
    i = fin + 1;
    re.lastIndex = i;
  }
  return salida + valor.slice(i);
}

/** Copia como estilo en línea, en `raiz` y sus descendientes, los colores calculados que html2canvas no entiende. */
export function normalizarColoresParaCaptura(raiz: HTMLElement): void {
  const vista = raiz.ownerDocument.defaultView;
  if (!vista) return;
  const elementos = [raiz, ...Array.from(raiz.querySelectorAll<HTMLElement>('*'))];
  for (const el of elementos) {
    const estilo = vista.getComputedStyle(el);
    for (const prop of PROPIEDADES) {
      const valor = estilo.getPropertyValue(prop);
      if (valor && NO_SOPORTADO.test(valor)) el.style.setProperty(prop, reemplazarColores(valor));
    }
  }
}
