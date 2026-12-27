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
        <article class="ben__c qr ld-luz ld-in" style="--d: 1">
          <div>
            <h3>{{ tx('Entran con su QR', 'They walk in with their QR') }}</h3>
            <p>{{ tx('La asistencia se registra sola y sabes quién tiene la membresía al corriente antes de que pase.', 'Attendance records itself, and you know whose membership is up to date before they come in.') }}</p>
          </div>
          <div class="ben__lee" aria-hidden="true"><svg class="ben__qr" viewBox="0 0 21 21" shape-rendering="crispEdges" aria-hidden="true">
            <rect v-for="([x, y]) in puntos" :key="`${x}-${y}`" :x="x" :y="y" width="1" height="1" />
            <g v-for="[x, y] in [[0, 0], [14, 0], [0, 14]]" :key="`e${x}${y}`" fill="none" stroke="currentColor"><rect :x="x! + 0.5" :y="y! + 0.5" width="6" height="6" /><rect :x="x! + 2" :y="y! + 2" width="3" height="3" fill="currentColor" stroke="none" /></g>
          </svg><u /><b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>{{ tx('Puede pasar', 'Good to go') }}</b></div>
        </article>
        <article class="ben__c menta ld-luz ld-in" style="--d: 2">
          <div class="ben__barras" aria-hidden="true"><i v-for="(b, i) in barras" :key="i" :style="{ height: `${b}%`, '--i': i }" /></div>
          <div>
            <h3>{{ tx('Tus cuentas, claras', 'Your numbers, clear') }}</h3>
            <p>{{ tx('Ingresos, deudores y cortes calculados al momento, con avisos antes de que alguien se atrase.', 'Income, overdue members and due dates worked out on the spot, with alerts before anyone falls behind.') }}</p>
          </div>
        </article>
        <article class="ben__c menta ld-luz ld-in" style="--d: 1">
          <div class="ben__chat" aria-hidden="true">
            <span>{{ tx('¿Quién vence esta semana?', 'Who expires this week?') }}</span>
            <span class="es-ia">{{ tx('4 socios. ¿Les aviso?', '4 members. Shall I let them know?') }}</span>
          </div>
          <div>
            <h3>{{ tx('Un asistente que responde', 'An assistant that answers') }}</h3>
            <p>{{ tx('Pregúntale por socios, pagos o ventas con tus palabras, o háblale.', 'Ask about members, payments or sales in your own words, or just talk to it.') }}</p>
          </div>
        </article>
        <article class="ben__c azul ld-luz ld-in" style="--d: 2">
          <div class="ben__racha" aria-hidden="true"><i v-for="n in 7" :key="n" :class="{ no: n === 3 }" :style="{ '--i': n }"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path v-if="n !== 3" d="m6 12.5 4 4 8-9" /></svg></i></div>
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
.ben { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 18px; margin-top: clamp(32px, 4vw, 56px); }
.ben__c { grid-column: span 5; position: relative; display: flex; flex-direction: column; justify-content: space-between; gap: 34px; min-height: 380px; padding: clamp(24px, 2.8vw, 42px); }
.ben__c:nth-child(1), .ben__c:nth-child(4) { grid-column: span 7; }
.qr, .azul { --c: var(--ld-azul); } .menta { --c: var(--ld-menta); }
.ben__c:nth-child(3) { --lx: 0%; } .ben__c:nth-child(4) { --ly: 100%; }
.ben h3 { margin: 0 0 10px; color: inherit; font: 700 clamp(1.5rem, 1.2rem + 1.1vw, 2.2rem) / 1.12 var(--ff-font-body); letter-spacing: -0.03em; }
.ben p { margin: 0; max-width: 42ch; color: var(--ff-text); line-height: 1.55; }
.ben__c.qr { flex-direction: row; align-items: center; }
/* Lector: la línea baja, reconoce el código y da el paso. */
.ben__lee { position: relative; flex: none; width: clamp(170px, 19vw, 262px); padding: 20px; border-radius: 26px; background: #fff; }
.ben__qr { display: block; width: 100%; color: var(--ld-tinta); fill: currentColor; }
.ben__lee u { position: absolute; left: 10px; right: 10px; top: 12px; height: 4px; border-radius: 4px; background: var(--c); box-shadow: 0 0 22px 5px var(--c); animation: lee 4.6s ease-in-out infinite; }
.ben__lee b { position: absolute; left: 50%; bottom: -16px; display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 99px; color: #fff; background: var(--ld-tinta); font-size: 0.92rem; white-space: nowrap; translate: -50% 0; animation: pasa 4.6s cubic-bezier(0.3, 1.5, 0.5, 1) infinite; }
.ben__lee b svg { width: 18px; color: var(--ld-lima); }
@keyframes lee { 0% { transform: none; opacity: 0; } 8% { opacity: 1; } 30% { transform: translateY(clamp(150px, 17vw, 236px)); } 52% { transform: none; opacity: 1; } 58%, 100% { transform: none; opacity: 0; } }
@keyframes pasa { 0%, 50% { transform: scale(0.5); opacity: 0; } 60%, 94% { transform: none; opacity: 1; } 100% { transform: scale(0.9); opacity: 0; } }
.ben__barras { display: flex; align-items: flex-end; gap: 10px; height: 160px; }
.ben__barras i { flex: 1; border-radius: 9px; background: linear-gradient(color-mix(in srgb, var(--c) 72%, transparent), color-mix(in srgb, var(--c) 16%, transparent)); transform: scaleY(0); transform-origin: bottom; transition: transform 1s cubic-bezier(0.3, 1.3, 0.5, 1) calc(var(--i) * 0.09s + 0.35s); }
.ben__barras i:last-child { background: linear-gradient(#fff, var(--c)); }
.visto .ben__barras i { transform: none; }
.ben__chat { display: grid; gap: 10px; }
.ben__chat span { justify-self: end; max-width: 88%; padding: 14px 19px; border-radius: 20px 20px 5px 20px; color: var(--ff-on-primary); font-weight: 600; background: var(--ff-primary); }
.ben__chat .es-ia { justify-self: start; border-radius: 20px 20px 20px 5px; color: #fff; background: color-mix(in srgb, var(--c) 34%, var(--ff-bg-raised)); }
.visto .ben__chat span { animation: dice 7s cubic-bezier(0.3, 1.4, 0.5, 1) infinite both; }
.visto .ben__chat .es-ia { animation-name: responde; }
@keyframes dice { 0% { transform: translateY(16px) scale(0.8); opacity: 0; } 8%, 92% { transform: none; opacity: 1; } 100% { opacity: 0; } }
@keyframes responde { 0%, 20% { transform: translateY(16px) scale(0.8); opacity: 0; } 28%, 92% { transform: none; opacity: 1; } 100% { opacity: 0; } }
.ben__racha { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: clamp(6px, 1vw, 14px); }
.ben__racha i { display: grid; place-items: center; aspect-ratio: 1; border-radius: 50%; color: var(--ld-tinta); background: linear-gradient(160deg, color-mix(in srgb, var(--c) 55%, #fff), var(--c)); transform: scale(0); transition: transform 0.7s cubic-bezier(0.3, 1.7, 0.5, 1) calc(var(--i) * 0.13s + 0.3s); }
.ben__racha i.no { background: transparent; box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--c) 70%, transparent); }
.visto .ben__racha i { transform: none; }
.ben__racha svg { width: 46%; }
@media (max-width: 900px) { .ben__c, .ben__c:nth-child(n) { grid-column: 1 / -1; min-height: 0; } }
@media (max-width: 560px) { .ben__c.qr { flex-direction: column-reverse; align-items: flex-start; } .ben__lee { align-self: center; width: 240px; margin-bottom: 12px; } }
@media (prefers-reduced-motion: reduce) { .ben__lee u { display: none; } }
</style>
