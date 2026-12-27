<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import FfSelector from '@/components/ui/FfSelector.vue'
import { tr } from './coachTextos'
// Expediente del socio (panel del entrenador): resumen de membresía y asistencia, plan actual,
// objetivo y datos de salud. Los datos de salud son privados del equipo de entrenadores:
// el servidor no los expone en ninguna ruta del socio.
import { computed, reactive, ref, watch } from 'vue'
import { textoSeguro } from '@/utils/erroresApi'
import CoachIcono from './CoachIcono.vue'
import { coachApi, fechaCorta, plural, opcionesDe } from './coachApi'

export interface Expediente {
  disponible: boolean
  objetivo: string | null; objetivo_detalle: string | null; objetivo_fecha: string | null; nivel: string | null
  lesiones: string | null; restricciones: string | null; condiciones: string | null; contacto_emergencia: string | null
  actualizado: string | null; actualizado_por: string | null
}
export interface DatosExpediente {
  cliente: { id: number; nombre: string; edad: number | null; celular: string; correo: string; estatus: string; vencimiento: string | null; membresia?: string | null; sede_origen?: string | null }
  resumen_asistencia?: { ultima: string | null; dias_30: number; dias_60: number }
  plan_actual?: { id: number; nombre: string; nivel: string | null; inicio: string | null; fin: string | null; entrenador: string } | null
  expediente?: Expediente
  notas: Array<{ id: number; tipo: string; texto: string; visible_miembro: boolean; fecha: string; autor: string }>
}

const props = defineProps<{ datos: DatosExpediente }>()
const emit = defineEmits<{ (e: 'ir', tab: 'plan' | 'notas' | 'asistencia'): void; (e: 'guardado'): void }>()

const OBJETIVOS: Record<string, string> = {
  bajar_grasa: tr('Bajar grasa'), ganar_musculo: tr('Ganar músculo'), fuerza: tr('Ganar fuerza'), resistencia: tr('Mejorar resistencia'),
  salud: tr('Salud general'), rehabilitacion: tr('Rehabilitación'), otro: tr('Otro'),
}
const NIVELES: Record<string, string> = { principiante: tr('Principiante'), intermedio: tr('Intermedio'), avanzado: tr('Avanzado') }
const ICON = {
  meta: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  salud: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z',
  candado: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  pesa: 'M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16',
  calendario: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  tarjeta: 'M2 5h20v14H2zM2 10h20',
  nota: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  tel: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
}

const exp = computed<Expediente | null>(() => props.datos.expediente ?? null)
const editando = ref(false)
const guardando = ref(false)
const error = ref('')
const guardadoOk = ref(false)
const form = reactive({ objetivo: '', objetivo_detalle: '', objetivo_fecha: '', nivel: '', lesiones: '', restricciones: '', condiciones: '', contacto_emergencia: '' })
const llenar = () => {
  const e = exp.value
  Object.assign(form, {
    objetivo: e?.objetivo || '', objetivo_detalle: e?.objetivo_detalle || '', objetivo_fecha: e?.objetivo_fecha || '', nivel: e?.nivel || '',
    lesiones: e?.lesiones || '', restricciones: e?.restricciones || '', condiciones: e?.condiciones || '', contacto_emergencia: e?.contacto_emergencia || '',
  })
}
watch(() => props.datos.cliente.id, () => { editando.value = false; error.value = '' })
const editar = () => { llenar(); error.value = ''; editando.value = true }
const vacio = computed(() => {
  const e = exp.value
  return !e || !(e.objetivo || e.nivel || e.lesiones || e.restricciones || e.condiciones || e.contacto_emergencia || e.objetivo_detalle)
})
const tieneSalud = computed(() => !!(exp.value?.lesiones || exp.value?.restricciones || exp.value?.condiciones))

const guardar = async () => {
  if (guardando.value) return
  guardando.value = true
  error.value = ''
  try {
    await coachApi(`/clientes/${props.datos.cliente.id}/expediente`, {
      method: 'PUT',
      body: Object.fromEntries(Object.entries(form).map(([k, v]) => [k, String(v).trim() || null])),
    })
    guardadoOk.value = true
    setTimeout(() => { guardadoOk.value = false; editando.value = false; emit('guardado') }, 650)
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo guardar el expediente.')) }
  finally { guardando.value = false }
}

const diasDesde = (iso: string | null | undefined) => {
  if (!iso) return null
  const d = Math.floor((Date.now() - new Date(`${iso.slice(0, 10)}T12:00:00`).getTime()) / 86400000)
  return Number.isFinite(d) ? Math.max(0, d) : null
}
const ultimaTexto = computed(() => {
  const d = diasDesde(props.datos.resumen_asistencia?.ultima)
  if (d === null) return tr('Sin visitas registradas')
  return d === 0 ? tr('Vino hoy') : d === 1 ? tr('Vino ayer') : tr('Hace {0}', plural(d, 'día'))
})
const notasPrivadas = computed(() => props.datos.notas.filter((n) => !n.visible_miembro).slice(0, 3))
const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })
</script>

