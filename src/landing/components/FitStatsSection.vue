<script setup lang="ts">
import { ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { IDIOMAS } from '@/i18n/traducir'
import { COLOR_PRESETS_MAP } from '@/theme/themePresets'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el)
// Solo cifras que se pueden comprobar en el propio sistema.
const temas = Object.keys(COLOR_PRESETS_MAP).length
</script>

<template>
  <section id="resultados" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap res">
      <h2 class="ld-titulo ld-in">{{ tx('Haz crecer tu negocio sin límites', 'Grow your business without limits') }}</h2>
      <dl>
        <div class="ld-in" style="--d: 1"><dt>1</dt><dd>{{ tx('cuenta para todas tus sucursales y tu personal', 'account for all your locations and staff') }}</dd></div>
        <div class="ld-in" style="--d: 2"><dt>6</dt><dd>{{ tx('roles, y cada persona ve solo lo que le toca', 'roles, and each person sees only what they need') }}</dd></div>
        <div class="ld-in" style="--d: 3"><dt>{{ IDIOMAS.length }}</dt><dd>{{ tx('idiomas, para atender a socios de cualquier país', 'languages, to serve members from any country') }}</dd></div>
        <div class="ld-in" style="--d: 4"><dt>{{ temas }}</dt><dd>{{ tx('temas de color para que se vea como tu gimnasio', 'color themes so it looks like your gym') }}</dd></div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.ld-sec { border-block: 1px solid var(--ff-border); background: var(--ff-bg-raised); }
.res { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); align-items: center; gap: 32px clamp(32px, 6vw, 96px); }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(28px, 4vw, 52px) clamp(20px, 3vw, 44px); margin: 0; }
dt { color: #fff; font: 400 clamp(4rem, 7.5vw, 6.6rem) / 1 var(--ff-font-display); }
dd { margin: 12px 0 0; color: var(--ff-text-2); line-height: 1.5; text-wrap: pretty; }
@media (max-width: 900px) { .res { grid-template-columns: minmax(0, 1fr); } }
</style>
