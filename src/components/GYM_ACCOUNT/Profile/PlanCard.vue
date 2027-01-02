<script setup lang="ts">
/** El plan del gimnasio y cuánto lleva usado (GET /api/gym/plan). Cambiar de plan se hace con SAHWA. */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { PLANES } from '@/landing/planes';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { tx } from '@/composables/useUiLang';

interface Uso { usados: number; tope: number | null }
interface Plan { plan: string; prueba: boolean; socios: Uso; sucursales: Uso; consultas: number | null; colores: boolean }

const plan = ref<Plan | null>(null);
const fallo = ref(false);
async function cargar() {
  fallo.value = false;
  try { plan.value = await apiFetch<Plan>('/api/gym/plan', { token: getGymToken() }); } catch { fallo.value = !plan.value; }
}
onMounted(() => { void cargar(); window.addEventListener('sahwa:branch-changed', cargar); });
onUnmounted(() => window.removeEventListener('sahwa:branch-changed', cargar));

const nombre = computed(() => PLANES.find((p) => p.id === plan.value?.plan)?.nombre() ?? plan.value?.plan ?? '');
const usos = computed(() => (plan.value ? [
  { id: 'socios', titulo: tx('Socios', 'Members'), ...plan.value.socios },
  { id: 'sucursales', titulo: tx('Sucursales', 'Locations'), ...plan.value.sucursales },
].map((u) => ({ ...u, parte: u.tope ? Math.min(100, (u.usados / u.tope) * 100) : 0, lleno: u.tope !== null && u.usados >= u.tope })) : []));
const asistente = computed(() => (plan.value?.consultas === 0 ? tx('No incluido', 'Not included') : plan.value?.consultas ? tx(`${plan.value.consultas} consultas al día por persona`, `${plan.value.consultas} questions a day per person`) : tx('Sin límite', 'Unlimited')));
</script>

<template>
  <section id="gym-plan" class="settings-card pc">
    <header class="card-header">
      <div class="card-header-icon"><svg viewBox="0 0 24 24"><path d="M4 20V10M12 20V4M20 20v-7" /></svg></div>
      <div>
        <h2>{{ nombre ? `${tx('Tu plan', 'Your plan')}: ${nombre}` : tx('Tu plan', 'Your plan') }}</h2>
        <p>{{ plan?.prueba ? tx('Estás en tus días de prueba: por ahora todo está incluido y sin límites.', "You're in your trial days: everything is included with no limits for now.") : tx('Lo que incluye y cuánto llevas usado.', "What's included and how much you've used.") }}</p>
      </div>
    </header>
    <p v-if="fallo" class="pc-nota" role="status">{{ tx('No se pudo cargar tu plan.', "Couldn't load your plan.") }} <button type="button" @click="cargar">{{ tx('Reintentar', 'Retry') }}</button></p>
    <template v-else-if="plan">
      <div class="pc-usos">
        <div v-for="u in usos" :key="u.id" :data-uso="u.id" :class="{ lleno: u.lleno }">
          <span>{{ u.titulo }}</span>
          <strong>{{ u.usados }}<small>{{ u.tope === null ? tx('sin límite', 'no limit') : tx(`de ${u.tope}`, `of ${u.tope}`) }}</small></strong>
          <i v-if="u.tope !== null" role="progressbar" :aria-label="u.titulo" :aria-valuenow="u.usados" aria-valuemin="0" :aria-valuemax="u.tope"><b :style="{ width: `${u.parte}%` }"></b></i>
        </div>
      </div>
      <dl>
        <div><dt>{{ tx('Fito, tu asistente', 'Fito, your assistant') }}</dt><dd>{{ asistente }}</dd></div>
        <div><dt>{{ tx('Colores uno por uno', 'Colors one by one') }}</dt><dd>{{ plan.colores ? tx('Incluido', 'Included') : tx('No incluido', 'Not included') }}</dd></div>
      </dl>
      <p v-if="plan.socios.tope !== null" class="pc-nota">{{ tx('No cuentan las visitas, las bajas ni quien venció hace más de 30 días. Al llegar al límite, tus socios siguen pagando y entrando; solo se detienen los registros nuevos.', "Day visits, removed members and anyone expired for over 30 days don't count. At the limit, your members keep paying and checking in; only new sign-ups stop.") }}</p>
    </template>
  </section>
</template>

<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-form.css"></style>

<style scoped>
.pc { display: grid; gap: 18px; }
.card-header { margin-bottom: 0; }
.card-header > div:last-child { min-width: 0; }
.pc-nota { max-width: 62ch; margin: 0; color: var(--ui-label); font-size: .88rem; line-height: 1.5; }
.pc-nota button { min-height: 44px; padding: 0 8px; border: 0; background: none; color: var(--ui-text); font: inherit; text-decoration: underline; cursor: pointer; }
.pc-usos { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 18px 28px; }
.pc-usos > div { display: grid; gap: 6px; align-content: start; }
.pc-usos span, .pc dt { color: var(--ui-label); font-size: .84rem; }
.pc-usos strong { display: flex; align-items: baseline; gap: 8px; font: 600 2rem/1 var(--ff-font-heading); }
.pc-usos small { color: var(--ui-label); font: 500 .9rem var(--ff-font-body); }
.pc-usos i { display: block; height: 6px; overflow: hidden; border-radius: 99px; background: var(--ui-border); }
.pc-usos b { display: block; height: 100%; border-radius: inherit; background: var(--color-botones); }
.pc-usos .lleno b { background: var(--ff-warning); }
.pc dl { display: grid; margin: 0; }
.pc dl > div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 16px; padding: 11px 0; border-top: 1px solid var(--ui-border); }
.pc dd { margin: 0; font-weight: 600; font-size: .92rem; }
@media (max-width: 650px) { .settings-card { padding: 20px 14px; border-radius: 16px; } }
</style>
