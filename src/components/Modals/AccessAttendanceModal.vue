<template>
  <section
    class="access-panel"
    role="dialog"
    aria-modal="true"
    :aria-label="mode === 'scanner' ? tx('Escáner QR', 'QR scanner') : tx('Asistencia facial', 'Face check-in')"
  >
    <!-- ENCABEZADO -->
    <header class="access-head">
      <div class="head-icon" aria-hidden="true">
        <svg v-if="mode === 'scanner' && scanTab === 'pago'" viewBox="0 0 24 24">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20M7 15h4" />
        </svg>
        <svg v-else-if="mode === 'scanner' && scanTab === 'evento'" viewBox="0 0 24 24">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
        <svg v-else-if="mode === 'scanner'" viewBox="0 0 24 24">
          <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h3v2h-3zM18 13h2v2h-2zM13 17h2v3h-2zM17 17h3v3h-3z" />
        </svg>
        <svg v-else viewBox="0 0 24 24">
          <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10v1M15 10v1M9.5 15a3.5 3.5 0 0 0 5 0" />
        </svg>
      </div>
      <div class="head-copy">
        <span class="eyebrow">
          {{ mode !== 'scanner'
            ? tx('Control de acceso', 'Access control')
            : scanTab === 'pago'
              ? tx('Cobro rápido', 'Quick payment')
              : scanTab === 'evento'
                ? tx('Acceso a eventos', 'Event access')
                : tx('Control de acceso', 'Access control') }} · {{ nombreSede(sedeId) }}
        </span>
        <h2>
          {{ mode !== 'scanner'
            ? tx('Asistencia facial', 'Face check-in')
            : scanTab === 'pago'
              ? tx('Escáner de Pago', 'Payment scanner')
              : scanTab === 'evento'
                ? tx('Escáner de Eventos', 'Event scanner')
                : tx('Escáner QR', 'QR scanner') }}
        </h2>
        <p>
          {{ mode !== 'scanner'
            ? tx('Mira a la cámara: se identifica a los socios con rostro registrado en esta sede.', 'Look at the camera: members with a saved face at this branch are identified.')
            : scanTab === 'pago'
              ? tx('Escanea el QR del cliente para ir directo a su pasarela de pago.', 'Scan the client QR to go straight to their payment.')
              : scanTab === 'evento'
                ? tx('Escanea el QR de reservación (EVT-...) para cobrar y confirmar entrada al evento.', 'Scan the booking QR (EVT-...) to charge and confirm event entry.')
                : tx('Acerca el QR del pase digital al centro del recuadro.', 'Hold the digital pass QR in the center of the frame.') }}
        </p>
      </div>
      <button type="button" class="close-btn" :aria-label="tx('Cerrar', 'Close')" @click="$emit('close')">
        <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </header>

    <div class="access-body">
      <!-- SELECTOR DE MODO (3 pestañas en Escáner QR) -->
      <div v-if="mode === 'scanner'" class="scanner-tabs" role="tablist" :aria-label="tx('Modo del escáner', 'Scanner mode')">
        <button
          type="button"
          role="tab"
          class="scanner-tab"
          :class="{ active: scanTab === 'asistencia' }"
          :aria-selected="scanTab === 'asistencia'"
          @click="cambiarTab('asistencia')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h6v2h-6z" /></svg>
          {{ tx('Asistencia', 'Attendance') }}
        </button>
        <button
          type="button"
          role="tab"
          class="scanner-tab"
          :class="{ active: scanTab === 'pago' }"
          :aria-selected="scanTab === 'pago'"
          @click="cambiarTab('pago')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M7 15h4" /></svg>
          {{ tx('Cobrar / Pago', 'Charge / Pay') }}
        </button>
        <button
          type="button"
          role="tab"
          class="scanner-tab"
          :class="{ active: scanTab === 'evento' }"
          :aria-selected="scanTab === 'evento'"
          @click="cambiarTab('evento')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
          {{ tx('Eventos', 'Events') }}
        </button>
      </div>

      <!-- CÁMARA -->
      <div class="camera-frame">
        <video ref="video" autoplay playsinline muted :class="{ espejo }" @loadeddata="cameraReady = true"></video>
        <BotonCamara v-if="cameraReady && hayOtra" :cambiando="cambiando" @cambiar="cambiarCamara" />

        <div v-if="!cameraReady" class="camera-placeholder">
          <svg viewBox="0 0 24 24">
            <path d="M23 7l-7 5 7 5V7zM3 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
            <path v-if="camFailed" d="M2 2l20 20" />
          </svg>
          <span>{{ camFailed ? tx('Cámara no disponible', 'Camera unavailable') : tx('Iniciando cámara…', 'Starting camera…') }}</span>
        </div>

        <!-- Visor QR -->
        <div v-if="mode === 'scanner' && cameraReady" class="scan-box" aria-hidden="true">
          <i class="corner tl"></i><i class="corner tr"></i>
          <i class="corner bl"></i><i class="corner br"></i>
          <span v-if="scanning" class="scan-line"></span>
        </div>

        <!-- Guía de rostro -->
        <div v-if="mode === 'facial' && cameraReady" class="face-guide" aria-hidden="true"></div>

        <span v-if="cameraReady" class="cam-chip" :class="{ live: scanning }">
          <i></i>
          {{ mode === 'facial'
            ? textoChipRostro
            : scanning
              ? (scanTab === 'pago' ? tx('Listo para cobrar', 'Ready to charge') : scanTab === 'evento' ? tx('Escaneando evento', 'Scanning event') : tx('Escaneando', 'Scanning'))
              : tx('Cámara activa', 'Camera on') }}
        </span>
      </div>

      <div class="access-lado">
        <p v-if="situacionLector !== 'sin-uso'" class="lector-usb" :class="{ listo: situacionLector === 'listo' }">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5M20 15v-4a8 8 0 0 0-1.1-4" /></svg>
          {{ situacionLector === 'listo'
            ? tx('Lector de huella listo: el socio puede poner su dedo', 'Fingerprint reader ready')
            : situacionLector === 'sin-programa'
              ? tx('Lector de huella apagado: abre SAHWA Lector', 'Fingerprint reader off: open SAHWA Lector')
              : tx('Lector de huella sin conectar: revisa el cable USB', 'Fingerprint reader not connected: check the USB cable') }}
        </p>
        <!-- AVISOS -->
        <p v-if="pendientesOffline > 0" class="msg info" role="status">
          {{ tx(`${pendientesOffline} entradas guardadas sin conexión, pendientes de enviar.`, `${pendientesOffline} offline entries waiting to be sent.`) }}
          <button type="button" class="btn-link" @click="sincronizarPendientes">{{ tx('Enviar ahora', 'Send now') }}</button>
        </p>
        <p v-if="notice" class="msg info" role="status">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></svg>
          <span>{{ notice }}</span>
        </p>
        <p v-if="error" class="msg danger" role="alert">
          <svg viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /></svg>
          <span>{{ error }}</span>
        </p>

        <!-- RESULTADO (Asistencia) -->
        <div v-if="resultado" class="result" :class="tone" role="status">
          <span class="result-icon" aria-hidden="true">
            <svg v-if="tone === 'ok'" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
            <svg v-else-if="tone === 'blocked'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></svg>
            <svg v-else-if="tone === 'dup'" viewBox="0 0 24 24"><path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" /></svg>
            <svg v-else viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /></svg>
          </span>
          <div class="result-main">
            <strong class="result-name">{{ resultado.nombre }}</strong>
            <span>{{ resultado.mensaje }}</span>
          </div>
          <span v-if="resultado.estatus" class="badge">{{ resultado.estatus }}</span>
          <dl v-if="!resultado.personal" class="result-meta">
            <div><dt>{{ tx('Sucursal', 'Branch') }}</dt><dd>{{ nombreSede(resultado.sede_escaneo ?? sedeId) }}</dd></div>
            <div v-if="resultado.sede_registro && Number(resultado.sede_registro) !== Number(resultado.sede_escaneo)"><dt>{{ tx('Inscripción en', 'Enrolled at') }}</dt><dd>{{ nombreSede(resultado.sede_registro) }}</dd></div>
          </dl>
          <p v-if="resultado.aviso" class="result-notice">{{ resultado.aviso }}</p>
          <template v-if="requiereCobro">
            <button type="button" class="result-pay-btn" @click="irAPago(idCobro)">
              {{ cuentaCobro > 0
                ? tx(`Cobrar ahora → (se abre en ${cuentaCobro} s)`, `Charge now → (opens in ${cuentaCobro}s)`)
                : tx('Ir a cobrar ahora →', 'Charge now →') }}
            </button>
            <button v-if="cuentaCobro > 0" type="button" class="result-stay-btn" @click="cancelarCobro">
              {{ tx('Quedarme en el escáner', 'Stay on the scanner') }}
            </button>
          </template>

          <!-- Acciones rápidas tras identificar (rostro, huella o registro alternativo): como las pestañas del escáner QR -->
          <div v-if="accionesSocio" class="quick-actions" role="group" :aria-label="tx('Acciones con este socio', 'Actions for this member')">
            <button v-if="!requiereCobro" type="button" class="qa-btn" @click="irAPago(idCobro)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></svg>
              {{ tx('Cobrar / Pago', 'Charge / Payment') }}
            </button>
            <button type="button" class="qa-btn" :class="{ active: agendaAbierta }" :aria-expanded="agendaAbierta" @click="alternarAgenda">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              {{ tx('Eventos y clases', 'Events and classes') }}
            </button>
          </div>

          <div v-if="accionesSocio && agendaAbierta" class="agenda-socio">
            <p v-if="agendaCargando" class="access-help"><i class="spinner"></i> {{ tx('Consultando sus reservas…', 'Loading bookings…') }}</p>
            <p v-else-if="agendaError" class="access-help agenda-error">{{ agendaError }}</p>
            <p v-else-if="!agenda.length" class="access-help">{{ tx('No tiene eventos ni clases apartadas en esta sede para los próximos 14 días.', 'No events or classes booked at this branch in the next 14 days.') }}</p>
            <ul v-else class="agenda-lista">
              <li v-for="item in agenda" :key="item.id_reserva" class="agenda-item">
                <div class="agenda-info">
                  <span class="agenda-tipo" :class="item.tipo">{{ item.tipo === 'evento' ? tx('Evento', 'Event') : tx('Clase', 'Class') }}</span>
                  <strong>{{ item.nombre }}</strong>
                  <small>{{ item.es_hoy ? tx('Hoy', 'Today') : item.fecha }} · {{ item.horario }}<template v-if="item.instructor"> · {{ item.instructor }}</template></small>
                </div>
                <span v-if="item.asistio" class="agenda-estado ok">{{ tx('Asistió', 'Attended') }}</span>
                <button
                  v-else-if="item.codigo_qr && item.es_hoy"
                  type="button"
                  class="agenda-btn"
                  :disabled="saving"
                  @click="resolverEventoQr(item.codigo_qr)"
                >
                  {{ item.pagado ? tx('Validar entrada', 'Check in') : tx('Cobrar y validar', 'Charge and check in') }}
                </button>
                <span v-else class="agenda-estado" :class="{ pend: !item.pagado }">{{ item.pagado ? tx('Pagado', 'Paid') : tx('Pago pendiente', 'Payment due') }}</span>
              </li>
            </ul>
          </div>
        </div>

        <!-- MODO FACIAL: estado del reconocimiento -->
        <div v-if="mode === 'facial' && !resultado" class="facial-status" :class="estadoRostro" role="status" aria-live="polite">
          <span class="facial-dot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10v1M15 10v1M9.5 15a3.5 3.5 0 0 0 5 0" /></svg></span>
          <div>
            <strong>{{ tituloRostro }}</strong>
            <p>{{ detalleRostro }}</p>
          </div>
        </div>

        <!-- Registro / búsqueda alternativa plegable (respaldo del QR y del rostro) -->
        <div class="manual" :class="{ open: manualOpen }">
          <button type="button" class="manual-toggle" :aria-expanded="manualOpen" @click="manualOpen = !manualOpen">
            <span class="manual-title">
              <strong>
                {{ scanTab === 'evento'
                  ? tx('Ingresar código de evento manualmente', 'Enter event code manually')
                  : scanTab === 'pago'
                    ? tx('Buscar socio para cobrar', 'Find member to charge')
                    : tx('Registro alternativo', 'Manual check-in') }}
              </strong>
              <span>
                {{ scanTab === 'evento'
                  ? tx('Captura el código EVT-... si la cámara no puede leer el QR', 'Type the EVT-... code if the camera cannot read the QR')
                  : scanTab === 'pago'
                    ? tx('Busca por nombre, correo o inscripción para ir directo a pago', 'Search by name, email or enrollment to go straight to payment')
                    : tx('Busca al socio por nombre, correo o inscripción', 'Search the member by name, email or enrollment') }}
              </span>
            </span>
            <svg class="chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>
          </button>

          <!-- Manual para EVENTOS -->
          <div v-if="manualOpen && scanTab === 'evento'" class="manual-body">
            <p class="access-help">{{ tx('Escribe o pega el código de reserva del evento (ejemplo: EVT-A1B2...).', 'Type or paste the event booking code (example: EVT-A1B2...).') }}</p>
            <form class="access-form" @submit.prevent="resolverEventoManual">
              <div class="field">
                <input
                  v-model.trim="codigoEventoManual"
                  maxlength="40"
                  placeholder="EVT-..."
                  autocomplete="off"
                  :aria-label="tx('Código QR de evento', 'Event QR code')"
                />
              </div>
              <button type="submit" :disabled="saving || !codigoEventoManual.trim()">
                <i v-if="saving" class="spinner"></i>
                {{ saving ? tx('Validando…', 'Validating…') : tx('Validar reserva', 'Validate booking') }}
              </button>
            </form>
          </div>

          <!-- Manual para ASISTENCIA y PAGO -->
          <div v-else-if="manualOpen" class="manual-body">
            <p class="access-help">
              {{ scanTab === 'pago'
                ? tx('Selecciona al cliente (pendiente, inactivo o próximo a vencer) para abrir su pantalla de pago.', 'Select the client (pending, inactive or expiring) to open their payment screen.')
                : tx('Verifica la identidad del socio antes de registrar su entrada.', 'Verify the member identity before checking them in.') }}
            </p>

            <form class="access-form" @submit.prevent="buscarClientes">
              <div class="field">
                <input
                  v-model.trim="busqueda"
                  maxlength="120"
                  minlength="3"
                  :placeholder="tx('Nombre, correo o número de inscripción', 'Name, email or enrollment number')"
                  autocomplete="off"
                  :aria-label="tx('Buscar cliente', 'Search client')"
                />
              </div>
              <button type="submit" :disabled="buscando || busqueda.trim().length < 3">
                <i v-if="buscando" class="spinner"></i>
                {{ buscando ? tx('Buscando…', 'Searching…') : tx('Buscar cliente', 'Search client') }}
              </button>
            </form>

            <div v-if="resultados.length" class="client-results">
              <button
                v-for="cliente in resultados"
                :key="cliente.id_inscripto"
                type="button"
                class="client-result"
                :class="{ selected: seleccionado?.id_inscripto === cliente.id_inscripto }"
                @click="seleccionado = cliente; resultado = null; error = ''"
              >
                <span>
                  <strong>{{ cliente.nombre }}</strong>
                  <small>{{ cliente.correo || tx('Sin correo', 'No email') }} · {{ tx('Inscripción', 'Enrollment') }} #{{ cliente.id_inscripto }} · {{ nombreSede(cliente.sede_registro) }}</small>
                </span>
                <span class="client-status">{{ cliente.estatus }}</span>
              </button>
            </div>
            <p v-else-if="busquedaRealizada" class="access-help">{{ tx('No se encontraron inscripciones con esa búsqueda.', 'No enrollments match that search.') }}</p>

            <p v-if="seleccionado" class="access-help">
              {{ tx('Seleccionado', 'Selected') }}: <strong>{{ seleccionado.nombre }}</strong>
              {{ scanTab === 'pago' ? `(${seleccionado.estatus}).` : tx('. Confirma visualmente su identidad antes de registrar.', '. Visually confirm their identity before checking in.') }}
            </p>

            <button class="manual-submit" type="button" :disabled="saving || !seleccionado" @click="registrarManual">
              {{ scanTab === 'pago'
                ? tx('Ir a cobrar al cliente seleccionado', 'Charge the selected client')
                : (saving ? tx('Registrando…', 'Checking in…') : tx('Registrar entrada del cliente seleccionado', 'Check in the selected client')) }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL DE COBRO Y ACCESO DE EVENTO -->
    <EventPaymentModal
      v-if="eventoEscaneado"
      :sede-id="sedeId"
      :data="eventoEscaneado"
      :token="getToken()"
      :api-base="API"
      @close="eventoEscaneado = null; lastQR = ''"
      @paid="onEventoPagado"
    />

    <footer class="access-foot">
      <button type="button" @click="$emit('close')">{{ tx('Cerrar', 'Close') }}</button>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { encolar, esErrorDeRed, pendientes, sincronizar, type EntradaPendiente } from '@/utils/colaAccesoOffline';
import { textoSeguro } from '@/utils/erroresApi';
import { useUiLang } from '@/composables/useUiLang';
const { tx } = useUiLang();
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { getStoredBranches } from '@/utils/gymSession';
import EventPaymentModal from './EventPaymentModal.vue';
import BotonCamara from '@/components/ui/BotonCamara.vue';
import { useCamara } from '@/composables/useCamara';
import { camaraDisponible, cargarMotorRostro, distancia, leerRostro, textoMotivo } from '@/utils/rostro';
import { escucharLector } from '@/utils/lectorBiometrico';
import { situacionLector } from '@/utils/lectorHuella';

type Cliente = { id_inscripto: number; nombre: string; correo: string | null; estatus: string; sede_registro: number };

const props = defineProps<{ mode: 'facial' | 'scanner'; sedeId: number }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'registered'): void }>();

