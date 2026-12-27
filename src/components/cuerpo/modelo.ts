/** Figura 3D del socio: piel, ropa deportiva, ojos y cabello sobre el cuerpo que arma `figura.ts`, con sus cintas de medida. */
import type * as T from 'three';
import type { Three } from '@/components/mascota/modelo';
import { EJE, leer, type Datos, type Figura, type Medidas, type Persona, type Zona } from './figura';

export type { Medidas, Zona } from './figura';
export interface DatosCuerpo { sexo?: 'F' | 'M' | null; peso?: number | null; estatura?: number | null; grasa?: number | null; musculo?: number | null; edad?: number | null }

const entre = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** Grasa corporal medida o, si no hay, la que se estima con el IMC (fórmula de Deurenberg para adultos). */
export function grasaDe(d: DatosCuerpo): { valor: number; medida: boolean } | null {
  if (d.grasa) return { valor: d.grasa, medida: true };
  if (!d.peso || !d.estatura) return null;
  const h = d.sexo === 'M' ? 1 : d.sexo === 'F' ? 0 : 0.5;
  return { valor: Math.max(5, Math.min(55, 1.2 * (d.peso / d.estatura ** 2) + 0.23 * (d.edad ?? 30) - 10.8 * h - 5.4)), medida: false };
}
export function personaDe(d: DatosCuerpo, medidas?: Medidas): Persona {
  const s = d.sexo === 'F' ? 1 : d.sexo === 'M' ? 0 : 0.5, g = grasaDe(d)?.valor;
  // Masa libre de grasa entre estatura²: la medida usual de cuánto músculo hay para esa estatura.
  // Con más grasa también sube la masa magra sin ser músculo visible, por eso se descuenta una parte.
  const libre = g !== undefined && d.peso && d.estatura ? (d.peso * (1 - g / 100)) / d.estatura ** 2 - 0.22 * Math.max(0, g - 18 - 8 * s) : 0;
  return { s, m: libre ? Math.min(0.75, entre(libre, 15.5 - 2.5 * s, 23.5 - 4 * s)) : 0.5, peso: d.peso, estatura: d.estatura, grasa: g, medidas };
}

