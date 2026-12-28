// Sonidos de notificación de SAHWA: cada tipo (pagos, membresías, clientes, agenda y
// sistema) tiene su tono, y todos empiezan con la misma firma sonora (quinta ascendente).
//
// Reglas que se respetan siempre:
//  - Interruptor general "Sonido de alertas" (settings.sound) y el interruptor de cada tipo.
//  - Horario silencioso: de 22:00 a 07:00, igual que EnviarPushGym en el backend.
//  - Autoplay: el AudioContext se crea/reanuda con el primer gesto del usuario; antes de eso
//    no se intenta sonar (el navegador lo bloquearía).
//  - Pestaña oculta: si el dispositivo tiene Web Push activo, suena la notificación del sistema
//    y aquí no se repite. Varias pestañas no repiten el mismo aviso (registro en localStorage).
//
// Los tonos se sintetizan con Web Audio a partir de src/data/tonosNotificacion.json, el mismo
// archivo con el que scripts/generar-tonos.mjs genera los WAV de los canales de Android.
import catalogo from '@/data/tonosNotificacion.json';
import { prepararEntrada, FIN_PANEL_S, type VarianteEntrada } from './sonidoEntrada';

export type TipoNotificacion = 'payment' | 'membership' | 'client' | 'schedule' | 'system';
export type ClavePreferencia = 'payments' | 'memberships' | 'clients' | 'schedule' | 'system';
export type IdTono = 'firma' | 'moneda' | 'ascenso' | 'pulso' | 'campana' | 'alerta' | 'silencio';

/** f = Hz, t = inicio (s), d = duración (s), w = onda, v = volumen 0-1, a = ataque opcional (s; 12 ms por defecto). */
export type Nota = { f: number; t: number; d: number; w: string; v: number; a?: number };

export interface PreferenciaTipo { key: string; value: boolean; tone?: string }
export interface PreferenciasSonido {
  settings?: { sound?: boolean; quietHours?: boolean; inApp?: boolean } & Record<string, unknown>;
  types?: PreferenciaTipo[];
}

const TONOS_CATALOGO = catalogo.tonos as Record<IdTono, { es: string; en: string; cola: Nota[] }>;

export const IDS_TONO = Object.keys(TONOS_CATALOGO) as IdTono[];
export const TONO_POR_DEFECTO = catalogo.porDefecto as Record<ClavePreferencia, IdTono>;

export const TONOS = IDS_TONO.map((id) => ({ id, es: TONOS_CATALOGO[id].es, en: TONOS_CATALOGO[id].en }));

const CLAVE_DE_TIPO: Record<TipoNotificacion, ClavePreferencia> = {
  payment: 'payments',
  membership: 'memberships',
  client: 'clients',
  schedule: 'schedule',
  system: 'system',
};

/** 'payment' | 'payments' | … → clave de preferencia ('payments'). Desconocido → 'system'. */
export const claveDeTipo = (tipo: string | null | undefined): ClavePreferencia => {
  const t = String(tipo || '').trim().toLowerCase();
  if ((Object.values(CLAVE_DE_TIPO) as string[]).includes(t)) return t as ClavePreferencia;
  return CLAVE_DE_TIPO[t as TipoNotificacion] || 'system';
};

export const tonoValido = (valor: unknown): IdTono | null =>
  typeof valor === 'string' && (IDS_TONO as string[]).includes(valor) ? (valor as IdTono) : null;

export const tonoPorDefecto = (clave: string): IdTono => TONO_POR_DEFECTO[claveDeTipo(clave)] || 'firma';

/** Mismo horario que el backend (EnviarPushGym::enHorarioSilencioso): 22:00 a 07:00. */
export const enHorarioSilencioso = (fecha = new Date()): boolean => {
  const h = fecha.getHours();
  return h >= 22 || h < 7;
};

/* ---------------- Preferencias activas (las del usuario con sesión) ---------------- */

const CLAVE_PREFS = 'ff-sonido-prefs';
let prefsActivas: PreferenciasSonido | null = null;

