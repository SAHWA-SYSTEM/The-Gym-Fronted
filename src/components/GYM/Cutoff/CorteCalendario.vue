<template>
<section class="card calendar-section fade-up" id="cutoff-calendar" style="--d: 200ms">
  <div class="cal-head">
    <div class="section-heading no-margin">
      <div class="section-icon"><i class="bi bi-calendar3"></i></div>
      <div>
        <span class="mini-kicker">{{ t('previewMonth') }}</span>
        <Transition name="fade" mode="out-in">
          <h3 :key="tituloMes">{{ tituloMes }}</h3>
        </Transition>
      </div>
    </div>

    <div class="cal-nav">
      <button type="button" class="nav-btn" @click="cambiarMes(-1)" :aria-label="t('prevMonth')">
        <i class="bi bi-chevron-left"></i>
      </button>
      <button type="button" class="nav-btn today-btn" :disabled="esMesActual" @click="irHoy">{{ t('today') }}</button>
      <button type="button" class="nav-btn" @click="cambiarMes(1)" :aria-label="t('nextMonth')">
        <i class="bi bi-chevron-right"></i>
      </button>
    </div>
  </div>

  <div class="coverage">
    <div class="coverage-top">
      <span>{{ diasCubiertos }}/31 {{ t('daysCovered') }}</span>
      <strong>{{ Math.round((diasCubiertos / 31) * 100) }}%</strong>
    </div>
    <div class="coverage-bar">
      <span
        v-for="(item, i) in cortes"
        :key="'cv-' + (item.id ?? i)"
        class="seg"
        :style="{ width: (diasEnRango(item) / 31) * 100 + '%', background: colorDe(i) }"
      ></span>
    </div>
  </div>

  <div class="weekdays">
    <span v-for="(d, i) in diasSemana" :key="'wd-' + i">{{ d }}</span>
  </div>

  <Transition :name="dirMes > 0 ? 'month-next' : 'month-prev'" mode="out-in">
    <div class="calendar-grid" :key="vista.y + '-' + vista.m">
      <span v-for="b in offsetMes" :key="'b-' + b" class="cal-blank"></span>
      <div
        v-for="n in diasMes"
        :key="'d-' + n"
        class="cal-day"
        :class="claseDia(n)"
        :style="estiloDia(n)"
        :title="tooltipDia(n)"
      >
        <span class="cal-num">{{ n }}</span>
        <span v-if="esCorte(n)" class="cut-badge"><i class="bi bi-scissors"></i></span>
        <span v-if="esHoy(n)" class="today-tag">{{ t('today') }}</span>
      </div>
    </div>
  </Transition>

  <p v-if="cortesFueraDeMes.length" class="short-note">
    <i class="bi bi-info-circle"></i>
    {{ t('shortMonthNote').replace('{n}', String(diasMes)).replace('{d}', cortesFueraDeMes.join(', ')) }}
  </p>

  <div class="calendar-legend">
    <span v-for="(item, i) in cortes" :key="'lg-' + (item.id ?? i)" class="chip" :style="{ '--c': colorDe(i), '--cc': colorCorteDe(i) }">
      <span class="chip-dot"></span>
      {{ item.inicio }}–{{ item.termino }}
      <strong><i class="bi bi-scissors"></i> {{ item.cortes.join(', ') }}</strong>
      <span v-if="item.idPrecio">{{ item.tarifa }}</span>
    </span>
    <span class="chip chip-today"><span class="chip-dot"></span>{{ t('today') }}</span>
    <span v-if="diasLibres > 0 && cortes.length" class="chip chip-free"><span class="chip-dot"></span>{{ t('free') }} <strong>{{ diasLibres }}</strong></span>
  </div>

  <div v-if="cortes.length === 0 && !cargando" class="calendar-hint">
    <i class="bi bi-info-circle"></i>
    {{ t('calendarHint') }}
  </div>
</section>
</template>

<script setup lang="ts">
import { hoyActual, regionActual } from '@/utils/region';
/**
 * Vista previa del mes con las reglas de corte (columna lateral de CutoffDates.vue): navegación de meses,
 * cobertura, días de corte y leyenda. Solo lectura; el estado del mes visible vive aquí.
 */
import { ref, reactive, computed } from 'vue';
import { diasEnRango, indiceRegla, indiceCorte, textoSobre, type CorteItem } from './cortesUtils';

const props = defineProps<{
  cortes: CorteItem[];
  cargando: boolean;
  idioma: string;
  t: (key: string) => string;
  colorDe: (i: number) => string;
  colorCorteDe: (i: number) => string;
  diasCubiertos: number;
  diasLibres: number;
}>();

