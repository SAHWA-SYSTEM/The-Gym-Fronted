/**
 * Planeta de puntos del comienzo de la app (SplashScreen.vue): continentes de colores que giran y ciudades que se
 * conectan. Se dibuja en un lienzo 2D, sin librerías ni archivos que descargar, para que aparezca desde el primer cuadro.
 *
 * TIERRA guarda un bit por cada punto de una esfera de Fibonacci: 1 = tierra firme, 0 = mar
 * (sacado del mapa de mares y continentes de la NASA, de dominio público).
 */
const TIERRA =
  'AABASAhLIQEgZAAMBIADMHIgZozMtrz0Nvf+zt9ef3v/f+XtvL2Vtfv3Vt7Oykn5OykjY+Sk3J2Un3NzemZOiO+ZOT0/pebm3Jycm1Nzcm5Oz8' +
  'mpET03p+a23Jyak1NzMm5Oxcm5OTU3J2ZknIyc01MzKk5GzKk5OTknJ+ZUjJyYURNiIkZOzKkZOTEjJ2TkjJiaURMyakZMyagJMTWjp2TUlJiS' +
  'UVNiakpNySkpMSWnpuSUlJiSU1Biak5JySkoNSWlpEQUlJKCU1JqCkpJgSkpJQWlpODUlJICUlIqSEhJgSkhJRWkptCQlJICQlIoKEhNASEgNQ' +
  'WEpJAQkJoCQlAICAhNYSEoJQSEopAQkIICQlBICAgBISAgBRSEopAQEBIKQkBJKAgBBSEgJBWEgLJQkAIKQkBJKAoBBSGgJBQEgIJQVIAKAkBB' +
  'KigABYGoABQEgIJQVACKAlEBKAgABYGoABUUggJQQAAKClERKCoCBaSgCBUUgwJSUAQKCEEBKSgCBYSgABQUowJSUAQKiEEBKSgCBYSgABQQgg' +
  'JSUAAKCEEBKCgABaSgABQQgqJQUASKCEEBKCgCRSGgABQRgCJQVASKSkARKDICRaGACBQRgCJQRASKQlARKCICRaCICBQFoCJQBASKQFERKAJC' +
  'RaAICBQBISJQBASKQBEQKAJCRaAICBQBIyJQBISKQBEQKAJCRKAICBQAIiBQAISIQAEQIAAEQIAACAAAAiBAAAwAAAEQAAAEAIAAAAAAAgEAAA' +
  'gAAAAQAAAEAAAAAAAAAgAAAAgAAAAAEAAEAAAAEAAAAAAAAAgAAAAgAAAAAAAAEAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';

type V3 = [number, number, number];
const RAD = Math.PI / 180;
const enEsfera = (lat: number, lon: number): V3 => {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
};

/** Puntos de tierra firme sobre una esfera de radio 1. */
export function puntosDeTierra(): V3[] {
  const bits = atob(TIERRA);
  const total = bits.length * 8;
  const salida: V3[] = [];
  for (let i = 0; i < total; i++) {
    if (!((bits.charCodeAt(i >> 3) >> (i & 7)) & 1)) continue;
    salida.push(enEsfera(Math.asin(1 - (2 * (i + 0.5)) / total) / RAD, ((i * 137.50776405) % 360) - 180));
  }
  return salida;
}

const CIUDADES: Record<string, [number, number]> = {
  mexico: [19.4, -99.1], nuevaYork: [40.7, -74], bogota: [4.7, -74.1], saoPaulo: [-23.5, -46.6], buenosAires: [-34.6, -58.4],
  madrid: [40.4, -3.7], paris: [48.9, 2.4], lagos: [6.5, 3.4], elCairo: [30, 31.2], nairobi: [-1.3, 36.8], losAngeles: [34, -118.2],
};
/** Conexiones: salida, llegada, segundo en que empieza y color. */
const RUTAS: Array<[string, string, number, number]> = [
  ['mexico', 'nuevaYork', 0.59, 0], ['mexico', 'bogota', 0.72, 1], ['losAngeles', 'mexico', 0.85, 2], ['bogota', 'saoPaulo', 1.11, 4],
  ['nuevaYork', 'madrid', 1.2, 3], ['mexico', 'madrid', 1.37, 0], ['saoPaulo', 'lagos', 1.6, 1], ['buenosAires', 'saoPaulo', 1.7, 2],
  ['madrid', 'elCairo', 1.95, 4], ['paris', 'nairobi', 2.1, 2], ['saoPaulo', 'paris', 2.2, 3], ['lagos', 'nairobi', 2.35, 0],
];
const TOKENS = ['--ld-coral', '--ld-sol', '--ld-menta', '--ld-azul', '--ld-rosa'];
const PASOS = 40;
const TONOS = 4;

const suave = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Arco entre dos ciudades, levantado del suelo según su distancia. */
const arco = (a: V3, b: V3): V3[] => {
  const ang = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  return Array.from({ length: PASOS + 1 }, (_, i) => {
    const u = i / PASOS;
    const p = Math.sin((1 - u) * ang) / Math.sin(ang);
    const q = Math.sin(u * ang) / Math.sin(ang);
    const r = 1 + Math.sin(u * Math.PI) * ang * 0.17;
    return [(a[0] * p + b[0] * q) * r, (a[1] * p + b[1] * q) * r, (a[2] * p + b[2] * q) * r] as V3;
  });
};

/**
 * Anima el planeta en el lienzo. `quieto` deja un solo cuadro, con todo ya conectado.
 * Devuelve la función que lo detiene.
 */
