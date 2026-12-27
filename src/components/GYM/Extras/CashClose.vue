<template>
  <section class="cash-panel" role="dialog" aria-modal="true" :aria-label="t('title')">
    <header class="cash-head">
      <div class="cash-head-left">
        <span class="cash-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></svg>
        </span>
        <div>
          <span class="cash-kicker">{{ t('kicker') }}</span>
          <h2 class="cash-title">{{ t('title') }}</h2>
          <p v-if="resumen" class="cash-range">{{ t('shift') }}: {{ fechaHora(resumen.desde) }} → {{ fechaHora(resumen.hasta) }}</p>
        </div>
      </div>
      <button type="button" class="cash-close" :aria-label="t('close')" @click="$emit('close')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </header>

    <div class="cash-body">
    <p v-if="cargando" class="cash-msg" role="status">{{ t('loading') }}</p>
    <p v-else-if="error" class="cash-msg error" role="alert">
      {{ error }} <button type="button" class="link" @click="cargar">{{ t('retry') }}</button>
    </p>

    <template v-else-if="resumen">
      <div class="cash-methods">
        <div v-for="m in metodos" :key="m.key" class="method" :class="'m-' + m.key">
          <span class="method-label">{{ m.label }}</span>
          <strong class="method-value">{{ dinero(resumen.por_metodo[m.key]) }}</strong>
          <small class="method-ops">{{ resumen.operaciones_por_metodo[m.key] }} {{ t('ops') }}</small>
        </div>
      </div>

      <div class="cash-total">
        <span>{{ t('total') }} · {{ resumen.operaciones }} {{ t('ops') }}</span>
        <strong>{{ dinero(resumen.total) }}</strong>
        <small>{{ t('memberships') }} {{ dinero(resumen.membresias) }} · {{ t('events') }} {{ dinero(resumen.eventos) }}</small>
      </div>

      <form id="cash-close-form" class="cash-form" novalidate @submit.prevent="registrar">
        <label class="field" :class="{ invalid: intentado && errores.fondo }">
          <span>{{ t('openingFloat') }}</span>
          <div class="money"><span>{{ simboloMoneda() }}</span><input v-model.number="fondo" type="number" inputmode="decimal" min="0" step="0.01" :aria-invalid="intentado && !!errores.fondo" /></div>
          <small v-if="intentado && errores.fondo" class="field-error" role="alert">{{ errores.fondo }}</small>
        </label>
        <div class="field" :class="{ invalid: intentado && errores.contado }">
          <span class="field-row">
            <label for="cash-counted">{{ t('counted') }}</label>
            <button type="button" class="chip" @click="usarEsperado">{{ t('useExpected') }} {{ dinero(esperado) }}</button>
          </span>
          <div class="money"><span>{{ simboloMoneda() }}</span><input id="cash-counted" v-model.number="contado" type="number" inputmode="decimal" min="0" step="0.01" :placeholder="esperado.toFixed(2)" :aria-invalid="intentado && !!errores.contado" /></div>
          <small v-if="intentado && errores.contado" class="field-error" role="alert">{{ errores.contado }}</small>
          <small v-else class="field-help">{{ t('countedHelp') }}</small>
        </div>
        <label class="field full">
          <span>{{ t('notes') }} <em>{{ t('optional') }}</em></span>
          <textarea v-model="notas" maxlength="500" rows="2" :placeholder="t('notesPh')"></textarea>
        </label>

        <div class="cash-compare full">
          <div><span>{{ t('expected') }}</span><strong>{{ dinero(esperado) }}</strong></div>
          <div><span>{{ t('counted') }}</span><strong>{{ dinero(contadoNum) }}</strong></div>
          <div :class="['diff', diferencia === 0 ? 'ok' : diferencia > 0 ? 'over' : 'short']">
            <span>{{ t('difference') }}</span>
            <strong>{{ diferencia > 0 ? '+' : '' }}{{ dinero(diferencia) }}</strong>
          </div>
        </div>
        <p class="hint full">{{ t('hint') }}</p>
        <p v-if="errorEnvio" class="form-alert error full" role="alert">{{ errorEnvio }}</p>
        <p v-else-if="exito" class="form-alert ok full" role="status">{{ exito }}</p>
      </form>

      <section class="cash-history">
        <h3>{{ t('recent') }}</h3>
        <p v-if="!recientes.length" class="cash-empty">{{ t('noCuts') }}</p>
        <ul v-else>
          <li v-for="c in recientes" :key="c.id" :class="{ fresh: c.id === ultimoId }">
            <div class="h-main">
              <strong>{{ fechaHora(c.cierre) }}</strong>
              <small>{{ c.responsable || t('noResponsible') }}</small>
            </div>
            <div class="h-nums">
              <span v-if="c.total !== null">{{ dinero(c.total) }}</span>
              <span :class="['h-diff', c.diferencia === 0 ? 'ok' : c.diferencia > 0 ? 'over' : 'short']">
                {{ c.diferencia > 0 ? '+' : '' }}{{ dinero(c.diferencia) }}
              </span>
            </div>
          </li>
        </ul>
      </section>
    </template>
    </div>

    <footer v-if="resumen && !cargando && !error" class="cash-foot">
      <button type="button" class="btn-secondary" @click="$emit('close')">{{ t('close') }}</button>
      <button type="submit" form="cash-close-form" class="btn-primary" :disabled="guardando" :aria-busy="guardando">
        {{ guardando ? t('saving') : t('submit') }}
      </button>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { monedaActual, regionActual, simboloMoneda, zonaActual } from '@/utils/region';
