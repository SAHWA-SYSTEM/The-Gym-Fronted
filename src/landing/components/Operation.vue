<script setup lang="ts">
// Todo lo que hace SAHWA: a la izquierda se lee, a la derecha la pantalla cambia sola con lo que se está leyendo.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { tx } from '@/composables/useUiLang'
import type { Captura } from '../capturas'
import Marco from './Marco.vue'
import { useAparecer } from './useAparecer'
import { tono } from '../tono'

const el = ref<HTMLElement | null>(null)
const { visto, activo: aLaVista } = useAparecer(el, 0.02)
const activo = ref(0)
const COLORES = ['coral', 'menta', 'sol', 'azul', 'rosa', 'lima', 'coral', 'menta']
// La luz del fondo toma el color de lo que se está leyendo.
watch(activo, (i) => { if (aLaVista.value) tono.value = [COLORES[i]!, COLORES[(i + 3) % 6]!] })
const pasos = computed<{ de: Captura; titulo: string; texto: string; puntos: string[] }[]>(() => [
  { de: 'pagos', titulo: tx('Pagos y membresías', 'Payments and memberships'), texto: tx('Abres una pantalla y ves a quién cobrarle hoy, quién va al corriente y quién ya se atrasó.', 'Open one screen and see who to charge today, who is up to date and who is behind.'), puntos: [tx('Planes, promociones y descuentos', 'Plans, promotions and discounts'), tx('Recibo de cada cobro', 'A receipt for every payment'), tx('Fecha de corte calculada sola', 'Due dates worked out for you')] },
  { de: 'asistencia', titulo: tx('Entrada y asistencia', 'Check-in and attendance'), texto: tx('El socio muestra su QR, la cámara lo lee y en un segundo sabes si puede pasar.', 'The member shows their QR, the camera reads it and in a second you know if they can come in.'), puntos: [tx('Sirve la cámara de un celular o una tableta', 'Works with a phone or tablet camera'), tx('Avisa si la membresía venció', 'Warns if the membership has expired'), tx('Historial de visitas por persona', 'Visit history for each person')] },
  { de: 'agenda', titulo: tx('Clases y reservas', 'Classes and bookings'), texto: tx('Publicas la semana una vez y tus socios apartan su lugar desde el celular.', 'Publish the week once and your members book their spot from their phone.'), puntos: [tx('Cupo por clase', 'Capacity for each class'), tx('Entrenador y horario asignados', 'Trainer and time assigned'), tx('Pase de lista al empezar', 'Roll call at the start')] },
  { de: 'pos', titulo: tx('Punto de venta', 'Point of sale'), texto: tx('Agua, suplementos, playeras: lo cobras en el mismo lugar y el inventario baja solo.', 'Water, supplements, shirts: charge for it in the same place and stock goes down by itself.'), puntos: [tx('Productos con foto y existencias', 'Products with photo and stock'), tx('Apartados con anticipo', 'Layaway with a deposit'), tx('Corte de caja por turno', 'Cash count for each shift')] },
  { de: 'rutinas', titulo: tx('Entrenadores y rutinas', 'Trainers and routines'), texto: tx('Los entrenadores arman una rutina y la asignan a uno o a varios socios, que la siguen en su aplicación.', 'Trainers build a routine and assign it to one or more members, who follow it in their app.'), puntos: [tx('Ejercicios con series y repeticiones', 'Exercises with sets and reps'), tx('Objetivo y nivel por persona', 'Goal and level for each person'), tx('Mensajes entre socio y entrenador', 'Messages between member and trainer')] },
  { de: 'estadisticas', titulo: tx('Progreso de cada socio', 'Progress of each member'), texto: tx('Medidas, asistencias y racha en un solo lugar, para saber cuándo alguien necesita un empujón.', 'Measurements, attendance and streak in one place, so you know when someone needs a push.'), puntos: [tx('Medidas con su evolución', 'Measurements over time'), tx('Racha y mascota que crece', 'A streak and a pet that grows'), tx('Metas personales', 'Personal goals')] },
  { de: 'avisos', titulo: tx('Avisos que sí se leen', 'Alerts people actually read'), texto: tx('Le escribes a una persona, a una clase o a toda la sucursal, y el mensaje llega a su cuenta.', 'Write to one person, one class or the whole location, and the message reaches their account.'), puntos: [tx('Recordatorio antes de vencer', 'Reminder before expiring'), tx('Avisos del gimnasio con imagen', 'Gym announcements with an image'), tx('Cada quien elige su sonido', 'Everyone picks their own sound')] },
  { de: 'ingresos', titulo: tx('Reportes y corte del día', 'Reports and daily totals'), texto: tx('Cuánto entró, por dónde y en qué sucursal, sin sumar nada a mano.', 'How much came in, from where and at which location, with nothing to add up by hand.'), puntos: [tx('Por día, semana, mes o año', 'By day, week, month or year'), tx('Descarga en Excel', 'Excel download'), tx('Bitácora de quién hizo cada cambio', 'A log of who made each change')] },
])

