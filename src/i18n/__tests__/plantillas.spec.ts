import { afterAll, describe, expect, it } from 'vitest';
import { traducir, usarIdioma } from '../traducir';

describe('textos con datos dentro', () => {
  afterAll(() => usarIdioma('es', false));
  it('reconoce la frase y conserva el dato', async () => {
    await usarIdioma('pt', false);
    expect(traducir('Editar a Ana Luz', 'Edit Ana Luz')).toBe('Editar Ana Luz');
    expect(traducir('Venta #12 registrada por $50.00.', 'Sale #12 recorded for $50.00.')).toBe('Venda nº 12 registrada por $50.00.');
    await usarIdioma('fr', false);
    expect(traducir('Quedan 4 días', '4 days left')).toBe('Il reste 4 jours');
  });
  it('no confunde una frase parecida: deja el inglés', async () => {
    await usarIdioma('pt', false);
    expect(traducir('Regla de tres', 'Rule of three')).toBe('Rule of three');
  });
});
