<script setup lang="ts">
import DashLibreta from '@/components/GYM/Dashboard/DashLibreta.vue';
import { BIOMETRIA } from '@/config/funciones';
// Dashboard de Recepción: entradas del día, control de acceso, accesos directos,
// accesos recientes, membresías por vencer, ubicación y horarios.
import { computed, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import HeadingAdmin from './HeadingGYM_RECEPCIONIST.vue';
import { ventanaDiferida } from '@/utils/ventanaDiferida';
import DashHero from '@/components/GYM/Dashboard/DashHero.vue';
import DashPanel from '@/components/GYM/Dashboard/DashPanel.vue';
import DashPeopleList from '@/components/GYM/Dashboard/DashPeopleList.vue';
import DashAsistencias from '@/components/GYM/Dashboard/DashAsistencias.vue';
import FfButton from '@/components/ui/FfButton.vue';
import DashQuickGrid from '@/components/GYM/Dashboard/DashQuickGrid.vue';
import DashMapPanel from '@/components/GYM/Dashboard/DashMapPanel.vue';
import DashActionCard from '@/components/GYM/Dashboard/DashActionCard.vue';
import DashRankingMascotas from '@/components/GYM/Dashboard/DashRankingMascotas.vue';
import DashOverlay from '@/components/GYM/Dashboard/DashOverlay.vue';
import { DASH_ICONS as I, type DashQuickAction } from '@/components/GYM/Dashboard/dashTypes';
import '@/components/GYM/Dashboard/dashboard.css';
import { weekTotal } from '@/composables/gym/dashboard/dashboardApi';
import { useDashLang } from '@/composables/gym/dashboard/useDashLang';
import { useAccountStatus } from '@/composables/gym/dashboard/useAccountStatus';
import { useBranchMap } from '@/composables/gym/dashboard/useBranchMap';
import { useReceptionDashboard } from '@/composables/gym/dashboard/useReceptionDashboard';

// Se descargan al abrirlas.
const AddScheduleModal = ventanaDiferida(() => import('@/components/Modals/GymOpeningHours.vue'));
const ViewScheduleModal = ventanaDiferida(() => import('@/components/Modals/ViewScheduleModal.vue'));
const AccessAttendanceModal = ventanaDiferida(() => import('@/components/Modals/AccessAttendanceModal.vue'));
const Promo = ventanaDiferida(() => import('@/components/GYM/Payments/Promos.vue'));

const ROLE = 'GYM_RECEPCIONIST' as const;
const router = useRouter();
const { t, tx } = useDashLang(ROLE);
const { billingStatus, billingText } = useAccountStatus(ROLE, t, tx);
const dash = useReceptionDashboard(tx);
const { identity, loadingIdentity, identityError, clientsLoaded, accessLoaded, isOpen, horario, todayEntries, week, expiring } = dash;
const weekCount = computed(() => weekTotal(week.value, accessLoaded.value));
const map = useBranchMap(computed(() => identity.value.location));
const { embedUrl, directionsUrl, hasLocation } = map;

const go = (path: string) => router.push(path);

type ModalId = 'add-schedule' | 'view-schedule' | 'promo' | 'scanner' | 'facial';
const activeModal = ref<ModalId | null>(null);
const closeModal = () => { activeModal.value = null; };

const quickActions = computed<DashQuickAction[]>(() => [
  { label: tx('Registrar cliente', 'Register client'), description: tx('Nueva membresía', 'New membership'), route: '/GYM_RECEPCIONIST/register-clients', icon: I.clientAdd },
  { label: tx('Ver clientes', 'View clients'), description: tx('Consultar y editar', 'Search and edit'), route: '/GYM_RECEPCIONIST/view-clients', icon: I.people },
  { label: tx('Registrar pago', 'Register payment'), description: tx('Cobrar membresía', 'Charge membership'), route: '/GYM_RECEPCIONIST/payments', icon: I.money },
  { label: tx('Promociones', 'Promotions'), description: tx('Descuentos activos', 'Active discounts'), modal: 'promo', icon: I.promo },
]);
const runQuickAction = (action: DashQuickAction) => {
  if (action.modal) activeModal.value = action.modal as ModalId;
  else if (action.route) void go(action.route);
};

const accessItems = computed(() => dash.recentAccess.value.map((a, i) => ({
  key: `${i}-${a.name}-${a.time}`, initials: a.initials, name: a.name, text: a.text, meta: a.time, tone: a.type,
})));
const expiringItems = computed(() => expiring.value.map((c) => ({
  key: String(c.id), initials: c.initials, name: c.name, text: `${c.plan} · ${c.due}`, tone: 'warning' as const,
})));

const mapRows = computed(() => {
  const loc = identity.value.location;
  return [
    { label: tx('Dirección', 'Address'), value: map.street.value || tx('Dirección no registrada', 'Address not registered') },
    { label: tx('Colonia', 'Neighborhood'), value: `${loc.neighborhood || tx('Colonia no registrada', 'Neighborhood not registered')} · C.P. ${loc.zip || tx('No registrado', 'Not registered')}` },
    { label: tx('Ciudad', 'City'), value: map.cityLine.value || tx('Municipio y estado no registrados', 'City and state not registered') },
  ];
});

/* Copiar la dirección completa al portapapeles */
const addressCopied = ref(false);
let copyTimer: number | null = null;
const copyAddress = async () => {
  if (!hasLocation.value) return;
  try {
    await navigator.clipboard.writeText(map.fullAddress.value);
    addressCopied.value = true;
    if (copyTimer) window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => { addressCopied.value = false; }, 2000);
  } catch (error) {
    console.warn('No se pudo copiar la dirección.', error);
  }
};
onUnmounted(() => { if (copyTimer) window.clearTimeout(copyTimer); });
</script>

