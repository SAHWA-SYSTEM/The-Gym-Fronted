<script setup lang="ts">
/**
 * Fito, el asistente. Se le escribe o se le habla: por voz escucha, contesta hablando y vuelve a escuchar.
 * La conversación vive solo en memoria. Los cambios llegan como borrador y se confirman en AsistenteConfirmar
 * (FfDialogo); el servidor no ejecuta nada antes.
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import AsistenteConfirmar from './AsistenteConfirmar.vue';
import AsistenteContacto from './AsistenteContacto.vue';
import AsistenteMascota, { type AnimoMascota } from './AsistenteMascota.vue';
import AsistenteMini from './AsistenteMini.vue';
import { asistente, avisarConsulta, cancelarAccion, cargarAsistente, contarConsulta, enviarMensaje, sinConsultas, type AccionAsistente, type GestoFito, type ModoFito, type OpcionRespuesta, type RespuestaAsistente } from '@/composables/useAsistente';
import { useDictado, vozDisponible } from '@/composables/useDictado';
import { useLlenarFormulario } from '@/composables/useLlenarFormulario';
import { ventanaAbierta } from '@/utils/camposPantalla';
import { hablaDisponible, prepararVoz, useVozAsistente } from '@/composables/useVozAsistente';
import { tx } from '@/composables/useUiLang';
import { ErrorPeticionApi } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';

const props = withDefaults(defineProps<{ avisos: OpcionRespuesta[]; mini?: boolean }>(), { mini: false });
/** `modo`: pasar del chat completo a Fito en pequeño o al revés; `recordar` = lo eligió la persona. */
const emit = defineEmits<{ cerrar: []; modo: [modo: ModoFito, recordar: boolean] }>();
const router = useRouter();

interface Burbuja extends Partial<RespuestaAsistente> { id: number; mia: boolean; texto: string; error?: boolean; cerrada?: 'hecha' | 'cancelada' }
let siguiente = 1;
const mensajes = ref<Burbuja[]>([]);
const texto = ref('');
const pensando = ref(false);
const porConfirmar = ref<{ accion: AccionAsistente; burbuja: number } | null>(null);
const lista = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);

/* ── Voz ── */
const conVoz = computed(() => asistente.estado?.puede.voz === true);
/** Conversación por voz abierta: escucha → responde hablando → vuelve a escuchar. */
const conversando = ref(false);
const oido = ref('');
const { hablando, silencio, hablar, callar, cambiarSilencio } = useVozAsistente();
const { escuchando, aviso, empezar, terminar, descartar } = useDictado((t) => { oido.value = t; }, (t) => {
  if (!conversando.value) return;
  if (t) void enviar(t, { porVoz: true });
  else conversando.value = false; // silencio o error: `aviso` explica qué pasó
});
function escuchar() {
  callar();
  oido.value = '';
  empezar();
  conversando.value = escuchando.value;
}
function tocarMicrofono() {
  if (escuchando.value) { terminar(); return; }
  if (pensando.value) return;
  prepararVoz();
  escuchar();
}
function terminarVoz() {
  conversando.value = false;
  descartar();
  callar();
}
const animo = computed<AnimoMascota>(() => (escuchando.value ? 'escucha' : pensando.value ? 'piensa' : hablando.value ? 'habla' : 'reposo'));
const estadoVoz = computed(() => ({
  escucha: tx('Te escucho…', 'Listening…'),
  piensa: tx('Déjame ver…', 'Let me see…'),
  habla: tx('Hablando', 'Speaking'),
  reposo: tx('Listo para ayudarte', 'Ready to help'),
}[animo.value]));

/** Lo que siente Fito por lo último que se dijo; se le pasa a los segundos de quedarse callado. */
const gesto = ref<GestoFito | null>(props.mini ? 'saluda' : null);
let calma = 0;
function sentir(g?: GestoFito | null) {
  gesto.value = g ?? null;
}
watch([gesto, animo], () => {
  window.clearTimeout(calma);
  if (gesto.value && animo.value === 'reposo') calma = window.setTimeout(() => { gesto.value = null; }, 6000);
}, { immediate: true });

