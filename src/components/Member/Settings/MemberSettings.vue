<template>
  <main class="main-content">
    <FfEncabezado
      icono="ajustes"
      :titulo="$tx('Configuración', 'Settings')"
      :detalle="$tx('Colores, tamaño de letra, idioma y notificaciones.', 'Colors, text size, language and notifications.')"
    >
      <FfButton id="btn-guardar-cambios" :cargando="guardandoConfig" :disabled="guardandoConfig || cargandoConfig" @click="guardarCambios">
        <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></template>
        {{ $tx('Guardar cambios', 'Save changes') }}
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
            :busy="guardandoConfig"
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
            <MobileNavModeSwitch :scope="'member'" :lang="settings.idioma" />
          </div>
          <label id="row-tutorial" class="aj-fila aj-interruptor">
            <span>
              <strong class="aj-titulo">{{ $tx('Botón de ayuda', 'Help button') }}</strong>
              <small class="aj-nota">{{ $tx('Muestra el signo de pregunta que explica cada pantalla.', 'Shows the question mark that explains each screen.') }}</small>
            </span>
            <input id="input-tutorial" type="checkbox" role="switch" v-model="settings.tutorial" />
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
            <p>{{ $tx('Un chat para consultar tu membresía, clases y apartados. Se guarda al instante.', 'A chat to check your membership, classes and holds. Saved instantly.') }}</p>
          </header>
          <AsistenteAjustes />
        </section>

        <div class="cfg-guardar">
          <p>{{ $tx('Guarda para usar esta configuración también en tus otros equipos.', 'Save to use these settings on your other devices too.') }}</p>
          <FfButton :cargando="guardandoConfig" :disabled="guardandoConfig || cargandoConfig" @click="guardarCambios">{{ $tx('Guardar cambios', 'Save changes') }}</FfButton>
        </div>
      </div>
    </div>

    <transition name="fade">
      <div v-if="toast.visible" id="toast-notification-box" class="toast-notification">
        {{ toast.message }}
      </div>
    </transition>
  </main>
</template>

<script setup>
import { IDIOMAS, idioma, idiomaBase } from '@/i18n/traducir';
import { cambiarIdioma as usarIdiomaApp } from '@/composables/useUiLang';
import { useSeccionesPagina } from '@/composables/useSeccionesPagina';
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue';
import FfOpciones from '@/components/ui/FfOpciones.vue';
import AjustesApariencia from '@/components/ajustes/AjustesApariencia.vue';
import PaletaColores from '@/components/ajustes/PaletaColores.vue';
import AsistenteAjustes from '@/components/asistente/AsistenteAjustes.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import { textoSeguro } from '@/utils/erroresApi';
import ThemePicker from '@/components/ui/ThemePicker.vue';
import MobileNavModeSwitch from '@/components/ui/MobileNavModeSwitch.vue';
import { openOnboarding } from '@/composables/useOnboarding';
import { COLOR_PRESETS_MAP, findThemeId } from '@/theme/themePresets';
import { reactive, computed, onMounted, ref, watch } from 'vue';
import { solicitudMiembro } from '../memberSesion.js';
import { MEMBER_APARIENCIA, aplicarAparienciaMember, guardarAparienciaLocalMember } from '../memberAppearance.js';
import { normalizarEscala } from '@/utils/uiScale';
import { guardarFuente, guardarMotion, leerFuente, leerMotion } from '@/utils/uiPrefs';
import { useLang } from '../useLang.js';
import { useWebPush } from '@/composables/useWebPush';
import { AVISOS_PUSH } from '@/config/funciones';

const { setLang } = useLang();

const translations = {
  es: {
    toastmemberSaved: "Configuración de member guardada globalmente.",
    toastSaveError: "Error al guardar la configuración.",
  },
  en: {
    toastmemberSaved: "member configuration saved globally.",
    toastSaveError: "Error saving configuration.",
  }
};

// `t` depende de settings.idioma; como es una función no se ejecuta hasta que
// se llama, así que puede referenciar `settings` aunque se declare antes.
const t = (key) => {
  return translations[settings.idioma]?.[key] || translations['es'][key] || key;
};

