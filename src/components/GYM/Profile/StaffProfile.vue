<script setup lang="ts">
import { ejemploTelefono } from '@/utils/region';
import { BIOMETRIA } from '@/config/funciones';
import { escribirTelefono, esTelefono } from '@/utils/paises';
import { traducir } from '@/i18n/traducir';
import { useSeccionesPagina } from '@/composables/useSeccionesPagina';
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { ref, reactive, computed, onMounted, onUnmounted, nextTick } from 'vue';
import { vincularFechaConCurp } from '@/utils/curp';
import { useRouter } from 'vue-router';
// Perfil del personal con cuenta propia: administrador y gerente.
// Comparten pantalla; el gerente añade su sucursal asignada (solo lectura).
import GymShell from '@/components/GYM/Shell/GymShell.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import GymPhotoCapture from '@/components/GYM/Media/GymPhotoCapture.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import FfSaveBar from '@/components/ui/FfSaveBar.vue';
import DosFactoresCard from '@/components/GYM/Profile/DosFactoresCard.vue';
import PasskeysPanel from '@/components/biometria/PasskeysPanel.vue';
import MiCredencialCard from '@/components/credenciales/MiCredencialCard.vue';

const props = defineProps<{ variant: 'admin' | 'manager' }>();
const IS_MANAGER = props.variant === 'manager';
const ROLE = IS_MANAGER ? 'GYM_MANAGER' : 'GYM_ADMIN';
/** Prefijo de las claves de i18n: owner* (administrador) o manager*. */
const KP = IS_MANAGER ? 'manager' : 'owner';
const V = IS_MANAGER
  ? {
      noun: 'gerente',
      endpoint: '/api/personal/mi-perfil-gerente',
      photoHint: 'Esta foto identifica tu cuenta de gerente dentro del sistema.',
      personalDescription: 'Datos personales del gerente registrados en el sistema.',
      contactDescription: 'Datos de contacto del gerente. El correo también se utiliza para iniciar sesión.',
      pageDescription: 'Administra tus datos personales, información de contacto y la seguridad de tu cuenta de gerente.',
    }
  : {
      noun: 'administrador',
      endpoint: '/api/personal/mi-perfil',
      photoHint: 'Esta foto se muestra en tu cuenta y en las acciones que realices en el sistema.',
      personalDescription: 'Tu nombre completo y fecha de nacimiento tal como aparecen en tu identificación.',
      contactDescription: 'Medios con los que podemos comunicarnos contigo. El correo también es tu usuario de acceso.',
      pageDescription: 'Administra tus datos personales, información de contacto y la seguridad de tu cuenta.',
    };
const currentLang = ref(localStorage.getItem(`${ROLE}-idioma`) || 'es');
const router = useRouter();
const originalEmail = ref('');
const cambiaCorreo = computed(() => form.email.trim().toLowerCase() !== originalEmail.value);
const loadingProfile = ref(false);
const savingProfile = ref(false);
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
/* =========================================================
   TRADUCCIONES (con respaldo en español)
   ========================================================= */
const FALLBACKS: Record<string, string> = {
  labelNames: 'Nombre(s)',
  labelLastNameP: 'Apellido paterno',
  labelLastNameM: 'Apellido materno',
  labelBirthDate: 'Fecha de nacimiento',
  labelPhone: 'Celular',
  labelCurp: 'CURP',
  curpDisabledTitle: 'La CURP no se puede modificar',
  labelEmailModifiable: 'Correo de acceso',
  labelNewPassword: 'Nueva contraseña',
  passwordPlaceholder: 'Mínimo 8 caracteres',
  labelConfirmPassword: 'Confirmar contraseña',
  confirmPasswordPlaceholder: 'Repite la contraseña',
  btnSaveDataset: 'Guardar cambios',
  avatarUploadTitle: 'Cambiar fotografía',
  avatarPreviewAlt: IS_MANAGER ? 'Foto del gerente' : 'Foto del administrador',
  avatarChangeTitle: 'Cambiar fotografía',
  credentialsUpdateModalTitle: 'Actualizar credenciales',
  emailChangeWarningText: 'Cambiaste el correo de acceso. Define una nueva contraseña para continuar; se cerrará tu sesión.',
  newAccessPasswordLabel: 'Nueva contraseña de acceso',
  enterNewPasswordPlaceholder: 'Escribe la nueva contraseña',
  confirmPasswordLabel: 'Confirmar contraseña',
  confirmNewPasswordPlaceholder: 'Repite la nueva contraseña',
  cancelBtn: 'Cancelar',
  confirmChangeBtn: 'Confirmar cambio',
  passwordWarningMsg: 'Las contraseñas no coinciden o están vacías.',
  emailChangedMsg: 'Correo actualizado. Inicia sesión de nuevo.',
  'Guardado Correctamente': 'Guardado correctamente',
};
const t = (key: string) => {
  const dict = traducciones as Record<string, Record<string, string>>;
  const langTable = dict[currentLang.value] || dict['es'] || {};
  const fallbackTable = dict['es'] || {};
  return langTable[key] || fallbackTable[key] || FALLBACKS[key] || key;
};
const tr = (key: string, fallback: string) => {
  const dict = traducciones as Record<string, Record<string, string>>;
  const langTable = dict[currentLang.value] || dict['es'] || {};
  const fallbackTable = dict['es'] || {};
  return langTable[key] || fallbackTable[key] || fallback;
};
const txt = (es: string, en: string) => (currentLang.value === 'en' ? traducir(es, en) : es);
const handleLangChange = (e: Event) => {
  const customEvent = e as CustomEvent<{ idioma?: string }>;
  if (customEvent.detail && customEvent.detail.idioma) {
    currentLang.value = customEvent.detail.idioma;
  }
};
/* =========================================================
   NAVEGACIÓN LATERAL (scroll spy)
   ========================================================= */