/** Lo que se dice en voz alta: el texto, los primeros renglones de la lista y las opciones para contestar. */
function paraLeer(r: Pick<RespuestaAsistente, 'texto' | 'lista' | 'opciones'>): string {
  const filas = (r.lista ?? []).slice(0, 5).map((l) => `${l.titulo}${l.detalle ? `, ${l.detalle}` : ''}.`);
  const opciones = (r.opciones ?? []).slice(0, 3).map((o) => `${o.texto}.`);
  return [r.texto, ...filas, ...opciones].join('\n');
}

/* ── Conversación ── */
const sugerencias = computed<OpcionRespuesta[]>(() => {
  if (!formularioAbierto) return porRol();
  const llenar = tx('Ayúdame a llenar', 'Help me fill this');
  return [{ texto: llenar, mensaje: llenar }, ...porRol().slice(0, 2)];
});
/** Órdenes exactas: se entienden igual en cualquier idioma. */
function porRol(): OpcionRespuesta[] {
  const s = (es: string, en: string, orden = '', datos = {}) => ({ texto: tx(es, en), mensaje: orden ? `/${orden} ${JSON.stringify(datos)}` : es });
  const rol = asistente.estado?.rol;
  if (rol === 'MEMBER') return [s('¿Cuándo vence mi membresía?', 'When does my membership expire?', 'mi_membresia'), s('Clases disponibles', 'Available classes', 'clases_disponibles'), s('Productos', 'Products', 'productos'), s('Registrar una comida', 'Log a meal')];
  if (rol === 'GYM_COACH') return [s('Mis tareas', 'My tasks', 'mis_tareas'), s('Clases de hoy', "Today's classes", 'clases_hoy'), s('Asistencias de hoy', "Today's check-ins", 'asistencias_hoy'), s('Crear una rutina', 'Create a routine')];
  return [s('Resumen de hoy', "Today's summary", 'resumen_dia'), s('Socios por vencer', 'Expiring members', 'socios_por_vencer'), s('Registrar cliente', 'Register a member', 'ir', { ruta: 'register-clients' }), s('Cobrar a un socio', 'Charge a member')];
}

async function alFinal() {
  await nextTick();
  lista.value?.scrollTo?.({ top: lista.value.scrollHeight, behavior: 'smooth' });
}
watch(conversando, alFinal); // Fito ocupa la parte baja: que no tape lo último
function agregar(b: Omit<Burbuja, 'id'>): number {
  const id = siguiente++;
  mensajes.value.push({ id, ...b });
  void alFinal();
  return id;
}

/** Lo último que Fito preguntó; un botón empieza un tema nuevo y lo descarta. */
let pendiente: Record<string, unknown> | undefined;
/** Socio del que se viene hablando; dura hasta que se hable de otro. */
let contexto: { socio: number } | undefined;
const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const ORDINALES = [/^(?:primer[oa]?|uno|una|1|first|primeir[oa]|um|premiere?|un)$/, /^(?:segund[oa]|dos|2|second|dois|deuxieme|deux)$/, /^(?:tercer[oa]?|tres|3|third|terceir[oa]|troisieme|trois)$/, /^(?:cuart[oa]|cuatro|4|fourth)$/, /^(?:quint[oa]|cinco|5|fifth)$/, /^(?:sext[oa]|seis|6|sixth)$/];
/** «El segundo» o el nombre de una de las opciones que Fito acaba de dar. */
function elegida(dicho: string, r?: Partial<RespuestaAsistente>): string | undefined {
  if (!r || r.pendiente?.falta) return undefined;
  const o = [...(r.opciones ?? []), ...(r.lista ?? []).map((l) => ({ texto: l.titulo, mensaje: l.mensaje ?? '' }))].filter((x) => x.mensaje);
  const t = plano(dicho).replace(/^(?:(?:el|la|al|opcion|numero|the|abre|dame|ver) )+/, '');
  if (!t) return undefined;
  const n = ORDINALES.findIndex((x) => x.test(t));
  if (n >= 0) return o[n]?.mensaje;
  const iguales = o.filter((x) => plano(x.texto) === t || (t.length > 2 && plano(x.texto).startsWith(`${t} `)));
  return iguales.length === 1 ? iguales[0]!.mensaje : undefined;
}
const CALLATE = /^(?:c[aá]llate|silencio|shh+|ya no hables|deja de hablar|sil[eê]ncio|cala(?: a boca)?|para de falar|tais-toi|be quiet|stop talking|shut up)(?: fito)?(?: por favor)?[.!]*$/i;
const REPITE = /^(?:repite|rep[ií]telo|otra vez|qu[eé] dijiste|repete|de novo|r[eé]p[eè]te|encore une fois|no te (?:o[ií]|escuch[eé])|repeat|say (?:it|that) again)[.!?]*$/i;

