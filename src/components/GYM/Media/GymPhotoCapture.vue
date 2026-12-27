<script setup lang="ts">
// Selector de foto compartido por perfiles y formularios GYM: hoja con «Tomar foto»
// o «Subir desde galería» y visor de cámara (frontal/trasera). Valida la imagen y
// entrega el archivo con «picked»; los avisos salen por «notify».
import { traducir } from '@/i18n/traducir';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { SAFE_IMAGE_ACCEPT, validateImageFile } from '@/utils/security';

const open = defineModel<boolean>('open', { required: true });

const props = withDefaults(defineProps<{
  lang?: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  cameraTitle: string;
  /** Prefijo del nombre del archivo capturado (p. ej. «cliente»). */
  filePrefix: string;
  maxBytes?: number;
  /** Guía ovalada para fotos de rostro. */
  faceGuide?: boolean;
}>(), { lang: 'es', subtitle: '', maxBytes: 3 * 1024 * 1024 - 1, faceGuide: true });

const emit = defineEmits<{
  picked: [file: File, source: 'camera' | 'gallery'];
  notify: [message: string, type: 'info' | 'warning' | 'error'];
}>();

const tx = (es: string, en: string) => (props.lang === 'en' ? traducir(es, en) : es);

/* ---------- Galería ---------- */
const fileInput = ref<HTMLInputElement | null>(null);

const chooseFromGallery = () => {
  open.value = false;
  if (!fileInput.value) return;
  fileInput.value.value = '';
  fileInput.value.click();
};

const onFileChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const check = await validateImageFile(file, { maxBytes: props.maxBytes });
  if (!check.ok) {
    emit('notify', check.error || tx('Selecciona una imagen válida.', 'Select a valid image.'), 'warning');
    return;
  }
  emit('picked', file, 'gallery');
};

/* ---------- Cámara ---------- */
const showCamera = ref(false);
const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const facing = ref<'user' | 'environment'>('user');
const switching = ref(false);
let stream: MediaStream | null = null;

let camSeq = 0;
let capturing = false;

const stopCamera = () => {
  camSeq++;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  if (videoRef.value) videoRef.value.srcObject = null;
};

const startCamera = async () => {
  stopCamera();
  const turno = camSeq;
  const nuevo = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: facing.value }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  if (turno !== camSeq || !showCamera.value) {
    nuevo.getTracks().forEach((track) => track.stop());
    return;
  }
  stream = nuevo;
  await nextTick();
  if (turno !== camSeq || !showCamera.value) {
    stopCamera();
    return;
  }
  if (!videoRef.value) throw new Error(tx('No se encontró el visor de cámara.', 'Camera preview was not found.'));
  videoRef.value.srcObject = stream;
  await videoRef.value.play();
};

const cameraErrorText = (error: unknown) => {
  switch ((error as DOMException)?.name) {
    case 'NotAllowedError': return tx('Permiso de cámara rechazado. Actívalo desde el navegador.', 'Camera permission was denied. Enable it in your browser.');
    case 'NotFoundError': return tx('No se encontró una cámara en este dispositivo.', 'No camera was found on this device.');
    case 'NotReadableError': return tx('La cámara está siendo utilizada por otra aplicación.', 'The camera is being used by another application.');
    default: return tx('No se pudo acceder a la cámara.', 'Could not access the camera.');
  }
};

const openCamera = async () => {
  open.value = false;
  if (!navigator.mediaDevices?.getUserMedia) {
    emit('notify', tx('Este navegador no permite utilizar la cámara.', 'Camera is not supported by this browser.'), 'warning');
    return;
  }
  facing.value = 'user';
  showCamera.value = true;
  await nextTick();
  try {
    await startCamera();
  } catch (error) {
    console.error(error);
    stopCamera();
    showCamera.value = false;
    emit('notify', cameraErrorText(error), 'warning');
  }
};

const closeCamera = () => {
  stopCamera();
  showCamera.value = false;
  switching.value = false;
};

