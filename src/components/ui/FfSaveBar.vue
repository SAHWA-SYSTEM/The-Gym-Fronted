<script setup lang="ts">
/**
 * Barra "Guardar cambios" base (perfil del gimnasio, del coach, del socio, configuraciones).
 *
 *  - Sin cambios: queda en su lugar al final del formulario (no tapa nada).
 *  - Con cambios (`sucio`): se fija al pie, dice "Tienes cambios sin guardar" y, en el celular, queda sobre la
 *    barra inferior (--ff-bottom-clear) como una fila compacta con hueco para el botón «?» de ayuda.
 *  - Publica su alto con useBarraGuardarFlotante para que los avisos flotantes del pie suban por encima.
 *
 *   <FfSaveBar :sucio="hayCambios" :guardando="saving" boton-id="tutor-64" />          (dentro de un <form>)
 *   <FfSaveBar :sucio="cambios" tipo-boton="button" descartable @guardar="guardar" @descartar="descartar" />
 */
import { computed, toRef } from 'vue';
import { tx } from '@/composables/useUiLang';
import { useBarraGuardarFlotante } from '@/composables/useBarraGuardarFlotante';
import FfButton from './FfButton.vue';

const props = withDefaults(defineProps<{
  sucio: boolean;
  guardando?: boolean;
  deshabilitado?: boolean;
  /** Campos con error: cambia el texto (no bloquea: el formulario valida al enviar). */
  errores?: number;
  /** Textos sin cambios (por defecto, genéricos). */
  titulo?: string;
  descripcion?: string;
  /** Textos con cambios sin guardar. */
  tituloSucio?: string;
  descripcionSucio?: string;
  textoGuardar?: string;
  textoGuardando?: string;
  /** "submit" envía el <form> que la contiene; "button" emite `guardar`. */
  tipoBoton?: 'submit' | 'button';
  /** Muestra "Descartar" cuando hay cambios. */
  descartable?: boolean;
  /** id del botón Guardar (lo usan los recorridos de ayuda). */
  botonId?: string;
}>(), {
  guardando: false, deshabilitado: false, errores: 0, titulo: '', descripcion: '', tituloSucio: '', descripcionSucio: '',
  textoGuardar: '', textoGuardando: '', tipoBoton: 'submit', descartable: false, botonId: undefined,
});
const emit = defineEmits<{ guardar: []; descartar: [] }>();

useBarraGuardarFlotante(toRef(props, 'sucio'));

const tituloFinal = computed(() => {
  if (props.errores > 0) return props.errores === 1 ? tx('Corrige el campo marcado', 'Fix the highlighted field') : tx(`Corrige los ${props.errores} campos marcados`, `Fix the ${props.errores} highlighted fields`);
  if (props.sucio) return props.tituloSucio || tx('Tienes cambios sin guardar', 'You have unsaved changes');
  return props.titulo || tx('¿Todo listo?', 'All set?');
});
const descripcionFinal = computed(() => {
  if (props.errores > 0) return tx('Revisa los mensajes bajo cada campo.', 'Check the messages under each field.');
  if (props.sucio) return props.descripcionSucio || tx('Guárdalos para que se apliquen.', 'Save them to apply them.');
  return props.descripcion || tx('Revisa la información antes de guardar.', 'Review the information before saving.');
});
const alGuardar = () => { if (props.tipoBoton === 'button') emit('guardar'); };
</script>

<template>
  <div class="ff-ui-savebar" :class="{ 'is-sucio': sucio, 'con-errores': errores > 0 }">
    <div class="ff-ui-savebar__copy" aria-live="polite">
      <strong>{{ tituloFinal }}</strong>
      <span>{{ descripcionFinal }}</span>
    </div>
    <div class="ff-ui-savebar__acciones">
      <FfButton v-if="descartable && sucio" variante="secundario" :disabled="guardando" @click="emit('descartar')">
        {{ tx('Descartar', 'Discard') }}
      </FfButton>
      <FfButton
        :id="botonId"
        class="ff-ui-savebar__guardar"
        :type="tipoBoton"
        :cargando="guardando"
        :texto-cargando="textoGuardando || tx('Guardando…', 'Saving…')"
        :disabled="deshabilitado"
        @click="alGuardar"
      >
        <template #icono>
          <slot name="icono">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14l2 2v16H3V3z" /><path d="M8 3v6h8V3M8 21v-7h8v7" /></svg>
          </slot>
        </template>
        {{ textoGuardar || tx('Guardar cambios', 'Save changes') }}
      </FfButton>
    </div>
  </div>
</template>

<style scoped>
.ff-ui-savebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 18px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-surface);
  color: var(--ui-text);
}
.ff-ui-savebar__copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.ff-ui-savebar__copy strong { color: var(--ui-title); font-size: 0.85rem; }
.ff-ui-savebar__copy span { color: var(--ui-muted); font-size: 0.76rem; }
.ff-ui-savebar__acciones { display: flex; flex: none; align-items: center; gap: 8px; }

/* Con cambios: fija al pie, sin tapar nada mientras no los haya. */
.ff-ui-savebar.is-sucio {
  position: sticky;
  bottom: 16px;
  z-index: 6;
  border-color: color-mix(in srgb, var(--ui-accent) 45%, transparent);
  background: color-mix(in srgb, var(--ui-surface) 92%, transparent);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.28);
  animation: ff-ui-savebar-in 0.22s var(--ui-ease);
}
.ff-ui-savebar.is-sucio .ff-ui-savebar__copy strong { color: var(--ui-accent); }
.ff-ui-savebar.con-errores .ff-ui-savebar__copy strong { color: var(--ui-danger); }
@keyframes ff-ui-savebar-in { from { opacity: 0; transform: translateY(8px); } }

@media (max-width: 899px) {
  .ff-ui-savebar { flex-direction: column; align-items: stretch; }
  .ff-ui-savebar__acciones { flex-direction: row; }
  .ff-ui-savebar__acciones > :deep(*) { flex: 1; }
  /* Con cambios: una fila compacta sobre la barra inferior, con hueco a la derecha para el «?» de ayuda. */
  .ff-ui-savebar.is-sucio {
    bottom: calc(var(--ff-bottom-clear, 0px) + 8px);
    flex-direction: row;
    align-items: center;
    gap: 10px;
    padding: 8px 56px 8px 10px;
    border-radius: 16px;
  }
  .ff-ui-savebar.is-sucio .ff-ui-savebar__copy { display: none; }
  .ff-ui-savebar.is-sucio .ff-ui-savebar__acciones { flex: 1; }
  .ff-ui-savebar.is-sucio .ff-ui-savebar__guardar { min-height: 46px; }
  /* Con errores en el celular el texto sí importa: se muestra arriba del botón. */
  .ff-ui-savebar.is-sucio.con-errores { flex-wrap: wrap; }
  .ff-ui-savebar.is-sucio.con-errores .ff-ui-savebar__copy { display: flex; flex-basis: 100%; }
}
</style>
