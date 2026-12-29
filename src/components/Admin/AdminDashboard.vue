<script setup lang="ts">
/** Panel de SAHWA: todos los gimnasios y cómo va su mensualidad. No muestra datos de socios ni de cobros de cada gimnasio. */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import AppPagination from '@/components/ui/AppPagination.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import DashPanel from '@/components/GYM/Dashboard/DashPanel.vue';
import DosFactoresCard from '@/components/GYM/Profile/DosFactoresCard.vue';
import AdminGimnasio from './AdminGimnasio.vue';
import { fecha, nombreEstado, nombrePlan, pedir, pesos, vencimiento, type Filtro, type Gym, type Resumen } from './adminApi';
import { tx } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';
import { ErrorPeticionApi } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';
import { emitirNotificacion } from '@/utils/notificacionesBus';

const POR_PAGINA = 20;
const resumen = ref<Resumen | null>(null), gyms = ref<Gym[]>([]), total = ref(0), pagina = ref(1), tamano = ref(POR_PAGINA);
const buscar = ref(''), filtro = ref<Filtro>(''), cargando = ref(true), error = ref('');
let turno = 0;
async function cargar() {
  const mio = ++turno;
  cargando.value = true; error.value = '';
  try {
    const q = new URLSearchParams({ buscar: buscar.value.trim(), estado: filtro.value, pagina: String(pagina.value) });
    const [r, l] = await Promise.all([pedir<Resumen>('resumen'), pedir<{ gimnasios: Gym[]; total: number; paginas: number }>(`gimnasios?${q}`)]);
    if (mio !== turno) return;
    // Si el último de la página cambió de grupo, se regresa a la página que sí existe.
    if (pagina.value > l.paginas) { pagina.value = l.paginas; return; }
    resumen.value = r; gyms.value = l.gimnasios; total.value = l.total;
  } catch (e) { if (mio === turno) error.value = textoSeguro(e, tx('No se pudieron cargar los gimnasios.', 'Gyms could not be loaded.')); }
  finally { if (mio === turno) cargando.value = false; }
}
onMounted(cargar);
let espera: ReturnType<typeof setTimeout> | undefined;
const desdeElInicio = () => { if (pagina.value === 1) void cargar(); else pagina.value = 1; };
watch(buscar, () => { clearTimeout(espera); espera = setTimeout(desdeElInicio, 300); });
watch(filtro, desdeElInicio);
watch(pagina, cargar);

const FILTROS = computed(() => {
  const r = resumen.value;
  return ([
    ['', tx('Todos', 'All'), r?.gimnasios], ['Vencido', tx('Deben', 'Overdue'), r?.vencidos], ['PorVencer', tx('Por vencer', 'Expiring soon'), r?.por_vencer], ['Activo', nombreEstado('Activo'), r?.activos],
    ['Pendiente', nombreEstado('Pendiente'), r?.pendientes], ['Pausado', nombreEstado('Pausado'), r?.pausados], ['Suspendido', tx('Bloqueados', 'Blocked'), r?.suspendidos], ['Eliminado', tx('Papelera', 'Trash'), r?.eliminados],
  ] as [Filtro, string, number | undefined][]).map(([valor, texto, n]) => ({ valor, texto, n }));
});
const numero = (n: number) => n.toLocaleString(idioma.value);
const porVencer = (g: Gym) => g.estado === 'Activo' && g.dias !== null && g.dias <= 7;

const abierto = ref<{ gym: Gym; cobrar: boolean } | null>(null);

// ===== Mi cuenta =====
const c = reactive({ actual: '', nueva: '', repetida: '', guardando: false, error: '', campos: {} as Record<string, string> });
async function cambiarClave() {
  if (c.guardando) return;
  c.error = ''; c.campos = {};
  if (c.nueva !== c.repetida) { c.campos = { repetida: tx('Las contraseñas no coinciden.', 'The passwords do not match.') }; return; }
  c.guardando = true;
  try {
    await pedir('clave', { body: { password_actual: c.actual, password: c.nueva } });
    emitirNotificacion(tx('Tu contraseña cambió. Cerramos tus otras sesiones.', 'Your password changed. Your other sessions were closed.'), 'success');
    c.actual = c.nueva = c.repetida = '';
  } catch (e) {
    if (e instanceof ErrorPeticionApi) c.campos = e.campos;
    if (!Object.keys(c.campos).length) c.error = textoSeguro(e, tx('No se pudo cambiar la contraseña.', 'The password could not be changed.'));
  } finally { c.guardando = false; }
}
</script>

