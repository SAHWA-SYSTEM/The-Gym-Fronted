// Color, icono y nombre de cada aviso: rojo lo que vence o falló, verde los pagos, azul la agenda, etc.
// Lo comparten el panel del socio y el del gimnasio. El tipo viene del servidor; el título afina
// (una membresía "próxima a vencer" no se ve igual que una renovada).
export interface AvisoBase { type?: string; title?: string; message?: string }
export interface CategoriaAviso { clave: string; es: string; en: string; tono: string; icono: string }

const C = (clave: string, es: string, en: string, tono: string, icono: string): CategoriaAviso => ({ clave, es, en, tono: `var(${tono})`, icono })
const TARJETA = 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 10h20M6 15h3'
const ALERTA = 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.700 3h17a2 2 0 0 0 1.700-3L13.700 3.900a2 2 0 0 0-3.400 0z'
export const CATEGORIAS = {
  vence: C('vence', 'Vencimiento', 'Expiration', '--ui-danger', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2'),
  cobro: C('cobro', 'Pago pendiente', 'Payment due', '--ui-danger', TARJETA),
  pago: C('pago', 'Pago', 'Payment', '--ui-success', TARJETA),
  membresia: C('membresia', 'Membresía', 'Membership', '--ff-tono-rosa', 'M12 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM15.500 12.900 17 22l-5-3-5 3 1.500-9.100'),
  cancelada: C('cancelada', 'Cancelación', 'Cancellation', '--ui-warning', 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 11h18M10 14l4 4M14 14l-4 4'),
  agenda: C('agenda', 'Agenda', 'Schedule', '--ui-info', 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 11h18'),
  rutina: C('rutina', 'Rutina', 'Workout', '--ui-accent', 'M7 6v12M17 6v12M3 9v6M21 9v6M7 12h10'),
  alimentacion: C('alimentacion', 'Alimentación', 'Nutrition', '--ff-tono-naranja', 'M7 3v7a3 3 0 0 0 6 0V3M10 3v18M18 3c-2 1-3 4-3 7h3v11'),
  cliente: C('cliente', 'Socio', 'Member', '--ff-tono-rosa', 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'),
  progreso: C('progreso', 'Progreso', 'Progress', '--ui-accent', 'M3 17l6-6 4 4 8-8M15 7h6v6'),
  venta: C('venta', 'Venta', 'Sale', '--ui-success', 'M3 4h2l2.4 11.2a2 2 0 0 0 2 1.600h7.800a2 2 0 0 0 2-1.500L21 8H6M10 21h.01M17 21h.01'),
  producto: C('producto', 'Inventario', 'Inventory', '--ff-tono-naranja', 'M21 8 12 3 3 8v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8'),
  asistencia: C('asistencia', 'Asistencia', 'Attendance', '--ui-info', 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l4 4-4 4M14 12H4'),
  personal: C('personal', 'Personal', 'Staff', '--ui-accent', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M17 11l2 2 4-4'),
  eliminado: C('eliminado', 'Baja', 'Removed', '--ui-danger', 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'),
  tarifa: C('tarifa', 'Tarifas', 'Prices', '--ff-tono-rosa', 'M20.500 13.500 13 21a2 2 0 0 1-2.800 0L3 13.800V4h9.800l7.700 6.700a2 2 0 0 1 0 2.800zM7.500 8.500h.01'),
  alerta: C('alerta', 'Alerta', 'Alert', '--ui-warning', ALERTA),
  sistema: C('sistema', 'Sistema', 'System', '--ui-muted', 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.700 21a2 2 0 0 1-3.400 0'),
} satisfies Record<string, CategoriaAviso>

const sinAcentos = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function categoriaAviso(n: AvisoBase): CategoriaAviso {
  const titulo = sinAcentos(n.title || '')
  const todo = `${titulo} ${sinAcentos(n.message || '')}`
  let tipo = n.type || ''
  // Avisos viejos sin tipo: se deduce del texto.
  if (!tipo) tipo = /pago|payment|cobro/.test(todo) ? 'payment' : /membres|renov|venc/.test(todo) ? 'membership' : /agenda|cita|clase|reserva|schedule/.test(todo) ? 'schedule' : /cliente|client|progreso|racha/.test(todo) ? 'client' : 'system'
  if (/^(entrada de inventario|ajuste de inventario|producto |alerta: inventario)/.test(titulo)) return /baja|agotado|alerta/.test(titulo) ? CATEGORIAS.alerta : CATEGORIAS.producto
  if (/^(cliente dado de baja|socio eliminado|personal eliminado|tarifa eliminada)/.test(titulo)) return CATEGORIAS.eliminado
  if (/^(personal registrado|datos de personal)/.test(titulo)) return CATEGORIAS.personal
  if (/^tarifas? /.test(titulo)) return CATEGORIAS.tarifa
  if (/^(asistencia de hoy|entrada registrada)/.test(titulo)) return CATEGORIAS.asistencia
  if (/^(venta|apartado|factura) .*cancelad/.test(titulo)) return CATEGORIAS.cancelada
  if (/^venta /.test(titulo)) return CATEGORIAS.venta
  if (tipo === 'payment') return /rechaz|no se pudo|fall|pendiente|adeud|venc|overdue|failed/.test(titulo) ? CATEGORIAS.cobro : CATEGORIAS.pago
  if (tipo === 'membership') return /recordatorio|adeud|pago/.test(titulo) ? CATEGORIAS.cobro : /venc|vence|expir|por terminar/.test(titulo) ? CATEGORIAS.vence : CATEGORIAS.membresia
  if (/aliment|nutrici|dieta/.test(titulo)) return CATEGORIAS.alimentacion
  if (/rutina|entrenamiento|workout/.test(titulo)) return CATEGORIAS.rutina
  if (tipo === 'schedule') return /cancel|quitad|suspend/.test(titulo) ? CATEGORIAS.cancelada : CATEGORIAS.agenda
  if (tipo === 'client') return /progreso|racha|meta|medida|logro/.test(titulo) ? CATEGORIAS.progreso : CATEGORIAS.cliente
  return /alerta|atencion|alert|warning/.test(todo) ? CATEGORIAS.alerta : CATEGORIAS.sistema
}
