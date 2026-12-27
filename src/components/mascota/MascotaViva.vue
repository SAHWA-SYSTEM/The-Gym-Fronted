<script setup lang="ts">
/**
 * Mascota de la racha en 3D: se gira con el dedo, saluda, juega y abraza. Con `completa` añade ropa, entorno y crecimiento.
 * three se descarga solo aquí. Sin WebGL (o si falla) se muestra el dibujo de siempre, FitnessPet.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import FitnessPet from '@/components/FitnessPet.vue';
import { tx } from '@/composables/useUiLang';
import { ESCENARIOS, especieDe, ETAPAS, etapaVisible, guardarGustos, indiceEtapa, leerGustos, ROPA, nombreEtapa, ropaGanada, type Apariencia, type Espacio, type Genero, type GustosMascota, type Prenda } from './catalogo';
import { crearEscena, hayWebGL, type EscenaMascota } from './escena';
import MascotaFoto from './MascotaFoto.vue';
import TiraDeslizable from './TiraDeslizable.vue';
import { sonar, sonarHuevo, type Gesto } from './sonidos';

const props = withDefaults(defineProps<{
  nombre?: string; nivel?: string; racha?: number; tipo?: string; /** Hembra o macho, según el sexo del socio. */ genero?: Genero; activoHoy?: boolean;
  /** Mejor racha: lo ganado no se pierde si la racha se corta. */
  record?: number;
  /** Identifica a la persona para guardar su ropa en este dispositivo. */
  cuenta?: string | number;
  completa?: boolean;
  /** Vista del personal: sin botones ni sonido. */
  soloVer?: boolean;
  /** Ropa, escenario y etapa guardados en el servidor; sin ellos se usa lo guardado en este dispositivo. */
  apariencia?: Apariencia | null;
}>(), { apariencia: null, nombre: 'Compi', nivel: '', racha: 0, tipo: 'perro', genero: '', activoHoy: true, record: 0, cuenta: '', completa: false, soloVer: false });

const emit = defineEmits<{ apariencia: [a: Apariencia] }>();

const host = ref<HTMLDivElement | null>(null);
const estado = ref<'cargando' | '3d' | 'dibujo'>(hayWebGL() ? 'cargando' : 'dibujo');
const inicial = (): GustosMascota => {
  const local = props.soloVer ? { ropa: {}, escenario: 'estrellas', etapa: null, sonido: false } : leerGustos(props.cuenta), a = props.apariencia;
  return a ? { ...a, ropa: { ...a.ropa }, sonido: local.sonido } : local;
};
const gustos = ref(inicial());
const etapa = computed(() => indiceEtapa(props.racha));
const animo = computed(() => (props.racha > 0 && !props.activoHoy ? 'triste' as const : 'feliz' as const));
const ganados = computed(() => Math.max(props.racha, props.record));
const ropa = computed(() => ropaGanada(gustos.value.ropa, ganados.value));
const fondo = computed(() => ESCENARIOS.find((e) => e.id === gustos.value.escenario && ganados.value >= e.dias) ?? ESCENARIOS[0]!);
const escenario = computed(() => fondo.value.id);
/** Etapa que se ve: la que se está probando, la elegida o la que le toca por su racha. */
const prueba = ref<number | null>(null);
const elegida = computed(() => etapaVisible(ganados.value, gustos.value));
const mostrada = computed(() => prueba.value ?? (gustos.value.etapa === null ? etapa.value : elegida.value));
const siguiente = computed(() => ETAPAS[etapa.value + 1]);

let escena: EscenaMascota | null = null, fuera = false, frase = 0;
const dicho = ref('');
const saludoBase = computed(() => {
  if (!props.racha) return tx('Ven a entrenar y saldré del cascarón', 'Come train and I will hatch');
  return props.activoHoy ? tx('¡Hoy ya cuenta!', 'Today already counts!') : tx('Te extraño, ¿entrenamos hoy?', 'I miss you, shall we train today?');
});
const globo = computed(() => dicho.value || saludoBase.value);

