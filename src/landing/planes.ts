// Planes de SAHWA: una sola lista para la portada y el registro de gimnasio.
// `precio` va en pesos mexicanos (con él se lleva la administración); `otras`, lo que ve quien usa otro idioma, ya redondeado.
import { tx } from '@/composables/useUiLang';
import { idioma, type Idioma } from '@/i18n/traducir';

export interface Plan {
  id: string;
  nombre: () => string;
  precio: number;
  otras?: Record<Exclude<Idioma, 'es'>, number>;
  /** Para quién es, en una línea. */
  para?: () => string;
  tipo: 'prueba' | 'mes' | 'unico';
  destacado?: boolean;
  incluye: () => string[];
  /** Lo que ese plan no trae: se dice antes de pagar, no después. */
  sin?: () => string[];
}

export const PLANES: Plan[] = [
  { id: 'prueba', nombre: () => tx('Prueba gratuita', 'Free trial'), precio: 0, tipo: 'prueba',
    incluye: () => [tx('Acceso completo por 7 días', 'Full access for 7 days'), tx('Sin tarjeta', 'No card needed'), tx('Al terminar pasa a Básica', 'Then moves to Basic')] },
  { id: 'basica', nombre: () => tx('Básica', 'Basic'), precio: 699, otras: { en: 39, pt: 209, fr: 35 }, para: () => tx('Para un gimnasio que empieza', 'For a gym getting started'), tipo: 'mes',
    incluye: () => [tx('1 sucursal', '1 location'), tx('Hasta 100 socios', 'Up to 100 members'), tx('Control total de pagos', 'Full payment control'), tx('Soporte estándar', 'Standard support')],
    sin: () => [tx('Asistente IA', 'AI assistant'), tx('Colores propios', 'Custom colors')] },
  { id: 'intermedia', nombre: () => tx('Intermedia', 'Intermediate'), precio: 999, otras: { en: 59, pt: 299, fr: 49 }, para: () => tx('Para un gimnasio que crece', 'For a growing gym'), tipo: 'mes',
    incluye: () => [tx('Hasta 2 sucursales', 'Up to 2 locations'), tx('Hasta 200 socios', 'Up to 200 members'), tx('Pagos y reportes', 'Payments and reports'), tx('Soporte estándar', 'Standard support')],
    sin: () => [tx('Asistente IA', 'AI assistant'), tx('Colores propios', 'Custom colors')] },
  { id: 'avanzada', nombre: () => tx('Avanzada', 'Advanced'), precio: 1499, otras: { en: 89, pt: 449, fr: 75 }, para: () => tx('Más socios, con Fito', 'More members, with Fito'), tipo: 'mes',
    incluye: () => [tx('Hasta 2 sucursales', 'Up to 2 locations'), tx('Hasta 300 socios', 'Up to 300 members'), tx('Asistente IA, 3 consultas al día por persona', 'AI assistant, 3 questions a day per person'), tx('Colores propios', 'Custom colors'), tx('Roles y pagos', 'Roles and payments'), tx('Soporte estándar', 'Standard support')] },
  { id: 'pro', nombre: () => 'Pro', precio: 2499, otras: { en: 149, pt: 749, fr: 125 }, para: () => tx('Varias sucursales, sin límites', 'Several locations, no limits'), tipo: 'mes', destacado: true,
    incluye: () => [tx('De 3 a 5 sucursales o más', '3 to 5 locations or more'), tx('Socios sin límite', 'Unlimited members'), tx('Asistente IA sin límite', 'Unlimited AI assistant'), tx('Colores propios', 'Custom colors'), tx('Estadísticas avanzadas', 'Advanced statistics'), tx('Recordatorios automáticos', 'Automatic reminders')] },
  { id: 'permanente', nombre: () => tx('Sistema permanente', 'Permanent system'), precio: 14990, otras: { en: 849, pt: 4490, fr: 729 }, para: () => tx('Lo pagas una vez y es tuyo', 'Pay once and it’s yours'), tipo: 'unico',
    incluye: () => [tx('Licencia permanente básica', 'Basic permanent license'), tx('Sin mensualidades', 'No monthly fees'), tx('Instalación incluida', 'Installation included'), tx('Soporte estándar', 'Standard support')],
    sin: () => [tx('Módulos avanzados', 'Advanced modules'), tx('Asistente IA', 'AI assistant')] },
  { id: 'permanente-avanzado', nombre: () => tx('Sistema avanzado', 'Advanced system'), precio: 29990, otras: { en: 1699, pt: 8990, fr: 1459 }, para: () => tx('Todo incluido en un solo pago', 'Everything included in one payment'), tipo: 'unico',
    incluye: () => [tx('Licencia permanente completa', 'Full permanent license'), tx('Sin mensualidades', 'No monthly fees'), tx('Módulos avanzados y asistente IA', 'Advanced modules and AI assistant'), tx('Soporte prioritario', 'Priority support')] },
];

const MONEDAS: Record<Idioma, [codigo: string, region: string]> = { es: ['MXN', 'es-MX'], en: ['USD', 'en-US'], pt: ['BRL', 'pt-BR'], fr: ['EUR', 'fr-FR'] };
export const moneda = () => MONEDAS[idioma.value][0];
/** El precio en la moneda del idioma elegido: $699, $39, R$ 209 o 35 €. */
export const precioTexto = (p: Plan) => {
  const [codigo, region] = MONEDAS[idioma.value];
  const n = idioma.value === 'es' ? p.precio : p.otras?.[idioma.value] ?? 0;
  return new Intl.NumberFormat(region, { style: 'currency', currency: codigo, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n);
};
export const periodoTexto = (p: Plan) =>
  p.tipo === 'mes' ? `${moneda()} ${tx('al mes', 'per month')}` : p.tipo === 'unico' ? `${moneda()}, ${tx('un solo pago', 'one payment')}` : tx('7 días', '7 days');
/** El plan mensual más barato, para decir «desde…». */
export const desdeTexto = () => {
  const t = precioTexto(PLANES.find((p) => p.tipo === 'mes')!);
  return t.startsWith('$') ? `${t} ${moneda()}` : t; // «$» lo usan varias monedas; «R$» y «€» no se confunden
};
