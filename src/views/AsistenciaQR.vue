<script setup lang="ts">
import { textoSeguro } from '@/utils/erroresApi';
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { tx } from '@/composables/useUiLang';
import { BIOMETRIA } from '@/config/funciones';
import { esTelefono } from '@/utils/paises';
import { firmarConPasskey, mensajeErrorPasskey, passkeysSoportadas } from '@/utils/passkeys';

const route = useRoute();

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const sedeId = Number(route.query.sede || 0);

const estado = ref<'cargando' | 'login' | 'elegir' | 'ok' | 'duplicado' | 'aviso' | 'error'>('cargando');
// Confirmación con huella/rostro del teléfono (passkey): solo si el socio ya registró una y el navegador la admite.
const tokenSesion = ref('');
const huellaError = ref('');
const huellaCargando = ref(false);
const titulo = ref(tx('Verificando asistencia...', 'Checking you in...'));
const mensaje = ref(tx('Un momento por favor.', 'One moment, please.'));
// El servidor pide la ubicación solo si la sucursal está marcada en el mapa: el QR impreso no se puede usar desde casa.
const reintentar = ref<(() => Promise<void>) | null>(null);
class ErrorUbicacion extends Error {}

const ubicacionActual = () => new Promise<{ lat: number; lng: number; precision: number }>((ok, mal) => {
  if (!navigator.geolocation) { mal(new ErrorUbicacion(tx('Este teléfono no comparte su ubicación. Pide a recepción que registre tu entrada.', 'This phone does not share its location. Ask reception to check you in.'))); return; }
  navigator.geolocation.getCurrentPosition(
    (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) }),
    (e) => mal(new ErrorUbicacion(e.code === 1
      ? tx('Permite la ubicación de esta página en tu navegador para confirmar que estás en la sucursal, o pide a recepción que registre tu entrada.', 'Allow location for this page in your browser to confirm you are at the branch, or ask reception to check you in.')
      : tx('No pudimos leer tu ubicación. Activa el GPS e intenta de nuevo, o pide a recepción que registre tu entrada.', 'We could not read your location. Turn on GPS and try again, or ask reception to check you in.'))),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
  );
});