const router = useRouter();
/** La API manda el número de la sede; aquí se muestra siempre su nombre. */
const nombreSede = (id: unknown) =>
  getStoredBranches().find((b) => b.ID_Sede === Number(id))?.Sede_Colonia || tx('Otra sucursal', 'Another branch');
const scanTab = ref<'asistencia' | 'pago' | 'evento'>('asistencia');

const video = ref<HTMLVideoElement | null>(null);
const codigo = ref('');
const codigoEventoManual = ref('');
const error = ref('');
const notice = ref('');
const saving = ref(false);
const scanning = ref(false);
const cameraReady = ref(false);
const camFailed = ref(false);
const manualOpen = ref(false);
const resultado = ref<Record<string, any> | null>(null);
const eventoEscaneado = ref<any | null>(null);

const busqueda = ref('');
const buscando = ref(false);
const busquedaRealizada = ref(false);
const resultados = ref<Cliente[]>([]);
const seleccionado = ref<Cliente | null>(null);

const { espejo, hayOtra, cambiando, abrir: abrirCamara, cambiar: cambiarCamara, cerrar: cerrarCamara } = useCamara(video);
let frame = 0;
let detector: any = null;
let jsQR: any = null;
let canvas: HTMLCanvasElement | null = null;
let busy = false;
let alive = true;
let lastQR = '';

