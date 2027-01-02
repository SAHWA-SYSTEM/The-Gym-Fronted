<script setup lang="ts">
import DashLibreta from '@/components/GYM/Dashboard/DashLibreta.vue';
import DashMeta from '@/components/GYM/Dashboard/DashMeta.vue';
import DashOpiniones from '@/components/GYM/Dashboard/DashOpiniones.vue';
import { usarRegion } from '@/utils/region';
import { BIOMETRIA } from '@/config/funciones';
// Dashboard del Administrador: finanzas, asistencia, alertas, ubicación y herramientas.
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import HeadingAdmin from './HeadingGYM_ADMIN.vue';
import { ventanaDiferida } from '@/utils/ventanaDiferida';
import DashHero from '@/components/GYM/Dashboard/DashHero.vue';
import DashPanel from '@/components/GYM/Dashboard/DashPanel.vue';
import DashConsolidado from '@/components/GYM/Dashboard/DashConsolidado.vue';
import OnboardingChecklist from '@/components/GYM/Dashboard/OnboardingChecklist.vue';
import DashAlertList from '@/components/GYM/Dashboard/DashAlertList.vue';
import DashPeopleList from '@/components/GYM/Dashboard/DashPeopleList.vue';
import DashQuickGrid from '@/components/GYM/Dashboard/DashQuickGrid.vue';
import DashDinero from '@/components/GYM/Dashboard/DashDinero.vue';
import DashAsistencias from '@/components/GYM/Dashboard/DashAsistencias.vue';
import DashMapPanel from '@/components/GYM/Dashboard/DashMapPanel.vue';
import DashToolGroup from '@/components/GYM/Dashboard/DashToolGroup.vue';
import DashActionCard from '@/components/GYM/Dashboard/DashActionCard.vue';
import DashOverlay from '@/components/GYM/Dashboard/DashOverlay.vue';
import GymStatusConfirm from '@/components/GYM/Dashboard/GymStatusConfirm.vue';
import { DASH_ICONS as I, type DashQuickAction } from '@/components/GYM/Dashboard/dashTypes';
import '@/components/GYM/Dashboard/dashboard.css';
import { dashRequest, horarioDe } from '@/composables/gym/dashboard/dashboardApi';
import { useDashLang } from '@/composables/gym/dashboard/useDashLang';
import { useAccountStatus } from '@/composables/gym/dashboard/useAccountStatus';
import { locationFromSede, useBranchMap } from '@/composables/gym/dashboard/useBranchMap';
import { useFinanceDashboard, type DashIdentity, type FinanceTarget } from '@/composables/gym/dashboard/useFinanceDashboard';

// Se descargan al abrirlas.
const AddScheduleModal = ventanaDiferida(() => import('@/components/Modals/GymOpeningHours.vue'));
const ViewScheduleModal = ventanaDiferida(() => import('@/components/Modals/ViewScheduleModal.vue'));
const AccessAttendanceModal = ventanaDiferida(() => import('@/components/Modals/AccessAttendanceModal.vue'));
const CorreoMasivo = ventanaDiferida(() => import('@/components/GYM/Email/BulkEmail.vue'));
const CutoffDates = ventanaDiferida(() => import('@/components/GYM/Cutoff/CutoffDates.vue'));

const ROLE = 'GYM_ADMIN' as const;
const router = useRouter();
const { lang, t, tx } = useDashLang(ROLE);
const { billingStatus, billingText } = useAccountStatus(ROLE, t, tx);

const loadIdentity = async (id: number): Promise<DashIdentity> => {
  const data = await dashRequest(ROLE, `/api/gym/identidad-visual?sede_id=${id}`);
  usarRegion(data.gimnasio);
  const sede = data.sede || {};
  const location = locationFromSede(sede, `Sede ${id}`);
  return {
    name: String(data.gimnasio?.nombre || 'Mi gimnasio'),
    logoUrl: data.gimnasio?.logo_url || null,
    coverUrl: data.gimnasio?.portada_url || null,
    description: String(sede.descripcion || ''),
    branchName: location.branchName,
    address: '',
    location,
  };
};

const dash = useFinanceDashboard({ role: ROLE, loadIdentity, lang, tx });
const { identity, stats, ingresos, openState, alerts, week, weekCount, attendanceLoaded, profileError, metricsError } = dash;
const { isOpen, loadError, pending, saving, saveError } = openState;
const map = useBranchMap(computed(() => identity.value.location));
const { embedUrl, directionsUrl } = map;

