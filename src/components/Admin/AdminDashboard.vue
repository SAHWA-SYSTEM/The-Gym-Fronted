<script setup lang="ts">
/** Panel de SAHWA: todos los gimnasios, su plan y su estado. No muestra datos de socios ni de cobros. */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import AppPagination from '@/components/ui/AppPagination.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import FfOpciones from '@/components/ui/FfOpciones.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import DashPanel from '@/components/GYM/Dashboard/DashPanel.vue';
import DosFactoresCard from '@/components/GYM/Profile/DosFactoresCard.vue';
import { tx } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';
import { ErrorPeticionApi, apiFetch } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';
import { getGymToken } from '@/utils/gymSession';
import { emitirNotificacion } from '@/utils/notificacionesBus';

type Estado = 'Activo' | 'Pendiente' | 'Suspendido' | 'Vencido';
interface Gym { id: number; nombre: string; propietario: string; correo: string | null; celular: string | null; pais: string; ciudad: string; plan: string; estado: Estado; vigente_hasta: string | null; creado_en: string; sedes: number; socios: number; ultimo_uso: string | null }
interface Resumen { gimnasios: number; activos: number; pendientes: number; suspendidos: number; vencidos: number; nuevos: number; paises: number; por_vencer: number; sedes: number; socios: number }
interface Movimiento { id: number; actor: string; cambios: Record<string, [string | null, string | null]>; motivo: string; creado_en: string }

const POR_PAGINA = 20;
const pedir = <T,>(ruta: string, o: Record<string, unknown> = {}) => apiFetch<T>(`/api/admin/${ruta}`, { token: getGymToken(), ...o });

const resumen = ref<Resumen | null>(null), gyms = ref<Gym[]>([]), total = ref(0), pagina = ref(1), tamano = ref(POR_PAGINA);
const buscar = ref(''), estado = ref<'' | Estado>(''), cargando = ref(true), error = ref('');
let turno = 0;
async function cargar() {
  const mio = ++turno;
  cargando.value = true; error.value = '';
  try {
    const q = new URLSearchParams({ buscar: buscar.value.trim(), estado: estado.value, pagina: String(pagina.value) });
    const [r, l] = await Promise.all([pedir<Resumen>('resumen'), pedir<{ gimnasios: Gym[]; total: number }>(`gimnasios?${q}`)]);
    if (mio !== turno) return;
    resumen.value = r; gyms.value = l.gimnasios; total.value = l.total;
  } catch (e) { if (mio === turno) error.value = textoSeguro(e, tx('No se pudieron cargar los gimnasios.', 'Gyms could not be loaded.')); }
  finally { if (mio === turno) cargando.value = false; }
}
onMounted(cargar);
let espera: ReturnType<typeof setTimeout> | undefined;
watch(buscar, () => { clearTimeout(espera); espera = setTimeout(() => { if (pagina.value === 1) void cargar(); else pagina.value = 1; }, 300); });
watch(estado, () => { if (pagina.value === 1) void cargar(); else pagina.value = 1; });
watch(pagina, cargar);

const nombreEstado = (e: string) => ({ Activo: tx('Activo', 'Active'), Pendiente: tx('Pendiente', 'Pending'), Suspendido: tx('Suspendido', 'Suspended'), Vencido: tx('Vencido', 'Expired') })[e] ?? e;
const nombrePlan = (p: string) => ({ prueba: tx('Prueba', 'Trial'), basica: tx('Básica', 'Basic'), intermedia: tx('Intermedia', 'Intermediate'), avanzada: tx('Avanzada', 'Advanced'), pro: 'Pro', permanente: tx('Permanente', 'Lifetime'), 'permanente-avanzado': tx('Permanente avanzado', 'Lifetime advanced') })[p] ?? p;
const PLANES = computed(() => ['prueba', 'basica', 'intermedia', 'avanzada', 'pro', 'permanente', 'permanente-avanzado'].map((valor) => ({ valor, texto: nombrePlan(valor) })));
const FILTROS = computed(() => {
  const r = resumen.value;
  return [
    { valor: '' as const, texto: tx('Todos', 'All'), n: r?.gimnasios }, { valor: 'Activo' as const, texto: tx('Activos', 'Active'), n: r?.activos }, { valor: 'Pendiente' as const, texto: tx('Pendientes', 'Pending'), n: r?.pendientes },
    { valor: 'Vencido' as const, texto: tx('Vencidos', 'Expired'), n: r?.vencidos }, { valor: 'Suspendido' as const, texto: tx('Suspendidos', 'Suspended'), n: r?.suspendidos },
  ];
});
const fecha = (f: string | null) => (f ? new Intl.DateTimeFormat(idioma.value, { dateStyle: 'medium', ...(f.length === 10 && { timeZone: 'UTC' }) }).format(new Date(f.length === 10 ? `${f}T00:00:00Z` : f)) : '—');
const pais = (c: string) => { try { return new Intl.DisplayNames([idioma.value], { type: 'region' }).of(c) ?? c; } catch { return c; } };
const numero = (n: number) => n.toLocaleString(idioma.value);

