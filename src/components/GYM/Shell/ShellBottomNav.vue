<script setup lang="ts">
// Barra inferior móvil con botón central de Pagos. La pestaña del borde izquierdo
// la oculta/muestra al instante (la preferencia se guarda por rol).
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useShell } from './shellContext';

const hidden = defineModel<boolean>('hidden', { required: true });
const shell = useShell();
const { nav, label } = shell;

const isOn = (id: string) => (shell.sheet.value ? shell.sheet.value === id : shell.activeTab.value === id);
const toggle = () => {
  shell.closeSheet();
  hidden.value = !hidden.value;
};

// La pestaña «⌄» flota sobre el contenido: mientras la persona desplaza la página se desvanece (no tapa lo que
// lee ni recibe toques por accidente) y vuelve al detenerse. Con la barra oculta sigue visible: es la única
// forma de traerla de vuelta.
const quieta = ref(false);
let temporizador: ReturnType<typeof setTimeout> | undefined;
const alDesplazar = () => {
  if (hidden.value) return;
  quieta.value = true;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { quieta.value = false; }, 900);
};
onMounted(() => window.addEventListener('scroll', alDesplazar, { passive: true }));
onBeforeUnmount(() => { window.removeEventListener('scroll', alDesplazar); clearTimeout(temporizador); });

</script>

<template>
  <nav
    class="sh-bottom"
    :class="{ 'is-hidden': hidden }"
    :aria-label="label('', 'Navegación móvil', 'Mobile navigation')"
    :aria-hidden="hidden"
    :inert="hidden || undefined"
  >
    <template v-for="tab in nav.tabs" :key="tab.id">
      <button
        v-if="tab.kind === 'fab' && !tab.to"
        type="button"
        class="sh-fab"
        :class="{ 'is-on': isOn(tab.id) }"
        :aria-label="label(tab.key, tab.es, tab.en)"
        :aria-expanded="shell.sheet.value === tab.id"
        @click="shell.toggleSheet(tab.id)"
      >
        <span class="sh-fab-core"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.icon" /></svg></span>
        <span class="sh-tab-label">{{ label(tab.key, tab.es, tab.en) }}</span>
      </button>

      <router-link
        v-else-if="tab.kind === 'fab'"
        :to="tab.to!"
        class="sh-fab"
        :class="{ 'is-on': isOn(tab.id) }"
        :aria-label="label(tab.key, tab.es, tab.en)"
        @click="shell.closeSheet()"
      >
        <span class="sh-fab-core"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.icon" /></svg></span>
        <span class="sh-tab-label">{{ label(tab.key, tab.es, tab.en) }}</span>
      </router-link>

      <router-link
        v-else-if="tab.kind === 'link'"
        :to="tab.to!"
        class="sh-tab"
        :class="{ 'is-on': isOn(tab.id) }"
        @click="shell.closeSheet()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.icon" /></svg>
        <span class="sh-tab-label">{{ label(tab.key, tab.es, tab.en) }}</span>
      </router-link>

      <button
        v-else
        type="button"
        class="sh-tab"
        :class="{ 'is-on': isOn(tab.id) }"
        :aria-expanded="shell.sheet.value === tab.id"
        @click="shell.toggleSheet(tab.id)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.icon" /></svg>
        <span class="sh-tab-label">{{ label(tab.key, tab.es, tab.en) }}</span>
      </button>
    </template>
  </nav>

  <button
    type="button"
    class="sh-bottom-handle"
    :class="{ 'is-collapsed': hidden, 'is-quiet': quieta && !hidden }"
    :aria-label="hidden ? label('', 'Mostrar menú inferior', 'Show bottom menu') : label('', 'Ocultar menú inferior', 'Hide bottom menu')"
    :title="hidden ? label('', 'Mostrar menú', 'Show menu') : label('', 'Ocultar menú', 'Hide menu')"
    :aria-expanded="!hidden"
    @click="toggle"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
  </button>
</template>

