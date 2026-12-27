<script setup lang="ts">
import { tx } from '@/composables/useUiLang';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { ref, reactive, onMounted, onUnmounted, computed, watch, nextTick } from 'vue';
import FfSaveBar from '@/components/ui/FfSaveBar.vue';
import { useRouter, useRoute } from 'vue-router';
import HeadingGYM_ACCOUNT from '../HeadingGYM_ACCOUNT.vue';
import RegisterGymModal from '../Branches/RegisterBranchModal.vue';
import RegistrarNuevaCuentaGym from '../../GYM/Modal/RegistrarNuevaCuentaGym.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { useLiveValidation, reglaCorreo } from '@/composables/useLiveValidation';
import { validateImageFile } from '@/utils/security';
import GymPhotoCapture from '@/components/GYM/Media/GymPhotoCapture.vue';
import StripeCuentaCard from './StripeCuentaCard.vue';
import DatosFiscalesCard from '@/components/GYM/Facturacion/DatosFiscalesCard.vue';
import DosFactoresCard from '@/components/GYM/Profile/DosFactoresCard.vue';
import PasskeysPanel from '@/components/biometria/PasskeysPanel.vue';
import MiCredencialCard from '@/components/credenciales/MiCredencialCard.vue';
import { ALL_DAYS, shiftError, type Dia, type Turno } from '@/composables/gym/profile/weeklyShifts';
// --- MAPA REAQL (Leaflet + OpenStreetMap) ---
import { useAccountProfileTexto } from '@/composables/gym/profile/useAccountProfileTexto';
import { useSeccionesPerfil } from '@/composables/gym/profile/useSeccionesPerfil';
import { nombreTitulo, soloDigitosCelular, formatearCelular } from '@/composables/gym/profile/celularPropietario';
import { crearFormPerfil } from '@/composables/gym/profile/formPerfil';
import AccountProfileSidebar from './AccountProfileSidebar.vue';
import PerfilAcercaSection from './PerfilAcercaSection.vue';
import PerfilUbicacionSection from './PerfilUbicacionSection.vue';
import PerfilSeguridadSection from './PerfilSeguridadSection.vue';
import CambioCorreoModal from './CambioCorreoModal.vue';
const currentLang = ref(localStorage.getItem('GYM_ACCOUNT-idioma') || 'es');
const router = useRouter();
const route = useRoute();
const originalEmail = ref('');
const saving = ref(false);
const loadingProfile = ref(false);
const profileError = ref('');
const branchName = ref('Sede Emiliano Zapata');
const coverFile = ref<File | null>(null);
const branchFromEvent = ref(0);
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const tokenFromStorage = (): string => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const name of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(name);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const name of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const value = JSON.parse(storage.getItem(name) || 'null');
        const tokenValue = value?.token || value?.access_token || value?.accessToken;
        if (tokenValue) return String(tokenValue).replace(/^Bearer\s+/i, '');
      } catch { /* No era JSON. */ }
    }
  }
  return '';
};
const storedBranchId = (): number => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const keyName of ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id']) {
      const raw = storage.getItem(keyName);
      if (!raw) continue;
      let entry: unknown = raw;
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const obj = parsed as Record<string, unknown>;
          entry = obj.ID_Sede ?? obj.sede_id ?? obj.id ?? obj.value ?? 0;
        } else entry = parsed;
      } catch { /* Usar cadena. */ }
      const id = Number(entry);
      if (Number.isInteger(id) && id > 0) return id;
    }
  }
  return 1;
};
const getBranchId = (): number => {
  if (branchFromEvent.value > 0) return branchFromEvent.value;
  const queryId = Number(route.query.sede_id);
  return Number.isInteger(queryId) && queryId > 0 ? queryId : storedBranchId();
};
const validImage = (file: File): boolean => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size >= 3 * 1024 * 1024) {
    showNotification(txt('Solo JPG, PNG o WEBP de menos de 3 MB.', 'Only JPG, PNG or WEBP under 3 MB.'), 'warning');
    return false;
  }
  return true;
};
// Textos ES/EN del perfil (i18n.js + respaldos propios): composable compartido con las secciones.
const { t, tr, txt } = useAccountProfileTexto(currentLang);
// Municipio y estado sin coma suelta cuando falta alguno.
const ubicacionResumen = computed(() => [form.municipio, form.entidad].map((v) => String(v || '').trim()).filter(Boolean).join(', ') || '—');
const handleLangChange = (e: Event) => {
  const customEvent = e as CustomEvent<{ idioma?: string }>;
  if (customEvent.detail && customEvent.detail.idioma) {
    currentLang.value = customEvent.detail.idioma;
  }
};
// Menú de secciones (useSeccionesPerfil).
const { sections, activeSection, scrollToSection } = useSeccionesPerfil();
onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  // Acceso directo desde "Configuración rápida": /GYM_ACCOUNT/profile#gym-payments
  if (route.hash && sections.some((x) => `#${x.id}` === route.hash)) nextTick(() => setTimeout(() => scrollToSection(route.hash.slice(1)), 350));
  window.addEventListener('sahwa:branch-changed', onBranchChanged);
  void loadProfile();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  window.removeEventListener('sahwa:branch-changed', onBranchChanged);
  requestSequence++;
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  if (previewCoverImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewCoverImage.value);
});
const allDays = ALL_DAYS;
const previewImage = ref<string | null>(null);
const avatarFile = ref<File | null>(null);
const coverFileInput = ref<HTMLInputElement | null>(null);
const previewCoverImage = ref<string | null>(null);
const showAddSedeModal = ref(false);
const showAddGymModal = ref(false);
const showEmailModal = ref(false);
const toastRef = ref<InstanceType<typeof NotificationSystem> | null>(null);
// Nombre en formato título y celular mexicano sin +52 (celularPropietario.ts).
const normalizarNombrePropietario = (): void => {
  form.nombrePropietario = nombreTitulo(form.nombrePropietario);
};
const avisoPrefijoCelular = (): void => {
  showNotification(txt('No incluyas +52. Ingresa solamente los 10 dígitos de tu celular.', 'Do not include +52. Enter only your 10-digit mobile number.'), 'warning');
};
const actualizarCelularPropietario = (event: Event): void => {
  const input = event.target as HTMLInputElement;
  const texto = String(input.value ?? '');
  const numeros = soloDigitosCelular(texto);
  if (texto.includes('+') || numeros.length > 10) {
    avisoPrefijoCelular();
    input.value = form.celularPropietario;
    return;
  }
  form.celularPropietario = formatearCelular(texto);
  input.value = form.celularPropietario;
};
const pegarCelularPropietario = (event: ClipboardEvent): void => {
  const texto = event.clipboardData?.getData('text') || '';
  if (texto.includes('+') || soloDigitosCelular(texto).length > 10) {
    event.preventDefault();
    avisoPrefijoCelular();
  }
};
const bloquearPrefijoCelular = (event: KeyboardEvent): void => {
  if (event.key === '+') { event.preventDefault(); avisoPrefijoCelular(); }
};
const celularPropietarioParaGuardar = (): string => soloDigitosCelular(form.celularPropietario);

