// Mover un elemento flotante con el dedo, el mouse o las flechas del teclado, y recordar dónde se dejó.
// Lo usan el botón de ayuda «?» y Fito (que comparte su lugar entre el muñeco y su versión con globo).
import { computed, onMounted, onUnmounted, ref, type Ref } from 'vue';

const MARGEN = 8; // separación mínima respecto a los bordes visibles
const UMBRAL = 6; // px de movimiento para considerarlo arrastre (y no clic)

export type Lugar = { x: number; y: number };

export function leerLugar(clave: string): Lugar | null {
  try {
    const l = JSON.parse(localStorage.getItem(clave) || 'null');
    if (l && Number.isFinite(l.x) && Number.isFinite(l.y)) return { x: l.x, y: l.y };
  } catch { /* posición corrupta: se ignora */ }
  return null;
}

interface Opciones {
  /** Contenedor que se mueve; los manejadores van en un botón de adentro. */
  selector: string;
  /** Dónde se guarda la posición. */
  clave: () => string;
  /** Tamaño aproximado para acomodarlo antes del primer arrastre. */
  medida: number;
  /** Posición compartida con otro componente (opcional). */
  lugar?: Ref<Lugar | null>;
  /** Alto que no debe tapar en la parte de abajo (barra de navegación). */
  pie?: () => number;
}

export function useArrastrable({ selector, clave, medida, lugar, pie = () => 0 }: Opciones) {
  const pos = lugar ?? ref<Lugar | null>(leerLugar(clave()));
  const dragging = ref(false);
  let el: HTMLElement | null = null;
  let inicio: { px: number; py: number; x: number; y: number } | null = null;
  let ignorarClic = false;

  const dentro = (p: Lugar, w: number, h: number): Lugar => ({
    x: Math.min(Math.max(MARGEN, p.x), Math.max(MARGEN, window.innerWidth - w - MARGEN)),
    y: Math.min(Math.max(MARGEN, p.y), Math.max(MARGEN, window.innerHeight - h - MARGEN - pie())),
  });
  const contenedor = (e: Event) => (e.currentTarget as HTMLElement).closest<HTMLElement>(selector);
  const guardar = () => { if (pos.value) localStorage.setItem(clave(), JSON.stringify(pos.value)); };

  const style = computed(() => (pos.value
    ? { left: `${pos.value.x}px`, top: `${pos.value.y}px`, right: 'auto', bottom: 'auto' }
    : {}));

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    el = contenedor(e);
    if (!el) return;
    const r = el.getBoundingClientRect();
    inicio = { px: e.clientX, py: e.clientY, x: r.left, y: r.top };
    ignorarClic = false;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e: PointerEvent) {
    if (!inicio || !el) return;
    const dx = e.clientX - inicio.px;
    const dy = e.clientY - inicio.py;
    if (!dragging.value && Math.hypot(dx, dy) < UMBRAL) return;
    dragging.value = true;
    e.preventDefault();
    pos.value = dentro({ x: inicio.x + dx, y: inicio.y + dy }, el.offsetWidth, el.offsetHeight);
  }

  function onPointerUp(e: PointerEvent) {
    if (!inicio) return;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    if (dragging.value) {
      ignorarClic = true; // el clic que sigue al arrastre no abre nada
      guardar();
      setTimeout(() => { ignorarClic = false; }, 300);
    }
    dragging.value = false;
    inicio = null;
  }

  /** Devuelve true si el clic es un clic real (no el final de un arrastre). */
  function isRealClick(): boolean {
    if (ignorarClic) { ignorarClic = false; return false; }
    return true;
  }

  function onResize() {
    if (pos.value) pos.value = dentro(pos.value, el?.offsetWidth || medida, el?.offsetHeight || medida);
  }

  function onKey(e: KeyboardEvent) {
    // Accesible con teclado: flechas mueven el botón cuando tiene el foco
    const paso = e.shiftKey ? 40 : 12;
    const d = ({ ArrowLeft: { x: -paso, y: 0 }, ArrowRight: { x: paso, y: 0 }, ArrowUp: { x: 0, y: -paso }, ArrowDown: { x: 0, y: paso } } as Record<string, Lugar>)[e.key];
    const c = d && contenedor(e);
    if (!d || !c) return;
    e.preventDefault();
    el = c;
    const r = c.getBoundingClientRect();
    pos.value = dentro({ x: r.left + d.x, y: r.top + d.y }, c.offsetWidth, c.offsetHeight);
    guardar();
  }

  onMounted(() => {
    pos.value = leerLugar(clave());
    onResize(); // si la ventana es más chica que cuando se guardó, se reacomoda dentro
    window.addEventListener('resize', onResize);
  });
  onUnmounted(() => window.removeEventListener('resize', onResize));

  return { dragging, style, onPointerDown, onPointerMove, onPointerUp, onKey, isRealClick };
}