/** Registra la entrada; si el servidor pide la ubicación, la obtiene y repite el envío. */
const enviarEntrada = async (ruta: string, token: string, cuerpo: Record<string, unknown>) => {
  const enviar = async (extra = {}) => {
    const res = await fetch(`${API}/api/member/${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sede_id: sedeId, ...cuerpo, ...extra }),
    });
    return { res, data: await res.json().catch(() => ({})) };
  };
  let r = await enviar();
  if (r.data?.codigo === 'UBICACION_REQUERIDA') {
    mensaje.value = tx('Permite tu ubicación para confirmar que estás en la sucursal.', 'Allow your location to confirm you are at the branch.');
    r = await enviar(await ubicacionActual());
  }
  if (['UBICACION_REQUERIDA', 'FUERA_DE_SUCURSAL'].includes(r.data?.codigo)) throw new ErrorUbicacion(r.data.message);
  return r;
};

const mostrarFallo = (e: unknown, otraVez: () => Promise<void>) => {
  estado.value = 'error';
  titulo.value = tx('No se pudo registrar', 'Check-in failed');
  mensaje.value = e instanceof ErrorUbicacion ? e.message : textoSeguro(e, tx('Intenta escanear nuevamente o acude a recepción.', 'Scan again or go to reception.'));
  reintentar.value = e instanceof ErrorUbicacion ? otraVez : null;
};
const sedeNombre = ref('');
const gymNombre = ref('SAHWA');
const logoUrl = ref<string | null>(null);
const estatusMembresia = ref('');

// Mini-login cuando la cámara abre una pestaña nueva sin sessionStorage
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const loginLoading = ref(false);
const loginError = ref('');

/** Nombre de la sucursal del cartel. */
const lugar = () => sedeNombre.value || `${tx('Sede', 'Branch')} ${sedeId}`;

const cargarInfoSede = async () => {
  if (!Number.isInteger(sedeId) || sedeId <= 0) return;
  try {
    const res = await fetch(`${API}/api/public/sucursales`, { headers: { Accept: 'application/json' } });
    const data = await res.json().catch(() => []);
    const lista = Array.isArray(data) ? data : (data?.data || []);
    const encontrada = lista.find((s: any) => Number(s.ID_Sede) === sedeId);
    if (encontrada) {
      sedeNombre.value = encontrada.Nombre_Sede || '';
      gymNombre.value = encontrada.Nombre_Gym || 'SAHWA';
      logoUrl.value = typeof encontrada.logo_url === 'string' && encontrada.logo_url ? encontrada.logo_url : null;
    }
  } catch { /* No bloquea el flujo */ }
};

const registrarAsistencia = async (token: string) => {
  estado.value = 'cargando';
  reintentar.value = null;
  titulo.value = tx('Registrando asistencia...', 'Checking you in...');
  mensaje.value = tx(`Confirmando tu entrada en ${lugar()}.`, `Confirming your entry at ${lugar()}.`);

  try {
    const { res, data } = await enviarEntrada('asistencia-qr', token, {});
    await mostrarResultado(res, data);
  } catch (e) {
    mostrarFallo(e, () => registrarAsistencia(token));
  }
};

const mostrarResultado = async (res: Response, data: any) => {
  {
    if (res.status === 401) {
      estado.value = 'login';
      titulo.value = tx('Inicia sesión para registrar', 'Sign in to check in');
      mensaje.value = tx(`Escaneaste el QR de ${lugar()}. Escribe tus datos de socio para marcar tu entrada.`, `You scanned the QR at ${lugar()}. Enter your member details to check in.`);
      return;
    }

    if (!res.ok) {
      throw new Error(data?.message || `Error HTTP ${res.status}`);
    }

    sedeNombre.value = data.sede_nombre || sedeNombre.value;
    gymNombre.value = data.gimnasio || gymNombre.value;
    estatusMembresia.value = data.estatus || '';

    if (data.bloqueado) {
      // Bloqueo en torniquete por morosidad: no se registró la asistencia.
      estado.value = 'error';
      titulo.value = tx('Acceso denegado', 'Access denied');
      mensaje.value = data.aviso || data.mensaje || tx('Tu membresía tiene un pago pendiente. Acude a recepción.', 'Your membership has a pending payment. Go to reception.');
    } else if (data.duplicado) {
      estado.value = 'duplicado';
      titulo.value = tx('Asistencia ya registrada', 'Already checked in');
      mensaje.value = data.mensaje || tx('Ya registraste tu asistencia hoy.', 'You already checked in today.');
    } else if (data.permitido) {
      estado.value = 'ok';
      titulo.value = tx('¡Asistencia registrada!', 'You are checked in!');
      mensaje.value = tx(`Te damos la bienvenida a ${lugar()}. ¡Buen entrenamiento!`, `Welcome to ${lugar()}. Have a great workout!`);
    } else {
      estado.value = 'aviso';
      titulo.value = tx('Asistencia con aviso de pago', 'Checked in, payment pending');
      mensaje.value = data.aviso || tx('Tu membresía presenta un pago pendiente. Acude a recepción.', 'Your membership has a pending payment. Go to reception.');
    }
  }
};

/** Si el socio tiene passkeys y el navegador las admite, le ofrece confirmar con su huella; si no, registra directo. */
const elegirMetodo = async (token: string) => {
  tokenSesion.value = token;
  if (BIOMETRIA && passkeysSoportadas()) {
    try {
      const res = await fetch(`${API}/api/passkeys`, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.passkeys) && data.passkeys.length > 0) {
        estado.value = 'elegir';
        titulo.value = tx('Confirma tu entrada', 'Confirm your entry');
        mensaje.value = tx(`Usa la huella o el rostro de tu teléfono para entrar en ${lugar()}.`, `Use your phone’s fingerprint or face to enter ${lugar()}.`);
        return;
      }
    } catch { /* sin passkeys: registro normal */ }
  }
  await registrarAsistencia(token);
};

const confirmarConHuella = async () => {
  if (huellaCargando.value) return;
  huellaCargando.value = true;
  huellaError.value = '';
  const cabeceras = { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${tokenSesion.value}` };
  try {
    const rOpc = await fetch(`${API}/api/member/asistencia-huella/opciones`, { method: 'POST', headers: cabeceras, body: JSON.stringify({ sede_id: sedeId }) });
    const opciones = await rOpc.json().catch(() => ({}));
    if (!rOpc.ok) throw new Error(opciones?.message || `Error HTTP ${rOpc.status}`);
    const firma = await firmarConPasskey(opciones);
    estado.value = 'cargando';
    titulo.value = tx('Registrando asistencia...', 'Checking you in...');
    const { res, data } = await enviarEntrada('asistencia-huella', tokenSesion.value, { ...firma });
    await mostrarResultado(res, data);
  } catch (e) {
    if (e instanceof ErrorUbicacion) { mostrarFallo(e, () => registrarAsistencia(tokenSesion.value)); return; }
    estado.value = 'elegir';
    huellaError.value = e instanceof DOMException ? mensajeErrorPasskey(e) : textoSeguro(e, mensajeErrorPasskey(e));
  } finally {
    huellaCargando.value = false;
  }
};

const iniciarYRegistrar = async (cuenta = '') => {
  if (loginLoading.value) return;
  loginError.value = '';

  const identifier = email.value.trim();
  if (!identifier.includes('@') && !esTelefono(identifier)) {
    loginError.value = tx('Escribe tu celular o tu correo.', 'Enter your phone or email.');
    return;
  }
  if (identifier.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
    loginError.value = tx('Escribe un correo electrónico válido.', 'Enter a valid email.');
    return;
  }

  loginLoading.value = true;
  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        email: identifier.includes('@') ? identifier.toLowerCase() : identifier,
        password: password.value,
        ...(cuenta ? { cuenta } : {}),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 409 && data?.codigo === 'ELEGIR_CUENTA' && !cuenta) {
      // La misma persona también trabaja en el gimnasio: para la asistencia siempre es su cuenta de socio.
      const socios = (data.cuentas || []).filter((c: { tipo: string }) => c.tipo === 'Member');
      if (socios.length === 1) {
        loginLoading.value = false;
        await iniciarYRegistrar(socios[0].clave);
        return;
      }
    }
    if (!res.ok) {
      loginError.value = data?.message || tx('Correo, celular o contraseña incorrectos.', 'Wrong email, phone or password.');
      return;
    }

    const role = String(data.rol || '').trim();
    if (role !== 'Member' || !data.token) {
      loginError.value = tx('Este QR es exclusivo para cuentas de atletas (miembros).', 'This QR is only for member accounts.');
      return;
    }

    sessionStorage.setItem('auth_token', data.token);
    sessionStorage.setItem('user_role', role);
    sessionStorage.setItem('gym_account', JSON.stringify(data.usuario || {}));
    sessionStorage.setItem('last_activity_timestamp', String(Date.now()));
    if (data.usuario?.sede_id) {
      sessionStorage.setItem('selected_sede_id', String(data.usuario.sede_id));
      localStorage.setItem('selected_sede_id', String(data.usuario.sede_id));
    }

    await elegirMetodo(data.token);
  } catch {
    loginError.value = tx('No se pudo conectar con el servidor. Intenta nuevamente.', 'Could not reach the server. Try again.');
  } finally {
    loginLoading.value = false;
  }
};

