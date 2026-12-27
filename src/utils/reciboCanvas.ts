import { dinero } from '@/utils/region';
/**
 * Comprobante de pago dibujado con Canvas 2D (sin capturar el DOM).
 *
 * Antes se capturaba la vista previa con html2canvas: fallaba con los colores modernos (color-mix/oklch),
 * con el logo de otro dominio (lienzo "contaminado") y recortaba el folio con "…". Aquí se mide y se parte
 * cada texto, así que el folio y el nombre del socio salen completos, y el PNG y el PDF son la misma imagen.
 */
import { cargarFuentes, colorDeToken, dibujarImagen, familia, partir, rectRedondo } from './credencialCanvas';

export interface DatosRecibo {
  gimnasio: string;
  logo?: string | null;
  folio: string;
  fecha: string;
  hora: string;
  metodo: string;
  cliente: string;
  plan: string;
  concepto: string;
  /** Importes ya formateados (sin "$"). */
  membresia: string;
  recargo?: string | null;
  total: string;
  textos: {
    titulo: string; pagado: string; autorizado: string; fecha: string; hora: string; metodo: string; seccionPago: string;
    folio: string; cliente: string; registradoPor: string; caja: string; seccionDetalle: string; concepto: string;
    importe: string; recargo: string; subtotal: string; iva: string; total: string; codigo: string; pie1: string; pie2: string;
    generado: string;
  };
}

const W = 760; // ~86 mm a 225 ppp: nítido al imprimir en ticket o carta
const M = 44;

/** Logo de otro dominio: solo si permite CORS (si no, contaminaría el lienzo); si falla, se usa la inicial. */
function logoSeguro(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) img.crossOrigin = 'anonymous';
    const fin = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => { window.clearTimeout(fin); resolve(img.naturalWidth > 0 ? img : null); };
    img.onerror = () => { window.clearTimeout(fin); resolve(null); };
    img.src = src;
  });
}

