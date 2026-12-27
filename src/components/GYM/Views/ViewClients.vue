<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="vp">
      <FfEncabezado
        icono="usuarios"
        :ruta="$tx('Usuarios / Clientes', 'Users / Clients')"
        :titulo="$tx('Clientes', 'Clients')"
        :detalle="$tx('Busca a un socio para ver su ficha, escribirle o darle su credencial.', 'Find a member to open their profile, message them or give them their badge.')"
      >
        <FfButton variante="secundario" @click="openBulkEmail">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg></template>
          {{ $tx('Correo masivo', 'Bulk email') }}
        </FfButton>
        <FfButton @click="router.push(`/${roleKey}/register-clients`)">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></template>
          {{ $tx('Registrar', 'Register') }}
        </FfButton>
      </FfEncabezado>

      <FfResumenEstados
        v-if="users.length"
        v-model="selectedStatus"
        :numero="String(totalActivos)"
        :titulo="totalActivos === 1 ? $tx('cliente activo', 'active client') : $tx('clientes activos', 'active clients')"
        :detalle="$tx(`de ${visibles.length} en esta sede`, `of ${visibles.length} at this branch`)"
        :etiqueta="$tx('Filtrar por estado', 'Filter by status')"
        :todos="{ texto: $tx('Todos', 'All'), valor: String(visibles.length) }"
        :segmentos="segmentos"
      />

      <div id="tutorial-step-0" class="vp-filtros">
        <label class="ff-field-box vp-buscar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7.5" /><path d="m20.5 20.5-4.2-4.2" /></svg>
          <input v-model="searchQuery" type="search" autocomplete="off" :aria-label="$tx('Buscar cliente', 'Search client')" :placeholder="$tx('Nombre, correo, celular o ID…', 'Name, email, phone or ID…')" />
        </label>
        <label class="vp-tarifa">
          <select v-model="selectedMembership" :aria-label="$tx('Tarifa', 'Plan')">
            <option value="">{{ $tx('Todas las tarifas', 'All plans') }}</option>
            <option v-for="tarifa in tarifas" :key="tarifa" :value="tarifa">{{ tarifa }}</option>
          </select>
        </label>
      </div>

      <EstadoVista v-if="errorUsers" estado="error" :titulo="$tx('No se pudieron cargar los clientes', 'Clients could not be loaded')" :detalle="errorUsers" @reintentar="cargarClientes" />
      <div v-else-if="loadingUsers && !users.length" class="vp-esqueleto" role="status" :aria-label="$tx('Cargando…', 'Loading…')"><i v-for="n in 6" :key="n"></i></div>
      <EstadoVista
        v-else-if="!filteredUsers.length"
        id="tutorial-step-1"
        class="vp-vacio"
        estado="vacio"
        :titulo="hayFiltros ? $tx('Nadie coincide con tu búsqueda', 'No one matches your search') : $tx('Aún no hay clientes en esta sede', 'There are no clients at this branch yet')"
        :detalle="hayFiltros ? $tx('Prueba con otro nombre o quita los filtros.', 'Try another name or clear the filters.') : $tx('Usa el botón Registrar para agregar al primero.', 'Use the Register button to add the first one.')"
      >
        <FfButton v-if="hayFiltros" variante="secundario" @click="quitarFiltros">{{ $tx('Quitar filtros', 'Clear filters') }}</FfButton>
      </EstadoVista>
      <template v-else>
        <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="filteredUsers.length" :lang="currentLang" />
        <ListaPersonas
          :personas="personas"
          :titulo-estado="$tx('Estado', 'Status')"
          :titulo-extra="$tx('Vence', 'Expires')"
          :acciones="['editar', 'estadisticas', 'correo', 'whatsapp', 'credencial', 'eliminar']"
          :texto-eliminar="$tx('Retirar', 'Remove')"
          @accion="alAccionar"
        />
      </template>
    </main>

    <!-- Credencial completa con QR (antes un modal solo con el QR): descarga PNG/JPG, impresión, rostro y QR suelto -->
    <CredencialDialogo v-if="credencialDe" :endpoint="`/api/gym/clientes/${credencialDe.id}/credencial`" :titulo="$tx('Credencial del socio', 'Member badge')" @cerrar="credencialDe = null">
      <template #extra>
        <FfButton v-if="BIOMETRIA" variante="fantasma" tamano="sm" @click="abrirRostro">{{ $tx('Biometría', 'Biometrics') }}</FfButton>
        <FfButton variante="fantasma" tamano="sm" @click="downloadQR">{{ $tx('Solo QR', 'QR only') }}</FfButton>
      </template>
    </CredencialDialogo>
    <!-- Rostro y huella del socio: cualquier rol operativo de su sede puede escanear o vincular -->
    <FfDialogo v-if="rostroDe" :titulo="$tx('Biometría de acceso', 'Access biometrics')" :subtitulo="rostroDe.name" ancho="sm" @cerrar="rostroDe = null">
      <BiometriaSocioPanel :id-inscripto="Number(rostroDe.id)" :nombre="rostroDe.name" />
    </FfDialogo>
    <FfDialogo v-if="showDelete" :titulo="deleteT('title')" :subtitulo="selectedUser?.name" ancho="sm" :ocupado="deleting" @cerrar="showDelete = false">
      <p class="vp-aviso">{{ deleteT('questionBefore') }} <strong>{{ selectedUser?.name }}</strong>{{ deleteT('questionAfter') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="deleting" @click="showDelete = false">{{ t('modalCancel') }}</FfButton>
        <FfButton variante="peligro" :cargando="deleting" :texto-cargando="deleteT('processing')" @click="executeDelete">{{ deleteT('confirm') }}</FfButton>
      </template>
    </FfDialogo>
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'enviomasivo'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <CorreoMasivo role="dialog" aria-modal="true" :aria-label="tx('Correo masivo', 'Bulk email')" :key="bulkEmailKey" :destinatarios-iniciales="bulkRecipients" @close="activeModal = null" />
      </div>
    </transition></Teleport>
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'enviocorreo'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <EnvioCorreo role="dialog" aria-modal="true" :aria-label="tx('Enviar correo', 'Send email')" :key="singleEmailKey" :destinatario-inicial="selectedEmail" @close="activeModal = null" />
      </div>
    </transition></Teleport>
  </component>
</template>

<script setup>
import { BIOMETRIA } from '@/config/funciones';
import { tx } from '@/composables/useUiLang';
import { enlaceWhatsApp } from '@/utils/whatsapp';
import { textoSeguro } from '@/utils/erroresApi';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfResumenEstados from '@/components/ui/FfResumenEstados.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import ListaPersonas from '@/components/GYM/Views/ListaPersonas.vue';
import AppPagination from '@/components/ui/AppPagination.vue';
import { DEFAULT_PAGE_SIZE } from '@/composables/usePagination';
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import CorreoMasivo from '@/components/GYM/Email/BulkEmail.vue';
import EnvioCorreo from '@/components/GYM/Email/Mail.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';
import { getStoredBranches } from '@/utils/gymSession';

const CredencialDialogo = defineAsyncComponent(() => import('@/components/credenciales/CredencialDialogo.vue'));
const BiometriaSocioPanel = defineAsyncComponent(() => import('@/components/biometria/BiometriaSocioPanel.vue'));
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';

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

const activeModal = ref(null);
const selectedEmail = ref('');
const bulkRecipients = ref([]);
const singleEmailKey = ref(0);
const bulkEmailKey = ref(0);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const toastRef = ref(null);
// Credencial y rostro del cliente elegido (se abren desde el modal del QR).
const credencialDe = ref(null);
const rostroDe = ref(null);
const showDelete = ref(false);
const selectedUser = ref(null);
const searchQuery = ref('');
const selectedMembership = ref('');
const selectedStatus = ref('');

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

const openClientEmail = (user) => {
  const address = String(user?.email || '').trim();
  if (!emailPattern.test(address)) {
    toastRef.value?.notify(currentLang.value === 'en' ? 'This client has no valid email address.' : 'Este cliente no tiene un correo electrónico válido.', 'error');
    return;
  }
  selectedEmail.value = address;
  singleEmailKey.value++;
  activeModal.value = 'enviocorreo';
};

const openBulkEmail = () => {
  bulkRecipients.value = Array.from(new Set(users.value.map(u => String(u.email || '').trim().toLowerCase()).filter(e => emailPattern.test(e))));
  if (!bulkRecipients.value.length) {
    toastRef.value?.notify(currentLang.value === 'en' ? 'No clients with valid emails were found.' : 'No hay clientes con correos electrónicos válidos.', 'error');
    return;
  }
  bulkEmailKey.value++;
  activeModal.value = 'enviomasivo';
};

const deleteMessages = {
  es: { title: 'Retirar cliente', questionBefore: '¿Retirar temporalmente a', questionAfter: ' de esta sucursal? Sus datos se conservarán para una futura renovación.', processing: 'Procesando...', confirm: 'Confirmar retiro' },
  en: { title: 'Remove client', questionBefore: 'Temporarily remove', questionAfter: ' from this branch? Their data will be kept for a future renewal.', processing: 'Processing...', confirm: 'Confirm removal' }
};
const deleteT = (key) => deleteMessages[currentLang.value === 'en' ? 'en' : 'es'][key];
const t = (key) => {
  const langTable = traducciones[currentLang.value] || traducciones.es;
  return langTable[key] || traducciones.es[key] || key;
};
const handleLangChange = (e) => {
  const nuevo = e?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};
const handleEscape = (e) => {
  if (e.key !== 'Escape') return;
  if (showDelete.value) { showDelete.value = false; return; }
  if (activeModal.value) activeModal.value = null;
};

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const users = ref([]);
const loadingUsers = ref(false);
const errorUsers = ref('');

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
      } catch {}
    }
  }
  return '';
};

