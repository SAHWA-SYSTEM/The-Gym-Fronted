<template>
  <component :is="HeadingComponent">
    <main class="main-content">
      <FfEncabezado
        icono="ajustes"
        :ruta="$tx('Mi cuenta / Configuración', 'My account / Settings')"
        :titulo="$tx('Configuración', 'Settings')"
        :detalle="$tx('Colores, tamaño de letra, idioma y notificaciones.', 'Colors, text size, language and notifications.')"
      >
        <FfButton
          id="btn-guardar-cambios"
          :disabled="cargandoConfig"
          :cargando="guardandoConfig"
          :texto-cargando="settings.idioma === 'en' ? 'Saving…' : 'Guardando…'"
          @click="guardarCambios"
        >
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></template>
          {{ t('saveChangesBtn') }}
        </FfButton>
      </FfEncabezado>

      <div class="cfg-pantalla">
        <FfMenuSecciones lista :secciones="secciones" :activa="seccion" @ir="irSeccion" />

        <div class="cfg-contenido">
          <div data-seccion="tema">
            <ThemePicker
            class="cfg-panel"
              :colors="settings.colors"
              :lang="settings.idioma"
              :busy="guardandoConfig || cargandoConfig"
              @apply="aplicarPreset"
              @reset="restaurarColoresPorDefecto"
            />
          </div>

          <section id="panel-apariencia-avanzada" data-seccion="apariencia" class="cfg-panel">
            <header>
              <h2>{{ $tx('Letra y forma', 'Text and shape') }}</h2>
              <p>{{ $tx('Toca una opción y la verás aplicada al momento.', 'Tap an option to see it applied right away.') }}</p>
            </header>
            <AjustesApariencia
              v-model:escala="settings.escala"
              v-model:densidad="settings.densidad"
              v-model:bordes="settings.borderRadius"
              v-model:fuente="uiFuente"
              :en="settings.idioma === 'en'"
              :animaciones="uiMotion === 'on'"
              @cambio="guardarLocalApariencia"
              @fuente="guardarFuente(uiFuente)"
              @animaciones="cambiarAnimaciones"
            />
          </section>

          <section data-seccion="colores" class="cfg-panel">
            <header>
              <h2>{{ $tx('Colores a tu gusto', 'Your own colors') }}</h2>
              <p>{{ $tx('Cambia un color del tema que elegiste. La muestra se actualiza al momento.', 'Change any color of the theme you picked. The preview updates right away.') }}</p>
            </header>
            <PaletaColores :colores="settings.colors" :en="settings.idioma === 'en'" @color="cambiarColor" />
          </section>

          <section id="panel-general" data-seccion="general" class="cfg-panel">
            <header>
              <h2>{{ AVISOS_PUSH ? $tx('Avisos, idioma y ayuda', 'Alerts, language and help') : $tx('Idioma y ayuda', 'Language and help') }}</h2>
            </header>
            <label v-if="AVISOS_PUSH" id="row-notificaciones" class="aj-fila aj-interruptor">
              <span>
                <strong class="aj-titulo">{{ $tx('Notificaciones', 'Notifications') }}<span class="cfg-aviso" :class="pushBadgeClass">{{ pushBadgeLabel }}</span></strong>
                <small class="aj-nota">{{ $tx('Recibe avisos en este equipo aunque la app esté cerrada.', 'Get alerts on this device even when the app is closed.') }}
                  <span v-if="pushMessage" class="cfg-estado" :class="`tone-${pushTone}`" role="status">{{ pushMessage }}</span></small>
              </span>
              <input id="input-notificaciones" type="checkbox" role="switch" v-model="settings.notificaciones" :disabled="pushBusy || !pushSupported" @change="cambiarNotificaciones" />
              <i aria-hidden="true"></i>
            </label>
            <div id="row-idioma" class="aj-fila">
              <div><h3>{{ $tx('Idioma', 'Language') }}</h3><p>{{ $tx('El de los menús y textos.', 'For menus and text.') }}</p></div>
              <FfOpciones
                :model-value="idioma"
                :etiqueta="$tx('Idioma', 'Language')"
                :opciones="IDIOMAS.map((i) => ({ valor: i.id, texto: i.nombre }))"
                @cambio="elegirIdioma"
              />
            </div>
            <div id="row-menu-movil" class="aj-fila">
              <div><h3>{{ $tx('Menú en el celular', 'Menu on your phone') }}</h3><p>{{ $tx('Barra abajo o menú lateral. Se guarda en este equipo.', 'Bottom bar or side menu. Saved on this device.') }}</p></div>
              <MobileNavModeSwitch :scope="roleKey" :lang="settings.idioma" />
            </div>
            <label id="row-tutorial" class="aj-fila aj-interruptor">
              <span>
                <strong class="aj-titulo">{{ $tx('Botón de ayuda', 'Help button') }}</strong>
                <small class="aj-nota">{{ $tx('Muestra el signo de pregunta que explica cada pantalla.', 'Shows the question mark that explains each screen.') }}</small>
              </span>
              <input id="input-tutorial" type="checkbox" role="switch" v-model="settings.tutorial" @change="sincronizarTutorialLocal" />
              <i aria-hidden="true"></i>
            </label>
            <div id="row-recorrido-inicial" class="aj-fila aj-accion">
              <div><h3>{{ $tx('Recorrido de bienvenida', 'Welcome tour') }}</h3><p>{{ $tx('Vuelve a ver, paso a paso, cómo funciona tu panel.', 'See again, step by step, how your panel works.') }}</p></div>
              <FfButton variante="secundario" @click="openOnboarding">{{ $tx('Ver recorrido', 'Start tour') }}</FfButton>
            </div>
          </section>

          <section id="panel-asistente" data-seccion="asistente" class="cfg-panel">
            <header>
              <h2>{{ $tx('Asistente', 'Assistant') }}</h2>
              <p>{{ $tx('Un chat que consulta y prepara cambios según el rol de cada quien. Se guarda al instante.', 'A chat that looks things up and prepares changes based on each role. Saved instantly.') }}</p>
            </header>
            <AsistenteAjustes />
          </section>

          <section v-if="canExportExcel" id="panel-exportacion" data-seccion="exportar" class="cfg-panel">
            <div class="aj-fila aj-accion">
              <div>
                <h2>{{ $tx('Descargar reportes', 'Download reports') }}</h2>
                <p>{{ $tx('Un archivo de Excel con todos los reportes de esta sucursal.', 'One Excel file with every report of this branch.') }}</p>
              </div>
              <FfButton id="btn-export-excel" variante="secundario" :cargando="exportandoExcel" :texto-cargando="$tx('Generando…', 'Generating…')" @click="exportarExcel">
                <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" /></svg></template>
                {{ $tx('Descargar Excel', 'Download Excel') }}
              </FfButton>
            </div>
          </section>

          <div class="cfg-guardar">
            <p>{{ $tx('Guarda para usar esta configuración también en tus otros equipos.', 'Save to use these settings on your other devices too.') }}</p>
            <FfButton :cargando="guardandoConfig" :disabled="guardandoConfig || cargandoConfig" @click="guardarCambios">{{ $tx('Guardar cambios', 'Save changes') }}</FfButton>
          </div>
        </div>
      </div>

      <transition name="fade">
        <div
          v-if="toast.visible"
          id="toast-notification-box"
          class="toast-notification"
        >
          {{ toast.message }}
        </div>
      </transition>
    </main>
  </component>