/** Un botón manda una orden exacta para el servidor; `dicho` es lo que se lee en la plática. */
async function enviar(mensaje = texto.value, { porVoz = false, boton = false, dicho: leido = '' } = {}) {
  mensaje = mensaje.trim();
  if (!mensaje || pensando.value) return;
  if (!porVoz) terminarVoz();
  else if (boton) { descartar(); callar(); }
  aviso.value = '';
  texto.value = '';
  if (!boton) escribiendo.value = !porVoz;
  sentir();
  if (CALLATE.test(mensaje)) { terminarVoz(); return; }
  const anterior = [...mensajes.value].reverse().find((m) => !m.mia && !m.error);
  agregar({ mia: true, texto: leido || mensaje });
  if (anterior && REPITE.test(mensaje)) {
    agregar({ mia: false, texto: anterior.texto, lista: anterior.lista, opciones: anterior.opciones, ir: anterior.ir, socio: anterior.socio });
    if (porVoz) responderHablando(paraLeer(anterior));
    return;
  }
  pensando.value = true;
  try {
    // Llenar formularios se resuelve aquí mismo: esos datos no salen del dispositivo. Si el servidor espera una respuesta, es para él.
    const opcion = boton || llenando || formulario.guiando() ? undefined : elegida(mensaje, anterior);
    const llenado = opcion || mensaje.startsWith('/') || (pendiente?.falta && !boton) || (sinConsultas() && !llenando && !formulario.guiando()) ? null : await formulario.atender(mensaje);
    if (llenado) {
      if (!llenando) avisarConsulta();
      pendiente = undefined;
      llenando = true;
      const { leer, ...r } = llenado;
      agregar({ mia: false, ...r });
      pensando.value = false;
      sentir(r.gesto);
      if (porVoz && montado) responderHablando(leer, r.gesto);
      return;
    }
    const sigue = boton || opcion ? undefined : pendiente;
    const r = await enviarMensaje(opcion ?? mensaje, porVoz, sigue, contexto);
    if (!sigue) contarConsulta();
    llenando = false;
    pendiente = r.pendiente;
    contexto = r.contexto ?? contexto;
    r.texto = r.texto.replace(/\b(\d\d) (\d{4}) (\d{4})\b/g, '$1\u00a0$2\u00a0$3'); // un teléfono no se parte en dos renglones
    const id = agregar({ mia: false, ...r });
    pensando.value = false;
    sentir(r.gesto);
    enVentana.value = !r.accion && Boolean(ventanaAbierta());
    if (r.accion) {
      // El servidor conserva un solo borrador: los anteriores ya no se pueden confirmar.
      for (const b of mensajes.value) if (b.accion && b.id !== id) b.cerrada ??= 'cancelada';
      porConfirmar.value = { accion: r.accion, burbuja: id };
      conversando.value = false; // confirmar siempre es con un toque, nunca de palabra
    }
    if (porVoz && montado) responderHablando(paraLeer(r), r.gesto);
    if (r.ir?.directo) irA(r.ir.ruta);
  } catch (e) {
    const aviso403 = textoSeguro(e, tx('No se pudo responder. Inténtalo de nuevo.', "Couldn't answer. Try again."));
    agregar({ mia: false, error: true, texto: aviso403 });
    sentir('triste');
    if (porVoz) { conversando.value = false; hablar(aviso403, undefined, 'triste'); }
    // Lo apagaron mientras el panel estaba abierto: se vuelve a leer y el acceso desaparece.
    if (e instanceof ErrorPeticionApi && e.status === 403) void cargarAsistente();
  } finally {
    pensando.value = false;
    void alFinal();
  }
}
let montado = true;
function responderHablando(t: string, g?: GestoFito) {
  // Si se despidió, Fito contesta y deja de escuchar.
  const seguir = () => { if (g === 'adios') conversando.value = false; else if (conversando.value && montado) escuchar(); };
  if (!hablar(t, seguir, g)) conversando.value = false; // sin voz en el equipo o en silencio: queda escrito
}

