<script setup lang="ts">
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import type { Captura } from '../capturas'
import Marco from './Marco.vue'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el, 0.05)
const pasos = computed<{ de: Captura; titulo: string; texto: string }[]>(() => [
  { de: 'pagos', titulo: tx('Organiza', 'Organize'), texto: tx('Clientes, pagos, personal, calendario y bitácora en orden. Abres una pantalla y ves a quién cobrarle hoy.', 'Clients, payments, staff, calendar and log in order. Open one screen and see who to charge today.') },
  { de: 'avisos', titulo: tx('Acompaña', 'Stay close'), texto: tx('Mensajes y alertas que llegan al celular de cada socio, a toda la sucursal o solo a los de una clase.', 'Messages and alerts that reach each member’s phone, the whole location or just one class.') },
  { de: 'estadisticas', titulo: tx('Analiza', 'Analyze'), texto: tx('Medidas, asistencias y racha de cada persona, para ver su avance y saber cuándo necesita un empujón.', 'Measurements, attendance and streak for each person, to see progress and know when they need a push.') },
  { de: 'rutinas', titulo: tx('Planifica', 'Plan'), texto: tx('Los entrenadores arman rutinas una vez y las asignan a uno o a varios socios, que las siguen en su aplicación.', 'Trainers build a routine once and assign it to one or more members, who follow it in their app.') },
])
</script>

<template>
  <section id="como-funciona" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Todo en conjunto', 'Everything together') }}</h2>
      <div class="ope">
        <article v-for="(p, i) in pasos" :key="p.de" class="ld-in" :style="{ '--d': (i % 2) + 1 }">
          <Marco :de="p.de" :alt="p.titulo" />
          <h3>{{ p.titulo }}</h3>
          <p>{{ p.texto }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ld-sec { padding-top: 0; }
.ope { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(40px, 5vw, 72px) clamp(20px, 3vw, 44px); margin-top: clamp(32px, 4vw, 56px); }
.ope h3 { margin: 24px 0 8px; color: #fff; font: 400 clamp(1.7rem, 2.4vw, 2.2rem) / 1.1 var(--ff-font-display); text-transform: uppercase; }
.ope p { margin: 0; max-width: 54ch; color: var(--ff-text-2); line-height: 1.6; }
@media (max-width: 720px) { .ope { grid-template-columns: minmax(0, 1fr); } }
</style>