</template>

<script setup>
import { IDIOMAS, esIdioma, idioma, idiomaBase } from '@/i18n/traducir';
import { cambiarIdioma as usarIdiomaApp, tx } from '@/composables/useUiLang';
import { useSeccionesPagina } from '@/composables/useSeccionesPagina';
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue';
import FfOpciones from '@/components/ui/FfOpciones.vue';
import AjustesApariencia from '@/components/ajustes/AjustesApariencia.vue';
import PaletaColores from '@/components/ajustes/PaletaColores.vue';
import AsistenteAjustes from '@/components/asistente/AsistenteAjustes.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import ThemePicker from '@/components/ui/ThemePicker.vue';
import MobileNavModeSwitch from '@/components/ui/MobileNavModeSwitch.vue';
import { openOnboarding } from '@/composables/useOnboarding';
import { COLOR_PRESETS_MAP } from '@/theme/themePresets';
import { aplicarEscalaDensidad, normalizarEscala } from '@/utils/uiScale';
import { guardarFuente, guardarMotion, leerFuente, leerMotion } from '@/utils/uiPrefs';
import { reactive, computed, onMounted, onUnmounted, ref, watch, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import { useLang } from './useLang.js';
import { useWebPush } from '@/composables/useWebPush';
import { AVISOS_PUSH } from '@/config/funciones';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('../../GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('../../GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('../../GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('../../GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};

const route = useRoute();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
const canExportExcel = computed(() => roleKey.value === 'GYM_ACCOUNT' || roleKey.value === 'GYM_ADMIN');

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const leerTutorialRol = () => {
  const key = `${roleKey.value}-tutorialActivo`;
  const val = localStorage.getItem(key);
  if (val !== null) return val === 'true';
  return localStorage.getItem('tutorialActivo') === 'true';
};

const { setLang } = useLang();
const { activa: seccion, ir: irSeccion } = useSeccionesPagina('tema');
const secciones = computed(() => {
  const en = settings.idioma === 'en';
  const lista = [
    { id: 'tema', titulo: en ? 'Theme' : 'Tema', detalle: en ? 'Ready-made colors' : 'Colores ya listos', icono: ['M12 3a9 9 0 1 0 0 18c1.7 0 2-1.2 1.4-2.2-.8-1.4.1-2.8 1.6-2.8h2a4 4 0 0 0 4-4c0-5-4-9-9-9Z', 'M7.5 12h.01M10 7.7h.01M15 7.9h.01'] },
    { id: 'apariencia', titulo: en ? 'Text and shape' : 'Letra y forma', detalle: en ? 'Size and spacing' : 'Tamaño y espacio', icono: ['M4 19 9.5 5h1L16 19', 'M6 14.5h8', 'M18 12v7m-2-2 2 2 2-2'] },
    { id: 'colores', titulo: en ? 'Colors' : 'Colores', detalle: en ? 'One by one' : 'Uno por uno', icono: ['M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.500Z'] },
    { id: 'general', titulo: en ? 'Alerts and help' : 'Avisos y ayuda', detalle: en ? 'Language and menu' : 'Idioma y menú', icono: ['M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9Z', 'M10.3 20.500a2 2 0 0 0 3.4 0'] },
    { id: 'asistente', titulo: en ? 'Assistant' : 'Asistente', detalle: en ? 'Chat and voice' : 'Chat y voz', icono: ['M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5Z', 'M9 11.5h.01M12.5 11.5h.01M16 11.5h.01'] },
  ];
  if (canExportExcel.value) lista.push({ id: 'exportar', titulo: en ? 'Reports' : 'Reportes', detalle: en ? 'Excel file' : 'Archivo de Excel', icono: ['M12 4v11m-4.5-4.500L12 15l4.5-4.5', 'M5 19.500h14'] });
  return lista;
});
const cambiarColor = (clave, valor) => { settings.colors[clave] = valor; guardarLocalApariencia(); };
const guardandoConfig = ref(false);
const exportandoExcel = ref(false);
const cargandoConfig = ref(false);

const translations = {
  es: {
    saveChangesBtn: "Guardar Cambios",
    toastSaveError: "Error al guardar la configuración."
  },
  en: {
    saveChangesBtn: "Save Changes",
    toastSaveError: "Error saving configuration."
  }
};

const t = (key) => translations[settings.idioma]?.[key] || translations['es'][key] || key;

function safeJsonParse(raw, fallback = null) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.warn('localStorage corrupto, usando valores por defecto:', e);
    return fallback;
  }
}

