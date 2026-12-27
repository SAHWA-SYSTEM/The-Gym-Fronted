// Planes de SAHWA: una sola lista para la portada y el registro de gimnasio. Precios en pesos mexicanos.
import { tx } from '@/composables/useUiLang';

export interface Plan {
  id: string;
  nombre: () => string;
  precio: number;
  tipo: 'prueba' | 'mes' | 'unico';
  destacado?: boolean;
  incluye: () => string[];
  /** Lo que ese plan no trae: se dice antes de pagar, no después. */
  sin?: () => string[];
}

export const PLANES: Plan[] = [
  { id: 'prueba', nombre: () => tx('Prueba gratuita', 'Free trial'), precio: 0, tipo: 'prueba',
    incluye: () => [tx('Acceso completo por 7 días', 'Full access for 7 days'), tx('Sin tarjeta', 'No card needed'), tx('Al terminar pasa a Básica', 'Then moves to Basic')] },
  { id: 'basica', nombre: () => tx('Básica', 'Basic'), precio: 650, tipo: 'mes',
    incluye: () => [tx('1 sucursal', '1 location'), tx('Hasta 100 socios', 'Up to 100 members'), tx('Control total de pagos', 'Full payment control'), tx('Soporte estándar', 'Standard support')],
    sin: () => [tx('Asistente IA', 'AI assistant'), tx('Colores propios', 'Custom colors')] },
  { id: 'intermedia', nombre: () => tx('Intermedia', 'Intermediate'), precio: 850, tipo: 'mes',
    incluye: () => [tx('Hasta 2 sucursales', 'Up to 2 locations'), tx('Hasta 200 socios', 'Up to 200 members'), tx('Pagos y reportes', 'Payments and reports'), tx('Soporte estándar', 'Standard support')],
    sin: () => [tx('Asistente IA', 'AI assistant'), tx('Colores propios', 'Custom colors')] },
  { id: 'avanzada', nombre: () => tx('Avanzada', 'Advanced'), precio: 1200, tipo: 'mes',
    incluye: () => [tx('Hasta 2 sucursales', 'Up to 2 locations'), tx('Hasta 300 socios', 'Up to 300 members'), tx('Asistente IA, 3 consultas al día', 'AI assistant, 3 questions a day'), tx('Colores propios', 'Custom colors'), tx('Roles y pagos', 'Roles and payments'), tx('Soporte estándar', 'Standard support')] },
  { id: 'pro', nombre: () => 'Pro', precio: 2100, tipo: 'mes', destacado: true,
    incluye: () => [tx('De 3 a 5 sucursales o más', '3 to 5 locations or more'), tx('Socios sin límite', 'Unlimited members'), tx('Asistente IA sin límite', 'Unlimited AI assistant'), tx('Colores propios', 'Custom colors'), tx('Estadísticas avanzadas', 'Advanced statistics'), tx('Recordatorios automáticos', 'Automatic reminders')] },
  { id: 'permanente', nombre: () => tx('Sistema permanente', 'Permanent system'), precio: 11000, tipo: 'unico',
    incluye: () => [tx('Licencia permanente básica', 'Basic permanent license'), tx('Sin mensualidades', 'No monthly fees'), tx('Instalación incluida', 'Installation included'), tx('Soporte estándar', 'Standard support')],
    sin: () => [tx('Módulos avanzados', 'Advanced modules'), tx('Asistente IA', 'AI assistant')] },
  { id: 'permanente-avanzado', nombre: () => tx('Sistema avanzado', 'Advanced system'), precio: 26000, tipo: 'unico',
    incluye: () => [tx('Licencia permanente completa', 'Full permanent license'), tx('Sin mensualidades', 'No monthly fees'), tx('Módulos avanzados y asistente IA', 'Advanced modules and AI assistant'), tx('Soporte prioritario', 'Priority support')] },
];

export const precioTexto = (p: Plan) => `$${p.precio.toLocaleString('en-US')}`;
export const periodoTexto = (p: Plan) =>
  p.tipo === 'mes' ? tx('MXN al mes', 'MXN per month') : p.tipo === 'unico' ? tx('MXN, un solo pago', 'MXN, one payment') : tx('7 días', '7 days');