import { textoSeguro } from '@/utils/erroresApi';
// Corte de caja del turno, dentro de la sección de Ingresos. Los totales los calcula el backend.
import { ref, computed, onMounted } from 'vue';

const props = defineProps<{ sedeId: number | string; token: string; apiBase: string; lang?: string }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'closed'): void; (e: 'notify', msg: string, type: string): void }>();

type Metodo = 'efectivo' | 'transferencia' | 'tarjeta' | 'otros';
interface Resumen {
  desde: string; hasta: string; total: number; operaciones: number; membresias: number; eventos: number;
  por_metodo: Record<Metodo, number>; operaciones_por_metodo: Record<Metodo, number>;
}
interface Corte { id: number; cierre: string; total: number | null; diferencia: number; responsable: string }

const TXT: Record<string, Record<string, string>> = {
  es: {
    kicker: 'Ingresos', title: 'Corte de caja', shift: 'Turno', close: 'Cerrar', loading: 'Calculando el turno...', retry: 'Reintentar',
    cash: 'Efectivo', transfer: 'Transferencia', card: 'Tarjeta / Stripe', other: 'Otros', ops: 'operaciones',
    total: 'Total del turno', memberships: 'Membresías', events: 'Eventos', openingFloat: 'Fondo inicial de caja',
    counted: 'Efectivo contado', notes: 'Notas', optional: '(opcional)', notesPh: 'Ej. retiro para cambio, billete dañado…',
    expected: 'Efectivo esperado', difference: 'Diferencia',
    hint: 'Efectivo esperado = fondo inicial + cobros en efectivo del turno. Transferencias y tarjeta no entran en la caja física.',
    submit: 'Registrar corte de caja', saving: 'Guardando...', recent: 'Cortes recientes', noCuts: 'Aún no hay cortes registrados en esta sucursal.',
    noResponsible: 'Sin responsable', ok: 'Corte de caja registrado.', noSede: 'Selecciona una sucursal.',
    useExpected: 'Usar', countedHelp: 'Escribe lo que hay físicamente en caja. Puede ser $0.',
    reqCounted: 'Indica el efectivo contado (puede ser 0).', reqFloat: 'Indica el fondo inicial (puede ser 0).',
    negative: 'El monto no puede ser negativo.', fixErrors: 'Revisa los campos marcados.'
  },
  en: {
    kicker: 'Revenue', title: 'Cash close', shift: 'Shift', close: 'Close', loading: 'Calculating shift...', retry: 'Retry',
    cash: 'Cash', transfer: 'Transfer', card: 'Card / Stripe', other: 'Other', ops: 'transactions',
    total: 'Shift total', memberships: 'Memberships', events: 'Events', openingFloat: 'Opening cash float',
    counted: 'Counted cash', notes: 'Notes', optional: '(optional)', notesPh: 'E.g. change withdrawal, damaged bill…',
    expected: 'Expected cash', difference: 'Difference',
    hint: 'Expected cash = opening float + cash payments in the shift. Transfers and cards do not go into the drawer.',
    submit: 'Register cash close', saving: 'Saving...', recent: 'Recent closes', noCuts: 'No cash closes recorded for this branch yet.',
    noResponsible: 'No responsible', ok: 'Cash close registered.', noSede: 'Select a branch.',
    useExpected: 'Use', countedHelp: 'Enter what is physically in the drawer. It can be $0.',
    reqCounted: 'Enter the counted cash (it can be 0).', reqFloat: 'Enter the opening float (it can be 0).',
    negative: 'The amount cannot be negative.', fixErrors: 'Check the highlighted fields.'
  }
};
const t = (k: string) => TXT[props.lang === 'en' ? 'en' : 'es']?.[k] ?? TXT.es?.[k] ?? k;