/** El panel de notificaciones (o el shell) avisa aquí cada vez que carga o guarda preferencias. */
export const actualizarPreferenciasSonido = (prefs: PreferenciasSonido | null | undefined): void => {
  if (!prefs || typeof prefs !== 'object') return;
  prefsActivas = {
    settings: { ...(prefsActivas?.settings || {}), ...(prefs.settings || {}) },
    types: Array.isArray(prefs.types) ? prefs.types : prefsActivas?.types || [],
  };
  try { localStorage.setItem(CLAVE_PREFS, JSON.stringify(prefsActivas)); } catch { /* sin almacenamiento */ }
};

const preferencias = (): PreferenciasSonido => {
  if (prefsActivas) return prefsActivas;
  try {
    const guardadas = JSON.parse(localStorage.getItem(CLAVE_PREFS) || 'null');
    if (guardadas && typeof guardadas === 'object') prefsActivas = guardadas;
  } catch { /* ignorar */ }
  return prefsActivas || {};
};

/** Al cerrar sesión: el siguiente usuario del dispositivo no hereda los tonos. */
export const olvidarPreferenciasSonido = (): void => {
  prefsActivas = null;
  try { sessionStorage.removeItem('ff-bienvenida-sonada'); } catch { /* ignorar */ }
  try { localStorage.removeItem(CLAVE_PREFS); } catch { /* ignorar */ }
};

/** Tono que corresponde a un tipo según las preferencias, o null si ese aviso no debe sonar. */
export const tonoParaTipo = (tipo: string, prefs: PreferenciasSonido = preferencias()): IdTono | null => {
  const settings = prefs.settings || {};
  if (settings.sound === false) return null;
  if (settings.quietHours && enHorarioSilencioso()) return null;
  const clave = claveDeTipo(tipo);
  const pref = (prefs.types || []).find((x) => claveDeTipo(x.key) === clave);
  if (pref && pref.value === false) return null;
  const tono = tonoValido(pref?.tone) || tonoPorDefecto(clave);
  return tono === 'silencio' ? null : tono;
};

/* ---------------- Audio (autoplay) ---------------- */

let ctx: AudioContext | null = null;
let gestoRecibido = false;

const crearContexto = (): AudioContext | null => {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  // 'playback': más margen de búfer, para que el sonido de entrada no se entrecorte mientras la app arranca.
  try { ctx = new Ctor({ latencyHint: 'playback' }); } catch { ctx = null; }
  return ctx;
};

const desbloquear = () => {
  gestoRecibido = true;
  const c = crearContexto();
  if (c && c.state !== 'running') void c.resume().catch(() => {});
};

/** Programa las notas de un tono de notificación en el contexto. */
const programarNotas = (c: AudioContext, notas: Nota[], volumen: number) => {
  const salida = c.createGain();
  salida.gain.value = volumen;
  salida.connect(c.destination);

  const base = c.currentTime + 0.025;
  let fin = base;
  for (const n of notas) {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = (['sine', 'square', 'triangle', 'sawtooth'].includes(n.w) ? n.w : 'sine') as OscillatorType;
    osc.frequency.setValueAtTime(n.f, base + n.t);
    env.gain.setValueAtTime(0.0001, base + n.t);
    env.gain.linearRampToValueAtTime(n.v, base + n.t + Math.max(0.004, n.a ?? 0.012));
    env.gain.exponentialRampToValueAtTime(0.0001, base + n.t + n.d);
    osc.connect(env);
    env.connect(salida);
    osc.onended = () => {
      try { osc.disconnect(); env.disconnect(); } catch { /* ya liberado */ }
    };
    osc.start(base + n.t);
    osc.stop(base + n.t + n.d + 0.025);
    fin = Math.max(fin, base + n.t + n.d + 0.06);
  }
  window.setTimeout(() => {
    try { salida.disconnect(); } catch { /* ya liberado */ }
  }, Math.max(150, (fin - c.currentTime) * 1000 + 120));
};

