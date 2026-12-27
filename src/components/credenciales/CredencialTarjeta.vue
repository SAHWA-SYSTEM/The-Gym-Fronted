<script setup lang="ts">
/**
 * Vista previa de la credencial: es la MISMA imagen que se descarga e imprime (utils/credencialCanvas.ts),
 * así lo que se ve es exactamente lo que sale. Variante de color por rol (--ff-rol-*).
 */
import { ref, watch } from 'vue';
import { dibujarCredencial, ROLES, rolDe, type DatosCredencial } from '@/utils/credencialCanvas';
import { tx, uiLang } from '@/composables/useUiLang';

export type { DatosCredencial };

const props = defineProps<{ datos: DatosCredencial }>();
const src = ref('');
const fallo = ref(false);
let turno = 0;

watch(
  () => [props.datos, uiLang.value] as const,
  async () => {
    const mio = ++turno;
    fallo.value = false;
    try {
      const lienzo = await dibujarCredencial(props.datos, { idioma: uiLang.value });
      if (mio === turno) src.value = lienzo.toDataURL('image/png');
    } catch {
      if (mio === turno) fallo.value = true;
    }
  },
  { immediate: true, deep: true },
);

const rol = () => ROLES[rolDe(props.datos)];
</script>

<template>
  <figure class="ff-cred" :data-rol="rolDe(datos)">
    <img
      v-if="src"
      :src="src"
      width="1011"
      height="638"
      :alt="tx(`Credencial de ${datos.nombre} (${rol().es}), folio ${datos.folio}, con código QR de acceso`, `${datos.nombre} badge (${rol().en}), ID ${datos.folio}, with access QR code`)"
    />
    <div v-else class="ff-cred__cargando" role="status">
      {{ fallo ? tx('No se pudo dibujar la credencial.', 'Could not draw the badge.') : tx('Preparando credencial…', 'Preparing badge…') }}
    </div>
  </figure>
</template>

<style scoped>
.ff-cred { width: 100%; max-width: 460px; margin: 0; }
.ff-cred img { width: 100%; height: auto; display: block; border-radius: 3.8%/6%; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35); }
.ff-cred__cargando {
  aspect-ratio: 1011 / 638;
  display: grid;
  place-items: center;
  border: 1px dashed var(--ui-border-strong);
  border-radius: 16px;
  color: var(--ui-muted);
  font-size: var(--ui-fs-small);
}
</style>
