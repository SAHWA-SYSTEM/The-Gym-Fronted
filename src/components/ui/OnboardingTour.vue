<script setup lang="ts">
// Recorrido inicial (onboarding) interactivo, para los 5 roles de los paneles.
// - Cada paso navega a su pantalla real (router.push) y resalta el elemento clave de la vista.
// - Tarjeta flotante compacta y sin fondo oscuro: la interfaz se ve y se usa detrás.
// - Se abre solo la primera vez en el inicio del rol, y a mano desde Configuración o el «?».
// Hereda el tema, la tipografía y el interruptor de Animaciones de assets/design/system.css.
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { tx } from '@/composables/useUiLang';
import { animacionesDesactivadas } from '@/utils/uiPrefs';
import {
  activeOnboardingRole,
  closeOnboarding,
  isOnboardingDone,
  onboardingOpen,
  onboardingReturnHome,
  openOnboarding,
  type OnboardingRole,
} from '@/composables/useOnboarding';
import { onboardingStepsFor, type OnboardingAction, type OnboardingIcon } from '@/config/onboardingSteps';

const route = useRoute();
const router = useRouter();

const role = ref<OnboardingRole | null>(activeOnboardingRole());
const steps = computed(() => (role.value ? onboardingStepsFor(role.value) : []));
const index = ref(0);
const step = computed(() => steps.value[index.value] ?? null);
const isLast = computed(() => index.value >= steps.value.length - 1);
const progress = computed(() => (steps.value.length ? ((index.value + 1) / steps.value.length) * 100 : 0));
const collapsed = ref(false);
const cardRef = ref<HTMLElement | null>(null);

/** Acciones rápidas del paso, sin repetir la pantalla en la que ya está el recorrido. */
const quickActions = computed(() => (step.value?.actions ?? []).filter((a) => a.run || a.to !== step.value?.route));

const ICONS: Record<OnboardingIcon, string> = {
  wave: 'M7 11.5V6.5a1.5 1.5 0 0 1 3 0V11M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-12.2 4.7L4.3 15.6a1.6 1.6 0 0 1 2.4-2.1L7 14',
  branch: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  store: 'M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12v8h13v-8M10 20v-5h4v5',
  tag: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01',
  shield: 'M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3zM12 8v4.5M12 15.5h.01',
  users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.3M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  card: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11zM3 10h18M7 15h4',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2',
  calendar: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12zM4 10h16M8 3v4M16 3v4',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8',
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
};

const base = () => (role.value ? `/${role.value}` : '');

/* ---------- Resaltado del elemento clave ---------- */
const HIGHLIGHT_CLASS = 'ff-onb-target';
let highlighted: HTMLElement | null = null;
let pollTimer: number | undefined;
/** Sube en cada cambio de paso: descarta navegaciones y resaltados de pasos anteriores. */
let stepTicket = 0;

const clearHighlight = () => {
  window.clearTimeout(pollTimer);
  highlighted?.classList.remove(HIGHLIGHT_CLASS);
  highlighted = null;
};

const isVisible = (el: HTMLElement) => {
  if (!el.getClientRects().length) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};

/** Primer elemento visible según el orden de la lista de selectores (escritorio, luego móvil…). */
const findTarget = (selectors: string): HTMLElement | null => {
  for (const selector of selectors.split(',').map((s) => s.trim()).filter(Boolean)) {
    try {
      const match = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(isVisible);
      if (match) return match;
    } catch {
      // Selector inválido: se ignora.
    }
  }
  return null;
};

const highlight = (selectors: string | undefined, ticket: number) => {
  clearHighlight();
  if (!selectors) return;
  const startedAt = Date.now();
  const attempt = () => {
    if (ticket !== stepTicket || !onboardingOpen.value) return;
    const el = findTarget(selectors);
    if (!el) {
      // Las pantallas se cargan bajo demanda: se reintenta un momento y, si no aparece, nada.
      if (Date.now() - startedAt < 2500) pollTimer = window.setTimeout(attempt, 120);
      return;
    }
    highlighted = el;
    el.classList.add(HIGHLIGHT_CLASS);
    const rect = el.getBoundingClientRect();
    const cardTop = cardRef.value?.getBoundingClientRect().top ?? window.innerHeight;
    if (rect.top < 72 || rect.bottom > cardTop - 8) {
      el.scrollIntoView({ block: 'center', behavior: animacionesDesactivadas() ? 'auto' : 'smooth' });
    }
  };
  attempt();
};

