/**
 * Credencial dibujada directo en <canvas> (formato CR80, 85.6 × 54 mm a 300 ppp = 1011 × 638 px).
 *
 * Antes se exportaba la tarjeta HTML con html2canvas, que no entiende container queries, line-clamp ni
 * object-fit: el texto salía cortado, la etiqueta "PERSONAL"/"SOCIO" se desbordaba y el logo se deformaba.
 * Aquí se espera a que carguen las fuentes, se mide cada texto (measureText) para ajustarlo o recortarlo con
 * "…", la etiqueta toma el ancho real de su texto y las imágenes se dibujan conservando su proporción.
 * La vista previa, la descarga (PNG/JPG) y la impresión usan esta misma imagen.
 *
 * Colores: blanco y negro, igual que el sitio; los tokens se convierten a rgba
 * porque el canvas no entiende color-mix().
 */
import { regionActual } from '@/utils/region';
import QRCode from 'qrcode';
import { aRgba } from './coloresParaCaptura';

export type RolCredencial = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST' | 'GYM_COACH' | 'GYM_STAFF' | 'MEMBER';

export type DatosCredencial = {
  tipo: 'socio' | 'personal';
  rol_clave?: RolCredencial;
  nombre: string;
  foto: string | null;
  detalle: string;
  estatus: string;
  folio: string;
  vigencia: string | null;
  codigo_qr: string;
  gimnasio: { nombre: string; logo: string | null };
  sede: { id: number; nombre: string };
};

/** Variante visual por rol: token de color y etiqueta. */
export const ROLES: Record<RolCredencial, { token: string; es: string; en: string }> = {
  GYM_ACCOUNT: { token: '--ff-rol-dueno', es: 'Dueño', en: 'Owner' },
  GYM_ADMIN: { token: '--ff-rol-admin', es: 'Admin', en: 'Admin' },
  GYM_MANAGER: { token: '--ff-rol-gerente', es: 'Gerente', en: 'Manager' },
  GYM_RECEPCIONIST: { token: '--ff-rol-recepcion', es: 'Recepción', en: 'Front desk' },
  GYM_COACH: { token: '--ff-rol-coach', es: 'Coach', en: 'Coach' },
  GYM_STAFF: { token: '--ff-rol-personal', es: 'Personal', en: 'Staff' },
  MEMBER: { token: '--ff-rol-socio', es: 'Socio', en: 'Member' },
};

export function rolDe(d: Pick<DatosCredencial, 'tipo' | 'rol_clave'>): RolCredencial {
  return d.rol_clave && d.rol_clave in ROLES ? d.rol_clave : d.tipo === 'socio' ? 'MEMBER' : 'GYM_STAFF';
}

const W = 1011;
const H = 638;
const M = 40; // margen

/** Valor resuelto de un token de color (rgba), aunque use color-mix() o var(). */
export function colorDeToken(token: string, respaldo = 'rgba(255, 255, 255,1)'): string {
  if (typeof document === 'undefined') return respaldo;
  const el = document.createElement('span');
  el.style.cssText = `position:absolute;visibility:hidden;color:var(${token})`;
  document.body.appendChild(el);
  const valor = getComputedStyle(el).color;
  el.remove();
  return valor ? aRgba(valor) : respaldo;
}

export function familia(token: string, respaldo: string): string {
  const v = typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return v || respaldo;
}

export async function cargarFuentes(fuentes: string[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.race([
      Promise.all(fuentes.map((f) => document.fonts.load(f, 'ÁÉÍÓÚÑáéíóúñ0123456789'))),
      new Promise((r) => setTimeout(r, 2500)), // sin red: se dibuja con la fuente de respaldo
    ]);
  } catch { /* fuente no disponible: respaldo del sistema */ }
}

function imagen(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let listo = false;
    const cerrar = (v: HTMLImageElement | null) => {
      if (listo) return;
      listo = true;
      window.clearTimeout(timer);
      resolve(v);
    };
    const timer = window.setTimeout(() => cerrar(null), 4000);
    img.onload = () => cerrar(img.naturalWidth > 0 ? img : null);
    img.onerror = () => cerrar(null);
    img.src = src;
  });
}

