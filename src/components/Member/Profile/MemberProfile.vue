<script setup lang="ts">
import { monedaActual, regionActual, ahoraLocal, enMexico } from '@/utils/region';
import { useSeccionesPagina } from '@/composables/useSeccionesPagina';
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import FfSaveBar from '@/components/ui/FfSaveBar.vue';
import MiCredencialCard from '@/components/credenciales/MiCredencialCard.vue';
import { useRouter } from 'vue-router';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import { useLiveValidation, reglaCelular, reglaCorreo } from '@/composables/useLiveValidation';
import { validateImageFile } from '@/utils/security';
import { comprimirImagen, validarArchivoImagen } from '@/utils/comprimirImagen';
import { tx } from '@/composables/useUiLang';
import { solicitudMiembro, cargarSesionMiembro, borrarSesionLocalMiembro } from '../memberSesion.js';

const router = useRouter();

/* =========================================================
   IDIOMA
   ========================================================= */
const currentLang = ref(localStorage.getItem('member-idioma') || 'es');

const translations = {
  es: {
    // Encabezado
    pageEyebrow: 'MI CUENTA',
    pageTitle: 'Perfil del atleta',
    pageDescription: 'Administra tus datos personales, ubicación, medidas corporales, membresía y la seguridad de tu cuenta.',
    athleteRole: 'Atleta',
    profileLabel: 'PERFIL DEL ATLETA',
    profileHintText: 'Sube una fotografía oficial o reciente para tu expediente de atleta.',
    statusActive: 'Activo',
    statusPending: 'Pendiente',
    statusSuspended: 'Suspendido',
    changePhoto: 'Cambiar fotografía',
    uploadPhotoTooltip: 'Subir fotografía oficial',
    avatarAlt: 'Foto del atleta',

    // Resumen lateral
    summaryRole: 'Rol',
    summaryAge: 'Edad',
    summaryPhone: 'Celular',
    summaryMembership: 'Membresía',
    summaryCutoff: 'Próximo corte',
    years: 'años',

    // Navegación
    sectionsLabel: 'SECCIONES',
    navPersonal: 'Datos personales',
    navPersonalDesc: 'Nombre y nacimiento',
    navContact: 'Contacto',
    navContactDesc: 'Celular y correo',
    navLocation: 'Ubicación',
    navLocationDesc: 'Dirección y ciudad',
    navBody: 'Medidas corporales',
    navBodyDesc: 'Peso, altura y perímetros',
    navGym: 'Membresía del gimnasio',
    navGymDesc: 'Plan, fechas y pagos',
    navSecurity: 'Seguridad',
    navSecurityDesc: 'Contraseña de acceso',
    navCredential: 'Mi credencial',
    navCredentialDesc: 'Tarjeta, QR y rostro',

    // Datos personales
    personalEyebrow: 'INFORMACIÓN PERSONAL',
    personalTitle: 'Datos personales',
    personalDescription: 'Datos registrados por el gimnasio. Son de solo lectura.',
    namesLabel: 'Nombres',
    paternalLastNameLabel: 'Apellido paterno',
    maternalLastNameLabel: 'Apellido materno',
    birthDateLabel: 'Fecha de nacimiento',

    // Contacto
    contactEyebrow: 'CONTACTO',
    contactTitle: 'Celular y correo',
    contactDescription: 'Datos de contacto. El correo también se utiliza para iniciar sesión.',
    cellphoneEditableLabel: 'Celular',
    cellphonePlaceholder: '10 dígitos',
    emailLabel: 'Correo electrónico',
    emailNotice: 'Si cambias el correo de acceso deberás definir una nueva contraseña y volver a iniciar sesión.',

    // Ubicación
    locationEyebrow: 'UBICACIÓN',
    locationTitle: 'Dirección',
    locationDescription: 'Dónde vives actualmente.',
    addressLabel: 'Dirección (calle y número)',
    addressPlaceholder: 'Ej. Av. Las Palmas #420',
    cityLabel: 'Ciudad',
    cityPlaceholder: 'Ej. Ciudad Valles',
    stateLabel: 'Estado / Provincia',
    statePlaceholder: 'Ej. San Luis Potosí',
    postalCodeLabel: 'Código postal',
    postalCodePlaceholder: 'Ej. 79000',

    // Medidas
    bodyEyebrow: 'ANTROPOMETRÍA',
    bodyTitle: 'Medidas corporales',
    bodyDescription: 'Mantén tus medidas al día para dar seguimiento a tu progreso.',
    bodyCompositionTitle: 'Composición corporal',
    bodyPerimeterTitle: 'Perímetros',
    weightLabel: 'Peso',
    alturaLabel: 'Altura',
    bodyFatLabel: '% Grasa corporal',
    muscleMassLabel: 'Masa muscular',
    chestLabel: 'Pecho / tórax',
    waistLabel: 'Cintura',
    armsLabel: 'Brazos',
    legsLabel: 'Piernas',

    // Membresía gimnasio
    gymEyebrow: 'MEMBRESÍA FÍSICA',
    gymMembershipTitle: 'Membresía del gimnasio',
    gymDescription: 'Información de tu plan en la sede. Solo la puede modificar el gimnasio.',
    gymMembershipTypeLabel: 'Tipo de membresía',
    monthlyMembership: 'Mensual',
    weeklyMembership: 'Semanal',
    enrollmentDateLabel: 'Fecha de inscripción',
    cutoffDateLabel: 'Fecha de corte',
    amountPaidLabel: 'Cantidad pagada',

    // Seguridad
    securityEyebrow: 'SEGURIDAD',
    securityAndPasswordTitle: 'Contraseña de acceso',
    securityDescription: 'Déjala en blanco si no quieres cambiarla.',
    securityNoticeTitle: 'Protege tu cuenta',
    securityNoticeText: 'Usa una contraseña de al menos 8 caracteres que no utilices en otros sitios.',
    newPasswordLabel: 'Nueva contraseña',
    currentPasswordLabel: 'Contraseña actual',
    currentPasswordPlaceholder: 'Tu contraseña actual',
    currentPasswordMissingMsg: 'Escribe tu contraseña actual para cambiar tu correo o contraseña.',
    optionalPlaceholder: 'Mínimo 8 caracteres',
    confirmPasswordLabel: 'Confirmar contraseña',
    confirmPasswordPlaceholder: 'Repite la contraseña',
    showPassword: 'Mostrar',
    hidePassword: 'Ocultar',

    // Guardar
    saveTitle: '¿Actualizaste tus datos?',
    saveDescription: 'Revisa la información antes de guardar los cambios.',
    saveChangesBtn: 'Guardar cambios',

    // Modal correo
    credentialsUpdateModalTitle: 'Actualizar credenciales',
    emailChangeWarningText: 'Cambiaste el correo de acceso. Por seguridad debes ingresar y confirmar una nueva contraseña; se cerrará tu sesión.',
    newAccessPasswordLabel: 'Nueva contraseña de acceso',
    enterNewPasswordPlaceholder: 'Escribe la nueva contraseña',
    confirmNewPasswordPlaceholder: 'Repite la nueva contraseña',
    cancelBtn: 'Cancelar',
    confirmChangeBtn: 'Confirmar cambio',

    // Foto y cámara
    photoEyebrow: 'FOTO DE PERFIL',
    photoModalTitle: 'Agregar foto de perfil',
    photoModalDesc: 'Selecciona cómo quieres agregar la imagen.',
    takePhoto: 'Tomar foto',
    takePhotoDesc: 'Abrir la cámara del dispositivo',
    chooseImage: 'Subir desde galería',
    chooseImageDesc: 'Seleccionar una imagen existente',
    cameraEyebrow: 'CÁMARA',
    cameraTitle: 'Tomar foto de perfil',
    frontCamera: 'Cámara frontal',
    rearCamera: 'Cámara trasera',
    rear: 'Trasera',
    front: 'Frontal',

    // Mensajes
    photoUpdatedMsg: 'Fotografía actualizada correctamente',
    photoCapturedMsg: 'Foto tomada correctamente.',
    invalidImageMsg: 'Selecciona una imagen válida.',
    savedSuccessMsg: 'Cambios guardados con éxito',
    passwordWarningMsg: 'Las contraseñas no coinciden o tienen menos de 8 caracteres.',
    emailChangedMsg: 'Correo actualizado. Inicia sesión de nuevo.',
    phoneInvalidMsg: 'El celular debe tener 10 dígitos.',
    emailInvalidMsg: 'Escribe un correo válido.',
    cameraUnsupported: 'Este navegador no permite utilizar la cámara.',
    cameraError: 'No se pudo acceder a la cámara.',
    cameraDenied: 'Permiso de cámara rechazado. Actívalo desde el navegador.',
    cameraNotFound: 'No se encontró una cámara en este dispositivo.',
    cameraBusy: 'La cámara está siendo utilizada por otra aplicación.',
    cameraUnavailable: 'La cámara seleccionada no está disponible.',
    cameraNotReady: 'La cámara todavía no está lista.',
    photoProcessError: 'No se pudo procesar la fotografía.',
    photoCaptureError: 'No se pudo capturar la fotografía.',
    close: 'Cerrar'
  },
  en: {
    pageEyebrow: 'MY ACCOUNT',
    pageTitle: 'Athlete profile',
    pageDescription: 'Manage your personal data, location, body measurements, membership and account security.',
    athleteRole: 'Athlete',
    profileLabel: 'ATHLETE PROFILE',
    profileHintText: 'Upload an official or recent photograph for your athlete record.',
    statusActive: 'Active',
    statusPending: 'Pending',
    statusSuspended: 'Suspended',
    changePhoto: 'Change photo',
    uploadPhotoTooltip: 'Upload official photograph',
    avatarAlt: 'Athlete photo',

    summaryRole: 'Role',
    summaryAge: 'Age',
    summaryPhone: 'Mobile',
    summaryMembership: 'Membership',
    summaryCutoff: 'Next cutoff',
    years: 'years',

    sectionsLabel: 'SECTIONS',
    navPersonal: 'Personal data',
    navPersonalDesc: 'Name and birth date',
    navContact: 'Contact',
    navContactDesc: 'Mobile and email',
    navLocation: 'Location',
    navLocationDesc: 'Address and city',
    navBody: 'Body measurements',
    navBodyDesc: 'Weight, height and girths',
    navGym: 'Gym membership',
    navGymDesc: 'Plan, dates and payments',
    navSecurity: 'Security',
    navSecurityDesc: 'Access password',
    navCredential: 'My card',
    navCredentialDesc: 'Card, QR and face',

    personalEyebrow: 'PERSONAL INFORMATION',
    personalTitle: 'Personal data',
    personalDescription: 'Data registered by the gym. Read-only.',
    namesLabel: 'First names',
    paternalLastNameLabel: 'Last name',
    maternalLastNameLabel: "Mother's last name",
    birthDateLabel: 'Birth date',

    contactEyebrow: 'CONTACT',
    contactTitle: 'Mobile and email',
    contactDescription: 'Contact details. Your email is also used to sign in.',
    cellphoneEditableLabel: 'Mobile',
    cellphonePlaceholder: '10 digits',
    emailLabel: 'Email address',
    emailNotice: 'If you change your access email you will need to set a new password and sign in again.',

    locationEyebrow: 'LOCATION',
    locationTitle: 'Address',
    locationDescription: 'Where you currently live.',
    addressLabel: 'Address (street & number)',
    addressPlaceholder: 'e.g. 420 Palm Ave.',
    cityLabel: 'City',
    cityPlaceholder: 'e.g. Ciudad Valles',
    stateLabel: 'State / Province',
    statePlaceholder: 'e.g. San Luis Potosí',
    postalCodeLabel: 'Postal code',
    postalCodePlaceholder: 'e.g. 79000',

    bodyEyebrow: 'ANTHROPOMETRY',
    bodyTitle: 'Body measurements',
    bodyDescription: 'Keep your measurements up to date to track your progress.',
    bodyCompositionTitle: 'Body composition',
    bodyPerimeterTitle: 'Girths',
    weightLabel: 'Weight',
    alturaLabel: 'Height',
    bodyFatLabel: 'Body fat %',
    muscleMassLabel: 'Muscle mass',
    chestLabel: 'Chest',
    waistLabel: 'Waist',
    armsLabel: 'Arms',
    legsLabel: 'Legs',

    gymEyebrow: 'PHYSICAL MEMBERSHIP',
    gymMembershipTitle: 'Gym membership',
    gymDescription: 'Your plan at the venue. Only the gym can change it.',
    gymMembershipTypeLabel: 'Membership type',
    monthlyMembership: 'Monthly',
    weeklyMembership: 'Weekly',
    enrollmentDateLabel: 'Enrollment date',
    cutoffDateLabel: 'Cutoff date',
    amountPaidLabel: 'Amount paid',

    securityEyebrow: 'SECURITY',
    securityAndPasswordTitle: 'Access password',
    securityDescription: 'Leave it blank if you do not want to change it.',
    securityNoticeTitle: 'Protect your account',
    securityNoticeText: 'Use a password of at least 8 characters that you do not use on other sites.',
    newPasswordLabel: 'New password',
    currentPasswordLabel: 'Current password',
    currentPasswordPlaceholder: 'Your current password',
    currentPasswordMissingMsg: 'Enter your current password to change your email or password.',
    optionalPlaceholder: 'At least 8 characters',
    confirmPasswordLabel: 'Confirm password',
    confirmPasswordPlaceholder: 'Repeat the password',
    showPassword: 'Show',
    hidePassword: 'Hide',

    saveTitle: 'Did you update your data?',
    saveDescription: 'Review the information before saving your changes.',
    saveChangesBtn: 'Save changes',

    credentialsUpdateModalTitle: 'Update credentials',
    emailChangeWarningText: 'You changed your access email. For security you must enter and confirm a new password; you will be signed out.',
    newAccessPasswordLabel: 'New access password',
    enterNewPasswordPlaceholder: 'Enter new password',
    confirmNewPasswordPlaceholder: 'Repeat new password',
    cancelBtn: 'Cancel',
    confirmChangeBtn: 'Confirm change',

    photoEyebrow: 'PROFILE PHOTO',
    photoModalTitle: 'Add profile photo',
    photoModalDesc: 'Choose how you want to add the image.',
    takePhoto: 'Take photo',
    takePhotoDesc: 'Open your device camera',
    chooseImage: 'Choose image',
    chooseImageDesc: 'Select an existing image',
    cameraEyebrow: 'CAMERA',
    cameraTitle: 'Take profile photo',
    frontCamera: 'Front camera',
    rearCamera: 'Rear camera',
    rear: 'Rear',
    front: 'Front',

    photoUpdatedMsg: 'Photograph updated successfully',
    photoCapturedMsg: 'Photo captured successfully.',
    invalidImageMsg: 'Select a valid image.',
    savedSuccessMsg: 'Changes saved successfully',
    passwordWarningMsg: 'Passwords do not match or are shorter than 8 characters.',
    emailChangedMsg: 'Email updated. Please sign in again.',
    phoneInvalidMsg: 'Phone number must have 10 digits.',
    emailInvalidMsg: 'Enter a valid email.',
    cameraUnsupported: 'Camera is not supported by this browser.',
    cameraError: 'Could not access the camera.',
    cameraDenied: 'Camera permission was denied. Enable it in your browser.',
    cameraNotFound: 'No camera was found on this device.',
    cameraBusy: 'The camera is being used by another application.',
    cameraUnavailable: 'The selected camera is not available.',
    cameraNotReady: 'The camera is not ready yet.',
    photoProcessError: 'Could not process the photo.',
    photoCaptureError: 'Could not capture the photo.',
    close: 'Close'
  }
};