const ROUTES: Record<FinanceTarget, string> = {
  debtors: '/GYM_ADMIN/debtors',
  renewals: '/GYM_ADMIN/renewals',
  attendance: '/GYM_ADMIN/attendance',
};
const go = (path: string) => router.push(path);

/* ---------- Modales ---------- */
type ModalId = 'add-schedule' | 'view-schedule' | 'enviomasivo' | 'corte' | 'scanner' | 'facial';
const activeModal = ref<ModalId | null>(null);
const closeModal = () => { activeModal.value = null; };

const quickActions = computed<DashQuickAction[]>(() => [
  { label: tx('Registrar cliente', 'Register client'), description: tx('Nueva membresía', 'New membership'), route: '/GYM_ADMIN/register-clients', icon: I.clientAdd },
  { label: tx('Registrar pago', 'Register payment'), description: tx('Cobrar membresía', 'Charge membership'), route: '/GYM_ADMIN/payments', icon: I.money },
  { label: tx('Registrar personal', 'Register staff'), description: tx('Nuevo colaborador', 'New collaborator'), route: '/GYM_ADMIN/register-staff', icon: I.staff },
  { label: tx('Correo masivo', 'Bulk email'), description: tx('Comunicar a clientes', 'Message clients'), modal: 'enviomasivo', icon: I.mail },
  { label: tx('Crear promoción', 'Create promotion'), description: tx('Campañas y descuentos', 'Campaigns and discounts'), route: '/GYM_ADMIN/pricing', icon: I.promo },
  { label: tx('Fechas de corte', 'Cutoff dates'), description: tx('Periodos y días de corte de cobro', 'Billing periods and cutoff days'), modal: 'corte', icon: I.calendar },
]);
const runQuickAction = (action: DashQuickAction) => {
  if (action.modal) activeModal.value = action.modal as ModalId;
  else if (action.route) void go(action.route);
};

const activityItems = computed(() => dash.activity.value.map((a, i) => ({
  key: `${i}-${a.name}-${a.time}`, initials: a.initials, name: a.name, text: a.text, meta: a.time, tone: a.type,
})));

const statusTitle = computed(() => {
  const info = openState.info.value;
  return info
    ? `${info.motivo || ''} · ${info.apertura || '—'}–${info.cierre || '—'} · ${tx('Clic para cambiar el estado de hoy', 'Click to change today’s status')}`
    : tx('Consultar horario del gimnasio', 'Check gym hours');
});

const mapRows = computed(() => [
  { label: tx('Dirección', 'Address'), value: map.fullAddress.value || '—' },
  { label: tx('Código postal', 'Postal code'), value: identity.value.location.zip || tx('No registrado', 'Not registered') },
  { label: tx('Coordenadas', 'Coordinates'), value: map.coordsText.value || tx('No registradas', 'Not registered'), mono: true },
]);
</script>

