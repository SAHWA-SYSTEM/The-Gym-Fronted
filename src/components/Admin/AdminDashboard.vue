<script setup lang="ts">
/** Panel de SAHWA: todos los gimnasios y cómo va su mensualidad. No muestra datos de socios ni de cobros de cada gimnasio. */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import cumbre from '@/assets/portada/acceso/cumbre.webp';
import AppPagination from '@/components/ui/AppPagination.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import DashCountUp from '@/components/GYM/Dashboard/DashCountUp.vue';
import DashIngresosGrafica from '@/components/GYM/Dashboard/DashIngresosGrafica.vue';
import DashPanel from '@/components/GYM/Dashboard/DashPanel.vue';
import DosFactoresCard from '@/components/GYM/Profile/DosFactoresCard.vue';
import AdminGimnasio from './AdminGimnasio.vue';
import AdminIcono from './AdminIcono.vue';
import AdminMarca from './AdminMarca.vue';
import { etiqueta, fecha, mensualidad, nombreEstado, nombrePlan, pedir, pesos, queda, recordatorio, tonoEstado, vencimiento, type Filtro, type Gym, type Resumen } from './adminApi';
import { PLANES } from '@/landing/planes';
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
    ['', tx('Todos', 'All'), r?.gimnasios, 'title'], ['Vencido', tx('Deben', 'Overdue'), r?.vencidos, 'danger'], ['PorVencer', tx('Por vencer', 'Expiring soon'), r?.por_vencer, 'warning'], ['Activo', nombreEstado('Activo'), r?.activos, 'success'],
    ['Pendiente', nombreEstado('Pendiente'), r?.pendientes, 'info'], ['Pausado', nombreEstado('Pausado'), r?.pausados, 'muted'], ['Suspendido', tx('Bloqueados', 'Blocked'), r?.suspendidos, 'danger'], ['Eliminado', tx('Papelera', 'Trash'), r?.eliminados, 'muted'],
  ] as [Filtro, string, number | undefined, string][]).map(([valor, texto, n, tono]) => ({ valor, texto, n, tono }));
});
const numero = (n: number) => n.toLocaleString(idioma.value);