const color = (v: string, d: string) => {
  // El tema puede usar color-mix(); se resuelve a rgb antes de dárselo a three.
  const e = document.createElement('span'); e.style.color = `var(${v}, ${d})`; host.value!.appendChild(e);
  const k = document.createElement('canvas').getContext('2d'); if (!k) return d;
  k.fillStyle = getComputedStyle(e).color; e.remove(); k.fillRect(0, 0, 1, 1); const [r, g, b] = k.getImageData(0, 0, 1, 1).data; return `rgb(${r},${g},${b})`;
};
onMounted(async () => {
  if (estado.value !== 'cargando' || !host.value) return;
  try {
    const n = navigator as Navigator & { deviceMemory?: number };
    const e = await crearEscena(host.value, {
      tipo: props.tipo, genero: props.genero, etapa: mostrada.value, ropa: ropa.value, escenario: escenario.value, animo: animo.value,
      acento: color('--ui-accent', '#ffb27a'), primario: color('--ui-primary', '#e04a6d'),
      ligero: innerWidth < 768 || (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4, quieto: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    if (fuera) return e.destruir();
    escena = e; estado.value = '3d';
    // Los datos del socio pueden llegar mientras se descargaba el 3D.
    e.poner({ tipo: props.tipo, genero: props.genero, etapa: mostrada.value, animo: animo.value, ropa: ropa.value, escenario: escenario.value });
    host.value.querySelector('canvas')?.addEventListener('webglcontextlost', () => { if (!fuera) { escena?.destruir(); escena = null; estado.value = 'dibujo'; } });
  } catch (e) { console.warn('Mascota 3D no disponible:', e); host.value?.querySelector('canvas')?.remove(); estado.value = 'dibujo'; }
});
onBeforeUnmount(() => { fuera = true; clearTimeout(frase); escena?.destruir(); escena = null; });
watch([() => props.tipo, () => props.genero, mostrada, animo], () => escena?.poner({ tipo: props.tipo, genero: props.genero, etapa: mostrada.value, animo: animo.value }));
watch(ropa, (r) => escena?.poner({ ropa: r })); watch(escenario, (e) => escena?.poner({ escenario: e }));
watch(() => [props.cuenta, props.apariencia], () => { gustos.value = inicial(); });
const guardar = () => guardarGustos(props.cuenta, gustos.value);
const guardarAspecto = () => { guardar(); const { ropa: r, escenario: e, etapa: n } = gustos.value; emit('apariencia', { ropa: { ...r }, escenario: e, etapa: n }); };

const FRASES: Record<Gesto, Array<[string, string]>> = {
  saludar: [['¡Hola! Qué gusto verte', 'Hi! So good to see you'], ['¡Hey! ¿Listo para entrenar?', 'Hey! Ready to train?']],
  jugar: [['¡Otra vez, otra vez!', 'Again, again!'], ['¡Mira qué alto salto!', 'Look how high I jump!']],
  abrazar: [['Gracias por no rendirte', 'Thanks for not giving up'], ['Juntos llegamos más lejos', 'Together we go further']],
  tocar: [['¡Jiji, cosquillas!', 'Hehe, that tickles!'], ['Más cariñitos, por favor', 'More cuddles, please']],
};
const decir = (t: string) => { dicho.value = t; clearTimeout(frase); frase = window.setTimeout(() => { dicho.value = ''; }, 3800); };
const hacer = (g: Gesto) => {
  escena?.gesto(g);
  const vivo = mostrada.value;
  if (vivo) decir(tx(...FRASES[g][Math.floor(Math.random() * 2)]!)); else decir(tx('¡Algo se mueve aquí dentro!', 'Something is moving in here!'));
  if (gustos.value.sonido) { if (vivo) sonar(especieDe(props.tipo), g, Math.max(0, 1 - (vivo - 1) / 3), props.genero); else sonarHuevo(); }
};
let toqueX = 0;
const alSoltar = (e: PointerEvent) => { if (!props.soloVer && Math.abs(e.clientX - toqueX) < 8) hacer('tocar'); };
const cambiarSonido = () => { gustos.value.sonido = !gustos.value.sonido; guardar(); if (gustos.value.sonido) hacer('saludar'); };
const poner = (p: Prenda) => {
  if (ganados.value < p.dias) return decir(tx(`Se gana con ${p.dias} días de racha`, `Earned with a ${p.dias}-day streak`));
  gustos.value.ropa = { ...gustos.value.ropa, [p.espacio]: gustos.value.ropa[p.espacio] === p.id ? undefined : p.id }; guardarAspecto();
};
const irA = (id: string, dias: number) => { if (ganados.value < dias) return decir(tx(`Se gana con ${dias} días de racha`, `Earned with a ${dias}-day streak`)); gustos.value.escenario = id; guardarAspecto(); };
/** Tocar una etapa ganada la deja puesta; una que falta se ve solo como prueba. */
const verEtapa = (i: number) => {
  const falta = ETAPAS[i]!;
  if (ganados.value < falta.dias) { prueba.value = i; return decir(tx(`Así se verá a los ${falta.dias} días`, `This is how it will look at ${falta.dias} days`)); }
  prueba.value = null; gustos.value.etapa = i === etapa.value ? null : i; guardarAspecto();
};
const ESPACIOS: Array<{ id: Espacio | ''; t: [string, string] }> = [
  { id: '', t: ['Todo', 'All'] }, { id: 'cabeza', t: ['Cabeza', 'Head'] }, { id: 'cara', t: ['Cara', 'Face'] }, { id: 'cuello', t: ['Cuello', 'Neck'] },
  { id: 'cuerpo', t: ['Cuerpo', 'Body'] }, { id: 'manos', t: ['Manos', 'Hands'] }, { id: 'espalda', t: ['Espalda', 'Back'] },
];
const espacio = ref<Espacio | ''>('');
const prendas = computed(() => ROPA.filter((p) => !espacio.value || p.espacio === espacio.value));
const nPuestas = computed(() => Object.keys(ropa.value).length);
const logrado = (l: ReadonlyArray<{ dias: number }>) => { const n = l.filter((x) => ganados.value >= x.dias).length; return tx(`${n} de ${l.length}`, `${n} of ${l.length}`); };
const quitarTodo = () => { gustos.value.ropa = {}; guardarAspecto(); };
const ACCIONES: Array<{ g: Gesto; t: [string, string]; d: string }> = [
  { g: 'saludar', t: ['Saludar', 'Greet'], d: 'M7 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V10m0-4a1.5 1.5 0 0 1 3 0v5m0-2.500a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2-3.500a1.5 1.5 0 0 1 2.5-1.500L7 13' },
  { g: 'jugar', t: ['Jugar', 'Play'], d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.5 6c3 2.5 3 9.5 0 12M18.5 6c-3 2.5-3 9.5 0 12' },
  { g: 'abrazar', t: ['Abrazar', 'Hug'], d: 'M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2 4.3 4.3 0 0 1 8 2c0 6-8 11-8 11z' },
];
</script>

<template>
  <FitnessPet v-if="estado === 'dibujo'" :nombre="nombre" :nivel="nivel" :tipo="tipo" :genero="genero" :racha="racha" :activo-hoy="activoHoy" />
  <section v-else class="mv-caja" :class="{ completa }" :aria-label="tx(`Tu compañero ${nombre}`, `Your companion ${nombre}`)">
    <div class="mv"><div class="mv-col">
    <div class="mv-escena" :style="fondo.cielo ? { background: `linear-gradient(${fondo.cielo[0]}, ${fondo.cielo[1]})` } : undefined">
      <p v-if="!soloVer" class="mv-globo" role="status">{{ globo }}</p>
      <button v-if="!soloVer" type="button" class="mv-sonido" role="switch" :aria-checked="gustos.sonido" :aria-label="tx('Sonido de la mascota', 'Pet sound')" @click="cambiarSonido">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.5 9.500z" /><path v-if="gustos.sonido" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" /><path v-else d="m16 9.5 5 5M21 9.500l-5 5" /></svg>
      </button>
      <div ref="host" class="mv-lienzo" @pointerdown="toqueX = $event.clientX" @pointerup="alSoltar"></div>
      <span v-if="estado === 'cargando'" class="mv-carga" aria-hidden="true"></span>
    </div>
    <div class="mv-nombre">
      <strong>{{ nombre }}</strong>
      <span v-if="prueba === null">{{ tx(...nombreEtapa(mostrada, genero)) }}, {{ tx('etapa', 'stage') }} {{ mostrada + 1 }} {{ tx('de', 'of') }} {{ ETAPAS.length }}</span>
      <span v-else class="mv-prueba">{{ tx(`Vista previa: se gana con ${ETAPAS[prueba]!.dias} días`, `Preview: earned at ${ETAPAS[prueba]!.dias} days`) }} <button type="button" @click="prueba = null">{{ tx('Volver a la mía', 'Back to mine') }}</button></span>
    </div>
    <div v-if="!soloVer" class="mv-acciones">
      <button v-for="a in ACCIONES" :key="a.g" type="button" @click="hacer(a.g)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="a.d" /></svg>{{ tx(...a.t) }}</button>
    </div>

    </div>
    <div v-if="completa" class="mv-col">
      <TiraDeslizable class="mv-crece" :titulo="tx('Crece con tu racha', 'Grows with your streak')">
        <template #filtros><p>{{ siguiente ? tx(`Faltan ${siguiente.dias - racha} días para la etapa ${nombreEtapa(etapa + 1, genero)[0]}.`, `${siguiente.dias - racha} days until the ${siguiente.nombre[1]} stage.`) : tx('Llegó a su etapa más alta.', 'It reached its highest stage.') }}</p></template>
            <button v-for="(e, i) in ETAPAS" :key="e.id" type="button" :class="{ hoy: i === mostrada }" :aria-pressed="i === mostrada" @click="verEtapa(i)">
              <MascotaFoto comparar :tipo="tipo" :genero="genero" :etapa="i" :ropa="i === mostrada ? ropa : undefined" :class="{ lejos: ganados < e.dias && i !== prueba }" />
              <b>{{ tx(...nombreEtapa(i, genero)) }}</b>
              <small v-if="ganados < e.dias"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>{{ e.dias }} {{ e.dias === 1 ? tx('día', 'day') : tx('días', 'days') }}</small>
              <small v-else>{{ i === mostrada ? tx('En uso', 'In use') : tx('Usar esta', 'Use this') }}</small>
            </button>
      </TiraDeslizable>
      <TiraDeslizable class="mv-ropa" :titulo="tx('Ropa', 'Clothes')" :detalle="logrado(prendas)" :clave="espacio">
        <template #accion><button v-if="nPuestas" type="button" class="mv-quitar" @click="quitarTodo">{{ tx('Quitar todo', 'Remove all') }}</button></template>
        <template #filtros>
        <div class="mv-opciones" role="group" :aria-label="tx('Tipo de prenda', 'Type of clothing')">
          <button v-for="x in ESPACIOS" :key="x.id" type="button" :aria-pressed="espacio === x.id" :class="{ puesta: espacio === x.id }" @click="espacio = x.id">{{ tx(...x.t) }}</button>
        </div>
        <p v-if="!mostrada" class="mv-nota">{{ tx('El huevo no usa ropa: elige una etapa donde ya haya nacido.', 'The egg wears no clothes: pick a stage where it has hatched.') }}</p>
        </template>
          <button v-for="p in prendas" :key="p.id" type="button" :aria-pressed="ropa[p.espacio] === p.id" class="mv-tira" :class="{ puesta: ropa[p.espacio] === p.id, cerrada: ganados < p.dias }" @click="poner(p)">
            <MascotaFoto :prenda="p.id" :oculta="ganados < p.dias" />{{ tx(...p.nombre) }}<small v-if="ganados < p.dias"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>{{ p.dias }} {{ tx('días', 'days') }}</small>
          </button>
      </TiraDeslizable>
      <TiraDeslizable class="mv-ropa mv-escenas" :titulo="tx('Escenario', 'Scene')" :detalle="logrado(ESCENARIOS)">
          <button v-for="e in ESCENARIOS" :key="e.id" type="button" :aria-pressed="escenario === e.id" class="mv-tira escena" :class="{ puesta: escenario === e.id, cerrada: ganados < e.dias }" @click="irA(e.id, e.dias)">
            <span class="mv-mini" :style="e.cielo ? { background: `linear-gradient(${e.cielo[0]}, ${e.cielo[1]})` } : undefined"><MascotaFoto :escenario="e.id" /></span>{{ tx(...e.nombre) }}<small v-if="ganados < e.dias"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>{{ e.dias }} {{ tx('días', 'days') }}</small>
          </button>
      </TiraDeslizable>
    </div></div>
  </section>
</template>

<style scoped>
.mv-caja { container-type: inline-size; width: 100%; min-width: 0; color: var(--ui-text); }
.mv, .mv-col { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 14px; }
@container (min-width: 720px) { .completa .mv { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 28px; } .completa .mv-crece { margin-top: 0; } /* La mascota crece hasta igualar la columna de al lado: sin hueco debajo. */ .completa .mv-col:first-child { display: flex; flex-direction: column; align-items: stretch; } .completa .mv-escena { flex: 1; min-height: 340px; } .completa .mv-lienzo { position: absolute; inset: 0; height: 100%; } }
.mv-escena { position: relative; overflow: hidden; border-radius: var(--ui-radius-lg); background: radial-gradient(90% 70% at 50% 42%, color-mix(in srgb, var(--ui-accent) 24%, transparent), transparent 75%), color-mix(in srgb, var(--ui-primary) 12%, var(--ui-surface)); }
.mv-lienzo { width: 100%; height: clamp(300px, 46vh, 400px); cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.mv-lienzo:active { cursor: grabbing; }
.mv-lienzo :deep(canvas) { display: block; width: 100% !important; height: 100% !important; }
.mv-globo { position: absolute; z-index: 1; top: 14px; left: 50%; max-width: calc(100% - 128px); margin: 0; padding: 9px 16px; border-radius: 18px; background: var(--ui-title); color: var(--ui-bg); font-size: 0.88rem; font-weight: 600; line-height: 1.3; text-align: center; transform: translateX(-50%); width: max-content; pointer-events: none; }
.mv-globo::after { content: ''; position: absolute; bottom: -6px; left: 50%; width: 14px; height: 14px; margin-left: -7px; border-radius: 3px; background: inherit; transform: rotate(45deg); }
.mv-sonido { position: absolute; z-index: 2; top: 10px; right: 10px; width: 44px; height: 44px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--ui-bg) 55%, transparent); color: var(--ui-title); cursor: pointer; }
.mv-sonido svg, .mv-acciones svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.mv-sonido[aria-checked='false'] { color: var(--ui-muted); }
.mv-carga { position: absolute; inset: 0; margin: auto; width: 34px; height: 34px; border: 3px solid color-mix(in srgb, var(--ui-text) 20%, transparent); border-top-color: var(--ui-accent); border-radius: 50%; animation: mv-gira 0.8s linear infinite; }
@keyframes mv-gira { to { transform: rotate(360deg); } }
.mv-nombre { display: grid; gap: 2px; text-align: center; }
.mv-nombre strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.45rem; font-weight: 600; line-height: 1.15; overflow-wrap: anywhere; }
.mv-nombre span { color: var(--ui-muted); font-size: 0.86rem; }
.mv-acciones { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.mv-acciones button { min-height: 48px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 6px 8px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 9%, transparent); color: var(--ui-title); font: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer; transition: transform var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) var(--ui-ease); }
.mv-acciones button:active { transform: scale(0.96); }
.mv-acciones svg { color: var(--ui-accent); }
.mv h3 { margin: 0; color: var(--ui-title); font-size: 1.05rem; font-weight: 600; }
.mv-crece p { margin: -14px 0 0; color: var(--ui-muted); font-size: 0.86rem; }
.mv-crece button { width: 108px; display: grid; justify-items: center; gap: 1px; padding: 6px 4px 10px; border: 0; border-radius: var(--ui-radius); background: none; color: inherit; font: inherit; text-align: center; cursor: pointer; }
.mv-crece button.hoy { background: color-mix(in srgb, var(--ui-accent) 18%, transparent); box-shadow: inset 0 0 0 2px var(--ui-accent); }
.mv-crece .mfoto { width: 100%; height: 136px; aspect-ratio: auto; }
.mv-crece .mfoto :deep(img) { object-fit: cover; }
.mv-crece .mfoto.lejos { opacity: 0.72; }
.mv-prueba button, .mv-quitar { min-height: 44px; padding: 4px 8px; border: 0; background: none; color: var(--ui-accent); font: inherit; font-weight: 600; cursor: pointer; }
.mv-quitar { font-size: 0.88rem; }
.mv-nota { margin: 0; color: var(--ui-muted); font-size: 0.86rem; }
.mv-tira.escena { width: 124px; }
.mv-mini { width: calc(100% - 4px); display: grid; margin-bottom: 4px; overflow: hidden; border-radius: calc(var(--ui-radius) - 2px); background: color-mix(in srgb, var(--ui-primary) 26%, var(--ui-surface)); }
.mv .mv-mini .mfoto { width: 100%; height: 82px; aspect-ratio: auto; }
.mv-mini :deep(img) { object-fit: cover; }
.cerrada .mv-mini { opacity: 0.55; }
.mv-crece b { color: var(--ui-title); font-size: 0.8rem; font-weight: 600; }
.mv-crece small { color: var(--ui-muted); font-size: 0.74rem; }
.mv-tira { width: 96px; display: grid; justify-items: center; align-content: start; gap: 2px; padding: 6px 4px 10px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: var(--ui-title); font: inherit; font-size: 0.8rem; font-weight: 600; line-height: 1.25; cursor: pointer; }
.mv-tira .mfoto { width: 64px; }
.mv-tira.puesta { background: color-mix(in srgb, var(--ui-primary) 26%, transparent); box-shadow: inset 0 0 0 2px var(--ui-primary); }
.mv-tira.cerrada { color: var(--ui-muted); }
.mv-tira small, .mv-crece small { display: inline-flex; align-items: center; gap: 4px; color: var(--ui-muted); font-size: 0.74rem; font-weight: 500; }
.mv-tira small svg, .mv-crece small svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 2; }
.mv-opciones { display: flex; gap: 8px; padding: 2px; overflow-x: auto; scrollbar-width: none; }
.mv-opciones::-webkit-scrollbar { display: none; }
.mv-opciones button { flex: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--ui-text) 9%, transparent); color: var(--ui-title); font: inherit; font-size: 0.88rem; font-weight: 600; cursor: pointer; }
.mv-opciones button.puesta { background: var(--ui-primary); color: var(--ui-on-primary); }
@media (hover: hover) { .mv-acciones button:hover, .mv-opciones button:not(.puesta):hover { background: color-mix(in srgb, var(--ui-text) 15%, transparent); } }
.mv button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
@container (max-width: 330px) { .mv-acciones button { flex-direction: column; gap: 3px; font-size: 0.8rem; } }
@media (prefers-reduced-motion: reduce) { .mv-carga { animation-duration: 2.4s; } .mv-acciones button { transition: none; } }
</style>
