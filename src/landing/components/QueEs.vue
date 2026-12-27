<script setup lang="ts">
// Qué es SAHWA, en una frase que se va iluminando palabra por palabra al bajar.
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAvance } from './useAvance'
import { useAparecer } from './useAparecer'
import choque from '@/assets/portada/fotos/choque.webp'

const el = ref<HTMLElement | null>(null)
const frase = ref<HTMLElement | null>(null)
const avance = ref(0)
useAvance(frase, 'cruza', (p) => { avance.value = p })
const { visto } = useAparecer(el, 0.05)
// Lo que va entre corchetes se pinta con el color de esa parte del sistema.
const COLORES = ['coral', 'menta', 'sol', 'rosa', 'azul']
const palabras = computed(() => { let n = -1, dentro = false; return tx(
  'SAHWA es el sistema que lleva tu gimnasio: [cobra las membresías], [registra quién entra], [llena tus clases], [acompaña a tus entrenadores] y [te dice cada día cómo va el negocio].',
  'SAHWA is the system that runs your gym: it [collects memberships], [records who comes in], [fills your classes], [supports your trainers] and [tells you every day how business is going].',
).split(' ').map((t) => { if (t.includes('[')) { n++; dentro = true } const c = dentro ? `var(--ld-${COLORES[n]})` : undefined; if (t.includes(']')) dentro = false; return { t: t.replace(/[[\]]/g, ''), c } }) })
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
      <p ref="frase" class="que__frase"><span v-for="(p, i) in palabras" :key="i" :style="{ opacity: luz(i), color: p.c }">{{ p.t }}{{ ' ' }}</span></p>
      <div class="que__abajo">
      <figure class="que__foto ld-in"><img :src="choque" alt="" width="1800" height="1200" loading="lazy" decoding="async"></figure>
      <div class="que__tabla ld-in" style="--d: 1">
        <p class="que__cab" aria-hidden="true"><span>{{ tx('Antes', 'Before') }}</span><span>{{ tx('Con SAHWA', 'With SAHWA') }}</span></p>
        <dl><div v-for="([a, b], i) in antes" :key="a" :style="{ '--i': i, '--c': `var(--ld-${COLORES[i]})` }"><dt><span>{{ a }}</span></dt><dd><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>{{ b }}</dd></div></dl>
      </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ld-sec { padding-top: clamp(96px, 12vw, 180px); }
.que__frase { margin: 0; max-width: 22em; color: #fff; font: 600 clamp(1.65rem, 1rem + 2.9vw, 3.4rem) / 1.24 var(--ff-font-body); letter-spacing: -0.035em; text-wrap: pretty; }
.que__frase span { transition: opacity 0.25s linear; }
.que__abajo { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); align-items: stretch; gap: clamp(28px, 4.5vw, 72px); margin-top: clamp(48px, 6vw, 88px); }
.que__foto { position: relative; min-height: 380px; margin: 0; overflow: hidden; border-radius: 28px; }
.que__foto img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 62% 50%; transform: scale(1.18); transition: transform 2.2s var(--ld-ease); }
.visto .que__foto img { transform: none; }
.que__cab { display: grid; grid-template-columns: 1fr 1.4fr; margin: 0 0 12px; color: var(--ff-text-2); font-weight: 600; }
dl { margin: 0; }
dl div { display: grid; grid-template-columns: 1fr 1.4fr; align-items: center; gap: 4px 0; padding: clamp(16px, 1.8vw, 24px) 0; border-top: 1px solid var(--ff-border-strong); }
dt { color: var(--ff-text-2); font-size: clamp(1rem, 0.9rem + 0.35vw, 1.18rem); }
dt span { background: linear-gradient(var(--c), var(--c)) 0 55% / 0 2px no-repeat; transition: background-size 0.8s var(--ld-ease) calc(var(--i) * 0.22s + 0.5s); }
.visto dt span { background-size: 100% 2px; }
dd { display: flex; align-items: center; gap: 14px; margin: 0; color: #fff; font-size: clamp(1.08rem, 0.95rem + 0.5vw, 1.35rem); font-weight: 600; letter-spacing: -0.015em; }
dd svg { flex: none; width: 34px; height: 34px; padding: 8px; border-radius: 11px; color: var(--ld-tinta); background: var(--c); }
@media (max-width: 940px) { .que__abajo { grid-template-columns: minmax(0, 1fr); } .que__foto { min-height: 0; aspect-ratio: 16 / 10; } }
@media (max-width: 640px) { .que__cab { display: none; } dl div { grid-template-columns: minmax(0, 1fr); } }
</style>