const t = computed(
  () => translations[currentLang.value as keyof typeof translations] || translations.es
);

const handleLangChange = (e: Event) => {
  const customEvent = e as CustomEvent<{ idioma?: string }>;
  if (customEvent.detail && customEvent.detail.idioma) {
    currentLang.value = customEvent.detail.idioma;
  }
};

/* =========================================================
   NOTIFICACIONES (toast)
   ========================================================= */
type ToastType = 'success' | 'warning' | 'info' | 'error';

// Mismo sistema visual de notificaciones utilizado por GYM_ACCOUNT.
const toastRef = ref<InstanceType<typeof NotificationSystem> | null>(null);
const showNotification = (msg: string, type: ToastType = 'success', duration = 4000) => {
  toastRef.value?.notify(msg, type, duration);
};

/* =========================================================
   FORMULARIO
   ========================================================= */
const form = reactive({
  nombres: '', apellidoP: '', apellidoM: '', fechaNacimiento: '',
  celular: '', email: '', direccion: '', ciudad: '', estado: '', codigoPostal: '',
  status: 'pendiente' as 'activo' | 'pendiente' | 'suspendido',
  peso: '', altura: '', grasaCorporal: '', masaMuscular: '',
  pecho: '', cintura: '', brazos: '', legs: '',
  tipoMembresia: 'mes', fechaInscripcion: '', fechaCorte: '', montoPagado: '',
  webPlan: 'No disponible', password: '', confirmPassword: '', passwordActual: ''
});
const cargandoPerfil = ref(true);
const guardandoPerfil = ref(false);
let fotoPersistida: string | null = null;
const camposPerfil = [
  'nombres','apellidoP','apellidoM','fechaNacimiento','celular','email',
  'direccion','ciudad','estado','codigoPostal','peso','altura',
  'grasaCorporal','masaMuscular','pecho','cintura','brazos','legs',
  'tipoMembresia','fechaInscripcion','fechaCorte','montoPagado','webPlan','status'
] as const;
function asignarPerfil(perfil: Record<string, unknown>) {
  for (const campo of camposPerfil) {
    const valor = perfil[campo];
    if (campo === 'status') {
      form.status = (valor === 'activo' || valor === 'suspendido' ? valor : 'pendiente');
    } else {
      (form as unknown as Record<string, string>)[campo] = valor === null || valor === undefined ? '' : String(valor);
    }
  }
  form.webPlan = 'No disponible';
  fotoPersistida = typeof perfil.foto_url === 'string' ? perfil.foto_url : null;
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  previewImage.value = fotoPersistida;
  avatarFile.value = null;
  soltarPortada();
  portada.propia = typeof perfil.portada_url === 'string' ? perfil.portada_url : '';
  portada.gimnasio = typeof perfil.portada_gimnasio_url === 'string' ? perfil.portada_gimnasio_url : '';
  originalEmail.value = form.email;
  base.value = huella();
}
async function cargarPerfil() {
  cargandoPerfil.value = true;
  try {
    const datos = await solicitudMiembro<{ perfil: Record<string, unknown> }>('/api/member/perfil');
    asignarPerfil(datos.perfil || {});
  } catch (e) {
    showNotification(textoSeguro(e, 'No se pudo cargar el perfil'), 'error', 6000);
  } finally {
    cargandoPerfil.value = false;
  }
}


const originalEmail = ref(form.email);
const showPassword = ref(false);

// Validación en tiempo real, compartida por Seguridad y el modal de correo.
const estadoConfirmacion = computed<'vacio' | 'incompleta' | 'diferente' | 'coincide'>(() => {
  if (!form.confirmPassword) return 'vacio';
  if (!form.password || form.password.length < 8) return 'incompleta';
  return form.password === form.confirmPassword ? 'coincide' : 'diferente';
});
const mensajeConfirmacion = computed(() => {
  if (estadoConfirmacion.value === 'vacio') return '';
  if (estadoConfirmacion.value === 'incompleta') {
    return currentLang.value === 'en'
      ? 'Enter a password of at least 8 characters.'
      : 'Escribe una contraseña de al menos 8 caracteres.';
  }
  if (estadoConfirmacion.value === 'coincide') {
    return currentLang.value === 'en' ? 'Passwords match.' : 'Las contraseñas coinciden.';
  }
  return currentLang.value === 'en' ? 'Passwords do not match.' : 'Las contraseñas no coinciden.';
});

