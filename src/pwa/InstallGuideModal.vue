<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { tx } from '@/composables/useUiLang';
import { usePwaInstall, type PwaPlatform } from './usePwaInstall';

/**
 * Guía paso a paso para instalar SAHWA cuando el navegador no ofrece su propio aviso
 * (iPhone/iPad, Samsung Internet, Firefox, navegadores internos de redes sociales, o Chrome
 * antes de habilitar la instalación). Se monta una sola vez en App.vue y la abre requestInstall().
 */
const { platform, guideOpen, canInstall, isInstalled, promptInstall, closeGuide } = usePwaInstall();

type Tab = 'ios' | 'android' | 'desktop';
type Icon = 'share' | 'plus' | 'dots' | 'burger' | 'install' | 'check' | 'browser' | 'dock' | 'menu';
interface Step { icon: Icon; es: string; en: string }
interface Guide { titleEs: string; titleEn: string; steps: Step[]; noteEs?: string; noteEn?: string; copyLink?: boolean }

const tabOf = (p: PwaPlatform): Tab => (p.startsWith('ios') ? 'ios' : p.startsWith('android') || p === 'in-app' ? 'android' : 'desktop');
const tab = ref<Tab>(tabOf(platform));

/** Navegador cuyos pasos se muestran: el detectado si coincide con la pestaña, si no el más común. */
const shown = computed<PwaPlatform>(() => {
  if (tabOf(platform) === tab.value) return platform;
  return tab.value === 'ios' ? 'ios-safari' : tab.value === 'android' ? 'android-chrome' : 'desktop-chromium';
});