type ApiPerfil = {
  perfil: Record<string, unknown>;
  sede_nombre: string;
  sede_id: number;
  logo_url: string | null;
  portada_url: string | null;
  requires_login?: boolean;
  message?: string;
};
const apiRequest = async (path: string, options: RequestInit = {}): Promise<ApiPerfil> => {
  const token = tokenFromStorage();
  if (!token) throw new Error(txt('Sesión caducada. Inicia sesión de nuevo.', 'Session expired. Please sign in again.'));
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...options.headers },
    cache: 'no-store'
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errors = data?.errors as Record<string, string[]> | undefined;
    const detail = errors && Object.values(errors).flat()[0];
    throw new Error(String(detail || data?.message || `HTTP ${response.status}`));
  }
  return data as ApiPerfil;
};
const syncProfile = async (data: ApiPerfil): Promise<void> => {
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  if (previewCoverImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewCoverImage.value);
  const value = data.perfil || {};
  const stringFields = ['nombreGimnasio', 'nombrePropietario', 'celularPropietario', 'entidad', 'municipio', 'cp', 'status',
    'colonia', 'calle', 'otrasCalles', 'numExt', 'numInt', 'precioMes', 'precioSem', 'email',
    'descripcionGimnasio', 'latitud', 'longitud'] as const;
  for (const key of stringFields) {
    const field = value[key];
    (form as unknown as Record<string, unknown>)[key] = field == null ? '' : String(field);
  }
  form.mapZoomLevel = Number(value.mapZoomLevel) || 15;
  const amenities = value.amenidades;
  form.amenidades = Array.isArray(amenities) ? amenities.map((item: unknown, i: number) => {
    const obj = item && typeof item === 'object' ? item as Record<string, unknown> : {};
    return { id: i + 1, nombre: String(obj.nombre ?? item ?? '') };
  }).filter((item: { nombre: string }) => item.nombre.trim() !== '') : [];
  const selected = value.selectedDays;
  form.selectedDays = Array.isArray(selected) ? selected.filter((d: unknown): d is Dia =>
    typeof d === 'string' && allDays.includes(d as Dia)) : [];
  const incoming = value.horariosCompletos;
  if (incoming && typeof incoming === 'object') {
    const daysMap = incoming as Record<string, { activo?: boolean; turnos?: Turno[] }>;
    for (const day of allDays) {
      const schedule = daysMap[day];
      if (!schedule) continue;
      form.horariosCompletos[day] = {
        activo: Boolean(schedule.activo),
        turnos: Array.isArray(schedule.turnos) && schedule.turnos.length
          ? schedule.turnos.map(turn => ({ abierto: String(turn.abierto || ''), cerrado: String(turn.cerrado || '') }))
          : [{ abierto: '09:00', cerrado: '18:00' }]
      };
    }
  }
  form.password = '';
  form.confirmPassword = '';
  form.passwordActual = '';
  avatarFile.value = null;
  coverFile.value = null;
  previewImage.value = data.logo_url || null;
  previewCoverImage.value = data.portada_url || null;
  form.nombrePropietario = nombreTitulo(form.nombrePropietario);
  form.celularPropietario = formatearCelular(form.celularPropietario);
  originalEmail.value = form.email;
  branchName.value = data.sede_nombre || `Sede ${getBranchId()}`;
  showStoredPosition();
};
let requestSequence = 0;
const loadProfile = async (): Promise<void> => {
  const seq = ++requestSequence;
  loadingProfile.value = true;
  profileError.value = '';
  try {
    const data = await apiRequest(`/api/gym/perfil?sede_id=${getBranchId()}`);
    if (seq !== requestSequence) return;
    await syncProfile(data);
    await marcarSinCambios();
  } catch (error) {
    if (seq !== requestSequence) return;
    profileError.value = textoSeguro(error, txt('No se pudo cargar el perfil.','Could not load the profile.'));
    showNotification(profileError.value, 'error');
  } finally {
    if (seq === requestSequence) loadingProfile.value = false;
  }
};
const sendProfile = async (): Promise<void> => {
  if (saving.value) return;
  saving.value = true;
  try {
    const payload = {
      ...form,
      sede_id: getBranchId(),
      passwordActual: undefined,
      email: form.email.trim().toLowerCase(),
      nombrePropietario: nombreTitulo(form.nombrePropietario.trim()),
      celularPropietario: celularPropietarioParaGuardar(),
      amenidades: form.amenidades.map(item => ({ nombre: item.nombre.trim() })),
      selectedDays: form.selectedDays,
      horariosCompletos: form.horariosCompletos
    };
    const body = new FormData();
    body.set('perfil', JSON.stringify(payload));
    if (form.passwordActual) body.set('password_actual', form.passwordActual);
    if (avatarFile.value) body.set('logo', avatarFile.value);
    if (coverFile.value) body.set('portada', coverFile.value);
    const data = await apiRequest('/api/gym/perfil', { method: 'POST', body });
    showEmailModal.value = false;
    await syncProfile(data);
    await marcarSinCambios();
    showNotification(txt('Perfil guardado correctamente en el servidor.', 'Profile saved successfully.'), 'success');
    window.dispatchEvent(new CustomEvent('sahwa:gym-profile-updated', { detail: { sede_id: getBranchId() } }));
    if (data.requires_login) {
      for (const storage of [localStorage, sessionStorage]) {
        for (const keyName of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken', 'user', 'auth', 'session', 'gymAccount', 'gym_account']) {
          storage.removeItem(keyName);
        }
      }
      showNotification(txt('Credenciales actualizadas. Inicia sesión de nuevo.', 'Credentials updated. Please sign in again.'), 'info');
      await router.replace({ name: 'login' });
    }
  } catch (error) {
    showNotification(textoSeguro(error, txt('No se pudo guardar el perfil.','Could not save the profile.')), 'error', 6000);
  } finally { saving.value = false; }
};
// Validación por campo mientras se escribe (aparece al pausar o salir del campo y se quita al corregir).
const v = useLiveValidation({
  nombrePropietario: () => (!form.nombrePropietario.trim()
    ? txt('Escribe el nombre del propietario.', 'Enter the owner name.')
    : /^[\p{L}][\p{L}\s.'’-]*$/u.test(form.nombrePropietario.trim()) ? '' : txt('Solo letras, sin números.', 'Letters only, no numbers.')),
  celularPropietario: () => {
    if (!form.celularPropietario) return '';
    const n = celularPropietarioParaGuardar().length;
    return n === 10 ? '' : txt(`Debe tener 10 dígitos, sin +52 (${n}/10).`, `Must have 10 digits, without +52 (${n}/10).`);
  },
  cp: () => (!form.cp || /^\d{5}$/.test(String(form.cp).trim()) ? '' : txt(`El código postal tiene 5 dígitos (${String(form.cp).trim().length}/5).`, `Postal code has 5 digits (${String(form.cp).trim().length}/5).`)),
  email: () => reglaCorreo(form.email, currentLang.value === 'en'),
  password: () => (form.password && form.password.length < 8 ? txt(`Faltan ${8 - form.password.length} caracteres (mínimo 8).`, `${8 - form.password.length} more characters needed (min. 8).`) : ''),
  confirmPassword: () => ((form.password || form.confirmPassword) && form.password !== form.confirmPassword ? txt('Las contraseñas no coinciden.', 'Passwords do not match.') : ''),
  passwordActual: () => (form.password && !form.passwordActual ? txt('Escribe tu contraseña actual para confirmar el cambio.', 'Enter your current password to confirm the change.') : ''),
});

const validateAndSave = async (confirmedEmailChange = false): Promise<void> => {
  const errorDia = (day: Dia) => shiftError(form.horariosCompletos[day], txt);
  const invalidDay = diasSeleccionados.value.find(day => errorDia(day));
  if (invalidDay) {
    showNotification(txt(`${invalidDay}: ${errorDia(invalidDay)} Corrígelo en «Horarios del gimnasio».`, `${invalidDay}: ${errorDia(invalidDay)} Fix it in "Gym hours".`), 'warning', 6000);
    return;
  }
  normalizarNombrePropietario();
  // Cada error se muestra bajo su campo y se enfoca el primero; el aviso solo resume.
  if (!v.validateAll()) {
    showNotification(txt('Revisa los campos marcados en rojo.', 'Check the fields marked in red.'), 'warning');
    return;
  }
  const changingEmail = form.email.trim().toLowerCase() !== originalEmail.value.trim().toLowerCase();
  const changingPassword = form.password !== '';
  if (changingEmail && !confirmedEmailChange) {
    showEmailModal.value = true;
    return;
  }
  if (changingEmail && !changingPassword) {
    showNotification(txt('Define una nueva contraseña para cambiar el correo.', 'Set a new password to change email.'), 'warning');
    return;
  }
  await sendProfile();
};
const handleSaveChanges = (): void => { void validateAndSave(); };
const onBranchChanged = (event: Event): void => {
  const detail = (event as CustomEvent<Record<string, unknown>>).detail || {};
  const branch = detail.sede && typeof detail.sede === 'object' ? detail.sede as Record<string, unknown> : {};
  const id = Number(detail.sede_id ?? detail.ID_Sede ?? detail.id ?? detail.sedeId ?? branch.ID_Sede ?? storedBranchId());
  branchFromEvent.value = Number.isInteger(id) && id > 0 ? id : 0;
  void loadProfile();
};
watch(() => route.query.sede_id, () => { branchFromEvent.value = 0; void loadProfile(); });
const form = crearFormPerfil();
// Cambios sin guardar: la barra "Guardar" solo flota al pie cuando los hay; sin cambios queda al final del
// formulario y no tapa campos, las tarjetas de Stripe/Facturación ni avisos flotantes.
const instantanea = ref('');
const marcarSinCambios = async (): Promise<void> => { await nextTick(); instantanea.value = JSON.stringify(form); };
const hayCambios = computed(() => !loadingProfile.value && instantanea.value !== ''
  && (JSON.stringify(form) !== instantanea.value || !!avatarFile.value || !!coverFile.value));
const isProMember = computed(() => form.tipoMembresia.toLowerCase() === 'pro');
// Días seleccionados, siempre en orden de la semana
const diasSeleccionados = computed(() => allDays.filter((d) => form.selectedDays.includes(d)));
const showNotification = (
  msg: string,
  type: 'success' | 'warning' | 'info' | 'error' = 'success',
  duration = 4000
) => {
  toastRef.value?.notify(msg, type, duration);
};
/* =========================================================
   FOTO DEL GIMNASIO (cámara o galería)
   ========================================================= */
const showPhotoOptions = ref(false);
const openPhotoOptions = () => (showPhotoOptions.value = true);
const setAvatarFile = (file: File) => {
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  avatarFile.value = file;
  previewImage.value = URL.createObjectURL(file);
};
const onPhotoPicked = (file: File, source: 'camera' | 'gallery') => {
  if (!validImage(file)) return;
  setAvatarFile(file);
  showNotification(source === 'camera'
    ? txt('Foto tomada. Guarda los cambios para subirla.', 'Photo taken. Save changes to upload.')
    : txt('Foto seleccionada. Guarda los cambios para subirla.', 'Photo selected. Save changes to upload.'), 'info');
};
/* ---------- Portada ---------- */
const triggerCoverFileInput = () => coverFileInput.value?.click();
const onCoverFileSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) {
    const check = await validateImageFile(file, { maxBytes: 3 * 1024 * 1024 - 1 });
    if (!check.ok || !validImage(file)) {
      showNotification(check.error || txt('Selecciona una imagen válida.', 'Select a valid image.'), 'warning');
      input.value = '';
      return;
    }
    if (previewCoverImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewCoverImage.value);
    previewCoverImage.value = URL.createObjectURL(file);
    coverFile.value = file;
    showNotification(txt('Portada seleccionada. Guarda los cambios para subirla.', 'Cover selected. Save changes to upload.'), 'info');
  }
  input.value = '';
};
const confirmEmailAndPasswordChange = (): void => { void validateAndSave(true); };
const handleAddSede = () => {
  if (!isProMember.value) {
    showNotification(tr('toastProOnlySede', 'Función exclusiva para miembros Pro'), 'warning');
    return;
  }
  showAddSedeModal.value = true;
};
/* Ubicación (mapa, búsqueda y geocodificación): PerfilUbicacionSection, que expone showStoredPosition. */
const ubicacionRef = ref<InstanceType<typeof PerfilUbicacionSection> | null>(null);
const showStoredPosition = () => ubicacionRef.value?.showStoredPosition();
</script>