const authHeaders = () => ({ Accept: 'application/json', Authorization: `Bearer ${getToken()}` });
const apiRequest = async (path, options = {}) => {
  const response = await fetch(`${API}${path}`, { ...options, headers: { ...authHeaders(), ...(options.headers || {}) } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || `Error HTTP ${response.status}`);
  return body;
};

const formatDate = (date) => {
  if (!date) return '—';
  const match = String(date).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(date);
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

const resolverSedeId = async () => {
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
    const data = await apiRequest('/api/personal/sedes');
    const rows = Array.isArray(data) ? data : (data?.data || data?.sedes || []);
    const first = Number(rows[0]?.ID_Sede ?? rows[0]?.id);
    if (Number.isInteger(first) && first > 0) {
      sessionStorage.setItem('selected_sede_id', String(first));
      return first;
    }
  } catch {}
  return null;
};

let requestSequence = 0;
const cargarClientes = async () => {
  const current = ++requestSequence;
  loadingUsers.value = true;
  errorUsers.value = '';
  try {
    if (!getToken()) throw new Error('No se encontró el token de sesión. Revisa la clave utilizada en tu AuthController/frontend.');
    const sedeId = await resolverSedeId();
    if (!sedeId) throw new Error('No se encontró una sucursal disponible para tu cuenta.');
    const response = await apiRequest(`/api/gym/clientes?sede_id=${sedeId}`);
    const rows = Array.isArray(response) ? response : (Array.isArray(response?.data) ? response.data : []);
    if (current !== requestSequence) return;
    users.value = rows.map(row => ({
      id: Number(row.ID_Inscripto),
      clienteId: Number(row.ID_Cliente),
      sedeId: Number(row.ID_Sede),
      name: [row.Nombre, row.Apellido_P, row.Apellido_M].filter(Boolean).join(' '),
      email: row.Correo_Electronico || '',
      phone: row.Celular || '',
      status: row.Estatus || 'Pendiente',
      mensualidad: row.Nombre_Paquete || '',
      precio: row.Precio,
      periodo: row.Periodo || '',
      fechaInscripcion: formatDate(row.Fecha_Inscripcion),
      expirationDate: formatDate(row.Fecha_Vencimiento),
      fechaNacimiento: formatDate(row.Fecha_Nacimiento),
      foto: row.foto_url || null,
      nombreSede: row.Nombre_Sede || '',
      peso: row.Peso,
      altura: row.Altura
    }));
  } catch (e) {
    if (current !== requestSequence) return;
    errorUsers.value = textoSeguro(e, 'No se pudieron cargar los clientes.');
    toastRef.value?.notify(errorUsers.value, 'error');
  } finally {
    if (current === requestSequence) loadingUsers.value = false;
  }
};

const recargarAlVolver = () => { if (document.visibilityState === 'visible') void cargarClientes(); };

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('keydown', handleEscape);
  void cargarClientes();
  window.addEventListener('sahwa:branch-changed', cargarClientes);
  document.addEventListener('visibilitychange', recargarAlVolver);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('keydown', handleEscape);
  window.removeEventListener('sahwa:branch-changed', cargarClientes);
  document.removeEventListener('visibilitychange', recargarAlVolver);
  requestSequence++;
});

