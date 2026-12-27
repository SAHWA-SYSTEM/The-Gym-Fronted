<script setup lang="ts">
import { regionActual } from '@/utils/region';
/**
 * Comprobante de venta POS con estilo limpio SAHWA: folio, fecha/hora, sucursal, socio opcional,
 * desglose de productos, método de pago, recibido, cambio y total.
 * Permite descargar como imagen PNG (Canvas 2D sin recortes), PDF o imprimir en 80 mm.
 */
import { computed, shallowRef } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { tx } from '@/composables/useUiLang';
import { emitirNotificacion } from '@/utils/notificacionesBus';
import { textoSeguro } from '@/utils/erroresApi';
import { descargarTicketPosPdf, descargarTicketPosPng, type DatosTicketPos } from '@/utils/posTicketCanvas';
import { dinero } from './posUtils';

export interface TicketVenta {
  folio: number;
  fecha: string;
  metodo: string;
  total: number;
  lineas: Array<{ nombre: string; cantidad: number; precio_unitario?: number | null; subtotal?: number | null }>;
  recibido?: number | null;
  cambio?: number | null;
  socio?: string | null;
  sucursal?: string | null;
  gimnasio?: string | null;
  cancelada?: boolean;
  motivo?: string | null;
}

const props = defineProps<{ ticket: TicketVenta }>();
const emit = defineEmits<{ cerrar: [] }>();

