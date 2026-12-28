/**
 * Fondo del comienzo de la app (SplashScreen.vue). La nube blanca del logo toma impulso y crece hasta convertirse en la
 * ventana de la primera foto; cada golpe de la música abre otra nube desde un lugar distinto y suelta nubecitas de
 * color. Con el nombre, la última foto se tiñe con los colores de la marca. Al final crece la nube del logo, desde donde
 * está, y por ella se ve la app que ya está cargada detrás.
 * Un solo lienzo 2D; si una foto aún no llega, su nube se pinta de color y la foto aparece encima.
 */
import { NOMBRE_S, NUBE, SALIDA_S, VENTANAS_S } from './splashTiempos';

/** Lo que tarda en abrirse cada nube y lo que se adelantan sus dos bordes de color (segundos). */
const CRECE = 0.78;
const BORDES = [0.16, 0.08];
/** Colores de los bordes de cada nube; la última es la de salida. */
const COLORES = [['white', '--ld-coral'], ['--ld-menta', '--ld-sol'], ['--ld-coral', '--ld-rosa'], ['white', '--ld-sol']] as const;
const CONFETI = ['--ld-sol', '--ld-coral', '--ld-menta', '--ld-azul', '--ld-rosa', 'white'];

/** De dónde nace cada nube, su giro inicial y hacia dónde camina la foto (fracciones de pantalla). */
type Escena = { x: number; y: number; giro: number; camina: number };
const ESCENAS: Record<'alta' | 'ancha', Escena[]> = {
  alta: [{ x: 0.5, y: 0.5, giro: 0, camina: -0.05 }, { x: 0.26, y: 0.68, giro: -0.5, camina: 0.05 }, { x: 0.52, y: 0.36, giro: 0.4, camina: 0 }],
  ancha: [{ x: 0.5, y: 0.5, giro: 0, camina: -0.05 }, { x: 0.3, y: 0.66, giro: -0.4, camina: 0.05 }, { x: 0.7, y: 0.48, giro: 0.35, camina: 0 }],
};
/** En pantallas anchas la cara de la última foto se corre a la derecha para dejarle su lugar al nombre. */
const CARA = { enFoto: 0.485, enPantalla: 0.77 };

const lim = (x: number) => Math.min(1, Math.max(0, x));
const suave = (x: number) => { const k = lim(x); return k * k * (3 - 2 * k); };
const mezcla = (a: number, b: number, k: number) => a + (b - a) * k;