type NavSection = {
  id: string;
  title: [string, string];
  desc: [string, string];
  icon: string[];
};
const sections: NavSection[] = [
  {
    id: 'owner-personal',
    title: ['navOwnerPersonal', 'Datos personales'],
    desc: ['navOwnerPersonalDesc', 'Nombre y nacimiento'],
    icon: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  },
  {
    id: 'owner-contact',
    title: ['navOwnerContact', 'Contacto'],
    desc: ['navOwnerContactDesc', 'Celular y correo'],
    icon: ['M4 4h16v16H4z', 'm4 7 8 6 8-6'],
  },
  {
    id: 'owner-security',
    title: ['navOwnerSecurity', 'Seguridad'],
    desc: ['navOwnerSecurityDesc', 'Contraseña de acceso'],
    icon: ['M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M8 10V7a4 4 0 0 1 8 0v3'],
  },
  {
    id: 'owner-credencial',
    title: ['navOwnerCredential', 'Credencial'],
    desc: ['navOwnerCredentialDesc', 'Tarjeta, QR y huella'],
    icon: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M7 10h3v3H7z', 'M14 10h4', 'M14 14h4'],
  },
];
// Una sección a la vez.
const { activa: activeSection, ir: scrollToSection } = useSeccionesPagina('owner-personal');
onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  void loadStaffProfile();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
});
/* =========================================================
   FORMULARIO
   ========================================================= */
const form = reactive({
  nombreGimnasio: '',
  sucursalAsignada: '',
  curp: '',
  nombres: '',
  apellidoP: '',
  apellidoM: '',
  fechaNac: '',
  celular: '',
  email: '',
  password: '',
  confirmPassword: '',
  passwordActual: '',
});
const showPassword = ref(false);
const showEmailModal = ref(false);
const toastRef = ref<InstanceType<typeof NotificationSystem> | null>(null);
const showNotification = (
  msg: string,
  type: 'success' | 'warning' | 'info' | 'error' = 'success',
  duration = 4000
) => {
  toastRef.value?.notify(msg, type, duration);
};
const nombreCompleto = computed(() =>
  [form.nombres, form.apellidoP, form.apellidoM].map((s) => s.trim()).filter(Boolean).join(' ')
);
const calcularEdad = (iso: string): number | null => {
  const [y = 0, m = 0, d = 0] = (iso || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const hoy = new Date();
  let edad = hoy.getFullYear() - y;
  const mesActual = hoy.getMonth() + 1;
  if (mesActual < m || (mesActual === m && hoy.getDate() < d)) edad--;
  return edad;
};
const edad = computed(() => calcularEdad(form.fechaNac));
const hoyISO = new Date().toISOString().slice(0, 10);
const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
// Solo dígitos en el celular
const onPhoneInput = (e: Event) => {
  const input = e.target as HTMLInputElement;
  form.celular = input.value = escribirTelefono(input.value);
};
/* =========================================================
   GUARDAR
   ========================================================= */
const warn = (msg: string, section?: string) => {
  showNotification(msg, 'warning', 5000);
  if (section) scrollToSection(section);
  return false;
};
const validateForm = () => {
  if (!form.nombres.trim() || !form.apellidoP.trim()) {
    return warn(txt('Completa tu nombre y apellido paterno.', 'Enter your name and last name.'), 'owner-personal');
  }
  if (edad.value === null) {
    return warn(txt('Ingresa tu fecha de nacimiento.', 'Enter your birth date.'), 'owner-personal');
  }
  if (edad.value < 18 || edad.value > 110) {
    return warn(txt('La fecha de nacimiento no es válida (mínimo 18 años).', 'Invalid birth date (minimum age 18).'), 'owner-personal');
  }
  if (!esTelefono(form.celular)) {
    return warn(txt('Ingresa un teléfono válido, con la clave de tu país.', 'Enter a valid phone number, with your country code.'), 'owner-contact');
  }
  if (!isValidEmail(form.email)) {
    return warn(txt('Escribe un correo válido.', 'Enter a valid email.'), 'owner-contact');
  }
  if (form.password || form.confirmPassword) {
    if (form.password.length < 8) {
      return warn(txt('La contraseña debe tener al menos 8 caracteres.', 'Password must be at least 8 characters.'), 'owner-security');
    }
    if (form.password !== form.confirmPassword) {
      return warn(t('passwordWarningMsg'), 'owner-security');
    }
    if (!form.passwordActual && !cambiaCorreo.value) {
      return warn(txt('Escribe tu contraseña actual para confirmar el cambio.', 'Enter your current password to confirm the change.'), 'owner-security');
    }
  }
  return true;
};
const getToken = (): string => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const token = storage.getItem(key);
      if (token) return token.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const data = JSON.parse(storage.getItem(key) || 'null');
        const token = data?.token || data?.access_token || data?.accessToken;
        if (token) return String(token).replace(/^Bearer\s+/i, '');
      } catch { /* Sesión no JSON */ }
    }
  }
  return '';
};
const profileRequest = async (options: RequestInit = {}) => {
  const token = getToken();
  if (!token) throw new Error(`No se encontró la sesión del ${V.noun}. Inicia sesión nuevamente.`);
  const response = await fetch(`${API}${V.endpoint}`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    cache: 'no-store'
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const first = data?.errors && Object.values(data.errors).flat()[0];
    throw new Error(String(first || data.message || `No se pudo consultar el perfil del ${V.noun}.`));
  }
  return data;
};
// Cambios sin guardar: la barra "Guardar" solo flota al pie cuando los hay (FfSaveBar).
const instantanea = ref('');
const hayCambios = computed(() => !loadingProfile.value && instantanea.value !== ''
  && (JSON.stringify(form) !== instantanea.value || !!avatarFile.value));
