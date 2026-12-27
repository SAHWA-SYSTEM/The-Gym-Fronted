import { describe, expect, it } from 'vitest';
import { esCorreo, escribirCorreo, escribirLugar, escribirPersona, escribirTitulo, pareceNombre } from './escribir';
import { escribirTelefono, esTelefono } from './paises';

describe('campos que se corrigen al escribir', () => {
  it('nombres: mayúscula al inicio, lo demás en minúscula y sin números', () => {
    expect(escribirPersona('jUAN pérez-lópez 99')).toBe('Juan Pérez-López ');
    expect(escribirPersona("maría o'brien")).toBe("María O'Brien");
  });
  it('gimnasio y ciudad', () => {
    expect(escribirTitulo('ATLAS gym 24')).toBe('Atlas Gym 24');
    expect(escribirLugar('CIUDAD DE MÉXICO')).toBe('Ciudad de México');
    expect(escribirLugar('la paz')).toBe('La Paz');
  });
  it('teléfono: solo números; correo: minúsculas y con dominio', () => {
    expect(escribirTelefono('aaaaaaa')).toBe('');
    expect(escribirTelefono('+52 481abc 000 0000')).toBe('+52 481 000 0000');
    expect(esTelefono('aaaaaaa')).toBe(false);
    expect(escribirCorreo(' Ana@Correo.COM ')).toBe('ana@correo.com');
    expect(esCorreo('aaaaa')).toBe(false);
    expect(esCorreo('ana@correo.com')).toBe(true);
  });
  it('rechaza letras repetidas', () => { expect(pareceNombre('aaaaa')).toBe(false); expect(pareceNombre('Ana')).toBe(true); });
});
