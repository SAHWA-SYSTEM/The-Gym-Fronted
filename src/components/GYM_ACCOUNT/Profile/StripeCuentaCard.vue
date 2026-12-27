<script setup lang="ts">
import { regionActual } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import { textoSeguro } from '@/utils/erroresApi';
// Perfil del propietario → "Cobro con tarjeta": estado de la cuenta Stripe Connect del gimnasio,
// conexión/finalización del registro (Stripe aloja todo el formulario: datos fiscales, bancarios e identidad)
// y cambio de cuenta. SAHWA nunca recibe ni guarda tarjetas, CLABE ni claves de Stripe:
// el backend solo conserva el identificador público acct_… y devuelve su versión enmascarada.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

// El Perfil comparte su lector de sesión para no duplicar dónde se guarda el token.
const props = defineProps<{ lang?: string; getToken: () => string }>();
const tx = (es: string, en: string) => (props.lang === 'en' ? traducir(es, en) : es);

interface Cuenta {
  conectada: boolean;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  nombre?: string | null;
  correo?: string | null;
  cuenta?: string;
  conectada_desde?: string | null;
  checkouts_abiertos?: number;
  puede_cambiar?: boolean;
}

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const pedir = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${props.getToken()}`, ...init.headers },
    cache: 'no-store',
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const det = data?.errors ? Object.values(data.errors as Record<string, string[]>).flat()[0] : '';
    // Solo mensajes que el backend redacta para el usuario; nunca trazas.
    throw new Error(det || (typeof data?.message === 'string' && r.status < 500 ? data.message : tx('Stripe no respondió. Intenta de nuevo en unos minutos.', 'Stripe did not respond. Try again in a few minutes.')));
  }
  return data as T;
};

const cuenta = ref<Cuenta | null>(null);
const cargando = ref(true);
const accion = ref<'' | 'conectar' | 'desvincular'>('');
const error = ref('');
const ok = ref('');
const cambiando = ref(false);
const confirmacion = ref('');
const motivo = ref('');

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try { cuenta.value = await pedir<Cuenta>('/api/gym/stripe/cuenta'); }
  catch (e) { cuenta.value = null; error.value = textoSeguro(e); }
  finally { cargando.value = false; }
};

const estado = computed(() => {
  const c = cuenta.value;
  if (!c?.conectada) return { clave: 'sin', tono: 'muted', titulo: tx('Sin cuenta conectada', 'No account connected'), texto: tx('Conecta una cuenta Stripe para cobrar con tarjeta en recepción (QR) y para que tus socios paguen su membresía desde la app.', 'Connect a Stripe account to take card payments at the front desk (QR) and let members pay their membership in the app.') };
  if (c.charges_enabled && c.payouts_enabled) return { clave: 'ok', tono: 'ok', titulo: tx('Cobros con tarjeta activos', 'Card payments active'), texto: tx('Los pagos llegan directo a tu cuenta Stripe y de ahí a tu banco.', 'Payments go straight to your Stripe account and then to your bank.') };
  if (c.charges_enabled) return { clave: 'parcial', tono: 'warn', titulo: tx('Cobros activos, depósitos pendientes', 'Charges active, payouts pending'), texto: tx('Ya puedes cobrar, pero Stripe aún no deposita a tu banco. Termina de completar tus datos bancarios.', 'You can charge, but Stripe will not pay out yet. Finish your bank details.') };
  return { clave: 'pendiente', tono: 'warn', titulo: tx('Registro incompleto', 'Onboarding incomplete'), texto: tx('Stripe necesita más información antes de habilitar los cobros. Continúa el registro.', 'Stripe needs more information before enabling charges. Continue onboarding.') };
});

// Al volver de la pestaña de Stripe se actualiza solo.
const alVolver = () => { if (document.visibilityState === 'visible' && accion.value === '' && esperandoStripe) { esperandoStripe = false; void cargar(); } };
let esperandoStripe = false;
onMounted(() => { void cargar(); document.addEventListener('visibilitychange', alVolver); });
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alVolver));

const conectar = async () => {
  if (accion.value) return;
  const tab = window.open('about:blank', '_blank');
  accion.value = 'conectar';
  error.value = '';
  try {
    const data = await pedir<{ url?: string }>('/api/gym/stripe/conectar', { method: 'POST' });
    // Solo se abre un enlace HTTPS de un dominio de Stripe (evita redirecciones abiertas).
    if (!data?.url || !/^https:\/\/([a-z0-9-]+\.)*stripe\.com\//i.test(data.url)) {
      throw new Error(tx('Stripe no devolvió un enlace seguro.', 'Stripe did not return a secure link.'));
    }
    if (tab) { tab.opener = null; tab.location.replace(data.url); } else window.location.assign(data.url);
    esperandoStripe = true;
    ok.value = tx('Completa el registro en la pestaña de Stripe. Al regresar, el estado se actualiza solo.', 'Finish onboarding in the Stripe tab. The status refreshes when you come back.');
  } catch (e) {
    if (tab && !tab.closed) tab.close();
    error.value = textoSeguro(e);
  } finally { accion.value = ''; }
};

const desvincular = async () => {
  if (accion.value || confirmacion.value.trim().toUpperCase() !== 'CAMBIAR') return;
  accion.value = 'desvincular';
  error.value = '';
  try {
    await pedir('/api/gym/stripe/desvincular', { method: 'POST', body: JSON.stringify({ confirmacion: 'CAMBIAR', motivo: motivo.value.trim() || null }) });
    cambiando.value = false;
    confirmacion.value = '';
    motivo.value = '';
    ok.value = tx('Cuenta anterior desvinculada. Ahora conecta la nueva cuenta de cobro.', 'Previous account unlinked. Now connect the new payout account.');
    await cargar();
  } catch (e) { error.value = textoSeguro(e); }
  finally { accion.value = ''; }
};
const fecha = (iso?: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
</script>

<template>
  <section id="gym-payments" class="settings-card sc-card">
    <header class="sc-head">
      <div class="sc-head-ico">
        <svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></svg>
      </div>
      <div class="sc-head-copy">
        <span class="sc-eyebrow">{{ tx('PAGOS', 'PAYMENTS') }}</span>
        <h2>{{ tx('Cobro con tarjeta', 'Card payments') }}</h2>
        <p>{{ tx('Tu cuenta Stripe para cobrar con tarjeta en recepción y en la app de socios.', 'Your Stripe account for card payments at the front desk and in the member app.') }}</p>
      </div>
      <button type="button" class="sc-btn ghost" :disabled="cargando || !!accion" @click="cargar">{{ tx('Actualizar', 'Refresh') }}</button>
    </header>

    <p v-if="error" class="sc-alert error" role="alert">{{ error }}</p>
    <p v-if="ok" class="sc-alert okmsg" role="status">{{ ok }}</p>

    <div v-if="cargando" class="sc-skel" aria-busy="true"></div>
    <template v-else-if="cuenta">
      <div class="sc-status" :class="estado.tono">
        <span class="sc-dot" aria-hidden="true"></span>
        <div><strong>{{ estado.titulo }}</strong><p>{{ estado.texto }}</p></div>
      </div>

      <dl v-if="cuenta.conectada" class="sc-data">
        <div><dt>{{ tx('Cuenta', 'Account') }}</dt><dd>{{ cuenta.nombre || cuenta.cuenta || '—' }}<small v-if="cuenta.nombre && cuenta.cuenta">{{ cuenta.cuenta }}</small></dd></div>
        <div><dt>{{ tx('Correo en Stripe', 'Stripe email') }}</dt><dd>{{ cuenta.correo || '—' }}</dd></div>
        <div><dt>{{ tx('Conectada desde', 'Connected since') }}</dt><dd>{{ fecha(cuenta.conectada_desde) }}</dd></div>
        <div><dt>{{ tx('Cobros / Depósitos', 'Charges / Payouts') }}</dt>
          <dd><span class="sc-pill" :class="{ on: cuenta.charges_enabled }">{{ cuenta.charges_enabled ? tx('Cobros sí', 'Charges on') : tx('Cobros no', 'Charges off') }}</span>
              <span class="sc-pill" :class="{ on: cuenta.payouts_enabled }">{{ cuenta.payouts_enabled ? tx('Depósitos sí', 'Payouts on') : tx('Depósitos no', 'Payouts off') }}</span></dd></div>
      </dl>

      <div class="sc-actions">
        <button v-if="!cuenta.conectada" type="button" class="sc-btn primary" :disabled="!!accion" @click="conectar">
          {{ accion === 'conectar' ? tx('Abriendo Stripe…', 'Opening Stripe…') : tx('Conectar cuenta Stripe', 'Connect Stripe account') }}
        </button>
        <template v-else>
          <button type="button" class="sc-btn" :class="estado.clave === 'ok' ? '' : 'primary'" :disabled="!!accion" @click="conectar">
            {{ accion === 'conectar' ? tx('Abriendo Stripe…', 'Opening Stripe…') : estado.clave === 'ok' ? tx('Actualizar datos en Stripe', 'Update details in Stripe') : tx('Continuar registro en Stripe', 'Continue Stripe onboarding') }}
          </button>
          <button v-if="!cambiando" type="button" class="sc-btn ghost danger" :disabled="!!accion" @click="cambiando = true; ok = ''">{{ tx('Cambiar de cuenta', 'Change account') }}</button>
        </template>
      </div>
      <p v-if="cuenta.conectada" class="sc-hint">{{ tx('Datos bancarios, fiscales y de identidad se editan en Stripe (pestaña segura). SAHWA no los guarda.', 'Bank, tax and identity details are edited in Stripe (secure tab). SAHWA does not store them.') }}</p>

      <div v-if="cambiando && cuenta.conectada" class="sc-change">
        <strong>{{ tx('Cambiar la cuenta de cobro', 'Change payout account') }}</strong>
        <ul>
          <li>{{ tx('La cuenta actual se desvincula de SAHWA; en Stripe no se borra nada y conservas su historial.', 'The current account is unlinked from SAHWA; nothing is deleted in Stripe.') }}</li>
          <li>{{ tx('Hasta conectar la nueva, no habrá cobros con tarjeta (efectivo y transferencia siguen).', 'Until you connect the new one, card payments are off (cash and transfer still work).') }}</li>
          <li>{{ tx('Te enviaremos un aviso de seguridad a tu correo.', 'We will send a security notice to your email.') }}</li>
        </ul>
        <p v-if="(cuenta.checkouts_abiertos || 0) > 0" class="sc-alert error">
          {{ tx(`Hay ${cuenta.checkouts_abiertos} cobro(s) con tarjeta en curso. Espera a que se paguen o expiren (máx. 24 h).`, `There are ${cuenta.checkouts_abiertos} card payment(s) in progress. Wait until they are paid or expire (max 24 h).`) }}
        </p>
        <label>{{ tx('Motivo (opcional)', 'Reason (optional)') }}
          <input v-model="motivo" type="text" maxlength="300" :placeholder="tx('Ej. cambio de razón social', 'e.g. new legal entity')" @keydown.enter.prevent />
        </label>
        <label>{{ tx('Escribe CAMBIAR para confirmar', 'Type CAMBIAR to confirm') }}
          <input v-model="confirmacion" type="text" autocomplete="off" maxlength="10" placeholder="CAMBIAR" @keydown.enter.prevent="desvincular" />
        </label>
        <div class="sc-actions">
          <button type="button" class="sc-btn danger" :disabled="!!accion || confirmacion.trim().toUpperCase() !== 'CAMBIAR' || cuenta.puede_cambiar === false" @click="desvincular">
            {{ accion === 'desvincular' ? tx('Desvinculando…', 'Unlinking…') : tx('Desvincular y conectar otra', 'Unlink and connect another') }}
          </button>
          <button type="button" class="sc-btn ghost" :disabled="!!accion" @click="cambiando = false; confirmacion = ''">{{ tx('Cancelar', 'Cancel') }}</button>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.sc-card { display: grid; gap: 16px; }
/* Mismo encabezado que las demás tarjetas del perfil (.card-header: 26 px hasta el contenido). */
.sc-head { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 10px; }
/* El botón Actualizar baja a su propia fila cuando el ancho no alcanza: el título nunca se parte letra por letra. */
.sc-head { flex-wrap: wrap; container-type: inline-size; }
.sc-head > .sc-btn { flex: none; margin-left: auto; }
.sc-head h2 { overflow-wrap: normal; word-break: normal; hyphens: manual; text-wrap: balance; }
@container (max-width: 420px) {
  .sc-head > .sc-btn { margin-left: 54px; }
}
.sc-head-ico { display: grid; place-items: center; width: 40px; height: 40px; flex: none; color: var(--accent); background: var(--accent-soft); border: 1px solid var(--accent-border); border-radius: 12px; }
.sc-head-ico svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.sc-head-copy { flex: 1 1 200px; min-width: min(200px, 100%); }
.sc-eyebrow { display: block; margin-bottom: 4px; color: var(--accent); font-size: .625rem; font-weight: 800; letter-spacing: 1.2px; }
.sc-head h2 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.375rem; font-weight: 600; line-height: 1.2; }
.sc-head p { margin: 5px 0 0; color: var(--muted); font-size: .78rem; line-height: 1.5; }
.sc-status { display: flex; gap: 12px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 14px; background: color-mix(in srgb, var(--card) 80%, transparent); }
.sc-status strong { color: var(--title); }
.sc-status p { margin: 3px 0 0; color: var(--muted); font-size: .82rem; line-height: 1.45; }
.sc-dot { width: 10px; height: 10px; flex: none; margin-top: 5px; border-radius: 50%; background: var(--muted); }
.sc-status.ok { border-color: color-mix(in srgb, var(--ui-success) 35%, transparent); }
.sc-status.ok .sc-dot { background: var(--ui-success); box-shadow: 0 0 0 4px color-mix(in srgb, var(--ui-success) 18%, transparent); }
.sc-status.warn { border-color: color-mix(in srgb, color-mix(in srgb, var(--ff-tono-naranja) 80%, #000) 35%, transparent); }
.sc-status.warn .sc-dot { background: color-mix(in srgb, var(--ff-tono-naranja) 80%, #000); box-shadow: 0 0 0 4px color-mix(in srgb, color-mix(in srgb, var(--ff-tono-naranja) 80%, #000) 18%, transparent); }
.sc-data { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
.sc-data > div { padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; min-width: 0; }
.sc-data dt { color: var(--muted); font-size: .7rem; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; }
.sc-data dd { margin: 4px 0 0; color: var(--title); font-weight: 600; overflow-wrap: anywhere; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.sc-data dd small { width: 100%; color: var(--muted); font-weight: 500; font-size: .75rem; }
.sc-pill { padding: 2px 9px; border-radius: 999px; background: color-mix(in srgb, var(--muted) 16%, transparent); color: var(--muted); font-size: .72rem; font-weight: 700; }
.sc-pill.on { background: color-mix(in srgb, var(--ui-success) 16%, transparent); color: var(--ui-success); }
.sc-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.sc-btn { min-height: 40px; padding: 0 16px; border: 1px solid var(--line); border-radius: 12px; background: transparent; color: var(--title); font-weight: 700; cursor: pointer; transition: background-color .2s, border-color .2s, opacity .2s; }
.sc-btn:hover:not(:disabled) { border-color: var(--accent-border); background: var(--accent-soft); }
.sc-btn:disabled { opacity: .5; cursor: not-allowed; }
.sc-btn.primary { border-color: transparent; background: var(--accent); color: var(--on-accent, #0b0b0b); }
.sc-btn.primary:hover:not(:disabled) { background: var(--accent); filter: brightness(1.08); }
.sc-btn.ghost { border-color: transparent; color: var(--muted); }
.sc-btn.danger { color: var(--ui-danger); }
.sc-btn.danger:not(.ghost) { border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 40%, transparent); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 12%, transparent); }
.sc-hint { margin: -4px 0 0; color: var(--muted); font-size: .76rem; }
.sc-change { display: grid; gap: 12px; padding: 16px; border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 30%, transparent); border-radius: 14px; background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 5%, transparent); }
.sc-change strong { color: var(--title); }
.sc-change ul { margin: 0; padding-left: 18px; color: var(--muted); font-size: .82rem; line-height: 1.55; }
.sc-change label { display: grid; gap: 6px; color: var(--muted); font-size: .78rem; font-weight: 600; }
.sc-change input { min-height: 42px; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); color: var(--title); font: inherit; }
.sc-change input:focus { outline: 2px solid var(--accent-border); outline-offset: 1px; }
.sc-alert { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: .84rem; }
.sc-alert.error { background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 12%, transparent); color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.sc-alert.okmsg { background: color-mix(in srgb, var(--ui-success) 12%, transparent); color: color-mix(in srgb, var(--ui-success) 55%, #fff); }
.sc-skel { height: 120px; border-radius: 14px; background: linear-gradient(90deg, var(--line), transparent, var(--line)); background-size: 200% 100%; animation: sc-sh 1.2s linear infinite; }
@keyframes sc-sh { to { background-position: -200% 0; } }
@media (max-width: 640px) {
  .sc-head { flex-wrap: wrap; margin-bottom: 4px; }
  .sc-head > .sc-btn { margin-left: 54px; min-height: 34px; padding: 0 12px; }
  .sc-data { grid-template-columns: minmax(0, 1fr); }
  .sc-actions .sc-btn { flex: 1 1 100%; }
}
</style>
