import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cerrarModal, esPantallaInicio, modalSuperior } from '@/native/botonAtras';

// jsdom no calcula cajas: un elemento "visible" es el que no está oculto con display:none.
beforeAll(() => {
  HTMLElement.prototype.getClientRects = function (this: HTMLElement) {
    return (this.style.display === 'none' ? [] : [{}]) as unknown as DOMRectList;
  };
});
afterEach(() => { document.body.innerHTML = ''; });

const html = (h: string) => { document.body.innerHTML = h; };

describe('botón atrás de Android', () => {
  it('ignora diálogos en línea y elige el modal flotante de más arriba', () => {
    html(`
      <div role="alertdialog" id="enLinea">confirmación en tarjeta</div>
      <div style="position:fixed;z-index:10"><div role="dialog" id="abajo"></div></div>
      <div style="position:fixed;z-index:50"><div role="dialog" id="arriba"></div></div>
      <div aria-modal="true" id="oculto" style="display:none"></div>`);
    expect(modalSuperior()?.id).toBe('arriba');
  });

  it('sin modales devuelve null', () => {
    html('<div role="alertdialog">en línea</div>');
    expect(modalSuperior()).toBeNull();
  });

  it('cierra con Escape cuando el modal lo atiende', async () => {
    html('<div aria-modal="true" id="m"><button aria-label="Cerrar">×</button></div>');
    let clics = 0;
    document.querySelector('button')!.addEventListener('click', () => { clics++; });
    const cerrarConEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') document.getElementById('m')?.remove(); };
    window.addEventListener('keydown', cerrarConEscape);
    expect(await cerrarModal(document.getElementById('m')!)).toBe(true);
    expect(clics).toBe(0);
    window.removeEventListener('keydown', cerrarConEscape);
  });

  it('si Escape no funciona usa el botón Cerrar, nunca botones de acción', async () => {
    html(`<div aria-modal="true" id="m">
      <button id="pagar">Pagar</button>
      <button aria-label="Cerrar modal" id="x">×</button></div>`);
    let pagado = false;
    document.getElementById('pagar')!.addEventListener('click', () => { pagado = true; });
    document.getElementById('x')!.addEventListener('click', () => document.getElementById('m')!.remove());
    expect(await cerrarModal(document.getElementById('m')!)).toBe(true);
    expect(pagado).toBe(false);
  });

  it('un modal sin forma de cerrarse sigue abierto', async () => {
    html('<div aria-modal="true" id="m"><button>Continuar</button></div>');
    expect(await cerrarModal(document.getElementById('m')!)).toBe(false);
  });

  it('las pantallas de inicio minimizan en lugar de navegar', () => {
    expect(esPantallaInicio('Member-dashboard', '/Member/dashboard')).toBe(true);
    expect(esPantallaInicio('login', '/login')).toBe(true);
    expect(esPantallaInicio('home', '/')).toBe(true);
    expect(esPantallaInicio('Member-membership', '/Member/membership')).toBe(false);
  });
});
