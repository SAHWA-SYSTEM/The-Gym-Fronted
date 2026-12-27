<script setup lang="ts">
// Video propio de SAHWA: la ciudad se levanta, caen las sucursales, se conectan y la cámara sube entre nubes hasta ver el mundo. El video no lleva texto:
// los letreros se ponen encima aquí, así salen en el idioma de quien visita. Se descarga solo al acercarse a la sección. Trae música y efectos propios,
// pero arranca en silencio porque los navegadores no dejan sonar nada hasta que la persona toca un botón.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAparecer } from './useAparecer'
import ancho from '@/assets/portada/video/ciudad-ancho.mp4'
import alto from '@/assets/portada/video/ciudad-alto.mp4'
import cartelAncho from '@/assets/portada/video/ciudad-ancho.webp'
import cartelAlto from '@/assets/portada/video/ciudad-alto.webp'

type Punto = [number, number, number]
const DURACION = 21.6, MUNDO = 12
const el = ref<HTMLElement | null>(null)
const caja = ref<HTMLElement | null>(null)
const video = ref<HTMLVideoElement | null>(null)
const marcas = ref<HTMLElement[]>([])
const { visto } = useAparecer(el, 0.1)
const vertical = ref(false)
const cerca = ref(false)
const tiempo = ref(0)
const detenido = ref(true)
const puntos = shallowRef<Punto[][]>([])

const capitulos = computed(() => [
  { t: 0, titulo: tx('Empieza con una sucursal', 'Start with one location'), texto: tx('Registras tu gimnasio y quedan listos sus horarios, tarifas y personal.', 'Register your gym and its hours, prices and staff are ready to go.') },
  { t: 3.3, titulo: tx('Abre las que quieras', 'Open as many as you want'), texto: tx('Cada una lleva sus socios, sus precios y su horario. Las ves por separado o todas juntas.', 'Each has its own members, prices and hours. See them one by one or all together.') },
  { t: 9.2, titulo: tx('Conectadas al momento', 'Connected in real time'), texto: tx('Un cobro hecho en una sucursal aparece en tu panel sin esperar el corte.', 'A payment taken at one location shows up on your dashboard without waiting for closing.') },
  { t: MUNDO, titulo: tx('De tu ciudad al mundo', 'From your city to the world'), texto: tx('Cuatro idiomas, y la moneda y la hora de cada país. Funciona igual aquí que del otro lado del mar.', 'Four languages, plus each country’s currency and time. It works the same here as across the ocean.') },
])
const actual = computed(() => capitulos.value.reduce((a, c, i) => (tiempo.value >= c.t ? i : a), 0))
const llenado = (i: number) => {
  const c = capitulos.value, fin = c[i + 1]?.t ?? DURACION
  return Math.min(1, Math.max(0, (tiempo.value - c[i]!.t) / (fin - c[i]!.t)))
}
// Sucursales de ejemplo: nombre, horario, clases del día y segundo en que cae su marca.
const sucursales = computed(() => [
  { nombre: tx('Sucursal Centro', 'Downtown'), horas: '6:00 – 22:00', clases: 12, t: 2.6 },
  { nombre: tx('Sucursal Norte', 'North Side'), horas: '5:30 – 23:00', clases: 18, t: 5 },
  { nombre: tx('Sucursal Playa', 'Beach'), horas: '6:00 – 21:00', clases: 9, t: 7.4 },
  { nombre: tx('Sucursal Universidad', 'Campus'), horas: '7:00 – 22:00', clases: 15, t: 9.2 },
])

