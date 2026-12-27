<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import FfSelector from '@/components/ui/FfSelector.vue'
import { tr } from './coachTextos'
import { textoSeguro } from '@/utils/erroresApi';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { emitirNotificacion } from '@/utils/notificacionesBus';
// Pestaña "Plan" del seguimiento de un socio: plan activo con su adherencia, asignar uno nuevo
// (desde una rutina guardada o hecho a medida), editarlo, pausarlo/finalizarlo y ver el historial.
import { computed, onMounted, reactive, ref } from 'vue'
import CoachPlanEditor from './CoachPlanEditor.vue'
import CoachPlanVista from './CoachPlanVista.vue'
import { borradorDesde, borradorVacio, coachApi, coachSesion, errorPlan, fechaCorta, limpiarBorrador, plural, type Plan, type PlanBorrador } from './coachApi'

const props = defineProps<{ clienteId: number; nombre: string; inicial?: PlanBorrador | null }>()
const emit = defineEmits<{ cambio: []; entrenar: [] }>()

const planes = ref<Plan[]>([])
const plantillas = ref<Plan[]>([])
const disponible = ref(true)
const cargando = ref(true)
const error = ref('')
const ocupado = ref(false)
const expandido = ref<number | null>(null)
const dialogoConfirm = ref<{ titulo: string; mensaje: string; textoBoton: string; peligro?: boolean; accion: () => Promise<void> } | null>(null)

const abrirConfirm = (titulo: string, mensaje: string, textoBoton: string, accion: () => Promise<void>, peligro = false) => {
  dialogoConfirm.value = { titulo, mensaje, textoBoton, peligro, accion }
}
const ejecutarConfirm = async () => {
  const d = dialogoConfirm.value
  if (!d || ocupado.value) return
  await d.accion()
  dialogoConfirm.value = null
}

const activo = computed(() => planes.value.find((p) => p.estado === 'activo') || null)
const historial = computed(() => planes.value.filter((p) => p !== activo.value))

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const [d, t] = await Promise.all([
      coachApi<{ disponible: boolean; planes: Plan[] }>(`/clientes/${props.clienteId}/planes`),
      coachApi<{ plantillas: Plan[] }>('/plantillas').catch(() => ({ plantillas: [] as Plan[] })),
    ])
    disponible.value = d.disponible
    planes.value = d.planes
    plantillas.value = t.plantillas
    if (!asignacion.plantilla && plantillas.value[0]) asignacion.plantilla = plantillas.value[0].id
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar el plan del socio.'))}
  finally { cargando.value = false }
}
onMounted(async () => {
  await cargar()
  // Semana que armó el socio, convertida en plan: abre el editor para revisarla antes de asignar.
  if (props.inicial && disponible.value) Object.assign(editor, { abierto: true, plan: null, borrador: JSON.parse(JSON.stringify(props.inicial)), guardarPlantilla: false, error: '' })
})

const tras = async (mensaje: string) => { emitirNotificacion(mensaje, 'success'); await cargar(); emit('cambio') }

/* Asignar desde rutina guardada */
const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })
const asignacion = reactive({ plantilla: 0 as number, fecha: hoyIso })
const plantillaSel = computed(() => plantillas.value.find((p) => p.id === asignacion.plantilla) || null)
const ejecutarAsignarPlantilla = async () => {
  if (!asignacion.plantilla || ocupado.value) return
  ocupado.value = true
  error.value = ''
  try {
    const r = await coachApi<{ message: string }>(`/clientes/${props.clienteId}/planes`, { method: 'POST', body: { plantilla_id: asignacion.plantilla, fecha_inicio: asignacion.fecha || null } })
    await tras(r.message)
  } catch (e) { error.value = errorPlan(e, tr('No se pudo asignar el plan.')); emitirNotificacion(error.value, 'error') }
  finally { ocupado.value = false }
}
const asignarPlantilla = () => {
  if (!asignacion.plantilla || ocupado.value) return
  if (activo.value) {
    abrirConfirm(tr('Reemplazar plan activo'), tr('{0} ya tiene el plan "{1}". ¿Reemplazarlo? Quedará en su historial.', props.nombre, activo.value.nombre), tr('Reemplazar plan'), ejecutarAsignarPlantilla)
    return
  }
  void ejecutarAsignarPlantilla()
}

