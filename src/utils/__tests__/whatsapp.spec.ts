import { describe, expect, it } from 'vitest';
import { enlaceWhatsApp } from '../whatsapp';

describe('enlaceWhatsApp', () => {
  it('agrega la lada de México solo a los números de 10 dígitos', () => {
    expect(enlaceWhatsApp('811 000 0501')).toBe('https://wa.me/528110000501');
    expect(enlaceWhatsApp('+52 811 000 0501', 'Hola & adiós')).toBe('https://wa.me/528110000501?text=Hola%20%26%20adi%C3%B3s');
  });
  it('sin teléfono no arma enlace', () => {
    expect(enlaceWhatsApp(null)).toBe('');
    expect(enlaceWhatsApp('  ')).toBe('');
  });
});
