<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="pl">
      <FfEncabezado
        icono="pagos"
        :ruta="tx('Operaciones / Cobros', 'Operations / Payments')"
        :titulo="tx('Pagos', 'Payments')"
        :detalle="tx('Encuentra al socio, revisa su corte y cóbrale desde aquí.', 'Find the member, check their due date and charge them here.')"
      >
        <FfButton variante="secundario" @click="activeModal = 'enviomasivo'">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg></template>
          {{ tx('Correo masivo', 'Bulk email') }}
        </FfButton>
      </FfEncabezado>

      <!-- Cartera: cuántos socios hay en cada estado. Cada estado filtra la lista. -->
      <FfResumenEstados
        v-if="users.length"
        v-model="grupoElegido"
        :numero="String(porCobrar)"
        :titulo="porCobrar === 1 ? tx('socio por cobrar', 'member to charge') : tx('socios por cobrar', 'members to charge')"
        :detalle="tx(`de ${users.length} en esta sede`, `of ${users.length} at this branch`)"
        :etiqueta="tx('Filtrar por estado', 'Filter by status')"
        :todos="{ texto: tx('Todos', 'All'), valor: String(users.length) }"
        :segmentos="segmentos.map(s => ({ id: s.id, texto: textoGrupo(s.id), valor: String(s.total), peso: s.total, tono: TONO_GRUPO[s.id] }))"
      />

      <div id="tutorial-step-0" class="pl-filtros">
        <div class="pay-search-bar pl-buscar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7.5" /><path d="m20.5 20.5-4.2-4.2" /></svg>
          <input v-model="searchQuery" type="search" autocomplete="off" :aria-label="tx('Buscar socio', 'Search member')" :placeholder="tx('Nombre, correo, celular o ID…', 'Name, email, phone or ID…')" />
          <IdentificarBotones :sede-id="obtenerSedeId()" @identificado="alIdentificar" />
        </div>
        <label class="pl-select">
          <span>{{ tx('Tarifa', 'Plan') }}</span>
          <select v-model="selectedMembership">
            <option value="">{{ tx('Todas', 'All') }}</option>
            <option v-for="t in tarifas" :key="t" :value="t">{{ t }}</option>
          </select>
        </label>
        <label class="pl-select">
          <span>{{ tx('Ordenar', 'Sort') }}</span>
          <select v-model="orden">
            <option value="recientes">{{ tx('Más recientes', 'Newest first') }}</option>
            <option value="corte">{{ tx('Corte más próximo', 'Earliest due date') }}</option>
            <option value="nombre">{{ tx('Nombre A–Z', 'Name A–Z') }}</option>
          </select>
        </label>
      </div>

      <EstadoVista v-if="errorUsers" estado="error" :titulo="tx('No se pudieron cargar los socios', 'Members could not be loaded')" :detalle="errorUsers" @reintentar="cargarClientes" />
      <div v-else-if="loadingUsers && !users.length" class="pl-esqueleto" role="status" :aria-label="tx('Cargando socios…', 'Loading members…')"><i v-for="n in 6" :key="n"></i></div>
      <EstadoVista
        v-else-if="!filteredUsers.length"
        id="tutorial-step-1"
        class="pl-vacio"
        estado="vacio"
        :titulo="hayFiltros ? tx('Ningún socio coincide con tu búsqueda', 'No members match your search') : tx('Aún no hay socios en esta sede', 'There are no members at this branch yet')"
        :detalle="hayFiltros ? tx('Prueba con otro nombre o quita los filtros.', 'Try another name or clear the filters.') : tx('Cuando registres al primero, aparecerá aquí para cobrarle.', 'Once you register the first one, it will show here ready to charge.')"
      >
        <FfButton v-if="hayFiltros" variante="secundario" @click="quitarFiltros">{{ tx('Quitar filtros', 'Clear filters') }}</FfButton>
      </EstadoVista>

      <template v-else>
        <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="filteredUsers.length" />

        <div v-if="esTabla" id="tutorial-step-1" class="pl-tabla">
          <table>
            <thead>
              <tr>
                <th>{{ tx('Socio', 'Member') }}</th>
                <th>{{ tx('Tarifa', 'Plan') }}</th>
                <th>{{ tx('Corte', 'Due date') }}</th>
                <th>{{ tx('Estado', 'Status') }}</th>
                <th class="fin">{{ tx('Acciones', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(user, index) in pagedUsers" :key="user.id" :style="{ '--tono': TONO_GRUPO[user.grupo] }">
                <td>
                  <div class="pl-socio">
                    <component :is="user.foto ? 'button' : 'span'" class="pl-foto" :type="user.foto ? 'button' : null" :aria-label="user.foto ? tx(`Ver foto de ${user.name}`, `View photo of ${user.name}`) : null" @click="openPhoto(user)">
                      <img v-if="user.foto" :src="user.foto" alt="" loading="lazy" @error="user.foto = null" /><template v-else>{{ getInitials(user.name) }}</template>
                    </component>
                    <div class="pl-socio__datos"><strong>{{ user.name }}</strong><small>{{ user.email || user.phone || '—' }}</small></div>
                  </div>
                </td>
                <td class="pl-tarifa">{{ user.mensualidad || '—' }}</td>
                <td><div class="pl-plazo"><b v-if="plazo(user).valor">{{ plazo(user).valor }}</b><span>{{ plazo(user).texto }}<small>{{ plazo(user).fecha }}</small></span></div></td>
                <td><span class="pl-estado"><i aria-hidden="true"></i>{{ textoEstatus(user.status) }}</span></td>
                <td>
                  <div :id="index === 0 ? 'tutorial-step-2' : null" class="pl-acciones">
                    <button type="button" class="pl-cobrar" :class="{ urgente: requiereCobro(user.grupo) }" @click="goToPayments(user.id)">{{ tx('Cobrar', 'Charge') }}</button>
                    <button type="button" class="pl-ico" :aria-label="tx(`Editar a ${user.name}`, `Edit ${user.name}`)" :title="tx('Editar', 'Edit')" @click="goToEdit(user.id)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></button>
                    <button type="button" class="pl-ico peligro" :aria-label="tx(`Retirar a ${user.name}`, `Remove ${user.name}`)" :title="tx('Retirar', 'Remove')" @click="confirmDelete(user)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg></button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <ul v-else class="pl-tarjetas">
          <li v-for="(user, index) in pagedUsers" :id="index === 0 ? 'tutorial-step-1' : null" :key="user.id" class="pl-tarjeta" :style="{ '--tono': TONO_GRUPO[user.grupo] }">
            <div class="pl-socio">
              <component :is="user.foto ? 'button' : 'span'" class="pl-foto" :type="user.foto ? 'button' : null" :aria-label="user.foto ? tx(`Ver foto de ${user.name}`, `View photo of ${user.name}`) : null" @click="openPhoto(user)">
                <img v-if="user.foto" :src="user.foto" alt="" loading="lazy" @error="user.foto = null" /><template v-else>{{ getInitials(user.name) }}</template>
              </component>
              <div class="pl-socio__datos"><strong>{{ user.name }}</strong><small>{{ user.mensualidad || '—' }}</small></div>
            </div>
            <div class="pl-tarjeta__corte">
              <div class="pl-plazo"><b v-if="plazo(user).valor">{{ plazo(user).valor }}</b><span>{{ plazo(user).texto }}<small>{{ plazo(user).fecha }}</small></span></div>
              <span class="pl-estado"><i aria-hidden="true"></i>{{ textoEstatus(user.status) }}</span>
            </div>
            <p v-if="user.phone || user.email" class="pl-contacto"><span v-if="user.phone">{{ user.phone }}</span><span v-if="user.email">{{ user.email }}</span></p>
            <div :id="index === 0 ? 'tutorial-step-2' : null" class="pl-acciones">
              <button type="button" class="pl-cobrar" :class="{ urgente: requiereCobro(user.grupo) }" @click="goToPayments(user.id)">{{ tx('Cobrar', 'Charge') }}</button>
              <button type="button" class="pl-ico" :aria-label="tx(`Editar a ${user.name}`, `Edit ${user.name}`)" @click="goToEdit(user.id)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></button>
              <button type="button" class="pl-ico peligro" :aria-label="tx(`Retirar a ${user.name}`, `Remove ${user.name}`)" @click="confirmDelete(user)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg></button>
            </div>
          </li>
        </ul>
      </template>
    </main>

    <FfDialogo v-if="showDelete" :titulo="tx('Retirar socio de la sede', 'Remove member from branch')" :subtitulo="selectedUser?.name" ancho="sm" :ocupado="deleting" @cerrar="showDelete = false">
      <p class="pl-aviso">{{ tx('Dejará de aparecer en esta sucursal. Sus datos, pagos e historial se conservan por si renueva más adelante.', 'They will no longer show at this branch. Their data, payments and history are kept in case they renew later.') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="deleting" @click="showDelete = false">{{ tx('Cancelar', 'Cancel') }}</FfButton>
        <FfButton variante="peligro" :cargando="deleting" :texto-cargando="tx('Retirando…', 'Removing…')" @click="executeDelete">{{ tx('Retirar', 'Remove') }}</FfButton>
      </template>
    </FfDialogo>
    <FfDialogo v-if="photoUser" :titulo="photoUser.name" ancho="sm" @cerrar="closePhoto">
      <img class="pl-foto-grande" :src="photoUser.foto" :alt="tx(`Foto de ${photoUser.name}`, `Photo of ${photoUser.name}`)" />
    </FfDialogo>
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'enviomasivo'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <CorreoMasivo role="dialog" aria-modal="true" :aria-label="tx('Correo masivo', 'Bulk email')" :destinatarios-iniciales="filteredUsers.map(u => u.email).filter(Boolean)" @close="activeModal = null" />
      </div>
    </transition></Teleport>
  </component>
</template>

<script setup>
import { regionActual } from '@/utils/region';
import { textoSeguro } from '@/utils/erroresApi';
import AppPagination from '@/components/ui/AppPagination.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfResumenEstados from '@/components/ui/FfResumenEstados.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import IdentificarBotones from './IdentificarBotones.vue';
import { tx, uiLang } from '@/composables/useUiLang';
import { GRUPOS_COBRANZA, TONO_GRUPO, grupoDeEstatus, requiereCobro, textoEstatus, textoGrupo } from '@/utils/estatusMembresia';
import { DEFAULT_PAGE_SIZE } from '@/composables/usePagination';
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import CorreoMasivo from '@/components/GYM/Email/BulkEmail.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import { getStoredBranches } from '@/utils/gymSession';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};

const route = useRoute();
const router = useRouter();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
const puedeConsultarSedesPersonal = computed(() => roleKey.value === 'GYM_ACCOUNT' || roleKey.value === 'GYM_ADMIN');

/* Tabla desde 1100 px; abajo, tarjetas (1 o 2 por fila según el ancho). */
const consultaAncho = window.matchMedia('(min-width: 1100px)');
const esTabla = ref(consultaAncho.matches);
const alCambiarAncho = (e) => { esTabla.value = e.matches; };

const users = ref([]);
const loadingUsers = ref(false);
const errorUsers = ref('');
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

const getToken = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const obj = JSON.parse(storage.getItem(key) || 'null');
        const token = obj?.token || obj?.access_token || obj?.accessToken;
        if (token) return token;
      } catch { /* Ignorar sesiones no JSON */ }
    }
  }
  return '';
};

const obtenerSedeId = () => {
  const keys = ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id'];
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of keys) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      let value = raw;
      try {
        const obj = JSON.parse(raw);
        value = typeof obj === 'object' ? (obj?.ID_Sede ?? obj?.sede_id ?? obj?.id ?? obj?.value) : obj;
      } catch {}
      const id = Number(value);
      if (Number.isInteger(id) && id > 0) return id;
    }
  }
  return null;
};