const nombreCompleto = computed(() =>
  [form.nombres, form.apellidoP, form.apellidoM]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ')
);

const calcularEdad = (iso: string): number | null => {
  const [y = 0, m = 0, d = 0] = (iso || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const hoy = ahoraLocal();
  let edad = hoy.getFullYear() - y;
  const mesActual = hoy.getMonth() + 1;
  if (mesActual < m || (mesActual === m && hoy.getDate() < d)) edad--;
  return edad;
};

const edad = computed(() => calcularEdad(form.fechaNacimiento));

const statusLabel = computed(() =>
  form.status === 'activo'
    ? t.value.statusActive
    : form.status === 'pendiente'
      ? t.value.statusPending
      : t.value.statusSuspended
);

const membershipLabel = computed(() =>
  !form.fechaInscripcion ? '—' : (form.tipoMembresia === 'mes' ? t.value.monthlyMembership : t.value.weeklyMembership)
);

const formatDate = (iso: string) => {
  if (!iso) return '—';
  const date = new Date(`${iso}T00:00:00`);
  if (isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(regionActual(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};


// Solo dígitos en el celular
const onPhoneInput = (e: Event) => {
  const input = e.target as HTMLInputElement;
  form.celular = input.value.replace(/\D/g, '').slice(0, 10);
  input.value = form.celular;
};

// En México son 5 dígitos; en otros países puede llevar letras
const onPostalInput = (e: Event) => {
  const input = e.target as HTMLInputElement;
  form.codigoPostal = (enMexico() ? input.value.replace(/\D/g, '').slice(0, 5) : input.value.toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 12));
  input.value = form.codigoPostal;
};

// Medidas corporales: máx. 3 dígitos enteros y, donde aplica, 1 decimal
type CampoMedida = 'peso' | 'altura' | 'grasaCorporal' | 'masaMuscular' | 'pecho' | 'cintura' | 'brazos' | 'legs';

const onMedidaInput = (campo: CampoMedida, e: Event, decimales = 1) => {
  const input = e.target as HTMLInputElement;
  const limpio = input.value.replace(',', '.').replace(/[^\d.]/g, '');
  const [entero = '', ...resto] = limpio.split('.');
  let valor = entero.slice(0, 3);
  if (decimales > 0 && resto.length) valor = (valor || '0') + '.' + resto.join('').slice(0, decimales);
  if (campo === 'grasaCorporal' && Number(valor) > 100) valor = '100';
  form[campo] = valor;
  input.value = valor;
};

/* =========================================================
   NAVEGACIÓN LATERAL (scroll spy)
   ========================================================= */
type NavSection = {
  id: string;
  title: string;
  desc: string;
  icon: string[];
};

const sections = computed<NavSection[]>(() => [
  {
    id: 'athlete-personal',
    title: t.value.navPersonal,
    desc: t.value.navPersonalDesc,
    icon: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z']
  },
  {
    id: 'athlete-contact',
    title: t.value.navContact,
    desc: t.value.navContactDesc,
    icon: ['M4 4h16v16H4z', 'm4 7 8 6 8-6']
  },
  {
    id: 'athlete-location',
    title: t.value.navLocation,
    desc: t.value.navLocationDesc,
    icon: ['M12 21s6-5.33 6-11a6 6 0 1 0-12 0c0 5.67 6 11 6 11z', 'M12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z']
  },
  {
    id: 'athlete-body',
    title: t.value.navBody,
    desc: t.value.navBodyDesc,
    icon: ['M3 12h3l3-8 4 16 3-8h5']
  },
  {
    id: 'athlete-gym',
    title: t.value.navGym,
    desc: t.value.navGymDesc,
    icon: ['M6 4v16M18 4v16M3 9v6M21 9v6M6 12h12']
  },
  {
    id: 'athlete-security',
    title: t.value.navSecurity,
    desc: t.value.navSecurityDesc,
    icon: ['M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M8 10V7a4 4 0 0 1 8 0v3']
  },
  {
    id: 'athlete-credencial',
    title: t.value.navCredential,
    desc: t.value.navCredentialDesc,
    icon: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M7 10h3v3H7z', 'M14 10h4', 'M14 14h4']
  }
]);

// Una sección a la vez.
const { activa: activeSection, ir: scrollToSection } = useSeccionesPagina('athlete-personal');

/* =========================================================
   GUARDAR
   ========================================================= */

// Validación por campo mientras se escribe: cada error aparece bajo su campo al pausar o salir de él.
const esEn = () => currentLang.value === 'en';
const v = useLiveValidation({
  celular: () => reglaCelular(form.celular, esEn()),
  email: () => reglaCorreo(form.email, esEn()),
  codigoPostal: () => (!form.codigoPostal || !enMexico() || /^\d{5}$/.test(form.codigoPostal) ? '' : (esEn() ? `Postal code has 5 digits (${form.codigoPostal.length}/5).` : `El código postal tiene 5 dígitos (${form.codigoPostal.length}/5).`)),
  password: () => (form.password && form.password.length < 8 ? (esEn() ? `${8 - form.password.length} more characters needed (min. 8).` : `Faltan ${8 - form.password.length} caracteres (mínimo 8).`) : ''),
  confirmPassword: () => ((form.password || form.confirmPassword) && form.confirmPassword !== form.password ? (esEn() ? 'Passwords do not match.' : 'Las contraseñas no coinciden.') : ''),
  passwordActual: () => ((form.password || form.confirmPassword) && !form.passwordActual ? t.value.currentPasswordMissingMsg : ''),
});

const validateForm = () => {
  if (v.validateAll()) return true;
  // El primer campo con error ya quedó enfocado; el aviso solo resume.
  showNotification(esEn() ? 'Check the highlighted fields.' : 'Revisa los campos marcados.', 'warning', 4000);
  return false;
};

const showEmailModal = ref(false);
async function guardarPerfil() {
  if (guardandoPerfil.value || cargandoPerfil.value || !validateForm()) return;
  guardandoPerfil.value = true;
  try {
    const payload = new FormData();
    const editables = ['celular','email','direccion','ciudad','estado','codigoPostal',
      'peso','altura','grasaCorporal','masaMuscular','pecho','cintura','brazos','legs'] as const;
    for (const campo of editables) payload.append(campo, String(form[campo] ?? ''));
    if (form.password) {
      payload.append('password', form.password);
      payload.append('password_confirmation', form.confirmPassword);
    }
    // El backend exige la contraseña actual para cambiar correo o contraseña.
    if (form.passwordActual) payload.append('password_actual', form.passwordActual);
    if (avatarFile.value) payload.append('foto', avatarFile.value);
    if (portada.archivo) payload.append('portada', portada.archivo);
    else if (portada.quitar) payload.append('quitar_portada', '1');
    const datos = await solicitudMiembro<{
      perfil: Record<string, unknown>; requiere_login?: boolean; message?: string;
      aviso_correo_anterior?: boolean; aviso_correo_nuevo?: boolean
    }>('/api/member/perfil', { method: 'POST', body: payload });
    asignarPerfil(datos.perfil || {});
    form.password = '';
    form.confirmPassword = '';
    form.passwordActual = '';
    showEmailModal.value = false;
    if (datos.requiere_login) {
      const aviso = datos.aviso_correo_anterior && datos.aviso_correo_nuevo
        ? 'Se enviaron avisos al correo anterior y al nuevo. Inicia sesión de nuevo.'
        : datos.aviso_correo_anterior || datos.aviso_correo_nuevo
          ? 'Correo actualizado. Solo se pudo enviar uno de los avisos. Inicia sesión de nuevo.'
          : 'Correo actualizado, pero no fue posible enviar avisos por email. Inicia sesión de nuevo.';
      showNotification(aviso, datos.aviso_correo_anterior && datos.aviso_correo_nuevo ? 'success' : 'warning', 6500);
      // Invalidar sólo la sesión de Member: no conservar credenciales revocadas.
      borrarSesionLocalMiembro();
      await new Promise<void>(resolve => setTimeout(resolve, 1600));
      await router.replace('/login');
      return;
    }
    await cargarSesionMiembro(true).catch(() => {});
    showNotification(t.value.savedSuccessMsg, 'success');
  } catch (e) {
    showNotification(textoSeguro(e, 'No se pudieron guardar los datos'), 'error', 6000);
  } finally { guardandoPerfil.value = false; }
}
const handleSaveChanges = () => {
  if (!validateForm() || guardandoPerfil.value || cargandoPerfil.value) return;
  if (form.email.trim().toLowerCase() !== originalEmail.value.trim().toLowerCase()) {
    showEmailModal.value = true;
    return;
  }
  void guardarPerfil();
};
const confirmEmailAndPasswordChange = () => {
  if (!form.password || form.password.length < 8 || form.password !== form.confirmPassword) {
    showNotification(t.value.passwordWarningMsg, 'warning'); return;
  }
  if (!form.passwordActual) { showNotification(t.value.currentPasswordMissingMsg, 'warning'); return; }
  void guardarPerfil();
};

const fileInput = ref<HTMLInputElement | null>(null);
const previewImage = ref<string | null>(null);
const avatarFile = ref<File | null>(null);

const showPhotoOptions = ref(false);
const openPhotoOptions = () => (showPhotoOptions.value = true);
const closePhotoOptions = () => (showPhotoOptions.value = false);

const selectPhoto = () => {
  showPhotoOptions.value = false;
  if (!fileInput.value) return;
  fileInput.value.value = '';
  fileInput.value.click();
};

const setAvatarFile = (file: File) => {
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  avatarFile.value = file;
  previewImage.value = URL.createObjectURL(file);
};

const onFileSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const check = await validateImageFile(file, { maxBytes: 3 * 1024 * 1024 });
  if (!check.ok) {
    showNotification(check.error || t.value.invalidImageMsg, 'warning');
    input.value = '';
    return;
  }

  setAvatarFile(file);
  showNotification('Foto seleccionada. Pulsa Guardar cambios para subirla.', 'info');
  input.value = '';
};

/* ---------- Portada ---------- */
const portada = reactive({ propia: '', gimnasio: '', nueva: '', archivo: null as File | null, quitar: false, ocupada: false });
const portadaInput = ref<HTMLInputElement | null>(null);
const portadaPropia = computed(() => portada.nueva || (portada.quitar ? '' : portada.propia));
/** Sin portada propia se ve la del gimnasio; si tampoco hay, un fondo con los colores del tema. */
const portadaVista = computed(() => portadaPropia.value || portada.gimnasio);
function soltarPortada() {
  if (portada.nueva) URL.revokeObjectURL(portada.nueva);
  Object.assign(portada, { nueva: '', archivo: null, quitar: false });
}
function quitarPortada() {
  soltarPortada();
  portada.quitar = Boolean(portada.propia);
}
async function elegirPortada(e: Event) {
  const input = e.target as HTMLInputElement;
  const archivo = input.files?.[0];
  input.value = '';
  if (!archivo || portada.ocupada) return;
  const problema = validarArchivoImagen(archivo, tx);
  if (problema) { showNotification(problema, 'warning'); return; }
  portada.ocupada = true;
  try {
    const lista = await comprimirImagen(archivo, 1600, 0.82);
    if (lista.size > 3 * 1024 * 1024) { showNotification(tx('La imagen pesa más de 3 MB. Elige otra.', 'The image is larger than 3 MB. Choose another one.'), 'warning'); return; }
    soltarPortada();
    portada.archivo = lista;
    portada.nueva = URL.createObjectURL(lista);
    showNotification(tx('Así se verá tu portada. Guarda los cambios para dejarla puesta.', 'This is how your cover will look. Save changes to keep it.'), 'info');
  } catch {
    showNotification(tx('No se pudo leer esa imagen. Prueba con otra.', "Couldn't read that image. Try another one."), 'warning');
  } finally { portada.ocupada = false; }
}

/* ---------- Cámara real ---------- */
const showCamera = ref(false);
const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const cameraStream = ref<MediaStream | null>(null);
const cameraFacingMode = ref<'user' | 'environment'>('user');
const switchingCamera = ref(false);

let camSeq = 0;
let capturingPhoto = false;

const stopCamera = () => {
  camSeq++;
  if (cameraStream.value) {
    cameraStream.value.getTracks().forEach((track) => track.stop());
    cameraStream.value = null;
  }
  if (videoRef.value) videoRef.value.srcObject = null;
};

const startCamera = async () => {
  stopCamera();
  const turno = camSeq;

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: cameraFacingMode.value },
      width: { ideal: 1280 },
      height: { ideal: 720 }
    }
  });

  if (turno !== camSeq || !showCamera.value) {
    stream.getTracks().forEach((track) => track.stop());
    return;
  }

  cameraStream.value = stream;
  await nextTick();
  if (turno !== camSeq || !showCamera.value) {
    stopCamera();
    return;
  }

  if (!videoRef.value) throw new Error('No se encontró el visor de cámara.');

  videoRef.value.srcObject = stream;
  await videoRef.value.play();
};

