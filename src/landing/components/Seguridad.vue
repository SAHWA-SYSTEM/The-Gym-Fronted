<script setup lang="ts">
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import candado from '@/assets/portada/acceso/candado.webp'
import { useAparecer } from './useAparecer'
import { useAvance } from './useAvance'

const el = ref<HTMLElement | null>(null)
const caja = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el, 0.1)
useAvance(caja)
const puntos = computed(() => [
  [tx('Contraseñas que nadie puede leer', 'Passwords nobody can read'), tx('Se guardan cifradas en un solo sentido, ni nosotros las vemos.', 'They are stored with one-way encryption, not even we can see them.')],
  [tx('Verificación en dos pasos', 'Two-step verification'), tx('Un código de tu celular además de la contraseña, si quieres activarla.', 'A code from your phone on top of your password, if you turn it on.')],
  [tx('Cada gimnasio, por separado', 'Each gym kept apart'), tx('La base de datos no deja que un gimnasio lea lo de otro.', 'The database does not let one gym read another one’s data.')],
  [tx('Todo queda anotado', 'Everything is logged'), tx('La bitácora guarda quién cobró, editó o borró, y a qué hora.', 'The log keeps who charged, edited or deleted, and when.')],
])
</script>

<template>
  <section id="seguridad" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <div ref="caja" class="seg">
        <div class="seg__foto"><img :src="candado" alt="" width="1240" height="1560" loading="lazy" decoding="async"></div>
        <div class="seg__texto">
          <h2 class="ld-titulo ld-in">{{ tx('Tus datos, bajo llave', 'Your data, under lock and key') }}</h2>
          <dl><div v-for="([a, b], i) in puntos" :key="a" class="ld-in" :style="{ '--d': i + 1 }"><dt>{{ a }}</dt><dd>{{ b }}</dd></div></dl>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.seg { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); overflow: hidden; border-radius: clamp(20px, 2.4vw, 32px); background: var(--ff-bg-raised); box-shadow: inset 0 0 0 1px var(--ff-border); }
.seg__foto { position: relative; min-height: 420px; overflow: hidden; }
.seg__foto img { position: absolute; left: 0; top: -8%; width: 100%; height: 116%; object-fit: cover; object-position: 50% 30%; transform: translate3d(0, calc((var(--p, 1) - 0.6) * -7%), 0); }
.seg__foto::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent 62%, var(--ff-bg-raised)); }
.seg__texto { padding: clamp(32px, 5vw, 76px) clamp(24px, 4.4vw, 68px); }
.seg .ld-titulo { font-size: clamp(2.4rem, 4.4vw, 4rem); }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 30px 34px; margin: clamp(28px, 3.4vw, 46px) 0 0; }
dt { margin-bottom: 6px; color: #fff; font-size: 1.1rem; font-weight: 700; line-height: 1.3; }
dd { margin: 0; color: var(--ff-text-2); line-height: 1.55; }
@media (max-width: 900px) { .seg { grid-template-columns: minmax(0, 1fr); } .seg__foto { min-height: min(92vw, 460px); } .seg__foto::after { background: linear-gradient(0deg, var(--ff-bg-raised), transparent 40%); } }
@media (max-width: 560px) { dl { grid-template-columns: minmax(0, 1fr); gap: 22px; } }
</style>