/* ── Guía ── */
const destino = (ruta: string) => {
  const rol = asistente.estado?.rol;
  const r = router.resolve(`/${rol === 'MEMBER' ? 'Member' : rol}/${ruta}`);
  return r.matched.length && r.name !== 'not-found' ? r : null;
};
const camino = () => router.currentRoute?.value?.path ?? window.location.pathname;
/** En el celular el chat completo tapa la pantalla: Fito se hace pequeño y la conversación sigue. */
/** Hay un modal que llenar: Fito se pone encima para no quedar tapado. */
const enVentana = ref(false);
let achicado = false;
function aLaVista() {
  enVentana.value = Boolean(ventanaAbierta());
  if (props.mini) return;
  const celular = Boolean(window.matchMedia?.('(max-width: 640px)').matches);
  // En computadora el chat también tapa campos: se achica una vez por formulario; si lo agrandan, así se queda.
  if (!celular && !enVentana.value && achicado) return;
  achicado = true;
  emit('modo', 'mini', false);
}
const formulario = useLlenarFormulario({
  existe: (ruta) => destino(ruta) !== null,
  estaEn: (ruta) => camino().endsWith(`/${ruta}`),
  ir: (ruta) => { achicado = false; const r = destino(ruta); if (r) void router.push(r.fullPath); aLaVista(); },
  aLaVista,
  camino,
});
/** Lo último lo contestó el llenado: sus opciones se resuelven aquí, no en el servidor. */
let llenando = false;
/** Venía escribiendo: en pequeño también tiene dónde escribir. */
const escribiendo = ref(false);
const formularioAbierto = formulario.hayFormulario();
function irA(ruta: string) {
  const r = destino(ruta);
  if (!r) return;
  void router.push(r.fullPath);
  if (props.mini || !window.matchMedia?.('(max-width: 640px)').matches) return;
  // En el celular el chat tapa la pantalla: si van platicando, Fito se hace pequeño y sigue ahí.
  if (conversando.value || hablando.value) emit('modo', 'mini', false);
  else emit('cerrar');
}

const puedeIr = (ruta: string) => destino(ruta) !== null;

/* ── En pequeño ── */
const ultima = computed(() => [...mensajes.value].reverse().find((m) => !m.mia) ?? null);
const dicho = computed(() => [...mensajes.value].reverse().find((m) => m.mia)?.texto ?? '');
const sinMicrofono = computed(() => !conVoz.value || !vozDisponible() || Boolean(aviso.value));
const tocarOpcion = (mensaje: string, leido: string) => enviar(mensaje, { boton: true, dicho: leido, porVoz: props.mini && conVoz.value });
function revisar() {
  enVentana.value = false;
  const m = ultima.value;
  if (m?.accion) porConfirmar.value = { accion: m.accion, burbuja: m.id };
}
watch(() => props.mini, async (mini) => {
  if (mini) return;
  await alFinal();
  panel.value?.focus();
});

const cerrarBurbuja = (id: number, como: 'hecha' | 'cancelada') => {
  const b = mensajes.value.find((m) => m.id === id);
  if (b) b.cerrada = como;
};
function alConfirmar(resultado: string) {
  if (porConfirmar.value) cerrarBurbuja(porConfirmar.value.burbuja, 'hecha');
  porConfirmar.value = null;
  agregar({ mia: false, texto: resultado });
  sentir('feliz');
}
function descartarAccion(accion: AccionAsistente, burbuja: number) {
  cerrarBurbuja(burbuja, 'cancelada');
  porConfirmar.value = null;
  void cancelarAccion(accion.id).catch(() => undefined); // si falla, caduca sola en minutos
}

/** Listas de puras cifras (resumen del día) se ven como tablero, no como renglones. */
const esTablero = (l: RespuestaAsistente['lista']) => (l?.length ?? 0) > 1 && l!.every((x) => /^[$\d.,%]+$/.test(x.detalle ?? ''));

