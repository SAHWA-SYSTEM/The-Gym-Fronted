/**
 * Mascota de peluche en 3D, construida por código (sin descargar modelos).
 * El pelo son capas de la misma superficie que se van afinando (técnica de «shells»), con el color pintado por vértice.
 */
import type * as T from 'three';
import { ETAPAS, PELAJES, type Atuendo, type DatosEtapa, type Especie, type Espacio, type Genero } from './catalogo';

export type Three = typeof import('three');
export interface Modelo {
  raiz: T.Group; cuerpo: T.Group; cabeza: T.Group; brazos: T.Group[]; orejas: T.Group[]; cola: T.Group | null; ojos: T.Group[];
  ojosFelices: T.Object3D[]; boca: T.Object3D | null; cejas: T.Object3D[]; esHuevo: boolean;
  /** Lo que gira alrededor de la etapa legendaria. */
  aura: T.Group | null;
  /** Alto real (con orejas) para encuadrar la cámara. */
  altura: number;
  vestir: (a: Atuendo) => void;
}
type RGB = [number, number, number];
type Pintor = (x: number, y: number, z: number) => { color: T.Color; largo: number };

const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Mancha elíptica con borde difuminado: 1 dentro, 0 fuera. */
const mancha = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => 1 - suave(0.78, 1.12, Math.hypot((x - cx) / rx, (y - cy) / ry));

/** Torso en V de las etapas fuertes. Se aplica igual al cuerpo y a la ropa para que siempre le quede. */
function musculatura(M: number, x: number, y: number, z: number): RGB {
  if (!M) return [x, y, z];
  const h = suave(0.5, 0.98, y) * (1 - 0.55 * suave(1.12, 1.36, y)), cintura = 1 - 0.1 * M * (1 - suave(0.1, 0.34, Math.abs(y - 0.55)));
  const pecho = z > 0 ? 0.075 * M * mancha(Math.abs(x), y, 0.23, 0.99, 0.24, 0.19) : 0;
  return [x * (1 + 0.36 * M * h) * cintura, y, z * (1 + 0.16 * M * h) * cintura + pecho];
}
function ajustarRopa(THREE: Three, g: T.Object3D, E: DatosEtapa) {
  if (!E.musculo) return;
  g.updateMatrixWorld(true);
  const p = new THREE.Vector3(), inv = new THREE.Matrix4();
  g.traverse((o) => {
    const geo = (o as T.Mesh).geometry, pos = geo?.attributes.position; if (!pos) return;
    inv.copy(o.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos as T.BufferAttribute, i).applyMatrix4(o.matrixWorld); p.set(...musculatura(E.musculo, p.x, p.y, p.z)).applyMatrix4(inv); pos.setXYZ(i, p.x, p.y, p.z); }
  });
}

/** Radios de la cabeza. */
const CB: RGB = [0.94, 0.8, 0.8];
const frenteCabeza = (x: number, y: number) => CB[2] * Math.sqrt(Math.max(0, 1 - (x / CB[0]) ** 2 - (y / CB[1]) ** 2));

