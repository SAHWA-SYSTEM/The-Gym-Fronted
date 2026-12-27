<script setup lang="ts">
/**
 * Escáner del cuerpo con la cámara: una toma de frente y otra de lado, medidas aproximadas y la figura 3D con esa forma.
 * Las fotos se analizan en el propio dispositivo y se descartan; al servidor solo viajan los centímetros que el socio confirma.
 */
import { computed, nextTick, onUnmounted, reactive, ref } from 'vue';
import { tx } from '@/composables/useUiLang';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import { camaraDisponible } from '@/utils/rostro';
import { textoSeguro } from '@/utils/erroresApi';
import { cargarFigura, personaDe, type DatosCuerpo, type Medidas } from './modelo';
import { cargarSilueta, leerSilueta, medirSiluetas, mirar, type Aviso, type Fuente } from './silueta';
import CuerpoViva from './CuerpoViva.vue';

const props = defineProps<{ datos: DatosCuerpo; /** Guarda las medidas confirmadas; si falla, lanza el error. */ guardar: (m: Record<string, number>) => Promise<unknown> }>();
const emit = defineEmits<{ cerrar: []; guardado: [] }>();

type Vista = 'frente' | 'lado';
const fase = ref<'inicio' | 'camara' | 'analisis' | 'resultado'>('inicio');
const vista = ref<Vista>('frente');
const camara = ref<'user' | 'environment'>('user');
const error = ref('');
const guia = ref('');
const cuenta = ref(0);
const guardando = ref(false);
const video = ref<HTMLVideoElement | null>(null);
const faltaEstatura = !props.datos.estatura, faltaPeso = !props.datos.peso;
const estatura = ref<string | number | null>(props.datos.estatura ? Math.round(props.datos.estatura * 100) : ''), peso = ref<string | number | null>(props.datos.peso ?? '');
const listo = computed(() => Number(estatura.value) >= 120 && Number(estatura.value) <= 230 && Number(peso.value) >= 25 && Number(peso.value) <= 300);
const datosScan = computed<DatosCuerpo>(() => ({ ...props.datos, estatura: Number(estatura.value) / 100, peso: Number(peso.value) }));
const fotos = reactive<Record<Vista, string>>({ frente: '', lado: '' });
const tomas: Partial<Record<Vista, HTMLCanvasElement>> = {};
const cm = reactive<Record<'pecho' | 'cintura' | 'brazo' | 'pierna', string | number | null>>({ pecho: '', cintura: '', brazo: '', pierna: '' });
const cadera = ref<number | null>(null);
const medidas = computed<Medidas>(() => ({ ...Object.fromEntries(Object.entries(cm).map(([k, v]) => [k, Number(v) || null])), cadera: cadera.value }));
const CAMPOS = [['pecho', 'Pecho', 'Chest'], ['cintura', 'Cintura', 'Waist'], ['brazo', 'Brazo', 'Arm'], ['pierna', 'Pierna', 'Thigh']] as const;
const hayMedidas = computed(() => Object.values(cm).some((v) => Number(v) > 0));

const TEXTO: Record<Exclude<Aviso, null>, () => string> = {
  nadie: () => tx('Ponte frente a la cámara', 'Stand in front of the camera'),
  lejos: () => tx('Acércate un poco', 'Come a little closer'),
  cerca: () => tx('Aléjate hasta que se vean tu cabeza y tus pies', 'Step back until your head and feet are visible'),
  centro: () => tx('Ponte al centro', 'Move to the center'),
  brazos: () => tx('Separa los brazos del cuerpo', 'Move your arms away from your body'),
  frente: () => tx('Párate de frente a la cámara', 'Face the camera'),
  gira: () => tx('Gira hasta quedar de lado', 'Turn until you are sideways'),
};

let stream: MediaStream | null = null, turno = 0, audio: AudioContext | null = null;
const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const soltarCamara = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; };
const detener = () => { turno++; soltarCamara(); cuenta.value = 0; };
onUnmounted(() => { detener(); void audio?.close(); for (const k of ['frente', 'lado'] as const) { delete tomas[k]; fotos[k] = ''; } });

