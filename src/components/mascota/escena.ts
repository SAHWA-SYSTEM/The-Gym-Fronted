/** Escenario 3D de la mascota: luces, plataforma, decorado, animaciones y fotos fijas para las miniaturas. */
import type * as T from 'three';
import { ESCENARIOS, especieDe, type Atuendo, type Genero } from './catalogo';
import { crearMascota, crearPrenda, liberar, type Modelo, type Three } from './modelo';
import type { Gesto } from './sonidos';

export type Animo = 'feliz' | 'triste';
export interface OpcionesEscena { tipo: string; genero?: Genero; etapa: number; ropa: Atuendo; escenario: string; animo: Animo; acento: string; primario: string; ligero: boolean; quieto: boolean }
export interface EscenaMascota {
  poner: (o: Partial<Pick<OpcionesEscena, 'tipo' | 'genero' | 'etapa' | 'ropa' | 'escenario' | 'animo'>>) => void;
  gesto: (g: Gesto) => void; destruir: () => void;
}
export const hayWebGL = () => {
  if (typeof WebGL2RenderingContext === 'undefined') return false;
  try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; }
};
export const cargar = () => Promise.all([import('three'), import('three/examples/jsm/environments/RoomEnvironment.js')]);

export function base(THREE: Three, Sala: typeof import('three/examples/jsm/environments/RoomEnvironment.js').RoomEnvironment, r: T.WebGLRenderer, acento: string, sombra: number) {
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene(), pm = new THREE.PMREMGenerator(r), sala = new Sala(), ent = pm.fromScene(sala, 0.05);
  escena.environment = ent.texture; escena.environmentIntensity = 0.55; pm.dispose(); sala.dispose();
  const cielo = new THREE.HemisphereLight(0xfff4ea, 0x6a5a86, 0.9);
  const clave = new THREE.DirectionalLight(0xfff1df, 2.5); clave.position.set(2.4, 4.6, 3.6); clave.castShadow = true;
  clave.shadow.mapSize.setScalar(sombra); clave.shadow.radius = 5; clave.shadow.bias = -0.0008; clave.shadow.normalBias = 0.03;
  Object.assign(clave.shadow.camera, { left: -2.2, right: 2.2, top: 3.2, bottom: -1.2, near: 1, far: 12 });
  const contra = new THREE.DirectionalLight(new THREE.Color(acento), 2.4); contra.position.set(-2.6, 2.6, -2.8);
  const relleno = new THREE.DirectionalLight(0xcfd8ff, 0.5); relleno.position.set(-3, 1.4, 3);
  escena.add(cielo, clave, contra, relleno);
  return { escena, soltar: () => { ent.dispose(); clave.shadow.map?.dispose(); } };
}

/** Estrella de cinco puntas; `r` = radio interior. */
function destelloForma(THREE: Three, r: number) { const f = new THREE.Shape(); for (let i = 0; i < 10; i++) { const k = i % 2 ? r : 1, a = i / 10 * Math.PI * 2; f[i ? 'lineTo' : 'moveTo'](Math.sin(a) * k, Math.cos(a) * k); } return f; }