let carga: Promise<Datos> | null = null;
export function cargarFigura(): Promise<Datos> {
  carga ??= (async () => {
    const r = await fetch(`${import.meta.env.BASE_URL || '/'}models/cuerpo/cuerpo.bin`.replace(/\/{2,}/g, '/'));
    if (!r.ok || !r.body) throw new Error(`Modelo no disponible (${r.status})`);
    return leer(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  })().catch((e) => { carga = null; throw e; });
  return carga;
}

// Zonas de ropa, cabello y rostro, en las coordenadas de la postura original: así siguen al cuerpo sin importar su forma.
const ZONAS_GLSL = `
varying vec3 vR; varying float vY; uniform float uS; uniform float uBanda; uniform vec3 uLuz;
float manga(vec3 r) { vec2 d = vec2(abs(r.x) - ${EJE.x}, r.y - ${EJE.y}); float a = dot(d, vec2(${EJE.dx}, ${EJE.dy})), l = abs(d.x * ${EJE.dy} - d.y * ${EJE.dx}); return (l < 1.0 && abs(r.x) > 1.5) || a > 2.4 && abs(r.x) > 2.2 ? mix(0.85, 0.3, uS) - a : 9.0; }
float playera(vec3 r) { float baja = mix(mix(0.62, 0.9, uS), mix(0.95, 1.45, uS), smoothstep(-0.35, 0.9, r.z)); float cuello = (length(vec2(r.x / mix(0.86, 1.02, uS), (r.y - 6.1) / baja)) - 1.0) * 0.8; return min(min(min(manga(r), r.y > 4.4 ? cuello : 9.0), r.y - 0.8), 6.4 - r.y); }
float pantalon(vec3 r) { return abs(r.x) > 2.9 ? -1.0 : min(1.15 - r.y, r.y + mix(2.7, 1.9, uS)); }
float pelo(vec3 r) { float f = r.z > 0.5 ? mix(7.42, 8.02 + 0.13 * smoothstep(0.15, 0.5, abs(r.x)), smoothstep(0.5, 1.12, r.z)) : mix(6.72, 7.42, smoothstep(-0.25, 0.5, r.z)); return r.y - f - 0.16 * smoothstep(0.35, 0.7, abs(r.x)) * step(0.7, r.z); }
float grano(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
vec3 rayo(vec3 c) { float b = exp(-abs(vY - uBanda) * 60.0), cola = exp(-max(0.0, vY - uBanda) * 9.0) * step(uBanda, vY); float w = fwidth(vY * 70.0), red = 1.0 - smoothstep(0.06, 0.06 + w, abs(fract(vY * 70.0) - 0.5)); return c + uLuz * (b * 0.85 + cola * (0.1 + red * 0.28)); }`;
const SUAVE = (x: number, a: number, b: number) => { const t = entre(x, a, b); return t * t * (3 - 2 * t); };
const pelo = (x: number, y: number, z: number) => y - (z > 0.5 ? 7.42 + (0.6 + 0.13 * SUAVE(Math.abs(x), 0.15, 0.5)) * SUAVE(z, 0.5, 1.12) : 6.72 + 0.7 * SUAVE(z, -0.25, 0.5)) - (z > 0.7 ? 0.16 * SUAVE(Math.abs(x), 0.35, 0.7) : 0);

export interface Cuerpo { grupo: T.Group; poner: (f: Figura, s: number, quieto: boolean) => void; mover: (t: number, dt: number) => boolean; /** Pasa el rayo de luz de la cabeza a los pies. */ escanear: () => void; alturas: Partial<Record<Zona, number>> }

export function crearCuerpo(THREE: Three, D: Datos, primario: string, acento: string): Cuerpo {
  const grupo = new THREE.Group(), claro = new THREE.Color(acento).lerp(new THREE.Color('#ffffff'), 0.35), n = D.reposo.length / 3;
  const u = { uS: { value: 0 }, uBanda: { value: 9 }, uLuz: { value: claro }, uAire: { value: 0 }, uTela: { value: new THREE.Color(primario) }, uCorto: { value: new THREE.Color(primario).lerp(new THREE.Color('#14141c'), 0.82) }, uVivo: { value: new THREE.Color(acento) } };
  const material = (o: T.MeshPhysicalMaterialParameters, color: string, extra = '') => {
    const m = new THREE.MeshPhysicalMaterial(o);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 reposo; varying vec3 vR; varying float vY; uniform float uAire;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = reposo; transformed += objectNormal * uAire * exp(-pow((reposo.y - 4.1) * 0.8, 2.0)) * smoothstep(2.2, 1.2, abs(reposo.x)); vY = transformed.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${ZONAS_GLSL}\nuniform vec3 uTela; uniform vec3 uCorto; uniform vec3 uVivo;`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${extra}`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = rayo(gl_FragColor.rgb);');
    };
    m.customProgramCacheKey = () => color.length + extra;
    return m;
  };
  const piel = material({ color: '#d6a283', roughness: 0.56, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffc4a8') }, `
    if (max(playera(vR), pantalon(vR)) > 0.14) discard;
    float cabello = smoothstep(-0.05, 0.06, pelo(vR) + (grano(vec2(atan(vR.x, vR.z) * 110.0, 1.0)) - 0.5) * 0.055), x = abs(vR.x);
    vec3 oscuro = vec3(0.028, 0.017, 0.012) * (0.75 + 0.9 * grano(vec2(atan(vR.x, vR.z + 0.3) * 90.0, vR.y * 1.5)));
    float ceja = smoothstep(0.055, 0.02, abs(vR.y - 7.43 - 0.09 * sin(x * 5.2 - 0.4))) * smoothstep(0.1, 0.17, x) * smoothstep(0.62, 0.45, x) * step(1.0, vR.z);
    float labio = smoothstep(0.13, 0.06, abs(vR.y - 6.76)) * smoothstep(0.3, 0.2, x) * step(1.42, vR.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.13, 0.10), labio * 0.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, oscuro, max(cabello, ceja * 0.8));`, 'if (pelo(vR) > 0.0) roughnessFactor = 0.72;');
  const tela = material({ color: '#ffffff', roughness: 0.72, sheen: 0.7, sheenRoughness: 0.4, side: THREE.DoubleSide }, `
    float arriba = playera(vR), abajo = pantalon(vR); if (max(arriba, abajo) < 0.0) discard;
    bool esPlayera = arriba > 0.0; float orilla = esPlayera ? arriba : min(abajo, 9.0), costado = smoothstep(0.16, 0.13, abs(vR.z - 0.12)) * step(0.9, abs(vR.x));
    diffuseColor.rgb = esPlayera ? uTela : mix(uCorto, uVivo, costado);
    diffuseColor.rgb = mix(uVivo, diffuseColor.rgb, esPlayera ? smoothstep(0.07, 0.085, orilla) : 1.0);`);
  const ojo = material({ color: '#efe9e4', roughness: 0.16, clearcoat: 1 }, `
    float r = length(vec2(abs(vR.x) - 0.315, vR.y - 7.285)); if (vR.z > 1.2) diffuseColor.rgb = mix(mix(vec3(0.004), vec3(0.09, 0.04, 0.018), smoothstep(0.026, 0.032, r)), diffuseColor.rgb, smoothstep(0.066, 0.076, r));`);

  const reposo = new THREE.BufferAttribute(D.reposo, 3);
  const partes = (['cuerpo', 'malla', 'ojos'] as const).map((id) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('reposo', reposo); g.setIndex(new THREE.BufferAttribute(D.indices[id], 1));
    const o = new THREE.Mesh(g, { cuerpo: piel, malla: tela, ojos: ojo }[id]); o.frustumCulled = false; o.castShadow = id === 'cuerpo'; o.receiveShadow = true; grupo.add(o);
    return { id, g, de: new Float32Array(n * 3), a: new Float32Array(n * 3) };
  });
  // Chongo: solo en la figura de mujer, sujeto a la parte de atrás de la cabeza.
  const nuca = (() => { let c = 0, d = 1e9; for (const j of D.indices.cuerpo) { const e = Math.abs(D.reposo[j * 3]!) + Math.abs(D.reposo[j * 3 + 1]! - 7.95) + (D.reposo[j * 3 + 2]! > 0 ? 9 : 0); if (e < d) { d = e; c = j; } } return c; })();
  const chongo = new THREE.Mesh(new THREE.SphereGeometry(0.043, 32, 24), new THREE.MeshStandardMaterial({ color: '#2a1c15', roughness: 0.7 })); chongo.scale.set(1.05, 1, 0.9); chongo.castShadow = true;
  const liga = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 10, 28), new THREE.MeshStandardMaterial({ color: acento, roughness: 0.6 })); grupo.add(chongo, liga);

  const cintas = new THREE.Group(), matCinta = new THREE.MeshBasicMaterial({ color: claro, transparent: true, opacity: 0 }); grupo.add(cintas);
  const alturas: Cuerpo['alturas'] = {};
  let avance = 1, pendiente: Figura | null = null, rayo = 9, hay = false;
  const pintar = (k: number) => partes.forEach(({ g, de, a }) => {
    const p = g.getAttribute('position').array as Float32Array; for (let j = 0; j < p.length; j++) p[j] = de[j]! + (a[j]! - de[j]!) * k;
    g.getAttribute('position').needsUpdate = true; g.computeVertexNormals();
    if (g === partes[0]!.g) { chongo.position.set(0, p[nuca * 3 + 1]! + 0.03, p[nuca * 3 + 2]! - 0.032); liga.position.set(0, p[nuca * 3 + 1]! + 0.018, p[nuca * 3 + 2]! - 0.006); }
  });
  const ponerCintas = (f: Figura) => {
    for (const c of [...cintas.children] as T.Mesh[]) { c.geometry.dispose(); c.removeFromParent(); }
    for (const [z, pts] of Object.entries(f.cintas) as [Zona, number[][]][]) {
      const c = new THREE.Vector3(); pts.forEach((q) => c.add(new THREE.Vector3(...(q as [number, number, number])))); c.divideScalar(pts.length); alturas[z] = c.y;
      const linea = pts.map((q) => { const v = new THREE.Vector3(...(q as [number, number, number])), d = v.clone().sub(c); return v.add(d.multiplyScalar((z === 'brazo' ? 0.005 : z === 'pierna' ? 0.022 : 0.018) / d.length())); });
      // La envolvente trae tramos largos: se reparte en pasos iguales para que el tubo salga parejo.
      const curva = new THREE.CurvePath<T.Vector3>(); linea.forEach((v, i) => curva.add(new THREE.LineCurve3(v, linea[(i + 1) % linea.length]!)));
      cintas.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curva.getSpacedPoints(48).slice(0, -1), true), 120, 0.0032, 8, true), matCinta));
    }
  };
  return {
    grupo, alturas,
    poner(f, s, quieto) {
      u.uS.value = s; chongo.visible = liga.visible = s > 0.75;
      for (const q of partes) {
        q.de.set(hay ? (q.g.getAttribute('position').array as Float32Array) : f.pos); q.a.set(f.pos);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.a, 3)); g.setIndex(q.g.index); g.computeVertexNormals();
        const N = g.getAttribute('normal').array as Float32Array, R = D.reposo;
        // La tela va un poco separada de la piel y el pantalón corto cae más suelto; el cabello da volumen a la cabeza.
        for (let j = 0; j < n * 3; j += 3) {
          const x = R[j]!, y = R[j + 1]!, z = R[j + 2]!, k = q.id === 'malla' ? (y > 0.95 ? 0.0065 + 0.004 * SUAVE(y, 2, 0.9) : 0.006 + 0.014 * (1 - s * 0.7) * SUAVE(-y, 0.2, 2.4)) : q.id === 'cuerpo' && y > 6.6 ? (0.009 + 0.006 * SUAVE(y, 7.4, 8.4)) * SUAVE(pelo(x, y, z), -0.02, 0.16) : 0;
          if (k) for (let e = 0; e < 3; e++) q.a[j + e]! += N[j + e]! * k;
        }
        if (!hay) q.de.set(q.a);
      }
      const salta = quieto || !hay; hay = true; avance = salta ? 1 : 0; pendiente = f; pintar(avance); matCinta.opacity = 0;
      if (salta) { ponerCintas(f); pendiente = null; matCinta.opacity = quieto ? 0.95 : 0; }
    },
    escanear() { rayo = 1.95; },
    mover(t, dt) {
      if (avance < 1) { avance = Math.min(1, avance + dt / 1.1); pintar(SUAVE(avance, 0, 1)); if (avance === 1 && pendiente) { ponerCintas(pendiente); pendiente = null; } }
      else if (matCinta.opacity < 0.95) matCinta.opacity = Math.min(0.95, matCinta.opacity + dt * 1.6);
      u.uAire.value = 0.0035 * (1 + Math.sin(t * 1.7));
      if (rayo > -0.6) { rayo -= dt * 0.75; u.uBanda.value = rayo; } else u.uBanda.value = 9;
      return avance < 1;
    },
  };
}
