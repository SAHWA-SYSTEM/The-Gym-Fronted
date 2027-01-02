<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import { tx } from '@/composables/useUiLang'
import { useSeccionesPagina } from '@/composables/useSeccionesPagina'
import { comprimirImagen, validarArchivoImagen } from '@/utils/comprimirImagen'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import FfButton from '@/components/ui/FfButton.vue'
import FfEncabezado from '@/components/ui/FfEncabezado.vue'
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue'
import { tr } from './coachTextos'
import { textoSeguro } from '@/utils/erroresApi';
// Perfil del entrenador: misma estructura que el perfil del resto del personal (resumen lateral con
// secciones + tarjetas). Datos de empleado en solo lectura (los cambia el gimnasio), contacto y acceso
// editables, y el perfil público que ven los socios en Entrenadores.
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import FfSaveBar from '@/components/ui/FfSaveBar.vue'
import MiCredencialCard from '@/components/credenciales/MiCredencialCard.vue'
import { useRoute, useRouter } from 'vue-router'
import PasswordRules from '@/components/ui/PasswordRules.vue'
import { useLiveValidation, reglaCelular, reglaCorreo } from '@/composables/useLiveValidation'
import { cerrarSesionCoach, coachApi, coachApiForm, fechaCorta, iniciales } from './coachApi'

interface Horario { dia: string; entrada: string; salida: string }
interface Perfil {
  personal: { nombre: string; apellido_p: string; apellido_m: string; nombre_completo: string; curp: string; fecha_nacimiento: string | null; celular: string; correo: string; foto: string | null; portada?: string | null; portada_gimnasio?: string | null; portada_disponible?: boolean }
  gimnasio: string | null
  sedes: Array<{ id: number; nombre: string; principal: boolean; horarios: Horario[] }>
  publico: { especialidades: string[]; instagram: string; facebook: string; tiktok: string; otras: string; bio: string; anios_experiencia: number | null; mostrar_celular: boolean; campos_extendidos: boolean }
  stats: { planes_activos: number; plantillas: number; sesiones_30d: number }
  requires_login?: boolean
  message?: string
}

const router = useRouter()
const route = useRoute()
const datos = ref<Perfil | null>(null)
const cargando = ref(true)
const guardando = ref(false)
const error = ref('')
const errores = ref<Record<string, string[]>>({})

const form = reactive({ celular: '', email: '', password: '', password_confirmation: '', password_actual: '', instagram: '', facebook: '', tiktok: '', otras: '', bio: '', anios_experiencia: '' as string | number, mostrar_celular: true })
const especialidades = ref<string[]>([])
const nuevaEsp = ref('')
const foto = reactive<{ archivo: File | null; vista: string | null; quitar: boolean }>({ archivo: null, vista: null, quitar: false })
const fileRef = ref<HTMLInputElement | null>(null)

const SUGERIDAS = [tr('Fuerza'), tr('Hipertrofia'), tr('Funcional'), 'HIIT', tr('Movilidad'), tr('Pérdida de grasa'), tr('Box'), 'Yoga', tr('Rehabilitación'), 'Running']

const llenar = (d: Perfil) => {
  datos.value = d
  Object.assign(form, {
    celular: d.personal.celular, email: d.personal.correo, password: '', password_confirmation: '', password_actual: '',
    instagram: d.publico.instagram, facebook: d.publico.facebook, tiktok: d.publico.tiktok, otras: d.publico.otras,
    bio: d.publico.bio, anios_experiencia: d.publico.anios_experiencia ?? '', mostrar_celular: d.publico.mostrar_celular,
  })
  especialidades.value = [...d.publico.especialidades]
  limpiarFoto()
  limpiarPortada()
  instantanea.value = firmaFormulario()
}
// Cambios sin guardar: la barra "Guardar cambios" solo flota al pie cuando los hay (igual que Perfil del socio).
const instantanea = ref('')
const firmaFormulario = () => JSON.stringify({ form, especialidades: especialidades.value })
const hayCambios = computed(() => instantanea.value !== '' && (firmaFormulario() !== instantanea.value || !!foto.archivo || foto.quitar || !!portada.archivo || portada.quitar))

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try { llenar(await coachApi<Perfil>('/perfil')) }
  catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar tu perfil.'))}
  finally { cargando.value = false }
}

/* ---------- Foto ---------- */
const limpiarFoto = () => {
  if (foto.vista?.startsWith('blob:')) URL.revokeObjectURL(foto.vista)
  Object.assign(foto, { archivo: null, vista: null, quitar: false })
}
// Lee el archivo elegido, lo valida y lo reduce antes de guardarlo; devuelve null si no sirve.
const leerImagen = async (ev: Event, lado: number) => {
  const campo = ev.target as HTMLInputElement, f = campo.files?.[0]
  campo.value = ''
  if (!f) return null
  const motivo = validarArchivoImagen(f, tx)
  if (motivo) { emitirNotificacion(motivo, 'warning'); return null }
  try { return await comprimirImagen(f, lado) }
  catch { emitirNotificacion(tx('No se pudo leer la imagen. Prueba con otra.', 'The image could not be read. Try another one.'), 'error'); return null }
}
const elegirFoto = async (ev: Event) => {
  const f = await leerImagen(ev, 900)
  if (!f) return
  limpiarFoto()
  Object.assign(foto, { archivo: f, vista: URL.createObjectURL(f) })
}
const fotoActual = computed(() => (foto.quitar ? null : foto.vista || datos.value?.personal.foto || null))
onBeforeUnmount(limpiarFoto)

