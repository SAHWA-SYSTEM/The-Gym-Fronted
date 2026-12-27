// Botón flotante de ayuda «?»: arrastrable (mouse y touch), con posición guardada
// por rol en localStorage, y ocultable con un «×». El estado «oculto» es compartido
// (ref a nivel de módulo) para que el ícono de restaurar del encabezado reaccione al instante.
import { onMounted, ref } from 'vue';
import { useArrastrable } from './useArrastrable';

const EVENT = 'help-fab-changed';

function roleKey(): string {
  const role = (sessionStorage.getItem('user_role') || localStorage.getItem('user_role') || 'app').trim();
  return role.toLowerCase() || 'app';
}
const hiddenKey = () => `help-fab-hidden-${roleKey()}`;
const posKey = () => `help-fab-pos-${roleKey()}`;

const readHidden = () => localStorage.getItem(hiddenKey()) === '1';

/** Estado compartido: ¿está oculto el «?» para el rol actual? */
export const helpFabHidden = ref<boolean>(readHidden());

function syncHidden() { helpFabHidden.value = readHidden(); }
if (typeof window !== 'undefined') {
  window.addEventListener(EVENT, syncHidden);
  window.addEventListener('storage', syncHidden);
}

export function hideHelpFab() {
  localStorage.setItem(hiddenKey(), '1');
  helpFabHidden.value = true;
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function showHelpFab() {
  localStorage.removeItem(hiddenKey());
  helpFabHidden.value = false;
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function useFloatingHelp() {
  const { dragging, style, onPointerDown, onPointerMove, onPointerUp, onKey, isRealClick } = useArrastrable({ selector: '.help-fab', clave: posKey, medida: 44 });
  onMounted(syncHidden);
  return { hidden: helpFabHidden, dragging, style, onPointerDown, onPointerMove, onPointerUp, onKey, isRealClick, hide: hideHelpFab };
}