<template>
  <HeadingAdmin :isGymOpen="isOpen !== false" :billingStatus="billingStatus">
    <div class="db">
      <main class="db-main">
        <DashHero
          id="tutorial-step-0"
          :name="identity.name"
          :subtitle="tx('Panel de recepción', 'Reception panel')"
          :logo-url="identity.logoUrl"
          :cover-url="identity.coverUrl"
          :branch="identity.location.branchName"
          :is-open="isOpen"
          :open-label="t.gymAbierto"
          :closed-label="t.gymCerrado"
          :unknown-label="tx('Estado no disponible', 'Status unavailable')"
          :hours="horario"
          :status-title="tx('Estado del gimnasio: solo consulta', 'Gym status: read only')"
          :billing-status="billingStatus"
          :billing-text="billingText"
        />

        <!-- Lo que más se hace en el mostrador: dar acceso. -->
        <section id="tutorial-step-2" class="acceso" :aria-label="t.controlAcceso">
          <DashActionCard large accent :icon="I.qr" :title="t.escanerQr" :text="t.validacionPase" @click="activeModal = 'scanner'" />
          <DashActionCard v-if="BIOMETRIA" large :icon="I.face" :title="t.asistenciaFacial" :text="tx('Identifica al socio con la cámara', 'Identify the member with the camera')" @click="activeModal = 'facial'" />
        </section>

        <DashQuickGrid id="rec-step-quick" :actions="quickActions" role="group" :aria-label="tx('Acciones rápidas', 'Quick actions')" @run="runQuickAction" />

        <section class="db-grid-2">
          <div class="columna">
            <DashPanel id="rec-step-expiring" :title="tx('Membresías por vencer', 'Expiring memberships')" :detalle="clientsLoaded && expiring.length ? tx('Cobra la renovación desde aquí', 'Charge the renewal from here') : ''">
              <DashPeopleList :items="expiringItems" :empty-text="clientsLoaded ? tx('No hay membresías por vencer.', 'No memberships expiring.') : tx('No se pudieron cargar las membresías.', 'Memberships could not be loaded.')">
                <template #trailing="{ item }">
                  <FfButton tamano="sm" @click="go(`/GYM_RECEPCIONIST/pay/${item.key}`)">{{ tx('Cobrar', 'Charge') }}</FfButton>
                </template>
              </DashPeopleList>
            </DashPanel>
            <section id="tutorial-step-3" class="turnos">
              <h2>{{ t.adminTurnos }}</h2>
              <DashActionCard :icon="I.calendar" :title="t.anadirHorario" :text="t.gestionTurnos" @click="activeModal = 'add-schedule'" />
              <DashActionCard :icon="I.list" :title="t.verHorario" :text="t.calendarioActivo" @click="activeModal = 'view-schedule'" />
            </section>
          </div>
          <DashAsistencias id="tutorial-step-1" :hoy="todayEntries" :semana="weekCount" :week="week" :cargado="accessLoaded" />
        </section>

        <DashLibreta :role="ROLE" :sede-id="dash.sedeId()" />

        <DashRankingMascotas :role="ROLE" :sede-id="dash.sedeId()" />

        <section class="db-grid-2">
          <DashPanel id="rec-step-access" :title="tx('Accesos recientes', 'Recent access')">
            <template #actions><button type="button" class="db-link" @click="go('/GYM_RECEPCIONIST/view-clients')">{{ tx('Ver clientes', 'View clients') }}</button></template>
            <DashPeopleList :items="accessItems" :empty-text="tx('Sin accesos registrados esta semana.', 'No access recorded this week.')" />
          </DashPanel>
          <DashMapPanel
            :title="tx('Ubicación de la sucursal', 'Branch location')"
            :branch-name="identity.location.branchName || '—'"
            :rows="mapRows"
            :embed-url="embedUrl"
            :directions-url="directionsUrl"
            :directions-label="tx('Abrir en Google Maps', 'Open in Google Maps')"
            :empty-text="loadingIdentity ? tx('Cargando mapa…', 'Loading map…') : (identityError || tx('Ubicación no registrada para esta sede.', 'Location not registered for this branch.'))"
            :frame-key="`${dash.sedeId()}-${embedUrl}`"
            :expand-labels="[tx('Ampliar mapa', 'Expand map'), tx('Reducir mapa', 'Collapse map')]"
          >
            <template #actions>
              <button type="button" class="copy-btn" :disabled="!hasLocation" :class="{ done: addressCopied }" @click="copyAddress">
                <svg v-if="!addressCopied" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
                <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
                {{ addressCopied ? tx('Copiada', 'Copied') : tx('Copiar dirección', 'Copy address') }}
              </button>
            </template>
          </DashMapPanel>
        </section>
      </main>

      <DashOverlay :open="!!activeModal" @close="closeModal">
        <AddScheduleModal v-if="activeModal === 'add-schedule'" @close="closeModal" />
        <ViewScheduleModal v-if="activeModal === 'view-schedule'" @close="closeModal" />
        <Promo v-if="activeModal === 'promo'" @select-oferta="closeModal" @close="closeModal" />
        <AccessAttendanceModal v-if="activeModal === 'scanner'" mode="scanner" :sede-id="dash.sedeId()" @close="closeModal" @registered="dash.onAttendanceRegistered" />
        <AccessAttendanceModal v-if="activeModal === 'facial'" mode="facial" :sede-id="dash.sedeId()" @close="closeModal" @registered="dash.onAttendanceRegistered" />
      </DashOverlay>
    </div>
  </HeadingAdmin>
</template>

<style scoped>
.acceso { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.6vw, 22px); }
/* Con un solo acceso ocupa todo el ancho, en una franja. */
.acceso:has(> :only-child) { grid-template-columns: minmax(0, 1fr); }
.acceso > :deep(:only-child) { flex-direction: row; align-items: center; justify-content: flex-start; min-height: 116px; }
.turnos { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px; }
.columna { display: flex; flex-direction: column; gap: clamp(16px, 1.6vw, 22px); min-width: 0; }
.columna > :first-child { flex: 1; }
.turnos h2 { grid-column: 1 / -1; margin: 0; color: var(--db-title); font-size: 1.15rem; font-weight: 600; }

.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--db-line-2);
  border-radius: var(--db-radius-sm);
  background: transparent;
  color: var(--db-text);
  font: inherit;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}
.copy-btn:hover:not(:disabled) { background: var(--db-hover); }
.copy-btn:disabled { cursor: not-allowed; opacity: 0.5; }
.copy-btn.done { border-color: var(--db-success); color: var(--db-success); }
.copy-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
