// "Todas mis sedes" en la campana del staff: el backend devuelve los avisos de todas las sedes que el
// usuario puede ver (dueño y GYM_ADMIN: todo el gimnasio; gerente: sus sedes asignadas) y nunca de otras.
// Se recuerda por rol en este dispositivo y lo comparten el panel y el contador de la campana.
import { ref } from 'vue';

const ROLES_MULTISEDE = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER'];
const clave = (rol: string) => `ff_campana_todas_sedes_${rol}`;

export const puedeVerTodasLasSedes = (rol: string): boolean => ROLES_MULTISEDE.includes(rol);

const leer = (rol: string): boolean => {
  try {
    return puedeVerTodasLasSedes(rol) && localStorage.getItem(clave(rol)) === '1';
  } catch {
    return false;
  }
};

const estados = new Map<string, ReturnType<typeof ref<boolean>>>();

/** Estado reactivo compartido por rol. */
export function campanaTodasSedes(rol: string) {
  let estado = estados.get(rol);
  if (!estado) {
    estado = ref<boolean>(leer(rol));
    estados.set(rol, estado);
  }
  const todas = estado;
  const cambiar = (valor: boolean) => {
    todas.value = puedeVerTodasLasSedes(rol) && valor;
    try {
      if (todas.value) localStorage.setItem(clave(rol), '1');
      else localStorage.removeItem(clave(rol));
    } catch {
      // sin almacenamiento: dura esta visita
    }
  };
  /** Parámetro de consulta (&todas=1) cuando está activo. */
  const query = () => (todas.value ? '&todas=1' : '');
  return { todas, cambiar, query };
}