<template>
  <h1 class="ad-t">{{ tx('Gimnasios', 'Gyms') }}</h1>

  <section v-if="resumen" class="ad-cifras" :aria-label="tx('Resumen', 'Summary')">
    <p><strong>{{ pesos(resumen.cobrado_mes) }}</strong><span>{{ tx('cobrados este mes', 'collected this month') }}</span><small>{{ tx('Mes pasado', 'Last month') }}: {{ pesos(resumen.cobrado_antes) }}</small></p>
    <p><strong>{{ numero(resumen.vencidos) }}</strong><span>{{ tx('deben su mensualidad', 'owe their monthly fee') }}</span><small>{{ tx('No pueden entrar hasta pagar', 'No access until they pay') }}</small></p>
    <p><strong>{{ numero(resumen.por_vencer) }}</strong><span>{{ tx('por vencer', 'expiring soon') }}</span><small>{{ tx('En los próximos 7 días', 'In the next 7 days') }}</small></p>
    <p><strong>{{ numero(resumen.gimnasios) }}</strong><span>{{ tx('gimnasios', 'gyms') }}</span><small>{{ tx('Sucursales', 'Branches') }}: {{ numero(resumen.sedes) }} · {{ tx('Socios', 'Members') }}: {{ numero(resumen.socios) }}</small></p>
  </section>

  <DashPanel tag="section" :title="tx('Mensualidades y cuentas', 'Monthly fees and accounts')">
    <div class="ad-filtros">
      <FfField v-model="buscar" type="search" :label="tx('Buscar', 'Search')" :placeholder="tx('Gimnasio, propietario, correo o ciudad', 'Gym, owner, email or city')" />
      <div class="ad-chips" role="group" :aria-label="tx('Estado', 'Status')">
        <button v-for="x in FILTROS" :key="x.valor" type="button" :aria-pressed="filtro === x.valor" @click="filtro = x.valor">{{ x.texto }} <b v-if="x.n !== undefined">{{ x.n }}</b></button>
      </div>
    </div>
    <EstadoVista v-if="error" estado="error" :detalle="error" @reintentar="cargar" />
    <EstadoVista v-else-if="cargando && !gyms.length" estado="cargando" />
    <EstadoVista v-else-if="!gyms.length" estado="vacio" :titulo="filtro || buscar ? tx('Ningún gimnasio con esos datos', 'No gyms match') : tx('Todavía no hay gimnasios registrados', 'No gyms have signed up yet')" />
    <ul v-else class="ad-lista" :aria-busy="cargando">
      <li v-for="g in gyms" :key="g.id">
        <button type="button" class="ad-fila" @click="abierto = { gym: g, cobrar: false }">
          <span class="ad-nom"><b>{{ g.nombre }}</b><small>{{ [g.propietario, g.ciudad].filter(Boolean).join(' · ') }}</small></span>
          <span class="ad-etq" :class="porVencer(g) ? 'Vencido' : g.estado === 'Vencido' ? 'Suspendido' : g.estado">{{ porVencer(g) ? tx('Por vencer', 'Expiring soon') : nombreEstado(g.estado) }}</span>
          <span class="ad-dato"><b>{{ vencimiento(g) }}</b><small>{{ [nombrePlan(g.plan), g.vigente_hasta && fecha(g.vigente_hasta)].filter(Boolean).join(' · ') }}</small></span>
          <span class="ad-dato"><b>{{ g.ultimo_pago ? pesos(g.ultimo_pago.monto) : tx('Sin pagos', 'No payments') }}</b><small>{{ g.ultimo_pago ? `${tx('Último pago', 'Last payment')}: ${fecha(g.ultimo_pago.fecha)}` : `${tx('Se registró el', 'Signed up on')} ${fecha(g.creado_en)}` }}</small></span>
        </button>
        <FfButton v-if="g.estado !== 'Eliminado'" class="ad-cobrar" variante="secundario" tamano="sm" :aria-label="`${tx('Registrar pago', 'Record payment')}: ${g.nombre}`" @click="abierto = { gym: g, cobrar: true }">{{ tx('Registrar pago', 'Record payment') }}</FfButton>
      </li>
    </ul>
    <AppPagination v-if="total > POR_PAGINA" v-model:page="pagina" v-model:page-size="tamano" :total="total" :sizes="[POR_PAGINA]" />
  </DashPanel>

  <DashPanel tag="section" :title="tx('Mi acceso', 'My sign-in')">
    <div class="ad-acceso">
      <form @submit.prevent="cambiarClave">
        <h3>{{ tx('Cambiar contraseña', 'Change password') }}</h3>
        <FfField v-model="c.actual" type="password" autocomplete="current-password" :label="tx('Contraseña actual', 'Current password')" :error="c.campos.password_actual" />
        <FfField v-model="c.nueva" type="password" autocomplete="new-password" :label="tx('Contraseña nueva', 'New password')" :error="c.campos.password" />
        <FfField v-model="c.repetida" type="password" autocomplete="new-password" :label="tx('Repite la contraseña nueva', 'Repeat the new password')" :error="c.campos.repetida" />
        <PasswordRules v-if="c.nueva" :password="c.nueva" :confirm="c.repetida" :lang="idioma === 'es' ? 'es' : 'en'" />
        <p v-if="c.error" class="ad-error" role="alert">{{ c.error }}</p>
        <FfButton type="submit" variante="secundario" :cargando="c.guardando" :disabled="!c.actual || !c.nueva || !c.repetida">{{ tx('Cambiar contraseña', 'Change password') }}</FfButton>
      </form>
      <DosFactoresCard />
    </div>
  </DashPanel>

  <AdminGimnasio v-if="abierto" :gym="abierto.gym" :cobrar="abierto.cobrar" @cambio="cargar" @cerrar="abierto = null" />
