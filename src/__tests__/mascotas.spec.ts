import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ETAPAS, NOMBRE_ESPECIE, PELAJES, especieDe, generoDe, indiceEtapa, nombreEspecie, nombreEtapa, ordenCompaneros, type Especie, type Genero } from '../components/mascota/catalogo';
import { crearMascota } from '../components/mascota/modelo';

describe('mascotas de racha', () => {
  afterEach(() => vi.restoreAllMocks());

  it('cada etapa después del huevo es más alta que la anterior y se nota', () => {
    const vivas = ETAPAS.slice(1);
    vivas.slice(1).forEach((e, i) => expect(e.alto).toBeGreaterThan(vivas[i]!.alto * 1.05));
    expect(vivas[vivas.length - 1]!.alto / vivas[0]!.alto).toBeGreaterThan(1.8);
  });

  it('la cabeza pierde protagonismo al crecer y solo las etapas fuertes tienen músculo', () => {
    const de = (id: string) => ETAPAS.find((e) => e.id === id)!;
    expect(de('bebe').cabeza).toBeGreaterThan(de('adulto').cabeza);
    expect(de('adulto').cabeza).toBeGreaterThan(de('legendario').cabeza);
    expect(de('musculoso').musculo).toBeGreaterThan(de('adulto').musculo);
  });

  it('no hay dos etapas con las mismas proporciones', () => {
    const formas = ETAPAS.map(({ alto, cabeza, ancho, largo, pierna, brazo }) => [alto, cabeza, ancho, largo, pierna, brazo].join());
    expect(new Set(formas).size).toBe(ETAPAS.length);
  });

  it('todas las especies tienen nombre en los dos idiomas y las nuevas se reconocen', () => {
    for (const e of Object.keys(PELAJES) as (keyof typeof PELAJES)[]) expect(NOMBRE_ESPECIE[e]?.filter(Boolean)).toHaveLength(2);
    for (const e of ['leon', 'tigre', 'koala', 'mapache', 'ajolote', 'capibara', 'dragon', 'unicornio']) expect(especieDe(e)).toBe(e);
  });

  it('los días de cada etapa no cambiaron', () => {
    expect(ETAPAS.map((e) => e.dias)).toEqual([...ETAPAS.map((e) => e.dias)].sort((a, b) => a - b));
    expect(indiceEtapa(0)).toBe(0);
    expect(ETAPAS[indiceEtapa(30)]!.id).toBe('adulto');
  });

  it('los compañeros salen en orden fijo, sin repetir, y las especies nuevas sí se consiguen', () => {
    const orden = ordenCompaneros('panda', '15');
    expect(orden).toEqual(ordenCompaneros('panda', '15'));
    expect(orden).not.toContain('panda');
    expect(new Set(orden).size).toBe(16);
    expect(['leon', 'tigre', 'koala', 'mapache', 'ajolote', 'capibara', 'dragon', 'unicornio']).toContain(orden[1]);
  });

  it('es hembra o macho según el sexo del socio, y sin dato queda como siempre', () => {
    expect([generoDe('F'), generoDe('M'), generoDe(null), generoDe('otro')]).toEqual(['F', 'M', '', '']);
    expect([nombreEspecie('leon', 'F')[0], nombreEspecie('leon', 'M')[0], nombreEspecie('leon')[0], nombreEspecie('koala', 'F')[0]]).toEqual(['Leona', 'León', 'León', 'Koala']);
    expect([nombreEtapa(4, 'F')[0], nombreEtapa(4, 'M')[0]]).toEqual(['Sabia', 'Sabio']);
  });

  it('ella y él se dibujan distinto en las siete etapas, en cualquier especie', () => {
    // jsdom no pinta: el brillo de la etapa legendaria solo necesita un lienzo que acepte trazos.
    const lienzo: unknown = new Proxy(() => lienzo, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : lienzo), set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(lienzo as never);
    const huella = (e: Especie, i: number, g: Genero) => {
      const caras: string[] = [];
      const raiz = crearMascota(THREE, e, i, 1, g).raiz; raiz.updateMatrixWorld(true);
      raiz.traverse((o) => { if (o instanceof THREE.Mesh) caras.push(`${o.geometry.type}${o.getWorldPosition(new THREE.Vector3()).toArray().map((n) => n.toFixed(2))}`); });
      return caras.join('|');
    };
    for (const e of ['leon', 'dragon', 'rana', 'pinguino'] as const) ETAPAS.forEach((x, i) => expect(huella(e, i, 'F'), `${e} ${x.id}`).not.toBe(huella(e, i, 'M')));
  }, 60000);
});