export function animarGlobo(lienzo: HTMLCanvasElement, quieto = false): () => void {
  const g = lienzo.getContext('2d');
  if (!g) return () => undefined;
  const css = getComputedStyle(lienzo);
  const colores = TOKENS.map((t) => css.getPropertyValue(t).trim() || 'white');
  const tierra = puntosDeTierra().map((p) => {
    // El color cambia por regiones amplias, no punto por punto.
    const lon = Math.atan2(p[0], p[2]) / RAD;
    return { p, c: Math.floor(((lon + 180) / 360) * 10 + p[1] * 1.4 + 10) % TOKENS.length };
  });
  const rutas = RUTAS.map(([a, b, t, c]) => ({ t, c, puntos: arco(enEsfera(...CIUDADES[a]!), enEsfera(...CIUDADES[b]!)) }));
  const ciudades = Object.entries(CIUDADES).map(([n, l]) => {
    const suyas = RUTAS.filter((r) => r[0] === n || r[1] === n);
    return { p: enEsfera(...l), t: Math.min(...suyas.map((r) => r[2] + (r[0] === n ? 0 : 0.7))), c: suyas[0]![3] };
  });

  let ancho = 0;
  let alto = 0;
  const medir = () => {
    const f = Math.min(2, window.devicePixelRatio || 1);
    ancho = lienzo.clientWidth;
    alto = lienzo.clientHeight;
    lienzo.width = Math.round(ancho * f);
    lienzo.height = Math.round(alto * f);
    g.setTransform(f, 0, 0, f, 0, 0);
  };

  const dibujar = (seg: number) => {
    g.clearRect(0, 0, ancho, alto);
    const R = Math.min(ancho, alto) / 2 / 1.2;
    const giro = (98 - 78 * suave(0, 4.4, seg) - seg * 4) * RAD;
    const [cg, sg, ci, si] = [Math.cos(giro), Math.sin(giro), Math.cos(0.34), Math.sin(0.34)];
    const ver = ([x, y, z]: V3): V3 => {
      const x1 = x * cg + z * sg;
      const z1 = z * cg - x * sg;
      return [ancho / 2 + x1 * R, alto / 2 - (y * ci - z1 * si) * R, z1 * ci + y * si];
    };
    // Puntos agrupados por color y profundidad: pocas llamadas de dibujo por cuadro.
    const grupos: number[][] = Array.from({ length: TOKENS.length * TONOS }, () => []);
    const nace = suave(0, 1.1, seg);
    for (const { p, c } of tierra) {
      const [x, y, z] = ver(p);
      if (z < 0.04) continue;
      grupos[c * TONOS + Math.min(TONOS - 1, Math.floor(z * TONOS))]!.push(x, y);
    }
    const lado = Math.max(1.3, R * 0.0115);
    grupos.forEach((xy, k) => {
      const tono = (k % TONOS) / (TONOS - 1);
      g.globalAlpha = nace * (0.24 + 0.76 * tono);
      g.fillStyle = colores[Math.floor(k / TONOS)]!;
      g.beginPath();
      const r = lado * (0.62 + 0.38 * tono);
      for (let i = 0; i < xy.length; i += 2) { g.moveTo(xy[i]! + r, xy[i + 1]!); g.arc(xy[i]!, xy[i + 1]!, r, 0, 6.2832); }
      g.fill();
    });
    g.lineCap = 'round';
    for (const { t, c, puntos } of rutas) {
      const hasta = suave(t, t + 0.75, seg) * PASOS;
      if (hasta <= 0) continue;
      g.beginPath();
      let lapiz = false;
      let punta: V3 | null = null;
      for (let i = 0; i <= Math.ceil(hasta); i++) {
        const u = Math.min(i, hasta);
        const a = puntos[Math.floor(u)]!;
        const b = puntos[Math.min(PASOS, Math.floor(u) + 1)]!;
        const f = u % 1;
        const v = ver([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
        if (v[2] < -0.05) { lapiz = false; punta = null; continue; }
        if (lapiz) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]);
        lapiz = true;
        punta = v;
      }
      g.strokeStyle = colores[c]!;
      g.globalAlpha = 0.26;
      g.lineWidth = R * 0.034;
      g.stroke();
      g.globalAlpha = 1;
      g.lineWidth = Math.max(1.6, R * 0.0105);
      g.stroke();
      if (punta && hasta < PASOS) {
        g.fillStyle = 'white';
        g.beginPath();
        g.arc(punta[0], punta[1], R * 0.017, 0, 6.2832);
        g.fill();
      }
    }
    for (const { p, t, c } of ciudades) {
      const q = seg - t;
      const v = ver(p);
      if (q <= 0 || v[2] < 0.05) continue;
      const onda = (q * 0.8) % 1;
      g.strokeStyle = colores[c]!;
      g.globalAlpha = (1 - onda) * 0.9;
      g.lineWidth = Math.max(1, R * 0.008);
      g.beginPath();
      g.arc(v[0], v[1], R * (0.02 + onda * 0.075), 0, 6.2832);
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = 'white';
      g.beginPath();
      g.arc(v[0], v[1], R * 0.017 * Math.min(1, q * 6), 0, 6.2832);
      g.fill();
    }
    g.globalAlpha = 1;
  };

  let raf = 0;
  let inicio = 0;
  let ultimo = quieto ? 3.4 : 0;
  const alCambiar = () => { medir(); dibujar(ultimo); };
  medir();
  if (quieto) dibujar(ultimo);
  else {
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