const metodos = computed(() => [
  { key: 'efectivo' as Metodo, label: t('cash') },
  { key: 'transferencia' as Metodo, label: t('transfer') },
  { key: 'tarjeta' as Metodo, label: t('card') },
  { key: 'otros' as Metodo, label: t('other') }
]);

const resumen = ref<Resumen | null>(null);
const recientes = ref<Corte[]>([]);
const cargando = ref(false);
const guardando = ref(false);
const error = ref('');
const fondo = ref<number | ''>(0);
const contado = ref<number | ''>('');
const notas = ref('');

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const redondear = (v: number) => Math.round(v * 100) / 100;
const contadoNum = computed(() => num(contado.value));
const esperado = computed(() => redondear(num(fondo.value) + num(resumen.value?.por_metodo.efectivo)));
const diferencia = computed(() => redondear(contadoNum.value - esperado.value));
const intentado = ref(false);
const errorEnvio = ref('');
const exito = ref('');
const ultimoId = ref<number | null>(null);
const vacio = (v: unknown) => v === '' || v === null || v === undefined || !Number.isFinite(Number(v));
// 0 es un valor válido: solo se exige que el campo tenga un número no negativo.
const errores = computed(() => ({
  fondo: vacio(fondo.value) ? t('reqFloat') : num(fondo.value) < 0 ? t('negative') : '',
  contado: vacio(contado.value) ? t('reqCounted') : num(contado.value) < 0 ? t('negative') : ''
}));
const valido = computed(() => !errores.value.fondo && !errores.value.contado);
const usarEsperado = () => { contado.value = esperado.value; };