export async function dibujarRecibo(d: DatosRecibo): Promise<HTMLCanvasElement> {
  const fTitulo = familia('--ff-font-heading', 'Oswald, Arial Narrow, sans-serif');
  const fTexto = familia('--ff-font-body', 'Inter, system-ui, sans-serif');
  const fMono = familia('--ff-font-mono', 'ui-monospace, Consolas, monospace');
  await cargarFuentes([`600 34px ${fTitulo}`, `700 22px ${fTexto}`, `600 22px ${fMono}`]);

  const coral = colorDeToken('--ff-tono-coral', 'rgba(255, 255, 255,1)');
  const exito = colorDeToken('--ff-success', 'rgba(34,160,90,1)');
  const acento = colorDeToken('--ff-accent', coral);
  const tinta = colorDeToken('--ff-tinta', 'rgba(31,36,48,1)');
  const tinta2 = colorDeToken('--ff-tinta-2', 'rgba(75,82,99,1)');
  const tinta3 = colorDeToken('--ff-tinta-3', 'rgba(107,114,128,1)');
  const linea = colorDeToken('--ff-papel-linea', 'rgba(229,231,235,1)');
  const papel2 = colorDeToken('--ff-papel-2', 'rgba(244,245,247,1)');
  const logo = await logoSeguro(d.logo);

  // Primer pase en un lienzo de medida para conocer el alto real (textos partidos en renglones).
  const medir = document.createElement('canvas').getContext('2d')!;
  const ancho = W - M * 2;
  const valorMax = ancho * 0.6;
  const filasInfo: Array<[string, string, boolean]> = [
    [d.textos.folio, d.folio, true], [d.textos.cliente, d.cliente || '—', false],
    [d.textos.registradoPor, d.textos.caja, false], [d.textos.metodo, d.metodo, false],
  ];
  const partirValor = (v: string, mono: boolean) => {
    medir.font = mono ? `600 22px ${fMono}` : `700 22px ${fTexto}`;
    return partirSinCorte(medir, v, valorMax);
  };
  const infoLineas = filasInfo.map(([, v, mono]) => partirValor(v, mono));
  medir.font = `600 26px ${fMono}`;
  const folioGrande = partirSinCorte(medir, d.folio, ancho - 40);

  const alto = 230 + 110 + 92 + 40 + infoLineas.reduce((s, l) => s + 26 + l.length * 30, 0) + 40
    + 120 + (d.recargo ? 66 : 0) + 210 + 70 + folioGrande.length * 34 + 220 + 400; // holgura: se recorta al final

  const c = document.createElement('canvas');
  c.width = W;
  c.height = Math.ceil(alto);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, c.height);
  ctx.textBaseline = 'alphabetic';

  // Cabecera
  ctx.fillStyle = coral;
  ctx.fillRect(0, 0, W, 10);
  let y = 54;
  const lado = 70;
  ctx.save();
  rectRedondo(ctx, M, y, lado, lado, 16);
  ctx.clip();
  if (logo) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(M, y, lado, lado);
    dibujarImagen(ctx, logo, M, y, lado, lado, 'contain');
  } else {
    ctx.fillStyle = coral;
    ctx.fillRect(M, y, lado, lado);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 38px ${fTitulo}`;
    ctx.textAlign = 'center';
    ctx.fillText((d.gimnasio.trim()[0] || 'G').toUpperCase(), M + lado / 2, y + 49);
    ctx.textAlign = 'left';
  }
  ctx.restore();
  ctx.fillStyle = tinta;
  ctx.font = `600 34px ${fTitulo}`;
  const nombreGym = partir(ctx, d.gimnasio.toUpperCase(), ancho - lado - 20, 2);
  nombreGym.forEach((l, i) => ctx.fillText(l, M + lado + 20, y + 32 + i * 36));
  ctx.fillStyle = tinta3;
  ctx.font = `700 17px ${fTexto}`;
  ctx.fillText(d.textos.titulo, M + lado + 20, y + 32 + nombreGym.length * 36);
  y += Math.max(lado, 32 + nombreGym.length * 36) + 34;
  ctx.fillStyle = linea;
  ctx.fillRect(M, y, ancho, 2);
  y += 28;

  // Estado
  ctx.fillStyle = papel2;
  rectRedondo(ctx, M, y, ancho, 82, 14);
  ctx.fill();
  ctx.fillStyle = exito;
  ctx.beginPath();
  ctx.arc(M + 44, y + 41, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(M + 33, y + 42); ctx.lineTo(M + 41, y + 50); ctx.lineTo(M + 56, y + 33);
  ctx.stroke();
  ctx.fillStyle = tinta;
  ctx.font = `800 24px ${fTexto}`;
  ctx.fillText(d.textos.pagado, M + 86, y + 37);
  ctx.fillStyle = tinta2;
  ctx.font = `500 18px ${fTexto}`;
  ctx.fillText(d.textos.autorizado, M + 86, y + 62);
  y += 82 + 30;

  // Fecha · hora · método (tres columnas, el método se parte si es largo)
  const col = ancho / 3;
  const metas: Array<[string, string]> = [[d.textos.fecha, d.fecha], [d.textos.hora, d.hora], [d.textos.metodo, d.metodo]];
  let altoMeta = 0;
  metas.forEach(([e, v], i) => {
    const x = M + i * col + (i ? 16 : 0);
    ctx.fillStyle = tinta3;
    ctx.font = `700 15px ${fTexto}`;
    ctx.fillText(e.toUpperCase(), x, y + 18);
    ctx.fillStyle = tinta;
    ctx.font = `600 20px ${fMono}`;
    const ls = partirSinCorte(ctx, v, col - 22);
    ls.forEach((l, j) => ctx.fillText(l, x, y + 46 + j * 24));
    altoMeta = Math.max(altoMeta, 46 + (ls.length - 1) * 24);
    if (i) { ctx.fillStyle = linea; ctx.fillRect(M + i * col, y, 2, altoMeta + 8); }
  });
  y += altoMeta + 50;

  // Información del pago (valores completos, partidos en renglones)
  ctx.fillStyle = coral;
  ctx.font = `800 16px ${fTexto}`;
  ctx.fillText(d.textos.seccionPago.toUpperCase(), M, y);
  y += 16;
  filasInfo.forEach(([etq, , mono], i) => {
    const ls = infoLineas[i]!;
    const h = 26 + ls.length * 30;
    ctx.fillStyle = tinta3;
    ctx.font = `600 18px ${fTexto}`;
    ctx.fillText(etq, M, y + 34);
    ctx.fillStyle = tinta;
    ctx.font = mono ? `600 22px ${fMono}` : `700 22px ${fTexto}`;
    ctx.textAlign = 'right';
    ls.forEach((l, j) => ctx.fillText(l, W - M, y + 34 + j * 30));
    ctx.textAlign = 'left';
    y += h;
    ctx.fillStyle = linea;
    ctx.fillRect(M, y, ancho, 1);
  });
  y += 40;

  // Detalle
  ctx.fillStyle = coral;
  ctx.font = `800 16px ${fTexto}`;
  ctx.fillText(d.textos.seccionDetalle.toUpperCase(), M, y);
  y += 34;
  const concepto = (titulo: string, sub: string, monto: string) => {
    ctx.fillStyle = tinta;
    ctx.font = `700 22px ${fTexto}`;
    ctx.fillText(titulo, M, y);
    ctx.fillStyle = tinta2;
    ctx.font = `500 18px ${fTexto}`;
    ctx.fillText(partir(ctx, sub, ancho * 0.6, 1)[0] || '', M, y + 26);
    ctx.fillStyle = tinta;
    ctx.font = `700 22px ${fMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(monto, W - M, y + 10);
    ctx.textAlign = 'left';
    y += 66;
  };
  concepto(d.concepto, d.plan || '—', d.membresia);
  if (d.recargo) concepto(d.textos.recargo, '', `+ ${d.recargo}`);
  y += 6;

  // Totales
  const extra = d.recargo ? 32 : 0;
  ctx.fillStyle = papel2;
  rectRedondo(ctx, M, y, ancho, 170 + extra, 16);
  ctx.fill();
  const fila = (e: string, v: string, yy: number) => {
    ctx.fillStyle = tinta2;
    ctx.font = `500 19px ${fTexto}`;
    ctx.fillText(e, M + 22, yy);
    ctx.font = `600 20px ${fMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(v, W - M - 22, yy);
    ctx.textAlign = 'left';
  };
  fila(d.textos.subtotal, d.membresia, y + 38);
  if (d.recargo) fila(d.textos.recargo, `+ ${d.recargo}`, y + 70);
  fila(`${d.textos.iva} (0%)`, dinero(0), y + 70 + extra);
  ctx.fillStyle = linea;
  ctx.fillRect(M + 22, y + 90 + extra, ancho - 44, 2);
  ctx.fillStyle = acento;
  ctx.font = `800 20px ${fTexto}`;
  ctx.fillText(d.textos.total, M + 22, y + 138 + extra);
  ctx.font = `700 40px ${fMono}`;
  ctx.textAlign = 'right';
  ctx.fillText(d.total, W - M - 22, y + 144 + extra);
  ctx.textAlign = 'left';
  y += 170 + extra + 40;

  // Código de verificación: el folio completo, partido si hace falta
  ctx.fillStyle = tinta;
  for (let i = 0, x = W / 2 - 150; i < 48; i++) {
    const w = i % 4 === 0 ? 5 : i % 3 === 0 ? 3 : 2;
    ctx.fillRect(x, y, w, 50);
    x += w + 3.3;
  }
  y += 86;
  ctx.font = `600 26px ${fMono}`;
  ctx.textAlign = 'center';
  folioGrande.forEach((l) => { ctx.fillText(l, W / 2, y); y += 34; });
  ctx.fillStyle = tinta3;
  ctx.font = `700 15px ${fTexto}`;
  ctx.fillText(d.textos.codigo.toUpperCase(), W / 2, y);
  y += 54;

  // Pie
  ctx.fillStyle = tinta3;
  ctx.font = `500 18px ${fTexto}`;
  ctx.fillText(d.textos.pie1, W / 2, y);
  ctx.fillStyle = tinta2;
  ctx.font = `700 19px ${fTexto}`;
  ctx.fillText(d.textos.pie2, W / 2, y + 28);
  ctx.fillStyle = coral;
  ctx.fillRect(W / 2 - 34, y + 50, 68, 4);
  ctx.fillStyle = tinta2;
  ctx.font = `600 20px ${fTitulo}`;
  ctx.fillText(partir(ctx, d.gimnasio, ancho, 1)[0] || '', W / 2, y + 86);
  ctx.fillStyle = tinta3;
  ctx.font = `500 15px ${fTexto}`;
  ctx.fillText(d.textos.generado, W / 2, y + 110);
  ctx.textAlign = 'left';

  // Recorta el sobrante del alto estimado
  const final = Math.min(c.height, Math.ceil(y + 140));
  if (final < c.height) {
    const r = document.createElement('canvas');
    r.width = W;
    r.height = final;
    r.getContext('2d')!.drawImage(c, 0, 0);
    return r;
  }
  return c;
}

/** Como partir(), pero sin límite de renglones ni "…": si una "palabra" (p. ej. un folio) no cabe, se corta por caracteres. */
export function partirSinCorte(ctx: CanvasRenderingContext2D, texto: string, max: number): string[] {
  const salida: string[] = [];
  let actual = '';
  const empujarPalabra = (p: string) => {
    let resto = p;
    while (ctx.measureText(resto).width > max && resto.length > 1) {
      let n = resto.length;
      while (n > 1 && ctx.measureText(resto.slice(0, n)).width > max) n--;
      salida.push(resto.slice(0, n));
      resto = resto.slice(n);
    }
    return resto;
  };
  for (const palabra of String(texto || '—').split(/\s+/).filter(Boolean)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (ctx.measureText(prueba).width <= max) { actual = prueba; continue; }
    if (actual) salida.push(actual);
    actual = empujarPalabra(palabra);
  }
  if (actual) salida.push(actual);
  return salida.length ? salida : ['—'];
}

export function nombreArchivoRecibo(folio: string, ext: 'png' | 'pdf'): string {
  const limpio = String(folio || 'pago').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'pago';
  return `Recibo_${limpio}.${ext}`;
}

function descargarBlob(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function descargarReciboPng(d: DatosRecibo): Promise<void> {
  const c = await dibujarRecibo(d);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('No se pudo generar la imagen.');
  descargarBlob(blob, nombreArchivoRecibo(d.folio, 'png'));
}

/**
 * PDF con jsPDF (carga perezosa). Si el módulo no carga (sin red, chunk viejo tras un despliegue), se abre la
 * impresión del sistema con la misma imagen para "Guardar como PDF": devuelve 'impresion' en ese caso.
 */
export async function descargarReciboPdf(d: DatosRecibo): Promise<'pdf' | 'impresion'> {
  const c = await dibujarRecibo(d);
  const imagen = c.toDataURL('image/png');
  const anchoMm = 86;
  const altoMm = (c.height * anchoMm) / c.width;
  let jsPDF: typeof import('jspdf').jsPDF | null = null;
  try {
    jsPDF = (await import('jspdf')).jsPDF;
  } catch {
    jsPDF = null;
  }
  if (jsPDF) {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [anchoMm, altoMm], compress: true });
    pdf.addImage(imagen, 'PNG', 0, 0, anchoMm, altoMm);
    pdf.save(nombreArchivoRecibo(d.folio, 'pdf'));
    return 'pdf';
  }
  imprimirImagen(imagen, anchoMm);
  return 'impresion';
}

function imprimirImagen(src: string, anchoMm: number): void {
  const capa = document.createElement('div');
  capa.className = 'ff-capa-impresion-recibo';
  const img = new Image();
  img.alt = '';
  img.src = src;
  img.style.width = `${anchoMm}mm`;
  capa.appendChild(img);
  document.body.appendChild(capa);
  document.documentElement.classList.add('ff-imprime-recibo');
  const limpiar = () => {
    document.documentElement.classList.remove('ff-imprime-recibo');
    capa.remove();
    window.removeEventListener('afterprint', limpiar);
  };
  window.addEventListener('afterprint', limpiar);
  window.setTimeout(() => window.print(), 60);
  window.setTimeout(limpiar, 60000);
}
