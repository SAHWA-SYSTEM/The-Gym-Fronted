import { enMexico } from '@/utils/region';

/** Enlace de WhatsApp. El servidor guarda el teléfono con su clave de país; 10 dígitos sueltos solo se completan en México (52). */
export function enlaceWhatsApp(telefono: unknown, mensaje = ''): string {
  const digitos = String(telefono ?? '').replace(/\D/g, '');
  if (!digitos) return '';
  return `https://wa.me/${digitos.length === 10 && enMexico() ? '52' : ''}${digitos}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`;
}
