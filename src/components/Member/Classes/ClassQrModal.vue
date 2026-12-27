<script setup>
/**
 * Pase QR de una reserva (modal de ClassesBooking.vue). El QR y el PNG descargable se generan en el
 * navegador (sin subir nada a R2). Se monta con :key por reserva.
 */
import { ref, toRef, watch } from 'vue';
import QRCode from 'qrcode';
import '../miembro.css';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { useClaseHelpers } from './useClaseHelpers.js';

const props = defineProps({
  cls: { type: Object, required: true },
  pagoEnLinea: { type: Boolean, default: false }
});
const emit = defineEmits(['close', 'error']);
const { t, shortDate, endTime, ticketTone, ticketStatus } = useClaseHelpers(toRef(props, 'pagoEnLinea'));

const qrDataUrl = ref('');
watch(() => props.cls?.bookingQr, async codigo => {
  qrDataUrl.value = '';
  if (!codigo) return;
  try {
    qrDataUrl.value = await QRCode.toDataURL(codigo, {
      width: 320,
      margin: 2,
      color: { dark: '#17121a', light: '#ffffff' }
    });
  } catch {
    emit('error', 'No se pudo generar el código QR.');
  }
}, { immediate: true });

const downloadQrPng = async () => {
  if (!props.cls || !qrDataUrl.value) return;
  const cls = props.cls;
  const W = 720;
  const H = 960;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Fondo tarjeta
  ctx.fillStyle = '#16131a';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, W, 12);

  // Título
  ctx.fillStyle = '#a8a2b4';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PASE DE RESERVA · SAHWA', W / 2, 72);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 36px Oswald, Inter, system-ui, sans-serif';
  ctx.fillText(String(cls.name).slice(0, 32), W / 2, 128);

  ctx.fillStyle = '#ddd7e2';
  ctx.font = '500 22px Inter, system-ui, sans-serif';
  ctx.fillText(`${shortDate(cls.date)} · ${cls.startTime} – ${endTime(cls)}`, W / 2, 168);

  // Recuadro blanco para el QR
  const qrImg = await new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = qrDataUrl.value;
  });
  if (qrImg) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(140, 210, 440, 440);
    ctx.drawImage(qrImg, 160, 230, 400, 400);
  }

  // Código de texto y precio
  ctx.fillStyle = '#d4d4d4';
  ctx.font = '700 20px monospace';
  ctx.fillText(cls.bookingQr, W / 2, 706);

  const pendientePago = ticketTone(cls) === 'warn';
  ctx.fillStyle = pendientePago ? '#fbbf24' : '#34d399';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillText(ticketStatus(cls), W / 2, 764);

  ctx.fillStyle = '#a8a2b4';
  ctx.font = '500 18px Inter, system-ui, sans-serif';
  ctx.fillText(
    pendientePago
      ? 'Presenta este QR en recepción para pagar y confirmar acceso'
      : 'Presenta este QR en recepción al llegar a tu clase',
    W / 2,
    830
  );

  const link = document.createElement('a');
  const safeName = String(cls.name || 'clase').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
  link.download = `qr-${safeName}-${cls.date}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
};
</script>

<template>
  <FfDialogo :titulo="t.qrTitle" :subtitulo="cls.name" ancho="sm" @cerrar="emit('close')">
    <div class="qr">
      <img v-if="qrDataUrl" :src="qrDataUrl" :alt="t.qrTitle" /><div v-else class="mp-hueso" role="status">{{ t.qrLoading }}</div>
      <code>{{ cls.bookingQr }}</code>
      <span class="mp-etq" :class="ticketTone(cls) === 'ok' ? 'ok' : 'aviso'">{{ ticketStatus(cls) }}</span>
    </div>
    <ul class="mp-filas qr-datos"><li><span>{{ t.dateLabel }}</span><b>{{ shortDate(cls.date) }}</b></li><li><span>{{ t.scheduleLabel }}</span><b>{{ cls.startTime }} – {{ endTime(cls) }}</b></li><li v-if="cls.location"><span>{{ t.placeLabel }}</span><b>{{ cls.location }}</b></li></ul>
    <p v-if="ticketTone(cls) === 'warn'" class="mp-nota aviso"><span>{{ t.qrPayHint }}</span></p>
    <template #pie><FfButton variante="secundario" @click="emit('close')">{{ t.close }}</FfButton><FfButton :disabled="!qrDataUrl" @click="downloadQrPng">{{ t.downloadQrBtn }}</FfButton></template>
  </FfDialogo>
</template>

<style scoped>
.qr { display: grid; justify-items: center; gap: 12px; margin-bottom: 14px; }
.qr img { width: min(100%, 260px); border-radius: var(--ui-radius); }
.qr .mp-hueso { width: 260px; aspect-ratio: 1; display: grid; place-items: center; }
.qr code { color: var(--ui-title); font-size: 0.95rem; overflow-wrap: anywhere; text-align: center; }
.qr-datos > li { justify-content: space-between; }
.qr-datos b { color: var(--ui-title); font-weight: 600; text-align: right; overflow-wrap: anywhere; }
</style>
