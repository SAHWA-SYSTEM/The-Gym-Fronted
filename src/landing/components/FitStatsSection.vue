<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { tx } from '@/composables/useUiLang'
import { IDIOMAS } from '@/i18n/traducir'
import { COLOR_PRESETS_MAP } from '@/theme/themePresets'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto, activo } = useAparecer(el)
// Solo cifras que se pueden comprobar en el propio sistema.
const temas = Object.values(COLOR_PRESETS_MAP)
const saludos = ['Hola', 'Hello', 'Olá', 'Bonjour']
const roles = computed(() => [tx('Propietario', 'Owner'), tx('Administrador', 'Administrator'), tx('Gerente', 'Manager'), tx('Recepción', 'Front desk'), tx('Entrenador', 'Trainer'), tx('Socio', 'Member')])
const COLORES = ['rosa', 'azul', 'azul', 'rosa']

// El saludo cambia de idioma y los temas se van probando solos mientras la sección está a la vista.
const turno = ref(0)
let reloj = 0
watch(activo, (a) => {
  window.clearInterval(reloj)
  if (a && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) reloj = window.setInterval(() => { turno.value++ }, 1700)
})
onBeforeUnmount(() => window.clearInterval(reloj))
const tema = computed(() => temas[(turno.value * 5) % temas.length]!)
</script>

<template>
  <section id="resultados" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Haz crecer tu negocio sin límites', 'Grow your business without limits') }}</h2>
      <ul class="res">
        <li class="res__una ld-luz ld-in" style="--d: 1">
          <p><b>1</b>{{ tx('cuenta para todas tus sucursales y tu personal', 'account for all your locations and staff') }}</p>
          <svg viewBox="0 0 320 200" aria-hidden="true"><path v-for="(d, i) in ['M160 100C120 100 100 40 44 40', 'M160 100C200 100 220 36 278 36', 'M160 100C120 100 110 162 60 164', 'M160 100C200 100 206 160 264 166']" :key="i" :d="d" pathLength="1" :style="{ stroke: `var(--ld-${COLORES[i]})`, '--i': i }" /><circle v-for="([x, y], i) in [[44, 40], [278, 36], [60, 164], [264, 166]]" :key="`c${i}`" :cx="x" :cy="y" r="17" :style="{ fill: `var(--ld-${COLORES[i]})`, '--i': i }" /><circle class="centro" cx="160" cy="100" r="30" /></svg>
        </li>
        <li class="ld-luz rosa ld-in" style="--d: 2">
          <p><b>6</b>{{ tx('roles, y cada persona ve solo lo que le toca', 'roles, and each person sees only what they need') }}</p>
          <div class="res__roles" aria-hidden="true"><span v-for="(r, i) in roles" :key="i" :style="{ '--i': i }">{{ r }}</span></div>
        </li>
        <li class="ld-luz rosa ld-in" style="--d: 1">
          <p><b>{{ IDIOMAS.length }}</b>{{ tx('idiomas, para atender a socios de cualquier país', 'languages, to serve members from any country') }}</p>
          <div class="res__hola" aria-hidden="true"><Transition name="hola"><strong :key="turno % 4">{{ saludos[turno % 4] }}</strong></Transition></div>
        </li>
        <li class="res__temas ld-luz ld-in" style="--d: 2">
          <p><b>{{ temas.length }}</b>{{ tx('temas de color para que se vea como tu gimnasio', 'color themes so it looks like your gym') }}</p>
          <div class="res__prueba" aria-hidden="true">
            <div class="res__mini" :style="{ background: tema.colors.interfaz }"><i :style="{ background: tema.colors.headingBg }" /><div><u v-for="n in 3" :key="n" :style="{ background: tema.colors.tarjetas }"><s :style="{ background: tema.colors.highlight, width: `${34 + n * 15}%` }" /></u></div><em :style="{ background: tema.colors.botones }" /></div>
            <span class="res__muestras"><i v-for="t in temas" :key="t.label" :class="{ este: t === tema }" :style="{ background: `linear-gradient(135deg, ${t.colors.botones} 50%, ${t.colors.highlight} 50%)` }" /></span>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.ld-titulo { max-width: 16ch; }
