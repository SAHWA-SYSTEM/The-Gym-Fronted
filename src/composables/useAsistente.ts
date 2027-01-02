/**
 * Asistente IA: estado compartido (qué puede usar esta cuenta en la sede activa) y sus peticiones.
 * El servidor decide rol, sede y permisos en cada petición; aquí solo se muestra u oculta.
 */
import { computed, reactive, ref } from 'vue';
import { apiFetch } from '@/utils/apiCliente';
import { getActiveSedeId, getGymToken } from '@/utils/gymSession';
import { readUiLang } from '@/composables/useUiLang';
import { leerLugar, type Lugar } from '@/composables/useArrastrable';

export type OpcionAsistente = 'activo' | 'voz' | 'proactivos' | 'whatsapp';
export type Interruptores = Record<OpcionAsistente, boolean>;
export interface EstadoAsistente {
  rol: string;
  sede_id: number;
  /** Lo que se puede usar ahora: gimnasio encendido y no apagado por el usuario. */
  puede: Interruptores;
  gimnasio: Interruptores;
  mias: Interruptores;
  whatsapp: { configurado: boolean; vinculado: boolean; terminacion: string | null };
  /** Lo que trae el plan del gimnasio; `quedan` = consultas de hoy para esta persona (null = sin límite). */
  plan?: { asistente: boolean; consultas: number | null; quedan: number | null; colores: boolean };
}
export interface CampoAccion { clave: string; etiqueta: string; tipo: 'texto' | 'numero' | 'dinero' | 'fecha'; valor: string | number | null; requerido: boolean }
export interface AccionAsistente { id: string; titulo: string; resumen: string; campos: CampoAccion[]; peligro: boolean }
/** Socio del que se habla: sus formas de contacto y pantallas. */
export interface SocioAsistente { nombre: string; telefono: string | null; correo: string | null; ficha: string; pago: string | null }
export interface OpcionRespuesta { texto: string; mensaje: string }
/** Lo que siente Fito con la respuesta; lo actúa AsistenteMascota. */
export type GestoFito = 'saluda' | 'adios' | 'feliz' | 'risa' | 'triste' | 'sorpresa' | 'amor' | 'duda' | 'guino' | 'fuerza';
/** Lo que hace por su cuenta mientras nadie le habla (useOcioFito); `vuela` = lo están arrastrando. */
export type OcioFito = 'camina-izq' | 'camina-der' | 'mira' | 'estira' | 'pesas' | 'baila' | 'duerme' | 'despierta' | 'vuela';
export interface RespuestaAsistente {
  texto: string;
  gesto?: GestoFito;
  /** Con `mensaje`, el renglón se puede tocar para saber más. */
  lista?: { titulo: string; detalle?: string; mensaje?: string }[];
  opciones?: OpcionRespuesta[];
  accion?: AccionAsistente;
  /** Pantalla sugerida; `directo` = la persona pidió que la llevara. */
  ir?: { texto: string; ruta: string; directo: boolean };
  /** Fito preguntó algo: se devuelve tal cual con el siguiente mensaje para que siga el hilo. */
  pendiente?: Record<string, unknown>;
  socio?: SocioAsistente;
  /** De quién se viene hablando: así «¿y su teléfono?» se entiende. */
  contexto?: { socio: number };
}

/** El entrenador cambió de sede (los demás roles ya avisan con sahwa:branch-changed). */
export const EVENTO_SEDE_ASISTENTE = 'sahwa:asistente-sede';

const token = () => (sessionStorage.getItem('auth_token') || '').replace(/^Bearer\s+/i, '') || getGymToken();

/** Sede activa según el panel abierto: cada rol la guarda en su propia clave. */
export function sedeAsistente(): number {
  const rol = (sessionStorage.getItem('user_role') || localStorage.getItem('user_role') || '').toLowerCase();
  if (rol === 'member') return Number(localStorage.getItem('member_sede_id')) || 0;
  if (rol === 'gym_coach') return Number(sessionStorage.getItem('coach_sede_id') || sessionStorage.getItem('selected_sede_id')) || 0;
  return getActiveSedeId() || 0;
}

export function asistenteApi<T>(ruta: string, opciones: { method?: string; body?: Record<string, unknown> } = {}): Promise<T> {
  const sede = sedeAsistente();
  return apiFetch<T>(`/api/asistente${ruta}`, {
    ...opciones,
    token: token(),
    cache: 'no-store',
    headers: sede > 0 ? { 'X-Sede-Id': String(sede) } : {},
  });
}

