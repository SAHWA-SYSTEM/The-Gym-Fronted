<script setup lang="ts">
// Perfil del propietario → "Facturación electrónica": estado del PAC y datos fiscales del emisor (el gimnasio).
// Solo el dueño edita (AutorizarRolGym: PUT gym/facturacion/datos-fiscales). El CSD (certificado y llave del SAT)
// nunca pasa por SAHWA: se carga directamente en el portal del PAC.
import { traducir } from '@/i18n/traducir';
import { computed, onMounted, reactive, ref } from 'vue';
import { apiFetch } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';
import { REGIMENES_FISCALES, etiquetaOpcion, validarEmisor, type DatosFiscales, type EstadoFacturacion } from '@/utils/cfdi';

const props = defineProps<{ lang?: string; getToken: () => string }>();
const tx = (es: string, en: string) => (props.lang === 'en' ? traducir(es, en) : es);

const estado = ref<EstadoFacturacion | null>(null);
const cargando = ref(true);
const guardando = ref(false);
const error = ref('');
const ok = ref('');
const editando = ref(false);
const intentoGuardar = ref(false);
const guardados = ref<DatosFiscales | null>(null);
const form = reactive({ rfc: '', razon_social: '', regimen_fiscal: '', cp_expedicion: '', serie: '', activo: true });
const erroresServidor = ref<Record<string, string>>({});

const errores = computed(() => ({ ...(intentoGuardar.value ? validarEmisor(form, props.lang) : {}), ...erroresServidor.value }));

const llenar = (d: DatosFiscales | null) => {
  form.rfc = d?.RFC || '';
  form.razon_social = d?.Razon_Social || '';
  form.regimen_fiscal = d?.Regimen_Fiscal || '';
  form.cp_expedicion = d?.CP_Expedicion || '';
  form.serie = d?.Serie || '';
  form.activo = d ? Boolean(Number(d.Activo)) : true;
};

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try {
    estado.value = await apiFetch<EstadoFacturacion>('/api/gym/facturacion/estado', { token: props.getToken() });
    try {
      const r = await apiFetch<{ datos: DatosFiscales | null }>('/api/gym/facturacion/datos-fiscales', { token: props.getToken() });
      guardados.value = r.datos;
    } catch {
      guardados.value = null; // 503 mientras no existan las tablas (migración pendiente).
    }
    llenar(guardados.value);
    editando.value = !guardados.value;
  } catch (e) {
    estado.value = null;
    error.value = textoSeguro(e);
  } finally {
    cargando.value = false;
  }
};
onMounted(cargar);

const tono = computed(() => {
  const e = estado.value;
  if (!e?.configurado) return { clase: 'muted', titulo: tx('Facturación no activada', 'Invoicing not enabled'), texto: tx('Puedes capturar tus datos fiscales desde ahora. Para timbrar facturas, SAHWA debe conectar el proveedor de facturación (PAC); pídelo a soporte.', 'You can enter your tax details now. To stamp invoices, SAHWA must connect the invoicing provider (PAC); ask support.') };
  if (!guardados.value) return { clase: 'warn', titulo: tx('Faltan tus datos fiscales', 'Tax details missing'), texto: tx('Captúralos para poder facturar los pagos de tus socios.', 'Enter them to invoice member payments.') };
  if (!form.activo) return { clase: 'warn', titulo: tx('Facturación en pausa', 'Invoicing paused'), texto: tx('Tus datos están guardados, pero no se emitirán facturas hasta reactivarla.', 'Your details are saved, but no invoices will be issued until you resume it.') };
  return { clase: 'ok', titulo: e.sandbox ? tx('Facturación activa (modo de pruebas)', 'Invoicing active (test mode)') : tx('Facturación activa', 'Invoicing active'), texto: e.sandbox ? tx('Las facturas se timbran en el ambiente de pruebas del PAC y no tienen validez ante el SAT.', 'Invoices are stamped in the PAC test environment and are not valid before the SAT.') : tx('Ya puedes facturar los pagos desde Ingresos.', 'You can now invoice payments from Revenue.') };
});