/** Reanuda AudioContext cubriendo 'suspended' e 'interrupted' (iOS Safari / WKWebView). */
const asegurarCorriendo = async (c: AudioContext, esperaMs = 350): Promise<boolean> => {
  if (c.state === 'running') return true;
  try {
    await Promise.race([c.resume().catch(() => {}), new Promise((r) => window.setTimeout(r, esperaMs))]);
  } catch { /* ignorar */ }
  return (c.state as AudioContextState) === 'running';
};

/** Notas completas de un tono: firma + cola propia del tipo. */
export const notasDeTono = (id: IdTono): Nota[] => {
  if (id === 'silencio') return [];
  const cola = (TONOS_CATALOGO[id]?.cola || []).map((n) => ({ ...n, t: n.t + catalogo.inicioCola }));
  return [...(catalogo.firma as Nota[]), ...cola];
};

/** Suena un tono ya. Devuelve false si el navegador aún no permite audio. */
const tocar = (id: IdTono): boolean => {
  const notas = notasDeTono(id);
  if (!notas.length) return false;
  const c = crearContexto();
  if (!c) return false;
  if (c.state !== 'running') {
    if (!gestoRecibido) return false;
    void asegurarCorriendo(c, 350).then((ok) => {
      if (ok) {
        try { programarNotas(c, notas, catalogo.volumen); } catch { /* ignorar */ }
      }
    });
    return true;
  }
  try {
    programarNotas(c, notas, catalogo.volumen);
    return true;
  } catch {
    return false;
  }
};

/** Vista previa desde Preferencias (es un clic: siempre puede sonar, ignora silencio/horario). */
export const previsualizarTono = (id: string): void => {
  desbloquear();
  const tono = tonoValido(id);
  if (!tono) return;
  const notas = notasDeTono(tono);
  const c = crearContexto();
  if (!c || !notas.length) return;
  void asegurarCorriendo(c, 500).then((ok) => {
    if (ok) {
      try { programarNotas(c, notas, catalogo.volumen); } catch { /* ignorar */ }
    }
  });
};

/* ---------------- Sonido de bienvenida ---------------- */
// La música está en sonidoEntrada.ts; aquí se decide cuándo suena.

const CLAVE_BIENVENIDA_ACTIVA = 'ff-sonido-bienvenida';
const CLAVE_BIENVENIDA_SONADA = 'ff-bienvenida-sonada';
const ESPERA_GESTO_MS = 60_000;

/** Interruptor de este dispositivo (por defecto encendido). */
export const bienvenidaActiva = (): boolean => {
  try { return localStorage.getItem(CLAVE_BIENVENIDA_ACTIVA) !== '0'; } catch { return true; }
};
export const fijarBienvenidaActiva = (activa: boolean): void => {
  try { localStorage.setItem(CLAVE_BIENVENIDA_ACTIVA, activa ? '1' : '0'); } catch { /* sin almacenamiento */ }
};

/** ¿Debe sonar ahora? (sin contar autoplay). Exportada para pruebas. */
export const debeSonarBienvenida = (prefs: PreferenciasSonido = preferencias(), fecha = new Date()): boolean => {
  if (!bienvenidaActiva()) return false;
  const settings = prefs.settings || {};
  if (settings.sound === false) return false;
  if (settings.quietHours && enHorarioSilencioso(fecha)) return false;
  return true;
};

const yaSonoEnSesion = (): boolean => {
  try { return sessionStorage.getItem(CLAVE_BIENVENIDA_SONADA) === '1'; } catch { return false; }
};
const marcarSonada = (): void => {
  try { sessionStorage.setItem(CLAVE_BIENVENIDA_SONADA, '1'); } catch { /* ignorar */ }
};
/** Al cerrar sesión: el siguiente inicio vuelve a sonar. */
export const reiniciarBienvenida = (): void => {
  try { sessionStorage.removeItem(CLAVE_BIENVENIDA_SONADA); } catch { /* ignorar */ }
};

