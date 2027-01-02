<script setup lang="ts">
import { regionActual, zonaActual } from '@/utils/region';
// Encabezado del Dashboard: logo redondo, nombre del gimnasio, sucursal y estados
// (abierto/cerrado y suscripción). El estado solo es botón si el rol puede cambiarlo.
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { tx, uiLang } from '@/composables/useUiLang';
import type { BillingStatus } from '@/composables/gym/dashboard/useAccountStatus';

const props = withDefaults(defineProps<{
  name: string;
  subtitle: string;
  logoUrl?: string | null;
  coverUrl?: string | null;
  branch?: string;
  /** null = estado desconocido. */
  isOpen: boolean | null;
  openLabel: string;
  closedLabel: string;
  unknownLabel?: string;
  statusEditable?: boolean;
  statusTitle?: string;
  /** Horario de hoy, p. ej. «06:00–22:00». */
  hours?: string;
  billingStatus: BillingStatus;
  billingText: string;
  /** id del bloque de estados (lo usa el tutorial de ayuda). */
  statusId?: string;
}>(), { logoUrl: null, coverUrl: null, branch: '', unknownLabel: '—', statusEditable: false, statusTitle: '', hours: '' });

const emit = defineEmits<{ toggleStatus: [] }>();

const fecha = computed(() => {
  const t = new Date().toLocaleDateString(regionActual(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: zonaActual() });
  return t.charAt(0).toUpperCase() + t.slice(1);
});