const takePhoto = async () => {
  showPhotoOptions.value = false;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showNotification(t.value.cameraUnsupported, 'warning');
    return;
  }

  cameraFacingMode.value = 'user';
  showCamera.value = true;
  await nextTick();

  try {
    await startCamera();
  } catch (error) {
    console.error(error);
    stopCamera();
    showCamera.value = false;

    const name = (error as DOMException)?.name;
    let message = t.value.cameraError;

    if (name === 'NotAllowedError') message = t.value.cameraDenied;
    if (name === 'NotFoundError') message = t.value.cameraNotFound;
    if (name === 'NotReadableError') message = t.value.cameraBusy;

    showNotification(message, 'warning');
  }
};

const closeCamera = () => {
  stopCamera();
  showCamera.value = false;
  switchingCamera.value = false;
};

const switchCamera = async () => {
  if (switchingCamera.value) return;
  switchingCamera.value = true;

  const previous = cameraFacingMode.value;
  cameraFacingMode.value = previous === 'user' ? 'environment' : 'user';

  try {
    await startCamera();
  } catch (error) {
    if (!showCamera.value) return;
    console.error(error);
    cameraFacingMode.value = previous;

    try {
      await startCamera();
    } catch {
      closeCamera();
    }

    showNotification(t.value.cameraUnavailable, 'warning');
  } finally {
    switchingCamera.value = false;
  }
};

const capturePhoto = () => {
  if (switchingCamera.value || capturingPhoto) return;

  const video = videoRef.value;
  const canvas = canvasRef.value;

  if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
    showNotification(t.value.cameraNotReady, 'warning');
    return;
  }

  capturingPhoto = true;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext('2d');
  if (!context) {
    capturingPhoto = false;
    showNotification(t.value.photoProcessError, 'error');
    return;
  }

  context.clearRect(0, 0, canvas.width, canvas.height);

  if (cameraFacingMode.value === 'user') {
    context.save();
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    context.restore();
  } else {
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
  }

  canvas.toBlob(
    (blob) => {
      try {
        if (!blob) {
          showNotification(t.value.photoCaptureError, 'error');
          return;
        }
        if (blob.size > 3 * 1024 * 1024) {
          showNotification(t.value.photoCaptureError, 'warning');
          return;
        }

        const file = new File([blob], `atleta-${Date.now()}.jpg`, { type: 'image/jpeg' });

        setAvatarFile(file);
        closeCamera();

        showNotification('Foto capturada. Pulsa Guardar cambios para subirla.', 'info');
      } finally {
        capturingPhoto = false;
      }
    },
    'image/jpeg',
    0.92
  );
};

/* =========================================================
   RESUMEN VISUAL (cambios pendientes, avance y membresía)
   ========================================================= */
const camposEditables = ['celular','email','direccion','ciudad','estado','codigoPostal',
  'peso','altura','grasaCorporal','masaMuscular','pecho','cintura','brazos','legs'] as const;
const base = ref('');
const huella = () => JSON.stringify(camposEditables.map((c) => form[c]));
const hayCambios = computed(() =>
  !cargandoPerfil.value && !!base.value &&
  (huella() !== base.value || !!avatarFile.value || !!portada.archivo || portada.quitar || !!form.password || !!form.confirmPassword)
);

const completado = computed(() => {
  const llenos = camposEditables.filter((c) => String(form[c]).trim()).length + (previewImage.value ? 1 : 0);
  return Math.round((llenos / (camposEditables.length + 1)) * 100);
});

const diasRestantes = computed(() => {
  if (!form.fechaCorte) return null;
  const corte = new Date(`${form.fechaCorte.slice(0, 10)}T00:00:00`);
  if (isNaN(corte.getTime())) return null;
  const hoy = ahoraLocal();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((corte.getTime() - hoy.getTime()) / 86400000);
});
const avanceMembresia = computed(() => {
  const inicio = new Date(`${form.fechaInscripcion.slice(0, 10)}T00:00:00`).getTime();
  const fin = new Date(`${form.fechaCorte.slice(0, 10)}T00:00:00`).getTime();
  if (!(fin > inicio)) return 0;
  return Math.min(100, Math.max(0, ((Date.now() - inicio) / (fin - inicio)) * 100));
});
const textoDias = computed(() => {
  const d = diasRestantes.value;
  const en = currentLang.value === 'en';
  if (d === null) return en ? 'No cutoff date' : 'Sin fecha de corte';
  if (d < 0) return en ? `Expired ${-d} days ago` : `Venció hace ${-d} días`;
  if (d === 0) return en ? 'Due today' : 'Vence hoy';
  return en ? `${d} days left` : `Quedan ${d} días`;
});

const imc = computed(() => {
  const peso = Number(form.peso);
  const altura = Number(form.altura);
  const metros = altura > 3 ? altura / 100 : altura;
  const valor = peso / (metros * metros);
  return valor >= 10 && valor <= 70 ? valor.toFixed(1) : '—';
});

const montoTexto = computed(() => {
  const n = Number(form.montoPagado);
  return form.montoPagado && Number.isFinite(n)
    ? n.toLocaleString(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' })
    : '—';
});

const soloLectura = computed(() => [
  { label: t.value.namesLabel, valor: form.nombres },
  { label: t.value.paternalLastNameLabel, valor: form.apellidoP },
  { label: t.value.maternalLastNameLabel, valor: form.apellidoM },
  { label: t.value.birthDateLabel, valor: formatDate(form.fechaNacimiento) }
]);

const gruposMedidas = computed(() => [
  {
    titulo: t.value.bodyCompositionTitle,
    campos: [
      { id: 'peso' as const, label: t.value.weightLabel, unidad: 'kg', ej: '75.5', dec: 1 },
      { id: 'altura' as const, label: t.value.alturaLabel, unidad: 'cm', ej: '178', dec: 0 },
      { id: 'grasaCorporal' as const, label: t.value.bodyFatLabel, unidad: '%', ej: '14.5', dec: 1 },
      { id: 'masaMuscular' as const, label: t.value.muscleMassLabel, unidad: 'kg', ej: '38.2', dec: 1 }
    ]
  },
  {
    titulo: t.value.bodyPerimeterTitle,
    campos: [
      { id: 'pecho' as const, label: t.value.chestLabel, unidad: 'cm', ej: '102', dec: 1 },
      { id: 'cintura' as const, label: t.value.waistLabel, unidad: 'cm', ej: '81', dec: 1 },
      { id: 'brazos' as const, label: t.value.armsLabel, unidad: 'cm', ej: '37', dec: 1 },
      { id: 'legs' as const, label: t.value.legsLabel, unidad: 'cm', ej: '58', dec: 1 }
    ]
  }
]);

const cerrarConEscape = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return;
  if (showCamera.value) closeCamera();
  showPhotoOptions.value = false;
  showEmailModal.value = false;
};

/* =========================================================
   CICLO DE VIDA
   ========================================================= */
onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange as EventListener);
  window.addEventListener('keydown', cerrarConEscape);
  void cargarPerfil();
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange as EventListener);
  window.removeEventListener('keydown', cerrarConEscape);
  stopCamera();
  soltarPortada();
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
});
</script>

<template>
  <main class="pf" id="tutorial-profile-main">
    <NotificationSystem ref="toastRef" />
    <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onFileSelected" />
    <input ref="portadaInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="elegirPortada" />

    <div class="pf-wrap">
      <FfEncabezado id="tutorial-profile-title" class="rise" icono="ficha" :ruta="t.pageEyebrow" :titulo="$tx('Mi', 'My')" :acento="$tx('perfil', 'profile')" :detalle="$tx('Tus datos, medidas, membresía y contraseña.', 'Your details, measurements, membership and password.')" />

      <!-- CREDENCIAL DEL ATLETA -->
      <section class="pf-hero rise" style="--i:1" id="tutorial-profile-sidebar">
        <div class="pf-portada" :class="{ 'sin-foto': !portadaVista }">
          <img v-if="portadaVista" :src="portadaVista" alt="" />
          <div class="pf-portada-botones">
            <button v-if="portadaPropia" type="button" @click="quitarPortada">{{ $tx('Quitar', 'Remove') }}</button>
            <button type="button" :disabled="portada.ocupada || cargandoPerfil" @click="portadaInput?.click()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01" /></svg>
              {{ portadaPropia ? $tx('Cambiar portada', 'Change cover') : $tx('Poner portada', 'Add cover') }}
            </button>
          </div>
        </div>
        <button type="button" class="pf-avatar" id="tutorial-avatar-box" :title="t.uploadPhotoTooltip" :style="{ '--p': completado }" @click="openPhotoOptions">
          <span class="pf-avatar-img">
            <img v-if="previewImage" :src="previewImage" :alt="t.avatarAlt" />
            <svg v-else viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" /></svg>
          </span>
          <span class="pf-avatar-cam" :aria-label="t.changePhoto">
            <svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" /></svg>
          </span>
        </button>

        <div class="pf-identity">
          <span class="pf-status" :class="form.status" id="tutorial-status-badge"><i></i>{{ statusLabel }}</span>
          <h2 id="tutorial-athlete-name">{{ nombreCompleto || '—' }}</h2>
          <p>{{ t.athleteRole }} · {{ edad !== null && edad >= 0 ? `${edad} ${t.years}` : '—' }}</p>
          <small>{{ currentLang === 'en' ? 'Profile completed' : 'Perfil completado' }}: <b>{{ completado }}%</b></small>
        </div>

        <div class="pf-member">
          <div class="pf-member-row">
            <span>{{ t.summaryMembership }}</span>
            <strong>{{ membershipLabel }}</strong>
          </div>
          <div class="pf-bar" :class="{ alerta: diasRestantes !== null && diasRestantes <= 3 }">
            <div :style="{ width: avanceMembresia + '%' }"></div>
          </div>
          <div class="pf-member-row">
            <span>{{ textoDias }}</span>
            <span>{{ t.summaryCutoff }}: <strong>{{ formatDate(form.fechaCorte) }}</strong></span>
          </div>
        </div>
      </section>

      <div class="pf-layout">
        <aside class="pf-lado">
          <FfMenuSecciones :secciones="sections.map((s) => ({ id: s.id, titulo: s.title, detalle: s.desc, icono: s.icon }))" :activa="activeSection" :etiqueta="t.sectionsLabel" @ir="scrollToSection" />
        </aside>

        <form class="pf-content" :class="{ cargando: cargandoPerfil }" :aria-busy="cargandoPerfil" novalidate @submit.prevent="handleSaveChanges">
          <!-- DATOS PERSONALES -->
            <div data-seccion="athlete-personal" class="perfil-grupo">
          <section id="athlete-personal" class="pf-card rise" style="--i:2">
            <div id="tutorial-personal-data-card"></div>
            <header class="pf-card-head">
              <span class="pf-icon"><svg viewBox="0 0 24 24"><path v-for="d in sections[0]?.icon" :key="d" :d="d" /></svg></span>
              <div><h3>{{ t.personalTitle }}</h3><p>{{ t.personalDescription }}</p></div>
            </header>
            <dl class="pf-readonly">
              <div v-for="d in soloLectura" :key="d.label"><dt>{{ d.label }}</dt><dd>{{ d.valor || '—' }}</dd></div>
            </dl>
          </section>
            </div>

          <!-- CONTACTO -->
            <div data-seccion="athlete-contact" class="perfil-grupo">
          <section id="athlete-contact" class="pf-card rise" style="--i:3">
            <div id="tutorial-credentials-card"></div>
            <header class="pf-card-head">
              <span class="pf-icon"><svg viewBox="0 0 24 24"><path v-for="d in sections[1]?.icon" :key="d" :d="d" /></svg></span>
              <div><h3>{{ t.contactTitle }}</h3><p>{{ t.contactDescription }}</p></div>
            </header>
            <div class="pf-grid">
              <label class="pf-field">
                <span>{{ t.cellphoneEditableLabel }} <em>{{ form.celular.length }}/10</em></span>
                <input :value="form.celular" v-bind="v.bind('celular')" type="tel" inputmode="tel" maxlength="10" autocomplete="tel-national" :placeholder="t.cellphonePlaceholder" @input="onPhoneInput" />
                <small v-if="v.error('celular')" class="lv-msg">{{ v.error('celular') }}</small>
              </label>
              <label class="pf-field">
                <span>{{ t.emailLabel }}</span>
                <input v-model="form.email" v-bind="v.bind('email')" type="email" inputmode="email" autocapitalize="off" spellcheck="false" autocomplete="email" placeholder="correo@ejemplo.com" />
                <small v-if="v.error('email')" class="lv-msg">{{ v.error('email') }}</small>
              </label>
            </div>
            <p class="pf-notice">{{ t.emailNotice }}</p>
          </section>
            </div>

          <!-- UBICACIÓN -->
            <div data-seccion="athlete-location" class="perfil-grupo">
          <section id="athlete-location" class="pf-card">
            <header class="pf-card-head">
              <span class="pf-icon"><svg viewBox="0 0 24 24"><path v-for="d in sections[2]?.icon" :key="d" :d="d" /></svg></span>
              <div><h3>{{ t.locationTitle }}</h3><p>{{ t.locationDescription }}</p></div>
            </header>
            <div class="pf-grid three">
              <label class="pf-field full">
                <span>{{ t.addressLabel }}</span>
                <input v-model="form.direccion" type="text" autocomplete="street-address" :placeholder="t.addressPlaceholder" />
              </label>
              <label class="pf-field">
                <span>{{ t.cityLabel }}</span>
                <input v-model="form.ciudad" type="text" autocomplete="address-level2" :placeholder="t.cityPlaceholder" />
              </label>
              <label class="pf-field">
                <span>{{ t.stateLabel }}</span>
                <input v-model="form.estado" type="text" autocomplete="address-level1" :placeholder="t.statePlaceholder" />
              </label>
              <label class="pf-field">
                <span>{{ t.postalCodeLabel }}</span>
                <input :value="form.codigoPostal" v-bind="v.bind('codigoPostal')" type="text" :inputmode="enMexico() ? 'numeric' : 'text'" :maxlength="enMexico() ? 5 : 12" autocomplete="postal-code" :placeholder="t.postalCodePlaceholder" @input="onPostalInput" />
                <small v-if="v.error('codigoPostal')" class="lv-msg">{{ v.error('codigoPostal') }}</small>
              </label>
            </div>
          </section>
            </div>

          <!-- MEDIDAS -->
            <div data-seccion="athlete-body" class="perfil-grupo">
          <section id="athlete-body" class="pf-card">
            <header class="pf-card-head">
              <span class="pf-icon"><svg viewBox="0 0 24 24"><path v-for="d in sections[3]?.icon" :key="d" :d="d" /></svg></span>
              <div><h3>{{ t.bodyTitle }}</h3><p>{{ t.bodyDescription }}</p></div>
              <span class="pf-imc"><small>{{ currentLang === 'en' ? 'BMI' : 'IMC' }}</small>{{ imc }}</span>
            </header>
            <template v-for="g in gruposMedidas" :key="g.titulo">
              <h4>{{ g.titulo }}</h4>
              <div class="pf-grid four">
                <label v-for="c in g.campos" :key="c.id" class="pf-measure">
                  <span>{{ c.label }}</span>
                  <div>
                    <input :id="c.id" :value="form[c.id]" type="text" :inputmode="c.dec ? 'decimal' : 'numeric'" :maxlength="c.dec ? 5 : 3" autocomplete="off" :placeholder="c.ej" @input="onMedidaInput(c.id, $event, c.dec)" />
                    <em>{{ c.unidad }}</em>
                  </div>
                </label>
              </div>
            </template>
          </section>
            </div>

          <!-- MEMBRESÍA -->
            <div data-seccion="athlete-gym" class="perfil-grupo">
          <section id="athlete-gym" class="pf-card">
            <header class="pf-card-head">
              <span class="pf-icon"><svg viewBox="0 0 24 24"><path v-for="d in sections[4]?.icon" :key="d" :d="d" /></svg></span>
              <div><h3>{{ t.gymMembershipTitle }}</h3><p>{{ t.gymDescription }}</p></div>
            </header>
            <dl class="pf-readonly">
              <div><dt>{{ t.gymMembershipTypeLabel }}</dt><dd>{{ membershipLabel }}</dd></div>
              <div><dt>{{ t.enrollmentDateLabel }}</dt><dd>{{ formatDate(form.fechaInscripcion) }}</dd></div>
              <div><dt>{{ t.cutoffDateLabel }}</dt><dd>{{ formatDate(form.fechaCorte) }}</dd></div>
              <div><dt>{{ t.amountPaidLabel }}</dt><dd>{{ montoTexto }}</dd></div>
            </dl>
          </section>
            </div>

          <!-- SEGURIDAD -->
            <div data-seccion="athlete-security" class="perfil-grupo">
          <section id="athlete-security" class="pf-card">
            <div id="tutorial-security-card"></div>
            <header class="pf-card-head">
              <span class="pf-icon"><svg viewBox="0 0 24 24"><path v-for="d in sections[5]?.icon" :key="d" :d="d" /></svg></span>
              <div><h3>{{ t.securityAndPasswordTitle }}</h3><p>{{ t.securityDescription }}</p></div>
            </header>
            <div class="pf-grid">
              <label v-if="form.password || form.confirmPassword" class="pf-field">
                <span>{{ t.currentPasswordLabel }}</span>
                <input v-model="form.passwordActual" v-bind="v.bind('passwordActual')" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" :placeholder="t.currentPasswordPlaceholder" />
                <small v-if="v.error('passwordActual')" class="lv-msg">{{ v.error('passwordActual') }}</small>
              </label>
              <label class="pf-field">
                <span>{{ t.newPasswordLabel }} <button type="button" @click.prevent="showPassword = !showPassword">{{ showPassword ? t.hidePassword : t.showPassword }}</button></span>
                <input v-model="form.password" v-bind="v.bind('password')" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" :placeholder="t.optionalPlaceholder" />
                <small v-if="v.error('password')" class="lv-msg">{{ v.error('password') }}</small>
                <PasswordRules :password="form.password" :confirm="form.confirmPassword" :lang="currentLang" optional />
              </label>
              <label class="pf-field">
                <span>{{ t.confirmPasswordLabel }}</span>
                <input v-model="form.confirmPassword" v-bind="v.bind('confirmPassword')" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" :placeholder="t.confirmPasswordPlaceholder" />
                <small v-if="v.error('confirmPassword')" class="lv-msg">{{ v.error('confirmPassword') }}</small>
              </label>
            </div>
            <p class="pf-notice"><strong>{{ t.securityNoticeTitle }}.</strong> {{ t.securityNoticeText }}</p>
          </section>
            </div>

          <!-- Credencial con QR y rostro (con consentimiento). La huella/passkeys es solo para roles operativos. -->
            <div data-seccion="athlete-credencial" class="perfil-grupo">
          <MiCredencialCard
            endpoint="/api/member/credencial"
            endpoint-rostro="/api/member/biometria/rostro"
            :descripcion="$tx('Tu tarjeta con foto y QR de acceso. Desde aquí también registras o eliminas tu rostro para la asistencia facial.', 'Your card with photo and access QR. You can also save or delete your face for face check-in here.')"
          />
            </div>

          <FfSaveBar
            :sucio="hayCambios"
            :guardando="guardandoPerfil"
            :deshabilitado="cargandoPerfil"
            :titulo="t.saveTitle"
            :descripcion="t.saveDescription"
            :texto-guardar="t.saveChangesBtn"
            boton-id="tutorial-save-btn"
          />
        </form>
      </div>
    </div>

    <!-- PANEL: TOMAR FOTO O SELECCIONAR DE GALERÍA -->
    <Teleport to="body"><transition name="photo-menu">
      <div v-if="showPhotoOptions" class="photo-options-overlay ff-layer" @click.self="closePhotoOptions">
        <div class="photo-options-modal" role="dialog" aria-modal="true" :aria-label="t.photoModalTitle">
          <div class="photo-options-handle"></div>

          <div class="photo-options-header">
            <div>
              <span class="photo-options-eyebrow">{{ t.photoEyebrow }}</span>
              <h3>{{ t.photoModalTitle }}</h3>
              <p>{{ t.photoModalDesc }}</p>
            </div>

            <button type="button" class="modal-close-btn" :aria-label="t.close" @click="closePhotoOptions">×</button>
          </div>

          <div class="photo-options-grid">
            <button type="button" class="photo-option" @click="takePhoto">
              <div class="photo-option-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </div>

              <div class="photo-option-text">
                <strong>{{ t.takePhoto }}</strong>
                <span>{{ t.takePhotoDesc }}</span>
              </div>

              <svg class="photo-option-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>

            <button type="button" class="photo-option" @click="selectPhoto">
              <div class="photo-option-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </div>

              <div class="photo-option-text">
                <strong>{{ t.chooseImage }}</strong>
                <span>{{ t.chooseImageDesc }}</span>
              </div>

              <svg class="photo-option-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          <button type="button" class="photo-cancel" @click="closePhotoOptions">
            {{ t.cancelBtn }}
          </button>
        </div>
      </div>
    </transition></Teleport>

    <!-- CÁMARA REAL -->
    <Teleport to="body"><transition name="photo-menu">
      <div v-if="showCamera" class="camera-overlay ff-layer" @click.self="closeCamera">
        <div class="camera-modal" role="dialog" aria-modal="true" :aria-label="t.cameraTitle">
          <div class="camera-header">
            <div>
              <span class="camera-eyebrow">{{ t.cameraEyebrow }}</span>
              <h3>{{ t.cameraTitle }}</h3>
              <p>{{ cameraFacingMode === 'user' ? t.frontCamera : t.rearCamera }}</p>
            </div>

            <button type="button" class="modal-close-btn" :aria-label="t.close" @click="closeCamera">×</button>
          </div>

          <div class="camera-preview">
            <video
              ref="videoRef"
              autoplay
              playsinline
              muted
              :class="{ 'camera-mirrored': cameraFacingMode === 'user' }"
            ></video>

            <button
              type="button"
              class="switch-camera-btn"
              :disabled="switchingCamera"
              @click.stop="switchCamera"
            >
              <svg
                :class="{ rotating: switchingCamera }"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 5v4h4" />
                <path d="M4 13a8.1 8.1 0 0 0 15.5 2M20 19v-4h-4" />
              </svg>

              <span>{{ cameraFacingMode === 'user' ? t.rear : t.front }}</span>
            </button>

            <div class="camera-guide">
              <div class="face-guide"></div>
            </div>

            <div v-if="switchingCamera" class="camera-switching">
              <span class="camera-loader"></span>
            </div>
          </div>

          <canvas ref="canvasRef" class="hidden-canvas"></canvas>

          <div class="camera-actions">
            <button type="button" class="camera-cancel-btn" @click="closeCamera">
              {{ t.cancelBtn }}
            </button>

            <button type="button" class="capture-btn" :disabled="switchingCamera" @click="capturePhoto">
              <span class="capture-circle"><span></span></span>
              {{ t.takePhoto }}
            </button>
          </div>
        </div>
      </div>
    </transition></Teleport>

    <!-- MODAL: CAMBIO DE CORREO -->
    <Teleport to="body"><div v-if="showEmailModal" class="modal-overlay ff-layer" id="tutorial-email-modal" @click.self="showEmailModal = false">
      <div class="modal-container modal-small animate-modal" role="dialog" aria-modal="true" :aria-label="t.credentialsUpdateModalTitle">
        <div class="modal-header">
          <h3>{{ t.credentialsUpdateModalTitle }}</h3>
          <button type="button" class="close-btn" :aria-label="t.close" @click="showEmailModal = false">×</button>
        </div>

        <div class="modal-body text-center">
          <div class="warning-icon-wrapper info">
            <svg viewBox="0 0 24 24" fill="none" stroke="#d4d4d4" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>

          <p class="modal-text">{{ t.emailChangeWarningText }}</p>

          <div class="input-group text-left">
            <label>{{ t.currentPasswordLabel }}</label>
            <input
              v-model="form.passwordActual"
              type="password"
              autocomplete="current-password"
              :placeholder="t.currentPasswordPlaceholder"
              required
            />
          </div>

          <div class="input-group text-left modal-field-gap">
            <label>{{ t.newAccessPasswordLabel }}</label>

            <input
              v-model="form.password"
              type="password"
              autocomplete="new-password"
              :placeholder="t.enterNewPasswordPlaceholder"
              required
            />
            <PasswordRules :password="form.password" :lang="currentLang" />
          </div>

          <div class="input-group text-left modal-field-gap">
            <label>{{ t.confirmPasswordLabel }}</label>

            <input
              v-model="form.confirmPassword"
              type="password"
              autocomplete="new-password"
              :placeholder="t.confirmNewPasswordPlaceholder"
              :aria-invalid="estadoConfirmacion === 'diferente' || estadoConfirmacion === 'incompleta'"
              aria-describedby="modal-confirm-password-feedback"
              required
            />
            <p v-if="mensajeConfirmacion" id="modal-confirm-password-feedback"
               class="password-match-feedback"
               :class="estadoConfirmacion === 'coincide' ? 'match-ok' : 'match-error'"
               aria-live="polite">
              {{ estadoConfirmacion === 'coincide' ? '✓' : '✕' }} {{ mensajeConfirmacion }}
            </p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-secondary-modal" @click="showEmailModal = false">
              {{ t.cancelBtn }}
            </button>

            <button type="button" class="btn-primary-modal" :disabled="guardandoPerfil" @click="confirmEmailAndPasswordChange">
              {{ guardandoPerfil ? (currentLang === 'en' ? 'Saving…' : 'Guardando…') : t.confirmChangeBtn }}
            </button>
          </div>
        </div>
      </div>
    </div></Teleport>
  </main>