/* ── Cómo se muestra Fito en este dispositivo ── */
export type ModoFito = 'panel' | 'mini';
const CLAVE_MODO = 'ff-fito-modo';
const CLAVE_OCULTO = 'ff-fito-oculto';
const CLAVE_QUIETO = 'ff-fito-quieto';
const guardado = localStorage.getItem(CLAVE_MODO);
export const fito = reactive({ modo: (guardado === 'panel' || guardado === 'mini' ? guardado : null) as ModoFito | null, oculto: localStorage.getItem(CLAVE_OCULTO) === '1', quieto: localStorage.getItem(CLAVE_QUIETO) === '1' });
/** Sin elección propia: en el celular aparece en pequeño y en pantallas grandes, el chat completo. */
export const modoFito = (): ModoFito => fito.modo ?? (window.matchMedia?.('(max-width: 640px)').matches ? 'mini' : 'panel');
export function elegirModoFito(modo: ModoFito) {
  fito.modo = modo;
  localStorage.setItem(CLAVE_MODO, modo);
}
export function ocultarFito(oculto: boolean) {
  fito.oculto = oculto;
  localStorage.setItem(CLAVE_OCULTO, oculto ? '1' : '0');
}

/** Dónde lo dejaron al arrastrarlo; null = su esquina. Lo comparten el muñeco y su versión con globo. */
const CLAVE_LUGAR = 'ff-fito-lugar';
export const lugarFito = ref<Lugar | null>(leerLugar(CLAVE_LUGAR));
export function regresarFito() {
  lugarFito.value = null;
  localStorage.removeItem(CLAVE_LUGAR);
}
export const arrastreFito = (selector: string) => ({
  selector, clave: () => CLAVE_LUGAR, medida: 96, lugar: lugarFito,
  /** En el celular no se deja sobre la barra de navegación. */
  pie: () => (window.innerWidth <= 900 ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sh-bottom-h')) || 66 : 0),
});
/** Quieto: no se pasea ni hace gracias por su cuenta. */
export function aquietarFito(quieto: boolean) {
  fito.quieto = quieto;
  localStorage.setItem(CLAVE_QUIETO, quieto ? '1' : '0');
}

export const asistente = reactive({ estado: null as EstadoAsistente | null });
export const asistenteActivo = computed(() => asistente.estado?.puede.activo === true);

let turno = 0;
/** Relee qué puede usar la cuenta. Si falla (sin red o servidor sin actualizar) el asistente queda oculto. */
export async function cargarAsistente(): Promise<void> {
  const mio = ++turno;
  let estado: EstadoAsistente | null = null;
  try { if (token()) estado = await asistenteApi<EstadoAsistente>('/estado'); } catch { /* oculto */ }
  if (mio === turno) asistente.estado = estado?.puede ? estado : null;
}

export const enviarMensaje = (mensaje: string, porVoz = false, pendiente?: Record<string, unknown>, contexto?: { socio: number }) =>
  asistenteApi<RespuestaAsistente>('/mensajes', {
    method: 'POST',
    body: { mensaje, origen: porVoz ? 'voz' : 'texto', idioma: readUiLang(), ...(pendiente ? { pendiente } : {}), ...(contexto ? { contexto } : {}) },
  });

/** Plan con consultas contadas y sin ninguna libre hoy. */
export const sinConsultas = () => asistente.estado?.plan?.quedan === 0;
export const contarConsulta = () => { const p = asistente.estado?.plan; if (p?.quedan) p.quedan--; };
/** Llenar un formulario se resuelve en el dispositivo: al servidor solo se le avisa que se usó una consulta, sin lo que se dijo. */
export const avisarConsulta = () => { if (asistente.estado?.plan?.consultas) { contarConsulta(); void asistenteApi('/consultas', { method: 'POST', body: {} }).catch(() => undefined); } };

export const confirmarAccion = (id: string, valores: Record<string, unknown>, entiendo: boolean) =>
  asistenteApi<{ texto: string }>(`/acciones/${id}/confirmar`, { method: 'POST', body: { confirmado: true, entiendo, valores, idioma: readUiLang() } });

export const cancelarAccion = (id: string) => asistenteApi(`/acciones/${id}/cancelar`, { method: 'POST', body: {} });
