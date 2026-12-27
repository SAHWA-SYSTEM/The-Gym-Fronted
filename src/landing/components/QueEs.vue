<script setup lang="ts">
// Qué es SAHWA, en una frase que se va iluminando palabra por palabra al bajar.
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAvance } from './useAvance'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const frase = ref<HTMLElement | null>(null)
const avance = ref(0)
useAvance(frase, 'cruza', (p) => { avance.value = p })
const { visto } = useAparecer(el, 0.05)
const palabras = computed(() => tx(
  'SAHWA es el sistema que lleva tu gimnasio: cobra las membresías, registra quién entra, llena tus clases, acompaña a tus entrenadores y te dice cada día cómo va el negocio.',
  'SAHWA is the system that runs your gym: it collects memberships, records who comes in, fills your classes, supports your trainers and tells you every day how business is going.',
).split(' '))
const luz = (i: number) => Math.min(1, Math.max(0.2, avance.value * 1.5 * palabras.value.length - i))
const antes = computed(() => [
  [tx('Libretas y hojas de cálculo', 'Notebooks and spreadsheets'), tx('Un registro que se actualiza solo', 'A record that updates itself')],
  [tx('Cobrar de memoria', 'Charging from memory'), tx('Avisos antes de cada vencimiento', 'Alerts before every due date')],
  [tx('Grupos de mensajes', 'Group chats'), tx('Avisos a cada socio en su aplicación', 'Alerts to each member in their app')],
  [tx('Rutinas en papel', 'Routines on paper'), tx('Rutinas en el celular, con su progreso', 'Routines on the phone, with progress')],
])
</script>

<template>
  <section id="que-es" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <p ref="frase" class="que__frase"><span v-for="(p, i) in palabras" :key="i" :style="{ opacity: luz(i) }">{{ p }}{{ ' ' }}</span></p>
      <div class="que__tabla ld-in" style="--d: 1">
        <p class="que__cab" aria-hidden="true"><span>{{ tx('Antes', 'Before') }}</span><span>{{ tx('Con SAHWA', 'With SAHWA') }}</span></p>
        <dl><div v-for="[a, b] in antes" :key="a"><dt>{{ a }}</dt><dd><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>{{ b }}</dd></div></dl>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ld-sec { padding-top: clamp(96px, 12vw, 180px); }
.que__frase { margin: 0; max-width: 22em; color: #fff; font: 600 clamp(1.65rem, 1rem + 2.9vw, 3.4rem) / 1.24 var(--ff-font-body); letter-spacing: -0.035em; text-wrap: pretty; }
.que__frase span { transition: opacity 0.25s linear; }
.que__tabla { margin-top: clamp(48px, 6vw, 88px); }
.que__cab { display: grid; grid-template-columns: 1fr 1.4fr; margin: 0 0 12px; color: var(--ff-text-2); font-weight: 600; }
dl { margin: 0; }
dl div { display: grid; grid-template-columns: 1fr 1.4fr; align-items: center; gap: 4px 0; padding: clamp(16px, 1.8vw, 24px) 0; border-top: 1px solid var(--ff-border-strong); }
dt { color: var(--ff-text-2); font-size: clamp(1rem, 0.9rem + 0.4vw, 1.25rem); text-decoration: line-through; text-decoration-color: var(--ff-text-3); }
dd { display: flex; align-items: center; gap: 14px; margin: 0; color: #fff; font-size: clamp(1.08rem, 0.95rem + 0.7vw, 1.5rem); font-weight: 600; letter-spacing: -0.015em; }
dd svg { flex: none; width: 20px; height: 20px; }
@media (max-width: 640px) { .que__cab { display: none; } dl div { grid-template-columns: minmax(0, 1fr); } }
</style>
