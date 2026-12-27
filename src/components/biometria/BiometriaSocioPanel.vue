<script setup lang="ts">
/**
 * Estado y acciones de la biometría de acceso de un socio (rostro con cámara y huella con lector).
 * Lo usan el alta en recepción, la ficha del cliente, el cobro y el control de acceso; cualquier rol operativo
 * con la sede asignada puede escanear o vincular (el backend valida sede y permisos).
 */
import { defineAsyncComponent, onMounted, ref, watch } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import { apiFetch } from '@/utils/apiCliente';
import { invalidarCompartido, obtenerCompartido } from '@/utils/peticionCompartida';
import { getGymToken } from '@/utils/gymSession';
import { tx } from '@/composables/useUiLang';

const RostroDialogo = defineAsyncComponent(() => import('./RostroDialogo.vue'));
const HuellaLectorDialogo = defineAsyncComponent(() => import('./HuellaLectorDialogo.vue'));

const props = withDefaults(defineProps<{
  idInscripto: number;
  nombre?: string;
  compacto?: boolean;
  /** Abre el escaneo de rostro al montar (alta con "escanear al terminar"). */
  abrirRostro?: boolean;
}>(), { nombre: '', compacto: false, abrirRostro: false });

type Estado = {
  rostro: { disponible: boolean; registrado: boolean };
  huella: { disponible: boolean; registrado: boolean; pista: string | null };
};
const estado = ref<Estado | null>(null);
const fallo = ref(false);
const dialogo = ref<'' | 'rostro' | 'huella'>(props.abrirRostro ? 'rostro' : '');

/* Lectura compartida: la ficha, este panel y los diálogos de rostro/huella no repiten la misma consulta. */
const cargar = async (fresco = false) => {
  if (!props.idInscripto) return;
  const ruta = `/api/gym/clientes/${props.idInscripto}/biometria`;
  if (fresco) invalidarCompartido(`GET ${ruta}`);
  try {
    estado.value = await obtenerCompartido(`GET ${ruta}`, () => apiFetch<Estado>(ruta, { token: getGymToken(), cache: 'no-store' }));
    fallo.value = false;
  } catch {
    fallo.value = true;
  }
};
watch(() => props.idInscripto, () => cargar());
onMounted(() => cargar());
const alCambiar = () => cargar(true);
</script>

<template>
  <section class="bio" :class="{ 'bio--compacto': compacto }" :aria-label="tx('Biometría de acceso', 'Access biometrics')">
    <header v-if="!compacto" class="bio__cab">
      <strong>{{ tx('Biometría de acceso', 'Access biometrics') }}</strong>
      <span>{{ tx('Opcional y con consentimiento. Sin ella entra con su QR.', 'Optional, with consent. Without it they use their QR.') }}</span>
    </header>
    <p v-if="fallo" class="bio__fallo">{{ tx('No se pudo consultar la biometría. Puedes intentarlo desde la ficha del cliente.', 'Could not check biometrics. Try again from the client file.') }}</p>
    <div class="bio__filas">
      <div class="bio__fila">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><circle cx="12" cy="10" r="3" /><path d="M7.5 17a5 5 0 0 1 9 0" /></svg>
        <span class="bio__nombre">{{ tx('Rostro', 'Face') }}</span>
        <span class="bio__chip" :class="estado?.rostro.registrado ? 'ok' : 'pend'">
          {{ !estado ? '…' : estado.rostro.registrado ? tx('Registrado', 'Saved') : tx('Pendiente', 'Pending') }}
        </span>
        <FfButton variante="secundario" tamano="sm" :disabled="!estado?.rostro.disponible" @click="dialogo = 'rostro'">
          {{ estado?.rostro.registrado ? tx('Ver', 'View') : tx('Escanear', 'Scan') }}
        </FfButton>
      </div>
      <div class="bio__fila">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5M20 15v-4a8 8 0 0 0-1.1-4" /></svg>
        <span class="bio__nombre">{{ tx('Huella', 'Fingerprint') }}</span>
        <span class="bio__chip" :class="estado?.huella.registrado ? 'ok' : 'pend'">
          {{ !estado ? '…' : estado.huella.registrado ? tx('Vinculada', 'Linked') : tx('Pendiente de huella', 'Fingerprint pending') }}
        </span>
        <FfButton variante="secundario" tamano="sm" :disabled="!estado?.huella.disponible" @click="dialogo = 'huella'">
          {{ estado?.huella.registrado ? tx('Ver', 'View') : tx('Vincular', 'Link') }}
        </FfButton>
      </div>
    </div>

    <RostroDialogo v-if="dialogo === 'rostro'" :endpoint="`/api/gym/clientes/${idInscripto}/rostro`" :nombre="nombre" @cambio="alCambiar" @cerrar="dialogo = ''" />
    <HuellaLectorDialogo v-if="dialogo === 'huella'" :id-inscripto="idInscripto" :nombre="nombre" @cambio="alCambiar" @cerrar="dialogo = ''" />
  </section>
</template>

<style scoped>
.bio { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface-2); text-align: left; }
.bio--compacto { padding: 10px; gap: 8px; }
.bio__cab strong { display: block; color: var(--ui-title); font-size: var(--ui-fs-body); }
.bio__cab span { color: var(--ui-muted); font-size: var(--ui-fs-small); }
.bio__fallo { margin: 0; color: var(--ui-warning); font-size: var(--ui-fs-small); }
.bio__filas { display: grid; gap: 8px; }
.bio__fila { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto auto; align-items: center; gap: 10px; }
.bio__fila svg { width: 22px; height: 22px; fill: none; stroke: var(--ui-muted); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.bio__nombre { color: var(--ui-text); font-size: var(--ui-fs-body); font-weight: 600; }
.bio__chip { padding: 3px 9px; border-radius: 99px; font-size: var(--ui-fs-xs, 0.72rem); font-weight: 700; white-space: nowrap; }
.bio__chip.ok { color: var(--ui-success); background: color-mix(in srgb, var(--ui-success) 14%, transparent); }
.bio__chip.pend { color: var(--ui-warning); background: color-mix(in srgb, var(--ui-warning) 14%, transparent); }
@media (max-width: 420px) {
  .bio__fila { grid-template-columns: 22px minmax(0, 1fr) auto; }
  .bio__fila .bio__chip { grid-column: 2; justify-self: start; }
  .bio__fila :deep(button) { grid-column: 3; grid-row: 1 / span 2; }
}
</style>