const GUIDES: Record<PwaPlatform, Guide> = {
  'ios-safari': {
    titleEs: 'En Safari (iPhone o iPad)', titleEn: 'In Safari (iPhone or iPad)',
    steps: [
      { icon: 'share', es: 'Toca el botón Compartir: el cuadro con la flecha hacia arriba, en la barra de abajo (en iPad, arriba).', en: 'Tap the Share button: the square with an up arrow, in the bottom bar (top on iPad).' },
      { icon: 'plus', es: 'Desliza la lista y elige «Agregar a inicio».', en: 'Scroll the list and choose “Add to Home Screen”.' },
      { icon: 'check', es: 'Toca «Agregar». SAHWA aparecerá en tu pantalla de inicio como una app.', en: 'Tap “Add”. SAHWA will appear on your Home Screen like an app.' },
    ],
    noteEs: 'Si no ves «Agregar a inicio», toca «Editar acciones» al final de la lista y actívalo.',
    noteEn: 'If you don’t see “Add to Home Screen”, tap “Edit Actions” at the end of the list and enable it.',
  },
  'ios-other': {
    titleEs: 'En Chrome, Edge o Firefox del iPhone', titleEn: 'In Chrome, Edge or Firefox on iPhone',
    steps: [
      { icon: 'share', es: 'Toca el botón Compartir junto a la barra de dirección (o en el menú ⋯).', en: 'Tap the Share button next to the address bar (or in the ⋯ menu).' },
      { icon: 'plus', es: 'Elige «Agregar a pantalla de inicio».', en: 'Choose “Add to Home Screen”.' },
      { icon: 'check', es: 'Confirma con «Agregar».', en: 'Confirm with “Add”.' },
    ],
    noteEs: 'Si tu navegador no muestra esa opción, copia el enlace y ábrelo en Safari.',
    noteEn: 'If your browser doesn’t show that option, copy the link and open it in Safari.',
    copyLink: true,
  },
  'android-chrome': {
    titleEs: 'En Chrome (Android)', titleEn: 'In Chrome (Android)',
    steps: [
      { icon: 'dots', es: 'Toca el menú ⋮ arriba a la derecha.', en: 'Tap the ⋮ menu at the top right.' },
      { icon: 'install', es: 'Elige «Instalar aplicación» o «Agregar a la pantalla principal».', en: 'Choose “Install app” or “Add to Home screen”.' },
      { icon: 'check', es: 'Confirma con «Instalar». La encontrarás junto a tus otras apps.', en: 'Confirm with “Install”. You’ll find it with your other apps.' },
    ],
    noteEs: 'Si la opción no aparece, recarga la página una vez y vuelve a intentarlo.',
    noteEn: 'If the option doesn’t appear, reload the page once and try again.',
  },
  'android-samsung': {
    titleEs: 'En Samsung Internet', titleEn: 'In Samsung Internet',
    steps: [
      { icon: 'install', es: 'Si ves el icono de descarga en la barra de dirección, tócalo. Si no:', en: 'If you see the download icon in the address bar, tap it. Otherwise:' },
      { icon: 'burger', es: 'Toca el menú ☰ abajo a la derecha y elige «Agregar página a».', en: 'Tap the ☰ menu at the bottom right and choose “Add page to”.' },
      { icon: 'check', es: 'Elige «Pantalla de inicio» y confirma con «Agregar».', en: 'Choose “Home screen” and confirm with “Add”.' },
    ],
  },
  'android-firefox': {
    titleEs: 'En Firefox (Android)', titleEn: 'In Firefox (Android)',
    steps: [
      { icon: 'dots', es: 'Toca el menú ⋮ (arriba o abajo, según tu barra).', en: 'Tap the ⋮ menu (top or bottom, depending on your toolbar).' },
      { icon: 'install', es: 'Elige «Instalar» o «Agregar a pantalla de inicio».', en: 'Choose “Install” or “Add to Home screen”.' },
      { icon: 'check', es: 'Confirma con «Agregar».', en: 'Confirm with “Add”.' },
    ],
  },
  'android-other': {
    titleEs: 'En tu navegador (Android)', titleEn: 'In your browser (Android)',
    steps: [
      { icon: 'dots', es: 'Abre el menú del navegador (⋮ o ☰).', en: 'Open the browser menu (⋮ or ☰).' },
      { icon: 'install', es: 'Busca «Instalar aplicación» o «Agregar a pantalla de inicio».', en: 'Look for “Install app” or “Add to Home screen”.' },
      { icon: 'check', es: 'Confírmalo. Si tu navegador no tiene la opción, abre el enlace en Chrome.', en: 'Confirm it. If your browser lacks the option, open the link in Chrome.' },
    ],
    copyLink: true,
  },
  'in-app': {
    titleEs: 'Abre SAHWA en tu navegador', titleEn: 'Open SAHWA in your browser',
    steps: [
      { icon: 'menu', es: 'Estás en el navegador interno de otra app (Instagram, Facebook, WhatsApp…), que no permite instalar.', en: 'You’re in another app’s built-in browser (Instagram, Facebook, WhatsApp…), which can’t install apps.' },
      { icon: 'browser', es: 'Toca el menú ⋯ o ⋮ y elige «Abrir en el navegador» (Chrome o Safari). También puedes copiar el enlace.', en: 'Tap the ⋯ or ⋮ menu and choose “Open in browser” (Chrome or Safari). You can also copy the link.' },
      { icon: 'install', es: 'Ya en el navegador, toca otra vez «Instalar aplicación» en el menú de SAHWA.', en: 'Once in the browser, tap “Install app” again in the SAHWA menu.' },
    ],
    copyLink: true,
  },
  'desktop-chromium': {
    titleEs: 'En Chrome o Edge (computadora)', titleEn: 'In Chrome or Edge (computer)',
    steps: [
      { icon: 'install', es: 'Haz clic en el icono de instalar al final de la barra de dirección (una pantalla con una flecha).', en: 'Click the install icon at the end of the address bar (a screen with an arrow).' },
      { icon: 'dots', es: 'Si no aparece: menú ⋮ → «Transmitir, guardar y compartir» → «Instalar página como app» (en Edge: menú ⋯ → «Aplicaciones» → «Instalar este sitio como aplicación»).', en: 'If it’s missing: ⋮ menu → “Cast, save, and share” → “Install page as app” (Edge: ⋯ menu → “Apps” → “Install this site as an app”).' },
      { icon: 'check', es: 'Confirma con «Instalar». Se abrirá en su propia ventana.', en: 'Confirm with “Install”. It opens in its own window.' },
    ],
  },
  'desktop-safari': {
    titleEs: 'En Safari (Mac)', titleEn: 'In Safari (Mac)',
    steps: [
      { icon: 'menu', es: 'En la barra de menú elige «Archivo».', en: 'In the menu bar choose “File”.' },
      { icon: 'dock', es: 'Haz clic en «Agregar al Dock» (macOS Sonoma o posterior).', en: 'Click “Add to Dock” (macOS Sonoma or later).' },
      { icon: 'check', es: 'Confirma con «Agregar».', en: 'Confirm with “Add”.' },
    ],
  },
  'desktop-firefox': {
    titleEs: 'Firefox de escritorio no instala apps', titleEn: 'Desktop Firefox can’t install apps',
    steps: [
      { icon: 'browser', es: 'Abre SAHWA en Chrome, Edge o Safari (copia el enlace).', en: 'Open SAHWA in Chrome, Edge or Safari (copy the link).' },
      { icon: 'install', es: 'Ahí toca «Instalar aplicación» en el menú de tu perfil.', en: 'There, tap “Install app” in your profile menu.' },
    ],
    copyLink: true,
  },
  'desktop-other': {
    titleEs: 'Instala desde Chrome, Edge o Safari', titleEn: 'Install from Chrome, Edge or Safari',
    steps: [
      { icon: 'browser', es: 'Abre SAHWA en Chrome, Edge o Safari (copia el enlace).', en: 'Open SAHWA in Chrome, Edge or Safari (copy the link).' },
      { icon: 'install', es: 'Ahí toca «Instalar aplicación» en el menú de tu perfil.', en: 'There, tap “Install app” in your profile menu.' },
    ],
    copyLink: true,
  },
};

