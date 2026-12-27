/**
 * Dictado con el reconocimiento de voz del navegador (Web Speech API) o, en la app de Android, el del teléfono. SAHWA no graba ni recibe audio,
 * solo el texto. Al callar la persona se avisa con `alTerminar` (la conversación por voz lo envía). Donde no existe
 * (Firefox, por ejemplo) se avisa y se puede escribir.
 */
import { regionActual } from '@/utils/region';
import { onUnmounted, ref } from 'vue';
import { hayVozNativa, ReconocedorNativo } from '@/native/vozNativa';
import { tx, uiLang } from '@/composables/useUiLang';

interface Reconocedor {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type Constructor = new () => Reconocedor;

const constructor = (): Constructor | undefined => {
  if (hayVozNativa()) return ReconocedorNativo;
  const w = window as unknown as { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor };
  return window.isSecureContext === false ? undefined : w.SpeechRecognition || w.webkitSpeechRecognition;
};
export const vozDisponible = () => Boolean(constructor());

export function useDictado(alTranscribir: (texto: string) => void, alTerminar: (texto: string) => void = () => undefined) {
  const escuchando = ref(false);
  const aviso = ref('');
  let r: Reconocedor | null = null;

  const mensajeDe = (error: string) => {
    if (error === 'not-allowed' || error === 'service-not-allowed') return tx('El micrófono está bloqueado. Permítelo en los ajustes o escribe tu mensaje.', 'The microphone is blocked. Allow it in settings or type your message.');
    if (error === 'no-speech') return tx('No te escuché. Inténtalo otra vez.', "I didn't hear you. Try again.");
    if (error === 'audio-capture') return tx('No encontré un micrófono. Escribe tu mensaje.', 'No microphone found. Type your message.');
    if (error === 'network') return tx('El dictado necesita internet. Escribe tu mensaje.', 'Dictation needs internet. Type your message.');
    return tx('No se pudo usar la voz. Escribe tu mensaje.', "Voice couldn't be used. Type your message.");
  };

  function empezar() {
    aviso.value = '';
    const C = constructor();
    if (!C) { aviso.value = tx('Este dispositivo no permite dictar aquí. Escribe tu mensaje.', "This device can't take dictation here. Type your message."); return; }
    descartar();
    const actual = new C();
    let oido = '';
    r = actual;
    actual.lang = regionActual();
    actual.interimResults = true;
    actual.continuous = false;
    actual.maxAlternatives = 1;
    actual.onresult = (e) => {
      oido = Array.from(e.results, (x) => x[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim().slice(0, 400);
      alTranscribir(oido);
    };
    actual.onerror = (e) => { if (r === actual && e.error !== 'aborted') aviso.value = mensajeDe(e.error); };
    actual.onend = () => {
      if (r !== actual) return;
      escuchando.value = false;
      r = null;
      alTerminar(oido);
    };
    try { actual.start(); escuchando.value = true; } catch { r = null; aviso.value = mensajeDe(''); }
  }
  const terminar = () => r?.stop();
  /** Corta y descarta lo que faltara por transcribir. */
  function descartar() {
    const actual = r;
    r = null;
    escuchando.value = false;
    if (actual) { actual.onresult = null; actual.abort(); }
  }
  onUnmounted(descartar);
  return { escuchando, aviso, empezar, terminar, descartar };
}
