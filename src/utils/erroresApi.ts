/**
 * Mensajes de error de la API para los formularios de registro.
 * Distingue entre errores de un campo (422 con `errors`), errores del servidor (500),
 * límite de intentos (429) y fallas de red, para no mostrar siempre el mismo aviso genérico.
 */

type RespuestaApi = { message?: unknown; errors?: unknown; referencia?: unknown } | null | undefined;

export type ErrorApi = {
  /** Texto listo para un aviso (toast o alerta del formulario). */
  mensaje: string;
  /** Primer mensaje de cada campo que falló, p. ej. { email: '…', curp: '…' }. */
  campos: Record<string, string>;
};

const ETIQUETAS: Record<string, string> = {
  email: 'Correo electrónico',
  correo: 'Correo electrónico',
  curp: 'CURP',
  celular: 'Celular',
  nombres: 'Nombre',
  nombre: 'Nombre',
  apellidoP: 'Apellido paterno',
  apellidoM: 'Apellido materno',
  fechaNacimiento: 'Fecha de nacimiento',
  password: 'Contraseña',
  sede_id: 'Sucursal',
  id_precio: 'Tarifa',
  foto: 'Foto',
  peso: 'Peso',
  altura: 'Altura',
  rol: 'Rol',
  metodo_pago: 'Método de pago',
  referencia_pago: 'Referencia de pago',
  propietario: 'Propietario',
  sede: 'Sucursal',
};

/** Traduce los mensajes por defecto de Laravel (en inglés) a un texto claro con el nombre del campo. */
function textoCampo(campo: string, mensaje: string): string {
  const base = campo.split('.')[0] ?? campo;
  const etiqueta = ETIQUETAS[base] ?? base;
  if (!/^the\s/i.test(mensaje)) return mensaje;
  if (/already been taken/i.test(mensaje)) return `${etiqueta}: ya está registrado.`;
  if (/is required|field is required/i.test(mensaje)) return `${etiqueta}: es obligatorio.`;
  if (/must be a valid email/i.test(mensaje)) return `${etiqueta}: el formato no es válido.`;
  if (/confirmation does not match/i.test(mensaje)) return `${etiqueta}: la confirmación no coincide.`;
  if (/must be at least/i.test(mensaje)) return `${etiqueta}: es demasiado corto.`;
  if (/must not be greater than|may not be greater than/i.test(mensaje)) return `${etiqueta}: es demasiado largo o grande.`;
  return `${etiqueta}: el dato no es válido.`;
}

/** Interpreta una respuesta HTTP fallida. */
export function errorDeRespuesta(resultado: RespuestaApi, status: number): ErrorApi {
  const campos: Record<string, string> = {};
  const errores = resultado && typeof resultado.errors === 'object' && resultado.errors ? resultado.errors as Record<string, unknown> : {};
  for (const [campo, lista] of Object.entries(errores)) {
    const primero = (Array.isArray(lista) ? lista : [lista]).find((x): x is string => typeof x === 'string' && x.trim() !== '');
    if (primero) campos[campo] = textoCampo(campo, primero.trim());
  }
  const servidor = typeof resultado?.message === 'string' ? resultado.message.trim() : '';
  const referencia = typeof resultado?.referencia === 'string' ? resultado.referencia : '';
  const generico = !servidor || /^(server error|internal server error)$/i.test(servidor) || /SQLSTATE|exception|stack trace/i.test(servidor);

  let mensaje: string;
  if (Object.keys(campos).length) {
    mensaje = [...new Set(Object.values(campos))].join(' ');
  } else if (status === 429) {
    mensaje = 'Demasiados intentos seguidos. Espera un minuto e intenta de nuevo.';
  } else if (status === 401) {
    mensaje = 'Tu sesión expiró. Inicia sesión de nuevo.';
  } else if (status === 403) {
    mensaje = servidor || 'No tienes permiso para realizar este registro.';
  } else if (status >= 500) {
    mensaje = !generico
      ? servidor
      : `Error interno del servidor (HTTP ${status}). No es un problema de los datos capturados; intenta de nuevo en unos minutos${referencia ? ` (código ${referencia})` : ''}.`;
  } else if (!generico) {
    mensaje = servidor;
  } else if (status === 422) {
    mensaje = 'Revisa los datos del formulario.';
  } else {
    mensaje = `No se pudo completar el registro (HTTP ${status}). Intenta de nuevo.`;
  }
  return { mensaje, campos };
}

const MENSAJE_RED = 'No se pudo conectar con el servidor. Revisa tu conexión a internet e intenta de nuevo.';
const MENSAJE_RED_EN = 'Could not reach the server. Check your internet connection and try again.';

/** Texto que delata detalles internos (trazas, SQL, rutas, errores de JavaScript o de JSON). */
const TECNICO = /SQLSTATE|stack trace|exception|traceback|\bat\s+\S+\s*\(|\.php\b|vendor\/|Illuminate\\|Unexpected (token|end)|JSON|is not a function|Cannot read propert|undefined|null is not|TypeError|ReferenceError|SyntaxError|<\/?[a-z][^>]*>|https?:\/\/|\/api\//i;
const RED = /failed to fetch|networkerror|network request failed|load failed|err_(internet|network|connection)|net::|aborted|timeout/i;

/**
 * Texto apto para mostrarse en pantalla a partir de un error o mensaje cualquiera.
 * Conserva los mensajes legibles que envía la API («El correo ya está registrado»),
 * traduce fallas de red y reemplaza por `respaldo` cualquier detalle técnico.
 */
export function textoSeguro(valor: unknown, respaldo = 'Ocurrió un problema. Intenta de nuevo.', lang?: string): string {
  const crudo = valor instanceof Error ? valor.message : typeof valor === 'string' ? valor : '';
  const texto = (crudo || '').trim();
  if (!texto) return respaldo;
  if (RED.test(texto)) return lang === 'en' ? MENSAJE_RED_EN : MENSAJE_RED;
  if (TECNICO.test(texto) || texto.length > 280) return respaldo;
  return texto;
}

/** Error al hacer la petición (sin respuesta del servidor). */
export function mensajeErrorRed(error: unknown, respaldo = 'No se pudo completar el registro.'): string {
  if (error instanceof TypeError && /fetch|network|load failed|conexi/i.test(error.message)) {
    return MENSAJE_RED;
  }
  return textoSeguro(error, respaldo);
}

/** Error con los campos que fallaron, para lanzarlo desde la petición y mostrarlo en el formulario. */
export class ErrorRegistro extends Error {
  campos: Record<string, string>;
  constructor(detalle: ErrorApi) {
    super(detalle.mensaje);
    this.name = 'ErrorRegistro';
    this.campos = detalle.campos;
  }
}
