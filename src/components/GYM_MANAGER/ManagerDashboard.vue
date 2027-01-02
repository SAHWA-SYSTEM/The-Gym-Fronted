<script setup lang="ts">
import DashLibreta from '@/components/GYM/Dashboard/DashLibreta.vue';
import DashMeta from '@/components/GYM/Dashboard/DashMeta.vue';
import DashOpiniones from '@/components/GYM/Dashboard/DashOpiniones.vue';
import { BIOMETRIA } from '@/config/funciones';
// Dashboard del Gerente: ocupación y operación de su sucursal, cobranza, actividad y agenda.
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import HeadingAdmin from './HeadingGYM_MANAGER.vue';
import { ventanaDiferida } from '@/utils/ventanaDiferida';
import DashHero from '@/components/GYM/Dashboard/DashHero.vue';
import DashPanel from '@/components/GYM/Dashboard/DashPanel.vue';
import DashConsolidado from '@/components/GYM/Dashboard/DashConsolidado.vue';
import DashAlertList from '@/components/GYM/Dashboard/DashAlertList.vue';
import DashPeopleList from '@/components/GYM/Dashboard/DashPeopleList.vue';
import DashQuickGrid from '@/components/GYM/Dashboard/DashQuickGrid.vue';
import DashAsistencias from '@/components/GYM/Dashboard/DashAsistencias.vue';
import DashMapPanel from '@/components/GYM/Dashboard/DashMapPanel.vue';
import DashToolGroup from '@/components/GYM/Dashboard/DashToolGroup.vue';
import DashActionCard from '@/components/GYM/Dashboard/DashActionCard.vue';
import DashRankingMascotas from '@/components/GYM/Dashboard/DashRankingMascotas.vue';
import DashOverlay from '@/components/GYM/Dashboard/DashOverlay.vue';
import { DASH_ICONS as I, type DashQuickAction } from '@/components/GYM/Dashboard/dashTypes';
import '@/components/GYM/Dashboard/dashboard.css';
import { useDashLang } from '@/composables/gym/dashboard/useDashLang';
import { useAccountStatus } from '@/composables/gym/dashboard/useAccountStatus';
import { useBranchMap } from '@/composables/gym/dashboard/useBranchMap';
import { useManagerDashboard } from '@/composables/gym/dashboard/useManagerDashboard';

// Se descargan al abrirlas.
const AddScheduleModal = ventanaDiferida(() => import('@/components/Modals/GymOpeningHours.vue'));
const ViewScheduleModal = ventanaDiferida(() => import('@/components/Modals/ViewScheduleModal.vue'));
const AccessAttendanceModal = ventanaDiferida(() => import('@/components/Modals/AccessAttendanceModal.vue'));
const CorreoMasivo = ventanaDiferida(() => import('@/components/GYM/Email/BulkEmail.vue'));
const CutoffDates = ventanaDiferida(() => import('@/components/GYM/Cutoff/CutoffDates.vue'));

const ROLE = 'GYM_MANAGER' as const;
const router = useRouter();
const { lang, t, tx } = useDashLang(ROLE);
const { billingStatus, billingText } = useAccountStatus(ROLE, t, tx);
const dash = useManagerDashboard(lang, tx);
const {
  identity, loadingIdentity, identityError, metricsError, isOpen, horario, hasOccupancy, stats, operation, averageStay, accessLabel,
  occupancyPercent, occupancyRatio, capacityLabel, occupancyInfo, alerts, week, weekCount, attendanceLoaded,
} = dash;
const map = useBranchMap(computed(() => identity.value.location));
const { embedUrl, directionsUrl } = map;

const go = (path: string) => router.push(path);
const ROUTES = { debtors: '/GYM_MANAGER/debtors', renewals: '/GYM_MANAGER/renewals' } as const;

type ModalId = 'add-schedule' | 'view-schedule' | 'enviomasivo' | 'corte' | 'scanner' | 'facial';
const activeModal = ref<ModalId | null>(null);
const closeModal = () => { activeModal.value = null; };

