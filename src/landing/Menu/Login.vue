<script setup lang="ts">
import { usarRegion } from '@/utils/region';
import { esTelefono } from '@/utils/paises';
import FondoVivo from '@/landing/components/FondoVivo.vue';
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { CLAVE_AVISO_SESION_EXPIRADA } from '@/utils/sesionCaducada'
import { esEquipoCompartido, marcarEquipoCompartido } from '@/utils/equipoCompartido'
import { tx } from '@/composables/useUiLang'
import LangSwitch from '@/components/ui/LangSwitch.vue'
import InstallAppButton from '@/pwa/InstallAppButton.vue'
import { dashboardRoutes, safeRedirectFor } from '@/router'

interface LoginResponse {
  message: string
  token: string
  token_type: string
  rol: string
  gimnasio?: { pais?: string; moneda?: string; zona_horaria?: string } | null
  usuario: {
    id: number
    nombre: string
    propietario: string
    email: string
    logo: string | null
    fondo: string | null
    sedes: Array<Record<string, unknown>>
  }
}

const router = useRouter()
const route = useRoute()

const email = ref('')
const onIdentifierInput = () => {
  const value = email.value.trim()
  if (!value.includes('@') && /^[0-9+()\s-]+$/.test(value)) {
    // Teléfono de cualquier país: dígitos con «+» opcional al inicio.
    email.value = (value.startsWith('+') ? '+' : '') + value.replace(/\D/g, '').slice(0, 15)
  }
}

const password = ref('')
// Verificación en dos pasos (dueño y Admin con 2FA activa): el servidor responde 428 REQUIERE_2FA.
const pideCodigo2fa = ref(false)
const codigo2fa = ref('')
// Mismo correo y contraseña en varias cuentas (p. ej. entrenador y socio): el servidor responde 409 ELEGIR_CUENTA.
interface CuentaOpcion { clave: string; tipo: string; nombre: string; gimnasio: string }
const cuentas = ref<CuentaOpcion[]>([])
const cuentaElegida = ref('')
const textoTipo = (tipo: string) => ({
  Member: tx('Socio', 'Member'), GYM_ACCOUNT: tx('Cuenta del gimnasio', 'Gym account'), GYM_ADMIN: tx('Administrador', 'Administrator'),
  GYM_MANAGER: tx('Gerente', 'Manager'), GYM_COACH: tx('Entrenador', 'Trainer'), GYM_RECEPCIONIST: tx('Recepción', 'Front desk'),
}[tipo] ?? tx('Personal', 'Staff'))
const elegirCuenta = (clave: string) => { cuentaElegida.value = clave; void handleSubmit() }
const olvidarCuentas = () => { cuentas.value = []; cuentaElegida.value = ''; pideCodigo2fa.value = false; codigo2fa.value = '' }
const showPassword = ref(false)
const errorMessage = ref('')
const aviso = ref('')
const successMessage = ref('')
const loading = ref(false)
// Equipo compartido (recepción): se recuerda por dispositivo; al cerrar sesión desvincula el push del usuario.
const equipoCompartido = ref(esEquipoCompartido())

// Aviso de sesión vencida: lo deja src/utils/sesionCaducada.ts antes de redirigir aquí.
if (sessionStorage.getItem(CLAVE_AVISO_SESION_EXPIRADA)) {
  sessionStorage.removeItem(CLAVE_AVISO_SESION_EXPIRADA)
  aviso.value = tx('Tu sesión expiró por seguridad. Inicia sesión de nuevo.', 'Your session expired for security. Please sign in again.')
}

// Recién registrado: el correo ya viene escrito. Viaja en el historial, nunca en la dirección.
const recien = typeof window.history.state?.correo === 'string' ? window.history.state.correo as string : ''
if (recien) email.value = recien

const clearMessages = () => {
  aviso.value = ''
  errorMessage.value = ''
  successMessage.value = ''
}