/* Editor (plan a medida o edición del plan existente) */
const editor = reactive<{ abierto: boolean; plan: Plan | null; borrador: PlanBorrador; guardarPlantilla: boolean; avisar: boolean; error: string }>({
  abierto: false, plan: null, borrador: borradorVacio(), guardarPlantilla: false, avisar: coachSesion.prefs.avisar_al_editar, error: '',
})
const crearMedida = () => Object.assign(editor, { abierto: true, plan: null, borrador: borradorVacio(), guardarPlantilla: false, error: '' })
const editarPlan = (p: Plan) => Object.assign(editor, { abierto: true, plan: p, borrador: borradorDesde(p), avisar: coachSesion.prefs.avisar_al_editar, error: '' })
const ejecutarGuardarEditor = async () => {
  if (ocupado.value) return
  const cuerpo = limpiarBorrador(editor.borrador)
  ocupado.value = true
  editor.error = ''
  try {
    const r = editor.plan
      ? await coachApi<{ message: string }>(`/planes/${editor.plan.id}`, { method: 'PUT', body: { ...cuerpo, avisar: editor.avisar } })
      : await coachApi<{ message: string }>(`/clientes/${props.clienteId}/planes`, { method: 'POST', body: { ...cuerpo, guardar_como_plantilla: editor.guardarPlantilla } })
    editor.abierto = false
    await tras(r.message)
  } catch (e) { editor.error = errorPlan(e, tr('No se pudo guardar el plan.')); emitirNotificacion(editor.error, 'error') }
  finally { ocupado.value = false }
}
const guardarEditor = () => {
  if (ocupado.value) return
  const cuerpo = limpiarBorrador(editor.borrador)
  if (cuerpo.nombre.length < 3) { editor.error = tr('Ponle un nombre de al menos 3 letras.'); return }
  if (cuerpo.bloques.some((b) => !b.ejercicios.length)) { editor.error = tr('Cada día necesita al menos un ejercicio con nombre.'); return }
  if (!editor.plan && activo.value) {
    abrirConfirm(tr('Reemplazar plan activo'), tr('{0} ya tiene el plan "{1}". ¿Reemplazarlo? Quedará en su historial.', props.nombre, activo.value.nombre), tr('Reemplazar plan'), ejecutarGuardarEditor)
    return
  }
  void ejecutarGuardarEditor()
}

const cambiarEstado = (p: Plan, estado: Plan['estado']) => {
  if (ocupado.value) return
  const preguntas: Record<string, string> = { finalizado: tr('¿Finalizar "{0}"?', p.nombre), activo: tr('¿Reactivar "{0}"? El plan activo actual se finalizará.', p.nombre), pausado: tr('¿Poner en pausa "{0}"? El socio no podrá registrar sesiones.', p.nombre) }
  const botones: Record<string, string> = { finalizado: tr('Finalizar'), activo: tr('Reactivar'), pausado: tr('Pausar') }
  abrirConfirm(tr('Cambiar estado del plan'), preguntas[estado] || tr('¿Actualizar el plan?'), botones[estado] || tr('Confirmar'), async () => {
    ocupado.value = true
    try { const r = await coachApi<{ message: string }>(`/planes/${p.id}/estado`, { method: 'PATCH', body: { estado } }); await tras(r.message) }
    catch (e) { error.value = textoSeguro(e, tr('No se pudo actualizar.')); emitirNotificacion(error.value, 'error') }
    finally { ocupado.value = false }
  })
}
const eliminar = (p: Plan) => {
  if (ocupado.value) return
  abrirConfirm(tr('Eliminar plan'), tr('¿Eliminar "{0}" y sus sesiones registradas? No se puede deshacer.', p.nombre), tr('Eliminar plan'), async () => {
    ocupado.value = true
    try { const r = await coachApi<{ message: string }>(`/planes/${p.id}`, { method: 'DELETE' }); await tras(r.message) }
    catch (e) { error.value = textoSeguro(e, tr('No se pudo eliminar.')); emitirNotificacion(error.value, 'error') }
    finally { ocupado.value = false }
  }, true)
}
const estadoTexto: Record<string, string> = { activo: tr('Activo'), pausado: tr('En pausa'), finalizado: tr('Finalizado') }
</script>