<template>
  <HeadingGYM_ACCOUNT>
    <NotificationSystem ref="toastRef" />
    <main class="settings-page" id="tutor-0">
      <!-- ENCABEZADO GENERAL -->
      <FfEncabezado
        icono="edificio"
        :ruta="tr('profileEyebrow', 'CONFIGURACIÓN')"
        :titulo="tx('Perfil del gimnasio', 'Gym profile')"
        :detalle="tx('Datos, ubicación, servicios y seguridad de tu gimnasio.', 'Details, location, services and security of your gym.')"
      />

      <!-- LAYOUT PRINCIPAL -->
      <div class="settings-layout">
        <!-- COLUMNA IZQUIERDA / RESUMEN -->
        <AccountProfileSidebar
          :lang="currentLang"
          :preview-image="previewImage"
          :nombre-gimnasio="form.nombreGimnasio"
          :status="form.status"
          :membresia-actual="form.membresiaActual"
          :branch-name="branchName"
          :ubicacion-resumen="ubicacionResumen"
          :sections="sections"
          :active-section="activeSection"
          @photo="openPhotoOptions"
          @navigate="scrollToSection"
        />

        <!-- FORMULARIO -->
        <div class="settings-content">
          <form @submit.prevent="handleSaveChanges">
            <p v-if="loadingProfile" class="profile-save-status">{{ txt('Cargando perfil del gimnasio...','Loading gym profile...') }}</p>
            <p v-if="profileError" class="profile-save-status error">{{ profileError }} <button type="button" @click="loadProfile">{{ txt('Reintentar','Retry') }}</button></p>

            <!-- INFORMACIÓN GENERAL -->
            <div data-seccion="gym-info" class="perfil-grupo">
            <section id="gym-info" class="settings-card">
              <header class="card-header">
                <div class="card-header-icon">
                  <svg viewBox="0 0 24 24">
                    <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5"/>
                  </svg>
                </div>
                <div>
                  <span class="card-eyebrow">{{ tr('sectionGeneralEyebrow', 'INFORMACIÓN GENERAL') }}</span>
                  <h2>{{ t('sectionGymInfo') }}</h2>
                  <p>{{ tr('sectionGeneralDescription', 'Información principal que identifica a tu gimnasio.') }}</p>
                </div>
              </header>

              <!-- PORTADA -->
              <div class="cover-field">
                <div class="field-heading">
                  <div>
                    <label>{{ t('labelCoverPhoto') }}</label>
                    <small>
                      {{ tr('coverRecommended', 'Recomendado: imagen horizontal de al menos 1200 × 400 px.') }}
                    </small>
                  </div>
                  <button
                    v-if="previewCoverImage"
                    type="button"
                    class="small-action-btn"
                    @click="triggerCoverFileInput"
                  >
                    {{ tr('changeCover', 'Cambiar portada') }}
                  </button>
                </div>

                <div class="cover-upload-container" @click="triggerCoverFileInput">
                  <img
                    v-if="previewCoverImage"
                    :src="previewCoverImage"
                    :alt="t('coverPreviewAlt')"
                    class="cover-preview-img"
                  />
                  <div v-else class="cover-placeholder-content">
                    <span class="cover-placeholder-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <rect x="3" y="3" width="18" height="18" rx="2"/>
                        <circle cx="8.5" cy="8.5" r="1.5"/>
                        <polyline points="21 15 16 10 5 21"/>
                      </svg>
                    </span>
                    <strong>{{ tr('uploadCoverTitle', 'Subir foto de portada') }}</strong>
                    <span>{{ t('coverPlaceholderText') }}</span>
                  </div>
                  <input
                    ref="coverFileInput"
                    type="file"
                    accept="image/*"
                    style="display:none"
                    @click.stop
                    @change="onCoverFileSelected"
                  />
                </div>
              </div>

              <div class="form-grid">
                <div class="input-group">
                  <label for="nombreGimnasio">{{ t('labelGymName') }}</label>
                  <input id="nombreGimnasio" v-model="form.nombreGimnasio" type="text" required />
                </div>
                <div class="input-group">
                  <label for="nombrePropietario">{{ tr('labelOwnerName', 'Nombre del propietario') }}</label>
                  <input id="nombrePropietario" v-model="form.nombrePropietario" v-bind="v.bind('nombrePropietario')" @input="normalizarNombrePropietario" type="text" maxlength="180" autocomplete="name" placeholder="Ej. Juan Pérez López" required />
                  <small v-if="v.error('nombrePropietario')" class="lv-msg">{{ v.error('nombrePropietario') }}</small>
                </div>
                <div class="input-group">
                  <label for="celularPropietario">{{ tr('labelOwnerPhone', 'Celular del propietario') }}</label>
                  <input id="celularPropietario" :value="form.celularPropietario" @input="actualizarCelularPropietario"
                    @paste="pegarCelularPropietario" @keydown="bloquearPrefijoCelular"
                    v-bind="v.bind('celularPropietario')"
                    type="tel" inputmode="tel" autocomplete="tel-national" maxlength="12" placeholder="481 123 4567" />
                  <small v-if="v.error('celularPropietario')" class="lv-msg">{{ v.error('celularPropietario') }}</small>
                </div>
              </div>

              <!-- SEDES Y GIMNASIOS -->
              <div class="branch-grid" id="tutor-23">
                <!-- Tarjeta: Sedes -->
                <div class="branch-card">
                  <div class="branch-card-head">
                    <span class="branch-card-icon">
                      <svg viewBox="0 0 24 24">
                        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/>
                        <circle cx="12" cy="10" r="3"/>
                      </svg>
                    </span>
                    <div class="branch-copy">
                      <strong>{{ tr('branchesTitle', 'Sedes') }}</strong>
                      <span>{{ tr('branchesHint', 'Registra una nueva sede para tu gimnasio.') }}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="primary-action-btn"
                    :class="{ disabled: !isProMember }"
                    @click="handleAddSede"
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                    {{ t('btnAddBranch') }}
                  </button>
                </div>

                <!-- Tarjeta: Gimnasios -->
                <div class="branch-card">
                  <div class="branch-card-head">
                    <span class="branch-card-icon">
                      <svg viewBox="0 0 24 24">
                        <path d="M3 21h18"/>
                        <path d="M5 21V7l7-4 7 4v14"/>
                        <path d="M9 21v-5h6v5"/>
                      </svg>
                    </span>
                    <div class="branch-copy">
                      <strong>{{ txt('Gimnasios', 'Gyms') }}</strong>
                      <span>{{ txt('Crea una cuenta nueva para otro gimnasio.', 'Create a new account for another gym.') }}</span>
                    </div>
                  </div>
                  <button type="button" class="primary-action-btn" @click="showAddGymModal = true">
                    <svg viewBox="0 0 24 24">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                    {{ txt('Agregar gimnasio', 'Add gym') }}
                  </button>
                </div>
              </div>
            </section>
            </div>

            <!-- ACERCA DEL GIMNASIO -->
            <div data-seccion="gym-details" class="perfil-grupo">
            <PerfilAcercaSection :form="form" :lang="currentLang" @notify="showNotification" />
            </div>

            <!-- UBICACIÓN -->
            <div data-seccion="gym-location" class="perfil-grupo">
            <PerfilUbicacionSection ref="ubicacionRef" :form="form" :lang="currentLang" :v="v" @notify="showNotification" />
            </div>

            <!-- COBRO CON TARJETA (Stripe Connect) -->
            <div data-seccion="gym-payments" class="perfil-grupo">
            <StripeCuentaCard :lang="currentLang" :get-token="tokenFromStorage" />
            </div>

            <!-- FACTURACIÓN ELECTRÓNICA (CFDI): datos fiscales del emisor, solo el dueño -->
            <div data-seccion="gym-billing" class="perfil-grupo">
            <DatosFiscalesCard :lang="currentLang" :get-token="tokenFromStorage" />
            </div>

            <!-- SEGURIDAD -->
            <div data-seccion="gym-security" class="perfil-grupo">
            <PerfilSeguridadSection :form="form" :lang="currentLang" :v="v" :correo-cambia="form.email.trim().toLowerCase() !== originalEmail.trim().toLowerCase()" />
            <DosFactoresCard />
            <PasskeysPanel />
            <MiCredencialCard endpoint="/api/gym/mi-credencial" />
            </div>

            <!-- GUARDAR -->
            <!-- Barra de guardar base: solo flota con cambios sin guardar (src/components/ui/FfSaveBar.vue). -->
            <FfSaveBar
              :sucio="hayCambios"
              :guardando="saving"
              :deshabilitado="loadingProfile || !!profileError"
              :titulo="tr('saveChangesTitle', '¿Terminaste de configurar tu gimnasio?')"
              :descripcion="tr('saveChangesDescription', 'Revisa la información antes de guardar los cambios.')"
              :descripcion-sucio="txt('Guárdalos para que se apliquen en tu gimnasio.', 'Save them to apply them to your gym.')"
              :texto-guardar="t('btnSaveDataset')"
              boton-id="tutor-64"
            />
          </form>
        </div>
      </div>

      <GymPhotoCapture
        v-model:open="showPhotoOptions"
        :lang="currentLang"
        :eyebrow="txt('Foto del gimnasio', 'Gym photo')"
        :title="txt('Agregar foto del gimnasio', 'Add gym photo')"
        :subtitle="txt('Selecciona cómo quieres agregar la imagen.', 'Choose how you want to add the image.')"
        :camera-title="txt('Tomar foto del gimnasio', 'Take gym photo')"
        file-prefix="gimnasio"
        :face-guide="false"
        @picked="onPhotoPicked"
        @notify="(message, type) => showNotification(message, type)"
      />

      <!-- MODAL CAMBIO DE CORREO -->
      <Teleport to="body"><div v-if="showEmailModal" class="modal-overlay ff-layer" @click.self="showEmailModal = false">
        <CambioCorreoModal :form="form" :lang="currentLang" :saving="saving" @close="showEmailModal = false" @confirm="confirmEmailAndPasswordChange" />
      </div></Teleport>

      <!-- MODAL NUEVA CUENTA DE GIMNASIO -->
      <Teleport to="body"><div v-if="showAddGymModal" class="modal-overlay ff-layer" @click.self="showAddGymModal = false">
        <div class="modal-container animate-modal modal-large modal-flow" role="dialog" aria-modal="true" :aria-label="txt('Registrar nuevo gimnasio', 'Register new gym')">
          <div class="modal-header">
            <div class="modal-titles">
              <h3>{{ txt('Registrar nuevo gimnasio','Register new gym') }}</h3>
              <p class="modal-subtitle">{{ txt('Cuenta independiente con su primera sede; el propietario entra con el correo y contraseña que captures.','Independent account with its first branch; the owner signs in with the email and password you enter.') }}</p>
            </div>
            <button type="button" class="close-btn" @click="showAddGymModal = false">×</button>
          </div>
          <div class="modal-body">
            <RegistrarNuevaCuentaGym
              @close="showAddGymModal = false"
              @created="showNotification(txt('Cuenta de gimnasio creada correctamente.','Gym account created successfully.'),'success')"
            />
          </div>
        </div>
      </div></Teleport>

      <!-- MODAL AGREGAR SEDE -->
      <Teleport to="body"><div v-if="showAddSedeModal" class="modal-overlay ff-layer" @click.self="showAddSedeModal = false">
        <div class="modal-container animate-modal modal-large modal-flow" role="dialog" aria-modal="true" :aria-label="t('modalAddSedeTitle')">
          <div class="modal-header">
            <div class="modal-titles">
              <h3>{{ t('modalAddSedeTitle') }}</h3>
              <p class="modal-subtitle">{{ txt('Tus datos de administrador ya están vinculados.','Your admin details are already linked.') }}</p>
            </div>
            <button type="button" class="close-btn" @click="showAddSedeModal = false">×</button>
          </div>
          <div class="modal-body">
            <RegisterGymModal @close="showAddSedeModal = false"/>
          </div>
        </div>
      </div></Teleport>
    </main>
  </HeadingGYM_ACCOUNT>