// ===== Un gimnasio =====
const elegido = ref<Gym | null>(null), movimientos = ref<Movimiento[]>([]);
const f = reactive({ estado: 'Activo' as 'Activo' | 'Pendiente' | 'Suspendido', plan: 'prueba', hasta: '' as string | null, motivo: '', clave: '', guardando: false, error: '', campos: {} as Record<string, string> });
const ESTADOS = computed(() => [
  { valor: 'Activo' as const, texto: tx('Activo', 'Active'), detalle: tx('Entra y trabaja normal', 'Works as usual') },
  { valor: 'Pendiente' as const, texto: tx('Pendiente', 'Pending'), detalle: tx('No entra hasta activarlo', 'No access until activated') },
  { valor: 'Suspendido' as const, texto: tx('Suspendido', 'Suspended'), detalle: tx('Nadie del gimnasio entra', 'Nobody from the gym gets in') },
]);
function poner(g: Gym, m: Movimiento[]) {
  elegido.value = g; movimientos.value = m;
  Object.assign(f, { estado: g.estado === 'Vencido' ? 'Activo' : g.estado, plan: g.plan, hasta: g.vigente_hasta ?? '', motivo: '', clave: '', error: '', campos: {} });
}
async function abrir(g: Gym) {
  poner(g, []);
  const d = await pedir<{ gimnasio: Gym; movimientos: Movimiento[] }>(`gimnasios/${g.id}`).catch(() => null);
  if (d && elegido.value?.id === g.id) movimientos.value = d.movimientos;
}
async function guardar() {
  if (!elegido.value || f.guardando) return;
  f.guardando = true; f.error = ''; f.campos = {};
  try {
    const d = await pedir<{ message: string }>(`gimnasios/${elegido.value.id}`, { method: 'PATCH', body: { estado: f.estado, plan: f.plan, vigente_hasta: f.hasta, motivo: f.motivo, password_actual: f.clave } });
    emitirNotificacion(d.message, 'success');
    elegido.value = null;
    await cargar();
  } catch (e) {
    f.error = textoSeguro(e, tx('No se pudo guardar el cambio.', 'The change could not be saved.'));
    if (e instanceof ErrorPeticionApi) f.campos = e.campos;
  } finally { f.guardando = false; }
}
const deQueAQue = (m: Movimiento) => Object.entries(m.cambios).map(([k, [a, b]]) => (k === 'estado' ? `${nombreEstado(a ?? '')} → ${nombreEstado(b ?? '')}` : k === 'plan' ? `${nombrePlan(a ?? '')} → ${nombrePlan(b ?? '')}` : `${tx('Vigencia', 'Valid until')}: ${fecha(a)} → ${fecha(b)}`)).join(' · ');
</script>