const marcarSinCambios = () => nextTick(() => { instantanea.value = JSON.stringify(form); });
const applyProfile = (data: any) => {
  const p = data.personal || {};
  form.nombreGimnasio = String(data.gimnasio || '');
  form.sucursalAsignada = String(data.sucursal_asignada || '');
  form.nombres = String(p.Nombre ?? '');
  form.apellidoP = String(p.Apellido_P ?? '');
  form.apellidoM = String(p.Apellido_M ?? '');
  form.curp = String(p.Curp ?? '');
  form.fechaNac = String(p.Fecha_Nacimiento ?? '').slice(0, 10);
  form.celular = String(p.Celular ?? '');
  form.email = String(p.Correo_Electronico ?? '');
  originalEmail.value = form.email.trim().toLowerCase();
  form.password = '';
  form.passwordActual = '';
  form.confirmPassword = '';
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  previewImage.value = data.foto_url || null;
  avatarFile.value = null;
  void marcarSinCambios();
};
const loadStaffProfile = async () => {
  loadingProfile.value = true;
  try {
    const data = await profileRequest();
    applyProfile(data);
  } catch (err) {
    showNotification(textoSeguro(err, 'No fue posible cargar tus datos.'), 'error', 6000);
  } finally {
    loadingProfile.value = false;
  }
};
const saveStaffProfile = async () => {
  if (savingProfile.value || !validateForm()) return;
  savingProfile.value = true;
  try {
    const body = new FormData();
    body.set('nombres', form.nombres.trim());
    body.set('apellidoP', form.apellidoP.trim());
    body.set('apellidoM', form.apellidoM.trim());
    body.set('fechaNacimiento', form.fechaNac);
    body.set('celular', form.celular);
    body.set('email', form.email.trim().toLowerCase());
    if (form.password) body.set('password', form.password);
    if (form.password) body.set('password_confirmation', form.confirmPassword);
    if (form.passwordActual) body.set('password_actual', form.passwordActual);
    if (avatarFile.value) body.set('foto', avatarFile.value);
    const changedCredentials = form.password !== '' || form.email.trim().toLowerCase() !== originalEmail.value;
    const data = await profileRequest({ method: 'POST', body });
    applyProfile(data);
    showEmailModal.value = false;
    showNotification(`Tus datos de ${V.noun} se guardaron correctamente.`, 'success');
    window.dispatchEvent(new CustomEvent('sahwa:staff-profile-updated'));
    if (changedCredentials) {
      showNotification('Datos de acceso actualizados. Inicia sesión nuevamente.', 'info', 6000);
      // El servidor invalida los tokens al cambiar las credenciales.
      for (const store of [localStorage, sessionStorage]) {
        for (const key of ['token','auth_token','access_token','gym_token','GYM_ACCOUNT_token','gymAccountToken','user','auth','session','gymAccount','gym_account']) store.removeItem(key);
      }
      await router.replace({ name: 'login' });
    }
  } catch (err) {
    showNotification(textoSeguro(err, 'No fue posible guardar tus datos.'), 'error', 6000);
  } finally {
    savingProfile.value = false;
  }
};
const handleSaveChanges = () => {
  if (!validateForm()) return;
  if (form.email.trim().toLowerCase() !== originalEmail.value.trim().toLowerCase()) {
    showEmailModal.value = true;
    return;
  }
  void saveStaffProfile();
};
const confirmEmailAndPasswordChange = () => {
  if (form.password.length < 8 || form.password !== form.confirmPassword) {
    showNotification(t('passwordWarningMsg'), 'warning');
    return;
  }
  if (!form.passwordActual) {
    showNotification(txt('Escribe tu contraseña actual para confirmar el cambio.', 'Enter your current password to confirm the change.'), 'warning');
    return;
  }
  void saveStaffProfile();
};
/* =========================================================
   FOTO DE PERFIL (cámara o galería)
   ========================================================= */
