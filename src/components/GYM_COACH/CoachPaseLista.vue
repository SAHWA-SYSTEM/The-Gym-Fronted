<script setup lang="ts">
import { BIOMETRIA } from '@/config/funciones';
import { tr } from './coachTextos'
/**
 * Pase de lista del entrenador en una clase o evento de hoy, con rostro (cámara frontal) o QR (cámara trasera:
 * credencial del socio o QR de su reserva). Reutiliza el motor facial y el lector QR del control de acceso
 * (utils/rostro, BarcodeDetector o jsQR) y apaga la cámara al cambiar de modo o al cerrar.
 *
 * El backend (/coach/agenda/{id}/pase-lista) valida reserva y cupo, marca la sesión y registra la entrada al
 * gimnasio sin duplicados. Sin lugar apartado responde 409 con requiere_confirmacion: aquí se confirma.
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { camaraDisponible, cargarMotorRostro, distancia, leerRostro, TEXTO_MOTIVO } from '@/utils/rostro';
import { CoachApiError, coachApi, plural } from './coachApi';

type Modo = 'rostro' | 'qr';
interface Sesion { id: number; nombre: string; inicio: string; fin: string; tipo?: 'clase' | 'evento'; capacidad: number; reservas: number; asistieron: number }
interface Respuesta { nombre: string; marcado?: boolean; duplicado?: boolean; nueva_reserva?: boolean; message?: string; aviso?: string | null; entrada_gimnasio?: { registrada: boolean; duplicada: boolean } }
interface Registro { clave: number; nombre: string; estado: 'ok' | 'repetido' | 'error'; detalle: string }
type Credencial = { metodo: 'qr'; codigo_qr: string } | { metodo: 'rostro'; descriptor: number[] };

// demo: sin clases propias hoy se puede probar la cámara y el lector; no llama al backend ni registra nada.
const props = defineProps<{ sesion: Sesion; modo: Modo; demo?: boolean }>();
const emit = defineEmits<{ cerrar: [cambios: boolean] }>();

const modo = ref<Modo>(props.modo);
const video = ref<HTMLVideoElement | null>(null);
const estado = ref('');
const error = ref('');
const ocupado = ref(false);
const registros = ref<Registro[]>([]);
const asistieron = ref(props.sesion.asistieron);
const reservas = ref(props.sesion.reservas);
const pendiente = ref<{ credencial: Credencial; nombre: string; cupo: number; mensaje: string } | null>(null);
const hayCamara = camaraDisponible();
let cambios = false;
let stream: MediaStream | null = null;
let ciclo = 0;
let clave = 0;
let ultimoCodigo = '';
let ultimoCodigoEn = 0;
let detector: { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } | null = null;
let jsQR: ((d: Uint8ClampedArray, w: number, h: number, o?: object) => { data?: string } | null) | null = null;
let lienzo: HTMLCanvasElement | null = null;

const QR_VALIDO = /^([A-Za-z0-9]{64}|EVT-[A-Fa-f0-9]{32})$/;
const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const titulo = computed(() => (props.demo ? tr('Probar pase de lista') : tr('Pase de lista · {0}', props.sesion.nombre)));
const subtitulo = computed(() => (props.demo
  ? tr('Modo prueba · sin clases asignadas hoy')
  : tr('{0} de hoy · {1}–{2}', props.sesion.tipo === 'evento' ? tr('Evento') : tr('Clase'), props.sesion.inicio, props.sesion.fin)));
const progreso = computed(() => (reservas.value ? Math.min(100, Math.round((asistieron.value * 100) / Math.max(reservas.value, 1))) : 0));

const detener = () => {
  ciclo++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if (video.value) video.value.srcObject = null;
};

// Último resultado, grande sobre la cámara: se lee a distancia sin buscar en la lista.
const ultimo = ref<Registro | null>(null);
let quitarUltimo: number | undefined;
const anotar = (nombre: string, estadoR: Registro['estado'], detalle: string) => {
  registros.value = [{ clave: ++clave, nombre, estado: estadoR, detalle }, ...registros.value].slice(0, 8);
  if (estadoR === 'ok') navigator.vibrate?.(12);
  ultimo.value = registros.value[0] ?? null;
  window.clearTimeout(quitarUltimo);
  quitarUltimo = window.setTimeout(() => { ultimo.value = null; }, 2600);
};

const enviar = async (credencial: Credencial, confirmar = false) => {
  if (props.demo) {
    anotar(credencial.metodo === 'rostro' ? tr('Rostro detectado') : tr('QR leído'), 'repetido', tr('Modo prueba: la cámara funciona; no se registró asistencia'));
    return;
  }
  ocupado.value = true;
  error.value = '';
  try {
    const r = await coachApi<Respuesta>(`/agenda/${props.sesion.id}/pase-lista`, { method: 'POST', body: { ...credencial, confirmar } });
    if (r.duplicado) {
      anotar(r.nombre, 'repetido', tr('Ya tenía asistencia en esta sesión'));
      return;
    }
    cambios = true;
    asistieron.value++;
    if (r.nueva_reserva) reservas.value++;
    const entrada = r.entrada_gimnasio?.duplicada ? tr('entrada al gimnasio ya registrada hoy') : tr('entrada al gimnasio registrada');
    anotar(r.nombre, 'ok', `${r.nueva_reserva ? tr('Lugar confirmado · ') : ''}${entrada}`);
    if (r.aviso) error.value = r.aviso;
  } catch (e) {
    const datos = e instanceof CoachApiError ? e.datos : {};
    if (e instanceof CoachApiError && e.status === 409 && datos.requiere_confirmacion) {
      pendiente.value = { credencial, nombre: String(datos.nombre || tr('Socio')), cupo: Number(datos.cupo_disponible || 0), mensaje: e.message };
      return;
    }
    const msg = e instanceof Error ? e.message : tr('No se pudo registrar la asistencia.');
    if (datos.nombre) anotar(String(datos.nombre), 'error', msg);
    else error.value = msg;
  } finally {
    ocupado.value = false;
  }
};

const confirmarPendiente = async () => {
  const p = pendiente.value;
  if (!p) return;
  pendiente.value = null;
  await enviar(p.credencial, true);
};

const abrirCamara = async (frontal: boolean, turno: number) => {
  const nuevo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: frontal ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  if (turno !== ciclo) { nuevo.getTracks().forEach((t) => t.stop()); return; }
  stream = nuevo;
  await nextTick();
  if (turno !== ciclo) { detener(); return; }
  if (video.value) {
    video.value.srcObject = stream;
    await video.value.play().catch(() => {});
  }
};

const leerQr = async (v: HTMLVideoElement): Promise<string> => {
  if (detector) return String((await detector.detect(v))?.[0]?.rawValue || '').trim();
  if (!jsQR || !v.videoWidth) return '';
  lienzo ??= document.createElement('canvas');
  const w = Math.min(v.videoWidth, 800);
  const h = Math.round((v.videoHeight * w) / v.videoWidth);
  lienzo.width = w;
  lienzo.height = h;
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  ctx.drawImage(v, 0, 0, w, h);
  return String(jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data || '').trim();
};

const iniciarQr = async (turno: number) => {
  const D = (window as unknown as { BarcodeDetector?: new (o: object) => typeof detector }).BarcodeDetector;
  if (D) detector = new D({ formats: ['qr_code'] });
  else jsQR = (await import('jsqr')).default as unknown as typeof jsQR;
  await abrirCamara(false, turno);
  if (turno !== ciclo) return;
  estado.value = tr('Apunta al QR de la credencial o de la reserva del socio.');
  while (turno === ciclo) {
    const v = video.value;
    if (v && v.readyState >= 2 && !ocupado.value && !pendiente.value) {
      const raw = await leerQr(v).catch(() => '');
      const repetido = raw === ultimoCodigo && Date.now() - ultimoCodigoEn < 4000;
      if (QR_VALIDO.test(raw) && !repetido) {
        ultimoCodigo = raw;
        ultimoCodigoEn = Date.now();
        await enviar({ metodo: 'qr', codigo_qr: raw });
      }
    }
    await esperar(320);
  }
};

const iniciarRostro = async (turno: number) => {
  await abrirCamara(true, turno);
  if (turno !== ciclo) return;
  estado.value = tr('Preparando reconocimiento…');
  await cargarMotorRostro();
  let anterior: number[] | null = null;
  while (turno === ciclo) {
    const v = video.value;
    if (!v || v.readyState < 2 || ocupado.value || pendiente.value) { await esperar(300); continue; }
    const lectura = await leerRostro(v);
    if (turno !== ciclo) return;
    if (!lectura.ok) {
      anterior = null;
      estado.value = lectura.motivo === 'sin-rostro' ? tr('Pide al socio que mire a la cámara.') : (TEXTO_MOTIVO[lectura.motivo] || '');
      await esperar(400);
      continue;
    }
    // Dos lecturas seguidas del mismo rostro antes de enviar: evita marcar con un cuadro movido.
    if (!anterior || distancia(anterior, lectura.descriptor) > 0.35) { anterior = lectura.descriptor; await esperar(250); continue; }
    anterior = null;
    estado.value = tr('Rostro detectado, verificando…');
    await enviar({ metodo: 'rostro', descriptor: lectura.descriptor });
    estado.value = tr('Listo para el siguiente socio.');
    await esperar(1800);
  }
};

const iniciar = async () => {
  detener();
  const turno = ciclo;
  error.value = '';
  estado.value = '';
  if (!hayCamara) {
    error.value = tr('Este equipo no da acceso a la cámara (requiere HTTPS y permiso). Marca la asistencia desde la lista.');
    return;
  }
  try {
    if (modo.value === 'qr') await iniciarQr(turno);
    else await iniciarRostro(turno);
  } catch (e) {
    if (turno !== ciclo) return;
    error.value = (e as { name?: string })?.name === 'NotAllowedError' ? tr('Se negó el permiso de cámara.') : (e instanceof Error && e.message) || tr('No se pudo iniciar la cámara.');
  }
};

const cerrar = () => { detener(); emit('cerrar', cambios); };
watch(modo, () => { pendiente.value = null; void iniciar(); });
onMounted(() => { void iniciar(); });
onUnmounted(() => { detener(); window.clearTimeout(quitarUltimo); });
</script>

<template>
  <FfDialogo :titulo="titulo" :subtitulo="subtitulo" ancho="lg" @cerrar="cerrar">
    <div class="pl">
      <!-- Cámara: la altura sale de la ventana, así nunca queda cortada por el pie del diálogo. -->
      <div class="pl__camara" :class="{ espejo: modo === 'rostro', ocupado, 'sin-camara': !hayCamara }">
        <video ref="video" autoplay playsinline muted></video>
        <span class="pl__guia" :class="modo" aria-hidden="true"></span>
        <p v-if="estado" class="pl__estado" aria-live="polite"><i aria-hidden="true"></i>{{ estado }}</p>
        <Transition name="pl-aviso">
          <div v-if="ultimo" :key="ultimo.clave" class="pl__ultimo" :class="`is-${ultimo.estado}`" role="status">
            <strong>{{ ultimo.nombre }}</strong><small>{{ ultimo.detalle }}</small>
          </div>
        </Transition>
      </div>

      <div class="pl__lado">
        <div v-if="BIOMETRIA" class="pl__modos" role="tablist" :aria-label="tr('Método de pase de lista')">
          <button type="button" role="tab" :aria-selected="modo === 'rostro'" :class="{ on: modo === 'rostro' }" @click="modo = 'rostro'">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><circle cx="12" cy="11" r="3" /><path d="M8 17c1-1.6 2.4-2.4 4-2.4s3 .8 4 2.4" /></svg>
            {{ tr('Rostro') }}
          </button>
          <button type="button" role="tab" :aria-selected="modo === 'qr'" :class="{ on: modo === 'qr' }" @click="modo = 'qr'">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M14 14h3v3M21 14v.01M17 21h4v-4M14 18v3" /></svg>
            {{ tr('Código QR') }}
          </button>
        </div>

        <p v-if="demo" class="pl__demo" role="note"><b>{{ tr('Modo prueba.') }}</b> {{ tr('Comprueba la cámara y el lector; no se registra ninguna asistencia.') }}</p>
        <div v-else class="pl__progreso" aria-live="polite">
          <div class="pl__cifra"><strong>{{ asistieron }}</strong><span>{{ tr('de') }} {{ reservas }} {{ tr('con lugar') }}</span><small>{{ tr('Cupo') }} {{ sesion.capacidad }}</small></div>
          <div class="pl__barra"><i :style="{ width: `${progreso}%` }"></i></div>
        </div>

        <p v-if="error" class="pl__error" role="alert">{{ error }} <button v-if="hayCamara" type="button" @click="iniciar">{{ tr('Reintentar') }}</button></p>

        <div v-if="pendiente" class="pl__confirmar" role="alertdialog" :aria-label="tr('Confirmar lugar')">
          <p><strong>{{ pendiente.nombre }}</strong> {{ tr('no tiene lugar apartado.') }} {{ tr('Quedan') }} {{ plural(Number(pendiente.cupo), 'lugar', 'lugares') }}.</p>
          <div>
            <FfButton tamano="sm" variante="secundario" @click="pendiente = null">{{ tr('Omitir') }}</FfButton>
            <FfButton tamano="sm" :cargando="ocupado" @click="confirmarPendiente">{{ tr('Registrar asistencia') }}</FfButton>
          </div>
        </div>

        <ul v-if="registros.length" class="pl__feed">
          <li v-for="r in registros" :key="r.clave" :class="`is-${r.estado}`">
            <span class="pl__feed-ico" aria-hidden="true">
              <svg v-if="r.estado === 'ok'" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></svg>
              <svg v-else-if="r.estado === 'repetido'" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4" /></svg>
              <svg v-else viewBox="0 0 24 24"><path d="M12 8v5M12 16v.01" /><circle cx="12" cy="12" r="9" /></svg>
            </span>
            <div><strong>{{ r.nombre }}</strong><small>{{ r.detalle }}</small></div>
          </li>
        </ul>
        <p v-else-if="!pendiente" class="pl__pista">{{ modo === 'rostro' ? tr('El socio mira de frente a la cámara, con buena luz y sin gorra ni lentes oscuros.') : tr('Sirve el QR de la credencial del socio o el de su reserva, impreso o en pantalla.') }}</p>
      </div>
    </div>
    <template #pie>
      <div class="pl__pie"><FfButton variante="secundario" @click="cerrar">{{ demo ? tr('Terminar prueba') : tr('Terminar pase de lista') }}</FfButton></div>
    </template>
  </FfDialogo>
</template>

<style scoped>
.pl { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(250px, 1fr); gap: 20px; align-items: stretch; }
.pl__lado { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

.pl__camara { position: relative; overflow: hidden; height: clamp(220px, calc(92dvh - 200px), 460px); border-radius: var(--ui-radius-lg); background: rgba(0, 0, 0, 1); }
.pl__camara video { display: block; width: 100%; height: 100%; object-fit: cover; }
.pl__camara.espejo video { transform: scaleX(-1); }
.pl__camara.ocupado::after { content: ''; position: absolute; inset: 0; background: rgba(0, 0, 0, .25); }
.pl__camara.sin-camara .pl__guia { opacity: .35; }
/* Guías centradas, medidas por la altura de la cámara: conservan su forma en cualquier pantalla. */
.pl__guia { position: absolute; top: 46%; left: 50%; transform: translate(-50%, -50%); pointer-events: none; }
.pl__guia.rostro { height: 72%; aspect-ratio: 3 / 4; border: 2px solid color-mix(in srgb, var(--ui-accent) 70%, transparent); border-radius: 50%; }
.pl__guia.qr {
  height: 60%; aspect-ratio: 1;
  --l: 34px; --g: 4px; --c: var(--ui-accent);
  background:
    linear-gradient(var(--c), var(--c)) top left / var(--l) var(--g) no-repeat,
    linear-gradient(var(--c), var(--c)) top left / var(--g) var(--l) no-repeat,
    linear-gradient(var(--c), var(--c)) top right / var(--l) var(--g) no-repeat,
    linear-gradient(var(--c), var(--c)) top right / var(--g) var(--l) no-repeat,
    linear-gradient(var(--c), var(--c)) bottom left / var(--l) var(--g) no-repeat,
    linear-gradient(var(--c), var(--c)) bottom left / var(--g) var(--l) no-repeat,
    linear-gradient(var(--c), var(--c)) bottom right / var(--l) var(--g) no-repeat,
    linear-gradient(var(--c), var(--c)) bottom right / var(--g) var(--l) no-repeat;
}
/* Sobre la imagen de la cámara el texto va siempre claro con fondo oscuro, sin importar el tema. */
.pl__estado { position: absolute; right: 12px; bottom: 12px; left: 12px; display: flex; align-items: center; justify-content: center; gap: 8px; width: fit-content; max-width: calc(100% - 24px); margin: 0 auto; padding: 8px 14px; border-radius: 99px; background: rgba(0, 0, 0, .68); color: rgba(255, 255, 255, .95); font-size: var(--ui-fs-small); line-height: 1.3; }
.pl__estado i { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--ui-accent); animation: pl-late 1.4s ease-in-out infinite alternate; }
.pl__ultimo { position: absolute; top: 12px; right: 12px; left: 12px; z-index: 1; display: grid; gap: 2px; padding: 10px 14px; border-radius: 14px; background: var(--ui-surface); box-shadow: 0 10px 30px rgba(0, 0, 0, .45); border-left: 4px solid var(--ui-success); }
.pl__ultimo.is-repetido { border-left-color: var(--ui-info, var(--ui-accent)); }
.pl__ultimo.is-error { border-left-color: var(--ui-danger); }
.pl__ultimo strong { color: var(--ui-title); font-size: 1rem; line-height: 1.25; overflow-wrap: anywhere; }
.pl__ultimo small { color: var(--ui-muted); font-size: var(--ui-fs-small); }

