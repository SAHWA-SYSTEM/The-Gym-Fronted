<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import LangSwitch from '@/components/ui/LangSwitch.vue'
import { SECCIONES, irA } from '../secciones'

const abierto = ref(false)
const bajo = ref(false)
const medir = () => { bajo.value = window.scrollY > 24 }
const ir = (id: string) => { abierto.value = false; irA(id) }
onMounted(() => { medir(); window.addEventListener('scroll', medir, { passive: true }) })
onBeforeUnmount(() => window.removeEventListener('scroll', medir))
</script>

<template>
  <header class="cab" :class="{ bajo: bajo || abierto }" @keydown.esc="abierto = false">
    <div class="cab__fila">
      <a class="cab__marca" href="#sobre-nosotros" @click.prevent="ir('sobre-nosotros')">
        <img src="@/assets/logo-sahwa.svg" alt="" width="40" height="40"><span>SAHWA</span>
      </a>
      <nav class="cab__nav" :aria-label="tx('Secciones', 'Sections')">
        <a v-for="s in SECCIONES" :key="s.id" :href="`#${s.id}`" @click.prevent="ir(s.id)">{{ s.texto() }}</a>
      </nav>
      <div class="cab__acc">
        <LangSwitch />
        <router-link class="cab__entrar" :to="{ name: 'login' }">{{ tx('Iniciar sesión', 'Sign in') }}</router-link>
        <router-link class="cab__alta" :to="{ name: 'registrar-gimnasio' }">{{ tx('Registrar gimnasio', 'Register a gym') }}</router-link>
        <button type="button" class="cab__menu" :aria-expanded="abierto" aria-controls="cab-menu" :aria-label="abierto ? tx('Cerrar menú', 'Close menu') : tx('Abrir menú', 'Open menu')" @click="abierto = !abierto">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path :d="abierto ? 'M6 6l12 12M18 6L6 18' : 'M4 8h16M4 16h16'" /></svg>
        </button>
      </div>
    </div>
    <nav v-if="abierto" id="cab-menu" class="cab__hoja" :aria-label="tx('Menú', 'Menu')">
      <a v-for="s in SECCIONES" :key="s.id" :href="`#${s.id}`" @click.prevent="ir(s.id)">{{ s.texto() }}</a>
      <router-link class="ld-btn linea" :to="{ name: 'login' }">{{ tx('Iniciar sesión', 'Sign in') }}</router-link>
      <router-link class="ld-btn" :to="{ name: 'registrar-gimnasio' }">{{ tx('Registrar gimnasio', 'Register a gym') }}</router-link>
    </nav>
  </header>
</template>

<style scoped>
.cab { position: sticky; top: 0; z-index: 20; border-bottom: 1px solid transparent; transition: background-color 0.25s ease, border-color 0.25s ease; }
.cab.bajo { background: color-mix(in srgb, var(--ff-bg) 96%, transparent); border-color: var(--ff-border); }
.cab__fila { display: flex; align-items: center; justify-content: space-between; gap: 20px; max-width: 1352px; min-height: 72px; margin-inline: auto; padding: 0 clamp(16px, 4vw, 56px); }
.cab a { color: var(--ff-text); text-decoration: none; }
.cab__marca { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; font: 400 1.45rem/1 var(--ff-font-display); letter-spacing: 0.03em; }
.cab__marca img { border-radius: 12px; box-shadow: 0 0 0 1px var(--ff-border); }
.cab__nav { display: flex; gap: clamp(14px, 2vw, 30px); }
.cab__nav a { display: inline-flex; align-items: center; min-height: 44px; color: var(--ff-text-2); font-size: 0.93rem; font-weight: 500; }
.cab__acc { display: flex; align-items: center; gap: 10px; }
.cab__entrar, .cab__alta { display: inline-flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 12px; font-size: 0.93rem; font-weight: 600; white-space: nowrap; }
.cab .cab__alta { padding: 0 18px; color: var(--ff-on-primary); background: var(--ff-primary); }
.cab__alta:hover { background: var(--ff-primary-hover); }
.cab__nav a:hover, .cab__entrar:hover { color: #fff; text-decoration: underline; text-underline-offset: 6px; }
.cab :is(a, button):focus-visible { outline: 2px solid var(--ff-primary); outline-offset: 3px; border-radius: 10px; }
.cab__menu { display: none; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid var(--ff-border); border-radius: 12px; color: var(--ff-text); background: var(--ff-surface); cursor: pointer; }
.cab__menu svg { width: 22px; height: 22px; }
.cab__hoja { display: none; }
@media (max-width: 1080px) { .cab__nav { display: none; } .cab__menu { display: grid; }
  .cab__hoja { position: absolute; inset: 100% 0 auto; display: grid; max-height: calc(100dvh - 72px); overflow-y: auto; padding: 8px clamp(16px, 4vw, 56px) 28px; border-bottom: 1px solid var(--ff-border); background: var(--ff-bg); }
  .cab__hoja a:not(.ld-btn) { display: flex; align-items: center; min-height: 54px; border-bottom: 1px solid var(--ff-border); font-size: 1.1rem; font-weight: 600; }
  .cab__hoja .ld-btn { margin-top: 16px; }
  .cab__hoja .ld-btn:not(.linea) { color: var(--ff-on-primary); }
}
@media (max-width: 640px) { .cab__entrar, .cab__alta { display: none; } }
</style>