</template>

<style scoped>
.ad-t { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(1.8rem, 1.4rem + 1.6vw, 2.6rem); font-weight: 600; line-height: 1.1; }
.ad-cifras { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border-block: 1px solid var(--db-line); }
.ad-cifras p { display: grid; align-content: start; gap: 2px; margin: 0; padding: 18px 20px; }
.ad-cifras p + p { border-left: 1px solid var(--db-line); }
.ad-cifras strong { color: var(--db-title); font-family: var(--ff-font-heading); font-size: clamp(1.7rem, 1.2rem + 1.8vw, 2.8rem); font-weight: 600; line-height: 1.05; font-variant-numeric: tabular-nums; }
.ad-cifras span { color: var(--db-title); font-size: 0.95rem; font-weight: 600; }
.ad-cifras small { color: var(--db-muted); font-size: 0.82rem; }
.ad-filtros { display: grid; gap: 14px; margin-bottom: 14px; }
.ad-filtros > :first-child { max-width: 420px; }
.ad-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.ad-chips button { min-height: 44px; padding: 6px 16px; border: 1px solid transparent; border-radius: 999px; background: var(--db-hover); color: var(--db-text); font: inherit; font-size: 0.92rem; cursor: pointer; }
.ad-chips button b { opacity: 0.7; font-weight: 600; font-variant-numeric: tabular-nums; }
.ad-chips button[aria-pressed='true'] { background: var(--ui-primary); color: var(--ui-on-primary, var(--db-btn-ink)); }
.ad-chips button:focus-visible, .ad-fila:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.ad-lista { display: grid; margin: 0; padding: 0; list-style: none; }
.ad-lista li { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px; }
.ad-lista li + li { border-top: 1px solid var(--db-line); }
.ad-fila { display: grid; grid-template-columns: minmax(0, 1.5fr) 128px minmax(0, 1.2fr) minmax(0, 1.2fr); align-items: center; gap: 6px 20px; width: 100%; min-height: 70px; padding: 12px 10px; border: 0; border-radius: var(--db-radius-sm); background: transparent; color: var(--db-text); font: inherit; text-align: left; cursor: pointer; }
.ad-fila:hover { background: var(--db-hover); }
.ad-fila span:not(.ad-etq) { display: grid; gap: 2px; min-width: 0; }
.ad-fila b { color: var(--db-title); font-weight: 600; overflow-wrap: anywhere; }
.ad-fila small { color: var(--db-muted); font-size: 0.84rem; overflow-wrap: anywhere; }
.ad-etq { --tono: var(--db-muted); justify-self: start; padding: 4px 12px; border-radius: 999px; background: color-mix(in srgb, var(--tono) 16%, transparent); color: var(--db-title); font-size: 0.84rem; font-weight: 600; white-space: nowrap; }
.ad-etq::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 7px; border-radius: 50%; background: var(--tono); }
.ad-etq.Activo { --tono: var(--db-success); } .ad-etq.Pendiente { --tono: var(--db-info); } .ad-etq.Vencido { --tono: var(--db-warning); } .ad-etq.Suspendido { --tono: var(--db-danger); }
.ad-acceso { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px; }
.ad-acceso form { display: grid; align-content: start; justify-items: start; gap: 14px; }
.ad-acceso form > :not(button) { width: 100%; }
.ad-acceso h3 { margin: 0; color: var(--db-title); font-size: 1rem; font-weight: 600; }
.ad-error { margin: 0; color: var(--ui-danger); }
@media (max-width: 1080px) { .ad-fila { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ad-etq { justify-self: end; } }
@media (max-width: 860px) {
  .ad-cifras { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ad-cifras p { padding: 14px 12px; } .ad-cifras p:nth-child(3) { border-left: 0; } .ad-cifras p:nth-child(n + 3) { border-top: 1px solid var(--db-line); }
  .ad-acceso { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 600px) {
  .ad-lista li { grid-template-columns: minmax(0, 1fr); gap: 0; padding-bottom: 14px; }
  .ad-cobrar { justify-self: start; margin-left: 10px; }
}
</style>