/* ---------- Portada: la suya; si no tiene, se muestra la del gimnasio ---------- */
const portada = reactive<{ archivo: File | null; vista: string | null; quitar: boolean }>({ archivo: null, vista: null, quitar: false })
const portadaRef = ref<HTMLInputElement | null>(null)
function limpiarPortada() {
  if (portada.vista) URL.revokeObjectURL(portada.vista)
  Object.assign(portada, { archivo: null, vista: null, quitar: false })
}
const elegirPortada = async (ev: Event) => {
  const f = await leerImagen(ev, 1600)
  if (!f) return
  limpiarPortada()
  Object.assign(portada, { archivo: f, vista: URL.createObjectURL(f) })
}
const quitarPortada = () => { const guardada = !!datos.value?.personal.portada; limpiarPortada(); portada.quitar = guardada }
const portadaPropia = computed(() => (portada.quitar ? null : portada.vista || datos.value?.personal.portada || null))
const portadaVista = computed(() => portadaPropia.value || datos.value?.personal.portada_gimnasio || null)
onBeforeUnmount(limpiarPortada)

/* ---------- Especialidades ---------- */
const agregarEsp = (texto = nuevaEsp.value) => {
  const t = texto.replace(/[,<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
  if (!t || especialidades.value.length >= 8 || especialidades.value.some((e) => e.toLowerCase() === t.toLowerCase())) { nuevaEsp.value = ''; return }
  especialidades.value.push(t)
  nuevaEsp.value = ''
}
const quitarEsp = (i: number) => especialidades.value.splice(i, 1)

/* ---------- Validación ---------- */
const cambiaCorreo = computed(() => !!datos.value && form.email.trim().toLowerCase() !== datos.value.personal.correo.toLowerCase())
// Validación por campo mientras se escribe (se muestra al pausar o salir del campo).
const v = useLiveValidation({
  celular: () => reglaCelular(form.celular),
  email: () => reglaCorreo(form.email),
  password: () => {
    if (cambiaCorreo.value && !form.password) return tr('Para cambiar el correo define una contraseña nueva.')
    if (form.password && form.password.length < 8) return tr('Faltan {0} caracteres (mínimo 8).', 8 - form.password.length)
    return ''
  },
  password_actual: () => ((cambiaCorreo.value || form.password) && !form.password_actual ? tr('Escribe tu contraseña actual para confirmar el cambio.') : ''),
  password_confirmation: () => (form.password && form.password_confirmation !== form.password ? tr('Las contraseñas no coinciden.') : ''),
  anios_experiencia: () => {
    if (form.anios_experiencia === '' || form.anios_experiencia === null) return ''
    const n = Number(form.anios_experiencia)
    return Number.isInteger(n) && n >= 0 && n <= 60 ? '' : tr('Escribe un número entero entre 0 y 60.')
  },
})
const camposConError = computed(() => (['celular', 'email', 'password', 'password_confirmation', 'password_actual', 'anios_experiencia'] as const).filter((k) => v.error(k)).length)
const err = (k: string) => v.error(k) // incluye los errores del servidor (se limpian al editar el campo)

const guardar = async () => {
  if (guardando.value) return
  if (!v.validateAll()) { emitirNotificacion(tx('Revisa los campos marcados.', 'Check the highlighted fields.'), 'warning'); return }
  guardando.value = true
  errores.value = {}
  const fd = new FormData()
  fd.append('celular', form.celular)
  fd.append('email', form.email.trim())
  if (form.password) { fd.append('password', form.password); fd.append('password_confirmation', form.password_confirmation) }
  if (form.password_actual) fd.append('password_actual', form.password_actual)
  if (foto.archivo) fd.append('foto', foto.archivo)
  if (foto.quitar) fd.append('quitar_foto', '1')
  if (portada.archivo) fd.append('portada', portada.archivo)
  if (portada.quitar) fd.append('quitar_portada', '1')
  especialidades.value.forEach((e) => fd.append('especialidades[]', e))
  for (const k of ['instagram', 'facebook', 'tiktok', 'otras'] as const) fd.append(k, form[k].trim())
  if (datos.value?.publico.campos_extendidos) {
    fd.append('bio', form.bio.trim())
    if (form.anios_experiencia !== '' && form.anios_experiencia !== null) fd.append('anios_experiencia', String(form.anios_experiencia))
    fd.append('mostrar_celular', form.mostrar_celular ? '1' : '0')
  }
  try {
    const d = await coachApiForm<Perfil>('/perfil', fd)
    if (d.requires_login) {
      // Cambió el correo o la contraseña: el backend cerró todas las sesiones.
      emitirNotificacion(tr('Credenciales actualizadas. Inicia sesión de nuevo.'), 'success')
      setTimeout(() => { cerrarSesionCoach(false); void router.replace({ name: 'login' }) }, 1600)
      return
    }
    llenar(d)
    emitirNotificacion(d.message || tr('Perfil actualizado.'), 'success')
    window.dispatchEvent(new Event('sahwa:coach-profile-updated'))
  } catch (e) {
    emitirNotificacion(textoSeguro(e, tr('No se pudo guardar.')), 'error')
    errores.value = (e as { errors?: Record<string, string[]> }).errors || {}
    v.setServerErrors(errores.value)
  } finally { guardando.value = false }
}

/* ---------- Secciones (mismo patrón de los perfiles del personal) ---------- */
const secciones = [
  { id: 'cp-datos', titulo: tr('Datos de empleado'), desc: tr('Nombre, sede y horario'), icon: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8' },
  { id: 'cp-publico', titulo: tr('Perfil público'), desc: tr('Lo que ven tus socios'), icon: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6' },
  { id: 'cp-acceso', titulo: tr('Contacto y acceso'), desc: tr('Celular, correo y contraseña'), icon: 'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM8 10V7a4 4 0 0 1 8 0v3' },
]
const { activa, ir } = useSeccionesPagina('cp-datos')
onMounted(async () => {
  await cargar()
  // Acceso directo desde Configuración: /GYM_COACH/profile#cp-acceso
  if (route.hash && secciones.some((s) => `#${s.id}` === route.hash)) setTimeout(() => void ir(route.hash.slice(1)), 250)
})

/* ---------- Horario: semana completa por sede ---------- */
const SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
const sinAcentos = (t: string) => t.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const diaHoy = SEMANA[(new Date(new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() }) + 'T12:00:00').getDay() + 6) % 7]!
const semanaDe = (horarios: Horario[]) => SEMANA.map((d) => ({ dia: d, hoy: d === diaHoy, turnos: horarios.filter((h) => sinAcentos(h.dia) === d) }))
// Turnos guardados sin día («Sin especificar»): aplican a su jornada en general.
const generales = (horarios: Horario[]) => horarios.filter((h) => !SEMANA.includes(sinAcentos(h.dia)))
const horasTurno = (h: Horario) => {
  const m = (t: string) => { const [a, b] = t.split(':').map(Number); return (a || 0) * 60 + (b || 0) }
  if (!h.entrada || !h.salida) return ''
  const min = (m(h.salida) - m(h.entrada) + 1440) % 1440
  return min ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : ''
}

/* ---------- Qué tan completo está ---------- */
const pendientes = computed(() => {
  const d = datos.value
  if (!d) return []
  return [
    { listo: !!fotoActual.value, texto: tx('Tu foto', 'Your photo'), ir: '' },
    ...(d.personal.portada_disponible ? [{ listo: !!portadaPropia.value, texto: tx('Tu portada', 'Your cover'), ir: '' }] : []),
    { listo: especialidades.value.length > 0, texto: tr('Especialidades'), ir: 'cp-publico' },
    ...(d.publico.campos_extendidos ? [
      { listo: form.bio.trim().length >= 20, texto: tr('Sobre mí'), ir: 'cp-publico' },
      { listo: form.anios_experiencia !== '' && form.anios_experiencia !== null, texto: tr('Años de experiencia'), ir: 'cp-publico' },
    ] : []),
    { listo: !!(form.instagram || form.facebook || form.tiktok || form.otras), texto: tx('Una red social', 'A social profile'), ir: 'cp-publico' },
    { listo: !!form.celular, texto: tr('Celular'), ir: 'cp-acceso' },
  ]
})
const faltan = computed(() => pendientes.value.filter((p) => !p.listo))
const completado = computed(() => (pendientes.value.length ? Math.round(((pendientes.value.length - faltan.value.length) * 100) / pendientes.value.length) : 0))
const completar = (p: { ir: string; texto: string }) => { if (p.ir) void ir(p.ir); else (p.texto === tx('Tu foto', 'Your photo') ? fileRef : portadaRef).value?.click() }
const redes = computed(() => ([['Instagram', form.instagram], ['TikTok', form.tiktok], ['Facebook', form.facebook], [tx('Otra', 'Other'), form.otras]] as const).filter(([, x]) => x.trim()))

const DIAS: Record<string, string> = { lunes: tr('Lun'), martes: tr('Mar'), miercoles: tr('Mié'), jueves: tr('Jue'), viernes: tr('Vie'), sabado: tr('Sáb'), domingo: tr('Dom') }
</script>

<template>
  <section>
    <FfEncabezado icono="ficha" :ruta="tx('Mi cuenta', 'My account')" :titulo="tx('Mi', 'My')" :acento="tx('perfil', 'profile')" :detalle="tr('Consulta tus datos de empleado, actualiza tu contacto y define cómo te ven tus socios.')">
      <FfButton variante="secundario" :to="{ name: 'GYM_COACH-configuracion' }"><template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 9.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400M9 19.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400" /></svg></template>{{ tr('Configuración') }}</FfButton>
    </FfEncabezado>
    <input ref="fileRef" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="elegirFoto" />
    <input ref="portadaRef" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="elegirPortada" />

    <div v-if="error" class="c-error" role="alert">{{ error }} <button v-if="!datos" type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>

    <div v-if="cargando" class="c-grid"><div class="c-skel" style="height: 380px;"></div><div class="c-skel" style="height: 420px;"></div></div>

    <template v-else-if="datos">
      <!-- Credencial: portada, foto y cifras -->
      <section class="cp-hero">
        <div class="cp-portada" :class="{ 'sin-foto': !portadaVista }">
          <img v-if="portadaVista" :src="portadaVista" alt="" />
          <div v-if="datos.personal.portada_disponible" class="cp-portada-botones">
            <button v-if="portadaPropia" type="button" @click="quitarPortada">{{ tx('Quitar', 'Remove') }}</button>
            <button type="button" @click="portadaRef?.click()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01" /></svg>{{ portadaPropia ? tx('Cambiar portada', 'Change cover') : tx('Poner portada', 'Add cover') }}
            </button>
          </div>
        </div>
        <button type="button" class="cp-avatar" :style="{ '--p': completado }" :aria-label="tr('Cambiar fotografía')" :title="tr('Cambiar fotografía')" @click="fileRef?.click()">
          <span class="cp-avatar-img"><img v-if="fotoActual" :src="fotoActual" alt="" /><template v-else>{{ iniciales(datos.personal.nombre_completo) }}</template></span>
          <span class="cp-avatar-cam"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" /></svg></span>
        </button>
        <div class="cp-quien">
          <span class="c-tag hl">{{ tr('Entrenador') }}</span>
          <h2>{{ datos.personal.nombre_completo }}</h2>
          <p>{{ datos.gimnasio }}<template v-if="datos.sedes.length"> · {{ (datos.sedes.find((s) => s.principal) || datos.sedes[0])!.nombre }}</template></p>
          <div class="cp-foto-acc">
            <button v-if="foto.archivo" type="button" class="c-btn sm ghost" @click="limpiarFoto">{{ tx('Descartar foto nueva', 'Discard new photo') }}</button>
            <button v-else-if="datos.personal.foto && !foto.quitar" type="button" class="c-btn sm ghost danger" @click="foto.quitar = true">{{ tr('Quitar foto') }}</button>
            <button v-else-if="foto.quitar" type="button" class="c-btn sm ghost" @click="foto.quitar = false">{{ tr('Conservar foto') }}</button>
          </div>
        </div>
        <div class="cp-lado">
          <dl class="cp-stats">
            <div><dt>{{ tr('Planes activos') }}</dt><dd>{{ datos.stats.planes_activos }}</dd></div>
            <div><dt>{{ tr('Rutinas guardadas') }}</dt><dd>{{ datos.stats.plantillas }}</dd></div>
            <div><dt>{{ tr('Sesiones 30 d') }}</dt><dd>{{ datos.stats.sesiones_30d }}</dd></div>
          </dl>
          <div class="cp-avance"><span>{{ tx('Perfil completado', 'Profile completed') }}</span><b>{{ completado }}%</b></div>
          <div class="cp-barra"><i :style="{ transform: `scaleX(${completado / 100})` }"></i></div>
          <div v-if="faltan.length" class="cp-faltan"><small>{{ tx('Te falta', 'Still missing') }}</small><button v-for="p in faltan" :key="p.texto" type="button" @click="completar(p)">+ {{ p.texto }}</button></div>
        </div>
      </section>

    <div class="cp-layout">
      <aside class="cp-aside">
        <FfMenuSecciones lista :secciones="secciones.map((s) => ({ id: s.id, titulo: s.titulo, detalle: s.desc, icono: [s.icon] }))" :activa="activa" :etiqueta="tr('Secciones')" @ir="ir" />
      </aside>

      <form class="cp-content" @submit.prevent="guardar">
        <!-- Datos de empleado -->
        <section id="cp-datos" data-seccion="cp-datos" class="c-card cp-card">
          <div class="c-card-head">
            <span class="c-ico"><svg class="i" viewBox="0 0 24 24"><path :d="secciones[0]!.icon" /></svg></span>
            <div><h2>{{ tr('Datos de empleado') }}</h2><small>{{ tr('Los registra el gimnasio. Si algo no es correcto, pide a la administración que lo corrija.') }}</small></div>
            <span class="c-tag">{{ tr('Solo lectura') }}</span>
          </div>
          <dl class="cp-dl">
            <div><dt>{{ tr('Nombre(s)') }}</dt><dd>{{ datos.personal.nombre || '—' }}</dd></div>
            <div><dt>{{ tr('Apellido paterno') }}</dt><dd>{{ datos.personal.apellido_p || '—' }}</dd></div>
            <div><dt>{{ tr('Apellido materno') }}</dt><dd>{{ datos.personal.apellido_m || '—' }}</dd></div>
            <div><dt>CURP</dt><dd class="mono">{{ datos.personal.curp || '—' }}</dd></div>
            <div><dt>{{ tr('Fecha de nacimiento') }}</dt><dd>{{ datos.personal.fecha_nacimiento ? fechaCorta(datos.personal.fecha_nacimiento) + ' ' + datos.personal.fecha_nacimiento.slice(0, 4) : '—' }}</dd></div>
            <div><dt>{{ tr('Gimnasio') }}</dt><dd>{{ datos.gimnasio || '—' }}</dd></div>
          </dl>
          <h3 class="cp-sub">{{ tr('Sedes y horario') }}</h3>
          <div class="cp-sedes">
            <article v-for="s in datos.sedes" :key="s.id" class="cp-sede">
              <header><strong>{{ s.nombre }}</strong><span v-if="s.principal" class="c-tag hl">{{ tr('Principal') }}</span></header>
              <p v-if="!s.horarios.length" class="cp-muted">{{ tr('Sin horario registrado.') }}</p>
              <template v-else>
                <p v-for="(h, i) in generales(s.horarios)" :key="`g${i}`" class="cp-general">
                  <span>{{ tx('Horario general', 'Regular hours') }}</span><b>{{ h.entrada || '—' }} – {{ h.salida || '—' }}</b><small v-if="horasTurno(h)">{{ horasTurno(h) }} {{ tx('por día', 'a day') }}</small>
                </p>
                <ol v-if="generales(s.horarios).length < s.horarios.length" class="cp-semana">
                  <li v-for="d in semanaDe(s.horarios)" :key="d.dia" :class="{ hoy: d.hoy, libre: !d.turnos.length }">
                    <span>{{ DIAS[d.dia] }}</span>
                    <b v-for="(h, i) in d.turnos" :key="i">{{ h.entrada || '—' }}<br />{{ h.salida || '—' }}</b>
                    <small v-if="!d.turnos.length">{{ tx('Sin turno', 'Off') }}</small>
                  </li>
                </ol>
              </template>
            </article>
          </div>
        </section>

        <!-- Perfil público -->
        <section id="cp-publico" data-seccion="cp-publico" class="c-card cp-card">
          <div class="c-card-head">
            <span class="c-ico ok"><svg class="i" viewBox="0 0 24 24"><path :d="secciones[1]!.icon" /></svg></span>
            <div><h2>{{ tr('Perfil público') }}</h2><small>{{ tr('Aparece en Entrenadores, en la app de los socios de tus sedes.') }}</small></div>
          </div>
          <div class="c-form">
            <div class="c-label">{{ tr('Especialidades') }} <small class="cp-muted">({{ especialidades.length }}/8)</small>
              <div class="cp-esp">
                <span v-for="(e, i) in especialidades" :key="e" class="c-chip on">{{ e }}<button type="button" :aria-label="tr('Quitar {0}', e)" @click="quitarEsp(i)">×</button></span>
                <input v-if="especialidades.length < 8" v-model="nuevaEsp" :aria-label="tr('Especialidades')" class="c-input cp-esp-input" maxlength="40" :placeholder="tr('Escribe y presiona Enter')" @keydown.enter.prevent="agregarEsp()" @blur="agregarEsp()" />
              </div>
              <div class="c-chips cp-sug">
                <button v-for="s in SUGERIDAS.filter((x) => !especialidades.some((e) => e.toLowerCase() === x.toLowerCase()))" :key="s" type="button" class="c-chip" :disabled="especialidades.length >= 8" @click="agregarEsp(s)">+ {{ s }}</button>
              </div>
              <small v-if="err('especialidades') || err('especialidades.0')" class="cp-err">{{ err('especialidades') || err('especialidades.0') }}</small>
            </div>

            <template v-if="datos.publico.campos_extendidos">
              <label class="c-label">{{ tr('Sobre mí') }} <small class="cp-count">{{ form.bio.length }}/600</small>
                <textarea v-model="form.bio" data-fito-alias="biografia|bio|presentacion|descripcion" class="c-textarea" maxlength="600" rows="4" :placeholder="tr('Tu experiencia, enfoque y cómo trabajas con tus socios.')" />
                <small v-if="err('bio')" class="cp-err">{{ err('bio') }}</small>
              </label>
              <div class="cp-two">
                <label class="c-label">{{ tr('Años de experiencia') }}
                  <input v-model="form.anios_experiencia" v-bind="v.bind('anios_experiencia')" class="c-input" type="number" min="0" max="60" inputmode="numeric" :placeholder="tr('Ej. 5')" />
                  <small v-if="err('anios_experiencia')" class="cp-err">{{ err('anios_experiencia') }}</small>
                </label>
                <div class="c-label">{{ tr('Contacto') }}
                  <label class="c-switch cp-switch"><input v-model="form.mostrar_celular" type="checkbox" /><i></i>{{ tr('Mostrar mi celular a los socios') }}</label>
                </div>
              </div>
            </template>

            <div class="cp-two">
              <label class="c-label">Instagram<input v-model="form.instagram" class="c-input" maxlength="160" :placeholder="tr('@usuario')" autocomplete="off" /><small v-if="err('instagram')" class="cp-err">{{ err('instagram') }}</small></label>
              <label class="c-label">TikTok<input v-model="form.tiktok" class="c-input" maxlength="160" :placeholder="tr('@usuario')" autocomplete="off" /><small v-if="err('tiktok')" class="cp-err">{{ err('tiktok') }}</small></label>
              <label class="c-label">Facebook<input v-model="form.facebook" class="c-input" maxlength="160" :placeholder="tr('usuario o https://…')" autocomplete="off" /><small v-if="err('facebook')" class="cp-err">{{ err('facebook') }}</small></label>
              <label class="c-label">{{ tr('Otra red o sitio') }}<input v-model="form.otras" class="c-input" maxlength="200" :placeholder="tr('Ej. YouTube, sitio web')" autocomplete="off" /><small v-if="err('otras')" class="cp-err">{{ err('otras') }}</small></label>
            </div>
          </div>
        </section>

        <!-- Vista previa de su ficha pública (cambia mientras escribe) -->
        <section class="c-card cp-card" aria-labelledby="cp-previa-t">
          <div class="c-card-head">
            <span class="c-ico"><svg class="i" viewBox="0 0 24 24"><path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2" /></svg></span>
            <div><h2 id="cp-previa-t">{{ tx('Así te ven tus socios', 'How members see you') }}</h2><small>{{ tx('Tu ficha en Entrenadores. Se actualiza mientras editas.', 'Your card in Coaches. It updates as you edit.') }}</small></div>
          </div>
          <article class="cp-previa">
            <div class="cp-previa-portada"><img v-if="portadaPropia" :src="portadaPropia" alt="" /></div>
            <span class="cp-previa-foto"><img v-if="fotoActual" :src="fotoActual" alt="" /><template v-else>{{ iniciales(datos.personal.nombre_completo) }}</template></span>
            <div class="cp-previa-txt">
              <strong>{{ datos.personal.nombre_completo }}</strong>
              <small>{{ especialidades[0] || tr('Entrenador') }}<template v-if="form.anios_experiencia"> · {{ form.anios_experiencia }} {{ tx('años de experiencia', 'years of experience') }}</template></small>
              <p>{{ form.bio.trim() || tx('Aún no escribes tu presentación. Cuéntales cómo trabajas y en qué los puedes ayudar.', 'You haven’t written your introduction yet. Tell them how you work and how you can help.') }}</p>
              <div v-if="especialidades.length" class="c-chips"><span v-for="e in especialidades" :key="e" class="c-tag hl">{{ e }}</span></div>
              <div class="cp-previa-red">
                <span v-if="form.mostrar_celular && form.celular"><b>{{ tr('Celular') }}</b> {{ form.celular }}</span>
                <span v-for="[n, x] in redes" :key="n"><b>{{ n }}</b> {{ x }}</span>
              </div>
            </div>
          </article>
        </section>

        <!-- Contacto y acceso -->
        <section id="cp-acceso" data-seccion="cp-acceso" class="c-card cp-card">
          <div class="c-card-head">
            <span class="c-ico warn"><svg class="i" viewBox="0 0 24 24"><path :d="secciones[2]!.icon" /></svg></span>
            <div><h2>{{ tr('Contacto y acceso') }}</h2><small>{{ tr('Si cambias el correo o la contraseña, se cerrará tu sesión en todos los dispositivos.') }}</small></div>
          </div>
          <div class="c-form">
            <div class="cp-two">
              <label class="c-label">{{ tr('Celular') }}
                <input v-model="form.celular" v-bind="v.bind('celular')" class="c-input" type="tel" inputmode="tel" maxlength="10" autocomplete="tel" :placeholder="tr('10 dígitos')" @input="form.celular = form.celular.replace(/\D/g, '').slice(0, 10)" />
                <small v-if="err('celular')" class="cp-err">{{ err('celular') }}</small>
              </label>
              <label class="c-label">{{ tr('Correo de acceso') }}
                <input v-model="form.email" v-bind="v.bind('email')" class="c-input" type="email" inputmode="email" maxlength="255" autocomplete="email" autocapitalize="off" spellcheck="false" :placeholder="tr('nombre@correo.com')" />
                <small v-if="err('email')" class="cp-err">{{ err('email') }}</small>
              </label>
              <label class="c-label"><span>{{ tr('Nueva contraseña') }} <small class="cp-muted">{{ cambiaCorreo ? tr('(obligatoria al cambiar el correo)') : tr('(opcional)') }}</small></span>
                <input v-model="form.password" v-bind="v.bind('password')" class="c-input" type="password" minlength="8" maxlength="128" autocomplete="new-password" :placeholder="tr('Mínimo 8 caracteres')" />
                <small v-if="err('password')" class="cp-err">{{ err('password') }}</small>
                <PasswordRules :password="form.password" :confirm="form.password_confirmation" optional />
              </label>
              <label class="c-label">{{ tr('Confirmar contraseña') }}
                <input v-model="form.password_confirmation" v-bind="v.bind('password_confirmation')" class="c-input" type="password" maxlength="128" autocomplete="new-password" />
                <small v-if="err('password_confirmation')" class="cp-err">{{ err('password_confirmation') }}</small>
              </label>
              <label v-if="cambiaCorreo || form.password" class="c-label">{{ tr('Contraseña actual') }}
                <input v-model="form.password_actual" v-bind="v.bind('password_actual')" class="c-input" type="password" maxlength="128" autocomplete="current-password" :placeholder="tr('La que usas para entrar')" />
                <small v-if="err('password_actual')" class="cp-err">{{ err('password_actual') }}</small>
              </label>
            </div>
          </div>
        </section>

        <MiCredencialCard class="cp-card" endpoint="/api/coach/mi-credencial" />

        <FfSaveBar
          :sucio="hayCambios"
          :guardando="guardando"
          :errores="camposConError"
          :titulo="tr('¿Listo?')"
          :descripcion="tr('Revisa tus datos y guarda los cambios.')"
          :descripcion-sucio="tr('Guárdalos para que se vean en tu perfil.')"
        />
      </form>
    </div>
    </template>
  </section>
</template>

<style scoped>
/* Credencial: portada arriba, foto encima de su orilla y los datos sobre fondo liso (igual que el perfil del socio) */
.cp-hero { position: relative; display: grid; grid-template-columns: 148px minmax(0, 1fr) minmax(280px, 380px); align-items: start; gap: 0 24px; margin-bottom: var(--c-gap); padding: 0 28px 24px; overflow: hidden; border: 1px solid var(--c-borde); border-radius: var(--c-r-lg); background: var(--c-s1); }
.cp-portada { position: relative; grid-column: 1 / -1; height: clamp(170px, 21vw, 260px); margin: 0 -28px; background: var(--c-s3); }
.cp-portada.sin-foto { background: radial-gradient(60% 130% at 88% 0%, color-mix(in srgb, var(--c-acento) 55%, transparent), transparent 70%), radial-gradient(55% 140% at 10% 100%, color-mix(in srgb, var(--c-accion) 75%, transparent), transparent 72%), var(--c-s3); }
.cp-portada > img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cp-portada-botones { position: absolute; top: 14px; right: 14px; display: flex; gap: 8px; }
.cp-portada-botones button { display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 16px; border: 0; border-radius: 99px; background: color-mix(in srgb, var(--c-s1) 88%, transparent); color: var(--c-titulo); font: 600 .88rem/1 var(--c-font-texto); cursor: pointer; transition: background-color .2s; }
.cp-portada-botones button:hover { background: var(--c-s1); }
.cp-portada-botones button:focus-visible, .cp-avatar:focus-visible, .cp-faltan button:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 3px; }
.cp-portada-botones svg, .cp-avatar-cam svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.cp-avatar { position: relative; width: 148px; height: 148px; margin-top: -74px; padding: 5px; border: 0; border-radius: 50%; background: conic-gradient(var(--c-acento) calc(var(--p) * 1%), color-mix(in srgb, var(--c-texto) 24%, var(--c-s1)) 0); box-shadow: 0 0 0 5px var(--c-s1); cursor: pointer; transition: scale .3s var(--c-ease); }
.cp-avatar:hover { scale: 1.04; }
.cp-avatar-img { display: grid; place-items: center; width: 100%; height: 100%; overflow: hidden; border-radius: 50%; background: var(--c-s3); color: var(--c-titulo); font: 700 2.6rem/1 var(--c-font-titulo); }
.cp-avatar-img img { width: 100%; height: 100%; object-fit: cover; }
.cp-avatar-cam { position: absolute; right: 0; bottom: 2px; display: grid; place-items: center; width: 40px; height: 40px; border: 3px solid var(--c-s1); border-radius: 50%; background: var(--c-accion); color: var(--c-on-accion); }
.cp-quien { display: grid; justify-items: start; gap: 6px; min-width: 0; padding-top: 18px; }
.cp-quien h2 { margin: 0; color: var(--c-titulo); font: 600 1.8rem/1.15 var(--c-font-titulo); overflow-wrap: anywhere; }
.cp-quien p { margin: 0; color: var(--c-texto-2); font-size: var(--c-fs-md); }
.cp-foto-acc .c-btn { margin-left: -12px; }
.cp-lado { display: grid; gap: 10px; margin-top: 18px; padding: 16px; border-radius: var(--c-r-md); background: var(--c-s2); }
.cp-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; }
.cp-stats > div { display: flex; flex-direction: column-reverse; justify-content: flex-end; gap: 4px; }
.cp-stats dt { color: var(--c-texto-3); font-size: .78rem; line-height: 1.25; }
.cp-stats dd { margin: 0; color: var(--c-titulo); font: 700 1.5rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.cp-avance { display: flex; justify-content: space-between; color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.cp-avance b { color: var(--c-titulo); }
.cp-barra { height: 8px; overflow: hidden; border-radius: 99px; background: var(--c-borde-fuerte); }
.cp-barra i { display: block; height: 100%; border-radius: inherit; background: var(--c-acento); transform-origin: left; transition: transform .8s var(--c-ease); }
.cp-faltan { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.cp-faltan small { color: var(--c-texto-3); font-size: .78rem; }
.cp-faltan button { min-height: 32px; padding: 0 11px; border: 0; border-radius: 99px; background: color-mix(in srgb, var(--c-acento) 15%, transparent); color: var(--c-titulo); font: 600 .8rem/1 var(--c-font-texto); cursor: pointer; }
.cp-faltan button:hover { background: color-mix(in srgb, var(--c-acento) 28%, transparent); }

.cp-layout .c-label { align-content: start; }
.cp-layout { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: var(--c-gap); align-items: start; }
.cp-aside { position: sticky; top: calc(var(--sh-bar-h, 68px) + 18px); z-index: 3; }
.cp-content { display: grid; gap: var(--c-gap); min-width: 0; }
.cp-card { scroll-margin-top: calc(var(--sh-bar-h, 68px) + 18px); }
.cp-dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--c-sp-5); margin: 0; }
.cp-dl > div { min-width: 0; }
.cp-dl dt { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.cp-dl dd { margin: 4px 0 0; color: var(--c-titulo); font-weight: 600; overflow-wrap: anywhere; }
.cp-dl .mono { font-variant-numeric: tabular-nums; letter-spacing: .03em; }
.cp-card .cp-sub { margin: var(--c-sp-5) 0 var(--c-sp-3); font-size: 1.05rem; }
.cp-sedes { display: grid; gap: 10px; }
.cp-sede { padding: var(--c-sp-4); border-radius: var(--c-r-md); background: var(--c-s2); }
.cp-sede header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.cp-sede header strong { color: var(--c-titulo); }
.cp-general { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; margin: 0; color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.cp-general b { color: var(--c-titulo); font: 600 1.35rem/1.1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.cp-general + .cp-semana { margin-top: 12px; }
.cp-semana { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.cp-semana li { display: grid; align-content: start; justify-items: center; gap: 6px; padding: 12px 4px; border-radius: var(--c-r-sm); background: var(--c-s1); color: var(--c-texto-2); font-size: var(--c-fs-sm); text-align: center; }
.cp-semana b { color: var(--c-titulo); font-weight: 600; line-height: 1.4; font-variant-numeric: tabular-nums; }
.cp-semana .hoy { box-shadow: inset 0 0 0 2px var(--c-acento); }
.cp-semana .hoy span { color: var(--c-acento); font-weight: 700; }
.cp-semana .libre small { color: var(--c-texto-3); font-size: .78rem; }

/* Vista previa de la ficha pública */
.cp-previa { position: relative; display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 0 18px; padding: 0 20px 20px; overflow: hidden; border-radius: var(--c-r-md); background: var(--c-s2); }
.cp-previa-portada { grid-column: 1 / -1; height: 110px; margin: 0 -20px; background: linear-gradient(120deg, color-mix(in srgb, var(--c-accion) 70%, var(--c-s2)), color-mix(in srgb, var(--c-acento) 60%, var(--c-s2))); }
.cp-previa-portada img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cp-previa-foto { display: grid; place-items: center; width: 96px; height: 96px; margin-top: -34px; overflow: hidden; border: 4px solid var(--c-s2); border-radius: 50%; background: var(--c-s3); color: var(--c-titulo); font: 700 1.6rem/1 var(--c-font-titulo); }
.cp-previa-foto img { width: 100%; height: 100%; object-fit: cover; }
.cp-previa-txt { display: grid; gap: 8px; min-width: 0; padding-top: 14px; }
.cp-previa-txt strong { color: var(--c-titulo); font: 600 1.3rem/1.2 var(--c-font-titulo); overflow-wrap: anywhere; }
.cp-previa-txt small { color: var(--c-acento); font-size: var(--c-fs-sm); font-weight: 600; }
.cp-previa-txt p { margin: 0; color: var(--c-texto-2); line-height: 1.55; white-space: pre-line; overflow-wrap: anywhere; }
.cp-previa-red { display: flex; flex-wrap: wrap; gap: 6px 18px; color: var(--c-texto-2); font-size: var(--c-fs-sm); overflow-wrap: anywhere; }
.cp-previa-red b { color: var(--c-titulo); }
.cp-muted { margin: 0; color: var(--c-texto-3); font-weight: 500; }
.cp-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.cp-esp { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px; border: 1px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s2); transition: border-color .2s, box-shadow .2s; }
.cp-esp .c-chip button { margin-left: 4px; padding: 0 2px; border: 0; background: transparent; color: inherit; font-size: 1rem; line-height: 1; cursor: pointer; }
.cp-esp-input { flex: 1; min-width: 160px; }
.cp-sug { margin-top: 6px; }
.cp-count { float: right; color: var(--c-texto-3); font-weight: 500; }
.cp-err { color: var(--m-coral); font-weight: 600; }
.cp-switch { min-height: 44px; }
@media (max-width: 980px) {
  .cp-layout { grid-template-columns: minmax(0, 1fr); }
  .cp-aside { position: static; }
  .cp-hero { grid-template-columns: 124px minmax(0, 1fr); gap: 0 18px; padding: 0 20px 20px; }
  .cp-portada { margin: 0 -20px; }
  .cp-avatar { width: 124px; height: 124px; margin-top: -62px; }
  .cp-lado { grid-column: 1 / -1; }
}
@media (max-width: 640px) {
  .cp-two { grid-template-columns: minmax(0, 1fr); }
  .cp-hero { grid-template-columns: minmax(0, 1fr); padding: 0 16px 16px; }
  .cp-portada { height: 150px; margin: 0 -16px; }
  .cp-avatar { width: 104px; height: 104px; margin-top: -52px; }
  .cp-quien { padding-top: 12px; }
  .cp-semana { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .cp-previa { grid-template-columns: minmax(0, 1fr); padding: 0 16px 16px; }
  .cp-previa-portada { margin: 0 -16px; }
  .cp-dl { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-4); }
}
</style>
