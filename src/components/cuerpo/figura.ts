/**
 * Cuerpo humano que se ajusta a los datos del socio. Parte del cuerpo libre de MakeHuman (CC0) y mezcla sus variaciones
 * de sexo, músculo y peso hasta que el volumen de la figura pese lo mismo que la persona; después ajusta pecho, cintura,
 * cadera, brazo y pierna a sus medidas en centímetros. Las unidades de la malla son decímetros.
 */
export type Zona = 'pecho' | 'cintura' | 'cadera' | 'brazo' | 'pierna';
export type Medidas = Partial<Record<Zona, number | null>>;
export interface Persona { /** 0 hombre, 1 mujer, 0.5 sin dato */ s: number; /** Músculo, 0 a 1 */ m: number; peso?: number | null; estatura?: number | null; grasa?: number | null; medidas?: Medidas }
interface Forma { i: Uint32Array; d: Float32Array }
export interface Datos { reposo: Float32Array; indices: Record<'cuerpo' | 'malla' | 'ojos', Uint32Array>; huesos: Record<string, number[]>; formas: Record<string, Forma>; brazo: Float32Array; marcas: { pecho: number; busto: number; cintura: number; cadera: number }; todo: Uint32Array }
export interface Figura { pos: Float32Array; /** Contorno de cada cinta de medida. */ cintas: Record<Zona, number[][]>; /** Contorno sin ropa a la altura donde una foto de frente deja ver el torso, ya por debajo de la axila. */ guias: Record<Zona, number[][]>; /** Centímetros de cada contorno, para la estatura dada. */ cm: Record<Zona, number>; kg: number; alto: number }

export function leer(buf: ArrayBuffer): Datos {
  const largo = new DataView(buf).getUint32(0, true), b = new Uint8Array(buf);
  const cab = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + largo))) as { v: number; esc: number; indices: { id: 'cuerpo' | 'malla' | 'ojos'; n: number }[]; huesos: Record<string, number[]>; formas: { id: string; n: number }[] };
  let o = 4 + largo;
  const columna = (n: number, bytes: number) => {
    const s = new Int32Array(n); let a = 0;
    for (let j = 0; j < n; j++) { let z = b[o + j]! | (b[o + n + j]! << 8); if (bytes === 3) z |= b[o + 2 * n + j]! << 16; a += z & 1 ? -((z + 1) >> 1) : z >> 1; s[j] = a; }
    o += n * bytes; return s;
  };
  const trio = (n: number, bytes: number) => { const xyz = [columna(n, bytes), columna(n, bytes), columna(n, bytes)], s = new Float32Array(n * 3); for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) s[j * 3 + k] = xyz[k]![j]! * cab.esc; return s; };
  const reposo = trio(cab.v, 3), indices = {} as Datos['indices'], formas: Record<string, Forma> = {};
  for (const { id, n } of cab.indices) indices[id] = Uint32Array.from(columna(n, 3));
  for (const { id, n } of cab.formas) { const i = Uint32Array.from(columna(n, 3)); formas[id] = { i, d: trio(n, 2) }; }
  const n = Math.max(...indices.cuerpo.reduce((m, x) => { if (x > m[0]!) m[0] = x; return m; }, [0])) + 1;
  const cerca = (y: number) => { let c = 0, d = 1e9; for (let j = 0; j < n; j++) { const e = Math.abs(reposo[j * 3]!) + Math.abs(reposo[j * 3 + 1]! - y) + (reposo[j * 3 + 2]! < 0 ? 9 : 0); if (e < d) { d = e; c = j; } } return c; };
  return { reposo, indices, huesos: cab.huesos, formas, brazo: pesoBrazo(reposo, indices), todo: Uint32Array.from([...indices.cuerpo, ...indices.malla]), marcas: { pecho: cerca(4.25), busto: cerca(3.72), cintura: cerca(2.35), cadera: cerca(0.15) } };
}