/* ---------- Navegación por pasos ---------- */

const showStep = async (i: number) => {
  const total = steps.value.length;
  if (!total) return;
  index.value = Math.min(Math.max(i, 0), total - 1);
  const ticket = ++stepTicket;
  clearHighlight();
  const current = steps.value[index.value];
  if (!current) return;
  const target = `${base()}${current.route}`;
  if (route.path !== target) {
    try {
      await router.push(target);
    } catch {
      // Navegación cancelada o redirigida por el guard: el recorrido sigue abierto.
    }
  }
  if (ticket !== stepTicket) return;
  await nextTick();
  highlight(current.highlight, ticket);
};

const next = () => { if (isLast.value) void finish(); else void showStep(index.value + 1); };
const prev = () => { if (index.value > 0) void showStep(index.value - 1); };
const goTo = (i: number) => { if (i !== index.value) void showStep(i); };

const end = async (state: 'done' | 'skipped') => {
  const goHome = onboardingReturnHome.value;
  const home = `${base()}/dashboard`;
  stepTicket++;
  clearHighlight();
  closeOnboarding(state);
  if (goHome && role.value && route.path !== home) {
    try { await router.push(home); } catch { /* sin cambios */ }
  }
};
const skip = () => end('skipped');
const finish = () => end('done');

const runAction = async (action: OnboardingAction) => {
  if (action.run === 'member-qr') {
    window.dispatchEvent(new Event('member:open-qr'));
    return;
  }
  if (!action.to || !role.value) return;
  // Acción secundaria del paso (p. ej. «Configurar horario»): navega sin cerrar el recorrido.
  stepTicket++;
  clearHighlight();
  try { await router.push(`${base()}${action.to}`); } catch { /* sin cambios */ }
};

/** Teclado solo con el foco dentro de la tarjeta: no se roba atajos de la pantalla. */
const onCardKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') { event.preventDefault(); void skip(); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); next(); }
  else if (event.key === 'ArrowLeft') { event.preventDefault(); prev(); }
};

watch(onboardingOpen, async (open) => {
  if (!open) {
    stepTicket++;
    clearHighlight();
    return;
  }
  role.value = activeOnboardingRole();
  collapsed.value = false;
  await showStep(0);
  await nextTick();
  cardRef.value?.focus({ preventScroll: true });
});

// Sesión cerrada o cambio a otro rol con el recorrido abierto: se cierra sin marcarlo.
watch(() => route.fullPath, () => {
  if (onboardingOpen.value && activeOnboardingRole() !== role.value) onboardingOpen.value = false;
});

/* ---------- Apertura automática: primera vez en el inicio del rol ---------- */
let autoTimer: number | undefined;
let autoChecked = '';

watch(
  () => route.name,
  (name) => {
    window.clearTimeout(autoTimer);
    const currentRole = activeOnboardingRole();
    if (!currentRole || String(name || '') !== `${currentRole}-dashboard`) return;
    const token = sessionStorage.getItem('auth_token');
    // Una revisión por sesión (token): no insiste si ya se revisó en esta carga.
    if (!token || autoChecked === token) return;
    autoChecked = token;
    if (isOnboardingDone()) return;
    // Deja que el inicio termine de pintarse antes de mostrar el recorrido.
    autoTimer = window.setTimeout(() => {
      if (!onboardingOpen.value && !isOnboardingDone() && activeOnboardingRole() === currentRole) {
        openOnboarding({ returnHome: true });
      }
    }, 900);
  },
  { immediate: true },
);

onUnmounted(() => {
  window.clearTimeout(autoTimer);
  stepTicket++;
  clearHighlight();
  // Se desmonta al salir de los paneles (p. ej. al cerrar sesión): no debe reabrirse solo.
  if (onboardingOpen.value) onboardingOpen.value = false;
});
</script>