<template>
  <HeadingAdmin :isGymOpen="isOpen" :billingStatus="billingStatus">
    <div class="db">
      <main class="db-main">
        <p v-if="loadError" class="db-error" role="alert">{{ loadError }}</p>
        <p v-if="profileError" class="db-error" role="alert">
          {{ profileError }}
          <button type="button" @click="dash.load">{{ tx('Reintentar', 'Retry') }}</button>
        </p>
        <p v-if="metricsError" class="db-error" role="alert">{{ metricsError }}</p>

        <DashHero
          id="tutorial-step-0"
          status-id="tutorial-step-12"
          :name="identity.name"
          :subtitle="identity.description || tx('Panel del gimnasio', 'Gym Account Panel')"
          :logo-url="identity.logoUrl"
          :cover-url="identity.coverUrl"
          :branch="identity.branchName"
          :is-open="isOpen"
          :open-label="t.gymAbierto"
          :closed-label="t.gymCerrado"
          status-editable
          :status-title="statusTitle"
          :hours="horarioDe(openState.info.value)"
          :billing-status="billingStatus"
          :billing-text="billingText"
          @toggle-status="openState.request"
        />

        <section id="tutorial-step-1" class="db-grid-2 amplia">
          <DashDinero id="tutorial-step-7" :stats="stats" :series="ingresos" @detalles="go('/GYM_ADMIN/revenue')" @deudores="go(ROUTES.debtors)" @renovaciones="go(ROUTES.renewals)" />
          <DashAsistencias
            id-hoy="tutorial-step-2"
            id-semana="tutorial-step-10"
            :hoy="stats.entradasHoy"
            :semana="weekCount"
            :week="week"
            :cargado="attendanceLoaded"
            ver-todo
            @detalles="go('/GYM_ADMIN/attendance')"
          />
        </section>

        <DashQuickGrid id="tutorial-step-8" :actions="quickActions" :aria-label="tx('Acciones rápidas', 'Quick actions')" role="group" @run="runQuickAction" />

        <OnboardingChecklist :role="ROLE" :lang="lang" />

        <section class="db-grid-2">
          <DashPanel id="tutorial-step-6" :title="tx('Por atender', 'Needs attention')">
            <DashAlertList :alerts="alerts" :empty-text="tx('Todo en orden por ahora.', 'All clear for now.')" @select="(a) => go(ROUTES[a.target])" />
          </DashPanel>

          <DashPanel id="tutorial-step-9" :title="tx('Actividad reciente', 'Recent activity')">
            <template #actions><button type="button" class="db-link" @click="go('/GYM_ADMIN/attendance')">{{ tx('Ver toda', 'View all') }}</button></template>
            <DashPeopleList :items="activityItems" :empty-text="tx('Sin actividad registrada.', 'No activity recorded.')" />
          </DashPanel>
        </section>

        <!-- Con varias sedes: resumen de todas las que este rol puede ver (backend: SedesPermitidasGym). -->
        <section class="db-grid-2">
          <DashMeta :role="ROLE" :sede-id="dash.sedeId()" />
          <DashOpiniones :role="ROLE" :sede-id="dash.sedeId()" />
        </section>
        <DashLibreta :role="ROLE" :sede-id="dash.sedeId()" />

        <DashConsolidado :role="ROLE" :lang="lang" />

        <DashMapPanel
          v-if="identity.branchName"
          id="tutorial-step-mapa"
          :title="tx('Ubicación de la sucursal', 'Branch location')"
          :branch-name="identity.branchName"
          :rows="mapRows"
          :embed-url="embedUrl"
          :directions-url="directionsUrl"
          :directions-label="tx('Cómo llegar', 'Get directions')"
          :empty-text="tx('La sede no tiene dirección registrada', 'No address available')"
          :frame-key="dash.sedeId()"
        />

        <section id="tutorial-step-11">
          <div class="db-tools">
            <DashToolGroup :title="t.controlAcceso">
              <DashActionCard v-if="BIOMETRIA" :icon="I.face" :title="t.asistenciaFacial" :text="tx('Identifica al socio con la cámara', 'Identify the member with the camera')" @click="activeModal = 'facial'" />
              <DashActionCard :icon="I.qr" :title="t.escanerQr" :text="t.validacionPase" @click="activeModal = 'scanner'" />
            </DashToolGroup>
            <DashToolGroup :title="tx('Horarios y Eventos', 'Schedules & Events')">
              <DashActionCard :icon="I.clock" :title="tx('Añadir Horario', 'Add Schedule')" :text="tx('Días y horas de apertura del gimnasio', 'Gym opening days and hours')" @click="activeModal = 'add-schedule'" />
              <DashActionCard :icon="I.calendarAdd" :title="tx('Añadir Eventos', 'Add Events')" :text="tx('Clases, torneos y actividades especiales', 'Classes, tournaments and special activities')" @click="activeModal = 'view-schedule'" />
            </DashToolGroup>
          </div>
        </section>
      </main>

      <DashOverlay :open="!!activeModal" @close="closeModal">
        <AddScheduleModal v-if="activeModal === 'add-schedule'" @close="closeModal" @saved="openState.load" />
        <ViewScheduleModal v-if="activeModal === 'view-schedule'" @close="closeModal" />
        <CorreoMasivo role="dialog" aria-modal="true" aria-label="Correo masivo" v-if="activeModal === 'enviomasivo'" @close="closeModal" />
        <CutoffDates role="dialog" aria-modal="true" aria-label="Fechas de corte" v-if="activeModal === 'corte'" @close="closeModal" />
        <AccessAttendanceModal v-if="activeModal === 'scanner'" mode="scanner" :sede-id="dash.sedeId()" @close="closeModal" @registered="dash.onAttendanceRegistered" />
        <AccessAttendanceModal v-if="activeModal === 'facial'" mode="facial" :sede-id="dash.sedeId()" @close="closeModal" @registered="dash.onAttendanceRegistered" />
      </DashOverlay>

      <GymStatusConfirm :next="pending" :saving="saving" :error="saveError" :lang="lang" @cancel="openState.cancel" @confirm="openState.confirm" />
    </div>
  </HeadingAdmin>
</template>
