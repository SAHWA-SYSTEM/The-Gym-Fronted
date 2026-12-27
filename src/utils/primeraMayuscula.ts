/** «PRESS DE BANCA» o «press de banca» → «Press de banca». Para textos cortos (ejercicios, comidas), no para nombres propios. */
export function primeraMayuscula(texto: string): string {
  const limpio = texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es-MX');
  return limpio.charAt(0).toLocaleUpperCase('es-MX') + limpio.slice(1);
}
