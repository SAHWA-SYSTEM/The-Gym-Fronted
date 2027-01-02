<script setup lang="ts">
import { regionActual } from '@/utils/region';
/**
 * Registro del rostro para la asistencia facial, con consentimiento explícito, y eliminación de los datos.
 * Lo usan recepción (endpoint /api/gym/clientes/{id}/rostro, socio presente) y el propio socio
 * (/api/member/biometria/rostro). El vector se calcula aquí; al servidor no se sube ninguna foto.
 *
 * Si no hay cámara o el modelo no carga, se explica y el socio sigue entrando con su QR o registro manual.
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import BotonCamara from '@/components/ui/BotonCamara.vue';
import { useCamara } from '@/composables/useCamara';
import { apiFetch } from '@/utils/apiCliente';
import { invalidarCompartido, obtenerCompartido } from '@/utils/peticionCompartida';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { brilloVideo, camaraDisponible, cargarMotorRostro, distancia, leerRostro, miniatura, promediarDescriptores, textoMotivo } from '@/utils/rostro';
import { tx } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{
  endpoint: string;
  nombre?: string;
  /** "socio": el propio socio en su app; "personal": recepción con el socio presente. */
  quien?: 'socio' | 'personal';
  /** Token alterno (enrolamiento tras el registro público). Por defecto, la sesión actual. */
  token?: string;
  /** Mostrar "Eliminar datos" (el token de enrolamiento no puede borrar). */
  permitirEliminar?: boolean;
}>(), { nombre: '', quien: 'personal', token: '', permitirEliminar: true });
const tokenApi = () => props.token || getGymToken();
const emit = defineEmits<{ cerrar: []; cambio: [registrado: boolean] }>();

type Estado = { disponible: boolean; registrado: boolean; consentimiento_en: string | null; modelo_vigente?: boolean | null };
const TOMAS = 3;
/** Lecturas seguidas sin rostro tras las que se revisa si la imagen llega negra. */
const SIN_ROSTRO = 4;

const estado = ref<Estado | null>(null);
const cargando = ref(true);
const error = ref('');
const exito = ref('');
const fase = ref<'resumen' | 'consentimiento' | 'captura' | 'confirmar'>('resumen');
/* Resultado de la captura que la persona revisa antes de guardar (la miniatura no sale del navegador). */
const capturado = ref<{ descriptor: number[]; foto: string; calidad: number } | null>(null);
const guardando = ref(false);
const consiento = ref(false);
const guia = ref('');
const progreso = ref(0);
const ocupado = ref(false);
const confirmarBorrado = ref(false);
const video = ref<HTMLVideoElement | null>(null);
const { espejo, hayOtra, cambiando, abrir, cambiar, cerrar: detenerCamara } = useCamara(video);
const preparando = ref(false);
/* Cada captura lleva su turno: cancelar, cerrar o repetir invalida la anterior aunque siga leyendo un cuadro. */
let turno = 0;

const hayCamara = camaraDisponible();
const fechaConsentimiento = computed(() => {
  const f = estado.value?.consentimiento_en ? new Date(estado.value.consentimiento_en.replace(' ', 'T')) : null;
  return f && !Number.isNaN(f.getTime()) ? f.toLocaleDateString(regionActual(), { day: '2-digit', month: 'long', year: 'numeric' }) : '';
});

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try {
    estado.value = await obtenerCompartido(`GET ${props.endpoint}`, () => apiFetch<Estado>(props.endpoint, { token: tokenApi(), cache: 'no-store' }));
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo consultar el registro facial.', 'Could not check the face record.'));
  } finally {
    cargando.value = false;
  }
};

const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

const cancelarCaptura = () => {
  turno++;
  detenerCamara();
  fase.value = 'resumen';
};