const METODOS: Record<string, [string, string]> = {
  efectivo: ['Efectivo', 'Cash'],
  tarjeta: ['Tarjeta', 'Card'],
  transferencia: ['Transferencia', 'Transfer'],
};
const metodoTexto = computed(() => {
  const m = METODOS[props.ticket.metodo];
  return m ? tx(m[0], m[1]) : props.ticket.metodo;
});
const fechaTexto = computed(() => {
  const d = new Date(String(props.ticket.fecha).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? props.ticket.fecha : d.toLocaleString(regionActual(), { dateStyle: 'medium', timeStyle: 'short' });
});
const piezas = computed(() => props.ticket.lineas.reduce((s, l) => s + Number(l.cantidad || 0), 0));

const descargandoPng = shallowRef(false);
const descargandoPdf = shallowRef(false);

const datosCanvas = (): DatosTicketPos => ({
  folio: props.ticket.folio,
  fecha: fechaTexto.value,
  gimnasio: props.ticket.gimnasio || 'SAHWA',
  sucursal: props.ticket.sucursal || null,
  metodo: metodoTexto.value,
  total: Number(props.ticket.total || 0),
  lineas: props.ticket.lineas,
  recibido: props.ticket.recibido ?? null,
  cambio: props.ticket.cambio ?? null,
  socio: props.ticket.socio ?? null,
  cancelada: props.ticket.cancelada,
  motivo: props.ticket.motivo ?? null,
});

async function descargarPng() {
  if (descargandoPng.value) return;
  descargandoPng.value = true;
  try {
    await descargarTicketPosPng(datosCanvas());
    emitirNotificacion(tx(`Ticket #${props.ticket.folio} descargado en PNG.`, `Ticket #${props.ticket.folio} downloaded as PNG.`), 'success');
  } catch (e) {
    emitirNotificacion(textoSeguro(e, tx('No se pudo generar el PNG del ticket.', 'Could not generate the ticket PNG.')), 'error');
  } finally {
    descargandoPng.value = false;
  }
}

async function descargarPdf() {
  if (descargandoPdf.value) return;
  descargandoPdf.value = true;
  try {
    const modo = await descargarTicketPosPdf(datosCanvas());
    emitirNotificacion(
      modo === 'pdf'
        ? tx(`Ticket #${props.ticket.folio} descargado en PDF.`, `Ticket #${props.ticket.folio} downloaded as PDF.`)
        : tx('Vista lista para imprimir o guardar como PDF.', 'Ready to print or save as PDF.'),
      'success',
    );
  } catch (e) {
    emitirNotificacion(textoSeguro(e, tx('No se pudo exportar el PDF.', 'Could not export the PDF.')), 'error');
  } finally {
    descargandoPdf.value = false;
  }
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
function imprimir() {
  const t = props.ticket;
  const filas = t.lineas.map((l) => `<tr><td>${l.cantidad}× ${esc(l.nombre)}</td><td class="r">${l.subtotal != null ? esc(dinero(l.subtotal)) : ''}</td></tr>`).join('');
  const extra = [
    t.recibido != null ? `<tr><td>${esc(tx('Recibido', 'Received'))}</td><td class="r">${esc(dinero(t.recibido))}</td></tr>` : '',
    t.cambio != null ? `<tr><td>${esc(tx('Cambio', 'Change'))}</td><td class="r">${esc(dinero(t.cambio))}</td></tr>` : '',
  ].join('');
  const gym = t.gimnasio || 'SAHWA';
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Ticket ${t.folio}</title><style>
    @page{size:80mm auto;margin:4mm}body{font:12px/1.4 monospace;color:#000;margin:0}h1{font-size:14px;text-align:center;margin:0 0 2px}
    p{margin:0;text-align:center}table{width:100%;border-collapse:collapse;margin-top:6px}td{padding:2px 0;vertical-align:top}.r{text-align:right;white-space:nowrap}
    .t td{border-top:1px dashed #000;font-weight:bold;padding-top:4px}</style></head><body>
    <h1>${esc(gym)}</h1>${t.sucursal && t.sucursal !== gym ? `<p>${esc(t.sucursal)}</p>` : ''}
    <p>${esc(tx('Ticket de venta', 'Sales ticket'))} #${t.folio}</p><p>${esc(fechaTexto.value)}</p>
    ${t.socio ? `<p>${esc(tx('Socio', 'Member'))}: ${esc(t.socio)}</p>` : ''}${t.cancelada ? `<p><b>${esc(tx('CANCELADA', 'CANCELLED'))}</b></p>` : ''}
    <table>${filas}<tr class="t"><td>${esc(tx('Total', 'Total'))}</td><td class="r">${esc(dinero(t.total))}</td></tr>
    <tr><td>${esc(tx('Método', 'Method'))}</td><td class="r">${esc(metodoTexto.value)}</td></tr>${extra}</table>
    <p style="margin-top:8px">${esc(tx('¡Gracias por tu compra!', 'Thank you!'))}</p></body></html>`;
  const marco = document.createElement('iframe');
  marco.setAttribute('aria-hidden', 'true');
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(marco);
  const doc = marco.contentDocument;
  if (!doc) { marco.remove(); return; }
  doc.open(); doc.write(html); doc.close();
  setTimeout(() => {
    marco.contentWindow?.focus();
    marco.contentWindow?.print();
    setTimeout(() => marco.remove(), 1000);
  }, 120);
}
</script>

<template>
  <FfDialogo
    :titulo="`${tx('Comprobante POS', 'POS Receipt')} #${ticket.folio}`"
    :subtitulo="fechaTexto"
    ancho="sm"
    :ocupado="descargandoPng || descargandoPdf"
    @cerrar="emit('cerrar')"
  >
    <div class="tk" :class="{ cancelada: ticket.cancelada }">
      <div class="tk__cab">
        <span class="tk__marca">{{ (ticket.gimnasio || 'SAHWA').trim().slice(0, 1).toUpperCase() }}</span>
        <div class="tk__cab-txt">
          <strong>{{ ticket.gimnasio || 'SAHWA' }}</strong>
          <span v-if="ticket.sucursal">{{ tx('Sucursal', 'Branch') }}: {{ ticket.sucursal }}</span>
        </div>
        <span class="tk__pill" :class="ticket.cancelada ? 'is-cancelada' : 'is-ok'">
          {{ ticket.cancelada ? tx('Cancelada', 'Cancelled') : tx('Pagada', 'Paid') }}
        </span>
      </div>

      <p v-if="ticket.cancelada && ticket.motivo" class="tk__cancelada">
        {{ tx('Motivo', 'Reason') }}: {{ ticket.motivo }}
      </p>

      <div class="tk__meta">
        <div><span>{{ tx('Folio', 'Folio') }}</span><strong class="mono">#{{ ticket.folio }}</strong></div>
        <div><span>{{ tx('Método', 'Method') }}</span><strong>{{ metodoTexto }}</strong></div>
        <div v-if="ticket.socio"><span>{{ tx('Socio', 'Member') }}</span><strong>{{ ticket.socio }}</strong></div>
      </div>

      <ul class="tk__lineas">
        <li v-for="(l, i) in ticket.lineas" :key="i">
          <div class="n">
            <span>{{ l.cantidad }}× {{ l.nombre }}</span>
            <small v-if="l.precio_unitario != null && l.cantidad > 1">{{ dinero(l.precio_unitario) }} {{ tx('c/u', 'ea.') }}</small>
          </div>
          <span v-if="l.subtotal != null" class="s">{{ dinero(l.subtotal) }}</span>
        </li>
      </ul>

      <dl class="tk__totales">
        <div v-if="ticket.recibido != null">
          <dt>{{ tx('Recibido', 'Received') }}</dt>
          <dd>{{ dinero(ticket.recibido) }}</dd>
        </div>
        <div v-if="ticket.cambio != null" class="cambio">
          <dt>{{ tx('Cambio', 'Change') }}</dt>
          <dd>{{ dinero(ticket.cambio) }}</dd>
        </div>
        <div class="total">
          <dt>{{ tx('Total', 'Total') }} <small>({{ piezas }} {{ piezas === 1 ? tx('pieza', 'item') : tx('piezas', 'items') }})</small></dt>
          <dd>{{ dinero(ticket.total) }}</dd>
        </div>
      </dl>
    </div>

    <template #pie>
      <FfButton variante="secundario" @click="imprimir">{{ tx('Imprimir', 'Print') }}</FfButton>
      <FfButton variante="secundario" :cargando="descargandoPdf" :texto-cargando="tx('Generando…', 'Generating…')" @click="descargarPdf">
        PDF
      </FfButton>
      <FfButton :cargando="descargandoPng" :texto-cargando="tx('Generando…', 'Generating…')" @click="descargarPng">
        {{ tx('Descargar PNG', 'Download PNG') }}
      </FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.tk { display: grid; gap: 14px; min-width: 0; }
.tk__cab {
  display: flex; align-items: center; gap: 10px; min-width: 0;
  padding: 10px 12px; border: 1px solid var(--ui-border); border-radius: 12px;
  background: color-mix(in srgb, var(--ui-surface) 72%, var(--ui-bg));
}
.tk__marca {
  flex: none; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 10px;
  background: var(--ui-primary); color: var(--ui-on-primary); font-weight: 800; font-size: 1rem;
}
.tk__cab-txt { flex: 1 1 auto; min-width: 0; display: grid; gap: 2px; }
.tk__cab-txt strong { color: var(--ui-title); font-size: .9rem; overflow-wrap: anywhere; }
.tk__cab-txt span { color: var(--ui-muted); font-size: .76rem; overflow-wrap: anywhere; }
.tk__pill {
  flex: none; padding: 3px 10px; border-radius: 999px; font-size: .72rem; font-weight: 800; text-transform: uppercase;
}
.tk__pill.is-ok { background: color-mix(in srgb, var(--ui-success) 16%, transparent); color: var(--ui-success); }
.tk__pill.is-cancelada { background: color-mix(in srgb, var(--ui-danger) 16%, transparent); color: var(--ui-danger); }
.tk__cancelada { margin: 0; padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--ui-danger) 12%, transparent); color: var(--ui-danger); font-size: .8rem; font-weight: 700; overflow-wrap: anywhere; }
.tk__meta { display: grid; gap: 6px; padding-bottom: 10px; border-bottom: 1px dashed var(--ui-border-strong); }
.tk__meta > div { display: flex; justify-content: space-between; gap: 12px; font-size: .82rem; min-width: 0; }
.tk__meta span { color: var(--ui-muted); }
.tk__meta strong { color: var(--ui-title); text-align: right; overflow-wrap: anywhere; }
.tk__meta .mono { font-variant-numeric: tabular-nums; }
.tk__lineas { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.tk__lineas li { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; min-width: 0; color: var(--ui-text); font-size: .86rem; }
.tk__lineas .n { min-width: 0; display: grid; gap: 2px; overflow-wrap: anywhere; }
.tk__lineas .n small { color: var(--ui-muted); font-size: .74rem; font-variant-numeric: tabular-nums; }
.tk__lineas .s { flex: none; font-variant-numeric: tabular-nums; color: var(--ui-title); font-weight: 600; }
.tk__totales { margin: 0; padding-top: 12px; border-top: 1px dashed var(--ui-border-strong); display: grid; gap: 6px; }
.tk__totales div { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.tk__totales dt { color: var(--ui-muted); font-size: .82rem; }
.tk__totales dd { margin: 0; color: var(--ui-title); font-weight: 700; font-variant-numeric: tabular-nums; }
.tk__totales .total { padding-top: 6px; margin-top: 2px; border-top: 1px solid var(--ui-border); }
.tk__totales .total dt { color: var(--ui-title); font-weight: 700; }
.tk__totales .total dd { font-size: 1.25rem; color: var(--ui-primary); }
.tk__totales .cambio dd { color: var(--ui-success); }
.cancelada .tk__lineas, .cancelada .tk__totales { opacity: .6; }
</style>
