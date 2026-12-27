<script setup lang="ts">
// Un día completo con SAHWA: el reloj avanza con la lectura.
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAparecer } from './useAparecer'
import { useAvance } from './useAvance'

const el = ref<HTMLElement | null>(null)
const lista = ref<HTMLElement | null>(null)
const avance = ref(0)
const { visto } = useAparecer(el, 0.05)
useAvance(lista, 'cruza', (p) => { avance.value = p })
const horas = computed(() => [
  { h: 6, m: 0, quien: tx('Socio', 'Member'), texto: tx('Llega el primero, acerca su QR y la puerta queda registrada. Su racha sube a 23 días.', 'The first one arrives, shows their QR and the visit is recorded. Their streak goes up to 23 days.') },
  { h: 9, m: 30, quien: tx('Recepción', 'Front desk'), texto: tx('Cobra una renovación y vende dos aguas. El recibo sale en el momento.', 'Takes a renewal and sells two waters. The receipt is ready on the spot.') },
  { h: 13, m: 0, quien: tx('Entrenador', 'Trainer'), texto: tx('Arma una rutina de fuerza y se la asigna a tres socios antes de comer.', 'Builds a strength routine and assigns it to three members before lunch.') },
  { h: 18, m: 0, quien: tx('Gerente', 'Manager'), texto: tx('La clase de la tarde está llena: todos apartaron su lugar desde el celular.', 'The evening class is full: everyone booked their spot from their phone.') },
  { h: 22, m: 0, quien: tx('Propietario', 'Owner'), texto: tx('Revisa el ingreso del día de todas sus sucursales, desde su casa.', 'Checks the day’s income from every location, from home.') },
])
const indice = computed(() => Math.min(horas.value.length - 1, Math.floor(avance.value * horas.value.length)))
const minutos = computed(() => {
  const x = Math.min(horas.value.length - 1.001, Math.max(0, avance.value * horas.value.length - 0.5)), i = Math.floor(x), a = horas.value[i]!, b = horas.value[i + 1]!
  const u = a.h * 60 + a.m, v = b.h * 60 + b.m
  return u + (v - u) * (x - i)
})
const hora = computed(() => { const m = Math.round(minutos.value / 5) * 5; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` })
const dos = (n: number) => String(n).padStart(2, '0')
</script>

<template>
  <section id="un-dia" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Un día con SAHWA', 'A day with SAHWA') }}</h2>
      <div class="dia">
        <div class="dia__reloj" aria-hidden="true">
          <svg viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="96" /><path v-for="n in 12" :key="n" d="M100 12v8" :transform="`rotate(${n * 30} 100 100)`" />
            <path class="aguja" d="M100 100V52" :style="{ transform: `rotate(${minutos / 2}deg)` }" /><path class="aguja fina" d="M100 100V28" :style="{ transform: `rotate(${minutos * 6}deg)` }" /><circle class="eje" cx="100" cy="100" r="4" />
          </svg>
          <p>{{ hora }}</p>
        </div>
        <ol ref="lista" class="dia__lista">
          <li v-for="(x, i) in horas" :key="i" :class="{ activo: i <= indice }">
            <time>{{ x.h }}:{{ dos(x.m) }}</time>
            <div><h3>{{ x.quien }}</h3><p>{{ x.texto }}</p></div>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<style scoped>
.dia { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: clamp(32px, 6vw, 100px); margin-top: clamp(32px, 4vw, 56px); }
.dia__reloj { position: sticky; top: calc(50vh - 220px); align-self: start; display: grid; justify-items: start; gap: 20px; }
.dia__reloj svg { width: min(100%, 320px); overflow: visible; }
.dia__reloj :is(circle, path) { fill: none; stroke: var(--ff-border-strong); stroke-width: 1.4; stroke-linecap: round; }
.dia__reloj .aguja { stroke: #fff; stroke-width: 5; transform-origin: 100px 100px; }
.dia__reloj .fina { stroke-width: 2.4; }
.dia__reloj .eje { fill: #fff; stroke: none; }
.dia__reloj p { margin: 0; color: #fff; font: 400 clamp(4rem, 8vw, 7rem) / 1 var(--ff-font-display); font-variant-numeric: tabular-nums; }
ol { position: relative; margin: 0; padding: 0; list-style: none; }
.dia__lista::before, .dia__lista::after { content: ''; position: absolute; left: 0; top: 0; width: 2px; height: 100%; background: var(--ff-surface-3); }
.dia__lista::after { background: var(--ff-primary); transform: scaleY(var(--p, 0)); transform-origin: top; }
li { padding: clamp(30px, 6vh, 62px) 0 clamp(30px, 6vh, 62px) clamp(26px, 3.4vw, 54px); opacity: 0.32; transition: opacity 0.5s ease; }
li.activo { opacity: 1; }
time { display: none; }
h3 { margin: 0 0 8px; color: var(--ff-text-2); font: 600 1.05rem/1.3 var(--ff-font-body); }
li p { margin: 0; max-width: 30ch; color: #fff; font-size: clamp(1.3rem, 1rem + 1.3vw, 1.95rem); font-weight: 600; line-height: 1.32; letter-spacing: -0.025em; text-wrap: pretty; }
@media (max-width: 820px) {
  .dia { grid-template-columns: minmax(0, 1fr); }
  .dia__reloj { display: none; }
  time { display: block; margin-bottom: 10px; color: #fff; font: 400 2.6rem/1 var(--ff-font-display); font-variant-numeric: tabular-nums; }
}
</style>