<template>
  <Teleport to="body">
    <transition name="onb">
      <div v-if="onboardingOpen && step" class="onb-dock">
        <!-- Minimizado: una píldora para ver la pantalla completa -->
        <button
          v-if="collapsed"
          type="button"
          class="onb-pill"
          :aria-label="tx('Mostrar recorrido inicial', 'Show initial tour')"
          @click="collapsed = false"
        >
          <span class="onb-pill-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="ICONS[step.icon]" /></svg></span>
          <span>{{ tx('Recorrido', 'Tour') }} {{ index + 1 }}/{{ steps.length }}</span>
          <svg class="onb-pill-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
        </button>

        <section
          v-else
          ref="cardRef"
          class="onb-card"
          role="dialog"
          aria-modal="false"
          aria-labelledby="onb-title"
          tabindex="-1"
          @keydown="onCardKeydown"
        >
          <div class="onb-progress" role="progressbar" :aria-valuenow="index + 1" aria-valuemin="1" :aria-valuemax="steps.length" :aria-label="tx('Progreso del recorrido', 'Tour progress')">
            <span :style="{ width: `${progress}%` }"></span>
          </div>

          <header class="onb-head">
            <span class="onb-icon" :class="{ 'is-key': step.key }" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path :d="ICONS[step.icon]" /></svg>
            </span>
            <span class="onb-kicker">
              {{ tx('Recorrido inicial', 'Initial tour') }} · {{ index + 1 }}/{{ steps.length }}
              <b v-if="step.key" class="onb-badge">{{ tx('Paso clave', 'Key step') }}</b>
            </span>
            <button type="button" class="onb-icon-btn" :aria-label="tx('Minimizar', 'Minimize')" :title="tx('Minimizar', 'Minimize')" @click="collapsed = true">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
          </header>

          <!-- Bloque 1 (con scroll propio): texto del paso + acciones rápidas en su propia fila -->
          <div class="onb-scroll">
            <transition name="onb-step" mode="out-in">
              <div :key="index" class="onb-content" aria-live="polite">
                <h2 id="onb-title" class="onb-title">{{ tx(step.titleEs, step.titleEn) }}</h2>
                <p class="onb-body">{{ tx(step.bodyEs, step.bodyEn) }}</p>
                <ul v-if="step.tips.length" class="onb-tips">
                  <li v-for="(tip, i) in step.tips" :key="i">{{ tx(tip[0], tip[1]) }}</li>
                </ul>
              </div>
            </transition>
            <div v-if="quickActions.length" class="onb-actions">
              <button
                v-for="action in quickActions"
                :key="action.to || action.run"
                type="button"
                class="onb-go"
                @click="runAction(action)"
              >
                {{ tx(action.es, action.en) }}
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </button>
            </div>
          </div>

          <!-- Bloque 2: puntos de progreso · Bloque 3: pie de navegación (nunca se encogen) -->

          <nav class="onb-dots" :aria-label="tx('Pasos', 'Steps')">
            <button
              v-for="(s, i) in steps"
              :key="i"
              type="button"
              class="onb-dot"
              :class="{ 'is-on': i === index, 'is-done': i < index }"
              :aria-label="`${tx('Paso', 'Step')} ${i + 1}: ${tx(s.titleEs, s.titleEn)}`"
              :aria-current="i === index ? 'step' : undefined"
              @click="goTo(i)"
            ></button>
          </nav>

          <footer class="onb-foot">
            <button type="button" class="onb-skip" @click="skip">{{ tx('Omitir', 'Skip') }}</button>
            <span class="onb-foot-nav">
              <button type="button" class="btn-ghost onb-btn" :disabled="index === 0" @click="prev">
                {{ tx('Anterior', 'Previous') }}
              </button>
              <button type="button" class="btn-primary onb-btn" @click="next">
                {{ isLast ? tx('Finalizar', 'Finish') : tx('Siguiente', 'Next') }}
              </button>
            </span>
          </footer>
        </section>
      </div>
    </transition>
  </Teleport>
</template>