export function crearMascota(THREE: Three, especie: Especie, etapa: number, capas: number, genero: Genero = ''): Modelo {
  const hembra = genero === 'F', macho = genero === 'M';
  // Ella: hombros más finos y cintura marcada; él conserva el torso en V.
  const P = PELAJES[especie], E0 = ETAPAS[etapa]!, E = hembra ? { ...E0, musculo: E0.musculo * 0.5, ancho: E0.ancho * 0.95, pierna: E0.pierna * 1.08 } : E0;
  const c = (h: string) => new THREE.Color(h);
  const BASE = c(P.base), CLARO = c(P.claro), OSCURO = c(P.oscuro), ORO = c(hembra ? '#ff9f93' : '#ffc53d'), ROSA = '#ff6fa5', AZUL = '#4a9bff', METAL = hembra ? '#ffab9c' : '#ffc845';
  const leyenda = E.id === 'legendario', sabio = E.id === 'senior', bebe = E.id === 'bebe';
  // Con los años encanece.
  if (sabio) for (const x of [BASE, OSCURO]) x.lerp(c('#dedbd8'), 0.2);
  /** Boca ancha dibujada sobre la cara, sin hocico. */
  const lisa = especie === 'rana' || especie === 'ajolote', rayas = especie === 'gato' || especie === 'tigre';
  const fino = capas >= 14;
  const raiz = new THREE.Group(), cuerpo = new THREE.Group(), cabeza = new THREE.Group();
  raiz.add(cuerpo); cuerpo.add(cabeza);
  raiz.scale.setScalar(E.alto);
  const m: Modelo = { raiz, cuerpo, cabeza, brazos: [], orejas: [], cola: null, ojos: [], ojosFelices: [], boca: null, cejas: [], esHuevo: E.id === 'huevo', aura: null, altura: 2.2 * E.alto, vestir: () => {} };

  const malla = (g: T.BufferGeometry, mat: T.Material, padre: T.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; padre.add(o); return o;
  };
  const liso = (color: string | T.Color, rug = 0.55, extra: T.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rug, ...extra });

  /* ---- Huevo ---- */
  if (m.esHuevo) {
    const g = new THREE.SphereGeometry(0.95, 180, 130), pos = g.attributes.position!, col = new Float32Array(pos.count * 3);
    const mota = BASE.r + BASE.g + BASE.b > 2.4 ? (especie === 'unicornio' ? OSCURO : c('#a9c4e4')) : BASE, lunares: RGB[] = [[0.5, 0.35, 0.75], [-0.55, 0.1, 0.8], [0.15, -0.45, 0.9], [-0.25, 0.75, 0.55], [0.85, -0.2, 0.35], [-0.85, -0.35, 0.3], [0.3, 0.85, -0.3], [-0.5, 0.2, -0.8], [0.6, -0.1, -0.75]];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / 0.95, y = pos.getY(i) / 0.95, z = pos.getZ(i) / 0.95;
      const k = Math.max(...lunares.map((l, j) => { const n = Math.hypot(...l); return 1 - suave(0.17 + (j % 3) * 0.05, 0.21 + (j % 3) * 0.05, Math.hypot(x - l[0] / n, y - l[1] / n, z - l[2] / n)); }));
      CLARO.clone().lerp(mota, k).toArray(col, i * 3);
      const ancho = 1 - 0.16 * y; pos.setXYZ(i, x * 0.86 * ancho, y * 1.12, z * 0.86 * ancho);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    malla(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }), cuerpo, 0, 1.12, 0);
    if (hembra) mono(cuerpo, ROSA, 0.12, 2.17, 0.16, 1.25, -0.15); else if (macho) mono(cuerpo, AZUL, -0.02, 1.32, 0.76, 1.5, 0);
    return m;
  }

  /* ---- Pelo ---- */
  const matBase = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: P.pelo ? 0.95 : 0.42, sheen: P.pelo ? 0.6 : 0, sheenRoughness: 0.6, sheenColor: CLARO, clearcoat: P.pelo ? 0 : 0.5, clearcoatRoughness: 0.35 });
  const matPelo = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  matPelo.onBeforeCompile = (s) => {
    s.uniforms.uCapas = { value: capas }; s.uniforms.uLargo = { value: P.pelo };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLargo; uniform float uCapas, uLargo; varying float vCapa; varying vec3 vRaiz;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCapa = (float(gl_InstanceID) + 1.0) / uCapas; vRaiz = position;
        float alza = uLargo * aLargo * vCapa;
        transformed += normalize(objectNormal) * alza + vec3(0.0, -1.0, 0.0) * alza * vCapa * 0.45;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vCapa; varying vec3 vRaiz;
        vec3 azar(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vRaiz * 46.0; vec3 h = azar(floor(q) + 57.0);
        float alto = 0.35 + 0.65 * h.x;
        float d = length(fract(q) - (0.5 + (h.yzx - 0.5) * 0.5));
        if (vCapa > alto || d > 0.62 * (1.0 - vCapa / alto) + 0.1) discard;
        diffuseColor.rgb *= mix(0.72, 1.04, vCapa) * (0.93 + 0.14 * h.z);`);
  };
  const identidad = new THREE.Matrix4();
  /** Elipsoide con pelo. `forma` recibe el punto en la esfera unidad y devuelve el punto final. */
  const peludo = (padre: T.Object3D, forma: (x: number, y: number, z: number) => RGB, pintar: Pintor, seg = 40) => {
    const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.72)), pos = g.attributes.position!;
    const col = new Float32Array(pos.count * 3), lar = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = pintar(x, y, z);
      r.color.toArray(col, i * 3); lar[i] = r.largo; pos.setXYZ(i, ...forma(x, y, z));
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aLargo', new THREE.BufferAttribute(lar, 1));
    g.computeVertexNormals();
    const base = malla(g, matBase, padre);
    if (P.pelo) {
      const inst = new THREE.InstancedMesh(g, matPelo, capas);
      for (let i = 0; i < capas; i++) inst.setMatrixAt(i, identidad);
      inst.receiveShadow = true; inst.frustumCulled = false; base.add(inst);
    }
    return base;
  };
  const de = (color: T.Color, largo = 1) => () => ({ color, largo });
  const segG = fino ? 88 : 60, segC = fino ? 36 : 26;

  /* ---- Cuerpo ---- */
  // El torso y su ropa se estiran juntos; así cada etapa tiene otra complexión y todo le sigue quedando.
  const tronco = new THREE.Group(); tronco.scale.set(E.ancho, E.largo, E.ancho); tronco.position.y = E.pierna + 0.12 * (1 - E.largo); cuerpo.add(tronco);
  const enTronco = (y: number) => tronco.position.y + y * E.largo;
  /** Rasgos propios de la etapa o la especie que se quitan si ahí va una prenda. */
  const rasgos: Array<{ o: T.Object3D; tapa: Espacio[] }> = [];
  const rasgo = (padre: T.Object3D, ...tapa: Espacio[]) => { const o = new THREE.Group(); padre.add(o); rasgos.push({ o, tapa }); return o; };
  peludo(tronco, (x, y, z) => { const a = 1 - 0.2 * suave(-0.2, 1, y); return musculatura(E.musculo, x * 0.6 * a, 0.74 + y * 0.62, z * 0.52 * a); }, (x, y, z) => {
    const panza = z > 0 ? mancha(x, y, 0, -0.08, especie === 'pinguino' ? 0.8 : 0.58, especie === 'pinguino' ? 1.05 : 0.72) : 0;
    const color = BASE.clone().lerp(CLARO, panza);
    if (especie === 'panda') color.lerp(OSCURO, suave(0.3, 0.5, y));
    if (especie === 'dragon' && panza > 0.5) color.lerp(OSCURO, 0.28 * suave(0.75, 0.95, Math.sin(y * 17)));
    if (E.musculo && z > 0 && especie !== 'pinguino') color.lerp(OSCURO, 0.3 * E.musculo * Math.max((1 - suave(0.012, 0.04, Math.abs(x))) * suave(-0.45, -0.3, y) * (1 - suave(0.55, 0.7, y)), (1 - suave(0.012, 0.045, Math.abs(y - 0.13 - 0.22 * (Math.abs(x) - 0.3) ** 2))) * (1 - suave(0.45, 0.6, Math.abs(x)))));
    if (rayas && z < 0.3) color.lerp(OSCURO, 0.55 * suave(0.35, 0.8, Math.sin(y * 11)));
    return { color, largo: 1 };
  }, segG);

  const manchada = especie === 'panda' || especie === 'zorro' || especie === 'mapache';
  const extremidad = manchada ? OSCURO : BASE;
  const punta = leyenda && especie !== 'pinguino' ? ORO : manchada ? OSCURO : especie === 'unicornio' || especie === 'dragon' ? OSCURO : especie === 'pinguino' ? c(P.nariz) : CLARO;
  for (const l of [-1, 1]) {
    // Patas
    const pata = new THREE.Group(); pata.position.set(l * 0.3 * E.ancho, 0.16, 0.14); pata.scale.setScalar(0.35 + 0.65 * E.brazo); cuerpo.add(pata);
    if (E.pierna > 0.05) peludo(cuerpo, (x, y, z) => { const g = (0.185 + 0.05 * E.musculo) * (1 + 0.14 * y); return [x * g + l * 0.285 * E.ancho, y * (0.17 + E.pierna * 0.62) + 0.2 + E.pierna * 0.55, z * g + 0.03]; }, de(extremidad, 0.8), segC);
    if (especie === 'pinguino' || especie === 'rana') {
      const mat = liso(especie === 'rana' ? BASE : P.nariz, 0.5, { clearcoat: 0.3 });
      for (const d of [-1, 0, 1]) { const q = malla(new THREE.SphereGeometry(0.13, 20, 14), mat, pata, d * 0.12, -0.07, 0.14 - Math.abs(d) * 0.04); q.scale.set(0.8, 0.55, 1.5); q.rotation.y = d * 0.35; }
    } else {
      peludo(pata, (x, y, z) => [x * 0.21, y * 0.17, z * 0.27], (_x, _y, z) => ({ color: extremidad.clone().lerp(punta, suave(0.25, 0.6, z)), largo: 0.75 }), segC);
      const almohadilla = liso(especie === 'panda' ? '#6b6570' : '#f0a7a4', 0.6);
      malla(new THREE.SphereGeometry(0.075, 16, 12), almohadilla, pata, 0, -0.03, 0.3).scale.set(1.15, 0.85, 0.35);
      for (const d of [-1, 0, 1]) malla(new THREE.SphereGeometry(0.03, 12, 8), almohadilla, pata, d * 0.075, 0.06 - Math.abs(d) * 0.015, 0.3).scale.z = 0.5;
    }
    // Brazos: el grupo gira en el hombro
    const brazo = new THREE.Group(); brazo.position.set(l * 0.46 * E.ancho * (1 + 0.3 * E.musculo), enTronco(1.08), 0.06); brazo.scale.set(E.brazo, 0.25 + 0.75 * E.brazo, E.brazo); brazo.rotation.z = l * 0.42; cuerpo.add(brazo); m.brazos.push(brazo);
    if (especie === 'pinguino') peludo(brazo, (x, y, z) => [x * 0.1 + l * 0.05, y * 0.36 - 0.28, z * 0.2], (x) => ({ color: x * l > 0 ? BASE : CLARO, largo: 0.8 }), segC);
    else peludo(brazo, (x, y, z) => { const g = 0.155 + 0.02 * -y + 0.05 * E.musculo * Math.exp(-(((y - 0.25) / 0.42) ** 2)); return [x * g, y * 0.33 - 0.26, z * g]; }, (_x, y) => ({ color: extremidad.clone().lerp(punta, suave(0.35, 0.7, -y)), largo: 0.8 }), segC);
  }

  /* ---- Cola ---- */
  const TONOS = (macho ? ['#5b8dff', '#6fc3ff', '#5fe0d2', '#8f8bff'] : ['#ff9ecb', '#c9a2ff', '#8fd0ff', '#9defc8']).map(c), arcoiris = (k: number) => { const v = Math.min(2.999, Math.max(0, k) * 3), i = Math.floor(v); return TONOS[i]!.clone().lerp(TONOS[i + 1]!, v - i); };
  if (P.cola !== 'ninguna') {
    const cola = new THREE.Group(); cola.position.set(0, enTronco(0.5), -0.48 * E.ancho); cola.scale.setScalar(E.cola); cuerpo.add(cola); m.cola = cola;
    if (P.cola === 'aleta') peludo(cola, (x, y, z) => { const k = (y + 1) / 2; return [x * 0.06 * (1.2 - k * 0.6), k * 0.72 - 0.15 + 0.2 * z * (1 - k * 0.5), z * 0.3 * (1 - 0.35 * k) - 0.05 - 0.4 * k]; }, (_x, y, z) => ({ color: BASE.clone().lerp(OSCURO, 0.6 * suave(0.45, 0.9, Math.max(Math.abs(z), y))), largo: 0 }), segC);
    else if (P.cola === 'pua') {
      const curva = (k: number): RGB => [0.55 * Math.sin(k * 1.6), k * 0.55 - 0.2 * Math.sin(k * 3), -0.1 - 0.42 * Math.sin(k * 1.9)];
      peludo(cola, (x, y, z) => { const k = (y + 1) / 2, g = 0.2 * (1 - 0.72 * k), q = curva(k); return [q[0] + x * g, q[1] + z * g * 0.4, q[2] + z * g]; }, de(BASE, 0), segC);
      const f = curva(1), pala = malla(new THREE.ConeGeometry(0.15, 0.26, 4), liso(leyenda ? ORO : OSCURO, 0.4), cola, f[0] + 0.05, f[1] + 0.1, f[2]); pala.scale.z = 0.35; pala.rotation.z = -0.5;
    }
    else if (P.cola === 'pompon') peludo(cola, (x, y, z) => [x * 0.17, y * 0.17, z * 0.17 - 0.06], de(especie === 'conejo' ? CLARO : especie === 'panda' ? CLARO : BASE, 1.3), segC);
    else if (P.cola === 'corta') peludo(cola, (x, y, z) => [x * 0.1, y * 0.24 + 0.12, z * 0.1 - 0.1 - y * 0.06], (_x, y) => ({ color: BASE.clone().lerp(CLARO, suave(0.3, 0.7, y)), largo: 0.9 }), segC);
    else {
      const gordo = P.cola === 'esponjada' ? 0.25 : 0.095, largo = P.cola === 'esponjada' ? 0.5 : 0.62;
      peludo(cola, (x, y, z) => { const a = P.cola === 'esponjada' ? gordo * (0.75 + 0.25 * y) : gordo, k = (y + 1) / 2; return [x * a + 0.62 * Math.sin(k * 1.5), k * largo * 1.7 - 0.05, z * a - 0.12 - 0.22 * Math.sin(k * 3)]; },
        (_x, y) => ({ color: especie === 'unicornio' ? arcoiris((y + 1) / 2) : especie === 'mapache' ? BASE.clone().lerp(OSCURO, suave(0.1, 0.5, Math.sin(y * 13))) : P.cola === 'esponjada' ? BASE.clone().lerp(leyenda ? ORO : CLARO, suave(0.25, 0.5, y)) : especie === 'leon' ? BASE.clone().lerp(OSCURO, suave(0.6, 0.8, y)) : BASE.clone().lerp(OSCURO, 0.6 * suave(0.3, 0.7, Math.sin(y * 12))), largo: P.cola === 'esponjada' ? 1.35 : 0.8 }), 44);
    }
  }

  /* ---- Cabeza ---- */
  const altoCabeza = enTronco(1.36) + 0.5 + (E.cabeza - 1) * 0.75; cabeza.position.set(0, altoCabeza, 0.04);
  m.altura = (altoCabeza + E.cabeza * (0.82 + (P.orejas === 'largas' ? 0.72 * E.oreja : P.orejas === 'punta' ? 0.2 : especie === 'unicornio' || especie === 'dragon' ? 0.3 : 0.05))) * E.alto; cabeza.scale.setScalar(E.cabeza);
  const OX = especie === 'rana' ? 0.44 : especie === 'ajolote' ? 0.5 : 0.37, OY = especie === 'rana' ? 0.62 : -0.04;
  peludo(cabeza, (x, y, z) => { const mejilla = 1 + 0.07 * mancha(Math.abs(x), y, 0.8, -0.4, 0.5, 0.45); return [x * CB[0] * mejilla, y * CB[1], z * CB[2]]; }, (x, y, z) => {
    const f = z > 0 ? 1 : 0, ax = Math.abs(x), color = BASE.clone();
    if (especie === 'pinguino') color.lerp(CLARO, f * Math.max(mancha(ax, y, 0.34, 0.02, 0.36, 0.42), mancha(x, y, 0, -0.45, 0.62, 0.42)));
    else if (especie === 'zorro') color.lerp(CLARO, Math.max(f * mancha(ax, y, 0.52, -0.5, 0.52, 0.42), f * mancha(x, y, 0, -0.42, 0.32, 0.3)));
    else if (especie === 'mapache') { color.lerp(CLARO, f * Math.max(mancha(ax, y, 0.42, 0.22, 0.42, 0.2), mancha(x, y, 0, -0.36, 0.5, 0.3))); color.lerp(OSCURO, f * mancha(ax, y + 0.25 * (ax - 0.4), 0.47, -0.08, 0.38, 0.22)); }
    else if (especie === 'tigre' || especie === 'leon') color.lerp(CLARO, f * Math.max(mancha(x, y, 0, -0.38, 0.5, 0.3), 0.9 * mancha(ax, y, 0.38, 0.3, 0.16, 0.12)));
    else if (especie === 'capibara') color.lerp(OSCURO, 0.35 * f * mancha(x, y, 0, -0.3, 0.45, 0.34));
    else if (especie === 'rana') color.lerp(CLARO, suave(-0.28, -0.42, y) * suave(-0.1, 0.25, z));
    else if (especie !== 'panda' && especie !== 'oso_polar') color.lerp(CLARO, f * mancha(x, y, 0, -0.36, 0.42, 0.3));
    if (especie === 'panda') color.lerp(OSCURO, f * mancha(ax - (y - 0.02) * -0.3, y, 0.42, -0.02, 0.21, 0.27));
    if (especie === 'perro') { color.lerp(CLARO, f * mancha(x, y, 0, 0.45, 0.13, 0.65)); color.lerp(OSCURO, f * 0.8 * mancha(x, y, 0.45, 0.06, 0.27, 0.33)); }
    if (rayas) {
      color.lerp(OSCURO, (especie === 'tigre' ? 0.95 : 0.75) * suave(0.3, 0.5, y) * (1 - suave(0.045, 0.085, Math.abs(ax - 0.2 * Math.round(Math.min(ax, 0.3) / 0.2)))) * suave(-0.2, 0.2, z));
      color.lerp(OSCURO, (especie === 'tigre' ? 0.9 : 0.6) * suave(0.72, 0.85, ax) * suave(0.5, 0.8, Math.sin(y * 13 + 1)) * suave(-0.5, 0, z));
    }
    // Pelo corto en la cara para que ojos y hocico se vean limpios.
    const cara = f * Math.max(mancha(ax, y, OX / CB[0], OY / CB[1], 0.3, 0.32), mancha(x, y, 0, -0.32, 0.45, 0.36));
    return { color, largo: 1 - 0.78 * cara };
  }, segG);

  /* Orejas */
  for (const l of [-1, 1]) {
    if (P.orejas === 'ninguna') break;
    const o = new THREE.Group(); cabeza.add(o); m.orejas.push(o);
    const color = especie === 'panda' || especie === 'perro' ? OSCURO : especie === 'mapache' ? BASE.clone().lerp(OSCURO, 0.5) : BASE, dentro = c(especie === 'zorro' || especie === 'panda' ? P.oscuro : '#f3b6b2');
    const interior: Pintor = (x, y, z) => ({ color: color.clone().lerp(especie === 'panda' ? OSCURO : dentro, z > 0 ? mancha(x, y, 0, -0.05, 0.62, 0.72) : 0).lerp(OSCURO, especie === 'zorro' && z <= 0.1 ? suave(0.1, 0.5, y) : 0), largo: z > 0 ? 0.45 : 0.9 });
    if (P.orejas === 'redondas') { o.position.set(l * 0.62, 0.55, -0.02); o.rotation.z = -l * 0.5; peludo(o, (x, y, z) => [x * 0.25, y * 0.24 + 0.1, z * 0.13 - 0.03 * (1 - x * x - y * y) * (z > 0 ? 2 : 0)], interior, segC); }
    else if (P.orejas === 'punta') { o.position.set(l * 0.5, 0.58, 0); o.rotation.z = -l * 0.32; peludo(o, (x, y, z) => { const a = (1 - 0.86 * suave(-0.6, 1, y)); return [x * 0.33 * a, y * 0.33 + 0.18, z * 0.13 * a - (z > 0 ? 0.05 * (1 - Math.abs(x)) : 0)]; }, interior, segC); }
    else if (P.orejas === 'largas') { o.position.set(l * 0.33, 0.66, -0.05); o.rotation.z = -l * 0.18; peludo(o, (x, y, z) => [x * 0.17 * (1 + 0.15 * y), y * 0.52 + 0.42, z * 0.09 + 0.06 * suave(0.2, 1, y)], interior, 40); }
    else { o.position.set(l * 0.72, 0.42, 0); o.rotation.z = l * 0.24; peludo(o, (x, y, z) => { const a = 0.75 + 0.35 * suave(0.4, -0.8, y); return [x * 0.12 + l * 0.1, y * 0.42 - 0.3, z * 0.25 * a]; }, de(color, 1.15), segC); }
  }

  for (const o of m.orejas) o.scale.setScalar(E.oreja * (especie === 'unicornio' ? 0.78 : especie === 'koala' ? 1.5 : especie === 'capibara' ? 0.62 : especie === 'mapache' ? 0.85 : 1));
  if (especie === 'koala') m.orejas.forEach((o, i) => { o.position.set((i ? 1 : -1) * 0.74, 0.36, -0.02); });
  if (especie === 'leon' && !hembra) m.orejas.forEach((o) => { o.position.z = 0.3; });
  rasgosDeEspecie();

  /* Ojos: esfera oscura con iris y dos brillos fijos */
  const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 128;
  const k = lienzo.getContext('2d')!, iris = k.createRadialGradient(64, 82, 4, 64, 64, 64);
  iris.addColorStop(0, especie === 'rana' ? '#b9873d' : '#8a5836'); iris.addColorStop(0.5, '#3d241b'); iris.addColorStop(0.85, '#140c0c'); iris.addColorStop(1, '#0c0709');
  k.fillStyle = iris; k.fillRect(0, 0, 128, 128); k.fillStyle = '#090507'; k.beginPath(); k.arc(64, 58, 30, 0, 7); k.fill();
  const texOjo = new THREE.CanvasTexture(lienzo); texOjo.colorSpace = THREE.SRGBColorSpace;
  const matOjo = new THREE.MeshPhysicalMaterial({ map: texOjo, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
  const matBrillo = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), matLinea = liso('#3a2622', 0.6);
  const RO = bebe ? 0.21 : etapa === 2 ? 0.18 : etapa >= 5 ? 0.15 : 0.162;
  for (const l of [-1, 1]) {
    const cuenca = new THREE.Group(); cabeza.add(cuenca);
    if (especie === 'rana') { peludo(cuenca, (x, y, z) => [x * 0.25, y * 0.25, z * 0.24], de(BASE), segC); cuenca.position.set(l * OX, OY, 0.26); }
    else cuenca.position.set(l * OX, OY, frenteCabeza(OX, OY) - 0.012);
    const giro = especie === 'rana' ? 0.18 : 0.36; cuenca.rotation.y = l * giro;
    const ojo = new THREE.Group(); ojo.position.z = especie === 'rana' ? 0.17 : 0; cuenca.add(ojo); m.ojos.push(ojo);
    const g = new THREE.SphereGeometry(1, 32, 24), p = g.attributes.position!, uv = g.attributes.uv!;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2 + 0.5, p.getY(i) / 2 + 0.5); // iris proyectado de frente
    const bola = malla(g, matOjo, ojo); bola.scale.set(RO * 0.92, RO * 1.08, RO * 0.72); bola.castShadow = false;
    const b1 = malla(new THREE.SphereGeometry(RO * 0.27, 14, 10), matBrillo, ojo, RO * 0.3 - l * giro * 0.05, RO * 0.42, RO * 0.6), b2 = malla(new THREE.SphereGeometry(RO * 0.12, 10, 8), matBrillo, ojo, -RO * 0.32, -RO * 0.4, RO * 0.62);
    b1.scale.z = b2.scale.z = 0.4; b1.castShadow = b2.castShadow = false;
    const feliz = malla(new THREE.TorusGeometry(RO * 0.72, 0.024, 10, 28, Math.PI), matLinea, cuenca, 0, -0.04, ojo.position.z + 0.1); feliz.visible = false; m.ojosFelices.push(feliz);
    const ceja = malla(new THREE.CapsuleGeometry(0.02, 0.12, 6, 12), matLinea, cuenca, 0, RO * 1.5, ojo.position.z + 0.06); ceja.rotation.z = Math.PI / 2 - l * 0.45; ceja.visible = false; m.cejas.push(ceja);
    if (hembra) for (const [an, lg] of [[0.32, 0.62], [0.72, 0.72], [1.14, 0.58]] as const) {
      // Pestañas en la esquina de afuera; van con el ojo para parpadear con él.
      const px = Math.cos(an), py = Math.sin(an), pe = malla(new THREE.CapsuleGeometry(RO * 0.055, RO * lg, 6, 10), matLinea, ojo, l * px * RO * 1.08, py * RO * 1.22, RO * 0.36);
      pe.rotation.set(0.25, 0, l * (an - Math.PI / 2)); pe.castShadow = false;
    }
    // Chapitas
    const cx = l * 0.6, cy = especie === 'rana' ? 0.0 : -0.33;
    const chapa = malla(new THREE.CircleGeometry(0.13, 28), new THREE.MeshBasicMaterial({ map: texturaChapa(THREE), transparent: true, depthWrite: false, opacity: hembra ? 1 : 0.75 }), cabeza, cx * 1.0, cy, frenteCabeza(cx, cy) + 0.085);
    chapa.rotation.y = l * 0.72; chapa.rotation.x = 0.35; chapa.castShadow = chapa.receiveShadow = false; chapa.renderOrder = 2;
  }

  /* Hocico, nariz y boca */
  const boca = new THREE.Group(); cabeza.add(boca);
  const lengua = liso('#f0808c', 0.45, { clearcoat: 0.4 }), dentroBoca = liso('#6b2631', 0.7);
  if (especie === 'pinguino') {
    const mat = liso(P.nariz, 0.38, { clearcoat: 0.5 });
    const arriba = malla(new THREE.SphereGeometry(0.17, 28, 18), mat, cabeza, 0, -0.2, 0.8); arriba.scale.set(1.05, 0.5, 1.05);
    const abajo = malla(new THREE.SphereGeometry(0.13, 24, 16), mat, boca, 0, -0.27, 0.78); abajo.scale.set(1, 0.4, 1); m.boca = boca;
  } else {
    let hz = frenteCabeza(0, -0.3);
    if (!lisa && especie !== 'koala' && especie !== 'tigre' && especie !== 'gato' && especie !== 'conejo') {
      const grande = especie === 'capibara', largo = especie === 'zorro' ? 0.3 : grande ? 0.36 : especie === 'dragon' || especie === 'unicornio' ? 0.27 : 0.2;
      peludo(cabeza, (x, y, z) => { const a = especie === 'zorro' ? 1 - 0.45 * suave(0, 1, z) : grande ? 1.32 : 1; return [x * 0.29 * a, y * 0.2 * a - 0.29, z * largo + hz - 0.06]; }, de(grande ? BASE.clone().lerp(OSCURO, 0.3) : especie === 'dragon' ? BASE.clone().lerp(CLARO, 0.35) : CLARO, 0.22), 40); hz += largo - 0.06;
    } else if (!lisa) {
      for (const l of [-1, 1]) peludo(cabeza, (x, y, z) => [x * 0.15 + l * 0.115, y * 0.12 - 0.31, z * 0.13 + hz - 0.03], de(CLARO, 0.22), segC); hz += 0.09;
    }
    const ny = lisa ? 0.1 : especie === 'koala' ? -0.12 : -0.2;
    if (lisa || especie === 'dragon') for (const l of [-1, 1]) malla(new THREE.SphereGeometry(0.02, 10, 8), matLinea, cabeza, l * 0.07, ny, especie === 'dragon' ? hz - 0.02 : frenteCabeza(0.07, ny));
    else { const chica = rayas || especie === 'conejo' || especie === 'unicornio'; const n = malla(new THREE.SphereGeometry(chica ? 0.062 : 0.09, 24, 18), liso(P.nariz, 0.22, { clearcoat: 1, clearcoatRoughness: 0.15 }), cabeza, 0, ny, hz - 0.01); n.scale.set(1.3, 0.85, 0.75); if (especie === 'koala') n.scale.set(1.5, 2.1, 0.95); if (especie === 'capibara') n.scale.set(2, 0.95, 0.75); }
    // Sonrisa: dos arcos (o uno ancho en la rana)
    const by = lisa ? -0.02 : -0.335;
    if (lisa) { const pts = Array.from({ length: 15 }, (_, i) => { const x = (i / 7 - 1) * 0.36, y = -0.26 + x * x * 1.05; return new THREE.Vector3(x, y, frenteCabeza(x, y) + 0.004); }); malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 8), matLinea, cabeza); hz = frenteCabeza(0, -0.24); }
    else for (const l of [-1, 1]) { const s = malla(new THREE.TorusGeometry(0.062, 0.0125, 8, 24, Math.PI), matLinea, cabeza, l * 0.062, by, hz - 0.012 - (especie === 'zorro' ? 0.05 : 0.02)); s.rotation.set(0.2, 0, Math.PI); }
    boca.position.set(0, lisa ? -0.25 : by - 0.075, hz - (especie === 'zorro' ? 0.11 : 0.05)); boca.scale.set(1, 0.01, 1); m.boca = boca; boca.visible = false;
    malla(new THREE.SphereGeometry(0.085, 20, 14), dentroBoca, boca).scale.set(1, 1, 0.6);
    malla(new THREE.SphereGeometry(0.055, 18, 12), lengua, boca, 0, -0.03, 0.035).scale.set(1, 0.6, 0.6);
    if (rayas || especie === 'conejo' || especie === 'leon') for (const l of [-1, 1]) for (const d of [-1, 0, 1]) { const b = malla(new THREE.CylinderGeometry(0.0035, 0.0055, 0.42, 5), liso('#ffffff', 0.4), cabeza, l * 0.42, -0.3 + d * 0.05, hz - 0.06); b.rotation.set(0, l * 0.45, Math.PI / 2 + d * 0.16 * l); b.castShadow = false; }
  }

  rasgosDeEtapa();
  for (const { o } of rasgos) o.traverse((x) => { x.castShadow = true; });

  /** Cono curvado hacia atrás: mechones, cuernos y púas. */
  function mechon(padre: T.Object3D, mat: T.Material, x: number, y: number, z: number, r: number, h: number, giroX: number, giroZ: number, curva = 0.4) {
    const g = new THREE.ConeGeometry(r, h, 18, 10), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h + 0.5; p.setXYZ(i, p.getX(i), k * h, p.getZ(i) - curva * h * k * k); }
    g.computeVertexNormals(); const o = malla(g, mat, padre, x, y, z); o.rotation.set(giroX, 0, giroZ); return o;
  }

  /** Moño de dos lazadas con su nudo y listones. */
  function mono(padre: T.Object3D, color: string, x: number, y: number, z: number, t: number, giro: number) {
    const o = new THREE.Group(), mat = liso(color, 0.42, { clearcoat: 0.4 }); o.position.set(x, y, z); o.rotation.z = giro; o.scale.setScalar(t); padre.add(o);
    for (const l of [-1, 1]) {
      const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position!;
      for (let i = 0; i < p.count; i++) { const k = (p.getX(i) * l + 1) / 2; p.setXYZ(i, l * (0.02 + k * 0.25), p.getY(i) * (0.045 + 0.1 * k), p.getZ(i) * (0.05 + 0.02 * k)); }
      g.computeVertexNormals(); malla(g, mat, o).rotation.z = l * 0.18;
      const li = malla(new THREE.CapsuleGeometry(0.032, 0.11, 6, 12), mat, o, l * 0.07, -0.1, 0); li.rotation.z = l * 0.5; li.scale.z = 0.5;
    }
    malla(new THREE.SphereGeometry(0.055, 18, 14), mat, o, 0, 0, 0.03).scale.set(0.9, 1.1, 0.9);
    return o;
  }

  function rasgosDeEspecie() {
    const crece = [0, 0.45, 0.72, 1, 1.05, 1.12, 1.3][etapa]!;
    // La leona no tiene melena.
    if (especie === 'leon' && !bebe && !hembra) {
      const k = [0, 0, 0.93, 1.05, 1.1, 1.12, 1.16][etapa]!;
      peludo(cabeza, (x, y, z) => { const a = Math.atan2(y, x), pico = 1 + 0.055 * Math.abs(Math.sin(a * 7)); return [x * 1.2 * k * pico, y * 1.12 * k * pico - 0.06, z * 0.55 - 0.2]; }, (x, y) => ({ color: OSCURO.clone().lerp(leyenda ? ORO : BASE, 0.5 * suave(0.7, 1, Math.hypot(x, y)) * (leyenda ? 1.7 : 0.6)), largo: 1.9 }), 64);
    }
    if (especie === 'ajolote') for (const l of [-1, 1]) {
      const lado = new THREE.Group(); lado.position.set(l * 0.84, 0.12, -0.12); cabeza.add(lado); m.orejas.push(lado); lado.scale.setScalar(0.62 + 0.38 * crece);
      const mat = liso(leyenda ? ORO : OSCURO, 0.5, { clearcoat: 0.4 });
      for (const i of [0, 1, 2]) {
        const rama = new THREE.Group(); rama.rotation.z = l * (0.55 - i * 0.55); lado.add(rama);
        const t = malla(new THREE.CapsuleGeometry(0.045, 0.42, 8, 14), mat, rama, l * 0.24, 0, 0); t.rotation.z = Math.PI / 2;
        for (let j = 0; j < 5; j++) for (const s of [-1, 1]) { const f = malla(new THREE.SphereGeometry(0.05, 10, 8), mat, rama, l * (0.12 + j * 0.085), s * 0.075, 0); f.scale.set(0.5, 1.5 - j * 0.12, 0.5); f.rotation.z = -l * s * 0.5; }
      }
    }
    if (especie === 'dragon') {
      const hueso = liso(leyenda ? ORO : '#fff0c4', 0.35, { clearcoat: 0.6 }), pua = liso(leyenda ? ORO : OSCURO, 0.45);
      const h = (hembra ? 0.44 : 0.62) * crece;
      for (const l of [-1, 1]) mechon(cabeza, hueso, l * 0.42, 0.6, 0.02, 0.05 + 0.075 * Math.min(1.1, crece), h, -0.35, -l * 0.35, 0.55);
      for (let i = 0; i < 4; i++) mechon(cabeza, pua, 0, 0.78 - i * 0.17, -0.1 - i * 0.22, 0.09, 0.14 + 0.1 * crece, -0.5 - i * 0.4, 0, 0.3);
      const alas = rasgo(tronco, 'espalda'), membrana = liso(leyenda ? ORO : c(hembra ? '#ff9fc6' : '#ffb067'), 0.5, { side: THREE.DoubleSide }), hueso2 = liso(OSCURO, 0.5), t = 0.35 + 0.72 * crece;
      for (const l of [-1, 1]) {
        const ala = new THREE.Group(); ala.position.set(l * 0.22, 1.0, -0.46); ala.rotation.y = l * 0.42; ala.scale.setScalar(t); alas.add(ala);
        const f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(l * 0.3, 0.65, l * 0.95, 0.72); f.quadraticCurveTo(l * 0.82, 0.4, l * 0.86, 0.12); f.quadraticCurveTo(l * 0.62, 0.2, l * 0.52, -0.12); f.quadraticCurveTo(l * 0.32, 0.02, l * 0.14, -0.22); f.closePath();
        malla(new THREE.ShapeGeometry(f, 20), membrana, ala);
        for (const [x, y] of [[0.95, 0.72], [0.86, 0.12], [0.52, -0.12]] as const) { const n = new THREE.Vector3(l * x, y, 0), v = malla(new THREE.CapsuleGeometry(0.026, n.length(), 6, 10), hueso2, ala, n.x / 2, n.y / 2, 0.01); v.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.normalize()); }
      }
    }
    if (especie === 'unicornio') {
      const cu = new THREE.Group(); cu.position.set(0, 0.56, 0.56); cu.rotation.x = 0.42; cabeza.add(cu);
      const h = 0.25 + 0.42 * crece, oro = new THREE.MeshPhysicalMaterial({ color: ORO, roughness: 0.22, metalness: 0.55, clearcoat: 1 });
      const g = new THREE.ConeGeometry(0.105, h, 40, 50), p = g.attributes.position!;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + 0.5, r = 1 + 0.13 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) + y * 26); p.setXYZ(i, p.getX(i) * r, y * h, p.getZ(i) * r); }
      g.computeVertexNormals(); malla(g, oro, cu);
      const e = 0.5 + 0.5 * crece;
      // La melena cae del copete hacia un lado de la cara y por la nuca.
      const via: RGB[] = [[0.14, 0.76, 0.42], [-0.14, 0.8, 0.44], [-0.42, 0.7, 0.42], [-0.68, 0.5, 0.36], [-0.86, 0.22, 0.26], [-0.94, -0.1, 0.18], [-0.93, -0.42, 0.14], [0, 0.86, 0], [0, 0.72, -0.45], [0, 0.35, -0.74], [0, -0.1, -0.8]];
      via.slice(0, bebe ? 3 : 11).forEach((v, i) => peludo(cabeza, (x, y, z) => [x * 0.2 * e + v[0], y * 0.21 * e + v[1], z * 0.18 * e + v[2]], de(arcoiris((i % 7) / 6), 1.6), 22));
    }
    if (especie === 'capibara' && !bebe) {
      const na = rasgo(cabeza, 'cabeza'); malla(new THREE.SphereGeometry(0.2, 32, 24), liso(leyenda ? ORO : '#ff9f2e', 0.45, { clearcoat: 0.4 }), na, 0, 0.93, 0.05).scale.y = 0.9;
      const hoja = malla(new THREE.SphereGeometry(0.1, 16, 10), liso('#56a84f', 0.6), na, 0.08, 1.13, 0.05); hoja.scale.set(1.2, 0.25, 0.6); hoja.rotation.z = 0.4;
    }
  }

  function rasgosDeEtapa() {
    const lana = (color: T.Color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.85, sheen: 0.7, sheenColor: CLARO });
    const copete = especie !== 'unicornio' && especie !== 'dragon' && especie !== 'capibara';
    if (bebe) {
      // Recién salido del huevo: medio cascarón de sombrero y pañal.
      const cas = rasgo(cabeza, 'cabeza'), g = new THREE.SphereGeometry(0.56, 96, 30, 0, Math.PI * 2, 0, 1.45), p = g.attributes.position!, col = new Float32Array(p.count * 3), tono = especie === 'oso_polar' || especie === 'panda' ? c('#9fc4e8') : BASE;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), orilla = suave(0.3, 0.02, y), diente = Math.abs((a / Math.PI * 7 + 14) % 2 - 1);
        c('#fff6e8').lerp(tono, suave(0.72, 0.8, Math.sin(a * 3 + 1) * Math.sin(y * 8 + 0.6))).toArray(col, i * 3); p.setY(i, y + orilla * (diente - 0.5) * 0.2);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      const o = malla(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.3, side: THREE.DoubleSide }), cas, 0, 0.56, -0.02); o.rotation.set(-0.14, 0, 0.1);
      if (hembra) mono(cas, ROSA, 0.02, 1.13, 0.12, 0.95, -0.12);
      const pa = rasgo(tronco, 'cuerpo'), tela = lana(c('#ffffff'));
      const d = malla(new THREE.SphereGeometry(1, 60, 30, 0, Math.PI * 2, 1.72, Math.PI - 1.72), tela, pa, 0, 0.74, 0); d.scale.set(0.71, 0.66, 0.63);
      const b = malla(new THREE.TorusGeometry(0.675, 0.045, 12, 60), lana(c(hembra ? '#ff9fc6' : '#8fd0ff')), pa, 0, 0.645, 0); b.rotation.x = Math.PI / 2; b.scale.set(1.03, 0.92, 1);
      const seg = malla(new THREE.SphereGeometry(0.07, 18, 12), liso('#ffd25e', 0.35, { clearcoat: 0.8 }), pa, 0, 0.645, 0.65); seg.scale.z = 0.5;
    }
    if (E.id === 'adolescente') {
      if (hembra) {
        // Colita de palmera con su moño.
        const me = rasgo(cabeza, 'cabeza'), mat = lana(BASE.clone().lerp(OSCURO, 0.45)), y = especie === 'unicornio' || especie === 'dragon' || especie === 'capibara' ? 0.6 : 0.78;
        if (copete) for (const [r, h, gx] of [[0.75, 0.36, 0.15], [0.35, 0.46, 0.2], [-0.02, 0.5, 0.05], [-0.38, 0.46, 0.2], [-0.78, 0.36, 0.15]] as const) mechon(me, mat, 0, y + 0.02, 0.05, 0.1, h, gx, r, 0.12);
        if (copete) mono(me, ROSA, 0, y + 0.05, 0.17, 1.05, 0); else mono(me, ROSA, 0.5, y, 0.42, 1.05, -0.5);
      } else if (copete) { const me = rasgo(cabeza, 'cabeza'), mat = lana(BASE.clone().lerp(OSCURO, 0.45)); for (const [x, h, r] of [[-0.2, 0.3, 0.5], [-0.08, 0.42, 0.2], [0.05, 0.46, -0.1], [0.18, 0.34, -0.42]] as const) mechon(me, mat, x, 0.72, 0.12, 0.11, h, 0.45, r, 0.5); }
      // Curita en la mejilla: anda aprendiendo.
      const cu = new THREE.Group(); cu.position.set(0.63, -0.2, frenteCabeza(0.63, -0.2) + 0.075); cu.rotation.set(0.15, 0.72, 0.5); cabeza.add(cu);
      const t = malla(new THREE.CapsuleGeometry(0.052, 0.17, 6, 14), liso('#f3c79b', 0.7), cu); t.rotation.z = Math.PI / 2; t.scale.z = 0.35; malla(new THREE.BoxGeometry(0.085, 0.085, 0.045), liso('#fff1de', 0.8), cu);
    }
    if (E.id === 'adulto') {
      if (macho) mono(rasgo(tronco, 'cuello'), AZUL, 0, 1.13, 0.56, 1.35, 0);
      if (hembra) {
        if (especie === 'rana') mono(rasgo(cabeza, 'cabeza'), ROSA, 0, 0.78, 0.3, 1.3, 0); else mono(rasgo(cabeza, 'cabeza'), ROSA, 0.47, 0.66, 0.36, 1.5, -0.45);
        // Faldita de tul.
        const fa = rasgo(tronco, 'cuerpo'), tul = lana(c('#ff9fc6')); tul.side = THREE.DoubleSide;
        for (const [r, y, k] of [[0.86, 0.44, 0], [0.76, 0.53, 1]] as const) {
          const g = new THREE.CylinderGeometry(0.53, r, 0.22, 120, 6, true), p = g.attributes.position!;
          for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), b = 0.5 - p.getY(i) / 0.22, q = 1 + 0.07 * b * Math.sin(a * 14 + k * 1.6); p.setXYZ(i, p.getX(i) * q, p.getY(i) + 0.03 * b * Math.sin(a * 14 + k), p.getZ(i) * q * 0.9); }
          g.computeVertexNormals(); malla(g, tul, fa, 0, y, 0);
        }
      } else if (copete) { const me = rasgo(cabeza, 'cabeza'), mat = lana(BASE.clone().lerp(OSCURO, 0.3)); for (const [x, h, r] of [[-0.12, 0.24, 0.35], [0.02, 0.32, -0.15], [0.15, 0.22, -0.55]] as const) mechon(me, mat, x, 0.74, 0.2, 0.1, h, -0.5, r, 0.8); }
      if (P.pelo && especie !== 'pinguino') { const pe = rasgo(tronco, 'cuerpo', 'cuello'); peludo(pe, (x, y, z) => { const a = 1 - 0.5 * suave(0.2, -1, y); return [x * 0.33 * a, y * 0.26 + 1.02, z * 0.15 + 0.4 - 0.12 * y]; }, de(CLARO, 1.9), segC); }
    }
    if (sabio) {
      const blanca = c('#fbfaf7'), ba = new THREE.Group(); cabeza.add(ba);
      const largo = 0.72, pelo = P.pelo ? 1.7 : 0;
      if (!hembra) peludo(ba, (x, y, z) => { const k = (1 - y) / 2, a = Math.sin(Math.min(1, 0.32 + k) * Math.PI * 0.86) * (1 - 0.3 * k); return [x * 0.52 * a, -0.44 - k * largo, z * 0.17 * a + 0.72 + 0.08 * Math.sin(k * 3)]; }, de(blanca, pelo), 44);
      if (!hembra && !lisa && especie !== 'pinguino') for (const l of [-1, 1]) { const b = peludo(ba, (x, y, z) => [x * 0.2, y * 0.075, z * 0.07], de(blanca, pelo * 0.5), 20); b.position.set(l * 0.17, -0.395, frenteCabeza(0.17, -0.36) + (especie === 'zorro' ? 0.17 : especie === 'capibara' ? 0.3 : 0.17)); b.rotation.set(0, l * 0.5, -l * 0.42); }
      for (const l of [-1, 1]) { const y = especie === 'rana' ? 0.88 : 0.24, b = peludo(ba, (x, y2, z) => [x * 0.2, y2 * 0.065, z * 0.07], de(blanca, pelo * 0.8), 22); b.position.set(l * OX, y, especie === 'rana' ? 0.4 : frenteCabeza(OX, y) + 0.05); b.rotation.set(0, l * 0.36, -l * 0.28); }
      if (hembra) {
        // Abuelita: chongo de canas, lentes redondos y collar de perlas.
        const ch = rasgo(cabeza, 'cabeza'), aro = new THREE.MeshPhysicalMaterial({ color: '#c98a5a', roughness: 0.25, metalness: 0.6, clearcoat: 1 }), perla = liso('#fff8f2', 0.18, { clearcoat: 1, sheen: 1, sheenColor: c('#ffd9ea') });
        peludo(ch, (x, y, z) => [x * 0.29, y * 0.25 + 1.02, z * 0.28 - 0.12], de(blanca, pelo * 0.7), 36);
        peludo(ch, (x, y, z) => { const a = 1 - 0.2 * y; return [x * 0.72 * a, y * 0.4 + 0.5, z * 0.7 * a - 0.09]; }, de(blanca, pelo * 0.6), 40);
        mono(ch, ROSA, 0.02, 0.88, 0.2, 1, 0);
        const le = rasgo(cabeza, 'cara'), z = especie === 'rana' ? 0.66 : frenteCabeza(OX, OY) + 0.15;
        for (const l of [-1, 1]) { const t = malla(new THREE.TorusGeometry(RO * 1.42, 0.02, 10, 48), aro, le, l * OX * 0.98, OY - 0.01, z); t.rotation.y = l * 0.24; }
        const pu = malla(new THREE.TorusGeometry(Math.max(0.05, OX - RO * 1.36), 0.018, 8, 20, Math.PI), aro, le, 0, OY, z + 0.05); pu.castShadow = false;
        const co = rasgo(tronco, 'cuello'); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, f = Math.max(0, Math.sin(a)); malla(new THREE.SphereGeometry(0.052, 16, 12), perla, co, Math.cos(a) * 0.5, 1.16 - 0.13 * f, Math.sin(a) * 0.45 + 0.05 * f); }
      }
    }
    if (E.id === 'musculoso') {
      const ci = rasgo(tronco, 'cuerpo'), cuero = liso(hembra ? '#d63d78' : '#3a2430', 0.45, { clearcoat: 0.3 }), oro = new THREE.MeshStandardMaterial({ color: '#ffc845', roughness: 0.22, metalness: 0.9 });
      const b = malla(new THREE.CylinderGeometry(0.585, 0.57, 0.17, 72, 1, true), cuero, ci, 0, 0.5, 0); b.scale.z = 0.88; cuero.side = THREE.DoubleSide;
      const pl = malla(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 48), oro, ci, 0, 0.52, 0.525); pl.rotation.x = Math.PI / 2; pl.scale.x = 1.2;
      const e = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.055 : 0.13, an = i / 10 * Math.PI * 2 + Math.PI / 2; e[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); }
      malla(new THREE.ExtrudeGeometry(e, { depth: 0.02, bevelEnabled: false }), liso(hembra ? '#ffffff' : '#ff5c7a', 0.4), ci, 0, 0.52, 0.55);
      for (const l of [-1, 1]) { const q = malla(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 32), oro, ci, l * 0.36, 0.5, 0.405); q.rotation.set(Math.PI / 2, 0, -l * 0.72); }
      if (hembra) {
        // Top deportivo, cinta en la frente y cola de caballo.
        const to = rasgo(tronco, 'cuerpo'), tela = liso('#ff5f9a', 0.6), g = new THREE.SphereGeometry(1, 80, 18, 0, Math.PI * 2, 0.86, 0.62), p = g.attributes.position!;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = 1 - 0.2 * suave(-0.2, 1, y), v = musculatura(E.musculo, x * 0.6 * a, 0.74 + y * 0.62, z * 0.52 * a); p.setXYZ(i, v[0] * 1.13, v[1], z * 0.52 * a * 1.3); }
        g.computeVertexNormals(); tela.side = THREE.DoubleSide; malla(g, tela, to);
        const ca = rasgo(cabeza, 'cabeza'), b = new THREE.CylinderGeometry(0.79, 0.86, 0.13, 72, 1, true); malla(b, tela, ca, 0, 0.47, 0).scale.z = 0.86;
        const cola = lana(BASE.clone().lerp(OSCURO, 0.45)); for (const r of [-0.95, -0.7, -0.45]) mechon(ca, cola, 0.08, 0.74, -0.12, 0.13, 0.6, -0.1, r, 0.3);
        mono(ca, '#ff5f9a', 0.52, 0.56, 0.47, 0.9, -0.4);
      }
      // Cejas decididas.
      if (especie !== 'rana') for (const l of [-1, 1]) { const q = malla(new THREE.CapsuleGeometry(0.035, 0.17, 8, 14), lana(OSCURO.clone().lerp(c('#1d1518'), 0.45)), cabeza, l * OX, 0.2, frenteCabeza(OX, 0.2) + 0.045); q.rotation.set(0, l * 0.36, Math.PI / 2 + l * 0.3); }
    }
    if (leyenda) {
      if (especie !== 'leon' || hembra) { const co = rasgo(tronco, 'cuerpo', 'cuello'); peludo(co, (x, y, z) => { const a = Math.atan2(z, x), pico = 1 + 0.06 * Math.abs(Math.sin(a * 6)); const baja = z > 0 ? 0.3 * z * z * (1 - 0.6 * Math.abs(x)) : 0.06, r = 0.47 + 0.05 * (1 - y); return musculatura(E.musculo * 0.8, x * r * pico, y * 0.2 + 1.1 - baja, z * (r - 0.02 + baja * 0.32) * pico); }, (_x, y) => ({ color: ORO.clone().lerp(CLARO, 0.5 * suave(0, 0.8, y)), largo: 2 }), 56); }
      // Corona de laurel dorada.
      const la = rasgo(cabeza, 'cabeza'), oro = new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.25, metalness: 0.85 }); la.position.y = 0.42; la.rotation.x = -0.2;
      if (especie === 'rana') { la.position.set(0, 0.56, -0.3); la.scale.setScalar(0.86); }
      for (const l of [-1, 1]) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const a = 0.22 + i * 0.27, h = malla(new THREE.SphereGeometry(0.12, 14, 10), oro, la, l * Math.sin(a) * 0.9, s * 0.06, Math.cos(a) * 0.77); h.scale.set(1, 0.42, 0.22); h.rotation.set(0, l * a, l * s * 0.55); }
      malla(new THREE.OctahedronGeometry(0.1), new THREE.MeshPhysicalMaterial({ color: '#ff4f72', roughness: 0.08, clearcoat: 1, emissive: '#ff2f5c', emissiveIntensity: 0.35 }), la, 0, 0.02, 0.8);
      // Tiara: picos con gemas al centro.
      if (hembra) for (const [a, h] of [[-0.62, 0.2], [-0.32, 0.3], [0, 0.42], [0.32, 0.3], [0.62, 0.2]] as const) {
        const x = Math.sin(a) * 0.88, z = Math.cos(a) * 0.76, pi = malla(new THREE.ConeGeometry(0.075, h, 20), oro, la, x, h / 2 + 0.04, z); pi.scale.z = 0.5;
        malla(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#fff0f7', roughness: 0.05, clearcoat: 1, emissive: '#ff8fc0', emissiveIntensity: 0.4 }), la, x, h + 0.06, z);
      }
      const au = m.aura = new THREE.Group(); raiz.add(au);
      const luz = new THREE.MeshBasicMaterial({ color: hembra ? '#ffb0d4' : '#ffd76a', transparent: true, opacity: 0.85, toneMapped: false });
      for (const [r, y, g] of [[1.12, 0.05, 0.018], [1.26, 0.03, 0.01]] as const) { const a = malla(new THREE.TorusGeometry(r, g, 8, 90), luz, au, 0, y, 0); a.rotation.x = Math.PI / 2; a.castShadow = false; }
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, d = malla(new THREE.OctahedronGeometry(0.035 + (i % 3) * 0.016), luz, au, Math.cos(a) * (1.1 + (i % 2) * 0.12), 0.35 + (i * 0.71) % 2.2, Math.sin(a) * 1.1); d.scale.y = 1.7; d.castShadow = false; d.visible = d.position.z < 0.3; }
    }
  }

  /* ---- Ropa ---- */
  let puesta: T.Object3D[] = [];
  m.vestir = (a) => {
    puesta.forEach((o) => { o.removeFromParent(); liberar(o); }); puesta = [];
    const colgar = (o: T.Object3D | null, padre: T.Object3D) => { if (o) { padre.add(o); puesta.push(o); } };
    for (const id of [a.cabeza, a.cara]) {
      const o = id ? crearPrenda(THREE, id) : null;
      if (o && id === a.cara && especie === 'rana') { o.position.y += OY + 0.04; o.position.z -= 0.13; }
      colgar(o, cabeza);
    }
    for (const id of [a.cuello, a.cuerpo, a.espalda]) if (id) { const o = crearPrenda(THREE, id); if (o) ajustarRopa(THREE, o, E); colgar(o, tronco); }
    rasgos.forEach(({ o, tapa }) => { o.visible = !tapa.some((e) => a[e]); });
    // Mangas, muñequeras y guantes van en cada brazo para moverse con él.
    m.brazos.forEach((b, i) => { for (const id of [a.cuerpo, a.manos]) if (id) colgar(crearEnBrazo(THREE, id, i ? 1 : -1), b); });
  };
  return m;
}

let chapaTex: T.CanvasTexture | null = null;
function texturaChapa(THREE: Three) {
  if (chapaTex) return chapaTex;
  const l = document.createElement('canvas'); l.width = l.height = 64;
  const k = l.getContext('2d')!, g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,120,130,.85)'); g.addColorStop(0.5, 'rgba(255,130,140,.45)'); g.addColorStop(1, 'rgba(255,140,150,0)');
  k.fillStyle = g; k.fillRect(0, 0, 64, 64);
  chapaTex = new THREE.CanvasTexture(l); chapaTex.colorSpace = THREE.SRGBColorSpace;
  return chapaTex;
}

/** Libera geometrías y materiales de un objeto y sus hijos. */
export function liberar(o: T.Object3D) {
  o.traverse((x) => {
    const y = x as T.Mesh & { dispose?: () => void };
    y.geometry?.dispose();
    const mats = y.material ? (Array.isArray(y.material) ? y.material : [y.material]) : [];
    mats.forEach((z) => { const t = (z as T.MeshStandardMaterial).map; if (t && t !== chapaTex) t.dispose(); z.dispose(); });
    if ((x as T.InstancedMesh).isInstancedMesh) (x as T.InstancedMesh).dispose();
  });
}

const PLAYERAS: Record<string, { color: string; franja: string; manga: boolean }> = {
  playera: { color: '#4fb3a5', franja: '#ffffff', manga: true },
  tirantes: { color: '#ff8a4c', franja: '#ffe2c4', manga: false },
  jersey: { color: '#3557c9', franja: '#ffd25e', manga: true },
};
/** Parte de la prenda que va en un brazo (el hombro es el origen y la mano queda en y = -0.55). */
function crearEnBrazo(THREE: Three, id: string, lado: number): T.Group | null {
  const g = new THREE.Group(), tela = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, sheen: 0.6, side: THREE.DoubleSide });
  const pon = (geo: T.BufferGeometry, mat: T.Material, y: number) => { const o = new THREE.Mesh(geo, mat); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const P = PLAYERAS[id];
  if (P?.manga) {
    pon(new THREE.SphereGeometry(0.235, 32, 20, 0, 7, 0, 1.75), tela(P.color), -0.08).scale.set(1, 1.1, 1.05);
    pon(new THREE.CylinderGeometry(0.238, 0.25, 0.16, 36, 1, true), tela(P.color), -0.19); pon(new THREE.CylinderGeometry(0.252, 0.254, 0.045, 36, 1, true), tela(P.franja), -0.265);
    return g;
  }
  if (id === 'munequeras') { pon(new THREE.CylinderGeometry(0.205, 0.205, 0.15, 36, 1, true), tela('#ff5c7a'), -0.4); pon(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 36, 1, true), tela('#ffffff'), -0.4); return g; }
  if (id === 'guantes') {
    const cuero = new THREE.MeshPhysicalMaterial({ color: '#e23b4e', roughness: 0.32, clearcoat: 0.7 });
    pon(new THREE.SphereGeometry(0.25, 36, 26), cuero, -0.56).scale.set(0.95, 1, 1.12); const d = pon(new THREE.SphereGeometry(0.1, 20, 14), cuero, -0.5); d.position.set(-lado * 0.17, -0.5, 0.14); d.scale.y = 1.4;
    pon(new THREE.CylinderGeometry(0.2, 0.215, 0.12, 36), tela('#ffffff'), -0.35); return g;
  }
  return null;
}

export function crearPrenda(THREE: Three, id: string): T.Group | null {
  const g = new THREE.Group();
  const tela = (color: string, rug = 0.85) => new THREE.MeshPhysicalMaterial({ color, roughness: rug, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide });
  const metal = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.95 });
  const pon = (geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0, padre: T.Object3D = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; padre.add(o); return o; };
  const lazo = (color: string, t: number) => {
    const b = new THREE.Group(), mat = tela(color, 0.55);
    for (const l of [-1, 1]) {
      const geo = new THREE.SphereGeometry(1, 28, 20), p = geo.attributes.position!;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = (x + 1) / 2, ab = 0.28 + 0.8 * k; p.setXYZ(i, x * 0.17 + 0.19, p.getY(i) * 0.15 * ab, p.getZ(i) * 0.085 * ab * (1 + 0.25 * Math.sin(p.getY(i) * 7) * k)); }
      geo.computeVertexNormals(); const o = pon(geo, mat, 0, 0, 0, b); if (l < 0) o.rotation.z = Math.PI;
    }
    pon(new THREE.SphereGeometry(0.068, 20, 16), mat, 0, 0, 0.025, b).scale.set(0.9, 1.1, 0.95);
    b.scale.setScalar(t); g.add(b); return b;
  };
  switch (id) {
    case 'lazo': { const b = lazo('#ff6f91', 1.12); b.position.set(0.44, 0.68, 0.36); b.rotation.set(-0.35, 0.35, -0.42); break; }
    case 'pajarita': lazo('#5b6bf0', 0.86).position.set(0, 1.17, 0.62); break;
    case 'banda': {
      const mat = tela('#ff5c7a'), blanco = tela('#ffffff');
      const aro = (alto: number, m: T.Material, r: number) => { const o = pon(new THREE.CylinderGeometry(r, r * 1.035, alto, 72, 1, true), m); o.scale.set(1, 1, 0.86); return o; };
      const b = new THREE.Group(); b.add(aro(0.17, mat, 0.86), aro(0.045, blanco, 0.868)); b.position.y = 0.39; b.rotation.x = -0.12; g.add(b); break;
    }
    case 'gorra': {
      const mat = tela('#3f7bf5'), b = new THREE.Group();
      const copa = pon(new THREE.SphereGeometry(0.74, 48, 24, 0, 7, 0, 1.45), mat, 0, 0, 0, b); copa.scale.set(1, 0.72, 0.94);
      const vis = new THREE.CylinderGeometry(0.62, 0.62, 0.035, 48, 1, false, -1.25, 2.5), p = vis.attributes.position!;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 0.32 * p.getX(i) ** 2);
      vis.computeVertexNormals(); pon(vis, tela('#2c57b8'), 0, 0.04, 0.42, b).rotation.x = 0.44;
      pon(new THREE.SphereGeometry(0.045, 14, 10), mat, 0, 0.53, 0, b);
      const parche = pon(new THREE.CircleGeometry(0.13, 28), tela('#ffffff'), 0, 0.27, 0.665, b); parche.rotation.x = -0.5;
      b.position.set(0, 0.42, 0); b.rotation.set(-0.12, 0.25, 0.05); g.add(b); break;
    }
    case 'gorro': {
      const b = new THREE.Group(), geo = new THREE.SphereGeometry(0.8, 96, 32, 0, 7, 0, 1.5), p = geo.attributes.position!;
      for (let i = 0; i < p.count; i++) { const an = Math.atan2(p.getZ(i), p.getX(i)), r = 1 + 0.018 * Math.sin(an * 36); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
      geo.computeVertexNormals(); pon(geo, tela('#e8505f', 1), 0, 0, 0, b).scale.set(1.02, 0.84, 0.95);
      const d = pon(new THREE.TorusGeometry(0.8, 0.095, 16, 72), tela('#fff3e8', 1), 0, 0.06, 0, b); d.rotation.x = Math.PI / 2; d.scale.set(1.02, 0.95, 1.25);
      for (let i = 0; i < 70; i++) { const u = i / 70 * 2 - 1, an = i * 2.4, r = Math.sqrt(1 - u * u); pon(new THREE.SphereGeometry(0.058, 8, 6), i ? (b.children[2] as T.Mesh).material as T.Material : tela('#fff3e8', 1), Math.cos(an) * r * 0.13, 0.76 + u * 0.13, Math.sin(an) * r * 0.13, b); }
      b.position.y = 0.36; b.rotation.x = -0.14; g.add(b); break;
    }
    case 'lentes': case 'sol': case 'corazones': {
      const [cMarco, cCristal, opaco] = ({ lentes: ['#23232b', '#cfe6ff', 0.22], sol: ['#1b1b22', '#101018', 0.94], corazones: ['#ff4f7d', '#ff86a8', 0.62] } as const)[id];
      const marco = new THREE.MeshPhysicalMaterial({ color: cMarco, roughness: 0.25, clearcoat: 1 }), cristal = new THREE.MeshPhysicalMaterial({ color: cCristal, roughness: 0.05, transparent: true, opacity: opaco, clearcoat: 1, side: THREE.DoubleSide });
      const co = new THREE.Shape(); co.moveTo(0, -0.24); co.bezierCurveTo(-0.44, 0.05, -0.25, 0.4, 0, 0.17); co.bezierCurveTo(0.25, 0.4, 0.44, 0.05, 0, -0.24);
      const borde = new THREE.CatmullRomCurve3(co.getSpacedPoints(60).map((p) => new THREE.Vector3(p.x, p.y, 0)), true);
      for (const l of [-1, 1]) {
        const o = new THREE.Group(); o.position.set(l * 0.37, -0.02, 0.9); o.rotation.y = l * 0.2; g.add(o);
        if (id === 'corazones') { pon(new THREE.TubeGeometry(borde, 80, 0.026, 10, true), marco, 0, 0, 0, o); pon(new THREE.ShapeGeometry(co, 20), cristal, 0, 0, 0, o).castShadow = false; }
        else { const e = id === 'sol' ? 0.86 : 1, a = pon(new THREE.TorusGeometry(0.235, 0.026, 14, 48), marco, 0, 0, 0, o); a.scale.set(1.08, e, 1); const q = pon(new THREE.CircleGeometry(0.235, 40), cristal, 0, 0, 0, o); q.scale.set(1.08, e, 1); q.castShadow = false; }
        const v = pon(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 10), marco, l * 0.8, 0.03, 0.52); v.rotation.set(Math.PI / 2, 0, l * 0.42);
      }
      const p = pon(new THREE.TorusGeometry(0.12, 0.022, 10, 24, Math.PI), marco, 0, -0.03, 0.94); p.scale.y = 0.6; break;
    }
    case 'flor': {
      const b = new THREE.Group(), petalo = tela('#ff9fc0', 0.6);
      for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2, q = pon(new THREE.SphereGeometry(0.11, 20, 14), petalo, Math.cos(an) * 0.135, Math.sin(an) * 0.135, 0, b); q.scale.set(1.15, 0.8, 0.45); q.rotation.z = an; }
      pon(new THREE.SphereGeometry(0.082, 20, 14), tela('#ffcf4d', 0.7), 0, 0, 0.045, b).scale.z = 0.7;
      for (const l of [-1, 1]) { const h = pon(new THREE.SphereGeometry(0.11, 18, 12), tela('#5fae5a', 0.7), l * 0.2, -0.13, -0.03, b); h.scale.set(1.2, 0.55, 0.3); h.rotation.z = -l * 0.5; }
      b.position.set(0.46, 0.68, 0.38); b.rotation.set(-0.5, 0.45, 0); g.add(b); break;
    }
    case 'fiesta': {
      const b = new THREE.Group(), colores = ['#ff5c8a', '#ffd25e', '#4fc3c7'];
      for (let i = 0; i < 6; i++) { const r = 0.31 * (1 - i / 6), r2 = 0.31 * (1 - (i + 1) / 6); pon(new THREE.CylinderGeometry(Math.max(0.004, r2), r, 0.115, 48, 1, true), tela(colores[i % 3]!, 0.6), 0, i * 0.115, 0, b); }
      for (let i = 0; i < 26; i++) { const u = i / 26 * 2 - 1, an = i * 2.4, r = Math.sqrt(1 - u * u); pon(new THREE.SphereGeometry(0.035, 8, 6), tela('#ffffff', 1), Math.cos(an) * r * 0.07, 0.67 + u * 0.07, Math.sin(an) * r * 0.07, b); }
      b.position.set(-0.12, 0.76, 0.06); b.rotation.set(-0.06, 0, 0.16); g.add(b); break;
    }
    case 'panuelo': {
      const mat = tela('#e5484d', 0.8), v = pon(new THREE.TorusGeometry(0.44, 0.075, 16, 64), mat, 0, 1.2, 0.04); v.rotation.x = Math.PI / 2 + 0.1; v.scale.set(1.05, 1, 1.2);
      const geo = new THREE.PlaneGeometry(1, 1, 24, 16), p = geo.attributes.position!;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, k = 0.5 - p.getY(i), w = 0.44 * (1 - k); p.setXYZ(i, u * w, 1.2 - k * 0.5 - 0.03 * u * u * (1 - k), 0.5 + 0.2 * Math.sin(Math.min(1, k * 1.2) * 1.4) - 0.24 * (u * w) ** 2 * 3); }
      geo.computeVertexNormals(); pon(geo, mat);
      for (const [x, y, z] of [[0, 1.02, 0.665], [-0.15, 1.1, 0.605], [0.15, 1.1, 0.605], [0, 0.88, 0.71]] as const) pon(new THREE.SphereGeometry(0.026, 12, 8), tela('#ffffff'), x, y, z).scale.z = 0.4;
      break;
    }
    case 'playera': case 'tirantes': case 'jersey': {
      const { color, franja } = PLAYERAS[id]!, geo = new THREE.SphereGeometry(1, 80, 60, 0, Math.PI * 2, 0.25, 1.75), p = geo.attributes.position!, col = new Float32Array(p.count * 3), a = new THREE.Color(color), b = new THREE.Color(franja);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.2 * suave(-0.2, 1, y);
        const raya = id === 'jersey' ? Math.max(1 - suave(0.045, 0.06, Math.abs(y - 0.12)), 1 - suave(0.045, 0.06, Math.abs(y + 0.06))) : id === 'tirantes' ? 1 - suave(0.06, 0.08, Math.abs(Math.abs(x) - 0.72)) : 0;
        a.clone().lerp(b, Math.max(raya, 1 - suave(-0.21, -0.19, y))).toArray(col, i * 3);
        p.setXYZ(i, x * (0.6 * k + 0.105), 0.74 + y * 0.68, z * (0.52 * k + 0.105));
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
      const m = tela('#ffffff'); m.vertexColors = true; pon(geo, m);
      if (id === 'playera') { const e = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.055 : 0.125, an = i / 10 * Math.PI * 2 + Math.PI / 2; e[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); } const o = pon(new THREE.ExtrudeGeometry(e, { depth: 0.012, bevelEnabled: false }), tela('#ffd25e'), 0, 0.84, 0.625); o.rotation.x = -0.1; }
      break;
    }
    case 'munequeras': case 'guantes': for (const l of [-1, 1]) { const o = crearEnBrazo(THREE, id, l)!; o.position.x = l * 0.3; g.add(o); } break;
    case 'mochila': {
      const mat = tela('#f2a13b', 0.7), oscuro = tela('#8a5525', 0.7);
      const caja = pon(new THREE.CapsuleGeometry(0.33, 0.24, 14, 40), mat, 0, 0.92, -0.72); caja.scale.set(1.05, 1, 0.62);
      const bol = pon(new THREE.CapsuleGeometry(0.17, 0.16, 10, 28), oscuro, 0, 0.8, -0.93); bol.rotation.z = Math.PI / 2; bol.scale.set(1, 1, 0.45);
      pon(new THREE.TorusGeometry(0.09, 0.022, 10, 28, Math.PI), oscuro, 0, 1.38, -0.72);
      for (const l of [-1, 1]) { const curva = new THREE.CatmullRomCurve3([[0.24, 1.18, -0.5], [0.3, 1.24, 0], [0.31, 1.1, 0.44], [0.36, 0.82, 0.58], [0.5, 0.56, 0.42], [0.62, 0.55, 0], [0.4, 0.62, -0.55]].map(([x, y, z]) => new THREE.Vector3(l * x!, y, z))); pon(new THREE.TubeGeometry(curva, 60, 0.045, 12), mat); }
      break;
    }
    case 'alas': {
      const pluma = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.6, sheen: 1, sheenColor: new THREE.Color('#cfe0ff'), side: THREE.DoubleSide });
      for (const l of [-1, 1]) { const ala = new THREE.Group(); ala.position.set(l * 0.2, 1.02, -0.52); ala.rotation.set(0, l * 0.35, 0); g.add(ala);
        for (let f = 0; f < 3; f++) for (let i = 0; i < 7 - f; i++) { const an = 0.95 - i * 0.27 + f * 0.05, t = (0.62 - f * 0.17) * (1 - i * 0.055), q = pon(new THREE.SphereGeometry(1, 18, 12), pluma, 0, 0, f * 0.035, ala); q.scale.set(t, 0.085, 0.022); q.position.set(l * Math.cos(an) * t * 1.02, Math.sin(an) * t * 1.02, f * 0.035); q.rotation.z = l * an; } }
      break;
    }
    case 'audifonos': {
      const mat = new THREE.MeshPhysicalMaterial({ color: '#f4f4f8', roughness: 0.3, clearcoat: 0.8 }), cojin = tela('#ff6f91');
      const a = pon(new THREE.TorusGeometry(0.98, 0.05, 16, 64, Math.PI), mat, 0, -0.02, 0); a.scale.y = 0.95;
      for (const l of [-1, 1]) { const o = pon(new THREE.CylinderGeometry(0.23, 0.25, 0.13, 40), mat, l * 1.0, -0.06, 0); o.rotation.z = Math.PI / 2; const q = pon(new THREE.TorusGeometry(0.17, 0.07, 14, 36), cojin, l * 0.93, -0.06, 0); q.rotation.y = Math.PI / 2; }
      break;
    }
    case 'corona': {
      const oro = metal('#ffc845'), b = new THREE.Group(), geo = new THREE.CylinderGeometry(0.36, 0.32, 0.3, 80, 6, true), p = geo.attributes.position!;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), an = Math.atan2(p.getZ(i), p.getX(i)); if (y > -0.05) p.setY(i, y - 0.17 * ((y + 0.05) / 0.2) * (0.5 - 0.5 * Math.cos(an * 6))); }
      geo.computeVertexNormals(); oro.side = THREE.DoubleSide; pon(geo, oro, 0, 0, 0, b);
      const q = pon(new THREE.TorusGeometry(0.325, 0.028, 12, 60), oro, 0, -0.14, 0, b); q.rotation.x = Math.PI / 2;
      const gemas = ['#ff4f72', '#47c4ff', '#7be07a'];
      for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2; pon(new THREE.SphereGeometry(0.04, 14, 10), oro, Math.cos(an) * 0.36, 0.17, Math.sin(an) * 0.36, b); const an2 = an + Math.PI / 6; pon(new THREE.OctahedronGeometry(0.045), new THREE.MeshPhysicalMaterial({ color: gemas[i % 3], roughness: 0.08, clearcoat: 1 }), Math.cos(an2) * 0.335, -0.05, Math.sin(an2) * 0.335, b); }
      b.position.set(0, 0.96, 0.02); b.rotation.set(-0.06, 0.2, 0.06); g.add(b); break;
    }
    case 'bufanda': {
      const mat = tela('#f0a63a', 1), v = pon(new THREE.TorusGeometry(0.46, 0.135, 20, 64), mat, 0, 1.24, 0.05); v.rotation.x = Math.PI / 2 + 0.1; v.scale.set(1.08, 1, 0.95);
      const cae = pon(new THREE.CapsuleGeometry(0.1, 0.42, 8, 20), mat, 0.24, 0.92, 0.57); cae.scale.set(1.15, 1, 0.45); cae.rotation.set(-0.12, 0, 0.12);
      for (let i = 0; i < 3; i++) { const r = pon(new THREE.CapsuleGeometry(0.104, 0.02, 6, 20), tela('#fff3e0', 1), 0.225 + i * 0.012, 0.98 - i * 0.11, 0.572); r.scale.set(1.16, 0.32, 0.47); }
      break;
    }
    case 'medalla': {
      const cinta = tela('#4a6cf0', 0.6), oro = metal('#ffc845');
      for (const l of [-1, 1]) { const t = pon(new THREE.BoxGeometry(0.075, 0.5, 0.015), cinta, l * 0.13, 1.04, 0.565); t.rotation.set(-0.12, 0, l * -0.5); }
      const d = pon(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 48), oro, 0, 0.78, 0.66); d.rotation.x = Math.PI / 2 - 0.05;
      const f = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.04 : 0.095, an = i / 10 * Math.PI * 2 + Math.PI / 2; f[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); }
      pon(new THREE.ExtrudeGeometry(f, { depth: 0.015, bevelEnabled: false }), metal('#fff0b8'), 0, 0.78, 0.678); break;
    }
    case 'capa': {
      const geo = new THREE.PlaneGeometry(1, 1, 40, 30), p = geo.attributes.position!;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = 0.5 - p.getY(i), a = 0.44 + v * 0.72, an = u * (1.45 - v * 0.2); p.setXYZ(i, Math.sin(an) * a * 1.05, 1.27 - v * 1.02, -Math.cos(an) * a - v * 0.1 + Math.sin(u * 11) * 0.045 * v); }
      geo.computeVertexNormals(); pon(geo, tela('#d43a55', 0.7));
      const n = pon(new THREE.TorusGeometry(0.43, 0.045, 12, 48), tela('#ffc845', 0.5), 0, 1.25, 0.04); n.rotation.x = Math.PI / 2 + 0.08; break;
    }
    default: return null;
  }
  return g;
}
