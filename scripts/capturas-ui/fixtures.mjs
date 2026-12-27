// Respuestas simuladas de la API para la prueba visual (scripts/capturas-ui). Solo datos de ejemplo, sin personas reales.
const rutas = [];
const r = (metodo, patron, fn) => rutas.push({ metodo, patron, fn });

const hoy = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const lunes = new Date(hoy); lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
const DIAS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const reserva = (id, pos, nombre, extra = {}) => ({ id, posicion: pos, cliente_id: id, nombre, paquete: 'Mensual', paquete_nombre: 'Mensual', fija: false, membresia: true, pagado: true, asistio: false, monto: null, metodo: null, ...extra });
const clases = [
  { id: 1, nombre: 'Spinning', instructor: 'Coach Demo', inicio: '07:00', fin: '08:00', capacidad: 12, ocupados: 4, fijos: 2,
    reservas: [reserva(11, 1, 'Socio Demo Uno', { fija: true }), reserva(12, 2, 'Socio Demo Dos', { fija: true, asistio: true }), reserva(13, 3, 'Socio Demo Tres', { membresia: false, pagado: false, monto: 80, paquete: null, paquete_nombre: null }), reserva(14, 4, 'Socio Con Nombre Muy Largo Para Probar', { fija: true })] },
  { id: 2, nombre: 'Funcional HIIT de alta intensidad', instructor: 'Coach Demo Dos', inicio: '19:00', fin: '20:00', capacidad: 8, ocupados: 0, fijos: 0, reservas: [] },
  // Clase llena con lista de espera (en_espera la manda el backend desde Lista_Espera_Clases).
  { id: 3, nombre: 'Yoga', instructor: 'Coach Demo', inicio: '20:30', fin: '21:30', capacidad: 2, ocupados: 2, fijos: 0, en_espera: 3,
    reservas: [reserva(21, 1, 'Socio Demo Cuatro'), reserva(22, 2, 'Socio Demo Cinco')] },
];

r('GET', /\/api\/gym\/sedes$/, [{ ID_Sede: 1, Sede_Colonia: 'Centro' }, { ID_Sede: 2, Sede_Colonia: 'Norte' }]);
// Auditoría del sistema: roles largos y acciones para revisar que nada se parta ni se recorte.
r('GET', /\/api\/gym\/historiales\/auditoria/, { registros: [
  { id: 1, fecha: '2026-12-18 10:31', usuario: 'Silvestre Gutiérrez', rol: 'GYM_ACCOUNT', sede: 'Centro', modulo: 'clientes', accion: 'Actualizar', descripcion: 'Actualizó los datos del cliente Ana Pérez López y su método de contacto preferido' },
  { id: 2, fecha: '2026-12-18 09:05', usuario: 'Recepción Norte', rol: 'GYM_RECEPTIONIST', sede: 'Norte', modulo: 'pagos', accion: 'Crear', descripcion: 'Registró un pago en efectivo' },
  { id: 3, fecha: '2026-12-17 18:40', usuario: 'Gerente General', rol: 'GYM_MANAGER', sede: 'Centro', modulo: 'membresías', accion: 'Eliminar', descripcion: 'Eliminó una tarifa' },
  ...Array.from({ length: 9 }, (_, i) => ({ id: 4 + i, fecha: `2026-12-1${6 - (i % 6)} 1${i % 10}:15`, usuario: i % 2 ? 'Recepción Norte' : 'Silvestre Gutiérrez', rol: i % 2 ? 'GYM_RECEPTIONIST' : 'GYM_ACCOUNT', sede: i % 2 ? 'Norte' : 'Centro', modulo: ['pagos', 'clientes', 'pos', 'horario'][i % 4], accion: ['Crear', 'Actualizar', 'Eliminar'][i % 3], descripcion: `Movimiento de ejemplo número ${4 + i} para revisar la lista` })),
] });
// Cambio de membresía: correo largo y teléfono para revisar que el contacto parta limpio (sin cortes a media palabra).
r('GET', /\/api\/gym\/cambios-membresia/, { resumen: { cambios: 1, pausadas: 1, recuperadas: 0, eliminadas: 0 }, registros: [
  { ID_Cambio: 1, ID_Inscripto: 5, cliente: 'Socio Con Nombre Muy Largo Para Probar', correo: 'socio.demo.con.correo.muy.largo@ejemplo-gimnasio.com', celular: '+52 81 1234 5678', foto_url: null, sede_pausada: null, sede: 'Centro', sede_membresia: 'Centro', tarifa_anterior: 'Mensual', tarifa_nueva: 'Trimestral todas las sedes', tarifa_actual: 'Trimestral todas las sedes', alcance_anterior: 'Una sede', alcance_nuevo: 'Todas las sedes', estatus_membresia: 'Activa', vencimiento_membresia: '2027-03-01', estado: 'Cambio', recuperable: false, fecha_cambio: '2026-12-18 10:20', fecha_recuperacion: null, registrado_por: 'Recepción Centro', recuperado_por: null },
  { ID_Cambio: 2, ID_Inscripto: 6, cliente: 'Socio Demo Dos', correo: 'demo2@ejemplo.com', celular: null, foto_url: null, sede_pausada: 'Norte', sede: 'Norte', sede_membresia: 'Centro', tarifa_anterior: 'Mensual', tarifa_nueva: null, tarifa_actual: 'Mensual', alcance_anterior: null, alcance_nuevo: null, estatus_membresia: 'Pausada', vencimiento_membresia: null, estado: 'Pausada', recuperable: true, fecha_cambio: '2026-12-17 09:00', fecha_recuperacion: null, registrado_por: 'Gerente General', recuperado_por: null },
] });
// Bitácoras con suficientes filas para revisar que la última tarjeta quede encima de la barra inferior (--fondo).
const NOMBRES = ['Ana Pérez López', 'Socio Con Nombre Muy Largo Para Probar', 'Luis Martínez', 'María Fernanda Garza Treviño', 'Jorge Ríos',
  'Daniela Cantú', 'Roberto Salinas de la Garza', 'Paola Herrera', 'Héctor Villarreal', 'Sofía Elizondo', 'Carlos Ibarra', 'Valeria Montemayor'];
const correoDe = (i) => (i === 1 ? 'socio.demo.con.correo.muy.largo@ejemplo-gimnasio.com' : `socio${i + 1}@ejemplo.test`);
const diaMes = (d) => iso(new Date(hoy.getFullYear(), hoy.getMonth(), Math.min(d, 28)));
const inscripciones = NOMBRES.map((nombre, i) => ({
  ID_Pago: 300 + i, ID_Inscripto: 900 + i, ID_Cliente: 700 + i, nombre, correo: correoDe(i), celular: i % 4 === 3 ? null : `+52 81 1234 56${String(i).padStart(2, '0')}`,
  foto_url: null, fecha_pago: `${diaMes(1 + i)} 10:0${i % 10}:00`, fecha_inscripcion: '2026-10-01', fecha_vencimiento: diaMes(2 + i * 2),
  plan: i % 3 === 0 ? 'Mensual todas las sedes' : 'Mensual', periodo: i % 5 === 4 ? 'Semanal' : 'Mensual', cantidad_meses: 1,
  monto: 650 + i * 10, metodo_pago: ['Efectivo', 'Tarjeta', 'Transferencia'][i % 3], folio: `FF-${String(300 + i).padStart(6, '0')}`,
  saldo_a_pagar: i % 2 ? 150 * i : 0, saldo_a_favor: 0, estatus_inscripcion: i === 4 || i === 8 ? 'Próximo a vencer' : ['Activo', 'Pendiente', 'Inactivo', 'Eliminado temporal'][i % 4],
}));
r('GET', /\/api\/gym\/ingresos/, { inscripciones,
  pagos_confirmados: [0, 0, 1, 2].map((d, i) => ({ id_pago: 900 + i, id_inscripto: 900 + i, monto: 650 + i * 50, fecha_pago: `${iso(new Date(Date.now() - d * 864e5))} 1${i}:20:00` })),
  resumen: { ingresos: 148350, ingresos_dia: 3850, ingresos_semana: 21940.5, ingresos_mes: 148350, clientes: 12, inscripciones: 12, pagos: 212 } });
r('GET', /\/api\/gym\/reactivaciones/, { inscripciones });
r('GET', /\/api\/gym\/asistencias-mes/, () => ({ asistencias: inscripciones.flatMap((x, i) => [1, 3, 5, 8, 10].slice(0, 1 + (i % 5)).map((d) => ({ ID_Inscripto: x.ID_Inscripto, fecha: `${diaMes(d)} 07:30:00` }))) }));
r('GET', /\/api\/gym\/eventos-reservas\/ingresos/, { ingresos_eventos: NOMBRES.map((n, i) => ({
  ID_Ingreso_Evento: 50 + i, ID_Sede: 1, ID_Actividad: 3, ID_Cliente: 700 + i, Nombre: n, Correo_Electronico: correoDe(i),
  Nombre_Evento: i % 2 ? 'Clase especial de yoga al aire libre' : 'Spinning', Fecha_Clase: diaMes(3 + i), Fecha_Pago: `${diaMes(1 + i)} 09:00:00`,
  Monto: 80 + i * 5, Metodo_Pago: i % 2 ? 'Tarjeta' : 'Efectivo', Folio: `EV-${50 + i}` })) });
r('GET', /\/api\/gym\/historiales\/membresias/, { registros: NOMBRES.map((cliente, i) => ({
  id: 80 + i, clienteId: 700 + i, sedeId: 1, cliente, sede: 'Centro', fecha: `${diaMes(1 + i)} 11:00`,
  tipo: ['Inscripción', 'Renovación', 'Cambio', 'Cancelación'][i % 4], anterior: i % 4 === 2 ? 'Mensual' : '', paquete: 'Mensual todas las sedes',
  inicio: diaMes(1 + i), fin: diaMes(28), importe: 650, responsable: i % 2 ? 'Recepción Centro' : 'Gerente General', nota: i === 3 ? 'Cancelación solicitada por cambio de ciudad' : '' })) });