const iniciarCaptura = async () => {
  const mio = ++turno;
  const sigue = () => mio === turno;
  error.value = '';
  exito.value = '';
  fase.value = 'captura';
  progreso.value = 0;
  preparando.value = true;
  guia.value = tx('Preparando cámara y modelo…', 'Getting camera and model ready…');
  try {
    if (!(await abrir('user', 'rostro')) && !sigue()) return;
    await cargarMotorRostro();
    if (!sigue()) return;
    preparando.value = false;
    let sinRostro = 0;
    const tomas: number[][] = [];
    const calidades: number[] = [];
    let intentos = 0;
    guia.value = tx('Centra el rostro en el óvalo, con luz de frente.', 'Center your face in the oval, with light in front.');
    while (sigue() && tomas.length < TOMAS && intentos < 90) {
      intentos++;
      const v = video.value;
      if (!v || v.readyState < 2 || cambiando.value) { await esperar(250); continue; }
      const lectura = await leerRostro(v, { estricto: true });
      if (!sigue()) return;
      if (!lectura.ok) {
        sinRostro = lectura.motivo === 'sin-rostro' ? sinRostro + 1 : 0;
        guia.value = sinRostro >= SIN_ROSTRO && brilloVideo(v) < 12
          ? tx('La cámara se ve negra. Destápala, cierra otros programas que la usen o cambia de cámara.', 'The camera looks black. Uncover it, close other apps using it or switch cameras.')
          : textoMotivo(lectura.motivo);
        await esperar(350);
        continue;
      }
      // Todas las tomas deben ser de la misma persona.
      if (tomas.length && distancia(tomas[0]!, lectura.descriptor) > 0.45) {
        tomas.length = 0;
        calidades.length = 0;
        progreso.value = 0;
        guia.value = tx('Las tomas no coinciden. Volvamos a empezar; solo una persona frente a la cámara.', 'Captures don’t match. Starting over; only one person in front of the camera.');
        await esperar(600);
        continue;
      }
      sinRostro = 0;
      tomas.push(lectura.descriptor);
      calidades.push(lectura.calidad ? (Math.min(1, lectura.calidad.nitidez / 60) + lectura.calidad.centrado + lectura.confianza) / 3 : lectura.confianza);
      progreso.value = tomas.length;
      guia.value = tomas.length < TOMAS ? tx('Bien. Gira ligeramente la cabeza…', 'Good. Turn your head slightly…') : tx('Listo. Revisa la toma antes de guardar.', 'Done. Review the capture before saving.');
      await esperar(700);
    }
    if (!sigue()) return;
    if (tomas.length < TOMAS) throw new Error(tx('No se logró una lectura clara. Revisa la luz y vuelve a intentarlo.', 'Could not get a clear reading. Check the lighting and try again.'));
    // Paso de confirmación: nada se guarda hasta que la persona revise la toma.
    capturado.value = {
      descriptor: promediarDescriptores(tomas),
      foto: video.value ? miniatura(video.value, espejo.value) : '',
      calidad: Math.round((calidades.reduce((a, b) => a + b, 0) / Math.max(1, calidades.length)) * 100),
    };
    fase.value = 'confirmar';
  } catch (e) {
    if (!sigue()) return;
    error.value = (e as { name?: string })?.name === 'NotAllowedError'
      ? tx('Se negó el permiso de cámara. Actívalo en el navegador para registrar el rostro.', 'Camera permission was denied. Enable it in the browser to save the face.')
      : textoSeguro(e, tx('No se pudo registrar el rostro.', 'Could not save the face.'));
    fase.value = 'resumen';
  } finally {
    if (sigue()) { detenerCamara(); preparando.value = false; }
  }
};

const guardar = async () => {
  if (!capturado.value || guardando.value) return;
  guardando.value = true;
  ocupado.value = true;
  error.value = '';
  try {
    await apiFetch(props.endpoint, {
      method: 'POST',
      token: tokenApi(),
      body: { descriptor: capturado.value.descriptor, consentimiento: true },
    });
    invalidarCompartido(`GET ${props.endpoint.replace(/\/rostro$/, '')}`);
    exito.value = tx('Rostro registrado. Ya puede entrar con el escáner facial.', 'Face saved. Face check-in is now enabled.');
    capturado.value = null;
    emit('cambio', true);
    fase.value = 'resumen';
    await cargar();
  } catch (e) {
    // El servidor explica la causa (p. ej. falta la migración) con su referencia; la toma se conserva para reintentar.
    error.value = textoSeguro(e, tx('No se pudo registrar el rostro.', 'Could not save the face.'));
  } finally {
    guardando.value = false;
    ocupado.value = false;
  }
};
const repetir = () => {
  capturado.value = null;
  void iniciarCaptura();
};

const eliminar = async () => {
  if (ocupado.value) return;
  ocupado.value = true;
  error.value = '';
  try {
    await apiFetch(props.endpoint, { method: 'DELETE', token: tokenApi() });
    invalidarCompartido(`GET ${props.endpoint.replace(/\/rostro$/, '')}`);
    exito.value = tx('Datos biométricos eliminados.', 'Biometric data deleted.');
    confirmarBorrado.value = false;
    emit('cambio', false);
    await cargar();
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudieron eliminar los datos.', 'Could not delete the data.'));
  } finally {
    ocupado.value = false;
  }
};

