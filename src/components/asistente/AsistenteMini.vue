<script setup lang="ts">
/**
 * Fito en pequeño: se queda donde lo dejaron (también aquí se arrastra) sin tapar la pantalla, contesta en voz alta y su globo muestra lo que dice.
 * Solo pinta; la conversación es la misma de AsistentePanel (al pasar al chat completo no se pierde nada).
 */
import { computed, onMounted, ref } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import AsistenteContacto from './AsistenteContacto.vue';
import AsistenteMascota, { type AnimoMascota } from './AsistenteMascota.vue';
import { useArrastrable } from '@/composables/useArrastrable';
import { arrastreFito, lugarFito, type GestoFito, type RespuestaAsistente } from '@/composables/useAsistente';
import { tx } from '@/composables/useUiLang';

defineProps<{
  animo: AnimoMascota; gesto: GestoFito | null; estado: string; oido: string; aviso: string; dicho: string;
  respuesta: (Partial<RespuestaAsistente> & { texto: string; error?: boolean; cerrada?: string }) | null;
  /** Sin micrófono (permiso, navegador o error): se escribe aquí mismo. */
  escribir: boolean; conAltavoz: boolean; silencio: boolean;
  puedeIr: (ruta: string) => boolean;
}>();
const emit = defineEmits<{ tocar: []; cerrar: []; ampliar: []; silencio: []; decir: [mensaje: string, texto: string]; enviar: [mensaje: string]; ir: [ruta: string]; revisar: [] }>();
const texto = ref('');

const muneco = ref<HTMLButtonElement | null>(null);
const medida = ref({ w: 88, h: 105 });
onMounted(() => { if (muneco.value?.offsetWidth) medida.value = { w: muneco.value.offsetWidth, h: muneco.value.offsetHeight }; });
const { dragging, onPointerDown, onPointerMove, onPointerUp, onKey, isRealClick } = useArrastrable(arrastreFito('.asm-fito'));
/** El globo se abre hacia donde hay lugar y su punta siempre señala a Fito. */
const sitio = computed(() => {
  if (!lugarFito.value) return null;
  const { x, y } = lugarFito.value;
  const { w, h } = medida.value;
  const [vw, vh] = [window.innerWidth, window.innerHeight];
  const ancho = Math.min(340, vw - 24);
  const izq = Math.min(Math.max(12, x + w / 2 < vw / 2 ? x : x + w - ancho), vw - ancho - 12);
  const abajo = vh - y - h;
  const encima = y >= abajo;
  return {
    encima,
    caja: { left: `${izq}px`, right: 'auto', ...(encima ? { bottom: `${abajo}px`, top: 'auto' } : { top: `${y}px`, bottom: 'auto' }) },
    fito: { alignSelf: 'flex-start', marginLeft: `${x - izq}px` },
    globo: { '--alto': `${Math.round((encima ? y : abajo) - 24)}px`, '--punta': `${Math.min(Math.max(16, x - izq + w / 2 - 7), ancho - 30)}px` },
  };
});
function mandar() {
  const t = texto.value.trim();
  if (!t) return;
  texto.value = '';
  emit('enviar', t);
}
</script>