// Ganancias del POS: un producto sin costo (aviso) y uno con margen negativo.
r('GET', /\/api\/gym\/pos\/ganancias/, () => ({ periodo: 'dia', desde: iso(hoy), hasta: iso(hoy), sucursal: 'Centro', gimnasio: 'Gimnasio Demo',
  kpis: { ventas_totales: 1210, costo_total: 640, ganancia_neta: 570, margen_promedio: 47.1, unidades_vendidas: 14, tickets: 6, productos_sin_costo: 1 },
  productos: [
    { id_producto: 1, nombre: 'Agua 1L', sku: 'AG-1', categoria: 'Hidratación', unidades: 8, ingresos: 160, costo_unitario: 9, costo_total: 72, ganancia: 88, margen_pct: 55 },
    { id_producto: 2, nombre: 'Proteína whey sabor vainilla 2 lb', sku: 'PR-2', categoria: 'Suplementos', unidades: 1, ingresos: 750, costo_unitario: 520, costo_total: 520, ganancia: 230, margen_pct: 30.7 },
    { id_producto: 3, nombre: 'Toalla', sku: null, categoria: 'Accesorios', unidades: 2, ingresos: 300, costo_unitario: null, costo_total: 0, ganancia: 300, margen_pct: 100, sin_costo: true },
    { id_producto: 4, nombre: 'Gel energético', sku: 'GE-4', categoria: 'Energía', unidades: 3, ingresos: 0, costo_unitario: 16, costo_total: 48, ganancia: -48, margen_pct: -100 },
  ] }));
r('GET', /\/api\/public\/sucursales$/, [{ ID_Sede: 1, Sede_Colonia: 'Centro', Nombre_Sede: 'Centro', Nombre_Gym: 'Iron Temple Gym', Ciudad: 'Monterrey', Estado: 'Nuevo León', Direccion: 'Calle Ejemplo 100' }, { ID_Sede: 2, Sede_Colonia: 'Norte' }]);
r('GET', /\/api\/gym\/clases-semanales$/, () => ({
  dias: DIAS.map((d, i) => { const f = new Date(lunes); f.setDate(lunes.getDate() + i); return { dia: d, fecha: iso(f), clases: clases }; }),
  paquetes: [{ ID_Precio: 1, Nombre_Paquete: 'Mensual', Precio: 500, Periodo: 'Mensual', Codigo_Paquete: null, Reserva_Fija: true }],
  hoy: iso(hoy), semana: { inicio: iso(lunes), fin: iso(new Date(lunes.getTime() + 6 * 864e5)) },
}));
r('GET', /\/api\/gym\/pos\/productos$/, () => ({ data: [
  { ID_Producto: 1, Nombre: 'Agua 1L', SKU: 'AG-1', Categoria: 'Hidratación', Precio: 20, Costo: 9, Stock: 40, Stock_Minimo: 10, Activo: 1, Reservado: 3, Disponible: 37, imagen_url: null },
  { ID_Producto: 2, Nombre: 'Proteína whey sabor vainilla 2 lb', SKU: 'PR-2', Categoria: 'Suplementos', Precio: 750, Stock: 2, Stock_Minimo: 5, Activo: 1 },
  { ID_Producto: 3, Nombre: 'Toalla', SKU: null, Categoria: 'Accesorios', Precio: 150, Stock: 0, Stock_Minimo: 2, Activo: 1 },
  { ID_Producto: 4, Nombre: 'Barra de proteína chocolate', SKU: 'SNK-BARRA-001', Categoria: 'Snacks', Precio: 30, Costo: 17, Stock: 24, Stock_Minimo: 8, Activo: 1, Reservado: 1, Disponible: 23 },
  { ID_Producto: 5, Nombre: 'Bebida energética 473 ml', SKU: 'ENE-BEBIDA-001', Categoria: 'Energía', Precio: 35, Costo: 21.5, Stock: 5, Stock_Minimo: 6, Activo: 1 },
  { ID_Producto: 6, Nombre: 'Shaker SAHWA 700 ml con compartimento', SKU: 'ACC-SHAKER-001', Categoria: 'Accesorios', Precio: 189.5, Costo: 96, Stock: 11, Stock_Minimo: 3, Activo: 1 },
  { ID_Producto: 7, Nombre: 'Creatina 300 g', SKU: 'SUP-CREATI-001', Categoria: 'Suplementos', Precio: 420, Costo: 445, Stock: 7, Stock_Minimo: 3, Activo: 0 },
] }));
r('GET', /\/api\/gym\/pos\/ventas$/, { data: [
  { ID_Venta: 128, Total: 30, Metodo_Pago: 'efectivo', Estatus: 'Pagada', Fecha_Venta: `${iso(hoy)} 18:42:00`, socio: 'Ana Pérez López',
    articulos: [{ nombre: 'Agua 1L', cantidad: 1 }, { nombre: 'Barra de proteína chocolate', cantidad: 2 }, { nombre: 'Toalla', cantidad: 1 }, { nombre: 'Gel', cantidad: 1 }] },
  { ID_Venta: 127, Total: 750, Metodo_Pago: 'tarjeta', Estatus: 'Pagada', Fecha_Venta: `${iso(hoy)} 12:05:00`, socio: null, articulos: [{ nombre: 'Proteína whey sabor vainilla 2 lb', cantidad: 1 }] },
  { ID_Venta: 126, Total: 40, Metodo_Pago: 'transferencia', Estatus: 'Cancelada', Motivo_Cancelacion: 'Cobro duplicado', Fecha_Venta: `${iso(hoy)} 09:10:00`, socio: null, articulos: [{ nombre: 'Agua 1L', cantidad: 2 }] },
], resumen: [{ metodo: 'efectivo', ventas: 1, total: 30 }, { metodo: 'tarjeta', ventas: 1, total: 750 }], canceladas: { ventas: 1, total: 40 } });
r('GET', /\/api\/gym\/pos\/corte/, () => ({ fecha: iso(hoy), desde: iso(hoy), hasta: iso(hoy), generado_en: `${iso(hoy)} 19:00:00`, sucursal: 'Centro', gimnasio: 'SAHWA', responsable: 'Recepción',
  por_metodo: { efectivo: { ventas: 1, total: 30 }, tarjeta: { ventas: 1, total: 750 }, transferencia: { ventas: 0, total: 0 } }, total: 780, tickets: 2, unidades: 2,
  canceladas: { ventas: 1, total: 40, lista: [{ folio: 126, fecha: `${iso(hoy)} 09:10:00`, metodo: 'transferencia', total: 40, motivo: 'Cobro duplicado' }] },
  productos: [{ id_producto: 2, nombre: 'Proteína whey sabor vainilla 2 lb', sku: 'PR-2', unidades: 1, ingresos: 750 }, { id_producto: 4, nombre: 'Barra de proteína chocolate', sku: 'SNK-BARRA-001', unidades: 1, ingresos: 30 }] }));
const apartadoDemo = { ID_Apartado: 7, Codigo: 'K7M2QX', Total: 70, Estatus: 'Pendiente', Vence_En: `${iso(new Date(hoy.getTime() + 864e5))} 18:00:00`,
  created_at: `${iso(hoy)} 10:00:00`, ID_Inscripto: 5, socio: 'Ana Pérez López', sede: 'Centro',
  detalle: [{ ID_Producto: 1, Nombre: 'Agua 1L', Cantidad: 2, Precio_Unitario: 20, Subtotal: 40 }, { ID_Producto: 4, Nombre: 'Barra de proteína chocolate', Cantidad: 1, Precio_Unitario: 30, Subtotal: 30 }] };
r('GET', /\/api\/gym\/pos\/apartados/, { data: [apartadoDemo, { ...apartadoDemo, ID_Apartado: 6, Codigo: 'P3TR8W', socio: 'Beto Ruiz', Total: 750,
  detalle: [{ ID_Producto: 2, Nombre: 'Proteína whey sabor vainilla 2 lb', Cantidad: 1, Precio_Unitario: 750, Subtotal: 750 }] }], pendientes: 2 });
r('GET', /\/api\/member\/productos$/, { disponible: true, sede: { id: 1, nombre: 'Centro' }, vigencia_horas: 48, max_por_producto: 10, max_pendientes: 3, productos: [
  { id: 1, nombre: 'Agua natural 1 L', categoria: 'Hidratación', precio: 20, imagen_url: null, disponible: 10, pocos: false },
  { id: 2, nombre: 'Proteína whey sabor vainilla 2 lb', categoria: 'Suplementos', precio: 750, imagen_url: null, disponible: 2, pocos: true },
  { id: 3, nombre: 'Toalla de microfibra', categoria: 'Accesorios', precio: 150, imagen_url: null, disponible: 0, pocos: false },
  { id: 4, nombre: 'Barra de proteína chocolate', categoria: 'Snacks', precio: 30, imagen_url: null, disponible: 10, pocos: false },
  { id: 5, nombre: 'Bebida energética', categoria: 'Energía', precio: 35, imagen_url: null, disponible: 6, pocos: false },
] });
r('GET', /\/api\/member\/apartados$/, { apartados: [apartadoDemo,
  { ...apartadoDemo, ID_Apartado: 5, Codigo: 'H4N9ZD', Estatus: 'Cobrado', Total: 20, detalle: [{ ID_Producto: 1, Nombre: 'Agua 1L', Cantidad: 1, Precio_Unitario: 20, Subtotal: 20 }] },
  { ...apartadoDemo, ID_Apartado: 4, Codigo: 'W2C6LM', Estatus: 'Vencido', Total: 150, detalle: [{ ID_Producto: 3, Nombre: 'Toalla', Cantidad: 1, Precio_Unitario: 150, Subtotal: 150 }] }] });
