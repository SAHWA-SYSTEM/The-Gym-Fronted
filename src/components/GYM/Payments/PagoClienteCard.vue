<script setup>
import { hoyActual } from '@/utils/region';
import { BIOMETRIA } from '@/config/funciones';
/**
 * Franja del socio en el cobro (Payments.vue): foto, estatus, vigencia o días de atraso, plan, último pago y
 * acciones rápidas (credencial/QR, biometría, recordatorio). El historial y las opciones de la membresía van en
 * PagoSocioExtras.vue.
 */
import { computed } from 'vue';
import { TONO_GRUPO, grupoDeEstatus, textoEstatus } from '@/utils/estatusMembresia';
import { usePagoTexto } from './usePagoTexto.js';

const props = defineProps({
  lang: { type: String, default: 'es' },
  cliente: { type: Object, required: true },
  inscripcion: { type: Object, default: null },
  cargando: { type: Boolean, default: false },
  recordando: { type: Boolean, default: false },
  planActual: { type: String, default: '' },
  requiereGrupo: { type: Boolean, default: false },
  grupoCompleto: { type: Boolean, default: false },
  participantesCount: { type: Number, default: 0 },
  personasPromo: { type: Number, default: 0 }
});
const emit = defineEmits(['recordar', 'credencial', 'biometria']);
const { txt, formatoMoneda, fechaCorta } = usePagoTexto(() => props.lang);

const TONO = {
  Activo: 'ok', Visita: 'ok',
  'Próximo a vencer': 'warn', Congelado: 'info', 'En tolerancia': 'warn', Pendiente: 'warn',
  Inactivo: 'bad', Vencido: 'bad', 'Eliminado temporal': 'bad'
};
const tono = computed(() => TONO[String(props.cliente.estado || '').trim()] || 'warn');

