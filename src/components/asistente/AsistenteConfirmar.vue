<script setup lang="ts">
import { simboloMoneda } from '@/utils/region';
/** Confirmación obligatoria de un borrador del asistente. Las acciones delicadas piden además marcar "Entiendo". */
import { reactive, ref } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import { confirmarAccion, type AccionAsistente, type CampoAccion } from '@/composables/useAsistente';
import { tx } from '@/composables/useUiLang';
import { ErrorPeticionApi } from '@/utils/apiCliente';
import { textoSeguro } from '@/utils/erroresApi';

const props = defineProps<{ accion: AccionAsistente }>();
const emit = defineEmits<{ hecho: [texto: string]; cerrar: []; descartar: [] }>();

const valores = reactive<Record<string, string | number | null>>(Object.fromEntries(props.accion.campos.map((c) => [c.clave, c.valor ?? ''])));
const errores = ref<Record<string, string>>({});
const error = ref('');
const entiendo = ref(false);
const guardando = ref(false);

const tipo = (c: CampoAccion) => (c.tipo === 'fecha' ? 'date' : c.tipo === 'texto' ? 'text' : 'number');
const vacio = (v: unknown) => v === null || v === undefined || String(v).trim() === '';

async function confirmar() {
  if (guardando.value) return;
  error.value = '';
  errores.value = Object.fromEntries(props.accion.campos.filter((c) => c.requerido && vacio(valores[c.clave])).map((c) => [c.clave, tx('Este dato es obligatorio.', 'This field is required.')]));
  if (Object.keys(errores.value).length) return;
  if (props.accion.peligro && !entiendo.value) { error.value = tx('Marca la casilla para continuar.', 'Check the box to continue.'); return; }
  guardando.value = true;
  try {
    emit('hecho', (await confirmarAccion(props.accion.id, { ...valores }, entiendo.value)).texto);
  } catch (e) {
    if (e instanceof ErrorPeticionApi) errores.value = Object.fromEntries(Object.entries(e.campos).filter(([k]) => k in valores));
    if (!Object.keys(errores.value).length) error.value = textoSeguro(e, tx('No se pudo completar.', "Couldn't complete it."));
  } finally { guardando.value = false; }
}
</script>

<template>
  <FfDialogo :titulo="accion.titulo" :subtitulo="accion.resumen" ancho="sm" :ocupado="guardando" @cerrar="emit('cerrar')">
    <form id="asis-confirmar" class="asis-form" @submit.prevent="confirmar">
      <FfField
        v-for="c in accion.campos"
        :key="c.clave"
        v-model="valores[c.clave]"
        :type="tipo(c)"
        :label="c.etiqueta"
        :prefix="c.tipo === 'dinero' ? simboloMoneda() : ''"
        :min="c.tipo === 'numero' || c.tipo === 'dinero' ? 0 : undefined"
        :step="c.tipo === 'dinero' ? '0.01' : undefined"
        :maxlength="c.tipo === 'texto' ? 240 : undefined"
        :required="c.requerido"
        :disabled="guardando"
        :error="errores[c.clave]"
      />
      <label v-if="accion.peligro" class="asis-entiendo">
        <input v-model="entiendo" type="checkbox" :disabled="guardando" />
        <span>{{ tx('Entiendo que esto no se puede deshacer.', 'I understand this cannot be undone.') }}</span>
      </label>
      <p v-if="!accion.campos.length && !accion.peligro" class="asis-nota">{{ tx('Revisa que sea lo correcto antes de confirmar.', 'Check that this is right before confirming.') }}</p>
      <p v-if="error" class="asis-error" role="alert">{{ error }}</p>
    </form>
    <template #pie>
      <FfButton variante="secundario" :disabled="guardando" @click="emit('descartar')">{{ tx('No, dejarlo así', 'No, leave it') }}</FfButton>
      <FfButton type="submit" form="asis-confirmar" :variante="accion.peligro ? 'peligro' : 'primario'" :cargando="guardando" :texto-cargando="tx('Guardando…', 'Saving…')">{{ accion.titulo }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.asis-form { display: grid; gap: 16px; }
.asis-entiendo { display: flex; align-items: flex-start; gap: 10px; color: var(--ui-text); font-size: .94rem; line-height: 1.45; cursor: pointer; }
.asis-entiendo input { flex: none; width: 20px; height: 20px; margin: 1px 0 0; accent-color: var(--ui-danger); }
.asis-nota { margin: 0; color: var(--ui-label); font-size: .92rem; }
.asis-error { margin: 0; color: var(--ui-danger); font-size: .92rem; font-weight: 600; }
</style>