/* Avance de la jornada: cuánto va del horario de hoy (también si cierra después de medianoche). */
const ahora = ref(new Date());
const reloj = setInterval(() => { ahora.value = new Date(); }, 60000);
onBeforeUnmount(() => clearInterval(reloj));
const jornada = computed<number | null>(() => {
  const m = /^(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/.exec(props.hours);
  if (!m || !props.isOpen) return null;
  const [h, min] = ahora.value.toLocaleTimeString('en-GB', { timeZone: zonaActual(), hour: '2-digit', minute: '2-digit' }).split(':').map(Number) as [number, number];
  const abre = Number(m[1]) * 60 + Number(m[2]), dia = (n: number) => ((n % 1440) + 1440) % 1440;
  const total = dia(Number(m[3]) * 60 + Number(m[4]) - abre) || 1440, van = dia(h * 60 + min - abre);
  return van <= total ? van / total : null;
});

const logoFailed = ref(false);
watch(() => props.logoUrl, () => { logoFailed.value = false; });

const words = computed(() => props.name.trim().toUpperCase().split(/\s+/).filter(Boolean));
/* Se resalta la segunda palabra del nombre (o la única). */
const highlight = computed(() => (words.value.length > 1 ? 1 : 0));

const coverStyle = computed(() => {
  const url = props.coverUrl;
  return url && /^https?:\/\//i.test(url) ? { '--db-cover': `url("${url.replace(/["\\]/g, '')}")` } : {};
});

const statusClass = computed(() => (props.isOpen === null ? 'is-unknown' : props.isOpen ? 'is-open' : 'is-closed'));
const statusText = computed(() => (props.isOpen === null ? props.unknownLabel : props.isOpen ? props.openLabel : props.closedLabel));
</script>

<template>
  <section class="hero" :class="{ 'has-cover': !!coverUrl }" :style="coverStyle">
    <span class="hero-luces" aria-hidden="true"><i></i><i></i></span>
    <div class="hero-main">
      <div v-if="logoUrl && !logoFailed" class="hero-logo">
        <img :src="logoUrl" :alt="name" @error="logoFailed = true" />
      </div>
      <div class="hero-copy">
        <p class="hero-fecha">{{ fecha }}</p>
        <h1>
          <template v-for="(word, i) in words" :key="i">
            <span v-if="i === highlight" class="hl">{{ word }}</span>
            <template v-else>{{ word }}</template>{{ ' ' }}
          </template>
        </h1>
        <p class="hero-sub">{{ subtitle }}</p>
        <span class="hero-branch" :class="{ 'es-espera': !branch }">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6" /></svg>
          {{ branch }}
        </span>
      </div>
    </div>

    <div :id="statusId || undefined" class="hero-status">
      <button
        v-if="statusEditable"
        type="button"
        class="pill status"
        :class="statusClass"
        :title="statusTitle"
        @click="emit('toggleStatus')"
      >
        <i class="dot" aria-hidden="true"></i><span>{{ statusText }}<small v-if="hours">{{ tx('Horario de hoy', 'Today') }} {{ hours }}</small><em v-if="jornada !== null" class="jornada" aria-hidden="true"><i :style="{ '--v': jornada }"></i></em></span>
        <svg class="swap" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 16V4M3 8l4-4 4 4M17 8v12M21 16l-4 4-4-4" /></svg>
      </button>
      <span v-else class="pill status" :class="statusClass" :title="statusTitle">
        <i class="dot" aria-hidden="true"></i><span>{{ statusText }}<small v-if="hours">{{ tx('Horario de hoy', 'Today') }} {{ hours }}</small><em v-if="jornada !== null" class="jornada" aria-hidden="true"><i :style="{ '--v': jornada }"></i></em></span>
      </span>
      <span class="pill billing" :class="`is-${billingStatus}`"><i class="dot" aria-hidden="true"></i>{{ billingText }}</span>
      <slot name="status" />
    </div>
  </section>
</template>

<style scoped>
.hero { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 20px 32px; overflow: hidden; padding: clamp(18px, 2.4vw, 30px); border: 1px solid var(--db-line); border-radius: var(--db-radius); background: linear-gradient(105deg, color-mix(in srgb, var(--db-btn) 26%, var(--db-card)), var(--db-card) 58%); isolation: isolate; }
.hero.has-cover::before { --velo: color-mix(in srgb, var(--ui-bg) 55%, #000); content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(100deg, color-mix(in srgb, var(--velo) 94%, transparent), color-mix(in srgb, var(--velo) 78%, transparent) 50%, color-mix(in srgb, var(--velo) 45%, transparent)), var(--db-cover) center / cover no-repeat; }
.hero-main { display: flex; align-items: center; gap: clamp(14px, 2vw, 24px); min-width: 0; }
.hero-logo { flex: none; width: clamp(60px, 7vw, 96px); aspect-ratio: 1; overflow: hidden; border-radius: 50%; background: color-mix(in srgb, var(--ui-bg) 60%, transparent); }
.hero-logo img { display: block; width: 100%; height: 100%; object-fit: cover; }
.hero-copy { min-width: 0; }
.hero-fecha { margin: 0 0 4px; color: var(--db-accent); font-size: 0.86rem; font-weight: 600; }
.hero-copy h1 { margin: 0; overflow-wrap: break-word; }
.hero-copy h1 .hl { color: var(--db-accent); }
.hero-sub { max-width: 60ch; margin: 8px 0 0; color: var(--db-text); font-size: 0.92rem; line-height: 1.5; }
.hero-branch { display: inline-flex; align-items: center; gap: 6px; margin-top: 8px; color: var(--db-title); font-size: 0.88rem; font-weight: 600; }
.hero-branch.es-espera { visibility: hidden; } /* conserva su renglón: al llegar la sucursal nada brinca */
.hero-branch svg { width: 17px; height: 17px; fill: none; stroke: var(--db-accent); stroke-width: 2; }

.hero-status { display: grid; gap: 8px; min-width: 232px; }
.pill { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 7px 16px; border: 1px solid var(--db-line-2); border-radius: var(--db-radius-sm); background: color-mix(in srgb, var(--ui-bg) 62%, transparent); color: var(--db-title); font: inherit; font-size: 0.88rem; font-weight: 600; text-align: left; }
.pill small { display: block; color: var(--db-text); font-size: 0.76rem; font-weight: 500; font-variant-numeric: tabular-nums; }
.dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--tone, var(--ui-muted)); }
.status.is-open .dot { animation: hero-late 2.2s ease-out infinite; }
@keyframes hero-late { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--tone) 55%, transparent); } 70%, to { box-shadow: 0 0 0 10px transparent; } }
.pill > span:not(.dot) { flex: 1; }
.jornada { display: block; height: 4px; margin-top: 6px; overflow: hidden; border-radius: 9px; background: color-mix(in srgb, var(--ui-text) 16%, transparent); }
.jornada i { display: block; height: 100%; border-radius: inherit; background: var(--tone); transform: scaleX(var(--v)); transform-origin: left; animation: hero-crece 1.1s 0.3s var(--ui-ease) backwards; }
@keyframes hero-crece { from { transform: scaleX(0); } }
.hero-luces { position: absolute; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; }
.hero-luces i { position: absolute; width: 440px; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--db-accent) 34%, transparent), transparent); animation: hero-deriva 16s ease-in-out infinite alternate; }
.hero-luces i:first-child { left: 34%; bottom: -270px; }
.hero-luces i:last-child { right: -90px; top: -250px; background: radial-gradient(closest-side, color-mix(in srgb, var(--db-btn) 46%, transparent), transparent); animation-duration: 21s; animation-direction: alternate-reverse; }
@keyframes hero-deriva { from { transform: translate(-50px, 12px) scale(0.92); } to { transform: translate(70px, -28px) scale(1.14); } }
.hero-copy > * { animation: hero-entra 0.6s var(--ui-ease) backwards; }
.hero-copy > :nth-child(2) { animation-delay: 70ms; } .hero-copy > :nth-child(3) { animation-delay: 140ms; } .hero-copy > :nth-child(4) { animation-delay: 210ms; }
@keyframes hero-entra { from { opacity: 0; transform: translateY(12px); } }
@media (prefers-reduced-motion: reduce) { .hero-luces i, .status.is-open .dot, .hero-copy > *, .jornada i { animation: none; } }
.status.is-open { --tone: var(--db-success); }
.status.is-closed { --tone: var(--db-danger); }
.billing.is-active { --tone: var(--db-success); }
.billing.is-pending { --tone: var(--db-warning); }
.billing.is-blocked { --tone: var(--db-danger); }
.billing { color: var(--db-text); }
button.status { cursor: pointer; transition: border-color var(--ui-dur) var(--db-ease); }
button.status:hover { border-color: var(--db-accent); }
button.status:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.swap { flex: none; width: 17px; height: 17px; margin-left: auto; fill: none; stroke: var(--db-accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

@media (max-width: 899px) {
  .hero { grid-template-columns: minmax(0, 1fr); }
  .hero-status { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); min-width: 0; }
  .pill { padding: 7px 12px; gap: 10px; font-size: 0.84rem; line-height: 1.25; }
}
</style>
