<script setup lang="ts">
import DashLibreta from '@/components/GYM/Dashboard/DashLibreta.vue';
import DashMeta from '@/components/GYM/Dashboard/DashMeta.vue';
import DashOpiniones from '@/components/GYM/Dashboard/DashOpiniones.vue';
import { BIOMETRIA } from '@/config/funciones';
// Dashboard del Propietario: finanzas, asistencia, alertas, herramientas y sucursales.
import { computed, ref } from 'vue';
import HeadingAdmin from './HeadingGYM_ACCOUNT.vue';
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
import DashToolGroup from '@/components/GYM/Dashboard/DashToolGroup.vue';
import DashActionCard from '@/components/GYM/Dashboard/DashActionCard.vue';
import DashRankingMascotas from '@/components/GYM/Dashboard/DashRankingMascotas.vue';
import DashOverlay from '@/components/GYM/Dashboard/DashOverlay.vue';
import { useRouter } from 'vue-router';
import DashSetupChecklist from '@/components/GYM/Dashboard/DashSetupChecklist.vue';
import GymStatusConfirm from '@/components/GYM/Dashboard/GymStatusConfirm.vue';
import { DASH_ICONS as I, type DashQuickAction } from '@/components/GYM/Dashboard/dashTypes';
import '@/components/GYM/Dashboard/dashboard.css';
// @ts-ignore: composable JS sin tipos
import { useGymRole } from '@/composables/useGymRole.js';
import { perfilPropietario } from '@/composables/gym/useGymIdentity';
import { dashToken, horarioDe } from '@/composables/gym/dashboard/dashboardApi';
import { useDashLang } from '@/composables/gym/dashboard/useDashLang';
import { useAccountStatus } from '@/composables/gym/dashboard/useAccountStatus';
import { emptyLocation } from '@/composables/gym/dashboard/useBranchMap';
import { useFinanceDashboard, type DashIdentity, type FinanceTarget } from '@/composables/gym/dashboard/useFinanceDashboard';

// Se descargan al abrirlas.
const AddScheduleModal = ventanaDiferida(() => import('@/components/Modals/GymOpeningHours.vue'));
const ViewScheduleModal = ventanaDiferida(() => import('@/components/Modals/ViewScheduleModal.vue'));
const AccessAttendanceModal = ventanaDiferida(() => import('@/components/Modals/AccessAttendanceModal.vue'));
const RegisterGymModal = ventanaDiferida(() => import('@/components/GYM_ACCOUNT/Branches/RegisterBranchModal.vue'));
const CorreoMasivo = ventanaDiferida(() => import('@/components/GYM/Email/BulkEmail.vue'));
const CutoffDates = ventanaDiferida(() => import('@/components/GYM/Cutoff/CutoffDates.vue'));

const ROLE = 'GYM_ACCOUNT' as const;
const router = useRouter();
const { goRole } = useGymRole() as { goRole: (name: string) => Promise<unknown> };
const { lang, t, tx } = useDashLang(ROLE);
const { billingStatus, billingText } = useAccountStatus(ROLE, t, tx);

/* El Propietario lee su perfil completo (/api/gym/perfil). */
const loadIdentity = async (id: number): Promise<DashIdentity> => {
  const token = dashToken(ROLE);
  if (!token) throw new Error('No se encontró una sesión activa. Inicia sesión nuevamente.');
  const data = await perfilPropietario(token, id);
  const perfil = data.perfil || {};
  const address = [
    perfil.calle, perfil.numExt, perfil.numInt && `Int. ${perfil.numInt}`, perfil.otrasCalles,
    perfil.colonia, perfil.municipio, perfil.entidad,
  ].filter(Boolean).join(', ');
  return {
    name: String(perfil.nombreGimnasio || 'Mi gimnasio'),
    logoUrl: data.logo_url || null,
    coverUrl: data.portada_url || null,
    description: String(perfil.descripcionGimnasio || ''),
    branchName: String(data.sede_nombre || `Sede ${id}`),
    address,
    location: emptyLocation(),
  };
};

