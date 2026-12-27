<script setup>
import { regionActual } from '@/utils/region';
// Indicaciones que el entrenador marcó como visibles para el socio (rutina, progreso, alimentación).
import { traducir } from '@/i18n/traducir';
import { onMounted, ref } from 'vue';
import { solicitudMiembro } from '../memberSesion.js';

const props = defineProps({ lang: { type: String, default: 'es' } });
const tx = (es, en) => (props.lang === 'en' ? traducir(es, en) : es);
const items = ref([]);
const cargado = ref(false);
const tipos = { nota: ['Nota', 'Note'], progreso: ['Progreso', 'Progress'], rutina: ['Rutina', 'Routine'], alimentacion: ['Alimentación', 'Nutrition'] };
const fecha = (v) => { const d = new Date(String(v).replace(' ', 'T')); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short' }); };

onMounted(async () => {
  try { const d = await solicitudMiembro('/api/member/indicaciones'); items.value = Array.isArray(d.indicaciones) ? d.indicaciones : []; }
  catch { items.value = []; }
  finally { cargado.value = true; }
});
</script>

<template>
  <!-- Solo aparece si el entrenador ya dejó alguna indicación: sin tarjeta vacía. -->
  <section v-if="cargado && items.length" class="chart-card ct-card">
    <span class="section-subtitle-small"><span class="subtitle-bar"></span>{{ tx('Indicaciones de tu entrenador', 'Tips from your coach') }}</span>
    <article v-for="n in items" :key="n.id" class="ct-item">
      <div class="ct-meta">
        <span class="ct-tag">{{ (tipos[n.tipo] || [n.tipo, n.tipo])[lang === 'en' ? 1 : 0] }}</span>
        <small>{{ n.entrenador }} · {{ fecha(n.fecha) }}</small>
      </div>
      <p>{{ n.texto }}</p>
    </article>
  </section>
</template>

<style scoped>
.ct-card { grid-column: 1 / -1; display: grid; gap: 10px; }
.ct-item { padding: 10px 0; border-top: 1px solid var(--m-line); }
.ct-meta { display: flex; align-items: center; gap: 8px; color: var(--m-text-3); }
.ct-tag { padding: 2px 9px; border-radius: 999px; background: var(--m-hl-soft); color: var(--m-hl); font-size: .72rem; font-weight: 700; }
.ct-item p { margin: 6px 0 0; color: var(--m-text); white-space: pre-wrap; }
</style>
