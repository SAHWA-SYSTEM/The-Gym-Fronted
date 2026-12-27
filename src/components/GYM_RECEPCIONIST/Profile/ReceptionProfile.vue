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
import { useRouter } from 'vue-router';
import HeadingGYM_RECEPCIONIST from '../HeadingGYM_RECEPCIONIST.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import GymPhotoCapture from '@/components/GYM/Media/GymPhotoCapture.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import FfSaveBar from '@/components/ui/FfSaveBar.vue';
import PasskeysPanel from '@/components/biometria/PasskeysPanel.vue';
import MiCredencialCard from '@/components/credenciales/MiCredencialCard.vue';
// --- MAPA DE SOLO LECTURA (Leaflet + OpenStreetMap) ---
// La recepción puede VER dónde está el gimnasio, pero no moverlo ni
// editarlo: solo el propietario tiene esa función.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
const currentLang = ref(localStorage.getItem('GYM_RECEPCIONIST-idioma') || 'es');
const router = useRouter();
/* =========================================================
   TRADUCCIONES
   ========================================================= */
const translations = {
  es: {
    profileTitle: 'Perfil de recepción',
    profileHintText: 'Esta foto se muestra en tu expediente y en los registros que realices en el sistema.',
    uploadPhotoTooltip: 'Cambiar fotografía',
    systemRoleLabel: 'Rol en el sistema',
    emailLabel: 'Correo electrónico',
    employeeDataTitle: 'Datos del empleado',
    curpLabel: 'CURP',
    namesLabel: 'Nombres',
    paternalLastNameLabel: 'Apellido paterno',
    maternalLastNameLabel: 'Apellido materno',
    birthDateLabel: 'Fecha de nacimiento',
    cellphoneEditableLabel: 'Celular',
    workScheduleTitle: 'Horario de trabajo',
    entryTimeLabel: 'Entrada',
    exitTimeLabel: 'Salida',
    locationTitle: 'Ubicación del gimnasio',
    locationHintText: 'Esta es la ubicación registrada del gimnasio. Solo el propietario puede modificarla.',
    labelState: 'Estado',
    labelMunicipality: 'Municipio',
    labelNeighborhood: 'Colonia',
    labelStreetAddress: 'Calle y número',
    readOnlyBadge: 'Solo lectura',
    securityAndPasswordTitle: 'Contraseña de acceso',
    newPasswordLabel: 'Nueva contraseña',
    optionalPlaceholder: 'Opcional / dejar en blanco',
    confirmPasswordLabel: 'Confirmar contraseña',
    confirmPasswordPlaceholder: 'Confirmar contraseña',
    saveChangesBtn: 'Guardar cambios',
    credentialsUpdateModalTitle: 'Actualización de credenciales',
    emailChangeWarningText: 'Has modificado tu correo electrónico. Por seguridad y control de acceso, es obligatorio ingresar y confirmar una nueva contraseña.',
    newAccessPasswordLabel: 'Nueva contraseña de acceso',
    enterNewPasswordPlaceholder: 'Ingresa la nueva contraseña',
    cancelBtn: 'Cancelar',
    confirmChangeBtn: 'Confirmar cambio',
    photoUpdatedMsg: 'Fotografía actualizada correctamente',
    savedSuccessMsg: 'Cambios guardados con éxito',
    passwordWarningMsg: 'Debes ingresar y confirmar una nueva contraseña por seguridad al cambiar el correo.',
    emailChangedMsg: 'Correo actualizado correctamente. Redirigiendo…',
    eyebrow: 'MI CUENTA',
    pageDescription: 'Consulta tus datos de empleado, actualiza tu contacto y administra la seguridad de tu cuenta.',
    profileLabel: 'PERFIL DE RECEPCIÓN',
    sectionsLabel: 'SECCIONES',
    gymLabel: 'Gimnasio',
    scheduleLabel: 'Horario',
    phoneLabel: 'Celular',
    changePhoto: 'Cambiar fotografía',
    navPersonal: 'Datos del empleado',
    navPersonalDesc: 'Información personal',
    navContact: 'Contacto y acceso',
    navContactDesc: 'Celular y correo',
    navSchedule: 'Horario',
    navScheduleDesc: 'Jornada de trabajo',
    navLocation: 'Gimnasio',
    navLocationDesc: 'Dirección y mapa',
    navSecurity: 'Seguridad',
    navSecurityDesc: 'Contraseña de acceso',
    navCredential: 'Credencial',
    navCredentialDesc: 'Tarjeta, QR y huella',
    personalEyebrow: 'INFORMACIÓN PERSONAL',
    personalDescription: 'Estos datos los administra el propietario. Si hay un error, solicita que los corrija.',
    contactEyebrow: 'CONTACTO',
    contactTitle: 'Celular y correo',
    contactDescription: 'Puedes actualizar tu celular y tu correo. El correo también es tu usuario de acceso.',
    emailNotice: 'Si cambias el correo de acceso deberás definir una nueva contraseña y volver a iniciar sesión.',
    scheduleEyebrow: 'JORNADA',
    scheduleDescription: 'Tu horario lo asigna el propietario del gimnasio.',
    locationEyebrow: 'SEDE',
    openInMaps: 'Abrir en Google Maps',
    securityEyebrow: 'SEGURIDAD',
    securityDescription: 'Déjala en blanco si no quieres cambiarla.',
    securityNoticeTitle: 'Protege tu cuenta de recepción',
    securityNoticeText: 'Usa una contraseña de al menos 8 caracteres que no utilices en otros sitios.',
    saveTitle: '¿Actualizaste tus datos?',
    saveDescription: 'Solo se guardarán tu celular, correo y contraseña.',
    roleValue: 'Recepción',
    notSet: 'Sin asignar'
  },
  en: {
    profileTitle: 'Reception profile',
    profileHintText: 'This photo appears on your record and in the actions you perform in the system.',
    uploadPhotoTooltip: 'Change photo',
    systemRoleLabel: 'System role',
    emailLabel: 'Email address',
    employeeDataTitle: 'Employee data',
    curpLabel: 'CURP',
    namesLabel: 'First names',
    paternalLastNameLabel: 'Last name',
    maternalLastNameLabel: "Mother's last name",
    birthDateLabel: 'Birth date',
    cellphoneEditableLabel: 'Mobile',
    workScheduleTitle: 'Work schedule',
    entryTimeLabel: 'Check-in',
    exitTimeLabel: 'Check-out',
    locationTitle: 'Gym location',
    locationHintText: "This is the gym's registered location. Only the owner can change it.",
    labelState: 'State',
    labelMunicipality: 'Municipality',
    labelNeighborhood: 'Neighborhood',
    labelStreetAddress: 'Street & number',
    readOnlyBadge: 'Read only',
    securityAndPasswordTitle: 'Access password',
    newPasswordLabel: 'New password',
    optionalPlaceholder: 'Optional / leave blank',
    confirmPasswordLabel: 'Confirm password',
    confirmPasswordPlaceholder: 'Confirm password',
    saveChangesBtn: 'Save changes',
    credentialsUpdateModalTitle: 'Credentials update',
    emailChangeWarningText: 'You have changed your email address. For security and access control reasons, you must enter and confirm a new password.',
    newAccessPasswordLabel: 'New access password',
    enterNewPasswordPlaceholder: 'Enter new password',
    cancelBtn: 'Cancel',
    confirmChangeBtn: 'Confirm change',
    photoUpdatedMsg: 'Photo updated successfully',
    savedSuccessMsg: 'Changes saved successfully',
    passwordWarningMsg: 'You must enter and confirm a new password for security when changing your email.',
    emailChangedMsg: 'Email updated successfully. Redirecting…',
    eyebrow: 'MY ACCOUNT',
    pageDescription: 'View your employee data, update your contact info and manage your account security.',
    profileLabel: 'RECEPTION PROFILE',
    sectionsLabel: 'SECTIONS',
    gymLabel: 'Gym',
    scheduleLabel: 'Schedule',
    phoneLabel: 'Mobile',
    changePhoto: 'Change photo',
    navPersonal: 'Employee data',
    navPersonalDesc: 'Personal information',
    navContact: 'Contact & access',
    navContactDesc: 'Mobile and email',
    navSchedule: 'Schedule',
    navScheduleDesc: 'Work shift',
    navLocation: 'Gym',
    navLocationDesc: 'Address and map',
    navSecurity: 'Security',
    navSecurityDesc: 'Access password',
    navCredential: 'ID card',
    navCredentialDesc: 'Card, QR and fingerprint',
    personalEyebrow: 'PERSONAL INFORMATION',
    personalDescription: 'This data is managed by the owner. If something is wrong, ask them to fix it.',
    contactEyebrow: 'CONTACT',
    contactTitle: 'Mobile and email',
    contactDescription: 'You can update your mobile and email. Your email is also your login.',
    emailNotice: 'If you change your login email you must set a new password and sign in again.',
    scheduleEyebrow: 'SHIFT',
    scheduleDescription: 'Your schedule is assigned by the gym owner.',
    locationEyebrow: 'BRANCH',
    openInMaps: 'Open in Google Maps',
    securityEyebrow: 'SECURITY',
    securityDescription: 'Leave it blank if you do not want to change it.',
    securityNoticeTitle: 'Protect your reception account',
    securityNoticeText: 'Use a password of at least 8 characters that you do not use elsewhere.',
    saveTitle: 'Updated your information?',
    saveDescription: 'Only your mobile, email and password will be saved.',
    roleValue: 'Reception',
    notSet: 'Not assigned'
  }
};
type Lang = keyof typeof translations;
type TKey = keyof typeof translations.es;
const t = (key: TKey) => {
  const lang: Lang = currentLang.value === 'en' ? 'en' : 'es';
  return translations[lang][key] || translations.es[key] || key;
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
  title: TKey;
  desc: TKey;
  icon: string[];
};
const sections: NavSection[] = [
  {
    id: 'rec-personal',
    title: 'navPersonal',
    desc: 'navPersonalDesc',
    icon: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  },
  {
    id: 'rec-contact',
    title: 'navContact',
    desc: 'navContactDesc',
    icon: ['M4 4h16v16H4z', 'm4 7 8 6 8-6'],
  },
  {
    id: 'rec-schedule',
    title: 'navSchedule',
    desc: 'navScheduleDesc',
    icon: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
  },
  {
    id: 'rec-location',
    title: 'navLocation',
    desc: 'navLocationDesc',
    icon: ['M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z', 'M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  },
  {
    id: 'rec-security',
    title: 'navSecurity',
    desc: 'navSecurityDesc',
    icon: ['M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M8 10V7a4 4 0 0 1 8 0v3'],
  },
  {
    id: 'rec-credencial',
    title: 'navCredential',
    desc: 'navCredentialDesc',
    icon: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M7 10h3v3H7z', 'M14 10h4', 'M14 14h4'],
  },
];
// Una sección a la vez.
const { activa: activeSection, ir: scrollToSection } = useSeccionesPagina('rec-personal');
/* =========================================================
   FORMULARIO
   ========================================================= */
const loadingProfile = ref(false);
const savingProfile = ref(false);
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const form = reactive({
  rol: 'Recepción', email: '', curp: '', nombres: '', apellidoP: '', apellidoM: '', fechaNac: '', celular: '',
  horaEntrada: '', horaSalida: '', password: '', confirmPassword: '', passwordActual: ''
});
// Ubicación del gimnasio: llega de solo lectura, la administra el propietario.
const ubicacion = reactive({
  nombreGimnasio: '', entidad: '', municipio: '', colonia: '', calle: '', numExt: '', latitud: '', longitud: ''
});
const originalEmail = ref(form.email);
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
const pad2 = (n: number) => String(n).padStart(2, '0');
const fmt12 = (h: string) => {
  if (!h) return '—';
  const [hh = 0, mm = 0] = h.split(':').map(Number);
  const suf = hh >= 12 ? 'p. m.' : 'a. m.';
  return `${(hh % 12) || 12}:${pad2(mm)} ${suf}`;
};
const entradaTxt = computed(() => (form.horaEntrada ? fmt12(form.horaEntrada) : t('notSet')));
const salidaTxt = computed(() => (form.horaSalida ? fmt12(form.horaSalida) : t('notSet')));
const horarioResumen = computed(() =>
  form.horaEntrada && form.horaSalida ? `${fmt12(form.horaEntrada)} – ${fmt12(form.horaSalida)}` : t('notSet')
);
const fechaNacTxt = computed(() => {
  const [y, m, d] = (form.fechaNac || '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : '—';
});
const direccionLinea = computed(() => [ubicacion.calle, ubicacion.numExt ? `#${ubicacion.numExt}` : ''].filter(Boolean).join(' ') || '—');
const mapsUrl = computed(() => ubicacion.latitud && ubicacion.longitud ? `https://www.google.com/maps?q=${ubicacion.latitud},${ubicacion.longitud}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([ubicacion.calle, ubicacion.colonia, ubicacion.municipio, ubicacion.entidad].filter(Boolean).join(', '))}`);
const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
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
  if (!esTelefono(form.celular)) {
    return warn(txt('Ingresa un teléfono válido, con la clave de tu país.', 'Enter a valid phone number, with your country code.'), 'rec-contact');
  }
  if (!isValidEmail(form.email)) {
    return warn(txt('Escribe un correo válido.', 'Enter a valid email.'), 'rec-contact');
  }
  if (form.password || form.confirmPassword) {
    if (form.password.length < 8) {
      return warn(txt('La contraseña debe tener al menos 8 caracteres.', 'Password must be at least 8 characters.'), 'rec-security');
    }
    if (form.password !== form.confirmPassword) {
      return warn(txt('Las contraseñas no coinciden.', 'Passwords do not match.'), 'rec-security');
    }
  }
  if (form.password && !form.passwordActual) {
    return warn(txt('Escribe tu contraseña actual para confirmar el cambio.', 'Enter your current password to confirm the change.'), 'rec-security');
  }
  return true;
};
const getToken = (): string => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token','auth_token','access_token','gym_token','GYM_ACCOUNT_token','gymAccountToken']) {
      const value = storage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth','user','session','gymAccount','gym_account']) {
      try {
        const obj = JSON.parse(storage.getItem(key) || 'null');
        const value = obj?.token || obj?.access_token || obj?.accessToken;
        if (value) return String(value).replace(/^Bearer\s+/i, '');
      } catch {}
    }
  }
  return '';
};
const perfilRequest = async (options: RequestInit = {}) => {
  const token = getToken();
  if (!token) throw new Error('La sesión ha caducado. Inicia sesión nuevamente.');
  const response = await fetch(`${API}/api/personal/mi-perfil-recepcion`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    cache: 'no-store'
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const first = data?.errors && Object.values(data.errors).flat()[0];
    throw new Error(String(first || data?.message || 'No fue posible consultar el perfil de recepción.'));
  }
  return data;
};
// Cambios sin guardar: la barra "Guardar" solo flota al pie cuando los hay (FfSaveBar).
const instantanea = ref('');
const instantaneaUbicacion = ref('');
const hayCambios = computed(() => !loadingProfile.value && instantanea.value !== ''
  && (JSON.stringify(form) !== instantanea.value || !!avatarFile.value || JSON.stringify(ubicacion) !== instantaneaUbicacion.value));
