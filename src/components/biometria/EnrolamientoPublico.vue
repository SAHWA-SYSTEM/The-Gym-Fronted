<script setup lang="ts">
/**
 * Paso opcional justo después del registro público: escanear el rostro con la cámara, con consentimiento.
 * Usa el token de enrolamiento que devuelve /api/public/registro (30 min, solo rostro; no abre la sesión).
 * Ya no registra huella/Face ID del teléfono (passkeys): el registro público no pide código ni PIN del dispositivo.
 * Si el equipo no tiene cámara se explica y se sigue con el QR.
 */
import { computed, defineAsyncComponent, ref } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import { camaraDisponible } from '@/utils/rostro';
import { tx } from '@/composables/useUiLang';

const RostroDialogo = defineAsyncComponent(() => import('./RostroDialogo.vue'));

const props = defineProps<{ token: string; expiraEn?: string | null }>();

const hayCamara = camaraDisponible();
const verRostro = ref(false);
const rostroListo = ref(false);
const vencido = computed(() => !!props.expiraEn && new Date(props.expiraEn).getTime() < Date.now());
</script>

<template>
  <section class="enr" :class="{ 'enr--hecho': rostroListo }" :aria-label="tx('Escaneo facial (opcional)', 'Face scan (optional)')">
    <span class="enr__icono" aria-hidden="true">
      <svg v-if="rostroListo" viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
      <svg v-else viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><circle cx="12" cy="10.5" r="3" /><path d="M7.5 17.5a5 5 0 0 1 9 0" /></svg>
    </span>

    <div class="enr__cuerpo">
      <div class="enr__titulo">
        <strong>{{ tx('Entra con tu rostro', 'Check in with your face') }}</strong>
        <span class="enr__chip">{{ rostroListo ? tx('Listo', 'Done') : tx('Opcional', 'Optional') }}</span>
      </div>
      <p v-if="vencido" class="enr__nota enr__nota--aviso">{{ tx('El tiempo para este paso terminó. Puedes hacerlo en recepción.', 'Time for this step is over. You can do it at the front desk.') }}</p>
      <p v-else-if="rostroListo" class="enr__nota">{{ tx('Podrás entrar con el escáner facial de tu sucursal.', 'You can check in with your branch’s face scanner.') }}</p>
      <p v-else-if="hayCamara" class="enr__nota">{{ tx('Con la cámara de este equipo y tu consentimiento. Solo guardamos una plantilla cifrada, nunca la foto.', 'With this device’s camera and your consent. We only store an encrypted template, never the photo.') }}</p>
      <p v-else class="enr__nota">{{ tx('Este navegador no da acceso a la cámara (se necesita HTTPS y permiso). Puedes hacerlo en recepción.', 'This browser has no camera access (HTTPS and permission required). You can do it at the front desk.') }}</p>
    </div>

    <FfButton v-if="hayCamara && !rostroListo && !vencido" class="enr__accion" tamano="sm" variante="secundario" @click="verRostro = true">
      {{ tx('Escanear', 'Scan') }}
    </FfButton>

    <RostroDialogo
      v-if="verRostro"
      endpoint="/api/public/enrolamiento/rostro"
      :token="token"
      quien="socio"
      :permitir-eliminar="false"
      @cambio="(r) => (rostroListo = r)"
      @cerrar="verRostro = false"
    />
  </section>
</template>

<style scoped>
.enr {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--ff-space-3, 12px);
  width: 100%;
  padding: var(--ff-space-4, 16px);
  border: 1px solid var(--ff-border-strong);
  border-radius: var(--ff-radius-md, 12px);
  background: var(--ff-surface-2);
  text-align: left;
}
.enr--hecho { border-color: color-mix(in srgb, var(--ff-success) 50%, transparent); }
.enr__icono {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--ff-primary-soft);
  color: var(--ff-primary-ink);
}
.enr--hecho .enr__icono { background: var(--ff-success-soft); color: var(--ff-success); }
.enr__icono svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.enr__cuerpo { display: grid; gap: 2px; min-width: 0; }
.enr__titulo { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ff-space-2, 8px); }
.enr__titulo strong { color: var(--ff-text); font-size: var(--ff-text-base); font-weight: 700; line-height: 1.3; }
.enr__chip {
  padding: 2px 8px;
  border-radius: var(--ff-radius-pill, 999px);
  background: var(--ff-surface-3);
  color: var(--ff-text-2);
  font-size: var(--ff-text-xs);
  font-weight: 600;
  line-height: 1.4;
}
.enr--hecho .enr__chip { background: var(--ff-success-soft); color: var(--ff-success); }
.enr__nota { margin: 0; color: var(--ff-text-2); font-size: var(--ff-text-sm); line-height: 1.45; }
.enr__nota--aviso { color: var(--ff-warning); }
@media (max-width: 480px) {
  .enr { grid-template-columns: 40px minmax(0, 1fr); }
  .enr__accion { grid-column: 2; justify-self: start; }
}
</style>