const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !porConfirmar.value && !document.querySelector('.ff-ui-dialogo')) emit('cerrar'); };
onMounted(() => {
  document.addEventListener('keydown', tecla);
  panel.value?.focus();
  if (props.mini && conVoz.value && vozDisponible()) tocarMicrofono(); // tocar a Fito ya es querer hablarle
});
onUnmounted(() => {
  montado = false;
  window.clearTimeout(calma);
  document.removeEventListener('keydown', tecla);
});
</script>

<template>
  <div class="asis-raiz" @keydown.esc.stop="!porConfirmar && emit('cerrar')">
  <AsistenteMini
    v-if="props.mini"
    :animo="animo" :gesto="gesto" :estado="estadoVoz" :oido="oido" :aviso="aviso" :dicho="dicho" :respuesta="ultima"
    :class="{ 'es-guia': enVentana }" :escribir="sinMicrofono || escribiendo" :con-altavoz="conVoz && hablaDisponible()" :silencio="silencio" :puede-ir="puedeIr"
    @tocar="tocarMicrofono" @cerrar="emit('cerrar')" @ampliar="emit('modo', 'panel', true)" @silencio="cambiarSilencio"
    @decir="tocarOpcion" @enviar="enviar($event)" @ir="irA" @revisar="revisar"
  />
  <aside v-else ref="panel" class="asis" :class="{ 'es-guia': enVentana }" role="dialog" :aria-label="tx('Asistente Fito', 'Fito assistant')" tabindex="-1">
    <header class="asis-cabeza">
      <span v-if="mensajes.length && !conversando" class="asis-cara"><AsistenteMascota :animo="animo" :gesto="gesto" busto /></span>
      <div class="asis-nombre">
        <h2>Fito</h2>
        <p role="status">{{ estadoVoz }}</p>
      </div>
      <button
        v-if="conVoz && hablaDisponible()"
        type="button"
        class="asis-icono"
        :aria-pressed="!silencio"
        :aria-label="silencio ? tx('Activar la voz de Fito', 'Turn on the voice of Fito') : tx('Silenciar a Fito', 'Mute Fito')"
        :title="silencio ? tx('Activar la voz', 'Turn voice on') : tx('Silenciar', 'Mute')"
        @click="cambiarSilencio"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" /><path v-if="silencio" d="m16 9.5 5 5m0-5-5 5" /><path v-else d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /></svg>
      </button>
      <button type="button" class="asis-icono" :aria-label="tx('Usar a Fito en pequeño', 'Use small Fito')" :title="tx('Fito pequeño', 'Small Fito')" @click="emit('modo', 'mini', true)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6" /></svg>
      </button>
      <button type="button" class="asis-icono" :aria-label="tx('Cerrar asistente', 'Close assistant')" @click="emit('cerrar')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </header>

    <div ref="lista" class="asis-charla" role="log" aria-live="polite" :aria-busy="pensando">
      <div v-if="!mensajes.length" class="asis-inicio">
        <div v-if="!conversando" class="asis-mascota"><AsistenteMascota :animo="animo" gesto="saluda" /></div>
        <h3>{{ tx('¡Hola! Soy Fito', "Hi! I'm Fito") }}</h3>
        <p>{{ conVoz ? tx('Háblame o escríbeme. Te respondo, te guío y preparo lo que necesites.', "Talk or type to me. I'll answer, guide you and prepare what you need.") : tx('Escríbeme. Te respondo, te guío y preparo lo que necesites.', "Type to me. I'll answer, guide you and prepare what you need.") }}</p>
        <div v-if="props.avisos.length" class="asis-avisos">
          <button v-for="a in props.avisos" :key="a.texto" type="button" @click="enviar(a.mensaje, { boton: true, dicho: a.texto })">
            {{ a.texto }}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
          </button>
        </div>
        <div class="asis-opciones">
          <button v-for="s in sugerencias" :key="s.texto" type="button" @click="enviar(s.mensaje, { boton: true, dicho: s.texto })">{{ s.texto }}</button>
        </div>
      </div>

      <article v-for="m in mensajes" :key="m.id" class="asis-turno" :class="{ 'es-mio': m.mia, 'es-error': m.error }">
        <p>{{ m.texto }}</p>
        <dl v-if="esTablero(m.lista)" class="asis-tablero">
          <div v-for="(l, i) in m.lista" :key="i"><dd>{{ l.detalle }}</dd><dt>{{ l.titulo }}</dt></div>
        </dl>
        <ul v-else-if="m.lista?.length" class="asis-lista">
          <li v-for="(l, i) in m.lista" :key="i">
            <component :is="l.mensaje ? 'button' : 'div'" :type="l.mensaje ? 'button' : undefined" :disabled="l.mensaje ? pensando : undefined" @click="l.mensaje && enviar(l.mensaje, { boton: true, dicho: l.titulo })"><strong>{{ l.titulo }}</strong><small v-if="l.detalle">{{ l.detalle }}</small></component>
          </li>
        </ul>
        <AsistenteContacto v-if="m.socio" :socio="m.socio" :puede-ir="puedeIr" @ir="irA" />
        <div v-if="m.opciones?.length" class="asis-opciones">
          <button v-for="o in m.opciones" :key="o.mensaje" type="button" :disabled="pensando" @click="enviar(o.mensaje, { boton: true, dicho: o.texto })">{{ o.texto }}</button>
        </div>
        <FfButton v-if="m.ir && destino(m.ir.ruta)" class="asis-ir" tamano="sm" variante="secundario" @click="irA(m.ir.ruta)">
          {{ tx(`Ir a ${m.ir.texto}`, `Go to ${m.ir.texto}`) }}
          <template #icono-fin><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12.5 6l6 6-6 6" /></svg></template>
        </FfButton>
        <div v-if="m.accion" class="asis-accion">
          <div><strong>{{ m.accion.titulo }}</strong><small>{{ m.accion.resumen }}</small></div>
          <span v-if="m.cerrada" class="asis-cerrada">{{ m.cerrada === 'hecha' ? tx('Confirmado', 'Confirmed') : tx('Sin cambios', 'No changes made') }}</span>
          <FfButton v-else tamano="sm" @click="porConfirmar = { accion: m.accion, burbuja: m.id }">{{ tx('Revisar', 'Review') }}</FfButton>
        </div>
      </article>
      <p v-if="pensando" class="asis-pensando" :aria-label="tx('Pensando', 'Thinking')"><i></i><i></i><i></i></p>
    </div>

    <!-- Conversación por voz -->
    <div v-if="conversando" class="asis-voz">
      <button type="button" class="asis-voz-mascota" :aria-label="escuchando ? tx('Ya terminé de hablar', 'Done talking') : tx('Interrumpir y hablar', 'Interrupt and talk')" @click="tocarMicrofono">
        <AsistenteMascota :animo="animo" :gesto="gesto" />
      </button>
      <p class="asis-oido">{{ escuchando ? oido || tx('Dime…', 'Go ahead…') : hablando ? tx('Tócame si quieres interrumpir', 'Tap me to interrupt') : '' }}</p>
      <FfButton variante="secundario" tamano="sm" @click="terminarVoz">{{ tx('Terminar', 'End') }}</FfButton>
    </div>

    <form v-else class="asis-pie" @submit.prevent="enviar()">
      <p v-if="aviso" class="asis-nota" role="status">{{ aviso }}</p>
      <div class="asis-escribir">
        <FfField v-model="texto" :aria-label="tx('Mensaje', 'Message')" :placeholder="tx('Escríbele a Fito', 'Message Fito')" :maxlength="400" autocomplete="off" />
        <button v-if="texto.trim() || !conVoz" type="submit" class="asis-redondo" :disabled="pensando || !texto.trim()" :aria-label="tx('Enviar', 'Send')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11.5l6-6 6 6" /></svg>
        </button>
        <button v-else type="button" class="asis-redondo" :class="{ 'sin-voz': !vozDisponible() }" :disabled="pensando" :aria-label="tx('Hablar con Fito', 'Talk to Fito')" @click="tocarMicrofono">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>
        </button>
      </div>
      <p class="asis-legal">{{ tx('Nada cambia sin que lo confirmes.', 'Nothing changes until you confirm it.') }}</p>
    </form>

  </aside>

    <AsistenteConfirmar
      v-if="porConfirmar"
      :key="porConfirmar.accion.id"
      :accion="porConfirmar.accion"
      @hecho="alConfirmar"
      @cerrar="porConfirmar = null"
      @descartar="descartarAccion(porConfirmar.accion, porConfirmar.burbuja)"
    />
  </div>