const guide = computed(() => GUIDES[shown.value]);
const isDetected = computed(() => shown.value === platform);

const ICONS: Record<Icon, string> = {
  share: 'M12 3v12M8 7l4-4 4 4M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16',
  plus: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8',
  dots: 'M12 5h.01M12 12h.01M12 19h.01',
  burger: 'M4 7h16M4 12h16M4 17h16',
  install: 'M12 4v11m0 0-4-4m4 4 4-4M5 19h14',
  check: 'm5 12 5 5L20 7',
  browser: 'M3 5h18v14H3zM3 9h18M7 7h.01M10 7h.01',
  dock: 'M3 17h18v3H3zM6 14h3v3H6zM10.5 14h3v3h-3zM15 14h3v3h-3z',
  menu: 'M4 6h16M4 12h10M4 18h7',
};

const copied = ref(false);
let copiedTimer: number | undefined;
async function copyLink(): Promise<void> {
  const url = window.location.origin + '/';
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // Sin permiso de portapapeles: selección manual como respaldo.
    const area = document.createElement('textarea');
    area.value = url;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); } catch { /* sin respaldo disponible */ }
    area.remove();
  }
  copied.value = true;
  window.clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => { copied.value = false; }, 2200);
}

async function installNow(): Promise<void> {
  const r = await promptInstall();
  if (r === 'accepted') closeGuide();
}

const closeBtn = ref<HTMLButtonElement | null>(null);
let lastFocus: HTMLElement | null = null;
function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') closeGuide();
}
watch(guideOpen, async (open) => {
  if (open) {
    tab.value = tabOf(platform);
    lastFocus = document.activeElement as HTMLElement | null;
    window.addEventListener('keydown', onKey);
    await nextTick();
    closeBtn.value?.focus();
  } else {
    window.removeEventListener('keydown', onKey);
    lastFocus?.focus?.();
    lastFocus = null;
  }
});
// Si se instala (o ya se abre como app) mientras la guía está abierta, se cierra sola.
watch(isInstalled, (v) => { if (v) closeGuide(); });
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  window.clearTimeout(copiedTimer);
});

const TABS: { id: Tab; es: string; en: string }[] = [
  { id: 'ios', es: 'iPhone / iPad', en: 'iPhone / iPad' },
  { id: 'android', es: 'Android', en: 'Android' },
  { id: 'desktop', es: 'Computadora', en: 'Computer' },
];
</script>