r('POST', /\/api\/member\/apartados$/, { ...apartadoDemo, ID_Apartado: 8, Codigo: 'R8V4TB', Total: 40 });
r('POST', /\/api\/gym\/pos\/ventas$/, { ID_Venta: 129, Total: 30, Metodo_Pago: 'efectivo', Estatus: 'Pagada', Fecha_Venta: `${iso(hoy)} 19:00:00`,
  detalle: [{ Nombre: 'Agua 1L', Cantidad: 1, Subtotal: 20 }] });
const apariencia = { ropa: { cabeza: 'flor', cuerpo: 'playera' }, escenario: 'playa', etapa: null };
r('GET', /\/api\/member\/dashboard$/, () => ({
  inscripcion_id: 5, inscripciones: [{ id: 5, gimnasio: 'Gimnasio Demo', sede: 'Centro' }, { id: 6, gimnasio: 'Gimnasio Demo', sede: 'Norte' }],
  cliente: { id: 5, nombre: 'Socio Demo' },
  gimnasio: { nombre: 'Gimnasio Demo', sede: 'Centro', abierto: true, horario_hoy: '06:00 - 22:00', direccion: 'Calle Demo 100', municipio: 'Monterrey' },
  membresia: { plan: 'Mensual', vencimiento: iso(new Date(hoy.getTime() - 3 * 864e5)), saldo_pendiente: 500, estado: 'Pendiente', fecha_inscripcion: '2026-10-01' },
  mascota: { tipo: 'pinguino', genero: 'F', nombre: 'Pingu', nivel: 'Nivel 2', apariencia },
  asistencia: { fechas_mes: fechasAsistidas(), fechas_sin_apertura_mes: fechasSinApertura(), dias_acumulados: 22, asistio_hoy: true, mejor_racha: 22 }, clases_reservadas: 1,
  actividades: [{ fecha: iso(new Date(hoy.getTime() + 864e5)), reservada: true, precio: 0, nombre: 'Yoga', hora: '08:00', instructor: 'Laura Demo' }, { fecha: iso(new Date(hoy.getTime() + 2 * 864e5)), reservada: false, precio: 80, nombre: 'Box', hora: '19:00', instructor: 'Raúl Demo' }],
}));
const lugar = (puesto, socio, dias, tipo, nombre, a = null, soy_yo = false) => ({ puesto, socio, soy_yo, dias, mascota: { tipo, genero: puesto % 2 ? 'M' : 'F', nombre, apariencia: a } });
const ranking = { sede: 'Centro', total: 24, lista: [
  lugar(1, 'Luisa M.', 212, 'zorro', 'Fuego', { ropa: { espalda: 'capa', cabeza: 'corona' }, escenario: 'podio', etapa: null }), lugar(2, 'Jorge T.', 128, 'oso_pardo', 'Bruno', { ropa: { cuello: 'medalla' }, escenario: 'ciudad', etapa: 3 }),
  lugar(3, 'Ana P.', 64, 'gato', 'Michi', { ropa: { cuerpo: 'jersey' }, escenario: 'espacio', etapa: null }), lugar(4, 'Socio D.', 22, 'pinguino', 'Pingu', apariencia, true), lugar(5, 'Raúl G.', 15, 'panda', 'Bambú'), lugar(5, 'Sofía R.', 15, 'conejo', 'Copo'), lugar(7, 'Iván L.', 4, 'rana', 'Croac')] };
r('GET', /\/api\/member\/mascota\/ranking$/, { ...ranking, mi_lugar: ranking.lista[3] });
r('PUT', /\/api\/member\/mascota\/apariencia$/, { ok: true, apariencia });
r('GET', /\/api\/(gym|coach)\/mascotas\/ranking$/, { ...ranking, mi_lugar: null, lista: ranking.lista.map((l, i) => ({ ...l, soy_yo: false, cliente_id: 70 + i })) });
r('GET', /\/api\/gym\/stripe\/cuenta$/, { conectada: true, charges_enabled: true, payouts_enabled: false, nombre: 'Gimnasio Demo', cuenta: 'acct_••••1234', conectada_desde: '2026-11-01' });
r('GET', /\/api\/gym\/facturacion\/estado$/, { configurado: true, proveedor: 'facturama', sandbox: true, datos_fiscales: false });
r('GET', /\/api\/gym\/facturacion\/datos-fiscales$/, { datos: null });

const inscripcion = { ID_Inscripto: 5, ID_Cliente: 77, ID_Precio: 1, Nombre: 'Socio', Apellido_P: 'Demo', Apellido_M: '', Estatus: 'Pendiente', Fecha_Vencimiento: '2026-12-01', Precio: 500, Nombre_Paquete: 'Mensual', Periodo: 'Mensual', Cantidad_Meses: 1,
  pagos: [['2026-11-01', 'Efectivo'], ['2026-10-01', 'Stripe'], ['2026-09-01', 'Transferencia']].map(([Fecha_Pagada, Tipo_Pago], i) => ({ ID_Pago: 40 - i, Fecha_Pagada, Tipo_Pago, Cantidad_Pagada: 500, Estatus: 'Pagado' })),
  proyeccion: { origen: 'corte', dia_corte: 1, cortes: ['2027-01-01', '2027-02-01', '2027-03-01'], corte_tras_pendientes: '2027-01-01' } };
r('GET', /\/api\/gym\/clientes\/5\/pagos$/, inscripcion);
// Cobro de ejemplo (recibo): folio largo a propósito para comprobar que no se corta.
r('POST', /\/api\/gym\/clientes\/5\/pagos$/, { folio: 'EF-20261218-000123-DEMO-REF', monto: 500, fecha: iso(hoy), plan: 'Mensual', gimnasio: { nombre: 'Gimnasio Demo' } });
r('GET', /\/api\/gym\/clientes\/tarifas$/, [{ ID_Precio: 1, Nombre_Paquete: 'Mensual', Precio: 500, Periodo: 'Mensual', Cantidad_Meses: 1 }]);
r('GET', /\/api\/gym\/clientes\/5\/cobro-automatico$/, { disponible: true, estado: 'activo', tarjeta: 'visa •••• 4242', autorizado_en: '2026-12-01', ultimo_periodo: null, intentos: 0, ultimo_error: null, cargos: [] });
r('GET', /\/api\/gym\/clientes\/5\/congelamiento$/, { disponible: true, activo: null, max_dias: 90 });
// Listado de clientes y pagos: un socio en cada estado, nombres largos, sin teléfono y primer pago pendiente.
r('GET', /\/api\/gym\/clientes$/, () => [
  ['Silvestre Demo', 'Gutiérrez', '', 'Activo', 22, 'SAHWA Emiliano Quincenal'], ['María Fernanda de la Cruz', 'Villarreal', 'Montemayor', 'En tolerancia', -2, 'Mensual todas las sedes con clases'],
  ['Tomás', 'Ávila', 'Quintero', 'Activo', 262, 'Anual'], ['Camila', 'Vargas', '', 'Próximo a vencer', 3, 'Mensual'], ['Beto', 'Ruiz', '', 'Pendiente', 31, 'Mensual', true],
  ['Diego', 'Flores', 'Morales', 'Pendiente', -6, 'Mensual'], ['Alejandra', 'Ponce', 'Lara', 'Inactivo', -17, 'Mensual'], ['Iván', 'Delgado', 'Rosales', 'Inactivo', -116, 'SAHWA Emiliano Quincenal'],
  ['Regina', 'Mejía', 'Cabrera', 'Activo', 40, 'Mensual'], ['Elena', 'Tapia', 'Villarreal', 'Activo', 12, 'Trimestral'], ['Luis', 'Hernández', '', 'Congelado', 15, 'Mensual'], ['Sofía', 'Elizondo', '', 'Próximo a vencer', 1, 'Mensual'],
].map(([Nombre, Apellido_P, Apellido_M, Estatus, dias, Nombre_Paquete, primero], i) => ({
  ID_Inscripto: i ? 60 + i : 5, ID_Cliente: 77 + i, ID_Precio: 1, ID_Sede: 1, Nombre, Apellido_P, Apellido_M, Estatus, Nombre_Paquete, Precio: 500, Periodo: 'Mensual', Nombre_Sede: 'Centro',
  Correo_Electronico: i === 1 ? 'socio.demo.con.correo.muy.largo@ejemplo-gimnasio.com' : `socio${i + 1}@ejemplo.test`, Celular: i % 4 === 3 ? null : `81123456${String(i).padStart(2, '0')}`,
  Fecha_Inscripcion: '2026-10-01', Fecha_Vencimiento: iso(new Date(hoy.getTime() + dias * 864e5)), dias_para_vencer: primero || Estatus === 'Congelado' ? null : dias, dias_vencido: Math.max(0, -dias),
  es_primer_pago: !!primero, foto_url: null,
})));
// Credenciales, rostro y passkeys (datos de ejemplo; el QR es un código ficticio).
const credencial = (tipo, extra) => ({
  tipo, rol_clave: tipo === 'personal' ? 'GYM_RECEPCIONIST' : 'MEMBER',
  // Nombres largos a propósito: la credencial debe ajustarlos sin cortar ni desbordar.
  nombre: tipo === 'personal' ? 'Recepción Demo con Nombre Muy Largo' : 'Socia Demostración Fernández Valenzuela', foto: null, estatus: 'Activo',
  detalle: tipo === 'personal' ? 'Recepción' : 'Mensual', folio: tipo === 'personal' ? 'P-000103' : 'S-001001',
  vigencia: tipo === 'personal' ? null : iso(new Date(hoy.getTime() + 30 * 864e5)),
  codigo_qr: tipo === 'personal' ? 'FFP-103-000000000000000000000000' : 'f'.repeat(64),
  gimnasio: { nombre: 'Gimnasio Demo Centro de Alto Rendimiento', logo: null }, sede: { id: 1, nombre: 'Centro' }, ...extra,
});
r('GET', /\/api\/(personal|coach)\/mi-credencial$/, credencial('personal'));
r('GET', /\/api\/gym\/mi-credencial$/, credencial('personal', { rol_clave: 'GYM_ACCOUNT', nombre: 'Dueño Demo', detalle: 'Dueño', folio: 'D-000001', codigo_qr: 'FFD-1-000000000000000000000000' }));
r('GET', /\/api\/member\/credencial$/, credencial('socio'));
r('GET', /\/api\/gym\/clientes\/\d+\/credencial$/, credencial('socio'));
r('GET', /\/api\/gym\/dashboard\/consolidado$/, { fecha: iso(hoy), sedes: [
  { sede_id: 1, sede: 'Centro', clientes_vigentes: 212, por_vencer_7_dias: 14, vencidos: 9, altas_mes: 21, ingresos_hoy: 3850, ingresos_mes: 148350, asistencias_hoy: 37 },
  { sede_id: 2, sede: 'Norte · Plaza Las Palmas', clientes_vigentes: 96, por_vencer_7_dias: 0, vencidos: 12, altas_mes: 8, ingresos_hoy: 1200, ingresos_mes: 61200, asistencias_hoy: 18 }],
  totales: { clientes_vigentes: 308, por_vencer_7_dias: 14, vencidos: 21, altas_mes: 29, ingresos_hoy: 5050, ingresos_mes: 209550, asistencias_hoy: 55 } });