// Ciudades que se nombran cuando la cámara llega al planeta, con la moneda en que cobraría un gimnasio de ahí.
const ciudades = computed(() => [
  { nombre: tx('Ciudad de México', 'Mexico City'), moneda: 'MXN' },
  { nombre: tx('Nueva York', 'New York'), moneda: 'USD' },
  { nombre: 'São Paulo', moneda: 'BRL' },
  { nombre: 'Madrid', moneda: 'EUR' },
  { nombre: 'Lagos', moneda: 'NGN' },
])
let raf = 0
let io: IntersectionObserver | null = null
let quieto = false
let pausadoPorPersona = false
const consulta = () => window.matchMedia('(max-width: 720px)')
const colocar = () => {
  const v = video.value
  if (!v) return
  tiempo.value = v.currentTime
  const q = v.currentTime * 10, i = Math.floor(q), k = q - i, a = puntos.value[i], b = puntos.value[i + 1] ?? a
  if (!a || !b) return
  marcas.value.forEach((m, n) => {
    const p = a[n]!, s = b[n]!, x = p[0] + (s[0] - p[0]) * k, y = p[1] + (s[1] - p[1]) * k
    if (n > 3) { m.style.left = `${x}%`; m.style.top = `${y}%`; m.style.setProperty('--x', `${x}%`); m.classList.toggle('izq', x > 82); m.classList.toggle('ver', !!p[2] && !!s[2]); return }
    const izq = !vertical.value && x > 80
    m.style.left = `${x}%`; m.style.top = `${y}%`; m.style.setProperty('--x', `${x}%`)
    m.classList.toggle('izq', izq)
    m.classList.toggle('ver', v.currentTime >= sucursales.value[n]!.t && v.currentTime < 10.9 && x > 2 && x < 97)
  })
}
const cuadro = () => { colocar(); raf = video.value?.paused === false ? requestAnimationFrame(cuadro) : 0 }
const alReproducir = () => { detenido.value = false; raf ||= requestAnimationFrame(cuadro) }
const alPausar = () => { detenido.value = true }
const alternar = () => { const v = video.value; if (!v) return; pausadoPorPersona = !v.paused; if (v.paused) void v.play().catch(() => {}); else v.pause() }
const irA = (t: number) => { const v = video.value; if (!v) return; v.currentTime = t + 0.02; pausadoPorPersona = false; void v.play().catch(() => {}) }

// Sonido: la primera vez que se activa, el video vuelve a empezar para que la música se oiga completa.
const sonido = ref(false)
let yaSono = false
const alternarSonido = () => {
  const v = video.value
  if (!v) return
  sonido.value = !sonido.value
  v.muted = !sonido.value
  v.volume = 0.85
  if (sonido.value) { if (!yaSono) v.currentTime = 0; yaSono = true; pausadoPorPersona = false; void v.play().catch(() => {}) }
}

async function preparar() {
  sonido.value = false
  vertical.value = consulta().matches
  puntos.value = (vertical.value ? await import('@/assets/portada/video/ciudad-alto.json') : await import('@/assets/portada/video/ciudad-ancho.json')).default as unknown as Punto[][]
}
onMounted(() => {
  quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  consulta().addEventListener('change', preparar)
  void preparar()
  if (!('IntersectionObserver' in window) || !caja.value) { cerca.value = true; return }
  // Se vigila la caja y no el video: al pasar a la versión vertical el <video> se reemplaza y dejaría de avisar.
  io = new IntersectionObserver(([e]) => {
    if (!e) return
    if (e.isIntersecting) cerca.value = true
    const v = video.value
    if (!v || quieto) return
    if (e.intersectionRatio > 0.25 && !pausadoPorPersona) requestAnimationFrame(() => void v.play().catch(() => { sonido.value = false; v.muted = true; void v.play().catch(() => {}) }))
    else if (!e.isIntersecting) v.pause()
  }, { rootMargin: '300px 0px', threshold: [0, 0.3, 0.6] })
  io.observe(caja.value)
})
onBeforeUnmount(() => { cancelAnimationFrame(raf); io?.disconnect(); consulta().removeEventListener('change', preparar) })
</script>