const suave = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Eje del brazo en la postura original: hombro y dirección hacia el codo. */
export const EJE = { x: 1.67, y: 5.24, dx: 0.643, dy: -0.766 };
/** Cuánto sigue cada punto al brazo cuando se baja: 1 en el brazo, 0 en el tronco y una transición suave en el hombro. */
function pesoBrazo(p: Float32Array, indices: Datos['indices']): Float32Array {
  const n = p.length / 3, w = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const x = Math.abs(p[j * 3]!) - EJE.x, y = p[j * 3 + 1]! - EJE.y, a = x * EJE.dx + y * EJE.dy, l = Math.abs(x * EJE.dy - y * EJE.dx);
    w[j] = y < -6 ? 0 : a > 2.2 && x > 0.9 ? 1 : suave(a, -0.55, 0.75) * (1 - suave(l, 0.62, 1.05));
  }
  for (const id of ['cuerpo', 'malla'] as const) {
    const t = indices[id];
    for (let v = 0; v < 10; v++) {
      const s = new Float32Array(n), c = new Uint16Array(n);
      for (let k = 0; k < t.length; k += 3) for (let e = 0; e < 3; e++) { const a = t[k + e]!, b = t[k + ((e + 1) % 3)]!; s[a]! += w[b]!; s[b]! += w[a]!; c[a]!++; c[b]!++; }
      for (let j = 0; j < n; j++) if (c[j] && Math.abs(p[j * 3]!) < 2.7) w[j] = (w[j]! + s[j]! / c[j]!) / 2;
    }
  }
  return w;
}

const NIVEL = ['min', 'medio', 'max'];
/** Mezcla de variaciones: sexo × músculo × peso (de -1 a 1, con 0 en la complexión media) más los ajustes por zona. */
function mezclar(D: Datos, s: number, m: number, w: number, zonas: Record<Zona, number>): Float32Array {
  const p = D.reposo.slice(), suma = (id: string, k: number) => { const f = D.formas[id]; if (!f || Math.abs(k) < 1e-4) return; for (let j = 0; j < f.i.length; j++) { const o = f.i[j]! * 3; p[o]! += f.d[j * 3]! * k; p[o + 1]! += f.d[j * 3 + 1]! * k; p[o + 2]! += f.d[j * 3 + 2]! * k; } };
  // Más allá de la complexión más pesada del modelo, el volumen extra se reparte sobre todo en abdomen y cadera.
  const sobra = Math.max(0, w - 1), extra: Record<Zona, number> = { pecho: 0.35, cintura: 0.75, cadera: 0.55, brazo: 0.5, pierna: 0.5 };
  const tres = (v: number) => [Math.max(0, -v), 1 - Math.abs(v), Math.max(0, v)], M = tres(m), W = tres(w);
  for (const [g, k] of [['m', 1 - s], ['f', s]] as const) {
    suma(`base-${g}`, k);
    M.forEach((a, i) => W.forEach((b, j) => suma(`${g}-${NIVEL[i]}-${NIVEL[j]}`, k * a * b)));
  }
  for (const [z, id] of Object.entries(MOLDE) as [Zona, string][]) { const k = zonas[z] + sobra * extra[z]; suma(`${id}-${k > 0 ? 'incr' : 'decr'}`, Math.abs(k)); }
  return p;
}
const MOLDE: Record<Zona, string> = { pecho: 'bust', cintura: 'waist', cadera: 'hips', brazo: 'upperarm', pierna: 'thigh' };

function volumen(p: Float32Array, t: Uint32Array) {
  let v = 0;
  for (let k = 0; k < t.length; k += 3) {
    const a = t[k]! * 3, b = t[k + 1]! * 3, c = t[k + 2]! * 3;
    v += p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) + p[a + 1]! * (p[b + 2]! * p[c]! - p[b]! * p[c + 2]!) + p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
  }
  return Math.abs(v) / 6;
}
const centro = (p: Float32Array, js: number[]) => [0, 1, 2].map((k) => js.reduce((a, j) => a + p[j * 3 + k]!, 0) / js.length) as [number, number, number];
type P3 = [number, number, number];