const tone = computed(() =>
  resultado.value?.bloqueado
    ? 'blocked'
    : resultado.value?.duplicado ? 'dup' : resultado.value?.permitido ? 'ok' : 'warn'
);

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const getToken = () => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const v = store.getItem(key);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const o = JSON.parse(store.getItem(key) || 'null');
        const v = o?.token || o?.access_token || o?.accessToken;
        if (v) return String(v).replace(/^Bearer\s+/i, '');
      } catch { /* dato no JSON */ }
    }
  }
  return '';
};

const api = async (path: string, options: RequestInit = {}) => {
  const token = getToken();
  if (!token) throw new Error(tx('No se encontró la sesión activa.', 'No active session found.'));
  const r = await fetch(`${API}/api/gym/control-acceso/${path}`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...options.headers },
    cache: 'no-store'
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.message || `Error HTTP ${r.status}`);
  return d;
};

const cambiarTab = (tab: 'asistencia' | 'pago' | 'evento') => {
  if (scanTab.value === tab) return;
  scanTab.value = tab;
  error.value = '';
  notice.value = '';
  resultado.value = null;
  eventoEscaneado.value = null;
  lastQR = '';
};

/* ---------- Adeudo o membresía vencida → cobro directo ----------
   El backend decide si la entrada se registra con aviso o se bloquea (Bloqueo en torniquete). En ambos casos,
   si el socio no está al corriente se ofrece su pantalla de cobro y se abre sola tras unos segundos
   (cancelable), para que recepción no tenga que buscarlo. */
const SEGUNDOS_COBRO = 6;
const cuentaCobro = ref(0);
let relojCobro = 0;
const idCobro = computed(() => Number(resultado.value?.id_inscripto || resultado.value?.ID_Inscripto || 0));
const requiereCobro = computed(() => !!resultado.value && !resultado.value.personal && !resultado.value.permitido && idCobro.value > 0);
const cancelarCobro = () => {
  window.clearInterval(relojCobro);
  cuentaCobro.value = 0;
};

/* ---------- Acciones rápidas tras identificar en Asistencia facial ----------
   Mismas salidas que las pestañas del escáner QR: cobrar (la pantalla de pago del socio en esta sede) y sus
   eventos/clases apartados en la sede del escáner, con validación de entrada al evento. El desvío automático
   a cobro por adeudo se conserva; abrir la agenda lo detiene para no sacar a recepción de la consulta. */
type ReservaSocio = { id_reserva: number; tipo: 'evento' | 'clase'; nombre: string; fecha: string; horario: string; instructor: string | null; codigo_qr: string | null; pagado: boolean; asistio: boolean; es_hoy: boolean };
const agendaAbierta = ref(false);
const agendaCargando = ref(false);
const agendaError = ref('');
const agenda = ref<ReservaSocio[]>([]);
let agendaDe = 0;
const accionesSocio = computed(() => props.mode === 'facial' && !!resultado.value && !resultado.value.personal && idCobro.value > 0);
const cargarAgenda = async (id: number) => {
  agendaDe = id;
  agendaCargando.value = true;
  agendaError.value = '';
  try {
    const d = await api(`agenda-socio?sede_id=${props.sedeId}&id_inscripto=${id}`);
    if (agendaDe === id) agenda.value = Array.isArray(d.reservas) ? d.reservas : [];
  } catch (e) {
    if (agendaDe === id) { agenda.value = []; agendaError.value = textoSeguro(e, tx('No se pudieron consultar sus reservas.', 'Could not load their bookings.')); }
  } finally {
    if (agendaDe === id) agendaCargando.value = false;
  }
};
const alternarAgenda = () => {
  cancelarCobro();
  agendaAbierta.value = !agendaAbierta.value;
  if (agendaAbierta.value && agendaDe !== idCobro.value) void cargarAgenda(idCobro.value);
};
// Otro socio identificado: la agenda abierta era del anterior.
watch(idCobro, (id) => {
  if (id === agendaDe) return;
  agendaAbierta.value = false;
  agenda.value = [];
  agendaDe = 0;
});
watch(requiereCobro, (si) => {
  cancelarCobro();
  if (!si || scanTab.value !== 'asistencia') return;
  cuentaCobro.value = SEGUNDOS_COBRO;
  relojCobro = window.setInterval(() => {
    cuentaCobro.value--;
    if (cuentaCobro.value <= 0) {
      cancelarCobro();
      void irAPago(idCobro.value);
    }
  }, 1000);
});

const irAPago = async (idInscripto: number) => {
  cancelarCobro();
  if (!Number.isInteger(idInscripto) || idInscripto <= 0) {
    error.value = tx('No se encontró una inscripción válida para cobrar.', 'No valid enrollment found to charge.');
    return;
  }
  const rol = (sessionStorage.getItem('user_role') || localStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  emit('close');
  await router.push({
    path: `/${rol}/pay/${idInscripto}`,
    query: { sede_id: props.sedeId || undefined }
  });
};

const buscarClientes = async () => {
  if (buscando.value || busqueda.value.trim().length < 3) return;
  buscando.value = true;
  busquedaRealizada.value = false;
  resultados.value = [];
  seleccionado.value = null;
  error.value = '';
  try {
    const d = await api(`buscar?sede_id=${props.sedeId}&q=${encodeURIComponent(busqueda.value.trim())}`);
    resultados.value = Array.isArray(d.clientes) ? d.clientes : [];
    busquedaRealizada.value = true;
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo consultar clientes.', 'Could not load clients.'));
  } finally {
    buscando.value = false;
  }
};

const registrarSolicitud = async (payload: { codigo_qr?: string; id_inscripto?: number; origen?: 'camara' | 'manual' | 'lector' }) => {
  if (busy) return;
  busy = true;
  saving.value = true;
  error.value = '';
  resultado.value = null;
  try {
    const d = await api('registrar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sede_id: props.sedeId, ...payload })
    });
    resultado.value = d;
    if (d.registrado) emit('registered');
    codigo.value = '';
  } catch (e) {
    // Sin red: la entrada se guarda en el equipo con su hora real y se envía al reconectar.
    if (esErrorDeRed(e) && props.sedeId) {
      const guardada = await encolar({ sede_id: Number(props.sedeId), ...payload, escaneado_en: new Date().toISOString() });
      if (guardada) {
        codigo.value = '';
        notice.value = tx('Sin conexión: la entrada quedó guardada en este equipo y se enviará al volver la red.', 'Offline: the entry was saved on this device and will be sent when the connection returns.');
        void contarPendientes();
        return;
      }
    }
    error.value = textoSeguro(e, tx('No fue posible registrar la asistencia.', 'Could not record attendance.'));
  } finally {
    busy = false;
    saving.value = false;
  }
};