const reglaIdx = (n: number) => indiceRegla(props.cortes, n);
const corteIdx = (n: number) => indiceCorte(props.cortes, n, diasMes.value);
const esCorte = (n: number) => corteIdx(n) >= 0;

const hoy = new Date(`${hoyActual()}T12:00:00`);
const vista = reactive({ y: hoy.getFullYear(), m: hoy.getMonth() });
const dirMes = ref(1);
const cambiarMes = (d: number) => {
  dirMes.value = d;
  const f = new Date(vista.y, vista.m + d, 1);
  vista.y = f.getFullYear();
  vista.m = f.getMonth();
};
const esMesActual = computed(() => vista.y === hoy.getFullYear() && vista.m === hoy.getMonth());
const irHoy = () => {
  dirMes.value = vista.y * 12 + vista.m > hoy.getFullYear() * 12 + hoy.getMonth() ? -1 : 1;
  vista.y = hoy.getFullYear();
  vista.m = hoy.getMonth();
};
const diasMes = computed(() => new Date(vista.y, vista.m + 1, 0).getDate());
const offsetMes = computed(() => new Date(vista.y, vista.m, 1).getDay());
const locale = computed(() => regionActual());
const tituloMes = computed(() => {
  const s = new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric' }).format(new Date(vista.y, vista.m, 1));
  return s.charAt(0).toUpperCase() + s.slice(1);
});
const diasSemana = computed(() =>
  Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(locale.value, { weekday: 'narrow', timeZone: 'UTC' }).toUpperCase())
);
const esHoy = (n: number) => esMesActual.value && n === hoy.getDate();
const cortesFueraDeMes = computed(() =>
  [...new Set(props.cortes.flatMap((c) => c.cortes))].filter((n) => n > diasMes.value).sort((a, b) => a - b)
);

const claseDia = (n: number) => {
  const r = reglaIdx(n);
  const item = props.cortes[r];
  return {
    free: r < 0,
    'in-range': r >= 0,
    cut: esCorte(n),
    today: esHoy(n),
    'is-start': !!item && item.inicio === n,
    'is-end': !!item && item.termino === n
  };
};
const estiloDia = (n: number) => {
  const ci = corteIdx(n);
  const ri = reglaIdx(n);
  const color = ci >= 0 ? props.colorCorteDe(ci) : ri >= 0 ? props.colorDe(ri) : 'transparent';
  return {
    '--c': color,
    '--ink': ci >= 0 ? textoSobre(color) : 'inherit',
    '--i': offsetMes.value + n
  } as Record<string, string | number>;
};
const tooltipDia = (n: number) => {
  const i = reglaIdx(n);
  let s = `${props.t('dayLabel')} ${n}`;
  const c = props.cortes[i];
  if (c) {
    s += ` · ${c.inicio}–${c.termino} (${c.tipo === 'Mensual' ? props.t('monthly') : props.t('biweekly')})`;
  }
  if (esCorte(n)) s += ` · ${props.t('cutoff')}`;
  if (esHoy(n)) s += ` · ${props.t('today')}`;
  return s;
};
</script>