// ===== Portada: lo primero que hay que atender =====
const hoy = computed(() => { const t = new Intl.DateTimeFormat(idioma.value, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()); return t.charAt(0).toUpperCase() + t.slice(1); });
const aviso = computed((): { texto: string; boton?: string; filtro?: Filtro } => {
  const r = resumen.value!;
  if (r.vencidos) return { texto: r.vencidos === 1 ? tx('1 gimnasio debe su mensualidad', '1 gym owes its monthly fee') : tx(`${r.vencidos} gimnasios deben su mensualidad`, `${r.vencidos} gyms owe their monthly fee`), boton: tx('Ver quién debe', 'See who owes'), filtro: 'Vencido' };
  if (r.por_vencer) return { texto: r.por_vencer === 1 ? tx('1 gimnasio está por vencer', '1 gym is about to expire') : tx(`${r.por_vencer} gimnasios están por vencer`, `${r.por_vencer} gyms are about to expire`), boton: tx('Ver por vencer', 'See expiring'), filtro: 'PorVencer' };
  return { texto: r.gimnasios ? tx('Todos están al corriente', 'Everyone is up to date') : tx('Todavía no hay gimnasios registrados', 'No gyms have signed up yet') };
});
const lista = ref<HTMLElement | null>(null);
function verFiltro(f: Filtro) {
  filtro.value = f;
  lista.value?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

// ===== Lo cobrado y lo que se espera cada mes =====
const elegido = ref(5);
const puntos = computed(() => (resumen.value?.meses ?? []).map(({ mes, monto }) => {
  const d = new Date(`${mes}-15T12:00:00Z`), f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(idioma.value, { ...o, timeZone: 'UTC' }).format(d);
  return { clave: mes, corto: f({ month: 'short' }).replace('.', ''), nombre: f({ month: 'long', year: 'numeric' }), valor: monto };
}));
const mesElegido = computed(() => puntos.value[elegido.value]);
const TONOS_PLAN = ['muted', 'azul', 'menta', 'sol', 'coral', 'rosa', 'lima'];
const planes = computed(() => PLANES.map((p, i) => ({ id: p.id, nombre: p.nombre(), n: resumen.value?.planes?.find((x) => x.plan === p.id)?.n ?? 0, cada: mensualidad(p.id), color: i ? `var(--ld-${TONOS_PLAN[i]})` : 'var(--db-muted)' })).filter((p) => p.n));
const alMes = computed(() => planes.value.reduce((t, p) => t + p.n * p.cada, 0));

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
  <section v-if="resumen" class="ad-hero" :style="{ '--foto': `url(${cumbre})` }">
    <div class="ad-hero__texto">
      <p>{{ hoy }}</p>
      <h1>{{ aviso.texto }}</h1>
      <FfButton v-if="aviso.filtro" tamano="lg" @click="verFiltro(aviso.filtro)">{{ aviso.boton }}</FfButton>
    </div>
    <dl class="ad-hero__datos">
      <div><dt>{{ tx('Gimnasios', 'Gyms') }}</dt><dd><DashCountUp :value="numero(resumen.gimnasios)" /></dd></div>
      <div><dt>{{ tx('Sucursales', 'Branches') }}</dt><dd><DashCountUp :value="numero(resumen.sedes)" /></dd></div>
      <div><dt>{{ tx('Socios activos', 'Active members') }}</dt><dd><DashCountUp :value="numero(resumen.socios)" /></dd></div>
    </dl>
  </section>
  <h1 v-else class="ad-t">{{ tx('Gimnasios', 'Gyms') }}</h1>

  <div v-if="resumen && puntos.length" class="db-grid-2 amplia">
    <DashPanel tag="section" :title="tx('Lo que has cobrado', 'What you have collected')">
      <p class="db-cifra ad-cifra"><strong><DashCountUp :value="pesos(mesElegido?.valor ?? 0)" :duration="500" /></strong><span>{{ mesElegido?.nombre }}</span></p>
      <DashIngresosGrafica v-model="elegido" :puntos="puntos" />
      <p v-if="!puntos.some((p) => p.valor)" class="ad-nota">{{ tx('Registra el primer pago de un gimnasio y aquí empezará a crecer.', 'Record the first payment from a gym and this will start to grow.') }}</p>
    </DashPanel>
    <DashPanel tag="section" :title="tx('Lo que esperas cada mes', 'What you expect each month')">
      <p class="db-cifra ad-cifra"><strong><DashCountUp :value="pesos(alMes)" /></strong><span>{{ tx('si todos pagan su plan', 'if everyone pays their plan') }}</span></p>
      <div v-if="planes.length" class="db-barra" aria-hidden="true"><i v-for="p in planes" :key="p.id" :style="{ '--tono': p.color, flexGrow: p.n }"></i></div>
      <ul class="ad-planes">
        <li v-for="p in planes" :key="p.id" :style="{ '--tono': p.color }"><i aria-hidden="true"></i><span>{{ p.nombre }}<small>{{ p.n === 1 ? tx('1 gimnasio', '1 gym') : tx(`${p.n} gimnasios`, `${p.n} gyms`) }}</small></span><b>{{ p.cada ? pesos(p.cada * p.n) : tx('Sin mensualidad', 'No monthly fee') }}</b></li>
      </ul>
      <p v-if="!alMes" class="ad-nota ad-abajo">{{ tx('Cuando un gimnasio pase a un plan de pago, aquí verás cuánto esperas cobrar.', 'When a gym moves to a paid plan, you will see here how much to expect.') }}</p>
    </DashPanel>
  </div>

  <section ref="lista" class="ad-caja" :aria-label="tx('Mensualidades y cuentas', 'Monthly fees and accounts')">
    <header class="ad-caja__cab">
      <h2>{{ tx('Mensualidades y cuentas', 'Monthly fees and accounts') }}</h2>
      <FfField v-model="buscar" type="search" :aria-label="tx('Buscar', 'Search')" :placeholder="tx('Gimnasio, propietario, correo o ciudad', 'Gym, owner, email or city')" />
    </header>
    <div class="ad-filtros" role="group" :aria-label="tx('Estado', 'Status')">
      <button v-for="x in FILTROS" :key="x.valor" type="button" :class="{ cero: !x.n }" :style="{ '--tono': `var(--db-${x.tono})` }" :aria-pressed="filtro === x.valor" @click="filtro = x.valor"><b>{{ x.n === undefined ? '–' : numero(x.n) }}</b><span>{{ x.texto }}</span></button>
    </div>
    <EstadoVista v-if="error" estado="error" :detalle="error" @reintentar="cargar" />
    <EstadoVista v-else-if="cargando && !gyms.length" estado="cargando" />
    <EstadoVista v-else-if="!gyms.length" estado="vacio" :titulo="filtro || buscar ? tx('Ningún gimnasio con esos datos', 'No gyms match') : tx('Todavía no hay gimnasios registrados', 'No gyms have signed up yet')" />
    <ul v-else class="ad-lista" :aria-busy="cargando">
      <li v-for="(g, i) in gyms" :key="g.id" :style="{ '--tono': `var(--db-${tonoEstado(g)})`, '--i': Math.min(i, 8) }">
        <div class="ad-quien">
          <AdminMarca :id="g.id" :nombre="g.nombre" />
          <div>
            <button type="button" class="ad-abrir" @click="abierto = { gym: g, cobrar: false }">{{ g.nombre }}</button>
            <small>{{ [g.propietario, g.ciudad].filter(Boolean).join(' · ') }}</small>
          </div>
          <span class="ad-etq">{{ etiqueta(g) }}</span>
        </div>
        <div class="ad-vence">
          <p><b>{{ vencimiento(g) }}</b><small v-if="g.vigente_hasta">{{ fecha(g.vigente_hasta) }}</small></p>
          <span class="ad-barra" aria-hidden="true"><i :style="{ '--v': queda(g) }"></i></span>
        </div>
        <dl class="ad-datos">
          <div><dt>{{ tx('Plan', 'Plan') }}</dt><dd>{{ nombrePlan(g.plan) }}</dd></div>
          <div><dt>{{ tx('Último pago', 'Last payment') }}</dt><dd>{{ g.ultimo_pago ? pesos(g.ultimo_pago.monto) : tx('Sin pagos', 'No payments') }}<small v-if="g.ultimo_pago">{{ fecha(g.ultimo_pago.fecha) }}</small></dd></div>
        </dl>
        <div class="ad-manos">
          <a v-if="recordatorio(g)" :href="recordatorio(g)" target="_blank" rel="noopener noreferrer" :title="tx('Recordar por WhatsApp', 'Remind on WhatsApp')" :aria-label="`${tx('Recordar por WhatsApp', 'Remind on WhatsApp')}: ${g.nombre}`"><AdminIcono nombre="whatsapp" /></a>
          <FfButton v-if="g.estado !== 'Eliminado'" :variante="tonoEstado(g) === 'danger' || tonoEstado(g) === 'warning' ? 'primario' : 'secundario'" :aria-label="`${tx('Registrar pago', 'Record payment')}: ${g.nombre}`" @click="abierto = { gym: g, cobrar: true }">{{ tx('Registrar pago', 'Record payment') }}</FfButton>
          <FfButton v-else variante="secundario" @click="abierto = { gym: g, cobrar: false }">{{ tx('Ver opciones', 'See options') }}</FfButton>
        </div>
      </li>
    </ul>
    <AppPagination v-if="total > POR_PAGINA" v-model:page="pagina" v-model:page-size="tamano" :total="total" :sizes="[POR_PAGINA]" />
  </section>

  <div class="db-grid-2 ad-acceso">
    <section class="ad-caja">
      <header class="ad-seg"><span><AdminIcono nombre="llave" /></span><div><h2>{{ tx('Cambiar contraseña', 'Change password') }}</h2><p>{{ tx('Al cambiarla se cierran tus otras sesiones.', 'Changing it closes your other sessions.') }}</p></div></header>
      <form @submit.prevent="cambiarClave">
        <FfField v-model="c.actual" type="password" autocomplete="current-password" :label="tx('Contraseña actual', 'Current password')" :error="c.campos.password_actual" />
        <div class="ad-dos">
          <FfField v-model="c.nueva" type="password" autocomplete="new-password" :label="tx('Contraseña nueva', 'New password')" :error="c.campos.password" />
          <FfField v-model="c.repetida" type="password" autocomplete="new-password" :label="tx('Repite la contraseña nueva', 'Repeat the new password')" :error="c.campos.repetida" />
        </div>
        <PasswordRules v-if="c.nueva" :password="c.nueva" :confirm="c.repetida" :lang="idioma === 'es' ? 'es' : 'en'" />
        <p v-if="c.error" class="ad-error" role="alert">{{ c.error }}</p>
        <FfButton type="submit" variante="secundario" :cargando="c.guardando" :disabled="!c.actual || !c.nueva || !c.repetida">{{ tx('Cambiar contraseña', 'Change password') }}</FfButton>
      </form>
    </section>
    <section class="ad-caja ad-2fa"><span class="ad-2fa__icono"><AdminIcono nombre="escudo" /></span><DosFactoresCard /></section>
  </div>

  <AdminGimnasio v-if="abierto" :gym="abierto.gym" :cobrar="abierto.cobrar" @cambio="cargar" @cerrar="abierto = null" />
</template>

<style scoped>
.ad-t { margin: 0; color: var(--db-title); font-family: var(--ff-font-heading); font-size: clamp(1.8rem, 1.4rem + 1.6vw, 2.6rem); font-weight: 600; line-height: 1.1; }

/* Portada */
.ad-hero { position: relative; display: grid; align-content: end; gap: clamp(28px, 4vw, 56px); min-height: clamp(300px, 34vw, 420px); padding: clamp(20px, 3vw, 40px); overflow: hidden; border-radius: var(--db-radius); background: var(--ui-bg); isolation: isolate; }
.ad-hero::before { content: ''; position: absolute; inset: 0; z-index: -2; background: var(--foto) 60% 40% / cover no-repeat; animation: ad-acerca 14s var(--db-ease) both; }
.ad-hero::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(90deg, rgba(0, 0, 0, 0.72), rgba(0, 0, 0, 0.12) 72%), linear-gradient(0deg, rgba(0, 0, 0, 0.78), transparent 58%); }
@keyframes ad-acerca { from { transform: scale(1.12); } }
.ad-hero__texto { display: grid; justify-items: start; gap: 12px; animation: ad-sube 0.7s var(--db-ease) both; }
.ad-hero__texto p { margin: 0; color: rgba(255, 255, 255, 0.82); font-size: 0.95rem; font-weight: 500; }
.ad-hero__texto h1 { max-width: 15ch; margin: 0 0 6px; color: #fff; font-family: var(--ff-font-heading); font-size: clamp(2.1rem, 1.3rem + 3.4vw, 4.2rem); font-weight: 600; line-height: 1.04; text-wrap: balance; }
.ad-hero__datos { display: flex; flex-wrap: wrap; gap: 14px clamp(24px, 4vw, 56px); margin: 0; animation: ad-sube 0.7s 0.12s var(--db-ease) both; }
.ad-hero__datos div { display: flex; flex-direction: column-reverse; }
.ad-hero__datos dt { color: rgba(255, 255, 255, 0.82); font-size: 0.88rem; }
.ad-hero__datos dd { margin: 0; color: #fff; font-family: var(--ff-font-heading); font-size: clamp(1.5rem, 1.2rem + 1vw, 2.1rem); font-weight: 600; line-height: 1.15; }
@keyframes ad-sube { from { opacity: 0; transform: translateY(16px); } }

.ad-cifra { margin-bottom: 14px; }
:deep(.ig) { flex: 1; height: auto; min-height: clamp(196px, 17vw, 224px); }
.ad-cifra strong { font-size: clamp(2.1rem, 1.6rem + 1.8vw, 3.2rem); }
.ad-cifra > span { color: var(--db-text); font-weight: 500; }
.ad-nota { margin: 14px 0 0; color: var(--db-text); font-size: 0.9rem; line-height: 1.45; }
.ad-abajo { margin-top: auto; padding-top: 14px; }
.ad-planes { display: grid; margin: 12px 0 0; padding: 0; list-style: none; }
.ad-planes li { display: flex; align-items: center; gap: 12px; padding: 12px 0; }
.ad-planes li + li { border-top: 1px solid var(--db-line); }
.ad-planes i { width: 12px; height: 12px; flex: none; border-radius: 4px; background: var(--tono); }
.ad-planes span { flex: 1; min-width: 0; color: var(--db-title); font-weight: 600; }
.ad-planes small { display: block; color: var(--db-muted); font-size: 0.84rem; font-weight: 400; }
.ad-planes b { color: var(--db-title); font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }

/* Gimnasios. Se acomoda según el ancho de la caja, no de la pantalla. */
.ad-caja { container-type: inline-size; min-width: 0; scroll-margin-top: 76px; padding: clamp(16px, 1.9vw, 24px); border: 1px solid var(--db-line); border-radius: var(--db-radius); background: var(--db-card); }
.ad-caja h2 { margin: 0; color: var(--db-title); font-size: 1.25rem; font-weight: 600; line-height: 1.25; }
.ad-caja__cab { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; margin-bottom: 18px; }
.ad-caja__cab > :last-child { flex: 0 1 400px; min-width: min(100%, 260px); }
.ad-filtros { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 8px; margin-bottom: 18px; }
.ad-filtros button { position: relative; display: grid; align-content: center; justify-items: start; gap: 2px; min-width: 0; min-height: 76px; padding: 10px 14px; overflow: hidden; border: 1px solid transparent; border-radius: var(--db-radius-sm); background: color-mix(in srgb, var(--tono) 13%, transparent); color: var(--db-text); font: inherit; text-align: left; cursor: pointer; transition: background-color var(--ui-dur) var(--db-ease), color var(--ui-dur) var(--db-ease); }
.ad-filtros b { color: var(--tono); font-family: var(--ff-font-heading); font-size: 1.7rem; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
.ad-filtros span { max-width: 100%; font-size: 0.86rem; line-height: 1.2; overflow-wrap: anywhere; }
.ad-filtros .cero { background: var(--db-hover); }
.ad-filtros .cero b { color: var(--db-muted); }
.ad-filtros button:hover { background: color-mix(in srgb, var(--tono) 22%, transparent); }
.ad-filtros button[aria-pressed='true'] { background: var(--db-btn); }
.ad-filtros button[aria-pressed='true'] :is(b, span) { color: var(--db-btn-ink); }
.ad-filtros button:focus-visible, .ad-manos a:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }

.ad-lista { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.ad-lista li { position: relative; display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr) minmax(0, 1.15fr) minmax(188px, auto); align-items: center; gap: 16px clamp(16px, 2.4cqi, 32px); padding: 16px 18px; border-radius: var(--db-radius-sm); background: var(--db-hover); animation: ad-sube 0.45s calc(var(--i) * 45ms) var(--db-ease) backwards; transition: background-color var(--ui-dur) var(--db-ease); }
.ad-lista li:hover { background: color-mix(in srgb, var(--ui-text) 10%, transparent); }
.ad-lista li:has(.ad-abrir:focus-visible) { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.ad-quien { display: flex; align-items: center; gap: 14px; min-width: 0; }
.ad-quien > div { flex: 1; min-width: 0; }
.ad-quien small, .ad-vence small, .ad-datos small { color: var(--db-muted); font-size: 0.85rem; }
.ad-quien small { display: block; margin-top: 2px; overflow-wrap: anywhere; }
/* Toda la tarjeta abre la ficha; los botones quedan encima. */
.ad-abrir { padding: 0; border: 0; background: none; color: var(--db-title); font: inherit; font-size: 1.08rem; font-weight: 600; line-height: 1.25; text-align: left; overflow-wrap: anywhere; cursor: pointer; }
.ad-abrir::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.ad-abrir:focus-visible { outline: none; }
.ad-etq { flex: none; padding: 5px 12px; border-radius: 999px; background: color-mix(in srgb, var(--tono) 18%, transparent); color: color-mix(in srgb, var(--tono) 72%, var(--db-title)); font-size: 0.84rem; font-weight: 600; white-space: nowrap; }
.ad-vence { display: grid; gap: 8px; min-width: 0; }
.ad-vence p { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 10px; margin: 0; }
.ad-vence b, .ad-datos dd { color: var(--db-title); font-weight: 600; }
.ad-barra { height: 7px; overflow: hidden; border-radius: 9px; background: color-mix(in srgb, var(--ui-text) 13%, transparent); }
.ad-barra i { display: block; height: 100%; border-radius: inherit; background: var(--tono); transform: scaleX(var(--v)); transform-origin: left; animation: ad-crece 0.9s 0.25s var(--db-ease) backwards; }
@keyframes ad-crece { from { transform: scaleX(0); } }
.ad-datos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin: 0; }
.ad-datos dt { color: var(--db-muted); font-size: 0.85rem; }
.ad-datos dd { margin: 2px 0 0; overflow-wrap: anywhere; }
.ad-datos dd small { display: block; font-weight: 400; }
.ad-manos { position: relative; z-index: 1; display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.ad-manos a { display: grid; place-items: center; width: 44px; height: 44px; flex: none; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--db-success) 17%, transparent); color: var(--db-success); }
.ad-manos a:hover { background: color-mix(in srgb, var(--db-success) 30%, transparent); }

/* Tableta: dos renglones. Celular: tarjeta completa con los botones a lo ancho. */
@container (max-width: 1020px) {
  .ad-filtros { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .ad-lista li { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
  .ad-quien { grid-column: 1 / -1; }
}
@container (max-width: 700px) {
  .ad-lista li { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ad-manos { grid-column: 1 / -1; }
}
@container (max-width: 560px) {
  .ad-caja__cab > :last-child { flex-basis: 100%; }
  .ad-filtros { gap: 6px; }
  .ad-filtros button { justify-items: center; min-height: 72px; padding: 8px 1px; text-align: center; }
  .ad-filtros b { font-size: 1.45rem; } .ad-filtros span { font-size: 0.75rem; letter-spacing: -0.01em; }
  .ad-lista li { grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 16px 14px; }
  .ad-quien { align-items: flex-start; gap: 12px; }
  .ad-manos { grid-column: auto; }
  .ad-manos > :last-child { flex: 1; }
}
@container (max-width: 330px) {
  .ad-filtros { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ad-quien { flex-wrap: wrap; }
  .ad-quien > div { flex-basis: calc(100% - 66px); }
}

/* Mi acceso */
.ad-acceso { align-items: stretch; }
.ad-seg { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; }
.ad-seg p { margin: 3px 0 0; color: var(--db-muted); font-size: 0.88rem; line-height: 1.4; }
.ad-seg > span, .ad-2fa__icono { display: grid; place-items: center; width: 46px; height: 46px; flex: none; border-radius: 28%; background: var(--db-btn); color: var(--db-btn-ink); }
.ad-acceso form { display: grid; justify-items: start; gap: 14px; }
.ad-acceso form > :not(button) { width: 100%; }
.ad-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 14px; }
@container (max-width: 480px) { .ad-dos { grid-template-columns: minmax(0, 1fr); } }
.ad-error { margin: 0; color: var(--ui-danger); }
.ad-2fa { display: flex; align-items: flex-start; gap: 14px; }
.ad-2fa :deep(h2) { color: var(--db-title); font-size: 1.25rem; font-weight: 600; line-height: 1.25; }
.ad-2fa :deep(.df) { flex: 1; min-width: 0; padding: 0; border: 0; background: none; box-shadow: none; }

@media (max-width: 560px) {
  .ad-hero { min-height: 400px; }
  .ad-hero::before { background-position: 82% 40%; }
  .ad-hero__texto :deep(.ff-ui-btn) { width: 100%; }
  .ad-hero__texto { justify-items: stretch; }
  .ad-hero__datos { flex-wrap: nowrap; justify-content: space-between; gap: 8px; }
  .ad-hero__datos dt { font-size: 0.8rem; }
  .ad-hero::after { background: linear-gradient(0deg, rgba(0, 0, 0, 0.86) 20%, rgba(0, 0, 0, 0.5) 62%, transparent); }
}
</style>