const marcarSinCambios = () => nextTick(() => { instantanea.value = JSON.stringify(form); instantaneaUbicacion.value = JSON.stringify(ubicacion); });
const aplicarPerfil = (data: any) => {
  const p = data.personal || {};
  form.nombres = String(p.Nombre ?? '');
  form.apellidoP = String(p.Apellido_P ?? '');
  form.apellidoM = String(p.Apellido_M ?? '');
  form.curp = String(p.Curp ?? '');
  form.fechaNac = String(p.Fecha_Nacimiento ?? '').slice(0, 10);
  form.celular = String(p.Celular ?? '');
  form.email = String(p.Correo_Electronico ?? '');
  form.rol = 'Recepción';
  originalEmail.value = form.email.trim().toLowerCase();
  form.password = '';
  form.confirmPassword = '';
  form.passwordActual = '';
  const jornadas = Array.isArray(data.horarios) ? data.horarios : [];
  form.horaEntrada = String(jornadas[0]?.Horario_Entrada || '').slice(0, 5);
  form.horaSalida = String(jornadas[0]?.Horario_Salida || '').slice(0, 5);
  Object.assign(ubicacion, { nombreGimnasio: '', entidad: '', municipio: '', colonia: '', calle: '', numExt: '', latitud: '', longitud: '' }, data.ubicacion || {});
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  previewImage.value = data.foto_url || null;
  avatarFile.value = null;
  actualizarMapa();
  void marcarSinCambios();
};
const cargarPerfil = async () => {
  loadingProfile.value = true;
  try { aplicarPerfil(await perfilRequest()); }
  catch (error) { showNotification(textoSeguro(error, 'No se pudo cargar el perfil.'), 'error', 6000); }
  finally { loadingProfile.value = false; }
};
const guardarPerfil = async () => {
  if (savingProfile.value || !validateForm()) return;
  savingProfile.value = true;
  try {
    const body = new FormData();
    body.set('celular', form.celular);
    body.set('email', form.email.trim().toLowerCase());
    if (form.password) {
      body.set('password', form.password);
      body.set('password_confirmation', form.confirmPassword);
    }
    if (form.passwordActual) body.set('password_actual', form.passwordActual);
    if (avatarFile.value) body.set('foto', avatarFile.value);
    const cambioAcceso = !!form.password || form.email.trim().toLowerCase() !== originalEmail.value;
    aplicarPerfil(await perfilRequest({ method: 'POST', body }));
    showEmailModal.value = false;
    showNotification('Datos de recepción guardados correctamente.', 'success');
    window.dispatchEvent(new CustomEvent('sahwa:staff-profile-updated'));
    if (cambioAcceso) {
      for (const store of [localStorage, sessionStorage]) {
        for (const key of ['token','auth_token','access_token','gym_token','GYM_ACCOUNT_token','gymAccountToken','user','auth','session','gymAccount','gym_account']) store.removeItem(key);
      }
      await router.replace({ name: 'login' });
    }
  } catch (error) {
    showNotification(textoSeguro(error, 'No se pudo guardar tu perfil.'), 'error', 6000);
  } finally { savingProfile.value = false; }
};
const handleSaveChanges = () => {
  if (!validateForm() || savingProfile.value) return;
  if (form.email.trim().toLowerCase() !== originalEmail.value && !form.password) {
    showEmailModal.value = true;
    return;
  }
  void guardarPerfil();
};
const confirmEmailAndPasswordChange = () => {
  if (!form.password || form.password.length < 8 || form.password !== form.confirmPassword) {
    showNotification(t('passwordWarningMsg'), 'warning');
    return;
  }
  if (!form.passwordActual) {
    showNotification(txt('Escribe tu contraseña actual para confirmar el cambio.', 'Enter your current password to confirm the change.'), 'warning');
    return;
  }
  void guardarPerfil();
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
  showNotification(txt('Fotografía lista para guardar.', 'Photo ready to save.'), 'info');
};
/* =========================================================
   MAPA DE SOLO LECTURA
   Muestra la ubicación del gimnasio sin permitir arrastrar el
   marcador, hacer zoom ni desplazar el mapa.
   ========================================================= */