// ============================================================
// CAMBIO 1: safeJsonParse
// Antes: JSON.parse(localStorage.getItem('app-colors')) directo en la
// inicialización de `settings`. Si esa llave tenía un valor corrupto o
// inválido, JSON.parse lanzaba una excepción dentro de <script setup> y
// tumbaba el montaje de TODO el componente (pantalla en blanco). Con este
// helper, si el dato está corrupto se ignora y se usa el valor por defecto.
// ============================================================
function safeJsonParse(raw, fallback = null) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.warn('localStorage corrupto, usando valores por defecto:', e);
    return fallback;
  }
}

// ============================================================
// CAMBIO 2: namespacing por rol (el bug principal)
// Antes, colores/densidad/borderRadius se guardaban en llaves GLOBALES:
// 'app-colors', 'app-densidad', 'app-radius'. Como Owner, Member y
// Recepción compartían esas mismas llaves, guardar cambios en cualquiera
// de los tres roles sobrescribía el tema de los otros dos.
// Ahora cada rol guarda/lee bajo su propia llave: app-colors-member,
// app-densidad-member, app-radius-member (y lo mismo para owner/recepcion).
// ROLE_KEY usa 'user_role' porque es la misma llave que usa el router y
// App.vue (antes este archivo usaba 'userRole', que no coincidía con nada
// y por eso el bloque `if (userRole === 'member')` casi nunca se cumplía).
// ============================================================
// Claves fijas para Member, compartidas con Heading y Sidebar.
const claveColores = () => MEMBER_APARIENCIA.colors;
const claveRadius = () => MEMBER_APARIENCIA.radius;
const claveDensidad = () => MEMBER_APARIENCIA.density;

const defaultColors = {
  headingBg:    '#101010',  // --color-heading-bg
  tablas:       '#212121',  // --color-tablas
  interfaz:     '#0a0a0a',  // --bg-custom (fondo)
  botones:      '#ffffff',  // --color-botones
  tarjetas:     '#151515',  // --bg-cards
  titulos:      '#ffffff',  // --color-titulos
  highlight:    '#d4d4d4',  // --color-highlight
  etiquetas:    '#ededed',  // --color-etiquetas
  textoGeneral: '#bdbdbd',  // --color-texto-general
  textoBotones: '#0a0a0a',  // --color-texto-botones
  svgColor:     '#e5e5e5'   // --color-svg
};

// Catálogo compartido de 36 temas curados (src/theme/themePresets.ts)
const colorPresets = COLOR_PRESETS_MAP;

// CAMBIO: settings.colors/densidad/borderRadius ahora usan safeJsonParse y
// las llaves NAMESPACEADAS por rol (claveColores/claveDensidad/claveRadius),
// en vez de 'app-colors' / 'app-densidad' / 'app-radius' globales.
// Preferencias del dispositivo: tipografía y animaciones (se aplican al instante).
const uiFuente = ref(leerFuente());
const uiMotion = ref(leerMotion());
const cambiarAnimaciones = (activas) => {
  uiMotion.value = activas ? 'on' : 'off';
  guardarMotion(uiMotion.value);
};

const settings = reactive({
  notificaciones: false,
  tutorial: localStorage.getItem(MEMBER_APARIENCIA.tutorial) === 'true', 
  idioma: localStorage.getItem('member-idioma') || 'es',
  densidad: localStorage.getItem(claveDensidad()) || 'normal',
  escala: normalizarEscala(localStorage.getItem(MEMBER_APARIENCIA.scale)),
  borderRadius: localStorage.getItem(claveRadius()) || '16px',
  colors: safeJsonParse(localStorage.getItem(claveColores())) || { ...defaultColors }
});

// ============================================================
// CAMBIO 3: presetActivo faltaba estar sincronizado correctamente.
// Antes era un ref inicializado desde 'app-preset-activo' (llave global,
// compartida entre roles) y sólo se actualizaba al hacer click en un
// preset. Si otro rol pisaba esa llave, o si los colores llegaban desde
// el backend/otra fuente, el check ✓ quedaba desincronizado del tema
// realmente aplicado. Ahora es un computed: compara los colores actuales
// contra cada preset y devuelve la llave del que coincide, igual que en
// owner.
// ============================================================
const leerTokenMiembro = () => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['auth_token', 'token', 'access_token', 'member_token']) {
      const value = store.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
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
  scope: 'member',
  getToken: leerTokenMiembro,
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

const presetActivo = computed(() => findThemeId(settings.colors));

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
  return lista;
});
const cambiarColor = (clave, valor) => { settings.colors[clave] = valor; };
const guardandoConfig = ref(false);
const cargandoConfig = ref(false);