/** Contorno del cuerpo en un plano, como una cinta métrica: el lazo que rodea al punto dado y su envolvente convexa. */
function contorno(p: Float32Array, t: Uint32Array, c: P3, n: P3, sinBrazo?: Float32Array): P3[] {
  const l = Math.hypot(...n), N = n.map((x) => x / l) as P3, U: P3 = Math.abs(N[1]) > 0.9 ? [1, 0, 0] : [N[1], -N[0], 0], lu = Math.hypot(...U), u = U.map((x) => x / lu) as P3;
  const w: P3 = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]];
  const lado = (j: number) => (p[j * 3]! - c[0]) * N[0] + (p[j * 3 + 1]! - c[1]) * N[1] + (p[j * 3 + 2]! - c[2]) * N[2];
  const id = new Map<number, number>(), pts: [number, number][] = [], padre: number[] = [], raiz = (a: number): number => { while (padre[a] !== a) a = padre[a] = padre[padre[a]!]!; return a; };
  const cruce = (a: number, b: number, da: number, db: number) => {
    const k = a < b ? a * 100000 + b : b * 100000 + a; let i = id.get(k);
    if (i === undefined) { const f = da / (da - db), q = [0, 1, 2].map((e) => p[a * 3 + e]! + (p[b * 3 + e]! - p[a * 3 + e]!) * f - c[e]!); i = pts.length; pts.push([q[0]! * u[0] + q[1]! * u[1] + q[2]! * u[2], q[0]! * w[0] + q[1]! * w[1] + q[2]! * w[2]]); padre.push(i); id.set(k, i); }
    return i;
  };
  for (let k = 0; k < t.length; k += 3) {
    if (sinBrazo && sinBrazo[t[k]!]! > 0.4) continue;
    const a = t[k]!, b = t[k + 1]!, d = t[k + 2]!, da = lado(a), db = lado(b), dd = lado(d), r: number[] = [];
    if (da > 0 !== db > 0) r.push(cruce(a, b, da, db)); if (db > 0 !== dd > 0) r.push(cruce(b, d, db, dd)); if (dd > 0 !== da > 0) r.push(cruce(d, a, dd, da));
    if (r.length === 2) padre[raiz(r[0]!)] = raiz(r[1]!);
  }
  const lazos = new Map<number, [number, number][]>(); pts.forEach((q, i) => { const r = raiz(i); (lazos.get(r) ?? lazos.set(r, []).get(r)!).push(q); });
  let mejor: [number, number][] = [], nota = 1e9;
  // En el tronco ya se quitaron los brazos: todo lo que queda a esa altura es el torso, aunque la axila lo parta en dos.
  if (sinBrazo) mejor = pts;
  else for (const q of lazos.values()) { const cx = q.reduce((a, x) => a + x[0], 0) / q.length, cy = q.reduce((a, x) => a + x[1], 0) / q.length, r = Math.max(...q.map((x) => Math.hypot(x[0] - cx, x[1] - cy))), e = Math.hypot(cx, cy) - r; if (q.length > 7 && e < nota) { nota = e; mejor = q; } }
  mejor.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const media = (q: [number, number][]) => { const h: [number, number][] = []; for (const x of q) { while (h.length > 1) { const a = h[h.length - 2]!, b = h[h.length - 1]!; if ((b[0] - a[0]) * (x[1] - a[1]) - (b[1] - a[1]) * (x[0] - a[0]) > 0) break; h.pop(); } h.push(x); } return h.slice(0, -1); };
  return [...media(mejor), ...media([...mejor].reverse())].map(([x, y]) => [0, 1, 2].map((e) => c[e]! + u[e]! * x + w[e]! * y) as P3);
}
const perimetro = (q: number[][]) => q.reduce((a, x, i) => { const y = q[(i + 1) % q.length]!; return a + Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!); }, 0);