<template>
  <h1 class="ad-t">{{ tx('Gimnasios', 'Gyms') }}</h1>

  <section v-if="resumen" class="ad-cifras" :aria-label="tx('Resumen', 'Summary')">
    <p><strong>{{ numero(resumen.gimnasios) }}</strong><span>{{ tx('gimnasios', 'gyms') }}</span><small>{{ tx(`${resumen.nuevos} nuevos en 30 días`, `${resumen.nuevos} new in 30 days`) }}</small></p>
    <p><strong>{{ numero(resumen.sedes) }}</strong><span>{{ tx('sucursales', 'branches') }}</span><small>{{ tx('Países', 'Countries') }}: {{ resumen.paises }}</small></p>
    <p><strong>{{ numero(resumen.socios) }}</strong><span>{{ tx('socios activos', 'active members') }}</span><small>{{ tx('En todos los gimnasios', 'Across all gyms') }}</small></p>
    <p><strong>{{ numero(resumen.por_vencer) }}</strong><span>{{ tx('por vencer', 'expiring soon') }}</span><small>{{ tx('En los próximos 7 días', 'In the next 7 days') }}</small></p>
  </section>

  <DashPanel tag="section" :title="tx('Cuentas', 'Accounts')">
    <div class="ad-filtros">
      <FfField v-model="buscar" type="search" :label="tx('Buscar', 'Search')" :placeholder="tx('Gimnasio, propietario, correo o ciudad', 'Gym, owner, email or city')" />
      <div class="ad-chips" role="group" :aria-label="tx('Estado', 'Status')">
        <button v-for="x in FILTROS" :key="x.valor" type="button" :aria-pressed="estado === x.valor" @click="estado = x.valor">{{ x.texto }} <b v-if="x.n !== undefined">{{ x.n }}</b></button>
      </div>
    </div>
    <EstadoVista v-if="error" estado="error" :detalle="error" @reintentar="cargar" />
    <EstadoVista v-else-if="cargando && !gyms.length" estado="cargando" />
    <EstadoVista v-else-if="!gyms.length" estado="vacio" :titulo="tx('Ningún gimnasio con esos datos', 'No gyms match')" />
    <ul v-else class="ad-lista" :aria-busy="cargando">
      <li v-for="g in gyms" :key="g.id">
        <button type="button" @click="abrir(g)">
          <span class="ad-nom"><b>{{ g.nombre }}</b><small>{{ [g.propietario, g.correo].filter(Boolean).join(' · ') }}</small></span>
          <span class="ad-dato"><b>{{ nombrePlan(g.plan) }}</b><small>{{ g.vigente_hasta ? `${tx('Hasta', 'Until')} ${fecha(g.vigente_hasta)}` : tx('Sin fecha límite', 'No end date') }}</small></span>
          <span class="ad-dato"><b>{{ [g.ciudad, pais(g.pais)].filter(Boolean).join(', ') }}</b><small>{{ tx('Sucursales', 'Branches') }}: {{ g.sedes }} · {{ tx('Socios', 'Members') }}: {{ g.socios }}</small></span>
          <span class="ad-etq" :class="g.estado">{{ nombreEstado(g.estado) }}</span>
        </button>
      </li>
    </ul>
    <AppPagination v-if="total > POR_PAGINA" v-model:page="pagina" v-model:page-size="tamano" :total="total" :sizes="[POR_PAGINA]" />
  </DashPanel>

  <div class="ad-2fa"><DosFactoresCard /></div>

  <FfDialogo v-if="elegido" :titulo="elegido.nombre" :subtitulo="[elegido.propietario, elegido.correo, elegido.celular].filter(Boolean).join(' · ')" ancho="lg" :ocupado="f.guardando" @cerrar="elegido = null">
    <form id="ad-form" class="ad-form" @submit.prevent="guardar">
      <p class="ad-info">{{ tx('Se registró el', 'Signed up on') }} {{ fecha(elegido.creado_en) }}. {{ elegido.ultimo_uso ? `${tx('Último movimiento', 'Last activity')}: ${fecha(elegido.ultimo_uso)}.` : tx('Todavía no la usa.', 'Not used yet.') }}</p>
      <FfOpciones v-model="f.estado" :etiqueta="tx('Estado de la cuenta', 'Account status')" :opciones="ESTADOS" :columnas="3" />
      <div class="ad-dos">
        <FfSelector v-model="f.plan" :opciones="PLANES" :etiqueta="tx('Plan', 'Plan')" con-etiqueta />
        <FfField v-model="f.hasta" type="date" :label="tx('Vigente hasta (vacío: sin límite)', 'Valid until (empty: no limit)')" :error="f.campos.vigente_hasta" />
      </div>
      <FfField v-model="f.motivo" :maxlength="200" :label="f.estado === 'Suspendido' ? tx('Motivo (lo verá el gimnasio en su bitácora)', 'Reason (the gym will see it in its log)') : tx('Motivo (opcional)', 'Reason (optional)')" :error="f.campos.motivo" />
      <FfField v-model="f.clave" type="password" autocomplete="current-password" :label="tx('Tu contraseña, para confirmar', 'Your password, to confirm')" :error="f.campos.password_actual" />
      <p v-if="f.error" class="ad-error" role="alert">{{ f.error }}</p>
      <section v-if="movimientos.length">
        <h3>{{ tx('Cambios anteriores', 'Previous changes') }}</h3>
        <ul class="ad-movs"><li v-for="m in movimientos" :key="m.id"><span>{{ deQueAQue(m) }}</span><small>{{ [fecha(m.creado_en), m.actor, m.motivo].filter(Boolean).join(' · ') }}</small></li></ul>
      </section>
    </form>
    <template #pie><FfButton type="submit" form="ad-form" :variante="f.estado === 'Suspendido' ? 'peligro' : 'primario'" :cargando="f.guardando" :disabled="!f.clave">{{ f.estado === 'Suspendido' ? tx('Suspender gimnasio', 'Suspend gym') : tx('Guardar cambios', 'Save changes') }}</FfButton></template>
  </FfDialogo>
