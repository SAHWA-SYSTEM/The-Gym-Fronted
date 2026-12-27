<script setup>
import { traducir } from '@/i18n/traducir';
import FfButton from '@/components/ui/FfButton.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { reactive, ref, computed, nextTick, onMounted, onUnmounted, watch, defineAsyncComponent } from 'vue';
import { vincularFechaConCurp } from '@/utils/curp';
import { useRouter, useRoute } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import GymPhotoCapture from '@/components/GYM/Media/GymPhotoCapture.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};

const router = useRouter();
const route = useRoute();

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

const clienteId = ref(null);
const clienteSedeId = ref(null);
const clientesBusqueda = ref([]);
const showSuggestions = ref(false);
const loadingProfile = ref(false);
const saving = ref(false);

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const sedeId = () => {
  const keys = ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id'];
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of keys) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      let value = raw;
      try {
        const obj = JSON.parse(raw);
        value = typeof obj === 'object' ? (obj?.ID_Sede ?? obj?.sede_id ?? obj?.id ?? obj?.value) : obj;
      } catch {}
      const id = Number(value);
      if (Number.isInteger(id) && id > 0) return id;
    }
  }
  return 0;
};

const token = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const t = storage.getItem(key);
      if (t) return t.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const v = JSON.parse(storage.getItem(key) || 'null');
        if (v?.token || v?.access_token || v?.accessToken) return v.token || v.access_token || v.accessToken;
      } catch {}
    }
  }
  return '';
};