/** `desde` (performance.now()): si el audio tardó en estar listo, entra ya avanzado para seguir junto con la imagen. */
const tocarEntrada = async (variante: VarianteEntrada, desde?: number): Promise<boolean> => {
  const c = crearContexto();
  if (!c || c.state !== 'running') return false;
  try {
    const onda = await prepararEntrada(variante);
    const fuente = c.createBufferSource();
    fuente.buffer = onda;
    const volumen = c.createGain();
    fuente.connect(volumen);
    volumen.connect(c.destination);
    fuente.onended = () => { try { fuente.disconnect(); volumen.disconnect(); } catch { /* ya liberado */ } };
    const tarde = desde === undefined ? 0 : (performance.now() - desde) / 1000;
    fuente.start(0, tarde > 0.03 && tarde < onda.duration ? tarde : 0);
    if (variante === 'panel') {
      const fin = c.currentTime + FIN_PANEL_S;
      volumen.gain.setValueAtTime(1, fin - 0.4);
      volumen.gain.linearRampToValueAtTime(0, fin);
      fuente.stop(fin);
    }
    return true;
  } catch {
    return false;
  }
};

let bienvenidaPendiente = false;
/** El logo de entrada ya tomó el sonido de esta sesión: el del panel no se repite. */
let logoTomado = false;
/** El panel marcó la sesión en esta misma carga (aún sin sonar): el logo puede reemplazarlo. */
let marcadaPorPanel = false;

/**
 * Intenta sonar la entrada tras `retrasoMs`; si el autoplay está bloqueado, suena con el primer toque/tecla del
 * próximo minuto (si las preferencias lo siguen permitiendo). `vigente` permite cancelar antes de sonar.
 */
const sonarConRespaldo = (variante: VarianteEntrada, retrasoMs: number, vigente: () => boolean = () => true): void => {
  bienvenidaPendiente = true;
  const intentar = async (desde?: number): Promise<boolean> => {
    const c = crearContexto();
    if (!c) return true; // sin Web Audio: no hay nada que esperar
    if (c.state !== 'running') {
      // Sin gesto previo el navegador puede rechazarlo (también cubre 'interrupted' en iOS Safari).
      await asegurarCorriendo(c, 350);
    }
    return tocarEntrada(desde === undefined && variante === 'logo' ? 'panel' : variante, desde);
  };
  const arrancar = () => {
    if (!vigente()) { bienvenidaPendiente = false; return; }
    // Con el logo, el sonido sigue a la imagen; con un toque posterior suena completo y sin el soplo de salida.
    void intentar(variante === 'logo' ? performance.now() : undefined).then((sono) => {
      if (sono) { bienvenidaPendiente = false; return; }
      // Autoplay bloqueado: desbloquea y suena con el primer pointerdown/touchstart/tecla del próximo minuto.
      const limite = Date.now() + ESPERA_GESTO_MS;
      const alGesto = () => {
        quitar();
        bienvenidaPendiente = false;
        if (Date.now() > limite || !debeSonarBienvenida()) return;
        desbloquear();
        void intentar();
      };
      const eventos = ['pointerdown', 'keydown', 'touchstart'];
      const quitar = () => eventos.forEach((e) => window.removeEventListener(e, alGesto, true));
      eventos.forEach((e) => window.addEventListener(e, alGesto, { capture: true, passive: true }));
      window.setTimeout(() => { quitar(); bienvenidaPendiente = false; }, ESPERA_GESTO_MS);
    });
  };
  if (retrasoMs <= 0) arrancar();
  else window.setTimeout(arrancar, retrasoMs);
};

const movimientoReducidoActivo = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    document.documentElement?.dataset?.motion === 'off' ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
};

/** Programa el sonido de bienvenida (se llama al entrar a un panel con sesión, cuando no hubo logo de entrada). */
export const programarBienvenida = (): void => {
  if (typeof window === 'undefined' || logoTomado || bienvenidaPendiente || yaSonoEnSesion() || !debeSonarBienvenida()) return;
  marcarSonada();
  marcadaPorPanel = true;
  sonarConRespaldo(movimientoReducidoActivo() ? 'breve' : 'panel', 450, () => !logoTomado);
};