// Inicio de cada rol
const demoGym = { nombre: 'Iron Temple Gym', logo_url: null, portada_url: null };
r('GET', /\/api\/gym\/identidad-visual$/, { gimnasio: demoGym, sede: { nombre: 'Centro', descripcion: 'Fuerza, clases y box en el centro de la ciudad.', calle: 'Av. Juárez', numero_ext: '1204', colonia: 'Centro', municipio: 'Monterrey', entidad: 'Nuevo León', codigo_postal: '64000', latitud: null, longitud: null } });
r('GET', /\/api\/gym\/perfil$/, { perfil: { nombreGimnasio: demoGym.nombre, descripcionGimnasio: 'Fuerza, clases y box en el centro de la ciudad.', calle: 'Av. Juárez', numExt: '1204', colonia: 'Centro', municipio: 'Monterrey', entidad: 'Nuevo León' }, sede_nombre: 'Centro', logo_url: null, portada_url: null });
r('GET', /\/api\/gym\/estado$/, { estado: { abierto: true, motivo: 'Horario regular', apertura: '06:00', cierre: '22:00' } });
r('GET', /\/api\/auth\/estado-cuenta$/, { cuenta: { activo: true, estado: 'activo' } });
r('GET', /\/api\/gym\/asistencias-semana$/, () => ({ semana_inicio: iso(lunes), asistencias: Array.from({ length: 7 }, (_, d) => d).filter((d) => lunes.getTime() + d * 864e5 <= Date.now())
  .flatMap((d) => Array.from({ length: [31, 38, 27, 35, 40, 22, 9][d] }, (_, i, n = [31, 38, 27, 35, 40, 22, 9][d]) => ({ ID_Inscripto: i < 6 ? 900 + i : i >= n - 6 ? 912 - (n - i) : 1000 + i, fecha: iso(new Date(lunes.getTime() + d * 864e5)) }))) }));
r('GET', /\/api\/gym\/onboarding$/, { completados: 4, total: 6, completo: false, pasos: [
  ['sede', 'Configura tu sede', 'Dirección, horario y datos de la sucursal.', true], ['tarifas', 'Crea tus tarifas', 'Membresías, visitas y paquetes.', true],
  ['personal', 'Agrega a tu equipo', 'Recepción, gerentes y entrenadores.', true], ['clases', 'Publica tus clases', 'Horario semanal para que reserven.', false],
  ['stripe', 'Conecta los pagos en línea', 'Stripe para que paguen desde la app.', false], ['cliente', 'Registra tu primer cliente', 'Recibe su QR de acceso.', true],
].map(([clave, titulo, detalle, hecho]) => ({ clave, titulo, detalle, hecho, ruta: 'dashboard' })) });
r('GET', /\/api\/passkeys$/, { disponible: true, passkeys: [{ id: 1, nombre: 'Teléfono Android', creada_en: '2026-12-01 10:00:00', ultimo_uso_en: null }] });
r('GET', /\/api\/(member\/biometria|gym\/clientes\/\d+)\/rostro$/, { disponible: true, registrado: false, consentimiento_en: null, modelo: 'face-api-128-v1', passkeys: 1 });

// Estadísticas (Reportes del gimnasio y del socio): mes actual con asistencias, faltas y hoy.
const diasDelMes = () => {
  const anio = hoy.getFullYear(); const mes = hoy.getMonth();
  const vacios = new Date(anio, mes, 1).getDay(); // la semana empieza en domingo, igual que el backend
  const total = new Date(anio, mes + 1, 0).getDate();
  const dias = Array.from({ length: vacios }, () => ({ estado: 'vacio' }));
  for (let d = 1; d <= total; d++) {
    // Domingos sin apertura (luna): no cuentan como falta ni rompen la racha.
    const domingo = new Date(anio, mes, d).getDay() === 0;
    const estado = d === hoy.getDate() ? 'hoy' : d > hoy.getDate() ? 'futuro' : domingo ? 'cerrado' : d % 3 === 0 ? 'falto' : 'asistio';
    dias.push({ dia: d, estado });
  }
  return dias;
};
const fechasSinApertura = () => {
  const anio = hoy.getFullYear(); const mes = hoy.getMonth(); const total = new Date(anio, mes + 1, 0).getDate();
  return Array.from({ length: total }, (_, i) => new Date(anio, mes, i + 1)).filter((f) => f.getDay() === 0).map(iso);
};
const fechasAsistidas = () => diasDelMes().filter((x) => x.estado === 'asistio').map((x) => iso(new Date(hoy.getFullYear(), hoy.getMonth(), x.dia)));
r('GET', /\/api\/gym\/clientes\/77\/estadisticas$/, () => ({
  user: { nombre: 'Socio Demo', id: 77, pesoInicial: '82 kg', pesoActual: '78 kg', estatura: '1.75 m', grasaCorporal: '21 %', masaMuscular: '34 kg',
    aguaCorporal: '55 %', imc: '25.5', aumentoFuerza: '+12 %', caloriasPromedio: '2,100', inscripcion: '01/10/2026', celular: '000 000 0000',
    correo: 'socio@ejemplo.test', asistenciaPorcentaje: 64, proximoCorte: '01/01/2027', fechaPagada: '01/12/2026', saldoAPagar: '$500.00', saldoAFavor: '$0.00',
    eficienciaMuscular: 'Buena', eficienciaMuscularPorcentaje: 70 },
  rachaInfo: { dias: 18, rachaActual: 4, mejorRacha: 6, nombreMascota: 'Toby', nivelMascota: 'Nivel 3', tipoMascota: 'perro', generoMascota: 'M' },
  calendario: diasDelMes(), anio: hoy.getFullYear(), mes: hoy.getMonth() + 1, fechasSinAperturaMes: fechasSinApertura(),
}));
r('GET', /\/api\/member\/estadisticas$/, () => ({
  cliente: { id: 5, nombre: 'Socio Demo', peso: 78, estatura: 175, edad: 30 },
  mascota: { tipo: 'pinguino', genero: 'F', nombre: 'Pingu', nivel: 'Nivel 2', apariencia },
  medidas: null, fecha_inscripcion: '2026-10-01',
  asistencia: { fechas: fechasAsistidas(), dias_acumulados: 22, asistio_hoy: true, fechas_sin_apertura_mes: fechasSinApertura(), hoy_sin_apertura: false },
}));
r('GET', /\/api\/member\/calculos$/, () => ({ registros: [78, 79.5, 81, 82.4, 84].map((Peso, i) => ({ ID_Calculo: 9 - i, Peso, Altura: 175, Edad: 30, Genero: 'male', Grasa_Corporal: 19 + i, Masa_Muscular: 36 - i * 0.4, IMC: 25.5, Pecho: 102 + i, Cintura: 86 + i, Calorias_Meta: 2300, Agua_Litros: 2.7, One_RM: 90 - i * 5, Fecha_Medicion: iso(new Date(hoy.getTime() - i * 14 * 864e5)) })) }));
// Historial de pagos del socio (recibo descargable).
r('GET', /\/api\/member\/pagos\/cobro-automatico$/, { disponible: true, activo: true, estado: 'activo', dias_antes: 1, tarjeta: 'visa 4242', ultimo_error: null });
r('GET', /\/api\/member\/pagos$/, () => ({ pago_en_linea: true, pago_en_recepcion: true, cobros_pendientes: [], membresia: { plan: 'Mensual Centro', precio: 650, periodo: 'Mensual', cantidad_meses: 1, estado: 'Activo', dias_restantes: 22, fecha_inscripcion: '2026-01-15', fecha_vencimiento: '2027-01-15', saldo_pendiente: 0, saldo_a_favor: 50 }, pagos: [[0, 'Mensualidad', 'Mensual Centro', 650, 'Efectivo', 'pagado'], [9, 'Producto', null, 85, 'Efectivo', 'pagado'], [32, 'Mensualidad', 'Mensual Centro', 650, 'Stripe', 'pagado'], [40, 'Visita a clase', null, 60, 'Stripe', 'cancelado'], [63, 'Mensualidad con recargo por atraso', 'Mensual todas las sedes con clases', 1700, 'Transferencia', 'pagado']]
  .map(([d, concepto, plan, monto, metodo, estado], i) => ({ id: 41 - i, fecha: iso(new Date(Date.now() - d * 864e5)), concepto, plan, monto, folio: `FF-0000${41 - i}`, metodo, estado })) }));
