import { describe, expect, it } from 'vitest';
import { ORIGEN_MEDIOS_PREDETERMINADO, resolverMedio, urlMedioORespaldo } from '@/utils/medios';

describe('medios del catálogo de ejercicios', () => {
  it('en la web las rutas quedan relativas al sitio y siempre con "/" inicial', () => {
    expect(resolverMedio('videos/0001-2gPfomN.gif', false)).toBe('/videos/0001-2gPfomN.gif');
    expect(resolverMedio('/videos/0001-2gPfomN.gif', false)).toBe('/videos/0001-2gPfomN.gif');
    expect(resolverMedio('images/x.png', false)).toBe('/images/x.png');
  });

  it('en la app nativa GIFs, miniaturas y catálogo se piden al sitio web; lo demás sigue local', () => {
    expect(resolverMedio('videos/0001-2gPfomN.gif', true)).toBe(`${ORIGEN_MEDIOS_PREDETERMINADO}/videos/0001-2gPfomN.gif`);
    expect(resolverMedio('./videos/a.gif', true, 'https://cdn.ejemplo.mx/')).toBe('https://cdn.ejemplo.mx/videos/a.gif');
    expect(resolverMedio('images/0001-2gPfomN.jpg', true)).toBe(`${ORIGEN_MEDIOS_PREDETERMINADO}/images/0001-2gPfomN.jpg`);
    expect(resolverMedio('/data/exercises.json', true)).toBe(`${ORIGEN_MEDIOS_PREDETERMINADO}/data/exercises.json`);
    expect(resolverMedio('/assets/logo.png', true)).toBe('/assets/logo.png');
  });

  it('las URL absolutas no se tocan y lo vacío queda vacío', () => {
    expect(resolverMedio('https://r2.ejemplo.mx/a.gif', true)).toBe('https://r2.ejemplo.mx/a.gif');
    expect(resolverMedio('data:image/gif;base64,AAA', true)).toBe('data:image/gif;base64,AAA');
    expect(resolverMedio(null, true)).toBe('');
    expect(urlMedioORespaldo('')).toMatch(/^https:\/\/images\.unsplash\.com\//);
  });
});
