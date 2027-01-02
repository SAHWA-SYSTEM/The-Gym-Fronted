<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import FfEncabezado from '@/components/ui/FfEncabezado.vue'
import FfResumen, { type DatoResumen } from '@/components/ui/FfResumen.vue'
import FfSelector from '@/components/ui/FfSelector.vue'
import { tx } from '@/composables/useUiLang'
import { tr } from './coachTextos'
import { textoSeguro } from '@/utils/erroresApi';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { emitirNotificacion } from '@/utils/notificacionesBus';
// Avisos del entrenador a sus socios: a toda la sede, a socios elegidos o a los inscritos de una clase.
// Llegan como notificación en la app del socio y por Web Push si tiene un dispositivo activo.
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { coachApi, sociosDeSede, coachSesion, diaSemana, fechaCorta, mayusInicial, plural, region } from './coachApi'
import CoachIcono from './CoachIcono.vue'
import CoachVacio from './CoachVacio.vue'

interface Mensaje { id: number; titulo: string; mensaje: string; destino: string; destinatarios: number; fecha: string }
interface Socio { id: number; nombre: string; estatus: string }
interface ClaseOpcion { id: number; nombre: string; inicio: string; fecha: string }

const historial = ref<Mensaje[]>([])
const socios = ref<Socio[]>([])
const clases = ref<ClaseOpcion[]>([])
const error = ref('')
const enviando = ref(false)
const confirmarEnvio = ref(false)
const filtroSocio = ref('')
const form = reactive({ titulo: '', mensaje: '', destino: 'todos' as 'todos' | 'seleccion' | 'clase', clientes: [] as number[], clase: '' })