</template>

<style scoped src="../../GYM/Profile/profile-base.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-sidebar.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-form.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-modal.css"></style>

<style scoped>
.avatar-wrapper:focus-visible,
.sidebar-photo-btn:focus-visible,
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.card-header > div:last-child,
.card-header-main > div:last-child { min-width: 0; }
.input-group label,
.field-heading label,
.address-search label {
  color: var(--text);
  font-size: 0.7812rem;
  font-weight: 600;
  line-height: 1.2;
}
.input-group > input,
.input-group > textarea,
.plain-input {
  width: 100%;
  min-width: 0;
  color: var(--text);
  background: var(--field);
  border: 1px solid var(--line-strong);
  border-radius: 11px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.input-group > input,
.plain-input { height: 46px; padding: 0 14px; font-size: 0.875rem; }
.input-group > input:hover,
.input-group > textarea:hover,
.plain-input:hover { border-color: rgba(255, 255, 255, 0.25); }
.input-group > input:focus,
.input-group > textarea:focus,
.plain-input:focus {
  background: var(--field);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.input-group > input::placeholder,
.input-group > textarea::placeholder,
.plain-input::placeholder { color: var(--muted2); }
.field-heading {
  margin-bottom: 12px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 15px;
}
.field-heading > div { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.field-heading small {
  color: var(--muted2);
  font-size: 0.7188rem;
  line-height: 1.4;
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* =========================================================
   PORTADA
   ========================================================= */
.cover-field { margin-bottom: 22px; }
.cover-upload-container {
  height: 190px;
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: var(--field);
  border: 1px dashed rgba(255, 255, 255, 0.2);
  border-radius: 14px;
  transition: border-color 0.2s, background 0.2s;
}
.cover-upload-container:hover { background: var(--accent-soft); border-color: var(--accent); }
.cover-preview-img { width: 100%; height: 100%; object-fit: cover; }
.cover-placeholder-content {
  padding: 0 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  color: var(--muted);
  text-align: center;
}
.cover-placeholder-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  border-radius: 12px;
}
.cover-placeholder-icon svg { width: 22px; height: 22px; }
.cover-placeholder-content strong { color: var(--text); font-size: 0.8125rem; }
.cover-placeholder-content > span:last-child { font-size: 0.75rem; }
.small-action-btn {
  padding: 8px 12px;
  color: var(--accent);
  white-space: nowrap;
  cursor: pointer;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  border-radius: 9px;
  font-size: 0.7188rem;
  font-weight: 700;
}
/* =========================================================
   SEDES Y GIMNASIOS
   ========================================================= */
.branch-grid {
  margin-top: 22px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.branch-card {
  min-width: 0;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
  background: var(--field);
  border: 1px solid var(--line);
  border-radius: 14px;
  transition: border-color 0.2s, background 0.2s;
}
.branch-card:hover {
  border-color: var(--accent-border);
  background: var(--accent-soft);
}
.branch-card-head {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.branch-card-icon {
  width: 38px;
  height: 38px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  border-radius: 11px;
}
.branch-card-icon svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.branch-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.branch-copy strong { color: var(--title); font-size: 0.875rem; }
.branch-copy span { color: var(--muted); font-size: 0.75rem; line-height: 1.45; }
.primary-action-btn {
  width: 100%;
  height: 40px;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  white-space: nowrap;
  cursor: pointer;
  color: var(--color-texto-botones, #0a0a0a);
  background: var(--color-botones, var(--accent));
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  transition: filter 0.2s, transform 0.2s;
}
.primary-action-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
.primary-action-btn.disabled { opacity: 0.45; }
.primary-action-btn svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* =========================================================
   AMENIDADES
   ========================================================= */
/* =========================================================
   UBICACIÓN
   ========================================================= */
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
:deep(.leaflet-control-attribution) { color: var(--ui-muted) !important; background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 88%, transparent) !important; }
:deep(.leaflet-control-attribution a) { color: var(--ui-accent) !important; }
:deep(.leaflet-popup-content-wrapper),
:deep(.leaflet-popup-tip) { color: var(--ui-title) !important; background: var(--ui-bg) !important; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.modal-large { width: min(1200px, 96vw); }
/* Modales grandes: encabezado fijo, cuerpo con scroll propio y pie fijo (lo pinta el formulario hijo) */
.modal-flow { width: min(900px, 96vw); max-height: 90dvh; display: flex; flex-direction: column; overflow: hidden; }
.modal-flow > .modal-header { flex-shrink: 0; }
.modal-flow > .modal-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; padding: 0; }
.modal-titles { min-width: 0; flex: 1; }
.modal-subtitle { margin: 3px 0 0; color: var(--ui-muted); font-size: 0.78rem; line-height: 1.4; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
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
.settings-page { padding: 24px 18px calc(50px + var(--ff-bottom-clear, 0px)); }
.settings-layout { grid-template-columns: minmax(0, 1fr); }
/* La navegación pasa a una fila de chips con scroll horizontal */
.form-grid,
  .security-grid { grid-template-columns: minmax(0, 1fr); }
}
/* =========================================================
   TELÉFONO
   ========================================================= */
@media (max-width: 650px) {
.settings-page { padding: 18px 12px calc(40px + var(--ff-bottom-clear, 0px)); }
.settings-header { margin-bottom: 18px; flex-direction: column; align-items: flex-start; }
.settings-header h1 { font-size: 1.6875rem; }
.settings-card { padding: 20px 14px; border-radius: 16px; }
.card-header { margin-bottom: 20px; }
.cover-upload-container { height: 150px; }
.field-heading { flex-wrap: wrap; }
.branch-grid { grid-template-columns: minmax(0, 1fr); }
.branch-card { padding: 14px; }
.modal-overlay { padding: 8px; }
.modal-body { padding: 16px; }
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
@media (max-width: 380px) {
.settings-card { padding: 18px 12px; }
}
/* =========================================================
   REDUCIR MOVIMIENTO
   ========================================================= */
/* =========================================================
   AJUSTES DE ALINEACIÓN
   ========================================================= */
@media (max-width: 899px) {
/* El último bloque del formulario puede desplazarse por encima de la barra fija. */
.settings-card { scroll-margin-bottom: calc(var(--ff-bottom-clear, 0px) + 80px); }
}
/* Resumen lateral: los datos largos (sede, membresía) se recortan sin romper la fila. */
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after {
    scroll-behavior: auto !important;
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
.profile-save-status { margin: 0; padding: 12px 16px; color: var(--accent); border: 1px solid var(--accent-border); border-radius: 12px; background: var(--accent-soft); font-size: .84rem; }
.profile-save-status.error { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 30%, transparent); }
.profile-save-status button { margin-left: 8px; border: 0; background: transparent; color: inherit; text-decoration: underline; cursor: pointer; }
.settings-page > .ff-enc { margin-bottom: 22px; }
@media (max-width: 640px) { .settings-page > .ff-enc { margin-bottom: 14px; } }
</style>
<style scoped src="../../GYM/Profile/profile-secciones.css"></style>
