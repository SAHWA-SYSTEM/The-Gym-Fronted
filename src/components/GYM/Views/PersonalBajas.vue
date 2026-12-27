<script setup lang="ts">
import { regionActual } from '@/utils/region';
/** Empleados dados de baja del gimnasio: su cuenta se conserva y aquí se recupera con el mismo puesto y contraseña. */
import { computed, onMounted, ref } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { tx, uiLang } from '@/composables/useUiLang';

interface Baja { ID_Personal: number; Nombre: string; Apellido_P: string | null; Apellido_M: string | null; Correo_Electronico: string | null; Nombre_Rol: string; Nombre_Sede: string | null; Fecha_Baja?: string | null; foto_url: string | null }

const props = defineProps<{ api: string; token: string }>();
const emit = defineEmits<{ cerrar: []; recuperado: [mensaje: string] }>();

const bajas = ref<Baja[]>([]);
const cargando = ref(true);
const error = ref('');
const ocupado = ref(0);
const errorRecuperar = ref('');

const PUESTOS = computed<Record<string, string>>(() => ({
  GYM_ADMIN: tx('Propietario', 'Owner'), GYM_MANAGER: tx('Gerente', 'Manager'),
  GYM_COACH: tx('Entrenador', 'Trainer'), GYM_RECEPCIONIST: tx('Recepcionista', 'Receptionist'),
}));
const nombre = (b: Baja) => [b.Nombre, b.Apellido_P, b.Apellido_M].filter(Boolean).join(' ');
const iniciales = (b: Baja) => `${b.Nombre?.[0] ?? ''}${b.Apellido_P?.[0] ?? ''}`.toUpperCase();
const detalle = (b: Baja) => {
  const f = b.Fecha_Baja ? new Date(b.Fecha_Baja) : null;
  const fecha = f && !Number.isNaN(f.getTime())
    ? tx('Baja: ', 'Since ') + f.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return [PUESTOS.value[b.Nombre_Rol] ?? b.Nombre_Rol, b.Nombre_Sede, fecha].filter(Boolean).join(' · ');
};

async function pedir(ruta: string, method = 'GET') {
  const res = await fetch(`${props.api}/api/personal${ruta}`, { method, headers: { Accept: 'application/json', Authorization: `Bearer ${props.token}` } });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message || `Error HTTP ${res.status}`);
  return body;
}
async function cargar() {
  cargando.value = true; error.value = '';
  try { const r = await pedir('?bajas=1'); bajas.value = Array.isArray(r) ? r : r?.data ?? []; }
  catch (e) { error.value = textoSeguro(e, tx('No se pudo cargar la lista.', 'The list could not be loaded.')); }
  finally { cargando.value = false; }
}
async function recuperar(b: Baja) {
  if (ocupado.value) return;
  ocupado.value = b.ID_Personal; errorRecuperar.value = '';
  try {
    const r = await pedir(`/${b.ID_Personal}/recuperar`, 'POST');
    bajas.value = bajas.value.filter((x) => x.ID_Personal !== b.ID_Personal);
    emit('recuperado', r?.message || tx('Cuenta recuperada.', 'Account restored.'));
  } catch (e) { errorRecuperar.value = textoSeguro(e, tx('No se pudo recuperar la cuenta.', 'The account could not be restored.')); }
  finally { ocupado.value = 0; }
}
onMounted(cargar);
</script>

<template>
  <FfDialogo
    :titulo="tx('Dados de baja', 'Inactive staff')"
    :subtitulo="tx('Al recuperar una cuenta vuelve con el mismo puesto, sucursal y contraseña.', 'A restored account keeps its role, branch and password.')"
    ancho="md"
    :ocupado="!!ocupado"
    @cerrar="emit('cerrar')"
  >
    <EstadoVista v-if="error" estado="error" :titulo="tx('No se pudo cargar', 'Could not load')" :detalle="error" @reintentar="cargar" />
    <p v-else-if="cargando" class="pb-nota" role="status">{{ tx('Cargando…', 'Loading…') }}</p>
    <EstadoVista v-else-if="!bajas.length" estado="vacio" :titulo="tx('Nadie está dado de baja', 'No inactive staff')" :detalle="tx('Aquí aparecerán los empleados que des de baja.', 'Staff you deactivate will show up here.')" />
    <template v-else>
      <p v-if="errorRecuperar" class="pb-error" role="alert">{{ errorRecuperar }}</p>
      <ul class="pb-lista">
        <li v-for="b in bajas" :key="b.ID_Personal">
          <img v-if="b.foto_url" :src="b.foto_url" alt="" loading="lazy" />
          <span v-else class="pb-iniciales" aria-hidden="true">{{ iniciales(b) }}</span>
          <div class="pb-datos">
            <strong>{{ nombre(b) }}</strong>
            <small>{{ detalle(b) }}</small>
          </div>
          <FfButton tamano="sm" variante="secundario" :cargando="ocupado === b.ID_Personal" :disabled="!!ocupado" :texto-cargando="tx('Recuperando…', 'Restoring…')" :aria-label="`${tx('Recuperar a', 'Restore')} ${nombre(b)}`" @click="recuperar(b)">{{ tx('Recuperar', 'Restore') }}</FfButton>
        </li>
      </ul>
    </template>
  </FfDialogo>
</template>

<style scoped>
.pb-nota { margin: 0; color: var(--ui-muted); }
.pb-error { margin: 0 0 12px; color: var(--ui-danger); font-size: 0.86rem; }
.pb-lista { display: grid; margin: 0; padding: 0; list-style: none; }
.pb-lista li { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid var(--ui-border); }
.pb-lista li:first-child { padding-top: 0; border-top: 0; }
.pb-lista img, .pb-iniciales { flex: none; width: 42px; height: 42px; border-radius: 50%; object-fit: cover; }
.pb-iniciales { display: grid; place-items: center; background: color-mix(in srgb, var(--ui-accent) 16%, transparent); color: var(--ui-text); font-weight: 700; font-size: 0.82rem; }
.pb-datos { display: grid; flex: 1; min-width: 0; gap: 2px; }
.pb-datos strong { overflow-wrap: anywhere; font-size: 0.94rem; line-height: 1.3; }
.pb-datos small { color: var(--ui-muted); font-size: 0.8rem; line-height: 1.35; }
</style>
