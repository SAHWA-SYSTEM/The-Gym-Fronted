<script setup lang="ts">
/**
 * Campo base unificado de SAHWA (texto, número, moneda $/MXN, búsqueda, contraseña, fecha, select y textarea).
 * Un solo marco exterior (.ff-field-box), un solo borde y un solo :focus-within; el control nativo interno no
 * dibuja borde ni anillo propio, eliminando cualquier doble cuadro.
 */
import { computed, shallowRef, useId } from 'vue';
import { tx } from '@/composables/useUiLang';
import { primeraMayuscula } from '@/utils/primeraMayuscula';
import { FORMATOS, type Formato } from '@/utils/escribir';

export interface FfFieldOpcion {
  value: string | number;
  label: string;
  disabled?: boolean;
}

const model = defineModel<string | number | null>({ default: '' });

const props = withDefaults(defineProps<{
  as?: 'input' | 'select' | 'textarea';
  type?: 'text' | 'number' | 'email' | 'tel' | 'search' | 'password' | 'date' | 'month' | 'time';
  label?: string;
  placeholder?: string;
  prefix?: string;
  suffix?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  rows?: number;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  maxlength?: number;
  autocomplete?: string;
  inputmode?: 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';
  autocapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Al salir del campo deja la primera letra en mayúscula y el resto en minúsculas (textos cortos). */
  oracion?: boolean;
  /** Corrige lo que se escribe en el momento: nombre de persona, de negocio, lugar, correo o teléfono. */
  formato?: Formato;
  options?: readonly FfFieldOpcion[];
  id?: string;
}>(), {
  as: 'input',
  type: 'text',
  label: '',
  placeholder: '',
  prefix: '',
  suffix: '',
  hint: '',
  error: '',
  disabled: false,
  readonly: false,
  required: false,
  rows: 3,
  min: undefined,
  max: undefined,
  step: undefined,
  maxlength: undefined,
  autocomplete: undefined,
  inputmode: undefined,
  autocapitalize: undefined,
  oracion: false,
  formato: undefined,
  options: () => [],
  id: '',
});

const autoId = useId();
const fieldId = computed(() => props.id || `ff-field-${autoId}`);
const showPassword = shallowRef(false);

const inputType = computed(() => {
  if (props.type === 'password') return showPassword.value ? 'text' : 'password';
  return props.type;
});

/** Teclado del celular según el dato: números con o sin punto, teléfono o correo. */
const teclado = computed(() => props.inputmode ?? (props.type === 'number' ? (String(props.step ?? '').match(/[.]|any/) ? 'decimal' : 'numeric') : props.type === 'tel' ? 'tel' : props.type === 'email' ? 'email' : undefined));
const mayusculas = computed(() => props.autocapitalize ?? (['email', 'password', 'search'].includes(props.type) ? 'none' : props.type === 'text' ? 'sentences' : undefined));
/** Aplica el formato sin mover el cursor de donde se está escribiendo. */
const alEscribir = (e: Event) => {
  if (!props.formato || (e as InputEvent).isComposing) return;
  const c = e.target as HTMLInputElement, f = FORMATOS[props.formato], nuevo = f(c.value);
  if (nuevo === c.value) return;
  const pos = props.type === 'email' ? null : f(c.value.slice(0, c.selectionStart ?? c.value.length)).length;
  model.value = c.value = nuevo;
  if (pos !== null) c.setSelectionRange(pos, pos);
};
const alSalir = () => {
  if (props.formato && typeof model.value === 'string') model.value = FORMATOS[props.formato](model.value).trim(); if (props.oracion && typeof model.value === 'string' && model.value) model.value = primeraMayuscula(model.value);
};

const boxClasses = computed(() => [
  'ff-ui-field__box',
  'ff-field-box',
  {
    'is-error': Boolean(props.error),
    'is-disabled': props.disabled,
    'is-textarea': props.as === 'textarea',
    'is-search': props.type === 'search' && props.as !== 'textarea' && props.as !== 'select',
  },
]);
</script>

<template>
  <div class="ff-ui-field">
    <label v-if="label" :for="fieldId" class="ff-ui-field__label">
      <span>{{ label }}</span>
      <span v-if="required" class="ff-ui-field__req" aria-hidden="true">*</span>
    </label>

    <div :class="boxClasses">
      <span v-if="$slots.icono || prefix" class="ff-ui-field__affix ff-ui-field__affix--pre" aria-hidden="true">
        <slot name="icono">{{ prefix }}</slot>
      </span>
      <!-- Buscadores: lupa integrada en el mismo marco (sin recuadro exterior extra). -->
      <svg
        v-else-if="type === 'search' && as !== 'textarea' && as !== 'select'"
        class="ff-ui-field__lupa"
        viewBox="0 0 24 24"
        aria-hidden="true"
      ><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>

      <textarea
        v-if="as === 'textarea'"
        :id="fieldId"
        v-model="model"
        class="ff-ui-field__control ff-ui-field__control--area"
        :rows="rows"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :maxlength="maxlength"
        :autocapitalize="autocapitalize ?? 'sentences'"
        :aria-label="label ? undefined : ($attrs['aria-label'] as string | undefined)"
        :aria-invalid="error ? 'true' : undefined"
        @blur="alSalir"
      />

      <select
        v-else-if="as === 'select'"
        :id="fieldId"
        v-model="model"
        class="ff-ui-field__control ff-ui-field__control--select"
        :disabled="disabled"
        :required="required"
        :aria-invalid="error ? 'true' : undefined"
      >
        <slot name="options">
          <option v-for="opt in options" :key="String(opt.value)" :value="opt.value" :disabled="opt.disabled">
            {{ opt.label }}
          </option>
        </slot>
      </select>

      <input
        v-else
        :id="fieldId"
        v-model="model"
        class="ff-ui-field__control"
        :type="inputType"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :min="min"
        :max="max"
        :step="step"
        :maxlength="maxlength"
        :autocomplete="autocomplete"
        :inputmode="teclado"
        :autocapitalize="mayusculas"
        :aria-label="label ? undefined : ($attrs['aria-label'] as string | undefined)"
        @input="alEscribir"
        @compositionend="alEscribir"
        @blur="alSalir"
        :aria-invalid="error ? 'true' : undefined"
      />

      <button
        v-if="as === 'input' && type === 'password'"
        type="button"
        class="ff-ui-field__toggle"
        :disabled="disabled"
        :aria-label="showPassword ? tx('Ocultar contraseña', 'Hide password') : tx('Mostrar contraseña', 'Show password')"
        @click="showPassword = !showPassword"
      >
        <svg v-if="showPassword" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C7 20 2.73 16.89 1 12c.73-2.06 1.98-3.88 3.59-5.26M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a11.83 11.83 0 0 1-2.16 3.19M1 1l22 22" /><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /></svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" /><circle cx="12" cy="12" r="3" /></svg>
      </button>

      <span v-else-if="$slots['icono-fin'] || suffix" class="ff-ui-field__affix ff-ui-field__affix--suf" aria-hidden="true">
        <slot name="icono-fin">{{ suffix }}</slot>
      </span>
    </div>

    <p v-if="error" class="ff-ui-field__error" role="alert">{{ error }}</p>
    <p v-else-if="hint" class="ff-ui-field__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
