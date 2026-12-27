<script setup lang="ts">
import { tr } from './coachTextos'
// Panel de notificaciones del entrenador: mismas partes que el del gimnasio (pestañas con conteo, grupos por fecha,
// selección múltiple y preferencias) con los datos de /api/coach/notificaciones, que llegan desde useCoachShell.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { CoachNotificacion, TipoNotificacion } from '@/composables/gym/useCoachShell'
import CoachIcono from './CoachIcono.vue'
import CoachVacio from './CoachVacio.vue'
import { coachSesion, fechaCorta } from './coachApi'
import { useWebPush } from '@/composables/useWebPush'
import { AVISOS_PUSH } from '@/config/funciones'
import { uiLang } from '@/composables/useUiLang'
import { getGymToken } from '@/utils/gymSession'

const ICON = {
  x: 'M18 6 6 18M6 6l12 12',
  volver: 'M19 12H5M12 19l-7-7 7-7',
  campana: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  puntos: 'M12 5h.01M12 12h.01M12 19h.01',
  check: 'M20 6 9 17l-5-5',
  mensaje: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  ajustes: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M16 4v4M8 10v4M14 16v4',
  quitar: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
}
const TIPOS: Record<TipoNotificacion, { icono: string; tono: string; nombre: string; ayuda: string }> = {
  aviso: { icono: ICON.campana, tono: 'acento', nombre: tr('Reservas y cambios'), ayuda: tr('Cuando reservan, cancelan o cambia una de tus clases.') },
  clase: { icono: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', tono: 'acento', nombre: tr('Mis clases del día'), ayuda: tr('Las clases y eventos que das hoy.') },
  tarea: { icono: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11', tono: 'pend', nombre: tr('Pendientes'), ayuda: tr('Tus pendientes de hoy y los atrasados.') },
  sesion: { icono: 'M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16', tono: 'ok', nombre: tr('Sesiones de mis socios'), ayuda: tr('Cuando un socio registra una sesión de tu plan.') },
  plan: { icono: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3h6v4H9zM9 12h6M9 16h4', tono: 'acento', nombre: tr('Planes por terminar'), ayuda: tr('Siete días antes de que acabe un plan.') },
  membresia: { icono: 'M3 6h18v12H3zM3 10h18M7 15h4', tono: 'pend', nombre: tr('Membresías por vencer'), ayuda: tr('Socios de la sede que vencen en siete días.') },
  ausencia: { icono: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', tono: 'off', nombre: tr('Socios sin venir'), ayuda: tr('Según los días que elegiste en Configuración.') },
  cumple: { icono: 'M4 21h16v-8H4zM4 16c2 1.5 4 1.5 5.300 0 1.600 1.500 3.700 1.500 5.400 0 1.300 1.500 3.300 1.500 5.300 0M12 13V9M12 6V4', tono: 'ok', nombre: tr('Cumpleaños'), ayuda: tr('El día del cumpleaños de un socio.') },
}

const props = defineProps<{ isOpen: boolean; notifications: CoachNotificacion[]; hoy: string; silenciados: TipoNotificacion[]; ocultas: number; error: boolean }>()
const emit = defineEmits<{ close: []; recargar: []; restaurar: []; silenciar: [tipo: TipoNotificacion]; 'mark-read': [ids: string[]]; 'toggle-read': [id: string]; 'delete-notifications': [ids: string[]] }>()
const router = useRouter()

type Filtro = 'todas' | 'pendientes' | 'leidas'
// Notificaciones de este teléfono o computadora, aunque la app esté cerrada.
const push = useWebPush({ scope: 'gym', coach: true, getToken: getGymToken, getSedeId: () => coachSesion.sedeId, getLang: () => uiLang.value })
const cambiarPush = async (e: Event) => {
  const casilla = e.target as HTMLInputElement
  await push.setEnabled(casilla.checked)
  casilla.checked = push.enabled.value // si el permiso se negó, la casilla vuelve a como estaba
}
const vista = ref<'lista' | 'preferencias'>('lista')
watch(vista, (v) => { if (v === 'preferencias') void push.checkStatus() })
const filtro = ref<Filtro>('todas')
const seleccionando = ref(false)
const seleccion = ref<string[]>([])
const menu = ref('')
const panel = ref<HTMLElement | null>(null)

const sinLeer = computed(() => props.notifications.filter((n) => !n.read))
const pestanas = computed(() => [
  { k: 'todas' as Filtro, l: tr('Todas'), n: props.notifications.length },
  { k: 'pendientes' as Filtro, l: tr('No leídas'), n: sinLeer.value.length },
  { k: 'leidas' as Filtro, l: tr('Leídas'), n: props.notifications.length - sinLeer.value.length },
])
const visibles = computed(() => props.notifications.filter((n) => filtro.value === 'todas' || (filtro.value === 'leidas' ? n.read : !n.read)))
const diasDesde = (f: string) => Math.round((new Date(`${props.hoy}T12:00:00`).getTime() - new Date(`${f}T12:00:00`).getTime()) / 86_400_000)
const grupos = computed(() => {
  const g = [{ k: 'hoy', l: tr('Hoy') }, { k: 'ayer', l: tr('Ayer') }, { k: 'semana', l: tr('Últimos 7 días') }, { k: 'antes', l: tr('Anteriores') }]
    .map((x) => ({ ...x, lista: [] as CoachNotificacion[] }))
  for (const n of visibles.value) {
    const d = diasDesde(n.fecha)
    g[d <= 0 ? 0 : d === 1 ? 1 : d < 7 ? 2 : 3]!.lista.push(n)
  }
  return g.filter((x) => x.lista.length)
})
const cuando = (f: string) => { const d = diasDesde(f); return d <= 0 ? tr('Hoy') : d === 1 ? tr('Ayer') : fechaCorta(f) }

const abrir = (n: CoachNotificacion) => {
  if (seleccionando.value) { marcar(n.id); return }
  emit('mark-read', [n.id])
  emit('close')
  void router.push(n.to)
}
const marcar = (id: string) => { seleccion.value = seleccion.value.includes(id) ? seleccion.value.filter((x) => x !== id) : [...seleccion.value, id] }
const salirSeleccion = () => { seleccionando.value = false; seleccion.value = [] }
const todasMarcadas = computed(() => visibles.value.length > 0 && visibles.value.every((n) => seleccion.value.includes(n.id)))
const marcarTodas = () => { seleccion.value = todasMarcadas.value ? [] : visibles.value.map((n) => n.id) }
const aplicar = (accion: 'leer' | 'quitar') => {
  if (accion === 'leer') emit('mark-read', seleccion.value)
  else emit('delete-notifications', seleccion.value)
  salirSeleccion()
}
const escribir = (n: CoachNotificacion) => {
  emit('mark-read', [n.id]); emit('close')
  void router.push({ name: 'GYM_COACH-avisos', query: { socio: String(n.clienteId) } })
}

watch(() => props.isOpen, (abierto) => {
  if (!abierto) return
  vista.value = 'lista'; menu.value = ''; salirSeleccion()
  emit('recargar')
  void nextTick(() => panel.value?.focus())
})
const onTecla = (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || !props.isOpen) return
  if (menu.value) menu.value = ''
  else if (seleccionando.value) salirSeleccion()
  else if (vista.value === 'preferencias') vista.value = 'lista'
  else emit('close')
}
onMounted(() => window.addEventListener('keydown', onTecla))
onUnmounted(() => window.removeEventListener('keydown', onTecla))
</script>

<template>
  <Teleport to="body">
    <Transition name="cn">
      <div v-if="isOpen" class="coach cn-capa" @click.self="emit('close')">
        <section ref="panel" class="cn-panel" role="dialog" aria-modal="true" aria-labelledby="cn-titulo" tabindex="-1" @click="menu = ''">
          <header class="cn-head">
            <button v-if="vista === 'preferencias'" type="button" class="cn-redondo" :aria-label="tr('Volver a las notificaciones')" @click="vista = 'lista'"><CoachIcono :d="ICON.volver" :tam="18" /></button>
            <span v-else class="cn-campana"><CoachIcono :d="ICON.campana" :tam="20" /></span>
            <div>
              <h2 id="cn-titulo">{{ vista === 'lista' ? tr('Notificaciones') : tr('Preferencias') }}</h2>
              <p v-if="vista === 'lista'">{{ sinLeer.length ? tr('{0} sin leer', sinLeer.length) : tr('Todo al día') }}</p>
              <p v-else>{{ tr('Elige de qué quieres enterarte') }}</p>
            </div>
            <button type="button" class="cn-redondo" :aria-label="tr('Cerrar notificaciones')" @click="emit('close')"><CoachIcono :d="ICON.x" :tam="18" /></button>
          </header>

          <template v-if="vista === 'lista'">
            <div class="cn-pestanas" role="tablist" :aria-label="tr('Filtrar notificaciones')">
              <button v-for="p in pestanas" :key="p.k" type="button" role="tab" :aria-selected="filtro === p.k" :class="{ on: filtro === p.k }" @click="filtro = p.k; seleccion = []">{{ p.l }}<span>{{ p.n }}</span></button>
            </div>

            <div v-if="seleccionando" class="cn-barra">
              <label class="c-check"><input type="checkbox" :checked="todasMarcadas" @change="marcarTodas" />{{ seleccion.length ? `${seleccion.length} elegidas` : tr('Elegir todas') }}</label>
              <button type="button" class="cn-link" :disabled="!seleccion.length" @click="aplicar('leer')">{{ tr('Marcar leídas') }}</button>
              <button type="button" class="cn-link is-quitar" :disabled="!seleccion.length" @click="aplicar('quitar')">{{ tr('Quitar') }}</button>
            </div>
            <div v-else-if="sinLeer.length" class="cn-barra fin">
              <button type="button" class="cn-link" @click="emit('mark-read', sinLeer.map((n) => n.id))">{{ tr('Marcar todas como leídas') }}</button>
            </div>

            <div class="cn-scroll">
              <p v-if="error" class="c-error">{{ tr('No pudimos actualizar tus notificaciones.') }} <button type="button" class="c-btn sm" @click="emit('recargar')">{{ tr('Reintentar') }}</button></p>
              <section v-for="g in grupos" :key="g.k" class="cn-grupo" :aria-label="g.l">
                <h3>{{ g.l }}<span>{{ g.lista.length }}</span></h3>
                <ul>
                  <li v-for="n in g.lista" :key="n.id" class="cn-item" :class="[`t-${TIPOS[n.tipo].tono}`, { nueva: !n.read, elegida: seleccion.includes(n.id) }]">
                    <input v-if="seleccionando" type="checkbox" class="cn-marca" :checked="seleccion.includes(n.id)" :aria-label="n.title" @change="marcar(n.id)" />
                    <button type="button" class="cn-main" @click.stop="abrir(n)">
                      <span class="cn-ico"><CoachIcono :d="TIPOS[n.tipo].icono" :tam="20" /></span>
                      <span class="cn-txt">
                        <strong>{{ n.title }}</strong>
                        <span>{{ n.message }}</span>
                        <small><i>{{ n.etiqueta }}</i>{{ cuando(n.fecha) }}</small>
                      </span>
                    </button>
                    <div v-if="!seleccionando" class="cn-mas">
                      <button type="button" class="cn-puntos" :aria-label="tr('Opciones de {0}', n.title)" :aria-expanded="menu === n.id" @click.stop="menu = menu === n.id ? '' : n.id"><CoachIcono :d="ICON.puntos" :tam="18" /></button>
                      <div v-if="menu === n.id" class="cn-menu" role="menu">
                        <button type="button" role="menuitem" @click="emit('toggle-read', n.id)"><CoachIcono :d="ICON.check" :tam="16" />{{ n.read ? tr('Marcar como no leída') : tr('Marcar como leída') }}</button>
                        <button v-if="n.clienteId" type="button" role="menuitem" @click="escribir(n)"><CoachIcono :d="ICON.mensaje" :tam="16" />{{ tr('Enviar mensaje') }}</button>
                        <button type="button" role="menuitem" class="is-quitar" @click="emit('delete-notifications', [n.id])"><CoachIcono :d="ICON.quitar" :tam="16" />{{ tr('Quitar') }}</button>
                      </div>
                    </div>
                  </li>
                </ul>
              </section>
              <CoachVacio v-if="!grupos.length && !error" ilustracion="todo-bien" :titulo="filtro === 'leidas' ? tr('Aún no lees ninguna') : tr('Todo al día')"
                :texto="filtro === 'leidas' ? tr('Las que abras quedarán aquí.') : tr('Aquí verás tus clases, pendientes y lo que pasa con tus socios.')" />
            </div>

            <footer class="cn-pie">
              <button type="button" class="c-btn" :disabled="!notifications.length" @click="seleccionando ? salirSeleccion() : (seleccionando = true)">{{ seleccionando ? tr('Terminar') : tr('Administrar') }}</button>
              <button type="button" class="c-btn" @click="vista = 'preferencias'"><CoachIcono :d="ICON.ajustes" :tam="18" />{{ tr('Preferencias') }}</button>
            </footer>
          </template>

          <template v-else>
            <div class="cn-scroll cn-prefs">
              <label v-if="AVISOS_PUSH" class="cn-pref">
                <span class="cn-ico t-acento"><CoachIcono :d="ICON.campana" :tam="20" /></span>
                <span><strong>{{ tr('Avisarme en este dispositivo') }}</strong><small>{{ push.statusMessage.value || tr('Reservas de tus clases, sesiones de tus socios y el resumen de Fito, aunque la app esté cerrada.') }}</small></span>
                <span class="c-switch"><input type="checkbox" :checked="push.enabled.value" :disabled="push.busy.value" @change="cambiarPush" /><i></i></span>
              </label>
              <label v-for="(t, k) in TIPOS" :key="k" class="cn-pref">
                <span class="cn-ico" :class="`t-${t.tono}`"><CoachIcono :d="t.icono" :tam="20" /></span>
                <span><strong>{{ t.nombre }}</strong><small>{{ t.ayuda }}</small></span>
                <span class="c-switch"><input type="checkbox" :checked="!silenciados.includes(k)" @change="emit('silenciar', k)" /><i></i></span>
              </label>
              <p class="cn-nota">{{ tr('Se guarda en este dispositivo para la sede que estás viendo.') }}</p>
              <button v-if="ocultas" type="button" class="c-btn" @click="emit('restaurar'); vista = 'lista'">{{ tr('Recuperar las que quité') }}</button>
            </div>
          </template>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.coach.cn-capa { position: fixed; inset: 0; z-index: var(--ff-z-panel); min-height: 0; background: color-mix(in srgb, #000 40%, transparent); }
.cn-panel { position: absolute; top: 70px; right: 18px; display: flex; flex-direction: column; width: min(460px, calc(100vw - 28px)); height: min(720px, calc(100dvh - 88px)); overflow: hidden; border: 1px solid var(--c-borde-fuerte); border-radius: var(--c-r-lg); background: var(--c-s1); box-shadow: var(--c-sh-3); outline: none; }
.cn-head { display: flex; align-items: center; gap: var(--c-sp-3); padding: 18px 18px 14px; }
.cn-head > div { flex: 1; min-width: 0; }
.cn-head h2 { margin: 0; color: var(--c-titulo); font: 600 1.35rem/1.15 var(--c-font-titulo); letter-spacing: 0; text-transform: none; }
.cn-head p { margin: 3px 0 0; color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.cn-campana { display: grid; place-items: center; width: 44px; height: 44px; flex: none; border-radius: 50%; background: color-mix(in srgb, var(--c-acento) 15%, transparent); color: var(--c-acento); }
.cn-redondo { display: grid; place-items: center; width: 44px; height: 44px; flex: none; border: 0; border-radius: 50%; background: var(--c-s3); color: var(--c-titulo); cursor: pointer; }
.cn-redondo:hover { color: var(--c-acento); }

.cn-pestanas { display: flex; gap: 4px; margin: 0 18px; padding: 4px; border-radius: var(--c-r-md); background: var(--c-s3); }
.cn-pestanas button { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 40px; padding: 0 6px; border: 0; border-radius: var(--c-r-sm); background: transparent; color: var(--c-texto-2); font: 600 var(--c-fs-sm)/1 var(--c-font-texto); cursor: pointer; }
.cn-pestanas button.on { background: var(--c-s1); color: var(--c-titulo); }
.cn-pestanas span { min-width: 22px; padding: 4px 6px; border-radius: 99px; background: var(--c-borde); font-size: .7rem; font-variant-numeric: tabular-nums; }
.cn-pestanas .on span { background: color-mix(in srgb, var(--c-acento) 20%, transparent); color: var(--c-acento); }

.cn-barra { display: flex; align-items: center; gap: var(--c-sp-4); min-height: 44px; padding: 6px 18px 0; }
.cn-barra.fin { justify-content: flex-end; }
.cn-barra .c-check { margin-right: auto; }
.cn-link { min-height: 36px; padding: 0; border: 0; background: none; color: var(--c-acento); font: 600 var(--c-fs-sm)/1.2 var(--c-font-texto); cursor: pointer; }
.cn-link:hover:not(:disabled) { text-decoration: underline; }
.cn-link:disabled { opacity: .45; cursor: default; }
.is-quitar { color: var(--c-off) !important; }

.cn-scroll { flex: 1; min-height: 0; padding: 4px 12px 16px; overflow-y: auto; overscroll-behavior: contain; }
.cn-grupo h3 { position: sticky; top: -4px; z-index: 1; display: flex; align-items: center; gap: 8px; margin: 0; padding: 12px 6px 8px; background: var(--c-s1); color: var(--c-texto-2); font: 600 var(--c-fs-sm)/1.2 var(--c-font-texto); letter-spacing: 0; text-transform: none; }
.cn-grupo h3 span { color: var(--c-texto-3); font-weight: 500; }
.cn-grupo ul { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.t-acento { --tono: var(--c-acento); } .t-ok { --tono: var(--c-ok); } .t-pend { --tono: var(--c-pend); } .t-off { --tono: var(--c-off); }
.cn-item { position: relative; display: flex; align-items: flex-start; border-radius: var(--c-r-md); }
.cn-item.nueva { background: color-mix(in srgb, var(--tono) 9%, var(--c-s1)); }
.cn-item.elegida { background: var(--c-s3); }
.cn-marca { width: 20px; height: 20px; margin: 24px 0 0 10px; flex: none; accent-color: var(--c-acento); }
.cn-main { flex: 1; min-width: 0; display: flex; align-items: flex-start; gap: var(--c-sp-3); padding: 14px 4px 14px 12px; border: 0; border-radius: inherit; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
@media (hover: hover) { .cn-item:hover { background: var(--c-s3); } }
.cn-ico { display: grid; place-items: center; width: 42px; height: 42px; flex: none; border-radius: 50%; background: color-mix(in srgb, var(--tono) 15%, transparent); color: var(--tono); }
.cn-ico :deep(.c-icono), .cn-campana :deep(.c-icono) { color: currentColor; }
.cn-txt { display: grid; gap: 4px; min-width: 0; }
.cn-txt strong { color: var(--c-texto); font-size: var(--c-fs-md); font-weight: 500; line-height: 1.3; overflow-wrap: anywhere; }
.nueva .cn-txt strong { color: var(--c-titulo); font-weight: 650; }
.cn-txt > span { color: var(--c-texto-2); font-size: var(--c-fs-sm); line-height: 1.45; overflow-wrap: anywhere; }
.cn-txt small { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 2px; color: var(--c-texto-3); font-size: .76rem; }
.cn-txt i { padding: 3px 9px; border-radius: 99px; background: color-mix(in srgb, var(--tono) 13%, transparent); color: var(--tono); font-style: normal; font-weight: 600; }
.cn-mas { position: relative; flex: none; padding: 10px 6px 0 0; }
.cn-puntos { display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: none; color: var(--c-texto-3); cursor: pointer; }
.cn-puntos:hover, .cn-puntos[aria-expanded='true'] { background: var(--c-s3); color: var(--c-titulo); }
.cn-menu { position: absolute; top: 48px; right: 6px; z-index: 3; display: grid; width: 220px; padding: 6px; border: 1px solid var(--c-borde-fuerte); border-radius: var(--c-r-md); background: var(--c-s2); box-shadow: var(--c-sh-3); }
.cn-menu button { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 10px; border: 0; border-radius: var(--c-r-sm); background: none; color: var(--c-texto); font: 500 var(--c-fs-sm)/1.2 var(--c-font-texto); text-align: left; cursor: pointer; }
.cn-menu button:hover { background: var(--c-s3); }
.cn-menu :deep(.c-icono) { color: currentColor; }

.cn-pie { display: grid; grid-template-columns: 1fr 1fr; gap: var(--c-sp-2); padding: 12px 18px calc(14px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--c-borde); }
.cn-prefs { padding: 4px 18px 20px; }
.cn-pref { display: flex; align-items: center; gap: var(--c-sp-3); padding: 14px 0; border-bottom: 1px solid var(--c-borde); cursor: pointer; }
.cn-pref > span:nth-child(2) { flex: 1; min-width: 0; display: grid; gap: 2px; }
.cn-pref strong { color: var(--c-titulo); font-size: var(--c-fs-md); font-weight: 600; }
.cn-pref small, .cn-nota { color: var(--c-texto-3); font-size: var(--c-fs-sm); line-height: 1.4; }
.cn-nota { margin: 16px 0; }
:is(.cn-redondo, .cn-pestanas button, .cn-link, .cn-main, .cn-puntos, .cn-menu button):focus-visible { outline: 2px solid var(--c-acento); outline-offset: 1px; }

.cn-enter-active, .cn-leave-active { transition: opacity .2s ease; }
.cn-enter-active .cn-panel, .cn-leave-active .cn-panel { transition: transform .22s var(--c-ease); }
.cn-enter-from, .cn-leave-to { opacity: 0; }
.cn-enter-from .cn-panel, .cn-leave-to .cn-panel { transform: translateY(-10px); }

/* Celular: ocupa el ancho y sube desde abajo, dejando ver el encabezado. */
@media (max-width: 640px) {
  .cn-panel { top: auto; right: 0; bottom: 0; left: 0; width: 100%; height: min(92dvh, 760px); border-width: 1px 0 0; border-radius: var(--c-r-lg) var(--c-r-lg) 0 0; }
  .cn-enter-from .cn-panel, .cn-leave-to .cn-panel { transform: translateY(40px); }
}
@media (prefers-reduced-motion: reduce) { .cn-enter-active, .cn-leave-active, .cn-enter-active .cn-panel, .cn-leave-active .cn-panel { transition: none; } }
</style>
