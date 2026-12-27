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
import { apiFetch } from '@/utils/apiCliente';
import { invalidarCompartido, obtenerCompartido } from '@/utils/peticionCompartida';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { camaraDisponible, cargarMotorRostro, distancia, leerRostro, miniatura, promediarDescriptores, TEXTO_MOTIVO } from '@/utils/rostro';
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
let stream: MediaStream | null = null;
let vivo = true;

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

const detenerCamara = () => {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
};

const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

const iniciarCaptura = async () => {
  error.value = '';
  exito.value = '';
  fase.value = 'captura';
  progreso.value = 0;
  ocupado.value = true;
  guia.value = tx('Preparando cámara y modelo…', 'Getting camera and model ready…');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
    if (!vivo) return detenerCamara();
    if (video.value) {
      video.value.srcObject = stream;
      await video.value.play().catch(() => {});
    }
    await cargarMotorRostro();
    const tomas: number[][] = [];
    const calidades: number[] = [];
    let intentos = 0;
    guia.value = tx('Centra el rostro en el óvalo, con luz de frente.', 'Center your face in the oval, with light in front.');
    while (vivo && tomas.length < TOMAS && intentos < 90) {
      intentos++;
      const v = video.value;
      if (!v || v.readyState < 2) { await esperar(250); continue; }
      const lectura = await leerRostro(v, { estricto: true });
      if (!lectura.ok) {
        guia.value = TEXTO_MOTIVO[lectura.motivo] || '';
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
      tomas.push(lectura.descriptor);
      calidades.push(lectura.calidad ? (Math.min(1, lectura.calidad.nitidez / 60) + lectura.calidad.centrado + lectura.confianza) / 3 : lectura.confianza);
      progreso.value = tomas.length;
      guia.value = tomas.length < TOMAS ? tx('Bien. Gira ligeramente la cabeza…', 'Good. Turn your head slightly…') : tx('Listo. Revisa la toma antes de guardar.', 'Done. Review the capture before saving.');
      await esperar(700);
    }
    if (!vivo) return;
    if (tomas.length < TOMAS) throw new Error(tx('No se logró una lectura clara. Revisa la luz y vuelve a intentarlo.', 'Could not get a clear reading. Check the lighting and try again.'));
    // Paso de confirmación: nada se guarda hasta que la persona revise la toma.
    capturado.value = {
      descriptor: promediarDescriptores(tomas),
      foto: video.value ? miniatura(video.value) : '',
      calidad: Math.round((calidades.reduce((a, b) => a + b, 0) / Math.max(1, calidades.length)) * 100),
    };
    fase.value = 'confirmar';
  } catch (e) {
    error.value = (e as { name?: string })?.name === 'NotAllowedError'
      ? tx('Se negó el permiso de cámara. Actívalo en el navegador para registrar el rostro.', 'Camera permission was denied. Enable it in the browser to save the face.')
      : textoSeguro(e, tx('No se pudo registrar el rostro.', 'Could not save the face.'));
    fase.value = 'resumen';
  } finally {
    detenerCamara();
    ocupado.value = false;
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
  vivo = false;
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
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><circle cx="12" cy="10" r="3" /><path d="M7.5 17a5 5 0 0 1 9 0" /></svg>
          <div>
            <strong>{{ estado.registrado ? tx('Rostro registrado', 'Face saved') : tx('Sin rostro registrado', 'No face saved') }}</strong>
            <span v-if="estado.registrado && fechaConsentimiento">{{ tx('Consentimiento del', 'Consent given on') }} {{ fechaConsentimiento }}</span>
            <span v-else-if="!estado.registrado">{{ tx('Mientras tanto se usa el QR o el registro manual.', 'Meanwhile, use the QR or manual check-in.') }}</span>
          </div>
        </div>
        <FfAlert v-if="estado.registrado && estado.modelo_vigente === false" tono="advertencia" compacto>
          {{ tx('Se actualizó el modelo de reconocimiento: vuelve a registrar el rostro.', 'The recognition model changed: save the face again.') }}
        </FfAlert>

        <div v-if="confirmarBorrado" class="rostro__confirmar">
          <p>{{ tx('Se borrará la plantilla facial. Podrá seguir entrando con QR. ¿Continuar?', 'The face template will be deleted. QR check-in still works. Continue?') }}</p>
          <div class="rostro__acciones">
            <FfButton variante="secundario" tamano="sm" :disabled="ocupado" @click="confirmarBorrado = false">{{ tx('Cancelar', 'Cancel') }}</FfButton>
            <FfButton variante="peligro" tamano="sm" :cargando="ocupado" @click="eliminar">{{ tx('Eliminar datos', 'Delete data') }}</FfButton>
          </div>
        </div>
        <div v-else class="rostro__acciones">
          <FfButton v-if="estado.registrado && permitirEliminar" variante="fantasma" tamano="sm" @click="confirmarBorrado = true">
            {{ tx('Eliminar datos biométricos', 'Delete biometric data') }}
          </FfButton>
          <FfButton v-if="estado.disponible && hayCamara" tamano="sm" @click="fase = 'consentimiento'; consiento = false">
            {{ estado.registrado ? tx('Volver a registrar', 'Save again') : tx('Registrar rostro', 'Save face') }}
          </FfButton>
        </div>
        <details class="rostro__diferencia">
          <summary>{{ tx('¿Rostro en cámara o huella/Face ID del teléfono?', 'Camera face or phone fingerprint/Face ID?') }}</summary>
          <p><strong>{{ tx('Rostro en cámara:', 'Camera face:') }}</strong> {{ tx('se registra aquí y lo reconoce el escáner del gimnasio para la asistencia. Sirve en cualquier cámara de la sucursal.', 'saved here and recognized by the gym scanner for check-in. Works on any branch camera.') }}</p>
          <p><strong>{{ tx('Huella / Face ID del dispositivo (passkey):', 'Device fingerprint / Face ID (passkey):') }}</strong> {{ tx('la verifica el propio teléfono, como en la banca móvil, para iniciar sesión o confirmar acciones de su cuenta. La biometría nunca sale del dispositivo y se activa en Perfil › Huella y passkeys.', 'verified by the phone itself, like mobile banking, to sign in or confirm account actions. Biometrics never leave the device; enable it in Profile › Fingerprint & passkeys.') }}</p>
        </details>
        <p v-if="!hayCamara" class="rostro__nota">
          {{ tx('Este dispositivo o navegador no da acceso a la cámara (se necesita HTTPS y permiso). Usa otro equipo o el QR.', 'This device or browser has no camera access (HTTPS and permission required). Use another device or the QR.') }}
        </p>
      </template>

      <!-- Consentimiento -->
      <template v-else-if="fase === 'consentimiento'">
        <div class="rostro__aviso">
          <strong>{{ tx('Aviso de datos biométricos', 'Biometric data notice') }}</strong>
          <ul>
            <li>{{ tx('Se calcula una plantilla numérica del rostro en este dispositivo; no se guarda ninguna foto.', 'A numeric face template is computed on this device; no photo is stored.') }}</li>
            <li>{{ tx('La plantilla se guarda cifrada y solo sirve para registrar asistencia en las sucursales de la membresía.', 'The template is stored encrypted and is only used for check-in at the membership’s branches.') }}</li>
            <li>{{ tx('Es voluntario: el QR y el registro manual siguen funcionando. Se puede eliminar en cualquier momento.', 'It is optional: QR and manual check-in keep working. It can be deleted at any time.') }}</li>
          </ul>
        </div>
        <label class="rostro__check">
          <input v-model="consiento" type="checkbox" />
          <span>{{ quien === 'socio'
            ? tx('Acepto el registro de mi rostro para la asistencia.', 'I consent to saving my face for check-in.')
            : tx('El socio está presente y acepta el registro de su rostro.', 'The member is present and consents to saving their face.') }}</span>
        </label>
        <div class="rostro__acciones">
          <FfButton variante="secundario" tamano="sm" @click="fase = 'resumen'">{{ tx('Cancelar', 'Cancel') }}</FfButton>
          <FfButton tamano="sm" :disabled="!consiento" motivo="Marca la casilla de consentimiento" @click="iniciarCaptura">{{ tx('Abrir cámara', 'Open camera') }}</FfButton>
        </div>
      </template>

      <!-- Confirmación: revisar la toma antes de guardar -->
      <template v-else-if="fase === 'confirmar' && capturado">
        <div class="rostro__revision">
          <img v-if="capturado.foto" :src="capturado.foto" :alt="tx('Toma capturada', 'Captured image')" />
          <div>
            <strong>{{ tx('¿Se ve bien la toma?', 'Does the capture look right?') }}</strong>
            <span>{{ tx('Calidad', 'Quality') }} {{ capturado.calidad }}% · {{ tx('3 tomas de la misma persona', '3 captures of the same person') }}</span>
            <small>{{ tx('La imagen solo se muestra aquí; al servidor viaja una plantilla numérica cifrada.', 'The image is only shown here; only an encrypted numeric template is sent.') }}</small>
          </div>
        </div>
        <div class="rostro__acciones">
          <FfButton variante="secundario" tamano="sm" :disabled="guardando" @click="repetir">{{ tx('Repetir', 'Retake') }}</FfButton>
          <FfButton tamano="sm" :cargando="guardando" :texto-cargando="tx('Guardando…', 'Saving…')" @click="guardar">{{ tx('Confirmar y guardar', 'Confirm and save') }}</FfButton>
        </div>
      </template>

      <!-- Captura -->
      <template v-else>
        <div class="rostro__camara">
          <video ref="video" autoplay playsinline muted></video>
          <span class="rostro__ovalo" aria-hidden="true"></span>
        </div>
        <div class="rostro__progreso" role="progressbar" :aria-valuenow="progreso" aria-valuemin="0" :aria-valuemax="TOMAS">
          <i v-for="n in TOMAS" :key="n" :class="{ hecho: n <= progreso }"></i>
        </div>
        <p class="rostro__guia" aria-live="polite">{{ guia }}</p>
      </template>
    </div>
  </FfDialogo>
</template>

<style scoped>
.rostro { display: flex; flex-direction: column; gap: 14px; }
.rostro__estado { display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface-2); }
.rostro__estado svg { width: 34px; height: 34px; flex: none; fill: none; stroke: var(--ui-muted); stroke-width: 1.7; stroke-linecap: round; }
.rostro__estado--activo svg { stroke: var(--ui-success); }
.rostro__estado strong { display: block; color: var(--ui-title); font-size: var(--ui-fs-body); }
.rostro__estado span { color: var(--ui-muted); font-size: var(--ui-fs-small); }
.rostro__acciones { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.rostro__confirmar { padding: 12px; border: 1px solid color-mix(in srgb, var(--ui-danger) 40%, transparent); border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.rostro__confirmar p { margin: 0 0 10px; font-size: var(--ui-fs-small); }
.rostro__nota { margin: 0; color: var(--ui-muted); font-size: var(--ui-fs-small); line-height: 1.5; }
.rostro__aviso { padding: 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface-2); }
.rostro__aviso strong { color: var(--ui-title); font-size: var(--ui-fs-body); }
.rostro__aviso ul { margin: 8px 0 0; padding-left: 18px; color: var(--ui-text); font-size: var(--ui-fs-small); line-height: 1.55; }
.rostro__check { display: flex; align-items: flex-start; gap: 10px; font-size: var(--ui-fs-body); cursor: pointer; }
.rostro__check input { width: 18px; height: 18px; margin-top: 2px; accent-color: var(--ui-primary); }
.rostro__camara { position: relative; overflow: hidden; aspect-ratio: 4 / 3; border-radius: var(--ui-radius-lg); background: #000; }
.rostro__camara video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); }
.rostro__ovalo { position: absolute; inset: 12% 27%; border: 3px dashed rgba(255, 255, 255, 0.75); border-radius: 50%; }
.rostro__progreso { display: flex; justify-content: center; gap: 8px; }
.rostro__progreso i { width: 34px; height: 6px; border-radius: 99px; background: var(--ui-border-strong); transition: background var(--ff-dur-base, 220ms); }
.rostro__progreso i.hecho { background: var(--ui-success); }
.rostro__revision { display: flex; align-items: center; gap: 14px; padding: 12px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface-2); }
.rostro__revision img { width: 120px; aspect-ratio: 4 / 3; flex: none; border-radius: 10px; object-fit: cover; }
.rostro__revision div { display: grid; gap: 4px; min-width: 0; }
.rostro__revision strong { color: var(--ui-title); font-size: var(--ui-fs-body); }
.rostro__revision span { color: var(--ui-success); font-size: var(--ui-fs-small); font-weight: 600; }
.rostro__revision small { color: var(--ui-muted); font-size: var(--ui-fs-small); line-height: 1.4; }
.rostro__diferencia { padding: 10px 12px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); font-size: var(--ui-fs-small); }
.rostro__diferencia summary { color: var(--ui-title); font-weight: 600; cursor: pointer; }
.rostro__diferencia p { margin: 8px 0 0; color: var(--ui-text); line-height: 1.5; }
@media (max-width: 420px) { .rostro__revision { flex-direction: column; align-items: stretch; } .rostro__revision img { width: 100%; } }
.rostro__guia { min-height: 1.4em; margin: 0; color: var(--ui-text); font-size: var(--ui-fs-body); text-align: center; }
</style>
