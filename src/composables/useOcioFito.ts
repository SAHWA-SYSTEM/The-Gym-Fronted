/**
 * Lo que hace Fito cuando nadie le habla: voltea, se estira, hace pesas, baila o da un paseo corto y regresa a su
 * lugar. Si la persona deja de usar la pantalla se duerme, y despierta en cuanto vuelve.
 * No se pasea mientras escriben, con un diálogo abierto, con el puntero encima ni si el equipo pide menos movimiento.
 */
import { onMounted, onUnmounted, ref, watch, type Ref } from 'vue';
import { fito, type OcioFito } from '@/composables/useAsistente';

const VELOCIDAD = 42; // px por segundo
const SUENO = 75_000; // sin usar la pantalla
const GRACIAS: [OcioFito, number][] = [['mira', 3200], ['estira', 3000], ['pesas', 4400], ['baila', 3800]];

export function useOcioFito(caja: Ref<HTMLElement | null>, puede: () => boolean) {
  const ocio = ref<OcioFito | null>(null);
  /** Cuánto se alejó caminando de su lugar, y cuánto tarda en llegar. */
  const paso = ref(0);
  const duracion = ref(0);
  let reloj = 0;
  let ultimaVez = Date.now();
  let anterior: OcioFito | null = null;

  const espera = () => 7000 + Math.random() * 9000;
  const luego = (ms: number, fn: () => void) => { window.clearTimeout(reloj); reloj = window.setTimeout(fn, ms); };
  const descansar = () => { ocio.value = null; luego(espera(), decidir); };
  const estorba = () => document.hidden || Boolean(document.querySelector('.ff-ui-dialogo, [aria-modal="true"]'))
    || Boolean(document.activeElement?.matches?.('input, textarea, select, [contenteditable="true"]'))
    || Boolean(caja.value?.querySelector(':focus-visible'))
    || (Boolean(window.matchMedia?.('(hover: hover)').matches) && Boolean(caja.value?.matches(':hover')));

  function caminar(hasta: number) {
    const lejos = Math.abs(hasta - paso.value);
    ocio.value = hasta < paso.value ? 'camina-izq' : 'camina-der';
    duracion.value = (lejos / VELOCIDAD) * 1000;
    paso.value = hasta;
    luego(duracion.value, () => { ocio.value = null; luego(paso.value ? 1500 : espera(), decidir); });
  }
  /** Hacia donde haya más lugar, sin salirse. */
  function destino(): number {
    const r = caja.value?.getBoundingClientRect();
    if (!r?.width) return 0;
    const casa = caja.value!.offsetLeft;
    const izq = casa - 8;
    const der = window.innerWidth - casa - r.width - 8;
    const largo = Math.min(Math.max(izq, der), 60 + Math.random() * 90);
    return largo < 40 ? 0 : Math.round(izq >= der ? -largo : largo);
  }
  function decidir() {
    if (!puede() || fito.quieto) return;
    if (estorba()) { luego(4000, decidir); return; }
    if (Date.now() - ultimaVez > SUENO && !paso.value) { ocio.value = 'duerme'; return; }
    const azar = Math.random();
    if (paso.value && azar < 0.6) { caminar(0); return; }
    if (!paso.value && azar < 0.34) { const d = destino(); if (d) { caminar(d); return; } }
    const opciones = GRACIAS.filter(([g]) => g !== anterior);
    const [gracia, ms] = opciones[Math.floor(Math.random() * opciones.length)]!;
    anterior = gracia;
    ocio.value = gracia;
    luego(ms, descansar);
  }
  /** Deja lo que esté haciendo y vuelve a su lugar de inmediato. */
  function parar() {
    window.clearTimeout(reloj);
    ocio.value = null;
    duracion.value = 0;
    paso.value = 0;
  }
  /** Se queda donde va: quien acerca el puntero quiere tocarlo, no perseguirlo. */
  function detenerse() {
    if (!ocio.value?.startsWith('camina') || !caja.value) return;
    paso.value = Math.round(caja.value.getBoundingClientRect().left - caja.value.offsetLeft);
    duracion.value = 0;
    ocio.value = null;
    luego(3000, decidir);
  }
  function empezar() {
    parar();
    if (puede() && !fito.quieto && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) luego(espera(), decidir);
  }
  function actividad() {
    ultimaVez = Date.now();
    if (ocio.value !== 'duerme') return;
    ocio.value = 'despierta';
    luego(1500, descansar);
  }
  const EVENTOS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];
  onMounted(() => { EVENTOS.forEach((e) => window.addEventListener(e, actividad, { passive: true })); });
  onUnmounted(() => { window.clearTimeout(reloj); EVENTOS.forEach((e) => window.removeEventListener(e, actividad)); });
  watch(() => puede() && !fito.quieto, empezar, { immediate: true });

  return { ocio, paso, duracion, parar, empezar, detenerse };
}