const ROLE_KEY = 'user_role';
const cuentaVisualKey = () => {
  const token = (() => {
    for (const store of [sessionStorage, localStorage]) {
      for (const key of ['auth_token', 'token', 'access_token', 'gym_token', `${roleKey.value}_token`, 'GYM_ACCOUNT_token', 'gymAccountToken']) {
        const value = store.getItem(key);
        if (value) return value.replace(/^Bearer\s+/i, '');
      }
    }
    return '';
  })();
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) h = Math.imul(h ^ token.charCodeAt(i), 16777619);
  return token ? (h >>> 0).toString(36) : 'no-session';
};

const claveColores = () => `app-colors-${roleKey.value.toLowerCase()}-${cuentaVisualKey()}`;
const claveRadius = () => `app-radius-${roleKey.value.toLowerCase()}-${cuentaVisualKey()}`;
const claveDensidad = () => `app-densidad-${roleKey.value.toLowerCase()}-${cuentaVisualKey()}`;
const claveEscala = () => `app-escala-${roleKey.value.toLowerCase()}-${cuentaVisualKey()}`;

const defaultColors = {
  headingBg:    '#101010',
  tablas:       '#212121',
  interfaz:     '#0a0a0a',
  botones:      '#ffffff',
  tarjetas:     '#151515',
  titulos:      '#ffffff',
  highlight:    '#d4d4d4',
  etiquetas:    '#ededed',
  textoGeneral: '#bdbdbd',
  textoBotones: '#0a0a0a',
  svgColor:     '#e5e5e5'
};