onMounted(async () => {
  if (!Number.isInteger(sedeId) || sedeId <= 0) {
    estado.value = 'error';
    titulo.value = tx('Código QR inválido', 'Invalid QR code');
    mensaje.value = tx('Este código no contiene una sucursal válida. Pide ayuda en recepción.', 'This code has no valid branch. Ask reception for help.');
    return;
  }

  await cargarInfoSede();

  const token = (sessionStorage.getItem('auth_token') || '').replace(/^Bearer\s+/i, '');
  const role = (sessionStorage.getItem('user_role') || '').trim();

  if (token && role === 'Member') {
    await elegirMetodo(token);
  } else {
    estado.value = 'login';
    titulo.value = tx('Registrar asistencia', 'Check in');
    mensaje.value = tx(`Inicia sesión con tu cuenta de socio para marcar tu entrada en ${lugar()}.`, `Sign in with your member account to check in at ${lugar()}.`);
  }
});
</script>

<template>
  <main class="qr-checkin-page">
    <section class="qr-card" :class="estado">
      <span class="kicker">{{ gymNombre }} · {{ lugar() }}</span>

      <!-- Logo del gimnasio (estilo Dashboard) con insignia de estado -->
      <div v-if="logoUrl" class="gym-logo-wrap">
        <div class="gym-logo-frame">
          <img :src="logoUrl" :alt="gymNombre" @error="logoUrl = null" />
        </div>
        <span v-if="estado !== 'login'" class="logo-badge" aria-hidden="true">
          <span v-if="estado === 'cargando'" class="loader sm"></span>
          <svg v-else-if="estado === 'ok'" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
          <svg v-else-if="estado === 'duplicado'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 8v4l3 2" /></svg>
          <svg v-else viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01" /></svg>
        </span>
      </div>

      <!-- Respaldo si el gimnasio aún no tiene logo -->
      <div v-else class="icon-wrap" aria-hidden="true">
        <span v-if="estado === 'cargando'" class="loader"></span>
        <svg v-else-if="estado === 'login'" viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2" /></svg>
        <svg v-else-if="estado === 'ok'" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
        <svg v-else-if="estado === 'duplicado'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 8v4l3 2" /></svg>
        <svg v-else viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /></svg>
      </div>

      <h1>{{ titulo }}</h1>
      <p>{{ mensaje }}</p>

      <!-- Formulario directo si abrió en pestaña nueva -->
      <form v-if="estado === 'login'" class="qr-login-form" @submit.prevent="iniciarYRegistrar()">
        <div class="field">
          <label for="qr-email">{{ tx('Correo o celular', 'Email or phone') }}</label>
          <input
            id="qr-email"
            v-model="email"
            type="text"
            autocomplete="username"
            :placeholder="tx('nombre@correo.com o tu celular', 'name@email.com or your phone')"
            required
            @input="loginError = ''"
          />
        </div>

        <div class="field">
          <label for="qr-pass">{{ tx('Contraseña', 'Password') }}</label>
          <div class="pass-wrap">
            <input
              id="qr-pass"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              :placeholder="tx('Tu contraseña', 'Your password')"
              required
              @input="loginError = ''"
            />
            <button type="button" class="pass-toggle" @click="showPassword = !showPassword">
              {{ showPassword ? tx('Ocultar', 'Hide') : tx('Ver', 'Show') }}
            </button>
          </div>
        </div>

        <p v-if="loginError" class="error-msg" role="alert">{{ loginError }}</p>

        <button type="submit" class="btn-primary" :disabled="loginLoading">
          {{ loginLoading ? tx('Registrando asistencia...', 'Checking you in...') : tx('Iniciar sesión y registrar asistencia', 'Sign in and check in') }}
        </button>
      </form>

      <div v-else-if="estado === 'elegir'" class="metodos">
        <button type="button" class="btn-primary" :disabled="huellaCargando" @click="confirmarConHuella">
          {{ huellaCargando ? tx('Esperando tu huella…', 'Waiting for your fingerprint…') : tx('Confirmar con huella o rostro', 'Confirm with fingerprint or face') }}
        </button>
        <button type="button" class="btn-secondary" :disabled="huellaCargando" @click="registrarAsistencia(tokenSesion)">
          {{ tx('Registrar solo con el QR', 'Check in with the QR only') }}
        </button>
        <p v-if="huellaError" class="error-msg" role="alert">{{ huellaError }}</p>
      </div>

      <template v-else-if="estado !== 'cargando'">
        <span v-if="estatusMembresia" class="status-tag">{{ tx('Estado', 'Status') }}: {{ estatusMembresia }}</span>
        <div class="actions">
          <button v-if="estado === 'error' && reintentar" type="button" class="btn-primary" @click="reintentar()">{{ tx('Intentar de nuevo', 'Try again') }}</button>
          <router-link :to="{ name: 'Member-dashboard' }" :class="reintentar ? 'btn-secondary como-boton' : 'btn-primary'">
            {{ tx('Ir a mi panel', 'Go to my panel') }}
          </router-link>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.qr-checkin-page,