const switchCamera = async () => {
  if (switching.value) return;
  switching.value = true;
  const previous = facing.value;
  facing.value = previous === 'user' ? 'environment' : 'user';
  try {
    await startCamera();
  } catch (error) {
    if (!showCamera.value) return;
    console.error(error);
    facing.value = previous;
    try {
      await startCamera();
    } catch {
      closeCamera();
    }
    emit('notify', tx('La cámara seleccionada no está disponible.', 'The selected camera is not available.'), 'warning');
  } finally {
    switching.value = false;
  }
};

const capture = () => {
  if (switching.value || capturing) return;
  const video = videoRef.value;
  const canvas = canvasRef.value;
  if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
    emit('notify', tx('La cámara todavía no está lista.', 'The camera is not ready yet.'), 'warning');
    return;
  }
  capturing = true;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext('2d');
  if (!context) {
    capturing = false;
    emit('notify', tx('No se pudo procesar la fotografía.', 'Could not process the photo.'), 'error');
    return;
  }
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (facing.value === 'user') {
    // Frontal: se guarda como se ve en la vista previa (espejo)
    context.save();
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    context.restore();
  } else {
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
  }
  canvas.toBlob((blob) => {
    try {
      if (!blob) {
        emit('notify', tx('No se pudo capturar la fotografía.', 'Could not capture the photo.'), 'error');
        return;
      }
      if (blob.size > props.maxBytes) {
        emit('notify', tx('La foto es demasiado grande. Intenta de nuevo.', 'The photo is too large. Try again.'), 'warning');
        return;
      }
      const file = new File([blob], `${props.filePrefix}-${Date.now()}.jpg`, { type: 'image/jpeg' });
      closeCamera();
      emit('picked', file, 'camera');
    } finally {
      capturing = false;
    }
  }, 'image/jpeg', 0.92);
};

/* Escape cierra la hoja o la cámara */
const onKey = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return;
  if (showCamera.value) closeCamera();
  else if (open.value) open.value = false;
};
watch([open, showCamera], ([sheet, camera]) => {
  if (sheet || camera) window.addEventListener('keydown', onKey);
  else window.removeEventListener('keydown', onKey);
});

onBeforeUnmount(() => {
  stopCamera();
  window.removeEventListener('keydown', onKey);
});

defineExpose({ openCamera, chooseFromGallery });
</script>

<template>
  <input ref="fileInput" class="gpc-input" type="file" :accept="SAFE_IMAGE_ACCEPT" tabindex="-1" aria-hidden="true" @change="onFileChange" />

  <Teleport to="body">
    <Transition name="gpc">
      <div v-if="open" class="gpc-overlay ff-layer" @click.self="open = false">
        <div class="gpc-sheet" role="dialog" aria-modal="true" :aria-label="title">
          <span class="gpc-handle" aria-hidden="true"></span>
          <header class="gpc-head">
            <div>
              <span class="gpc-eyebrow">{{ eyebrow }}</span>
              <h3>{{ title }}</h3>
              <p v-if="subtitle">{{ subtitle }}</p>
            </div>
            <button type="button" class="gpc-close" :aria-label="tx('Cerrar', 'Close')" @click="open = false">×</button>
          </header>

          <div class="gpc-options">
            <button type="button" class="gpc-option" @click="openCamera">
              <span class="gpc-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8" /></svg>
              </span>
              <span class="gpc-text"><strong>{{ tx('Tomar foto', 'Take photo') }}</strong><small>{{ tx('Abrir la cámara del dispositivo', 'Open your device camera') }}</small></span>
              <svg class="gpc-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
            </button>
            <button type="button" class="gpc-option" @click="chooseFromGallery">
              <span class="gpc-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M21 15l-5-5L5 21" /></svg>
              </span>
              <span class="gpc-text"><strong>{{ tx('Subir desde galería', 'Choose image') }}</strong><small>{{ tx('JPG, PNG o WebP', 'JPG, PNG or WebP') }}</small></span>
              <svg class="gpc-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </div>

          <button type="button" class="gpc-cancel" @click="open = false">{{ tx('Cancelar', 'Cancel') }}</button>
        </div>
      </div>
    </Transition>

    <Transition name="gpc">
      <div v-if="showCamera" class="gpc-overlay is-camera ff-layer" @click.self="closeCamera">
        <div class="gpc-sheet is-camera" role="dialog" aria-modal="true" :aria-label="cameraTitle">
          <header class="gpc-head">
            <div>
              <span class="gpc-eyebrow">{{ tx('Cámara', 'Camera') }}</span>
              <h3>{{ cameraTitle }}</h3>
              <p>{{ facing === 'user' ? tx('Cámara frontal', 'Front camera') : tx('Cámara trasera', 'Rear camera') }}</p>
            </div>
            <button type="button" class="gpc-close" :aria-label="tx('Cerrar', 'Close')" @click="closeCamera">×</button>
          </header>

          <div class="gpc-preview">
            <video ref="videoRef" autoplay playsinline muted :class="{ mirrored: facing === 'user' }"></video>
            <div v-if="faceGuide" class="gpc-guide" aria-hidden="true"><i></i></div>
            <button type="button" class="gpc-switch" :disabled="switching" @click.stop="switchCamera">
              <svg :class="{ spin: switching }" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 5v4h4M4 13a8.1 8.1 0 0 0 15.5 2M20 19v-4h-4" /></svg>
              {{ facing === 'user' ? tx('Trasera', 'Rear') : tx('Frontal', 'Front') }}
            </button>
            <div v-if="switching" class="gpc-busy"><span></span></div>
          </div>
          <canvas ref="canvasRef" class="gpc-input"></canvas>

          <div class="gpc-actions">
            <button type="button" class="gpc-btn ghost" @click="closeCamera">{{ tx('Cancelar', 'Cancel') }}</button>
            <button type="button" class="gpc-btn primary" :disabled="switching" @click="capture">
              <span class="gpc-shutter" aria-hidden="true"></span>{{ tx('Tomar foto', 'Take photo') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.gpc-input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); opacity: 0; pointer-events: none; }