// Catálogo compartido de 36 temas curados (src/theme/themePresets.ts)
const colorPresets = COLOR_PRESETS_MAP;

const normHex = (val) => String(val || '').trim().toLowerCase();

const normalizarColores = (rawColors) => {
  const base = { ...defaultColors };
  if (!rawColors || typeof rawColors !== 'object') return base;
  for (const key of Object.keys(defaultColors)) {
    const candidate = String(rawColors[key] || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(candidate)) {
      base[key] = candidate.toLowerCase();
    }
  }
  return base;
};


// Preferencias del dispositivo: tipografía y animaciones (se aplican al instante).
const uiFuente = ref(leerFuente());
const uiMotion = ref(leerMotion());
const cambiarAnimaciones = (activas) => {
  uiMotion.value = activas ? 'on' : 'off';
  guardarMotion(uiMotion.value);
};

const settings = reactive({
  notificaciones: false,
  tutorial: leerTutorialRol(),
  idioma: leerIdiomaRol(),
  densidad: localStorage.getItem(claveDensidad()) || 'normal',
  escala: normalizarEscala(localStorage.getItem(claveEscala())),
  borderRadius: localStorage.getItem(claveRadius()) || '16px',
  colors: normalizarColores(safeJsonParse(localStorage.getItem(claveColores())))
});

const pushSede = () => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['selected_sede_id', 'sede_id', 'ID_Sede', 'selectedSedeId']) {
      const value = Number(store.getItem(key));
      if (Number.isInteger(value) && value > 0) return value;
    }
  }
  return 1;
};

const pushToken = () => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['auth_token', 'token', 'access_token', 'gym_token', `${roleKey.value}_token`, 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = store.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const value = JSON.parse(store.getItem(key) || 'null');
        const token = value?.token || value?.access_token || value?.accessToken;
        if (token) return String(token).replace(/^Bearer\s+/i, '');
      } catch { /* sesión no JSON */ }
    }
  }
  return '';
};

const {
  supported: pushSupported,
  permission: pushPermission,
  enabled: pushEnabled,
  busy: pushBusy,
  statusMessage: pushMessage,
  statusTone: pushTone,
  checkStatus: checkPushStatus,
  setEnabled: setPushEnabled,
} = useWebPush({
  scope: 'gym',
  getToken: pushToken,
  getSedeId: pushSede,
  getLang: () => (settings.idioma === 'en' ? 'en' : 'es'),
});

const pushBadgeClass = computed(() => {
  if (!pushSupported) return 'is-warn';
  if (pushPermission.value === 'denied') return 'is-warn';
  return settings.notificaciones ? 'is-on' : 'is-off';
});

