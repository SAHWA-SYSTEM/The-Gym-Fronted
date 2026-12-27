/**
 * Generador Canvas 2D de tickets y reportes PNG/PDF del Punto de venta (SAHWA).
 *
 * Usa medición real de texto (partirSinCorte) y alto dinámico, evitando recortes en móvil o escritorio
 * y eliminando fallos de html2canvas con color-mix()/oklch o imágenes cross-origin.
 */
import { monedaActual, regionActual } from '@/utils/region';
import { cargarFuentes, colorDeToken, familia, partir, rectRedondo } from './credencialCanvas';
import { partirSinCorte } from './reciboCanvas';

export interface LineaTicketPos {
  nombre: string;
  cantidad: number;
  precio_unitario?: number | null;
  subtotal?: number | null;
}

export interface DatosTicketPos {
  folio: number;
  fecha: string;
  gimnasio?: string | null;
  sucursal?: string | null;
  metodo: string;
  total: number;
  lineas: LineaTicketPos[];
  recibido?: number | null;
  cambio?: number | null;
  socio?: string | null;
  cancelada?: boolean;
  motivo?: string | null;
}

export interface ProductoGananciaPos {
  nombre: string;
  sku?: string | null;
  unidades: number;
  ingresos: number;
  costo_total: number;
  ganancia: number;
  margen_pct: number;
  sin_costo?: boolean;
}

export interface DatosGananciasPos {
  gimnasio?: string | null;
  sucursal?: string | null;
  periodoEtiqueta: string;
  rango: string;
  ventasTotales: number;
  costoTotal: number;
  gananciaNeta: number;
  margenPromedio: number;
  unidades: number;
  tickets: number;
  productos: ProductoGananciaPos[];
}

export interface DatosCortePos {
  gimnasio?: string | null;
  sucursal?: string | null;
  responsable?: string | null;
  fechaEtiqueta: string;
  generadoEn: string;
  efectivo: { ventas: number; total: number };
  tarjeta: { ventas: number; total: number };
  transferencia: { ventas: number; total: number };
  total: number;
  tickets: number;
  unidades: number;
  canceladas: { ventas: number; total: number };
  fondoInicial: number;
  efectivoEsperado: number;
  efectivoContado: number | null;
  diferencia: number | null;
  productos: Array<{ nombre: string; unidades: number; ingresos: number }>;
}

const W = 760;
const M = 42;

const mxn = (v: number | string | null | undefined) =>
  Number(v || 0).toLocaleString(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' });

function paleta() {
  const coral = colorDeToken('--ff-tono-coral', 'rgba(255, 255, 255,1)');
  return {
    coral,
    acento: colorDeToken('--ff-accent', coral),
    exito: colorDeToken('--ff-success', 'rgba(22,163,74,1)'),
    peligro: colorDeToken('--ff-danger', 'rgba(220,38,38,1)'),
    tinta: colorDeToken('--ff-tinta', 'rgba(24,28,38,1)'),
    tinta2: colorDeToken('--ff-tinta-2', 'rgba(71,80,98,1)'),
    tinta3: colorDeToken('--ff-tinta-3', 'rgba(107,114,128,1)'),
    linea: colorDeToken('--ff-papel-linea', 'rgba(226,232,240,1)'),
    papel2: colorDeToken('--ff-papel-2', 'rgba(244,246,249,1)'),
    fTitulo: familia('--ff-font-heading', 'Oswald, Arial Narrow, sans-serif'),
    fTexto: familia('--ff-font-body', 'Inter, system-ui, sans-serif'),
    fMono: familia('--ff-font-mono', 'ui-monospace, Consolas, monospace'),
  };
}

async function prepararFuentes(p: ReturnType<typeof paleta>) {
  await cargarFuentes([`600 32px ${p.fTitulo}`, `700 20px ${p.fTexto}`, `600 20px ${p.fMono}`]);
}

function crearLienzo(altoEstimado: number) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Math.max(600, Math.ceil(altoEstimado));
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, c.height);
  ctx.textBaseline = 'alphabetic';
  return { c, ctx };
}

