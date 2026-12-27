<script setup lang="ts">
import { simboloMoneda } from '@/utils/region';
import { reactive, ref, nextTick, onMounted, onUnmounted } from 'vue';
import WeeklySchedule from '../../../landing/Menu/WeeklySchedule.vue';
import { tx } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';
import { esCodigoPostal } from '@/utils/paises';
import { validateImageFile } from '@/utils/security';
import { errorDeRespuesta, mensajeErrorRed, textoSeguro } from '@/utils/erroresApi';
type Horario = { open: string; close: string };
type TipoAviso = 'idle' | 'ok' | 'partial' | 'error';
type RegistroRespuesta = { ID_Sede: number; ID_Gym: number; Sede_Colonia: string; logo_url?: string | null; message?: string };
const emit = defineEmits<{
  (event: 'close'): void;
  (event: 'registered', value: RegistroRespuesta): void;
}>();
const adminData = reactive({ nombre: '', email: '' });
const loadingAdmin = ref(true);
const saving = ref(false);
const submitted = ref(false);
const errorMessage = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const previewImage = ref<string | null>(null);
const selectedLogo = ref<File | null>(null);
const locating = ref(false);
const locationStatus = ref<TipoAviso>('idle');
const locationMessage = ref('');
const form = reactive({
  nombreGimnasio: '', entidad: '', municipio: '', cp: '', colonia: '', calle: '', numExt: '', numInt: '',
  lat: null as number | null, lng: null as number | null,
  horarios: {} as Record<string, Horario>, precioMes: '', precioSem: ''
});
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const getToken = (): string => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const storageKey of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(storageKey);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const storageKey of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const value = JSON.parse(storage.getItem(storageKey) || 'null') as { token?: string; access_token?: string; accessToken?: string } | null;
        const sessionToken = value?.token || value?.access_token || value?.accessToken;
        if (sessionToken) return String(sessionToken).replace(/^Bearer\s+/i, '');
      } catch { /* Valor distinto de JSON. */ }
    }
  }
  return '';
};
const apiHeaders = (): Record<string, string> => {
  const token = getToken();
  if (!token) throw new Error(tx('No hay sesión activa. Vuelve a iniciar sesión.', 'No active session. Please sign in again.'));
  return { Authorization: `Bearer ${token}`, Accept: 'application/json' };
};
const extractError = (payload: unknown, code: number): string =>
  errorDeRespuesta(payload && typeof payload === 'object' ? payload as Parameters<typeof errorDeRespuesta>[0] : null, code).mensaje;
const cargarAdministrador = async () => {
  loadingAdmin.value = true;
  try {
    const response = await fetch(`${API}/api/auth/perfil`, { headers: apiHeaders(), cache: 'no-store' });
    const data: { nombre?: string; email?: string; sedes?: Array<{ ID_Sede: number }> } = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(extractError(data, response.status));
    adminData.email = String(data.email || '');
    adminData.nombre = 'Propietario autenticado';
    const primeraSede = Number(data.sedes?.[0]?.ID_Sede || 0);
    if (primeraSede > 0) {
      try {
        const perfil = await fetch(`${API}/api/gym/perfil?sede_id=${primeraSede}`, { headers: apiHeaders(), cache: 'no-store' });
        if (perfil.ok) {
          const resultado: { perfil?: { nombrePropietario?: string } } = await perfil.json();
          adminData.nombre = resultado.perfil?.nombrePropietario || adminData.nombre;
        }
      } catch { /* El registro puede continuar con la cuenta autenticada. */ }
    }
  } catch (error) {
    errorMessage.value = textoSeguro(error, tx('No se pudieron cargar los datos del propietario.', 'Could not load owner data.'));
  } finally { loadingAdmin.value = false; }
};
const triggerFileInput = () => { fileInput.value?.click(); };
const onFileSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const check = await validateImageFile(file, { maxBytes: 3 * 1024 * 1024 - 1 });
  if (!check.ok) {
    errorMessage.value = check.error || tx('El logotipo debe ser JPG, PNG o WEBP y pesar menos de 3 MB.', 'The logo must be JPG, PNG or WEBP and under 3 MB.');
    input.value = '';
    return;
  }
  errorMessage.value = '';
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
  selectedLogo.value = file;
  previewImage.value = URL.createObjectURL(file);
  input.value = '';
};
const firstAddressValue = (...values: Array<string | undefined | null>): string =>
  values.find(value => typeof value === 'string' && value.trim().length > 0) || '';