const filas = ref<HTMLElement[]>([])
let io: IntersectionObserver | null = null
onMounted(() => {
  if (!('IntersectionObserver' in window)) return
  io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) activo.value = filas.value.indexOf(e.target as HTMLElement) }), { rootMargin: '-45% 0px -50% 0px' })
  filas.value.forEach((f) => io!.observe(f))
})
onBeforeUnmount(() => io?.disconnect())
</script>

<template>
  <section id="como-funciona" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap">
      <h2 class="ld-titulo ld-in">{{ tx('Todo lo que hace por ti', 'Everything it does for you') }}</h2>
      <div class="ope">
        <ol class="ope__lista">
          <li v-for="(p, i) in pasos" :key="p.de" ref="filas" :class="{ activo: activo === i }" :style="{ '--c': `var(--ld-${COLORES[i]})` }">
            <Marco class="ope__cel" :de="p.de" :alt="p.titulo" />
            <h3>{{ p.titulo }}</h3>
            <p>{{ p.texto }}</p>
            <ul><li v-for="t in p.puntos" :key="t"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>{{ t }}</li></ul>
          </li>
        </ol>
        <div class="ope__fijo" aria-hidden="true">
          <div class="ope__pila" :style="{ '--c': `var(--ld-${COLORES[activo]})` }"><Marco v-for="(p, i) in pasos" :key="p.de" :de="p.de" alt="" :class="{ ver: activo === i, paso: i < activo }" /></div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ope { display: grid; grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr); gap: clamp(32px, 5vw, 80px); }
ol, ul { margin: 0; padding: 0; list-style: none; }
.ope__lista > li { display: flex; flex-direction: column; justify-content: center; min-height: 74vh; opacity: 0.28; transition: opacity 0.5s ease; }
.ope__lista > li.activo { opacity: 1; }
h3 { margin: 0 0 14px; color: #fff; font: 400 clamp(2rem, 3.1vw, 3rem) / 1.12 var(--ff-font-display); text-transform: uppercase; text-wrap: balance; }
.ope p { margin: 0 0 22px; max-width: 44ch; color: var(--ff-text); font-size: 1.08rem; line-height: 1.6; }
.ope ul li { display: flex; align-items: flex-start; gap: 12px; padding: 6px 0; color: var(--ff-text-2); line-height: 1.45; }
.ope ul svg { flex: none; width: 24px; height: 24px; margin-top: -1px; padding: 5px; border-radius: 50%; color: var(--ld-tinta); background: var(--c); }
.ope__fijo { position: sticky; top: 72px; display: grid; align-items: center; height: calc(100vh - 72px); }
.ope__pila { --luz: var(--c); transition: --luz 0.8s ease; display: grid; margin-right: calc(-1 * clamp(0px, 4vw, 64px)); perspective: 1400px; }
.ope__pila::before { content: ''; grid-area: 1 / 1; margin: -7% 12% -7% -6%; border-radius: 40px; background: radial-gradient(90% 100% at 0% 0%, color-mix(in srgb, var(--luz) 82%, transparent), color-mix(in srgb, var(--luz) 26%, transparent) 60%, color-mix(in srgb, var(--luz) 8%, transparent)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--luz) 45%, transparent), inset 0 1px 0 color-mix(in srgb, #fff 24%, transparent); }
.ope__pila > * { grid-area: 1 / 1; opacity: 0; transform: translate3d(0, 60px, 0) rotateX(-9deg) scale(0.95); transition: opacity 0.45s ease, transform 0.8s var(--ld-ease); }
.ope__pila > .paso { transform: translate3d(0, -60px, 0) rotateX(9deg) scale(0.95); }
.ope__pila > .ver { opacity: 1; transform: none; }
.ope__cel { display: none; }
@media (max-width: 960px) {
  .ope { display: block; margin-top: clamp(32px, 6vw, 56px); }
  .ope__fijo { display: none; }
  .ope__lista { display: grid; gap: 64px; }
  .ope__lista > li { min-height: 0; opacity: 1; }
  .ope__cel { display: block; margin-bottom: 26px; }
}
@media (min-width: 640px) and (max-width: 960px) { .ope__lista { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 56px 28px; } .ope__lista > li { justify-content: flex-start; } }
</style>

<style>
/* Registrada para que el color pase de uno a otro sin brincos. */
@property --luz { syntax: '<color>'; inherits: true; initial-value: transparent; }
</style>