/* ---------- Cola offline (IndexedDB) ---------- */
const pendientesOffline = ref(0);
const contarPendientes = async () => { pendientesOffline.value = (await pendientes()).length; };
const enviarPendiente = async (e: EntradaPendiente): Promise<number> => {
  const token = getToken();
  if (!token) return 0;
  try {
    const r = await fetch(`${API}/api/gym/control-acceso/registrar`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sede_id: e.sede_id, codigo_qr: e.codigo_qr, id_inscripto: e.id_inscripto, escaneado_en: e.escaneado_en }),
      cache: 'no-store'
    });
    return r.status;
  } catch {
    return 0;
  }
};
const sincronizarPendientes = async () => {
  const enviadas = await sincronizar(enviarPendiente);
  await contarPendientes();
  if (enviadas > 0) {
    notice.value = tx(`Se enviaron ${enviadas} entradas guardadas sin conexión.`, `${enviadas} offline entries were sent.`);
    emit('registered');
  }
};
const alVolverRed = () => { void sincronizarPendientes(); };
onMounted(() => { void sincronizarPendientes(); window.addEventListener('online', alVolverRed); });
onUnmounted(() => window.removeEventListener('online', alVolverRed));

const resolverParaPago = async (codigoQr: string) => {
  if (busy) return;
  busy = true;
  saving.value = true;
  error.value = '';
  resultado.value = null;
  try {
    const d = await api('resolver-qr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sede_id: props.sedeId, codigo_qr: codigoQr })
    });
    const idInscripto = Number(d.ID_Inscripto ?? d.id_inscripto ?? 0);
    if (!idInscripto) throw new Error(tx('No se encontró la inscripción asociada a este QR.', 'No enrollment linked to this QR.'));
    codigo.value = '';
    await irAPago(idInscripto);
  } catch (e) {
    error.value = textoSeguro(e, tx('No fue posible abrir el pago de este QR.', 'Could not open payment for this QR.'));
    lastQR = '';
  } finally {
    busy = false;
    saving.value = false;
  }
};

const resolverEventoQr = async (codigoQr: string) => {
  if (busy) return;
  busy = true;
  saving.value = true;
  error.value = '';
  notice.value = '';
  resultado.value = null;
  try {
    const token = getToken();
    if (!token) throw new Error(tx('No se encontró la sesión activa.', 'No active session found.'));
    const r = await fetch(`${API}/api/gym/eventos-reservas/resolver-qr`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ sede_id: props.sedeId, codigo_qr: codigoQr })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d?.message || `Error HTTP ${r.status}`);
    eventoEscaneado.value = d;
    codigoEventoManual.value = '';
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo validar el QR del evento.', 'Could not validate the event QR.'));
    lastQR = '';
  } finally {
    busy = false;
    saving.value = false;
  }
};

const resolverEventoManual = async () => {
  const code = codigoEventoManual.value.trim().toUpperCase();
  if (!code) return;
  await resolverEventoQr(code);
};

const onEventoPagado = (res: any) => {
  eventoEscaneado.value = null;
  lastQR = '';
  if (agendaAbierta.value && agendaDe) void cargarAgenda(agendaDe);
  notice.value = res?.message || tx('Pago y entrada al evento confirmados.', 'Event payment and entry confirmed.');
  emit('registered');
};

const registrar = async () => {
  if (codigo.value.length !== 64) return;
  if (scanTab.value === 'pago') {
    await resolverParaPago(codigo.value);
    return;
  }
  await registrarSolicitud({ codigo_qr: codigo.value });
};

const registrarManual = async () => {
  if (!seleccionado.value) return;
  if (scanTab.value === 'pago') {
    await irAPago(seleccionado.value.id_inscripto);
    return;
  }
  await registrarSolicitud({ id_inscripto: seleccionado.value.id_inscripto });
};

/* ---------- Asistencia facial ----------
   Cada ~1 s se lee un cuadro; con un único rostro claro se envía su vector (nunca la foto) y el backend lo
   compara solo con los socios de esta sede. Tras un resultado se pausa unos segundos y el mismo socio no se
   reenvía durante 2 minutos (el backend además deja una sola entrada al día). Si falla, QR o registro manual. */
const estadoRostro = ref<'cargando' | 'buscando' | 'enviando' | 'pausa' | 'sin-coincidencia' | 'error'>('cargando');
const motivoRostro = ref('');
let fallosRostro = 0;
const recientes = new Map<number, number>();

const textoChipRostro = computed(() => ({
  cargando: tx('Preparando', 'Preparing'),
  buscando: tx('Buscando rostro', 'Looking for a face'),
  enviando: tx('Identificando', 'Identifying'),
  pausa: tx('Listo', 'Done'),
  'sin-coincidencia': tx('Sin coincidencia', 'No match'),
  error: tx('Sin reconocimiento', 'Recognition off'),
}[estadoRostro.value]));
const tituloRostro = computed(() => ({
  cargando: tx('Cargando el modelo facial…', 'Loading face model…'),
  buscando: tx('Esperando a un socio', 'Waiting for a member'),
  enviando: tx('Identificando…', 'Identifying…'),
  pausa: tx('Entrada procesada', 'Check-in processed'),
  'sin-coincidencia': tx('Rostro no reconocido en esta sede', 'Face not recognized at this branch'),
  error: tx('Reconocimiento facial no disponible', 'Face recognition unavailable'),
}[estadoRostro.value]));
const detalleRostro = computed(() => {
  if (motivoRostro.value) return motivoRostro.value;
  if (estadoRostro.value === 'sin-coincidencia') {
    return fallosRostro >= 3
      ? tx('Usa el QR del socio o el registro alternativo de abajo. Si aún no registra su rostro, hazlo desde su ficha.', 'Use the member QR or manual check-in below. If they have no saved face, add it from their profile.')
      : tx('Pide al socio mirar de frente, sin gorra ni lentes oscuros.', 'Ask the member to face the camera, without cap or sunglasses.');
  }
  return tx('Solo se identifican socios con rostro registrado y consentimiento, inscritos en esta sede.', 'Only members with a saved face and consent, enrolled at this branch, are identified.');
});

const esperarMs = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

const enviarRostro = async (descriptor: number[]) => {
  const token = getToken();
  if (!token) throw new Error(tx('No se encontró la sesión activa.', 'No active session found.'));
  const r = await fetch(`${API}/api/gym/control-acceso/rostro`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ sede_id: props.sedeId, descriptor }),
    cache: 'no-store',
  });
  const d = await r.json().catch(() => ({}));
  return { status: r.status, d };
};

let rostroActivo = true;
const detenerRostro = (motivo: string) => {
  rostroActivo = false;
  scanning.value = false;
  estadoRostro.value = 'error';
  motivoRostro.value = motivo;
  manualOpen.value = true;
};