.gpc-overlay {
  --gpc-card: var(--bg-cards, #151515);
  --gpc-title: var(--color-titulos, #ffffff);
  --gpc-text: var(--color-texto-general, #bdbdbd);
  --gpc-muted: color-mix(in srgb, var(--gpc-text) 70%, transparent);
  --gpc-accent: var(--color-highlight, #d4d4d4);
  --gpc-btn: var(--color-botones, #ffffff);
  --gpc-btn-ink: var(--color-texto-botones, #0a0a0a);
  --gpc-line: rgba(255, 255, 255, 0.1);
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 72%, transparent);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  font-family: var(--ff-font-body, 'Inter', system-ui, sans-serif);
}
.gpc-overlay.is-camera { z-index: 10100; background: rgba(0, 0, 0, 0.9); }

.gpc-sheet {
  width: min(440px, 100%);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 22px;
  border: 1px solid var(--gpc-line);
  border-radius: 22px;
  background: var(--gpc-card);
  color: var(--gpc-text);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
}
.gpc-sheet.is-camera { width: min(620px, 100%); }
.gpc-handle { display: none; }
.gpc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; margin-bottom: 18px; }
.gpc-eyebrow { color: var(--gpc-accent); font-size: 0.68rem; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; }
.gpc-head h3 { margin: 4px 0 0; color: var(--gpc-title); font-size: 1.15rem; font-weight: 700; }
.gpc-head p { margin: 4px 0 0; color: var(--gpc-muted); font-size: 0.84rem; }
.gpc-close {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--gpc-line);
  border-radius: 50%;
  background: transparent;
  color: var(--gpc-text);
  font-size: 1.3rem;
  line-height: 1;
  cursor: pointer;
}
.gpc-close:hover { background: rgba(255, 255, 255, 0.06); }

.gpc-options { display: flex; flex-direction: column; gap: 10px; }
.gpc-option {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px;
  border: 1px solid var(--gpc-line);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.025);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s, transform 0.2s;
}
.gpc-option:hover { border-color: color-mix(in srgb, var(--gpc-accent) 50%, transparent); background: color-mix(in srgb, var(--gpc-accent) 10%, transparent); transform: translateY(-1px); }
.gpc-option:focus-visible, .gpc-cancel:focus-visible, .gpc-btn:focus-visible, .gpc-switch:focus-visible, .gpc-close:focus-visible { outline: 2px solid var(--gpc-accent); outline-offset: 2px; }
.gpc-ico { display: grid; flex: none; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: color-mix(in srgb, var(--gpc-accent) 15%, transparent); color: var(--gpc-accent); }
.gpc-ico svg, .gpc-arrow, .gpc-switch svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.gpc-ico svg { width: 21px; height: 21px; }
.gpc-text { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; }
.gpc-text strong { color: var(--gpc-title); font-size: 0.9rem; font-weight: 600; }
.gpc-text small { color: var(--gpc-muted); font-size: 0.78rem; }
.gpc-arrow { flex: none; width: 17px; height: 17px; color: var(--gpc-muted); }
.gpc-cancel {
  width: 100%;
  margin-top: 12px;
  padding: 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--gpc-muted);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.gpc-cancel:hover { background: rgba(255, 255, 255, 0.05); color: var(--gpc-title); }

.gpc-preview { position: relative; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 16px; background: #000; }
.gpc-preview video { display: block; width: 100%; height: 100%; object-fit: cover; }
.gpc-preview video.mirrored { transform: scaleX(-1); }
.gpc-guide { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
.gpc-guide i { width: 47%; height: 70%; border: 2px dashed rgba(255, 255, 255, 0.45); border-radius: 50%; }
.gpc-switch {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 12px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}
.gpc-switch:disabled { cursor: wait; opacity: 0.65; }
.gpc-switch svg { width: 16px; height: 16px; }
.gpc-switch svg.spin { animation: gpc-spin 0.7s linear infinite; }
.gpc-busy { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, 0.45); }
.gpc-busy span { width: 34px; height: 34px; border: 3px solid rgba(255, 255, 255, 0.25); border-top-color: #fff; border-radius: 50%; animation: gpc-spin 0.8s linear infinite; }

.gpc-actions { display: flex; gap: 10px; margin-top: 16px; }
.gpc-btn {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 48px;
  padding: 10px 16px;
  border-radius: 14px;
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  cursor: pointer;
}
.gpc-btn.ghost { border: 1px solid var(--gpc-line); background: transparent; color: var(--gpc-text); }
.gpc-btn.ghost:hover { background: rgba(255, 255, 255, 0.06); }
.gpc-btn.primary { border: 0; background: var(--gpc-btn); color: var(--gpc-btn-ink); }
.gpc-btn.primary:hover:not(:disabled) { filter: brightness(1.08); }
.gpc-btn:disabled { cursor: wait; opacity: 0.6; }
.gpc-shutter { width: 18px; height: 18px; border: 3px solid currentColor; border-radius: 50%; box-shadow: inset 0 0 0 3px var(--gpc-btn), inset 0 0 0 9px currentColor; }

.gpc-enter-active, .gpc-leave-active { transition: opacity 0.22s ease; }
.gpc-enter-active .gpc-sheet, .gpc-leave-active .gpc-sheet { transition: transform 0.28s cubic-bezier(0.23, 1, 0.32, 1); }
.gpc-enter-from, .gpc-leave-to { opacity: 0; }
.gpc-enter-from .gpc-sheet, .gpc-leave-to .gpc-sheet { transform: translateY(18px) scale(0.98); }

@keyframes gpc-spin { to { transform: rotate(360deg); } }

@media (max-width: 600px) {
  .gpc-overlay:not(.is-camera) { align-items: flex-end; padding: 0; }
  .gpc-overlay:not(.is-camera) .gpc-sheet { width: 100%; padding-bottom: calc(20px + env(safe-area-inset-bottom)); border-radius: 22px 22px 0 0; }
  .gpc-handle { display: block; width: 42px; height: 4px; margin: -8px auto 14px; border-radius: 999px; background: rgba(255, 255, 255, 0.2); }
  .gpc-overlay.is-camera { padding: 10px; }
  .gpc-sheet.is-camera { padding: 16px; }
  .gpc-preview { aspect-ratio: 3 / 4; }
}
@media (prefers-reduced-motion: reduce) {
  .gpc-enter-active, .gpc-leave-active, .gpc-enter-active .gpc-sheet, .gpc-leave-active .gpc-sheet { transition: none; }
}
</style>