const dash = useFinanceDashboard({ role: ROLE, loadIdentity, lang, tx });
const { identity, stats, ingresos, openState, alerts, week, weekCount, attendanceLoaded, profileError, metricsError } = dash;
const { isOpen, loadError, pending, saving, saveError } = openState;

const ROUTES: Record<FinanceTarget, string> = { debtors: 'debtors-list', renewals: 'renewals', attendance: 'attendance-log' };
// Algunos accesos llevan ancla a una sección (p. ej. 'profile#gym-payments').
const go = (destino: string) => {
  const [name = '', seccion] = destino.split('#');
  if (!seccion) return void goRole(name);
  void router.push({ name, hash: `#${seccion}` });
};

/* ---------- Modales ---------- */
type ModalId = 'add-schedule' | 'view-schedule' | 'enviomasivo' | 'corte' | 'scanner' | 'facial';
const activeModal = ref<ModalId | null>(null);
const closeModal = () => { activeModal.value = null; };
const showBranchModal = ref(false);

const quickActions = computed<DashQuickAction[]>(() => [
  { label: tx('Registrar cliente', 'Register client'), description: tx('Nueva membresía', 'New membership'), route: 'register-clients', icon: I.clientAdd },
  { label: tx('Registrar pago', 'Register payment'), description: tx('Cobrar membresía', 'Charge membership'), route: 'payments', icon: I.money },
  { label: tx('Registrar personal', 'Register staff'), description: tx('Nuevo colaborador', 'New collaborator'), route: 'register-staff', icon: I.staff },
  { label: tx('Correo masivo', 'Bulk email'), description: tx('Comunicar a clientes', 'Message clients'), modal: 'enviomasivo', icon: I.mail },
  { label: tx('Crear promoción', 'Create promotion'), description: tx('Campañas y descuentos', 'Campaigns and discounts'), route: 'pricing-management', icon: I.promo },
  { label: tx('Fechas de corte', 'Cutoff dates'), description: tx('Periodos y días de corte de cobro', 'Billing periods and cutoff days'), modal: 'corte', icon: I.calendar },
]);
const runQuickAction = (action: DashQuickAction) => {
  if (action.modal) activeModal.value = action.modal as ModalId;
  else if (action.route) go(action.route);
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
          <DashDinero id="tutorial-step-7" :stats="stats" :series="ingresos" @detalles="go('revenue-log')" @deudores="go(ROUTES.debtors)" @renovaciones="go(ROUTES.renewals)" />
          <DashAsistencias
            id-hoy="tutorial-step-2"
            id-semana="tutorial-step-10"
            :hoy="stats.entradasHoy"
            :semana="weekCount"
            :week="week"
            :cargado="attendanceLoaded"
            ver-todo
            @detalles="go('attendance-log')"
          />
        </section>

        <DashQuickGrid id="tutorial-step-8" :actions="quickActions" :aria-label="tx('Acciones rápidas', 'Quick actions')" role="group" @run="runQuickAction" />

        <!-- Qué le falta a la sede para operar (horario, tarifas, dirección…) con acceso directo a cada pantalla. -->
        <DashSetupChecklist :role="ROLE" :sede-id="dash.sedeId()" :lang="lang" @go="go" />
        <OnboardingChecklist :role="ROLE" :lang="lang" />

        <section class="db-grid-2">
          <DashPanel id="tutorial-step-6" :title="tx('Por atender', 'Needs attention')">
            <DashAlertList :alerts="alerts" :empty-text="tx('Todo en orden por ahora.', 'All clear for now.')" @select="(a) => go(ROUTES[a.target])" />
          </DashPanel>

          <DashPanel id="tutorial-step-9" :title="tx('Actividad reciente', 'Recent activity')">
            <template #actions><button type="button" class="db-link" @click="go('attendance-log')">{{ tx('Ver toda', 'View all') }}</button></template>
            <DashPeopleList :items="activityItems" :empty-text="tx('Sin actividad registrada.', 'No activity recorded.')" />
          </DashPanel>
        </section>

        <section class="db-grid-2">
          <DashMeta :role="ROLE" :sede-id="dash.sedeId()" />
          <DashOpiniones :role="ROLE" :sede-id="dash.sedeId()" />
        </section>
        <DashLibreta :role="ROLE" :sede-id="dash.sedeId()" />

        <DashRankingMascotas :role="ROLE" :sede-id="dash.sedeId()" />

        <!-- Con varias sedes: resumen de todas las que este rol puede ver (backend: SedesPermitidasGym). -->
        <DashConsolidado :role="ROLE" :lang="lang" />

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
            <DashToolGroup :title="tx('Sucursales', 'Branches')">
              <DashActionCard :icon="I.building" :title="identity.branchName || tx('Gimnasio Principal', 'Main Gym')" :text="identity.address || tx('Sin dirección registrada', 'No address on file')" @click="go('settings')" />
              <DashActionCard :icon="I.plus" :title="tx('Agregar sucursal', 'Add branch')" :text="tx('Registra una nueva sede en tu cuenta.', 'Register a new location in your account.')" @click="showBranchModal = true" />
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

      <DashOverlay :open="showBranchModal" @close="showBranchModal = false">
        <div class="branch-modal" role="dialog" aria-modal="true" aria-labelledby="branch-modal-title">
          <header>
            <span class="branch-ico" aria-hidden="true">+</span>
            <div>
              <h2 id="branch-modal-title">{{ tx('Registrar nueva sede', 'Register new location') }}</h2>
              <p class="branch-sub">{{ tx('Tus datos de administrador ya están vinculados.', 'Your admin details are already linked.') }}</p>
            </div>
            <button type="button" class="branch-close" :aria-label="tx('Cerrar', 'Close')" @click="showBranchModal = false">&times;</button>
          </header>
          <div class="branch-body"><RegisterGymModal @close="showBranchModal = false" /></div>
        </div>
      </DashOverlay>

      <GymStatusConfirm :next="pending" :saving="saving" :error="saveError" :lang="lang" @cancel="openState.cancel" @confirm="openState.confirm" />
    </div>
  </HeadingAdmin>
</template>

<style scoped>
.branch-modal {
  display: flex;
  flex-direction: column;
  width: min(900px, 96vw);
  max-height: 90dvh;
  overflow: hidden;
  border: 1px solid var(--db-line-2);
  border-radius: calc(var(--db-radius) * 1.2);
  background: var(--db-card);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
}
.branch-modal header { display: flex; align-items: center; gap: 14px; padding: 18px 22px; border-bottom: 1px solid var(--db-line); }
.branch-ico { display: grid; flex: none; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: var(--db-btn); color: var(--db-btn-ink); font-size: 1.4rem; font-weight: 700; }
.branch-modal header div { flex: 1; min-width: 0; }

.branch-modal h2 { margin: 2px 0 0; color: var(--db-title); font-size: 1.15rem; }
.branch-close { display: grid; place-items: center; width: 38px; height: 38px; border: 1px solid var(--db-line-2); border-radius: 50%; background: transparent; color: var(--db-text); font-size: 1.4rem; cursor: pointer; }
.branch-close:hover { background: var(--db-hover); }
.branch-modal header { flex-shrink: 0; }
.branch-sub { margin: 3px 0 0; color: var(--db-muted, var(--ui-muted)); font-size: 0.78rem; line-height: 1.4; }
.branch-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
@media (max-width: 600px) {
  .branch-modal { width: 100%; max-height: 94dvh; }
  .branch-modal header { padding: 14px 16px; }
}
</style>