<template>
  <section id="sucursales" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap suc__ancho">
      <div class="suc__cab">
        <h2 class="ld-titulo ld-in">{{ tx('Crece sin perder el control', 'Grow without losing control') }}</h2>
        <p class="ld-texto ld-in" style="--d: 1">{{ tx('Una sucursal o veinte: todas viven en la misma cuenta y tú decides quién ve cada una.', 'One location or twenty: they all live in the same account and you decide who sees each one.') }}</p>
      </div>
      <figure ref="caja" class="suc ld-in" style="--d: 2">
        <video ref="video" :key="String(vertical)" muted loop playsinline preload="metadata" :poster="vertical ? cartelAlto : cartelAncho" :src="cerca ? (vertical ? alto : ancho) : undefined" :aria-label="tx('Una ciudad al atardecer donde aparecen cuatro sucursales conectadas por líneas de luz; la cámara se aleja hasta ver el planeta con ciudades unidas entre sí', 'A city at dusk where four locations appear connected by lines of light; the camera pulls back until you see the planet with cities linked together')" @play="alReproducir" @pause="alPausar" @seeked="colocar" />
        <div class="suc__titulo" aria-hidden="true"><Transition name="rueda"><span :key="actual">{{ capitulos[actual]!.titulo }}</span></Transition></div>
        <div v-for="(s, i) in sucursales" :key="i" ref="marcas" class="suc__marca" aria-hidden="true">
          <div>
            <strong>{{ vertical ? s.nombre.replace(/^(Sucursal|Unidade) /, '') : s.nombre }}</strong>
            <span>{{ s.horas }}</span>
            <span>{{ s.clases }} {{ tx('clases hoy', 'classes today') }}</span>
          </div>
        </div>
        <div v-for="c in ciudades" :key="c.moneda" ref="marcas" class="suc__marca mundo" aria-hidden="true"><div><strong>{{ c.nombre }}</strong><span>{{ c.moneda }}</span></div></div>
        <button type="button" class="suc__sonido" :class="{ suena: sonido && !detenido }" :aria-pressed="sonido" @click="alternarSonido">
          <span aria-hidden="true"><i v-for="n in 4" :key="n" /></span>{{ sonido ? tx('Silenciar', 'Mute') : tx('Activar sonido', 'Turn on sound') }}
        </button>
        <button type="button" class="suc__pausa" :aria-label="detenido ? tx('Reproducir video', 'Play video') : tx('Pausar video', 'Pause video')" @click="alternar">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path :d="detenido ? 'M8 5.5v13l11-6.5z' : 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z'" /></svg>
        </button>
      </figure>
      <ol class="suc__pasos ld-in" style="--d: 3">
        <li v-for="(c, i) in capitulos" :key="i" :class="{ activo: actual === i }" :style="{ '--c': `var(--ld-${['coral', 'sol', 'menta', 'azul'][i]})` }">
          <button type="button" @click="irA(c.t)">
            <i aria-hidden="true"><b :style="{ transform: `scaleX(${llenado(i)})` }" /></i>
            <strong>{{ c.titulo }}</strong>
            <span>{{ c.texto }}</span>
          </button>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.suc__ancho { max-width: 1480px; }
