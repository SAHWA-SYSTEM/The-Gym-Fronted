<script setup>
import { monedaActual, regionActual } from '@/utils/region';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { ref, computed, onMounted, onUnmounted, watch, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
};

const route = useRoute();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

const extraTexts = {
  es: {
    fp_pageTitle: 'GESTIÓN DE',
    fp_pageHighlight: 'MOROSIDAD Y RECARGOS',
    fp_pageSubtitle:
      'Configura estados de morosidad, períodos de gracia, multas independientes, límites y notificaciones de pago.',
    fp_kpiRules: 'Reglas activas',
    fp_kpiGrace: 'Período de gracia',
    fp_kpiFines: 'Multas activas',
    fp_kpiCap: 'Tope máximo',
    fp_days: 'días',
    fp_remTitle1: 'Avisos al',
    fp_remTitleHl: 'socio',
    fp_remSubtitle: 'Comunica vencimientos y recargos de forma automática.',
    fp_remBefore: 'Recordatorio antes del vencimiento',
    fp_remBeforeDesc: 'Envía un aviso por correo antes de que venza el pago y el día del corte.',
    fp_daysBefore: 'días antes',
    fp_notifyFine: 'Notificar al aplicar una multa',
    fp_notifyFineDesc:
      'El socio recibe un correo cada vez que se genera un recargo o la multa por baja temporal.',
    fp_notifyGrace: 'Aviso de período de gracia',
    fp_notifyGraceDesc:
      'Al vencer el pago, avisa al socio que está en período de gracia y hasta qué fecha puede pagar sin multa.',
    fp_notifyInactive: 'Aviso de plazo y paso a inactivo',
    fp_notifyInactiveDesc:
      'Avisa al terminar la gracia cuánto falta para pasar a Inactivo y cuando la membresía se inactiva.',
    fp_notifyInactiveOff: 'Requiere el estatus Inactivo activado.',
    fp_noteNoCap: 'Sin tope: las multas pueden acumularse sin límite.',
    fp_warnExceeds: 'La multa activa supera el tope máximo configurado.',
    fp_invalidFine: 'La multa no puede ser mayor que el tope máximo.',
    fp_invalidValues: 'Los montos no pueden ser negativos.',
    fp_optional: 'Opcional ($0 = sin multa)',
    fp_tempTitle: 'Multa por baja temporal',
    fp_tempDesc: 'Se aplica automáticamente como cargo único al poner al cliente en estatus de baja temporal.',
    fp_tempBadge: 'Automática al dar de baja temporal',
    fp_graceFineTitle: 'Multa por saldo pendiente (Período de gracia)',
    fp_graceFineDesc: 'Se aplica al adeudo no pagado tras el período de gracia y se detiene al entrar al plazo de inactivo.',
    fp_inactiveFineTitle: 'Multa por pasar a inactivo',
    fp_inactiveFineDesc: 'Se aplica cuando se cumple el plazo adicional y la membresía pasa a Inactivo.',
    fp_amountLabel: 'Monto ($)',
    fp_freqLabel: 'Frecuencia de aplicación',
    fp_capForInactive: 'Este tope aplica a la multa por pasar a inactivo (la multa por saldo pendiente finaliza al pasar a inactivo).',
    fp_capForGrace: 'Sin multa por inactivo configurada: este tope aplica a la multa por saldo pendiente.'
  },
  en: {
    fp_pageTitle: 'DELINQUENCY &',
    fp_pageHighlight: 'LATE FEE MANAGEMENT',
    fp_pageSubtitle:
      'Configure delinquency statuses, grace periods, independent fines, limits and payment notifications.',
    fp_kpiRules: 'Active rules',
    fp_kpiGrace: 'Grace period',
    fp_kpiFines: 'Active fines',
    fp_kpiCap: 'Maximum cap',
    fp_days: 'days',
    fp_remTitle1: 'Member',
    fp_remTitleHl: 'notices',
    fp_remSubtitle: 'Communicate due dates and charges automatically.',
    fp_remBefore: 'Reminder before due date',
    fp_remBeforeDesc: 'Sends an email notice before payment is due and on the due date.',
    fp_daysBefore: 'days before',
    fp_notifyFine: 'Notify when a fine is applied',
    fp_notifyFineDesc:
      'The member receives an email every time a late fee or temporary leave fine is applied.',
    fp_notifyGrace: 'Grace period notice',
    fp_notifyGraceDesc:
      'When payment is overdue, tells the member they are in the grace period and the last day to pay without a fine.',
    fp_notifyInactive: 'Deactivation deadline notice',
    fp_notifyInactiveDesc:
      'When grace ends, warns how long until the membership becomes Inactive, and notifies when it does.',
    fp_notifyInactiveOff: 'Requires the Inactive status to be enabled.',
    fp_noteNoCap: 'No cap: fines can accumulate without limit.',
    fp_warnExceeds: 'The active fine exceeds the maximum cap.',
    fp_invalidFine: 'The fine cannot exceed the maximum cap.',
    fp_invalidValues: 'Amounts cannot be negative.',
    fp_optional: 'Optional ($0 = no fine)',
    fp_tempTitle: 'Temporary leave fine',
    fp_tempDesc: 'Applied automatically as a one-time charge when a member is set to temporary leave.',
    fp_tempBadge: 'Automatic on temporary leave',
    fp_graceFineTitle: 'Unpaid balance fine (Grace period)',
    fp_graceFineDesc: 'Applied to unpaid balances after grace and stops once the inactive deadline begins.',
    fp_inactiveFineTitle: 'Deactivation fine (Inactive status)',
    fp_inactiveFineDesc: 'Applied when the additional deadline passes and the membership becomes Inactive.',
    fp_amountLabel: 'Amount ($)',
    fp_freqLabel: 'Application frequency',
    fp_capForInactive: 'This cap applies to the deactivation fine (the unpaid balance fine stops once inactive).',
    fp_capForGrace: 'No deactivation fine set: this cap applies to the unpaid balance fine.'
  }
};