/** Con `ropa`, el contorno pasa por encima de la tela: sirve para dibujar la cinta, no para medir. */
function medir(D: Datos, p: Float32Array, z: Zona, s: number, ropa = false, baja = 0): P3[] {
  const t = ropa && z !== 'brazo' ? D.todo : D.indices.cuerpo, h = (n: string) => centro(p, D.huesos[n]!), en = (a: P3, b: P3, k: number) => a.map((x, i) => x + (b[i]! - x) * k) as P3;
  if (z === 'brazo' || z === 'pierna') { const [a, b] = z === 'brazo' ? [h('l-shoulder'), h('l-elbow')] : [h('l-upper-leg'), h('l-knee')]; return contorno(p, t, en(a, b, z === 'brazo' ? 0.58 : 0.34), z === 'brazo' ? [b[0] - a[0], b[1] - a[1], b[2] - a[2]] : [0, 1, 0]); }
  return contorno(p, t, [0, p[D.marcas[z === 'pecho' && s > 0.5 ? 'busto' : z] * 3 + 1]! - baja, 0.3], [0, 1, 0], D.brazo);
}
const ZONAS = Object.keys(MOLDE) as Zona[];
const altura = (p: Float32Array, n: number) => { let a = 1e9, b = -1e9; for (let j = 0; j < n; j++) { const y = p[j * 3 + 1]!; if (y < a) a = y; if (y > b) b = y; } return [a, b] as const; };

