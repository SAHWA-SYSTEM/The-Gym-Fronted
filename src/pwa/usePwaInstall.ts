import { computed, ref } from 'vue';
import { isNativeApp } from './serviceWorker';

/** Evento no estándar de Chrome/Edge/Android para instalar la PWA. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Navegador detectado, para mostrar los pasos correctos cuando no hay aviso nativo de instalación.
 * - ios-safari / ios-other: iPhone o iPad (Safari o Chrome/Firefox/Edge sobre iOS).
 * - android-chrome / android-samsung / android-firefox / android-other.
 * - in-app: navegador interno de Instagram, Facebook, WhatsApp, TikTok…: no permite instalar.
 * - desktop-chromium / desktop-safari / desktop-firefox / desktop-other.
 */
export type PwaPlatform =
  | 'ios-safari' | 'ios-other'
  | 'android-chrome' | 'android-samsung' | 'android-firefox' | 'android-other'
  | 'in-app'
  | 'desktop-chromium' | 'desktop-safari' | 'desktop-firefox' | 'desktop-other';

export type InstallResult = 'accepted' | 'dismissed' | 'guide' | 'installed';

const IOS_HINT_KEY = 'ff-pwa-ios-hint-dismissed';

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null);
const standalone = ref(false);
const iosHintDismissed = ref(false);
const justInstalled = ref(false);
/** Guía de instalación paso a paso (un solo modal para toda la app: InstallGuideModal en App.vue). */
const guideOpen = ref(false);
let initialized = false;

function detectStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    window.matchMedia?.('(display-mode: minimal-ui)')?.matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function detectIos(): boolean {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function detectPlatform(): PwaPlatform {
  if (typeof navigator === 'undefined') return 'desktop-other';
  const ua = navigator.userAgent || '';
  if (/FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|TikTok|musical_ly|Snapchat|Twitter|; wv\)/i.test(ua)) return 'in-app';
  if (detectIos()) return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua) ? 'ios-other' : 'ios-safari';
  if (/Android/i.test(ua)) {
    if (/SamsungBrowser/i.test(ua)) return 'android-samsung';
    if (/Firefox/i.test(ua)) return 'android-firefox';
    if (/Chrome\//i.test(ua) && !/OPR|EdgA|YaBrowser|UCBrowser/i.test(ua)) return 'android-chrome';
    return 'android-other';
  }
  if (/Firefox\//i.test(ua)) return 'desktop-firefox';
  if (/Edg\/|Chrome\//i.test(ua)) return 'desktop-chromium';
  if (/Safari\//i.test(ua)) return 'desktop-safari';
  return 'desktop-other';
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(IOS_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Se llama una vez al arrancar (main.ts): el evento beforeinstallprompt puede llegar
 * antes de que se monte la pantalla que muestra el botón.
 */
export function initPwaInstall(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  standalone.value = detectStandalone();
  iosHintDismissed.value = readDismissed();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt.value = event as BeforeInstallPromptEvent;
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt.value = null;
    justInstalled.value = true;
    guideOpen.value = false;
  });

  window.matchMedia?.('(display-mode: standalone)')?.addEventListener?.('change', (e) => {
    standalone.value = e.matches || detectStandalone();
  });
}

export function usePwaInstall() {
  initPwaInstall();

  const native = isNativeApp();
  const platform = detectPlatform();
  const isIos = platform === 'ios-safari' || platform === 'ios-other';

  /** Ya se ejecuta como app: instalada (standalone) o la app nativa (Capacitor). */
  const isInstalled = computed(() => native || standalone.value);
  /** Se acaba de instalar desde el navegador (sigue abierta la pestaña). */
  const installedNow = computed(() => justInstalled.value && !standalone.value);

  /** Chrome / Edge / Android: hay un aviso nativo de instalación disponible. */
  const canInstall = computed(() => !isInstalled.value && deferredPrompt.value !== null);

  /** iOS fuera de la app instalada: hay que explicar Compartir → Agregar a inicio. */
  const isIosBrowser = computed(() => !isInstalled.value && isIos);
  const showIosHint = computed(() => isIosBrowser.value && !iosHintDismissed.value);

  /** Abre el aviso nativo y espera la decisión. Sin aviso disponible devuelve null. */
  async function promptInstall(): Promise<'accepted' | 'dismissed' | null> {
    const event = deferredPrompt.value;
    if (!event) return null;
    deferredPrompt.value = null; // el evento solo se puede usar una vez
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === 'accepted') justInstalled.value = true;
      return choice.outcome;
    } catch {
      return 'dismissed';
    }
  }

  /**
   * Acción del botón «Instalar aplicación»:
   * aviso nativo si el navegador lo ofrece; si no (iOS, Samsung, Firefox, navegador interno, o Chrome
   * todavía sin el evento), la guía paso a paso. Nunca deja el botón sin respuesta.
   */
  async function requestInstall(): Promise<InstallResult> {
    if (isInstalled.value) return 'installed';
    if (deferredPrompt.value) {
      const r = await promptInstall();
      if (r) return r;
    }
    guideOpen.value = true;
    return 'guide';
  }

  function openGuide(): void { guideOpen.value = true; }
  function closeGuide(): void { guideOpen.value = false; }

  function dismissIosHint(): void {
    iosHintDismissed.value = true;
    try {
      localStorage.setItem(IOS_HINT_KEY, '1');
    } catch {
      // modo privado: solo se oculta en esta visita
    }
  }

  return {
    platform, native, isIos,
    isInstalled, installedNow, canInstall, isIosBrowser, showIosHint,
    guideOpen, promptInstall, requestInstall, openGuide, closeGuide, dismissIosHint,
  };
}