const t = (key) => {
  const lang = currentLang.value;
  return (
    traducciones[lang]?.[key] ||
    extraTexts[lang]?.[key] ||
    traducciones.es?.[key] ||
    extraTexts.es?.[key] ||
    key
  );
};

const handleLangChange = (event) => {
  const idioma = event?.detail?.idioma || leerIdiomaRol();
  if (idioma && ['es', 'en'].includes(idioma)) {
    currentLang.value = idioma;
    localStorage.setItem(`${roleKey.value}-idioma`, idioma);
  }
};

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
});

const toastRef = ref(null);
const graceDays = ref(0);
const inactiveDays = ref(7);

const settings = ref({
  pendingStatus: true,
  inactiveStatus: true,
  blockTurnstile: false,
  paymentType: 'membresia',
  tempLeaveFine: 0,
  graceFine: 0,
  graceRecurrence: 'unica',
  inactiveFine: 0,
  inactiveRecurrence: 'unica',
  maxFineLimit: 0,
  fineAmount: 0,
  recurrence: 'unica',
  remindBefore: true,
  remindDays: 3,
  notifyFine: true,
  notifyGrace: true,
  notifyInactive: true
});

const notify = (message, type = 'success') => {
  toastRef.value?.notify?.(message, type);
};

const selectedSede = ref(sessionStorage.getItem('selected_sede_id') || '');
const loading = ref(false);
const saving = ref(false);
const aplicarTodas = ref(false);
const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const api = `${base}${base.endsWith('/api') ? '' : '/api'}/gym/morosidad`;

const request = async (path = '', options = {}) => {
  const token = sessionStorage.getItem('auth_token');
  if (!token) throw new Error('Sesión no iniciada.');
  const r = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok)
    throw new Error(
      data.message ||
        Object.values(data.errors || {}).flat().join(' ') ||
        `Error HTTP ${r.status}`
    );
  return data;
};

const resolveSede = () => {
  selectedSede.value = sessionStorage.getItem('selected_sede_id') || '';
  if (!selectedSede.value) {
    try {
      const acc = JSON.parse(sessionStorage.getItem('gym_account') || '{}');
      selectedSede.value = String((acc.usuario || acc).sedes?.[0]?.ID_Sede || '');
    } catch {}
  }
};

const cargarConfiguracion = async () => {
  resolveSede();
  if (!selectedSede.value) return;
  loading.value = true;
  try {
    const data = await request(`?sede_id=${encodeURIComponent(selectedSede.value)}`);
    if (data.configuracion) {
      const c = data.configuracion;
      graceDays.value = Number(c.graceDays ?? 0);
      inactiveDays.value = Number(c.inactiveDays ?? 7);
      Object.assign(settings.value, c, {
        paymentType: 'membresia',
        tempLeaveFine: Number(c.tempLeaveFine ?? 0),
        graceFine: Number(c.graceFine ?? c.fineAmount ?? 0),
        graceRecurrence: c.graceRecurrence || c.recurrence || 'unica',
        inactiveFine: Number(c.inactiveFine ?? 0),
        inactiveRecurrence: c.inactiveRecurrence || 'unica',
        maxFineLimit: Number(c.maxFineLimit ?? 0)
      });
    }
  } catch (e) {
    notify(textoSeguro(e), 'error');
  } finally {
    loading.value = false;
  }
};

const guardarConfiguracionGeneral = async () => {
  if (saving.value) return;
  clearTimeout(timer);
  if (!selectedSede.value) return notify('Selecciona una sucursal.', 'error');

  const tempFine = Number(settings.value.tempLeaveFine || 0);
  const graceFine = Number(settings.value.graceFine || 0);
  const inactiveFine = Number(settings.value.inactiveFine || 0);
  const cap = Number(settings.value.maxFineLimit || 0);

  if (
    !Number.isFinite(tempFine) ||
    !Number.isFinite(graceFine) ||
    !Number.isFinite(inactiveFine) ||
    !Number.isFinite(cap) ||
    tempFine < 0 ||
    graceFine < 0 ||
    inactiveFine < 0 ||
    cap < 0
  ) {
    return notify(t('fp_invalidValues'), 'error');
  }

  const targetFine = capAppliesToInactive.value ? inactiveFine : graceFine;
  if (cap > 0 && targetFine > cap) {
    return notify(t('fp_invalidFine'), 'error');
  }

  saving.value = true;
  try {
    await request('', {
      method: 'PUT',
      body: JSON.stringify({
        sede_id: Number(selectedSede.value),
        graceDays: graceDays.value,
        inactiveDays: inactiveDays.value,
        ...settings.value,
        paymentType: 'membresia',
        tempLeaveFine: tempFine,
        graceFine,
        inactiveFine,
        maxFineLimit: cap,
        fineAmount: graceFine,
        recurrence: settings.value.graceRecurrence,
        aplicar_todas: aplicarTodas.value
      })
    });
    notify(t('generalSettingsSavedToast'), 'success');
  } catch (e) {
    notify(textoSeguro(e), 'error');
  } finally {
    saving.value = false;
  }
};