const pushBadgeLabel = computed(() => {
  const en = settings.idioma === 'en';
  if (!pushSupported) return en ? 'Not supported' : 'No compatible';
  if (pushPermission.value === 'denied') return en ? 'Blocked' : 'Bloqueadas';
  if (pushBusy.value) return en ? 'Updating…' : 'Actualizando…';
  return settings.notificaciones ? (en ? 'Active' : 'Activas') : (en ? 'Off' : 'Desactivadas');
});

const consultarNotificacionesDispositivo = async () => {
  await checkPushStatus();
  settings.notificaciones = pushEnabled.value;
};

const cambiarNotificaciones = async () => {
  const deseado = settings.notificaciones;
  const resultado = await setPushEnabled(deseado);
  settings.notificaciones = resultado;
};

const samePalette = (a, b) => {
  if (!a || !b) return false;
  return Object.keys(defaultColors).every((key) => normHex(a[key]) === normHex(b[key]));
};

const presetActivo = computed(() => {
  const match = Object.entries(colorPresets).find(([, preset]) =>
    samePalette(settings.colors, preset.colors)
  );
  return match ? match[0] : null;
});

async function elegirIdioma(v) {
  await usarIdiomaApp(v);
  cambiarIdioma(idiomaBase(v));
}
const cambiarIdioma = (nuevoIdioma) => {
  settings.idioma = nuevoIdioma;
  setLang(nuevoIdioma);
};

const toast = reactive({ visible: false, message: '' });
const showToast = (msg) => {
  toast.message = msg;
  toast.visible = true;
  setTimeout(() => { toast.visible = false; }, 3000);
};

const configBase = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const apiApariencia = async (method = 'GET', datos = null) => {
  const token = pushToken();
  if (!token) throw new Error('No hay sesión activa. Inicia sesión nuevamente.');
  const response = await fetch(`${configBase}/api/gym/mis-preferencias`, {
    method,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(datos ? { 'Content-Type': 'application/json' } : {}) },
    ...(datos ? { body: JSON.stringify({ ...datos }) } : {}),
    cache: 'no-store'
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || `Error HTTP ${response.status}`);
  return json;
};

const aplicarEstilos = () => {
  const root = document.documentElement;
  const c = normalizarColores(settings.colors);
  root.style.setProperty('--color-heading-bg', c.headingBg);
  root.style.setProperty('--color-tablas', c.tablas);
  root.style.setProperty('--color-interfaz', c.interfaz);
  root.style.setProperty('--color-botones', c.botones);
  root.style.setProperty('--bg-cards', c.tarjetas);
  root.style.setProperty('--bg-custom', c.interfaz);
  root.style.setProperty('--app-border-radius', settings.borderRadius);
  root.style.setProperty('--color-titulos', c.titulos);
  root.style.setProperty('--color-highlight', c.highlight);
  root.style.setProperty('--color-etiquetas', c.etiquetas);
  root.style.setProperty('--color-texto-general', c.textoGeneral);
  root.style.setProperty('--color-texto-botones', c.textoBotones);
  root.style.setProperty('--color-svg', c.svgColor);
  aplicarEscalaDensidad(settings.escala, settings.densidad);
};

const guardarLocalApariencia = () => {
  settings.colors = normalizarColores(settings.colors);
  localStorage.setItem(claveColores(), JSON.stringify(settings.colors));
  localStorage.setItem(claveDensidad(), settings.densidad);
  localStorage.setItem(claveEscala(), settings.escala);
  localStorage.setItem(claveRadius(), settings.borderRadius);
  aplicarEstilos();
  window.dispatchEvent(new CustomEvent('app-settings-updated', { detail: { ...settings, colors: { ...settings.colors } } }));
};

const sincronizarTutorialLocal = () => {
  const val = String(settings.tutorial);
  localStorage.setItem(`${roleKey.value}-tutorialActivo`, val);
  if (roleKey.value === 'GYM_ACCOUNT') localStorage.setItem('tutorialActivo', val);
  window.dispatchEvent(new Event('tutorial-updated'));
};

let localEditTimestamp = 0;