<style scoped>
/* Sin fondo: solo la tarjeta recibe clics, el resto de la pantalla sigue usable. */
.onb-dock {
  position: fixed;
  right: max(96px, calc(env(safe-area-inset-right) + 96px)); /* deja libre el «?» de la esquina */
  bottom: calc(env(safe-area-inset-bottom) + 24px);
  z-index: 2660; /* sobre la barra inferior (2600) y el «?» (2650); bajo hojas laterales (2700) y modales */
  display: flex;
  justify-content: flex-end;
  width: min(400px, calc(100vw - 120px));
  pointer-events: none;
  font-family: var(--ff-font-body);
}
.onb-dock > * { pointer-events: auto; }
.onb-dock > * { transition: opacity var(--ff-dur-base, 220ms) ease; }

.onb-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-height: min(70vh, 560px);
  padding: 16px 18px 14px;
  overflow: hidden;
  border: 1px solid var(--ui-border-strong);
  border-radius: var(--ui-radius-lg);
  background:
    radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--ui-accent) 12%, transparent), transparent 60%),
    var(--ui-surface);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45), 0 0 0 1px color-mix(in srgb, var(--ui-accent) 10%, transparent);
  color: var(--ui-text);
  outline: none;
}
.onb-progress { position: absolute; top: 0; right: 0; left: 0; height: 3px; background: var(--ui-border); }
.onb-progress span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--ui-primary), var(--ui-accent));
  transition: width 0.35s var(--ui-ease);
}

.onb-head { display: flex; flex: none; align-items: center; gap: 10px; }
.onb-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border: 1px solid color-mix(in srgb, var(--ui-accent) 35%, transparent);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-accent) 14%, transparent);
  color: var(--ui-accent);
}
.onb-icon.is-key {
  border-color: color-mix(in srgb, var(--ui-primary) 50%, transparent);
  background: color-mix(in srgb, var(--ui-primary) 18%, transparent);
  color: var(--ui-primary);
}
.onb-icon svg, .onb-pill-icon svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.onb-kicker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  color: var(--ui-muted);
  font-size: var(--ui-fs-label);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.onb-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ui-primary) 20%, transparent);
  color: var(--ui-title);
  font-weight: 700;
}
.onb-icon-btn {
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ui-text) 8%, transparent);
  color: var(--ui-muted);
  cursor: pointer;
}
.onb-icon-btn:hover { color: var(--ui-title); }
.onb-icon-btn svg, .onb-pill-chev { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }

.onb-scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  margin-right: -6px;
  padding-right: 6px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.onb-content { display: flex; flex: none; flex-direction: column; gap: 8px; }
.onb-title {
  margin: 0;
  color: var(--ui-title);
  font-family: var(--ff-font-heading);
  font-size: var(--ui-fs-section);
  line-height: 1.15;
}
.onb-body { margin: 0; color: var(--ui-text); font-size: 0.86rem; line-height: 1.55; }
.onb-tips { display: grid; gap: 5px; margin: 0; padding: 0; list-style: none; }
.onb-tips li { position: relative; padding-left: 18px; color: var(--ui-muted); font-size: var(--ui-fs-small); line-height: 1.45; }
.onb-tips li::before {
  content: '';
  position: absolute;
  top: 0.55em;
  left: 3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ui-accent);
}
.onb-actions { position: static; display: flex; flex: none; flex-wrap: wrap; gap: 8px; }
.onb-go {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid color-mix(in srgb, var(--ui-accent) 40%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ui-accent) 10%, transparent);
  color: var(--ui-title);
  font-size: var(--ui-fs-small);
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--ui-dur) ease, border-color var(--ui-dur) ease;
}
.onb-go:hover { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 18%, transparent); }
.onb-go svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

.onb-dots { display: flex; flex: none; justify-content: center; gap: 6px; padding-top: 2px; }
.onb-dot {
  width: 8px;
  height: 8px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--ui-border-strong);
  cursor: pointer;
  transition: width var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) ease;
}
.onb-dot.is-done { background: color-mix(in srgb, var(--ui-accent) 55%, transparent); }
.onb-dot.is-on { width: 22px; background: var(--ui-accent); }

