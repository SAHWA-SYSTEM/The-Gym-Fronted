<script setup lang="ts">
/** Rutinas del entrenador: el plan que te asignaron (AssignedPlans) y los entrenadores de tu sede para pedir uno. */
import '../miembro.css';
import { computed, onMounted, reactive, ref } from 'vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import AssignedPlans from '../Trainers/AssignedPlans.vue';
import { solicitudMiembro } from '../memberSesion.js';
import { textoSeguro } from '@/utils/erroresApi';
import { tx } from '@/composables/useUiLang';

interface Entrenador { id: number; nombreCompleto?: string; nombres?: string; apellidoP?: string; especialidad?: string; foto?: string | null }
const entrenadores = ref<Entrenador[]>([]);
const cargando = ref(true);
const error = ref('');
const rotas = reactive(new Set<number>());

const nombre = (e: Entrenador) => e.nombreCompleto || [e.nombres, e.apellidoP].filter(Boolean).join(' ');
const inicial = (e: Entrenador) => nombre(e).charAt(0).toUpperCase() || '?';
const visibles = computed(() => entrenadores.value.slice(0, 6));

async function cargar() {
  cargando.value = true;
  error.value = '';
  try {
    const d = (await solicitudMiembro('/api/member/entrenadores')) as { mi_sede?: Entrenador[] };
    entrenadores.value = Array.isArray(d?.mi_sede) ? d.mi_sede : [];
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudieron cargar los entrenadores.', 'Could not load the trainers.'));
  } finally {
    cargando.value = false;
  }
}
onMounted(cargar);
</script>

<template>
  <div class="mp">
    <FfEncabezado id="tutorial-1" icono="personal" :titulo="tx('Rutina con', 'Training with')" :acento="tx('entrenador', 'a trainer')" :detalle="tx('Tu plan por día: márcalo al terminar y tu entrenador verá tu avance.', 'Your plan by day: mark it when done and your trainer sees your progress.')" />
    <AssignedPlans id="tutorial-2" />
    <section id="tutorial-3" class="mp-panel">
      <header class="mp-cab"><div><h2>{{ tx('Entrenadores de tu sede', 'Trainers at your branch') }}</h2><p>{{ tx('Escríbeles para que te armen un plan', 'Message them to get a plan') }}</p></div><RouterLink class="mp-enlace" to="/Member/trainers">{{ tx('Ver todos', 'View all') }}</RouterLink></header>
      <div v-if="cargando" class="mp-hueso" role="status"></div>
      <div v-else-if="error" class="mp-vacio" role="alert"><span>{{ error }}</span><FfButton variante="secundario" @click="cargar">{{ tx('Reintentar', 'Retry') }}</FfButton></div>
      <p v-else-if="!visibles.length" class="mp-vacio">{{ tx('Tu sede aún no tiene entrenadores registrados.', 'Your branch has no trainers yet.') }}</p>
      <ul v-else class="tr-lista">
        <li v-for="e in visibles" :key="e.id">
          <RouterLink :to="`/Member/trainers-chat/${e.id}`">
            <span class="mp-avatar"><img v-if="e.foto && !rotas.has(e.id)" :src="e.foto" alt="" loading="lazy" @error="rotas.add(e.id)" /><template v-else>{{ inicial(e) }}</template></span>
            <span class="tr-quien"><strong>{{ nombre(e) }}</strong><small>{{ e.especialidad || tx('Entrenador', 'Trainer') }}</small></span>
            <svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
          </RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.tr-lista { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.tr-lista a { min-height: 72px; display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); color: var(--ui-muted); text-decoration: none; }
.tr-lista a:hover { background: color-mix(in srgb, var(--ui-text) 11%, transparent); }
.tr-quien { flex: 1; min-width: 0; }
.tr-quien strong { display: block; color: var(--ui-title); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.tr-quien small { font-size: 0.9rem; }
</style>