type Movil = { o: T.Object3D; mover: (t: number) => void };
function decorado(THREE: Three, id: string, acento: string, primario: string): { grupo: T.Group; moviles: Movil[] } {
  const grupo = new THREE.Group(), moviles: Movil[] = [];
  const mat = (c: string, x: T.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.6, ...x });
  const pon = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, padre: T.Object3D = grupo) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; padre.add(o); return o; };
  const destello = () => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 0.28 : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }); };
  const estrellas = (n: number, colores: string[]) => { for (let i = 0; i < n; i++) {
    const l = i % 2 ? 1 : -1, o = pon(destello(), mat(colores[i % colores.length]!, { emissive: colores[i % colores.length], emissiveIntensity: 0.45 }), l * (1.15 + (i * 0.37) % 0.6), 0.75 + (i * 0.61) % 2.0, -0.5 - (i * 0.23) % 0.6), e = 0.045 + (i % 3) * 0.022;
    o.castShadow = false; moviles.push({ o, mover: (t) => { o.scale.setScalar(e * (1 + 0.25 * Math.sin(t * 1.7 + i * 2))); o.rotation.z = Math.sin(t * 0.6 + i) * 0.3; } });
  } };
  if (id === 'gimnasio') {
    const hierro = mat('#3a3d4a', { roughness: 0.38, metalness: 0.5 }), cromo = mat('#d5d9e2', { roughness: 0.2, metalness: 0.95 }), color = mat(primario);
    const m = new THREE.Group(); m.position.set(-1.12, 0.21, 0.42); m.rotation.y = 0.7; grupo.add(m);
    pon(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 20), cromo, 0, 0, 0, m).rotation.z = Math.PI / 2;
    for (const l of [-1, 1]) { pon(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 6), hierro, l * 0.24, 0, 0, m).rotation.z = Math.PI / 2; pon(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 6), color, l * 0.33, 0, 0, m).rotation.z = Math.PI / 2; }
    const k = new THREE.Group(); k.position.set(1.16, 0.25, 0.3); grupo.add(k);
    pon(new THREE.SphereGeometry(0.24, 32, 24), color, 0, 0, 0, k); pon(new THREE.TorusGeometry(0.14, 0.035, 14, 32), hierro, 0, 0.27, 0, k);
    for (const [x, r] of [[-1.25, 0.42], [1.3, 0.36]] as const) { const d = pon(new THREE.TorusGeometry(r, 0.13, 20, 48), hierro, x, r + 0.12, -0.75); d.rotation.set(-0.2, 0, 0); pon(new THREE.TorusGeometry(r * 0.72, 0.03, 10, 40), color, x, r + 0.12, -0.63).rotation.x = -0.2; }
    estrellas(4, [acento]);
  } else if (id === 'luna') {
    const l = new THREE.Shape(); l.absarc(0, 0, 0.46, 0.9, 5.4, false); l.absarc(0.24, 0, 0.36, 4.98, 1.3, true);
    const o = pon(new THREE.ExtrudeGeometry(l, { depth: 0.12, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 6, curveSegments: 40 }), mat('#ffe3a3', { emissive: '#ffcf70', emissiveIntensity: 0.55 }), 1.12, 2.35, -0.8); o.castShadow = false;
    moviles.push({ o, mover: (t) => { o.position.y = 2.35 + Math.sin(t * 0.8) * 0.06; o.rotation.z = 0.35 + Math.sin(t * 0.5) * 0.06; } });
    estrellas(12, ['#ffe9b8', '#ffffff', acento]);
  } else if (id === 'parque') {
    const tronco = mat('#8f6545'), hoja = [mat('#6fbf62'), mat('#58a854')];
    for (const [x, z, e] of [[-1.35, -0.7, 1], [1.4, -0.85, 1.2]] as const) { const a = new THREE.Group(); a.position.set(x, 0, z); a.scale.setScalar(e); grupo.add(a); pon(new THREE.CylinderGeometry(0.07, 0.1, 0.6, 14), tronco, 0, 0.3, 0, a); [[0, 0.95, 0.36], [-0.2, 0.75, 0.26], [0.22, 0.78, 0.27]].forEach(([X, Y, R], i) => pon(new THREE.IcosahedronGeometry(R, 3), hoja[i % 2]!, X, Y, 0, a)); moviles.push({ o: a, mover: (t) => { a.rotation.z = Math.sin(t * 0.8 + x) * 0.025; } }); }
    for (let i = 0; i < 9; i++) { const an = 0.4 + i * 0.68, r = 1.28, f = new THREE.Group(); f.position.set(Math.cos(an) * r, 0.03, Math.sin(an) * r); grupo.add(f); pon(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), hoja[1]!, 0, 0.08, 0, f); const c = mat(['#ffffff', '#ffd166', '#ff9bb3'][i % 3]!); for (let q = 0; q < 5; q++) pon(new THREE.SphereGeometry(0.032, 10, 8), c, Math.cos(q * 1.257) * 0.042, 0.17, Math.sin(q * 1.257) * 0.042, f); pon(new THREE.SphereGeometry(0.025, 10, 8), mat('#f5a623'), 0, 0.185, 0, f); }
    for (const [x, y] of [[-0.95, 2.5], [1.0, 2.65]] as const) { const n = new THREE.Group(); n.position.set(x, y, -1.1); grupo.add(n); [[0, 0, 0.2], [-0.2, -0.04, 0.14], [0.21, -0.03, 0.15]].forEach(([X, Y, R]) => { pon(new THREE.SphereGeometry(R, 24, 18), mat('#ffffff', { roughness: 1 }), X, Y, 0, n).castShadow = false; }); moviles.push({ o: n, mover: (t) => { n.position.x = x + Math.sin(t * 0.25 + x) * 0.2; } }); }
  } else if (id === 'nieve') {
    const verde = mat('#3f8f6e'), nieve = mat('#ffffff', { roughness: 0.9 });
    for (const [x, z, e] of [[-1.3, -0.75, 1], [1.38, -0.8, 1.2]] as const) { const a = new THREE.Group(); a.position.set(x, 0, z); a.scale.setScalar(e); grupo.add(a); for (let i = 0; i < 3; i++) { pon(new THREE.ConeGeometry(0.36 - i * 0.09, 0.42, 28), verde, 0, 0.35 + i * 0.27, 0, a); pon(new THREE.ConeGeometry(0.22 - i * 0.055, 0.2, 28), nieve, 0, 0.47 + i * 0.27, 0, a); } }
    const g = new THREE.SphereGeometry(0.024, 8, 6);
    for (let i = 0; i < 34; i++) { const o = pon(g, nieve, -1.6 + (i * 0.377) % 3.2, 0, -1.2 + (i * 0.71) % 2.2), v = 0.24 + (i % 5) * 0.05, x0 = o.position.x; o.castShadow = false; moviles.push({ o, mover: (t) => { o.position.y = 3.1 - ((t * v + i * 0.31) % 3.1); o.position.x = x0 + Math.sin(t * 0.7 + i) * 0.1; } }); }
  } else if (id === 'playa') {
    const tronco = mat('#a87a4c'), hoja = mat('#4fa95a', { side: THREE.DoubleSide }), lona = [mat('#ff6b6b'), mat('#ffffff'), mat('#ffd25e')];
    const palma = new THREE.Group(); palma.position.set(-1.3, 0, -0.7); grupo.add(palma);
    for (let i = 0; i < 9; i++) pon(new THREE.CylinderGeometry(0.075, 0.095, 0.26, 16), tronco, Math.sin(i * 0.12) * 0.22, 0.12 + i * 0.23, 0, palma).rotation.z = -i * 0.03;
    const copa = new THREE.Group(); copa.position.set(0.19, 2.15, 0); palma.add(copa);
    for (let i = 0; i < 7; i++) { const g = new THREE.PlaneGeometry(0.95, 0.2, 16, 2), q = g.attributes.position!; for (let v = 0; v < q.count; v++) { const k = (q.getX(v) + 0.475) / 0.95, y = q.getY(v) * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI); q.setXYZ(v, k * 0.85, 0.16 * Math.sin(k * 2.2) - k * k * 0.42 - Math.abs(y) * 0.5, y); } g.computeVertexNormals(); pon(g, hoja, 0, 0, 0, copa).rotation.y = i / 7 * Math.PI * 2; }
    for (const a of [0.5, 2.4, 4.4]) pon(new THREE.SphereGeometry(0.075, 16, 12), tronco, Math.cos(a) * 0.1, -0.06, Math.sin(a) * 0.1, copa);
    moviles.push({ o: copa, mover: (t) => { copa.rotation.z = Math.sin(t * 0.9) * 0.04; } });
    const sol = pon(new THREE.SphereGeometry(0.3, 32, 24), mat('#ffd866', { emissive: '#ffc23d', emissiveIntensity: 0.9 }), 1.2, 2.45, -1.2); sol.castShadow = false;
    const pelota = new THREE.Group(); pelota.position.set(1.18, 0.25, 0.3); grupo.add(pelota);
    for (let i = 0; i < 6; i++) pon(new THREE.SphereGeometry(0.25, 16, 24, i / 6 * Math.PI * 2, Math.PI / 3), lona[i % 3]!, 0, 0, 0, pelota); pelota.rotation.set(0.5, 0.3, 0.4);
    const mar = mat('#4bb8d6', { roughness: 0.18, clearcoat: 1 }); for (let i = 0; i < 3; i++) { const o = pon(new THREE.TorusGeometry(1.42 - i * 0.02, 0.05, 12, 60, 1.5), i ? mar : mat('#e9fbff'), 0, 0.02, 0); o.rotation.set(Math.PI / 2, 0, -Math.PI / 2 - 0.75); moviles.push({ o, mover: (t) => { o.scale.setScalar(1 + i * 0.05 + Math.sin(t * 1.1 + i * 0.6) * 0.012); } }); }
    pon(new THREE.ExtrudeGeometry(destelloForma(THREE, 0.45), { depth: 0.2, bevelSize: 0.08, bevelThickness: 0.08 }), mat('#ff9a76'), -0.95, 0.03, 0.75).scale.setScalar(0.12); grupo.children[grupo.children.length - 1]!.rotation.x = -Math.PI / 2;
  } else if (id === 'fiesta' || id === 'podio') {
    const tonos = id === 'fiesta' ? ['#ff5c8a', '#ffd25e', '#4fc3c7', '#9b7bff'] : ['#ffd25e', '#fff3c9', primario];
    if (id === 'fiesta') {
      ([[-1.35, 1.9, -0.6], [-1.05, 2.4, -0.9], [-1.55, 2.55, -1], [1.35, 2, -0.6], [1.08, 2.5, -0.9], [1.58, 2.6, -1]] as const).forEach(([x, y, z], i) => { const g = new THREE.Group(); g.position.set(x, y, z); grupo.add(g); const m = mat(tonos[i % 4]!, { roughness: 0.18, clearcoat: 1 }); pon(new THREE.SphereGeometry(0.25, 32, 24), m, 0, 0, 0, g).scale.y = 1.18; pon(new THREE.ConeGeometry(0.045, 0.07, 14), m, 0, -0.32, 0, g); pon(new THREE.CylinderGeometry(0.005, 0.005, 1.4, 5), mat('#ffffff'), 0, -1.02, 0, g).castShadow = false; moviles.push({ o: g, mover: (t) => { g.position.y = y + Math.sin(t * 1.1 + i) * 0.06; g.rotation.z = Math.sin(t * 0.8 + i) * 0.06; } }); });
      const r = new THREE.Group(); r.position.set(1.18, 0.2, 0.25); r.rotation.y = -0.4; grupo.add(r); pon(new THREE.BoxGeometry(0.42, 0.38, 0.42), mat('#4fc3c7'), 0, 0, 0, r); for (const e of [0, 1]) pon(new THREE.BoxGeometry(e ? 0.43 : 0.09, 0.39, e ? 0.09 : 0.43), mat('#ffd25e'), 0, 0.003, 0, r); for (const l of [-1, 1]) { const o = pon(new THREE.TorusGeometry(0.08, 0.026, 10, 24), mat('#ffd25e'), l * 0.075, 0.25, 0, r); o.rotation.z = l * 0.5; }
    } else {
      const oro = new THREE.MeshStandardMaterial({ color: '#ffc845', roughness: 0.2, metalness: 0.95 }), base = mat('#4a2f3d');
      for (const l of [-1, 1]) { const g = new THREE.Group(); g.position.set(l * 1.22, 0, -0.35); grupo.add(g); pon(new THREE.CylinderGeometry(0.24, 0.27, 0.2, 40), base, 0, 0.1, 0, g); pon(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.13, 0.05], [0.045, 0.1], [0.045, 0.24], [0.17, 0.36], [0.27, 0.6], [0.29, 0.82], [0.26, 0.82], [0.22, 0.6], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 48), oro, 0, 0.2, 0, g); for (const k of [-1, 1]) { const a = pon(new THREE.TorusGeometry(0.15, 0.028, 12, 32, Math.PI), oro, k * 0.24, 0.8, 0, g); a.rotation.z = -k * Math.PI / 2; } const e = pon(new THREE.ExtrudeGeometry(destelloForma(THREE, 0.45), { depth: 0.1, bevelEnabled: false }), mat('#fff3c9'), 0, 0.84, 0.27, g); e.scale.setScalar(0.1); }
      for (let i = 0; i < 2; i++) pon(new THREE.CylinderGeometry(1.12 + i * 0.16, 1.14 + i * 0.16, 0.02, 80), oro, 0, 0.012 - i * 0.008, 0);
    }
    const g = new THREE.PlaneGeometry(0.06, 0.1);
    for (let i = 0; i < 36; i++) { const o = pon(g, mat(tonos[i % tonos.length]!, { side: THREE.DoubleSide }), -1.7 + (i * 0.377) % 3.4, 0, -1.1 + (i * 0.71) % 1.9), v = 0.3 + (i % 5) * 0.06, x0 = o.position.x; o.castShadow = false; moviles.push({ o, mover: (t) => { o.position.y = 3.1 - ((t * v + i * 0.31) % 3.1); o.position.x = x0 + Math.sin(t + i) * 0.12; o.rotation.set(t * 2 + i, t * 1.4 + i, 0); } }); }
  } else if (id === 'ciudad') {
    const luz = mat('#ffdf9a', { emissive: '#ffc766', emissiveIntensity: 0.9 }), apagada = mat('#39406a');
    ([[-1.62, 0.5, 1.9], [-1.12, 0.46, 1.35], [-0.66, 0.42, 2.25], [0.66, 0.44, 1.7], [1.13, 0.46, 2.4], [1.62, 0.48, 1.5]] as const).forEach(([x, w, h], n) => { const e = new THREE.Group(); e.position.set(x, -0.05, -1.05 - (n % 2) * 0.18); grupo.add(e); pon(new THREE.BoxGeometry(w, h, 0.4), mat(['#4d5688', '#5f5a94', '#434d7c'][n % 3]!), 0, h / 2, 0, e); const f = Math.floor(h / 0.24) - 1; for (let i = 0; i < f; i++) for (let k = 0; k < 3; k++) pon(new THREE.BoxGeometry(w * 0.18, 0.11, 0.02), (i * 7 + k * 3 + n) % 4 ? luz : apagada, (k - 1) * w * 0.28, 0.24 + i * 0.24, 0.205, e).castShadow = false; });
    for (const l of [-1, 1]) { const f = new THREE.Group(); f.position.set(l * 1.28, 0, 0.1); grupo.add(f); pon(new THREE.CylinderGeometry(0.022, 0.035, 1.25, 14), mat('#23263a'), 0, 0.62, 0, f); pon(new THREE.SphereGeometry(0.095, 24, 18), luz, 0, 1.3, 0, f); }
    const l = pon(new THREE.SphereGeometry(0.2, 32, 24), mat('#fff2cf', { emissive: '#ffe7b0', emissiveIntensity: 0.7 }), 0.2, 2.95, -1.5); l.castShadow = false;
  } else if (id === 'espacio') {
    const p1 = new THREE.Group(); p1.position.set(-1.25, 2.15, -0.9); grupo.add(p1); pon(new THREE.SphereGeometry(0.32, 40, 30), mat('#f0a35e', { roughness: 0.75 }), 0, 0, 0, p1); const an = pon(new THREE.TorusGeometry(0.5, 0.045, 8, 72), mat('#ffe0b0'), 0, 0, 0, p1); an.rotation.x = 1.25; an.scale.z = 0.3; moviles.push({ o: p1, mover: (t) => { p1.position.y = 2.15 + Math.sin(t * 0.5) * 0.07; p1.rotation.z = 0.3 + Math.sin(t * 0.3) * 0.05; } });
    const p2 = pon(new THREE.SphereGeometry(0.19, 32, 24), mat('#63c7d8', { roughness: 0.5, clearcoat: 0.5 }), 1.5, 1.35, -1); moviles.push({ o: p2, mover: (t) => { p2.position.y = 1.35 + Math.sin(t * 0.7 + 2) * 0.06; } });
    const co = new THREE.Group(); grupo.add(co); const blanco = mat('#f5f6fb', { roughness: 0.3, clearcoat: 0.6 }), rojo = mat('#ef4f63', { roughness: 0.35 });
    pon(new THREE.CapsuleGeometry(0.15, 0.3, 14, 32), blanco, 0, 0, 0, co); pon(new THREE.ConeGeometry(0.135, 0.2, 32), rojo, 0, 0.36, 0, co); pon(new THREE.SphereGeometry(0.07, 20, 14), mat('#5bb8ee', { clearcoat: 1, roughness: 0.1 }), 0, 0.06, 0.12, co).scale.z = 0.5; for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; pon(new THREE.BoxGeometry(0.03, 0.18, 0.13), rojo, Math.cos(a) * 0.17, -0.22, Math.sin(a) * 0.17, co).rotation.y = -a + Math.PI / 2; } const fu = pon(new THREE.ConeGeometry(0.08, 0.26, 20), mat('#ffc14d', { emissive: '#ff8a1e', emissiveIntensity: 1 }), 0, -0.42, 0, co); fu.rotation.x = Math.PI; fu.castShadow = false;
    moviles.push({ o: co, mover: (t) => { co.position.set(1.12 + Math.sin(t * 0.6) * 0.1, 2.45 + Math.cos(t * 0.6) * 0.1, -0.7); co.rotation.z = -0.5 + Math.sin(t * 0.6) * 0.1; fu.scale.y = 1 + Math.sin(t * 22) * 0.18; } });
    for (const [x, z, r] of [[-1.05, 0.55, 0.12], [1.1, 0.4, 0.15], [0.8, -0.8, 0.1], [-0.95, -0.7, 0.13]] as const) { const o = pon(new THREE.TorusGeometry(r, 0.03, 10, 32), mat('#9aa0cc'), x, 0.005, z); o.rotation.x = Math.PI / 2; }
    estrellas(12, ['#ffffff', '#c9d2ff', acento]);
  } else estrellas(10, [acento, '#ffffff', primario]);
  return { grupo, moviles };
}