const payloadConfiguracion = () => ({
  idioma: settings.idioma,
  densidad: settings.densidad,
  escala: settings.escala,
  borderRadius: settings.borderRadius,
  colors: { ...settings.colors },
  tutorial: !!settings.tutorial,
  notificaciones: !!settings.notificaciones,
});

const aplicarEstilos = () => aplicarAparienciaMember(payloadConfiguracion());

const guardarCambios = async () => {
  if (guardandoConfig.value || cargandoConfig.value) return;
  guardandoConfig.value = true;
  try {
    const preferencias = payloadConfiguracion();
    await solicitudMiembro('/api/member/configuracion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preferencias),
    });
    guardarAparienciaLocalMember(preferencias);
    setLang(preferencias.idioma);
    window.dispatchEvent(new Event('tutorial-updated'));
    window.dispatchEvent(new CustomEvent('idioma-changed', { detail: { idioma: preferencias.idioma } }));
    window.dispatchEvent(new CustomEvent('language-changed', { detail: { idioma: preferencias.idioma } }));
    showToast(t('toastmemberSaved'));
  } catch (error) {
    console.error('No fue posible guardar las preferencias de Member:', error);
    showToast(textoSeguro(error, t('toastSaveError')));
  } finally {
    guardandoConfig.value = false;
  }
};

const restaurarColoresPorDefecto = async () => {
  settings.colors = { ...defaultColors };
  aplicarEstilos();
  await guardarCambios();
};

const aplicarPreset = async (tipoPreset) => {
  if (!colorPresets[tipoPreset]) return;
  settings.colors = { ...colorPresets[tipoPreset].colors };
  aplicarEstilos();
  await guardarCambios();
};

onMounted(async () => {
  aplicarEstilos();
  cargandoConfig.value = true;
  try {
    const data = await solicitudMiembro('/api/member/configuracion');
    if (data && ['es','en'].includes(data.idioma)) settings.idioma = data.idioma;
    if (data && typeof data.tutorial === 'boolean') settings.tutorial = data.tutorial;
    if (data && typeof data.notificaciones === 'boolean') settings.notificaciones = data.notificaciones;
    if (data && ['espacioso','normal','compacto'].includes(data.densidad)) settings.densidad = data.densidad;
    if (data && ['8px','16px','24px'].includes(data.borderRadius)) settings.borderRadius = data.borderRadius;
    if (data && data.escala) settings.escala = normalizarEscala(data.escala);
    if (data && data.colors && typeof data.colors === 'object') settings.colors = { ...defaultColors, ...data.colors };
    guardarAparienciaLocalMember(payloadConfiguracion());
  } catch (e) {
    console.warn('No se pudo consultar la configuración personal del miembro:', e);
    // Los ajustes locales existentes permanecen visibles durante una falla de red.
    showToast(textoSeguro(e, t('toastSaveError')));
  } finally {
    cargandoConfig.value = false;
  }
  await consultarNotificacionesDispositivo();
});

watch(() => ({ ...settings.colors, densidad: settings.densidad, escala: settings.escala, borderRadius: settings.borderRadius }), () => aplicarEstilos(), { deep: true });
</script>

<style scoped src="../../ajustes/ajustes.css"></style>
<style scoped>
.main-content {
  --line: var(--m-line);
  --line-soft: color-mix(in srgb, var(--m-text) 9%, transparent);
  --surface-2: var(--m-surface-2);
  --accent: var(--m-hl);
  --r: var(--app-border-radius, 16px);
  --r-sm: calc(var(--app-border-radius, 16px) * 0.55);

  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 40px clamp(16px, 3vw, 40px) 72px;
  color: var(--m-text);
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
  box-shadow: 0 18px 44px rgba(0,0,0,.45);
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
