<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="vp">
      <FfEncabezado
        icono="personal"
        :ruta="$tx('Usuarios / Personal', 'Users / Staff')"
        :titulo="t('staffTitle')"
        :detalle="$tx('Tu equipo de trabajo, sus puestos y cómo contactarlo.', 'Your team, their roles and how to reach them.')"
      >
        <FfButton variante="secundario" @click="activeModal = 'enviomasivo'">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg></template>
          {{ $tx('Correo masivo', 'Bulk email') }}
        </FfButton>
        <FfButton variante="secundario" @click="verBajas = true">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.700L3 8" /><path d="M3 3v5h5M12 8v4l3 2" /></svg></template>
          {{ $tx('Dados de baja', 'Inactive staff') }}
        </FfButton>
        <FfButton @click="router.push(`/${roleKey}/register-staff`)">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></template>
          {{ $tx('Registrar', 'Register') }}
        </FfButton>
      </FfEncabezado>

      <FfResumenEstados
        v-if="users.length"
        v-model="puesto"
        :numero="String(users.length)"
        :titulo="users.length === 1 ? $tx('persona en el equipo', 'team member') : $tx('personas en el equipo', 'team members')"
        :detalle="$tx('en esta sede', 'at this branch')"
        :etiqueta="$tx('Filtrar por puesto', 'Filter by role')"
        :todos="{ texto: $tx('Todos', 'All'), valor: String(users.length) }"
        :segmentos="segmentos"
      />

      <div id="tutorial-step-0" class="vp-filtros solo">
        <label class="ff-field-box vp-buscar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7.5" /><path d="m20.5 20.5-4.2-4.2" /></svg>
          <input v-model="searchQuery" type="search" autocomplete="off" :aria-label="$tx('Buscar personal', 'Search staff')" :placeholder="$tx('Nombre, correo, celular o ID…', 'Name, email, phone or ID…')" />
        </label>
      </div>

      <EstadoVista v-if="errorUsers" estado="error" :titulo="$tx('No se pudo cargar el personal', 'Staff could not be loaded')" :detalle="errorUsers" @reintentar="cargarPersonal" />
      <div v-else-if="loadingUsers && !users.length" class="vp-esqueleto" role="status" :aria-label="$tx('Cargando…', 'Loading…')"><i v-for="n in 6" :key="n"></i></div>
      <EstadoVista
        v-else-if="!filteredUsers.length"
        id="tutorial-step-1"
        class="vp-vacio"
        estado="vacio"
        :titulo="hayFiltros ? $tx('Nadie coincide con tu búsqueda', 'No one matches your search') : $tx('Aún no hay personal en esta sede', 'There is no staff at this branch yet')"
        :detalle="hayFiltros ? $tx('Prueba con otro nombre o quita los filtros.', 'Try another name or clear the filters.') : $tx('Usa el botón Registrar para agregar al primero.', 'Use the Register button to add the first one.')"
      >
        <FfButton v-if="hayFiltros" variante="secundario" @click="quitarFiltros">{{ $tx('Quitar filtros', 'Clear filters') }}</FfButton>
      </EstadoVista>
      <template v-else>
        <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="filteredUsers.length" :lang="currentLang" />
        <ListaPersonas
          :personas="personas"
          :titulo-estado="$tx('Puesto', 'Role')"
          :acciones="['editar', 'correo', 'whatsapp', 'credencial', 'eliminar']"
          @accion="alAccionar"
        />
      </template>
    </main>
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'enviomasivo'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <CorreoMasivo role="dialog" aria-modal="true" :aria-label="tx('Correo masivo', 'Bulk email')" :destinatarios-iniciales="filteredUsers.map(u => u.email).filter(Boolean)" @close="activeModal = null" />
      </div>
    </transition></Teleport>
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'enviocorreo'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <EnvioCorreo role="dialog" aria-modal="true" :aria-label="tx('Enviar correo', 'Send email')" :destinatario-inicial="selectedMailRecipient" @close="activeModal = null" />
      </div>
    </transition></Teleport>
    <FfDialogo v-if="showDelete" :titulo="retiroT('titulo')" :subtitulo="selectedUser?.name" ancho="sm" :ocupado="deleting" @cerrar="closeDelete">
      <p class="vp-aviso">{{ retiroT('pregunta') }} <strong>{{ selectedUser?.name }}</strong>{{ retiroT('preguntaFin') }}</p>
      <p class="vp-aviso">{{ retiroT('aviso') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="deleting" @click="closeDelete">{{ retiroT('cancelar') }}</FfButton>
        <FfButton variante="peligro" :cargando="deleting" :texto-cargando="retiroT('eliminando')" @click="executeDelete">{{ retiroT('confirmar') }}</FfButton>
      </template>
    </FfDialogo>
    <PersonalBajas v-if="verBajas" :api="API" :token="getToken()" @cerrar="verBajas = false" @recuperado="alRecuperar" />
    <CredencialDialogo v-if="credencialDe" :endpoint="`/api/personal/${credencialDe.id}/credencial`" :titulo="$tx('Credencial de personal', 'Staff badge')" @cerrar="credencialDe = null" />
  </component>
</template>

<script setup>
import { tx } from '@/composables/useUiLang';
import { enlaceWhatsApp } from '@/utils/whatsapp';
import { textoSeguro } from '@/utils/erroresApi';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfResumenEstados from '@/components/ui/FfResumenEstados.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import ListaPersonas from '@/components/GYM/Views/ListaPersonas.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import AppPagination from '@/components/ui/AppPagination.vue';
import { DEFAULT_PAGE_SIZE } from '@/composables/usePagination';
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import CorreoMasivo from '@/components/GYM/Email/BulkEmail.vue';
import EnvioCorreo from '@/components/GYM/Email/Mail.vue';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
};

const route = useRoute();
const router = useRouter();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);

