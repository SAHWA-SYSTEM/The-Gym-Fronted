import { traducir } from '@/i18n/traducir';
/**
 * Facturación CFDI 4.0 del panel del gimnasio: catálogos del SAT que usan las pantallas, la validación
 * previa (la misma regla que FacturacionCfdi del backend) y los tipos de su API.
 * El backend vuelve a validar todo; esto solo evita viajes al servidor con datos obviamente mal capturados.
 */

export const RFC_GENERICO = 'XAXX010101000';
export const RFC_REGEX = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

export type Opcion = { clave: string; es: string; en: string };

/** c_RegimenFiscal (SAT). */
export const REGIMENES_FISCALES: Opcion[] = [
  { clave: '601', es: 'General de Ley Personas Morales', en: 'General regime (legal entities)' },
  { clave: '603', es: 'Personas Morales con Fines no Lucrativos', en: 'Non-profit legal entities' },
  { clave: '605', es: 'Sueldos y Salarios e Ingresos Asimilados a Salarios', en: 'Wages and salaries' },
  { clave: '606', es: 'Arrendamiento', en: 'Leasing' },
  { clave: '607', es: 'Enajenación o Adquisición de Bienes', en: 'Sale or acquisition of goods' },
  { clave: '608', es: 'Demás ingresos', en: 'Other income' },
  { clave: '610', es: 'Residentes en el Extranjero sin Establecimiento Permanente en México', en: 'Foreign residents without permanent establishment' },
  { clave: '611', es: 'Ingresos por Dividendos (socios y accionistas)', en: 'Dividend income' },
  { clave: '612', es: 'Personas Físicas con Actividades Empresariales y Profesionales', en: 'Individuals with business and professional activities' },
  { clave: '614', es: 'Ingresos por intereses', en: 'Interest income' },
  { clave: '615', es: 'Ingresos por obtención de premios', en: 'Prize income' },
  { clave: '616', es: 'Sin obligaciones fiscales', en: 'No tax obligations' },
  { clave: '620', es: 'Sociedades Cooperativas de Producción que optan por diferir sus ingresos', en: 'Production cooperatives deferring income' },
  { clave: '621', es: 'Incorporación Fiscal', en: 'Tax incorporation regime' },
  { clave: '622', es: 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras', en: 'Agriculture, livestock, forestry and fishing' },
  { clave: '623', es: 'Opcional para Grupos de Sociedades', en: 'Optional regime for corporate groups' },
  { clave: '624', es: 'Coordinados', en: 'Coordinated' },
  { clave: '625', es: 'Actividades Empresariales con ingresos a través de Plataformas Tecnológicas', en: 'Business income through digital platforms' },
  { clave: '626', es: 'Régimen Simplificado de Confianza (RESICO)', en: 'Simplified trust regime (RESICO)' },
];

/** c_UsoCFDI más comunes para una membresía de gimnasio. */
export const USOS_CFDI: Opcion[] = [
  { clave: 'G03', es: 'Gastos en general', en: 'General expenses' },
  { clave: 'G01', es: 'Adquisición de mercancías', en: 'Purchase of goods' },
  { clave: 'S01', es: 'Sin efectos fiscales', en: 'No tax effects' },
];

/** c_MotivoCancelacion (SAT). El 01 exige el UUID de la factura que sustituye a esta. */
export const MOTIVOS_CANCELACION: Opcion[] = [
  { clave: '01', es: 'Emitida con errores, con relación (ya hay una factura que la sustituye)', en: 'Issued with errors, with a replacement invoice' },
  { clave: '02', es: 'Emitida con errores, sin relación', en: 'Issued with errors, no replacement' },
  { clave: '03', es: 'No se llevó a cabo la operación', en: 'The transaction did not take place' },
  { clave: '04', es: 'Operación nominativa relacionada en una factura global', en: 'Included in a global invoice' },
];

export const UUID_REGEX = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/i;

export const etiquetaOpcion = (o: Opcion, lang: string) => `${o.clave} · ${lang === 'en' ? o.en : o.es}`;

export type EstadoFacturacion = {
  configurado: boolean;
  proveedor: string | null;
  sandbox: boolean;
  datos_fiscales: boolean;
};

export type DatosFiscales = {
  RFC: string;
  Razon_Social: string;
  Regimen_Fiscal: string;
  CP_Expedicion: string;
  Serie: string | null;
  Activo: boolean | number;
};

export type Factura = {
  ID_Factura: number;
  ID_Pago: number;
  Estado: 'Pendiente' | 'Timbrada' | 'Error' | 'Cancelada';
  UUID: string | null;
  Serie: string | null;
  Total: number | string;
  Receptor_RFC: string;
  Receptor_Nombre: string;
  Error: string | null;
  Motivo_Cancelacion: string | null;
  Timbrada_En: string | null;
  Cancelada_En: string | null;
  updated_at?: string | null;
  Tiene_XML?: boolean;
};

export type Receptor = { rfc: string; nombre: string; cp: string; regimen_fiscal: string; uso_cfdi: string };

/** Errores por campo del receptor (mismas reglas que FacturacionCfdi::receptor). Vacío = válido. */
export function validarReceptor(r: Receptor, lang = 'es'): Partial<Record<keyof Receptor, string>> {
  const tx = (es: string, en: string) => (lang === 'en' ? traducir(es, en) : es);
  const e: Partial<Record<keyof Receptor, string>> = {};
  const rfc = r.rfc.trim().toUpperCase();
  if (!RFC_REGEX.test(rfc)) e.rfc = tx('RFC inválido: 12 caracteres (empresa) o 13 (persona física).', 'Invalid RFC: 12 characters (company) or 13 (individual).');
  else if (rfc === RFC_GENERICO) e.rfc = tx('Para el RFC genérico usa "Público en general".', 'For the generic RFC use "General public".');
  if (!r.nombre.trim()) e.nombre = tx('Escribe el nombre o razón social tal como aparece en la constancia fiscal.', 'Enter the name exactly as on the tax certificate.');
  if (!/^\d{5}$/.test(r.cp.trim())) e.cp = tx('El código postal fiscal debe tener 5 dígitos.', 'The tax postal code must have 5 digits.');
  if (!/^\d{3}$/.test(r.regimen_fiscal)) e.regimen_fiscal = tx('Elige el régimen fiscal.', 'Choose the tax regime.');
  if (!/^[A-Z]{1,2}\d{2}$/.test(r.uso_cfdi)) e.uso_cfdi = tx('Elige el uso del CFDI.', 'Choose the CFDI use.');
  return e;
}

/** Datos fiscales del emisor (mismas reglas que FacturacionCfdiController::guardarDatosFiscales). */
export function validarEmisor(d: { rfc: string; razon_social: string; regimen_fiscal: string; cp_expedicion: string; serie: string }, lang = 'es') {
  const tx = (es: string, en: string) => (lang === 'en' ? traducir(es, en) : es);
  const e: Record<string, string> = {};
  const rfc = d.rfc.trim().toUpperCase();
  if (!RFC_REGEX.test(rfc)) e.rfc = tx('RFC inválido: 12 caracteres (empresa) o 13 (persona física).', 'Invalid RFC: 12 characters (company) or 13 (individual).');
  else if (rfc === RFC_GENERICO) e.rfc = tx('El RFC del emisor no puede ser el genérico.', 'The issuer RFC cannot be the generic one.');
  if (!d.razon_social.trim()) e.razon_social = tx('Escribe la razón social tal como aparece en la constancia fiscal.', 'Enter the legal name exactly as on the tax certificate.');
  if (!/^\d{3}$/.test(d.regimen_fiscal)) e.regimen_fiscal = tx('Elige el régimen fiscal.', 'Choose the tax regime.');
  if (!/^\d{5}$/.test(d.cp_expedicion.trim())) e.cp_expedicion = tx('El código postal debe tener 5 dígitos.', 'The postal code must have 5 digits.');
  if (!/^[A-Z0-9]{0,10}$/.test(d.serie.trim().toUpperCase())) e.serie = tx('Serie: hasta 10 letras o números, sin espacios.', 'Series: up to 10 letters or digits, no spaces.');
  return e;
}
