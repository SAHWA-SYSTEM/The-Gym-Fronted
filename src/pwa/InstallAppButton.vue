<script setup lang="ts">
import { tx } from '@/composables/useUiLang';
import { usePwaInstall } from './usePwaInstall';

/**
 * "Instalar aplicación".
 * - menu: en los menús de todos los roles (escritorio, hoja "Más" y menú lateral del celular).
 *   Siempre visible: abre el aviso nativo del navegador si existe; si no, la guía paso a paso
 *   (InstallGuideModal). Dentro de la app instalada o nativa muestra el estado en vez del botón.
 * - inline: pantalla de Login (botón pequeño o aviso cerrable para iOS).
 */
const props = withDefaults(defineProps<{ variant?: 'inline' | 'menu' }>(), { variant: 'inline' });

const { native, canInstall, isInstalled, installedNow, showIosHint, requestInstall, openGuide, dismissIosHint } = usePwaInstall();
</script>

<template>
  <!-- Menú: ya se usa como app (instalada o nativa) -->
  <div v-if="props.variant === 'menu' && isInstalled" class="pwa-menu-row is-done" role="status">
    <span class="pwa-menu-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7" /></svg>
    </span>
    <span class="pwa-menu-copy">
      <strong>{{ native ? tx('App de SAHWA', 'SAHWA app') : tx('Aplicación instalada', 'App installed') }}</strong>
      <small>{{ tx('Estás usando la app', 'You are using the app') }}</small>
    </span>
  </div>

  <!-- Menú: se acaba de instalar desde esta pestaña -->
  <div v-else-if="props.variant === 'menu' && installedNow" class="pwa-menu-row is-done" role="status">
    <span class="pwa-menu-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7" /></svg>
    </span>
    <span class="pwa-menu-copy">
      <strong>{{ tx('Aplicación instalada', 'App installed') }}</strong>
      <small>{{ tx('Ábrela desde tu pantalla de inicio', 'Open it from your Home Screen') }}</small>
    </span>
  </div>

  <!-- Menú: instalar (aviso nativo o guía) -->
  <button v-else-if="props.variant === 'menu'" type="button" class="pwa-menu-row" aria-haspopup="dialog" @click="requestInstall">
    <span class="pwa-menu-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" /></svg>
    </span>
    <span class="pwa-menu-copy">
      <strong>{{ tx('Instalar aplicación', 'Install app') }}</strong>
      <small>{{ canInstall ? tx('Acceso directo en tu dispositivo', 'Shortcut on your device') : tx('Te mostramos cómo, paso a paso', 'We show you how, step by step') }}</small>
    </span>
  </button>

  <!-- Login: Android / Chrome / Edge / escritorio -->
  <button v-else-if="props.variant === 'inline' && canInstall" type="button" class="pwa-inline-btn" @click="requestInstall">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <span>{{ tx('Instalar app', 'Install app') }}</span>
  </button>

  <!-- Login: iOS (Safari no tiene aviso de instalación) -->
  <div v-else-if="props.variant === 'inline' && showIosHint" class="pwa-ios-hint" role="note">
    <svg class="pwa-ios-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v12M8 7l4-4 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
    </svg>
    <span>
      {{ tx('Instala SAHWA: toca', 'Install SAHWA: tap') }} <strong>{{ tx('Compartir', 'Share') }}</strong>
      → <strong>{{ tx('Agregar a inicio', 'Add to Home Screen') }}</strong>.
      <button type="button" class="pwa-ios-more" @click="openGuide">{{ tx('Ver pasos', 'See steps') }}</button>
    </span>
    <button type="button" class="pwa-ios-close" :aria-label="tx('Cerrar aviso', 'Close notice')" @click="dismissIosHint">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    </button>
  </div>
</template>

<style scoped>
.pwa-inline-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 14px auto 0;
  padding: 7px 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  color: inherit;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  opacity: 0.85;
  cursor: pointer;
  transition: opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}
.pwa-inline-btn:hover { opacity: 1; background: rgba(255, 255, 255, 0.08); border-color: rgba(255, 255, 255, 0.3); }
.pwa-inline-btn:focus-visible,
.pwa-ios-close:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.pwa-inline-btn svg { width: 16px; height: 16px; }

.pwa-ios-hint {
  align-self: stretch;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  padding: 10px 10px 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.05);
  font-size: 0.8rem;
  line-height: 1.35;
}
.pwa-ios-hint span { flex: 1; }
.pwa-ios-icon { flex: none; width: 20px; height: 20px; opacity: 0.8; }
.pwa-ios-close {
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  opacity: 0.7;
  cursor: pointer;
}
.pwa-ios-close:hover { opacity: 1; background: rgba(255, 255, 255, 0.08); }
.pwa-ios-close svg { width: 16px; height: 16px; }

.pwa-ios-more { margin-left: 4px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }

/* Fila de menú: mismo alto y formato que las opciones del shell (icono en recuadro + texto). */
.pwa-menu-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 50px;
  padding: 6px 8px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--sh-text, var(--color-texto-general, inherit));
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.16s ease;
}
button.pwa-menu-row:hover { background: var(--sh-hover, rgba(127, 127, 127, 0.12)); }
button.pwa-menu-row:focus-visible { outline: 2px solid var(--sh-accent, currentColor); outline-offset: -2px; }
.pwa-menu-row.is-done { cursor: default; }
.pwa-menu-ico {
  --tone: var(--sh-accent, var(--color-highlight, currentColor));
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: color-mix(in srgb, var(--tone) 16%, transparent);
  color: var(--tone);
}
.is-done .pwa-menu-ico { --tone: var(--ui-success); }
.pwa-menu-ico svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pwa-menu-copy { display: grid; flex: 1; min-width: 0; gap: 1px; }
.pwa-menu-copy strong { overflow: hidden; color: var(--sh-title, inherit); font-size: 0.9rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.pwa-menu-copy small { overflow: hidden; color: var(--sh-muted, inherit); font-size: 0.74rem; text-overflow: ellipsis; white-space: nowrap; }
</style>