const cicloRostro = async () => {
  let anterior: number[] | null = null;
  let fallosLocales = 0;
  while (alive && rostroActivo) {
    const v = video.value;
    // En pausa mientras recepción cobra, consulta la agenda del socio o valida un evento.
    if (!v || v.readyState < 2 || saving.value || cuentaCobro.value > 0 || agendaAbierta.value || eventoEscaneado.value) { await esperarMs(300); continue; }
    try {
      const lectura = await leerRostro(v);
      fallosLocales = 0;
      if (!lectura.ok) {
        anterior = null;
        estadoRostro.value = 'buscando';
        motivoRostro.value = lectura.motivo === 'sin-rostro' ? '' : textoMotivo(lectura.motivo);
        await esperarMs(450);
        continue;
      }
      // Solo se envía con dos lecturas seguidas de la misma cara (evita cuadros movidos al ir caminando,
      // que daban falsos "no reconocido").
      if (!anterior || distancia(anterior, lectura.descriptor) > 0.35) {
        anterior = lectura.descriptor;
        estadoRostro.value = 'buscando';
        motivoRostro.value = tx('Mantente quieto un momento…', 'Hold still for a moment…');
        await esperarMs(250);
        continue;
      }
      anterior = null;
      motivoRostro.value = '';
      estadoRostro.value = 'enviando';
      saving.value = true;
      const { status, d } = await enviarRostro(lectura.descriptor);
      saving.value = false;
      if (status === 404 && d?.reconocido === false) {
        fallosRostro++;
        estadoRostro.value = 'sin-coincidencia';
        if (fallosRostro >= 3) manualOpen.value = true;
        await esperarMs(2500);
        continue;
      }
      if (status === 503 || status === 401) {
        detenerRostro(d?.message || tx('La asistencia facial no está disponible. Usa el QR o el registro alternativo.', 'Face check-in is unavailable. Use the QR or manual check-in.'));
        return;
      }
      if (status >= 400) {
        // 403: su membresía no incluye esta sede, o está congelada/eliminada. Es un resultado, no un fallo.
        resultado.value = { mensaje: d?.message || `Error HTTP ${status}`, nombre: '', permitido: false, bloqueado: true, personal: true };
        estadoRostro.value = 'pausa';
        await esperarMs(4000);
        continue;
      }
      fallosRostro = 0;
      const id = Number(d.id_inscripto || 0);
      const ultimo = recientes.get(id) || 0;
      if (!(id && Date.now() - ultimo < 120000 && d.duplicado)) {
        resultado.value = d;
        error.value = '';
        if (d.registrado) emit('registered');
      }
      if (id) recientes.set(id, Date.now());
      estadoRostro.value = 'pausa';
      await esperarMs(4000);
    } catch (e) {
      saving.value = false;
      fallosLocales++;
      if (fallosLocales >= 3) {
        detenerRostro(textoSeguro(e, tx('El reconocimiento falló varias veces en este equipo. Usa el QR o el registro alternativo.', 'Recognition failed several times on this device. Use the QR or manual check-in.')));
        return;
      }
      await esperarMs(1500);
    }
  }
};

const iniciarRostro = async () => {
  try {
    await cargarMotorRostro();
    if (!alive) return;
    estadoRostro.value = 'buscando';
    scanning.value = true;
    void cicloRostro();
  } catch {
    estadoRostro.value = 'error';
    motivoRostro.value = tx('No se pudo cargar el modelo de reconocimiento en este equipo. Usa el QR o el registro alternativo.', 'Could not load the recognition model on this device. Use the QR or manual check-in.');
    manualOpen.value = true;
  }
};

/* ---------- Credencial de personal (FFP-…) o del dueño (FFD-…) leída en el escáner ---------- */
const PATRON_PERSONAL = /^FF[PD]-\d{1,10}-[a-f0-9]{24}$/;
const verificarPersonal = async (codigoPersonal: string) => {
  if (busy) return;
  busy = true;
  saving.value = true;
  error.value = '';
  try {
    const d = await api('verificar-personal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sede_id: props.sedeId, codigo: codigoPersonal }),
    });
    resultado.value = {
      mensaje: d.mensaje,
      nombre: `${d.nombre} · ${d.rol}`,
      estatus: d.activo ? tx('Personal activo', 'Active staff') : tx('Baja', 'Inactive'),
      permitido: !!d.autorizado,
      bloqueado: !d.activo,
      sede_registro: '—',
      sede_escaneo: props.sedeId,
      personal: true,
    };
  } catch (e) {
    error.value = textoSeguro(e, tx('Credencial de personal no válida.', 'Invalid staff badge.'));
  } finally {
    busy = false;
    saving.value = false;
  }
};

/* Lee un cuadro de la cámara y devuelve el texto del QR (o '') */
const decodeFrame = async (): Promise<string> => {
  const v = video.value;
  if (!v) return '';
  if (detector) {
    const found = await detector.detect(v);
    return String(found?.[0]?.rawValue || '').trim();
  }
  if (jsQR && v.videoWidth) {
    canvas ??= document.createElement('canvas');
    const w = Math.min(v.videoWidth, 800);
    const h = Math.round((v.videoHeight * w) / v.videoWidth);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return '';
    ctx.drawImage(v, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const code = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
    return String(code?.data || '').trim();
  }
  return '';
};

const scan = async () => {
  if (!alive || (!detector && !jsQR) || !video.value) return;
  try {
    if (video.value.readyState >= 2 && !saving.value && !busy && !eventoEscaneado.value) {
      const raw = await decodeFrame();
      if (raw && raw !== lastQR) {
        if (scanTab.value === 'evento' && /^EVT-[A-F0-9]{32}$/i.test(raw)) {
          lastQR = raw;
          await resolverEventoQr(raw);
        } else if (scanTab.value === 'asistencia' && PATRON_PERSONAL.test(raw)) {
          lastQR = raw;
          await verificarPersonal(raw);
        } else if (scanTab.value !== 'evento' && raw.length === 64) {
          lastQR = raw;
          codigo.value = raw;
          await registrar();
        }
      }
    }
  } catch { /* cuadro no legible */ }
  if (alive) frame = window.setTimeout(scan, 400);
};

onMounted(async () => {
  if (props.mode === 'facial' && !camaraDisponible()) {
    camFailed.value = true;
    manualOpen.value = true;
    estadoRostro.value = 'error';
    motivoRostro.value = tx('Este navegador no da acceso a la cámara (se necesita HTTPS y permiso). Usa el registro alternativo.', 'This browser has no camera access (HTTPS and permission required). Use manual check-in.');
    return;
  }
  try {
    const abierta = props.mode === 'scanner' ? await abrirCamara('environment', 'qr') : await abrirCamara('user', 'rostro');
    if (!alive || !abierta) return;
    if (props.mode === 'scanner') {
      const D = (window as any).BarcodeDetector;
      if (D) {
        detector = new D({ formats: ['qr_code'] });
      } else {
        try {
          jsQR = (await import('jsqr')).default;
        } catch {
          notice.value = tx('No se pudo cargar el lector QR de respaldo. Usa el registro alternativo.', 'Could not load the backup QR reader. Use manual check-in.');
          manualOpen.value = true;
        }
      }
      if (detector || jsQR) {
        scanning.value = true;
        void scan();
      }
    } else {
      void iniciarRostro();
    }
  } catch {
    estadoRostro.value = 'error';
    camFailed.value = true;
    manualOpen.value = true;
    notice.value = tx('La cámara no está disponible. Revisa los permisos o usa el registro alternativo.', 'Camera unavailable. Check permissions or use manual check-in.');
  }
});

/* ---------- Lector conectado al equipo ----------
   - Lectores QR/tarjeta tipo teclado: escriben el código muy rápido y terminan con Enter.
   - Integraciones (torniquete, lector de huella con su propio software): disparan
     window.dispatchEvent(new CustomEvent('sahwa:lector', { detail: { codigo } })) con el código de acceso
     del socio que el lector ya identificó. Pasa por las mismas reglas de sede, adeudo y duplicados. */
const procesarLector = async (texto: string) => {
  const raw = texto.trim();
  if (props.mode !== 'scanner' && props.mode !== 'facial') return;
  if (PATRON_PERSONAL.test(raw)) { await verificarPersonal(raw); return; }
  if (!/^[a-f0-9]{64}$/i.test(raw)) return;
  if (scanTab.value === 'pago') { await resolverParaPago(raw); return; }
  if (scanTab.value === 'asistencia') await registrarSolicitud({ codigo_qr: raw, origen: 'lector' });
};
let bufferLector = '';
let ultimaTecla = 0;
const alTeclear = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  const ahora = Date.now();
  if (ahora - ultimaTecla > 80) bufferLector = '';
  ultimaTecla = ahora;
  if (e.key === 'Enter') {
    if (bufferLector.length >= 20) { e.preventDefault(); void procesarLector(bufferLector); }
    bufferLector = '';
  } else if (e.key.length === 1) {
    bufferLector = (bufferLector + e.key).slice(-80);
  }
};
/** Huella reconocida por el lector de recepción: asistencia (o, en la pestaña de pago, abrir su cobro). */
const procesarHuella = async (identificador: string) => {
  if (busy) return;
  busy = true;
  saving.value = true;
  error.value = '';
  resultado.value = null;
  const soloIdentificar = scanTab.value === 'pago';
  try {
    const d = await api('huella', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sede_id: props.sedeId, identificador, solo_identificar: soloIdentificar }),
    });
    if (soloIdentificar && d.id_inscripto) { await irAPago(Number(d.id_inscripto)); return; }
    resultado.value = d;
    if (d.registrado) emit('registered');
  } catch (e) {
    error.value = textoSeguro(e, tx('Huella no reconocida. Usa el QR o el registro alternativo.', 'Fingerprint not recognized. Use the QR or manual check-in.'));
  } finally {
    saving.value = false;
    busy = false;
  }
};
let dejarDeEscucharLector: (() => void) | null = null;
onMounted(() => {
  window.addEventListener('keydown', alTeclear);
  dejarDeEscucharLector = escucharLector((l) => {
    if (l.huella) { if (scanTab.value !== 'evento') void procesarHuella(l.huella); }
    else if (l.desconocida) { resultado.value = null; error.value = tx('Esa huella no está registrada en esta computadora. Regístrala desde la ficha del socio o usa el QR.', 'That fingerprint is not saved on this computer. Save it from the member file or use the QR.'); }
    else if (l.codigo) void procesarLector(l.codigo);
  });
});