/**
 * Se llama en el primer fotograma del splash/logo. Toma el sonido de la sesión, así que el del panel ya no
 * suena después. Respeta silencio, horario silencioso, movimiento reducido e interruptor.
 */
/** `cuando`: el logo reserva el sonido desde ya, pero suena al cumplirse (cuando la animación arranca de verdad). */
export const sonarLogo = (opciones: { reducido?: boolean; cuando?: Promise<unknown> } = {}): void => {
  if (typeof window === 'undefined' || logoTomado) return;
  logoTomado = true; // aunque no deba sonar, el panel tampoco suena: la entrada ya ocurrió con el logo
  if ((yaSonoEnSesion() && !marcadaPorPanel) || !debeSonarBienvenida()) return;
  marcarSonada();
  const variante: VarianteEntrada = (opciones.reducido ?? movimientoReducidoActivo()) ? 'breve' : 'logo';
  // Se prepara mientras la app termina de cargar, para que suene en el primer cuadro.
  void prepararEntrada(variante).catch(() => undefined);
  // Encender el audio también tarda un momento: se hace desde ya.
  const c = crearContexto();
  if (c) void asegurarCorriendo(c);
  if (opciones.cuando) void opciones.cuando.then(() => sonarConRespaldo(variante, 0));
  else sonarConRespaldo(variante, 0);
};

/** Solo para pruebas. */
export const _reiniciarSonidoEntrada = (): void => {
  logoTomado = false;
  marcadaPorPanel = false;
  bienvenidaPendiente = false;
};

export type ResultadoPrueba = 'sono' | 'bloqueado' | 'sin-audio';

/**
 * Botón "Probar" de Preferencias: es un clic, así que desbloquea el audio y suena aunque haya silencio u horario
 * silencioso. Devuelve qué pasó para mostrarlo (útil para verificar en móvil y escritorio).
 */
export const probarSonidoEntrada = async (): Promise<ResultadoPrueba> => {
  if (typeof window === 'undefined') return 'sin-audio';
  gestoRecibido = true;
  const c = crearContexto();
  if (!c) return 'sin-audio';
  await asegurarCorriendo(c, 600);
  return (await tocarEntrada('panel')) ? 'sono' : 'bloqueado';
};

/** Vista previa desde Preferencias (compatibilidad). */
export const previsualizarBienvenida = (): void => { void probarSonidoEntrada(); };

/* ---------------- Sonido para avisos entrantes ---------------- */

const CLAVE_REPRODUCIDOS = 'ff-sonido-reproducidos';
const MIN_ENTRE_SONIDOS_MS = 1500;
let ultimoSonido = 0;

/** Registro compartido entre pestañas: un mismo aviso suena una sola vez. */
const yaReproducido = (clave: string): boolean => {
  try {
    const ahora = Date.now();
    const lista = (JSON.parse(localStorage.getItem(CLAVE_REPRODUCIDOS) || '[]') as Array<[string, number]>)
      .filter(([, at]) => ahora - at < 6 * 60 * 60 * 1000);
    if (lista.some(([k]) => k === clave)) return true;
    lista.push([clave, ahora]);
    localStorage.setItem(CLAVE_REPRODUCIDOS, JSON.stringify(lista.slice(-80)));
  } catch { /* sin almacenamiento: no se deduplica entre pestañas */ }
  return false;
};

let pushCache: { activo: boolean; at: number } | null = null;
const pushActivoEnDispositivo = async (): Promise<boolean> => {
  if (pushCache && Date.now() - pushCache.at < 60_000) return pushCache.activo;
  let activo = false;
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      activo = Boolean(await reg?.pushManager?.getSubscription());
    }
  } catch { activo = false; }
  pushCache = { activo, at: Date.now() };
  return activo;
};

// Si llegan varios avisos juntos suena solo uno: el de mayor prioridad.
const PRIORIDAD: Record<ClavePreferencia, number> = { system: 5, payments: 4, clients: 3, memberships: 2, schedule: 1 };