let timer = null;
const guardarCambiosRapidos = () => {
  clearTimeout(timer);
  timer = setTimeout(() => guardarConfiguracionGeneral(), 550);
};

const copiandoSedes = ref(false);
const confirmarCopiarSedes = ref(false);

const pedirCopiarSedes = () => {
  if (copiandoSedes.value) return;
  if (!selectedSede.value) return notify('Selecciona una sucursal.', 'error');
  confirmarCopiarSedes.value = true;
};

const copiarSedes = async () => {
  if (copiandoSedes.value) return;
  if (!selectedSede.value) return notify('Selecciona una sucursal.', 'error');
  copiandoSedes.value = true;
  try {
    await request('/copiar-sedes', {
      method: 'POST',
      body: JSON.stringify({ sede_id: Number(selectedSede.value) })
    });
    confirmarCopiarSedes.value = false;
    notify('Configuración copiada a todas las sucursales.', 'success');
  } catch (e) {
    notify(textoSeguro(e), 'error');
  } finally {
    copiandoSedes.value = false;
  }
};

const handleBranchChange = () => {
  clearTimeout(timer);
  void cargarConfiguracion();
};

onMounted(() => {
  window.addEventListener('sahwa:branch-changed', handleBranchChange);
  void cargarConfiguracion();
});
onUnmounted(() => {
  clearTimeout(timer);
  window.removeEventListener('sahwa:branch-changed', handleBranchChange);
});

const incrementDays = () => {
  graceDays.value++;
  guardarCambiosRapidos();
};
const decrementDays = () => {
  if (graceDays.value <= 0) return;
  graceDays.value--;
  guardarCambiosRapidos();
};
const gracePresets = [0, 3, 5, 7, 15];
const inactivePresets = [0, 3, 5, 7, 15, 30];
const setInactiveDays = (days) => {
  inactiveDays.value = days;
  guardarCambiosRapidos();
};
const incInactive = () => setInactiveDays(Math.min(365, inactiveDays.value + 1));
const decInactive = () => setInactiveDays(Math.max(0, inactiveDays.value - 1));
const setGrace = (days) => {
  if (graceDays.value === days) return;
  graceDays.value = days;
  guardarCambiosRapidos();
};
const remindPresets = [1, 3, 5, 7];
const setRemindDays = (days) => {
  if (settings.value.remindDays === days) return;
  settings.value.remindDays = days;
  guardarCambiosRapidos();
};

const fmt = (number) => {
  const value = Number(number) || 0;
  return value.toLocaleString(regionActual(), {
    style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 2
  });
};

const graceFineValue = computed(() => Math.max(Number(settings.value.graceFine) || 0, 0));
const inactiveFineValue = computed(() => Math.max(Number(settings.value.inactiveFine) || 0, 0));
const capAppliesToInactive = computed(
  () => inactiveDays.value > 0 && inactiveFineValue.value > 0
);
const cappedFineValue = computed(
  () => (capAppliesToInactive.value ? inactiveFineValue.value : graceFineValue.value)
);
const capValue = computed(() => Math.max(Number(settings.value.maxFineLimit) || 0, 0));

const fineExceedsLimit = computed(
  () => capValue.value > 0 && cappedFineValue.value > capValue.value
);
</script>