onUnmounted(() => {
  cancelarCobro();
  window.removeEventListener('keydown', alTeclear);
  dejarDeEscucharLector?.();
  alive = false;
  window.clearTimeout(frame);
  cerrarCamara();
});
</script>

<style scoped>
.access-panel {
  --a-hl: var(--hl, #d4d4d4);
  --a-hl-soft: color-mix(in srgb, var(--a-hl) 12%, transparent);
  --a-hl-line: color-mix(in srgb, var(--a-hl) 42%, transparent);
  --a-card: var(--card, #121212);
  --a-line: var(--line, rgba(255, 255, 255, 0.07));
  --a-line2: var(--line2, rgba(255, 255, 255, 0.13));
  --a-title: var(--title, #fff);
  --a-text2: var(--text2, rgba(245, 245, 244, 0.66));
  --a-text3: var(--text3, rgba(245, 245, 244, 0.45));
  --a-surface: var(--surface, rgba(255, 255, 255, 0.03));
  --ease: cubic-bezier(0.22, 1, 0.36, 1);

  width: min(96vw, 1000px);
  max-height: 94vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--ui-title);
  font-family: var(--ff-font-body);
  background:
    radial-gradient(420px 200px at 100% 0%, var(--a-hl-soft), transparent 70%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.04), transparent 30%),
    var(--a-card);
  border: 1px solid var(--a-line2);
  border-radius: 24px;
  box-shadow: 0 40px 90px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  animation: panel-in 0.26s var(--ease);
}

@keyframes panel-in {
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: none; }
}

.access-head { flex: none; padding: 20px 24px 18px; display: flex; align-items: flex-start; gap: 15px; border-bottom: 1px solid var(--a-line); }
.head-icon { width: 46px; height: 46px; flex: none; display: grid; place-items: center; color: var(--a-hl); background: var(--a-hl-soft); border: 1px solid var(--a-hl-line); border-radius: 14px; }
.head-icon svg, .close-btn svg, .msg svg, .manual-toggle svg, .camera-placeholder svg, .result-icon svg, .scanner-tab svg { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.head-icon svg { width: 22px; height: 22px; }
.head-copy { min-width: 0; flex: 1; }
.eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; color: var(--a-hl); font-size: 0.625rem; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; }
.eyebrow::before { content: ''; width: 14px; height: 2px; border-radius: 2px; background: var(--a-hl); }
.access-head h2 { margin: 0; color: var(--a-title); font-family: var(--ff-font-heading); font-size: 1.5625rem; font-weight: 600; letter-spacing: 0.2px; }
.access-head p { margin: 4px 0 0; color: var(--a-text2); font-size: 0.8125rem; }
.close-btn { width: 38px; height: 38px; flex: none; display: grid; place-items: center; color: rgba(255, 255, 255, 0.7); cursor: pointer; background: rgba(255, 255, 255, 0.05); border: 1px solid var(--a-line2); border-radius: 11px; transition: background 0.2s ease, color 0.2s ease, transform 0.25s var(--ease); }
.close-btn svg { width: 17px; height: 17px; }
.close-btn:hover { color: #fff; background: rgba(255, 255, 255, 0.1); transform: rotate(90deg); }

.access-body { flex: 1; min-height: 0; padding: 18px 24px 20px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.18) transparent; }
.access-body { overflow-x: hidden; }
.access-body > * { flex: none; min-width: 0; max-width: 100%; }

/* ---------- Pestañas Asistencia / Cobrar / Eventos ---------- */
.scanner-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 4px; background: var(--a-surface); border: 1px solid var(--a-line2); border-radius: 14px; }
.scanner-tab { height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; border: 0; border-radius: 10px; background: transparent; color: var(--a-text2); font-family: inherit; font-size: 0.7812rem; font-weight: 700; cursor: pointer; transition: background 0.18s ease, color 0.18s ease; }
.scanner-tab svg { width: 15px; height: 15px; flex: none; }
.scanner-tab:hover:not(.active) { color: #fff; background: rgba(255, 255, 255, 0.05); }
.scanner-tab.active { background: var(--a-hl); color: var(--ff-tinta); box-shadow: 0 6px 18px -6px var(--a-hl); }

.camera-frame { position: relative; width: 100%; aspect-ratio: 4 / 3; min-height: 300px; max-height: 60vh; overflow: hidden; background: radial-gradient(circle at 50% 40%, rgba(255, 255, 255, 0.05), transparent 60%), color-mix(in srgb, var(--ui-bg) 55%, #000); border: 1px solid var(--a-line2); border-radius: 20px; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.4); }
.camera-frame video { width: 100%; height: 100%; object-fit: cover; display: block; }
.lector-usb { display: flex; align-items: center; gap: 10px; margin: 0; color: var(--a-text2); font-size: 0.8125rem; line-height: 1.4; }
.lector-usb svg { width: 20px; height: 20px; flex: none; fill: none; stroke: var(--ui-warning); stroke-width: 1.8; stroke-linecap: round; }
.lector-usb.listo svg { stroke: var(--ui-success); }
.camera-frame video.espejo { transform: scaleX(-1); }
.camera-placeholder { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--a-text3); font-size: 0.8125rem; font-weight: 600; }
.camera-placeholder svg { width: 42px; height: 42px; opacity: 0.8; }
.scan-box { position: absolute; top: 50%; left: 50%; height: 72%; max-height: 380px; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 20px; box-shadow: 0 0 0 999px rgba(0, 0, 0, 0.45); pointer-events: none; }
.corner { position: absolute; width: 36px; height: 36px; border: 0 solid var(--a-hl); filter: drop-shadow(0 0 6px var(--a-hl-line)); }
.corner.tl { top: 0; left: 0; border-top-width: 4px; border-left-width: 4px; border-top-left-radius: 20px; }
.corner.tr { top: 0; right: 0; border-top-width: 4px; border-right-width: 4px; border-top-right-radius: 20px; }
.corner.bl { bottom: 0; left: 0; border-bottom-width: 4px; border-left-width: 4px; border-bottom-left-radius: 20px; }
.corner.br { bottom: 0; right: 0; border-bottom-width: 4px; border-right-width: 4px; border-bottom-right-radius: 20px; }
.scan-line { position: absolute; left: 12px; right: 12px; height: 2px; border-radius: 2px; background: linear-gradient(90deg, transparent, var(--a-hl), transparent); box-shadow: 0 0 14px var(--a-hl); animation: sweep 2.2s ease-in-out infinite; }
@keyframes sweep { 0%, 100% { top: 8%; } 50% { top: 92%; } }
.face-guide { position: absolute; top: 50%; left: 50%; height: 78%; max-height: 400px; aspect-ratio: 3 / 4; transform: translate(-50%, -50%); border: 2px dashed var(--a-hl-line); border-radius: 50%; box-shadow: 0 0 0 999px rgba(0, 0, 0, 0.45); pointer-events: none; }
.cam-chip { position: absolute; top: 14px; left: 14px; padding: 6px 12px 6px 10px; display: inline-flex; align-items: center; gap: 8px; color: var(--ui-title); font-size: 0.6875rem; font-weight: 700; background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 70%, transparent); border: 1px solid var(--a-line2); border-radius: 999px; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
.cam-chip i { width: 7px; height: 7px; border-radius: 50%; background: var(--ui-text); }
.cam-chip.live { color: var(--ui-success); border-color: color-mix(in srgb, var(--ui-success) 35%, transparent); }
.cam-chip.live i { background: var(--ui-success); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 20%, transparent), 0 0 10px var(--ui-success); animation: pulse 1.4s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: 0.4; } }

.msg { margin: 0; padding: 12px 14px; display: flex; align-items: flex-start; gap: 11px; font-size: 0.7812rem; line-height: 1.5; border: 1px solid; border-radius: 13px; }
.msg svg { width: 18px; height: 18px; flex: none; margin-top: 1px; }
.msg.info { color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 9%, transparent); border-color: color-mix(in srgb, var(--ui-accent) 28%, transparent); }
.btn-link { margin-left: auto; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
.msg.danger { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 9%, transparent); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 30%, transparent); }

