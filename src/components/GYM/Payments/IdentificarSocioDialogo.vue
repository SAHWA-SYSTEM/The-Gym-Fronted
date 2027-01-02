<script setup lang="ts">
/**
 * Identificación rápida del socio para cobrar (no registra asistencia):
 *  - QR: cámara trasera, /control-acceso/resolver-qr.
 *  - Rostro: cámara frontal, /control-acceso/rostro con solo_identificar.
 *  - Lector: evento sahwa:lector (huella → /control-acceso/huella con solo_identificar; código → resolver-qr).
 * Siempre en la sede del cobro: el backend valida sede asignada y que la membresía la incluya.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import BotonCamara from '@/components/ui/BotonCamara.vue';
import { useCamara } from '@/composables/useCamara';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { camaraDisponible, cargarMotorRostro, distancia, leerRostro, textoMotivo } from '@/utils/rostro';
import { escucharLector } from '@/utils/lectorBiometrico';
import { tx } from '@/composables/useUiLang';

type Modo = 'qr' | 'rostro' | 'lector';
const props = defineProps<{ sedeId: number | null; modo: Modo }>();
const emit = defineEmits<{ cerrar: []; identificado: [idInscripto: number, nombre: string] }>();

const modo = ref<Modo>(props.modo);
const video = ref<HTMLVideoElement | null>(null);
const estado = ref('');
const error = ref('');
const ocupado = ref(false);
const codigoManual = ref('');
const hayCamara = camaraDisponible();
const { espejo, hayOtra, cambiando, abrir, cambiar, cerrar: cerrarCamara } = useCamara(video);
let ciclo = 0;
let detector: { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } | null = null;
let jsQR: ((d: Uint8ClampedArray, w: number, h: number, o?: object) => { data?: string } | null) | null = null;
let lienzo: HTMLCanvasElement | null = null;
let dejarDeEscuchar: (() => void) | null = null;

const MODOS = computed(() => [
  { id: 'qr' as const, es: 'QR', en: 'QR' },
  { id: 'rostro' as const, es: 'Rostro', en: 'Face' },
  { id: 'lector' as const, es: 'Lector / huella', en: 'Reader / fingerprint' },
]);

const detener = () => {
  ciclo++;
  cerrarCamara();
};
const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

const listo = (d: { id_inscripto?: number; ID_Inscripto?: number; nombre?: string }) => {
  const id = Number(d.id_inscripto || d.ID_Inscripto || 0);
  if (!id) throw new Error(tx('No se pudo identificar al socio.', 'Could not identify the member.'));
  detener();
  emit('identificado', id, String(d.nombre || ''));
};

const porQr = async (codigo: string) => {
  const limpio = codigo.trim();
  if (!limpio || ocupado.value) return;
  ocupado.value = true;
  error.value = '';
  try {
    listo(await apiFetch('/api/gym/control-acceso/resolver-qr', { method: 'POST', token: getGymToken(), body: { sede_id: props.sedeId, codigo_qr: limpio } }));
  } catch (e) {
    error.value = textoSeguro(e, tx('QR no reconocido en esta sucursal.', 'QR not recognized at this branch.'));
  } finally {
    ocupado.value = false;
  }
};

const porHuella = async (identificador: string) => {
  const limpio = identificador.trim();
  if (!limpio || ocupado.value) return;
  ocupado.value = true;
  error.value = '';
  try {
    listo(await apiFetch('/api/gym/control-acceso/huella', {
      method: 'POST', token: getGymToken(), body: { sede_id: props.sedeId, identificador: limpio, solo_identificar: true },
    }));
  } catch (e) {
    error.value = textoSeguro(e, tx('Huella no vinculada a ningún socio.', 'Fingerprint not linked to any member.'));
  } finally {
    ocupado.value = false;
  }
};

const enviarManual = () => {
  const limpio = codigoManual.value.trim();
  if (!limpio || ocupado.value) return;
  if (/^[A-Za-z0-9]{64}$/.test(limpio)) void porQr(limpio);
  else void porHuella(limpio);
};

const abrirCamara = async (frontal: boolean, turno: number) => {
  if (turno === ciclo) await abrir(frontal ? 'user' : 'environment', frontal ? 'rostro' : 'qr');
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
  estado.value = tx('Apunta al QR o a la credencial del socio.', 'Point at the member’s QR or badge.');
  while (turno === ciclo) {
    const v = video.value;
    if (v && v.readyState >= 2 && !ocupado.value) {
      const raw = await leerQr(v).catch(() => '');
      if (/^[A-Za-z0-9]{64}$/.test(raw)) { await porQr(raw); if (turno !== ciclo) return; await esperar(1200); }
    }
    await esperar(350);
  }
};

const iniciarRostro = async (turno: number) => {
  await abrirCamara(true, turno);
  if (turno !== ciclo) return;
  estado.value = tx('Preparando reconocimiento…', 'Preparing recognition…');
  await cargarMotorRostro();
  let anterior: number[] | null = null;
  while (turno === ciclo) {
    const v = video.value;
    if (!v || v.readyState < 2 || ocupado.value) { await esperar(300); continue; }
    const lectura = await leerRostro(v);
    if (!lectura.ok) {
      anterior = null;
      estado.value = lectura.motivo === 'sin-rostro' ? tx('Pide al socio que mire a la cámara.', 'Ask the member to look at the camera.') : textoMotivo(lectura.motivo);
      await esperar(400);
      continue;
    }
    if (!anterior || distancia(anterior, lectura.descriptor) > 0.35) {
      anterior = lectura.descriptor;
      await esperar(250);
      continue;
    }
    anterior = null;
    ocupado.value = true;
    error.value = '';
    try {
      listo(await apiFetch('/api/gym/control-acceso/rostro', {
        method: 'POST', token: getGymToken(), body: { sede_id: props.sedeId, descriptor: lectura.descriptor, solo_identificar: true },
      }));
      return;
    } catch (e) {
      error.value = textoSeguro(e, tx('Rostro no reconocido. Usa el QR o búscalo por nombre.', 'Face not recognized. Use the QR or search by name.'));
      await esperar(2000);
    } finally {
      ocupado.value = false;
    }
  }
};

const iniciar = async () => {
  detener();
  const turno = ciclo;
  error.value = '';
  estado.value = '';
  if (modo.value === 'lector') {
    estado.value = tx('Esperando lectura del lector conectado…', 'Waiting for the connected reader…');
    return;
  }
  if (!hayCamara) {
    error.value = tx('Este equipo no da acceso a la cámara (HTTPS y permiso). Usa el lector o el buscador.', 'No camera access on this device (HTTPS and permission). Use the reader or the search.');
    return;
  }
  try {
    if (modo.value === 'qr') await iniciarQr(turno);
    else await iniciarRostro(turno);
  } catch (e) {
    if (turno !== ciclo) return;
    error.value = (e as { name?: string })?.name === 'NotAllowedError'
      ? tx('Se negó el permiso de cámara.', 'Camera permission was denied.')
      : textoSeguro(e, tx('No se pudo iniciar la cámara.', 'Could not start the camera.'));
  }
};

watch(modo, () => { void iniciar(); });
onMounted(() => {
  void iniciar();
  dejarDeEscuchar = escucharLector((l) => {
    if (ocupado.value) return;
    if (l.huella) void porHuella(l.huella);
    else if (l.desconocida) error.value = tx('Esa huella no está registrada en esta computadora. Regístrala desde la ficha del socio o usa el QR.', 'That fingerprint is not saved on this computer. Save it from the member file or use the QR.');
    else if (l.codigo && /^[A-Za-z0-9]{64}$/.test(l.codigo)) void porQr(l.codigo);
  });
});
onUnmounted(() => { detener(); dejarDeEscuchar?.(); });
</script>

<template>
  <FfDialogo :titulo="tx('Identificar socio', 'Identify member')" :subtitulo="tx('Para cobrar; no registra asistencia', 'For payment; does not check in')" ancho="sm" :ocupado="ocupado" @cerrar="emit('cerrar')">
    <div class="ident">
      <div class="ident__modos" role="tablist">
        <button v-for="m in MODOS" :key="m.id" type="button" role="tab" :aria-selected="modo === m.id" :class="{ on: modo === m.id }" @click="modo = m.id">
          {{ tx(m.es, m.en) }}
        </button>
      </div>

      <div v-if="modo !== 'lector'" class="ident__camara" :class="{ espejo }">
        <video ref="video" autoplay playsinline muted></video>
        <BotonCamara v-if="hayOtra" :cambiando="cambiando" @cambiar="cambiar" />
        <span v-if="modo === 'qr'" class="ident__marco" aria-hidden="true"></span>
        <span v-else class="ident__ovalo" aria-hidden="true"></span>
      </div>
      <div v-else class="ident__lector">
        <span class="ident__pulso" aria-hidden="true"></span>
        <form class="ident__manual" @submit.prevent="enviarManual">
          <label for="ident-codigo">{{ tx('O escribe el código del QR o el número de huella del lector', 'Or type the QR code or the reader’s fingerprint number') }}</label>
          <div>
            <input id="ident-codigo" v-model="codigoManual" class="ff-input" autocomplete="off" maxlength="128" />
            <FfButton type="submit" tamano="sm" :disabled="!codigoManual.trim()" :cargando="ocupado">{{ tx('Buscar', 'Find') }}</FfButton>
          </div>
        </form>
      </div>

      <p class="ident__estado" aria-live="polite">{{ estado }}</p>
      <p v-if="error" class="ident__error" role="alert">{{ error }}</p>
    </div>
  </FfDialogo>
</template>

<style scoped>
.ident { display: grid; gap: 12px; }
.ident__modos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 12px; background: var(--ui-surface-2); }
.ident__modos button { min-height: 38px; border: 0; border-radius: 9px; background: transparent; color: var(--ui-muted); font: inherit; font-size: var(--ui-fs-small); font-weight: 600; cursor: pointer; }
.ident__modos button.on { background: var(--ui-surface); color: var(--ui-title); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25); }
.ident__modos button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ident__camara { position: relative; overflow: hidden; aspect-ratio: 4 / 3; border-radius: var(--ui-radius-lg); background: #000; }
.ident__camara video { width: 100%; height: 100%; object-fit: cover; }
.ident__camara.espejo video { transform: scaleX(-1); }
.ident__marco { position: absolute; inset: 18% 26%; border: 3px solid rgba(255, 255, 255, 0.8); border-radius: 18px; }
.ident__ovalo { position: absolute; inset: 12% 28%; border: 3px dashed rgba(255, 255, 255, 0.75); border-radius: 50%; }
.ident__lector { display: grid; justify-items: center; gap: 14px; padding: 22px 12px; border: 1px dashed var(--ui-border-strong); border-radius: var(--ui-radius-lg); }
.ident__pulso { width: 54px; height: 54px; border-radius: 50%; background: color-mix(in srgb, var(--ui-primary) 22%, transparent); box-shadow: 0 0 0 0 color-mix(in srgb, var(--ui-primary) 45%, transparent); animation: ident-pulso 1.6s ease-out infinite; }
@keyframes ident-pulso { to { box-shadow: 0 0 0 18px transparent; } }
@media (prefers-reduced-motion: reduce) { .ident__pulso { animation: none; } }
.ident__manual { display: grid; gap: 6px; width: 100%; }
.ident__manual label { color: var(--ui-muted); font-size: var(--ui-fs-small); }
.ident__manual div { display: flex; gap: 8px; }
.ident__manual input { flex: 1; min-width: 0; }
.ident__estado { min-height: 1.3em; margin: 0; color: var(--ui-text); font-size: var(--ui-fs-small); text-align: center; }
.ident__error { margin: 0; color: var(--ui-danger); font-size: var(--ui-fs-small); text-align: center; }
</style>