<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="mor-page">
      <FfEncabezado
        icono="multa"
        :ruta="$tx('Administración / Multas', 'Administration / Late fees')"
        :titulo="$tx('Multas y', 'Late fees and')"
        :acento="$tx('recargos', 'surcharges')"
        :detalle="$tx('Días de gracia, montos y qué pasa con quien no paga a tiempo.', 'Grace days, amounts and what happens to late payers.')"
      />

      <!-- El recorrido completo de quien no paga, con las fechas ya sumadas. -->
      <ol class="mr-camino" :aria-label="$tx('Qué pasa cuando un socio no paga', 'What happens when a member does not pay')">
        <li><span>{{ $tx('Día 0', 'Day 0') }}</span><strong>{{ $tx('Vence el pago', 'Payment due') }}</strong><small>{{ settings.pendingStatus ? $tx('Pasa a Pendiente', 'Becomes Pending') : $tx('Sin cambio de estado', 'No status change') }}</small></li>
        <li><span>{{ $tx('Día', 'Day') }} {{ graceDays }}</span><strong>{{ $tx('Termina la tolerancia', 'Grace ends') }}</strong><small>{{ graceFineValue > 0 ? $tx('Multa de', 'Fine of') + ' ' + fmt(graceFineValue) : $tx('Sin multa', 'No fine') }}</small></li>
        <li :class="{ apagado: !settings.inactiveStatus }"><span>{{ $tx('Día', 'Day') }} {{ graceDays + inactiveDays }}</span><strong>{{ $tx('Pasa a Inactivo', 'Becomes Inactive') }}</strong><small>{{ !settings.inactiveStatus ? $tx('Desactivado', 'Turned off') : inactiveFineValue > 0 ? $tx('Multa de', 'Fine of') + ' ' + fmt(inactiveFineValue) : $tx('Sin multa', 'No fine') }}</small></li>
      </ol>

      <div class="mr-etapas">
        <section class="mr-etapa" id="tutorial-step-0">
          <header>
            <div>
              <h2>{{ $tx('Al vencer el pago', 'When payment is due') }}</h2>
              <p>{{ $tx('El socio queda como Pendiente, pero sigue entrando durante la tolerancia.', 'The member becomes Pending but can still enter during grace.') }}</p>
            </div>
            <label class="switch">
              <input type="checkbox" v-model="settings.pendingStatus" :aria-label="t('statusPendingTitle')" @change="guardarCambiosRapidos" />
              <span class="switch-track"><span class="switch-knob"></span></span>
            </label>
          </header>
          <div class="mr-cuerpo">
            <div class="mr-dias">
                <span class="mr-etq">{{ $tx('Días de tolerancia', 'Grace days') }}</span>
                <div class="mr-paso">
                  <button type="button" :disabled="graceDays === 0" :aria-label="$tx('Un día menos', 'One day less')" @click="decrementDays"><i class="bi bi-dash-lg"></i></button>
                  <strong>{{ graceDays }} <small>{{ graceDays === 1 ? $tx('día', 'day') : $tx('días', 'days') }}</small></strong>
                  <button type="button" :aria-label="$tx('Un día más', 'One day more')" @click="incrementDays"><i class="bi bi-plus-lg"></i></button>
                </div>
                <div class="mr-chips">
                  <button v-for="d in gracePresets" :key="'gp-' + d" type="button" :class="{ activo: graceDays === d }" :aria-pressed="graceDays === d" @click="setGrace(d)">{{ d }}</button>
                </div>
              </div>
          </div>
        </section>

        <section class="mr-etapa" id="tutorial-step-1">
          <header>
            <div>
              <h2>{{ $tx('Al terminar la tolerancia', 'When grace ends') }}</h2>
              <p>{{ $tx('Multa por seguir debiendo. Deja de cobrarse cuando pasa a Inactivo.', 'Fine for still owing. It stops once the member becomes Inactive.') }}</p>
            </div>
          </header>
          <div class="mr-cuerpo">
            <div class="fine-grid">
                <div class="field">
                  <label for="mr-gracia">{{ $tx('Monto', 'Amount') }}</label>
                  <div class="money">
                    <span class="money-sign">$</span>
                    <input id="mr-gracia" :data-etiqueta="$tx('Multa al terminar la tolerancia', 'Fine when grace ends')" data-fito-alias="multa|recargo|multa por atraso" type="number" inputmode="decimal" min="0" v-model.number="settings.graceFine" class="control"
                      :class="{ 'is-warn': !capAppliesToInactive && capValue > 0 && graceFineValue > capValue }" />
                  </div>
                </div>
                <div class="field">
                  <label for="mr-gracia-frec">{{ $tx('Se cobra', 'Charged') }}</label>
                  <div class="select-wrap">
                    <select id="mr-gracia-frec" :data-etiqueta="$tx('Cada cuánto se cobra la multa', 'How often the fine is charged')" data-fito-alias="se cobra" v-model="settings.graceRecurrence" class="control" :disabled="graceFineValue <= 0">
                      <option value="unica">{{ $tx('Una sola vez', 'Only once') }}</option>
                      <option value="diaria">{{ $tx('Cada día', 'Every day') }}</option>
                      <option value="semanal">{{ $tx('Cada semana', 'Every week') }}</option>
                      <option value="mensual">{{ $tx('Cada mes', 'Every month') }}</option>
                    </select>
                    <i class="bi bi-chevron-down select-chevron"></i>
                  </div>
                </div>
            </div>
            <p class="mr-ayuda">{{ $tx('Escribe 0 si no quieres cobrar multa.', 'Enter 0 to charge no fine.') }}</p>
          </div>
        </section>

        <section class="mr-etapa">
          <header>
            <div>
              <h2>{{ $tx('Al pasar a Inactivo', 'When it becomes Inactive') }}</h2>
              <p>{{ $tx('Se cuenta desde que termina la tolerancia.', 'Counted from the end of grace.') }}</p>
            </div>
            <label class="switch">
              <input type="checkbox" v-model="settings.inactiveStatus" :aria-label="t('statusInactiveTitle')" @change="guardarCambiosRapidos" />
              <span class="switch-track"><span class="switch-knob"></span></span>
            </label>
          </header>
          <div class="mr-cuerpo">
            <div class="mr-dias">
                <span class="mr-etq">{{ $tx('Días extra antes de inactivar', 'Extra days before deactivation') }}</span>
                <div class="mr-paso">
                  <button type="button" :disabled="inactiveDays === 0" :aria-label="$tx('Un día menos', 'One day less')" @click="decInactive"><i class="bi bi-dash-lg"></i></button>
                  <strong>{{ inactiveDays }} <small>{{ inactiveDays === 1 ? $tx('día', 'day') : $tx('días', 'days') }}</small></strong>
                  <button type="button" :disabled="inactiveDays >= 365" :aria-label="$tx('Un día más', 'One day more')" @click="incInactive"><i class="bi bi-plus-lg"></i></button>
                </div>
                <div class="mr-chips">
                  <button v-for="d in inactivePresets" :key="'iv-' + d" type="button" :class="{ activo: inactiveDays === d }" :aria-pressed="inactiveDays === d" @click="setInactiveDays(d)">{{ d }}</button>
                </div>
              </div>
            <div class="fine-grid">
                <div class="field">
                  <label for="mr-inactivo">{{ $tx('Monto', 'Amount') }}</label>
                  <div class="money">
                    <span class="money-sign">$</span>
                    <input id="mr-inactivo" :data-etiqueta="$tx('Multa al pasar a inactivo', 'Fine when it becomes inactive')" data-fito-alias="multa de inactivo|multa por inactivo|multa por inactividad" type="number" inputmode="decimal" min="0" v-model.number="settings.inactiveFine" class="control"
                      :class="{ 'is-warn': capAppliesToInactive && capValue > 0 && inactiveFineValue > capValue }" />
                  </div>
                </div>
                <div class="field">
                  <label for="mr-inactivo-frec">{{ $tx('Se cobra', 'Charged') }}</label>
                  <div class="select-wrap">
                    <select id="mr-inactivo-frec" :data-etiqueta="$tx('Cada cuánto se cobra la multa de inactivo', 'How often the inactive fine is charged')" v-model="settings.inactiveRecurrence" class="control" :disabled="inactiveFineValue <= 0">
                      <option value="unica">{{ $tx('Una sola vez', 'Only once') }}</option>
                      <option value="diaria">{{ $tx('Cada día', 'Every day') }}</option>
                      <option value="semanal">{{ $tx('Cada semana', 'Every week') }}</option>
                      <option value="mensual">{{ $tx('Cada mes', 'Every month') }}</option>
                    </select>
                    <i class="bi bi-chevron-down select-chevron"></i>
                  </div>
                </div>
            </div>
          </div>
        </section>

        <section class="mr-etapa">
          <header>
            <div>
              <h2>{{ $tx('Otras reglas', 'Other rules') }}</h2>
              <p>{{ $tx('Entrada, baja temporal y límite de multas.', 'Entry, temporary leave and fine limit.') }}</p>
            </div>
          </header>
          <div class="mr-cuerpo">
            <div class="mr-fila">
              <div><strong>{{ $tx('Bloquear la entrada', 'Block entry') }}</strong><p>{{ $tx('El torniquete no deja pasar a Pendientes ni Inactivos. En tolerancia sí entran.', 'The turnstile denies Pending and Inactive members. Members in grace can enter.') }}</p></div>
              <label class="switch">
              <input type="checkbox" v-model="settings.blockTurnstile" :aria-label="t('turnstileBlockTitle')" @change="guardarCambiosRapidos" />
              <span class="switch-track"><span class="switch-knob"></span></span>
            </label>
            </div>
            <div class="fine-grid">
                <div class="field">
                  <label for="mr-baja">{{ $tx('Multa por baja temporal', 'Temporary leave fine') }}</label>
                  <div class="money">
                    <span class="money-sign">$</span>
                    <input id="mr-baja" type="number" inputmode="decimal" min="0" v-model.number="settings.tempLeaveFine" class="control" />
                  </div>
                </div>
                <div class="field">
                  <label for="mr-tope">{{ $tx('Máximo a cobrar en multas', 'Maximum charged in fines') }}</label>
                  <div class="money">
                    <span class="money-sign">$</span>
                    <input id="mr-tope" type="number" inputmode="decimal" min="0" v-model.number="settings.maxFineLimit" class="control" />
                  </div>
                </div>
            </div>
            <p v-if="fineExceedsLimit" class="note danger" role="alert"><i class="bi bi-exclamation-circle"></i> {{ t('fp_warnExceeds') }}</p>
            <p v-else class="mr-ayuda">{{ capValue <= 0 ? t('fp_noteNoCap') : capAppliesToInactive ? t('fp_capForInactive') : t('fp_capForGrace') }}</p>
          </div>
        </section>
      </div>

      <section class="mr-etapa" id="tutorial-step-2">
        <header>
          <div>
            <h2>{{ $tx('Avisos al socio', 'Member notices') }}</h2>
            <p>{{ $tx('Se envían solos, sin que hagas nada.', 'Sent automatically, nothing for you to do.') }}</p>
          </div>
        </header>
        <div class="mr-cuerpo mr-avisos">
          <div class="mr-fila">
            <div>
              <strong>{{ $tx('Antes de que venza', 'Before it is due') }}</strong>
              <p>{{ $tx('Correo de recordatorio y otro el día del corte.', 'Reminder email, plus one on the due date.') }}</p>
              <div v-if="settings.remindBefore" class="mr-chips">
                <button v-for="d in remindPresets" :key="'rp-' + d" type="button" :class="{ activo: settings.remindDays === d }" :aria-pressed="settings.remindDays === d" @click="setRemindDays(d)">{{ d }}</button>
                <span>{{ t('fp_daysBefore') }}</span>
              </div>
            </div>
            <label class="switch">
              <input type="checkbox" v-model="settings.remindBefore" :aria-label="t('fp_remBefore')" @change="guardarCambiosRapidos" />
              <span class="switch-track"><span class="switch-knob"></span></span>
            </label>
          </div>
          <div class="mr-fila">
            <div><strong>{{ $tx('Durante la tolerancia', 'During grace') }}</strong><p>{{ $tx('Le dice hasta qué día puede pagar sin multa.', 'Tells them the last day to pay without a fine.') }}</p></div>
            <label class="switch">
              <input type="checkbox" v-model="settings.notifyGrace" :aria-label="t('fp_notifyGrace')" @change="guardarCambiosRapidos" />
              <span class="switch-track"><span class="switch-knob"></span></span>
            </label>
          </div>
          <div class="mr-fila">
            <div><strong>{{ $tx('Antes de quedar Inactivo', 'Before becoming Inactive') }}</strong><p>{{ settings.inactiveStatus ? $tx('Avisa cuántos días faltan y cuando se inactiva.', 'Says how many days are left and when it happens.') : t('fp_notifyInactiveOff') }}</p></div>
            <label class="switch">
              <input type="checkbox" v-model="settings.notifyInactive" :aria-label="t('fp_notifyInactive')" :disabled="!settings.inactiveStatus" @change="guardarCambiosRapidos" />
              <span class="switch-track"><span class="switch-knob"></span></span>
            </label>
          </div>
          <div class="mr-fila">
            <div><strong>{{ $tx('Cuando se cobra una multa', 'When a fine is charged') }}</strong><p>{{ $tx('Correo con el motivo y el monto.', 'Email with the reason and amount.') }}</p></div>
            <label class="switch">
              <input type="checkbox" v-model="settings.notifyFine" :aria-label="t('fp_notifyFine')" @change="guardarCambiosRapidos" />
              <span class="switch-track"><span class="switch-knob"></span></span>
            </label>
          </div>
        </div>
      </section>

        <div class="sync-box">
          <label class="check">
            <input type="checkbox" v-model="aplicarTodas" />
            <span class="check-box"><i class="bi bi-check-lg"></i></span>
            <span class="check-text">{{ $tx('Aplicar esta configuración a todas las sedes', 'Apply these settings to all branches') }}</span>
          </label>
          <button type="button" class="btn-ghost" :disabled="copiandoSedes || saving || loading" @click="pedirCopiarSedes">
            <i class="bi bi-copy"></i> {{ copiandoSedes ? $tx('Copiando…', 'Copying…') : $tx('Copiar a todas las sedes', 'Copy to all branches') }}
          </button>
        </div>

        <FfDialogo
          v-if="confirmarCopiarSedes"
          :titulo="$tx('Copiar configuración', 'Copy settings')"
          ancho="sm"
          :ocupado="copiandoSedes"
          @cerrar="confirmarCopiarSedes = false"
        >
          <p style="margin: 0;">{{ $tx('¿Copiar la configuración actual de esta sede a todas las demás?', 'Copy this branch’s current settings to all other branches?') }}</p>
          <template #pie>
            <FfButton variante="secundario" :disabled="copiandoSedes" @click="confirmarCopiarSedes = false">{{ $tx('Cancelar', 'Cancel') }}</FfButton>
            <FfButton :cargando="copiandoSedes" :texto-cargando="$tx('Copiando…', 'Copying…')" @click="copiarSedes">{{ $tx('Copiar a todas', 'Copy to all') }}</FfButton>
          </template>
        </FfDialogo>

      <div class="mr-guardar">
        <FfButton :cargando="saving" :disabled="loading" :texto-cargando="$tx('Guardando…', 'Saving…')" @click="guardarConfiguracionGeneral">{{ $tx('Guardar cambios', 'Save changes') }}</FfButton>
      </div>
    </main>
  </component>
