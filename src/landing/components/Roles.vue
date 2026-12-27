<script setup lang="ts">
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import type { Captura } from '../capturas'
import Marco from './Marco.vue'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el, 0.08)
const roles = computed<{ de: Captura; nombre: string; frase: string; puntos: string[] }[]>(() => [
  { de: 'dueno-movil', nombre: tx('Propietario', 'Owner'), frase: tx('Decide con los números a la vista.', 'Decide with the numbers in sight.'),
    puntos: [tx('Ingresos y deudas al momento', 'Income and debts in real time'), tx('Todas las sucursales juntas', 'All locations together'), tx('Permisos para tu personal', 'Permissions for your staff')] },
  { de: 'pos-movil', nombre: tx('Recepción', 'Front desk'), frase: tx('Atiende sin filas ni libretas.', 'Serve without lines or notebooks.'),
    puntos: [tx('Entrada con QR', 'QR check-in'), tx('Cobro de membresías', 'Membership payments'), tx('Venta de productos', 'Product sales')] },
  { de: 'coach-movil', nombre: tx('Entrenador', 'Trainer'), frase: tx('Más tiempo con tu gente.', 'More time with your people.'),
    puntos: [tx('Rutinas a la medida', 'Tailored routines'), tx('Agenda y pase de lista', 'Schedule and roll call'), tx('Progreso de cada socio', 'Progress of each member')] },
  { de: 'socio-movil', nombre: tx('Socio', 'Member'), frase: tx('El gimnasio en su celular.', 'The gym on their phone.'),
    puntos: [tx('Rutinas y progreso', 'Routines and progress'), tx('Reserva de clases', 'Class booking'), tx('Pagos y vencimientos', 'Payments and due dates')] },
])
</script>

<template>
  <section id="experiencia-app" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <div class="rol__cab ld-in">
        <h2 class="ld-titulo">{{ tx('Una plataforma para cada necesidad', 'One platform for every need') }}</h2>
        <p class="ld-texto">{{ tx('Se abre en el navegador o se instala como aplicación en celular, tableta y computadora.', 'Open it in the browser or install it as an app on phone, tablet and computer.') }}</p>
      </div>
      <ul class="rol" tabindex="0" :aria-label="tx('Roles', 'Roles')">
        <li v-for="(r, i) in roles" :key="r.de" class="ld-in" :style="{ '--d': i + 1, '--tinte': `var(--ld-${['coral', 'rosa', 'coral', 'rosa'][i]})` }">
          <div class="rol__caja ld-luz"><Marco :de="r.de" movil :alt="`${r.nombre}: ${r.frase}`" /></div>
          <h3>{{ r.nombre }}</h3>
          <p>{{ r.frase }}</p>
          <ul><li v-for="p in r.puntos" :key="p">{{ p }}</li></ul>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.rol__caja { --c: var(--tinte); position: relative; aspect-ratio: 4 / 5; padding: 26px 13% 0; --lx: 50%; --ly: 100%; }
.rol__caja::before { content: ''; position: absolute; left: 50%; top: 58%; width: 150%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--c) 78%, transparent), color-mix(in srgb, var(--c) 20%, transparent) 70%, transparent); translate: -50% -50%; transition: scale 0.9s var(--ld-ease); scale: 0.6; }
.rol__caja :deep(.marco) { position: relative; transform: translateY(34px); transition: transform 0.7s var(--ld-ease); }
.visto .rol__caja::before { scale: 0.86; }
@media (hover: hover) { .rol > li:hover .rol__caja :deep(.marco) { transform: translateY(0) rotate(-1.6deg); } .rol > li:hover .rol__caja::before { scale: 1.1; } }
@media (prefers-reduced-motion: reduce) { .rol__caja :deep(.marco) { transition: none; } }
.rol__cab { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr); align-items: end; gap: 20px 56px; }
ul { margin: 0; padding: 0; list-style: none; }
.rol { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(18px, 2.4vw, 34px); margin-top: clamp(36px, 4.5vw, 64px); }
.rol h3 { margin: 26px 0 4px; color: #fff; font: 400 1.75rem/1.1 var(--ff-font-display); text-transform: uppercase; letter-spacing: 0.01em; }
.rol p { margin: 0 0 14px; color: #fff; font-weight: 500; }
.rol li li { padding: 9px 0; border-top: 1px solid var(--ff-border); color: var(--ff-text-2); font-size: 0.95rem; }
@media (max-width: 900px) {
  .rol__cab { grid-template-columns: minmax(0, 1fr); }
  .rol { grid-auto-flow: column; grid-template-columns: none; grid-auto-columns: min(74vw, 290px); overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; margin-inline: calc(-1 * clamp(20px, 4vw, 56px)); padding: 0 clamp(20px, 4vw, 56px) 12px; scroll-padding-inline: clamp(20px, 4vw, 56px); }
  .rol > li { scroll-snap-align: start; }
}
</style>