const dinero = (v: number | null | undefined) =>
  num(v).toLocaleString(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' });
const fechaHora = (s: string) => {
  const d = new Date(s); // instante exacto; se muestra en la hora del gimnasio
  return s && !Number.isNaN(d.getTime()) ? d.toLocaleString(regionActual(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: zonaActual() }) : '—';
};

const request = async (opts: RequestInit = {}) => {
  const sede = Number(props.sedeId);
  if (!sede) throw new Error(t('noSede'));
  const url = `${props.apiBase}/api/gym/corte-caja${opts.method === 'POST' ? '' : `?sede_id=${sede}`}`;
  const r = await fetch(url, {
    ...opts,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${props.token}`,
      ...(opts.body ? { 'Content-Type': 'application/json' } : {})
    }
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || Object.values(d.errors || {}).flat().join(' ') || `Error HTTP ${r.status}`);
  return d;
};

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try {
    const d = await request();
    resumen.value = d.resumen;
    recientes.value = Array.isArray(d.recientes) ? d.recientes : [];
  } catch (e) {
    error.value = textoSeguro(e);
  } finally {
    cargando.value = false;
  }
};

const registrar = async () => {
  if (guardando.value) return;
  intentado.value = true;
  errorEnvio.value = '';
  exito.value = '';
  if (!valido.value) {
    errorEnvio.value = t('fixErrors');
    return;
  }
  guardando.value = true;
  try {
    const d = await request({
      method: 'POST',
      body: JSON.stringify({
        sede_id: Number(props.sedeId),
        fondo_inicial: num(fondo.value),
        efectivo_contado: num(contado.value),
        notas: notas.value.trim() || null
      })
    });
    exito.value = d.message || t('ok');
    emit('notify', exito.value, 'success');
    emit('closed');
    ultimoId.value = Number(d.id) || null;
    contado.value = '';
    notas.value = '';
    intentado.value = false;
    // Historial y nuevo turno (que arranca en el cierre recién registrado) sin parpadeo de "cargando".
    if (Array.isArray(d.recientes)) recientes.value = d.recientes;
    try {
      const nuevo = await request();
      resumen.value = nuevo.resumen;
      recientes.value = Array.isArray(nuevo.recientes) ? nuevo.recientes : recientes.value;
    } catch { /* el corte ya quedó guardado; el resumen se recalcula al reabrir */ }
  } catch (e) {
    errorEnvio.value = textoSeguro(e);
    emit('notify', errorEnvio.value, 'error');
  } finally {
    guardando.value = false;
  }
};

onMounted(cargar);
</script>

<style scoped>
.cash-panel {
  --accent: var(--color-highlight, #d4d4d4);
  --coral: var(--color-botones, #ffffff);
  --card: var(--bg-cards, #151515);
  --text: var(--color-texto-general, #bdbdbd);
  --title: var(--color-titulos, #ffffff);
  --muted: color-mix(in srgb, var(--text) 64%, transparent);
  --line: color-mix(in srgb, var(--text) 14%, transparent);
  --surface: color-mix(in srgb, var(--card) 86%, black);
  --ok: var(--ui-success);
  --bad: var(--ui-danger);
  width: min(96vw, 680px); max-height: 92dvh; display: flex; flex-direction: column; overflow: hidden; padding: 0;
  border: 1px solid var(--line); border-radius: var(--app-border-radius, 18px);
  background: var(--card); color: var(--text); font-family: var(--ff-font-body);
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.55); animation: cash-in 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes cash-in { from { opacity: 0; transform: translateY(10px) scale(0.98); } to { opacity: 1; transform: none; } }
.cash-head { flex: none; display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 20px 24px 16px; border-bottom: 1px solid var(--line); }
.cash-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 20px 24px 22px; }
.cash-foot { flex: none; display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid var(--line); background: var(--card); }
.cash-foot > button { min-height: 44px; padding: 0 18px; }
.cash-foot .btn-secondary { border: 1px solid var(--line); border-radius: 12px; background: transparent; color: var(--title); font: inherit; font-weight: 600; cursor: pointer; }
.cash-head-left { display: flex; gap: 14px; align-items: center; min-width: 0; }
.cash-icon { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; color: var(--accent); border-radius: 12px; background: color-mix(in srgb, var(--accent) 12%, transparent); }
.cash-icon svg { width: 24px; height: 24px; }
.cash-kicker { color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
.cash-title { margin: 2px 0 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; }
.cash-range { margin: 4px 0 0; color: var(--muted); font-size: 0.8rem; }
.cash-close { width: 38px; height: 38px; flex-shrink: 0; display: grid; place-items: center; cursor: pointer; color: var(--muted); border: 1px solid var(--line); border-radius: 10px; background: var(--surface); transition: transform 0.15s ease, opacity 0.15s ease; }
.cash-close svg { width: 16px; height: 16px; }
.cash-close:hover { color: var(--text); transform: scale(1.04); }
.cash-msg { padding: 18px; text-align: center; color: var(--muted); }
.cash-msg.error { color: var(--bad); }
.link { border: 0; background: none; color: var(--accent); font-weight: 700; cursor: pointer; }

.cash-methods { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.method { min-width: 0; display: flex; flex-direction: column; gap: 4px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.method-label { color: var(--muted); font-size: 0.74rem; font-weight: 600; }
.method-value { color: var(--title); font-size: 1.05rem; font-family: var(--ff-font-mono); overflow-wrap: anywhere; }
.method-ops { color: var(--muted); font-size: 0.72rem; }
.m-efectivo { border-color: color-mix(in srgb, var(--accent) 35%, var(--line)); }
.m-efectivo .method-value { color: var(--accent); }

.cash-total { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; align-items: center; margin: 12px 0 20px; padding: 14px 16px; border-radius: 12px; background: var(--surface); border: 1px solid var(--line); }
.cash-total span { color: var(--text); font-size: 0.85rem; font-weight: 600; }
.cash-total strong { grid-row: span 2; color: var(--title); font-size: 1.35rem; font-family: var(--ff-font-mono); }
.cash-total small { color: var(--muted); font-size: 0.75rem; }

.cash-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.full { grid-column: 1 / -1; }
.field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.field > span { color: var(--muted); font-size: 0.8rem; font-weight: 600; }
.field em { font-style: normal; font-weight: 500; opacity: 0.8; }
.money { position: relative; }
.money span { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--muted); font-weight: 700; pointer-events: none; }
.money input, .field textarea {
  width: 100%; box-sizing: border-box; padding: 12px 12px 12px 26px; color: var(--title); font: inherit; font-size: 0.95rem;
  border: 1px solid var(--line); border-radius: 10px; background: var(--surface); outline: none; color-scheme: dark;
}
.field textarea { padding-left: 12px; resize: vertical; min-height: 64px; }
.money input:focus, .field textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }

.field-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.chip { border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); border-radius: 999px; padding: 2px 10px; background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); font: inherit; font-size: 0.72rem; font-weight: 700; cursor: pointer; }
.chip:hover { background: color-mix(in srgb, var(--accent) 22%, transparent); }
.field-help { color: var(--muted); font-size: 0.72rem; }
.field-error { color: var(--bad); font-size: 0.74rem; font-weight: 600; }
.field.invalid .money input { border-color: var(--bad); box-shadow: 0 0 0 3px color-mix(in srgb, var(--bad) 16%, transparent); }
.form-alert { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: 0.82rem; font-weight: 600; }
.form-alert.error { color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, transparent); border: 1px solid color-mix(in srgb, var(--bad) 35%, transparent); }
.form-alert.ok { color: var(--ok); background: color-mix(in srgb, var(--ok) 12%, transparent); border: 1px solid color-mix(in srgb, var(--ok) 35%, transparent); }
.cash-history li.fresh { border-color: color-mix(in srgb, var(--ok) 55%, var(--line)); animation: fresh-in 0.6s ease; }
@keyframes fresh-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
.cash-compare { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.cash-compare > div { display: flex; flex-direction: column; gap: 4px; padding: 12px; border-radius: 10px; background: var(--surface); border: 1px solid var(--line); min-width: 0; }
.cash-compare span { color: var(--muted); font-size: 0.74rem; font-weight: 600; }
.cash-compare strong { color: var(--title); font-family: var(--ff-font-mono); font-size: 1rem; overflow-wrap: anywhere; }
.diff.ok strong, .h-diff.ok { color: var(--ok); }
.diff.over strong, .h-diff.over { color: var(--accent); }
.diff.short strong, .h-diff.short { color: var(--bad); }
.hint { margin: 0; color: var(--muted); font-size: 0.76rem; line-height: 1.5; }
.btn-primary { min-height: 44px; border: 0; border-radius: 12px; cursor: pointer; color: var(--color-texto-botones, #0a0a0a); background: var(--coral); font: inherit; font-weight: 700; transition: transform 0.15s ease, opacity 0.15s ease; }
.btn-primary:hover:not(:disabled) { transform: translateY(-1px); }
.btn-primary:disabled { opacity: 0.6; cursor: progress; }

.cash-history { margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--line); }
.cash-history h3 { margin: 0 0 10px; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.05rem; font-weight: 600; }
.cash-empty { margin: 0; color: var(--muted); font-size: 0.85rem; }
.cash-history ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.cash-history li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px; background: var(--surface); border: 1px solid var(--line); }
.h-main { display: flex; flex-direction: column; min-width: 0; }
.h-main strong { color: var(--title); font-size: 0.86rem; }
.h-main small { color: var(--muted); font-size: 0.74rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-nums { display: flex; flex-direction: column; align-items: flex-end; font-family: var(--ff-font-mono); font-size: 0.82rem; color: var(--text); }

.cash-close:focus-visible, .btn-primary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 640px) {
  .cash-head { padding: 16px 16px 14px; }
  .cash-body { padding: 16px; }
  .cash-foot { padding: 12px 16px; }
  .cash-foot > button { flex: 1; }
  .cash-methods { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cash-form, .cash-compare { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) { .cash-panel { animation: none; } .btn-primary, .cash-close { transition: none; } }
</style>