const resolverSedeId = async (token) => {
  let id = obtenerSedeId();
  if (id) return id;
  await new Promise(r => setTimeout(r, 700));
  id = obtenerSedeId();
  if (id) return id;
  // /api/personal/sedes es solo de Propietario y Admin: Gerente y Recepción usan las sedes de su sesión.
  if (!puedeConsultarSedesPersonal.value) {
    const sesion = getStoredBranches()[0]?.ID_Sede;
    if (sesion) sessionStorage.setItem('selected_sede_id', String(sesion));
    return sesion || null;
  }
  try {
    const response = await fetch(`${API}/api/personal/sedes`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }
    });
    const data = await response.json().catch(() => null);
    const rows = Array.isArray(data) ? data : (data?.data || data?.sedes || []);
    const first = Number(rows[0]?.ID_Sede ?? rows[0]?.id);
    if (Number.isInteger(first) && first > 0) {
      sessionStorage.setItem('selected_sede_id', String(first));
      return first;
    }
  } catch {}
  return null;
};

const apiRequest = async (path, options = {}) => {
  const token = getToken();
  if (!token) throw new Error(tx('No se encontró el token de sesión.', 'No session token was found.'));
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) }
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || `Error HTTP ${response.status}`);
  return body;
};

const formatDate = (date) => {
  const f = String(date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return '—';
  return new Date(`${f}T12:00:00`).toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' });
};
/* Días hacia o desde el corte: los calcula el backend (EstatusMembresiaGym) con la fecha de Monterrey. */
const plazo = (user) => {
  if (user.esPrimerPago) return { valor: '', texto: tx('Falta su primer pago', 'First payment missing'), fecha: `${tx('Primer corte', 'First due date')}: ${formatDate(user.vence)}` };
  const fecha = `${tx('Corte', 'Due')}: ${formatDate(user.vence)}`;
  if (user.dias === null) return { valor: '', texto: formatDate(user.vence), fecha: tx('Fecha de corte', 'Due date') };
  if (user.dias === 0) return { valor: tx('Hoy', 'Today'), texto: tx('es su corte', 'is the due date'), fecha };
  const n = Math.abs(user.dias);
  const texto = user.dias > 0 ? tx(n === 1 ? 'día restante' : 'días restantes', n === 1 ? 'day left' : 'days left') : tx(n === 1 ? 'día de atraso' : 'días de atraso', n === 1 ? 'day overdue' : 'days overdue');
  return { valor: String(n), texto, fecha };
};

let requestSequence = 0;
const cargarClientes = async () => {
  const current = ++requestSequence;
  loadingUsers.value = true;
  errorUsers.value = '';
  try {
    const sedeId = await resolverSedeId(getToken());
    if (!sedeId) throw new Error(tx('Selecciona una sucursal para visualizar sus clientes.', 'Select a branch to see its members.'));
    const response = await apiRequest(`/api/gym/clientes?sede_id=${encodeURIComponent(sedeId)}`);
    const rows = Array.isArray(response) ? response : (Array.isArray(response?.data) ? response.data : []);
    if (current !== requestSequence) return;
    users.value = rows.map(row => ({
      id: Number(row.ID_Inscripto),
      clienteId: Number(row.ID_Cliente),
      name: [row.Nombre, row.Apellido_P, row.Apellido_M].filter(Boolean).join(' ') || tx('Sin nombre', 'No name'),
      email: row.Correo_Electronico || '',
      phone: row.Celular || '',
      vence: String(row.Fecha_Vencimiento || '').slice(0, 10),
      dias: Number.isInteger(row.dias_para_vencer) ? row.dias_para_vencer : null,
      // Inscripción sin pago inicial: la fecha es solo el primer corte, todavía no está vigente.
      esPrimerPago: row.es_primer_pago === true,
      status: row.Estatus || 'Pendiente',
      grupo: grupoDeEstatus(row.Estatus || 'Pendiente'),
      mensualidad: row.Nombre_Paquete || '',
      foto: row.foto_url || null
    })).filter(user => Number.isInteger(user.id) && user.id > 0 && user.status !== 'Eliminado temporal');
  } catch (e) {
    if (current !== requestSequence) return;
    errorUsers.value = textoSeguro(e, tx('No se pudieron cargar los clientes.', 'Members could not be loaded.'));
    toastRef.value?.notify(errorUsers.value, 'error');
  } finally {
    if (current === requestSequence) loadingUsers.value = false;
  }
};

const recargarAlVolver = () => { if (document.visibilityState === 'visible') void cargarClientes(); };

onMounted(() => {
  consultaAncho.addEventListener('change', alCambiarAncho);
  void cargarClientes();
  window.addEventListener('sahwa:branch-changed', cargarClientes);
  document.addEventListener('visibilitychange', recargarAlVolver);
});

onUnmounted(() => {
  requestSequence++;
  consultaAncho.removeEventListener('change', alCambiarAncho);
  window.removeEventListener('sahwa:branch-changed', cargarClientes);
  document.removeEventListener('visibilitychange', recargarAlVolver);
});

const activeModal = ref(null);
const toastRef = ref(null);
const showDelete = ref(false);
const selectedUser = ref(null);
const searchQuery = ref('');
const selectedMembership = ref('');
const grupoElegido = ref('');
const orden = ref('recientes');

/* Tarifas que de verdad tienen los socios de la sede (sus nombres los define cada gimnasio). */
const tarifas = computed(() => [...new Set(users.value.map(u => u.mensualidad).filter(Boolean))].sort((a, b) => a.localeCompare(b)));
const segmentos = computed(() => GRUPOS_COBRANZA
  .map(id => ({ id, total: users.value.filter(u => u.grupo === id).length }))
  .filter(g => g.total > 0 || ['corriente', 'porvencer', 'pendiente', 'inactivo'].includes(g.id)));
const porCobrar = computed(() => users.value.filter(u => requiereCobro(u.grupo)).length);
const hayFiltros = computed(() => !!(searchQuery.value.trim() || selectedMembership.value || grupoElegido.value));
const quitarFiltros = () => { searchQuery.value = ''; selectedMembership.value = ''; grupoElegido.value = ''; };

const sinAcentos = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const filteredUsers = computed(() => {
  const term = sinAcentos(searchQuery.value.trim());
  const lista = users.value.filter(u =>
    (!selectedMembership.value || u.mensualidad === selectedMembership.value) &&
    (!grupoElegido.value || u.grupo === grupoElegido.value) &&
    (!term || [u.name, u.email, u.phone, u.mensualidad, u.status, textoEstatus(u.status), formatDate(u.vence), u.vence.split('-').reverse().join('/'), u.id, u.clienteId].some(v => sinAcentos(v).includes(term))));
  if (orden.value === 'corte') return lista.sort((a, b) => (a.vence || '9999').localeCompare(b.vence || '9999'));
  if (orden.value === 'nombre') return lista.sort((a, b) => a.name.localeCompare(b.name));
  return lista;
});

const pageSize = ref(DEFAULT_PAGE_SIZE);
const page = ref(1);
const totalPages = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize.value)));
const pagedUsers = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredUsers.value.slice(start, start + pageSize.value);
});
watch([searchQuery, selectedMembership, grupoElegido, orden], () => { page.value = 1; });
watch(tarifas, (t) => { if (selectedMembership.value && !t.includes(selectedMembership.value)) selectedMembership.value = ''; });