// Asistencia facial: registro alternativo y acciones rápidas con el socio (agenda de la sede).
r('GET', /\/api\/gym\/control-acceso\/buscar$/, { clientes: [{ id_inscripto: 5, nombre: 'Socio Demo', correo: null, estatus: 'Activo', sede_registro: 1 }] });
r('POST', /\/api\/gym\/control-acceso\/registrar$/, { registrado: true, duplicado: false, permitido: true, bloqueado: false, id_inscripto: 5, nombre: 'Socio Demo', estatus: 'Activo', sede_registro: 1, sede_escaneo: 1, mensaje: 'Entrada registrada' });
r('GET', /\/api\/gym\/control-acceso\/agenda-socio$/, { id_inscripto: 5, reservas: [
  { id_reserva: 1, tipo: 'clase', nombre: 'Spinning', fecha: iso(hoy), horario: '07:00 - 08:00', instructor: 'Coach Demo', codigo_qr: null, pagado: true, asistio: true, es_hoy: true },
  { id_reserva: 2, tipo: 'evento', nombre: 'Carrera nocturna 5K por la ciudad', fecha: iso(hoy), horario: '19:00 - 21:00', instructor: 'Coach Demo Dos', codigo_qr: 'EVT-DEMO1', pagado: false, asistio: false, es_hoy: true },
  { id_reserva: 3, tipo: 'clase', nombre: 'Yoga', fecha: '2026-12-22', horario: '20:30 - 21:30', instructor: null, codigo_qr: null, pagado: false, asistio: false, es_hoy: false },
] });

