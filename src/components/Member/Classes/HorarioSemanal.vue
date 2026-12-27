<script setup>
/**
 * Semana de clases como la pizarra de un gimnasio: horas a la izquierda, días arriba y un bloque de color por clase.
 * El color distingue a cada clase; si la sede da una sola clase, distingue a cada entrenador.
 * En el celular se elige el día y sus clases se ven en orden, con la hora al lado.
 */
import { computed, ref } from 'vue';
import { tx } from '@/composables/useUiLang';
import { dayKeys, jsDayToKey } from './fechasClases.js';
import { useClaseHelpers } from './useClaseHelpers.js';
import { ahoraLocal } from '@/utils/region';

const props = defineProps({ grupos: { type: Array, required: true } });
const emit = defineEmits(['abrir']);
const { t, spotsLeft, occupancyPct } = useClaseHelpers();

const TONOS = ['--ui-accent', '--ui-info', '--ui-success', '--ui-warning', '--ui-primary'];
const hoy = jsDayToKey(ahoraLocal().getDay());
const elegido = ref(null);
const soloDe = ref(null);

const todas = computed(() => props.grupos.flatMap(g => g.items));
const unaSola = computed(() => new Set(todas.value.map(c => c.name)).size === 1);
const quien = c => (unaSola.value ? c.instructor : c.name) || c.name;
const colores = computed(() => {
  const nombres = [...new Set(todas.value.map(quien))].sort((a, b) => a.localeCompare(b));
  return new Map(nombres.map((n, i) => [n, i < TONOS.length ? `var(${TONOS[i]})` : `color-mix(in srgb, var(${TONOS[i % TONOS.length]}) 50%, var(${TONOS[(i + 2) % TONOS.length]}))`]));
});
/** De lunes a viernes siempre; el fin de semana, solo si hay clases. */
const dias = computed(() => dayKeys.map(k => ({ k, corto: t.value.days[k].slice(0, 3), nombre: t.value.days[k], n: props.grupos.find(g => g.day === k)?.items.length || 0 })));
const columnas = computed(() => dias.value.filter((d, i) => i < 5 || d.n));
const horas = computed(() => [...new Set(todas.value.map(c => c.startTime))].sort());
const dia = computed(() => {
  if (elegido.value) return elegido.value;
  const i = dayKeys.indexOf(hoy), orden = [...dayKeys.slice(i), ...dayKeys.slice(0, i)];
  return orden.find(d => props.grupos.some(g => g.day === d)) || hoy;
});
const turno = h => (h < '12:00' ? tx('Mañana', 'Morning') : h < '18:00' ? tx('Tarde', 'Afternoon') : tx('Noche', 'Evening'));
/** Filas de la pizarra: un rótulo cada vez que cambia el turno y una fila por hora con clases. */
const filas = computed(() => {
  const r = [];
  horas.value.forEach((h, i) => {
    if (!i || turno(h) !== turno(horas.value[i - 1])) r.push({ id: `t${h}`, turno: turno(h) });
    r.push({ id: h, hora: h, celdas: columnas.value.map(d => ({ d: d.k, items: (props.grupos.find(g => g.day === d.k)?.items || []).filter(c => c.startTime === h) })) });
  });
  return r;
});
const mia = c => c.myBooking || c.myFixed;
const estado = c => (c.myFixed ? t.value.fixedSpot : c.myBooking ? t.value.bookedBadge : spotsLeft(c) <= 0 ? t.value.fullBtn : `${spotsLeft(c)} ${t.value.spotsShort}`);
</script>