onMounted(cargar);
onUnmounted(() => {
  turno++;
  detenerCamara();
});
</script>

<template>
  <FfDialogo :titulo="tx('Asistencia con rostro', 'Face check-in')" :subtitulo="nombre" ancho="sm" :ocupado="ocupado" @cerrar="emit('cerrar')">
    <EstadoVista v-if="cargando" estado="cargando" compacto />
    <EstadoVista v-else-if="!estado" estado="error" :detalle="error" compacto @reintentar="cargar" />

    <div v-else class="rostro">
      <FfAlert v-if="exito" tono="exito" compacto>{{ exito }}</FfAlert>
      <FfAlert v-if="error" tono="peligro" compacto>{{ error }}</FfAlert>
      <FfAlert v-if="!estado.disponible" tono="advertencia" compacto :titulo="tx('No disponible', 'Unavailable')">
        {{ tx('El servidor aún no tiene habilitada la asistencia facial.', 'Face check-in is not enabled on the server yet.') }}
      </FfAlert>

      <!-- Resumen -->
      <template v-if="fase === 'resumen'">
        <div class="rostro__estado" :class="{ 'rostro__estado--activo': estado.registrado }">
          <span class="rostro__icono" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10v1M15 10v1M9.5 15a3.5 3.5 0 0 0 5 0" /></svg>
            <i v-if="estado.registrado"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9" /></svg></i>
          </span>
          <strong>{{ estado.registrado ? tx('Rostro registrado', 'Face saved') : tx('Entrar solo con mirar la cámara', 'Check in by looking at the camera') }}</strong>
          <p v-if="estado.registrado">{{ tx('Ya puede entrar con el escáner facial.', 'Face check-in is enabled.') }}<template v-if="fechaConsentimiento"> {{ tx('Aceptó el', 'Consent given on') }} {{ fechaConsentimiento }}.</template></p>
          <p v-else>{{ tx('El registro tarda unos segundos. Mientras tanto se usa el QR o el registro manual.', 'It takes a few seconds. Meanwhile, use the QR or manual check-in.') }}</p>
        </div>
        <FfAlert v-if="estado.registrado && estado.modelo_vigente === false" tono="advertencia" compacto>
          {{ tx('Se actualizó el modelo de reconocimiento: vuelve a registrar el rostro.', 'The recognition model changed: save the face again.') }}
        </FfAlert>

        <div v-if="confirmarBorrado" class="rostro__confirmar">
          <p>{{ tx('Se borrará la plantilla facial. Podrá seguir entrando con QR. ¿Continuar?', 'The face template will be deleted. QR check-in still works. Continue?') }}</p>
          <div class="rostro__acciones">
            <FfButton variante="secundario" :disabled="ocupado" @click="confirmarBorrado = false">{{ tx('Cancelar', 'Cancel') }}</FfButton>
            <FfButton variante="peligro" :cargando="ocupado" @click="eliminar">{{ tx('Eliminar datos', 'Delete data') }}</FfButton>
          </div>
        </div>
        <div v-else class="rostro__acciones">
          <FfButton v-if="estado.registrado && permitirEliminar" variante="fantasma" @click="confirmarBorrado = true">
            {{ tx('Eliminar rostro', 'Delete face') }}
          </FfButton>
          <FfButton v-if="estado.disponible && hayCamara" @click="fase = 'consentimiento'; consiento = false; exito = ''">
            {{ estado.registrado ? tx('Volver a registrar', 'Save again') : tx('Registrar rostro', 'Save face') }}
          </FfButton>
        </div>
        <p v-if="!hayCamara" class="rostro__nota">
          {{ tx('Este dispositivo o navegador no da acceso a la cámara (se necesita HTTPS y permiso). Usa otro equipo o el QR.', 'This device or browser has no camera access (HTTPS and permission required). Use another device or the QR.') }}
        </p>
      </template>

      <!-- Consentimiento -->
      <template v-else-if="fase === 'consentimiento'">
        <ul class="rostro__aviso">
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.5 5H15l2 3h2a2 2 0 0 1 2 2v7M19 19H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h1.5M9.5 11a3.5 3.5 0 0 0 4.6 5" /></svg>
            <span>{{ tx('No se guarda ninguna foto, solo una plantilla numérica cifrada.', 'No photo is stored, only an encrypted numeric template.') }}</span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.500 7-10V6zM9 12l2 2 4-4" /></svg>
            <span>{{ tx('Solo sirve para registrar la asistencia en las sucursales de su membresía.', 'It is only used for check-in at the membership’s branches.') }}</span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>
            <span>{{ tx('Es voluntario y se puede borrar cuando quiera. El QR sigue funcionando.', 'It is optional and can be deleted anytime. The QR keeps working.') }}</span>
          </li>
        </ul>
        <label class="rostro__check">
          <input v-model="consiento" type="checkbox" />
          <span>{{ quien === 'socio'
            ? tx('Acepto el registro de mi rostro para la asistencia.', 'I consent to saving my face for check-in.')
            : tx('El socio está presente y acepta el registro de su rostro.', 'The member is present and consents to saving their face.') }}</span>
        </label>
        <div class="rostro__acciones">
          <FfButton variante="secundario" @click="fase = 'resumen'">{{ tx('Cancelar', 'Cancel') }}</FfButton>
          <FfButton :disabled="!consiento" motivo="Marca la casilla de consentimiento" @click="iniciarCaptura">{{ tx('Abrir cámara', 'Open camera') }}</FfButton>
        </div>
      </template>

      <!-- Confirmación: revisar la toma antes de guardar -->
      <template v-else-if="fase === 'confirmar' && capturado">
        <div class="rostro__revision">
          <span class="rostro__foto"><img v-if="capturado.foto" :src="capturado.foto" :alt="tx('Toma capturada', 'Captured image')" /></span>
          <strong>{{ tx('¿Se ve bien la toma?', 'Does the capture look right?') }}</strong>
          <span class="rostro__calidad">{{ tx('Calidad', 'Quality') }} {{ capturado.calidad }}%</span>
          <small>{{ tx('La imagen solo se muestra aquí; no se guarda.', 'The image is only shown here; it is not stored.') }}</small>
        </div>
        <div class="rostro__acciones">
          <FfButton variante="secundario" :disabled="guardando" @click="repetir">{{ tx('Repetir', 'Retake') }}</FfButton>
          <FfButton :cargando="guardando" :texto-cargando="tx('Guardando…', 'Saving…')" @click="guardar">{{ tx('Confirmar y guardar', 'Confirm and save') }}</FfButton>
        </div>
      </template>

      <!-- Captura -->
      <template v-else>
        <div class="rostro__camara" :class="{ espejo }">
          <video ref="video" autoplay playsinline muted></video>
          <!-- Fuera del óvalo se oscurece; el aro se llena con cada toma buena. -->
          <svg class="rostro__guia-ovalo" viewBox="0 0 300 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <path class="velo" fill-rule="evenodd" d="M-300-300H600V640H-300zM150 40c-58 0-98 48-98 122s42 138 98 138 98-64 98-138S208 40 150 40z" />
            <path class="aro" pathLength="100" d="M150 40c58 0 98 48 98 122s-42 138-98 138-98-64-98-138S92 40 150 40z" />
            <path class="aro aro--lleno" pathLength="100" :style="{ strokeDashoffset: 100 - (progreso / TOMAS) * 100 }" d="M150 40c58 0 98 48 98 122s-42 138-98 138-98-64-98-138S92 40 150 40z" />
          </svg>
          <BotonCamara v-if="hayOtra" :cambiando="cambiando" @cambiar="cambiar" />
          <span v-if="preparando" class="rostro__cargando" aria-hidden="true"></span>
        </div>
        <div class="rostro__mensaje">
          <p aria-live="polite">{{ guia }}</p>
          <span v-if="!preparando" role="progressbar" :aria-valuenow="progreso" aria-valuemin="0" :aria-valuemax="TOMAS" :aria-label="tx('Tomas', 'Captures')">{{ tx(`Toma ${Math.min(progreso + 1, TOMAS)} de ${TOMAS}`, `Capture ${Math.min(progreso + 1, TOMAS)} of ${TOMAS}`) }}</span>
        </div>
        <FfButton variante="secundario" @click="cancelarCaptura">{{ tx('Cancelar', 'Cancel') }}</FfButton>
      </template>
    </div>
  </FfDialogo>
