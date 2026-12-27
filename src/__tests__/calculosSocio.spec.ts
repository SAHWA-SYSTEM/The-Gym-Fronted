import { describe, expect, it } from 'vitest';
import { agua, alturaCm, calorias, cargaPara, imc, macros, tmb, unaRep, zonasPulso } from '@/components/GYM_COACH/calculosSocio';

describe('cálculos del entrenador para un socio', () => {
  it('sin un dato no inventa calorías', () => {
    expect(tmb(70, null, 30, 'male')).toBeNull();
    expect(calorias(null, 'moderate', 'lose')).toBeNull();
    expect(imc(null, 170)).toBeNull();
    expect(zonasPulso(null)).toBeNull();
  });
  it('calcula gasto, meta y macros', () => {
    const base = tmb(80, 180, 30, 'male');
    expect(base).toBe(1780);
    expect(calorias(base, 'moderate', 'maintain')).toEqual({ gasto: 2759, meta: 2760 });
    expect(calorias(base, 'moderate', 'lose')?.meta).toBe(2210);
    expect(macros(2000, 'balanced')).toEqual({ proteina: 150, carbohidratos: 200, grasa: 67 });
  });
  it('acepta la altura en metros o centímetros', () => {
    expect(alturaCm(1.75)).toBe(175);
    expect(alturaCm(175)).toBe(175);
    expect(alturaCm(0)).toBeNull();
    expect(imc(70, 175)).toMatchObject({ valor: 22.9, rango: 'normal' });
  });
  it('estima el máximo y las cargas de trabajo', () => {
    expect(unaRep(100, 1)).toBe(100);
    expect(Math.round(unaRep(60, 10))).toBe(80);
    expect(cargaPara(80, 10)).toBe(60);
    expect(agua(80)).toBe(2.75);
  });
});