<template>
  <div class="hs">
    <div class="hs-guia" role="group" :aria-label="unaSola ? tx('Resaltar a un entrenador', 'Highlight a coach') : tx('Resaltar una clase', 'Highlight a class')">
      <button v-for="[n, tono] in colores" :key="n" type="button" :style="{ '--tono': tono }" :aria-pressed="soloDe === n" @click="soloDe = soloDe === n ? null : n"><i aria-hidden="true"></i>{{ n }}</button>
    </div>

    <div class="hs-dias" role="group" :aria-label="tx('Día de la semana', 'Day of the week')">
      <button v-for="d in dias" :key="d.k" type="button" :class="{ hoy: d.k === hoy }" :aria-pressed="d.k === dia" :aria-label="`${d.nombre}, ${d.n} ${tx('clases', 'classes')}`" @click="elegido = d.k"><span>{{ d.corto }}</span><b>{{ d.n || '–' }}</b></button>
    </div>

    <div class="hs-pizarra" :style="{ '--n': columnas.length }">
      <span class="hs-esquina" aria-hidden="true"></span>
      <div v-for="d in columnas" :key="d.k" class="hs-dia" :class="{ hoy: d.k === hoy }"><b>{{ d.nombre }}</b><small>{{ d.k === hoy ? tx('Hoy', 'Today') : d.n ? `${d.n} ${d.n === 1 ? tx('clase', 'class') : tx('clases', 'classes')}` : tx('Sin clases', 'No classes') }}</small></div>

      <template v-for="(f, i) in filas" :key="f.id">
        <p v-if="f.turno" class="hs-turno">{{ f.turno }}</p>
        <template v-else>
          <span class="hs-hora">{{ f.hora }}</span>
          <div v-for="c in f.celdas" :key="c.d" class="hs-celda" :class="{ hoy: c.d === hoy, elegido: c.d === dia, vacia: !c.items.length }" :style="{ '--i': i }">
            <button v-for="k in c.items" :key="k.key" type="button" class="hs-clase" :class="{ mia: mia(k), llena: !mia(k) && spotsLeft(k) <= 0, apagada: soloDe && soloDe !== quien(k) }" :style="{ '--tono': colores.get(quien(k)) }" :aria-label="`${k.name}, ${k.instructor || ''}, ${t.days[c.d]} ${k.startTime}, ${estado(k)}`" @click="emit('abrir', k)">
              <span class="hs-reloj">{{ k.startTime }}</span>
              <span class="hs-texto"><strong>{{ quien(k) }}</strong><small>{{ unaSola ? k.name : k.instructor }}</small></span>
              <span class="hs-cupo"><svg v-if="mia(k)" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>{{ estado(k) }}</span>
              <span class="hs-medida" aria-hidden="true"><i :style="{ '--v': occupancyPct(k) / 100 }"></i></span>
            </button>
          </div>
        </template>
      </template>
    </div>
    <p v-if="!dias.find(d => d.k === dia)?.n" class="hs-nada">{{ tx('No hay clases este día.', 'No classes on this day.') }}</p>
  </div>
</template>

<style scoped>
.hs { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
.hs button { font: inherit; cursor: pointer; }
.hs button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.hs-guia { display: flex; flex-wrap: wrap; gap: 8px; }
.hs-guia button { min-height: 40px; display: inline-flex; align-items: center; gap: 9px; padding: 5px 15px 5px 11px; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--tono) 15%, transparent); color: var(--ui-title); font-size: 0.9rem; font-weight: 600; transition: background-color var(--ui-dur) var(--ui-ease); }
.hs-guia i { width: 12px; height: 12px; border-radius: 4px; background: var(--tono); }
.hs-guia button:hover { background: color-mix(in srgb, var(--tono) 26%, transparent); }
.hs-guia [aria-pressed='true'] { background: color-mix(in srgb, var(--tono) 42%, var(--ui-surface)); }
.hs-dias, .hs-nada, .hs-reloj { display: none; }