<style scoped>
.sh-bottom {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 2600;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  align-items: end;
  height: calc(var(--sh-bottom-h) + env(safe-area-inset-bottom));
  padding: 0 6px env(safe-area-inset-bottom);
  border-top: 1px solid var(--sh-line);
  border-radius: 22px 22px 0 0;
  background: color-mix(in srgb, var(--sh-surface) 94%, transparent);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.35);
  transition: transform 0.3s var(--sh-ease);
}
.sh-bottom.is-hidden { transform: translateY(calc(100% + 40px)); pointer-events: none; }
@media (min-width: 900px) {
  .sh-bottom, .sh-bottom-handle { display: none !important; }
}

/* Pestaña discreta (borde izquierdo, lejos del «?» de ayuda): ocultar / mostrar la barra. */
.sh-bottom-handle {
  position: fixed;
  left: max(14px, env(safe-area-inset-left));
  bottom: calc(var(--sh-bottom-h) + env(safe-area-inset-bottom) - 1px);
  z-index: 2601;
  display: grid;
  place-items: center;
  width: 46px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--sh-line);
  border-bottom: 0;
  border-radius: 12px 12px 0 0;
  background: color-mix(in srgb, var(--sh-surface) 94%, transparent);
  color: var(--sh-muted);
  cursor: pointer;
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  transition: bottom 0.3s var(--sh-ease), color 0.16s ease, opacity 0.2s ease, transform 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}
.sh-bottom-handle svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.3s var(--sh-ease);
}
.sh-bottom-handle:hover, .sh-bottom-handle:focus-visible { color: var(--sh-title); opacity: 1; }
/* Discreta en reposo y oculta mientras se desplaza la página (ver alDesplazar). */
.sh-bottom-handle:not(.is-collapsed) { opacity: 0.6; }
.sh-bottom-handle.is-quiet { opacity: 0; transform: translateY(6px); pointer-events: none; }
.sh-bottom-handle:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; }
.sh-bottom-handle.is-collapsed {
  bottom: env(safe-area-inset-bottom);
  height: 26px;
  border-color: var(--sh-line-strong);
  color: var(--sh-title);
  box-shadow: 0 -6px 18px rgba(0, 0, 0, 0.3);
}
.sh-bottom-handle.is-collapsed svg { transform: rotate(180deg); }

.sh-tab, .sh-fab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  height: var(--sh-bottom-h);
  border: 0;
  background: transparent;
  color: var(--sh-muted);
  font: inherit;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.sh-tab svg { width: 23px; height: 23px; fill: currentColor; transition: transform 0.2s var(--sh-ease); }
.sh-tab:active svg { transform: scale(0.9); }
.sh-tab.is-on { color: var(--sh-title); }
.sh-tab.is-on::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 26px;
  height: 3px;
  margin-left: -13px;
  border-radius: 0 0 3px 3px;
  background: var(--sh-accent);
}
.sh-tab-label { max-width: 100%; overflow: hidden; font-size: 0.68rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }

.sh-fab { justify-content: flex-end; padding-bottom: 9px; }
.sh-fab-core {
  position: absolute;
  top: -22px;
  left: 50%;
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  margin-left: -29px;
  border: 4px solid var(--sh-page-bg);
  border-radius: 50%;
  background: var(--sh-btn);
  color: var(--sh-btn-ink);
  box-shadow: 0 10px 24px color-mix(in srgb, var(--sh-btn) 45%, transparent);
  transition: transform 0.2s var(--sh-ease);
}
.sh-fab:active .sh-fab-core { transform: scale(0.94); }
.sh-fab-core svg { width: 26px; height: 26px; fill: currentColor; }
.sh-fab.is-on { color: var(--sh-title); }

.sh-tab:focus-visible, .sh-fab:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: -2px; }


@media (max-width: 380px) {
  .sh-tab-label { font-size: 0.62rem; }
  .sh-fab-core { width: 54px; height: 54px; margin-left: -27px; }
}
</style>