const toastRef = ref(null);
const CredencialDialogo = defineAsyncComponent(() => import('@/components/credenciales/CredencialDialogo.vue'));
const PersonalBajas = defineAsyncComponent(() => import('@/components/GYM/Views/PersonalBajas.vue'));
const verBajas = ref(false);
const alRecuperar = mensaje => { toastRef.value?.notify(mensaje, 'success'); void cargarPersonal(); };
const credencialDe = ref(null);
const activeModal = ref(null);
const users = ref([]);
const loadingUsers = ref(false);
const errorUsers = ref('');
const searchQuery = ref('');
const selectedRoleFilter = ref('Todos');
const page = ref(1);

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

const showDelete = ref(false);
const selectedUser = ref(null);
const deleting = ref(false);
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const pageSize = ref(DEFAULT_PAGE_SIZE);
let requestSequence = 0;

const t = key => traducciones[currentLang.value]?.[key] || traducciones.es?.[key] || key;

const retiroTraducciones = {
  es: { titulo: 'Dar de baja', pregunta: '¿Quieres dar de baja a', preguntaFin: '?', aviso: 'Ya no podrá entrar al sistema ni aparecerá en tus sucursales. Sus datos y su historial se conservan, y puedes recuperar su cuenta cuando quieras desde «Dados de baja».', cancelar: 'Cancelar', eliminando: 'Dando de baja...', confirmar: 'Sí, dar de baja' },
  en: { titulo: 'Deactivate staff member', pregunta: 'Do you want to deactivate', preguntaFin: '?', aviso: 'They will no longer be able to sign in or appear in your branches. Their data and history are kept, and you can restore the account any time from "Inactive staff".', cancelar: 'Cancel', eliminando: 'Deactivating...', confirmar: 'Yes, deactivate' }
};
const retiroT = key => (retiroTraducciones[currentLang.value === 'en' ? 'en' : 'es'] || retiroTraducciones.es)[key] || key;

const roleText = role => ({
  Propietario: ({ es: 'Propietario', en: 'Owner', fr: 'Propriétaire', pt: 'Proprietário' })[currentLang.value] || 'Propietario',
  Gerente: ({ es: 'Gerente', en: 'Manager', fr: 'Gérant', pt: 'Gerente' })[currentLang.value] || 'Gerente',
  Entrenador: t('roleTrainer'),
  Recepcionista: t('roleReceptionist')
})[role] || role;

const TONOS = { Propietario: 'var(--ui-warning)', Gerente: 'var(--ui-info)', Entrenador: 'var(--ui-accent)', Recepcionista: 'var(--ui-success)' };
const tonoPuesto = role => TONOS[role] || 'var(--ff-tono-neutro)';
// El resumen usa '' para "todos"; el filtro original usa 'Todos'.
const puesto = computed({ get: () => (selectedRoleFilter.value === 'Todos' ? '' : selectedRoleFilter.value), set: v => { selectedRoleFilter.value = v || 'Todos'; } });
const segmentos = computed(() => [...new Set([...Object.keys(TONOS), ...users.value.map(u => u.role)])]
  .map(id => ({ id, texto: roleText(id), total: users.value.filter(u => u.role === id).length, tono: tonoPuesto(id) }))
  .filter(s => s.total)
  .map(s => ({ id: s.id, texto: s.texto, valor: String(s.total), peso: s.total, tono: s.tono })));
const personas = computed(() => pagedUsers.value.map(u => ({ ...u, detalle: u.sede, estado: roleText(u.role), tono: tonoPuesto(u.role) })));
const hayFiltros = computed(() => !!(searchQuery.value || puesto.value));
const quitarFiltros = () => { searchQuery.value = ''; selectedRoleFilter.value = 'Todos'; };

const getToken = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const data = JSON.parse(storage.getItem(key) || 'null');
        const token = data?.token || data?.access_token || data?.accessToken;
        if (token) return token;
      } catch {}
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

