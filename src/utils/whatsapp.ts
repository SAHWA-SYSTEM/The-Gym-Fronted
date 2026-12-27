/** Enlace de WhatsApp. Pide la lada del país: los teléfonos guardados con 10 dígitos son de México (52). */
export function enlaceWhatsApp(telefono: unknown, mensaje = ''): string {
  const digitos = String(telefono ?? '').replace(/\D/g, '');
  if (!digitos) return '';
  return `https://wa.me/${digitos.length === 10 ? '52' : ''}${digitos}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`;
}
