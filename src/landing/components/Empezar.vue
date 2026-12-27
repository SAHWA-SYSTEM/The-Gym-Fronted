<script setup lang="ts">
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el, 0.15)
const pasos = computed(() => [
  [tx('Registra tu gimnasio', 'Register your gym'), tx('Nombre, país y correo. La moneda y la zona horaria se ponen solas.', 'Name, country and email. Currency and time zone set themselves.')],
  [tx('Pon tus precios y horarios', 'Set your prices and hours'), tx('Agrega tus planes, tus clases y las sucursales que tengas.', 'Add your plans, your classes and any locations you have.')],
  [tx('Invita a tu gente', 'Invite your people'), tx('Tu personal recibe su cuenta y cada socio su QR para entrar.', 'Your staff get their account and each member gets a QR to come in.')],
])
</script>

<template>
  <section id="empezar" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Listo en una tarde', 'Ready in an afternoon') }}</h2>
      <ol class="emp">
        <li v-for="([a, b], i) in pasos" :key="a" class="ld-in" :style="{ '--d': i + 1, '--c': `var(--ld-${['coral', 'sol', 'menta'][i]})` }"><b aria-hidden="true">{{ i + 1 }}</b><h3>{{ a }}</h3><p>{{ b }}</p></li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.emp { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; margin: clamp(32px, 4vw, 56px) 0 0; padding: 0; list-style: none; }
.emp b { display: block; font: 400 clamp(6rem, 11vw, 10rem) / 0.95 var(--ff-font-display); color: var(--ld-tinta); }
.emp li { padding: clamp(22px, 2.4vw, 36px); border-radius: 30px; color: var(--ld-tinta); background: var(--c); transition: opacity 0.8s var(--ld-ease) calc(var(--d) * 90ms), transform 0.6s var(--ld-ease), translate 0.4s var(--ld-ease); }
@media (hover: hover) { .emp li:hover { translate: 0 -8px; } }
.emp h3 { margin: clamp(20px, 5vw, 70px) 0 8px; color: inherit; font: 700 clamp(1.25rem, 1.1rem + 0.6vw, 1.6rem) / 1.2 var(--ff-font-body); letter-spacing: -0.02em; }
.emp p { margin: 0; max-width: 34ch; color: inherit; font-weight: 500; line-height: 1.6; }
@media (max-width: 760px) {
  .emp { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .emp li { display: grid; grid-template-columns: 74px minmax(0, 1fr); column-gap: 18px; }
  .emp b { grid-row: span 2; font-size: 6rem; }
  .emp h3 { margin-top: 10px; }
}
</style>