<template>
  <section class="asm" :class="{ 'es-debajo': sitio && !sitio.encima, 'es-suelto': sitio }" :style="sitio?.caja" role="dialog" :aria-label="tx('Asistente Fito', 'Fito assistant')">
    <div class="asm-globo" :style="sitio?.globo">
      <header>
        <p role="status">{{ estado }}</p>
        <button v-if="conAltavoz" type="button" :aria-pressed="!silencio" :aria-label="silencio ? tx('Activar la voz de Fito', 'Turn on the voice of Fito') : tx('Silenciar a Fito', 'Mute Fito')" @click="emit('silencio')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" /><path v-if="silencio" d="m16 9.5 5 5m0-5-5 5" /><path v-else d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /></svg>
        </button>
        <button type="button" :aria-label="tx('Abrir el chat completo', 'Open full chat')" :title="tx('Chat completo', 'Full chat')" @click="emit('ampliar')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>
        </button>
        <button type="button" :aria-label="tx('Cerrar asistente', 'Close assistant')" @click="emit('cerrar')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div class="asm-cuerpo" aria-live="polite">
        <p v-if="animo === 'piensa'" class="asm-dicho">«{{ dicho }}»</p>
        <template v-else-if="respuesta">
          <p :class="{ 'es-error': respuesta.error }">{{ respuesta.texto }}</p>
          <ul v-if="respuesta.lista?.length">
            <li v-for="(l, i) in respuesta.lista" :key="i">
              <component :is="l.mensaje ? 'button' : 'div'" :type="l.mensaje ? 'button' : undefined" @click="l.mensaje && emit('decir', l.mensaje, l.titulo)"><strong>{{ l.titulo }}</strong><small>{{ l.detalle }}</small></component>
            </li>
          </ul>
          <AsistenteContacto v-if="respuesta.socio" :socio="respuesta.socio" :puede-ir="puedeIr" @ir="emit('ir', $event)" />
          <div v-if="respuesta.opciones?.length" class="asm-opciones">
            <button v-for="o in respuesta.opciones.slice(0, 5)" :key="o.mensaje" type="button" @click="emit('decir', o.mensaje, o.texto)">{{ o.texto }}</button>
          </div>
          <FfButton v-if="respuesta.ir && !respuesta.ir.directo && puedeIr(respuesta.ir.ruta)" tamano="sm" @click="emit('ir', respuesta.ir.ruta)">{{ tx(`Ir a ${respuesta.ir.texto}`, `Go to ${respuesta.ir.texto}`) }}</FfButton>
          <FfButton v-if="respuesta.accion && !respuesta.cerrada" tamano="sm" @click="emit('revisar')">{{ tx('Revisar', 'Review') }}</FfButton>
        </template>
        <p v-else-if="!aviso && animo !== 'escucha'">{{ escribir ? tx('¿Qué necesitas?', 'What do you need?') : tx('Tócame y dime qué necesitas.', 'Tap me and tell me what you need.') }}</p>
      </div>

      <p v-if="animo === 'escucha'" class="asm-oido">{{ oido || tx('Dime…', 'Go ahead…') }}</p>
      <p v-else-if="aviso" class="asm-oido">{{ aviso }}</p>
      <form v-if="escribir" class="asm-escribir" @submit.prevent="mandar">
        <FfField v-model="texto" :aria-label="tx('Mensaje', 'Message')" :placeholder="tx('Escríbele a Fito', 'Message Fito')" :maxlength="400" autocomplete="off" />
        <button type="submit" :disabled="animo === 'piensa' || !texto.trim()" :aria-label="tx('Enviar', 'Send')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11.5l6-6 6 6" /></svg></button>
      </form>
    </div>
    <button ref="muneco" type="button" class="asm-fito" :style="sitio?.fito" :aria-label="animo === 'escucha' ? tx('Ya terminé de hablar', 'Done talking') : animo === 'habla' ? tx('Interrumpir y hablar', 'Interrupt and talk') : tx('Hablar con Fito', 'Talk to Fito')" @click="isRealClick() && emit('tocar')" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp" @keydown="onKey">
      <AsistenteMascota :animo="dragging ? 'reposo' : animo" :gesto="dragging ? null : gesto" :ocio="dragging ? 'vuela' : null" />
    </button>
  </section>
</template>

