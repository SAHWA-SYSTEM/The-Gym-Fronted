<script setup>
import { traducir } from '@/i18n/traducir';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { reactive, ref, computed, watch, nextTick, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { vincularFechaConCurp } from '@/utils/curp';
import { useRoute, useRouter } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import { useLiveValidation } from '@/composables/useLiveValidation';
import GymPhotoCapture from '@/components/GYM/Media/GymPhotoCapture.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
};

const route = useRoute();
const router = useRouter();

const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

const toastRef = ref(null);
const searchQuery = ref('');
const showSuggestions = ref(false);

const t = (key) => {
  const langTable = traducciones[currentLang.value] || traducciones.es;
  return langTable?.[key] || traducciones.es?.[key] || key;
};
const txt = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);
const L = (es, en, fr, pt) => {
  const texts = { es, en, fr: fr ?? en, pt: pt ?? en };
  return texts[currentLang.value] ?? es;
};
const handleLangChange = (event) => {
  const nuevo = event?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};
const warn = (message) => {
  toastRef.value?.notify(message, 'warning');
  return false;
};

/* ============================ SEDES ============================ */
const listaSedes = ref([]);
const ALL_SEDES = computed(() => listaSedes.value.map(s => s.id));
const staffDB = ref([]);
const loadingProfile = ref(false);
const saving = ref(false);
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const token = () => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = store.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const value = JSON.parse(store.getItem(key) || 'null');
        if (value?.token || value?.access_token || value?.accessToken)
          return value.token || value.access_token || value.accessToken;
      } catch {}
    }
  }
  return '';
};

