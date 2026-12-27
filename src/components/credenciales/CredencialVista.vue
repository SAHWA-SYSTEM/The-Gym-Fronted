<script setup lang="ts">
/**
 * Credencial completa con su QR, más descargar (PNG/JPG) e imprimir. Se usa dentro de CredencialDialogo y
 * directo en los perfiles (MiCredencialCard). El slot "extra" agrega acciones propias (p. ej. Rostro).
 */
import { onMounted, watch } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import CredencialTarjeta from './CredencialTarjeta.vue';
import { useCredencial } from '@/composables/useCredencial';
import { tx } from '@/composables/useUiLang';
import type { DatosCredencial } from '@/utils/credencialCanvas';

const props = withDefaults(defineProps<{ endpoint: string; nota?: boolean }>(), { nota: true });
const emit = defineEmits<{ cargada: [datos: DatosCredencial | null] }>();
const { datos, cargando, error, exportando, cargar, descargar, imprimir } = useCredencial(() => props.endpoint);

watch(datos, (d) => emit('cargada', d));
watch(() => props.endpoint, cargar);
onMounted(cargar);
</script>

<template>
  <div class="cred-vista">
    <EstadoVista v-if="cargando && !datos" estado="cargando" compacto :titulo="tx('Cargando credencial…', 'Loading badge…')" />
    <EstadoVista v-else-if="!datos" estado="error" :detalle="error" compacto @reintentar="cargar" />
    <template v-else>
      <CredencialTarjeta :datos="datos" />
      <p v-if="error" class="cred-vista__error" role="alert">{{ error }}</p>
      <p v-if="nota" class="cred-vista__nota">
        {{ datos.tipo === 'personal'
          ? tx('El QR identifica al titular en el escáner de acceso. Deja de valer si se da de baja.', 'The QR identifies the holder at the access scanner. It stops working if they leave.')
          : tx('Es el mismo QR de acceso del socio: sirve en las sucursales que incluye su membresía.', 'Same access QR as the member’s: valid at the branches their membership includes.') }}
      </p>
      <div class="cred-vista__acciones">
        <slot name="extra" />
        <FfButton variante="secundario" tamano="sm" :cargando="exportando === 'imprimir'" @click="imprimir">{{ tx('Imprimir', 'Print') }}</FfButton>
        <FfButton variante="secundario" tamano="sm" :cargando="exportando === 'jpg'" @click="descargar('jpg')">JPG</FfButton>
        <FfButton tamano="sm" :cargando="exportando === 'png'" :texto-cargando="tx('Generando…', 'Creating…')" @click="descargar('png')">
          {{ tx('Descargar PNG', 'Download PNG') }}
        </FfButton>
      </div>
    </template>
  </div>
</template>

<style scoped>
.cred-vista { display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; }
.cred-vista__nota { margin: 0; color: var(--ui-muted); font-size: var(--ui-fs-small); line-height: 1.5; text-align: center; }
.cred-vista__error { margin: 0; color: var(--ui-danger); font-size: var(--ui-fs-small); }
.cred-vista__acciones { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
</style>

<style>
/* Impresión: solo la capa con la imagen de la credencial, a tamaño real CR80 (useCredencial.imprimir). */
.ff-capa-impresion-credencial { display: none; }
@media print {
  html.ff-imprime-credencial body > *:not(.ff-capa-impresion-credencial) { display: none !important; }
  html.ff-imprime-credencial .ff-capa-impresion-credencial { display: block !important; }
  html.ff-imprime-credencial .ff-capa-impresion-credencial img { width: 85.6mm; height: auto; display: block; }
  @page { margin: 12mm; }
}
</style>