</template>

<style scoped>
.rostro { display: flex; flex-direction: column; gap: 18px; }
.rostro svg { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.rostro__estado { display: grid; justify-items: center; gap: 6px; padding: 10px 8px 2px; text-align: center; }
.rostro__icono { position: relative; display: grid; place-items: center; width: 92px; height: 92px; margin-bottom: 10px; border-radius: 50%; background: color-mix(in srgb, var(--ui-accent) 14%, transparent); color: var(--ui-accent); }
.rostro__icono > svg { width: 46px; height: 46px; }
.rostro__icono i { position: absolute; right: 0; bottom: 0; display: grid; place-items: center; width: 30px; height: 30px; border: 3px solid var(--ui-surface); border-radius: 50%; background: var(--ui-success); color: var(--ui-surface); }
.rostro__icono i svg { width: 16px; height: 16px; stroke-width: 3; }
.rostro__estado--activo .rostro__icono { background: color-mix(in srgb, var(--ui-success) 14%, transparent); color: var(--ui-success); }
.rostro__estado strong { color: var(--ui-title); font-size: 1.1rem; line-height: 1.3; }
.rostro__estado p { max-width: 34ch; margin: 0; color: var(--ui-muted); font-size: var(--ui-fs-body); line-height: 1.5; }
.rostro__acciones { display: flex; flex-wrap: wrap; gap: 10px; }
.rostro__acciones > * { flex: 1 1 140px; }
.rostro__confirmar p { margin: 0 0 12px; color: var(--ui-text); font-size: var(--ui-fs-body); line-height: 1.5; text-align: center; }
.rostro__nota { margin: 0; color: var(--ui-muted); font-size: var(--ui-fs-small); line-height: 1.5; text-align: center; }

.rostro__aviso { display: grid; gap: 14px; margin: 0; padding: 0; list-style: none; }
.rostro__aviso li { display: flex; align-items: flex-start; gap: 12px; color: var(--ui-text); font-size: var(--ui-fs-body); line-height: 1.45; }
.rostro__aviso svg { width: 24px; height: 24px; flex: none; color: var(--ui-accent); }
.rostro__check { display: flex; align-items: flex-start; gap: 12px; padding: 14px; border-radius: var(--ui-radius); background: var(--ui-surface-2); color: var(--ui-title); font-size: var(--ui-fs-body); line-height: 1.45; cursor: pointer; }
.rostro__check input { width: 20px; height: 20px; flex: none; margin-top: 1px; accent-color: var(--ui-primary); }

/* Sobre la imagen de la cámara los trazos van claros con fondo oscuro, sin importar el tema. */
.rostro__camara { position: relative; overflow: hidden; height: clamp(260px, calc(92dvh - 330px), 420px); border-radius: var(--ui-radius-lg); background: #000; }
.rostro__camara video { display: block; width: 100%; height: 100%; object-fit: cover; }
.rostro__camara.espejo video { transform: scaleX(-1); }
.rostro__guia-ovalo { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.rostro__guia-ovalo .velo { fill: rgba(0, 0, 0, 0.58); stroke: none; }
.rostro__guia-ovalo .aro { stroke: rgba(255, 255, 255, 0.45); stroke-width: 5; }
.rostro__guia-ovalo .aro--lleno { stroke: var(--ui-success); stroke-width: 7; stroke-dasharray: 100; transition: stroke-dashoffset 0.45s ease; }
.rostro__cargando { position: absolute; top: 50%; left: 50%; width: 44px; height: 44px; margin: -22px; border: 4px solid rgba(255, 255, 255, 0.25); border-top-color: #fff; border-radius: 50%; animation: rostro-gira 0.9s linear infinite; }
@keyframes rostro-gira { to { transform: rotate(360deg); } }
.rostro__mensaje { display: grid; gap: 4px; min-height: 4.4em; align-content: center; text-align: center; }
.rostro__mensaje p { margin: 0; color: var(--ui-title); font-size: 1.05rem; font-weight: 600; line-height: 1.35; }
.rostro__mensaje span { color: var(--ui-muted); font-size: var(--ui-fs-small); }

.rostro__revision { display: grid; justify-items: center; gap: 6px; text-align: center; }
.rostro__foto { width: 168px; aspect-ratio: 1; margin-bottom: 8px; overflow: hidden; border: 5px solid var(--ui-success); border-radius: 50%; background: #000; }
.rostro__foto img { display: block; width: 100%; height: 100%; object-fit: cover; }
.rostro__revision strong { color: var(--ui-title); font-size: 1.1rem; }
.rostro__calidad { color: var(--ui-success); font-weight: 700; }
.rostro__revision small { color: var(--ui-muted); font-size: var(--ui-fs-small); }
@media (prefers-reduced-motion: reduce) { .rostro__cargando { animation-duration: 3s; } .rostro__guia-ovalo .aro--lleno { transition: none; } }
</style>