// Panel del entrenador: resumen con clases/eventos propios de hoy y agenda de 7 días.
const claseCoach = (id, nombre, inicio, fin, mia, tipo = 'clase', reservas = 6, capacidad = 12, asistieron = 2) => ({
  id, nombre, categoria: tipo === 'evento' ? 'Evento' : 'Clase semanal', inicio, fin, instructor: mia ? 'Carlos Ruiz' : 'Diana Paz',
  instructor_id: mia ? 201 : 202, mia, tipo, capacidad, reservas, asistieron, ubicacion: 'Salón 2', semanal: tipo === 'clase',
});
// Imágenes dibujadas para ver portadas y fotos sin usar archivos reales.
const dibujo = (ancho, alto, dentro) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="xMidYMid slice">${dentro}</svg>`)}`.replace(/'/g, '%27');
const coachFoto = dibujo(200, 200, '<rect width="200" height="200" fill="#3f6f8f"/><circle cx="100" cy="78" r="36" fill="#e8c3a0"/><path d="M30 200c0-46 31-72 70-72s70 26 70 72" fill="#1d2b3a"/>');
const coachPortada = dibujo(1200, 400, '<rect width="1200" height="400" fill="#24455c"/><circle cx="960" cy="120" r="190" fill="#e08a3c"/><path d="M0 400 340 150l220 160 200-120 440 210z" fill="#13222f"/>');
const gymPortada = dibujo(1200, 600, '<rect width="1200" height="600" fill="#5a4634"/><path d="M0 420h1200v180H0z" fill="#2a2019"/><path d="M100 380h260M480 380h260M860 380h260" stroke="#d9d2c8" stroke-width="26"/>');
r('GET', /\/api\/coach\/resumen$/, () => ({
  sede_info: { nombre: 'SAHWA', sede: 'Emiliano Zapata Norte', logo_url: coachFoto, portada_url: gymPortada, direccion: 'Av. Principal 120', ciudad: 'Centro, Monterrey', abierto: true, horario_hoy: '06:00 - 22:00' },
  entradas_hoy: [['Laura Méndez Garza', '18:42'], ['Jorge Salas', '18:30'], ['María Fernanda Domínguez de la Garza', '18:05'], ['Beto Ruiz', '17:51'], ['Ana Torres', '17:20']].map(([nombre, hora], i) => ({ id: 30 + i, nombre, foto: null, hora })),
  horas: [[6, 34], [7, 58], [8, 41], [9, 22], [10, 12], [12, 9], [13, 14], [16, 20], [17, 47], [18, 73], [19, 66], [20, 38], [21, 11]].map(([hora, total]) => ({ hora, total })),
  por_vencer: { total: 3, socios: [['Ana Torres', 0], ['Beto Ruiz', 1], ['Laura Méndez Garza', 5]].map(([nombre, d], i) => ({ id: 40 + i, nombre, foto: null, vencimiento: iso(new Date(Date.now() + d * 864e5)) })) },
  entrenador: { id: 201, nombre: 'Carlos Ruiz Medina', foto: coachFoto, portada: coachPortada }, gimnasio: 'SAHWA Emiliano Zapata', sede_id: 1,
  sedes: [{ id: 1, nombre: 'SAHWA Emiliano Zapata Norte' }, { id: 2, nombre: 'Centro' }],
  series: {
    asistencias: [31, 28, 35, 40, 22, 9, 30, 33, 29, 38, 42, 25, 11, 37].map((total, i) => ({ fecha: iso(new Date(Date.now() - (13 - i) * 864e5)), total })),
    sesiones: [2, 4, 1, 6, 3, 0, 5, 4, 2, 7, 6, 3, 0, 4].map((total, i) => ({ fecha: iso(new Date(Date.now() - (13 - i) * 864e5)), total })),
  },
  kpis: { atencion_total: 7, socios: 148, socios_otra_sede: 2, socios_activos: 121, asistencias_hoy: 37, clases_hoy: 4, mensajes_30d: 9, planes_activos: 18, sesiones_7d: 42 },
  atencion: [{ id: 5, nombre: 'Laura Méndez', foto: null, ultima_asistencia: iso(new Date(Date.now() - 12 * 864e5)) }],
  actividad: [{ id: 1, cliente_id: 5, nombre: 'Jorge Salas', foto: null, plan: 'Fuerza 4 días', sesion: 'Pierna', fecha: iso(hoy), esfuerzo: 8, comentario: 'Buen ritmo' }],
  dias_seguimiento: 10, preferencias: {},
  clases_hoy: [claseCoach(1, 'Spinning', '07:00', '08:00', true), claseCoach(2, 'Yoga flow', '09:00', '10:00', false),
    claseCoach(3, 'Carrera 5K del gimnasio', '18:00', '20:00', true, 'evento', 24, 40, 0), claseCoach(4, 'HIIT', '20:00', '21:00', false)],
}));
r('GET', /\/api\/coach\/agenda$/, (_r, q) => ({ sede_id: 1, dias: Array.from({ length: 7 }, (_, d) => {
  const base = q && q.get && q.get('desde') ? new Date(`${q.get('desde')}T12:00:00`) : hoy;
  const f = new Date(base.getTime() + d * 864e5);
  const fecha = f.toLocaleDateString('en-CA', { timeZone: 'America/Monterrey' });
  const esHoy = fecha === hoy.toLocaleDateString('en-CA', { timeZone: 'America/Monterrey' });
  return { fecha, clases: esHoy
    ? [claseCoach(1, 'Spinning', '07:00', '08:00', true), claseCoach(3, 'Carrera 5K del gimnasio', '18:00', '20:00', true, 'evento', 24, 40, 0), claseCoach(4, 'HIIT', '20:00', '21:00', false)]
    : d % 3 === 0 ? [] : [claseCoach(10 + d, 'Spinning', '07:00', '08:00', true, 'clase', 4, 12, 0),
      claseCoach(20 + d, 'Yoga flow', '09:00', '10:00', false, 'clase', 12, 12, 0), claseCoach(30 + d, 'Entrenamiento funcional', '09:30', '10:30', false, 'clase', 7, 15, 0)] };
}) }));

r('GET', /\/api\/coach\/clientes$/, () => ({ sede_id: 1, clientes: [
  ['Laura Méndez Garza', 'Activo', 'Mensual Centro', 72.4, 12, 'Fuerza 4 días'], ['Jorge Salas', 'Próximo a vencer', 'Trimestral', 88, 1, null],
  ['María Fernanda de la Cruz Villarreal', 'Activo', 'Anual con clases incluidas', null, 3, 'Hipertrofia'], ['Beto Ruiz', 'Vencido', 'Visita', 64.25, 30, null],
].map(([nombre, estatus, plan, peso, dias, rutina], i) => ({ id: 30 + i, nombre, foto: null, estatus, plan, vencimiento: iso(new Date(Date.now() + (20 - i * 9) * 864e5)),
  ultima_asistencia: iso(new Date(Date.now() - dias * 864e5)), peso, peso_fecha: iso(hoy), plan_entrenamiento: rutina }))
}));

// Expediente: 30 completo (con lesión), el resto vacío.
r('GET', /\/api\/coach\/clientes\/\d+$/, (ruta) => {
  const id = Number(ruta.split('/').pop()); const lleno = id === 30;
  return {
    cliente: { id, nombre: lleno ? 'Laura Méndez Garza' : 'Jorge Salas', foto: null, celular: '8112345678', correo: 'socio@ejemplo.com', edad: 31, estatus: lleno ? 'Activo' : 'Próximo a vencer',
      vencimiento: iso(new Date(Date.now() + 20 * 864e5)), membresia: lleno ? 'Mensual Centro' : 'Trimestral', sede_origen: lleno ? 'SAHWA Emiliano Zapata Norte' : null },
    resumen_asistencia: { ultima: iso(new Date(Date.now() - (lleno ? 2 : 12) * 864e5)), dias_30: lleno ? 11 : 1, dias_60: lleno ? 19 : 4 },
    plan_actual: lleno ? { id: 9, nombre: 'Fuerza 4 días', nivel: 'intermedio', inicio: iso(new Date(Date.now() - 18 * 864e5)), fin: null, entrenador: 'Carlos Ruiz' } : null,
    expediente: lleno ? { disponible: true, objetivo: 'bajar_grasa', objetivo_detalle: 'Bajar 5 kg y mejorar postura para su carrera de 10 km', objetivo_fecha: iso(new Date(Date.now() + 90 * 864e5)), nivel: 'intermedio',
      lesiones: 'Esguince de tobillo izquierdo (2025), ya dado de alta.', restricciones: 'Evitar saltos los primeros dos meses.', condiciones: null, contacto_emergencia: 'Ana Garza (mamá) · 81 1000 0000',
      actualizado: `${iso(hoy)} 10:00:00`, actualizado_por: 'Carlos Ruiz' }
      : { disponible: true, objetivo: null, objetivo_detalle: null, objetivo_fecha: null, nivel: null, lesiones: null, restricciones: null, condiciones: null, contacto_emergencia: null, actualizado: null, actualizado_por: null },
    medidas: lleno ? [[0, 71.2, 27.5, 30.1, 79], [14, 72.0, 28.1, 29.8, 80], [35, 73.1, 29.0, 29.5, 82], [56, 73.8, 29.6, 29.2, 83], [84, 75.0, 30.4, 29.0, 85]]
      .map(([d, peso, grasa, musculo, cintura], i) => ({ id: 100 - i, fecha: iso(new Date(Date.now() - d * 864e5)), peso, altura: 165, grasa, musculo, pecho: null, cintura, brazo: null, piernas: null })) : [],
    records: lleno ? [['Sentadilla', [50, 55, 55, 60, 65]], ['Press de banca', [30, 32.5, 35, 35]], ['Peso muerto rumano', [40, 45]], ['Dominadas', [null, null, null]]]
      .flatMap(([ej, cargas], k) => cargas.map((peso, i) => ({ id: k * 10 + i + 1, ejercicio: ej, peso, reps: peso === null ? 4 + i : 8 - (i % 2), fecha: iso(new Date(Date.now() - (cargas.length - 1 - i) * 7 * 864e5 - k * 864e5)), nota: null, autor: 'Carlos Ruiz', propio: true }))).reverse()
      : [],
    records_disponible: true,
    logros: { disponible: true,
      metas: lleno ? [
        { id: 1, tipo: 'peso', titulo: 'Llegar a 68 kg', valor_inicial: 75, valor_meta: 68, ejercicio: null, valor_actual: 71.2, avance: 54, fecha_limite: iso(new Date(Date.now() + 60 * 864e5)), cumplida: false, cumplida_en: null },
        { id: 2, tipo: 'asistencia', titulo: 'Venir 12 veces al mes', valor_inicial: null, valor_meta: 12, ejercicio: null, valor_actual: 11, avance: 92, fecha_limite: iso(new Date(Date.now() + 5 * 864e5)), cumplida: false, cumplida_en: null },
        { id: 3, tipo: 'record', titulo: 'Sentadilla con 60 kg', valor_inicial: null, valor_meta: 60, ejercicio: 'Sentadilla', valor_actual: 65, avance: 100, fecha_limite: null, cumplida: true, cumplida_en: iso(hoy) }] : [],
      rachas: { actual: lleno ? 3 : 0, mejor: lleno ? 9 : 1, visitas_mes: lleno ? 11 : 1, visitas_total: lleno ? 64 : 4 },
      insignias: lleno ? [{ clave: 'primera', titulo: 'Primera visita', detalle: 'Empezó a entrenar' }, { clave: 'cincuenta', titulo: '50 visitas', detalle: 'Constancia de verdad' },
        { clave: 'racha7', titulo: 'Racha de 7 días', detalle: 'Mejor racha: 9 días' }, { clave: 'record', titulo: 'Primer récord', detalle: 'Registró sus cargas' }, { clave: 'meta', titulo: 'Meta cumplida', detalle: '1 meta lograda' }] : [] },
    asistencias: [], comidas: [], plan_nutricional: null,
    notas: lleno ? [{ id: 1, tipo: 'nota', texto: 'Se le dificulta la sentadilla profunda; trabajar movilidad de tobillo.', visible_miembro: false, fecha: `${iso(hoy)} 09:00:00`, autor: 'Carlos Ruiz', propia: true },
      { id: 2, tipo: 'rutina', texto: 'Sube a 40 kg en peso muerto.', visible_miembro: true, fecha: `${iso(hoy)} 09:05:00`, autor: 'Carlos Ruiz', propia: true }] : [],
  };
});
r('PUT', /\/api\/coach\/clientes\/\d+\/expediente$/, { ok: true });
r('POST', /\/api\/coach\/clientes\/\d+\/(records|medidas)$/, { ok: true, id: 1 });

// Biblioteca, seguimiento y tareas del coach.
r('GET', /\/api\/coach\/ejercicios$/, () => ({ disponible: true, ejercicios: [
  ['Sentadilla goblet', 'pierna', 'kettlebell', true], ['Press de banca con barra', 'pecho', 'barra', false], ['Remo con mancuerna a una mano', 'espalda', 'mancuerna', true],
  ['Plancha frontal', 'core', 'peso_corporal', false], ['Hip thrust', 'gluteo', 'barra', true], ['Elevaciones laterales', 'hombro', 'mancuerna', false], ['Curl martillo', 'brazo', 'mancuerna', false],
].map(([nombre, grupo, equipo, video], i) => ({ id: i + 1, nombre, grupo, equipo, instrucciones: 'Espalda neutra, baja controlado en 3 segundos y sube explosivo.', imagen: null,
  video: video ? 'https://youtu.be/dQw4w9WgXcQ' : null, autor: 'Carlos Ruiz', propio: i % 2 === 0 })) }));
const diasAtras = (...ds) => ds.map((d) => iso(new Date(Date.now() - d * 864e5)));
r('GET', /\/api\/coach\/seguimiento$/, () => ({ disponible: true, umbral_abandono: 10, planes: [
  { plan_id: 1, plan: 'Fuerza 4 días', dias_por_semana: 4, cliente_id: 33, socio: 'Beto Ruiz', foto: null, entrenador: 'Carlos', inicio: iso(new Date(Date.now() - 40 * 864e5)), adherencia: 14, sesiones_semana: 0, ultima_sesion: diasAtras(16)[0], dias_sin_entrenar: 16, dias_hechos: diasAtras(16, 19, 23, 26), abandono: true },
  { plan_id: 2, plan: 'Hipertrofia de tren superior con énfasis en espalda', dias_por_semana: 3, cliente_id: 32, socio: 'María Fernanda de la Cruz Villarreal', foto: null, entrenador: 'Carlos', inicio: iso(new Date(Date.now() - 12 * 864e5)), adherencia: 33, sesiones_semana: 1, ultima_sesion: diasAtras(2)[0], dias_sin_entrenar: 2, dias_hechos: diasAtras(2, 9), abandono: false },
  { plan_id: 3, plan: 'Fuerza 4 días', dias_por_semana: 4, cliente_id: 30, socio: 'Laura Méndez Garza', foto: null, entrenador: 'Carlos', inicio: iso(new Date(Date.now() - 60 * 864e5)), adherencia: 86, sesiones_semana: 3, ultima_sesion: diasAtras(0)[0], dias_sin_entrenar: 0, dias_hechos: diasAtras(0, 1, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 21, 22, 24, 26), abandono: false },
] }));
r('GET', /\/api\/coach\/tareas$/, () => ({ disponible: true, tareas: [
  { id: 1, texto: 'Llamar a Beto: lleva 16 días sin entrenar', fecha: diasAtras(1)[0], hecha: false, cliente_id: 33, socio: 'Beto Ruiz' },
  { id: 2, texto: 'Revisar técnica de sentadilla', fecha: iso(hoy), hecha: false, cliente_id: 30, socio: 'Laura Méndez Garza' },
  { id: 3, texto: 'Preparar circuito del sábado', fecha: diasAtras(-2)[0], hecha: false, cliente_id: null, socio: null },
  { id: 4, texto: 'Actualizar plantillas de principiante', fecha: null, hecha: true, cliente_id: null, socio: null },
] }));
r('*', /\/api\/coach\/(tareas|metas|ejercicios)(\/\d+)?$/, { ok: true, id: 9 });
r('POST', /\/api\/coach\/clientes\/\d+\/metas$/, { ok: true, id: 9 });

const bloqueDemo = (nombre, dia, n) => ({ nombre, dia, ejercicios: Array.from({ length: n }, (_, i) => ({ nombre: ['Sentadilla', 'Press banca', 'Remo con barra', 'Peso muerto rumano'][i % 4], series: 4, repeticiones: '8-10', carga: null, descanso: '90 s', notas: null })) });
const planDemo = (id, nombre, nivel, asignada) => ({ id, nombre, objetivo: 'Ganar fuerza en los básicos', nivel, descripcion: null, duracion_semanas: 6, fecha_inicio: null, fecha_fin: null,
  estado: 'activo', es_plantilla: true, plantilla_id: null, bloques: [bloqueDemo('Día 1 · Pierna', 'lunes', 4), bloqueDemo('Día 2 · Torso', 'miercoles', 1)], dias_por_semana: 2, ejercicios: 5,
  actualizado: iso(hoy), registros: [], sesiones_semana: 0, adherencia: null, ultima_sesion: null, asignada_a: asignada, autor: 'Carlos Ruiz', propio: true });
// Notificaciones, actividad propia y plan activo del socio (herramientas del entrenador).
r('GET', /\/api\/coach\/notificaciones$/, () => ({ hoy: iso(hoy), dias_seguimiento: 10, notificaciones: [
  { id: 'aviso-1', tipo: 'aviso', fecha: iso(hoy), nombre: 'Nueva reserva en tu clase', mensaje: 'Ana Pérez · Spinning · 28/12/2026 18:00' },
  { id: 'clase-1', tipo: 'clase', fecha: iso(hoy), actividad_id: 1, nombre: 'Spinning', hora: '18:00', reservas: 9, capacidad: 12 },
  { id: 'sesion-1', tipo: 'sesion', fecha: diasAtras(1)[0], cliente_id: 32, nombre: 'María Fernanda de la Cruz Villarreal', sesion: 'Pierna', comentario: 'Terminé cansada pero bien', esfuerzo: 8 },
  { id: 'ausencia-1', tipo: 'ausencia', fecha: diasAtras(3)[0], cliente_id: 33, nombre: 'Beto Ruiz', dias: 13 },
  { id: 'cumple-1', tipo: 'cumple', fecha: iso(hoy), cliente_id: 31, nombre: 'Jorge Salas' }] }));
r('GET', /\/api\/coach\/clientes\/\d+\/actividad$/, () => ({ hoy: iso(hoy),
  proximas: [{ id: 1, fecha: diasAtras(-1)[0], nombre: 'Spinning', inicio: '07:00', fin: '08:00', instructor: 'Carlos Ruiz', asistio: false }],
  pasadas: [{ id: 2, fecha: diasAtras(4)[0], nombre: 'Yoga flow', inicio: '09:00', fin: '10:00', instructor: 'Ana Paz', asistio: true }],
  semana: [{ dia: 'lunes', ejercicios: [{ nombre: 'Barbell full squat with a long exercise name', musculo: 'quads', series: '3-4', repeticiones: '10-12', descanso: '60 s' }] }] }));
r('GET', /\/api\/coach\/clientes\/\d+\/planes$/, () => ({ disponible: true, planes: [{ ...planDemo(9, 'Fuerza 4 días', 'intermedio', 1), es_plantilla: false, adherencia: 72, sesiones_semana: 2 }] }));
// Administración, agenda y perfiles con contenido, para revisar las pantallas llenas y no solo vacías.
const tarifa = (ID_Precio, Nombre_Paquete, Precio, Periodo, extra = {}) => ({ ID_Precio, Nombre_Paquete, Precio, Periodo, Cantidad_Meses: 1, Cantidad_Personas: 1, Estado_Paquete: 'Activo', ...extra });
r('GET', /\/api\/gym\/precios$/, [tarifa(1, 'Visita', 60, 'Diario'), tarifa(2, 'Semana libre', 220, 'Semanal'), tarifa(3, 'SAHWA Emiliano Quincenal', 350, 'Quincenal'), tarifa(4, 'Mensual', 500, 'Mensual', { Codigo_Paquete: 'MEN-01' }),
  tarifa(5, 'Mensual todas las sedes con clases', 750, 'Mensual', { Reserva_Fija: true, Sedes_Grupo: [1, 2], Acceso_Multisede: true }), tarifa(6, 'Trimestre en pareja', 2400, 'Promocion', { Cantidad_Meses: 3, Cantidad_Personas: 2 }), tarifa(7, 'Medio año', 2550, 'Promocion', { Cantidad_Meses: 6 })]);
r('GET', /\/api\/gym\/morosidad$/, { configuracion: { graceDays: 5, inactiveDays: 10, tempLeaveFine: 0, graceFine: 50, graceRecurrence: 'unica', inactiveFine: 100, inactiveRecurrence: 'unica', maxFineLimit: 300 } });
r('GET', /\/api\/gym\/cortes$/, [{ ID_Corte_Regla: 1, Inicio: 1, Termino: 15, Corte: 15, Dias_Corte: [15], Tipo_Pago: 'Mensual' }, { ID_Corte_Regla: 2, Inicio: 16, Termino: 31, Corte: 30, Dias_Corte: [30], Tipo_Pago: 'Mensual' }]);
r('GET', /\/api\/gym\/horario-funcionamiento$/, () => ({ sede_id: 1, horarios: DIAS.map((dia, i) => ({ dia, abierto: i < 6, apertura: i === 5 ? '08:00' : '06:00', cierre: i === 5 ? '14:00' : '22:00' })), bloques: [],
  excepciones: [{ fecha: '2026-12-25', tipo: 'cerrado', motivo: 'Navidad' }, { fecha: '2026-12-31', tipo: 'especial', motivo: 'Fin de año', apertura: '08:00', cierre: '13:00' }], estado: { abierto: true } }));
r('GET', /\/api\/gym\/agenda$/, () => ({ actividades: [['Torneo de sentadilla', 'crossfit', 1, '10:00', '12:00', 24, 9, 150], ['Yoga al amanecer', 'yoga', 3, '07:00', '08:30', 15, 15, 0], ['Boxeo: exhibición abierta', 'boxing', 3, '18:00', '20:00', 40, 22, 80], ['Zumba navideña', 'zumba', 5, '09:00', '11:00', 30, 12, 0]]
  .map(([nombre, categoria, d, inicio, fin, capacidad, inscritos, precio], i) => { const f = new Date(lunes); f.setDate(lunes.getDate() + d); return { id: i + 1, dia: DIAS[d], fecha: iso(f), nombre, categoria, nivel: 'Todos', instructor: 'Coach Demo', capacidad, inscritos, precio, inicio, fin, ubicacion: 'Sala principal', descripcion: 'Trae agua y toalla.', reservas_por_fecha: { [iso(f)]: inscritos } }; }) }));
r('GET', /\/api\/gym\/perfil$/, { perfil: { nombreGimnasio: 'Iron Temple Gym', nombrePropietario: 'Persona Demo', celularPropietario: '8112345600', entidad: 'Nuevo León', municipio: 'Monterrey', cp: '64000', status: 'Activo', colonia: 'Centro', calle: 'Calle Ejemplo', numExt: '100', email: 'gimnasio@ejemplo.test', descripcionGimnasio: 'Fuerza, clases y box en el centro de la ciudad.', latitud: '25.67', longitud: '-100.31',
  amenidades: ['Regaderas', 'Estacionamiento', 'Lockers', 'Wifi'].map((nombre) => ({ nombre })), selectedDays: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'], horariosCompletos: {} } });
r('GET', /\/api\/personal\/mi-perfil(-gerente|-recepcion)?$/, { gimnasio: 'Iron Temple Gym', sucursal_asignada: 'Centro', foto_url: null, personal: { Nombre: 'Rodrigo', Apellido_P: 'Garza', Apellido_M: 'de la Fuente', Curp: 'XXXX000000XXXXXX00', Fecha_Nacimiento: '1990-05-04', Celular: '8112345613', Correo_Electronico: 'equipo4@ejemplo.test' } });
const equipo = [['Adriana', 'Solís', 'Medrano', 'GYM_ADMIN'], ['Esteban', 'Villegas', 'Rocha', 'GYM_COACH'], ['Mónica', 'Treviño', 'Leal', 'GYM_RECEPCIONIST'], ['Rodrigo', 'Garza', 'de la Fuente', 'GYM_MANAGER']]
  .map(([Nombre, Apellido_P, Apellido_M, Nombre_Rol], i) => ({ ID_Personal: 5 + i, ID_Sede: 1, Nombre_Sede: 'Centro', Nombre, Apellido_P, Apellido_M, Nombre_Rol, Status: 'Activo', Correo_Electronico: `equipo${i + 1}@ejemplo.test`, Celular: `81123456${10 + i}`, foto_url: null, Curp: 'XXXX000000XXXXXX00', Fecha_Nacimiento: '1990-05-04', sedes: [{ ID_Sede: 1, Nombre_Sede: 'Centro' }] }));
r('GET', /\/api\/gym\/clientes\/\d+$/, { ID_Cliente: 77, ID_Sede: 1, Nombre: 'Silvestre', Apellido_P: 'Demo', Apellido_M: 'Gutiérrez', Curp: 'XXXX000000XXXXXX00', Fecha_Nacimiento: '1998-03-12', Celular: '8112345600', Correo_Electronico: 'socio1@ejemplo.test', Peso: 78, Altura: 175, Nombre_Sede: 'Centro', Estatus: 'Pendiente', foto_url: null });
r('GET', /\/api\/personal$/, (_ruta, q) => (q.get('bajas') ? equipo.slice(1).map((p, i) => ({ ...p, Status: 'Inactivo', Correo_Electronico: null, Fecha_Baja: `${diasAtras(20 * (i + 1))[0]} 10:00:00` })) : equipo));
// Accesos: dos cuentas con la misma contraseña, código de registro y entrada por QR lejos de la sucursal.
r('POST', /\/api\/auth\/login$/, { __status: 409, body: { message: 'Elige con qué cuenta quieres entrar.', codigo: 'ELEGIR_CUENTA', cuentas: [{ clave: 'personal-5', tipo: 'GYM_COACH', nombre: 'Adriana Solís', gimnasio: 'Iron Temple Gym' }, { clave: 'socio-77', tipo: 'Member', nombre: 'Adriana Solís Medrano', gimnasio: 'Iron Temple Gym' }] } });
r('POST', /\/api\/public\/registro\/codigo$/, { message: 'Si el correo está disponible, te llegará un código.' });
r('GET', /\/api\/public\/sucursales\/\d+\/tarifas$/, () => [tarifa(1, 'Visita', 60, 'Diario'), tarifa(4, 'Mensual', 500, 'Mensual')]);
r('POST', /\/api\/member\/asistencia-qr$/, { __status: 403, body: { codigo: 'FUERA_DE_SUCURSAL', message: 'Parece que no estás en la sucursal. Escanea el QR cuando llegues o pide a recepción que registre tu entrada.' } });
r('GET', /\/api\/personal\/\d+$/, () => equipo[1]);
const perfilCoach = () => ({ gimnasio: 'SAHWA Emiliano Zapata',
  personal: { nombre: 'Carlos', apellido_p: 'Ruiz', apellido_m: 'Medina', nombre_completo: 'Carlos Ruiz Medina', curp: 'XXXX000000XXXXXX00', fecha_nacimiento: '1990-05-04', celular: '8112345678', correo: 'entrenador@ejemplo.com', foto: coachFoto, portada: coachPortada, portada_gimnasio: gymPortada, portada_disponible: true },
  sedes: [{ id: 1, nombre: 'SAHWA Emiliano Zapata Norte', principal: true, horarios: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'].map((dia) => ({ dia, entrada: '07:00', salida: '15:00' })) }, { id: 2, nombre: 'Centro', principal: false, horarios: [{ dia: 'Sin especificar', entrada: '09:00', salida: '18:00' }] }],
  publico: { especialidades: ['Fuerza', 'Movilidad'], instagram: '', facebook: '', tiktok: '', otras: '', bio: 'Entreno con técnica primero.', anios_experiencia: 6, mostrar_celular: true, campos_extendidos: true },
  stats: { planes_activos: 18, plantillas: 6, sesiones_30d: 41 } });
r('GET', /\/api\/coach\/perfil$/, perfilCoach);
r('POST', /\/api\/coach\/perfil$/, () => ({ ...perfilCoach(), message: 'Perfil actualizado.' }));
r('GET', /\/api\/coach\/plantillas$/, () => ({ disponible: true, plantillas: [planDemo(1, 'Fuerza 4 días', 'intermedio', 1), planDemo(2, 'Hipertrofia de tren superior con énfasis en espalda', 'avanzado', 3), planDemo(3, 'Inicio', 'principiante', 0)] }));
r('GET', /\/api\/coach\/mensajes$/, () => ({ mensajes: [
  { id: 1, titulo: 'Cambio de horario', mensaje: 'El spinning del jueves pasa a las 8:00.', destino: 'todos', destinatarios: 17, fecha: `${iso(hoy)} 09:12:00` },
  { id: 2, titulo: 'Rutina nueva', mensaje: 'Ya tienes tu plan en la app.', destino: 'seleccion', destinatarios: 1, fecha: `${iso(hoy)} 08:00:00` }] }));

// Pantallas del socio con contenido.
const claseSocio = (id, d, name, category, startTime, duration, capacity, booked, extra = {}) => { const f = new Date(hoy); f.setDate(hoy.getDate() + d);
  return { id, date: f.toLocaleDateString('sv'), day: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][f.getDay()], name, category, startTime, duration, capacity, booked, instructor: 'Carlos Ruiz Medina', level: 'Intermedio', location: 'Salón 2', description: 'Trae toalla y agua. Llega diez minutos antes para calentar.', weekly: true, included: true, fee: 0, myBooking: false, bookingQr: null, images: [], ...extra }; };
r('GET', /\/api\/member\/clases$/, () => ({ pago_en_linea: true, plan: { nombre: 'Mensual Centro', pases: { limite: 8, disponibles: 5, periodo: 'mes' } }, classes: [
  claseSocio(1, 0, 'Spinning', 'cardio', '23:00', 50, 20, 12, { myBooking: true, bookingQr: 'FF-CLASE-0001' }), claseSocio(2, 0, 'Yoga flow para principiantes', 'yoga', '23:10', 60, 15, 15, { level: 'Principiante' }),
  claseSocio(3, 0, 'Torneo de sentadilla', 'crossfit', '23:20', 30, 24, 9, { weekly: false, included: false, fee: 150 }), claseSocio(4, 1, 'Box', 'boxeo', '18:00', 60, 16, 4), claseSocio(5, 3, 'Funcional', 'funcional', '07:00', 45, 18, 16),
  // Semana cargada: la misma clase a varias horas y varios días.
...[0, 1, 4, 5, 6].flatMap((d) => ['08:00', '09:00', '18:00', '19:00'].map((h, i) => claseSocio(100 + d * 10 + i, d, 'Sculpt Room', 'funcional', h, 60, 14, i === 2 && d === 4 ? 14 : i, { instructor: ['Yanet', 'GIO', 'Dany', 'Carmen'][(i + d) % 4], started: d === 0 })))] }));
r('GET', /\/api\/member\/rutinas\/semana$/, { plan: {} });
r('GET', /\/api\/member\/rutinas$/, { cliente: { id: 77 }, favoritos: ['0001', '0002', '0003', '0006', '0007', '0009', '0025', '0043'], perfil: { age: 28, weight: 78, height: 175, gender: 'male', goal: 'hypertrophy' }, plan: {} });
const entrenadorDemo = (id, nombres, apellidoP, especialidad, sedeId, extra = {}) => ({ id, nombres, apellidoP, apellidoM: 'Medina', nombreCompleto: `${nombres} ${apellidoP} Medina`, especialidad, especialidades: especialidad.split(', '), foto: null, fotoPortada: null, logoGym: null, sedeId,
  sedeNombre: sedeId === 1 ? 'Centro' : 'Norte', sedeDireccion: 'Av. Juárez 120, Centro, Monterrey, Nuevo León, México', ciudad: 'Monterrey', estado: 'Nuevo León', sedeLat: null, sedeLng: null, celular: '8112345678', horaEntrada: '07:00', horaSalida: '15:00', horarios: [{ dia: 'lunes', entrada: '07:00', salida: '15:00' }, { dia: 'jueves', entrada: '14:00', salida: '21:00' }],
  aniosExperiencia: 6, alumnosEntrenados: null, bio: 'Entreno con técnica primero y progresión clara.', certificaciones: [], resenas: [], calificacionPromedio: null, planesAsignados: 0, esMiEntrenador: false, redes: { instagram: '@carlosfit', tiktok: '', facebook: '' }, ...extra });
// Avisos del socio: uno de cada categoría para revisar colores y el número de la campana.
const avisoSocio = (id, type, title, message, read = false) => ({ id, type, title, message, read, time: 'hace 11 minutos', date: `${iso(hoy)} 09:00:00` });
r('POST', /\/api\/member\/notificaciones\/sincronizar$/, { ok: true, generadas: 0 });
r('GET', /\/api\/member\/notificaciones$/, () => ({ preferences: null, notifications: [
  avisoSocio(1, 'membership', 'Membresía próxima a vencer', 'Tu membresía vence el 30/12/2026.'), avisoSocio(2, 'payment', 'Pago confirmado', 'Se registró tu pago por $550.00 MXN.'),
  avisoSocio(3, 'schedule', 'Cambio de horario', 'La clase de este sábado cambia de horario.'), avisoSocio(4, 'schedule', 'Tienes una nueva rutina', 'Carlos te asignó el plan "Torso / Pierna".'),
  avisoSocio(5, 'schedule', 'Tu entrenador ajustó tu alimentación', '2,100 kcal al día en 4 comidas.'), avisoSocio(6, 'schedule', 'Reserva cancelada', 'Se canceló Yoga.', true)] }));
const entrenadoresDemo = [entrenadorDemo(5, 'Carlos', 'Ruiz', 'Fuerza, Movilidad', 1, { esMiEntrenador: true, planesAsignados: 1, foto: coachFoto, fotoPortada: coachPortada, sedeLat: 25.6714, sedeLng: -100.3090 }), entrenadorDemo(6, 'Mónica', 'Treviño', 'Spinning', 1), entrenadorDemo(7, 'Esteban', 'Villegas', 'Entrenador', 2, { portadaGym: gymPortada, horarios: [{ dia: 'Sin Especificar', entrada: '09:00', salida: '18:00' }] })];
r('GET', /\/api\/member\/entrenadores$/, { mi_sede: entrenadoresDemo.slice(0, 2), otras_sedes: entrenadoresDemo.slice(2), mi_sede_info: entrenadoresDemo[0] });
r('GET', /\/api\/member\/entrenadores\/\d+$/, { entrenador: entrenadoresDemo[0] });
r('GET', /\/api\/member\/planes$/, () => ({ hoy: iso(hoy), planes: [{ ...planDemo(9, 'Fuerza 4 días', 'intermedio', 1), es_plantilla: false, fecha_inicio: iso(lunes), adherencia: 72, sesiones_semana: 1, entrenador: { nombre: 'Carlos Ruiz', celular: '8112345678' } }] }));
const horasSede = Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((d, i) => [d, { abierto: i < 6, inicio: i < 6 ? '06:00' : null, fin: i < 6 ? '22:00' : null }]));
const sedeDemo = (id, name, estado_inscripcion) => ({ id, gym_id: 1, name, gym_name: 'Iron Temple Gym', address: 'Av. Juárez 120, Centro, Monterrey, Nuevo León, México', ciudad: 'Monterrey', estado: 'Nuevo León', lat: null, lng: null, phone: '8112345600', email: null, logo: null, image: null, description: 'Área de pesas, cardio y salón de clases.', amenities: ['Regaderas', 'Estacionamiento', 'Lockers', 'Wifi'],
  hours: horasSede, today_hours: '06:00 - 22:00', isOpen: id === 1, status_known: true, is_home: id === 1, occupancy: null, estado_inscripcion, is_enrolled: estado_inscripcion === 'activa', is_paused: false, membresia_estatus: null, vencimiento: estado_inscripcion === 'activa' ? '2027-01-15' : null, pausa: null });
const sedesDemo = [sedeDemo(1, 'Centro', 'activa'), sedeDemo(2, 'Norte', 'no_inscrita'), sedeDemo(3, 'San Nicolás de los Garza', 'activa')];
r('GET', /\/api\/member\/gimnasios$/, { gimnasio: { id: 1, nombre: 'Iron Temple Gym' }, sede_actual_id: 1, sedes: sedesDemo, plan: { tarifa: 'Mensual Centro', alcance: 'sede', sedes_activas: 2, sedes_pausadas: 0, sedes_no_inscritas: 1, sedes_total: 3, vencimiento: '2027-01-15', estatus: 'Activo' } });
r('GET', /\/api\/member\/gimnasios\/\d+$/, { gimnasio: { id: 1, nombre: 'Iron Temple Gym' }, sede: sedesDemo[0], sedes: sedesDemo });
r('GET', /\/api\/public\/horario-clases\/\d+$/, { bloques: [['lunes', 'Spinning', '07:00', '08:00'], ['lunes', 'Yoga flow', '09:00', '10:00'], ['jueves', 'Box', '18:00', '19:00'], ['jueves', 'Funcional', '19:00', '20:00'], ['viernes', 'Crossfit', '07:00', '08:00']].map(([dia, titulo, inicio, fin], i) => ({ id: i + 1, dia, titulo, inicio, fin, color: null })) });
r('GET', /\/api\/member\/comidas$/, () => ({ disponible: true, comidas: [{ id: 1, fecha: iso(hoy), tipo: 'desayuno', descripcion: 'Huevos con avena y fruta', calorias: 420 }, { id: 2, fecha: iso(hoy), tipo: 'comida', descripcion: 'Pollo con arroz y ensalada', calorias: 680 }, { id: 3, fecha: diasAtras(1)[0], tipo: 'cena', descripcion: 'Atún con verduras', calorias: null }] }));

export default function fixtures(metodo, ruta, query) {
  for (const x of rutas) {
    if ((x.metodo === '*' || x.metodo === metodo) && x.patron.test(ruta)) return typeof x.fn === 'function' ? x.fn(ruta, query) : x.fn;
  }
  return {};
}
