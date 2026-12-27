// Mismas reglas del formulario de registro: nombre en formato título y celular mexicano sin +52.
export const nombreTitulo = (valor: string): string =>
  String(valor ?? '').toLocaleLowerCase('es-MX')
    .replace(/(^|[\s'-])([\p{L}])/gu, (_, sep: string, letra: string) => sep + letra.toLocaleUpperCase('es-MX'));
export const soloDigitosCelular = (valor: string): string => String(valor ?? '').replace(/\D/g, '');
export const formatearCelular = (valor: string): string => {
  const n = soloDigitosCelular(valor).slice(0, 10);
  if (n.length <= 3) return n;
  if (n.length <= 6) return `${n.slice(0, 3)} ${n.slice(3)}`;
  return `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
};
