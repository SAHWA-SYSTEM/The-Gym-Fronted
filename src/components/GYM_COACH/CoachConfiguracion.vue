<script setup lang="ts">
import FfEncabezado from '@/components/ui/FfEncabezado.vue'
import FfButton from '@/components/ui/FfButton.vue'
import FfSelector from '@/components/ui/FfSelector.vue'
import FfOpciones from '@/components/ui/FfOpciones.vue'
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue'
import AjustesApariencia from '@/components/ajustes/AjustesApariencia.vue'
import PaletaColores from '@/components/ajustes/PaletaColores.vue'
import { useSeccionesPagina } from '@/composables/useSeccionesPagina'
import { guardarFuente, guardarMotion, leerFuente, leerMotion } from '@/utils/uiPrefs'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import { tx } from '@/composables/useUiLang'
import { tr } from './coachTextos'
import { textoSeguro } from '@/utils/erroresApi';
// Configuración del entrenador, con las mismas piezas que la de socios y dueño (ajustes.css): apariencia,
// preferencias del panel (sede, página de inicio, seguimiento, agenda, valores de rutinas), menú en el
// celular y seguridad de la cuenta. Preferencias: /api/coach/preferencias; apariencia: /api/coach/apariencia.
import { computed, onMounted, reactive, ref } from 'vue'
import { uiLang } from '@/composables/useUiLang'
import FfSaveBar from '@/components/ui/FfSaveBar.vue'
import AsistenteAjustes from '@/components/asistente/AsistenteAjustes.vue'
import MobileNavModeSwitch from '@/components/ui/MobileNavModeSwitch.vue'
import ThemePicker from '@/components/ui/ThemePicker.vue'
import { COLOR_PRESETS_MAP, DEFAULT_THEME_COLORS } from '@/theme/themePresets'
import { aplicarPreferenciasCoach, coachApi, coachSesion, NIVELES, PAGINAS_INICIO, PREFS_DEFECTO, plural, type PreferenciasCoach } from './coachApi'
import { aplicarAparienciaLocal, leerAparienciaLocal, normalizarColores, type AparienciaCoach, type Radio } from './coachApariencia'
import type { UiDensidad, UiEscala } from '@/utils/uiScale'

const form = reactive<PreferenciasCoach>({ ...PREFS_DEFECTO })
const original = ref('')
const sedes = ref<Array<{ id: number; nombre: string }>>([])
const sesiones = ref(0)
const cargando = ref(true)
const guardando = ref(false)
const cerrando = ref(false)
const error = ref('')

const cambios = computed(() => JSON.stringify(form) !== original.value)

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const [p, r] = await Promise.all([
      coachApi<{ preferencias: PreferenciasCoach; sesiones_activas: number }>('/preferencias'),
      coachApi<{ sedes: Array<{ id: number; nombre: string }> }>('/resumen'),
    ])
    Object.assign(form, PREFS_DEFECTO, p.preferencias)
    original.value = JSON.stringify(form)
    sesiones.value = Number(p.sesiones_activas) || 1
    sedes.value = r.sedes || []
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar la configuración.'))}
  finally { cargando.value = false }
}
onMounted(cargar)

const guardar = async () => {
  if (guardando.value || !cambios.value) return
  guardando.value = true
  error.value = ''
  try {
    const d = await coachApi<{ preferencias: PreferenciasCoach; message: string }>('/preferencias', { method: 'PUT', body: { ...form, duracion_semanas: Number(form.duracion_semanas) } })
    Object.assign(form, d.preferencias)
    original.value = JSON.stringify(form)
    aplicarPreferenciasCoach(d.preferencias) // las rutinas nuevas y el aviso al editar las usan de inmediato
    emitirNotificacion(d.message, 'success')
  } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudo guardar.')), 'error')}
  finally { guardando.value = false }
}
const descartar = () => Object.assign(form, JSON.parse(original.value || '{}'))

const cerrarOtras = async () => {
  if (cerrando.value) return
  cerrando.value = true
  error.value = ''
  try {
    const d = await coachApi<{ cerradas: number; message: string }>('/sesiones/cerrar-otras', { method: 'POST', body: {} })
    emitirNotificacion(d.message, 'success')
    sesiones.value = Math.max(1, sesiones.value - d.cerradas)
  } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudieron cerrar las sesiones.')), 'error')}
  finally { cerrando.value = false }
}

const DIAS_SEG = [7, 10, 14, 21, 30]

/* ---------- Apariencia: se aplica al instante y se guarda en la cuenta ---------- */
const apariencia = reactive<AparienciaCoach>(leerAparienciaLocal())
let temporizadorTema: ReturnType<typeof setTimeout> | undefined