function recortarLienzo(c: HTMLCanvasElement, altoFinal: number): HTMLCanvasElement {
  const h = Math.min(c.height, Math.max(400, Math.ceil(altoFinal)));
  if (h >= c.height) return c;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = h;
  out.getContext('2d')!.drawImage(c, 0, 0);
  return out;
}

function cabecera(
  ctx: CanvasRenderingContext2D,
  p: ReturnType<typeof paleta>,
  gimnasio: string,
  sucursal: string,
  subtitulo: string,
): number {
  const ancho = W - M * 2;
  ctx.fillStyle = p.coral;
  ctx.fillRect(0, 0, W, 10);

  let y = 52;
  const lado = 58;
  ctx.save();
  rectRedondo(ctx, M, y, lado, lado, 14);
  ctx.fillStyle = p.coral;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 32px ${p.fTitulo}`;
  ctx.textAlign = 'center';
  ctx.fillText((gimnasio.trim()[0] || 'F').toUpperCase(), M + lado / 2, y + 41);
  ctx.textAlign = 'left';
  ctx.restore();

  ctx.fillStyle = p.tinta;
  ctx.font = `600 30px ${p.fTitulo}`;
  const nom = partir(ctx, gimnasio.toUpperCase(), ancho - lado - 18, 2);
  nom.forEach((l, i) => ctx.fillText(l, M + lado + 18, y + 28 + i * 32));
  const ySub = y + 28 + nom.length * 32;
  ctx.fillStyle = p.tinta3;
  ctx.font = `700 16px ${p.fTexto}`;
  const sub = sucursal && sucursal !== gimnasio ? `${subtitulo} · ${sucursal}` : subtitulo;
  const subLineas = partirSinCorte(ctx, sub, ancho - lado - 18);
  subLineas.forEach((l, i) => ctx.fillText(l, M + lado + 18, ySub + i * 21));

  y = Math.max(y + lado, ySub + (subLineas.length - 1) * 21) + 26;
  ctx.fillStyle = p.linea;
  ctx.fillRect(M, y, ancho, 2);
  return y + 26;
}

function pie(ctx: CanvasRenderingContext2D, p: ReturnType<typeof paleta>, y: number, linea1: string, linea2: string): number {
  const ancho = W - M * 2;
  ctx.fillStyle = p.linea;
  ctx.fillRect(M, y, ancho, 1.5);
  y += 30;
  ctx.textAlign = 'center';
  ctx.fillStyle = p.tinta2;
  ctx.font = `700 18px ${p.fTexto}`;
  ctx.fillText(linea1, W / 2, y);
  ctx.fillStyle = p.tinta3;
  ctx.font = `500 15px ${p.fTexto}`;
  ctx.fillText(linea2, W / 2, y + 24);
  ctx.fillStyle = p.coral;
  ctx.fillRect(W / 2 - 32, y + 40, 64, 4);
  ctx.textAlign = 'left';
  return y + 72;
}

function lineaPunteada(ctx: CanvasRenderingContext2D, p: ReturnType<typeof paleta>, y: number): void {
  ctx.save();
  ctx.strokeStyle = p.linea;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(M, y);
  ctx.lineTo(W - M, y);
  ctx.stroke();
  ctx.restore();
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

export function nombreArchivoPos(prefijo: string, sufijo: string | number, ext: 'png' | 'pdf' = 'png'): string {
  const limpio = String(sufijo || 'pos').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'pos';
  return `${prefijo}_${limpio}.${ext}`;
}

/* ============================================================================
 * 1. Ticket de venta POS
 * ============================================================================ */

export async function dibujarTicketPos(d: DatosTicketPos): Promise<HTMLCanvasElement> {
  const p = paleta();
  await prepararFuentes(p);
  const ancho = W - M * 2;
  const altoEst = 760 + d.lineas.length * 64 + (d.socio ? 56 : 0) + (d.cancelada ? 90 : 0) + 260;
  const { c, ctx } = crearLienzo(altoEst);

  const gym = (d.gimnasio || 'SAHWA').trim();
  const suc = (d.sucursal || '').trim();
  let y = cabecera(ctx, p, gym, suc, 'PUNTO DE VENTA · TICKET');

  // Banda de estado
  ctx.fillStyle = p.papel2;
  rectRedondo(ctx, M, y, ancho, 74, 14);
  ctx.fill();
  ctx.fillStyle = d.cancelada ? p.peligro : p.exito;
  ctx.beginPath();
  ctx.arc(M + 38, y + 37, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (d.cancelada) {
    ctx.moveTo(M + 30, y + 29); ctx.lineTo(M + 46, y + 45);
    ctx.moveTo(M + 46, y + 29); ctx.lineTo(M + 30, y + 45);
  } else {
    ctx.moveTo(M + 29, y + 38); ctx.lineTo(M + 36, y + 45); ctx.lineTo(M + 48, y + 30);
  }
  ctx.stroke();

  ctx.fillStyle = p.tinta;
  ctx.font = `800 22px ${p.fTexto}`;
  ctx.fillText(d.cancelada ? 'VENTA CANCELADA' : 'COMPRA CONFIRMADA', M + 74, y + 34);
  ctx.fillStyle = p.tinta2;
  ctx.font = `600 17px ${p.fMono}`;
  ctx.fillText(`FOLIO #${d.folio}  ·  ${d.fecha}`, M + 74, y + 57);
  y += 74 + 22;

  if (d.cancelada && d.motivo) {
    ctx.fillStyle = p.peligro;
    ctx.font = `600 17px ${p.fTexto}`;
    for (const l of partirSinCorte(ctx, `Motivo: ${d.motivo}`, ancho)) {
      ctx.fillText(l, M, y);
      y += 23;
    }
    y += 8;
  }

  // Metadatos (Sucursal, Socio, Método)
  const meta: Array<[string, string]> = [];
  if (suc) meta.push(['Sucursal', suc]);
  if (d.socio) meta.push(['Socio', d.socio]);
  meta.push(['Método de pago', d.metodo]);

  for (const [k, v] of meta) {
    ctx.fillStyle = p.tinta3;
    ctx.font = `600 17px ${p.fTexto}`;
    ctx.fillText(k, M, y + 22);
    ctx.fillStyle = p.tinta;
    ctx.font = `700 18px ${p.fTexto}`;
    const ls = partirSinCorte(ctx, v, ancho * 0.62);
    ctx.textAlign = 'right';
    ls.forEach((l, i) => ctx.fillText(l, W - M, y + 22 + i * 24));
    ctx.textAlign = 'left';
    y += 18 + ls.length * 24;
    ctx.fillStyle = p.linea;
    ctx.fillRect(M, y, ancho, 1);
    y += 6;
  }

  y += 20;
  ctx.fillStyle = p.coral;
  ctx.font = `800 15px ${p.fTexto}`;
  ctx.fillText('PRODUCTOS', M, y);
  ctx.textAlign = 'right';
  ctx.fillText('IMPORTE', W - M, y);
  ctx.textAlign = 'left';
  y += 16;
  lineaPunteada(ctx, p, y);
  y += 26;

  let piezas = 0;
  for (const item of d.lineas) {
    piezas += Number(item.cantidad || 0);
    ctx.fillStyle = p.tinta;
    ctx.font = `700 19px ${p.fTexto}`;
    const desc = `${item.cantidad}× ${item.nombre}`;
    const ls = partirSinCorte(ctx, desc, ancho - 170);
    ls.forEach((l, i) => ctx.fillText(l, M, y + i * 24));

    ctx.font = `600 19px ${p.fMono}`;
    ctx.textAlign = 'right';
    const subTexto = item.subtotal != null ? mxn(item.subtotal) : '';
    ctx.fillText(subTexto, W - M, y);
    ctx.textAlign = 'left';

    if (item.precio_unitario != null && item.cantidad > 1) {
      ctx.fillStyle = p.tinta3;
      ctx.font = `500 15px ${p.fMono}`;
      ctx.fillText(`${mxn(item.precio_unitario)} c/u`, M, y + ls.length * 24 - 2);
      y += ls.length * 24 + 24;
    } else {
      y += Math.max(30, ls.length * 24 + 10);
    }
  }

  y += 6;
  // Caja de totales
  const extras = (d.recibido != null ? 1 : 0) + (d.cambio != null ? 1 : 0);
  const altoBox = 112 + extras * 32;
  ctx.fillStyle = p.papel2;
  rectRedondo(ctx, M, y, ancho, altoBox, 16);
  ctx.fill();

  let ty = y + 34;
  ctx.fillStyle = p.tinta2;
  ctx.font = `600 17px ${p.fTexto}`;
  ctx.fillText(`Artículos (${piezas} ${piezas === 1 ? 'pieza' : 'piezas'})`, M + 22, ty);
  ctx.font = `600 18px ${p.fMono}`;
  ctx.textAlign = 'right';
  ctx.fillText(d.metodo, W - M - 22, ty);
  ctx.textAlign = 'left';

  if (d.recibido != null) {
    ty += 32;
    ctx.fillStyle = p.tinta2;
    ctx.font = `500 18px ${p.fTexto}`;
    ctx.fillText('Efectivo recibido', M + 22, ty);
    ctx.font = `600 18px ${p.fMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(mxn(d.recibido), W - M - 22, ty);
    ctx.textAlign = 'left';
  }
  if (d.cambio != null) {
    ty += 32;
    ctx.fillStyle = p.exito;
    ctx.font = `700 18px ${p.fTexto}`;
    ctx.fillText('Cambio entregado', M + 22, ty);
    ctx.font = `700 19px ${p.fMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(mxn(d.cambio), W - M - 22, ty);
    ctx.textAlign = 'left';
  }

  ty += 16;
  ctx.fillStyle = p.linea;
  ctx.fillRect(M + 22, ty, ancho - 44, 2);
  ty += 42;

  ctx.fillStyle = p.acento;
  ctx.font = `800 20px ${p.fTexto}`;
  ctx.fillText('TOTAL', M + 22, ty);
  ctx.font = `700 36px ${p.fMono}`;
  ctx.textAlign = 'right';
  ctx.fillText(mxn(d.total), W - M - 22, ty + 4);
  ctx.textAlign = 'left';

  y += altoBox + 28;
  y = pie(ctx, p, y, '¡Gracias por tu compra!', `${gym} · Comprobante POS #${d.folio}`);
  return recortarLienzo(c, y + 26);
}

export async function descargarTicketPosPng(d: DatosTicketPos): Promise<void> {
  const c = await dibujarTicketPos(d);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('No se pudo generar la imagen del ticket.');
  descargarBlob(blob, nombreArchivoPos('Ticket_POS', d.folio, 'png'));
}

export async function descargarTicketPosPdf(d: DatosTicketPos): Promise<'pdf' | 'impresion'> {
  const c = await dibujarTicketPos(d);
  const imagen = c.toDataURL('image/png');
  const anchoMm = 86;
  const altoMm = (c.height * anchoMm) / c.width;
  try {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [anchoMm, altoMm], compress: true });
    pdf.addImage(imagen, 'PNG', 0, 0, anchoMm, altoMm);
    pdf.save(nombreArchivoPos('Ticket_POS', d.folio, 'pdf'));
    return 'pdf';
  } catch {
    const capa = document.createElement('div');
    capa.className = 'ff-capa-impresion-recibo';
    const img = new Image();
    img.src = imagen;
    img.alt = '';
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
    return 'impresion';
  }
}