const cargarPersonal = async () => {
  const current = ++requestSequence;
  loadingUsers.value = true;
  errorUsers.value = '';
  users.value = [];
  page.value = 1;
  try {
    const token = getToken();
    if (!token) throw new Error('No se encontró el token de sesión.');
    const sedeId = await resolverSedeId(token);
    if (!sedeId) throw new Error('Selecciona una sucursal para visualizar el personal.');
    const response = await fetch(`${API}/api/personal?sede_id=${encodeURIComponent(sedeId)}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const messages = Object.values(body?.errors || {}).flat().filter(Boolean);
      throw new Error(messages.join(' ') || body?.message || `Error HTTP ${response.status}`);
    }
    if (current !== requestSequence) return;
    const rows = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
    const roles = { GYM_ADMIN: 'Propietario', GYM_MANAGER: 'Gerente', GYM_COACH: 'Entrenador', GYM_RECEPCIONIST: 'Recepcionista' };
    const unique = new Map();
    for (const row of rows) {
      const id = Number(row.ID_Personal ?? row.id);
      if (!Number.isInteger(id) || id <= 0) continue;
      const role = row.Nombre_Rol ?? row.rol?.Nombre_Rol ?? row.role ?? '';
      unique.set(id, {
        id,
        name: [row.Nombre, row.Apellido_P, row.Apellido_M].filter(Boolean).join(' ') || 'Sin nombre',
        email: row.Correo_Electronico || '',
        phone: row.Celular || '',
        role: roles[role] || role || 'Sin rol',
        status: row.Status || 'Activo',
        sede: row.Nombre_Sede || '',
        foto: row.foto_url || null
      });
    }
    users.value = [...unique.values()];
  } catch (error) {
    if (current !== requestSequence) return;
    errorUsers.value = textoSeguro(error, 'No se pudo cargar el personal.');
    toastRef.value?.notify(errorUsers.value, 'error');
    console.error('Error al cargar personal:', error);
  } finally {
    if (current === requestSequence) loadingUsers.value = false;
  }
};

const filteredUsers = computed(() => {
  const term = searchQuery.value.trim().toLocaleLowerCase();
  return users.value.filter(user => {
    if (selectedRoleFilter.value !== 'Todos' && user.role !== selectedRoleFilter.value) return false;
    return !term || [user.name, user.email, user.phone, user.role, String(user.id)].some(value => String(value || '').toLocaleLowerCase().includes(term));
  });
});

const totalPages = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize.value)));
const pagedUsers = computed(() => filteredUsers.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

watch([searchQuery, selectedRoleFilter], () => { page.value = 1; });
watch(totalPages, n => { if (page.value > n) page.value = n; });

const selectedMailRecipient = ref('');

const openEmail = user => {
  if (!user.email) return toastRef.value?.notify('Este empleado no tiene correo.', 'error');
  selectedMailRecipient.value = String(user.email).trim();
  activeModal.value = 'enviocorreo';
};

const openWhatsApp = phone => {
  const enlace = enlaceWhatsApp(phone);
  if (!enlace) return toastRef.value?.notify('Este empleado no tiene teléfono.', 'error');
  window.open(enlace, '_blank', 'noopener,noreferrer');
};

const goToEdit = id => router.push(`/${roleKey.value}/editar-staff/${id}`);

const alAccionar = (tipo, persona) => {
  const user = users.value.find(u => u.id === persona.id);
  if (!user) return;
  if (tipo === 'editar') goToEdit(user.id);
  else if (tipo === 'correo') openEmail(user);
  else if (tipo === 'whatsapp') openWhatsApp(user.phone);
  else if (tipo === 'credencial') credencialDe.value = user;
  else confirmDelete(user);
};

const confirmDelete = user => {
  selectedUser.value = user;
  showDelete.value = true;
};

const closeDelete = () => {
  if (deleting.value) return;
  showDelete.value = false;
  selectedUser.value = null;
};

const executeDelete = async () => {
  if (!selectedUser.value || deleting.value) return;
  deleting.value = true;
  try {
    const token = getToken();
    if (!token) throw new Error('No se encontró el token de sesión.');
    const response = await fetch(`${API}/api/personal/${selectedUser.value.id}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.message || `Error HTTP ${response.status}`);
    showDelete.value = false;
    selectedUser.value = null;
    await cargarPersonal();
    toastRef.value?.notify(body?.message || 'Empleado dado de baja.', 'success');
  } catch (error) {
    await cargarPersonal().catch(() => {});
    toastRef.value?.notify(textoSeguro(error, 'No se pudo dar de baja.'), 'error');
    console.error('Error al dar de baja:', error);
  } finally {
    deleting.value = false;
  }
};

const handleLangChange = event => {
  const nuevo = event?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};
const handleBranchChange = () => cargarPersonal();

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('sahwa:branch-changed', handleBranchChange);
  void cargarPersonal();
});

onUnmounted(() => {
  requestSequence++;
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('sahwa:branch-changed', handleBranchChange);
});
</script>

<style scoped src="./lista-personas.css"></style>