const filteredUsers = computed(() => {
  return users.value.filter((user) => {
    if (user.status === 'Eliminado temporal') return false;
    const matchMembership = selectedMembership.value ? user.mensualidad === selectedMembership.value : true;
    const matchStatus = selectedStatus.value ? user.status === selectedStatus.value : true;
    const term = searchQuery.value.toLowerCase();
    const matchSearch =
      user.name.toLowerCase().includes(term) ||
      (user.email || '').toLowerCase().includes(term) ||
      (user.phone || '').toLowerCase().includes(term) ||
      (user.mensualidad || '').toLowerCase().includes(term) ||
      user.status.toLowerCase().includes(term) ||
      user.id.toString().includes(term);
    return matchMembership && matchStatus && matchSearch;
  });
});

const pageSize = ref(DEFAULT_PAGE_SIZE);
const page = ref(1);
const totalPages = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize.value)));
const pagedUsers = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredUsers.value.slice(start, start + pageSize.value);
});
watch([searchQuery, selectedMembership, selectedStatus], () => { page.value = 1; });
watch(totalPages, (n) => { if (page.value > n) page.value = n; });


const TONOS = {
  Activo: 'var(--ui-success)',
  'Próximo a vencer': 'var(--ui-warning)',
  Pendiente: 'var(--ff-tono-naranja)',
  'En tolerancia': 'var(--ff-tono-rosa)',
  Inactivo: 'var(--ui-danger)',
};
const EN_ESTADO = { Activo: 'Active', 'Próximo a vencer': 'Expiring soon', Pendiente: 'Pending', 'En tolerancia': 'Grace period', Inactivo: 'Inactive', Congelado: 'Frozen' };
const textoEstado = (estado) => (currentLang.value === 'en' ? EN_ESTADO[estado] || estado : estado);
const tonoEstado = (estado) => TONOS[estado] || 'var(--ui-info)';
const visibles = computed(() => users.value.filter(u => u.status !== 'Eliminado temporal'));
const totalActivos = computed(() => visibles.value.filter(u => u.status === 'Activo').length);
const tarifas = computed(() => [...new Set(visibles.value.map(u => u.mensualidad).filter(Boolean))].sort());
// Solo los estados que existen en la sede, en orden de atención.
const segmentos = computed(() => [...new Set([...Object.keys(TONOS), ...visibles.value.map(u => u.status)])]
  .map(id => ({ id, texto: textoEstado(id), total: visibles.value.filter(u => u.status === id).length, tono: tonoEstado(id) }))
  .filter(s => s.total)
  .map(s => ({ id: s.id, texto: s.texto, valor: String(s.total), peso: s.total, tono: s.tono })));