const getInitials = (name) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
};

const confirmDelete = (user) => {
  selectedUser.value = user;
  showDelete.value = true;
};
const deleting = ref(false);
const executeDelete = async () => {
  if (!selectedUser.value || deleting.value) return;
  deleting.value = true;
  try {
    const user = selectedUser.value;
    const sedeId = await resolverSedeId(getToken());
    if (!sedeId) throw new Error(tx('Selecciona una sucursal antes de retirar al cliente.', 'Select a branch before removing the member.'));
    const resultado = await apiRequest(`/api/gym/clientes/${encodeURIComponent(user.id)}?sede_id=${encodeURIComponent(sedeId)}`, { method: 'DELETE' });
    if (resultado?.Estatus !== 'Eliminado temporal') {
      throw new Error(tx('No se pudo confirmar el retiro en el servidor.', 'The server could not confirm the removal.'));
    }
    users.value = users.value.filter(u => u.id !== user.id);
    showDelete.value = false;
    selectedUser.value = null;
    if (resultado.aviso_encolado === true) {
      toastRef.value?.notify(tx('Cliente retirado temporalmente. Sus pagos se conservan y el aviso por correo quedó en cola para envío.', 'Member temporarily removed. Their payments are kept and the email notice is queued.'), 'success');
    } else {
      toastRef.value?.notify(tx('Cliente retirado temporalmente. Sus pagos se conservan. El aviso por correo no pudo confirmarse; revisa la cola de correos.', 'Member temporarily removed. Their payments are kept. The email notice could not be confirmed; check the email queue.'), 'success');
    }
  } catch (error) {
    toastRef.value?.notify(textoSeguro(error, tx('No se pudo completar el retiro. Comprueba la conexión con el servidor.', 'The removal could not be completed. Check the server connection.')), 'error');
  } finally {
    deleting.value = false;
  }
};