<template>
  <div class="pc">
    <div v-if="error" class="c-error">{{ error }}</div>
    <div v-if="!disponible" class="c-error">{{ tr('Las rutinas aún no están disponibles en el servidor.') }}</div>

    <div v-if="cargando" class="c-grid"><div class="c-skel" style="height: 120px;"></div><div class="c-skel" style="height: 220px;"></div></div>

    <template v-else-if="disponible">
      <!-- Plan activo -->
      <div v-if="activo" class="c-card pc-active">
        <div class="c-card-head">
          <span class="c-ico ok"><svg class="i" viewBox="0 0 24 24"><path d="M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16" /></svg></span>
          <div>
            <h3>{{ activo.nombre }}</h3>
            <small>{{ tr('Asignado por') }} {{ activo.propio ? tr('ti') : activo.autor }} {{ tr('· desde') }} {{ fechaCorta(activo.fecha_inicio) }}</small>
          </div>
          <span class="c-tag ok"><span class="dot"></span>{{ tr('Activo') }}</span>
        </div>
        <CoachPlanVista :plan="activo" />
        <button type="button" class="c-btn primary block pc-entrenar" @click="emit('entrenar')">{{ tr('Entrenar esta rutina juntos') }}</button>
        <div v-if="activo.propio" class="pc-actions">
          <button type="button" class="c-btn sm" :disabled="ocupado" @click="editarPlan(activo)">{{ tr('Editar plan') }}</button>
          <button type="button" class="c-btn sm" :disabled="ocupado" @click="cambiarEstado(activo, 'pausado')">{{ tr('Pausar') }}</button>
          <button type="button" class="c-btn sm" :disabled="ocupado" @click="cambiarEstado(activo, 'finalizado')">{{ tr('Finalizar') }}</button>
          <button type="button" class="c-btn sm danger" :disabled="ocupado" @click="eliminar(activo)">{{ tr('Eliminar') }}</button>
        </div>
        <p v-else class="pc-note">{{ tr('Solo') }} {{ activo.autor }} {{ tr('puede modificar este plan. Puedes asignarle uno nuevo si lo acuerdan.') }}</p>
      </div>
      <div v-else class="c-card c-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16" /></svg>
        <strong>{{ nombre }} {{ tr('no tiene un plan activo') }}</strong>
        <span>{{ tr('Asígnale una de tus rutinas o crea una a su medida.') }}</span>
      </div>

      <!-- Asignar -->
      <div class="c-card">
        <div class="c-card-head">
          <span class="c-ico"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg></span>
          <div><h3>{{ activo ? tr('Asignar otro plan') : tr('Asignar plan') }}</h3><small>{{ tr('El socio recibe un aviso y lo ve en Entrenadores → Mi plan.') }}</small></div>
        </div>
        <div v-if="plantillas.length" class="pc-assign">
          <div class="c-label">{{ tr('Desde mis rutinas') }}
            <FfSelector v-model="asignacion.plantilla" :opciones="plantillas.map((p) => ({ valor: p.id, texto: `${p.nombre} · ${p.dias_por_semana} ${tr('días')}` }))" :etiqueta="tr('Desde mis rutinas')" />
          </div>
          <label class="c-label">{{ tr('Inicia') }}
            <input v-model="asignacion.fecha" class="c-input" type="date" />
          </label>
          <button type="button" class="c-btn primary" :disabled="ocupado || !asignacion.plantilla" @click="asignarPlantilla">{{ tr('Asignar') }}</button>
        </div>
        <p v-if="plantillaSel" class="pc-note">{{ plantillaSel.bloques.map((b) => b.nombre).join(' · ') }}</p>
        <p v-if="!plantillas.length" class="pc-note">{{ tr('Aún no tienes rutinas guardadas. Crea una en la sección Rutinas o arma una a medida aquí.') }}</p>
        <button type="button" class="c-btn soft block" style="margin-top: 10px;" :disabled="ocupado" @click="crearMedida">
          <svg class="i" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>{{ tr('Crear un plan a medida') }}
        </button>
      </div>

      <!-- Historial -->
      <div v-if="historial.length" class="c-card">
        <h3>{{ tr('Historial de planes') }}</h3>
        <div v-for="p in historial" :key="p.id" class="pc-hist">
          <div class="c-row">
            <div class="grow">
              <strong>{{ p.nombre }}</strong>
              <small>{{ p.propio ? tr('Tú') : p.autor }} · {{ fechaCorta(p.fecha_inicio) }}<template v-if="p.fecha_fin"> – {{ fechaCorta(p.fecha_fin) }}</template> · {{ plural(p.registros.length, 'sesión', 'sesiones') }}</small>
            </div>
            <span class="c-tag" :class="p.estado === 'pausado' ? 'warn' : ''">{{ estadoTexto[p.estado] }}</span>
            <button type="button" class="c-btn sm" @click="expandido = expandido === p.id ? null : p.id">{{ expandido === p.id ? tr('Ocultar') : tr('Ver') }}</button>
            <button v-if="p.propio" type="button" class="c-btn sm" :disabled="ocupado" @click="cambiarEstado(p, 'activo')">{{ tr('Reactivar') }}</button>
          </div>
          <div v-if="expandido === p.id" class="pc-hist-body"><CoachPlanVista :plan="p" compacto /></div>
        </div>
      </div>
    </template>

    <Teleport to="body"><Transition name="c-ov">
      <div v-if="editor.abierto" class="c-modal-wrap coach" @click.self="!ocupado && (editor.abierto = false)">
        <form class="c-modal" role="dialog" aria-modal="true" :aria-label="tr('Plan del socio')" @submit.prevent="guardarEditor">
          <div class="c-modal-head">
            <span class="c-ico"><svg class="i" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></span>
            <div><h2>{{ editor.plan ? tr('Editar plan') : tr('Plan a medida') }}</h2><small>{{ tr('Para') }} {{ nombre }}</small></div>
            <button type="button" class="c-x" :aria-label="tr('Cerrar')" @click="editor.abierto = false">×</button>
          </div>
          <div class="c-modal-body">
            <div v-if="editor.error" class="c-error">{{ editor.error }}</div>
            <CoachPlanEditor v-model="editor.borrador" />
          </div>
          <div class="c-modal-foot pc-foot">
            <label v-if="!editor.plan" class="c-switch"><input v-model="editor.guardarPlantilla" type="checkbox" /><i></i>{{ tr('Guardar también en mis rutinas') }}</label>
            <label v-else class="c-switch"><input v-model="editor.avisar" type="checkbox" /><i></i>{{ tr('Avisar al socio del cambio') }}</label>
            <button type="button" class="c-btn" :disabled="ocupado" @click="editor.abierto = false">{{ tr('Cancelar') }}</button>
            <button type="submit" class="c-btn primary" :disabled="ocupado"><span v-if="ocupado" class="c-spinner"></span>{{ editor.plan ? tr('Guardar cambios') : tr('Asignar plan') }}</button>
          </div>
        </form>
      </div>
    </Transition></Teleport>

    <FfDialogo
      v-if="dialogoConfirm"
      :titulo="dialogoConfirm.titulo"
      ancho="sm"
      :ocupado="ocupado"
      @cerrar="dialogoConfirm = null"
    >
      <p style="margin: 0;">{{ dialogoConfirm.mensaje }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="ocupado" @click="dialogoConfirm = null">{{ tr('Cancelar') }}</FfButton>
        <FfButton :variante="dialogoConfirm.peligro ? 'peligro' : 'primario'" :cargando="ocupado" :texto-cargando="tr('Aplicando…')" @click="ejecutarConfirm">{{ dialogoConfirm.textoBoton }}</FfButton>
      </template>
    </FfDialogo>
  </div>
</template>

<style scoped>
.pc { display: grid; gap: var(--c-sp-4); }
.pc-entrenar { margin-top: var(--c-sp-4); }
.pc-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--c-borde); }
.pc-actions .danger { margin-left: auto; }
.pc-note { margin: 8px 0 0; color: var(--c-texto-3); font-size: .82rem; }
.pc-assign { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) auto; gap: 10px; align-items: end; }
.pc-hist { border-top: 1px solid var(--c-borde); padding-top: 10px; margin-top: 10px; }
.pc-hist:first-of-type { border-top: 0; margin-top: 0; padding-top: 0; }
.pc-hist-body { padding: 8px 0 4px; }
.pc-foot .c-switch { margin-right: auto; }
@media (max-width: 640px) { .pc-assign { grid-template-columns: minmax(0, 1fr); } .pc-foot .c-switch { width: 100%; } }
</style>