const guardar = async () => {
  if (guardando.value) return;
  intentoGuardar.value = true;
  erroresServidor.value = {};
  ok.value = '';
  error.value = '';
  form.rfc = form.rfc.trim().toUpperCase();
  form.serie = form.serie.trim().toUpperCase();
  if (Object.keys(validarEmisor(form, props.lang)).length) return;
  guardando.value = true;
  try {
    const r = await apiFetch<{ message?: string }>('/api/gym/facturacion/datos-fiscales', { method: 'PUT', token: props.getToken(), body: { ...form } });
    ok.value = r.message || tx('Datos fiscales guardados.', 'Tax details saved.');
    intentoGuardar.value = false;
    await cargar();
  } catch (e) {
    const campos = (e as { campos?: Record<string, string> }).campos;
    if (campos && Object.keys(campos).length) erroresServidor.value = campos;
    error.value = textoSeguro(e);
  } finally {
    guardando.value = false;
  }
};

const cancelarEdicion = () => {
  llenar(guardados.value);
  intentoGuardar.value = false;
  erroresServidor.value = {};
  editando.value = false;
};
const regimen = computed(() => REGIMENES_FISCALES.find((r) => r.clave === guardados.value?.Regimen_Fiscal));
</script>

<template>
  <section id="gym-billing" class="settings-card df-card">
    <header class="df-head">
      <div class="df-head-ico">
        <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></svg>
      </div>
      <div class="df-head-copy">
        <span class="df-eyebrow">{{ tx('FACTURACIÓN', 'INVOICING') }}</span>
        <h2>{{ tx('Facturación electrónica (CFDI)', 'Electronic invoicing (CFDI)') }}</h2>
        <p>{{ tx('Datos fiscales con los que tu gimnasio emite las facturas de los pagos.', 'Tax details your gym uses to issue invoices for payments.') }}</p>
      </div>
      <button type="button" class="df-btn ghost" :disabled="cargando || guardando" @click="cargar">{{ tx('Actualizar', 'Refresh') }}</button>
    </header>

    <p v-if="error" class="df-alert error" role="alert">{{ error }}</p>
    <p v-if="ok" class="df-alert okmsg" role="status">{{ ok }}</p>

    <div v-if="cargando" class="df-skel" aria-busy="true"></div>
    <template v-else-if="estado">
      <div class="df-status" :class="tono.clase">
        <span class="df-dot" aria-hidden="true"></span>
        <div><strong>{{ tono.titulo }}</strong><p>{{ tono.texto }}</p></div>
      </div>

      <dl v-if="guardados && !editando" class="df-data">
        <div><dt>RFC</dt><dd>{{ guardados.RFC }}</dd></div>
        <div><dt>{{ tx('Razón social', 'Legal name') }}</dt><dd>{{ guardados.Razon_Social }}</dd></div>
        <div><dt>{{ tx('Régimen fiscal', 'Tax regime') }}</dt><dd>{{ regimen ? etiquetaOpcion(regimen, lang || 'es') : guardados.Regimen_Fiscal }}</dd></div>
        <div><dt>{{ tx('CP de expedición', 'Issuing postal code') }}</dt><dd>{{ guardados.CP_Expedicion }}<small v-if="guardados.Serie">{{ tx('Serie', 'Series') }} {{ guardados.Serie }}</small></dd></div>
      </dl>
      <div v-if="guardados && !editando" class="df-actions">
        <button type="button" class="df-btn" @click="editando = true; ok = ''">{{ tx('Editar datos fiscales', 'Edit tax details') }}</button>
      </div>

      <!-- Sin <form>: la tarjeta vive dentro del formulario del Perfil (un form anidado es inválido y Enter
           enviaría el perfil). Enter guarda solo estos datos. -->
      <div v-if="editando" class="df-form" role="group" :aria-label="tx('Datos fiscales', 'Tax details')" @keydown.enter.prevent="!guardando && guardar()">
        <label :class="{ invalid: errores.rfc }">RFC
          <input v-model="form.rfc" type="text" maxlength="13" autocomplete="off" spellcheck="false" placeholder="ABC010203XY9" :aria-invalid="!!errores.rfc" @input="form.rfc = form.rfc.toUpperCase()" />
          <small v-if="errores.rfc" role="alert">{{ errores.rfc }}</small>
        </label>
        <label :class="{ invalid: errores.razon_social }">{{ tx('Razón social', 'Legal name') }}
          <input v-model="form.razon_social" type="text" maxlength="254" autocomplete="organization" :placeholder="tx('Tal como aparece en la constancia, sin S.A. de C.V.', 'As on the certificate, without S.A. de C.V.')" :aria-invalid="!!errores.razon_social" />
          <small v-if="errores.razon_social" role="alert">{{ errores.razon_social }}</small>
        </label>
        <label class="wide" :class="{ invalid: errores.regimen_fiscal }">{{ tx('Régimen fiscal', 'Tax regime') }}
          <select v-model="form.regimen_fiscal" :aria-invalid="!!errores.regimen_fiscal">
            <option value="" disabled>{{ tx('Elige el régimen…', 'Choose the regime…') }}</option>
            <option v-for="r in REGIMENES_FISCALES" :key="r.clave" :value="r.clave">{{ etiquetaOpcion(r, lang || 'es') }}</option>
          </select>
          <small v-if="errores.regimen_fiscal" role="alert">{{ errores.regimen_fiscal }}</small>
        </label>
        <label :class="{ invalid: errores.cp_expedicion }">{{ tx('Código postal de expedición', 'Issuing postal code') }}
          <input v-model="form.cp_expedicion" type="text" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="64000" :aria-invalid="!!errores.cp_expedicion" />
          <small v-if="errores.cp_expedicion" role="alert">{{ errores.cp_expedicion }}</small>
        </label>
        <label :class="{ invalid: errores.serie }">{{ tx('Serie (opcional)', 'Series (optional)') }}
          <input v-model="form.serie" type="text" maxlength="10" autocomplete="off" placeholder="FF" :aria-invalid="!!errores.serie" @input="form.serie = form.serie.toUpperCase()" />
          <small v-if="errores.serie" role="alert">{{ errores.serie }}</small>
        </label>
        <label class="wide df-check">
          <input v-model="form.activo" type="checkbox" />
          <span>{{ tx('Emitir facturas (desactívalo para pausar la facturación sin borrar tus datos)', 'Issue invoices (turn off to pause invoicing without deleting your details)') }}</span>
        </label>
        <p class="wide df-hint">{{ tx('Tu certificado de sello digital (CSD) se carga directamente en el portal del PAC; SAHWA no lo recibe ni lo guarda.', 'Your digital seal certificate (CSD) is uploaded directly to the PAC portal; SAHWA never receives or stores it.') }}</p>
        <div class="wide df-actions">
          <button type="button" class="df-btn primary" :disabled="guardando" @click="guardar">{{ guardando ? tx('Guardando…', 'Saving…') : tx('Guardar datos fiscales', 'Save tax details') }}</button>
          <button v-if="guardados" type="button" class="df-btn ghost" :disabled="guardando" @click="cancelarEdicion">{{ tx('Cancelar', 'Cancel') }}</button>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.df-card { display: grid; gap: 16px; }