export function animarNubes(lienzo: HTMLCanvasElement, fotos: HTMLImageElement[], logo: HTMLElement, quieto = false): () => void {
  const g = lienzo.getContext('2d');
  if (!g || typeof Path2D === 'undefined') return () => undefined;
  const css = getComputedStyle(lienzo);
  const color = (t: string) => (t.startsWith('--') ? css.getPropertyValue(t).trim() || 'black' : t);
  const pares = COLORES.map(([a, b]) => [color(a), color(b)] as const);
  const [sol, coral, , , rosa] = CONFETI.map(color) as [string, string, string, string, string];
  const confeti = CONFETI.map(color);
  const tinta = color('--ld-tinta');
  const nube = new Path2D(NUBE);
  /** Segundo en que cada foto quedó lista (descargada y decodificada, para no trabar la animación). */
  const listaDesde = fotos.map(() => Infinity);
  let ancho = 0;
  let alto = 0;
  let f = 1;
  let escenas = ESCENAS.alta;
  /** Centro y tamaño de la nube del logo en su lugar final. */
  let marca = { x: 0, y: 0, lado: 0 };
  /** Ancho de la nube con la que arranca (el mismo de index.html). */
  let inicial = 0;

  const medir = () => {
    f = Math.min(2, window.devicePixelRatio || 1);
    ancho = lienzo.clientWidth;
    alto = lienzo.clientHeight;
    lienzo.width = Math.round(ancho * f);
    lienzo.height = Math.round(alto * f);
    escenas = ancho > alto ? ESCENAS.ancha : ESCENAS.alta;
    marca = { x: logo.offsetLeft + logo.offsetWidth / 2, y: logo.offsetTop + logo.offsetHeight / 2, lado: logo.offsetWidth };
    inicial = Math.min(ancho * 0.26, alto * 0.17);
  };

  /**
   * Nube que nace en (x, y) con `desde` píxeles de ancho (k=0) y termina centrada cubriendo toda la pantalla (k=1; dentro
   * de la nube cabe un rectángulo de 8 × 10).
   */
  const colocar = (k: number, x: number, y: number, giro = 0, desde = Math.min(ancho, alto) * 0.05) => {
    const chica = desde / 24;
    const grande = Math.max(ancho / 8, alto / 10) * 1.08;
    const avance = 1 - (1 - lim(k)) ** 1.8;
    const e = chica * (grande / chica) ** avance;
    // El centro viaja según lo que ya creció: así no se nota que se mueve.
    const llega = (e - chica) / (grande - chica);
    const a = giro * (1 - avance);
    const cos = Math.cos(a) * e;
    const sen = Math.sin(a) * e;
    const cy = mezcla(12, 12.5, llega);
    const px = mezcla(x, ancho / 2, llega);
    const py = mezcla(y, alto / 2, llega);
    g.setTransform(f * cos, f * sen, -f * sen, f * cos, f * (px - 12 * cos + cy * sen), f * (py - 12 * sen - cy * cos));
  };
  /** La nube blanca del logo toma color mientras crece: la pantalla nunca se queda en blanco. */
  const deBlanco = (c: string, k: number) => `color-mix(in srgb, white ${Math.round(100 * (1 - suave(k / 0.3)))}%, ${c})`;
  const enPantalla = () => g.setTransform(f, 0, 0, f, 0, 0);

  const pintarFoto = (i: number, seg: number, desde: number) => {
    const [a, b] = pares[i]!;
    const luz = g.createLinearGradient(0, 0, ancho, alto);
    luz.addColorStop(0, i ? a : sol);
    luz.addColorStop(1, b);
    g.fillStyle = luz;
    g.fillRect(0, 0, ancho, alto);
    const foto = fotos[i];
    if (!foto || listaDesde[i] === Infinity) return;
    // Si ya estaba lista al abrirse la nube entra entera; si llegó tarde, aparece poco a poco.
    g.globalAlpha = listaDesde[i]! <= desde ? 1 : suave((seg - listaDesde[i]!) / 0.3);
    const va = seg - desde;
    const ultima = i === VENTANAS_S.length - 1;
    // Entra de cerca, se asienta y sigue acercándose despacio; el golpe del nombre la empuja un poco.
    const golpe = seg > NOMBRE_S ? 0.05 * Math.exp(-5 * (seg - NOMBRE_S)) : 0;
    const zoom = 1.1 + 0.3 * (1 - lim(va / 0.9)) ** 3 + 0.018 * Math.max(0, va) + golpe;
    const e = Math.max(ancho / foto.naturalWidth, alto / foto.naturalHeight) * zoom;
    const w = foto.naturalWidth * e;
    const h = foto.naturalHeight * e;
    const y = (alto - h) / 2;
    let x = (ancho - w) / 2 + escenas[i]!.camina * ancho * mezcla(-0.8, 0.8, lim(va / 1.4));
    if (ultima && ancho > alto) {
      x = CARA.enPantalla * ancho - CARA.enFoto * w;
      // El fondo liso de la foto continúa hasta la orilla.
      if (x > 0) g.drawImage(foto, 0, 0, 6, foto.naturalHeight, 0, y, x + 1, h);
    }
    g.drawImage(foto, x, y, w, h);
    g.globalAlpha = 1;
  };

  /** Luz de la marca sobre la última foto, del lado del nombre: le da color y hace que se lea. */
  const pintarLuz = (fuerza: number) => {
    if (fuerza <= 0) return;
    enPantalla();
    const ancha = ancho > alto;
    const capa = (c: string, fin: number, alfa: number, x: number, y: number) => {
      const r = Math.max(ancho, alto) * fin * mezcla(0.6, 1, fuerza);
      const luz = g.createRadialGradient(x, y, 0, x, y, r);
      luz.addColorStop(0, c);
      luz.addColorStop(1, `color-mix(in srgb, ${c} 0%, transparent)`);
      g.globalAlpha = alfa * fuerza;
      g.fillStyle = luz;
      g.fillRect(0, 0, ancho, alto);
    };
    if (ancha) {
      capa(rosa, 0.85, 0.95, 0, alto * 0.75);
      capa(coral, 0.72, 1, 0, alto);
      capa(sol, 0.34, 0.9, 0, alto * 1.12);
    } else {
      capa(rosa, 0.66, 1, ancho * 0.3, alto);
      capa(coral, 0.5, 1, ancho * 0.3, alto * 1.04);
      capa(sol, 0.26, 0.9, ancho * 0.2, alto * 1.1);
    }
    g.globalAlpha = 1;
  };

  /** Nubecitas de color que salen con cada golpe. Posiciones fijas: siempre se ve igual. */
  const pintarConfeti = (seg: number, t: number, x: number, y: number, n: number, vuela: number) => {
    const va = seg - t;
    if (va <= 0 || va > 1.3) return;
    for (let i = 0; i < n; i++) {
      const azar = (i * 0.618 + t) % 1;
      const a = (i / n) * Math.PI * 2 + azar;
      const lejos = vuela * (0.55 + azar * 0.75) * (1 - Math.exp(-3.6 * va));
      const lado = Math.min(ancho, alto) * (0.03 + 0.05 * ((azar * 7) % 1));
      const e = (lado / 24) * suave(va / 0.12) * (1 - suave((va - 0.55) / 0.75));
      if (e <= 0) continue;
      const px = x + Math.cos(a) * lejos;
      const py = y + Math.sin(a) * lejos + 0.1 * alto * va * va;
      g.setTransform(f * e, 0, 0, f * e, f * (px - 12 * e), f * (py - 12 * e));
      g.fillStyle = confeti[i % confeti.length]!;
      g.fill(nube);
    }
  };

  const dibujar = (seg: number) => {
    enPantalla();
    g.fillStyle = tinta;
    g.fillRect(0, 0, ancho, alto);
    const [t0] = VENTANAS_S as [number];
    if (seg < t0 - BORDES[0]!) {
      // La nube del logo, donde la dejó index.html, se encoge para tomar impulso.
      colocar(0, ancho / 2, alto / 2, 0, inicial * (1 - 0.2 * suave(seg / (t0 - BORDES[0]!))));
      g.fillStyle = 'white';
      g.fill(nube);
    }
    VENTANAS_S.forEach((t, i) => {
      if (seg < t - BORDES[0]!) return;
      // Tapada por completo por la siguiente: no se dibuja.
      if (VENTANAS_S[i + 1] !== undefined && seg > VENTANAS_S[i + 1]! + CRECE) return;
      const { x, y, giro } = escenas[i]!;
      const k = (seg - t) / CRECE;
      if (k < 1) {
        BORDES.forEach((antes, n) => {
          if (seg < t - antes) return;
          colocar((seg - t + antes) / CRECE, x * ancho, y * alto, giro, !i && !n ? inicial * 0.8 : undefined);
          g.fillStyle = !i && !n ? deBlanco(sol, (seg - t + antes) / CRECE) : pares[i]![n]!;
          g.fill(nube);
        });
      }
      if (k <= 0) return;
      g.save();
      if (k < 1) { colocar(k, x * ancho, y * alto, giro); g.clip(nube); }
      enPantalla();
      pintarFoto(i, seg, t);
      if (i === VENTANAS_S.length - 1) pintarLuz(suave((seg - NOMBRE_S + 0.2) / 0.5));
      g.restore();
      pintarConfeti(seg, t, x * ancho, y * alto, 9, Math.max(ancho, alto) * 0.42);
    });
    pintarConfeti(seg, NOMBRE_S, marca.x, marca.y + marca.lado, 16, Math.max(ancho, alto) * 0.4);
    if (seg > SALIDA_S) {
      const ultima = VENTANAS_S.length;
      BORDES.forEach((_, n) => {
        const va = seg - SALIDA_S - n * 0.08;
        if (va <= 0) return;
        colocar(va / CRECE, marca.x, marca.y, 0, n ? marca.lado * 0.3 : marca.lado);
        g.fillStyle = n ? pares[ultima]![n]! : deBlanco(coral, va / CRECE);
        g.fill(nube);
      });
      const hueco = seg - SALIDA_S - 0.16;
      if (hueco > 0) {
        colocar(hueco / (CRECE - 0.08), marca.x, marca.y, 0, marca.lado * 0.3);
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
