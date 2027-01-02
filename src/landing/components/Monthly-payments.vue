<script setup lang="ts">
import { ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { PLANES, periodoTexto, precioTexto } from '../planes'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el, 0.08)
const prueba = PLANES.find((p) => p.tipo === 'prueba')!
const meses = PLANES.filter((p) => p.tipo === 'mes')
const unicos = PLANES.filter((p) => p.tipo === 'unico')
const alta = (id: string) => ({ name: 'registrar-gimnasio', query: { plan: id } })
</script>

<template>
  <section id="mensualidades" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Mensualidades y sistemas', 'Monthly plans and systems') }}</h2>

      <div class="pre__prueba ld-in" style="--d: 1">
        <strong>{{ prueba.nombre() }}</strong>
        <ul><li v-for="t in prueba.incluye()" :key="t">{{ t }}</li></ul>
        <router-link class="pre__btn" :to="alta(prueba.id)">{{ tx('Comenzar gratis', 'Start for free') }}</router-link>
      </div>

      <div class="pre">
        <article v-for="(p, i) in [...meses, ...unicos]" :key="p.id" class="ld-luz ld-in" :class="{ claro: p.destacado, ancho: p.tipo === 'unico' }" :style="{ '--d': (i % 4) + 1, '--c': `var(--ld-${['coral', 'coral', 'coral', 'rosa', 'rosa', 'rosa'][i % 6]})` }">
          <header>
            <h3>{{ p.nombre() }}<small v-if="p.destacado">{{ tx('El más completo', 'Most complete') }}</small></h3>
            <p v-if="p.para" class="pre__para">{{ p.para() }}</p>
            <p class="pre__precio">{{ precioTexto(p) }}<span>{{ periodoTexto(p) }}</span></p>
          </header>
          <ul>
            <li v-for="t in p.incluye()" :key="t"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>{{ t }}</li>
            <li v-for="t in p.sin?.() ?? []" :key="`sin-${t}`" class="no"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M7 12h10" /></svg><span class="pre__oculto">{{ tx('No incluye:', 'Not included:') }} </span>{{ t }}</li>
          </ul>
          <router-link class="pre__btn" :to="alta(p.id)" :aria-label="`${p.tipo === 'unico' ? tx('Adquirir', 'Get it') : tx('Elegir', 'Choose')} ${p.nombre()}`">{{ p.tipo === 'unico' ? tx('Adquirir', 'Get it') : tx('Elegir', 'Choose') }}</router-link>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
ul { margin: 0; padding: 0; list-style: none; }
.pre__prueba { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px 32px; margin-top: clamp(30px, 4vw, 52px); padding: 20px 24px; border-radius: 20px; box-shadow: inset 0 0 0 1px var(--ff-border-strong); }
.pre__prueba strong { color: #fff; font-size: 1.2rem; }
.pre__prueba ul { display: flex; flex: 1; flex-wrap: wrap; gap: 6px 28px; color: var(--ff-text-2); }
.pre { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-top: 16px; }
.pre article { display: flex; flex-direction: column; gap: 24px; padding: clamp(22px, 2vw, 30px); }
.pre .ancho { grid-column: span 2; }
.pre h3 { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin: 0; color: #fff; font: 700 1.15rem/1.2 var(--ff-font-body); }
.pre h3 small { font-size: 0.8rem; font-weight: 600; }
.pre__para { margin: 6px 0 0; color: var(--ff-text-2); font-size: 0.92rem; line-height: 1.35; }
.pre__precio { margin: 18px 0 0; color: #fff; font: 400 clamp(2.7rem, 3.6vw, 3.6rem) / 1 var(--ff-font-display); font-variant-numeric: tabular-nums; }
.pre__precio span { display: block; margin-top: 8px; color: var(--ff-text-2); font: 500 0.88rem/1.3 var(--ff-font-body); }
.pre article > ul { display: grid; align-content: start; gap: 11px; flex: 1; color: var(--ff-text); font-size: 0.95rem; line-height: 1.4; }
.pre .ancho > ul { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px 20px; }
.pre article li { display: flex; align-items: flex-start; gap: 10px; }
.pre article { transition: opacity 0.8s var(--ld-ease), transform 1s var(--ld-ease), translate 0.4s var(--ld-ease), box-shadow 0.3s ease; }
@media (hover: hover) { .pre article:hover { translate: 0 -8px; box-shadow: inset 0 0 0 2px var(--c); } }
.pre article svg { flex: none; width: 20px; height: 20px; margin-top: 0; padding: 4px; border-radius: 50%; color: var(--ld-tinta); background: var(--c); }
.pre article .no svg { color: inherit; background: none; }
.pre .no { color: var(--ff-text-3); }
.pre__oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.pre__btn { display: flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 24px; border-radius: 14px; color: #fff; font-weight: 700; text-decoration: none; box-shadow: inset 0 0 0 1px var(--ff-border-strong); transition: background-color 0.2s ease, color 0.2s ease; }
.pre__btn:hover, .pre__prueba .pre__btn { color: var(--ff-on-primary); background: var(--ff-primary); }
.pre__prueba .pre__btn:hover { background: var(--ff-primary-hover); }
.pre__btn:focus-visible { outline: 3px solid var(--ff-primary); outline-offset: 3px; }
.pre .claro { background: linear-gradient(160deg, color-mix(in srgb, var(--ld-rosa) 62%, var(--ff-bg)), color-mix(in srgb, var(--ld-coral) 50%, var(--ff-bg)) 58%, color-mix(in srgb, var(--ld-coral) 22%, var(--ff-bg))); }
.claro .pre__para, .claro .pre__precio span, .pre .claro > ul { color: #fff; }
.claro .pre__btn { color: var(--ff-on-primary); background: var(--ff-primary); }
.claro .pre__btn:hover { background: var(--ff-primary-hover); }
@media (max-width: 1020px) { .pre { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 620px) { .pre, .pre .ancho > ul { grid-template-columns: minmax(0, 1fr); } .pre .ancho { grid-column: auto; } .pre__prueba .pre__btn { width: 100%; } .pre__prueba ul { flex: 1 0 100%; flex-direction: column; } }
</style>