export interface AvisoSonoro { id?: string | number; type?: string | null; title?: string; message?: string }

/**
 * Suena el tono del aviso más importante de la lista, si las preferencias lo permiten.
 * `ambito` separa avisos del gimnasio ('g') y del socio ('m') para el registro entre pestañas.
 * Resultado: 'sono'; 'omitido' (no debía sonar: preferencias, horario, ya sonó o ráfaga);
 * 'bloqueado' (debía sonar, pero el navegador aún no permite audio).
 */
export type ResultadoSonido = 'sono' | 'omitido' | 'bloqueado';

export const sonarAvisos = async (avisos: AvisoSonoro[], ambito: 'g' | 'm'): Promise<ResultadoSonido> => {
  if (!avisos.length || typeof document === 'undefined') return 'omitido';
  const candidatos = avisos
    .map((a) => ({ a, tono: tonoParaTipo(String(a.type || 'system')), clave: claveDeTipo(a.type) }))
    .filter((x) => x.tono !== null)
    .sort((x, y) => PRIORIDAD[y.clave] - PRIORIDAD[x.clave]);
  if (!candidatos.length) return 'omitido';

  // Pestaña oculta con Web Push activo: ya suena la notificación del sistema.
  if (document.visibilityState === 'hidden' && (await pushActivoEnDispositivo())) return 'omitido';

  // Todos los avisos de la tanda quedan registrados aunque solo suene uno.
  const nuevos = candidatos.filter((x) => x.a.id === undefined || !yaReproducido(`${ambito}:${x.a.id}`));
  const primero = nuevos[0];
  if (!primero?.tono) return 'omitido';
  if (Date.now() - ultimoSonido < MIN_ENTRE_SONIDOS_MS) return 'omitido';
  if (!tocar(primero.tono)) return 'bloqueado';
  ultimoSonido = Date.now();
  return 'sono';
};

/**
 * Detector de avisos nuevos para listas que se consultan periódicamente. La primera lista solo
 * se memoriza (al entrar no suena lo que ya estaba); después devuelve los no leídos que no se
 * habían visto. `reiniciar()` al cambiar de sucursal o de sesión.
 */
export const crearDetectorNuevos = <T extends { id: string | number; read?: boolean }>() => {
  let vistos: Set<string> | null = null;
  return {
    nuevos(lista: T[]): T[] {
      const ids = new Set(lista.map((n) => String(n.id)));
      if (vistos === null) {
        vistos = ids;
        return [];
      }
      const previos = vistos;
      const nuevos = lista.filter((n) => !n.read && !previos.has(String(n.id)));
      vistos = new Set([...previos, ...ids]);
      return nuevos;
    },
    reiniciar() { vistos = null; },
  };
};

/* ---------------- Arranque: gestos y mensajes del Service Worker ---------------- */

let instalado = false;

/**
 * Se llama una vez en main.ts:
 *  - Desbloquea el audio con el primer gesto (clic, tecla o toque).
 *  - Escucha los push que el Service Worker reenvía cuando la app está a la vista y le
 *    responde si lo atendió; si el audio está bloqueado aquí, el SW deja que suene la notificación del sistema.
 */
export const instalarSonidosNotificacion = (): void => {
  if (instalado || typeof window === 'undefined') return;
  instalado = true;
  for (const evento of ['pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(evento, desbloquear, { capture: true, passive: true });
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      const d = event.data as { kind?: string; type?: string; notificationId?: number | string; role?: string } | null;
      if (!d || d.kind !== 'sahwa:push') return;
      const puerto = event.ports?.[0];
      const ambito = String(d.role || '').toLowerCase() === 'member' ? 'm' : 'g';
      void sonarAvisos([{ id: d.notificationId ?? undefined, type: d.type }], ambito)
        .then((r) => puerto?.postMessage({ handled: r !== 'bloqueado' }))
        .catch(() => puerto?.postMessage({ handled: false }));
    });
  }
};
