// Nombre en formato título.
export const nombreTitulo = (valor: string): string =>
  String(valor ?? '').toLocaleLowerCase('es-MX')
    .replace(/(^|[\s'-])([\p{L}])/gu, (_, sep: string, letra: string) => sep + letra.toLocaleUpperCase('es-MX'));
