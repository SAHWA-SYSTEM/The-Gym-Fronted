/**
 * Fondo del comienzo de la app (SplashScreen.vue): cada campanada abre una nube, la del logo, con una foto adentro que
 * crece hasta llenar la pantalla. Al final la nube se abre una vez más y deja ver la app que ya está cargada detrás.
 * Un solo lienzo 2D; si una foto aún no llega, su nube se pinta de color y la foto aparece encima.
 */
import { NUBE, SALIDA_S, VENTANAS_S } from './splashTiempos';

/** Lo que crece cada nube y lo que se adelantan sus dos bordes de color (segundos). */
const CRECE = 0.85;
const BORDES = [0.17, 0.085];
const COLORES: Array<[string, string]> = [['--ld-sol', '--ld-coral'], ['--ld-menta', '--ld-azul'], ['--ld-azul', '--ld-rosa'], ['--ld-coral', '--ld-sol']];

const lim = (x: number) => Math.min(1, Math.max(0, x));
const suave = (x: number) => { const k = lim(x); return k * k * (3 - 2 * k); };

export function animarNubes(lienzo: HTMLCanvasElement, fotos: HTMLImageElement[], quieto = false): () => void {
  const g = lienzo.getContext('2d');
  if (!g || typeof Path2D === 'undefined') return () => undefined;
  const css = getComputedStyle(lienzo);
  const color = (t: string) => css.getPropertyValue(t).trim() || 'black';
  const pares = COLORES.map(([a, b]) => [color(a), color(b)] as const);
  const tinta = color('--ld-tinta');
  const nube = new Path2D(NUBE);
  /** Segundo en que cada foto quedó lista (descargada y decodificada, para no trabar la animación). */
  const listaDesde = fotos.map(() => Infinity);
  let ancho = 0;
  let alto = 0;
  let f = 1;

  const medir = () => {
    f = Math.min(2, window.devicePixelRatio || 1);
    ancho = lienzo.clientWidth;
    alto = lienzo.clientHeight;
    lienzo.width = Math.round(ancho * f);
    lienzo.height = Math.round(alto * f);
  };

  /** Nube centrada: k=0 del tamaño del logo, k=1 cubre toda la pantalla (dentro de la nube cabe un rectángulo de 8 × 10). */
  const colocar = (k: number) => {
    const chica = Math.min(ancho, alto) * 0.004;
    const grande = Math.max(ancho / 8, alto / 10) * 1.08;
    const e = chica * (grande / chica) ** (1 - (1 - lim(k)) ** 1.7);
    g.setTransform(f * e, 0, 0, f * e, f * (ancho / 2 - 12 * e), f * (alto / 2 - 12.5 * e));
  };
  const enPantalla = () => g.setTransform(f, 0, 0, f, 0, 0);

  const pintarFoto = (i: number, seg: number, desde: number) => {
    const [a, b] = pares[i]!;
    const luz = g.createLinearGradient(0, 0, ancho, alto);
    luz.addColorStop(0, a);
    luz.addColorStop(1, b);
    g.fillStyle = luz;
    g.fillRect(0, 0, ancho, alto);
    const foto = fotos[i];
    if (!foto || listaDesde[i] === Infinity) return;
    // Si ya estaba lista al abrirse la nube entra entera; si llegó tarde, aparece poco a poco.
    g.globalAlpha = listaDesde[i]! <= desde ? 1 : suave((seg - listaDesde[i]!) / 0.3);
    const zoom = 1.04 + 0.16 * (1 - suave((seg - desde) / 1.6)) + 0.02 * Math.max(0, seg - desde);
    const e = Math.max(ancho / foto.naturalWidth, alto / foto.naturalHeight) * zoom;
    const w = foto.naturalWidth * e;
    const h = foto.naturalHeight * e;
    g.drawImage(foto, (ancho - w) / 2, (alto - h) / 2, w, h);
    g.globalAlpha = 1;
  };

  /** Luz de color y sombra sobre la última foto, para que el nombre se lea. */
  const pintarLuz = (fuerza: number) => {
    if (fuerza <= 0) return;
    enPantalla();
    g.globalAlpha = 0.5 * fuerza;
    g.fillStyle = tinta;
    g.fillRect(0, 0, ancho, alto);
    const r = Math.max(ancho, alto) * 0.85;
    for (const [x, y, c] of [[0, 0, pares[2]![1]], [ancho, alto, pares[2]![0]]] as const) {
      const luz = g.createRadialGradient(x, y, 0, x, y, r);
      luz.addColorStop(0, c);
      luz.addColorStop(1, 'transparent');
      g.globalAlpha = 0.62 * fuerza;
      g.fillStyle = luz;
      g.fillRect(0, 0, ancho, alto);
    }
    g.globalAlpha = 1;
  };

  const dibujar = (seg: number) => {
    enPantalla();
    g.fillStyle = tinta;
    g.fillRect(0, 0, ancho, alto);
    VENTANAS_S.forEach((t, i) => {
      if (seg < t - BORDES[0]!) return;
      // Tapada por completo por la siguiente: no se dibuja.
      if (VENTANAS_S[i + 1] !== undefined && seg > VENTANAS_S[i + 1]! + CRECE) return;
      const k = (seg - t) / CRECE;
      if (k < 1) {
        BORDES.forEach((antes, n) => {
          if (seg < t - antes) return;
          colocar((seg - t + antes) / CRECE);
          g.fillStyle = pares[i]![n]!;
          g.fill(nube);
        });
      }
      if (k <= 0) return;
      g.save();
      if (k < 1) { colocar(k); g.clip(nube); }
      enPantalla();
      pintarFoto(i, seg, t);
      if (i === VENTANAS_S.length - 1) pintarLuz(suave((seg - t - 0.35) / 0.6));
      g.restore();
    });
    if (seg > SALIDA_S) {
      const ultima = VENTANAS_S.length;
      BORDES.forEach((antes, n) => {
        colocar((seg - SALIDA_S - (BORDES[0]! - antes)) / CRECE);
        g.fillStyle = pares[ultima]![n]!;
        if (seg - SALIDA_S > BORDES[0]! - antes) g.fill(nube);
      });
      const hueco = seg - SALIDA_S - BORDES[0]!;
      if (hueco > 0) {
        colocar(hueco / (CRECE - BORDES[0]!));
        g.globalCompositeOperation = 'destination-out';
        g.fill(nube);
        g.globalCompositeOperation = 'source-over';
      }
    }
  };

  let raf = 0;
  let inicio = 0;
  let ultimo = quieto ? SALIDA_S : 0;
  const alCambiar = () => { medir(); dibujar(ultimo); };
  medir();
  dibujar(ultimo);
  fotos.forEach((foto, i) => {
    // Si una foto falla, su nube se queda de color.
    foto.decode?.().then(() => { listaDesde[i] = quieto ? 0 : ultimo; if (quieto) dibujar(ultimo); }, () => undefined);
  });
  if (!quieto) {
    const cuadro = (ms: number) => {
      inicio ||= ms;
      ultimo = (ms - inicio) / 1000;
      dibujar(ultimo);
      raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);
  }
  window.addEventListener('resize', alCambiar);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', alCambiar);
  };
}
