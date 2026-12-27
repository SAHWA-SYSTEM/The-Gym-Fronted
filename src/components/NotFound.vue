<script setup lang="ts">
// 404: los números dejan ver una cordillera y la misma cordillera cierra la página por abajo.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import cumbre from '@/assets/portada/acceso/cumbre.webp'
import cumbreTexto from '@/assets/portada/acceso/cumbre-texto.webp'

const el = ref<HTMLElement | null>(null)
let raf = 0
const mover = (e: PointerEvent) => {
  if (e.pointerType !== 'mouse' || raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    el.value?.style.setProperty('--x', (e.clientX / window.innerWidth * 2 - 1).toFixed(3))
    el.value?.style.setProperty('--y', (e.clientY / window.innerHeight * 2 - 1).toFixed(3))
  })
}
onMounted(() => { if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) window.addEventListener('pointermove', mover, { passive: true }) })
onBeforeUnmount(() => { window.removeEventListener('pointermove', mover); cancelAnimationFrame(raf) })
</script>

<template>
  <main ref="el" class="nf">
    <img class="nf__monte" :src="cumbre" alt="" width="2000" height="1120" fetchpriority="high">
    <router-link to="/" class="nf__marca"><img src="@/assets/logo-sahwa.svg" alt="" width="42" height="42">SAHWA</router-link>
    <div class="nf__centro">
      <p class="nf__num" aria-hidden="true" :style="{ backgroundImage: `url(${cumbreTexto})` }">404</p>
      <h1>{{ tx('Página no encontrada', 'Page not found') }}</h1>
      <p class="nf__texto">{{ tx('La dirección que buscas no existe o cambió de lugar. Revisa que esté bien escrita o regresa al inicio.', 'The address you are looking for does not exist or has moved. Check the spelling or go back home.') }}</p>
      <div class="nf__acc">
        <router-link to="/" class="nf__btn">{{ tx('Volver al inicio', 'Back to home') }}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></router-link>
        <button type="button" class="nf__btn linea" @click="$router.back()">{{ tx('Página anterior', 'Previous page') }}</button>
      </div>
    </div>
  </main>
</template>

<style scoped>
.nf { --x: 0; --y: 0; position: relative; isolation: isolate; display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; padding: 20px clamp(20px, 4vw, 56px) clamp(150px, 26vh, 300px); overflow: hidden; color: #fff; background: var(--ff-bg); font-family: var(--ff-font-body); }
.nf__monte { position: absolute; z-index: -1; left: -3%; bottom: -3%; width: 106%; max-width: none; height: min(54vh, 62vw); min-height: 340px; object-fit: cover; object-position: 50% 70%; -webkit-mask-image: linear-gradient(0deg, #000 52%, transparent 96%); mask-image: linear-gradient(0deg, #000 52%, transparent 96%); transform: translate3d(calc(var(--x) * -12px), calc(var(--y) * -7px), 0); transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1); animation: nf-luz 1.6s ease both; }
.nf__marca { display: inline-flex; align-items: center; gap: 11px; width: max-content; min-height: 48px; color: #fff; font: 400 1.4rem/1 var(--ff-font-display); letter-spacing: 0.03em; text-decoration: none; }
.nf__marca img { border-radius: 12px; box-shadow: 0 0 0 1px var(--ff-border); }
.nf__centro { position: relative; display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.nf__num { margin: 0; padding: 0 0.04em; font: 400 clamp(9rem, min(38vw, 38vh), 25rem) / 1.12 var(--ff-font-display); letter-spacing: 0.01em; color: transparent; background-color: color-mix(in srgb, #fff 32%, var(--ff-bg)); background-size: 128% auto; background-position: calc(50% + var(--x) * 14px) calc(46% + var(--y) * 8px); -webkit-background-clip: text; background-clip: text; filter: brightness(1.5) contrast(1.08); user-select: none; transition: background-position 0.5s cubic-bezier(0.22, 1, 0.36, 1); animation: nf-sube 1s cubic-bezier(0.22, 1, 0.36, 1) both; }
h1 { margin: 4px 0 12px; font: 700 clamp(1.7rem, 1.2rem + 1.9vw, 2.7rem) / 1.15 var(--ff-font-body); letter-spacing: -0.035em; text-wrap: balance; }
.nf__texto { max-width: 46ch; margin: 0 0 28px; color: color-mix(in srgb, #fff 85%, var(--ff-bg)); font-size: 1.05rem; line-height: 1.6; text-wrap: balance; }
.nf__centro::before { content: ''; position: absolute; z-index: -1; left: 50%; bottom: -40px; width: min(860px, 100vw); height: 340px; background: radial-gradient(closest-side, color-mix(in srgb, var(--ff-bg) 88%, transparent) 30%, transparent); transform: translateX(-50%); }
.nf__acc { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
.nf__btn { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-height: 54px; padding: 0 26px; border: 0; border-radius: 16px; color: var(--ff-on-primary); background: #fff; font: 700 1rem/1 var(--ff-font-body); text-decoration: none; cursor: pointer; transition: background-color 0.2s ease; }
.nf__btn svg { width: 18px; height: 18px; transition: transform 0.3s ease; }
.nf__btn:hover { background: color-mix(in srgb, #fff 86%, var(--ff-bg)); }
.nf__btn:hover svg { transform: translateX(3px); }
.nf__btn.linea { color: #fff; background: color-mix(in srgb, var(--ff-bg) 78%, transparent); box-shadow: inset 0 0 0 1px var(--ff-border-strong); }
.nf__btn.linea:hover { background: var(--ff-surface-3); }
:is(.nf__btn, .nf__marca):focus-visible { outline: 3px solid #fff; outline-offset: 4px; }
@keyframes nf-sube { from { opacity: 0; transform: translateY(40px); } to { opacity: 1; transform: none; } }
@keyframes nf-luz { from { opacity: 0; } to { opacity: 1; } }
@media (max-width: 480px) { .nf__acc { width: 100%; } .nf__btn { width: 100%; } }
@media (prefers-reduced-motion: reduce) { .nf * { animation: none; transition: none; } }
</style>
