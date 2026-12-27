<script setup lang="ts">
/**
 * Instructor de una clase semanal o evento: se elige del personal activo de la sede (entrenadores primero) y
 * queda vinculado (instructor_id). "Otra persona" conserva el texto libre de siempre (invitados externos y
 * registros previos sin vínculo).
 */
import { computed, ref, watch } from 'vue';
import FfField from '@/components/ui/FfField.vue';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { tx } from '@/composables/useUiLang';

interface Instructor { id: number; nombre: string; rol: string; es_coach: boolean }

const props = withDefaults(defineProps<{ sedeId: number | null; label?: string; placeholder?: string }>(), { label: '', placeholder: '' });
const nombre = defineModel<string>({ default: '' });
const instructorId = defineModel<number | null>('instructorId', { default: null });

const OTRO = 'otro';
const lista = ref<Instructor[]>([]);
const cargando = ref(false);
const eleccion = ref<string>(OTRO);

const ROLES: Record<string, [string, string]> = {
  GYM_COACH: ['Entrenador', 'Coach'], GYM_ADMIN: ['Administración', 'Admin'], GYM_MANAGER: ['Gerencia', 'Manager'],
  GYM_RECEPCIONIST: ['Recepción', 'Reception'],
};
const opciones = computed(() => [
  ...lista.value.map((p) => {
    const rol = ROLES[p.rol];
    return { value: String(p.id), label: rol ? `${p.nombre} · ${tx(rol[0], rol[1])}` : p.nombre };
  }),
  { value: OTRO, label: tx('Otra persona (escribir nombre)', 'Someone else (type a name)') },
]);

/** Sin id guardado se intenta reconocer por nombre (registros previos), sin cambiar nada hasta que se guarde. */
const sincronizar = () => {
  if (instructorId.value && lista.value.some((p) => p.id === instructorId.value)) { eleccion.value = String(instructorId.value); return; }
  const n = nombre.value.trim().toLowerCase();
  const igual = n ? lista.value.find((p) => p.nombre.toLowerCase() === n) : undefined;
  eleccion.value = igual ? String(igual.id) : OTRO;
  if (igual) instructorId.value = igual.id;
};

const cargar = async () => {
  if (!props.sedeId) return;
  cargando.value = true;
  try {
    const r = await apiFetch<{ instructores: Instructor[] }>(`/api/gym/clases-semanales/instructores?sede_id=${props.sedeId}`, { token: getGymToken() });
    lista.value = r.instructores || [];
  } catch {
    lista.value = []; // sin lista: queda el texto libre, como antes
  } finally {
    cargando.value = false;
    sincronizar();
  }
};
watch(() => props.sedeId, cargar, { immediate: true });
watch(instructorId, (id) => { if (!id && eleccion.value !== OTRO) eleccion.value = OTRO; });

watch(eleccion, (v) => {
  if (v === OTRO) { instructorId.value = null; return; }
  const p = lista.value.find((x) => String(x.id) === v);
  if (p) { instructorId.value = p.id; nombre.value = p.nombre; }
});
</script>

<template>
  <div class="sel-instr">
    <FfField
      v-model="eleccion"
      as="select"
      :label="label || tx('Instructor(a)', 'Instructor')"
      :options="opciones"
      :disabled="cargando"
      :hint="cargando ? tx('Cargando personal de la sede…', 'Loading branch staff…') : instructorId ? tx('Vinculado: verá esta sesión en su panel y podrá pasar lista.', 'Linked: they will see this session in their panel and can take attendance.') : ''"
    />
    <FfField
      v-if="eleccion === 'otro'"
      v-model="nombre"
      :label="tx('Nombre del instructor', 'Instructor name')"
      :placeholder="placeholder || tx('Ej. Marisol Reyes', 'E.g. Marisol Reyes')"
      :maxlength="150"
      required
    />
  </div>
</template>

<style scoped>
.sel-instr { display: grid; gap: 10px; min-width: 0; }
</style>