const previewImage = ref<string | null>(null);
const avatarFile = ref<File | null>(null);
const showPhotoOptions = ref(false);
const openPhotoOptions = () => (showPhotoOptions.value = true);
const setAvatarFile = (file: File) => {
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  avatarFile.value = file;
  previewImage.value = URL.createObjectURL(file);
};
const onPhotoPicked = (file: File) => {
  setAvatarFile(file);
  showNotification(txt('Fotografía preparada. Pulsa Guardar cambios para subirla.', 'Photo ready. Press Save changes to upload it.'), 'info');
};

// Fecha de nacimiento derivada de la CURP (misma regla que el Registro Público)
const fechaDesdeCurpBloqueada = vincularFechaConCurp(() => form.curp, () => form.fechaNac, (v) => { form.fechaNac = v; });
</script>
<template>
  <GymShell :role="ROLE">
    <NotificationSystem ref="toastRef" />
    <main class="settings-page" id="tutor-0">
      <!-- ENCABEZADO GENERAL -->
      <FfEncabezado
        icono="ficha"
        :ruta="tr(`${KP}Eyebrow`, 'MI CUENTA')"
        :titulo="IS_MANAGER ? tr('managerPageTitle', 'Perfil del gerente') : txt('Perfil del administrador', 'Administrator profile')"
        :detalle="tr(`${KP}PageDescription`, V.pageDescription)"
      />
      <!-- LAYOUT PRINCIPAL -->
      <div class="settings-layout">
        <!-- COLUMNA IZQUIERDA / RESUMEN -->
        <aside class="profile-sidebar">
          <section class="profile-summary" id="tutor-3">
            <div class="profile-top-label">
              {{ IS_MANAGER ? tr('managerProfileLabel', 'PERFIL DEL GERENTE') : txt('PERFIL DEL ADMINISTRADOR', 'ADMINISTRATOR PROFILE') }}
            </div>
            <div
              class="avatar-wrapper"
              id="tutor-5"
              role="button"
              tabindex="0"
              :title="t('avatarUploadTitle')"
              @click="openPhotoOptions"
              @keydown.enter.prevent="openPhotoOptions"
            >
              <div class="avatar-circle">
                <img
                  v-if="previewImage"
                  :src="previewImage"
                  :alt="t('avatarPreviewAlt')"
                  class="avatar-img"
                />
                <svg v-else viewBox="0 0 24 24" fill="currentColor">
                  <path
                    d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"
                  />
                </svg>
              </div>
              <span class="avatar-action" :title="t('avatarChangeTitle')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </span>
            </div>
            <div class="profile-identity">
              <h2>{{ nombreCompleto || '—' }}</h2>
              <span class="status-pill compact-status activo">
                <span class="status-dot"></span>
                {{ IS_MANAGER ? tr('managerRole', 'Gerente') : txt('Administrador', 'Administrator') }}
              </span>
              <p>{{ tr(`${KP}PhotoHint`, V.photoHint) }}</p>
            </div>
            <div class="profile-divider"></div>
            <div class="profile-data-list">
              <div class="profile-data-item">
                <span>{{ tr(`${KP}GymLabel`, 'Gimnasio') }}</span>
                <strong>{{ form.nombreGimnasio }}</strong>
              </div>
              <div v-if="IS_MANAGER" class="profile-data-item">
                <span>{{ tr('managerBranchLabel', 'Sucursal asignada') }}</span>
                <strong>{{ form.sucursalAsignada }}</strong>
              </div>
              <div class="profile-data-item">
                <span>{{ tr(`${KP}AgeLabel`, 'Edad') }}</span>
                <strong>{{ edad !== null && edad >= 0 ? `${edad} ${txt('años', 'years')}` : '—' }}</strong>
              </div>
              <div class="profile-data-item">
                <span>{{ tr(`${KP}PhoneLabel`, 'Celular') }}</span>
                <strong>{{ form.celular || '—' }}</strong>
              </div>
            </div>
            <button type="button" class="sidebar-photo-btn" @click="openPhotoOptions">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              {{ tr(IS_MANAGER ? 'changeManagerPhoto' : 'changeOwnerPhoto', 'Cambiar fotografía') }}
            </button>
          </section>
          <!-- NAVEGACIÓN -->
          <FfMenuSecciones :secciones="sections.map((s) => ({ id: s.id, titulo: tr(s.title[0], s.title[1]), detalle: tr(s.desc[0], s.desc[1]), icono: s.icon }))" :activa="activeSection" :etiqueta="tr('configurationSections', 'Secciones')" @ir="scrollToSection" />
        </aside>
        <!-- FORMULARIO -->
        <div class="settings-content">
          <form @submit.prevent="handleSaveChanges">
            <!-- DATOS PERSONALES -->
            <div data-seccion="owner-personal" class="perfil-grupo">
            <section id="owner-personal" class="settings-card">
              <header class="card-header">
                <div class="card-header-icon">
                  <svg viewBox="0 0 24 24">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                  </svg>
                </div>
                <div>
                  <span class="card-eyebrow">{{ tr(`${KP}PersonalEyebrow`, 'INFORMACIÓN PERSONAL') }}</span>
                  <h2>{{ IS_MANAGER ? txt('Datos del gerente', 'Manager details') : tr('sectionAdminData', 'Datos personales') }}</h2>
                  <p>{{ tr(`${KP}PersonalDescription`, V.personalDescription) }}</p>
                </div>
              </header>
              <div class="form-grid">
                <div class="input-group">
                  <label for="nombres">{{ t('labelNames') }}</label>
                  <input id="nombres" v-model="form.nombres" type="text" autocomplete="given-name" required />
                </div>
                <div class="input-group">
                  <label for="apellidoP">{{ t('labelLastNameP') }}</label>
                  <input id="apellidoP" v-model="form.apellidoP" type="text" autocomplete="family-name" required />
                </div>
                <div class="input-group">
                  <label for="apellidoM">{{ t('labelLastNameM') }}</label>
                  <input id="apellidoM" v-model="form.apellidoM" type="text" />
                </div>
                <div class="input-group">
                  <label for="fechaNac">{{ t('labelBirthDate') }}</label>
                  <input id="fechaNac" v-model="form.fechaNac" type="date" :max="hoyISO" required :readonly="fechaDesdeCurpBloqueada" :aria-readonly="fechaDesdeCurpBloqueada" :title="fechaDesdeCurpBloqueada ? 'Calculada automáticamente desde la CURP' : ''" />
                  <small v-if="fechaDesdeCurpBloqueada" style="display:block;margin-top:4px;font-size:0.6875rem;opacity:.75">{{ $tx('Calculada automáticamente desde la CURP', 'Automatically calculated from the CURP') }}</small>
                </div>
                <div class="input-group span-full">
                  <label for="curp">{{ t('labelCurp') }}</label>
                  <div class="input-with-icon disabled ff-field-box" :title="t('curpDisabledTitle')">
                    <svg viewBox="0 0 24 24">
                      <rect x="4" y="10" width="16" height="11" rx="2"/>
                      <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                    </svg>
                    <input id="curp" v-model="form.curp" type="text" disabled />
                  </div>
                  <small class="field-hint">
                    {{ tr('curpHint', 'La CURP no se puede modificar. Si hay un error, contacta a soporte.') }}
                  </small>
                </div>
              </div>
            </section>
            <section v-if="IS_MANAGER" id="manager-work" class="settings-card manager-work-card">
              <header class="card-header">
                <div class="card-header-icon">
                  <svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h6M9 14h6"/></svg>
                </div>
                <div>
                  <span class="card-eyebrow">{{ tr('managerWorkEyebrow', 'INFORMACIÓN LABORAL') }}</span>
                  <h2>{{ tr('managerWorkTitle', 'Asignación del gerente') }}</h2>
                  <p>{{ tr('managerWorkDescription', 'Información asignada por la cuenta del gimnasio. Estos datos son de solo lectura.') }}</p>
                </div>
              </header>
              <div class="form-grid">
                <div class="input-group">
                  <label>{{ tr('managerRoleLabel', 'Rol del sistema') }}</label>
                  <div class="input-with-icon disabled ff-field-box">
                    <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    <input type="text" :value="tr('managerRole', 'Gerente')" disabled />
                  </div>
                </div>
                <div class="input-group">
                  <label>{{ tr('managerBranchLabel', 'Sucursal asignada') }}</label>
                  <div class="input-with-icon disabled ff-field-box">
                    <svg viewBox="0 0 24 24"><path d="M12 21s6-5.33 6-11a6 6 0 1 0-12 0c0 5.67 6 11 6 11z"/><circle cx="12" cy="10" r="2"/></svg>
                    <input type="text" :value="form.sucursalAsignada" disabled />
                  </div>
                </div>
              </div>
            </section>
            </div>
            <!-- CONTACTO -->
            <div data-seccion="owner-contact" class="perfil-grupo">
            <section id="owner-contact" class="settings-card">
              <header class="card-header">
                <div class="card-header-icon">
                  <svg viewBox="0 0 24 24">
                    <path d="M4 4h16v16H4z"/>
                    <path d="m4 7 8 6 8-6"/>
                  </svg>
                </div>
                <div>
                  <span class="card-eyebrow">{{ tr(`${KP}ContactEyebrow`, 'CONTACTO') }}</span>
                  <h2>{{ tr(`${KP}ContactTitle`, 'Celular y correo') }}</h2>
                  <p>{{ tr(`${KP}ContactDescription`, V.contactDescription) }}</p>
                </div>
              </header>
              <div class="form-grid">
                <div class="input-group">
                  <label for="celular">{{ t('labelPhone') }}</label>
                  <div class="input-with-icon ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8.01 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <input
                      id="celular"
                      :value="form.celular"
                      type="tel"
                      inputmode="tel"
                      :placeholder="ejemploTelefono()"
                      autocomplete="tel"
                      required
                      @input="onPhoneInput"
                    />
                  </div>
                </div>
                <div class="input-group">
                  <label for="email">{{ t('labelEmailModifiable') }}</label>
                  <div class="input-with-icon ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <path d="M4 4h16v16H4z"/>
                      <path d="m4 7 8 6 8-6"/>
                    </svg>
                    <input
                      id="email"
                      v-model="form.email"
                      type="email"
                      autocomplete="email"
                      :placeholder="$tx('correo@ejemplo.com', 'email@example.com')"
                      required
                    />
                  </div>
                </div>
              </div>
              <div class="security-notice contact-notice">
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M12 16v-4M12 8h.01"/>
                </svg>
                <div>
                  <span>
                    {{ tr(`${KP}EmailNotice`, 'Si cambias el correo de acceso deberás definir una nueva contraseña y volver a iniciar sesión.') }}
                  </span>
                </div>
              </div>
            </section>
            </div>
            <!-- SEGURIDAD -->
            <div data-seccion="owner-security" class="perfil-grupo">
            <section id="owner-security" class="settings-card">
              <header class="card-header">
                <div class="card-header-icon security">
                  <svg viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                  </svg>
                </div>
                <div>
                  <span class="card-eyebrow warn">{{ tr('securityEyebrow', 'SEGURIDAD') }}</span>
                  <h2>{{ tr(`${KP}SecurityTitle`, 'Contraseña de acceso') }}</h2>
                  <p>{{ tr(`${KP}SecurityDescription`, 'Déjala en blanco si no quieres cambiarla.') }}</p>
                </div>
              </header>
              <div class="security-notice">
                <svg viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  <path d="m9 12 2 2 4-4"/>
                </svg>
                <div>
                  <strong>{{ tr(`${KP}SecurityNoticeTitle`, `Protege tu cuenta de ${V.noun}`) }}</strong>
                  <span>
                    {{ tr(`${KP}SecurityNoticeText`, 'Usa una contraseña de al menos 8 caracteres que no utilices en otros sitios.') }}
                  </span>
                </div>
              </div>
              <div class="form-grid">
                <div class="input-group">
                  <label for="password">{{ t('labelNewPassword') }}</label>
                  <div class="input-with-icon password-input ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <rect x="4" y="10" width="16" height="11" rx="2"/>
                      <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                    </svg>
                    <input
                      id="password"
                      v-model="form.password"
                      :type="showPassword ? 'text' : 'password'"
                      autocomplete="new-password"
                      :placeholder="t('passwordPlaceholder')"
                    />
                    <button
                      type="button"
                      class="toggle-password-btn"
                      :title="showPassword ? txt('Ocultar', 'Hide') : txt('Mostrar', 'Show')"
                      @click="showPassword = !showPassword"
                    >
                      <svg v-if="showPassword" viewBox="0 0 24 24">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                      <svg v-else viewBox="0 0 24 24">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                        <path d="M3 3l18 18"/>
                      </svg>
                    </button>
                  </div>
                </div>
                <div class="input-group">
                  <label for="confirmPassword">{{ t('labelConfirmPassword') }}</label>
                  <div class="input-with-icon ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <path d="m5 12 4 4L19 6"/>
                    </svg>
                    <input
                      id="confirmPassword"
                      v-model="form.confirmPassword"
                      type="password"
                      autocomplete="new-password"
                      :placeholder="t('confirmPasswordPlaceholder')"
                    />
                  </div>
                </div>
                <div v-if="form.password || cambiaCorreo" class="input-group">
                  <label for="passwordActual">{{ txt('Contraseña actual', 'Current password') }}</label>
                  <div class="input-with-icon ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <circle cx="8" cy="15" r="4"/>
                      <path d="m11 12 9-9M16 7l3 3"/>
                    </svg>
                    <input
                      id="passwordActual"
                      v-model="form.passwordActual"
                      type="password"
                      autocomplete="current-password"
                      maxlength="128"
                      :placeholder="txt('La que usas para entrar', 'The one you sign in with')"
                    />
                  </div>
                </div>
                <!-- Reglas visibles desde el inicio; opcional: vacío = no cambiar contraseña -->
                <PasswordRules class="pw-span" :password="form.password" :confirm="form.confirmPassword" :lang="currentLang" optional />
              </div>
            </section>
            </div>
            <DosFactoresCard v-if="props.variant === 'admin'" />
            <div data-seccion="owner-credencial" class="perfil-grupo">
            <PasskeysPanel v-if="BIOMETRIA" />
            <MiCredencialCard endpoint="/api/personal/mi-credencial" />
            </div>
            <!-- GUARDAR -->
            <FfSaveBar
              :sucio="hayCambios"
              :guardando="savingProfile"
              :deshabilitado="loadingProfile"
              :titulo="tr(`${KP}SaveTitle`, '¿Actualizaste tus datos?')"
              :descripcion="tr(`${KP}SaveDescription`, 'Revisa la información antes de guardar los cambios.')"
              :texto-guardar="t('btnSaveDataset')"
              boton-id="profile-save"
            />
          </form>
        </div>
      </div>

      <!-- MODAL CAMBIO DE CORREO -->
      <Teleport to="body"><div v-if="showEmailModal" class="modal-overlay ff-layer" @click.self="showEmailModal = false">
        <div class="modal-container modal-small animate-modal" role="dialog" aria-modal="true" :aria-label="t('credentialsUpdateModalTitle')">
          <div class="modal-header">
            <h3>{{ t('credentialsUpdateModalTitle') }}</h3>
            <button type="button" class="close-btn" @click="showEmailModal = false">×</button>
          </div>
          <div class="modal-body text-center">
            <div class="warning-icon-wrapper info">
              <svg viewBox="0 0 24 24" fill="none" stroke="#d4d4d4" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </div>
            <p class="modal-text">{{ t('emailChangeWarningText') }}</p>
            <div class="input-group text-left">
              <label>{{ t('newAccessPasswordLabel') }}</label>
              <input
                v-model="form.password"
                type="password"
                autocomplete="new-password"
                :placeholder="t('enterNewPasswordPlaceholder')"
                required
              />
            </div>
            <div class="input-group text-left modal-field-gap">
              <label>{{ t('confirmPasswordLabel') }}</label>
              <input
                v-model="form.confirmPassword"
                type="password"
                autocomplete="new-password"
                :placeholder="t('confirmNewPasswordPlaceholder')"
                required
              />
            </div>
            <div class="input-group text-left modal-field-gap">
              <label for="passwordActualModal">{{ txt('Contraseña actual', 'Current password') }}</label>
              <input
                id="passwordActualModal"
                v-model="form.passwordActual"
                type="password"
                autocomplete="current-password"
                maxlength="128"
                :placeholder="txt('La que usas para entrar', 'The one you sign in with')"
                required
              />
            </div>
            <PasswordRules class="text-left" :password="form.password" :confirm="form.confirmPassword" :lang="currentLang" />
            <div class="modal-actions">
              <button type="button" class="btn-secondary-modal" @click="showEmailModal = false">
                {{ t('cancelBtn') }}
              </button>
              <button type="button" class="btn-primary-modal" :disabled="savingProfile" @click="confirmEmailAndPasswordChange">
                {{ savingProfile ? txt('Guardando...', 'Saving...') : t('confirmChangeBtn') }}
              </button>
            </div>
          </div>
        </div>
      </div></Teleport>
      <GymPhotoCapture
        v-model:open="showPhotoOptions"
        :lang="currentLang"
        :eyebrow="txt('Foto de perfil', 'Profile photo')"
        :title="txt('Agregar foto de perfil', 'Add profile photo')"
        :subtitle="txt('Selecciona cómo quieres agregar la imagen.', 'Choose how you want to add the image.')"
        :camera-title="txt('Tomar foto de perfil', 'Take profile photo')"
        :file-prefix="V.noun"
        :max-bytes="4 * 1024 * 1024"
        @picked="onPhotoPicked"
        @notify="(message, type) => showNotification(message, type)"
      />
    </main>
  </GymShell>