<template>
  <div class="ex">
    <!-- Resumen rápido -->
    <div class="ex-resumen">
      <div>
        <CoachIcono :d="ICON.tarjeta" :tam="18" caja />
        <span>{{ tr('Membresía') }}</span>
        <strong>{{ datos.cliente.membresia || tr('Sin membresía') }}</strong>
        <small>{{ datos.cliente.vencimiento ? tr('Vence {0}', fechaCorta(datos.cliente.vencimiento)) : tr('Sin vencimiento') }}<template v-if="datos.cliente.sede_origen"> {{ tr('· Inscrito en') }} {{ datos.cliente.sede_origen }}</template></small>
      </div>
      <button type="button" class="ex-link" @click="emit('ir', 'asistencia')">
        <CoachIcono :d="ICON.calendario" :tam="18" caja />
        <span>{{ tr('Asistencia') }}</span>
        <strong>{{ ultimaTexto }}</strong>
        <small>{{ plural(datos.resumen_asistencia?.dias_30 ?? 0, 'visita', 'visitas') }} {{ tr('en 30 días') }}</small>
      </button>
      <button type="button" class="ex-link" @click="emit('ir', 'plan')">
        <CoachIcono :d="ICON.pesa" :tam="18" caja />
        <span>{{ tr('Plan actual') }}</span>
        <strong>{{ datos.plan_actual?.nombre || tr('Sin plan asignado') }}</strong>
        <small v-if="datos.plan_actual">{{ datos.plan_actual.entrenador ? tr('Con {0}', datos.plan_actual.entrenador) : '' }}<template v-if="datos.plan_actual.inicio"> {{ tr('· desde') }} {{ fechaCorta(datos.plan_actual.inicio) }}</template></small>
        <small v-else>{{ tr('Toca para asignar uno') }}</small>
      </button>
    </div>

    <p v-if="exp && !exp.disponible" class="c-error">{{ tr('El expediente estará disponible cuando se actualice la base de datos del servidor.') }}</p>

    <!-- Lectura -->
    <template v-else-if="!editando">
      <div class="c-card ex-card">
        <div class="ex-card-head">
          <CoachIcono :d="ICON.meta" :tam="18" caja />
          <h3>{{ tr('Objetivo y nivel') }}</h3>
          <button v-if="!vacio" type="button" class="c-btn sm" @click="editar">{{ tr('Editar') }}</button>
        </div>
        <div v-if="vacio" class="ex-vacio">
          <p>{{ tr('Aún no hay expediente. Registra su objetivo, nivel y cualquier lesión antes de armarle un plan.') }}</p>
          <button type="button" class="c-btn primary sm" @click="editar">{{ tr('Completar expediente') }}</button>
        </div>
        <dl v-else class="ex-dl">
          <div><dt>{{ tr('Objetivo') }}</dt><dd>{{ exp?.objetivo ? OBJETIVOS[exp.objetivo] : '—' }}<small v-if="exp?.objetivo_detalle">{{ exp.objetivo_detalle }}</small></dd></div>
          <div><dt>{{ tr('Fecha meta') }}</dt><dd>{{ exp?.objetivo_fecha ? fechaCorta(exp.objetivo_fecha) : '—' }}</dd></div>
          <div><dt>{{ tr('Nivel') }}</dt><dd>{{ exp?.nivel ? NIVELES[exp.nivel] : '—' }}</dd></div>
          <div><dt>{{ tr('Edad') }}</dt><dd>{{ datos.cliente.edad ? tr('{0} años', datos.cliente.edad) : '—' }}</dd></div>
        </dl>
      </div>

      <div v-if="!vacio" class="c-card ex-card ex-salud" :class="{ alerta: tieneSalud }">
        <div class="ex-card-head">
          <CoachIcono :d="ICON.salud" :tam="18" caja />
          <h3>{{ tr('Salud') }}</h3>
          <span class="ex-privado"><CoachIcono :d="ICON.candado" :tam="14" />{{ tr('Solo entrenadores') }}</span>
        </div>
        <dl class="ex-dl una">
          <div><dt>{{ tr('Lesiones') }}</dt><dd :class="{ nada: !exp?.lesiones }">{{ exp?.lesiones || tr('Ninguna registrada') }}</dd></div>
          <div><dt>{{ tr('Restricciones') }}</dt><dd :class="{ nada: !exp?.restricciones }">{{ exp?.restricciones || tr('Ninguna registrada') }}</dd></div>
          <div><dt>{{ tr('Condiciones de salud') }}</dt><dd :class="{ nada: !exp?.condiciones }">{{ exp?.condiciones || tr('Ninguna registrada') }}</dd></div>
          <div><dt>{{ tr('Contacto de emergencia') }}</dt><dd :class="{ nada: !exp?.contacto_emergencia }">{{ exp?.contacto_emergencia || tr('Sin registrar') }}</dd></div>
        </dl>
        <small v-if="exp?.actualizado" class="ex-pie">{{ tr('Actualizado') }} {{ fechaCorta(exp.actualizado) }}<template v-if="exp.actualizado_por"> {{ tr('por') }} {{ exp.actualizado_por }}</template></small>
      </div>
    </template>

    <!-- Edición -->
    <form v-else class="c-card ex-card c-form" @submit.prevent="guardar">
      <div class="ex-card-head">
        <CoachIcono :d="ICON.nota" :tam="18" caja />
        <h3>{{ tr('Editar expediente') }}</h3>
        <span class="ex-privado"><CoachIcono :d="ICON.candado" :tam="14" />{{ tr('Solo entrenadores') }}</span>
      </div>
      <div class="ex-grid">
        <div class="c-label">{{ tr('Objetivo') }}
          <FfSelector v-model="form.objetivo" :opciones="opcionesDe(OBJETIVOS, tr('Sin definir'))" :etiqueta="tr('Objetivo')" />
        </div>
        <div class="c-label">{{ tr('Nivel') }}
          <FfSelector v-model="form.nivel" :opciones="opcionesDe(NIVELES, tr('Sin definir'))" :etiqueta="tr('Nivel')" />
        </div>
        <label class="c-label ex-ancho">{{ tr('Detalle del objetivo') }}
          <input v-model="form.objetivo_detalle" class="c-input" maxlength="300" :placeholder="tr('Ej. Bajar 5 kg antes de su boda')" />
        </label>
        <label class="c-label">{{ tr('Fecha meta (opcional)') }}
          <input v-model="form.objetivo_fecha" class="c-input" type="date" :min="hoyIso" />
        </label>
        <label class="c-label">{{ tr('Contacto de emergencia') }}
          <input v-model="form.contacto_emergencia" class="c-input" maxlength="160" :placeholder="tr('Nombre y teléfono')" autocomplete="off" />
        </label>
        <label class="c-label ex-ancho">{{ tr('Lesiones') }}
          <textarea v-model="form.lesiones" class="c-textarea" maxlength="2000" rows="2" :placeholder="tr('Ej. Esguince de tobillo izquierdo (2025)')" />
        </label>
        <label class="c-label ex-ancho">{{ tr('Restricciones') }}
          <textarea v-model="form.restricciones" class="c-textarea" maxlength="2000" rows="2" :placeholder="tr('Ej. Evitar impacto y saltos')" />
        </label>
        <label class="c-label ex-ancho">{{ tr('Condiciones de salud') }}
          <textarea v-model="form.condiciones" class="c-textarea" maxlength="2000" rows="2" :placeholder="tr('Ej. Hipertensión controlada')" />
        </label>
      </div>
      <p v-if="error" class="c-error">{{ error }}</p>
      <div class="ex-acciones">
        <button type="button" class="c-btn" :disabled="guardando" @click="editando = false">{{ tr('Cancelar') }}</button>
        <button type="submit" class="c-btn primary" :disabled="guardando || guardadoOk">
          <svg v-if="guardadoOk" class="c-ok-anim" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
          {{ guardadoOk ? tr('Guardado') : guardando ? tr('Guardando…') : tr('Guardar expediente') }}
        </button>
      </div>
    </form>

    <!-- Notas privadas recientes -->
    <div class="c-card ex-card">
      <div class="ex-card-head">
        <CoachIcono :d="ICON.candado" :tam="18" caja />
        <h3>{{ tr('Notas privadas recientes') }}</h3>
        <button type="button" class="c-btn sm" @click="emit('ir', 'notas')">{{ tr('Ver todas') }}</button>
      </div>
      <p v-if="!notasPrivadas.length" class="ex-nada">{{ tr('Sin notas privadas. Úsalas para lo que el socio no debe ver.') }}</p>
      <ul v-else class="ex-notas">
        <li v-for="n in notasPrivadas" :key="n.id"><small>{{ fechaCorta(n.fecha) }} · {{ n.autor || tr('Entrenador') }}</small><p>{{ n.texto }}</p></li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.ex { display: grid; gap: var(--c-sp-4); }
