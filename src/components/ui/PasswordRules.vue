<script setup lang="ts">
// Reglas de contraseña visibles desde el inicio que se van marcando mientras se escribe.
// Obligatorias: longitud mínima (la misma que valida el backend) y, si hay confirmación, que coincidan.
// «Letras y números» es una recomendación: se marca, pero no bloquea el envío.
import { computed } from 'vue'
import { traducir } from '@/i18n/traducir'

const props = withDefaults(defineProps<{
  password: string
  /** Texto de confirmación; omítelo si el formulario no tiene campo de confirmar. */
  confirm?: string | null
  min?: number
  lang?: string
  /** Campo opcional (p. ej. «cambiar contraseña»): si está vacío no se marca nada como pendiente. */
  optional?: boolean
}>(), { confirm: null, min: 8, lang: 'es', optional: false })

const en = computed(() => props.lang === 'en')
const pwd = computed(() => props.password || '')

const reglas = computed(() => {
  const lista = [
    { id: 'len', ok: pwd.value.length >= props.min, txt: `${(en.value ? traducir('Al menos {n} caracteres', 'At least {n} characters') : 'Al menos {n} caracteres').replace('{n}', String(props.min))} (${Math.min(pwd.value.length, props.min)}/${props.min})`, rec: false },
    { id: 'mix', ok: /[A-Za-zÀ-ÿ]/.test(pwd.value) && /\d/.test(pwd.value), txt: en.value ? traducir('Letras y números (recomendado)', 'Letters and numbers (recommended)') : 'Letras y números (recomendado)', rec: true },
  ]
  if (props.confirm !== null && props.confirm !== undefined) {
    lista.push({ id: 'eq', ok: !!pwd.value && pwd.value === props.confirm, txt: en.value ? traducir('Ambas contraseñas coinciden', 'Both passwords match') : 'Ambas contraseñas coinciden', rec: false })
  }
  return lista
})
const inactivo = computed(() => props.optional && !pwd.value && !props.confirm)
</script>

<template>
  <ul class="pw-rules" :class="{ 'is-idle': inactivo }" :aria-label="en ? 'Password requirements' : 'Requisitos de la contraseña'" aria-live="polite">
    <li v-for="r in reglas" :key="r.id" :class="{ ok: r.ok && !inactivo, rec: r.rec }">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path v-if="r.ok && !inactivo" d="m5 12.5 4.2 4.2L19 7" />
        <circle v-else cx="12" cy="12" r="4" />
      </svg>
      <span>{{ r.txt }}</span>
      <span class="sr-only">{{ r.ok && !inactivo ? (en ? 'met' : 'cumplido') : (en ? 'pending' : 'pendiente') }}</span>
    </li>
  </ul>
</template>

<style scoped>
.pw-rules { display: grid; gap: 4px; margin: 6px 0 0; padding: 0; list-style: none; font-size: .78rem; line-height: 1.35; }
.pw-rules li { display: flex; align-items: center; gap: 6px; color: var(--ui-muted, var(--color-texto-general, #9a9a9a)); transition: color .2s ease; }
.pw-rules li.ok { color: var(--ui-success, #22c55e); }
.pw-rules li.rec:not(.ok) { opacity: .8; }
.pw-rules svg { width: 14px; height: 14px; flex: none; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.pw-rules li:not(.ok) svg circle { fill: currentColor; stroke: none; opacity: .55; }
.pw-rules.is-idle { opacity: .75; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