.pl__modos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 14px; background: var(--ui-surface-2); }
.pl__modos button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 8px; border: 0; border-radius: 10px; background: transparent; color: var(--ui-muted); font: inherit; font-size: var(--ui-fs-small); font-weight: 600; cursor: pointer; transition: background-color .2s, color .2s; }
.pl__modos button svg { width: 19px; height: 19px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.pl__modos button.on { background: var(--ui-surface); color: var(--ui-title); box-shadow: 0 1px 6px rgba(0, 0, 0, .3); }
.pl__modos button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.pl__demo, .pl__pista { margin: 0; color: var(--ui-muted); font-size: var(--ui-fs-small); line-height: 1.5; }
.pl__demo b { color: var(--ui-accent); }
.pl__progreso { display: grid; gap: 8px; }
.pl__cifra { display: flex; align-items: baseline; gap: 8px; }
.pl__cifra strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 2.2rem; line-height: 1; font-variant-numeric: tabular-nums; }
.pl__cifra span { color: var(--ui-text); font-size: var(--ui-fs-small); }
.pl__cifra small { margin-left: auto; color: var(--ui-muted); font-size: var(--ui-fs-small); }
.pl__barra { height: 6px; overflow: hidden; border-radius: 99px; background: var(--ui-surface-2); }
.pl__barra i { display: block; height: 100%; border-radius: inherit; background: var(--ui-success); transition: width .35s ease; }
.pl__error { margin: 0; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--ui-danger) 12%, transparent); color: var(--ui-text); font-size: var(--ui-fs-small); line-height: 1.45; }
.pl__error button { padding: 0; border: 0; background: none; color: var(--ui-accent); font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
.pl__confirmar { display: grid; gap: 10px; padding: 14px; border: 1px solid color-mix(in srgb, var(--ui-warning) 45%, var(--ui-border)); border-radius: 14px; background: color-mix(in srgb, var(--ui-warning) 8%, var(--ui-surface)); }
.pl__confirmar p { margin: 0; color: var(--ui-text); font-size: var(--ui-fs-small); line-height: 1.45; }
.pl__confirmar strong { color: var(--ui-title); }
.pl__confirmar div { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.pl__feed { flex: 1 1 0; min-height: 96px; display: grid; align-content: start; gap: 4px; margin: 0; padding: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--ui-border-strong) transparent; list-style: none; }
.pl__feed li { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--ui-border); }
.pl__feed li:last-child { border-bottom: 0; }
.pl__feed li div { display: grid; min-width: 0; }
.pl__feed strong { color: var(--ui-title); font-size: .92rem; overflow-wrap: anywhere; }
.pl__feed small { color: var(--ui-muted); font-size: .8rem; line-height: 1.35; }
.pl__feed-ico { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%; background: color-mix(in srgb, var(--ui-success) 16%, transparent); color: var(--ui-success); }
.pl__feed-ico svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pl__feed .is-repetido .pl__feed-ico { background: color-mix(in srgb, var(--ui-info, var(--ui-accent)) 16%, transparent); color: var(--ui-info, var(--ui-accent)); }
.pl__feed .is-error .pl__feed-ico { background: color-mix(in srgb, var(--ui-danger) 16%, transparent); color: var(--ui-danger); }
.pl__pie { display: flex; justify-content: flex-end; width: 100%; }

.pl-aviso-enter-active, .pl-aviso-leave-active { transition: opacity .2s ease, transform .2s ease; }
.pl-aviso-enter-from, .pl-aviso-leave-to { opacity: 0; transform: translateY(-8px); }
@keyframes pl-late { from { opacity: .35; } to { opacity: 1; } }

/* Teléfono y tableta vertical: primero la cámara, después los controles. */
@media (max-width: 720px) {
  .pl { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .pl__camara { height: clamp(200px, 44dvh, 400px); }
  .pl__feed { flex: none; min-height: 0; max-height: none; overflow: visible; }
  .pl__pie > * { flex: 1; }
}
@media (prefers-reduced-motion: reduce) { .pl__estado i { animation: none; } .pl__barra i, .pl-aviso-enter-active, .pl-aviso-leave-active { transition: none; } }
</style>
