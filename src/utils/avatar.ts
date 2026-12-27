/** Fondo de las iniciales de una persona: siempre el mismo gris para la misma persona, en blanco y negro. */
const PASOS = [22, 30, 38, 46, 54];
export function avatarStyle(clave: number | string): { backgroundImage: string } {
  let n = 0;
  for (const c of String(clave ?? '')) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const p = PASOS[n % PASOS.length]!;
  return { backgroundImage: `linear-gradient(135deg, color-mix(in srgb, var(--ff-text) ${p}%, var(--ff-bg)), color-mix(in srgb, var(--ff-text) ${p - 12}%, var(--ff-bg)))` };
}
