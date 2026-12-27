/**
 * Movimiento común de todos los paneles: las tarjetas suben al aparecer en pantalla y las barras de avance crecen.
 * Usa la API de animaciones del navegador y al terminar no deja ningún `transform` puesto: así nunca descoloca un
 * modal que viva dentro de la tarjeta. Perfil y Configuración quedan fuera, igual que lo que ya trae su entrada.
 */
const TARJETAS = '.mp-panel, .mp-tarjeta, .mp-filas > li, .db-main .panel, .db-main .tile, .db-main .action, .db-main .people > .row, .db-main .alerts > .row, .c-card, .panel-box, .form-panel, .es-panel, .ng-card, .react-card, .kpi-card, .stat-card, .ff-resumen, .user-card, .card';
const BARRAS = '.db-barra > i, .track > i, .mp-medidor > i, .st-barra > i, .pa__barra > i';
const FUERA = /\/(profile|settings|perfil|configuracion)(\/|$)/i;
const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function iniciarRevelado(raiz: HTMLElement): () => void {
  if (typeof IntersectionObserver === 'undefined' || !raiz.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const vistos = new WeakSet<Element>();
  let pendiente = 0;

  const ver = new IntersectionObserver((entradas) => {
    let turno = 0;
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      const o = e.target as HTMLElement;
      ver.unobserve(o);
      if (o.matches(BARRAS)) {
        o.animate([{ clipPath: 'inset(0 100% 0 0 round 99px)' }, { clipPath: 'inset(0 0 0 0 round 99px)' }], { duration: 900, delay: 180, easing: CURVA, fill: 'backwards' });
      } else {
        o.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: Math.min(turno++, 9) * 45, easing: CURVA, fill: 'backwards' });
      }
    }
  });

  const buscar = () => {
    pendiente = 0;
    if (FUERA.test(location.pathname)) return;
    for (const o of raiz.querySelectorAll<HTMLElement>(`${TARJETAS}, ${BARRAS}`)) {
      if (vistos.has(o)) continue;
      vistos.add(o);
      // Con entrada propia (reveal, c-in…) o dentro de una tarjeta que ya entra: no se anima dos veces.
      if (!o.matches(BARRAS) && getComputedStyle(o).animationName !== 'none') continue;
      ver.observe(o);
    }
  };
  const pedir = () => { if (!pendiente) pendiente = requestAnimationFrame(buscar); };
  const cambios = new MutationObserver(pedir);
  cambios.observe(raiz, { childList: true, subtree: true });
  pedir();
  return () => { cancelAnimationFrame(pendiente); cambios.disconnect(); ver.disconnect(); };
}
