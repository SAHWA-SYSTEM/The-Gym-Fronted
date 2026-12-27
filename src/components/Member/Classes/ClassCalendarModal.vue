<script setup>
/**
 * Calendario mensual de clases (modal de ClassesBooking.vue). Abre en el mes del día seleccionado;
 * elegir un día emite "pick" con la fecha ISO. makeDay viene del padre (conoce las clases por fecha).
 */
import { ref, computed } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import { useClaseHelpers } from './useClaseHelpers.js';
import { dayKeys, todayStart, parseIso, cap } from './fechasClases.js';

const props = defineProps({
  selectedIso: { type: String, required: true },
  todayIso: { type: String, required: true },
  makeDay: { type: Function, required: true }
});
const emit = defineEmits(['close', 'pick']);
const { t, locale } = useClaseHelpers();

const inicio = parseIso(props.selectedIso);
const monthCursor = ref(new Date(inicio.getFullYear(), inicio.getMonth(), 1));
const firstOfTodayMonth = new Date(todayStart().getFullYear(), todayStart().getMonth(), 1);

const canPrevMonth = computed(() => monthCursor.value.getTime() > firstOfTodayMonth.getTime());
const shiftMonth = dir => {
  if (dir < 0 && !canPrevMonth.value) return;
  const c = monthCursor.value;
  monthCursor.value = new Date(c.getFullYear(), c.getMonth() + dir, 1);
};
const calTitle = computed(() => cap(monthCursor.value.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' })));
const monthCells = computed(() => {
  const first = monthCursor.value;
  const y = first.getFullYear();
  const m = first.getMonth();
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const total = Math.ceil((lead + days) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(y, m, 1 - lead + i);
    return { ...props.makeDay(d), inMonth: d.getMonth() === m };
  });
});
const monthClassCount = computed(() => monthCells.value.filter(c => c.inMonth).reduce((sum, c) => sum + c.count, 0));
const pickCalendarDay = c => emit('pick', c.iso);
</script>

<template>
  <FfDialogo :titulo="t.calendarTitle" :subtitulo="`${monthClassCount} ${t.monthClasses}`" ancho="md" @cerrar="emit('close')">
    <div class="cc-mes"><button type="button" :disabled="!canPrevMonth" :aria-label="t.prevMonth" @click="shiftMonth(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button><strong aria-live="polite">{{ calTitle }}</strong><button type="button" :aria-label="t.nextMonth" @click="shiftMonth(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></button></div>
    <div class="cc-dias"><span v-for="k in dayKeys" :key="k" aria-hidden="true">{{ t.daysShort[k] }}</span>
      <button v-for="c in monthCells" :key="c.iso" type="button" :class="{ fuera: !c.inMonth, hoy: c.isToday, con: c.count, reservado: c.booked }" :disabled="c.isPast && !c.count" :aria-pressed="c.iso === selectedIso" :aria-label="`${c.label}, ${c.count} ${$tx('clases', 'classes')}${c.booked ? `, ${t.bookedBadge}` : ''}`" @click="pickCalendarDay(c)">{{ c.num }}<i></i></button>
    </div>
    <p class="cc-pie"><span><i class="con"></i>{{ t.legendClasses }}</span><span><i class="reservado"></i>{{ t.bookedBadge }}</span></p>
  </FfDialogo>
</template>

<style scoped>
.cc-mes { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.cc-mes strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; }
.cc-mes button { width: 46px; height: 46px; display: grid; place-items: center; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: none; color: var(--ui-title); cursor: pointer; }
.cc-mes button:disabled { opacity: 0.35; }
.cc-mes svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 2; }
.cc-dias { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; text-align: center; }
.cc-dias > span { color: var(--ui-muted); font-size: 0.86rem; }
.cc-dias button { min-width: 0; height: 52px; display: grid; place-content: center; justify-items: center; gap: 3px; padding: 0; border: 0; border-radius: 12px; background: none; color: var(--ui-muted); font: inherit; cursor: pointer; }
.cc-dias .con { background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: var(--ui-title); font-weight: 600; }
.cc-dias .fuera { opacity: 0.4; }
.cc-dias .hoy { box-shadow: inset 0 0 0 2px var(--ui-accent); }
.cc-dias [aria-pressed='true'] { background: var(--ui-primary); color: var(--ui-on-primary); }
.cc-dias button:focus-visible, .cc-mes button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
i { width: 7px; height: 7px; border-radius: 50%; }
.con > i, i.con { background: var(--ui-accent); }
.reservado > i, i.reservado { background: var(--ui-success); }
.cc-pie { display: flex; gap: 20px; margin: 16px 0 0; color: var(--ui-text); font-size: 0.9rem; }
.cc-pie span { display: flex; align-items: center; gap: 8px; }
</style>
