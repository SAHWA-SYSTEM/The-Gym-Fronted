<template>

    <div class="top-bar">
      <button type="button" class="back-btn" @click="emit('back')">
        <svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        {{ t.backToTrainersBtn }}
      </button>
    </div>

    <!-- HERO (#tutorial-1) -->
    <section id="tutorial-1" class="trainer-hero-card">
      <div class="hero-bg" :style="{ backgroundImage: `url(${trainer.avatar})` }"></div>
      <div class="hero-overlay"></div>

      <div class="hero-content-flex">
        <div class="trainer-logo-box">
          <img :src="trainer.avatar" :alt="trainer.name" />
        </div>

        <div class="hero-texts">
          <div class="badge-row">
            <span class="badge">{{ trainer.specialty }}</span>
            <span v-if="isAssigned" class="status-badge open"><i></i>{{ t.assignedBadge }}</span>
          </div>

          <h1>{{ trainer.name }}</h1>

          <p class="hero-address">{{ t.trainerSelectedDesc }}</p>
        </div>
      </div>
    </section>

    <!-- INDICADORES -->
    <section class="kpi-grid three">
      <article class="kpi-card">
        <div class="kpi-icon accent">
          <svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/></svg>
        </div>
        <div class="kpi-body">
          <strong>{{ trainer.routines ? trainer.routines.length : 0 }}</strong>
          <span>{{ t.kpiLibrary }}</span>
        </div>
      </article>

      <article class="kpi-card">
        <div class="kpi-icon success">
          <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
        </div>
        <div class="kpi-body">
          <strong>{{ activeDays }}</strong>
          <span>{{ t.kpiActiveDays }}</span>
        </div>
      </article>

      <article class="kpi-card">
        <div class="kpi-icon warning">
          <svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>
        </div>
        <div class="kpi-body">
          <strong>{{ completedCount }}/{{ plannedCount }}</strong>
          <span>{{ t.kpiCompleted }}</span>
        </div>
      </article>
    </section>

    <div class="dashboard-grid">

      <!-- IZQUIERDA: PLAN SEMANAL -->
      <div class="left-column">

        <!-- SELECTOR DE DÍAS (#tutorial-5) -->
        <section id="tutorial-5" class="panel-box day-selector-box">
          <header class="card-header">
            <div class="card-header-icon">
              <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            </div>
            <div class="card-header-copy">
              <span class="card-eyebrow">{{ trainer.name }}</span>
              <h3>{{ t.weekPlanTitle }}</h3>
            </div>
          </header>

          <div class="day-chips-strip">
            <button
              v-for="dia in dayKeys"
              :key="dia"
              type="button"
              class="day-strip-chip"
              :class="{ active: day === dia, 'is-rest': plan[dia].isRest, 'has-routines': !plan[dia].isRest && plan[dia].routines.length }"
              @click="emit('update:day', dia)"
            >
              <span class="strip-day-label">{{ t.daysShort[dia] || dia }}</span>
              <span class="strip-dot"></span>
            </button>
          </div>
        </section>

        <!-- DETALLE DEL DÍA -->
        <section
          class="panel-box day-detail-card"
          :class="{ 'is-drop-target': draggingItem }"
          @dragover.prevent
          @drop="onDropToDay($event, day)"
        >
          <!-- HEADER (#tutorial-6) -->
          <header id="tutorial-6" class="card-header day-detail-header">
            <div class="card-header-icon success">
              <svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/></svg>
            </div>
            <div class="card-header-copy">
              <h3>{{ t.days[day] || day }}</h3>
            </div>

            <label class="rest-toggle" :class="{ on: plan[day].isRest }">
              <input type="checkbox" v-model="plan[day].isRest" @change="onToggleRest(day)" />
              <span>{{ t.restDayLabel }}</span>
            </label>
          </header>

          <!-- DESCANSO (#tutorial-8) -->
          <div id="tutorial-8" v-if="plan[day].isRest" class="state-box">
            <span class="empty-icon">
              <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            </span>
            <h3>{{ t.restDayBoxTitle }}</h3>
            <p>{{ t.restDayBoxText }}</p>
          </div>

          <div v-else-if="!plan[day].routines.length" class="state-box dashed">
            <span class="empty-icon">
              <svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            </span>
            <p>{{ t.dropHint }}</p>
          </div>

          <!-- RUTINAS DEL DÍA (#tutorial-7) -->
          <div id="tutorial-7" v-else class="routines-grid">
            <article
              v-for="routine in plan[day].routines"
              :key="routine.instanceId || routine.id"
              class="routine-card"
              :class="{ 'completed-routine': routine.completed }"
            >
              <div class="card-media">
                <img :src="getRoutineMediaSrc(routine)" :alt="routine.name" loading="lazy" @error="onImgError($event, 800)" />
                <div class="media-overlay"></div>
                <div class="badge-container">
                  <span class="badge-level">{{ translateLevel(routine.level) }}</span>
                  <span class="badge-goal">{{ routine.target }}</span>
                </div>
                <div v-if="routine.completed" class="status-badge-overlay">
                  <span>✓ {{ t.completedLabel }}</span>
                </div>
              </div>

              <div class="card-body">
                <h3 class="card-title-routine">{{ routine.name }}</h3>
                <p class="routine-desc">{{ getRoutineDescription(routine) }}</p>

                <div class="card-footer-actions">
                  <button type="button" class="btn-explore" @click="viewRoutineDetails(routine)">
                    {{ t.viewDetails }}
                  </button>

                  <label class="complete-checkbox-label" @click.stop>
                    <input type="checkbox" v-model="routine.completed" />
                    <span>{{ routine.completed ? t.doneLabel : t.completeLabel }}</span>
                  </label>
                </div>
              </div>
            </article>
          </div>
        </section>
      </div>

      <!-- DERECHA: ENTRENADOR + BIBLIOTECA (#tutorial-4) -->
      <aside id="tutorial-4" class="right-column">

        <section class="panel-box contact-card">
          <header class="card-header">
            <div class="card-header-icon">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg>
            </div>
            <div class="card-header-copy">
              <span class="card-eyebrow">{{ t.contactTag }}</span>
              <h3>{{ trainer.name }}</h3>
            </div>
          </header>

          <p v-if="trainer.bio" class="bio-text">{{ trainer.bio }}</p>

          <ul v-if="trainer.phone || trainer.email" class="contact-list">
            <li v-if="trainer.phone">
              <span class="contact-ico"><svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8.01 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z"/></svg></span>
              <div>
                <small>{{ t.phone }}</small>
                <a :href="telUrl(trainer)">{{ trainer.phone }}</a>
              </div>
            </li>
            <li v-if="trainer.email">
              <span class="contact-ico"><svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/><path d="m4 7 8 6 8-6"/></svg></span>
              <div>
                <small>{{ t.emailLabel }}</small>
                <a :href="`mailto:${trainer.email}`">{{ trainer.email }}</a>
              </div>
            </li>
          </ul>
        </section>

        <section class="panel-box library-panel">
          <header class="card-header">
            <div class="card-header-icon warning">
              <svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/></svg>
            </div>
            <div class="card-header-copy">
              <h3>{{ t.libraryTitle }}</h3>
              <p class="box-sub">{{ t.librarySub }}</p>
            </div>
          </header>

          <label class="search-box small">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input v-model="trainerFilterText" type="search" :placeholder="t.searchPlaceholder" :aria-label="t.searchPlaceholder" />
          </label>

          <div class="library-list custom-scrollbar">
            <div
              v-for="routine in filteredTrainerRoutines"
              :key="routine.id"
              class="mini-routine-card"
              draggable="true"
              @dragstart="onDragStart($event, routine)"
              @dragend="draggingItem = null"
              @click="viewRoutineDetails(routine)"
            >
              <img
                class="mini-thumb"
                :src="getRoutineMediaSrc(routine)"
                :alt="routine.name"
                loading="lazy"
                @error="onImgError($event, 200)"
              />
              <div class="mini-info">
                <span class="mini-name" :title="routine.name">{{ routine.name }}</span>
                <div class="mini-badges-row">
                  <span class="mini-level-badge">{{ translateLevel(routine.level) }}</span>
                  <span class="mini-cat-badge">{{ routine.target }}</span>
                </div>
              </div>

              <button type="button" class="add-to-day-btn" :class="{ open: openAddMenuId === routine.id }" @click="toggleAddMenu(routine.id, $event)">
                <span>{{ t.addToDayBtn }}</span>
                <svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
              </button>

              <div v-if="openAddMenuId === routine.id" class="add-day-row" @click.stop>
                <button v-for="day in dayKeys" :key="day" type="button" :disabled="plan[day].isRest" @click="addRoutineToDay(day, routine)">
                  {{ t.daysShort[day] || day }}
                </button>
              </div>
            </div>

            <div v-if="!filteredTrainerRoutines.length" class="empty-hint">
              <p>{{ t.noTrainerRoutines }}</p>
            </div>
          </div>
        </section>
      </aside>
    </div>
</template>

<script setup>
/**
 * Planificador semanal de un entrenador (vista 2 de TrainerRoutines.vue): días, rutinas del día,
 * contacto y biblioteca con arrastrar y soltar. El plan y el día seleccionado viven en el padre
 * (se conservan al cambiar de entrenador); el resto del estado es local de esta vista.
 * Componente de varias raíces a propósito: sus secciones son hijas directas de .trainers-container
 * (flex con gap) en el padre, igual que antes de separarlo.
 */
import { ref, computed } from 'vue';
import { telUrl } from './trainerRoutines.utils.js';

const props = defineProps({
  trainer: { type: Object, required: true },
  isAssigned: { type: Boolean, default: false },
  /** Plan semanal reactivo del padre: { monday: { isRest, routines: [] }, ... } */
  plan: { type: Object, required: true },
  day: { type: String, default: 'monday' },
  t: { type: Object, required: true },
  getRoutineMediaSrc: { type: Function, required: true },
  getRoutineDescription: { type: Function, required: true },
  translateLevel: { type: Function, required: true },
  viewRoutineDetails: { type: Function, required: true }
});
const emit = defineEmits(['back', 'notify', 'update:day']);

const dayKeys = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const trainerFilterText = ref('');
const openAddMenuId = ref(null);
const draggingItem = ref(null);

const filteredTrainerRoutines = computed(() => {
  if (!props.trainer || !props.trainer.routines) return [];
  return props.trainer.routines.filter((r) =>
    r.name.toLowerCase().includes(trainerFilterText.value.toLowerCase())
  );
});

const activeDays = computed(
  () => dayKeys.filter((d) => !props.plan[d].isRest && props.plan[d].routines.length).length
);
const plannedCount = computed(() => dayKeys.reduce((sum, d) => sum + props.plan[d].routines.length, 0));
const completedCount = computed(() =>
  dayKeys.reduce((sum, d) => sum + props.plan[d].routines.filter((r) => r.completed).length, 0)
);

const toggleAddMenu = (id, event) => {
  event.stopPropagation();
  openAddMenuId.value = openAddMenuId.value === id ? null : id;
};

const addRoutineToDay = (day, routine) => {
  props.plan[day].routines.push({ ...routine, instanceId: Date.now() + Math.random(), completed: false });
  openAddMenuId.value = null;
  emit('notify', `${props.t.addedOk} ${props.t.days[day] || day}`, 'success', 2500);
};

const onToggleRest = (day) => {
  if (props.plan[day].isRest) {
    props.plan[day].routines = [];
  }
};

const onDragStart = (event, routine) => {
  draggingItem.value = routine;
  event.dataTransfer.setData('text/plain', JSON.stringify(routine));
};

const onDropToDay = (event, day) => {
  event.preventDefault();
  if (draggingItem.value && !props.plan[day].isRest) {
    addRoutineToDay(day, draggingItem.value);
  }
  draggingItem.value = null;
};

const onImgError = (event) => {
  event.target.src = ``;
};
</script>

<style scoped>
/* Plan asignado por el entrenador (AssignedPlans) */
* { box-sizing: border-box; }
button, input, select { font: inherit; }
svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* =========================================================
   BASE
========================================================= */
/* =========================================================
   BOTONES
========================================================= */
.btn-primary svg,
.btn-ghost svg,
.btn-lock svg { width: 16px; height: 16px; flex: none; }
button:focus-visible,
a:focus-visible,
input:focus-visible,
select:focus-visible,
[role='link']:focus-visible {
  outline: 2px solid var(--hl);
  outline-offset: 2px;
}
/* =========================================================
   HERO (LISTADO)
========================================================= */
.hero-main h1 { font-family: var(--ff-font-heading); font-size: var(--m-title-size); font-weight: 600; line-height: 1.08; letter-spacing: 0.5px; text-transform: uppercase; margin: 0;
  color: var(--title); }
.hero-main h1 span {
  color: var(--hl);
  text-shadow: 0 0 36px var(--hl-line);
}
.hero-main p {
  max-width: 560px;
  margin: 14px 0 0;
  color: var(--text2);
  font-size: 0.875rem;
  line-height: 1.6;
}
.hero-base-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero-base-copy small {
  color: var(--hl);
  font-size: 0.5938rem;
  font-weight: 800;
  letter-spacing: 1px;
  text-transform: uppercase;
}
.hero-base-copy strong {
  overflow: hidden;
  color: #fff;
  font-size: 0.9062rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* =========================================================
   INDICADORES
========================================================= */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.kpi-grid.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.kpi-card {
  --tint: rgba(255, 255, 255, 0.7);

  position: relative;
  min-width: 0;
  overflow: hidden;
  padding: 20px 22px;
  display: flex;
  align-items: center;
  gap: 16px;
  background:
    radial-gradient(180px 90px at 0% 0%, color-mix(in srgb, var(--tint) 12%, transparent), transparent 75%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), transparent 60%),
    var(--card);
  border: 1px solid var(--line);
  border-radius: 20px;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.24);
  transition: transform 0.25s var(--ease), border-color 0.25s ease, box-shadow 0.25s ease;
}
.kpi-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 22px;
  right: 22px;
  height: 2px;
  border-radius: 0 0 4px 4px;
  background: linear-gradient(90deg, var(--tint), transparent);
  opacity: 0.85;
}
.kpi-card:nth-child(1) { --tint: var(--hl); }
.kpi-card:nth-child(2) { --tint: var(--m-green); }
.kpi-card:nth-child(4),
.kpi-grid.three .kpi-card:nth-child(3) { --tint: color-mix(in srgb, var(--m-orange) 80%, #000); }
.kpi-card:hover {
  transform: translateY(-4px);
  border-color: color-mix(in srgb, var(--tint) 40%, transparent);
  box-shadow: 0 22px 46px rgba(0, 0, 0, 0.34);
}
.kpi-icon {
  width: 50px;
  height: 50px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.78);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--line);
  border-radius: 15px;
}
.kpi-icon.accent { color: var(--hl); background: var(--hl-soft); border-color: var(--hl-line); }
.kpi-icon.success { color: var(--green); background: color-mix(in srgb, color-mix(in srgb, var(--m-green) 75%, #000) 10%, transparent); border-color: color-mix(in srgb, color-mix(in srgb, var(--m-green) 75%, #000) 28%, transparent); }
.kpi-icon.warning { color: color-mix(in srgb, var(--m-orange) 80%, #000); background: color-mix(in srgb, color-mix(in srgb, var(--m-orange) 80%, #000) 10%, transparent); border-color: color-mix(in srgb, color-mix(in srgb, var(--m-orange) 80%, #000) 28%, transparent); }
.kpi-icon svg { width: 22px; height: 22px; stroke-width: 1.8; }
.kpi-body { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.kpi-body strong {
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 2.125rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.3px;
}
.kpi-body span {
  color: var(--text3);
  font-size: 0.625rem;
  font-weight: 800;
  letter-spacing: 0.7px;
  line-height: 1.3;
  text-transform: uppercase;
}
/* =========================================================
   BARRA DE EXPLORACIÓN
========================================================= */
.search-box {
  min-width: 0;
  height: 46px;
  flex: 1;
  padding: 0 8px 0 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid var(--line2);
  border-radius: 13px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.search-box.small { height: 42px; flex: none; }
.search-box:focus-within {
  border-color: var(--hl);
  box-shadow: 0 0 0 3px var(--hl-soft);
}
.search-box > svg { width: 18px; height: 18px; flex: none; color: var(--text3); }
.search-box input {
  min-width: 0;
  flex: 1;
  height: 100%;
  color: #fff;
  font-size: 0.875rem;
  background: transparent;
  border: 0;
  outline: none;
}
.search-box.small input { font-size: 0.8125rem; }
.search-box input::placeholder { color: var(--text3); }
.search-box input::-webkit-search-cancel-button { display: none; }
.select-box span {
  color: var(--text3);
  font-size: 0.625rem;
  font-weight: 800;
  letter-spacing: 0.6px;
  text-transform: uppercase;
}
.select-box select {
  height: 100%;
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  background: transparent;
  border: 0;
  outline: none;
  cursor: pointer;
  color-scheme: dark;
}
.select-box select option { background: var(--m-bg); }
.view-toggle button {
  width: 38px;
  display: grid;
  place-items: center;
  color: var(--text3);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
  transition: background 0.2s ease, color 0.2s ease;
}
.view-toggle button svg { width: 17px; height: 17px; }
.view-toggle button:hover { color: #fff; }
.view-toggle button.active { color: var(--ui-on-primary, #0a0a0a); background: var(--hl); }
.chip svg { width: 14px; height: 14px; }
.results-bar b { color: #fff; }
/* =========================================================
   BLOQUES
========================================================= */
.block-head h2 {
  margin: 0;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 1.5rem;
  font-weight: 600;
  letter-spacing: 0.2px;
}
.block-head p { margin: 5px 0 0; color: var(--text3); font-size: 0.7812rem; }
/* =========================================================
   TARJETA: ENTRENADOR ASIGNADO
========================================================= */
.home-media img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s var(--ease);
}
.home-card:hover .home-media img { transform: scale(1.04); }
.home-title h3 {
  margin: 0;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 1.625rem;
  font-weight: 600;
}
.bio-text { margin: 0; color: var(--text2); font-size: 0.8125rem; line-height: 1.65; }
/* =========================================================
   TARJETAS DE ENTRENADORES
========================================================= */
.trainer-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.6s var(--ease), filter 0.3s ease;
}
.trainer-card:hover .trainer-media img { transform: scale(1.06); }
.trainer-card.locked .trainer-media img { filter: brightness(0.7) saturate(0.85); }
.open-badge i {
  width: 6px;
  height: 6px;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 0 8px #fff;
  animation: pulse 1.6s ease-in-out infinite;
}
.loc-badge svg { width: 12px; height: 12px; flex: none; }
.plus-badge svg { width: 12px; height: 12px; }
.trainer-body h3 {
  margin: 0;
  overflow: hidden;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 1.1875rem;
  font-weight: 600;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta li {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: var(--text2);
  font-size: 0.7812rem;
  line-height: 1.45;
}
.meta li svg { width: 15px; height: 15px; margin-top: 1px; flex: none; color: var(--hl); }
.meta li span { min-width: 0; overflow-wrap: anywhere; }
/* Lista */
/* =========================================================
   PAGINACIÓN
========================================================= */
.pager-btns button {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  color: #fff;
  cursor: pointer;
  background: var(--surface);
  border: 1px solid var(--line2);
  border-radius: 12px;
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s var(--ease);
}
.pager-btns button svg { width: 17px; height: 17px; }
.pager-btns button:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--hl-line); transform: translateY(-1px); }
.pager-btns button:disabled { color: var(--text3); cursor: not-allowed; opacity: 0.55; }
/* =========================================================
   VACÍO
========================================================= */
.empty-state,
.state-box {
  padding: 56px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
  background: var(--surface);
  border: 1.5px dashed var(--line2);
  border-radius: 22px;
}
.state-box { padding: 48px 20px; border-style: solid; border-color: var(--line); }
.state-box.dashed { border-style: dashed; border-color: var(--line2); }
.empty-icon {
  width: 64px;
  height: 64px;
  display: grid;
  place-items: center;
  color: var(--hl);
  background: var(--hl-soft);
  border: 1px solid var(--hl-line);
  border-radius: 20px;
}
.empty-icon svg { width: 28px; height: 28px; }
.empty-state h3,
.state-box h3 {
  margin: 4px 0 0;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 1.25rem;
  font-weight: 600;
}
.empty-state p,
.state-box p {
  max-width: 360px;
  margin: 0 0 4px;
  color: var(--text2);
  font-size: 0.8125rem;
  line-height: 1.6;
}
/* =========================================================
   VISTA 2: BARRA SUPERIOR + HERO
========================================================= */
.top-bar { display: flex; align-items: center; justify-content: space-between; }
.back-btn {
  height: 40px;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--title);
  cursor: pointer;
  background: var(--surface);
  border: 1px solid var(--line2);
  border-radius: 12px;
  font-size: 0.7812rem;
  font-weight: 700;
  transition: background 0.2s ease, transform 0.2s var(--ease), border-color 0.2s ease;
}
.back-btn svg { width: 16px; height: 16px; }
.back-btn:hover { background: var(--surface-hover); border-color: var(--hl-line); transform: translateX(-2px); }
.trainer-hero-card {
  position: relative;
  min-height: 240px;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  padding: 32px;
  border: 1px solid var(--line2);
  border-radius: 26px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.trainer-hero-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  z-index: 3;
  background: linear-gradient(90deg, var(--hl), transparent 70%);
}
.hero-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  filter: brightness(0.5) saturate(1.05) blur(6px);
  transform: scale(1.1);
}
.hero-overlay {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(520px 260px at 100% 0%, var(--hl-mid), transparent 70%),
    linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, var(--m-bg) 55%, #000) 10%, transparent) 10%, color-mix(in srgb, color-mix(in srgb, var(--m-bg) 55%, #000) 94%, transparent) 100%);
}
.hero-content-flex {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  align-items: flex-end;
  gap: 22px;
}
.trainer-logo-box {
  width: 96px;
  height: 96px;
  flex: none;
  overflow: hidden;
  background: var(--m-bg);
  border: 2px solid rgba(255, 255, 255, 0.22);
  border-radius: 24px;
  box-shadow: 0 0 0 5px var(--hl-soft), 0 14px 30px rgba(0, 0, 0, 0.6);
}
.trainer-logo-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero-texts { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 10px; }
.badge-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.badge {
  padding: 5px 12px;
  color: var(--hl);
  background: var(--hl-soft);
  border: 1px solid var(--hl-line);
  border-radius: 999px;
  backdrop-filter: blur(8px);
  font-size: 0.6875rem;
  font-weight: 800;
  letter-spacing: 0.4px;
}
.status-badge {
  padding: 5px 12px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #fff;
  background: color-mix(in srgb, color-mix(in srgb, var(--m-red) 85%, #000) 88%, transparent);
  border-radius: 999px;
  backdrop-filter: blur(8px);
  font-size: 0.6875rem;
  font-weight: 800;
}
.status-badge.open { background: color-mix(in srgb, color-mix(in srgb, var(--m-green) 75%, #000) 92%, transparent); }
.status-badge i {
  width: 6px;
  height: 6px;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 0 8px #fff;
  animation: pulse 1.6s ease-in-out infinite;
}
.hero-texts h1 { font-family: var(--ff-font-heading); font-size: var(--m-title-size); font-weight: 600; line-height: 1.08; letter-spacing: 0.5px; text-transform: uppercase; margin: 0;
  color: #fff;
  
  
  
  
  
  
  overflow-wrap: anywhere; }
.hero-address { margin: 0; color: rgba(255, 255, 255, 0.78); font-size: 0.8438rem; line-height: 1.5; }
/* =========================================================
   VISTA 2: DASHBOARD
========================================================= */
.dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 22px;
  align-items: start;
}
.left-column,
.right-column {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 22px;
}
@media (min-width: 1101px) {
.right-column { position: sticky; top: 88px; }
}
.panel-box {
  min-width: 0;
  padding: 24px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), transparent 38%), var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  box-shadow: 0 16px 38px rgba(0, 0, 0, 0.24);
  transition: border-color 0.2s ease;
}
.panel-box:hover { border-color: var(--line2); }
.card-header { margin-bottom: 18px; display: flex; align-items: center; gap: 13px; }
.card-header-icon {
  width: 40px;
  height: 40px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--hl);
  background: var(--hl-soft);
  border: 1px solid var(--hl-line);
  border-radius: 12px;
}
.card-header-icon.success { color: var(--green); background: color-mix(in srgb, color-mix(in srgb, var(--m-green) 75%, #000) 10%, transparent); border-color: color-mix(in srgb, color-mix(in srgb, var(--m-green) 75%, #000) 28%, transparent); }
.card-header-icon.warning { color: var(--amber); background: color-mix(in srgb, color-mix(in srgb, var(--m-orange) 80%, #000) 9%, transparent); border-color: color-mix(in srgb, color-mix(in srgb, var(--m-orange) 80%, #000) 28%, transparent); }
.card-header-icon svg { width: 19px; height: 19px; }
.card-header-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.card-eyebrow {
  overflow: hidden;
  color: var(--hl);
  font-size: 0.6875rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-header h3 {
  margin: 0;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.box-sub { margin: 0; color: var(--text3); font-size: 0.75rem; }
/* Selector de días */
.day-chips-strip {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
  width: 100%;
}
.day-strip-chip {
  padding: 10px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  color: var(--text2);
  font-size: 0.7812rem;
  font-weight: 700;
  cursor: pointer;
  background: var(--surface);
  border: 1px solid var(--line2);
  border-radius: 12px;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.2s var(--ease);
}
.day-strip-chip:hover { color: #fff; background: var(--surface-hover); border-color: var(--hl-line); transform: translateY(-1px); }
.day-strip-chip.active {
  color: var(--color-texto-botones, #0a0a0a);
  background: var(--color-botones, var(--hl));
  border-color: var(--color-botones, var(--hl));
  box-shadow: 0 8px 20px color-mix(in srgb, var(--hl) 25%, transparent);
}
.strip-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: 0.25; }
.day-strip-chip.has-routines .strip-dot { background: var(--green); opacity: 1; box-shadow: 0 0 6px var(--green); }
.day-strip-chip.is-rest { opacity: 0.6; }
.day-strip-chip.is-rest.active { opacity: 1; }
/* Detalle del día */
.day-detail-card { min-height: 320px; }
.day-detail-card.is-drop-target { border-color: var(--hl-line); box-shadow: 0 16px 38px rgba(0, 0, 0, 0.24), 0 0 0 3px var(--hl-soft); }
.rest-toggle {
  padding: 8px 13px;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--text2);
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  background: var(--surface);
  border: 1px solid var(--line2);
  border-radius: 999px;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}
.rest-toggle:hover { background: var(--surface-hover); }
.rest-toggle.on { color: #fff; background: var(--hl-mid); border-color: var(--hl-line); }
.rest-toggle input { accent-color: var(--hl); }
.routines-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
.routine-card {
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  transition: border-color 0.2s ease, transform 0.3s var(--ease);
}
.routine-card:hover { border-color: var(--hl-line); transform: translateY(-3px); }
.routine-card.completed-routine { border-color: color-mix(in srgb, var(--m-green) 40%, transparent); }
.routine-card.completed-routine .card-media img { filter: grayscale(0.4) brightness(0.8); }
.card-media { position: relative; height: 130px; width: 100%; background: #000; }
.card-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
.media-overlay { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0, 0, 0, 0.1) 0%, color-mix(in srgb, var(--m-bg) 85%, transparent) 100%); }
.badge-container { position: absolute; top: 8px; left: 8px; display: flex; flex-wrap: wrap; gap: 4px; }
.badge-level {
  padding: 3px 8px;
  color: var(--color-texto-botones, #0a0a0a);
  background: var(--color-botones, var(--hl));
  border-radius: 999px;
  font-size: 0.5938rem;
  font-weight: 800;
  text-transform: uppercase;
}
.badge-goal {
  padding: 3px 8px;
  color: #fff;
  background: rgba(0, 0, 0, 0.6);
  border-radius: 999px;
  font-size: 0.5938rem;
  font-weight: 700;
}
.status-badge-overlay {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 3px 9px;
  color: #fff;
  background: color-mix(in srgb, color-mix(in srgb, var(--m-green) 75%, #000) 92%, transparent);
  border-radius: 999px;
  font-size: 0.625rem;
  font-weight: 800;
}
.card-body { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 8px; flex: 1; justify-content: space-between; }
.card-title-routine {
  margin: 0;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.25;
}
.routine-desc { margin: 0; color: var(--text2); font-size: 0.75rem; line-height: 1.5; }
.card-footer-actions {
  margin-top: 4px;
  padding-top: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-top: 1px solid var(--line);
}
.btn-explore {
  padding: 0;
  color: var(--hl);
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  background: transparent;
  border: 0;
}
.btn-explore:hover { text-decoration: underline; }
.complete-checkbox-label { display: flex; align-items: center; gap: 6px; color: var(--text2); font-size: 0.75rem; font-weight: 600; cursor: pointer; }
.complete-checkbox-label input { accent-color: var(--m-green); }
/* Contacto */
.contact-card { border-color: var(--hl-line); box-shadow: 0 16px 38px rgba(0, 0, 0, 0.28), 0 0 0 1px var(--hl-soft); }
.contact-card .bio-text { margin-bottom: 14px; }
.contact-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; }
.contact-list li {
  padding: 11px 0;
  display: flex;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid var(--line);
}
.contact-list li:first-child { padding-top: 0; }
.contact-list li:last-child { padding-bottom: 0; border-bottom: 0; }
.contact-ico {
  width: 34px;
  height: 34px;
  flex: none;
  display: grid;
  place-items: center;
  color: var(--text2);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.contact-ico svg { width: 15px; height: 15px; }
.contact-list li > div { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.contact-list small { color: var(--text3); font-size: 0.6562rem; font-weight: 700; }
.contact-list a {
  overflow: hidden;
  color: var(--title);
  font-size: 0.8125rem;
  font-weight: 600;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.contact-list a:hover { color: var(--hl); }
/* Biblioteca */
.library-panel { display: flex; flex-direction: column; }
.library-panel .search-box { margin-bottom: 14px; }
.library-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 46vh;
  padding-right: 4px;
  overflow-y: auto;
}
.custom-scrollbar { scrollbar-width: thin; scrollbar-color: var(--line2) transparent; }
.custom-scrollbar::-webkit-scrollbar { width: 6px; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: var(--line2); border-radius: 999px; }
.mini-routine-card {
  padding: 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  cursor: grab;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s var(--ease);
}
.mini-routine-card:hover { background: var(--surface-hover); border-color: var(--hl-line); transform: translateY(-1px); }
.mini-routine-card:active { cursor: grabbing; }
.mini-thumb { width: 46px; height: 46px; flex: none; object-fit: cover; background: #000; border-radius: 10px; }
.mini-info { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 4px; }
.mini-name {
  display: block;
  overflow: hidden;
  color: var(--title);
  font-size: 0.8125rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mini-badges-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.mini-level-badge {
  padding: 1px 7px;
  color: var(--color-texto-botones, #0a0a0a);
  background: var(--color-botones, var(--hl));
  border-radius: 999px;
  font-size: 0.5625rem;
  font-weight: 800;
  text-transform: uppercase;
}
.mini-cat-badge { color: var(--hl); font-size: 0.6875rem; font-weight: 700; }
.add-to-day-btn {
  height: 32px;
  padding: 0 11px;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--hl);
  font-size: 0.7188rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  background: var(--hl-soft);
  border: 1px solid var(--hl-line);
  border-radius: 9px;
  transition: background 0.2s ease;
}
.add-to-day-btn svg { width: 12px; height: 12px; transition: transform 0.2s ease; }
.add-to-day-btn.open svg { transform: rotate(180deg); }
.add-to-day-btn:hover { background: var(--hl-mid); }
.add-day-row { width: 100%; padding-top: 10px; display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; border-top: 1px solid var(--line); }
.add-day-row button {
  height: 32px;
  color: var(--title);
  font-size: 0.6875rem;
  font-weight: 700;
  cursor: pointer;
  background: var(--surface);
  border: 1px solid var(--line2);
  border-radius: 8px;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.add-day-row button:hover:not(:disabled) { background: var(--hl); border-color: var(--hl); color: var(--ui-on-primary, #0a0a0a); }
.add-day-row button:disabled { color: var(--text3); cursor: not-allowed; opacity: 0.45; }
.empty-hint { padding: 22px 0; color: var(--text3); font-size: 0.7812rem; text-align: center; }
.empty-hint p { margin: 0; }
/* =========================================================
   RESPONSIVE
========================================================= */
@media (max-width: 1100px) {
.dashboard-grid { grid-template-columns: minmax(0, 1fr); }
.right-column { position: static; }
}
@media (max-width: 900px) {
.kpi-card { padding: 18px; gap: 13px; }
}
@media (max-width: 860px) {
.hero-content-flex { flex-wrap: wrap; align-items: flex-start; }
}
@media (max-width: 760px) {
.kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
}
@media (max-width: 680px) {
.hero-main p { font-size: 0.8125rem; }
.hero-actions > * { flex: 1; }
.kpi-grid { gap: 9px; }
.kpi-grid.three .kpi-card:first-child { grid-column: 1 / -1; }
.kpi-card {
    padding: 16px 14px;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    border-radius: 17px;
  }
.kpi-grid.three .kpi-card:first-child { flex-direction: row; align-items: center; }
.kpi-card::before { left: 14px; right: 14px; }
.kpi-icon { width: 38px; height: 38px; border-radius: 12px; }
.kpi-icon svg { width: 18px; height: 18px; }
.kpi-body { gap: 5px; }
.kpi-body strong { font-size: 1.75rem; }
.kpi-body span { font-size: 0.5938rem; }
.search-box { flex: 1 1 100%; }
.select-box select { width: 100%; min-width: 0; }
.block-head h2 { font-size: 1.25rem; }
.home-title h3 { font-size: 1.375rem; }
.trainers-grid.list .trainer-body h3 { font-size: 1rem; }
.trainers-grid.list .bio-text { display: none; }
/* Planificador */
.trainer-hero-card { min-height: 0; padding: 20px 16px; border-radius: 20px; }
.hero-content-flex { flex-direction: column; gap: 14px; }
.trainer-logo-box { width: 68px; height: 68px; border-radius: 18px; }
.panel-box { padding: 18px 16px; border-radius: 18px; }
.left-column, .right-column { gap: 16px; }
.day-chips-strip {
    display: flex;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    padding-bottom: 6px;
    gap: 6px;
    scrollbar-width: none;
  }
.day-chips-strip::-webkit-scrollbar { display: none; }
.day-strip-chip { flex: 0 0 68px; scroll-snap-align: start; min-height: 52px; }
.day-detail-header { flex-wrap: wrap; }
.routines-grid { grid-template-columns: 1fr; }
}
@media (max-width: 480px) {
.mini-routine-card { align-items: flex-start; }
.add-day-row { grid-template-columns: repeat(4, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after {
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
@keyframes pulse {
  0%, 100% { transform: scale(0.9); opacity: 0.8; }
  50% { transform: scale(1.3); opacity: 1; }
}
</style>