export function rectRedondo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Recorta el texto con "…" hasta que quepa en `max` píxeles. */
export function ajustar(ctx: CanvasRenderingContext2D, texto: string, max: number): string {
  if (ctx.measureText(texto).width <= max) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Parte el texto en un máximo de `lineas` renglones que quepan en `max`; el último lleva "…" si sobra. */
export function partir(ctx: CanvasRenderingContext2D, texto: string, max: number, lineas: number): string[] {
  const palabras = texto.split(/\s+/).filter(Boolean);
  const res: string[] = [];
  let actual = '';
  for (let i = 0; i < palabras.length; i++) {
    const prueba = actual ? `${actual} ${palabras[i]}` : palabras[i]!;
    if (ctx.measureText(prueba).width <= max) { actual = prueba; continue; }
    if (actual) res.push(actual);
    actual = palabras[i]!;
    if (res.length === lineas - 1) { actual = palabras.slice(i).join(' '); break; }
  }
  if (actual) res.push(actual);
  return res.slice(0, lineas).map((l, i, arr) => (i === arr.length - 1 ? ajustar(ctx, l, max) : l));
}

/**
 * Nombre completo legible: prueba tamaños de mayor a menor y usa el primero en que TODAS las palabras caben en
 * `maxLineas` renglones dentro de `alto` (sin cortar palabras ni poner "…"). Solo si ni al tamaño mínimo cabe,
 * el último renglón se recorta. Ej.: "Guadalupe Gutiérrez Silvestre Jesús" queda en 2–3 renglones completos.
 */
export function bloqueNombre(
  ctx: CanvasRenderingContext2D, texto: string, max: number, alto: number,
  fuente: (px: number) => string, tamanos = [44, 40, 36, 33, 30, 28, 26], maxLineas = 3,
): { px: number; interlinea: number; lineas: string[] } {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  for (const px of tamanos) {
    ctx.font = fuente(px);
    const interlinea = Math.round(px * 1.14);
    const filas = Math.max(1, Math.min(maxLineas, Math.floor((alto + interlinea - px) / interlinea)));
    if (palabras.some((w) => ctx.measureText(w).width > max)) continue;
    const lineas = partir(ctx, texto, max, filas + 1);
    if (lineas.length <= filas && !lineas.some((l) => l.endsWith('…'))) return { px, interlinea, lineas };
  }
  const px = tamanos[tamanos.length - 1]!;
  ctx.font = fuente(px);
  const interlinea = Math.round(px * 1.14);
  const filas = Math.max(1, Math.min(maxLineas, Math.floor((alto + interlinea - px) / interlinea)));
  return { px, interlinea, lineas: partir(ctx, texto, max, filas) };
}

/** Dibuja la imagen dentro del recuadro: "cover" recorta centrado; "contain" la encaja completa. Nunca deforma. */
export function dibujarImagen(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, modo: 'cover' | 'contain'): void {
  const ri = img.naturalWidth / img.naturalHeight;
  const rc = w / h;
  if (modo === 'cover') {
    const sw = ri > rc ? img.naturalHeight * rc : img.naturalWidth;
    const sh = ri > rc ? img.naturalHeight : img.naturalWidth / rc;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  } else {
    const dw = ri > rc ? w : h * ri;
    const dh = ri > rc ? w / ri : h;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
}

function vigenciaTexto(d: DatosCredencial, idioma: 'es' | 'en'): string {
  if (!d.vigencia) return d.tipo === 'personal' ? (idioma === 'en' ? 'While active' : 'Mientras esté activo') : '—';
  const f = new Date(`${d.vigencia.slice(0, 10)}T12:00:00`);
  return Number.isNaN(f.getTime()) ? d.vigencia : f.toLocaleDateString(regionActual(), { day: '2-digit', month: 'short', year: 'numeric' });
}

export async function dibujarCredencial(d: DatosCredencial, opciones: { idioma?: 'es' | 'en'; fondo?: string } = {}): Promise<HTMLCanvasElement> {
  const idioma = opciones.idioma || 'es';
  const rol = ROLES[rolDe(d)];
  // Negro sobre blanco para todos los puestos: la etiqueta ya dice cuál es y se imprime bien en cualquier equipo.
  const acento = 'rgba(12,12,12,1)';
  const sobreAcento = 'rgba(255,255,255,1)';
  const tinta = 'rgba(0,0,0,0.87)';
  const tinta2 = 'rgba(0,0,0,0.56)';
  const fTitulo = familia('--ff-font-heading', 'Oswald, Arial Narrow, sans-serif');
  const fTexto = familia('--ff-font-body', 'Inter, system-ui, sans-serif');
  const fMono = familia('--ff-font-mono', 'ui-monospace, Consolas, monospace');
  await cargarFuentes([`500 44px ${fTitulo}`, `800 46px ${fTexto}`, `700 28px ${fTexto}`, `600 30px ${fTexto}`, `700 28px ${fMono}`]);

  const [logo, foto, qr] = await Promise.all([
    imagen(d.gimnasio.logo),
    imagen(d.foto),
    d.codigo_qr
      ? imagen(await QRCode.toDataURL(d.codigo_qr, { margin: 1, width: 600, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } }))
      : Promise.resolve(null),
  ]);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';
  if (opciones.fondo) { ctx.fillStyle = opciones.fondo; ctx.fillRect(0, 0, W, H); }

  // Tarjeta
  ctx.save();
  rectRedondo(ctx, 0, 0, W, H, 40);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.fillRect(0, 0, W, H);

  // Cabecera
  const altoCab = 150;
  ctx.fillStyle = acento;
  ctx.fillRect(0, 0, W, altoCab);
  ctx.fillRect(0, H - 18, W, 18);

  let xTexto = M;
  if (logo) {
    const t = 96;
    ctx.fillStyle = 'rgba(255,255,255,1)';
    rectRedondo(ctx, M, (altoCab - t) / 2, t, t, 20);
    ctx.fill();
    dibujarImagen(ctx, logo, M + 8, (altoCab - t) / 2 + 8, t - 16, t - 16, 'contain');
    xTexto = M + t + 24;
  }

  // Etiqueta del rol: ancho medido del texto + relleno
  ctx.font = `800 24px ${fTexto}`;
  const etiqueta = (idioma === 'en' ? rol.en : rol.es).toUpperCase();
  ctx.letterSpacing = '2px';
  const anchoEtq = Math.ceil(ctx.measureText(etiqueta).width) + 44;
  const altoEtq = 48;
  const xEtq = W - M - anchoEtq;
  const yEtq = (altoCab - altoEtq) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 3;
  rectRedondo(ctx, xEtq, yEtq, anchoEtq, altoEtq, altoEtq / 2);
  ctx.stroke();
  ctx.fillStyle = sobreAcento;
  ctx.textAlign = 'center';
  ctx.fillText(etiqueta, xEtq + anchoEtq / 2, yEtq + altoEtq / 2 + 9);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';

  // Gimnasio y sede (ancho limitado por la etiqueta)
  const maxCab = xEtq - xTexto - 24;
  ctx.font = `500 44px ${fTitulo}`;
  ctx.letterSpacing = '1px';
  ctx.fillText(ajustar(ctx, d.gimnasio.nombre.toUpperCase(), maxCab), xTexto, 74);
  ctx.letterSpacing = '0px';
  ctx.font = `500 26px ${fTexto}`;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(ajustar(ctx, d.sede.nombre, maxCab), xTexto, 112);

  // Cuerpo: foto (3:4), datos y QR
  const yCuerpo = altoCab + 42;
  const altoCuerpo = H - 18 - yCuerpo - 42;
  // Foto vertical recortada (cover) y QR de 300 px: dejan ~360 px a la columna de datos.
  const anchoFoto = 210;
  ctx.save();
  rectRedondo(ctx, M, yCuerpo, anchoFoto, altoCuerpo, 24);
  ctx.clip();
  if (foto) {
    dibujarImagen(ctx, foto, M, yCuerpo, anchoFoto, altoCuerpo, 'cover');
  } else {
    ctx.fillStyle = acento;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(M, yCuerpo, anchoFoto, altoCuerpo);
    ctx.globalAlpha = 1;
    ctx.fillStyle = acento;
    ctx.font = `500 84px ${fTitulo}`;
    ctx.textAlign = 'center';
    const ini = d.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
    ctx.fillText(ini, M + anchoFoto / 2, yCuerpo + altoCuerpo / 2 + 30);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  const ladoQr = Math.min(300, altoCuerpo);
  const xQr = W - M - ladoQr;
  const yQr = yCuerpo + (altoCuerpo - ladoQr) / 2;
  ctx.fillStyle = 'rgba(255,255,255,1)';
  rectRedondo(ctx, xQr, yQr, ladoQr, ladoQr, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (qr) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qr, xQr + 12, yQr + 12, ladoQr - 24, ladoQr - 24);
    ctx.imageSmoothingEnabled = true;
  }

  const xDatos = M + anchoFoto + 28;
  const maxDatos = xQr - xDatos - 24;
  // Folio y vigencia al pie del bloque de datos, en dos columnas medidas.
  // Se miden primero: el espacio que dejan arriba decide el tamaño y los renglones del nombre.
  ctx.font = `700 28px ${fMono}`;
  const folio = ajustar(ctx, d.folio, maxDatos * 0.45);
  const anchoFolio = Math.max(ctx.measureText(folio).width, 90);
  const xVig = xDatos + anchoFolio + 26;
  const maxVig = xQr - 24 - xVig;
  ctx.font = `700 26px ${fTexto}`;
  const lineasVig = partir(ctx, vigenciaTexto(d, idioma), maxVig, 2);
  const yEtiquetas = yCuerpo + altoCuerpo - 62 - (lineasVig.length - 1) * 30;

  // Nombre (2–3 renglones completos, tamaño adaptable) y detalle debajo, sin invadir folio/vigencia.
  const altoDetalle = 40;
  const altoNombre = yEtiquetas - 34 - altoDetalle - (yCuerpo + 6);
  const nombre = bloqueNombre(ctx, d.nombre, maxDatos, altoNombre, (px) => `800 ${px}px ${fTexto}`);
  ctx.fillStyle = tinta;
  ctx.font = `800 ${nombre.px}px ${fTexto}`;
  let y = yCuerpo + 6 + nombre.px;
  for (const l of nombre.lineas) { ctx.fillText(l, xDatos, y); y += nombre.interlinea; }
  y += 30 - nombre.interlinea + nombre.px * 0.15 + 8;
  ctx.fillStyle = tinta2;
  ctx.font = `600 28px ${fTexto}`;
  ctx.fillText(ajustar(ctx, d.detalle, maxDatos), xDatos, Math.min(y + 4, yEtiquetas - 34));
  ctx.font = `700 19px ${fTexto}`;
  ctx.letterSpacing = '2px';
  const lFolio = idioma === 'en' ? 'ID' : 'FOLIO';
  const lVig = idioma === 'en' ? 'VALID UNTIL' : 'VIGENCIA';
  ctx.fillText(lFolio, xDatos, yEtiquetas);
  ctx.letterSpacing = '0px';
  ctx.font = `700 28px ${fMono}`;
  ctx.fillStyle = tinta;
  ctx.fillText(folio, xDatos, yEtiquetas + 36);
  ctx.fillStyle = tinta2;
  ctx.font = `700 19px ${fTexto}`;
  ctx.letterSpacing = '2px';
  ctx.fillText(ajustar(ctx, lVig, maxVig), xVig, yEtiquetas);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = tinta;
  ctx.font = `700 26px ${fTexto}`;
  lineasVig.forEach((l, i) => ctx.fillText(l, xVig, yEtiquetas + 36 + i * 30));

  ctx.restore();
  // Contorno fino para que se vea el borde sobre fondo blanco al imprimir
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 2;
  rectRedondo(ctx, 1, 1, W - 2, H - 2, 39);
  ctx.stroke();
  return c;
}

export function nombreArchivoCredencial(d: DatosCredencial, ext: 'png' | 'jpg'): string {
  const limpio = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `credencial-${limpio(d.folio || 'sahwa')}-${limpio(d.nombre)}.${ext}`;
}

/** Descarga la credencial como PNG (fondo transparente fuera de las esquinas) o JPG (fondo blanco). */
export async function descargarCredencial(d: DatosCredencial, formato: 'png' | 'jpg', idioma: 'es' | 'en' = 'es'): Promise<void> {
  const c = await dibujarCredencial(d, { idioma, fondo: formato === 'jpg' ? 'rgba(255,255,255,1)' : undefined });
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, formato === 'jpg' ? 'image/jpeg' : 'image/png', 0.95));
  if (!blob) throw new Error('No se pudo generar la imagen.');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivoCredencial(d, formato);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