const request = async (path, options = {}) => {
  const auth = token();
  if (!auth) throw new Error('Tu sesión ha expirado. Inicia sesión nuevamente.');
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${auth}`, ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const errors = Object.values(data?.errors || {}).flat().filter(Boolean).join(' ');
    throw new Error(errors || data?.message || `Error HTTP ${response.status}`);
  }
  return data;
};

const fetchSedes = async () => {
  const data = await request('/api/personal/sedes');
  const rows = Array.isArray(data) ? data : (data?.data || data?.sedes || []);
  listaSedes.value = rows.map(x => ({
    id: Number(x.ID_Sede ?? x.id),
    nombre: x.Sede_Colonia ?? x.Nombre_Sede ?? x.nombre ?? `Sede ${x.ID_Sede ?? x.id}`
  })).filter(x => x.id > 0);
};

const fetchStaffSearch = async () => {
  const data = await request('/api/personal');
  staffDB.value = Array.isArray(data) ? data : (data?.data || []);
};

/* ============================ FORMULARIO ============================ */
const emptyForm = () => ({
  rol: '',
  correo: '',
  sedes: [],
  curp: '',
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  fechaNacimiento: '',
  celular: '',
  password: '',
  confirmPassword: '',
  especialidad: '',
  facebook: '',
  instagram: '',
  tiktok: '',
  otrasApp: '',
  tieneHorario: false,
  entrada: '',
  salida: ''
});

const form = reactive(emptyForm());
const currentStaffId = ref(null);
const loaded = computed(() => currentStaffId.value !== null);
const staffCode = computed(() =>
  loaded.value ? `GymPer${String(currentStaffId.value).padStart(3, '0')}` : '—'
);
const initials = computed(() =>
  [form.nombres, form.apellidoPaterno]
    .filter(Boolean)
    .map((value) => value.trim().charAt(0))
    .join('')
    .toUpperCase()
);

const isOwner = computed(() => form.rol === 'propietario');
const isManager = computed(() => form.rol === 'gerente');
const isTrainer = computed(() => form.rol === 'entrenador');
const isReception = computed(() => form.rol === 'recepcion');
const needsPassword = computed(
  () => isOwner.value || isManager.value || isReception.value
);
const multiSedes = computed(() => isManager.value || isTrainer.value);
const showScheduleCard = computed(() => isReception.value || isTrainer.value);
const scheduleMode = computed(() => {
  if (isReception.value) return 'required';
  if (isTrainer.value) return 'optional';
  return 'none';
});
const showTimes = computed(
  () =>
    scheduleMode.value === 'required' ||
    (scheduleMode.value === 'optional' && form.tieneHorario)
);
const roleLabel = computed(() => {
  if (isOwner.value) return L('Propietario', 'Owner', 'Propriétaire', 'Proprietário');
  if (isManager.value) return L('Gerente', 'Manager', 'Gérant', 'Gerente');
  if (isTrainer.value) return t('roleTrainer');
  if (isReception.value) return t('roleReception');
  return '';
});
const sedesHint = computed(() => {
  if (isReception.value) {
    return L(
      'Recepción solo puede tener una sede.',
      'Reception can only have one location.',
      'La réception ne peut avoir qu’un seul site.',
      'A recepção só pode ter uma unidade.'
    );
  }
  if (multiSedes.value) {
    return L(
      'Puede tener una, varias o todas las sedes.',
      'Can have one, several or all locations.',
      'Peut avoir un, plusieurs ou tous les sites.',
      'Pode ter uma, várias ou todas as unidades.'
    );
  }
  return '';
});

const resetAvatar = () => {
  if (avatarSrc.value && avatarSrc.value.startsWith('blob:')) {
    URL.revokeObjectURL(avatarSrc.value);
  }
  avatarFile.value = null;
  avatarSrc.value = '';
};

const loadUser = async (id) => {
  if (!id) return;
  loadingProfile.value = true;
  try {
    const data = await request(`/api/personal/${encodeURIComponent(id)}`);
    const user = data?.data || data;
    const roleMap = { GYM_ADMIN: 'propietario', GYM_MANAGER: 'gerente', GYM_COACH: 'entrenador', GYM_RECEPCIONIST: 'recepcion' };
    const assigned = user.sedes_asignadas || user.sedes || [];
    const sedes = assigned.map(x => Number(typeof x === 'object' ? (x.ID_Sede ?? x.id) : x)).filter(x => x > 0);
    const horario = user.horario || {};
    Object.assign(form, emptyForm(), {
      rol: roleMap[user.Nombre_Rol ?? user.rol?.Nombre_Rol] || '',
      correo: correoNormalEdicion(user.Correo_Electronico || ''),
      sedes: sedes.length ? sedes : [Number(user.ID_Sede)].filter(Boolean),
      curp: user.Curp || '',
      nombres: user.Nombre || '',
      apellidoPaterno: user.Apellido_P || '',
      apellidoMaterno: user.Apellido_M || '',
      fechaNacimiento: String(user.Fecha_Nacimiento || '').slice(0, 10),
      celular: formatoCelularEdicion(user.Celular || ''),
      especialidad: user.Especialidad || user.datos_extras?.Especialidad || '',
      facebook: user.Facebook || user.datos_extras?.Facebook || '',
      instagram: user.Instagram || user.datos_extras?.Instagram || '',
      tiktok: user.TikTok || user.datos_extras?.TikTok || '',
      otrasApp: user.Otras_App || user.datos_extras?.Otras_App || '',
      entrada: horario.entrada || user.Horario_Entrada || '',
      salida: horario.salida || user.Horario_Salida || '',
      tieneHorario: Boolean(horario.entrada || user.Horario_Entrada)
    });
    if (form.rol === 'recepcion') form.sedes = form.sedes.slice(0, 1);
    currentStaffId.value = Number(user.ID_Personal);
    isDropdownOpen.value = false;
    resetAvatar();
    avatarSrc.value = user.foto_url || '';
  } catch (error) {
    currentStaffId.value = null;
    toastRef.value?.notify(textoSeguro(error), 'error');
  } finally {
    loadingProfile.value = false;
  }
};

const suggestions = computed(() => {
  const q = searchQuery.value.trim().toLocaleLowerCase();
  if (!q) return [];
  return staffDB.value
    .filter(u =>
      [u.Nombre, u.Apellido_P, u.Apellido_M, u.Celular, u.Correo_Electronico, u.ID_Personal]
        .some(v => String(v ?? '').toLocaleLowerCase().includes(q))
    )
    .slice(0, 8);
});

const chooseStaff = async (u) => {
  showSuggestions.value = false;
  searchQuery.value = '';
  const id = String(u.ID_Personal);
  if (String(route.params.id) === id) await loadUser(id);
  else await router.push(`/${roleKey.value}/editar-staff/${id}`);
};

const handleSearch = () => {
  if (suggestions.value.length === 1) chooseStaff(suggestions.value[0]);
  else showSuggestions.value = true;
};

const isDropdownOpen = ref(false);
const dropdownRef = ref(null);
const allSedesSelected = computed(
  () =>
    listaSedes.value.length > 0 &&
    form.sedes.length === listaSedes.value.length
);

const toggleDropdown = () => {
  isDropdownOpen.value = !isDropdownOpen.value;
};

const toggleSede = (id) => {
  if (isReception.value) {
    form.sedes = [id];
    isDropdownOpen.value = false;
    return;
  }
  const index = form.sedes.indexOf(id);
  if (index > -1) form.sedes.splice(index, 1);
  else form.sedes.push(id);
};

const toggleAllSedes = () => {
  form.sedes = allSedesSelected.value ? [] : [...ALL_SEDES.value];
};

const getSedesDisplayText = () => {
  if (form.sedes.length === 0) {
    return L(
      isReception.value ? 'Seleccionar sede' : 'Seleccionar sedes',
      isReception.value ? 'Select location' : 'Select locations',
      isReception.value ? 'Sélectionner le site' : 'Sélectionner les sites',
      isReception.value ? 'Selecionar unidade' : 'Selecionar unidades'
    );
  }
  if (allSedesSelected.value && multiSedes.value) {
    return L('Todas las sedes', 'All locations', 'Tous les sites', 'Todas as unidades');
  }
  return listaSedes.value
    .filter((sede) => form.sedes.includes(sede.id))
    .map((sede) => sede.nombre)
    .join(', ');
};

const handleClickOutside = (event) => {
  if (!event.target.closest?.('.search-small')) showSuggestions.value = false;
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    isDropdownOpen.value = false;
  }
};

const handleKeydown = (event) => {
  if (event.key === 'Escape') {
    isDropdownOpen.value = false;
    showSuggestions.value = false;
  }
};

watch(
  () => form.tieneHorario,
  (active) => {
    if (!active && isTrainer.value) {
      form.entrada = '';
      form.salida = '';
    }
  }
);

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const isValidImage = file => !!file && ALLOWED_IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_SIZE;
const notifyInvalidImage = () => toastRef.value?.notify('Selecciona una imagen JPG, PNG o WebP de máximo 4 MB.', 'warning');

const avatarFile = ref(null);
const avatarSrc = ref('');
const showPhotoOptions = ref(false);
const openPhotoOptions = () => (showPhotoOptions.value = true);
const setAvatarFile = (file) => {
  if (!file) return;
  if (avatarSrc.value && avatarSrc.value.startsWith('blob:')) {
    URL.revokeObjectURL(avatarSrc.value);
  }
  avatarFile.value = file;
  avatarSrc.value = URL.createObjectURL(file);
};
const onPhotoPicked = (file) => {
  setAvatarFile(file);
  toastRef.value?.notify(txt('Foto seleccionada correctamente.', 'Photo selected successfully.'), 'success');
};
const nombreTituloEdicion = v => String(v ?? '').toLocaleLowerCase('es-MX').replace(/(^|[\s'-])([\p{L}])/gu, (_, sep, letra) => sep + letra.toLocaleUpperCase('es-MX'));
const correoNormalEdicion = v => String(v ?? '').trim().toLowerCase();
const validarCorreoEdicion = value => {
  const correo = correoNormalEdicion(value);
  if (!/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(correo)) return false;
  const dominio = correo.split('@')[1];
  const equivocados = ['gmail.con', 'gmial.com', 'gmal.com', 'gmai.com', 'gmail.co', 'gmail.comm', 'gmail.om', 'gmail.cmo', 'gnail.com', 'gmaill.com', 'hotmail.con', 'hotmial.com', 'hotmail.co', 'hotmai.com', 'outlook.con', 'outlok.com', 'outlook.co', 'yahoo.con', 'yaho.com', 'icloud.con'];
  return !equivocados.includes(dominio) && dominio.split('.').at(-1).length >= 2;
};
const digitosCelularEdicion = v => String(v ?? '').replace(/\D/g, '').slice(0, 10);
const formatoCelularEdicion = v => {
  const d = digitosCelularEdicion(v);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 10)].filter(Boolean).join(' ');
};
const inputCelularEdicion = (event, targetForm) => {
  const texto = String(event.target.value ?? '');
  if (texto.includes('+') || /^\s*52[\s-]/.test(texto)) {
    event.target.value = targetForm.celular;
    return;
  }
  targetForm.celular = formatoCelularEdicion(texto);
  event.target.value = targetForm.celular;
};
const pasteCelularEdicion = event => {
  const t = event.clipboardData?.getData('text') ?? '';
  if (t.includes('+') || /^\s*52[\s-]/.test(t) || t.replace(/\D/g, '').length > 10) event.preventDefault();
};

// Validación por campo mientras se escribe: el error aparece bajo el campo al pausar o salir de él.
const v = useLiveValidation({
  nombres: () => (form.nombres.trim() ? '' : L('Escribe el nombre.', 'Enter the first name.', 'Entrez le prénom.', 'Digite o nome.')),
  apellidoPaterno: () => (form.apellidoPaterno.trim() ? '' : L('Escribe el apellido paterno.', 'Enter the last name.', 'Entrez le nom.', 'Digite o sobrenome.')),
  celular: () => {
    const n = digitosCelularEdicion(form.celular).length;
    return n === 10 ? '' : L(`Debe tener 10 dígitos, sin +52 (${n}/10).`, `Must have 10 digits, without +52 (${n}/10).`, `10 chiffres requis (${n}/10).`, `Deve ter 10 dígitos (${n}/10).`);
  },
  correo: () => (!form.correo.trim()
    ? L('Ingresa un correo electrónico.', 'Enter an email address.', 'Entrez une adresse e-mail.', 'Digite um endereço de e-mail.')
    : validarCorreoEdicion(form.correo) ? '' : L('Revisa el correo y su dominio (ej. gmail.com, hotmail.com).', 'Check the email and its domain (e.g. gmail.com).', 'Vérifiez l’e-mail et son domaine.', 'Verifique o e-mail e o domínio.')),
  password: () => (needsPassword.value && form.password && form.password.length < 8
    ? L(`Faltan ${8 - form.password.length} caracteres (mínimo 8).`, `${8 - form.password.length} more characters needed (min. 8).`, `Encore ${8 - form.password.length} caractères (min. 8).`, `Faltam ${8 - form.password.length} caracteres (mín. 8).`) : ''),
  confirmPassword: () => (needsPassword.value && (form.password || form.confirmPassword) && form.password !== form.confirmPassword
    ? L('Las contraseñas no coinciden.', 'Passwords do not match.', 'Les mots de passe ne correspondent pas.', 'As senhas não coincidem.') : ''),
});

const validateForm = () => {
  if (!v.validateAll()) return warn(L('Revisa los campos marcados en rojo.', 'Check the fields marked in red.', 'Vérifiez les champs en rouge.', 'Verifique os campos em vermelho.'));
  if (!form.nombres.trim() || !form.apellidoPaterno.trim()) {
    return warn(
      L(
        'Completa los datos personales obligatorios.',
        'Complete the required personal information.',
        'Complétez les informations personnelles obligatoires.',
        'Preencha as informações pessoais obrigatórias.'
      )
    );
  }
  if (!form.correo.trim()) {
    return warn(
      L(
        'Ingresa un correo electrónico.',
        'Enter an email address.',
        'Entrez une adresse e-mail.',
        'Digite um endereço de e-mail.'
      )
    );
  }
  if (!validarCorreoEdicion(form.correo)) return warn('Revisa el correo y su dominio (gmail.com, hotmail.com, outlook.com, etc.).');
  if (!/^\d{10}$/.test(digitosCelularEdicion(form.celular))) return warn('El celular debe tener 10 dígitos nacionales, sin +52.');
  if (form.curp && (!/^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9][0-9]$/.test(form.curp))) return warn('Revisa la CURP: debe contener 18 caracteres.');
  if (needsPassword.value && (form.password || form.confirmPassword)) {
    if (form.password !== form.confirmPassword) {
      return warn(
        L(
          'Las contraseñas no coinciden.',
          'Passwords do not match.',
          'Les mots de passe ne correspondent pas.',
          'As senhas não coincidem.'
        )
      );
    }
  }
  if (isTrainer.value && !form.especialidad.trim()) {
    return warn(
      L(
        'Ingresa la especialidad del entrenador.',
        'Enter the trainer specialty.',
        'Entrez la spécialité de l’entraîneur.',
        'Digite a especialidade do treinador.'
      )
    );
  }
  if (!isOwner.value && form.sedes.length === 0) {
    return warn(
      L(
        isReception.value ? 'Selecciona la sede de recepción.' : 'Selecciona al menos una sede.',
        isReception.value ? 'Select the reception location.' : 'Select at least one location.',
        isReception.value ? 'Sélectionnez le site de la réception.' : 'Sélectionnez au moins un site.',
        isReception.value ? 'Selecione a unidade da recepção.' : 'Selecione pelo menos uma unidade.'
      )
    );
  }
  if (showTimes.value && (!form.entrada || !form.salida)) {
    return warn(
      L(
        'Ingresa la hora de entrada y de salida.',
        'Enter the entry and exit time.',
        'Entrez l’heure d’entrée et de sortie.',
        'Informe o horário de entrada e de saída.'
      )
    );
  }
  return true;
};

const saveChanges = async () => {
  if (!loaded.value || saving.value || !validateForm()) return;
  if (avatarFile.value && !isValidImage(avatarFile.value)) { notifyInvalidImage(); return; }
  saving.value = true;
  try {
    const fd = new FormData();
    const values = {
      rol: form.rol,
      correo: correoNormalEdicion(form.correo),
      curp: form.curp.trim().toUpperCase(),
      nombres: nombreTituloEdicion(form.nombres.trim()),
      apellidoPaterno: nombreTituloEdicion(form.apellidoPaterno.trim()),
      apellidoMaterno: nombreTituloEdicion(form.apellidoMaterno.trim()),
      fechaNacimiento: form.fechaNacimiento,
      celular: digitosCelularEdicion(form.celular),
      especialidad: form.especialidad.trim(),
      facebook: form.facebook.trim(),
      instagram: form.instagram.trim(),
      tiktok: form.tiktok.trim(),
      otrasApp: form.otrasApp.trim()
    };
    if (showTimes.value) values.horario = JSON.stringify({ entrada: form.entrada, salida: form.salida });
    if (form.password) values.password = form.password;
    for (const [key, value] of Object.entries(values)) fd.append(key, value ?? '');
    const selected = isOwner.value ? ALL_SEDES.value : form.sedes;
    selected.forEach(id => fd.append('sedes[]', String(id)));
    if (avatarFile.value) fd.append('foto', avatarFile.value);
    await request(`/api/personal/${currentStaffId.value}`, { method: 'POST', body: fd });
    await loadUser(currentStaffId.value);
    await fetchStaffSearch();
    toastRef.value?.notify('Cambios guardados correctamente.', 'success');
  } catch (error) {
    toastRef.value?.notify(textoSeguro(error, 'No se pudieron guardar los cambios.'), 'error');
  } finally {
    saving.value = false;
  }
};

watch(
  () => route.params.id,
  (id) => {
    if (id === undefined || id === null || id === '') {
      currentStaffId.value = null;
      return;
    }
    void loadUser(id);
  },
  { immediate: true }
);

onMounted(async () => {
  try { await Promise.all([fetchSedes(), fetchStaffSearch()]); }
  catch (error) { toastRef.value?.notify(textoSeguro(error), 'error'); }
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('sahwa:branch-changed', fetchStaffSearch);
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('sahwa:branch-changed', fetchStaffSearch);
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('keydown', handleKeydown);
  if (avatarSrc.value && avatarSrc.value.startsWith('blob:')) {
    URL.revokeObjectURL(avatarSrc.value);
  }
});

// Fecha de nacimiento derivada de la CURP (misma regla que el Registro Público)
const fechaDesdeCurpBloqueada = vincularFechaConCurp(() => form.curp, () => form.fechaNacimiento, (v) => { form.fechaNacimiento = v; });
</script>

<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="main-content">
      <FfEncabezado
        icono="personal"
        :ruta="txt('Usuarios / Personal', 'Users / Staff')"
        :titulo="txt('Ficha del', 'Staff')"
        :acento="txt('personal', 'profile')"
        :detalle="txt('Datos, permisos, sedes y horario de cada integrante.', 'Details, permissions, branches and schedule of each member.')"
      >
        <template #buscar>
            <div id="tutor-0" class="input-group search-small">
              <label for="staff-search">{{ t('searchStaffLabel') }}</label>
              <div class="search-input-wrapper">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  id="staff-search"
                  v-model="searchQuery"
                  type="text"
                  autocomplete="off"
                  :placeholder="t('searchPlaceholder')"
                  @focus="showSuggestions = true"
                  @input="showSuggestions = true"
                  @keyup.enter="handleSearch"
                />
              </div>
              <div v-if="showSuggestions && searchQuery.trim()" class="client-suggestions" role="listbox">
                <button v-for="u in suggestions" :key="u.ID_Personal" type="button" class="client-suggestion" role="option" @click="chooseStaff(u)">
                  <span class="suggestion-avatar">{{ String(u.Nombre || '?').charAt(0).toUpperCase() }}</span>
                  <span class="suggestion-info">
                    <strong>{{ [u.Nombre, u.Apellido_P, u.Apellido_M].filter(Boolean).join(' ') }}</strong>
                    <small>{{ u.Correo_Electronico || u.Celular || $tx('Personal registrado', 'Registered staff') }}</small>
                  </span>
                  <span class="suggestion-id">#{{ u.ID_Personal }}</span>
                </button>
                <p v-if="!suggestions.length" class="suggestion-empty">{{ $tx('No se encontró personal en esta sucursal.', 'No staff found in this branch.') }}</p>
              </div>
            </div>
        </template>
      </FfEncabezado>

      <div v-if="loadingProfile" class="login-card">{{ $tx('Cargando información del personal...', 'Loading staff information...') }}</div>

      <section v-if="!loaded" class="login-card empty-staff">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
        <h3>{{ L('Selecciona a un miembro del personal', 'Select a staff member', 'Sélectionnez un membre du personnel', 'Selecione um funcionário') }}</h3>
        <p>{{ L('Elige a alguien desde la tabla de personal o búscalo por nombre, correo o ID.', 'Pick someone from the staff table or search by name, email or ID.', 'Choisissez quelqu’un dans le tableau ou cherchez par nom, e-mail ou ID.', 'Escolha alguém na tabela ou busque por nome, e-mail ou ID.') }}</p>
      </section>

      <div v-else class="profile-card">
        <aside id="tutor-1" class="profile-section">
          <div id="tutor-2" class="avatar-wrapper">
            <button type="button" class="avatar-circle" :aria-label="txt('Cambiar foto', 'Change photo')" @click="openPhotoOptions">
              <img v-if="avatarSrc" :src="avatarSrc" :alt="t('avatarAlt')" class="user-avatar-img" />
              <span v-else class="avatar-initials">{{ initials }}</span>
              <span class="avatar-overlay">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                {{ txt('Cambiar foto', 'Change photo') }}
              </span>
            </button>
            <button id="tutor-3" type="button" class="avatar-action btn-camera" :title="t('changePhotoTitle')" :aria-label="t('changePhotoTitle')" @click="openPhotoOptions">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>
          </div>
          <h2 class="main-title">{{ form.nombres || '—' }} <span>{{ form.apellidoPaterno || '—' }}</span></h2>
          <span class="status-badge"><i></i>{{ t('statusActive') }}</span>
          <p class="photo-hint">{{ txt('Toma una foto o selecciónala desde la galería.', 'Take a photo or choose one from the gallery.') }}</p>
          <dl class="profile-meta">
            <div id="tutor-4"><dt>ID</dt><dd>{{ staffCode }}</dd></div>
            <div><dt>{{ txt('Rol', 'Role') }}</dt><dd>{{ roleLabel }}</dd></div>
            <div><dt>{{ txt('Sedes', 'Locations') }}</dt><dd>{{ isOwner ? L('Todas', 'All', 'Tous', 'Todas') : form.sedes.length }}</dd></div>
            <div v-if="showScheduleCard"><dt>{{ t('workScheduleTitle') }}</dt><dd>{{ showTimes && form.entrada && form.salida ? `${form.entrada} – ${form.salida}` : '—' }}</dd></div>
          </dl>
          <div id="tutor-5" class="profile-status-info">
            <span class="status-dot"></span>
            <div>
              <strong>{{ txt('Empleado activo', 'Active employee') }}</strong>
              <small>{{ txt('Registro habilitado en el sistema', 'Record enabled in the system') }}</small>
            </div>
          </div>
        </aside>

        <div class="forms-wrapper">
          <section id="tutor-6" class="login-card">
            <div class="card-header-flex">
              <div class="card-title-group">
                <span class="card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <div>
                  <h3 class="section-title">{{ t('personalDataTitle') }}</h3>
                  <p>{{ txt('Información personal e identificación del empleado registrado en el sistema', 'Personal and identification information of the registered employee') }}</p>
                </div>
              </div>
            </div>
            <div class="form-grid-3">
              <div class="input-group">
                <label for="p-curp">CURP</label>
                <input id="p-curp" v-model="form.curp" @input="form.curp = String($event.target.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 18)" type="text" maxlength="18" placeholder="ABCD010101HDFXXX00" />
              </div>
              <div class="input-group">
                <label for="p-nombres">{{ t('namesLabel') }} <span class="required">*</span></label>
                <input id="p-nombres" v-model="form.nombres" v-bind="v.bind('nombres')" @input="form.nombres = nombreTituloEdicion($event.target.value)" type="text" autocomplete="given-name" placeholder="Carlos Luis" />
                <small v-if="v.error('nombres')" class="lv-msg">{{ v.error('nombres') }}</small>
              </div>
              <div class="input-group">
                <label for="p-paterno">{{ t('lastNamePaternalLabel') }} <span class="required">*</span></label>
                <input id="p-paterno" v-model="form.apellidoPaterno" v-bind="v.bind('apellidoPaterno')" @input="form.apellidoPaterno = nombreTituloEdicion($event.target.value)" type="text" autocomplete="family-name" placeholder="Ramírez" />
                <small v-if="v.error('apellidoPaterno')" class="lv-msg">{{ v.error('apellidoPaterno') }}</small>
              </div>
              <div class="input-group">
                <label for="p-materno">{{ t('lastNameMaternalLabel') }}</label>
                <input id="p-materno" v-model="form.apellidoMaterno" @input="form.apellidoMaterno = nombreTituloEdicion($event.target.value)" type="text" placeholder="García" />
              </div>
              <div class="input-group">
                <label for="p-fecha">{{ t('birthDateLabel') }}</label>
                <input id="p-fecha" v-model="form.fechaNacimiento" type="date" :readonly="fechaDesdeCurpBloqueada" :aria-readonly="fechaDesdeCurpBloqueada" :title="fechaDesdeCurpBloqueada ? 'Calculada automáticamente desde la CURP' : ''" />
                <small v-if="fechaDesdeCurpBloqueada" style="display:block;margin-top:4px;font-size:0.6875rem;opacity:.75">{{ $tx('Calculada automáticamente desde la CURP', 'Automatically calculated from the CURP') }}</small>
              </div>
              <div class="input-group">
                <label for="p-celular">{{ t('phoneLabel') }}</label>
                <div class="input-with-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8.01 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <input id="p-celular" :value="form.celular" v-bind="v.bind('celular')" @input="inputCelularEdicion($event, form)" @paste="pasteCelularEdicion" type="tel" autocomplete="tel-national" placeholder="481 111 1231" inputmode="tel" maxlength="12" />
                </div>
                <small v-if="v.error('celular')" class="lv-msg">{{ v.error('celular') }}</small>
              </div>
            </div>
          </section>

          <section v-if="isTrainer" id="tutor-7" class="login-card">
            <div class="card-header-flex">
              <div class="card-title-group">
                <span class="card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                  </svg>
                </span>
                <div>
                  <h3 class="section-title">{{ L('Redes sociales', 'Social networks', 'Réseaux sociaux', 'Redes sociais') }}</h3>
                  <p>{{ txt('Información profesional y redes sociales del entrenador', 'Trainer professional information and social media') }}</p>
                </div>
              </div>
              <span class="card-badge">{{ L('Opcional', 'Optional', 'Facultatif', 'Opcional') }}</span>
            </div>
            <div class="form-grid-2">
              <div class="input-group">
                <label for="p-facebook">Facebook</label>
                <div class="social-input"><span>f</span><input id="p-facebook" v-model="form.facebook" type="text" :placeholder="$tx('@usuario', '@username')" /></div>
              </div>
              <div class="input-group">
                <label for="p-instagram">Instagram</label>
                <div class="social-input"><span>◎</span><input id="p-instagram" v-model="form.instagram" type="text" :placeholder="$tx('@usuario', '@username')" /></div>
              </div>
              <div class="input-group">
                <label for="p-tiktok">TikTok</label>
                <div class="social-input"><span>♪</span><input id="p-tiktok" v-model="form.tiktok" type="text" :placeholder="$tx('@usuario', '@username')" /></div>
              </div>
              <div class="input-group">
                <label for="p-otras">{{ t('otherAppsLabel') }}</label>
                <input id="p-otras" v-model="form.otrasApp" type="text" :placeholder="txt('LinkedIn, sitio web, otras redes...', 'LinkedIn, website, other social networks...')" />
              </div>
            </div>
          </section>

          <div class="lower-grid" :class="{ single: !showScheduleCard }">
            <section id="tutor-8" class="login-card">
              <div class="card-header-flex">
                <div class="card-title-group">
                  <span class="card-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <div>
                    <h3 class="section-title">{{ t('credentialsTitle') }}</h3>
                    <p>{{ txt('Rol, cuenta de acceso, contraseña y sedes autorizadas', 'Role, login account, password and authorized locations') }}</p>
                  </div>
                </div>
              </div>
              <div class="form-grid-2">
                <div class="input-group">
                  <label>{{ t('systemRoleLabel') }}</label>
                  <div class="readonly-field">
                    <span class="role-chip">{{ roleLabel }}</span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </div>
                </div>
                <div class="input-group">
                  <label for="p-correo">{{ t('emailLabel') }} <span class="required">*</span></label>
                  <div class="input-with-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                      <polyline points="22,6 12,13 2,6" />
                    </svg>
                    <input id="p-correo" v-model="form.correo" v-bind="v.bind('correo')" @blur="form.correo = correoNormalEdicion(form.correo)" type="email" inputmode="email" autocapitalize="off" spellcheck="false" autocomplete="email" placeholder="personal@gimnasio.com" />
                  </div>
                  <small v-if="v.error('correo')" class="lv-msg">{{ v.error('correo') }}</small>
                </div>
                <template v-if="needsPassword">
                  <div class="input-group">
                    <label for="p-password">{{ L('Nueva contraseña', 'New password', 'Nouveau mot de passe', 'Nova senha') }}</label>
                    <input id="p-password" v-model="form.password" v-bind="v.bind('password')" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres" />
                    <small v-if="v.error('password')" class="lv-msg">{{ v.error('password') }}</small>
                    <PasswordRules :password="form.password" :confirm="form.confirmPassword" :lang="currentLang" optional />
                  </div>
                  <div class="input-group">
                    <label for="p-confirm">{{ L('Confirmar contraseña', 'Confirm password', 'Confirmer le mot de passe', 'Confirmar senha') }}</label>
                    <input id="p-confirm" v-model="form.confirmPassword" v-bind="v.bind('confirmPassword')" type="password" autocomplete="new-password" placeholder="Repite la contraseña" />
                    <small v-if="v.error('confirmPassword')" class="lv-msg">{{ v.error('confirmPassword') }}</small>
                  </div>
                  <p class="field-hint span-full">{{ L('Déjalo en blanco para conservar la contraseña actual.', 'Leave blank to keep the current password.', 'Laissez vide pour conserver le mot de passe actuel.', 'Deixe em branco para manter a senha atual.') }}</p>
                </template>
                <div v-if="isTrainer" class="input-group span-full">
                  <label for="p-especialidad">{{ t('specialtyLabel') }} <span class="required">*</span></label>
                  <input id="p-especialidad" v-model="form.especialidad" type="text" :placeholder="txt('Musculación', 'Strength training')" />
                </div>
                <div class="input-group span-full">
                  <label>{{ t('locationLabel') }} <span v-if="!isOwner" class="required">*</span></label>
                  <div v-if="isOwner" class="sedes-static">
                    <span class="sedes-static-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                    <span class="sedes-static-text">
                      <strong>{{ L('Todas las sucursales', 'All locations', 'Tous les sites', 'Todas as unidades') }}</strong>
                      <small>{{ listaSedes.length }} {{ L('sedes, incluidas las futuras', 'locations, including future ones', 'sites, y compris les futurs', 'unidades, incluindo as futuras') }}</small>
                    </span>
                  </div>
                  <div v-else ref="dropdownRef" class="custom-multiselect">
                    <button type="button" class="select-box-trigger" :class="{ open: isDropdownOpen }" :aria-expanded="isDropdownOpen" aria-haspopup="listbox" @click.stop="toggleDropdown">
                      <span :class="{ 'placeholder-text': form.sedes.length === 0 }">{{ getSedesDisplayText() }}</span>
                      <svg class="dropdown-arrow" :class="{ rotate: isDropdownOpen }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>
                    <transition name="dropdown">
                      <div v-if="isDropdownOpen" class="dropdown-options-list" @click.stop>
                        <button v-if="multiSedes" type="button" class="dropdown-option-item select-all" :class="{ selected: allSedesSelected }" @click="toggleAllSedes">
                          <span class="option-checkbox">
                            <svg v-if="allSedesSelected" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12" /></svg>
                          </span>
                          <span>{{ L('Todas las sedes', 'All locations', 'Tous les sites', 'Todas as unidades') }}</span>
                        </button>
                        <button v-for="sede in listaSedes" :key="sede.id" type="button" class="dropdown-option-item" :class="{ selected: form.sedes.includes(sede.id) }" @click="toggleSede(sede.id)">
                          <span class="option-checkbox" :class="{ radio: isReception }">
                            <svg v-if="form.sedes.includes(sede.id) && !isReception" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12" /></svg>
                            <span v-else-if="form.sedes.includes(sede.id) && isReception" class="radio-dot"></span>
                          </span>
                          <span>{{ sede.nombre }}</span>
                        </button>
                      </div>
                    </transition>
                  </div>
                  <p v-if="sedesHint" class="field-hint">{{ sedesHint }}</p>
                </div>
              </div>
            </section>

            <section v-if="showScheduleCard" id="tutor-9" class="login-card">
              <div class="card-header-flex">
                <div class="card-title-group">
                  <span class="card-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <circle cx="12" cy="12" r="9" />
                      <polyline points="12 7 12 12 15 14" />
                    </svg>
                  </span>
                  <div>
                    <h3 class="section-title">{{ t('workScheduleTitle') }}</h3>
                    <p>{{ txt('Horario de entrada y salida asignado al empleado', 'Employee assigned check-in and check-out schedule') }}</p>
                  </div>
                </div>
                <span class="card-badge" :class="{ 'required-badge': scheduleMode === 'required' }">
                  {{ scheduleMode === 'required' ? L('Obligatorio', 'Required', 'Obligatoire', 'Obrigatório') : L('Opcional', 'Optional', 'Facultatif', 'Opcional') }}
                </span>
              </div>
              <label v-if="scheduleMode === 'optional'" class="switch-row">
                <span class="switch-toggle">
                  <input v-model="form.tieneHorario" type="checkbox" />
                  <span class="slider-round"></span>
                </span>
                <span class="switch-copy">
                  <strong>{{ L('Asignar horario de trabajo', 'Assign work schedule', 'Attribuer un horaire de travail', 'Atribuir horário de trabalho') }}</strong>
                  <small>{{ L('Actívalo solo si este entrenador tiene un horario fijo.', 'Turn it on only if this trainer has a fixed schedule.', 'Activez-le uniquement si cet entraîneur a un horaire fixe.', 'Ative apenas se este treinador tiver horário fixo.') }}</small>
                </span>
              </label>
              <div v-if="showTimes" class="form-grid-2" :class="{ 'with-gap': scheduleMode === 'optional' }">
                <div class="input-group">
                  <label for="p-entrada">{{ t('entryTimeLabel') }} <span v-if="scheduleMode === 'required'" class="required">*</span></label>
                  <input id="p-entrada" v-model="form.entrada" type="time" />
                </div>
                <div class="input-group">
                  <label for="p-salida">{{ t('exitTimeLabel') }} <span v-if="scheduleMode === 'required'" class="required">*</span></label>
                  <input id="p-salida" v-model="form.salida" type="time" />
                </div>
              </div>
              <p v-if="showTimes" class="schedule-help">{{ txt('Define la hora de entrada y salida del personal.', 'Set the staff check-in and check-out times.') }}</p>
              <div v-if="showTimes && form.entrada && form.salida" class="schedule-summary">
                <span>{{ txt('Jornada configurada', 'Schedule configured') }}</span>
                <strong>{{ form.entrada }} — {{ form.salida }}</strong>
              </div>
            </section>
          </div>

          <footer class="action-footer">
            <span class="required-hint"><span class="required">*</span> {{ L('Campos obligatorios', 'Required fields', 'Champs obligatoires', 'Campos obrigatórios') }}</span>
            <button id="tutor-10" type="button" class="btn-primary" :disabled="saving || loadingProfile" @click="saveChanges">
              <span v-if="saving" class="btn-spinner"></span>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              {{ saving ? L('Procesando cambios...', 'Processing changes...', 'Traitement en cours...', 'Processando alterações...') : t('saveChangesBtn') }}
            </button>
          </footer>
        </div>
      </div>
    </main>

    <GymPhotoCapture
      v-model:open="showPhotoOptions"
      :lang="currentLang"
      :eyebrow="txt('Fotografía', 'Photo')"
      :title="txt('Agregar fotografía', 'Add photo')"
      :subtitle="txt('Selecciona cómo quieres agregar la imagen.', 'Choose how you want to add the image.')"
      :camera-title="txt('Tomar fotografía', 'Take photo')"
      file-prefix="personal"
      :max-bytes="4 * 1024 * 1024"
      @picked="onPhotoPicked"
      @notify="(message, type) => toastRef?.notify(message, type)"
    />

  </component>
</template>

<style scoped src="./edit-base.css"></style>

<style scoped>

.page-header p { max-width: 600px; margin: 8px 0 0; color: var(--muted); font-size: 0.8rem; line-height: 1.55; }
.required { color: color-mix(in srgb, var(--ui-danger) 85%, #000); }
.input-group input[type='date'], .input-group input[type='time'] { color-scheme: dark; }
.input-group input[type='date']::-webkit-calendar-picker-indicator, .input-group input[type='time']::-webkit-calendar-picker-indicator { cursor: pointer; opacity: 0.7; }
.field-hint { margin: 0; color: var(--muted); font-size: 0.68rem; line-height: 1.45; }
.search-input-wrapper, .input-with-icon, .social-input { position: relative; display: flex; align-items: center; }
.search-input-wrapper input, .input-with-icon input { padding-left: 38px; }
.social-input > span { position: absolute; z-index: 2; left: 13px; width: 18px; color: var(--accent); font-size: 0.84rem; font-weight: 700; text-align: center; pointer-events: none; }
.social-input input { padding-left: 40px; }
.readonly-field { min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 10px; box-sizing: border-box; padding: 0 13px; border: 1px dashed var(--line); border-radius: 10px; background: color-mix(in srgb, var(--card) 96%, #ffffff); }
.readonly-field svg { width: 15px; height: 15px; flex-shrink: 0; color: var(--muted); opacity: 0.7; }
.role-chip { display: inline-flex; align-items: center; min-height: 25px; padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent); border-radius: 7px; background: color-mix(in srgb, var(--accent) 11%, transparent); color: var(--accent); font-size: 0.72rem; font-weight: 700; }
.empty-staff { min-height: 320px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 48px 24px; border-style: dashed; text-align: center; }
.empty-staff svg { width: 42px; height: 42px; color: var(--muted); opacity: 0.55; }
.empty-staff h3 { margin: 6px 0 0; color: var(--title); font-family: var(--ff-font-heading); font-size: 1.1rem; font-weight: 600; text-transform: uppercase; }
.empty-staff p { max-width: 380px; margin: 0; color: var(--muted); font-size: 0.78rem; line-height: 1.55; }
.user-avatar-img { display: block; width: 100%; height: 100%; object-fit: cover; }
.avatar-initials { width: 100%; height: 100%; display: grid; place-items: center; color: var(--accent); font-family: var(--ff-font-heading); font-size: 2.5rem; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.avatar-overlay svg { width: 14px; height: 14px; }

.avatar-action { position: absolute; right: -6px; bottom: 4px; width: 36px; height: 36px; display: grid; place-items: center; padding: 0; border: 3px solid var(--card); border-radius: 50%; background: var(--color-botones, var(--accent)); color: var(--color-texto-botones, #0a0a0a); cursor: pointer; transition: transform 0.18s ease, filter 0.18s ease; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.avatar-action svg { width: 16px; height: 16px; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.main-title span { display: block; color: var(--accent); }

.profile-status-info { width: 100%; margin-top: 18px; padding: 12px 14px; display: flex; align-items: center; gap: 12px; border: 1px solid color-mix(in srgb, var(--ui-success) 22%, transparent); border-radius: 12px; background: color-mix(in srgb, var(--ui-success) 7%, transparent); }
.profile-status-info > div { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.profile-status-info strong { color: var(--title); font-size: 0.78rem; font-weight: 600; }
.profile-status-info small { color: var(--muted); font-size: 0.68rem; line-height: 1.4; }
.status-dot { width: 9px; height: 9px; flex-shrink: 0; border-radius: 50%; background: var(--ui-success); box-shadow: 0 0 0 4px color-mix(in srgb, var(--ui-success) 18%, transparent), 0 0 10px var(--ui-success); }
.login-card { padding: 24px; overflow: visible; }
.card-header-flex { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.card-title-group { display: flex; align-items: center; gap: 12px; }
.card-icon { width: 34px; height: 34px; display: grid; place-items: center; flex-shrink: 0; border-radius: 10px; background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); }
.card-icon svg { width: 17px; height: 17px; }
.card-title-group p { margin: 3px 0 0; color: var(--muted); font-size: 0.7rem; }
.card-badge { display: inline-flex; align-items: center; min-height: 24px; padding: 3px 10px; border: 1px solid var(--line); border-radius: 999px; background: color-mix(in srgb, var(--text) 4%, transparent); color: var(--muted); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; white-space: nowrap; }
.card-badge.required-badge { border-color: color-mix(in srgb, var(--accent) 30%, transparent); background: color-mix(in srgb, var(--accent) 11%, transparent); color: var(--accent); }
.form-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.form-grid-2.with-gap { margin-top: 16px; }
.form-grid-3 .span-full, .form-grid-2 .span-full { grid-column: 1 / -1; }
.lower-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; align-items: start; }
.lower-grid.single { grid-template-columns: 1fr; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.btn-primary svg { width: 16px; height: 16px; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.modal-header h3 { margin: 0; color: var(--color-titulos, #ffffff); font-family: var(--ff-font-heading); font-size: 1.15rem; font-weight: 600; text-transform: uppercase; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.modal-header p { margin: 6px 0 0; color: var(--ui-muted); font-size: 0.74rem; line-height: 1.5; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.option-icon svg { width: 20px; height: 20px; }

@media (max-width: 1100px) { .lower-grid { grid-template-columns: 1fr; } }
.custom-multiselect { position: relative; width: 100%; }
.select-box-trigger { width: 100%; min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 10px; box-sizing: border-box; padding: 0 13px; border: 1px solid var(--line); border-radius: 10px; background: var(--input); color: var(--text); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500; text-align: left; cursor: pointer; transition: border-color 0.18s ease, box-shadow 0.18s ease; }
.select-box-trigger > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.select-box-trigger:hover { border-color: color-mix(in srgb, var(--text) 24%, transparent); }
.select-box-trigger.open { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.placeholder-text { color: var(--muted); font-weight: 400; }
.dropdown-arrow { width: 14px; height: 14px; flex-shrink: 0; color: var(--muted); transition: transform 0.18s ease; }
.dropdown-arrow.rotate { transform: rotate(180deg); }
.dropdown-options-list { position: absolute; z-index: 200; top: calc(100% + 6px); right: 0; left: 0; max-height: 240px; overflow-y: auto; padding: 5px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg-cards, #121416); box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45); }
.dropdown-option-item { width: 100%; min-height: 40px; display: flex; align-items: center; gap: 10px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: var(--muted); font-family: var(--ff-font-body); font-size: 0.76rem; text-align: left; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
.dropdown-option-item:hover { background: color-mix(in srgb, var(--accent) 8%, transparent); color: var(--text); }
.dropdown-option-item.selected { background: color-mix(in srgb, var(--accent) 13%, transparent); color: var(--ui-accent); }
.dropdown-option-item.select-all { margin-bottom: 4px; border-bottom: 1px solid var(--line); border-radius: 8px 8px 0 0; color: var(--text); font-weight: 600; }
.option-checkbox { width: 16px; height: 16px; display: grid; place-items: center; flex-shrink: 0; border: 1px solid color-mix(in srgb, var(--text) 25%, transparent); border-radius: 4px; }
.option-checkbox.radio { border-radius: 50%; }
.radio-dot { width: 7px; height: 7px; display: block; border-radius: 50%; background: #ffffff; }
.dropdown-option-item.selected .option-checkbox { border-color: var(--accent); background: var(--accent); color: var(--bg-cards, #151515); }
.option-checkbox svg { width: 10px; height: 10px; }
.dropdown-enter-active, .dropdown-leave-active { transition: opacity 0.14s ease, transform 0.14s ease; transform-origin: top; }
.dropdown-enter-from, .dropdown-leave-to { opacity: 0; transform: translateY(-4px) scale(0.985); }
.sedes-static { min-height: 56px; display: flex; align-items: center; gap: 12px; padding: 10px 13px; border: 1px solid color-mix(in srgb, var(--accent) 28%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--accent) 7%, transparent); }
.sedes-static-icon { width: 34px; height: 34px; display: grid; place-items: center; flex-shrink: 0; border-radius: 9px; background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); }
.sedes-static-icon svg { width: 16px; height: 16px; }
.sedes-static-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.sedes-static-text strong { color: var(--title); font-size: 0.8rem; font-weight: 600; }
.sedes-static-text small { color: var(--muted); font-size: 0.68rem; }
.switch-row { display: flex; align-items: center; gap: 14px; padding: 13px 14px; border: 1px solid var(--line); border-radius: 12px; background: color-mix(in srgb, var(--text) 2.5%, transparent); cursor: pointer; transition: border-color 0.18s ease; }
.switch-row:hover { border-color: color-mix(in srgb, var(--text) 24%, transparent); }
.switch-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.switch-copy strong { color: var(--title); font-size: 0.8rem; font-weight: 600; }
.switch-copy small { color: var(--muted); font-size: 0.68rem; line-height: 1.4; }
.switch-toggle { position: relative; display: inline-block; width: 40px; height: 22px; flex-shrink: 0; }
.switch-toggle input { position: absolute; width: 0; height: 0; opacity: 0; }
.slider-round { position: absolute; inset: 0; border-radius: 22px; background: var(--ui-surface); transition: background 0.2s ease; }
.slider-round::before { content: ''; position: absolute; bottom: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #ffffff; transition: transform 0.2s ease; }
.switch-toggle input:checked + .slider-round { background: var(--accent); }
.switch-toggle input:checked + .slider-round::before { transform: translateX(18px); }
.switch-toggle input:focus-visible + .slider-round { box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent); }
.schedule-help { margin: 14px 0 0; color: var(--muted); font-size: 0.72rem; line-height: 1.5; }
.schedule-summary { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 14px; padding: 11px 13px; border: 1px solid color-mix(in srgb, var(--ui-success) 20%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--ui-success) 7%, transparent); color: var(--ui-success); font-size: 0.72rem; }
.schedule-summary strong { font-size: 0.78rem; }
.action-footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.required-hint { color: var(--muted); font-size: 0.7rem; }
.avatar-circle:focus-visible,
.avatar-action:focus-visible,
.btn-primary:focus-visible,
.select-box-trigger:focus-visible,
.dropdown-option-item:focus-visible { outline: 2px solid var(--color-highlight, #d4d4d4); outline-offset: 2px; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
@media (max-width: 1100px) { .lower-grid { grid-template-columns: 1fr; } }

@media (max-width: 600px) { .main-content { padding: 16px 12px 32px; } .page-header { margin-bottom: 18px; } .page-header h1 { font-size: 1.45rem; } .profile-section { padding: 22px 16px 16px; } .login-card { padding: 18px 16px; } .card-header-flex { align-items: flex-start; } .form-grid-3, .form-grid-2 { grid-template-columns: 1fr; } .form-grid-3 .span-full, .form-grid-2 .span-full { grid-column: auto; } .action-footer { align-items: stretch; flex-direction: column-reverse; } .btn-primary { width: 100%; } .dropdown-options-list { max-height: 200px; } }
@media (max-width: 380px) { .main-content { padding-right: 8px; padding-left: 8px; } }

/* Ficha: el mismo formulario claro del registro. */
.login-card.login-card { box-shadow: none; }
.card-header-flex.card-header-flex { margin-bottom: 16px; padding-bottom: 0; border-bottom: 0; }
.card-header-flex .card-icon { display: none; }
.card-header-flex .section-title { font-size: 1.25rem; letter-spacing: 0; text-transform: none; }
.card-header-flex .card-subtitle { font-size: .88rem; }
@media (max-width: 640px) {
  .form-grid-3.form-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .form-grid-3.form-grid-3 > * { grid-column: 1 / -1; }
  .form-grid-3.form-grid-3 > :nth-child(3), .form-grid-3.form-grid-3 > :nth-child(4) { grid-column: auto; }
  .measurement-grid.measurement-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>