<style scoped>
/* La capa no estorba: solo el globo y Fito reciben toques, lo demás sigue siendo la pantalla. */
.asm { position: fixed; right: 20px; bottom: 20px; z-index: var(--ff-z-panel); display: flex; flex-direction: column; align-items: flex-end; gap: 12px; width: min(340px, calc(100vw - 24px)); color: var(--ui-text); font-family: var(--ff-font-body); pointer-events: none; }
.asm.es-guia { z-index: var(--ff-z-guia); }
.asm > * { pointer-events: auto; }
.asm svg:not(.fito) { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.asm button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.asm-globo { position: relative; display: flex; flex-direction: column; width: 100%; max-height: min(54dvh, 460px, var(--alto, 100dvh)); border-radius: 22px 22px 8px; background: linear-gradient(var(--ui-surface), var(--ui-surface)), var(--ui-bg); box-shadow: 0 0 0 1px var(--ui-border-strong), 0 22px 50px -14px rgba(0, 0, 0, .7); }
.asm-globo::after { content: ''; position: absolute; right: 34px; bottom: -7px; width: 14px; height: 14px; background: linear-gradient(var(--ui-surface), var(--ui-surface)), var(--ui-bg); box-shadow: 1px 1px 0 var(--ui-border-strong); transform: rotate(45deg); }
.es-suelto .asm-globo { border-radius: 22px; }
.es-suelto .asm-globo::after { right: auto; left: var(--punta); }
.es-debajo { flex-direction: column-reverse; }
.es-debajo .asm-globo::after { top: -7px; bottom: auto; box-shadow: -1px -1px 0 var(--ui-border-strong); }
.asm header { display: flex; align-items: center; padding: 6px 6px 0 16px; }
.asm header p { flex: 1; margin: 0; color: var(--ui-label); font-size: .82rem; }
.asm header button { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--ui-label); cursor: pointer; }
.asm header button:hover { background: color-mix(in srgb, var(--ui-text) 10%, transparent); color: var(--ui-title); }
.asm-cuerpo { display: grid; justify-items: start; gap: 12px; min-height: 0; padding: 2px 16px 14px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.asm-cuerpo:empty { display: none; }
.asm-cuerpo > p { margin: 0; color: var(--ui-title); font-size: 1rem; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
.asm-cuerpo > p.asm-dicho { color: var(--ui-label); }
.asm-cuerpo > p.es-error { color: var(--ui-danger); }
.asm ul { width: 100%; margin: 0; padding: 0; list-style: none; }
.asm li + li { border-top: 1px solid var(--ui-border); }
.asm li > * { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; width: 100%; padding: 9px 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; }
.asm li > button { min-height: 44px; align-items: center; cursor: pointer; }
.asm li strong { color: var(--ui-title); font-size: .9rem; font-weight: 600; }
.asm li small { color: var(--ui-label); font-size: .84rem; text-align: right; overflow-wrap: anywhere; }
.asm-opciones { display: flex; flex-wrap: wrap; gap: 7px; }
.asm-opciones button { min-height: 40px; padding: 7px 14px; border: 1px solid var(--ui-border-strong); border-radius: 99px; background: transparent; color: var(--ui-text); font: 500 .86rem/1.3 var(--ff-font-body); text-align: left; cursor: pointer; }
.asm-oido { margin: 0; padding: 10px 16px 14px; color: var(--ui-accent); font-size: .95rem; font-weight: 500; line-height: 1.4; }
.asm-cuerpo:not(:empty) + .asm-oido { border-top: 1px solid var(--ui-border); }
.asm-escribir { display: flex; align-items: center; gap: 8px; padding: 0 12px 12px; }
.asm-escribir > .ff-ui-field { flex: 1; min-width: 0; }
.asm-escribir :deep(.ff-ui-field__box) { min-height: 44px; padding: 0 16px; border-radius: 99px; }
.asm-escribir > button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--ui-primary); color: var(--ui-on-primary); cursor: pointer; }
.asm-escribir > button:disabled { opacity: .45; cursor: not-allowed; }
.asm-fito { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; width: 88px; padding: 0; border: 0; border-radius: 30px; background: transparent; cursor: pointer; }
@media (max-width: 900px) {
  .asm { right: 12px; bottom: calc(var(--sh-bottom-h, 66px) + env(safe-area-inset-bottom, 0px) + 10px); }
  .es-guia .asm-globo { max-height: min(38dvh, 320px, var(--alto, 100dvh)); }
}
</style>