</template>

<style scoped>
.asis.es-guia { z-index: var(--ff-z-guia); }
.asis {
  position: fixed; right: 24px; bottom: 24px; z-index: var(--ff-z-panel); isolation: isolate; display: flex; flex-direction: column; width: 404px; height: min(690px, calc(100dvh - 48px)); overflow: hidden;
  border: 1px solid var(--ui-border-strong); border-radius: 26px; color: var(--ui-text); font-family: var(--ff-font-body); outline: none; box-shadow: 0 34px 80px -18px rgba(0, 0, 0, .72);
  background: radial-gradient(120% 46% at 50% 0, color-mix(in srgb, var(--ui-primary) 20%, transparent), transparent), var(--ui-surface);
}
.asis svg:not(.fito) { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.asis button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.asis-cabeza { display: flex; align-items: center; gap: 6px; padding: 14px 12px 10px 20px; }
.asis-cara { flex: none; width: 54px; margin: -6px 8px -6px -6px; }
.asis-nombre { flex: 1; min-width: 0; }
.asis-nombre h2 { margin: 0; color: var(--ui-title); font: 600 1.2rem/1.2 var(--ff-font-heading); letter-spacing: 0; text-transform: none; }
.asis-nombre p { margin: 2px 0 0; color: var(--ui-label); font-size: .84rem; }
.asis-icono { flex: none; display: grid; place-items: center; width: 42px; height: 42px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--ui-label); cursor: pointer; }
.asis-icono:hover { background: color-mix(in srgb, var(--ui-text) 10%, transparent); color: var(--ui-title); }

