import { nextTick, onMounted, onUnmounted, ref } from 'vue';

/**
 * Pantallas largas con menú de secciones: todo el contenido está a la vista y el menú lleva a cada parte.
 * Cada bloque lleva `data-seccion="id"`; `activa` sigue a la sección que se está leyendo.
 */
export function useSeccionesPagina(inicial: string) {
  const activa = ref(inicial);
  const bloques = () => [...document.querySelectorAll<HTMLElement>('[data-seccion]')];
  const conMovimiento = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Mientras dura el viaje a la sección elegida, el menú no salta por las intermedias.
  let viajando = false;
  let fin = 0;
  const terminarViaje = (espera: number) => {
    window.clearTimeout(fin);
    fin = window.setTimeout(() => { viajando = false; }, espera);
  };

  async function ir(id: string) {
    activa.value = id;
    await nextTick();
    const bloque = bloques().find((b) => b.dataset.seccion === id);
    if (!bloque) return;
    viajando = true;
    terminarViaje(1000);
    bloque.scrollIntoView({ behavior: conMovimiento() ? 'smooth' : 'auto', block: 'start' });
  }

  let cuadro = 0;
  function seguir() {
    cuadro = 0;
    const lista = bloques().filter((b) => b.offsetHeight > 0);
    if (!lista.length) return;
    const alFinal = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const linea = window.innerHeight * 0.35;
    const actual = alFinal && window.scrollY > 0
      ? lista[lista.length - 1]!
      : [...lista].reverse().find((b) => b.getBoundingClientRect().top <= linea) ?? lista[0]!;
    activa.value = actual.dataset.seccion ?? activa.value;
  }
  function alDesplazar() {
    if (viajando) { terminarViaje(140); return; }
    if (!cuadro) cuadro = requestAnimationFrame(seguir);
  }

  /** Al guardar con errores, lleva al primer campo señalado aunque esté lejos del botón. */
  function alEnviar(e: Event) {
    const formulario = e.target as HTMLElement;
    window.setTimeout(() => {
      const aviso = formulario.querySelector<HTMLElement>('[data-seccion] .lv-msg');
      aviso?.scrollIntoView({ behavior: conMovimiento() ? 'smooth' : 'auto', block: 'center' });
    });
  }

  onMounted(() => {
    document.addEventListener('scroll', alDesplazar, { capture: true, passive: true });
    document.addEventListener('submit', alEnviar);
  });
  onUnmounted(() => {
    document.removeEventListener('scroll', alDesplazar, { capture: true });
    document.removeEventListener('submit', alEnviar);
    window.clearTimeout(fin);
    cancelAnimationFrame(cuadro);
  });
  return { activa, ir };
}