const request = async (path, options = {}) => {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token()}`, ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const errors = data?.errors ? Object.values(data.errors).flat().join(' ') : '';
    throw new Error(
      response.status === 403
        ? 'No tienes autorización para modificar clientes de esta sucursal. Verifica que la sede seleccionada pertenezca a tu gimnasio.'
        : errors || data?.message || `Error HTTP ${response.status}`
    );
  }
  return data;
};

const toastRef = ref(null);
const searchQuery = ref('');

const t = (key) => {
  const langTable = traducciones[currentLang.value] || traducciones.es;
  return langTable?.[key] || traducciones.es?.[key] || key;
};
const txt = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);

const handleLangChange = (event) => {
  const nuevo = event?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};

const form = reactive({
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  curp: '',
  fechaNacimiento: '',
  celular: '',
  correo: '',
  peso: '',
  altura: '',
  sede: '',
  status: ''
});

const suggestions = computed(() => {
  const q = searchQuery.value.trim().toLocaleLowerCase();
  if (!q) return [];
  return clientesBusqueda.value
    .filter(c => [c.Nombre, c.Apellido_P, c.Apellido_M, c.Celular, c.Correo_Electronico, c.ID_Cliente]
      .some(v => String(v ?? '').toLocaleLowerCase().includes(q)))
    .slice(0, 8);
});

const loadSearch = async () => {
  if (!sedeId()) { clientesBusqueda.value = []; return; }
  try {
    const data = await request(`/api/gym/clientes?sede_id=${sedeId()}`);
    clientesBusqueda.value = Array.isArray(data) ? data : (data?.data || []);
  } catch (e) { console.error(e); }
};

const loadClient = async (id) => {
  if (!id || !sedeId()) {
    toastRef.value?.notify('Selecciona una sucursal para consultar el cliente.', 'warning');
    return;
  }
  loadingProfile.value = true;
  try {
    const c = await request(`/api/gym/clientes/${id}?sede_id=${sedeId()}`);
    clienteId.value = Number(c.ID_Cliente);
    clienteSedeId.value = Number(c.ID_Sede);
    Object.assign(form, {
      nombres: c.Nombre || '',
      apellidoPaterno: c.Apellido_P || '',
      apellidoMaterno: c.Apellido_M || '',
      curp: String(c.Curp ?? c.curp ?? '').toUpperCase(),
      fechaNacimiento: String(c.Fecha_Nacimiento || '').slice(0, 10),
      celular: formatoCelularEdicion(c.Celular || ''),
      correo: correoNormalEdicion(c.Correo_Electronico || ''),
      peso: c.Peso ?? '',
      altura: c.Altura ?? '',
      sede: c.Nombre_Sede || clientesBusqueda.value.find(x => Number(x.ID_Sede) === Number(c.ID_Sede))?.Nombre_Sede || 'Sucursal sin nombre',
      status: c.Estatus || 'Pendiente'
    });
    if (avatarSrc.value?.startsWith('blob:')) URL.revokeObjectURL(avatarSrc.value);
    avatarSrc.value = c.foto_url || '';
    avatarFile.value = null;
    searchQuery.value = '';
    showSuggestions.value = false;
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    loadingProfile.value = false;
  }
};

const TONO_ESTADO = { Pendiente: 'var(--ff-tono-naranja)', Inactivo: 'var(--ui-danger)', 'Próximo a vencer': 'var(--ui-warning)', 'En tolerancia': 'var(--ff-tono-rosa)', Congelado: 'var(--ui-info)' };

const chooseClient = async (c) => {
  showSuggestions.value = false;
  searchQuery.value = '';
  const id = String(c.ID_Cliente);
  if (String(route.params.id) === id) await loadClient(id);
  else await router.push(`/${roleKey.value}/editar-usuario/${id}`);
};

const handleSearch = () => {
  if (suggestions.value.length === 1) chooseClient(suggestions.value[0]);
  else showSuggestions.value = true;
};

const goToStatistics = () => {
  if (!clienteId.value) return;
  router.push({
    path: `/${roleKey.value}/statistics/${clienteId.value}`,
    query: { sede_id: clienteSedeId.value || sedeId() }
  });
};

/* ============================ FOTO / GALERÍA ============================ */
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const isValidImage = (file) => !!file && ALLOWED_IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_SIZE;
const notifyInvalidImage = () =>
  toastRef.value?.notify(
    txt('Selecciona una imagen de máximo 4 MB.', 'Select an image of up to 4 MB.'),
    'warning'
  );

const avatarFile = ref(null);
const avatarSrc = ref('');
const showPhotoOptions = ref(false);
const openPhotoOptions = () => { if (clienteId.value) showPhotoOptions.value = true; };
const setAvatarFile = (file) => {
  if (!file) return;
  if (avatarSrc.value && avatarSrc.value.startsWith('blob:')) URL.revokeObjectURL(avatarSrc.value);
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
const medidaEdicion = (value, decimales = false) => {
  const t = String(value ?? '').replace(',', '.').replace(/[^0-9.]/g, '');
  const partes = t.split('.');
  const entero = partes[0].slice(0, 3);
  return decimales && partes.length > 1 ? entero + '.' + (partes[1] ?? '').slice(0, 1) : entero;
};
const medidaValidaEdicion = (value, tipo) => {
  if (value === '' || value === null || value === undefined) return true;
  const txt = String(value);
  if (!/^(?:\d{1,3})(?:\.\d)?$/.test(txt)) return false;
  const n = Number(txt);
  return n > 0 && n <= (tipo === 'altura' ? 300 : 999.9);
};

/* ============================ GUARDAR ============================ */
const normalizarCurp = (value) => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 18);
const curpEstructura = /^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9][0-9]$/;
const curpValida = (value) => {
  const c = normalizarCurp(value);
  if (!curpEstructura.test(c)) return false;
  const yy = Number(c.slice(4, 6));
  const mm = Number(c.slice(6, 8));
  const dd = Number(c.slice(8, 10));
  const year = (/[0-9]/.test(c[16]) ? 1900 : 2000) + yy;
  const fecha = new Date(Date.UTC(year, mm - 1, dd));
  return fecha.getUTCFullYear() === year && fecha.getUTCMonth() === mm - 1 && fecha.getUTCDate() === dd;
};

watch(() => form.curp, (v) => {
  const limpio = normalizarCurp(v);
  if (v !== limpio) form.curp = limpio;
});

const saveChanges = async () => {
  if (saving.value) return;
  if (!clienteId.value) return toastRef.value?.notify('Selecciona un cliente primero.', 'warning');
  if (!form.nombres.trim() || !form.apellidoPaterno.trim()) return toastRef.value?.notify('Nombre y apellido paterno son obligatorios.', 'warning');
  if (!curpValida(form.curp)) return toastRef.value?.notify('La CURP debe tener 18 caracteres y fecha válida.', 'warning');
  if (form.celular && !/^\d{10}$/.test(digitosCelularEdicion(form.celular))) return toastRef.value?.notify('El celular debe tener 10 dígitos, sin +52.', 'warning');
  if (!validarCorreoEdicion(form.correo)) return toastRef.value?.notify('Corrige el correo electrónico y su dominio (gmail.com, hotmail.com, outlook.com, etc.).', 'warning');
  if (!medidaValidaEdicion(form.peso, 'peso') || !medidaValidaEdicion(form.altura, 'altura')) return toastRef.value?.notify('Peso: máximo 3 enteros y 1 decimal (999.9 kg). Altura: máximo 3 dígitos (300 cm).', 'warning');
  if (avatarFile.value && !isValidImage(avatarFile.value)) {
    notifyInvalidImage();
    return;
  }
  saving.value = true;
  try {
    const fd = new FormData();
    const values = {
      sede_id: clienteSedeId.value || sedeId(),
      nombres: nombreTituloEdicion(form.nombres.trim()),
      apellidoP: nombreTituloEdicion(form.apellidoPaterno.trim()),
      apellidoM: nombreTituloEdicion(form.apellidoMaterno.trim()),
      curp: normalizarCurp(form.curp),
      fechaNacimiento: form.fechaNacimiento,
      celular: digitosCelularEdicion(form.celular),
      email: correoNormalEdicion(form.correo),
      peso: form.peso,
      altura: form.altura
    };
    Object.entries(values).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) fd.append(k, String(v));
    });
    if (avatarFile.value) fd.append('foto', avatarFile.value);
    await request(`/api/gym/clientes/${clienteId.value}`, { method: 'POST', body: fd });
    await loadClient(clienteId.value);
    await loadSearch();
    toastRef.value?.notify('Cambios guardados correctamente', 'success');
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    saving.value = false;
  }
};

watch(() => route.params.id, id => { if (id) void loadClient(id); });

const handleBranchChange = () => {
  clienteId.value = null;
  clienteSedeId.value = null;
  clientesBusqueda.value = [];
  Object.keys(form).forEach(k => { form[k] = ''; });
  if (avatarSrc.value?.startsWith('blob:')) URL.revokeObjectURL(avatarSrc.value);
  avatarSrc.value = '';
  avatarFile.value = null;
  void loadSearch();
  if (route.params.id) void loadClient(route.params.id);
};

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('sahwa:branch-changed', handleBranchChange);
  void loadSearch();
  if (route.params.id) void loadClient(route.params.id);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('sahwa:branch-changed', handleBranchChange);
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
        icono="ficha"
        :ruta="txt('Usuarios / Clientes', 'Users / Clients')"
        :titulo="txt('Ficha del', 'Client')"
        :acento="txt('cliente', 'profile')"
        :detalle="txt('Sus datos, medidas y membresía en un solo lugar.', 'Their details, measurements and membership in one place.')"
      >
        <template #buscar>
            <div id="tutor-0" class="search-small input-group">
              <label for="client-search">
                {{ t('searchClientLabel') }}
              </label>
              <div class="search-input-wrapper">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  id="client-search"
                  v-model="searchQuery"
                  type="text"
                  :placeholder="t('searchPlaceholder')"
                  @focus="showSuggestions = true"
                  @input="showSuggestions = true"
                  @keyup.enter="handleSearch"
                />
              </div>
              <div v-if="showSuggestions && searchQuery.trim()" class="client-suggestions" role="listbox">
                <button v-for="c in suggestions" :key="c.ID_Cliente" type="button" class="client-suggestion" role="option" @click="chooseClient(c)">
                  <span class="suggestion-avatar">{{ String(c.Nombre || '?').charAt(0).toUpperCase() }}</span>
                  <span class="suggestion-info"><strong>{{ [c.Nombre, c.Apellido_P, c.Apellido_M].filter(Boolean).join(' ') }}</strong><small>{{ c.Correo_Electronico || c.Celular || $tx('Cliente registrado', 'Registered client') }}</small></span>
                  <span class="suggestion-id">#{{ c.ID_Cliente }}</span>
                </button>
                <p v-if="!suggestions.length" class="suggestion-empty">{{ $tx('No se encontraron clientes en esta sucursal.', 'No clients found in this branch.') }}</p>
              </div>
            </div>
        </template>
      </FfEncabezado>

      <div class="profile-card">
        <aside id="tutor-1" class="profile-section">
          <div id="tutor-2" class="avatar-wrapper">
            <button
              type="button"
              class="avatar-circle"
              :aria-label="txt('Cambiar foto', 'Change photo')"
              @click="openPhotoOptions"
            >
              <img v-if="avatarSrc" :src="avatarSrc" @error="avatarSrc = ''" :alt="t('avatarAlt')" />
              <span v-if="!avatarSrc" class="avatar-fallback">{{ (form.nombres?.[0] || '?').toUpperCase() }}</span>
              <span class="avatar-overlay">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                {{ txt('Cambiar foto', 'Change photo') }}
              </span>
            </button>
            <button
              id="tutor-4"
              type="button"
              class="avatar-action btn-camera"
              :title="t('changePhotoTitle')"
              :aria-label="t('changePhotoTitle')"
              @click="openPhotoOptions"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>
          </div>
          <h2 class="main-title">
            {{ form.nombres || '—' }}
            <span>{{ form.apellidoPaterno || '—' }}</span>
          </h2>
          <span class="status-badge" :style="{ '--tono': TONO_ESTADO[form.status] || 'var(--ui-success)' }">
            <i></i>
            {{ form.status || '—' }}
          </span>
          <FfButton id="tutor-3" class="btn-progreso" variante="secundario" :disabled="!clienteId" @click="goToStatistics">
            <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V11M10 20V4M16 20v-6M21 20H3" /></svg></template>
            {{ txt('Ver su progreso', 'View progress') }}
          </FfButton>
          <p class="photo-hint">
            {{ txt('Toma una foto o selecciónala desde la galería.', 'Take a photo or choose one from the gallery.') }}
          </p>
          <dl class="profile-meta">
            <div id="tutor-5">
              <dt>ID</dt>
              <dd>{{ clienteId || '—' }}</dd>
            </div>
            <div>
              <dt>{{ txt('Sede', 'Location') }}</dt>
              <dd>{{ form.sede || '—' }}</dd>
            </div>
            <div>
              <dt>{{ txt('Estado', 'Status') }}</dt>
              <dd>{{ form.status || '—' }}</dd>
            </div>
          </dl>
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
                <h3 class="section-title">{{ t('personalDataTitle') }}</h3>
              </div>
              <span class="card-subtitle">{{ t('clientDataSubtitle') }}</span>
            </div>
            <div class="form-grid-3">
              <div class="input-group">
                <label for="f-nombres">{{ t('namesLabel') }}</label>
                <input
                  id="f-nombres"
                  v-model="form.nombres"
                  @input="form.nombres = nombreTituloEdicion($event.target.value)"
                  type="text"
                  autocomplete="given-name"
                  placeholder="José Luis"
                />
              </div>
              <div class="input-group">
                <label for="f-paterno">{{ t('lastNamePaternalLabel') }}</label>
                <input
                  id="f-paterno"
                  v-model="form.apellidoPaterno"
                  @input="form.apellidoPaterno = nombreTituloEdicion($event.target.value)"
                  type="text"
                  autocomplete="family-name"
                  placeholder="Ramírez"
                />
              </div>
              <div class="input-group">
                <label for="f-materno">{{ t('lastNameMaternalLabel') }}</label>
                <input
                  id="f-materno"
                  v-model="form.apellidoMaterno"
                  @input="form.apellidoMaterno = nombreTituloEdicion($event.target.value)"
                  type="text"
                  placeholder="García"
                />
              </div>
              <div class="input-group">
                <label for="f-curp">CURP <span aria-hidden="true">*</span></label>
                <input
                  id="f-curp"
                  v-model="form.curp"
                  type="text"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck="false"
                  maxlength="18"
                  placeholder="ABCD010101HDFXXX00"
                  aria-required="true"
                  :aria-invalid="form.curp.length > 0 && !curpValida(form.curp)"
                  style="text-transform:uppercase"
                />
                <small class="curp-helper" :class="{ 'curp-error': form.curp.length > 0 && !curpValida(form.curp) }">{{ form.curp.length }}/18 caracteres · Campo obligatorio</small>
                <a class="curp-link" href="https://www.gob.mx/curp/" target="_blank" rel="noopener noreferrer">{{ $tx('¿No conoces tu CURP? Consultarla aquí', 'Don\'t know the CURP? Look it up here') }}</a>
              </div>
              <div class="input-group">
                <label for="f-fecha">{{ t('birthDateLabel') }}</label>
                <input id="f-fecha" v-model="form.fechaNacimiento" type="date" :readonly="fechaDesdeCurpBloqueada" :aria-readonly="fechaDesdeCurpBloqueada" :title="fechaDesdeCurpBloqueada ? 'Calculada automáticamente desde la CURP' : ''" />
                <small v-if="fechaDesdeCurpBloqueada" style="display:block;margin-top:4px;font-size:0.6875rem;opacity:.75">{{ $tx('Calculada automáticamente desde la CURP', 'Automatically calculated from the CURP') }}</small>
              </div>
              <div class="input-group">
                <label for="f-celular">{{ t('phoneLabel') }}</label>
                <div class="input-with-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8.01 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <input
                    id="f-celular"
                    :value="form.celular"
                    @input="inputCelularEdicion($event, form)"
                    @paste="pasteCelularEdicion"
                    type="tel"
                    autocomplete="tel-national"
                    placeholder="481 111 1231"
                    inputmode="numeric"
                    maxlength="12"
                  />
                </div>
              </div>
              <div class="input-group">
                <label for="f-correo">{{ t('emailLabel') }}</label>
                <div class="input-with-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <input
                    id="f-correo"
                    v-model="form.correo"
                    @blur="form.correo = correoNormalEdicion(form.correo)"
                    type="email"
                    autocomplete="email"
                    :placeholder="$tx('ejemplo@correo.com', 'example@email.com')"
                  />
                </div>
              </div>
            </div>
          </section>

          <div class="lower-grid">
            <section id="tutor-7" class="login-card">
              <div class="card-header-flex">
                <div class="card-title-group">
                  <span class="card-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                    </svg>
                  </span>
                  <h3 class="section-title">{{ t('physicalTrackingTitle') }}</h3>
                </div>
              </div>
              <div class="measurement-grid">
                <div class="input-group">
                  <label for="f-peso">{{ t('initialWeightLabel') }}</label>
                  <div class="unit-input">
                    <input
                      id="f-peso"
                      v-model="form.peso"
                      @input="form.peso = medidaEdicion($event.target.value, true)"
                      type="text"
                      inputmode="decimal"
                      maxlength="5"
                      placeholder="70"
                    />
                    <span>kg</span>
                  </div>
                </div>
                <div class="input-group">
                  <label for="f-altura">{{ t('initialHeightLabel') }}</label>
                  <div class="unit-input">
                    <input
                      id="f-altura"
                      v-model="form.altura"
                      @input="form.altura = medidaEdicion($event.target.value)"
                      type="text"
                      inputmode="numeric"
                      maxlength="3"
                      placeholder="175"
                    />
                    <span>cm</span>
                  </div>
                </div>
              </div>
            </section>

            <section id="tutor-8" class="login-card">
              <div class="card-header-flex">
                <div class="card-title-group">
                  <span class="card-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="2" y="5" width="20" height="14" rx="2" />
                      <line x1="2" y1="10" x2="22" y2="10" />
                    </svg>
                  </span>
                  <h3 class="section-title">{{ t('membershipTitle') }}</h3>
                </div>
              </div>
              <div class="form-grid-2">
                <div class="input-group">
                  <label for="f-sede">{{ t('locationLabel') }}</label>
                  <input id="f-sede" v-model="form.sede" type="text" readonly placeholder="Matriz" />
                </div>
                <div class="input-group">
                  <label for="f-status">{{ t('statusLabel') }}</label>
                  <input id="f-status" v-model="form.status" type="text" readonly placeholder="Activo" />
                </div>
              </div>
            </section>
          </div>

          <footer class="action-footer">
            <button
              id="tutor-9"
              type="button"
              class="btn-primary"
              :disabled="saving || loadingProfile || !clienteId"
              @click="saveChanges"
            >
              <span v-if="saving" class="btn-spinner"></span>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              {{ saving ? txt('Procesando cambios...', 'Processing changes...') : t('saveChangesBtn') }}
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
      file-prefix="cliente"
      :max-bytes="3 * 1024 * 1024"
      @picked="onPhotoPicked"
      @notify="(message, type) => toastRef?.notify(message, type)"
    />

  </component>
</template>

<style scoped src="./edit-base.css"></style>

<style scoped>

.avatar-fallback { display: grid; place-items: center; width: 100%; height: 100%; font-size: 3rem; font-weight: 700; color: var(--color-texto-general, #fff); }
.page-header p { max-width: 560px; margin: 8px 0 0; color: var(--muted); font-size: 0.8rem; line-height: 1.55; }
.search-input-wrapper, .input-with-icon, .unit-input { position: relative; display: flex; align-items: center; }
.search-input-wrapper input, .input-with-icon input { padding-left: 38px !important; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.input-group input { width: 100%; height: 44px; box-sizing: border-box; padding: 0 13px; border: 1px solid var(--line); border-radius: 10px; background: var(--input); color: var(--color-texto-input, var(--text)); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500; outline: none; transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease; }

.input-group input[type='date'] { color-scheme: dark; }
.input-group input[type='date']::-webkit-calendar-picker-indicator { cursor: pointer; opacity: 0.7; }
.avatar-circle img { display: block; width: 100%; height: 100%; object-fit: cover; }
.avatar-action {
  position: absolute; width: 36px; height: 36px; display: grid; place-items: center; padding: 0;
  border: 3px solid var(--card); border-radius: 50%; background: var(--color-botones, var(--accent));
  color: var(--color-texto-botones, #0a0a0a); cursor: pointer; transition: transform 0.18s ease, filter 0.18s ease;
}
.btn-stats { top: 4px; left: -6px; }
.btn-camera { right: -6px; bottom: 4px; }
.login-card { padding: 24px; }
.card-header-flex { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 20px; }
.card-title-group { display: flex; align-items: center; gap: 11px; }
.card-icon { width: 32px; height: 32px; display: grid; place-items: center; flex-shrink: 0; border-radius: 9px; background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); }
.card-icon svg { width: 16px; height: 16px; }
.card-subtitle { color: var(--muted); font-size: 0.72rem; }
.form-grid-2, .measurement-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.lower-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.btn-primary svg { width: 16px; height: 16px; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.modal-header p { margin: 6px 0 0; color: var(--ui-muted); font-size: 0.74rem; line-height: 1.5; }

/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
.option-icon svg { width: 20px; height: 20px; }

@media (max-width: 1100px) { .lower-grid { grid-template-columns: 1fr; } }
.unit-input input { padding-right: 44px; }
.unit-input span { position: absolute; right: 13px; color: var(--muted); font-size: 0.7rem; pointer-events: none; }
.action-footer { display: flex; justify-content: flex-end; }
.avatar-circle:focus-visible,
.avatar-action:focus-visible,
.btn-primary:focus-visible { outline: 2px solid var(--color-highlight, #d4d4d4); outline-offset: 2px; }
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
@media (max-width: 1100px) { .lower-grid { grid-template-columns: 1fr; } }

@media (max-width: 600px) {
  .main-content { padding: 16px 12px 32px; }
  .profile-section { padding: 22px 16px 16px; }
  .login-card { padding: 18px 16px; }
  .form-grid-3, .form-grid-2, .measurement-grid { grid-template-columns: 1fr; }
  .card-header-flex { align-items: flex-start; flex-direction: column; gap: 8px; }
  .action-footer { justify-content: stretch; }
  .btn-primary { width: 100%; }
}
/* Repetida aquí para conservar la prioridad original sobre las reglas anteriores */
@media (max-width: 380px) { .main-content { padding-right: 8px; padding-left: 8px; } }

.curp-helper { font-size: 0.6875rem; color: var(--muted, #9ca3af); }
.curp-error { color: var(--ui-danger); }
.curp-link { font-size: 0.6875rem; color: var(--accent, #d4d4d4); text-decoration: underline; text-underline-offset: 2px; }

/* Ficha: el mismo formulario claro del registro. */
.login-card.login-card { box-shadow: none; }
.card-header-flex.card-header-flex { margin-bottom: 16px; padding-bottom: 0; border-bottom: 0; }
.card-header-flex .card-icon { display: none; }
.card-header-flex .section-title { font-size: 1.25rem; letter-spacing: 0; text-transform: none; }
.card-header-flex .card-subtitle { font-size: .88rem; }
@media (max-width: 640px) {
  .form-grid-3.form-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .form-grid-3.form-grid-3 > * { grid-column: 1 / -1; }
  .form-grid-3.form-grid-3 > :nth-child(2), .form-grid-3.form-grid-3 > :nth-child(3) { grid-column: auto; }
  .measurement-grid.measurement-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>