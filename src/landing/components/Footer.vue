<script setup lang="ts">
import { ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import LangSwitch from '@/components/ui/LangSwitch.vue'
import { SECCIONES, irA } from '../secciones'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el)
const anio = new Date().getFullYear()
</script>

<template>
  <section id="cta-final" ref="el" class="cta ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Digitaliza tu gimnasio y lleva el control total', 'Take your gym digital and stay in full control') }}</h2>
      <router-link class="cta__btn ld-in" style="--d: 1" :to="{ name: 'registrar-gimnasio', query: { plan: 'prueba' } }">{{ tx('Comenzar gratis', 'Start for free') }}</router-link>
    </div>
  </section>

  <footer class="pie">
    <div class="ld-wrap pie__fila">
      <div class="pie__marca">
        <p><img src="@/assets/logo-sahwa.svg" alt="" width="44" height="44">SAHWA</p>
        <span>{{ tx('Sistema para gimnasios: control de pagos, accesos y clases.', 'Gym software: payments, access and classes under control.') }}</span>
        <LangSwitch class="pie__idioma" />
      </div>
      <nav :aria-label="tx('Producto', 'Product')">
        <h3>{{ tx('Producto', 'Product') }}</h3>
        <a v-for="s in SECCIONES" :key="s.id" :href="`#${s.id}`" @click.prevent="irA(s.id)">{{ s.texto() }}</a>
      </nav>
      <nav :aria-label="tx('Tu cuenta', 'Your account')">
        <h3>{{ tx('Tu cuenta', 'Your account') }}</h3>
        <router-link :to="{ name: 'login' }">{{ tx('Iniciar sesión', 'Sign in') }}</router-link>
        <router-link :to="{ name: 'registrar-gimnasio' }">{{ tx('Registrar gimnasio', 'Register a gym') }}</router-link>
        <router-link :to="{ name: 'record' }">{{ tx('Registrarme como socio', 'Sign up as a member') }}</router-link>
      </nav>
      <div>
        <h3>{{ tx('Contacto', 'Contact') }}</h3>
        <a href="mailto:Sahwa@gmail.com">Sahwa@gmail.com</a>
      </div>
    </div>
    <p class="ld-wrap pie__fin">© {{ anio }} SAHWA. {{ tx('Todos los derechos reservados.', 'All rights reserved.') }}</p>
  </footer>
</template>

<style scoped>
.cta { background: var(--ff-primary); }
.cta .ld-wrap { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 32px; }
.cta .ld-titulo { max-width: 18ch; color: var(--ff-on-primary); }
.cta__btn { display: inline-flex; align-items: center; justify-content: center; min-height: 60px; padding: 0 34px; border-radius: 16px; color: #fff; font-size: 1.05rem; font-weight: 700; text-decoration: none; background: var(--ff-on-primary); }
.cta__btn:hover { background: var(--ff-surface-3); }
.cta__btn:focus-visible { outline: 3px solid var(--ff-on-primary); outline-offset: 4px; }
.pie { padding: clamp(48px, 5vw, 76px) clamp(20px, 4vw, 56px) 28px; background: var(--ff-bg); }
.pie__fila { display: grid; grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr)); gap: 36px; }
.pie__marca p { display: flex; align-items: center; gap: 12px; margin: 0 0 14px; font: 400 1.7rem/1 var(--ff-font-display); }
.pie__marca img { border-radius: 13px; box-shadow: 0 0 0 1px var(--ff-border); }
.pie__marca > span { display: block; max-width: 34ch; margin-bottom: 18px; color: var(--ff-text-2); line-height: 1.55; }
.pie__idioma { width: max-content; }
.pie__idioma :deep(.ff-lang__menu) { inset: auto auto calc(100% + 8px) 0; }
.pie h3 { margin: 0 0 8px; color: #fff; font: 700 1rem/1.4 var(--ff-font-body); }
.pie :is(nav, div) > a { display: flex; align-items: center; min-height: 40px; color: var(--ff-text-2); text-decoration: none; overflow-wrap: anywhere; }
.pie a:hover { color: #fff; text-decoration: underline; text-underline-offset: 4px; }
.pie a:focus-visible { outline: 2px solid var(--ff-primary); outline-offset: 2px; border-radius: 6px; }
.pie__fin { margin-top: 44px; padding-top: 22px; border-top: 1px solid var(--ff-border); color: var(--ff-text-3); font-size: 0.88rem; }
@media (max-width: 820px) { .pie__fila { grid-template-columns: repeat(2, minmax(0, 1fr)); } .pie__marca { grid-column: 1 / -1; } }
</style>