const goToPayments = (id) => {
  const user = users.value.find(u => u.id === id);
  if (!user) return toastRef.value?.notify(tx('No se encontró el cliente seleccionado.', 'The selected member was not found.'), 'error');
  router.push({ path: `/${roleKey.value}/pay/${user.id}`, query: { sede_id: obtenerSedeId() || undefined } });
};

/* Identificado por QR, rostro o lector: directo a su cobro (el backend ya validó que pertenece a la sede). */
const alIdentificar = (id) => router.push({ path: `/${roleKey.value}/pay/${id}`, query: { sede_id: obtenerSedeId() || undefined } });

const goToEdit = (id) => {
  const user = users.value.find(u => u.id === id);
  if (!user?.clienteId) return toastRef.value?.notify(tx('No se encontró el ID del cliente.', 'The member ID was not found.'), 'error');
  router.push(`/${roleKey.value}/editar-usuario/${user.clienteId}`);
};

const photoUser = ref(null);
const openPhoto = (user) => { if (user.foto) photoUser.value = user; };
const closePhoto = () => { photoUser.value = null; };

watch(totalPages, (n) => { if (page.value > n) page.value = n; });
</script>

<style scoped>
.pl, .pl * { box-sizing: border-box; }
.pl { width: 100%; max-width: 1400px; margin: 0 auto; padding: 32px 32px 56px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; color: var(--ui-text); }