const personas = computed(() => pagedUsers.value.map(u => ({
  ...u, detalle: u.mensualidad, extra: u.expirationDate === '—' ? '' : u.expirationDate, estado: textoEstado(u.status), tono: tonoEstado(u.status),
})));
const hayFiltros = computed(() => !!(searchQuery.value || selectedMembership.value || selectedStatus.value));
const quitarFiltros = () => { searchQuery.value = ''; selectedMembership.value = ''; selectedStatus.value = ''; };

const openQR = (user) => {
  selectedUser.value = user;
  credencialDe.value = user;
};
const abrirRostro = () => { rostroDe.value = credencialDe.value; credencialDe.value = null; };

const downloadQR = async () => {
  if (!selectedUser.value) return;
  try {
    // Mismo ID que la credencial (ID_Inscripto). El backend genera el PNG desde el código vigente.
    const response = await fetch(`${API}/api/gym/clientes/${selectedUser.value.id}/qr/descargar`, { headers: { ...authHeaders(), Accept: 'image/png, application/json' } });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'No se pudo descargar el QR de este cliente.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sahwa-qr-${selectedUser.value.id}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e, 'No se pudo descargar el QR'), 'error');
  }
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
    await apiRequest(`/api/gym/clientes/${user.id}?sede_id=${user.sedeId || obtenerSedeId()}`, { method: 'DELETE' });
    users.value = users.value.filter(u => u.id !== user.id);
    showDelete.value = false;
    selectedUser.value = null;
    toastRef.value?.notify('Cliente retirado temporalmente. Sus datos se conservarán para una futura renovación.', 'success');
  } catch (e) {
    await cargarClientes().catch(() => {});
    toastRef.value?.notify(textoSeguro(e, 'No se pudo retirar al cliente.'), 'error');
  } finally {
    deleting.value = false;
  }
};

const goToEdit = (id) => {
  const targetId = users.value.find(u => u.id === id)?.clienteId || id;
  router.push(`/${roleKey.value}/editar-usuario/${targetId}`);
};

const alAccionar = (tipo, persona) => {
  const user = users.value.find(u => u.id === persona.id);
  if (!user) return;
  if (tipo === 'editar') goToEdit(user.id);
  else if (tipo === 'estadisticas') router.push({ path: `/${roleKey.value}/statistics/${user.clienteId || user.id}`, query: { sede_id: user.sedeId || undefined } });
  else if (tipo === 'correo') openClientEmail(user);
  else if (tipo === 'whatsapp') openWhatsApp(user.phone);
  else if (tipo === 'credencial') openQR(user);
  else confirmDelete(user);
};

const openWhatsApp = (phone) => {
  const enlace = enlaceWhatsApp(phone);
  if (enlace) window.open(enlace, '_blank', 'noopener,noreferrer');
  else toastRef.value?.notify('Este cliente no tiene teléfono', 'warning');
};
</script>

<style scoped src="./lista-personas.css"></style>