const handleSubmit = async () => {
  if (loading.value) return
  clearMessages()

  const identifier = email.value.trim()
  if (!identifier.includes('@') && !esTelefono(identifier)) {
    errorMessage.value = tx('Ingresa el celular con la clave de tu país, sin letras.', 'Enter the phone number with your country code, no letters.')
    return
  }
  if (identifier.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
    errorMessage.value = tx('Escribe un correo electrónico válido.', 'Enter a valid email address.')
    return
  }

  loading.value = true
  let sessionSaved = false

  try {
    const apiUrl = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '')
    if (!apiUrl) throw new Error('No está configurada la URL del servidor.')

    const response = await fetch(`${apiUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        email: identifier.includes('@') ? identifier.toLowerCase() : identifier,
        password: password.value,
        ...(pideCodigo2fa.value && codigo2fa.value.trim() ? { codigo_2fa: codigo2fa.value.trim() } : {}),
        ...(cuentaElegida.value ? { cuenta: cuentaElegida.value } : {})
      })
    })

    const data = await response.json().catch(() => ({}))
    if (response.status === 429) {
      // LOGIN_BLOQUEADO (límite por cuenta) trae los minutos exactos; el throttle por IP no trae mensaje.
      errorMessage.value = data.codigo === 'LOGIN_BLOQUEADO' && data.message
        ? String(data.message)
        : tx('Demasiados intentos fallidos. Espera 1 minuto e intenta de nuevo.', 'Too many failed attempts. Wait 1 minute and try again.')
      return
    }
    if (response.status === 409 && data.codigo === 'ELEGIR_CUENTA' && Array.isArray(data.cuentas)) {
      cuentas.value = data.cuentas
      cuentaElegida.value = ''
      return
    }
    if (response.status === 428 && data.codigo === 'REQUIERE_2FA') {
      pideCodigo2fa.value = true
      successMessage.value = tx('Escribe el código de 6 dígitos de tu app de autenticación (o un código de respaldo).', 'Enter the 6-digit code from your authenticator app (or a backup code).')
      return
    }
    if (!response.ok) {
      if (data.codigo === 'CODIGO_2FA_INVALIDO') codigo2fa.value = ''
      errorMessage.value = data.message || 'Correo, celular o contraseña incorrectos.'
      return
    }

    const result = data as LoginResponse
    const role = String(result.rol ?? '').trim()
    const routeName = dashboardRoutes[role]
    if (!result.token || !role || !routeName) {
      errorMessage.value = tx('La respuesta del servidor no contiene una sesión válida.', 'The server response has no valid session.')
      return
    }
    if (!router.hasRoute(routeName)) {
      errorMessage.value = tx('Tu cuenta no tiene un panel disponible. Contacta al administrador de tu gimnasio.', 'Your account has no panel available. Contact your gym administrator.')
      return
    }

    const rawUser = (result.usuario || {}) as Record<string, any>
    const person = (rawUser.usuario && typeof rawUser.usuario === 'object' ? rawUser.usuario : rawUser) as Record<string, any>
    const branches = (Array.isArray(person.sedes) ? person.sedes : Array.isArray(rawUser.sedes) ? rawUser.sedes : []) as Array<Record<string, unknown>>
    const validBranches = branches.filter(s => Number.isInteger(Number(s.ID_Sede ?? s.id_sede ?? s.sede_id)) && Number(s.ID_Sede ?? s.id_sede ?? s.sede_id) > 0)
    const normalizedBranches = validBranches.map(s => ({
      ...s,
      ID_Sede: Number(s.ID_Sede ?? s.id_sede ?? s.sede_id),
      Sede_Colonia: String(s.Sede_Colonia ?? s.nombre ?? s.nombre_sede ?? '')
    }))
    const preferred = Number(person.ID_Sede ?? person.sede_id ?? rawUser.ID_Sede ?? rawUser.sede_id ?? 0)
    const chosen = normalizedBranches.find(s => Number(s.ID_Sede) === preferred) || normalizedBranches[0] || null
    const sessionUser = {
      ...rawUser,
      ...person,
      sedes: normalizedBranches,
      ID_Sede: chosen?.ID_Sede ?? (preferred > 0 && !normalizedBranches.length ? preferred : null)
    }

    const selectedId = Number(sessionUser.ID_Sede || 0)
    if (['GYM_ADMIN', 'GYM_MANAGER', 'GYM_RECEPCIONIST', 'GYM_COACH'].includes(role) && selectedId <= 0) {
      errorMessage.value = tx('Tu cuenta no tiene una sede asignada. Pide al propietario que revise tu asignación.', 'Your account has no branch assigned. Ask the owner to check your assignment.')
      return
    }

    for (const storage of [sessionStorage, localStorage]) storage.removeItem('selected_sede_id')
    if (selectedId > 0) {
      sessionStorage.setItem('selected_sede_id', String(selectedId))
      localStorage.setItem('selected_sede_id', String(selectedId))
    }
    // La sesión nueva arranca con actividad "ahora". Si quedaba un last_activity_timestamp viejo
    // en localStorage (sesión anterior expirada o pestaña cerrada), el monitor de inactividad de
    // App.vue lo veía al primer afterEach, cerraba la sesión y mandaba a '/'.
    const now = String(Date.now())
    sessionStorage.setItem('last_activity_timestamp', now)
    localStorage.setItem('last_activity_timestamp', now)
    marcarEquipoCompartido(equipoCompartido.value)
    sessionStorage.setItem('auth_token', result.token)
    sessionStorage.setItem('user_role', role)
    sessionStorage.setItem('gym_account', JSON.stringify(sessionUser))
    usarRegion(result.gimnasio)
    localStorage.removeItem('user_role')
    sessionSaved = true

    successMessage.value = `Bienvenido a ${String(person.nombre ?? rawUser.nombre ?? 'SAHWA')}.`

    const redirect = safeRedirectFor(role, route.query.redirect)
    const target = redirect ?? { name: routeName }

    let failure = await router.replace(target)
    if (failure) {
      failure = await router.push(target)
    }
    if (failure) {
      window.location.assign(typeof target === 'string' ? target : router.resolve(target).href)
    }
  } catch (error) {
    console.error('Error al iniciar sesión:', error)
    if (sessionSaved) {
      errorMessage.value = ''
      const fallbackRoute = dashboardRoutes[String(sessionStorage.getItem('user_role') || '')]
      if (fallbackRoute && router.hasRoute(fallbackRoute)) {
        void router.replace({ name: fallbackRoute })
        return
      }
    }
    errorMessage.value = error instanceof Error && error.message === 'No está configurada la URL del servidor.'
      ? error.message
      : tx('No se pudo completar el inicio de sesión. Intenta nuevamente.', 'Sign-in could not be completed. Please try again.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="ff-auth luz-menta">
    <FondoVivo :tono="['menta', 'azul']" />
    <header class="topbar">
      <router-link :to="{name:'home'}" class="brand" :aria-label="tx('SAHWA - Inicio', 'SAHWA - Home')">
        <img src="../../assets/logo-sahwa.svg" alt="SAHWA" class="brand-logo">
        <span>SAHWA</span>
      </router-link>
      <LangSwitch class="auth-lang" />
      <router-link :to="{name:'home'}" class="back-link" :aria-label="tx('Volver al inicio', 'Back to home')">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m14.5 17-5-5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>{{ tx('Volver al inicio', 'Back to home') }}</span>
      </router-link>
    </header>
    <main class="auth-main">
      <div class="auth-layout con-foto">
        <section class="auth-aside">
          <picture>
            <source media="(max-width: 959px)" srcset="@/assets/portada/acceso/login-movil.webp" width="1300" height="910">
            <img class="auth-foto" src="@/assets/portada/acceso/login.webp" alt="" width="1400" height="1750" fetchpriority="high">
          </picture>
          <div class="aside-content">
            <h1>
              {{ tx('Entrena, reserva', 'Train, book') }}
              <span>{{ tx('y supera tus metas.', 'and beat your goals.') }}</span>
            </h1>
            <p class="aside-description">
              {{ tx('Tus clases, tus rutinas y tu progreso te esperan en tu cuenta.', 'Your classes, routines and progress are waiting in your account.') }}
            </p>
            <div class="features">
              <div class="feature">
                <div class="feature-icon">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="1.7"/>
                    <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                  </svg>
                </div>
                <div>
                  <strong>{{ tx('Clases grupales', 'Group classes') }}</strong>
                  <span>{{ tx('Consulta horarios y reserva tu lugar en segundos.', 'Check schedules and book your spot in seconds.') }}</span>
                </div>
              </div>
              <div class="feature">
                <div class="feature-icon">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <div>
                  <strong>{{ tx('Rutinas de entrenadores', 'Trainer routines') }}</strong>
                  <span>{{ tx('Planifica tu semana con el apoyo de tu equipo.', 'Plan your week with your team\'s support.') }}</span>
                </div>
              </div>
              <div class="feature">
                <div class="feature-icon">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4 17 9.5 11.5l3.5 3.5L20 7.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M14.5 7.5H20V13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <div>
                  <strong>{{ tx('Tu progreso al día', 'Your progress, up to date') }}</strong>
                  <span>{{ tx('Todo tu avance reunido en un solo lugar.', 'All your progress in one place.') }}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section class="auth-panel">
          <div class="form-container">
            <div class="form-header">
              <h2>{{ tx('Inicia', 'Sign') }} <span>{{ tx('sesión', 'in') }}</span></h2>
              <p>{{ tx('Qué gusto verte de nuevo.', 'Good to see you again.') }}</p>
            </div>
            <form class="auth-form" @submit.prevent="handleSubmit">
              <div v-if="aviso" class="alert alert-aviso" role="status">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/>
                  <path d="M12 7v5.2l3.2 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span>{{ aviso }}</span>
              </div>
              <div class="input-group">
                <label for="email">{{ tx('Correo o celular', 'Email or phone') }}</label>
                <div class="input-wrapper">
                  <svg class="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" stroke-width="1.7"/>
                    <path d="m4 7 8 6 8-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                  <input
                    id="email"
                    v-model="email"
                    type="text"
                    autocomplete="username"
                    :placeholder="tx('tu@correo.com o tu celular', 'you@email.com or your phone')"
                    required
                    @input="onIdentifierInput(); olvidarCuentas(); clearMessages()"
                  >
                </div>
              </div>
              <div class="input-group">
                <div class="label-row">
                  <label for="password">{{ tx('Contraseña', 'Password') }}</label>
                  <router-link :to="{name:'recover-password'}" class="forgot-link">
                    {{ tx('¿La olvidaste?', 'Forgot it?') }}
                  </router-link>
                </div>
                <div class="input-wrapper">
                  <svg class="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" stroke-width="1.7"/>
                    <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                  </svg>
                  <input
                    id="password"
                    v-model="password"
                    :type="showPassword?'text':'password'"
                    autocomplete="current-password"
                    :placeholder="tx('Ingresa tu contraseña', 'Enter your password')"
                    required
                    @input="olvidarCuentas(); clearMessages()"
                  >
                  <button
                    type="button"
                    class="password-toggle"
                    :aria-label="showPassword?tx('Ocultar contraseña', 'Hide password'):tx('Mostrar contraseña', 'Show password')"
                    @click="showPassword=!showPassword"
                  >
                    <svg v-if="!showPassword" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" stroke-width="1.7"/>
                      <circle cx="12" cy="12" r="2.7" stroke="currentColor" stroke-width="1.7"/>
                    </svg>
                    <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M3 3l18 18M10.6 6.15A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a14.7 14.7 0 0 1-2.3 2.9M6.2 6.2C3.9 7.8 2.5 12 2.5 12s3.5 6 9.5 6a10 10 0 0 0 3.1-.5M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                </div>
              </div>
              <div v-if="cuentas.length" class="cuentas" role="group" aria-labelledby="cuentas-titulo">
                <p id="cuentas-titulo">{{ tx('Tienes varias cuentas con estos datos. ¿Con cuál entras?', 'You have several accounts with these details. Which one?') }}</p>
                <button v-for="c in cuentas" :key="c.clave" type="button" :class="{ activa: cuentaElegida === c.clave }" :aria-pressed="cuentaElegida === c.clave" :disabled="loading" @click="elegirCuenta(c.clave)">
                  <strong>{{ textoTipo(c.tipo) }}</strong>
                  <span>{{ c.tipo === 'GYM_ACCOUNT' ? c.nombre : [c.nombre, c.gimnasio].filter(Boolean).join(' · ') }}</span>
                </button>
              </div>
              <div v-if="pideCodigo2fa" class="input-group">
                <label for="codigo2fa">{{ tx('Código de verificación', 'Verification code') }}</label>
                <div class="input-wrapper">
                  <input
                    id="codigo2fa"
                    v-model="codigo2fa"
                    type="text"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    maxlength="12"
                    :placeholder="tx('123456', '123456')"
                    required
                    @input="clearMessages"
                  >
                </div>
              </div>
              <label class="shared-device">
                <input v-model="equipoCompartido" type="checkbox">
                <span>
                  <strong>{{ tx('Equipo compartido', 'Shared device') }}</strong>
                  <small v-if="equipoCompartido">{{ tx('Recepción o computadora de uso común: al cerrar sesión, este equipo deja de recibir tus notificaciones.', 'Front desk or shared computer: when you sign out, this device stops receiving your notifications.') }}</small>
                </span>
              </label>
              <div v-if="errorMessage" class="alert alert-error" role="alert">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/>
                  <path d="M12 7.8v5.4M12 16.5h.01" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
                </svg>
                <span>{{errorMessage}}</span>
              </div>
              <div v-if="successMessage" class="alert alert-success" role="status">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/>
                  <path d="m8 12 2.6 2.6 5.4-5.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span>{{successMessage}}</span>
              </div>
              <button type="submit" class="auth-submit" :disabled="loading">
                <span>{{ loading ? tx('Iniciando sesión...', 'Signing in...') : tx('Iniciar sesión', 'Sign in') }}</span>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M5 12h14M14 7l5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              <div class="auth-nuevos">
                <span>{{ tx('¿Aún no tienes cuenta?', 'No account yet?') }}</span>
                <router-link :to="{ name: 'record' }">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.8 3.4-5.8 7-5.8s6.4 2 7 5.8"/></svg>
                  {{ tx('Soy socio', 'I am a member') }}
                </router-link>
                <router-link :to="{ name: 'registrar-gimnasio' }">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9v6M6.5 6.5v11M17.5 6.5v11M21 9v6M6.5 12h11"/></svg>
                  {{ tx('Tengo un gimnasio', 'I have a gym') }}
                </router-link>
              </div>
            </form>
            <div class="pwa-install-slot">
              <InstallAppButton />
            </div>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