/** Tono corto: la persona está lejos del teléfono y no alcanza a leer la pantalla. */
const sonar = (hz: number, s = 0.12) => { if (!audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + s); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + s + 0.02); };
const copiar = (f: Fuente, w: number, h: number) => { const k = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d')!.drawImage(f, 0, 0, c.width, c.height); return c; };
const guardarToma = (v: Vista, c: HTMLCanvasElement) => { tomas[v] = c; const m = copiar(c, c.width, c.height), k = 360 / Math.max(m.width, m.height), p = document.createElement('canvas'); p.width = m.width * k; p.height = m.height * k; p.getContext('2d')!.drawImage(m, 0, 0, p.width, p.height); fotos[v] = p.toDataURL('image/jpeg', 0.7); };

async function abrirCamara() {
  soltarCamara();
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camara.value, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
  if (!video.value) return soltarCamara();
  video.value.srcObject = stream; await video.value.play().catch(() => {});
}
async function empezar() {
  detener(); const mio = turno, sigue = () => mio === turno;
  error.value = ''; fase.value = 'camara'; vista.value = 'frente'; guia.value = tx('Preparando la cámara…', 'Getting the camera ready…');
  try { audio ??= new AudioContext(); void audio.resume(); } catch { audio = null; }
  await nextTick();
  try {
    await Promise.all([abrirCamara(), cargarSilueta(), cargarFigura()]);
    for (const v of ['frente', 'lado'] as const) {
      if (!sigue()) return soltarCamara();
      vista.value = v;
      if (v === 'lado') { guia.value = tx('Ahora gira y ponte de lado', 'Now turn sideways'); sonar(660, 0.18); await esperar(220); sonar(880, 0.18); await esperar(2600); }
      await tomar(v, sigue); if (!sigue()) return soltarCamara();
    }
    soltarCamara(); await analizar();
  } catch (e) {
    if (!sigue()) return;
    soltarCamara(); fase.value = 'inicio';
    error.value = (e as { name?: string })?.name === 'NotAllowedError' ? tx('No diste permiso para usar la cámara. Actívalo en el navegador o sube dos fotos.', 'Camera permission was denied. Enable it in the browser or upload two photos.') : tx('No se pudo usar la cámara. Intenta de nuevo o sube dos fotos.', 'The camera could not be used. Try again or upload two photos.');
  }
}
/** Espera una postura correcta y estable, cuenta tres segundos y toma la foto; si la persona se mueve, vuelve a esperar. */
async function tomar(v: Vista, sigue: () => boolean) {
  let bien = 0;
  while (sigue()) {
    const el = video.value; if (!el || el.readyState < 2) { await esperar(200); continue; }
    const { aviso } = await mirar(el, v); if (!sigue()) return;
    if (aviso) { bien = 0; guia.value = TEXTO[aviso](); await esperar(250); continue; }
    guia.value = tx('¡Así! No te muevas', 'Hold it! Don’t move');
    if (++bien < 2) { await esperar(200); continue; }
    for (cuenta.value = 3; cuenta.value > 0 && sigue(); cuenta.value--) { sonar(520); await esperar(900); }
    if (!sigue()) return;
    const c = copiar(el, el.videoWidth, el.videoHeight), final = await mirar(c, v);
    if (final.aviso) { bien = 0; guia.value = TEXTO[final.aviso](); continue; }
    sonar(1040, 0.3); guardarToma(v, c); return;
  }
}
const cambiarCamara = () => { camara.value = camara.value === 'user' ? 'environment' : 'user'; void empezar(); };

async function subir(v: Vista, e: Event) {
  const campo = e.target as HTMLInputElement, f = campo.files?.[0]; campo.value = ''; if (!f) return;
  error.value = '';
  const url = URL.createObjectURL(f), img = new Image();
  try { img.src = url; await img.decode(); guardarToma(v, copiar(img, img.naturalWidth, img.naturalHeight)); } catch { error.value = tx('No se pudo abrir esa foto. Usa una imagen JPG o PNG.', 'That photo could not be opened. Use a JPG or PNG image.'); } finally { URL.revokeObjectURL(url); }
}
async function analizar() {
  if (!tomas.frente || !tomas.lado) return;
  const mio = ++turno; error.value = ''; fase.value = 'analisis';
  try {
    const inicio = performance.now(), D = await cargarFigura(); await cargarSilueta(); await nextTick(); await esperar(60);
    const a = await leerSilueta(tomas.frente); await esperar(30); const b = await leerSilueta(tomas.lado);
    if (mio !== turno) return;
    if (!a || !b) throw new Error('sin-cuerpo');
    const m = medirSiluetas(D, { ...personaDe(datosScan.value), estatura: datosScan.value.estatura! }, a, b);
    if (!m.cintura && !m.pecho) throw new Error('sin-cuerpo');
    await esperar(Math.max(0, 1800 - (performance.now() - inicio))); if (mio !== turno) return;
    for (const [k] of CAMPOS) cm[k] = m[k] ?? '';
    cadera.value = m.cadera ?? null; fase.value = 'resultado';
  } catch (e) {
    if (mio !== turno) return;
    fase.value = 'inicio';
    error.value = (e as Error).message === 'sin-cuerpo' ? tx('No se distinguió bien tu cuerpo. Usa ropa ajustada, buena luz y un fondo liso, y que se te vea de cabeza a pies.', 'Your body was not clear. Wear fitted clothes, use good light and a plain background, and show yourself head to toe.') : tx('No se pudo analizar la foto en este dispositivo.', 'The photo could not be analyzed on this device.');
  }
}
async function confirmar() {
  error.value = ''; guardando.value = true;
  const m: Record<string, number> = {};
  for (const [k, campo] of [['pecho', 'pecho'], ['cintura', 'cintura'], ['brazo', 'brazos'], ['pierna', 'legs']] as const) if (Number(cm[k]) > 0) m[campo] = Number(cm[k]);
  if (faltaEstatura) m.altura = Number(estatura.value);
  if (faltaPeso) m.peso = Number(peso.value);
  try { await props.guardar(m); emit('guardado'); } catch (e) { error.value = textoSeguro(e, tx('No se pudieron guardar las medidas.', 'The measurements could not be saved.')); } finally { guardando.value = false; }
}
const volver = () => { detener(); fase.value = 'inicio'; };
</script>

<template>
  <FfDialogo :titulo="fase === 'resultado' ? tx('Tu cuerpo en 3D', 'Your body in 3D') : tx('Escanear mi cuerpo', 'Scan my body')" ancho="md" :ocupado="guardando" @cerrar="emit('cerrar')">
    <div class="ec">
      <FfAlert v-if="error" tono="peligro" compacto>{{ error }}</FfAlert>

      <template v-if="fase === 'inicio'">
        <div class="ec-poses">
          <label v-for="v in (['frente', 'lado'] as const)" :key="v" class="ec-pose" :class="{ lista: fotos[v] }">
            <img v-if="fotos[v]" :src="fotos[v]" alt="" />
            <svg v-else viewBox="0 0 120 200" aria-hidden="true"><g v-if="v === 'frente'"><circle cx="60" cy="24" r="14" /><path d="M42 48h36l22 58-9 4-16-34 3 46-6 66H63l-3-52-3 52H48l-6-66 3-46-16 34-9-4z" /></g><g v-else><circle cx="62" cy="24" r="14" /><path d="M52 46c12-4 22 4 21 20l-2 40 3 34-4 40 12 8H58l-2-46-6-34c-6-24-4-52 2-62z" /></g></svg>
            <span><b>{{ v === 'frente' ? tx('De frente', 'Front') : tx('De lado', 'Side') }}</b><small>{{ v === 'frente' ? tx('Brazos separados del cuerpo', 'Arms away from your body') : tx('Brazos pegados al cuerpo', 'Arms against your body') }}</small><em>{{ fotos[v] ? tx('Cambiar foto', 'Change photo') : tx('Subir foto', 'Upload photo') }}</em></span>
            <input type="file" accept="image/*" @change="subir(v, $event)" />
          </label>
        </div>
        <ul class="ec-pasos">
          <li>{{ tx('Apoya el teléfono a la altura de tu cintura y aléjate unos 3 metros.', 'Prop the phone at waist height and step back about 3 meters.') }}</li>
          <li>{{ tx('Usa ropa ajustada, sin zapatos, con buena luz y un fondo liso.', 'Wear fitted clothes and no shoes, with good light and a plain background.') }}</li>
          <li>{{ tx('La foto se toma sola cuando estés bien colocado.', 'The photo is taken automatically once you are in position.') }}</li>
        </ul>
        <div v-if="faltaEstatura || faltaPeso" class="ec-campos">
          <FfField v-model="estatura" type="number" inputmode="numeric" :label="tx('Tu estatura', 'Your height')" suffix="cm" min="120" max="230" />
          <FfField v-model="peso" type="number" inputmode="decimal" :label="tx('Tu peso', 'Your weight')" suffix="kg" min="25" max="300" step="0.1" />
        </div>
        <p class="ec-privado"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" /></svg>{{ tx('Tus fotos no se guardan ni se envían: se analizan aquí, en tu dispositivo.', 'Your photos are never stored or sent: they are analyzed here, on your device.') }}</p>
      </template>

      <div v-show="fase === 'camara'" class="ec-camara">
        <video ref="video" muted playsinline :class="{ espejo: camara === 'user' }"></video>
        <svg class="ec-marco" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M4 14V4h12M84 4h12v10M96 86v10H84M16 96H4V86" /></svg>
        <span class="ec-paso">{{ vista === 'frente' ? tx('1 de 2, de frente', '1 of 2, front') : tx('2 de 2, de lado', '2 of 2, side') }}</span>
        <b v-if="cuenta" :key="cuenta" class="ec-cuenta">{{ cuenta }}</b>
        <p class="ec-guia" role="status">{{ guia }}</p>
      </div>

      <div v-if="fase === 'analisis'" class="ec-analisis" role="status">
        <div><span v-for="v in (['frente', 'lado'] as const)" :key="v"><img :src="fotos[v]" alt="" /></span></div>
        <p>{{ tx('Midiendo tu cuerpo…', 'Measuring your body…') }}</p>
      </div>

      <template v-if="fase === 'resultado'">
        <CuerpoViva :ahora="datosScan" :medidas="medidas" sin-nota />
        <div class="ec-campos cuatro"><FfField v-for="[k, es, en] in CAMPOS" :key="k" v-model="cm[k]" type="number" inputmode="decimal" :label="tx(es, en)" suffix="cm" min="10" max="250" step="0.5" /></div>
        <p class="ec-nota">{{ tx('Son medidas aproximadas: la ropa holgada y la postura las cambian. Corrige con tu cinta métrica la que no coincida.', 'These are approximate: loose clothes and posture affect them. Use a tape measure to correct any that are off.') }}</p>
      </template>
    </div>

    <template #pie>
      <template v-if="fase === 'inicio'">
        <FfButton v-if="fotos.frente && fotos.lado" variante="secundario" :disabled="!listo" @click="analizar">{{ tx('Usar estas fotos', 'Use these photos') }}</FfButton>
        <FfButton v-if="camaraDisponible()" :disabled="!listo" @click="empezar">{{ tx('Abrir cámara', 'Open camera') }}</FfButton>
      </template>
      <template v-else-if="fase === 'camara'">
        <FfButton variante="secundario" @click="volver">{{ tx('Volver', 'Back') }}</FfButton>
        <FfButton variante="secundario" @click="cambiarCamara">{{ tx('Cambiar cámara', 'Switch camera') }}</FfButton>
      </template>
      <template v-else-if="fase === 'resultado'">
        <FfButton variante="secundario" :disabled="guardando" @click="volver">{{ tx('Repetir', 'Scan again') }}</FfButton>
        <FfButton :cargando="guardando" :disabled="!hayMedidas" @click="confirmar">{{ tx('Guardar medidas', 'Save measurements') }}</FfButton>
      </template>
    </template>
  </FfDialogo>
</template>

<style scoped>
.ec { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
.ec p { margin: 0; }
.ec-poses { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.ec-pose { position: relative; min-width: 0; display: grid; justify-items: center; gap: 12px; padding: 16px 12px; overflow: hidden; border-radius: var(--ui-radius-lg); background: radial-gradient(90% 60% at 50% 100%, color-mix(in srgb, var(--ui-primary) 30%, transparent), transparent), color-mix(in srgb, var(--ui-text) 6%, transparent); text-align: center; cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease); }
.ec-pose:hover { background-color: color-mix(in srgb, var(--ui-text) 11%, transparent); }
.ec-pose:focus-within { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ec-pose input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.ec-pose :is(svg, img) { height: 168px; max-width: 100%; border-radius: var(--ui-radius); object-fit: contain; }
.ec-pose svg { fill: color-mix(in srgb, var(--ui-accent) 80%, var(--ui-title)); stroke: color-mix(in srgb, var(--ui-accent) 80%, var(--ui-title)); stroke-width: 7; stroke-linejoin: round; }
.ec-pose span { display: grid; gap: 2px; }
.ec-pose b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.1rem; font-weight: 600; }
.ec-pose small { color: var(--ui-text); font-size: 0.86rem; line-height: 1.35; }
.ec-pose em { margin-top: 5px; color: var(--ui-accent); font-size: 0.88rem; font-style: normal; font-weight: 600; }
.ec-pasos { display: grid; gap: 8px; margin: 0; padding-left: 22px; list-style: decimal; color: var(--ui-text); font-size: 0.94rem; line-height: 1.45; }
.ec-pasos li::marker { color: var(--ui-accent); }
.ec-campos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ec-privado { display: flex; align-items: center; gap: 12px; padding: 13px 15px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-success) 13%, transparent); color: var(--ui-text); font-size: 0.9rem; line-height: 1.45; }
.ec-privado svg { width: 22px; height: 22px; flex: none; fill: none; stroke: var(--ui-success); stroke-width: 2; stroke-linejoin: round; }
.ec-nota { color: var(--ui-muted); font-size: 0.88rem; line-height: 1.45; }
.ec-camara { position: relative; height: min(66vh, 620px); overflow: hidden; border-radius: var(--ui-radius-lg); background: var(--ui-bg); }
.ec-camara video { display: block; width: 100%; height: 100%; object-fit: contain; }
.ec-camara video.espejo { transform: scaleX(-1); }
.ec-marco { position: absolute; inset: 14px; width: calc(100% - 28px); height: calc(100% - 28px); fill: none; stroke: var(--ui-accent); pointer-events: none; }
.ec-marco path { stroke-width: 3; vector-effect: non-scaling-stroke; }
.ec-paso { position: absolute; top: 26px; left: 50%; padding: 6px 15px; border-radius: 999px; background: color-mix(in srgb, var(--ui-bg) 78%, transparent); color: var(--ui-title); font-size: 0.9rem; font-weight: 600; white-space: nowrap; transform: translateX(-50%); }
.ec-cuenta { position: absolute; inset: 0; display: grid; place-items: center; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 9rem; font-weight: 600; text-shadow: 0 4px 30px var(--ui-bg); animation: ec-late 0.9s var(--ui-ease); }
.ec .ec-guia { position: absolute; left: 26px; right: 26px; bottom: 26px; padding: 14px 18px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-bg) 84%, transparent); color: var(--ui-title); font-size: clamp(1.15rem, 5vw, 1.5rem); font-weight: 600; line-height: 1.3; text-align: center; }
.ec-analisis { display: grid; gap: 18px; padding: 10px 0; }
.ec-analisis > div { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.ec-analisis span { position: relative; display: block; height: 300px; overflow: hidden; border-radius: var(--ui-radius-lg); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.ec-analisis img { display: block; width: 100%; height: 100%; object-fit: contain; }
.ec-analisis span::after { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 90px; border-bottom: 3px solid var(--ui-accent); background: linear-gradient(transparent, color-mix(in srgb, var(--ui-accent) 42%, transparent)); animation: ec-barre 1.6s ease-in-out infinite alternate; }
.ec-analisis p { color: var(--ui-title); font-size: 1.05rem; font-weight: 600; text-align: center; }
@keyframes ec-barre { from { transform: translateY(-90px); } to { transform: translateY(300px); } }
@keyframes ec-late { from { opacity: 0; transform: scale(1.5); } 30% { opacity: 1; transform: none; } }
@media (min-width: 620px) { .ec-campos.cuatro { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .ec-cuenta { animation: none; } .ec-analisis span::after { animation-duration: 4s; } }
</style>