.ex-resumen { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--c-sp-3); }
.ex-resumen > * {
  display: grid; grid-template-columns: auto 1fr; column-gap: var(--c-sp-3); row-gap: 2px; align-content: start;
  padding: var(--c-sp-4); border-radius: var(--c-r-md); background: var(--c-s2); border: 1px solid var(--c-borde);
  text-align: left; color: inherit; font: inherit; min-width: 0;
}
.ex-resumen > * > :first-child { grid-row: span 3; }
.ex-resumen span { font-size: var(--c-fs-xs); text-transform: none; letter-spacing: 0; color: var(--c-texto-2); font-weight: 700; }
.ex-resumen strong { font-size: var(--c-fs-md); line-height: 1.25; overflow-wrap: anywhere; }
.ex-resumen small { color: var(--c-texto-2); font-size: var(--c-fs-sm); overflow-wrap: anywhere; }
.ex-link { cursor: pointer; transition: transform var(--c-dur-1) var(--c-ease), border-color var(--c-dur-1) var(--c-ease); }
.ex-link:hover { border-color: var(--c-acento); transform: translateY(-1px); }
.ex-link:active { transform: scale(.99); }
.ex-link:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }

.ex-card { display: grid; gap: var(--c-sp-3); }
.ex-card-head { display: flex; align-items: center; gap: var(--c-sp-3); flex-wrap: wrap; }
.ex-card-head h3 { margin: 0; flex: 1; min-width: 8rem; }
.ex-privado { display: inline-flex; align-items: center; gap: 6px; font-size: var(--c-fs-xs); font-weight: 700; color: var(--c-texto-2); padding: 4px 10px; border-radius: 999px; background: var(--c-s3); }
.ex-dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-3) var(--c-sp-4); margin: 0; }
.ex-dl.una { grid-template-columns: 1fr; }
.ex-dl dt { font-size: var(--c-fs-xs); text-transform: none; letter-spacing: 0; color: var(--c-texto-2); font-weight: 700; margin-bottom: 2px; }
.ex-dl dd { margin: 0; font-weight: 600; white-space: pre-line; overflow-wrap: anywhere; }
.ex-dl dd small { display: block; font-weight: 400; color: var(--c-texto-2); }
.ex-dl dd.nada { font-weight: 400; color: var(--c-texto-2); }
.ex-salud.alerta { border-color: color-mix(in srgb, var(--c-pend) 45%, var(--c-borde)); }
.ex-salud.alerta { --tint: var(--c-pend); }
.ex :deep(.c-ico-caja) { width: 38px; height: 38px; border-radius: 12px; }
.ex-pie { color: var(--c-texto-2); }
.ex-vacio { display: grid; gap: var(--c-sp-3); justify-items: start; }
.ex-vacio p, .ex-nada { margin: 0; color: var(--c-texto-2); }
.ex-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-3) var(--c-sp-4); }
.ex-grid .c-input, .ex-grid .c-textarea { width: 100%; box-sizing: border-box; }
.ex-ancho { grid-column: 1 / -1; }
.ex-acciones { display: flex; justify-content: flex-end; gap: var(--c-sp-2); flex-wrap: wrap; }
.ex-notas { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--c-sp-3); }
.ex-notas li { padding-left: var(--c-sp-3); border-left: 2px solid var(--c-borde); }
.ex-notas small { color: var(--c-texto-2); }
.ex-notas p { margin: 2px 0 0; white-space: pre-line; overflow-wrap: anywhere; }

@media (max-width: 700px) {
  .ex-resumen { grid-template-columns: 1fr; }
  .ex-dl, .ex-grid { grid-template-columns: 1fr; }
}
</style>
