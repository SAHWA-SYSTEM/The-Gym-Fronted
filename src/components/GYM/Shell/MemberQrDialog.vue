<script setup lang="ts">
import { textoSeguro } from '@/utils/erroresApi';
// QR de acceso del socio (su inscripción en la sede actual), con el mismo diálogo que el QR del personal.
// Pestaña "Credencial": la tarjeta completa con foto, plan, sede, folio, vigencia y el mismo QR (descarga e
// impresión). Pestaña "QR grande": solo el código, más fácil de leer en el lector de la entrada.
// El código se pide a /api/member/qr y se dibuja en el navegador: no se envía a servicios externos.
import { defineAsyncComponent, ref, watch } from 'vue';
import { useShell } from './shellContext';
// @ts-ignore: módulo JS sin tipos
import { solicitudMiembro } from '@/components/Member/memberSesion.js';

const CredencialVista = defineAsyncComponent(() => import('@/components/credenciales/CredencialVista.vue'));
const open = defineModel<boolean>({ required: true });
const vista = ref<'credencial' | 'qr'>('credencial');
const shell = useShell();
const { label } = shell;

const cargando = ref(false);
const imagen = ref('');
const error = ref('');

const cargar = async () => {
  cargando.value = true;
  imagen.value = '';
  error.value = '';
  try {
    const data = await solicitudMiembro('/api/member/qr', { method: 'POST' });
    if (!open.value) return;
    const codigo = String(data?.codigo_qr || '');
    if (!/^[a-f0-9]{64}$/i.test(codigo)) throw new Error(label('', 'No hay un código QR disponible para esta inscripción.', 'No QR code is available for this membership.'));
    // La librería del QR se descarga solo cuando el socio abre su código.
    const { default: QRCode } = await import('qrcode');
    imagen.value = await QRCode.toDataURL(codigo, { width: 320, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
  } catch (e) {
    // Sin trazas en consola: solo el mensaje para el socio.
    error.value = e instanceof Error && e.message ? textoSeguro(e) : label('', 'No fue posible obtener tu código QR.', 'Could not load your QR code.');
  } finally {
    cargando.value = false;
  }
};

watch(open, (v) => { if (v && vista.value === 'qr') void cargar(); });
watch(vista, (v) => { if (v === 'qr' && open.value && !imagen.value) void cargar(); });

const close = () => { open.value = false; };
const descargar = () => {
  if (!imagen.value) return;
  const a = document.createElement('a');
  a.href = imagen.value;
  a.download = 'SAHWA-QR-miembro.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
};
</script>

<template>
  <Teleport to="body"><transition name="sh-pop">
    <div v-if="open" class="sh-modal sh-portal ff-lock" @click.self="close">
      <section class="sh-dialog" role="dialog" aria-modal="true" aria-labelledby="sh-member-qr-title">
        <header class="sh-dialog-head">
          <div>
            <span class="sh-kicker">SAHWA · {{ shell.branchName.value }}</span>
            <h3 id="sh-member-qr-title">{{ label('', 'Tu código de acceso', 'Your access code') }}</h3>
          </div>
          <button type="button" class="sh-dialog-close" :aria-label="label('', 'Cerrar', 'Close')" @click="close">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div class="sh-vistas" role="tablist" :aria-label="label('', 'Vista', 'View')">
          <button type="button" role="tab" :aria-selected="vista === 'credencial'" :class="{ on: vista === 'credencial' }" @click="vista = 'credencial'">{{ label('', 'Credencial', 'Badge') }}</button>
          <button type="button" role="tab" :aria-selected="vista === 'qr'" :class="{ on: vista === 'qr' }" @click="vista = 'qr'">{{ label('', 'QR grande', 'Large QR') }}</button>
        </div>

        <div v-if="vista === 'credencial'" class="sh-dialog-body">
          <CredencialVista endpoint="/api/member/credencial" />
        </div>

        <div v-else class="sh-dialog-body" aria-live="polite">
          <div class="sh-qr">
            <img v-if="imagen" :src="imagen" :alt="label('', 'QR de acceso', 'Access QR')" width="220" height="220" />
            <span v-else-if="cargando" class="sh-qr-state"><i class="sh-qr-spin"></i>{{ label('', 'Cargando tu código…', 'Loading your code…') }}</span>
            <span v-else class="sh-qr-state">{{ error }}</span>
          </div>
          <p v-if="imagen">
            {{ label('', 'Muéstralo en recepción o en el lector de la entrada para registrar tu asistencia.', 'Show it at the front desk or the entrance reader to check in.') }}
          </p>
          <p v-if="imagen" class="sh-who"><strong>{{ shell.userName.value }}</strong> · {{ shell.branchName.value }}</p>
          <div class="sh-dialog-actions">
            <button type="button" class="sh-btn is-ghost" @click="close">{{ label('', 'Cerrar', 'Close') }}</button>
            <button v-if="error && !cargando" type="button" class="sh-btn" @click="cargar">{{ label('', 'Reintentar', 'Retry') }}</button>
            <button v-else type="button" class="sh-btn" :disabled="!imagen" @click="descargar">{{ label('', 'Descargar QR', 'Download QR') }}</button>
          </div>
        </div>
      </section>
    </div>
  </transition></Teleport>
</template>

<style scoped>
.sh-modal { position: fixed; inset: 0; z-index: 3000; display: grid; place-items: center; padding: 16px; background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 68%, transparent); }
.sh-dialog { width: min(400px, 100%); max-height: calc(100dvh - 32px); overflow-y: auto; padding: 22px; border: 1px solid var(--sh-line-strong); border-radius: 22px; background: var(--sh-surface); box-shadow: var(--sh-shadow); }
.sh-dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.sh-kicker { display: block; margin-bottom: 4px; overflow: hidden; color: var(--sh-accent); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.1em; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
.sh-dialog-head h3 { margin: 0; color: var(--sh-title); font-size: 1.15rem; font-weight: 700; line-height: 1.25; }
.sh-dialog-close { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--sh-hover); color: var(--sh-muted); cursor: pointer; }
.sh-dialog-close svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.sh-dialog-body { display: grid; gap: 14px; text-align: center; }
.sh-dialog-body p { margin: 0; color: var(--sh-text); font-size: 0.9rem; line-height: 1.55; }
.sh-who { color: var(--sh-muted) !important; font-size: 0.8rem !important; }
.sh-who strong { color: var(--sh-title); }
.sh-qr { justify-self: center; display: grid; place-items: center; width: clamp(180px, 60vw, 244px); aspect-ratio: 1; padding: 12px; border-radius: 18px; background: #fff; }
.sh-qr img { display: block; width: 100%; height: 100%; }
.sh-qr-state { display: grid; justify-items: center; gap: 10px; padding: 0 8px; color: var(--ui-muted); font-size: 0.8rem; line-height: 1.4; }
.sh-qr-spin { width: 26px; height: 26px; border: 3px solid rgba(0, 0, 0, 0.12); border-top-color: var(--sh-accent); border-radius: 50%; animation: sh-spin 0.8s linear infinite; }
@keyframes sh-spin { to { transform: rotate(360deg); } }
.sh-dialog-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.sh-dialog { width: min(480px, 100%); }
.sh-vistas { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 16px; padding: 4px; border-radius: 12px; background: var(--sh-hover); }
.sh-vistas button { min-height: 38px; border: 0; border-radius: 9px; background: transparent; color: var(--sh-muted); font: inherit; font-size: 0.84rem; font-weight: 600; cursor: pointer; }
.sh-vistas button.on { background: var(--sh-surface); color: var(--sh-title); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25); }
.sh-vistas button:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; }
@media (max-width: 420px) {
  .sh-dialog { padding: 18px; }
  .sh-dialog-actions { grid-template-columns: 1fr; }
}
.sh-pop-enter-active, .sh-pop-leave-active { transition: opacity 0.2s ease; }
.sh-pop-enter-active .sh-dialog, .sh-pop-leave-active .sh-dialog { transition: transform 0.22s var(--sh-ease); }
.sh-pop-enter-from, .sh-pop-leave-to { opacity: 0; }
.sh-pop-enter-from .sh-dialog, .sh-pop-leave-to .sh-dialog { transform: scale(0.97) translateY(6px); }
</style>
