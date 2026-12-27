<script setup lang="ts">
/**
 * Imagen de un producto: elegir (o tomar con la cámara del teléfono), comprimir en el navegador, ver la vista
 * previa y subirla. También permite quitarla (queda el respaldo por categoría).
 */
import { onUnmounted, ref } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import ProductoImagen from '@/components/ui/ProductoImagen.vue';
import { tx } from '@/composables/useUiLang';
import { comprimirImagen, validarArchivoImagen } from '@/utils/comprimirImagen';

const props = withDefaults(defineProps<{ nombre: string; categoria?: string | null; url?: string | null; guardando?: boolean }>(),
  { categoria: null, url: null, guardando: false });
const emit = defineEmits<{ cerrar: []; guardar: [archivo: File]; quitar: [] }>();

const archivo = ref<File | null>(null);
const vista = ref<string | null>(null);
const error = ref('');
const procesando = ref(false);
const entrada = ref<HTMLInputElement | null>(null);

async function elegir(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = '';
  if (!f) return;
  error.value = validarArchivoImagen(f, tx);
  if (error.value) return;
  procesando.value = true;
  try {
    const comprimido = await comprimirImagen(f);
    if (comprimido.size > 2 * 1024 * 1024) { error.value = tx('Aun comprimida pesa más de 2 MB; prueba con otra foto.', 'Still over 2 MB after compressing; try another photo.'); return; }
    archivo.value = comprimido;
    if (vista.value) URL.revokeObjectURL(vista.value);
    vista.value = URL.createObjectURL(comprimido);
  } catch {
    error.value = tx('No se pudo leer la imagen.', 'Could not read the image.');
  } finally {
    procesando.value = false;
  }
}
onUnmounted(() => { if (vista.value) URL.revokeObjectURL(vista.value); });
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`;
</script>

<template>
  <FfDialogo :titulo="tx('Imagen del producto', 'Product image')" :subtitulo="nombre" ancho="sm" :ocupado="guardando" @cerrar="emit('cerrar')">
    <div class="ip">
      <div class="ip__vista">
        <ProductoImagen :url="vista || url" :nombre="nombre" :categoria="categoria" />
      </div>
      <p class="ip__nota">
        <template v-if="archivo">{{ tx('Lista para subir', 'Ready to upload') }} · {{ kb(archivo.size) }}</template>
        <template v-else-if="url">{{ tx('Imagen actual', 'Current image') }}</template>
        <template v-else>{{ tx('Sin imagen: se muestra el ícono de su categoría.', 'No image: its category icon is shown.') }}</template>
      </p>
      <p v-if="error" class="ip__error" role="alert">{{ error }}</p>
      <input ref="entrada" class="ip__input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" @change="elegir" />
      <div class="ip__acciones">
        <FfButton variante="secundario" :cargando="procesando" :texto-cargando="tx('Comprimiendo…', 'Compressing…')" @click="entrada?.click()">
          {{ url || archivo ? tx('Cambiar foto', 'Change photo') : tx('Elegir foto', 'Choose photo') }}
        </FfButton>
        <FfButton v-if="url && !archivo" variante="fantasma" :disabled="guardando" @click="emit('quitar')">{{ tx('Quitar imagen', 'Remove image') }}</FfButton>
      </div>
      <small class="ip__ayuda">{{ tx('JPG, PNG o WebP. Se reduce y comprime antes de subirla (máx. 2 MB).', 'JPG, PNG or WebP. Resized and compressed before uploading (max 2 MB).') }}</small>
    </div>
    <template #pie>
      <FfButton variante="secundario" :disabled="guardando" @click="emit('cerrar')">{{ tx('Cancelar', 'Cancel') }}</FfButton>
      <FfButton :disabled="!archivo" :cargando="guardando" :texto-cargando="tx('Subiendo…', 'Uploading…')" @click="archivo && emit('guardar', archivo)">{{ tx('Guardar imagen', 'Save image') }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.ip { display: grid; gap: 10px; justify-items: center; min-width: 0; text-align: center; }
.ip__vista { width: min(220px, 70vw); aspect-ratio: 1; border-radius: 18px; overflow: hidden; border: 1px solid var(--ui-border); }
.ip__nota { margin: 0; color: var(--ui-muted); font-size: .82rem; }
.ip__error { margin: 0; color: var(--ui-danger); font-size: .82rem; font-weight: 600; }
.ip__input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.ip__acciones { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.ip__ayuda { color: var(--ui-muted); font-size: .74rem; }
</style>
