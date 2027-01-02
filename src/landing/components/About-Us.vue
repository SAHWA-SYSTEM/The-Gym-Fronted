<script setup lang="ts">
import { ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { desdeTexto } from '../planes'
import foto from '@/assets/portada/fotos/hero.webp'
import fotoMovil from '@/assets/portada/fotos/hero-movil.webp'
import Marco from './Marco.vue'
import { useAvance } from './useAvance'

const vista = ref<HTMLElement | null>(null)
useAvance(vista)
</script>

<template>
  <section id="sobre-nosotros" class="hero visto">
    <picture class="hero__foto" aria-hidden="true"><source media="(max-width: 720px)" :srcset="fotoMovil"><img :src="foto" alt="" width="2400" height="1600" fetchpriority="high"></picture>
    <div class="ld-wrap">
      <h1 class="hero__t"><span class="hero__r"><b>{{ tx('El futuro', 'The future') }}</b></span>{{ ' ' }}<span class="hero__r"><b>{{ tx('del fitness', 'of fitness') }}</b></span></h1>
      <div class="hero__fila ld-in" style="--d: 1">
        <p class="ld-texto">{{ tx('La plataforma para llevar un gimnasio completo: pagos, asistencia, clases, ventas y entrenadores en un solo lugar. Para quien lo dirige, para quien atiende y para quien entrena.', 'The platform to run an entire gym: payments, attendance, classes, sales and trainers in one place. For those who run it, those at the desk and those who train.') }}</p>
        <div class="hero__acc">
          <router-link class="ld-btn" :to="{ name: 'registrar-gimnasio', query: { plan: 'prueba' } }">{{ tx('Empezar gratis', 'Start free') }}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></router-link>
          <small>{{ tx(`7 días gratis, sin tarjeta. Después, desde ${desdeTexto()} al mes.`, `7 days free, no card. Then from ${desdeTexto()} per month.`) }}</small>
        </div>
      </div>
      <div ref="vista" class="hero__vista ld-in" style="--d: 3">
        <Marco de="dueno" prioridad class="hero__pc" :alt="tx('Inicio del dueño con ingresos y asistencias del día', 'Owner home with today’s income and attendance')" />
        <Marco de="socio-movil" movil prioridad class="hero__cel" :alt="tx('Racha de asistencia del socio en su celular', 'Member attendance streak on their phone')" />
        <div class="hero__av a" aria-hidden="true"><i><svg viewBox="0 0 24 24"><path d="M12 4v16M16 7.5c-1-1.2-2.3-1.7-4-1.700-2.300 0-4 1.100-4 3 0 4.200 8 2 8 6.300 0 2-1.800 3.200-4 3.200-1.900 0-3.400-.7-4.400-2" /></svg></i><span><b>{{ tx('Cobro recibido', 'Payment received') }}</b>{{ tx('Membresía mensual', 'Monthly membership') }}</span></div>
        <div class="hero__av b" aria-hidden="true"><i><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></i><span><b>{{ tx('Entrada registrada', 'Check-in recorded') }}</b>{{ tx('Racha de 23 días', '23-day streak') }}</span></div>
        <div class="hero__av c" aria-hidden="true"><i><svg viewBox="0 0 24 24"><path d="M5 6h14v13H5zM5 10h14M9 4v4M15 4v4" /></svg></i><span><b>{{ tx('Clase llena', 'Class full') }}</b>{{ tx('20 de 20 lugares', '20 of 20 spots') }}</span></div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero > .ld-wrap { position: relative; z-index: 1; }
.hero { position: relative; margin-top: -73px; padding: calc(73px + clamp(28px, 6vw, 92px)) clamp(20px, 4vw, 56px) 0; overflow-x: clip; }
.hero__foto { position: absolute; inset: 0 0 auto; height: min(122vh, 1120px); overflow: hidden; mask-image: linear-gradient(#000 48%, transparent); }
.hero__foto img { width: 100%; height: 100%; object-fit: cover; object-position: 60% 22%; animation: hero-foto 2.4s var(--ld-ease) both, hero-mece 22s 2.4s ease-in-out infinite alternate; }
.hero__foto::after { content: ''; position: absolute; inset: 0; background: linear-gradient(0deg, color-mix(in srgb, var(--ff-bg) 40%, transparent), color-mix(in srgb, var(--ff-bg) 24%, transparent)), linear-gradient(90deg, color-mix(in srgb, var(--ff-bg) 84%, transparent), color-mix(in srgb, var(--ff-bg) 50%, transparent) 52%, transparent 88%); }
@keyframes hero-foto { from { opacity: 0; transform: scale(1.14); } to { opacity: 1; transform: none; } }
@keyframes hero-mece { to { transform: scale(1.07) translate3d(-1%, 0, 0); } }
.hero__t { margin: 0; font: 400 clamp(3.7rem, 13.2vw, 11.6rem) / 1.04 var(--ff-font-display); letter-spacing: -0.005em; text-transform: uppercase; color: #fff; }
.hero__t span { display: block; }
.hero__fila { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 24px 56px; margin-top: clamp(22px, 2.6vw, 36px); }
.hero__fila .ld-texto { max-width: 52ch; color: #fff; }
.hero__acc { display: grid; justify-items: start; gap: 16px; }
.hero__acc small { max-width: 36ch; color: #fff; font-size: 0.9rem; line-height: 1.45; }
.hero__vista { position: relative; margin-top: clamp(44px, 5vw, 76px); padding-right: 9%; }
.hero__cel { position: absolute; right: 0; bottom: -28px; width: 23%; }
.hero__r { display: block; overflow: hidden; margin-bottom: -0.06em; padding-bottom: 0.06em; }
.hero__r b { display: block; font-weight: 400; animation: hero-sube 1.1s var(--ld-ease) both; }
.hero__r + .hero__r b { animation-delay: 0.12s; }
@keyframes hero-sube { from { transform: translateY(105%); } to { transform: none; } }
/* El equipo llega recostado y se endereza al bajar; el celular se adelanta un poco. */
.hero__pc { transform: perspective(1500px) rotateX(calc((1 - var(--p, 1)) * 26deg)) scale(calc(0.94 + var(--p, 1) * 0.06)); transform-origin: 50% 100%; }
.hero__cel { translate: 0 calc((1 - var(--p, 1)) * 90px); }
/* Lo que pasa en el gimnasio va saltando alrededor de la pantalla. */
.hero__av { position: absolute; display: flex; align-items: center; gap: 12px; padding: 11px 18px 11px 11px; border-radius: 18px; color: var(--ff-text-2); background: linear-gradient(120deg, color-mix(in srgb, var(--c) 30%, var(--ff-bg-raised)), var(--ff-bg-raised) 70%); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 46%, transparent), 0 24px 50px -16px #000; font-size: 0.86rem; line-height: 1.3; animation: hero-salta 0.8s cubic-bezier(0.3, 1.5, 0.5, 1) both, hero-flota 5s ease-in-out infinite alternate; }
.hero__av b { display: block; color: #fff; font-size: 0.98rem; }
.hero__av i { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: var(--c); }
.hero__av svg { width: 22px; fill: none; stroke: var(--ld-tinta); stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; }
.hero__av.a { --c: var(--ld-coral); left: -3%; top: 58%; animation-delay: 1.1s, 1.9s; }
.hero__av.b { --c: var(--ld-menta); right: 15%; top: -26px; animation-delay: 1.5s, 2.3s; }
.hero__av.c { --c: var(--ld-sol); left: 34%; bottom: -26px; animation-delay: 1.9s, 2.7s; }
@keyframes hero-salta { from { opacity: 0; scale: 0.6; } to { opacity: 1; scale: 1; } }
@keyframes hero-flota { to { translate: 0 -12px; } }
@media (max-width: 1320px) { .hero__av.a { left: -10px; } }
@media (max-width: 820px) {
  .hero__foto { height: 860px; }
  .hero__foto img { object-position: 50% 0; }
  .hero__foto::after { background: linear-gradient(0deg, color-mix(in srgb, var(--ff-bg) 70%, transparent), color-mix(in srgb, var(--ff-bg) 34%, transparent)); }
  .hero { padding-top: calc(73px + 90px); }
  .hero__fila { grid-template-columns: minmax(0, 1fr); }
  .hero__vista { padding-right: 0; }
  .hero__pc { margin: 0; }
  .hero__cel { position: relative; right: auto; bottom: auto; width: min(62%, 270px); margin: -9% auto 0; }
  .hero__av { padding: 8px 14px 8px 8px; font-size: 0.78rem; }
  .hero__av b { font-size: 0.86rem; }
  .hero__av i { width: 34px; height: 34px; }
  .hero__av.a { left: 0; top: auto; bottom: 46%; }
  .hero__av.b { right: 0; top: auto; bottom: 26%; }
  .hero__av.c { left: 0; bottom: 8%; }
}
</style>