/* Buscadores: superficie tonal ligera y un solo borde sutil, en lugar del bloque negro sólido. */
.ff-ui-field__box.is-search {
  min-height: 42px;
  border-color: color-mix(in srgb, var(--ui-text) 12%, transparent);
  background: color-mix(in srgb, var(--ui-text) 4%, transparent);
}
.ff-ui-field__box.is-search:hover:not(.is-disabled):not(:focus-within) {
  border-color: color-mix(in srgb, var(--ui-text) 24%, transparent);
}
.ff-ui-field__box.is-search:focus-within {
  border-color: color-mix(in srgb, var(--ui-accent) 70%, transparent);
  background: color-mix(in srgb, var(--ui-text) 6%, transparent);
}
.ff-ui-field__lupa {
  flex: none;
  width: 17px;
  height: 17px;
  fill: none;
  stroke: var(--ui-muted);
  stroke-width: 2;
  stroke-linecap: round;
  transition: stroke var(--ui-dur) var(--ui-ease);
}
.ff-ui-field__box.is-search:focus-within .ff-ui-field__lupa { stroke: var(--ui-accent); }
.ff-ui-field {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.ff-ui-field__label {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  color: var(--ui-label);
  font-size: var(--ui-fs-small);
  font-weight: 600;
  line-height: 1.3;
}
.ff-ui-field__req {
  color: var(--ui-danger);
}
.ff-ui-field__box {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--ui-border-strong);
  border-radius: var(--ui-radius);
  background: var(--ui-input);
  color: var(--ui-title);
  transition: border-color var(--ui-dur) var(--ui-ease), box-shadow var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) var(--ui-ease);
}
.ff-ui-field__box.is-textarea {
  align-items: stretch;
  min-height: 88px;
  padding: 10px 12px;
}
.ff-ui-field__box:hover:not(.is-disabled):not(:focus-within) {
  border-color: color-mix(in srgb, var(--ui-text) 38%, transparent);
}
.ff-ui-field__box:focus-within {
  border-color: var(--ui-accent);
  box-shadow: var(--ui-ring);
}
.ff-ui-field__box.is-error {
  border-color: var(--ui-danger);
}
.ff-ui-field__box.is-error:focus-within {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-danger) 28%, transparent);
}
.ff-ui-field__box.is-disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.ff-ui-field__control {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  outline: none;
  color: var(--ui-title);
  font: inherit;
  font-size: var(--ui-fs-body);
  line-height: 1.4;
  caret-color: var(--ui-accent);
  color-scheme: dark;
}
.ff-ui-field__control::placeholder {
  color: color-mix(in srgb, var(--ui-text) 52%, transparent);
  opacity: 1;
}
.ff-ui-field__control--area {
  resize: vertical;
  min-height: 68px;
}
.ff-ui-field__control--select {
  cursor: pointer;
}
.ff-ui-field__control--select option {
  background: var(--ui-surface);
  color: var(--ui-title);
}
.ff-ui-field__affix {
  flex: none;
  display: inline-flex;
  align-items: center;
  color: var(--ui-muted);
  font-size: var(--ui-fs-small);
  font-weight: 700;
  pointer-events: none;
  user-select: none;
}
.ff-ui-field__affix :deep(svg) {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ff-ui-field__toggle {
  flex: none;
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ui-muted);
  cursor: pointer;
}
.ff-ui-field__toggle:hover:not(:disabled) {
  color: var(--ui-title);
  background: color-mix(in srgb, var(--ui-text) 8%, transparent);
}
.ff-ui-field__toggle:focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 2px;
}
.ff-ui-field__toggle svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ff-ui-field__error {
  margin: 0;
  color: var(--ui-danger);
  font-size: var(--ui-fs-small);
  font-weight: 600;
}
.ff-ui-field__hint {
  margin: 0;
  color: var(--ui-muted);
  font-size: var(--ui-fs-small);
}
@media (pointer: coarse) {
  .ff-ui-field__control { font-size: max(16px, 1em); }
}
</style>