</template>

<style scoped>

/* Todo sale de las variables globales; el fondo lo pone el layout */
.pf {
  --accent: var(--m-hl);
  --btn: var(--color-botones, #d4d4d4);
  --btn-text: var(--color-texto-botones, #0a0a0a);
  --card: var(--m-card);
  --title: var(--m-title);
  --text: var(--m-text);
  --muted: var(--m-text-3);
  --soft: var(--bg-input, color-mix(in srgb, var(--text) 5%, transparent));
  --line: var(--m-line);
  --line-strong: var(--m-line-2);
  --radius: var(--app-border-radius, 20px);
  --ease: cubic-bezier(.22, 1, .36, 1);

  width: 100%;
  padding: 30px clamp(12px, 3vw, 40px) 70px;
  overflow-x: clip;
  color: var(--text);
  font-family: var(--ff-font-body);
}
/* Variables para el modal teletransportado a <body> */
.photo-options-overlay, .camera-overlay, .modal-overlay { --accent: var(--color-highlight, #d4d4d4); --btn: var(--color-botones, #d4d4d4); --btn-text: var(--color-texto-botones, #0a0a0a); --card: var(--bg-cards, #121214); --title: var(--color-titulos, #fff); --text: var(--color-texto-general, #e5e5e5); --muted: color-mix(in srgb, var(--text) 62%, transparent); --soft: var(--bg-input, color-mix(in srgb, var(--text) 5%, transparent)); --line: var(--border-cards, rgba(128, 128, 128, 0.22)); --line-strong: var(--border-input, rgba(128, 128, 128, 0.3)); --radius: var(--app-border-radius, 20px); --ease: cubic-bezier(.22, 1, .36, 1); }
.pf, .pf *, .pf *::before, .pf *::after { box-sizing: border-box; }
:is(.pf, .ff-layer) h1, :is(.pf, .ff-layer) h2, :is(.pf, .ff-layer) h3, :is(.pf, .ff-layer) h4, :is(.pf, .ff-layer) p, :is(.pf, .ff-layer) dl, :is(.pf, .ff-layer) dd { margin: 0; }
:is(.pf, .ff-layer) button, :is(.pf, .ff-layer) input { font: inherit; color: inherit; }
:is(.pf, .ff-layer) button { cursor: pointer; }
:is(.pf, .ff-layer) button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
:is(.pf, .ff-layer) svg { width: 20px; height: 20px; flex-shrink: 0; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

.pf-wrap { max-width: 1180px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
.pf-head { display: flex; flex-direction: column; gap: 6px; }
.pf-head > span { font: 600 .72rem var(--m-font-display); letter-spacing: 2px; color: var(--accent); }
.pf-head h1 { font-family: var(--ff-font-heading); font-size: var(--m-title-size); font-weight: 600; line-height: 1.08; letter-spacing: 0.5px; text-transform: uppercase; color: var(--title); }
.pf-head p { font-size: .88rem; color: var(--muted); max-width: 640px; line-height: 1.5; }
.pf-card { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 22px; }

/* ===== Credencial ===== */
/* Portada arriba, la foto encima de su orilla y los datos siempre sobre fondo liso: se leen en cualquier tema */
.pf-hero { position: relative; display: grid; grid-template-columns: 148px minmax(0, 1fr) minmax(280px, 360px); align-items: end; gap: 0 24px; padding: 0 28px 24px; overflow: hidden; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card); }
.pf-portada { position: relative; grid-column: 1 / -1; height: clamp(170px, 21vw, 260px); margin: 0 -28px; background: color-mix(in srgb, var(--btn) 30%, var(--card)); }
.pf-portada.sin-foto { background: radial-gradient(60% 130% at 88% 0%, color-mix(in srgb, var(--accent) 62%, transparent), transparent 70%), radial-gradient(55% 140% at 10% 100%, color-mix(in srgb, var(--btn) 78%, transparent), transparent 72%), color-mix(in srgb, var(--btn) 26%, var(--card)); }
.pf-portada > img { display: block; width: 100%; height: 100%; object-fit: cover; }
.pf-portada-botones { position: absolute; top: 14px; right: 14px; display: flex; gap: 8px; }
:is(.pf, .ff-layer) .pf-portada-botones button { display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 16px; border: 0; border-radius: 99px; background: color-mix(in srgb, var(--card) 88%, transparent); color: var(--title); font: 600 .88rem/1 var(--ff-font-body); transition: background-color .2s; }
:is(.pf, .ff-layer) .pf-portada-botones button:hover { background: var(--card); }
:is(.pf, .ff-layer) .pf-portada-botones button:disabled { opacity: .6; cursor: wait; }
:is(.pf, .ff-layer) .pf-avatar { position: relative; width: 148px; height: 148px; margin-top: -74px; padding: 5px; box-shadow: 0 0 0 5px var(--card); border: 0; border-radius: 50%; background: conic-gradient(var(--accent) calc(var(--p) * 1%), color-mix(in srgb, var(--text) 24%, var(--card)) 0); transition: scale .3s var(--ease); }
.pf-avatar:hover { scale: 1.05; }
.pf-avatar-img { display: grid; place-items: center; width: 100%; height: 100%; border-radius: 50%; overflow: hidden; background: var(--card); }
.pf-avatar-img img { width: 100%; height: 100%; object-fit: cover; }
:is(.pf, .ff-layer) .pf-avatar-img > svg { width: 48px; height: 48px; color: var(--muted); }
.pf-avatar-cam { position: absolute; right: 0; bottom: 2px; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: var(--btn); color: var(--btn-text); border: 3px solid var(--card); }
:is(.pf, .ff-layer) .pf-avatar-cam svg { width: 16px; height: 16px; }
.pf-identity { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-width: 0; padding-top: 16px; }
.pf-identity h2 { font: 600 1.8rem/1.2 var(--m-font-display); text-transform: uppercase; color: var(--title); overflow-wrap: anywhere; }
.pf-identity p, .pf-identity small { font-size: .8rem; color: var(--muted); }
.pf-status { --tone: var(--m-amber); display: inline-flex; align-items: center; gap: 7px; padding: 4px 12px; border-radius: 99px; font-size: .68rem; font-weight: 700; text-transform: uppercase; background: color-mix(in srgb, var(--tone) 16%, transparent); color: var(--tone); }
.pf-status.activo { --tone: var(--m-green); }
.pf-status.suspendido { --tone: color-mix(in srgb, var(--m-red) 85%, #000); }
.pf-status i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: pulse 1.6s infinite; }
.pf-member { display: flex; flex-direction: column; gap: 10px; margin-top: 18px; padding: 16px; border-radius: 16px; background: var(--soft); }
.pf-member-row { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; font-size: .76rem; color: var(--muted); }
.pf-member-row strong { color: var(--title); }
.pf-bar { height: 9px; border-radius: 99px; overflow: hidden; background: var(--line); }
.pf-bar div { height: 100%; border-radius: 99px; background: var(--accent); transition: width .9s var(--ease); }
.pf-bar.alerta div { background: color-mix(in srgb, var(--m-red) 85%, #000); }

/* ===== Navegación ===== */
.pf-layout { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 20px; align-items: start; }
.pf-icon { display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 12px; background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); }

/* ===== Formulario ===== */
.pf-content { display: flex; flex-direction: column; gap: 16px; min-width: 0; transition: opacity .3s; }
.pf-content.cargando { opacity: .5; pointer-events: none; }
.pf-content section { scroll-margin-top: 80px; transition: border-color .3s; }
.pf-content section:focus-within { border-color: color-mix(in srgb, var(--accent) 55%, transparent); }
.pf-card-head { display: flex; align-items: center; gap: 13px; margin-bottom: 18px; }
.pf-card-head > div { flex: 1; min-width: 0; }
.pf-card-head h3 { font: 600 1.02rem var(--m-font-display); text-transform: uppercase; color: var(--title); }
.pf-card-head p { font-size: .76rem; color: var(--muted); line-height: 1.45; }
.pf-readonly { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.pf-readonly div { padding: 12px 14px; border-radius: 14px; background: var(--soft); min-width: 0; }
.pf-readonly dt, .pf-field > span, .pf-measure > span { font-size: .7rem; font-weight: 600; color: var(--muted); }
.pf-readonly dd { margin-top: 4px; font-size: .92rem; font-weight: 600; color: var(--title); overflow-wrap: anywhere; }
.pf-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.pf-grid.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.pf-grid.four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.pf-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.pf-field.full { grid-column: 1 / -1; }
.pf-field > span { display: flex; justify-content: space-between; gap: 8px; }
.pf-field em, .pf-measure em { font-style: normal; font-size: .7rem; color: var(--muted); }
:is(.pf, .ff-layer) .pf-field button { border: 0; background: none; padding: 0; color: var(--accent); font-weight: 700; }
:is(.pf, .ff-layer) .pf-field input { width: 100%; min-height: 47px; padding: 11px 14px; border: 1.5px solid var(--line-strong); border-radius: 13px; background: var(--soft); font-size: 1rem; outline: none; transition: border-color .2s, box-shadow .2s; }
:is(.pf, .ff-layer) .pf-field input:focus, .pf-measure div:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent); }
.pf-field small { font-size: .72rem; }
.match-ok { color: var(--m-green); }
.match-error { color: color-mix(in srgb, var(--m-red) 85%, #000); }
:is(.pf, .ff-layer) .pf-notice { margin-top: 14px; padding: 11px 14px; border-left: 3px solid var(--accent); border-radius: 10px; background: color-mix(in srgb, var(--accent) 9%, transparent); font-size: .76rem; line-height: 1.5; }
.pf-content h4 { margin: 4px 0 10px; font: 600 .76rem var(--m-font-display); letter-spacing: 1px; text-transform: uppercase; color: var(--accent); }
.pf-content h4 ~ h4 { margin-top: 18px; }
.pf-measure { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 16px; background: var(--soft); min-width: 0; }
.pf-measure div { display: flex; align-items: baseline; gap: 4px; border: 1.5px solid var(--line-strong); border-radius: 11px; padding: 6px 10px; transition: border-color .2s, box-shadow .2s; }
:is(.pf, .ff-layer) .pf-measure input { width: 100%; min-width: 0; border: 0; background: none; outline: none; font: 700 1.35rem var(--m-font-display); color: var(--title); }
:is(.pf, .ff-layer) .pf-measure input::placeholder { color: var(--muted); opacity: .45; }
.pf-imc { display: flex; flex-direction: column; align-items: center; min-width: 62px; padding: 6px 10px; border-radius: 12px; background: var(--btn); color: var(--btn-text); font: 700 1.1rem var(--m-font-display); }
.pf-imc small { font-size: .6rem; opacity: .8; }

:is(.pf, .ff-layer) .pf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 9px; flex-shrink: 0; padding: 13px 24px; border: 0; border-radius: 13px; background: var(--btn); color: var(--btn-text); font: 600 .85rem var(--m-font-display); text-transform: uppercase; transition: translate .2s, filter .2s; }
:is(.pf, .ff-layer) .pf-btn:hover:not(:disabled) { translate: 0 -2px; filter: brightness(1.1); }
:is(.pf, .ff-layer) .pf-btn:disabled { opacity: .6; cursor: wait; }
.pf-spin { width: 15px; height: 15px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin .7s linear infinite; }

/* ===== Ventanas: foto, cámara y correo ===== */
.hidden-canvas { display: none; }
.photo-options-overlay, .camera-overlay, .modal-overlay { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; padding: 16px; background: rgba(0, 0, 0, .72); backdrop-filter: blur(6px); }
.photo-options-modal, .camera-modal, .modal-container { width: min(440px, 100%); max-height: 92dvh; overflow-y: auto; padding: 20px; background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); animation: rise .4s var(--ease); }
.camera-modal { width: min(560px, 100%); }
.photo-options-handle { display: none; }
.photo-options-header, .camera-header, .modal-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
.photo-options-eyebrow, .camera-eyebrow { font-size: .66rem; font-weight: 700; letter-spacing: 1.4px; color: var(--accent); }
:is(.pf, .ff-layer) :is(.photo-options-header, .camera-header, .modal-header) h3 { font: 600 1.1rem var(--m-font-display); text-transform: uppercase; color: var(--title); }
.photo-options-header p, .camera-header p { font-size: .78rem; color: var(--muted); }
:is(.pf, .ff-layer) .modal-close-btn, :is(.pf, .ff-layer) .close-btn { width: 36px; height: 36px; flex-shrink: 0; border: 0; border-radius: 50%; background: var(--soft); font-size: 1.3rem; }
.photo-options-grid { display: flex; flex-direction: column; gap: 10px; }
:is(.pf, .ff-layer) .photo-option { display: flex; align-items: center; gap: 13px; padding: 13px; border: 1px solid var(--line); border-radius: 15px; background: var(--soft); text-align: left; transition: border-color .2s, translate .2s; }
:is(.pf, .ff-layer) .photo-option:hover { border-color: var(--accent); translate: 0 -2px; }
.photo-option-icon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 13px; background: var(--btn); color: var(--btn-text); }
.photo-option-text { flex: 1; display: flex; flex-direction: column; }
.photo-option-text span { font-size: .74rem; color: var(--muted); }
:is(.pf, .ff-layer) .photo-cancel, :is(.pf, .ff-layer) .camera-cancel-btn, :is(.pf, .ff-layer) .btn-secondary-modal { padding: 12px 18px; border: 1px solid var(--line); border-radius: 13px; background: none; font-weight: 600; }
:is(.pf, .ff-layer) .photo-cancel { width: 100%; margin-top: 12px; }
.camera-preview { position: relative; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 16px; background: #000; }
.camera-preview video { width: 100%; height: 100%; object-fit: cover; }
.camera-mirrored { transform: scaleX(-1); }
:is(.pf, .ff-layer) .switch-camera-btn { position: absolute; z-index: 2; top: 10px; right: 10px; display: flex; align-items: center; gap: 6px; padding: 8px 12px; border: 0; border-radius: 99px; background: rgba(0, 0, 0, .65); color: #fff; font-size: .74rem; }
.camera-guide { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
.face-guide { width: 46%; height: 76%; border: 2px dashed rgba(255, 255, 255, .65); border-radius: 50%; }
.camera-switching { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, .55); }
.camera-loader { width: 34px; height: 34px; border: 3px solid #fff; border-right-color: transparent; border-radius: 50%; animation: spin .7s linear infinite; }
:is(.pf, .ff-layer) svg.rotating { animation: spin .7s linear infinite; }
.camera-actions, .modal-actions { display: flex; justify-content: space-between; gap: 10px; margin-top: 16px; }
:is(.pf, .ff-layer) .capture-btn, :is(.pf, .ff-layer) .btn-primary-modal { flex: 1; display: flex; align-items: center; justify-content: center; gap: 9px; padding: 12px 18px; border: 0; border-radius: 13px; background: var(--btn); color: var(--btn-text); font-weight: 700; }
.capture-circle { width: 18px; height: 18px; border: 2px solid currentColor; border-radius: 50%; display: grid; place-items: center; }
.capture-circle span { width: 9px; height: 9px; border-radius: 50%; background: currentColor; }
.text-center { text-align: center; }
.text-left { display: flex; flex-direction: column; gap: 6px; text-align: left; }
.warning-icon-wrapper { display: grid; place-items: center; width: 60px; height: 60px; margin: 0 auto 12px; border-radius: 50%; background: color-mix(in srgb, var(--accent) 15%, transparent); }
:is(.pf, .ff-layer) .warning-icon-wrapper svg { width: 30px; height: 30px; }
:is(.pf, .ff-layer) .modal-text { margin-bottom: 16px; font-size: .84rem; line-height: 1.55; color: var(--muted); }
.modal-field-gap { margin-top: 12px; }
.text-left label { font-size: .74rem; font-weight: 600; color: var(--muted); }
:is(.pf, .ff-layer) .text-left input { width: 100%; min-height: 46px; padding: 10px 13px; border: 1.5px solid var(--line-strong); border-radius: 13px; background: var(--soft); font-size: 1rem; }
.password-match-feedback { font-size: .72rem; }
.photo-menu-enter-active, .photo-menu-leave-active { transition: opacity .25s; }
.photo-menu-enter-from, .photo-menu-leave-to { opacity: 0; }

/* ===== Animaciones ===== */
.rise { animation: rise .6s var(--ease) backwards; animation-delay: calc(var(--i, 0) * 70ms); }
@keyframes rise { from { opacity: 0; translate: 0 18px; } }
@keyframes pulse { 50% { opacity: .3; } }
@keyframes spin { to { transform: rotate(360deg); } }

/* ===== Tablet y móvil ===== */
@media (max-width: 980px) {
  .pf-hero { grid-template-columns: 124px minmax(0, 1fr); gap: 0 18px; padding: 0 20px 20px; }
  .pf-portada { margin: 0 -20px; }
  :is(.pf, .ff-layer) .pf-avatar { width: 124px; height: 124px; margin-top: -62px; }
  .pf-hero .pf-member { grid-column: 1 / -1; }
  .pf-layout { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .pf-grid.four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .pf { padding: 18px 12px 120px; }
  .pf-card { padding: 16px; }
  .pf-hero { grid-template-columns: minmax(0, 1fr); padding: 0 16px 16px; }
  .pf-portada { height: 150px; margin: 0 -16px; }
  .pf-portada-botones { top: 10px; right: 10px; }
  :is(.pf, .ff-layer) .pf-portada-botones button { min-height: 40px; padding: 0 13px; font-size: .82rem; }
  :is(.pf, .ff-layer) .pf-avatar { width: 104px; height: 104px; margin-top: -52px; }
  .pf-identity { padding-top: 10px; }
  .pf-identity h2 { font-size: 1.45rem; }
  .pf-hero .pf-member { margin-top: 14px; padding: 14px; }
  .pf-grid, .pf-grid.three { grid-template-columns: minmax(0, 1fr); }
  /* Por encima de la barra inferior del menú */
  .photo-options-overlay { place-items: end center; padding: 0; }
  .photo-options-modal { border-radius: 24px; padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px)); }
}
@media (max-width: 360px) {
  .pf-readonly { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .pf *, .pf *::before, .pf *::after { animation: none !important; transition: none !important; }
}
.pf-wrap > .ff-enc { margin-bottom: 20px; }
@media (max-width: 640px) { .pf-wrap > .ff-enc { margin-bottom: 14px; } }

.perfil-grupo { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.pf-card-head h3 { font-size: 1.25rem; text-transform: none; }
.pf-card-head p { font-size: .88rem; }
.pf-identity h2 { text-transform: none; }
.pf-identity p, .pf-identity small { font-size: .88rem; }
.pf-member-row { font-size: .86rem; }

/* Computadora: el menú de secciones a la izquierda, siempre a la vista */
.pf-lado { display: contents; }
@media (min-width: 981px) {
  .pf-layout { grid-template-columns: 300px minmax(0, 1fr); }
  .pf-lado { position: sticky; z-index: 6; top: calc(var(--sh-top-h, 72px) + 14px); display: grid; gap: 16px; }
}

/* Datos legibles: etiquetas normales, medidas en una caja y no en dos */
.pf-card-head { margin-bottom: 20px; }
.pf-readonly dt, .pf-field > span, .pf-measure > span { color: var(--ui-label); font-size: .88rem; font-weight: 500; }
.pf-readonly { gap: 18px 24px; }
.pf-readonly div { padding: 0; border-radius: 0; background: none; }
.pf-readonly dd { margin-top: 3px; font-size: 1.02rem; }
.pf-field em, .pf-measure em, .pf-field small { font-size: .84rem; }
.pf-grid { gap: 16px; }
.pf-content h4 { color: var(--ui-title); font: 600 1rem var(--ff-font-body); letter-spacing: 0; text-transform: none; }
.pf-content h4 ~ h4 { margin-top: 24px; }
.pf-measure { padding: 0; border-radius: 0; background: none; }
.pf-measure div { align-items: center; min-height: 58px; padding: 6px 14px; border-radius: var(--ui-radius); background: var(--soft); }
:is(.pf, .ff-layer) .pf-measure input:not(#ff):not(#emb) { height: auto; min-height: 0; padding: 0; border: 0; background: none; box-shadow: none; font: 600 1.5rem/1.2 var(--ff-font-heading); }
.pf-imc { flex-direction: row; align-items: baseline; gap: 8px; padding: 7px 14px; border-radius: 99px; color: var(--ui-title); background: color-mix(in srgb, var(--ui-accent) 16%, transparent); font-size: 1.15rem; }
.pf-imc small { font: 600 .82rem var(--ff-font-body); opacity: 1; }
:is(.pf, .ff-layer) .pf-notice { font-size: .88rem; }
</style>