const quickActions = computed<DashQuickAction[]>(() => [
  { label: tx('Registrar cliente', 'Register client'), description: tx('Nueva membresía', 'New membership'), route: '/GYM_MANAGER/register-clients', icon: I.clientAdd },
  { label: tx('Registrar pago', 'Register payment'), description: tx('Cobrar membresía', 'Charge membership'), route: '/GYM_MANAGER/payments', icon: I.money },
  { label: tx('Correo masivo', 'Bulk email'), description: tx('Comunicar a clientes', 'Message clients'), modal: 'enviomasivo', icon: I.mail },
  { label: tx('Fechas de corte', 'Cutoff dates'), description: tx('Periodos y días de corte de cobro', 'Billing periods and cutoff days'), modal: 'corte', icon: I.calendar },
]);
const runQuickAction = (action: DashQuickAction) => {
  if (action.modal) activeModal.value = action.modal as ModalId;
  else if (action.route) void go(action.route);
};

const activityItems = computed(() => dash.activity.value.map((a, i) => ({
  key: `${i}-${a.name}-${a.time}`, initials: a.initials, name: a.name, text: a.text, meta: a.time, tone: a.type,
})));

const mapRows = computed(() => {
  const loc = identity.value.location;
  return [
    { label: tx('Dirección', 'Address'), value: map.street.value || '—' },
    { label: tx('Colonia', 'Neighborhood'), value: loc.neighborhood || '—' },
    { label: tx('Ciudad', 'City'), value: map.cityLine.value || '—' },
    { label: tx('Código postal', 'Postal code'), value: loc.zip || '—' },
    { label: tx('Coordenadas', 'Coordinates'), value: map.coordsText.value || tx('No registradas', 'Not registered'), mono: true },
  ];
});
</script>