const guardarApariencia = () => {
  aplicarAparienciaLocal(apariencia) // vista previa inmediata en todo el panel
  clearTimeout(temporizadorTema)
  // Varios clics seguidos (probar temas) generan una sola petición.
  temporizadorTema = setTimeout(async () => {
    try {
      await coachApi('/apariencia', { method: 'PUT', body: { apariencia: { ...apariencia } } })
      emitirNotificacion(tx('Apariencia guardada en tu cuenta.', 'Appearance saved to your account.'), 'success')
    } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudo guardar la apariencia.')), 'error')}
  }, 600)
}
// Fundido breve del panel al cambiar de tema (solo opacity/transform; sin animación con reduced-motion).
let temporizadorSwap: ReturnType<typeof setTimeout> | undefined
const animarCambioTema = () => {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const raiz = document.documentElement
  raiz.classList.remove('coach-theme-swap')
  void raiz.offsetWidth // reinicia la animación si se prueban varios temas seguidos
  raiz.classList.add('coach-theme-swap')
  clearTimeout(temporizadorSwap)
  temporizadorSwap = setTimeout(() => raiz.classList.remove('coach-theme-swap'), 500)
}
const aplicarTema = (id: string) => {
  const preset = COLOR_PRESETS_MAP[id]
  if (!preset) return
  apariencia.colors = normalizarColores(preset.colors)
  animarCambioTema()
  guardarApariencia()
}
const restaurarTema = () => {
  animarCambioTema()
  apariencia.colors = { ...DEFAULT_THEME_COLORS }
  apariencia.borderRadius = '16px'
  apariencia.densidad = 'normal'
  apariencia.escala = 'normal'
  guardarApariencia()
}
const elegir = <K extends 'borderRadius' | 'densidad' | 'escala'>(campo: K, valor: AparienciaCoach[K]) => {
  if (apariencia[campo] === valor) return
  apariencia[campo] = valor
  guardarApariencia()
}
// Si la cuenta ya tiene apariencia guardada en otro dispositivo, App.vue la trae; aquí solo se sincroniza la vista.
const sincronizarApariencia = async () => {
  try {
    const d = await coachApi<{ apariencia: Partial<AparienciaCoach> | null }>('/apariencia')
    if (d.apariencia?.colors) Object.assign(apariencia, leerAparienciaLocal())
  } catch { /* se queda con lo de este dispositivo */ }
}
onMounted(sincronizarApariencia)
const cambiarColor = (clave: string, valor: string) => {
  apariencia.colors = normalizarColores({ ...apariencia.colors, [clave]: valor })
  guardarApariencia()
}
// Tipo de letra y animaciones: preferencias de este equipo, igual que en los demás roles.
const fuente = ref(leerFuente())
const motion = ref(leerMotion())
const cambiarAnimaciones = (activas: boolean) => { motion.value = activas ? 'on' : 'off'; guardarMotion(motion.value) }