.suc__cab { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr); align-items: end; gap: 20px 56px; }
.suc { position: relative; container-type: inline-size; margin: clamp(32px, 4vw, 56px) 0 0; overflow: hidden; border-radius: clamp(20px, 2.4vw, 32px); background: var(--ff-bg-raised); box-shadow: 0 0 0 1px var(--ff-border), 0 60px 160px -50px color-mix(in srgb, var(--ld-azul) 70%, transparent); }
.suc video { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.suc__titulo { position: absolute; top: clamp(14px, 3cqw, 34px); left: 50%; display: grid; height: clamp(40px, 5cqw, 56px); overflow: hidden; border-radius: 99px; color: var(--ff-on-primary); background: var(--ff-primary); font-size: clamp(0.95rem, 1.75cqw, 1.25rem); font-weight: 700; letter-spacing: -0.015em; white-space: nowrap; transform: translateX(-50%); }
.suc__titulo span { display: flex; grid-area: 1 / 1; align-items: center; justify-content: center; padding: 0 clamp(20px, 2.6cqw, 32px); }
.rueda-enter-active, .rueda-leave-active { transition: transform 0.55s var(--ld-ease), opacity 0.3s ease; }
.rueda-enter-from { transform: translateY(100%); opacity: 0; }
.rueda-leave-to { transform: translateY(-100%); opacity: 0; }
.suc__marca { position: absolute; width: 0; height: 0; pointer-events: none; }
.suc__marca > div { position: absolute; left: 0; top: 0; display: grid; gap: 2px; width: max-content; padding: 11px 15px 12px; border-radius: 14px; color: var(--ff-tinta-2); background: var(--ff-primary); font-size: 0.82rem; font-weight: 500; line-height: 1.35; opacity: 0; transform: translate(0, -50%) scale(0.7); transform-origin: left center; transition: opacity 0.3s ease, transform 0.5s cubic-bezier(0.3, 1.4, 0.5, 1); }
.suc__marca > div::before { content: ''; position: absolute; left: -5px; top: 50%; width: 12px; height: 12px; margin-top: -6px; border-radius: 3px; background: inherit; transform: rotate(45deg); }
.suc__marca strong { color: var(--ff-on-primary); font-size: 0.98rem; font-weight: 700; }
.suc__marca.ver > div { opacity: 1; transform: translate(0, -50%); }
.suc__marca.izq > div { left: auto; right: clamp(40px, 6.6cqw, 84px); transform-origin: right center; }
.suc__marca.izq > div::before { left: auto; right: -5px; }
.suc__marca.mundo > div { left: 12px; display: flex; align-items: baseline; gap: 8px; padding: 8px 13px; }
.suc__marca.mundo.izq > div { left: auto; right: 12px; }
.suc__marca.mundo > div::before { display: none; }
.suc__pausa { position: absolute; right: 16px; bottom: 16px; display: grid; place-items: center; width: 46px; height: 46px; padding: 0; border: 0; border-radius: 50%; color: #fff; background: color-mix(in srgb, var(--ff-bg) 72%, transparent); box-shadow: inset 0 0 0 1px var(--ff-border-strong); cursor: pointer; }
.suc__pausa svg { width: 20px; height: 20px; }
.suc__pausa:hover { color: var(--ff-on-primary); background: var(--ff-primary); }
.suc__sonido { position: absolute; left: 16px; bottom: 16px; display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 0 20px 0 16px; border: 0; border-radius: 99px; color: var(--ff-on-primary); background: var(--ff-primary); font: 700 0.94rem/1 var(--ff-font-body); cursor: pointer; transition: transform 0.3s var(--ld-ease), background-color 0.3s ease; }
.suc__sonido:hover { transform: scale(1.04); }
.suc__sonido.suena { color: #fff; background: color-mix(in srgb, var(--ff-bg) 72%, transparent); box-shadow: inset 0 0 0 1px var(--ff-border-strong); }
.suc__sonido span { display: flex; align-items: center; gap: 3px; height: 18px; }
.suc__sonido i { width: 3px; height: 100%; border-radius: 3px; background: currentColor; transform: scaleY(0.28); }
.suc__sonido.suena i { animation: suena 0.9s ease-in-out infinite alternate; }
.suc__sonido.suena i:nth-child(2) { animation-delay: -0.5s; } .suc__sonido.suena i:nth-child(3) { animation-delay: -0.8s; } .suc__sonido.suena i:nth-child(4) { animation-delay: -0.25s; }
@keyframes suena { to { transform: scaleY(1); } }
.suc__pasos { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(16px, 2.2vw, 32px); margin: 24px 0 0; padding: 0; list-style: none; }
.suc__pasos button { display: block; width: 100%; padding: 0; border: 0; color: var(--ff-text-2); background: none; font: inherit; line-height: 1.5; text-align: left; cursor: pointer; }
.suc__pasos i { display: block; height: 5px; margin-bottom: 16px; overflow: hidden; border-radius: 3px; background: var(--ff-surface-3); }
.suc__pasos b { display: block; height: 100%; background: var(--c); transform-origin: left; }
.suc__pasos strong { display: block; margin-bottom: 4px; color: #fff; font-size: 1.08rem; }
.suc__pasos span { transition: color 0.4s ease; }
.suc__pasos .activo span { color: #fff; }
:is(.suc__pasos button, .suc__pausa, .suc__sonido):focus-visible { outline: 3px solid var(--ff-primary); outline-offset: 4px; border-radius: 10px; }
.suc__pausa:focus-visible { border-radius: 50%; }
.suc__sonido:focus-visible { border-radius: 99px; }
@container (min-width: 600px) and (max-width: 1000px) { .suc__titulo { left: 18px; transform: none; } }
@container (max-width: 1000px) {
  /* En video angosto solo va el nombre, encima de la marca; se recorre hacia dentro cerca de las orillas. */
  .suc__marca:is(.izq, :not(.izq)) > div { left: 0; right: auto; bottom: clamp(22px, 4.2cqw, 34px); top: auto; padding: 7px 11px; border-radius: 10px; transform: translate(calc(var(--x) * -1), 0) scale(0.7); transform-origin: left bottom; }
  .suc__marca.ver:is(.izq, :not(.izq)) > div { transform: translate(calc(var(--x) * -1), 0); }
  .suc__marca:is(.izq, :not(.izq)) > div::before { right: auto; left: var(--x); top: auto; bottom: -4px; margin: 0 0 0 -6px; }
  .suc__marca strong { font-size: 0.86rem; line-height: 1.2; }
  .suc__marca span { display: none; }
  .suc__marca.mundo:is(.izq, :not(.izq)) > div { bottom: 12px; padding: 5px 9px; }
  .suc__marca.mundo strong { font-size: 0.76rem; }
}
@media (max-width: 960px) { .suc__pasos { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 20px; } }
@media (max-width: 820px) { .suc__cab { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 720px) {
  .suc video { aspect-ratio: 4 / 5; }
}
@media (max-width: 520px) { .suc__pasos { grid-template-columns: minmax(0, 1fr); } }
</style>