<template>
  <Teleport to="body">
    <transition name="pwa-guide">
      <div v-if="guideOpen" class="pwa-guide-overlay" @click.self="closeGuide">
        <section class="pwa-guide" role="dialog" aria-modal="true" aria-labelledby="pwa-guide-title">
          <span class="pwa-guide-grip" aria-hidden="true"></span>

          <header class="pwa-guide-head">
            <span class="pwa-guide-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path :d="ICONS.install" /></svg>
            </span>
            <div class="pwa-guide-titles">
              <h2 id="pwa-guide-title">{{ tx('Instalar SAHWA', 'Install SAHWA') }}</h2>
              <p>{{ tx('Ábrela desde tu pantalla de inicio, a pantalla completa y sin buscarla en el navegador.', 'Open it from your Home Screen, full screen, without looking for it in the browser.') }}</p>
            </div>
            <button ref="closeBtn" type="button" class="pwa-guide-close" :aria-label="tx('Cerrar', 'Close')" @click="closeGuide">
              <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </header>

          <!-- El navegador ya ofrece su aviso (p. ej. Chrome lo habilitó después de abrir la guía) -->
          <button v-if="canInstall" type="button" class="pwa-guide-primary" @click="installNow">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.install" /></svg>
            {{ tx('Instalar ahora', 'Install now') }}
          </button>

          <div class="pwa-guide-tabs" role="tablist" :aria-label="tx('Dispositivo', 'Device')">
            <button
              v-for="t in TABS"
              :key="t.id"
              type="button"
              role="tab"
              :aria-selected="tab === t.id"
              :class="{ on: tab === t.id }"
              @click="tab = t.id"
            >{{ tx(t.es, t.en) }}</button>
          </div>

          <div class="pwa-guide-body" role="tabpanel">
            <p class="pwa-guide-where">
              {{ tx(guide.titleEs, guide.titleEn) }}
              <span v-if="isDetected" class="pwa-guide-badge">{{ tx('Tu navegador', 'Your browser') }}</span>
            </p>
            <ol class="pwa-guide-steps">
              <li v-for="(s, i) in guide.steps" :key="i">
                <span class="pwa-guide-num" aria-hidden="true">{{ i + 1 }}</span>
                <span class="pwa-guide-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="ICONS[s.icon]" /></svg></span>
                <span class="pwa-guide-text">{{ tx(s.es, s.en) }}</span>
              </li>
            </ol>
            <p v-if="guide.noteEs" class="pwa-guide-note">{{ tx(guide.noteEs, guide.noteEn || guide.noteEs) }}</p>
          </div>

          <footer class="pwa-guide-foot">
            <button v-if="guide.copyLink" type="button" class="pwa-guide-btn" @click="copyLink">
              {{ copied ? tx('Enlace copiado', 'Link copied') : tx('Copiar enlace', 'Copy link') }}
            </button>
            <button type="button" class="pwa-guide-btn solid" @click="closeGuide">{{ tx('Entendido', 'Got it') }}</button>
          </footer>
        </section>
      </div>
    </transition>
  </Teleport>
</template>