/* ============================================================================
 * 2. Ticket / Resumen PNG de Ganancias POS por producto
 * ============================================================================ */

export async function dibujarGananciasPos(d: DatosGananciasPos): Promise<HTMLCanvasElement> {
  const p = paleta();
  await prepararFuentes(p);
  const ancho = W - M * 2;
  const altoEst = 700 + d.productos.length * 86 + 240;
  const { c, ctx } = crearLienzo(altoEst);

  const gym = (d.gimnasio || 'SAHWA').trim();
  const suc = (d.sucursal || '').trim();
  let y = cabecera(ctx, p, gym, suc, `RESUMEN DE GANANCIAS · ${d.periodoEtiqueta.toUpperCase()}`);

  ctx.fillStyle = p.tinta2;
  ctx.font = `600 17px ${p.fMono}`;
  ctx.fillText(`Periodo: ${d.rango}  ·  ${d.tickets} tickets  ·  ${d.unidades} uds`, M, y);
  y += 24;

  // 4 KPIs en cuadrícula 2x2
  const kpiW = (ancho - 14) / 2;
  const kpiH = 82;
  const kpis: Array<{ etq: string; val: string; color: string }> = [
    { etq: 'VENTAS TOTALES', val: mxn(d.ventasTotales), color: p.tinta },
    { etq: 'COSTO TOTAL', val: mxn(d.costoTotal), color: p.tinta2 },
    { etq: 'GANANCIA NETA', val: mxn(d.gananciaNeta), color: d.gananciaNeta >= 0 ? p.exito : p.peligro },
    { etq: 'MARGEN PROMEDIO', val: `${d.margenPromedio.toFixed(1)} %`, color: p.acento },
  ];
  kpis.forEach((k, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = M + col * (kpiW + 14);
    const ky = y + row * (kpiH + 12);
    ctx.fillStyle = p.papel2;
    rectRedondo(ctx, x, ky, kpiW, kpiH, 12);
    ctx.fill();
    ctx.fillStyle = p.tinta3;
    ctx.font = `700 13px ${p.fTexto}`;
    ctx.fillText(k.etq, x + 16, ky + 28);
    ctx.fillStyle = k.color;
    ctx.font = `700 26px ${p.fMono}`;
    ctx.fillText(k.val, x + 16, ky + 64);
  });
  y += (kpiH + 12) * 2 + 22;

  ctx.fillStyle = p.coral;
  ctx.font = `800 15px ${p.fTexto}`;
  ctx.fillText('DESGLOSE POR PRODUCTO', M, y);
  ctx.textAlign = 'right';
  ctx.fillText('GANANCIA / MARGEN', W - M, y);
  ctx.textAlign = 'left';
  y += 14;
  lineaPunteada(ctx, p, y);
  y += 26;

  if (!d.productos.length) {
    ctx.fillStyle = p.tinta3;
    ctx.font = `500 18px ${p.fTexto}`;
    ctx.fillText('Sin ventas registradas en este periodo.', M, y);
    y += 34;
  } else {
    for (const item of d.productos) {
      ctx.fillStyle = p.tinta;
      ctx.font = `700 18px ${p.fTexto}`;
      const nomLineas = partirSinCorte(ctx, item.nombre, ancho - 220);
      nomLineas.forEach((l, i) => ctx.fillText(l, M, y + i * 22));

      ctx.fillStyle = item.ganancia >= 0 ? p.exito : p.peligro;
      ctx.font = `700 19px ${p.fMono}`;
      ctx.textAlign = 'right';
      ctx.fillText(mxn(item.ganancia), W - M, y);
      ctx.fillStyle = p.tinta3;
      ctx.font = `600 15px ${p.fMono}`;
      ctx.fillText(`${item.margen_pct.toFixed(1)}%`, W - M, y + 22);
      ctx.textAlign = 'left';

      const detY = y + Math.max(1, nomLineas.length) * 22 + 2;
      ctx.fillStyle = p.tinta2;
      ctx.font = `500 15px ${p.fMono}`;
      const skuTxt = item.sku ? `${item.sku} · ` : '';
      const costoTxt = item.sin_costo ? 'Sin costo' : `Costo ${mxn(item.costo_total)}`;
      ctx.fillText(`${skuTxt}${item.unidades} uds · Venta ${mxn(item.ingresos)} · ${costoTxt}`, M, detY);

      y = detY + 14;
      ctx.fillStyle = p.linea;
      ctx.fillRect(M, y, ancho, 1);
      y += 22;
    }
  }

  y += 10;
  y = pie(ctx, p, y, `${gym}${suc && suc !== gym ? ` · ${suc}` : ''}`, `Resumen generado el ${new Date().toLocaleString(regionActual(), { dateStyle: 'medium', timeStyle: 'short' })}`);
  return recortarLienzo(c, y + 26);
}

