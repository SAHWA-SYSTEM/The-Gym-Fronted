<script setup lang="ts">
import { tx } from '@/composables/useUiLang'
import { ref } from 'vue'
import Marco from './Marco.vue'
import { useAvance } from './useAvance'

const vista = ref<HTMLElement | null>(null)
useAvance(vista)
</script>

<template>
  <section id="sobre-nosotros" class="hero visto">
    <div class="ld-wrap">
      <h1 class="hero__t"><span class="hero__r"><b>{{ tx('El futuro', 'The future') }}</b></span>{{ ' ' }}<span class="hero__r"><b>{{ tx('del fitness', 'of fitness') }}</b></span></h1>
      <div class="hero__fila ld-in" style="--d: 1">
        <p class="ld-texto">{{ tx('La plataforma para llevar un gimnasio completo: pagos, asistencia, clases, ventas y entrenadores en un solo lugar. Para quien lo dirige, para quien atiende y para quien entrena.', 'The platform to run an entire gym: payments, attendance, classes, sales and trainers in one place. For those who run it, those at the desk and those who train.') }}</p>
        <div class="hero__acc">
          <router-link class="ld-btn" :to="{ name: 'registrar-gimnasio', query: { plan: 'prueba' } }">{{ tx('Empezar gratis', 'Start free') }}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></router-link>
          <small>{{ tx('7 días gratis, sin tarjeta. Después, desde $650 MXN al mes.', '7 days free, no card. Then from $650 MXN per month.') }}</small>
        </div>
      </div>
      <div ref="vista" class="hero__vista ld-in" style="--d: 3">
        <Marco de="dueno" prioridad class="hero__pc" :alt="tx('Inicio del dueño con ingresos y asistencias del día', 'Owner home with today’s income and attendance')" />
        <Marco de="socio-movil" movil prioridad class="hero__cel" :alt="tx('Racha de asistencia del socio en su celular', 'Member attendance streak on their phone')" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero { position: relative; padding: clamp(20px, 4vw, 52px) clamp(20px, 4vw, 56px) 0; overflow-x: clip; }
.hero__t { margin: 0; font: 400 clamp(3.7rem, 13.2vw, 11.6rem) / 1.04 var(--ff-font-display); letter-spacing: -0.005em; text-transform: uppercase; color: #fff; }
.hero__t span { display: block; }
.hero__fila { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 24px 56px; margin-top: clamp(22px, 2.6vw, 36px); }
.hero__fila .ld-texto { max-width: 56ch; color: #fff; }
.hero__acc { display: grid; justify-items: start; gap: 16px; }
.hero__acc small { max-width: 36ch; color: var(--ff-text); font-size: 0.9rem; line-height: 1.45; }
.hero__vista { position: relative; margin-top: clamp(36px, 4vw, 60px); padding-right: 9%; }
.hero__cel { position: absolute; right: 0; bottom: -28px; width: 23%; }
.hero__r { display: block; overflow: hidden; margin-bottom: -0.06em; padding-bottom: 0.06em; }
.hero__r b { display: block; font-weight: 400; animation: hero-sube 1.1s var(--ld-ease) both; }
.hero__r + .hero__r b { animation-delay: 0.12s; }
@keyframes hero-sube { from { transform: translateY(105%); } to { transform: none; } }
/* El equipo llega recostado y se endereza al bajar; el celular se adelanta un poco. */
.hero__pc { transform: perspective(1500px) rotateX(calc((1 - var(--p, 1)) * 26deg)) scale(calc(0.94 + var(--p, 1) * 0.06)); transform-origin: 50% 100%; }
.hero__cel { translate: 0 calc((1 - var(--p, 1)) * 90px); }
@media (max-width: 820px) {
  .hero__fila { grid-template-columns: minmax(0, 1fr); }
  .hero__vista { padding-right: 0; }
  .hero__pc { margin: 0; }
  .hero__cel { position: relative; right: auto; bottom: auto; width: min(62%, 270px); margin: -9% auto 0; }
}
</style>
