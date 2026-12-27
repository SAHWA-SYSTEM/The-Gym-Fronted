<script setup lang="ts">
import { ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el, 0.1)

// Dibujo con aspecto de QR (decorativo: no se puede leer).
const esquina = (x: number, y: number) => (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)
const puntos = Array.from({ length: 441 }, (_, i) => [i % 21, Math.floor(i / 21)] as const)
  .filter(([x, y]) => !esquina(x, y) && (x * 7 + y * 11 + x * y * 3) % 5 < 2)
const barras = [38, 56, 44, 70, 52, 84, 100]
</script>

<template>
  <section id="beneficios" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Diseñado para llevar tu gym al siguiente nivel', 'Built to take your gym to the next level') }}</h2>
      <div class="ben">
        <article class="ben__c claro ld-in" style="--d: 1">
          <div>
            <h3>{{ tx('Entran con su QR o su rostro', 'They walk in with a QR or their face') }}</h3>
            <p>{{ tx('La asistencia se registra sola y sabes quién tiene la membresía al corriente antes de que pase.', 'Attendance records itself, and you know whose membership is up to date before they come in.') }}</p>
          </div>
          <svg class="ben__qr" viewBox="0 0 21 21" shape-rendering="crispEdges" aria-hidden="true">
            <rect v-for="([x, y]) in puntos" :key="`${x}-${y}`" :x="x" :y="y" width="1" height="1" />
            <g v-for="[x, y] in [[0, 0], [14, 0], [0, 14]]" :key="`e${x}${y}`" fill="none" stroke="currentColor"><rect :x="x! + 0.5" :y="y! + 0.5" width="6" height="6" /><rect :x="x! + 2" :y="y! + 2" width="3" height="3" fill="currentColor" stroke="none" /></g>
          </svg>
        </article>
        <article class="ben__c ld-in" style="--d: 2">
          <div class="ben__barras" aria-hidden="true"><i v-for="(b, i) in barras" :key="i" :style="{ height: `${b}%` }" /></div>
          <div>
            <h3>{{ tx('Tus cuentas, claras', 'Your numbers, clear') }}</h3>
            <p>{{ tx('Ingresos, deudores y cortes calculados al momento, con avisos antes de que alguien se atrase.', 'Income, overdue members and due dates worked out on the spot, with alerts before anyone falls behind.') }}</p>
          </div>
        </article>
        <article class="ben__c ld-in" style="--d: 1">
          <div class="ben__chat" aria-hidden="true">
            <span>{{ tx('¿Quién vence esta semana?', 'Who expires this week?') }}</span>
            <span class="es-ia">{{ tx('4 socios. ¿Les aviso?', '4 members. Shall I let them know?') }}</span>
          </div>
          <div>
            <h3>{{ tx('Un asistente que responde', 'An assistant that answers') }}</h3>
            <p>{{ tx('Pregúntale por socios, pagos o ventas con tus palabras, o háblale.', 'Ask about members, payments or sales in your own words, or just talk to it.') }}</p>
          </div>
        </article>
        <article class="ben__c ld-in" style="--d: 2">
          <div class="ben__racha" aria-hidden="true"><i v-for="n in 7" :key="n" :class="{ no: n === 3 }"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path v-if="n !== 3" d="m6 12.5 4 4 8-9" /></svg></i></div>
          <div>
            <h3>{{ tx('Socios que regresan', 'Members who come back') }}</h3>
            <p>{{ tx('Rachas, una mascota que crece con cada visita, rutinas y avisos personales.', 'Streaks, a pet that grows with every visit, routines and personal alerts.') }}</p>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
#beneficios { padding-top: clamp(84px, 10vw, 150px); }
.ld-titulo { max-width: 17ch; }
.ben { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 16px; margin-top: clamp(32px, 4vw, 56px); }
.ben__c { grid-column: span 5; display: flex; flex-direction: column; justify-content: space-between; gap: 34px; min-height: 340px; padding: clamp(24px, 2.6vw, 38px); border-radius: 24px; background: var(--ff-surface); box-shadow: inset 0 0 0 1px var(--ff-border); }
.ben__c:nth-child(1), .ben__c:nth-child(4) { grid-column: span 7; }
.ben h3 { margin: 0 0 10px; color: #fff; font: 700 clamp(1.4rem, 1.2rem + 0.8vw, 1.9rem) / 1.15 var(--ff-font-body); letter-spacing: -0.025em; }
.ben p { margin: 0; max-width: 44ch; color: var(--ff-text-2); line-height: 1.6; }
.ben__c.claro { flex-direction: row; align-items: center; background: var(--ff-primary); }
.claro h3 { color: var(--ff-on-primary); }
.claro p { color: var(--ff-tinta-2); }
.ben__qr { flex: none; width: clamp(150px, 17vw, 236px); color: var(--ff-on-primary); fill: currentColor; }
.ben__barras { display: flex; align-items: flex-end; gap: 9px; height: 130px; }
.ben__barras i { flex: 1; border-radius: 7px; background: var(--ff-surface-3); transform-origin: bottom; }
.ben__barras i:last-child { background: var(--ff-primary); }
.ben__chat { display: grid; gap: 10px; }
.ben__chat span { justify-self: end; max-width: 88%; padding: 13px 17px; border-radius: 18px 18px 5px 18px; color: var(--ff-text); font-weight: 500; background: var(--ff-surface-3); }
.ben__chat .es-ia { justify-self: start; border-radius: 18px 18px 18px 5px; color: var(--ff-on-primary); background: var(--ff-primary); }
.ben__racha { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: clamp(6px, 1vw, 14px); }
.ben__racha i { display: grid; place-items: center; aspect-ratio: 1; border-radius: 50%; color: var(--ff-on-primary); background: var(--ff-primary); }
.ben__racha i.no { background: transparent; box-shadow: inset 0 0 0 2px var(--ff-surface-3); }
.ben__racha svg { width: 46%; }
@media (max-width: 900px) {
  .ben__c, .ben__c:nth-child(n) { grid-column: 1 / -1; min-height: 0; }
}
@media (max-width: 560px) { .ben__c.claro { flex-direction: column-reverse; align-items: flex-start; } }
</style>