.df-head { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 10px; }
/* El botón Actualizar baja a su propia fila cuando el ancho no alcanza: el título nunca se parte letra por letra. */
.df-head { flex-wrap: wrap; container-type: inline-size; }
.df-head > .df-btn { flex: none; margin-left: auto; }
.df-head h2 { overflow-wrap: normal; word-break: normal; hyphens: manual; text-wrap: balance; }
@container (max-width: 420px) {
  .df-head > .df-btn { margin-left: 54px; }
}
.df-head-ico { display: grid; place-items: center; width: 40px; height: 40px; flex: none; color: var(--accent); background: var(--accent-soft); border: 1px solid var(--accent-border); border-radius: 12px; }
.df-head-ico svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.df-head-copy { flex: 1 1 200px; min-width: min(200px, 100%); }
.df-eyebrow { display: block; margin-bottom: 4px; color: var(--accent); font-size: .625rem; font-weight: 800; letter-spacing: 1.2px; }
.df-head h2 { margin: 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.375rem; font-weight: 600; line-height: 1.2; }
.df-head p { margin: 5px 0 0; color: var(--muted); font-size: .78rem; line-height: 1.5; }
.df-status { display: flex; gap: 12px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 14px; background: color-mix(in srgb, var(--card) 80%, transparent); }
.df-status strong { color: var(--title); }
.df-status p { margin: 3px 0 0; color: var(--muted); font-size: .82rem; line-height: 1.45; }
.df-dot { width: 10px; height: 10px; flex: none; margin-top: 5px; border-radius: 50%; background: var(--muted); }
.df-status.ok { border-color: color-mix(in srgb, var(--ui-success) 35%, transparent); }
.df-status.ok .df-dot { background: var(--ui-success); box-shadow: 0 0 0 4px color-mix(in srgb, var(--ui-success) 18%, transparent); }
.df-status.warn { border-color: color-mix(in srgb, color-mix(in srgb, var(--ff-tono-naranja) 80%, #000) 35%, transparent); }
.df-status.warn .df-dot { background: color-mix(in srgb, var(--ff-tono-naranja) 80%, #000); box-shadow: 0 0 0 4px color-mix(in srgb, color-mix(in srgb, var(--ff-tono-naranja) 80%, #000) 18%, transparent); }
.df-data { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
.df-data > div { padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; min-width: 0; }
.df-data dt { color: var(--muted); font-size: .7rem; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; }
.df-data dd { margin: 4px 0 0; color: var(--title); font-weight: 600; overflow-wrap: anywhere; display: grid; gap: 2px; }
.df-data dd small { color: var(--muted); font-weight: 500; font-size: .75rem; }
.df-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.df-form .wide { grid-column: 1 / -1; }
.df-form label { display: grid; gap: 6px; color: var(--muted); font-size: .78rem; font-weight: 600; min-width: 0; }
.df-form input[type='text'], .df-form select { min-height: 42px; width: 100%; box-sizing: border-box; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); color: var(--title); font: inherit; }
.df-form input:focus, .df-form select:focus { outline: 2px solid var(--accent-border); outline-offset: 1px; }
.df-form label.invalid input, .df-form label.invalid select { border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 60%, transparent); }
.df-form small { color: var(--ui-danger); font-size: .74rem; font-weight: 500; }
.df-check { display: flex !important; align-items: center; gap: 10px !important; }
.df-check input { width: 18px; height: 18px; accent-color: var(--accent); flex: none; }
.df-hint { margin: 0; color: var(--muted); font-size: .76rem; line-height: 1.5; }
.df-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.df-btn { min-height: 40px; padding: 0 16px; border: 1px solid var(--line); border-radius: 12px; background: transparent; color: var(--title); font-weight: 700; cursor: pointer; transition: background-color .2s, border-color .2s, opacity .2s; }
.df-btn:hover:not(:disabled) { border-color: var(--accent-border); background: var(--accent-soft); }
.df-btn:disabled { opacity: .5; cursor: not-allowed; }
.df-btn.primary { border-color: transparent; background: var(--accent); color: var(--on-accent, #0b0b0b); }
.df-btn.primary:hover:not(:disabled) { background: var(--accent); filter: brightness(1.08); }
.df-btn.ghost { border-color: transparent; color: var(--muted); }
.df-alert { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: .84rem; }
.df-alert.error { background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 12%, transparent); color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.df-alert.okmsg { background: color-mix(in srgb, var(--ui-success) 12%, transparent); color: color-mix(in srgb, var(--ui-success) 55%, #fff); }
.df-skel { height: 120px; border-radius: 14px; background: linear-gradient(90deg, var(--line), transparent, var(--line)); background-size: 200% 100%; animation: df-sh 1.2s linear infinite; }
@keyframes df-sh { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .df-skel { animation: none; } }
@media (max-width: 640px) {
  .df-head { flex-wrap: wrap; margin-bottom: 4px; }
  .df-head > .df-btn { margin-left: 54px; min-height: 34px; padding: 0 12px; }
  .df-data, .df-form { grid-template-columns: minmax(0, 1fr); }
  .df-actions .df-btn { flex: 1 1 100%; }
}
</style>