<style scoped>
@import url('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css');
* { box-sizing: border-box; }
i.bi { display: inline-block; line-height: 1; }
/* ================= Animaciones base ================= */
.fade-up { animation: fade-up 0.55s var(--ease-out) both; animation-delay: var(--d, 0ms); }
/* ================= Encabezado ================= */
.readonly-banner i { color: var(--accent); flex-shrink: 0; }
/* ================= Tarjetas resumen ================= */
.hl-text small { color: var(--muted); font-size: 0.76rem; }
.hl-bar span { height: 100%; transform-origin: left; animation: bar-grow 0.9s var(--ease-out) both 0.3s; }
/* ================= Estructura ================= */
.card {
  padding: 22px; border: 1px solid var(--line); border-radius: 16px;
  background:
    radial-gradient(90% 60% at 100% 0%, color-mix(in srgb, var(--accent) 6%, transparent), transparent 60%),
    linear-gradient(180deg, color-mix(in srgb, var(--surface) 100%, white 2%), var(--surface));
}
.section-heading { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.section-heading.no-margin { margin-bottom: 0; }
.section-icon {
  width: 40px; height: 40px; flex-shrink: 0; display: grid; place-items: center; font-size: 1.05rem;
  color: var(--accent); border-radius: 11px; background: color-mix(in srgb, var(--accent) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
}
.section-heading h3 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.1rem; font-weight: 600; letter-spacing: 0.3px; }
.section-heading p { margin: 2px 0 0; color: var(--muted); font-size: 0.8rem; line-height: 1.4; }
.mini-kicker { display: block; color: var(--accent); font-size: 0.68rem; font-weight: 800; letter-spacing: 0.09em; text-transform: uppercase; }
/* ================= Formulario ================= */
.step-label em { color: var(--muted-2); font-style: normal; font-weight: 500; }
.field > label { display: block; margin: 0 0 6px; color: var(--muted); font-size: 0.76rem; font-weight: 600; }
.range-link i { animation: nudge 1.8s ease-in-out infinite; }
.custom-select option { background: var(--ui-bg); color: var(--ui-title); }
.custom-select option:disabled { color: var(--ui-muted); }
.wrap-note i { flex-shrink: 0; margin-top: 2px; color: var(--c); }
.multi-tag i { display: grid; place-items: center; width: 18px; height: 18px; font-size: 1rem; border-radius: 5px; opacity: 0.65; cursor: pointer; }
.multi-tag i:hover { opacity: 1; background: rgba(0, 0, 0, 0.15); }
.multi-panel-foot small { color: var(--muted-2); font-size: 0.75rem; line-height: 1.35; }
.payment-option strong { display: block; color: inherit; font-size: 0.92rem; font-weight: 700; }
.payment-option small { display: block; margin-top: 2px; color: var(--muted); font-size: 0.76rem; }
.rule-range i { color: var(--c); font-size: 0.9rem; }
.conflict-msg i, .ok-msg i { flex-shrink: 0; margin-top: 2px; }
/* ================= Tiras de 31 días ================= */
.mini-strip span {
  border-radius: 2px; background: color-mix(in srgb, var(--text) 8%, transparent);
  animation: strip-in 0.4s var(--ease-out) both; animation-delay: calc(var(--i) * 18ms);
}
/* ================= Mes completo ================= */
.full-state h3 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; }
.full-state > p { max-width: 430px; margin: 6px 0 20px; color: var(--muted); font-size: 0.86rem; line-height: 1.5; }
.stat strong { color: var(--c); font-family: var(--ff-font-body); font-size: 1.35rem; }
.stat small { color: var(--muted); font-size: 0.75rem; }
.stat em { display: inline-flex; align-items: center; gap: 5px; margin-top: 4px; padding: 3px 10px; color: var(--cc); font-family: var(--ff-font-body); font-size: 0.75rem; font-style: normal; font-weight: 700; border-radius: 999px; background: color-mix(in srgb, var(--cc) 15%, transparent); }
/* ================= Lista de reglas ================= */
.empty-state strong { display: block; color: var(--text); font-size: 0.94rem; }
.empty-state p { margin: 3px 0 0; color: var(--muted); font-size: 0.84rem; }
.saved-range i { color: var(--c); font-size: 0.82rem; }
.cutoff-info i { color: var(--cc); }
.dual-dot span { width: 13px; height: 13px; border: 2px solid var(--surface-2); border-radius: 50%; }
.dual-dot span + span { margin-left: -5px; }
/* ================= Selector de colores ================= */
.swatch-custom input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }
.swatch-custom i { pointer-events: none; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7); }
.color-editor-foot small { color: var(--muted-2); font-size: 0.72rem; line-height: 1.35; }
.icon-del:hover:not(:disabled) i { animation: wiggle 0.4s ease; }
/* ================= Calendario ================= */
.cal-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
.cal-nav { display: flex; align-items: center; gap: 6px; }
.nav-btn {
  height: 34px; min-width: 34px; padding: 0 10px; display: grid; place-items: center; cursor: pointer;
  color: var(--muted); font-family: inherit; font-size: 0.78rem; font-weight: 700;
  border: 1px solid var(--line-strong); border-radius: 9px; background: var(--surface-2);
  transition: all 0.2s ease;
}
.nav-btn:hover:not(:disabled) { color: var(--text); border-color: var(--accent); transform: translateY(-1px); }
.nav-btn:disabled { opacity: 0.4; cursor: default; }
.today-btn:not(:disabled) { color: var(--yellow); border-color: color-mix(in srgb, var(--ui-warning) 40%, transparent); }
.coverage { margin-bottom: 16px; }
.coverage-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; color: var(--muted); font-size: 0.78rem; font-weight: 600; }
.coverage-top strong { color: var(--green); font-family: var(--ff-font-body); }
.coverage-bar { position: relative; display: flex; height: 7px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--text) 8%, transparent); }
.coverage-bar::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
  animation: shimmer 2.6s ease-in-out infinite;
}
.seg { height: 100%; transform-origin: left; animation: bar-grow 1s var(--ease-out) both; transition: width 0.5s var(--ease-out); }
.weekdays { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 7px; margin-bottom: 7px; }
.weekdays span { text-align: center; color: var(--muted); font-size: 0.74rem; font-weight: 800; letter-spacing: 0.06em; }
.calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 7px; }
.cal-blank { aspect-ratio: 1; }
.cal-day {
  position: relative; aspect-ratio: 1; min-height: 38px; display: grid; place-items: center; cursor: default;
  font-family: var(--ff-font-body); font-size: 0.92rem; font-weight: 700;
  border: 1px solid transparent; border-radius: 11px;
  animation: pop-in 0.42s var(--ease-spring) both; animation-delay: calc(var(--i) * 13ms);
  transition: transform 0.2s var(--ease-spring), box-shadow 0.2s ease, filter 0.2s ease;
}
.cal-day:hover { transform: translateY(-3px) scale(1.06); z-index: 2; filter: brightness(1.15); }
.cal-day.free { color: var(--muted-2); border: 1px dashed var(--line-strong); background: color-mix(in srgb, var(--text) 2%, transparent); }
.cal-day.in-range {
  color: var(--c);
  border-color: color-mix(in srgb, var(--c) 32%, transparent);
  background: linear-gradient(160deg, color-mix(in srgb, var(--c) 20%, transparent), color-mix(in srgb, var(--c) 7%, transparent));
}
.cal-day.is-start::before, .cal-day.is-end::before {
  content: ''; position: absolute; top: 5px; width: 6px; height: 6px; border-radius: 50%; background: var(--c);
}
.cal-day.is-start::before { left: 6px; }
.cal-day.is-end::before { right: 6px; top: auto; bottom: 5px; }
.cal-day.cut {
  color: var(--ink, #fff); border-color: var(--c);
  background: linear-gradient(150deg, color-mix(in srgb, var(--c) 90%, white 10%), color-mix(in srgb, var(--c) 70%, black 30%));
  animation: pop-in 0.42s var(--ease-spring) both, cut-glow 2.6s ease-in-out infinite 0.8s;
  animation-delay: calc(var(--i) * 13ms), calc(0.8s + var(--i) * 13ms);
}
.cut-badge {
  position: absolute; right: -5px; bottom: -5px; width: 20px; height: 20px; display: grid; place-items: center;
  color: var(--c); font-size: 0.62rem; border: 2px solid var(--surface); border-radius: 50%; background: #fff;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.35);
  animation: badge-in 0.4s var(--ease-spring) both; animation-delay: calc(0.4s + var(--i) * 13ms);
}
.cal-day.today { animation: pop-in 0.42s var(--ease-spring) both, today-ring 2s ease-in-out infinite 0.8s; }
.cal-day.today.cut { animation: pop-in 0.42s var(--ease-spring) both, today-ring 2s ease-in-out infinite 0.8s; }
.cal-day.today.free { color: var(--yellow); background: color-mix(in srgb, var(--ui-warning) 12%, transparent); }
.today-tag {
  position: absolute; top: -7px; left: 50%; transform: translateX(-50%); padding: 1px 6px;
  color: var(--ff-tinta); font-family: var(--ff-font-body); font-size: 0.55rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;
  border-radius: 999px; background: var(--yellow); box-shadow: 0 2px 8px color-mix(in srgb, var(--ui-warning) 45%, transparent); white-space: nowrap;
}
.short-note { display: flex; align-items: flex-start; gap: 7px; margin: 12px 0 0; color: var(--muted); font-size: 0.78rem; line-height: 1.4; }
.short-note i { flex-shrink: 0; margin-top: 2px; color: var(--accent); }
.calendar-legend { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--line); }
.chip {
  --c: var(--accent);
  display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 12px;
  color: var(--text); font-size: 0.76rem; font-weight: 600;
  border: 1px solid color-mix(in srgb, var(--c) 35%, transparent); border-radius: 999px;
  background: color-mix(in srgb, var(--c) 10%, transparent);
  transition: transform 0.2s var(--ease-spring);
}
.chip:hover { transform: translateY(-2px); }
.chip strong { display: inline-flex; align-items: center; gap: 4px; color: var(--cc, var(--c)); font-family: var(--ff-font-body); }
.chip-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--c); box-shadow: 0 0 8px var(--c); }
.chip-today { --c: var(--yellow); }
.chip-free { --c: var(--ui-muted); }
.chip-free .chip-dot { background: transparent; border: 1px dashed var(--c); box-shadow: none; }
.calendar-hint { display: flex; align-items: center; gap: 8px; margin-top: 14px; color: var(--muted); font-size: 0.84rem; }
.payment-option:focus-visible, .btn-save:focus-visible, .close-x:focus-visible, .icon-del:focus-visible,
.day-opt:focus-visible, .btn-done:focus-visible, .link-btn:focus-visible, .nav-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
/* ================= Transiciones Vue ================= */
.pop-enter-active, .pop-leave-active { transition: opacity 0.2s ease, transform 0.25s var(--ease-spring); }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-8px) scale(0.97); }
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.fade-enter-from { opacity: 0; transform: translateY(4px); }
.fade-leave-to { opacity: 0; transform: translateY(-4px); }
.slide-down-enter-active, .slide-down-leave-active { transition: all 0.3s var(--ease-out); overflow: hidden; }
.slide-down-enter-from, .slide-down-leave-to { opacity: 0; max-height: 0; margin-top: 0; padding-top: 0; padding-bottom: 0; }
.slide-down-enter-to, .slide-down-leave-from { max-height: 260px; }
.tag-enter-active, .tag-leave-active { transition: all 0.25s var(--ease-spring); }
.tag-enter-from, .tag-leave-to { opacity: 0; transform: scale(0.5); }
.list-enter-active { transition: all 0.45s var(--ease-out); }
.list-leave-active { transition: all 0.3s ease; }
.list-enter-from { opacity: 0; transform: translateX(-20px); }
.list-leave-to { opacity: 0; transform: translateX(30px) scale(0.96); }
.list-move { transition: transform 0.4s var(--ease-out); }
.month-next-enter-active, .month-next-leave-active, .month-prev-enter-active, .month-prev-leave-active { transition: opacity 0.22s ease, transform 0.22s ease; }
.month-next-enter-from, .month-prev-leave-to { opacity: 0; transform: translateX(24px); }
.month-next-leave-to, .month-prev-enter-from { opacity: 0; transform: translateX(-24px); }
/* ================= Página completa ================= */
.is-page .card { padding: 24px; box-shadow: 0 14px 34px rgba(0, 0, 0, 0.22); scroll-margin-top: 90px; }
/* ================= Móvil ================= */
@media (max-width: 640px) {
.card, .is-page .card { padding: 16px; border-radius: 14px; }
.section-heading { margin-bottom: 16px; }
.cal-head { flex-direction: column; align-items: stretch; }
.cal-nav { justify-content: space-between; }
.cal-nav .today-btn { flex: 1; }
}
@media (max-width: 480px) {
.payment-option small { font-size: 0.72rem; }
.weekdays, .calendar-grid { gap: 4px; }
.cal-day { min-height: 0; font-size: 0.78rem; border-radius: 8px; }
.cut-badge { right: -3px; bottom: -3px; width: 15px; height: 15px; font-size: 0.48rem; border-width: 1.5px; }
.today-tag { top: -6px; font-size: 0.48rem; padding: 0 4px; }
.cal-day.is-start::before, .cal-day.is-end::before { width: 4px; height: 4px; }
.multi-panel-foot small { display: none; }
.chip { height: 28px; padding: 0 10px; font-size: 0.72rem; }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after { animation: none !important; transition: none !important; }
}
@keyframes fade-up { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes pop-in {
  0% { opacity: 0; transform: scale(0.55) translateY(8px); }
  65% { opacity: 1; transform: scale(1.06); }
  100% { opacity: 1; transform: none; }
}
@keyframes cut-glow {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c) 0%, transparent), 0 6px 18px color-mix(in srgb, var(--c) 28%, transparent); }
  50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--c) 16%, transparent), 0 10px 28px color-mix(in srgb, var(--c) 45%, transparent); }
}
@keyframes today-ring {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ui-warning) 45%, transparent), inset 0 0 0 2px var(--yellow); }
  50% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--ui-warning) 0%, transparent), inset 0 0 0 2px var(--yellow); }
}
@keyframes shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
@keyframes strip-in { from { opacity: 0; transform: scaleY(0.2); } to { opacity: 1; transform: none; } }
@keyframes badge-in { from { opacity: 0; transform: scale(0) rotate(-90deg); } to { opacity: 1; transform: none; } }
@keyframes bar-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes nudge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(4px); } }
@keyframes wiggle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg); } 75% { transform: rotate(12deg); } }
</style>