/* Días a favor (vigencia) o de atraso respecto a la fecha de corte. */
const vigencia = computed(() => {
  const f = String(props.inscripcion?.Fecha_Vencimiento || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return null;
  const hoy = new Date(`${hoyActual()}T12:00:00`);
  const dias = Math.round((new Date(`${f}T12:00:00`).getTime() - hoy.getTime()) / 86400000);
  if (dias < 0) return { tono: 'bad', valor: -dias, texto: txt(-dias === 1 ? 'día de atraso' : 'días de atraso', -dias === 1 ? 'day overdue' : 'days overdue') };
  if (dias === 0) return { tono: 'warn', valor: 0, texto: txt('vence hoy', 'due today') };
  return { tono: dias <= 7 ? 'warn' : 'ok', valor: dias, texto: txt(dias === 1 ? 'día de vigencia' : 'días de vigencia', dias === 1 ? 'day left' : 'days left') };
});

const ultimoPago = computed(() => (Array.isArray(props.inscripcion?.pagos) ? props.inscripcion.pagos : []).find(p => p.Estatus !== 'Cancelado') || null);
const colorEstado = computed(() => TONO_GRUPO[grupoDeEstatus(props.cliente.estado)]);
const nombreCompleto = computed(() => [props.cliente.nombre, props.cliente.apellido].filter(Boolean).join(' ').trim());
/* Nombres largos: tipografía más compacta en vez de cortarlos con "…". */
const tamanoNombre = computed(() => (nombreCompleto.value.length > 34 ? 'xl' : nombreCompleto.value.length > 22 ? 'l' : ''));
const iniciales = computed(() => [props.cliente.nombre, props.cliente.apellido].map(s => String(s || '').trim()[0] || '').join('').toUpperCase() || '?');
const puedeRecordar = computed(() => props.inscripcion && ['Pendiente', 'Inactivo', 'En tolerancia', 'Vencido'].includes(props.cliente.estado));
</script>

<template>
<section class="pc" :style="{ '--tono': colorEstado }" :aria-busy="cargando" :aria-label="txt('Socio', 'Member')">
  <header class="pc__head">
    <div class="pc__foto">
      <img v-if="cliente.foto" :src="cliente.foto" :alt="txt('Foto del socio', 'Member photo')" />
      <span v-else>{{ iniciales }}</span>
    </div>
    <div class="pc__ident">
      <h2 :class="tamanoNombre && `pc__nombre--${tamanoNombre}`">{{ nombreCompleto || (cargando ? txt('Cargando…', 'Loading…') : '—') }}</h2>
      <div class="pc__meta">
        <span class="pc__estatus" :class="tono"><i></i>{{ textoEstatus(cliente.estado) }}</span>
        <span>ID {{ cliente.id || '—' }}</span>
      </div>
    </div>
  </header>

  <div v-if="vigencia" class="pc__vigencia" :class="vigencia.tono">
    <strong>{{ vigencia.valor }}</strong>
    <span>{{ vigencia.texto }}<small>{{ txt('Corte', 'Due') }}: {{ fechaCorta(inscripcion?.Fecha_Vencimiento) }}</small></span>
  </div>

  <dl class="pc__datos">
    <div><dt>{{ txt('Plan', 'Plan') }}</dt><dd>{{ planActual || '—' }}</dd></div>
    <div>
      <dt>{{ txt('Último pago', 'Last payment') }}</dt>
      <dd v-if="ultimoPago">{{ formatoMoneda(ultimoPago.Cantidad_Pagada) }} · {{ fechaCorta(ultimoPago.Fecha_Pagada) }}</dd>
      <dd v-else>{{ txt('Sin pagos', 'No payments') }}</dd>
    </div>
    <div v-if="requiereGrupo">
      <dt>{{ txt('Grupo', 'Group') }}</dt>
      <dd :class="grupoCompleto ? 'ok' : 'warn'">{{ participantesCount }}/{{ personasPromo }}</dd>
    </div>
  </dl>

  <div v-if="inscripcion" class="pc__acciones">
    <button v-if="puedeRecordar" type="button" class="ancho" :disabled="recordando" @click="emit('recordar')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
      {{ recordando ? txt('Enviando…', 'Sending…') : txt('Recordar pago', 'Send reminder') }}
    </button>
    <button type="button" @click="emit('credencial')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></svg>
      {{ txt('Credencial', 'Badge') }}
    </button>
    <button v-if="BIOMETRIA" type="button" @click="emit('biometria')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5" /></svg>
      {{ txt('Biometría', 'Biometrics') }}
    </button>
  </div>
</section>
</template>

<style scoped>
.pc { min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 18px 26px; padding: 18px 22px; border: 1px solid color-mix(in srgb, var(--tono) 30%, var(--ui-border)); border-radius: var(--ui-radius-lg); background: linear-gradient(105deg, color-mix(in srgb, var(--tono) 17%, var(--ui-surface)), var(--ui-surface) 44%); }
.pc__head { flex: 1 1 230px; display: flex; align-items: center; gap: 16px; min-width: 0; }
.pc__foto { width: 74px; height: 74px; flex: none; display: grid; place-items: center; overflow: hidden; border: 3px solid var(--tono); border-radius: 50%; background: var(--ui-input); color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.5rem; }
.pc__foto img { width: 100%; height: 100%; object-fit: cover; }
.pc__ident { min-width: 0; flex: 1; }
.pc__ident h2 { margin: 0 0 8px; color: var(--ui-title); font-size: 1.45rem; font-weight: 600; line-height: 1.15; overflow-wrap: break-word; text-wrap: balance; }
.pc__ident h2.pc__nombre--l { font-size: 1.25rem; }
.pc__ident h2.pc__nombre--xl { font-size: 1.08rem; }
.pc__meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; color: var(--ui-muted); font-size: 0.8rem; }
.pc__estatus { display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px; border-radius: 999px; background: color-mix(in srgb, var(--tono) 18%, transparent); color: var(--ui-title); font-size: 0.78rem; font-weight: 600; white-space: nowrap; }
.pc__estatus i { width: 7px; height: 7px; border-radius: 50%; background: var(--tono); }
.pc__vigencia { --v: var(--ui-success); display: flex; align-items: center; gap: 12px; }
.pc__vigencia.warn { --v: var(--ui-warning); }
.pc__vigencia.bad { --v: var(--ui-danger); }
.pc__vigencia strong { color: var(--v); font-family: var(--ff-font-heading); font-size: 3rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.pc__vigencia span { color: var(--ui-title); font-size: 0.88rem; font-weight: 600; line-height: 1.35; }
.pc__vigencia small { display: block; color: var(--ui-muted); font-size: 0.78rem; font-weight: 500; }
.pc__datos { display: flex; flex-wrap: wrap; gap: 12px 26px; margin: 0; }
.pc__datos dt { color: var(--ui-muted); font-size: 0.76rem; }
.pc__datos dd { max-width: 210px; margin: 2px 0 0; color: var(--ui-title); font-size: 0.88rem; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.pc__datos dd.ok { color: var(--ui-success); }
.pc__datos dd.warn { color: var(--ui-warning); }
.pc__acciones { display: flex; flex-wrap: wrap; gap: 8px; }
.pc__acciones button { min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 14px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-input) 50%, transparent); color: var(--ui-title); font-size: 0.82rem; font-weight: 600; cursor: pointer; transition: border-color var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) var(--ui-ease); }
.pc__acciones button:hover:not(:disabled) { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 10%, transparent); }
.pc__acciones button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.pc__acciones button:disabled { opacity: 0.55; cursor: default; }
.pc__acciones svg { width: 17px; height: 17px; flex: none; fill: none; stroke: var(--ui-accent); stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
@media (max-width: 640px) {
  .pc { padding: 16px; gap: 16px 22px; }
  .pc__head { flex-basis: 100%; }
  .pc__foto { width: 64px; height: 64px; }
  .pc__datos { flex: 1 1 100%; }
  .pc__acciones { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pc__acciones .ancho { grid-column: 1 / -1; }
}
</style>