<template>
  <HeadingAdmin :isGymOpen="isOpen" :billingStatus="billingStatus">
    <div class="db">
      <main class="db-main">
        <DashHero
          id="mgr-step-hero"
          :name="identity.name"
          :subtitle="tx('Panel del Gerente', 'Manager panel')"
          :logo-url="identity.logoUrl"
          :cover-url="identity.coverUrl"
          :branch="identity.location.branchName"
          :is-open="isOpen"
          :open-label="t.gymAbierto"
          :closed-label="t.gymCerrado"
          :hours="horario"
          :status-title="tx('Estado del gimnasio: solo consulta', 'Gym status: read only')"
          :billing-status="billingStatus"
          :billing-text="billingText"
        />

        <p v-if="identityError" class="db-error" role="alert">{{ identityError }}</p>
        <p v-if="metricsError" class="db-error" role="alert">{{ tx('No se pudieron cargar algunas métricas:', 'Some metrics could not be loaded:') }} {{ metricsError }}</p>

        <section id="mgr-step-kpis" class="db-grid-2">
          <DashAsistencias
            id-semana="mgr-step-week"
            :hoy="stats.entradasHoy"
            :semana="weekCount"
            :week="week"
            :cargado="attendanceLoaded"
            :dentro="stats.enInstalaciones"
            ver-todo
            @detalles="go('/GYM_MANAGER/attendance')"
          />
          <DashPanel id="mgr-step-alerts" :title="tx('Por atender', 'Needs attention')">
            <DashAlertList :alerts="alerts" :empty-text="tx('Todo en orden por ahora.', 'All clear for now.')" @select="(a) => go(ROUTES[a.target])" />
          </DashPanel>
        </section>

        <DashQuickGrid id="mgr-step-quick" :actions="quickActions" role="group" :aria-label="tx('Acciones rápidas', 'Quick actions')" @run="runQuickAction" />

        <section class="db-grid-2">
          <DashPanel id="mgr-step-activity" :title="tx('Actividad reciente', 'Recent activity')">
            <template #actions><button type="button" class="db-link" @click="go('/GYM_MANAGER/attendance')">{{ tx('Ver toda', 'View all') }}</button></template>
            <DashPeopleList :items="activityItems" :empty-text="tx('Sin actividad registrada para esta sede.', 'No activity for this branch.')" />
          </DashPanel>

          <div id="mgr-step-tools" class="herramientas">
            <DashToolGroup :title="t.controlAcceso">
              <DashActionCard v-if="BIOMETRIA" :icon="I.face" :title="t.asistenciaFacial" :text="tx('Identifica al socio con la cámara', 'Identify the member with the camera')" @click="activeModal = 'facial'" />
              <DashActionCard :icon="I.qr" :title="t.escanerQr" :text="t.validacionPase" @click="activeModal = 'scanner'" />
            </DashToolGroup>
            <DashToolGroup :title="t.adminTurnos">
              <DashActionCard :icon="I.calendar" :title="t.anadirHorario" :text="t.gestionTurnos" @click="activeModal = 'add-schedule'" />
              <DashActionCard :icon="I.list" :title="t.verHorario" :text="t.calendarioActivo" @click="activeModal = 'view-schedule'" />
            </DashToolGroup>
          </div>
        </section>

        <!-- La ocupación solo aparece cuando el servidor manda aforo o entradas con hora. -->
        <DashPanel v-if="hasOccupancy" id="mgr-step-occupancy" tag="section" :title="tx('Ocupación de la sucursal', 'Branch occupancy')">
          <div class="ocupacion">
            <p class="db-cifra"><strong>{{ stats.enInstalaciones }}</strong><span>{{ tx('de', 'of') }} {{ capacityLabel }}<small>{{ occupancyInfo }}</small></span></p>
            <div class="db-barra" role="progressbar" :aria-valuenow="occupancyPercent" aria-valuemin="0" aria-valuemax="100" :aria-valuetext="occupancyRatio" :aria-label="tx('Ocupación actual', 'Current occupancy')"><i v-if="occupancyPercent" :style="{ '--tono': 'var(--db-accent)', flex: `0 0 ${occupancyPercent}%` }"></i></div>
            <div class="db-datos">
              <div class="db-dato"><b>{{ operation.peak || '—' }}</b><span>{{ tx('Hora pico', 'Peak hour') }}</span></div>
              <div class="db-dato"><b>{{ averageStay }}</b><span>{{ tx('Estancia promedio', 'Average stay') }}</span></div>
              <div class="db-dato"><b>{{ accessLabel }}</b><span>{{ tx('Estado de acceso', 'Access status') }}</span></div>
            </div>
          </div>
        </DashPanel>

        <DashLibreta :role="ROLE" :sede-id="dash.sedeId()" />
        <section class="db-grid-2">
          <DashMeta :role="ROLE" :sede-id="dash.sedeId()" />
          <DashOpiniones :role="ROLE" :sede-id="dash.sedeId()" />
        </section>

        <DashRankingMascotas :role="ROLE" :sede-id="dash.sedeId()" />

        <!-- Con varias sedes: resumen de todas las que este rol puede ver (backend: SedesPermitidasGym). -->
        <DashConsolidado :role="ROLE" :lang="lang" />

        <DashMapPanel
          :title="tx('Ubicación de la sucursal', 'Branch location')"
          :branch-name="identity.location.branchName || '—'"
          :rows="mapRows"
          :embed-url="embedUrl"
          :directions-url="directionsUrl"
          :directions-label="tx('Abrir en Google Maps', 'Open in Google Maps')"
          :empty-text="loadingIdentity ? tx('Cargando mapa…', 'Loading map…') : tx('Ubicación no registrada para esta sede.', 'Location not registered for this branch.')"
          :frame-key="`${dash.sedeId()}-${embedUrl}`"
        />
      </main>

      <DashOverlay :open="!!activeModal" @close="closeModal">
        <AddScheduleModal v-if="activeModal === 'add-schedule'" @close="closeModal" />
        <ViewScheduleModal v-if="activeModal === 'view-schedule'" @close="closeModal" />
        <CorreoMasivo role="dialog" aria-modal="true" aria-label="Correo masivo" v-if="activeModal === 'enviomasivo'" @close="closeModal" />
        <CutoffDates role="dialog" aria-modal="true" aria-label="Fechas de corte" v-if="activeModal === 'corte'" @close="closeModal" />
        <AccessAttendanceModal v-if="activeModal === 'scanner'" mode="scanner" :sede-id="dash.sedeId()" @close="closeModal" @registered="dash.onAttendanceRegistered" />
        <AccessAttendanceModal v-if="activeModal === 'facial'" mode="facial" :sede-id="dash.sedeId()" @close="closeModal" @registered="dash.onAttendanceRegistered" />
      </DashOverlay>
    </div>
  </HeadingAdmin>
</template>

<style scoped>
.herramientas { display: grid; align-content: space-between; gap: 18px; }
.ocupacion { display: grid; gap: 18px; }
</style>
