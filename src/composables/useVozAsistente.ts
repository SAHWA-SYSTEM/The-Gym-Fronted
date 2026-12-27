/**
 * La voz de Fito, sin costo para el gimnasio: la del navegador (speechSynthesis) o, en la app de Android, la del
 * teléfono. Las voces más naturales (Edge, Google) las genera su fabricante en su nube; las demás, el propio equipo.
 */
import { onUnmounted, reactive, ref } from 'vue';
import { hayVozNativa, VozNativa } from '@/native/vozNativa';
import { idioma as idiomaApp, type Idioma } from '@/i18n/traducir';
import { monedaActual, paisActual } from '@/utils/region';
import type { GestoFito } from '@/composables/useAsistente';

const CLAVE = 'ff-asistente-silencio';
const CLAVE_VOZ = 'ff-fito-voz';
const CLAVE_RITMO = 'ff-fito-ritmo';
const CLAVE_TIMBRE = 'ff-fito-timbre';
/** El acento preferido de cada idioma: el del país del gimnasio y, si no hay voz de ahí, el más común. */
const COMUN: Record<Idioma, string> = { es: 'es-MX', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR' };
export interface VozFito { id: string; name: string; lang: string; calidad?: number; red?: boolean; web?: SpeechSynthesisVoice }
export type RitmoFito = 'lento' | 'normal' | 'rapido';
export type TimbreFito = 'normal' | 'aguda' | 'grave';
/** Los teléfonos traen una o dos voces en español: cambiar el timbre da más de dónde escoger. */
const TIMBRES: Record<TimbreFito, number> = { normal: 1, aguda: 1.28, grave: 0.74 };

const motor = () => (typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null);
export const hablaDisponible = () => hayVozNativa() || Boolean(motor());

/* ── Elegir voz ── */
const guardado = localStorage.getItem(CLAVE_RITMO);
const timbre = localStorage.getItem(CLAVE_TIMBRE);
export const gustoVoz = reactive({
  id: localStorage.getItem(CLAVE_VOZ) ?? '',
  ritmo: (guardado === 'lento' || guardado === 'rapido' ? guardado : 'normal') as RitmoFito,
  timbre: (timbre === 'aguda' || timbre === 'grave' ? timbre : 'normal') as TimbreFito,
});
export function elegirVozFito(id: string, timbre: TimbreFito = 'normal') {
  gustoVoz.id = id;
  gustoVoz.timbre = timbre;
  localStorage.setItem(CLAVE_VOZ, id);
  localStorage.setItem(CLAVE_TIMBRE, timbre);
}
/** Lo que se ofrece: hasta seis voces distintas y, si el equipo trae menos de cuatro, también su versión aguda y grave. */
export function opcionesDeVoz(voces: readonly VozFito[]): { voz: VozFito; i: number; timbre: TimbreFito }[] {
  const timbres: TimbreFito[] = voces.length < 4 ? ['normal', 'aguda', 'grave'] : ['normal'];
  return timbres.flatMap((timbre) => voces.map((voz, i) => ({ voz, i, timbre }))).slice(0, 6);
}
export function elegirRitmo(r: RitmoFito) { gustoVoz.ritmo = r; localStorage.setItem(CLAVE_RITMO, r); }

/** De la más natural a la menos: neuronales (Edge, Google, Apple mejoradas), buena calidad en el teléfono y de México. */
export function ordenarVoces<V extends { name: string; lang: string; calidad?: number; red?: boolean }>(voces: readonly V[], idioma: Idioma): V[] {
  const puntos = (v: V) => {
    const lengua = v.lang.replace('_', '-').toLowerCase();
    if (!lengua.startsWith(idioma)) return -1;
    // En el teléfono las voces que necesitan internet tardan en contestar: solo ganan si las demás son peores.
    return (/natural|neural|premium|enhanced|mejorada/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 4 : 0) + (v.calidad ?? 0) / 100 - (v.red ? 1.5 : 0)
      + (lengua === `${idioma}-${paisActual()}`.toLowerCase() ? 3 : lengua === COMUN[idioma].toLowerCase() ? 2.5 : lengua === 'es-us' || lengua === 'es-419' ? 2 : 0);
  };
  return voces.map((v) => [puntos(v), v] as const).filter(([p]) => p >= 0).sort((a, b) => b[0] - a[0]).map(([, v]) => v);
}
let telefono: VozFito[] = [];
/** Voces del idioma, la mejor primero. En el navegador pueden tardar en aparecer. */
export async function vocesFito(): Promise<VozFito[]> {
  const idioma = idiomaApp.value;
  if (hayVozNativa()) {
    try { telefono = (await VozNativa.voces({ idioma })).voces.map((v) => ({ ...v, name: v.id })); } catch { telefono = []; }
    return ordenarVoces(telefono, idioma);
  }
  const m = motor();
  if (!m) return [];
  if (!m.getVoices().length) {
    await new Promise<void>((listo) => {
      const fin = () => { window.clearTimeout(t); listo(); };
      const t = window.setTimeout(fin, 1500);
      m.addEventListener?.('voiceschanged', fin, { once: true });
    });
  }
  return ordenarVoces(vocesWeb(), idioma);
}
const vocesWeb = (): VozFito[] => (motor()?.getVoices() ?? []).map((v) => ({ id: v.voiceURI || v.name, name: v.name, lang: v.lang, web: v }));
function vozActual(): VozFito | undefined {
  const voces = ordenarVoces(hayVozNativa() ? telefono : vocesWeb(), idiomaApp.value);
  return voces.find((v) => v.id === gustoVoz.id) ?? voces[0];
}
/** «Microsoft Dalia Online (Natural) - Spanish (Mexico)» → «Dalia», «AndrewMultilingual» → «Andrew». Sin nombre de persona, «Voz 2». */
export function nombreVoz(v: Pick<VozFito, 'name'>, i: number, ingles = false): string {
  if (/^Google/.test(v.name)) return /Estados Unidos|\bUS\b/.test(v.name) ? 'Google 2' : 'Google';
  const n = /^Microsoft (\p{L}+)/u.exec(v.name)?.[1]?.replace(/Multilingual$/, '') ?? /^(\p{Lu}\p{Ll}+)(?: \(.*\))?$/u.exec(v.name)?.[1];
  return n ?? `${ingles ? 'Voice' : 'Voz'} ${i + 1}`;
}

/* ── Decirlo como persona ── */
const DIAS: Record<string, string> = { dom: 'domingo', lun: 'lunes', mar: 'martes', mié: 'miércoles', jue: 'jueves', vie: 'viernes', sáb: 'sábado' };
const MESES: Record<string, string> = { ene: 'enero', feb: 'febrero', mar: 'marzo', abr: 'abril', may: 'mayo', jun: 'junio', jul: 'julio', ago: 'agosto', sep: 'septiembre', oct: 'octubre', nov: 'noviembre', dic: 'diciembre' };
/** Lo escrito como se diría: «lun 28 dic» → «lunes 28 de diciembre», «$500.00» → «500 pesos». */
export function comoSeDice(texto: string, idioma: Idioma = 'es'): string {
  let t = texto.replace(/[\p{Extended_Pictographic}\uFE0F«»"“”*_]/gu, '').replace(/\s*·\s*/g, ', ');
  // Un teléfono se dicta por pares, no como una cantidad.
  t = t.replace(/\b(\d\d)[ \u00a0](\d\d)(\d\d)[ \u00a0](\d\d)(\d\d)\b/g, '$1, $2, $3, $4, $5');
  if (idioma !== 'es') return t.replace(/\.00\b/g, '');
  return t
    .replace(/\b(dom|lun|mar|mié|jue|vie|sáb),? (\d{1,2}) (ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b/g, (_, d: string, n: string, m: string) => `${DIAS[d]} ${n === '1' ? 'primero' : n} de ${MESES[m]}`)
    .replace(/\$\s?([\d,]+)(?:\.(\d\d))?/g, (_, p: string, c?: string) => {
      const n = p.replace(/,/g, '');
      const m = ['USD', 'CAD', 'AUD', 'NZD'].includes(monedaActual()) ? 'dólar' : 'peso';
      return `${n} ${n === '1' ? m : m === 'peso' ? 'pesos' : 'dólares'}${c && c !== '00' ? ` con ${Number(c)} centavos` : ''}`;
    })
    .replace(/(\d) ?kg\b/gi, '$1 kilos').replace(/(\d) ?%/g, '$1 por ciento').replace(/\betc\./g, 'etcétera');
}
/** Frases cortas: suenan más naturales y algunos navegadores cortan las lecturas largas a los 15 segundos. */
export const enFrases = (texto: string): string[] =>
  texto.replace(/([.!?:…])\s+/g, '$1\n').split('\n').map((f) => f.trim()).filter((f) => /[\p{L}\p{N}]/u.test(f));

/** Entonación: pregunta y emoción suben un poco; lo triste va más despacio y más grave. */
export function entonar(frase: string, gesto?: GestoFito | null): { tono: number; ritmo: number } {
  const e = entonacion(frase, gesto);
  return { ...e, tono: Math.round(e.tono * TIMBRES[gustoVoz.timbre] * 100) / 100 };
}
function entonacion(frase: string, gesto?: GestoFito | null): { tono: number; ritmo: number } {
  const base = { lento: 0.88, normal: 1.02, rapido: 1.18 }[gustoVoz.ritmo];
  if (gesto === 'triste') return { tono: 0.96, ritmo: base * 0.93 };
  if (/!$/.test(frase) || /^¡/.test(frase)) return { tono: 1.14, ritmo: base * 1.04 };
  if (/\?$/.test(frase)) return { tono: 1.1, ritmo: base };
  return { tono: gesto === 'risa' || gesto === 'fuerza' ? 1.09 : 1.04, ritmo: base };
}

/** iPhone solo permite hablar si la primera vez fue dentro de un toque. De paso, se van cargando las voces. */
export function prepararVoz() {
  if (localStorage.getItem(CLAVE) === '1') return;
  if (hayVozNativa()) { if (!telefono.length) void vocesFito(); return; }
  const m = motor();
  if (!m) return;
  m.getVoices();
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  m.speak(u);
}

export function useVozAsistente() {
  const hablando = ref(false);
  const silencio = ref(localStorage.getItem(CLAVE) === '1');
  let turno = 0;
  let vigia = 0;

  function callar() {
    turno++;
    window.clearTimeout(vigia);
    const sonaba = hablando.value;
    hablando.value = false;
    if (hayVozNativa()) { if (sonaba) void VozNativa.callar().catch(() => undefined); } else motor()?.cancel();
  }

  /** Lee el texto; `alTerminar` corre al acabar, pero no si se interrumpe con callar(). Devuelve false si no hay voz. */
  function hablar(texto: string, alTerminar: () => void = () => undefined, gesto?: GestoFito | null): boolean {
    callar();
    const idioma = idiomaApp.value;
    const frases = enFrases(comoSeDice(texto, idioma));
    if (!hablaDisponible() || silencio.value || !frases.length) return false;
    const mio = turno;
    const voz = vozActual();
    const lengua = voz?.lang.replace('_', '-') ?? COMUN[idioma];
    const acabar = () => {
      if (mio !== turno) return;
      callar();
      alTerminar();
    };
    hablando.value = true;
    if (hayVozNativa()) {
      void (async () => {
        for (const f of frases) {
          if (mio !== turno) return;
          await VozNativa.hablar({ texto: f, idioma: lengua, ...(voz ? { voz: voz.id } : {}), ...entonar(f, gesto) });
        }
      })().then(acabar, acabar);
    } else {
      frases.forEach((f, i) => {
        const u = new SpeechSynthesisUtterance(f);
        const { tono, ritmo } = entonar(f, gesto);
        u.lang = lengua;
        if (voz?.web) u.voice = voz.web;
        u.rate = ritmo;
        u.pitch = tono;
        if (i === frases.length - 1) u.onend = acabar;
        u.onerror = acabar;
        motor()!.speak(u);
      });
    }
    // Hay equipos que nunca avisan que terminaron: no dejar la conversación colgada.
    vigia = window.setTimeout(acabar, 5000 + frases.join(' ').length * 125);
    return true;
  }

  function cambiarSilencio() {
    silencio.value = !silencio.value;
    localStorage.setItem(CLAVE, silencio.value ? '1' : '0');
    if (silencio.value) callar();
  }
  onUnmounted(callar);
  return { hablando, silencio, hablar, callar, cambiarSilencio };
}