<style scoped>
.pwa-guide-overlay {
  --g-surface: var(--color-heading-bg, #101010);
  --g-accent: var(--color-highlight, #d4d4d4);
  --g-btn: var(--color-botones, #ffffff);
  --g-btn-ink: var(--color-texto-botones, #0a0a0a);
  --g-title: var(--color-titulos, #ffffff);
  --g-text: var(--color-texto-general, #bdbdbd);
  --g-muted: color-mix(in srgb, var(--g-text) 68%, transparent);
  --g-line: rgba(255, 255, 255, 0.09);
  --g-hover: rgba(255, 255, 255, 0.06);
  position: fixed;
  inset: 0;
  z-index: 6000;
  display: grid;
  place-items: center;
  padding: 18px;
  background: rgba(0, 0, 0, 0.66);
  -webkit-backdrop-filter: blur(4px);
  backdrop-filter: blur(4px);
  overscroll-behavior: contain;
  font-family: var(--ff-font-body, system-ui, sans-serif);
}
.pwa-guide {
  position: relative;
  width: min(480px, 100%);
  max-height: min(680px, calc(100dvh - 36px));
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 22px;
  overflow-y: auto;
  color: var(--g-text);
  background: var(--g-surface);
  border: 1px solid var(--g-line);
  border-radius: 22px;
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.55);
}
.pwa-guide-grip { display: none; }
.pwa-guide-head { display: flex; align-items: flex-start; gap: 12px; }
.pwa-guide-logo {
  display: grid; place-items: center; flex: none;
  width: 42px; height: 42px; border-radius: 13px;
  color: var(--g-accent);
  background: color-mix(in srgb, var(--g-accent) 15%, transparent);
}
.pwa-guide-logo svg, .pwa-guide-ico svg, .pwa-guide-primary svg, .pwa-guide-close svg {
  fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round;
}
.pwa-guide-logo svg { width: 21px; height: 21px; }
.pwa-guide-titles { flex: 1; min-width: 0; }
.pwa-guide-titles h2 { margin: 0; color: var(--g-title); font-family: var(--ff-font-heading, inherit); font-size: 1.15rem; font-weight: 700; line-height: 1.25; }
.pwa-guide-titles p { margin: 4px 0 0; color: var(--g-muted); font-size: 0.82rem; line-height: 1.45; }
.pwa-guide-close {
  display: grid; place-items: center; flex: none;
  width: 36px; height: 36px; margin: -4px -6px 0 0; padding: 0;
  border: 0; border-radius: 10px; background: transparent; color: var(--g-muted); cursor: pointer;
}
.pwa-guide-close:hover { background: var(--g-hover); color: var(--g-title); }
.pwa-guide-close svg { width: 18px; height: 18px; }
.pwa-guide-primary {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 46px; border: 0; border-radius: 13px;
  background: var(--g-btn); color: var(--g-btn-ink);
  font: inherit; font-size: 0.92rem; font-weight: 700; cursor: pointer;
}
.pwa-guide-primary svg { width: 18px; height: 18px; }
.pwa-guide-tabs {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px;
  padding: 4px; border: 1px solid var(--g-line); border-radius: 13px;
}
.pwa-guide-tabs button {
  min-height: 34px; padding: 0 6px; border: 0; border-radius: 9px;
  background: transparent; color: var(--g-muted);
  font: inherit; font-size: 0.78rem; font-weight: 600; cursor: pointer;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  transition: background-color 0.16s ease, color 0.16s ease;
}
.pwa-guide-tabs button.on { background: color-mix(in srgb, var(--g-accent) 16%, transparent); color: var(--g-title); }
.pwa-guide-where { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 2px 0 10px; color: var(--g-title); font-size: 0.88rem; font-weight: 700; }
.pwa-guide-badge {
  padding: 2px 8px; border-radius: 999px;
  background: color-mix(in srgb, var(--g-accent) 16%, transparent); color: var(--g-accent);
  font-size: 0.68rem; font-weight: 700; letter-spacing: 0.2px;
}
.pwa-guide-steps { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.pwa-guide-steps li {
  display: grid; grid-template-columns: 22px 34px minmax(0, 1fr); align-items: center; gap: 10px;
  padding: 10px 12px; border: 1px solid var(--g-line); border-radius: 14px;
  background: color-mix(in srgb, var(--g-hover) 60%, transparent);
}
.pwa-guide-num {
  display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%;
  background: var(--g-accent); color: var(--g-surface); font-size: 0.72rem; font-weight: 800;
}
.pwa-guide-ico {
  display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px;
  color: var(--g-title); background: var(--g-hover);
}
.pwa-guide-ico svg { width: 18px; height: 18px; }
.pwa-guide-text { color: var(--g-text); font-size: 0.84rem; line-height: 1.45; }
.pwa-guide-note { margin: 10px 0 0; color: var(--g-muted); font-size: 0.76rem; line-height: 1.45; }
.pwa-guide-foot { display: flex; justify-content: flex-end; gap: 8px; }
.pwa-guide-btn {
  min-height: 42px; padding: 0 16px; border: 1px solid var(--g-line); border-radius: 12px;
  background: transparent; color: var(--g-title); font: inherit; font-size: 0.85rem; font-weight: 700; cursor: pointer;
}
.pwa-guide-btn:hover { background: var(--g-hover); }
.pwa-guide-btn.solid { border-color: transparent; background: color-mix(in srgb, var(--g-accent) 18%, transparent); }
.pwa-guide-close:focus-visible, .pwa-guide-tabs button:focus-visible, .pwa-guide-btn:focus-visible, .pwa-guide-primary:focus-visible {
  outline: 2px solid var(--g-accent); outline-offset: 2px;
}

.pwa-guide-enter-active, .pwa-guide-leave-active { transition: opacity 0.2s ease; }
.pwa-guide-enter-active .pwa-guide, .pwa-guide-leave-active .pwa-guide { transition: transform 0.26s cubic-bezier(0.23, 1, 0.32, 1); }
.pwa-guide-enter-from, .pwa-guide-leave-to { opacity: 0; }
.pwa-guide-enter-from .pwa-guide, .pwa-guide-leave-to .pwa-guide { transform: translateY(14px) scale(0.98); }

/* Teléfono: hoja inferior, cómoda para el pulgar */
@media (max-width: 600px) {
  .pwa-guide-overlay { place-items: end stretch; padding: 0; }
  .pwa-guide {
    width: 100%;
    max-height: calc(100dvh - 24px);
    padding: 10px 16px calc(16px + env(safe-area-inset-bottom, 0px));
    border-radius: 22px 22px 0 0;
    border-bottom: 0;
  }
  .pwa-guide-grip { display: block; align-self: center; width: 40px; height: 4px; border-radius: 99px; background: var(--g-line); }
  .pwa-guide-foot .pwa-guide-btn { flex: 1; }
  .pwa-guide-enter-from .pwa-guide, .pwa-guide-leave-to .pwa-guide { transform: translateY(100%); }
}
@media (prefers-reduced-motion: reduce) {
  .pwa-guide-enter-active .pwa-guide, .pwa-guide-leave-active .pwa-guide { transition: none; }
}
</style>
