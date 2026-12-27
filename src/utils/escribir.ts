// Lo que se escribe queda bien puesto mientras se teclea: cada campo acepta solo lo que le toca.
import { escribirTelefono } from './paises';

const LIGAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'do', 'dos', 'das', 'du', 'des', 'of', 'the', 'and']);
const mayus = (t: string) => t.replace(/(^|[\s'’.-])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toLocaleUpperCase());
const espacios = (t: string) => t.replace(/\s+/g, ' ').trimStart();

/** Nombre de persona: solo letras; cada palabra empieza con mayúscula y lo demás va en minúscula. */
export const escribirPersona = (v: string) => mayus(espacios(v.replace(/[^\p{L}\p{M}\s.'’-]/gu, '')).toLocaleLowerCase());
/** Nombre de negocio: igual, pero admite números y signos («Fit 24 & Co»). */
export const escribirTitulo = (v: string) => mayus(espacios(v.replace(/[<>{}[\]\\|^~`]/g, '')).toLocaleLowerCase());
/** Ciudad o estado: solo letras; «ciudad de méxico» → «Ciudad de México». */
export const escribirLugar = (v: string) => {
  const p = escribirPersona(v).split(' ');
  return p.map((x, i) => (i && i < p.length - 1 && LIGAS.has(x.toLocaleLowerCase()) ? x.toLocaleLowerCase() : x)).join(' ');
};
export const escribirCorreo = (v: string) => v.replace(/\s/g, '').toLowerCase();

export const FORMATOS = { persona: escribirPersona, titulo: escribirTitulo, lugar: escribirLugar, correo: escribirCorreo, telefono: escribirTelefono } as const;
export type Formato = keyof typeof FORMATOS;

/** Nombre que parece real: dos letras o más y sin la misma letra repetida («aaaa»). */
export const pareceNombre = (v: string) => { const t = v.replace(/[^\p{L}]/gu, '').toLocaleLowerCase(); return t.length > 1 && !/(.)\1{2}/u.test(t); };
export const esCorreo = (v: string) => /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(v.trim().toLowerCase());
