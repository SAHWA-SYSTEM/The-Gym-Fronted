/**
 * Botón físico "atrás" de Android (@capacitor/app). Sin este manejador, Capacitor solo hace goBack del WebView:
 * los modales quedaban abiertos y en el inicio la app salía o regresaba al login.
 *
 * Orden:
 *  1. Si hay un modal abierto (el de más arriba), se cierra: primero con Escape (lo atienden la mayoría de los
 *     modales) y, si sigue abierto, con su botón "Cerrar"/"Close". Nunca se hace clic en el fondo ni en botones
 *     de acción, para no confirmar nada por accidente. Si el modal no se deja cerrar, una segunda pulsación
 *     dentro de 1.5 s navega hacia atrás.
 *  2. En una pantalla de inicio (panel de cada rol, landing o login): se minimiza la app (no se cierra la sesión).
 *  3. En cualquier otra: regresa a la pantalla anterior, o al inicio del rol si no hay historial.
 * En la web y en iOS no hace nada.
 */
import { Capacitor } from '@capacitor/core';
import type { Router } from 'vue-router';

const SELECTOR_DIALOGO = 'dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"]';
const SELECTOR_CERRAR = [
  '[aria-label^="Cerrar" i]', '[aria-label^="Close" i]', '[title^="Cerrar" i]', '[title^="Close" i]',
  '.modal-close', '.close-btn', '.btn-close', '[data-cerrar]',
].join(', ');

/** Visible y flotante (fijo o dentro de una capa fija): descarta diálogos "en línea" como confirmaciones en tarjeta. */
function esModalVisible(el: HTMLElement): boolean {
  if (el.closest('[aria-hidden="true"], [inert]')) return false;
  if (!el.getClientRects().length) return false;
  const estilo = getComputedStyle(el);
  if (estilo.visibility === 'hidden' || estilo.display === 'none') return false;
  if (el.matches('dialog[open]') || el.getAttribute('aria-modal') === 'true') return true;
  let nodo: HTMLElement | null = el;
  for (let i = 0; nodo && i < 4; i++, nodo = nodo.parentElement) {
    if (getComputedStyle(nodo).position === 'fixed') return true;
  }
  return false;
}

/** El modal de más arriba: mayor z-index efectivo y, a igualdad, el último en el DOM. Exportado para pruebas. */
export function modalSuperior(raiz: ParentNode = document): HTMLElement | null {
  const visibles = Array.from(raiz.querySelectorAll<HTMLElement>(SELECTOR_DIALOGO)).filter(esModalVisible);
  if (!visibles.length) return null;
  const z = (el: HTMLElement) => {
    let max = 0;
    for (let n: HTMLElement | null = el; n; n = n.parentElement) {
      const v = Number.parseInt(getComputedStyle(n).zIndex, 10);
      if (Number.isFinite(v)) max = Math.max(max, v);
    }
    return max;
  };
  return visibles.reduce((a, b) => (z(b) >= z(a) ? b : a));
}

const esperarRender = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 30)));

/** Intenta cerrar el modal de más arriba. true si ya no está abierto. Exportado para pruebas. */
export async function cerrarModal(modal: HTMLElement): Promise<boolean> {
  const sigueAbierto = () => modal.isConnected && esModalVisible(modal);
  const escape = { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true } as KeyboardEventInit;
  (document.activeElement instanceof HTMLElement && modal.contains(document.activeElement) ? document.activeElement : modal)
    .dispatchEvent(new KeyboardEvent('keydown', escape));
  window.dispatchEvent(new KeyboardEvent('keydown', escape));
  await esperarRender();
  if (!sigueAbierto()) return true;

  if (modal instanceof HTMLDialogElement && modal.open) {
    modal.close();
    return true;
  }
  const boton = modal.querySelector<HTMLElement>(SELECTOR_CERRAR);
  if (boton && !(boton as HTMLButtonElement).disabled) {
    boton.click();
    await esperarRender();
  }
  return !sigueAbierto();
}

/** Pantallas donde "atrás" minimiza en lugar de navegar. Exportado para pruebas. */
export function esPantallaInicio(nombre: unknown, ruta: string): boolean {
  const n = String(nombre || '');
  return n === 'home' || n === 'login' || n.endsWith('-dashboard') || ruta === '/';
}

let instalado = false;

export async function instalarBotonAtras(router: Router, inicios: Record<string, string>): Promise<void> {
  if (instalado || !Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  instalado = true;
  try {
    const { App } = await import('@capacitor/app');
    let ultimoModalSinCerrar = 0;
    let ocupado = false;

    await App.addListener('backButton', async ({ canGoBack }) => {
      if (ocupado) return;
      ocupado = true;
      try {
        const modal = modalSuperior();
        if (modal) {
          if (await cerrarModal(modal)) return;
          // Modal que no se deja cerrar: la segunda pulsación seguida navega (no dejar al usuario atrapado).
          if (Date.now() - ultimoModalSinCerrar > 1500) { ultimoModalSinCerrar = Date.now(); return; }
        }
        const actual = router.currentRoute.value;
        if (esPantallaInicio(actual.name, actual.path)) { await App.minimizeApp(); return; }
        if (canGoBack && window.history.length > 1) { router.back(); return; }
        const inicio = inicios[sessionStorage.getItem('user_role')?.trim() || ''] || '';
        if (inicio && router.hasRoute(inicio)) await router.replace({ name: inicio });
        else await App.minimizeApp();
      } finally {
        ocupado = false;
      }
    });
  } catch (e) {
    instalado = false;
    console.warn('Botón atrás nativo no disponible', e);
  }
}
