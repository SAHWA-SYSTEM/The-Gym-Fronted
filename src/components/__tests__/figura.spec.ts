import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { formar, leer } from '../cuerpo/figura';
import { grasaDe, personaDe } from '../cuerpo/modelo';

const b = gunzipSync(readFileSync('public/models/cuerpo/cuerpo.bin'));
const D = leer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);

describe('figura 3D del socio', () => {
  it.each([['M', 75, 1.75, 18], ['M', 105, 1.75, 33], ['F', 50, 1.62, 24], ['F', 82, 1.6, 40]] as const)('%s de %i kg: la figura pesa lo mismo que la persona', (sexo, peso, estatura, grasa) => {
    const f = formar(D, personaDe({ sexo, peso, estatura, grasa }));
    expect(Math.abs(f.kg - peso)).toBeLessThan(2.5);
    expect([...f.pos].every(Number.isFinite)).toBe(true);
  });
  it('respeta las medidas de la cinta, aunque no cuadren con el peso', () => {
    const f = formar(D, personaDe({ sexo: 'M', peso: 80, estatura: 1.5, grasa: 15 }, { pecho: 90, cintura: 80 }));
    expect(Math.abs(f.cm.pecho - 90)).toBeLessThan(1.5);
    expect(Math.abs(f.cm.cintura - 80)).toBeLessThan(1.5);
  });
  it('más peso, más cintura; sin datos, una figura de ejemplo', () => {
    const c = (peso: number) => formar(D, personaDe({ sexo: 'F', peso, estatura: 1.65 })).cm.cintura;
    expect(c(80)).toBeGreaterThan(c(55) + 10);
    expect(formar(D, personaDe({})).cm.pecho).toBeGreaterThan(70);
    expect(grasaDe({ peso: 80, estatura: 1.75, grasa: 20 })).toEqual({ valor: 20, medida: true });
  });
});
