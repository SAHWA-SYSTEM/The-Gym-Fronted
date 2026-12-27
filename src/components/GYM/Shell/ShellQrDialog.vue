<script setup lang="ts">
// Diálogos del contenedor: QR de asistencia de la sucursal y QR del sitio web.
import { computed, ref, watch } from 'vue';
import QRCode from 'qrcode';
import { printBranchAttendanceQr } from '@/utils/gymSession';
import { useShell, type ShellModal } from './shellContext';

const PUBLIC_SITE_URL = String(import.meta.env.VITE_SITIO_URL || window.location.origin).replace(/\/+$/, '');

const modal = defineModel<ShellModal | null>({ required: true });
const shell = useShell();
const { label, t } = shell;

// Se dibuja aquí mismo, sin mandar el enlace a un servicio de terceros. Mismo contenido: los carteles impresos siguen valiendo.
const qrImage = (data: string) => QRCode.toDataURL(data, { width: 600, margin: 2, errorCorrectionLevel: 'M' });

const attendanceLink = computed(() => {
  const sedeId = shell.branchId.value || Number(sessionStorage.getItem('selected_sede_id') || 0);
  return sedeId > 0 ? `${PUBLIC_SITE_URL}/asistencia-qr?sede=${sedeId}` : `${PUBLIC_SITE_URL}/asistencia-qr`;
});
const attendanceImg = ref('');
const websiteImg = ref('');
watch([modal, attendanceLink], async ([abierto, enlace]) => {
  if (abierto === 'qr') attendanceImg.value = await qrImage(enlace);
  else if (abierto && !websiteImg.value) websiteImg.value = await qrImage(PUBLIC_SITE_URL);
}, { immediate: true });

const close = () => { modal.value = null; };
const visitSite = () => window.open(PUBLIC_SITE_URL, '_blank', 'noopener,noreferrer');

const download = (url: string, filename: string) => {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

// Impresión compartida (sin manejadores inline, compatibles con la CSP).
const printPoster = () => printBranchAttendanceQr(shell.branchName.value || 'Sucursal', attendanceImg.value);
</script>

<template>
  <!-- Montado en body: fijo al viewport sin depender del scroll ni de los contenedores del shell. -->
  <Teleport to="body"><transition name="sh-pop">
    <div v-if="modal" class="sh-modal sh-portal ff-lock" @click.self="close">
      <section class="sh-dialog" role="dialog" aria-modal="true" aria-labelledby="sh-dialog-title">
        <header class="sh-dialog-head">
          <div>
            <span class="sh-kicker">SAHWA{{ modal === 'qr' ? ` · ${shell.branchName.value}` : '' }}</span>
            <h3 id="sh-dialog-title">
              {{ modal === 'qr' ? (t.codigoQrAcceso || 'QR de asistencia en sucursal') : (t.tuSitioWeb || 'Sitio web público') }}
            </h3>
          </div>
          <button type="button" class="sh-dialog-close" :aria-label="label('', 'Cerrar', 'Close')" @click="close">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div v-if="modal === 'qr'" class="sh-dialog-body">
          <div class="sh-qr"><img v-if="attendanceImg" :src="attendanceImg" :alt="label('', 'QR de asistencia de la sucursal', 'Branch attendance QR')" width="220" height="220" /></div>
          <p>
            {{ label('', 'Coloca este código en la entrada de', 'Place this code at the entrance of') }} <strong>{{ shell.branchName.value }}</strong>.
            {{ label('', 'Al escanearlo con su celular, el cliente registrará su asistencia automáticamente en esta sede.', 'When clients scan it with their phone, their attendance is recorded automatically at this branch.') }}
          </p>
          <div class="sh-dialog-actions">
            <button type="button" class="sh-btn is-ghost" @click="download(attendanceImg, `qr-asistencia-sede-${shell.branchId.value || 1}.png`)">
              {{ t.descargarQr || 'Descargar QR (PNG)' }}
            </button>
            <button type="button" class="sh-btn" @click="printPoster">{{ t.descargarImprimir || 'Imprimir cartel con QR' }}</button>
          </div>
        </div>

        <div v-else class="sh-dialog-body">
          <div class="sh-qr"><img v-if="websiteImg" :src="websiteImg" :alt="label('', 'QR del sitio web de SAHWA', 'SAHWA website QR')" width="220" height="220" /></div>
          <p class="sh-url">{{ PUBLIC_SITE_URL }}</p>
          <div class="sh-dialog-actions">
            <button type="button" class="sh-btn is-ghost" @click="visitSite">{{ t.visitarSitioPublico || 'Visitar sitio público' }}</button>
            <button type="button" class="sh-btn" @click="download(websiteImg, 'qr-sitio-sahwa.png')">{{ t.descargarQr || 'Descargar QR' }}</button>
          </div>
        </div>
      </section>
    </div>
  </transition></Teleport>
</template>

<style scoped>
.sh-modal {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: center;
  padding: 16px;
  background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 68%, transparent);
}
.sh-dialog {
  width: min(420px, 100%);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 22px;
  border: 1px solid var(--sh-line-strong);
  border-radius: 22px;
  background: var(--sh-surface);
  box-shadow: var(--sh-shadow);
}
.sh-dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.sh-kicker { display: block; margin-bottom: 4px; overflow: hidden; color: var(--sh-accent); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.1em; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
.sh-dialog-head h3 { margin: 0; color: var(--sh-title); font-size: 1.15rem; font-weight: 700; line-height: 1.25; }
.sh-dialog-close { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--sh-hover); color: var(--sh-muted); cursor: pointer; }
.sh-dialog-close svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.sh-dialog-body { display: grid; gap: 16px; text-align: center; }
.sh-dialog-body p { margin: 0; color: var(--sh-text); font-size: 0.9rem; line-height: 1.55; }
.sh-dialog-body p strong { color: var(--sh-title); }
.sh-url { overflow-wrap: anywhere; color: var(--sh-muted) !important; font-size: 0.82rem !important; }
.sh-qr { justify-self: center; padding: 12px; border-radius: 18px; background: #fff; }
.sh-qr img { display: block; width: clamp(160px, 52vw, 220px); height: auto; aspect-ratio: 1; }
.sh-dialog-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
@media (max-width: 420px) {
  .sh-dialog { padding: 18px; }
  .sh-dialog-actions { grid-template-columns: 1fr; }
}

.sh-pop-enter-active, .sh-pop-leave-active { transition: opacity 0.2s ease; }
.sh-pop-enter-active .sh-dialog, .sh-pop-leave-active .sh-dialog { transition: transform 0.22s var(--sh-ease); }
.sh-pop-enter-from, .sh-pop-leave-to { opacity: 0; }
.sh-pop-enter-from .sh-dialog, .sh-pop-leave-to .sh-dialog { transform: scale(0.97) translateY(6px); }
</style>