.qr-checkin-page * {
  box-sizing: border-box;
}
.qr-checkin-page {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 20px;
  background: radial-gradient(circle at 20% 10%, color-mix(in srgb, var(--ff-accent) 16%, transparent), transparent 60%), var(--ff-bg);
  color: var(--ff-text);
  font-family: var(--ff-font-body);
}
.qr-card {
  width: min(440px, 100%);
  padding: 32px 24px;
  text-align: center;
  background: color-mix(in srgb, var(--ff-surface) 92%, transparent);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 22px;
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.5);
}
.kicker {
  display: inline-block;
  margin-bottom: 18px;
  padding: 5px 12px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ff-highlight) 12%, transparent);
  color: var(--ff-highlight);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.8px;
  text-transform: uppercase;
}

/* Logo del gimnasio */
.gym-logo-wrap {
  position: relative;
  width: 92px;
  height: 92px;
  margin: 0 auto 18px;
}
.gym-logo-frame {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 24px;
  background: color-mix(in srgb, var(--ff-bg) 55%, #000);
  border: 2px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.42);
}
.gym-logo-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.qr-card.ok .gym-logo-frame { border-color: color-mix(in srgb, var(--ff-success) 55%, transparent); }
.qr-card.duplicado .gym-logo-frame { border-color: color-mix(in srgb, var(--ff-highlight) 55%, transparent); }
.qr-card.aviso .gym-logo-frame { border-color: color-mix(in srgb, var(--ff-warning) 55%, transparent); }
.qr-card.error .gym-logo-frame { border-color: color-mix(in srgb, var(--ff-danger) 55%, transparent); }