</template>

<style scoped>
.ad-t { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(1.8rem, 1.4rem + 1.6vw, 2.6rem); font-weight: 600; line-height: 1.1; }
.ad-cifras { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border-block: 1px solid var(--db-line); }
.ad-cifras p { display: grid; align-content: start; gap: 2px; margin: 0; padding: 18px 20px; }
.ad-cifras p + p { border-left: 1px solid var(--db-line); }
.ad-cifras strong { color: var(--db-title); font-family: var(--ff-font-heading); font-size: clamp(2rem, 1.5rem + 1.8vw, 3rem); font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.ad-cifras span { color: var(--db-title); font-size: 0.95rem; font-weight: 600; }
.ad-cifras small { color: var(--db-muted); font-size: 0.82rem; }
.ad-filtros { display: grid; grid-template-columns: minmax(0, 340px) minmax(0, 1fr); align-items: end; gap: 14px 20px; margin-bottom: 14px; }
.ad-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.ad-chips button { min-height: 44px; padding: 6px 16px; border: 1px solid transparent; border-radius: 999px; background: var(--db-hover); color: var(--db-text); font: inherit; font-size: 0.92rem; cursor: pointer; }
.ad-chips button b { opacity: 0.7; font-weight: 600; font-variant-numeric: tabular-nums; }
.ad-chips button[aria-pressed='true'] { background: var(--ui-primary); color: var(--ui-on-primary, var(--db-btn-ink)); }
.ad-chips button:focus-visible, .ad-lista button:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.ad-lista, .ad-movs { display: grid; margin: 0; padding: 0; list-style: none; }
.ad-lista li + li { border-top: 1px solid var(--db-line); }
.ad-lista button { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1.2fr) auto; align-items: center; gap: 6px 20px; width: 100%; min-height: 70px; padding: 12px 10px; border: 0; border-radius: var(--db-radius-sm); background: transparent; color: var(--db-text); font: inherit; text-align: left; cursor: pointer; }
.ad-lista button:hover { background: var(--db-hover); }
.ad-lista span:not(.ad-etq) { display: grid; gap: 2px; min-width: 0; }
.ad-lista b { color: var(--db-title); font-weight: 600; overflow-wrap: anywhere; }
.ad-lista small { color: var(--db-muted); font-size: 0.84rem; overflow-wrap: anywhere; }
.ad-etq { --tono: var(--db-muted); justify-self: end; padding: 4px 12px; border-radius: 999px; background: color-mix(in srgb, var(--tono) 16%, transparent); color: var(--db-title); font-size: 0.84rem; font-weight: 600; }
.ad-etq::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 7px; border-radius: 50%; background: var(--tono); }
.ad-etq.Activo { --tono: var(--db-success); } .ad-etq.Pendiente { --tono: var(--db-info); } .ad-etq.Vencido { --tono: var(--db-warning); } .ad-etq.Suspendido { --tono: var(--db-danger); }
.ad-2fa { padding: clamp(16px, 1.9vw, 24px); border: 1px solid var(--db-line); border-radius: var(--db-radius); background: var(--db-card); }
.ad-form { display: grid; gap: 18px; }
.ad-form h3 { margin: 0 0 8px; color: var(--ui-title); font-size: 1rem; font-weight: 600; }
.ad-info { margin: 0; color: var(--ui-muted); line-height: 1.45; }
.ad-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 16px; }
.ad-error { margin: 0; color: var(--ui-danger); }
.ad-movs li { display: grid; gap: 2px; padding: 10px 0; border-top: 1px solid var(--ui-border); overflow-wrap: anywhere; }
.ad-movs small { color: var(--ui-muted); }
@media (max-width: 860px) {
  .ad-cifras { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ad-cifras p { padding: 14px 12px; } .ad-cifras p:nth-child(3) { border-left: 0; } .ad-cifras p:nth-child(n + 3) { border-top: 1px solid var(--db-line); }
  .ad-filtros, .ad-dos { grid-template-columns: minmax(0, 1fr); }
  .ad-lista button { grid-template-columns: minmax(0, 1fr) auto; } .ad-nom { grid-column: 1; } .ad-etq { grid-column: 2; grid-row: 1; } .ad-dato { grid-column: 1 / -1; }
}
</style>