export function formar(D: Datos, q: Persona): Figura {
  const n = D.huesos['l-shoulder']![0]!, est = q.estatura || (q.s > 0.75 ? 1.62 : 1.74), zonas: Record<Zona, number> = { pecho: 0, cintura: 0, cadera: 0, brazo: 0, pierna: 0 }, m = Math.max(-1, Math.min(1, q.m * 2 - 1));
  const g = (q.grasa ?? 22) / 100, densidad = 0.98 / (g / 0.9 + (1 - g) / 1.1);
  let w = 0, p = mezclar(D, q.s, m, w, zonas);
  const escala = () => { const [a, b] = altura(p, n); return (est * 100) / (b - a); };
  const kg = () => { const [a, b] = altura(p, n); return volumen(p, D.indices.cuerpo) * ((est * 10) / (b - a)) ** 3 * densidad; };
  if (q.peso && q.estatura) {
    const buscar = (falta: () => boolean) => { let a = -1.15, b = 3.6; for (let v = 0; v < 10; v++) { w = (a + b) / 2; p = mezclar(D, q.s, m, w, zonas); if (falta()) a = w; else b = w; } return w; };
    const porPeso = buscar(() => kg() < q.peso!), torso = (['pecho', 'cintura', 'cadera'] as const).filter((z) => q.medidas?.[z]);
    // Si la cinta dice algo distinto que la báscula, manda la cinta: así brazos y piernas quedan acordes con el torso medido.
    if (torso.length > 1) { const suma = torso.reduce((a, z) => a + q.medidas![z]!, 0); w = 0.25 * porPeso + 0.75 * buscar(() => torso.reduce((a, z) => a + perimetro(medir(D, p, z, q.s)), 0) * escala() < suma); }
    p = mezclar(D, q.s, m, w, zonas);
  }
  // Medidas del socio: se acerca cada zona a su contorno real; el molde de una mueve un poco a sus vecinas, por eso se repite.
  const pedidas = ZONAS.filter((z) => q.medidas?.[z] && q.estatura);
  for (let v = 0; v < 5 && pedidas.length; v++) for (const z of pedidas) {
    const e = escala(), falta = q.medidas![z]! - perimetro(medir(D, p, z, q.s)) * e, antes = zonas[z], paso = falta > 0 ? 0.25 : -0.25;
    if (Math.abs(falta) < 0.4) continue;
    const ahora = perimetro(medir(D, p, z, q.s)) * e, prueba = perimetro(medir(D, mezclar(D, q.s, m, w, { ...zonas, [z]: antes + paso }), z, q.s)) * e, rinde = (prueba - ahora) / paso;
    zonas[z] = Math.max(-1.6, Math.min(1.9, antes + (rinde > 0.5 ? falta / rinde : 0)));
    p = mezclar(D, q.s, m, w, zonas);
  }
  const e = escala(), cintas = Object.fromEntries(ZONAS.map((z) => [z, medir(D, p, z, q.s, true)])) as Record<Zona, P3[]>, guias = Object.fromEntries(ZONAS.map((z) => [z, medir(D, p, z, q.s, false, z === 'pecho' ? 0.75 * (1 - q.s) : 0)])) as Record<Zona, P3[]>, cm = Object.fromEntries(ZONAS.map((z) => [z, perimetro(medir(D, p, z, q.s)) * e])) as Record<Zona, number>, peso = kg();

  // Postura: brazos relajados y pies más juntos. Se gira alrededor del hombro y de la cadera de esta persona.
  const H = centro(p, D.huesos['l-shoulder']!), C = centro(p, D.huesos['l-elbow']!), K = centro(p, D.huesos['l-upper-leg']!), ancho = Math.max(...cintas.cadera.map((x) => x[0]), ...cintas.cintura.map((x) => x[0]));
  const abre = Math.atan2(C[0] - H[0], H[1] - C[1]), meta = 0.2 + 0.5 * Math.max(0, (ancho - 1.75) / 2.6), gB = -Math.max(0, abre - meta), gP = -0.062;
  const mover = (x: number, y: number, wb: number, wp: number): [number, number] => {
    const l = x < 0 ? -1 : 1; let X = Math.abs(x), Y = y;
    if (wp) { const a = gP * wp, dx = X - K[0], dy = Y - K[1]; X = K[0] + dx * Math.cos(a) - dy * Math.sin(a); Y = K[1] + dy * Math.cos(a) + dx * Math.sin(a); }
    if (wb) { const a = gB * wb, dx = X - H[0], dy = Y - H[1]; X = H[0] + dx * Math.cos(a) - dy * Math.sin(a); Y = H[1] + dy * Math.cos(a) + dx * Math.sin(a); }
    return [X * l, Y];
  };
  const pie = (x: number, y: number) => (1 - suave(y, -1.1, 0.75)) * suave(Math.abs(x), 0, 0.35);
  for (let j = 0; j < n; j++) { const r = j * 3; [p[r], p[r + 1]] = mover(p[r]!, p[r + 1]!, D.brazo[j]!, pie(D.reposo[r]!, D.reposo[r + 1]!)); }
  for (const x of cintas.brazo) [x[0], x[1]] = mover(x[0], x[1], 1, 0);
  for (const x of [...cintas.pierna, ...guias.pierna]) [x[0], x[1]] = mover(x[0], x[1], 0, 1);
  // De decímetros a la escena: pies en el piso y 1.75 de alto, para que siempre quepa completo.
  const [a, b] = altura(p, n), f = 1.75 / (b - a), sale = (x: number[]) => { x[0]! *= f; x[1] = (x[1]! - a) * f; x[2] = (x[2]! - 0.2) * f; };
  for (let j = 0; j < p.length; j += 3) { p[j]! *= f; p[j + 1] = (p[j + 1]! - a) * f; p[j + 2] = (p[j + 2]! - 0.2) * f; }
  for (const z of ZONAS) { cintas[z].forEach(sale); guias[z].forEach(sale); }
  return { pos: p, cintas, guias, cm, kg: peso, alto: 1.75 };
}