.asis-charla { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 20px; padding: 10px 20px 18px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--ui-text) 26%, transparent) transparent; }
.asis-charla { -webkit-mask-image: linear-gradient(transparent, #000 14px calc(100% - 18px), transparent); mask-image: linear-gradient(transparent, #000 14px calc(100% - 18px), transparent); }
.asis-inicio { display: flex; flex-direction: column; align-items: center; margin: auto 0; text-align: center; }
.asis-mascota { width: 176px; margin-bottom: 10px; }
.asis-inicio h3 { margin: 0; color: var(--ui-title); font: 600 1.6rem/1.2 var(--ff-font-heading); letter-spacing: 0; text-transform: none; }
.asis-inicio > p { max-width: 30ch; margin: 7px 0 20px; color: var(--ui-label); font-size: .95rem; line-height: 1.5; }
.asis-inicio .asis-opciones { justify-content: center; }
.asis-avisos { display: grid; width: 100%; margin-bottom: 16px; overflow: hidden; border-radius: 16px; background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.asis-avisos button { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 46px; padding: 10px 12px 10px 16px; border: 0; background: transparent; color: var(--ui-title); font: 600 .91rem/1.35 var(--ff-font-body); text-align: left; cursor: pointer; }
.asis-avisos button + button { border-top: 1px solid var(--ui-border); }
.asis-avisos button:hover { background: color-mix(in srgb, var(--ui-text) 7%, transparent); }
.asis-avisos svg:not(.fito) { flex: none; width: 17px; height: 17px; color: var(--ui-label); }
.asis-opciones { display: flex; flex-wrap: wrap; gap: 8px; }
.asis-opciones button { min-height: 38px; padding: 7px 15px; border: 1px solid var(--ui-border-strong); border-radius: 99px; background: transparent; color: var(--ui-text); font: 500 .87rem/1.3 var(--ff-font-body); text-align: left; cursor: pointer; }
.asis-opciones button:hover:not(:disabled) { background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: var(--ui-title); }

.asis-turno { display: grid; justify-items: start; gap: 12px; font-size: .97rem; line-height: 1.55; overflow-wrap: anywhere; animation: asis-entra .26s ease both; }
.asis-turno > p { margin: 0; white-space: pre-line; }
.asis-turno.es-mio { align-self: flex-end; max-width: 84%; padding: 9px 15px; border-radius: 20px 20px 6px; background: color-mix(in srgb, var(--ui-primary) 26%, var(--ui-surface-2)); color: var(--ui-title); }
.asis-turno.es-error > p { color: var(--ui-danger); }
.asis-tablero { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; width: 100%; margin: 0; }
.asis-tablero > div { padding: 12px 14px; border-radius: 16px; background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.asis-tablero > div:last-child:nth-child(odd) { grid-column: 1 / -1; }
.asis-tablero dd { margin: 0; color: var(--ui-title); font: 600 1.55rem/1.15 var(--ff-font-heading); }
.asis-tablero dt { margin-top: 3px; color: var(--ui-label); font-size: .84rem; font-weight: 400; line-height: 1.35; }
.asis-lista { width: 100%; margin: 0; padding: 4px 16px; border-radius: 16px; background: color-mix(in srgb, var(--ui-text) 6%, transparent); list-style: none; }
.asis-lista li > * { display: flex; align-items: baseline; justify-content: space-between; gap: 4px 14px; width: 100%; padding: 10px 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; }
.asis-lista li > button { min-height: 44px; align-items: center; cursor: pointer; }
.asis-lista li > button:hover strong { color: var(--ui-accent); }
.asis-lista li + li { border-top: 1px solid var(--ui-border); }
.asis-lista strong { color: var(--ui-title); font-size: .92rem; font-weight: 600; }
.asis-lista small { flex: none; max-width: 62%; color: var(--ui-label); font-size: .86rem; text-align: right; }
.asis-accion { display: flex; align-items: center; justify-content: space-between; gap: 14px; width: 100%; padding: 13px 14px 13px 16px; border-radius: 16px; background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.asis-accion strong { display: block; color: var(--ui-title); font-size: .94rem; }
.asis-accion small { display: block; margin-top: 2px; color: var(--ui-label); font-size: .85rem; line-height: 1.4; }
.asis-cerrada { flex: none; color: var(--ui-label); font-size: .84rem; font-weight: 600; }
.asis-pensando { display: flex; gap: 6px; margin: 0; padding: 6px 0; }
.asis-pensando i { width: 8px; height: 8px; border-radius: 50%; background: var(--ui-accent); animation: asis-punto 1.1s ease-in-out infinite; }
.asis-pensando i:nth-child(2) { animation-delay: .16s; }
.asis-pensando i:nth-child(3) { animation-delay: .32s; }

.asis-pie { padding: 8px 16px 14px; }
.asis-escribir { display: flex; align-items: center; gap: 10px; }
.asis-escribir > .ff-ui-field { flex: 1; min-width: 0; }
.asis-escribir :deep(.ff-ui-field__box) { min-height: 48px; padding: 0 18px; border-radius: 99px; }
.asis-redondo { flex: none; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: var(--ui-primary); color: var(--ui-on-primary); cursor: pointer; transition: transform .16s ease; }
.asis-redondo:hover:not(:disabled) { transform: scale(1.06); }
.asis-redondo:disabled { opacity: .45; cursor: not-allowed; }
.asis-redondo.sin-voz { opacity: .55; }
.asis-nota { margin: 0 4px 10px; color: var(--ui-title); font-size: .87rem; line-height: 1.4; }
.asis-legal { margin: 9px 0 0; color: var(--ui-label); font-size: .77rem; line-height: 1.35; text-align: center; }

.asis-voz { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 6px 24px 22px; }
.asis-voz::before { content: ''; position: absolute; inset: -30px 0 0; z-index: -1; background: radial-gradient(58% 62% at 50% 46%, color-mix(in srgb, var(--ui-primary) 34%, transparent), transparent); pointer-events: none; }
.asis-voz-mascota { width: 164px; padding: 0; border: 0; border-radius: 40px; background: transparent; cursor: pointer; }
.asis-oido { display: -webkit-box; min-height: 1.45em; max-width: 34ch; margin: 0 0 4px; overflow: hidden; color: var(--ui-title); font-size: 1.02rem; font-weight: 500; line-height: 1.45; text-align: center; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }

@keyframes asis-entra { from { transform: translateY(8px); opacity: 0; } }
@keyframes asis-punto { 0%, 100% { transform: translateY(0); opacity: .4; } 40% { transform: translateY(-5px); opacity: 1; } }
@media (max-width: 640px) {
  .asis { inset: 0; width: 100%; height: 100dvh; padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px); border: 0; border-radius: 0; }
}
@media (prefers-reduced-motion: reduce) { .asis-turno, .asis-pensando i { animation: none; } }
</style>