.pl-cobrar:focus-visible, .pl-ico:focus-visible, button.pl-foto:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }

/* ---------- Búsqueda y filtros ---------- */
.pl-filtros { position: relative; z-index: 5; display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; }
.pl-buscar { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 56px; padding: 5px 5px 5px 16px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-surface); transition: border-color var(--ui-dur) var(--ui-ease), box-shadow var(--ui-dur) var(--ui-ease); }
.pl-buscar:focus-within { border-color: var(--ui-accent); box-shadow: var(--ui-ring); }
.pl-buscar > svg { width: 19px; height: 19px; flex: none; fill: none; stroke: var(--ui-muted); stroke-width: 2; stroke-linecap: round; }
.pl-buscar input { flex: 1; min-width: 0; height: 44px; padding: 0 4px; color: var(--ui-title); font-size: 0.95rem; }
.pl-buscar input::placeholder { color: var(--ui-muted); }
.pl-select { position: relative; display: grid; align-content: center; min-width: 0; min-height: 56px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-surface); }
.pl-select:focus-within { border-color: var(--ui-accent); box-shadow: var(--ui-ring); }
.pl-select span { position: absolute; top: 8px; left: 14px; color: var(--ui-muted); font-size: 0.68rem; font-weight: 600; pointer-events: none; }
.pl-select::after { content: ''; position: absolute; right: 15px; top: 50%; width: 8px; height: 8px; border: solid var(--ui-muted); border-width: 0 2px 2px 0; transform: translateY(-70%) rotate(45deg); pointer-events: none; }
.pl .pl-select select:not(#ff):not(#emb) { width: 100%; min-width: 160px; max-width: 230px; height: 54px; padding: 18px 34px 0 14px; border: 0; background: transparent; box-shadow: none; color: var(--ui-title); font-size: 0.86rem; font-weight: 600; text-overflow: ellipsis; appearance: none; cursor: pointer; }
.pl-select option { background: var(--ui-surface); color: var(--ui-title); }

/* ---------- Piezas del socio (tabla y tarjetas) ---------- */
.pl-socio { display: flex; align-items: center; gap: 14px; min-width: 0; }
.pl-foto { width: 46px; height: 46px; flex: none; display: grid; place-items: center; overflow: hidden; padding: 0; border: 2px solid var(--tono); border-radius: 50%; background: color-mix(in srgb, var(--tono) 14%, var(--ui-surface)); color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 0.95rem; font-weight: 500; }
button.pl-foto { cursor: zoom-in; }
.pl-foto img { width: 100%; height: 100%; object-fit: cover; }
.pl-socio__datos { min-width: 0; display: grid; gap: 2px; }
.pl-socio__datos strong { color: var(--ui-title); font-size: 0.93rem; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; }
.pl-socio__datos small { color: var(--ui-muted); font-size: 0.78rem; overflow-wrap: anywhere; }
.pl-plazo { display: flex; align-items: center; gap: 10px; min-width: 0; }
.pl-plazo b { min-width: 1.6em; color: var(--tono); font-family: var(--ff-font-heading); font-size: 1.75rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.pl-plazo span { color: var(--ui-title); font-size: 0.82rem; font-weight: 600; line-height: 1.35; }
.pl-plazo small { display: block; color: var(--ui-muted); font-size: 0.76rem; font-weight: 500; }
.pl-estado { display: inline-flex; align-items: center; gap: 7px; min-height: 28px; padding: 4px 11px; border-radius: 999px; background: color-mix(in srgb, var(--tono) 14%, transparent); color: var(--ui-title); font-size: 0.76rem; font-weight: 600; white-space: nowrap; }
.pl-estado i { width: 7px; height: 7px; flex: none; border-radius: 50%; background: var(--tono); }
.pl-acciones { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.pl-cobrar { flex: none; white-space: nowrap; min-height: 42px; padding: 0 20px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: transparent; color: var(--ui-title); font-size: 0.86rem; font-weight: 700; cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease), border-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease); }
.pl-cobrar:hover, .pl-cobrar.urgente { border-color: var(--ui-primary); background: var(--ui-primary); color: var(--ui-on-primary); }
.pl-cobrar.urgente:hover { filter: brightness(1.1); }
.pl-ico { width: 42px; height: 42px; flex: none; display: grid; place-items: center; border: 1px solid transparent; border-radius: var(--ui-radius); background: transparent; color: var(--ui-muted); cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease); }
.pl-ico svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.pl-ico:hover { background: color-mix(in srgb, var(--ui-text) 9%, transparent); color: var(--ui-title); }
.pl-ico.peligro:hover { background: color-mix(in srgb, var(--ui-danger) 13%, transparent); color: var(--ui-danger); }