.manual { background: var(--a-surface); border: 1px solid var(--a-line); border-radius: 16px; overflow: hidden; }
.manual-toggle { width: 100%; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; color: inherit; text-align: left; cursor: pointer; background: transparent; border: 0; transition: background 0.2s ease; }
.manual-toggle:hover { background: rgba(255, 255, 255, 0.035); }
.manual-title { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.manual-title strong { color: var(--a-title); font-size: 0.8438rem; }
.manual-title span { color: var(--a-text3); font-size: 0.75rem; }
.chev { width: 18px; height: 18px; flex: none; color: var(--a-text2); transition: transform 0.25s var(--ease); }
.manual.open .chev { transform: rotate(180deg); }
.manual-body { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 12px; border-top: 1px solid var(--a-line); }
.access-help { margin: 0; color: var(--a-text2); font-size: 0.7812rem; line-height: 1.5; }
.access-help strong { color: var(--a-title); }
.access-form { display: flex; gap: 10px; flex-wrap: wrap; }
.field { flex: 1 1 220px; min-width: 0; }
.field input { width: 100%; height: 46px; padding: 0 14px; color: #fff; font-size: 0.8125rem; background: rgba(0, 0, 0, 0.35); border: 1px solid var(--a-line2); border-radius: 12px; outline: none; transition: border-color 0.2s ease, box-shadow 0.2s ease; }
.field input::placeholder { color: var(--a-text3); }
.field input:focus { border-color: var(--a-hl); box-shadow: 0 0 0 3px var(--a-hl-soft); }
.access-form button, .manual-submit { height: 46px; padding: 0 20px; display: inline-flex; align-items: center; justify-content: center; gap: 9px; color: var(--ui-on-primary, #0a0a0a); font-size: 0.8438rem; font-weight: 700; cursor: pointer; background: linear-gradient(180deg, color-mix(in srgb, var(--a-hl) 92%, white), var(--a-hl)); border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 12px; box-shadow: 0 12px 26px -12px var(--a-hl); transition: transform 0.2s var(--ease), filter 0.2s ease; }
.access-form button { flex: 0 0 auto; }
.manual-submit { width: 100%; }
.access-form button:hover:not(:disabled), .manual-submit:hover:not(:disabled) { filter: brightness(1.1); transform: translateY(-1px); }
.access-form button:disabled, .manual-submit:disabled { color: var(--a-text3); cursor: not-allowed; background: rgba(255, 255, 255, 0.05); border-color: var(--a-line2); box-shadow: none; }
.spinner { width: 16px; height: 16px; border: 2px solid rgba(255, 255, 255, 0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.client-results { max-height: 210px; display: flex; flex-direction: column; gap: 7px; overflow: auto; }
.client-result { width: 100%; padding: 11px 13px; display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--a-title); text-align: left; cursor: pointer; background: rgba(255, 255, 255, 0.04); border: 1px solid var(--a-line2); border-radius: 12px; transition: background 0.2s ease, border-color 0.2s ease; }
.client-result:hover { background: rgba(255, 255, 255, 0.07); }
.client-result.selected { border-color: var(--a-hl); background: var(--a-hl-soft); }
.client-result > span:first-child { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.client-result strong { font-size: 0.7812rem; }
.client-result small { color: var(--a-text2); font-size: 0.6875rem; overflow-wrap: anywhere; }
.client-status { color: var(--a-hl); font-size: 0.6562rem; font-weight: 700; white-space: nowrap; }

.facial-status { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border: 1px solid var(--ui-border); border-radius: 16px; background: var(--ui-surface-2); }
.facial-status strong { display: block; color: var(--a-title); font-size: 0.8438rem; }
.facial-status p { margin: 4px 0 0; color: var(--a-text2); font-size: 0.7812rem; line-height: 1.5; }
.facial-dot { width: 10px; height: 10px; flex: none; margin-top: 4px; border-radius: 50%; background: var(--ui-muted); }
.facial-status.buscando .facial-dot, .facial-status.enviando .facial-dot { background: var(--ui-primary); animation: facial-pulso 1.2s ease-in-out infinite; }
.facial-status.pausa .facial-dot { background: var(--ui-success); }
.facial-status.sin-coincidencia .facial-dot { background: var(--ui-warning); }
.facial-status.error .facial-dot { background: var(--ui-danger); }
@keyframes facial-pulso { 50% { opacity: 0.35; transform: scale(0.8); } }

/* La columna del badge nunca crece más que el espacio libre (antes era `auto` y los botones que ocupan todas las
   columnas le pasaban su ancho mínimo: la tarjeta se ensanchaba y el modal recortaba badge y botones a la derecha). */
.result { --tone: var(--ui-success); min-width: 0; max-width: 100%; padding: 16px; display: grid; grid-template-columns: 44px minmax(0, 1fr) minmax(0, max-content); align-items: center; gap: 4px 14px; background: radial-gradient(240px 110px at 0% 0%, color-mix(in srgb, var(--tone) 14%, transparent), transparent 75%), color-mix(in srgb, var(--tone) 6%, transparent); border: 1px solid color-mix(in srgb, var(--tone) 38%, transparent); border-radius: 16px; animation: panel-in 0.28s var(--ease); }
.result.warn { --tone: var(--ui-warning); }
.result.dup { --tone: var(--ui-text); }
.result.blocked { --tone: var(--ui-danger); }
.result-icon { width: 44px; height: 44px; display: grid; place-items: center; color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent); border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent); border-radius: 13px; }
.result-icon svg { width: 21px; height: 21px; stroke-width: 2.2; }
.result-main { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.result-main strong { color: var(--a-title); font-size: 0.9062rem; }
.result-name { overflow: hidden; color: var(--a-text2); font-size: 0.7812rem; text-overflow: ellipsis; white-space: nowrap; }
.badge { min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; justify-self: end; padding: 5px 11px; color: var(--tone); font-size: 0.6875rem; font-weight: 800; white-space: nowrap; background: color-mix(in srgb, var(--tone) 13%, transparent); border: 1px solid color-mix(in srgb, var(--tone) 34%, transparent); border-radius: 999px; }
.result-meta { grid-column: 1 / -1; min-width: 0; margin: 12px 0 0; padding-top: 12px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; border-top: 1px solid var(--a-line); }
.result-meta div { min-width: 0; overflow-wrap: anywhere; display: flex; flex-direction: column; gap: 3px; }
.result-meta dt { color: var(--a-text3); font-size: 0.6562rem; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; }
.result-meta dd { margin: 0; color: var(--a-title); font-size: 0.8125rem; font-weight: 600; }
.result-notice { grid-column: 1 / -1; min-width: 0; overflow-wrap: anywhere; margin: 10px 0 0; padding: 10px 12px; color: var(--tone); font-size: 0.7812rem; line-height: 1.5; background: color-mix(in srgb, var(--tone) 9%, transparent); border-radius: 10px; }
.result-pay-btn { grid-column: 1 / -1; width: 100%; min-width: 0; margin-top: 12px; min-height: 42px; padding: 8px 14px; line-height: 1.3; white-space: normal; overflow-wrap: anywhere; border: 1px solid var(--a-hl-line); border-radius: 11px; background: var(--a-hl); color: var(--ff-tinta); font-size: 0.8125rem; font-weight: 800; cursor: pointer; transition: filter 0.18s ease, transform 0.18s var(--ease); }
.result-pay-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
.result-stay-btn { grid-column: 1 / -1; width: 100%; min-width: 0; margin-top: 6px; min-height: 36px; padding: 6px 14px; line-height: 1.3; white-space: normal; overflow-wrap: anywhere; border: 1px solid var(--ui-border); border-radius: 11px; background: transparent; color: var(--a-text2); font-size: 0.78rem; font-weight: 600; cursor: pointer; }
.result-stay-btn:focus-visible { outline: 2px solid var(--a-hl); outline-offset: 2px; }
.quick-actions { grid-column: 1 / -1; min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 8px; margin-top: 12px; }
.qa-btn { min-width: 0; text-align: center; overflow-wrap: anywhere; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 14px; border: 1px solid var(--ui-border); border-radius: 11px; background: var(--ui-surface-2); color: var(--a-title); font-size: 0.8125rem; font-weight: 700; cursor: pointer; transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s var(--ease); }
.qa-btn svg { width: 17px; height: 17px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.qa-btn:hover { border-color: var(--a-hl-line); transform: translateY(-1px); }
.qa-btn:active { transform: translateY(0); }
.qa-btn.active { border-color: var(--a-hl-line); background: color-mix(in srgb, var(--a-hl) 14%, transparent); }
.qa-btn:focus-visible, .agenda-btn:focus-visible { outline: 2px solid var(--a-hl); outline-offset: 2px; }
.agenda-socio { grid-column: 1 / -1; margin-top: 10px; padding: 12px; border: 1px solid var(--ui-border); border-radius: 14px; background: var(--ui-surface-2); animation: panel-in 0.24s var(--ease); }
.agenda-socio .access-help { margin: 0; display: flex; align-items: center; gap: 8px; }
.agenda-error { color: var(--ui-danger); }
.agenda-socio .spinner { border-color: color-mix(in srgb, var(--ui-primary) 25%, transparent); border-top-color: var(--ui-primary); }
.agenda-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; max-height: 260px; overflow-y: auto; }
.agenda-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid var(--ui-border); border-radius: 11px; background: var(--ui-surface); }
.agenda-info { display: grid; gap: 2px; min-width: 0; }
.agenda-info strong { color: var(--a-title); font-size: 0.8438rem; overflow-wrap: anywhere; }
.agenda-info small { color: var(--a-text2); font-size: 0.75rem; }
.agenda-tipo { justify-self: start; padding: 1px 8px; border-radius: 999px; font-size: 0.6875rem; font-weight: 800; letter-spacing: 0.02em; text-transform: uppercase; color: var(--ui-primary); background: color-mix(in srgb, var(--ui-primary) 12%, transparent); }
.agenda-tipo.evento { color: var(--a-hl); background: color-mix(in srgb, var(--a-hl) 14%, transparent); }
.agenda-estado { flex: none; font-size: 0.75rem; font-weight: 700; color: var(--a-text2); }
.agenda-estado.ok { color: var(--ui-success); }
.agenda-estado.pend { color: var(--ui-warning); }
.agenda-btn { flex: none; min-height: 36px; padding: 0 12px; border: 1px solid var(--a-hl-line); border-radius: 10px; background: var(--a-hl); color: var(--ff-tinta); font-size: 0.78rem; font-weight: 800; cursor: pointer; }
.agenda-btn:disabled { opacity: 0.6; cursor: wait; }

.access-foot { flex: none; padding: 12px 24px 18px; display: flex; justify-content: flex-end; border-top: 1px solid var(--a-line); }
.access-foot button { padding: 11px 26px; color: var(--ui-title); font-size: 0.8125rem; font-weight: 600; cursor: pointer; background: rgba(255, 255, 255, 0.05); border: 1px solid var(--a-line2); border-radius: 11px; transition: background 0.2s ease; }
.access-foot button:hover { background: rgba(255, 255, 255, 0.1); }

.close-btn:focus-visible, .scanner-tab:focus-visible, .manual-toggle:focus-visible, .access-form button:focus-visible, .manual-submit:focus-visible, .client-result:focus-visible, .result-pay-btn:focus-visible, .access-foot button:focus-visible { outline: 2px solid var(--a-hl); outline-offset: 2px; }

@media (max-width: 640px) {
  .result { grid-template-columns: 40px minmax(0, 1fr); }
  .badge { grid-column: 2; justify-self: start; margin-top: 4px; white-space: normal; }
}
@media (max-width: 520px) {
  .access-panel { width: 100%; max-height: 97vh; border-radius: 20px; }
  .access-head { padding: 14px 14px 12px; gap: 11px; }
  .head-icon { width: 40px; height: 40px; border-radius: 12px; }
  .access-head h2 { font-size: 1.25rem; }
  .access-head p { font-size: 0.75rem; }
  .access-body { padding: 12px 12px 16px; gap: 12px; }
  .scanner-tab { font-size: 0.7188rem; gap: 5px; }
  .camera-frame { min-height: 280px; max-height: 62vh; border-radius: 16px; }
  .scan-box { height: 76%; }
  .access-form button { flex: 1 1 100%; }
  .access-foot { padding: 10px 14px 14px; }
  .access-foot button { width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .access-panel, .result { animation: none; }
  .scan-line, .cam-chip.live i, .spinner { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; }
  .close-btn:hover { transform: none; }
}

/* Cámara a un lado; al otro, quién es y qué hacer. En el teléfono, el resultado queda justo debajo de la cámara. */
.eyebrow.eyebrow { font-size: .84rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.eyebrow::before { display: none; }
.access-head p { font-size: .92rem; }
.access-lado { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.access-body .msg { font-size: .9rem; }

.facial-status { flex-direction: column; align-items: center; gap: 16px; padding: 30px 22px; text-align: center; }
.facial-status strong { font: 600 1.35rem/1.25 var(--ff-font-heading); }
.facial-status p { max-width: 38ch; margin: 7px auto 0; font-size: .92rem; }
.facial-dot { display: grid; place-items: center; width: 68px; height: 68px; margin: 0; color: var(--punto, var(--ui-muted)); background: color-mix(in srgb, currentColor 14%, transparent) !important; }
.facial-dot svg { width: 34px; height: 34px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.facial-status.buscando, .facial-status.enviando { --punto: var(--ui-accent); }
.facial-status.pausa { --punto: var(--ui-success); }
.facial-status.sin-coincidencia { --punto: var(--ui-warning); }
.facial-status.error { --punto: var(--ui-danger); }

.result.result { grid-template-columns: 56px minmax(0, 1fr); gap: 4px 16px; padding: 22px; border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent); border-radius: var(--ui-radius-lg); background: color-mix(in srgb, var(--tone) 9%, var(--ui-surface)); }
.result.dup { --tone: var(--ui-accent); }
.result-icon { width: 56px; height: 56px; border: 0; border-radius: 50%; }
.result-icon svg { width: 27px; height: 27px; }
.result-main .result-name { overflow: visible; color: var(--ui-title); font: 600 1.45rem/1.2 var(--ff-font-heading); white-space: normal; overflow-wrap: anywhere; }
.result-main > span { color: var(--ui-text); font-size: .95rem; line-height: 1.45; }
.result .badge { grid-column: 2; justify-self: start; margin-top: 6px; padding: 4px 12px; font-size: .84rem; font-weight: 600; white-space: normal; }
.result-meta { grid-template-columns: minmax(0, 1fr); gap: 8px; margin-top: 16px; padding-top: 14px; border-top-color: color-mix(in srgb, var(--ui-text) 12%, transparent); }
.result-meta div { flex-direction: row; justify-content: space-between; gap: 16px; }
.result-meta dt { color: var(--ui-label); font-size: .92rem; font-weight: 400; letter-spacing: 0; text-transform: none; }
.result-meta dd { font-size: .95rem; text-align: right; }
.result-notice { font-size: .9rem; }
.quick-actions { gap: 10px; margin-top: 16px; }
.quick-actions .qa-btn { min-height: 50px; font-size: .94rem; }
.quick-actions .qa-btn:first-child:not(:only-child) { color: var(--ui-on-primary); border-color: transparent; background: var(--ui-primary); }
.result-pay-btn.result-pay-btn { min-height: 50px; font-size: .96rem; }

.manual-title strong { font-size: .96rem; }
.manual-title span, .access-body .access-help { font-size: .88rem; line-height: 1.45; }
.manual .field input, .manual .access-form button, .manual .manual-submit { font-size: .94rem; }
.client-result strong { font-size: .95rem; }
.client-result small, .client-status { font-size: .82rem; }

@media (min-width: 861px) {
  .access-body { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); align-items: start; gap: 20px; }
  .scanner-tabs { grid-column: 1 / -1; }
  .access-body .camera-frame { aspect-ratio: 1 / 1; min-height: 0; max-height: 56vh; }
}
@media (max-width: 860px) {
  .access-body .camera-frame { max-height: 42vh; min-height: 230px; }
}
@media (max-width: 520px) {
  .access-head p { display: none; }
  .facial-status { flex-direction: row; gap: 14px; padding: 16px; text-align: left; }
  .facial-status strong { font-size: 1.1rem; }
  .facial-status p { margin: 3px 0 0; font-size: .88rem; }
  .facial-dot { width: 50px; height: 50px; }
  .facial-dot svg { width: 26px; height: 26px; }
  .result.result { grid-template-columns: 46px minmax(0, 1fr); gap: 4px 12px; padding: 16px; }
  .result-icon { width: 46px; height: 46px; }
  .result-main .result-name { font-size: 1.25rem; }
}
</style>