const elastico = (t: number) => Math.sin(t * Math.PI);

export async function crearEscena(host: HTMLElement, o: OpcionesEscena): Promise<EscenaMascota> {
  const [THREE, { RoomEnvironment }] = await cargar();
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: o.ligero ? 'low-power' : 'default' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.ligero ? 1.75 : 2));
  const { escena, soltar } = base(THREE, RoomEnvironment, r, o.acento, o.ligero ? 512 : 1024);
  const camara = new THREE.PerspectiveCamera(27, 1, 0.1, 40);
  host.appendChild(r.domElement);

  const plato = new THREE.Group(); escena.add(plato);
  const perfil = [[0, 0], [1.42, 0], [1.5, -0.03], [1.53, -0.09], [1.5, -0.16], [1.38, -0.2], [0, -0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const piso = new THREE.Mesh(new THREE.LatheGeometry(perfil, 96), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(o.primario).lerp(new THREE.Color('#ffffff'), 0.22), roughness: 0.55, clearcoat: 0.25, side: THREE.DoubleSide })); piso.receiveShadow = true;
  const filo = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.018, 10, 120), new THREE.MeshBasicMaterial({ color: o.acento })); filo.rotation.x = Math.PI / 2; filo.position.y = -0.1;
  plato.add(piso, filo);

  // Corazones: aparecen al abrazar o acariciar.
  const fc = new THREE.Shape(); fc.moveTo(0, -0.5); fc.bezierCurveTo(-1.1, 0.25, -0.55, 0.95, 0, 0.4); fc.bezierCurveTo(0.55, 0.95, 1.1, 0.25, 0, -0.5);
  const gCor = new THREE.ExtrudeGeometry(fc, { depth: 0.18, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }), mCor = new THREE.MeshPhysicalMaterial({ color: '#ff5f86', roughness: 0.3, clearcoat: 0.8, emissive: '#ff3f70', emissiveIntensity: 0.25 });
  const corazones = Array.from({ length: 7 }, () => { const c = new THREE.Mesh(gCor, mCor); c.visible = false; escena.add(c); return c; });
  const pelota = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), new THREE.MeshPhysicalMaterial({ color: o.primario, roughness: 0.35, clearcoat: 0.6 })); pelota.castShadow = true; pelota.visible = false; escena.add(pelota);

  let modelo!: Modelo, deco!: ReturnType<typeof decorado>;
  const est = { ...o };
  const colorPiso = () => { const c = ESCENARIOS.find((e) => e.id === est.escenario)?.piso; return c ? new THREE.Color(c) : new THREE.Color(o.primario).lerp(new THREE.Color('#ffffff'), 0.22); };
  const ponerModelo = () => { if (modelo) { modelo.raiz.removeFromParent(); liberar(modelo.raiz); } modelo = crearMascota(THREE, especieDe(est.tipo), est.etapa, est.ligero ? 11 : 18, est.genero); modelo.vestir(est.ropa); escena.add(modelo.raiz); };
  const ponerDeco = () => { if (deco) { deco.grupo.removeFromParent(); liberar(deco.grupo); } deco = decorado(THREE, est.escenario, est.acento, est.primario); escena.add(deco.grupo); piso.material.color.copy(colorPiso()); };
  ponerModelo(); ponerDeco();

  let actual: { g: Gesto; t0: number; dur: number } | null = null, giro = 0, giroMeta = 0, mx = 0, my = 0, cx = 0, cy = 0, visible = true, raf = 0, reloj = 0, previo = performance.now(), parpadeo = 2, ancho = 1, alto = 1;
  const DUR: Record<Gesto, number> = { saludar: 2.1, jugar: 3.4, abrazar: 3, tocar: 1 };

  const pose = (t: number) => {
    const m = modelo, triste = est.animo === 'triste' && !actual, p = actual ? Math.min(1, (t - actual.t0) / actual.dur) : 0, g = actual?.g;
    const entra = actual ? Math.min(1, p * 7, (1 - p) * 7) : 0;
    const q = est.quieto && !actual ? 0 : 1;
    m.raiz.rotation.set(0, giro - 0.16 + cx * 0.12, 0); m.raiz.position.set(0, 0, 0);
    if (m.esHuevo) {
      const ciclo = (t % 3.6) / 3.6, tiembla = ciclo < 0.22 || actual ? Math.sin(t * 26) * 0.055 * q : 0;
      m.cuerpo.rotation.z = tiembla; m.cuerpo.position.y = g ? Math.abs(Math.sin(p * Math.PI * 3)) * 0.14 : 0; return;
    }
    if (m.aura) m.aura.children.forEach((a, i) => { if (i > 1) { const v = t * 0.5 * q + i * 0.524; a.position.x = Math.cos(v) * 1.15; a.position.z = Math.sin(v) * 1.15; a.position.y = 0.35 + ((i * 0.71 + t * 0.12 * q) % 2.4); a.rotation.y = v; a.visible = a.position.z < 0.3; } });
    const resp = Math.sin(t * (triste ? 1.4 : 2.1)) * q;
    let salto = 0, aplasta = resp * 0.012, brazoI = 0, brazoD = 0, frente = 0, abre = 0, ladea = Math.sin(t * 0.7) * 0.05 * q, cierra = false, asiente = 0;
    if (g === 'saludar') { brazoD = entra * (2.25 + Math.sin(t * 13) * 0.32); ladea = 0.2 * entra; abre = entra * Math.max(0, Math.sin(p * Math.PI * 4)); }
    if (g === 'tocar') { salto = elastico(p) * 0.16; cierra = p < 0.85; ladea = Math.sin(p * 12) * 0.08; }
    if (g === 'jugar') {
      const b = p * 4 % 1; salto = Math.abs(Math.sin(p * Math.PI * 4)) * 0.34 * entra; aplasta = -0.09 * Math.max(0, 1 - b * 7) * entra; brazoI = brazoD = (1.1 + Math.sin(t * 9) * 0.4) * entra; abre = 0.8 * entra; asiente = -0.12 * entra;
      if (p > 0.5 && p < 0.75) m.raiz.rotation.y += (p - 0.5) * 4 * Math.PI * 2;
    }
    if (g === 'abrazar') { frente = entra * 1.25; cierra = entra > 0.5; ladea = Math.sin(t * 2.2) * 0.12 * entra; asiente = 0.14 * entra; aplasta = Math.sin(t * 2.2) * 0.015; }
    pelota.visible = g === 'jugar';
    if (pelota.visible) { pelota.position.set(1.05 - Math.sin(p * Math.PI) * 0.35, 0.2 + Math.abs(Math.cos(p * Math.PI * 4)) * 1.15, 0.75); pelota.rotation.x = t * 6; pelota.scale.setScalar(Math.max(0.01, entra)); }
    m.raiz.position.y = salto; m.cuerpo.scale.set(1 - aplasta * 0.6, 1 + aplasta, 1 - aplasta * 0.6);
    m.cuerpo.rotation.set(frente * 0.1, 0, Math.sin(t * 1.05) * 0.018 * q);
    m.cabeza.rotation.set(-cy * 0.22 + asiente + (triste ? 0.2 : 0), cx * 0.42, ladea);
    m.brazos.forEach((b, i) => { const l = i ? 1 : -1, sube = i ? brazoD : brazoI; b.rotation.set(-frente, -l * frente * 0.35, l * (0.42 - (triste ? 0.2 : 0) + sube + resp * 0.03)); });
    m.orejas.forEach((e, i) => { const l = i ? 1 : -1; e.rotation.x = triste ? -0.35 : salto * -0.6 + Math.max(0, Math.sin(t * 0.9 + i)) ** 24 * 0.25 * q; e.rotation.y = triste ? l * 0.35 : 0; });
    if (m.cola) { const v = triste ? 1.2 : g ? 13 : 4.2; m.cola.rotation.z = Math.sin(t * v) * (triste ? 0.06 : g ? 0.36 : 0.2) * q; m.cola.rotation.x = triste ? -0.4 : 0; }
    if (t > parpadeo + 0.16) parpadeo = t + 2 + Math.random() * 3.5;
    const cerrado = t > parpadeo ? 1 - Math.abs((t - parpadeo) / 0.08 - 1) : 0;
    m.ojos.forEach((e) => { e.visible = !cierra; e.scale.y = Math.max(0.08, (triste ? 0.84 : 1) - (est.quieto ? 0 : cerrado)); });
    m.ojosFelices.forEach((e) => { e.visible = cierra; }); m.cejas.forEach((e) => { e.visible = triste; });
    if (m.boca && especieDe(est.tipo) !== 'pinguino') { m.boca.visible = abre > 0.06; m.boca.scale.set(0.75 + abre * 0.25, Math.max(0.05, abre), 1); } else if (m.boca) { m.boca.rotation.x = abre * 0.32; m.boca.position.y = -abre * 0.05; }
  };
  const dibujar = (t: number) => {
    pose(t); deco.moviles.forEach((x) => x.mover(est.quieto ? 1 : t));
    const amor = actual && (actual.g === 'abrazar' || actual.g === 'tocar') ? (t - actual.t0) / actual.dur : -1;
    corazones.forEach((c, i) => { const p = amor * 1.5 - i * 0.075; c.visible = amor >= 0 && p > 0 && p < 1; if (c.visible) { c.position.set(Math.sin(i * 2.4) * 0.85, modelo.altura * 0.7 + p * 1.15, 0.75); c.rotation.set(0, Math.sin(t * 2 + i) * 0.5, Math.sin(i) * 0.3); c.scale.setScalar(0.12 * Math.sin(p * Math.PI) * (1 + (i % 3) * 0.25)); } });
    r.render(escena, camara);
  };
  const encuadrar = () => {
    ancho = host.clientWidth || 1; alto = host.clientHeight || 1; r.setSize(ancho, alto, false); camara.aspect = ancho / alto;
    // Entra siempre completa: por alto (mascota con gorro) y por ancho (plataforma). La cámara se acerca un poco a las crías,
    // pero no tanto como para borrar la diferencia de tamaño: en pantalla cada etapa se ve más grande que la anterior.
    const cabe = Math.max(2.9, modelo.altura * 1.08 + 0.95), d = Math.max(cabe, Math.min(3.55, cabe) / camara.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(13.5)));
    const mira = cabe / 2 - 0.5; camara.position.set(0, mira + 0.75, d); camara.lookAt(0, mira, 0); camara.updateProjectionMatrix(); dibujar(reloj);
  };
  const seguirCuadro = () => {
    raf = 0; const ahora = performance.now(), dt = Math.min(0.1, (ahora - previo) / 1000); previo = ahora; reloj += dt;
    if (actual && reloj - actual.t0 >= actual.dur) actual = null;
    const k = 1 - Math.exp(-dt * 5); cx += (mx - cx) * k; cy += (my - cy) * k; giro += (giroMeta - giro) * (1 - Math.exp(-dt * 9)); if (!arrastre) giroMeta *= Math.exp(-dt * 1.4);
    dibujar(reloj); pedir();
  };
  const pedir = () => { if (!raf && visible && !document.hidden && (!est.quieto || actual || Math.abs(giro - giroMeta) > 0.002 || arrastre)) raf = requestAnimationFrame(seguirCuadro); };
  const despertar = () => { previo = performance.now(); pedir(); };

  let arrastre: { x: number; g: number } | null = null;
  const abajo = (e: PointerEvent) => { arrastre = { x: e.clientX, g: giroMeta }; despertar(); };
  const mueve = (e: PointerEvent) => {
    if (arrastre) giroMeta = arrastre.g + (e.clientX - arrastre.x) * 0.012;
    if (e.pointerType === 'mouse') { const c = host.getBoundingClientRect(); mx = Math.max(-1, Math.min(1, (e.clientX - c.left - c.width / 2) / 420)); my = Math.max(-1, Math.min(1, -(e.clientY - c.top - c.height / 2) / 420)); }
  };
  const arriba = () => { arrastre = null; };
  const vista = () => { cancelAnimationFrame(raf); raf = 0; despertar(); };
  host.addEventListener('pointerdown', abajo); window.addEventListener('pointermove', mueve, { passive: true }); window.addEventListener('pointerup', arriba); window.addEventListener('pointercancel', arriba); document.addEventListener('visibilitychange', vista);
  const tam = new ResizeObserver(encuadrar); tam.observe(host);
  const ver = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible) despertar(); }); ver.observe(host);
  encuadrar(); pedir();

  return {
    poner(n) {
      const modeloNuevo = (n.tipo !== undefined && n.tipo !== est.tipo) || (n.genero !== undefined && n.genero !== est.genero) || (n.etapa !== undefined && n.etapa !== est.etapa), decoNuevo = n.escenario !== undefined && n.escenario !== est.escenario;
      Object.assign(est, n);
      if (modeloNuevo) ponerModelo(); else if (n.ropa) modelo.vestir(n.ropa);
      if (decoNuevo) ponerDeco();
      if (modeloNuevo) encuadrar(); else dibujar(reloj);
      despertar();
    },
    gesto(g) { actual = { g, t0: reloj, dur: DUR[g] }; despertar(); },
    destruir() {
      cancelAnimationFrame(raf); raf = -1; tam.disconnect(); ver.disconnect();
      host.removeEventListener('pointerdown', abajo); window.removeEventListener('pointermove', mueve); window.removeEventListener('pointerup', arriba); window.removeEventListener('pointercancel', arriba); document.removeEventListener('visibilitychange', vista);
      liberar(escena); soltar(); escena.clear(); r.dispose(); r.forceContextLoss(); r.domElement.remove();
    },
  };
}