const cargarAparienciaRemota = async () => {
  cargandoConfig.value = true;
  try {
    const respuesta = await apiApariencia();
    if (Date.now() - localEditTimestamp < 2000) return;
    const apariencia = respuesta.apariencia;
    if (esIdioma(respuesta.idioma)) {
      settings.idioma = idiomaBase(respuesta.idioma);
      localStorage.setItem(`${roleKey.value}-idioma`, settings.idioma);
      if (roleKey.value === 'GYM_ACCOUNT') localStorage.setItem('GYM_ACCOUNT-idioma', settings.idioma);
      window.dispatchEvent(new CustomEvent('idioma-changed', { detail: { idioma: respuesta.idioma } }));
    }
    if (typeof respuesta.tutorial === 'boolean') {
      settings.tutorial = respuesta.tutorial;
      sincronizarTutorialLocal();
    }
    if (apariencia && typeof apariencia === 'object') {
      if (apariencia.colors && typeof apariencia.colors === 'object') {
        settings.colors = normalizarColores(apariencia.colors);
      }
      if (['normal', 'compacto', 'espacioso'].includes(apariencia.densidad)) settings.densidad = apariencia.densidad;
      if (['8px', '16px', '24px'].includes(apariencia.borderRadius)) settings.borderRadius = apariencia.borderRadius;
      if (apariencia.escala) settings.escala = normalizarEscala(apariencia.escala);
      localStorage.setItem(claveEscala(), settings.escala);
      localStorage.setItem(claveColores(), JSON.stringify(settings.colors));
      localStorage.setItem(claveDensidad(), settings.densidad);
      localStorage.setItem(claveRadius(), settings.borderRadius);
      aplicarEstilos();
    }
  } catch (error) {
    console.warn('No se pudo consultar la apariencia guardada:', error);
    showToast(error?.message || tx('No se pudo cargar tu configuración.', 'Could not load your settings.'));
  } finally {
    cargandoConfig.value = false;
  }
};

const restaurarColoresPorDefecto = async () => {
  localEditTimestamp = Date.now();
  settings.colors = normalizarColores(defaultColors);
  guardarLocalApariencia();
  await guardarCambios();
};

const aplicarPreset = async (tipoPreset) => {
  const preset = colorPresets[tipoPreset];
  if (!preset) return;
  localEditTimestamp = Date.now();
  settings.colors = normalizarColores(preset.colors);
  guardarLocalApariencia();
  await guardarCambios();
};

const guardarCambios = async () => {
  if (guardandoConfig.value || cargandoConfig.value) return;
  guardandoConfig.value = true;
  localEditTimestamp = Date.now();
  try {
    const coloresLimpiados = normalizarColores(settings.colors);
    settings.colors = coloresLimpiados;
    await apiApariencia('PUT', {
      apariencia: { colors: { ...coloresLimpiados }, densidad: settings.densidad, borderRadius: settings.borderRadius, escala: settings.escala },
      idioma: idioma.value,
      tutorial: settings.tutorial
    });
    guardarLocalApariencia();
    sincronizarTutorialLocal();
    localStorage.setItem(`${roleKey.value}-idioma`, settings.idioma);
    if (roleKey.value === 'GYM_ACCOUNT') localStorage.setItem('GYM_ACCOUNT-idioma', settings.idioma);
    window.dispatchEvent(new Event('tutorial-updated'));
    window.dispatchEvent(new CustomEvent('idioma-changed', { detail: { idioma: settings.idioma } }));
    showToast(settings.idioma === 'en' ? 'Your personal appearance was saved.' : 'Tu apariencia personal se guardó correctamente.');
  } catch (error) {
    console.error('Error al guardar apariencia :', error);
    showToast(error?.message || t('toastSaveError'));
  } finally {
    guardandoConfig.value = false;
  }
};

const handleExternalLangChange = (e) => {
  const nuevo = e.detail?.idioma || leerIdiomaRol();
  if (nuevo) settings.idioma = nuevo;
};

watch(roleKey, async () => {
  settings.idioma = leerIdiomaRol();
  settings.tutorial = leerTutorialRol();
  settings.densidad = localStorage.getItem(claveDensidad()) || 'normal';
  settings.escala = normalizarEscala(localStorage.getItem(claveEscala()));
  settings.borderRadius = localStorage.getItem(claveRadius()) || '16px';
  settings.colors = normalizarColores(safeJsonParse(localStorage.getItem(claveColores())));
  aplicarEstilos();
  await cargarAparienciaRemota();
});