.logo-badge {
  position: absolute;
  right: -6px;
  bottom: -6px;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 3px solid color-mix(in srgb, var(--ff-text-2) 22%, var(--ff-surface));
  background: color-mix(in srgb, var(--ff-text-2) 20%, var(--ff-surface));
  color: var(--ff-highlight);
}
.logo-badge svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.qr-card.ok .logo-badge { background: color-mix(in srgb, var(--ff-success) 75%, #000); color: color-mix(in srgb, var(--ff-success) 20%, #000); }
.qr-card.duplicado .logo-badge { background: var(--ff-highlight); color: var(--ui-on-primary, #0a0a0a); }
.qr-card.aviso .logo-badge { background: color-mix(in srgb, var(--ff-tono-naranja) 80%, #000); color: var(--ff-tinta); }
.qr-card.error .logo-badge { background: color-mix(in srgb, var(--ff-danger) 85%, #000); color: #fff; }

/* Ícono de respaldo */
.icon-wrap {
  width: 64px;
  height: 64px;
  margin: 0 auto 16px;
  display: grid;
  place-items: center;
  border-radius: 18px;
  background: color-mix(in srgb, var(--ff-accent) 14%, transparent);
  color: var(--ff-highlight);
}
.qr-card.ok .icon-wrap { background: color-mix(in srgb, var(--ff-success) 14%, transparent); color: var(--ff-success); }
.qr-card.duplicado .icon-wrap { background: color-mix(in srgb, var(--ff-highlight) 14%, transparent); color: var(--ff-highlight); }
.qr-card.aviso .icon-wrap { background: color-mix(in srgb, var(--ff-warning) 14%, transparent); color: var(--ff-warning); }
.qr-card.error .icon-wrap { background: color-mix(in srgb, var(--ff-danger) 14%, transparent); color: var(--ff-danger); }
.icon-wrap svg {
  width: 30px;
  height: 30px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.loader {
  width: 26px;
  height: 26px;
  border: 3px solid rgba(255, 255, 255, 0.2);
  border-top-color: var(--ff-highlight);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
.loader.sm {
  width: 14px;
  height: 14px;
  border-width: 2px;
}
@keyframes spin { to { transform: rotate(360deg); } }
h1 { margin: 0 0 8px; font-size: 1.4375rem; font-weight: 800; }
p { margin: 0; color: var(--ff-text-2); font-size: 0.8438rem; line-height: 1.55; }

.qr-login-form {
  margin-top: 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  text-align: left;
}
.field { display: flex; flex-direction: column; gap: 6px; }
.field label { color: var(--ff-text); font-size: 0.75rem; font-weight: 600; }
.field input {
  width: 100%;
  height: 48px;
  padding: 0 14px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.05);
  color: #fff;
  font-size: 1rem;
  outline: none;
}
.field input:focus { border-color: var(--ff-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ff-accent) 20%, transparent); }
.pass-wrap { position: relative; }
.pass-wrap input { padding-right: 68px; }
.pass-toggle {
  position: absolute;
  top: 0;
  right: 0;
  height: 100%;
  padding: 0 14px;
  border: 0;
  background: transparent;
  color: var(--ff-highlight);
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}
.error-msg {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--ff-danger) 35%, transparent);
  background: color-mix(in srgb, var(--ff-danger) 10%, transparent);
  color: color-mix(in srgb, var(--ff-danger) 65%, #fff);
  font-size: 0.7812rem;
  text-align: center;
}
.status-tag {
  display: inline-block;
  margin-top: 14px;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  font-size: 0.75rem;
  font-weight: 600;
}
.actions { display: grid; gap: 10px; margin-top: 22px; }
.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 50px;
  padding: 0 18px;
  border: 0;
  border-radius: 12px;
  background: linear-gradient(90deg, var(--ff-accent), var(--ff-accent));
  color: var(--ui-on-primary, #0a0a0a);
  font-weight: 700;
  font-size: 0.875rem;
  text-decoration: none;
  cursor: pointer;
}
.btn-primary:disabled { opacity: 0.6; cursor: wait; }
.metodos { display: flex; flex-direction: column; gap: 10px; margin-top: 22px; }
.btn-secondary {
  width: 100%;
  min-height: 46px;
  padding: 0 18px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
}
.como-boton { display: grid; place-items: center; text-decoration: none; }
.btn-secondary:disabled { opacity: 0.6; cursor: wait; }
.btn-primary:focus-visible, .btn-secondary:focus-visible { outline: 2px solid var(--ff-accent); outline-offset: 2px; }
</style>