<template>
  <div class="form-panel glass-effect">
    <div class="panel-header">
      <div class="title-group">
        <h2 class="form-title">{{ t('helpTitle') }} <span class="highlight">{{ t('helpHighlight') }}</span></h2>
        <p class="form-subtitle">{{ t('helpSubtitle') }}</p>
      </div>
      <button type="button" class="close-x" @click="emit('close')" :aria-label="t('close')">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>
    </div>

    <div class="form-body">
      <div class="help-card">
        <div class="help-icon-wrapper">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
          </svg>
        </div>
        <p class="help-text" v-html="t('helpText')"></p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';

const emit = defineEmits<{ (e: 'close'): void }>();

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST';

const VALID_ROLES: RoleKey[] = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER', 'GYM_RECEPCIONIST'];

const route = useRoute();
const roleKey = computed<RoleKey>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim() as RoleKey;
  return VALID_ROLES.includes(r) ? r : 'GYM_ACCOUNT';
});

const leerIdiomaRol = (): string => {
  if (typeof localStorage === 'undefined') return 'es';
  return (
    localStorage.getItem(`${roleKey.value}-idioma`) ||
    localStorage.getItem('GYM_ACCOUNT-idioma') ||
    'es'
  );
};

const settings = reactive({
  idioma: leerIdiomaRol()
});

watch(roleKey, () => {
  settings.idioma = leerIdiomaRol();
});

const translations: Record<string, Record<string, string>> = {
  es: {
    helpTitle: "AYUDA:",
    helpHighlight: "CORTES",
    helpSubtitle: "Guía rápida de configuración",
    close: "Cerrar modal",
    helpText: "Por defecto, el corte corresponde al <strong>día de inscripción</strong>. Utiliza el icono del calendario para crear reglas personalizadas: define un rango de días específicos y el día de corte correspondiente."
  },
  en: {
    helpTitle: "HELP:",
    helpHighlight: "CUTOFFS",
    helpSubtitle: "Quick configuration guide",
    close: "Close modal",
    helpText: "By default, the cutoff corresponds to the <strong>registration day</strong>. Use the calendar icon to create custom rules: define a specific day range and the corresponding cutoff day."
  }
};

const t = (key: string): string => {
  return translations[settings.idioma]?.[key] || translations['es']?.[key] || key;
};

const handleLangChange = (e: Event) => {
  const customEvent = e as CustomEvent<{ idioma?: string }>;
  const nuevo = customEvent.detail?.idioma || leerIdiomaRol();
  if (nuevo) settings.idioma = nuevo;
};

onMounted(() => {
  settings.idioma = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLangChange);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
});
</script>

<style scoped>
* { box-sizing: border-box; }

.form-panel {
  background: var(--bg-cards, #121214);
  border: 1px solid var(--border-cards, rgba(255, 255, 255, 0.08));
  color: var(--color-texto-general, #f5f5f4);
  border-radius: var(--app-border-radius, 20px);
  padding: 24px;
  width: 95%;
  max-width: 440px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
}

.title-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.form-title {
  font-family: var(--ff-font-heading);
  font-size: 1.15rem;
  color: var(--color-titulos, #fff);
  letter-spacing: 0.8px;
  margin: 0;
}

.form-subtitle {
  font-size: 0.78rem;
  color: var(--color-texto-secundario, #888);
  margin: 0;
}

.highlight {
  color: var(--color-highlight, #d4d4d4);
}

.help-card {
  background: var(--bg-input, #09090b);
  border: 1px solid var(--border-input, rgba(255, 255, 255, 0.04));
  border-radius: var(--app-border-radius, 12px);
  padding: 16px;
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.help-icon-wrapper {
  background: color-mix(in srgb, var(--ui-accent) 10%, transparent);
  color: var(--ui-accent);
  padding: 8px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid color-mix(in srgb, var(--ui-accent) 20%, transparent);
}

.help-text {
  font-family: var(--ff-font-body);
  font-size: 0.88rem;
  line-height: 1.5;
  color: var(--color-texto-secundario, #d1d5db);
  margin: 0;
}

.help-text strong {
  color: var(--color-titulos, #fff);
  font-weight: 600;
}

@media (max-width: 480px) {
  .form-panel { padding: 18px; }
  .form-title { font-size: 1.05rem; }
  .help-card { padding: 14px; }
}

.close-x {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: var(--color-texto-secundario, #aaa);
  cursor: pointer;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.close-x:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--color-titulos, #fff);
}
</style>