const mapContainer = ref<HTMLElement | null>(null);
let mapInstance: L.Map | null = null;
let resizeObserver: ResizeObserver | null = null;
const mapCargando = ref(true);
function handleWindowResizeMap() {
  mapInstance?.invalidateSize();
}
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
function initMap() {
  if (!mapContainer.value) return;
  const lat = parseFloat(ubicacion.latitud);
  const lng = parseFloat(ubicacion.longitud);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) { mapCargando.value = false; return; }
  mapInstance = L.map(mapContainer.value, {
    center: [lat, lng],
    zoom: 16,
    zoomControl: false,
    attributionControl: false,
    dragging: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false,
    touchZoom: false,
  });
  L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(mapInstance);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    subdomains: 'abc',
    maxZoom: 19,
  }).addTo(mapInstance);
  // Pin propio (no depende de las imágenes por defecto de Leaflet)
  const pinIcon = L.divIcon({
    className: 'gym-pin',
    html: '<span class="gym-pin-body"><span class="gym-pin-dot"></span></span>',
    iconSize: [36, 42],
    iconAnchor: [18, 40],
    popupAnchor: [0, -38],
  });
  L.marker([lat, lng], { icon: pinIcon, interactive: true, keyboard: false })
    .addTo(mapInstance)
    .bindPopup(
      `<strong>${escapeHtml(ubicacion.nombreGimnasio)}</strong><br>${escapeHtml(direccionLinea.value)}, ${escapeHtml(ubicacion.colonia)}`
    )
    .openPopup();
  // Esperamos a que el layout esté asentado antes de medir el contenedor
  const finalizarCarga = () => {
    mapInstance?.invalidateSize();
    mapCargando.value = false;
  };
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(finalizarCarga, 250)));
  if ('ResizeObserver' in window && mapContainer.value) {
    resizeObserver = new ResizeObserver(() => mapInstance?.invalidateSize());
    resizeObserver.observe(mapContainer.value);
  }
  window.addEventListener('resize', handleWindowResizeMap);
}
function actualizarMapa() {
  if (mapInstance) { mapInstance.remove(); mapInstance = null; }
  mapCargando.value = true;
  if (!ubicacion.latitud || !ubicacion.longitud) { mapCargando.value = false; return; }
  nextTick(() => initMap());
}
onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  void cargarPerfil();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  window.removeEventListener('resize', handleWindowResizeMap);
  resizeObserver?.disconnect();
  resizeObserver = null;
  mapInstance?.remove();
  mapInstance = null;
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
});
</script>
<template>
  <HeadingGYM_RECEPCIONIST>
    <NotificationSystem ref="toastRef" />
    <main class="settings-page">
      <!-- ENCABEZADO GENERAL -->
      <FfEncabezado icono="ficha" :ruta="t('eyebrow')" :titulo="t('profileTitle')" :detalle="t('pageDescription')" />
      <!-- LAYOUT PRINCIPAL -->
      <div class="settings-layout">
        <!-- COLUMNA IZQUIERDA / RESUMEN -->
        <aside class="profile-sidebar">
          <section id="rec-summary" class="profile-summary">
            <div class="profile-top-label">{{ t('profileLabel') }}</div>
            <div
              class="avatar-wrapper"
              role="button"
              tabindex="0"
              :title="t('uploadPhotoTooltip')"
              @click="openPhotoOptions"
              @keydown.enter.prevent="openPhotoOptions"
            >
              <div class="avatar-circle">
                <img v-if="previewImage" :src="previewImage" :alt="t('uploadPhotoTooltip')" class="avatar-img" />
                <svg v-else viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
              </div>
              <span class="avatar-action" :title="t('uploadPhotoTooltip')">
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
                {{ t('roleValue') }}
              </span>
              <p>{{ t('profileHintText') }}</p>
            </div>
            <div class="profile-divider"></div>
            <div class="profile-data-list">
              <div class="profile-data-item">
                <span>{{ t('gymLabel') }}</span>
                <strong>{{ ubicacion.nombreGimnasio }}</strong>
              </div>
              <div class="profile-data-item">
                <span>{{ t('scheduleLabel') }}</span>
                <strong>{{ horarioResumen }}</strong>
              </div>
              <div class="profile-data-item">
                <span>{{ t('phoneLabel') }}</span>
                <strong>{{ form.celular || '—' }}</strong>
              </div>
            </div>
            <button type="button" class="sidebar-photo-btn" @click="openPhotoOptions">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              {{ t('changePhoto') }}
            </button>
          </section>
          <!-- NAVEGACIÓN -->
          <FfMenuSecciones :secciones="sections.map((s) => ({ id: s.id, titulo: t(s.title), detalle: t(s.desc), icono: s.icon }))" :activa="activeSection" :etiqueta="t('sectionsLabel')" @ir="scrollToSection" />
        </aside>
        <!-- FORMULARIO -->
        <div class="settings-content">
          <form @submit.prevent="handleSaveChanges">
            <!-- DATOS DEL EMPLEADO (solo lectura) -->
            <div data-seccion="rec-personal" class="perfil-grupo">
            <section id="rec-personal" class="settings-card">
              <header class="card-header card-header-actions">
                <div class="card-header-main">
                  <div class="card-header-icon">
                    <svg viewBox="0 0 24 24">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                      <circle cx="12" cy="7" r="4"/>
                    </svg>
                  </div>
                  <div>
                    <span class="card-eyebrow">{{ t('personalEyebrow') }}</span>
                    <h2>{{ t('employeeDataTitle') }}</h2>
                    <p>{{ t('personalDescription') }}</p>
                  </div>
                </div>
                <span class="readonly-chip">
                  <svg viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                  </svg>
                  {{ t('readOnlyBadge') }}
                </span>
              </header>
              <div class="form-grid">
                <div class="input-group">
                  <label for="rol">{{ t('systemRoleLabel') }}</label>
                  <input id="rol" type="text" :value="form.rol" disabled />
                </div>
                <div class="input-group">
                  <label for="curp">{{ t('curpLabel') }}</label>
                  <input id="curp" type="text" :value="form.curp" disabled />
                </div>
                <div class="input-group">
                  <label for="nombres">{{ t('namesLabel') }}</label>
                  <input id="nombres" type="text" :value="form.nombres" disabled />
                </div>
                <div class="input-group">
                  <label for="apellidoP">{{ t('paternalLastNameLabel') }}</label>
                  <input id="apellidoP" type="text" :value="form.apellidoP" disabled />
                </div>
                <div class="input-group">
                  <label for="apellidoM">{{ t('maternalLastNameLabel') }}</label>
                  <input id="apellidoM" type="text" :value="form.apellidoM" disabled />
                </div>
                <div class="input-group">
                  <label for="fechaNac">{{ t('birthDateLabel') }}</label>
                  <input id="fechaNac" type="text" :value="fechaNacTxt" disabled />
                </div>
              </div>
            </section>
            </div>
            <!-- CONTACTO Y ACCESO (editable) -->
            <div data-seccion="rec-contact" class="perfil-grupo">
            <section id="rec-contact" class="settings-card">
              <header class="card-header">
                <div class="card-header-icon">
                  <svg viewBox="0 0 24 24">
                    <path d="M4 4h16v16H4z"/>
                    <path d="m4 7 8 6 8-6"/>
                  </svg>
                </div>
                <div>
                  <span class="card-eyebrow">{{ t('contactEyebrow') }}</span>
                  <h2>{{ t('contactTitle') }}</h2>
                  <p>{{ t('contactDescription') }}</p>
                </div>
              </header>
              <div class="form-grid">
                <div class="input-group">
                  <label for="celular">{{ t('cellphoneEditableLabel') }}</label>
                  <div class="input-with-icon ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8.01 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <input
                      id="celular"
                      :value="form.celular"
                      type="tel"
                      inputmode="tel"
                      autocomplete="tel"
                      :placeholder="ejemploTelefono()"
                      required
                      @input="onPhoneInput"
                    />
                  </div>
                </div>
                <div class="input-group">
                  <label for="email">{{ t('emailLabel') }}</label>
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
                <div><span>{{ t('emailNotice') }}</span></div>
              </div>
            </section>
            </div>
            <!-- HORARIO (solo lectura) -->
            <div data-seccion="rec-schedule" class="perfil-grupo">
            <section id="rec-schedule" class="settings-card">
              <header class="card-header card-header-actions">
                <div class="card-header-main">
                  <div class="card-header-icon">
                    <svg viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="9"/>
                      <path d="M12 7v5l3 2"/>
                    </svg>
                  </div>
                  <div>
                    <span class="card-eyebrow">{{ t('scheduleEyebrow') }}</span>
                    <h2>{{ t('workScheduleTitle') }}</h2>
                    <p>{{ t('scheduleDescription') }}</p>
                  </div>
                </div>
                <span class="readonly-chip">
                  <svg viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                  </svg>
                  {{ t('readOnlyBadge') }}
                </span>
              </header>
              <div class="form-grid">
                <div class="input-group">
                  <label for="horaEntrada">{{ t('entryTimeLabel') }}</label>
                  <div class="input-with-icon disabled ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="9"/>
                      <path d="M12 7v5l3 2"/>
                    </svg>
                    <input id="horaEntrada" type="text" :value="entradaTxt" disabled />
                  </div>
                </div>
                <div class="input-group">
                  <label for="horaSalida">{{ t('exitTimeLabel') }}</label>
                  <div class="input-with-icon disabled ff-field-box">
                    <svg viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="9"/>
                      <path d="M12 7v5l3 2"/>
                    </svg>
                    <input id="horaSalida" type="text" :value="salidaTxt" disabled />
                  </div>
                </div>
              </div>
            </section>
            </div>
            <!-- UBICACIÓN DEL GIMNASIO (solo lectura) -->
            <div data-seccion="rec-location" class="perfil-grupo">
            <section id="rec-location" class="settings-card">
              <header class="card-header card-header-actions">
                <div class="card-header-main">
                  <div class="card-header-icon">
                    <svg viewBox="0 0 24 24">
                      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/>
                      <circle cx="12" cy="10" r="3"/>
                    </svg>
                  </div>
                  <div>
                    <span class="card-eyebrow">{{ t('locationEyebrow') }}</span>
                    <h2>{{ t('locationTitle') }}</h2>
                    <p>{{ t('locationHintText') }}</p>
                  </div>
                </div>
                <span class="readonly-chip">
                  <svg viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                  </svg>
                  {{ t('readOnlyBadge') }}
                </span>
              </header>
              <div class="location-layout">
                <div class="location-fields">
                  <div class="form-grid">
                    <div class="input-group">
                      <label>{{ t('labelState') }}</label>
                      <input type="text" :value="ubicacion.entidad" disabled />
                    </div>
                    <div class="input-group">
                      <label>{{ t('labelMunicipality') }}</label>
                      <input type="text" :value="ubicacion.municipio" disabled />
                    </div>
                    <div class="input-group">
                      <label>{{ t('labelNeighborhood') }}</label>
                      <input type="text" :value="ubicacion.colonia" disabled />
                    </div>
                    <div class="input-group">
                      <label>{{ t('labelStreetAddress') }}</label>
                      <input type="text" :value="direccionLinea" disabled />
                    </div>
                  </div>
                  <a v-if="ubicacion.calle || (ubicacion.latitud && ubicacion.longitud)" class="maps-link" :href="mapsUrl" target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 24 24">
                      <path d="M14 3h7v7"/>
                      <path d="M10 14 21 3"/>
                      <path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>
                    </svg>
                    {{ t('openInMaps') }}
                  </a>
                </div>
                <div class="map-column">
                  <div class="map-stage">
                    <div ref="mapContainer" class="leaflet-map"></div><p v-if="!ubicacion.latitud || !ubicacion.longitud" class="map-no-location">{{ $tx('El gimnasio todavía no tiene coordenadas registradas.', 'The gym has no coordinates yet.') }}</p>
                    <div class="map-readonly-badge">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <rect x="3" y="11" width="18" height="11" rx="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                      {{ t('readOnlyBadge') }}
                    </div>
                    <div v-if="mapCargando" class="map-loading">
                      <span class="map-spinner"></span>
                      {{ txt('Cargando mapa…', 'Loading map…') }}
                    </div>
                  </div>
                </div>
              </div>
            </section>
            </div>
            <!-- SEGURIDAD -->
            <div data-seccion="rec-security" class="perfil-grupo">
            <section id="rec-security" class="settings-card">
              <header class="card-header">
                <div class="card-header-icon security">
                  <svg viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                  </svg>
                </div>
                <div>
                  <span class="card-eyebrow warn">{{ t('securityEyebrow') }}</span>
                  <h2>{{ t('securityAndPasswordTitle') }}</h2>
                  <p>{{ t('securityDescription') }}</p>
                </div>
              </header>
              <div class="security-notice">
                <svg viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  <path d="m9 12 2 2 4-4"/>
                </svg>
                <div>
                  <strong>{{ t('securityNoticeTitle') }}</strong>
                  <span>{{ t('securityNoticeText') }}</span>
                </div>
              </div>
              <div class="form-grid">
                <div class="input-group">
                  <label for="password">{{ t('newPasswordLabel') }}</label>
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
                      :placeholder="t('optionalPlaceholder')"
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
                  <label for="confirmPassword">{{ t('confirmPasswordLabel') }}</label>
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
                <div v-if="form.password || form.email.trim().toLowerCase() !== originalEmail" class="input-group">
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
            <div data-seccion="rec-credencial" class="perfil-grupo">
            <PasskeysPanel v-if="BIOMETRIA" />
            <MiCredencialCard endpoint="/api/personal/mi-credencial" />
            </div>
            <!-- GUARDAR -->
            <FfSaveBar
              :sucio="hayCambios"
              :guardando="savingProfile"
              :deshabilitado="loadingProfile"
              :titulo="t('saveTitle')"
              :descripcion="t('saveDescription')"
              :texto-guardar="t('saveChangesBtn')"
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
                :placeholder="t('confirmPasswordPlaceholder')"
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
        :file-prefix="'recepcion'"
        :max-bytes="4 * 1024 * 1024"
        @picked="onPhotoPicked"
        @notify="(message, type) => showNotification(message, type)"
      />
    </main>
  </HeadingGYM_RECEPCIONIST>
