<script setup lang="ts">
import { tr } from './coachTextos'
// Mensaje rápido a un socio sin salir de su ficha: mismo envío que Avisos, con un solo destinatario.
import { computed, ref } from 'vue'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import { textoSeguro } from '@/utils/erroresApi'
import { coachApi } from './coachApi'

const props = defineProps<{ clienteId: number; nombre: string }>()
const emit = defineEmits<{ cerrar: [] }>()
const corto = computed(() => props.nombre.split(' ')[0] || props.nombre)

const PLANTILLAS = [
  { l: tr('Te extrañamos'), t: tr('Te esperamos en el gimnasio'), m: tr('Hola {n}, hace días que no te vemos. ¿Retomamos esta semana? Dime qué día te acomoda.') },
  { l: tr('Felicitar'), t: tr('¡Buen trabajo!'), m: tr('Vas muy bien, {n}. Se nota la constancia. Seguimos así.') },
  { l: tr('Revisar avances'), t: tr('Toca revisar tus avances'), m: tr('Hola {n}, quiero tomar tus medidas y ajustar tu plan. Búscame en tu próxima visita.') },
  { l: tr('Nueva rutina'), t: tr('Tu rutina está lista'), m: tr('Hola {n}, ya puedes ver tu nueva rutina en Entrenadores → Mi plan. Cualquier duda, dime.') },
]
const titulo = ref('')
const mensaje = ref('')
const enviando = ref(false)
const error = ref('')
const usar = (p: { t: string; m: string }) => { titulo.value = p.t; mensaje.value = p.m.replace('{n}', corto.value) }
const valido = computed(() => titulo.value.trim().length >= 3 && mensaje.value.trim().length >= 3)
const enviar = async () => {
  if (!valido.value || enviando.value) return
  enviando.value = true
  error.value = ''
  try {
    const r = await coachApi<{ message: string }>('/mensajes', { method: 'POST', body: { titulo: titulo.value.trim(), mensaje: mensaje.value.trim(), destino: 'seleccion', clientes: [props.clienteId] } })
    emitirNotificacion(r.message, 'success')
    emit('cerrar')
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo enviar el mensaje.')) }
  finally { enviando.value = false }
}
</script>

<template>
  <FfDialogo :titulo="tr('Enviar mensaje')" :subtitulo="nombre" ancho="md" :ocupado="enviando" @cerrar="emit('cerrar')">
    <form id="cm-form" class="coach c-form" @submit.prevent="enviar">
      <div class="c-chips" role="group" :aria-label="tr('Mensajes sugeridos')">
        <button v-for="p in PLANTILLAS" :key="p.l" type="button" class="c-chip" @click="usar(p)">{{ p.l }}</button>
      </div>
      <label class="c-label">{{ tr('Título') }}<input v-model="titulo" class="c-input" maxlength="120" /></label>
      <label class="c-label">{{ tr('Mensaje') }}<textarea v-model="mensaje" class="c-textarea" rows="4" maxlength="1000" /></label>
      <p v-if="error" class="c-error" role="alert">{{ error }}</p>
      <p class="cm-nota">{{ tr('Le llega en su app y como notificación del teléfono si la activó.') }}</p>
    </form>
    <template #pie>
      <FfButton variante="secundario" :disabled="enviando" @click="emit('cerrar')">{{ tr('Cancelar') }}</FfButton>
      <FfButton type="submit" form="cm-form" :cargando="enviando" :disabled="!valido">{{ tr('Enviar mensaje') }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.c-form { gap: var(--c-sp-4); }
.cm-nota { margin: 0; color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.c-error { margin: 0; }
</style>