</template>

<style scoped>
@import url('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css');

.mor-page {
  --accent: var(--color-highlight, #d4d4d4);
  --amber: color-mix(in srgb, var(--ff-tono-naranja) 80%, #000);
  --red: var(--ui-danger);
  --card: var(--bg-cards, #121416);
  --input: var(--bg-input, #0c0e10);
  --title: var(--color-titulos, #ffffff);
  --text: var(--color-texto-general, #e5e7eb);
  --muted: color-mix(in srgb, var(--color-texto-general, #94a3b8) 62%, transparent);
  --line: color-mix(in srgb, var(--color-texto-general, #94a3b8) 15%, transparent);
  --line-soft: color-mix(in srgb, var(--color-texto-general, #94a3b8) 9%, transparent);
  --radius: var(--app-border-radius, 14px);
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding: 32px 32px 60px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  color: var(--text);
  font-family: var(--ff-font-body);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}
.mor-page *, .mor-page *::before, .mor-page *::after { box-sizing: border-box; }
.mor-page i.bi { line-height: 1; display: inline-block; }

.switch { position: relative; width: 46px; height: 26px; flex-shrink: 0; display: inline-flex; cursor: pointer; }
.switch input { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.switch-track { position: absolute; inset: 0; border: 1px solid var(--line); border-radius: 999px; background: color-mix(in srgb, var(--text) 9%, var(--input)); transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s; }
.switch-knob { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 2px 5px rgba(0, 0, 0, 0.3); transition: transform 0.2s; }
.switch input:checked + .switch-track { border-color: var(--amber); background: var(--amber); }
.switch input:checked + .switch-track .switch-knob { transform: translateX(20px); }
.switch input:disabled { cursor: not-allowed; }
.switch input:disabled + .switch-track { opacity: 0.45; }
.switch input:focus-visible + .switch-track { box-shadow: 0 0 0 3px color-mix(in srgb, var(--amber) 25%, transparent); }

.note { display: flex; align-items: flex-start; gap: 8px; margin: 0; color: var(--muted); font-size: 0.7rem; line-height: 1.5; }
.note i { margin-top: 2px; flex-shrink: 0; }
.note.info { padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, var(--accent) 7%, transparent); color: var(--text); }
.note.info i { color: var(--accent); }
.note.danger { color: var(--red); }

.field { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.field label { color: var(--color-etiquetas, var(--text)); font-size: 0.74rem; font-weight: 600; line-height: 1.3; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.select-wrap, .money { position: relative; width: 100%; }
.money { display: flex; align-items: center; }
.control {
  width: 100%; height: 44px; padding: 0 14px; outline: none; color: var(--color-texto-input, var(--text));
  font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500;
  border: 1px solid var(--line); border-radius: 10px; background: var(--input);
  transition: border-color 0.18s, box-shadow 0.18s, opacity 0.18s;
}
.control:hover:not(:disabled) { border-color: color-mix(in srgb, var(--text) 26%, transparent); }
.control:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 15%, transparent); }
.control:disabled { opacity: 0.45; cursor: not-allowed; }
.control.is-warn { border-color: color-mix(in srgb, var(--red) 70%, transparent); }
select.control { padding-right: 40px; appearance: none; -webkit-appearance: none; color-scheme: dark; cursor: pointer; }
select.control option { background: var(--ui-bg); color: #fff; }
.select-chevron { position: absolute; top: 50%; right: 14px; color: var(--muted); font-size: 0.8rem; pointer-events: none; transform: translateY(-50%); }
.money-sign { position: absolute; left: 14px; z-index: 2; color: var(--muted); font-family: var(--ff-font-mono); font-size: 0.82rem; font-weight: 600; pointer-events: none; }
.money .control { padding-left: 30px; }
.control.mono { font-family: var(--ff-font-mono); font-weight: 600; font-variant-numeric: tabular-nums; }
.control[type='number'] { -moz-appearance: textfield; appearance: textfield; }
.control[type='number']::-webkit-inner-spin-button,
.control[type='number']::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
.fine-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: end; }

.sync-box {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding: 14px 16px; border: 1px dashed var(--line); border-radius: 12px;
  background: color-mix(in srgb, var(--text) 1.5%, transparent);
}
.check { display: inline-flex; align-items: center; gap: 10px; cursor: pointer; position: relative; }
.check input { position: absolute; opacity: 0; width: 0; height: 0; }
.check-box {
  width: 20px; height: 20px; display: grid; place-items: center; flex-shrink: 0; color: transparent; font-size: 0.8rem;
  border: 1px solid var(--line); border-radius: 6px; background: var(--input); transition: transform 0.16s, opacity 0.16s, background-color 0.16s, border-color 0.16s, color 0.16s, box-shadow 0.16s;
}
.check input:checked + .check-box { color: var(--ui-on-primary, #0a0a0a); border-color: var(--accent); background: var(--accent); }
.check input:focus-visible + .check-box { box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent); }
.check-text { font-size: 0.76rem; font-weight: 500; }
.btn-ghost {
  display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; cursor: pointer;
  color: var(--text); font-family: var(--ff-font-body); font-size: 0.74rem; font-weight: 600;
  border: 1px solid var(--line); border-radius: 10px; background: color-mix(in srgb, var(--text) 3%, transparent);
  transition: transform 0.16s, opacity 0.16s, background-color 0.16s, border-color 0.16s, color 0.16s, box-shadow 0.16s;
}
.btn-ghost:hover { color: var(--accent); border-color: var(--accent); }

:deep(.notification-container), :deep(.toast-container) {
  width: calc(100% - 32px) !important; max-width: 480px !important; left: 50% !important;
  right: auto !important; margin: 0 auto !important; transform: translateX(-50%) !important;
}
.btn-ghost:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

@media (max-width: 1050px) {
  .mor-page { max-width: 780px; padding: 26px 22px 48px; }
}
@media (max-width: 600px) {
  .mor-page { gap: 16px; padding: 18px 12px 36px; overflow-x: clip; }
  .fine-grid { grid-template-columns: 1fr; }
  .sync-box { flex-direction: column; align-items: stretch; }
  .btn-ghost { justify-content: center; }
}
@media (prefers-reduced-motion: reduce) {
  .switch-track, .switch-knob, .control { transition: none !important; }
}

/* =========================================================
   EL CAMINO DE QUIEN NO PAGA
========================================================= */
.mr-camino { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; padding: 22px 8px 20px; list-style: none; border-radius: var(--ui-radius-lg); background: var(--card); border: 1px solid var(--line); }
.mr-camino li { position: relative; display: grid; justify-items: center; gap: 4px; padding: 0 10px; text-align: center; }
.mr-camino li::before { content: ''; position: absolute; top: 14px; left: -50%; width: 100%; height: 3px; background: color-mix(in srgb, var(--accent) 45%, transparent); }
.mr-camino li:first-child::before { display: none; }
.mr-camino span { position: relative; z-index: 1; padding: 5px 13px; margin-bottom: 6px; color: var(--accent); font-size: .84rem; font-weight: 700; border-radius: 99px; background: color-mix(in srgb, var(--accent) 18%, var(--card)); }
.mr-camino strong { color: var(--title); font-size: 1rem; font-weight: 700; line-height: 1.3; }
.mr-camino small { color: var(--muted); font-size: .86rem; line-height: 1.35; }
.mr-camino .apagado { opacity: .5; }
.mr-etapas { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.mr-etapa { min-width: 0; border: 1px solid var(--line); border-radius: var(--ui-radius-lg); background: var(--card); }
.mr-etapa > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 18px 20px 0; }
.mr-etapa h2 { margin: 0; color: var(--title); font: 600 1.2rem/1.25 var(--ff-font-heading); }
.mr-etapa header p { margin: 5px 0 0; color: var(--muted); font-size: .88rem; line-height: 1.5; }
.mr-cuerpo { display: grid; gap: 16px; padding: 18px 20px 20px; }
.mr-etq, .mr-etapa .field label { color: var(--text); font-size: .88rem; font-weight: 600; }
.mr-dias { display: grid; gap: 10px; }
.mr-paso { display: flex; align-items: center; justify-content: space-between; padding: 6px; border: 1px solid var(--line); border-radius: 14px; background: var(--input); }
.mr-paso button { width: 44px; height: 44px; display: grid; place-items: center; color: var(--text); font-size: 1rem; border: 0; border-radius: 10px; background: color-mix(in srgb, var(--text) 9%, transparent); cursor: pointer; }
.mr-paso button:hover:not(:disabled) { color: var(--accent); }
.mr-paso button:disabled { opacity: .35; cursor: not-allowed; }
.mr-paso strong { color: var(--title); font: 600 1.5rem/1 var(--ff-font-heading); }
.mr-paso small { color: var(--muted); font: 500 .9rem var(--ff-font-body); }
.mr-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.mr-chips button { min-width: 44px; height: 38px; padding: 0 12px; color: var(--text); font: 600 .9rem var(--ff-font-body); border: 1px solid var(--line); border-radius: 99px; background: transparent; cursor: pointer; }
.mr-chips button.activo { color: var(--color-texto-botones, #0a0a0a); border-color: transparent; background: var(--color-botones, var(--accent)); }
.mr-chips span { color: var(--muted); font-size: .86rem; }
.mr-paso button:focus-visible, .mr-chips button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.mr-etapa .control { height: 46px; font-size: 1rem; }
.mr-ayuda { margin: 0; color: var(--muted); font-size: .84rem; line-height: 1.5; }
.mr-fila { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.mr-fila strong { color: var(--title); font-size: .96rem; font-weight: 700; }
.mr-fila p { margin: 3px 0 0; color: var(--muted); font-size: .86rem; line-height: 1.5; }
.mr-fila .mr-chips { margin-top: 10px; }
.mr-avisos { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 36px; }
.mor-page .switch input:checked + .switch-track { border-color: transparent; background: var(--color-botones, var(--accent)); }
.mor-page .note.danger, .mor-page .check-text, .mor-page .btn-ghost { font-size: .88rem; }
.mor-page .btn-ghost { height: 42px; }
.mr-guardar { position: sticky; bottom: calc(var(--ff-bottom-clear, 0px) + 12px); z-index: 5; display: flex; justify-content: flex-end; pointer-events: none; }
.mr-guardar > * { pointer-events: auto; box-shadow: 0 10px 26px color-mix(in srgb, var(--ui-bg) 70%, transparent); }
@media (max-width: 1050px) { .mr-etapas { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) {
  .mr-camino { padding: 16px 2px; }
  .mr-camino li { padding: 0 5px; align-content: start; }
  .mr-camino strong { font-size: .88rem; }
  .mr-camino small { font-size: .78rem; }
  .mr-etapa > header { padding: 16px 16px 0; }
  .mr-cuerpo { padding: 16px; }
  .mr-avisos { grid-template-columns: minmax(0, 1fr); }
  .mor-page .fine-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; }
  .mr-guardar > * { width: 100%; }
}
</style>