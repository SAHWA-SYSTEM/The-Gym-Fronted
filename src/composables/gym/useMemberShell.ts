// Datos del contenedor (GymShell) para el socio: sus sedes, su nombre y su apariencia.
// Salen de /api/member/* (el socio no entra a /api/gym/*). Mismo contrato que useGymBranch +
// useGymIdentity, así las piezas del shell no distinguen el rol.
import { computed, onMounted, onUnmounted, ref, watchEffect } from 'vue';
import type { GymBranch } from './useGymBranch';
// @ts-ignore: módulos JS sin tipos
import { sesionMiembro, cargarSesionMiembro, solicitudMiembro, elegirSedeMiembro, sedeElegidaMiembro } from '@/components/Member/memberSesion.js';
// @ts-ignore: módulo JS sin tipos
import { aplicarAparienciaLocalMember } from '@/components/Member/memberAppearance.js';

interface SedeMiembro { id: number | string; name: string; is_home?: boolean; estado_inscripcion?: string | null }

const nombreDesde = (obj: unknown): string => {
  if (!obj || typeof obj !== 'object') return '';
  const o = obj as Record<string, unknown>;
  const c = (o.cliente || o.miembro || o) as Record<string, unknown>;
  const nombre = String(c?.nombre || c?.Nombre || '').trim();
  const apellidos = [c?.Apellido_P || c?.apellido_p, c?.Apellido_M || c?.apellido_m].filter(Boolean).join(' ').trim();
  const armado = nombre && apellidos && !nombre.toLowerCase().includes(apellidos.toLowerCase()) ? `${nombre} ${apellidos}` : nombre || apellidos;
  return armado.toLowerCase() === 'miembro' ? '' : armado;
};

export function useMemberShell(onOpenQr: () => void) {
  const sedes = ref<SedeMiembro[]>([]);

  const cargarSedes = async () => {
    try {
      const res = await solicitudMiembro('/api/member/gimnasios');
      sedes.value = Array.isArray(res?.sedes) ? res.sedes : [];
      // Sede guardada que ya no está activa (pausada o retirada): se olvida y el panel vuelve a la inscripción vigente.
      const elegida = sedeElegidaMiembro();
      if (elegida && sedes.value.length && !sedes.value.some((s) =>
        String(s.id) === elegida && (!s.estado_inscripcion || s.estado_inscripcion === 'activa'))) {
        try { localStorage.removeItem('member_sede_id'); } catch { /* sin almacenamiento */ }
      }
    } catch { sedes.value = []; }
  };

  // Solo sedes con inscripción activa (o la actual): no se puede cambiar a una pausada.
  // Ref (mismo tipo que useGymBranch), sincronizado con la lista calculada.
  const branches = ref<GymBranch[]>([]);
  const listaSedes = computed<GymBranch[]>(() => {
    const lista = sedes.value
      .filter((s) => !s.estado_inscripcion || s.estado_inscripcion === 'activa' || s.is_home)
      .map((s) => ({ ID_Sede: Number(s.id), Sede_Colonia: s.name }));
    if (lista.length) return lista;
    const sede = sesionMiembro.gimnasio?.sede;
    return sede ? [{ ID_Sede: 0, Sede_Colonia: String(sede) }] : [];
  });
  const actual = computed(() => sedes.value.find((s) => s.is_home) || null);
  const branchId = computed(() => Number(actual.value?.id || 0));
  const branchName = computed<string>(() => actual.value?.name || sesionMiembro.gimnasio?.sede || 'Sin sede registrada');
  const canSwitch = computed(() => listaSedes.value.length > 1);
  watchEffect(() => { branches.value = listaSedes.value; });

  const sync = () => false;
  const selectBranch = (branch: GymBranch): boolean => {
    const sede = sedes.value.find((s) => Number(s.id) === Number(branch?.ID_Sede));
    if (!sede || sede.is_home) return false;
    // Todo el panel (QR, pagos, clases, estadísticas) pasa a la inscripción de esa sede.
    elegirSedeMiembro(sede.id);
    window.location.reload();
    return true;
  };

  const nombreCompleto = computed<string>(() => nombreDesde(sesionMiembro));
  // Solo el primer nombre, como en el resto de la app del socio.
  const name = computed(() => nombreCompleto.value.split(/\s+/)[0] || 'Miembro');
  const initials = computed(() => {
    const partes = nombreCompleto.value.split(/\s+/).filter(Boolean);
    if (!partes.length) return '•';
    const letras = (w: string) => Array.from(w);
    if (partes.length === 1) return letras(partes[0]!).slice(0, 2).join('').toLocaleUpperCase('es-MX');
    return ((letras(partes[0]!)[0] || '') + (letras(partes[1]!)[0] || '')).toLocaleUpperCase('es-MX');
  });

  const aplicarApariencia = () => aplicarAparienciaLocalMember();
  const refrescar = () => { void cargarSesionMiembro(true).catch(() => {}); };

  onMounted(() => {
    void cargarSedes();
    aplicarApariencia();
    void cargarSesionMiembro().catch(() => {});
    window.addEventListener('focus', refrescar);
    window.addEventListener('app-settings-updated', aplicarApariencia);
    window.addEventListener('member:open-qr', onOpenQr);
  });
  onUnmounted(() => {
    window.removeEventListener('focus', refrescar);
    window.removeEventListener('app-settings-updated', aplicarApariencia);
    window.removeEventListener('member:open-qr', onOpenQr);
  });

  return {
    branch: { branches, branchId, branchName, canSwitch, sync, selectBranch },
    identity: { name, initials },
  };
}