const useMyLocation = () => {
  if (!navigator.geolocation) {
    locationStatus.value = 'error';
    locationMessage.value = tx('La ubicación no está disponible. Puedes escribir la dirección manualmente.', 'Location is not available. You can type the address manually.');
    return;
  }
  locating.value = true;
  locationStatus.value = 'idle';
  locationMessage.value = '';
  navigator.geolocation.getCurrentPosition(async position => {
    form.lat = position.coords.latitude;
    form.lng = position.coords.longitude;
    try {
      const query = new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': idioma.value, lat: String(form.lat), lon: String(form.lng) });
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('No se pudo consultar la dirección');
      const data: { address?: Record<string, string> } = await response.json();
      const address = data.address || {};
      form.entidad = firstAddressValue(address.state, address.region) || form.entidad;
      form.municipio = firstAddressValue(address.city, address.town, address.municipality, address.village, address.county) || form.municipio;
      form.colonia = firstAddressValue(address.suburb, address.neighbourhood, address.quarter, address.residential, address.city_district) || form.colonia;
      form.cp = firstAddressValue(address.postcode) || form.cp;
      form.calle = firstAddressValue(address.road, address.pedestrian, address.footway, address.path) || form.calle;
      form.numExt = firstAddressValue(address.house_number) || form.numExt;
      locationStatus.value = form.entidad && form.municipio ? 'ok' : 'partial';
      locationMessage.value = locationStatus.value === 'ok'
        ? tx('Ubicación detectada. Revisa la información antes de guardar.', 'Location detected. Review the information before saving.')
        : tx('Se obtuvieron las coordenadas, pero faltan algunos datos de dirección.', 'Coordinates obtained, but some address data is missing.');
    } catch {
      locationStatus.value = 'partial';
      locationMessage.value = tx('Se obtuvieron las coordenadas; completa manualmente la dirección.', 'Coordinates obtained; complete the address manually.');
    } finally { locating.value = false; }
  }, error => {
    locating.value = false;
    locationStatus.value = 'error';
    locationMessage.value = error.code === 1
      ? tx('Permiso de ubicación denegado. Puedes escribir la dirección manualmente.', 'Location permission denied. You can type the address manually.')
      : tx('No fue posible obtener tu ubicación. Puedes escribir la dirección manualmente.', 'Could not get your location. You can type the address manually.');
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
};
const handleRegisterSede = async (): Promise<void> => {
  if (saving.value || submitted.value) return;
  errorMessage.value = '';
  if (!form.nombreGimnasio.trim() || !form.entidad.trim() || !form.municipio.trim() || !form.colonia.trim() ||
    !esCodigoPostal(form.cp) || !form.calle.trim() || !form.numExt.trim()) {
    errorMessage.value = tx('Completa nombre, dirección y código postal.', 'Fill in name, address and postal code.');
    return;
  }
  if (!(Number(form.precioMes) > 0) || !(Number(form.precioSem) > 0)) {
    errorMessage.value = tx('Los precios mensual y semanal deben ser mayores a cero.', 'Monthly and weekly prices must be greater than zero.');
    return;
  }
  if (!Object.keys(form.horarios).length) {
    errorMessage.value = tx('Selecciona al menos un día de apertura y configura sus horarios.', 'Select at least one opening day and set its hours.');
    return;
  }
  saving.value = true;
  try {
    const datos = {
      nombreGimnasio: form.nombreGimnasio.trim(), entidad: form.entidad.trim(), municipio: form.municipio.trim(),
      colonia: form.colonia.trim(), cp: form.cp.trim(), calle: form.calle.trim(),
      numExt: form.numExt.trim(), numInt: form.numInt.trim(), lat: form.lat, lng: form.lng,
      horarios: form.horarios, precioMes: Number(form.precioMes), precioSem: Number(form.precioSem)
    };
    const body = new FormData();
    body.append('datos', JSON.stringify(datos));
    if (selectedLogo.value) body.append('logo', selectedLogo.value);
    const response = await fetch(`${API}/api/gym/sedes`, { method: 'POST', headers: apiHeaders(), body });
    const result: RegistroRespuesta & { errors?: Record<string, string[]> } = await response.json().catch(() => ({} as RegistroRespuesta));
    if (!response.ok) throw new Error(extractError(result, response.status));
    if (!Number.isInteger(Number(result.ID_Sede)) || Number(result.ID_Sede) <= 0) throw new Error(tx('El servidor no devolvió un ID de sede válido.', 'The server did not return a valid branch ID.'));
    submitted.value = true;
    emit('registered', result);
    window.dispatchEvent(new CustomEvent('sahwa:branches-updated', { detail: { sede_id: result.ID_Sede, sede: result } }));
    // El modal se cierra únicamente después de recibir HTTP 201 y un ID real.
    emit('close');
  } catch (error) {
    errorMessage.value = mensajeErrorRed(error, tx('No se pudo registrar la sucursal.', 'Could not register the branch.'));
  } finally { saving.value = false; }
};
// Pasos del formulario: 1) sucursal y ubicación · 2) horarios y precios
const step = ref<1 | 2>(1);
const step1El = ref<HTMLElement | null>(null);
const step2El = ref<HTMLElement | null>(null);
const steps = [
  { title: () => tx('Sucursal y ubicación', 'Branch & location'), sub: () => tx('Nombre, logo y dirección', 'Name, logo and address') },
  { title: () => tx('Horarios y precios', 'Hours & prices'), sub: () => tx('Apertura y tarifas base', 'Opening hours and base rates') },
];
const firstInvalid = (pane: HTMLElement | null) =>
  pane ? Array.from(pane.querySelectorAll<HTMLInputElement>('input, select, textarea')).find(field => !field.checkValidity()) ?? null : null;
const showPaneErrors = async (n: 1 | 2): Promise<boolean> => {
  const field = firstInvalid(n === 1 ? step1El.value : step2El.value);
  if (!field) return true;
  step.value = n;
  await nextTick();
  field.reportValidity();
  return false;
};
const goStep = async (n: 1 | 2): Promise<void> => {
  if (n === 2 && step.value === 1 && !(await showPaneErrors(1))) return;
  step.value = n;
};
const onSubmit = async (): Promise<void> => {
  if (!(await showPaneErrors(1)) || !(await showPaneErrors(2))) return;
  await handleRegisterSede();
};
onMounted(() => { void cargarAdministrador(); });
onUnmounted(() => {
  if (previewImage.value?.startsWith('blob:')) URL.revokeObjectURL(previewImage.value);
});
</script>
<template>
   <div class="register-page-modal">
      <nav class="rg-steps" :aria-label="tx('Pasos del registro', 'Registration steps')">
         <button
            v-for="(s, i) in steps"
            :key="i"
            type="button"
            class="rg-step"
            :class="{ active: step === i + 1, done: step > i + 1 }"
            :aria-current="step === i + 1 ? 'step' : undefined"
            @click="goStep((i + 1) as 1 | 2)"
         >
            <span class="rg-step-num">{{ i + 1 }}</span>
            <span class="rg-step-text"><strong>{{ s.title() }}</strong><small>{{ s.sub() }}</small></span>
         </button>
      </nav>
      <form class="rg-form" novalidate @submit.prevent="onSubmit">
         <div class="rg-scroll">
            <div v-if="submitted" class="alert-success">
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
               <span>{{ tx('¡Sede registrada correctamente!', 'Branch registered successfully!') }}</span>
            </div>
            <p v-if="errorMessage" class="register-error" role="alert">{{ errorMessage }}</p>
            <div v-show="step === 1" ref="step1El" class="rg-pane">
               <!-- IDENTIDAD -->
               <section class="rg-section">
                  <h3 class="card-title">{{ tx('Identidad de la sucursal', 'Branch identity') }}</h3>
                  <div class="identity-row">
                     <div class="logo-picker">
                        <div class="image-preview" @click="triggerFileInput" :title="tx('Subir logotipo', 'Upload logo')">
                           <img v-if="previewImage" :src="previewImage" class="profile-img" :alt="tx('Logotipo de la sucursal', 'Branch logo')" />
                           <div v-else class="upload-placeholder">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                 <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                 <circle cx="12" cy="13" r="4" />
                              </svg>
                           </div>
                        </div>
                        <span class="logo-hint">{{ tx('Logotipo', 'Logo') }}<br>{{ tx('(opcional)', '(optional)') }}</span>
                        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onFileSelected" />
                     </div>
                     <div class="input-group grow">
                        <label for="nombreGimnasio">{{ tx('Nombre de la sucursal / Gimnasio', 'Branch / Gym name') }}</label>
                        <input id="nombreGimnasio" v-model="form.nombreGimnasio" type="text" :placeholder="tx('Ej. Iron Fitness Norte', 'e.g. Iron Fitness North')" required />
                     </div>
                  </div>
                  <p class="admin-note">
                     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                     <span>{{ tx('Administrador vinculado', 'Linked administrator') }}: <strong>{{ adminData.nombre || '—' }}</strong><template v-if="adminData.email"> · {{ adminData.email }}</template></span>
                  </p>
               </section>
               <!-- UBICACIÓN -->
               <section class="rg-section">
                  <div class="card-head">
                     <h3 class="card-title">{{ tx('Ubicación', 'Location') }}</h3>
                     <button type="button" class="location-chip" :class="locationStatus" :disabled="locating" @click="useMyLocation">
                        <span v-if="locating" class="spinner"></span>
                        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                           <circle cx="12" cy="12" r="3" />
                           <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                           <circle cx="12" cy="12" r="8" />
                        </svg>
                        {{ locating ? tx('Ubicando…', 'Locating…') : tx('Mi ubicación', 'My location') }}
                     </button>
                  </div>
                  <p v-if="locationMessage" class="location-message" :class="locationStatus">
                     <span class="dot"></span>{{ locationMessage }}
                  </p>
                  <div v-if="form.lat !== null && form.lng !== null" class="coordinates-pill">
                     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 10c0 7-9 12-9 12S3 17 3 10a9 9 0 1 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                     </svg>
                     <span>{{ form.lat.toFixed(6) }}, {{ form.lng.toFixed(6) }}</span>
                  </div>
                  <div class="address-grid">
                     <div class="input-group">
                        <label for="entidad">{{ tx('Estado / Entidad', 'State') }}</label>
                        <input id="entidad" v-model="form.entidad" type="text" :placeholder="tx('Ej. Tamaulipas', 'e.g. Tamaulipas')" required />
                     </div>
                     <div class="input-group">
                        <label for="municipio">{{ tx('Municipio', 'Municipality') }}</label>
                        <input id="municipio" v-model="form.municipio" type="text" :placeholder="tx('Ej. Tampico', 'e.g. Tampico')" required />
                     </div>
                     <div class="input-group">
                        <label for="colonia">{{ tx('Colonia', 'Neighborhood') }}</label>
                        <input id="colonia" v-model="form.colonia" type="text" :placeholder="tx('Colonia', 'Neighborhood')" required />
                     </div>
                     <div class="input-group">
                        <label for="cp">{{ tx('Código postal', 'Postal code') }}</label>
                        <input id="cp" v-model="form.cp" type="text" maxlength="12" autocomplete="postal-code" required />
                     </div>
                     <div class="input-group span-2">
                        <label for="calle">{{ tx('Calle', 'Street') }}</label>
                        <input id="calle" v-model="form.calle" type="text" :placeholder="tx('Nombre de la calle', 'Street name')" required />
                     </div>
                     <div class="input-group">
                        <label for="numExt">{{ tx('Núm. exterior', 'Ext. number') }}</label>
                        <input id="numExt" v-model="form.numExt" type="text" placeholder="Ext." required />
                     </div>
                     <div class="input-group">
                        <label for="numInt">{{ tx('Núm. interior', 'Int. number') }}</label>
                        <input id="numInt" v-model="form.numInt" type="text" :placeholder="tx('Int. (opcional)', 'Int. (optional)')" />
                     </div>
                  </div>
               </section>
            </div>
            <div v-show="step === 2" ref="step2El" class="rg-pane">
               <!-- HORARIOS -->
               <section class="rg-section">
                  <h3 class="card-title">{{ tx('Horarios de apertura', 'Opening hours') }}</h3>
                  <p class="card-sub">{{ tx('Configura los días y horarios de esta sede.', 'Set the days and hours for this branch.') }}</p>
                  <!-- Mismo componente utilizado en el registro principal -->
                  <div class="schedule-wrapper">
                     <WeeklySchedule
                        v-model="form.horarios"
                        :open-label="tx('Apertura', 'Opens')"
                        :close-label="tx('Cierre', 'Closes')"
                        :days-label="tx('Días de apertura', 'Opening days')"
                     />
                  </div>
               </section>
               <!-- PRECIOS -->
               <section class="rg-section">
                  <h3 class="card-title">{{ tx('Precios de la sede', 'Branch prices') }}</h3>
                  <div class="price-grid">
                     <div class="input-group">
                        <label for="precioMes">{{ tx('Mensualidad', 'Monthly') }}</label>
                        <div class="money-input">
                           <span>{{ simboloMoneda() }}</span>
                           <input id="precioMes" v-model="form.precioMes" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" required />
                        </div>
                     </div>
                     <div class="input-group">
                        <label for="precioSem">{{ tx('Semanal', 'Weekly') }}</label>
                        <div class="money-input">
                           <span>{{ simboloMoneda() }}</span>
                           <input id="precioSem" v-model="form.precioSem" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" required />
                        </div>
                     </div>
                  </div>
               </section>
            </div>
         </div>
         <footer class="rg-foot">
            <p class="form-note">{{ tx('Paso', 'Step') }} {{ step }} / 2 · {{ tx('La sede quedará vinculada a tu cuenta.', 'The branch will be linked to your account.') }}</p>
            <div class="rg-foot-actions">
               <button v-if="step === 1" type="button" class="btn-secondary" @click="emit('close')">{{ tx('Cancelar', 'Cancel') }}</button>
               <button v-else type="button" class="btn-secondary" @click="step = 1">{{ tx('Atrás', 'Back') }}</button>
               <button v-if="step === 1" type="button" class="btn-primary" @click="goStep(2)">{{ tx('Siguiente', 'Next') }}</button>
               <button v-else type="submit" class="btn-primary" :disabled="saving || submitted || loadingAdmin">
                  {{ saving ? tx('Registrando...', 'Registering...') : tx('Registrar sucursal', 'Register branch') }}
               </button>
            </div>
         </footer>
      </form>
   </div>
</template>
<style scoped>
.register-page-modal {
   width: 100%;
   flex: 1 1 auto;
   min-height: 0;
   display: flex;
   flex-direction: column;
   color: var(--color-texto-general, #e5e5e5);
   font-family: var(--ff-font-body);
}
/* Pasos */
.rg-steps { flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 14px 24px; border-bottom: 1px solid var(--ui-border); }
.rg-step { display: flex; align-items: center; gap: 11px; min-width: 0; padding: 9px 12px; border: 1px solid transparent; border-radius: var(--ui-radius); background: transparent; color: var(--ui-muted); text-align: left; cursor: pointer; transition: background-color .18s ease, border-color .18s ease; }
.rg-step:hover { background: color-mix(in srgb, var(--ui-text) 5%, transparent); }
.rg-step.active { border-color: color-mix(in srgb, var(--ui-primary) 45%, transparent); background: color-mix(in srgb, var(--ui-primary) 10%, transparent); color: var(--ui-title); }
.rg-step-num { width: 28px; height: 28px; flex-shrink: 0; display: grid; place-items: center; border-radius: 50%; border: 1px solid var(--ui-border-strong); font-size: .8rem; font-weight: 700; }
.rg-step.active .rg-step-num { border-color: transparent; background: var(--ui-primary); color: var(--ui-on-primary); }
.rg-step.done .rg-step-num { border-color: transparent; background: color-mix(in srgb, var(--ui-success) 22%, transparent); color: var(--ui-success); }
.rg-step-text { display: flex; flex-direction: column; min-width: 0; }
.rg-step-text strong { color: inherit; font-size: .84rem; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rg-step-text small { color: var(--ui-muted); font-size: .72rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* Cuerpo con scroll propio y pie fijo */
.rg-form { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.rg-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 20px 24px 24px; }
.rg-pane { display: flex; flex-direction: column; }
.rg-section + .rg-section { margin-top: 22px; padding-top: 22px; border-top: 1px solid var(--ui-border); }
.rg-foot { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 24px; border-top: 1px solid var(--ui-border); background: color-mix(in srgb, var(--ui-text) 3%, var(--ui-surface)); }
.rg-foot-actions { display: flex; flex-direction: row; gap: 10px; flex-shrink: 0; }
.rg-foot-actions > button { min-height: 44px; padding: 0 20px; white-space: nowrap; cursor: pointer; }
.admin-note { display: flex; align-items: center; gap: 8px; margin: 12px 0 0; color: var(--ui-muted); font-size: .78rem; line-height: 1.4; }
.admin-note svg { width: 14px; height: 14px; flex-shrink: 0; color: var(--ui-accent); }
.admin-note strong { color: var(--ui-title); font-weight: 600; }
.register-page-modal *,
.register-page-modal *::before,
.register-page-modal *::after { box-sizing: border-box; }
/* =========================================================
     INTRO / ALERTA
========================================================= */
.alert-success {
   display: flex;
   align-items: center;
   justify-content: center;
   gap: 9px;
   margin-bottom: 18px;
   padding: 12px 16px;
   border: 1px solid color-mix(in srgb, var(--ui-success) 30%, transparent);
   border-radius: var(--app-border-radius, 12px);
   background: color-mix(in srgb, var(--ui-success) 8%, transparent);
   color: color-mix(in srgb, var(--ui-success) 65%, #fff);
   font-size: 12.5px;
   font-weight: 600;
}
.alert-success svg { width: 18px; height: 18px; flex-shrink: 0; }
/* =========================================================
     LAYOUT
========================================================= */
.card-head {
   display: flex;
   align-items: center;
   justify-content: space-between;
   gap: 12px;
   flex-wrap: wrap;
   margin-bottom: 16px;
}
.card-head .card-title { margin-bottom: 0; }
.card-title {
   display: flex;
   align-items: center;
   gap: 10px;
   margin: 0 0 16px;
   color: var(--color-titulos, #fff);
   font-family: var(--ff-font-heading);
   font-size: 1.02rem;
   font-weight: 400;
   letter-spacing: 0.5px;
   text-transform: uppercase;
}
.card-title::before {
   content: '';
   width: 4px;
   height: 17px;
   border-radius: 4px;
   flex-shrink: 0;
   background: linear-gradient(180deg, var(--color-botones, #1c4fd6), color-mix(in srgb, var(--ui-accent) 25%, transparent));
}
.card-sub {
   margin: -8px 0 14px;
   color: var(--color-texto-general, #94a3b8);
   font-size: 11.5px;
   opacity: 0.6;
}
/* =========================================================
     CAMPOS
========================================================= */
.input-group { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.input-group.grow { flex: 1; }
label {
   color: var(--color-texto-general, #f5f5f4);
   font: 600 0.76rem/1.3 'Oswald', sans-serif;
   letter-spacing: 0.35px;
}
input {
   width: 100%;
   min-width: 0;
   height: 46px;
   padding: 0 14px;
   outline: none;
   border: 1.5px solid var(--border-input, rgba(255, 255, 255, 0.12));
   border-radius: var(--app-border-radius, 12px);
   background: var(--bg-input, rgba(255, 255, 255, 0.03));
   color: var(--color-texto-input, var(--color-texto-general, #fff));
   font: 400 0.88rem 'Inter', sans-serif;
   color-scheme: var(--color-scheme, dark);
   transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
input::placeholder { color: var(--color-texto-general, #94a3b8); opacity: 0.4; }
input:hover { border-color: rgba(255, 255, 255, 0.22); }
input:focus {
   border-color: var(--color-highlight, #3b82f6);
   background: var(--bg-input-focus, rgba(255, 255, 255, 0.045));
   box-shadow: var(--ui-ring);
}
.address-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.address-grid .span-2 { grid-column: span 2; }
/* =========================================================
     IDENTIDAD
========================================================= */
.identity-row { display: flex; align-items: flex-end; gap: 16px; }
.logo-picker { display: flex; flex-direction: column; align-items: center; gap: 6px; flex-shrink: 0; }
.image-preview {
   width: 74px;
   height: 74px;
   display: grid;
   place-items: center;
   overflow: hidden;
   cursor: pointer;
   border: 1.5px dashed rgba(255, 255, 255, 0.2);
   border-radius: var(--app-border-radius, 16px);
   background: var(--ui-bg);
   transition: border-color 0.2s, background 0.2s;
}
.image-preview:hover {
   border-color: var(--color-highlight, #3b82f6);
   background: color-mix(in srgb, var(--color-highlight, #3b82f6) 6%, var(--ui-bg));
}
.profile-img { width: 100%; height: 100%; object-fit: cover; }
.upload-placeholder { display: grid; place-items: center; color: var(--color-highlight, #60a5fa); opacity: 0.8; }
.upload-placeholder svg { width: 24px; height: 24px; }
.logo-hint {
   color: var(--color-texto-general, #94a3b8);
   font-size: 9.5px;
   line-height: 1.25;
   text-align: center;
   opacity: 0.55;
}
/* =========================================================
     UBICACIÓN
========================================================= */
.location-chip {
   display: inline-flex;
   align-items: center;
   gap: 7px;
   height: 34px;
   padding: 0 14px;
   cursor: pointer;
   white-space: nowrap;
   border: 1px solid var(--ui-border-strong);
   border-radius: 999px;
   background: transparent;
   color: var(--ui-title);
   font: 600 12px 'Inter', sans-serif;
   transition: background 0.2s, transform 0.15s, border-color 0.2s;
}
.location-chip svg { width: 15px; height: 15px; flex-shrink: 0; }
.location-chip:hover:not(:disabled) { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 8%, transparent); }
.location-chip:disabled { opacity: 0.65; cursor: progress; }
.location-chip.ok { color: color-mix(in srgb, var(--ui-success) 65%, #fff); border-color: color-mix(in srgb, var(--ui-success) 35%, transparent); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.location-chip.partial { color: color-mix(in srgb, var(--ui-warning) 70%, #fff); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-warning) 70%, #fff) 35%, transparent); background: color-mix(in srgb, color-mix(in srgb, var(--ui-warning) 70%, #fff) 8%, transparent); }
.location-chip.error { color: color-mix(in srgb, var(--ui-danger) 70%, #fff); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 35%, transparent); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 8%, transparent); }
.location-message {
   display: flex;
   align-items: flex-start;
   gap: 8px;
   margin: 0 0 12px;
   color: var(--color-texto-general, #94a3b8);
   font: 500 11.5px/1.45 'Inter', sans-serif;
}
.location-message .dot { width: 7px; height: 7px; margin-top: 4px; flex-shrink: 0; border-radius: 50%; background: currentColor; }
.location-message.ok { color: color-mix(in srgb, var(--ui-success) 65%, #fff); }
.location-message.partial { color: color-mix(in srgb, var(--ui-warning) 70%, #fff); }
.location-message.error { color: color-mix(in srgb, var(--ui-danger) 70%, #fff); }
.coordinates-pill {
   display: inline-flex;
   align-items: center;
   gap: 7px;
   max-width: 100%;
   margin: 0 0 14px;
   padding: 6px 12px;
   border: 1px solid color-mix(in srgb, var(--ui-success) 20%, transparent);
   border-radius: 999px;
   background: color-mix(in srgb, var(--ui-success) 6%, transparent);
   color: color-mix(in srgb, var(--ui-success) 65%, #fff);
   font: 600 11px 'Inter', sans-serif;
}
.coordinates-pill svg { width: 14px; height: 14px; flex-shrink: 0; }
.coordinates-pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.spinner {
   width: 14px;
   height: 14px;
   border: 2px solid color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 50%, #fff) 25%, transparent);
   border-top-color: var(--color-highlight, #8fb4f8);
   border-radius: 50%;
   animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
/* =========================================================
     HORARIO / PRECIOS
========================================================= */
.schedule-wrapper { width: 100%; min-width: 0; }
.price-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.money-input { position: relative; }
.money-input > span {
   position: absolute;
   z-index: 1;
   top: 50%;
   left: 14px;
   transform: translateY(-50%);
   pointer-events: none;
   color: var(--color-texto-general, #94a3b8);
   font-size: 13px;
   font-weight: 600;
   opacity: 0.55;
}
.money-input input { padding-left: 30px; font-weight: 600; }
/* =========================================================
     RESPONSIVE
========================================================= */
@media (max-width: 560px) {
   .rg-steps { padding: 10px 14px; gap: 6px; }
   .rg-step { padding: 8px; gap: 8px; }
   .rg-step-text small { display: none; }
   .rg-scroll { padding: 16px 16px 20px; }
   .rg-foot { padding: 12px 16px; }
   .form-note { display: none; }
   .rg-foot-actions { width: 100%; }
   .rg-foot-actions > button { flex: 1 1 0; padding: 0 12px; }
   .address-grid,
   .price-grid { grid-template-columns: 1fr; }
   .address-grid .span-2 { grid-column: auto; }
   .identity-row { flex-direction: column; align-items: stretch; }
   .logo-picker { flex-direction: row; justify-content: flex-start; gap: 12px; }
   .logo-hint { text-align: left; }
}
.register-error { margin: 0 0 16px; padding: 12px 14px; border: 1px solid color-mix(in srgb, var(--ui-danger) 40%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--ui-danger) 9%, transparent); color: color-mix(in srgb, var(--ui-danger) 65%, #fff); font-size: 12px; }
.form-note { margin: 0; color: var(--ui-muted); font-size: .76rem; line-height: 1.4; }
.rg-foot-actions > button:disabled { opacity: .65; cursor: progress; transform: none; }
</style>
