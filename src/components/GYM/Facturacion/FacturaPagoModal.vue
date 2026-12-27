<script setup lang="ts">
import { monedaActual, regionActual } from '@/utils/region';
// Factura CFDI de un pago (Ingresos → botón "Factura"). Gerencia factura y descarga el XML; cancelar es solo
// del dueño y Admin (AutorizarRolGym). Estados de Facturas_Gym: Pendiente | Timbrada | Error | Cancelada.
// El timbrado lleva X-Idempotency-Key: un doble clic o un reintento por red no timbra dos veces.
import { traducir } from '@/i18n/traducir';
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { apiFetch, apiUrl, operacionIdempotente } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';
import {
  MOTIVOS_CANCELACION, REGIMENES_FISCALES, USOS_CFDI, UUID_REGEX,
  etiquetaOpcion, validarReceptor, type EstadoFacturacion, type Factura, type Receptor,
} from '@/utils/cfdi';

export type PagoFacturable = { pagoId: number; nombre: string; monto: number; fecha: string; folio?: string };

const props = defineProps<{ pago: PagoFacturable; lang?: string; puedeCancelar?: boolean; getToken: () => string }>();
const emit = defineEmits<{ close: []; notify: [mensaje: string, tipo: 'success' | 'error'] }>();
const tx = (es: string, en: string) => (props.lang === 'en' ? traducir(es, en) : es);
const dinero = (n: number | string) => Number(n || 0).toLocaleString(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' });
const fechaHora = (iso?: string | null) => (iso ? new Date(iso.replace(' ', 'T')).toLocaleString(regionActual(), { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const cargando = ref(true);
const accion = ref<'' | 'facturar' | 'xml' | 'cancelar'>('');
const error = ref('');
const estado = ref<EstadoFacturacion | null>(null);
const factura = ref<Factura | null>(null);
const op = operacionIdempotente();

const tipoReceptor = ref<'publico' | 'rfc'>('publico');
const receptor = reactive<Receptor>({ rfc: '', nombre: '', cp: '', regimen_fiscal: '', uso_cfdi: 'G03' });
const intento = ref(false);
const erroresServidor = ref<Record<string, string>>({});
const errores = computed<Record<string, string>>(() => ({
  ...(intento.value && tipoReceptor.value === 'rfc' ? validarReceptor(receptor, props.lang) : {}),
  ...erroresServidor.value,
}));

const cancelando = ref(false);
const motivo = ref('02');
const sustituto = ref('');
const errorSustituto = computed(() => (motivo.value === '01' && !UUID_REGEX.test(sustituto.value.trim()) ? tx('Escribe el UUID (folio fiscal) de la factura que sustituye a esta.', 'Enter the UUID of the replacement invoice.') : ''));

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try {
    estado.value = await apiFetch<EstadoFacturacion>('/api/gym/facturacion/estado', { token: props.getToken() });
    if (estado.value.configurado) {
      const r = await apiFetch<{ factura: Factura | null }>(`/api/gym/pagos/${props.pago.pagoId}/factura`, { token: props.getToken() });
      factura.value = r.factura;
    }
  } catch (e) {
    error.value = textoSeguro(e);
  } finally {
    cargando.value = false;
  }
};

// Un timbrado que quedó "Pendiente" más de 10 minutos se puede forzar (el backend aplica la misma regla).
const pendienteViejo = computed(() => {
  const f = factura.value;
  if (f?.Estado !== 'Pendiente' || !f.updated_at) return false;
  return Date.now() - new Date(f.updated_at.replace(' ', 'T')).getTime() > 10 * 60 * 1000;
});
const puedeFacturar = computed(() => !!estado.value?.configurado && !!estado.value.datos_fiscales && (!factura.value || factura.value.Estado === 'Error' || pendienteViejo.value));

const facturar = async () => {
  if (accion.value) return;
  intento.value = true;
  erroresServidor.value = {};
  error.value = '';
  if (tipoReceptor.value === 'rfc') {
    receptor.rfc = receptor.rfc.trim().toUpperCase();
    if (Object.keys(validarReceptor(receptor, props.lang)).length) return;
  }
  accion.value = 'facturar';
  try {
    const body = tipoReceptor.value === 'rfc' ? { ...receptor, forzar: pendienteViejo.value } : { forzar: pendienteViejo.value };
    const r = await apiFetch<{ message?: string; factura?: Factura }>(`/api/gym/pagos/${props.pago.pagoId}/factura`, { method: 'POST', token: props.getToken(), body, idempotencia: op });
    emit('notify', r.message || tx('Factura timbrada.', 'Invoice stamped.'), 'success');
    intento.value = false;
    await cargar();
  } catch (e) {
    const campos = (e as { campos?: Record<string, string> }).campos;
    if (campos && Object.keys(campos).length) erroresServidor.value = campos;
    error.value = textoSeguro(e);
    // Solo renovar clave de idempotencia ante rechazo determinista 4xx (nunca en timeout/red status 0 o 5xx).
    const st = Number((e as { status?: number })?.status || 0);
    if (st >= 400 && st < 500) op.renovar();
    await cargar();
  } finally {
    accion.value = '';
  }
};

const descargarXml = async () => {
  if (accion.value || !factura.value) return;
  accion.value = 'xml';
  error.value = '';
  try {
    const r = await fetch(apiUrl(`/api/gym/pagos/${props.pago.pagoId}/factura/xml`), { headers: { Accept: 'application/xml', Authorization: `Bearer ${props.getToken()}` }, cache: 'no-store' });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(typeof d?.message === 'string' && r.status < 500 ? d.message : tx('No se pudo descargar el XML.', 'Could not download the XML.'));
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = `CFDI-${(factura.value.UUID || String(props.pago.pagoId)).replace(/[^A-Za-z0-9-]/g, '')}.xml`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) {
    error.value = textoSeguro(e);
  } finally {
    accion.value = '';
  }
};

const cancelar = async () => {
  if (accion.value || !factura.value || errorSustituto.value) return;
  accion.value = 'cancelar';
  error.value = '';
  try {
    const r = await apiFetch<{ message?: string }>(`/api/gym/facturas/${factura.value.ID_Factura}/cancelar`, {
      method: 'POST', token: props.getToken(),
      body: { motivo: motivo.value, sustituto: motivo.value === '01' ? sustituto.value.trim().toUpperCase() : null },
    });
    emit('notify', r.message || tx('Factura cancelada.', 'Invoice cancelled.'), 'success');
    cancelando.value = false;
    await cargar();
  } catch (e) {
    error.value = textoSeguro(e);
  } finally {
    accion.value = '';
  }
};

const etiquetaEstado = computed(() => ({
  Timbrada: tx('Timbrada', 'Stamped'), Cancelada: tx('Cancelada', 'Cancelled'), Pendiente: tx('Timbrando…', 'Stamping…'), Error: tx('Error al timbrar', 'Stamping failed'),
}[factura.value?.Estado || 'Pendiente']));
const motivoCancelacion = computed(() => MOTIVOS_CANCELACION.find((m) => m.clave === factura.value?.Motivo_Cancelacion));

const alTeclado = (e: KeyboardEvent) => { if (e.key === 'Escape' && !accion.value) emit('close'); };
onMounted(() => { void cargar(); document.addEventListener('keydown', alTeclado); });
onBeforeUnmount(() => document.removeEventListener('keydown', alTeclado));
</script>

<template>
  <Teleport to="body">
    <div class="fp-overlay ff-layer" @click.self="!accion && emit('close')">
      <section class="fp-card" role="dialog" aria-modal="true" aria-labelledby="fp-titulo">
        <header class="fp-head">
          <div>
            <span class="fp-eyebrow">CFDI 4.0</span>
            <h2 id="fp-titulo">{{ tx('Factura del pago', 'Payment invoice') }}</h2>
            <p>{{ pago.nombre }} · {{ dinero(pago.monto) }} · {{ pago.fecha }}<template v-if="pago.folio && pago.folio !== '—'"> · {{ tx('Folio', 'Ref.') }} {{ pago.folio }}</template></p>
          </div>
          <button type="button" class="fp-close" :aria-label="tx('Cerrar', 'Close')" :disabled="!!accion" @click="emit('close')">×</button>
        </header>

        <p v-if="error" class="fp-alert error" role="alert">{{ error }}</p>
        <div v-if="cargando" class="fp-skel" aria-busy="true"></div>

        <template v-else-if="estado">
          <div v-if="!estado.configurado" class="fp-alert info">
            {{ tx('La facturación electrónica aún no está activada para tu gimnasio. SAHWA debe conectar el proveedor de facturación (PAC).', 'Electronic invoicing is not enabled for your gym yet. SAHWA must connect the invoicing provider (PAC).') }}
          </div>
          <div v-else-if="!estado.datos_fiscales && !factura" class="fp-alert info">
            {{ tx('Faltan los datos fiscales del gimnasio. El dueño los captura en Perfil → Facturación electrónica.', 'The gym tax details are missing. The owner enters them in Profile → Electronic invoicing.') }}
          </div>
          <p v-if="estado.configurado && estado.sandbox" class="fp-alert warn">{{ tx('Modo de pruebas: las facturas no tienen validez ante el SAT.', 'Test mode: invoices are not valid before the SAT.') }}</p>

          <!-- Factura existente -->
          <div v-if="factura && factura.Estado !== 'Error'" class="fp-factura" :class="'is-' + factura.Estado.toLowerCase()">
            <div class="fp-factura-top">
              <span class="fp-badge">{{ etiquetaEstado }}</span>
              <strong>{{ dinero(factura.Total) }}</strong>
            </div>
            <dl>
              <div v-if="factura.UUID"><dt>{{ tx('Folio fiscal (UUID)', 'Tax ID (UUID)') }}</dt><dd class="mono">{{ factura.UUID }}</dd></div>
              <div><dt>{{ tx('Receptor', 'Recipient') }}</dt><dd>{{ factura.Receptor_Nombre }} <small>{{ factura.Receptor_RFC }}</small></dd></div>
              <div v-if="factura.Timbrada_En"><dt>{{ tx('Timbrada', 'Stamped') }}</dt><dd>{{ fechaHora(factura.Timbrada_En) }}</dd></div>
              <div v-if="factura.Estado === 'Cancelada'"><dt>{{ tx('Cancelada', 'Cancelled') }}</dt><dd>{{ fechaHora(factura.Cancelada_En) }}<small v-if="motivoCancelacion">{{ etiquetaOpcion(motivoCancelacion, lang || 'es') }}</small></dd></div>
            </dl>
            <p v-if="factura.Estado === 'Pendiente'" class="fp-hint">
              {{ pendienteViejo
                ? tx('El timbrado anterior no terminó. Revisa en el portal del PAC que no exista ya la factura antes de reintentar.', 'The previous stamping did not finish. Check the PAC portal that the invoice does not already exist before retrying.')
                : tx('El PAC está timbrando esta factura. Actualiza en unos segundos.', 'The PAC is stamping this invoice. Refresh in a few seconds.') }}
            </p>
            <div class="fp-actions">
              <button v-if="factura.Tiene_XML" type="button" class="fp-btn primary" :disabled="!!accion" @click="descargarXml">{{ accion === 'xml' ? tx('Descargando…', 'Downloading…') : tx('Descargar XML', 'Download XML') }}</button>
              <button v-if="factura.Estado === 'Pendiente'" type="button" class="fp-btn" :disabled="!!accion" @click="cargar">{{ tx('Actualizar', 'Refresh') }}</button>
              <button v-if="factura.Estado === 'Timbrada' && puedeCancelar && !cancelando" type="button" class="fp-btn ghost danger" :disabled="!!accion" @click="cancelando = true">{{ tx('Cancelar factura', 'Cancel invoice') }}</button>
            </div>

            <div v-if="cancelando" class="fp-cancel">
              <strong>{{ tx('Cancelar ante el SAT', 'Cancel with the SAT') }}</strong>
              <p class="fp-hint">{{ tx('La cancelación no se puede deshacer. El pago sigue registrado; solo se anula su factura.', 'Cancellation cannot be undone. The payment stays recorded; only its invoice is voided.') }}</p>
              <label>{{ tx('Motivo', 'Reason') }}
                <select v-model="motivo"><option v-for="m in MOTIVOS_CANCELACION" :key="m.clave" :value="m.clave">{{ etiquetaOpcion(m, lang || 'es') }}</option></select>
              </label>
              <label v-if="motivo === '01'" :class="{ invalid: sustituto && errorSustituto }">{{ tx('UUID de la factura que la sustituye', 'UUID of the replacement invoice') }}
                <input v-model="sustituto" type="text" maxlength="36" autocomplete="off" spellcheck="false" placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX" />
                <small v-if="sustituto && errorSustituto">{{ errorSustituto }}</small>
              </label>
              <div class="fp-actions">
                <button type="button" class="fp-btn danger" :disabled="!!accion || !!errorSustituto" @click="cancelar">{{ accion === 'cancelar' ? tx('Cancelando…', 'Cancelling…') : tx('Confirmar cancelación', 'Confirm cancellation') }}</button>
                <button type="button" class="fp-btn ghost" :disabled="!!accion" @click="cancelando = false">{{ tx('Volver', 'Back') }}</button>
              </div>
            </div>
          </div>

          <p v-if="factura?.Estado === 'Error'" class="fp-alert error">
            {{ tx('El intento anterior falló', 'The previous attempt failed') }}: {{ factura.Error || tx('sin detalle del PAC', 'no detail from the PAC') }}
          </p>

          <!-- Formulario para timbrar -->
          <form v-if="puedeFacturar" class="fp-form" novalidate @submit.prevent="facturar">
            <fieldset class="fp-tipo">
              <legend>{{ tx('¿A quién se factura?', 'Who is the invoice for?') }}</legend>
              <label :class="{ on: tipoReceptor === 'publico' }"><input v-model="tipoReceptor" type="radio" value="publico" /><span><strong>{{ tx('Público en general', 'General public') }}</strong><small>{{ tx('El socio no pidió factura a su nombre.', 'The member did not request an invoice in their name.') }}</small></span></label>
              <label :class="{ on: tipoReceptor === 'rfc' }"><input v-model="tipoReceptor" type="radio" value="rfc" /><span><strong>{{ tx('Con RFC del cliente', "With the client's RFC") }}</strong><small>{{ tx('Usa los datos de su constancia de situación fiscal.', 'Use the details from their tax certificate.') }}</small></span></label>
            </fieldset>
            <div v-if="tipoReceptor === 'rfc'" class="fp-grid">
              <label :class="{ invalid: errores.rfc }">RFC
                <input v-model="receptor.rfc" type="text" maxlength="13" autocomplete="off" spellcheck="false" :aria-invalid="!!errores.rfc" @input="receptor.rfc = receptor.rfc.toUpperCase()" />
                <small v-if="errores.rfc" role="alert">{{ errores.rfc }}</small>
              </label>
              <label :class="{ invalid: errores.cp }">{{ tx('CP fiscal', 'Tax postal code') }}
                <input v-model="receptor.cp" type="text" inputmode="numeric" maxlength="5" autocomplete="off" :aria-invalid="!!errores.cp" />
                <small v-if="errores.cp" role="alert">{{ errores.cp }}</small>
              </label>
              <label class="wide" :class="{ invalid: errores.nombre }">{{ tx('Nombre o razón social', 'Name or legal name') }}
                <input v-model="receptor.nombre" type="text" maxlength="254" autocomplete="off" :placeholder="tx('Tal como aparece en la constancia fiscal', 'Exactly as on the tax certificate')" :aria-invalid="!!errores.nombre" />
                <small v-if="errores.nombre" role="alert">{{ errores.nombre }}</small>
              </label>
              <label class="wide" :class="{ invalid: errores.regimen_fiscal }">{{ tx('Régimen fiscal', 'Tax regime') }}
                <select v-model="receptor.regimen_fiscal" :aria-invalid="!!errores.regimen_fiscal">
                  <option value="" disabled>{{ tx('Elige el régimen…', 'Choose the regime…') }}</option>
                  <option v-for="r in REGIMENES_FISCALES" :key="r.clave" :value="r.clave">{{ etiquetaOpcion(r, lang || 'es') }}</option>
                </select>
                <small v-if="errores.regimen_fiscal" role="alert">{{ errores.regimen_fiscal }}</small>
              </label>
              <label class="wide" :class="{ invalid: errores.uso_cfdi }">{{ tx('Uso del CFDI', 'CFDI use') }}
                <select v-model="receptor.uso_cfdi"><option v-for="u in USOS_CFDI" :key="u.clave" :value="u.clave">{{ etiquetaOpcion(u, lang || 'es') }}</option></select>
                <small v-if="errores.uso_cfdi" role="alert">{{ errores.uso_cfdi }}</small>
              </label>
            </div>
            <div class="fp-actions">
              <button type="submit" class="fp-btn primary" :disabled="!!accion">
                {{ accion === 'facturar' ? tx('Timbrando…', 'Stamping…') : factura ? tx('Reintentar factura', 'Retry invoice') : tx('Timbrar factura', 'Stamp invoice') }}
              </button>
              <button type="button" class="fp-btn ghost" :disabled="!!accion" @click="emit('close')">{{ tx('Cerrar', 'Close') }}</button>
            </div>
          </form>
        </template>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.fp-overlay {
  --fp-accent: var(--color-highlight, var(--ff-highlight));
  --fp-card: var(--bg-cards, var(--ff-surface));
  --fp-text: var(--color-texto-general, var(--ff-text));
  --fp-muted: color-mix(in srgb, var(--fp-text) 62%, transparent);
  --fp-line: color-mix(in srgb, var(--fp-text) 14%, transparent);
  position: fixed; inset: 0; z-index: var(--ff-z-dialog); display: flex; align-items: center; justify-content: center;
  padding: 20px; padding-bottom: max(20px, var(--ff-bottom-clear)); background: var(--ff-overlay);
}
.fp-card { width: min(560px, 100%); max-height: calc(100dvh - 40px); overflow-y: auto; display: grid; gap: 14px; padding: 22px; border: 1px solid var(--fp-line); border-radius: 18px; background: var(--fp-card); color: var(--fp-text); box-shadow: 0 24px 60px rgba(0, 0, 0, .45); }
.fp-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.fp-eyebrow { color: var(--fp-accent); font-size: .65rem; font-weight: 800; letter-spacing: 1.2px; }
.fp-head h2 { margin: 2px 0 4px; font-size: 1.25rem; }
.fp-head p { margin: 0; color: var(--fp-muted); font-size: .82rem; }
.fp-close { width: 36px; height: 36px; flex: none; border: 1px solid var(--fp-line); border-radius: 10px; background: transparent; color: var(--fp-text); font-size: 1.3rem; line-height: 1; cursor: pointer; }
.fp-alert { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: .84rem; line-height: 1.45; }
.fp-alert.error { background: var(--ff-danger-soft); color: var(--ff-danger); }
.fp-alert.warn { background: var(--ff-warning-soft); color: var(--ff-warning); }
.fp-alert.info { background: color-mix(in srgb, var(--fp-text) 7%, transparent); color: var(--fp-text); }
.fp-skel { height: 140px; border-radius: 14px; background: linear-gradient(90deg, var(--fp-line), transparent, var(--fp-line)); background-size: 200% 100%; animation: fp-sh 1.2s linear infinite; }
@keyframes fp-sh { to { background-position: -200% 0; } }
.fp-factura { display: grid; gap: 12px; padding: 14px; border: 1px solid var(--fp-line); border-radius: 14px; }
.fp-factura.is-timbrada { border-color: color-mix(in srgb, var(--ff-success) 40%, transparent); }
.fp-factura.is-cancelada { opacity: .85; }
.fp-factura-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.fp-badge { padding: 3px 10px; border-radius: 999px; font-size: .74rem; font-weight: 700; background: color-mix(in srgb, var(--fp-text) 10%, transparent); }
.is-timbrada .fp-badge { background: var(--ff-success-soft); color: var(--ff-success); }
.is-cancelada .fp-badge { background: var(--ff-danger-soft); color: var(--ff-danger); }
.is-pendiente .fp-badge { background: var(--ff-warning-soft); color: var(--ff-warning); }
.fp-factura dl { display: grid; gap: 8px; margin: 0; }
.fp-factura dt { color: var(--fp-muted); font-size: .7rem; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; }
.fp-factura dd { margin: 2px 0 0; display: grid; gap: 2px; overflow-wrap: anywhere; font-weight: 600; }
.fp-factura dd small { color: var(--fp-muted); font-weight: 500; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .85rem; }
.fp-hint { margin: 0; color: var(--fp-muted); font-size: .78rem; line-height: 1.5; }
.fp-cancel { display: grid; gap: 10px; padding: 14px; border: 1px solid color-mix(in srgb, var(--ff-danger) 35%, transparent); border-radius: 12px; background: color-mix(in srgb, var(--ff-danger) 5%, transparent); }
.fp-form { display: grid; gap: 14px; }
.fp-tipo { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0; padding: 0; border: 0; }
.fp-tipo legend { margin-bottom: 8px; color: var(--fp-muted); font-size: .78rem; font-weight: 700; }
.fp-tipo label { display: flex; gap: 10px; align-items: flex-start; padding: 12px; border: 1px solid var(--fp-line); border-radius: 12px; cursor: pointer; }
.fp-tipo label.on { border-color: var(--fp-accent); background: color-mix(in srgb, var(--fp-accent) 8%, transparent); }
.fp-tipo input { margin-top: 3px; accent-color: var(--fp-accent); }
.fp-tipo span { display: grid; gap: 3px; }
.fp-tipo small { color: var(--fp-muted); font-size: .74rem; line-height: 1.35; }
.fp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.fp-grid .wide { grid-column: 1 / -1; }
.fp-form label:not(.fp-tipo label), .fp-cancel label { display: grid; gap: 6px; min-width: 0; color: var(--fp-muted); font-size: .78rem; font-weight: 600; }
.fp-grid input, .fp-grid select, .fp-cancel input, .fp-cancel select { width: 100%; min-height: 42px; box-sizing: border-box; padding: 0 12px; border: 1px solid var(--fp-line); border-radius: 10px; background: color-mix(in srgb, var(--fp-text) 4%, transparent); color: var(--fp-text); font: inherit; }
.fp-grid select option, .fp-cancel select option { background: var(--fp-card); color: var(--fp-text); }
.fp-grid input:focus, .fp-grid select:focus, .fp-cancel input:focus, .fp-cancel select:focus { outline: 2px solid color-mix(in srgb, var(--fp-accent) 60%, transparent); outline-offset: 1px; }
.invalid input, .invalid select { border-color: color-mix(in srgb, var(--ff-danger) 60%, transparent) !important; }
.fp-form small[role='alert'], .fp-cancel .invalid small { color: var(--ff-danger); font-weight: 500; font-size: .74rem; }
.fp-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.fp-btn { min-height: 40px; padding: 0 16px; border: 1px solid var(--fp-line); border-radius: 12px; background: transparent; color: var(--fp-text); font-weight: 700; cursor: pointer; }
.fp-btn:disabled { opacity: .5; cursor: not-allowed; }
.fp-btn.primary { border-color: transparent; background: var(--color-botones, var(--fp-accent)); color: var(--color-texto-botones, #0a0a0a); }
.fp-btn.ghost { border-color: transparent; color: var(--fp-muted); }
.fp-btn.danger { color: var(--ff-danger); }
.fp-btn.danger:not(.ghost) { border-color: color-mix(in srgb, var(--ff-danger) 45%, transparent); background: var(--ff-danger-soft); }
@media (prefers-reduced-motion: reduce) { .fp-skel { animation: none; } }
@media (max-width: 560px) {
  .fp-overlay { align-items: flex-end; padding: 0; }
  .fp-card { max-height: 92dvh; border-radius: 18px 18px 0 0; padding-bottom: max(22px, var(--ff-bottom-clear)); }
  .fp-tipo, .fp-grid { grid-template-columns: minmax(0, 1fr); }
  .fp-actions .fp-btn { flex: 1 1 100%; }
}
</style>
