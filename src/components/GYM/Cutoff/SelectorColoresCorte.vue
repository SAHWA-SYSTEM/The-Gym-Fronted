<template>
<div class="color-rows">
  <div v-for="campo in CAMPOS_COLOR" :key="campo" class="color-row">
    <span class="color-row-label">
      <span class="color-sample" :class="campo" :style="{ '--sw': colores[campo] }"></span>
      {{ campo === 'periodo' ? t('periodColor') : t('cutoffColor') }}
    </span>
    <div class="swatches">
      <button
        v-for="col in PALETA_PICKER"
        :key="campo + col"
        type="button"
        class="swatch"
        :class="{ active: mismoColor(colores[campo], col) }"
        :style="{ '--sw': col }"
        :aria-label="col"
        @click="emit('elegir', campo, col)"
      ></button>
      <label class="swatch swatch-custom" :class="{ active: !PALETA_PICKER.some((c) => mismoColor(c, colores[campo])) }" :title="t('customColor')">
        <input type="color" :value="colores[campo]" @input="emit('elegir', campo, ($event.target as HTMLInputElement).value)" />
        <i class="bi bi-eyedropper"></i>
      </label>
    </div>
  </div>
</div>
</template>

<script setup lang="ts">
/** Paleta de colores (periodo y día de corte) de una regla de corte; la usan la regla nueva y cada regla guardada. */
import { CAMPOS_COLOR, PALETA_PICKER, mismoColor, type CampoColor, type ColoresRegla } from './cortesUtils';

defineProps<{ colores: ColoresRegla; t: (key: string) => string }>();
const emit = defineEmits<{ (e: 'elegir', campo: CampoColor, color: string): void }>();
</script>

<style scoped>
@import url('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css');
* { box-sizing: border-box; }
i.bi { display: inline-block; line-height: 1; }
/* ================= Animaciones base ================= */
/* ================= Encabezado ================= */
.readonly-banner i { color: var(--accent); flex-shrink: 0; }
/* ================= Tarjetas resumen ================= */
.hl-text small { color: var(--muted); font-size: 0.76rem; }
.hl-bar span { height: 100%; transform-origin: left; animation: bar-grow 0.9s var(--ease-out) both 0.3s; }
/* ================= Estructura ================= */
.col { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.section-heading h3 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.1rem; font-weight: 600; letter-spacing: 0.3px; }
.section-heading p { margin: 2px 0 0; color: var(--muted); font-size: 0.8rem; line-height: 1.4; }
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
.color-rows { display: flex; flex-direction: column; gap: 12px; }
.color-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 14px; }
.color-row-label { display: inline-flex; align-items: center; gap: 8px; color: var(--muted); font-size: 0.78rem; font-weight: 600; }
.color-sample { width: 24px; height: 14px; border-radius: 4px; background: var(--sw); box-shadow: 0 0 10px color-mix(in srgb, var(--sw) 55%, transparent); transition: background 0.25s ease; }
.color-sample.corte { width: 16px; height: 16px; border-radius: 50%; }
.swatches { display: flex; flex-wrap: wrap; gap: 6px; }
.swatch {
  position: relative; width: 24px; height: 24px; padding: 0; cursor: pointer; flex-shrink: 0;
  border: 2px solid transparent; border-radius: 50%; background: var(--sw);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.25);
  transition: transform 0.2s var(--ease-spring), box-shadow 0.2s ease, border-color 0.2s ease;
}
.swatch:hover { transform: scale(1.18); }
.swatch.active { border-color: var(--surface); box-shadow: 0 0 0 2px var(--title), 0 0 14px var(--sw, #fff); transform: scale(1.1); }
.swatch-custom {
  display: grid; place-items: center; overflow: hidden; color: #fff; font-size: 0.66rem;
  /* Rueda de tono del selector personalizado: es un espectro, no colores de la interfaz. */
  background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red);
}
.swatch-custom input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }
.swatch-custom i { pointer-events: none; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7); }
.color-editor-foot small { color: var(--muted-2); font-size: 0.72rem; line-height: 1.35; }
.icon-del:hover:not(:disabled) i { animation: wiggle 0.4s ease; }
/* ================= Calendario ================= */
.coverage-top strong { color: var(--green); font-family: var(--ff-font-body); }
.weekdays span { text-align: center; color: var(--muted); font-size: 0.74rem; font-weight: 800; letter-spacing: 0.06em; }
.short-note i { flex-shrink: 0; margin-top: 2px; color: var(--accent); }
.chip strong { display: inline-flex; align-items: center; gap: 4px; color: var(--cc, var(--c)); font-family: var(--ff-font-body); }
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
/* ================= Móvil ================= */
@media (max-width: 480px) {
.payment-option small { font-size: 0.72rem; }
.color-row { flex-direction: column; align-items: flex-start; }
.swatch { width: 26px; height: 26px; }
.multi-panel-foot small { display: none; }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after { animation: none !important; transition: none !important; }
}
@keyframes strip-in { from { opacity: 0; transform: scaleY(0.2); } to { opacity: 1; transform: none; } }
@keyframes bar-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes nudge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(4px); } }
@keyframes wiggle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg); } 75% { transform: rotate(12deg); } }
</style>