const handleBranchChange = () => {
  void consultarNotificacionesDispositivo();
};

onMounted(async () => {
  aplicarEstilos();
  void consultarNotificacionesDispositivo();
  await cargarAparienciaRemota();
  window.addEventListener('idioma-changed', handleExternalLangChange);
  window.addEventListener('sahwa:branch-changed', handleBranchChange);
  window.addEventListener('sede-changed', handleBranchChange);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleExternalLangChange);
  window.removeEventListener('sahwa:branch-changed', handleBranchChange);
  window.removeEventListener('sede-changed', handleBranchChange);
});

const exportarExcel = async () => {
  if (!canExportExcel.value || exportandoExcel.value) return;
  exportandoExcel.value = true;
  try {
    const token = pushToken();
    if (!token) throw new Error('Tu sesión no está disponible. Inicia sesión nuevamente.');
    const sede = pushSede();
    const respuesta = await fetch(`${configBase}/api/gym/exportar/bitacoras/excel?sede_id=${encodeURIComponent(sede)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json'
      },
      cache: 'no-store'
    });
    if (!respuesta.ok) {
      const error = await respuesta.json().catch(() => ({}));
      if (respuesta.status === 429) throw new Error('Límite temporal de descargas del servidor. Intenta de nuevo dentro de un minuto.');
      throw new Error(error.message || `No se pudo descargar el Excel (HTTP ${respuesta.status}).`);
    }
    const archivo = await respuesta.blob();
    if (!archivo.size) throw new Error('El servidor devolvió un archivo vacío.');
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `SAHWA_Bitacoras_Sede_${sede}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    showToast('Excel de bitácoras descargado correctamente.');
  } catch (error) {
    console.error('Exportación de bitácoras:', error);
    showToast(error?.message || 'No se pudo descargar el Excel.');
  } finally {
    exportandoExcel.value = false;
  }
};
</script>

<style scoped src="../../ajustes/ajustes.css"></style>
<style scoped>
.main-content {
  --line: color-mix(in srgb, var(--color-texto-general, #94a3b8) 16%, transparent);
  --line-soft: color-mix(in srgb, var(--color-texto-general, #94a3b8) 9%, transparent);
  --surface-2: color-mix(in srgb, var(--color-texto-general, #94a3b8) 6%, transparent);
  --accent: var(--color-highlight, #d4d4d4);
  --r: var(--app-border-radius, 16px);
  --r-sm: calc(var(--app-border-radius, 16px) * 0.55);
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 40px clamp(16px, 3vw, 40px) 72px;
  color: var(--color-texto-general, #94a3b8);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
}
.toast-notification {
  position: fixed;
  z-index: 9999;
  right: 24px; bottom: 24px;
  max-width: min(400px, calc(100vw - 32px));
  padding: 14px 18px 14px 44px;
  border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
  border-radius: var(--r-sm);
  background: var(--bg-cards, #151517);
  color: var(--color-titulos, #fff);
  font: 500 .86rem/1.45 'Inter', sans-serif;
  box-shadow: 0 18px 44px rgba(0, 0, 0, .45);
}
.toast-notification::before {
  content: '✓';
  position: absolute;
  top: 50%; left: 14px;
  width: 20px; height: 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--accent);
  color: var(--ui-on-primary, #0a0a0a);
  font-size: .68rem;
  font-weight: 800;
  transform: translateY(-50%);
}
.fade-enter-active, .fade-leave-active { transition: opacity .2s ease, transform .2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: translateY(8px); }
.main-content > .ff-enc { margin-bottom: 24px; }
@media (max-width: 650px) {
  .main-content { padding: 20px 12px calc(40px + var(--ff-bottom-clear, 0px)); }
  .main-content > .ff-enc { margin-bottom: 14px; }
  .toast-notification { left: 16px; right: 16px; bottom: calc(var(--ff-bottom-clear, 0px) + 12px); max-width: none; }
}
</style>