.res { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 18px; margin: clamp(32px, 4vw, 56px) 0 0; padding: 0; list-style: none; }
.res li { grid-column: span 5; display: flex; flex-direction: column; justify-content: space-between; gap: 26px; min-width: 0; min-height: 330px; padding: clamp(22px, 2.4vw, 36px); }
.res .rosa { --c: var(--ld-rosa); }
.res li:nth-child(3) { --lx: 0%; --ly: 100%; }
.res li:nth-child(1), .res li:nth-child(4) { grid-column: span 7; }
.res p { display: flex; align-items: center; gap: 20px; margin: 0; max-width: 25em; color: var(--ff-text); font-size: 1.08rem; font-weight: 500; line-height: 1.45; }
.res b { flex: none; color: #fff; font: 400 clamp(4.4rem, 7vw, 6.6rem) / 1 var(--ff-font-display); font-variant-numeric: tabular-nums; }
.res__una svg { width: 100%; max-height: 210px; }
.res__una path { fill: none; stroke-width: 4; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 1.1s var(--ld-ease) calc(var(--i) * 0.16s + 0.5s); }
.visto .res__una path { stroke-dashoffset: 0; }
.res__una circle { transform: scale(0); transform-box: fill-box; transform-origin: center; transition: transform 0.6s cubic-bezier(0.3, 1.7, 0.5, 1) calc(var(--i) * 0.16s + 1.1s); }
.res__una .centro { --i: -4; fill: #fff; }
.visto .res__una circle { transform: none; }
.res__roles { display: flex; flex-wrap: wrap; gap: 9px; }
.res__roles span { padding: 11px 18px; border-radius: 99px; color: #fff; background: color-mix(in srgb, var(--c) 30%, var(--ff-bg-raised)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 55%, transparent); font-weight: 600; transform: translateY(30px) rotate(-6deg) scale(0.6); opacity: 0; transition: transform 0.7s cubic-bezier(0.3, 1.6, 0.5, 1) calc(var(--i) * 0.1s + 0.4s), opacity 0.3s ease calc(var(--i) * 0.1s + 0.4s); }
.visto .res__roles span { opacity: 1; transform: none; }
.res__hola { display: grid; overflow: hidden; }
.res__hola strong { grid-area: 1 / 1; color: #fff; font: 400 clamp(4rem, 8vw, 7.4rem) / 1.2 var(--ff-font-display); }
.hola-enter-active, .hola-leave-active { transition: transform 0.7s var(--ld-ease), opacity 0.4s ease; }
.hola-enter-from { opacity: 0; transform: translateY(70%); }
.hola-leave-to { opacity: 0; transform: translateY(-70%); }
.res__prueba { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 26px; }
.res__mini { display: grid; gap: 10px; padding: 12px; border-radius: 18px; box-shadow: 0 0 0 1px var(--ff-border-strong); }
.res__mini, .res__mini * { transition: background-color 0.7s ease; }
.res__mini > i { height: 18px; border-radius: 7px; }
.res__mini > div { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.res__mini u { display: flex; align-items: flex-end; height: 62px; padding: 9px; border-radius: 10px; }
.res__mini s { height: 9px; border-radius: 5px; }
.res__mini em { width: 46%; height: 24px; border-radius: 8px; }
.res__muestras { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 7px; }
.res__muestras i { aspect-ratio: 1; border-radius: 50%; transition: transform 0.4s cubic-bezier(0.3, 1.7, 0.5, 1); }
.res__muestras .este { transform: scale(1.35); box-shadow: 0 0 0 2px #fff; }
@media (max-width: 900px) { .res li:nth-child(n) { grid-column: 1 / -1; min-height: 0; } }
@media (max-width: 560px) { .res__prueba { grid-template-columns: minmax(0, 1fr); } }
</style>