.hs-pizarra { display: grid; grid-template-columns: 62px repeat(var(--n), minmax(0, 1fr)); gap: 8px; }
.hs-dia { display: grid; justify-items: center; gap: 1px; padding: 11px 4px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.hs-dia b { color: var(--ui-title); font-size: 1rem; font-weight: 600; }
.hs-dia small { color: var(--ui-muted); font-size: 0.8rem; }
.hs-dia.hoy { background: var(--ui-primary); }
.hs-dia.hoy :is(b, small) { color: var(--ui-on-primary); }
.hs-turno { grid-column: 1 / -1; display: flex; align-items: center; gap: 14px; margin: 8px 0 0; color: var(--ui-accent); font-size: 0.9rem; font-weight: 600; }
.hs-turno::after { content: ''; flex: 1; height: 1px; background: color-mix(in srgb, var(--ui-text) 12%, transparent); }
.hs-hora { align-self: center; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.15rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.hs-celda { min-width: 0; min-height: 96px; display: grid; gap: 8px; border-radius: var(--ui-radius); }
.hs-celda.vacia { background: color-mix(in srgb, var(--ui-text) 3%, transparent); }
.hs-celda.vacia.hoy { background: color-mix(in srgb, var(--ui-primary) 8%, transparent); }
.hs-clase { min-width: 0; display: flex; flex-direction: column; gap: 6px; padding: 12px 13px; border: 0; border-radius: var(--ui-radius); background: linear-gradient(155deg, color-mix(in srgb, var(--tono) 40%, var(--ui-surface)), color-mix(in srgb, var(--tono) 17%, var(--ui-surface))); color: var(--ui-text); text-align: left; transition: transform 0.3s var(--ui-ease), box-shadow 0.3s var(--ui-ease), opacity var(--ui-dur) var(--ui-ease), filter var(--ui-dur) var(--ui-ease); animation: hs-entra 0.45s var(--ui-ease) backwards; animation-delay: calc(min(var(--i), 8) * 60ms); }
.hs-texto { min-width: 0; display: grid; gap: 1px; }
.hs-clase strong { color: var(--ui-title); font-size: 1rem; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.hs-clase small { font-size: 0.84rem; line-height: 1.3; }
.hs-cupo { display: inline-flex; align-items: center; gap: 5px; margin-top: auto; color: var(--ui-title); font-size: 0.82rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.hs-cupo svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.hs-medida { height: 4px; overflow: hidden; border-radius: 9px; background: color-mix(in srgb, var(--ui-title) 20%, transparent); }
.hs-medida i { display: block; height: 100%; border-radius: inherit; background: var(--tono); transform: scaleX(var(--v)); transform-origin: left; }
.hs-clase.mia { background: var(--ui-primary); }
.hs-clase.mia :is(strong, small, .hs-cupo, .hs-reloj) { color: var(--ui-on-primary); }
.hs-clase.mia .hs-medida i { background: var(--ui-on-primary); }
.hs-clase.llena { background: color-mix(in srgb, var(--ui-text) 9%, transparent); }
.hs-clase.llena :is(strong, .hs-cupo) { color: var(--ui-muted); }
.hs-clase.apagada { opacity: 0.22; }
@media (hover: hover) and (pointer: fine) { .hs-clase:hover { transform: translateY(-3px); box-shadow: 0 14px 26px -16px var(--tono); filter: brightness(1.1); } }
@keyframes hs-entra { from { opacity: 0; transform: translateY(12px) scale(0.97); } }

@media (max-width: 1099px) { .hs-pizarra { grid-template-columns: 52px repeat(var(--n), minmax(0, 1fr)); gap: 6px; } .hs-clase { padding: 10px; } }
@media (max-width: 899px) {
  .hs-guia { flex-wrap: nowrap; margin-inline: -16px; padding-inline: 16px; overflow-x: auto; scrollbar-width: none; }
  .hs-guia button { flex: none; min-height: 44px; }
  .hs-dias { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: var(--ui-radius-lg); background: color-mix(in srgb, var(--ui-text) 7%, transparent); }
  .hs-dias button { min-width: 0; min-height: 56px; display: grid; place-content: center; justify-items: center; gap: 2px; padding: 4px 0; border: 0; border-radius: var(--ui-radius); background: none; color: var(--ui-muted); font-size: 0.84rem; font-weight: 600; transition: background-color var(--ui-dur) var(--ui-ease); }
  .hs-dias b { color: var(--ui-title); font-size: 1rem; font-variant-numeric: tabular-nums; }
  .hs-dias .hoy span { color: var(--ui-accent); }
  .hs-dias [aria-pressed='true'], .hs-dias [aria-pressed='true'] :is(span, b) { background: var(--ui-primary); color: var(--ui-on-primary); }
  .hs-pizarra { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  :is(.hs-esquina, .hs-dia, .hs-turno, .hs-hora), .hs-celda:not(.elegido), .hs-celda.vacia { display: none; }
  .hs-celda { min-height: 0; gap: 10px; }
  .hs-clase { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; align-items: center; gap: 10px 12px; min-height: 72px; padding: 14px 16px; }
  .hs-reloj { display: block; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.35rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
  .hs-clase .hs-cupo { margin: 0; }
  .hs-medida { grid-column: 1 / -1; }
  .hs-nada { display: block; margin: 0; padding: 24px 0; color: var(--ui-muted); font-size: 0.94rem; text-align: center; }
}
@media (prefers-reduced-motion: reduce) { .hs-clase { animation: none; } .hs-clase:hover { transform: none; } }
</style>