export async function descargarGananciasPosPng(d: DatosGananciasPos, sufijo: string): Promise<void> {
  const c = await dibujarGananciasPos(d);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('No se pudo generar la imagen del reporte.');
  descargarBlob(blob, nombreArchivoPos('Ganancias_POS', sufijo, 'png'));
}

/* ============================================================================
 * 3. Ticket PNG de Corte de caja POS
 * ============================================================================ */

export async function dibujarCortePos(d: DatosCortePos): Promise<HTMLCanvasElement> {
  const p = paleta();
  await prepararFuentes(p);
  const ancho = W - M * 2;
  const altoEst = 960 + d.productos.length * 42 + 240;
  const { c, ctx } = crearLienzo(altoEst);

  const gym = (d.gimnasio || 'SAHWA').trim();
  const suc = (d.sucursal || '').trim();
  let y = cabecera(ctx, p, gym, suc, 'CORTE DE CAJA · PUNTO DE VENTA');

  // Metadatos
  const metas: Array<[string, string]> = [
    ['Fecha del corte', d.fechaEtiqueta],
    ['Generado', d.generadoEn],
  ];
  if (d.responsable) metas.push(['Responsable', d.responsable]);
  for (const [k, v] of metas) {
    ctx.fillStyle = p.tinta3;
    ctx.font = `600 17px ${p.fTexto}`;
    ctx.fillText(k, M, y + 18);
    ctx.fillStyle = p.tinta;
    ctx.font = `700 18px ${p.fTexto}`;
    ctx.textAlign = 'right';
    ctx.fillText(v, W - M, y + 18);
    ctx.textAlign = 'left';
    y += 34;
  }

  y += 12;
  ctx.fillStyle = p.coral;
  ctx.font = `800 15px ${p.fTexto}`;
  ctx.fillText('VENTAS POR MÉTODO DE PAGO', M, y);
  y += 14;
  lineaPunteada(ctx, p, y);
  y += 26;

  const metodos: Array<[string, { ventas: number; total: number }]> = [
    ['Efectivo', d.efectivo],
    ['Tarjeta', d.tarjeta],
    ['Transferencia', d.transferencia],
  ];
  for (const [etq, m] of metodos) {
    ctx.fillStyle = p.tinta;
    ctx.font = `600 19px ${p.fTexto}`;
    ctx.fillText(`${etq} (${m.ventas})`, M, y);
    ctx.font = `700 20px ${p.fMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(mxn(m.total), W - M, y);
    ctx.textAlign = 'left';
    y += 32;
  }

  // Total + Cancelaciones
  ctx.fillStyle = p.papel2;
  rectRedondo(ctx, M, y, ancho, 114, 14);
  ctx.fill();
  ctx.fillStyle = p.acento;
  ctx.font = `800 18px ${p.fTexto}`;
  ctx.fillText(`TOTAL COBRADO (${d.tickets} tickets · ${d.unidades} uds)`, M + 20, y + 36);
  ctx.font = `700 32px ${p.fMono}`;
  ctx.textAlign = 'right';
  ctx.fillText(mxn(d.total), W - M - 20, y + 40);
  ctx.textAlign = 'left';

  ctx.fillStyle = d.canceladas.ventas > 0 ? p.peligro : p.tinta3;
  ctx.font = `600 17px ${p.fTexto}`;
  ctx.fillText(`Cancelaciones (${d.canceladas.ventas})`, M + 20, y + 84);
  ctx.font = `700 18px ${p.fMono}`;
  ctx.textAlign = 'right';
  ctx.fillText(mxn(d.canceladas.total), W - M - 20, y + 84);
  ctx.textAlign = 'left';
  y += 114 + 26;

  // Arqueo de efectivo
  ctx.fillStyle = p.coral;
  ctx.font = `800 15px ${p.fTexto}`;
  ctx.fillText('ARQUEO DE EFECTIVO', M, y);
  y += 14;
  lineaPunteada(ctx, p, y);
  y += 26;

  const arqueo: Array<[string, string, string]> = [
    ['Fondo inicial', mxn(d.fondoInicial), p.tinta],
    ['Efectivo esperado (fondo + ventas)', mxn(d.efectivoEsperado), p.tinta],
    ['Efectivo contado', d.efectivoContado != null ? mxn(d.efectivoContado) : 'Sin capturar', p.tinta],
    [
      'Diferencia',
      d.diferencia != null ? `${d.diferencia > 0 ? '+' : ''}${mxn(d.diferencia)}` : '—',
      d.diferencia == null ? p.tinta3 : Math.abs(d.diferencia) < 0.01 ? p.exito : d.diferencia > 0 ? p.acento : p.peligro,
    ],
  ];
  for (const [k, v, col] of arqueo) {
    ctx.fillStyle = p.tinta2;
    ctx.font = `600 18px ${p.fTexto}`;
    ctx.fillText(k, M, y);
    ctx.fillStyle = col;
    ctx.font = `700 19px ${p.fMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(v, W - M, y);
    ctx.textAlign = 'left';
    y += 32;
  }

  // Productos vendidos
  if (d.productos.length) {
    y += 14;
    ctx.fillStyle = p.coral;
    ctx.font = `800 15px ${p.fTexto}`;
    ctx.fillText('PRODUCTOS VENDIDOS', M, y);
    ctx.textAlign = 'right';
    ctx.fillText('INGRESOS', W - M, y);
    ctx.textAlign = 'left';
    y += 14;
    lineaPunteada(ctx, p, y);
    y += 26;
    for (const prod of d.productos.slice(0, 30)) {
      ctx.fillStyle = p.tinta;
      ctx.font = `600 17px ${p.fTexto}`;
      const ls = partirSinCorte(ctx, `${prod.unidades}× ${prod.nombre}`, ancho - 160);
      ls.forEach((l, i) => ctx.fillText(l, M, y + i * 21));
      ctx.font = `600 18px ${p.fMono}`;
      ctx.textAlign = 'right';
      ctx.fillText(mxn(prod.ingresos), W - M, y);
      ctx.textAlign = 'left';
      y += Math.max(28, ls.length * 21 + 8);
    }
  }

  y += 16;
  y = pie(ctx, p, y, `${gym}${suc && suc !== gym ? ` · ${suc}` : ''}`, 'Corte de caja Punto de venta · SAHWA');
  return recortarLienzo(c, y + 26);
}

export async function descargarCortePosPng(d: DatosCortePos, sufijo: string): Promise<void> {
  const c = await dibujarCortePos(d);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('No se pudo generar la imagen del corte.');
  descargarBlob(blob, nombreArchivoPos('Corte_POS', sufijo, 'png'));
}