const cargando = ref(true)
const cargar = async () => {
  error.value = ''
  try {
    const [h, s, a] = await Promise.all([
      coachApi<{ mensajes: Mensaje[] }>('/mensajes'),
      sociosDeSede<Socio>(),
      coachApi<{ dias: Array<{ fecha: string; clases: Array<{ id: number; nombre: string; inicio: string }> }> }>('/agenda'),
    ])
    historial.value = h.mensajes
    socios.value = s
    clases.value = a.dias.flatMap((d) => d.clases.map((c) => ({ id: c.id, nombre: c.nombre, inicio: c.inicio, fecha: d.fecha })))
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar la información.'))}
  finally { cargando.value = false }
}
const route = useRoute()
onMounted(async () => {
  await cargar()
  // Desde Socios: "Enviar mensaje" llega con ?socio=ID y lo deja elegido (solo si es de esta sede).
  const id = Number(route.query.socio || 0)
  if (id > 0 && socios.value.some((x) => x.id === id)) { form.destino = 'seleccion'; form.clientes = [id] }
})

// Vista previa: mismo título que arma el servidor (título · nombre del entrenador).
const ahoraTel = new Date()
const horaTel = ahoraTel.toLocaleTimeString(region(), { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zonaActual() })
const fechaTel = mayusInicial(ahoraTel.toLocaleDateString(region(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: zonaActual() }))
const tituloPreview = computed(() => {
  const t = form.titulo.trim() || tr('Título del aviso')
  const n = coachSesion.nombre.trim().split(' ')[0]
  return n ? `${t} · ${n}` : t
})

const sociosFiltrados = computed(() => {
  const t = filtroSocio.value.trim().toLowerCase()
  return t ? socios.value.filter((s) => s.nombre.toLowerCase().includes(t)) : socios.value
})
const valido = computed(() => form.titulo.trim().length >= 3 && form.mensaje.trim().length >= 3
  && (form.destino !== 'seleccion' || form.clientes.length > 0) && (form.destino !== 'clase' || !!form.clase))

const destinoResumen = computed(() =>
  form.destino === 'todos' ? tr('toda la sede') : form.destino === 'clase' ? tr('los inscritos de la clase') : plural(form.clientes.length, 'socio')
)

const solicitarEnvio = () => {
  if (!valido.value || enviando.value) return
  confirmarEnvio.value = true
}

const enviar = async () => {
  if (!valido.value || enviando.value) return
  enviando.value = true
  error.value = ''
  try {
    const [actividad, fecha] = form.clase ? form.clase.split('|') : ['', '']
    const r = await coachApi<{ message: string }>('/mensajes', {
      method: 'POST',
      body: {
        titulo: form.titulo.trim(), mensaje: form.mensaje.trim(), destino: form.destino,
        ...(form.destino === 'seleccion' ? { clientes: form.clientes } : {}),
        ...(form.destino === 'clase' ? { actividad_id: Number(actividad), fecha } : {}),
      },
    })
    confirmarEnvio.value = false
    emitirNotificacion(r.message, 'success')
    Object.assign(form, { titulo: '', mensaje: '', clientes: [], clase: '' })
    historial.value = (await coachApi<{ mensajes: Mensaje[] }>('/mensajes')).mensajes
  } catch (e) {
    error.value = textoSeguro(e, tr('No se pudo enviar el aviso.'))
    emitirNotificacion(error.value, 'error')
  } finally { enviando.value = false }
}
const cifras = computed<DatoResumen[]>(() => {
  const l = historial.value
  const mes = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() }).slice(0, 7)
  const delMes = l.filter((m) => m.fecha?.slice(0, 7) === mes)
  return [
    { etiqueta: tx('Avisos este mes', 'Notices this month'), valor: delMes.length, nota: l.length >= 50 ? tx('Más de 50 en total', 'Over 50 in total') : tx(`${l.length} en total`, `${l.length} in total`), icono: 'M22 2 11 13M22 2l-7 20-4-9-9-4z' },
    { etiqueta: tx('Entregas este mes', 'Deliveries this month'), valor: delMes.reduce((s, m) => s + (m.destinatarios || 0), 0), nota: tx('Sumando cada socio avisado', 'Counting each member reached'), tono: 'ok', icono: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11' },
    { etiqueta: tx('Puedes escribir a', 'You can write to'), valor: socios.value.length, nota: tx('socios de tu sede', 'members at your branch'), tono: 'acento', icono: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8' },
    { etiqueta: tx('Último aviso', 'Last notice'), valor: l[0] ? fechaCorta(l[0].fecha) : '—', nota: l[0]?.titulo || tx('Todavía ninguno', 'None yet'), icono: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3.300 2' },
  ]
})
const plantillasAviso = [
  { t: tr('Cambio de horario'), m: tr('La clase de este sábado cambia de horario. Revisa la agenda en tu app.') },
  { t: tr('Recordatorio de hidratación'), m: tr('Recuerda traer tu botella de agua y toalla a cada sesión. ¡Nos vemos!') },
  { t: tr('Nueva rutina disponible'), m: tr('Ya está lista tu nueva rutina en Entrenadores → Mi plan. Cualquier duda, pregúntame.') },
  { t: tx('Te extrañamos', 'We miss you'), m: tx('Hace días que no te vemos. ¿Retomamos esta semana? Escríbeme y acomodamos tu rutina.', 'We haven’t seen you in a while. Ready to get back this week? Write to me and we’ll adjust your routine.') },
  { t: tx('Toca medirte', 'Time to measure'), m: tx('Ya toca actualizar tu peso y medidas. Búscame antes o después de entrenar.', 'It’s time to update your weight and measurements. Find me before or after training.') },
  { t: tx('Lugares disponibles', 'Spots available'), m: tx('Aún hay lugares en las clases de esta semana. Reserva el tuyo desde la app.', 'There are still spots in this week’s classes. Book yours in the app.') },
]
const reutilizar = (m: Mensaje) => { form.titulo = m.titulo; form.mensaje = m.mensaje; window.scrollTo({ top: 0, behavior: 'smooth' }) }
const usarPlantilla = (p: { t: string; m: string }) => { form.titulo = p.t; form.mensaje = p.m }
const destinoTexto: Record<string, string> = { todos: tr('Toda la sede'), seleccion: tr('Socios elegidos'), clase: tr('Inscritos a una clase') }
</script>

<template>
  <section>
    <FfEncabezado icono="correo" :ruta="tx('Comunicación', 'Communication')" :titulo="tx('Enviar', 'Send')" :acento="tx('avisos', 'notices')" :detalle="tr('Mensajes a tus socios. Les llegan en su app.')" />
    <div v-if="error" class="c-error">{{ error }}</div>

    <FfResumen :datos="cifras" :cargando="cargando" />

    <div class="av-layout">
      <form class="c-card c-form av-form" @submit.prevent="solicitarEnvio">
        <h2 class="av-tit">{{ tr('¿A quién?') }}</h2>
        <div class="av-dest" role="radiogroup" :aria-label="tr('Destinatarios')">
          <label v-for="(l, k) in destinoTexto" :key="k" class="av-opt" :class="{ on: form.destino === k }">
            <input v-model="form.destino" type="radio" :value="k" />
            <strong>{{ l }}</strong>
            <small>{{ k === 'todos' ? plural(socios.length, 'socio') : k === 'clase' ? plural(clases.length, 'clase próxima', 'clases próximas') : plural(form.clientes.length, 'elegido') }}</small>
          </label>
        </div>
        <div v-if="form.destino === 'clase'" class="c-label">{{ tr('Clase') }}
          <FfSelector v-model="form.clase" :opciones="[{ valor: '', texto: tr('Elige una clase') }, ...clases.map((c) => ({ valor: `${c.id}|${c.fecha}`, texto: `${diaSemana(c.fecha)} · ${c.inicio} · ${c.nombre}` }))]" :etiqueta="tr('Clase')" />
        </div>
        <div v-if="form.destino === 'seleccion'" class="c-label" data-fito="persona" :data-etiqueta="tr('Socios')">
          {{ tr('Socios (') }}{{ form.clientes.length }} {{ tr('elegidos)') }}
          <label class="c-search"><CoachIcono d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3" :tam="18" />
            <input v-model="filtroSocio" class="c-input" type="search" :placeholder="tr('Filtrar socios')" :aria-label="tr('Filtrar socios')" /></label>
          <div class="av-list">
            <label v-for="s in sociosFiltrados" :key="s.id" class="av-item" :class="{ on: form.clientes.includes(s.id) }">
              <input v-model="form.clientes" type="checkbox" :value="s.id" /> <span>{{ s.nombre }}</span> <small>{{ tr(s.estatus) }}</small>
            </label>
            <p v-if="!sociosFiltrados.length" class="av-nada">{{ tr('Sin resultados.') }}</p>
          </div>
        </div>

        <h2 class="av-tit">{{ tr('Mensaje') }}</h2>
        <div class="c-chips" :aria-label="tr('Plantillas rápidas')">
          <button v-for="p in plantillasAviso" :key="p.t" type="button" class="c-chip" @click="usarPlantilla(p)">{{ p.t }}</button>
        </div>
        <label class="c-label">{{ tr('Título') }}
          <input v-model="form.titulo" class="c-input" maxlength="120" :placeholder="tr('Ej. Cambio de horario del sábado')" />
        </label>
        <label class="c-label">{{ tr('Mensaje') }} <small class="av-count" :class="{ pend: form.mensaje.length > 900 }">{{ form.mensaje.length }}/1000</small>
          <textarea v-model="form.mensaje" class="c-textarea" maxlength="1000" :placeholder="tr('Escribe el aviso…')" />
        </label>
        <div class="av-submit">
          <small>{{ tr('Se enviará a') }} <b>{{ destinoResumen }}</b></small>
          <button type="submit" class="c-btn primary" :disabled="!valido || enviando"><span v-if="enviando" class="c-spinner"></span>{{ enviando ? tr('Enviando…') : tr('Enviar aviso') }}</button>
        </div>
      </form>

      <!-- Vista previa en vivo: así le llega al socio en la pantalla de bloqueo -->
      <aside class="av-tel-col" :aria-label="tr('Vista previa de la notificación')">
        <span class="av-tel-label">{{ tr('Vista previa en el teléfono') }}</span>
        <div class="av-tel" aria-hidden="true">
          <div class="av-tel-isla"></div>
          <div class="av-tel-hora">{{ horaTel }}</div>
          <div class="av-tel-fecha">{{ fechaTel }}</div>
          <Transition name="av-noti" mode="out-in">
            <div :key="form.titulo ? 1 : 0" class="av-noti" :class="{ vacia: !form.titulo && !form.mensaje }">
              <div class="av-noti-top"><span class="av-noti-app">FF</span><span>SAHWA</span><span class="av-noti-t">{{ tr('ahora') }}</span></div>
              <strong>{{ tituloPreview }}</strong>
              <p>{{ form.mensaje.trim() || tr('Aquí aparecerá tu mensaje mientras lo escribes.') }}</p>
            </div>
          </Transition>
        </div>
        <p class="av-tel-nota">{{ tr('Le llega en la app y como notificación del teléfono si el socio la activó.') }}</p>
      </aside>
    </div>

    <section class="c-card av-history" aria-labelledby="av-env-t">
      <header class="av-hist-head"><h2 id="av-env-t">{{ tr('Enviados') }}</h2><small>{{ plural(historial.length, 'aviso') }}</small></header>
      <CoachVacio v-if="!historial.length" ilustracion="calendario" :titulo="tr('Todavía no envías avisos')" :texto="tr('Escribe un mensaje para toda la sede, los inscritos de una clase o solo algunos socios.')" />
      <div v-else class="av-hist-grid c-escalonado">
        <article v-for="(m, i) in historial" :key="m.id" class="av-sent" :style="{ '--i': i }">
          <div class="av-sent-head"><strong>{{ m.titulo }}</strong><span class="av-sent-f">{{ fechaCorta(m.fecha) }}</span></div>
          <p>{{ m.mensaje }}</p>
          <footer><small>{{ destinoTexto[m.destino] || m.destino }} · {{ plural(m.destinatarios, 'socio') }}</small><button type="button" class="c-btn sm ghost" @click="reutilizar(m)">{{ tr('Usar de nuevo') }}</button></footer>
        </article>
      </div>
    </section>

    <FfDialogo
      v-if="confirmarEnvio"
      :titulo="tr('Confirmar envío de aviso')"
      :subtitulo="tr('Se enviará a {0}', destinoResumen)"
      ancho="sm"
      :ocupado="enviando"
      @cerrar="confirmarEnvio = false"
    >
      <p style="margin: 0;">{{ tr('¿Enviar el aviso «') }}{{ form.titulo.trim() }}» a {{ destinoResumen }}?</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="enviando" @click="confirmarEnvio = false">{{ tr('Cancelar') }}</FfButton>
        <FfButton :cargando="enviando" :texto-cargando="tr('Enviando…')" @click="enviar">{{ tr('Enviar aviso') }}</FfButton>
      </template>
    </FfDialogo>
  </section>
</template>

<style scoped>
.av-layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: var(--c-gap); align-items: start; margin-bottom: var(--c-gap); }
.av-form { gap: var(--c-sp-4); }
.av-tit { margin: 0 !important; }
.av-tit:not(:first-child) { padding-top: var(--c-sp-4); border-top: 1px solid var(--c-borde); }
.av-dest { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--c-sp-2); }
.av-opt { position: relative; display: grid; gap: 2px; padding: var(--c-sp-3) var(--c-sp-4); border: 1px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s3); cursor: pointer; transition: transform var(--c-dur-1) var(--c-ease-press); }
.av-opt:active { transform: scale(.98); }
.av-opt.on { border-color: var(--c-acento); box-shadow: inset 0 0 0 1px var(--c-acento); }
.av-opt input { position: absolute; opacity: 0; pointer-events: none; }
.av-opt strong { color: var(--c-titulo); font-size: var(--c-fs-md); }
.av-opt small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.av-opt:has(input:focus-visible) { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.av-list { max-height: 220px; overflow-y: auto; display: grid; gap: 2px; padding: var(--c-sp-1); border: 1px solid var(--c-borde); border-radius: var(--c-r-sm); }
.av-item { display: flex; align-items: center; gap: var(--c-sp-3); min-height: 44px; padding: 8px 12px; border-radius: 8px; color: var(--c-texto-2); font-weight: 500; cursor: pointer; }
.av-item.on { background: var(--c-s3); color: var(--c-titulo); }
.av-item input { accent-color: var(--c-acento); }
.av-item small { margin-left: auto; color: var(--c-texto-3); }
.av-nada { margin: 0; padding: 10px; color: var(--c-texto-3); }
.av-count { float: right; color: var(--c-texto-3); font-weight: 500; }
.av-count.pend { color: var(--c-pend); }
.av-submit { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--c-sp-3); padding-top: var(--c-sp-3); border-top: 1px solid var(--c-borde); }
.av-submit small { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.av-submit b { color: var(--c-titulo); }
.av-submit .c-btn { min-width: 160px; min-height: 46px; }

/* Teléfono */
.av-tel-col { position: sticky; top: calc(var(--sh-bar-h, 68px) + 18px); display: grid; justify-items: center; gap: var(--c-sp-3); }
.av-tel-label { justify-self: start; color: var(--c-texto-3); font-size: var(--c-fs-sm); font-weight: 600; text-transform: none; letter-spacing: 0; }
.av-tel { position: relative; width: 100%; max-width: 320px; aspect-ratio: 9 / 17; padding: 56px 14px 20px; border: 8px solid var(--c-s3); border-radius: 44px; background: color-mix(in srgb, var(--c-acento) 7%, var(--c-fondo)); box-shadow: var(--c-sh-3); overflow: hidden; }
.av-tel-isla { position: absolute; top: 12px; left: 50%; width: 92px; height: 24px; border-radius: 999px; background: #000; transform: translateX(-50%); }
.av-tel-hora { color: var(--c-titulo); font: 600 3.6rem/1 var(--c-font-texto); text-align: center; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.av-tel-fecha { margin: 6px 0 28px; color: var(--c-texto-2); font-size: var(--c-fs-sm); text-align: center; }
.av-noti { padding: 12px 14px; border-radius: 20px; background: color-mix(in srgb, var(--c-titulo) 12%, var(--c-s1)); box-shadow: var(--c-sh-2); }
.av-noti.vacia { opacity: .6; }
.av-noti-top { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; color: var(--c-texto-3); font-size: .66rem; font-weight: 700; letter-spacing: .04em; }
.av-noti-app { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 6px; background: var(--c-accion); color: var(--c-on-accion); font-size: .55rem; font-weight: 800; letter-spacing: 0; }
.av-noti-t { margin-left: auto; font-weight: 500; letter-spacing: 0; }
.av-noti strong { display: block; color: var(--c-titulo); font-size: .86rem; line-height: 1.25; overflow-wrap: anywhere; }
.av-noti p { margin: 3px 0 0; color: var(--c-texto-2); font-size: .8rem; line-height: 1.35; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 5; line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; }
.av-tel-nota { max-width: 300px; margin: 0; color: var(--c-texto-3); font-size: var(--c-fs-sm); text-align: center; }
.av-noti-enter-active, .av-noti-leave-active { transition: transform var(--c-dur-2) var(--c-ease), opacity var(--c-dur-2); }
.av-noti-enter-from { opacity: 0; transform: translate3d(0, -14px, 0) scale(.96); }
.av-noti-leave-to { opacity: 0; transform: scale(.98); }

/* Historial */
.av-hist-head { display: flex; align-items: baseline; gap: var(--c-sp-3); margin-bottom: var(--c-sp-4); }
.av-hist-head h2 { margin: 0 !important; }
.av-hist-head small { color: var(--c-texto-3); }
.av-hist-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: var(--c-sp-3); }
.av-sent { display: grid; gap: var(--c-sp-2); align-content: start; padding: var(--c-sp-4); border-radius: var(--c-r-md); background: var(--c-s3); }
.av-sent-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--c-sp-3); }
.av-sent-head strong { color: var(--c-titulo); overflow-wrap: anywhere; }
.av-sent-f { flex: none; color: var(--c-texto-3); font-size: var(--c-fs-xs); font-variant-numeric: tabular-nums; }
.av-sent p { margin: 0; color: var(--c-texto); font-size: var(--c-fs-sm); white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.av-sent footer { display: flex; align-items: center; justify-content: space-between; gap: var(--c-sp-2); }
.av-sent small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }

@media (max-width: 960px) {
  .av-layout { grid-template-columns: minmax(0, 1fr); }
  .av-tel-col { position: static; }
  .av-tel { max-width: 280px; }
}
@media (max-width: 560px) { .av-dest { grid-template-columns: minmax(0, 1fr); } .av-submit .c-btn { width: 100%; } }
@media (prefers-reduced-motion: reduce) { .av-noti-enter-active, .av-noti-leave-active { transition: none; } }
</style>