.onb-foot {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--ui-border);
}
.onb-foot-nav { display: flex; gap: 8px; }
.onb-skip {
  min-height: 38px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ui-muted);
  font-size: var(--ui-fs-small);
  font-weight: 600;
  cursor: pointer;
}
.onb-skip:hover { background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: var(--ui-title); }
.onb-btn { min-height: 44px; padding: 0 16px; font-size: 0.86rem; cursor: pointer; }
.onb-btn.btn-primary { font-weight: 700; }
.onb-btn:disabled { opacity: 0.45; cursor: default; }

.onb-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px 0 6px;
  border: 1px solid var(--ui-border-strong);
  border-radius: 999px;
  background: var(--ui-surface);
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.4);
  color: var(--ui-title);
  font-size: var(--ui-fs-small);
  font-weight: 700;
  cursor: pointer;
}
.onb-pill-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ui-accent) 16%, transparent);
  color: var(--ui-accent);
}

:is(.onb-skip, .onb-go, .onb-dot, .onb-btn, .onb-icon-btn, .onb-pill):focus-visible { outline: none; box-shadow: var(--ui-ring); }

/* Móvil: hoja inferior compacta sobre la barra inferior; la parte superior queda visible. */
@media (max-width: 899px) {
  .onb-dock {
    right: max(8px, env(safe-area-inset-right));
    left: max(8px, env(safe-area-inset-left));
    /* Barra inferior (66–70 px) + su pestaña de ocultar (22 px) + margen: nada queda tapado. */
    bottom: calc(var(--ff-bottom-clear, 0px) + 8px);
    width: auto;
    justify-content: center;
  }
  /* Compacta: antes ocupaba media pantalla y tapaba lo que el paso explica. Lo que no cabe se desplaza dentro
     de la tarjeta; los puntos sobran porque la barra de progreso ya indica el paso. */
  .onb-card { max-height: 42dvh; gap: 8px; padding: 12px 12px 10px; }
  .onb-title { font-size: 1rem; }
  .onb-body { font-size: 0.82rem; line-height: 1.45; }
  .onb-dots { display: none; }
  /* Acciones a lo ancho, en su fila; nunca sobre el pie. */
  .onb-go { flex: 1 1 auto; justify-content: center; min-height: 40px; }
  /* Pie: «Omitir» a la izquierda; «Anterior» y «Siguiente» con área táctil completa. */
  .onb-foot-nav { flex: 1 1 auto; justify-content: flex-end; min-width: 0; }
  .onb-btn { flex: 0 1 auto; min-width: 0; padding: 0 12px; }
  .onb-btn.btn-primary { flex: 1 1 auto; max-width: 160px; }
}
@supports not (height: 1dvh) {
  @media (max-width: 899px) { .onb-card { max-height: 42vh; } }
}

.onb-enter-active, .onb-leave-active { transition: opacity var(--ui-dur) ease, transform var(--ui-dur) var(--ui-ease); }
.onb-enter-from, .onb-leave-to { opacity: 0; transform: translateY(12px); }
.onb-step-enter-active, .onb-step-leave-active { transition: opacity 0.16s ease, transform 0.16s var(--ui-ease); }
.onb-step-enter-from { opacity: 0; transform: translateX(10px); }
.onb-step-leave-to { opacity: 0; transform: translateX(-10px); }

@media (prefers-reduced-motion: reduce) {
  .onb-progress span, .onb-dot, .onb-go,
  .onb-enter-active, .onb-leave-active, .onb-step-enter-active, .onb-step-leave-active { transition: none; }
}
</style>

<style>
/* Global a propósito (en scoped, :global() descarta el resto del selector y ocultaría toda la página).
   Mientras haya un modal abierto (QR del socio, credencial, diálogos), el recorrido se oculta en vez de quedar
   encimado o asomando detrás del fondo del modal; vuelve igual al cerrarlo (no se pierde el paso). */
html:has(body > .ff-layer, .ff-lock, [role='dialog'][aria-modal='true']) .onb-dock {
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}
</style>