</template>
<style scoped src="../../GYM/Profile/profile-base.css">
</style>
<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-sidebar.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-form.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-modal.css"></style>

<style scoped>

.avatar-wrapper:focus-visible,
.sidebar-photo-btn:focus-visible,
.maps-link:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.profile-divider {
  height: 1px;
  margin: 20px 0;
  background: var(--line);
}
.profile-data-item strong {
  min-width: 0;
  max-width: 170px;
  overflow: hidden;
  color: var(--text);
  font-size: 0.75rem;
  font-weight: 600;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */

.card-header-actions {
  justify-content: space-between;
  gap: 18px;
}
.card-header-main {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.card-header > div:last-child,
.card-header-main > div:last-child { min-width: 0; }
.readonly-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  color: var(--muted);
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  font-size: 0.6562rem;
  font-weight: 800;
  letter-spacing: 0.4px;
  text-transform: uppercase;
}
.readonly-chip svg {
  width: 12px;
  height: 12px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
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
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.input-group > input:hover:not(:disabled) { border-color: rgba(255, 255, 255, 0.25); }
.input-group > input:focus {
  background: var(--field);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.input-group > input::placeholder { color: var(--muted2); }
/* Campos bloqueados */
.input-group > input:disabled {
  color: var(--muted);
  cursor: not-allowed;
  background: rgba(255, 255, 255, 0.03);
  border-color: var(--line);
  -webkit-text-fill-color: var(--muted);
  opacity: 1;
}
.input-with-icon.disabled {
  background: rgba(255, 255, 255, 0.03);
  border-color: var(--line);
  cursor: not-allowed;
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.input-with-icon > svg { width: 16px; height: 16px; margin-left: 13px; fill: none; stroke: var(--muted2); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.input-with-icon input { width: 100%; min-width: 0; height: 100%; padding: 0 12px 0 6px; color: var(--text); font-size: 0.875rem; background: transparent; border: 0; outline: none; }

.input-with-icon input:disabled {
  color: var(--muted);
  cursor: not-allowed;
  -webkit-text-fill-color: var(--muted);
  opacity: 1;
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.input-with-icon input::placeholder { color: var(--muted2); }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.toggle-password-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

.security-notice.contact-notice {
  margin: 20px 0 0;
  background: var(--accent-soft);
  border-color: var(--accent-border);
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.security-notice > svg { width: 22px; height: 22px; flex: none; fill: none; stroke: var(--ui-warning); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }

.security-notice.contact-notice > svg { stroke: var(--accent); }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.security-notice strong { color: var(--text); font-size: 0.7812rem; }

/* =========================================================
   UBICACIÓN (solo lectura)
========================================================= */
.location-layout {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  gap: 22px;
  align-items: start;
}
.location-fields { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.maps-link {
  width: fit-content;
  height: 40px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--accent);
  text-decoration: none;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  transition: filter 0.2s;
}
.maps-link:hover { filter: brightness(1.15); }
.maps-link svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.map-column {
  min-width: 0;
  padding: 14px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.map-stage { position: relative; min-width: 0; }
.leaflet-map {
  width: 100%;
  height: 340px;
  overflow: hidden;
  background: var(--ui-bg);
  border-radius: 12px;
  z-index: 1;
  cursor: default;
}
.map-readonly-badge {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  color: var(--muted);
  background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 92%, transparent);
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  font-size: 0.6562rem;
  font-weight: 800;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  pointer-events: none;
}
.map-readonly-badge svg { width: 12px; height: 12px; color: var(--accent); }
.map-loading {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--muted);
  background: var(--ui-bg);
  border-radius: 12px;
  font-size: 0.7812rem;
}
.map-spinner {
  width: 14px;
  height: 14px;
  display: inline-block;
  flex: none;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: map-spin 0.8s linear infinite;
}
@keyframes map-spin { to { transform: rotate(360deg); } }
/* ---------- Pin y controles de Leaflet ---------- */
:deep(.gym-pin) { background: transparent; border: 0; }
:deep(.gym-pin-body) {
  position: relative;
  display: block;
  width: 34px;
  height: 34px;
  margin: 0 1px;
  background: var(--accent, #d4d4d4);
  border: 3px solid #fff;
  border-radius: 50% 50% 50% 0;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.4);
  transform: rotate(-45deg);
}
:deep(.gym-pin-dot) {
  position: absolute;
  inset: 0;
  width: 10px;
  height: 10px;
  margin: auto;
  background: #fff;
  border-radius: 50%;
}
:deep(.leaflet-control-attribution) { color: var(--ui-muted) !important; background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 88%, transparent) !important; font-size: 0.62rem !important; }
:deep(.leaflet-control-attribution a) { color: var(--ui-accent) !important; }
:deep(.leaflet-popup-content-wrapper),
:deep(.leaflet-popup-tip) { color: var(--ui-title) !important; background: var(--ui-bg) !important; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.warning-icon-wrapper svg { width: 28px; height: 28px; }

/* ---------- Visor ---------- */

/* ---------- Capturar ---------- */

/* ---------- Transición ---------- */

/* =========================================================
   TABLET
========================================================= */
@media (max-width: 1180px) {
  .settings-layout { grid-template-columns: 250px minmax(0, 1fr); gap: 18px; }
  .settings-card { padding: 24px; }
  .location-layout { grid-template-columns: minmax(0, 1fr); }
}
/* =========================================================
   MÓVIL / TABLET PEQUEÑA
========================================================= */
@media (max-width: 900px) {
  .settings-page { padding: 24px 18px 50px; }
  .settings-layout { grid-template-columns: minmax(0, 1fr); }
  .profile-summary { padding: 22px; }
  .form-grid { grid-template-columns: minmax(0, 1fr); }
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
  .card-header-actions { flex-direction: column; align-items: flex-start; gap: 12px; }
  .card-header-main { gap: 12px; }
  .map-column { padding: 10px; }
  .leaflet-map { height: 260px; }
  .maps-link { width: 100%; justify-content: center; }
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
  .map-spinner { animation-duration: 1.4s !important; }
}
</style>
<style scoped>
/* Reglas de contraseña a lo ancho de la rejilla de dos columnas. */
.pw-span { grid-column: 1 / -1; }
.settings-page > .ff-enc { margin-bottom: 22px; }
@media (max-width: 640px) { .settings-page > .ff-enc { margin-bottom: 14px; } }
</style>
<style scoped src="../../GYM/Profile/profile-secciones.css"></style>