const { activa: seccion, ir: irSeccion } = useSeccionesPagina('tema')
const secciones = computed(() => [
  { id: 'tema', titulo: tx('Tema', 'Theme'), detalle: tx('Colores ya listos', 'Ready-made colors'), icono: ['M12 3a9 9 0 1 0 0 18c1.7 0 2-1.2 1.4-2.2-.8-1.4.1-2.8 1.6-2.8h2a4 4 0 0 0 4-4c0-5-4-9-9-9Z', 'M7.5 12h.01M10 7.7h.01M15 7.9h.01'] },
  { id: 'apariencia', titulo: tx('Letra y forma', 'Text and shape'), detalle: tx('Tamaño y espacio', 'Size and spacing'), icono: ['M4 19 9.5 5h1L16 19', 'M6 14.5h8', 'M18 12v7m-2-2 2 2 2-2'] },
  { id: 'colores', titulo: tx('Colores', 'Colors'), detalle: tx('Uno por uno', 'One by one'), icono: ['M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5Z'] },
  { id: 'panel', titulo: tx('Tu panel', 'Your panel'), detalle: tx('Sede, inicio y agenda', 'Branch, start and schedule'), icono: ['M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5'] },
  { id: 'rutinas', titulo: tr('Rutinas'), detalle: tx('Valores de un plan nuevo', 'Defaults for a new plan'), icono: ['M3 9.5v5M21 9.5v5M6.5 6v12M17.5 6v12M6.5 12h11'] },
  { id: 'asistente', titulo: tr('Asistente'), detalle: tx('Chat y voz', 'Chat and voice'), icono: ['M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5Z', 'M9 11.5h.01M12.5 11.5h.01M16 11.5h.01'] },
  { id: 'seguridad', titulo: tr('Seguridad'), detalle: tx('Sesiones y contraseña', 'Sessions and password'), icono: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'] },
])
const sedeActual = computed(() => sedes.value.find((s) => s.id === coachSesion.sedeId)?.nombre || '')
</script>

<template>
  <section>
    <FfEncabezado icono="ajustes" :ruta="tx('Mi cuenta', 'My account')" :titulo="tx('Configuración', 'Settings')" :detalle="tx('Colores, tamaño de letra y cómo funciona tu panel.', 'Colors, text size and how your panel works.')">
      <FfButton variante="secundario" :to="{ name: 'GYM_COACH-perfil' }"><template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" /></svg></template>{{ tr('Mi perfil') }}</FfButton>
    </FfEncabezado>

    <div v-if="error" class="c-error" role="alert">{{ error }} <button v-if="cargando === false && !original" type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>

    <div v-if="cargando" class="cfg-pantalla"><div class="c-skel" style="height: 380px;"></div><div class="cfg-contenido"><div class="c-skel" style="height: 520px;"></div><div class="c-skel" style="height: 260px;"></div></div></div>

    <div v-else class="cfg-pantalla">
      <FfMenuSecciones lista :secciones="secciones" :activa="seccion" @ir="irSeccion" />

      <div class="cfg-contenido">
        <div data-seccion="tema">
          <ThemePicker class="cfg-panel" :colors="apariencia.colors" :lang="uiLang" :busy="false" @apply="aplicarTema" @reset="restaurarTema" />
        </div>

        <section data-seccion="apariencia" class="cfg-panel">
          <header>
            <h2>{{ tx('Letra y forma', 'Text and shape') }}</h2>
            <p>{{ tx('Toca una opción y la verás aplicada al momento.', 'Tap an option to see it applied right away.') }}</p>
          </header>
          <AjustesApariencia
            v-model:fuente="fuente"
            :escala="apariencia.escala"
            :densidad="apariencia.densidad"
            :bordes="apariencia.borderRadius"
            :en="uiLang === 'en'"
            :animaciones="motion === 'on'"
            @update:escala="elegir('escala', $event as UiEscala)"
            @update:densidad="elegir('densidad', $event as UiDensidad)"
            @update:bordes="elegir('borderRadius', $event as Radio)"
            @fuente="guardarFuente(fuente)"
            @animaciones="cambiarAnimaciones"
          />
        </section>

        <section data-seccion="colores" class="cfg-panel">
          <header>
            <h2>{{ tx('Colores a tu gusto', 'Your own colors') }}</h2>
            <p>{{ tx('Cambia un color del tema que elegiste. La muestra se actualiza al momento.', 'Change any color of the theme you picked. The preview updates right away.') }}</p>
          </header>
          <PaletaColores :colores="{ ...apariencia.colors }" :en="uiLang === 'en'" @color="cambiarColor" />
        </section>

        <section data-seccion="panel" class="cfg-panel">
          <header>
            <h2>{{ tx('Tu panel', 'Your panel') }}</h2>
            <p>{{ tr('Sede con la que abre tu panel y seguimiento de socios') }}.</p>
          </header>
          <div class="aj-fila">
            <div><h3>{{ tr('Sede predeterminada') }}</h3><p>{{ tr('Al iniciar sesión el panel abre en esta sede') }}{{ sedeActual ? tr(' · ahora ves {0}', sedeActual) : '' }}.</p></div>
            <FfSelector v-if="sedes.length > 1" :model-value="form.sede_predeterminada ?? 0" :opciones="[{ valor: 0, texto: tr('Mi sede principal') }, ...sedes.map((s) => ({ valor: s.id, texto: s.nombre }))]" :etiqueta="tr('Sede predeterminada')" @update:model-value="form.sede_predeterminada = $event || null" />
            <strong v-else class="cf-unica">{{ sedes[0]?.nombre || tr('Mi sede principal') }}</strong>
          </div>
          <div class="aj-fila">
            <div><h3>{{ tr('Página de inicio') }}</h3><p>{{ tr('Sección con la que abre tu panel al iniciar sesión.') }}</p></div>
            <FfOpciones v-model="form.pagina_inicio" :etiqueta="tr('Página de inicio')" :opciones="PAGINAS_INICIO.map((p) => ({ valor: p.id, texto: p.label }))" />
          </div>
          <div class="aj-fila">
            <div><h3>{{ tr('Pedir seguimiento después de') }}</h3><p>{{ tr('Socios con acceso activo que no vienen en estos días aparecen en “Necesitan seguimiento” de Inicio.') }}</p></div>
            <FfOpciones :model-value="String(form.dias_seguimiento)" :etiqueta="tr('Días sin venir')" :opciones="DIAS_SEG.map((d) => ({ valor: String(d), texto: `${d} ${tr('días')}` }))" @update:model-value="form.dias_seguimiento = Number($event)" />
          </div>
          <label class="aj-fila aj-interruptor">
            <span><strong class="aj-titulo">{{ tr('Agenda: mostrar solo mis clases') }}</strong><small class="aj-nota">{{ tr('Al abrir la Agenda se filtran las clases donde eres instructor. Puedes cambiarlo ahí mismo.') }}</small></span>
            <input v-model="form.agenda_solo_mias" type="checkbox" role="switch" /><i aria-hidden="true"></i>
          </label>
          <div class="aj-fila">
            <div><h3>{{ tr('Menú en el celular') }}</h3><p>{{ tx('Barra abajo o menú lateral. Se guarda en este equipo.', 'Bottom bar or side menu. Saved on this device.') }}</p></div>
            <MobileNavModeSwitch scope="GYM_COACH" />
          </div>
        </section>

        <section data-seccion="rutinas" class="cfg-panel">
          <header>
            <h2>{{ tr('Rutinas') }}</h2>
            <p>{{ tr('Valores con los que arranca cada plan nuevo') }}.</p>
          </header>
          <div class="aj-fila">
            <div><h3>{{ tr('Duración sugerida') }}</h3><p>{{ tr('Semanas que dura un plan nuevo; puedes cambiarla en cada uno.') }}</p></div>
            <div class="cf-num">
              <button type="button" class="c-btn icon" :aria-label="tx('Una semana menos', 'One week less')" :disabled="form.duracion_semanas <= 1" @click="form.duracion_semanas--">−</button>
              <input v-model.number="form.duracion_semanas" class="c-input" type="number" min="1" max="52" inputmode="numeric" :aria-label="tr('Semanas')" />
              <button type="button" class="c-btn icon" :aria-label="tx('Una semana más', 'One week more')" :disabled="form.duracion_semanas >= 52" @click="form.duracion_semanas++">+</button>
              <span>{{ tr('semanas') }}</span>
            </div>
          </div>
          <div class="aj-fila">
            <div><h3>{{ tr('Nivel sugerido') }}</h3><p>{{ tr('Nivel con el que se crean las rutinas y planes nuevos.') }}</p></div>
            <FfOpciones v-model="form.nivel" :etiqueta="tr('Nivel')" :opciones="Object.keys(NIVELES).map((n) => ({ valor: n, texto: NIVELES[n]! }))" />
          </div>
          <label class="aj-fila aj-interruptor">
            <span><strong class="aj-titulo">{{ tr('Avisar al socio cuando edito su plan') }}</strong><small class="aj-nota">{{ tr('Valor inicial del interruptor “Avisar al socio del cambio” (notificación en su app).') }}</small></span>
            <input v-model="form.avisar_al_editar" type="checkbox" role="switch" /><i aria-hidden="true"></i>
          </label>
        </section>

        <section data-seccion="asistente" class="cfg-panel">
          <header>
            <h2>{{ tr('Asistente') }}</h2>
            <p>{{ tr('Un chat para tus tareas, clases y socios. Se guarda al instante.') }}</p>
          </header>
          <AsistenteAjustes />
        </section>

        <section data-seccion="seguridad" class="cfg-panel">
          <header>
            <h2>{{ tr('Seguridad') }}</h2>
            <p>{{ tr('Sesiones abiertas con tu cuenta') }}.</p>
          </header>
          <div class="aj-fila aj-accion">
            <div><h3>{{ plural(sesiones, 'sesión activa', 'sesiones activas') }}</h3><p>{{ tr('Si usaste tu cuenta en otro teléfono o computadora, ciérrala allá desde aquí. Esta sesión se mantiene.') }}</p></div>
            <FfButton variante="secundario" :cargando="cerrando" :disabled="cerrando || sesiones <= 1" @click="cerrarOtras">{{ tr('Cerrar las demás') }}</FfButton>
          </div>
          <div class="aj-fila aj-accion">
            <div><h3>{{ tr('Correo y contraseña') }}</h3><p>{{ tr('Se cambian desde tu perfil.') }}</p></div>
            <FfButton variante="secundario" :to="{ name: 'GYM_COACH-perfil', hash: '#cp-acceso' }">{{ tr('Ir a mi perfil') }}</FfButton>
          </div>
        </section>

        <FfSaveBar
          v-if="cambios"
          sucio
          :guardando="guardando"
          tipo-boton="button"
          descartable
          :descripcion-sucio="tr('Se aplican en tu panel en cuanto los guardes.')"
          @guardar="guardar"
          @descartar="descartar"
        />
      </div>
    </div>
  </section>
</template>

<style scoped src="../ajustes/ajustes.css"></style>
<style scoped>
.cfg-panel > header + .aj-fila { padding-top: 0; border-top: 0; }
.cf-unica { color: var(--c-titulo); }
.cf-num { display: flex; align-items: center; gap: 8px; color: var(--c-texto-2); font-size: .92rem; }
.cf-num .c-input { width: 76px; text-align: center; appearance: textfield; }
.cf-num .c-input::-webkit-inner-spin-button { display: none; }
.cf-num .c-btn { font-size: 1.25rem; }
</style>