/* ---------- Tabla ---------- */
.pl .ff-pager { margin-bottom: 0; }
.pl-tabla { overflow-x: auto; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.pl-tabla table { width: 100%; border-collapse: collapse; }
.pl-tabla th { padding: 14px 18px; background: color-mix(in srgb, var(--ui-table-head) 60%, transparent); color: var(--ui-muted); font-size: 0.78rem; font-weight: 600; text-align: left; white-space: nowrap; }
.pl-tabla .pl-plazo small { white-space: nowrap; }
.pl-tabla th.fin { text-align: right; }
.pl-tabla td { padding: 12px 18px; border-top: 1px solid var(--ui-border); vertical-align: middle; }
.pl-tabla tbody tr { transition: background-color var(--ui-dur) var(--ui-ease); }
.pl-tabla tbody tr:hover { background: color-mix(in srgb, var(--tono) 6%, transparent); }
.pl-tarifa { max-width: 220px; font-size: 0.86rem; }

/* ---------- Tarjetas (móvil y tablet) ---------- */
.pl-tarjetas { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 14px; margin: 0; padding: 0; list-style: none; }
.pl-tarjeta { min-width: 0; display: flex; flex-direction: column; gap: 14px; padding: 16px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: linear-gradient(180deg, color-mix(in srgb, var(--tono) 9%, var(--ui-surface)), var(--ui-surface) 90px); }
.pl-tarjeta__corte { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.pl-tarjeta .pl-plazo b { min-width: 0; font-size: 2.2rem; }
.pl-contacto { display: flex; flex-wrap: wrap; gap: 2px 14px; margin: 0; color: var(--ui-muted); font-size: 0.8rem; }
.pl-contacto span { min-width: 0; overflow-wrap: anywhere; }
.pl-tarjeta .pl-acciones { margin-top: auto; }
.pl-tarjeta .pl-cobrar { flex: 1 1 auto; min-height: 46px; }
.pl-tarjeta .pl-ico { width: 46px; height: 46px; border-color: var(--ui-border); }

/* ---------- Estados y diálogos ---------- */
.pl-esqueleto { display: grid; gap: 10px; }
.pl-esqueleto i { height: 72px; border-radius: var(--ui-radius-lg); background: var(--ui-surface); animation: pl-pulso 1.4s ease-in-out infinite alternate; }
@keyframes pl-pulso { from { opacity: 0.9; } to { opacity: 0.45; } }
.pl-vacio { border: 1px dashed var(--ui-border-strong); border-radius: var(--ui-radius-lg); }
.pl-aviso { margin: 0; font-size: 0.92rem; line-height: 1.6; }
.pl-foto-grande { display: block; width: 100%; max-height: 66vh; border-radius: var(--ui-radius); object-fit: contain; }
.modal-wrapper { position: fixed; z-index: 9999; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; }
.pop-enter-active, .pop-leave-active { transition: opacity 0.2s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; }

@media (max-width: 1099px) {
  .pl { padding: 24px 22px 44px; }
  .pl-filtros { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pl-buscar { grid-column: 1 / -1; }
  .pl .pl-select select:not(#ff):not(#emb) { max-width: none; min-width: 0; }
}
@media (max-width: 640px) {
  .pl { padding: 18px 12px 32px; gap: 16px; }
  .pl-buscar { flex-wrap: wrap; padding: 5px; }
  .pl-buscar > svg { margin-left: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .pl-esqueleto i { animation: none; }
}
</style>