</template>
<style scoped src="./profile-base.css">
</style>
<style scoped src="./profile-kit-comun.css"></style>
<style scoped src="./profile-kit-sidebar.css"></style>
<style scoped src="./profile-kit-form.css"></style>
<style scoped src="./profile-kit-modal.css"></style>

<style scoped>

.avatar-wrapper:focus-visible,
.sidebar-photo-btn:focus-visible,
.profile-divider {
  height: 1px;
  margin: 20px 0;
  background: var(--line);
}
.profile-data-item strong {
  min-width: 0;
  max-width: 160px;
  overflow: hidden;
  color: var(--text);
  font-size: 0.75rem;
  font-weight: 600;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */

.card-header > div:last-child { min-width: 0; }
.span-full { grid-column: 1 / -1; }
.input-group label {
  color: var(--text);
  font-size: 0.7812rem;
  font-weight: 600;
  line-height: 1.2;
}
.input-group > input {
  width: 100%;
  min-width: 0;
  height: 46px;
  padding: 0 14px;
  color: var(--text);
  font-size: 0.875rem;
  background: var(--field);
  border: 1px solid var(--line-strong);
  border-radius: 11px;
  outline: none;
  color-scheme: var(--color-scheme, dark);
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.input-group > input:hover:not(:disabled) { border-color: rgba(255, 255, 255, 0.25); }
.input-group > input:disabled {
  color: var(--muted);
  cursor: not-allowed;
  background: rgba(255, 255, 255, 0.03);
  border-color: var(--line);
  -webkit-text-fill-color: var(--muted);
  opacity: 1;
}
.input-group > input:focus {
  background: var(--field);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.input-group > input::placeholder { color: var(--muted2); }
.field-hint {
  color: var(--muted2);
  font-size: 0.7188rem;
  line-height: 1.4;
}
.input-with-icon.disabled {
  background: rgba(255, 255, 255, 0.03);
  border-color: var(--line);
  cursor: not-allowed;
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.input-with-icon input { width: 100%; min-width: 0; height: 100%; padding: 0 12px 0 6px; color: var(--text); font-size: 0.875rem; background: transparent; border: 0; outline: none; }

.input-with-icon input:disabled { color: var(--muted); cursor: not-allowed; -webkit-text-fill-color: var(--muted); opacity: 1; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.input-with-icon input::placeholder { color: var(--muted2); }

.security-notice.contact-notice {
  margin: 20px 0 0;
  background: var(--accent-soft);
  border-color: var(--accent-border);
}
.security-notice.contact-notice > svg { stroke: var(--accent); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.security-notice strong { color: var(--text); font-size: 0.7812rem; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */

/* ---------- Visor ---------- */

/* ---------- Capturar ---------- */

/* ---------- Transición ---------- */

/* =========================================================
   TABLET
========================================================= */
@media (max-width: 1180px) {
  .settings-layout { grid-template-columns: 250px minmax(0, 1fr); gap: 18px; }
  .settings-card { padding: 24px; }
}
/* =========================================================
   MÓVIL / TABLET PEQUEÑA
========================================================= */
@media (max-width: 900px) {
  .settings-page { padding: 24px 18px 50px; }
  .settings-layout { grid-template-columns: minmax(0, 1fr); }
  .profile-summary { padding: 22px; }
  .form-grid { grid-template-columns: minmax(0, 1fr); }
  .span-full { grid-column: auto; }
}
/* =========================================================
   TELÉFONO
========================================================= */
@media (max-width: 650px) {
  .settings-page { padding: 18px 12px 40px; }
  .settings-header { margin-bottom: 18px; flex-direction: column; align-items: flex-start; }
  .settings-header h1 { font-size: 1.6875rem; }
  .settings-card { padding: 20px 14px; border-radius: 16px; }
  .card-header { margin-bottom: 20px; }
  .security-notice { align-items: flex-start; }
  .modal-overlay { padding: 8px; }
  .modal-body { padding: 16px; }
  .modal-actions { flex-direction: column-reverse; }
  .modal-actions button { width: 100%; }
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
@media (max-width: 380px) { .settings-card { padding: 18px 12px; } }

/* =========================================================
   REDUCIR MOVIMIENTO
========================================================= */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
</style>

<style scoped>
/* Reglas de contraseña a lo ancho de la rejilla de dos columnas. */
.pw-span { grid-column: 1 / -1; }
.settings-page > .ff-enc { margin-bottom: 22px; }
@media (max-width: 640px) { .settings-page > .ff-enc { margin-bottom: 14px; } }
</style>
<style scoped src="./profile-secciones.css"></style>