/* ---------- Fotos fijas: un solo lienzo oculto para todas las miniaturas ---------- */
const album = new Map<string, Promise<string>>();
const interesados = new Map<string, (() => boolean)[]>();
let estudio: Promise<{ THREE: Three; r: T.WebGLRenderer; escena: T.Scene; camara: T.PerspectiveCamera; soltar: () => void }> | null = null;
let cola: Promise<unknown> = Promise.resolve(), cierre = 0;
const apagar = () => { cierre = window.setTimeout(() => { void estudio?.then((e) => { e.soltar(); e.r.dispose(); e.r.forceContextLoss(); }); estudio = null; }, 4000); };
export interface QueRetratar { tipo?: string; genero?: Genero; etapa?: number; /** Ropa puesta en la mascota. */ ropa?: Atuendo; /** Solo esa prenda. */ prenda?: string; /** Solo ese escenario. */ escenario?: string; /** Todas las etapas a la misma escala, para comparar tamaños. */ comparar?: boolean }
export function fotoMascota({ tipo = '', genero = '', etapa = 0, ropa = {}, prenda = '', escenario = '', comparar = false }: QueRetratar, acento: string, vigente: () => boolean = () => true): Promise<string> {
  const especie = especieDe(tipo), clave = prenda ? `ropa-${prenda}` : escenario ? `esc-${escenario}-${acento}` : `${especie}-${genero}-${etapa}-${acento}-${comparar}-${JSON.stringify(ropa)}`, ya = album.get(clave);
  if (ya) { interesados.get(clave)?.push(vigente); return ya; }
  interesados.set(clave, [vigente]);
  const f = cola.then(async () => {
    // Si mientras esperaba su turno ya nadie la necesita (cambió la mascota), no se dibuja.
    const piden = interesados.get(clave) ?? []; interesados.delete(clave);
    if (!piden.some((v) => v())) { album.delete(clave); return ''; }
    clearTimeout(cierre);
    estudio ??= cargar().then(([THREE, { RoomEnvironment }]) => {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(240, 260, false);
      const b = base(THREE, RoomEnvironment, r, acento, 512), camara = new THREE.PerspectiveCamera(24, 240 / 260, 0.1, 40);
      return { THREE, r, camara, ...b };
    });
    const { THREE, r, escena, camara } = await estudio;
    // El escenario es ancho y se retrata apaisado; lo demás, casi cuadrado. El estudio es compartido.
    const an = escenario ? 336 : 240, al = escenario ? 240 : 260; r.setSize(an, al, false); camara.aspect = an / al; camara.updateProjectionMatrix();
    if (escenario) {
      const d = decorado(THREE, escenario, acento, acento); d.moviles.forEach((x) => x.mover(1.3));
      const suelo = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.4, 0.14, 64), new THREE.MeshPhysicalMaterial({ color: ESCENARIOS.find((e) => e.id === escenario)?.piso ?? acento, roughness: 0.6 })); suelo.position.y = -0.08; suelo.receiveShadow = true; d.grupo.add(suelo); escena.add(d.grupo);
      camara.position.set(0, 2.1, 9); camara.lookAt(0, 1.4, 0); r.render(escena, camara);
      const foto = r.domElement.toDataURL('image/webp', 0.9); d.grupo.removeFromParent(); liberar(d.grupo); apagar(); return foto;
    }
    if (prenda) {
      const g = crearPrenda(THREE, prenda) ?? new THREE.Group(), caja = new THREE.Box3().setFromObject(g), c = caja.getCenter(new THREE.Vector3()), t = caja.getSize(new THREE.Vector3());
      const eje = new THREE.Group(); g.position.sub(c); eje.add(g); eje.rotation.y = prenda === 'capa' || prenda === 'mochila' ? Math.PI - 0.4 : -0.35; escena.add(eje);
      camara.position.set(0, 0.8, Math.max(t.x, t.y, t.z * 0.8) * 3.1); camara.lookAt(0, 0, 0); r.render(escena, camara);
      const foto = r.domElement.toDataURL('image/webp', 0.9); eje.removeFromParent(); liberar(eje); apagar(); return foto;
    }
    const m = crearMascota(THREE, especie, etapa, 10, genero); m.raiz.rotation.y = -0.3; m.vestir(ropa); escena.add(m.raiz);
    const cabe = comparar ? 4.35 : Math.max(1.9, m.altura * 1.1 + 0.3), mira = cabe / 2 - 0.2;
    camara.position.set(0, mira + 0.4, cabe / (2 * Math.tan(THREE.MathUtils.degToRad(12)))); camara.lookAt(0, mira, 0); r.render(escena, camara);
    const url = r.domElement.toDataURL('image/webp', 0.9);
    m.raiz.removeFromParent(); liberar(m.raiz);
    apagar();
    await new Promise((ok) => setTimeout(ok, 0)); // deja respirar a la pantalla entre foto y foto
    return url;
  });
  cola = f.catch(() => { estudio = null; album.delete(clave); });
  album.set(clave, f);
  return f;
}
