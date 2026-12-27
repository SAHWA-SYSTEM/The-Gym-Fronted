<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto, activo } = useAparecer(el, 0.1)
// Demostración: lo que se escribe a la izquierda queda guardado así, ilegible.
const LETRAS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789+/$'
const revuelto = () => Array.from({ length: 44 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')
const guardada = ref(revuelto())
let reloj = 0
watch(activo, (a) => { window.clearInterval(reloj); if (a && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) reloj = window.setInterval(() => { guardada.value = revuelto() }, 110) })
onBeforeUnmount(() => window.clearInterval(reloj))
const bitacora = computed(() => [
  ['9:32', tx('Recepción cobró una mensualidad', 'Front desk took a monthly payment'), 'azul'],
  ['11:05', tx('Gerente cambió un horario', 'Manager changed a schedule'), 'menta'],
  ['13:40', tx('Entrenador asignó una rutina', 'Trainer assigned a routine'), 'azul'],
])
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
      <div class="seg">
        <div class="seg__demo ld-luz" aria-hidden="true">
          <svg class="seg__candado" viewBox="0 0 120 140" fill="none"><path d="M34 62V42a26 26 0 0 1 52 0v20" stroke="currentColor" stroke-width="13" stroke-linecap="round" /><rect x="12" y="60" width="96" height="74" rx="22" fill="currentColor" /><path d="M60 88v20" stroke="var(--ld-azul)" stroke-width="11" stroke-linecap="round" /></svg>
          <div class="seg__clave"><small>{{ tx('Tú escribes', 'You type') }}</small><b>••••••••••</b><small>{{ tx('Nosotros guardamos', 'We store') }}</small><code>{{ guardada }}</code></div>
          <ul><li v-for="([h, t, c], i) in bitacora" :key="h" :style="{ '--i': i }"><i :style="{ background: `var(--ld-${c})` }" /><b>{{ h }}</b>{{ t }}</li></ul>
        </div>
        <div class="seg__texto">
          <h2 class="ld-titulo ld-in">{{ tx('Tus datos, bajo llave', 'Your data, under lock and key') }}</h2>
          <dl><div v-for="([a, b], i) in puntos" :key="a" class="ld-in" :style="{ '--d': i + 1 }"><dt>{{ a }}</dt><dd>{{ b }}</dd></div></dl>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.seg { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); overflow: hidden; border-radius: clamp(20px, 2.4vw, 32px); background: color-mix(in srgb, var(--ff-bg-raised) 72%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ld-azul) 24%, transparent); }
.seg__demo { position: relative; display: grid; align-content: center; gap: 16px; min-width: 0; padding: clamp(26px, 3.4vw, 52px); --lx: 0%; border-radius: 0; box-shadow: none; }
.seg__candado { width: 118px; margin-bottom: 6px; color: #fff; }
.seg__candado path:first-child { transform: translateY(-16px); transition: transform 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) 0.9s; }
.visto .seg__candado path:first-child { transform: none; }
.seg__clave { display: grid; gap: 3px; min-width: 0; padding: 18px 20px; border-radius: 20px; background: color-mix(in srgb, var(--ld-azul) 20%, var(--ff-bg)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ld-azul) 42%, transparent); }
.seg__clave small { font-size: 0.82rem; font-weight: 600; opacity: 0.72; }
.seg__clave b { margin-bottom: 10px; font-size: 1.5rem; line-height: 1; letter-spacing: 0.08em; }
.seg__clave code { overflow: hidden; font: 600 0.98rem/1.4 ui-monospace, monospace; text-overflow: clip; white-space: nowrap; }
.seg__demo ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.seg__demo li { display: flex; align-items: center; gap: 11px; padding: 12px 16px; border-radius: 14px; color: #fff; background: color-mix(in srgb, var(--ff-bg) 72%, transparent); font-size: 0.92rem; opacity: 0; transform: translateX(-30px); transition: opacity 0.5s ease calc(var(--i) * 0.2s + 0.9s), transform 0.7s var(--ld-ease) calc(var(--i) * 0.2s + 0.9s); }
.seg__demo li i { flex: none; width: 10px; height: 10px; border-radius: 50%; }
.seg__demo li b { flex: none; font-variant-numeric: tabular-nums; }
.visto .seg__demo li { opacity: 1; transform: none; }
.seg__texto { padding: clamp(32px, 5vw, 76px) clamp(24px, 4.4vw, 68px); }
.seg .ld-titulo { font-size: clamp(2.4rem, 4.4vw, 4rem); }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 30px 34px; margin: clamp(28px, 3.4vw, 46px) 0 0; }
dt { margin-bottom: 6px; color: #fff; font-size: 1.1rem; font-weight: 700; line-height: 1.3; }
dd { margin: 0; color: var(--ff-text-2); line-height: 1.55; }
@media (max-width: 900px) { .seg { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 560px) { dl { grid-template-columns: minmax(0, 1fr); gap: 22px; } }
</style>
